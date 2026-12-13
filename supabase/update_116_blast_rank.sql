-- ======================== update_116_blast_rank.sql ========================
-- 「喵喵方塊」全站排行榜（12/13 喵友建議）
--   存檔在 game_state（遊戲 'blast'，家人模式是 'blast:…'），state.best[uid]＝最高分、state.plays[uid]＝玩了幾局
--   防作弊 trigger blast_guard：只能改「自己」的最高分，而且只能在玩完一局（plays 加 1）的時候變高、不能超過 99999；
--     別人的分數維持原樣。後端自己跑的（auth.uid() 是空的，例如接回帳號）不檢查。
--   blast_rank()：前 30 名＋自己的名次（別人的名字只顯示第一個字），跟喵喵別亂碰的排行榜一樣
--   新主機的 rpc-allowlist.json 要加 blast_rank。可以重複執行。

create or replace function public.blast_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare me text := auth.uid()::text; ob jsonb; nb jsonb; o int := 0; n int; op int := 0; np int := 0;
begin
  if (new.game <> 'blast' and new.game not like 'blast:%') or jsonb_typeof(new.state) <> 'object' then return new; end if;
  if me is null then return new; end if;
  ob := case when tg_op = 'UPDATE' and jsonb_typeof(old.state->'best') = 'object' then old.state->'best' else '{}'::jsonb end;
  nb := ob;   -- 從原本的分數開始，只有自己那一格可能變
  if tg_op = 'UPDATE' and (old.state->'best'->>me) ~ '^[0-9]{1,6}$' then o := (old.state->'best'->>me)::int; end if;
  if tg_op = 'UPDATE' and (old.state->'plays'->>me) ~ '^[0-9]{1,7}$' then op := (old.state->'plays'->>me)::int; end if;
  if (new.state->'plays'->>me) ~ '^[0-9]{1,7}$' then np := (new.state->'plays'->>me)::int; end if;
  if (new.state->'best'->>me) ~ '^[0-9]{1,6}$' then
    n := (new.state->'best'->>me)::int;
    if n > o and n <= 99999 and np = op + 1 then nb := jsonb_set(nb, array[me], to_jsonb(n)); end if;
  end if;
  new.state := jsonb_set(new.state, '{best}', nb);
  return new;
end $$;
drop trigger if exists blast_guard on public.game_state;
create trigger blast_guard before insert or update of state on public.game_state for each row execute function public.blast_guard();
revoke all on function public.blast_guard() from public, anon, authenticated;

create or replace function public.blast_rank() returns json
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); res json;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  with x as (
    select m.user_id, m.name, m.cat, max((g.state->'best'->>m.user_id::text)::int) as best
    from game_state g
    join members m on m.couple_id = g.couple_id
    where (g.game = 'blast' or g.game like 'blast:%')
      and (g.state->'best'->>m.user_id::text) ~ '^[0-9]{1,6}$'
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
revoke all on function public.blast_rank() from public, anon;
grant execute on function public.blast_rank() to authenticated;

select '喵喵方塊排行榜好了' as result;
