-- 喵喵小窩 更新 112（12/12）：被登出、用同暱稱重新加入時，自動把舊帳號的東西接回來
--   問題：被登出（登入憑證失效）的人會變成新的匿名帳號，用同暱稱重新加入小窩後，
--         遊戲分數、釣魚圖鑑、任務進度……都還記在舊帳號身上（12/10、12/12 回報信箱都有人說資料不見）。
--         以前要站長請後端手動跑 run_user_merge.sql；而且 update_93 的 user_merge 沒有搬星星罐和冬日任務。
--   這次：
--     1. user_merge2(舊, 新)＝user_merge（update_93）＋星星罐 star_jar＋冬日任務 quest_prog／quest_got
--     2. members 刪除前記下「小窩、暱稱、舊帳號」（merge_gone，留 30 天）
--     3. 同一個小窩、同暱稱的新帳號加入時，排進 merge_todo；meow_tick（每分鐘）呼叫 merge_run_pending() 接回
--        （不在加入的當下做：防作弊的 trigger 會把「分數搬到新帳號」當成作弊擋掉，排程裡沒有登入者就不會）
--        meow_tick 用 pg_get_functiondef 插一行進去，不會蓋掉後端改過的地方；插不進去會 raise notice，請改成排程直接呼叫 merge_run_pending()
--   join_couple 本來就會把同小窩同暱稱的舊成員換掉，所以這不會讓別人多拿到什麼。
--   不用改 rpc-allowlist（都不開權限給前端）。可以重複執行。

create table if not exists public.merge_gone (couple_id uuid not null, name text not null, uid uuid not null, at timestamptz not null default now());
alter table public.merge_gone enable row level security;
revoke all on public.merge_gone from public, anon, authenticated;
create index if not exists merge_gone_cn on public.merge_gone (couple_id, name);

create or replace function public.user_merge2(p_old uuid, p_new uuid) returns json
language plpgsql security definer set search_path = public as $$
declare r json; cid uuid; s int := 0;
begin
  r := user_merge(p_old, p_new);
  select couple_id into cid from members where user_id = p_new;
  if to_regclass('public.star_jar') is not null and to_regprocedure('public.star_move(uuid,uuid,uuid)') is not null then
    s := star_move(cid, p_old, p_new);
  end if;
  if to_regclass('public.quest_prog') is not null then
    insert into quest_prog(user_id, task, ref, at) select p_new, task, ref, at from quest_prog where user_id = p_old on conflict do nothing;
    delete from quest_prog where user_id = p_old;
    insert into quest_got(user_id, color, at) select p_new, color, at from quest_got where user_id = p_old on conflict do nothing;
    delete from quest_got where user_id = p_old;
  end if;
  return json_build_object('merge', r, 'stars', s);
end $$;
revoke all on function public.user_merge2(uuid, uuid) from public, anon, authenticated;

create or replace function public.merge_member_gone() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into merge_gone(couple_id, name, uid) values (old.couple_id, old.name, old.user_id);
  delete from merge_gone where at < now() - interval '30 days';
  return old;
end $$;
drop trigger if exists merge_member_gone on public.members;
create trigger merge_member_gone before delete on public.members for each row execute function public.merge_member_gone();

create table if not exists public.merge_todo (old_uid uuid not null, new_uid uuid not null, at timestamptz not null default now(),
  done_at timestamptz, result text, primary key (old_uid, new_uid));
alter table public.merge_todo enable row level security;
revoke all on public.merge_todo from public, anon, authenticated;

create or replace function public.merge_member_back() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into merge_todo(old_uid, new_uid)
    select g.uid, new.user_id from merge_gone g
    where g.couple_id = new.couple_id and g.name = new.name and g.uid <> new.user_id
  on conflict do nothing;
  delete from merge_gone where couple_id = new.couple_id and name = new.name;
  return new;
end $$;
drop trigger if exists merge_member_back on public.members;
create trigger merge_member_back after insert or update of couple_id on public.members for each row execute function public.merge_member_back();

-- 每分鐘接回排隊中的（舊的先接；舊帳號又變回成員、或新帳號已經不在了就跳過）
create or replace function public.merge_run_pending() returns int
language plpgsql security definer set search_path = public as $$
declare t record; n int := 0; r text;
begin
  for t in select * from merge_todo where done_at is null order by at limit 20 loop
    if exists (select 1 from members where user_id = t.old_uid) or not exists (select 1 from members where user_id = t.new_uid) then
      r := 'skip';
    else
      begin
        r := user_merge2(t.old_uid, t.new_uid)::text; n := n + 1;
      exception when others then r := 'error: ' || sqlerrm;
      end;
    end if;
    update merge_todo set done_at = now(), result = left(r, 500) where old_uid = t.old_uid and new_uid = t.new_uid;
  end loop;
  delete from merge_todo where done_at < now() - interval '30 days';
  return n;
end $$;
revoke all on function public.merge_run_pending() from public, anon, authenticated;

-- 把 merge_run_pending 加進每分鐘的 meow_tick
do $$
declare d text;
begin
  d := pg_get_functiondef('public.meow_tick()'::regprocedure);
  if position('merge_run_pending' in d) > 0 then return; end if;
  if d !~ '\$function\$\s*begin' then raise notice '請把 select public.merge_run_pending(); 加進每分鐘的排程'; return; end if;
  d := regexp_replace(d, '(\$function\$\s*begin)', E'\\1\n  begin perform public.merge_run_pending(); exception when others then raise warning ''merge_run_pending: %'', sqlerrm; end;');
  execute d;
exception when undefined_function then raise notice '沒有 meow_tick：請把 select public.merge_run_pending(); 加進每分鐘的排程';
end $$;
