-- 唯讀檢查（搬家用）：登入憑證（refresh token）存在資料庫的格式
-- 目的：確認搬到新後端後，舊手機能不能「不用重新登入」。
-- 只輸出欄位名稱、筆數、長度，不會輸出任何 token 或使用者資料。跑完把結果文字貼回來。

select * from (
  -- 1. 三張登入相關表格的欄位（新後端要建一樣的）
  select 1 as 順序, '欄位' as 項目,
         table_name || '：' || string_agg(column_name || ' ' || data_type, '、' order by ordinal_position) as 結果
  from information_schema.columns
  where table_schema = 'auth' and table_name in ('refresh_tokens', 'sessions', 'users')
  group by table_name

  union all
  -- 2. refresh token 有幾筆、還能用的有幾筆
  select 2, 'refresh token 筆數',
         format('全部 %s／還能用 %s／最近 30 天建立 %s',
                count(*), count(*) filter (where not revoked),
                count(*) filter (where created_at > now() - interval '30 days'))
  from auth.refresh_tokens

  union all
  -- 3. token 的長度和字元（判斷是「原文」還是「雜湊過」：雜湊通常是固定 64 個 0-9a-f）
  select 3, 'refresh token 格式',
         format('長度 最短 %s／最長 %s／平均 %s｜只有英數和 -_ 的 %s 筆｜看起來像 64 字雜湊的 %s 筆',
                min(length(token)), max(length(token)), round(avg(length(token)), 1),
                count(*) filter (where token ~ '^[A-Za-z0-9_-]+$'),
                count(*) filter (where token ~ '^[0-9a-f]{64}$'))
  from auth.refresh_tokens where not revoked

  union all
  -- 4. 登入工作階段（session）
  select 4, 'session 筆數',
         format('全部 %s／有到期時間的 %s', count(*), count(*) filter (where not_after is not null))
  from auth.sessions

  union all
  -- 5. 使用者
  select 5, '使用者',
         format('全部 %s／匿名 %s', count(*), count(*) filter (where is_anonymous))
  from auth.users
) x
order by 順序, 結果;
