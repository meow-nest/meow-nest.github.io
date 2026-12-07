-- 喵喵小窩 更新 101：貓貓股市「破產重來」改成回到 30,000（12/8 站長決定）
--   以前重來只回到 10,000（11/22 全站紅包 +20,000 不會再給），重來的人比大家少 2 萬。
--   現在重來 = 本金 10,000 + 紅包 20,000：gift 記 20000，總損益、排行榜照舊扣掉紅包，不會被灌水。
--   其他照舊：3 天只能重來一次、持股清空、掛單取消、交易紀錄刪掉、3 天後才回排行榜。
--   ⚠ 跑在新主機的資料庫。前端確認視窗的文字（games/stock.js「現金回到 10,000」）要改成 30,000。可以重複執行。

create or replace function public.stock_reset() returns json
language plpgsql security definer set search_path = public as $$
declare a stock_acct;
begin
  perform stock_advance();
  a := stock_me();
  if a.reset_at is not null and a.reset_at > now() - interval '3 days' then
    return json_build_object('ok', false, 'reason', 'cooldown', 'until', extract(epoch from a.reset_at + interval '3 days')::bigint);
  end if;
  update stock_acct set cash = 30000, hold = '{}'::jsonb, bail = 0, gift = 20000, last_at = clock_timestamp(), reset_at = now(),
    rank_ok_at = now() + interval '3 days', dy = stock_tday(now()), dy_base = 30000, wk = stock_week(now()), wk_base = 30000, ydy = null, ybase = null, ydiff = null
  where user_id = auth.uid();
  delete from stock_trades where user_id = auth.uid();
  update stock_orders set status = 'c', done_at = now() where user_id = auth.uid() and status = 'o';
  return json_build_object('ok', true, 'cash', 30000);
end $$;
revoke all on function public.stock_reset() from public, anon;
grant execute on function public.stock_reset() to authenticated;

select '更新 101：破產重來改成 30,000 🐾' as result;
