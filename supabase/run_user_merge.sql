-- 把最近 30 小時內「被登出、用同暱稱重新加入」的人，舊帳號的東西接回新帳號（會改資料）
-- 先跑 update_93_user_merge.sql 裝好工具。可以重複跑，接過的不會再接一次。
select public.user_merge_recent(30);
