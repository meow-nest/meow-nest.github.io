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
