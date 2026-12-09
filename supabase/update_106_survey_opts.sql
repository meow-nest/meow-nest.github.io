-- ======================== update_106_survey_opts.sql ========================
-- 喵喵小窩 更新 106（12/9）：問卷加上後來新增的東西（之前的問卷沒有這些選項）
--   q4 跟誰一起用：家人
--   q5 最常用的功能：記帳存錢、喵喵鍵盤
--   q7 最喜歡的遊戲：貓貓的一生、喵喵別亂碰、喵喵打字、幫我選、捏捏喵、脆皮捏捏
--   q9 希望小窩多什麼：做任務拿限定小貓
--   survey_me 多回傳 v = 2：前端看到 v >= 2 才顯示新選項（沒跑這個檔案時，新選項不會出現，送出也不會被擋）
--   可以重複執行

create or replace function public.survey_opts(p_q text) returns text[] language sql immutable as $$
  select case p_q
    when 'q4'  then array['couple','bestie','bro','solo','family']
    when 'q5'  then array['chat','sticker','pet','deco','games','claw','stock','album','daily','notes','money','keyboard']
    when 'q6'  then array['many','daily','week','rare']
    when 'q7'  then array['moqi','meld','draw','bingo','fishing','claw','claw3d','stock','match3','tetris','catstack','runner','whack','memory','defense','boat','runaway','fight','quickdraw','pool','gomoku','chess','banqi','battleship','guess','sashimi','stars','catlife','nobump','typing','wheel','squish','crispy']
    when 'q8'  then array['easy','ok','hard','toohard']
    when 'q9'  then array['duo','deco','gift','sticker','breed','room2','holiday','spend','quest']
    when 'q10' then array['lag','howto','small','coins','none']
  end
$$;

create or replace function public.survey_me() returns json
language plpgsql security definer set search_path = public as $$
declare s survey_seen;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select * into s from survey_seen where user_id = auth.uid() and sid = 's1';
  return json_build_object('on', coalesce((select value from app_settings where key = 'survey_on'), 0) = 1,
    'done', exists (select 1 from survey_resp where user_id = auth.uid() and sid = 's1'),
    'declines', coalesce(s.declines, 0),
    'v', 2,
    'declined_today', s.last_at is not null and (s.last_at at time zone 'Asia/Taipei')::date = (now() at time zone 'Asia/Taipei')::date);
end $$;
revoke all on function public.survey_opts(text) from public, anon, authenticated;
revoke all on function public.survey_me() from public, anon;
grant execute on function public.survey_me() to authenticated;

select '問卷選項更新好了（update_106）' as result;
