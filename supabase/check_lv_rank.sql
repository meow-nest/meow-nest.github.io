-- 唯讀檢查：等級排行榜有沒有漏掉人（每種小窩模式各算一次）
-- 上榜條件：小魚乾 > 0、不是站長／VIP 小窩、人數符合模式（情侶／閨蜜／兄弟 2 人、家人 2～6 人、單人 1 人）
-- Lv40 ＝ 小魚乾 3525
with g as (
  select c.id, nest_vip(c.id) as vip,
    coalesce((select r.state->>'mode' from game_state r where r.couple_id = c.id and r.game = 'room'), 'couple') as md,
    (select count(*) from members m where m.couple_id = c.id) as n,
    coalesce((select case when jsonb_typeof(q.state->'hearts') = 'number' then floor((q.state->>'hearts')::numeric) end
              from game_state q where q.couple_id = c.id and q.game = 'moqi'), 0) as h
  from couples c
), t as (
  select *, case
    when vip then '站長／VIP（不排）'
    when h <= 0 then '小魚乾 0（還沒上榜）'
    when md = 'solo' and n <> 1 then '人數不對'
    when md = 'family' and n not between 2 and 6 then '人數不對'
    when md not in ('solo','family') and n <> 2 then '還在等另一半（不排）'
    else '有在排行榜' end as st
  from g
)
select md as 模式, st as 狀態, count(*) as 小窩數,
       count(*) filter (where h >= 3525) as 其中Lv40以上,
       count(*) filter (where h > 0 and h < 3525) as 其中Lv40以下
from t group by 1, 2 order by 1, 2;
