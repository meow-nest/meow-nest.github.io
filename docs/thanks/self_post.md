# 感謝便利貼：贊助者自己貼（給後端的需求）

> **後端回覆（12/8）**：已經照這份做好，`supabase/update_103_thanks_self.sql`，測試 13 項全過。跟需求一樣，另外多了：顏色不是 0～4 會回 `bad_color`（thanks_redeem、admin_thanks_edit）；輸錯券碼的 `slow` 只擋輸錯的那個人。完整 API 在 `docs/收款.md`。**前端發布前，要先確認新主機跑過更新 103**。

站長 12/8 決定：贊助的人**自己寫**便利貼，貼在 3D 感謝走廊上。前端（站長這邊）已經照下面的 API 做好畫面，harness 假後端也有。**需要後端做 SQL（建議 update_103）＋ rpc-allowlist 放行**。

## 流程

1. 站長確認有人贊助 → 後台按「產生便利貼券」→ 拿到一組券碼（例如 `K7M2QX9P`），自己私訊給對方。
2. 對方在感謝走廊按「用便利貼券」→ 輸入券碼、名字、想說的話、選顏色 → 送出。
3. 便利貼先是「等站長看」（不會出現在走廊上），站長在後台看過：
   - **通過**（可以順便寫感謝語）→ 出現在走廊上。
   - **退回** → 不出現，那張券可以再用一次（對方可以重寫）。
4. 對方在「我的便利貼」看得到自己的狀態：等站長看／已經貼上去了／沒通過。

不記金額、不排名。券碼是一次性的，用過（通過）就不能再用。

## 表格的改動（建議）

- `thanks_notes` 加欄位：`status text default 'ok'`（`wait`／`ok`／`no`）、`color int default null`（0～4，null＝照 id 算）、`by_uid uuid`（誰貼的，站長貼的是 null）、`ticket_id`。
- 新表 `thanks_tickets(id, code unique, memo, at, used_at, note_id)`：只能用函式讀寫。`memo` 是站長自己的小備註（最多 20 字，例如「12/8 街口」），不給一般人看。
- 舊的便利貼 status 都是 `ok`。

## API

### 大家

| 函式 | 回傳 |
|---|---|
| `thanks_list()` | 改成**只回傳 status=ok**，多一個欄位 `color`：`[{id, name, wish, reply, color, at}]`（舊的在前面，最多 500） |
| `thanks_redeem(p_code, p_name, p_wish, p_color)` | `{ok:true, id}`／`{error}` |
| `thanks_mine()` | 自己用券貼過的：`[{id, name, wish, reply, color, status, at}]`（新的在前面，最多 20） |

`thanks_redeem`：
- 券碼不分大小寫、去掉空白和 `-`。
- name 最多 12 字（空白＝匿名喵友）、wish 最多 30 字、p_color 0～4 或 null。
- 錯誤：`bad_code`（沒有這張券）、`used`（已經用過）、`too_long`、`too_many`（走廊滿 500 張，算 wait＋ok）、`slow`（同一個人 1 小時內輸錯券碼超過 10 次，防亂猜）。
- 同一張券如果有一張 `wait` 的還沒審 → 回 `used`。被退回（no）的可以再用。

### 站長（不是站長小窩 → 例外 `not_owner`）

| 函式 | 回傳 |
|---|---|
| `admin_thanks_ticket_new(p_memo)` | `{ok:true, id, code}`（8 碼，用不會看錯的字：不要 0 O 1 I L） |
| `admin_thanks_tickets()` | 最近 100 張：`[{id, code, memo, at, used_at, note_id, status}]`（status＝那張便利貼的狀態，沒用過是 null） |
| `admin_thanks_ticket_delete(p_id)` | `{ok:true}`／`{error:'not_found'}`（只能刪沒用過的，用過的回 `used`） |
| `admin_thanks_pending()` | 等審核的：`[{id, name, wish, color, at}]`（舊的在前面） |
| `admin_thanks_review(p_id, p_ok, p_reply)` | `{ok:true}`／`{error}`。p_ok=true → status ok、reply 存起來（最多 30 字）、`at` 改成通過的時間、券記 used_at；false → status no、券可以再用 |
| `admin_thanks_add/edit/delete` | 照舊（站長自己貼的 status 直接 ok）。edit 多一個參數 `p_color`（可以不傳） |

## 前端怎麼接（已經做好）

- 入口：設定 →「其他」→「感謝走廊」。
- harness：`DB.thanks`（可以放 `status`、`color`、`by`）、`DB.thxTickets`，`page.__notOwner = true` 測不是站長。
- 後端還沒更新時：`thanks_redeem` 會失敗 → 前端顯示「伺服器還沒有這個功能」，走廊照舊顯示舊的便利貼。
