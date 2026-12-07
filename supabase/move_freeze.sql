-- 搬家當天在 Supabase 跑（不在 all.sql）：把舊家「凍結」，讓資料停在這一刻再搬走。
--  1. 跑馬燈公告：還開著舊版 App 的人會看到「搬新家了，請關掉 App 再打開」
--  2. 使用者不能再寫入（傳訊息、存檔、下單…都會失敗，錯誤訊息就是請他重開 App），讀還可以
--  3. 暫停所有排程（定時訊息、提醒、清理…），不然新舊兩邊都會發，大家收到兩次通知
-- 全部都能用 move_unfreeze.sql 還原（搬家失敗、要回到 Supabase 時）。可以重複執行。

-- 1. 公告
update public.site_notice
   set is_on = true, lite = false, updated_at = now(),
       txt = '喵喵小窩搬新家了！請把 App 完全關掉再打開（網頁版請重新整理），就會連到新家，資料都還在 🐾'
 where id = 1;

-- 2. 擋住使用者的寫入：每張表加一個「寫入前」檢查。
--    只擋使用者（有登入的請求，auth.uid() 不是空的）；站長在 SQL 頁面、匯出資料都不受影響。
create or replace function public.move_lock() returns trigger
language plpgsql as $$
begin
  if auth.uid() is not null then
    raise exception '小窩搬家了，請把 App 完全關掉再打開（網頁版請重新整理）' using errcode = 'P0001';
  end if;
  return null;
end $$;

do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('drop trigger if exists zz_move_lock on public.%I', t.tablename);
    execute format('create trigger zz_move_lock before insert or update or delete on public.%I for each statement execute function public.move_lock()', t.tablename);
  end loop;
end $$;

-- 3. 暫停排程（先記住原本哪些是開著的，還原時只打開那些）
create table if not exists public.move_cron_state (jobid bigint primary key, active boolean not null);
insert into public.move_cron_state (jobid, active)
  select jobid, active from cron.job
  on conflict (jobid) do nothing;
select cron.alter_job(jobid, active := false) from cron.job where active;

-- 結果：應該看到「凍結完成」、擋住的表格數、還在跑的排程 0 個
select '凍結完成' as 結果,
       (select count(*) from pg_trigger where tgname = 'zz_move_lock') as 擋住寫入的表格,
       (select count(*) from cron.job where active) as 還在跑的排程,
       (select txt from public.site_notice where id = 1) as 公告;
