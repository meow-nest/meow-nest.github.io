-- 把最近 30 小時內「被登出、用同暱稱重新加入」的人，舊帳號的東西接回新帳號（會改資料）
-- 先跑 update_93_user_merge.sql 裝好工具。可以重複跑，接過的不會再接一次。
-- 只接「重新加入前一天內還有在用」的舊帳號；同一個人有好幾個舊帳號時，接最近在用的那個
with c as (
  select * from public.user_merge_candidates(30) where old_last > new_joined - interval '1 day'
), pick as (
  select distinct on (new_uid) * from c order by new_uid, old_last desc
)
select left(new_uid::text, 8) as new_acct, left(old_uid::text, 8) as old_acct, public.user_merge(old_uid, new_uid) as result
from pick;
