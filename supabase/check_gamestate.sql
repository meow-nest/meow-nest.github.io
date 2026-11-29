-- 唯讀檢查：哪個遊戲的存檔最常被改寫、最大（version＝改過幾次），找出最吃硬碟的遊戲
select split_part(game, ':', 1) as 遊戲, count(*) as 存檔數, sum(version) as 總共改寫次數,
       pg_size_pretty(sum(pg_column_size(state))::bigint) as 全部大小,
       pg_size_pretty(avg(pg_column_size(state))::bigint) as 平均一份,
       pg_size_pretty(max(pg_column_size(state))::bigint) as 最大一份,
       pg_size_pretty(sum(version::bigint * pg_column_size(state))::bigint) as 估計總寫入量,
       count(*) filter (where updated_at > now() - interval '1 day') as 今天有動的存檔
from public.game_state
group by 1
order by sum(version::bigint * pg_column_size(state)) desc
limit 40;
