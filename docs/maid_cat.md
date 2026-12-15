# 女僕貓（md1～md5）交接說明

狀態：**做好了、還沒發布**（在 `maid-cat` 分支，main 沒有動）。站長 12/15 確認過圖，請另一個 Claude 接著做後續（測試、發布）。

## 是什麼
- 站長自己設計的限定貓：女僕裝（站長用 Gemini 畫的參考圖，1:1 轉成像素）。
- **先只給站長小窩**（couples.is_owner）。5 種花色：md1 橘貓、md2 白貓、md3 三花、md4 灰貓、md5 黑貓。
- 名字：`女僕貓・橘貓`…（pixel.js `CNAME`）。

## 檔案
| 檔案 | 改了什麼 |
|---|---|
| `maidcat.js`（新） | `window.MAID_DATA[md1~md5]`：`p` 顏色、`r` 平常的樣子（坐著，約 51×55 格，細像素＝一般貓一格的一半）、`f` 其他表情只記有改的那幾排、`L` 趴著（`L.curl` 閉眼睡、`L.loaf` 睜眼趴著，`L.p` 顏色）。**是產生出來的，不要手改。** |
| `index.html` | `pixel.js` 後面載入 `maidcat.js?v=1`（bump.py 會更新） |
| `pixel.js` | `MD_IDS`／`MD_BASE`／`isMd`／`mdSprite(c, kind)`；`SPECIAL` 加 md；`palOf(md)` 回傳底色貓的顏色（pawSvg、鍵盤等讀 `.Y` 不會壞）；`sprite()` 遇到 md 走 `mdSprite`；`Pix` 匯出 `MD_IDS`、`isMd` |
| `app.js` | `ownedCats()`：`isAdmin` 時加 md1～md5；設定「我的貓」選單 `drawPk` 多 5 顆「女僕」；`xmSprite` 女僕貓不戴聖誕帽（已有頭飾） |
| `supabase/update_118_maid_cat.sql`（已加進 all.sql） | `member_cat_guard` 多檢查：md 開頭只有站長小窩能用，其他小窩改回原本的貓。用 pg_get_functiondef 改，不蓋掉之前的更新，可重複跑 |

## 表情對照（mdSprite）
normal＝站長選的擔心臉（9 號五官＋5 號眼珠）、happy／wave＝笑眼、sleep＝坐著閉眼、love＝愛心眼、angry、cry（藍色眼淚）、surprised、**curl＝趴著閉眼睡（對方不在線時首頁會用）**、**loaf＝睜眼趴著（貼圖「耍廢中」）**。黑貓的眼睛、閉眼線用金色（不然看不到）。

## 測過的（模擬手機＋假後端，不是線上資料）
- 首頁最上面、聊天頭像、貼圖按鈕、貼圖面板（每張貼圖表情不同）、設定「我的貓」：沒有錯誤。
- update_118 在本機 Postgres：站長小窩換 md3 成功、一般小窩被改回、md9 被擋；all.sql 空資料庫跑兩次沒錯。

## 還沒做／要注意
1. **發布前**：update_118 要先請架主機的人在新主機跑（現在的 guard 不認得的名字會直接放行，沒跑的話懂程式的人可以自己換成女僕貓）。這個 SQL 沒有新 RPC，不用改 allowlist。
2. 等站長說「發吧」：把 `maid-cat` 合進 main → `python3 tools/bump.py` → commit（作者用站長帳號）→ push。CLAUDE.md「目前的狀態」補一條。
3. 站長小窩限定、使用者看不到，**不用發更新通知**（除非站長之後要開放給大家）。
4. 已知小問題：有幾張貼圖的道具位置照一般貓放（筆電、頭帶），套在女僕貓上會有點重疊；黑貓穿黑衣服身體和裙子分不太開（站長知道）。
5. 女僕貓圖比一般貓高，pix 的 viewBox 是正方形，所以整隻看起來稍小。
