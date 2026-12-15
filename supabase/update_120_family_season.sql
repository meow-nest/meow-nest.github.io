-- 喵喵小窩 更新 120：家人總排行換新賽季（第二季，從 2026/12/14 這週一開始累積）
--   以前 3 人以上的家人小窩沒有默契大考驗（一天最多 8 條，2 人的家 25 條），總排行落後很多。
--   update_119 開放家人版默契大考驗後，家人模式的「總排行」改成只算 12/14 起拿到的小魚乾（lv_season）。
--   大家原本的小魚乾、等級、稱號都不變（稱號照舊用全部的小魚乾），只有家人模式的總排行換季。
--   其他模式（情侶、閨蜜、兄弟、單人）的總排行照舊。可以重複跑。

create table if not exists public.lv_season (couple_id uuid primary key, n int not null default 0);
alter table public.lv_season enable row level security;

-- 第一次跑：用這週（12/14 起）已經拿到的小魚乾當起點
do $$ begin
  if not exists (select 1 from app_settings where key = 'lv_season_seeded') then
    insert into lv_season (couple_id, n) select couple_id, n from lv_week where wk = date '2026-12-14'
      on conflict (couple_id) do update set n = excluded.n;
    insert into app_settings (key, value) values ('lv_season_seeded', 1);
  end if;
end $$;

-- 每次拿到小魚乾：本週排行＋賽季一起加
create or replace function public.lv_week_track() returns trigger
language plpgsql security definer set search_path = public as $$
declare oh numeric := 0; nh numeric := 0; d int;
begin
  if new.game <> 'moqi' then return new; end if;
  if auth.uid() is null then return new; end if;
  if tg_op = 'UPDATE' and jsonb_typeof(old.state->'hearts') = 'number' then oh := (old.state->>'hearts')::numeric; end if;
  if jsonb_typeof(new.state->'hearts') = 'number' then nh := (new.state->>'hearts')::numeric; end if;
  d := least(floor(nh - oh), 1000)::int;
  if d > 0 then
    insert into lv_week (couple_id, wk, n) values (new.couple_id, lv_wk(), d)
      on conflict (couple_id, wk) do update set n = lv_week.n + excluded.n;
    insert into lv_season (couple_id, n) values (new.couple_id, d)
      on conflict (couple_id) do update set n = lv_season.n + excluded.n;
    if random() < 0.01 then delete from lv_week where wk < lv_wk() - 35; end if;
  end if;
  return new;
end $$;
revoke all on function public.lv_week_track() from public, anon, authenticated;

-- 總排行：家人模式用賽季（h＝12/14 起拿到的，tot＝全部的小魚乾給稱號用，season＝'2026-12-14'）
create or replace function public.lv_rank() returns json
language plpgsql security definer set search_path = public as $$
declare cid uuid := my_couple(); md text; res json; fam boolean;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if cid is null then raise exception 'not_member'; end if;
  md := coalesce((select state->>'mode' from game_state where couple_id = cid and game = 'room'), 'couple');
  fam := md = 'family';
  with x as (
    select g.couple_id,
      case when jsonb_typeof(g.state->'hearts') = 'number' then least(floor((g.state->>'hearts')::numeric), 99999999)::int else 0 end as tot
    from game_state g join couples c on c.id = g.couple_id and not (nest_vip(c.id) and not c.rank_ok)
    where g.game = 'moqi'
      and coalesce((select r.state->>'mode' from game_state r where r.couple_id = g.couple_id and r.game = 'room'), 'couple') = md
      and (select count(*) from members m where m.couple_id = g.couple_id) between case when md = 'solo' then 1 else 2 end and case when md = 'family' then 6 when md = 'solo' then 1 else 2 end
  ), y as (
    select couple_id, tot, case when fam then coalesce((select s.n from lv_season s where s.couple_id = x.couple_id), 0) else tot end as h from x
  ), r as (select couple_id, h, tot, rank() over (order by h desc) as rk from y where h > 0)
  select json_build_object('mode', md, 'total', (select count(*) from r), 'season', case when fam then '2026-12-14' end,
    'owner', nest_vip(cid) and not coalesce((select rank_ok from couples where id = cid), false), 'vip', coalesce((select vip and not is_owner from couples where id = cid), false),
    'top', coalesce((select json_agg(json_build_object('rk', t.rk, 'h', t.h, 'tot', t.tot, 'me', t.couple_id = cid,
        'wing', (select case when w.state->>'wing' = 'devil' then 'devil' else 'angel' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'wc', (select case when w.state->>'wc' in ('gold','pink','galaxy','mint','rainbow') then w.state->>'wc' else 'gold' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'dc', (select case when w.state->>'dc' in ('red','purple','blue','gold','pink','green') then w.state->>'dc' else 'red' end from game_state w where w.couple_id = t.couple_id and w.game = 'room'),
        'who', (select json_agg(json_build_object('name', left(m.name, 1) || '＊', 'cat', m.cat) order by m.created_at) from members m where m.couple_id = t.couple_id))
        order by t.rk, t.couple_id) from (select * from r order by rk, couple_id limit 30) t), '[]'::json),
    'mine', (select json_build_object('rk', rk, 'h', h, 'tot', tot) from r where couple_id = cid))
  into res;
  return res;
end $$;
revoke all on function public.lv_rank() from public, anon;
grant execute on function public.lv_rank() to authenticated;

select '家人總排行第二季好了（update_120）' as result;
