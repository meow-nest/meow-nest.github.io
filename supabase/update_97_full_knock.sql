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
