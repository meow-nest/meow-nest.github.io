-- 喵喵小窩 更新 93：把「被登出變成新帳號」的人，舊帳號的東西接回新帳號
--   11/30 凌晨伺服器太卡，有些人的手機登入憑證換新失敗、被登出，變成新的匿名帳號；
--   用邀請碼＋同一個暱稱重新加入後，舊帳號的收集冊、遊戲進度、股票…都還在資料庫，只是對不上。
--   1. user_merge_candidates(小時)：找「最近重新加入、同小窩有同暱稱的舊帳號發過訊息」的人（唯讀，不顯示名字）
--   2. user_merge(舊, 新)：把舊帳號的東西搬到新帳號（遊戲存檔裡的 uid、訊息、股票、生日、打字紀錄…）
--      新帳號今晚自己玩的存檔如果跟舊的撞到，以舊的為主，新的備份在 user_merge_log
--   3. user_merge_recent(小時)：把找到的、只有一個舊帳號的人全部接回去
--   這些函式不開權限給任何使用者，只能由站長在 SQL 頁面跑。可以重複執行。

create table if not exists public.user_merge_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  couple_id uuid, old_uid uuid, new_uid uuid,
  bak jsonb,          -- 被蓋掉的新帳號存檔（萬一要還原）
  note text
);
alter table public.user_merge_log enable row level security;
revoke all on public.user_merge_log from public, anon, authenticated;

-- JSON 裡同一層同時有舊、新 uid 當 key 時，拿掉新的（以舊的進度為主），整份往下找
create or replace function public.jsonb_uid_pref_old(j jsonb, o text, n text, o8 text, n8 text) returns jsonb
language plpgsql immutable set search_path = public as $$
declare r jsonb; k text; v jsonb;
begin
  if j is null then return null; end if;
  if jsonb_typeof(j) = 'object' then
    r := '{}'::jsonb;
    for k, v in select * from jsonb_each(j) loop
      if (k = n and j ? o) or (k = n8 and j ? o8) then continue; end if;
      r := r || jsonb_build_object(k, public.jsonb_uid_pref_old(v, o, n, o8, n8));
    end loop;
    return r;
  elsif jsonb_typeof(j) = 'array' then
    return coalesce((select jsonb_agg(public.jsonb_uid_pref_old(e, o, n, o8, n8) order by i) from jsonb_array_elements(j) with ordinality t(e, i)), '[]'::jsonb);
  end if;
  return j;
end $$;
revoke all on function public.jsonb_uid_pref_old(jsonb, text, text, text, text) from public, anon, authenticated;

create or replace function public.user_merge_candidates(p_hours int default 48)
returns table(couple_id uuid, new_uid uuid, old_uid uuid, new_joined timestamptz, old_msgs bigint, old_last timestamptz, olds_for_this int)
language sql stable security definer set search_path = public as $$
  with nm as (
    select m.user_id, m.couple_id, m.name, m.created_at from members m
    where m.created_at > now() - make_interval(hours => p_hours)
  ), c as (
    select nm.couple_id, nm.user_id as new_uid, s.sender as old_uid, nm.created_at as new_joined,
           count(*) as old_msgs, max(s.created_at) as old_last
    from nm join messages s on s.couple_id = nm.couple_id and s.name = nm.name and s.sender <> nm.user_id
    where not exists (select 1 from members x where x.user_id = s.sender)
    group by 1, 2, 3, 4
  )
  select c.*, (count(*) over (partition by c.new_uid))::int from c order by c.new_joined desc;
$$;
revoke all on function public.user_merge_candidates(int) from public, anon, authenticated;

create or replace function public.user_merge(p_old uuid, p_new uuid) returns json
language plpgsql security definer set search_path = public as $$
declare cid uuid; o text := p_old::text; n text := p_new::text; o8 text := left(p_old::text, 8); n8 text := left(p_new::text, 8);
  g record; nk text; parts text[]; st jsonb; moved int := 0; bak jsonb := '[]'::jsonb; acct jsonb;
begin
  if p_old = p_new then raise exception 'same_uid'; end if;
  select m.couple_id into cid from members m where m.user_id = p_new;
  if cid is null then raise exception 'new_not_member'; end if;
  if exists (select 1 from members where user_id = p_old) then raise exception 'old_still_member'; end if;

  -- 1. 遊戲存檔（只動這個小窩的）
  for g in select * from game_state where couple_id = cid and (game like '%' || o8 || '%' or state::text like '%' || o8 || '%') loop
    nk := replace(g.game, o8, n8);
    parts := regexp_match(nk, '^(.+):([0-9a-f]{8})-([0-9a-f]{8})$');      -- 家人雙人遊戲：兩個 uid 要照順序排
    if parts is not null and parts[2] > parts[3] then nk := parts[1] || ':' || parts[3] || '-' || parts[2]; end if;
    st := replace(replace(jsonb_uid_pref_old(g.state, o, n, o8, n8)::text, o, n), o8, n8)::jsonb;
    if nk <> g.game then
      select coalesce(bak, '[]'::jsonb) || coalesce(jsonb_agg(jsonb_build_object('game', x.game, 'state', x.state)), '[]'::jsonb) into bak
        from game_state x where x.couple_id = cid and x.game = nk;
      delete from game_state where couple_id = cid and game = nk;
      update game_state set game = nk, state = st, version = version + 1 where couple_id = cid and game = g.game;
    elsif st is distinct from g.state then
      update game_state set state = st, version = version + 1 where couple_id = cid and game = g.game;
    else continue;
    end if;
    moved := moved + 1;
  end loop;

  -- 2. 聊天訊息、提醒、定時訊息：舊帳號發的變成新帳號的
  update messages set sender = p_new where couple_id = cid and sender = p_old;
  update memo_alarms set to_uid = p_new where couple_id = cid and to_uid = p_old;
  update memo_alarms set from_uid = p_new where couple_id = cid and from_uid = p_old;
  update sched_msgs set from_uid = p_new where couple_id = cid and from_uid = p_old;

  -- 3. 股票：兩個帳戶合併（用原本換手機的合併方式）
  select to_jsonb(a) into acct from stock_acct a where a.user_id = p_old;
  if acct is not null then perform stock_merge_into(p_new, p_old, acct); end if;
  update stock_trades set user_id = p_new where user_id = p_old;
  update stock_orders set user_id = p_new where user_id = p_old;
  delete from stock_rec where user_id = p_new and sym in (select sym from stock_rec where user_id = p_old);
  update stock_rec set user_id = p_new where user_id = p_old;

  -- 4. 其他個人紀錄（撞到時以舊的為主）
  if exists (select 1 from user_bday where user_id = p_old) then delete from user_bday where user_id = p_new; update user_bday set user_id = p_new where user_id = p_old; end if;
  delete from bday_got where user_id = p_new and yr in (select yr from bday_got where user_id = p_old);
  update bday_got set user_id = p_new where user_id = p_old;
  delete from typing_best where user_id = p_new and (lang, dev) in (select lang, dev from typing_best where user_id = p_old);
  update typing_best set user_id = p_new where user_id = p_old;
  if exists (select 1 from typing_runs where user_id = p_old) then delete from typing_runs where user_id = p_new; update typing_runs set user_id = p_new where user_id = p_old; end if;
  delete from survey_resp where user_id = p_new and sid in (select sid from survey_resp where user_id = p_old);
  update survey_resp set user_id = p_new where user_id = p_old;
  delete from survey_seen where user_id = p_new and sid in (select sid from survey_seen where user_id = p_old);
  update survey_seen set user_id = p_new where user_id = p_old;
  delete from lv_checkin where user_id = p_new and (couple_id, day) in (select couple_id, day from lv_checkin where user_id = p_old);
  update lv_checkin set user_id = p_new where user_id = p_old;
  delete from coin_daily where user_id = p_new and day in (select day from coin_daily where user_id = p_old);
  update coin_daily set user_id = p_new where user_id = p_old;
  delete from claw_plays where user_id = p_new and day in (select day from claw_plays where user_id = p_old);
  update claw_plays set user_id = p_new where user_id = p_old;
  update feedback set user_id = p_new where user_id = p_old;
  update poorcat_got set uid = p_new where couple_id = cid and uid = p_old;
  update gift_got set uid = p_new where couple_id = cid and uid = p_old;

  insert into user_merge_log(couple_id, old_uid, new_uid, bak, note) values (cid, p_old, p_new, bak, moved || ' saves');
  return json_build_object('ok', true, 'saves', moved, 'backup', jsonb_array_length(bak));
end $$;
revoke all on function public.user_merge(uuid, uuid) from public, anon, authenticated;

create or replace function public.user_merge_recent(p_hours int default 48) returns json
language plpgsql security definer set search_path = public as $$
declare c record; done int := 0; skipped int := 0; res json; out jsonb := '[]'::jsonb;
begin
  for c in select * from user_merge_candidates(p_hours) loop
    if c.olds_for_this <> 1 then skipped := skipped + 1; continue; end if;   -- 有好幾個舊帳號的，請站長自己確認
    res := user_merge(c.old_uid, c.new_uid);
    out := out || jsonb_build_object('new', left(c.new_uid::text, 8), 'old', left(c.old_uid::text, 8), 'res', res::jsonb);
    done := done + 1;
  end loop;
  return json_build_object('merged', done, 'skipped', skipped, 'detail', out);
end $$;
revoke all on function public.user_merge_recent(int) from public, anon, authenticated;

select '接回舊帳號的工具裝好了' as result;
