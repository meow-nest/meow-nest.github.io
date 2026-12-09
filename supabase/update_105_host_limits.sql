-- 喵喵小窩 更新 105：後台「用量」改成新主機的上限（12/9 站長要求）
--  以前寫死的是 Supabase 免費方案的數字（同時在線 200、資料庫 500 MB）。現在都放在 app_settings，以後改數字不用改函式：
--    online_limit  同時在線上限（admin_online() 回傳的 limit）
--    db_limit_mb   資料庫容量警戒線，單位 MB（admin_stats() 多回傳 db_limit_mb）
--  新主機（Vultr 東京 2 vCPU／4 GB／80 GB SSD）：壓力測試 800 人同時在線 CPU 約一半，所以在線上限抓 1000（後台 75%＝750 人會提醒）；
--  資料庫現在約 60 MB，硬碟還要放每天的備份，警戒線抓 20000 MB。
--  admin_online／admin_stats 是「照主機上現在的版本」改一小段（不整個重寫，以免蓋掉正式機上不一樣的地方），找不到要改的地方會報錯。
--  改數字：update public.app_settings set value = 數字 where key = 'online_limit';（或 'db_limit_mb'）
--  ⚠ 跑在新主機。可以重複執行（數字不會被改回來）。

insert into public.app_settings (key, value) values ('online_limit', 1000) on conflict (key) do nothing;
insert into public.app_settings (key, value) values ('db_limit_mb', 20000) on conflict (key) do nothing;

do $$
declare d text;
begin
  d := pg_get_functiondef('public.admin_online()'::regprocedure);
  if position('online_limit' in d) = 0 then
    if d !~ '''limit'',\s*200' then raise exception '更新 105：admin_online 裡找不到 ''limit'', 200'; end if;
    execute regexp_replace(d, '''limit'',\s*200', '''limit'', coalesce((select value from app_settings where key = ''online_limit''), 200)');
  end if;

  d := pg_get_functiondef('public.admin_stats()'::regprocedure);
  if position('db_limit_mb' in d) = 0 then
    if position('''people_based'', true' in d) = 0 then raise exception '更新 105：admin_stats 裡找不到 ''people_based'', true'; end if;
    execute replace(d, '''people_based'', true', '''people_based'', true, ''db_limit_mb'', coalesce((select value from app_settings where key = ''db_limit_mb''), 500)');
  end if;
end $$;

select '更新 105：新主機的上限 🐾  同時在線 ' || (select value from public.app_settings where key = 'online_limit')
    || ' 人、資料庫警戒線 ' || (select value from public.app_settings where key = 'db_limit_mb') || ' MB' as result;
