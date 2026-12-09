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
