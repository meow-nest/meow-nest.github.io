-- 喵喵小窩 更新 118：女僕貓（md1～md5）只有站長小窩能用
--   女僕貓是站長自己設計的限定貓，先只給站長小窩（couples.is_owner = true）。
--   其他小窩換成 md1～md5 會被改回原本的貓（新加入的人改成橘貓）。
--   用 pg_get_functiondef 改正式機上的 member_cat_guard，不會蓋掉之後別的更新改過的地方；已經有 md 的就不再改。可以重複跑。
do $$
declare src text;
begin
  src := pg_get_functiondef('public.member_cat_guard()'::regprocedure);
  if position('^md[1-5]$' in src) > 0 then return; end if;
  src := regexp_replace(src, '\n\s*return new;\s*\nend', $b$
  -- 女僕貓（update_118）：只有站長小窩能用
  if new.cat ~ '^md' and (tg_op = 'INSERT' or old.cat is distinct from new.cat)
     and (new.cat !~ '^md[1-5]$'
       or not coalesce((select is_owner from couples where id = new.couple_id), false)) then
    new.cat := case when tg_op = 'UPDATE' then old.cat else 'orange' end;
  end if;
  return new;
end$b$);
  if position('^md[1-5]$' in src) = 0 then raise exception 'member_cat_guard 的內容跟預期的不一樣，沒有改'; end if;
  execute src;
end $$;

select '女僕貓好了（update_118）' as result;
