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
