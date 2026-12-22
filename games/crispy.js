/*! 喵喵小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// 遊戲：脆皮捏捏（舒壓小玩具，沒有分數）
// 在「喵喵脆皮超市」的籃子裡挑捏捏 → 放進購物籃 → 結帳（嗶）→ 放到桌上按壓：
// 外殼一塊一塊（PL）越壓越裂，裂到底就碎掉飛出去，裡面的內餡（FILL）擠出來、流下來、冒泡泡…
// 圖全部是 24x24 的像素格（ART 裡用畫筆畫），聲音全部 WebAudio 合成。
// 只把購物籃存在這支手機（localStorage mw_crispy），不上傳。
(function(){
let G = 24; const OL = "#5a3b2e";   // G＝這個捏捏的格子大小：一般 24x24，特別大的（big）36x36，桌上放大 1.5 倍
// ---------- 內餡 ----------
// k：ooze 擠出來、drip 慢慢滴、liquid 一直流、slime 可以拉絲、fizz 冒泡泡、sparkle 亮晶晶
const FILL = {
  cream:   { n: "香草奶油", c: ["#fff6e0", "#efd9ae"], k: "ooze" },
  custard: { n: "卡士達",   c: ["#ffe17a", "#eebc3e"], k: "ooze" },
  choco:   { n: "巧克力",   c: ["#8a5232", "#643620"], k: "ooze" },
  berry:   { n: "草莓牛奶", c: ["#ffd0dc", "#f2a2b8"], k: "drip" },
  jam:     { n: "草莓果醬", c: ["#ec4d66", "#b92a43"], k: "drip" },
  juice:   { n: "橘子汁",   c: ["#ffe27e", "#ffc23f"], k: "liquid" },
  melon:   { n: "西瓜汁",   c: ["#ffb9c2", "#ff8e9e"], k: "liquid" },
  grape:   { n: "青葡萄史萊姆", c: ["#d6f09a", "#a9d35c"], k: "slime" },
  caramel: { n: "焦糖",     c: ["#d88a3c", "#a95c1e"], k: "drip" },
  peanut:  { n: "花生醬",   c: ["#d9a066", "#b07a40"], k: "ooze" },
  soda:    { n: "檸檬汽水", c: ["#fff4a6", "#ffe060"], k: "fizz" },
  yolk:    { n: "流心蛋黃", c: ["#ffb52e", "#e88412"], k: "drip" },
  mochi:   { n: "櫻花麻糬", c: ["#ffe3ee", "#f6bdd2"], k: "slime" },
  honey:   { n: "蜂蜜",     c: ["#ffc93d", "#e59a12"], k: "drip" },
  milk:    { n: "牛奶",     c: ["#ffffff", "#e3ecf5"], k: "liquid" },
  marsh:   { n: "棉花糖",   c: ["#ffe1ec", "#f5b9cf"], k: "ooze" },
  glitter: { n: "彩虹亮片", c: ["#fff4fb", "#e9d6ff"], k: "sparkle" },
  matcha:  { n: "抹茶奶油", c: ["#bfe08f", "#8dba5e"], k: "ooze" },
  cmilk:   { n: "巧克力牛奶", c: ["#c59068", "#9a6640"], k: "liquid" },
  butter:  { n: "奶油",     c: ["#fff1b8", "#f2d27a"], k: "ooze" },
  vanilla: { n: "香草冰淇淋", c: ["#fffaf0", "#f3e3c4"], k: "ooze" },
  mint:    { n: "薄荷糖漿", c: ["#c9f3e2", "#8fdcbf"], k: "drip" },
  sesame:  { n: "黑芝麻",   c: ["#4f474a", "#2e292b"], k: "ooze" },
  water:   { n: "水",       c: ["#c4e8ff", "#8fd0f5"], k: "liquid" },
  redbean: { n: "紅豆沙",   c: ["#a8484a", "#7a2c2e"], k: "ooze" },   // 12/22 冬至
  taro:    { n: "芋泥",     c: ["#dcc6ef", "#bb9ddb"], k: "ooze" },
};
// ---------- 走道 ----------
const AISLE = [
  { id: "ty",    n: "冬至湯圓舖", bg: "#fff1ec", bg2: "#fbdcd2", sign: "#d0566a" },   // 12/22 冬至
  { id: "bread", n: "麵包坊", bg: "#ffe9c2", bg2: "#f8d9a0", sign: "#d98b3a" },
  { id: "fruit", n: "水果攤", bg: "#dff3d2", bg2: "#c7e6b6", sign: "#5fa35a" },
  { id: "sweet", n: "甜點櫃", bg: "#ffe0ea", bg2: "#f9c9d8", sign: "#e0708f" },
  { id: "bfast", n: "早餐區", bg: "#dcecff", bg2: "#c4dcf7", sign: "#5f8fd0" },
  { id: "meow",  n: "喵喵區", bg: "#ece0ff", bg2: "#dccbf7", sign: "#9a72d0" },
  { id: "snack", n: "硬脆零食", bg: "#fff0d6", bg2: "#f7deb2", sign: "#c9772f" },   // 12/10：大家說硬硬的最好玩
  { id: "candy", n: "糖果屋",   bg: "#e0f4ff", bg2: "#c9e8fa", sign: "#3f9fd0" },
  { id: "gem",   n: "寶石礦坑", bg: "#e9e5f5", bg2: "#d7d0ec", sign: "#6a5fa8" },
  { id: "sea",   n: "海邊小攤", bg: "#fff3d9", bg2: "#ffe6b3", sign: "#2f9fb8" },
  { id: "xmas",  n: "聖誕市集", bg: "#e5f3e2", bg2: "#cfe8cb", sign: "#c8323f" },
  { id: "burst", n: "爆漿專區", bg: "#ffe6da", bg2: "#ffd2bf", sign: "#e0603a" },   // 12/10：壓破會噴出來
  { id: "qq",    n: "QQ軟軟",   bg: "#fdf0ff", bg2: "#f3dcfb", sign: "#c06bd6" },   // 12/10：很軟、不會破
  { id: "slow",  n: "慢慢回彈", bg: "#eef6e6", bg2: "#dcecd0", sign: "#6fa04f" },
  { id: "giant", n: "超大區",   bg: "#fff5c9", bg2: "#ffe9a0", sign: "#d39a16" },   // 12/10：特別大
];
// 手感（fe）：hard 硬脆（預設，外殼會裂）／burst 爆漿（外殼一破，裡面有壓力會噴出來、流滿桌）／soft 軟軟（薄薄的脆皮會碎，裡面很軟、可以整個壓扁，sk 是哪一種軟）
// SOFT（脆皮還沒碎的時候整顆會變形）：k 彈簧硬度、c 阻尼（越小越會晃）、A 鼓起來多少、sig 影響範圍、fol 拖的時候黏著走多少、mem 慢回彈、plastic 捏了就留著形狀
// cl（脆皮碎了以後裡面的黏土）：push 多好壓扁、min 最薄可以多薄、rad 手指範圍、sl 多會攤開（越小越會流）、drag 拖的時候黏多少、gd 放開後凹痕多久彈回（毫秒）、osc 彈回來時抖幾下
const SOFT = {
  jelly:   { n: "Q彈抖抖",   k: 520, c: 7,  A: 2.0, sig: 5,   fol: .2,  spread: .05, cl: { push: 1.6, min: .05, rad: 1.1, sl: .3,  drag: 1,   gd: 750,  osc: 3 } },
  mochi:   { n: "黏黏拉長",   k: 55,  c: 10, A: 2.6, sig: 6,   fol: .9,  spread: .06, cl: { push: 1.2, min: .08, rad: 1.2, sl: .5,  drag: 1.35, gd: 520 } },
  squishy: { n: "蓬蓬軟軟",   k: 150, c: 12, A: 3.4, sig: 7,   fol: .25, spread: .1,  cl: { push: 1.9, min: .05, rad: 1.45, sl: .3, drag: 1,   gd: 620 } },
  water:   { n: "水水晃晃",   k: 80,  c: 2.2, A: 2.4, sig: 8,  fol: .35, spread: .07, cl: { push: 1.5, min: .04, rad: 1.3, sl: .13, drag: .8,  gd: 950,  osc: 2 } },
  foam:    { n: "慢慢回彈",   k: 0,   c: 0,  A: 2.8, sig: 6,   fol: .1,  spread: .08, mem: .32, cl: { push: 1.4, min: .06, rad: 1.2, sl: .34, drag: .7, gd: 2300 } },
  dough:   { n: "捏成什麼形狀都行", k: 0, c: 0, A: 2.2, sig: 5.5, fol: .7, spread: .05, plastic: 1, cl: { push: 1.05, min: .1, rad: 1, sl: .62, drag: 1.2, gd: 200 } },
  slime:   { n: "軟爛流動",   k: 22,  c: 5,  A: 1.8, sig: 6.5, fol: 1.1, spread: .05, cl: { push: 1.6, min: .03, rad: 1.2, sl: .1,  drag: 1.3, gd: 300 } },
  cloud:   { n: "輕飄飄",     k: 110, c: 6,  A: 4.6, sig: 9,   fol: .2,  spread: .14, cl: { push: 2.3, min: .04, rad: 1.7, sl: .26, drag: .9,  gd: 820 } },
};
// ---------- 捏捏 ----------
// hard 硬度（越大要壓越久）、pl 外殼塊數（越多越碎）、th 聲音厚度（0 清脆～1 低沉）
const IT = [
  // 12/22 冬至湯圓舖
  { id: "tycat",   a: "ty", n: "湯圓小貓",   f: "sesame",  fe: "soft", sk: "mochi", hard: .5, pl: 14, th: .3, d: "糯米皮脆脆的，裡面黏黏拉好長" },
  { id: "typeanut",a: "ty", n: "花生湯圓",   f: "peanut",  fe: "burst", pres: 1.5, hard: .5, pl: 12, th: .35, d: "沾滿花生粉，一壓花生醬爆出來" },
  { id: "tyred",   a: "ty", n: "紅豆湯圓",   f: "redbean", fe: "burst", pres: 1.3, hard: .45, pl: 12, th: .3, d: "粉紅色的皮，裡面滿滿紅豆沙" },
  { id: "tytaro",  a: "ty", n: "芋頭湯圓",   f: "taro",    fe: "soft", sk: "squishy", hard: .45, pl: 14, th: .3, d: "紫紫的皮，裡面蓬蓬軟軟的芋泥" },
  { id: "toast",   a: "bread", n: "厚片吐司", f: "matcha",  hard: 1.1, pl: 16, th: .6, d: "酥酥的吐司邊" },
  { id: "melon",   a: "bread", n: "菠蘿麵包", f: "custard", hard: .9,  pl: 20, th: .45, d: "糖霜格紋一壓就裂" },
  { id: "crois",   a: "bread", n: "可頌",     f: "choco",   hard: .7,  pl: 26, th: .3, d: "一層一層好多碎屑" },
  { id: "donut",   a: "bread", n: "甜甜圈",   f: "jam"  ,   hard: .9,  pl: 18, th: .4, d: "粉紅糖衣喀嚓" },
  { id: "berry",   a: "fruit", n: "草莓",     f: "berry",   hard: .8,  pl: 16, th: .35, d: "裡面是草莓牛奶色的軟餡" },
  { id: "orange",  a: "fruit", n: "橘子",     f: "juice",   hard: .9,  pl: 16, th: .4, d: "薄薄的果皮脆殼" },
  { id: "melonw",  a: "fruit", n: "西瓜",     f: "melon",   hard: 1,   pl: 18, th: .5, d: "厚厚的瓜皮殼" },
  { id: "grape",   a: "fruit", n: "葡萄串",   f: "grape",   hard: .75, pl: 18, th: .25, d: "一顆一顆的脆殼" },
  { id: "macaron", a: "sweet", n: "馬卡龍",   f: "cream",   hard: .6,  pl: 24, th: .15, d: "超薄的殼，很脆" },
  { id: "pudding", a: "sweet", n: "布丁",     f: "caramel", hard: .8,  pl: 16, th: .35, d: "裡面是焦糖色的軟餡" },
  { id: "choco",   a: "sweet", n: "巧克力磚", f: "peanut",  hard: 1.4, pl: 12, th: .85, d: "硬硬的，喀一聲斷開" },
  { id: "ice",     a: "sweet", n: "冰塊",     f: "soda",    hard: 1.2, pl: 14, th: .05, d: "清脆的碎冰聲" },
  { id: "egg",     a: "bfast", n: "雞蛋",     f: "yolk",    hard: .65, pl: 14, th: .1, d: "蛋殼喀喀裂開" },
  { id: "onigiri", a: "bfast", n: "飯糰",     f: "mochi",   hard: 1,   pl: 18, th: .55, d: "裡面是 QQ 麻糬" },
  { id: "pancake", a: "bfast", n: "鬆餅塔",   f: "honey",   hard: .9,  pl: 20, th: .5, d: "一層一層的脆殼" },
  { id: "milk",    a: "bfast", n: "牛奶盒",   f: "cmilk",    hard: 1,   pl: 14, th: .6, d: "硬硬的紙盒殼" },
  { id: "paw",     a: "meow",  n: "貓掌",     f: "custard",   hard: .8,  pl: 18, th: .3, d: "肉球軟軟的" },
  { id: "cat",     a: "meow",  n: "橘貓頭",   f: "marsh",   hard: .9,  pl: 20, th: .4, d: "裡面是棉花糖" },
  { id: "star",    a: "meow",  n: "星星",     f: "glitter", hard: .85, pl: 18, th: .2, d: "裡面是亮片黏土" },
  { id: "mystery", a: "meow",  n: "神秘蛋",   f: "?",       hard: .8,  pl: 18, th: .3, d: "捏開才知道是什麼內餡" },
  // 12/10 硬硬的系列（喵友回饋：厚吐司、巧克力最好玩）：硬度高、塊數少、聲音厚
  { id: "baguette", a: "snack", n: "法國麵包", f: "butter",  hard: 1.35, pl: 14, th: .75, d: "外皮超硬，喀滋喀滋" },
  { id: "cookie",   a: "snack", n: "巧克力豆餅乾", f: "choco", hard: 1.25, pl: 14, th: .6, d: "厚厚的一大片，壓下去喀一聲" },
  { id: "senbei",   a: "snack", n: "醬油仙貝", f: "honey",   hard: 1.3,  pl: 12, th: .55, d: "硬脆米餅，碎成一大塊一大塊" },
  { id: "eggroll",  a: "snack", n: "蛋捲",     f: "custard", hard: 1.15, pl: 18, th: .45, d: "一捲一捲，酥脆好多屑" },
  { id: "lolli",    a: "candy", n: "彩虹棒棒糖", f: "berry", hard: 1.35, pl: 12, th: .08, d: "硬糖喀啦喀啦像玻璃" },
  { id: "chocegg",  a: "candy", n: "巧克力蛋", f: "marsh",   hard: 1.3,  pl: 14, th: .8, d: "厚厚的巧克力殼，裡面是棉花糖" },
  { id: "tanghulu", a: "candy", n: "糖葫蘆",   f: "jam",     hard: 1.2,  pl: 12, th: .12, d: "脆脆的糖衣一敲就裂" },
  { id: "icebar",   a: "candy", n: "脆皮雪糕", f: "vanilla", hard: 1.3,  pl: 14, th: .8, d: "厚厚的巧克力脆皮" },
  { id: "amethyst", a: "gem",   n: "紫水晶",   f: "grape",   hard: 1.4,  pl: 12, th: .1, d: "一根一根的水晶柱，喀啦斷掉" },
  { id: "geode",    a: "gem",   n: "晶洞",     f: "glitter", hard: 1.45, pl: 14, th: .3, d: "敲開石頭殼，裡面亮晶晶" },
  { id: "gold",     a: "gem",   n: "金塊",     f: "honey",   hard: 1.5,  pl: 10, th: .9, d: "最硬的！沉沉的喀一聲" },
  { id: "sapphire", a: "gem",   n: "藍寶石",   f: "soda",    hard: 1.35, pl: 12, th: .05, d: "清脆得像玻璃" },
  { id: "shell",    a: "sea",   n: "扇貝殼",   f: "cream",   hard: 1.25, pl: 14, th: .2, d: "一條一條的紋路，脆脆的" },
  { id: "crab",     a: "sea",   n: "小螃蟹",   f: "custard", hard: 1.3,  pl: 14, th: .5, d: "硬硬的蟹殼，喀滋" },
  { id: "sstar",    a: "sea",   n: "海星餅乾", f: "caramel", hard: 1.15, pl: 12, th: .45, d: "烤得酥酥的海星" },
  { id: "clam",     a: "sea",   n: "珍珠蚌",   f: "vanilla", hard: 1.3,  pl: 12, th: .3, d: "裡面藏著一顆珍珠" },
  { id: "ginger",   a: "xmas",  n: "薑餅貓",   f: "honey",   hard: 1.25, pl: 14, th: .55, d: "糖霜畫的小貓臉" },
  { id: "ornament", a: "xmas",  n: "聖誕球",   f: "glitter", hard: 1.2,  pl: 16, th: .02, d: "薄薄的玻璃殼，喀啦啦" },
  { id: "cane",     a: "xmas",  n: "拐杖糖",   f: "mint",    hard: 1.35, pl: 12, th: .1, d: "紅白條紋硬糖" },
  { id: "flake",    a: "xmas",  n: "雪花餅乾", f: "cream",   hard: 1.2,  pl: 14, th: .35, d: "糖霜雪花，一壓就裂開" },
  // 12/10 爆漿：pres 裡面的壓力（越大噴越多、流越遠）
  { id: "lava",     a: "burst", n: "熔岩巧克力", f: "choco",   fe: "burst", pres: 1.6, hard: .7,  pl: 14, th: .5,  d: "壓破就流出熱熱的巧克力" },
  { id: "tangyuan", a: "burst", n: "芝麻湯圓",   f: "sesame",  fe: "burst", pres: 1.4, hard: .45, pl: 10, th: .35, d: "軟軟的皮，一破就爆芝麻" },
  { id: "puff",     a: "burst", n: "爆漿泡芙",   f: "custard", fe: "burst", pres: 1.9, hard: .55, pl: 20, th: .3,  d: "脆脆的外皮，卡士達噴出來" },
  { id: "boba",     a: "burst", n: "爆爆珠",     f: "juice",   fe: "burst", pres: 2.3, hard: .35, pl: 8,  th: .05, d: "薄薄一層膜，啵一聲整顆爆開" },
  // 12/10 軟軟：薄薄的脆皮會碎，裡面很軟，可以整個壓扁（每一種軟的感覺都不一樣）
  { id: "jelly",    a: "qq",    n: "果凍",     f: "berry",   fe: "soft", sk: "jelly",   hard: .45, pl: 16, th: .12, d: "薄薄的糖殼，裡面 Q 彈抖抖" },
  { id: "daifuku",  a: "qq",    n: "大福麻糬", f: "mochi",   fe: "soft", sk: "mochi",   hard: .5,  pl: 14, th: .3, d: "脆脆的粉殼，裡面黏黏拉好長" },
  { id: "marsh",    a: "qq",    n: "棉花糖",   f: "marsh",   fe: "soft", sk: "squishy", hard: .5,  pl: 16, th: .35, d: "烤脆的外皮，裡面蓬蓬軟軟" },
  { id: "balloon",  a: "qq",    n: "水球",     f: "water",   fe: "soft", sk: "water",   hard: .4,  pl: 14, th: .1, d: "脆脆的糖膜，裡面水水晃晃" },
  { id: "sponge",   a: "slow",  n: "海綿蛋糕", f: "custard", fe: "soft", sk: "foam",    hard: .6,  pl: 14, th: .4, d: "酥酥的烤皮，壓下去慢～慢回彈" },
  { id: "dough",    a: "slow",  n: "麵團",     f: "cream",   fe: "soft", sk: "dough",   hard: .65, pl: 14, th: .55, d: "硬硬的烤皮，裡面捏成什麼形狀都行" },
  { id: "slimeb",   a: "slow",  n: "史萊姆球", f: "grape",   fe: "soft", sk: "slime",   hard: .35, pl: 14, th: .08, d: "超薄的脆殼，裡面軟爛會流" },
  // 12/10 特別大（big：36x36 格，桌上大 1.5 倍）
  { id: "gtoast",   a: "giant", big: 1, n: "巨無霸吐司", f: "butter",  hard: 1.25, pl: 30, th: .7,  d: "超大一片厚吐司，中間還有奶油" },
  { id: "gchoco",   a: "giant", big: 1, n: "超大巧克力", f: "peanut",  hard: 1.45, pl: 24, th: .9,  d: "一整大片，一格一格喀喀斷" },
  { id: "wmelon",   a: "giant", big: 1, n: "一整顆西瓜", f: "melon",   fe: "burst", pres: 2.8, hard: 1.1, pl: 30, th: .6, d: "敲破硬硬的瓜皮，西瓜汁爆出來" },
  { id: "gmarsh",   a: "giant", big: 1, n: "巨大棉花糖", f: "marsh",   fe: "soft", sk: "squishy", hard: .5, pl: 32, th: .3, d: "烤脆的皮，裡面可以整個壓扁" },
  { id: "cloud",    a: "slow",  n: "雲朵",     f: "marsh",   fe: "soft", sk: "cloud",   hard: .4,  pl: 18, th: .15, d: "一層脆脆的糖霜，裡面輕飄飄" },
];
const ITM = {}; IT.forEach(i => ITM[i.id] = i);
const GS = id => ITM[id] && ITM[id].big ? 36 : 24;
function withG(id, fn){ const old = G; G = GS(id); try{ return fn(); } finally { G = old; } }
const CART_MAX = 12;

// ---------- 小工具 ----------
const hx = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const rgb = a => "#" + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const shade = (c, k) => { const a = hx(c); return rgb(k < 0 ? a.map(v => v * (1 + k)) : a.map(v => v + (255 - v) * k)); };
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---------- 畫筆（24x24 格） ----------
function painter(){
  const g = new Array(G * G).fill(null), keep = new Array(G * G).fill(0);
  const ok = (x, y) => x >= 0 && y >= 0 && x < G && y < G;
  const p = {
    g, keep,
    set(x, y, c, k){ if(ok(x, y)){ g[y * G + x] = c; if(k) keep[y * G + x] = 1; } },
    get(x, y){ return ok(x, y) ? g[y * G + x] : null; },
    each(fn, c, k){ for(let y = 0; y < G; y++) for(let x = 0; x < G; x++) if(fn(x + .5, y + .5)) p.set(x, y, typeof c === "function" ? c(x, y) : c, k); },
    on(fn, c, k){ for(let y = 0; y < G; y++) for(let x = 0; x < G; x++) if(g[y * G + x] && fn(x + .5, y + .5)) p.set(x, y, typeof c === "function" ? c(x, y) : c, k); },
    ell(cx, cy, rx, ry, c, k){ p.each((x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1, c, k); },
    rect(x0, y0, x1, y1, c, k){ p.each((x, y) => x >= x0 && x <= x1 + 1 && y >= y0 && y <= y1 + 1, c, k); },
    poly(pts, c, k){ p.each((x, y) => { let inn = false; for(let i = 0, j = pts.length - 1; i < pts.length; j = i++){ const [xi, yi] = pts[i], [xj, yj] = pts[j]; if((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inn = !inn; } return inn; }, c, k); },
    dots(list, c){ list.forEach(([x, y]) => p.get(x, y) && p.set(x, y, c, 1)); },
    clear(fn){ p.each(fn, null); for(let i = 0; i < G * G; i++) if(!g[i]) keep[i] = 0; },
  };
  return p;
}
const C = { w: "#fffdf8", pk: "#f6a8c0", pkD: "#e47e9c", gr: "#6fbf5a", grD: "#3f8f45", yl: "#ffd36b", br: "#c98a4b", brD: "#9a5e2e", red: "#ee4b5e", bl: "#7fb2ef" };
// 每個捏捏的外殼圖（只畫裡面，外框和陰影自動加）
const ART = {
  toast(p){ p.ell(7, 7, 4.6, 4, C.br); p.ell(16, 7, 4.6, 4, C.br); p.rect(2.5, 7, 20.5, 20.5, C.br);
    p.ell(7, 8, 3.3, 2.8, "#fbe2ad"); p.ell(16, 8, 3.3, 2.8, "#fbe2ad"); p.rect(4, 8, 18.9, 18.9, "#fbe2ad");
    p.dots([[7, 11], [12, 13], [16, 10], [9, 16], [15, 16], [12, 9]], "#f0cd8a"); p.dots([[6, 7], [7, 7], [15, 7]], "#fff4d6"); },
  melon(p){ p.ell(12, 14, 10.5, 8.3, "#f6cd6e"); p.clear((x, y) => y > 20.5);
    p.on((x, y) => (Math.floor(x + y) % 4 === 0) || (Math.floor(x - y + 40) % 4 === 0), "#e2a648", 1);
    p.dots([[8, 9], [13, 8], [16, 11], [10, 13], [6, 15], [15, 15], [18, 16]], "#fff7e0"); },
  crois(p){ p.ell(12, 15, 10.5, 6.6, "#e7a34f"); p.clear((x, y) => ((x - 12) / 5.4) ** 2 + ((y - 21.2) / 3.4) ** 2 <= 1);
    p.on((x) => Math.floor((x - 1) / 3.2) % 2 === 0, "#d4893a", 1); p.on((x, y) => y < 11.2, (x, y) => p.get(x, y) === "#d4893a" ? "#e7a34f" : "#ffc77a", 1);
    p.dots([[11, 10], [12, 10], [7, 12], [16, 12]], "#ffe0a8"); },
  donut(p){ p.ell(12, 13, 10.5, 8.6, "#e3a35c"); p.clear((x, y) => ((x - 12) / 3) ** 2 + ((y - 12.5) / 2.4) ** 2 <= 1);
    p.on((x, y) => y < 13.4 + Math.sin(x * 1.3) * 1.3, "#f7a9c2", 1);
    p.dots([[6, 8], [9, 6], [15, 7], [18, 10], [5, 12], [17, 13], [12, 6]], "#fff"); p.dots([[8, 10], [16, 9], [11, 7]], "#7fd1b0"); p.dots([[14, 6], [6, 10], [19, 12]], "#ffd36b"); },
  berry(p){ p.poly([[2.5, 9], [5, 6], [12, 6.5], [19, 6], [21.5, 9], [20.5, 14], [15, 20], [12, 22], [9, 20], [3.5, 14]], C.red);
    for(let y = 9; y < 20; y += 3) for(let x = 4 + (y % 2) * 2; x < 21; x += 4) if(p.get(x, y)) p.set(x, y, "#ffe08a", 1);
    p.ell(12, 5.3, 6.5, 2.1, C.gr, 1); p.poly([[7, 4], [9.5, 1.8], [11, 5]], C.gr, 1); p.poly([[13, 5], [14.5, 1.8], [17, 4.5]], C.gr, 1); p.rect(11.5, 1, 12.4, 3.4, C.grD, 1); p.dots([[6, 9], [7, 10]], "#ff9aa6"); },
  orange(p){ p.ell(12, 13.3, 9.5, 8.8, "#ffa53f"); p.on(() => true, (x, y) => ((x * 7 + y * 13) % 9 === 0) ? "#ffbc63" : "#ffa53f");
    p.ell(15, 3.6, 3.3, 1.5, C.gr, 1); p.rect(11.5, 3, 12.4, 5, C.grD, 1); p.dots([[7, 8], [8, 7], [7, 9]], "#ffd9a0"); },
  melonw(p){ p.each((x, y) => y >= 5 && ((x - 12) / 10.6) ** 2 + ((y - 5) / 15.6) ** 2 <= 1, "#3f9e4a");
    p.each((x, y) => y >= 5 && ((x - 12) / 9.2) ** 2 + ((y - 5) / 14) ** 2 <= 1, "#e6f7cf"); p.each((x, y) => y >= 5 && ((x - 12) / 8.2) ** 2 + ((y - 5) / 13) ** 2 <= 1, "#ff6676");
    p.dots([[8, 8], [12, 9], [16, 8], [10, 12], [14, 12], [12, 15]], "#3a2a22"); p.rect(4, 5, 19.9, 5.9, "#ff8a96", 1); },
  grape(p){ [[7, 8], [12, 8], [17, 8], [9.5, 12.3], [14.5, 12.3], [7, 16.4], [12, 16.6], [17, 16.4], [12, 20.3]].forEach(([x, y]) => p.ell(x, y, 2.9, 2.9, "#9b68cf"));
    [[6, 7], [11, 7], [16, 7], [8, 11], [13, 11], [6, 15], [11, 15], [16, 15], [11, 19]].forEach(([x, y]) => p.set(x, y, "#d7bdf5", 1));
    p.rect(11.5, 2, 12.4, 4.6, C.grD, 1); p.ell(15.5, 3.4, 3, 1.3, C.gr, 1); },
  macaron(p){ p.ell(12, 9, 10.4, 5.5, "#f7a8c1"); p.ell(12, 17, 10.4, 5, "#f7a8c1"); p.rect(2.5, 11.5, 21.4, 14.5, "#fff3dc", 1);
    p.on((x, y) => (y > 12.5 && y < 13.6) || (y > 14.5 && y < 15.6), (x, y) => x % 2 < 1 ? "#ffc3d4" : "#f7a8c1", 1); p.dots([[7, 6], [8, 6], [9, 5]], "#ffd6e2"); p.set(5, 7, "#ffd6e2", 1); },
  pudding(p){ p.poly([[5.5, 7], [18.5, 7], [21.5, 21], [2.5, 21]], "#ffe08a"); p.on((x, y) => y < 10.5 + Math.sin(x * 1.1) * .9, "#a8612e", 1);
    p.rect(2.5, 20, 21.5, 21.5, "#f0c25e", 1); p.dots([[8, 8], [9, 8], [7, 12], [6, 14]], "#fff2c4"); p.dots([[10, 8]], "#d08a4c"); },
  choco(p){ for(let y = 4; y <= 21; y++) for(let x = 3; x <= 20; x++) p.set(x, y, "#7a4a2c");
    for(let by = 0; by < 4; by++) for(let bx = 0; bx < 3; bx++){ const x0 = 4 + bx * 6, y0 = 5 + by * 4;
      for(let y = y0; y < y0 + 3; y++) for(let x = x0; x < x0 + 5; x++) p.set(x, y, y === y0 ? "#b07650" : x === x0 ? "#9a6440" : "#8a5636", 1); }
    p.dots([[5, 6], [6, 6]], "#d9a07a"); },
  ice(p){ p.poly([[4, 4], [20, 4], [21.5, 6], [21.5, 20], [20, 21.5], [4, 21.5], [2.5, 20], [2.5, 6]], "#cdefff");
    p.on((x, y) => x + y < 10.5, "#ffffff", 1); p.on((x, y) => x > 17.5 && y > 17.5, "#a6dcf7", 1); p.dots([[6, 14], [7, 15], [15, 8], [16, 8], [12, 12]], "#eefaff"); p.dots([[9, 17], [16, 15]], "#ffffff"); },
  egg(p){ p.each((x, y) => { const rx = y < 13 ? 7.4 - (13 - y) * .12 : 8.2; return ((x - 12) / rx) ** 2 + ((y - 13) / 9.4) ** 2 <= 1; }, "#fff6ea");
    p.dots([[9, 10], [14, 7], [15, 14], [10, 17], [13, 19], [8, 14]], "#efdcc4"); p.dots([[8, 7], [9, 6], [8, 8]], "#ffffff"); },
  onigiri(p){ p.poly([[12, 2.5], [14, 3.5], [21.5, 17], [21, 20.5], [3, 20.5], [2.5, 17], [10, 3.5]], C.w);
    p.rect(8, 14, 15.9, 20.9, "#2f3d3b", 1); p.rect(8, 14, 15.9, 14.6, "#4c5e5a", 1); p.dots([[9, 8], [14, 9], [6, 14], [18, 15], [12, 6]], "#ece6dc"); p.dots([[5, 18], [19, 18]], "#ffc2cf"); },
  pancake(p){ p.ell(12, 18.6, 10.4, 3, "#d98f45"); p.ell(12, 15, 10.4, 3, "#d98f45"); p.ell(12, 11.4, 10.4, 3, "#d98f45"); p.ell(12, 10.4, 9.6, 2.2, "#f0b66e", 1);
    p.on((x, y) => (y > 13.4 && y < 14.3) || (y > 17 && y < 17.9), "#f0b66e", 1); p.rect(10, 7, 13.9, 9, "#fff09a", 1); p.rect(10, 9, 13.9, 9.6, "#f0d060", 1);
    p.dots([[6, 12], [6, 13], [18, 12], [18, 13], [18, 14], [18, 15]], "#f5b52e"); },
  milk(p){ p.poly([[5.5, 7], [12, 2], [18.5, 7]], "#e7eef7"); p.rect(5.5, 7, 18.4, 21, "#fdfdff"); p.rect(5.5, 12, 18.4, 15.9, C.bl, 1);
    p.dots([[8, 18], [9, 18], [15, 19], [14, 17]], "#3a2a22"); p.dots([[11, 13], [12, 13], [11, 14]], "#fff"); p.rect(10, 1.5, 13.9, 3.4, "#e7eef7"); },
  paw(p){ p.ell(12, 15.5, 8.4, 6.6, C.w); [[5, 8.6], [9.5, 5.4], [14.5, 5.4], [19, 8.6]].forEach(([x, y]) => p.ell(x, y, 2.7, 2.9, C.w));
    p.ell(12, 16, 4.6, 3.6, C.pk, 1); [[5, 8.6], [9.5, 5.4], [14.5, 5.4], [19, 8.6]].forEach(([x, y]) => p.ell(x, y + .2, 1.4, 1.6, C.pk, 1)); p.dots([[10, 15], [11, 14]], "#ffd6e2"); },
  cat(p){ p.ell(12, 14, 10.4, 8, "#f7b75a"); p.poly([[2.6, 12], [4, 2.5], [10, 7.5]], "#f7b75a"); p.poly([[21.4, 12], [20, 2.5], [14, 7.5]], "#f7b75a");
    p.poly([[4.8, 8], [5.4, 5], [8, 7.6]], "#f6a8c0", 1); p.poly([[19.2, 8], [18.6, 5], [16, 7.6]], "#f6a8c0", 1);
    p.rect(11, 7, 11.9, 9.9, "#e08a33", 1); p.rect(9, 7.4, 9.9, 9, "#e08a33", 1); p.rect(13, 7.4, 13.9, 9, "#e08a33", 1);
    p.rect(6, 13, 8.9, 13.9, OL, 1); p.rect(15, 13, 17.9, 13.9, OL, 1); p.dots([[11, 16], [13, 16]], OL); p.set(12, 17, OL, 1); p.dots([[5, 15], [6, 15], [17, 15], [18, 15]], "#ff9fb2"); },
  star(p){ const pts = []; for(let i = 0; i < 10; i++){ const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 4.6 : 10.8; pts.push([12 + Math.cos(a) * r, 13 + Math.sin(a) * r]); } p.poly(pts, "#ffd36b");
    p.dots([[10, 12], [14, 12]], OL); p.dots([[12, 14]], OL); p.dots([[8, 14], [16, 14]], "#ffa0a8"); p.dots([[11, 6], [12, 5], [9, 9]], "#fff3c4"); },
  mystery(p){ p.each((x, y) => { const rx = y < 13 ? 7.6 - (13 - y) * .12 : 8.4; return ((x - 12) / rx) ** 2 + ((y - 13) / 9.4) ** 2 <= 1; }, (x, y) => ["#ffd0e0", "#d8e9ff", "#fff0b8", "#d6f2dc"][Math.floor((y + Math.abs(((x % 4) + 4) % 4 - 2)) / 3.4) % 4]);
    const q = ["..OOO.", ".O...O", ".....O", "...OO.", "...O..", "......", "...O.."]; q.forEach((r, y) => [...r].forEach((ch, x) => ch === "O" && p.set(x + 9, y + 9, "#8a6ac0", 1))); },
  // ---- 12/10 硬硬的系列 ----
  baguette(p){ const A = -.62, ca = Math.cos(A), sa = Math.sin(A), u = (x, y) => (x - 12) * ca + (y - 12) * sa, v = (x, y) => -(x - 12) * sa + (y - 12) * ca;
    p.each((x, y) => (u(x, y) / 11.2) ** 2 + (v(x, y) / 4.6) ** 2 <= 1, "#d58c3e");
    p.on((x, y) => v(x, y) < -1.4, "#e8a453");
    p.on((x, y) => { const k = u(x, y); return [-6, -1.5, 3, 7.5].some(c => Math.abs(k - c - v(x, y) * .55) < .7) && Math.abs(v(x, y)) < 2.6; }, "#f7d08a", 1);
    p.on((x, y) => v(x, y) > 3, "#b26f2c", 1); p.dots([[7, 13], [6, 14]], "#f9dca0"); },
  cookie(p){ p.each((x, y) => { const a = Math.atan2(y - 12, x - 12), r = 10 + Math.sin(a * 5) * .6 + Math.cos(a * 3) * .4; return (x - 12) ** 2 + (y - 12) ** 2 <= r * r; }, "#e2a95f");
    p.on((x, y) => ((x * 5 + y * 3) % 11) === 0, "#efbd78");
    [[8, 7], [14, 6], [17, 11], [6, 12], [11, 11], [15, 16], [9, 17], [12, 15]].forEach(([x, y]) => { p.set(x, y, "#5a3320", 1); p.set(x + 1, y, "#5a3320", 1); p.set(x, y + 1, "#7a4a2c", 1); p.set(x + 1, y + 1, "#5a3320", 1); });
    p.dots([[6, 9], [7, 8], [10, 5]], "#f7d29a"); },
  senbei(p){ p.ell(12, 12, 10.3, 10.3, "#c98a3c"); p.ell(12, 11.6, 8.8, 8.8, "#e6b466");
    p.on((x, y) => ((x * 7 + y * 11) % 9) === 0 && ((x - 12) ** 2 + (y - 12) ** 2) < 70, "#d49a4c", 1);
    p.rect(8, 13, 15.9, 19.9, "#25332f", 1); p.rect(8, 13, 15.9, 13.7, "#3d504a", 1); p.dots([[7, 6], [8, 5], [6, 7]], "#f6d394"); },
  eggroll(p){ [[7.6, 12], [16.4, 12]].forEach(([cx]) => { p.rect(cx - 3.6, 2.5, cx + 2.6, 20.5, "#e9a94e"); });
    p.on((x, y) => Math.floor(y) % 3 === 0, "#d18a35", 1); p.on((x) => x === 4.5 || x === 13.5, "#f5c77a", 1);
    [[7.6, 2.6], [16.4, 2.6]].forEach(([cx, cy]) => { p.ell(cx - .5, cy + .4, 3.6, 1.8, "#f7d08a", 1); p.set(Math.floor(cx) - 1, 3, "#c97f2c", 1); p.set(Math.floor(cx), 2, "#c97f2c", 1); }); },
  lolli(p){ p.rect(11, 15, 12.9, 22.9, "#fff6ea"); p.on((x, y) => x > 12, "#e3d6c8", 1);
    p.ell(12, 9.5, 8.6, 8.6, "#ff8fb1");
    p.on((x, y) => { const a = Math.atan2(y - 9.5, x - 12), r = Math.hypot(x - 12, y - 9.5); return Math.floor((a / Math.PI * 3 + r * .55 + 12) % 3) === 0; }, "#fff2a6");
    p.on((x, y) => { const a = Math.atan2(y - 9.5, x - 12), r = Math.hypot(x - 12, y - 9.5); return Math.floor((a / Math.PI * 3 + r * .55 + 12) % 3) === 1; }, "#8fd4ff");
    p.dots([[8, 5], [9, 4], [8, 6]], "#ffffff"); },
  chocegg(p){ p.each((x, y) => { const rx = y < 13 ? 7.6 - (13 - y) * .12 : 8.4; return ((x - 12) / rx) ** 2 + ((y - 13) / 9.4) ** 2 <= 1; }, "#7a4a2c");
    p.on((x, y) => y > 11 && y < 14, "#ff8fb1", 1); p.on((x, y) => y > 11.6 && y < 13.4 && (x | 0) % 3 === 0, "#ffd0de", 1);
    p.ell(12, 11.8, 2.2, 1.6, "#ffd36b", 1); p.dots([[12, 12]], "#e8a93a");
    p.on((x, y) => y < 11 && ((x + y) % 5 === 0), "#8a5634", 1); p.dots([[8, 6], [9, 5], [8, 7]], "#b07650"); },
  tanghulu(p){ p.rect(11, 2, 11.9, 22.9, "#d9b67c"); p.rect(12, 2, 12.9, 22.9, "#c49a5c");
    [[12, 6], [12, 12.5], [12, 19]].forEach(([x, y]) => { p.ell(x, y, 5, 3.6, "#e53a4e"); });
    p.on((x, y) => true, (x, y) => p.get(x, y) === "#e53a4e" && (((x - 12) ** 2) < 3) && ([6, 12.5, 19].some(c => Math.abs(y - c + 1.6) < .6)) ? "#ff8a96" : p.get(x, y));
    [[9, 5], [9, 11], [9, 18]].forEach(([x, y]) => { p.set(x, y, "#ffffff", 1); p.set(x + 1, y - 1, "#ffd6dc", 1); }); },
  icebar(p){ p.rect(10.5, 18, 13.4, 23, "#e8c792"); p.rect(13, 18, 13.4, 23, "#c9a66a");
    p.each((x, y) => x > 5 && x < 19 && y > 3 && y < 19.5 && !((x < 7 || x > 17) && y < 5.5), "#6b3d22");
    p.on((x, y) => y > 6 && y < 7.2 && x > 6 && x < 18, "#8a5634", 1);
    p.clear((x, y) => (x - 19) ** 2 + (y - 3) ** 2 < 18); p.on((x, y) => (x - 19) ** 2 + (y - 3) ** 2 < 30, "#fff6e6", 1);   // 咬一口，看到香草
    p.dots([[7, 9], [7, 10], [8, 8]], "#a56b44"); p.dots([[10, 13], [14, 11], [12, 16], [9, 16]], "#ffd36b"); },
  // ---- 12/10 第二批：寶石、海邊、聖誕 ----
  amethyst(p){ p.rect(2, 19, 21.9, 22.4, "#8a8296"); p.on((x, y) => y > 21, "#6f6879", 1);
    const shard = (pts, cx, c, l) => { p.poly(pts, c, 1); const inP = (x, y) => { let inn = false; for(let i = 0, j = pts.length - 1; i < pts.length; j = i++){ const [xi, yi] = pts[i], [xj, yj] = pts[j]; if((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inn = !inn; } return inn; };
      p.on((x, y) => x < cx && inP(x, y), l, 1); };
    shard([[3.5, 20], [4.5, 12], [6.5, 9], [9, 12], [9, 20]], 6.5, "#9b6fd6", "#c6a6f0");
    shard([[15, 20], [15, 13], [17.5, 10], [20.5, 13], [20.5, 20]], 17.5, "#9b6fd6", "#c6a6f0");
    shard([[8.5, 20], [8.5, 8], [12, 2.5], [15.5, 8], [15.5, 20]], 12, "#8e5ccf", "#c09cf0");
    p.dots([[11, 6], [11, 7], [5, 13], [16, 12]], "#f1e6ff"); },
  geode(p){ p.each((x, y) => { const a = Math.atan2(y - 13, x - 12), r = 10.2 + Math.sin(a * 4) * .6; return (x - 12) ** 2 + (y - 13) ** 2 <= r * r; }, "#8d7f74");
    p.on((x, y) => ((x * 3 + y * 7) % 8) === 0, "#a2948a"); p.ell(12, 13, 7.6, 6.8, "#e3d6ff", 1); p.ell(12, 13, 5.6, 5, "#a88ae6", 1); p.ell(12, 13, 3.2, 2.8, "#6f4fbf", 1);
    p.on((x, y) => ((x - 12) ** 2 + (y - 13) ** 2) < 30 && ((x + y) | 0) % 3 === 0, "#c2a9f5", 1); p.dots([[9, 10], [14, 11], [11, 15], [15, 15]], "#ffffff"); },
  gold(p){ p.each((x, y) => { const a = Math.atan2(y - 14, x - 12), r = 9.4 + Math.sin(a * 3 + 1) * 1.2 + Math.cos(a * 5) * .6; return ((x - 12) / 1.05) ** 2 + ((y - 14) / .85) ** 2 <= r * r; }, "#f2bf38");
    p.on((x, y) => y > 17, "#d79c22", 1); p.on((x, y) => y < 11 && x < 13, "#ffdc6e", 1); p.dots([[7, 10], [8, 9], [9, 9], [16, 12], [12, 15]], "#fff3b8"); p.dots([[14, 18], [9, 17]], "#b57d14"); },
  sapphire(p){ p.poly([[3, 8.5], [8, 3.5], [16, 3.5], [21, 8.5], [12, 21.5]], "#3f7fe0"); p.poly([[8, 3.5], [16, 3.5], [17.6, 8.5], [6.4, 8.5]], "#7fb6ff", 1);
    p.on((x, y) => y > 8.5 && x > 12, "#2d63c4", 1); p.on((x, y) => y > 8.5 && x < 12 && x > 7.5 && y < 14, "#5a99ee", 1);
    p.on((x, y) => Math.abs(y - 8.7) < .5, "#a8d0ff", 1); p.dots([[9, 5], [10, 5], [9, 6]], "#ffffff"); },
  shell(p){ p.each((x, y) => { if(y > 20.5) return false; const a = Math.atan2(y - 20, x - 12), r = Math.hypot(x - 12, y - 20); return a < -.3 && a > -Math.PI + .3 && r <= 10.6 + Math.abs(Math.cos(a * 9)) * .9; }, "#ffd2bd");
    p.on((x, y) => { const a = Math.atan2(y - 20, x - 12); return Math.floor((a + Math.PI) / (Math.PI / 9) * 2) % 2 === 0; }, "#f5ad94", 1);
    p.rect(9, 18, 14.9, 21.9, "#f0a189"); p.dots([[8, 9], [9, 8], [12, 6]], "#fff0e8"); },
  crab(p){ p.ell(12, 15, 7.6, 5, "#ef6b4e"); p.ell(4.2, 9, 3, 2.8, "#ef6b4e"); p.ell(19.8, 9, 3, 2.8, "#ef6b4e"); p.clear((x, y) => (Math.abs(x - 4.2) < .8 || Math.abs(x - 19.8) < .8) && y < 8.5);
    p.rect(5, 11, 6.9, 12.9, "#ef6b4e"); p.rect(17, 11, 18.9, 12.9, "#ef6b4e");
    [[4, 19], [6, 20], [18, 20], [20, 19]].forEach(([x, y]) => { p.set(x, y, "#d84f34"); p.set(x, y + 1, "#d84f34"); });
    p.rect(9, 8, 9.9, 10.9, "#ef6b4e"); p.rect(14, 8, 14.9, 10.9, "#ef6b4e"); p.rect(8.5, 5.5, 10.4, 7.4, "#ffffff", 1); p.rect(13.5, 5.5, 15.4, 7.4, "#ffffff", 1); p.dots([[9, 6], [14, 6]], OL);
    p.dots([[10, 16], [13, 16]], OL); p.dots([[8, 13], [9, 12], [15, 13]], "#ff9a83"); },
  sstar(p){ const pts = []; for(let i = 0; i < 10; i++){ const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 4.4 : 10.8; pts.push([12 + Math.cos(a) * r, 13 + Math.sin(a) * r]); } p.poly(pts, "#ea9a48");
    p.on((x, y) => ((x * 3 + y * 5) % 7) === 0, "#ffd08a", 1); p.dots([[12, 13], [12, 9], [9, 12], [15, 12], [10, 16], [14, 16]], "#fff4dc"); },
  clam(p){ p.ell(12, 8.6, 9.6, 5.4, "#d9c6f0"); p.ell(12, 17.4, 10, 4.6, "#d9c6f0"); p.ell(12, 13, 9.6, 3, "#9f86c9", 1);
    p.on((x, y) => (y < 9 || y > 17) && Math.floor(x) % 3 === 0, "#c4acea", 1); p.ell(12, 13, 2.8, 2.6, "#fffaf0", 1); p.dots([[11, 12]], "#ffffff"); p.dots([[13, 14]], "#e7dcc6"); p.dots([[6, 6], [7, 5]], "#f1e8fc"); },
  ginger(p){ p.ell(12, 8.5, 6.6, 5.4, "#c9803f"); p.poly([[5.6, 7], [6, 1.8], [10, 4.5]], "#c9803f"); p.poly([[18.4, 7], [18, 1.8], [14, 4.5]], "#c9803f"); p.ell(12, 17, 7, 5.6, "#c9803f");
    p.ell(4.5, 15, 2.4, 2, "#c9803f"); p.ell(19.5, 15, 2.4, 2, "#c9803f");
    p.dots([[9, 8], [15, 8]], "#ffffff"); p.dots([[11, 11], [12, 11], [13, 10], [10, 10]], "#ffffff"); p.on((x, y) => y > 13 && y < 14 && x > 6 && x < 18 && (x | 0) % 2 === 0, "#ffffff", 1);
    p.dots([[12, 16], [12, 19]], "#ff8fb1"); p.dots([[7, 9], [17, 9]], "#ffb1c4"); },
  ornament(p){ p.ell(12, 14, 8.6, 8.6, "#e0404f"); p.on((x, y) => y > 12.5 && y < 15.5, "#ffd36b", 1); p.on((x, y) => y > 13.3 && y < 14.6 && (x | 0) % 3 === 0, "#fff1b8", 1);
    p.rect(10, 3.5, 13.9, 5.9, "#e0b03e"); p.set(11, 2, "#c99a2e", 1); p.set(12, 2, "#c99a2e", 1);
    p.dots([[8, 9], [8, 10], [9, 8]], "#ffffff"); p.dots([[16, 18], [17, 17]], "#b02a39"); },
  cane(p){ p.each((x, y) => (y >= 9.5 && x >= 12.5 && x <= 17.5 && y <= 22.5) || (y < 10 && Math.hypot(x - 9, y - 9.6) <= 8.6 && Math.hypot(x - 9, y - 9.6) >= 3.4) || (y >= 9.5 && y <= 13 && x >= .5 && x <= 5.5), "#fffaf4");
    p.on((x, y) => Math.floor((x + y) / 2.6) % 2 === 0, "#e5384c", 1); p.on((x, y) => p.get(x, y) === "#fffaf4" && (x > 16.4 || y > 21.4), "#eadfd6", 1); },
  flake(p){ p.ell(12, 12, 10.4, 10.4, "#e8bb80"); p.on((x, y) => ((x * 5 + y * 3) % 9) === 0, "#f3cf9a");
    for(let k = 0; k < 6; k++){ const a = k * Math.PI / 3, dx = Math.cos(a), dy = Math.sin(a);
      p.on((x, y) => { const u = (x - 12) * dx + (y - 12) * dy, v = -(x - 12) * dy + (y - 12) * dx; return (u > -.3 && u < 8 && Math.abs(v) < .7) || (u > 4 && u < 6.6 && Math.abs(Math.abs(v) - (u - 4)) < .7); }, "#ffffff", 1); }
    p.dots([[12, 12]], "#cfe9ff"); },
  // ---- 12/22 冬至湯圓舖 ----
  tycat(p){ p.poly([[4.6, 11], [6.2, 3.6], [10.6, 8]], "#fdf8f2"); p.poly([[13.4, 8], [17.8, 3.6], [19.4, 11]], "#fdf8f2");
    p.ell(12, 14, 9.4, 7.8, "#fdf8f2"); p.on((x, y) => y > 18.6, "#efe4d8", 1);
    p.dots([[6, 6], [7, 7], [17, 6], [16, 7]], "#ffc6d0"); p.dots([[9, 13], [15, 13]], OL); p.dots([[11, 15], [13, 15], [12, 16]], "#c98a7a");
    p.dots([[7, 15], [17, 15]], "#ffc6d0"); p.dots([[7, 10], [8, 9]], "#ffffff"); },
  typeanut(p){ p.ell(12, 13, 9.2, 8.6, "#fbf4ea"); p.on((x, y) => y > 17.4, "#ecdfcd", 1); p.ell(12.5, 14, 3.4, 2.8, "#efdcc2", 1);
    p.on((x, y) => ((x * 5 + y * 3) % 7) < 1 && y < 17, "#d39a5c", 1); p.on((x, y) => ((x * 3 + y * 7) % 11) < 1, "#e8bf86", 1);
    p.dots([[7, 8], [8, 7]], "#ffffff"); },
  tyred(p){ p.ell(12, 13, 9.2, 8.6, "#ffdbe3"); p.on((x, y) => y > 17.4, "#f5c2ce", 1); p.ell(12.5, 14, 3.6, 3, "#e8b4bd", 1); p.dots([[12, 14], [13, 13]], "#d89aa4");
    p.dots([[7, 8], [8, 7], [7, 9], [9, 7]], "#ffffff"); p.dots([[6, 14], [18, 14]], "#ffb3c2"); },
  tytaro(p){ p.ell(12, 13, 9.2, 8.6, "#e3d2f2"); p.on((x, y) => y > 17.4, "#d1bce6", 1); p.ell(12.5, 14, 3.6, 3, "#d4c0e8", 1);
    p.on((x, y) => ((x * 7 + y * 13) % 17) < 1 && y < 17, "#c8b2e0", 1); p.dots([[7, 8], [8, 7], [7, 9], [9, 7]], "#ffffff"); },
  // ---- 12/10 爆漿 ----
  lava(p){ p.rect(2, 19, 21.9, 21.9, "#fffaf4"); p.on((x, y) => y > 21, "#e6dcd2", 1);
    p.ell(12, 14, 9.4, 7.6, "#5e3420"); p.on((x, y) => y < 11.5, "#7a4a2c", 1); p.on((x, y) => y > 18.5 && p.get(x, y) === "#5e3420", "#4a2818", 1);
    p.dots([[8, 9], [11, 8], [14, 9], [16, 10], [9, 11], [13, 11]], "#ffffff"); p.dots([[12, 7], [10, 10], [15, 8]], "#f3ece6");
    p.dots([[7, 13], [7, 14]], "#8a5638"); },
  tangyuan(p){ p.ell(12, 13, 9.2, 8.6, "#fbf6f0"); p.on((x, y) => y > 17, "#ece2d6", 1); p.ell(12.5, 14, 3.6, 3, "#ddd2cc", 1); p.dots([[12, 14], [13, 13]], "#cbbfb8");
    p.dots([[7, 8], [8, 7], [7, 9], [9, 7]], "#ffffff"); p.dots([[6, 14], [18, 14]], "#ffd6dc"); },
  puff(p){ p.ell(12, 16, 10.2, 5.6, "#d99b48"); [[7, 11], [12, 9.4], [17, 11], [9.5, 14], [14.5, 14]].forEach(([x, y]) => p.ell(x, y, 4.2, 3.6, "#e8b062"));
    p.on((x, y) => ((x * 7 + y * 5) % 10) === 0, "#c98a3c", 1); p.rect(4, 16, 19.9, 16.9, "#fff1c2", 1); p.dots([[6, 16], [11, 16], [17, 16]], "#ffe08a");
    p.dots([[8, 8], [12, 7], [16, 8], [10, 11], [14, 11]], "#ffffff"); },
  boba(p){ p.ell(12, 12.5, 9, 9, "#ff9a2e"); p.on((x, y) => (x - 12) ** 2 + (y - 12.5) ** 2 > 52, "#ffc36a", 1); p.ell(12, 13, 4, 3.6, "#ff8a1e", 1);
    p.rect(7, 6, 9.9, 7.9, "#ffffff", 1); p.dots([[11, 6], [7, 9]], "#fff1d6"); p.dots([[15, 17], [16, 16]], "#ffd8a0"); },
  // ---- 12/10 軟軟 ----
  jelly(p){ p.each((x, y) => y > 4 && y < 19.5 && Math.abs(x - 12) < 7.6 + (y - 4) * .14 && ((y > 8) || ((x - 12) / 7.8) ** 2 + ((y - 8.4) / 4.4) ** 2 <= 1), "#ff7fa6");
    p.on((x, y) => x < 10 && y > 6, "#ff9ebc", 1); p.on((x, y) => y > 16.5, "#e7608b", 1); p.rect(2, 19.5, 21.9, 21.9, "#fffdf8"); p.rect(2, 21, 21.9, 21.9, "#e9e2da", 1); p.dots([[8, 7], [8, 8], [9, 6], [7, 10], [7, 11]], "#ffd8e4"); p.dots([[15, 12], [16, 9]], "#ffc0d2"); },
  daifuku(p){ p.ell(12, 14, 10.2, 7.8, "#ffeef3"); p.on((x, y) => y > 18, "#f4d6df", 1); p.ell(12, 8.6, 3, 2, "#ff8fa8", 1); p.dots([[12, 7]], "#6fbf5a");
    p.dots([[6, 12], [9, 10], [15, 11], [18, 14], [11, 15], [7, 17], [16, 17]], "#ffffff"); p.dots([[8, 15], [16, 15]], "#ffc0cf"); },
  marsh(p){ p.rect(5, 7, 18.9, 20.4, "#fffaf6"); p.ell(12, 7, 7, 2.6, "#fffdfb"); p.ell(12, 20.4, 7, 2, "#f2e6e2");
    p.on((x, y) => y > 8 && Math.floor((x + y * .6) / 2.4) % 3 === 0, "#ffd3e2", 1); p.on((x, y) => x > 17, "#eee0dc", 1); p.dots([[7, 9], [7, 10], [7, 11]], "#ffffff"); },
  balloon(p){ p.ell(12, 11.5, 9, 9.4, "#6cc2f2"); p.poly([[10.4, 20], [13.6, 20], [14.4, 22.5], [9.6, 22.5]], "#4aa3dc"); p.on((x, y) => y > 15.5 && y < 20.5, "#55b2ea", 1);
    p.ell(8.4, 7, 2, 2.4, "#d8f1ff", 1); p.dots([[8, 6]], "#ffffff"); p.on((x, y) => y > 13 && y < 14 && x > 5 && x < 19 && (x | 0) % 2 === 0, "#8fd4f8", 1); },
  sponge(p){ p.rect(3, 7, 20.9, 20.9, "#ffe08a"); p.rect(3, 6, 20.9, 8.9, "#b8743a", 1); p.rect(3, 9, 20.9, 9.6, "#d8994e", 1);
    p.on((x, y) => y > 10 && ((x * 7 + y * 11) % 8) === 0, "#f2c95c", 1); p.on((x, y) => y > 19.5, "#f0c85a", 1); p.dots([[5, 11], [5, 12]], "#fff2b8"); },
  dough(p){ p.each((x, y) => { const a = Math.atan2(y - 13, x - 12), r = 9.4 + Math.sin(a * 3 + .5) * .9 + Math.cos(a * 2) * .6; return ((x - 12) / 1.05) ** 2 + ((y - 13) / .85) ** 2 <= r * r; }, "#f3dfbf");
    p.on((x, y) => y > 16.5, "#e6cca4", 1); p.dots([[7, 9], [10, 8], [14, 10], [16, 13], [9, 13], [12, 15]], "#fffaf0"); p.dots([[6, 10], [7, 10]], "#fff6e6"); },
  slimeb(p){ p.ell(12, 12, 9.4, 8, "#78d9a2"); p.ell(8, 19, 2, 2.6, "#78d9a2"); p.ell(15.5, 19.6, 1.6, 2.2, "#78d9a2");
    p.on((x, y) => y > 15.5, "#5cc28a", 1); p.ell(8, 8, 1.6, 1.6, "#d4fbe3", 1); p.ell(15, 11, 1.2, 1.2, "#b8f2cf", 1); p.ell(11, 14, .9, .9, "#b8f2cf", 1); p.dots([[7, 7]], "#ffffff"); },
  // ---- 12/10 特別大（36x36 格） ----
  gtoast(p){ p.ell(10.5, 10.5, 7.2, 6.2, C.br); p.ell(25.5, 10.5, 7.2, 6.2, C.br); p.rect(3.5, 10.5, 32, 32, C.br);
    p.ell(10.5, 12, 5.2, 4.4, "#fbe2ad"); p.ell(25.5, 12, 5.2, 4.4, "#fbe2ad"); p.rect(6, 12, 29.5, 29.5, "#fbe2ad");
    p.dots([[10, 17], [16, 21], [24, 15], [13, 26], [23, 26], [18, 13], [27, 22], [8, 23]], "#f0cd8a");
    p.rect(14, 17, 21.9, 22.9, "#fff09a", 1); p.rect(14, 17, 21.9, 17.9, "#fffbd6", 1); p.rect(14, 22, 21.9, 22.9, "#f0d060", 1);
    p.dots([[9, 9], [10, 9], [24, 9]], "#fff4d6"); },
  gchoco(p){ for(let y = 3; y <= 32; y++) for(let x = 4; x <= 31; x++) p.set(x, y, "#7a4a2c");
    for(let by = 0; by < 4; by++) for(let bx = 0; bx < 4; bx++){ const x0 = 5 + bx * 7, y0 = 4 + by * 5.5 | 0;
      for(let y = y0; y < y0 + 4; y++) for(let x = x0; x < x0 + 6; x++) p.set(x, y, y === y0 ? "#b07650" : x === x0 ? "#9a6440" : "#8a5636", 1); }
    p.rect(4, 26, 31.9, 32.9, "#d8323f", 1); p.rect(4, 27, 31.9, 27.9, "#ffd36b", 1); p.rect(4, 31, 31.9, 31.9, "#a8202c", 1); p.dots([[10, 29], [11, 29], [12, 29], [16, 29], [17, 29], [21, 29]], "#ffe9b0"); },
  wmelon(p){ p.ell(18, 19.5, 15.6, 13.6, "#3f9e4a");
    p.on((x, y) => Math.floor((x + Math.sin(y * .55) * 1.6) / 3.6) % 2 === 0, "#2c7d38", 1);
    p.ell(11, 11, 3.2, 2, "#7fcf7a", 1); p.dots([[9, 10], [10, 9]], "#c8f2bf"); p.rect(17, 4, 18.9, 6.9, "#8a5a2e"); p.ell(21, 5.5, 2.8, 1.3, "#5fa35a", 1); },
  gmarsh(p){ p.each((x, y) => x > 3.5 && x < 32.5 && y > 6 && y < 31.5 && !((x < 6 || x > 30) && (y < 8.5 || y > 29)), "#fffaf6");
    p.on((x, y) => y < 10, "#f4dcbc", 1); p.on((x, y) => y < 8, "#e8c08e", 1);
    p.on((x, y) => y > 10 && Math.floor((x + y * .6) / 3.4) % 3 === 0, "#ffd3e2", 1); p.on((x, y) => x > 30 || y > 29.5, "#eee0dc", 1);
    p.dots([[7, 12], [7, 13], [7, 14], [8, 12]], "#ffffff"); p.dots([[15, 18], [20, 18]], OL); p.dots([[17, 20], [18, 20]], OL); p.dots([[13, 20], [22, 20]], "#ffb6c8"); },
  cloud(p){ [[5.4, 14.5, 3.6, 3.4], [9.8, 10.6, 4.4, 4.2], [15, 9.6, 4.6, 4.4], [19.2, 14, 3.4, 3.2]].forEach(([x, y, rx, ry]) => p.ell(x, y, rx, ry, "#ffffff")); p.rect(3.5, 13, 20.4, 18.4, "#ffffff"); p.ell(12, 18, 8.6, 2.2, "#ffffff");
    p.on((x, y) => y > 16, "#dcefff", 1); p.dots([[10, 12], [15, 12]], OL); p.dots([[12, 14], [13, 14]], OL); p.dots([[8, 13], [17, 13]], "#ffc4d2"); },
};
// 外框＋陰影，回傳 { cells: [{x,y,col,inner}], base }
const artCache = {};
function buildArt(id){
  if(artCache[id]) return artCache[id];
  if(G !== GS(id)) return withG(id, () => buildArt(id));
  const p = painter(); ART[id](p); const g = p.g, out = new Array(G * G).fill(null);
  for(let y = 0; y < G; y++) for(let x = 0; x < G; x++){ const c = g[y * G + x]; if(c){ const kp = p.keep[y * G + x];
    const e = (dx, dy) => !p.get(x + dx, y + dy);
    let col = c; if(!kp){ if(e(1, 0) || e(0, 1)) col = shade(c, -.13); else if(e(-1, 0) || e(0, -1)) col = shade(c, .18); }
    out[y * G + x] = { col, inner: 1 }; continue; }
    if(p.get(x + 1, y) || p.get(x - 1, y) || p.get(x, y + 1) || p.get(x, y - 1)) out[y * G + x] = { col: OL, inner: 0 }; }
  let base = 0; out.forEach((c, i) => { if(c) base = Math.max(base, Math.floor(i / G) + 1); });
  return artCache[id] = { g: out, base };
}
const imgCache = {};
function itemImg(id){ if(imgCache[id]) return imgCache[id]; if(G !== GS(id)) return withG(id, () => itemImg(id)); const a = buildArt(id), cv = document.createElement("canvas"); cv.width = G; cv.height = G; const x = cv.getContext("2d");
  a.g.forEach((c, i) => { if(c){ x.fillStyle = c.col; x.fillRect(i % G, Math.floor(i / G), 1, 1); } }); return imgCache[id] = cv.toDataURL(); }
window.CrispyArt = { img: itemImg, IT };

let STOP = null;
App.registerGame({
  id: "crispy",
  solo: true,
  added: "2026-12-09",
  name: "脆皮捏捏",
  desc: "逛超市挑捏捏，放到桌上喀嚓喀嚓捏碎",
  icon: () => `<img src="${itemImg("melon")}" style="width:100%;height:100%;image-rendering:pixelated">`,
  mount(el, ctx){
    const { esc, SFX } = ctx;
    el.classList.add("crRoot"); el.setAttribute("data-notap", "1");   // 這個遊戲不要點螢幕的音效和小貓掌（會蓋掉捏的聲音）
    let alive = true, raf = 0, ac = null;
    const LS = { get(){ try{ return JSON.parse(localStorage.getItem("mw_crispy") || "{}"); }catch(e){ return {}; } }, set(o){ try{ localStorage.setItem("mw_crispy", JSON.stringify(Object.assign(LS.get(), o))); }catch(e){} } };
    const st0 = LS.get();
    let cart = Array.isArray(st0.cart) ? st0.cart.filter(id => ITM[id]).slice(0, CART_MAX) : [];
    let aisle = Math.max(0, Math.min(AISLE.length - 1, st0.aisle | 0));
    const saveCart = () => LS.set({ cart, aisle });
    const vib = ms => { try{ navigator.vibrate && navigator.vibrate(ms); }catch(e){} };
    const imgTag = (id, cls) => `<img class="${cls || ""}" src="${itemImg(id)}" alt="">`;

    // ================= 聲音 =================
    // iPhone Safari：同一頁開兩個 AudioContext、或很多聲音疊在一起爆音時會出現雜音（12/13 回報爆漿時怪聲）
    // → 跟網站共用同一個 AudioContext（SFX.audioCtx），再加一個壓縮器防止疊太大聲破音
    function audio(){
      if(ac && ac.state === "closed") ac = null;
      if(!ac){ let c = null; try{ c = SFX.audioCtx && SFX.audioCtx(); }catch(e){}
        if(!c){ const AC = window.AudioContext || window.webkitAudioContext; if(!AC) return null; c = new AC(); c._own = 1; }
        ac = c; }
      if(!ac._cr){ const m = ac.createGain(), cp = ac.createDynamicsCompressor(); m.gain.value = .55;
        cp.threshold.value = -14; cp.knee.value = 10; cp.ratio.value = 8; cp.attack.value = .003; cp.release.value = .15;
        m.connect(cp); cp.connect(ac.destination); ac._cr = m; }
      ac._m = ac._cr;
      if(ac.state !== "running") ac.resume().catch(() => {}); return ac; }
    const noise = () => { if(ac._crNb) return ac._crNb; const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); for(let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return ac._crNb = b; };
    const ok = () => SFX.on && audio();
    const env = (gg, t, peak, a, dec) => { gg.gain.setValueAtTime(.0001, t); gg.gain.exponentialRampToValueAtTime(Math.max(.0002, peak), t + a); gg.gain.exponentialRampToValueAtTime(.0001, t + a + dec); };
    const osc = (type, t, f0, f1, dur, peak, a) => { const o = ac.createOscillator(), gg = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if(f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur * .8);
      env(gg, t, peak, a || .004, dur); o.connect(gg); gg.connect(ac._m); o.start(t); o.stop(t + dur + .05); };
    const nz = (t, type, f0, f1, q, dur, peak, a) => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), gg = ac.createGain(); s.buffer = noise(); s.loopStart = 0;
      f.type = type; f.Q.value = q || 1; f.frequency.setValueAtTime(f0, t); if(f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
      env(gg, t, peak, a || .002, dur); s.connect(f); f.connect(gg); gg.connect(ac._m); s.start(t, Math.random() * .8); s.stop(t + dur + .05); };
    // 喀嚓：很多個很短的雜訊「點」，th 越大頻率越低越厚
    // 連續的喀嚓最少隔 0.16 秒（不然揉碎屑時會變成「達達達達」）；大的碎裂（v>.8）不擋
    let lastCrk = 0;
    function crackle(v, th, n, force){ if(!ok()) return; const now = performance.now(); if(!force && now - lastCrk < 220) return; lastCrk = now;
      let t = ac.currentTime + .005; n = n || Math.round(3 + v * 9);
      for(let i = 0; i < n; i++){ const f = (2400 + Math.random() * 4200) * (1 - th * .6);
        nz(t, "bandpass", f, f * (.7 + Math.random() * .4), 1.2 + Math.random() * 3, .004 + Math.random() * .012 + th * .01, (.22 + Math.random() * .4) * Math.min(1.2, v + .3));
        t += .003 + Math.random() * (.022 + th * .015); }
      if(th > .5 && v > .4) osc("sine", ac.currentTime, 230 - th * 90, 120, .05, .12 * v); }
    function crunch(v, th){ if(!ok()) return; crackle(Math.min(1.3, v + .5), th, Math.round(12 + v * 14), true);
      const t = ac.currentTime; nz(t, "lowpass", 900 - th * 400, 160, 1, .1 + th * .08, .35 * v); osc("triangle", t, 170 - th * 60, 70, .09, .18 * v);
      if(th < .2) for(let i = 0; i < 4; i++) osc("sine", t + .01 + i * .02, 3200 + Math.random() * 2400, 0, .05, .05); }
    let lastTick = 0;
    function tick(){ if(!ok()) return; const now = performance.now(); if(now - lastTick < 45) return; lastTick = now; nz(ac.currentTime, "highpass", 4500 + Math.random() * 2500, 0, 1, .006, .06 + Math.random() * .06); }
    // 渣渣掉到桌上的聲音：以前每顆都用 tick，碎屑一多就變成連續「噠噠噠」（12/13 寶寶回報），改成更輕、更稀疏
    let lastLand = 0;
    function land(){ if(!ok()) return; const now = performance.now(); if(now - lastLand < 140) return; lastLand = now;
      if(Math.random() < .45) return; nz(ac.currentTime, "highpass", 5200 + Math.random() * 2400, 0, 1, .004, .02 + Math.random() * .025); }
    let lastSq = 0;
    function squelch(v){ if(!ok()) return; const now = performance.now(); if(now - lastSq < 130) return; lastSq = now; const t = ac.currentTime;
      nz(t, "bandpass", 820 + Math.random() * 300, 240, 5, .16, .3 * v, .01); osc("sine", t, 320 + Math.random() * 80, 170, .12, .08 * v, .01); }
    let lastDrip = 0;
    function plop(v){ if(!ok()) return; const now = performance.now(); if(now - lastDrip < 70) return; lastDrip = now; const t = ac.currentTime, f = 700 + Math.random() * 600;
      osc("sine", t, f, f * .4, .07, .14 * v); nz(t, "bandpass", 1600, 900, 3, .04, .06 * v); }
    let lastPop = 0;
    function pop(){ if(!ok()) return; const now = performance.now(); if(now - lastPop < 50) return; lastPop = now; const t = ac.currentTime, f = 1700 + Math.random() * 1600; osc("sine", t, f, f * 1.5, .025, .05); }
    function twinkle(){ if(!ok()) return; const t = ac.currentTime; [0, .05, .1].forEach((d, i) => osc("triangle", t + d, 2400 + i * 400 + Math.random() * 300, 0, .12, .05)); }
    function snap(){ if(!ok()) return; const t = ac.currentTime; osc("sine", t, 420, 110, .16, .2); nz(t, "bandpass", 1200, 300, 4, .1, .15); }
    function stretch(){ if(!ok()) return; const now = performance.now(); if(now - lastSq < 160) return; lastSq = now; const t = ac.currentTime; nz(t, "bandpass", 500, 1100, 8, .18, .12, .03); }
    function poke(){ if(!ok()) return; const t = ac.currentTime; osc("sine", t, 520, 300, .08, .14); nz(t, "bandpass", 900, 500, 3, .05, .1); }
    function beep(){ if(!ok()) return; const t = ac.currentTime; osc("square", t, 1880, 0, .09, .07); }
    function plopIn(){ if(!ok()) return; const t = ac.currentTime; osc("sine", t, 300, 640, .09, .2); osc("sine", t + .07, 640, 900, .06, .1); }
    function chime(){ if(!ok()) return; const t = ac.currentTime; osc("sine", t, 784, 0, .35, .12, .01); osc("sine", t + .18, 587, 0, .5, .12, .01); }
    function sweep(){ if(!ok()) return; const t = ac.currentTime; nz(t, "bandpass", 1800, 600, 1.5, .5, .2, .08); }
    // 軟軟的聲音：每一種都不一樣
    let lastSoft = 0;
    function softSnd(sk, v){ if(!ok()) return; const now = performance.now(); if(now - lastSoft < 120) return; lastSoft = now; const t = ac.currentTime;
      if(sk === "jelly"){ const o = ac.createOscillator(), gg = ac.createGain(); o.type = "sine"; o.frequency.setValueAtTime(240, t); o.frequency.linearRampToValueAtTime(430, t + .05); o.frequency.linearRampToValueAtTime(290, t + .12); o.frequency.linearRampToValueAtTime(370, t + .19); o.frequency.linearRampToValueAtTime(320, t + .26);
        env(gg, t, .17 * v, .006, .3); o.connect(gg); gg.connect(ac._m); o.start(t); o.stop(t + .36); }
      else if(sk === "mochi"){ nz(t, "lowpass", 380, 150, 1, .18, .34 * v, .02); osc("sine", t, 130, 85, .16, .15 * v, .02); }
      else if(sk === "squishy"){ osc("triangle", t, 640 + Math.random() * 140, 900, .1, .05 * v, .012); nz(t, "bandpass", 1500, 700, 2, .09, .1 * v, .01); }
      else if(sk === "water"){ nz(t, "bandpass", 760, 240, 3, .34, .24 * v, .03); osc("sine", t + .06, 430, 210, .13, .09 * v, .02); }
      else if(sk === "foam"){ nz(t, "highpass", 1900, 800, .7, .42, .08 * v, .06); }
      else if(sk === "dough"){ nz(t, "lowpass", 620, 170, 1.5, .15, .3 * v, .01); osc("sine", t, 110, 70, .1, .12 * v); }
      else if(sk === "slime"){ nz(t, "bandpass", 1150, 480, 6, .22, .22 * v, .02); osc("sine", t, 520, 250, .1, .06 * v, .02); }
      else { nz(t, "lowpass", 900, 300, .8, .24, .13 * v, .05); osc("sine", t, 330, 260, .2, .04 * v, .05); } }
    // 爆漿：噗啾～
    function splurt(P){ if(!ok()) return; const t = ac.currentTime; nz(t, "lowpass", 1000, 180, 1.2, .28, .42, .004); osc("sine", t, 190, 65, .2, .26);
      for(let i = 0; i < 3 + Math.round(P); i++) osc("sine", t + .04 + i * .05, 550 + Math.random() * 600, 280, .06, .1); }
    function thud(){ if(!ok()) return; const t = ac.currentTime; osc("sine", t, 160, 70, .12, .25); nz(t, "lowpass", 500, 100, 1, .08, .15); }

    // ================= 畫面 =================
    let view = st0.view === "table" && cart.length ? "table" : "market";
    el.innerHTML = `<div class="crWrap"><div id="crMk"></div><div id="crTb"></div></div>`;
    const mk = el.querySelector("#crMk"), tb = el.querySelector("#crTb"), ov = document.createElement("div"); ov.className = "crOver crRoot"; ov.setAttribute("data-notap", "1"); document.body.appendChild(ov);

    // ---------- 超市 ----------
    function marketHtml(){
      return `<div class="crShop">
        <div class="crAwn"></div>
        <div class="crSignRow"><div class="crSign"><span>喵喵脆皮超市</span><i>CRISPY MART</i></div><div class="crClerk">${ctx.sprite(ctx.me.cat || "orange", "happy")}</div></div>
        <div class="crTabs">${AISLE.map((a, i) => `<button class="crTab ${i === aisle ? "on" : ""}" data-ai="${i}" style="--sc:${a.sign}">${imgTag(IT.find(t => t.a === a.id).id)}<b>${a.n}</b></button>`).join("")}</div>
        <div class="crAisles" id="crAis">${AISLE.map((a, i) => aisleHtml(a, i)).join("")}</div>
        <div class="crCartBar" id="crBar"></div>
      </div>`;
    }
    function aisleHtml(a, i){
      const its = IT.filter(t => t.a === a.id);
      const bk = t => `<button class="crBk" data-it="${t.id}"><span class="crPile">${imgTag(t.id, "p1")}${imgTag(t.id, "p2")}${imgTag(t.id, "p3")}</span><span class="crBasket"></span><span class="crTag">${esc(t.n)}</span></button>`;
      return `<section class="crAisle" style="--ab:${a.bg};--ab2:${a.bg2};--sc:${a.sign}" data-ai="${i}">
        <div class="crHang"><i></i><i></i><b>${a.n}</b><s>${i + 1} 號走道</s></div>
        <div class="crShelf">${its.slice(0, 2).map(bk).join("")}</div><div class="crPlank"></div>
        <div class="crShelf">${its.slice(2, 4).map(bk).join("")}</div><div class="crPlank"></div>
        <div class="crFloor"></div>
        ${i > 0 ? `<button class="crArr l" data-go="${i - 1}">◀</button>` : ""}${i < AISLE.length - 1 ? `<button class="crArr r" data-go="${i + 1}">▶</button>` : ""}
      </section>`;
    }
    function barPaint(){ const b = mk.querySelector("#crBar"); if(!b) return;
      b.innerHTML = `<div class="crBIc"><span class="crBasket sm"></span><b>${cart.length}</b></div>
        <div class="crBItems">${cart.length ? cart.map((id, i) => `<span class="crBI" data-rm="${i}">${imgTag(id)}</span>`).join("") : `<em>點籃子挑捏捏，最多 ${CART_MAX} 個</em>`}</div>
        <button class="btn crGo" id="crGo" ${cart.length ? "" : "disabled"}>結帳去捏 ▶</button>`;
      b.querySelectorAll("[data-rm]").forEach(x => x.addEventListener("click", () => { cart.splice(+x.dataset.rm, 1); saveCart(); barPaint(); }));
      const go = b.querySelector("#crGo"); if(go) go.addEventListener("click", () => { if(cart.length) checkout(); });
    }
    function showMarket(){
      view = "market"; LS.set({ view }); tb.innerHTML = ""; stopTable(); mk.innerHTML = marketHtml(); mk.style.display = "";
      const ais = mk.querySelector("#crAis");
      const goA = (i, smooth) => { aisle = i; LS.set({ aisle }); ais.scrollTo({ left: i * ais.clientWidth, behavior: smooth ? "smooth" : "auto" }); tabs(); };
      const tabs = () => { mk.querySelectorAll(".crTab").forEach(b => b.classList.toggle("on", +b.dataset.ai === aisle));
        const on = mk.querySelector(".crTab.on"), row = mk.querySelector(".crTabs"); if(on && row){ const l = on.offsetLeft - row.offsetLeft, r = l + on.offsetWidth; if(l < row.scrollLeft || r > row.scrollLeft + row.clientWidth) row.scrollLeft = l - (row.clientWidth - on.offsetWidth) / 2; } };   // 走道變多了，選到的分頁要捲進畫面
      mk.querySelectorAll(".crTab").forEach(b => b.addEventListener("click", () => { goA(+b.dataset.ai, true); }));
      mk.querySelectorAll("[data-go]").forEach(b => b.addEventListener("click", () => { goA(+b.dataset.go, true); }));
      let sT = 0; ais.addEventListener("scroll", () => { clearTimeout(sT); sT = setTimeout(() => { const i = Math.round(ais.scrollLeft / Math.max(1, ais.clientWidth)); if(i !== aisle){ aisle = i; LS.set({ aisle }); tabs(); } }, 80); }, { passive: true });
      mk.querySelectorAll(".crBk").forEach(b => b.addEventListener("click", () => { b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump"); openItem(b.dataset.it, b); }));
      requestAnimationFrame(() => goA(aisle, false));
      barPaint();
    }
    // 籃子點開：看捏捏
    function openItem(id, from){
      const t = ITM[id], f = FILL[t.f];
      const hardTxt = n => `<span class="crMeter">${[0, 1, 2, 3, 4].map(i => `<i class="${i < n ? "on" : ""}"></i>`).join("")}</span>`;
      const crisp = Math.max(1, Math.min(5, Math.round(t.pl / 5.5))), hard = Math.max(1, Math.min(5, Math.round(t.hard * 3.4)));
      const feel = t.fe === "soft" ? SOFT[t.sk].n : t.fe === "burst" ? "爆漿！" : t.hard >= 1.15 ? "硬硬喀滋" : "酥酥脆脆";
      ov.innerHTML = `<div class="crSheet"><div class="crSheetIn box">
        <div class="crBig" style="--ab:${AISLE.find(a => a.id === t.a).bg}">${imgTag(id)}</div>
        <h3>${esc(t.n)}</h3><p class="crDesc">${esc(t.d)}</p>
        <div class="crStat"><span>手感</span><b class="crFeel ${esc(t.fe || "hard")}">${esc(feel)}</b></div>
        <div class="crStat"><span>碎度</span>${hardTxt(crisp)}</div>
        <div class="crStat"><span>硬度</span>${hardTxt(hard)}</div>
        <div class="crStat"><span>內餡</span>${f ? `<em class="crChip" style="--c:${f.c[0]};--c2:${f.c[1]}"></em>${esc(f.n)}` : `<em class="crChip q"></em>？？？`}</div>
        <div class="crBtns"><button class="btn sub" id="crX">再看看</button><button class="btn" id="crAdd">放進購物籃</button></div>
        <div class="crHave" id="crHave"></div>
      </div></div>`;
      ov.classList.add("on");
      const have = () => { const n = cart.filter(x => x === id).length; ov.querySelector("#crHave").textContent = cart.length >= CART_MAX ? `購物籃滿了（${CART_MAX} 個）` : n ? `購物籃裡已經有 ${n} 個` : ""; };
      have();
      const close = () => { ov.classList.remove("on"); ov.innerHTML = ""; };
      ov.querySelector("#crX").addEventListener("click", () => { close(); });
      ov.querySelector(".crSheet").addEventListener("click", e => { if(e.target.classList.contains("crSheet")) close(); });
      ov.querySelector("#crAdd").addEventListener("click", () => {
        if(cart.length >= CART_MAX){ ctx.toast("購物籃滿了，先去捏一捏吧"); return; }
        cart.push(id); saveCart(); have(); barPaint(); flyToCart(id);
        const big = ov.querySelector(".crBig img"); big.classList.remove("jump"); void big.offsetWidth; big.classList.add("jump");
      });
    }
    function flyToCart(id){ const bar = mk.querySelector(".crBIc"), src = ov.querySelector(".crBig img"); if(!bar || !src) return;
      const a = src.getBoundingClientRect(), b = bar.getBoundingClientRect(), im = document.createElement("img"); im.src = itemImg(id); im.className = "crFly";
      Object.assign(im.style, { left: a.left + "px", top: a.top + "px", width: a.width + "px", height: a.height + "px" }); document.body.appendChild(im);
      requestAnimationFrame(() => { Object.assign(im.style, { transform: `translate(${b.left + b.width / 2 - a.left - a.width / 2}px,${b.top + b.height / 2 - a.top - a.height / 2}px) scale(.18)`, opacity: ".6" }); });
      setTimeout(() => { im.remove(); const ic = mk.querySelector(".crBIc"); if(ic){ ic.classList.remove("bump"); void ic.offsetWidth; ic.classList.add("bump"); } }, 520); }
    // 結帳：輸送帶＋嗶
    function checkout(){
      
      const list = cart.slice(0, 8);
      ov.innerHTML = `<div class="crCk"><div class="crCkIn box"><div class="crCkT">結帳中…</div>
        <div class="crBelt"><div class="crBeltS"></div>${list.map((id, i) => `<img src="${itemImg(id)}" style="--d:${i * .32}s">`).join("")}<div class="crScan"></div></div>
        <div class="crClerk2">${ctx.sprite(ctx.me.cat || "orange", "happy")}</div><div class="crCkS">喵喵超市不用錢，全部帶走！</div><button class="btn crCkGo" id="crCkGo">放到桌上 ▶</button></div></div>`;
      ov.classList.add("on");
      let done = false; const tms = list.map((_, i) => setTimeout(() => {  }, 520 + i * 320));
      const fin = () => { if(done) return; done = true; tms.forEach(clearTimeout); ov.classList.remove("on"); ov.innerHTML = ""; showTable(); };
      ov.querySelector("#crCkGo").addEventListener("click", () => { fin(); });
      tms.push(setTimeout(fin, 900 + list.length * 320 + 900));
    }

    // ---------- 桌子 ----------
    const dk = (c, k) => [c[0] * (1 - k), c[1] * (1 - k), c[2] * (1 - k)]; let ghosts = [], VV = new Float32Array(1);
    const OC = document.createElement("canvas"), OCX = OC.getContext("2d"), SH = document.createElement("canvas"), SHX = SH.getContext("2d"); let OCI = null; const CRK = hx("#4a2c20");
    let cv = null, g2 = null, W = 0, H = 0, DPR = 1, cs = 10, cx = 0, fy = 0;
    const BG = document.createElement("canvas"), RL = document.createElement("canvas"); let bgx = null, rlx = null, twk = [];
    let item = null, parts = [], pud = new Map(), touches = new Map(), S = 0, Sv = 0, shake = 0, shakeV = 0, drop = 0, dropV = 0;
    let sweepX = null, lastT = 0, dirty = true, idleT = 0;
    function tableHtml(){
      return `<div class="crTable box">
        <div class="crTbTop"><button class="btn sub crBack" id="crBack">◀ 回超市</button><span class="crCnt"></span><button class="btn sub crSw" id="crSw">收拾桌面</button></div>
        <div class="crStage" id="crSt"><canvas id="crCv"></canvas><div class="crHint" id="crHi">按住捏捏，越壓越裂</div><div class="crPop" id="crPop"></div></div>
        <div class="crTrayT"><span>購物籃</span><em id="crTrN"></em></div>
        <div class="crTray" id="crTray"></div>
      </div>`;
    }
    function showTable(){
      view = "table"; LS.set({ view }); mk.innerHTML = ""; mk.style.display = "none"; tb.innerHTML = tableHtml();
      cv = tb.querySelector("#crCv"); g2 = cv.getContext("2d");
      tb.querySelector("#crBack").addEventListener("click", () => { if(item && !item.broken){ cart.unshift(item.id); saveCart(); } item = null; showMarket(); });
      tb.querySelector("#crSw").addEventListener("click", () => { audio(); startSweep(); });
      fitT(); window.addEventListener("resize", fitT);
      bindPointer(); trayPaint();
      if(!item && cart.length) place(0);
      lastT = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }
    function stopTable(){ cancelAnimationFrame(raf); raf = 0; window.removeEventListener("resize", fitT); cv = null; touches.clear(); }
    function trayPaint(){ const tr = tb.querySelector("#crTray"); if(!tr) return;
      tb.querySelector("#crTrN").textContent = cart.length ? `還有 ${cart.length} 個，點一下放上桌` : "";
      tr.innerHTML = cart.length ? cart.map((id, i) => `<button class="crTI" data-i="${i}">${imgTag(id)}</button>`).join("") : `<div class="crEmpty">購物籃空了<button class="btn" id="crMore">回超市再挑</button></div>`;
      tr.querySelectorAll("[data-i]").forEach(b => b.addEventListener("click", () => { audio(); place(+b.dataset.i); }));
      const m = tr.querySelector("#crMore"); if(m) m.addEventListener("click", () => { item = null; showMarket(); });
    }
    function fitT(){ if(!cv) return; const stg = tb.querySelector("#crSt"); W = stg.clientWidth; H = Math.round(Math.min(520, Math.max(320, W * 1.12))); stg.style.height = H + "px";
      DPR = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); cv.style.width = W + "px"; cv.style.height = H + "px";
      cs = Math.max(6, Math.floor(Math.min(W, H) * .6 / 24)); cx = W / 2; fy = Math.round(H * .5);   // cs 用一般大小算，特別大的就會真的比較大
      [BG, RL].forEach(k => { k.width = cv.width; k.height = cv.height; }); bgx = BG.getContext("2d"); rlx = RL.getContext("2d"); paintBg(); pud.clear(); twk = [];
      fs = cs / 2; FW = Math.ceil(W / fs) + 1; FH = Math.ceil(H / fs) + 1; OC.width = SH.width = FW; OC.height = SH.height = FH; OCI = OCX.createImageData(FW, FH); VV = new Float32Array(FW * FH); SHX.imageSmoothingEnabled = false;
      if(item){ item.F = makeField(item); item.fl = []; item.bits = []; } dirty = true; }

    // 放一個捏捏上桌：把外殼切成一塊一塊（PL）
    function place(i){
      if(item && !item.broken){ cart.splice(i + 1, 0, item.id); }
      const id = cart.splice(i, 1)[0]; saveCart(); if(!id) return;
      G = GS(id); const t = ITM[id], art = buildArt(id), R = rng(Date.now() ^ (Math.random() * 1e9));
      const fk = t.f === "?" ? Object.keys(FILL)[Math.floor(R() * Object.keys(FILL).length)] : t.f;
      const cells = []; art.g.forEach((c, k) => { if(c) cells.push(k); });
      // 種子：彼此至少隔一點距離
      const n = Math.round(t.pl * 1.5), seeds = []; let tries = 0; const minD = Math.max(2.2, Math.sqrt(cells.length / n) * .78);
      while(seeds.length < n && tries++ < 4000){ const k = cells[Math.floor(R() * cells.length)], x = k % G, y = Math.floor(k / G);
        if(seeds.every(s => Math.hypot(s.x - x, s.y - y) >= minD)) seeds.push({ x, y }); }
      const pl = seeds.map(() => ({ cells: [], dmg: 0, lv: 0, broken: false, sx: 0, sy: 0, nb: new Set() }));
      const own = new Array(G * G).fill(-1), jit = new Array(G * G).fill(0).map(() => R() * 1.1);
      cells.forEach(k => { const x = k % G, y = Math.floor(k / G); let best = 0, bd = 1e9; seeds.forEach((s, j) => { const d = Math.hypot(s.x - x, s.y - y) + jit[k] * (j % 2 ? 1 : -.6); if(d < bd){ bd = d; best = j; } }); own[k] = best; pl[best].cells.push(k); });
      pl.forEach(p => { p.cells.forEach(k => { p.sx += k % G; p.sy += Math.floor(k / G); }); p.sx = p.sx / Math.max(1, p.cells.length) + .5; p.sy = p.sy / Math.max(1, p.cells.length) + .5; });
      const crR = new Float32Array(G * G), crB = new Float32Array(G * G);
      cells.forEach(k => { const x = k % G, y = Math.floor(k / G); [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([dx, dy]) => { const x2 = x + dx, y2 = y + dy; if(x2 < 0 || y2 < 0 || x2 >= G || y2 >= G) return; const k2 = y2 * G + x2;
        if(own[k2] >= 0 && own[k2] !== own[k]){ pl[own[k]].nb.add(own[k2]); if(dx > 0) crR[k] = .12 + R() * .8; if(dy > 0) crB[k] = .12 + R() * .8; } }); });
      item = { id, t, fk, f: FILL[fk], art, own, pl, crR, crB, ex: new Map(), cells, broken: 0, revealed: false, sl: null,
        fl: [], bits: [], rgb: art.g.map(c => c && hx(c.col)) };
      const c0 = item.f.c[0], c1 = item.f.c[1];
      item.P = { base: hx(c0), hi: hx(shade(c0, .2)), hi2: hx(shade(c0, .45)), sh: hx(c1), sh2: hx(shade(c1, -.16)), edge: hx(shade(c1, -.32)), gl: ["#ff9ec0", "#ffe27a", "#9fe0c0", "#9fc8ff"].map(hx) };
      item.F = makeField(item);
      if(t.fe === "soft"){ const n = G * G; item.soft = SOFT[t.sk]; item.so = { ox: new Float32Array(n), oy: new Float32Array(n), vx: new Float32Array(n), vy: new Float32Array(n), bx: new Float32Array(n), by: new Float32Array(n), mem: new Float32Array(n), dent: new Float32Array(n), hadT: false }; }
      if(t.fe === "burst"){ item.pres = t.pres; item.flow = 0; item.hole = null; }
      { const hi = tb.querySelector("#crHi"); if(hi) hi.textContent = t.fe === "soft" ? "先捏碎脆皮，再把它整個壓扁" : t.fe === "burst" ? "壓破它！裡面會爆出來" : "按住捏捏，越壓越裂"; }
      parts = parts.filter(p => p.k !== "fly"); S = 0; Sv = 0; drop = 14; dropV = 0;
      tb.querySelector("#crHi").classList.remove("off"); trayPaint(); dirty = true;

    }

    // ---------- 黏土（從上往下看的「高度圖」）----------
    // 桌面切成小格（一格＝捏捏像素的一半），每格存黏土有多厚（F.h）。
    // 按：手指下面的黏土被推到旁邊（中間凹下去、旁邊鼓起來），拖：黏土跟著手指走。總量永遠不變。
    // 還沒碎的外殼下面的黏土動不了（F.pin）；碎掉的外殼變成一片一片（item.fl）浮在黏土上，跟著被推走。
    let FW = 0, FH = 0, fs = 5, AX0 = 0, AY0 = 0;
    const fx2x = X => (X * fs - cx) / cs, fy2y = Y => (Y * fs - fy) / cs;   // 小格 → 粒子座標（以捏捏像素為單位、桌子中心是 0）
    function makeField(it){
      FW = Math.ceil(W / fs) + 1; FH = Math.ceil(H / fs) + 1; AX0 = Math.round(cx / fs) - G; AY0 = Math.round(fy / fs) - G;
      const F = { h: new Float32Array(FW * FH), d: new Float32Array(FW * FH), pin: new Int16Array(FW * FH) };
      // 離邊邊越遠越厚（圓圓的）
      const dist = new Array(G * G).fill(0), q = [];
      it.cells.forEach(k => { const x = k % G, y = (k - x) / G; if([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const x2 = x + a, y2 = y + b; return x2 < 0 || y2 < 0 || x2 >= G || y2 >= G || it.own[y2 * G + x2] < 0; })){ dist[k] = 1; q.push(k); } });
      while(q.length){ const k = q.shift(), x = k % G, y = (k - x) / G; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { const x2 = x + a, y2 = y + b; if(x2 < 0 || y2 < 0 || x2 >= G || y2 >= G) return; const k2 = y2 * G + x2; if(it.own[k2] >= 0 && !dist[k2]){ dist[k2] = dist[k] + 1; q.push(k2); } }); }
      const thk = it.t.fe === "soft" ? 1.5 : 1;   // 軟軟的裡面比較厚，壓扁的時候會攤很開
      it.cells.forEach(k => { const ax = k % G, ay = (k - ax) / G, hh = (.42 + Math.min(.55, (dist[k] - 1) * .11)) * thk;
        for(let j = 0; j < 2; j++) for(let i = 0; i < 2; i++){ const X = AX0 + ax * 2 + i, Y = AY0 + ay * 2 + j; if(X < 0 || Y < 0 || X >= FW || Y >= FH) continue; const n = Y * FW + X; F.h[n] = hh; F.pin[n] = it.own[k] + 1; } });
      return F; }
    // 外殼碎了 → 下面的黏土可以動了
    function unpin(p, j){ const F = item.F; p.cells.forEach(k => { const ax = k % G, ay = (k - ax) / G; for(let b = 0; b < 2; b++) for(let a = 0; a < 2; a++){ const X = AX0 + ax * 2 + a, Y = AY0 + ay * 2 + b; if(X >= 0 && Y >= 0 && X < FW && Y < FH && F.pin[Y * FW + X] === j + 1) F.pin[Y * FW + X] = 0; } }); }
    // 把 amt 的黏土放到 (x, y)（雙線性分給四格；放不下的還給 src）
    function dep(F, x, y, amt, src){ const x0 = Math.floor(x - .5), y0 = Math.floor(y - .5), fx = x - .5 - x0, fy3 = y - .5 - y0;
      const w0 = (1 - fx) * (1 - fy3), w1 = fx * (1 - fy3), w2 = (1 - fx) * fy3, w3 = fx * fy3;
      put1(F, x0, y0, amt * w0, src); put1(F, x0 + 1, y0, amt * w1, src); put1(F, x0, y0 + 1, amt * w2, src); put1(F, x0 + 1, y0 + 1, amt * w3, src); }
    function put1(F, X, Y, a, src){ if(X < 1 || Y < 1 || X >= FW - 1 || Y >= FH - 1 || F.pin[Y * FW + X]) F.d[src] += a; else F.d[Y * FW + X] += a; }
    // 一隻手指的作用；回傳動了多少
    function sculpt(t, dt, held){ const it = item, F = it.F, Hh = F.h, cp = it.soft ? it.soft.cl : null, PU = cp ? cp.push : 1, MN = cp ? cp.min : .14, DR = cp ? cp.drag : 1;
      const R = t.R = (2.3 + t.pr * 1.6 + Math.min(3, Math.max(0, held - .4) * 1.4)) * 2 * (cp ? cp.rad : 1), mvx = t.fx - (t.lx == null ? t.fx : t.lx), mvy = t.fy - (t.ly == null ? t.fy : t.ly); t.lx = t.fx; t.ly = t.fy;
      const pin2 = touches.size > 1, dm = Math.hypot(mvx, mvy);
      const x0 = Math.max(1, Math.floor(t.fx - R - 1)), x1 = Math.min(FW - 2, Math.ceil(t.fx + R + 1)), y0 = Math.max(1, Math.floor(t.fy - R - 1)), y1 = Math.min(FH - 2, Math.ceil(t.fy + R + 1));
      let moved = 0;
      for(let y = y0; y <= y1; y++) for(let x = x0; x <= x1; x++){ const i = y * FW + x, h = Hh[i]; if(h < .004 || F.pin[i]) continue;
        const ddx = x + .5 - t.fx, ddy = y + .5 - t.fy, d = Math.hypot(ddx, ddy); if(d > R) continue; const f = 1 - (d / R) ** 2;
        // 按：往外推（手指正下方留一層薄薄的）
        let a = Math.min(.5, dt * t.pr * 5.5 * f * PU) * h; if(h - a < MN) a = Math.max(0, h - MN);   // 再怎麼壓都會留一層薄薄的（不會壓出洞）
        const ux = d > .3 ? ddx / d : Math.cos(i), uy = d > .3 ? ddy / d : Math.sin(i), st = 1.4 + (pin2 ? .4 : 0);
        // 拖：跟著手指走
        const b = dm > .02 ? Math.max(0, Math.min(Math.min(.95, f * 1.15 * DR) * (h - a), h - a - MN)) : 0;
        if(a > 0){ F.d[i] -= a; dep(F, x + .5 + ux * st, y + .5 + uy * st, a, i); moved += a; }
        if(b > 0){ F.d[i] -= b; dep(F, x + .5 + mvx, y + .5 + mvy, b, i); moved += b; } }
      // 套用
      const m = Math.ceil(2.5 + dm); for(let y = Math.max(0, y0 - m); y <= Math.min(FH - 1, y1 + m); y++) for(let x = Math.max(0, x0 - m); x <= Math.min(FW - 1, x1 + m); x++){ const i = y * FW + x; if(F.d[i]){ Hh[i] = Math.max(0, Hh[i] + F.d[i]); F.d[i] = 0; } }
      // 軟軟的：只在手指附近把太陡的地方抹圓（不會自己攤平）
      relax(F, Math.max(1, x0 - 3), Math.min(FW - 2, x1 + 3), Math.max(1, y0 - 3), Math.min(FH - 2, y1 + 3), 2, cp ? cp.sl : .34);
      // 外殼碎片跟著被推走
      const crush = [];
      it.fl.forEach(fl => { const ddx = fl.x - t.fx, ddy = fl.y - t.fy, d = Math.hypot(ddx, ddy), RR = R * 1.35 + Math.sqrt(fl.cells.length); if(d > RR) return; const f = 1 - (d / RR) ** 2;
        const pu = dt * t.pr * 9 * f; fl.x += (d > .3 ? ddx / d : 0) * pu + mvx * f * .9; fl.y += (d > .3 ? ddy / d : 0) * pu + mvy * f * .9;
        fl.dmg = (fl.dmg || 0) + (dt * t.pr * 2.4 + dm * .12) * f / it.t.hard; if(fl.dmg >= 1) crush.push(fl); });
      crush.forEach(fl => crushFlake(fl, t));
      // 渣渣也跟著被推
      if(it.bits.length){ const RR = R * 1.2; for(const b of it.bits){ const ddx = b.x - t.fx, ddy = b.y - t.fy, d = Math.hypot(ddx, ddy); if(d > RR) continue; const f = 1 - (d / RR) ** 2, pu = dt * t.pr * 3 * f;
        b.x += (d > .3 ? ddx / d : 0) * pu + mvx * f * .6; b.y += (d > .3 ? ddy / d : 0) * pu + mvy * f * .6; } }
      return moved; }
    function relax(F, x0, x1, y0, y1, n, sl, rt){ const Hh = F.h; sl = sl || .34; rt = rt || .25;
      for(let r = 0; r < n; r++) for(let y = y0; y <= y1; y++) for(let x = x0; x <= x1; x++){ const i = y * FW + x; if(F.pin[i]) continue;
        for(let q = 0; q < 2; q++){ const j = q ? i + FW : i + 1; if(F.pin[j]) continue; const df = Hh[i] - Hh[j], ad = df < 0 ? -df : df; if(ad <= sl) continue; const tr = (ad - sl) * rt; if(df > 0){ Hh[i] -= tr; Hh[j] += tr; } else { Hh[i] += tr; Hh[j] -= tr; } } } }

    // ---------- 手指 ----------
    const posT = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const toF = q => ({ fx: (q.x - shake * .4) / fs, fy: (q.y + drop * cs * .5) / fs });
    const fa = t => [(t.fx - AX0) / 2, (t.fy - AY0) / 2];   // 小格 → 捏捏像素座標（外殼用）
    function bindPointer(){
      cv.addEventListener("pointerdown", e => { if(!item) return; e.preventDefault(); audio(); const f = toF(posT(e));
        try{ cv.setPointerCapture(e.pointerId); }catch(_){} tb.querySelector("#crHi").classList.add("off");
        const t = { fx: f.fx, fy: f.fy, pr: .55, t0: performance.now(), mv: 0 }; touches.set(e.pointerId, t);
        const [ax, ay] = fa(t); if(item.soft){ softSnd(item.t.sk, .9); vib(8); } if(item.broken < item.pl.length) hit(ax, ay, .3, 2.6);   // 一碰就有聲音
        dirty = true; });
      cv.addEventListener("pointermove", e => { const t = touches.get(e.pointerId); if(!t || !item) return; const f = toF(posT(e)); const d = Math.hypot(f.fx - t.fx, f.fy - t.fy) / 2; t.mv += d; t.rub = (t.rub || 0) + d; t.fx = f.fx; t.fy = f.fy; dirty = true; });
      const up = e => { const t = touches.get(e.pointerId); if(!t) return; touches.delete(e.pointerId); ghosts.push({ fx: t.fx, fy: t.fy, s: t.pr, R: t.R || 5, t0: performance.now() });
        if(item && performance.now() - t.t0 < 200 && t.mv < .8){ const [ax, ay] = fa(t); hit(ax, ay, .22, 2.4); }   // 點一下也會裂一點
        if(item && item.soft){ lastSoft = 0; softSnd(item.t.sk, .55); const gg = ghosts[ghosts.length - 1]; if(gg){ gg.gd = item.soft.cl.gd; gg.osc = item.soft.cl.osc || 0; } }
        if(item && item.sl && item.sl.tid === t){ if(item.sl.len > 3){ snap(); burstSlime(); } item.sl = null; }
        dirty = true; };
      cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    }
    // 對附近的外殼造成傷害（gx, gy 是捏捏像素座標）
    let qCrk = 0, qTh = 0;
    function hit(gx, gy, amt, sig){ const it = item; if(!it) return; sig = sig || 3;
      it.pl.forEach((p, j) => { if(p.broken) return; const d2 = (p.sx - gx) ** 2 + (p.sy - gy) ** 2, f = Math.exp(-d2 / (2 * sig * sig)); if(f < .02) return; dmgPlate(j, amt * f / it.t.hard, gx, gy); }); }
    function dmgPlate(j, a, gx, gy){ const it = item, p = it.pl[j]; if(p.broken) return; p.dmg += a;
      const lv = p.dmg >= 1 ? 4 : p.dmg >= .78 ? 3 : p.dmg >= .52 ? 2 : p.dmg >= .26 ? 1 : 0;
      if(lv > p.lv){ if(lv < 4){ qCrk += .28 + lv * .14; qTh = it.t.th; if(Math.random() < .5) dust(p, 1 + lv); } p.lv = lv; }
      if(p.dmg >= 1) breakPlate(j, gx, gy); }
    const ap = k => [k % G + .5 - G / 2, Math.floor(k / G) + .5 - G / 2];   // 捏捏像素 → 粒子座標
    function breakPlate(j, gx, gy){ const it = item, p = it.pl[j]; p.broken = true; it.broken++; unpin(p, j);
      let dx = p.sx - (gx == null ? G / 2 : gx), dy = p.sy - (gy == null ? G / 2 : gy); const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
      // 外殼碎掉：變成一片黏在黏土上（偶爾整片彈飛）
      const cells = p.cells.map(k => { const x = k % G, y = (k - x) / G; return { dx: (x + .5 - p.sx) * 2, dy: (y + .5 - p.sy) * 2, col: it.art.g[k].col, rgb: hx(it.art.g[k].col), rgbD: hx(shade(it.art.g[k].col, -.18)),
        bd: [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const x2 = x + a, y2 = y + b; return x2 < 0 || y2 < 0 || x2 >= G || y2 >= G || it.own[y2 * G + x2] !== j; }) }; });
      const fl = { x: AX0 + p.sx * 2, y: AY0 + p.sy * 2, cells, n0: cells.length };
      if(p.cells.length < 6 || Math.random() < .18) parts.push({ k: "sh", cells: cells.map(c => ({ dx: c.dx / 2, dy: c.dy / 2, col: c.col })), x: fx2x(fl.x), y: fy2y(fl.y), vx: dx * (5 + Math.random() * 8), vy: dy * (5 + Math.random() * 8), z: .5, vz: 7 + Math.random() * 8, b: 0 });
      else { it.fl.push(fl); shed(fl, 2 + Math.floor(Math.random() * 3), dx, dy); }
      // 旁邊的也鬆動
      p.nb.forEach(n => { const q = it.pl[n]; if(!q.broken) setTimeout(() => { if(item === it && !q.broken) dmgPlate(n, touches.size ? .1 + Math.random() * .16 : .03 + Math.random() * .06, gx, gy); }, 30 + Math.random() * 120); });
      crunch(.55 + Math.min(.5, p.cells.length / 40), it.t.th); vib(it.t.th > .5 ? 28 : 18); shakeV += (Math.random() - .5) * 18;
      if(it.t.fe === "burst") burstOut(p, dx, dy);
      if(!it.revealed){ it.revealed = true; if(it.t.f === "?") popTxt(`是${it.f.n}！`); }
      dirty = true; }
    // 碎片掉屑：大部分變成渣渣黏在黏土上，一些彈到桌上
    function shed(fl, n, dx, dy){ const it = item; for(let i = 0; i < n && fl.cells.length; i++){ const c = fl.cells.splice(Math.floor(Math.random() * fl.cells.length), 1)[0];
      if(Math.random() < .6) toBits(fl.x + c.dx, fl.y + c.dy, c);
      else { const a = Math.random() * 6.28, sp = 3 + Math.random() * 7; parts.push({ k: "cr", col: c.col, x: fx2x(fl.x + c.dx), y: fy2y(fl.y + c.dy), vx: (dx || 0) * sp + Math.cos(a) * 4, vy: (dy || 0) * sp + Math.sin(a) * 4, z: .5, vz: 4 + Math.random() * 7, b: 0 }); } }
      if(!fl.cells.length) it.fl.splice(it.fl.indexOf(fl), 1); }
    // 一格外殼 → 2～3 顆渣渣
    function toBits(x, y, c){ const it = item; if(it.bits.length > 1400) it.bits.splice(0, 60); const n = 2 + (Math.random() < .5 ? 1 : 0);
      for(let i = 0; i < n; i++){ const r = Math.random(); it.bits.push({ x: x + (Math.random() - .5) * 2.6, y: y + (Math.random() - .5) * 2.6, rgb: r < .3 ? c.rgbD : r < .4 ? dk(c.rgb, -.0) : c.rgb }); } }
    // 碎片被壓到：裂成兩片；很小的就整個變渣渣
    function crushFlake(fl, t){ const it = item, i0 = it.fl.indexOf(fl); if(i0 < 0) return;
      if(fl.cells.length <= 3){ it.fl.splice(i0, 1); fl.cells.forEach(c => toBits(fl.x + c.dx, fl.y + c.dy, c)); crackle(.3, it.t.th, 4); return; }
      const a = Math.random() * 3.14, nx = Math.cos(a), ny = Math.sin(a), A = [], B = [];
      fl.cells.forEach(c => (c.dx * nx + c.dy * ny > (Math.random() - .5) * .8 ? A : B).push(c));
      it.fl.splice(i0, 1);
      [A, B].forEach((g, gi) => { if(!g.length) return; let mx = 0, my = 0; g.forEach(c => { mx += c.dx; my += c.dy; }); mx /= g.length; my /= g.length;
        const nf = { x: fl.x + mx + (gi ? -nx : nx) * .6, y: fl.y + my + (gi ? -ny : ny) * .6, n0: g.length, dmg: Math.random() * .3, cells: g.map(c => Object.assign({}, c, { dx: c.dx - mx, dy: c.dy - my, bd: true })) };
        it.fl.push(nf); });
      // 裂開的邊會掉一點渣
      if(Math.random() < .7){ const f2 = it.fl[it.fl.length - 1]; shed(f2, 1, 0, 0); }
      crackle(.35 + Math.random() * .25, it.t.th, 5 + Math.floor(Math.random() * 4)); vib(5); }
    // ---------- 爆漿 ----------
    // 外殼破一塊：裡面有壓力，從洞口多擠出一大坨內餡＋噴出來，之後一段時間內餡會一直往外流（flow）
    function burstOut(p, dx, dy){ const it = item, F = it.F, P = it.pres; if(P <= .05) return;
      p.cells.forEach(k => { const ax = k % G, ay = (k - ax) / G; for(let b = 0; b < 2; b++) for(let a = 0; a < 2; a++){ const X = AX0 + ax * 2 + a, Y = AY0 + ay * 2 + b; if(X >= 1 && Y >= 1 && X < FW - 1 && Y < FH - 1) F.h[Y * FW + X] += .6 * P; } });
      it.flow = Math.max(it.flow, .9 + P * .8); it.hole = { x: AX0 + p.sx * 2, y: AY0 + p.sy * 2, dx, dy };
      const n = Math.round(5 + P * 7); for(let i = 0; i < n; i++){ const [x, y] = ap(p.cells[Math.floor(Math.random() * p.cells.length)]); spurt(x, y, dx, dy, .8 + P * .5); }
      splurt(P); vib(40); shakeV += (Math.random() - .5) * 26; it.pres = P * .78; if(!it.popd){ it.popd = 1; popTxt("爆漿了！"); } }
    function spurt(x, y, dx, dy, s){ const c = item.f.c, a = Math.atan2(dy, dx) + (Math.random() - .5) * 1.5, sp = (3 + Math.random() * 7) * s;
      parts.push({ k: "dr", col: Math.random() < .7 ? c[0] : c[1], x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, z: 1, vz: 3 + Math.random() * 6 * s, b: 0 }); }
    // 按著沒破的地方：壓力從洞口擠出去
    function squeeze(it, t, dt){ const F = it.F, h = it.hole; if(!h || it.pres <= .05) return; const am = dt * t.pr * it.pres * .9;
      for(let b = -2; b <= 2; b++) for(let a = -2; a <= 2; a++){ const X = Math.round(h.x) + a, Y = Math.round(h.y) + b; if(X >= 1 && Y >= 1 && X < FW - 1 && Y < FH - 1 && !F.pin[Y * FW + X]) F.h[Y * FW + X] += am * .2; }
      it.pres -= am * .12; it.flow = Math.max(it.flow, .5);
      if(Math.random() < dt * 7 * t.pr){ spurt(fx2x(h.x), fy2y(h.y), h.dx, h.dy, .6 + it.pres * .4); squelch(.8); vib(6); } }
    function dust(p, n){ for(let i = 0; i < n; i++){ const k = p.cells[Math.floor(Math.random() * p.cells.length)], [x, y] = ap(k);
      parts.push({ k: "cr", col: item.art.g[k].col, x, y, vx: (Math.random() - .5) * 9, vy: (Math.random() - .5) * 9, z: .5, vz: 3 + Math.random() * 5, b: 0 }); } }
    // 手指附近露出來的黏土（隨便挑一格，回傳粒子座標）
    function exposedAt(fx, fy4, r){ const F = item.F; for(let tries = 0; tries < 12; tries++){ const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * r, X = Math.floor(fx + Math.cos(a) * d), Y = Math.floor(fy4 + Math.sin(a) * d);
      if(X < 0 || Y < 0 || X >= FW || Y >= FH) continue; const i = Y * FW + X; if(F.h[i] > .12 && !F.pin[i]) return [fx2x(X + .5), fy2y(Y + .5), X, Y]; } return null; }
    function fillBurst(p){ const it = item, f = it.f, ks = p.cells.filter(k => it.art.g[k].inner); if(!ks.length) return; const pk = () => ap(ks[Math.floor(Math.random() * ks.length)]);
      const n = { liquid: 7, drip: 3, ooze: 0, slime: 1, fizz: 0, sparkle: 0 }[f.k];
      for(let i = 0; i < n; i++){ const [x, y] = pk(); spawnDrop(x, y, 1.2); }
      if(f.k === "fizz") for(let i = 0; i < 6; i++){ const [x, y] = pk(); spawnBub(x, y); }
      if(f.k === "sparkle"){ twinkle(); for(let i = 0; i < 10; i++){ const [x, y] = pk(); spawnGlit(x, y, 1.4); } } }
    function spawnDrop(x, y, s){ const c = item.f.c, l = Math.hypot(x, y) || 1; parts.push({ k: "dr", col: Math.random() < .7 ? c[0] : c[1], x, y, vx: x / l * (2 + Math.random() * 4) * s + (Math.random() - .5) * 3, vy: y / l * (2 + Math.random() * 4) * s + (Math.random() - .5) * 3, z: 1, vz: 2 + Math.random() * 4 * s, b: 0 }); }
    function spawnBub(x, y){ parts.push({ k: "bu", x: x + (Math.random() - .5), y: y + (Math.random() - .5), life: 0, max: .35 + Math.random() * .7 }); }
    function spawnGlit(x, y, s){ const a = Math.random() * 6.28, sp = (3 + Math.random() * 9) * s; parts.push({ k: "gl", col: ["#ff9ec0", "#ffe27a", "#9fe0c0", "#9fc8ff", "#d8b0ff", "#ffffff"][Math.floor(Math.random() * 6)], x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, z: 1, vz: 5 + Math.random() * 7 * s, b: 0 }); }
    function burstSlime(){ const sl = item.sl; if(!sl) return; for(let i = 0; i < 6; i++){ const u = Math.random(); parts.push({ k: "dr", col: item.f.c[i % 2], x: fx2x(sl.ax + (sl.tid.fx - sl.ax) * u), y: fy2y(sl.ay + (sl.tid.fy - sl.ay) * u), vx: (Math.random() - .5) * 4, vy: (Math.random() - .5) * 4, z: 1.2, vz: 2 + Math.random() * 3, b: 0 }); } }
    function popTxt(s){ const p = tb.querySelector("#crPop"); if(!p) return; const d = document.createElement("div"); d.className = "crPopT"; d.textContent = s; p.appendChild(d); setTimeout(() => d.remove(), 1500); }
    function startSweep(){ if(!parts.length && !pud.size && !(item && item.broken) && !rlDirty) { ctx.toast("桌子很乾淨喔"); return; } sweep(); sweepX = -4; dirty = true; }

    // ---------- 軟軟的：整顆會變形（每一格外皮有自己的位移，用彈簧拉回原位）----------
    function softStep(it, dt){ const sp = it.soft, so = it.so, C0 = G / 2, tl = [];
      touches.forEach(t => { t.pr = Math.min(1, t.pr + dt * 3); const [ax, ay] = fa(t); if(t.gx == null){ t.gx = ax; t.gy = ay; } tl.push({ ax, ay, pr: t.pr, gx: t.gx, gy: t.gy }); });
      if(!tl.length && so.hadT && sp.plastic){ so.bx.set(so.ox); so.by.set(so.oy); }   // 麵團：放開後就留著現在的形狀
      if(tl.length && !so.hadT && sp.plastic){ so.bx.set(so.ox); so.by.set(so.oy); }
      so.hadT = tl.length > 0;
      const sub = Math.max(1, Math.ceil(dt / .006)), h = dt / sub; let mv = 0;
      for(const k of it.cells){ const x = k % G + .5, y = (k - (k % G)) / G + .5; let tx = 0, ty = 0, dn = 0;
        for(const t of tl){ const dx = x - t.ax, dy = y - t.ay, d2 = dx * dx + dy * dy, d = Math.sqrt(d2) || 1, f = Math.exp(-d2 / (2 * sp.sig * sp.sig));
          tx += dx / d * sp.A * t.pr * f + (x - C0) * sp.spread * t.pr; ty += dy / d * sp.A * t.pr * f + (y - C0) * sp.spread * t.pr;
          const g2 = (x - t.gx) ** 2 + (y - t.gy) ** 2, fg = Math.exp(-g2 / (2 * (sp.sig * .8) ** 2)); tx += (t.ax - t.gx) * sp.fol * fg; ty += (t.ay - t.gy) * sp.fol * fg;
          dn += t.pr * Math.exp(-d2 / 14); }
        so.dent[k] = Math.min(1.2, dn);
        let ox = so.ox[k], oy = so.oy[k], vx = so.vx[k], vy = so.vy[k];
        if(sp.plastic){ const gx = so.bx[k] + tx, gy = so.by[k] + ty; if(tl.length){ ox += (gx - ox) * Math.min(1, dt * 10); oy += (gy - oy) * Math.min(1, dt * 10); } }
        else if(sp.mem){ if(tl.length){ ox += (tx - ox) * Math.min(1, dt * 12); oy += (ty - oy) * Math.min(1, dt * 12); so.mem[k] = Math.max(so.mem[k], dn); }
          else { const r = Math.max(0, 1 - sp.mem * dt); ox *= r; oy *= r; so.mem[k] = Math.max(0, so.mem[k] - sp.mem * dt * .9); } }
        else for(let i = 0; i < sub; i++){ vx += (sp.k * (tx - ox) - sp.c * vx) * h; vy += (sp.k * (ty - oy) - sp.c * vy) * h; ox += vx * h; oy += vy * h; }
        ox = Math.max(-7, Math.min(7, ox)); oy = Math.max(-7, Math.min(7, oy));
        mv += Math.abs(ox - so.ox[k]) + Math.abs(oy - so.oy[k]);
        so.ox[k] = ox; so.oy[k] = oy; so.vx[k] = vx; so.vy[k] = vy; }
      if(tl.length && mv > it.cells.length * .02 && Math.random() < .25) softSnd(it.t.sk, Math.min(1, .3 + mv / it.cells.length * 3));
      let memOn = false; if(sp.mem) for(const k of it.cells) if(so.mem[k] > .01){ memOn = true; break; }
      return tl.length > 0 || mv > it.cells.length * .002 || memOn; }
    // ---------- 每一格 ----------
    function step(dt){
      const it = item; let active = false;
      if(it){
        // 從上面掉到桌上（drop＝高度）
        if(drop > 0 || dropV !== 0){ dropV -= 160 * dt; drop += dropV * dt; if(drop <= 0){ drop = 0; if(dropV < -12){ dropV = -dropV * .25; vib(10); /* 12/19 芝七：落地不出「咚」聲（換下一顆時咚咚咚不舒服），thud() 留著沒用到 */ } else dropV = 0; } active = true; }
        const bf = it.broken / it.pl.length;
        if(it.soft && softStep(it, dt)) active = true;
        if(it.t.fe === "burst" && it.flow > 0){ it.flow -= dt; const x0 = Math.max(1, AX0 - 16), x1 = Math.min(FW - 2, AX0 + G * 2 + 16), y0 = Math.max(1, AY0 - 16), y1 = Math.min(FH - 2, AY0 + G * 2 + 16);
          relax(it.F, x0, x1, y0, y1, 1, .09, .3); active = true; dirty = true; }
        touches.forEach(t => { t.pr = Math.min(1, t.pr + dt * 2.5);
          const eff = Math.max(0, t.pr - .1 * it.t.hard), held = (performance.now() - t.t0) / 1000, [ax, ay] = fa(t);
          if(eff > 0 || t.rub) hit(ax, ay, dt * eff * 1.6 + (t.rub || 0) * .05, Math.min(4.8, 2.2 + t.pr * 1.4 + held * .4)); t.rub = 0;
          const mv = sculpt(t, dt, held); if(mv > .05 && Math.random() < mv * 1.5) squelch(Math.min(1, .35 + mv));
          if(it.t.fe === "burst" && it.broken) squeeze(it, t, dt);
          // 在碎片上揉：一直掉屑、細細的喀嚓聲
          if(it.fl.length && Math.random() < dt * (3 + mv * 8) * t.pr){ let best = null, bd = 1e9; it.fl.forEach(fl => { const d = (fl.x - t.fx) ** 2 + (fl.y - t.fy) ** 2; if(d < bd){ bd = d; best = fl; } });
            if(best && bd < 120){ const l2 = Math.sqrt(bd) || 1; shed(best, 1, (best.x - t.fx) / l2, (best.y - t.fy) / l2); if(Math.random() < .25) crackle(.25, it.t.th, 3); } }
          active = true; });
        if(qCrk > 0){ crackle(Math.min(1.2, qCrk), qTh); vib(6); shakeV += (Math.random() - .5) * 4; qCrk = 0; }
        shakeV += -shake * 900 * dt - shakeV * 20 * dt; shake += shakeV * dt;
        if(Math.abs(shake) > .01 || Math.abs(shakeV) > .01) active = true;
      }
      // 粒子
      const gv = 70, lim = [W / 2 / cs + 1, H / 2 / cs + 1];
      for(let i = parts.length - 1; i >= 0; i--){ const p = parts[i]; active = true;
        if(p.k === "bu"){ p.life += dt; if(p.life > p.max){ parts.splice(i, 1); pop(); } continue; }
        p.vz -= gv * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if(Math.abs(p.x) > lim[0] || Math.abs(p.y) > lim[1]){ parts.splice(i, 1); continue; }
        if(p.z <= 0 && p.vz < 0){ p.b++; p.z = 0;
          if(p.k === "dr"){ addPud(p.x, p.y, p.col, 1 + (item && item.f.k === "liquid" ? 1.5 : .6)); plop(.6); parts.splice(i, 1); continue; }
          if(p.k === "gl"){ addPud(p.x, p.y, p.col, 0, 1); parts.splice(i, 1); continue; }
          // 碎屑落地不出聲（站長：捏的時候「達達達」很影響體驗）
          p.vz *= -.3; p.vx *= .55; p.vy *= .55;
          if(Math.abs(p.vz) < 2.5 || p.b > 3){ bakePart(p); parts.splice(i, 1); } } }
      // 擦桌子
      if(sweepX != null){ sweepX += dt * 60; active = true; const X = sweepX - G * .9;
        const ex = Math.max(0, Math.round((cx + X * cs) * DPR)); rlx.setTransform(1, 0, 0, 1, 0, 0); rlx.clearRect(0, 0, ex, RL.height);
        for(const k of [...pud.keys()]){ if(+k.split(",")[0] < X) pud.delete(k); } twk = twk.filter(t => t.a >= X);
        if(item && item.broken && X > -G / 2 + 2){ item = null; trayPaint(); }
        if(X > G * .9){ sweepX = null; rlDirty = false; if(!item && cart.length) setTimeout(() => { if(alive && !item && cv) place(0); }, 250); } }
      return active;
    }
    function addPud(x, y, col, spread, sp){ if(pud.size > 900) return; const gx = Math.round(x), gy = Math.round(y);
      const put = (a, b) => { const k = a + "," + b; if(!pud.has(k)){ pud.set(k, 1); bakePud(a, b, col, sp); } };
      put(gx, gy); if(!spread) return; const rx = spread * .8 + Math.random() * .8, ry = spread * .7 + Math.random() * .7;
      for(let b = -Math.ceil(ry); b <= Math.ceil(ry); b++) for(let a = -Math.ceil(rx); a <= Math.ceil(rx); a++) if((a / rx) ** 2 + (b / ry) ** 2 <= 1) put(gx + a, gy + b); }

    // ---------- 畫 ----------
    function paintBg(){ const c = bgx; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.imageSmoothingEnabled = false;
      // 木頭桌面（橫的木板）
      c.fillStyle = "#e2a96c"; c.fillRect(0, 0, W, H); const ph = cs * 6, R = rng(7);
      for(let y = 0, i = 0; y < H; y += ph, i++){ c.fillStyle = i % 2 ? "#dda265" : "#e5ae72"; c.fillRect(0, y, W, ph);
        c.fillStyle = "#b97a43"; c.fillRect(0, y, W, 2); c.fillStyle = "#f0bf86"; c.fillRect(0, y + 2, W, 1);
        c.fillStyle = "#cf9257"; for(let k = 0; k < 7; k++){ const gy = y + 5 + Math.floor(R() * (ph - 9)), gx = Math.floor(R() * W), gl = cs * (3 + R() * 8); c.fillRect(gx, gy, gl, Math.max(1, cs * .18)); }
        const kx2 = Math.floor(R() * W), ky2 = y + ph / 2; c.fillStyle = "#c48649"; c.fillRect(kx2, ky2 - 2, cs * 1.2, 4); }
      // 圓圓的格子餐墊
      const r = cs * 15.5; for(let gy = -16; gy <= 16; gy++) for(let gx = -16; gx <= 16; gx++){ const d = Math.hypot(gx + .5, gy + .5) * cs; if(d > r) continue;
        c.fillStyle = d > r - cs * 1.1 ? "#e894a8" : ((gx >> 1) + (gy >> 1)) & 1 ? "#ffe0e6" : "#fff6ee"; c.fillRect(Math.round(cx + gx * cs), Math.round(fy + gy * cs), cs, cs); }
      rlx.setTransform(1, 0, 0, 1, 0, 0); rlx.clearRect(0, 0, RL.width, RL.height); dirty = true; }
    // 停在桌上的東西直接畫進 RL（不用每一格重畫）
    let rlDirty = false;
    function bakePart(p){ rlDirty = true; const c = rlx; c.setTransform(DPR, 0, 0, DPR, 0, 0); drawPart(c, p, gx => cx + gx * cs, gy => fy + gy * cs); }
    function bakePud(a, b, col, sp){ rlDirty = true; const c = rlx; c.setTransform(DPR, 0, 0, DPR, 0, 0); const x = Math.round(cx + a * cs), y = Math.round(fy + b * cs);
      c.fillStyle = col; c.fillRect(x, y, cs, cs);
      if(!sp && ((a * 7 + b * 13) % 11 === 0)){ c.fillStyle = "rgba(255,255,255,.6)"; c.fillRect(x + cs * .25, y + cs * .25, Math.ceil(cs * .35), Math.ceil(cs * .35)); }
      if(sp && twk.length < 80) twk.push({ a, b }); }
    function draw(now){
      const c = g2; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.imageSmoothingEnabled = false;
      c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(BG, 0, 0); c.drawImage(RL, 0, 0); c.setTransform(DPR, 0, 0, DPR, 0, 0);
      const X = gx => cx + gx * cs, Y = gy => fy + gy * cs;
      twk.forEach(t => { if(Math.sin(now / 160 + t.a * 3.1 + t.b * 1.7) > .8){ c.fillStyle = "#ffffff"; c.fillRect(Math.round(X(t.a)), Math.round(fy + t.b * cs), cs, cs); } });
      // 捏捏：直接把每一小格寫成像素（一小格＝捏捏像素的一半）
      const it = item;
      if(it && OCI){ const F = it.F, d = OCI.data, P = it.P, T = .06, kk = it.f.k, bx = shake * .4, dy0 = -drop * cs * .5; d.fill(0);
        // 手指壓著的地方先凹下去（彈性的，放開會彈回一點）；真正被推走的黏土在 F.h
        const Hh = VV; Hh.set(F.h); const dents = [];
        touches.forEach(t => dents.push([t.fx, t.fy, t.pr, t.R || 5]));
        ghosts = ghosts.filter(g => now - g.t0 < (g.gd || 380)); ghosts.forEach(g => { const u = (now - g.t0) / (g.gd || 380), am = g.osc ? Math.cos(u * g.osc * 6.283) * (1 - u) ** 1.4 : (1 - u) ** 2; dents.push([g.fx, g.fy, g.s * am, g.R]); });   // 軟軟的：凹痕彈回來的快慢、會不會抖都不一樣
        dents.forEach(([x, y, s2, r]) => { const rr = r * .75, x0 = Math.max(0, Math.floor(x - rr * 2.2)), x1 = Math.min(FW - 1, Math.ceil(x + rr * 2.2)), y0 = Math.max(0, Math.floor(y - rr * 2.2)), y1 = Math.min(FH - 1, Math.ceil(y + rr * 2.2));
          for(let Y = y0; Y <= y1; Y++) for(let X = x0; X <= x1; X++){ const i = Y * FW + X; if(F.h[i] <= T) continue; const q = ((X + .5 - x) ** 2 + (Y + .5 - y) ** 2) / (rr * rr);
            Hh[i] -= s2 * .55 * Math.exp(-q) * (F.pin[i] ? .35 : 1) - s2 * .08 * Math.exp(-((Math.sqrt(q) - 1.5) ** 2) * 2); } });
        const setp = (X, Y, rgb) => { if(X < 0 || Y < 0 || X >= FW || Y >= FH) return; const o = (Y * FW + X) * 4; d[o] = rgb[0]; d[o + 1] = rgb[1]; d[o + 2] = rgb[2]; d[o + 3] = 255; };
        // 黏土：用左右上下的高低差打光（光從左上），邊邊深色
        const H0 = F.h;
        for(let Y = 1; Y < FH - 1; Y++) for(let X = 1; X < FW - 1; X++){ const i = Y * FW + X; if(H0[i] <= T || F.pin[i]) continue;
          const l = Hh[i - 1], r = Hh[i + 1], u = Hh[i - FW], dn = Hh[i + FW]; let c2;
          if(H0[i - 1] <= T || H0[i + 1] <= T || H0[i - FW] <= T || H0[i + FW] <= T) c2 = P.edge;
          else { const L = (r - l) + (dn - u);   // 光從左上：越往右下越高＝面向光（亮）
            c2 = L > .16 ? P.hi2 : L > .05 ? P.hi : L > -.05 ? P.base : L > -.16 ? P.sh : P.sh2;
            if(kk === "sparkle"){ const hh = (Math.imul(X, 73856093) ^ Math.imul(Y, 19349663)) >>> 0; if(hh % 19 === 0) c2 = P.gl[(hh >>> 5) % 4]; } }   // 亮片黏土：固定的小亮片，不會閃
          setp(X, Y, c2); }
        // 還沒碎的外殼＋裂痕
        const so = it.so;   // 軟軟的：脆皮還沒碎的時候整顆會跟著變形
        if(so) it.pl.forEach(p => { if(p.broken) return; for(const k of p.cells){ const ax = k % G, ay = (k - ax) / G, X = AX0 + ax * 2, Y = AY0 + ay * 2, rgb = dk(it.rgb[k], .22); setp(X, Y, rgb); setp(X + 1, Y, rgb); setp(X, Y + 1, rgb); setp(X + 1, Y + 1, rgb); } });   // 原位先畫一層深色，變形時不會破洞
        it.pl.forEach(p => { if(p.broken) return; const lift = p.dmg > .78 ? 1 : 0;
          for(const k of p.cells){ const ax = k % G, ay = (k - ax) / G, X = AX0 + ax * 2 + (so ? Math.round(so.ox[k] * 2) : 0), Y = AY0 + ay * 2 - lift + (so ? Math.round(so.oy[k] * 2) : 0), e = dents.length && Y >= 0 && X >= 0 && Y < FH && X < FW ? F.h[Y * FW + X] - Hh[Y * FW + X] : 0, rgb = e > .03 ? dk(it.rgb[k], Math.min(.35, e * 1.6)) : it.rgb[k];
            setp(X, Y, rgb); setp(X + 1, Y, rgb); setp(X, Y + 1, rgb); setp(X + 1, Y + 1, rgb);
            if(it.crR[k]){ const q = it.pl[it.own[k + 1]]; if(!q.broken && Math.max(p.dmg, q.dmg) > it.crR[k]){ setp(X + 1, Y, CRK); setp(X + 1, Y + 1, CRK); } }
            if(it.crB[k]){ const q = it.pl[it.own[k + G]]; if(!q.broken && Math.max(p.dmg, q.dmg) > it.crB[k]){ setp(X, Y + 1, CRK); setp(X + 1, Y + 1, CRK); } } } });
        // 渣渣
        for(const b of it.bits) setp(Math.round(b.x - .5), Math.round(b.y - .5), b.rgb);
        // 碎掉的外殼：一片一片貼在黏土上
        it.fl.forEach(fl => { const bx2 = Math.round(fl.x), by2 = Math.round(fl.y); for(const q of fl.cells){ const X = bx2 + Math.round(q.dx - 1), Y = by2 + Math.round(q.dy - 1), rgb = q.bd ? q.rgbD : q.rgb; setp(X, Y, rgb); setp(X + 1, Y, rgb); setp(X, Y + 1, rgb); setp(X + 1, Y + 1, rgb); } });
        OCX.putImageData(OCI, 0, 0);
        c.imageSmoothingEnabled = false;
        // 影子（越高越遠）
        SHX.globalCompositeOperation = "copy"; SHX.drawImage(OC, 0, 0); SHX.globalCompositeOperation = "source-in"; SHX.fillStyle = "#3a2a22"; SHX.fillRect(0, 0, SH.width, SH.height);
        c.save(); c.globalAlpha = .22; c.drawImage(SH, bx + cs * .45 + drop * cs * .25, dy0 + cs * .6 + drop * cs * .6, FW * fs, FH * fs); c.restore();
        c.drawImage(OC, bx, dy0, FW * fs, FH * fs);
        // 拉絲
        if(it.sl && it.sl.len > .8){ const sl = it.sl, n = Math.ceil(sl.len * 2), th = Math.max(.35, 1.4 - sl.len / 9), fc = it.f.c;
          const ax = sl.ax * fs + bx, ay = sl.ay * fs + dy0, bx3 = sl.tid.fx * fs + bx, by3 = sl.tid.fy * fs + dy0;
          for(let i = 0; i <= n; i++){ const u = i / n, px = ax + (bx3 - ax) * u, py = ay + (by3 - ay) * u + Math.sin(u * Math.PI) * sl.len * .12 * cs;
            c.fillStyle = i % 3 ? fc[0] : fc[1]; const s2 = cs * th * (1 - Math.sin(u * Math.PI) * .45); c.fillRect(Math.round(px - s2 / 2), Math.round(py - s2 / 2), Math.ceil(s2), Math.ceil(s2)); } }
      }
      parts.forEach(p => drawPart(c, p, X, Y));
      // 擦桌子的貓掌
      if(sweepX != null){ const px = X(sweepX - G * .9); c.fillStyle = "rgba(255,255,255,.5)"; c.fillRect(px - cs * 6, 0, cs * 6, H);
        const s = cs * 1.4, py = fy + cs; c.fillStyle = OL; c.fillRect(px - s * 2.2, py - s * 1.6, s * 4.4, s * 3.4); c.fillStyle = "#fff"; c.fillRect(px - s * 2, py - s * 1.4, s * 4, s * 3);
        c.fillStyle = "#f6a8c0"; c.fillRect(px - s * .8, py, s * 1.6, s * 1.1); [-1.4, -.45, .45, 1.4].forEach(o => c.fillRect(px + o * s - s * .3, py - s * .9, s * .6, s * .6)); }
    }
    function drawPart(c, p, X, Y){ const zo = (p.z || 0) * cs * .5;
      if(p.k === "sh"){ p.cells.forEach(q => { c.fillStyle = q.col; c.fillRect(Math.round(X(p.x + q.dx) - cs / 2), Math.round(Y(p.y + q.dy) - cs / 2 - zo), cs, cs); }); return; }
      if(p.k === "bu"){ const u = p.life / p.max, s = Math.max(3, Math.round(cs * (.5 + u * 1.1))), px = Math.round(X(p.x) - s / 2), py = Math.round(Y(p.y) - s / 2);
        c.fillStyle = "rgba(255,255,255,.55)"; c.fillRect(px, py, s, s); c.fillStyle = "#8fd0f5"; c.fillRect(px, py, s, Math.max(1, s / 5)); c.fillRect(px, py, Math.max(1, s / 5), s); c.fillStyle = "#ffffff"; c.fillRect(px + s / 4, py + s / 4, Math.max(1, s / 4), Math.max(1, s / 4)); return; }
      const s = p.k === "cr" ? Math.max(2, Math.round(cs * .7)) : p.k === "gl" ? Math.max(2, Math.round(cs * .55)) : Math.max(3, Math.round(cs * .85));
      c.fillStyle = p.col; c.fillRect(Math.round(X(p.x) - s / 2), Math.round(Y(p.y) - s / 2 - zo), s, s); }
    function loop(now){ if(!alive || !cv){ return; } const dt = Math.min(.05, (now - lastT) / 1000 || .016); lastT = now;
      const act = step(dt) || dirty || ghosts.length > 0; const twink = false;
      idleT += dt; if(act || (twink && idleT > .12)){ draw(now); dirty = false; idleT = 0; }
      raf = requestAnimationFrame(loop); }

    if(view === "table") showTable(); else showMarket();
    STOP = () => { alive = false; ov.remove(); el.removeAttribute("data-notap"); el.classList.remove("crRoot"); cancelAnimationFrame(raf); window.removeEventListener("resize", fitT); setTimeout(() => { try{ if(ac && ac._own) ac.close(); else if(ac && ac._cr){ ac._cr.disconnect(); ac._cr = null; } }catch(e){} }, 300);
      if(item && !item.broken){ cart.unshift(item.id); saveCart(); } };
    if(window.__mock) window.__crDbg = { get touches(){ return touches.size; }, get cs(){ return cs; }, place, hit: (x, y, a) => hit(x, y, a), get item(){ return item; }, get parts(){ return parts; }, cart: () => cart, showTable, showMarket };
  },
  unmount(){ if(STOP) STOP(); STOP = null; },
});
})();
