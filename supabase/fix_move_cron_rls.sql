-- 修 Supabase 寄來的安全警告「Table publicly accessible（rls_disabled_in_public）」
-- 原因：搬家時 move_freeze.sql 建的 move_cron_state（只記排程編號和開關，沒有使用者資料）沒有開 RLS，
--       Supabase 預設讓 anon／authenticated 能讀寫 public 裡的新表格。
-- 只在舊的 Supabase 專案跑（新主機沒有這張表）。開 RLS、不給任何 policy＝只有站長在 SQL 頁面能動，
-- 之後要回到 Supabase 時跑 move_unfreeze.sql 照樣能讀（SQL 頁面是最高權限）。可以重複跑。
alter table if exists public.move_cron_state enable row level security;
do $$ begin
  if to_regclass('public.move_cron_state') is not null then
    revoke all on public.move_cron_state from anon, authenticated;
  end if;
end $$;

-- 結果：列出 public 裡還沒開 RLS 的表格（應該是空的）
select tablename as 還沒開RLS的表格 from pg_tables
where schemaname = 'public' and not rowsecurity;
