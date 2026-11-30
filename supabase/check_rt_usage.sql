-- 唯讀檢查：最近 1 小時伺服器發了哪些即時廣播（不含手機自己發的）
-- 每一則還要乘上「那個頻道有幾個人在聽」才是額度用量
select case when topic like 'couple-%' then '小窩頻道'
            when topic like 'party-%' then '房間頻道'
            else topic end as 頻道,
       event,
       coalesce(payload->>'t', payload->>'k', '') as 種類,
       coalesce(payload->>'g', '') as 遊戲,
       count(*) as 則數
from realtime.messages
where inserted_at > now() - interval '1 hour'
group by 1, 2, 3, 4
order by 5 desc
limit 40;
