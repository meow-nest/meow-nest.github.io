-- 搬家失敗、要回到 Supabase 時才跑（不在 all.sql）：把 move_freeze.sql 做的事全部還原。
--  1. 拿掉寫入檢查  2. 排程照原本的開回去  3. 關掉搬家公告
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('drop trigger if exists zz_move_lock on public.%I', t.tablename);
  end loop;
end $$;

select cron.alter_job(s.jobid, active := s.active)
  from public.move_cron_state s join cron.job j on j.jobid = s.jobid;
drop table if exists public.move_cron_state;

update public.site_notice set is_on = false, updated_at = now() where id = 1;

select '還原完成' as 結果,
       (select count(*) from pg_trigger where tgname = 'zz_move_lock') as 還在擋的表格,
       (select count(*) from cron.job where active) as 在跑的排程;
