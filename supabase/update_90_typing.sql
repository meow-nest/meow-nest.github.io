-- 喵喵小窩 更新 90：「喵喵打字」全站排行榜＋可以開房間／隨機配對比賽
--   一分鐘挑戰：打第一個字時前端呼叫 typing_start（記下開始時間），一分鐘後 typing_submit 交成績
--     伺服器檢查：真的有開始過、離開始過了 50 秒～2 分半、打的字數沒超過人類上限（手機和電腦不一樣）、正確率 80% 以上
--   四個榜：中文／英文（lang zh/en）× 喵喵鍵盤／電腦鍵盤（dev m/p），每人每個榜只留最快的一次
--   typing_rank(lang, dev)：前 30 名＋自己的名次（別人的名字只顯示第一個字）
--   party_games／party_match_games 加上 'typing'
--   可以重複跑。

create table if not exists public.typing_best (
  user_id uuid not null,
  lang text not null,
  dev text not null,
  n int not null,          -- 一分鐘打對幾個字（英文是字母數，含空白）
  acc int not null,        -- 正確率 %
  at timestamptz not null default now(),
  primary key (user_id, lang, dev)
);
alter table public.typing_best enable row level security;   -- 只透過函式讀寫

create table if not exists public.typing_runs (
  user_id uuid primary key,
  lang text not null,
  dev text not null,
  at timestamptz not null default now()
);
alter table public.typing_runs enable row level security;

create or replace function public.typing_start(p_lang text, p_dev text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if p_lang not in ('zh', 'en') or p_dev not in ('m', 'p') then raise exception 'bad_args'; end if;
  insert into typing_runs(user_id, lang, dev, at) values (me, p_lang, p_dev, now())
    on conflict (user_id) do update set lang = excluded.lang, dev = excluded.dev, at = now();
end $$;

create or replace function public.typing_submit(p_lang text, p_dev text, p_n int, p_acc int) returns json
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); r record; cap int; old int; rk int;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if p_lang not in ('zh', 'en') or p_dev not in ('m', 'p') then raise exception 'bad_args'; end if;
  select * into r from typing_runs where user_id = me;
  -- 一定要先 typing_start，而且真的過了大約一分鐘（網路慢也算進去，最多 2 分半）
  if r is null or r.lang <> p_lang or r.dev <> p_dev or r.at > now() - interval '50 seconds' or r.at < now() - interval '150 seconds' then
    delete from typing_runs where user_id = me and r.at < now() - interval '150 seconds';
    return json_build_object('ok', false, 'why', 'time');
  end if;
  delete from typing_runs where user_id = me;
  -- 人類上限：手機（喵喵鍵盤）中文一分鐘 160 字、英文 700 個字母（140 WPM）；電腦中文 250 字、英文 1200 個字母（240 WPM）
  cap := case when p_lang = 'zh' then (case when p_dev = 'm' then 160 else 250 end) else (case when p_dev = 'm' then 700 else 1200 end) end;
  if p_n is null or p_n < 1 or p_n > cap or p_acc is null or p_acc < 80 or p_acc > 100 then
    return json_build_object('ok', false, 'why', 'bad');
  end if;
  if not exists (select 1 from members where user_id = me) then return json_build_object('ok', false, 'why', 'member'); end if;
  select n into old from typing_best where user_id = me and lang = p_lang and dev = p_dev;
  if old is null or p_n > old then
    insert into typing_best(user_id, lang, dev, n, acc, at) values (me, p_lang, p_dev, p_n, p_acc, now())
      on conflict (user_id, lang, dev) do update set n = excluded.n, acc = excluded.acc, at = now();
  end if;
  select count(*) + 1 into rk from typing_best b join members m on m.user_id = b.user_id
    where b.lang = p_lang and b.dev = p_dev and b.n > greatest(p_n, coalesce(old, 0));
  return json_build_object('ok', true, 'best', greatest(p_n, coalesce(old, 0)), 'rank', rk);
end $$;

create or replace function public.typing_rank(p_lang text, p_dev text) returns json
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); res json;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if p_lang not in ('zh', 'en') or p_dev not in ('m', 'p') then raise exception 'bad_args'; end if;
  with x as (
    select distinct on (b.user_id) b.user_id, m.name, m.cat, b.n, b.acc, b.at
    from typing_best b join members m on m.user_id = b.user_id
    where b.lang = p_lang and b.dev = p_dev
    order by b.user_id
  ), r as (select *, rank() over (order by n desc, acc desc) as rk,
           case when p_lang = 'zh' then n else round(n / 5.0)::int end as s from x)
  select json_build_object(
    'top', coalesce((select json_agg(json_build_object('rk', rk, 's', s, 'a', acc, 'me', user_id = me,
        'name', case when user_id = me then name else left(name, 1) || '＊' end, 'cat', cat) order by rk, at)
      from (select * from r order by rk, at limit 30) t), '[]'::json),
    'total', (select count(*) from r),
    'mine', (select json_build_object('rk', rk, 's', s, 'a', acc, 'cat', cat) from r where user_id = me))
  into res;
  return res;
end $$;

revoke all on function public.typing_start(text, text) from public, anon;
revoke all on function public.typing_submit(text, text, int, int) from public, anon;
revoke all on function public.typing_rank(text, text) from public, anon;
grant execute on function public.typing_start(text, text) to authenticated;
grant execute on function public.typing_submit(text, text, int, int) to authenticated;
grant execute on function public.typing_rank(text, text) to authenticated;

-- 開房間、隨機配對都可以選喵喵打字
create or replace function public.party_games() returns text[] language sql immutable as $$
  select array['draw', 'typing', 'pool', 'gomoku', 'chess', 'banqi', 'battleship']
$$;
create or replace function public.party_match_games() returns text[] language sql immutable as $$
  select array['typing', 'pool', 'gomoku', 'chess', 'banqi', 'battleship']
$$;
revoke all on function public.party_games() from public, anon, authenticated;
revoke all on function public.party_match_games() from public, anon, authenticated;

select '喵喵打字排行榜好了' as result;
