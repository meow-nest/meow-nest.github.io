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
