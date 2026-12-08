# 連結裝置（手機＋電腦同時登入同一個帳號）需求說明

> **後端回覆（12/9）**：照這份做好了（`supabase/update_104_link_device.sql`＋主機程式），測試 14 項全過（用真的 supabase-js：新裝置 setSession 後 my_couple 一樣、換新憑證正常、舊裝置沒被登出）。跟需求一樣，幾個細節：
> - 碼只存 sha256(碼＋資料庫裡的隨機密鑰)；IP 由主機傳進資料庫，三種防亂猜（uid 5 次、IP 10 次、全站 300 次／10 分鐘）都有。
> - 新裝置輸入後，碼的期限至少延長到 3 分鐘後；舊裝置按允許後至少延長到 2 分鐘後（快到期才輸入也來得及按）。
> - `link_mine` 在舊裝置按允許後就回 `ok`（新裝置還沒拿走也是 ok）。
> - `link_poll` 回 `ok` 時的欄位：`state, access_token, expires_in, expires_at, token_type, refresh_token, user_id, prefs`。
> - **前端發布前，要先確認新主機跑過更新 104、主機程式也更新了**。

給負責主機／後端的人看的。前端由站長那邊做，照這份 API 接。

## 為什麼要做

喵喵小窩沒有帳號密碼，每台裝置一打開就是一個「匿名帳號」。現在換裝置是「邀請碼＋一模一樣的暱稱」重新加入，`join_couple` 會把同名的舊成員刪掉 → **舊裝置被擠掉**，所以沒辦法手機、電腦兩台一起用（使用者回報）。

要做的是：**已經登入的裝置（舊）發一組 6 位數連結碼 → 新裝置輸入 → 舊裝置按「允許」 → 伺服器幫新裝置發一組「同一個 user_id」的登入憑證**。兩台都是同一個人，聊天、遊戲存檔本來就在伺服器，自動同步。

## 流程

```
舊裝置                                   伺服器                         新裝置
link_new(p_prefs) ───────────────▶  產生碼 482913（5 分鐘）
畫面顯示碼＋QR，每 3 秒 link_mine()                                ◀── link_claim('482913', '電腦 Chrome')
link_mine() → {state:'claimed', dev:'電腦 Chrome'}                      每 2 秒 link_poll('482913')
跳「要讓 電腦 Chrome 登入嗎？」                                            → {state:'wait'}
link_approve(true) ──────────────▶  標記通過
                                                                        link_poll → {state:'ok', access_token, refresh_token, …, prefs}
                                                                        前端 setSession → 重新整理 → 就是同一個帳號
```

**一定要舊裝置按「允許」才發憑證**：6 位數可以被亂猜，有這一步，猜中也沒用（舊裝置會看到陌生的裝置名字，按拒絕）。

## API（都是 RPC，`B.rpc` 呼叫；新主機 `rpc-allowlist.json` 要放行 6 個）

全部都要「有登入」（新裝置一打開就有匿名帳號，所以也算有登入）。

### 1. `link_new(p_prefs jsonb)` → `{code, exp}`　（舊裝置）
- 呼叫的人必須是某個小窩的成員（`members` 有這個 uid），不是就回 `{error:'no_member'}`。
- 產生 6 位數字 `code`（000000～999999，用安全亂數），**資料庫只存雜湊**（例如 sha256(code‖伺服器密鑰)），`exp = now() + 5 分鐘`。
- 每個 uid 同時只有一組：新的會蓋掉舊的（舊碼立刻失效）。
- `p_prefs`：要帶到新裝置的設定（前端整理好的 JSON 物件，只有字串值），**最多 16KB**，超過回 `{error:'too_big'}`。可以是 null。
- 同一個 uid 1 小時最多產生 20 次 → `{error:'slow'}`。

### 2. `link_mine()` → `{state, dev, exp}`　（舊裝置每 3 秒問）
- `state`：`'none'`（沒有／過期）、`'wait'`（等人輸入）、`'claimed'`（有人輸入了，`dev`＝對方裝置名）、`'ok'`（已允許，新裝置已經拿走憑證）、`'no'`（已拒絕）。

### 3. `link_approve(p_ok boolean)` → `{ok:true}` / `{error}`　（舊裝置）
- 只能對自己的、`state='claimed'`、沒過期的那組。`p_ok=false` → 狀態變 `'no'`，碼作廢。
- 錯誤：`not_found`（沒有、過期或狀態不對）。

### 4. `link_claim(p_code text, p_dev text)` → `{ok:true}` / `{error}`　（新裝置）
- `p_dev`：前端產生的裝置名（例如「電腦 Chrome」「iPhone Safari」），去頭尾空白、最多 20 字。
- 找到沒過期、`state='wait'` 的碼 → 記下 `claim_uid = auth.uid()`、`dev`，狀態變 `'claimed'`。
- 錯誤：`bad_code`（找不到／過期／已被別人輸入）、`self`（舊裝置自己輸入自己的碼）、`slow`（防亂猜，見下面）。
- **防亂猜**：輸錯（`bad_code`）同一個 uid 10 分鐘 5 次、同一個 IP 10 分鐘 10 次 → `slow`（10 分鐘內都回 slow）。全站 10 分鐘輸錯超過 300 次 → 全部先回 `slow`。

### 5. `link_poll(p_code text)` → `{state}` / `{state:'ok', …}`　（新裝置每 2 秒問）
- 只有 `claim_uid = auth.uid()` 的人問得到，不是的回 `{state:'none'}`。
- `'wait'`：舊裝置還沒按。`'no'`：被拒絕。`'none'`：過期或找不到。
- `'ok'`：舊裝置允許了 → **這時才**發一組新的登入憑證給「舊裝置的 user_id」，回傳：
  ```json
  { "state":"ok", "access_token":"…", "refresh_token":"…", "expires_in":3600, "user_id":"舊的uid", "prefs":{…} }
  ```
  格式跟 `/auth/v1/token` 回的一樣，前端用 `sb.auth.setSession({access_token, refresh_token})`。
- **憑證只發一次**：發完把這組標成用過（之後再 poll 回 `'none'`），`prefs` 也一起刪掉。
- 這支需要在 Node 那邊產生 JWT／refresh token（不是純 SQL），可以在 rpc 路由裡特別處理 `link_poll`。

### 6. `link_cancel()` → `{ok:true}`　（舊裝置按「取消」或關掉視窗）
- 把自己那組作廢。

## 資料表（參考）

```
link_codes(
  uid uuid primary key,        -- 舊裝置（發碼的人），一人一組
  code_hash text not null,
  exp timestamptz not null,
  state text not null,         -- wait / claimed / ok / no
  claim_uid uuid, dev text,
  prefs jsonb,
  created_at timestamptz default now()
)
link_fail(key text, at timestamptz)   -- 輸錯紀錄（uid 或 IP），10 分鐘後清掉
```
不開權限，只能透過上面的函式讀寫。過期 1 天的列可以放進 `meow_tick()` 每小時清一次。

## 其他

- 新裝置原本那個匿名帳號（還沒加入任何小窩）用完就沒用了，可以不管或之後一起清。
- 舊裝置的登入不會受影響（不登出）。兩台都是同一個 user_id：推播訂閱照 endpoint 各自一筆、在線狀態一樣顯示一個人。
- 「邀請碼＋暱稱」換手機的方式照舊保留（手機壞掉、舊裝置不在身邊時用）。

## 前端假資料

`tools/test/harness.js` 有 `link_*` 的假後端（`DB.links`），前端可以先做、先測。
