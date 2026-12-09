# 任務限定「雪之女王喵」：後端需求

前端已經做好（`app.js` 的「任務限定「雪之女王喵」」那段、`pixel.js` 的 `QN_*`）。**後端還沒做之前，前端什麼都不會顯示**（`quest_status` 不存在或回傳不對時，`QS.on = false`）。所以前端可以先發布，後端好了以後畫面就會自動出現。

## 規則

- 每個人自己集，單人小窩也能拿，**一直都能拿**（沒有期限）。
- 集滿 8 片雪花就能領。領了以後，6 種顏色 `qn1`～`qn6` 都能換。
- 只算**上線那天之後**做的事（建議 `2026-12-10 00:00 台灣時間`，寫成常數），以前傳過的訊息不算。

| key | 任務 | 需要 | 怎麼算 |
|---|---|---|---|
| `day` | 來小窩報到 3 天 | 3 | `quest_tick('day')`：每個台灣日期算 1 天（同一天打很多次只算 1） |
| `game` | 玩 3 種不同的遊戲 | 3 | `quest_tick('game', 遊戲id)`：不同的遊戲 id 數。id 只收 `^[a-z0-9]{2,20}$` |
| `play` | 玩遊戲 5 次 | 5 | 同一個 `quest_tick('game', …)`：離上一次「算數的那次」**3 分鐘以上**才 +1 |
| `note` | 寫一張記事 | 1 | `quest_tick('note')` |
| `ledger` | 記一筆帳 | 1 | `quest_tick('ledger')` |
| `save` | 存一次錢到撲滿 | 1 | `quest_tick('save')` |
| `text` | 在聊天室傳 10 則訊息 | 10 | **伺服器自己算**：`messages` 裡 `sender = auth.uid()`、`kind = 'text'`、上線之後的筆數 |
| `sticker` | 傳一張貼圖 | 1 | **伺服器自己算**：同上，`kind = 'sticker'` |

前端呼叫時機：`day` 打開 App 時一次；`game` 進遊戲頁停留 20 秒；`note` 新增記事成功；`ledger` 新增一筆帳成功；`save` 存錢（金額 > 0）成功。前端同一個 task＋ref 20 秒內只送一次。

## API（都要登入，`revoke … from public, anon`、`grant execute … to authenticated`，新主機 `rpc-allowlist.json` 也要加）

### `quest_status()` → json
```json
{ "on": true,
  "p":    {"day":1,"game":0,"play":0,"note":0,"ledger":0,"save":0,"text":3,"sticker":0},
  "need": {"day":3,"game":3,"play":5,"note":1,"ledger":1,"save":1,"text":10,"sticker":1},
  "done": false,
  "got":  null }
```
- `p` 每一項最多回傳到 `need` 的數字就好。
- `done` ＝ 8 項都達到。
- `got` ＝ 已經領的時候是領取時選的顏色 1～6，沒領是 `null`。
- **`on` 一定要是 `true`**，前端看到不是 true 就整個藏起來。

### `quest_tick(p_task text, p_ref text default null)` → 跟 `quest_status()` 一樣的 json
- `p_task` 不認得的直接回傳目前狀態，不要報錯。
- 已經領過（got 有值）就不用再記，直接回傳狀態。
- 建議簡單限流：同一個人 1 秒最多記 1 次（超過就直接回傳狀態）。

### `quest_claim(p_color int)` → json
- `p_color` 不是 1～6 → `{"error":"bad_color"}`
- 還沒全部完成 → `{"error":"not_done"}`
- 已經領過 → `{"ok":true, "color":原本的顏色, "again":true}`
- 成功 → 記下來（例如寫進 `gift_got`，gift = `'qn'`，跟睡衣小貓一樣用 uid 認人），回傳 `{"ok":true, "color":p_color}`

## 防作弊

- `member_cat_guard`：`cat` 是 `qn1`～`qn6` 時，只有**領過的人**（或 `nest_allcats` 的小窩：站長、VIP、allcats）可以用，其他人擋掉。
- `nest_allcats` 的小窩也讓 `quest_status` 回傳的 `got` 有值（例如 1），前端就會顯示 6 種顏色可以換，不用做任務。（可選，不做也沒關係：站長可以自己做任務）
- `text`／`sticker` 是伺服器從 `messages` 算的，改不了；其他幾項是前端回報的，用 API 硬打可以作弊，但只是外觀的貓，可以接受。

## 建議的表

```sql
create table if not exists quest_prog (
  user_id uuid not null,
  task text not null,          -- day / game / play / note / ledger / save
  ref text not null default '',-- day：台灣日期；game：遊戲 id；play：第幾次（或時間）
  at timestamptz not null default now(),
  primary key (user_id, task, ref)
);
-- 領取紀錄：用 gift_got（gift = 'qn'），另外存選的顏色（例如 gift_got 多一欄 val，或另開 quest_got(user_id, color, at)）
```

## 測試

`tools/test/harness.js` 已經有假的 `quest_status`／`quest_tick`／`quest_claim`（`DB.quest`），`page.__noQuest = true` 可以測「後端還沒做」。前端測試 `/tmp/qs.js`（不在倉庫）：記事、記帳、存錢、聊天 10 則＋貼圖、進遊戲 20 秒都會算到，集滿後挑顏色、開箱、換上、設定裡 6 種顏色都正常；後端沒做時首頁、設定都不顯示、沒有錯誤。
