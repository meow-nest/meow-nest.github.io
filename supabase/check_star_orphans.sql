-- 唯讀檢查：星星罐裡「摺的人已經不是這個小窩成員」的星星（被登出換新帳號後看不到的）
-- can_fix = 這個舊帳號在聊天室用的暱稱，現在小窩裡剛好有一位同名的成員 → star_fix_orphans() 可以接回
with o as (
  select s.couple_id, s.from_uid, count(*) as stars, max(to_timestamp(s.at / 1000.0)) as last_star
  from public.star_jar s
  where not exists (select 1 from public.members m where m.user_id = s.from_uid and m.couple_id = s.couple_id)
  group by 1, 2
), nm as (
  select o.*, (select ms.name from public.messages ms where ms.couple_id = o.couple_id and ms.sender = o.from_uid order by ms.created_at desc limit 1) as nm
  from o
)
select left(nm.couple_id::text, 8) as nest, left(nm.from_uid::text, 8) as old_acct, nm.stars, nm.last_star,
       (select count(*) from public.members m where m.couple_id = nm.couple_id and m.name = nm.nm) = 1 as can_fix
from nm order by nm.last_star desc limit 100;
