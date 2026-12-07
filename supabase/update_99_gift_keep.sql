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
