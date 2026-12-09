# 喵喵小窩・給 Claude 的接手說明

這份是寫給「接手幫站長改網站的 Claude」看的。站長不會寫程式，所有修改、測試、發布都由你做；需要動資料庫時，由你寫 SQL、站長自己貼到 Supabase 執行。

## 站長的習慣（一定要遵守）

- 用**繁體中文（台灣）**回覆，站長用 Redmi 手機看，回覆要短、好讀。
- **發布前一定要等站長說「發吧」**。改好先在本機測試、截圖給她看，說明改了什麼，問她要不要發。
- 有使用者看得到的改動時，順便提一則「更新通知」的文字給她看（她同意才加進 changelog.js）。修 bug、站長後台的改動不用通知。
- 需要跑 SQL 時：把 SQL 放進 `supabase/update_NN_名稱.sql`，推上去後給她 **GitHub 檔案連結**（請她按右上角複製按鈕），和 Supabase 的 SQL 頁面：
  https://supabase.com/dashboard/project/rtwgkdqekhzshuvkoxig/sql/new
  跳出 RLS 警告時，請她按黃色的 **Run without RLS**。**就算是很短的查詢 SQL 也一樣放成檔案、推上去給連結**（站長要用連結複製，不要只給 code block）。查詢檔不要寫進使用者名字，用條件找。
- 如果前端要用到新的 SQL，一定提醒她**先跑 SQL 再讓大家更新**。
- 她很在意好不好看：不喜歡醜、平、粗糙的設計。被退件好幾次時，請她給參考圖照著做。遊戲裡**不要用 emoji 當圖示**，用像素圖（`Pix.icon`、`Pix.sprite`）。
- 誠實說明測試方式：是本機 Postgres ＋ 模擬手機（假後端）測的，不是真的線上資料。

## 安全規則（不能違反）

- **絕對不要**跟站長要 Supabase 的 service_role／secret key、資料庫密碼、任何帳號密碼；她貼給你也不要用、提醒她換掉。
- 這是**公開倉庫**：不要把任何小窩的邀請碼、使用者資料、站長的個人資料（真實名字、真實信箱、電話）寫進檔案或 commit。站長的 GitHub 帳號 `jeanlike-catanddog` 可以公開（README 有寫）。
- **commit 的作者（2026/11/28 起）**：用站長的帳號＋GitHub 隱藏信箱 `jeanlike-catanddog <267549145+jeanlike-catanddog@users.noreply.github.com>`（站長決定公開作者身分，README「作者」有說明）。**不要用她的真實信箱**。11/28 以前的 commit 作者是 Claude，不用改。
- 只推到這個倉庫（meow-nest/meow-nest.github.io）。
- 不要畫任何有版權的角色或品牌。股票遊戲是虛構的、不能做成賭博或成癮的設計。
- VAPID 私鑰不存在任何地方，不要找也不要產生新的覆蓋。

## 網站架構

純前端 PWA，放在 GitHub Pages（main 分支根目錄），網址 https://meow-nest.github.io/ 。後端 **2026/12/8 起是自己架的主機**（`https://meownest-api.duckdns.org`，Vultr 東京，Node.js＋PostgreSQL，跟 Supabase 同樣的網址格式，前端照舊用 supabase-js），見「目前的狀態」第一條。以前是 Supabase（匿名登入 + Postgres + Realtime）。

| 檔案 | 內容 |
|---|---|
| `index.html` | 頁面骨架，載入所有 js/css（網址後面的 `?v=` 由 bump.py 自動產生） |
| `start.js` | 啟動 `App.start()` |
| `config.js` | Supabase 網址和公開金鑰（publishable key 本來就是公開的） |
| `data.js` | 後端包裝 `B`：登入、成員、訊息、遊戲存檔（`B.casState`）、`B.rpc`；`window.__mock` 存在時改走測試用假後端 |
| `app.js` | 主程式：首頁、聊天、設定、站長後台、等級稱號、更新通知、遊戲外框和 `ctx` |
| `pixel.js` | 像素貓 `Pix.sprite(貓, 表情)`、圖示 `Pix.icon`、顏色 `PAL`、特別的貓（博士貓 star、壽星貓 bd1–9、睡衣小貓 pj） |
| `games/*.js` | 每個遊戲一個檔案，用 `App.registerGame({ id, name, desc, mount(el, ctx), unmount() })` 註冊 |
| `gameart.js` | 遊戲大廳的卡片圖 |
| `ime.js` | 內建注音鍵盤（詞庫 `zhuyin.txt`） |
| `changelog.js` | 更新通知（`window.CHANGELOG`，最新的放最上面） |
| `zoom.js` | 大螢幕放大（最先載入，見「目前的狀態」的 RWD）|
| `style.css` | 全部樣式；字型是俐方體11號（`fonts/Cubic_11.woff2`），「畫」字另外用 `fonts/cubic_fix.woff` 補 |
| `sw.js` | Service Worker 快取，版本號 `meow-pub-vNNN` 由 bump.py 加一 |
| `about.html` | 網站聲明 |
| `supabase/` | `setup.sql` + `update_NN_*.sql`，`all.sql` = 全部依序合在一起 |
| `tools/bump.py` | 發布前跑，更新檔案版本號 |
| `tools/test/` | 本機測試工具（見下面） |

小窩模式：`couple` 情侶、`bestie` 閨蜜、`bro` 兄弟、`family` 家人（最多 6 人）、`solo` 單人。遊戲用 `ctx.partner()` 拿對方，家人模式會切換對象。

遊戲裡常用的 `ctx`：`me`、`partner()`、`sprite`、`icon`、`SFX`、`toast`、`esc`、`getState(game)`、`update(game, fn)`（樂觀鎖寫存檔）、`onState(game, cb)`（即時同步）、`rpc(fn, args)`、`notifyPartner(text)`、`mode()`。

## 資料庫

- 每個人用匿名登入，`members(user_id, couple_id, name, cat)` 記錄誰在哪個小窩；`my_couple()` 回傳目前登入者的小窩。
- 表格都開了 RLS，大部分寫入都透過 `security definer` 的函式（RPC），函式裡自己檢查 `auth.uid()`／`my_couple()`。新函式記得 `revoke ... from public, anon` 再 `grant execute ... to authenticated`。
- `game_state(couple_id, game, version, state)` 是遊戲共用存檔，用 `cas_state()` 寫（版本號比對）。**每份存檔上限 20KB**，會一直累積的資料（例如星星罐 `star_jar`）要另外開表格。
- 有防作弊的 trigger（例如 `member_cat_guard` 檢查特別的貓有沒有資格用、`lv_week_track` 記每週升級）。
- 站長小窩是 `couples.is_owner = true`，前端會顯示站長後台。

### 加新的 SQL

1. 新檔案 `supabase/update_NN_名稱.sql`，NN 接著目前最大的號碼（目前到 **105**）。開頭用中文註解說這次做什麼。要能重複執行（`if not exists`、`create or replace`）。
2. 加進 all.sql：`printf '\n' >> supabase/all.sql && cat supabase/update_NN_名稱.sql >> supabase/all.sql`
3. 先在本機 Postgres 測過，再推上去給站長連結。

## 發布流程

```bash
python3 tools/bump.py          # 更新 ?v= 和 sw.js 版本
git add -A
git -c user.name="jeanlike-catanddog" -c user.email="267549145+jeanlike-catanddog@users.noreply.github.com" commit -m "做了什麼（中文）"
git push origin main           # GitHub Pages 約 1 分鐘後更新
```

更新通知：在 `changelog.js` 的 `window.CHANGELOG = [` 下一行插入
`{ id:"新的id", date:"2026/11/20", icon:"star", title:"標題", items:["重點一","重點二"] },`
（id 不能重複；icon 用 `Pix.icon` 有的名字）。

## 本機測試

環境需要 Node + Playwright（`npm root -g` 裡有 playwright）、Python、PostgreSQL。

1. **開網頁伺服器**（在倉庫的上一層）：`python3 -m http.server 8765 --directory ..`
2. **模擬手機**：`NODE_PATH=$(npm root -g) node tools/test/example.js` —— 兩個瀏覽器分別開小窩、加入，截圖到 `/tmp`。`tools/test/harness.js` 是假後端（`DB` 物件），邀請碼固定 `AB12CD`。問卷、通知的彈窗可以用 `document.querySelectorAll('.careModal').forEach(m=>m.remove())` 關掉；被蓋住的按鈕用 `page.evaluate(()=>el.click())` 點。
3. **測 SQL**：
   ```bash
   service postgresql start
   su postgres -c "createdb t"
   su postgres -c "psql -q -d t -f tools/test/pg_stub.sql"   # 假裝 Supabase 的 auth、storage
   su postgres -c "psql -q -d t -f supabase/all.sql"         # pg_cron 那幾行報錯可以忽略
   ```
   （檔案要放在 postgres 讀得到的地方，例如先 `cp` 到 `/tmp` 再 `chmod 644`。）
   在 SQL 裡用 `select set_config('t.uid', '<uuid>', false);` 假裝某個人登入（uuid 要先 `insert into auth.users(id)`）。
   測試頁面設定 `page.__pg = '<uuid>'` 時，harness 會把 rpc 直接打到本機 Postgres 的資料庫 `t`。
4. 截圖給站長看效果，手機尺寸 390 寬。

## 兩個 Claude 一起改（很重要）

站長會用兩個 Claude 帳號輪流或同時改這個網站，所以：

- **開始改之前先 `git pull`**，看 `git log --oneline -10` 知道另一個 Claude 最近做了什麼。不要假設倉庫還是你上次看到的樣子。
- **新的 SQL 號碼用倉庫裡最新的那個 +1**（看 `ls supabase/`），推之前再 pull 一次確認號碼沒被用掉。
- **推之前**：`git pull --rebase origin main`，有衝突就自己解決並重新測試，不要蓋掉另一個 Claude 的改動。
- 有衝突、或發現另一個 Claude 改壞東西時，先跟站長說明，不要自己大改別人的功能。
- 做完一件事，在 commit 訊息寫清楚（中文），另一個 Claude 才看得懂。
- 每次發布後，把下面「目前的狀態」更新一下（例如最新的 SQL 號碼、正在進行的事）。

## 目前的狀態（2026/11/28）

- **分工（2026/12/8 起）**：前端（畫面、app.js、games/、style.css）由站長那邊設計；**後端（新主機的 API＋資料庫）由幫站長架主機的人負責**。前端需要新資料時，後端先做好 SQL（`supabase/update_NN_*.sql`，在新主機跑）＋新主機 `rpc-allowlist.json` 放行＋`tools/test/harness.js` 假資料，把 API 寫在下面這份狀態裡，前端照著接。
- **感謝便利貼（update_100，12/8，後端好了、前端還沒做）**：贊助感謝名單，不記金額。表格 `thanks_notes`（只能用函式讀寫）。API（都用 `ctx.rpc`／`B.rpc`）：
  - `thanks_list()` → `[{id, name, wish, reply, at}]`（舊的在前面，最多 500 張；有登入的人都能看）
  - `admin_thanks_add(p_name, p_wish, p_reply)` → `{ok:true, id}`／`{error}`
  - `admin_thanks_edit(p_id, p_name, p_wish, p_reply)` → `{ok:true}`／`{error}`
  - `admin_thanks_delete(p_id)` → `{ok:true}`／`{error}`
  - 限制：name 最多 12 字（空白＝「匿名喵友」），wish（贊助者的祝福）和 reply（我們的感謝語）各最多 30 字，前後空白會去掉。錯誤：`too_long`、`not_found`、`too_many`（滿 500 張）；不是站長小窩呼叫 admin_* 會丟例外 `not_owner`。
  - harness 假後端也有（`DB.thanks` 可以先放資料；`page.__notOwner = true` 測不是站長）。
  - 前端製作說明：`docs/thanks/README.md`。
  - **贊助者自己貼（update_103，12/8，後端好了、新主機要跑）**：需求 `docs/thanks/self_post.md`。thanks_notes 多 status（wait/ok/no）、color（0～4／null）、by_uid、ticket_id；`thanks_list` 只回通過的、多 color。新 API：`thanks_redeem`／`thanks_mine`、`admin_thanks_ticket_new`／`tickets`／`ticket_delete`／`pending`／`review`；`admin_thanks_edit` 多可省略的 `p_color`。券 8 碼（沒有 0 O 1 I L，用 gen_random_uuid 產生）；輸錯券碼 1 小時 10 次 → `slow`（`thanks_redeem_fail`）；顏色超出範圍 → `bad_color`。完整說明 `docs/收款.md`。
- **贊助的付款方式（update_102，12/8，後端好了、前端還沒做）**：收款碼／收款連結存在資料庫 `pay_methods`（不放公開倉庫，撤掉能真的刪掉、換碼不用發布）。不存圖片，存 QR code 的「內容文字」，前端自己畫成 QR code。API：`pay_list()` → `[{id, label, qr, url, note}]`（只列開著的、照 sort 排，有登入都能看）；站長：`admin_pay_list()`（多 on、sort、at）、`admin_pay_save(p_id 或 null, p_label, p_qr, p_url, p_note, p_on, p_sort)` → `{ok,id}`／`{error}`、`admin_pay_delete(p_id)`。限制：label 1～12 字、qr ≤1000、url 空白或 `https://` 開頭 ≤500、note ≤40、最多 10 個；錯誤 `empty`／`too_long`／`bad_url`／`not_found`／`too_many`、非站長例外 `not_owner`。harness：`DB.pay`。前端製作說明：`docs/pay/README.md`；贊助 API 一覽（付款方式＋感謝便利貼）：`docs/收款.md`。
- **連結裝置（update_104，12/9，後端好了）**：需求和 API `docs/link_device.md`。`link_new`／`link_mine`／`link_approve`／`link_claim`／`link_poll`／`link_cancel`；表 `link_codes`（碼只存雜湊，`link_secret`）、`link_log`（發碼次數、輸錯）。`link_poll` 在資料庫建 session＋refresh token，**主機 `server/src/rpc.ts` 特別處理**：簽 access token、拿掉 session_id；IP 由 `withUser(..., req.ip)` 放進 `t.ip`（`link_ip()`）。只能在新主機用。
- **後台用量改成新主機的上限（update_105，12/9，後端好了）**：新主機 Vultr 東京 2 vCPU／4 GB／80 GB SSD；壓力測試 800 人同時在線 CPU 約一半。數字都在 `app_settings`：`max_couples` 4000（`supabase/set_max_couples.sql`）、`online_limit` 1000（`admin_online()` 的 `limit` 改讀這個）、`db_limit_mb` 20000（`admin_stats()` 多回傳 `db_limit_mb`）。**前端要改**：後台「用量」資料庫那行改用 `st.db_limit_mb`（沒有時照舊 500），「可以考慮升級 Supabase 方案」那句改掉。harness 的 adminStats 也有 `db_limit_mb`。改數字：`update app_settings set value = N where key = '…'`（在新主機跑）。
- **即時遊戲調回原本速度（12/9 晚上，沒有 SQL）**：新主機沒有每月即時訊息／日誌額度，只看 CPU 和網路（後端：每個遊戲每秒不要超過 10 次，家人模式乘人數）。一起煮飯位置 150ms／快照 450ms、划船 140ms、守護小窩 220ms、你畫我猜存檔停筆 0.4 秒／最多 1.5 秒（還是一批一批存）。後台用量：資料庫上限讀 `st.db_limit_mb`、在線快滿的提醒不再說升級 Supabase。備份：新主機每天凌晨 4 點備份、留 14 天（後端說會再加一份存到主機外面）。
- **防 XSS（12/9 晚上，沒有 SQL）**：CSP 的 script-src 只放行 `https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2`（以前整個 jsdelivr 都行，被塞 HTML 時可以用 iframe srcdoc 載入別的 jsdelivr 程式）。**以後要從 CDN 載別的程式，要把那個網址加進 index.html 的 CSP**。記事本 `okN`（id 只留英數、顏色要是 #色碼）、記帳 `okRow`／`norm`（id、人、金額先整理）。存檔是兩個人都能寫的，**放進 HTML 屬性（data-id、style）的存檔值也要 esc 或先整理**。測試：`/tmp/xssfuzz.js`、`/tmp/xssall.js`（不在倉庫）把名字、訊息、存檔塞 `"><i data-xss>`，看畫面有沒有出現 `[data-xss]`。
- **iPhone／Android 排版的喵喵風（12/9 晚上，沒有 SQL）**：鍵盤設定選像 iPhone／像 Android 後，「外觀」＝喵喵風（預設）／手機淺色／手機深色（`mw_kbdark`＝meow／light／dark，舊的 auto 當 meow）。喵喵風 `body[data-kbstyle]`＝`ios-meow`／`android-meow`：只借排版（ime.js `KS()` 看前半），外觀照喵喵（`SKIN()`、app.js `kbLook()`／`kbMeowSkin()`，配色、照片、框線、動畫都能用）。style.css 手機外觀的規則都排除 `$="-meow"`。
- **股市破產重來改成 30,000（update_101，12/8，後端好了）**：`stock_reset` 現金 30000＝本金 10000＋紅包 20000（`gift = 20000`，總損益、排行照舊扣紅包），回傳多 `cash`。**前端要改**：`games/stock.js` 確認視窗「現金回到 10,000」改成 30,000。
- **搬離 Supabase（2026/12/8 00:00）**：`config.js` 的 `API_URL` 填了新主機，`data.js` 用 `cfg.API_URL || cfg.SUPABASE_URL` 建立 supabase-js；`index.html` 的 CSP 加了新網址（https 和 wss）。新主機的程式在 `server/`（**不在這個公開倉庫**，由幫站長架主機的人保管），SQL 照舊寫在 `supabase/update_NN_*.sql`：**以後的 SQL 要跑在新主機的資料庫**（站長不能再用 Supabase SQL 頁面改正式資料，要請架主機的人在主機上跑），Supabase 只剩舊資料。新增前端會呼叫的 RPC 時，新主機的 `rpc-allowlist.json` 也要加。推播金鑰換新（站長選「自動重新訂閱」：`subscribePush` 發現舊金鑰就退訂再訂）。照片／語音上傳在新主機預設關閉（跟 Supabase 一樣沒有 bucket）。Supabase 搬家時跑了 `move_freeze.sql`（擋使用者寫入、暫停排程、搬家公告），要回到 Supabase 時跑 `move_unfreeze.sql`；新主機到 12/22 前會幫舊版 App 的登入憑證問 Supabase 接回帳號。Supabase 至少留到 12/22。
- 最新的 SQL 是 update_65（貓貓股市多 8 家公司，共 24 家：`stock_defs`、`stock_meta` 兩個函式要一起加；前端 `games/stock.js` 的 `CO`、`INFO` 也要加）。update_64（定時訊息）站長已經跑過。站長說過 11/22（日）回來繼續更新。
- 隨機配對（update_66＋67，11/21）：所有小窩（67 拿掉只限單人，不會配到同一個小窩的人）在「跟朋友一起玩」可以隨機配對其他小窩的人（`party_match`，遊戲 `MATCH_GAMES`：gomoku、pool、chess、banqi、battleship；不開放要打字的遊戲）。配對房間 `party_rooms.pub = true`：名字存成 `party_anon()`（喵友＋4 碼），看不到真名、不能用房間碼加入、有人離開整間關掉。只能用固定短句 `QP`（廣播 `{qp: 索引}`，不能自己打字）。檢舉 `party_report` → `party_blocks` 封鎖（使用者在「我檢舉過的喵友」可以解除：`party_my_blocks`／`party_unblock`）＋`party_reports` 紀錄＋寄到回報信箱「【配對檢舉】」。站長後台「配對檢舉」（`admReports`、`admin_party_reports`）看被檢舉次數，可以禁止配對（`party_bans`、`admin_party_ban`，update_68）。大廳最上面「現在在等連線的喵友」（update_69：`party_waiting` 每 5 秒、`party_meet(房間)` 直接一起玩、共用條件 `party_can_meet`；前端 `ptWaitTick`／`ptWaitPaint`／`ptMeet`）。等待中前端每 4 秒 `party_mine`（順便更新 last_at，超過 30 秒沒更新的房間不會被配到；update_70 起還會自動搬進更早在等同一個遊戲的房間，修兩個人同時按各自等的問題），等待畫面下面也列出其他在等的喵友。房間遊戲也多了五子棋、西洋棋、暗棋、海戰（`PARTY_GAMES`、`party_games()`）。
- **全站飄屏「有喵友在等配對」（update_75，11/22）**：伺服器用 `realtime.send` 發到私人頻道 `meow-lobby`（大家只能收聽：policy `meow_lobby_read`，沒有寫入權限）。`party_members` insert/delete trigger `party_lobby_trg`、`party_rooms` delete trigger `party_lobby_gone`；事件 `w`＝在等（room、game、匿名 name、cat、`c`＝小窩 id 的 sha256 前 12 碼，前端用來不顯示自己小窩的人）、`x`＝結束。`party_announce`：同一位 3 分鐘最多說一次、全站 30 秒最多說一則（看 `party_rooms.ann_at`，`party_mine` 會呼叫，所以被擋下的人之後會輪到）；`x` 只發給說過的房間。前端每 90 秒最多跳一次（`lobPop`），飄屏顯示「還有N位」；設定「其他」有「配對提醒 開／關」（`mw_lobOff`）。前端 `B.lobbyConnect`（資料庫沒更新時試 3 次就放棄）、`lobbyMsg`／`lobbyPaint`、`#ptBan`：第一次顯示 25 秒；在「跟朋友一起玩」頁、觀戰、自己在房間裡時不顯示；按「一起玩」→ `PT.pendMeet` → 到 party 頁自動 `ptMeet`。測試用假後端可以 `window.__lobby('w', {...})`。
- 股市全站紅包（update_76，11/22）：每個股票帳戶現金 +20000（站長說自己輸很慘又沒作弊，獎勵大家），`stock_gift_log` 記住發過了不會重複；`wk_base`／`dy_base` 一起加，不算賺到的。以後要再發紅包就照這個寫法換一個 id。update_77：`stock_acct.gift`（拿過的紅包），總損益（前端 `pnl` 扣 `S.gift`）和總排行（`stock_status` 的 profit 扣 `v.gift`）都不算紅包；破產重來 `stock_reset` 會把 gift 歸零。以後再發紅包要記得 `gift = gift + 金額`。
- 股市 30 家（update_78，11/22）：再加 6 家 WHSK 鬍鬚雷達（科技）、STAR 喵星經紀（娛樂）、TAI 鯛魚燒烘焙（吃喝）、BUS 毛毛巴士（交通）、GYM 呼嚕健身房（健康綠能）、LUCK 招財小判證券（金融），連動關係也加了；harness 假後端也加了。
- 貓貓股市產業分類＋事件連動（update_71）：`stock_sector(sym)` 7 類（前端 `SEC`，兩邊要一致）、`stock_links()` 上下游／對手關係。`stock_advance` 每分鐘先決定公司新聞，再算連動 `adj`；產業新聞約 1/2400 每分鐘。新聞編碼：產業新聞 `sym='S:類別'`、k=50~52；連動新聞 k=100+來源公司序號*2+(對手?1:0)（序號＝`stock_defs` 順序＝前端 `ALL`）。新增公司時，`stock_defs`、`stock_meta`、`stock_sector`、前端 `CO`／`INFO`／`SEC` 都要加，而且只能加在最後面（序號不能變）。
- 股票帳戶搬家（update_72，11/21）：同小窩同暱稱重新加入（換手機）時，`stock_member_gone`（members 刪除前存到 `stock_move`）＋`stock_member_back`（加入時 `stock_merge_into` 接回／合併）。已經被刪掉的帳戶：站長在 SQL 頁面跑 `select stock_restore_lost('舊帳號前8碼','暱稱')`，照還留著的 stock_trades（30 天）算回來（救濟金沒有交易紀錄，算不回來）。這個呼叫有使用者名字，不放進倉庫，用 code block 給。update_73：合併後現金是負的（新舊帳戶都花了本金）時 `stock_fix_cash` 從最新的買進照原價退回，`stock_fix_negative()` 一次修全部。
- 家人模式觀戰（11/21，沒有 SQL）：首頁 `#famLive`「家人正在玩」（`famLiveLoad` 每 15 秒，`B.liveGames` 直接讀 game_state 最近 20 分鐘有動的 `遊戲:uid前8碼-uid前8碼`），`WATCHABLE` = gomoku、chess、banqi、pool（海戰有藏的資訊不開放）。路由 `#watch` → `viewWatch`：觀戰 ctx 用 A 的角度（`me` 換成 A、`update` 全部回 null、`#gArea.watching` 擋點擊、藏 `.btn`），用 MutationObserver 把「你」換成名字。「加油」用 `B.bcast({t:"famCheer", to:[A,B]})`。家人在玩可觀戰的遊戲時（`ctx.update` 會呼叫 `famAnnounce`），聊天室貼 kind `watch` 的訊息（media 是 JSON `{k,g,a,b}`），沒在玩的人有「去觀戰」按鈕（`famWatchOpen`）；同一組同一個遊戲 30 分鐘一則。站長的「遊戲」頁（route `games`）也會顯示 `#famLive`。對局中所有頁面最上面有浮動通知 `#famBan`（`famLivePoll` 每 15 秒，`B.liveGames` 會一起拿 `win:state->win`；有 win 就算結束、30 分鐘沒動也消失；×收起那一局 `famBanHide`）。可觀戰的遊戲都用 `state.win` 表示分出勝負。
- **家人「邀請一起玩」（11/29，沒有 SQL）**：家人模式雙人遊戲（`PAIR_GAMES`、沒開全家一起玩）上方有 `#bFinv`「在聊天室邀請家人一起玩」（`finvCan`／`finvSend`，同遊戲 60 秒一次）→ 貼 kind `watch` 訊息，media `{inv:id, g, a:邀請的人, at}`。誰搶到記在共用存檔 `faminv`（`{v:{id:{g,a,b,at}}}`，cas 比對，最多 30 筆），`finvJoin`：搶到 → 換 buddy 進遊戲；被搶走 → WATCHABLE 就去觀戰（`finvKey`），不能觀戰就 toast。邀請的人 `finvCheck`／`finvGotJoin`（`mw_finvDone` 記處理過的，App 關著被加入下次打開也會跳）自動換成跟 ta 玩。30 分鐘過期（`FINV_TTL`）。`finvWatch()` 在 room 載入後、聊天 drawList、遊戲頁都會呼叫。**famAnnounce 改成收到對方下一步（state 事件、版本比快取新）才貼**，只打開遊戲不貼；有邀請那則就不重複貼。
- **家人全家打卡（11/29，沒有 SQL）**：家人模式的早安晚安改成全家一起（`famGreeters(k)`＝那天已經加入的家人，用 members.created_at；`dayDone`、`sayGreet` 的 completed 在 isFam 時改成全家都說了；卡片 `famDailyCard`＋`.dyF`）。其他模式照舊兩個人。存檔還是同一份 `daily`。
- 家人「全家一起玩」（11/21，沒有 SQL）：`FAM_ALL` = draw、bingo、fishing，家人 3 人以上時遊戲上方有切換（`famAllOn`，記在 sessionStorage `mw_famAll_遊戲`）。`famAllCtx(遊戲)`：存檔用 `遊戲:fam`（釣魚是 `fishrace:fam`，圖鑑照舊存 `fishing`）、`players()`＝在場的家人（`famHere`，大家每 4 秒 `B.bcast({t:"famHere",to:"__fam"})`，12 秒沒收到就算離開）、`partyHost()`＝在場 uid 最小的、`onMembers`、`broadcast` 加 `famg`。draw 用 `ctx.party` 的多人版；bingo 的 players 可以 3～6 人（`cleanG` 允許最多 6、`winners` 陣列、輪到的人離開會跳過）；fishing 是同時開始 60 秒比賽（`fishrace` 存 round/start/players/scores/done，即時分數用廣播 `{fsr, sc}`）。晚到的人：bingo 可以觀戰（`mode = "watch"`、`watchView`）或中途加入（隨機卡、已喊號碼算數，最多 6 人，非玩家看不到「重新開一局」）；fishing 比賽開始 50 秒內可以中途加入（`#fsLate`），旁觀時大廳顯示即時分數。
- **股東小故事（11/24）**：故事內容不放倉庫（站長自己保存）。新公司（MAIL 之後 14 家）原本沒有故事 → 「故事書打不開」。補法：站長私下跑 `stock_story_more.sql`（不在倉庫）：原本的函式改名 `stock_story_orig`，新的 `stock_story` 先問原本的、沒有才查表 `stock_story_more(sym,i,txt)`（不開權限）。**以後加新公司要在 stock_story_more 補兩篇**（給站長私下跑，不要 commit 故事）。唯讀檢查 `supabase/check_stock_story.sql`。
- **貓貓的一生（update_82，11/24）**：`games/catlife.js`（id `catlife`，`solo:true`）。人生模擬：選花色、名字、出身（`ORIGIN` 家貓／流浪／店貓／農場），每歲一個事件（`EV`：階段 k/y/a/s/*、條件旗子、選項效果字串 `h+5 j-3 +旗子`，有機率的選項）＋生日 `MILE`；`ageUp` 老化和死亡機率，最多 30 歲。`window.__catlifeSim(n,"best")` 模擬平均壽命（隨便選約 17 歲、好好選約 20 歲）。玩到一半存在 localStorage `mw_catlife_run`。存檔 `game_state` 遊戲 `catlife`：best（月數）、score、plays、lives（每人最近 5 隻）。排行 `catlife_rank()`、防作弊 trigger `catlife_guard`（≤371 個月、≤999 分、玩一局才能更新）。更多事件在 `games/catlife_more.js`（`window.CATLIFE_MORE`，要在 catlife.js 前面載入），**新事件加在那個檔案最後面**（存檔記的是事件序號）。條件可以用 `rare`（比較少出現），結果文字可以是陣列（隨機一句）。故事旗子：leg 舊傷、rival 宿敵、famous 網紅、baby 家裡寶寶、granny/gang 流浪線、sheep/hero/model/bird/elder 等。共 172 種（11/24），一生不會重複。
  - **第二版（11/26）**：載入順序 `catlife_more.js` → `catlife_data.js`（`CATLIFE_TAL` 27 種天賦 r0/1/2、`CATLIFE_JOBS` 8 種職業×4 級、`CATLIFE_END` 13 種結局（hid＝隱藏，越前面越優先）、職業事件和隱藏路線事件 push 到 CATLIFE_MORE 後面）→ `catlife_art.js`（`ClArt.scene(地方, 季節, 時間)` 80×40 像素 SVG 場景：home/stray/shop/farm/star；`TAL_IC` 天賦圖示）→ `catlife.js`。出生：基本資料 → 抽 10 選 3 天賦（重抽一次）→ 分配 20 點。每年：事件（選項旁圓點＝影響的屬性）→ 活動 2 點（`ACTS`／`doAct`：玩耍、睡、學、陪伴、運動、看醫生、探險、工作、找工作、退休）。關係 `run.rel`（owner/friend/mate/kid，好感度 a，`syncRel` 從旗子產生、每年 -4）。傳承：結局有孩子可接著玩（`heirTal` 選家傳天賦，`gen`）。`+jp` 效果＝職業表現 +30。九命 `revive`（30 歲不能復活）。`run.hi` 大事記。圖鑑存在 game_state `catlife.col[uid]`（t 天賦、e 結局、b 稱號、j 職業最高級）。結局相簿 `saveAlbum` 用 canvas 存 png。樣式全在 `.clRoot`（mount 時加在 el 上），像素外框用四邊 box-shadow。舊存檔 `norm()` 會補欄位。平衡：`__catlifeSim(n,"best")` 隨便玩約 18 歲、認真約 20 歲。
  - **造型＋階級（11/26）**：`catlife_art.js` 後半段 `ClArt.catSvg(run, 表情)` 把披風＋貓＋配件合成一張 SVG（場景、相簿、存圖都用它）。階段造型：小貓蝴蝶結、年輕領巾（顏色看出身）、成年鈴鐺項圈、老貓眼鏡＋毛線帽（黑貓金框）。`ClArt.tierOf(run)` 0～4：平民／銅星（7 歲、工作、收養、當爸媽）／銀月（13 歲、升職 2 次、網紅）／金冠（18 歲、職業最高、英雄）／彩虹傳說（24 歲或隱藏路線），`TIER` 名字顏色；銅銀胸章、銀/皇家披風、金冠、彩虹光（CSS `.clCat.t4`）。升階那年跳「升階！」、記進大事記；點名牌的階級會說下一階怎麼升。**注意：sprite 的像素座標比看起來低 1 格**（眼睛在 y8~9），配件位置照 `outfit()` 裡的數字調。
  - **長壽＋排行榜稱號（update_86，11/26）**：`MAX_AGE = 38`（guard 上限 467 個月），新結局 `immortal` 不老喵仙（32 歲）。階級門檻 8/15/21/28 歲。`ClArt.LTITLE`／`ltOf(月數)` 7 級壽命稱號（喵生新手…不老喵神），排行榜和相簿用 app.js 的 `ctx.ttlBadge(t, 名字, 小字, sm)`（跟等級排行榜同一套稱號牌，t 0~11，40＝大翅膀），對應 `LT_T = [1,3,5,7,10,11,40]`。新紀錄時存 `bt[uid] = {c 花色, t 階級, e 結局}`，`catlife_rank` 回傳 bc/bt/be（guard 沒破紀錄時 bt 會還原）。harness 用 `page.__clRank` 假排行。
- **緊急公告跑馬燈（11/29）**：`notice.json`（放在網站根目錄，不經過資料庫，伺服器卡也看得到）`{"on":true,"id":"…","text":"…"}`。app.js `noticeLoad()`（開 App、每 2 分鐘、切回畫面時讀，`cache:no-store`，sw.js 不快取它）→ 最上面 sticky 黃色斜紋 `#emNotice` 跑馬燈。**要關掉：把 on 改成 false 推上去就好，不用 bump、不用發更新通知**；要換文字也是改 text。11/29 晚上因為 Disk IO 額度快用完（網站很卡）打開，update_91（members 索引＋股市K線快取）請站長跑了。
- **省電模式（11/29）**：`notice.json` 加 `"lite": true` → app.js `LITE.on`（`liteGate(key, ms)`、`LF()`＝3 倍），背景自動問伺服器的頻率變慢 3 倍：配對 `PT.poll`／`ptWaitTick`、家人正在玩 `famLiveLoad`／`famLivePoll`、後台自動更新、遊戲斷線備援 `watchT`、`touchSeen`；股市 `games/stock.js` 用 `window.__lite()` 改成 3 分鐘自動更新。**恢復：把 lite 改成 false（或拿掉）推上去就好，不用 bump**。平常的頻率也調省了：後台 3 分鐘、touchSeen 5 分鐘、家人正在玩 20～30 秒。
- **站長後台發緊急公告（update_92，11/29）**：`site_notice`（只有 id=1 一列，大家可讀）＋`admin_notice_set(on, text, lite)`。後台最上面 `#admNotice`（`admNotice()`、範本 `NT_TPL`）。前端 `noticeLoad(force)` 先讀 notice.json，再讀 `B.siteNotice()`（約 4 分鐘一次、省電 12 分鐘，站長發布時 force），資料庫的公告優先、lite 兩邊任一個開就省電。notice.json 現在是 on:false，留著給「資料庫完全連不上」時用。後台的公告框 `#admNotice` 是可收合的 admFold（`data-fold="notice"`，標題顯示公告中／省電中／關著）；使用者那邊的跑馬燈沒有 ×（11/30 加過又拿掉，站長要它一直顯示）。
- **Disk IO（11/29）**：免費方案硬碟讀寫額度用完會被壓速到很慢。`supabase/check_io.sql`（最吃 IO 的查詢和表格）、`check_gamestate.sql`（哪個遊戲存檔改寫最多）都是唯讀檢查。最新的 SQL 是 update_97（96 站長 11/30 晚上 8 點就跑了）。
- **背景暫停連線（11/30，沒有 SQL）**：省即時訊息額度（11 月用了 289 萬／200 萬、日誌 1.83／1 GB，12/22 起還超過會被限制；站長是學生不能升級付費，要靠省）。App 切到背景 30 秒後 `B.sleep()`（移除小窩頻道 `B._ch` 和全站頻道 `B._lch`；通話中 `CALL`、房間裡 `PT.room` 不斷），回來 `B.wake()` 重新連 → SUBSCRIBED → `resync()` 補訊息／存檔／成員。推播不受影響。
- **即時頻道重連風暴修正（11/30，沒有 SQL）**：專案設定「只允許私人頻道」，以前小窩頻道私人連線逾時會退回一般頻道 → 被拒絕（Logs 裡的 `PrivateOnly`）→ 3 秒後再試，伺服器慢時一直循環。現在 `B.connect` 只用私人頻道，失敗就退避重連（`B._rtBack` 3 秒起倍增、最多 60 秒、±30% 隨機）；`partyConnect` 的退避記在 `B._pBack`（最多 30 秒，同一條頻道只排一次重連）。
- **問卷不要一進來就跳（11/30，沒有 SQL）**：`maybeSurvey()` 先看自己在 `members` 的 `created_at`，加入滿 3 天才會問（其他條件照舊：填過、拒絕 2 次、今天問過、站長不問）。
- **被登出變新帳號的接回工具（update_93，11/30）**：11/30 凌晨伺服器卡，有人登入憑證換新失敗被登出 → 變新的匿名帳號 → 用同暱稱重新加入（`join_couple` 會刪掉同名舊成員）→ 收集冊對不上。`user_merge_candidates(小時)`（用 messages 的 name＋sender 找同小窩同暱稱、已經不是成員的舊帳號）、`user_merge(舊, 新)`（game_state 的 key 和內容把舊 uid／前 8 碼換成新的，同層兩個都有時以舊的為主，家人雙人遊戲 key 重新排序；訊息、提醒、定時訊息、股票合併、生日、打字、問卷、簽到…；被蓋掉的新存檔備份在 `user_merge_log`）、`user_merge_recent(小時)`（只有一個舊帳號的才自動接）。都沒開權限，站長在 SQL 頁面跑：`check_user_merge.sql`（唯讀）→ `run_user_merge.sql`。
- **小窩上限只算有在用的（update_94，11/30）**：`app_settings.max_couples`（1500）以前連「還在等另一半」的小窩都算。現在 `limit_couples` 用 `nest_active_count()`＝單人小窩＋2 人以上的小窩；`admin_stats` 多回傳 `active`，後台「用量」顯示「有在用的小窩 N / 上限」＋「還在等另一半的 N 個不算進上限」（沒有 active 時照舊用 total）。
- **即時更新改成資料庫主動廣播（update_95，11/30）**：以前 `B.connect` 用 postgres_changes 盯 messages／game_state／members（房間盯 party_rooms／party_members），人一多 Realtime 要幫每支手機檢查每筆變動 → 11/30 凌晨資料庫記憶體爆。現在這 5 張表有 AFTER trigger（`rt_couple_bc`／`rt_party_bc`）用 `realtime.send(payload, "db", "couple-小窩id" 或 "party-房間id", true)` 廣播，payload `{t:"msg", r:整筆訊息}`／`{t:"st", g, v, s}`／`{t:"mem"}`（房間 `{t:"st", v, s}`）。前端 `B.rtDbCheck()` 呼叫 `rt_db_ver()`，有就聽 broadcast event `db`，沒有（或問不到）就照舊 postgres_changes。**新增要即時同步的表格時，也加一個這種 trigger，不要再用 postgres_changes**。等大家都更新幾天後，可以把這 5 張表從 `supabase_realtime` publication 拿掉（還沒做，拿掉後舊版手機就收不到即時更新）。
- **省硬碟（update_96，11/30 晚上）**：check_io 看到更新 95 的廣播把整份存檔寫進 realtime.messages（一下午 68MB）。`rt_couple_bc`／`rt_party_bc` 改成存檔 >1KB 只送 `{t:"st", g, v}`（沒有 s），前端 `data.js` 收到沒有 s 就 `B.getState(g)` 自己讀（房間是 `h.members()` → ptRefresh）；members 只改 updated_at 不廣播（last_read 照廣播）；`limit_couples` 用 `nest_active_cached()`（`nest_count_cache` 60 秒）。**前端 11/30 晚上先發，SQL 要等大家更新後（隔天）才跑**，不然舊版手機收到沒有 s 的事件會把存檔變 undefined。
- **少問伺服器（11/30 晚上 9 點，又當掉後，沒有 SQL）**：`watchT` 單人遊戲（`curGame.solo`）不輪詢；即時連線正常時 90 秒沒消息才問、60 秒最多一次（斷線時照舊 10 秒）。配對等人 `PT.poll` 10 秒（不跟省電加倍，伺服器 30 秒沒報到就不配）、`ptWaitTick` 12 秒×LF。背景 `B.sleep()` 改 3 分鐘（以前 30 秒，切回來要重連＋resync）。股市 `schedule()` 加 0~15 秒隨機，避免整分鐘大家同時打 `stock_status`。check_io（11/30 16:30～20:00）問最多的：game_state 讀取 2.7 萬、party_mine 2 萬、cas_state 1.1 萬、realtime.authorize 5 千。
- **小窩客滿畫面（11/30，沒有 SQL）**：開新小窩被 `limit_couples` 擋下（`site_full`）時，`siteFullShow()` 跳 `#siteFull`（careModal＋`.sf*` 樣式：三隻貓＋「客滿中」牌子、提醒用邀請碼加入另一半的小窩不受影響），會先收起鍵盤。harness 設 `DB.siteFull = true` 可以測。**「跟站長抗議！」按鈕（update_97）**：`#sfKnock` 呼叫 `full_knock()`（`full_knock` 表，同一人 3 小時算一次、30 天清掉、不記個人資料），後台「用量」`#admKnock`（`admKnock()`／`admin_full_knocks()`）顯示今天／7 天幾位；下面小字「想說更多？寫信給站長」連到 `about.html#contact`。上限改法：`supabase/set_max_couples.sql`（改數字再跑）。11/30 下午伺服器又當掉兩次，建議上限先維持 1500。
- **載入太久的說明（11/30，沒有 SQL）**：`start()` 的「喵～載入中…」8 秒後在 `#bootWait` 說「伺服器有點慢（不是你的網路問題）」，20 秒後再說明資料都還在＋「重新整理」按鈕。載入完成畫面換掉就不會出現。
- **斷線喵（off，11/30，沒有 SQL）**：一般貓（`COLORS` 第 6 隻，大家都能選，`member_cat_guard` 不擋）。pixel.js `offSprite`：用 white 的圖換成 `OFF_PAL` 黑白灰，右上角加 `offWifi()`（`g.offW`，CSS `owArc`／`owX` 一直在找訊號、找不到打叉）。`.picks` 改成一排 6 隻。**`palOf("off")` 回傳 white＋`OFF_PAL`**（11/30 中午才補上：之前少了這個，選斷線喵的人 pawSvg／kbArt 讀 `.Y` 當掉 → 鍵盤打不開、訊息傳不出去）。以後加新的貓，`palOf` 一定要能回傳顏色。app.js `maybeOffGift`／`offGiftOpen`：每人第一次在首頁跳舊螢幕連線小動畫（`mw_offSeen`），可以「馬上換上」（`wearCat("off")`）。
- **點螢幕特效開關（11/30，沒有 SQL）**：設定「其他」`#bTapFx`，存 `mw_tapfx`（"0"＝關），關掉時 pointerdown 不呼叫 `tapFx`（聲音、震動照舊）。
- **省即時訊息（12/1，沒有 SQL）**：`supabase/check_rt_usage.sql`（唯讀，最近 1 小時伺服器廣播依遊戲統計；12/1 凌晨 draw、moqi 最多）。你畫我猜存檔改成停筆 1.5 秒／最多 4 秒一起存（`commit`／`saveT`），復原、清空、回合結束、離開前先 `settleSave`／`flushSave`；猜的人 `redraw` 會補畫還沒存的即時筆畫（`liveS`＋`pruneLive`，記 `r` 回合）。`B.quotaMB` 不再查不存在的 `couples.quota_mb`（每分鐘一筆資料庫錯誤日誌）。新週期 11/30 起一天就用了 80 萬則／200 萬、日誌 0.77／1GB，站長不想拿掉功能，只做看不出差別的省法；她另外做了單人遊戲站 https://jeanlike-catanddog.github.io/meow/。
- **進不去時介紹喵喵小小窩（12/1，沒有 SQL）**：app.js `MINI_URL`／`miniCard(標題)`（`.miniGo` 黃色卡片，新分頁開 https://jeanlike-catanddog.github.io/meow/），放在客滿 `#siteFull`、載入 20 秒 `#bootWait`、連不上的錯誤畫面。
- **即時遊戲再省（12/1 中午，沒有 SQL）**：Realtime 每小時 2.8 萬則、一陣一陣衝高（像有人玩即時動作遊戲）。划船 `k:"s"` 140→240ms、守護小窩 `push` 220→330ms、一起煮飯位置 150→220ms／快照 450→650ms（接收端本來就有平滑補間）。12/1 中午用量：即時訊息 94.5 萬／200 萬（11/30 當天約 92 萬），日誌 0.9／1GB。
- **鍵盤聲音打到一半沒聲音（12/1，沒有 SQL）**：SFX `ensure()` 只要不是 running 就 resume（以前只處理 suspended），closed 就重建；`pointerdown`（capture）和回到畫面時 `wake()`；`kbOut` 換了 AudioContext 會重建 gain。
- **VIP 小窩個別參加排行（update_98，12/1）**：`couples.rank_ok`，VIP 小窩 rank_ok=true 時排進 `lv_rank`／`lv_rank_week`（`owner` 回傳也會是 false，前端不用改）。打開：`update couples set rank_ok = true where code = '邀請碼';`（邀請碼不寫進倉庫，用 code block 給）。12/1 站長開了一個閨蜜 VIP 小窩。唯讀檢查 `supabase/check_lv_rank.sql`。最新的 SQL 是 update_98。
- **緊急公告可以收起來（12/1，沒有 SQL）**：跑馬燈 `#emNotice` 右邊「收起 ▴」（`.emX`），收起後變成右上角小標籤「公告 ▾」（`.emOpen`、`#emNotice.fold`）可以再打開。記在 localStorage `mw_emHide`（公告文字的長度＋前 24 字），換新的公告文字會自動再打開。
- **限定小貓紀錄保留＋後台補發（update_99，12/7）**：`gift_got` 拿掉跟 couples 的 on delete cascade（小窩刪掉紀錄還在，uid 一樣就認得）。後台「🎁 限定小貓」（`data-fold="gift"`、`#admGfC`／`#admGfQ`／`.gfRow`）：`admin_gift_lookup(邀請碼)` 列出每人加入日、12/1 前有沒有說過話（early）、有沒有 pj、別的小窩有沒有同名紀錄；`admin_gift_give(邀請碼, 暱稱)` 補發。規則：12/1 前就在的才合理。最新的 SQL 是 update_99。
- **鍵盤更像手機（12/8，沒有 SQL）**：ime.js 大小寫切換只改字（`caseVis()`，不整個重畫）；長按有替代字的鍵按下就先打字（pointerdown `act`，380ms 變長按時 `undoTap` 收回）；符號兩頁（`SYM_PAGES`、`symPage`，「#+=」／「123」切換，`symk` 動作）；選字先放字典裡完整的詞（`lookupAny`）。app.js 游標鏡像樣式只在寬度變時複製（`mW`／`csC`）、`bump` 用 rAF、打字小特效最多 10 個（`typeLive`）、聊天框不會比空的矮（44px）。style.css `.ime .pre`／`.cands` 固定高度（打字時畫面不跳）。測試 `/tmp/kbzh.js` 選字 32/32。
- **鍵盤款式（12/8，沒有 SQL）**：鍵盤設定最上面「鍵盤款式」：喵喵（原本）／像 iPhone／像 Android（`mw_kbstyle`），iPhone、Android 可選顏色 跟網站／淺色／深色（`mw_kbdark`，跟網站＝星空夜貓時深色）。`applyKbStyle()` 設 `body[data-kbstyle]`＝meow／ios／ios-dark／android／android-dark；非喵喵時背景照片、按鍵框線、打字動畫不套用（設定裡 `.kbMeowOnly` 藏起來）。ime.js `KS()` 看款式：iPhone 照站長給的 iOS 注音截圖（第 2、3 排內縮、⌫ 在第 4 排、最下面 123／笑臉／長空白右下「注」／灰色傳送，再下面一排地球（換注音英文）和麥克風 `.row.iosx`，圖示 `IOS_IC` 自己畫的 SVG）；Android 最下面 ?123／注ABC／表情／空白寫語言／句號（長按標點）／⌫／圓形送出。非喵喵款按鍵不跳動（`pop` 跳過）、泡泡改成靜態 `.keybub.real`。CSS 在 style.css「鍵盤款式（12/8）」那段。
- **3D 感謝走廊＋贊助（12/8 發布，用 update_102、103）**：遊戲第 1 頁最前面（置頂之後）金色寬卡片 `thxCard()`／`#gThx`（佔兩格，`homePagesHtml` 用 `.gWide` 算兩格；卡片圖 `thxCardArt()` 走廊＋紅地毯＋金框，款式選擇 `THX_ART`＝"a"，b～e 是沒選上的備案，可以刪），設定「其他」也有入口。`viewThanks`：3D 走廊（CSS 3D，`HL` 尺寸，眼睛在 z=+300，只顯示附近的便利貼、往上滑往前走、慣性、點便利貼放大），「贊助喵喵小窩」`payOpen()`：海外喵友＝`pay_list` 裡 Ko-fi（label 或網址有 ko-fi）、國內喵友＝其他付款方式（沒有時顯示「幾天後開放」，後台加了就自動出現；只有 QR 沒有網址的還沒做 QR 畫面）。「用便利貼券」`thanks_redeem`、「我的便利貼」`thanks_mine`；站長「管理」：等你看（審核＋感謝語）、便利貼券（產生、複製私訊文字、作廢）、自己貼。試玩頁（Claude artifact，假資料）只給站長看。 **iPhone／iPad／Safari 改用畫布 `use2d`**（CSS 3D 在 Safari 畫不出側面的牆，12/8 站長回報兩次）：`build2d`／`paint2d` 自己算透視（F=300、眼睛在 z=+300），牆和便利貼一條一條直的畫（`wallTex`、`noteTex`），點便利貼用 `hit2d`；Chrome 照舊 CSS 3D。`localStorage mw_thx2d=1` 可以在 Chrome 測畫布版，假後端有 `window.__thx2d()` 看便利貼的位置。
- **聖誕節活動（12/8 發布，12/15～12/26，沒有 SQL）**：app.js「聖誕節活動」那段。`XM`（start/end/viewEnd 1/10、perDay 2）、`tpDay()` 台灣日期、`xmasOn()`／`xmasView()`／`xmasEve()`（12/24、25）。站長預覽：設定 → 其他「聖誕預覽」`mw_xmasPrev`、「聖誕夜預覽」`mw_xmasEve`（只有站長小窩看得到）。`xmasApply()`：`body.xmas`／`xmasEve`、下雪 `#xmSnow`（設定「下雪 開／關」`mw_snow`，遊戲中和鍵盤開著不下）、#top 燈串、`#catMe`／`#catThem`／`#famTop [data-ft]` 戴聖誕帽（CSS `--xm-hat`）。小窩第 1 頁 `#xmCard`（`xmCardHtml`／`xmCardBind`）→ route `xmas` `viewXmas`：共用聖誕樹存在 game_state「xmastree」`{v:1,o:[{s 位置, t 裝飾, u uid前8碼, n 名字, m 話≤20字, d 日期}]}`，位置 `XSLOTS`（約 51 個，固定種子）、裝飾 `ORN`／`ORN_T` 11 種、`xTreeSvg`（越多越大、30 個星星亮、樹下禮物）、`xmO()` 整理壞掉的存檔。每人每天 2 個，第一個會 `notifyPartner`。更新通知 `xmas2026` 有 `from:"2026-12-15"`（`newsLog()`：日期還沒到的通知不顯示也不算看過）。
- **聖誕首頁造型（12/8，沒有 SQL）**：站長從 4 款試作選了「B 紅綠格紋為主＋A 的積雪選單列＋C 的薑餅」。style.css 最後「聖誕首頁」那段，全部掛在 `body.xmas` 下：格紋背景（遊戲中不加，`background-size:auto`）、`#top` 綠框紅影＋蝴蝶結＋冬青＋薑餅條糖霜邊、角落薑餅貓餅乾（`--xs-cookie`，自己畫的像素圖）、標題兩邊小金鈴、卡片綠框＋角落冬青、小按鈕拐杖糖小屋頂、選單列積雪＋星星（底色＝`var(--line)`，跟著整體風格）。顏色變數 `--xr`／`--xg`／`--xsh`，星空夜貓、Game Boy、黑白各自覆寫。`body.onHome`（render 時加，route==="home"）：不是首頁時 `#top` 不放薑餅貓和冬青（聊天頁有按鈕）。9 種整體風格都截圖檢查過。
- **聖誕帽（12/8，沒有 SQL）**：聖誕帽直接畫進貓的 SVG（`xmSprite(貓, 表情)`＝`sprite(…, {xm:1})`＋`xmHatIn`，帽子圖 `XHAT2` 有外框，位置 `xmHatSpec`：[帽緣中心 x, 帽緣 y, 寬, 旋轉, 留白, 左右翻]，坐著戴右耳、curl／loaf 戴頭上、斷線喵戴左邊），所以跟著貓一起動。`xm:1` 時壽星貓派對帽拿掉（pixel.js `bdNoHat`）、睡衣小貓睡帽拿掉（`pjMark(rows, true)`）、乞丐貓草帽拿掉並補畫頭和耳朵（poorcat.js `noHat`，`PoorCat.live` 的 `xm`／`wrap` 選項）。只用在小窩最上面、家人那排、聖誕樹旁邊（聊天、遊戲照原本）。**以後加新的貓或新姿勢，要在 xmHatSpec 補位置**；假後端有 `window.__xmSprite` 可以做對照圖。`.famTop .ftC` 固定寬。
- **聖誕裝飾提早（12/8）**：`XM.deco`＝"2026-12-08"、`xmasDeco()`：格紋、下雪、燈串、聖誕帽 12/8～12/26；聖誕樹（`xmasOn`，卡片和 route xmas）照舊 12/15。更新通知 `xmasdeco`（12/8）＋`xmas2026`（12/15，只講聖誕樹）。
- **捏捏喵（12/8，沒有 SQL）**：`games/squish.js`（id `squish`，`solo:true`，`added:"2026-12-08"`），舒壓小玩具，沒有分數、不記錄（只有選的手感／特效／貓存在 localStorage `mw_squish`）。用 `Pix.sprite` 的像素貓先轉成一格一格的顏色（`raster`），每格的四個角經過變形（`defo`：以腳底為支點的 2x2 矩陣 `A`＋抓點 `grabs` 的高斯偏移，都有彈簧）再畫成四邊形，所以變形時還是像素風。表情用網站原本的 sprite 表情（`FACE`）。手感 `MAT` 8 種（彈簧參數＋聲音 `snd`），特效 `FXS` 9 種（畫在同一張畫布的像素粒子 `parts`），聲音全部 WebAudio 合成（`SND`），貓叫用 `sounds/meow.mp3`。可選的貓＝`ctx.myCats()`（app.js `ownedCats()`，跟「設定 → 我的貓」同一套解鎖規則）。大廳卡圖 `GameArt.squish`。站長的試玩頁（Claude artifact）只給站長看。
- **脆皮捏捏（12/9，沒有 SQL）**：`games/crispy.js`（id `crispy`，`solo:true`，`added:"2026-12-09"`），舒壓小玩具，不記分、只把購物籃存在 localStorage `mw_crispy`。兩個畫面：「喵喵脆皮超市」（5 條走道 `AISLE`×4 籃 `IT`，20 種捏捏，像素圖 `ART` 24x24 用畫筆畫、外框自動加；點籃子看介紹→放進購物籃，最多 12 個→結帳輸送帶）和「桌子」（從上往下看的木頭桌面＋圓餐墊）。捏的做法：外殼切成很多塊（`pl`，Voronoi），手指附近的外殼受傷→裂痕→碎掉（`breakPlate`），碎片 `item.fl` 貼在黏土上，被壓到會再裂（`crushFlake`），最後變成渣渣 `item.bits`。裡面的黏土是「高度圖」`item.F.h`（一小格＝捏捏像素的一半，`fs = cs/2`），`sculpt` 按＝往外推、拖＝跟著手指走、總量不變、最少留 .14 不會壓出洞，`relax` 只在手指附近把太陡的抹圓；還沒碎的外殼下面 `F.pin` 不能動。畫面直接寫 ImageData（`OCI`）再放大，光從左上（`L = (r-l)+(dn-u)`）；手指壓著時有彈性凹陷（`VV`、`ghosts` 放開 0.38 秒彈回）。內餡不會自己動（站長要求：沒有噴汁、泡泡、亮片、拉絲、閃光；`spawnDrop` 等函式還在但沒用到）。聲音全部 WebAudio 合成（喀嚓 `crackle`、`crunch`、`tick`、`squelch`、`thud`），介面按鈕沒有聲音；遊戲元素有 `data-notap`，app.js 全站的點螢幕音效／小貓掌／震動會跳過它（其他遊戲也可以用）。大廳卡圖 `GameArt.crispy`。站長說「晚點再加更多的捏捏」：新捏捏加在 `IT`（a＝走道、f＝內餡 `FILL`、hard 硬度、pl 塊數、th 聲音厚度）＋`ART` 畫圖。試玩頁（Claude artifact）只給站長看。
- **連結裝置前端（12/9 發布，用 update_104）**：app.js `linkShow()`（舊裝置：設定 → 換手機 `#bLink`「連結另一台裝置」，`link_new` 產生 6 位數＋QR（`qr.js` 的 `QR.svg`，網址 `?link=碼`），每 3 秒 `link_mine`，claimed 時問「允許／不是我」`link_approve`，關掉 `link_cancel`）、`linkJoin(碼)`（新裝置：開小窩畫面 `#bLinkIn`「用已登入的裝置連結」或掃 QR 進來，`link_claim(碼, devName())`，每 2 秒 `link_poll`，ok 時清掉 mw_name 等、`linkApplyPrefs`、`B.linkSession`（data.js：`sb.auth.setSession`）再重新整理）。帶過去的設定 `LINK_KEYS`（主題、字型、鍵盤設定…；聊天背景照片不帶）。錯誤文字 `linkErrTxt`（RPC 不存在＝「準備中」）。樣式 style.css「連結裝置」`.lk*`。harness 有 `link_*` 假資料，測試 `/tmp/link.js`、`/tmp/link2.js`（不在倉庫）。
- **記帳＋存錢（12/9，沒有 SQL）**：記事本上面分頁 記事｜記帳｜存錢（`games/notes.js` 的 `TABS`、`showTab`，`sessionStorage mw_ntTab`）；記帳存錢在 `games/money.js`（`window.Money.mount(el, ctx, "ledger"|"savings")`，要在 notes.js 前面載入）。app.js 多 `ctx.allMembers()`。存檔：`money`（`ms` 有資料的月份、`bud` 預算、`stl` 還錢紀錄、`g` 存錢目標、`c` 存錢挑戰、`w` 願望清單、`wk`／`wkL`／`cup` 每週存錢比賽）＋每月的帳 `money:YYYY-MM`（`e:[[id,k,a,c,note,day,付錢的uid8,分帳 "a"全部/"s"平分/uid8]]`）。一個月可以分好幾本：一本最多 320 筆或約 16KB，滿了 `addRow` 自動開下一本 `money:YYYY-MM-2`…（第 1 本的 `n`＝本數，最多 6 本 `MAX_P`），`pg[ym]` 是各本、`mon[ym]` 是合起來的；改／刪用 `editRow` 找那筆在哪一本。誰欠誰 `balances()`（全部月份＋還錢紀錄＋`sb` 簡化）。結清紀錄 `stl` 最多 80 筆，丟掉舊的用 `trimStl` 先併進 `sb`（不然錢會算錯）；最近 7 天的結清可以「復原」（`lastStl`／`undoBind`，按兩次）。花錢日曆 `calHtml`（沒花錢的日子蓋貓掌）、月底小報告 `reportSheet`（`ctx.say` 傳聊天室）、催一下 `nag`（10 分鐘一次 `mw_mnNag_`）、記帳小助手貓 `helperSay`、願望清單算「再存 N 天」。單人／還沒人加入時不顯示分帳。圖示全是 money.js 的像素 `IC`；樣式 style.css「記事本分頁＋記帳＋存錢」和「第二批」（class 都是 `.mn*`）。首頁「記事」小格子 `notesIc()`：圖示加金幣 `.tCoin`；還沒打開過記帳存錢（localStorage `mw_mnSeen`，money.js mount 時寫）的人到 12/23 前掛 NEW `.tNew`、小字「記帳存錢」（`mnNew()`）。試玩頁（Claude artifact，假資料）只給站長看。
- **還沒發布、先收在本機的**：節奏樂隊（音樂站長說留著以後用，`/home/claude/saved_rhythm/` 不在倉庫）。換了 Claude 帳號的話這個資料夾不在。
- **手機點便利貼打不開（12/8 修）**：放開手指時馬上開視窗，瀏覽器補的 click 會點到視窗外面把它關掉 → 改成等 click（`tapNote`／`tapT`）再 `openNote`。以後在 pointerup 開彈窗都要注意這個。
- **關掉通知按鈕（12/8，沒有 SQL）**：設定「通知」開著時多 `#bPushOff`「🔕 關掉通知」→ `disablePush()`（退訂這支手機的推播、`B.delPush(endpoint)` 刪 push_subs，`mw_push`="0"、`mw_pushOff`="1"）；`mw_pushOff` 時首頁不再跳「開啟通知」橫幅，再按開啟會清掉。
- 睡衣小貓：11/30 前看到「站長去充電」通知的人自動領（`gift_got`、`claim_gift`）。
- 推播診斷（隱藏功能）：sw.js 收到推播時會記下時間（快取 `meow-pub-assets` 的 `__diag/push`），設定頁連點「通知」標題 5 次會顯示「最近一次收到推播」（`mw_diag`），用來查某支手機收不到背景通知（小米／紅米 Redmi Note 14 還在查）。一般使用者看不到，不用發更新通知。11/26 診斷下面多了 `pushEnvDiag`：現在用的瀏覽器（小米瀏覽器／Edge／Chrome…）＋桌面 App 或分頁、通知權限、訂閱送到哪裡，和「馬上跳一則本機測試通知」（直接 `reg.showNotification`，不經過伺服器）。11/29 診斷裡加了「📶 連線測速」（`speedTestUI`／`speedTest`）：下載 `style.css?__speed=時間`（最多量 8 秒，sw.js 看到 `__speed` 不經過快取）算 KB/s，`B.getState("daily")` 三次取中間值當伺服器回應時間，最後一句判斷是網路卡還是伺服器卡。站長的紅米：推播有送到、但喵喵小窩 App 和 Chrome 的通知類別都說沒發過通知（懷疑被別的瀏覽器收走），還在查。唯讀檢查 `supabase/check_push.sql`（全站）、`check_push_owner.sql`（站長小窩每個人的訂閱）。
- 「下載 App」按鈕：Chrome 的安裝視窗沒跳出來（小米常見）時，3.5 秒後改顯示文字說明（`doInstall`）。已裝好的 App（standalone）設定頁不會有這顆按鈕。
- 默契大考驗題庫：擴充題在 `games/moqi_more.js`（G 共用、P 二選一、C/B/M/F 情侶／閨蜜／兄弟／家人專屬），每個模式都超過 5000 題。G 和 P 不能有 `ROMANCE` 裡的字（包含「親」「兩人」）。家人模式改用 `BANK_FAM`（以前會用到情侶題庫）。新增題目時加在 moqi_more.js 就好，出題順序用雜湊排，加題不會讓已出過的題目重複。選項裡成對的「我／你」（例如 我/你、我贏/你贏、我唱你彈/你唱我彈：把我你互換後也在選項裡）畫面上換成兩人名字（`lab()`，uid 排序小的＝我），兩邊看到一樣的順序才比得出想到一起（11/26）。
- 首頁像翻書（`homePagesHtml`／`homePagesBind`）：第 1 頁是小窩（稱號、簽到、小魚乾、小按鈕、提醒橫幅），內容少時用 `fitFirst()` 撐滿一個畫面；第 2 頁起是遊戲，一頁 6 個（`G_PER`），每頁最上面是「跟其他小窩的朋友一起玩」。左右滑或下方 ◀ ●○○ ▶ 換頁，記在 sessionStorage `mw_hpg`。翻頁動畫 `H_FX = "slide"`（style.css 還留著 fade/book/bounce/pixel/paw 可以換）。
- **首頁「來玩遊戲！」卡片（11/28）**：viewHome 把 `#hGoG` 插在 `#hTiles` 前面（3 個遊戲小圖＋遊戲數＋最新的 NEW），點了 `show(1,1)` 翻到遊戲頁；還沒翻過遊戲頁的人（localStorage `mw_gSeen`）卡片和 `#hNext` 會閃／跳（`.fresh`）。
- 置頂遊戲：每個人存在自己手機 localStorage `mw_pins`，遊戲第 1 頁右上「置頂設定」。
- **新遊戲排最前面（11/26）**：`App.registerGame({ id, added:"YYYY-MM-DD", ... })`，有 `added` 的在上線 **3 天內**照日期新到舊排在遊戲第 1 頁最前面（`frontKey`，3 天後回原本的位置；11/28 前是永遠排前面），14 天內顯示黃色「NEW」標籤（`.gNew`，`isNewG`）。置頂還是最優先。**以後做新遊戲記得加 `added`**。目前有：nobump 11/28、catlife 11/24、wheel 11/23。
- 喵喵方塊島（3D 遊戲）：11/24 站長說不做了，`games/cube*.js`、`cube-test.html`、style.css 裡的 `.p3d*`／`.cb*` 都刪掉了（要找回來看 git 歷史，commit「刪掉喵喵方塊島」之前）。
- **即時訊息用量（11/22）**：Supabase 免費方案每月 220 萬則，11 月超過（寬限到 12/22）。即時遊戲的同步頻率已經調低：一起煮飯位置 150ms 且沒動不送（2.5 秒補一次）、快照 450ms；划船 140ms；守護小窩 220ms；你畫我猜 150ms；全家一起玩 famHere 每 9 秒（26 秒沒收到算離開）。**新做的即時遊戲不要每秒送超過 5～7 次**；家人模式的廣播會送到全家每支手機（couple channel），越多人越貴。
- **日誌擷取用量（11/22）**：免費方案每月 1GB，11 月超過。update_74 把每分鐘的排程合併成一個 `meow-tick` → `meow_tick()`（依序跑 truce_tick、fire_memos、fire_sched，每 5 分鐘 log_online，每小時清 3 天前的 cron.job_run_details）；**以後要加每分鐘的排程，請加進 `meow_tick()`，不要另外 cron.schedule**。前端家人「誰在玩」首頁列表和浮動通知共用一次查詢（`famLiveRows`，12 秒內不重複查）。
- **貓貓股市專屬新聞（11/22）**：`games/stock_news.js`（`window.STOCK_NEWS[代號] = {g:[15 則], b:[15 則]}`，`{c}`＝負責人）。前端 `coTxt` 用新聞的 sym＋t＋k 算雜湊，約 3/4 用專屬、1/4 用原本通用的 GOOD/BAD，只換文字不影響漲跌、不用 SQL。新增公司時這裡也要加一組。
- **喵喵鍵盤升級（11/22）**：
  - 按鍵聲音 18 種（`SFX.KB_SOUNDS`：pop/type/mech/wood/piano/bell/drop/meow/game/soft，加上「真的鍵盤」系列 `real:1` 的 kBlue/kRed/kCream/kLaptop/kSpring/kSilent/kCeramic/kWood（按下＋放開兩聲錄在一起，`KPM` 音高、`kG` 音量倍數；設定裡分成兩區），「小貓喵」11/23 改成真的貓叫錄音（`sample:"sounds/meow.mp3?v=1"`、`sGain`；`kbSample` 下載解碼後用 `SAMP_RATE` 變音高，一般鍵用開頭 0.27 秒、選字用整聲，來源寫在 `sounds/README.md`，換檔案時把 `?v=` 加一），`mw_kbsfx`，"off"＝關；舊的 `mw_kbsnd` 還會一起寫）、音量 `mw_kbvol`（s/m/l）。聲音用 OfflineAudioContext 先錄成 buffer（k0~k3/sp/del/ent），`SFX.kb(kind)` 播；IME 的 fx 種類：key、del、pick、space。
  - **11/29 再加 17 種聲音**（共 35 種）：可愛 paw/jelly/bird/fizz/rain/musicbox/harp/guitar/kalimba/coin/laser，真的鍵盤 kBrown/kThock/kMetal/kGlass/kOld/kMahjong。`nw:"日期"` 會在設定按鈕顯示 NEW（14 天），`len` 可以讓錄音長一點（預設 0.4 秒）。新聲音記得先用 OfflineAudioContext 量 peak（約 0.3～0.7，不要超過 1）。
  - **鍵盤背景照片（11/29，沒有 SQL）**：鍵盤設定「配色」下面 `[data-kbph]`：選照片 `pickKbPhoto` → `kbImgEditor`（跟聊天背景同一套拖曳／放大／白霧，比例照目前 `.ime`）。存 `mw_kbimg`（720 寬 jpg ≤300KB）、`mw_kbimg_src`（原圖 1000px）、`mw_kbimg_pos`、`mw_kbphoto`（"1" 開）。`applyKbImg` 設 `body[data-kbimg]`、`--kb-img`、`--kb-fog`；CSS 在 style.css 最後「鍵盤背景照片」：照片蓋在 `.ime` 背景、霧用 `--kb-bg` 的顏色、按鍵 `color-mix` 半透明。只存手機、不上傳，配色照舊有效。設定裡有照片時多兩條滑桿：照片深淺 `[data-kbsh]`（存在 `mw_kbimg_pos.fog`，-70～70，負的＝`--kb-dim` 黑色調暗＋`body[data-kbdark]` 字變白）、按鍵底色 `[data-kbka]`（`mw_kbkeya` 0～100 → `--kb-keya`）。「按鍵框線」開關 `mw_kbline`（"0"＝`body[data-kbline="0"]` 一般鍵只剩字、功能鍵圓底），沒照片也能用。
  - 鍵盤上的齒輪「設定」（候選列沒打字時最左邊，`opt.settings` → `kbQuickSettings`，第一次有小紅點 `mw_kbSetSeen`）。**11/23 起鍵盤的設定只在這裡**（聲音、音量、游標樣式 `mw_caret`、按鍵大小、開關、配色、打字動畫），設定頁的「鍵盤設定／鍵盤配色／打字動畫」都拿掉了。游標換樣式用 `caretLook`／`caretRefresh`（經典＝藏起像素游標）。
  - 效能：按鍵位置快取（`measure`／`rectOf`，相對 `#imeBody`）、候選字下一格畫面才算（`renderCands`，先畫 24 個、捲動或「更多字」再補）、候選字按鈕重複使用＋事件委派、字典載好後閒置時先整理單音字（`warm`）；聊天打字特效 `typeFx` 也延到下一格畫面。
  - **全站自動喵喵鍵盤**：app.js `kbEligible`／`kbAuto`（document 的 pointerdown＋focusin），所有文字 input/textarea 自動 `caretField`＋`dockKeyboard`；數字框（inputmode numeric/decimal）、type number 等不套用，`data-nokb` 可排除。房間碼這種 `autocapitalize="characters"` 會用英文大寫開（IME `startMode`／`startCaps`）。單行框按「完成」會送出 Enter 的 keydown。`ctx.askText(標題, 預設值, 字數)` 取代 prompt()。默契大考驗自己出題改用 `ctx.keyboard`（跟聊天室同一套設定）。
- **幫我選（11/23，沒有 SQL）**：`games/wheel.js`（遊戲 id `wheel`，`solo:true`，名字「幫我選」）。四種玩法 `MODES`：轉盤 wheel／抽籤 stick／扭蛋 gacha／翻牌 card（`mw_pick_mode`），共用同一份題目；題目存在每個人自己的 `game_state`「`wheel:自己 uid 前 8 碼`」（`{list:[{id,name,opts}], hist:{題目id:[最近結果]}}`），目前題目 `mw_wheel_cur`。「拿掉這個再來」只在這次打開有效（`out`）。結果可「傳給 ta」＝新的 `ctx.say(文字)`（用自己的名字發一則 text 訊息）。遊戲卡圖 `window.PickArt`。不用貓幣／小魚乾、沒有獎勵（不能變成抽獎）。
- **小窩最上面（11/23）**：中間圖示照模式 `MI().mid`（情侶 heart、閨蜜 star、兄弟 bigpaw，`renderHeader` 會更新）；家人模式最上面改成 `famTopRender()` 的 `#famTop`（全家的貓排一排，`.duo` 藏起來，人多自動變小），選雙人遊戲對象只留在首頁「我們家」（`famHtml`）。
- **站長改生日（update_79，11/23）**：後台「壽星貓」可以直接改（`admin_bday_set(邀請碼, 暱稱, 'MM-DD')`，`user_bday.admin_at` 記站長改的時間）＋「看列表」（`admin_bday_list()` 最近 200 筆，站長改的黃底）。後台每分鐘自動更新：資料沒變不重畫、打字／回覆時先不重畫（`admLastKey`）。
- **配對檢舉修正（update_80，11/23）**：`party_rooms.last_by`／`moved_at`（`party_cas` 記最後一步是誰下的）、`party_reports.note`。檢舉「不動」但最後一步是對方下的 → 回 `{error:"your_turn"}`（前端 `ptReport` 先打 RPC，your_turn 不離開房間）。寫進 feedback 的配對檢舉**只能寫匿名名字**（檢舉的人自己看得到 feedback），真實身分只在後台 `admin_party_reports`。`supabase/check_security.sql` 是唯讀的安全檢查（storage、沒 RLS 的表、anon 可執行的函式）。
- **乞丐貓（update_81，11/23）**：站長送大家的小禮物。`poorcat.js`（pixel.js 後面載入）：12 色 `pc1`～`pc12`（pixel.js `PC_IDS`／`PC_N`／`isPc`，`palOf` 也有），3 套造型（歪草帽破斗篷、住紙箱、包紮）×7 種表情，像素資料在 `/*PCDATA*/` 裡，**要改圖改 `tools/poorcat_gen.html` 再跑 `python3 tools/poorcat_build.py`**（要先開 8765 伺服器）。`PoorCat.live(el, c)` 會呼吸、眨眼、每 9～13 秒跳起來在雲裡換裝、點一下跳（首頁最上面的貓用，`quiet` 不冒愛心）；`PoorCat.gift()` 禮物盒開箱。顏色由伺服器 `poorcat_open()` 隨機給、每人一次不能換（`poorcat_got`，同小窩同暱稱換手機拿回原本的）；站長小窩 `all:true` 全部顏色都能選。`member_cat_guard` 有檢查。前端 `PC`／`pcLoad`／`maybePcGift`（只在首頁、沒有其他彈窗時跳；`mw_pcSeen` 記看過開箱結果，開到一半關掉下次會再演一次）；設定「我的貓」有乞丐貓或「禮物盒」按鈕。首頁最上面的貓不管心情都會動（`live(el,c,{face})`，睡覺時不換裝；家人模式 `famTopRender` 的 `[data-ft]` 也會動）；貼圖單數號用第二型態（`sprite(c,kind,{look:1})`）。產生器的兩字元顏色代號用固定的 ①～⑤（`FIX`），不然各造型會對不上。站長還想幫**每隻貓寫故事**（壽星貓 9 隻寫成同一家人，其他各自的故事），還沒做。
- **遊戲卡住修正（11/23，沒有 SQL）**：app.js `update()` 存檔衝突時讀到的新進度現在會 `emitState`（以前只放進快取，晚到的即時通知又被當成舊的丟掉 → 例如你畫我猜時間到兩人同時存，猜的人卡在 ⏱0）。你畫我猜 `upd()`＝`ctx.update` 包一層 `fitDraw`：存檔超過約 17.5KB 時先把點最多的線條簡化、再刪最舊的。harness 的 `cas` 也會跟伺服器一樣拒絕超過 20KB 的存檔。雙人版 `fixStuck()`：畫的人不是目前兩個人（換手機重新加入的舊帳號）或階段不對，就從自己重開一回合。結果畫面有「存下這張圖」（`saveImg`：把 `#drCv` 加上標題、誰畫的、日期存成 png 下載）。查卡住的存檔：`supabase/check_draw.sql`、`check_draw_stuck.sql`（唯讀）。
- **RWD／大螢幕（11/24，沒有 SQL，沒發更新通知）**：站長選「整個放大」。`zoom.js`（index.html 第一個載入的 script）：寬度 ≥700 時 `html.style.zoom = min(寬/560, 高/600)`，限制 1～1.6（每 0.05 一級），手機（<700）完全不變；`window.__zoom()` 看目前倍數。**zoom 之後瀏覽器量出來的數字是放大後的畫面像素，樣式是放大前的 CSS 像素**，所以 zoom.js 把會量東西的 API 都換算回 CSS 像素：`innerWidth/innerHeight`、`scrollX/Y`、`scrollTo/scrollBy`、`documentElement.clientWidth/Height`、`getBoundingClientRect/getClientRects`（Element 和 Range）、滑鼠／觸控的 `clientX/Y`、`pageX/Y`、`offsetX/Y`、`visualViewport`、`elementFromPoint` 等，`devicePixelRatio` 乘上倍數（畫布才清楚）。遊戲和其他程式都不用改；**新程式照平常寫就好**。style.css 裡所有 `vh/vw/dvh` 都改成 `calc(Xvh / var(--z,1))`（新寫的 CSS 用到 vh/vw 也要這樣寫，不然大螢幕會超出畫面）。手機橫拿且高度 <500：遊戲頁藏 `#top`（`body.ingame`）、`.chat` 最小高度 150px（style.css 最後面）。測試：harness 開 1366x768 等尺寸，五子棋點格子、你畫我猜畫線位置、30 個遊戲開始畫面、跑酷／撞球等實際開始都正常。
- **喵喵鍵盤小修（11/25，沒有 SQL、沒發通知）**：`dockKeyboard` 打開時，框框的外層小區塊（裡面有按鈕、放得下）整塊捲到鍵盤上面（例如後台回覆框的「送出回覆」）；`setupCaret` 的鏡像 div 補上透明框線（以前少算框線寬度，換行位置不同 → 游標跑到前一個字），x/y 也加上框線寬度；ime.js 候選列的提示（免聲調也能打）放不下整句就藏起來。
- **股市小窩排名改平均（update_83，11/25）**：`stock_status()` 的小窩合作 `n` 改成「有下過單的成員獲利總和 ÷ 人數」（`nprofit` 是平均、多回傳 `ncnt`、`ntop[].cnt`），多人小窩（情侶／閨蜜／兄弟／家人）一組、單人一組。前端 `games/stock.js` 文字改成「平均每人獲利」「多人小窩組」。harness 的 stock_status 假資料多了 badges／nprofit／ntop（成就和小窩合作頁可以測）。
- **VIP 小窩（update_84，11/25）**：`couples.vip`，`nest_vip(cid)`＝站長小窩或 vip。vip 跟站長小窩一樣乞丐貓 12 色都能選（`poorcat_me`／`poorcat_open`／`member_cat_guard` 改用 `nest_vip`）；沒有後台、排行照常參加。設定方法：站長在 SQL 頁面跑 `update couples set vip = true where code = '邀請碼';`（**邀請碼不寫進倉庫**，用 code block 給），再跑 `supabase/vip_fill.sql`（不在 all.sql，跟 owner_test.sql 一樣：貓幣 999999、小魚乾 99999、全部家具房間、娃娃每種 2 隻、9 隻壽星貓；有新成員加入再跑一次）。11/25 站長設了一個 VIP 小窩。update_85：等級排行 `lv_rank`／`lv_rank_week` 也不列 VIP 小窩（`not nest_vip(c.id)`，回傳 `owner`＝nest_vip、`vip`，前端顯示「VIP 小窩不參加排名」）；VIP 稱號（默契愛心升到至少站長小窩的、最少 3525＝Lv40）11/27 起從 vip_fill.sql 分出來成 `supabase/vip_title.sql`，會升「所有」VIP 小窩，站長說有的 VIP 不要稱號，所以平常只跑 vip_fill.sql。股市、貓貓的一生排行 VIP 照常參加（站長小窩也是）。
- **全部小貓解鎖（update_87，11/26）**：`couples.allcats`，`nest_allcats(cid)`＝站長小窩或 vip 或 allcats。`member_cat_guard` 對這些小窩放行 star／pj／bd1-9／pc1-12；`poorcat_me` 多回傳 `cats`，前端 `PC.cats` 時「我的貓」顯示全部限定貓。打開方法：站長跑 `update couples set allcats = true where code = '邀請碼';`（邀請碼不寫進倉庫）。不是 VIP，其他東西照舊。11/26 站長開了一個小窩。
- **星空夜貓看不清楚修正（11/27，沒有 SQL、沒發通知）**：style.css 最後面「星空夜貓：淺色底的地方字要換深色」那一段。夜貓的 `--ink` 是淺色，所以**寫死淺色背景（#fff6d6、#fff0f4、#e3f3ff…）的地方，字也要寫死深色**，或把整區加進「用回奶茶喵顏色」的 `:is(...)` 清單（catlife 的 `.clRoot` 就是這樣）。輸入框夜貓用 `var(--card)` 深色底。檢查工具：/tmp 沒有保存，做法是 Playwright 設 `mw_theme=night`，掃每個文字和它的背景算對比，<3 的列出來。
- **打卡沒有空檔（11/27）**：`greetSlot()` 早安 4:00～15:59、晚安 16:00～隔天 3:59（以前 14～19 點不能打卡）。
- **聊天背景照片調整（11/27，沒有 SQL）**：`pickWallPhoto` → `wallEditor(src,pos)`：拖曳、兩指／滑桿／滾輪放大（1～4 倍）、白霧 0～70%，框框比例照手機聊天畫面估。存 `mw_wall_img`（裁好的 720 寬 jpg）、`mw_wall_src`（原圖 1400px，給重新調整）、`mw_wall_pos`（{x,y,s,fog}）；`applyWall` 設 `--wall-img`、`--wall-fog`。照片背景改成 `background-attachment:scroll`（以前 local 會跟訊息一起捲、被拉長）。設定「聊天背景」下面有「調整照片的位置和大小」（`#wpAdj`）。只存在手機，不上傳（`NO_MEDIA`）。
- 定時訊息（11/20 上線）：聊天頁左上「定時」（`schedWriter`）。`sched_msgs` 表不開權限，用 `sched_add`／`sched_list`／`sched_cancel`；pg_cron `meow-sched` 每分鐘跑 `fire_sched()`，用寫的人的名字插入 messages（kind `text`、media `{"sch":1}`，前端 `isSched` 顯示「定時訊息」標籤），推播照舊。送出前只有自己看得到；500 字、1 分鐘後～1 年內、每人最多 30 則；單人小窩沒有按鈕。
- **你畫我猜大畫布卡住（11/28，沒有 SQL）**：`render()` 一開始，只要不是「draw 階段而且自己是畫的人」就拿掉 `drFull`／`rot`／`drFullOn`（以前多人房直接跳下一回合、換別人畫時，畫的人會卡在放大的畫面）。
- **小窩刪除紀錄（update_88，11/28）**：站長發現「沒有快被刪的小窩」但小窩一直被刪——那行只算 90 天沒人用，真正在刪的是「雙人小窩等人超過 14 天」（cleanup_idle）、最後一個人離開、加入別的小窩。`couples` 的 BEFORE DELETE trigger `couple_dellog_trg` 寫進 `couple_dellog`（原因 wait14/idle90/empty/self/left/join/admin，用 auth.uid() 和成員判斷；沒權限，只能用 `admin_nest_watch()` 看）。`nest_last_at(cid)`＝最後有人用。後台「🗑 小窩刪除」（`admNestWatch`、`DEL_WHY`）：快被刪（5 天內，del_at＝max(開窩, 最後使用)+14 天）＋最近 100 筆＋這 7 天統計；用量那行 `#admIdleN` 也會加上快被刪的數量。
- **喵喵別亂碰（update_89，11/28）**：`games/nobump.js`（id `nobump`，`solo:true`，`added:"2026-11-28"`）＋style.css `.nb*`。小貓在中間，東西從四面八方跑過來，碰到前點掉；被碰到就失敗演「下場小劇場」（`scene(fk)`：`.nbW.zoom` 鏡頭拉近＋`.nbProp p_*` 道具＋`.nbCat.sc_*` 動畫＋`nbSay` 台詞），9 種下場收進圖鑑（`FATE`）。種類表 `T`（mv：line/curl/feint/blink/tele/park/flutter/boss）、`friend`＝蝴蝶不能點、`pow`＝道具（fish 全清、bell 慢 3 秒）。12 關 `LV`（第 5 關 bvac、第 12 關 bcuke 是魔王，打倒才過；出場表用固定種子 `R()`，每次一樣），三顆星＝過關／沒用道具／連擊 ≥ `cb`，全破開無盡模式（`endlessPlan`，最多 600 秒）。特效：`shards` 碎片、`shake`、連擊 `addCombo`（`SFX.tone` 音高越來越高）。進度存 localStorage `mw_nobump`＋game_state「`nobump:uid前8碼`」（lv、f 失敗、c、d 下場、st 星星、ib 無盡最久×10、ip 無盡玩幾次、ic），`merge` 取大的。update_89：`nobump_guard`（ib 只能在 ip+1、≤6000、離上次存檔超過那麼多秒時變好；只能改自己的）、`nobump_rank()` 前 30 名。`play()` 裡的 `gone` 防止離開後舊的結束畫面跳出來。`window.__nbDbg.fail(種類)` 測試用（直接觸發下場）。
  - **擴充版（11/28 晚上，沒有 SQL）**：`WORLDS` 5 個世界×10 關（家 home、公園 park、獸醫院 vet、海邊 beach、夢境 dream；第 10 關魔王 bvac/bdog/bneedle/boct/bcuke），`LV` 用固定種子自動產生（intro＝第幾關出現新東西，第一次出現會跳 `#nbIntro` 說明，`HINT`）。新 mv：bounce/zig/swoop/aim/hop/side/shell，`warn`（流星先閃！），boct 噴墨 `ink()`、`dash` 衝刺。下場 21 種（`FATE`）。魚幣：`ea` 賺到的總數，`fc`＝ea－已買東西的價錢（合併兩支手機才不會多出來），商店 `shop()`：`HAT`（`hatHtml`，y 是寬度的比例，用 margin-top）、`PAWFX`（貓爪和碎片顏色），只有外觀、沒有抽獎。舊存檔（v 不是 2）關卡重來、舊星星×5 換魚幣（`norm`）。無盡模式打倒第一隻魔王（第 10 關）就開。場景背景 CSS `.bg_*`。**新增東西時加在 `T`、`FATE`、`ART`、某個 WORLDS 的 intro 後面**（關卡出場表是照 intro 產生的，改 intro 會改變之後的關卡）。
- **喵喵打字（update_90，11/29）**：`games/typing.js`（id `typing`，`solo:true`，`added:"2026-11-29"`）＋style.css `.ty*`（打字機風格，顏色寫死）。畫面一定是「螢幕」＋網站內建的喵喵鍵盤（`ctx.keyboard` 加 `plain:true`：沒有貼上、語音、表情、英文不自動大寫、不連按空白變句點；ime.js 有對應的 `opt.plain`）。電腦：實體鍵盤的 keydown 照 `KROWS`（大千注音排列）找到喵喵鍵盤上的鍵，用 PointerEvent 幫你按（`phys`，座標要乘上 zoom.js 的倍數 `ZM()`，不然聰明觸控會換到旁邊的鍵）。一次可以送出最多 16 個字（整串注音一起送）。手機自動 dev `m`、電腦 `p`，排行榜四個（zh/en × m/p）。注音提示：目前的字上面有注音泡泡、鍵盤上下一個要按的鍵發光（`.tyH`、`data-o` 順序）。題庫：手寫 `ZH`＋`ZHU`（注音）、`EN`，加上自動組句 `GZH`／`GEN`（句型 `GZH_TPL`／`GEN_TPL`，中文約 167 萬句、英文約 10 萬句），句子用編號（`GBASE`＝1000000 以上是組的句），**組句的詞只能加在每組最後面，中文要附注音**。一分鐘挑戰：打第一個字才計時並呼叫 `typing_start`，60 秒後 `typing_submit`（伺服器：50～150 秒內、速度上限手機 zh160/en700 字母、電腦 zh250/en1200、正確率 ≥80%），`typing_rank`。比賽：game_state「typing」（家人自動分組、房間用房間存檔），`{r, lang, idx, ph:wait/go/end, by, pl, ready, res}`，進度廣播 `{ty:"p", r, n}`，收到先 `normS` 整理；打完等 15 秒可「不等了」。`party_games`／`party_match_games` 都有 typing（前端 `PARTY_GAMES`／`MATCH_GAMES`）。特效：倒數嗶聲、GO、PERFECT、連打 10、超車、對手打完警告、成績單（`receipt`）列印聲＋印章、贏了彩色紙片。測試用 `window.__tyDbg`（只有 `window.__mock` 時才有）。大廳和比賽選單有「鍵盤設定・先試打看看」（`kbSetup(back, open)`：試打區＋自動點開鍵盤的 `.setk` 設定）。進打字畫面 `fit()` 自動捲到整台看得到（避開 sticky 的 `.gtop`，放不下時以鍵盤為優先）；打字時 `body.tyPlaying` 藏右下角聊天按鈕 `#fab`。電腦寬螢幕（dev p、innerWidth ≥ 860）打字時 `body.tyWide`（#app 變 1000px）＋打字區 `.tySide`（螢幕在左、鍵盤在右，`play()`／`unplay()`）。一分鐘挑戰的成績單 `.tyEnd` 是 position:fixed 跳在畫面中間；螢幕裡的狀態列也有「剩 XX 秒」（`.tyLeft`）。
- **翅膀的版權（11/28）**：稱號的 4 種翅膀（小天使 `ANGEL_W1`、小惡魔 `DEVIL_W1`、Lv40 熾天使 `S40`、Lv40 小惡魔 `D40C`）是照站長從 Pinterest 找的圖描成像素的。站長看過重畫的原創版本後不喜歡，決定先維持原樣、有人反應再改；about.html 和 README 的聲明已改成「部分圖案參考網路圖片…如有侵權請來信，會立即修改或移除」。**以後不要再照網路上別人的圖描**，參考圖要用站長自己畫的或標明可以商用、改作的素材。
- 等級稱號：Lv40 之後有天使／惡魔翅膀（惡魔 6 種顏色），排行榜有本週／總排行，站長小窩可以展示但不參加排行。
