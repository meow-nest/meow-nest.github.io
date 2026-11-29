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
