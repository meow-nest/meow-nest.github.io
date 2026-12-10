-- 喵喵小窩 更新 110（12/10）：貓幣補償 180 個（每個小窩一次）
--   給誰（兩種都符合也只給一次）：
--     A. 貓幣沒存到的小窩：還沒領養貓（沒有養貓存檔，或存檔裡沒有貓），但玩過會給貓幣的遊戲
--        （12/10 以前沒領養貓時，遊戲給的貓幣會直接丟掉）
--     B. 星星不見的小窩：星星罐裡有「摺的時間比摺的人加入小窩還早」的星星
--        ＝換新帳號後被 update_108 接回來的
--   貓幣加在小窩共用的養貓存檔 game_state 'pet'（沒有就開一份沒有貓的，跟前端 PetLogic.wallet 一樣）。
--   coin_comp 記住給過了：可以重複執行，不會多給。
--   不用改 rpc-allowlist。

create table if not exists public.coin_comp (
  couple_id uuid not null,
  id text not null,
  why text not null,
  n int not null,
  at timestamptz not null default now(),
  primary key (couple_id, id)
);
alter table public.coin_comp enable row level security;
revoke all on public.coin_comp from public, anon, authenticated;
alter table public.coin_comp add column if not exists done boolean not null default false;   -- 已經加進存檔了

with a as (   -- A：沒領養貓、玩過會給貓幣的遊戲
  select distinct g.couple_id from public.game_state g
  where split_part(g.game, ':', 1) in ('blast','boat','catlife','defense','match3','memory','memoryduo','whack','pool','runaway','catstack','stars')
    and not exists (
      select 1 from public.game_state p where p.couple_id = g.couple_id and p.game = 'pet'
        and (not (p.state ? 'cats') or jsonb_array_length(case when jsonb_typeof(p.state->'cats') = 'array' then p.state->'cats' else '[]'::jsonb end) > 0)
    )
), b as (     -- B：星星被接回來的
  select distinct s.couple_id from public.star_jar s
  join public.members m on m.user_id = s.from_uid and m.couple_id = s.couple_id
  where to_timestamp(s.at / 1000.0) < m.created_at
), t as (
  select couple_id, string_agg(why, '+' order by why) as why from (
    select couple_id, 'coins' as why from a union all select couple_id, 'stars' from b
  ) x
  where exists (select 1 from public.couples c where c.id = x.couple_id)
  group by couple_id
)
insert into public.coin_comp(couple_id, id, why, n)
select couple_id, 'comp1210', why, 180 from t
on conflict do nothing;

update public.game_state g set
  state = jsonb_set(g.state, '{coins}', to_jsonb(coalesce(case when jsonb_typeof(g.state->'coins') = 'number' then floor((g.state->>'coins')::numeric)::int end, 0) + 180)),
  version = g.version + 1, updated_at = now()
from public.coin_comp c
where c.id = 'comp1210' and not c.done and g.couple_id = c.couple_id and g.game = 'pet';

insert into public.game_state(couple_id, game, version, state)
select c.couple_id, 'pet', 1, '{"v":2,"cats":[],"spent":0,"gift":0,"log":[],"petDay":{},"playDay":{},"coins":180}'::jsonb
from public.coin_comp c
where c.id = 'comp1210' and not c.done
  and not exists (select 1 from public.game_state g where g.couple_id = c.couple_id and g.game = 'pet');

update public.coin_comp set done = true where id = 'comp1210' and not done;

-- 跑完看結果：幾個小窩、各是哪一種
select why, count(*) as nests from public.coin_comp where id = 'comp1210' group by why order by why;
