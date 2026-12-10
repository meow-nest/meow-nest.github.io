-- 喵喵小窩 更新 111（12/11）：冬日任務「雪之女王喵」單人小窩修正
--   單人小窩沒有聊天室，「傳 10 則訊息」「傳一張貼圖」做不到 → quest_state 對單人小窩直接算這兩項完成，
--   多回傳 skip:["text","sticker"]（新版前端會把這兩項藏起來；舊版前端會顯示成已完成）。
--   quest_status／quest_claim 都是用 quest_state，所以不用改。不用改 rpc-allowlist。可以重複執行。

create or replace function public.quest_state(p_uid uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare
  need jsonb := quest_need();
  p jsonb := '{}'::jsonb;
  k text;
  n int;
  v_got int;
  m members;
  v_done boolean := true;
  v_solo boolean := false;
begin
  if now() < quest_start() then
    return json_build_object('on', false);
  end if;
  foreach k in array array['day','game','play','note','ledger','save'] loop
    select count(*) into n from quest_prog where user_id = p_uid and task = k;
    p := p || jsonb_build_object(k, least(n, (need->>k)::int));
  end loop;
  select count(*) into n from (select 1 from messages where sender = p_uid and kind = 'text' and created_at >= quest_start() limit 10) x;
  p := p || jsonb_build_object('text', n);
  select count(*) into n from (select 1 from messages where sender = p_uid and kind = 'sticker' and created_at >= quest_start() limit 1) x;
  p := p || jsonb_build_object('sticker', n);
  -- 單人小窩沒有聊天室：傳訊息、傳貼圖兩項直接算完成（skip 給前端藏起來）
  select coalesce((select g.state->>'mode' from members mm join game_state g on g.couple_id = mm.couple_id and g.game = 'room'
                   where mm.user_id = p_uid) = 'solo', false) into v_solo;
  if v_solo then
    p := p || jsonb_build_object('text', (need->>'text')::int, 'sticker', (need->>'sticker')::int);
  end if;
  for k in select jsonb_object_keys(need) loop
    if (p->>k)::int < (need->>k)::int then v_done := false; end if;
  end loop;

  select color into v_got from quest_got where user_id = p_uid;
  if v_got is null then
    select * into m from members where user_id = p_uid;
    if m.user_id is not null and (gift_has(m.couple_id, m.name, p_uid, 'qn') or nest_allcats(m.couple_id)) then
      v_got := 1; -- 換了手機（舊帳號領過）或全部小貓解鎖的小窩：6 種顏色都能換
    end if;
  end if;
  return json_build_object('on', true, 'p', p, 'need', need, 'done', v_done, 'got', v_got,
    'skip', case when v_solo then json_build_array('text', 'sticker') else '[]'::json end);
end $$;
