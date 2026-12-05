-- 唯讀檢查（搬家用）：照片 bucket 的設定和 storage 的權限規則
-- 這些是在 Dashboard 設定的，不在 all.sql 裡；跑完把結果存下來給搬家的 Claude
select 'bucket' as 種類, id as 名稱,
       format('public=%s, 大小上限=%s, 允許類型=%s', public, file_size_limit, allowed_mime_types) as 內容
from storage.buckets
union all
select 'policy', policyname,
       format('表=%s, 動作=%s, 角色=%s, USING=%s, CHECK=%s', tablename, cmd, roles, qual, with_check)
from pg_policies where schemaname = 'storage'
order by 1, 2;
