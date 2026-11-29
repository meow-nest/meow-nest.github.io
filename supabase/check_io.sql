-- 唯讀檢查：資料庫讀寫硬碟（Disk IO）最多的是哪些查詢、哪些表格
-- 只看統計數字，不會改任何資料，也不含使用者名字
with q as (
  select s.calls, s.total_exec_time, s.shared_blks_read, s.shared_blks_written, s.shared_blks_dirtied, s.temp_blks_written,
         regexp_replace(left(s.query, 160), '\s+', ' ', 'g') as qt
  from extensions.pg_stat_statements s
  where s.dbid = (select oid from pg_database where datname = current_database())
), topio as (
  select '1 硬碟讀寫最多的查詢' as k, row_number() over (order by (shared_blks_read + shared_blks_written + shared_blks_dirtied + temp_blks_written) desc) as n, qt as name, calls,
         round(total_exec_time)::bigint as total_ms,
         (shared_blks_read + shared_blks_written + shared_blks_dirtied + temp_blks_written) as io_blocks
  from q order by io_blocks desc limit 15
), toptime as (
  select '2 花最多時間的查詢' as k, row_number() over (order by total_exec_time desc), qt, calls, round(total_exec_time)::bigint,
         (shared_blks_read + shared_blks_written + shared_blks_dirtied + temp_blks_written)
  from q order by total_exec_time desc limit 10
), topcalls as (
  select '3 被呼叫最多次的查詢' as k, row_number() over (order by calls desc), qt, calls, round(total_exec_time)::bigint,
         (shared_blks_read + shared_blks_written + shared_blks_dirtied + temp_blks_written)
  from q order by calls desc limit 10
), tbl as (
  select '4 表格（大小／整表掃描／改寫次數／死資料）' as k, row_number() over (order by pg_total_relation_size(t.relid) desc),
         t.schemaname || '.' || t.relname || '  ' || pg_size_pretty(pg_total_relation_size(t.relid))
           || '  整表掃描 ' || coalesce(t.seq_scan, 0) || ' 次・每次 ' || coalesce(t.seq_tup_read / nullif(t.seq_scan, 0), 0) || ' 列'
           || '  死資料 ' || t.n_dead_tup as name,
         (t.n_tup_ins + t.n_tup_upd + t.n_tup_del) as calls,
         pg_total_relation_size(t.relid) / 1024 as total_ms,
         t.seq_tup_read as io_blocks
  from pg_stat_all_tables t
  where t.schemaname in ('public', 'cron', 'realtime', 'net', 'auth', 'storage')
  order by pg_total_relation_size(t.relid) desc limit 20
), since as (
  select '0 統計從這時候開始算' as k, 1::bigint as n, coalesce((select stats_reset::text from extensions.pg_stat_statements_info), '不知道') as name,
         0::bigint as calls, 0::bigint as total_ms, 0::bigint as io_blocks
)
select k as 分類, n as 名次, name as 內容, calls as "次數(表格=改寫數)", total_ms as "總毫秒(表格=KB)", io_blocks as "硬碟區塊(表格=掃描列數)" from (
  select * from since
  union all select * from topio
  union all select * from toptime
  union all select * from topcalls
  union all select * from tbl
) z order by 1, 2;
