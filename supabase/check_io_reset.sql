-- 把「查詢統計」歸零（只清統計數字，不會動到任何資料），
-- 等 15～30 分鐘後再跑 check_io.sql，就能看到「現在」最吃硬碟的是什麼
select extensions.pg_stat_statements_reset();
select pg_stat_reset();
select '統計已歸零，15～30 分鐘後再跑 check_io.sql' as 結果;
