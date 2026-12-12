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
