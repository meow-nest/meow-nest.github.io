/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// 有代碼的訊息、通知用的英文（App 和 sw.js 都會載入，要很小）。
// i：訊息代碼（後端 docs/translate.md 7-4），{n} 這種是參數。代碼上線後不要改意思，要改就加新的。
self.I18N_PUSHES = self.I18N_PUSHES || {};
self.I18N_PUSH = self.I18N_PUSHES.en = {
  i: {
    "truce.end": "🏳️ Cool-down is over. Ready to talk? 💗",
    "truce.end_go": "🏳️ Cool-down is over. Go talk to them 💗",
    "fb.reply": "📮 The admin replied to your report: {t}",
    "game.call": "{n} is calling you to play “{g}”!",
    "game.ping": "🎮 {n}: something new in “{g}” — come take a look!"
  },
  // 遊戲 id → 英文名字（參數 g）
  g: {"fdaily": "Daily Fortune", "ftarot": "Cat Tarot", "fask": "Ask a Question", "fduo": "Match Reading", "banqi": "Meow Banqi", "battleship": "Meow Battleship", "bingo": "Meow Bingo", "tetris": "Meow Blocks", "boat": "Dragon Boat", "bowl": "Cat Bowls", "catlife": "A Cat's Life", "chess": "Meow Chess", "claw": "Claw Machine", "claw3d": "3D Claw Machine", "crispy": "Crunchy Squishies", "defense": "Guard the Cans", "dog": "Adopt a Puppy", "draw": "Draw & Guess", "fight": "Cat Fight", "fishing": "Fishing Contest", "gomoku": "Gomoku", "guess": "Bomb Number", "kitchen": "Meow Kitchen", "match3": "Meow Match", "meld": "Same Wavelength", "memory": "Cat Memory", "moqi": "Soulmate Quiz", "mpet": "Meow Pet", "nobump": "Don't Touch the Cat", "notes": "Notes", "pet": "Our Cats", "poison": "Don't Eat That One!", "pool": "Meow Pool", "quickdraw": "Quick Draw", "runaway": "Cat Escape", "runner": "Jumping Cat", "squish": "Squishy Cat", "catstack": "Cat Stack", "stars": "Star Jar", "stock": "Cat Stock Market", "typing": "Meow Typing", "voicedraw": "Voice Drawing", "whack": "Whack-a-Mouse", "wheel": "Pick for Me", "wolf": "Who Stole the Fish"},
  // 通知的內文（沒有代碼時，照種類）
  kind: {
    poke: "poked you 👉",
    image: "sent a photo 📷",
    voice: "sent a voice message 🎤",
    letter: "sent you a letter 💌",
    sticker: "sent a sticker 🐾"
  },
  // 貼圖（s）
  s: {},
  // 通知下面的按鈕
  act: { "回覆": "Reply", "看照片": "View photo", "聽語音": "Listen", "戳回去": "Poke back", "打開聊天室": "Open chat", "讀信": "Read", "也打個招呼": "Say hi back", "知道了": "Got it", "去玩": "Play" },
  name: { "喵的小窩": "Meow Nest", "喵喵備忘錄": "Meow Memo", "另一半": "Your partner" }
};
