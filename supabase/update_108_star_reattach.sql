-- 喵喵小窩 更新 108（12/10）：星星罐的星星接回來
--   問題：星星罐 star_jar 用「摺的人的帳號（from_uid）」記。有人被登出、用同暱稱重新加入小窩時會變成新帳號，
--         舊帳號摺的星星還在資料庫，但畫面用新帳號去找 → 對方看到「星星都不見了」（其實沒有刪）。
--         update_93 的 user_merge 也沒有搬 star_jar。
--   這次：
--     1. members 刪除前記下「這個小窩、這個暱稱、舊帳號」（star_gone，留 60 天）
--     2. 用同暱稱重新加入同一個小窩時，自動把舊帳號的星星搬到新帳號（star_member_back）
--     3. star_fix_orphans()：一次修好「以前就已經掉了」的星星（用 messages 的暱稱對回現在的成員）。
--        沒開權限，在新主機的資料庫跑：select public.star_fix_orphans();
--   可以重複執行

create table if not exists public.star_gone (couple_id uuid not null, name text not null, uid uuid not null, at timestamptz not null default now());
alter table public.star_gone enable row level security;
revoke all on public.star_gone from public, anon, authenticated;
create index if not exists star_gone_cn on public.star_gone (couple_id, name);

-- 把 p_old 摺的星星搬給 p_new（同一個小窩）；同一毫秒撞到的跳過
create or replace function public.star_move(p_cid uuid, p_old uuid, p_new uuid) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if p_old is null or p_new is null or p_old = p_new then return 0; end if;
  update star_jar s set from_uid = p_new
   where s.couple_id = p_cid and s.from_uid = p_old
     and not exists (select 1 from star_jar x where x.couple_id = p_cid and x.from_uid = p_new and x.at = s.at);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.star_move(uuid, uuid, uuid) from public, anon, authenticated;

create or replace function public.star_member_gone() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from star_jar where couple_id = old.couple_id and from_uid = old.user_id limit 1) then
    insert into star_gone(couple_id, name, uid) values (old.couple_id, old.name, old.user_id);
  end if;
  delete from star_gone where at < now() - interval '60 days';
  return old;
end $$;
drop trigger if exists star_member_gone on public.members;
create trigger star_member_gone before delete on public.members for each row execute function public.star_member_gone();

create or replace function public.star_member_back() returns trigger
language plpgsql security definer set search_path = public as $$
declare g record;
begin
  for g in select * from star_gone where couple_id = new.couple_id and name = new.name and uid <> new.user_id order by at loop
    -- 舊帳號又回到這個小窩（還是成員）就不搬
    if not exists (select 1 from members where user_id = g.uid and couple_id = new.couple_id) then
      perform star_move(new.couple_id, g.uid, new.user_id);
    end if;
  end loop;
  delete from star_gone where couple_id = new.couple_id and name = new.name;
  return new;
end $$;
drop trigger if exists star_member_back on public.members;
create trigger star_member_back after insert or update of couple_id on public.members for each row execute function public.star_member_back();

-- 以前就掉了的：星星的 from_uid 已經不是這個小窩的成員 → 用那個帳號在聊天室最後用的暱稱，
-- 找現在同小窩、同暱稱的成員（只有剛好一位時才搬，不會猜）
create or replace function public.star_fix_orphans() returns json
language plpgsql security definer set search_path = public as $$
declare r record; n int; tot int := 0; cnt int := 0;
begin
  for r in
    with o as (
      select distinct s.couple_id, s.from_uid from star_jar s
      where not exists (select 1 from members m where m.user_id = s.from_uid and m.couple_id = s.couple_id)
    ), nm as (
      select o.couple_id, o.from_uid,
        (select ms.name from messages ms where ms.couple_id = o.couple_id and ms.sender = o.from_uid order by ms.created_at desc limit 1) as name
      from o
    )
    select nm.couple_id, nm.from_uid, (array_agg(m.user_id))[1] as to_uid
    from nm join members m on m.couple_id = nm.couple_id and m.name = nm.name
    where nm.name is not null
    group by nm.couple_id, nm.from_uid
    having count(*) = 1
  loop
    n := star_move(r.couple_id, r.from_uid, r.to_uid);
    if n > 0 then tot := tot + n; cnt := cnt + 1; end if;
  end loop;
  return json_build_object('people', cnt, 'stars', tot);
end $$;
revoke all on function public.star_fix_orphans() from public, anon, authenticated;
