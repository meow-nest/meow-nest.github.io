-- ======================== update_117_bowl_rank.sql ========================
-- 「咪的小碗」無限模式全站排行榜（12/14 站長要的）
--   存檔在 game_state（遊戲 'bowl'）：
--     state.best[uid]＝無限模式最高連勝、state.plays[uid]＝無限模式打了幾場
--     state.go[uid]＝每開始一輪新的無限模式，前端換一個新的值（隨便的字）
--     state.t0[uid]＝這一輪開始的時間（秒），只有伺服器能寫：go 換了的時候 trigger 自己填現在的時間
--   防作弊 trigger bowl_guard：
--     只能改「自己」的最高連勝；只能在打完一場（plays 加 1）的時候變高；不能超過 999；
--     而且從這一輪開始到現在，每連勝 1 場至少要過 15 秒（一場真的打完至少要那麼久）。
--     別人的 best／t0 維持原樣。後端自己跑的（auth.uid() 是空的，例如接回帳號）不檢查。
--   bowl_rank()：前 30 名＋自己的名次（別人的名字只顯示第一個字），跟喵喵方塊排行榜一樣
--   新主機的 rpc-allowlist.json 要加 bowl_rank。可以重複執行。

create or replace function public.bowl_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare me text := auth.uid()::text; ob jsonb; nb jsonb; ot jsonb; nt jsonb;
  o int := 0; n int; op int := 0; np int := 0; t0 bigint; nowS bigint := floor(extract(epoch from now()));
begin
  if new.game <> 'bowl' or jsonb_typeof(new.state) <> 'object' then return new; end if;
  if me is null then return new; end if;
  ob := case when tg_op = 'UPDATE' and jsonb_typeof(old.state->'best') = 'object' then old.state->'best' else '{}'::jsonb end;
  ot := case when tg_op = 'UPDATE' and jsonb_typeof(old.state->'t0') = 'object' then old.state->'t0' else '{}'::jsonb end;
  nb := ob; nt := ot;   -- 從原本的開始，只有自己那一格可能變
  -- 開始新的一輪：go 換了 → 記下現在的時間
  if (new.state->'go'->>me) is not null and (tg_op = 'INSERT' or (new.state->'go'->>me) is distinct from (old.state->'go'->>me)) then
    nt := jsonb_set(nt, array[me], to_jsonb(nowS));
  end if;
  if tg_op = 'UPDATE' and (old.state->'best'->>me) ~ '^[0-9]{1,4}$' then o := (old.state->'best'->>me)::int; end if;
  if tg_op = 'UPDATE' and (old.state->'plays'->>me) ~ '^[0-9]{1,7}$' then op := (old.state->'plays'->>me)::int; end if;
  if (new.state->'plays'->>me) ~ '^[0-9]{1,7}$' then np := (new.state->'plays'->>me)::int; end if;
  if (ot->>me) ~ '^[0-9]{1,12}$' then t0 := (ot->>me)::bigint; end if;
  if (new.state->'best'->>me) ~ '^[0-9]{1,4}$' then
    n := (new.state->'best'->>me)::int;
    if n > o and n <= 999 and np = op + 1 and t0 is not null and nowS - t0 >= n * 15 then
      nb := jsonb_set(nb, array[me], to_jsonb(n));
    end if;
  end if;
  new.state := jsonb_set(jsonb_set(new.state, '{best}', nb), '{t0}', nt);
  return new;
end $$;
drop trigger if exists bowl_guard on public.game_state;
create trigger bowl_guard before insert or update of state on public.game_state for each row execute function public.bowl_guard();
revoke all on function public.bowl_guard() from public, anon, authenticated;

create or replace function public.bowl_rank() returns json
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); res json;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  with x as (
    select m.user_id, m.name, m.cat, max((g.state->'best'->>m.user_id::text)::int) as best
    from game_state g
    join members m on m.couple_id = g.couple_id
    where g.game = 'bowl'
      and (g.state->'best'->>m.user_id::text) ~ '^[0-9]{1,4}$'
    group by m.user_id, m.name, m.cat
  ), r as (select *, rank() over (order by best desc) as rk from x where best > 0)
  select json_build_object(
    'top', coalesce((select json_agg(json_build_object('rk', rk, 'best', best, 'me', user_id = me,
        'name', case when user_id = me then name else left(name, 1) || '＊' end, 'cat', cat) order by rk, user_id)
      from (select * from r order by rk, user_id limit 30) t), '[]'::json),
    'total', (select count(*) from r),
    'mine', (select json_build_object('rk', rk, 'best', best) from r where user_id = me))
  into res;
  return res;
end $$;
revoke all on function public.bowl_rank() from public, anon;
grant execute on function public.bowl_rank() to authenticated;

select '咪的小碗排行榜好了' as result;
