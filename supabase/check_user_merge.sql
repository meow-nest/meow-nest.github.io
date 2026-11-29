-- 唯讀檢查：最近 30 小時內重新加入小窩、而且同小窩有「同暱稱的舊帳號」發過訊息的人（不改任何資料、不顯示名字）
-- olds_for_this = 1 的會被 run_user_merge.sql 自動接回；大於 1 的要另外確認
select left(couple_id::text, 8) as nest, left(new_uid::text, 8) as new_acct, left(old_uid::text, 8) as old_acct,
       new_joined, old_msgs, old_last, olds_for_this
from public.user_merge_candidates(30);
