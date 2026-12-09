// 遊戲：脆皮捏捏（舒壓小玩具，沒有分數）
// 在「喵喵脆皮超市」的籃子裡挑捏捏 → 放進購物籃 → 結帳（嗶）→ 放到桌上按壓：
// 外殼一塊一塊（PL）越壓越裂，裂到底就碎掉飛出去，裡面的內餡（FILL）擠出來、流下來、冒泡泡…
// 圖全部是 24x24 的像素格（ART 裡用畫筆畫），聲音全部 WebAudio 合成。
// 只把購物籃存在這支手機（localStorage mw_crispy），不上傳。
(function(){
const G = 24, OL = "#5a3b2e";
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
};
// ---------- 走道 ----------
const AISLE = [
  { id: "bread", n: "麵包坊", bg: "#ffe9c2", bg2: "#f8d9a0", sign: "#d98b3a" },
  { id: "fruit", n: "水果攤", bg: "#dff3d2", bg2: "#c7e6b6", sign: "#5fa35a" },
  { id: "sweet", n: "甜點櫃", bg: "#ffe0ea", bg2: "#f9c9d8", sign: "#e0708f" },
  { id: "bfast", n: "早餐區", bg: "#dcecff", bg2: "#c4dcf7", sign: "#5f8fd0" },
  { id: "meow",  n: "喵喵區", bg: "#ece0ff", bg2: "#dccbf7", sign: "#9a72d0" },
];
// ---------- 捏捏 ----------
// hard 硬度（越大要壓越久）、pl 外殼塊數（越多越碎）、th 聲音厚度（0 清脆～1 低沉）
const IT = [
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
];
const ITM = {}; IT.forEach(i => ITM[i.id] = i);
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
};
// 外框＋陰影，回傳 { cells: [{x,y,col,inner}], base }
const artCache = {};
function buildArt(id){
  if(artCache[id]) return artCache[id];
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
function itemImg(id){ if(imgCache[id]) return imgCache[id]; const a = buildArt(id), cv = document.createElement("canvas"); cv.width = G; cv.height = G; const x = cv.getContext("2d");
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
    function audio(){ if(ac){ if(ac.state !== "running") ac.resume().catch(() => {}); return ac; }
      const AC = window.AudioContext || window.webkitAudioContext; if(!AC) return null; ac = new AC(); const m = ac.createGain(); m.gain.value = .6; m.connect(ac.destination); ac._m = m; return ac; }
    const noise = () => { if(ac._nb) return ac._nb; const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); for(let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return ac._nb = b; };
    const ok = () => SFX.on && audio();
    const env = (gg, t, peak, a, dec) => { gg.gain.setValueAtTime(.0001, t); gg.gain.exponentialRampToValueAtTime(Math.max(.0002, peak), t + a); gg.gain.exponentialRampToValueAtTime(.0001, t + a + dec); };
    const osc = (type, t, f0, f1, dur, peak, a) => { const o = ac.createOscillator(), gg = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if(f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur * .8);
      env(gg, t, peak, a || .004, dur); o.connect(gg); gg.connect(ac._m); o.start(t); o.stop(t + dur + .05); };
    const nz = (t, type, f0, f1, q, dur, peak, a) => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), gg = ac.createGain(); s.buffer = noise(); s.loopStart = 0;
      f.type = type; f.Q.value = q || 1; f.frequency.setValueAtTime(f0, t); if(f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
      env(gg, t, peak, a || .002, dur); s.connect(f); f.connect(gg); gg.connect(ac._m); s.start(t, Math.random() * .8); s.stop(t + dur + .05); };
    // 喀嚓：很多個很短的雜訊「點」，th 越大頻率越低越厚
    function crackle(v, th, n){ if(!ok()) return; let t = ac.currentTime + .005; n = n || Math.round(3 + v * 9);
      for(let i = 0; i < n; i++){ const f = (2400 + Math.random() * 4200) * (1 - th * .6);
        nz(t, "bandpass", f, f * (.7 + Math.random() * .4), 1.2 + Math.random() * 3, .004 + Math.random() * .012 + th * .01, (.22 + Math.random() * .4) * Math.min(1.2, v + .3));
        t += .003 + Math.random() * (.022 + th * .015); }
      if(th > .5 && v > .4) osc("sine", ac.currentTime, 230 - th * 90, 120, .05, .12 * v); }
    function crunch(v, th){ if(!ok()) return; crackle(Math.min(1.3, v + .5), th, Math.round(12 + v * 14));
      const t = ac.currentTime; nz(t, "lowpass", 900 - th * 400, 160, 1, .1 + th * .08, .35 * v); osc("triangle", t, 170 - th * 60, 70, .09, .18 * v);
      if(th < .2) for(let i = 0; i < 4; i++) osc("sine", t + .01 + i * .02, 3200 + Math.random() * 2400, 0, .05, .05); }
    let lastTick = 0;
    function tick(){ if(!ok()) return; const now = performance.now(); if(now - lastTick < 45) return; lastTick = now; nz(ac.currentTime, "highpass", 4500 + Math.random() * 2500, 0, 1, .006, .06 + Math.random() * .06); }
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
      const tabs = () => mk.querySelectorAll(".crTab").forEach(b => b.classList.toggle("on", +b.dataset.ai === aisle));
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
      ov.innerHTML = `<div class="crSheet"><div class="crSheetIn box">
        <div class="crBig" style="--ab:${AISLE.find(a => a.id === t.a).bg}">${imgTag(id)}</div>
        <h3>${esc(t.n)}</h3><p class="crDesc">${esc(t.d)}</p>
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
      cs = Math.max(6, Math.floor(Math.min(W, H) * .6 / G)); cx = W / 2; fy = Math.round(H * .5);
      [BG, RL].forEach(k => { k.width = cv.width; k.height = cv.height; }); bgx = BG.getContext("2d"); rlx = RL.getContext("2d"); paintBg(); pud.clear(); twk = [];
      fs = cs / 2; FW = Math.ceil(W / fs) + 1; FH = Math.ceil(H / fs) + 1; OC.width = SH.width = FW; OC.height = SH.height = FH; OCI = OCX.createImageData(FW, FH); VV = new Float32Array(FW * FH); SHX.imageSmoothingEnabled = false;
      if(item){ item.F = makeField(item); item.fl = []; item.bits = []; } dirty = true; }

    // 放一個捏捏上桌：把外殼切成一塊一塊（PL）
    function place(i){
      if(item && !item.broken){ cart.splice(i + 1, 0, item.id); }
      const id = cart.splice(i, 1)[0]; saveCart(); if(!id) return;
      const t = ITM[id], art = buildArt(id), R = rng(Date.now() ^ (Math.random() * 1e9));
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
      it.cells.forEach(k => { const ax = k % G, ay = (k - ax) / G, hh = .42 + Math.min(.55, (dist[k] - 1) * .11);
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
    function sculpt(t, dt, held){ const it = item, F = it.F, Hh = F.h;
      const R = t.R = (2.3 + t.pr * 1.6 + Math.min(3, Math.max(0, held - .4) * 1.4)) * 2, mvx = t.fx - (t.lx == null ? t.fx : t.lx), mvy = t.fy - (t.ly == null ? t.fy : t.ly); t.lx = t.fx; t.ly = t.fy;
      const pin2 = touches.size > 1, dm = Math.hypot(mvx, mvy);
      const x0 = Math.max(1, Math.floor(t.fx - R - 1)), x1 = Math.min(FW - 2, Math.ceil(t.fx + R + 1)), y0 = Math.max(1, Math.floor(t.fy - R - 1)), y1 = Math.min(FH - 2, Math.ceil(t.fy + R + 1));
      let moved = 0;
      for(let y = y0; y <= y1; y++) for(let x = x0; x <= x1; x++){ const i = y * FW + x, h = Hh[i]; if(h < .004 || F.pin[i]) continue;
        const ddx = x + .5 - t.fx, ddy = y + .5 - t.fy, d = Math.hypot(ddx, ddy); if(d > R) continue; const f = 1 - (d / R) ** 2;
        // 按：往外推（手指正下方留一層薄薄的）
        let a = Math.min(.5, dt * t.pr * 5.5 * f) * h; if(h - a < .14) a = Math.max(0, h - .14);   // 再怎麼壓都會留一層薄薄的（不會壓出洞）
        const ux = d > .3 ? ddx / d : Math.cos(i), uy = d > .3 ? ddy / d : Math.sin(i), st = 1.4 + (pin2 ? .4 : 0);
        // 拖：跟著手指走
        const b = dm > .02 ? Math.max(0, Math.min(Math.min(.92, f * 1.15) * (h - a), h - a - .14)) : 0;
        if(a > 0){ F.d[i] -= a; dep(F, x + .5 + ux * st, y + .5 + uy * st, a, i); moved += a; }
        if(b > 0){ F.d[i] -= b; dep(F, x + .5 + mvx, y + .5 + mvy, b, i); moved += b; } }
      // 套用
      const m = Math.ceil(2.5 + dm); for(let y = Math.max(0, y0 - m); y <= Math.min(FH - 1, y1 + m); y++) for(let x = Math.max(0, x0 - m); x <= Math.min(FW - 1, x1 + m); x++){ const i = y * FW + x; if(F.d[i]){ Hh[i] = Math.max(0, Hh[i] + F.d[i]); F.d[i] = 0; } }
      // 軟軟的：只在手指附近把太陡的地方抹圓（不會自己攤平）
      relax(F, Math.max(1, x0 - 3), Math.min(FW - 2, x1 + 3), Math.max(1, y0 - 3), Math.min(FH - 2, y1 + 3), 2);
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
    function relax(F, x0, x1, y0, y1, n){ const Hh = F.h, sl = .34;
      for(let r = 0; r < n; r++) for(let y = y0; y <= y1; y++) for(let x = x0; x <= x1; x++){ const i = y * FW + x; if(F.pin[i]) continue;
        for(let q = 0; q < 2; q++){ const j = q ? i + FW : i + 1; if(F.pin[j]) continue; const df = Hh[i] - Hh[j], ad = df < 0 ? -df : df; if(ad <= sl) continue; const tr = (ad - sl) * .25; if(df > 0){ Hh[i] -= tr; Hh[j] += tr; } else { Hh[i] += tr; Hh[j] -= tr; } } } }

    // ---------- 手指 ----------
    const posT = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const toF = q => ({ fx: (q.x - shake * .4) / fs, fy: (q.y + drop * cs * .5) / fs });
    const fa = t => [(t.fx - AX0) / 2, (t.fy - AY0) / 2];   // 小格 → 捏捏像素座標（外殼用）
    function bindPointer(){
      cv.addEventListener("pointerdown", e => { if(!item) return; e.preventDefault(); audio(); const f = toF(posT(e));
        try{ cv.setPointerCapture(e.pointerId); }catch(_){} tb.querySelector("#crHi").classList.add("off");
        const t = { fx: f.fx, fy: f.fy, pr: .55, t0: performance.now(), mv: 0 }; touches.set(e.pointerId, t);
        const [ax, ay] = fa(t); if(item.broken < item.pl.length) hit(ax, ay, .3, 2.6);   // 一碰就有聲音
        dirty = true; });
      cv.addEventListener("pointermove", e => { const t = touches.get(e.pointerId); if(!t || !item) return; const f = toF(posT(e)); const d = Math.hypot(f.fx - t.fx, f.fy - t.fy) / 2; t.mv += d; t.rub = (t.rub || 0) + d; t.fx = f.fx; t.fy = f.fy; dirty = true; });
      const up = e => { const t = touches.get(e.pointerId); if(!t) return; touches.delete(e.pointerId); ghosts.push({ fx: t.fx, fy: t.fy, s: t.pr, R: t.R || 5, t0: performance.now() });
        if(item && performance.now() - t.t0 < 200 && t.mv < .8){ const [ax, ay] = fa(t); hit(ax, ay, .22, 2.4); }   // 點一下也會裂一點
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
      if(fl.cells.length <= 3){ it.fl.splice(i0, 1); fl.cells.forEach(c => toBits(fl.x + c.dx, fl.y + c.dy, c)); crackle(.3, it.t.th, 4); tick(); return; }
      const a = Math.random() * 3.14, nx = Math.cos(a), ny = Math.sin(a), A = [], B = [];
      fl.cells.forEach(c => (c.dx * nx + c.dy * ny > (Math.random() - .5) * .8 ? A : B).push(c));
      it.fl.splice(i0, 1);
      [A, B].forEach((g, gi) => { if(!g.length) return; let mx = 0, my = 0; g.forEach(c => { mx += c.dx; my += c.dy; }); mx /= g.length; my /= g.length;
        const nf = { x: fl.x + mx + (gi ? -nx : nx) * .6, y: fl.y + my + (gi ? -ny : ny) * .6, n0: g.length, dmg: Math.random() * .3, cells: g.map(c => Object.assign({}, c, { dx: c.dx - mx, dy: c.dy - my, bd: true })) };
        it.fl.push(nf); });
      // 裂開的邊會掉一點渣
      if(Math.random() < .7){ const f2 = it.fl[it.fl.length - 1]; shed(f2, 1, 0, 0); }
      crackle(.35 + Math.random() * .25, it.t.th, 5 + Math.floor(Math.random() * 4)); vib(5); }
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

    // ---------- 每一格 ----------
    function step(dt){
      const it = item; let active = false;
      if(it){
        // 從上面掉到桌上（drop＝高度）
        if(drop > 0 || dropV !== 0){ dropV -= 160 * dt; drop += dropV * dt; if(drop <= 0){ drop = 0; if(dropV < -12){ dropV = -dropV * .25; thud(); vib(15); } else dropV = 0; } active = true; }
        const bf = it.broken / it.pl.length;
        touches.forEach(t => { t.pr = Math.min(1, t.pr + dt * 2.5);
          const eff = Math.max(0, t.pr - .1 * it.t.hard), held = (performance.now() - t.t0) / 1000, [ax, ay] = fa(t);
          if(eff > 0 || t.rub) hit(ax, ay, dt * eff * 1.6 + (t.rub || 0) * .05, Math.min(4.8, 2.2 + t.pr * 1.4 + held * .4)); t.rub = 0;
          const mv = sculpt(t, dt, held); if(mv > .05 && Math.random() < mv * 1.5) squelch(Math.min(1, .35 + mv));
          // 在碎片上揉：一直掉屑、細細的喀嚓聲
          if(it.fl.length && Math.random() < dt * (3 + mv * 8) * t.pr){ let best = null, bd = 1e9; it.fl.forEach(fl => { const d = (fl.x - t.fx) ** 2 + (fl.y - t.fy) ** 2; if(d < bd){ bd = d; best = fl; } });
            if(best && bd < 120){ const l2 = Math.sqrt(bd) || 1; shed(best, 1, (best.x - t.fx) / l2, (best.y - t.fy) / l2); tick(); if(Math.random() < .5) crackle(.25, it.t.th, 3); } }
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
          if(p.b === 1) tick();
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
        ghosts = ghosts.filter(g => now - g.t0 < 380); ghosts.forEach(g => dents.push([g.fx, g.fy, g.s * (1 - (now - g.t0) / 380) ** 2, g.R]));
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
        it.pl.forEach(p => { if(p.broken) return; const lift = p.dmg > .78 ? 1 : 0;
          for(const k of p.cells){ const ax = k % G, ay = (k - ax) / G, X = AX0 + ax * 2, Y = AY0 + ay * 2 - lift, e = dents.length && Y >= 0 && X >= 0 && Y < FH && X < FW ? F.h[Y * FW + X] - Hh[Y * FW + X] : 0, rgb = e > .03 ? dk(it.rgb[k], Math.min(.35, e * 1.6)) : it.rgb[k];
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
    STOP = () => { alive = false; ov.remove(); el.removeAttribute("data-notap"); el.classList.remove("crRoot"); cancelAnimationFrame(raf); window.removeEventListener("resize", fitT); setTimeout(() => { try{ ac && ac.close(); }catch(e){} }, 300);
      if(item && !item.broken){ cart.unshift(item.id); saveCart(); } };
    if(window.__mock) window.__crDbg = { get touches(){ return touches.size; }, get cs(){ return cs; }, place, hit: (x, y, a) => hit(x, y, a), get item(){ return item; }, get parts(){ return parts; }, cart: () => cart, showTable, showMarket };
  },
  unmount(){ if(STOP) STOP(); STOP = null; },
});
})();
