-- 喵喵小窩 更新 121：站長送女僕貓給家人小窩（12/15）
--   家人 3 人以上的家以前沒有默契大考驗、小魚乾少拿很多，站長送女僕貓（md1～md5）當心意。
--   對象：跑這份 SQL 當下，家人模式而且有 3 個人以上的小窩（只送這一次；之後才變 3 人的不會自動拿到）。
--   拿到的小窩每個人都能換女僕貓（之後加入這個小窩的家人也可以）。
--   maid_nest：拿到女僕貓的小窩；maid_me()：我的小窩能不能用女僕貓（前端「我的貓」用，新主機 allowlist 要加）。
--   member_cat_guard（update_118）改成：站長小窩或 maid_nest 裡的小窩才能用 md。可以重複跑。

create table if not exists public.maid_nest (couple_id uuid primary key, at timestamptz not null default now(), why text);
alter table public.maid_nest enable row level security;

do $$ begin
  if not exists (select 1 from app_settings where key = 'maid_gift_1215') then
    insert into maid_nest (couple_id, why)
      select c.id, 'family1215' from couples c
      where coalesce((select r.state->>'mode' from game_state r where r.couple_id = c.id and r.game = 'room'), 'couple') = 'family'
        and (select count(*) from members m where m.couple_id = c.id) >= 3
    on conflict (couple_id) do nothing;
    insert into app_settings (key, value) values ('maid_gift_1215', (select count(*) from maid_nest where why = 'family1215'));
  end if;
end $$;

-- guard：站長小窩或 maid_nest
do $$
declare src text;
begin
  src := pg_get_functiondef('public.member_cat_guard()'::regprocedure);
  if position('maid_nest' in src) > 0 then return; end if;
  if position('or not coalesce((select is_owner from couples where id = new.couple_id), false))' in src) = 0 then
    raise exception 'member_cat_guard 裡找不到 update_118 的女僕貓檢查，請先跑 update_118';
  end if;
  src := replace(src, 'or not coalesce((select is_owner from couples where id = new.couple_id), false))',
    'or not (coalesce((select is_owner from couples where id = new.couple_id), false) or exists (select 1 from maid_nest where couple_id = new.couple_id)))');
  execute src;
end $$;

create or replace function public.maid_me() returns json
language plpgsql security definer set search_path = public as $$
declare cid uuid := my_couple();
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  return json_build_object('ok', cid is not null and (coalesce((select is_owner from couples where id = cid), false) or exists (select 1 from maid_nest where couple_id = cid)),
    'gift', cid is not null and exists (select 1 from maid_nest where couple_id = cid));
end $$;
revoke all on function public.maid_me() from public, anon;
grant execute on function public.maid_me() to authenticated;

select '女僕貓送給 ' || (select value from app_settings where key = 'maid_gift_1215') || ' 個家人小窩（update_121）' as result;
