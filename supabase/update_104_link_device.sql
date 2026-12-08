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
