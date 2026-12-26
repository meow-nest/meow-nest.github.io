/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// 遊戲：喵喵打字（11/29）
// 畫面像一台打字機：上面是「螢幕」（貓咪趴在螢幕上看你打字），下面一定是網站內建的喵喵鍵盤（聲音、配色跟聊天室一樣）。
// 電腦：實體鍵盤按哪個鍵，就幫你按喵喵鍵盤上的那一顆（KROWS 大千注音排列 → CODE2Z），畫面上的鍵跟著動。
// 「注音提示」開著時：每個字上面有注音、鍵盤上下一個要按的鍵會發光（有 1、2、3 順序）。注音是用 zhuyin.txt 的詞先算好的（ZHU，跟 ZH 一句一句對應）。
// 一分鐘挑戰（全站排行榜，中文／英文 × 喵喵鍵盤／電腦鍵盤 四個榜；手機自動用喵喵鍵盤、電腦自動用電腦鍵盤）、跟小窩的人比賽、在「跟朋友一起玩」開房間或隨機配對比賽。
// 中文句子裡的標點不用打（自動跳過）；英文要打空白。打錯的字要刪掉改對，整句對了才換下一句。打完印出一張「成績單」。
// 速度：中文＝每分鐘打對幾個字，英文＝每分鐘打對幾個字母（含空白）÷5（WPM）。正確率＝打對的字 ÷（打對＋打錯）。
// 比賽存檔在 game_state「typing」（家人模式會自動變成兩個人的那份、房間是房間的存檔）：{ r 第幾場, lang, idx 句子序號, ph: wait/go/end, by 邀請的人, pl 兩個人, ready:{uid:1}, res:{uid:{ms,acc,n,give,late}} }
//   進度用廣播 {ty:"p", r, n}（最多每 0.3 秒一次）。自己的紀錄存 localStorage mw_typing＋game_state「typing:uid前8碼」。
// 排行榜（update_90）：typing_start 先記開始時間 → 打完 typing_submit（伺服器檢查真的過了一分鐘、速度沒超過人類上限）→ typing_rank。
// 遊戲裡的喵喵鍵盤用 plain（沒有貼上、語音、表情），一次最多收 16 個字；電腦版不能貼上。
// 題庫：手寫的 ZH（68 句，注音在 ZHU）、EN（40 句）＋自動組句 GZH／GEN（句型 GZH_TPL／GEN_TPL，中文約 167 萬種、英文約 10 萬種）。
// 新增手寫句子：加在 ZH 最後面，同時在 ZHU 最後面加那句的注音（一個字一個音、空白隔開、標點不算）；英文加在 EN 最後面。
// 自動組句的詞只能加在每一組的最後面（不然同一個編號會變成別的句子，比賽中的兩個人會看到不一樣的句）；中文的詞要附上注音。
(function(){
const ZH = [
  "小貓今天也很努力地睡午覺。","窗外的小鳥一直在唱歌。","魚乾是世界上最好吃的東西。","主人回家的時候，我會去門口接你。",
  "下雨天最適合窩在被子裡。","紙箱再小，貓咪也坐得進去。","我把毛線球滾到沙發下面了。","早安！今天也要開開心心的。",
  "肚子餓了就叫一聲喵。","陽光照進來，地板變得暖暖的。","小貓偷偷跳上桌子看你打字。","晚安，明天見，記得夢到我。",
  "我們一起去公園散步吧。","你今天有沒有好好吃飯？","貓咪的尾巴會說很多話。","聽到罐頭打開的聲音就跑來了。",
  "把手機放下，摸摸我的頭。","星星很亮，月亮也很圓。","下班了，快點回家陪我。","生日快樂，願你天天都有好心情。",
  "小黃瓜出現的時候，貓咪嚇了一大跳。","我最喜歡你的笑容了。","冬天來了，要多穿一件衣服。","一起看電影，一起吃爆米花。",
  "貓咪在窗邊看雨，看了一整個下午。","你的手好溫暖，可以再摸一下嗎？","今天的天空藍得像大海一樣。","不管多晚，我都會等你回來。",
  "小貓把杯子推到地上，還假裝不是牠。","慢慢來，不用急，我都在。","吃飽了就想睡，睡醒了又想吃。","謝謝你一直陪在我身邊。",
  "這個週末我們去海邊玩好不好？","貓咪喝水的樣子好可愛。","我在路上看到一隻橘色的小貓。","你笑起來的時候眼睛會彎彎的。",
  "考試加油，你一定可以的。","外面好冷，快進來喝杯熱可可。","小貓學會開門了，大家要小心。","每天都要記得說我愛你。",
  "書桌上的貓比書還多。","喵的小窩是我們的秘密基地。","我把最大的那塊蛋糕留給你。","你的貓咪今天又長大了一點。",
  "早上起床，先伸個大懶腰。","今天想吃火鍋還是拉麵？","下次一起去看日出吧。","貓咪最討厭洗澡和吸塵器。",
  "我們拍一張照片當作紀念。","有你在的地方就是家。","小貓追著自己的尾巴轉圈圈。","今天工作辛苦了，好好休息。",
  "雨停了，路上有一道彩虹。","貓咪趴在鍵盤上，打出一堆亂碼。","你送的禮物我每天都會看。","小魚乾吃完了，要再去買。",
  "一起數星星，一起許願。","我的貓會在門口等我回家。","今天天氣很好，適合曬太陽。","睡前喝一杯溫牛奶。",
  "貓咪的鼻子濕濕的、涼涼的。","我們約好明年還要一起過生日。","小貓躲在窗簾後面，以為沒人看到。","開心的時候就要大聲笑出來。",
  "你是我最好的朋友。","打字打得越快，小貓就跑得越快。","假日睡到自然醒是最幸福的事。","把煩惱都丟掉，明天會更好。",
];
const ZHU = [
  "ㄒㄧㄠˇ ㄇㄠ ㄐㄧㄣ ㄊㄧㄢ ㄧㄝˇ ㄏㄣˇ ㄋㄨˇ ㄌㄧˋ ㄉㄜ˙ ㄕㄨㄟˋ ㄨˇ ㄐㄧㄠˋ",
  "ㄔㄨㄤ ㄨㄞˋ ㄉㄜ˙ ㄒㄧㄠˇ ㄋㄧㄠˇ ㄧ ㄓˊ ㄗㄞˋ ㄔㄤˋ ㄍㄜ",
  "ㄩˊ ㄍㄢ ㄕˋ ㄕˋ ㄐㄧㄝˋ ㄕㄤˋ ㄗㄨㄟˋ ㄏㄠˇ ㄔ ㄉㄜ˙ ㄉㄨㄥ ㄒㄧ",
  "ㄓㄨˇ ㄖㄣˊ ㄏㄨㄟˊ ㄐㄧㄚ ㄉㄜ˙ ㄕˊ ㄏㄡˋ ㄨㄛˇ ㄏㄨㄟˋ ㄑㄩˋ ㄇㄣˊ ㄎㄡˇ ㄐㄧㄝ ㄋㄧˇ",
  "ㄒㄧㄚˋ ㄩˇ ㄊㄧㄢ ㄗㄨㄟˋ ㄕˋ ㄏㄜˊ ㄨㄛ ㄗㄞˋ ㄅㄟˋ ㄗ˙ ㄌㄧˇ",
  "ㄓˇ ㄒㄧㄤ ㄗㄞˋ ㄒㄧㄠˇ ㄇㄠ ㄇㄧ ㄧㄝˇ ㄗㄨㄛˋ ㄉㄜ˙ ㄐㄧㄣˋ ㄑㄩˋ",
  "ㄨㄛˇ ㄅㄚˇ ㄇㄠˊ ㄒㄧㄢˋ ㄑㄧㄡˊ ㄍㄨㄣˇ ㄉㄠˋ ㄕㄚ ㄈㄚ ㄒㄧㄚˋ ㄇㄧㄢˋ ㄌㄜ˙",
  "ㄗㄠˇ ㄢ ㄐㄧㄣ ㄊㄧㄢ ㄧㄝˇ ㄧㄠˋ ㄎㄞ ㄎㄞ ㄒㄧㄣ ㄒㄧㄣ ㄉㄜ˙",
  "ㄉㄨˋ ㄗ˙ ㄜˋ ㄌㄜ˙ ㄐㄧㄡˋ ㄐㄧㄠˋ ㄧ ㄕㄥ ㄇㄧㄠ",
  "ㄧㄤˊ ㄍㄨㄤ ㄓㄠˋ ㄐㄧㄣˋ ㄌㄞˊ ㄉㄧˋ ㄅㄢˇ ㄅㄧㄢˋ ㄉㄜ˙ ㄋㄨㄢˇ ㄋㄨㄢˇ ㄉㄜ˙",
  "ㄒㄧㄠˇ ㄇㄠ ㄊㄡ ㄊㄡ ㄊㄧㄠˋ ㄕㄤˋ ㄓㄨㄛ ㄗ˙ ㄎㄢˋ ㄋㄧˇ ㄉㄚˇ ㄗˋ",
  "ㄨㄢˇ ㄢ ㄇㄧㄥˊ ㄊㄧㄢ ㄐㄧㄢˋ ㄐㄧˋ ㄉㄜˊ ㄇㄥˋ ㄉㄠˋ ㄨㄛˇ",
  "ㄨㄛˇ ㄇㄣˊ ㄧ ㄑㄧˇ ㄑㄩˋ ㄍㄨㄥ ㄩㄢˊ ㄙㄢˋ ㄅㄨˋ ㄅㄚ˙",
  "ㄋㄧˇ ㄐㄧㄣ ㄊㄧㄢ ㄧㄡˇ ㄇㄟˊ ㄧㄡˇ ㄏㄠˇ ㄏㄠˇ ㄔ ㄈㄢˋ",
  "ㄇㄠ ㄇㄧ ㄉㄜ˙ ㄧˇ ㄅㄚ ㄏㄨㄟˋ ㄕㄨㄛ ㄏㄣˇ ㄉㄨㄛ ㄏㄨㄚˋ",
  "ㄊㄧㄥ ㄉㄠˋ ㄍㄨㄢˋ ㄊㄡˊ ㄉㄚˇ ㄎㄞ ㄉㄜ˙ ㄕㄥ ㄧㄣ ㄐㄧㄡˋ ㄆㄠˇ ㄌㄞˊ ㄌㄜ˙",
  "ㄅㄚˇ ㄕㄡˇ ㄐㄧ ㄈㄤˋ ㄒㄧㄚˋ ㄇㄛ ㄇㄛ ㄨㄛˇ ㄉㄜ˙ ㄊㄡˊ",
  "ㄒㄧㄥ ㄒㄧㄥ ㄏㄣˇ ㄌㄧㄤˋ ㄩㄝˋ ㄌㄧㄤˋ ㄧㄝˇ ㄏㄣˇ ㄩㄢˊ",
  "ㄒㄧㄚˋ ㄅㄢ ㄌㄜ˙ ㄎㄨㄞˋ ㄉㄧㄢˇ ㄏㄨㄟˊ ㄐㄧㄚ ㄆㄟˊ ㄨㄛˇ",
  "ㄕㄥ ㄖˋ ㄎㄨㄞˋ ㄌㄜˋ ㄩㄢˋ ㄋㄧˇ ㄊㄧㄢ ㄊㄧㄢ ㄉㄡ ㄧㄡˇ ㄏㄠˇ ㄒㄧㄣ ㄑㄧㄥˊ",
  "ㄒㄧㄠˇ ㄏㄨㄤˊ ㄍㄨㄚ ㄔㄨ ㄒㄧㄢˋ ㄉㄜ˙ ㄕˊ ㄏㄡˋ ㄇㄠ ㄇㄧ ㄒㄧㄚˋ ㄌㄜ˙ ㄧ ㄉㄚˋ ㄊㄧㄠˋ",
  "ㄨㄛˇ ㄗㄨㄟˋ ㄒㄧˇ ㄏㄨㄢ ㄋㄧˇ ㄉㄜ˙ ㄒㄧㄠˋ ㄖㄨㄥˊ ㄌㄜ˙",
  "ㄉㄨㄥ ㄊㄧㄢ ㄌㄞˊ ㄌㄜ˙ ㄧㄠˋ ㄉㄨㄛ ㄔㄨㄢ ㄧ ㄐㄧㄢˋ ㄧ ㄈㄨˊ",
  "ㄧ ㄑㄧˇ ㄎㄢˋ ㄉㄧㄢˋ ㄧㄥˇ ㄧ ㄑㄧˇ ㄔ ㄅㄠˋ ㄇㄧˇ ㄏㄨㄚ",
  "ㄇㄠ ㄇㄧ ㄗㄞˋ ㄔㄨㄤ ㄅㄧㄢ ㄎㄢˋ ㄩˇ ㄎㄢˋ ㄌㄜ˙ ㄧ ㄓㄥˇ ㄍㄜ˙ ㄒㄧㄚˋ ㄨˇ",
  "ㄋㄧˇ ㄉㄜ˙ ㄕㄡˇ ㄏㄠˇ ㄨㄣ ㄋㄨㄢˇ ㄎㄜˇ ㄧˇ ㄗㄞˋ ㄇㄛ ㄧ ㄒㄧㄚˋ ㄇㄚ˙",
  "ㄐㄧㄣ ㄊㄧㄢ ㄉㄜ˙ ㄊㄧㄢ ㄎㄨㄥ ㄌㄢˊ ㄉㄜ˙ ㄒㄧㄤˋ ㄉㄚˋ ㄏㄞˇ ㄧ ㄧㄤˋ",
  "ㄅㄨˋ ㄍㄨㄢˇ ㄉㄨㄛ ㄨㄢˇ ㄨㄛˇ ㄉㄨ ㄏㄨㄟˋ ㄉㄥˇ ㄋㄧˇ ㄏㄨㄟˊ ㄌㄞˊ",
  "ㄒㄧㄠˇ ㄇㄠ ㄅㄚˇ ㄅㄟ ㄗ˙ ㄊㄨㄟ ㄉㄠˋ ㄉㄧˋ ㄕㄤˋ ㄏㄞˊ ㄐㄧㄚˇ ㄓㄨㄤ ㄅㄨˊ ㄕˋ ㄊㄚ",
  "ㄇㄢˋ ㄇㄢˋ ㄌㄞˊ ㄅㄨˊ ㄩㄥˋ ㄐㄧˊ ㄨㄛˇ ㄉㄡ ㄗㄞˋ",
  "ㄔ ㄅㄠˇ ㄌㄜ˙ ㄐㄧㄡˋ ㄒㄧㄤˇ ㄕㄨㄟˋ ㄕㄨㄟˋ ㄒㄧㄥˇ ㄌㄜ˙ ㄧㄡˋ ㄒㄧㄤˇ ㄔ",
  "ㄒㄧㄝˋ ㄒㄧㄝˋ ㄋㄧˇ ㄧ ㄓˊ ㄆㄟˊ ㄗㄞˋ ㄨㄛˇ ㄕㄣ ㄅㄧㄢ",
  "ㄓㄜˋ ㄍㄜ˙ ㄓㄡ ㄇㄛˋ ㄨㄛˇ ㄇㄣˊ ㄑㄩˋ ㄏㄞˇ ㄅㄧㄢ ㄨㄢˊ ㄏㄠˇ ㄅㄨˋ ㄏㄠˇ",
  "ㄇㄠ ㄇㄧ ㄏㄜ ㄕㄨㄟˇ ㄉㄜ˙ ㄧㄤˋ ㄗ˙ ㄏㄠˇ ㄎㄜˇ ㄞˋ",
  "ㄨㄛˇ ㄗㄞˋ ㄌㄨˋ ㄕㄤˋ ㄎㄢˋ ㄉㄠˋ ㄧ ㄓ ㄐㄩˊ ㄙㄜˋ ㄉㄜ˙ ㄒㄧㄠˇ ㄇㄠ",
  "ㄋㄧˇ ㄒㄧㄠˋ ㄑㄧˇ ㄌㄞˊ ㄉㄜ˙ ㄕˊ ㄏㄡˋ ㄧㄢˇ ㄐㄧㄥ ㄏㄨㄟˋ ㄨㄢ ㄨㄢ ㄉㄜ˙",
  "ㄎㄠˇ ㄕˋ ㄐㄧㄚ ㄧㄡˊ ㄋㄧˇ ㄧ ㄉㄧㄥˋ ㄎㄜˇ ㄧˇ ㄉㄜ˙",
  "ㄨㄞˋ ㄇㄧㄢˋ ㄏㄠˇ ㄌㄥˇ ㄎㄨㄞˋ ㄐㄧㄣˋ ㄌㄞˊ ㄏㄜ ㄅㄟ ㄖㄜˋ ㄎㄜˇ ㄎㄜˇ",
  "ㄒㄧㄠˇ ㄇㄠ ㄒㄩㄝˊ ㄏㄨㄟˋ ㄎㄞ ㄇㄣˊ ㄌㄜ˙ ㄉㄚˋ ㄐㄧㄚ ㄧㄠˋ ㄒㄧㄠˇ ㄒㄧㄣ",
  "ㄇㄟˇ ㄊㄧㄢ ㄉㄡ ㄧㄠˋ ㄐㄧˋ ㄉㄜˊ ㄕㄨㄛ ㄨㄛˇ ㄞˋ ㄋㄧˇ",
  "ㄕㄨ ㄓㄨㄛ ㄕㄤˋ ㄉㄜ˙ ㄇㄠ ㄅㄧˇ ㄕㄨ ㄏㄞˊ ㄉㄨㄛ",
  "ㄇㄧㄠ ㄇㄧㄠ ㄒㄧㄠˇ ㄨㄛ ㄕˋ ㄨㄛˇ ㄇㄣ˙ ㄉㄜ˙ ㄇㄧˋ ㄇㄧˋ ㄐㄧ ㄉㄧˋ",
  "ㄨㄛˇ ㄅㄚˇ ㄗㄨㄟˋ ㄉㄚˋ ㄉㄜ˙ ㄋㄚˋ ㄎㄨㄞˋ ㄉㄢˋ ㄍㄠ ㄌㄧㄡˊ ㄍㄟˇ ㄋㄧˇ",
  "ㄋㄧˇ ㄉㄜ˙ ㄇㄠ ㄇㄧ ㄐㄧㄣ ㄊㄧㄢ ㄧㄡˋ ㄓㄤˇ ㄉㄚˋ ㄌㄜ˙ ㄧ ㄉㄧㄢˇ",
  "ㄗㄠˇ ㄕㄤˋ ㄑㄧˇ ㄔㄨㄤˊ ㄒㄧㄢ ㄕㄣ ㄍㄜˋ ㄉㄚˋ ㄌㄢˇ ㄧㄠ",
  "ㄐㄧㄣ ㄊㄧㄢ ㄒㄧㄤˇ ㄔ ㄏㄨㄛˇ ㄍㄨㄛ ㄏㄞˊ ㄕˋ ㄌㄚ ㄇㄧㄢˋ",
  "ㄒㄧㄚˋ ㄘˋ ㄧ ㄑㄧˇ ㄑㄩˋ ㄎㄢˋ ㄖˋ ㄔㄨ ㄅㄚ˙",
  "ㄇㄠ ㄇㄧ ㄗㄨㄟˋ ㄊㄠˇ ㄧㄢˋ ㄒㄧˇ ㄗㄠˇ ㄏㄜˊ ㄒㄧ ㄔㄣˊ ㄑㄧˋ",
  "ㄨㄛˇ ㄇㄣˊ ㄆㄞ ㄧ ㄓㄤ ㄓㄠˋ ㄆㄧㄢˋ ㄉㄤ ㄗㄨㄛˋ ㄐㄧˋ ㄋㄧㄢˋ",
  "ㄧㄡˇ ㄋㄧˇ ㄗㄞˋ ㄉㄜ˙ ㄉㄧˋ ㄈㄤ ㄐㄧㄡˋ ㄕˋ ㄐㄧㄚ",
  "ㄒㄧㄠˇ ㄇㄠ ㄓㄨㄟ ㄓㄜ˙ ㄗˋ ㄐㄧˇ ㄉㄜ˙ ㄧˇ ㄅㄚ ㄓㄨㄢˇ ㄑㄩㄢ ㄑㄩㄢ",
  "ㄐㄧㄣ ㄊㄧㄢ ㄍㄨㄥ ㄗㄨㄛˋ ㄒㄧㄣ ㄎㄨˇ ㄌㄜ˙ ㄏㄠˇ ㄏㄠˇ ㄒㄧㄡ ㄒㄧˊ",
  "ㄩˇ ㄊㄧㄥˊ ㄌㄜ˙ ㄌㄨˋ ㄕㄤˋ ㄧㄡˇ ㄧˊ ㄉㄠˋ ㄘㄞˇ ㄏㄨㄥˊ",
  "ㄇㄠ ㄇㄧ ㄆㄚ ㄗㄞˋ ㄐㄧㄢˋ ㄆㄢˊ ㄕㄤˋ ㄉㄚˇ ㄔㄨ ㄧ ㄉㄨㄟ ㄌㄨㄢˋ ㄇㄚˇ",
  "ㄋㄧˇ ㄙㄨㄥˋ ㄉㄜ˙ ㄌㄧˇ ㄨˋ ㄨㄛˇ ㄇㄟˇ ㄊㄧㄢ ㄉㄨ ㄏㄨㄟˋ ㄎㄢˋ",
  "ㄒㄧㄠˇ ㄩˊ ㄍㄢ ㄔ ㄨㄢˊ ㄌㄜ˙ ㄧㄠˋ ㄗㄞˋ ㄑㄩˋ ㄇㄞˇ",
  "ㄧ ㄑㄧˇ ㄕㄨˇ ㄒㄧㄥ ㄒㄧㄥ ㄧ ㄑㄧˇ ㄒㄩˇ ㄩㄢˋ",
  "ㄨㄛˇ ㄉㄜ˙ ㄇㄠ ㄏㄨㄟˋ ㄗㄞˋ ㄇㄣˊ ㄎㄡˇ ㄉㄥˇ ㄨㄛˇ ㄏㄨㄟˊ ㄐㄧㄚ",
  "ㄐㄧㄣ ㄊㄧㄢ ㄊㄧㄢ ㄑㄧˋ ㄏㄣˇ ㄏㄠˇ ㄕˋ ㄏㄜˊ ㄕㄞˋ ㄊㄞˋ ㄧㄤˊ",
  "ㄕㄨㄟˋ ㄑㄧㄢˊ ㄏㄜ ㄧ ㄅㄟ ㄨㄣ ㄋㄧㄡˊ ㄋㄞˇ",
  "ㄇㄠ ㄇㄧ ㄉㄜ˙ ㄅㄧˊ ㄗ˙ ㄕ ㄕ ㄉㄜ˙ ㄌㄧㄤˊ ㄌㄧㄤˊ ㄉㄜ˙",
  "ㄨㄛˇ ㄇㄣˊ ㄩㄝ ㄏㄠˇ ㄇㄧㄥˊ ㄋㄧㄢˊ ㄏㄞˊ ㄧㄠˋ ㄧ ㄑㄧˇ ㄍㄨㄛˋ ㄕㄥ ㄖˋ",
  "ㄒㄧㄠˇ ㄇㄠ ㄉㄨㄛˇ ㄗㄞˋ ㄔㄨㄤ ㄌㄧㄢˊ ㄏㄡˋ ㄇㄧㄢˋ ㄧˇ ㄨㄟˊ ㄇㄟˊ ㄖㄣˊ ㄎㄢˋ ㄉㄠˋ",
  "ㄎㄞ ㄒㄧㄣ ㄉㄜ˙ ㄕˊ ㄏㄡˋ ㄐㄧㄡˋ ㄧㄠˋ ㄉㄚˋ ㄕㄥ ㄒㄧㄠˋ ㄔㄨ ㄌㄞˊ",
  "ㄋㄧˇ ㄕˋ ㄨㄛˇ ㄗㄨㄟˋ ㄏㄠˇ ㄉㄜ˙ ㄆㄥˊ ㄧㄡˇ",
  "ㄉㄚˇ ㄗˋ ㄉㄚˇ ㄉㄜ˙ ㄩㄝˋ ㄎㄨㄞˋ ㄒㄧㄠˇ ㄇㄠ ㄐㄧㄡˋ ㄆㄠˇ ㄉㄜ˙ ㄩㄝˋ ㄎㄨㄞˋ",
  "ㄐㄧㄚˋ ㄖˋ ㄕㄨㄟˋ ㄉㄠˋ ㄗˋ ㄖㄢˊ ㄒㄧㄥˇ ㄕˋ ㄗㄨㄟˋ ㄒㄧㄥˋ ㄈㄨˊ ㄉㄜ˙ ㄕˋ",
  "ㄅㄚˇ ㄈㄢˊ ㄋㄠˇ ㄉㄡ ㄉㄧㄡ ㄉㄧㄠˋ ㄇㄧㄥˊ ㄊㄧㄢ ㄏㄨㄟˋ ㄍㄥˋ ㄏㄠˇ",
];
const EN = [
  "the cat is sleeping in the sun","i love my little cat so much","good morning and have a nice day","the fish is on the table",
  "my cat likes to sit in a box","it is raining so we stay at home","please give me one more hug","the kitten is chasing its tail",
  "we can watch the stars tonight","you make me smile every day","the dog is barking at the cat","let us go to the park together",
  "i am hungry so feed me now","the moon is round and bright","my cat jumped on the keyboard","see you tomorrow and sweet dreams",
  "the bird is singing by the window","happy birthday to my best friend","do not push the cup off the desk","a warm cup of milk before bed",
  "the cat has soft and fluffy fur","we had pizza and ice cream","thank you for being with me","my cat is afraid of cucumbers",
  "the sky is blue and the sun is hot","we took a photo at the beach","the little cat found a sock","time to take a long cat nap",
  "she opened the door very slowly","he is reading a book in bed","the cat is hiding under the bed","we will meet again next week",
  "life is better with a cat","the kitten drinks water from a bowl","i made a cake for you","the snow is white and cold",
  "my cat says hello to you","we walked home in the rain","the red ball rolled under the sofa","play with me after school",
];
// ---- 自動組句（中文一百多萬種、英文十萬種）：每一段都先算好注音，句子用編號表示（race 兩邊才會一樣）----
const GZH = {
  T: [["今天早上", "ㄐㄧㄣ ㄊㄧㄢ ㄗㄠˇ ㄕㄤˋ"], ["昨天晚上", "ㄗㄨㄛˊ ㄊㄧㄢ ㄨㄢˇ ㄕㄤˋ"], ["下雨天", "ㄒㄧㄚˋ ㄩˇ ㄊㄧㄢ"], ["週末下午", "ㄓㄡ ㄇㄛˋ ㄒㄧㄚˋ ㄨˇ"], ["半夜三點", "ㄅㄢˋ ㄧㄝˋ ㄙㄢ ㄉㄧㄢˇ"], ["吃完飯以後", "ㄔ ㄨㄢˊ ㄈㄢˋ ㄧˇ ㄏㄡˋ"], ["放學的時候", "ㄈㄤˋ ㄒㄩㄝˊ ㄉㄜ˙ ㄕˊ ㄏㄡˋ"], ["下班回家後", "ㄒㄧㄚˋ ㄅㄢ ㄏㄨㄟˊ ㄐㄧㄚ ㄏㄡˋ"], ["每天晚上", "ㄇㄟˇ ㄊㄧㄢ ㄨㄢˇ ㄕㄤˋ"], ["天氣好的時候", "ㄊㄧㄢ ㄑㄧˋ ㄏㄠˇ ㄉㄜ˙ ㄕˊ ㄏㄡˋ"], ["生日那天", "ㄕㄥ ㄖˋ ㄋㄚˋ ㄊㄧㄢ"], ["過年的時候", "ㄍㄨㄛˋ ㄋㄧㄢˊ ㄉㄜ˙ ㄕˊ ㄏㄡˋ"], ["冬天的早上", "ㄉㄨㄥ ㄊㄧㄢ ㄉㄜ˙ ㄗㄠˇ ㄕㄤˋ"], ["夏天的午後", "ㄒㄧㄚˋ ㄊㄧㄢ ㄉㄜ˙ ㄨˇ ㄏㄡˋ"], ["睡覺之前", "ㄕㄨㄟˋ ㄐㄧㄠˋ ㄓ ㄑㄧㄢˊ"], ["星期一早上", "ㄒㄧㄥ ㄑㄧˊ ㄧ ㄗㄠˇ ㄕㄤˋ"], ["放假的時候", "ㄈㄤˋ ㄐㄧㄚˋ ㄉㄜ˙ ㄕˊ ㄏㄡˋ"], ["月亮出來的時候", "ㄩㄝˋ ㄌㄧㄤˋ ㄔㄨ ㄌㄞˊ ㄉㄜ˙ ㄕˊ ㄏㄡˋ"], ["一大早", "ㄧ ㄉㄚˋ ㄗㄠˇ"], ["傍晚的時候", "ㄅㄤ ㄨㄢˇ ㄉㄜ˙ ㄕˊ ㄏㄡˋ"], ["颱風天", "ㄊㄞˊ ㄈㄥ ㄊㄧㄢ"], ["下雪的時候", "ㄒㄧㄚˋ ㄒㄩㄝˇ ㄉㄜ˙ ㄕˊ ㄏㄡˋ"], ["聖誕節晚上", "ㄕㄥˋ ㄉㄢˋ ㄐㄧㄝˊ ㄨㄢˇ ㄕㄤˋ"], ["起床以後", "ㄑㄧˇ ㄔㄨㄤˊ ㄧˇ ㄏㄡˋ"], ["洗完澡以後", "ㄒㄧˇ ㄨㄢˊ ㄗㄠˇ ㄧˇ ㄏㄡˋ"], ["中午的時候", "ㄓㄨㄥ ㄨˇ ㄉㄜ˙ ㄕˊ ㄏㄡˋ"], ["考試前一天", "ㄎㄠˇ ㄕˋ ㄑㄧㄢˊ ㄧ ㄊㄧㄢ"], ["太陽下山以後", "ㄊㄞˋ ㄧㄤˊ ㄒㄧㄚˋ ㄕㄢ ㄧˇ ㄏㄡˋ"], ["放暑假的時候", "ㄈㄤˋ ㄕㄨˇ ㄐㄧㄚˋ ㄉㄜ˙ ㄕˊ ㄏㄡˋ"], ["肚子餓的時候", "ㄉㄨˋ ㄗ˙ ㄜˋ ㄉㄜ˙ ㄕˊ ㄏㄡˋ"]],
  S: [["小橘貓", "ㄒㄧㄠˇ ㄐㄩˊ ㄇㄠ"], ["胖胖的白貓", "ㄆㄤˋ ㄆㄤˋ ㄉㄜ˙ ㄅㄞˊ ㄇㄠ"], ["三花貓", "ㄙㄢ ㄏㄨㄚ ㄇㄠ"], ["我家的貓", "ㄨㄛˇ ㄐㄧㄚ ㄉㄜ˙ ㄇㄠ"], ["隔壁的小狗", "ㄍㄜˊ ㄅㄧˋ ㄉㄜ˙ ㄒㄧㄠˇ ㄍㄡˇ"], ["貓咪老大", "ㄇㄠ ㄇㄧ ㄌㄠˇ ㄉㄚˋ"], ["小黑貓", "ㄒㄧㄠˇ ㄏㄟ ㄇㄠ"], ["短腿的小貓", "ㄉㄨㄢˇ ㄊㄨㄟˇ ㄉㄜ˙ ㄒㄧㄠˇ ㄇㄠ"], ["愛睡覺的貓", "ㄞˋ ㄕㄨㄟˋ ㄐㄧㄠˋ ㄉㄜ˙ ㄇㄠ"], ["調皮的小貓", "ㄊㄧㄠˊ ㄆㄧˊ ㄉㄜ˙ ㄒㄧㄠˇ ㄇㄠ"], ["我們兩個", "ㄨㄛˇ ㄇㄣˊ ㄌㄧㄤˇ ㄍㄜ˙"], ["主人", "ㄓㄨˇ ㄖㄣˊ"], ["小倉鼠", "ㄒㄧㄠˇ ㄘㄤ ㄕㄨˇ"], ["我的好朋友", "ㄨㄛˇ ㄉㄜ˙ ㄏㄠˇ ㄆㄥˊ ㄧㄡˇ"], ["貓咪寶寶", "ㄇㄠ ㄇㄧ ㄅㄠˇ ㄅㄠˇ"], ["圓滾滾的小貓", "ㄩㄢˊ ㄍㄨㄣˇ ㄍㄨㄣˇ ㄉㄜ˙ ㄒㄧㄠˇ ㄇㄠ"], ["害羞的小貓", "ㄏㄞˋ ㄒㄧㄡ ㄉㄜ˙ ㄒㄧㄠˇ ㄇㄠ"], ["那隻灰貓", "ㄋㄚˋ ㄓ ㄏㄨㄟ ㄇㄠ"], ["流浪的小貓", "ㄌㄧㄡˊ ㄌㄤˋ ㄉㄜ˙ ㄒㄧㄠˇ ㄇㄠ"], ["愛撒嬌的貓", "ㄞˋ ㄙㄚ ㄐㄧㄠ ㄉㄜ˙ ㄇㄠ"], ["長毛的大貓", "ㄔㄤˊ ㄇㄠˊ ㄉㄜ˙ ㄉㄚˋ ㄇㄠ"], ["我和你", "ㄨㄛˇ ㄏㄜˊ ㄋㄧˇ"], ["小兔子", "ㄒㄧㄠˇ ㄊㄨˋ ㄗ˙"], ["戴眼鏡的貓", "ㄉㄞˋ ㄧㄢˇ ㄐㄧㄥˋ ㄉㄜ˙ ㄇㄠ"], ["住在樓下的貓", "ㄓㄨˋ ㄗㄞˋ ㄌㄡˊ ㄒㄧㄚˋ ㄉㄜ˙ ㄇㄠ"], ["貪吃的小貓", "ㄊㄢ ㄔ ㄉㄜ˙ ㄒㄧㄠˇ ㄇㄠ"], ["最勇敢的小貓", "ㄗㄨㄟˋ ㄩㄥˇ ㄍㄢˇ ㄉㄜ˙ ㄒㄧㄠˇ ㄇㄠ"], ["剛出生的小貓", "ㄍㄤ ㄔㄨ ㄕㄥ ㄉㄜ˙ ㄒㄧㄠˇ ㄇㄠ"], ["愛乾淨的貓", "ㄞˋ ㄍㄢ ㄐㄧㄥˋ ㄉㄜ˙ ㄇㄠ"], ["奶奶家的貓", "ㄋㄞˇ ㄋㄞˇ ㄐㄧㄚ ㄉㄜ˙ ㄇㄠ"]],
  P: [["在窗邊", "ㄗㄞˋ ㄔㄨㄤ ㄅㄧㄢ"], ["在沙發上", "ㄗㄞˋ ㄕㄚ ㄈㄚ ㄕㄤˋ"], ["在紙箱裡", "ㄗㄞˋ ㄓˇ ㄒㄧㄤ ㄌㄧˇ"], ["在公園裡", "ㄗㄞˋ ㄍㄨㄥ ㄩㄢˊ ㄌㄧˇ"], ["在被子裡", "ㄗㄞˋ ㄅㄟˋ ㄗ˙ ㄌㄧˇ"], ["在屋頂上", "ㄗㄞˋ ㄨ ㄉㄧㄥˇ ㄕㄤˋ"], ["在書桌上", "ㄗㄞˋ ㄕㄨ ㄓㄨㄛ ㄕㄤˋ"], ["在廚房裡", "ㄗㄞˋ ㄔㄨˊ ㄈㄤˊ ㄌㄧˇ"], ["在陽台上", "ㄗㄞˋ ㄧㄤˊ ㄊㄞˊ ㄕㄤˋ"], ["在大樹下", "ㄗㄞˋ ㄉㄚˋ ㄕㄨˋ ㄒㄧㄚˋ"], ["在門口", "ㄗㄞˋ ㄇㄣˊ ㄎㄡˇ"], ["在床底下", "ㄗㄞˋ ㄔㄨㄤˊ ㄉㄧˇ ㄒㄧㄚˋ"], ["在花園裡", "ㄗㄞˋ ㄏㄨㄚ ㄩㄢˊ ㄌㄧˇ"], ["在海邊", "ㄗㄞˋ ㄏㄞˇ ㄅㄧㄢ"], ["在車子裡", "ㄗㄞˋ ㄔㄜ ㄗ˙ ㄌㄧˇ"], ["在超市裡", "ㄗㄞˋ ㄔㄠ ㄕˋ ㄌㄧˇ"], ["在鍵盤上", "ㄗㄞˋ ㄐㄧㄢˋ ㄆㄢˊ ㄕㄤˋ"], ["在衣櫃裡", "ㄗㄞˋ ㄧ ㄍㄨㄟˋ ㄌㄧˇ"], ["在草地上", "ㄗㄞˋ ㄘㄠˇ ㄉㄧˋ ㄕㄤˋ"], ["在樓梯上", "ㄗㄞˋ ㄌㄡˊ ㄊㄧ ㄕㄤˋ"], ["在洗衣機旁邊", "ㄗㄞˋ ㄒㄧˇ ㄧ ㄐㄧ ㄆㄤˊ ㄅㄧㄢ"], ["在冰箱上面", "ㄗㄞˋ ㄅㄧㄥ ㄒㄧㄤ ㄕㄤˋ ㄇㄧㄢˋ"], ["在書架上", "ㄗㄞˋ ㄕㄨ ㄐㄧㄚˋ ㄕㄤˋ"], ["在小河邊", "ㄗㄞˋ ㄒㄧㄠˇ ㄏㄜˊ ㄅㄧㄢ"], ["在棉被上", "ㄗㄞˋ ㄇㄧㄢˊ ㄅㄟˋ ㄕㄤˋ"], ["在榻榻米上", "ㄗㄞˋ ㄊㄚˋ ㄊㄚˋ ㄇㄧˇ ㄕㄤˋ"], ["在電視前面", "ㄗㄞˋ ㄉㄧㄢˋ ㄕˋ ㄑㄧㄢˊ ㄇㄧㄢˋ"], ["在枕頭旁邊", "ㄗㄞˋ ㄓㄣˇ ㄊㄡˊ ㄆㄤˊ ㄅㄧㄢ"], ["在雨傘下面", "ㄗㄞˋ ㄩˇ ㄙㄢˇ ㄒㄧㄚˋ ㄇㄧㄢˋ"], ["在溜滑梯上", "ㄗㄞˋ ㄌㄧㄡ ㄏㄨㄚˊ ㄊㄧ ㄕㄤˋ"]],
  A: [["偷偷吃魚乾", "ㄊㄡ ㄊㄡ ㄔ ㄩˊ ㄍㄢ"], ["睡了一個好覺", "ㄕㄨㄟˋ ㄌㄜ˙ ㄧ ㄍㄜ˙ ㄏㄠˇ ㄐㄧㄠˋ"], ["追著毛線球跑", "ㄓㄨㄟ ㄓㄜ˙ ㄇㄠˊ ㄒㄧㄢˋ ㄑㄧㄡˊ ㄆㄠˇ"], ["看著外面的小鳥", "ㄎㄢˋ ㄓㄜ˙ ㄨㄞˋ ㄇㄧㄢˋ ㄉㄜ˙ ㄒㄧㄠˇ ㄋㄧㄠˇ"], ["打了一個大哈欠", "ㄉㄚˇ ㄌㄜ˙ ㄧ ㄍㄜ˙ ㄉㄚˋ ㄏㄚ ㄑㄧㄢˋ"], ["舔自己的腳掌", "ㄊㄧㄢˇ ㄗˋ ㄐㄧˇ ㄉㄜ˙ ㄐㄧㄠˇ ㄓㄤˇ"], ["等主人回家", "ㄉㄥˇ ㄓㄨˇ ㄖㄣˊ ㄏㄨㄟˊ ㄐㄧㄚ"], ["曬太陽", "ㄕㄞˋ ㄊㄞˋ ㄧㄤˊ"], ["玩捉迷藏", "ㄨㄢˊ ㄓㄨㄛ ㄇㄧˊ ㄘㄤˊ"], ["唱了一首歌", "ㄔㄤˋ ㄌㄜ˙ ㄧ ㄕㄡˇ ㄍㄜ"], ["偷看你打字", "ㄊㄡ ㄎㄢˋ ㄋㄧˇ ㄉㄚˇ ㄗˋ"], ["抓到一隻蝴蝶", "ㄓㄨㄚ ㄉㄠˋ ㄧ ㄓ ㄏㄨˊ ㄉㄧㄝˊ"], ["數天上的星星", "ㄕㄨˇ ㄊㄧㄢ ㄕㄤˋ ㄉㄜ˙ ㄒㄧㄥ ㄒㄧㄥ"], ["喝了一大碗水", "ㄏㄜ ㄌㄜ˙ ㄧ ㄉㄚˋ ㄨㄢˇ ㄕㄨㄟˇ"], ["伸了一個懶腰", "ㄕㄣ ㄌㄜ˙ ㄧ ㄍㄜ˙ ㄌㄢˇ ㄧㄠ"], ["發呆了好久", "ㄈㄚ ㄉㄞ ㄌㄜ˙ ㄏㄠˇ ㄐㄧㄡˇ"], ["把杯子推下去", "ㄅㄚˇ ㄅㄟ ㄗ˙ ㄊㄨㄟ ㄒㄧㄚˋ ㄑㄩˋ"], ["學會了開門", "ㄒㄩㄝˊ ㄏㄨㄟˋ ㄌㄜ˙ ㄎㄞ ㄇㄣˊ"], ["跳來跳去", "ㄊㄧㄠˋ ㄌㄞˊ ㄊㄧㄠˋ ㄑㄩˋ"], ["滾來滾去", "ㄍㄨㄣˇ ㄌㄞˊ ㄍㄨㄣˇ ㄑㄩˋ"], ["吃了三個罐頭", "ㄔ ㄌㄜ˙ ㄙㄢ ㄍㄜ˙ ㄍㄨㄢˋ ㄊㄡˊ"], ["和小狗做朋友", "ㄏㄜˊ ㄒㄧㄠˇ ㄍㄡˇ ㄗㄨㄛˋ ㄆㄥˊ ㄧㄡˇ"], ["偷偷許了一個願", "ㄊㄡ ㄊㄡ ㄒㄩˇ ㄌㄜ˙ ㄧ ㄍㄜ˙ ㄩㄢˋ"], ["等著吃晚餐", "ㄉㄥˇ ㄓㄜ˙ ㄔ ㄨㄢˇ ㄘㄢ"], ["看了一整天的雨", "ㄎㄢˋ ㄌㄜ˙ ㄧ ㄓㄥˇ ㄊㄧㄢ ㄉㄜ˙ ㄩˇ"], ["把襪子藏起來", "ㄅㄚˇ ㄨㄚˋ ㄗ˙ ㄘㄤˊ ㄑㄧˇ ㄌㄞˊ"], ["練習抓老鼠", "ㄌㄧㄢˋ ㄒㄧˊ ㄓㄨㄚ ㄌㄠˇ ㄕㄨˇ"], ["對著鏡子生氣", "ㄉㄨㄟˋ ㄓㄜ˙ ㄐㄧㄥˋ ㄗ˙ ㄕㄥ ㄑㄧˋ"], ["聽大家聊天", "ㄊㄧㄥ ㄉㄚˋ ㄐㄧㄚ ㄌㄧㄠˊ ㄊㄧㄢ"], ["慢慢地散步", "ㄇㄢˋ ㄇㄢˋ ㄉㄜ˙ ㄙㄢˋ ㄅㄨˋ"], ["找到一根羽毛", "ㄓㄠˇ ㄉㄠˋ ㄧ ㄍㄣ ㄩˇ ㄇㄠˊ"], ["跟影子玩", "ㄍㄣ ㄧㄥˇ ㄗ˙ ㄨㄢˊ"], ["打翻了花盆", "ㄉㄚˇ ㄈㄢ ㄌㄜ˙ ㄏㄨㄚ ㄆㄣˊ"], ["在玩紙球", "ㄗㄞˋ ㄨㄢˊ ㄓˇ ㄑㄧㄡˊ"], ["學小鳥叫", "ㄒㄩㄝˊ ㄒㄧㄠˇ ㄋㄧㄠˇ ㄐㄧㄠˋ"], ["畫了一張圖", "ㄏㄨㄚˋ ㄌㄜ˙ ㄧ ㄓㄤ ㄊㄨˊ"], ["寫了一封信", "ㄒㄧㄝˇ ㄌㄜ˙ ㄧ ㄈㄥ ㄒㄧㄣˋ"], ["偷偷哭了一下", "ㄊㄡ ㄊㄡ ㄎㄨ ㄌㄜ˙ ㄧ ㄒㄧㄚˋ"], ["笑得好開心", "ㄒㄧㄠˋ ㄉㄜ˙ ㄏㄠˇ ㄎㄞ ㄒㄧㄣ"], ["把自己捲成一團", "ㄅㄚˇ ㄗˋ ㄐㄧˇ ㄐㄩㄢˇ ㄔㄥˊ ㄧ ㄊㄨㄢˊ"]],
  O: [["小魚乾", "ㄒㄧㄠˇ ㄩˊ ㄍㄢ"], ["紙箱", "ㄓˇ ㄒㄧㄤ"], ["毛線球", "ㄇㄠˊ ㄒㄧㄢˋ ㄑㄧㄡˊ"], ["曬太陽", "ㄕㄞˋ ㄊㄞˋ ㄧㄤˊ"], ["被摸肚子", "ㄅㄟˋ ㄇㄛ ㄉㄨˋ ㄗ˙"], ["睡午覺", "ㄕㄨㄟˋ ㄨˇ ㄐㄧㄠˋ"], ["吃罐頭", "ㄔ ㄍㄨㄢˋ ㄊㄡˊ"], ["追蝴蝶", "ㄓㄨㄟ ㄏㄨˊ ㄉㄧㄝˊ"], ["窩在被子裡", "ㄨㄛ ㄗㄞˋ ㄅㄟˋ ㄗ˙ ㄌㄧˇ"], ["看窗外", "ㄎㄢˋ ㄔㄨㄤ ㄨㄞˋ"], ["玩逗貓棒", "ㄨㄢˊ ㄉㄡˋ ㄇㄠ ㄅㄤˋ"], ["喝溫牛奶", "ㄏㄜ ㄨㄣ ㄋㄧㄡˊ ㄋㄞˇ"], ["聽下雨的聲音", "ㄊㄧㄥ ㄒㄧㄚˋ ㄩˇ ㄉㄜ˙ ㄕㄥ ㄧㄣ"], ["跟你一起散步", "ㄍㄣ ㄋㄧˇ ㄧ ㄑㄧˇ ㄙㄢˋ ㄅㄨˋ"], ["躺在鍵盤上", "ㄊㄤˇ ㄗㄞˋ ㄐㄧㄢˋ ㄆㄢˊ ㄕㄤˋ"], ["鑽進袋子裡", "ㄗㄨㄢ ㄐㄧㄣˋ ㄉㄞˋ ㄗ˙ ㄌㄧˇ"], ["坐在你的腿上", "ㄗㄨㄛˋ ㄗㄞˋ ㄋㄧˇ ㄉㄜ˙ ㄊㄨㄟˇ ㄕㄤˋ"], ["聞新的東西", "ㄨㄣˊ ㄒㄧㄣ ㄉㄜ˙ ㄉㄨㄥ ㄒㄧ"], ["在高高的地方", "ㄗㄞˋ ㄍㄠ ㄍㄠ ㄉㄜ˙ ㄉㄧˋ ㄈㄤ"], ["吃冰淇淋", "ㄔ ㄅㄧㄥ ㄑㄧˊ ㄌㄧㄣˊ"], ["收到禮物", "ㄕㄡ ㄉㄠˋ ㄌㄧˇ ㄨˋ"], ["聽你唱歌", "ㄊㄧㄥ ㄋㄧˇ ㄔㄤˋ ㄍㄜ"], ["被抱抱", "ㄅㄟˋ ㄅㄠˋ ㄅㄠˋ"], ["睡在你旁邊", "ㄕㄨㄟˋ ㄗㄞˋ ㄋㄧˇ ㄆㄤˊ ㄅㄧㄢ"], ["看星星", "ㄎㄢˋ ㄒㄧㄥ ㄒㄧㄥ"]],
  W: [["每天都睡到中午", "ㄇㄟˇ ㄊㄧㄢ ㄉㄡ ㄕㄨㄟˋ ㄉㄠˋ ㄓㄨㄥ ㄨˇ"], ["吃很多很多魚", "ㄔ ㄏㄣˇ ㄉㄨㄛ ㄏㄣˇ ㄉㄨㄛ ㄩˊ"], ["在屋頂上看夕陽", "ㄗㄞˋ ㄨ ㄉㄧㄥˇ ㄕㄤˋ ㄎㄢˋ ㄒㄧˋ ㄧㄤˊ"], ["跟好朋友一起冒險", "ㄍㄣ ㄏㄠˇ ㄆㄥˊ ㄧㄡˇ ㄧ ㄑㄧˇ ㄇㄠˋ ㄒㄧㄢˇ"], ["住在很大的紙箱裡", "ㄓㄨˋ ㄗㄞˋ ㄏㄣˇ ㄉㄚˋ ㄉㄜ˙ ㄓˇ ㄒㄧㄤ ㄌㄧˇ"], ["去海邊抓螃蟹", "ㄑㄩˋ ㄏㄞˇ ㄅㄧㄢ ㄓㄨㄚ ㄆㄤˊ ㄒㄧㄝˋ"], ["學會飛起來", "ㄒㄩㄝˊ ㄏㄨㄟˋ ㄈㄟ ㄑㄧˇ ㄌㄞˊ"], ["當一天的國王", "ㄉㄤ ㄧ ㄊㄧㄢ ㄉㄜ˙ ㄍㄨㄛˊ ㄨㄤˊ"], ["有一間自己的房間", "ㄧㄡˇ ㄧ ㄐㄧㄢ ㄗˋ ㄐㄧˇ ㄉㄜ˙ ㄈㄤˊ ㄐㄧㄢ"], ["跟主人一起旅行", "ㄍㄣ ㄓㄨˇ ㄖㄣˊ ㄧ ㄑㄧˇ ㄌㄩˇ ㄒㄧㄥˊ"], ["在雪地裡打滾", "ㄗㄞˋ ㄒㄩㄝˇ ㄉㄧˋ ㄌㄧˇ ㄉㄚˇ ㄍㄨㄣˇ"], ["吃到全世界最好吃的罐頭", "ㄔ ㄉㄠˋ ㄑㄩㄢˊ ㄕˋ ㄐㄧㄝˋ ㄗㄨㄟˋ ㄏㄠˇ ㄔ ㄉㄜ˙ ㄍㄨㄢˋ ㄊㄡˊ"], ["被大家摸頭", "ㄅㄟˋ ㄉㄚˋ ㄐㄧㄚ ㄇㄛ ㄊㄡˊ"], ["坐火車去看海", "ㄗㄨㄛˋ ㄏㄨㄛˇ ㄔㄜ ㄑㄩˋ ㄎㄢˋ ㄏㄞˇ"], ["當一隻勇敢的貓", "ㄉㄤ ㄧ ㄓ ㄩㄥˇ ㄍㄢˇ ㄉㄜ˙ ㄇㄠ"], ["去月亮上散步", "ㄑㄩˋ ㄩㄝˋ ㄌㄧㄤˋ ㄕㄤˋ ㄙㄢˋ ㄅㄨˋ"], ["每天都有人陪我玩", "ㄇㄟˇ ㄊㄧㄢ ㄉㄡ ㄧㄡˇ ㄖㄣˊ ㄆㄟˊ ㄨㄛˇ ㄨㄢˊ"], ["把所有的毛線球都收集起來", "ㄅㄚˇ ㄙㄨㄛˇ ㄧㄡˇ ㄉㄜ˙ ㄇㄠˊ ㄒㄧㄢˋ ㄑㄧㄡˊ ㄉㄡ ㄕㄡ ㄐㄧˊ ㄑㄧˇ ㄌㄞˊ"], ["開一間貓咪咖啡店", "ㄎㄞ ㄧ ㄐㄧㄢ ㄇㄠ ㄇㄧ ㄎㄚ ㄈㄟ ㄉㄧㄢˋ"], ["永遠都不用洗澡", "ㄩㄥˇ ㄩㄢˇ ㄉㄡ ㄅㄨˋ ㄩㄥˋ ㄒㄧˇ ㄗㄠˇ"]],
  F: [["很開心", "ㄏㄣˇ ㄎㄞ ㄒㄧㄣ"], ["有點想睡", "ㄧㄡˇ ㄉㄧㄢˇ ㄒㄧㄤˇ ㄕㄨㄟˋ"], ["超級餓", "ㄔㄠ ㄐㄧˊ ㄜˋ"], ["好幸福", "ㄏㄠˇ ㄒㄧㄥˋ ㄈㄨˊ"], ["有一點害羞", "ㄧㄡˇ ㄧ ㄉㄧㄢˇ ㄏㄞˋ ㄒㄧㄡ"], ["很想你", "ㄏㄣˇ ㄒㄧㄤˇ ㄋㄧˇ"], ["非常好奇", "ㄈㄟ ㄔㄤˊ ㄏㄠˋ ㄑㄧˊ"], ["好緊張", "ㄏㄠˇ ㄐㄧㄣˇ ㄓㄤ"], ["很放鬆", "ㄏㄣˇ ㄈㄤˋ ㄙㄨㄥ"], ["覺得好溫暖", "ㄐㄩㄝˊ ㄉㄜˊ ㄏㄠˇ ㄨㄣ ㄋㄨㄢˇ"], ["有點無聊", "ㄧㄡˇ ㄉㄧㄢˇ ㄨˊ ㄌㄧㄠˊ"], ["心情很好", "ㄒㄧㄣ ㄑㄧㄥˊ ㄏㄣˇ ㄏㄠˇ"], ["被嚇了一跳", "ㄅㄟˋ ㄒㄧㄚˋ ㄌㄜ˙ ㄧ ㄊㄧㄠˋ"], ["又想吃東西了", "ㄧㄡˋ ㄒㄧㄤˇ ㄔ ㄉㄨㄥ ㄒㄧ ㄌㄜ˙"], ["想要抱抱", "ㄒㄧㄤˇ ㄧㄠˋ ㄅㄠˋ ㄅㄠˋ"]],
  X: [["，", ""]],
  L1: [["最喜歡", "ㄗㄨㄟˋ ㄒㄧˇ ㄏㄨㄢ"]],
  L2: [["了。", "ㄌㄜ˙"]],
  L3: [["如果我是一隻貓，我想要", "ㄖㄨˊ ㄍㄨㄛˇ ㄨㄛˇ ㄕˋ ㄧ ㄓ ㄇㄠ ㄨㄛˇ ㄒㄧㄤˇ ㄧㄠˋ"]],
  L4: [["。", ""]],
  L5: [["現在", "ㄒㄧㄢˋ ㄗㄞˋ"]],
  L6: [["今天", "ㄐㄧㄣ ㄊㄧㄢ"]],
};
const GZH_TPL = [["T", "X", "S", "P", "A", "L4"], ["S", "P", "A", "L4"], ["S", "L1", "O", "L2"], ["L3", "W", "L4"], ["T", "X", "S", "F", "L4"], ["S", "L6", "P", "A", "X", "L5", "F", "L4"]];
const GZH_W = [30, 20, 12, 4, 12, 22];   // 每種句型出現的機會
const GEN = {
  S: ["the little cat", "my orange cat", "a sleepy kitten", "our fluffy cat", "the black cat", "a tiny mouse", "the happy dog", "my best friend", "the lazy cat", "a hungry kitten", "the old cat", "a small bird", "the white rabbit", "my sister", "the brave kitten", "a funny puppy", "the shy cat", "grandma", "the baby cat", "a big brown bear"],
  V: ["is sleeping", "is eating fish", "is chasing a ball", "is looking at the moon", "is hiding", "is playing with a box", "is waiting for dinner", "is singing a song", "is reading a book", "is drinking milk", "is dreaming about fish", "is taking a nap", "is watching the birds", "is rolling around", "is jumping up and down", "is eating a cookie", "is drawing a picture", "is counting the stars", "is washing its face", "is smiling at me"],
  P: ["on the sofa", "under the bed", "in the garden", "by the window", "in a big box", "on the roof", "at the park", "in the kitchen", "next to the door", "on my desk", "in the rain", "under the table", "at the beach", "in the snow", "on the keyboard", "in the bathtub", "behind the tree", "on a warm blanket", "near the river", "in the car"],
  S2: ["my cat", "the kitten", "my friend", "our dog", "the little bird", "my mom", "the old cat", "everyone", "my brother", "the baby"],
  L: ["likes", "loves", "wants", "needs", "dreams about"],
  O: ["warm milk", "a big fish", "soft pillows", "sunny days", "long naps", "a red ball", "cat toys", "fresh water", "a new box", "ice cream", "hot soup", "a quiet room", "funny games", "green grass", "yellow flowers", "a cozy bed", "sweet cookies", "the blue sky", "a little song", "a big hug"],
  T: ["today", "every morning", "after lunch", "at night", "on sunday", "after school", "before bed", "in the summer", "on rainy days", "right now"],
  A: ["happy", "sleepy", "hungry", "busy", "quiet", "silly", "cute", "lazy", "excited", "calm"],
  L2: ["i think", "i know", "it is true that", "everyone says"],
  L3: ["feels", "looks", "is very", "seems"],
};
const GEN_TPL = [["S", "V", "P"], ["S2", "L", "O"], ["T", "S", "V", "P"], ["L2", "S2", "L", "O"], ["T", "S", "L3", "A"]];
const GEN_W = [30, 20, 25, 10, 15];
const ZH_PU = /[，。！？、；：「」…～,.!?]/;
const LANGS = { zh:{ n:"中文", unit:"字/分", u2:"字" }, en:{ n:"英文", unit:"WPM", u2:"個字母" } };
const DEVS = { m:"喵喵鍵盤", p:"電腦鍵盤" };
const R = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
// 句子編號：0～（手寫的句數－1）是上面手寫的句子；GBASE 以上是自動組的句子（同一個編號永遠是同一句）
const GBASE = 1000000;
function gsent(lang, n){
  const P = lang === "zh" ? GZH : GEN, TP = lang === "zh" ? GZH_TPL : GEN_TPL, t = n % TP.length; let m = Math.floor(n / TP.length);
  const parts = TP[t].map(k => { const a = P[k], x = a[m % a.length]; m = Math.floor(m / a.length); return x; });
  if(lang === "zh") return { s: parts.map(x => x[0]).join(""), zy: parts.map(x => x[1]).filter(Boolean).join(" ") };
  return { s: parts.join(" "), zy: "" };
}
function sentOf(lang, id){
  const H = lang === "zh" ? ZH : EN;
  if(id >= GBASE) return gsent(lang, id - GBASE);
  return { s: H[id] || H[0], zy: lang === "zh" ? (ZHU[id] || ZHU[0]) : "" };
}
const okId = (lang, i) => Number.isInteger(i) && ((i >= 0 && i < (lang === "zh" ? ZH.length : EN.length)) || (i >= GBASE && i < GBASE + 2147483647));
// 隨機挑 n 句（不重複）：大約 15% 是手寫的句子，其他是自動組的（照 GZH_W／GEN_W 的機會挑句型）
function pickIdx(lang, rnd, n){
  const H = lang === "zh" ? ZH : EN, W = lang === "zh" ? GZH_W : GEN_W, NT = W.length, sum = W.reduce((a, b) => a + b, 0), out = [], seen = new Set();
  for(let g = 0; out.length < n && g < n * 20; g++){
    let id;
    if(rnd() < .15) id = (rnd() * H.length) | 0;
    else { let r = rnd() * sum, t = 0; while(t < NT - 1 && r >= W[t]){ r -= W[t]; t++; } id = GBASE + t + NT * ((rnd() * 2e8) | 0); }
    const s = sentOf(lang, id).s; if(seen.has(s)) continue; seen.add(s); out.push(id);
  }
  return out;
}
// 一句話拆成：要顯示的字、要打的字（中文標點跳過）、每個字的注音
function prep(lang, idx){
  const o = sentOf(lang, idx), s = o.s, X = [...s], need = [], zy = lang === "zh" ? String(o.zy || "").split(" ") : [];
  X.forEach((c, i) => { if(!(lang === "zh" && ZH_PU.test(c))) need.push(i); });
  return { s, X, need, want: need.map(i => X[i]), zy };
}
// 速度：中文每分鐘幾個字，英文 WPM
const speed = (lang, n, ms) => ms > 0 ? Math.round((lang === "zh" ? n : n / 5) / (ms / 60000)) : 0;
// 電腦鍵盤（大千注音排列）：[code, 英文, 注音]，用來把實體鍵盤的鍵換成喵喵鍵盤上的注音鍵
const KROWS = [
  [["Digit1","1","ㄅ"],["Digit2","2","ㄉ"],["Digit3","3","ˇ"],["Digit4","4","ˋ"],["Digit5","5","ㄓ"],["Digit6","6","ˊ"],["Digit7","7","˙"],["Digit8","8","ㄚ"],["Digit9","9","ㄞ"],["Digit0","0","ㄢ"],["Minus","-","ㄦ"],["Backspace","⌫","⌫","w15"]],
  [["Tab","tab","","w15 dim"],["KeyQ","q","ㄆ"],["KeyW","w","ㄊ"],["KeyE","e","ㄍ"],["KeyR","r","ㄐ"],["KeyT","t","ㄔ"],["KeyY","y","ㄗ"],["KeyU","u","ㄧ"],["KeyI","i","ㄛ"],["KeyO","o","ㄟ"],["KeyP","p","ㄣ"]],
  [["CapsLock","caps","","w18 dim"],["KeyA","a","ㄇ"],["KeyS","s","ㄋ"],["KeyD","d","ㄎ"],["KeyF","f","ㄑ"],["KeyG","g","ㄕ"],["KeyH","h","ㄘ"],["KeyJ","j","ㄨ"],["KeyK","k","ㄜ"],["KeyL","l","ㄠ"],["Semicolon",";","ㄤ"],["Enter","enter","⏎","w18"]],
  [["ShiftLeft","shift","","w22 dim"],["KeyZ","z","ㄈ"],["KeyX","x","ㄌ"],["KeyC","c","ㄏ"],["KeyV","v","ㄒ"],["KeyB","b","ㄖ"],["KeyN","n","ㄙ"],["KeyM","m","ㄩ"],["Comma",",","ㄝ"],["Period",".","ㄡ"],["Slash","/","ㄥ"]],
  [["Space","ฅ 喵 ฅ","ฅ 一聲 ฅ","space"]],
];
// 大螢幕放大（zoom.js）時，事件座標要用放大後的畫面像素（不然喵喵鍵盤的「聰明觸控」會以為按到旁邊的鍵）
const ZM = () => { try{ return window.__zoom ? (+window.__zoom() || 1) : 1; }catch(e){ return 1; } };
const CODE2Z = {};
KROWS.flat().forEach(([c, e, z]) => { if(z && z.length === 1) CODE2Z[c] = z; });

App.registerGame({
  id: "typing",
  solo: true,
  added: "2026-11-29",
  name: "喵喵打字",
  desc: "一分鐘挑戰、全站排行，也能跟朋友比賽",
  icon: () => Pix.icon("chat"),
  mount(el, ctx){
    const { esc, SFX } = ctx;
    el.classList.add("tyRoot");
    const KEY = "typing:" + String(ctx.me.uid || "me").slice(0, 8), LK = "mw_typing";
    const touch = (() => { try{ return matchMedia("(hover:none), (pointer:coarse)").matches; }catch(e){ return true; } })();
    const dev = touch ? "m" : "p";   // 手機用喵喵鍵盤、電腦用實體鍵盤（排行榜分開比）
    let S = null, alive = true, stop = () => {}, lang = "zh", hint = true, rankLang = "zh", rankDev = dev, hotkeys = null;
    try{ S = JSON.parse(localStorage.getItem(LK) || "null"); }catch(e){}
    const norm = s => { s = s && typeof s === "object" ? s : {}; s.best = s.best && typeof s.best === "object" ? s.best : {}; s.n = s.n | 0; s.plays = s.plays | 0; s.hist = Array.isArray(s.hist) ? s.hist.slice(0, 10) : []; s.win = s.win | 0; s.race = s.race | 0; return s; };
    S = norm(S); if(S.lang === "en") lang = "en"; if(S.hint === false) hint = false;
    const keep = () => { S.lang = lang; S.hint = hint; try{ localStorage.setItem(LK, JSON.stringify(S)); }catch(e){} };
    const sync = () => ctx.update(KEY, st => { st = norm(st); for(const k in st.best) if(!S.best[k] || st.best[k].s > S.best[k].s) S.best[k] = st.best[k];
      S.n = Math.max(S.n, st.n); S.plays = Math.max(S.plays, st.plays); S.win = Math.max(S.win, st.win); S.race = Math.max(S.race, st.race); return { best:S.best, n:S.n, plays:S.plays, win:S.win, race:S.race, hist:S.hist }; }).catch(() => {});
    const cat = () => ctx.me.cat || "orange";
    const bk = (l, d) => l + "_" + d;
    const setKeys = f => { hotkeys = f; };
    const onKey = e => { if(hotkeys && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !(e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) hotkeys(e); };
    document.addEventListener("keydown", onKey);
    const cap = (txt, o) => `<button class="tyCap ${o.cls || ""}" ${o.attr || ""} ${o.dis ? "disabled" : ""}><span class="tyCapT">${txt}${o.sub ? `<small>${o.sub}</small>` : ""}</span>${o.hk && !touch ? `<em>${o.hk}</em>` : ""}</button>`;
    const langSw = (cur, attr) => `<div class="tySw">${Object.entries(LANGS).map(([k, L]) => cap(k === "zh" ? "中" : "EN", { cls: "sq" + (cur === k ? " on" : ""), attr: `${attr}="${k}"`, sub: L.n })).join("")}</div>`;
    const monitor = (inner, o) => `<div class="tyMon${o && o.cls ? " " + o.cls : ""}"><span class="tyPeek" id="tyPeek">${ctx.sprite(cat(), (o && o.face) || "normal")}</span><div class="tyScr">${inner}</div><i class="tyLed"></i></div>`;
    const peek = f => { const p = el.querySelector("#tyPeek"); if(p && p.dataset.f !== f){ p.dataset.f = f; p.innerHTML = ctx.sprite(cat(), f); } };
    // ---- 音效＋特效 ----
    const tone = (f, d, o) => { try{ SFX.tone && SFX.tone(f, d, o); }catch(e){} };
    const N = { C5:523, D5:587, E5:659, G5:784, A5:880, C6:1047, E6:1319, G6:1568 };
    const sfx = {
      tick: () => tone(660, .09, { vol:.22, type:"square" }),
      go: () => { tone(N.C6, .1, { vol:.25 }); tone(N.G6, .28, { vol:.22, delay:.08, type:"triangle" }); },
      line: () => [N.E5, N.G5, N.C6].forEach((f, i) => tone(f, .08, { vol:.2, delay:i * .05, type:"triangle" })),
      streak: () => [N.C6, N.E6, N.G6].forEach((f, i) => tone(f, .07, { vol:.16, delay:i * .05, type:"square", lp:4000 })),
      pass: () => { tone(500, .18, { to:1400, vol:.14, type:"sawtooth", lp:2500 }); tone(N.G6, .12, { vol:.12, delay:.15, type:"triangle" }); },
      warn: () => [0, 1, 2].forEach(i => tone(880, .07, { vol:.16, delay:i * .14, type:"square" })),
      win: () => { [N.C5, N.E5, N.G5, N.C6, N.E6, N.G6].forEach((f, i) => tone(f, .14, { vol:.24, delay:i * .09 })); tone(N.C6, .6, { vol:.2, delay:.6, type:"triangle" }); SFX.meow && setTimeout(() => SFX.meow(1.2, .5), 750); },
      lose: () => [N.G5, N.E5, N.C5, 392].forEach((f, i) => tone(f, .22, { vol:.2, delay:i * .2, type:"triangle" })),
      print: n => { for(let i = 0; i < n; i++) tone(1800 + (i % 2) * 300, .025, { vol:.08, delay:i * .075, type:"square", lp:5000 }); },
      stamp: () => { tone(140, .18, { to:60, vol:.35, type:"square", lp:900 }); },
    };
    const pop = (txt, cls, host) => { host = host || el.querySelector(".tyDeck"); if(!host) return; const d = document.createElement("div"); d.className = "tyPop " + (cls || ""); d.innerHTML = txt; host.appendChild(d); setTimeout(() => d.remove(), 1300); };
    function confetti(n){ const host = el.querySelector(".tyDeck"); if(!host) return; const cols = ["#ff9ec4","#8fe0c9","#ffd04a","#9fd8ff","#c9a0ff"];
      for(let i = 0; i < (n || 46); i++){ const d = document.createElement("i"); d.className = "tyConf"; d.style.left = (Math.random() * 100) + "%"; d.style.background = cols[i % cols.length];
        d.style.setProperty("--x", (Math.random() * 80 - 40) + "px"); d.style.setProperty("--r", (Math.random() * 720 - 360) + "deg"); d.style.animationDelay = (Math.random() * .5) + "s"; d.style.animationDuration = (1.4 + Math.random()) + "s"; host.appendChild(d); setTimeout(() => d.remove(), 3200); } }

    // ---------- 大廳 ----------
    function lobby(){
      stop(); stop = () => {};
      const b = S.best[bk(lang, dev)], P = ctx.partner(), canRace = !!(P || ctx.party);
      const hist = S.hist.filter(h => h.l === lang).slice(0, 3);
      el.innerHTML = `<div class="tyDeck">
        <div class="tyTitle">${["喵","喵","打","字"].map((c, i) => `<i style="--i:${i}">${c}</i>`).join("")}</div>
        ${monitor(`<div class="tyTerm"><p><span>&gt;</span> ${LANGS[lang].n}模式・${DEVS[dev]}</p>
          <p><span>&gt;</span> 最快紀錄 ${b ? `<b>${b.s}</b> ${LANGS[lang].unit}・正確率 ${b.a}%` : "<i>還沒有紀錄</i>"}</p>
          ${hist.length ? `<p><span>&gt;</span> 最近：${hist.map(h => h.s).join("、")} ${LANGS[lang].unit}</p>` : `<p><span>&gt;</span> 準備好了就按「一分鐘挑戰」</p>`}
          ${S.race ? `<p><span>&gt;</span> 比賽 ${S.win} 勝 / ${S.race} 場</p>` : ""}<p class="blink"><span>&gt;</span> _</p></div>`, { face: "happy" })}
        ${langSw(lang, "data-l")}
        <div class="tyMenu">
          ${cap("一分鐘挑戰", { cls: "pink big", attr: 'id="tyOne"', sub: "上全站排行榜", hk: "Enter ⏎" })}
          <div class="tyRow2">
            ${cap(canRace ? (ctx.party ? "跟" + esc(ctx.pw ? ctx.pw() : "朋友") + "比賽" : "跟 " + esc(P.name) + " 比") : "比賽", { cls: "mint", attr: 'id="tyRace"', sub: canRace ? "誰的小貓先到終點" : ctx.mode && ctx.mode() === "solo" ? "去「一起玩」配對" : "等 ta 加入就能比", dis: !canRace, hk: "R" })}
            ${cap("排行榜", { cls: "cream", attr: 'id="tyRank"', sub: "全站最快的喵", hk: "L" })}
          </div>
          ${cap("鍵盤設定・先試打看看", { cls: "cream sm", attr: 'id="tyKbSet"', hk: "K" })}
        </div>
        <div class="tyFoot">${lang === "zh" ? "標點不用打・打錯的字要刪掉改對" : "全部小寫・空白也要打"}<label class="tyHintSw"><input type="checkbox" id="tyHintC" data-nokb ${hint ? "checked" : ""}> 注音提示</label></div>
        ${ctx.party ? "" : `<div class="tyFoot2">想跟其他小窩的人比？到「跟其他小窩的朋友一起玩」配對喵喵打字</div>`}
      </div>`;
      el.querySelectorAll("[data-l]").forEach(b => b.addEventListener("click", () => { SFX.tap(); lang = b.dataset.l; keep(); lobby(); }));
      el.querySelector("#tyOne").addEventListener("click", () => { SFX.tap(); oneMin(); });
      el.querySelector("#tyHintC").addEventListener("change", e => { hint = e.target.checked; keep(); });
      const rb = el.querySelector("#tyRace"); if(rb && canRace) rb.addEventListener("click", () => { SFX.tap(); race(); });
      el.querySelector("#tyRank").addEventListener("click", () => { SFX.tap(); rankLang = lang; rankDev = dev; rank(); });
      el.querySelector("#tyKbSet").addEventListener("click", () => { SFX.tap(); kbSetup(lobby, true); });
      setKeys(e => { const k = e.key.toLowerCase(); if(k === "k"){ kbSetup(lobby, true); return; }
        if(k === "enter"){ e.preventDefault(); el.querySelector("#tyOne").click(); }
        else if(k === "r" && canRace) el.querySelector("#tyRace").click();
        else if(k === "l") el.querySelector("#tyRank").click();
        else if(k === "tab" || k === "arrowleft" || k === "arrowright"){ e.preventDefault(); lang = lang === "zh" ? "en" : "zh"; keep(); SFX.tap(); lobby(); } });
    }

    // 打字畫面：整台（螢幕＋鍵盤）捲到畫面裡，不用自己往下滑
    // 上面固定的「回小窩」那條（.gtop，遊戲中是 sticky）不能蓋到；放不下時以鍵盤整個看得到為優先
    const fit = () => setTimeout(() => { const d = el.querySelector(".tyDeck"); if(!d) return; const g = document.querySelector(".gtop"), gh = g && getComputedStyle(g).position === "sticky" ? g.getBoundingClientRect().height : 0;
      const r = d.getBoundingClientRect(), room = window.innerHeight - gh - 8;
      const top = r.height <= room ? window.scrollY + r.top - gh - 4 : window.scrollY + r.bottom - window.innerHeight + 6;
      if(Math.abs(top - window.scrollY) > 4) window.scrollTo({ top: Math.max(0, top), behavior: "auto" }); }, 60);
    // 打字中：藏右下角聊天按鈕（會蓋到鍵盤）；電腦寬螢幕：螢幕在左、鍵盤在右（body.tyWide 讓整個畫面變寬）
    const wide = () => dev === "p" && window.innerWidth >= 860;
    const desk = () => { const a = document.activeElement; if(a && a.id === "txt" && document.body.classList.contains("tyPlaying")) a.blur(); window.dispatchEvent(new Event("resize")); };   // 電腦右邊的聊天室：打字中藏起來、打完再出現（app.js deskSync）
    const play = host => { document.body.classList.add("tyPlaying"); if(host && wide()){ document.body.classList.add("tyWide"); host.classList.add("tySide"); } desk(); };
    const unplay = host => { document.body.classList.remove("tyPlaying", "tyWide"); if(host) host.classList.remove("tySide"); desk(); };
    const toTop = () => { const host = el.querySelector(".tyDeck"); if(!host) return; const g = document.querySelector(".gtop"), gh = g && getComputedStyle(g).position === "sticky" ? g.getBoundingClientRect().height : 0, r = host.getBoundingClientRect(); if(r.top < gh) window.scrollTo({ top: Math.max(0, window.scrollY + r.top - gh - 4), behavior: "smooth" }); };
    // ---------- 鍵盤設定・試打 ----------
    function kbSetup(back, open){
      stop(); setKeys(null);
      el.innerHTML = `<div class="tyDeck play"><div class="tyBar"><button class="tyX" id="tyBack">✕ 好了</button><span>鍵盤設定・試打</span><b></b></div><div id="tyHost"></div></div>`;
      const host = el.querySelector("#tyHost");
      host.innerHTML = monitor(`<div class="tyStat"><span>隨便打打看，這裡不算成績</span></div><div class="tyLine tyFree" id="tyFree"></div><div class="tyNext">按鍵盤上的「設定」可以換按鍵聲音、音量、配色、按鍵大小、打字動畫，跟聊天室是同一套設定</div>`, { cls: "play", face: "happy" }) + `<div class="tyKb" id="tyKb"></div>`;
      let T = []; play(host);
      const line = host.querySelector("#tyFree"), paint = () => { line.innerHTML = esc(T.join("")) + '<span class="cur">&nbsp;</span>'; };
      const kbEl = host.querySelector("#tyKb");
      const kb = ctx.keyboard(kbEl, { plain: true, startMode: lang === "en" ? "en" : "zh", enterLabel: "喵～",
        textBefore: () => T.join(""), commit: t => { T = T.concat([...String(t)]).slice(-40); paint(); peek("happy"); }, backspace: () => { T.pop(); paint(); }, send: () => { T = []; paint(); } });
      paint(); fit();
      // 電腦：實體鍵盤一樣會按畫面上的鍵
      const phys = e => { if(e.ctrlKey || e.metaKey || e.altKey) return; let b = null;
        if(e.key === "Backspace") b = kbEl.querySelector('.k[data-a="back"]'); else if(e.key === " ") b = kbEl.querySelector('.k[data-a="space"]'); else if(e.key === "Enter") b = kbEl.querySelector('.k[data-a="enter"]'); else if(e.key === "Escape"){ done(); return; } else if(e.repeat) return;
        else { const keys = [...kbEl.querySelectorAll(".row:not(.bottom) .k")], z = CODE2Z[e.code]; b = (z && keys.find(k => k.dataset.k === z)) || (e.key.length === 1 && keys.find(k => (k.dataset.k || "").toLowerCase() === e.key.toLowerCase())) || null; }
        if(!b) return; e.preventDefault(); const r = b.getBoundingClientRect(), ev = { bubbles:true, cancelable:true, clientX: (r.left + r.width / 2) * ZM(), clientY: (r.top + r.height / 2) * ZM(), pointerId: 7, isPrimary: true, pointerType: "touch" };
        b.dispatchEvent(new PointerEvent("pointerdown", ev)); b.dispatchEvent(new PointerEvent("pointerup", ev)); b.dispatchEvent(new PointerEvent("pointercancel", ev)); };
      document.addEventListener("keydown", phys);
      const done = () => { SFX.tap(); stop(); back(); };
      stop = () => { document.removeEventListener("keydown", phys); unplay(host); stop = () => {}; };
      el.querySelector("#tyBack").addEventListener("click", done);
      if(open) setTimeout(() => { const g = kbEl.querySelector(".setk"); if(g) g.click(); }, 250);   // 直接打開鍵盤設定
    }

    // ---------- 打字區（一分鐘挑戰和比賽共用）----------
    // o: { lang, idx:[句子序號], status:html, onStart, onChar(n), onDone }
    function typer(host, o){
      play(host);
      let si = 0, cur = prep(o.lang, o.idx[0]), T = [], ok = 0, bad = 0, started = 0, dead = false, comp = false, streak = 0, lastBad = 0;
      host.innerHTML = `${monitor(`<div class="tyStat" id="tyStat">${o.status || ""}</div><div class="tyLine${o.lang === "en" ? " en" : ""}" id="tyLine"></div><div class="tyNext" id="tyNext"></div><div class="tySpark" id="tySpark"></div>
`, { cls: "play" })}
        <div class="tyKb" id="tyKb"></div>${dev === "p" ? `<div class="tyTip">${o.lang === "zh" ? "用電腦鍵盤直接打注音（大千排列）：空白＝第一聲、再按空白或 Enter 送出，也可以用滑鼠點候選字" : "用電腦鍵盤直接打，畫面上的鍵盤會跟著按"}</div>` : ""}`;
      const line = host.querySelector("#tyLine"), nx = host.querySelector("#tyNext"), spark = host.querySelector("#tySpark");
      const cmp = () => { let n = 0; for(let j = 0; j < T.length && j < cur.want.length; j++) if(T[j] === cur.want[j]) n++; return n; };
      function paint(){
        const k = T.length; let h = "";
        cur.X.forEach((c, i) => { const j = cur.need.indexOf(i);
          if(j < 0){ const before = cur.need.filter(x => x < i).length; h += `<span class="pu${k >= before ? " ok" : ""}">${esc(c)}</span>`; return; }
          const t = T[j], cls = j < k ? (t === c ? "ok" : "bad") : j === k ? "cur" : "";
          const zy = o.lang === "zh" && hint && j === k && cur.zy[j] ? `<rt>${esc(cur.zy[j])}</rt>` : "";
          h += `<span class="${cls}${c === " " ? " sp" : ""}">${zy}${j < k && t !== c ? `<b>${esc(t === " " ? "␣" : t)}</b>` : ""}${c === " " ? "&nbsp;" : esc(c)}</span>`; });
        if(k > cur.want.length) h += `<span class="bad xtra">${esc(T.slice(cur.want.length).join(""))}</span>`;
        // 中文：標點跟前一個字黏在一起；英文：一個單字不要被拆到兩行
        line.innerHTML = o.lang === "en" ? h.replace(/((?:<span class="(?![^"]*\bsp\b)[^"]*">(?:(?!<\/span>).)*?<\/span>)+)/g, '<span class="g">$1</span>')
          : h.replace(/(<span class="[^"]*">(?:(?!<\/span>).)*?<\/span>)(<span class="pu[^"]*">[^<]*<\/span>)/g, '<span class="g">$1$2</span>');
        nx.textContent = o.idx[si + 1] != null ? "下一句　" + prep(o.lang, o.idx[si + 1]).s : "最後一句了！";
        showHint();
      }
      // 下一個要按的鍵：中文＝下一個字的注音，英文＝下一個字母
      function nextKeys(){
        if(!hint) return [];
        if(T.length < cur.want.length && T.every((c, j) => c === cur.want[j])){
          if(o.lang === "en") return [cur.want[T.length]];
          const z = cur.zy[T.length] || ""; const sy = [...z]; if(!/[ˊˇˋ˙]/.test(z)) sy.push(" "); return sy;
        }
        return ["⌫"];
      }
      let kb = null, mo = null, phys = null;
      function showHint(){
        const ks = nextKeys();
        if(kb){ const box = host.querySelector("#tyKb"); if(!box) return; box.querySelectorAll(".tyH").forEach(x => { x.classList.remove("tyH"); x.removeAttribute("data-o"); });
          ks.forEach((x, i) => { let b = null;
            if(x === "⌫") b = box.querySelector('.k[data-a="back"]'); else if(x === " ") b = box.querySelector('.k[data-a="space"]');
            else b = [...box.querySelectorAll(".row:not(.bottom) .k")].find(k => (k.dataset.k || "").toLowerCase() === x.toLowerCase());
            if(b){ b.classList.add("tyH"); if(ks.length > 1) b.setAttribute("data-o", (b.getAttribute("data-o") ? b.getAttribute("data-o") + "·" : "") + (i + 1)); } }); }
      }
      function burst(good){
        const c = line.querySelector(".cur") || line.lastElementChild; if(!c || !spark) return;
        const r = c.getBoundingClientRect(), b = spark.getBoundingClientRect();
        for(let i = 0; i < (good ? 4 : 6); i++){ const d = document.createElement("i"); d.className = good ? "" : "bad"; const a = Math.random() * 6.28, rr = 14 + Math.random() * 18;
          d.style.left = (r.left - b.left - 4) + "px"; d.style.top = (r.top - b.top + r.height / 2) + "px"; d.style.setProperty("--dx", Math.cos(a) * rr + "px"); d.style.setProperty("--dy", Math.sin(a) * rr + "px"); spark.appendChild(d); setTimeout(() => d.remove(), 450); }
      }
      function changed(prevLen){
        if(dead) return;
        if(!started && T.length){ started = performance.now(); o.onStart && o.onStart(); }
        let good = 0, wrong = 0;
        for(let j = prevLen; j < T.length; j++){ if(j < cur.want.length && T[j] === cur.want[j]) good++; else wrong++; }
        bad += wrong; const st0 = streak; streak = wrong ? 0 : streak + good;
        if(wrong){ const scr = host.querySelector(".tyScr"); if(scr){ scr.classList.remove("shake"); void scr.offsetWidth; scr.classList.add("shake"); } }
        if(!wrong && Math.floor(streak / 10) > Math.floor(st0 / 10)){ sfx.streak(); pop(`連打 ${Math.floor(streak / 10) * 10}！`, "mint", host.querySelector(".tyMon")); }
        if(T.length === cur.want.length && T.every((c, j) => c === cur.want[j])){
          ok += cur.want.length; si++; sfx.line(); peek("love"); pop(bad === lastBad ? "PERFECT!" : "完成！", bad === lastBad ? "gold" : "", host.querySelector(".tyMon")); lastBad = bad;
          const scr = host.querySelector(".tyScr"); if(scr){ scr.classList.remove("flash"); void scr.offsetWidth; scr.classList.add("flash"); }
          if(si >= o.idx.length){ paint(); o.onChar && o.onChar(ok); finish(); return; }
          cur = prep(o.lang, o.idx[si]); T = [];
          paint(); o.onChar && o.onChar(ok); return;
        }
        paint(); if(good || wrong) burst(!wrong); peek(wrong ? "surprised" : streak >= 8 ? "love" : "happy");
        o.onChar && o.onChar(ok + cmp());
      }
      kb = ctx.keyboard(host.querySelector("#tyKb"), { plain: true, startMode: o.lang === "en" ? "en" : "zh", enterLabel: "喵～",
        textBefore: () => T.join(""),
        commit: t => { t = [...String(t)]; if(o.lang === "zh") t = t.filter(c => !/\s/.test(c)); else t = t.map(c => c.toLowerCase()); if(!t.length || t.length > 16) return; const p = T.length; T = T.concat(t); changed(p); },   // 可以一個字一個字打，也可以打一整串注音一次送出（鍵盤最多組 12 個音）；中文按空白送出時多打的空白不算
        backspace: () => { if(T.length){ T.pop(); paint(); o.onChar && o.onChar(ok + cmp()); } },
        send: () => {} });
      // 喵喵鍵盤每次重畫按鍵後，把提示重新加上去
      const kbEl = host.querySelector("#tyKb"); let q = 0;
      mo = new MutationObserver(() => { if(q) return; q = requestAnimationFrame(() => { q = 0; if(!kbEl.querySelector(".tyH")) showHint(); }); });
      mo.observe(kbEl, { childList:true, subtree:true });
      // 電腦：實體鍵盤按哪個鍵，就幫你按喵喵鍵盤上的那一顆（注音用大千排列），畫面上的鍵會跟著動、有聲音
      const press = b => { const r = b.getBoundingClientRect(), ev = { bubbles:true, cancelable:true, clientX: (r.left + r.width / 2) * ZM(), clientY: (r.top + r.height / 2) * ZM(), pointerId: 7, isPrimary: true, pointerType: "touch" };
        b.dispatchEvent(new PointerEvent("pointerdown", ev)); b.dispatchEvent(new PointerEvent("pointerup", ev)); b.dispatchEvent(new PointerEvent("pointercancel", ev)); };
      phys = e => {
        if(dead || e.ctrlKey || e.metaKey || e.altKey || (e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) return;
        let b = null;
        if(e.key === "Backspace") b = kbEl.querySelector('.k[data-a="back"]');
        else if(e.key === " ") b = kbEl.querySelector('.k[data-a="space"]');
        else if(e.key === "Enter") b = kbEl.querySelector('.k[data-a="enter"]');
        else if(e.repeat) return;
        else { const keys = [...kbEl.querySelectorAll(".row:not(.bottom) .k")], z = CODE2Z[e.code];
          b = (z && keys.find(k => k.dataset.k === z)) || (e.key.length === 1 && keys.find(k => (k.dataset.k || "").toLowerCase() === e.key.toLowerCase())) || null; }
        if(!b) return;
        e.preventDefault(); press(b); };
      document.addEventListener("keydown", phys);
      if(window.__mock) window.__tyDbg = { cur: () => cur, type: t => { const p = T.length; T = T.concat([...t]); changed(p); }, back: () => { T.pop(); paint(); } };   // 測試用
      function finish(){ if(dead) return; dead = true; o.onDone && o.onDone(); }
      paint(); fit();
      return {
        stats: () => { const n = ok + cmp(); return { n, bad, ms: started ? performance.now() - started : 0, acc: n + bad ? Math.round(n / (n + bad) * 100) : 100, started: !!started }; },
        status: h => { const s = host.querySelector("#tyStat"); if(s) s.innerHTML = h; },
        stop: () => { dead = true; unplay(host); if(phys) document.removeEventListener("keydown", phys); if(mo) mo.disconnect(); const k = host.querySelector("#tyKb"); if(k) k.classList.add("off"); },
      };
    }

    // ---------- 成績單（從螢幕下面印出來）----------
    function receipt(o){
      const d = new Date(), p2 = n => String(n).padStart(2, "0");
      return `<div class="tyRcpt"><div class="tyRcIn">
        <div class="tyRcH">喵喵打字・成績單</div><div class="tyRcD">${d.getFullYear()}/${p2(d.getMonth() + 1)}/${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}　${esc(o.mode)}</div>
        <div class="tyRcBig">${o.big}<small>${o.unit}</small></div>
        ${o.rows.map(([a, b]) => `<div class="tyRcR"><span>${a}</span><i></i><b>${b}</b></div>`).join("")}
        ${o.note ? `<div class="tyRcN" id="${o.noteId || ""}">${o.note}</div>` : ""}
        <div class="tyStamp${o.stamp ? "" : " no"}">${ctx.sprite(cat(), o.face || "love")}<b>${esc(o.stamp || "")}</b></div>
      </div></div>`;
    }

    // ---------- 一分鐘挑戰 ----------
    function oneMin(){
      stop(); setKeys(null);
      const idx = pickIdx(lang, R((Date.now() % 2147483646) + 1), 60), LIM = 60000;
      el.innerHTML = `<div class="tyDeck play"><div class="tyBar"><button class="tyX" id="tyQuit">✕ 不玩了</button><span>${LANGS[lang].n}・一分鐘挑戰</span><b id="tyT">60</b></div><div class="tyTime"><i id="tyBar"></i></div><div id="tyHost"></div></div>`;
      let raf = 0, gone = false, t0 = 0;
      const stat = sp => `<span>速度 <b>${sp}</b> ${LANGS[lang].unit}</span><span>剩 <b class="tyLeft">${t0 ? Math.max(0, Math.ceil((LIM - (performance.now() - t0)) / 1000)) : 60}</b> 秒</span>`;   // 螢幕裡也看得到剩幾秒（電腦螢幕比較矮時上面那條會被捲走）
      const ty = typer(el.querySelector("#tyHost"), { lang, idx, status: stat(0) + `<span class="go">開始打字才計時・可以先按鍵盤上的「設定」</span>`,
        onStart: () => { t0 = performance.now(); tick(); ctx.rpc("typing_start", { p_lang: lang, p_dev: dev }).catch(() => {}); },   // 打第一個字才開始計時，也同時跟伺服器說開始了（排行榜要檢查真的打了一分鐘）
        onChar: n => { if(t0) ty.status(stat(speed(lang, n, Math.max(4000, performance.now() - t0)))); } });
      fit();
      function tick(){ if(gone) return; const left = Math.max(0, LIM - (performance.now() - t0));
        const bar = el.querySelector("#tyBar"); if(bar){ bar.style.width = (left / LIM * 100) + "%"; bar.classList.toggle("low", left < 10000); }
        const lf = el.querySelector(".tyLeft"); if(lf) lf.textContent = Math.ceil(left / 1000);
        const tt = el.querySelector("#tyT"); if(tt){ const v = Math.ceil(left / 1000); if(tt.textContent != v){ tt.textContent = v; if(v <= 5 && v > 0){ tt.classList.remove("tk"); void tt.offsetWidth; tt.classList.add("tk"); SFX.tone && SFX.tone(880, .05, { vol:.1, type:"square" }); } } }
        if(left <= 0){ end(); return; } raf = requestAnimationFrame(tick); }
      el.querySelector("#tyQuit").addEventListener("click", () => { SFX.tap(); lobby(); });
      stop = () => { gone = true; cancelAnimationFrame(raf); ty.stop(); };
      async function end(){
        gone = true; cancelAnimationFrame(raf); ty.stop();
        const st = ty.stats(), sp = speed(lang, st.n, LIM), key = bk(lang, dev), old = S.best[key], rec = (!old || sp > old.s) && st.acc >= 80 && st.n > 0;
        S.plays++; S.n += st.n; S.hist.unshift({ l:lang, d:dev, s:sp, a:st.acc, t:Date.now() }); S.hist = S.hist.slice(0, 10);
        if(rec) S.best[key] = { s:sp, a:st.acc, t:Date.now() };
        keep(); sync(); sfx.go(); setTimeout(() => sfx.print(14), 150); if(rec){ setTimeout(sfx.stamp, 1250); setTimeout(() => confetti(50), 1300); }
        const host = el.querySelector(".tyDeck"); if(!host) return;
        toTop();   // 成績單從整台的上面印出來：捲回上面
        const box = document.createElement("div"); box.className = "tyEnd";
        box.innerHTML = receipt({ mode: LANGS[lang].n + "・" + DEVS[dev], big: sp, unit: LANGS[lang].unit, face: rec ? "love" : "happy",
            rows: [["打對", st.n + " " + LANGS[lang].u2], ["打錯", st.bad + " 次"], ["正確率", st.acc + "%"], ["最快紀錄", (rec ? sp : old ? old.s : "—") + " " + LANGS[lang].unit]],
            note: st.acc < 80 ? "正確率要 80% 以上才會記錄喔" : st.n > 0 ? "上傳到排行榜中…" : "", noteId: "tyRk", stamp: rec ? "新紀錄" : st.acc >= 95 ? "好準" : "" })
          + `<div class="tyEndB">${cap("再挑戰", { cls: "pink", attr: 'id="tyAgain"', hk: "Enter" })}${cap("排行榜", { cls: "cream", attr: 'id="tyRankB"', hk: "L" })}${cap("回去", { cls: "cream", attr: 'id="tyLob"', hk: "Esc" })}</div>`;
        host.appendChild(box);
        box.querySelector("#tyAgain").addEventListener("click", () => { SFX.tap(); oneMin(); });
        box.querySelector("#tyLob").addEventListener("click", () => { SFX.tap(); lobby(); });
        box.querySelector("#tyRankB").addEventListener("click", () => { SFX.tap(); rankLang = lang; rankDev = dev; rank(); });
        setTimeout(() => setKeys(e => { const k = e.key.toLowerCase(); if(k === "enter"){ e.preventDefault(); oneMin(); } else if(k === "l"){ rankLang = lang; rankDev = dev; rank(); } else if(k === "escape") lobby(); }), 900);
        if(st.acc >= 80 && st.n > 0){
          let r = null, err = ""; try{ r = await ctx.rpc("typing_submit", { p_lang: lang, p_dev: dev, p_n: st.n, p_acc: st.acc }); }catch(e){ err = /typing_/i.test(String(e.message || e)) ? "排行榜還在準備中，等站長更新資料庫" : "連不上排行榜，等一下再試"; }
          const e = el.querySelector("#tyRk"); if(!e) return;
          e.textContent = err || (r && r.ok ? (r.rank ? `全站第 ${r.rank} 名（${DEVS[dev]}）` : "已經記錄") : r && r.why === "time" ? "這次沒有記到排行榜（開始的時間沒對上）" : "這次沒有記到排行榜");
        }
      }
    }

    // ---------- 比賽 ----------
    function race(){
      stop(); setKeys(null);
      let s = null, me = ctx.me.uid, ty = null, gone = false, prog = {}, t0 = 0, lastSend = 0, timer = 0, cd = 0, shownEnd = 0, startedR = 0;
      const uns = [];
      const ids = () => ctx.players().slice(0, 2);
      const other = () => ids().find(x => x !== me) || (ctx.partner() || {}).user_id;
      const nm = u => u === me ? "你" : ctx.nameOf(u);
      el.innerHTML = `<div class="tyDeck play"><div class="tyBar"><button class="tyX" id="tyQuit">✕ 回去</button><span id="tyRS">比賽</span><b></b></div><div class="tyTrack" id="tyTrack"></div><div id="tyRMain"></div></div>`;
      el.querySelector("#tyQuit").addEventListener("click", async () => { SFX.tap(); if(s && s.ph === "go" && ty && !(s.res || {})[me]) await giveUp(); lobby(); });
      const main = el.querySelector("#tyRMain");
      function track(){
        const T = el.querySelector("#tyTrack"); if(!T) return;
        const tot = s && s.idx ? Math.max(1, totOf(s)) : 1, us = s && s.ph !== "wait" && (s.pl || []).length ? s.pl : ids();
        T.innerHTML = us.map(u => { const r = (s && s.res || {})[u], fin = r && !r.give && !r.late, p = fin ? 1 : Math.min(1, (prog[u] || 0) / tot);
          return `<div class="tyLane${u === me ? " me" : ""}"><span class="tyName">${esc(nm(u))}</span><div class="tyRoad"><i class="tyDash"></i><span class="tyRunner${fin ? " fin" : p > 0 ? " run" : ""}" style="left:calc(${p * 100}% - ${p * 30}px)">${ctx.sprite(ctx.catOf(u), fin ? "love" : p > 0 ? "happy" : "normal")}</span><i class="tyGoal">${Pix.icon("fish")}</i></div><em>${Math.round(p * 100)}%</em></div>`; }).join("");
      }
      async function invite(l){
        const pl = ids(); if(pl.length < 2){ ctx.toast("對方還沒進來喔"); return; }
        const n = 3, rnd = R(1 + ((Math.random() * 2147483645) | 0));
        const idx = pickIdx(l, rnd, n);
        const ns = await ctx.update("typing", st => ({ r: ((st && st.r) | 0) + 1, lang: l, idx, ph: "wait", by: me, pl, ready: { [me]: 1 }, res: {}, at: Date.now() }));
        if(ns){ s = ns; paint(); ctx.notifyPartner(`${ctx.me.name} 在「喵喵打字」邀請你比賽！`); }
      }
      async function accept(){
        const ns = await ctx.update("typing", st => { if(!st || st.ph !== "wait") return undefined; st.ready = st.ready || {}; st.ready[me] = 1; if((st.pl || []).every(u => st.ready[u])){ st.ph = "go"; st.at = Date.now(); } return st; });
        if(ns){ s = ns; paint(); }
      }
      const fin = (x, u, r) => { x.res = x.res || {}; if(x.res[u]) return undefined; x.res[u] = r; if((x.pl || []).every(v => x.res[v])) x.ph = "end"; return x; };
      async function giveUp(){ const rr = s && s.r; await ctx.update("typing", x => (!x || x.r !== rr || x.ph !== "go") ? undefined : fin(x, me, { give: 1, n: ty ? ty.stats().n : 0 })); }
      const idxOf = st => { const a = Array.isArray(st.idx) ? st.idx.filter(i => okId(st.lang, i)).slice(0, 5) : []; return a.length ? a : [0]; };
      const totOf = st => idxOf(st).reduce((a, i) => a + prep(st.lang, i).want.length, 0);
      function startRace(){
        prog = {}; ahead = null; const rr = s.r, L = s.lang;
        main.innerHTML = monitor(`<div class="tyCount" id="tyCount">3</div><div class="tyCountS">${LANGS[L].n}・${idxOf(s).length} 句・先打完的贏</div>`, { cls: "play", face: "surprised" }); fit();
        track(); sfx.tick();
        let c = 3; clearInterval(cd); cd = setInterval(() => { if(gone || !s || s.r !== rr){ clearInterval(cd); return; } c--; const e = el.querySelector("#tyCount");
          if(c > 0){ if(e){ e.textContent = c; e.classList.remove("pop"); void e.offsetWidth; e.classList.add("pop"); } sfx.tick(); }
          else { clearInterval(cd); sfx.go(); pop("GO!", "big"); t0 = performance.now();
            ty = typer(main, { lang: L, idx: idxOf(s), status: `<span>比賽中</span><span class="go">開始！</span>`,
              onChar: n => { prog[me] = n; track(); lead(); const now = performance.now(); if(now - lastSend > 300){ lastSend = now; ctx.broadcast({ ty: "p", r: rr, n }); } }, onDone: () => done(rr) });
            clearTimeout(timer); timer = setTimeout(() => { if(!gone && s && s.r === rr && s.ph === "go" && !(s.res || {})[me]) timeUp(rr); }, 180000); } }, 900);
      }
      async function done(rr){
        const st = ty.stats(), ms = Math.round(performance.now() - t0); ctx.broadcast({ ty: "p", r: rr, n: st.n }); prog[me] = totOf(s); track();
        main.innerHTML = monitor(`<div class="tyTerm center"><p><b>打完了！</b></p><p>${(ms / 1000).toFixed(1)} 秒・正確率 ${st.acc}%</p><p class="blink">等對方打完…</p></div>`, { face: "love" }) + `<div class="tyMenu" id="tyWaitB"></div>`;
        waitBtn(rr);
        await ctx.update("typing", x => (!x || x.r !== rr || x.ph !== "go") ? undefined : fin(x, me, { ms, acc: st.acc, n: st.n }));
      }
      async function timeUp(rr){ const st = ty ? ty.stats() : { n:0, acc:100 }; if(ty) ty.stop();
        await ctx.update("typing", x => (!x || x.r !== rr || x.ph !== "go") ? undefined : fin(x, me, { ms: 0, acc: st.acc, n: st.n, late: 1 })); }
      // 收到的存檔先整理（隨機配對的對手改過程式也不會讓畫面壞掉）
      function normS(st){ st.lang = st.lang === "en" ? "en" : "zh"; st.r = +st.r || 0; st.pl = Array.isArray(st.pl) ? st.pl.filter(u => typeof u === "string").slice(0, 2) : [];
        st.res = st.res && typeof st.res === "object" ? st.res : {}; for(const u in st.res){ const r = st.res[u] || {}; st.res[u] = { ms: Math.max(0, +r.ms || 0), acc: Math.max(0, Math.min(100, r.acc | 0)), n: Math.max(0, r.n | 0), give: r.give ? 1 : 0, late: r.late ? 1 : 0 }; }
        st.ready = st.ready && typeof st.ready === "object" ? st.ready : {}; if(!["wait", "go", "end"].includes(st.ph)) st.ph = "end"; return st; }
      // 自己打完了、對方一直沒打完（離開了）：15 秒後可以按「不等了」直接結束，對方算沒打完
      function waitBtn(rr){ setTimeout(() => { const b = el.querySelector("#tyWaitB"); if(!b || gone || !s || s.r !== rr || s.ph !== "go") return;
        b.innerHTML = cap("不等了，結束比賽", { cls: "cream", attr: 'id="tyStopW"', sub: "對方算沒打完" });
        b.querySelector("#tyStopW").addEventListener("click", async () => { SFX.tap(); const o = other();
          await ctx.update("typing", x => { if(!x || x.r !== rr || x.ph !== "go") return undefined; x.res = x.res || {}; if(o && !x.res[o]) x.res[o] = { ms: 0, n: prog[o] || 0, acc: 0, late: 1 }; if((x.pl || []).every(v => x.res[v])) x.ph = "end"; return x; }); }); }, 15000); }
      function winner(st){ const pl = st.pl || [], rs = st.res || {}; const sc = u => { const r = rs[u] || {}; return r.give ? -1 : +r.ms > 0 ? 1e9 - +r.ms : (+r.n || 0); }; const a = pl[0], b = pl[1]; if(!b) return a; const x = sc(a), y = sc(b); return x === y ? null : x > y ? a : b; }
      const pickHtml = () => { const o = other(); return `${monitor(`<div class="tyTerm"><p><span>&gt;</span> ${o ? `對手：<b>${esc(nm(o))}</b>` : "對手還沒進來，等一下喔"}</p><p><span>&gt;</span> 兩個人打一樣的 3 句</p><p><span>&gt;</span> 先打完的小貓先吃到魚！</p><p class="blink"><span>&gt;</span> _</p></div>`, { face: "happy" })}
        ${langSw(lang, "data-rl")}<div class="tyMenu">${cap("邀請比賽", { cls: "mint big", attr: 'id="tyInv"', sub: o ? "對方按接受就開始" : "等對方進來", dis: !o, hk: "Enter ⏎" })}${cap("鍵盤設定・先試打看看", { cls: "cream sm", attr: 'id="tyKbSet2"' })}</div>`; };
      function bindPick(){
        main.querySelectorAll("[data-rl]").forEach(b => b.addEventListener("click", () => { SFX.tap(); lang = b.dataset.rl; keep(); main.innerHTML = pickHtml(); bindPick(); }));
        const iv = main.querySelector("#tyInv"); if(iv && !iv.disabled) iv.addEventListener("click", () => { SFX.tap(); invite(lang); });
        const ks = main.querySelector("#tyKbSet2"); if(ks) ks.addEventListener("click", () => { SFX.tap(); kbSetup(race, true); });
        setKeys(e => { const k = e.key.toLowerCase(); if(k === "enter" && main.querySelector("#tyInv:not([disabled])")){ e.preventDefault(); main.querySelector("#tyInv").click(); }
          else if(k === "tab" || k === "arrowleft" || k === "arrowright"){ e.preventDefault(); lang = lang === "zh" ? "en" : "zh"; keep(); SFX.tap(); main.innerHTML = pickHtml(); bindPick(); } else if(k === "escape") lobby(); });
      }
      const toPick = () => { if(ty){ ty.stop(); ty = null; } main.innerHTML = pickHtml(); bindPick(); };
      function paint(){
        if(gone) return; track();
        const st = el.querySelector("#tyRS");
        if(!s || (s.ph === "end" && !(s.pl || []).includes(me))){ if(st) st.textContent = "比賽"; if(!main.querySelector("#tyInv") || !s) toPick(); else { main.innerHTML = pickHtml(); bindPick(); } return; }
        if(st) st.textContent = "比賽・" + LANGS[s.lang].n;
        if(s.ph === "wait"){
          setKeys(null);
          const mine = s.by === me;
          main.innerHTML = mine ? `${monitor(`<div class="tyTerm center"><p>已經邀請 <b>${esc(nm(other()))}</b></p><p class="blink">等 ta 按接受…</p></div>`, { face: "normal" })}<div class="tyMenu">${cap("取消，重新選", { cls: "cream", attr: 'id="tyCancel"' })}</div>`
            : `${monitor(`<div class="tyTerm center"><p><b>${esc(nm(s.by))}</b> 邀請你比賽！</p><p>${LANGS[s.lang].n}・一共 3 句</p><p class="blink">先打完的贏</p></div>`, { face: "surprised" })}<div class="tyMenu">${cap("接受比賽", { cls: "pink big", attr: 'id="tyAcc"', hk: "Enter ⏎" })}${cap("換一種", { cls: "cream", attr: 'id="tyCancel"' })}${cap("鍵盤設定・先試打看看", { cls: "cream sm", attr: 'id="tyKbSet3"' })}</div>`;
          const k3 = main.querySelector("#tyKbSet3"); if(k3) k3.addEventListener("click", () => { SFX.tap(); kbSetup(race, true); });
          const a = main.querySelector("#tyAcc"); if(a){ a.addEventListener("click", () => { SFX.tap(); accept(); }); setKeys(e => { if(e.key === "Enter"){ e.preventDefault(); accept(); } }); }
          main.querySelector("#tyCancel").addEventListener("click", async () => { SFX.tap(); const rr = s.r; s = Object.assign({}, s, { ph: "end", pl: [] }); toPick();
            await ctx.update("typing", x => x && x.r === rr && x.ph === "wait" ? Object.assign(x, { ph: "end", pl: [], cancel: me }) : undefined); });
          return;
        }
        if(s.ph === "go"){
          setKeys(null);
          if(startedR !== s.r){ startedR = s.r; if(!(s.pl || []).includes(me)) main.innerHTML = monitor(`<div class="tyTerm center"><p>${esc(nm(s.pl[0]))} 和 ${esc(nm(s.pl[1]))} 正在比賽</p><p class="blink">看跑道上的小貓…</p></div>`); else if(!(s.res || {})[me]) startRace(); else main.innerHTML = monitor(`<div class="tyTerm center"><p class="blink">等對方打完…</p></div>`); }
          return;
        }
        if(s.ph === "end"){
          if(shownEnd === s.r) return; shownEnd = s.r; clearTimeout(timer); clearInterval(cd); if(ty){ ty.stop(); ty = null; }
          const w = winner(s), rs = s.res || {}, mr = rs[me] || {};
          if(w === me){ sfx.win(); setTimeout(() => confetti(60), 300); S.win++; } else if(w) sfx.lose(); else sfx.line(); S.race++; keep(); sync(); setTimeout(() => sfx.print(14), 150); if(w === me) setTimeout(sfx.stamp, 1250);
          const row = u => { const r = rs[u] || {}; return [esc(nm(u)) + (u === w ? " ★" : ""), r.give ? "放棄" : r.ms ? (r.ms / 1000).toFixed(1) + " 秒・" + speed(s.lang, r.n, r.ms) + " " + LANGS[s.lang].unit : "沒打完（" + (r.n || 0) + "）"]; };
          main.innerHTML = `<div class="tyEnd static">${receipt({ mode: "比賽・" + LANGS[s.lang].n, big: w === me ? "贏了！" : w ? "輸了…" : "平手", unit: "", face: w === me ? "love" : "cry",
              rows: (s.pl || []).map(row).concat(mr.acc != null ? [["我的正確率", mr.acc + "%"]] : []), stamp: w === me ? "勝利" : "" })}
            <div class="tyEndB">${cap("再比一場", { cls: "mint", attr: 'id="tyRe"', hk: "Enter" })}${cap("回去", { cls: "cream", attr: 'id="tyBk"', hk: "Esc" })}</div></div>`;
          toTop();
          main.querySelector("#tyRe").addEventListener("click", () => { SFX.tap(); s = Object.assign({}, s, { ph: "end", pl: [] }); toPick(); track(); });
          main.querySelector("#tyBk").addEventListener("click", () => { SFX.tap(); lobby(); });
          setKeys(e => { if(e.key === "Enter"){ e.preventDefault(); main.querySelector("#tyRe").click(); } else if(e.key === "Escape") lobby(); });
        }
      }
      uns.push(ctx.onState("typing", st => { if(!st || typeof st !== "object" || gone) return; st = normS(st); if(!s || st.r !== s.r) prog = {}; s = st; paint(); }));
      let ahead = null, oppDone = 0;
      const lead = () => { if(!s || s.ph !== "go" || !ty) return; const o = other(), a = prog[me] || 0, b = prog[o] || 0; if(a < 3 && b < 3) return; const now = a > b ? true : a < b ? false : ahead;
        if(ahead !== null && now !== ahead){ if(now){ sfx.pass(); pop("超車！", "mint"); } else { pop(esc(nm(o)) + " 超過你了！", "pink"); tone(300, .2, { to:180, vol:.14, type:"triangle" }); } } ahead = now; };
      uns.push(ctx.onBroadcast(p => { if(!p || p.ty !== "p" || p.from === me || !s || p.r !== s.r) return; prog[p.from] = p.n; track(); lead();
        if(ty && s.ph === "go" && p.n >= totOf(s) && oppDone !== s.r && !(s.res || {})[me]){ oppDone = s.r; sfx.warn(); pop(esc(nm(p.from)) + " 打完了！快一點！", "pink"); } }));
      if(ctx.onMembers) uns.push(ctx.onMembers(() => { if(!gone && (!s || s.ph === "end")) paint(); }));
      stop = () => { gone = true; clearTimeout(timer); clearInterval(cd); if(ty) ty.stop(); uns.forEach(f => { try{ f(); }catch(e){} }); };
      main.innerHTML = monitor(`<div class="tyTerm center"><p class="blink">讀取中…</p></div>`);
      ctx.getState("typing").then(r => { if(gone) return; s = r && r.state && typeof r.state === "object" ? normS(r.state) : null;
        if(s && (s.ph === "end" || (s.ph === "go" && Date.now() - (s.at || 0) > 200000) || (s.ph === "wait" && Date.now() - (s.at || 0) > 600000)))   // 10 分鐘前的邀請不算了
        s = Object.assign({}, s, { ph: "end", pl: [] });   // 上一場已經結束：直接到選比賽
        paint(); }).catch(() => { if(!gone) toPick(); });
    }

    // ---------- 排行榜 ----------
    async function rank(){
      stop(); stop = () => {};
      el.innerHTML = `<div class="tyDeck"><div class="tyBar"><button class="tyX" id="tyBack">✕ 回去</button><span>全站排行榜</span><b></b></div>
        ${langSw(rankLang, "data-kl")}<div class="tySw dev">${Object.entries(DEVS).map(([k, n]) => cap(n, { cls: "sm" + (rankDev === k ? " on" : ""), attr: `data-kd="${k}"` })).join("")}</div>
        <div id="tyRL" class="tyRL">${monitor(`<div class="tyTerm center"><p class="blink">讀取中…</p></div>`)}</div></div>`;
      el.querySelector("#tyBack").addEventListener("click", () => { SFX.tap(); lobby(); });
      el.querySelectorAll("[data-kl]").forEach(b => b.addEventListener("click", () => { SFX.tap(); rankLang = b.dataset.kl; rank(); }));
      el.querySelectorAll("[data-kd]").forEach(b => b.addEventListener("click", () => { SFX.tap(); rankDev = b.dataset.kd; rank(); }));
      setKeys(e => { const k = e.key.toLowerCase(); if(k === "escape") lobby(); else if(k === "tab" || k === "arrowleft" || k === "arrowright"){ e.preventDefault(); rankLang = rankLang === "zh" ? "en" : "zh"; rank(); } });
      const L0 = rankLang, D0 = rankDev;
      let r; try{ r = await ctx.rpc("typing_rank", { p_lang: L0, p_dev: D0 }); }catch(e){ const L = el.querySelector("#tyRL"); if(L) L.innerHTML = monitor(`<div class="tyTerm center"><p>${/typing_/i.test(String(e.message || e)) ? "排行榜還在準備中，等站長更新資料庫" : "讀不到排行榜，等一下再試"}</p></div>`, { face: "cry" }); return; }
      const L = el.querySelector("#tyRL"); if(!L || L0 !== rankLang || D0 !== rankDev || !r) return;
      const top = r.top || [], mine = r.mine, U = LANGS[L0].unit;
      const row = (x, my) => `<div class="tyRk${my ? " me" : ""}${x.rk <= 3 ? " t" + x.rk : ""}"><b class="tyRkN">${x.rk}</b><span class="c">${ctx.sprite(x.cat || cat(), x.rk === 1 ? "love" : "happy")}</span><span class="n">${my ? esc(ctx.me.name) + "（你）" : esc(x.name)}</span><em>${x.s}<small>${U}・${x.a}%</small></em></div>`;
      L.innerHTML = top.length ? `<div class="tyPod">${[1, 0, 2].map(i => top[i] ? `<div class="tyPd p${i + 1}"><span class="c">${ctx.sprite(top[i].cat || cat(), i === 0 ? "love" : "happy")}</span>${i === 0 ? `<i class="tyCrown">${Pix.icon("crown")}</i>` : ""}<b>${top[i].me ? esc(ctx.me.name) : esc(top[i].name)}</b><em>${top[i].s} ${U}</em><div class="tyPdB">${i + 1}</div></div>` : `<div class="tyPd p${i + 1} empty"><div class="tyPdB">${i + 1}</div></div>`).join("")}</div>
        <div class="tyRks">${top.slice(3).map(x => row(x, x.me)).join("")}${mine && !top.some(x => x.me) ? `<div class="tyGap">⋯</div>${row(mine, true)}` : ""}</div><div class="tyFoot2">共 ${r.total || top.length} 人上榜・正確率 80% 以上才算</div>`
        : monitor(`<div class="tyTerm center"><p>還沒有人上榜</p><p class="blink">第一名就是你的！</p></div>`, { face: "happy" });
    }

    this._stop = () => { alive = false; stop(); unplay(null); document.removeEventListener("keydown", onKey); };
    if(ctx.party) race(); else lobby();
    ctx.getState(KEY).then(r => { if(!alive || !r || !r.state) return; const c = norm(r.state); for(const k in c.best) if(!S.best[k] || c.best[k].s > S.best[k].s) S.best[k] = c.best[k]; S.win = Math.max(S.win, c.win); S.race = Math.max(S.race, c.race); keep(); if(el.querySelector(".tyTitle")) lobby(); }).catch(() => {});
  },
  unmount(){ if(this._stop) this._stop(); },
});
if(window.GameArt) window.GameArt.typing = () => `<span class="gaL" style="left:0;bottom:2%;width:46%">${Pix.sprite("orange","happy")}</span><span class="gaL tyGaK" style="right:2%;top:8%;width:46%"><i>喵</i><i>ㄇ</i><i>Ａ</i><i>ㄠ</i></span>`;
window.__typing = { ZH, EN, ZHU, prep, speed, sentOf, pickIdx, gsent };
})();
