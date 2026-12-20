-- 喵喵小窩（公開版）資料庫設定：一次全部建好
-- 到 Supabase → SQL Editor → New query，整段貼上按 Run（重複執行也沒關係）。

-- ======================== setup.sql ========================
-- 喵喵小窩：資料庫設定（整段貼到 Supabase 的 SQL Editor 執行一次即可）

create extension if not exists pgcrypto with schema extensions;

-- ===== 資料表 =====
create table if not exists public.couples (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  created_at timestamptz not null default now()
);

create table if not exists public.members (
  user_id uuid primary key references auth.users on delete cascade,
  couple_id uuid not null references public.couples on delete cascade,
  name text not null default '',
  cat text not null default 'orange',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.messages (
  id bigserial primary key,
  couple_id uuid not null references public.couples on delete cascade,
  sender uuid not null default auth.uid(),
  name text not null default '',
  cat text not null default 'orange',
  body text not null check (char_length(body) between 1 and 1000),
  kind text not null default 'text',
  created_at timestamptz not null default now()
);
create index if not exists messages_couple_id_idx on public.messages (couple_id, id desc);

create table if not exists public.game_state (
  couple_id uuid not null references public.couples on delete cascade,
  game text not null,
  version int not null default 1,
  state jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (couple_id, game)
);

create table if not exists public.push_subs (
  endpoint text primary key,
  user_id uuid not null default auth.uid(),
  couple_id uuid not null references public.couples on delete cascade,
  sub jsonb not null,
  created_at timestamptz not null default now()
);

-- ===== 小工具：我屬於哪個小窩 =====
create or replace function public.my_couple() returns uuid
language sql stable security definer set search_path = public as $$
  select couple_id from public.members where user_id = auth.uid()
$$;

-- ===== 權限（只看得到自己小窩的資料） =====
alter table public.couples   enable row level security;
alter table public.members   enable row level security;
alter table public.messages  enable row level security;
alter table public.game_state enable row level security;
alter table public.push_subs enable row level security;

drop policy if exists couples_read on public.couples;
create policy couples_read on public.couples for select to authenticated using (id = public.my_couple());

drop policy if exists members_read on public.members;
create policy members_read on public.members for select to authenticated using (couple_id = public.my_couple());
drop policy if exists members_update_self on public.members;
create policy members_update_self on public.members for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and couple_id = public.my_couple());

drop policy if exists messages_read on public.messages;
create policy messages_read on public.messages for select to authenticated using (couple_id = public.my_couple());
drop policy if exists messages_insert on public.messages;
create policy messages_insert on public.messages for insert to authenticated
  with check (couple_id = public.my_couple() and sender = auth.uid());

drop policy if exists state_read on public.game_state;
create policy state_read on public.game_state for select to authenticated using (couple_id = public.my_couple());

drop policy if exists push_own on public.push_subs;
create policy push_own on public.push_subs for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and couple_id = public.my_couple());

-- ===== 建立小窩 =====
create or replace function public.create_couple(p_name text, p_cat text) returns json
language plpgsql security definer set search_path = public as $$
declare v_cid uuid; v_code text;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select m.couple_id, c.code into v_cid, v_code from members m join couples c on c.id = m.couple_id where m.user_id = auth.uid();
  if v_cid is not null then
    update members set name = left(p_name, 10), cat = p_cat, updated_at = now() where user_id = auth.uid();
    return json_build_object('couple_id', v_cid, 'code', v_code);
  end if;
  loop
    v_code := upper(substr(translate(encode(extensions.gen_random_bytes(8), 'base64'), '/+=0O1lI', ''), 1, 6));
    exit when length(v_code) = 6 and not exists (select 1 from couples where code = v_code);
  end loop;
  insert into couples(code) values (v_code) returning id into v_cid;
  insert into members(user_id, couple_id, name, cat) values (auth.uid(), v_cid, left(p_name, 10), p_cat);
  return json_build_object('couple_id', v_cid, 'code', v_code);
end $$;

-- ===== 用邀請碼加入（同名字的人視為換了手機，會取代舊的） =====
create or replace function public.join_couple(p_code text, p_name text, p_cat text) returns json
language plpgsql security definer set search_path = public as $$
declare v_cid uuid; v_code text; v_n int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select id, code into v_cid, v_code from couples where code = upper(trim(p_code));
  if v_cid is null then raise exception 'code_not_found'; end if;
  delete from members where couple_id = v_cid and name = left(p_name, 10) and user_id <> auth.uid();
  select count(*) into v_n from members where couple_id = v_cid and user_id <> auth.uid();
  if v_n >= 2 then raise exception 'full'; end if;
  insert into members(user_id, couple_id, name, cat) values (auth.uid(), v_cid, left(p_name, 10), p_cat)
    on conflict (user_id) do update set couple_id = excluded.couple_id, name = excluded.name, cat = excluded.cat, updated_at = now();
  return json_build_object('couple_id', v_cid, 'code', v_code);
end $$;

-- ===== 遊戲進度（版本號比對，避免兩人同時改到互相蓋掉） =====
create or replace function public.cas_state(p_game text, p_version int, p_state jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare v_cid uuid := public.my_couple(); v int;
begin
  if v_cid is null then raise exception 'no_couple'; end if;
  if octet_length(p_state::text) > 20000 then raise exception 'too_big'; end if;
  if p_version = 0 then
    insert into game_state(couple_id, game, version, state) values (v_cid, p_game, 1, p_state)
      on conflict do nothing returning version into v;
  else
    update game_state set state = p_state, version = version + 1, updated_at = now()
      where couple_id = v_cid and game = p_game and version = p_version returning version into v;
  end if;
  return v;
end $$;

revoke all on function public.create_couple(text, text) from anon, public;
revoke all on function public.join_couple(text, text, text) from anon, public;
revoke all on function public.cas_state(text, int, jsonb) from anon, public;
grant execute on function public.create_couple(text, text) to authenticated;
grant execute on function public.join_couple(text, text, text) to authenticated;
grant execute on function public.cas_state(text, int, jsonb) to authenticated;

-- ===== 即時同步 =====
do $$ begin
  begin alter publication supabase_realtime add table public.messages; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.game_state; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.members; exception when duplicate_object then null; end;
end $$;

select '設定完成 🐾' as result;
alter table public.messages add column if not exists media text;

-- （公開版：不開放上傳照片和語音，所以不建立儲存空間）

alter table public.members add column if not exists last_read bigint not null default 0;

-- 刪除小窩：小窩裡任何一個人都可以把整個小窩刪掉（聊天、遊戲紀錄、記事全部跟著刪除）
create or replace function public.delete_my_couple() returns void
language plpgsql security definer set search_path = public as $$
declare c uuid := public.my_couple();
begin
  if c is null then return; end if;
  delete from public.couples where id = c;
end $$;
revoke all on function public.delete_my_couple() from public, anon;
grant execute on function public.delete_my_couple() to authenticated;

-- ======================== update_4_truce.sql ========================
-- 喵喵小窩 更新 4（選用）：休戰旗時間到時，就算 App 沒開也會跳通知
create extension if not exists pg_cron;

create or replace function public.truce_tick() returns void
language plpgsql security definer set search_path = public as $$
declare r record; v_by uuid; v_other uuid;
begin
  for r in
    select couple_id, state from game_state
    where game = 'mood'
      and (state->'truce'->>'until') is not null
      and coalesce((state->'truce'->>'done')::boolean, false) = false
      and (state->'truce'->>'until')::bigint <= (extract(epoch from now())*1000)::bigint
  loop
    v_by := (r.state->'truce'->>'by')::uuid;
    select user_id into v_other from members where couple_id = r.couple_id and user_id <> v_by limit 1;
    update game_state set state = jsonb_set(state, '{truce,done}', 'true'::jsonb), version = version + 1, updated_at = now()
      where couple_id = r.couple_id and game = 'mood';
    insert into messages(couple_id, sender, name, cat, body, kind)
      values (r.couple_id, v_by, '喵喵小窩', 'orange', '🏳️ 冷靜時間到了，可以聊聊了嗎？💗', 'game');
    if v_other is not null then
      insert into messages(couple_id, sender, name, cat, body, kind)
        values (r.couple_id, v_other, '喵喵小窩', 'orange', '🏳️ 冷靜時間到了，去找 ta 聊聊吧 💗', 'ping');
    end if;
  end loop;
end $$;

select cron.unschedule(jobid) from cron.job where jobname = 'meow-truce';
select cron.schedule('meow-truce', '* * * * *', 'select public.truce_tick()');

select '休戰旗提醒設定完成 🏳️' as result;

-- ======================== update_8_site.sql ========================
-- 喵喵小窩 更新 8：限制整個網站最多幾組小窩＋站長看得到全站用量
-- 到 Supabase → SQL Editor → New query，整段貼上，
-- 先把下面的 你的邀請碼 換成你們自己的 6 碼邀請碼，再按 Run。

-- 1. 網站設定（最多幾組小窩，數字可以自己改）
create table if not exists public.app_settings (key text primary key, value int not null);
alter table public.app_settings enable row level security;   -- 沒有開放規則 = App 裡的人都改不了
insert into public.app_settings(key, value) values ('max_couples', 300)
  on conflict (key) do update set value = excluded.value;

-- 2. 超過上限就不能再建立新的小窩（已經有的小窩、加入別人的小窩都不受影響）
create or replace function public.limit_couples() returns trigger
language plpgsql security definer set search_path = public as $$
declare mx int; n int;
begin
  select value into mx from app_settings where key = 'max_couples';
  if mx is not null then
    select count(distinct couple_id) into n from members;
    if n >= mx then raise exception 'site_full'; end if;
  end if;
  return new;
end $$;
drop trigger if exists couples_limit on public.couples;
create trigger couples_limit before insert on public.couples for each row execute function public.limit_couples();

-- 3. 標記站長那一組（只有這一組看得到全站用量）
alter table public.couples add column if not exists is_owner boolean not null default false;
update public.couples set is_owner = true where code = upper('你的邀請碼');

-- 4. 全站用量（只回傳給站長那一組）
create or replace function public.site_usage() returns json
language plpgsql security definer set search_path = public, storage as $$
declare ok boolean; b bigint; n int; mx int;
begin
  select is_owner into ok from public.couples where id = public.my_couple();
  if not coalesce(ok, false) then return null; end if;
  select coalesce(sum((metadata->>'size')::bigint), 0) into b from storage.objects where bucket_id = 'photos';
  select count(distinct couple_id) into n from public.members;
  select value into mx from public.app_settings where key = 'max_couples';
  return json_build_object('bytes', b, 'couples', n, 'max', mx);
end $$;
revoke all on function public.site_usage() from public, anon;
grant execute on function public.site_usage() to authenticated;

-- 5. 看結果：你們那組 is_owner 應該是 true；最下面那行是目前有幾組在用
select c.code, c.is_owner, (select count(*) from public.members m where m.couple_id = c.id) as 人數
  from public.couples c order by c.is_owner desc, c.created_at;

-- ======================== update_9_memo.sql ========================
-- 喵喵小窩 更新 9：記事本的「提醒」準時推播
-- 到 Supabase → SQL Editor → New query，整段貼上按 Run 就好（不用改任何東西）。
-- 原理：每分鐘檢查一次有沒有到時間的提醒，到了就在聊天室放一則「⏰ 備忘錄」訊息，
--       原本的推播就會把通知送到要提醒的那個人手機上。

-- 1. 提醒表
create table if not exists public.memo_alarms (
  id bigserial primary key,
  couple_id uuid not null references public.couples on delete cascade,
  note_id text not null,
  body text not null check (char_length(body) between 1 and 300),
  due_at timestamptz not null,
  to_uid uuid not null,
  from_uid uuid not null default auth.uid(),
  fired boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists memo_alarms_due_idx on public.memo_alarms (fired, due_at);
alter table public.memo_alarms enable row level security;
drop policy if exists memo_rw on public.memo_alarms;
create policy memo_rw on public.memo_alarms for all to authenticated
  using (couple_id = public.my_couple()) with check (couple_id = public.my_couple());

-- 2. 到時間就送出：用「另一個人」當寄件人，推播才會送到要提醒的人（推播不會送給寄件人自己）
create or replace function public.fire_memos() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  with due as (
    update memo_alarms set fired = true
    where not fired and due_at <= now()
    returning couple_id, to_uid, from_uid, body
  )
  insert into messages (couple_id, sender, name, cat, body, kind)
  select d.couple_id,
         coalesce((select m.user_id from members m where m.couple_id = d.couple_id and m.user_id <> d.to_uid limit 1), d.from_uid),
         '喵喵備忘錄', 'orange', left(d.body, 1000), 'memo'
  from due d;
  get diagnostics n = row_count;
  delete from memo_alarms where fired and due_at < now() - interval '30 days';
  return n;
end $$;

-- 3. 每分鐘跑一次
create extension if not exists pg_cron;
select cron.unschedule('meow-memo') where exists (select 1 from cron.job where jobname = 'meow-memo');
select cron.schedule('meow-memo', '* * * * *', $$select public.fire_memos()$$);

-- ======================== update_10_public.sql ========================
-- 喵喵小窩 更新 10（公開版）：單人模式、自動清掉很久沒用的小窩
-- 到 Supabase → SQL Editor → New query，整段貼上按 Run 就好（重複執行也沒關係）。

-- 1. 記錄最後一次打開 App 的時間（每小時最多記一次）
create or replace function public.touch_me() returns void
language sql security definer set search_path = public as $$
  update members set updated_at = now()
  where user_id = auth.uid() and updated_at < now() - interval '1 hour';
$$;
revoke all on function public.touch_me() from public, anon;
grant execute on function public.touch_me() to authenticated;

-- 2. 單人模式的小窩不能再加入別人（同一個人換手機、用原本的暱稱重新進來可以）
create or replace function public.solo_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from game_state where couple_id = new.couple_id and game = 'room' and state->>'mode' = 'solo')
     and exists (select 1 from members where couple_id = new.couple_id and user_id <> new.user_id) then
    raise exception 'solo_nest';
  end if;
  return new;
end $$;
drop trigger if exists members_solo on public.members;
create trigger members_solo before insert or update of couple_id on public.members
  for each row execute function public.solo_guard();

-- 3. 90 天都沒有人打開的小窩自動刪除（聊天、遊戲紀錄、記事一起刪掉；站長那一組不會刪）
create or replace function public.cleanup_idle() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  delete from couples c
  where not coalesce(c.is_owner, false)
    and c.created_at < now() - interval '90 days'
    and not exists (select 1 from members m where m.couple_id = c.id and m.updated_at > now() - interval '90 days')
    and not exists (select 1 from game_state g where g.couple_id = c.id and g.updated_at > now() - interval '90 days')
    and not exists (select 1 from messages x where x.couple_id = c.id and x.created_at > now() - interval '90 days');
  get diagnostics n = row_count;
  -- 排程每分鐘都會留下執行紀錄，只留最近 3 天，免得慢慢吃掉資料庫空間
  begin delete from cron.job_run_details where end_time < now() - interval '3 days'; exception when others then null; end;
  return n;
end $$;
revoke all on function public.cleanup_idle() from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.unschedule('meow-cleanup') where exists (select 1 from cron.job where jobname = 'meow-cleanup');
select cron.schedule('meow-cleanup', '17 19 * * *', $$select public.cleanup_idle()$$);   -- 每天台灣時間凌晨 3:17

select '更新 10 完成 🐾' as result;


-- ======================== update_11_admin.sql ========================
-- 喵喵小窩 更新 11（公開版）：站長後台＋回報信箱
-- 到 Supabase → SQL Editor → New query，整段貼上按 Run（重複執行也沒關係）。

-- 1. 回報信箱（只能透過下面的函式讀寫，一般使用者看不到別人的回報）
create table if not exists public.feedback (
  id bigserial primary key,
  couple_id uuid references public.couples on delete set null,
  user_id uuid default auth.uid(),
  name text not null default '',
  code text not null default '',
  body text not null check (char_length(body) between 1 and 500),
  done boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.feedback enable row level security;

-- 2. 我是不是站長
create or replace function public.is_site_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_owner from couples where id = my_couple()), false)
$$;
revoke all on function public.is_site_owner() from public, anon;
grant execute on function public.is_site_owner() to authenticated;

-- 3. 使用者傳回報給站長（每個人一小時最多 3 則），同時推播通知站長
create or replace function public.send_feedback(p_body text) returns void
language plpgsql security definer set search_path = public as $$
declare v_cid uuid := my_couple(); v_name text; v_code text; v_owner uuid; v_ouid uuid; v_body text := left(trim(coalesce(p_body, '')), 500);
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if char_length(v_body) < 1 then raise exception 'empty'; end if;
  if (select count(*) from feedback where user_id = auth.uid() and created_at > now() - interval '1 hour') >= 3 then raise exception 'too_many'; end if;
  select name into v_name from members where user_id = auth.uid();
  select code into v_code from couples where id = v_cid;
  insert into feedback(couple_id, user_id, name, code, body) values (v_cid, auth.uid(), coalesce(v_name, ''), coalesce(v_code, ''), v_body);
  select id into v_owner from couples where is_owner limit 1;
  if v_owner is not null and v_owner is distinct from v_cid then
    select user_id into v_ouid from members where couple_id = v_owner order by created_at limit 1;
    if v_ouid is not null then
      insert into messages(couple_id, sender, name, cat, body, kind)
        values (v_owner, v_ouid, '喵喵小窩', 'orange', '📮 ' || coalesce(nullif(v_name, ''), '有人') || ' 傳了回報：' || left(v_body, 80), 'memo');
    end if;
  end if;
end $$;
revoke all on function public.send_feedback(text) from public, anon;
grant execute on function public.send_feedback(text) to authenticated;

-- 4. 站長看回報、標記已處理、刪除
create or replace function public.admin_feedback(p_all boolean default false) returns json
language plpgsql security definer set search_path = public as $$
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  return coalesce((select json_agg(f) from (
    select id, name, code, body, done, created_at from feedback
    where p_all or not done order by created_at desc limit 200) f), '[]'::json);
end $$;
create or replace function public.admin_feedback_set(p_id bigint, p_done boolean, p_delete boolean default false) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  if p_delete then delete from feedback where id = p_id; else update feedback set done = p_done where id = p_id; end if;
end $$;
revoke all on function public.admin_feedback(boolean) from public, anon;
revoke all on function public.admin_feedback_set(bigint, boolean, boolean) from public, anon;
grant execute on function public.admin_feedback(boolean) to authenticated;
grant execute on function public.admin_feedback_set(bigint, boolean, boolean) to authenticated;

-- 5. 全站使用狀況（只給站長；只有數字，看不到任何人的聊天內容）
create or replace function public.admin_stats() returns json
language plpgsql security definer set search_path = public as $$
declare r json;
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  with c as (
    select c.id, c.created_at,
      coalesce((select g.state->>'mode' from game_state g where g.couple_id = c.id and g.game = 'room'), 'couple') as mode,
      (select count(*) from members m where m.couple_id = c.id) as n,
      greatest(c.created_at,
        (select max(m.updated_at) from members m where m.couple_id = c.id),
        (select max(g.updated_at) from game_state g where g.couple_id = c.id),
        (select max(x.created_at) from messages x where x.couple_id = c.id)) as last
    from couples c where not c.is_owner
  )
  select json_build_object(
    'total', (select count(*) from c),
    'max', (select value from app_settings where key = 'max_couples'),
    'people', (select coalesce(sum(n), 0) from c),
    'waiting', (select count(*) from c where mode <> 'solo' and n < 2),
    'modes', (select coalesce(json_object_agg(mode, k), '{}'::json) from (select mode, count(*) k from c group by mode) t),
    'active1', (select count(*) from c where last > now() - interval '1 day'),
    'active7', (select count(*) from c where last > now() - interval '7 days'),
    'new7', (select count(*) from c where created_at > now() - interval '7 days'),
    'idle60', (select count(*) from c where last < now() - interval '60 days'),
    'msgs7', (select count(*) from messages x where x.created_at > now() - interval '7 days' and x.couple_id in (select id from c)),
    'db', pg_database_size(current_database()),
    'unread', (select count(*) from feedback where not done)
  ) into r;
  return r;
end $$;
revoke all on function public.admin_stats() from public, anon;
grant execute on function public.admin_stats() to authenticated;

select '更新 11 完成 🐾' as result;

-- ======================== update_12_reply.sql ========================
-- 喵喵小窩 更新 12（公開版）：站長可以回覆回報，使用者會收到通知
-- 到 Supabase → SQL Editor → New query，整段貼上按 Run（重複執行也沒關係）。

alter table public.feedback add column if not exists reply text;
alter table public.feedback add column if not exists replied_at timestamptz;

-- 站長看回報（多了回覆內容）
create or replace function public.admin_feedback(p_all boolean default false) returns json
language plpgsql security definer set search_path = public as $$
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  return coalesce((select json_agg(f) from (
    select id, name, code, body, done, reply, replied_at, created_at, (couple_id is not null) as alive from feedback
    where p_all or not done order by created_at desc limit 200) f), '[]'::json);
end $$;

-- 站長回覆：存起來、標成已處理，並在對方的小窩放一則通知（會推播到傳回報的那個人）
create or replace function public.admin_reply(p_id bigint, p_body text) returns void
language plpgsql security definer set search_path = public as $$
declare f record; v_body text := left(trim(coalesce(p_body, '')), 500); v_sender uuid;
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  if char_length(v_body) < 1 then raise exception 'empty'; end if;
  select * into f from feedback where id = p_id;
  if f.id is null then raise exception 'not_found'; end if;
  update feedback set reply = v_body, replied_at = now(), done = true where id = p_id;
  if f.couple_id is not null and exists (select 1 from members where user_id = f.user_id and couple_id = f.couple_id) then
    -- 推播不會送給寄件人：雙人小窩用另一個人當寄件人；單人小窩推播會送給自己
    select coalesce((select user_id from members where couple_id = f.couple_id and user_id <> f.user_id limit 1), f.user_id) into v_sender;
    insert into messages(couple_id, sender, name, cat, body, kind)
      values (f.couple_id, v_sender, '喵喵小窩', 'orange', '📮 站長回覆了你的回報：' || left(v_body, 200), 'memo');
  end if;
end $$;
revoke all on function public.admin_reply(bigint, text) from public, anon;
grant execute on function public.admin_reply(bigint, text) to authenticated;

-- 使用者看自己的回報和站長的回覆
create or replace function public.my_feedback() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(f), '[]'::json) from (
    select id, body, reply, replied_at, created_at from feedback
    where user_id = auth.uid() order by created_at desc limit 20) f
$$;
revoke all on function public.my_feedback() from public, anon;
grant execute on function public.my_feedback() to authenticated;

select '更新 12 完成 🐾' as result;

-- ======================== update_13_unsend.sql ========================
-- 喵喵小窩 更新 13（公開版）：收回訊息
-- 到 Supabase → SQL Editor → New query，整段貼上按 Run（重複執行也沒關係）。

-- 只能收回自己傳的一般訊息（文字、貼圖、戳一下、信、回覆），系統訊息不能收回
create or replace function public.unsend_message(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from messages
  where id = p_id and sender = auth.uid() and couple_id = my_couple()
    and kind in ('text', 'sticker', 'poke', 'letter', 'image', 'voice');
  if not found then raise exception 'cannot_unsend'; end if;
end $$;
revoke all on function public.unsend_message(bigint) from public, anon;
grant execute on function public.unsend_message(bigint) to authenticated;

select '更新 13 完成 🐾' as result;

-- ======================== update_14_thread.sql ========================

alter table public.feedback add column if not exists reply text;
alter table public.feedback add column if not exists replied_at timestamptz;
alter table public.feedback add column if not exists thread jsonb not null default '[]'::jsonb;
alter table public.feedback add column if not exists user_seen boolean not null default true;
alter table public.feedback add column if not exists last_at timestamptz not null default now();

-- 舊的回報搬進對話裡（已經有站長回覆的，標成使用者還沒看過）
update public.feedback set
  thread = jsonb_build_array(jsonb_build_object('by', 'u', 'body', body, 'at', created_at))
           || case when reply is not null then jsonb_build_array(jsonb_build_object('by', 'a', 'body', reply, 'at', replied_at)) else '[]'::jsonb end,
  user_seen = (reply is null),
  last_at = coalesce(replied_at, created_at)
where thread = '[]'::jsonb;

-- 推播通知站長（站長自己傳的不用通知）
create or replace function public.notify_owner(p_text text) returns void
language plpgsql security definer set search_path = public as $$
declare v_owner uuid; v_ouid uuid;
begin
  select id into v_owner from couples where is_owner limit 1;
  if v_owner is null or v_owner is not distinct from my_couple() then return; end if;
  select user_id into v_ouid from members where couple_id = v_owner order by created_at limit 1;
  if v_ouid is not null then
    insert into messages(couple_id, sender, name, cat, body, kind) values (v_owner, v_ouid, '喵喵小窩', 'orange', p_text, 'memo');
  end if;
end $$;
revoke all on function public.notify_owner(text) from public, anon, authenticated;

-- 一小時最多 10 則（新回報＋追加回覆一起算）
create or replace function public.fb_rate_ok() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select count(*) from feedback f, jsonb_array_elements(f.thread) t
    where f.user_id = auth.uid() and t->>'by' = 'u' and (t->>'at')::timestamptz > now() - interval '1 hour'), 0) < 10
$$;
revoke all on function public.fb_rate_ok() from public, anon, authenticated;

-- 1. 傳新的回報
create or replace function public.send_feedback(p_body text) returns void
language plpgsql security definer set search_path = public as $$
declare v_cid uuid := my_couple(); v_name text; v_code text; v_body text := left(trim(coalesce(p_body, '')), 500);
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if char_length(v_body) < 1 then raise exception 'empty'; end if;
  if not fb_rate_ok() then raise exception 'too_many'; end if;
  select name into v_name from members where user_id = auth.uid();
  select code into v_code from couples where id = v_cid;
  insert into feedback(couple_id, user_id, name, code, body, thread, last_at)
    values (v_cid, auth.uid(), coalesce(v_name, ''), coalesce(v_code, ''), v_body,
            jsonb_build_array(jsonb_build_object('by', 'u', 'body', v_body, 'at', now())), now());
  perform notify_owner('📮 ' || coalesce(nullif(v_name, ''), '有人') || ' 傳了回報：' || left(v_body, 80));
end $$;
revoke all on function public.send_feedback(text) from public, anon;
grant execute on function public.send_feedback(text) to authenticated;

-- 2. 使用者在同一則回報裡再回覆站長
create or replace function public.feedback_followup(p_id bigint, p_body text) returns void
language plpgsql security definer set search_path = public as $$
declare f record; v_body text := left(trim(coalesce(p_body, '')), 500);
begin
  if char_length(v_body) < 1 then raise exception 'empty'; end if;
  select * into f from feedback where id = p_id and user_id = auth.uid();
  if f.id is null then raise exception 'not_found'; end if;
  if jsonb_array_length(f.thread) >= 60 then raise exception 'too_long'; end if;
  if not fb_rate_ok() then raise exception 'too_many'; end if;
  update feedback set thread = thread || jsonb_build_array(jsonb_build_object('by', 'u', 'body', v_body, 'at', now())),
    done = false, last_at = now() where id = p_id;
  perform notify_owner('📮 ' || coalesce(nullif(f.name, ''), '有人') || ' 回覆了：' || left(v_body, 80));
end $$;
revoke all on function public.feedback_followup(bigint, text) from public, anon;
grant execute on function public.feedback_followup(bigint, text) to authenticated;

-- 3. 站長回覆（加進對話、標成已處理、推播給對方）
create or replace function public.admin_reply(p_id bigint, p_body text) returns void
language plpgsql security definer set search_path = public as $$
declare f record; v_body text := left(trim(coalesce(p_body, '')), 500); v_sender uuid;
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  if char_length(v_body) < 1 then raise exception 'empty'; end if;
  select * into f from feedback where id = p_id;
  if f.id is null then raise exception 'not_found'; end if;
  update feedback set thread = thread || jsonb_build_array(jsonb_build_object('by', 'a', 'body', v_body, 'at', now())),
    reply = v_body, replied_at = now(), done = true, user_seen = false, last_at = now() where id = p_id;
  if f.couple_id is not null and exists (select 1 from members where user_id = f.user_id and couple_id = f.couple_id) then
    -- 推播不會送給寄件人：雙人小窩用另一個人當寄件人；單人小窩推播會送給自己
    select coalesce((select user_id from members where couple_id = f.couple_id and user_id <> f.user_id limit 1), f.user_id) into v_sender;
    insert into messages(couple_id, sender, name, cat, body, kind)
      values (f.couple_id, v_sender, '喵喵小窩', 'orange', '📮 站長回覆了你的回報：' || left(v_body, 200), 'memo');
  end if;
end $$;
revoke all on function public.admin_reply(bigint, text) from public, anon;
grant execute on function public.admin_reply(bigint, text) to authenticated;

-- 4. 站長看回報（含整段對話；最近有動靜的在上面）
create or replace function public.admin_feedback(p_all boolean default false) returns json
language plpgsql security definer set search_path = public as $$
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  return coalesce((select json_agg(f) from (
    select id, name, code, body, done, reply, replied_at, thread, last_at, created_at, (couple_id is not null) as alive from feedback
    where p_all or not done order by last_at desc limit 200) f), '[]'::json);
end $$;

-- 5. 使用者看自己的回報和站長的回覆
create or replace function public.my_feedback() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(f), '[]'::json) from (
    select id, body, reply, replied_at, thread, user_seen, last_at, created_at from feedback
    where user_id = auth.uid() order by last_at desc limit 20) f
$$;
revoke all on function public.my_feedback() from public, anon;
grant execute on function public.my_feedback() to authenticated;

-- 6. 有幾則站長回覆還沒看
create or replace function public.my_feedback_unread() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from feedback where user_id = auth.uid() and not user_seen
$$;
revoke all on function public.my_feedback_unread() from public, anon;
grant execute on function public.my_feedback_unread() to authenticated;

-- 7. 看過了
create or replace function public.my_feedback_seen() returns void
language sql security definer set search_path = public as $$
  update feedback set user_seen = true where user_id = auth.uid() and not user_seen
$$;
revoke all on function public.my_feedback_seen() from public, anon;
grant execute on function public.my_feedback_seen() to authenticated;

select '更新 14 完成 🐾' as result;

-- ======================== update_15_users.sql ========================

-- 1. 使用者名單（每個小窩、裡面的人、最後上線時間）
create or replace function public.admin_users() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  return coalesce((select json_agg(x order by x.last_at desc) from (
    select c.id, c.code, c.created_at, coalesce(c.is_owner, false) as owner,
      coalesce((select g.state->>'mode' from game_state g where g.couple_id = c.id and g.game = 'room'), 'couple') as mode,
      coalesce((select json_agg(json_build_object('uid', m.user_id, 'name', m.name, 'cat', m.cat, 'seen', m.updated_at, 'joined', m.created_at) order by m.created_at)
        from members m where m.couple_id = c.id), '[]'::json) as members,
      greatest(c.created_at, (select max(m.updated_at) from members m where m.couple_id = c.id)) as last_at,
      (select count(*) from messages x where x.couple_id = c.id) as msgs
    from couples c) x), '[]'::json);
end $$;
revoke all on function public.admin_users() from public, anon;
grant execute on function public.admin_users() to authenticated;

-- 2. 刪除整個小窩（聊天、遊戲紀錄、記事一起刪；站長自己的小窩不能刪）
create or replace function public.admin_delete_couple(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  if exists (select 1 from couples where id = p_id and coalesce(is_owner, false)) then raise exception 'owner_nest'; end if;
  delete from couples where id = p_id;
end $$;
revoke all on function public.admin_delete_couple(uuid) from public, anon;
grant execute on function public.admin_delete_couple(uuid) to authenticated;

-- 3. 把某個人移出小窩（小窩留著；如果小窩沒人了就一起刪掉）
create or replace function public.admin_remove_member(p_uid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_cid uuid;
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  select couple_id into v_cid from members where user_id = p_uid;
  if v_cid is null then raise exception 'not_found'; end if;
  if exists (select 1 from couples where id = v_cid and coalesce(is_owner, false)) then raise exception 'owner_nest'; end if;
  delete from push_subs where user_id = p_uid;
  delete from members where user_id = p_uid;
  if not exists (select 1 from members where couple_id = v_cid) then delete from couples where id = v_cid; end if;
end $$;
revoke all on function public.admin_remove_member(uuid) from public, anon;
grant execute on function public.admin_remove_member(uuid) to authenticated;

select '更新 15 完成 🐾' as result;

-- ======================== update_16_coadmin.sql ========================

-- 1. 站長小窩改成情侶模式（這樣第二個人才能加入）
update public.game_state set state = jsonb_set(state, '{mode}', '"couple"'), updated_at = now()
where game = 'room' and couple_id = (select id from couples where is_owner limit 1) and state->>'mode' = 'solo';

-- 2. 誰是站長本人（站長小窩裡最早加入的人）
create or replace function public.is_site_boss() returns boolean
language sql stable security definer set search_path = public as $$
  select is_site_owner() and auth.uid() = (select user_id from members
    where couple_id = (select id from couples where is_owner limit 1) order by created_at limit 1)
$$;
revoke all on function public.is_site_boss() from public, anon;
grant execute on function public.is_site_boss() to authenticated;

create or replace function public.my_admin_role() returns text
language sql stable security definer set search_path = public as $$
  select case when is_site_boss() then 'boss' when is_site_owner() then 'admin' else null end
$$;
revoke all on function public.my_admin_role() from public, anon;
grant execute on function public.my_admin_role() to authenticated;

-- 3. 只有站長本人能刪除小窩、移出別人、刪除回報
create or replace function public.admin_delete_couple(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_site_boss() then raise exception 'not_boss'; end if;
  if exists (select 1 from couples where id = p_id and coalesce(is_owner, false)) then raise exception 'owner_nest'; end if;
  delete from couples where id = p_id;
end $$;

create or replace function public.admin_remove_member(p_uid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_cid uuid;
begin
  if not is_site_boss() then raise exception 'not_boss'; end if;
  select couple_id into v_cid from members where user_id = p_uid;
  if v_cid is null then raise exception 'not_found'; end if;
  if exists (select 1 from couples where id = v_cid and coalesce(is_owner, false)) then raise exception 'owner_nest'; end if;
  delete from push_subs where user_id = p_uid;
  delete from members where user_id = p_uid;
  if not exists (select 1 from members where couple_id = v_cid) then delete from couples where id = v_cid; end if;
end $$;

create or replace function public.admin_feedback_set(p_id bigint, p_done boolean, p_delete boolean default false) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  if p_delete then
    if not is_site_boss() then raise exception 'not_boss'; end if;
    delete from feedback where id = p_id;
  else update feedback set done = p_done where id = p_id; end if;
end $$;

-- 4. 有人傳回報時，兩個管理員都會收到推播
--    （推播會送給「寄件人以外」的人，所以每個人各送一則、寄件人填另一個人）
create or replace function public.notify_owner(p_text text) returns void
language plpgsql security definer set search_path = public as $$
declare v_owner uuid; m record; v_from uuid;
begin
  select id into v_owner from couples where is_owner limit 1;
  if v_owner is null or v_owner is not distinct from my_couple() then return; end if;
  for m in select user_id from members where couple_id = v_owner loop
    select coalesce((select user_id from members where couple_id = v_owner and user_id <> m.user_id limit 1), m.user_id) into v_from;
    insert into messages(couple_id, sender, name, cat, body, kind) values (v_owner, v_from, '喵喵小窩', 'orange', p_text, 'memo');
  end loop;
end $$;
revoke all on function public.notify_owner(text) from public, anon, authenticated;

select '更新 16 完成 🐾' as result;

-- ======================== update_17_waiting.sql ========================
create or replace function public.cleanup_idle() returns int
language plpgsql security definer set search_path = public as $$
declare n int; n2 int;
begin
  -- 90 天都沒人打開的小窩
  delete from couples c
  where not coalesce(c.is_owner, false)
    and c.created_at < now() - interval '90 days'
    and not exists (select 1 from members m where m.couple_id = c.id and m.updated_at > now() - interval '90 days')
    and not exists (select 1 from game_state g where g.couple_id = c.id and g.updated_at > now() - interval '90 days')
    and not exists (select 1 from messages x where x.couple_id = c.id and x.created_at > now() - interval '90 days');
  get diagnostics n = row_count;
  -- 雙人小窩（情侶／閨蜜／兄弟）開了 14 天還是只有一個人，而且 14 天都沒打開
  delete from couples c
  where not coalesce(c.is_owner, false)
    and c.created_at < now() - interval '14 days'
    and coalesce((select g.state->>'mode' from game_state g where g.couple_id = c.id and g.game = 'room'), 'couple') <> 'solo'
    and (select count(*) from members m where m.couple_id = c.id) < 2
    and not exists (select 1 from members m where m.couple_id = c.id and m.updated_at > now() - interval '14 days')
    and not exists (select 1 from game_state g where g.couple_id = c.id and g.game <> 'room' and g.updated_at > now() - interval '14 days')
    and not exists (select 1 from messages x where x.couple_id = c.id and x.created_at > now() - interval '14 days');
  get diagnostics n2 = row_count;
  begin delete from cron.job_run_details where end_time < now() - interval '3 days'; exception when others then null; end;
  return n + n2;
end $$;
revoke all on function public.cleanup_idle() from public, anon, authenticated;

select '更新 17 完成 🐾' as result;
-- ======================== update_18_anticheat.sql ========================
-- 喵喵小窩 更新 18：遊戲防作弊
-- 改過手機上的程式也拿不到好處：貓幣、家具、夾娃娃機的娃娃都由伺服器檢查
--  1. 貓幣：一次最多 +100、每人每天最多賺 1000，超過的不算
--  2. 家具：一定要扣到足夠的貓幣才買得到
--  3. 夾娃娃機：今天的娃娃由伺服器決定、投幣由伺服器扣、夾到的娃娃一定要是今天機台裡有的，而且不能比投幣次數多
--  4. 不能改別人的紀錄（最高分、收藏…）

create table if not exists public.coin_daily (user_id uuid not null, day date not null, earned int not null default 0, primary key (user_id, day));
alter table public.coin_daily enable row level security;
create table if not exists public.claw_days (day date primary key, kinds text[] not null);
alter table public.claw_days enable row level security;
create table if not exists public.claw_plays (user_id uuid not null, day date not null, free int not null default 0, plays int not null default 0, wins int not null default 0, primary key (user_id, day));
alter table public.claw_plays enable row level security;

create or replace function public.tw_today() returns date language sql stable as $$ select (now() at time zone 'Asia/Taipei')::date $$;

-- 娃娃清單（要跟 games/claw.js 一樣）：id、稀有度 0 普通 1 稀有 2 超稀有
create or replace function public.claw_prize_list() returns table(id text, rar int) language sql immutable as $$
  values ('cat_orange',0),('cat_white',0),('cat_gray',0),('cat_loaf',0),('cat_sleepy',0),('cat_heart',0),('cat_grump',0),('cat_wow',0),('cat_cry',0),('cat_bsleep',0),('cat_black',1),('cat_calico',1),('cat_curl',1),('cat_bloaf',1),('cat_wave',1),('cat_ccurl',1),('mouse',0),('chick',0),('bear',0),('dog',0),('frog',0),('bird',0),('pig',0),('rabbit',1),('penguin',1),('fish_dry',0),('donut',0),('pudding',0),('boba',0),('onigiri',0),('icecream',0),('milk',0),('cake',1),('sushi',1),('pillow_fish',0),('pillow_heart',0),('pillow_paw',0),('yarn',0),('bell',0),('cloud',0),('ribbon',0),('mushroom',0),('cactus',0),('pillow_star',1),('fish_pink',1),('moon',1),('gift',1),('sp_gold',2),('sp_rainbow',2),('sp_crown',2),('sp_angel',2),('sp_night',2)
$$;
-- 舊版收藏用編號存，換成 id
create or replace function public.claw_norm(c jsonb) returns jsonb language plpgsql immutable as $$
declare old text[] := array['cat_orange','cat_white','cat_gray','cat_loaf','pillow_fish','pillow_heart','pillow_paw','mouse','cat_black','cat_calico','cat_curl','pillow_star','fish_pink','sp_gold','sp_rainbow','sp_crown','sp_angel'];
  r jsonb := '{}'::jsonb; k text; v text; n int; id text;
begin
  if c is null or jsonb_typeof(c) <> 'object' then return r; end if;
  for k, v in select * from jsonb_each_text(c) loop
    id := case when k ~ '^\d+$' then old[k::int + 1] else k end;
    n := case when v ~ '^-?\d+$' then v::int else 0 end;
    if id is not null and n <> 0 then r := r || jsonb_build_object(id, coalesce((r->>id)::int, 0) + n); end if;
  end loop;
  return r;
end $$;

-- 家具價格（要跟 games/petdeco.js 一樣）
create or replace function public.pet_price(p_id text) returns int language sql immutable as $$
  select price from (values ('cushion_pink',30),('cushion_blue',30),('cushion_mint',30),('cushion_yellow',30),('cushion_purple',30),('cushion_orange',30),('bed_pink',60),('bed_blue',60),('bed_mint',60),('bed_yellow',60),('bed_purple',60),('bed_gray',60),('yarn_pink',20),('yarn_blue',20),('yarn_mint',20),('yarn_yellow',20),('yarn_purple',20),('yarn_red',20),('tunnel_pink',90),('tunnel_blue',90),('tunnel_mint',90),('tunnel_yellow',90),('tunnel_purple',90),('sofa_pink',180),('sofa_blue',180),('sofa_mint',180),('sofa_yellow',180),('sofa_purple',180),('bigbed_pink',260),('bigbed_blue',260),('bigbed_mint',260),('bigbed_purple',260),('lamp_pink',80),('lamp_yellow',80),('lamp_mint',80),('lamp_purple',80),('table_brown',70),('table_white',70),('table_pink',70),('shelf_brown',150),('shelf_white',150),('tv_pink',160),('tv_mint',160),('tv_gray',160),('fridge_pink',200),('fridge_mint',200),('fridge_blue',200),('piano_black',320),('piano_white',320),('radio_red',70),('radio_mint',70),('radio_yellow',70),('balloon_pink',25),('balloon_blue',25),('balloon_mint',25),('balloon_yellow',25),('balloon_purple',25),('balloon_red',25),('gift_pink',40),('gift_blue',40),('gift_mint',40),('gift_yellow',40),('gift_purple',40),('teddy_brown',90),('teddy_white',90),('teddy_pink',90),('mouse_gray',15),('mouse_pink',15),('mouse_white',15),('hammock_pink',120),('hammock_blue',120),('hammock_mint',120),('hammock_yellow',120),('tulip_pink',45),('tulip_red',45),('tulip_yellow',45),('tulip_purple',45),('posterH_white',50),('posterH_yellow',50),('posterH_blue',50),('posterS_navy',50),('posterS_purple',50),('posterS_pink',50),('wshelf_brown',60),('wshelf_white',60),('cake_pink',55),('cake_brown',55),('cake_mint',55),('curtain_pink',70),('curtain_blue',70),('curtain_mint',70),('curtain_yellow',70),('cactus',35),('sunflower',45),('mirror',110),('moon',70),('xmas',220),('pumpkin',60),('snowman',90),('duck',30),('fishbowl',80),('catclock',90),('rainbowW',65),('stars',40),('bunting',55),('fan',75),('catpic',85),('plant2',95),('aquariumBig',380),('castle',450),('wpPink',60),('wpBlue',60),('wpMint',80),('wpYellow',80),('wpPurple',100),('wpWood',120),('wpNight',150),('wpSakura',150),('wpBrick',130),('wpHeart',120),('flTile',70),('flBlue',80),('flPink',80),('flGrass',110),('flDark',90),('flCarpet',70),('flTatami',120),('rugDot',50),('rugMint',40),('rugStripe',60),('rugPurple',50),('rugGray',40),('rugStar',80),('beret_red',50),('beret_navy',50),('beret_pink',50),('beret_black',50),('beret_yellow',50),('beanie_red',60),('beanie_blue',60),('beanie_mint',60),('beanie_pink',60),('beanie_yellow',60),('clip_pink',35),('clip_blue',35),('clip_mint',35),('clip_yellow',35),('clip_purple',35),('flowerclip_pink',35),('flowerclip_yellow',35),('flowerclip_purple',35),('flowerclip_blue',35),('party_pink',45),('party_blue',45),('party_mint',45),('party_yellow',45),('bunny_white',90),('bunny_pink',90),('bunny_black',90),('tophat_black',120),('tophat_navy',120),('tophat_red',120),('frog_mint',110),('crown2_blue',260),('crown2_purple',260),('crown2_red',260),('antler',90),('halo',150),('horns',120),('chef',80),('sailor',80),('rainhat',60),('pumpkinhat',90),('sprout',30),('cherry',40),('tie_red',60),('tie_navy',60),('tie_yellow',60),('tie_pink',60),('bowtie_blue',45),('bowtie_black',45),('bowtie_yellow',45),('bowtie_mint',45),('bowtie_purple',45),('scarf2_red',70),('scarf2_pink',70),('scarf2_mint',70),('scarf2_yellow',70),('bell2_blue',55),('bell2_mint',55),('bell2_purple',55),('bell2_black',55),('heartN_pink',80),('heartN_red',80),('heartN_purple',80),('starN',80),('bib',50),('lei',90),('glasses',70),('shades',90),('cglass_pink',80),('cglass_yellow',80),('cglass_blue',80),('glass3d',70),('monocle',100),('blush',25),('star_eye',30)) as t(id, price) where id = p_id
$$;

-- 今天機台裡的 22 隻（台灣時間每天 0 點換，大家一樣）
create or replace function public.claw_lineup() returns text[]
language plpgsql security definer set search_path = public as $$
declare d date := tw_today(); k text[]; j int; r float; t int; pick text;
begin
  select kinds into k from claw_days where day = d;
  if k is not null then return k; end if;
  k := '{}';
  for j in 1..22 loop
    r := random(); t := case when r < .07 then 2 when r < .32 then 1 else 0 end;
    select id into pick from claw_prize_list() where rar = t and not (id = any(k)) order by random() limit 1;
    if pick is null then select id into pick from claw_prize_list() where rar = t order by random() limit 1; end if;
    k := k || pick;
  end loop;
  insert into claw_days(day, kinds) values (d, k) on conflict (day) do nothing;
  delete from claw_days where day < d - 7;
  delete from claw_plays where day < d - 7;
  delete from coin_daily where day < d - 7;
  select kinds into k from claw_days where day = d;
  return k;
end $$;

create or replace function public.claw_status() returns json
language plpgsql security definer set search_path = public as $$
declare p claw_plays; d date := tw_today();
begin
  if my_couple() is null then raise exception 'no_couple'; end if;
  select * into p from claw_plays where user_id = auth.uid() and day = d;
  return json_build_object('day', d, 'lineup', claw_lineup(), 'free_left', greatest(0, 10 - coalesce(p.free, 0)),
    'plays', coalesce(p.plays, 0), 'wins', coalesce(p.wins, 0), 'admin', is_site_owner());
end $$;

-- 投幣：站長無限次；一般人每天 10 次免費，之後 1 次扣 1 個貓幣（伺服器扣）
create or replace function public.claw_pay() returns json
language plpgsql security definer set search_path = public as $$
declare c uuid := my_couple(); d date := tw_today(); p claw_plays;
begin
  if c is null then raise exception 'no_couple'; end if;
  insert into claw_plays(user_id, day) values (auth.uid(), d) on conflict do nothing;
  select * into p from claw_plays where user_id = auth.uid() and day = d for update;
  if is_site_owner() then
    update claw_plays set plays = plays + 1 where user_id = auth.uid() and day = d;
    return json_build_object('ok', true, 'free_left', 10);
  end if;
  if p.free < 10 then
    update claw_plays set free = free + 1, plays = plays + 1 where user_id = auth.uid() and day = d;
    return json_build_object('ok', true, 'free_left', 9 - p.free);
  end if;
  update game_state set state = jsonb_set(state, '{coins}', to_jsonb((state->>'coins')::int - 1)), version = version + 1, updated_at = now()
    where couple_id = c and game = 'pet' and jsonb_typeof(state->'coins') = 'number' and (state->>'coins')::int >= 1;
  if not found then return json_build_object('ok', false, 'reason', 'coins', 'free_left', 0); end if;
  update claw_plays set plays = plays + 1 where user_id = auth.uid() and day = d;
  return json_build_object('ok', true, 'free_left', 0);
end $$;

-- 檢查每一次遊戲存檔；有問題就擋下來（或把多拿的貓幣扣回去）
create or replace function public.guard_state(p_game text, p_old jsonb, p_new jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me text := auth.uid()::text; k text; u text; id text; dlt int;
  oc int; nc int; cost int := 0; gain int; v_earned int; pr int;
  o jsonb; n jsonb; win_id text; gift_id text; shiny_id text; recv_id text; recv_user text; p claw_plays;
begin
  p_old := coalesce(p_old, '{}'::jsonb);
  if jsonb_typeof(p_new) <> 'object' then return p_new; end if;
  -- 1. 不能改別人的紀錄（快手對決會同時寫兩個人的成績，所以不檢查）
  if p_game <> 'quickdraw' then
    foreach k in array array['best','plays','luck','tries','day','first','shiny'] loop
      for u in select x from jsonb_object_keys(case when jsonb_typeof(p_old->k) = 'object' then p_old->k else '{}' end) x
               union select x from jsonb_object_keys(case when jsonb_typeof(p_new->k) = 'object' then p_new->k else '{}' end) x loop
        if u <> me and u ~ '^[0-9a-f]{8}-[0-9a-f]{4}-' and (p_new->k->u) is distinct from (p_old->k->u) then raise exception 'not_yours'; end if;
      end loop;
    end loop;
  end if;

  -- 2. 貓幣和家具
  if p_game = 'pet' then
    oc := case when jsonb_typeof(p_old->'coins') = 'number' then floor((p_old->>'coins')::numeric)::int else 0 end;
    nc := case when jsonb_typeof(p_new->'coins') = 'number' then floor((p_new->>'coins')::numeric)::int else oc end;
    if nc < 0 then raise exception 'bad_coins'; end if;
    if jsonb_typeof(p_new->'owned') = 'array' then
      for id in select x from jsonb_array_elements_text(p_new->'owned') x
                except select x from jsonb_array_elements_text(case when jsonb_typeof(p_old->'owned') = 'array' then p_old->'owned' else '[]' end) x loop
        pr := pet_price(id); if pr is null then raise exception 'bad_item'; end if; cost := cost + pr;
      end loop;
    end if;
    if cost > 0 then
      if nc > oc - cost then raise exception 'not_enough_coins'; end if;
    elsif nc > oc then
      gain := least(nc - oc, 100);
      insert into coin_daily(user_id, day, earned) values (auth.uid(), tw_today(), 0) on conflict do nothing;
      select cd.earned into v_earned from coin_daily cd where cd.user_id = auth.uid() and cd.day = tw_today() for update;
      gain := greatest(0, least(gain, 1000 - v_earned));
      update coin_daily set earned = earned + gain where user_id = auth.uid() and day = tw_today();
      nc := oc + gain;
    end if;
    p_new := jsonb_set(p_new, '{coins}', to_jsonb(nc));
  end if;

  -- 3. 夾娃娃機
  if p_game = 'claw' then
    o := claw_norm(p_old->'col'->me); n := claw_norm(p_new->'col'->me);
    for id in select x from jsonb_object_keys(o || n) x loop
      dlt := coalesce((n->>id)::int, 0) - coalesce((o->>id)::int, 0);
      if dlt = 0 then continue; end if;
      if dlt = 1 and win_id is null then win_id := id;
      elsif dlt = -1 and gift_id is null then gift_id := id;
      elsif dlt = -2 and shiny_id is null then shiny_id := id;
      else raise exception 'bad_claw'; end if;
    end loop;
    for u in select x from jsonb_object_keys(case when jsonb_typeof(p_old->'col') = 'object' then p_old->'col' else '{}' end) x
             union select x from jsonb_object_keys(case when jsonb_typeof(p_new->'col') = 'object' then p_new->'col' else '{}' end) x loop
      if u = me then continue; end if;
      o := claw_norm(p_old->'col'->u); n := claw_norm(p_new->'col'->u);
      for id in select x from jsonb_object_keys(o || n) x loop
        dlt := coalesce((n->>id)::int, 0) - coalesce((o->>id)::int, 0);
        if dlt = 0 then continue; end if;
        if dlt = 1 and recv_id is null then recv_id := id; recv_user := u; else raise exception 'not_yours'; end if;
      end loop;
    end loop;
    if (win_id is not null)::int + (gift_id is not null)::int + (shiny_id is not null)::int > 1 then raise exception 'bad_claw'; end if;
    -- 送給 ta：自己少 1 個、同一個小窩的 ta 多 1 個
    if gift_id is not null or recv_id is not null then
      if gift_id is distinct from recv_id or not exists (select 1 from members where user_id::text = recv_user and couple_id = my_couple()) then raise exception 'bad_gift'; end if;
    end if;
    -- 閃亮版：要有 3 個，用掉 2 個
    if shiny_id is not null then
      if coalesce((claw_norm(p_old->'col'->me)->>shiny_id)::int, 0) < 3 or (p_new->'shiny'->me->shiny_id) is null or (p_old->'shiny'->me->shiny_id) is not null then raise exception 'bad_shiny'; end if;
    end if;
    for id in select x from jsonb_object_keys(case when jsonb_typeof(p_new->'shiny'->me) = 'object' then p_new->'shiny'->me else '{}' end) x
              except select x from jsonb_object_keys(case when jsonb_typeof(p_old->'shiny'->me) = 'object' then p_old->'shiny'->me else '{}' end) x loop
      if id is distinct from shiny_id then raise exception 'bad_shiny'; end if;
    end loop;
    if jsonb_typeof(p_old->'shiny'->me) = 'object' and exists (select 1 from jsonb_object_keys(p_old->'shiny'->me) x where (p_new->'shiny'->me->x) is null) then raise exception 'bad_shiny'; end if;
    -- 夾到：一定要是今天機台裡有的，而且一次投幣最多算 2 隻（同時掉 2 隻進出口）
    if win_id is not null then
      if not (win_id = any(claw_lineup())) then raise exception 'not_in_machine'; end if;
      select * into p from claw_plays where user_id = auth.uid() and day = tw_today() for update;
      if not found or p.wins >= p.plays * 2 then raise exception 'no_play'; end if;
      update claw_plays set wins = wins + 1 where user_id = auth.uid() and day = tw_today();
    end if;
  end if;
  return p_new;
end $$;
revoke all on function public.guard_state(text, jsonb, jsonb) from public, anon, authenticated;

create or replace function public.cas_state(p_game text, p_version int, p_state jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare v_cid uuid := public.my_couple(); v int; v_old jsonb;
begin
  if v_cid is null then raise exception 'no_couple'; end if;
  if octet_length(p_state::text) > 20000 then raise exception 'too_big'; end if;
  if p_version = 0 then
    if exists (select 1 from game_state where couple_id = v_cid and game = p_game) then return null; end if;
    p_state := guard_state(p_game, '{}'::jsonb, p_state);
    insert into game_state(couple_id, game, version, state) values (v_cid, p_game, 1, p_state)
      on conflict do nothing returning version into v;
  else
    select state into v_old from game_state where couple_id = v_cid and game = p_game and version = p_version;
    if not found then return null; end if;
    p_state := guard_state(p_game, v_old, p_state);
    update game_state set state = p_state, version = version + 1, updated_at = now()
      where couple_id = v_cid and game = p_game and version = p_version returning version into v;
  end if;
  return v;
end $$;

revoke all on function public.claw_lineup() from public, anon;
revoke all on function public.claw_status() from public, anon;
revoke all on function public.claw_pay() from public, anon;
grant execute on function public.claw_status() to authenticated;
grant execute on function public.claw_pay() to authenticated;
revoke all on function public.cas_state(text, int, jsonb) from anon, public;
grant execute on function public.cas_state(text, int, jsonb) to authenticated;

select '防作弊更新完成 🐾' as result;
-- ======================== update_19_security.sql ========================
-- 喵喵小窩 更新 19：防網站被攻擊
--  1. 只有伺服器自己用的功能，外面的人不能直接呼叫
--  2. 暱稱、貓咪顏色、訊息欄位有長度上限；只能改自己的暱稱／顏色，不能改加入時間（避免冒充站長）
--  3. 洗版保護：每人每分鐘最多 40 則訊息、每天最多 3000 則
--  4. 備忘錄提醒只能設給同一個小窩的人，每個小窩最多 100 個還沒響的提醒
--  5. 遊戲存檔：每個小窩最多 80 種，名字只能是英文數字
--  6. 推播裝置：每人最多 10 台
--  7. 邀請碼猜測保護：輸錯 10 次，要等 1 小時才能再試

-- 1. 伺服器自己用的功能
do $$ begin
  begin revoke all on function public.fire_memos() from public, anon, authenticated; exception when undefined_function then null; end;
  begin revoke all on function public.truce_tick() from public, anon, authenticated; exception when undefined_function then null; end;
  begin revoke all on function public.cleanup_idle() from public, anon, authenticated; exception when undefined_function then null; end;
  begin revoke all on function public.claw_norm(jsonb) from public, anon, authenticated; exception when undefined_function then null; end;
  begin revoke all on function public.claw_prize_list() from public, anon, authenticated; exception when undefined_function then null; end;
  begin revoke all on function public.pet_price(text) from public, anon, authenticated; exception when undefined_function then null; end;
  begin revoke all on function public.tw_today() from public, anon; exception when undefined_function then null; end;
  begin revoke all on function public.my_couple() from public, anon; exception when undefined_function then null; end;
end $$;
grant execute on function public.my_couple() to authenticated;
grant execute on function public.tw_today() to authenticated;

-- 2. 欄位上限、只能改自己的暱稱和顏色
do $$ begin
  begin alter table public.members add constraint members_name_len check (char_length(name) <= 20) not valid; exception when duplicate_object then null; end;
  begin alter table public.members add constraint members_cat_len check (char_length(cat) <= 20) not valid; exception when duplicate_object then null; end;
  begin alter table public.messages add constraint messages_name_len check (char_length(name) <= 20) not valid; exception when duplicate_object then null; end;
  begin alter table public.messages add constraint messages_cat_len check (char_length(cat) <= 20) not valid; exception when duplicate_object then null; end;
  begin alter table public.messages add constraint messages_kind_len check (char_length(kind) <= 20) not valid; exception when duplicate_object then null; end;
  begin alter table public.messages add constraint messages_media_len check (media is null or char_length(media) <= 2000) not valid; exception when duplicate_object then null; end;
end $$;
revoke update on public.members from authenticated, anon;
grant update (name, cat, last_read, updated_at) on public.members to authenticated;

-- 3. 洗版保護
create or replace function public.msg_rate() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from messages where sender = new.sender and created_at > now() - interval '1 minute') >= 40 then raise exception 'too_fast'; end if;
  if (select count(*) from messages where sender = new.sender and created_at > now() - interval '1 day') >= 3000 then raise exception 'too_many_today'; end if;
  return new;
end $$;
create index if not exists messages_sender_time_idx on public.messages (sender, created_at desc);
drop trigger if exists msg_rate on public.messages;
create trigger msg_rate before insert on public.messages for each row when (current_user = 'authenticated') execute function public.msg_rate();

-- 4. 備忘錄提醒
create or replace function public.memo_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from members where user_id = new.to_uid and couple_id = new.couple_id) then raise exception 'not_member'; end if;
  if (select count(*) from memo_alarms where couple_id = new.couple_id and not fired) >= 100 then raise exception 'too_many_memos'; end if;
  return new;
end $$;
drop trigger if exists memo_guard on public.memo_alarms;
create trigger memo_guard before insert or update on public.memo_alarms for each row when (current_user = 'authenticated') execute function public.memo_guard();

-- 6. 推播裝置
create or replace function public.push_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if octet_length(new.sub::text) > 4000 or char_length(new.endpoint) > 1000 then raise exception 'too_big'; end if;
  if tg_op = 'INSERT' and (select count(*) from push_subs where user_id = new.user_id) >= 10 then
    delete from push_subs where endpoint = (select endpoint from push_subs where user_id = new.user_id order by created_at limit 1);
  end if;
  return new;
end $$;
drop trigger if exists push_guard on public.push_subs;
create trigger push_guard before insert or update on public.push_subs for each row when (current_user = 'authenticated') execute function public.push_guard();

-- 5. 遊戲存檔（沿用更新 18 的防作弊，多加種類上限）
create or replace function public.cas_state(p_game text, p_version int, p_state jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare v_cid uuid := public.my_couple(); v int; v_old jsonb;
begin
  if v_cid is null then raise exception 'no_couple'; end if;
  if p_game is null or p_game !~ '^[A-Za-z0-9_:-]{1,40}$' then raise exception 'bad_game'; end if;
  if octet_length(p_state::text) > 20000 then raise exception 'too_big'; end if;
  if p_version = 0 then
    if exists (select 1 from game_state where couple_id = v_cid and game = p_game) then return null; end if;
    if (select count(*) from game_state where couple_id = v_cid) >= 80 then raise exception 'too_many_games'; end if;
    p_state := guard_state(p_game, '{}'::jsonb, p_state);
    insert into game_state(couple_id, game, version, state) values (v_cid, p_game, 1, p_state)
      on conflict do nothing returning version into v;
  else
    select state into v_old from game_state where couple_id = v_cid and game = p_game and version = p_version;
    if not found then return null; end if;
    p_state := guard_state(p_game, v_old, p_state);
    update game_state set state = p_state, version = version + 1, updated_at = now()
      where couple_id = v_cid and game = p_game and version = p_version returning version into v;
  end if;
  return v;
end $$;
revoke all on function public.cas_state(text, int, jsonb) from anon, public;
grant execute on function public.cas_state(text, int, jsonb) to authenticated;

-- 7. 邀請碼猜測保護
create table if not exists public.join_fails (user_id uuid not null, at timestamptz not null default now());
create index if not exists join_fails_idx on public.join_fails (user_id, at desc);
alter table public.join_fails enable row level security;
create or replace function public.join_couple(p_code text, p_name text, p_cat text) returns json
language plpgsql security definer set search_path = public as $$
declare v_cid uuid; v_code text; v_n int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if (select count(*) from join_fails where user_id = auth.uid() and at > now() - interval '1 hour') >= 10 then raise exception 'too_many_tries'; end if;
  select id, code into v_cid, v_code from couples where code = upper(trim(p_code));
  if v_cid is null then
    insert into join_fails(user_id) values (auth.uid());
    delete from join_fails where at < now() - interval '1 day';
    return json_build_object('error', 'code_not_found');
  end if;
  delete from members where couple_id = v_cid and name = left(p_name, 10) and user_id <> auth.uid();
  select count(*) into v_n from members where couple_id = v_cid and user_id <> auth.uid();
  if v_n >= 2 then raise exception 'full'; end if;
  insert into members(user_id, couple_id, name, cat) values (auth.uid(), v_cid, left(p_name, 10), left(coalesce(p_cat, 'orange'), 20))
    on conflict (user_id) do update set couple_id = excluded.couple_id, name = excluded.name, cat = excluded.cat, updated_at = now();
  return json_build_object('couple_id', v_cid, 'code', v_code);
end $$;
revoke all on function public.join_couple(text, text, text) from anon, public;
grant execute on function public.join_couple(text, text, text) to authenticated;

select '防攻擊更新完成 🐾' as result;
-- ======================== update_20_seen.sql ========================
-- 喵喵小窩 更新 20：後台「上線」改成準確的人數
--  1. 每個人打開小窩就記錄「最後上線時間」（10 分鐘最多記一次）
--  2. 後台：今天上線的人（台灣時間 0 點起算）、這 7 天上線的人
--  3. 使用者列表的「多久沒上線」、自動清理閒置小窩，也改用最後上線時間

alter table public.members add column if not exists seen_at timestamptz;
-- 以前的資料先用最後動靜的時間
update public.members set seen_at = updated_at where seen_at is null;

create or replace function public.touch_seen() returns void
language sql security definer set search_path = public as $$
  update members set seen_at = now() where user_id = auth.uid() and (seen_at is null or seen_at < now() - interval '10 minutes');
$$;
revoke all on function public.touch_seen() from public, anon;
grant execute on function public.touch_seen() to authenticated;

create or replace function public.admin_stats() returns json
language plpgsql security definer set search_path = public as $$
declare r json; t0 timestamptz := (tw_today())::timestamp at time zone 'Asia/Taipei';
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  with c as (
    select c.id, c.created_at,
      coalesce((select g.state->>'mode' from game_state g where g.couple_id = c.id and g.game = 'room'), 'couple') as mode,
      (select count(*) from members m where m.couple_id = c.id) as n
    from couples c where not coalesce(c.is_owner, false)
  ), p as (
    select greatest(m.seen_at, m.updated_at) as seen from members m join c on c.id = m.couple_id
  )
  select json_build_object(
    'total', (select count(*) from c),
    'max', (select value from app_settings where key = 'max_couples'),
    'people', (select count(*) from p),
    'waiting', (select count(*) from c where mode <> 'solo' and n < 2),
    'modes', (select coalesce(json_object_agg(mode, k), '{}'::json) from (select mode, count(*) k from c group by mode) t),
    'active1', (select count(*) from p where seen >= t0),
    'active7', (select count(*) from p where seen > now() - interval '7 days'),
    'new7', (select count(*) from c where created_at > now() - interval '7 days'),
    'idle60', (select count(*) from c where not exists (select 1 from members m where m.couple_id = c.id and greatest(m.seen_at, m.updated_at) > now() - interval '60 days')),
    'msgs7', (select count(*) from messages x where x.created_at > now() - interval '7 days' and x.couple_id in (select id from c)),
    'db', pg_database_size(current_database()),
    'unread', (select count(*) from feedback where not done),
    'people_based', true
  ) into r;
  return r;
end $$;
revoke all on function public.admin_stats() from public, anon;
grant execute on function public.admin_stats() to authenticated;

create or replace function public.admin_users() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  return coalesce((select json_agg(x order by x.last_at desc) from (
    select c.id, c.code, c.created_at, coalesce(c.is_owner, false) as owner,
      coalesce((select g.state->>'mode' from game_state g where g.couple_id = c.id and g.game = 'room'), 'couple') as mode,
      coalesce((select json_agg(json_build_object('uid', m.user_id, 'name', m.name, 'cat', m.cat, 'seen', greatest(m.seen_at, m.updated_at), 'joined', m.created_at) order by m.created_at)
        from members m where m.couple_id = c.id), '[]'::json) as members,
      greatest(c.created_at, (select max(greatest(m.seen_at, m.updated_at)) from members m where m.couple_id = c.id)) as last_at,
      (select count(*) from messages x where x.couple_id = c.id) as msgs
    from couples c) x), '[]'::json);
end $$;
revoke all on function public.admin_users() from public, anon;
grant execute on function public.admin_users() to authenticated;

create or replace function public.cleanup_idle() returns int
language plpgsql security definer set search_path = public as $$
declare n int; n2 int;
begin
  -- 90 天都沒人打開的小窩
  delete from couples c
  where not coalesce(c.is_owner, false)
    and c.created_at < now() - interval '90 days'
    and not exists (select 1 from members m where m.couple_id = c.id and greatest(m.seen_at, m.updated_at) > now() - interval '90 days')
    and not exists (select 1 from game_state g where g.couple_id = c.id and g.updated_at > now() - interval '90 days')
    and not exists (select 1 from messages x where x.couple_id = c.id and x.created_at > now() - interval '90 days');
  get diagnostics n = row_count;
  -- 雙人小窩（情侶／閨蜜／兄弟）開了 14 天還是只有一個人，而且 14 天都沒打開
  delete from couples c
  where not coalesce(c.is_owner, false)
    and c.created_at < now() - interval '14 days'
    and coalesce((select g.state->>'mode' from game_state g where g.couple_id = c.id and g.game = 'room'), 'couple') <> 'solo'
    and (select count(*) from members m where m.couple_id = c.id) < 2
    and not exists (select 1 from members m where m.couple_id = c.id and greatest(m.seen_at, m.updated_at) > now() - interval '14 days')
    and not exists (select 1 from game_state g where g.couple_id = c.id and g.game <> 'room' and g.updated_at > now() - interval '14 days')
    and not exists (select 1 from messages x where x.couple_id = c.id and x.created_at > now() - interval '14 days');
  get diagnostics n2 = row_count;
  begin delete from cron.job_run_details where end_time < now() - interval '3 days'; exception when others then null; end;
  return n + n2;
end $$;
revoke all on function public.cleanup_idle() from public, anon, authenticated;

select '上線紀錄更新完成 🐾' as result;
-- ======================== update_21_online.sql ========================
-- 喵喵小窩 更新 21：後台「現在在線人數」
--  1. 小窩開著的時候，每 2 分鐘回報一次「我還在」（另外存一張表，不會吵到 ta）
--  2. 每 5 分鐘記一次在線人數，後台看得到「現在在線」和「今天、這 7 天最多同時在線」
--  免費方案同時連線上限是 200，可以看離上限還有多遠

create table if not exists public.online_ping (user_id uuid primary key, at timestamptz not null default now());
alter table public.online_ping enable row level security;
create table if not exists public.online_log (at timestamptz primary key default now(), n int not null);
alter table public.online_log enable row level security;

-- 打開、回到畫面、開著的時候每 2 分鐘呼叫一次
create or replace function public.touch_seen() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  insert into online_ping(user_id, at) values (auth.uid(), now()) on conflict (user_id) do update set at = now();
  update members set seen_at = now() where user_id = auth.uid() and (seen_at is null or seen_at < now() - interval '10 minutes');
end $$;
revoke all on function public.touch_seen() from public, anon;
grant execute on function public.touch_seen() to authenticated;

-- 每 5 分鐘記一次（3 分鐘內有回報的人算在線）
create or replace function public.log_online() returns void
language sql security definer set search_path = public as $$
  insert into online_log(at, n) values (now(), (select count(*) from online_ping where at > now() - interval '3 minutes')) on conflict do nothing;
  delete from online_log where at < now() - interval '14 days';
  delete from online_ping where at < now() - interval '1 day';
$$;
revoke all on function public.log_online() from public, anon, authenticated;
do $$ begin perform cron.unschedule('meow-online'); exception when others then null; end $$;
select cron.schedule('meow-online', '*/5 * * * *', $$select public.log_online()$$);

create or replace function public.admin_online() returns json
language plpgsql security definer set search_path = public as $$
declare t0 timestamptz := (tw_today())::timestamp at time zone 'Asia/Taipei'; nowc int;
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  nowc := (select count(*) from online_ping where at > now() - interval '3 minutes');
  return json_build_object(
    'now', nowc,
    'peak1', greatest(nowc, coalesce((select max(n) from online_log where at >= t0), 0)),
    'peak7', greatest(nowc, coalesce((select max(n) from online_log where at > now() - interval '7 days'), 0)),
    'limit', 200);
end $$;
revoke all on function public.admin_online() from public, anon;
grant execute on function public.admin_online() to authenticated;

select '在線人數更新完成 🐾' as result;
-- ======================== update_22_nests.sql ========================
-- 喵喵小窩 更新 22：小窩數量整理
--  1. 用邀請碼加入別人的小窩時，原本只有自己的小窩會自動刪掉（不會留下空的小窩佔名額）
--  2. 每天清理時，順便清掉沒有人的空小窩
--  3. 小窩上限從 300 調到 500

-- 1. 加入別人的小窩（沿用更新 19 的猜碼保護）
create or replace function public.join_couple(p_code text, p_name text, p_cat text) returns json
language plpgsql security definer set search_path = public as $$
declare v_cid uuid; v_code text; v_n int; v_old uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if (select count(*) from join_fails where user_id = auth.uid() and at > now() - interval '1 hour') >= 10 then raise exception 'too_many_tries'; end if;
  select id, code into v_cid, v_code from couples where code = upper(trim(p_code));
  if v_cid is null then
    insert into join_fails(user_id) values (auth.uid());
    delete from join_fails where at < now() - interval '1 day';
    return json_build_object('error', 'code_not_found');
  end if;
  delete from members where couple_id = v_cid and name = left(p_name, 10) and user_id <> auth.uid();
  select count(*) into v_n from members where couple_id = v_cid and user_id <> auth.uid();
  if v_n >= 2 then raise exception 'full'; end if;
  select couple_id into v_old from members where user_id = auth.uid();
  insert into members(user_id, couple_id, name, cat) values (auth.uid(), v_cid, left(p_name, 10), left(coalesce(p_cat, 'orange'), 20))
    on conflict (user_id) do update set couple_id = excluded.couple_id, name = excluded.name, cat = excluded.cat, updated_at = now();
  -- 原本的小窩如果已經沒有人了，就刪掉（站長的小窩不刪）
  if v_old is not null and v_old <> v_cid then
    delete from couples c where c.id = v_old and not coalesce(c.is_owner, false)
      and not exists (select 1 from members m where m.couple_id = c.id);
  end if;
  return json_build_object('couple_id', v_cid, 'code', v_code);
end $$;
revoke all on function public.join_couple(text, text, text) from anon, public;
grant execute on function public.join_couple(text, text, text) to authenticated;

-- 2. 每天清理（沿用更新 20，多清空的小窩）
create or replace function public.cleanup_idle() returns int
language plpgsql security definer set search_path = public as $$
declare n int; n2 int; n3 int;
begin
  -- 90 天都沒人打開的小窩
  delete from couples c
  where not coalesce(c.is_owner, false)
    and c.created_at < now() - interval '90 days'
    and not exists (select 1 from members m where m.couple_id = c.id and greatest(m.seen_at, m.updated_at) > now() - interval '90 days')
    and not exists (select 1 from game_state g where g.couple_id = c.id and g.updated_at > now() - interval '90 days')
    and not exists (select 1 from messages x where x.couple_id = c.id and x.created_at > now() - interval '90 days');
  get diagnostics n = row_count;
  -- 雙人小窩（情侶／閨蜜／兄弟）開了 14 天還是只有一個人，而且 14 天都沒打開
  delete from couples c
  where not coalesce(c.is_owner, false)
    and c.created_at < now() - interval '14 days'
    and coalesce((select g.state->>'mode' from game_state g where g.couple_id = c.id and g.game = 'room'), 'couple') <> 'solo'
    and (select count(*) from members m where m.couple_id = c.id) < 2
    and not exists (select 1 from members m where m.couple_id = c.id and greatest(m.seen_at, m.updated_at) > now() - interval '14 days')
    and not exists (select 1 from game_state g where g.couple_id = c.id and g.game <> 'room' and g.updated_at > now() - interval '14 days')
    and not exists (select 1 from messages x where x.couple_id = c.id and x.created_at > now() - interval '14 days');
  get diagnostics n2 = row_count;
  -- 沒有人的空小窩（開了超過 1 小時）
  delete from couples c
  where not coalesce(c.is_owner, false)
    and c.created_at < now() - interval '1 hour'
    and not exists (select 1 from members m where m.couple_id = c.id);
  get diagnostics n3 = row_count;
  begin delete from cron.job_run_details where end_time < now() - interval '3 days'; exception when others then null; end;
  return n + n2 + n3;
end $$;
revoke all on function public.cleanup_idle() from public, anon, authenticated;

-- 現在就先清一次空的小窩
delete from public.couples c
where not coalesce(c.is_owner, false)
  and c.created_at < now() - interval '1 hour'
  and not exists (select 1 from public.members m where m.couple_id = c.id);

-- 3. 小窩上限調到 500
update public.app_settings set value = 500 where key = 'max_couples';

select '小窩整理完成 🐾 上限：' || (select value from public.app_settings where key = 'max_couples') as result;
-- ======================== update_23_realtime.sql ========================
-- 喵喵小窩 更新 23：即時頻道只有自己小窩的人能加入
-- 聊天、遊戲同步、上線狀態用的即時頻道，改成「私人頻道」：
-- 只有這個小窩的成員可以收到、可以送出，其他人就算知道頻道名稱也進不來

-- （realtime.messages 本來就開了 RLS，不用也不能自己開）

drop policy if exists meow_rt_read on realtime.messages;
create policy meow_rt_read on realtime.messages for select to authenticated
  using (realtime.topic() = 'couple-' || public.my_couple()::text);

drop policy if exists meow_rt_write on realtime.messages;
create policy meow_rt_write on realtime.messages for insert to authenticated
  with check (realtime.topic() = 'couple-' || public.my_couple()::text);

select '即時頻道保護完成 🐾' as result;


-- ======================== update_24_claw3d.sql ========================
-- 喵喵小窩 更新 24：3D 夾娃娃機防作弊（跟原本的夾娃娃機一樣由伺服器把關）
--  1. 今天機台裡的 28 隻由伺服器決定（台灣時間每天 0 點換）
--  2. 投幣由伺服器扣：每天 10 次免費，之後 1 次 1 個貓幣
--  3. 夾到的娃娃一定要是今天機台裡有的，而且不能比投幣次數多；送給 ta、升級閃亮版也會檢查

create table if not exists public.claw3d_days (day date primary key, kinds text[] not null);
alter table public.claw3d_days enable row level security;
create table if not exists public.claw3d_plays (user_id uuid not null, day date not null, free int not null default 0, plays int not null default 0, wins int not null default 0, primary key (user_id, day));
alter table public.claw3d_plays enable row level security;

-- 娃娃清單（要跟 games/claw3d.js 一樣）：id、稀有度
create or replace function public.claw3d_prize_list() returns table(id text, rar int) language sql immutable as $$
  values ('c_orange',0),('c_cream',0),('c_white',0),('c_black',0),('c_gray',0),('c_calico',1),('c_tabby',0),('c_siamese',1),('c_cow',0),('c_tortie',1),('c_pink',0),('c_blue',1),('c_mint',0),('c_lav',1),('c_bow',0),('c_flower',0),('c_scarf',1),('c_chef',1),('c_beret',1),('c_glasses',1),('c_cry',0),('c_sleepy',0),('a_bear',0),('a_panda',1),('a_rabbit',0),('a_bunnyB',0),('a_frog',0),('a_pig',0),('a_shiba',1),('a_fox',1),('a_hamster',0),('a_koala',1),('a_sheep',0),('a_seal',0),('a_axolotl',1),('a_whale',1),('a_dino',0),('a_mouse',0),('a_chick',0),('a_penguin',0),('a_duck',0),('a_owl',1),('b_javaW',0),('b_javaG',0),('b_javaC',1),('b_cockatiel',0),('b_cockatielG',1),('b_budgieG',0),('b_budgieB',0),('b_lovebird',1),('b_parrotlet',0),('b_quaker',0),('b_sparrow',0),('b_whiteeye',0),('b_magpie',1),('b_bulbul',0),('b_whitehead',0),('b_enaga',1),('b_robin',0),('b_canary',0),('b_pigeon',0),('b_flamingo',1),('b_kingfisher',1),('b_toucan',1),('b_hen',0),('f_donut',0),('f_pudding',0),('f_onigiri',0),('f_strawberry',0),('f_peach',1),('f_dumpling',0),('f_macaron',1),('f_boba',1),('f_icecream',0),('f_cupcake',0),('f_toast',0),('s_lucky',2),('s_gold',2),('s_crown',2),('s_angel',2),('s_rainbow',2),('s_galaxy',2),('s_unicorn',2),('s_peacock',2),('s_phoenix',2)
$$;
-- 收藏只留認得的娃娃、數量是整數
create or replace function public.claw3d_norm(c jsonb) returns jsonb language plpgsql immutable as $$
declare r jsonb := '{}'::jsonb; k text; v text; n int;
begin
  if c is null or jsonb_typeof(c) <> 'object' then return r; end if;
  for k, v in select * from jsonb_each_text(c) loop
    n := case when v ~ '^-?\d+$' then v::int else 0 end;
    if n <> 0 and exists (select 1 from claw3d_prize_list() p where p.id = k) then r := r || jsonb_build_object(k, n); end if;
  end loop;
  return r;
end $$;

create or replace function public.claw3d_lineup() returns text[]
language plpgsql security definer set search_path = public as $$
declare d date := tw_today(); k text[]; j int; r float; t int; pick text;
begin
  select kinds into k from claw3d_days where day = d;
  if k is not null then return k; end if;
  k := '{}';
  for j in 1..28 loop
    r := random(); t := case when r < .07 then 2 when r < .32 then 1 else 0 end;
    select id into pick from claw3d_prize_list() where rar = t and not (id = any(k)) order by random() limit 1;
    if pick is null then select id into pick from claw3d_prize_list() where rar = t order by random() limit 1; end if;
    k := k || pick;
  end loop;
  insert into claw3d_days(day, kinds) values (d, k) on conflict (day) do nothing;
  delete from claw3d_days where day < d - 7;
  delete from claw3d_plays where day < d - 7;
  select kinds into k from claw3d_days where day = d;
  return k;
end $$;

create or replace function public.claw3d_status() returns json
language plpgsql security definer set search_path = public as $$
declare p claw3d_plays; d date := tw_today();
begin
  if my_couple() is null then raise exception 'no_couple'; end if;
  select * into p from claw3d_plays where user_id = auth.uid() and day = d;
  return json_build_object('day', d, 'lineup', claw3d_lineup(), 'free_left', greatest(0, 10 - coalesce(p.free, 0)),
    'plays', coalesce(p.plays, 0), 'wins', coalesce(p.wins, 0), 'admin', is_site_owner());
end $$;

create or replace function public.claw3d_pay() returns json
language plpgsql security definer set search_path = public as $$
declare c uuid := my_couple(); d date := tw_today(); p claw3d_plays;
begin
  if c is null then raise exception 'no_couple'; end if;
  insert into claw3d_plays(user_id, day) values (auth.uid(), d) on conflict do nothing;
  select * into p from claw3d_plays where user_id = auth.uid() and day = d for update;
  if is_site_owner() then
    update claw3d_plays set plays = plays + 1 where user_id = auth.uid() and day = d;
    return json_build_object('ok', true, 'free_left', 10);
  end if;
  if p.free < 10 then
    update claw3d_plays set free = free + 1, plays = plays + 1 where user_id = auth.uid() and day = d;
    return json_build_object('ok', true, 'free_left', 9 - p.free);
  end if;
  update game_state set state = jsonb_set(state, '{coins}', to_jsonb((state->>'coins')::int - 1)), version = version + 1, updated_at = now()
    where couple_id = c and game = 'pet' and jsonb_typeof(state->'coins') = 'number' and (state->>'coins')::int >= 1;
  if not found then return json_build_object('ok', false, 'reason', 'coins', 'free_left', 0); end if;
  update claw3d_plays set plays = plays + 1 where user_id = auth.uid() and day = d;
  return json_build_object('ok', true, 'free_left', 0);
end $$;

create or replace function public.guard_state(p_game text, p_old jsonb, p_new jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me text := auth.uid()::text; k text; u text; id text; dlt int;
  oc int; nc int; cost int := 0; gain int; v_earned int; pr int;
  o jsonb; n jsonb; win_id text; gift_id text; shiny_id text; recv_id text; recv_user text; p claw_plays; p3 claw3d_plays;
begin
  p_old := coalesce(p_old, '{}'::jsonb);
  if jsonb_typeof(p_new) <> 'object' then return p_new; end if;
  -- 1. 不能改別人的紀錄（快手對決會同時寫兩個人的成績，所以不檢查）
  if p_game <> 'quickdraw' then
    foreach k in array array['best','plays','luck','tries','day','first','shiny'] loop
      for u in select x from jsonb_object_keys(case when jsonb_typeof(p_old->k) = 'object' then p_old->k else '{}' end) x
               union select x from jsonb_object_keys(case when jsonb_typeof(p_new->k) = 'object' then p_new->k else '{}' end) x loop
        if u <> me and u ~ '^[0-9a-f]{8}-[0-9a-f]{4}-' and (p_new->k->u) is distinct from (p_old->k->u) then raise exception 'not_yours'; end if;
      end loop;
    end loop;
  end if;

  -- 2. 貓幣和家具
  if p_game = 'pet' then
    oc := case when jsonb_typeof(p_old->'coins') = 'number' then floor((p_old->>'coins')::numeric)::int else 0 end;
    nc := case when jsonb_typeof(p_new->'coins') = 'number' then floor((p_new->>'coins')::numeric)::int else oc end;
    if nc < 0 then raise exception 'bad_coins'; end if;
    if jsonb_typeof(p_new->'owned') = 'array' then
      for id in select x from jsonb_array_elements_text(p_new->'owned') x
                except select x from jsonb_array_elements_text(case when jsonb_typeof(p_old->'owned') = 'array' then p_old->'owned' else '[]' end) x loop
        pr := pet_price(id); if pr is null then raise exception 'bad_item'; end if; cost := cost + pr;
      end loop;
    end if;
    if cost > 0 then
      if nc > oc - cost then raise exception 'not_enough_coins'; end if;
    elsif nc > oc then
      gain := least(nc - oc, 100);
      insert into coin_daily(user_id, day, earned) values (auth.uid(), tw_today(), 0) on conflict do nothing;
      select cd.earned into v_earned from coin_daily cd where cd.user_id = auth.uid() and cd.day = tw_today() for update;
      gain := greatest(0, least(gain, 1000 - v_earned));
      update coin_daily set earned = earned + gain where user_id = auth.uid() and day = tw_today();
      nc := oc + gain;
    end if;
    p_new := jsonb_set(p_new, '{coins}', to_jsonb(nc));
  end if;

  -- 3. 夾娃娃機
  if p_game = 'claw' then
    o := claw_norm(p_old->'col'->me); n := claw_norm(p_new->'col'->me);
    for id in select x from jsonb_object_keys(o || n) x loop
      dlt := coalesce((n->>id)::int, 0) - coalesce((o->>id)::int, 0);
      if dlt = 0 then continue; end if;
      if dlt = 1 and win_id is null then win_id := id;
      elsif dlt = -1 and gift_id is null then gift_id := id;
      elsif dlt = -2 and shiny_id is null then shiny_id := id;
      else raise exception 'bad_claw'; end if;
    end loop;
    for u in select x from jsonb_object_keys(case when jsonb_typeof(p_old->'col') = 'object' then p_old->'col' else '{}' end) x
             union select x from jsonb_object_keys(case when jsonb_typeof(p_new->'col') = 'object' then p_new->'col' else '{}' end) x loop
      if u = me then continue; end if;
      o := claw_norm(p_old->'col'->u); n := claw_norm(p_new->'col'->u);
      for id in select x from jsonb_object_keys(o || n) x loop
        dlt := coalesce((n->>id)::int, 0) - coalesce((o->>id)::int, 0);
        if dlt = 0 then continue; end if;
        if dlt = 1 and recv_id is null then recv_id := id; recv_user := u; else raise exception 'not_yours'; end if;
      end loop;
    end loop;
    if (win_id is not null)::int + (gift_id is not null)::int + (shiny_id is not null)::int > 1 then raise exception 'bad_claw'; end if;
    -- 送給 ta：自己少 1 個、同一個小窩的 ta 多 1 個
    if gift_id is not null or recv_id is not null then
      if gift_id is distinct from recv_id or not exists (select 1 from members where user_id::text = recv_user and couple_id = my_couple()) then raise exception 'bad_gift'; end if;
    end if;
    -- 閃亮版：要有 3 個，用掉 2 個
    if shiny_id is not null then
      if coalesce((claw_norm(p_old->'col'->me)->>shiny_id)::int, 0) < 3 or (p_new->'shiny'->me->shiny_id) is null or (p_old->'shiny'->me->shiny_id) is not null then raise exception 'bad_shiny'; end if;
    end if;
    for id in select x from jsonb_object_keys(case when jsonb_typeof(p_new->'shiny'->me) = 'object' then p_new->'shiny'->me else '{}' end) x
              except select x from jsonb_object_keys(case when jsonb_typeof(p_old->'shiny'->me) = 'object' then p_old->'shiny'->me else '{}' end) x loop
      if id is distinct from shiny_id then raise exception 'bad_shiny'; end if;
    end loop;
    if jsonb_typeof(p_old->'shiny'->me) = 'object' and exists (select 1 from jsonb_object_keys(p_old->'shiny'->me) x where (p_new->'shiny'->me->x) is null) then raise exception 'bad_shiny'; end if;
    -- 夾到：一定要是今天機台裡有的，而且一次投幣最多算 2 隻（同時掉 2 隻進出口）
    if win_id is not null then
      if not (win_id = any(claw_lineup())) then raise exception 'not_in_machine'; end if;
      select * into p from claw_plays where user_id = auth.uid() and day = tw_today() for update;
      if not found or p.wins >= p.plays * 2 then raise exception 'no_play'; end if;
      update claw_plays set wins = wins + 1 where user_id = auth.uid() and day = tw_today();
    end if;
  end if;
  -- 4. 3D 夾娃娃機（規則跟原本那台一樣，資料分開）
  if p_game = 'claw3d' then
    o := claw3d_norm(p_old->'col'->me); n := claw3d_norm(p_new->'col'->me);
    for id in select x from jsonb_object_keys(o || n) x loop
      dlt := coalesce((n->>id)::int, 0) - coalesce((o->>id)::int, 0);
      if dlt = 0 then continue; end if;
      if dlt = 1 and win_id is null then win_id := id;
      elsif dlt = -1 and gift_id is null then gift_id := id;
      elsif dlt = -2 and shiny_id is null then shiny_id := id;
      else raise exception 'bad_claw3d'; end if;
    end loop;
    for u in select x from jsonb_object_keys(case when jsonb_typeof(p_old->'col') = 'object' then p_old->'col' else '{}' end) x
             union select x from jsonb_object_keys(case when jsonb_typeof(p_new->'col') = 'object' then p_new->'col' else '{}' end) x loop
      if u = me then continue; end if;
      o := claw3d_norm(p_old->'col'->u); n := claw3d_norm(p_new->'col'->u);
      for id in select x from jsonb_object_keys(o || n) x loop
        dlt := coalesce((n->>id)::int, 0) - coalesce((o->>id)::int, 0);
        if dlt = 0 then continue; end if;
        if dlt = 1 and recv_id is null then recv_id := id; recv_user := u; else raise exception 'not_yours'; end if;
      end loop;
    end loop;
    if (win_id is not null)::int + (gift_id is not null)::int + (shiny_id is not null)::int > 1 then raise exception 'bad_claw3d'; end if;
    -- 送給 ta：自己少 1 個、同一個小窩的 ta 多 1 個
    if gift_id is not null or recv_id is not null then
      if gift_id is distinct from recv_id or not exists (select 1 from members where user_id::text = recv_user and couple_id = my_couple()) then raise exception 'bad_gift'; end if;
    end if;
    -- 閃亮版：要有 3 個，用掉 2 個
    if shiny_id is not null then
      if coalesce((claw3d_norm(p_old->'col'->me)->>shiny_id)::int, 0) < 3 or (p_new->'shiny'->me->shiny_id) is null or (p_old->'shiny'->me->shiny_id) is not null then raise exception 'bad_shiny'; end if;
    end if;
    for id in select x from jsonb_object_keys(case when jsonb_typeof(p_new->'shiny'->me) = 'object' then p_new->'shiny'->me else '{}' end) x
              except select x from jsonb_object_keys(case when jsonb_typeof(p_old->'shiny'->me) = 'object' then p_old->'shiny'->me else '{}' end) x loop
      if id is distinct from shiny_id then raise exception 'bad_shiny'; end if;
    end loop;
    if jsonb_typeof(p_old->'shiny'->me) = 'object' and exists (select 1 from jsonb_object_keys(p_old->'shiny'->me) x where (p_new->'shiny'->me->x) is null) then raise exception 'bad_shiny'; end if;
    -- 夾到：一定要是今天機台裡有的，而且一次投幣最多算 2 隻（同時掉 2 隻進出口）
    if win_id is not null then
      if not (win_id = any(claw3d_lineup())) then raise exception 'not_in_machine'; end if;
      select * into p3 from claw3d_plays where user_id = auth.uid() and day = tw_today() for update;
      if not found or p3.wins >= p3.plays * 2 then raise exception 'no_play'; end if;
      update claw3d_plays set wins = wins + 1 where user_id = auth.uid() and day = tw_today();
    end if;
  end if;
  return p_new;
end $$;
revoke all on function public.guard_state(text, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.claw3d_norm(jsonb) from public, anon, authenticated;
revoke all on function public.claw3d_prize_list() from public, anon, authenticated;
revoke all on function public.claw3d_lineup() from public, anon, authenticated;
revoke all on function public.claw3d_status() from public, anon;
revoke all on function public.claw3d_pay() from public, anon;
grant execute on function public.claw3d_status() to authenticated;
grant execute on function public.claw3d_pay() to authenticated;

select '3D 夾娃娃機防作弊完成' as result;


-- ======================== update_25_stock.sql ========================
-- 喵喵小窩 更新 25：貓貓股市
--  股價、帳戶、買賣全部在伺服器上：
--   1. 股價每分鐘由伺服器隨機產生（全站同一個行情），沒有人能事先知道下一分鐘的價格
--   2. 帳戶（現金、持股）只有伺服器能改，手機改程式也改不到
--   3. 買賣一定用伺服器當下的價格成交，會收手續費和證交稅，不能買超過現金、不能賣超過持股
--   4. 每天有漲停、跌停（±10%）

create table if not exists public.stock_state (id int primary key check (id = 1), t bigint not null, p jsonb not null, ref jsonb not null, ref_day date not null);
alter table public.stock_state enable row level security;
create table if not exists public.stock_ticks (t bigint primary key, p jsonb not null);
alter table public.stock_ticks enable row level security;
create table if not exists public.stock_news (id bigserial primary key, t bigint not null, sym text not null, good boolean not null, k int not null, pct numeric not null);
alter table public.stock_news enable row level security;
create index if not exists stock_news_t on public.stock_news(t);
create table if not exists public.stock_acct (user_id uuid primary key, cash numeric not null default 10000, hold jsonb not null default '{}'::jsonb,
  last_at timestamptz, bail int not null default 0, bail_day date, trades int not null default 0, created_at timestamptz not null default now());
alter table public.stock_acct enable row level security;
create table if not exists public.stock_trades (id bigserial primary key, user_id uuid not null, at timestamptz not null default now(), sym text not null, qty int not null, price numeric not null, fee numeric not null);
alter table public.stock_trades enable row level security;
create index if not exists stock_trades_u on public.stock_trades(user_id, id desc);

-- 上市公司：代號、基準價、每分鐘波動、最小價
create or replace function public.stock_defs() returns table(sym text, base numeric, vol numeric) language sql immutable as $$
  values ('MEOW', 520::numeric, 0.0022::numeric), ('PAW', 210, 0.0012), ('TOY', 128, 0.0020), ('CAN', 86, 0.0013),
         ('FISH', 64, 0.0017), ('SAND', 42, 0.0015), ('NAP', 35, 0.0018), ('NIP', 18, 0.0030)
$$;

-- 把行情推進到「現在這一分鐘」（很久沒人來的話，最多補最近一天）
create or replace function public.stock_advance() returns void
language plpgsql security definer set search_path = public as $$
declare st stock_state; now_t bigint := floor(extract(epoch from now()) / 60); m bigint; d record; px numeric; rf numeric; r numeric; z numeric; ev numeric;
  cur jsonb; rfj jsonb; day date; good boolean;
begin
  select * into st from stock_state where id = 1 for update;
  if not found then
    select jsonb_object_agg(sym, base) into cur from stock_defs();
    insert into stock_state(id, t, p, ref, ref_day) values (1, now_t, cur, cur, (now() at time zone 'Asia/Taipei')::date) on conflict do nothing;
    insert into stock_ticks(t, p) values (now_t, cur) on conflict do nothing;
    return;
  end if;
  if st.t >= now_t then return; end if;
  m := greatest(st.t + 1, now_t - 1439); cur := st.p; rfj := st.ref; day := st.ref_day;
  while m <= now_t loop
    -- 換日（台灣時間 0 點）：用昨天收盤價當今天的漲跌停基準
    if (to_timestamp(m * 60) at time zone 'Asia/Taipei')::date <> day then day := (to_timestamp(m * 60) at time zone 'Asia/Taipei')::date; rfj := cur; end if;
    for d in select * from stock_defs() loop
      px := (cur->>d.sym)::numeric; rf := (rfj->>d.sym)::numeric;
      z := (random() + random() + random() + random() - 2) * 1.732;          -- 近似常態分布
      r := d.vol * z + 0.0012 * ln(d.base / px);                             -- 隨機漲跌＋很弱的回歸基本面
      if random() < 1.0 / 260 then                                           -- 突發新聞
        good := random() < 0.5; ev := 0.02 + random() * 0.045; if not good then ev := -ev; end if;
        r := r + ev;
        insert into stock_news(t, sym, good, k, pct) values (m, d.sym, good, floor(random() * 6)::int, round(ev * 100, 1));
      end if;
      px := px * exp(r);
      px := least(px, floor(rf * 110) / 100); px := greatest(px, ceil(rf * 90) / 100);   -- 漲停、跌停
      px := greatest(round(px, 2), 1.00);
      cur := jsonb_set(cur, array[d.sym], to_jsonb(px));
    end loop;
    insert into stock_ticks(t, p) values (m, cur) on conflict (t) do nothing;
    m := m + 1;
  end loop;
  update stock_state set t = now_t, p = cur, ref = rfj, ref_day = day where id = 1;
  delete from stock_acct a where not exists (select 1 from members mm where mm.user_id = a.user_id);
  delete from stock_ticks where t < now_t - 2880;
  delete from stock_news where t < now_t - 2880;
  delete from stock_trades where at < now() - interval '30 days';
end $$;

-- 總資產＝現金＋持股市值
create or replace function public.stock_assets(p_cash numeric, p_hold jsonb, p_px jsonb) returns numeric language sql immutable as $$
  select round(p_cash + coalesce((select sum((v->>'q')::numeric * (p_px->>k)::numeric) from jsonb_each(p_hold) as e(k, v) where p_px ? k), 0), 2)
$$;

create or replace function public.stock_me() returns stock_acct
language plpgsql security definer set search_path = public as $$
declare a stock_acct;
begin
  if auth.uid() is null or not exists (select 1 from members where user_id = auth.uid()) then raise exception 'no_couple'; end if;
  insert into stock_acct(user_id) values (auth.uid()) on conflict do nothing;
  select * into a from stock_acct where user_id = auth.uid() for update;
  return a;
end $$;

-- 行情＋我的帳戶＋新聞＋排行
create or replace function public.stock_status() returns json
language plpgsql security definer set search_path = public as $$
declare a stock_acct; st stock_state; mine numeric; cid uuid; res json;
begin
  perform stock_advance();
  a := stock_me();
  select * into st from stock_state where id = 1;
  mine := stock_assets(a.cash, a.hold, st.p);
  select couple_id into cid from members where user_id = auth.uid();
  select json_build_object(
    't', st.t, 'px', st.p, 'ref', st.ref,
    'spark', (select json_agg(x.p order by x.t) from (select t, p from stock_ticks where t > st.t - 60 and t % 2 = st.t % 2) x),
    'cash', a.cash, 'hold', a.hold, 'assets', mine, 'bail', a.bail, 'can_bail', (mine < 1000 and a.bail_day is distinct from (now() at time zone 'Asia/Taipei')::date),
    'news', coalesce((select json_agg(json_build_object('t', n.t, 'sym', n.sym, 'good', n.good, 'k', n.k, 'pct', n.pct) order by n.id desc) from (select * from stock_news order by id desc limit 20) n), '[]'::json),
    'trades', coalesce((select json_agg(json_build_object('at', extract(epoch from x.at)::bigint, 'sym', x.sym, 'qty', x.qty, 'price', x.price, 'fee', x.fee) order by x.id desc) from (select * from stock_trades where user_id = auth.uid() order by id desc limit 30) x), '[]'::json),
    'rank', (select count(*) + 1 from stock_acct o where o.trades > 0 and stock_assets(o.cash, o.hold, st.p) > mine),
    'players', (select count(*) from stock_acct where trades > 0),
    'top', coalesce((select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat, 'assets', x.v, 'me', x.user_id = auth.uid()) order by x.v desc)
      from (select o.user_id, stock_assets(o.cash, o.hold, st.p) v from stock_acct o where o.trades > 0 order by 2 desc limit 10) x join members m on m.user_id = x.user_id), '[]'::json),
    'nest', coalesce((select json_agg(json_build_object('uid', m.user_id, 'assets', stock_assets(o.cash, o.hold, st.p))) from members m join stock_acct o on o.user_id = m.user_id where m.couple_id = cid), '[]'::json)
  ) into res;
  return res;
end $$;

-- K 線：3h（5 分 K）、12h（20 分 K）、2d（60 分 K）
create or replace function public.stock_history(p_sym text, p_range text) returns json
language plpgsql security definer set search_path = public as $$
declare b int := case p_range when '12h' then 20 when '2d' then 60 else 5 end; n int := case p_range when '12h' then 720 when '2d' then 2880 else 180 end; now_t bigint;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not exists (select 1 from stock_defs() where sym = p_sym) then raise exception 'bad_sym'; end if;
  select t into now_t from stock_state where id = 1;
  return coalesce((select json_agg(json_build_array(g, o, h, l, c) order by g) from (
    select t / b * b as g, (array_agg((p->>p_sym)::numeric order by t))[1] o, max((p->>p_sym)::numeric) h, min((p->>p_sym)::numeric) l, (array_agg((p->>p_sym)::numeric order by t desc))[1] c
    from stock_ticks where t > now_t - n group by 1) x), '[]'::json);
end $$;

-- 買賣：p_qty 正的是買、負的是賣。一定用伺服器現在的價格成交
create or replace function public.stock_trade(p_sym text, p_qty int) returns json
language plpgsql security definer set search_path = public as $$
declare a stock_acct; px numeric; amt numeric; fee numeric; q int; cost numeric; h jsonb;
begin
  if p_qty is null or p_qty = 0 or abs(p_qty) > 100000 then raise exception 'bad_qty'; end if;
  if not exists (select 1 from stock_defs() where sym = p_sym) then raise exception 'bad_sym'; end if;
  perform stock_advance();
  a := stock_me();
  if a.last_at is not null and a.last_at > clock_timestamp() - interval '1.5 seconds' then return json_build_object('ok', false, 'reason', 'too_fast'); end if;
  select (p->>p_sym)::numeric into px from stock_state where id = 1;
  amt := round(px * abs(p_qty), 2);
  q := coalesce((a.hold->p_sym->>'q')::int, 0); cost := coalesce((a.hold->p_sym->>'c')::numeric, 0);   -- c：這檔的總成本（含手續費）
  if p_qty > 0 then
    fee := greatest(ceil(amt * 0.1425) / 100, 0.01);                       -- 手續費 0.1425%
    if amt + fee > a.cash then return json_build_object('ok', false, 'reason', 'cash'); end if;
    a.cash := round(a.cash - amt - fee, 2);
    h := jsonb_build_object('q', q + p_qty, 'c', round(cost + amt + fee, 2));
  else
    if -p_qty > q then return json_build_object('ok', false, 'reason', 'shares'); end if;
    fee := greatest(ceil(amt * 0.1425) / 100, 0.01) + ceil(amt * 0.3) / 100;   -- 手續費 0.1425%＋證交稅 0.3%
    a.cash := round(a.cash + amt - fee, 2);
    h := case when q + p_qty = 0 then null else jsonb_build_object('q', q + p_qty, 'c', round(cost * (q + p_qty) / q, 2)) end;
  end if;
  a.hold := case when h is null then a.hold - p_sym else jsonb_set(a.hold, array[p_sym], h) end;
  update stock_acct set cash = a.cash, hold = a.hold, last_at = clock_timestamp(), trades = trades + 1 where user_id = auth.uid();
  insert into stock_trades(user_id, sym, qty, price, fee) values (auth.uid(), p_sym, p_qty, px, fee);
  delete from stock_trades where user_id = auth.uid() and id < (select min(id) from (select id from stock_trades where user_id = auth.uid() order by id desc limit 60) x);
  return json_build_object('ok', true, 'price', px, 'fee', fee, 'qty', p_qty, 'cash', a.cash, 'hold', a.hold);
end $$;

-- 救濟金：總資產不到 1000 的時候，每天可以領一次 2000
create or replace function public.stock_bailout() returns json
language plpgsql security definer set search_path = public as $$
declare a stock_acct; px jsonb; today date := (now() at time zone 'Asia/Taipei')::date;
begin
  perform stock_advance();
  a := stock_me();
  select p into px from stock_state where id = 1;
  if stock_assets(a.cash, a.hold, px) >= 1000 or a.bail_day is not distinct from today then return json_build_object('ok', false); end if;
  update stock_acct set cash = cash + 2000, bail = bail + 1, bail_day = today where user_id = auth.uid();
  return json_build_object('ok', true);
end $$;

revoke all on function public.stock_defs() from public, anon, authenticated;
revoke all on function public.stock_advance() from public, anon, authenticated;
revoke all on function public.stock_assets(numeric, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.stock_me() from public, anon, authenticated;
revoke all on function public.stock_status() from public, anon;
revoke all on function public.stock_history(text, text) from public, anon;
revoke all on function public.stock_trade(text, int) from public, anon;
revoke all on function public.stock_bailout() from public, anon;
grant execute on function public.stock_status() to authenticated;
grant execute on function public.stock_history(text, text) to authenticated;
grant execute on function public.stock_trade(text, int) to authenticated;
grant execute on function public.stock_bailout() to authenticated;

select '貓貓股市開張' as result;


-- ======================== update_26_stockrec.sql ========================
-- 喵喵小窩 更新 26：貓貓股市「大家推薦」
--  每個人最多推薦 3 檔股票，全站只看得到每檔有幾個人推薦，看不到是誰推薦的

create table if not exists public.stock_rec (user_id uuid not null, sym text not null, at timestamptz not null default now(), primary key (user_id, sym));
alter table public.stock_rec enable row level security;

-- 推薦／取消推薦（再按一次就取消）
create or replace function public.stock_recommend(p_sym text) returns json
language plpgsql security definer set search_path = public as $$
declare a stock_acct;
begin
  if not exists (select 1 from stock_defs() where sym = p_sym) then raise exception 'bad_sym'; end if;
  a := stock_me();
  if a.last_at is not null and a.last_at > clock_timestamp() - interval '1 second' then return json_build_object('ok', false, 'reason', 'too_fast'); end if;
  update stock_acct set last_at = clock_timestamp() where user_id = auth.uid();
  delete from stock_rec r where not exists (select 1 from members m where m.user_id = r.user_id);
  if exists (select 1 from stock_rec where user_id = auth.uid() and sym = p_sym) then
    delete from stock_rec where user_id = auth.uid() and sym = p_sym;
    return json_build_object('ok', true, 'on', false);
  end if;
  if (select count(*) from stock_rec where user_id = auth.uid()) >= 3 then return json_build_object('ok', false, 'reason', 'max'); end if;
  insert into stock_rec(user_id, sym) values (auth.uid(), p_sym) on conflict do nothing;
  return json_build_object('ok', true, 'on', true);
end $$;

-- 每檔有幾個人推薦＋我推薦了哪幾檔
create or replace function public.stock_recs() returns json
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  return json_build_object(
    'counts', coalesce((select json_object_agg(sym, n) from (select sym, count(*) n from stock_rec group by sym) x), '{}'::json),
    'mine', coalesce((select json_agg(sym) from stock_rec where user_id = auth.uid()), '[]'::json));
end $$;

revoke all on function public.stock_recommend(text) from public, anon;
revoke all on function public.stock_recs() from public, anon;
grant execute on function public.stock_recommend(text) to authenticated;
grant execute on function public.stock_recs() to authenticated;

select '股市推薦功能完成' as result;


-- ======================== update_27_stockhours.sql ========================
-- 喵喵小窩 更新 27：貓貓股市有開盤、收盤時間了（台灣時間，每天都開）
--   早盤 09:00～13:30、夜盤 19:00～23:00。休市的時候價格不動、不能買賣

-- 這個時間有沒有開盤
create or replace function public.stock_open(p_at timestamptz) returns boolean language sql immutable as $$
  select m between 540 and 809 or m between 1140 and 1379
  from (select extract(hour from p_at at time zone 'Asia/Taipei')::int * 60 + extract(minute from p_at at time zone 'Asia/Taipei')::int as m) x
$$;

-- 現在開盤中：這一場幾點收盤；休市中：下一場幾點開盤（回傳時間戳，秒）
create or replace function public.stock_next(p_at timestamptz) returns bigint language sql immutable as $$
  select extract(epoch from ((d + make_interval(mins => case when m < 540 then 540 when m < 810 then 810 when m < 1140 then 1140 when m < 1380 then 1380 else 1440 + 540 end)) at time zone 'Asia/Taipei'))::bigint
  from (select date_trunc('day', p_at at time zone 'Asia/Taipei') as d,
               extract(hour from p_at at time zone 'Asia/Taipei')::int * 60 + extract(minute from p_at at time zone 'Asia/Taipei')::int as m) x
$$;

create or replace function public.stock_advance() returns void
language plpgsql security definer set search_path = public as $$
declare st stock_state; now_t bigint := floor(extract(epoch from now()) / 60); m bigint; d record; px numeric; rf numeric; r numeric; z numeric; ev numeric;
  cur jsonb; rfj jsonb; day date; good boolean;
begin
  select * into st from stock_state where id = 1 for update;
  if not found then
    select jsonb_object_agg(sym, base) into cur from stock_defs();
    insert into stock_state(id, t, p, ref, ref_day) values (1, now_t, cur, cur, (now() at time zone 'Asia/Taipei')::date) on conflict do nothing;
    insert into stock_ticks(t, p) values (now_t, cur) on conflict do nothing;
    return;
  end if;
  if st.t >= now_t then return; end if;
  m := greatest(st.t + 1, now_t - 1439); cur := st.p; rfj := st.ref; day := st.ref_day;
  while m <= now_t loop
    -- 換日（台灣時間 0 點）：用昨天收盤價當今天的漲跌停基準
    if not stock_open(to_timestamp(m * 60)) then m := m + 1; continue; end if;   -- 休市的時候價格不動
    if (to_timestamp(m * 60) at time zone 'Asia/Taipei')::date <> day then day := (to_timestamp(m * 60) at time zone 'Asia/Taipei')::date; rfj := cur; end if;
    for d in select * from stock_defs() loop
      px := (cur->>d.sym)::numeric; rf := (rfj->>d.sym)::numeric;
      z := (random() + random() + random() + random() - 2) * 1.732;          -- 近似常態分布
      r := d.vol * z + 0.0012 * ln(d.base / px);                             -- 隨機漲跌＋很弱的回歸基本面
      if random() < 1.0 / 260 then                                           -- 突發新聞
        good := random() < 0.5; ev := 0.02 + random() * 0.045; if not good then ev := -ev; end if;
        r := r + ev;
        insert into stock_news(t, sym, good, k, pct) values (m, d.sym, good, floor(random() * 6)::int, round(ev * 100, 1));
      end if;
      px := px * exp(r);
      px := least(px, floor(rf * 110) / 100); px := greatest(px, ceil(rf * 90) / 100);   -- 漲停、跌停
      px := greatest(round(px, 2), 1.00);
      cur := jsonb_set(cur, array[d.sym], to_jsonb(px));
    end loop;
    insert into stock_ticks(t, p) values (m, cur) on conflict (t) do nothing;
    m := m + 1;
  end loop;
  update stock_state set t = now_t, p = cur, ref = rfj, ref_day = day where id = 1;
  delete from stock_acct a where not exists (select 1 from members mm where mm.user_id = a.user_id);
  delete from stock_ticks where t < now_t - 8640;
  delete from stock_news where t < now_t - 8640;
  delete from stock_trades where at < now() - interval '30 days';
end $$;

create or replace function public.stock_status() returns json
language plpgsql security definer set search_path = public as $$
declare a stock_acct; st stock_state; mine numeric; cid uuid; res json;
begin
  perform stock_advance();
  a := stock_me();
  select * into st from stock_state where id = 1;
  mine := stock_assets(a.cash, a.hold, st.p);
  select couple_id into cid from members where user_id = auth.uid();
  select json_build_object(
    't', st.t, 'px', st.p, 'ref', st.ref,
    'open', stock_open(now()), 'next', stock_next(now()),
    'spark', (select json_agg(x.p order by x.t) from (select t, p, row_number() over (order by t desc) rn from stock_ticks order by t desc limit 60) x where x.rn % 2 = 1),
    'cash', a.cash, 'hold', a.hold, 'assets', mine, 'bail', a.bail, 'can_bail', (mine < 1000 and a.bail_day is distinct from (now() at time zone 'Asia/Taipei')::date),
    'news', coalesce((select json_agg(json_build_object('t', n.t, 'sym', n.sym, 'good', n.good, 'k', n.k, 'pct', n.pct) order by n.id desc) from (select * from stock_news order by id desc limit 20) n), '[]'::json),
    'trades', coalesce((select json_agg(json_build_object('at', extract(epoch from x.at)::bigint, 'sym', x.sym, 'qty', x.qty, 'price', x.price, 'fee', x.fee) order by x.id desc) from (select * from stock_trades where user_id = auth.uid() order by id desc limit 30) x), '[]'::json),
    'rank', (select count(*) + 1 from stock_acct o where o.trades > 0 and stock_assets(o.cash, o.hold, st.p) > mine),
    'players', (select count(*) from stock_acct where trades > 0),
    'top', coalesce((select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat, 'assets', x.v, 'me', x.user_id = auth.uid()) order by x.v desc)
      from (select o.user_id, stock_assets(o.cash, o.hold, st.p) v from stock_acct o where o.trades > 0 order by 2 desc limit 10) x join members m on m.user_id = x.user_id), '[]'::json),
    'nest', coalesce((select json_agg(json_build_object('uid', m.user_id, 'assets', stock_assets(o.cash, o.hold, st.p))) from members m join stock_acct o on o.user_id = m.user_id where m.couple_id = cid), '[]'::json)
  ) into res;
  return res;
end $$;

create or replace function public.stock_history(p_sym text, p_range text) returns json
language plpgsql security definer set search_path = public as $$
declare b int := case p_range when '12h' then 15 when '2d' then 60 else 5 end; n int := case p_range when '12h' then 510 when '2d' then 1530 else 180 end;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not exists (select 1 from stock_defs() where sym = p_sym) then raise exception 'bad_sym'; end if;
  return coalesce((select json_agg(json_build_array(g, o, h, l, c) order by g) from (
    select t / b * b as g, (array_agg((p->>p_sym)::numeric order by t))[1] o, max((p->>p_sym)::numeric) h, min((p->>p_sym)::numeric) l, (array_agg((p->>p_sym)::numeric order by t desc))[1] c
    from (select t, p from stock_ticks order by t desc limit n) k group by 1) x), '[]'::json);
end $$;

create or replace function public.stock_trade(p_sym text, p_qty int) returns json
language plpgsql security definer set search_path = public as $$
declare a stock_acct; px numeric; amt numeric; fee numeric; q int; cost numeric; h jsonb;
begin
  if p_qty is null or p_qty = 0 or abs(p_qty) > 100000 then raise exception 'bad_qty'; end if;
  if not exists (select 1 from stock_defs() where sym = p_sym) then raise exception 'bad_sym'; end if;
  perform stock_advance();
  if not stock_open(now()) then return json_build_object('ok', false, 'reason', 'closed', 'next', stock_next(now())); end if;
  a := stock_me();
  if a.last_at is not null and a.last_at > clock_timestamp() - interval '1.5 seconds' then return json_build_object('ok', false, 'reason', 'too_fast'); end if;
  select (p->>p_sym)::numeric into px from stock_state where id = 1;
  amt := round(px * abs(p_qty), 2);
  q := coalesce((a.hold->p_sym->>'q')::int, 0); cost := coalesce((a.hold->p_sym->>'c')::numeric, 0);   -- c：這檔的總成本（含手續費）
  if p_qty > 0 then
    fee := greatest(ceil(amt * 0.1425) / 100, 0.01);                       -- 手續費 0.1425%
    if amt + fee > a.cash then return json_build_object('ok', false, 'reason', 'cash'); end if;
    a.cash := round(a.cash - amt - fee, 2);
    h := jsonb_build_object('q', q + p_qty, 'c', round(cost + amt + fee, 2));
  else
    if -p_qty > q then return json_build_object('ok', false, 'reason', 'shares'); end if;
    fee := greatest(ceil(amt * 0.1425) / 100, 0.01) + ceil(amt * 0.3) / 100;   -- 手續費 0.1425%＋證交稅 0.3%
    a.cash := round(a.cash + amt - fee, 2);
    h := case when q + p_qty = 0 then null else jsonb_build_object('q', q + p_qty, 'c', round(cost * (q + p_qty) / q, 2)) end;
  end if;
  a.hold := case when h is null then a.hold - p_sym else jsonb_set(a.hold, array[p_sym], h) end;
  update stock_acct set cash = a.cash, hold = a.hold, last_at = clock_timestamp(), trades = trades + 1 where user_id = auth.uid();
  insert into stock_trades(user_id, sym, qty, price, fee) values (auth.uid(), p_sym, p_qty, px, fee);
  delete from stock_trades where user_id = auth.uid() and id < (select min(id) from (select id from stock_trades where user_id = auth.uid() order by id desc limit 60) x);
  return json_build_object('ok', true, 'price', px, 'fee', fee, 'qty', p_qty, 'cash', a.cash, 'hold', a.hold);
end $$;

revoke all on function public.stock_open(timestamptz) from public, anon, authenticated;
revoke all on function public.stock_next(timestamptz) from public, anon, authenticated;
revoke all on function public.stock_advance() from public, anon, authenticated;
revoke all on function public.stock_status() from public, anon;
revoke all on function public.stock_history(text, text) from public, anon;
revoke all on function public.stock_trade(text, int) from public, anon;
grant execute on function public.stock_status() to authenticated;
grant execute on function public.stock_history(text, text) to authenticated;
grant execute on function public.stock_trade(text, int) to authenticated;

select '股市開盤時間設定完成' as result;


-- ======================== update_28_stockmore.sql ========================
-- 喵喵小窩 更新 28：貓貓股市多 8 家公司上市（共 16 家）

create or replace function public.stock_defs() returns table(sym text, base numeric, vol numeric) language sql immutable as $$
  values ('MEOW', 520::numeric, 0.0022::numeric), ('PAW', 210, 0.0012), ('TOY', 128, 0.0020), ('CAN', 86, 0.0013),
         ('FISH', 64, 0.0017), ('SAND', 42, 0.0015), ('NAP', 35, 0.0018), ('NIP', 18, 0.0030),
         ('CLAW', 310, 0.0026), ('TREE', 240, 0.0014), ('COIN', 150, 0.0013), ('TUNA', 96, 0.0015),
         ('LASR', 74, 0.0025), ('YARN', 52, 0.0016), ('SUN', 28, 0.0021), ('MILK', 12, 0.0032)
$$;
revoke all on function public.stock_defs() from public, anon, authenticated;

-- 新公司用基準價掛牌（已經有價格的公司不動）
do $$
declare add jsonb;
begin
  select jsonb_object_agg(sym, base) into add from stock_defs();
  update stock_state set p = add || p, ref = add || ref where id = 1;
  update stock_ticks set p = add || p where not (p ? 'MILK');
end $$;

select '新公司上市完成' as result;


-- ======================== update_29_stockfun.sql ========================
-- 喵喵小窩 更新 29：貓貓股市的成就徽章、每週漲幅榜、小窩合作榜、收盤日報、股東小故事
--   全部由伺服器判斷和記錄，手機改程式拿不到徽章、也改不了排行

alter table public.stock_acct add column if not exists badges jsonb not null default '{}'::jsonb, add column if not exists stories jsonb not null default '{}'::jsonb,
  add column if not exists wk date, add column if not exists wk_base numeric, add column if not exists dy date, add column if not exists dy_base numeric;
alter table public.stock_state add column if not exists wk date, add column if not exists wref jsonb;

-- （開盤時間的兩個函式也放一份在這裡，這個檔案單獨跑也可以）
-- 這個時間有沒有開盤
create or replace function public.stock_open(p_at timestamptz) returns boolean language sql immutable as $$
  select m between 540 and 809 or m between 1140 and 1379
  from (select extract(hour from p_at at time zone 'Asia/Taipei')::int * 60 + extract(minute from p_at at time zone 'Asia/Taipei')::int as m) x
$$;

-- 現在開盤中：這一場幾點收盤；休市中：下一場幾點開盤（回傳時間戳，秒）
create or replace function public.stock_next(p_at timestamptz) returns bigint language sql immutable as $$
  select extract(epoch from ((d + make_interval(mins => case when m < 540 then 540 when m < 810 then 810 when m < 1140 then 1140 when m < 1380 then 1380 else 1440 + 540 end)) at time zone 'Asia/Taipei'))::bigint
  from (select date_trunc('day', p_at at time zone 'Asia/Taipei') as d,
               extract(hour from p_at at time zone 'Asia/Taipei')::int * 60 + extract(minute from p_at at time zone 'Asia/Taipei')::int as m) x
$$;

-- 交易日（早上 9 點開盤才算新的一天）、交易週（星期一開盤起算）
create or replace function public.stock_tday(p_at timestamptz) returns date language sql immutable as $$ select ((p_at at time zone 'Asia/Taipei') - interval '9 hours')::date $$;
create or replace function public.stock_week(p_at timestamptz) returns date language sql immutable as $$ select date_trunc('week', stock_tday(p_at)::timestamp)::date $$;

-- 舊的持股補上「從什麼時候開始抱」
update public.stock_acct a set hold = (select jsonb_object_agg(k, case when v ? 's' then v else v || jsonb_build_object('s', extract(epoch from now())::bigint) end) from jsonb_each(a.hold) e(k, v)) where a.hold <> '{}'::jsonb;
update public.stock_state set wk = stock_week(now()), wref = ref where wk is null;

create or replace function public.stock_advance() returns void
language plpgsql security definer set search_path = public as $$
declare st stock_state; now_t bigint := floor(extract(epoch from now()) / 60); m bigint; d record; px numeric; rf numeric; r numeric; z numeric; ev numeric;
  cur jsonb; rfj jsonb; day date; good boolean; wkd date; wrf jsonb;
begin
  select * into st from stock_state where id = 1 for update;
  if not found then
    select jsonb_object_agg(sym, base) into cur from stock_defs();
    insert into stock_state(id, t, p, ref, ref_day, wk, wref) values (1, now_t, cur, cur, (now() at time zone 'Asia/Taipei')::date, stock_week(now()), cur) on conflict do nothing;
    insert into stock_ticks(t, p) values (now_t, cur) on conflict do nothing;
    return;
  end if;
  if st.t >= now_t then return; end if;
  m := greatest(st.t + 1, now_t - 1439); cur := st.p; rfj := st.ref; day := st.ref_day; wkd := coalesce(st.wk, stock_week(now())); wrf := coalesce(st.wref, st.ref);
  while m <= now_t loop
    -- 換日（台灣時間 0 點）：用昨天收盤價當今天的漲跌停基準
    if not stock_open(to_timestamp(m * 60)) then m := m + 1; continue; end if;   -- 休市的時候價格不動
    if (to_timestamp(m * 60) at time zone 'Asia/Taipei')::date <> day then day := (to_timestamp(m * 60) at time zone 'Asia/Taipei')::date; rfj := cur; end if;
    if stock_week(to_timestamp(m * 60)) <> wkd then wkd := stock_week(to_timestamp(m * 60)); wrf := cur; end if;   -- 換週：記下這週的起跑價
    for d in select * from stock_defs() loop
      px := (cur->>d.sym)::numeric; rf := (rfj->>d.sym)::numeric;
      z := (random() + random() + random() + random() - 2) * 1.732;          -- 近似常態分布
      r := d.vol * z + 0.0012 * ln(d.base / px);                             -- 隨機漲跌＋很弱的回歸基本面
      if random() < 1.0 / 260 then                                           -- 突發新聞
        good := random() < 0.5; ev := 0.02 + random() * 0.045; if not good then ev := -ev; end if;
        r := r + ev;
        insert into stock_news(t, sym, good, k, pct) values (m, d.sym, good, floor(random() * 6)::int, round(ev * 100, 1));
      end if;
      px := px * exp(r);
      px := least(px, floor(rf * 110) / 100); px := greatest(px, ceil(rf * 90) / 100);   -- 漲停、跌停
      px := greatest(round(px, 2), 1.00);
      cur := jsonb_set(cur, array[d.sym], to_jsonb(px));
    end loop;
    insert into stock_ticks(t, p) values (m, cur) on conflict (t) do nothing;
    m := m + 1;
  end loop;
  update stock_state set t = now_t, p = cur, ref = rfj, ref_day = day, wk = wkd, wref = wrf where id = 1;
  delete from stock_acct a where not exists (select 1 from members mm where mm.user_id = a.user_id);
  delete from stock_ticks where t < now_t - 8640;
  delete from stock_news where t < now_t - 8640;
  delete from stock_trades where at < now() - interval '30 days';
end $$;

-- 結算今天／這週的起跑資產，檢查徽章和股東故事。回傳這次新拿到的徽章
create or replace function public.stock_check(p_extra text[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a stock_acct; st stock_state; nowe bigint := extract(epoch from now())::bigint; td date := stock_tday(now()); wk0 date := stock_week(now());
  v numeric; nb jsonb := '[]'::jsonb; b text; ids text[] := coalesce(p_extra, '{}'); k text; hv jsonb; lv int; sto jsonb; nh int := 0; ns int; age bigint; cid uuid;
begin
  select * into a from stock_acct where user_id = auth.uid() for update;
  if not found then return nb; end if;
  select * into st from stock_state where id = 1;
  if a.dy is distinct from td then a.dy := td; a.dy_base := stock_assets(a.cash, a.hold, st.p || st.ref); end if;
  if a.wk is distinct from wk0 then a.wk := wk0; a.wk_base := stock_assets(a.cash, a.hold, st.p || coalesce(case when st.wk = wk0 then st.wref end, st.ref)); end if;
  v := stock_assets(a.cash, a.hold, st.p);
  sto := a.stories;
  for k, hv in select * from jsonb_each(a.hold) loop
    nh := nh + 1; age := nowe - coalesce((hv->>'s')::bigint, nowe);
    lv := case when age >= 259200 then 2 when age >= 86400 then 1 else 0 end;                 -- 抱 1 天解鎖上篇、3 天解鎖下篇
    if lv > coalesce((sto->>k)::int, 0) then sto := jsonb_set(sto, array[k], to_jsonb(lv)); end if;
    if age >= 259200 then ids := array_append(ids, 'hold3'); end if;
    if (st.p->>k)::numeric >= floor((st.ref->>k)::numeric * 110) / 100 then ids := array_append(ids, 'limitup'); end if;
  end loop;
  select coalesce(sum(value::int), 0) into ns from jsonb_each_text(sto);
  if a.trades >= 1 then ids := array_append(ids, 'first'); end if;
  if a.trades >= 50 then ids := array_append(ids, 't50'); end if;
  if nh >= 5 then ids := array_append(ids, 'div5'); end if;
  if nh >= 10 then ids := array_append(ids, 'div10'); end if;
  if v >= 12000 then ids := array_append(ids, 'a12k'); end if;
  if v >= 20000 then ids := array_append(ids, 'a20k'); end if;
  if v >= 50000 then ids := array_append(ids, 'a50k'); end if;
  if a.bail > 0 and v >= 10000 then ids := array_append(ids, 'comeback'); end if;
  if a.trades >= 1 and a.wk_base > 0 and v / a.wk_base >= 1.10 then ids := array_append(ids, 'w10'); end if;
  if ns >= 1 then ids := array_append(ids, 'story1'); end if;
  if ns >= 8 then ids := array_append(ids, 'story8'); end if;
  select couple_id into cid from members where user_id = auth.uid();
  if (select count(*) from members m join stock_acct o on o.user_id = m.user_id where m.couple_id = cid and o.trades > 0) >= 2 then ids := array_append(ids, 'duo'); end if;
  foreach b in array ids loop
    if b = any(array['first','profit','hold3','div5','div10','a12k','a20k','a50k','limitup','comeback','t50','w10','duo','story1','story8']) and not a.badges ? b then
      a.badges := a.badges || jsonb_build_object(b, nowe); nb := nb || to_jsonb(b);
    end if;
  end loop;
  update stock_acct set badges = a.badges, stories = sto, wk = a.wk, wk_base = a.wk_base, dy = a.dy, dy_base = a.dy_base where user_id = auth.uid();
  return nb;
end $$;

create or replace function public.stock_status() returns json
language plpgsql security definer set search_path = public as $$
declare a stock_acct; st stock_state; mine numeric; cid uuid; res json; nb jsonb; wk0 date := stock_week(now()); mypct numeric;
begin
  perform stock_advance();
  a := stock_me();
  nb := stock_check(null);
  select * into a from stock_acct where user_id = auth.uid();
  select * into st from stock_state where id = 1;
  mine := stock_assets(a.cash, a.hold, st.p);
  mypct := case when a.wk_base > 0 then mine / a.wk_base - 1 else 0 end;
  select couple_id into cid from members where user_id = auth.uid();
  with v as (select o.user_id, stock_assets(o.cash, o.hold, st.p) val, case when o.wk = wk0 and o.wk_base > 0 then stock_assets(o.cash, o.hold, st.p) / o.wk_base - 1 end pct from stock_acct o where o.trades > 0),
       n as (select m.couple_id, sum(v.val - 10000) profit, sum(v.val) total from v join members m on m.user_id = v.user_id group by 1)
  select json_build_object(
    't', st.t, 'px', st.p, 'ref', st.ref,
    'open', stock_open(now()), 'next', stock_next(now()),
    'spark', (select json_agg(x.p order by x.t) from (select t, p, row_number() over (order by t desc) rn from stock_ticks order by t desc limit 60) x where x.rn % 2 = 1),
    'cash', a.cash, 'hold', a.hold, 'assets', mine, 'bail', a.bail, 'can_bail', (mine < 1000 and a.bail_day is distinct from (now() at time zone 'Asia/Taipei')::date),
    'news', coalesce((select json_agg(json_build_object('t', n.t, 'sym', n.sym, 'good', n.good, 'k', n.k, 'pct', n.pct) order by n.id desc) from (select * from stock_news order by id desc limit 20) n), '[]'::json),
    'trades', coalesce((select json_agg(json_build_object('at', extract(epoch from x.at)::bigint, 'sym', x.sym, 'qty', x.qty, 'price', x.price, 'fee', x.fee) order by x.id desc) from (select * from stock_trades where user_id = auth.uid() order by id desc limit 30) x), '[]'::json),
    'rank', (select count(*) + 1 from v where v.val > mine),
    'players', (select count(*) from v),
    'top', coalesce((select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat, 'assets', x.val, 'me', x.user_id = auth.uid()) order by x.val desc)
      from (select * from v order by val desc limit 10) x join members m on m.user_id = x.user_id), '[]'::json),
    'nest', coalesce((select json_agg(json_build_object('uid', m.user_id, 'assets', stock_assets(o.cash, o.hold, st.p))) from members m join stock_acct o on o.user_id = m.user_id where m.couple_id = cid), '[]'::json),
    'badges', a.badges, 'new_badges', nb, 'stories', a.stories, 'now', extract(epoch from now())::bigint,
    'dy_base', a.dy_base, 'wk_base', a.wk_base, 'wpct', round(mypct * 100, 2),
    'wrank', (select count(*) + 1 from v where v.pct > mypct), 'wplayers', (select count(*) from v where v.pct is not null),
    'wtop', coalesce((select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat, 'pct', round(x.pct * 100, 2), 'me', x.user_id = auth.uid()) order by x.pct desc)
      from (select * from v where pct is not null order by pct desc limit 10) x join members m on m.user_id = x.user_id), '[]'::json),
    'nprofit', (select round(profit, 2) from n where couple_id = cid), 'ntotal', (select round(total, 2) from n where couple_id = cid),
    'nrank', (select count(*) + 1 from n where profit > coalesce((select profit from n where couple_id = cid), -1e12)), 'nests', (select count(*) from n),
    'ntop', coalesce((select json_agg(json_build_object('profit', round(x.profit, 2), 'total', round(x.total, 2), 'me', x.couple_id = cid,
        'who', (select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat) order by m.user_id) from members m where m.couple_id = x.couple_id)) order by x.profit desc)
      from (select * from n order by profit desc limit 10) x), '[]'::json)
  ) into res;
  return res;
end $$;

create or replace function public.stock_trade(p_sym text, p_qty int) returns json
language plpgsql security definer set search_path = public as $$
declare a stock_acct; px numeric; amt numeric; fee numeric; q int; cost numeric; h jsonb; ex text[] := '{}'; nb jsonb; s0 bigint;
begin
  if p_qty is null or p_qty = 0 or abs(p_qty) > 100000 then raise exception 'bad_qty'; end if;
  if not exists (select 1 from stock_defs() where sym = p_sym) then raise exception 'bad_sym'; end if;
  perform stock_advance();
  if not stock_open(now()) then return json_build_object('ok', false, 'reason', 'closed', 'next', stock_next(now())); end if;
  a := stock_me();
  perform stock_check(null);   -- 先結算今天、這週的起跑資產
  if a.last_at is not null and a.last_at > clock_timestamp() - interval '1.5 seconds' then return json_build_object('ok', false, 'reason', 'too_fast'); end if;
  select (p->>p_sym)::numeric into px from stock_state where id = 1;
  amt := round(px * abs(p_qty), 2);
  q := coalesce((a.hold->p_sym->>'q')::int, 0); cost := coalesce((a.hold->p_sym->>'c')::numeric, 0); s0 := coalesce((a.hold->p_sym->>'s')::bigint, extract(epoch from now())::bigint);   -- c：這檔的總成本（含手續費）
  if p_qty > 0 then
    fee := greatest(ceil(amt * 0.1425) / 100, 0.01);                       -- 手續費 0.1425%
    if amt + fee > a.cash then return json_build_object('ok', false, 'reason', 'cash'); end if;
    a.cash := round(a.cash - amt - fee, 2);
    h := jsonb_build_object('q', q + p_qty, 'c', round(cost + amt + fee, 2), 's', s0);
  else
    if -p_qty > q then return json_build_object('ok', false, 'reason', 'shares'); end if;
    fee := greatest(ceil(amt * 0.1425) / 100, 0.01) + ceil(amt * 0.3) / 100;   -- 手續費 0.1425%＋證交稅 0.3%
    a.cash := round(a.cash + amt - fee, 2);
    if amt - fee > cost * (-p_qty) / q then ex := array['profit']; end if;
    h := case when q + p_qty = 0 then null else jsonb_build_object('q', q + p_qty, 'c', round(cost * (q + p_qty) / q, 2), 's', s0) end;
  end if;
  a.hold := case when h is null then a.hold - p_sym else jsonb_set(a.hold, array[p_sym], h) end;
  update stock_acct set cash = a.cash, hold = a.hold, last_at = clock_timestamp(), trades = trades + 1 where user_id = auth.uid();
  insert into stock_trades(user_id, sym, qty, price, fee) values (auth.uid(), p_sym, p_qty, px, fee);
  delete from stock_trades where user_id = auth.uid() and id < (select min(id) from (select id from stock_trades where user_id = auth.uid() order by id desc limit 60) x);
  nb := stock_check(ex);
  return json_build_object('ok', true, 'price', px, 'fee', fee, 'qty', p_qty, 'cash', a.cash, 'hold', a.hold, 'new_badges', nb);
end $$;

create or replace function public.stock_bailout() returns json
language plpgsql security definer set search_path = public as $$
declare a stock_acct; px jsonb; today date := (now() at time zone 'Asia/Taipei')::date;
begin
  perform stock_advance();
  a := stock_me();
  perform stock_check(null);
  select p into px from stock_state where id = 1;
  if stock_assets(a.cash, a.hold, px) >= 1000 or a.bail_day is not distinct from today then return json_build_object('ok', false); end if;
  -- 救濟金不算「賺到的」：今天和這週的起跑資產一起加 2000
  update stock_acct set cash = cash + 2000, bail = bail + 1, bail_day = today, wk_base = wk_base + 2000, dy_base = dy_base + 2000 where user_id = auth.uid();
  return json_build_object('ok', true);
end $$;

revoke all on function public.stock_open(timestamptz) from public, anon, authenticated;
revoke all on function public.stock_next(timestamptz) from public, anon, authenticated;
revoke all on function public.stock_tday(timestamptz) from public, anon, authenticated;
revoke all on function public.stock_week(timestamptz) from public, anon, authenticated;
revoke all on function public.stock_check(text[]) from public, anon, authenticated;
revoke all on function public.stock_advance() from public, anon, authenticated;
revoke all on function public.stock_status() from public, anon;
revoke all on function public.stock_trade(text, int) from public, anon;
revoke all on function public.stock_bailout() from public, anon;
grant execute on function public.stock_status() to authenticated;
grant execute on function public.stock_trade(text, int) to authenticated;
grant execute on function public.stock_bailout() to authenticated;

select '股市新玩法完成' as result;


-- ======================== update_30_stocknest.sql ========================
-- 喵喵小窩 更新 30：小窩合作榜分成「雙人小窩」和「單人小窩」兩組，各比各的

-- 這個小窩是不是單人模式
create or replace function public.stock_solo(p_cid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select g.state->>'mode' = 'solo' from game_state g where g.couple_id = p_cid and g.game = 'room'), false)
$$;

create or replace function public.stock_status() returns json
language plpgsql security definer set search_path = public as $$
declare a stock_acct; st stock_state; mine numeric; cid uuid; res json; nb jsonb; mysolo boolean; wk0 date := stock_week(now()); mypct numeric;
begin
  perform stock_advance();
  a := stock_me();
  nb := stock_check(null);
  select * into a from stock_acct where user_id = auth.uid();
  select * into st from stock_state where id = 1;
  mine := stock_assets(a.cash, a.hold, st.p);
  mypct := case when a.wk_base > 0 then mine / a.wk_base - 1 else 0 end;
  select couple_id into cid from members where user_id = auth.uid();
  mysolo := stock_solo(cid);
  with v as (select o.user_id, stock_assets(o.cash, o.hold, st.p) val, case when o.wk = wk0 and o.wk_base > 0 then stock_assets(o.cash, o.hold, st.p) / o.wk_base - 1 end pct from stock_acct o where o.trades > 0),
       n as (select x.* from (select m.couple_id, sum(v.val - 10000) profit, sum(v.val) total, stock_solo(m.couple_id) solo from v join members m on m.user_id = v.user_id group by 1) x where x.solo = mysolo)
  select json_build_object(
    't', st.t, 'px', st.p, 'ref', st.ref,
    'open', stock_open(now()), 'next', stock_next(now()),
    'spark', (select json_agg(x.p order by x.t) from (select t, p, row_number() over (order by t desc) rn from stock_ticks order by t desc limit 60) x where x.rn % 2 = 1),
    'cash', a.cash, 'hold', a.hold, 'assets', mine, 'bail', a.bail, 'can_bail', (mine < 1000 and a.bail_day is distinct from (now() at time zone 'Asia/Taipei')::date),
    'news', coalesce((select json_agg(json_build_object('t', n.t, 'sym', n.sym, 'good', n.good, 'k', n.k, 'pct', n.pct) order by n.id desc) from (select * from stock_news order by id desc limit 20) n), '[]'::json),
    'trades', coalesce((select json_agg(json_build_object('at', extract(epoch from x.at)::bigint, 'sym', x.sym, 'qty', x.qty, 'price', x.price, 'fee', x.fee) order by x.id desc) from (select * from stock_trades where user_id = auth.uid() order by id desc limit 30) x), '[]'::json),
    'rank', (select count(*) + 1 from v where v.val > mine),
    'players', (select count(*) from v),
    'top', coalesce((select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat, 'assets', x.val, 'me', x.user_id = auth.uid()) order by x.val desc)
      from (select * from v order by val desc limit 10) x join members m on m.user_id = x.user_id), '[]'::json),
    'nest', coalesce((select json_agg(json_build_object('uid', m.user_id, 'assets', stock_assets(o.cash, o.hold, st.p))) from members m join stock_acct o on o.user_id = m.user_id where m.couple_id = cid), '[]'::json),
    'badges', a.badges, 'new_badges', nb, 'stories', a.stories, 'now', extract(epoch from now())::bigint,
    'dy_base', a.dy_base, 'wk_base', a.wk_base, 'wpct', round(mypct * 100, 2),
    'wrank', (select count(*) + 1 from v where v.pct > mypct), 'wplayers', (select count(*) from v where v.pct is not null),
    'wtop', coalesce((select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat, 'pct', round(x.pct * 100, 2), 'me', x.user_id = auth.uid()) order by x.pct desc)
      from (select * from v where pct is not null order by pct desc limit 10) x join members m on m.user_id = x.user_id), '[]'::json),
    'nsolo', mysolo, 'nprofit', (select round(profit, 2) from n where couple_id = cid), 'ntotal', (select round(total, 2) from n where couple_id = cid),
    'nrank', (select count(*) + 1 from n where profit > coalesce((select profit from n where couple_id = cid), -1e12)), 'nests', (select count(*) from n),
    'ntop', coalesce((select json_agg(json_build_object('profit', round(x.profit, 2), 'total', round(x.total, 2), 'me', x.couple_id = cid,
        'who', (select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat) order by m.user_id) from members m where m.couple_id = x.couple_id)) order by x.profit desc)
      from (select * from n order by profit desc limit 10) x), '[]'::json)
  ) into res;
  return res;
end $$;

revoke all on function public.stock_solo(uuid) from public, anon, authenticated;
revoke all on function public.stock_status() from public, anon;
grant execute on function public.stock_status() to authenticated;

select '小窩合作榜分組完成' as result;


-- ======================== update_31_stock24h.sql ========================
-- 喵喵小窩 更新 31：貓貓股市改回 24 小時都能買賣（每天半夜 0 點換日），收盤日報改成「昨日日報」

alter table public.stock_acct add column if not exists ydy date, add column if not exists ybase numeric, add column if not exists ydiff numeric;

-- 24 小時開盤
create or replace function public.stock_open(p_at timestamptz) returns boolean language sql immutable as $$ select true $$;
-- 下一次換日（台灣時間 0 點）
create or replace function public.stock_next(p_at timestamptz) returns bigint language sql immutable as $$
  select extract(epoch from ((date_trunc('day', p_at at time zone 'Asia/Taipei') + interval '1 day') at time zone 'Asia/Taipei'))::bigint
$$;
-- 交易日從 0 點開始、交易週從星期一 0 點開始
create or replace function public.stock_tday(p_at timestamptz) returns date language sql immutable as $$ select (p_at at time zone 'Asia/Taipei')::date $$;

create or replace function public.stock_check(p_extra text[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a stock_acct; st stock_state; nowe bigint := extract(epoch from now())::bigint; td date := stock_tday(now()); wk0 date := stock_week(now());
  v numeric; nb jsonb := '[]'::jsonb; b text; ids text[] := coalesce(p_extra, '{}'); k text; hv jsonb; lv int; sto jsonb; nh int := 0; ns int; age bigint; cid uuid;
begin
  select * into a from stock_acct where user_id = auth.uid() for update;
  if not found then return nb; end if;
  select * into st from stock_state where id = 1;
  if a.dy is distinct from td then
    if a.dy is not null and a.dy_base is not null then a.ydy := a.dy; a.ybase := a.dy_base; a.ydiff := stock_assets(a.cash, a.hold, st.p || st.ref) - a.dy_base; end if;   -- 記下昨天的成績給日報用
    a.dy := td; a.dy_base := stock_assets(a.cash, a.hold, st.p || st.ref);
  end if;
  if a.wk is distinct from wk0 then a.wk := wk0; a.wk_base := stock_assets(a.cash, a.hold, st.p || coalesce(case when st.wk = wk0 then st.wref end, st.ref)); end if;
  v := stock_assets(a.cash, a.hold, st.p);
  sto := a.stories;
  for k, hv in select * from jsonb_each(a.hold) loop
    nh := nh + 1; age := nowe - coalesce((hv->>'s')::bigint, nowe);
    lv := case when age >= 259200 then 2 when age >= 86400 then 1 else 0 end;                 -- 抱 1 天解鎖上篇、3 天解鎖下篇
    if lv > coalesce((sto->>k)::int, 0) then sto := jsonb_set(sto, array[k], to_jsonb(lv)); end if;
    if age >= 259200 then ids := array_append(ids, 'hold3'); end if;
    if (st.p->>k)::numeric >= floor((st.ref->>k)::numeric * 110) / 100 then ids := array_append(ids, 'limitup'); end if;
  end loop;
  select coalesce(sum(value::int), 0) into ns from jsonb_each_text(sto);
  if a.trades >= 1 then ids := array_append(ids, 'first'); end if;
  if a.trades >= 50 then ids := array_append(ids, 't50'); end if;
  if nh >= 5 then ids := array_append(ids, 'div5'); end if;
  if nh >= 10 then ids := array_append(ids, 'div10'); end if;
  if v >= 12000 then ids := array_append(ids, 'a12k'); end if;
  if v >= 20000 then ids := array_append(ids, 'a20k'); end if;
  if v >= 50000 then ids := array_append(ids, 'a50k'); end if;
  if a.bail > 0 and v >= 10000 then ids := array_append(ids, 'comeback'); end if;
  if a.trades >= 1 and a.wk_base > 0 and v / a.wk_base >= 1.10 then ids := array_append(ids, 'w10'); end if;
  if ns >= 1 then ids := array_append(ids, 'story1'); end if;
  if ns >= 8 then ids := array_append(ids, 'story8'); end if;
  select couple_id into cid from members where user_id = auth.uid();
  if (select count(*) from members m join stock_acct o on o.user_id = m.user_id where m.couple_id = cid and o.trades > 0) >= 2 then ids := array_append(ids, 'duo'); end if;
  foreach b in array ids loop
    if b = any(array['first','profit','hold3','div5','div10','a12k','a20k','a50k','limitup','comeback','t50','w10','duo','story1','story8']) and not a.badges ? b then
      a.badges := a.badges || jsonb_build_object(b, nowe); nb := nb || to_jsonb(b);
    end if;
  end loop;
  update stock_acct set badges = a.badges, stories = sto, wk = a.wk, wk_base = a.wk_base, dy = a.dy, dy_base = a.dy_base, ydy = a.ydy, ybase = a.ybase, ydiff = a.ydiff where user_id = auth.uid();
  return nb;
end $$;

create or replace function public.stock_status() returns json
language plpgsql security definer set search_path = public as $$
declare a stock_acct; st stock_state; mine numeric; cid uuid; res json; nb jsonb; mysolo boolean; wk0 date := stock_week(now()); mypct numeric;
begin
  perform stock_advance();
  a := stock_me();
  nb := stock_check(null);
  select * into a from stock_acct where user_id = auth.uid();
  select * into st from stock_state where id = 1;
  mine := stock_assets(a.cash, a.hold, st.p);
  mypct := case when a.wk_base > 0 then mine / a.wk_base - 1 else 0 end;
  select couple_id into cid from members where user_id = auth.uid();
  mysolo := stock_solo(cid);
  with v as (select o.user_id, stock_assets(o.cash, o.hold, st.p) val, case when o.wk = wk0 and o.wk_base > 0 then stock_assets(o.cash, o.hold, st.p) / o.wk_base - 1 end pct from stock_acct o where o.trades > 0),
       n as (select x.* from (select m.couple_id, sum(v.val - 10000) profit, sum(v.val) total, stock_solo(m.couple_id) solo from v join members m on m.user_id = v.user_id group by 1) x where x.solo = mysolo)
  select json_build_object(
    't', st.t, 'px', st.p, 'ref', st.ref,
    'open', stock_open(now()), 'next', stock_next(now()),
    'spark', (select json_agg(x.p order by x.t) from (select t, p, row_number() over (order by t desc) rn from stock_ticks order by t desc limit 60) x where x.rn % 2 = 1),
    'cash', a.cash, 'hold', a.hold, 'assets', mine, 'bail', a.bail, 'can_bail', (mine < 1000 and a.bail_day is distinct from (now() at time zone 'Asia/Taipei')::date),
    'news', coalesce((select json_agg(json_build_object('t', n.t, 'sym', n.sym, 'good', n.good, 'k', n.k, 'pct', n.pct) order by n.id desc) from (select * from stock_news order by id desc limit 20) n), '[]'::json),
    'trades', coalesce((select json_agg(json_build_object('at', extract(epoch from x.at)::bigint, 'sym', x.sym, 'qty', x.qty, 'price', x.price, 'fee', x.fee) order by x.id desc) from (select * from stock_trades where user_id = auth.uid() order by id desc limit 30) x), '[]'::json),
    'rank', (select count(*) + 1 from v where v.val > mine),
    'players', (select count(*) from v),
    'top', coalesce((select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat, 'assets', x.val, 'me', x.user_id = auth.uid()) order by x.val desc)
      from (select * from v order by val desc limit 10) x join members m on m.user_id = x.user_id), '[]'::json),
    'nest', coalesce((select json_agg(json_build_object('uid', m.user_id, 'assets', stock_assets(o.cash, o.hold, st.p))) from members m join stock_acct o on o.user_id = m.user_id where m.couple_id = cid), '[]'::json),
    'badges', a.badges, 'new_badges', nb, 'stories', a.stories, 'now', extract(epoch from now())::bigint,
    'dy_base', a.dy_base, 'wk_base', a.wk_base, 'wpct', round(mypct * 100, 2),
    'wrank', (select count(*) + 1 from v where v.pct > mypct), 'wplayers', (select count(*) from v where v.pct is not null),
    'wtop', coalesce((select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat, 'pct', round(x.pct * 100, 2), 'me', x.user_id = auth.uid()) order by x.pct desc)
      from (select * from v where pct is not null order by pct desc limit 10) x join members m on m.user_id = x.user_id), '[]'::json),
    'ydy', a.ydy, 'ybase', a.ybase, 'ydiff', round(a.ydiff, 2),
    'yref', (select p from stock_ticks where t < floor(extract(epoch from (date_trunc('day', now() at time zone 'Asia/Taipei') - interval '1 day') at time zone 'Asia/Taipei') / 60) order by t desc limit 1),
    'nsolo', mysolo, 'nprofit', (select round(profit, 2) from n where couple_id = cid), 'ntotal', (select round(total, 2) from n where couple_id = cid),
    'nrank', (select count(*) + 1 from n where profit > coalesce((select profit from n where couple_id = cid), -1e12)), 'nests', (select count(*) from n),
    'ntop', coalesce((select json_agg(json_build_object('profit', round(x.profit, 2), 'total', round(x.total, 2), 'me', x.couple_id = cid,
        'who', (select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat) order by m.user_id) from members m where m.couple_id = x.couple_id)) order by x.profit desc)
      from (select * from n order by profit desc limit 10) x), '[]'::json)
  ) into res;
  return res;
end $$;

revoke all on function public.stock_open(timestamptz) from public, anon, authenticated;
revoke all on function public.stock_next(timestamptz) from public, anon, authenticated;
revoke all on function public.stock_tday(timestamptz) from public, anon, authenticated;
revoke all on function public.stock_check(text[]) from public, anon, authenticated;
revoke all on function public.stock_status() from public, anon;
grant execute on function public.stock_status() to authenticated;

select '股市改成 24 小時完成' as result;


-- ======================== update_32_stockfix.sql ========================
-- 喵喵小窩 更新 32：貓貓股市平衡調整
--   1. 拿掉「跌深必漲」的穩賺套路：以前股價會被很強的力量拉回基準價，低於基準價買進幾乎穩賺。
--      現在只有離基準價非常遠時才慢慢拉回，平常漲跌真的隨機
--   2. 24 小時開盤後漲跌停太常出現：波動調小、新聞變少（每檔大約一天一則）
--   3. 走勢圖「1 天」「3 天」真的顯示 1 天、3 天

create or replace function public.stock_advance() returns void
language plpgsql security definer set search_path = public as $$
declare st stock_state; now_t bigint := floor(extract(epoch from now()) / 60); m bigint; d record; px numeric; rf numeric; r numeric; z numeric; ev numeric; x numeric;
  cur jsonb; rfj jsonb; day date; good boolean; wkd date; wrf jsonb;
begin
  select * into st from stock_state where id = 1 for update;
  if not found then
    select jsonb_object_agg(sym, base) into cur from stock_defs();
    insert into stock_state(id, t, p, ref, ref_day, wk, wref) values (1, now_t, cur, cur, (now() at time zone 'Asia/Taipei')::date, stock_week(now()), cur) on conflict do nothing;
    insert into stock_ticks(t, p) values (now_t, cur) on conflict do nothing;
    return;
  end if;
  if st.t >= now_t then return; end if;
  m := greatest(st.t + 1, now_t - 1439); cur := st.p; rfj := st.ref; day := st.ref_day; wkd := coalesce(st.wk, stock_week(now())); wrf := coalesce(st.wref, st.ref);
  while m <= now_t loop
    -- 換日（台灣時間 0 點）：用昨天收盤價當今天的漲跌停基準
    if not stock_open(to_timestamp(m * 60)) then m := m + 1; continue; end if;   -- 休市的時候價格不動
    if (to_timestamp(m * 60) at time zone 'Asia/Taipei')::date <> day then day := (to_timestamp(m * 60) at time zone 'Asia/Taipei')::date; rfj := cur; end if;
    if stock_week(to_timestamp(m * 60)) <> wkd then wkd := stock_week(to_timestamp(m * 60)); wrf := cur; end if;   -- 換週：記下這週的起跑價
    for d in select * from stock_defs() loop
      px := (cur->>d.sym)::numeric; rf := (rfj->>d.sym)::numeric;
      z := (random() + random() + random() + random() - 2) * 1.732;          -- 近似常態分布
      r := d.vol * 0.65 * z;                                                  -- 隨機漲跌（24 小時開盤，波動調小）
      x := ln(px / d.base);                                                   -- 離基準價太遠（低於 0.55 倍或高於 1.82 倍）才慢慢拉回，平常不會有「跌深必漲」的穩賺套路
      if abs(x) > 0.6 then r := r - 0.002 * (x - sign(x) * 0.6); end if;
      if random() < 1.0 / 1400 then                                          -- 突發新聞（每檔大約一天一則）
        good := random() < 0.5; ev := 0.02 + random() * 0.045; if not good then ev := -ev; end if;
        r := r + ev;
        insert into stock_news(t, sym, good, k, pct) values (m, d.sym, good, floor(random() * 6)::int, round(ev * 100, 1));
      end if;
      px := px * exp(r);
      px := least(px, floor(rf * 110) / 100); px := greatest(px, ceil(rf * 90) / 100);   -- 漲停、跌停
      px := greatest(round(px, 2), 1.00);
      cur := jsonb_set(cur, array[d.sym], to_jsonb(px));
    end loop;
    insert into stock_ticks(t, p) values (m, cur) on conflict (t) do nothing;
    m := m + 1;
  end loop;
  update stock_state set t = now_t, p = cur, ref = rfj, ref_day = day, wk = wkd, wref = wrf where id = 1;
  delete from stock_acct a where not exists (select 1 from members mm where mm.user_id = a.user_id);
  delete from stock_ticks where t < now_t - 8640;
  delete from stock_news where t < now_t - 8640;
  delete from stock_trades where at < now() - interval '30 days';
end $$;

create or replace function public.stock_history(p_sym text, p_range text) returns json
language plpgsql security definer set search_path = public as $$
declare b int := case p_range when '12h' then 30 when '2d' then 90 else 5 end; n int := case p_range when '12h' then 1440 when '2d' then 4320 else 180 end;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not exists (select 1 from stock_defs() where sym = p_sym) then raise exception 'bad_sym'; end if;
  return coalesce((select json_agg(json_build_array(g, o, h, l, c) order by g) from (
    select t / b * b as g, (array_agg((p->>p_sym)::numeric order by t))[1] o, max((p->>p_sym)::numeric) h, min((p->>p_sym)::numeric) l, (array_agg((p->>p_sym)::numeric order by t desc))[1] c
    from (select t, p from stock_ticks order by t desc limit n) k group by 1) x), '[]'::json);
end $$;

revoke all on function public.stock_advance() from public, anon, authenticated;
revoke all on function public.stock_history(text, text) from public, anon;
grant execute on function public.stock_history(text, text) to authenticated;

select '股市平衡調整完成' as result;


-- ======================== update_33_stockfair.sql ========================
-- 喵喵小窩 更新 33：貓貓股市防作弊
--   1. 新開的股市帳戶要滿 3 天才會出現在排行榜（防開分身賭運氣洗榜）；這次更新前就有的帳戶不受影響
--   2. 持股市值要有 500 以上，才算進分散投資、長期股東、股東故事（不能用 1 股刷）
--   3. 推薦數只算有下過單、開戶滿 3 天的人（防分身灌票）
--   4. 股東故事改放在伺服器，解鎖了才拿得到內容

alter table public.stock_acct add column if not exists rank_ok_at timestamptz;
update public.stock_acct set rank_ok_at = now() where rank_ok_at is null;
alter table public.stock_acct alter column rank_ok_at set default now() + interval '3 days';

create or replace function public.stock_check(p_extra text[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a stock_acct; st stock_state; nowe bigint := extract(epoch from now())::bigint; td date := stock_tday(now()); wk0 date := stock_week(now());
  v numeric; nb jsonb := '[]'::jsonb; b text; ids text[] := coalesce(p_extra, '{}'); k text; hv jsonb; lv int; sto jsonb; nh int := 0; ns int; age bigint; cid uuid;
begin
  select * into a from stock_acct where user_id = auth.uid() for update;
  if not found then return nb; end if;
  select * into st from stock_state where id = 1;
  if a.dy is distinct from td then
    if a.dy is not null and a.dy_base is not null then a.ydy := a.dy; a.ybase := a.dy_base; a.ydiff := stock_assets(a.cash, a.hold, st.p || st.ref) - a.dy_base; end if;   -- 記下昨天的成績給日報用
    a.dy := td; a.dy_base := stock_assets(a.cash, a.hold, st.p || st.ref);
  end if;
  if a.wk is distinct from wk0 then a.wk := wk0; a.wk_base := stock_assets(a.cash, a.hold, st.p || coalesce(case when st.wk = wk0 then st.wref end, st.ref)); end if;
  v := stock_assets(a.cash, a.hold, st.p);
  sto := a.stories;
  for k, hv in select * from jsonb_each(a.hold) loop
    if (hv->>'q')::numeric * (st.p->>k)::numeric < 500 then continue; end if;   -- 市值不到 500 的持股不算（不能用 1 股刷徽章和故事）
    nh := nh + 1; age := nowe - coalesce((hv->>'s')::bigint, nowe);
    lv := case when age >= 259200 then 2 when age >= 86400 then 1 else 0 end;                 -- 抱 1 天解鎖上篇、3 天解鎖下篇
    if lv > coalesce((sto->>k)::int, 0) then sto := jsonb_set(sto, array[k], to_jsonb(lv)); end if;
    if age >= 259200 then ids := array_append(ids, 'hold3'); end if;
    if (st.p->>k)::numeric >= floor((st.ref->>k)::numeric * 110) / 100 then ids := array_append(ids, 'limitup'); end if;
  end loop;
  select coalesce(sum(value::int), 0) into ns from jsonb_each_text(sto);
  if a.trades >= 1 then ids := array_append(ids, 'first'); end if;
  if a.trades >= 50 then ids := array_append(ids, 't50'); end if;
  if nh >= 5 then ids := array_append(ids, 'div5'); end if;
  if nh >= 10 then ids := array_append(ids, 'div10'); end if;
  if v >= 12000 then ids := array_append(ids, 'a12k'); end if;
  if v >= 20000 then ids := array_append(ids, 'a20k'); end if;
  if v >= 50000 then ids := array_append(ids, 'a50k'); end if;
  if a.bail > 0 and v >= 10000 then ids := array_append(ids, 'comeback'); end if;
  if a.trades >= 1 and a.wk_base > 0 and v / a.wk_base >= 1.10 then ids := array_append(ids, 'w10'); end if;
  if ns >= 1 then ids := array_append(ids, 'story1'); end if;
  if ns >= 8 then ids := array_append(ids, 'story8'); end if;
  select couple_id into cid from members where user_id = auth.uid();
  if (select count(*) from members m join stock_acct o on o.user_id = m.user_id where m.couple_id = cid and o.trades > 0) >= 2 then ids := array_append(ids, 'duo'); end if;
  foreach b in array ids loop
    if b = any(array['first','profit','hold3','div5','div10','a12k','a20k','a50k','limitup','comeback','t50','w10','duo','story1','story8']) and not a.badges ? b then
      a.badges := a.badges || jsonb_build_object(b, nowe); nb := nb || to_jsonb(b);
    end if;
  end loop;
  update stock_acct set badges = a.badges, stories = sto, wk = a.wk, wk_base = a.wk_base, dy = a.dy, dy_base = a.dy_base, ydy = a.ydy, ybase = a.ybase, ydiff = a.ydiff where user_id = auth.uid();
  return nb;
end $$;

create or replace function public.stock_trade(p_sym text, p_qty int) returns json
language plpgsql security definer set search_path = public as $$
declare a stock_acct; px numeric; amt numeric; fee numeric; q int; cost numeric; h jsonb; ex text[] := '{}'; nb jsonb; s0 bigint;
begin
  if p_qty is null or p_qty = 0 or abs(p_qty) > 100000 then raise exception 'bad_qty'; end if;
  if not exists (select 1 from stock_defs() where sym = p_sym) then raise exception 'bad_sym'; end if;
  perform stock_advance();
  if not stock_open(now()) then return json_build_object('ok', false, 'reason', 'closed', 'next', stock_next(now())); end if;
  a := stock_me();
  perform stock_check(null);   -- 先結算今天、這週的起跑資產
  if a.last_at is not null and a.last_at > clock_timestamp() - interval '1.5 seconds' then return json_build_object('ok', false, 'reason', 'too_fast'); end if;
  select (p->>p_sym)::numeric into px from stock_state where id = 1;
  amt := round(px * abs(p_qty), 2);
  q := coalesce((a.hold->p_sym->>'q')::int, 0); cost := coalesce((a.hold->p_sym->>'c')::numeric, 0); s0 := coalesce((a.hold->p_sym->>'s')::bigint, extract(epoch from now())::bigint);
  if q * px < 500 then s0 := extract(epoch from now())::bigint; end if;   -- 原本持股不到 500，「抱多久」從現在重新算   -- c：這檔的總成本（含手續費）
  if p_qty > 0 then
    fee := greatest(ceil(amt * 0.1425) / 100, 0.01);                       -- 手續費 0.1425%
    if amt + fee > a.cash then return json_build_object('ok', false, 'reason', 'cash'); end if;
    a.cash := round(a.cash - amt - fee, 2);
    h := jsonb_build_object('q', q + p_qty, 'c', round(cost + amt + fee, 2), 's', s0);
  else
    if -p_qty > q then return json_build_object('ok', false, 'reason', 'shares'); end if;
    fee := greatest(ceil(amt * 0.1425) / 100, 0.01) + ceil(amt * 0.3) / 100;   -- 手續費 0.1425%＋證交稅 0.3%
    a.cash := round(a.cash + amt - fee, 2);
    if amt - fee > cost * (-p_qty) / q then ex := array['profit']; end if;
    h := case when q + p_qty = 0 then null else jsonb_build_object('q', q + p_qty, 'c', round(cost * (q + p_qty) / q, 2), 's', s0) end;
  end if;
  a.hold := case when h is null then a.hold - p_sym else jsonb_set(a.hold, array[p_sym], h) end;
  update stock_acct set cash = a.cash, hold = a.hold, last_at = clock_timestamp(), trades = trades + 1 where user_id = auth.uid();
  insert into stock_trades(user_id, sym, qty, price, fee) values (auth.uid(), p_sym, p_qty, px, fee);
  delete from stock_trades where user_id = auth.uid() and id < (select min(id) from (select id from stock_trades where user_id = auth.uid() order by id desc limit 60) x);
  nb := stock_check(ex);
  return json_build_object('ok', true, 'price', px, 'fee', fee, 'qty', p_qty, 'cash', a.cash, 'hold', a.hold, 'new_badges', nb);
end $$;

create or replace function public.stock_status() returns json
language plpgsql security definer set search_path = public as $$
declare a stock_acct; st stock_state; mine numeric; cid uuid; res json; nb jsonb; mysolo boolean; okat timestamptz; wk0 date := stock_week(now()); mypct numeric;
begin
  perform stock_advance();
  a := stock_me();
  nb := stock_check(null);
  select * into a from stock_acct where user_id = auth.uid();
  select * into st from stock_state where id = 1;
  mine := stock_assets(a.cash, a.hold, st.p);
  mypct := case when a.wk_base > 0 then mine / a.wk_base - 1 else 0 end;
  select couple_id into cid from members where user_id = auth.uid();
  mysolo := stock_solo(cid);
  okat := coalesce(a.rank_ok_at, now());
  with v as (select o.user_id, coalesce(o.rank_ok_at, now()) <= now() ok, stock_assets(o.cash, o.hold, st.p) val, case when o.wk = wk0 and o.wk_base > 0 then stock_assets(o.cash, o.hold, st.p) / o.wk_base - 1 end pct from stock_acct o where o.trades > 0 and (coalesce(o.rank_ok_at, now()) <= now() or o.user_id = auth.uid())),
       n as (select x.* from (select m.couple_id, sum(v.val - 10000) profit, sum(v.val) total, stock_solo(m.couple_id) solo, bool_and(v.ok) ok from v join members m on m.user_id = v.user_id where v.ok or m.couple_id = cid group by 1) x where x.solo = mysolo)
  select json_build_object(
    't', st.t, 'px', st.p, 'ref', st.ref,
    'open', stock_open(now()), 'next', stock_next(now()),
    'spark', (select json_agg(x.p order by x.t) from (select t, p, row_number() over (order by t desc) rn from stock_ticks order by t desc limit 60) x where x.rn % 2 = 1),
    'cash', a.cash, 'hold', a.hold, 'assets', mine, 'bail', a.bail, 'can_bail', (mine < 1000 and a.bail_day is distinct from (now() at time zone 'Asia/Taipei')::date),
    'news', coalesce((select json_agg(json_build_object('t', n.t, 'sym', n.sym, 'good', n.good, 'k', n.k, 'pct', n.pct) order by n.id desc) from (select * from stock_news order by id desc limit 20) n), '[]'::json),
    'trades', coalesce((select json_agg(json_build_object('at', extract(epoch from x.at)::bigint, 'sym', x.sym, 'qty', x.qty, 'price', x.price, 'fee', x.fee) order by x.id desc) from (select * from stock_trades where user_id = auth.uid() order by id desc limit 30) x), '[]'::json),
    'rank', (select count(*) + 1 from v where ok and v.val > mine),
    'players', (select count(*) from v where ok),
    'top', coalesce((select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat, 'assets', x.val, 'me', x.user_id = auth.uid()) order by x.val desc)
      from (select * from v where ok order by val desc limit 10) x join members m on m.user_id = x.user_id), '[]'::json),
    'nest', coalesce((select json_agg(json_build_object('uid', m.user_id, 'assets', stock_assets(o.cash, o.hold, st.p))) from members m join stock_acct o on o.user_id = m.user_id where m.couple_id = cid), '[]'::json),
    'badges', a.badges, 'new_badges', nb, 'stories', a.stories, 'now', extract(epoch from now())::bigint,
    'dy_base', a.dy_base, 'wk_base', a.wk_base, 'wpct', round(mypct * 100, 2),
    'wrank', (select count(*) + 1 from v where ok and v.pct > mypct), 'wplayers', (select count(*) from v where ok and v.pct is not null),
    'wtop', coalesce((select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat, 'pct', round(x.pct * 100, 2), 'me', x.user_id = auth.uid()) order by x.pct desc)
      from (select * from v where ok and pct is not null order by pct desc limit 10) x join members m on m.user_id = x.user_id), '[]'::json),
    'ydy', a.ydy, 'ybase', a.ybase, 'ydiff', round(a.ydiff, 2),
    'yref', (select p from stock_ticks where t < floor(extract(epoch from (date_trunc('day', now() at time zone 'Asia/Taipei') - interval '1 day') at time zone 'Asia/Taipei') / 60) order by t desc limit 1),
    'nsolo', mysolo, 'rank_ok', okat <= now(), 'rank_ok_at', extract(epoch from okat)::bigint, 'nprofit', (select round(profit, 2) from n where couple_id = cid), 'ntotal', (select round(total, 2) from n where couple_id = cid),
    'nrank', (select count(*) + 1 from n where ok and couple_id <> cid and profit > coalesce((select profit from n where couple_id = cid), -1e12)), 'nests', (select count(*) from n where ok or couple_id = cid),
    'ntop', coalesce((select json_agg(json_build_object('profit', round(x.profit, 2), 'total', round(x.total, 2), 'me', x.couple_id = cid,
        'who', (select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat) order by m.user_id) from members m where m.couple_id = x.couple_id)) order by x.profit desc)
      from (select * from n where ok order by profit desc limit 10) x), '[]'::json)
  ) into res;
  return res;
end $$;

create or replace function public.stock_recs() returns json
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  return json_build_object(
    'counts', coalesce((select json_object_agg(sym, n) from (select r.sym, count(*) n from stock_rec r join stock_acct o on o.user_id = r.user_id where o.trades > 0 and coalesce(o.rank_ok_at, now()) <= now() group by r.sym) x), '{}'::json),
    'mine', coalesce((select json_agg(sym) from stock_rec where user_id = auth.uid()), '[]'::json));
end $$;

-- stock_story（股東小故事的內容）不放在公開的程式庫裡，避免故事被提前看到。
-- 完整的 SQL 由站長另外保存、直接貼到 Supabase 執行。

revoke all on function public.stock_check(text[]) from public, anon, authenticated;
revoke all on function public.stock_status() from public, anon;
revoke all on function public.stock_trade(text, int) from public, anon;
revoke all on function public.stock_recs() from public, anon;
grant execute on function public.stock_status() to authenticated;
grant execute on function public.stock_trade(text, int) to authenticated;
grant execute on function public.stock_recs() to authenticated;

select '股市防作弊完成' as result;


-- ======================== update_34_stockreset.sql ========================
-- 喵喵小窩 更新 34：貓貓股市「破產重來」
--   現金回到 10,000、持股和交易紀錄清空；徽章、股東故事、推薦保留
--   重來後有 3 天新手保護期（不上排行榜），而且 3 天內不能再重來（防止一直重來賭運氣洗榜）

alter table public.stock_acct add column if not exists reset_at timestamptz;

create or replace function public.stock_reset() returns json
language plpgsql security definer set search_path = public as $$
declare a stock_acct;
begin
  perform stock_advance();
  a := stock_me();
  if a.reset_at is not null and a.reset_at > now() - interval '3 days' then
    return json_build_object('ok', false, 'reason', 'cooldown', 'until', extract(epoch from a.reset_at + interval '3 days')::bigint);
  end if;
  update stock_acct set cash = 10000, hold = '{}'::jsonb, bail = 0, last_at = clock_timestamp(), reset_at = now(),
    rank_ok_at = now() + interval '3 days', dy = stock_tday(now()), dy_base = 10000, wk = stock_week(now()), wk_base = 10000, ydy = null, ybase = null, ydiff = null
  where user_id = auth.uid();
  delete from stock_trades where user_id = auth.uid();
  return json_build_object('ok', true);
end $$;

revoke all on function public.stock_reset() from public, anon;
grant execute on function public.stock_reset() to authenticated;

select '破產重來功能完成' as result;


-- ======================== update_35_stockk.sql ========================
-- 喵喵小窩 更新 35：貓貓股市的走勢圖改成 分K／5分K／時K／日K／週K／月K／年K
--   每天結束時把當天的開盤、最高、最低、收盤存成一筆（很小，一年才 365 筆），週 K、月 K、年 K 都從這裡算

create table if not exists public.stock_daily (d date primary key, o jsonb not null, h jsonb not null, l jsonb not null, c jsonb not null);
alter table public.stock_daily enable row level security;

-- 把某一天的每分鐘價格結算成一根日 K
create or replace function public.stock_day_close(p_day date) returns void
language plpgsql security definer set search_path = public as $$
declare a bigint := floor(extract(epoch from (p_day::timestamp at time zone 'Asia/Taipei')) / 60);
begin
  insert into stock_daily(d, o, h, l, c)
  select p_day, jsonb_object_agg(sym, o), jsonb_object_agg(sym, h), jsonb_object_agg(sym, l), jsonb_object_agg(sym, c) from (
    select f.sym, (array_agg((k.p->>f.sym)::numeric order by k.t))[1] o, max((k.p->>f.sym)::numeric) h, min((k.p->>f.sym)::numeric) l, (array_agg((k.p->>f.sym)::numeric order by k.t desc))[1] c
    from stock_ticks k, stock_defs() f where k.t >= a and k.t < a + 1440 and k.p ? f.sym group by f.sym) x
  having count(*) > 0
  on conflict (d) do update set o = excluded.o, h = excluded.h, l = excluded.l, c = excluded.c;
end $$;

-- 把資料庫裡還留著的前幾天先補成日 K（今天還沒結束，不算）
do $$ declare dd date; begin
  for dd in select distinct (to_timestamp(t * 60) at time zone 'Asia/Taipei')::date from stock_ticks where (to_timestamp(t * 60) at time zone 'Asia/Taipei')::date < (now() at time zone 'Asia/Taipei')::date loop
    perform stock_day_close(dd);
  end loop;
end $$;

create or replace function public.stock_advance() returns void
language plpgsql security definer set search_path = public as $$
declare st stock_state; now_t bigint := floor(extract(epoch from now()) / 60); m bigint; d record; px numeric; rf numeric; r numeric; z numeric; ev numeric; x numeric;
  cur jsonb; rfj jsonb; day date; good boolean; wkd date; wrf jsonb;
begin
  select * into st from stock_state where id = 1 for update;
  if not found then
    select jsonb_object_agg(sym, base) into cur from stock_defs();
    insert into stock_state(id, t, p, ref, ref_day, wk, wref) values (1, now_t, cur, cur, (now() at time zone 'Asia/Taipei')::date, stock_week(now()), cur) on conflict do nothing;
    insert into stock_ticks(t, p) values (now_t, cur) on conflict do nothing;
    return;
  end if;
  if st.t >= now_t then return; end if;
  m := greatest(st.t + 1, now_t - 1439); cur := st.p; rfj := st.ref; day := st.ref_day; wkd := coalesce(st.wk, stock_week(now())); wrf := coalesce(st.wref, st.ref);
  while m <= now_t loop
    -- 換日（台灣時間 0 點）：用昨天收盤價當今天的漲跌停基準
    if not stock_open(to_timestamp(m * 60)) then m := m + 1; continue; end if;   -- 休市的時候價格不動
    if (to_timestamp(m * 60) at time zone 'Asia/Taipei')::date <> day then perform stock_day_close(day); day := (to_timestamp(m * 60) at time zone 'Asia/Taipei')::date; rfj := cur; end if;   -- 換日：把昨天結算成一根日 K
    if stock_week(to_timestamp(m * 60)) <> wkd then wkd := stock_week(to_timestamp(m * 60)); wrf := cur; end if;   -- 換週：記下這週的起跑價
    for d in select * from stock_defs() loop
      px := (cur->>d.sym)::numeric; rf := (rfj->>d.sym)::numeric;
      z := (random() + random() + random() + random() - 2) * 1.732;          -- 近似常態分布
      r := d.vol * 0.65 * z;                                                  -- 隨機漲跌（24 小時開盤，波動調小）
      x := ln(px / d.base);                                                   -- 離基準價太遠（低於 0.55 倍或高於 1.82 倍）才慢慢拉回，平常不會有「跌深必漲」的穩賺套路
      if abs(x) > 0.6 then r := r - 0.002 * (x - sign(x) * 0.6); end if;
      if random() < 1.0 / 1400 then                                          -- 突發新聞（每檔大約一天一則）
        good := random() < 0.5; ev := 0.02 + random() * 0.045; if not good then ev := -ev; end if;
        r := r + ev;
        insert into stock_news(t, sym, good, k, pct) values (m, d.sym, good, floor(random() * 6)::int, round(ev * 100, 1));
      end if;
      px := px * exp(r);
      px := least(px, floor(rf * 110) / 100); px := greatest(px, ceil(rf * 90) / 100);   -- 漲停、跌停
      px := greatest(round(px, 2), 1.00);
      cur := jsonb_set(cur, array[d.sym], to_jsonb(px));
    end loop;
    insert into stock_ticks(t, p) values (m, cur) on conflict (t) do nothing;
    m := m + 1;
  end loop;
  update stock_state set t = now_t, p = cur, ref = rfj, ref_day = day, wk = wkd, wref = wrf where id = 1;
  delete from stock_acct a where not exists (select 1 from members mm where mm.user_id = a.user_id);
  delete from stock_ticks where t < now_t - 8640;
  delete from stock_news where t < now_t - 8640;
  delete from stock_trades where at < now() - interval '30 days';
end $$;

-- K 線：1m 分K、5m 5分K、1h 時K、1d 日K、1w 週K、1M 月K、1y 年K
create or replace function public.stock_history(p_sym text, p_range text) returns json
language plpgsql security definer set search_path = public as $$
declare r text := case p_range when '3h' then '5m' when '12h' then '1h' when '2d' then '1h' else p_range end; b int; n int;
  t0 bigint := floor(extract(epoch from (((now() at time zone 'Asia/Taipei')::date)::timestamp at time zone 'Asia/Taipei')) / 60);
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not exists (select 1 from stock_defs() where sym = p_sym) then raise exception 'bad_sym'; end if;
  if r in ('1d', '1w', '1M', '1y') then
    return coalesce((select json_agg(json_build_array(g, o, h, l, c) order by g) from (
      select g, (array_agg(o order by d))[1] o, max(h) h, min(l) l, (array_agg(c order by d desc))[1] c from (
        select d, (extract(epoch from date_trunc(case r when '1w' then 'week' when '1M' then 'month' when '1y' then 'year' else 'day' end, d::timestamp)) / 86400)::int g, o, h, l, c from (
          select d, (o->>p_sym)::numeric o, (h->>p_sym)::numeric h, (l->>p_sym)::numeric l, (c->>p_sym)::numeric c from stock_daily where o ? p_sym and d < (now() at time zone 'Asia/Taipei')::date
          union all
          select (now() at time zone 'Asia/Taipei')::date, (array_agg((p->>p_sym)::numeric order by t))[1], max((p->>p_sym)::numeric), min((p->>p_sym)::numeric), (array_agg((p->>p_sym)::numeric order by t desc))[1]
          from stock_ticks where t >= t0 and p ? p_sym having count(*) > 0) y) z
      group by g order by g desc limit 60) x), '[]'::json);
  end if;
  b := case r when '1m' then 1 when '1h' then 60 else 5 end; n := case r when '1m' then 60 when '1h' then 3600 else 300 end;
  return coalesce((select json_agg(json_build_array(g, o, h, l, c) order by g) from (
    select t / b * b as g, (array_agg((p->>p_sym)::numeric order by t))[1] o, max((p->>p_sym)::numeric) h, min((p->>p_sym)::numeric) l, (array_agg((p->>p_sym)::numeric order by t desc))[1] c
    from (select t, p from stock_ticks order by t desc limit n) k group by 1) x), '[]'::json);
end $$;

revoke all on function public.stock_day_close(date) from public, anon, authenticated;
revoke all on function public.stock_advance() from public, anon, authenticated;
revoke all on function public.stock_history(text, text) from public, anon;
grant execute on function public.stock_history(text, text) to authenticated;

select '股市 K 線升級完成' as result;


-- ======================== update_36_stockpro.sql ========================
-- 喵喵小窩 更新 36：貓貓股市「真實看盤」大更新
--   成交量、今日開高低、股價跳動單位（跟台股一樣）、限價單和委託紀錄、五檔、成交明細、
--   自選股、到價提醒、每週財報、每 4 週配息
--   全部由伺服器計算和撮合，手機改程式沒辦法作弊

-- ---------- 資料表 ----------
alter table public.stock_ticks add column if not exists v jsonb;
alter table public.stock_daily add column if not exists v jsonb;
alter table public.stock_state add column if not exists raw jsonb, add column if not exists td jsonb, add column if not exists fund jsonb;
alter table public.stock_acct add column if not exists watch jsonb not null default '[]'::jsonb, add column if not exists alerts jsonb not null default '{}'::jsonb;
alter table public.stock_trades add column if not exists kind text not null default 'm';
create index if not exists stock_trades_sym on public.stock_trades(sym, id desc);
create table if not exists public.stock_orders (id bigserial primary key, user_id uuid not null, sym text not null, side text not null check (side in ('b', 's')),
  price numeric not null, qty int not null check (qty > 0), status text not null default 'o', at timestamptz not null default now(), done_at timestamptz, done_price numeric);
alter table public.stock_orders enable row level security;
create index if not exists stock_orders_open on public.stock_orders(sym, side, price) where status = 'o';
create index if not exists stock_orders_user on public.stock_orders(user_id, id desc);

-- ---------- 公司資料：每分鐘基本成交量、本益比、財報日、除息日 ----------
create or replace function public.stock_meta() returns table(sym text, bv int, pe numeric, eo int, dofs int) language sql immutable as $$
  values ('MEOW', 900, 28::numeric, 0, 0), ('PAW', 1600, 12, 1, 4), ('TOY', 1800, 22, 2, 8), ('CAN', 2600, 15, 3, 12),
         ('FISH', 3200, 10, 4, 16), ('SAND', 4200, 16, 5, 20), ('NAP', 5000, 14, 6, 24), ('NIP', 9000, 35, 0, 2),
         ('CLAW', 1200, 24, 1, 6), ('TREE', 1300, 13, 2, 10), ('COIN', 1900, 11, 3, 14), ('TUNA', 2400, 17, 4, 18),
         ('LASR', 3000, 30, 5, 22), ('YARN', 3800, 12, 6, 26), ('SUN', 6500, 18, 0, 1), ('MILK', 12000, 45, 1, 5)
$$;

-- ---------- 台股的升降單位（tick） ----------
create or replace function public.stock_tk(p numeric) returns numeric language sql immutable as $$
  select case when p < 10 then 0.01 when p < 50 then 0.05 when p < 100 then 0.1 when p < 500 then 0.5 when p < 1000 then 1 else 5 end::numeric
$$;
create or replace function public.stock_rt(p numeric) returns numeric language sql immutable as $$
  select greatest(round(p / stock_tk(p)) * stock_tk(p), 0.01)
$$;
create or replace function public.stock_up(r numeric) returns numeric language sql immutable as $$
  select floor(r * 1.1 / stock_tk(r * 1.1)) * stock_tk(r * 1.1)
$$;
create or replace function public.stock_dn(r numeric) returns numeric language sql immutable as $$
  select greatest(ceil(r * 0.9 / stock_tk(r * 0.9)) * stock_tk(r * 0.9), 0.01)
$$;
-- 掛買單要先保留的錢、掛賣單要先保留的股數
create or replace function public.stock_resv(p_uid uuid) returns numeric language sql stable as $$
  select coalesce(sum(price * qty + greatest(ceil(price * qty * 0.1425) / 100, 0.01)), 0) from stock_orders where user_id = p_uid and status = 'o' and side = 'b'
$$;
create or replace function public.stock_resq(p_uid uuid, p_sym text) returns int language sql stable as $$
  select coalesce(sum(qty), 0)::int from stock_orders where user_id = p_uid and status = 'o' and side = 's' and sym = p_sym
$$;

-- ---------- 搬家：現有價格對齊跳動單位、補上今天的開高低、初始化財報 ----------
update public.stock_state set raw = coalesce(raw, p) where id = 1;
update public.stock_state s set p = (select jsonb_object_agg(k, stock_rt(v::text::numeric)) from jsonb_each(s.p) e(k, v)),
  ref = (select jsonb_object_agg(k, stock_rt(v::text::numeric)) from jsonb_each(s.ref) e(k, v)) where id = 1;
update public.stock_state s set fund = (select jsonb_object_agg(m.sym, jsonb_build_object('e', jsonb_build_array(q, q, q, q), 'd', '[]'::jsonb))
  from (select m.sym, round(d.base / m.pe / 4, 2) q from stock_meta() m join stock_defs() d on d.sym = m.sym) m) where id = 1 and fund is null;
update public.stock_state s set td = coalesce((select jsonb_object_agg(f.sym, jsonb_build_array(
    (select (p->>f.sym)::numeric from stock_ticks where t >= x.t0 order by t limit 1),
    (select max((p->>f.sym)::numeric) from stock_ticks where t >= x.t0), (select min((p->>f.sym)::numeric) from stock_ticks where t >= x.t0), 0))
  from stock_defs() f, (select floor(extract(epoch from (((now() at time zone 'Asia/Taipei')::date)::timestamp at time zone 'Asia/Taipei')) / 60)::bigint t0) x
  where exists (select 1 from stock_ticks where t >= x.t0)), '{}'::jsonb) where id = 1 and td is null;

-- ---------- 一天結束：存成一根日 K（含成交量） ----------
create or replace function public.stock_day_close(p_day date) returns void
language plpgsql security definer set search_path = public as $$
declare a bigint := floor(extract(epoch from (p_day::timestamp at time zone 'Asia/Taipei')) / 60);
begin
  insert into stock_daily(d, o, h, l, c, v)
  select p_day, jsonb_object_agg(sym, o), jsonb_object_agg(sym, h), jsonb_object_agg(sym, l), jsonb_object_agg(sym, c), jsonb_object_agg(sym, v) from (
    select f.sym, (array_agg((k.p->>f.sym)::numeric order by k.t))[1] o, max((k.p->>f.sym)::numeric) h, min((k.p->>f.sym)::numeric) l,
      (array_agg((k.p->>f.sym)::numeric order by k.t desc))[1] c, coalesce(sum((k.v->>f.sym)::numeric), 0) v
    from stock_ticks k, stock_defs() f where k.t >= a and k.t < a + 1440 and k.p ? f.sym group by f.sym) x
  having count(*) > 0
  on conflict (d) do update set o = excluded.o, h = excluded.h, l = excluded.l, c = excluded.c, v = excluded.v;
end $$;

-- ---------- 撮合一張限價單（用 p_price 成交） ----------
create or replace function public.stock_fill(p_id bigint, p_price numeric) returns boolean
language plpgsql security definer set search_path = public as $$
declare o stock_orders; a stock_acct; amt numeric; fee numeric; q int; cost numeric; h jsonb; s0 bigint;
begin
  select * into o from stock_orders where id = p_id and status = 'o' for update;
  if not found then return false; end if;
  select * into a from stock_acct where user_id = o.user_id for update;
  if not found then update stock_orders set status = 'x', done_at = now() where id = o.id; return false; end if;
  amt := round(p_price * o.qty, 2);
  q := coalesce((a.hold->o.sym->>'q')::int, 0); cost := coalesce((a.hold->o.sym->>'c')::numeric, 0);
  s0 := coalesce((a.hold->o.sym->>'s')::bigint, extract(epoch from now())::bigint);
  if q * p_price < 500 then s0 := extract(epoch from now())::bigint; end if;
  if o.side = 'b' then
    fee := greatest(ceil(amt * 0.1425) / 100, 0.01);
    if amt + fee > a.cash then update stock_orders set status = 'x', done_at = now() where id = o.id; return false; end if;
    a.cash := round(a.cash - amt - fee, 2);
    h := jsonb_build_object('q', q + o.qty, 'c', round(cost + amt + fee, 2), 's', s0);
  else
    if o.qty > q then update stock_orders set status = 'x', done_at = now() where id = o.id; return false; end if;
    fee := greatest(ceil(amt * 0.1425) / 100, 0.01) + ceil(amt * 0.3) / 100;
    a.cash := round(a.cash + amt - fee, 2);
    if amt - fee > cost * o.qty / q and not a.badges ? 'profit' then a.badges := a.badges || jsonb_build_object('profit', extract(epoch from now())::bigint); end if;
    h := case when q - o.qty = 0 then null else jsonb_build_object('q', q - o.qty, 'c', round(cost * (q - o.qty) / q, 2), 's', s0) end;
  end if;
  a.hold := case when h is null then a.hold - o.sym else jsonb_set(a.hold, array[o.sym], h) end;
  update stock_acct set cash = a.cash, hold = a.hold, badges = a.badges, trades = trades + 1 where user_id = o.user_id;
  insert into stock_trades(user_id, sym, qty, price, fee, kind) values (o.user_id, o.sym, case when o.side = 'b' then o.qty else -o.qty end, p_price, fee, 'l');
  update stock_orders set status = 'd', done_at = now(), done_price = p_price where id = o.id;
  delete from stock_trades where user_id = o.user_id and id < (select min(id) from (select id from stock_trades where user_id = o.user_id order by id desc limit 60) x);
  return true;
end $$;

-- ---------- 每分鐘產生行情（加上成交量、跳動單位、財報、配息、限價單撮合） ----------
create or replace function public.stock_advance() returns void
language plpgsql security definer set search_path = public as $$
declare st stock_state; now_t bigint := floor(extract(epoch from now()) / 60); m bigint; d record; mt record; od record;
  px numeric; rf numeric; r numeric; z numeric; ev numeric; x numeric; up numeric; dn numeric; pd numeric; vq numeric; hit boolean;
  rw jsonb; pr jsonb; vv jsonb; tj jsonb; fd jsonb; rfj jsonb; day date; good boolean; wkd date; wrf jsonb; di int;
  e jsonb; e0 numeric; e1 numeric; sur numeric; dv numeric;
begin
  select * into st from stock_state where id = 1 for update;
  if not found then
    select jsonb_object_agg(sym, stock_rt(base)) into pr from stock_defs();
    insert into stock_state(id, t, p, ref, ref_day, wk, wref, raw, td) values (1, now_t, pr, pr, (now() at time zone 'Asia/Taipei')::date, stock_week(now()), pr, pr, '{}'::jsonb) on conflict do nothing;
    insert into stock_ticks(t, p, v) values (now_t, pr, '{}'::jsonb) on conflict do nothing;
    return;
  end if;
  if st.t >= now_t then return; end if;
  if st.fund is null then
    select jsonb_object_agg(m.sym, jsonb_build_object('e', jsonb_build_array(q, q, q, q), 'd', '[]'::jsonb)) into st.fund
    from (select mm.sym, round(dd.base / mm.pe / 4, 2) q from stock_meta() mm join stock_defs() dd on dd.sym = mm.sym) m;
  end if;
  m := greatest(st.t + 1, now_t - 1439); pr := st.p; rw := coalesce(st.raw, st.p); rfj := st.ref; day := st.ref_day; tj := coalesce(st.td, '{}'::jsonb); fd := st.fund;
  wkd := coalesce(st.wk, stock_week(now())); wrf := coalesce(st.wref, st.ref);
  while m <= now_t loop
    if not stock_open(to_timestamp(m * 60)) then m := m + 1; continue; end if;
    if (to_timestamp(m * 60) at time zone 'Asia/Taipei')::date <> day then
      perform stock_day_close(day);
      update stock_orders set status = 'x', done_at = now() where status = 'o';          -- 委託都是當日有效，換日就失效
      day := (to_timestamp(m * 60) at time zone 'Asia/Taipei')::date; rfj := pr; tj := '{}'::jsonb;
      di := day - date '2026-01-05';
      for mt in select * from stock_meta() loop
        if (di + mt.eo) % 7 = 0 then                                                     -- 財報公布：這一季的每股盈餘
          e := fd->mt.sym->'e'; e0 := (e->>3)::numeric;
          e1 := round(greatest(e0 * exp((0.015 + (random() + random() + random() - 1.5) * 0.22)::numeric), 0.01), 2);
          sur := case when e0 > 0 then e1 / e0 - 1 else 0 end;
          fd := jsonb_set(fd, array[mt.sym, 'e'], jsonb_build_array(e->1, e->2, e->3, e1));
          rw := jsonb_set(rw, array[mt.sym], to_jsonb(round((rw->>mt.sym)::numeric * exp(greatest(least(sur * 0.4, 0.06), -0.06)), 4)));
          insert into stock_news(t, sym, good, k, pct) values (m, mt.sym, sur >= 0, 11, round(sur * 100, 1));
        end if;
        if (di + mt.dofs) % 28 = 0 then                                                  -- 除息：發現金股利，股價扣掉股利
          e := fd->mt.sym->'e';
          dv := round(greatest((e->>0)::numeric + (e->>1)::numeric + (e->>2)::numeric + (e->>3)::numeric, 0) * 0.6 / 4, 2);
          if dv > 0 and dv < (rfj->>mt.sym)::numeric * 0.2 then
            rw := jsonb_set(rw, array[mt.sym], to_jsonb(round(greatest((rw->>mt.sym)::numeric - dv, 0.5), 4)));
            rfj := jsonb_set(rfj, array[mt.sym], to_jsonb(stock_rt(greatest((rfj->>mt.sym)::numeric - dv, 0.5))));
            insert into stock_trades(user_id, sym, qty, price, fee, kind)
              select user_id, mt.sym, 0, dv, -round((hold->mt.sym->>'q')::numeric * dv, 2), 'd' from stock_acct where hold ? mt.sym;
            update stock_acct set cash = round(cash + (hold->mt.sym->>'q')::numeric * dv, 2) where hold ? mt.sym;
            fd := jsonb_set(fd, array[mt.sym, 'd'], coalesce(fd->mt.sym->'d', '[]'::jsonb) || to_jsonb(dv));
            if jsonb_array_length(fd->mt.sym->'d') > 4 then fd := jsonb_set(fd, array[mt.sym, 'd'], (fd->mt.sym->'d') - 0); end if;
            insert into stock_news(t, sym, good, k, pct) values (m, mt.sym, true, 10, dv);
          end if;
        end if;
      end loop;
    end if;
    if stock_week(to_timestamp(m * 60)) <> wkd then wkd := stock_week(to_timestamp(m * 60)); wrf := pr; end if;
    vv := '{}'::jsonb;
    for d in select f.sym, f.base, f.vol, mm.bv from stock_defs() f join stock_meta() mm on mm.sym = f.sym loop
      px := coalesce((rw->>d.sym)::numeric, d.base); rf := coalesce((rfj->>d.sym)::numeric, stock_rt(px));
      z := (random() + random() + random() + random() - 2) * 1.732;
      r := d.vol * 0.65 * z;
      x := ln(px / d.base);
      if abs(x) > 0.6 then r := r - 0.002 * (x - sign(x) * 0.6); end if;
      hit := random() < 1.0 / 1400;
      if hit then
        good := random() < 0.5; ev := 0.02 + random() * 0.045; if not good then ev := -ev; end if;
        r := r + ev;
        insert into stock_news(t, sym, good, k, pct) values (m, d.sym, good, floor(random() * 6)::int, round(ev * 100, 1));
      end if;
      up := stock_up(rf); dn := stock_dn(rf);
      px := least(greatest(px * exp(r), dn), up);
      rw := jsonb_set(rw, array[d.sym], to_jsonb(round(px, 4)));
      pd := least(greatest(stock_rt(px), dn), up);
      pr := jsonb_set(pr, array[d.sym], to_jsonb(pd));
      vq := floor(d.bv * (0.4 + random() * 1.2) * (1 + 60 * abs(r)) * (case when hit then 4 else 1 end));
      vv := vv || jsonb_build_object(d.sym, vq);
      tj := jsonb_set(tj, array[d.sym], case when tj ? d.sym then jsonb_build_array(tj->d.sym->0, greatest((tj->d.sym->>1)::numeric, pd), least((tj->d.sym->>2)::numeric, pd), (tj->d.sym->>3)::numeric + vq)
                                            else jsonb_build_array(pd, pd, pd, vq) end);
    end loop;
    insert into stock_ticks(t, p, v) values (m, pr, vv) on conflict (t) do nothing;
    for od in select id, sym from stock_orders where status = 'o' and ((side = 'b' and price >= (pr->>sym)::numeric) or (side = 's' and price <= (pr->>sym)::numeric)) order by id loop
      perform stock_fill(od.id, (pr->>od.sym)::numeric);
    end loop;
    m := m + 1;
  end loop;
  update stock_state set t = now_t, p = pr, raw = rw, ref = rfj, ref_day = day, wk = wkd, wref = wrf, td = tj, fund = fd where id = 1;
  delete from stock_acct a where not exists (select 1 from members mm where mm.user_id = a.user_id);
  delete from stock_orders o where status <> 'o' and done_at < now() - interval '7 days';
  delete from stock_ticks where t < now_t - 8640;
  delete from stock_news where t < now_t - 8640;
  delete from stock_trades where at < now() - interval '30 days';
end $$;

-- ---------- 徽章檢查（漲停價改用跳動單位算） ----------
create or replace function public.stock_check(p_extra text[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a stock_acct; st stock_state; nowe bigint := extract(epoch from now())::bigint; td date := stock_tday(now()); wk0 date := stock_week(now());
  v numeric; nb jsonb := '[]'::jsonb; b text; ids text[] := coalesce(p_extra, '{}'); k text; hv jsonb; lv int; sto jsonb; nh int := 0; ns int; age bigint; cid uuid;
begin
  select * into a from stock_acct where user_id = auth.uid() for update;
  if not found then return nb; end if;
  select * into st from stock_state where id = 1;
  if a.dy is distinct from td then
    if a.dy is not null and a.dy_base is not null then a.ydy := a.dy; a.ybase := a.dy_base; a.ydiff := stock_assets(a.cash, a.hold, st.p || st.ref) - a.dy_base; end if;   -- 記下昨天的成績給日報用
    a.dy := td; a.dy_base := stock_assets(a.cash, a.hold, st.p || st.ref);
  end if;
  if a.wk is distinct from wk0 then a.wk := wk0; a.wk_base := stock_assets(a.cash, a.hold, st.p || coalesce(case when st.wk = wk0 then st.wref end, st.ref)); end if;
  v := stock_assets(a.cash, a.hold, st.p);
  sto := a.stories;
  for k, hv in select * from jsonb_each(a.hold) loop
    if (hv->>'q')::numeric * (st.p->>k)::numeric < 500 then continue; end if;   -- 市值不到 500 的持股不算（不能用 1 股刷徽章和故事）
    nh := nh + 1; age := nowe - coalesce((hv->>'s')::bigint, nowe);
    lv := case when age >= 259200 then 2 when age >= 86400 then 1 else 0 end;                 -- 抱 1 天解鎖上篇、3 天解鎖下篇
    if lv > coalesce((sto->>k)::int, 0) then sto := jsonb_set(sto, array[k], to_jsonb(lv)); end if;
    if age >= 259200 then ids := array_append(ids, 'hold3'); end if;
    if (st.p->>k)::numeric >= stock_up((st.ref->>k)::numeric) then ids := array_append(ids, 'limitup'); end if;
  end loop;
  select coalesce(sum(value::int), 0) into ns from jsonb_each_text(sto);
  if a.trades >= 1 then ids := array_append(ids, 'first'); end if;
  if a.trades >= 50 then ids := array_append(ids, 't50'); end if;
  if nh >= 5 then ids := array_append(ids, 'div5'); end if;
  if nh >= 10 then ids := array_append(ids, 'div10'); end if;
  if v >= 12000 then ids := array_append(ids, 'a12k'); end if;
  if v >= 20000 then ids := array_append(ids, 'a20k'); end if;
  if v >= 50000 then ids := array_append(ids, 'a50k'); end if;
  if a.bail > 0 and v >= 10000 then ids := array_append(ids, 'comeback'); end if;
  if a.trades >= 1 and a.wk_base > 0 and v / a.wk_base >= 1.10 then ids := array_append(ids, 'w10'); end if;
  if ns >= 1 then ids := array_append(ids, 'story1'); end if;
  if ns >= 8 then ids := array_append(ids, 'story8'); end if;
  select couple_id into cid from members where user_id = auth.uid();
  if (select count(*) from members m join stock_acct o on o.user_id = m.user_id where m.couple_id = cid and o.trades > 0) >= 2 then ids := array_append(ids, 'duo'); end if;
  foreach b in array ids loop
    if b = any(array['first','profit','hold3','div5','div10','a12k','a20k','a50k','limitup','comeback','t50','w10','duo','story1','story8']) and not a.badges ? b then
      a.badges := a.badges || jsonb_build_object(b, nowe); nb := nb || to_jsonb(b);
    end if;
  end loop;
  update stock_acct set badges = a.badges, stories = sto, wk = a.wk, wk_base = a.wk_base, dy = a.dy, dy_base = a.dy_base, ydy = a.ydy, ybase = a.ybase, ydiff = a.ydiff where user_id = auth.uid();
  return nb;
end $$;

-- ---------- 市價單（馬上用現價成交） ----------
create or replace function public.stock_trade(p_sym text, p_qty int) returns json
language plpgsql security definer set search_path = public as $$
declare a stock_acct; px numeric; amt numeric; fee numeric; q int; cost numeric; h jsonb; ex text[] := '{}'; nb jsonb; s0 bigint;
begin
  if p_qty is null or p_qty = 0 or abs(p_qty) > 100000 then raise exception 'bad_qty'; end if;
  if not exists (select 1 from stock_defs() where sym = p_sym) then raise exception 'bad_sym'; end if;
  perform stock_advance();
  if not stock_open(now()) then return json_build_object('ok', false, 'reason', 'closed', 'next', stock_next(now())); end if;
  a := stock_me();
  perform stock_check(null);   -- 先結算今天、這週的起跑資產
  if a.last_at is not null and a.last_at > clock_timestamp() - interval '1.5 seconds' then return json_build_object('ok', false, 'reason', 'too_fast'); end if;
  select (p->>p_sym)::numeric into px from stock_state where id = 1;
  amt := round(px * abs(p_qty), 2);
  q := coalesce((a.hold->p_sym->>'q')::int, 0); cost := coalesce((a.hold->p_sym->>'c')::numeric, 0); s0 := coalesce((a.hold->p_sym->>'s')::bigint, extract(epoch from now())::bigint);
  if q * px < 500 then s0 := extract(epoch from now())::bigint; end if;   -- 原本持股不到 500，「抱多久」從現在重新算   -- c：這檔的總成本（含手續費）
  if p_qty > 0 then
    fee := greatest(ceil(amt * 0.1425) / 100, 0.01);                       -- 手續費 0.1425%
    if amt + fee > a.cash - stock_resv(auth.uid()) then return json_build_object('ok', false, 'reason', 'cash'); end if;   -- 掛單保留的錢不能動
    a.cash := round(a.cash - amt - fee, 2);
    h := jsonb_build_object('q', q + p_qty, 'c', round(cost + amt + fee, 2), 's', s0);
  else
    if -p_qty > q - stock_resq(auth.uid(), p_sym) then return json_build_object('ok', false, 'reason', 'shares'); end if;   -- 掛賣中的股票不能再賣
    fee := greatest(ceil(amt * 0.1425) / 100, 0.01) + ceil(amt * 0.3) / 100;   -- 手續費 0.1425%＋證交稅 0.3%
    a.cash := round(a.cash + amt - fee, 2);
    if amt - fee > cost * (-p_qty) / q then ex := array['profit']; end if;
    h := case when q + p_qty = 0 then null else jsonb_build_object('q', q + p_qty, 'c', round(cost * (q + p_qty) / q, 2), 's', s0) end;
  end if;
  a.hold := case when h is null then a.hold - p_sym else jsonb_set(a.hold, array[p_sym], h) end;
  update stock_acct set cash = a.cash, hold = a.hold, last_at = clock_timestamp(), trades = trades + 1 where user_id = auth.uid();
  insert into stock_trades(user_id, sym, qty, price, fee, kind) values (auth.uid(), p_sym, p_qty, px, fee, 'm');
  update stock_ticks set v = coalesce(v, '{}'::jsonb) || jsonb_build_object(p_sym, coalesce((v->>p_sym)::numeric, 0) + abs(p_qty)) where t = (select t from stock_state where id = 1);
  update stock_state set td = jsonb_set(td, array[p_sym, '3'], to_jsonb((td->p_sym->>3)::numeric + abs(p_qty))) where id = 1 and td ? p_sym;
  delete from stock_trades where user_id = auth.uid() and id < (select min(id) from (select id from stock_trades where user_id = auth.uid() order by id desc limit 60) x);
  nb := stock_check(ex);
  return json_build_object('ok', true, 'price', px, 'fee', fee, 'qty', p_qty, 'cash', a.cash, 'hold', a.hold, 'new_badges', nb);
end $$;

-- ---------- 限價單：到價才成交，當日有效 ----------
create or replace function public.stock_order(p_sym text, p_side text, p_price numeric, p_qty int) returns json
language plpgsql security definer set search_path = public as $$
declare a stock_acct; st stock_state; cp numeric; rf numeric; lp numeric; q int; oid bigint; filled boolean := false; nb jsonb;
begin
  if p_qty is null or p_qty <= 0 or p_qty > 100000 then raise exception 'bad_qty'; end if;
  if p_side not in ('b', 's') then raise exception 'bad_side'; end if;
  if p_price is null or p_price <= 0 or p_price > 1000000 then raise exception 'bad_price'; end if;
  if not exists (select 1 from stock_defs() where sym = p_sym) then raise exception 'bad_sym'; end if;
  perform stock_advance();
  if not stock_open(now()) then return json_build_object('ok', false, 'reason', 'closed'); end if;
  a := stock_me();
  perform stock_check(null);
  if a.last_at is not null and a.last_at > clock_timestamp() - interval '1 second' then return json_build_object('ok', false, 'reason', 'too_fast'); end if;
  select * into st from stock_state where id = 1;
  cp := (st.p->>p_sym)::numeric; rf := (st.ref->>p_sym)::numeric; lp := stock_rt(p_price);
  if lp > stock_up(rf) or lp < stock_dn(rf) then return json_build_object('ok', false, 'reason', 'limit'); end if;      -- 不能掛超過漲停、跌停的價格
  if (select count(*) from stock_orders where user_id = auth.uid() and status = 'o') >= 10 then return json_build_object('ok', false, 'reason', 'max'); end if;
  if p_side = 'b' then
    if lp * p_qty + greatest(ceil(lp * p_qty * 0.1425) / 100, 0.01) > a.cash - stock_resv(auth.uid()) then return json_build_object('ok', false, 'reason', 'cash'); end if;
  else
    q := coalesce((a.hold->p_sym->>'q')::int, 0);
    if p_qty > q - stock_resq(auth.uid(), p_sym) then return json_build_object('ok', false, 'reason', 'shares'); end if;
  end if;
  insert into stock_orders(user_id, sym, side, price, qty) values (auth.uid(), p_sym, p_side, lp, p_qty) returning id into oid;
  update stock_acct set last_at = clock_timestamp() where user_id = auth.uid();
  if (p_side = 'b' and lp >= cp) or (p_side = 's' and lp <= cp) then filled := stock_fill(oid, cp); end if;                 -- 價格已經到了就馬上成交
  nb := stock_check(null);
  select * into a from stock_acct where user_id = auth.uid();
  return json_build_object('ok', true, 'id', oid, 'filled', filled, 'price', case when filled then cp else lp end, 'limit', lp,
    'fee', case when filled then (select fee from stock_trades where user_id = auth.uid() order by id desc limit 1) end, 'cash', a.cash, 'hold', a.hold, 'new_badges', nb);
end $$;

create or replace function public.stock_cancel(p_id bigint) returns json
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  update stock_orders set status = 'c', done_at = now() where id = p_id and user_id = auth.uid() and status = 'o';
  get diagnostics n = row_count;
  return json_build_object('ok', n > 0);
end $$;

-- ---------- 自選股、到價提醒 ----------
create or replace function public.stock_watch(p_sym text) returns json
language plpgsql security definer set search_path = public as $$
declare a stock_acct; w jsonb;
begin
  if not exists (select 1 from stock_defs() where sym = p_sym) then raise exception 'bad_sym'; end if;
  a := stock_me();
  w := case when a.watch ? p_sym then a.watch - p_sym else a.watch || to_jsonb(p_sym) end;
  update stock_acct set watch = w where user_id = auth.uid();
  return json_build_object('ok', true, 'on', w ? p_sym, 'watch', w);
end $$;

create or replace function public.stock_alert(p_sym text, p_price numeric) returns json
language plpgsql security definer set search_path = public as $$
declare a stock_acct; cp numeric; al jsonb;
begin
  if not exists (select 1 from stock_defs() where sym = p_sym) then raise exception 'bad_sym'; end if;
  perform stock_advance();
  a := stock_me();
  select (p->>p_sym)::numeric into cp from stock_state where id = 1;
  if p_price is null or p_price <= 0 then al := a.alerts - p_sym;
  else
    if p_price > 1000000 or stock_rt(p_price) = cp then return json_build_object('ok', false, 'reason', 'same'); end if;
    al := a.alerts || jsonb_build_object(p_sym, jsonb_build_object('p', stock_rt(p_price), 'd', case when p_price > cp then 'u' else 'd' end, 'at', (select t from stock_state where id = 1) + 1));
  end if;
  update stock_acct set alerts = al where user_id = auth.uid();
  return json_build_object('ok', true, 'alerts', al);
end $$;

-- ---------- 五檔裡玩家的掛單、每分鐘成交明細、玩家最近成交 ----------
create or replace function public.stock_quote(p_sym text) returns json
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not exists (select 1 from stock_defs() where sym = p_sym) then raise exception 'bad_sym'; end if;
  return json_build_object(
    'book', coalesce((select json_agg(json_build_array(side, price, q)) from (select side, price, sum(qty) q from stock_orders where status = 'o' and sym = p_sym group by 1, 2) x), '[]'::json),
    'ticks', coalesce((select json_agg(json_build_array(t, (p->>p_sym)::numeric, coalesce((v->>p_sym)::numeric, 0)) order by t desc) from (select t, p, v from stock_ticks order by t desc limit 41) k), '[]'::json),
    'fills', coalesce((select json_agg(json_build_array(extract(epoch from at)::bigint, price, qty) order by id desc) from (select * from stock_trades where sym = p_sym and kind in ('m', 'l') order by id desc limit 20) x), '[]'::json));
end $$;

-- ---------- K 線（含成交量）：tl 今日走勢、1m、5m、1h、1d、1w、1M、1y ----------
create or replace function public.stock_history(p_sym text, p_range text) returns json
language plpgsql security definer set search_path = public as $$
declare r text := case p_range when '3h' then '5m' when '12h' then '1h' when '2d' then '1h' else p_range end; b int; n int;
  t0 bigint := floor(extract(epoch from (((now() at time zone 'Asia/Taipei')::date)::timestamp at time zone 'Asia/Taipei')) / 60);
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not exists (select 1 from stock_defs() where sym = p_sym) then raise exception 'bad_sym'; end if;
  if r in ('1d', '1w', '1M', '1y') then
    return coalesce((select json_agg(json_build_array(g, o, h, l, c, v) order by g) from (
      select g, (array_agg(o order by d))[1] o, max(h) h, min(l) l, (array_agg(c order by d desc))[1] c, sum(v) v from (
        select d, (extract(epoch from date_trunc(case r when '1w' then 'week' when '1M' then 'month' when '1y' then 'year' else 'day' end, d::timestamp)) / 86400)::int g, o, h, l, c, v from (
          select d, (o->>p_sym)::numeric o, (h->>p_sym)::numeric h, (l->>p_sym)::numeric l, (c->>p_sym)::numeric c, coalesce((v->>p_sym)::numeric, 0) v from stock_daily where o ? p_sym and d < (now() at time zone 'Asia/Taipei')::date
          union all
          select (now() at time zone 'Asia/Taipei')::date, (array_agg((p->>p_sym)::numeric order by t))[1], max((p->>p_sym)::numeric), min((p->>p_sym)::numeric), (array_agg((p->>p_sym)::numeric order by t desc))[1], coalesce(sum((v->>p_sym)::numeric), 0)
          from stock_ticks where t >= t0 and p ? p_sym having count(*) > 0) y) z
      group by g order by g desc limit 120) x), '[]'::json);
  end if;
  if r = 'tl' then
    return coalesce((select json_agg(json_build_array(g, o, h, l, c, v) order by g) from (
      select t / 3 * 3 as g, (array_agg((p->>p_sym)::numeric order by t))[1] o, max((p->>p_sym)::numeric) h, min((p->>p_sym)::numeric) l, (array_agg((p->>p_sym)::numeric order by t desc))[1] c, coalesce(sum((v->>p_sym)::numeric), 0) v
      from stock_ticks where t >= t0 and p ? p_sym group by 1) x), '[]'::json);
  end if;
  b := case r when '1m' then 1 when '1h' then 60 else 5 end; n := case r when '1m' then 121 when '1h' then 7200 else 600 end;
  return coalesce((select json_agg(json_build_array(g, o, h, l, c, v) order by g) from (
    select t / b * b as g, (array_agg((p->>p_sym)::numeric order by t))[1] o, max((p->>p_sym)::numeric) h, min((p->>p_sym)::numeric) l, (array_agg((p->>p_sym)::numeric order by t desc))[1] c, coalesce(sum((v->>p_sym)::numeric), 0) v
    from (select t, p, v from stock_ticks order by t desc limit n) k where p ? p_sym group by 1) x), '[]'::json);
end $$;

-- ---------- 我的狀態（多了今日數據、基本面、委託、自選、提醒） ----------
create or replace function public.stock_status() returns json
language plpgsql security definer set search_path = public as $$
declare a stock_acct; st stock_state; mine numeric; cid uuid; res json; nb jsonb; mysolo boolean; okat timestamptz; hits jsonb := '[]'::jsonb; al jsonb; k text; hv jsonb; wk0 date := stock_week(now()); mypct numeric;
begin
  perform stock_advance();
  a := stock_me();
  nb := stock_check(null);
  select * into a from stock_acct where user_id = auth.uid();
  select * into st from stock_state where id = 1;
  mine := stock_assets(a.cash, a.hold, st.p);
  mypct := case when a.wk_base > 0 then mine / a.wk_base - 1 else 0 end;
  select couple_id into cid from members where user_id = auth.uid();
  mysolo := stock_solo(cid);
  okat := coalesce(a.rank_ok_at, now());
  al := a.alerts;
  for k, hv in select * from jsonb_each(a.alerts) loop
    if exists (select 1 from stock_ticks where t >= (hv->>'at')::bigint and ((hv->>'d' = 'u' and (p->>k)::numeric >= (hv->>'p')::numeric) or (hv->>'d' = 'd' and (p->>k)::numeric <= (hv->>'p')::numeric))) then
      hits := hits || jsonb_build_object('sym', k, 'p', hv->'p', 'd', hv->'d'); al := al - k;
    end if;
  end loop;
  if al is distinct from a.alerts then update stock_acct set alerts = al where user_id = auth.uid(); end if;
  with v as (select o.user_id, coalesce(o.rank_ok_at, now()) <= now() ok, stock_assets(o.cash, o.hold, st.p) val, case when o.wk = wk0 and o.wk_base > 0 then stock_assets(o.cash, o.hold, st.p) / o.wk_base - 1 end pct from stock_acct o where o.trades > 0 and (coalesce(o.rank_ok_at, now()) <= now() or o.user_id = auth.uid())),
       n as (select x.* from (select m.couple_id, sum(v.val - 10000) profit, sum(v.val) total, stock_solo(m.couple_id) solo, bool_and(v.ok) ok from v join members m on m.user_id = v.user_id where v.ok or m.couple_id = cid group by 1) x where x.solo = mysolo)
  select json_build_object(
    't', st.t, 'px', st.p, 'ref', st.ref,
    'open', stock_open(now()), 'next', stock_next(now()),
    'spark', (select json_agg(x.p order by x.t) from (select t, p, row_number() over (order by t desc) rn from stock_ticks order by t desc limit 60) x where x.rn % 2 = 1),
    'cash', a.cash, 'hold', a.hold, 'assets', mine, 'bail', a.bail, 'can_bail', (mine < 1000 and a.bail_day is distinct from (now() at time zone 'Asia/Taipei')::date),
    'news', coalesce((select json_agg(json_build_object('t', n.t, 'sym', n.sym, 'good', n.good, 'k', n.k, 'pct', n.pct) order by n.id desc) from (select * from stock_news order by id desc limit 20) n), '[]'::json),
    'trades', coalesce((select json_agg(json_build_object('at', extract(epoch from x.at)::bigint, 'sym', x.sym, 'qty', x.qty, 'price', x.price, 'fee', x.fee, 'kind', x.kind) order by x.id desc) from (select * from stock_trades where user_id = auth.uid() order by id desc limit 30) x), '[]'::json),
    'rank', (select count(*) + 1 from v where ok and v.val > mine),
    'players', (select count(*) from v where ok),
    'top', coalesce((select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat, 'assets', x.val, 'me', x.user_id = auth.uid()) order by x.val desc)
      from (select * from v where ok order by val desc limit 10) x join members m on m.user_id = x.user_id), '[]'::json),
    'nest', coalesce((select json_agg(json_build_object('uid', m.user_id, 'assets', stock_assets(o.cash, o.hold, st.p))) from members m join stock_acct o on o.user_id = m.user_id where m.couple_id = cid), '[]'::json),
    'badges', a.badges, 'new_badges', nb, 'stories', a.stories, 'now', extract(epoch from now())::bigint,
    'dy_base', a.dy_base, 'wk_base', a.wk_base, 'wpct', round(mypct * 100, 2),
    'wrank', (select count(*) + 1 from v where ok and v.pct > mypct), 'wplayers', (select count(*) from v where ok and v.pct is not null),
    'wtop', coalesce((select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat, 'pct', round(x.pct * 100, 2), 'me', x.user_id = auth.uid()) order by x.pct desc)
      from (select * from v where ok and pct is not null order by pct desc limit 10) x join members m on m.user_id = x.user_id), '[]'::json),
    'ydy', a.ydy, 'ybase', a.ybase, 'ydiff', round(a.ydiff, 2),
    'yref', (select p from stock_ticks where t < floor(extract(epoch from (date_trunc('day', now() at time zone 'Asia/Taipei') - interval '1 day') at time zone 'Asia/Taipei') / 60) order by t desc limit 1),
    'td', st.td, 'fund', st.fund, 'watch', a.watch, 'alerts', al, 'hits', hits, 'resv', stock_resv(auth.uid()), 'pro', true,
    'orders', coalesce((select json_agg(json_build_object('id', x.id, 'sym', x.sym, 'side', x.side, 'price', x.price, 'qty', x.qty, 'status', x.status, 'at', extract(epoch from x.at)::bigint, 'done_price', x.done_price) order by (x.status = 'o') desc, x.id desc)
      from (select * from stock_orders where user_id = auth.uid() order by (status = 'o') desc, id desc limit 30) x), '[]'::json),
    'nsolo', mysolo, 'rank_ok', okat <= now(), 'rank_ok_at', extract(epoch from okat)::bigint, 'nprofit', (select round(profit, 2) from n where couple_id = cid), 'ntotal', (select round(total, 2) from n where couple_id = cid),
    'nrank', (select count(*) + 1 from n where ok and couple_id <> cid and profit > coalesce((select profit from n where couple_id = cid), -1e12)), 'nests', (select count(*) from n where ok or couple_id = cid),
    'ntop', coalesce((select json_agg(json_build_object('profit', round(x.profit, 2), 'total', round(x.total, 2), 'me', x.couple_id = cid,
        'who', (select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat) order by m.user_id) from members m where m.couple_id = x.couple_id)) order by x.profit desc)
      from (select * from n where ok order by profit desc limit 10) x), '[]'::json)
  ) into res;
  return res;
end $$;

-- ---------- 破產重來（順便取消掛單） ----------
create or replace function public.stock_reset() returns json
language plpgsql security definer set search_path = public as $$
declare a stock_acct;
begin
  perform stock_advance();
  a := stock_me();
  if a.reset_at is not null and a.reset_at > now() - interval '3 days' then
    return json_build_object('ok', false, 'reason', 'cooldown', 'until', extract(epoch from a.reset_at + interval '3 days')::bigint);
  end if;
  update stock_acct set cash = 10000, hold = '{}'::jsonb, bail = 0, last_at = clock_timestamp(), reset_at = now(),
    rank_ok_at = now() + interval '3 days', dy = stock_tday(now()), dy_base = 10000, wk = stock_week(now()), wk_base = 10000, ydy = null, ybase = null, ydiff = null
  where user_id = auth.uid();
  delete from stock_trades where user_id = auth.uid();
  update stock_orders set status = 'c', done_at = now() where user_id = auth.uid() and status = 'o';
  return json_build_object('ok', true);
end $$;

revoke all on function public.stock_meta() from public, anon, authenticated;
revoke all on function public.stock_tk(numeric) from public, anon, authenticated;
revoke all on function public.stock_rt(numeric) from public, anon, authenticated;
revoke all on function public.stock_up(numeric) from public, anon, authenticated;
revoke all on function public.stock_dn(numeric) from public, anon, authenticated;
revoke all on function public.stock_resv(uuid) from public, anon, authenticated;
revoke all on function public.stock_resq(uuid, text) from public, anon, authenticated;
revoke all on function public.stock_day_close(date) from public, anon, authenticated;
revoke all on function public.stock_fill(bigint, numeric) from public, anon, authenticated;
revoke all on function public.stock_advance() from public, anon, authenticated;
revoke all on function public.stock_check(text[]) from public, anon, authenticated;
revoke all on function public.stock_status() from public, anon;
revoke all on function public.stock_trade(text, int) from public, anon;
revoke all on function public.stock_order(text, text, numeric, int) from public, anon;
revoke all on function public.stock_cancel(bigint) from public, anon;
revoke all on function public.stock_watch(text) from public, anon;
revoke all on function public.stock_alert(text, numeric) from public, anon;
revoke all on function public.stock_quote(text) from public, anon;
revoke all on function public.stock_history(text, text) from public, anon;
revoke all on function public.stock_reset() from public, anon;
grant execute on function public.stock_status() to authenticated;
grant execute on function public.stock_trade(text, int) to authenticated;
grant execute on function public.stock_order(text, text, numeric, int) to authenticated;
grant execute on function public.stock_cancel(bigint) to authenticated;
grant execute on function public.stock_watch(text) to authenticated;
grant execute on function public.stock_alert(text, numeric) to authenticated;
grant execute on function public.stock_quote(text) to authenticated;
grant execute on function public.stock_history(text, text) to authenticated;
grant execute on function public.stock_reset() to authenticated;

select '股市真實看盤大更新完成' as result;


-- ======================== update_37_petdeco2.sql ========================
-- 喵喵小窩 更新 37：養貓房間新增 26 個家具（一般、會動、可以互動），伺服器價目表跟著更新

create or replace function public.pet_price(p_id text) returns int language sql immutable as $$
  select price from (values ('cushion_pink',30),('cushion_blue',30),('cushion_mint',30),('cushion_yellow',30),('cushion_purple',30),('cushion_orange',30),('bed_pink',60),('bed_blue',60),('bed_mint',60),('bed_yellow',60),('bed_purple',60),('bed_gray',60),('yarn_pink',20),('yarn_blue',20),('yarn_mint',20),('yarn_yellow',20),('yarn_purple',20),('yarn_red',20),('tunnel_pink',90),('tunnel_blue',90),('tunnel_mint',90),('tunnel_yellow',90),('tunnel_purple',90),('sofa_pink',180),('sofa_blue',180),('sofa_mint',180),('sofa_yellow',180),('sofa_purple',180),('bigbed_pink',260),('bigbed_blue',260),('bigbed_mint',260),('bigbed_purple',260),('lamp_pink',80),('lamp_yellow',80),('lamp_mint',80),('lamp_purple',80),('table_brown',70),('table_white',70),('table_pink',70),('shelf_brown',150),('shelf_white',150),('tv_pink',160),('tv_mint',160),('tv_gray',160),('fridge_pink',200),('fridge_mint',200),('fridge_blue',200),('piano_black',320),('piano_white',320),('radio_red',70),('radio_mint',70),('radio_yellow',70),('balloon_pink',25),('balloon_blue',25),('balloon_mint',25),('balloon_yellow',25),('balloon_purple',25),('balloon_red',25),('gift_pink',40),('gift_blue',40),('gift_mint',40),('gift_yellow',40),('gift_purple',40),('teddy_brown',90),('teddy_white',90),('teddy_pink',90),('mouse_gray',15),('mouse_pink',15),('mouse_white',15),('hammock_pink',120),('hammock_blue',120),('hammock_mint',120),('hammock_yellow',120),('tulip_pink',45),('tulip_red',45),('tulip_yellow',45),('tulip_purple',45),('posterH_white',50),('posterH_yellow',50),('posterH_blue',50),('posterS_navy',50),('posterS_purple',50),('posterS_pink',50),('wshelf_brown',60),('wshelf_white',60),('cake_pink',55),('cake_brown',55),('cake_mint',55),('curtain_pink',70),('curtain_blue',70),('curtain_mint',70),('curtain_yellow',70),('cactus',35),('sunflower',45),('mirror',110),('moon',70),('xmas',220),('pumpkin',60),('snowman',90),('duck',30),('fishbowl',80),('catclock',90),('rainbowW',65),('stars',40),('bunting',55),('fan',75),('catpic',85),('plant2',95),('aquariumBig',380),('castle',450),('wpPink',60),('wpBlue',60),('wpMint',80),('wpYellow',80),('wpPurple',100),('wpWood',120),('wpNight',150),('wpSakura',150),('wpBrick',130),('wpHeart',120),('flTile',70),('flBlue',80),('flPink',80),('flGrass',110),('flDark',90),('flCarpet',70),('flTatami',120),('rugDot',50),('rugMint',40),('rugStripe',60),('rugPurple',50),('rugGray',40),('rugStar',80),('beret_red',50),('beret_navy',50),('beret_pink',50),('beret_black',50),('beret_yellow',50),('beanie_red',60),('beanie_blue',60),('beanie_mint',60),('beanie_pink',60),('beanie_yellow',60),('clip_pink',35),('clip_blue',35),('clip_mint',35),('clip_yellow',35),('clip_purple',35),('flowerclip_pink',35),('flowerclip_yellow',35),('flowerclip_purple',35),('flowerclip_blue',35),('party_pink',45),('party_blue',45),('party_mint',45),('party_yellow',45),('bunny_white',90),('bunny_pink',90),('bunny_black',90),('tophat_black',120),('tophat_navy',120),('tophat_red',120),('frog_mint',110),('crown2_blue',260),('crown2_purple',260),('crown2_red',260),('antler',90),('halo',150),('horns',120),('chef',80),('sailor',80),('rainhat',60),('pumpkinhat',90),('sprout',30),('cherry',40),('tie_red',60),('tie_navy',60),('tie_yellow',60),('tie_pink',60),('bowtie_blue',45),('bowtie_black',45),('bowtie_yellow',45),('bowtie_mint',45),('bowtie_purple',45),('scarf2_red',70),('scarf2_pink',70),('scarf2_mint',70),('scarf2_yellow',70),('bell2_blue',55),('bell2_mint',55),('bell2_purple',55),('bell2_black',55),('heartN_pink',80),('heartN_red',80),('heartN_purple',80),('starN',80),('bib',50),('lei',90),('glasses',70),('shades',90),('cglass_pink',80),('cglass_yellow',80),('cglass_blue',80),('glass3d',70),('monocle',100),('blush',25),('star_eye',30),('hangchair',240),('desk',280),('vanity',260),('tent',300),('icecart',340),('catcafe',360),('fireplace',600),('hamster',500),('luckycat',660),('jelly',520),('fountain',550),('campfire',400),('neon',420),('pinwheel',260),('rockhorse',400),('robot',700),('musicbox',800),('grandpiano',880),('snowglobe',480),('disco',900),('projector',850),('cuckoo',520),('windchime',350),('fortune',600),('bubble',450),('bigtv',650)) as t(id, price) where id = p_id
$$;

select '新家具上架完成' as result;


-- ======================== update_38_survey.sql ========================
-- 喵喵小窩 更新 38：意見問卷＋填完送「博士貓（黑框眼鏡）」
--   問卷要站長在後台按「開始問卷」才會跳出來；每個人只能填一次，結果不會顯示是誰填的
--   博士貓（黑框眼鏡）只有填過問卷的人能選（伺服器檢查，改程式也拿不到）

create table if not exists public.survey_resp (user_id uuid not null, sid text not null, ans jsonb not null, at timestamptz not null default now(), primary key (user_id, sid));
alter table public.survey_resp enable row level security;
insert into public.app_settings(key, value) values ('survey_on', 0) on conflict (key) do nothing;

-- 每一題允許的選項（跟網站上的選項一致）
create or replace function public.survey_opts(p_q text) returns text[] language sql immutable as $$
  select case p_q
    when 'q4'  then array['couple','bestie','bro','solo']
    when 'q5'  then array['chat','sticker','pet','deco','games','claw','stock','album','daily','notes']
    when 'q6'  then array['many','daily','week','rare']
    when 'q7'  then array['moqi','meld','draw','bingo','fishing','claw','claw3d','stock','match3','tetris','catstack','runner','whack','memory','defense','boat','runaway','fight','quickdraw','pool','gomoku','chess','banqi','battleship','guess','sashimi','stars']
    when 'q8'  then array['easy','ok','hard','toohard']
    when 'q9'  then array['duo','deco','gift','sticker','breed','room2','holiday','spend']
    when 'q10' then array['lag','howto','small','coins','none']
  end
$$;

create or replace function public.survey_me() returns json
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  return json_build_object('on', coalesce((select value from app_settings where key = 'survey_on'), 0) = 1,
    'done', exists (select 1 from survey_resp where user_id = auth.uid() and sid = 's1'));
end $$;

create or replace function public.survey_submit(p_ans jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare a jsonb := '{}'::jsonb; k text; v jsonb; n int; mx int; t text;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not exists (select 1 from members where user_id = auth.uid()) then raise exception 'not_member'; end if;
  if coalesce((select value from app_settings where key = 'survey_on'), 0) <> 1 then return json_build_object('ok', false, 'reason', 'off'); end if;
  if exists (select 1 from survey_resp where user_id = auth.uid() and sid = 's1') then return json_build_object('ok', false, 'reason', 'done'); end if;
  if jsonb_typeof(p_ans) <> 'object' then raise exception 'bad'; end if;
  -- 每一題都可以選「不想回答」（skip）；選項題可以選「其他」並自己寫（最多 60 字）
  -- 星星評分 1～5
  foreach k in array array['r1','r2','r3'] loop
    v := p_ans->k;
    if v is null or v = '"skip"'::jsonb then a := a || jsonb_build_object(k, 'skip'); continue; end if;
    if jsonb_typeof(v) <> 'number' or (v::text)::numeric not in (1,2,3,4,5) then raise exception 'bad_%', k; end if;
    a := a || jsonb_build_object(k, (v::text)::int);
  end loop;
  -- 單選
  foreach k in array array['q4','q6','q8'] loop
    v := p_ans->k;
    if v is null or v = '"skip"'::jsonb then a := a || jsonb_build_object(k, 'skip'); continue; end if;
    if jsonb_typeof(v) <> 'string' or not (v #>> '{}') = any(survey_opts(k) || array['other']) then raise exception 'bad_%', k; end if;
    a := a || jsonb_build_object(k, v);
  end loop;
  -- 複選（不重複、都要在選項裡、有數量上限）
  foreach k in array array['q5','q7','q9','q10'] loop
    v := p_ans->k; mx := case when k = 'q10' then 6 else 4 end;
    if v is null or v = '"skip"'::jsonb or v = '["skip"]'::jsonb then a := a || jsonb_build_object(k, 'skip'); continue; end if;
    if jsonb_typeof(v) <> 'array' then raise exception 'bad_%', k; end if;
    n := jsonb_array_length(v);
    if n < 1 or n > mx then raise exception 'bad_%', k; end if;
    if exists (select 1 from jsonb_array_elements(v) e where jsonb_typeof(e) <> 'string' or not (e #>> '{}') = any(survey_opts(k) || array['other'])) then raise exception 'bad_%', k; end if;
    if (select count(distinct e #>> '{}') from jsonb_array_elements(v) e) <> n then raise exception 'bad_%', k; end if;
    a := a || jsonb_build_object(k, v);
  end loop;
  -- 「其他」自己寫的內容
  foreach k in array array['q4','q5','q6','q7','q8','q9','q10'] loop
    t := left(btrim(coalesce(p_ans->>(k || 'o'), '')), 60);
    if t <> '' and (a->k = '"other"'::jsonb or (jsonb_typeof(a->k) = 'array' and a->k ? 'other')) then a := a || jsonb_build_object(k || 'o', t); end if;
  end loop;
  -- 想說的話（可以不填，最多 300 字）
  t := left(btrim(coalesce(p_ans->>'txt', '')), 300);
  if t <> '' then a := a || jsonb_build_object('txt', t); end if;
  -- 至少要回答 5 題（不算「不想回答」），才能拿到博士貓（黑框眼鏡）
  if (select count(*) from jsonb_each(a) e where e.key ~ '^(r[1-3]|q[0-9]+)$' and e.value <> '"skip"'::jsonb) < 5 then return json_build_object('ok', false, 'reason', 'few'); end if;
  insert into survey_resp(user_id, sid, ans) values (auth.uid(), 's1', a) on conflict do nothing;
  return json_build_object('ok', true);
end $$;

-- 站長：開始／結束問卷
create or replace function public.survey_toggle(p_on boolean) returns json
language plpgsql security definer set search_path = public as $$
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  insert into app_settings(key, value) values ('survey_on', case when p_on then 1 else 0 end) on conflict (key) do update set value = excluded.value;
  return json_build_object('ok', true, 'on', p_on);
end $$;

-- 站長：看結果（只有統計和留言，不會顯示是誰填的）
create or replace function public.survey_results() returns json
language plpgsql security definer set search_path = public as $$
declare cnt jsonb := '{}'::jsonb; k text;
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  foreach k in array array['q4','q6','q8'] loop
    cnt := cnt || jsonb_build_object(k, coalesce((select jsonb_object_agg(x, c) from (select ans->>k x, count(*) c from survey_resp where sid = 's1' group by 1) z), '{}'::jsonb));
  end loop;
  foreach k in array array['q5','q7','q9','q10'] loop
    cnt := cnt || jsonb_build_object(k, coalesce((select jsonb_object_agg(x, c) from (select e #>> '{}' x, count(*) c from survey_resp, jsonb_array_elements(case when jsonb_typeof(ans->k) = 'array' then ans->k else '["skip"]'::jsonb end) e where sid = 's1' group by 1) z), '{}'::jsonb));
  end loop;
  foreach k in array array['r1','r2','r3'] loop
    cnt := cnt || jsonb_build_object(k, coalesce((select jsonb_object_agg(x, c) from (select ans->>k x, count(*) c from survey_resp where sid = 's1' group by 1) z), '{}'::jsonb));
  end loop;
  return json_build_object('on', coalesce((select value from app_settings where key = 'survey_on'), 0) = 1,
    'n', (select count(*) from survey_resp where sid = 's1'), 'cnt', cnt,
    'other', coalesce((select json_agg(json_build_object('q', left(o.k, -1), 't', o.v, 'at', extract(epoch from r.at)::bigint) order by r.at desc)
      from survey_resp r, jsonb_each_text(r.ans) o(k, v) where r.sid = 's1' and o.k like 'q%o'), '[]'::json),
    'txt', coalesce((select json_agg(json_build_object('t', ans->>'txt', 'at', extract(epoch from at)::bigint) order by at desc) from (select * from survey_resp where sid = 's1' and ans ? 'txt' order by at desc limit 300) x), '[]'::json));
end $$;

-- 博士貓（黑框眼鏡）：沒填過問卷的人選了也會被改回原本的貓
create or replace function public.member_cat_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.cat = 'star' and (tg_op = 'INSERT' or old.cat is distinct from 'star')
     and not exists (select 1 from survey_resp where user_id = new.user_id and sid = 's1') then
    new.cat := case when tg_op = 'UPDATE' then old.cat else 'orange' end;
  end if;
  return new;
end $$;
drop trigger if exists member_cat_guard on public.members;
create trigger member_cat_guard before insert or update of cat on public.members for each row execute function public.member_cat_guard();

revoke all on function public.survey_opts(text) from public, anon, authenticated;
revoke all on function public.member_cat_guard() from public, anon, authenticated;
revoke all on function public.survey_me() from public, anon;
revoke all on function public.survey_submit(jsonb) from public, anon;
revoke all on function public.survey_toggle(boolean) from public, anon;
revoke all on function public.survey_results() from public, anon;
grant execute on function public.survey_me() to authenticated;
grant execute on function public.survey_submit(jsonb) to authenticated;
grant execute on function public.survey_toggle(boolean) to authenticated;
grant execute on function public.survey_results() to authenticated;

select '問卷功能完成（還沒開始，要到站長後台按「開始問卷」）' as result;


-- ======================== update_39_survey2.sql ========================
-- 喵喵小窩 更新 39：問卷改成「每個帳號」記錄
--   拒絕兩次就不再跳出（換手機也一樣）；換手機後已經填過的紀錄和博士貓也會跟著過去

create table if not exists public.survey_seen (user_id uuid not null, sid text not null, declines int not null default 0, last_at timestamptz, primary key (user_id, sid));
alter table public.survey_seen enable row level security;
-- 換手機時暫存舊帳號（同一個小窩、同一個暱稱重新加入就接回來）
create table if not exists public.survey_move (couple_id uuid not null, name text not null, uid uuid not null, at timestamptz not null default now());
alter table public.survey_move enable row level security;

create or replace function public.survey_me() returns json
language plpgsql security definer set search_path = public as $$
declare s survey_seen;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select * into s from survey_seen where user_id = auth.uid() and sid = 's1';
  return json_build_object('on', coalesce((select value from app_settings where key = 'survey_on'), 0) = 1,
    'done', exists (select 1 from survey_resp where user_id = auth.uid() and sid = 's1'),
    'declines', coalesce(s.declines, 0),
    'declined_today', s.last_at is not null and (s.last_at at time zone 'Asia/Taipei')::date = (now() at time zone 'Asia/Taipei')::date);
end $$;

-- 使用者按了「下次再說」或關掉問卷
create or replace function public.survey_decline() returns json
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not exists (select 1 from members where user_id = auth.uid()) then raise exception 'not_member'; end if;
  insert into survey_seen(user_id, sid, declines, last_at) values (auth.uid(), 's1', 1, now())
    on conflict (user_id, sid) do update set declines = least(survey_seen.declines + 1, 2), last_at = now()
    returning declines into n;
  return json_build_object('ok', true, 'declines', n);
end $$;

-- 換手機：舊的成員被刪掉前先記下來
create or replace function public.survey_member_gone() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from survey_resp where user_id = old.user_id) or exists (select 1 from survey_seen where user_id = old.user_id) then
    insert into survey_move(couple_id, name, uid) values (old.couple_id, old.name, old.user_id);
  end if;
  delete from survey_move where at < now() - interval '60 days';
  return old;
end $$;
drop trigger if exists survey_member_gone on public.members;
create trigger survey_member_gone before delete on public.members for each row execute function public.survey_member_gone();

-- 換手機：新的成員加入時，把舊帳號的問卷紀錄接過來
create or replace function public.survey_member_back() returns trigger
language plpgsql security definer set search_path = public as $$
declare mv record;
begin
  for mv in select * from survey_move where couple_id = new.couple_id and name = new.name and uid <> new.user_id loop
    insert into survey_resp(user_id, sid, ans, at) select new.user_id, sid, ans, at from survey_resp where user_id = mv.uid on conflict do nothing;
    insert into survey_seen(user_id, sid, declines, last_at) select new.user_id, sid, declines, last_at from survey_seen where user_id = mv.uid
      on conflict (user_id, sid) do update set declines = greatest(survey_seen.declines, excluded.declines), last_at = greatest(survey_seen.last_at, excluded.last_at);
    delete from survey_resp where user_id = mv.uid; delete from survey_seen where user_id = mv.uid;
  end loop;
  delete from survey_move where couple_id = new.couple_id and name = new.name;
  return new;
end $$;
drop trigger if exists survey_member_back on public.members;
create trigger survey_member_back after insert on public.members for each row execute function public.survey_member_back();

-- 博士貓檢查：換手機剛加入、紀錄還沒接過來時也算數
create or replace function public.member_cat_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.cat = 'star' and (tg_op = 'INSERT' or old.cat is distinct from 'star')
     and not exists (select 1 from survey_resp where user_id = new.user_id and sid = 's1')
     and not exists (select 1 from survey_move m join survey_resp r on r.user_id = m.uid and r.sid = 's1' where m.couple_id = new.couple_id and m.name = new.name) then
    new.cat := case when tg_op = 'UPDATE' then old.cat else 'orange' end;
  end if;
  return new;
end $$;

revoke all on function public.survey_member_gone() from public, anon, authenticated;
revoke all on function public.survey_member_back() from public, anon, authenticated;
revoke all on function public.member_cat_guard() from public, anon, authenticated;
revoke all on function public.survey_me() from public, anon;
revoke all on function public.survey_decline() from public, anon;
grant execute on function public.survey_me() to authenticated;
grant execute on function public.survey_decline() to authenticated;

select '問卷改成每個帳號記錄完成' as result;

-- ======================== update_40_party.sql ========================
-- 跟其他小窩的朋友開房間一起玩（你畫我猜、喵喵撞球）
-- 房間碼 6 碼；一個房間最多 2 人；一個人同時只會在一個房間；一天沒動的房間會自動清掉

create table if not exists public.party_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  game text not null,
  host uuid not null,
  version int not null default 0,
  state jsonb,
  created_at timestamptz not null default now(),
  last_at timestamptz not null default now()
);
create table if not exists public.party_members (
  room_id uuid not null references public.party_rooms(id) on delete cascade,
  user_id uuid not null,
  name text not null,
  cat text not null,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
create index if not exists party_members_user on public.party_members(user_id);
create table if not exists public.party_log (user_id uuid not null, kind text not null, at timestamptz not null default now());
create index if not exists party_log_user on public.party_log(user_id, at);

alter table public.party_rooms enable row level security;
alter table public.party_members enable row level security;
alter table public.party_log enable row level security;

-- 只有房間裡的人看得到這個房間（即時更新也是照這個規則）
create or replace function public.in_party(p_room uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from party_members where room_id = p_room and user_id = auth.uid());
$$;
drop policy if exists party_rooms_read on public.party_rooms;
create policy party_rooms_read on public.party_rooms for select to authenticated using (public.in_party(id));
drop policy if exists party_members_read on public.party_members;
create policy party_members_read on public.party_members for select to authenticated using (public.in_party(room_id));

-- 離開房間：人走光了房間就刪掉
create or replace function public.party_out(p_uid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in delete from party_members where user_id = p_uid returning room_id loop
    if not exists (select 1 from party_members where room_id = r.room_id) then delete from party_rooms where id = r.room_id;
    else update party_rooms set last_at = now(), host = (select user_id from party_members where room_id = r.room_id order by joined_at limit 1) where id = r.room_id; end if;
  end loop;
end $$;

create or replace function public.party_info(p_room uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('id', r.id, 'code', r.code, 'game', r.game, 'host', r.host, 'version', r.version, 'state', r.state,
    'members', coalesce((select json_agg(json_build_object('user_id', m.user_id, 'name', m.name, 'cat', m.cat) order by m.joined_at) from party_members m where m.room_id = r.id), '[]'::json))
  from party_rooms r where r.id = p_room;
$$;

create or replace function public.party_create(p_game text) returns json
language plpgsql security definer set search_path = public as $$
declare me record; v_code text; v_id uuid; i int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if p_game not in ('draw', 'pool') then raise exception 'bad_game'; end if;
  select name, cat into me from members where user_id = auth.uid() limit 1;
  if me.name is null then raise exception 'not_member'; end if;
  if (select count(*) from party_log where user_id = auth.uid() and kind = 'create' and at > now() - interval '1 day') >= 40 then return json_build_object('error', 'too_many'); end if;
  delete from party_rooms where last_at < now() - interval '1 day';
  delete from party_log where at < now() - interval '2 days';
  perform party_out(auth.uid());
  for i in 1..20 loop
    v_code := (select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '') from generate_series(1, 6));
    begin
      insert into party_rooms(code, game, host) values (v_code, p_game, auth.uid()) returning id into v_id;
      exit;
    exception when unique_violation then v_id := null; end;
  end loop;
  if v_id is null then raise exception 'busy'; end if;
  insert into party_members(room_id, user_id, name, cat) values (v_id, auth.uid(), me.name, coalesce(me.cat, 'orange'));
  insert into party_log(user_id, kind) values (auth.uid(), 'create');
  return party_info(v_id);
end $$;

create or replace function public.party_join(p_code text) returns json
language plpgsql security definer set search_path = public as $$
declare me record; r party_rooms;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select name, cat into me from members where user_id = auth.uid() limit 1;
  if me.name is null then raise exception 'not_member'; end if;
  -- 防止一直亂猜房間碼：一小時最多錯 20 次
  if (select count(*) from party_log where user_id = auth.uid() and kind = 'miss' and at > now() - interval '1 hour') >= 20 then return json_build_object('error', 'too_many'); end if;
  select * into r from party_rooms where code = upper(trim(coalesce(p_code, ''))) and last_at > now() - interval '1 day';
  if r.id is null then insert into party_log(user_id, kind) values (auth.uid(), 'miss'); return json_build_object('error', 'no_room'); end if;
  if exists (select 1 from party_members where room_id = r.id and user_id = auth.uid()) then return party_info(r.id); end if;
  if (select count(*) from party_members where room_id = r.id) >= 2 then return json_build_object('error', 'full'); end if;
  perform party_out(auth.uid());
  insert into party_members(room_id, user_id, name, cat) values (r.id, auth.uid(), me.name, coalesce(me.cat, 'orange'));
  update party_rooms set last_at = now() where id = r.id;
  return party_info(r.id);
end $$;

-- 現在在哪個房間（重新整理、換頁回來時用）
create or replace function public.party_mine() returns json
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select m.room_id into v_id from party_members m join party_rooms r on r.id = m.room_id
    where m.user_id = auth.uid() and r.last_at > now() - interval '1 day' order by m.joined_at desc limit 1;
  if v_id is null then return null; end if;
  -- 換了貓咪或暱稱，房間裡也跟著換
  update party_members pm set name = mm.name, cat = coalesce(mm.cat, pm.cat) from members mm
    where pm.room_id = v_id and pm.user_id = auth.uid() and mm.user_id = auth.uid() and (pm.name <> mm.name or pm.cat is distinct from mm.cat);
  return party_info(v_id);
end $$;

create or replace function public.party_leave() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  perform party_out(auth.uid());
end $$;

create or replace function public.party_cas(p_room uuid, p_version int, p_state jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare v int;
begin
  if not public.in_party(p_room) then raise exception 'not_in_room'; end if;
  if octet_length(coalesce(p_state, 'null'::jsonb)::text) > 20000 then raise exception 'too_big'; end if;
  update party_rooms set state = p_state, version = version + 1, last_at = now()
    where id = p_room and version = p_version returning version into v;
  return v;
end $$;

-- 即時頻道：只有房間裡的人能收、能送
do $$ begin
  if to_regclass('realtime.messages') is not null then
    execute 'drop policy if exists meow_party_read on realtime.messages';
    execute $p$create policy meow_party_read on realtime.messages for select to authenticated
      using (realtime.topic() like 'party-%' and exists (select 1 from public.party_members where user_id = auth.uid() and 'party-' || room_id::text = realtime.topic()))$p$;
    execute 'drop policy if exists meow_party_write on realtime.messages';
    execute $p$create policy meow_party_write on realtime.messages for insert to authenticated
      with check (realtime.topic() like 'party-%' and exists (select 1 from public.party_members where user_id = auth.uid() and 'party-' || room_id::text = realtime.topic()))$p$;
  end if;
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table public.party_rooms; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.party_members; exception when duplicate_object then null; end;
  end if;
end $$;

revoke all on function public.in_party(uuid) from public, anon;
grant execute on function public.in_party(uuid) to authenticated;
revoke all on function public.party_out(uuid) from public, anon, authenticated;
revoke all on function public.party_info(uuid) from public, anon, authenticated;
revoke all on function public.party_create(text) from public, anon;
revoke all on function public.party_join(text) from public, anon;
revoke all on function public.party_mine() from public, anon;
revoke all on function public.party_leave() from public, anon;
revoke all on function public.party_cas(uuid, int, jsonb) from public, anon;
grant execute on function public.party_create(text) to authenticated;
grant execute on function public.party_join(text) to authenticated;
grant execute on function public.party_mine() to authenticated;
grant execute on function public.party_leave() to authenticated;
grant execute on function public.party_cas(uuid, int, jsonb) to authenticated;
revoke all on public.party_log from anon, authenticated;

select '開房間一起玩 已加上' as result;

-- ======================== update_41_fbwip.sql ========================
-- 回報信箱多一個「處理中」：站長標記後，使用者那邊也看得到「站長正在處理中」

alter table public.feedback add column if not exists wip boolean not null default false;

create or replace function public.admin_feedback(p_all boolean default false) returns json
language plpgsql security definer set search_path = public as $$
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  return coalesce((select json_agg(f) from (
    select id, name, code, body, done, wip, reply, replied_at, thread, last_at, created_at, (couple_id is not null) as alive from feedback
    where p_all or not done order by last_at desc limit 200) f), '[]'::json);
end $$;

create or replace function public.my_feedback() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(f), '[]'::json) from (
    select id, body, reply, replied_at, thread, user_seen, done, wip, last_at, created_at from feedback
    where user_id = auth.uid() order by last_at desc limit 20) f
$$;

-- 標成已處理時，處理中就自動拿掉
create or replace function public.admin_feedback_set(p_id bigint, p_done boolean, p_delete boolean default false) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  if p_delete then
    if not is_site_boss() then raise exception 'not_boss'; end if;
    delete from feedback where id = p_id;
  else update feedback set done = p_done, wip = case when p_done then false else wip end where id = p_id; end if;
end $$;

create or replace function public.admin_feedback_wip(p_id bigint, p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  update feedback set wip = p_on, done = case when p_on then false else done end where id = p_id;
end $$;

revoke all on function public.admin_feedback_wip(bigint, boolean) from public, anon;
grant execute on function public.admin_feedback_wip(bigint, boolean) to authenticated;
revoke all on function public.my_feedback() from public, anon;
grant execute on function public.my_feedback() to authenticated;

select '回報信箱加上處理中' as result;

-- ======================== update_42_partylock.sql ========================
-- 兩個人同時用同一個房間碼加入時，不會變成 3 個人
create or replace function public.party_join(p_code text) returns json
language plpgsql security definer set search_path = public as $$
declare me record; r party_rooms;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select name, cat into me from members where user_id = auth.uid() limit 1;
  if me.name is null then raise exception 'not_member'; end if;
  -- 防止一直亂猜房間碼：一小時最多錯 20 次
  if (select count(*) from party_log where user_id = auth.uid() and kind = 'miss' and at > now() - interval '1 hour') >= 20 then return json_build_object('error', 'too_many'); end if;
  select * into r from party_rooms where code = upper(trim(coalesce(p_code, ''))) and last_at > now() - interval '1 day' for update;
  if r.id is null then insert into party_log(user_id, kind) values (auth.uid(), 'miss'); return json_build_object('error', 'no_room'); end if;
  if exists (select 1 from party_members where room_id = r.id and user_id = auth.uid()) then return party_info(r.id); end if;
  if (select count(*) from party_members where room_id = r.id) >= 2 then return json_build_object('error', 'full'); end if;
  perform party_out(auth.uid());
  insert into party_members(room_id, user_id, name, cat) values (r.id, auth.uid(), me.name, coalesce(me.cat, 'orange'));
  update party_rooms set last_at = now() where id = r.id;
  return party_info(r.id);
end $$;

select '房間加入防重複' as result;

-- ======================== update_43_partydraw6.sql ========================
-- 你畫我猜的房間最多 6 人（撞球還是 2 人）
create or replace function public.party_join(p_code text) returns json
language plpgsql security definer set search_path = public as $$
declare me record; r party_rooms;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select name, cat into me from members where user_id = auth.uid() limit 1;
  if me.name is null then raise exception 'not_member'; end if;
  -- 防止一直亂猜房間碼：一小時最多錯 20 次
  if (select count(*) from party_log where user_id = auth.uid() and kind = 'miss' and at > now() - interval '1 hour') >= 20 then return json_build_object('error', 'too_many'); end if;
  select * into r from party_rooms where code = upper(trim(coalesce(p_code, ''))) and last_at > now() - interval '1 day' for update;
  if r.id is null then insert into party_log(user_id, kind) values (auth.uid(), 'miss'); return json_build_object('error', 'no_room'); end if;
  if exists (select 1 from party_members where room_id = r.id and user_id = auth.uid()) then return party_info(r.id); end if;
  if (select count(*) from party_members where room_id = r.id) >= (case when r.game = 'draw' then 6 else 2 end) then return json_build_object('error', 'full'); end if;
  perform party_out(auth.uid());
  insert into party_members(room_id, user_id, name, cat) values (r.id, auth.uid(), me.name, coalesce(me.cat, 'orange'));
  update party_rooms set last_at = now() where id = r.id;
  return party_info(r.id);
end $$;

select '你畫我猜房間改成最多 6 人' as result;

-- ======================== update_44_rooms.sql ========================
-- 我們的貓：第二間房間（臥室 1800）、院子（1200）、11 樣戶外家具；每天貓幣上限 1000 → 1500

create or replace function public.pet_price(p_id text) returns int language sql immutable as $$
  select price from (values ('cushion_pink',30),('cushion_blue',30),('cushion_mint',30),('cushion_yellow',30),('cushion_purple',30),('cushion_orange',30),('bed_pink',60),('bed_blue',60),('bed_mint',60),('bed_yellow',60),('bed_purple',60),('bed_gray',60),('yarn_pink',20),('yarn_blue',20),('yarn_mint',20),('yarn_yellow',20),('yarn_purple',20),('yarn_red',20),('tunnel_pink',90),('tunnel_blue',90),('tunnel_mint',90),('tunnel_yellow',90),('tunnel_purple',90),('sofa_pink',180),('sofa_blue',180),('sofa_mint',180),('sofa_yellow',180),('sofa_purple',180),('bigbed_pink',260),('bigbed_blue',260),('bigbed_mint',260),('bigbed_purple',260),('lamp_pink',80),('lamp_yellow',80),('lamp_mint',80),('lamp_purple',80),('table_brown',70),('table_white',70),('table_pink',70),('shelf_brown',150),('shelf_white',150),('tv_pink',160),('tv_mint',160),('tv_gray',160),('fridge_pink',200),('fridge_mint',200),('fridge_blue',200),('piano_black',320),('piano_white',320),('radio_red',70),('radio_mint',70),('radio_yellow',70),('balloon_pink',25),('balloon_blue',25),('balloon_mint',25),('balloon_yellow',25),('balloon_purple',25),('balloon_red',25),('gift_pink',40),('gift_blue',40),('gift_mint',40),('gift_yellow',40),('gift_purple',40),('teddy_brown',90),('teddy_white',90),('teddy_pink',90),('mouse_gray',15),('mouse_pink',15),('mouse_white',15),('hammock_pink',120),('hammock_blue',120),('hammock_mint',120),('hammock_yellow',120),('tulip_pink',45),('tulip_red',45),('tulip_yellow',45),('tulip_purple',45),('posterH_white',50),('posterH_yellow',50),('posterH_blue',50),('posterS_navy',50),('posterS_purple',50),('posterS_pink',50),('wshelf_brown',60),('wshelf_white',60),('cake_pink',55),('cake_brown',55),('cake_mint',55),('curtain_pink',70),('curtain_blue',70),('curtain_mint',70),('curtain_yellow',70),('cactus',35),('sunflower',45),('mirror',110),('moon',70),('xmas',220),('pumpkin',60),('snowman',90),('duck',30),('fishbowl',80),('catclock',90),('rainbowW',65),('stars',40),('bunting',55),('fan',75),('catpic',85),('plant2',95),('aquariumBig',380),('castle',450),('wpPink',60),('wpBlue',60),('wpMint',80),('wpYellow',80),('wpPurple',100),('wpWood',120),('wpNight',150),('wpSakura',150),('wpBrick',130),('wpHeart',120),('flTile',70),('flBlue',80),('flPink',80),('flGrass',110),('flDark',90),('flCarpet',70),('flTatami',120),('rugDot',50),('rugMint',40),('rugStripe',60),('rugPurple',50),('rugGray',40),('rugStar',80),('beret_red',50),('beret_navy',50),('beret_pink',50),('beret_black',50),('beret_yellow',50),('beanie_red',60),('beanie_blue',60),('beanie_mint',60),('beanie_pink',60),('beanie_yellow',60),('clip_pink',35),('clip_blue',35),('clip_mint',35),('clip_yellow',35),('clip_purple',35),('flowerclip_pink',35),('flowerclip_yellow',35),('flowerclip_purple',35),('flowerclip_blue',35),('party_pink',45),('party_blue',45),('party_mint',45),('party_yellow',45),('bunny_white',90),('bunny_pink',90),('bunny_black',90),('tophat_black',120),('tophat_navy',120),('tophat_red',120),('frog_mint',110),('crown2_blue',260),('crown2_purple',260),('crown2_red',260),('antler',90),('halo',150),('horns',120),('chef',80),('sailor',80),('rainhat',60),('pumpkinhat',90),('sprout',30),('cherry',40),('tie_red',60),('tie_navy',60),('tie_yellow',60),('tie_pink',60),('bowtie_blue',45),('bowtie_black',45),('bowtie_yellow',45),('bowtie_mint',45),('bowtie_purple',45),('scarf2_red',70),('scarf2_pink',70),('scarf2_mint',70),('scarf2_yellow',70),('bell2_blue',55),('bell2_mint',55),('bell2_purple',55),('bell2_black',55),('heartN_pink',80),('heartN_red',80),('heartN_purple',80),('starN',80),('bib',50),('lei',90),('glasses',70),('shades',90),('cglass_pink',80),('cglass_yellow',80),('cglass_blue',80),('glass3d',70),('monocle',100),('blush',25),('star_eye',30),('hangchair',240),('desk',280),('vanity',260),('tent',300),('icecart',340),('catcafe',360),('fireplace',600),('hamster',500),('luckycat',660),('jelly',520),('fountain',550),('campfire',400),('neon',420),('pinwheel',260),('rockhorse',400),('robot',700),('musicbox',800),('grandpiano',880),('snowglobe',480),('disco',900),('projector',850),('cuckoo',520),('windchime',350),('fortune',600),('bubble',450),('bigtv',650),('swing',450),('hammock',420),('flowerbed',220),('fence',160),('birdhouse',300),('bbq',380),('mailbox',200),('scarecrow',260),('pond',520),('rugPicnic',150),('room_r2',1800),('room_yard',1200)) as t(id, price) where id = p_id
$$;

create or replace function public.guard_state(p_game text, p_old jsonb, p_new jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me text := auth.uid()::text; k text; u text; id text; dlt int;
  oc int; nc int; cost int := 0; gain int; v_earned int; pr int;
  o jsonb; n jsonb; win_id text; gift_id text; shiny_id text; recv_id text; recv_user text; p claw_plays; p3 claw3d_plays;
begin
  p_old := coalesce(p_old, '{}'::jsonb);
  if jsonb_typeof(p_new) <> 'object' then return p_new; end if;
  -- 1. 不能改別人的紀錄（快手對決會同時寫兩個人的成績，所以不檢查）
  if p_game <> 'quickdraw' then
    foreach k in array array['best','plays','luck','tries','day','first','shiny'] loop
      for u in select x from jsonb_object_keys(case when jsonb_typeof(p_old->k) = 'object' then p_old->k else '{}' end) x
               union select x from jsonb_object_keys(case when jsonb_typeof(p_new->k) = 'object' then p_new->k else '{}' end) x loop
        if u <> me and u ~ '^[0-9a-f]{8}-[0-9a-f]{4}-' and (p_new->k->u) is distinct from (p_old->k->u) then raise exception 'not_yours'; end if;
      end loop;
    end loop;
  end if;

  -- 2. 貓幣和家具
  if p_game = 'pet' then
    oc := case when jsonb_typeof(p_old->'coins') = 'number' then floor((p_old->>'coins')::numeric)::int else 0 end;
    nc := case when jsonb_typeof(p_new->'coins') = 'number' then floor((p_new->>'coins')::numeric)::int else oc end;
    if nc < 0 then raise exception 'bad_coins'; end if;
    if jsonb_typeof(p_new->'owned') = 'array' then
      for id in select x from jsonb_array_elements_text(p_new->'owned') x
                except select x from jsonb_array_elements_text(case when jsonb_typeof(p_old->'owned') = 'array' then p_old->'owned' else '[]' end) x loop
        pr := pet_price(id); if pr is null then raise exception 'bad_item'; end if; cost := cost + pr;
      end loop;
    end if;
    if cost > 0 then
      if nc > oc - cost then raise exception 'not_enough_coins'; end if;
    elsif nc > oc then
      gain := least(nc - oc, 100);
      insert into coin_daily(user_id, day, earned) values (auth.uid(), tw_today(), 0) on conflict do nothing;
      select cd.earned into v_earned from coin_daily cd where cd.user_id = auth.uid() and cd.day = tw_today() for update;
      gain := greatest(0, least(gain, 1500 - v_earned));
      update coin_daily set earned = earned + gain where user_id = auth.uid() and day = tw_today();
      nc := oc + gain;
    end if;
    p_new := jsonb_set(p_new, '{coins}', to_jsonb(nc));
  end if;

  -- 3. 夾娃娃機
  if p_game = 'claw' then
    o := claw_norm(p_old->'col'->me); n := claw_norm(p_new->'col'->me);
    for id in select x from jsonb_object_keys(o || n) x loop
      dlt := coalesce((n->>id)::int, 0) - coalesce((o->>id)::int, 0);
      if dlt = 0 then continue; end if;
      if dlt = 1 and win_id is null then win_id := id;
      elsif dlt = -1 and gift_id is null then gift_id := id;
      elsif dlt = -2 and shiny_id is null then shiny_id := id;
      else raise exception 'bad_claw'; end if;
    end loop;
    for u in select x from jsonb_object_keys(case when jsonb_typeof(p_old->'col') = 'object' then p_old->'col' else '{}' end) x
             union select x from jsonb_object_keys(case when jsonb_typeof(p_new->'col') = 'object' then p_new->'col' else '{}' end) x loop
      if u = me then continue; end if;
      o := claw_norm(p_old->'col'->u); n := claw_norm(p_new->'col'->u);
      for id in select x from jsonb_object_keys(o || n) x loop
        dlt := coalesce((n->>id)::int, 0) - coalesce((o->>id)::int, 0);
        if dlt = 0 then continue; end if;
        if dlt = 1 and recv_id is null then recv_id := id; recv_user := u; else raise exception 'not_yours'; end if;
      end loop;
    end loop;
    if (win_id is not null)::int + (gift_id is not null)::int + (shiny_id is not null)::int > 1 then raise exception 'bad_claw'; end if;
    -- 送給 ta：自己少 1 個、同一個小窩的 ta 多 1 個
    if gift_id is not null or recv_id is not null then
      if gift_id is distinct from recv_id or not exists (select 1 from members where user_id::text = recv_user and couple_id = my_couple()) then raise exception 'bad_gift'; end if;
    end if;
    -- 閃亮版：要有 3 個，用掉 2 個
    if shiny_id is not null then
      if coalesce((claw_norm(p_old->'col'->me)->>shiny_id)::int, 0) < 3 or (p_new->'shiny'->me->shiny_id) is null or (p_old->'shiny'->me->shiny_id) is not null then raise exception 'bad_shiny'; end if;
    end if;
    for id in select x from jsonb_object_keys(case when jsonb_typeof(p_new->'shiny'->me) = 'object' then p_new->'shiny'->me else '{}' end) x
              except select x from jsonb_object_keys(case when jsonb_typeof(p_old->'shiny'->me) = 'object' then p_old->'shiny'->me else '{}' end) x loop
      if id is distinct from shiny_id then raise exception 'bad_shiny'; end if;
    end loop;
    if jsonb_typeof(p_old->'shiny'->me) = 'object' and exists (select 1 from jsonb_object_keys(p_old->'shiny'->me) x where (p_new->'shiny'->me->x) is null) then raise exception 'bad_shiny'; end if;
    -- 夾到：一定要是今天機台裡有的，而且一次投幣最多算 2 隻（同時掉 2 隻進出口）
    if win_id is not null then
      if not (win_id = any(claw_lineup())) then raise exception 'not_in_machine'; end if;
      select * into p from claw_plays where user_id = auth.uid() and day = tw_today() for update;
      if not found or p.wins >= p.plays * 2 then raise exception 'no_play'; end if;
      update claw_plays set wins = wins + 1 where user_id = auth.uid() and day = tw_today();
    end if;
  end if;
  -- 4. 3D 夾娃娃機（規則跟原本那台一樣，資料分開）
  if p_game = 'claw3d' then
    o := claw3d_norm(p_old->'col'->me); n := claw3d_norm(p_new->'col'->me);
    for id in select x from jsonb_object_keys(o || n) x loop
      dlt := coalesce((n->>id)::int, 0) - coalesce((o->>id)::int, 0);
      if dlt = 0 then continue; end if;
      if dlt = 1 and win_id is null then win_id := id;
      elsif dlt = -1 and gift_id is null then gift_id := id;
      elsif dlt = -2 and shiny_id is null then shiny_id := id;
      else raise exception 'bad_claw3d'; end if;
    end loop;
    for u in select x from jsonb_object_keys(case when jsonb_typeof(p_old->'col') = 'object' then p_old->'col' else '{}' end) x
             union select x from jsonb_object_keys(case when jsonb_typeof(p_new->'col') = 'object' then p_new->'col' else '{}' end) x loop
      if u = me then continue; end if;
      o := claw3d_norm(p_old->'col'->u); n := claw3d_norm(p_new->'col'->u);
      for id in select x from jsonb_object_keys(o || n) x loop
        dlt := coalesce((n->>id)::int, 0) - coalesce((o->>id)::int, 0);
        if dlt = 0 then continue; end if;
        if dlt = 1 and recv_id is null then recv_id := id; recv_user := u; else raise exception 'not_yours'; end if;
      end loop;
    end loop;
    if (win_id is not null)::int + (gift_id is not null)::int + (shiny_id is not null)::int > 1 then raise exception 'bad_claw3d'; end if;
    -- 送給 ta：自己少 1 個、同一個小窩的 ta 多 1 個
    if gift_id is not null or recv_id is not null then
      if gift_id is distinct from recv_id or not exists (select 1 from members where user_id::text = recv_user and couple_id = my_couple()) then raise exception 'bad_gift'; end if;
    end if;
    -- 閃亮版：要有 3 個，用掉 2 個
    if shiny_id is not null then
      if coalesce((claw3d_norm(p_old->'col'->me)->>shiny_id)::int, 0) < 3 or (p_new->'shiny'->me->shiny_id) is null or (p_old->'shiny'->me->shiny_id) is not null then raise exception 'bad_shiny'; end if;
    end if;
    for id in select x from jsonb_object_keys(case when jsonb_typeof(p_new->'shiny'->me) = 'object' then p_new->'shiny'->me else '{}' end) x
              except select x from jsonb_object_keys(case when jsonb_typeof(p_old->'shiny'->me) = 'object' then p_old->'shiny'->me else '{}' end) x loop
      if id is distinct from shiny_id then raise exception 'bad_shiny'; end if;
    end loop;
    if jsonb_typeof(p_old->'shiny'->me) = 'object' and exists (select 1 from jsonb_object_keys(p_old->'shiny'->me) x where (p_new->'shiny'->me->x) is null) then raise exception 'bad_shiny'; end if;
    -- 夾到：一定要是今天機台裡有的，而且一次投幣最多算 2 隻（同時掉 2 隻進出口）
    if win_id is not null then
      if not (win_id = any(claw3d_lineup())) then raise exception 'not_in_machine'; end if;
      select * into p3 from claw3d_plays where user_id = auth.uid() and day = tw_today() for update;
      if not found or p3.wins >= p3.plays * 2 then raise exception 'no_play'; end if;
      update claw3d_plays set wins = wins + 1 where user_id = auth.uid() and day = tw_today();
    end if;
  end if;
  return p_new;
end $$;

revoke all on function public.guard_state(text, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.pet_price(text) from public, anon, authenticated;

select '房間、院子上架，每天貓幣上限改成 1500' as result;

-- ======================== update_45_tentfix.sql ========================
-- 修正：帳篷重複上架（價格以原本的 300 為準）

create or replace function public.pet_price(p_id text) returns int language sql immutable as $$
  select price from (values ('cushion_pink',30),('cushion_blue',30),('cushion_mint',30),('cushion_yellow',30),('cushion_purple',30),('cushion_orange',30),('bed_pink',60),('bed_blue',60),('bed_mint',60),('bed_yellow',60),('bed_purple',60),('bed_gray',60),('yarn_pink',20),('yarn_blue',20),('yarn_mint',20),('yarn_yellow',20),('yarn_purple',20),('yarn_red',20),('tunnel_pink',90),('tunnel_blue',90),('tunnel_mint',90),('tunnel_yellow',90),('tunnel_purple',90),('sofa_pink',180),('sofa_blue',180),('sofa_mint',180),('sofa_yellow',180),('sofa_purple',180),('bigbed_pink',260),('bigbed_blue',260),('bigbed_mint',260),('bigbed_purple',260),('lamp_pink',80),('lamp_yellow',80),('lamp_mint',80),('lamp_purple',80),('table_brown',70),('table_white',70),('table_pink',70),('shelf_brown',150),('shelf_white',150),('tv_pink',160),('tv_mint',160),('tv_gray',160),('fridge_pink',200),('fridge_mint',200),('fridge_blue',200),('piano_black',320),('piano_white',320),('radio_red',70),('radio_mint',70),('radio_yellow',70),('balloon_pink',25),('balloon_blue',25),('balloon_mint',25),('balloon_yellow',25),('balloon_purple',25),('balloon_red',25),('gift_pink',40),('gift_blue',40),('gift_mint',40),('gift_yellow',40),('gift_purple',40),('teddy_brown',90),('teddy_white',90),('teddy_pink',90),('mouse_gray',15),('mouse_pink',15),('mouse_white',15),('hammock_pink',120),('hammock_blue',120),('hammock_mint',120),('hammock_yellow',120),('tulip_pink',45),('tulip_red',45),('tulip_yellow',45),('tulip_purple',45),('posterH_white',50),('posterH_yellow',50),('posterH_blue',50),('posterS_navy',50),('posterS_purple',50),('posterS_pink',50),('wshelf_brown',60),('wshelf_white',60),('cake_pink',55),('cake_brown',55),('cake_mint',55),('curtain_pink',70),('curtain_blue',70),('curtain_mint',70),('curtain_yellow',70),('cactus',35),('sunflower',45),('mirror',110),('moon',70),('xmas',220),('pumpkin',60),('snowman',90),('duck',30),('fishbowl',80),('catclock',90),('rainbowW',65),('stars',40),('bunting',55),('fan',75),('catpic',85),('plant2',95),('aquariumBig',380),('castle',450),('wpPink',60),('wpBlue',60),('wpMint',80),('wpYellow',80),('wpPurple',100),('wpWood',120),('wpNight',150),('wpSakura',150),('wpBrick',130),('wpHeart',120),('flTile',70),('flBlue',80),('flPink',80),('flGrass',110),('flDark',90),('flCarpet',70),('flTatami',120),('rugDot',50),('rugMint',40),('rugStripe',60),('rugPurple',50),('rugGray',40),('rugStar',80),('beret_red',50),('beret_navy',50),('beret_pink',50),('beret_black',50),('beret_yellow',50),('beanie_red',60),('beanie_blue',60),('beanie_mint',60),('beanie_pink',60),('beanie_yellow',60),('clip_pink',35),('clip_blue',35),('clip_mint',35),('clip_yellow',35),('clip_purple',35),('flowerclip_pink',35),('flowerclip_yellow',35),('flowerclip_purple',35),('flowerclip_blue',35),('party_pink',45),('party_blue',45),('party_mint',45),('party_yellow',45),('bunny_white',90),('bunny_pink',90),('bunny_black',90),('tophat_black',120),('tophat_navy',120),('tophat_red',120),('frog_mint',110),('crown2_blue',260),('crown2_purple',260),('crown2_red',260),('antler',90),('halo',150),('horns',120),('chef',80),('sailor',80),('rainhat',60),('pumpkinhat',90),('sprout',30),('cherry',40),('tie_red',60),('tie_navy',60),('tie_yellow',60),('tie_pink',60),('bowtie_blue',45),('bowtie_black',45),('bowtie_yellow',45),('bowtie_mint',45),('bowtie_purple',45),('scarf2_red',70),('scarf2_pink',70),('scarf2_mint',70),('scarf2_yellow',70),('bell2_blue',55),('bell2_mint',55),('bell2_purple',55),('bell2_black',55),('heartN_pink',80),('heartN_red',80),('heartN_purple',80),('starN',80),('bib',50),('lei',90),('glasses',70),('shades',90),('cglass_pink',80),('cglass_yellow',80),('cglass_blue',80),('glass3d',70),('monocle',100),('blush',25),('star_eye',30),('hangchair',240),('desk',280),('vanity',260),('tent',300),('icecart',340),('catcafe',360),('fireplace',600),('hamster',500),('luckycat',660),('jelly',520),('fountain',550),('campfire',400),('neon',420),('pinwheel',260),('rockhorse',400),('robot',700),('musicbox',800),('grandpiano',880),('snowglobe',480),('disco',900),('projector',850),('cuckoo',520),('windchime',350),('fortune',600),('bubble',450),('bigtv',650),('swing',450),('hammock',420),('flowerbed',220),('fence',160),('birdhouse',300),('bbq',380),('mailbox',200),('scarecrow',260),('pond',520),('rugPicnic',150),('room_r2',1800),('room_yard',1200)) as t(id, price) where id = p_id
$$;

revoke all on function public.pet_price(text) from public, anon, authenticated;

select '帳篷價格修正完成' as result;

-- ======================== update_46_bday.sql ========================
-- 生日限定「壽星貓」：在設定填生日（填一次就不能改），生日前後 7 天內可以從 9 種顏色挑一隻
-- 每年生日都能再挑一隻（一年一隻）；領過就永遠可以選；換手機（同小窩、同暱稱重新加入）也會跟著帳號走

create table if not exists public.user_bday (user_id uuid primary key, md text not null, set_at timestamptz not null default now());
create table if not exists public.bday_got (user_id uuid not null, yr int not null, col int not null check (col between 1 and 9), at timestamptz not null default now(), primary key (user_id, yr));
create table if not exists public.bday_move (couple_id uuid not null, name text not null, uid uuid not null, at timestamptz not null default now());
alter table public.user_bday enable row level security;
alter table public.bday_got enable row level security;
alter table public.bday_move enable row level security;

-- 距離生日幾天（台灣時間，跨年也算得對；2/29 生日平年就算 2/28）
create or replace function public.bday_gap(p_md text) returns int
language plpgsql stable set search_path = public as $$
declare t date := (now() at time zone 'Asia/Taipei')::date; y int := extract(year from t)::int; m int := split_part(p_md, '-', 1)::int; d int := split_part(p_md, '-', 2)::int; best int := 999; yy int; bd date;
begin
  foreach yy in array array[y - 1, y, y + 1] loop
    bd := case when m = 2 and d = 29 and not ((yy % 4 = 0 and yy % 100 <> 0) or yy % 400 = 0) then make_date(yy, 2, 28) else make_date(yy, m, d) end;
    if abs(bd - t) < abs(best) then best := bd - t; end if;
  end loop;
  return best;
end $$;

create or replace function public.bday_me() returns json
language plpgsql security definer set search_path = public as $$
declare b user_bday; g int; y int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select * into b from user_bday where user_id = auth.uid();
  if b.md is not null then g := bday_gap(b.md); y := extract(year from (now() at time zone 'Asia/Taipei')::date + g)::int; end if;
  return json_build_object('md', b.md, 'gap', g, 'can', g is not null and abs(g) <= 7,
    'got', exists (select 1 from bday_got where user_id = auth.uid() and yr = y),
    'cols', coalesce((select json_agg(distinct col) from bday_got where user_id = auth.uid()), '[]'::json));
end $$;

create or replace function public.bday_set(p_md text) returns json
language plpgsql security definer set search_path = public as $$
declare m int; d int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not exists (select 1 from members where user_id = auth.uid()) then raise exception 'not_member'; end if;
  if p_md !~ '^[0-9]{2}-[0-9]{2}$' then return json_build_object('ok', false, 'reason', 'bad'); end if;
  m := split_part(p_md, '-', 1)::int; d := split_part(p_md, '-', 2)::int;
  if m < 1 or m > 12 or d < 1 or d > (array[31,29,31,30,31,30,31,31,30,31,30,31])[m] then return json_build_object('ok', false, 'reason', 'bad'); end if;
  if exists (select 1 from user_bday where user_id = auth.uid()) then return json_build_object('ok', false, 'reason', 'locked'); end if;
  insert into user_bday(user_id, md) values (auth.uid(), p_md);
  return json_build_object('ok', true);
end $$;

create or replace function public.bday_claim(p_col int) returns json
language plpgsql security definer set search_path = public as $$
declare b user_bday; g int; y int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if p_col is null or p_col < 1 or p_col > 9 then return json_build_object('ok', false, 'reason', 'bad'); end if;
  select * into b from user_bday where user_id = auth.uid();
  if b.md is null then return json_build_object('ok', false, 'reason', 'no_bday'); end if;
  g := bday_gap(b.md);
  if abs(g) > 7 then return json_build_object('ok', false, 'reason', 'not_now'); end if;
  y := extract(year from (now() at time zone 'Asia/Taipei')::date + g)::int;
  insert into bday_got(user_id, yr, col) values (auth.uid(), y, p_col) on conflict do nothing;
  if not found then return json_build_object('ok', false, 'reason', 'already'); end if;
  return json_build_object('ok', true);
end $$;

-- 站長幫忙改填錯的生日（用邀請碼＋暱稱找人）
create or replace function public.admin_bday_reset(p_code text, p_name text) returns json
language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  select m.user_id into u from members m join couples c on c.id = m.couple_id where upper(c.code) = upper(trim(p_code)) and m.name = trim(p_name) limit 1;
  if u is null then return json_build_object('ok', false, 'reason', 'not_found'); end if;
  delete from user_bday where user_id = u;
  return json_build_object('ok', true);
end $$;

-- 換手機：舊帳號被移出小窩時先記下來，同小窩同暱稱重新加入就接回去
create or replace function public.bday_member_gone() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from user_bday where user_id = old.user_id) or exists (select 1 from bday_got where user_id = old.user_id) then
    insert into bday_move(couple_id, name, uid) values (old.couple_id, old.name, old.user_id);
  end if;
  delete from bday_move where at < now() - interval '60 days';
  return old;
end $$;
drop trigger if exists bday_member_gone on public.members;
create trigger bday_member_gone before delete on public.members for each row execute function public.bday_member_gone();

create or replace function public.bday_member_back() returns trigger
language plpgsql security definer set search_path = public as $$
declare mv record;
begin
  for mv in select * from bday_move where couple_id = new.couple_id and name = new.name and uid <> new.user_id loop
    insert into user_bday(user_id, md, set_at) select new.user_id, md, set_at from user_bday where user_id = mv.uid on conflict do nothing;
    insert into bday_got(user_id, yr, col, at) select new.user_id, yr, col, at from bday_got where user_id = mv.uid on conflict do nothing;
    delete from user_bday where user_id = mv.uid; delete from bday_got where user_id = mv.uid;
  end loop;
  delete from bday_move where couple_id = new.couple_id and name = new.name;
  return new;
end $$;
drop trigger if exists bday_member_back on public.members;
create trigger bday_member_back after insert on public.members for each row execute function public.bday_member_back();

-- 選貓的檢查：博士貓要填過問卷、壽星貓要領過
create or replace function public.member_cat_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.cat = 'star' and (tg_op = 'INSERT' or old.cat is distinct from 'star')
     and not exists (select 1 from survey_resp where user_id = new.user_id and sid = 's1')
     and not exists (select 1 from survey_move m join survey_resp r on r.user_id = m.uid and r.sid = 's1' where m.couple_id = new.couple_id and m.name = new.name) then
    new.cat := case when tg_op = 'UPDATE' then old.cat else 'orange' end;
  end if;
  if new.cat ~ '^bd' and (tg_op = 'INSERT' or old.cat is distinct from new.cat)
     and (new.cat !~ '^bd[1-9]$'
       or (not exists (select 1 from bday_got where user_id = new.user_id and col = substr(new.cat, 3)::int)
       and not exists (select 1 from bday_move m join bday_got g on g.user_id = m.uid and g.col = substr(new.cat, 3)::int where m.couple_id = new.couple_id and m.name = new.name))) then
    new.cat := case when tg_op = 'UPDATE' then old.cat else 'orange' end;
  end if;
  return new;
end $$;

revoke all on function public.bday_gap(text) from public, anon, authenticated;
revoke all on function public.bday_member_gone() from public, anon, authenticated;
revoke all on function public.bday_member_back() from public, anon, authenticated;
revoke all on function public.member_cat_guard() from public, anon, authenticated;
revoke all on function public.bday_me() from public, anon;
revoke all on function public.bday_set(text) from public, anon;
revoke all on function public.bday_claim(int) from public, anon;
revoke all on function public.admin_bday_reset(text, text) from public, anon;
grant execute on function public.bday_me() to authenticated;
grant execute on function public.bday_set(text) to authenticated;
grant execute on function public.bday_claim(int) to authenticated;
grant execute on function public.admin_bday_reset(text, text) to authenticated;

select '生日限定壽星貓 已加上' as result;

-- ======================== update_47_lvrank.sql ========================
-- 全站親密等級排行榜（情侶／閨蜜／兄弟各自排）＋ 防作弊：小魚乾（hearts）只能靠兩個人真的答得一樣才會 +1

-- 1. 默契大考驗的檢查：
--    ・不能改 ta 的答案（換下一題時清空可以）
--    ・小魚乾一次最多 +1，而且要兩個人上一題的答案真的一樣、換到下一題才算；不能變少
--    ・在 Supabase 後台直接改（站長用 SQL）不受限制
create or replace function public.moqi_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare me text := auth.uid()::text; oh int := 0; nh int; ors int; nrs int; u text; a jsonb; b jsonb; ok boolean := false; n int := 0;
begin
  if new.game <> 'moqi' or auth.uid() is null or jsonb_typeof(new.state) <> 'object' then return new; end if;
  if tg_op = 'UPDATE' and jsonb_typeof(old.state->'hearts') = 'number' then oh := floor((old.state->>'hearts')::numeric)::int; end if;
  nh := case when jsonb_typeof(new.state->'hearts') = 'number' then floor((new.state->>'hearts')::numeric)::int else oh end;
  ors := case when tg_op = 'UPDATE' and jsonb_typeof(old.state->'round') = 'number' then (old.state->>'round')::int else 0 end;
  nrs := case when jsonb_typeof(new.state->'round') = 'number' then (new.state->>'round')::int else 0 end;
  -- ta 的答案：同一題內不能被我改
  if tg_op = 'UPDATE' and nrs = ors then
    for u in select x from jsonb_object_keys(case when jsonb_typeof(new.state->'ans') = 'object' then new.state->'ans' else '{}' end) x loop
      if u <> me and (new.state->'ans'->u) is distinct from (old.state->'ans'->u) then raise exception 'not_yours'; end if;
    end loop;
  end if;
  if nh = oh + 1 and tg_op = 'UPDATE' and nrs = ors + 1 then
    -- 上一題兩個人（這個小窩的兩個成員）都答了，而且答案一樣
    for u in select m.user_id::text from members m where m.couple_id = new.couple_id loop
      n := n + 1; b := old.state->'ans'->u;
      if b is null or (b->>'r') is distinct from ors::text then n := -99; end if;
      if a is null then a := b; elsif (a->>'c') is distinct from (b->>'c') then n := -99; end if;
    end loop;
    ok := n = 2;
  end if;
  if nh <> oh and not ok then nh := oh; end if;
  new.state := jsonb_set(new.state, '{hearts}', to_jsonb(nh));
  return new;
end $$;
drop trigger if exists moqi_guard on public.game_state;
create trigger moqi_guard before insert or update of state on public.game_state for each row execute function public.moqi_guard();
revoke all on function public.moqi_guard() from public, anon, authenticated;

-- 2. 排行榜：只跟同一種模式的小窩比，名字只給第一個字
create or replace function public.lv_rank() returns json
language plpgsql security definer set search_path = public as $$
declare cid uuid := my_couple(); md text; res json;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if cid is null then raise exception 'not_member'; end if;
  md := coalesce((select state->>'mode' from game_state where couple_id = cid and game = 'room'), 'couple');
  with x as (
    select g.couple_id, case when jsonb_typeof(g.state->'hearts') = 'number' then least(floor((g.state->>'hearts')::numeric), 99999999)::int else 0 end as h
    from game_state g
    where g.game = 'moqi'
      and coalesce((select r.state->>'mode' from game_state r where r.couple_id = g.couple_id and r.game = 'room'), 'couple') = md
      and (select count(*) from members m where m.couple_id = g.couple_id) = 2
  ), r as (select couple_id, h, rank() over (order by h desc) as rk from x where h > 0)
  select json_build_object('mode', md, 'total', (select count(*) from r),
    'top', coalesce((select json_agg(json_build_object('rk', t.rk, 'h', t.h, 'me', t.couple_id = cid,
        'who', (select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat) order by m.created_at) from members m where m.couple_id = t.couple_id))
        order by t.rk, t.couple_id) from (select * from r order by rk, couple_id limit 30) t), '[]'::json),
    'mine', (select json_build_object('rk', rk, 'h', h) from r where couple_id = cid))
  into res;
  return res;
end $$;
revoke all on function public.lv_rank() from public, anon;
grant execute on function public.lv_rank() to authenticated;

select '親密等級排行榜 已加上' as result;

-- ======================== update_48_rank_noowner.sql ========================
-- 親密等級排行榜：站長小窩不列入排名
create or replace function public.lv_rank() returns json
language plpgsql security definer set search_path = public as $$
declare cid uuid := my_couple(); md text; res json;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if cid is null then raise exception 'not_member'; end if;
  md := coalesce((select state->>'mode' from game_state where couple_id = cid and game = 'room'), 'couple');
  with x as (
    select g.couple_id, case when jsonb_typeof(g.state->'hearts') = 'number' then least(floor((g.state->>'hearts')::numeric), 99999999)::int else 0 end as h
    from game_state g join couples c on c.id = g.couple_id and not coalesce(c.is_owner, false)
    where g.game = 'moqi'
      and coalesce((select r.state->>'mode' from game_state r where r.couple_id = g.couple_id and r.game = 'room'), 'couple') = md
      and (select count(*) from members m where m.couple_id = g.couple_id) = 2
  ), r as (select couple_id, h, rank() over (order by h desc) as rk from x where h > 0)
  select json_build_object('mode', md, 'total', (select count(*) from r),
    'owner', coalesce((select is_owner from couples where id = cid), false),
    'top', coalesce((select json_agg(json_build_object('rk', t.rk, 'h', t.h, 'me', t.couple_id = cid,
        'who', (select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat) order by m.created_at) from members m where m.couple_id = t.couple_id))
        order by t.rk, t.couple_id) from (select * from r order by rk, couple_id limit 30) t), '[]'::json),
    'mine', (select json_build_object('rk', rk, 'h', h) from r where couple_id = cid))
  into res;
  return res;
end $$;
revoke all on function public.lv_rank() from public, anon;
grant execute on function public.lv_rank() to authenticated;

select '站長小窩不列入排名' as result;

-- ======================== update_49_rank_wing.sql ========================
-- 親密等級排行榜：多回傳每對的翅膀（小天使／小惡魔），排行榜上的稱號才會顯示對的翅膀
create or replace function public.lv_rank() returns json
language plpgsql security definer set search_path = public as $$
declare cid uuid := my_couple(); md text; res json;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if cid is null then raise exception 'not_member'; end if;
  md := coalesce((select state->>'mode' from game_state where couple_id = cid and game = 'room'), 'couple');
  with x as (
    select g.couple_id, case when jsonb_typeof(g.state->'hearts') = 'number' then least(floor((g.state->>'hearts')::numeric), 99999999)::int else 0 end as h
    from game_state g join couples c on c.id = g.couple_id and not coalesce(c.is_owner, false)
    where g.game = 'moqi'
      and coalesce((select r.state->>'mode' from game_state r where r.couple_id = g.couple_id and r.game = 'room'), 'couple') = md
      and (select count(*) from members m where m.couple_id = g.couple_id) = 2
  ), r as (select couple_id, h, rank() over (order by h desc) as rk from x where h > 0)
  select json_build_object('mode', md, 'total', (select count(*) from r),
    'owner', coalesce((select is_owner from couples where id = cid), false),
    'top', coalesce((select json_agg(json_build_object('rk', t.rk, 'h', t.h, 'me', t.couple_id = cid,
        'wing', (select case when w.state->>'wing' = 'devil' then 'devil' else 'angel' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'who', (select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat) order by m.created_at) from members m where m.couple_id = t.couple_id))
        order by t.rk, t.couple_id) from (select * from r order by rk, couple_id limit 30) t), '[]'::json),
    'mine', (select json_build_object('rk', rk, 'h', h) from r where couple_id = cid))
  into res;
  return res;
end $$;
revoke all on function public.lv_rank() from public, anon;
grant execute on function public.lv_rank() to authenticated;

select '排行榜會顯示翅膀了' as result;

-- ======================== update_50_lvdaily.sql ========================
-- 親密等級小魚乾：
--   ・默契大考驗每天最多 20 條（台灣時間每天 0 點重算）
--   ・兩個人當天都打開小窩：+2
--   ・一起玩遊戲（你畫我猜猜對、派對房間）：每次 +1，每天最多 3
--   ・連續 7 天兩個人都有來：再 +5
-- 這些加分都由伺服器算，使用者自己改不了

create table if not exists public.lv_checkin (couple_id uuid not null, day date not null, user_id uuid not null, primary key (couple_id, day, user_id));
create table if not exists public.lv_bonus (couple_id uuid not null, day date not null, kind text not null, n int not null default 0, primary key (couple_id, day, kind));
alter table public.lv_checkin enable row level security;
alter table public.lv_bonus enable row level security;

create or replace function public.lv_today() returns date language sql stable as $$ select (now() at time zone 'Asia/Taipei')::date $$;

-- 伺服器自己加小魚乾（會跳過默契大考驗的檢查）
create or replace function public.lv_add(p_cid uuid, p_n int) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform set_config('meow.lvbonus', '1', true);
  insert into game_state (couple_id, game, state) values (p_cid, 'moqi', jsonb_build_object('hearts', p_n, 'round', 0, 'ans', '{}'::jsonb))
  on conflict (couple_id, game) do update set
    state = jsonb_set(game_state.state, '{hearts}', to_jsonb(coalesce(case when jsonb_typeof(game_state.state->'hearts') = 'number' then floor((game_state.state->>'hearts')::numeric)::int end, 0) + p_n)),
    version = game_state.version + 1, updated_at = now();
  perform set_config('meow.lvbonus', '', true);
end $$;
revoke all on function public.lv_add(uuid, int) from public, anon, authenticated;

-- 默契大考驗的檢查：加上每天 20 條上限（記在 state.hd = {d:日期, n:今天拿了幾條}）
create or replace function public.moqi_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare me text := auth.uid()::text; oh int := 0; nh int; ors int; nrs int; u text; a jsonb; b jsonb; ok boolean := false; n int := 0; td text := lv_today()::text; cnt int := 0;
begin
  if new.game <> 'moqi' or jsonb_typeof(new.state) <> 'object' then return new; end if;
  if auth.uid() is null or coalesce(current_setting('meow.lvbonus', true), '') = '1' then return new; end if;
  if tg_op = 'UPDATE' and jsonb_typeof(old.state->'hearts') = 'number' then oh := floor((old.state->>'hearts')::numeric)::int; end if;
  nh := case when jsonb_typeof(new.state->'hearts') = 'number' then floor((new.state->>'hearts')::numeric)::int else oh end;
  ors := case when tg_op = 'UPDATE' and jsonb_typeof(old.state->'round') = 'number' then (old.state->>'round')::int else 0 end;
  nrs := case when jsonb_typeof(new.state->'round') = 'number' then (new.state->>'round')::int else 0 end;
  if tg_op = 'UPDATE' and (old.state->'hd'->>'d') = td and jsonb_typeof(old.state->'hd'->'n') = 'number' then cnt := (old.state->'hd'->>'n')::int; end if;
  if tg_op = 'UPDATE' and nrs = ors then
    for u in select x from jsonb_object_keys(case when jsonb_typeof(new.state->'ans') = 'object' then new.state->'ans' else '{}' end) x loop
      if u <> me and (new.state->'ans'->u) is distinct from (old.state->'ans'->u) then raise exception 'not_yours'; end if;
    end loop;
  end if;
  if nh = oh + 1 and tg_op = 'UPDATE' and nrs = ors + 1 and cnt < 20 then
    for u in select m.user_id::text from members m where m.couple_id = new.couple_id loop
      n := n + 1; b := old.state->'ans'->u;
      if b is null or (b->>'r') is distinct from ors::text then n := -99; end if;
      if a is null then a := b; elsif (a->>'c') is distinct from (b->>'c') then n := -99; end if;
    end loop;
    ok := n = 2;
  end if;
  if nh <> oh and not ok then nh := oh; end if;
  new.state := jsonb_set(new.state, '{hearts}', to_jsonb(nh));
  new.state := jsonb_set(new.state, '{hd}', jsonb_build_object('d', td, 'n', cnt + case when ok then 1 else 0 end));
  return new;
end $$;
drop trigger if exists moqi_guard on public.game_state;
create trigger moqi_guard before insert or update of state on public.game_state for each row execute function public.moqi_guard();
revoke all on function public.moqi_guard() from public, anon, authenticated;

-- 打開小窩簽到：兩個人當天都來了 +2；連續 7 天（7、14、21…天）再 +5
create or replace function public.lv_checkin() returns json
language plpgsql security definer set search_path = public as $$
declare cid uuid := my_couple(); td date := lv_today(); both_ boolean; got int := 0; streak int := 0; d date; seven boolean := false;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if cid is null then return json_build_object('ok', false); end if;
  insert into lv_checkin values (cid, td, auth.uid()) on conflict do nothing;
  both_ := (select count(distinct user_id) from lv_checkin where couple_id = cid and day = td) >= 2
       and (select count(*) from members where couple_id = cid) >= 2;
  if both_ then
    insert into lv_bonus (couple_id, day, kind, n) values (cid, td, 'both', 2) on conflict do nothing;
    if found then perform lv_add(cid, 2); got := 2; end if;
    -- 連續幾天兩個人都有來
    d := td; while exists (select 1 from lv_bonus where couple_id = cid and day = d and kind = 'both') loop streak := streak + 1; d := d - 1; exit when streak > 400; end loop;
    if streak >= 7 and streak % 7 = 0 then
      insert into lv_bonus (couple_id, day, kind, n) values (cid, td, 'week', 5) on conflict do nothing;
      if found then perform lv_add(cid, 5); got := got + 5; seven := true; end if;
    end if;
  end if;
  return json_build_object('ok', true, 'both', both_, 'got', got, 'streak', streak, 'week', seven);
end $$;
revoke all on function public.lv_checkin() from public, anon;
grant execute on function public.lv_checkin() to authenticated;

-- 一起玩遊戲：每次 +1，每天最多 3
create or replace function public.lv_play(p_game text) returns json
language plpgsql security definer set search_path = public as $$
declare cid uuid := my_couple(); td date := lv_today(); c int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if cid is null or (select count(*) from members where couple_id = cid) < 2 then return json_build_object('ok', false); end if;
  insert into lv_bonus (couple_id, day, kind, n) values (cid, td, 'play', 0) on conflict do nothing;
  update lv_bonus set n = n + 1 where couple_id = cid and day = td and kind = 'play' and n < 3 returning n into c;
  if c is null then return json_build_object('ok', false, 'full', true); end if;
  perform lv_add(cid, 1);
  return json_build_object('ok', true, 'n', c);
end $$;
revoke all on function public.lv_play(text) from public, anon;
grant execute on function public.lv_play(text) to authenticated;

-- 查今天拿了多少（給畫面顯示）
create or replace function public.lv_status() returns json
language plpgsql security definer set search_path = public as $$
declare cid uuid := my_couple(); td date := lv_today(); st jsonb; streak int := 0; d date := lv_today();
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select state into st from game_state where couple_id = cid and game = 'moqi';
  if not exists (select 1 from lv_bonus where couple_id = cid and day = td and kind = 'both') then d := td - 1; end if;
  while exists (select 1 from lv_bonus where couple_id = cid and day = d and kind = 'both') loop streak := streak + 1; d := d - 1; exit when streak > 400; end loop;
  return json_build_object(
    'moqi', case when st->'hd'->>'d' = td::text then coalesce((st->'hd'->>'n')::int, 0) else 0 end,
    'both', exists (select 1 from lv_bonus where couple_id = cid and day = td and kind = 'both'),
    'play', coalesce((select n from lv_bonus where couple_id = cid and day = td and kind = 'play'), 0),
    'streak', streak);
end $$;
revoke all on function public.lv_status() from public, anon;
grant execute on function public.lv_status() to authenticated;
revoke all on function public.lv_today() from public, anon;

select '親密小魚乾每日上限＋簽到、一起玩、連續簽到 已加上' as result;

-- ======================== update_51_ckcard.sql ========================
-- 首頁「今日簽到」小卡：多回傳今天誰已經來過
-- 查今天拿了多少（給畫面顯示）
create or replace function public.lv_status() returns json
language plpgsql security definer set search_path = public as $$
declare cid uuid := my_couple(); td date := lv_today(); st jsonb; streak int := 0; d date := lv_today();
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select state into st from game_state where couple_id = cid and game = 'moqi';
  if not exists (select 1 from lv_bonus where couple_id = cid and day = td and kind = 'both') then d := td - 1; end if;
  while exists (select 1 from lv_bonus where couple_id = cid and day = d and kind = 'both') loop streak := streak + 1; d := d - 1; exit when streak > 400; end loop;
  return json_build_object(
    'moqi', case when st->'hd'->>'d' = td::text then coalesce((st->'hd'->>'n')::int, 0) else 0 end,
    'both', exists (select 1 from lv_bonus where couple_id = cid and day = td and kind = 'both'),
    'play', coalesce((select n from lv_bonus where couple_id = cid and day = td and kind = 'play'), 0),
    'streak', streak,
    'in', coalesce((select json_agg(user_id) from lv_checkin where couple_id = cid and day = td), '[]'::json));
end $$;
revoke all on function public.lv_status() from public, anon;
grant execute on function public.lv_status() to authenticated;
select '今日簽到小卡 已加上' as result;

-- ======================== update_52_family.sql ========================
-- 喵喵小窩 更新 52：家人模式（最多 6 個人）
--  1. 小窩是「家人模式」時，最多可以 6 個人加入（其他模式還是 2 個人）
--  2. 家人模式每一對家人的雙人遊戲存檔分開存，所以遊戲存檔的數量上限放寬到 300

-- 1. 加入別人的小窩（沿用更新 22，只改人數上限）
create or replace function public.join_couple(p_code text, p_name text, p_cat text) returns json
language plpgsql security definer set search_path = public as $$
declare v_cid uuid; v_code text; v_n int; v_old uuid; v_max int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if (select count(*) from join_fails where user_id = auth.uid() and at > now() - interval '1 hour') >= 10 then raise exception 'too_many_tries'; end if;
  select id, code into v_cid, v_code from couples where code = upper(trim(p_code));
  if v_cid is null then
    insert into join_fails(user_id) values (auth.uid());
    delete from join_fails where at < now() - interval '1 day';
    return json_build_object('error', 'code_not_found');
  end if;
  v_max := case when (select g.state->>'mode' from game_state g where g.couple_id = v_cid and g.game = 'room') = 'family' then 6 else 2 end;
  delete from members where couple_id = v_cid and name = left(p_name, 10) and user_id <> auth.uid();
  select count(*) into v_n from members where couple_id = v_cid and user_id <> auth.uid();
  if v_n >= v_max then raise exception 'full'; end if;
  select couple_id into v_old from members where user_id = auth.uid();
  insert into members(user_id, couple_id, name, cat) values (auth.uid(), v_cid, left(p_name, 10), left(coalesce(p_cat, 'orange'), 20))
    on conflict (user_id) do update set couple_id = excluded.couple_id, name = excluded.name, cat = excluded.cat, updated_at = now();
  if v_old is not null and v_old <> v_cid then
    delete from couples c where c.id = v_old and not coalesce(c.is_owner, false)
      and not exists (select 1 from members m where m.couple_id = c.id);
  end if;
  return json_build_object('couple_id', v_cid, 'code', v_code);
end $$;
revoke all on function public.join_couple(text, text, text) from anon, public;
grant execute on function public.join_couple(text, text, text) to authenticated;

-- 2. 存遊戲（沿用更新 19，家人模式的存檔數量上限 300）
create or replace function public.cas_state(p_game text, p_version int, p_state jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare v_cid uuid := public.my_couple(); v int; v_old jsonb; v_lim int;
begin
  if v_cid is null then raise exception 'no_couple'; end if;
  if p_game is null or p_game !~ '^[A-Za-z0-9_:-]{1,40}$' then raise exception 'bad_game'; end if;
  if octet_length(p_state::text) > 20000 then raise exception 'too_big'; end if;
  if p_version = 0 then
    if exists (select 1 from game_state where couple_id = v_cid and game = p_game) then return null; end if;
    v_lim := case when (select g.state->>'mode' from game_state g where g.couple_id = v_cid and g.game = 'room') = 'family' then 300 else 80 end;
    if (select count(*) from game_state where couple_id = v_cid) >= v_lim then raise exception 'too_many_games'; end if;
    p_state := guard_state(p_game, '{}'::jsonb, p_state);
    insert into game_state(couple_id, game, version, state) values (v_cid, p_game, 1, p_state)
      on conflict do nothing returning version into v;
  else
    select state into v_old from game_state where couple_id = v_cid and game = p_game and version = p_version;
    if not found then return null; end if;
    p_state := guard_state(p_game, v_old, p_state);
    update game_state set state = p_state, version = version + 1, updated_at = now()
      where couple_id = v_cid and game = p_game and version = p_version returning version into v;
  end if;
  return v;
end $$;
revoke all on function public.cas_state(text, int, jsonb) from anon, public;
grant execute on function public.cas_state(text, int, jsonb) to authenticated;

select '家人模式：最多 6 個人可以加入' as result;

-- ======================== update_53_family_leave.sql ========================
-- 喵喵小窩 更新 53：家人模式的安全設定
--  1. 家裡超過 2 個人時，不能一個人把整個小窩刪掉（避免有人不小心或故意把全家的紀錄清光）
--  2. 改成可以「離開這個家」：只有自己離開，其他人的聊天和紀錄都留著

create or replace function public.delete_my_couple() returns void
language plpgsql security definer set search_path = public as $$
declare c uuid := public.my_couple();
begin
  if c is null then return; end if;
  if (select count(*) from members where couple_id = c) > 2 then raise exception 'family_leave_instead'; end if;
  delete from public.couples where id = c;
end $$;
revoke all on function public.delete_my_couple() from public, anon;
grant execute on function public.delete_my_couple() to authenticated;

create or replace function public.leave_couple() returns void
language plpgsql security definer set search_path = public as $$
declare c uuid := public.my_couple();
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if c is null then return; end if;
  delete from push_subs where user_id = auth.uid();
  delete from members where user_id = auth.uid();
  -- 最後一個人離開的話，整個小窩就刪掉（站長的小窩不刪）
  delete from couples x where x.id = c and not coalesce(x.is_owner, false)
    and not exists (select 1 from members m where m.couple_id = x.id);
end $$;
revoke all on function public.leave_couple() from public, anon;
grant execute on function public.leave_couple() to authenticated;

select '家人模式：可以離開這個家，人多時不能一個人刪掉整個小窩' as result;

-- ======================== update_54_stackrank.sql ========================
-- 喵喵小窩 更新 54：疊貓貓全站排行榜（每個人自己排，不管是什麼模式的小窩）
--  1. stack_rank()：前 30 名＋自己的名次，名字只給第一個字
--  2. 防作弊：分數不可能比「層數 × 2」還高、層數最多 400；破紀錄時遊玩次數一定要 +1

create or replace function public.stack_rank() returns json
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); res json;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  with x as (
    select m.user_id, m.name, m.cat, least((e.value)::bigint, 99999)::int as best,
      case when (g.state->'floors'->>e.key) ~ '^[0-9]{1,6}$' then (g.state->'floors'->>e.key)::int else 0 end as fl
    from game_state g
    cross join lateral jsonb_each_text(case when jsonb_typeof(g.state->'best') = 'object' then g.state->'best' else '{}'::jsonb end) e
    join members m on m.user_id::text = e.key and m.couple_id = g.couple_id
    where g.game = 'catstack' and e.value ~ '^[0-9]{1,6}$'
  ), r as (select *, rank() over (order by best desc, fl desc) as rk from x where best > 0)
  select json_build_object(
    'top', coalesce((select json_agg(json_build_object('rk', rk, 'best', best, 'fl', fl, 'me', user_id = me,
        'name', case when user_id = me then name else left(name, 1) || '＊' end, 'cat', cat) order by rk, user_id)
      from (select * from r order by rk, user_id limit 30) t), '[]'::json),
    'mine', (select json_build_object('rk', rk, 'best', best, 'fl', fl) from r where user_id = me))
  into res;
  return res;
end $$;
revoke all on function public.stack_rank() from public, anon;
grant execute on function public.stack_rank() to authenticated;

create or replace function public.catstack_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare me text := auth.uid()::text; ob int := 0; nb int; ofl int := 0; nf int; op int := 0; np int;
begin
  if new.game <> 'catstack' or jsonb_typeof(new.state) <> 'object' then return new; end if;
  if auth.uid() is null then return new; end if;
  if tg_op = 'UPDATE' then
    if (old.state->'best'->>me) ~ '^[0-9]{1,9}$' then ob := (old.state->'best'->>me)::int; end if;
    if (old.state->'floors'->>me) ~ '^[0-9]{1,9}$' then ofl := (old.state->'floors'->>me)::int; end if;
    if (old.state->'plays'->>me) ~ '^[0-9]{1,9}$' then op := (old.state->'plays'->>me)::int; end if;
  end if;
  nb := case when (new.state->'best'->>me) ~ '^[0-9]{1,9}$' then (new.state->'best'->>me)::int else ob end;
  nf := case when (new.state->'floors'->>me) ~ '^[0-9]{1,9}$' then (new.state->'floors'->>me)::int else ofl end;
  np := case when (new.state->'plays'->>me) ~ '^[0-9]{1,9}$' then (new.state->'plays'->>me)::int else op end;
  -- 層數不能亂跳：只能在有玩一局（次數 +1）的時候變高，而且最多 400 層
  if nf <> ofl and not (nf > ofl and np = op + 1 and nf <= 400) then nf := ofl; end if;
  -- 分數一樣只能在玩一局的時候變高，而且不可能比 層數 × 2 還多
  if nb <> ob and not (nb > ob and np = op + 1 and nb <= 2 * greatest(nf, 1)) then nb := ob; end if;
  if np < op then np := op; end if;
  new.state := jsonb_set(jsonb_set(jsonb_set(new.state, '{best}', coalesce(case when jsonb_typeof(new.state->'best') = 'object' then new.state->'best' end, '{}'::jsonb)),
    '{floors}', coalesce(case when jsonb_typeof(new.state->'floors') = 'object' then new.state->'floors' end, '{}'::jsonb)),
    '{plays}', coalesce(case when jsonb_typeof(new.state->'plays') = 'object' then new.state->'plays' end, '{}'::jsonb));
  new.state := jsonb_set(new.state, array['best', me], to_jsonb(nb));
  new.state := jsonb_set(new.state, array['floors', me], to_jsonb(nf));
  new.state := jsonb_set(new.state, array['plays', me], to_jsonb(np));
  return new;
end $$;
drop trigger if exists catstack_guard on public.game_state;
create trigger catstack_guard before insert or update of state on public.game_state for each row execute function public.catstack_guard();
revoke all on function public.catstack_guard() from public, anon, authenticated;

select '疊貓貓排行榜開好了' as result;

-- ======================== update_55_runrank.sql ========================
-- 喵喵小窩 更新 55：喵喵大逃亡全站排行榜（每個人自己排，不管是什麼模式的小窩）
--  1. run_rank()：前 30 名＋自己的名次，名字只給第一個字
--  2. 防作弊：分數只有在跑完一局（次數 +1）時才能變高，最多 50000 分

create or replace function public.run_rank() returns json
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); res json;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  with x as (
    select m.user_id, m.name, m.cat, least((e.value)::bigint, 99999)::int as best
    from game_state g
    cross join lateral jsonb_each_text(case when jsonb_typeof(g.state->'best') = 'object' then g.state->'best' else '{}'::jsonb end) e
    join members m on m.user_id::text = e.key and m.couple_id = g.couple_id
    where g.game = 'runaway' and e.value ~ '^[0-9]{1,6}$'
  ), r as (select *, rank() over (order by best desc) as rk from x where best > 0)
  select json_build_object(
    'top', coalesce((select json_agg(json_build_object('rk', rk, 'best', best, 'me', user_id = me,
        'name', case when user_id = me then name else left(name, 1) || '＊' end, 'cat', cat) order by rk, user_id)
      from (select * from r order by rk, user_id limit 30) t), '[]'::json),
    'mine', (select json_build_object('rk', rk, 'best', best) from r where user_id = me))
  into res;
  return res;
end $$;
revoke all on function public.run_rank() from public, anon;
grant execute on function public.run_rank() to authenticated;

create or replace function public.runaway_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare me text := auth.uid()::text; ob int := 0; nb int; op int := 0; np int;
begin
  if new.game <> 'runaway' or jsonb_typeof(new.state) <> 'object' then return new; end if;
  if auth.uid() is null then return new; end if;
  if tg_op = 'UPDATE' then
    if (old.state->'best'->>me) ~ '^[0-9]{1,9}$' then ob := (old.state->'best'->>me)::int; end if;
    if (old.state->'runs'->>me) ~ '^[0-9]{1,9}$' then op := (old.state->'runs'->>me)::int; end if;
  end if;
  nb := case when (new.state->'best'->>me) ~ '^[0-9]{1,9}$' then (new.state->'best'->>me)::int else ob end;
  np := case when (new.state->'runs'->>me) ~ '^[0-9]{1,9}$' then (new.state->'runs'->>me)::int else op end;
  if nb <> ob and not (nb > ob and np = op + 1 and nb <= 50000) then nb := ob; end if;
  if np < op then np := op; end if;
  new.state := jsonb_set(jsonb_set(new.state, '{best}', coalesce(case when jsonb_typeof(new.state->'best') = 'object' then new.state->'best' end, '{}'::jsonb)),
    '{runs}', coalesce(case when jsonb_typeof(new.state->'runs') = 'object' then new.state->'runs' end, '{}'::jsonb));
  new.state := jsonb_set(new.state, array['best', me], to_jsonb(nb));
  new.state := jsonb_set(new.state, array['runs', me], to_jsonb(np));
  return new;
end $$;
drop trigger if exists runaway_guard on public.game_state;
create trigger runaway_guard before insert or update of state on public.game_state for each row execute function public.runaway_guard();
revoke all on function public.runaway_guard() from public, anon, authenticated;

select '喵喵大逃亡排行榜開好了' as result;

-- ======================== update_56_rank_wc.sql ========================
-- 喵喵小窩 更新 56：排行榜也顯示每一對選的 Lv40 翅膀顏色

create or replace function public.lv_rank() returns json
language plpgsql security definer set search_path = public as $$
declare cid uuid := my_couple(); md text; res json;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if cid is null then raise exception 'not_member'; end if;
  md := coalesce((select state->>'mode' from game_state where couple_id = cid and game = 'room'), 'couple');
  with x as (
    select g.couple_id, case when jsonb_typeof(g.state->'hearts') = 'number' then least(floor((g.state->>'hearts')::numeric), 99999999)::int else 0 end as h
    from game_state g join couples c on c.id = g.couple_id and not coalesce(c.is_owner, false)
    where g.game = 'moqi'
      and coalesce((select r.state->>'mode' from game_state r where r.couple_id = g.couple_id and r.game = 'room'), 'couple') = md
      and (select count(*) from members m where m.couple_id = g.couple_id) = 2
  ), r as (select couple_id, h, rank() over (order by h desc) as rk from x where h > 0)
  select json_build_object('mode', md, 'total', (select count(*) from r),
    'owner', coalesce((select is_owner from couples where id = cid), false),
    'top', coalesce((select json_agg(json_build_object('rk', t.rk, 'h', t.h, 'me', t.couple_id = cid,
        'wing', (select case when w.state->>'wing' = 'devil' then 'devil' else 'angel' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'wc', (select case when w.state->>'wc' in ('gold','pink','galaxy','mint','rainbow') then w.state->>'wc' else 'gold' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'who', (select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat) order by m.created_at) from members m where m.couple_id = t.couple_id))
        order by t.rk, t.couple_id) from (select * from r order by rk, couple_id limit 30) t), '[]'::json),
    'mine', (select json_build_object('rk', rk, 'h', h) from r where couple_id = cid))
  into res;
  return res;
end $$;
revoke all on function public.lv_rank() from public, anon;
grant execute on function public.lv_rank() to authenticated;

select '排行榜會顯示 Lv40 翅膀的顏色了' as result;

-- ======================== update_57_solo_lv.sql ========================
-- 喵喵小窩 更新 57：單人模式也能升等級、拿稱號和翅膀
--  1. 單人小窩每天打開 +2、連續 7 天再 +5（原本要兩個人都來）
--  2. 單人小窩玩遊戲 +1（每天最多 3 次）
--  3. 單人模式也有自己的等級排行榜（只跟單人小窩比）

create or replace function public.lv_checkin() returns json
language plpgsql security definer set search_path = public as $$
declare cid uuid := my_couple(); solo boolean; td date := lv_today(); both_ boolean; got int := 0; streak int := 0; d date; seven boolean := false;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if cid is null then return json_build_object('ok', false); end if;
  insert into lv_checkin values (cid, td, auth.uid()) on conflict do nothing;
  -- 單人模式（只有一個人的單人小窩）：自己來了就算
  solo := coalesce((select state->>'mode' from game_state where couple_id = cid and game = 'room'), 'couple') = 'solo'
       and (select count(*) from members where couple_id = cid) = 1;
  both_ := solo or ((select count(distinct user_id) from lv_checkin where couple_id = cid and day = td) >= 2
       and (select count(*) from members where couple_id = cid) >= 2);
  if both_ then
    insert into lv_bonus (couple_id, day, kind, n) values (cid, td, 'both', 2) on conflict do nothing;
    if found then perform lv_add(cid, 2); got := 2; end if;
    -- 連續幾天兩個人都有來
    d := td; while exists (select 1 from lv_bonus where couple_id = cid and day = d and kind = 'both') loop streak := streak + 1; d := d - 1; exit when streak > 400; end loop;
    if streak >= 7 and streak % 7 = 0 then
      insert into lv_bonus (couple_id, day, kind, n) values (cid, td, 'week', 5) on conflict do nothing;
      if found then perform lv_add(cid, 5); got := got + 5; seven := true; end if;
    end if;
  end if;
  return json_build_object('ok', true, 'both', both_, 'got', got, 'streak', streak, 'week', seven);
end $$;
revoke all on function public.lv_checkin() from public, anon;
grant execute on function public.lv_checkin() to authenticated;

create or replace function public.lv_play(p_game text) returns json
language plpgsql security definer set search_path = public as $$
declare cid uuid := my_couple(); td date := lv_today(); c int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if cid is null then return json_build_object('ok', false); end if;
  if (select count(*) from members where couple_id = cid) < 2
     and coalesce((select state->>'mode' from game_state where couple_id = cid and game = 'room'), 'couple') <> 'solo' then return json_build_object('ok', false); end if;
  insert into lv_bonus (couple_id, day, kind, n) values (cid, td, 'play', 0) on conflict do nothing;
  update lv_bonus set n = n + 1 where couple_id = cid and day = td and kind = 'play' and n < 3 returning n into c;
  if c is null then return json_build_object('ok', false, 'full', true); end if;
  perform lv_add(cid, 1);
  return json_build_object('ok', true, 'n', c);
end $$;
revoke all on function public.lv_play(text) from public, anon;
grant execute on function public.lv_play(text) to authenticated;

create or replace function public.lv_rank() returns json
language plpgsql security definer set search_path = public as $$
declare cid uuid := my_couple(); md text; res json;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if cid is null then raise exception 'not_member'; end if;
  md := coalesce((select state->>'mode' from game_state where couple_id = cid and game = 'room'), 'couple');
  with x as (
    select g.couple_id, case when jsonb_typeof(g.state->'hearts') = 'number' then least(floor((g.state->>'hearts')::numeric), 99999999)::int else 0 end as h
    from game_state g join couples c on c.id = g.couple_id and not coalesce(c.is_owner, false)
    where g.game = 'moqi'
      and coalesce((select r.state->>'mode' from game_state r where r.couple_id = g.couple_id and r.game = 'room'), 'couple') = md
      and (select count(*) from members m where m.couple_id = g.couple_id) = case when md = 'solo' then 1 else 2 end
  ), r as (select couple_id, h, rank() over (order by h desc) as rk from x where h > 0)
  select json_build_object('mode', md, 'total', (select count(*) from r),
    'owner', coalesce((select is_owner from couples where id = cid), false),
    'top', coalesce((select json_agg(json_build_object('rk', t.rk, 'h', t.h, 'me', t.couple_id = cid,
        'wing', (select case when w.state->>'wing' = 'devil' then 'devil' else 'angel' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'wc', (select case when w.state->>'wc' in ('gold','pink','galaxy','mint','rainbow') then w.state->>'wc' else 'gold' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'who', (select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat) order by m.created_at) from members m where m.couple_id = t.couple_id))
        order by t.rk, t.couple_id) from (select * from r order by rk, couple_id limit 30) t), '[]'::json),
    'mine', (select json_build_object('rk', rk, 'h', h) from r where couple_id = cid))
  into res;
  return res;
end $$;
revoke all on function public.lv_rank() from public, anon;
grant execute on function public.lv_rank() to authenticated;

select '單人模式也能升等級了' as result;

-- ======================== update_58_family_lv.sql ========================
-- 喵喵小窩 更新 58：家人模式的等級
--  1. 3 個人以上的家，全家當天都打開小窩再 +3（原本的「兩個人都來 +2」照舊）
--  2. 家人模式也有自己的等級排行榜（2～6 個人的家都能上榜）

create or replace function public.lv_checkin() returns json
language plpgsql security definer set search_path = public as $$
declare cid uuid := my_couple(); solo boolean; nm int; allc boolean := false; td date := lv_today(); both_ boolean; got int := 0; streak int := 0; d date; seven boolean := false;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if cid is null then return json_build_object('ok', false); end if;
  insert into lv_checkin values (cid, td, auth.uid()) on conflict do nothing;
  -- 單人模式（只有一個人的單人小窩）：自己來了就算
  solo := coalesce((select state->>'mode' from game_state where couple_id = cid and game = 'room'), 'couple') = 'solo'
       and (select count(*) from members where couple_id = cid) = 1;
  both_ := solo or ((select count(distinct user_id) from lv_checkin where couple_id = cid and day = td) >= 2
       and (select count(*) from members where couple_id = cid) >= 2);
  if both_ then
    insert into lv_bonus (couple_id, day, kind, n) values (cid, td, 'both', 2) on conflict do nothing;
    if found then perform lv_add(cid, 2); got := 2; end if;
    -- 連續幾天兩個人都有來
    d := td; while exists (select 1 from lv_bonus where couple_id = cid and day = d and kind = 'both') loop streak := streak + 1; d := d - 1; exit when streak > 400; end loop;
    -- 家人模式：3 個人以上的家，全家今天都來了再 +3
    nm := (select count(*) from members where couple_id = cid);
    if nm >= 3 and (select count(distinct l.user_id) from lv_checkin l join members m on m.user_id = l.user_id and m.couple_id = cid where l.couple_id = cid and l.day = td) >= nm then
      insert into lv_bonus (couple_id, day, kind, n) values (cid, td, 'all', 3) on conflict do nothing;
      if found then perform lv_add(cid, 3); got := got + 3; allc := true; end if;
    end if;
    if streak >= 7 and streak % 7 = 0 then
      insert into lv_bonus (couple_id, day, kind, n) values (cid, td, 'week', 5) on conflict do nothing;
      if found then perform lv_add(cid, 5); got := got + 5; seven := true; end if;
    end if;
  end if;
  return json_build_object('ok', true, 'both', both_, 'got', got, 'streak', streak, 'week', seven, 'all', allc);
end $$;
revoke all on function public.lv_checkin() from public, anon;
grant execute on function public.lv_checkin() to authenticated;

create or replace function public.lv_rank() returns json
language plpgsql security definer set search_path = public as $$
declare cid uuid := my_couple(); md text; res json;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if cid is null then raise exception 'not_member'; end if;
  md := coalesce((select state->>'mode' from game_state where couple_id = cid and game = 'room'), 'couple');
  with x as (
    select g.couple_id, case when jsonb_typeof(g.state->'hearts') = 'number' then least(floor((g.state->>'hearts')::numeric), 99999999)::int else 0 end as h
    from game_state g join couples c on c.id = g.couple_id and not coalesce(c.is_owner, false)
    where g.game = 'moqi'
      and coalesce((select r.state->>'mode' from game_state r where r.couple_id = g.couple_id and r.game = 'room'), 'couple') = md
      and (select count(*) from members m where m.couple_id = g.couple_id) between case when md = 'solo' then 1 else 2 end and case when md = 'family' then 6 when md = 'solo' then 1 else 2 end
  ), r as (select couple_id, h, rank() over (order by h desc) as rk from x where h > 0)
  select json_build_object('mode', md, 'total', (select count(*) from r),
    'owner', coalesce((select is_owner from couples where id = cid), false),
    'top', coalesce((select json_agg(json_build_object('rk', t.rk, 'h', t.h, 'me', t.couple_id = cid,
        'wing', (select case when w.state->>'wing' = 'devil' then 'devil' else 'angel' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'wc', (select case when w.state->>'wc' in ('gold','pink','galaxy','mint','rainbow') then w.state->>'wc' else 'gold' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'who', (select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat) order by m.created_at) from members m where m.couple_id = t.couple_id))
        order by t.rk, t.couple_id) from (select * from r order by rk, couple_id limit 30) t), '[]'::json),
    'mine', (select json_build_object('rk', rk, 'h', h) from r where couple_id = cid))
  into res;
  return res;
end $$;
revoke all on function public.lv_rank() from public, anon;
grant execute on function public.lv_rank() to authenticated;

select '家人模式的等級和排行榜好了' as result;

-- ======================== update_59_rank_dc.sql ========================
-- 喵喵小窩 更新 59：排行榜也顯示每一對選的 Lv40 惡魔翅膀顏色

create or replace function public.lv_rank() returns json
language plpgsql security definer set search_path = public as $$
declare cid uuid := my_couple(); md text; res json;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if cid is null then raise exception 'not_member'; end if;
  md := coalesce((select state->>'mode' from game_state where couple_id = cid and game = 'room'), 'couple');
  with x as (
    select g.couple_id, case when jsonb_typeof(g.state->'hearts') = 'number' then least(floor((g.state->>'hearts')::numeric), 99999999)::int else 0 end as h
    from game_state g join couples c on c.id = g.couple_id and not coalesce(c.is_owner, false)
    where g.game = 'moqi'
      and coalesce((select r.state->>'mode' from game_state r where r.couple_id = g.couple_id and r.game = 'room'), 'couple') = md
      and (select count(*) from members m where m.couple_id = g.couple_id) between case when md = 'solo' then 1 else 2 end and case when md = 'family' then 6 when md = 'solo' then 1 else 2 end
  ), r as (select couple_id, h, rank() over (order by h desc) as rk from x where h > 0)
  select json_build_object('mode', md, 'total', (select count(*) from r),
    'owner', coalesce((select is_owner from couples where id = cid), false),
    'top', coalesce((select json_agg(json_build_object('rk', t.rk, 'h', t.h, 'me', t.couple_id = cid,
        'wing', (select case when w.state->>'wing' = 'devil' then 'devil' else 'angel' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'wc', (select case when w.state->>'wc' in ('gold','pink','galaxy','mint','rainbow') then w.state->>'wc' else 'gold' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'dc', (select case when w.state->>'dc' in ('red','purple','blue','gold','pink','green') then w.state->>'dc' else 'red' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'who', (select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat) order by m.created_at) from members m where m.couple_id = t.couple_id))
        order by t.rk, t.couple_id) from (select * from r order by rk, couple_id limit 30) t), '[]'::json),
    'mine', (select json_build_object('rk', rk, 'h', h) from r where couple_id = cid))
  into res;
  return res;
end $$;
revoke all on function public.lv_rank() from public, anon;
grant execute on function public.lv_rank() to authenticated;

select '排行榜會顯示惡魔翅膀的顏色了' as result;

-- ======================== update_60_owner_show.sql ========================
-- 喵喵小窩 更新 60：讓大家看得到「站長小窩」的稱號（只給稱號、翅膀和貓咪顏色，不給名字和其他資料；站長小窩一樣不參加排名）

create or replace function public.owner_show() returns json
language plpgsql security definer set search_path = public as $$
declare res json;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select json_build_object(
    'h', least(coalesce(case when jsonb_typeof(m.state->'hearts') = 'number' then floor((m.state->>'hearts')::numeric)::bigint end, 0), 99999999),
    'mode', coalesce(case when r.state->>'mode' in ('couple','bestie','bro','family','solo') then r.state->>'mode' end, 'couple'),
    'wing', case when r.state->>'wing' = 'devil' then 'devil' else 'angel' end,
    'wc', case when r.state->>'wc' in ('gold','pink','galaxy','mint','rainbow') then r.state->>'wc' else 'gold' end,
    'dc', case when r.state->>'dc' in ('red','purple','blue','gold','pink','green') then r.state->>'dc' else 'red' end,
    'cats', (select coalesce(json_agg(left(mm.cat, 20) order by mm.created_at), '[]'::json) from members mm where mm.couple_id = c.id))
  into res
  from couples c
  left join game_state m on m.couple_id = c.id and m.game = 'moqi'
  left join game_state r on r.couple_id = c.id and r.game = 'room'
  where coalesce(c.is_owner, false)
  order by coalesce(case when jsonb_typeof(m.state->'hearts') = 'number' then (m.state->>'hearts')::numeric end, 0) desc
  limit 1;
  return res;
end $$;
revoke all on function public.owner_show() from public, anon;
grant execute on function public.owner_show() to authenticated;

select '大家看得到站長小窩的稱號了' as result;

-- ======================== update_61_week_rank.sql ========================
-- 喵喵小窩 更新 61：本週排行榜
--  1. lv_week：每個小窩「這個禮拜」拿到幾條小魚乾（每週一 00:00 台灣時間重新開始）
--  2. 小魚乾變多的時候自動記到這週（在 SQL 編輯器手動改的不算，所以站長送的不會灌進排行）
--  3. lv_rank_week()：照這週拿到的數量排名（一樣只跟同模式比、站長小窩不參加）

create table if not exists public.lv_week (couple_id uuid not null references public.couples(id) on delete cascade, wk date not null, n int not null default 0, primary key (couple_id, wk));
alter table public.lv_week enable row level security;
revoke all on public.lv_week from anon, authenticated;

create or replace function public.lv_wk() returns date language sql stable as $$ select date_trunc('week', now() at time zone 'Asia/Taipei')::date $$;

create or replace function public.lv_week_track() returns trigger
language plpgsql security definer set search_path = public as $$
declare oh numeric := 0; nh numeric := 0; d int;
begin
  if new.game <> 'moqi' then return new; end if;
  if auth.uid() is null then return new; end if;
  if tg_op = 'UPDATE' and jsonb_typeof(old.state->'hearts') = 'number' then oh := (old.state->>'hearts')::numeric; end if;
  if jsonb_typeof(new.state->'hearts') = 'number' then nh := (new.state->>'hearts')::numeric; end if;
  d := least(floor(nh - oh), 1000)::int;
  if d > 0 then
    insert into lv_week (couple_id, wk, n) values (new.couple_id, lv_wk(), d)
      on conflict (couple_id, wk) do update set n = lv_week.n + excluded.n;
    if random() < 0.01 then delete from lv_week where wk < lv_wk() - 35; end if;
  end if;
  return new;
end $$;
drop trigger if exists lv_week_track on public.game_state;
create trigger lv_week_track after insert or update of state on public.game_state for each row execute function public.lv_week_track();
revoke all on function public.lv_week_track() from public, anon, authenticated;

create or replace function public.lv_rank_week() returns json
language plpgsql security definer set search_path = public as $$
declare cid uuid := my_couple(); md text; res json;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if cid is null then raise exception 'not_member'; end if;
  md := coalesce((select state->>'mode' from game_state where couple_id = cid and game = 'room'), 'couple');
  with x as (
    select g.couple_id, case when jsonb_typeof(g.state->'hearts') = 'number' then least(floor((g.state->>'hearts')::numeric), 99999999)::int else 0 end as tot,
      coalesce((select w.n from lv_week w where w.couple_id = g.couple_id and w.wk = lv_wk()), 0) as h
    from game_state g join couples c on c.id = g.couple_id and not coalesce(c.is_owner, false)
    where g.game = 'moqi'
      and coalesce((select r.state->>'mode' from game_state r where r.couple_id = g.couple_id and r.game = 'room'), 'couple') = md
      and (select count(*) from members m where m.couple_id = g.couple_id) between case when md = 'solo' then 1 else 2 end and case when md = 'family' then 6 when md = 'solo' then 1 else 2 end
  ), r as (select couple_id, h, tot, rank() over (order by h desc) as rk from x where h > 0)
  select json_build_object('mode', md, 'total', (select count(*) from r),
    'owner', coalesce((select is_owner from couples where id = cid), false),
    'wk', lv_wk(), 'top', coalesce((select json_agg(json_build_object('rk', t.rk, 'h', t.h, 'tot', t.tot, 'me', t.couple_id = cid,
        'wing', (select case when w.state->>'wing' = 'devil' then 'devil' else 'angel' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'wc', (select case when w.state->>'wc' in ('gold','pink','galaxy','mint','rainbow') then w.state->>'wc' else 'gold' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'dc', (select case when w.state->>'dc' in ('red','purple','blue','gold','pink','green') then w.state->>'dc' else 'red' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'who', (select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat) order by m.created_at) from members m where m.couple_id = t.couple_id))
        order by t.rk, t.couple_id) from (select * from r order by rk, couple_id limit 30) t), '[]'::json),
    'mine', (select json_build_object('rk', rk, 'h', h, 'tot', tot) from r where couple_id = cid))
  into res;
  return res;
end $$;
revoke all on function public.lv_rank_week() from public, anon;
grant execute on function public.lv_rank_week() to authenticated;

select '本週排行榜開好了' as result;

-- 限定禮物：收到「站長去充電」通知的人可以領「睡衣小貓」（11/30 前）
-- 用 小窩＋暱稱 記錄，換手機重新加入也還在
create table if not exists public.gift_got (
  couple_id uuid not null references public.couples on delete cascade,
  name text not null,
  k text not null,
  uid uuid,
  at timestamptz not null default now(),
  primary key (couple_id, name, k)
);
alter table public.gift_got enable row level security;

create or replace function public.gift_has(p_couple uuid, p_name text, p_uid uuid, p_k text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from gift_got where k = p_k and ((couple_id = p_couple and name = p_name) or uid = p_uid));
$$;

create or replace function public.claim_gift(p_k text) returns json
language plpgsql security definer set search_path = public as $$
declare m members;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select * into m from members where user_id = auth.uid();
  if m.user_id is null then return json_build_object('ok', false, 'reason', 'no_member'); end if;
  if p_k is distinct from 'pj' then return json_build_object('ok', false, 'reason', 'bad'); end if;
  if gift_has(m.couple_id, m.name, m.user_id, p_k) then return json_build_object('ok', true, 'new', false); end if;
  if now() >= timestamptz '2026-12-01 00:00:00+08' then return json_build_object('ok', false, 'reason', 'ended'); end if;
  insert into gift_got(couple_id, name, k, uid) values (m.couple_id, m.name, p_k, m.user_id) on conflict do nothing;
  return json_build_object('ok', true, 'new', true);
end $$;

create or replace function public.gift_me() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(distinct g.k), '[]'::json) from members m join gift_got g
    on (g.couple_id = m.couple_id and g.name = m.name) or g.uid = m.user_id
  where m.user_id = auth.uid();
$$;

-- 選貓的檢查：博士貓要填過問卷、壽星貓要領過、睡衣小貓要領過
create or replace function public.member_cat_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.cat = 'star' and (tg_op = 'INSERT' or old.cat is distinct from 'star')
     and not exists (select 1 from survey_resp where user_id = new.user_id and sid = 's1')
     and not exists (select 1 from survey_move m join survey_resp r on r.user_id = m.uid and r.sid = 's1' where m.couple_id = new.couple_id and m.name = new.name) then
    new.cat := case when tg_op = 'UPDATE' then old.cat else 'orange' end;
  end if;
  if new.cat ~ '^bd' and (tg_op = 'INSERT' or old.cat is distinct from new.cat)
     and (new.cat !~ '^bd[1-9]$'
       or (not exists (select 1 from bday_got where user_id = new.user_id and col = substr(new.cat, 3)::int)
       and not exists (select 1 from bday_move m join bday_got g on g.user_id = m.uid and g.col = substr(new.cat, 3)::int where m.couple_id = new.couple_id and m.name = new.name))) then
    new.cat := case when tg_op = 'UPDATE' then old.cat else 'orange' end;
  end if;
  if new.cat = 'pj' and (tg_op = 'INSERT' or old.cat is distinct from 'pj')
     and not gift_has(new.couple_id, new.name, new.user_id, 'pj') then
    new.cat := case when tg_op = 'UPDATE' then old.cat else 'orange' end;
  end if;
  return new;
end $$;

revoke all on function public.gift_has(uuid, text, uuid, text) from public, anon, authenticated;
revoke all on function public.member_cat_guard() from public, anon, authenticated;
revoke all on function public.claim_gift(text) from public, anon;
revoke all on function public.gift_me() from public, anon;
grant execute on function public.claim_gift(text) to authenticated;
grant execute on function public.gift_me() to authenticated;

-- 星星罐搬家：以前所有星星擠在一份存檔裡（上限 20KB），摺太多就送不出去也拆不了
-- 現在一顆星星存一列，摺幾千顆都沒問題；舊的星星會全部搬過來（包含拆過沒有）
create table if not exists public.star_jar (
  id bigserial primary key,
  couple_id uuid not null references public.couples on delete cascade,
  from_uid uuid not null,
  c text not null,
  m text not null default '',
  at bigint not null,
  seen boolean not null default false,
  unique (couple_id, from_uid, at)
);
create index if not exists star_jar_from on public.star_jar (couple_id, from_uid, id);
alter table public.star_jar enable row level security;   -- 只能透過下面的函式讀寫

-- 把某個小窩舊存檔裡的星星搬進表格（重複執行也不會重複）
create or replace function public.star_import_c(p_cid uuid) returns int
language plpgsql security definer set search_path = public as $$
declare st jsonb; k text; x jsonb; n int := 0;
begin
  select state into st from game_state where couple_id = p_cid and game = 'stars';
  if st is null or jsonb_typeof(st->'s') is distinct from 'object' then return 0; end if;
  for k in select jsonb_object_keys(st->'s') loop
    if k !~ '^[0-9a-fA-F-]{36}$' or jsonb_typeof(st->'s'->k) is distinct from 'array' then continue; end if;
    for x in select * from jsonb_array_elements(st->'s'->k) loop
      begin
        insert into star_jar(couple_id, from_uid, c, m, at, seen)
        values (p_cid, k::uuid,
          case when coalesce(x->>'c','') ~ '^#[0-9a-fA-F]{6}$' then x->>'c' else '#ffb3c6' end,
          left(coalesce(x->>'m',''), 40),
          coalesce((x->>'at')::bigint, (extract(epoch from now())*1000)::bigint),
          coalesce((x->>'seen')::boolean, false))
        on conflict (couple_id, from_uid, at) do nothing;
        n := n + 1;
      exception when others then null;
      end;
    end loop;
  end loop;
  update game_state set state = jsonb_build_object('v', 2, 'ping', (extract(epoch from now())*1000)::bigint),
    version = version + 1, updated_at = now() where couple_id = p_cid and game = 'stars';
  return n;
end $$;

create or replace function public.star_import() returns int
language plpgsql security definer set search_path = public as $$
declare v_cid uuid := my_couple();
begin
  if v_cid is null then raise exception 'no_couple'; end if;
  return star_import_c(v_cid);
end $$;

-- 摺一顆星星：每個人的罐子最多放 3000 顆（滿了可以刪掉舊的騰出空間），每天最多 500 顆防止洗版
create or replace function public.star_send(p_c text, p_m text) returns json
language plpgsql security definer set search_path = public as $$
declare v_cid uuid := my_couple(); v_today bigint; v_n int; v_at bigint; v_id bigint;
begin
  if v_cid is null then raise exception 'no_couple'; end if;
  if p_c is null or p_c !~ '^#[0-9a-fA-F]{6}$' then raise exception 'bad_color'; end if;
  v_today := (extract(epoch from date_trunc('day', now() at time zone 'Asia/Taipei') at time zone 'Asia/Taipei') * 1000)::bigint;
  select count(*) into v_n from star_jar where couple_id = v_cid and from_uid = auth.uid() and at >= v_today;
  if v_n >= 500 then raise exception 'too_many_today'; end if;
  if (select count(*) from star_jar where couple_id = v_cid and from_uid = auth.uid()) >= 3000 then raise exception 'jar_full'; end if;
  v_at := (extract(epoch from clock_timestamp()) * 1000)::bigint;
  loop
    begin
      insert into star_jar(couple_id, from_uid, c, m, at) values (v_cid, auth.uid(), p_c, left(coalesce(p_m, ''), 40), v_at) returning id into v_id;
      exit;
    exception when unique_violation then v_at := v_at + 1;
    end;
  end loop;
  return json_build_object('id', v_id, 'at', v_at, 'today', v_n);
end $$;

-- 罐子的樣子：兩邊各最近 50 顆（只有顏色）＋數量
create or replace function public.star_jar_get(p_with uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare v_cid uuid := my_couple(); v_today bigint;
begin
  if v_cid is null then raise exception 'no_couple'; end if;
  if p_with is not null and not exists (select 1 from members where couple_id = v_cid and user_id = p_with) then p_with := null; end if;
  v_today := (extract(epoch from date_trunc('day', now() at time zone 'Asia/Taipei') at time zone 'Asia/Taipei') * 1000)::bigint;
  return json_build_object(
    'mine', coalesce((select json_agg(json_build_object('c', c, 'seen', seen) order by id) from (select * from star_jar where couple_id = v_cid and from_uid = auth.uid() order by id desc limit 50) a), '[]'::json),
    'theirs', coalesce((select json_agg(json_build_object('c', c, 'seen', seen) order by id) from (select * from star_jar where couple_id = v_cid and from_uid = p_with order by id desc limit 50) b), '[]'::json),
    'mineN', (select count(*) from star_jar where couple_id = v_cid and from_uid = auth.uid()),
    'mineSeen', (select count(*) from star_jar where couple_id = v_cid and from_uid = auth.uid() and seen),
    'theirN', (select count(*) from star_jar where couple_id = v_cid and from_uid = p_with),
    'unread', (select count(*) from star_jar where couple_id = v_cid and from_uid = p_with and not seen),
    'today', (select count(*) from star_jar where couple_id = v_cid and from_uid = auth.uid() and at >= v_today),
    'cap', 3000);
end $$;

-- 拆一顆 ta 的星星（最舊的那顆沒拆過的）
create or replace function public.star_open(p_with uuid) returns json
language plpgsql security definer set search_path = public as $$
declare v_cid uuid := my_couple(); r star_jar;
begin
  if v_cid is null then raise exception 'no_couple'; end if;
  if p_with is null or p_with = auth.uid() or not exists (select 1 from members where couple_id = v_cid and user_id = p_with) then return null; end if;
  select * into r from star_jar where couple_id = v_cid and from_uid = p_with and not seen order by id limit 1 for update skip locked;
  if r.id is null then return null; end if;
  update star_jar set seen = true where id = r.id;
  return json_build_object('c', r.c, 'm', r.m, 'at', r.at);
end $$;

-- 看全部星星（一次 100 顆，往前翻）
create or replace function public.star_list(p_from uuid, p_before bigint, p_lim int) returns json
language plpgsql stable security definer set search_path = public as $$
declare v_cid uuid := my_couple();
begin
  if v_cid is null then raise exception 'no_couple'; end if;
  if p_from is null or not exists (select 1 from members where couple_id = v_cid and user_id = p_from) then return '[]'::json; end if;
  return coalesce((select json_agg(json_build_object('id', id, 'c', c, 'm', m, 'at', at, 'seen', seen) order by id desc) from (
    select * from star_jar where couple_id = v_cid and from_uid = p_from and (p_before is null or id < p_before)
    order by id desc limit least(greatest(coalesce(p_lim, 100), 1), 200)) x), '[]'::json);
end $$;

-- 刪掉自己摺的星星（騰出罐子空間）；只能刪自己摺的
create or replace function public.star_del(p_ids bigint[]) returns int
language plpgsql security definer set search_path = public as $$
declare v_cid uuid := my_couple(); n int;
begin
  if v_cid is null then raise exception 'no_couple'; end if;
  if p_ids is null or array_length(p_ids, 1) is null then return 0; end if;
  if array_length(p_ids, 1) > 500 then raise exception 'too_many'; end if;
  delete from star_jar where couple_id = v_cid and from_uid = auth.uid() and id = any(p_ids);
  get diagnostics n = row_count;
  return n;
end $$;

-- 一鍵整理：刪掉自己最舊、對方已經拆過的 N 顆
create or replace function public.star_del_old(p_n int) returns int
language plpgsql security definer set search_path = public as $$
declare v_cid uuid := my_couple(); n int;
begin
  if v_cid is null then raise exception 'no_couple'; end if;
  delete from star_jar where id in (select id from star_jar where couple_id = v_cid and from_uid = auth.uid() and seen
    order by id limit least(greatest(coalesce(p_n, 0), 0), 500));
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.star_del_old(int) from public, anon;
grant execute on function public.star_del_old(int) to authenticated;
revoke all on function public.star_del(bigint[]) from public, anon;
grant execute on function public.star_del(bigint[]) to authenticated;
revoke all on function public.star_import_c(uuid) from public, anon, authenticated;
revoke all on function public.star_import() from public, anon;
revoke all on function public.star_send(text, text) from public, anon;
revoke all on function public.star_jar_get(uuid) from public, anon;
revoke all on function public.star_open(uuid) from public, anon;
revoke all on function public.star_list(uuid, bigint, int) from public, anon;
grant execute on function public.star_import() to authenticated;
grant execute on function public.star_send(text, text) to authenticated;
grant execute on function public.star_jar_get(uuid) to authenticated;
grant execute on function public.star_open(uuid) to authenticated;
grant execute on function public.star_list(uuid, bigint, int) to authenticated;

-- 現在就把所有小窩的舊星星搬過來
select count(*) as "搬了幾個小窩", sum(n) as "搬了幾顆星星" from (
  select public.star_import_c(couple_id) as n from public.game_state where game = 'stars'
) t;

-- 喵喵小窩 更新 64：定時訊息
-- 到 Supabase → SQL Editor → New query，整段貼上按 Run 就好（不用改任何東西），可以重複執行。
-- 做什麼：可以先寫好一則訊息、指定時間，時間到就自動用自己的名字傳到聊天室（對方會收到推播）。
--   ・還沒送出前，只有寫的人自己看得到（給對方驚喜），可以取消。
--   ・每分鐘檢查一次，時間到的那一分鐘內送出。
--   ・限制：一則最多 500 字、最快 1 分鐘後、最晚 1 年內、每個人同時最多排 30 則。
--   ・沒有對方的小窩（單人模式）不能用。

-- 1. 排好的訊息（不開任何讀寫權限，全部透過下面的函式）
create table if not exists public.sched_msgs (
  id bigserial primary key,
  couple_id uuid not null references public.couples on delete cascade,
  from_uid uuid not null,
  body text not null check (char_length(body) between 1 and 500),
  send_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists sched_msgs_due_idx on public.sched_msgs (send_at);
create index if not exists sched_msgs_from_idx on public.sched_msgs (from_uid, send_at);
alter table public.sched_msgs enable row level security;
revoke all on public.sched_msgs from public, anon, authenticated;

-- 2. 排一則：回傳 {id}
create or replace function public.sched_add(p_body text, p_at timestamptz) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); cid uuid := public.my_couple(); b text := btrim(coalesce(p_body, '')); nid bigint;
begin
  if uid is null or cid is null then raise exception 'not_member'; end if;
  if (select count(*) from members where couple_id = cid and user_id <> uid) = 0 then raise exception 'no_partner'; end if;
  if char_length(b) < 1 then raise exception 'empty'; end if;
  if char_length(b) > 500 then raise exception 'too_long'; end if;
  if p_at is null or p_at < now() + interval '50 seconds' then raise exception 'too_soon'; end if;
  if p_at > now() + interval '366 days' then raise exception 'too_late'; end if;
  if (select count(*) from sched_msgs where from_uid = uid) >= 30 then raise exception 'too_many'; end if;
  insert into sched_msgs (couple_id, from_uid, body, send_at) values (cid, uid, b, date_trunc('minute', p_at)) returning id into nid;
  return jsonb_build_object('id', nid);
end $$;

-- 3. 我排好、還沒送出的（只看得到自己的）
create or replace function public.sched_list() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'body', body, 'at', send_at) order by send_at), '[]'::jsonb)
  from sched_msgs where from_uid = auth.uid() and couple_id = public.my_couple();
$$;

-- 4. 取消一則（只能取消自己的）
create or replace function public.sched_cancel(p_id bigint) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  delete from sched_msgs where id = p_id and from_uid = auth.uid();
  return found;
end $$;

-- 5. 時間到就送出：用寫的人自己的名字、貓咪傳到聊天室（推播會照平常一樣送給對方）
--    寫的人已經離開這個小窩的話就不送
create or replace function public.fire_sched() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  with due as (
    delete from sched_msgs where send_at <= now() returning couple_id, from_uid, body, send_at
  )
  insert into messages (couple_id, sender, name, cat, body, kind, media)
  select d.couple_id, d.from_uid, left(coalesce(m.name, ''), 20), left(coalesce(m.cat, 'orange'), 20), d.body, 'text', '{"sch":1}'
  from due d join members m on m.user_id = d.from_uid and m.couple_id = d.couple_id
  order by d.send_at;
  get diagnostics n = row_count;
  return n;
end $$;

-- 6. 權限：只有登入的人能用 2～4；送出的函式只給排程用
revoke all on function public.sched_add(text, timestamptz) from public, anon;
revoke all on function public.sched_list() from public, anon;
revoke all on function public.sched_cancel(bigint) from public, anon;
revoke all on function public.fire_sched() from public, anon, authenticated;
grant execute on function public.sched_add(text, timestamptz) to authenticated;
grant execute on function public.sched_list() to authenticated;
grant execute on function public.sched_cancel(bigint) to authenticated;

-- 7. 每分鐘跑一次
create extension if not exists pg_cron;
select cron.unschedule('meow-sched') where exists (select 1 from cron.job where jobname = 'meow-sched');
select cron.schedule('meow-sched', '* * * * *', $$select public.fire_sched()$$);

-- 喵喵小窩 更新 65：貓貓股市再多 8 家公司上市（共 24 家）
-- 新公司：宅喵快遞、肉墊動物醫院、梳梳美容、抓抓家具、鈴鐺電信、喵喵航空、小噴泉家電、九命保險（全部虛構）

create or replace function public.stock_defs() returns table(sym text, base numeric, vol numeric) language sql immutable as $$
  values ('MEOW', 520::numeric, 0.0022::numeric), ('PAW', 210, 0.0012), ('TOY', 128, 0.0020), ('CAN', 86, 0.0013),
         ('FISH', 64, 0.0017), ('SAND', 42, 0.0015), ('NAP', 35, 0.0018), ('NIP', 18, 0.0030),
         ('CLAW', 310, 0.0026), ('TREE', 240, 0.0014), ('COIN', 150, 0.0013), ('TUNA', 96, 0.0015),
         ('LASR', 74, 0.0025), ('YARN', 52, 0.0016), ('SUN', 28, 0.0021), ('MILK', 12, 0.0032),
         ('MAIL', 132, 0.0017), ('VET', 410, 0.0012), ('COMB', 46, 0.0019), ('SOFA', 58, 0.0016),
         ('BELL', 88, 0.0010), ('FLY', 33, 0.0028), ('DRIP', 24, 0.0022), ('SAFE', 165, 0.0011)
$$;
revoke all on function public.stock_defs() from public, anon, authenticated;

-- 每分鐘基本成交量、本益比、財報日位移、除息日位移
create or replace function public.stock_meta() returns table(sym text, bv int, pe numeric, eo int, dofs int) language sql immutable as $$
  values ('MEOW', 900, 28::numeric, 0, 0), ('PAW', 1600, 12, 1, 4), ('TOY', 1800, 22, 2, 8), ('CAN', 2600, 15, 3, 12),
         ('FISH', 3200, 10, 4, 16), ('SAND', 4200, 16, 5, 20), ('NAP', 5000, 14, 6, 24), ('NIP', 9000, 35, 0, 2),
         ('CLAW', 1200, 24, 1, 6), ('TREE', 1300, 13, 2, 10), ('COIN', 1900, 11, 3, 14), ('TUNA', 2400, 17, 4, 18),
         ('LASR', 3000, 30, 5, 22), ('YARN', 3800, 12, 6, 26), ('SUN', 6500, 18, 0, 1), ('MILK', 12000, 45, 1, 5),
         ('MAIL', 1700, 19, 2, 3), ('VET', 1000, 26, 3, 7), ('COMB', 4500, 21, 4, 11), ('SOFA', 3600, 13, 5, 15),
         ('BELL', 2800, 15, 6, 19), ('FLY', 7000, 40, 0, 23), ('DRIP', 6000, 20, 1, 25), ('SAFE', 1500, 11, 2, 27)
$$;
revoke all on function public.stock_meta() from public, anon, authenticated;

-- 新公司用基準價掛牌（已經有價格的公司不動），補上財報資料，舊的走勢圖補平平的線
do $$
declare add jsonb; f jsonb;
begin
  select jsonb_object_agg(d.sym, stock_rt(d.base)) into add from stock_defs() d;
  select jsonb_object_agg(m.sym, jsonb_build_object('e', jsonb_build_array(q, q, q, q), 'd', '[]'::jsonb)) into f
    from (select m.sym, round(d.base / m.pe / 4, 2) q from stock_meta() m join stock_defs() d on d.sym = m.sym) m;
  update stock_state set p = add || p, ref = add || ref, raw = add || coalesce(raw, p),
    wref = case when wref is null then null else add || wref end,
    fund = f || coalesce(fund, '{}'::jsonb) where id = 1;
  update stock_ticks set p = add || p where not (p ? 'SAFE');
end $$;

select count(*) as "上市公司數" from stock_defs();

-- 喵喵小窩 更新 66：單人小窩可以「隨機配對」陌生的單人小窩一起玩
--   * 只有單人小窩能配對；配到的人只看得到對方的貓咪和「喵友＋4 個數字」，看不到真正的暱稱
--   * 配對房間不能用房間碼加入，也不能打字聊天（前端只有固定短句）
--   * 可以檢舉：會自動封鎖對方（以後不會再配到），並寄到站長的回報信箱
--   * 開房間、配對都多了雙人遊戲：五子棋、西洋棋、暗棋、喵喵海戰

alter table public.party_rooms add column if not exists pub boolean not null default false;
create index if not exists party_rooms_pub on public.party_rooms(game, last_at) where pub;

create table if not exists public.party_blocks (
  user_id uuid not null,
  other uuid not null,
  at timestamptz not null default now(),
  primary key (user_id, other)
);
alter table public.party_blocks enable row level security;   -- 只透過函式讀寫

-- 可以開房間的遊戲；配對只開放雙人、不用打字的
create or replace function public.party_games() returns text[] language sql immutable as $$
  select array['draw', 'pool', 'gomoku', 'chess', 'banqi', 'battleship']
$$;
create or replace function public.party_match_games() returns text[] language sql immutable as $$
  select array['pool', 'gomoku', 'chess', 'banqi', 'battleship']
$$;

-- 離開房間：配對的房間只要有人離開就整間關掉（另一個人回到配對畫面，可以再找下一位）
create or replace function public.party_out(p_uid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in delete from party_members where user_id = p_uid returning room_id loop
    if not exists (select 1 from party_members where room_id = r.room_id) or exists (select 1 from party_rooms where id = r.room_id and pub) then
      delete from party_rooms where id = r.room_id;
    else update party_rooms set last_at = now(), host = (select user_id from party_members where room_id = r.room_id order by joined_at limit 1) where id = r.room_id; end if;
  end loop;
end $$;

-- 陌生人看到的名字：喵友＋固定 4 個數字（同一個人每次都一樣，方便檢舉）
create or replace function public.party_anon(p_uid uuid) returns text language sql immutable as $$
  select '喵友' || lpad((abs(hashtext(p_uid::text)) % 10000)::text, 4, '0')
$$;

create or replace function public.party_is_solo() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select state->>'mode' from game_state where couple_id = my_couple() and game = 'room'), 'couple') = 'solo'
$$;

create or replace function public.party_create(p_game text) returns json
language plpgsql security definer set search_path = public as $$
declare me record; v_code text; v_id uuid; i int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not (p_game = any(party_games())) then raise exception 'bad_game'; end if;
  select name, cat into me from members where user_id = auth.uid() limit 1;
  if me.name is null then raise exception 'not_member'; end if;
  if (select count(*) from party_log where user_id = auth.uid() and kind = 'create' and at > now() - interval '1 day') >= 40 then return json_build_object('error', 'too_many'); end if;
  delete from party_rooms where last_at < now() - interval '1 day';
  delete from party_log where at < now() - interval '2 days';
  perform party_out(auth.uid());
  for i in 1..20 loop
    v_code := (select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '') from generate_series(1, 6));
    begin
      insert into party_rooms(code, game, host) values (v_code, p_game, auth.uid()) returning id into v_id;
      exit;
    exception when unique_violation then v_id := null; end;
  end loop;
  if v_id is null then raise exception 'busy'; end if;
  insert into party_members(room_id, user_id, name, cat) values (v_id, auth.uid(), me.name, coalesce(me.cat, 'orange'));
  insert into party_log(user_id, kind) values (auth.uid(), 'create');
  return party_info(v_id);
end $$;

-- 房間碼加入：配對用的房間不能用房間碼進去
create or replace function public.party_join(p_code text) returns json
language plpgsql security definer set search_path = public as $$
declare me record; r party_rooms;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select name, cat into me from members where user_id = auth.uid() limit 1;
  if me.name is null then raise exception 'not_member'; end if;
  if (select count(*) from party_log where user_id = auth.uid() and kind = 'miss' and at > now() - interval '1 hour') >= 20 then return json_build_object('error', 'too_many'); end if;
  select * into r from party_rooms where code = upper(trim(coalesce(p_code, ''))) and last_at > now() - interval '1 day' and not pub for update;
  if r.id is null then insert into party_log(user_id, kind) values (auth.uid(), 'miss'); return json_build_object('error', 'no_room'); end if;
  if exists (select 1 from party_members where room_id = r.id and user_id = auth.uid()) then return party_info(r.id); end if;
  if (select count(*) from party_members where room_id = r.id) >= (case when r.game = 'draw' then 6 else 2 end) then return json_build_object('error', 'full'); end if;
  perform party_out(auth.uid());
  insert into party_members(room_id, user_id, name, cat) values (r.id, auth.uid(), me.name, coalesce(me.cat, 'orange'));
  update party_rooms set last_at = now() where id = r.id;
  return party_info(r.id);
end $$;

create or replace function public.party_info(p_room uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('id', r.id, 'code', case when r.pub then '' else r.code end, 'game', r.game, 'host', r.host, 'version', r.version, 'state', r.state, 'pub', r.pub,
    'members', coalesce((select json_agg(json_build_object('user_id', m.user_id, 'name', m.name, 'cat', m.cat) order by m.joined_at) from party_members m where m.room_id = r.id), '[]'::json))
  from party_rooms r where r.id = p_room;
$$;

-- 自己現在的房間；配對中（還在等人）會順便說「我還在等」，太久沒說的房間不會被配到
create or replace function public.party_mine() returns json
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_pub boolean;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select m.room_id, r.pub into v_id, v_pub from party_members m join party_rooms r on r.id = m.room_id
    where m.user_id = auth.uid() and r.last_at > now() - interval '1 day' order by m.joined_at desc limit 1;
  if v_id is null then return null; end if;
  if v_pub then
    update party_rooms set last_at = now() where id = v_id and (select count(*) from party_members where room_id = v_id) = 1;
    update party_members set cat = coalesce((select cat from members where user_id = auth.uid()), cat) where room_id = v_id and user_id = auth.uid();
  else
    -- 換了貓咪或暱稱，房間裡也跟著換
    update party_members pm set name = mm.name, cat = coalesce(mm.cat, pm.cat) from members mm
      where pm.room_id = v_id and pm.user_id = auth.uid() and mm.user_id = auth.uid() and (pm.name <> mm.name or pm.cat is distinct from mm.cat);
  end if;
  return party_info(v_id);
end $$;

-- 隨機配對：有人在等就一起玩，沒有就自己開一間等別人
create or replace function public.party_match(p_game text) returns json
language plpgsql security definer set search_path = public as $$
declare me record; r party_rooms; v_code text; v_id uuid; i int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not (p_game = any(party_match_games())) then raise exception 'bad_game'; end if;
  select name, cat into me from members where user_id = auth.uid() limit 1;
  if me.name is null then raise exception 'not_member'; end if;
  if not party_is_solo() then return json_build_object('error', 'not_solo'); end if;
  if (select count(*) from party_log where user_id = auth.uid() and kind = 'match' and at > now() - interval '1 hour') >= 60 then return json_build_object('error', 'too_many'); end if;
  insert into party_log(user_id, kind) values (auth.uid(), 'match');
  perform party_out(auth.uid());
  select pr.* into r from party_rooms pr
    where pr.pub and pr.game = p_game and pr.last_at > now() - interval '30 seconds' and pr.host <> auth.uid()
      and (select count(*) from party_members pm where pm.room_id = pr.id) = 1
      and not exists (select 1 from party_blocks b where (b.user_id = auth.uid() and b.other = pr.host) or (b.user_id = pr.host and b.other = auth.uid()))
    order by pr.last_at limit 1 for update skip locked;
  if r.id is not null then
    insert into party_members(room_id, user_id, name, cat) values (r.id, auth.uid(), party_anon(auth.uid()), coalesce(me.cat, 'orange'));
    update party_rooms set last_at = now() where id = r.id;
    return party_info(r.id);
  end if;
  for i in 1..20 loop
    v_code := (select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '') from generate_series(1, 6));
    begin
      insert into party_rooms(code, game, host, pub) values (v_code, p_game, auth.uid(), true) returning id into v_id;
      exit;
    exception when unique_violation then v_id := null; end;
  end loop;
  if v_id is null then raise exception 'busy'; end if;
  insert into party_members(room_id, user_id, name, cat) values (v_id, auth.uid(), party_anon(auth.uid()), coalesce(me.cat, 'orange'));
  return party_info(v_id);
end $$;

-- 檢舉配對到的人：封鎖對方、離開房間、寄給站長
create or replace function public.party_report(p_reason text) returns json
language plpgsql security definer set search_path = public as $$
declare v_room uuid; v_other uuid; v_game text; on_name text; on_code text; my_name text; my_code text; my_cid uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select m.room_id, r.game into v_room, v_game from party_members m join party_rooms r on r.id = m.room_id where m.user_id = auth.uid() and r.pub limit 1;
  if v_room is null then return json_build_object('error', 'no_room'); end if;
  select user_id into v_other from party_members where room_id = v_room and user_id <> auth.uid() limit 1;
  if v_other is not null then
    insert into party_blocks(user_id, other) values (auth.uid(), v_other) on conflict do nothing;
    select mm.name, c.code into on_name, on_code from members mm join couples c on c.id = mm.couple_id where mm.user_id = v_other;
    select mm.name, c.code, c.id into my_name, my_code, my_cid from members mm join couples c on c.id = mm.couple_id where mm.user_id = auth.uid();
    if (select count(*) from feedback where user_id = auth.uid() and created_at > now() - interval '1 day' and body like '【配對檢舉】%') < 10 then
      insert into feedback(couple_id, user_id, name, code, body) values (my_cid, auth.uid(), coalesce(my_name, ''), coalesce(my_code, ''),
        left('【配對檢舉】' || party_anon(v_other) || '（暱稱「' || coalesce(on_name, '?') || '」，小窩 ' || coalesce(on_code, '?') || '）・遊戲 ' || v_game || '・原因：' || coalesce(nullif(trim(p_reason), ''), '沒寫'), 500));
    end if;
  end if;
  perform party_out(auth.uid());
  return json_build_object('ok', true);
end $$;

revoke all on function public.party_out(uuid) from public, anon, authenticated;
revoke all on function public.party_games() from public, anon, authenticated;
revoke all on function public.party_match_games() from public, anon, authenticated;
revoke all on function public.party_anon(uuid) from public, anon, authenticated;
revoke all on function public.party_is_solo() from public, anon, authenticated;
revoke all on function public.party_info(uuid) from public, anon, authenticated;
revoke all on function public.party_create(text) from public, anon;
revoke all on function public.party_join(text) from public, anon;
revoke all on function public.party_mine() from public, anon;
revoke all on function public.party_match(text) from public, anon;
revoke all on function public.party_report(text) from public, anon;
grant execute on function public.party_create(text) to authenticated;
grant execute on function public.party_join(text) to authenticated;
grant execute on function public.party_mine() to authenticated;
grant execute on function public.party_match(text) to authenticated;
grant execute on function public.party_report(text) to authenticated;

select '單人小窩隨機配對上線' as result;

-- 喵喵小窩 更新 67：隨機配對開放給所有小窩（情侶、閨蜜、兄弟、家人也能找其他小窩的喵友一起玩）
-- 其他規則跟更新 66 一樣：看不到真名、只能用固定短句、可以檢舉封鎖
create or replace function public.party_match(p_game text) returns json
language plpgsql security definer set search_path = public as $$
declare me record; r party_rooms; v_code text; v_id uuid; i int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not (p_game = any(party_match_games())) then raise exception 'bad_game'; end if;
  select name, cat, couple_id into me from members where user_id = auth.uid() limit 1;
  if me.name is null then raise exception 'not_member'; end if;
  if (select count(*) from party_log where user_id = auth.uid() and kind = 'match' and at > now() - interval '1 hour') >= 60 then return json_build_object('error', 'too_many'); end if;
  insert into party_log(user_id, kind) values (auth.uid(), 'match');
  perform party_out(auth.uid());
  -- 不會配到同一個小窩的人（自己的另一半直接開房間就好）
  select pr.* into r from party_rooms pr
    where pr.pub and pr.game = p_game and pr.last_at > now() - interval '30 seconds' and pr.host <> auth.uid()
      and (select count(*) from party_members pm where pm.room_id = pr.id) = 1
      and not exists (select 1 from members hm where hm.user_id = pr.host and hm.couple_id = me.couple_id)
      and not exists (select 1 from party_blocks b where (b.user_id = auth.uid() and b.other = pr.host) or (b.user_id = pr.host and b.other = auth.uid()))
    order by pr.last_at limit 1 for update skip locked;
  if r.id is not null then
    insert into party_members(room_id, user_id, name, cat) values (r.id, auth.uid(), party_anon(auth.uid()), coalesce(me.cat, 'orange'));
    update party_rooms set last_at = now() where id = r.id;
    return party_info(r.id);
  end if;
  for i in 1..20 loop
    v_code := (select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '') from generate_series(1, 6));
    begin
      insert into party_rooms(code, game, host, pub) values (v_code, p_game, auth.uid(), true) returning id into v_id;
      exit;
    exception when unique_violation then v_id := null; end;
  end loop;
  if v_id is null then raise exception 'busy'; end if;
  insert into party_members(room_id, user_id, name, cat) values (v_id, auth.uid(), party_anon(auth.uid()), coalesce(me.cat, 'orange'));
  return party_info(v_id);
end $$;
revoke all on function public.party_match(text) from public, anon;
grant execute on function public.party_match(text) to authenticated;

select '所有小窩都能隨機配對了' as result;

-- 喵喵小窩 更新 68：配對檢舉名單
--   * 使用者：看得到自己檢舉（封鎖）過的喵友，可以解除封鎖、之後又能配到
--   * 站長：看得到每個人被檢舉幾次、被幾個人檢舉，可以「禁止配對」或解除
--   （解除封鎖不會刪掉檢舉紀錄，站長那邊的次數還在）

alter table public.party_blocks add column if not exists reason text not null default '';
alter table public.party_blocks add column if not exists game text not null default '';

create table if not exists public.party_reports (
  id bigserial primary key,
  reporter uuid not null,
  target uuid not null,
  reason text not null default '',
  game text not null default '',
  at timestamptz not null default now()
);
create index if not exists party_reports_target on public.party_reports(target, at desc);
alter table public.party_reports enable row level security;

create table if not exists public.party_bans (
  user_id uuid primary key,
  at timestamptz not null default now()
);
alter table public.party_bans enable row level security;

-- 檢舉：記一筆檢舉、封鎖對方、離開房間、寄到站長回報信箱
create or replace function public.party_report(p_reason text) returns json
language plpgsql security definer set search_path = public as $$
declare v_room uuid; v_other uuid; v_game text; on_name text; on_code text; my_name text; my_code text; my_cid uuid; v_reason text := left(coalesce(nullif(trim(p_reason), ''), '沒寫'), 40); n int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select m.room_id, r.game into v_room, v_game from party_members m join party_rooms r on r.id = m.room_id where m.user_id = auth.uid() and r.pub limit 1;
  if v_room is null then return json_build_object('error', 'no_room'); end if;
  select user_id into v_other from party_members where room_id = v_room and user_id <> auth.uid() limit 1;
  if v_other is not null then
    insert into party_blocks(user_id, other, reason, game) values (auth.uid(), v_other, v_reason, v_game)
      on conflict (user_id, other) do update set reason = excluded.reason, game = excluded.game, at = now();
    if (select count(*) from party_reports where reporter = auth.uid() and at > now() - interval '1 day') < 20 then
      insert into party_reports(reporter, target, reason, game) values (auth.uid(), v_other, v_reason, v_game);
    end if;
    select count(*) into n from party_reports where target = v_other;
    select mm.name, c.code into on_name, on_code from members mm join couples c on c.id = mm.couple_id where mm.user_id = v_other;
    select mm.name, c.code, c.id into my_name, my_code, my_cid from members mm join couples c on c.id = mm.couple_id where mm.user_id = auth.uid();
    if (select count(*) from feedback where user_id = auth.uid() and created_at > now() - interval '1 day' and body like '【配對檢舉】%') < 10 then
      insert into feedback(couple_id, user_id, name, code, body) values (my_cid, auth.uid(), coalesce(my_name, ''), coalesce(my_code, ''),
        left('【配對檢舉】' || party_anon(v_other) || '（暱稱「' || coalesce(on_name, '?') || '」，小窩 ' || coalesce(on_code, '?') || '）・遊戲 ' || v_game || '・原因：' || v_reason
          || '・ta 總共被檢舉 ' || n || ' 次（站長後台「配對檢舉」可以禁止 ta 配對）', 500));
    end if;
  end if;
  perform party_out(auth.uid());
  return json_build_object('ok', true);
end $$;

-- 我封鎖過的喵友
create or replace function public.party_my_blocks() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', b.other, 'name', party_anon(b.other), 'cat', coalesce(m.cat, 'white'),
    'reason', b.reason, 'game', b.game, 'at', b.at) order by b.at desc), '[]'::json)
  from party_blocks b left join members m on m.user_id = b.other where b.user_id = auth.uid();
$$;

create or replace function public.party_unblock(p_other uuid) returns json
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  delete from party_blocks where user_id = auth.uid() and other = p_other;
  return json_build_object('ok', true);
end $$;

-- 隨機配對：被站長禁止的人不能配對
create or replace function public.party_match(p_game text) returns json
language plpgsql security definer set search_path = public as $$
declare me record; r party_rooms; v_code text; v_id uuid; i int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not (p_game = any(party_match_games())) then raise exception 'bad_game'; end if;
  select name, cat, couple_id into me from members where user_id = auth.uid() limit 1;
  if me.name is null then raise exception 'not_member'; end if;
  if exists (select 1 from party_bans where user_id = auth.uid()) then return json_build_object('error', 'banned'); end if;
  if (select count(*) from party_log where user_id = auth.uid() and kind = 'match' and at > now() - interval '1 hour') >= 60 then return json_build_object('error', 'too_many'); end if;
  insert into party_log(user_id, kind) values (auth.uid(), 'match');
  perform party_out(auth.uid());
  select pr.* into r from party_rooms pr
    where pr.pub and pr.game = p_game and pr.last_at > now() - interval '30 seconds' and pr.host <> auth.uid()
      and (select count(*) from party_members pm where pm.room_id = pr.id) = 1
      and not exists (select 1 from members hm where hm.user_id = pr.host and hm.couple_id = me.couple_id)
      and not exists (select 1 from party_bans x where x.user_id = pr.host)
      and not exists (select 1 from party_blocks b where (b.user_id = auth.uid() and b.other = pr.host) or (b.user_id = pr.host and b.other = auth.uid()))
    order by pr.last_at limit 1 for update skip locked;
  if r.id is not null then
    insert into party_members(room_id, user_id, name, cat) values (r.id, auth.uid(), party_anon(auth.uid()), coalesce(me.cat, 'orange'));
    update party_rooms set last_at = now() where id = r.id;
    return party_info(r.id);
  end if;
  for i in 1..20 loop
    v_code := (select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '') from generate_series(1, 6));
    begin
      insert into party_rooms(code, game, host, pub) values (v_code, p_game, auth.uid(), true) returning id into v_id;
      exit;
    exception when unique_violation then v_id := null; end;
  end loop;
  if v_id is null then raise exception 'busy'; end if;
  insert into party_members(room_id, user_id, name, cat) values (v_id, auth.uid(), party_anon(auth.uid()), coalesce(me.cat, 'orange'));
  return party_info(v_id);
end $$;

-- 站長：被檢舉的人（依被檢舉次數排）
create or replace function public.admin_party_reports() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  return coalesce((select json_agg(x order by x.banned desc, x.n desc, x.last desc) from (
    select r.target as id, party_anon(r.target) as anon, m.name, m.cat, c.code,
      count(*) as n, count(distinct r.reporter) as who, max(r.at) as last,
      (select json_agg(json_build_object('reason', q.reason, 'game', q.game, 'at', q.at) order by q.at desc) from (select * from party_reports q2 where q2.target = r.target order by at desc limit 5) q) as recent,
      exists (select 1 from party_bans b where b.user_id = r.target) as banned
    from party_reports r left join members m on m.user_id = r.target left join couples c on c.id = m.couple_id
    group by r.target, m.name, m.cat, c.code) x), '[]'::json);
end $$;

create or replace function public.admin_party_ban(p_uid uuid, p_on boolean) returns json
language plpgsql security definer set search_path = public as $$
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  if p_on then
    insert into party_bans(user_id) values (p_uid) on conflict do nothing;
    -- 正在配對房間裡的話，直接請 ta 離開
    if exists (select 1 from party_members m join party_rooms r on r.id = m.room_id where m.user_id = p_uid and r.pub) then perform party_out(p_uid); end if;
  else
    delete from party_bans where user_id = p_uid;
  end if;
  return json_build_object('ok', true);
end $$;

revoke all on function public.party_report(text) from public, anon;
revoke all on function public.party_my_blocks() from public, anon;
revoke all on function public.party_unblock(uuid) from public, anon;
revoke all on function public.party_match(text) from public, anon;
revoke all on function public.admin_party_reports() from public, anon;
revoke all on function public.admin_party_ban(uuid, boolean) from public, anon;
grant execute on function public.party_report(text) to authenticated;
grant execute on function public.party_my_blocks() to authenticated;
grant execute on function public.party_unblock(uuid) to authenticated;
grant execute on function public.party_match(text) to authenticated;
grant execute on function public.admin_party_reports() to authenticated;
grant execute on function public.admin_party_ban(uuid, boolean) to authenticated;

-- 更新 66 之後已經有的檢舉，補進檢舉紀錄
insert into public.party_reports(reporter, target, reason, game, at)
  select user_id, other, reason, game, at from public.party_blocks where not exists (select 1 from public.party_reports);

select '配對檢舉名單上線' as result;

-- 喵喵小窩 更新 69：看得到「現在有誰在等連線」，可以直接點一位喵友一起玩
--   只會看到喵友編號和貓咪；自己小窩的人、封鎖過的、被站長禁止配對的都不會出現

-- 這個等待房間我能不能進去（共用條件）
create or replace function public.party_can_meet(p_room party_rooms, p_cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p_room.pub and p_room.last_at > now() - interval '30 seconds' and p_room.host <> auth.uid()
    and (select count(*) from party_members pm where pm.room_id = p_room.id) = 1
    and not exists (select 1 from members hm where hm.user_id = p_room.host and hm.couple_id = p_cid)
    and not exists (select 1 from party_bans x where x.user_id = p_room.host)
    and not exists (select 1 from party_blocks b where (b.user_id = auth.uid() and b.other = p_room.host) or (b.user_id = p_room.host and b.other = auth.uid()))
$$;

-- 現在在等的喵友（最多 30 位，等最久的排前面）
create or replace function public.party_waiting() returns json
language plpgsql stable security definer set search_path = public as $$
declare v_cid uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select couple_id into v_cid from members where user_id = auth.uid() limit 1;
  if v_cid is null then return '[]'::json; end if;
  return coalesce((select json_agg(json_build_object('room', x.id, 'game', x.game, 'name', party_anon(x.host),
      'cat', (select pm.cat from party_members pm where pm.room_id = x.id limit 1), 'since', extract(epoch from now() - x.created_at)::int) order by x.created_at)
    from (select r.* from party_rooms r where r.pub and r.last_at > now() - interval '30 seconds' and party_can_meet(r, v_cid) order by r.created_at limit 30) x), '[]'::json);
end $$;

-- 點一位在等的喵友，直接一起玩
create or replace function public.party_meet(p_room uuid) returns json
language plpgsql security definer set search_path = public as $$
declare me record; r party_rooms;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select name, cat, couple_id into me from members where user_id = auth.uid() limit 1;
  if me.name is null then raise exception 'not_member'; end if;
  if exists (select 1 from party_bans where user_id = auth.uid()) then return json_build_object('error', 'banned'); end if;
  if (select count(*) from party_log where user_id = auth.uid() and kind = 'match' and at > now() - interval '1 hour') >= 60 then return json_build_object('error', 'too_many'); end if;
  select * into r from party_rooms where id = p_room for update skip locked;
  if r.id is null or not party_can_meet(r, me.couple_id) then return json_build_object('error', 'gone'); end if;
  insert into party_log(user_id, kind) values (auth.uid(), 'match');
  perform party_out(auth.uid());
  insert into party_members(room_id, user_id, name, cat) values (r.id, auth.uid(), party_anon(auth.uid()), coalesce(me.cat, 'orange'));
  update party_rooms set last_at = now() where id = r.id;
  return party_info(r.id);
end $$;

revoke all on function public.party_can_meet(party_rooms, uuid) from public, anon, authenticated;
revoke all on function public.party_waiting() from public, anon;
revoke all on function public.party_meet(uuid) from public, anon;
grant execute on function public.party_waiting() to authenticated;
grant execute on function public.party_meet(uuid) to authenticated;

select '看得到誰在等連線了' as result;

-- 喵喵小窩 更新 70：修「兩個人同時在等，卻一直找不到對方」
--   以前只有按下「隨機配對」那一刻會找人；兩個人差不多同時按，就會各自開一間房間一直等。
--   現在等待中每次更新（每 4 秒）都會再找一次：有人在等同一個遊戲，比較晚開房間的那個人會自動搬進比較早的房間。
create or replace function public.party_mine() returns json
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_pub boolean; mine party_rooms; o party_rooms; v_cid uuid; v_cat text;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select m.room_id, r.pub into v_id, v_pub from party_members m join party_rooms r on r.id = m.room_id
    where m.user_id = auth.uid() and r.last_at > now() - interval '1 day' order by m.joined_at desc limit 1;
  if v_id is null then return null; end if;
  if v_pub then
    update party_rooms set last_at = now() where id = v_id and (select count(*) from party_members where room_id = v_id) = 1;
    update party_members set cat = coalesce((select cat from members where user_id = auth.uid()), cat) where room_id = v_id and user_id = auth.uid();
    -- 還在一個人等：看看有沒有更早在等同一個遊戲的喵友
    select * into mine from party_rooms where id = v_id;
    if (select count(*) from party_members where room_id = v_id) = 1 and not exists (select 1 from party_bans where user_id = auth.uid()) then
      select couple_id, cat into v_cid, v_cat from members where user_id = auth.uid() limit 1;
      select pr.* into o from party_rooms pr
        where pr.pub and pr.id <> v_id and pr.game = mine.game and (pr.created_at, pr.id) < (mine.created_at, mine.id) and party_can_meet(pr, v_cid)
        order by pr.created_at limit 1 for update skip locked;
      if o.id is not null then
        perform party_out(auth.uid());
        insert into party_members(room_id, user_id, name, cat) values (o.id, auth.uid(), party_anon(auth.uid()), coalesce(v_cat, 'orange'));
        update party_rooms set last_at = now() where id = o.id;
        return party_info(o.id);
      end if;
    end if;
  else
    -- 換了貓咪或暱稱，房間裡也跟著換
    update party_members pm set name = mm.name, cat = coalesce(mm.cat, pm.cat) from members mm
      where pm.room_id = v_id and pm.user_id = auth.uid() and mm.user_id = auth.uid() and (pm.name <> mm.name or pm.cat is distinct from mm.cat);
  end if;
  return party_info(v_id);
end $$;
revoke all on function public.party_mine() from public, anon;
grant execute on function public.party_mine() to authenticated;

select '等待中也會自動找人了' as result;

-- 喵喵小窩 更新 71：貓貓股市「產業分類」＋「事件連動」
--   * 24 家公司分成 7 大類：科技、金融、吃喝、娛樂、交通、生活、健康綠能
--   * 產業新聞：整個類股一起漲或跌
--   * 上下游、對手連動：一家公司出新聞，合作的公司跟著動、對手反著動（新聞會寫原因）

create or replace function public.stock_sector(p_sym text) returns text language sql immutable as $$
  select case
    when p_sym in ('MEOW','CLAW','BELL','DRIP','SAND') then 'tech'
    when p_sym in ('PAW','COIN','SAFE') then 'fin'
    when p_sym in ('CAN','TUNA','MILK') then 'food'
    when p_sym in ('TOY','LASR') then 'fun'
    when p_sym in ('FISH','MAIL','FLY') then 'move'
    when p_sym in ('NAP','YARN','SOFA','TREE','COMB') then 'life'
    when p_sym in ('NIP','VET','SUN') then 'care'
    else 'other' end
$$;

-- 誰影響誰：f > 0 跟著同方向（上下游、合作），f < 0 反方向（對手搶生意）
create or replace function public.stock_links() returns table(src text, dst text, f numeric) language sql immutable as $$
  values ('CAN','FISH',0.35::numeric), ('CAN','TUNA',-0.3), ('TUNA','CAN',-0.3), ('TUNA','FISH',0.3),
         ('MEOW','CLAW',-0.35), ('CLAW','MEOW',-0.35), ('MEOW','TOY',0.25), ('MEOW','LASR',0.25), ('MEOW','BELL',0.2), ('CLAW','DRIP',0.25),
         ('PAW','COIN',-0.25), ('COIN','PAW',-0.25), ('PAW','TREE',0.3), ('SAFE','VET',0.25),
         ('VET','NIP',0.3), ('NIP','VET',0.25), ('TOY','LASR',-0.25), ('LASR','TOY',-0.25),
         ('MAIL','NAP',0.3), ('FISH','MAIL',0.25), ('FLY','FISH',-0.2), ('SUN','DRIP',0.2),
         ('TREE','SOFA',0.3), ('TREE','YARN',0.15), ('SOFA','YARN',0.2), ('COMB','YARN',0.15), ('BELL','MAIL',0.2), ('MILK','CAN',0.2)
$$;
revoke all on function public.stock_sector(text) from public, anon, authenticated;
revoke all on function public.stock_links() from public, anon, authenticated;

create or replace function public.stock_advance() returns void
language plpgsql security definer set search_path = public as $$
declare st stock_state; now_t bigint := floor(extract(epoch from now()) / 60); m bigint; d record; mt record; od record;
  px numeric; rf numeric; r numeric; z numeric; ev numeric; x numeric; up numeric; dn numeric; pd numeric; vq numeric; hit boolean;
  rw jsonb; pr jsonb; vv jsonb; tj jsonb; fd jsonb; rfj jsonb; day date; good boolean; wkd date; wrf jsonb; di int;
  e jsonb; e0 numeric; e1 numeric; sur numeric; dv numeric;
  hits jsonb; adj jsonb; lk record; sec text; si int;
begin
  select * into st from stock_state where id = 1 for update;
  if not found then
    select jsonb_object_agg(sym, stock_rt(base)) into pr from stock_defs();
    insert into stock_state(id, t, p, ref, ref_day, wk, wref, raw, td) values (1, now_t, pr, pr, (now() at time zone 'Asia/Taipei')::date, stock_week(now()), pr, pr, '{}'::jsonb) on conflict do nothing;
    insert into stock_ticks(t, p, v) values (now_t, pr, '{}'::jsonb) on conflict do nothing;
    return;
  end if;
  if st.t >= now_t then return; end if;
  if st.fund is null then
    select jsonb_object_agg(m.sym, jsonb_build_object('e', jsonb_build_array(q, q, q, q), 'd', '[]'::jsonb)) into st.fund
    from (select mm.sym, round(dd.base / mm.pe / 4, 2) q from stock_meta() mm join stock_defs() dd on dd.sym = mm.sym) m;
  end if;
  m := greatest(st.t + 1, now_t - 1439); pr := st.p; rw := coalesce(st.raw, st.p); rfj := st.ref; day := st.ref_day; tj := coalesce(st.td, '{}'::jsonb); fd := st.fund;
  wkd := coalesce(st.wk, stock_week(now())); wrf := coalesce(st.wref, st.ref);
  while m <= now_t loop
    if not stock_open(to_timestamp(m * 60)) then m := m + 1; continue; end if;
    if (to_timestamp(m * 60) at time zone 'Asia/Taipei')::date <> day then
      perform stock_day_close(day);
      update stock_orders set status = 'x', done_at = now() where status = 'o';          -- 委託都是當日有效，換日就失效
      day := (to_timestamp(m * 60) at time zone 'Asia/Taipei')::date; rfj := pr; tj := '{}'::jsonb;
      di := day - date '2026-01-05';
      for mt in select * from stock_meta() loop
        if (di + mt.eo) % 7 = 0 then                                                     -- 財報公布：這一季的每股盈餘
          e := fd->mt.sym->'e'; e0 := (e->>3)::numeric;
          e1 := round(greatest(e0 * exp((0.015 + (random() + random() + random() - 1.5) * 0.22)::numeric), 0.01), 2);
          sur := case when e0 > 0 then e1 / e0 - 1 else 0 end;
          fd := jsonb_set(fd, array[mt.sym, 'e'], jsonb_build_array(e->1, e->2, e->3, e1));
          rw := jsonb_set(rw, array[mt.sym], to_jsonb(round((rw->>mt.sym)::numeric * exp(greatest(least(sur * 0.4, 0.06), -0.06)), 4)));
          insert into stock_news(t, sym, good, k, pct) values (m, mt.sym, sur >= 0, 11, round(sur * 100, 1));
        end if;
        if (di + mt.dofs) % 28 = 0 then                                                  -- 除息：發現金股利，股價扣掉股利
          e := fd->mt.sym->'e';
          dv := round(greatest((e->>0)::numeric + (e->>1)::numeric + (e->>2)::numeric + (e->>3)::numeric, 0) * 0.6 / 4, 2);
          if dv > 0 and dv < (rfj->>mt.sym)::numeric * 0.2 then
            rw := jsonb_set(rw, array[mt.sym], to_jsonb(round(greatest((rw->>mt.sym)::numeric - dv, 0.5), 4)));
            rfj := jsonb_set(rfj, array[mt.sym], to_jsonb(stock_rt(greatest((rfj->>mt.sym)::numeric - dv, 0.5))));
            insert into stock_trades(user_id, sym, qty, price, fee, kind)
              select user_id, mt.sym, 0, dv, -round((hold->mt.sym->>'q')::numeric * dv, 2), 'd' from stock_acct where hold ? mt.sym;
            update stock_acct set cash = round(cash + (hold->mt.sym->>'q')::numeric * dv, 2) where hold ? mt.sym;
            fd := jsonb_set(fd, array[mt.sym, 'd'], coalesce(fd->mt.sym->'d', '[]'::jsonb) || to_jsonb(dv));
            if jsonb_array_length(fd->mt.sym->'d') > 4 then fd := jsonb_set(fd, array[mt.sym, 'd'], (fd->mt.sym->'d') - 0); end if;
            insert into stock_news(t, sym, good, k, pct) values (m, mt.sym, true, 10, dv);
          end if;
        end if;
      end loop;
    end if;
    if stock_week(to_timestamp(m * 60)) <> wkd then wkd := stock_week(to_timestamp(m * 60)); wrf := pr; end if;
    vv := '{}'::jsonb; hits := '{}'::jsonb; adj := '{}'::jsonb;
    -- 公司新聞先決定好，再算「上下游、對手」跟著動多少（更新 71）
    for d in select t.sym, t.n from stock_defs() with ordinality as t(sym, base, vol, n) loop
      if random() < 1.0 / 1400 then
        good := random() < 0.5; ev := 0.02 + random() * 0.045; if not good then ev := -ev; end if;
        hits := hits || jsonb_build_object(d.sym, ev);
        insert into stock_news(t, sym, good, k, pct) values (m, d.sym, good, floor(random() * 6)::int, round(ev * 100, 1));
        for lk in select * from stock_links() l where l.src = d.sym loop
          x := ev * lk.f;
          adj := adj || jsonb_build_object(lk.dst, coalesce((adj->>lk.dst)::numeric, 0) + x);
          if abs(x) >= 0.006 then
            insert into stock_news(t, sym, good, k, pct) values (m, lk.dst, x > 0, 100 + (d.n - 1)::int * 2 + case when lk.f > 0 then 0 else 1 end, round(x * 100, 1));
          end if;
        end loop;
      end if;
    end loop;
    -- 產業新聞：整個類股一起漲或跌（平均大約 40 分鐘一則）
    if random() < 1.0 / 2400 then
      select z.s into sec from (select distinct stock_sector(f.sym) s from stock_defs() f) z order by random() limit 1;
      good := random() < 0.5; ev := 0.012 + random() * 0.022; if not good then ev := -ev; end if;
      for d in select f.sym from stock_defs() f where stock_sector(f.sym) = sec loop
        adj := adj || jsonb_build_object(d.sym, coalesce((adj->>d.sym)::numeric, 0) + ev * (0.7 + random() * 0.6));
      end loop;
      insert into stock_news(t, sym, good, k, pct) values (m, 'S:' || sec, good, 50 + floor(random() * 3)::int, round(ev * 100, 1));
    end if;
    for d in select f.sym, f.base, f.vol, mm.bv from stock_defs() f join stock_meta() mm on mm.sym = f.sym loop
      px := coalesce((rw->>d.sym)::numeric, d.base); rf := coalesce((rfj->>d.sym)::numeric, stock_rt(px));
      z := (random() + random() + random() + random() - 2) * 1.732;
      r := d.vol * 0.65 * z;
      x := ln(px / d.base);
      if abs(x) > 0.6 then r := r - 0.002 * (x - sign(x) * 0.6); end if;
      hit := hits ? d.sym or adj ? d.sym;
      r := r + coalesce((hits->>d.sym)::numeric, 0) + coalesce((adj->>d.sym)::numeric, 0);
      up := stock_up(rf); dn := stock_dn(rf);
      px := least(greatest(px * exp(r), dn), up);
      rw := jsonb_set(rw, array[d.sym], to_jsonb(round(px, 4)));
      pd := least(greatest(stock_rt(px), dn), up);
      pr := jsonb_set(pr, array[d.sym], to_jsonb(pd));
      vq := floor(d.bv * (0.4 + random() * 1.2) * (1 + 60 * abs(r)) * (case when hit then 4 else 1 end));
      vv := vv || jsonb_build_object(d.sym, vq);
      tj := jsonb_set(tj, array[d.sym], case when tj ? d.sym then jsonb_build_array(tj->d.sym->0, greatest((tj->d.sym->>1)::numeric, pd), least((tj->d.sym->>2)::numeric, pd), (tj->d.sym->>3)::numeric + vq)
                                            else jsonb_build_array(pd, pd, pd, vq) end);
    end loop;
    insert into stock_ticks(t, p, v) values (m, pr, vv) on conflict (t) do nothing;
    for od in select id, sym from stock_orders where status = 'o' and ((side = 'b' and price >= (pr->>sym)::numeric) or (side = 's' and price <= (pr->>sym)::numeric)) order by id loop
      perform stock_fill(od.id, (pr->>od.sym)::numeric);
    end loop;
    m := m + 1;
  end loop;
  update stock_state set t = now_t, p = pr, raw = rw, ref = rfj, ref_day = day, wk = wkd, wref = wrf, td = tj, fund = fd where id = 1;
  delete from stock_acct a where not exists (select 1 from members mm where mm.user_id = a.user_id);
  delete from stock_orders o where status <> 'o' and done_at < now() - interval '7 days';
  delete from stock_ticks where t < now_t - 8640;
  delete from stock_news where t < now_t - 8640;
  delete from stock_trades where at < now() - interval '30 days';
end $$;

select '產業分類和事件連動上線' as result;

-- 貓貓股市：換手機／重新加入時，股票帳戶跟著搬過去
-- 以前：同小窩同暱稱重新加入時，舊帳號會被移出小窩，舊的股票帳戶一分鐘內就被刪掉，只能從 10000 重來。
-- 現在：舊帳號被移出小窩前，先把股票帳戶存一份；同小窩同暱稱的人加入時自動接回去。
--       如果新帳號已經玩了一點，就把兩邊合在一起（現金加上新帳號賺賠的部分、持股相加）。
-- 另外有 stock_restore_lost(舊帳號前 8 碼, 暱稱)：給站長在 SQL 頁面用，照還留著的交易紀錄把已經被刪掉的帳戶算回來。
-- 可以重複執行。

create table if not exists public.stock_move (couple_id uuid not null, name text not null, uid uuid not null, acct jsonb not null, at timestamptz not null default now());
alter table public.stock_move enable row level security;
revoke all on public.stock_move from public, anon, authenticated;

-- 兩份持股相加（股數、成本相加，「抱多久」用比較早的）
create or replace function public.stock_hold_merge(a jsonb, b jsonb) returns jsonb
language plpgsql immutable set search_path = public as $$
declare k text; v jsonb; r jsonb := coalesce(a, '{}'::jsonb);
begin
  for k, v in select * from jsonb_each(coalesce(b, '{}'::jsonb)) loop
    if r ? k then
      r := jsonb_set(r, array[k], jsonb_build_object(
        'q', (r->k->>'q')::int + (v->>'q')::int,
        'c', round((r->k->>'c')::numeric + (v->>'c')::numeric, 2),
        's', least(coalesce((r->k->>'s')::bigint, (v->>'s')::bigint), coalesce((v->>'s')::bigint, (r->k->>'s')::bigint))));
    else
      r := r || jsonb_build_object(k, v);
    end if;
  end loop;
  return r;
end $$;

-- 把舊帳戶（old_acct）接到 new_uid；new_uid 已經有帳戶就合併
create or replace function public.stock_merge_into(new_uid uuid, old_uid uuid, old_acct jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare o stock_acct; n stock_acct;
begin
  o := jsonb_populate_record(null::stock_acct, old_acct);
  select * into n from stock_acct where user_id = new_uid for update;
  if found then
    o.cash := round(o.cash + n.cash - 10000, 2);
    o.hold := stock_hold_merge(o.hold, n.hold);
    o.trades := coalesce(o.trades, 0) + coalesce(n.trades, 0);
    o.badges := coalesce(n.badges, '{}'::jsonb) || coalesce(o.badges, '{}'::jsonb);
    o.stories := coalesce(n.stories, '{}'::jsonb) || coalesce(o.stories, '{}'::jsonb);
    o.last_at := n.last_at;
    o.bail := greatest(coalesce(o.bail, 0), coalesce(n.bail, 0));
    o.bail_day := greatest(o.bail_day, n.bail_day);
    if coalesce(jsonb_array_length(o.watch), 0) = 0 then o.watch := n.watch; end if;
    o.alerts := coalesce(o.alerts, '{}'::jsonb) || coalesce(n.alerts, '{}'::jsonb);
    o.dy := null; o.dy_base := null; o.wk := null; o.wk_base := null;   -- 今天、這週的起跑資產重新算，不會因為合併多出漲幅
    delete from stock_acct where user_id = new_uid;
  end if;
  o.user_id := new_uid;
  delete from stock_acct where user_id = old_uid;
  insert into stock_acct select (o).*;
  update stock_trades set user_id = new_uid where user_id = old_uid;
  update stock_orders set user_id = new_uid where user_id = old_uid;
  insert into stock_rec(user_id, sym, at) select new_uid, sym, at from stock_rec where user_id = old_uid on conflict do nothing;
  delete from stock_rec where user_id = old_uid;
end $$;
revoke all on function public.stock_merge_into(uuid, uuid, jsonb) from public, anon, authenticated;

-- 舊帳號被移出小窩前：存一份股票帳戶
create or replace function public.stock_member_gone() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into stock_move(couple_id, name, uid, acct)
    select old.couple_id, old.name, old.user_id, to_jsonb(a) from stock_acct a where a.user_id = old.user_id and a.trades > 0;
  delete from stock_move where at < now() - interval '60 days';
  return old;
end $$;
drop trigger if exists stock_member_gone on public.members;
create trigger stock_member_gone before delete on public.members for each row execute function public.stock_member_gone();

-- 同小窩同暱稱的人加入、或從別的小窩搬進來：接回去（只是改名不算，避免改成別人的名字拿走帳戶）
create or replace function public.stock_member_back() returns trigger
language plpgsql security definer set search_path = public as $$
declare mv record;
begin
  for mv in select * from stock_move where couple_id = new.couple_id and name = new.name and uid <> new.user_id order by at loop
    perform stock_merge_into(new.user_id, mv.uid, mv.acct);
  end loop;
  delete from stock_move where couple_id = new.couple_id and name = new.name;
  return new;
end $$;
drop trigger if exists stock_member_back on public.members;
create trigger stock_member_back after insert or update of couple_id on public.members for each row execute function public.stock_member_back();

-- 站長在 SQL 頁面用：已經被刪掉的帳戶，照交易紀錄（保留 30 天）算回來，接到現在叫這個暱稱的人
-- 用法：select stock_restore_lost('舊帳號前8碼', '暱稱');
create or replace function public.stock_restore_lost(p_old8 text, p_name text) returns text
language plpgsql security definer set search_path = public as $$
declare ouid uuid; nuid uuid; n int; t record; cash numeric := 10000; h jsonb := '{}'::jsonb; q int; c numeric; cnt int := 0;
begin
  select count(distinct user_id), min(user_id::text)::uuid into n, ouid from stock_trades
    where user_id::text like p_old8 || '%' and not exists (select 1 from stock_acct a where a.user_id = stock_trades.user_id);
  if n = 0 then return '找不到這個舊帳號的交易紀錄（或它的帳戶還在）'; end if;
  if n > 1 then return '前 8 碼對到不只一個帳號，請多給幾碼'; end if;
  select count(*), min(user_id::text)::uuid into n, nuid from members where name = p_name;
  if n = 0 then return '找不到叫這個暱稱的人'; end if;
  if n > 1 then return '有不只一個人叫這個暱稱，請改用 stock_merge_into 指定'; end if;
  for t in select * from stock_trades where user_id = ouid order by id loop
    cash := cash - t.qty * t.price - t.fee;
    cnt := cnt + 1;
    if t.qty = 0 then continue; end if;
    q := coalesce((h->t.sym->>'q')::int, 0); c := coalesce((h->t.sym->>'c')::numeric, 0);
    if t.qty > 0 then
      h := h || jsonb_build_object(t.sym, jsonb_build_object('q', q + t.qty, 'c', round(c + t.qty * t.price + t.fee, 2), 's', coalesce((h->t.sym->>'s')::bigint, extract(epoch from t.at)::bigint)));
    elsif q + t.qty <= 0 then
      h := h - t.sym;
    else
      h := jsonb_set(h, array[t.sym], jsonb_build_object('q', q + t.qty, 'c', round(c * (q + t.qty) / q, 2), 's', (h->t.sym->>'s')::bigint));
    end if;
  end loop;
  perform stock_merge_into(nuid, ouid, jsonb_build_object('user_id', ouid, 'cash', round(cash, 2), 'hold', h, 'trades', cnt,
    'created_at', (select min(at) from stock_trades where user_id = ouid), 'badges', '{}'::jsonb, 'stories', '{}'::jsonb,
    'watch', '[]'::jsonb, 'alerts', '{}'::jsonb, 'bail', 0));
  return '已接回：' || cnt || ' 筆交易，現金 ' || round(cash, 2) || '，持股 ' || h::text;
end $$;
revoke all on function public.stock_restore_lost(text, text) from public, anon, authenticated;

-- 貓貓股市：修正帳戶合併後現金變負的
-- update_72 把舊帳戶接回來時，如果新帳戶也已經花掉本金買股票，兩邊合在一起就只剩一份 10,000 本金，現金會變成負的。
-- 這次：現金是負的帳戶，從最新的一筆買進開始「照原價退回」（股票拿掉、錢退回、那筆交易紀錄刪掉），退到現金不是負的為止。
-- 以後合併帳戶時也會自動做一次。最後一行會列出這次修好的帳戶。可以重複執行。

create or replace function public.stock_fix_cash(p_uid uuid) returns numeric
language plpgsql security definer set search_path = public as $$
declare a stock_acct; t record; q int; c numeric; k int; refund numeric;
begin
  select * into a from stock_acct where user_id = p_uid for update;
  if not found or a.cash >= 0 then return null; end if;
  for t in select * from stock_trades where user_id = p_uid and qty > 0 order by at desc, id desc loop
    exit when a.cash >= 0;
    q := coalesce((a.hold->t.sym->>'q')::int, 0);
    if q <= 0 then continue; end if;
    k := least(t.qty, q);
    refund := round(k * t.price + t.fee * k / t.qty, 2);
    c := coalesce((a.hold->t.sym->>'c')::numeric, 0);
    a.cash := round(a.cash + refund, 2);
    if q - k = 0 then a.hold := a.hold - t.sym;
    else a.hold := jsonb_set(a.hold, array[t.sym], jsonb_build_object('q', q - k, 'c', round(greatest(c - refund, 0), 2), 's', a.hold->t.sym->'s')); end if;
    if k = t.qty then delete from stock_trades where id = t.id; a.trades := greatest(coalesce(a.trades, 1) - 1, 0);
    else update stock_trades set qty = t.qty - k, fee = round(t.fee * (t.qty - k) / t.qty, 2) where id = t.id; end if;
  end loop;
  if a.cash < 0 then a.cash := 0; end if;
  a.dy := null; a.dy_base := null; a.wk := null; a.wk_base := null;   -- 今天、這週的起跑資產重新算
  update stock_acct set cash = a.cash, hold = a.hold, trades = a.trades, dy = null, dy_base = null, wk = null, wk_base = null where user_id = p_uid;
  return a.cash;
end $$;
revoke all on function public.stock_fix_cash(uuid) from public, anon, authenticated;

-- 合併後自動修一次
create or replace function public.stock_merge_into(new_uid uuid, old_uid uuid, old_acct jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare o stock_acct; n stock_acct;
begin
  o := jsonb_populate_record(null::stock_acct, old_acct);
  select * into n from stock_acct where user_id = new_uid for update;
  if found then
    o.cash := round(o.cash + n.cash - 10000, 2);
    o.hold := stock_hold_merge(o.hold, n.hold);
    o.trades := coalesce(o.trades, 0) + coalesce(n.trades, 0);
    o.badges := coalesce(n.badges, '{}'::jsonb) || coalesce(o.badges, '{}'::jsonb);
    o.stories := coalesce(n.stories, '{}'::jsonb) || coalesce(o.stories, '{}'::jsonb);
    o.last_at := n.last_at;
    o.bail := greatest(coalesce(o.bail, 0), coalesce(n.bail, 0));
    o.bail_day := greatest(o.bail_day, n.bail_day);
    if coalesce(jsonb_array_length(o.watch), 0) = 0 then o.watch := n.watch; end if;
    o.alerts := coalesce(o.alerts, '{}'::jsonb) || coalesce(n.alerts, '{}'::jsonb);
    o.dy := null; o.dy_base := null; o.wk := null; o.wk_base := null;
    delete from stock_acct where user_id = new_uid;
  end if;
  o.user_id := new_uid;
  delete from stock_acct where user_id = old_uid;
  insert into stock_acct select (o).*;
  update stock_trades set user_id = new_uid where user_id = old_uid;
  update stock_orders set user_id = new_uid where user_id = old_uid;
  insert into stock_rec(user_id, sym, at) select new_uid, sym, at from stock_rec where user_id = old_uid on conflict do nothing;
  delete from stock_rec where user_id = old_uid;
  perform stock_fix_cash(new_uid);
end $$;
revoke all on function public.stock_merge_into(uuid, uuid, jsonb) from public, anon, authenticated;

-- 現在就修：列出修好的帳戶（修之前的現金 → 修之後的現金、總資產）
create or replace function public.stock_fix_negative() returns table(名字 text, 修之前現金 numeric, 修之後現金 numeric, 總資產 numeric, 持股 jsonb)
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select user_id, cash from stock_acct where cash < 0 loop
    perform stock_fix_cash(r.user_id);
    return query select m.name, r.cash, a.cash, stock_assets(a.cash, a.hold, (select p from stock_state where id = 1)), a.hold
      from stock_acct a left join members m on m.user_id = a.user_id where a.user_id = r.user_id;
  end loop;
end $$;
revoke all on function public.stock_fix_negative() from public, anon, authenticated;

select * from stock_fix_negative();

-- update_74：省「日誌擷取」用量
-- 以前每分鐘有 3 個排程（休戰計時、留言提醒、定時訊息）＋每 5 分鐘 1 個（線上人數），每次執行都會留下紀錄。
-- 現在合併成 1 個每分鐘跑的 meow-tick，裡面依序做這幾件事；其中一件出錯也不會影響其他的。
-- 順便每小時清掉 3 天前的排程執行紀錄（cron.job_run_details），資料庫不會一直變大。

create or replace function public.meow_tick() returns void
language plpgsql security definer set search_path = public as $$
begin
  begin perform public.truce_tick(); exception when others then raise warning 'truce_tick: %', sqlerrm; end;
  begin perform public.fire_memos(); exception when others then raise warning 'fire_memos: %', sqlerrm; end;
  begin perform public.fire_sched(); exception when others then raise warning 'fire_sched: %', sqlerrm; end;
  if extract(minute from now())::int % 5 = 0 then
    begin perform public.log_online(); exception when others then raise warning 'log_online: %', sqlerrm; end;
  end if;
  if extract(minute from now())::int = 7 then
    begin delete from cron.job_run_details where end_time < now() - interval '3 days'; exception when others then null; end;
  end if;
end $$;
revoke all on function public.meow_tick() from public, anon, authenticated;

do $$ begin perform cron.unschedule('meow-truce');  exception when others then null; end $$;
do $$ begin perform cron.unschedule('meow-memo');   exception when others then null; end $$;
do $$ begin perform cron.unschedule('meow-sched');  exception when others then null; end $$;
do $$ begin perform cron.unschedule('meow-online'); exception when others then null; end $$;
do $$ begin perform cron.unschedule('meow-tick');   exception when others then null; end $$;
select cron.schedule('meow-tick', '* * * * *', $$select public.meow_tick()$$);

-- 跑完會列出現在的排程：應該只剩 meow-tick（每分鐘）和 meow-cleanup（每天一次）
select jobname, schedule from cron.job order by jobname;

-- 喵喵小窩 更新 75：全站飄屏「有喵友在等配對」
--   有人在「跟陌生人玩」等配對時，伺服器透過即時頻道 meow-lobby 跟所有在線上的人說一聲，
--   大家不管在哪一頁都會看到上方的飄屏，點「一起玩」就直接配對。
--   只有伺服器能發（沒有開放寫入的權限），所以不能被拿來亂發訊息；內容只有遊戲、匿名的「喵友＋4 碼」、貓的顏色。
--   人很多時不會一直洗版：全站每 30 秒最多說一則，同一位還在等的話 3 分鐘才再說一次（給剛上線的人看到）；
--   說過的房間配對到、不等了、關掉時才說「結束了」，飄屏就會收起來。

alter table public.party_rooms add column if not exists ann_at timestamptz;

-- 大家都可以「收聽」meow-lobby（不能發）
do $$ begin
  if to_regclass('realtime.messages') is not null then
    execute 'drop policy if exists meow_lobby_read on realtime.messages';
    execute $p$create policy meow_lobby_read on realtime.messages for select to authenticated using (realtime.topic() = 'meow-lobby')$p$;
  end if;
end $$;

-- 發到 meow-lobby（本機測試沒有 realtime.send 就略過；發失敗也不影響配對）
create or replace function public.party_lobby_send(p_event text, p_payload jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if to_regprocedure('realtime.send(jsonb,text,text,boolean)') is null then return; end if;
  execute 'select realtime.send($1, $2, $3, true)' using p_payload, p_event, 'meow-lobby';
exception when others then null;
end $$;
revoke all on function public.party_lobby_send(text, jsonb) from public, anon, authenticated;

-- 這間房間還有一個人在等：這位 3 分鐘內沒說過、而且全站 30 秒內沒人說過，才說一次
create or replace function public.party_announce(p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r party_rooms; m record;
begin
  select * into r from party_rooms where id = p_room;
  if r.id is null or not r.pub or (r.ann_at is not null and r.ann_at > now() - interval '3 minutes') then return; end if;
  if exists (select 1 from party_rooms where ann_at > now() - interval '30 seconds') then return; end if;
  if (select count(*) from party_members where room_id = p_room) <> 1 then return; end if;
  select pm.user_id, pm.cat into m from party_members pm where pm.room_id = p_room limit 1;
  update party_rooms set ann_at = now() where id = p_room;
  perform party_lobby_send('w', jsonb_build_object('room', r.id, 'game', r.game, 'name', party_anon(m.user_id), 'cat', m.cat,
    'c', left(encode(sha256(convert_to(coalesce((select couple_id from members where user_id = m.user_id limit 1)::text, ''), 'UTF8')), 'hex'), 12)));
end $$;
revoke all on function public.party_announce(uuid) from public, anon, authenticated;

create or replace function public.party_lobby_trg() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_room uuid := coalesce(new.room_id, old.room_id);
begin
  if not exists (select 1 from party_rooms where id = v_room and pub) then return null; end if;
  if tg_op = 'INSERT' and (select count(*) from party_members where room_id = v_room) = 1 then perform party_announce(v_room);
  elsif exists (select 1 from party_rooms where id = v_room and ann_at is not null) then perform party_lobby_send('x', jsonb_build_object('room', v_room)); end if;
  return null;
end $$;
revoke all on function public.party_lobby_trg() from public, anon, authenticated;
drop trigger if exists party_lobby_mem on public.party_members;
create trigger party_lobby_mem after insert or delete on public.party_members for each row execute function public.party_lobby_trg();

create or replace function public.party_lobby_gone() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.pub and old.ann_at is not null then perform party_lobby_send('x', jsonb_build_object('room', old.id)); end if;
  return null;
end $$;
revoke all on function public.party_lobby_gone() from public, anon, authenticated;
drop trigger if exists party_lobby_del on public.party_rooms;
create trigger party_lobby_del after delete on public.party_rooms for each row execute function public.party_lobby_gone();

create or replace function public.party_mine() returns json
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_pub boolean; mine party_rooms; o party_rooms; v_cid uuid; v_cat text;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select m.room_id, r.pub into v_id, v_pub from party_members m join party_rooms r on r.id = m.room_id
    where m.user_id = auth.uid() and r.last_at > now() - interval '1 day' order by m.joined_at desc limit 1;
  if v_id is null then return null; end if;
  if v_pub then
    update party_rooms set last_at = now() where id = v_id and (select count(*) from party_members where room_id = v_id) = 1;
    update party_members set cat = coalesce((select cat from members where user_id = auth.uid()), cat) where room_id = v_id and user_id = auth.uid();
    -- 還在一個人等：看看有沒有更早在等同一個遊戲的喵友
    select * into mine from party_rooms where id = v_id;
    if (select count(*) from party_members where room_id = v_id) = 1 and not exists (select 1 from party_bans where user_id = auth.uid()) then
      select couple_id, cat into v_cid, v_cat from members where user_id = auth.uid() limit 1;
      select pr.* into o from party_rooms pr
        where pr.pub and pr.id <> v_id and pr.game = mine.game and (pr.created_at, pr.id) < (mine.created_at, mine.id) and party_can_meet(pr, v_cid)
        order by pr.created_at limit 1 for update skip locked;
      if o.id is not null then
        perform party_out(auth.uid());
        insert into party_members(room_id, user_id, name, cat) values (o.id, auth.uid(), party_anon(auth.uid()), coalesce(v_cat, 'orange'));
        update party_rooms set last_at = now() where id = o.id;
        return party_info(o.id);
      end if;
    end if;
    perform party_announce(v_id);   -- 還在等：有機會就再跟全站說一次（update 75，有限制次數）
  else
    -- 換了貓咪或暱稱，房間裡也跟著換
    update party_members pm set name = mm.name, cat = coalesce(mm.cat, pm.cat) from members mm
      where pm.room_id = v_id and pm.user_id = auth.uid() and mm.user_id = auth.uid() and (pm.name <> mm.name or pm.cat is distinct from mm.cat);
  end if;
  return party_info(v_id);
end $$;
revoke all on function public.party_mine() from public, anon;
grant execute on function public.party_mine() to authenticated;

select '全站飄屏準備好了' as result;

-- 喵喵小窩 更新 76：貓貓股市全站紅包，每個人的現金 +20000
--   理由：站長輸得很慘，可是站長都沒作弊，所以很棒，獎勵自己（順便大家一起）兩萬！
--   只會發一次：用 stock_gift_log 記住發過了，不小心跑兩次也不會重複加。
--   紅包不算「賺到的」：今天、這週的起跑資產一起加 20000，排行榜的賺錢比例不會被灌水。

create table if not exists public.stock_gift_log (id text primary key, n int not null default 0, at timestamptz not null default now());
alter table public.stock_gift_log enable row level security;

do $$
declare k int;
begin
  insert into stock_gift_log (id) values ('gift_20000_20261122') on conflict do nothing;
  if found then
    update stock_acct set cash = cash + 20000, wk_base = wk_base + 20000, dy_base = dy_base + 20000;
    get diagnostics k = row_count;
    update stock_gift_log set n = k where id = 'gift_20000_20261122';
  end if;
end $$;

select '已經發給 ' || n || ' 個股票帳戶，每人 +20000' as result from stock_gift_log where id = 'gift_20000_20261122';

-- 喵喵小窩 更新 77：紅包不要算進「總損益」
--   update_76 發的 20000 紅包讓大家的總損益、總排行的賺錢數字都多了 20000。
--   現在每個帳戶多記一欄 gift（拿過的紅包），總損益和總排行都會扣掉它，就跟救濟金一樣不算賺到的。
--   可以重複跑：只會幫還沒記到紅包的帳戶記一次。

alter table public.stock_acct add column if not exists gift numeric not null default 0;
update stock_acct set gift = 20000
  where gift = 0 and created_at <= (select at from stock_gift_log where id = 'gift_20000_20261122');

-- 狀態（總排行的賺錢數字扣掉紅包；回傳 gift 給前端算總損益）
create or replace function public.stock_status() returns json
language plpgsql security definer set search_path = public as $$
declare a stock_acct; st stock_state; mine numeric; cid uuid; res json; nb jsonb; mysolo boolean; okat timestamptz; hits jsonb := '[]'::jsonb; al jsonb; k text; hv jsonb; wk0 date := stock_week(now()); mypct numeric;
begin
  perform stock_advance();
  a := stock_me();
  nb := stock_check(null);
  select * into a from stock_acct where user_id = auth.uid();
  select * into st from stock_state where id = 1;
  mine := stock_assets(a.cash, a.hold, st.p);
  mypct := case when a.wk_base > 0 then mine / a.wk_base - 1 else 0 end;
  select couple_id into cid from members where user_id = auth.uid();
  mysolo := stock_solo(cid);
  okat := coalesce(a.rank_ok_at, now());
  al := a.alerts;
  for k, hv in select * from jsonb_each(a.alerts) loop
    if exists (select 1 from stock_ticks where t >= (hv->>'at')::bigint and ((hv->>'d' = 'u' and (p->>k)::numeric >= (hv->>'p')::numeric) or (hv->>'d' = 'd' and (p->>k)::numeric <= (hv->>'p')::numeric))) then
      hits := hits || jsonb_build_object('sym', k, 'p', hv->'p', 'd', hv->'d'); al := al - k;
    end if;
  end loop;
  if al is distinct from a.alerts then update stock_acct set alerts = al where user_id = auth.uid(); end if;
  with v as (select o.user_id, coalesce(o.rank_ok_at, now()) <= now() ok, stock_assets(o.cash, o.hold, st.p) val, o.gift, case when o.wk = wk0 and o.wk_base > 0 then stock_assets(o.cash, o.hold, st.p) / o.wk_base - 1 end pct from stock_acct o where o.trades > 0 and (coalesce(o.rank_ok_at, now()) <= now() or o.user_id = auth.uid())),
       n as (select x.* from (select m.couple_id, sum(v.val - 10000 - v.gift) profit, sum(v.val) total, stock_solo(m.couple_id) solo, bool_and(v.ok) ok from v join members m on m.user_id = v.user_id where v.ok or m.couple_id = cid group by 1) x where x.solo = mysolo)
  select json_build_object(
    't', st.t, 'px', st.p, 'ref', st.ref,
    'open', stock_open(now()), 'next', stock_next(now()),
    'spark', (select json_agg(x.p order by x.t) from (select t, p, row_number() over (order by t desc) rn from stock_ticks order by t desc limit 60) x where x.rn % 2 = 1),
    'cash', a.cash, 'hold', a.hold, 'assets', mine, 'bail', a.bail, 'gift', a.gift, 'can_bail', (mine < 1000 and a.bail_day is distinct from (now() at time zone 'Asia/Taipei')::date),
    'news', coalesce((select json_agg(json_build_object('t', n.t, 'sym', n.sym, 'good', n.good, 'k', n.k, 'pct', n.pct) order by n.id desc) from (select * from stock_news order by id desc limit 20) n), '[]'::json),
    'trades', coalesce((select json_agg(json_build_object('at', extract(epoch from x.at)::bigint, 'sym', x.sym, 'qty', x.qty, 'price', x.price, 'fee', x.fee, 'kind', x.kind) order by x.id desc) from (select * from stock_trades where user_id = auth.uid() order by id desc limit 30) x), '[]'::json),
    'rank', (select count(*) + 1 from v where ok and v.val > mine),
    'players', (select count(*) from v where ok),
    'top', coalesce((select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat, 'assets', x.val, 'me', x.user_id = auth.uid()) order by x.val desc)
      from (select * from v where ok order by val desc limit 10) x join members m on m.user_id = x.user_id), '[]'::json),
    'nest', coalesce((select json_agg(json_build_object('uid', m.user_id, 'assets', stock_assets(o.cash, o.hold, st.p))) from members m join stock_acct o on o.user_id = m.user_id where m.couple_id = cid), '[]'::json),
    'badges', a.badges, 'new_badges', nb, 'stories', a.stories, 'now', extract(epoch from now())::bigint,
    'dy_base', a.dy_base, 'wk_base', a.wk_base, 'wpct', round(mypct * 100, 2),
    'wrank', (select count(*) + 1 from v where ok and v.pct > mypct), 'wplayers', (select count(*) from v where ok and v.pct is not null),
    'wtop', coalesce((select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat, 'pct', round(x.pct * 100, 2), 'me', x.user_id = auth.uid()) order by x.pct desc)
      from (select * from v where ok and pct is not null order by pct desc limit 10) x join members m on m.user_id = x.user_id), '[]'::json),
    'ydy', a.ydy, 'ybase', a.ybase, 'ydiff', round(a.ydiff, 2),
    'yref', (select p from stock_ticks where t < floor(extract(epoch from (date_trunc('day', now() at time zone 'Asia/Taipei') - interval '1 day') at time zone 'Asia/Taipei') / 60) order by t desc limit 1),
    'td', st.td, 'fund', st.fund, 'watch', a.watch, 'alerts', al, 'hits', hits, 'resv', stock_resv(auth.uid()), 'pro', true,
    'orders', coalesce((select json_agg(json_build_object('id', x.id, 'sym', x.sym, 'side', x.side, 'price', x.price, 'qty', x.qty, 'status', x.status, 'at', extract(epoch from x.at)::bigint, 'done_price', x.done_price) order by (x.status = 'o') desc, x.id desc)
      from (select * from stock_orders where user_id = auth.uid() order by (status = 'o') desc, id desc limit 30) x), '[]'::json),
    'nsolo', mysolo, 'rank_ok', okat <= now(), 'rank_ok_at', extract(epoch from okat)::bigint, 'nprofit', (select round(profit, 2) from n where couple_id = cid), 'ntotal', (select round(total, 2) from n where couple_id = cid),
    'nrank', (select count(*) + 1 from n where ok and couple_id <> cid and profit > coalesce((select profit from n where couple_id = cid), -1e12)), 'nests', (select count(*) from n where ok or couple_id = cid),
    'ntop', coalesce((select json_agg(json_build_object('profit', round(x.profit, 2), 'total', round(x.total, 2), 'me', x.couple_id = cid,
        'who', (select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat) order by m.user_id) from members m where m.couple_id = x.couple_id)) order by x.profit desc)
      from (select * from n where ok order by profit desc limit 10) x), '[]'::json)
  ) into res;
  return res;
end $$;
revoke all on function public.stock_status() from public, anon;
grant execute on function public.stock_status() to authenticated;

-- 破產重來：現金回到 10000，紅包也一起歸零（不然總損益會被多扣）
create or replace function public.stock_reset() returns json
language plpgsql security definer set search_path = public as $$
declare a stock_acct;
begin
  perform stock_advance();
  a := stock_me();
  if a.reset_at is not null and a.reset_at > now() - interval '3 days' then
    return json_build_object('ok', false, 'reason', 'cooldown', 'until', extract(epoch from a.reset_at + interval '3 days')::bigint);
  end if;
  update stock_acct set cash = 10000, hold = '{}'::jsonb, bail = 0, gift = 0, last_at = clock_timestamp(), reset_at = now(),
    rank_ok_at = now() + interval '3 days', dy = stock_tday(now()), dy_base = 10000, wk = stock_week(now()), wk_base = 10000, ydy = null, ybase = null, ydiff = null
  where user_id = auth.uid();
  delete from stock_trades where user_id = auth.uid();
  update stock_orders set status = 'c', done_at = now() where user_id = auth.uid() and status = 'o';
  return json_build_object('ok', true);
end $$;
revoke all on function public.stock_reset() from public, anon;
grant execute on function public.stock_reset() to authenticated;

select '已經記好 ' || count(*) || ' 個帳戶的紅包，總損益不會再算到紅包' as result from stock_acct where gift > 0;

-- 喵喵小窩 更新 78：貓貓股市再多 6 家公司上市（共 30 家，全部虛構）
--   鬍鬚雷達（科技）、喵星經紀（娛樂）、鯛魚燒烘焙（吃喝）、毛毛巴士（交通）、呼嚕健身房（健康綠能）、招財小判證券（金融）
--   新公司只能加在最後面（序號不能變，連動新聞用序號），stock_defs／stock_meta／stock_sector／stock_links 和前端 CO／INFO／SEC 都要一起加。

create or replace function public.stock_defs() returns table(sym text, base numeric, vol numeric) language sql immutable as $$
  values ('MEOW', 520::numeric, 0.0022::numeric), ('PAW', 210, 0.0012), ('TOY', 128, 0.0020), ('CAN', 86, 0.0013),
         ('FISH', 64, 0.0017), ('SAND', 42, 0.0015), ('NAP', 35, 0.0018), ('NIP', 18, 0.0030),
         ('CLAW', 310, 0.0026), ('TREE', 240, 0.0014), ('COIN', 150, 0.0013), ('TUNA', 96, 0.0015),
         ('LASR', 74, 0.0025), ('YARN', 52, 0.0016), ('SUN', 28, 0.0021), ('MILK', 12, 0.0032),
         ('MAIL', 132, 0.0017), ('VET', 410, 0.0012), ('COMB', 46, 0.0019), ('SOFA', 58, 0.0016),
         ('BELL', 88, 0.0010), ('FLY', 33, 0.0028), ('DRIP', 24, 0.0022), ('SAFE', 165, 0.0011),
         ('WHSK', 275, 0.0024), ('STAR', 62, 0.0029), ('TAI', 38, 0.0019), ('BUS', 71, 0.0015),
         ('GYM', 29, 0.0023), ('LUCK', 118, 0.0013)
$$;
revoke all on function public.stock_defs() from public, anon, authenticated;

-- 每分鐘基本成交量、本益比、財報日位移、除息日位移
create or replace function public.stock_meta() returns table(sym text, bv int, pe numeric, eo int, dofs int) language sql immutable as $$
  values ('MEOW', 900, 28::numeric, 0, 0), ('PAW', 1600, 12, 1, 4), ('TOY', 1800, 22, 2, 8), ('CAN', 2600, 15, 3, 12),
         ('FISH', 3200, 10, 4, 16), ('SAND', 4200, 16, 5, 20), ('NAP', 5000, 14, 6, 24), ('NIP', 9000, 35, 0, 2),
         ('CLAW', 1200, 24, 1, 6), ('TREE', 1300, 13, 2, 10), ('COIN', 1900, 11, 3, 14), ('TUNA', 2400, 17, 4, 18),
         ('LASR', 3000, 30, 5, 22), ('YARN', 3800, 12, 6, 26), ('SUN', 6500, 18, 0, 1), ('MILK', 12000, 45, 1, 5),
         ('MAIL', 1700, 19, 2, 3), ('VET', 1000, 26, 3, 7), ('COMB', 4500, 21, 4, 11), ('SOFA', 3600, 13, 5, 15),
         ('BELL', 2800, 15, 6, 19), ('FLY', 7000, 40, 0, 23), ('DRIP', 6000, 20, 1, 25), ('SAFE', 1500, 11, 2, 27),
         ('WHSK', 1100, 27, 3, 9), ('STAR', 3400, 33, 4, 13), ('TAI', 5200, 18, 5, 17), ('BUS', 2900, 14, 6, 21),
         ('GYM', 6800, 24, 0, 9), ('LUCK', 2000, 12, 1, 13)
$$;
revoke all on function public.stock_meta() from public, anon, authenticated;

-- 產業分類
create or replace function public.stock_sector(p_sym text) returns text language sql immutable as $$
  select case
    when p_sym in ('MEOW','CLAW','BELL','DRIP','SAND','WHSK') then 'tech'
    when p_sym in ('PAW','COIN','SAFE','LUCK') then 'fin'
    when p_sym in ('CAN','TUNA','MILK','TAI') then 'food'
    when p_sym in ('TOY','LASR','STAR') then 'fun'
    when p_sym in ('FISH','MAIL','FLY','BUS') then 'move'
    when p_sym in ('NAP','YARN','SOFA','TREE','COMB') then 'life'
    when p_sym in ('NIP','VET','SUN','GYM') then 'care'
    else 'other' end
$$;
revoke all on function public.stock_sector(text) from public, anon, authenticated;

-- 誰影響誰：f > 0 同方向（上下游、合作），f < 0 反方向（對手）
create or replace function public.stock_links() returns table(src text, dst text, f numeric) language sql immutable as $$
  values ('CAN','FISH',0.35::numeric), ('CAN','TUNA',-0.3), ('TUNA','CAN',-0.3), ('TUNA','FISH',0.3),
         ('MEOW','CLAW',-0.35), ('CLAW','MEOW',-0.35), ('MEOW','TOY',0.25), ('MEOW','LASR',0.25), ('MEOW','BELL',0.2), ('CLAW','DRIP',0.25),
         ('PAW','COIN',-0.25), ('COIN','PAW',-0.25), ('PAW','TREE',0.3), ('SAFE','VET',0.25),
         ('VET','NIP',0.3), ('NIP','VET',0.25), ('TOY','LASR',-0.25), ('LASR','TOY',-0.25),
         ('MAIL','NAP',0.3), ('FISH','MAIL',0.25), ('FLY','FISH',-0.2), ('SUN','DRIP',0.2),
         ('TREE','SOFA',0.3), ('TREE','YARN',0.15), ('SOFA','YARN',0.2), ('COMB','YARN',0.15), ('BELL','MAIL',0.2), ('MILK','CAN',0.2),
         ('WHSK','MEOW',0.25), ('MEOW','WHSK',0.2), ('CLAW','WHSK',-0.15), ('STAR','TOY',0.2), ('STAR','LASR',0.2), ('TOY','STAR',0.15),
         ('TAI','FISH',0.25), ('TAI','MILK',-0.2), ('MILK','TAI',-0.2), ('BUS','FLY',-0.2), ('BUS','MAIL',0.15), ('FLY','BUS',-0.2),
         ('GYM','VET',0.2), ('GYM','CAN',-0.15), ('LUCK','PAW',-0.25), ('PAW','LUCK',-0.25), ('LUCK','COIN',0.2)
$$;
revoke all on function public.stock_links() from public, anon, authenticated;

-- 新公司用基準價掛牌（已經有價格的公司不動），補上財報資料，舊的走勢圖補平平的線
do $$
declare add jsonb; f jsonb;
begin
  select jsonb_object_agg(d.sym, stock_rt(d.base)) into add from stock_defs() d;
  select jsonb_object_agg(m.sym, jsonb_build_object('e', jsonb_build_array(q, q, q, q), 'd', '[]'::jsonb)) into f
    from (select m.sym, round(d.base / m.pe / 4, 2) q from stock_meta() m join stock_defs() d on d.sym = m.sym) m;
  update stock_state set p = add || p, ref = add || ref, raw = add || coalesce(raw, p),
    wref = case when wref is null then null else add || wref end,
    fund = f || coalesce(fund, '{}'::jsonb) where id = 1;
  update stock_ticks set p = add || p where not (p ? 'LUCK');
end $$;

select count(*) as "上市公司數" from stock_defs();

-- 站長後台：直接幫使用者改生日（不用叫 ta 重填），再加一個「大家的生日」列表確認有沒有改到
-- admin_bday_set(邀請碼, 暱稱, 'MM-DD')：有填過就改掉、沒填過就幫 ta 填；admin_at 記下是站長改的
-- admin_bday_list()：最近填／改的生日（最多 200 筆），站長改過的會標出來
alter table public.user_bday add column if not exists admin_at timestamptz;

create or replace function public.admin_bday_set(p_code text, p_name text, p_md text) returns json
language plpgsql security definer set search_path = public as $$
declare u uuid; m int; d int; nm text;
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  if p_md !~ '^[0-9]{2}-[0-9]{2}$' then return json_build_object('ok', false, 'reason', 'bad'); end if;
  m := split_part(p_md, '-', 1)::int; d := split_part(p_md, '-', 2)::int;
  if m < 1 or m > 12 or d < 1 or d > (array[31,29,31,30,31,30,31,31,30,31,30,31])[m] then return json_build_object('ok', false, 'reason', 'bad'); end if;
  select m2.user_id, m2.name into u, nm from members m2 join couples c on c.id = m2.couple_id
   where upper(c.code) = upper(trim(p_code)) and m2.name = trim(p_name) limit 1;
  if u is null then return json_build_object('ok', false, 'reason', 'not_found'); end if;
  insert into user_bday(user_id, md, admin_at) values (u, p_md, now())
    on conflict (user_id) do update set md = excluded.md, set_at = now(), admin_at = now();
  return json_build_object('ok', true, 'name', nm, 'md', p_md);
end $$;

create or replace function public.admin_bday_list() returns json
language plpgsql security definer set search_path = public as $$
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  return coalesce((select json_agg(x) from (
    select m.name, c.code, b.md, b.set_at, b.admin_at
      from user_bday b join members m on m.user_id = b.user_id join couples c on c.id = m.couple_id
     order by b.set_at desc limit 200) x), '[]'::json);
end $$;

revoke all on function public.admin_bday_set(text, text, text) from public, anon;
revoke all on function public.admin_bday_list() from public, anon;
grant execute on function public.admin_bday_set(text, text, text) to authenticated;
grant execute on function public.admin_bday_list() to authenticated;

-- 配對檢舉修正：
-- 1. 檢舉的人看不到對方的真實暱稱和邀請碼了（以前寫在回報裡，檢舉的人在「我和站長的對話」看得到）
--    真實身分只有站長在後台「配對檢舉」看得到；以前的檢舉回報也一起把真實身分拿掉
-- 2. 記下「最後一步是誰下的、多久沒動」：party_rooms.last_by／moved_at（party_cas 會寫）
--    檢舉「一直不動」時，如果最後一步是對方下的（＝輪到自己），就擋下來，提醒「現在輪到你喔」
--    每筆檢舉記下當時的情況（party_reports.note），站長後台看得到，可以判斷是誰在掛機
alter table public.party_rooms add column if not exists last_by uuid;
alter table public.party_rooms add column if not exists moved_at timestamptz;
alter table public.party_reports add column if not exists note text;

create or replace function public.party_cas(p_room uuid, p_version int, p_state jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare v int;
begin
  if not public.in_party(p_room) then raise exception 'not_in_room'; end if;
  if octet_length(coalesce(p_state, 'null'::jsonb)::text) > 20000 then raise exception 'too_big'; end if;
  update party_rooms set state = p_state, version = version + 1, last_at = now(), last_by = auth.uid(), moved_at = now()
    where id = p_room and version = p_version returning version into v;
  return v;
end $$;

create or replace function public.party_report(p_reason text) returns json
language plpgsql security definer set search_path = public as $$
declare v_room uuid; v_other uuid; v_game text; v_last uuid; v_moved timestamptz; my_name text; my_code text; my_cid uuid;
  v_reason text := left(coalesce(nullif(trim(p_reason), ''), '沒寫'), 40); v_note text; n int; secs int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select m.room_id, r.game, r.last_by, r.moved_at into v_room, v_game, v_last, v_moved
    from party_members m join party_rooms r on r.id = m.room_id where m.user_id = auth.uid() and r.pub limit 1;
  if v_room is null then return json_build_object('error', 'no_room'); end if;
  select user_id into v_other from party_members where room_id = v_room and user_id <> auth.uid() limit 1;
  secs := case when v_moved is null then null else extract(epoch from now() - v_moved)::int end;
  -- 檢舉「不動」但最後一步是對方下的：現在輪到自己，不算對方掛機
  if v_other is not null and v_reason like '%不動%' and v_last = v_other then
    return json_build_object('error', 'your_turn');
  end if;
  v_note := case when v_moved is null then '還沒有人下過'
                 when v_last = auth.uid() then '最後一步是檢舉的人下的（等對方 ' || secs || ' 秒）'
                 when v_last = v_other then '最後一步是被檢舉的人下的（' || secs || ' 秒前）'
                 else '最後一步：' || secs || ' 秒前' end;
  if v_other is not null then
    insert into party_blocks(user_id, other, reason, game) values (auth.uid(), v_other, v_reason, v_game)
      on conflict (user_id, other) do update set reason = excluded.reason, game = excluded.game, at = now();
    if (select count(*) from party_reports where reporter = auth.uid() and at > now() - interval '1 day') < 20 then
      insert into party_reports(reporter, target, reason, game, note) values (auth.uid(), v_other, v_reason, v_game, v_note);
    end if;
    select count(*) into n from party_reports where target = v_other;
    select mm.name, c.code, c.id into my_name, my_code, my_cid from members mm join couples c on c.id = mm.couple_id where mm.user_id = auth.uid();
    if (select count(*) from feedback where user_id = auth.uid() and created_at > now() - interval '1 day' and body like '【配對檢舉】%') < 10 then
      -- 這則回報檢舉的人自己也看得到，所以只寫匿名名字；真實身分在站長後台「配對檢舉」
      insert into feedback(couple_id, user_id, name, code, body) values (my_cid, auth.uid(), coalesce(my_name, ''), coalesce(my_code, ''),
        left('【配對檢舉】' || party_anon(v_other) || '・遊戲 ' || v_game || '・原因：' || v_reason || '・' || v_note
          || '・ta 總共被檢舉 ' || n || ' 次（真實身分和禁止配對在站長後台「配對檢舉」）', 500));
    end if;
  end if;
  perform party_out(auth.uid());
  return json_build_object('ok', true);
end $$;

create or replace function public.admin_party_reports() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  return coalesce((select json_agg(x order by x.banned desc, x.n desc, x.last desc) from (
    select r.target as id, party_anon(r.target) as anon, m.name, m.cat, c.code,
      count(*) as n, count(distinct r.reporter) as who, max(r.at) as last,
      (select json_agg(json_build_object('reason', q.reason, 'game', q.game, 'at', q.at, 'note', q.note) order by q.at desc) from (select * from party_reports q2 where q2.target = r.target order by at desc limit 5) q) as recent,
      exists (select 1 from party_bans b where b.user_id = r.target) as banned
    from party_reports r left join members m on m.user_id = r.target left join couples c on c.id = m.couple_id
    group by r.target, m.name, m.cat, c.code) x), '[]'::json);
end $$;

-- 以前的檢舉回報：拿掉被檢舉人的真實暱稱和邀請碼
update public.feedback set body = regexp_replace(body, '（暱稱「[^」]*」，小窩 [^）]*）', '')
 where body like '【配對檢舉】%' and body ~ '（暱稱「';

revoke all on function public.party_cas(uuid, int, jsonb) from public, anon;
revoke all on function public.party_report(text) from public, anon;
revoke all on function public.admin_party_reports() from public, anon;
grant execute on function public.party_cas(uuid, int, jsonb) to authenticated;
grant execute on function public.party_report(text) to authenticated;
grant execute on function public.admin_party_reports() to authenticated;

-- 乞丐貓（站長送大家的小禮物）：每個人開一次禮物盒，伺服器隨機給 12 種顏色其中一種（pc1～pc12），之後不能換
-- 站長小窩（couples.is_owner）裡的人全部顏色都可以用
-- 換手機重新加入（同小窩同暱稱）會拿回原本的顏色
create table if not exists public.poorcat_got (
  couple_id uuid not null references public.couples on delete cascade,
  name text not null,
  uid uuid,
  col int not null check (col between 1 and 12),
  at timestamptz not null default now(),
  primary key (couple_id, name)
);
create index if not exists poorcat_got_uid on public.poorcat_got(uid);
alter table public.poorcat_got enable row level security;

create or replace function public.poorcat_col(p_couple uuid, p_name text, p_uid uuid) returns int
language sql stable security definer set search_path = public as $$
  select col from poorcat_got where (couple_id = p_couple and name = p_name) or uid = p_uid order by at limit 1;
$$;

create or replace function public.poorcat_me() returns json
language plpgsql stable security definer set search_path = public as $$
declare m members; v_all boolean;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select * into m from members where user_id = auth.uid();
  if m.user_id is null then return json_build_object('col', null, 'all', false); end if;
  select coalesce(is_owner, false) into v_all from couples where id = m.couple_id;
  return json_build_object('col', poorcat_col(m.couple_id, m.name, m.user_id), 'all', coalesce(v_all, false));
end $$;

create or replace function public.poorcat_open() returns json
language plpgsql security definer set search_path = public as $$
declare m members; v_all boolean; c int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select * into m from members where user_id = auth.uid();
  if m.user_id is null then return json_build_object('ok', false, 'reason', 'no_member'); end if;
  select coalesce(is_owner, false) into v_all from couples where id = m.couple_id;
  if v_all then return json_build_object('ok', true, 'all', true); end if;
  c := poorcat_col(m.couple_id, m.name, m.user_id);
  if c is not null then return json_build_object('ok', true, 'col', c, 'new', false); end if;
  c := 1 + floor(random() * 12)::int;
  insert into poorcat_got(couple_id, name, uid, col) values (m.couple_id, m.name, m.user_id, c) on conflict (couple_id, name) do nothing;
  c := poorcat_col(m.couple_id, m.name, m.user_id);
  return json_build_object('ok', true, 'col', c, 'new', true);
end $$;

-- 選貓的檢查：加上乞丐貓（其他照舊）
create or replace function public.member_cat_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.cat = 'star' and (tg_op = 'INSERT' or old.cat is distinct from 'star')
     and not exists (select 1 from survey_resp where user_id = new.user_id and sid = 's1')
     and not exists (select 1 from survey_move m join survey_resp r on r.user_id = m.uid and r.sid = 's1' where m.couple_id = new.couple_id and m.name = new.name) then
    new.cat := case when tg_op = 'UPDATE' then old.cat else 'orange' end;
  end if;
  if new.cat ~ '^bd' and (tg_op = 'INSERT' or old.cat is distinct from new.cat)
     and (new.cat !~ '^bd[1-9]$'
       or (not exists (select 1 from bday_got where user_id = new.user_id and col = substr(new.cat, 3)::int)
       and not exists (select 1 from bday_move m join bday_got g on g.user_id = m.uid and g.col = substr(new.cat, 3)::int where m.couple_id = new.couple_id and m.name = new.name))) then
    new.cat := case when tg_op = 'UPDATE' then old.cat else 'orange' end;
  end if;
  if new.cat = 'pj' and (tg_op = 'INSERT' or old.cat is distinct from 'pj')
     and not gift_has(new.couple_id, new.name, new.user_id, 'pj') then
    new.cat := case when tg_op = 'UPDATE' then old.cat else 'orange' end;
  end if;
  if new.cat ~ '^pc' and (tg_op = 'INSERT' or old.cat is distinct from new.cat)
     and (new.cat !~ '^pc([1-9]|1[0-2])$'
       or (not coalesce((select is_owner from couples where id = new.couple_id), false)
           and poorcat_col(new.couple_id, new.name, new.user_id) is distinct from substr(new.cat, 3)::int)) then
    new.cat := case when tg_op = 'UPDATE' then old.cat else 'orange' end;
  end if;
  return new;
end $$;

revoke all on function public.poorcat_col(uuid, text, uuid) from public, anon, authenticated;
revoke all on function public.member_cat_guard() from public, anon, authenticated;
revoke all on function public.poorcat_me() from public, anon;
revoke all on function public.poorcat_open() from public, anon;
grant execute on function public.poorcat_me() to authenticated;
grant execute on function public.poorcat_open() to authenticated;

-- ======================== update_82_catlife.sql ========================
-- 喵喵小窩 更新 82：新遊戲「貓貓的一生」全站排行榜（每個人自己排，不管是什麼模式的小窩）
--  1. catlife_rank()：前 30 名＋自己的名次，比活最久（月數），一樣久比喵生分數；名字只給第一個字
--  2. 防作弊：最多活 30 歲 11 個月（371 個月）、分數最多 999；紀錄只能在玩完一局（次數 +1）時變好
--  存檔用原本的 game_state（遊戲 'catlife'），不用新的表格

create or replace function public.catlife_rank() returns json
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); res json;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  with x as (
    select m.user_id, m.name, m.cat, least((e.value)::int, 371) as best,
      case when (g.state->'score'->>e.key) ~ '^[0-9]{1,4}$' then least((g.state->'score'->>e.key)::int, 999) else 0 end as sc
    from game_state g
    cross join lateral jsonb_each_text(case when jsonb_typeof(g.state->'best') = 'object' then g.state->'best' else '{}'::jsonb end) e
    join members m on m.user_id::text = e.key and m.couple_id = g.couple_id
    where g.game = 'catlife' and e.value ~ '^[0-9]{1,4}$'
  ), r as (select *, rank() over (order by best desc, sc desc) as rk from x where best > 0)
  select json_build_object(
    'top', coalesce((select json_agg(json_build_object('rk', rk, 'best', best, 'sc', sc, 'me', user_id = me,
        'name', case when user_id = me then name else left(name, 1) || '＊' end, 'cat', cat) order by rk, user_id)
      from (select * from r order by rk, user_id limit 30) t), '[]'::json),
    'mine', (select json_build_object('rk', rk, 'best', best, 'sc', sc) from r where user_id = me))
  into res;
  return res;
end $$;
revoke all on function public.catlife_rank() from public, anon;
grant execute on function public.catlife_rank() to authenticated;

create or replace function public.catlife_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare me text := auth.uid()::text; ob int := 0; nb int; os int := 0; ns int; op int := 0; np int;
begin
  if new.game <> 'catlife' or jsonb_typeof(new.state) <> 'object' then return new; end if;
  if auth.uid() is null then return new; end if;
  if tg_op = 'UPDATE' then
    if (old.state->'best'->>me) ~ '^[0-9]{1,9}$' then ob := (old.state->'best'->>me)::int; end if;
    if (old.state->'score'->>me) ~ '^[0-9]{1,9}$' then os := (old.state->'score'->>me)::int; end if;
    if (old.state->'plays'->>me) ~ '^[0-9]{1,9}$' then op := (old.state->'plays'->>me)::int; end if;
  end if;
  nb := case when (new.state->'best'->>me) ~ '^[0-9]{1,9}$' then (new.state->'best'->>me)::int else ob end;
  ns := case when (new.state->'score'->>me) ~ '^[0-9]{1,9}$' then (new.state->'score'->>me)::int else os end;
  np := case when (new.state->'plays'->>me) ~ '^[0-9]{1,9}$' then (new.state->'plays'->>me)::int else op end;
  if np < op then np := op; end if;
  -- 紀錄只能在玩完一局的時候變好（更久，或一樣久但分數更高），而且不能超過上限
  if (nb, ns) is distinct from (ob, os) and not (np = op + 1 and nb <= 371 and ns <= 999 and (nb > ob or (nb = ob and ns > os))) then nb := ob; ns := os; end if;
  new.state := jsonb_set(jsonb_set(jsonb_set(new.state, '{best}', coalesce(case when jsonb_typeof(new.state->'best') = 'object' then new.state->'best' end, '{}'::jsonb)),
    '{score}', coalesce(case when jsonb_typeof(new.state->'score') = 'object' then new.state->'score' end, '{}'::jsonb)),
    '{plays}', coalesce(case when jsonb_typeof(new.state->'plays') = 'object' then new.state->'plays' end, '{}'::jsonb));
  new.state := jsonb_set(new.state, array['best', me], to_jsonb(nb));
  new.state := jsonb_set(new.state, array['score', me], to_jsonb(ns));
  new.state := jsonb_set(new.state, array['plays', me], to_jsonb(np));
  return new;
end $$;
drop trigger if exists catlife_guard on public.game_state;
create trigger catlife_guard before insert or update of state on public.game_state for each row execute function public.catlife_guard();
revoke all on function public.catlife_guard() from public, anon, authenticated;

select '貓貓的一生排行榜開好了' as result;

-- 喵喵小窩 更新 83：貓貓股市「小窩合作」排名改成「平均每人賺多少」
--   以前是把小窩所有人賺的錢加起來比，人越多的小窩（例如家人 6 個人）越佔便宜。
--   現在改成：小窩裡有下過單的人，賺的錢加起來再除以人數。紅包、救濟金一樣不算。
--   單人小窩還是自己一個榜。只改 stock_status()，可以重複跑。

create or replace function public.stock_status() returns json
language plpgsql security definer set search_path = public as $$
declare a stock_acct; st stock_state; mine numeric; cid uuid; res json; nb jsonb; mysolo boolean; okat timestamptz; hits jsonb := '[]'::jsonb; al jsonb; k text; hv jsonb; wk0 date := stock_week(now()); mypct numeric;
begin
  perform stock_advance();
  a := stock_me();
  nb := stock_check(null);
  select * into a from stock_acct where user_id = auth.uid();
  select * into st from stock_state where id = 1;
  mine := stock_assets(a.cash, a.hold, st.p);
  mypct := case when a.wk_base > 0 then mine / a.wk_base - 1 else 0 end;
  select couple_id into cid from members where user_id = auth.uid();
  mysolo := stock_solo(cid);
  okat := coalesce(a.rank_ok_at, now());
  al := a.alerts;
  for k, hv in select * from jsonb_each(a.alerts) loop
    if exists (select 1 from stock_ticks where t >= (hv->>'at')::bigint and ((hv->>'d' = 'u' and (p->>k)::numeric >= (hv->>'p')::numeric) or (hv->>'d' = 'd' and (p->>k)::numeric <= (hv->>'p')::numeric))) then
      hits := hits || jsonb_build_object('sym', k, 'p', hv->'p', 'd', hv->'d'); al := al - k;
    end if;
  end loop;
  if al is distinct from a.alerts then update stock_acct set alerts = al where user_id = auth.uid(); end if;
  with v as (select o.user_id, coalesce(o.rank_ok_at, now()) <= now() ok, stock_assets(o.cash, o.hold, st.p) val, o.gift, case when o.wk = wk0 and o.wk_base > 0 then stock_assets(o.cash, o.hold, st.p) / o.wk_base - 1 end pct from stock_acct o where o.trades > 0 and (coalesce(o.rank_ok_at, now()) <= now() or o.user_id = auth.uid())),
       n as (select x.* from (select m.couple_id, sum(v.val - 10000 - v.gift) / count(*) profit, sum(v.val) total, count(*) cnt, stock_solo(m.couple_id) solo, bool_and(v.ok) ok from v join members m on m.user_id = v.user_id where v.ok or m.couple_id = cid group by 1) x where x.solo = mysolo)
  select json_build_object(
    't', st.t, 'px', st.p, 'ref', st.ref,
    'open', stock_open(now()), 'next', stock_next(now()),
    'spark', (select json_agg(x.p order by x.t) from (select t, p, row_number() over (order by t desc) rn from stock_ticks order by t desc limit 60) x where x.rn % 2 = 1),
    'cash', a.cash, 'hold', a.hold, 'assets', mine, 'bail', a.bail, 'gift', a.gift, 'can_bail', (mine < 1000 and a.bail_day is distinct from (now() at time zone 'Asia/Taipei')::date),
    'news', coalesce((select json_agg(json_build_object('t', n.t, 'sym', n.sym, 'good', n.good, 'k', n.k, 'pct', n.pct) order by n.id desc) from (select * from stock_news order by id desc limit 20) n), '[]'::json),
    'trades', coalesce((select json_agg(json_build_object('at', extract(epoch from x.at)::bigint, 'sym', x.sym, 'qty', x.qty, 'price', x.price, 'fee', x.fee, 'kind', x.kind) order by x.id desc) from (select * from stock_trades where user_id = auth.uid() order by id desc limit 30) x), '[]'::json),
    'rank', (select count(*) + 1 from v where ok and v.val > mine),
    'players', (select count(*) from v where ok),
    'top', coalesce((select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat, 'assets', x.val, 'me', x.user_id = auth.uid()) order by x.val desc)
      from (select * from v where ok order by val desc limit 10) x join members m on m.user_id = x.user_id), '[]'::json),
    'nest', coalesce((select json_agg(json_build_object('uid', m.user_id, 'assets', stock_assets(o.cash, o.hold, st.p))) from members m join stock_acct o on o.user_id = m.user_id where m.couple_id = cid), '[]'::json),
    'badges', a.badges, 'new_badges', nb, 'stories', a.stories, 'now', extract(epoch from now())::bigint,
    'dy_base', a.dy_base, 'wk_base', a.wk_base, 'wpct', round(mypct * 100, 2),
    'wrank', (select count(*) + 1 from v where ok and v.pct > mypct), 'wplayers', (select count(*) from v where ok and v.pct is not null),
    'wtop', coalesce((select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat, 'pct', round(x.pct * 100, 2), 'me', x.user_id = auth.uid()) order by x.pct desc)
      from (select * from v where ok and pct is not null order by pct desc limit 10) x join members m on m.user_id = x.user_id), '[]'::json),
    'ydy', a.ydy, 'ybase', a.ybase, 'ydiff', round(a.ydiff, 2),
    'yref', (select p from stock_ticks where t < floor(extract(epoch from (date_trunc('day', now() at time zone 'Asia/Taipei') - interval '1 day') at time zone 'Asia/Taipei') / 60) order by t desc limit 1),
    'td', st.td, 'fund', st.fund, 'watch', a.watch, 'alerts', al, 'hits', hits, 'resv', stock_resv(auth.uid()), 'pro', true,
    'orders', coalesce((select json_agg(json_build_object('id', x.id, 'sym', x.sym, 'side', x.side, 'price', x.price, 'qty', x.qty, 'status', x.status, 'at', extract(epoch from x.at)::bigint, 'done_price', x.done_price) order by (x.status = 'o') desc, x.id desc)
      from (select * from stock_orders where user_id = auth.uid() order by (status = 'o') desc, id desc limit 30) x), '[]'::json),
    'nsolo', mysolo, 'rank_ok', okat <= now(), 'rank_ok_at', extract(epoch from okat)::bigint, 'nprofit', (select round(profit, 2) from n where couple_id = cid), 'ntotal', (select round(total, 2) from n where couple_id = cid), 'ncnt', (select cnt from n where couple_id = cid),
    'nrank', (select count(*) + 1 from n where ok and couple_id <> cid and profit > coalesce((select profit from n where couple_id = cid), -1e12)), 'nests', (select count(*) from n where ok or couple_id = cid),
    'ntop', coalesce((select json_agg(json_build_object('profit', round(x.profit, 2), 'total', round(x.total, 2), 'cnt', x.cnt, 'me', x.couple_id = cid,
        'who', (select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat) order by m.user_id) from members m where m.couple_id = x.couple_id)) order by x.profit desc)
      from (select * from n where ok order by profit desc limit 10) x), '[]'::json)
  ) into res;
  return res;
end $$;
revoke all on function public.stock_status() from public, anon;
grant execute on function public.stock_status() to authenticated;

-- 喵喵小窩 更新 84：VIP 小窩（站長送的特別待遇）
--   couples 多一欄 vip。vip 的小窩跟站長小窩一樣：乞丐貓 12 種顏色都能選。
--   （站長後台只有站長小窩有，vip 不會有。排行榜照常參加。）
--   貓幣、家具、娃娃、壽星貓這些是另外跑 supabase/vip_fill.sql 一次給。
--   要把某個小窩設成 VIP：站長在 SQL 頁面跑 update couples set vip = true where code = '邀請碼';（邀請碼不寫進倉庫）
--   可以重複跑。

alter table public.couples add column if not exists vip boolean not null default false;

create or replace function public.nest_vip(p_cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_owner or vip from couples where id = p_cid), false)
$$;
revoke all on function public.nest_vip(uuid) from public, anon, authenticated;

create or replace function public.poorcat_me() returns json
language plpgsql stable security definer set search_path = public as $$
declare m members; v_all boolean;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select * into m from members where user_id = auth.uid();
  if m.user_id is null then return json_build_object('col', null, 'all', false); end if;
  v_all := nest_vip(m.couple_id);
  return json_build_object('col', poorcat_col(m.couple_id, m.name, m.user_id), 'all', coalesce(v_all, false));
end $$;

create or replace function public.poorcat_open() returns json
language plpgsql security definer set search_path = public as $$
declare m members; v_all boolean; c int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select * into m from members where user_id = auth.uid();
  if m.user_id is null then return json_build_object('ok', false, 'reason', 'no_member'); end if;
  v_all := nest_vip(m.couple_id);
  if v_all then return json_build_object('ok', true, 'all', true); end if;
  c := poorcat_col(m.couple_id, m.name, m.user_id);
  if c is not null then return json_build_object('ok', true, 'col', c, 'new', false); end if;
  c := 1 + floor(random() * 12)::int;
  insert into poorcat_got(couple_id, name, uid, col) values (m.couple_id, m.name, m.user_id, c) on conflict (couple_id, name) do nothing;
  c := poorcat_col(m.couple_id, m.name, m.user_id);
  return json_build_object('ok', true, 'col', c, 'new', true);
end $$;

create or replace function public.member_cat_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.cat = 'star' and (tg_op = 'INSERT' or old.cat is distinct from 'star')
     and not exists (select 1 from survey_resp where user_id = new.user_id and sid = 's1')
     and not exists (select 1 from survey_move m join survey_resp r on r.user_id = m.uid and r.sid = 's1' where m.couple_id = new.couple_id and m.name = new.name) then
    new.cat := case when tg_op = 'UPDATE' then old.cat else 'orange' end;
  end if;
  if new.cat ~ '^bd' and (tg_op = 'INSERT' or old.cat is distinct from new.cat)
     and (new.cat !~ '^bd[1-9]$'
       or (not exists (select 1 from bday_got where user_id = new.user_id and col = substr(new.cat, 3)::int)
       and not exists (select 1 from bday_move m join bday_got g on g.user_id = m.uid and g.col = substr(new.cat, 3)::int where m.couple_id = new.couple_id and m.name = new.name))) then
    new.cat := case when tg_op = 'UPDATE' then old.cat else 'orange' end;
  end if;
  if new.cat = 'pj' and (tg_op = 'INSERT' or old.cat is distinct from 'pj')
     and not gift_has(new.couple_id, new.name, new.user_id, 'pj') then
    new.cat := case when tg_op = 'UPDATE' then old.cat else 'orange' end;
  end if;
  if new.cat ~ '^pc' and (tg_op = 'INSERT' or old.cat is distinct from new.cat)
     and (new.cat !~ '^pc([1-9]|1[0-2])$'
       or (not nest_vip(new.couple_id)
           and poorcat_col(new.couple_id, new.name, new.user_id) is distinct from substr(new.cat, 3)::int)) then
    new.cat := case when tg_op = 'UPDATE' then old.cat else 'orange' end;
  end if;
  return new;
end $$;

revoke all on function public.member_cat_guard() from public, anon, authenticated;
revoke all on function public.poorcat_me() from public, anon;
revoke all on function public.poorcat_open() from public, anon;
grant execute on function public.poorcat_me() to authenticated;
grant execute on function public.poorcat_open() to authenticated;

-- 喵喵小窩 更新 85：VIP 小窩不參加等級排行榜（跟站長小窩一樣）
--   lv_rank()（總排行）、lv_rank_week()（本週排行）都不列 VIP 小窩；VIP 小窩自己打開排行榜會看到「VIP 小窩不參加排名」。
--   要先跑過 update_84（nest_vip）。可以重複跑。

create or replace function public.lv_rank() returns json
language plpgsql security definer set search_path = public as $$
declare cid uuid := my_couple(); md text; res json;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if cid is null then raise exception 'not_member'; end if;
  md := coalesce((select state->>'mode' from game_state where couple_id = cid and game = 'room'), 'couple');
  with x as (
    select g.couple_id, case when jsonb_typeof(g.state->'hearts') = 'number' then least(floor((g.state->>'hearts')::numeric), 99999999)::int else 0 end as h
    from game_state g join couples c on c.id = g.couple_id and not nest_vip(c.id)
    where g.game = 'moqi'
      and coalesce((select r.state->>'mode' from game_state r where r.couple_id = g.couple_id and r.game = 'room'), 'couple') = md
      and (select count(*) from members m where m.couple_id = g.couple_id) between case when md = 'solo' then 1 else 2 end and case when md = 'family' then 6 when md = 'solo' then 1 else 2 end
  ), r as (select couple_id, h, rank() over (order by h desc) as rk from x where h > 0)
  select json_build_object('mode', md, 'total', (select count(*) from r),
    'owner', nest_vip(cid), 'vip', coalesce((select vip and not is_owner from couples where id = cid), false),
    'top', coalesce((select json_agg(json_build_object('rk', t.rk, 'h', t.h, 'me', t.couple_id = cid,
        'wing', (select case when w.state->>'wing' = 'devil' then 'devil' else 'angel' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'wc', (select case when w.state->>'wc' in ('gold','pink','galaxy','mint','rainbow') then w.state->>'wc' else 'gold' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'dc', (select case when w.state->>'dc' in ('red','purple','blue','gold','pink','green') then w.state->>'dc' else 'red' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'who', (select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat) order by m.created_at) from members m where m.couple_id = t.couple_id))
        order by t.rk, t.couple_id) from (select * from r order by rk, couple_id limit 30) t), '[]'::json),
    'mine', (select json_build_object('rk', rk, 'h', h) from r where couple_id = cid))
  into res;
  return res;
end $$;

create or replace function public.lv_rank_week() returns json
language plpgsql security definer set search_path = public as $$
declare cid uuid := my_couple(); md text; res json;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if cid is null then raise exception 'not_member'; end if;
  md := coalesce((select state->>'mode' from game_state where couple_id = cid and game = 'room'), 'couple');
  with x as (
    select g.couple_id, case when jsonb_typeof(g.state->'hearts') = 'number' then least(floor((g.state->>'hearts')::numeric), 99999999)::int else 0 end as tot,
      coalesce((select w.n from lv_week w where w.couple_id = g.couple_id and w.wk = lv_wk()), 0) as h
    from game_state g join couples c on c.id = g.couple_id and not nest_vip(c.id)
    where g.game = 'moqi'
      and coalesce((select r.state->>'mode' from game_state r where r.couple_id = g.couple_id and r.game = 'room'), 'couple') = md
      and (select count(*) from members m where m.couple_id = g.couple_id) between case when md = 'solo' then 1 else 2 end and case when md = 'family' then 6 when md = 'solo' then 1 else 2 end
  ), r as (select couple_id, h, tot, rank() over (order by h desc) as rk from x where h > 0)
  select json_build_object('mode', md, 'total', (select count(*) from r),
    'owner', nest_vip(cid), 'vip', coalesce((select vip and not is_owner from couples where id = cid), false),
    'wk', lv_wk(), 'top', coalesce((select json_agg(json_build_object('rk', t.rk, 'h', t.h, 'tot', t.tot, 'me', t.couple_id = cid,
        'wing', (select case when w.state->>'wing' = 'devil' then 'devil' else 'angel' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'wc', (select case when w.state->>'wc' in ('gold','pink','galaxy','mint','rainbow') then w.state->>'wc' else 'gold' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'dc', (select case when w.state->>'dc' in ('red','purple','blue','gold','pink','green') then w.state->>'dc' else 'red' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'who', (select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat) order by m.created_at) from members m where m.couple_id = t.couple_id))
        order by t.rk, t.couple_id) from (select * from r order by rk, couple_id limit 30) t), '[]'::json),
    'mine', (select json_build_object('rk', rk, 'h', h, 'tot', tot) from r where couple_id = cid))
  into res;
  return res;
end $$;

revoke all on function public.lv_rank() from public, anon;
grant execute on function public.lv_rank() to authenticated;
revoke all on function public.lv_rank_week() from public, anon;
grant execute on function public.lv_rank_week() to authenticated;

-- ======================== update_86_catlife_rank2.sql ========================
-- 喵喵小窩 更新 86：貓貓的一生排行榜升級
--  1. 貓最多可以活到 38 歲 11 個月：防作弊上限從 371 改成 467 個月
--  2. catlife_rank() 多回傳最長紀錄那隻貓的花色（bc）、階級（bt 0~4）、結局（be），
--     前端用來畫出那隻貓的造型、稱號和框框。只回傳檢查過的值（花色、結局只能是固定的那幾種）
--  存檔一樣在 game_state（遊戲 'catlife'），最長紀錄的細節存在 state.bt[uid] = {c, t, e}

create or replace function public.catlife_rank() returns json
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); res json;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  with x as (
    select m.user_id, m.name, m.cat, least((e.value)::int, 467) as best,
      case when (g.state->'score'->>e.key) ~ '^[0-9]{1,4}$' then least((g.state->'score'->>e.key)::int, 999) else 0 end as sc,
      case when g.state->'bt'->e.key->>'c' in ('orange','white','calico','black','gray') then g.state->'bt'->e.key->>'c' end as bc,
      case when (g.state->'bt'->e.key->>'t') ~ '^[0-4]$' then (g.state->'bt'->e.key->>'t')::int else 0 end as bt,
      case when g.state->'bt'->e.key->>'e' in ('envoy','space','mage','nine','immortal','legend','top','love','family','hero','old','mid','hurt','young') then g.state->'bt'->e.key->>'e' end as be
    from game_state g
    cross join lateral jsonb_each_text(case when jsonb_typeof(g.state->'best') = 'object' then g.state->'best' else '{}'::jsonb end) e
    join members m on m.user_id::text = e.key and m.couple_id = g.couple_id
    where g.game = 'catlife' and e.value ~ '^[0-9]{1,4}$'
  ), r as (select *, rank() over (order by best desc, sc desc) as rk from x where best > 0)
  select json_build_object(
    'top', coalesce((select json_agg(json_build_object('rk', rk, 'best', best, 'sc', sc, 'bc', bc, 'bt', bt, 'be', be, 'me', user_id = me,
        'name', case when user_id = me then name else left(name, 1) || '＊' end, 'cat', cat) order by rk, user_id)
      from (select * from r order by rk, user_id limit 30) t), '[]'::json),
    'mine', (select json_build_object('rk', rk, 'best', best, 'sc', sc, 'bc', bc, 'bt', bt, 'be', be) from r where user_id = me))
  into res;
  return res;
end $$;
revoke all on function public.catlife_rank() from public, anon;
grant execute on function public.catlife_rank() to authenticated;

create or replace function public.catlife_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare me text := auth.uid()::text; ob int := 0; nb int; os int := 0; ns int; op int := 0; np int; obt jsonb; ok boolean;
begin
  if new.game <> 'catlife' or jsonb_typeof(new.state) <> 'object' then return new; end if;
  if auth.uid() is null then return new; end if;
  if tg_op = 'UPDATE' then
    if (old.state->'best'->>me) ~ '^[0-9]{1,9}$' then ob := (old.state->'best'->>me)::int; end if;
    if (old.state->'score'->>me) ~ '^[0-9]{1,9}$' then os := (old.state->'score'->>me)::int; end if;
    if (old.state->'plays'->>me) ~ '^[0-9]{1,9}$' then op := (old.state->'plays'->>me)::int; end if;
    obt := old.state->'bt'->me;
  end if;
  nb := case when (new.state->'best'->>me) ~ '^[0-9]{1,9}$' then (new.state->'best'->>me)::int else ob end;
  ns := case when (new.state->'score'->>me) ~ '^[0-9]{1,9}$' then (new.state->'score'->>me)::int else os end;
  np := case when (new.state->'plays'->>me) ~ '^[0-9]{1,9}$' then (new.state->'plays'->>me)::int else op end;
  if np < op then np := op; end if;
  -- 紀錄只能在玩完一局的時候變好（更久，或一樣久但分數更高），而且不能超過上限（38 歲 11 個月）
  ok := np = op + 1 and nb <= 467 and ns <= 999 and (nb > ob or (nb = ob and ns > os));
  if not ok then nb := ob; ns := os; end if;
  -- 最長紀錄那隻貓的細節（花色、階級、結局）也只有破紀錄的時候能換
  if not ok and new.state ? 'bt' then
    new.state := jsonb_set(new.state, '{bt}', case when jsonb_typeof(new.state->'bt') = 'object' then new.state->'bt' else '{}'::jsonb end);
    new.state := case when obt is null then new.state #- array['bt', me] else jsonb_set(new.state, array['bt', me], obt) end;
  end if;
  new.state := jsonb_set(jsonb_set(jsonb_set(new.state, '{best}', coalesce(case when jsonb_typeof(new.state->'best') = 'object' then new.state->'best' end, '{}'::jsonb)),
    '{score}', coalesce(case when jsonb_typeof(new.state->'score') = 'object' then new.state->'score' end, '{}'::jsonb)),
    '{plays}', coalesce(case when jsonb_typeof(new.state->'plays') = 'object' then new.state->'plays' end, '{}'::jsonb));
  new.state := jsonb_set(new.state, array['best', me], to_jsonb(nb));
  new.state := jsonb_set(new.state, array['score', me], to_jsonb(ns));
  new.state := jsonb_set(new.state, array['plays', me], to_jsonb(np));
  return new;
end $$;
drop trigger if exists catlife_guard on public.game_state;
create trigger catlife_guard before insert or update of state on public.game_state for each row execute function public.catlife_guard();
revoke all on function public.catlife_guard() from public, anon, authenticated;

select '貓貓的一生排行榜升級好了' as result;

-- 喵喵小窩 更新 87：「全部小貓解鎖」的小窩
--   couples 多一欄 allcats。打開的小窩，每個人都能選所有限定貓：博士貓、睡衣小貓、9 隻壽星貓、12 色乞丐貓。
--   其他東西（貓幣、家具、排行榜）都照舊，不是 VIP。站長小窩、VIP 小窩也一起算進來。
--   要打開某個小窩：站長在 SQL 頁面跑 update couples set allcats = true where code = '邀請碼';（邀請碼不寫進倉庫）
--   前端看 poorcat_me() 回傳的 cats。可以重複跑。

alter table public.couples add column if not exists allcats boolean not null default false;

create or replace function public.nest_allcats(p_cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_owner or vip or allcats from couples where id = p_cid), false)
$$;
revoke all on function public.nest_allcats(uuid) from public, anon, authenticated;

create or replace function public.poorcat_me() returns json
language plpgsql stable security definer set search_path = public as $$
declare m members; v_all boolean;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select * into m from members where user_id = auth.uid();
  if m.user_id is null then return json_build_object('col', null, 'all', false); end if;
  v_all := nest_allcats(m.couple_id);
  return json_build_object('col', poorcat_col(m.couple_id, m.name, m.user_id), 'all', coalesce(v_all, false), 'cats', coalesce(v_all, false));
end $$;

create or replace function public.poorcat_open() returns json
language plpgsql security definer set search_path = public as $$
declare m members; v_all boolean; c int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select * into m from members where user_id = auth.uid();
  if m.user_id is null then return json_build_object('ok', false, 'reason', 'no_member'); end if;
  v_all := nest_allcats(m.couple_id);
  if v_all then return json_build_object('ok', true, 'all', true); end if;
  c := poorcat_col(m.couple_id, m.name, m.user_id);
  if c is not null then return json_build_object('ok', true, 'col', c, 'new', false); end if;
  c := 1 + floor(random() * 12)::int;
  insert into poorcat_got(couple_id, name, uid, col) values (m.couple_id, m.name, m.user_id, c) on conflict (couple_id, name) do nothing;
  c := poorcat_col(m.couple_id, m.name, m.user_id);
  return json_build_object('ok', true, 'col', c, 'new', true);
end $$;

create or replace function public.member_cat_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- 全部小貓解鎖的小窩（allcats）、站長小窩、VIP 小窩：限定貓都能選（只檢查名字是不是真的有這隻）
  if nest_allcats(new.couple_id) and (new.cat in ('star','pj') or new.cat ~ '^bd[1-9]$' or new.cat ~ '^pc([1-9]|1[0-2])$') then return new; end if;
  if new.cat = 'star' and (tg_op = 'INSERT' or old.cat is distinct from 'star')
     and not exists (select 1 from survey_resp where user_id = new.user_id and sid = 's1')
     and not exists (select 1 from survey_move m join survey_resp r on r.user_id = m.uid and r.sid = 's1' where m.couple_id = new.couple_id and m.name = new.name) then
    new.cat := case when tg_op = 'UPDATE' then old.cat else 'orange' end;
  end if;
  if new.cat ~ '^bd' and (tg_op = 'INSERT' or old.cat is distinct from new.cat)
     and (new.cat !~ '^bd[1-9]$'
       or (not exists (select 1 from bday_got where user_id = new.user_id and col = substr(new.cat, 3)::int)
       and not exists (select 1 from bday_move m join bday_got g on g.user_id = m.uid and g.col = substr(new.cat, 3)::int where m.couple_id = new.couple_id and m.name = new.name))) then
    new.cat := case when tg_op = 'UPDATE' then old.cat else 'orange' end;
  end if;
  if new.cat = 'pj' and (tg_op = 'INSERT' or old.cat is distinct from 'pj')
     and not gift_has(new.couple_id, new.name, new.user_id, 'pj') then
    new.cat := case when tg_op = 'UPDATE' then old.cat else 'orange' end;
  end if;
  if new.cat ~ '^pc' and (tg_op = 'INSERT' or old.cat is distinct from new.cat)
     and (new.cat !~ '^pc([1-9]|1[0-2])$'
       or (not nest_vip(new.couple_id)
           and poorcat_col(new.couple_id, new.name, new.user_id) is distinct from substr(new.cat, 3)::int)) then
    new.cat := case when tg_op = 'UPDATE' then old.cat else 'orange' end;
  end if;
  return new;
end $$;

revoke all on function public.member_cat_guard() from public, anon, authenticated;
revoke all on function public.poorcat_me() from public, anon;
revoke all on function public.poorcat_open() from public, anon;
grant execute on function public.poorcat_me() to authenticated;
grant execute on function public.poorcat_open() to authenticated;

-- 喵喵小窩 更新 88：小窩刪除紀錄＋快被刪除的小窩
--   1. 每刪掉一個小窩，就記下什麼時候、為什麼被刪（couple_dellog，只有站長看得到）
--      原因：wait14 等人超過 14 天、idle90 90 天沒人用、empty 沒有人的空小窩、
--            self 自己按刪除、left 最後一個人離開、join 加入別的小窩、admin 站長刪除
--   2. admin_nest_watch()：站長後台看「快被刪掉的等人小窩」和「最近被刪的小窩」
--   可以重複跑。

create table if not exists public.couple_dellog (
  id bigserial primary key,
  at timestamptz not null default now(),
  couple_id uuid,
  code text,
  mode text,
  n int,              -- 刪掉時有幾個人
  names text,         -- 刪掉時成員的暱稱
  created_at timestamptz,
  last_at timestamptz, -- 最後一次有人用
  msgs int,           -- 總共幾則訊息
  reason text
);
alter table public.couple_dellog enable row level security;   -- 不開任何權限，只能用下面的函式看
revoke all on public.couple_dellog from public, anon, authenticated;
create index if not exists couple_dellog_at on public.couple_dellog (at desc);

-- 小窩最後一次有人用的時間（成員上線、遊戲存檔、訊息，取最新的）
create or replace function public.nest_last_at(p_cid uuid) returns timestamptz
language sql stable security definer set search_path = public as $$
  select greatest(
    (select c.created_at from couples c where c.id = p_cid),
    (select max(greatest(m.seen_at, m.updated_at)) from members m where m.couple_id = p_cid),
    (select max(g.updated_at) from game_state g where g.couple_id = p_cid and g.game <> 'room'),
    (select max(x.created_at) from messages x where x.couple_id = p_cid))
$$;
revoke all on function public.nest_last_at(uuid) from public, anon, authenticated;

create or replace function public.couple_dellog_trg() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_n int; v_why text; v_uid uuid := auth.uid(); v_mine uuid;
begin
  select count(*) into v_n from members where couple_id = old.id;
  if v_uid is null then
    -- 排程（每天清理）或站長在 SQL 頁面刪的
    v_why := case when v_n = 0 then 'empty'
                  when old.created_at < now() - interval '90 days' and nest_last_at(old.id) < now() - interval '90 days' then 'idle90'
                  else 'wait14' end;
  else
    select couple_id into v_mine from members where user_id = v_uid;
    v_why := case when v_mine = old.id then 'self'
                  when is_site_owner() then 'admin'
                  when v_mine is not null then 'join'
                  else 'left' end;
  end if;
  insert into couple_dellog (couple_id, code, mode, n, names, created_at, last_at, msgs, reason)
  values (old.id, old.code,
    coalesce((select g.state->>'mode' from game_state g where g.couple_id = old.id and g.game = 'room'), 'couple'),
    v_n, (select string_agg(m.name, '、' order by m.created_at) from members m where m.couple_id = old.id),
    old.created_at, nest_last_at(old.id), (select count(*) from messages x where x.couple_id = old.id), v_why);
  -- 只留 120 天
  if random() < 0.05 then delete from couple_dellog where at < now() - interval '120 days'; end if;
  return old;
exception when others then
  return old;   -- 紀錄失敗也不能擋到刪除
end $$;
revoke all on function public.couple_dellog_trg() from public, anon, authenticated;
drop trigger if exists couple_dellog_trg on public.couples;
create trigger couple_dellog_trg before delete on public.couples for each row execute function public.couple_dellog_trg();

-- 站長後台：快被刪掉的等人小窩（5 天內）＋最近 100 個被刪的小窩
create or replace function public.admin_nest_watch() returns json
language plpgsql security definer set search_path = public as $$
declare res json;
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  with w as (
    select c.id, c.code, c.created_at,
      coalesce((select g.state->>'mode' from game_state g where g.couple_id = c.id and g.game = 'room'), 'couple') as mode,
      (select string_agg(m.name, '、') from members m where m.couple_id = c.id) as names,
      nest_last_at(c.id) as last_at
    from couples c
    where not coalesce(c.is_owner, false)
      and (select count(*) from members m where m.couple_id = c.id) between 1 and 1
  ), s as (
    select *, greatest(created_at, last_at) + interval '14 days' as del_at from w where mode <> 'solo'
  )
  select json_build_object(
    'soon_n', (select count(*) from s where del_at < now() + interval '5 days'),
    'soon', coalesce((select json_agg(json_build_object('code', code, 'mode', mode, 'names', names, 'created_at', created_at, 'last_at', last_at, 'del_at', del_at) order by del_at)
                      from (select * from s where del_at < now() + interval '5 days' order by del_at limit 100) t), '[]'::json),
    'week', (select json_object_agg(reason, n) from (select reason, count(*) n from couple_dellog where at > now() - interval '7 days' group by reason) r),
    'log', coalesce((select json_agg(json_build_object('at', at, 'code', code, 'mode', mode, 'n', n, 'names', names, 'created_at', created_at, 'last_at', last_at, 'msgs', msgs, 'reason', reason) order by at desc)
                     from (select * from couple_dellog order by at desc limit 100) t), '[]'::json))
  into res;
  return res;
end $$;
revoke all on function public.admin_nest_watch() from public, anon;
grant execute on function public.admin_nest_watch() to authenticated;

select '小窩刪除紀錄開始記錄了' as result;

-- 喵喵小窩 更新 89：「喵喵別亂碰」無盡模式全站排行榜
--   存檔在 game_state（遊戲 'nobump:自己 uid 前 8 碼'），無盡模式最久 state.ib（單位 0.1 秒）、玩了幾次 state.ip、那次的最高連擊 state.ic
--   防作弊：最久紀錄只能在「玩完一局」（ip 加 1）的時候變好、不能超過 600 秒、離上次存檔要過了那麼多秒；只能改自己那一份
--   nobump_rank()：前 30 名＋自己的名次（別人的名字只顯示第一個字）
--   可以重複跑。

create or replace function public.nobump_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare ob int := 0; nb int; op int := 0; np int; oc int := 0; nc int; mine boolean;
begin
  if new.game not like 'nobump:%' or jsonb_typeof(new.state) <> 'object' then return new; end if;
  if auth.uid() is null then return new; end if;
  mine := new.game = 'nobump:' || left(auth.uid()::text, 8);
  if tg_op = 'UPDATE' then
    if (old.state->>'ib') ~ '^[0-9]{1,6}$' then ob := (old.state->>'ib')::int; end if;
    if (old.state->>'ip') ~ '^[0-9]{1,6}$' then op := (old.state->>'ip')::int; end if;
    if (old.state->>'ic') ~ '^[0-9]{1,6}$' then oc := (old.state->>'ic')::int; end if;
  end if;
  nb := case when (new.state->>'ib') ~ '^[0-9]{1,6}$' then (new.state->>'ib')::int else ob end;
  np := case when (new.state->>'ip') ~ '^[0-9]{1,6}$' then (new.state->>'ip')::int else op end;
  nc := case when (new.state->>'ic') ~ '^[0-9]{1,6}$' then (new.state->>'ic')::int else oc end;
  if np < op or not mine then np := op; end if;
  -- 紀錄只能在玩完一局的時候變好，不能超過 600 秒；不是自己的存檔不能改紀錄
  -- 而且離上一次存檔要至少過了「這次撐的秒數」（無盡模式玩的時候不會存檔，所以真的玩了 N 秒，上次存檔一定在 N 秒以前）
  if not (mine and tg_op = 'UPDATE' and np = op + 1 and nb > ob and nb <= 6000 and nc <= 2000
          and old.updated_at <= now() - make_interval(secs => nb / 10.0 - 2)) then nb := ob; nc := oc; end if;
  new.state := jsonb_set(jsonb_set(jsonb_set(new.state, '{ib}', to_jsonb(nb)), '{ip}', to_jsonb(np)), '{ic}', to_jsonb(nc));
  return new;
end $$;
drop trigger if exists nobump_guard on public.game_state;
create trigger nobump_guard before insert or update of state on public.game_state for each row execute function public.nobump_guard();
revoke all on function public.nobump_guard() from public, anon, authenticated;

create or replace function public.nobump_rank() returns json
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); res json;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  with x as (
    select m.user_id, m.name, m.cat, (g.state->>'ib')::int as best,
      case when (g.state->>'ic') ~ '^[0-9]{1,6}$' then (g.state->>'ic')::int else 0 end as ic
    from game_state g
    join members m on m.couple_id = g.couple_id and left(m.user_id::text, 8) = substr(g.game, 8)
    where g.game like 'nobump:%' and (g.state->>'ib') ~ '^[0-9]{1,6}$'
  ), r as (select *, rank() over (order by best desc, ic desc) as rk from x where best > 0)
  select json_build_object(
    'top', coalesce((select json_agg(json_build_object('rk', rk, 'best', best, 'ic', ic, 'me', user_id = me,
        'name', case when user_id = me then name else left(name, 1) || '＊' end, 'cat', cat) order by rk, user_id)
      from (select * from r order by rk, user_id limit 30) t), '[]'::json),
    'total', (select count(*) from r),
    'mine', (select json_build_object('rk', rk, 'best', best, 'ic', ic) from r where user_id = me))
  into res;
  return res;
end $$;
revoke all on function public.nobump_rank() from public, anon;
grant execute on function public.nobump_rank() to authenticated;

select '喵喵別亂碰排行榜好了' as result;

-- 喵喵小窩 更新 90：「喵喵打字」全站排行榜＋可以開房間／隨機配對比賽
--   一分鐘挑戰：打第一個字時前端呼叫 typing_start（記下開始時間），一分鐘後 typing_submit 交成績
--     伺服器檢查：真的有開始過、離開始過了 50 秒～2 分半、打的字數沒超過人類上限（手機和電腦不一樣）、正確率 80% 以上
--   四個榜：中文／英文（lang zh/en）× 喵喵鍵盤／電腦鍵盤（dev m/p），每人每個榜只留最快的一次
--   typing_rank(lang, dev)：前 30 名＋自己的名次（別人的名字只顯示第一個字）
--   party_games／party_match_games 加上 'typing'
--   可以重複跑。

create table if not exists public.typing_best (
  user_id uuid not null,
  lang text not null,
  dev text not null,
  n int not null,          -- 一分鐘打對幾個字（英文是字母數，含空白）
  acc int not null,        -- 正確率 %
  at timestamptz not null default now(),
  primary key (user_id, lang, dev)
);
alter table public.typing_best enable row level security;   -- 只透過函式讀寫

create table if not exists public.typing_runs (
  user_id uuid primary key,
  lang text not null,
  dev text not null,
  at timestamptz not null default now()
);
alter table public.typing_runs enable row level security;

create or replace function public.typing_start(p_lang text, p_dev text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if p_lang not in ('zh', 'en') or p_dev not in ('m', 'p') then raise exception 'bad_args'; end if;
  insert into typing_runs(user_id, lang, dev, at) values (me, p_lang, p_dev, now())
    on conflict (user_id) do update set lang = excluded.lang, dev = excluded.dev, at = now();
end $$;

create or replace function public.typing_submit(p_lang text, p_dev text, p_n int, p_acc int) returns json
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); r record; cap int; old int; rk int;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if p_lang not in ('zh', 'en') or p_dev not in ('m', 'p') then raise exception 'bad_args'; end if;
  select * into r from typing_runs where user_id = me;
  -- 一定要先 typing_start，而且真的過了大約一分鐘（網路慢也算進去，最多 2 分半）
  if r is null or r.lang <> p_lang or r.dev <> p_dev or r.at > now() - interval '50 seconds' or r.at < now() - interval '150 seconds' then
    delete from typing_runs where user_id = me and r.at < now() - interval '150 seconds';
    return json_build_object('ok', false, 'why', 'time');
  end if;
  delete from typing_runs where user_id = me;
  -- 人類上限：手機（喵喵鍵盤）中文一分鐘 160 字、英文 700 個字母（140 WPM）；電腦中文 250 字、英文 1200 個字母（240 WPM）
  cap := case when p_lang = 'zh' then (case when p_dev = 'm' then 160 else 250 end) else (case when p_dev = 'm' then 700 else 1200 end) end;
  if p_n is null or p_n < 1 or p_n > cap or p_acc is null or p_acc < 80 or p_acc > 100 then
    return json_build_object('ok', false, 'why', 'bad');
  end if;
  if not exists (select 1 from members where user_id = me) then return json_build_object('ok', false, 'why', 'member'); end if;
  select n into old from typing_best where user_id = me and lang = p_lang and dev = p_dev;
  if old is null or p_n > old then
    insert into typing_best(user_id, lang, dev, n, acc, at) values (me, p_lang, p_dev, p_n, p_acc, now())
      on conflict (user_id, lang, dev) do update set n = excluded.n, acc = excluded.acc, at = now();
  end if;
  select count(*) + 1 into rk from typing_best b join members m on m.user_id = b.user_id
    where b.lang = p_lang and b.dev = p_dev and b.n > greatest(p_n, coalesce(old, 0));
  return json_build_object('ok', true, 'best', greatest(p_n, coalesce(old, 0)), 'rank', rk);
end $$;

create or replace function public.typing_rank(p_lang text, p_dev text) returns json
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); res json;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if p_lang not in ('zh', 'en') or p_dev not in ('m', 'p') then raise exception 'bad_args'; end if;
  with x as (
    select distinct on (b.user_id) b.user_id, m.name, m.cat, b.n, b.acc, b.at
    from typing_best b join members m on m.user_id = b.user_id
    where b.lang = p_lang and b.dev = p_dev
    order by b.user_id
  ), r as (select *, rank() over (order by n desc, acc desc) as rk,
           case when p_lang = 'zh' then n else round(n / 5.0)::int end as s from x)
  select json_build_object(
    'top', coalesce((select json_agg(json_build_object('rk', rk, 's', s, 'a', acc, 'me', user_id = me,
        'name', case when user_id = me then name else left(name, 1) || '＊' end, 'cat', cat) order by rk, at)
      from (select * from r order by rk, at limit 30) t), '[]'::json),
    'total', (select count(*) from r),
    'mine', (select json_build_object('rk', rk, 's', s, 'a', acc, 'cat', cat) from r where user_id = me))
  into res;
  return res;
end $$;

revoke all on function public.typing_start(text, text) from public, anon;
revoke all on function public.typing_submit(text, text, int, int) from public, anon;
revoke all on function public.typing_rank(text, text) from public, anon;
grant execute on function public.typing_start(text, text) to authenticated;
grant execute on function public.typing_submit(text, text, int, int) to authenticated;
grant execute on function public.typing_rank(text, text) to authenticated;

-- 開房間、隨機配對都可以選喵喵打字
create or replace function public.party_games() returns text[] language sql immutable as $$
  select array['draw', 'typing', 'pool', 'gomoku', 'chess', 'banqi', 'battleship']
$$;
create or replace function public.party_match_games() returns text[] language sql immutable as $$
  select array['typing', 'pool', 'gomoku', 'chess', 'banqi', 'battleship']
$$;
revoke all on function public.party_games() from public, anon, authenticated;
revoke all on function public.party_match_games() from public, anon, authenticated;

select '喵喵打字排行榜好了' as result;

-- update_91：省資料庫硬碟讀寫（Disk IO 快用完，網站變很卡）
-- 1. members 加 couple_id 索引：每次讀成員、即時通知檢查權限都會照小窩找成員，以前要整張表一列一列看（被看了 500 萬次）
-- 2. 股市K線（stock_history）加快取：以前每個人每次打開都要把好幾天的每分鐘價格全部讀一遍（硬碟讀寫最多的就是它），
--    現在同一檔、同一種K線在同一分鐘（日K／小時K 5 分鐘）內只算一次，其他人直接拿算好的
create index if not exists members_couple_idx on public.members (couple_id);

create table if not exists public.stock_hist_cache (
  sym text not null, r text not null, k bigint not null, data json not null,
  primary key (sym, r)
);
alter table public.stock_hist_cache enable row level security;   -- 沒有 policy：只有函式讀得到
revoke all on public.stock_hist_cache from anon, authenticated;

-- 原本算K線的函式改名成 stock_history_calc（只在第一次跑時改名）
do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'stock_history_calc') then
    alter function public.stock_history(text, text) rename to stock_history_calc;
  end if;
end $$;
revoke all on function public.stock_history_calc(text, text) from public, anon, authenticated;

create or replace function public.stock_history(p_sym text, p_range text) returns json
language plpgsql security definer set search_path = public as $$
declare lt bigint; key bigint; c stock_hist_cache; res json;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if p_sym is null or p_range is null or length(p_range) > 4 then raise exception 'bad_args'; end if;
  select max(t) into lt from stock_ticks;
  key := case when p_range in ('1m', 'tl', '5m', '3h') then coalesce(lt, 0) else coalesce(lt, 0) / 5 end;
  select * into c from stock_hist_cache where sym = p_sym and r = p_range;
  if found and c.k = key then return c.data; end if;
  res := stock_history_calc(p_sym, p_range);   -- 這裡面會檢查代號對不對
  insert into stock_hist_cache (sym, r, k, data) values (p_sym, p_range, key, res)
    on conflict (sym, r) do update set k = excluded.k, data = excluded.data;
  return res;
end $$;
revoke all on function public.stock_history(text, text) from public, anon;
grant execute on function public.stock_history(text, text) to authenticated;

-- update_92：站長可以自己在後台發「緊急公告」（最上面的跑馬燈）和開關「省電模式」
-- site_notice 只有一列（id=1），大家都能讀；只有站長能用 admin_notice_set 改
create table if not exists public.site_notice (
  id int primary key default 1 check (id = 1),
  is_on boolean not null default false,
  txt text not null default '',
  lite boolean not null default false,
  updated_at timestamptz not null default now()
);
-- 第一次建立時，把現在掛著的公告和省電模式搬進來（之後站長在後台改）
insert into public.site_notice (id, is_on, txt, lite) values (1, true, '🐾 緊急公告：小窩今晚比較卡，是伺服器太累了，站長正在修理中！先不要一直重新整理，聊天和遊戲紀錄都不會不見喔～修好會再通知大家 🧡', true) on conflict (id) do nothing;
alter table public.site_notice enable row level security;
drop policy if exists site_notice_read on public.site_notice;
create policy site_notice_read on public.site_notice for select to anon, authenticated using (true);
revoke all on public.site_notice from anon, authenticated;
grant select on public.site_notice to anon, authenticated;

create or replace function public.admin_notice_set(p_on boolean, p_text text, p_lite boolean) returns json
language plpgsql security definer set search_path = public as $$
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  if p_on and length(trim(coalesce(p_text, ''))) = 0 then raise exception 'empty'; end if;
  if length(coalesce(p_text, '')) > 300 then raise exception 'too_long'; end if;
  update site_notice set is_on = coalesce(p_on, false), txt = trim(coalesce(p_text, '')), lite = coalesce(p_lite, false), updated_at = now() where id = 1;
  return (select row_to_json(n) from (select is_on, txt, lite, updated_at from site_notice where id = 1) n);
end $$;
revoke all on function public.admin_notice_set(boolean, text, boolean) from public, anon;
grant execute on function public.admin_notice_set(boolean, text, boolean) to authenticated;

-- 喵喵小窩 更新 93：把「被登出變成新帳號」的人，舊帳號的東西接回新帳號
--   11/30 凌晨伺服器太卡，有些人的手機登入憑證換新失敗、被登出，變成新的匿名帳號；
--   用邀請碼＋同一個暱稱重新加入後，舊帳號的收集冊、遊戲進度、股票…都還在資料庫，只是對不上。
--   1. user_merge_candidates(小時)：找「最近重新加入、同小窩有同暱稱的舊帳號發過訊息」的人（唯讀，不顯示名字）
--   2. user_merge(舊, 新)：把舊帳號的東西搬到新帳號（遊戲存檔裡的 uid、訊息、股票、生日、打字紀錄…）
--      新帳號今晚自己玩的存檔如果跟舊的撞到，以舊的為主，新的備份在 user_merge_log
--   3. user_merge_recent(小時)：把找到的、只有一個舊帳號的人全部接回去
--   這些函式不開權限給任何使用者，只能由站長在 SQL 頁面跑。可以重複執行。

create table if not exists public.user_merge_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  couple_id uuid, old_uid uuid, new_uid uuid,
  bak jsonb,          -- 被蓋掉的新帳號存檔（萬一要還原）
  note text
);
alter table public.user_merge_log enable row level security;
revoke all on public.user_merge_log from public, anon, authenticated;

-- JSON 裡同一層同時有舊、新 uid 當 key 時，拿掉新的（以舊的進度為主），整份往下找
create or replace function public.jsonb_uid_pref_old(j jsonb, o text, n text, o8 text, n8 text) returns jsonb
language plpgsql immutable set search_path = public as $$
declare r jsonb; k text; v jsonb;
begin
  if j is null then return null; end if;
  if jsonb_typeof(j) = 'object' then
    r := '{}'::jsonb;
    for k, v in select * from jsonb_each(j) loop
      if (k = n and j ? o) or (k = n8 and j ? o8) then continue; end if;
      r := r || jsonb_build_object(k, public.jsonb_uid_pref_old(v, o, n, o8, n8));
    end loop;
    return r;
  elsif jsonb_typeof(j) = 'array' then
    return coalesce((select jsonb_agg(public.jsonb_uid_pref_old(e, o, n, o8, n8) order by i) from jsonb_array_elements(j) with ordinality t(e, i)), '[]'::jsonb);
  end if;
  return j;
end $$;
revoke all on function public.jsonb_uid_pref_old(jsonb, text, text, text, text) from public, anon, authenticated;

create or replace function public.user_merge_candidates(p_hours int default 48)
returns table(couple_id uuid, new_uid uuid, old_uid uuid, new_joined timestamptz, old_msgs bigint, old_last timestamptz, olds_for_this int)
language sql stable security definer set search_path = public as $$
  with nm as (
    select m.user_id, m.couple_id, m.name, m.created_at from members m
    where m.created_at > now() - make_interval(hours => p_hours)
  ), c as (
    select nm.couple_id, nm.user_id as new_uid, s.sender as old_uid, nm.created_at as new_joined,
           count(*) as old_msgs, max(s.created_at) as old_last
    from nm join messages s on s.couple_id = nm.couple_id and s.name = nm.name and s.sender <> nm.user_id
    where not exists (select 1 from members x where x.user_id = s.sender)
    group by 1, 2, 3, 4
  )
  select c.*, (count(*) over (partition by c.new_uid))::int from c order by c.new_joined desc;
$$;
revoke all on function public.user_merge_candidates(int) from public, anon, authenticated;

create or replace function public.user_merge(p_old uuid, p_new uuid) returns json
language plpgsql security definer set search_path = public as $$
declare cid uuid; o text := p_old::text; n text := p_new::text; o8 text := left(p_old::text, 8); n8 text := left(p_new::text, 8);
  g record; nk text; parts text[]; st jsonb; moved int := 0; bak jsonb := '[]'::jsonb; acct jsonb;
begin
  if p_old = p_new then raise exception 'same_uid'; end if;
  select m.couple_id into cid from members m where m.user_id = p_new;
  if cid is null then raise exception 'new_not_member'; end if;
  if exists (select 1 from members where user_id = p_old) then raise exception 'old_still_member'; end if;

  -- 1. 遊戲存檔（只動這個小窩的）
  for g in select * from game_state where couple_id = cid and (game like '%' || o8 || '%' or state::text like '%' || o8 || '%') loop
    nk := replace(g.game, o8, n8);
    parts := regexp_match(nk, '^(.+):([0-9a-f]{8})-([0-9a-f]{8})$');      -- 家人雙人遊戲：兩個 uid 要照順序排
    if parts is not null and parts[2] > parts[3] then nk := parts[1] || ':' || parts[3] || '-' || parts[2]; end if;
    st := replace(replace(jsonb_uid_pref_old(g.state, o, n, o8, n8)::text, o, n), o8, n8)::jsonb;
    if nk <> g.game then
      select coalesce(bak, '[]'::jsonb) || coalesce(jsonb_agg(jsonb_build_object('game', x.game, 'state', x.state)), '[]'::jsonb) into bak
        from game_state x where x.couple_id = cid and x.game = nk;
      delete from game_state where couple_id = cid and game = nk;
      update game_state set game = nk, state = st, version = version + 1 where couple_id = cid and game = g.game;
    elsif st is distinct from g.state then
      update game_state set state = st, version = version + 1 where couple_id = cid and game = g.game;
    else continue;
    end if;
    moved := moved + 1;
  end loop;

  -- 2. 聊天訊息、提醒、定時訊息：舊帳號發的變成新帳號的
  update messages set sender = p_new where couple_id = cid and sender = p_old;
  update memo_alarms set to_uid = p_new where couple_id = cid and to_uid = p_old;
  update memo_alarms set from_uid = p_new where couple_id = cid and from_uid = p_old;
  update sched_msgs set from_uid = p_new where couple_id = cid and from_uid = p_old;

  -- 3. 股票：兩個帳戶合併（用原本換手機的合併方式）
  select to_jsonb(a) into acct from stock_acct a where a.user_id = p_old;
  if acct is not null then perform stock_merge_into(p_new, p_old, acct); end if;
  update stock_trades set user_id = p_new where user_id = p_old;
  update stock_orders set user_id = p_new where user_id = p_old;
  delete from stock_rec where user_id = p_new and sym in (select sym from stock_rec where user_id = p_old);
  update stock_rec set user_id = p_new where user_id = p_old;

  -- 4. 其他個人紀錄（撞到時以舊的為主）
  if exists (select 1 from user_bday where user_id = p_old) then delete from user_bday where user_id = p_new; update user_bday set user_id = p_new where user_id = p_old; end if;
  delete from bday_got where user_id = p_new and yr in (select yr from bday_got where user_id = p_old);
  update bday_got set user_id = p_new where user_id = p_old;
  delete from typing_best where user_id = p_new and (lang, dev) in (select lang, dev from typing_best where user_id = p_old);
  update typing_best set user_id = p_new where user_id = p_old;
  if exists (select 1 from typing_runs where user_id = p_old) then delete from typing_runs where user_id = p_new; update typing_runs set user_id = p_new where user_id = p_old; end if;
  delete from survey_resp where user_id = p_new and sid in (select sid from survey_resp where user_id = p_old);
  update survey_resp set user_id = p_new where user_id = p_old;
  delete from survey_seen where user_id = p_new and sid in (select sid from survey_seen where user_id = p_old);
  update survey_seen set user_id = p_new where user_id = p_old;
  delete from lv_checkin where user_id = p_new and (couple_id, day) in (select couple_id, day from lv_checkin where user_id = p_old);
  update lv_checkin set user_id = p_new where user_id = p_old;
  delete from coin_daily where user_id = p_new and day in (select day from coin_daily where user_id = p_old);
  update coin_daily set user_id = p_new where user_id = p_old;
  delete from claw_plays where user_id = p_new and day in (select day from claw_plays where user_id = p_old);
  update claw_plays set user_id = p_new where user_id = p_old;
  update feedback set user_id = p_new where user_id = p_old;
  update poorcat_got set uid = p_new where couple_id = cid and uid = p_old;
  update gift_got set uid = p_new where couple_id = cid and uid = p_old;

  insert into user_merge_log(couple_id, old_uid, new_uid, bak, note) values (cid, p_old, p_new, bak, moved || ' saves');
  return json_build_object('ok', true, 'saves', moved, 'backup', jsonb_array_length(bak));
end $$;
revoke all on function public.user_merge(uuid, uuid) from public, anon, authenticated;

create or replace function public.user_merge_recent(p_hours int default 48) returns json
language plpgsql security definer set search_path = public as $$
declare c record; done int := 0; skipped int := 0; res json; out jsonb := '[]'::jsonb;
begin
  for c in select * from user_merge_candidates(p_hours) loop
    if c.olds_for_this <> 1 then skipped := skipped + 1; continue; end if;   -- 有好幾個舊帳號的，請站長自己確認
    res := user_merge(c.old_uid, c.new_uid);
    out := out || jsonb_build_object('new', left(c.new_uid::text, 8), 'old', left(c.old_uid::text, 8), 'res', res::jsonb);
    done := done + 1;
  end loop;
  return json_build_object('merged', done, 'skipped', skipped, 'detail', out);
end $$;
revoke all on function public.user_merge_recent(int) from public, anon, authenticated;

select '接回舊帳號的工具裝好了' as result;

-- 喵喵小窩 更新 94：小窩上限只算「有在用的小窩」
--   以前 1500 個上限連「開了小窩、還在等另一半加入」的也算進去（11/30 有 318 個在等），新的人很快就開不了小窩。
--   現在只算：單人小窩、已經有 2 個人以上的小窩。還在等人的不算（等超過 14 天照舊會被自動刪掉）。
--   後台「用量」的小窩數字也改成算有在用的（admin_stats 多回傳 active）。可以重複執行。

create or replace function public.nest_active_count() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from (
    select c.id,
      coalesce((select g.state->>'mode' from game_state g where g.couple_id = c.id and g.game = 'room'), 'couple') as mode,
      (select count(*) from members m where m.couple_id = c.id) as n
    from couples c
  ) x where n >= 1 and not (mode <> 'solo' and n < 2);
$$;
revoke all on function public.nest_active_count() from public, anon, authenticated;

create or replace function public.limit_couples() returns trigger
language plpgsql security definer set search_path = public as $$
declare mx int;
begin
  select value into mx from app_settings where key = 'max_couples';
  if mx is not null and nest_active_count() >= mx then raise exception 'site_full'; end if;
  return new;
end $$;

create or replace function public.admin_stats() returns json
language plpgsql security definer set search_path = public as $$
declare r json; t0 timestamptz := (tw_today())::timestamp at time zone 'Asia/Taipei';
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  with c as (
    select c.id, c.created_at,
      coalesce((select g.state->>'mode' from game_state g where g.couple_id = c.id and g.game = 'room'), 'couple') as mode,
      (select count(*) from members m where m.couple_id = c.id) as n
    from couples c where not coalesce(c.is_owner, false)
  ), p as (
    select greatest(m.seen_at, m.updated_at) as seen from members m join c on c.id = m.couple_id
  )
  select json_build_object(
    'total', (select count(*) from c),
    'max', (select value from app_settings where key = 'max_couples'),
    'people', (select count(*) from p),
    'waiting', (select count(*) from c where mode <> 'solo' and n < 2),
    'active', (select count(*) from c where n >= 1 and not (mode <> 'solo' and n < 2)),
    'modes', (select coalesce(json_object_agg(mode, k), '{}'::json) from (select mode, count(*) k from c group by mode) t),
    'active1', (select count(*) from p where seen >= t0),
    'active7', (select count(*) from p where seen > now() - interval '7 days'),
    'new7', (select count(*) from c where created_at > now() - interval '7 days'),
    'idle60', (select count(*) from c where not exists (select 1 from members m where m.couple_id = c.id and greatest(m.seen_at, m.updated_at) > now() - interval '60 days')),
    'msgs7', (select count(*) from messages x where x.created_at > now() - interval '7 days' and x.couple_id in (select id from c)),
    'db', pg_database_size(current_database()),
    'unread', (select count(*) from feedback where not done),
    'people_based', true
  ) into r;
  return r;
end $$;
revoke all on function public.admin_stats() from public, anon;
grant execute on function public.admin_stats() to authenticated;

select '小窩上限改成只算有在用的小窩：現在 ' || public.nest_active_count() || ' / ' || (select value from public.app_settings where key = 'max_couples') as result;

-- 喵喵小窩 更新 95：即時更新改成「資料庫有變動時主動廣播」（減輕資料庫負擔）
--   以前每支手機都用 postgres_changes 請資料庫「盯著」messages、game_state、members（房間是 party_rooms、party_members），
--   每有一筆變動，Realtime 要幫每一支在盯的手機各檢查一次權限 → 人一多資料庫記憶體、CPU 就爆（11/30 凌晨當掉）。
--   現在改成：表格有變動時，trigger 用 realtime.send 往那個小窩（或房間）的私人頻道廣播一次，
--   手機只要收聽頻道就好，權限只在加入頻道時檢查一次。
--   前端看到 rt_db_ver() 存在才會改用新方式；這個 SQL 沒跑之前，前端照舊用 postgres_changes，不會壞。
--   可以重複執行。

create or replace function public.rt_db_ver() returns int language sql immutable as $$ select 1 $$;
revoke all on function public.rt_db_ver() from public, anon;
grant execute on function public.rt_db_ver() to authenticated;

-- 小窩：聊天訊息（新增）、遊戲存檔（新增／更新）、成員（任何變動）
create or replace function public.rt_couple_bc() returns trigger
language plpgsql security definer set search_path = public as $$
declare cid uuid; pl jsonb;
begin
  if TG_TABLE_NAME = 'messages' then
    cid := NEW.couple_id; pl := jsonb_build_object('t', 'msg', 'r', to_jsonb(NEW));
  elsif TG_TABLE_NAME = 'game_state' then
    cid := NEW.couple_id; pl := jsonb_build_object('t', 'st', 'g', NEW.game, 'v', NEW.version, 's', NEW.state);
  else
    cid := coalesce(NEW.couple_id, OLD.couple_id); pl := jsonb_build_object('t', 'mem');
  end if;
  if cid is not null then
    begin
      perform realtime.send(pl, 'db', 'couple-' || cid::text, true);
    exception when others then null;   -- 廣播失敗不能讓存檔、傳訊息失敗
    end;
  end if;
  return null;
end $$;
revoke all on function public.rt_couple_bc() from public, anon, authenticated;

drop trigger if exists rt_bc_msg on public.messages;
create trigger rt_bc_msg after insert on public.messages for each row execute function public.rt_couple_bc();
drop trigger if exists rt_bc_state on public.game_state;
create trigger rt_bc_state after insert or update on public.game_state for each row execute function public.rt_couple_bc();
drop trigger if exists rt_bc_mem on public.members;
create trigger rt_bc_mem after insert or update or delete on public.members for each row execute function public.rt_couple_bc();

-- 跟其他小窩一起玩的房間：房間存檔（更新）、房間成員（任何變動）
create or replace function public.rt_party_bc() returns trigger
language plpgsql security definer set search_path = public as $$
declare rid uuid; pl jsonb;
begin
  if TG_TABLE_NAME = 'party_rooms' then
    rid := NEW.id; pl := jsonb_build_object('t', 'st', 'v', NEW.version, 's', NEW.state);
  else
    rid := coalesce(NEW.room_id, OLD.room_id); pl := jsonb_build_object('t', 'mem');
  end if;
  if rid is not null then
    begin
      perform realtime.send(pl, 'db', 'party-' || rid::text, true);
    exception when others then null;
    end;
  end if;
  return null;
end $$;
revoke all on function public.rt_party_bc() from public, anon, authenticated;

drop trigger if exists rt_bc_room on public.party_rooms;
create trigger rt_bc_room after update of state, version on public.party_rooms for each row execute function public.rt_party_bc();
drop trigger if exists rt_bc_pmem on public.party_members;
create trigger rt_bc_pmem after insert or update or delete on public.party_members for each row execute function public.rt_party_bc();

select '即時更新改成資料庫主動廣播了（大家更新網站後就會用新方式）' as result;

-- 喵喵小窩 更新 96：再省硬碟讀寫（11/30 晚上 check_io 看到的）
--   1. 遊戲存檔的廣播（更新 95）以前把整份存檔（最多 20KB）一起放進 realtime.messages，
--      一下午就寫了 68MB。現在存檔超過 1KB 只廣播「哪個遊戲、第幾版」，手機收到再自己讀一次。
--   2. 成員只改了 updated_at（在線時間）時不廣播（以前每次都讓全小窩的手機重抓成員名單）。
--      已讀（last_read）、名字、貓、加入離開照樣廣播。
--   3. 開新小窩檢查上限時，「有在用的小窩」數量 60 秒內重用上次算的結果（以前每開一個都把整個小窩表掃一遍）。
--   可以重複執行。

create or replace function public.rt_couple_bc() returns trigger
language plpgsql security definer set search_path = public as $$
declare cid uuid; pl jsonb;
begin
  if TG_TABLE_NAME = 'messages' then
    cid := NEW.couple_id; pl := jsonb_build_object('t', 'msg', 'r', to_jsonb(NEW));
  elsif TG_TABLE_NAME = 'game_state' then
    cid := NEW.couple_id;
    if octet_length(NEW.state::text) <= 1000 then
      pl := jsonb_build_object('t', 'st', 'g', NEW.game, 'v', NEW.version, 's', NEW.state);
    else
      pl := jsonb_build_object('t', 'st', 'g', NEW.game, 'v', NEW.version);   -- 太大：手機自己讀
    end if;
  else
    if TG_OP = 'UPDATE' and (to_jsonb(NEW) - 'updated_at') = (to_jsonb(OLD) - 'updated_at') then
      return null;   -- 只有在線時間變了，不用通知大家
    end if;
    cid := coalesce(NEW.couple_id, OLD.couple_id); pl := jsonb_build_object('t', 'mem');
  end if;
  if cid is not null then
    begin
      perform realtime.send(pl, 'db', 'couple-' || cid::text, true);
    exception when others then null;
    end;
  end if;
  return null;
end $$;
revoke all on function public.rt_couple_bc() from public, anon, authenticated;

-- 房間存檔也一樣：太大就只說第幾版
create or replace function public.rt_party_bc() returns trigger
language plpgsql security definer set search_path = public as $$
declare rid uuid; pl jsonb;
begin
  if TG_TABLE_NAME = 'party_rooms' then
    rid := NEW.id;
    pl := case when octet_length(NEW.state::text) <= 1000
      then jsonb_build_object('t', 'st', 'v', NEW.version, 's', NEW.state)
      else jsonb_build_object('t', 'st', 'v', NEW.version) end;
  else
    rid := coalesce(NEW.room_id, OLD.room_id); pl := jsonb_build_object('t', 'mem');
  end if;
  if rid is not null then
    begin
      perform realtime.send(pl, 'db', 'party-' || rid::text, true);
    exception when others then null;
    end;
  end if;
  return null;
end $$;
revoke all on function public.rt_party_bc() from public, anon, authenticated;

-- 有在用的小窩數量：60 秒內重用
create table if not exists public.nest_count_cache (id int primary key default 1, n int not null, at timestamptz not null);
alter table public.nest_count_cache enable row level security;
revoke all on public.nest_count_cache from public, anon, authenticated;

create or replace function public.nest_active_cached() returns int
language plpgsql security definer set search_path = public as $$
declare c record; n int;
begin
  select * into c from nest_count_cache where id = 1;
  if c.at is not null and c.at > now() - interval '60 seconds' then return c.n; end if;
  n := nest_active_count();
  insert into nest_count_cache(id, n, at) values (1, n, now()) on conflict (id) do update set n = excluded.n, at = excluded.at;
  return n;
end $$;
revoke all on function public.nest_active_cached() from public, anon, authenticated;

create or replace function public.limit_couples() returns trigger
language plpgsql security definer set search_path = public as $$
declare mx int;
begin
  select value into mx from app_settings where key = 'max_couples';
  if mx is not null and nest_active_cached() >= mx then raise exception 'site_full'; end if;
  return new;
end $$;

select '省硬碟更新好了（更新 96）' as result;

-- 喵喵小窩 更新 97：小窩客滿時「跟站長抗議」按鈕
--   客滿畫面上的人還沒有小窩，進不了回報信箱。按「跟站長抗議！」就記一筆（同一個人 3 小時內只算一次），
--   站長後台「用量」會顯示今天／這 7 天有幾位想開小窩但客滿。不記名字、不記任何個人資料。可以重複執行。

create table if not exists public.full_knock (
  id bigserial primary key,
  uid uuid not null,
  at timestamptz not null default now()
);
create index if not exists full_knock_at_idx on public.full_knock(at);
create index if not exists full_knock_uid_idx on public.full_knock(uid, at);
alter table public.full_knock enable row level security;
revoke all on public.full_knock from public, anon, authenticated;

create or replace function public.full_knock() returns json
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_logged_in'; end if;
  if exists (select 1 from full_knock where uid = me and at > now() - interval '3 hours') then
    return json_build_object('ok', true, 'again', true);
  end if;
  insert into full_knock(uid) values (me);
  delete from full_knock where at < now() - interval '30 days';
  return json_build_object('ok', true);
end $$;
revoke all on function public.full_knock() from public, anon;
grant execute on function public.full_knock() to authenticated;

create or replace function public.admin_full_knocks() returns json
language plpgsql security definer set search_path = public as $$
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  return json_build_object(
    'today', (select count(distinct uid) from full_knock where at >= (date_trunc('day', now() at time zone 'Asia/Taipei') at time zone 'Asia/Taipei')),
    'week',  (select count(distinct uid) from full_knock where at > now() - interval '7 days'),
    'last',  (select max(at) from full_knock));
end $$;
revoke all on function public.admin_full_knocks() from public, anon;
grant execute on function public.admin_full_knocks() to authenticated;

select '客滿抗議按鈕的資料庫裝好了（更新 97）' as result;

-- 喵喵小窩 更新 98：VIP 小窩可以個別打開「參加等級排行榜」
--   couples 多一欄 rank_ok（預設 false）。VIP 小窩 rank_ok = true 時，跟一般小窩一樣排進
--   lv_rank()（總排行）、lv_rank_week()（本週排行）。站長小窩照舊不參加（站長不要設 rank_ok）。
--   打開方法：站長在 SQL 頁面跑 update couples set rank_ok = true where code = '邀請碼';（邀請碼不寫進倉庫）
--   要先跑過 update_84、85。可以重複跑。

alter table public.couples add column if not exists rank_ok boolean not null default false;

create or replace function public.lv_rank() returns json
language plpgsql security definer set search_path = public as $$
declare cid uuid := my_couple(); md text; res json;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if cid is null then raise exception 'not_member'; end if;
  md := coalesce((select state->>'mode' from game_state where couple_id = cid and game = 'room'), 'couple');
  with x as (
    select g.couple_id, case when jsonb_typeof(g.state->'hearts') = 'number' then least(floor((g.state->>'hearts')::numeric), 99999999)::int else 0 end as h
    from game_state g join couples c on c.id = g.couple_id and not (nest_vip(c.id) and not c.rank_ok)
    where g.game = 'moqi'
      and coalesce((select r.state->>'mode' from game_state r where r.couple_id = g.couple_id and r.game = 'room'), 'couple') = md
      and (select count(*) from members m where m.couple_id = g.couple_id) between case when md = 'solo' then 1 else 2 end and case when md = 'family' then 6 when md = 'solo' then 1 else 2 end
  ), r as (select couple_id, h, rank() over (order by h desc) as rk from x where h > 0)
  select json_build_object('mode', md, 'total', (select count(*) from r),
    'owner', nest_vip(cid) and not coalesce((select rank_ok from couples where id = cid), false), 'vip', coalesce((select vip and not is_owner from couples where id = cid), false),
    'top', coalesce((select json_agg(json_build_object('rk', t.rk, 'h', t.h, 'me', t.couple_id = cid,
        'wing', (select case when w.state->>'wing' = 'devil' then 'devil' else 'angel' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'wc', (select case when w.state->>'wc' in ('gold','pink','galaxy','mint','rainbow') then w.state->>'wc' else 'gold' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'dc', (select case when w.state->>'dc' in ('red','purple','blue','gold','pink','green') then w.state->>'dc' else 'red' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'who', (select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat) order by m.created_at) from members m where m.couple_id = t.couple_id))
        order by t.rk, t.couple_id) from (select * from r order by rk, couple_id limit 30) t), '[]'::json),
    'mine', (select json_build_object('rk', rk, 'h', h) from r where couple_id = cid))
  into res;
  return res;
end $$;

create or replace function public.lv_rank_week() returns json
language plpgsql security definer set search_path = public as $$
declare cid uuid := my_couple(); md text; res json;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if cid is null then raise exception 'not_member'; end if;
  md := coalesce((select state->>'mode' from game_state where couple_id = cid and game = 'room'), 'couple');
  with x as (
    select g.couple_id, case when jsonb_typeof(g.state->'hearts') = 'number' then least(floor((g.state->>'hearts')::numeric), 99999999)::int else 0 end as tot,
      coalesce((select w.n from lv_week w where w.couple_id = g.couple_id and w.wk = lv_wk()), 0) as h
    from game_state g join couples c on c.id = g.couple_id and not (nest_vip(c.id) and not c.rank_ok)
    where g.game = 'moqi'
      and coalesce((select r.state->>'mode' from game_state r where r.couple_id = g.couple_id and r.game = 'room'), 'couple') = md
      and (select count(*) from members m where m.couple_id = g.couple_id) between case when md = 'solo' then 1 else 2 end and case when md = 'family' then 6 when md = 'solo' then 1 else 2 end
  ), r as (select couple_id, h, tot, rank() over (order by h desc) as rk from x where h > 0)
  select json_build_object('mode', md, 'total', (select count(*) from r),
    'owner', nest_vip(cid) and not coalesce((select rank_ok from couples where id = cid), false), 'vip', coalesce((select vip and not is_owner from couples where id = cid), false),
    'wk', lv_wk(), 'top', coalesce((select json_agg(json_build_object('rk', t.rk, 'h', t.h, 'tot', t.tot, 'me', t.couple_id = cid,
        'wing', (select case when w.state->>'wing' = 'devil' then 'devil' else 'angel' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'wc', (select case when w.state->>'wc' in ('gold','pink','galaxy','mint','rainbow') then w.state->>'wc' else 'gold' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'dc', (select case when w.state->>'dc' in ('red','purple','blue','gold','pink','green') then w.state->>'dc' else 'red' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'who', (select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat) order by m.created_at) from members m where m.couple_id = t.couple_id))
        order by t.rk, t.couple_id) from (select * from r order by rk, couple_id limit 30) t), '[]'::json),
    'mine', (select json_build_object('rk', rk, 'h', h, 'tot', tot) from r where couple_id = cid))
  into res;
  return res;
end $$;

revoke all on function public.lv_rank() from public, anon;
grant execute on function public.lv_rank() to authenticated;
revoke all on function public.lv_rank_week() from public, anon;
grant execute on function public.lv_rank_week() to authenticated;

-- 喵喵小窩 更新 99：限定小貓（睡衣小貓）的領取紀錄不會再跟著小窩一起被刪掉＋站長後台查詢／補發
--   以前 gift_got 跟小窩綁在一起（on delete cascade），小窩被刪掉（離開、等人太久、加入別的小窩）
--   領取紀錄就一起消失，換手機或換小窩後就找不回來。現在拿掉這個連動，紀錄會留著（用 uid 或 小窩＋暱稱 都還認得）。
--   站長後台「限定小貓」：admin_gift_lookup(邀請碼) 看這個小窩每個人什麼時候加入、12/1 前有沒有說過話、有沒有領過；
--   admin_gift_give(邀請碼, 暱稱) 補發睡衣小貓。可以重複跑。

do $$ declare c text; begin
  for c in select conname from pg_constraint where conrelid = 'public.gift_got'::regclass and contype = 'f' loop
    execute format('alter table public.gift_got drop constraint %I', c);
  end loop;
end $$;

create index if not exists gift_got_uid_idx on public.gift_got (uid);
create index if not exists gift_got_name_idx on public.gift_got (name);

create or replace function public.admin_gift_lookup(p_code text) returns json
language plpgsql stable security definer set search_path = public as $$
declare c couples; res json;
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  select * into c from couples where upper(code) = upper(trim(p_code));
  if c.id is null then return json_build_object('ok', false, 'reason', 'not_found'); end if;
  select json_build_object('ok', true, 'code', c.code, 'nest_at', c.created_at,
    'people', coalesce(json_agg(json_build_object(
      'name', m.name, 'cat', m.cat, 'joined', m.created_at,
      'early', exists (select 1 from messages x where x.couple_id = c.id and (x.sender = m.user_id or x.name = m.name)
                        and x.created_at < timestamptz '2026-12-01 00:00:00+08'),
      'pj', gift_has(c.id, m.name, m.user_id, 'pj'),
      'other', (select count(*) from gift_got g where g.k = 'pj' and g.name = m.name and g.couple_id <> c.id)
    ) order by m.created_at), '[]'::json))
  into res from members m where m.couple_id = c.id;
  return res;
end $$;

create or replace function public.admin_gift_give(p_code text, p_name text) returns json
language plpgsql security definer set search_path = public as $$
declare m members;
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  select m2.* into m from members m2 join couples c on c.id = m2.couple_id
   where upper(c.code) = upper(trim(p_code)) and m2.name = p_name limit 1;
  if m.user_id is null then return json_build_object('ok', false, 'reason', 'not_found'); end if;
  insert into gift_got (couple_id, name, k, uid) values (m.couple_id, m.name, 'pj', m.user_id) on conflict do nothing;
  return json_build_object('ok', true, 'name', m.name);
end $$;

revoke all on function public.admin_gift_lookup(text) from public, anon;
revoke all on function public.admin_gift_give(text, text) from public, anon;
grant execute on function public.admin_gift_lookup(text) to authenticated;
grant execute on function public.admin_gift_give(text, text) to authenticated;

-- 喵喵小窩 更新 100：感謝便利貼（贊助感謝名單）
--  站長小窩在後台新增便利貼：贊助者的名字＋ta 的祝福（最多 30 字）＋我們的感謝語（最多 30 字），不記金額。
--  大家（有登入的）都能看全部便利貼。畫面由前端自己設計，這裡只提供資料和 API：
--    thanks_list()                                   → [{id, name, wish, reply, at}]，舊的在前面，最多 500 張
--    admin_thanks_add(p_name, p_wish, p_reply)       → {ok, id} 或 {error}
--    admin_thanks_edit(p_id, p_name, p_wish, p_reply)→ {ok} 或 {error}
--    admin_thanks_delete(p_id)                       → {ok} 或 {error}
--  名字空白＝「匿名喵友」（最多 12 字）；錯誤：too_long（超過字數）、not_found、too_many（已經 500 張）；不是站長小窩 → 例外 not_owner。
--  ⚠ 2026/12/8 起正式資料在新主機：這個檔案要在新主機的資料庫跑，不是 Supabase。可以重複執行。

create table if not exists public.thanks_notes (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 1 and 12),
  wish text not null default '' check (char_length(wish) <= 30),
  reply text not null default '' check (char_length(reply) <= 30),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.thanks_notes enable row level security;  -- 沒有 policy：只能透過下面的函式讀寫

create or replace function public.thanks_list() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', id, 'name', name, 'wish', wish, 'reply', reply, 'at', created_at) order by created_at, id), '[]'::json)
    from (select * from thanks_notes order by created_at, id limit 500) t
$$;

-- 共用：整理輸入（去頭尾空白），檢查字數
create or replace function public.thanks_clean(p_name text, p_wish text, p_reply text, out n text, out w text, out r text, out err text)
language plpgsql immutable set search_path = public as $$
begin
  n := coalesce(nullif(btrim(coalesce(p_name, '')), ''), '匿名喵友');
  w := btrim(coalesce(p_wish, ''));
  r := btrim(coalesce(p_reply, ''));
  if char_length(n) > 12 or char_length(w) > 30 or char_length(r) > 30 then err := 'too_long'; end if;
end $$;

create or replace function public.admin_thanks_add(p_name text, p_wish text, p_reply text) returns json
language plpgsql security definer set search_path = public as $$
declare c record; v_id bigint;
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  c := thanks_clean(p_name, p_wish, p_reply);
  if c.err is not null then return json_build_object('error', c.err); end if;
  if (select count(*) from thanks_notes) >= 500 then return json_build_object('error', 'too_many'); end if;
  insert into thanks_notes (name, wish, reply) values (c.n, c.w, c.r) returning id into v_id;
  return json_build_object('ok', true, 'id', v_id);
end $$;

create or replace function public.admin_thanks_edit(p_id bigint, p_name text, p_wish text, p_reply text) returns json
language plpgsql security definer set search_path = public as $$
declare c record;
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  c := thanks_clean(p_name, p_wish, p_reply);
  if c.err is not null then return json_build_object('error', c.err); end if;
  update thanks_notes set name = c.n, wish = c.w, reply = c.r, updated_at = now() where id = p_id;
  if not found then return json_build_object('error', 'not_found'); end if;
  return json_build_object('ok', true);
end $$;

create or replace function public.admin_thanks_delete(p_id bigint) returns json
language plpgsql security definer set search_path = public as $$
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  delete from thanks_notes where id = p_id;
  if not found then return json_build_object('error', 'not_found'); end if;
  return json_build_object('ok', true);
end $$;

revoke all on function public.thanks_list() from public, anon;
revoke all on function public.thanks_clean(text, text, text) from public, anon, authenticated;
revoke all on function public.admin_thanks_add(text, text, text) from public, anon;
revoke all on function public.admin_thanks_edit(bigint, text, text, text) from public, anon;
revoke all on function public.admin_thanks_delete(bigint) from public, anon;
grant execute on function public.thanks_list() to authenticated;
grant execute on function public.admin_thanks_add(text, text, text) to authenticated;
grant execute on function public.admin_thanks_edit(bigint, text, text, text) to authenticated;
grant execute on function public.admin_thanks_delete(bigint) to authenticated;

select '更新 100：感謝便利貼 🐾' as result;

-- 喵喵小窩 更新 101：貓貓股市「破產重來」改成回到 30,000（12/8 站長決定）
--   以前重來只回到 10,000（11/22 全站紅包 +20,000 不會再給），重來的人比大家少 2 萬。
--   現在重來 = 本金 10,000 + 紅包 20,000：gift 記 20000，總損益、排行榜照舊扣掉紅包，不會被灌水。
--   其他照舊：3 天只能重來一次、持股清空、掛單取消、交易紀錄刪掉、3 天後才回排行榜。
--   ⚠ 跑在新主機的資料庫。前端確認視窗的文字（games/stock.js「現金回到 10,000」）要改成 30,000。可以重複執行。

create or replace function public.stock_reset() returns json
language plpgsql security definer set search_path = public as $$
declare a stock_acct;
begin
  perform stock_advance();
  a := stock_me();
  if a.reset_at is not null and a.reset_at > now() - interval '3 days' then
    return json_build_object('ok', false, 'reason', 'cooldown', 'until', extract(epoch from a.reset_at + interval '3 days')::bigint);
  end if;
  update stock_acct set cash = 30000, hold = '{}'::jsonb, bail = 0, gift = 20000, last_at = clock_timestamp(), reset_at = now(),
    rank_ok_at = now() + interval '3 days', dy = stock_tday(now()), dy_base = 30000, wk = stock_week(now()), wk_base = 30000, ydy = null, ybase = null, ydiff = null
  where user_id = auth.uid();
  delete from stock_trades where user_id = auth.uid();
  update stock_orders set status = 'c', done_at = now() where user_id = auth.uid() and status = 'o';
  return json_build_object('ok', true, 'cash', 30000);
end $$;
revoke all on function public.stock_reset() from public, anon;
grant execute on function public.stock_reset() to authenticated;

select '更新 101：破產重來改成 30,000 🐾' as result;

-- 喵喵小窩 更新 102：贊助的付款方式（收款碼／收款連結），站長在後台自己新增、修改、關掉
--  為什麼不放在前端倉庫：倉庫是公開的，推上去就會一直留在 GitHub 紀錄裡；放在資料庫，想撤掉就真的刪得掉，換碼也不用發布新版。
--  不存圖片：存 QR code 裡面的「內容文字」（用手機掃站長的收款碼就看得到那串字），前端自己畫成 QR code。
--  API：
--    pay_list()                                                        → [{id, label, qr, url, note}]，只列開著的，照 sort 排；有登入的人都能看
--    admin_pay_list()                                                  → 全部（含關著的），多 on、sort
--    admin_pay_save(p_id, p_label, p_qr, p_url, p_note, p_on, p_sort)  → {ok, id}／{error}；p_id 傳 null＝新增
--    admin_pay_delete(p_id)                                            → {ok}／{error}
--  限制：label（例如「街口支付」）1～12 字；qr 最多 1000 字；url 空白或 https:// 開頭、最多 500 字；note 最多 40 字；最多 10 個。
--  錯誤：too_long、bad_url（不是 https://）、empty（qr 和 url 都空白）、not_found、too_many；不是站長小窩 → 例外 not_owner。
--  ⚠ 跑在新主機的資料庫。可以重複執行。

create table if not exists public.pay_methods (
  id bigint generated always as identity primary key,
  label text not null check (char_length(label) between 1 and 12),
  qr text not null default '' check (char_length(qr) <= 1000),
  url text not null default '' check (char_length(url) <= 500 and (url = '' or url like 'https://%')),
  note text not null default '' check (char_length(note) <= 40),
  is_on boolean not null default true,
  sort int not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.pay_methods enable row level security;  -- 沒有 policy：只能透過函式

create or replace function public.pay_list() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', id, 'label', label, 'qr', qr, 'url', url, 'note', note) order by sort, id), '[]'::json)
    from pay_methods where is_on
$$;

create or replace function public.admin_pay_list() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  return coalesce((select json_agg(json_build_object('id', id, 'label', label, 'qr', qr, 'url', url, 'note', note, 'on', is_on, 'sort', sort, 'at', updated_at) order by sort, id) from pay_methods), '[]'::json);
end $$;

create or replace function public.admin_pay_save(p_id bigint, p_label text, p_qr text, p_url text, p_note text, p_on boolean, p_sort int) returns json
language plpgsql security definer set search_path = public as $$
declare l text := btrim(coalesce(p_label, '')); q text := btrim(coalesce(p_qr, '')); u text := btrim(coalesce(p_url, '')); n text := btrim(coalesce(p_note, '')); v_id bigint;
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  if l = '' or (q = '' and u = '') then return json_build_object('error', 'empty'); end if;
  if char_length(l) > 12 or char_length(q) > 1000 or char_length(u) > 500 or char_length(n) > 40 then return json_build_object('error', 'too_long'); end if;
  if u <> '' and u not like 'https://%' then return json_build_object('error', 'bad_url'); end if;
  if p_id is null then
    if (select count(*) from pay_methods) >= 10 then return json_build_object('error', 'too_many'); end if;
    insert into pay_methods (label, qr, url, note, is_on, sort) values (l, q, u, n, coalesce(p_on, true), coalesce(p_sort, 0)) returning id into v_id;
  else
    update pay_methods set label = l, qr = q, url = u, note = n, is_on = coalesce(p_on, is_on), sort = coalesce(p_sort, sort), updated_at = now()
     where id = p_id returning id into v_id;
    if v_id is null then return json_build_object('error', 'not_found'); end if;
  end if;
  return json_build_object('ok', true, 'id', v_id);
end $$;

create or replace function public.admin_pay_delete(p_id bigint) returns json
language plpgsql security definer set search_path = public as $$
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  delete from pay_methods where id = p_id;
  if not found then return json_build_object('error', 'not_found'); end if;
  return json_build_object('ok', true);
end $$;

revoke all on function public.pay_list() from public, anon;
revoke all on function public.admin_pay_list() from public, anon;
revoke all on function public.admin_pay_save(bigint, text, text, text, text, boolean, int) from public, anon;
revoke all on function public.admin_pay_delete(bigint) from public, anon;
grant execute on function public.pay_list() to authenticated;
grant execute on function public.admin_pay_list() to authenticated;
grant execute on function public.admin_pay_save(bigint, text, text, text, text, boolean, int) to authenticated;
grant execute on function public.admin_pay_delete(bigint) to authenticated;

select '更新 102：贊助的付款方式 🐾' as result;

-- 喵喵小窩 更新 103：感謝便利貼改成「贊助者自己貼」（需求：docs/thanks/self_post.md，12/8 站長決定）
--  流程：站長在後台產生「便利貼券」（8 碼）私訊給贊助者 → 對方用券寫便利貼（等站長看）→ 站長通過（可以寫感謝語）才出現在走廊；
--        退回的話那張券可以再用。不記金額、不排名。
--  表格：thanks_notes 加 status（wait／ok／no）、color（0～4，null＝照 id 算）、by_uid、ticket_id；新表 thanks_tickets、thanks_redeem_fail（輸錯券碼的紀錄）。
--  API（都要登入；admin_* 不是站長小窩 → 例外 not_owner）：
--    thanks_list()                                      → [{id, name, wish, reply, color, at}]，只有通過的，舊的在前面，最多 500
--    thanks_redeem(p_code, p_name, p_wish, p_color)     → {ok, id}／{error: bad_code|used|too_long|too_many|slow|bad_color}
--    thanks_mine()                                      → [{id, name, wish, reply, color, status, at}]，自己用券貼的，新的在前面，最多 20
--    admin_thanks_ticket_new(p_memo)                    → {ok, id, code}
--    admin_thanks_tickets()                             → [{id, code, memo, at, used_at, note_id, status}]，最近 100 張
--    admin_thanks_ticket_delete(p_id)                   → {ok}／{error: not_found|used}
--    admin_thanks_pending()                             → [{id, name, wish, color, at}]，舊的在前面
--    admin_thanks_review(p_id, p_ok, p_reply)           → {ok}／{error: not_found|too_long}
--    admin_thanks_add／delete 照舊；admin_thanks_edit 多一個可以不傳的 p_color（不傳＝不改，傳 null＝照 id 算）
--  ⚠ 跑在新主機的資料庫。可以重複執行。新的函式要加進新主機的 rpc-allowlist.json。

-- 1. 表格
alter table public.thanks_notes add column if not exists status text not null default 'ok';
alter table public.thanks_notes add column if not exists color int;
alter table public.thanks_notes add column if not exists by_uid uuid;
alter table public.thanks_notes add column if not exists ticket_id bigint;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'thanks_notes_status_chk') then
    alter table public.thanks_notes add constraint thanks_notes_status_chk check (status in ('wait', 'ok', 'no'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'thanks_notes_color_chk') then
    alter table public.thanks_notes add constraint thanks_notes_color_chk check (color is null or color between 0 and 4);
  end if;
end $$;
create index if not exists thanks_notes_status_idx on public.thanks_notes (status, created_at);
create index if not exists thanks_notes_by_idx on public.thanks_notes (by_uid) where by_uid is not null;

create table if not exists public.thanks_tickets (
  id bigint generated always as identity primary key,
  code text not null unique,
  memo text not null default '' check (char_length(memo) <= 20),
  at timestamptz not null default now(),
  used_at timestamptz,
  note_id bigint
);
alter table public.thanks_tickets enable row level security;   -- 沒有 policy：只能透過函式

create table if not exists public.thanks_redeem_fail (uid uuid not null, at timestamptz not null default now());
create index if not exists thanks_redeem_fail_idx on public.thanks_redeem_fail (uid, at);
alter table public.thanks_redeem_fail enable row level security;

-- 2. 大家看的：只有通過的
create or replace function public.thanks_list() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', id, 'name', name, 'wish', wish, 'reply', reply, 'color', color, 'at', created_at) order by created_at, id), '[]'::json)
    from (select * from thanks_notes where status = 'ok' order by created_at, id limit 500) t
$$;

-- 3. 用券貼便利貼
create or replace function public.thanks_redeem(p_code text, p_name text, p_wish text, p_color int) returns json
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c text := upper(regexp_replace(coalesce(p_code, ''), '[\s-]', '', 'g'));
        n text := coalesce(nullif(btrim(coalesce(p_name, '')), ''), '匿名喵友'); w text := btrim(coalesce(p_wish, ''));
        k thanks_tickets; v_id bigint;
begin
  if me is null then raise exception 'not_logged_in'; end if;
  delete from thanks_redeem_fail where at < now() - interval '1 day';
  if (select count(*) from thanks_redeem_fail where uid = me and at > now() - interval '1 hour') >= 10 then
    return json_build_object('error', 'slow');
  end if;
  select * into k from thanks_tickets where code = c for update;
  if not found then
    insert into thanks_redeem_fail (uid) values (me);
    return json_build_object('error', 'bad_code');
  end if;
  if k.used_at is not null or exists (select 1 from thanks_notes where ticket_id = k.id and status = 'wait') then
    return json_build_object('error', 'used');
  end if;
  if char_length(n) > 12 or char_length(w) > 30 then return json_build_object('error', 'too_long'); end if;
  if p_color is not null and (p_color < 0 or p_color > 4) then return json_build_object('error', 'bad_color'); end if;
  if (select count(*) from thanks_notes where status in ('wait', 'ok')) >= 500 then return json_build_object('error', 'too_many'); end if;
  insert into thanks_notes (name, wish, reply, color, status, by_uid, ticket_id) values (n, w, '', p_color, 'wait', me, k.id) returning id into v_id;
  return json_build_object('ok', true, 'id', v_id);
end $$;

create or replace function public.thanks_mine() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', id, 'name', name, 'wish', wish, 'reply', reply, 'color', color, 'status', status, 'at', created_at) order by created_at desc, id desc), '[]'::json)
    from (select * from thanks_notes where by_uid = auth.uid() order by created_at desc, id desc limit 20) t
$$;

-- 4. 站長：便利貼券
create or replace function public.admin_thanks_ticket_new(p_memo text) returns json
language plpgsql security definer set search_path = public as $$
declare A constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; b bytea; c text; m text := btrim(coalesce(p_memo, '')); v_id bigint; i int;
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  if char_length(m) > 20 then m := left(m, 20); end if;
  loop
    b := uuid_send(gen_random_uuid()); c := '';
    for i in 0..7 loop c := c || substr(A, 1 + get_byte(b, i) % length(A), 1); end loop;
    exit when not exists (select 1 from thanks_tickets where code = c);
  end loop;
  insert into thanks_tickets (code, memo) values (c, m) returning id into v_id;
  return json_build_object('ok', true, 'id', v_id, 'code', c);
end $$;

create or replace function public.admin_thanks_tickets() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  return coalesce((select json_agg(x order by x.at desc, x.id desc) from (
    select k.id, k.code, k.memo, k.at, k.used_at, n.id note_id, n.status
      from (select * from thanks_tickets order by at desc, id desc limit 100) k
      left join lateral (select id, status from thanks_notes where ticket_id = k.id order by created_at desc, id desc limit 1) n on true) x), '[]'::json);
end $$;

create or replace function public.admin_thanks_ticket_delete(p_id bigint) returns json
language plpgsql security definer set search_path = public as $$
declare k thanks_tickets;
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  select * into k from thanks_tickets where id = p_id for update;
  if not found then return json_build_object('error', 'not_found'); end if;
  if k.used_at is not null then return json_build_object('error', 'used'); end if;
  delete from thanks_tickets where id = p_id;
  return json_build_object('ok', true);
end $$;

-- 5. 站長：審核
create or replace function public.admin_thanks_pending() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  return coalesce((select json_agg(json_build_object('id', id, 'name', name, 'wish', wish, 'color', color, 'at', created_at) order by created_at, id)
    from thanks_notes where status = 'wait'), '[]'::json);
end $$;

create or replace function public.admin_thanks_review(p_id bigint, p_ok boolean, p_reply text) returns json
language plpgsql security definer set search_path = public as $$
declare x thanks_notes; r text := btrim(coalesce(p_reply, ''));
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  select * into x from thanks_notes where id = p_id and status = 'wait' for update;
  if not found then return json_build_object('error', 'not_found'); end if;
  if coalesce(p_ok, false) then
    if char_length(r) > 30 then return json_build_object('error', 'too_long'); end if;
    update thanks_notes set status = 'ok', reply = r, created_at = now(), updated_at = now() where id = p_id;
    update thanks_tickets set used_at = now(), note_id = p_id where id = x.ticket_id;
  else
    update thanks_notes set status = 'no', updated_at = now() where id = p_id;
  end if;
  return json_build_object('ok', true);
end $$;

-- 6. 站長自己貼／改：add 照舊（status 預設 ok），edit 多一個 p_color（-1＝沒傳、不改）
drop function if exists public.admin_thanks_edit(bigint, text, text, text);
create or replace function public.admin_thanks_edit(p_id bigint, p_name text, p_wish text, p_reply text, p_color int default -1) returns json
language plpgsql security definer set search_path = public as $$
declare c record;
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  c := thanks_clean(p_name, p_wish, p_reply);
  if c.err is not null then return json_build_object('error', c.err); end if;
  if p_color is not null and p_color <> -1 and (p_color < 0 or p_color > 4) then return json_build_object('error', 'bad_color'); end if;
  update thanks_notes set name = c.n, wish = c.w, reply = c.r,
         color = case when p_color is not null and p_color = -1 then color else p_color end, updated_at = now()
   where id = p_id;
  if not found then return json_build_object('error', 'not_found'); end if;
  return json_build_object('ok', true);
end $$;

-- add 的 too_many 改成只算 wait＋ok（退回的不佔位置）
create or replace function public.admin_thanks_add(p_name text, p_wish text, p_reply text) returns json
language plpgsql security definer set search_path = public as $$
declare c record; v_id bigint;
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  c := thanks_clean(p_name, p_wish, p_reply);
  if c.err is not null then return json_build_object('error', c.err); end if;
  if (select count(*) from thanks_notes where status in ('wait', 'ok')) >= 500 then return json_build_object('error', 'too_many'); end if;
  insert into thanks_notes (name, wish, reply) values (c.n, c.w, c.r) returning id into v_id;
  return json_build_object('ok', true, 'id', v_id);
end $$;

-- 7. 權限
revoke all on function public.thanks_list() from public, anon;
revoke all on function public.thanks_redeem(text, text, text, int) from public, anon;
revoke all on function public.thanks_mine() from public, anon;
revoke all on function public.admin_thanks_ticket_new(text) from public, anon;
revoke all on function public.admin_thanks_tickets() from public, anon;
revoke all on function public.admin_thanks_ticket_delete(bigint) from public, anon;
revoke all on function public.admin_thanks_pending() from public, anon;
revoke all on function public.admin_thanks_review(bigint, boolean, text) from public, anon;
revoke all on function public.admin_thanks_edit(bigint, text, text, text, int) from public, anon;
revoke all on function public.admin_thanks_add(text, text, text) from public, anon;
grant execute on function public.thanks_list() to authenticated;
grant execute on function public.thanks_redeem(text, text, text, int) to authenticated;
grant execute on function public.thanks_mine() to authenticated;
grant execute on function public.admin_thanks_ticket_new(text) to authenticated;
grant execute on function public.admin_thanks_tickets() to authenticated;
grant execute on function public.admin_thanks_ticket_delete(bigint) to authenticated;
grant execute on function public.admin_thanks_pending() to authenticated;
grant execute on function public.admin_thanks_review(bigint, boolean, text) to authenticated;
grant execute on function public.admin_thanks_edit(bigint, text, text, text, int) to authenticated;
grant execute on function public.admin_thanks_add(text, text, text) to authenticated;

select '更新 103：感謝便利貼改成贊助者自己貼 🐾' as result;

-- 喵喵小窩 更新 104：連結裝置（手機＋電腦同時登入同一個帳號）。需求：docs/link_device.md（12/9 站長）
--  舊裝置 link_new 發 6 位數碼（5 分鐘）→ 新裝置 link_claim 輸入 → 舊裝置 link_approve 按允許 → 新裝置 link_poll 拿到「同一個 user_id」的登入憑證。
--  沒有舊裝置按允許就拿不到憑證（6 位數猜中也沒用）。碼只存雜湊（sha256(碼‖密鑰)）；輸錯有限制（uid 10 分鐘 5 次、IP 10 次、全站 300 次）。
--  link_poll 在這裡建好 session＋refresh token，回傳 session_id；主機（server/src/rpc.ts）看到 state='ok' 會簽 access token、拿掉 session_id 再回給前端。
--  IP 由主機放進 t.ip（server/src/db.ts withUser）。
--  ⚠ 只能跑在新主機（要配合主機程式一起更新）。可以重複執行。

create table if not exists public.link_secret (id int primary key default 1 check (id = 1), k text not null);
insert into public.link_secret (k) select encode(uuid_send(gen_random_uuid()), 'hex') || encode(uuid_send(gen_random_uuid()), 'hex') on conflict do nothing;
alter table public.link_secret enable row level security;

create table if not exists public.link_codes (
  uid uuid primary key,                 -- 舊裝置（發碼的人），一人一組
  code_hash text not null,
  exp timestamptz not null,
  state text not null default 'wait' check (state in ('wait', 'claimed', 'ok', 'done', 'no')),
  claim_uid uuid,
  dev text,
  prefs jsonb,
  created_at timestamptz not null default now()
);
create index if not exists link_codes_hash_idx on public.link_codes (code_hash);
alter table public.link_codes enable row level security;

create table if not exists public.link_log (k text not null, at timestamptz not null default now());   -- n:uid 發碼、u:uid／i:ip 輸錯
create index if not exists link_log_idx on public.link_log (k, at);
create index if not exists link_log_at_idx on public.link_log (at);
alter table public.link_log enable row level security;

create or replace function public.link_hash(p_code text) returns text
language sql stable security definer set search_path = public as $$
  select encode(sha256(convert_to(p_code || ':' || (select k from link_secret where id = 1), 'UTF8')), 'hex')
$$;
revoke all on function public.link_hash(text) from public, anon, authenticated;

create or replace function public.link_ip() returns text
language sql stable as $$ select nullif(current_setting('t.ip', true), '') $$;

-- 1. 舊裝置：發碼
create or replace function public.link_new(p_prefs jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c text; h text; i int; e timestamptz := now() + interval '5 minutes';
begin
  if me is null or not exists (select 1 from members where user_id = me) then return json_build_object('error', 'no_member'); end if;
  if p_prefs is not null and octet_length(p_prefs::text) > 16384 then return json_build_object('error', 'too_big'); end if;
  if (select count(*) from link_log where k = 'n:' || me and at > now() - interval '1 hour') >= 20 then return json_build_object('error', 'slow'); end if;
  delete from link_codes where exp < now() - interval '1 day';
  delete from link_log where at < now() - interval '1 day';
  insert into link_log (k) values ('n:' || me);
  for i in 1..20 loop
    c := lpad(((('x' || substr(encode(uuid_send(gen_random_uuid()), 'hex'), 1, 8))::bit(32)::bigint) % 1000000)::text, 6, '0');
    h := link_hash(c);
    exit when not exists (select 1 from link_codes where code_hash = h and exp > now() and uid <> me);
  end loop;
  insert into link_codes (uid, code_hash, exp, state, claim_uid, dev, prefs, created_at) values (me, h, e, 'wait', null, null, p_prefs, now())
    on conflict (uid) do update set code_hash = excluded.code_hash, exp = excluded.exp, state = 'wait', claim_uid = null, dev = null, prefs = excluded.prefs, created_at = now();
  return json_build_object('code', c, 'exp', e);
end $$;

-- 2. 舊裝置：看狀態
create or replace function public.link_mine() returns json
language plpgsql stable security definer set search_path = public as $$
declare x link_codes;
begin
  select * into x from link_codes where uid = auth.uid();
  if not found then return json_build_object('state', 'none'); end if;
  if x.state in ('ok', 'done') then return json_build_object('state', 'ok', 'dev', x.dev, 'exp', x.exp); end if;
  if x.exp <= now() then return json_build_object('state', 'none'); end if;
  return json_build_object('state', x.state, 'dev', x.dev, 'exp', x.exp);
end $$;

-- 3. 舊裝置：允許／拒絕
create or replace function public.link_approve(p_ok boolean) returns json
language plpgsql security definer set search_path = public as $$
declare x link_codes;
begin
  select * into x from link_codes where uid = auth.uid() for update;
  if not found or x.state <> 'claimed' or x.exp <= now() then return json_build_object('error', 'not_found'); end if;
  if coalesce(p_ok, false) then
    update link_codes set state = 'ok', exp = greatest(exp, now() + interval '2 minutes') where uid = x.uid;
  else
    update link_codes set state = 'no', prefs = null where uid = x.uid;
  end if;
  return json_build_object('ok', true);
end $$;

-- 4. 新裝置：輸入碼
create or replace function public.link_claim(p_code text, p_dev text) returns json
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); ip text := link_ip(); c text := regexp_replace(coalesce(p_code, ''), '\D', '', 'g');
        d text := left(btrim(coalesce(p_dev, '')), 20); x link_codes;
begin
  if me is null then raise exception 'not_logged_in'; end if;
  if (select count(*) from link_log where k = 'u:' || me and at > now() - interval '10 minutes') >= 5
     or (ip is not null and (select count(*) from link_log where k = 'i:' || ip and at > now() - interval '10 minutes') >= 10)
     or (select count(*) from link_log where k like 'u:%' and at > now() - interval '10 minutes') >= 300 then
    return json_build_object('error', 'slow');
  end if;
  select * into x from link_codes where code_hash = link_hash(c) and exp > now() and length(c) = 6 order by created_at desc limit 1 for update;
  if found and x.uid = me then return json_build_object('error', 'self'); end if;
  if not found or x.state <> 'wait' then
    insert into link_log (k) values ('u:' || me);
    if ip is not null then insert into link_log (k) values ('i:' || ip); end if;
    return json_build_object('error', 'bad_code');
  end if;
  update link_codes set state = 'claimed', claim_uid = me, dev = coalesce(nullif(d, ''), '新的裝置'), exp = greatest(exp, now() + interval '3 minutes') where uid = x.uid;
  return json_build_object('ok', true);
end $$;

-- 5. 新裝置：等結果；允許了就建 session＋refresh token（只發一次）
create or replace function public.link_poll(p_code text) returns json
language plpgsql security definer set search_path = public, auth as $$
declare me uuid := auth.uid(); c text := regexp_replace(coalesce(p_code, ''), '\D', '', 'g'); x link_codes; sid uuid := gen_random_uuid(); rt text;
begin
  select * into x from link_codes where code_hash = link_hash(c) and claim_uid = me and length(c) = 6 order by created_at desc limit 1 for update;
  if not found or x.state = 'done' then return json_build_object('state', 'none'); end if;
  if x.state = 'no' then return json_build_object('state', 'no'); end if;
  if x.exp <= now() then return json_build_object('state', 'none'); end if;
  if x.state = 'claimed' then return json_build_object('state', 'wait'); end if;
  if x.state <> 'ok' then return json_build_object('state', 'none'); end if;
  rt := translate(rtrim(encode(uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid()), 'base64'), '='), '+/', '-_');
  insert into auth.sessions (id, user_id, user_agent, ip) values (sid, x.uid, '連結裝置：' || coalesce(x.dev, ''), link_ip()::inet);
  insert into auth.refresh_tokens (token, user_id, session_id) values (rt, x.uid::text, sid);
  update auth.users set last_sign_in_at = now() where id = x.uid;
  update link_codes set state = 'done', prefs = null where uid = x.uid;
  return json_build_object('state', 'ok', 'user_id', x.uid, 'session_id', sid, 'refresh_token', rt, 'prefs', x.prefs);
end $$;

-- 6. 舊裝置：取消
create or replace function public.link_cancel() returns json
language plpgsql security definer set search_path = public as $$
begin
  delete from link_codes where uid = auth.uid();
  return json_build_object('ok', true);
end $$;

revoke all on function public.link_ip() from public, anon;
revoke all on function public.link_new(jsonb) from public, anon;
revoke all on function public.link_mine() from public, anon;
revoke all on function public.link_approve(boolean) from public, anon;
revoke all on function public.link_claim(text, text) from public, anon;
revoke all on function public.link_poll(text) from public, anon;
revoke all on function public.link_cancel() from public, anon;
grant execute on function public.link_ip() to authenticated;
grant execute on function public.link_new(jsonb) to authenticated;
grant execute on function public.link_mine() to authenticated;
grant execute on function public.link_approve(boolean) to authenticated;
grant execute on function public.link_claim(text, text) to authenticated;
grant execute on function public.link_poll(text) to authenticated;
grant execute on function public.link_cancel() to authenticated;

select '更新 104：連結裝置 🐾' as result;

-- 喵喵小窩 更新 105：後台「用量」改成新主機的上限（12/9 站長要求）
--  以前寫死的是 Supabase 免費方案的數字（同時在線 200、資料庫 500 MB）。現在都放在 app_settings，以後改數字不用改函式：
--    online_limit  同時在線上限（admin_online() 回傳的 limit）
--    db_limit_mb   資料庫容量警戒線，單位 MB（admin_stats() 多回傳 db_limit_mb）
--  新主機（Vultr 東京 2 vCPU／4 GB／80 GB SSD）：壓力測試 800 人同時在線 CPU 約一半，所以在線上限抓 1000（後台 75%＝750 人會提醒）；
--  資料庫現在約 60 MB，硬碟還要放每天的備份，警戒線抓 20000 MB。
--  admin_online／admin_stats 是「照主機上現在的版本」改一小段（不整個重寫，以免蓋掉正式機上不一樣的地方），找不到要改的地方會報錯。
--  改數字：update public.app_settings set value = 數字 where key = 'online_limit';（或 'db_limit_mb'）
--  ⚠ 跑在新主機。可以重複執行（數字不會被改回來）。

insert into public.app_settings (key, value) values ('online_limit', 1000) on conflict (key) do nothing;
insert into public.app_settings (key, value) values ('db_limit_mb', 20000) on conflict (key) do nothing;

do $$
declare d text;
begin
  d := pg_get_functiondef('public.admin_online()'::regprocedure);
  if position('online_limit' in d) = 0 then
    if d !~ '''limit'',\s*200' then raise exception '更新 105：admin_online 裡找不到 ''limit'', 200'; end if;
    execute regexp_replace(d, '''limit'',\s*200', '''limit'', coalesce((select value from app_settings where key = ''online_limit''), 200)');
  end if;

  d := pg_get_functiondef('public.admin_stats()'::regprocedure);
  if position('db_limit_mb' in d) = 0 then
    if position('''people_based'', true' in d) = 0 then raise exception '更新 105：admin_stats 裡找不到 ''people_based'', true'; end if;
    execute replace(d, '''people_based'', true', '''people_based'', true, ''db_limit_mb'', coalesce((select value from app_settings where key = ''db_limit_mb''), 500)');
  end if;
end $$;

select '更新 105：新主機的上限 🐾  同時在線 ' || (select value from public.app_settings where key = 'online_limit')
    || ' 人、資料庫警戒線 ' || (select value from public.app_settings where key = 'db_limit_mb') || ' MB' as result;

-- ======================== update_106_survey_opts.sql ========================
-- 喵喵小窩 更新 106（12/9）：問卷加上後來新增的東西（之前的問卷沒有這些選項）
--   q4 跟誰一起用：家人
--   q5 最常用的功能：記帳存錢、喵喵鍵盤
--   q7 最喜歡的遊戲：貓貓的一生、喵喵別亂碰、喵喵打字、幫我選、捏捏喵、脆皮捏捏
--   q9 希望小窩多什麼：做任務拿限定小貓
--   survey_me 多回傳 v = 2：前端看到 v >= 2 才顯示新選項（沒跑這個檔案時，新選項不會出現，送出也不會被擋）
--   可以重複執行

create or replace function public.survey_opts(p_q text) returns text[] language sql immutable as $$
  select case p_q
    when 'q4'  then array['couple','bestie','bro','solo','family']
    when 'q5'  then array['chat','sticker','pet','deco','games','claw','stock','album','daily','notes','money','keyboard']
    when 'q6'  then array['many','daily','week','rare']
    when 'q7'  then array['moqi','meld','draw','bingo','fishing','claw','claw3d','stock','match3','tetris','catstack','runner','whack','memory','defense','boat','runaway','fight','quickdraw','pool','gomoku','chess','banqi','battleship','guess','sashimi','stars','catlife','nobump','typing','wheel','squish','crispy']
    when 'q8'  then array['easy','ok','hard','toohard']
    when 'q9'  then array['duo','deco','gift','sticker','breed','room2','holiday','spend','quest']
    when 'q10' then array['lag','howto','small','coins','none']
  end
$$;

create or replace function public.survey_me() returns json
language plpgsql security definer set search_path = public as $$
declare s survey_seen;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select * into s from survey_seen where user_id = auth.uid() and sid = 's1';
  return json_build_object('on', coalesce((select value from app_settings where key = 'survey_on'), 0) = 1,
    'done', exists (select 1 from survey_resp where user_id = auth.uid() and sid = 's1'),
    'declines', coalesce(s.declines, 0),
    'v', 2,
    'declined_today', s.last_at is not null and (s.last_at at time zone 'Asia/Taipei')::date = (now() at time zone 'Asia/Taipei')::date);
end $$;
revoke all on function public.survey_opts(text) from public, anon, authenticated;
revoke all on function public.survey_me() from public, anon;
grant execute on function public.survey_me() to authenticated;

select '問卷選項更新好了（update_106）' as result;

-- ======================== update_107_quest_cat.sql ========================
-- 喵喵小窩 更新 107（12/9）：任務限定「雪之女王喵」的後端（需求見 docs/quest_cat.md）
--   集滿 8 片雪花（8 個任務）→ 領取 → qn1～qn6 六種顏色都能換。每個人自己集，沒有期限。
--   只算 2026-12-10 00:00（台灣時間）之後做的事；那之前 quest_status 回 on:false（前端整個藏起來，時間到自動出現）。
--   day／game／play／note／ledger／save：前端用 quest_tick 回報；text／sticker：伺服器自己數 messages。
--   API：quest_status()、quest_tick(p_task, p_ref)、quest_claim(p_color)
--   防作弊：member_cat_guard 多檢查 qn1～qn6（領過的人，或站長／VIP／allcats 小窩）
--   新主機的 rpc-allowlist.json 也要加 quest_status、quest_tick、quest_claim
--   可以重複執行

create or replace function public.quest_start() returns timestamptz language sql stable as $$
  select timestamptz '2026-12-10 00:00:00+08'
$$;

-- 每個任務算到的東西（每項最多存到需要的數字，不會一直長大）
create table if not exists public.quest_prog (
  user_id uuid not null,
  task text not null,
  ref text not null default '',
  at timestamptz not null default now(),
  primary key (user_id, task, ref)
);
alter table public.quest_prog enable row level security;
revoke all on public.quest_prog from public, anon, authenticated;

-- 領過的人和選的顏色（另外在 gift_got 記一筆 k='qn'，換手機同小窩同暱稱也認得）
create table if not exists public.quest_got (
  user_id uuid primary key,
  color int not null check (color between 1 and 6),
  at timestamptz not null default now()
);
alter table public.quest_got enable row level security;
revoke all on public.quest_got from public, anon, authenticated;

-- 限流：同一個人 1 秒最多記 1 次
create table if not exists public.quest_last (
  user_id uuid primary key,
  at timestamptz not null default now()
);
alter table public.quest_last enable row level security;
revoke all on public.quest_last from public, anon, authenticated;

create or replace function public.quest_need() returns jsonb language sql immutable as $$
  select '{"day":3,"game":3,"play":5,"note":1,"ledger":1,"save":1,"text":10,"sticker":1}'::jsonb
$$;

create or replace function public.quest_state(p_uid uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare
  need jsonb := quest_need();
  p jsonb := '{}'::jsonb;
  k text;
  n int;
  v_got int;
  m members;
  v_done boolean := true;
begin
  if now() < quest_start() then
    return json_build_object('on', false);
  end if;
  foreach k in array array['day','game','play','note','ledger','save'] loop
    select count(*) into n from quest_prog where user_id = p_uid and task = k;
    p := p || jsonb_build_object(k, least(n, (need->>k)::int));
  end loop;
  select count(*) into n from (select 1 from messages where sender = p_uid and kind = 'text' and created_at >= quest_start() limit 10) x;
  p := p || jsonb_build_object('text', n);
  select count(*) into n from (select 1 from messages where sender = p_uid and kind = 'sticker' and created_at >= quest_start() limit 1) x;
  p := p || jsonb_build_object('sticker', n);
  for k in select jsonb_object_keys(need) loop
    if (p->>k)::int < (need->>k)::int then v_done := false; end if;
  end loop;

  select color into v_got from quest_got where user_id = p_uid;
  if v_got is null then
    select * into m from members where user_id = p_uid;
    if m.user_id is not null and (gift_has(m.couple_id, m.name, p_uid, 'qn') or nest_allcats(m.couple_id)) then
      v_got := 1; -- 換了手機（舊帳號領過）或全部小貓解鎖的小窩：6 種顏色都能換
    end if;
  end if;
  return json_build_object('on', true, 'p', p, 'need', need, 'done', v_done, 'got', v_got);
end $$;

create or replace function public.quest_status() returns json
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  return quest_state(auth.uid());
end $$;

create or replace function public.quest_tick(p_task text, p_ref text default null) returns json
language plpgsql security definer set search_path = public as $$
declare
  u uuid := auth.uid();
  v_ref text := coalesce(p_ref, '');
  v_need int;
  n int;
  v_last timestamptz;
begin
  if u is null then raise exception 'not_signed_in'; end if;
  if now() < quest_start()
     or p_task is null or p_task not in ('day','game','note','ledger','save')
     or exists (select 1 from quest_got where user_id = u) then
    return quest_state(u);
  end if;
  -- 限流：1 秒 1 次
  insert into quest_last (user_id, at) values (u, now())
    on conflict (user_id) do update set at = now() where quest_last.at < now() - interval '1 second';
  if not found then return quest_state(u); end if;

  if p_task = 'day' then
    insert into quest_prog (user_id, task, ref)
      select u, 'day', to_char(now() at time zone 'Asia/Taipei', 'YYYY-MM-DD')
      where (select count(*) from quest_prog where user_id = u and task = 'day') < 3
      on conflict do nothing;
  elsif p_task = 'game' then
    if v_ref !~ '^[a-z0-9]{2,20}$' then return quest_state(u); end if;
    insert into quest_prog (user_id, task, ref)
      select u, 'game', v_ref
      where (select count(*) from quest_prog where user_id = u and task = 'game') < 3
      on conflict do nothing;
    -- 玩遊戲次數：離上一次算數的那次 3 分鐘以上才 +1
    select count(*), max(at) into n, v_last from quest_prog where user_id = u and task = 'play';
    if n < 5 and (v_last is null or v_last < now() - interval '3 minutes') then
      insert into quest_prog (user_id, task, ref) values (u, 'play', (n + 1)::text) on conflict do nothing;
    end if;
  else
    v_need := (quest_need()->>p_task)::int;
    select count(*) into n from quest_prog where user_id = u and task = p_task;
    if n < v_need then
      insert into quest_prog (user_id, task, ref) values (u, p_task, (n + 1)::text) on conflict do nothing;
    end if;
  end if;
  return quest_state(u);
end $$;

create or replace function public.quest_claim(p_color int) returns json
language plpgsql security definer set search_path = public as $$
declare
  u uuid := auth.uid();
  s json;
  v_got int;
  m members;
begin
  if u is null then raise exception 'not_signed_in'; end if;
  if p_color is null or p_color not between 1 and 6 then return json_build_object('error', 'bad_color'); end if;
  select color into v_got from quest_got where user_id = u;
  if v_got is not null then return json_build_object('ok', true, 'color', v_got, 'again', true); end if;
  s := quest_state(u);
  if not coalesce((s->>'on')::boolean, false) then return json_build_object('error', 'not_done'); end if;
  -- 換手機前領過、或全部小貓解鎖的小窩：不用再做任務
  if not (s->>'done')::boolean and (s->>'got') is null then return json_build_object('error', 'not_done'); end if;
  insert into quest_got (user_id, color) values (u, p_color) on conflict (user_id) do nothing;
  select * into m from members where user_id = u;
  if m.user_id is not null then
    insert into gift_got (couple_id, name, k, uid) values (m.couple_id, m.name, 'qn', u) on conflict do nothing;
  end if;
  delete from quest_prog where user_id = u; -- 領完就用不到了
  delete from quest_last where user_id = u;
  select color into v_got from quest_got where user_id = u;
  return json_build_object('ok', true, 'color', v_got);
end $$;

-- 換貓的檢查：在 update_87 的版本上多加 qn1～qn6
-- （用 pg_get_functiondef 改正式機上的函式，不會蓋掉之後別的更新改過的地方；已經有 qn 的就不再改）
do $$
declare src text;
begin
  src := pg_get_functiondef('public.member_cat_guard()'::regprocedure);
  if position('^qn[1-6]$' in src) > 0 then return; end if;
  src := replace(src,
    $a$or new.cat ~ '^pc([1-9]|1[0-2])$') then return new; end if;$a$,
    $b$or new.cat ~ '^pc([1-9]|1[0-2])$' or new.cat ~ '^qn[1-6]$') then return new; end if;
  -- 任務限定「雪之女王喵」（update_107）：領過的人才能用
  if new.cat ~ '^qn' and (tg_op = 'INSERT' or old.cat is distinct from new.cat)
     and (new.cat !~ '^qn[1-6]$'
       or not (exists (select 1 from quest_got where user_id = new.user_id) or gift_has(new.couple_id, new.name, new.user_id, 'qn'))) then
    new.cat := case when tg_op = 'UPDATE' then old.cat else 'orange' end;
  end if;$b$);
  if position('^qn[1-6]$' in src) = 0 then raise exception 'member_cat_guard 的內容跟預期的不一樣，沒有改'; end if;
  execute src;
end $$;

revoke all on function public.quest_start() from public, anon, authenticated;
revoke all on function public.quest_need() from public, anon, authenticated;
revoke all on function public.quest_state(uuid) from public, anon, authenticated;
revoke all on function public.quest_status() from public, anon;
revoke all on function public.quest_tick(text, text) from public, anon;
revoke all on function public.quest_claim(int) from public, anon;
grant execute on function public.quest_status() to authenticated;
grant execute on function public.quest_tick(text, text) to authenticated;
grant execute on function public.quest_claim(int) to authenticated;

select '雪之女王喵任務好了（update_107）' as result;

-- 喵喵小窩 更新 108（12/10）：星星罐的星星接回來
--   問題：星星罐 star_jar 用「摺的人的帳號（from_uid）」記。有人被登出、用同暱稱重新加入小窩時會變成新帳號，
--         舊帳號摺的星星還在資料庫，但畫面用新帳號去找 → 對方看到「星星都不見了」（其實沒有刪）。
--         update_93 的 user_merge 也沒有搬 star_jar。
--   這次：
--     1. members 刪除前記下「這個小窩、這個暱稱、舊帳號」（star_gone，留 60 天）
--     2. 用同暱稱重新加入同一個小窩時，自動把舊帳號的星星搬到新帳號（star_member_back）
--     3. star_fix_orphans()：一次修好「以前就已經掉了」的星星（用 messages 的暱稱對回現在的成員）。
--        沒開權限，在新主機的資料庫跑：select public.star_fix_orphans();
--   可以重複執行

create table if not exists public.star_gone (couple_id uuid not null, name text not null, uid uuid not null, at timestamptz not null default now());
alter table public.star_gone enable row level security;
revoke all on public.star_gone from public, anon, authenticated;
create index if not exists star_gone_cn on public.star_gone (couple_id, name);

-- 把 p_old 摺的星星搬給 p_new（同一個小窩）；同一毫秒撞到的跳過
create or replace function public.star_move(p_cid uuid, p_old uuid, p_new uuid) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if p_old is null or p_new is null or p_old = p_new then return 0; end if;
  update star_jar s set from_uid = p_new
   where s.couple_id = p_cid and s.from_uid = p_old
     and not exists (select 1 from star_jar x where x.couple_id = p_cid and x.from_uid = p_new and x.at = s.at);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.star_move(uuid, uuid, uuid) from public, anon, authenticated;

create or replace function public.star_member_gone() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from star_jar where couple_id = old.couple_id and from_uid = old.user_id limit 1) then
    insert into star_gone(couple_id, name, uid) values (old.couple_id, old.name, old.user_id);
  end if;
  delete from star_gone where at < now() - interval '60 days';
  return old;
end $$;
drop trigger if exists star_member_gone on public.members;
create trigger star_member_gone before delete on public.members for each row execute function public.star_member_gone();

create or replace function public.star_member_back() returns trigger
language plpgsql security definer set search_path = public as $$
declare g record;
begin
  for g in select * from star_gone where couple_id = new.couple_id and name = new.name and uid <> new.user_id order by at loop
    -- 舊帳號又回到這個小窩（還是成員）就不搬
    if not exists (select 1 from members where user_id = g.uid and couple_id = new.couple_id) then
      perform star_move(new.couple_id, g.uid, new.user_id);
    end if;
  end loop;
  delete from star_gone where couple_id = new.couple_id and name = new.name;
  return new;
end $$;
drop trigger if exists star_member_back on public.members;
create trigger star_member_back after insert or update of couple_id on public.members for each row execute function public.star_member_back();

-- 以前就掉了的：星星的 from_uid 已經不是這個小窩的成員 → 用那個帳號在聊天室最後用的暱稱，
-- 找現在同小窩、同暱稱的成員（只有剛好一位時才搬，不會猜）
create or replace function public.star_fix_orphans() returns json
language plpgsql security definer set search_path = public as $$
declare r record; n int; tot int := 0; cnt int := 0;
begin
  for r in
    with o as (
      select distinct s.couple_id, s.from_uid from star_jar s
      where not exists (select 1 from members m where m.user_id = s.from_uid and m.couple_id = s.couple_id)
    ), nm as (
      select o.couple_id, o.from_uid,
        (select ms.name from messages ms where ms.couple_id = o.couple_id and ms.sender = o.from_uid order by ms.created_at desc limit 1) as name
      from o
    )
    select nm.couple_id, nm.from_uid, (array_agg(m.user_id))[1] as to_uid
    from nm join members m on m.couple_id = nm.couple_id and m.name = nm.name
    where nm.name is not null
    group by nm.couple_id, nm.from_uid
    having count(*) = 1
  loop
    n := star_move(r.couple_id, r.from_uid, r.to_uid);
    if n > 0 then tot := tot + n; cnt := cnt + 1; end if;
  end loop;
  return json_build_object('people', cnt, 'stars', tot);
end $$;
revoke all on function public.star_fix_orphans() from public, anon, authenticated;


-- ======================== update_109_party_bc_loop.sql ========================
-- 喵喵小窩 更新 109（12/10）：修「跟其他小窩的朋友一起玩」房間裡的無限循環
--   問題：party_mine 每次都會 update party_members 的 cat／name（就算沒變），
--         party_members 的 AFTER UPDATE trigger（rt_bc_pmem，更新 95）就廣播「成員變了」給房間裡每個人，
--         每支手機收到就再呼叫 party_mine → 又 update → 又廣播……兩個人在同一間時請求越滾越多。
--         12/10 新主機的流量限制一天擋下約 1200 次 party_mine，都是這個循環。
--   這次：party_members 只有「真的有變」（進出房間、換貓、改名）才廣播，前端不用改，舊版 App 也一起好。
--   可以重複執行

drop trigger if exists rt_bc_pmem on public.party_members;
drop trigger if exists rt_bc_pmem_u on public.party_members;
create trigger rt_bc_pmem after insert or delete on public.party_members
  for each row execute function public.rt_party_bc();
create trigger rt_bc_pmem_u after update on public.party_members
  for each row when (old.* is distinct from new.*) execute function public.rt_party_bc();

select '房間廣播循環修好了（update_109）' as result;

-- 喵喵小窩 更新 110（12/10）：貓幣補償 180 個（每個小窩一次）
--   給誰（兩種都符合也只給一次）：
--     A. 貓幣沒存到的小窩：還沒領養貓（沒有養貓存檔，或存檔裡沒有貓），但玩過會給貓幣的遊戲
--        （12/10 以前沒領養貓時，遊戲給的貓幣會直接丟掉）
--     B. 星星不見的小窩：星星罐裡有「摺的時間比摺的人加入小窩還早」的星星
--        ＝換新帳號後被 update_108 接回來的
--   貓幣加在小窩共用的養貓存檔 game_state 'pet'（沒有就開一份沒有貓的，跟前端 PetLogic.wallet 一樣）。
--   coin_comp 記住給過了：可以重複執行，不會多給。
--   不用改 rpc-allowlist。

create table if not exists public.coin_comp (
  couple_id uuid not null,
  id text not null,
  why text not null,
  n int not null,
  at timestamptz not null default now(),
  primary key (couple_id, id)
);
alter table public.coin_comp enable row level security;
revoke all on public.coin_comp from public, anon, authenticated;
alter table public.coin_comp add column if not exists done boolean not null default false;   -- 已經加進存檔了

with a as (   -- A：沒領養貓、玩過會給貓幣的遊戲
  select distinct g.couple_id from public.game_state g
  where split_part(g.game, ':', 1) in ('blast','boat','catlife','defense','match3','memory','memoryduo','whack','pool','runaway','catstack','stars')
    and not exists (
      select 1 from public.game_state p where p.couple_id = g.couple_id and p.game = 'pet'
        and (not (p.state ? 'cats') or jsonb_array_length(case when jsonb_typeof(p.state->'cats') = 'array' then p.state->'cats' else '[]'::jsonb end) > 0)
    )
), b as (     -- B：星星被接回來的
  select distinct s.couple_id from public.star_jar s
  join public.members m on m.user_id = s.from_uid and m.couple_id = s.couple_id
  where to_timestamp(s.at / 1000.0) < m.created_at
), t as (
  select couple_id, string_agg(why, '+' order by why) as why from (
    select couple_id, 'coins' as why from a union all select couple_id, 'stars' from b
  ) x
  where exists (select 1 from public.couples c where c.id = x.couple_id)
  group by couple_id
)
insert into public.coin_comp(couple_id, id, why, n)
select couple_id, 'comp1210', why, 180 from t
on conflict do nothing;

update public.game_state g set
  state = jsonb_set(g.state, '{coins}', to_jsonb(coalesce(case when jsonb_typeof(g.state->'coins') = 'number' then floor((g.state->>'coins')::numeric)::int end, 0) + 180)),
  version = g.version + 1, updated_at = now()
from public.coin_comp c
where c.id = 'comp1210' and not c.done and g.couple_id = c.couple_id and g.game = 'pet';

insert into public.game_state(couple_id, game, version, state)
select c.couple_id, 'pet', 1, '{"v":2,"cats":[],"spent":0,"gift":0,"log":[],"petDay":{},"playDay":{},"coins":180}'::jsonb
from public.coin_comp c
where c.id = 'comp1210' and not c.done
  and not exists (select 1 from public.game_state g where g.couple_id = c.couple_id and g.game = 'pet');

update public.coin_comp set done = true where id = 'comp1210' and not done;

-- 跑完看結果：幾個小窩、各是哪一種
select why, count(*) as nests from public.coin_comp where id = 'comp1210' group by why order by why;

-- 喵喵小窩 更新 111（12/11）：冬日任務「雪之女王喵」單人小窩修正
--   單人小窩沒有聊天室，「傳 10 則訊息」「傳一張貼圖」做不到 → quest_state 對單人小窩直接算這兩項完成，
--   多回傳 skip:["text","sticker"]（新版前端會把這兩項藏起來；舊版前端會顯示成已完成）。
--   quest_status／quest_claim 都是用 quest_state，所以不用改。不用改 rpc-allowlist。可以重複執行。

create or replace function public.quest_state(p_uid uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare
  need jsonb := quest_need();
  p jsonb := '{}'::jsonb;
  k text;
  n int;
  v_got int;
  m members;
  v_done boolean := true;
  v_solo boolean := false;
begin
  if now() < quest_start() then
    return json_build_object('on', false);
  end if;
  foreach k in array array['day','game','play','note','ledger','save'] loop
    select count(*) into n from quest_prog where user_id = p_uid and task = k;
    p := p || jsonb_build_object(k, least(n, (need->>k)::int));
  end loop;
  select count(*) into n from (select 1 from messages where sender = p_uid and kind = 'text' and created_at >= quest_start() limit 10) x;
  p := p || jsonb_build_object('text', n);
  select count(*) into n from (select 1 from messages where sender = p_uid and kind = 'sticker' and created_at >= quest_start() limit 1) x;
  p := p || jsonb_build_object('sticker', n);
  -- 單人小窩沒有聊天室：傳訊息、傳貼圖兩項直接算完成（skip 給前端藏起來）
  select coalesce((select g.state->>'mode' from members mm join game_state g on g.couple_id = mm.couple_id and g.game = 'room'
                   where mm.user_id = p_uid) = 'solo', false) into v_solo;
  if v_solo then
    p := p || jsonb_build_object('text', (need->>'text')::int, 'sticker', (need->>'sticker')::int);
  end if;
  for k in select jsonb_object_keys(need) loop
    if (p->>k)::int < (need->>k)::int then v_done := false; end if;
  end loop;

  select color into v_got from quest_got where user_id = p_uid;
  if v_got is null then
    select * into m from members where user_id = p_uid;
    if m.user_id is not null and (gift_has(m.couple_id, m.name, p_uid, 'qn') or nest_allcats(m.couple_id)) then
      v_got := 1; -- 換了手機（舊帳號領過）或全部小貓解鎖的小窩：6 種顏色都能換
    end if;
  end if;
  return json_build_object('on', true, 'p', p, 'need', need, 'done', v_done, 'got', v_got,
    'skip', case when v_solo then json_build_array('text', 'sticker') else '[]'::json end);
end $$;

-- 喵喵小窩 更新 112（12/12）：被登出、用同暱稱重新加入時，自動把舊帳號的東西接回來
--   問題：被登出（登入憑證失效）的人會變成新的匿名帳號，用同暱稱重新加入小窩後，
--         遊戲分數、釣魚圖鑑、任務進度……都還記在舊帳號身上（12/10、12/12 回報信箱都有人說資料不見）。
--         以前要站長請後端手動跑 run_user_merge.sql；而且 update_93 的 user_merge 沒有搬星星罐和冬日任務。
--   這次：
--     1. user_merge2(舊, 新)＝user_merge（update_93）＋星星罐 star_jar＋冬日任務 quest_prog／quest_got
--     2. members 刪除前記下「小窩、暱稱、舊帳號」（merge_gone，留 30 天）
--     3. 同一個小窩、同暱稱的新帳號加入時，排進 merge_todo；meow_tick（每分鐘）呼叫 merge_run_pending() 接回
--        （不在加入的當下做：防作弊的 trigger 會把「分數搬到新帳號」當成作弊擋掉，排程裡沒有登入者就不會）
--        meow_tick 用 pg_get_functiondef 插一行進去，不會蓋掉後端改過的地方；插不進去會 raise notice，請改成排程直接呼叫 merge_run_pending()
--   join_couple 本來就會把同小窩同暱稱的舊成員換掉，所以這不會讓別人多拿到什麼。
--   不用改 rpc-allowlist（都不開權限給前端）。可以重複執行。

create table if not exists public.merge_gone (couple_id uuid not null, name text not null, uid uuid not null, at timestamptz not null default now());
alter table public.merge_gone enable row level security;
revoke all on public.merge_gone from public, anon, authenticated;
create index if not exists merge_gone_cn on public.merge_gone (couple_id, name);

create or replace function public.user_merge2(p_old uuid, p_new uuid) returns json
language plpgsql security definer set search_path = public as $$
declare r json; cid uuid; s int := 0;
begin
  r := user_merge(p_old, p_new);
  select couple_id into cid from members where user_id = p_new;
  if to_regclass('public.star_jar') is not null and to_regprocedure('public.star_move(uuid,uuid,uuid)') is not null then
    s := star_move(cid, p_old, p_new);
  end if;
  if to_regclass('public.quest_prog') is not null then
    insert into quest_prog(user_id, task, ref, at) select p_new, task, ref, at from quest_prog where user_id = p_old on conflict do nothing;
    delete from quest_prog where user_id = p_old;
    insert into quest_got(user_id, color, at) select p_new, color, at from quest_got where user_id = p_old on conflict do nothing;
    delete from quest_got where user_id = p_old;
  end if;
  return json_build_object('merge', r, 'stars', s);
end $$;
revoke all on function public.user_merge2(uuid, uuid) from public, anon, authenticated;

create or replace function public.merge_member_gone() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into merge_gone(couple_id, name, uid) values (old.couple_id, old.name, old.user_id);
  delete from merge_gone where at < now() - interval '30 days';
  return old;
end $$;
drop trigger if exists merge_member_gone on public.members;
create trigger merge_member_gone before delete on public.members for each row execute function public.merge_member_gone();

create table if not exists public.merge_todo (old_uid uuid not null, new_uid uuid not null, at timestamptz not null default now(),
  done_at timestamptz, result text, primary key (old_uid, new_uid));
alter table public.merge_todo enable row level security;
revoke all on public.merge_todo from public, anon, authenticated;

create or replace function public.merge_member_back() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into merge_todo(old_uid, new_uid)
    select g.uid, new.user_id from merge_gone g
    where g.couple_id = new.couple_id and g.name = new.name and g.uid <> new.user_id
  on conflict do nothing;
  delete from merge_gone where couple_id = new.couple_id and name = new.name;
  return new;
end $$;
drop trigger if exists merge_member_back on public.members;
create trigger merge_member_back after insert or update of couple_id on public.members for each row execute function public.merge_member_back();

-- 每分鐘接回排隊中的（舊的先接；舊帳號又變回成員、或新帳號已經不在了就跳過）
create or replace function public.merge_run_pending() returns int
language plpgsql security definer set search_path = public as $$
declare t record; n int := 0; r text;
begin
  for t in select * from merge_todo where done_at is null order by at limit 20 loop
    if exists (select 1 from members where user_id = t.old_uid) or not exists (select 1 from members where user_id = t.new_uid) then
      r := 'skip';
    else
      begin
        r := user_merge2(t.old_uid, t.new_uid)::text; n := n + 1;
      exception when others then r := 'error: ' || sqlerrm;
      end;
    end if;
    update merge_todo set done_at = now(), result = left(r, 500) where old_uid = t.old_uid and new_uid = t.new_uid;
  end loop;
  delete from merge_todo where done_at < now() - interval '30 days';
  return n;
end $$;
revoke all on function public.merge_run_pending() from public, anon, authenticated;

-- 把 merge_run_pending 加進每分鐘的 meow_tick
do $$
declare d text;
begin
  d := pg_get_functiondef('public.meow_tick()'::regprocedure);
  if position('merge_run_pending' in d) > 0 then return; end if;
  if d !~ '\$function\$\s*begin' then raise notice '請把 select public.merge_run_pending(); 加進每分鐘的排程'; return; end if;
  d := regexp_replace(d, '(\$function\$\s*begin)', E'\\1\n  begin perform public.merge_run_pending(); exception when others then raise warning ''merge_run_pending: %'', sqlerrm; end;');
  execute d;
exception when undefined_function then raise notice '沒有 meow_tick：請把 select public.merge_run_pending(); 加進每分鐘的排程';
end $$;

-- 喵喵小窩 更新 113：站長後台「接回帳號」
-- 被登出後用「不同的暱稱」重新加入時，update_112 的自動接回認不出來。
-- 這個更新讓站長在後台輸入邀請碼，就能看到這個小窩「已經不在的舊帳號」和「現在的成員」，
-- 自己選「舊的 → 新的」接回（內部用 update_112 的 user_merge2，遊戲存檔、星星、任務進度…都會搬）。
-- 舊帳號如果還佔著這個小窩的位置（雙人小窩被登出後進不來），也可以選它當「舊的」，會先移出小窩再接回。
-- 只有站長小窩能用（is_site_owner）；舊帳號一定要在這個小窩說過話或被記在 merge_gone，不能拿別的小窩的帳號來接。
-- 可以重複執行。新主機的 rpc-allowlist.json 要加：admin_merge_list、admin_merge_do

create or replace function public.admin_merge_list(p_code text) returns json
language plpgsql stable security definer set search_path = public as $$
declare c couples;
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  select * into c from couples where upper(code) = upper(trim(p_code));
  if c.id is null then return json_build_object('ok', false, 'reason', 'not_found'); end if;
  return json_build_object('ok', true, 'code', c.code,
    'members', coalesce((select json_agg(json_build_object('uid', m.user_id, 'name', m.name, 'cat', m.cat, 'joined', m.created_at) order by m.created_at)
                         from members m where m.couple_id = c.id), '[]'::json),
    'gone', coalesce((
      with olds as (
        select s.sender as uid, s.name, s.created_at as at from messages s
          where s.couple_id = c.id and s.sender is not null and s.created_at > now() - interval '90 days'
        union all
        select g.uid, g.name, g.at from merge_gone g where g.couple_id = c.id
      ), agg as (
        select o.uid, count(*) as n, max(o.at) as last,
               (array_agg(o.name order by o.at desc))[1] as name
          from olds o
         where not exists (select 1 from members x where x.user_id = o.uid)
         group by o.uid
      )
      select json_agg(json_build_object('uid', a.uid, 'name', a.name, 'msgs', a.n, 'last', a.last) order by a.last desc)
        from (select * from agg order by last desc limit 40) a), '[]'::json));
end $$;

create or replace function public.admin_merge_do(p_code text, p_old uuid, p_new uuid) returns json
language plpgsql security definer set search_path = public as $$
declare c couples; r json;
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  select * into c from couples where upper(code) = upper(trim(p_code));
  if c.id is null then return json_build_object('ok', false, 'reason', 'not_found'); end if;
  if p_old is null or p_new is null or p_old = p_new then return json_build_object('ok', false, 'reason', 'bad'); end if;
  if not exists (select 1 from members m where m.user_id = p_new and m.couple_id = c.id) then
    return json_build_object('ok', false, 'reason', 'new_not_here'); end if;
  if exists (select 1 from members m where m.user_id = p_old and m.couple_id <> c.id) then
    return json_build_object('ok', false, 'reason', 'old_other_nest'); end if;
  -- 舊帳號還掛在這個小窩（例如被登出後一直佔著位置）：先把它移出小窩，再接回
  if exists (select 1 from members m where m.user_id = p_old and m.couple_id = c.id) then
    delete from members where user_id = p_old;
  elsif not exists (select 1 from messages s where s.couple_id = c.id and s.sender = p_old)
     and not exists (select 1 from merge_gone g where g.couple_id = c.id and g.uid = p_old) then
    return json_build_object('ok', false, 'reason', 'old_not_here');
  end if;
  r := public.user_merge2(p_old, p_new);
  delete from merge_gone where uid = p_old;
  begin delete from merge_todo where old_uid = p_old; exception when undefined_table or undefined_column then null; end;
  return json_build_object('ok', true, 'res', r);
end $$;

revoke all on function public.admin_merge_list(text) from public, anon;
revoke all on function public.admin_merge_do(text, uuid, uuid) from public, anon;
grant execute on function public.admin_merge_list(text) to authenticated;
grant execute on function public.admin_merge_do(text, uuid, uuid) to authenticated;

-- ======================== update_114_fb_react.sql ========================
-- 回報信箱的表情回應（像 IG 私訊）：站長可以對使用者說的話放一個表情、使用者也可以對站長的回覆放一個表情。
-- 表情存在 feedback.thread 那一句裡的 "r"（heart／thumb／paw／star／happy／cry），每一句只有對方能放一個，傳空的＝拿掉。
-- 站長對「最後一句」放表情（例如對方說謝謝）＝當作回覆了，自動標成已處理。表情不會發推播。
-- 新主機的 rpc-allowlist.json 要加 feedback_react、admin_feedback_react。

create or replace function public.fb_react_ok(p_r text) returns boolean
language sql immutable as $$ select p_r in ('heart','thumb','paw','star','happy','cry') $$;
revoke all on function public.fb_react_ok(text) from public, anon, authenticated;

-- 使用者：對站長的回覆放表情（p_i 從 0 開始）
create or replace function public.feedback_react(p_id bigint, p_i int, p_r text) returns json
language plpgsql security definer set search_path = public as $$
declare f record; v_r text := nullif(trim(coalesce(p_r, '')), '');
begin
  if v_r is not null and not fb_react_ok(v_r) then return json_build_object('error', 'bad'); end if;
  select * into f from feedback where id = p_id and user_id = auth.uid();
  if f.id is null then return json_build_object('error', 'not_found'); end if;
  if p_i is null or p_i < 0 or p_i >= jsonb_array_length(f.thread) or f.thread->p_i->>'by' is distinct from 'a' then return json_build_object('error', 'bad_i'); end if;
  update feedback set thread = jsonb_set(thread, array[p_i::text],
    case when v_r is null then (thread->p_i) - 'r' else (thread->p_i) || jsonb_build_object('r', v_r) end) where id = p_id;
  return json_build_object('ok', true);
end $$;
revoke all on function public.feedback_react(bigint, int, text) from public, anon;
grant execute on function public.feedback_react(bigint, int, text) to authenticated;

-- 站長：對使用者說的話放表情
create or replace function public.admin_feedback_react(p_id bigint, p_i int, p_r text) returns json
language plpgsql security definer set search_path = public as $$
declare f record; v_r text := nullif(trim(coalesce(p_r, '')), ''); v_last boolean;
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  if v_r is not null and not fb_react_ok(v_r) then return json_build_object('error', 'bad'); end if;
  select * into f from feedback where id = p_id;
  if f.id is null then return json_build_object('error', 'not_found'); end if;
  if p_i is null or p_i < 0 or p_i >= jsonb_array_length(f.thread) or f.thread->p_i->>'by' is distinct from 'u' then return json_build_object('error', 'bad_i'); end if;
  v_last := p_i = jsonb_array_length(f.thread) - 1;
  update feedback set thread = jsonb_set(thread, array[p_i::text],
      case when v_r is null then (thread->p_i) - 'r' else (thread->p_i) || jsonb_build_object('r', v_r) end),
    done = case when v_r is not null and v_last then true else done end,
    wip = case when v_r is not null and v_last then false else wip end
  where id = p_id;
  return json_build_object('ok', true);
end $$;
revoke all on function public.admin_feedback_react(bigint, int, text) from public, anon;
grant execute on function public.admin_feedback_react(bigint, int, text) to authenticated;

select '回報信箱加上表情回應' as result;

-- ======================== update_115_msg_react.sql ========================
-- 聊天室的表情回應（像 IG）：每個人對每則訊息可以放一個表情（heart／thumb／paw／star／happy／cry），
-- 家人小窩每個人都能各放一個，畫面上合在一起顯示（例如 愛心 3）。再放同一個＝拿掉，放別的＝換掉。
-- 存在 msg_reacts（訊息收回／刪掉時跟著刪）。放好後用資料庫廣播 {t:"rx", m:訊息id, u:誰, r:表情或 null} 給小窩每支手機。
-- 新主機的 rpc-allowlist.json 要加 msg_react、msg_reacts。可以重複執行。

create table if not exists public.msg_reacts (
  msg_id bigint not null references public.messages(id) on delete cascade,
  user_id uuid not null,
  couple_id uuid not null,
  r text not null,
  at timestamptz not null default now(),
  primary key (msg_id, user_id)
);
create index if not exists msg_reacts_couple on public.msg_reacts(couple_id, msg_id);
alter table public.msg_reacts enable row level security;   -- 沒有 policy：只能用下面的函式讀寫

-- 放／換／拿掉表情（p_r 空的＝拿掉）
create or replace function public.msg_react(p_msg bigint, p_r text) returns json
language plpgsql security definer set search_path = public as $$
declare v_cid uuid := my_couple(); v_r text := nullif(trim(coalesce(p_r, '')), ''); m record;
begin
  if v_cid is null then return json_build_object('error', 'no_nest'); end if;
  if v_r is not null and v_r not in ('heart','thumb','paw','star','happy','cry') then return json_build_object('error', 'bad'); end if;
  select id, couple_id, sender, kind into m from messages where id = p_msg;
  if m.id is null or m.couple_id is distinct from v_cid then return json_build_object('error', 'not_found'); end if;
  if m.sender is null or m.kind not in ('text','sticker','image','voice','poke','letter') then return json_build_object('error', 'bad_kind'); end if;
  if v_r is null then
    delete from msg_reacts where msg_id = p_msg and user_id = auth.uid();
  else
    insert into msg_reacts(msg_id, user_id, couple_id, r) values (p_msg, auth.uid(), v_cid, v_r)
      on conflict (msg_id, user_id) do update set r = excluded.r, at = now();
  end if;
  begin
    perform realtime.send(jsonb_build_object('t', 'rx', 'm', p_msg, 'u', auth.uid(), 'r', v_r), 'db', 'couple-' || v_cid::text, true);
  exception when others then null;
  end;
  return json_build_object('ok', true);
end $$;
revoke all on function public.msg_react(bigint, text) from public, anon;
grant execute on function public.msg_react(bigint, text) to authenticated;

-- 讀一批訊息的表情（一次最多 300 則）→ [{m, u, r}]
create or replace function public.msg_reacts(p_ids bigint[]) returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('m', x.msg_id, 'u', x.user_id, 'r', x.r) order by x.at), '[]'::json)
  from msg_reacts x
  where x.couple_id = my_couple() and x.msg_id = any (p_ids[1:300])
$$;
revoke all on function public.msg_reacts(bigint[]) from public, anon;
grant execute on function public.msg_reacts(bigint[]) to authenticated;

select '聊天室加上表情回應' as result;

-- ======================== update_116_blast_rank.sql ========================
-- 「喵喵方塊」全站排行榜（12/13 喵友建議）
--   存檔在 game_state（遊戲 'blast'，家人模式是 'blast:…'），state.best[uid]＝最高分、state.plays[uid]＝玩了幾局
--   防作弊 trigger blast_guard：只能改「自己」的最高分，而且只能在玩完一局（plays 加 1）的時候變高、不能超過 99999；
--     別人的分數維持原樣。後端自己跑的（auth.uid() 是空的，例如接回帳號）不檢查。
--   blast_rank()：前 30 名＋自己的名次（別人的名字只顯示第一個字），跟喵喵別亂碰的排行榜一樣
--   新主機的 rpc-allowlist.json 要加 blast_rank。可以重複執行。

create or replace function public.blast_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare me text := auth.uid()::text; ob jsonb; nb jsonb; o int := 0; n int; op int := 0; np int := 0;
begin
  if (new.game <> 'blast' and new.game not like 'blast:%') or jsonb_typeof(new.state) <> 'object' then return new; end if;
  if me is null then return new; end if;
  ob := case when tg_op = 'UPDATE' and jsonb_typeof(old.state->'best') = 'object' then old.state->'best' else '{}'::jsonb end;
  nb := ob;   -- 從原本的分數開始，只有自己那一格可能變
  if tg_op = 'UPDATE' and (old.state->'best'->>me) ~ '^[0-9]{1,6}$' then o := (old.state->'best'->>me)::int; end if;
  if tg_op = 'UPDATE' and (old.state->'plays'->>me) ~ '^[0-9]{1,7}$' then op := (old.state->'plays'->>me)::int; end if;
  if (new.state->'plays'->>me) ~ '^[0-9]{1,7}$' then np := (new.state->'plays'->>me)::int; end if;
  if (new.state->'best'->>me) ~ '^[0-9]{1,6}$' then
    n := (new.state->'best'->>me)::int;
    if n > o and n <= 99999 and np = op + 1 then nb := jsonb_set(nb, array[me], to_jsonb(n)); end if;
  end if;
  new.state := jsonb_set(new.state, '{best}', nb);
  return new;
end $$;
drop trigger if exists blast_guard on public.game_state;
create trigger blast_guard before insert or update of state on public.game_state for each row execute function public.blast_guard();
revoke all on function public.blast_guard() from public, anon, authenticated;

create or replace function public.blast_rank() returns json
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); res json;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  with x as (
    select m.user_id, m.name, m.cat, max((g.state->'best'->>m.user_id::text)::int) as best
    from game_state g
    join members m on m.couple_id = g.couple_id
    where (g.game = 'blast' or g.game like 'blast:%')
      and (g.state->'best'->>m.user_id::text) ~ '^[0-9]{1,6}$'
    group by m.user_id, m.name, m.cat
  ), r as (select *, rank() over (order by best desc) as rk from x where best > 0)
  select json_build_object(
    'top', coalesce((select json_agg(json_build_object('rk', rk, 'best', best, 'me', user_id = me,
        'name', case when user_id = me then name else left(name, 1) || '＊' end, 'cat', cat) order by rk, user_id)
      from (select * from r order by rk, user_id limit 30) t), '[]'::json),
    'total', (select count(*) from r),
    'mine', (select json_build_object('rk', rk, 'best', best) from r where user_id = me))
  into res;
  return res;
end $$;
revoke all on function public.blast_rank() from public, anon;
grant execute on function public.blast_rank() to authenticated;

select '喵喵方塊排行榜好了' as result;

-- ======================== update_117_bowl_rank.sql ========================
-- 「咪的小碗」無限模式全站排行榜（12/14 站長要的）
--   存檔在 game_state（遊戲 'bowl'）：
--     state.best[uid]＝無限模式最高連勝、state.plays[uid]＝無限模式打了幾場
--     state.go[uid]＝每開始一輪新的無限模式，前端換一個新的值（隨便的字）
--     state.t0[uid]＝這一輪開始的時間（秒），只有伺服器能寫：go 換了的時候 trigger 自己填現在的時間
--   防作弊 trigger bowl_guard：
--     只能改「自己」的最高連勝；只能在打完一場（plays 加 1）的時候變高；不能超過 999；
--     而且從這一輪開始到現在，每連勝 1 場至少要過 15 秒（一場真的打完至少要那麼久）。
--     別人的 best／t0 維持原樣。後端自己跑的（auth.uid() 是空的，例如接回帳號）不檢查。
--   bowl_rank()：前 30 名＋自己的名次（別人的名字只顯示第一個字），跟喵喵方塊排行榜一樣
--   新主機的 rpc-allowlist.json 要加 bowl_rank。可以重複執行。

create or replace function public.bowl_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare me text := auth.uid()::text; ob jsonb; nb jsonb; ot jsonb; nt jsonb;
  o int := 0; n int; op int := 0; np int := 0; t0 bigint; nowS bigint := floor(extract(epoch from now()));
begin
  if new.game <> 'bowl' or jsonb_typeof(new.state) <> 'object' then return new; end if;
  if me is null then return new; end if;
  ob := case when tg_op = 'UPDATE' and jsonb_typeof(old.state->'best') = 'object' then old.state->'best' else '{}'::jsonb end;
  ot := case when tg_op = 'UPDATE' and jsonb_typeof(old.state->'t0') = 'object' then old.state->'t0' else '{}'::jsonb end;
  nb := ob; nt := ot;   -- 從原本的開始，只有自己那一格可能變
  -- 開始新的一輪：go 換了 → 記下現在的時間
  if (new.state->'go'->>me) is not null and (tg_op = 'INSERT' or (new.state->'go'->>me) is distinct from (old.state->'go'->>me)) then
    nt := jsonb_set(nt, array[me], to_jsonb(nowS));
  end if;
  if tg_op = 'UPDATE' and (old.state->'best'->>me) ~ '^[0-9]{1,4}$' then o := (old.state->'best'->>me)::int; end if;
  if tg_op = 'UPDATE' and (old.state->'plays'->>me) ~ '^[0-9]{1,7}$' then op := (old.state->'plays'->>me)::int; end if;
  if (new.state->'plays'->>me) ~ '^[0-9]{1,7}$' then np := (new.state->'plays'->>me)::int; end if;
  if (ot->>me) ~ '^[0-9]{1,12}$' then t0 := (ot->>me)::bigint; end if;
  if (new.state->'best'->>me) ~ '^[0-9]{1,4}$' then
    n := (new.state->'best'->>me)::int;
    if n > o and n <= 999 and np = op + 1 and t0 is not null and nowS - t0 >= n * 15 then
      nb := jsonb_set(nb, array[me], to_jsonb(n));
    end if;
  end if;
  new.state := jsonb_set(jsonb_set(new.state, '{best}', nb), '{t0}', nt);
  return new;
end $$;
drop trigger if exists bowl_guard on public.game_state;
create trigger bowl_guard before insert or update of state on public.game_state for each row execute function public.bowl_guard();
revoke all on function public.bowl_guard() from public, anon, authenticated;

create or replace function public.bowl_rank() returns json
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); res json;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  with x as (
    select m.user_id, m.name, m.cat, max((g.state->'best'->>m.user_id::text)::int) as best
    from game_state g
    join members m on m.couple_id = g.couple_id
    where g.game = 'bowl'
      and (g.state->'best'->>m.user_id::text) ~ '^[0-9]{1,4}$'
    group by m.user_id, m.name, m.cat
  ), r as (select *, rank() over (order by best desc) as rk from x where best > 0)
  select json_build_object(
    'top', coalesce((select json_agg(json_build_object('rk', rk, 'best', best, 'me', user_id = me,
        'name', case when user_id = me then name else left(name, 1) || '＊' end, 'cat', cat) order by rk, user_id)
      from (select * from r order by rk, user_id limit 30) t), '[]'::json),
    'total', (select count(*) from r),
    'mine', (select json_build_object('rk', rk, 'best', best) from r where user_id = me))
  into res;
  return res;
end $$;
revoke all on function public.bowl_rank() from public, anon;
grant execute on function public.bowl_rank() to authenticated;

select '咪的小碗排行榜好了' as result;

-- 喵喵小窩 更新 118：女僕貓（md1～md5）只有站長小窩能用
--   女僕貓是站長自己設計的限定貓，先只給站長小窩（couples.is_owner = true）。
--   其他小窩換成 md1～md5 會被改回原本的貓（新加入的人改成橘貓）。
--   用 pg_get_functiondef 改正式機上的 member_cat_guard，不會蓋掉之後別的更新改過的地方；已經有 md 的就不再改。可以重複跑。
do $$
declare src text;
begin
  src := pg_get_functiondef('public.member_cat_guard()'::regprocedure);
  if position('^md[1-5]$' in src) > 0 then return; end if;
  src := regexp_replace(src, '\n\s*return new;\s*\nend', $b$
  -- 女僕貓（update_118）：只有站長小窩能用
  if new.cat ~ '^md' and (tg_op = 'INSERT' or old.cat is distinct from new.cat)
     and (new.cat !~ '^md[1-5]$'
       or not coalesce((select is_owner from couples where id = new.couple_id), false)) then
    new.cat := case when tg_op = 'UPDATE' then old.cat else 'orange' end;
  end if;
  return new;
end$b$);
  if position('^md[1-5]$' in src) = 0 then raise exception 'member_cat_guard 的內容跟預期的不一樣，沒有改'; end if;
  execute src;
end $$;

select '女僕貓好了（update_118）' as result;

-- 喵喵小窩 更新 119：家人版默契大考驗（3 個人以上的家人小窩）
--   家人 3 人以上時，默契大考驗改成「跟目前選的家人兩人一組」答題（跟其他雙人遊戲一樣換對象），
--   存檔是 game_state 'moqi:<uid前8碼>-<uid前8碼>'。兩個人選一樣，伺服器就幫全家的小魚乾 +1，
--   全家一天共用 20 條上限（跟兩人小窩一樣記在 'moqi' 存檔的 hd）。
--   配對存檔裡的 hearts 前端改不了（伺服器一律改回 0）；只能改自己的答案。可以重複跑。

-- 幫全家 +1（一天最多 20，跟原本的默契大考驗共用上限）
create or replace function public.moqi_family_award(p_cid uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare st jsonb; td text := lv_today()::text; cnt int := 0; h int := 0;
begin
  select state into st from game_state where couple_id = p_cid and game = 'moqi' for update;
  if st is not null then
    if (st->'hd'->>'d') = td and jsonb_typeof(st->'hd'->'n') = 'number' then cnt := (st->'hd'->>'n')::int; end if;
    if jsonb_typeof(st->'hearts') = 'number' then h := floor((st->>'hearts')::numeric)::int; end if;
  end if;
  if cnt >= 20 then return false; end if;
  perform set_config('meow.lvbonus', '1', true);   -- 跳過 moqi_guard（這是伺服器自己加的）
  if st is null then
    insert into game_state (couple_id, game, state) values (p_cid, 'moqi',
      jsonb_build_object('hearts', 1, 'round', 0, 'ans', '{}'::jsonb, 'hd', jsonb_build_object('d', td, 'n', 1)))
    on conflict (couple_id, game) do nothing;
  else
    update game_state set state = jsonb_set(jsonb_set(state, '{hearts}', to_jsonb(h + 1)), '{hd}', jsonb_build_object('d', td, 'n', cnt + 1)),
      version = version + 1, updated_at = now()
    where couple_id = p_cid and game = 'moqi';
  end if;
  perform set_config('meow.lvbonus', '', true);
  return true;
end $$;
revoke all on function public.moqi_family_award(uuid) from public, anon, authenticated;

-- 配對存檔的檢查
create or replace function public.moqi_pair_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); sfx text; pa text; pb text; ua uuid; ub uuid; ors int; nrs int; u text; a jsonb; b jsonb;
begin
  if new.game not like 'moqi:%' or jsonb_typeof(new.state) <> 'object' then return new; end if;
  if me is null then return new; end if;
  sfx := substr(new.game, 6); pa := split_part(sfx, '-', 1); pb := split_part(sfx, '-', 2);
  if length(pa) <> 8 or length(pb) <> 8 or pa >= pb then raise exception 'bad_pair'; end if;
  select user_id into ua from members where couple_id = new.couple_id and left(user_id::text, 8) = pa limit 1;
  select user_id into ub from members where couple_id = new.couple_id and left(user_id::text, 8) = pb limit 1;
  if ua is null or ub is null or me not in (ua, ub) then raise exception 'not_yours'; end if;
  -- 小魚乾不存在配對存檔裡
  new.state := jsonb_set(new.state, '{hearts}', '0'::jsonb);
  ors := case when tg_op = 'UPDATE' and jsonb_typeof(old.state->'round') = 'number' then (old.state->>'round')::int else 0 end;
  nrs := case when jsonb_typeof(new.state->'round') = 'number' then (new.state->>'round')::int else 0 end;
  if tg_op = 'UPDATE' and nrs = ors then
    -- 同一題：只能改自己的答案
    for u in select x from jsonb_object_keys(case when jsonb_typeof(new.state->'ans') = 'object' then new.state->'ans' else '{}' end) x loop
      if u <> me::text and (new.state->'ans'->u) is distinct from (old.state->'ans'->u) then raise exception 'not_yours'; end if;
    end loop;
  end if;
  -- 換下一題：上一題兩個人都答了、而且一樣 → 全家 +1
  if tg_op = 'UPDATE' and nrs = ors + 1 then
    a := old.state->'ans'->(ua::text); b := old.state->'ans'->(ub::text);
    if a is not null and b is not null and (a->>'r') = ors::text and (b->>'r') = ors::text and (a->>'c') is not distinct from (b->>'c') then
      perform moqi_family_award(new.couple_id);
    end if;
  end if;
  return new;
end $$;
drop trigger if exists moqi_pair_guard on public.game_state;
create trigger moqi_pair_guard before insert or update of state on public.game_state for each row execute function public.moqi_pair_guard();
revoke all on function public.moqi_pair_guard() from public, anon, authenticated;

select '家人版默契大考驗好了（update_119）' as result;

-- 喵喵小窩 更新 120：家人總排行換新賽季（第二季，從 2026/12/14 這週一開始累積）
--   以前 3 人以上的家人小窩沒有默契大考驗（一天最多 8 條，2 人的家 25 條），總排行落後很多。
--   update_119 開放家人版默契大考驗後，家人模式的「總排行」改成只算 12/14 起拿到的小魚乾（lv_season）。
--   大家原本的小魚乾、等級、稱號都不變（稱號照舊用全部的小魚乾），只有家人模式的總排行換季。
--   其他模式（情侶、閨蜜、兄弟、單人）的總排行照舊。可以重複跑。

create table if not exists public.lv_season (couple_id uuid primary key, n int not null default 0);
alter table public.lv_season enable row level security;

-- 第一次跑：用這週（12/14 起）已經拿到的小魚乾當起點
do $$ begin
  if not exists (select 1 from app_settings where key = 'lv_season_seeded') then
    insert into lv_season (couple_id, n) select couple_id, n from lv_week where wk = date '2026-12-14'
      on conflict (couple_id) do update set n = excluded.n;
    insert into app_settings (key, value) values ('lv_season_seeded', 1);
  end if;
end $$;

-- 每次拿到小魚乾：本週排行＋賽季一起加
create or replace function public.lv_week_track() returns trigger
language plpgsql security definer set search_path = public as $$
declare oh numeric := 0; nh numeric := 0; d int;
begin
  if new.game <> 'moqi' then return new; end if;
  if auth.uid() is null then return new; end if;
  if tg_op = 'UPDATE' and jsonb_typeof(old.state->'hearts') = 'number' then oh := (old.state->>'hearts')::numeric; end if;
  if jsonb_typeof(new.state->'hearts') = 'number' then nh := (new.state->>'hearts')::numeric; end if;
  d := least(floor(nh - oh), 1000)::int;
  if d > 0 then
    insert into lv_week (couple_id, wk, n) values (new.couple_id, lv_wk(), d)
      on conflict (couple_id, wk) do update set n = lv_week.n + excluded.n;
    insert into lv_season (couple_id, n) values (new.couple_id, d)
      on conflict (couple_id) do update set n = lv_season.n + excluded.n;
    if random() < 0.01 then delete from lv_week where wk < lv_wk() - 35; end if;
  end if;
  return new;
end $$;
revoke all on function public.lv_week_track() from public, anon, authenticated;

-- 總排行：家人模式用賽季（h＝12/14 起拿到的，tot＝全部的小魚乾給稱號用，season＝'2026-12-14'）
create or replace function public.lv_rank() returns json
language plpgsql security definer set search_path = public as $$
declare cid uuid := my_couple(); md text; res json; fam boolean;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if cid is null then raise exception 'not_member'; end if;
  md := coalesce((select state->>'mode' from game_state where couple_id = cid and game = 'room'), 'couple');
  fam := md = 'family';
  with x as (
    select g.couple_id,
      case when jsonb_typeof(g.state->'hearts') = 'number' then least(floor((g.state->>'hearts')::numeric), 99999999)::int else 0 end as tot
    from game_state g join couples c on c.id = g.couple_id and not (nest_vip(c.id) and not c.rank_ok)
    where g.game = 'moqi'
      and coalesce((select r.state->>'mode' from game_state r where r.couple_id = g.couple_id and r.game = 'room'), 'couple') = md
      and (select count(*) from members m where m.couple_id = g.couple_id) between case when md = 'solo' then 1 else 2 end and case when md = 'family' then 6 when md = 'solo' then 1 else 2 end
  ), y as (
    select couple_id, tot, case when fam then coalesce((select s.n from lv_season s where s.couple_id = x.couple_id), 0) else tot end as h from x
  ), r as (select couple_id, h, tot, rank() over (order by h desc) as rk from y where h > 0)
  select json_build_object('mode', md, 'total', (select count(*) from r), 'season', case when fam then '2026-12-14' end,
    'owner', nest_vip(cid) and not coalesce((select rank_ok from couples where id = cid), false), 'vip', coalesce((select vip and not is_owner from couples where id = cid), false),
    'top', coalesce((select json_agg(json_build_object('rk', t.rk, 'h', t.h, 'tot', t.tot, 'me', t.couple_id = cid,
        'wing', (select case when w.state->>'wing' = 'devil' then 'devil' else 'angel' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'wc', (select case when w.state->>'wc' in ('gold','pink','galaxy','mint','rainbow') then w.state->>'wc' else 'gold' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'dc', (select case when w.state->>'dc' in ('red','purple','blue','gold','pink','green') then w.state->>'dc' else 'red' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'who', (select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat) order by m.created_at) from members m where m.couple_id = t.couple_id))
        order by t.rk, t.couple_id) from (select * from r order by rk, couple_id limit 30) t), '[]'::json),
    'mine', (select json_build_object('rk', rk, 'h', h, 'tot', tot) from r where couple_id = cid))
  into res;
  return res;
end $$;
revoke all on function public.lv_rank() from public, anon;
grant execute on function public.lv_rank() to authenticated;

select '家人總排行第二季好了（update_120）' as result;

-- 喵喵小窩 更新 121：站長送女僕貓給家人小窩（12/15）
--   家人 3 人以上的家以前沒有默契大考驗、小魚乾少拿很多，站長送女僕貓（md1～md5）當心意。
--   對象：跑這份 SQL 當下，家人模式而且有 3 個人以上的小窩（只送這一次；之後才變 3 人的不會自動拿到）。
--   拿到的小窩每個人都能換女僕貓（之後加入這個小窩的家人也可以）。
--   maid_nest：拿到女僕貓的小窩；maid_me()：我的小窩能不能用女僕貓（前端「我的貓」用，新主機 allowlist 要加）。
--   member_cat_guard（update_118）改成：站長小窩或 maid_nest 裡的小窩才能用 md。可以重複跑。

create table if not exists public.maid_nest (couple_id uuid primary key, at timestamptz not null default now(), why text);
alter table public.maid_nest enable row level security;

do $$ begin
  if not exists (select 1 from app_settings where key = 'maid_gift_1215') then
    insert into maid_nest (couple_id, why)
      select c.id, 'family1215' from couples c
      where coalesce((select r.state->>'mode' from game_state r where r.couple_id = c.id and r.game = 'room'), 'couple') = 'family'
        and (select count(*) from members m where m.couple_id = c.id) >= 3
    on conflict (couple_id) do nothing;
    insert into app_settings (key, value) values ('maid_gift_1215', (select count(*) from maid_nest where why = 'family1215'));
  end if;
end $$;

-- guard：站長小窩或 maid_nest
do $$
declare src text;
begin
  src := pg_get_functiondef('public.member_cat_guard()'::regprocedure);
  if position('maid_nest' in src) > 0 then return; end if;
  if position('or not coalesce((select is_owner from couples where id = new.couple_id), false))' in src) = 0 then
    raise exception 'member_cat_guard 裡找不到 update_118 的女僕貓檢查，請先跑 update_118';
  end if;
  src := replace(src, 'or not coalesce((select is_owner from couples where id = new.couple_id), false))',
    'or not (coalesce((select is_owner from couples where id = new.couple_id), false) or exists (select 1 from maid_nest where couple_id = new.couple_id)))');
  execute src;
end $$;

create or replace function public.maid_me() returns json
language plpgsql security definer set search_path = public as $$
declare cid uuid := my_couple();
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  return json_build_object('ok', cid is not null and (coalesce((select is_owner from couples where id = cid), false) or exists (select 1 from maid_nest where couple_id = cid)),
    'gift', cid is not null and exists (select 1 from maid_nest where couple_id = cid));
end $$;
revoke all on function public.maid_me() from public, anon;
grant execute on function public.maid_me() to authenticated;

select '女僕貓送給 ' || (select value from app_settings where key = 'maid_gift_1215') || ' 個家人小窩（update_121）' as result;

-- ======================== update_122_mpet_match.sql ========================
-- 「喵喵電子寵物」跨小窩配對生小貓（12/20 站長要的新遊戲）
--   寵物本身存在 game_state（遊戲 'mpet:uid前8碼'，每個人一份），伺服器只負責「配對」：
--   mpet_board：登記在配對廣場的寵物（每人最多一筆，只存寵物名字、花色、第幾代，不存主人資料）
--   mpet_props：配對邀請（a＝邀請的人、b＝被邀請的人），答應後兩邊各領一顆蛋（蛋的花色由伺服器抽）
--   API（都要登入、而且是小窩成員）：
--     mpet_post(p_name, p_color, p_gen)  登記／更新自己的寵物 → {ok}／{error}
--     mpet_unpost()                       取消登記 → {ok}
--     mpet_list()                         配對廣場（7 天內登記的，最多 60 筆，不含自己）→ [{id, name, color, gen, at}]
--     mpet_propose(p_id)                  對配對廣場的某一筆送邀請 → {ok}／{error}
--     mpet_inbox()                        {mine:登記中的自己, ins:[收到的], outs:[送出的], eggs:[可以領的蛋]}
--     mpet_answer(p_id, p_ok)             答應／拒絕收到的邀請 → {ok, egg}／{error}
--     mpet_cancel(p_id)                   收回自己送出的邀請 → {ok}
--     mpet_claim(p_id)                    領蛋 → {ok, egg, partner}／{error}
--   錯誤 reason：not_member、bad_name、bad_color、not_found、self、dup、too_many（一天最多送 10 個）、not_listed、done
--   新主機的 rpc-allowlist.json 要加這 8 個。可以重複執行。

create table if not exists public.mpet_board (
  id bigserial primary key,
  uid uuid not null unique,
  couple_id uuid not null,
  name text not null,
  color text not null,
  gen int not null default 1,
  at timestamptz not null default now()
);
alter table public.mpet_board enable row level security;

create table if not exists public.mpet_props (
  id bigserial primary key,
  a uuid not null,
  b uuid not null,
  a_pet jsonb not null,
  b_pet jsonb not null,
  st text not null default 'wait',      -- wait／ok／no／gone
  egg text,
  a_got boolean not null default false,
  b_got boolean not null default false,
  at timestamptz not null default now(),
  done_at timestamptz
);
create index if not exists mpet_props_a on public.mpet_props (a, at desc);
create index if not exists mpet_props_b on public.mpet_props (b, at desc);
alter table public.mpet_props enable row level security;

create or replace function public.mpet_color_ok(c text) returns boolean
language sql immutable as $$ select c in ('orange','white','calico','black','gray') $$;

create or replace function public.mpet_pet(p public.mpet_board) returns jsonb
language sql immutable as $$ select jsonb_build_object('name', p.name, 'color', p.color, 'gen', p.gen) $$;

create or replace function public.mpet_post(p_name text, p_color text, p_gen int) returns json
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); cid uuid; n text := btrim(coalesce(p_name, ''));
begin
  if me is null then raise exception 'not_signed_in'; end if;
  select couple_id into cid from members where user_id = me;
  if cid is null then return json_build_object('error', 'not_member'); end if;
  if char_length(n) < 1 or char_length(n) > 8 or n ~ '[<>&"]' then return json_build_object('error', 'bad_name'); end if;
  if not mpet_color_ok(p_color) then return json_build_object('error', 'bad_color'); end if;
  insert into mpet_board (uid, couple_id, name, color, gen, at)
  values (me, cid, n, p_color, greatest(1, least(coalesce(p_gen, 1), 999)), now())
  on conflict (uid) do update set couple_id = excluded.couple_id, name = excluded.name, color = excluded.color, gen = excluded.gen, at = now();
  return json_build_object('ok', true);
end $$;

create or replace function public.mpet_unpost() returns json
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  delete from mpet_board where uid = auth.uid();
  update mpet_props set st = 'gone', done_at = now() where a = auth.uid() and st = 'wait';
  return json_build_object('ok', true);
end $$;

create or replace function public.mpet_list() returns json
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_signed_in'; end if;
  return coalesce((select json_agg(json_build_object('id', t.id, 'name', t.name, 'color', t.color, 'gen', t.gen, 'at', t.at) order by t.at desc)
    from (select b.* from mpet_board b
          where b.uid <> me and b.at > now() - interval '7 days'
            and exists (select 1 from members m where m.user_id = b.uid)
          order by b.at desc limit 60) t), '[]'::json);
end $$;

create or replace function public.mpet_propose(p_id bigint) returns json
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); mine mpet_board; t mpet_board;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  select * into mine from mpet_board where uid = me;
  if mine.id is null then return json_build_object('error', 'not_listed'); end if;
  select * into t from mpet_board where id = p_id and at > now() - interval '7 days';
  if t.id is null then return json_build_object('error', 'not_found'); end if;
  if t.uid = me then return json_build_object('error', 'self'); end if;
  if exists (select 1 from mpet_props where st = 'wait' and ((a = me and b = t.uid) or (a = t.uid and b = me))) then
    return json_build_object('error', 'dup'); end if;
  if (select count(*) from mpet_props where a = me and at > now() - interval '1 day') >= 10 then
    return json_build_object('error', 'too_many'); end if;
  insert into mpet_props (a, b, a_pet, b_pet) values (me, t.uid, mpet_pet(mine), mpet_pet(t));
  return json_build_object('ok', true);
end $$;

create or replace function public.mpet_inbox() returns json
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_signed_in'; end if;
  return json_build_object(
    'mine', (select json_build_object('id', id, 'name', name, 'color', color, 'gen', gen, 'at', at) from mpet_board where uid = me),
    'ins', coalesce((select json_agg(json_build_object('id', id, 'pet', a_pet, 'at', at) order by at desc)
      from mpet_props where b = me and st = 'wait' and at > now() - interval '7 days'), '[]'::json),
    'outs', coalesce((select json_agg(json_build_object('id', id, 'pet', b_pet, 'st', st, 'at', at) order by at desc)
      from (select * from mpet_props where a = me and at > now() - interval '7 days' and st in ('wait', 'no') order by at desc limit 20) x), '[]'::json),
    'eggs', coalesce((select json_agg(json_build_object('id', id, 'egg', egg,
        'partner', case when a = me then b_pet else a_pet end, 'gen', greatest((a_pet->>'gen')::int, (b_pet->>'gen')::int) + 1) order by done_at)
      from mpet_props where st = 'ok' and ((a = me and not a_got) or (b = me and not b_got)) and done_at > now() - interval '30 days'), '[]'::json));
end $$;

create or replace function public.mpet_answer(p_id bigint, p_ok boolean) returns json
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); p mpet_props; e text;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  select * into p from mpet_props where id = p_id and b = me for update;
  if p.id is null then return json_build_object('error', 'not_found'); end if;
  if p.st <> 'wait' then return json_build_object('error', 'done'); end if;
  if not coalesce(p_ok, false) then
    update mpet_props set st = 'no', done_at = now() where id = p.id;
    return json_build_object('ok', true);
  end if;
  -- 蛋的花色：爸爸或媽媽的花色（各一半），1/6 機會是別的花色
  e := case when random() < 1.0/6 then (array['orange','white','calico','black','gray'])[1 + floor(random() * 5)::int]
            when random() < .5 then p.a_pet->>'color' else p.b_pet->>'color' end;
  if not mpet_color_ok(e) then e := 'orange'; end if;
  update mpet_props set st = 'ok', egg = e, done_at = now() where id = p.id;
  -- 兩隻都有對象了：從配對廣場拿掉，其他還在等的邀請作廢
  delete from mpet_board where uid in (p.a, p.b);
  update mpet_props set st = 'gone', done_at = now() where st = 'wait' and id <> p.id and (a in (p.a, p.b) or b in (p.a, p.b));
  return json_build_object('ok', true, 'egg', e);
end $$;

create or replace function public.mpet_cancel(p_id bigint) returns json
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  update mpet_props set st = 'gone', done_at = now() where id = p_id and a = auth.uid() and st = 'wait';
  return json_build_object('ok', true);
end $$;

create or replace function public.mpet_claim(p_id bigint) returns json
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); p mpet_props;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  select * into p from mpet_props where id = p_id and st = 'ok' and (a = me or b = me) for update;
  if p.id is null then return json_build_object('error', 'not_found'); end if;
  if (p.a = me and p.a_got) or (p.b = me and p.b_got) then return json_build_object('error', 'done'); end if;
  if p.a = me then update mpet_props set a_got = true where id = p.id; else update mpet_props set b_got = true where id = p.id; end if;
  return json_build_object('ok', true, 'egg', p.egg,
    'partner', case when p.a = me then p.b_pet else p.a_pet end,
    'gen', greatest((p.a_pet->>'gen')::int, (p.b_pet->>'gen')::int) + 1);
end $$;

do $$ declare f text; begin
  foreach f in array array['mpet_post(text,text,int)','mpet_unpost()','mpet_list()','mpet_propose(bigint)','mpet_inbox()','mpet_answer(bigint,boolean)','mpet_cancel(bigint)','mpet_claim(bigint)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  revoke all on function public.mpet_color_ok(text) from public, anon, authenticated;
  revoke all on function public.mpet_pet(public.mpet_board) from public, anon, authenticated;
end $$;

select '電子寵物配對好了' as result;
