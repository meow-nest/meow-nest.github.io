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
