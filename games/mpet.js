/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// 喵喵電子寵物（12/20）：蛋形寵物機＋經典三顆按鈕（A 換圖示、B 確定、C 取消）
// 每個人自己一隻，照真的時間長大（蛋 → 小小貓 → 小貓 → 大貓），沒照顧會生病、離家出走（找得回來，不會死）
// 大貓可以到「配對廣場」跟別的小窩的貓配對，兩邊各得到一顆蛋（後端 update_122：mpet_*）
// 存檔 game_state「mpet:uid前8碼」，手機另存 localStorage mw_mpet
(function(){
const K = "#5a3b2e";
const url = s => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s);
function bm(rows, pal){ const h = rows.length, w = Math.max(...rows.map(r => r.length)); let r = "";
  rows.forEach((row, y) => [...row].forEach((c, x) => { const col = pal[c]; if(col) r += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${col}"/>`; }));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${r}</svg>`; }

// ---------- 圖 ----------
const MI = {
  food:{ r:["..KKKK..",".KYYYYK.","KYYYYYYK","KKKKKKKK","KWWWWWWK",".KWWWWK.","..KKKK.."], p:{K,Y:"#f6c45f",W:"#fff"} },
  light:{ r:["..KKKK..",".KYYYYK.","KYYWYYYK","KYYYYYYK",".KYYYYK.","..KKKK..","..KGGK..","...KK..."], p:{K,Y:"#ffe86b",W:"#fff",G:"#bbb"} },
  play:{ r:["..KKKK..",".KGGPGK.","KGPGGPGK","KGGPGGGK","KPGGPGPK",".KGGGPK.","..KKKK..","......KK"], p:{K,G:"#7cc7a5",P:"#3f9c76"} },
  med:{ r:["..KKKK..","..KRRK..","KKKRRKKK","KRRRRRRK","KRRRRRRK","KKKRRKKK","..KRRK..","..KKKK.."], p:{K,R:"#f08aa0"} },
  toilet:{ r:["..KK....",".KYYK...",".KYKYK..","KOOYYK..",".KYYYYKK","KYYYYYYK","KYYYYYK.",".KKKKK.."], p:{K,Y:"#ffe86b",O:"#f39a3c"} },
  bath:{ r:[".B..B...","..B..B..","KKKKKKKK","KWWWWWWK","KWWWWWWK",".KWWWWK.","..K..K.."], p:{K,B:"#7ab8e6",W:"#cfe8f7"} },
  stat:{ r:[".KK..KK.","KRRKKRRK","KRRRRRRK","KRRRRRRK",".KRRRRK.","..KRRK..","...KK..."], p:{K,R:"#f08aa0"} },
  disc:{ r:["KKKKKKK.","KWWRWWK.","KWWRWWK.","KWWWWWK.","KWWRWWK.","KKKKKKK.",".KK.....","K......."], p:{K,W:"#fff",R:"#e2445c"} },
  call:{ r:["...KK...","..KYYK..",".KYYYYK.",".KYYYYK.",".KYYYYK.","KYYYYYYK","KKKKKKKK","...KK..."], p:{K,Y:"#ffd54a"} },
};
const ALLM = ["food","light","play","med","toilet","bath","stat","disc"];   // 12/20 站長：拿掉呼叫鈴，只靠頭上的泡泡提醒
const ICP = [[27,15],[42.3,12.5],[57.7,12.5],[73,15],[27,85],[42.3,87.5],[57.7,87.5],[73,85]];
const FOODS = [
  { id:"meal", n:"飯飯", d:"肚子＋1", hun:1, hap:0, w:1, cost:0, r:["..KKKK..",".KWWWWK.","KWWWWWWK","KKKKKKKK","KRRRRRRK",".KRRRRK.","..KKKK.."], p:{K,W:"#fff",R:"#f08aa0"} },
  { id:"fish", n:"小魚乾", d:"心情＋1", hun:0, hap:1, w:2, cost:0, r:["....KK..","KK.KBBK.","KBKBBBBK","KBBBBWBK","KBKBBBBK","KK.KBBK.","....KK.."], p:{K,B:"#8fb4d6",W:"#fff"} },
  { id:"can", n:"罐罐", d:"肚子＋2・5 星", hun:2, hap:1, w:1, cost:5, r:[".KKKKKK.","KWWWWWWK","KRRRRRRK","KRWRRWRK","KRRRRRRK","KWWWWWWK",".KKKKKK."], p:{K,W:"#ddd",R:"#f08aa0"} },
  { id:"cake", n:"小蛋糕", d:"心情＋2・15 星", hun:1, hap:2, w:3, cost:15, r:["...RR...","..KWWK..",".KPPPPK.","KWWWWWWK","KPPPPPPK","KYYYYYYK","KKKKKKKK"], p:{K,R:"#e2445c",W:"#fff",P:"#ffb3c2",Y:"#f6c45f"} },
];
const CLOTHES = [
  { id:"bow", n:"粉紅蝴蝶結", cost:30, r:["KK....KK","KRRKKRRK","KRRRRRRK","KRRKKRRK","KK....KK"], p:{K,R:"#f08aa0"}, at:"ear", s:.36 },
  { id:"crown", n:"小皇冠", cost:80, r:["K..K..K","KK.K.KK","KYKYKYK","KYYYYYK","KKKKKKK"], p:{K,Y:"#f6c45f"}, at:"top", s:.55, up:.7 },
  { id:"beanie", n:"毛線帽", cost:50, r:["...KK...","..KWWK..",".KBBBBK.","KBBBBBBK","KWKWKWKK"], p:{K,W:"#fff",B:"#7ab8e6"}, at:"top", s:.72, up:.55 },
  { id:"star", n:"星星髮夾", cost:40, r:["...K...","..KYK..","KKYYYKK",".KYYYK.","KYK.KYK","K.....K"], p:{K,Y:"#ffe86b"}, at:"ear", s:.3 },
];
const EMO = {
  heart:{ r:[".RR.RR.","RRRRRRR","RRRRRRR",".RRRRR.","..RRR..","...R..."], p:{R:"#e2445c"} },
  note:{ r:["...KKKK","...K..K","...K..K",".KKK.KK","KKKK.KK",".KK...."], p:{K} },
  angry:{ r:["R.R...","RR..RR","...R.R","R.R...","RR..RR","...R.R"], p:{R:"#e2445c"} },
  sweat:{ r:["..B...",".BB...","BBBB..","BBBB..",".BB..."], p:{B:"#7ab8e6"} },
  no:{ r:["R....R",".R..R.","..RR..","..RR..",".R..R.","R....R"], p:{R:"#e2445c"} },
  food:{ r:[".KKKK.","KYYYYK","KKKKKK","KWWWWK",".KWWK."], p:{K,Y:"#f6c45f",W:"#fff"} },
  bath:{ r:[".B..B.","..B..B","KKKKKK","KWWWWK",".KWWK."], p:{K,B:"#7ab8e6",W:"#cfe8f7"} },
  sick:{ r:[".PPPP.","P....P","P.PP.P","P.P..P","P..PP.",".P...."], p:{P:"#8f74d6"} },
  excl:{ r:["RR","RR","RR","RR","..","RR"], p:{R:"#e2445c"} },
  star:{ r:["...Y...","..YYY..","YYYYYYY",".YYYYY.",".YY.YY.","Y.....Y"], p:{Y:"#f6c45f"} },
  coin:{ r:["..K..",".KYK.","KYWYK",".KYK.","..K.."], p:{K:"#7a4fb0",Y:"#ffd84a",W:"#fff"} },
  sad:{ r:["B.....","BB....","BBB...","BBB...",".B...."], p:{B:"#7ab8e6"} },
  moon:{ r:[".YYY.","YY...","Y....","YY...",".YYY."], p:{Y:"#ffd54a"} },
};
const POOP = { r:["...K....","..KBK...",".KBBBK..","KBBBBBK.","KBBBBBBK","KKKKKKKK"], p:{K,B:"#a0704c"} };
const BUB = { r:[".KK.","KWBK","KBBK",".KK."], p:{K,W:"#fff",B:"#cfe8f7"} };
const HEART = { r:[".K.K.","KRKRK","KRRRK",".KRK.","..K.."], p:{K,R:"#f08aa0"} };
const HEART0 = { r:[".K.K.","K.K.K","K...K",".K.K.","..K.."], p:{K:"#c9b4a4"} };
const SUN = { r:["..Y..Y..","Y.YYYY.Y",".YYYYYY.","YYYYYYYY","YYYYYYYY",".YYYYYY.","Y.YYYY.Y","..Y..Y.."], p:{Y:"#ffd54a"} };
const TREE = { r:["..GGG...",".GGGGG..","GGGGGGG.","GGGGGGG.",".GGGGG..","...B....","...B....","..BBB..."], p:{G:"#6fbf8a",B:"#a0704c"} };
const FLOWER = { r:[".P.","PYP",".P.",".G."], p:{P:"#f08aa0",Y:"#ffe86b",G:"#6fbf8a"} };
// 12/22 配對廣場的場景（愛心噴水池、路燈、三角旗、施工三角錐）
const FOUNT = { r:["......WW......",".....WBBW.....","......BB......","..W..KBBK..W..",".WB.KKKKKK.BW.","....KSSSSK....","KKKKKSHSSKKKKK","KBBBBBBBBBBBBK","KBWBBBBBBBWBBK","KSSSSSSSSSSSSK",".KSHSSSSSSSSK.","..KKKKKKKKKK.."], p:{K, W:"#fff", B:"#8fd0f5", S:"#efe4ef", H:"#fff"} };
const LAMP = d => ({ r:[".KKK.","KYYYK","KYWYK","KYYYK",".KKK.","..K..","..K..","..K..","..K..","..K..","..K..",".KKK.","KKKKK"], p:{K, Y: d ? "#fff3c4" : "#ffe86b", W: d ? "#fff" : "#fffbe0"} });
const CONE = { r:["...K...","..KOK..","..KWK..",".KOOOK.",".KWWWK.","KOOOOOK","KKKKKKK"], p:{K, O:"#f39a3c", W:"#fff"} };
const DROP = { r:[".B.","BWB",".B."], p:{B:"#8fd0f5", W:"#fff"} };
const BUNT = (() => { const c = "PYB", a = [], b = []; for(let i = 0; i < 9; i++){ const k = c[i % 3]; a.push(k + k + k + "."); b.push("." + k + ".."); } return { r:[a.join(""), b.join("")], p:{P:"#f598b2", Y:"#ffd54a", B:"#8fc8f0"} }; })();
const CNAME_PET = { orange:"橘色", white:"白色", calico:"三花", black:"黑色", gray:"灰色" };
const MATCH_OPEN = true;   // 12/22 配對上線（42 個真實品種＋混血；整頁配對廣場 plazaPage）
const DEXI = { r:["KKKKKKK","KYYYYYK","KYKKKYK","KYYYYYK","KYKKYYK","KYYYYYK","KKKKKKK"], p:{K:"#5a3b2e", Y:"#ffe86b"} };
const VILI = { r:["...KK...","..KRRK..",".KRRRRK.","KRRRRRRK",".KWWWWK.",".KWKKWK.",".KWKYWK.",".KKKKKK."], p:{K:"#5a3b2e", R:"#e5484d", W:"#fff3e6", Y:"#ffe86b"} };   // 12/24 貓咪村按鈕
const HEARTI = { r:[".KK.KK.","KPPKPPK","KPPPPPK",".KPPPK.","..KPK..","...K..."], p:{K:"#5a3b2e", P:"#f08aa0"} };
const ZZ = { r:["KKKK","..K.",".K..","KKKK"], p:{K:"#fff"} };
const COIN = { r:["..K..",".KYK.","KYWYK",".KYK.","K.K.K"].map((r,i)=>i===4?"..K..":r), p:{K:"#7a4fb0",Y:"#ffd84a",W:"#fff"} };   // 星星幣（電子寵物專用，跟小窩的貓幣分開）
const STINK = { r:[".G..G","G..G.",".G..G","G..G."], p:{G:"#8fbf5a"} };
const SPK1 = { r:["...K....","..KK..K.","KKBK.K..","KBBK.K.K","KBBK.K.K","KKBK.K..","..KK..K.","...K...."], p:{K, B:"#8fb4d6"} };
const SPK0 = { r:["...K....","..KK....","KKBK.R.R","KBBK..R.","KBBK..R.","KKBK.R.R","..KK....","...K...."], p:{K, B:"#8fb4d6", R:"#e2445c"} };
const NOTE = { r:["KKKKKKK","KWWWWWK","KWKKKWK","KWWWWWK","KWKKWWK","KWWWWWK","KKKKKKK"], p:{K,W:"#fff"} };
const BOOK = { r:["KKKKKKKKKK","KPPPPKWWWK","KPYPPKWKWK","KPPPPKWWWK","KPPPPKWKWK","KPPPPKWWWK","KKKKKKKKKK"], p:{K, P:"#f598b2", Y:"#ffe86b", W:"#fff"} };
const EGGC = { orange:["#ffd9b0","#f39a3c"], white:["#ffffff","#d9d3cc"], calico:["#fff3e6","#f39a3c"], black:["#e9e6f2","#3b3346"], gray:["#eef0f4","#8a8f9a"] };
function eggArt(c){ const [a, b] = EGGC[c] || EGGC.orange;
  return bm(["....KKKK....","..KKAAAAKK..",".KAAAAAAAAK.",".KAABBAAAAK.","KAAABBAAAAAK","KAAAAAAABBAK","KABBAAAABBAK","KABBAAAAAAAK","KAAAAABBAAAK",".KAAAABBAAK.",".KKAAAAAAKK.","...KKKKKK..."], {K, A:a, B:b}); }

const THEMES = (() => {
  const ROSE = "conic-gradient(from 200deg,#ffe6e0,#c98a7e,#fff1ec,#a8665c,#f3cfc6,#d49a8e,#ffe6e0)", GOLD = "conic-gradient(from 200deg,#f8ecc8,#b8935a,#fff6dc,#9c7740,#f1ddb0,#c9a86a,#f8ecc8)", SILV = "conic-gradient(from 200deg,#ffffff,#9aa3b5,#f4f6fb,#7d8597,#e3e7ef,#b8bfcc,#ffffff)", HOLO = "conic-gradient(from 0deg,#c7f0ff,#f6c7ff,#fff3c4,#c4ffe4,#c7d4ff,#c7f0ff)", MINT = "conic-gradient(from 0deg,#e0fff4,#8fe0c4,#ffffff,#6ac4a6,#e0fff4)", RAIN = "conic-gradient(#ff9a9a,#ffd59a,#fff59a,#9affb0,#9ad6ff,#c49aff,#ff9a9a)";
  return [
    { n:"玫瑰粉", sw:"#e6a7a0", v:{ rim:ROSE, nA:"#2f8fd099", nB:"#b65ad699", sky1:"#061a33", sky2:"#020a18", b1:"#f59ac0", b2:"#e07aa8", b3:"#b04a7a", pl:"#ffb3d6", pl2:"#b0508a" } },
    { n:"香檳金", sw:"#d9bd86", v:{ rim:GOLD, nA:"#2f6fd099", nB:"#c9a86a88", sky1:"#0d1433", sky2:"#05081a", b1:"#f1ddb0", b2:"#d2b47a", b3:"#8c6a33", pl:"#ffe3a0", pl2:"#b0802a" } },
    { n:"銀河藍", sw:"#b8c4d6", v:{ rim:SILV, nA:"#2f8fd099", nB:"#4ad0e099", sky1:"#061a33", sky2:"#020a18", b1:"#9fd8ff", b2:"#6ab4e6", b3:"#2a6ab0", pl:"#9fe0ff", pl2:"#2a6ab0" } },
    { n:"夢幻紫", sw:"#d7c4f6", v:{ rim:HOLO, nA:"#6a5ad699", nB:"#c27adf99", sky1:"#1b1840", sky2:"#0e0c24", b1:"#d6c8ff", b2:"#a99be6", b3:"#6b5cb3", pl:"#e0c8ff", pl2:"#7a4fb0" } },
    { n:"薄荷綠", sw:"#9fe0c8", v:{ rim:MINT, nA:"#2fbf9a99", nB:"#5a8ad699", sky1:"#0d2c3d", sky2:"#061520", b1:"#a6ecd4", b2:"#6ccaa8", b3:"#3d9c7a", pl:"#b5ffe0", pl2:"#3d9c7a" } },
    { n:"彩虹鐳射", sw:"conic-gradient(#ff9a9a,#fff59a,#9affb0,#9ad6ff,#c49aff,#ff9a9a)", v:{ rim:RAIN, nA:"#ff9a9a77", nB:"#9ad6ff88", sky1:"#1b1840", sky2:"#0e0c24", b1:"#ffe0f0", b2:"#e6b8d6", b3:"#b07aa0", pl:"#fff59a", pl2:"#c09a30" } },
  ];
})();
const DECO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 130" preserveAspectRatio="none"><g stroke="#cfe6ff" stroke-width=".4" fill="none" opacity=".9"><path d="M8 96 L11 90 L14 95 L18 95 L21 90 L24 96 L22 103 L10 103 Z"/><path d="M78 92 L84 96 L90 93 L94 99"/></g><g fill="#fff"><circle cx="8" cy="96" r=".9"/><circle cx="11" cy="90" r=".9"/><circle cx="14" cy="95" r=".7"/><circle cx="18" cy="95" r=".7"/><circle cx="21" cy="90" r=".9"/><circle cx="24" cy="96" r=".9"/><circle cx="22" cy="103" r=".8"/><circle cx="10" cy="103" r=".8"/><circle cx="78" cy="92" r=".8"/><circle cx="84" cy="96" r=".8"/><circle cx="90" cy="93" r=".8"/><circle cx="94" cy="99" r=".8"/></g><defs><linearGradient id="mpcg" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient></defs><path d="M58 4 L84 14" stroke="url(#mpcg)" stroke-width="1.6" stroke-linecap="round"/><path d="M8 104 L22 110" stroke="url(#mpcg)" stroke-width="1" stroke-linecap="round"/>${[[12,20,3],[88,40,2.4],[8,70,2],[90,86,3],[30,122,2],[72,118,2.4]].map(([x,y,r]) => `<path d="M${x} ${y-r}Q${x} ${y} ${x+r} ${y}Q${x} ${y} ${x} ${y+r}Q${x} ${y} ${x-r} ${y}Q${x} ${y} ${x} ${y-r}Z" fill="#fff"/>`).join("")}</svg>`;

// ---------- 電子寵物專用的貓（4 個品種，畫在 games/mpet_art.js，跟網站的貓不一樣）----------
// geo：每個品種的頭在哪裡（32 格座標），給衣服、飾品、泡泡用
function geo(kind, st){ let s;
  if(kind === "chibi"){ s = [.6,.72,.86,1][st] || 1; const hr = 9.6*s, hrx = hr*1.18, hy = 30.5 - 6.2*s - hr*.78; return { x:16, top: hy - hr*.9, ex: 16 + hrx*.62, ey: hy - hr*.78, w: hrx*2 }; }
  if(kind === "loaf"){ s = [.6,.75,.88,1][st] || 1; const w = 13*s, h = 7.5*s, hx = 16 - w*.45, hy = 27 - h*1.25, hr = 6.4*s; return { x: hx, top: hy - hr*.96, ex: hx + hr*.62, ey: hy - hr*.95, w: hr*2.36 }; }
  if(kind === "star"){ s = [.6,.72,.86,1][st] || 1; const hr = 8.6*s, hrx = hr*1.15, bh = 5.4*s, by = 30.5 - bh, hy = by - bh*.55 - hr*.55; return { x:16, top: hy - hr*.9, ex: 16 + hrx*.6, ey: hy - hr*.95, w: hrx*2 }; }
  s = [.6,.72,.86,1][st] || 1; const rx = 12*s, ry = 10.5*s, cy = 30 - ry - 1.5*s, cx = st >= 2 ? 15.5 : 16; return { x: cx, top: cy - ry, ex: cx + rx*.6, ey: cy - ry*.9, w: rx*2 }; }
const KINDS = {
  mochi:["糰子貓", (st, c, f, t, lk) => window.Mochi2(st, c, f, 3, { tail:t, look:lk })],
  chibi:["大眼Q貓", (st, c, f, t, lk) => window.Chibi2(st, c, f, 2, { tail:t, look:lk })],
  loaf:["吐司貓", (st, c, f, t) => window.LoafO(st, c, f, { tail:t })],   // 側身，臉本來就朝走的方向
  star:["星星貓", (st, c, f, t, lk) => window.Star2(st, c, f, 2, { fs:"bean", tail:t, look:lk })],
};
const KIND_IDS = Object.keys(KINDS);
// 12/22 真實品種＋混血（畫法在 mpet_art.js 的 window.MB）：代號像 british~2、loaf+siamese@4b
const isBase = k => !!KINDS[k];
const kindParse = k => { try{ const S = window.MB.splitCol(k), q = window.MB.parseKind(S.k); return { S, q }; }catch(e){ return null; } };
const kindOk = k => { if(typeof k !== "string" || !k || k.length > 40 || !/^[a-z0-9+~@]+$/.test(k)) return false; if(isBase(k)) return true;
  const r = kindParse(k); if(!r || !window.MB) return false; const { S, q } = r; if(!q.coat || !window.MB.real.some(x => x.id === q.coat)) return false; if(!q.mix && S.k !== q.coat) return false;
  return S.c < Math.max(1, window.MB.colors(q.coat).length); };
const kindName = k => isBase(k) ? KINDS[k][0] : kindOk(k) ? window.MB.kindName(k) : KINDS.mochi[0];
const kindBlood = k => !isBase(k) && kindOk(k) ? window.MB.kindBlood(window.MB.splitCol(k).k) : "";
const isReal = k => !isBase(k) && kindOk(k);
// 12/22 品種圖鑑：孵過的品種記在 S.dex（基礎 mochi、真實 british、混血 loaf+fold；不分顏色）
const dexKey = k => { if(!kindOk(k)) return null; if(isBase(k)) return k; const r = kindParse(k); if(!r) return null; return r.q.mix ? r.q.shape + "+" + r.q.coat : r.q.coat; };
const GEO_C = {};
function geoK(kind, st){ if(isBase(kind) || !kindOk(kind)) return geo(isBase(kind) ? kind : "mochi", st);
  const { q } = kindParse(kind); if(q.mix) return geo(q.shape, st);
  const key = kind + ":" + Math.min(3, st); return GEO_C[key] || (GEO_C[key] = window.MB.realGeo(kind, st)); }
// 回喵星的小天使：閉眼的貓＋白色小翅膀＋金色光環（一張 SVG）
const WING = [".....KK.","...KKWWK",".KKWWWWK","KWWWWWWK",".KWWWWWK","..KKWWK.","....KK.."];
function angelSvg(kind, color){ const gm = geoK(kind, 3), pix = (rows, ox, oy, pal, flip) => rows.map((r, y) => [...r].map((ch, x) => pal[ch] ? `<rect x="${ox + (flip ? r.length - 1 - x : x)}" y="${oy + y}" width="1.02" height="1.02" fill="${pal[ch]}"/>` : "").join("")).join("");
  const pal = { K:"#5a3b2e", W:"#ffffff" }, hx = Math.round(gm.x) - 5, hy = Math.max(-5, Math.round(gm.top) - 5);
  const halo = pix(["..YYYYYY..",".Y......Y.","..YYYYYY.."], hx, hy, { Y:"#ffd54a" });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-5 -6 42 42" shape-rendering="crispEdges">${pix(WING, -3, 13, pal)}${pix(WING, 27, 13, pal, 1)}<image href="${url(petSvg(kind, color, 3, "sleep", 0))}" x="0" y="0" width="32" height="32" opacity=".85"/>${halo}</svg>`; }
// 12/21 老貓：戴一頂毛線帽（照頭的寬度畫，蓋在頭頂，耳朵從兩邊露出來）
function capRows(w){ w = Math.max(9, w | 1); const r = [], c = (n, f) => { const k = Math.max(1, n | 1), pad = (w + 2 - k) / 2; return ".".repeat(pad) + f(k) + ".".repeat(pad); };
  r.push(c(3, k => "PPP")); r.push(c(3, k => "PPP"));
  for(const n of [w - 6, w - 4, w - 2, w, w]) r.push(c(n, k => [...Array(k)].map((_, i) => i % 3 === 1 ? "S" : "R").join("")));
  r.push(c(w + 2, k => "W".repeat(k))); r.push(c(w + 2, k => "W".repeat(k))); return r; }
function oldSvg(kind, svg){ const gm = geoK(kind, 3), CAP = capRows(Math.round(gm.w * .56)), cw = CAP[0].length, ox = Math.round(gm.x - cw / 2), oy = Math.round(gm.top) - CAP.length + 4, pal = { P:"#ffffff", R:"#8f74c2", S:"#a98fd8", W:"#efe6ff" };
  const on = (y, x) => !!pal[(CAP[y] || "")[x]], px = (x, y, f) => `<rect x="${ox + x}" y="${oy + y}" width="1.02" height="1.02" fill="${f}"/>`;
  let edge = "", cap = "";
  CAP.forEach((r, y) => [...r].forEach((ch, x) => { if(!pal[ch]) return; cap += px(x, y, ch === "W" && y === CAP.length - 1 ? "#d9ccf2" : pal[ch]);
    [[y-1,x],[y+1,x],[y,x-1],[y,x+1]].forEach(([a, b]) => { if(!on(a, b)) edge += px(b, a, "#5a3b2e"); }); }));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" shape-rendering="crispEdges"><image href="${url(svg)}" x="0" y="0" width="32" height="32"/>${edge}${cap}</svg>`; }
const petSvg = (kind, color, st, face, tail, look) => { const s1 = Math.min(3, Math.max(1, st));
  let s; if(isBase(kind) || !kindOk(kind)) s = (KINDS[kind] || KINDS.mochi)[1](s1, color, face || "normal", tail || 0, look || 0);
  else { try{ s = window.MB.drawKind(kind, s1, face || "normal", { tail: tail || 0, look: look || 0 }); }catch(e){ s = KINDS.mochi[1](s1, color, face || "normal", tail || 0, look || 0); } }
  return st >= 4 ? oldSvg(kind, s) : s; };

// ---------- 規則 ----------
const MIN = 60e3, HR = 36e5, DAY = 864e5, STEP = 10 * MIN;
const PET_COLORS = ["orange","white","calico","black","gray"];
const STAGES = ["蛋","小小貓","小貓","大貓","老貓"];
const BREED_GAP = 3 * DAY;
const OLD_AT = 21 * DAY;   // 12/21 站長：21 天變老貓（不能配對），大約 30 天老死
const stageOf = (p, now) => { const a = now - p.born; return a < 5 * MIN ? 0 : a < DAY ? 1 : a < 3 * DAY ? 2 : a < OLD_AT ? 3 : 4; };
const lifeOf = p => (30 + clamp(+p.lb || 0, -6, 5)) * DAY;   // 照顧得好最多多活 5 天，常生病、常餓最多少活 6 天
const careTxt = p => (+p.lb || 0) >= 2 ? "很好" : (+p.lb || 0) <= -2 ? "要加油" : "普通";
const twHour = t => new Date(t + 8 * HR).getUTCHours();
const napping = (p, t) => !!(p && p.napUntil && t < p.napUntil);   // 12/21 睡午覺
const WAKE = 30 * 60e3;   // 12/21 晚上叫醒陪玩：30 分鐘沒動作會自己睡著
const nightUp = (p, t) => !!(p && p.wk && t < p.wk && isNight(t));
const asleep = (p, t) => !!p && ((isNight(t) && !nightUp(p, t)) || napping(p, t));
const sleepTxt = p => p.sl >= 2 ? "很睏（睡不飽）" : p.sl ? "有點睏" : "睡飽了";
const isNight = t => { const h = twHour(t); return h >= 22 || h < 8; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function newPet(color, gen, par, kind){ const now = Date.now();
  return { k: kindOk(kind) ? kind : KIND_IDS[Math.floor(Math.random() * KIND_IDS.length)], id: now.toString(36) + Math.random().toString(36).slice(2, 6), n:"", c: PET_COLORS.includes(color) ? color : PET_COLORS[Math.floor(Math.random() * 5)], g: gen || 1, par: par || null,
    born: now, lt: now, hun: 3, hap: 3, cln: 4, dis: 0, w: 5, sick: 0, poop: 0, bad: 0, away: 0, awayAt: 0, dead: 0, deadAt: 0, lo: 0, wear: "", place: "room",
    ch: 0, cp: 0, cc: 0, cpo: 0, lb: 0, dy: 0, dg: 0, db: 0, old: 0, nh: 0, np: 0, nc: 0, ns: 0, nhp: 0, lon: 0, fcd: 0, walkAt: 0, lastBreed: 0, badAt: 0 }; }
function norm(S){
  if(!S || typeof S !== "object") S = {};
  S.man = S.man ? 1 : 0; S.mute = S.mute ? 1 : 0; S.v = 1; S.th = clamp(+S.th || 0, 0, THEMES.length - 1); if(!S.got100){ S.got100 = 1; S.coins = (+S.coins || 0) + 100; } S.coins = clamp(Math.floor(+S.coins || 0), 0, 99999);
  if(!S.items || typeof S.items !== "object") S.items = {};
  S.dex = Array.isArray(S.dex) ? [...new Set(S.dex.filter(x => typeof x === "string" && /^[a-z]{2,12}(\+[a-z]{2,12})?$/.test(x)))].slice(0, 400) : [];
  if(!Array.isArray(S.album)) S.album = []; S.album = S.album.filter(a => a && typeof a === "object").slice(-20).map(a => ({ n: String(a.n || "").slice(0, 8), k: kindOk(a.k) ? a.k : "mochi", c: PET_COLORS.includes(a.c) ? a.c : "orange", g: clamp(+a.g || 1, 1, 999), why: String(a.why || "").slice(0, 20), dead: a.dead ? 1 : 0, old: a.old ? 1 : 0, d: clamp(Math.floor(+a.d || 0), 0, 99), at: +a.at || 0 }));
  if(S.egg && (typeof S.egg !== "object" || !PET_COLORS.includes(S.egg.c))) S.egg = null;
  if(S.egg) S.egg = { k: kindOk(S.egg.k) ? S.egg.k : "mochi", c: S.egg.c, g: clamp(+S.egg.g || 2, 1, 999), par: Array.isArray(S.egg.par) ? S.egg.par.slice(0, 2).map(x => String(x || "").slice(0, 8)) : null };
  const P = S.pet;
  if(P && typeof P === "object"){ const d = newPet(P.c, P.g, null);
    for(const k in d) if(typeof d[k] === "number") P[k] = isFinite(+P[k]) ? +P[k] : d[k];
    P.k = kindOk(P.k) ? P.k : "mochi"; P.n = String(P.n || "").slice(0, 8); P.c = PET_COLORS.includes(P.c) ? P.c : "orange"; P.id = String(P.id || d.id).slice(0, 20);
    P.wear = CLOTHES.some(c => c.id === P.wear) ? P.wear : ""; P.place = P.place === "park" ? "park" : "room";
    P.par = Array.isArray(P.par) ? P.par.slice(0, 2).map(x => String(x || "").slice(0, 8)) : null;
    ["hun","hap","cln","dis"].forEach(k => P[k] = clamp(Math.round(P[k]), 0, 4)); P.poop = clamp(Math.round(P.poop), 0, 4);
    if(P.lt > Date.now()) P.lt = Date.now();
  } else S.pet = null;
  // 12/22 站長：大貓帶小貓一起生活（最多兩隻）。小貓 S.kid 只記長相和年紀，肚子、心情、生病都跟大貓一起
  const Kd = S.kid;
  if(Kd && typeof Kd === "object" && S.pet && kindOk(Kd.k) && isFinite(+Kd.born)){
    S.kid = { k: Kd.k, c: PET_COLORS.includes(Kd.c) ? Kd.c : "orange", n: String(Kd.n || "").replace(/[<>&"]/g, "").slice(0, 8), g: clamp(+Kd.g || 2, 1, 999),
      par: Array.isArray(Kd.par) ? Kd.par.slice(0, 2).map(x => String(x || "").slice(0, 8)) : null, born: Math.min(+Kd.born, Date.now()), id: String(Kd.id || "").slice(0, 20), ask: +Kd.ask || 0 };
  } else S.kid = null;
  return S;
}
// 從上次的時間算到現在（一步 10 分鐘，最多算 7 天）
function sim(P, now){
  if(!P) return false; let ch = false;
  if(now - P.lt > 7 * DAY) P.lt = now - 7 * DAY;
  while(P.lt + STEP <= now){ const t = P.lt + STEP; P.lt = t; ch = true;
    if(P.dead || P.away || stageOf(P, t) === 0) continue;
    if(t - P.born >= lifeOf(P)){ P.dead = 1; P.old = 1; P.deadAt = t; P.sick = 0; P.bad = 0; P.lo = 0; P.place = "room"; P.napUntil = 0; break; }   // 12/21 老死（安詳回喵星）
    const dI = Math.floor((t - P.born) / DAY); if(dI !== P.dy){ if(P.db >= 12) P.lb = Math.max(-6, P.lb - 1); else if(P.dg >= 60) P.lb = Math.min(5, P.lb + .5); P.dy = dI; P.dg = 0; P.db = 0; }   // 每過一天看前一天照顧得好不好
    if(isNight(t) && P.wk){ if(t < P.wk){ P.wn = 1; P.tir = Math.min(600, (P.tir || 0) + 10); continue; } P.wk = 0; P.lo = 1; P.lon = 0; }   // 晚上被叫醒：不會餓不會髒，但算少睡；玩累了自己睡著（燈幫牠關）
    if(isNight(t)){ P.wn = 1; if(!P.lo){ P.lon += 10; P.tir = Math.min(600, (P.tir || 0) + 10); if(P.lon >= 60){ P.lon = 0; P.hap = Math.max(0, P.hap - 1); } } continue; }   // 12/21 沒關燈睡不好（tir＝晚上少睡的分鐘）
    if(P.wn){ P.wn = 0; const tr = P.tir || 0; P.sl = tr >= 120 ? 2 : tr >= 40 ? 1 : 0; P.tir = 0; P.napUntil = 0; P.wk = 0; }   // 早上：照昨晚睡得好不好決定今天睏不睏
    if(P.napUntil && t >= P.napUntil){ P.napUntil = 0; P.sl = Math.max(0, (P.sl || 0) - 1); P.lo = 0; }   // 午覺睡飽一點（睡完自己開燈）
    if(P.lo && !napping(P, t)){ P.lo = 0; P.lon = 0; }   // 早上自動開燈（白天關燈＝睡午覺，睡完才開）
    if((P.ch += 10) >= 90){ P.ch = 0; P.hun = Math.max(0, P.hun - 1); }
    if((P.cp += 10) >= (P.sl >= 2 ? 60 : P.sl ? 90 : 120)){ P.cp = 0; P.hap = Math.max(0, P.hap - 1); }   // 睏的時候心情掉比較快
    if((P.cc += 10) >= 240){ P.cc = 0; P.cln = Math.max(0, P.cln - 1); }
    if((P.cpo += 10) >= 180){ P.cpo = 0; P.poop = Math.min(4, P.poop + 1); }
    if(P.sick || P.hun === 0 || P.hap === 0) P.db++; else if(P.hun >= 2 && P.hap >= 2 && P.cln >= 2 && P.poop < 2) P.dg++;
    P.nh = P.hun === 0 ? P.nh + 10 : 0; P.np = P.poop >= 3 ? P.np + 10 : 0; P.nc = P.cln === 0 ? P.nc + 10 : 0; P.nhp = P.hap === 0 ? P.nhp + 10 : 0;
    if(!P.sick && (P.nh >= 360 || P.np >= 120 || P.nc >= 360)){ P.sick = 1; P.ns = 0; }
    P.ns = P.sick ? P.ns + 10 : 0;
    if(P.ns >= 720){ P.dead = 1; P.deadAt = t; P.sick = 0; P.bad = 0; P.lo = 0; P.place = "room"; break; }   // 12/20 站長：生病 12 小時沒打針會死掉（回喵星）
    if(P.nhp >= 720){ P.away = 1; P.awayAt = t; P.bad = 0; P.place = "room"; }
  }
  if(P.napUntil && now >= P.napUntil){ P.napUntil = 0; P.sl = Math.max(0, (P.sl || 0) - 1); P.lo = 0; ch = true; }   // 午覺睡完（不用等下一個 10 分鐘）
  return ch;
}
const needy = P => !!P && !P.away && !P.dead && (P.hun <= 1 || P.hap <= 1 || P.cln <= 1 || P.poop >= 2 || P.sick || P.bad);

// 下面選單中間「寵物機」按鈕的小圖：{img, rim}
window.MpetNavArt = function(){ let S = null; try{ S = JSON.parse(localStorage.getItem("mw_mpet") || "null"); }catch(e){}
  const th = THEMES[(S && +S.th) || 0] || THEMES[0], P = S && S.pet, now = Date.now();
  let img;
  if(P && P.c && !P.away && !P.dead){ const st = stageOf(P, now); img = st ? petSvg(kindOk(P.k) ? P.k : "mochi", P.c, st, asleep(P, now) ? "sleep" : "happy") : eggArt(P.c); }
  else img = eggArt(P && P.c || "orange");
  return { img: `<img src="${url(img)}" alt="">`, rim: th.v.rim, sky: `linear-gradient(170deg,${th.v.sky1},${th.v.sky2})` }; };
// 大廳卡片圖
window.MpetArt = function(){ const t = THEMES[0].v;
  return `<div style="position:absolute;left:22%;top:4%;width:56%;aspect-ratio:360/480;border-radius:50% 50% 50% 50%/62% 62% 40% 40%;background:${t.rim};padding:3%;box-shadow:0 6px 10px rgba(0,0,0,.25)"><div style="width:100%;height:100%;border-radius:inherit;background:radial-gradient(ellipse 50% 35% at 80% 75%,${t.nB},transparent 70%),linear-gradient(170deg,${t.sky1},${t.sky2});position:relative;overflow:hidden"><div style="position:absolute;inset:0;background-image:radial-gradient(#fff .8px,transparent 1.2px);background-size:9px 11px;opacity:.8"></div><div style="position:absolute;left:12%;right:12%;top:15%;height:58%;border-radius:50% 50% 50% 50%/62% 62% 40% 40%;background:${t.rim};padding:4%"><div style="width:100%;height:100%;border-radius:inherit;background:#ffe9ef;display:flex;align-items:flex-end;justify-content:center;overflow:hidden"><img src="${url(petSvg("star","orange",3,"happy"))}" style="width:78%;image-rendering:pixelated;margin-bottom:2%"></div></div>${[22,44,66].map((x, i) => `<i style="position:absolute;left:${x - 4}%;top:${i === 1 ? 82 : 79}%;width:16%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 38% 30%,#fff,${t.b1} 45%,${t.b2})"></i>`).join("")}</div></div>`; };

App.registerGame({
  id: "mpet",
  hidden: true,   // 不放在遊戲列表：在下面選單中間的「寵物機」（route pet）
  solo: true,
  added: "2026-12-21",
  name: "喵喵電子寵物",
  desc: "蛋形寵物機養一隻自己的小貓，餵飯、洗澡、玩遊戲，陪牠長大",
  icon: () => bm(["...KK...","..KRRK..",".KRRRRK.","KRWWWWRK","KRWYWYRK","KRWWWWRK",".KRRRRK.","..KKKK.."], {K, R:"#f598b2", W:"#fff3d9", Y:K}),
  mount(el, ctx){
    const { esc } = ctx, SFX = ctx.SFX || window.SFX || {};
    // ---------- 音效（8-bit 合成，12/20）：網站音效關掉、或寵物機「聲音」關掉時不出聲 ----------
    let ownAC = null;
    const AC = () => { try{ if(S.mute || (SFX && SFX.on === false)) return null; let c = SFX && SFX.audioCtx ? SFX.audioCtx() : null;
      if(!c){ ownAC = ownAC || new (window.AudioContext || window.webkitAudioContext)(); c = ownAC; } if(c.state === "suspended") c.resume(); return c; }catch(e){ return null; } };
    const N = n => 440 * Math.pow(2, (n - 69) / 12);   // MIDI 音高 → 頻率
    function tn(c, f, t, d, o){ o = o || {}; const os = c.createOscillator(), g = c.createGain(); os.type = o.w || "square"; os.frequency.setValueAtTime(f, t);
      if(o.to) os.frequency.exponentialRampToValueAtTime(o.to, t + d); if(o.vib){ const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.vib; lg.gain.value = f * .03; l.connect(lg); lg.connect(os.frequency); l.start(t); l.stop(t + d + .05); }
      const v = (o.v || .1); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .008); g.gain.setValueAtTime(v, t + Math.max(.01, d - .04)); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      os.connect(g); g.connect(c.destination); os.start(t); os.stop(t + d + .03); }
    function nz(c, t, d, o){ o = o || {}; const len = Math.ceil(c.sampleRate * d), b = c.createBuffer(1, len, c.sampleRate), a = b.getChannelData(0); for(let i = 0; i < len; i++) a[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource(); src.buffer = b; const fl = c.createBiquadFilter(); fl.type = o.type || "lowpass"; fl.frequency.setValueAtTime(o.f || 2000, t); if(o.f2) fl.frequency.exponentialRampToValueAtTime(o.f2, t + d); fl.Q.value = o.q || 1;
      const g = c.createGain(), v = o.v || .12; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      src.connect(fl); fl.connect(g); g.connect(c.destination); src.start(t); src.stop(t + d + .02); }
    const mel = (c, t, notes, step, o) => notes.forEach((n, i) => { if(n) tn(c, N(n), t + i * step, step * .95, o); });
    const SND = {
      a(){ const c = AC(); if(c) tn(c, 2400, c.currentTime, .025, { v:.06 }); },
      b(){ const c = AC(); if(c) tn(c, 1900, c.currentTime, .035, { v:.07 }); },
      c(){ const c = AC(); if(c) tn(c, 1300, c.currentTime, .035, { v:.07 }); },
      no(){ const c = AC(); if(!c) return; const t = c.currentTime; tn(c, 330, t, .09, { v:.09 }); tn(c, 247, t + .11, .14, { v:.09 }); },
      eat(big){ const c = AC(); if(!c) return; const t = c.currentTime; for(let i = 0; i < 4; i++){ nz(c, t + i * .17, .07, { type:"bandpass", f:1800 + (i % 2) * 700, q:1.5, v:.18 }); tn(c, 180 + (i % 2) * 40, t + i * .17, .05, { w:"triangle", v:.07 }); }
        mel(c, t + .75, big ? [76, 79, 84, 88] : [79, 84], .08, { v:.06 }); },
      light(on){ const c = AC(); if(!c) return; const t = c.currentTime; tn(c, on ? 660 : 1320, t, .12, { to: on ? 1320 : 660, v:.07 }); },
      happy(){ const c = AC(); if(c) mel(c, c.currentTime, [72, 76, 79, 84], .07, { v:.07 }); },
      win(){ const c = AC(); if(c) mel(c, c.currentTime, [72, 76, 79, 84, 0, 79, 84], .08, { v:.07 }); },
      lose(){ const c = AC(); if(c) mel(c, c.currentTime, [67, 63, 60], .14, { v:.07, w:"triangle" }); },
      hit(){ const c = AC(); if(c) mel(c, c.currentTime, [84, 91], .05, { v:.06 }); },
      miss(){ const c = AC(); if(c) tn(c, 300, c.currentTime, .12, { to:200, v:.07 }); },
      flush(){ const c = AC(); if(!c) return; const t = c.currentTime; nz(c, t, .35, { type:"bandpass", f:900, f2:2500, q:.8, v:.18 }); nz(c, t + .25, 1.0, { type:"lowpass", f:1800, f2:200, v:.2 });
        for(let i = 0; i < 6; i++) tn(c, 300 + Math.random() * 200, t + .4 + i * .12, .08, { w:"sine", to:120, v:.08 }); },
      bath(){ const c = AC(); if(!c) return; const t = c.currentTime; for(let i = 0; i < 12; i++){ const f = 500 + Math.random() * 900; tn(c, f, t + i * .11 + Math.random() * .04, .07, { w:"sine", to:f * 1.8, v:.09 }); } },
      med(){ const c = AC(); if(!c) return; const t = c.currentTime; tn(c, 1800, t, .25, { to:900, w:"triangle", v:.07 }); mel(c, t + .45, [72, 79, 84], .09, { v:.06 }); },
      sick(){ const c = AC(); if(!c) return; const t = c.currentTime; mel(c, t, [64, 63, 59, 58], .16, { v:.07, w:"triangle", vib:7 }); },
      poop(){ const c = AC(); if(!c) return; const t = c.currentTime; tn(c, 320, t, .14, { w:"sine", to:110, v:.14 }); nz(c, t, .06, { f:500, v:.06 }); },
      mischief(){ const c = AC(); if(!c) return; const t = c.currentTime; tn(c, 700, t, .14, { to:1300, v:.07 }); tn(c, 1300, t + .15, .16, { to:800, v:.07 }); tn(c, 700, t + .34, .14, { to:1300, v:.07 }); },
      scold(){ const c = AC(); if(!c) return; const t = c.currentTime; tn(c, 160, t, .22, { v:.08 }); tn(c, 140, t + .25, .25, { v:.08 }); },
      need(){ const c = AC(); if(!c) return; const t = c.currentTime; tn(c, 1760, t, .05, { v:.05 }); tn(c, 1760, t + .1, .05, { v:.05 }); },
      coin(){ const c = AC(); if(!c) return; const t = c.currentTime; tn(c, N(83), t, .07, { v:.06 }); tn(c, N(88), t + .07, .22, { v:.06 }); },
      buy(){ SND.coin(); setTimeout(() => SND.sparkle(), 260); },
      sparkle(){ const c = AC(); if(c) mel(c, c.currentTime, [88, 91, 96, 100], .05, { v:.04, w:"triangle" }); },
      dress(){ SND.sparkle(); },
      walk(){ const c = AC(); if(!c) return; const t = c.currentTime; for(let i = 0; i < 4; i++) nz(c, t + i * .14, .05, { f:700, v:.1 }); mel(c, t + .6, [79, 84], .08, { v:.05 }); },
      crack(){ const c = AC(); if(!c) return; const t = c.currentTime; nz(c, t, .08, { type:"highpass", f:2500, v:.15 }); nz(c, t + .2, .1, { type:"highpass", f:2000, v:.17 }); },
      hatch(){ SND.crack(); const c = AC(); if(c) mel(c, c.currentTime + .4, [67, 72, 76, 79, 0, 76, 79, 84], .09, { v:.07 }); },
      grow(){ const c = AC(); if(!c) return; const t = c.currentTime; mel(c, t, [60, 64, 67, 72, 76, 79, 84], .06, { v:.06 }); [72, 76, 79].forEach(n => tn(c, N(n), t + .45, .5, { v:.035, w:"triangle" })); },
      away(){ const c = AC(); if(c) mel(c, c.currentTime, [72, 71, 67, 64, 0, 60], .17, { v:.06, w:"triangle" }); },
      found(){ const c = AC(); if(c) mel(c, c.currentTime, [67, 72, 76, 79, 84, 0, 84, 88], .08, { v:.07 }); },
      dead(){ const c = AC(); if(!c) return; const t = c.currentTime; mel(c, t, [76, 74, 72, 67, 0, 69, 67, 64, 0, 60], .26, { v:.05, w:"triangle" }); },
      bye(){ const c = AC(); if(!c) return; const t = c.currentTime; [84, 88, 91, 96].forEach((n, i) => tn(c, N(n), t + i * .18, .9, { w:"sine", v:.04 })); },
      match(){ const c = AC(); if(c) mel(c, c.currentTime, [76, 79, 84, 0, 83, 84], .1, { v:.06 }); },
      egg(){ const c = AC(); if(c) mel(c, c.currentTime, [72, 79, 84, 88], .1, { v:.06, w:"triangle" }); },
    };
    const beep = (f, d) => { const c = AC(); if(c) tn(c, f || 1800, c.currentTime, d || .05, { v:.07 }); };
    const KEY = "mpet:" + String(ctx.me.uid || "me").slice(0, 8), LK = "mw_mpet";
    let S; try{ S = norm(JSON.parse(localStorage.getItem(LK) || "null")); }catch(e){ S = norm(null); }
    let alive = true, dirty = false, saveT = 0;
    const dexSync = () => { const add = k => { const d = dexKey(k); if(d && !S.dex.includes(d)) S.dex.push(d); };
      const p = P(); if(p && p.born && stageOf(p, Date.now()) >= 1) add(p.k); if(S.kid && stageOf({ born: S.kid.born }, Date.now()) >= 1) add(S.kid.k); (S.album || []).forEach(a => add(a.k)); };
    const save = (now) => { dexSync(); dirty = true; S.t = Date.now(); try{ localStorage.setItem(LK, JSON.stringify(S)); }catch(e){} if(now) flush(); clearTimeout(save.n); save.n = setTimeout(() => { try{ window.MpetNavRefresh && MpetNavRefresh(); }catch(e){} }, 300); };
    const flush = () => { if(!dirty) return; dirty = false; const snap = JSON.parse(JSON.stringify(S)); Promise.resolve(ctx.update(KEY, () => snap)).then(r => { if(r === null) dirty = true; }).catch(() => { dirty = true; }); };

    el.innerHTML = `<div class="mpWrap">
      <div class="mpEgg" id="mpEgg">
        <div class="mpStrap"></div><div class="mpCharm"></div><div class="mpLug"></div>
        <div class="mpBack mpEG"></div>
        <div class="mpFront mpEG"><div class="mpStars"></div><div class="mpSpec"></div><div class="mpPlanet"></div><div class="mpDeco">${DECO}</div></div>
        <div class="mpSpk"></div><div class="mpBrand">MEOW PET</div>
        <div class="mpBez mpEG"><div class="mpGlass mpEG"><div class="mpScr mpEG" id="mpScr"></div></div></div>
        <div class="mpBtns"><button class="mpBtn" data-b="a" data-notap><span>A</span></button><button class="mpBtn" data-b="b" data-notap><span>B</span></button><button class="mpBtn" data-b="c" data-notap><span>C</span></button></div>
      </div>
      <div class="mpThemes" id="mpTh"></div>
      <div class="mpManRow"><button class="mpManBtn" id="mpMan">${bm(BOOK.r, BOOK.p)}說明書</button><button class="mpManBtn" id="mpDex">${bm(DEXI.r, DEXI.p)}圖鑑</button><button class="mpManBtn" id="mpVil">${bm(VILI.r, VILI.p)}貓咪村</button>${MATCH_OPEN ? `<button class="mpManBtn mpPzBtn" id="mpPz">${bm(HEARTI.r, HEARTI.p)}配對廣場<em id="mpPzN" hidden></em></button>` : ""}</div>
      <div class="mpHelp"><b>A</b> 換圖示　<b>B</b> 確定（沒選圖示時看時間）　<b>C</b> 取消<br>小貓頭上冒泡泡＝牠需要你</div>
    </div>`;
    const egg = el.querySelector("#mpEgg"), scr = el.querySelector("#mpScr"), thEl = el.querySelector("#mpTh");
    const applyTheme = () => { Object.entries(THEMES[S.th].v).forEach(([k, v]) => egg.style.setProperty("--" + k, v)); thEl.querySelectorAll("i").forEach((x, i) => x.classList.toggle("on", i === S.th)); };
    thEl.innerHTML = THEMES.map((t, i) => `<i title="${t.n}" data-th="${i}" style="background:${t.sw}"></i>`).join("");
    thEl.querySelectorAll("i").forEach(e => e.onclick = () => { S.th = +e.dataset.th; applyTheme(); save(); ctx.toast("機身換成「" + THEMES[S.th].n + "」"); });
    applyTheme();

    scr.innerHTML = `<div class="mpRoom" id="mpRoom"></div><div class="mpHud" id="mpHud"></div><div class="mpSay" id="mpSay"></div><div class="mpPanel" id="mpPanel"></div><div class="mpDark" id="mpDark"></div><div class="mpTxt" id="mpTxt"></div>`;
    const room = scr.querySelector("#mpRoom"), say = scr.querySelector("#mpSay"), panel = scr.querySelector("#mpPanel"), dark = scr.querySelector("#mpDark"), gt = scr.querySelector("#mpTxt"), hudEl = scr.querySelector("#mpHud");
    const miEl = {};
    ALLM.forEach((id, i) => { const d = document.createElement("div"); d.className = "mpMi"; d.innerHTML = bm(MI[id].r, MI[id].p); d.style.left = ICP[i][0] + "%"; d.style.top = ICP[i][1] + "%"; scr.appendChild(d); miEl[id] = d; });

    let sel = -1, mode = "home", busy = 0, face = "normal", cx = 0, dir = 1, tick = 0;
    const W = () => room.clientWidth, H = () => room.clientHeight, G = () => H() * .66;
    const P = () => S.pet;
    const CS = () => { const p = P(); const st = p ? stageOf(p, Date.now()) : 0; return Math.round(Math.min(124, H() * (st ? .52 : .3)) * (pz.on ? .62 : 1)); };
    const pz = { on:false, lock:false, tx:null, npc:[], els:[] };   // 12/22 配對廣場
    function item(o, x, y, px, cls){ const e = document.createElement("img"); e.src = url(bm(o.r, o.p)); e.style.width = o.r[0].length * px + "px"; e.style.left = x + "px"; e.style.top = y + "px"; if(cls) e.className = cls; room.appendChild(e); return e; }
    function emo(k, ms){ const o = EMO[k], pp = P(); if(!o || (pp && pp.dead)) return; say.innerHTML = bm(o.r, o.p); say.classList.add("on"); clearTimeout(emo.t); emo.t = setTimeout(() => say.classList.remove("on"), ms || 1600); }
    function shake(){ let n = 0; const iv = setInterval(() => { dir *= -1; drawCat(); if(++n >= 5) clearInterval(iv); }, 120); }
    function hud(){ const p = P(), now = Date.now();
      hudEl.innerHTML = p ? `${esc(p.n || "？？")}・${STAGES[stageOf(p, now)]}${p.sick ? "・生病" : p.sl >= 2 ? "・很睏" : ""}　${bm(COIN.r, COIN.p).replace("<svg", '<svg style="width:10px;vertical-align:-1px"')} ${S.coins}` : `${bm(COIN.r, COIN.p).replace("<svg", '<svg style="width:10px;vertical-align:-1px"')} ${S.coins}`; }
    function paint(){ const p = P(), now = Date.now();
      ALLM.forEach((id, i) => miEl[id].classList.toggle("on", i === sel));
      }
    // 背景
    function bg(){ const p = P(), now = Date.now(), night = isNight(now), park = p && p.place === "park";
      room.style.background = park ? (night ? "linear-gradient(#26305e 0 66%,#3d6b4c 66%)" : "linear-gradient(#bfe6ff 0 66%,#8fd19e 66%)") : (night ? "linear-gradient(#5b4b7a 0 66%,#8f7058 66%)" : "linear-gradient(#ffe9ef 0 66%,#e9c79b 66%)");
      room.querySelectorAll(".mpBgI").forEach(e => e.remove());
      const g = G(), add = (o, x, y, px) => { const e = item(o, x, y, px, "mpBgI"); room.prepend(e); return e; };
      if(pz.on){ plazaBg(night, g, add); return; }
      if(park){ add(night ? EMO.moon : SUN, W() * .68, H() * .26, 4); add(TREE, W() * .08, g - 54, 7); add(FLOWER, W() * .6, g + 8, 4); add(FLOWER, W() * .82, g + 14, 4); add(FLOWER, W() * .3, g + 22, 4); }
      else { add({ r:["KKKKKKKKK","KBBBKBBBK","KBWBKBBBK","KBBBKBBBK","KKKKKKKKK","KBBBKBBBK","KBBBKBWBK","KKKKKKKKK"], p:{K, B: night ? "#2a2f5e" : "#bfe6ff", W: night ? "#ffe86b" : "#fff"} }, W() * .14, H() * .25, 5);
        add({ r:[".PPPPPPPPPP.","PWPWPWPWPWPP",".PPPPPPPPPP."], p:{P:"#f08aa0",W:"#ffe1e7"} }, W() / 2 - 48, g + 24, 8); }
      drawPoop(); }
    let poopEls = [];
    function drawPoop(){ poopEls.forEach(e => e.remove()); poopEls = []; const p = P(); if(!p || p.away || p.dead) return; for(let i = 0; i < Math.min(3, p.poop); i++) poopEls.push(item(POOP, W() * .18 + i * 26, G() + 14 + (i % 2) * 6, 3)); }
    const cat = document.createElement("img"), wear = document.createElement("img"); cat.className = "mpCat"; room.appendChild(cat); room.appendChild(wear);
    let zz = null, stk = null, away = null;
    // 12/22 小貓：跟在大貓後面走（最多兩隻）
    const kidEl = document.createElement("img"); kidEl.className = "mpCat mpKid"; room.insertBefore(kidEl, cat); let kidX = null, kidDir = 1;
    function drawKid(){ const p = P(), k = S.kid, now = Date.now();
      if(!k || !p || p.dead || p.away || mode === "plaza" || mode === "game"){ kidEl.style.display = "none"; return; }
      const pst = stageOf(p, now); if(pst === 0){ kidEl.style.display = "none"; return; }
      const st = stageOf({ born: k.born }, now), CS0 = CS(), cs = Math.round(CS0 * (st >= 3 ? .8 : .66)), g = G(), ks = st === 0 ? CS0 * .55 : cs;
      // 12/24 站長：小貓會被大貓整個擋住 → 小貓小一點，站在大貓旁邊（後面那一邊放不下就換另一邊），不跟大貓疊在一起
      const lo = W() * .02, hi = W() * .98 - ks, back = dir > 0 ? cx - ks * .92 : cx + CS0 * .92, front = dir > 0 ? cx + CS0 * .92 : cx - ks * .92;
      const target = clamp(back >= lo && back <= hi ? back : front, lo, hi);
      if(kidX == null) kidX = target;
      const dx = target - kidX; if(Math.abs(dx) > 2){ kidX += Math.sign(dx) * Math.min(Math.abs(dx), 3); kidDir = Math.sign(dx); } else kidDir = dir;
      kidEl.style.display = "";
      if(st === 0){ kidEl.src = url(eggArt(k.c)); kidEl.style.width = ks + "px"; kidEl.style.height = "auto"; kidEl.style.left = kidX + "px"; kidEl.style.top = (g + H() * .1 - ks * .85) + "px";
        kidEl.style.transform = (tick % 26 < 4) ? `rotate(${tick % 2 ? -8 : 8}deg)` : "none"; drawKid.key = ""; return; }
      const sleeping = asleep(p, now);
      let f = sleeping ? "sleep" : busy && ["happy","love","cry","surprised"].includes(face) ? face : p.sick ? "sick" : p.hun <= 1 ? "hungry" : p.hap <= 1 ? "sad" : (tick % 120 < 60 ? "happy" : "normal");
      if(f === "normal" && tick % 53 < 2) f = "sleepy";
      const moving = Math.abs(dx) > 2, look = sleeping || f === "happy" || f === "sleep" ? 0 : -1;
      const key = k.k + k.c + st + f + look; if(drawKid.key !== key){ drawKid.key = key; kidEl.src = url(petSvg(k.k, k.c, st, f, 0, look)); }
      const bob = (!sleeping && moving && tick % 6 < 3) ? 2 : 0;
      kidEl.style.width = kidEl.style.height = cs + "px"; kidEl.style.left = kidX + "px"; kidEl.style.top = (g + H() * .1 - cs * .93 + bob) + "px"; kidEl.style.transform = kidDir > 0 ? "scaleX(-1)" : "none"; }
    // 小貓孵出來：取名字
    let kidNaming = false;
    async function maybeNameKid(){ const k = S.kid; if(!k || k.n || kidNaming || naming || stageOf({ born: k.born }, Date.now()) === 0 || mode !== "home") return; kidNaming = true;
      busy = 60; face = "love"; emo("heart", 2500); SND.hatch();
      let n = ""; try{ n = await ctx.askText("小貓破殼了！幫牠取名字", "", 8); }catch(e){}
      n = String(n || "").replace(/[<>&"]/g, "").trim().slice(0, 8) || "小喵"; if(S.kid === k){ k.n = n; hud(); save(true); } kidNaming = false; }
    function drawCat(){ const p = P(), now = Date.now();
      if(!p){ cat.style.display = "none"; wear.style.display = "none"; return; }
      if(p.away){ cat.style.display = "none"; wear.style.display = "none"; return; }
      if(p.dead){ const cs = CS() * 1.2, k = p.k + p.c + "dead"; if(drawCat.key !== k){ drawCat.key = k; cat.src = url(angelSvg(p.k, p.c)); }   // 小天使飄上飄下
        const fy = Math.round(Math.sin(tick / 8) * 4), top = G() + H() * .1 - cs * .9 + fy; cx = W() / 2 - cs / 2;
        cat.style.display = ""; cat.style.width = cat.style.height = cs + "px"; cat.style.left = cx + "px"; cat.style.top = top + "px"; cat.style.transform = "none"; wear.style.display = "none"; say.classList.remove("on"); return; }
      cat.style.display = ""; const st = stageOf(p, now), cs = CS(), g = G();
      if(st === 0){ cat.src = url(eggArt(p.c)); const w = cs * .8; cat.style.width = w + "px"; cat.style.height = "auto"; cat.style.left = (W() / 2 - w / 2) + "px"; cat.style.top = (g - w * .7) + "px";
        cat.style.transform = (tick % 30 < 4) ? `rotate(${tick % 2 ? -8 : 8}deg)` : "none"; wear.style.display = "none"; say.style.left = (W() / 2 + w * .3) + "px"; say.style.top = (g - w - 10) + "px"; return; }
      const sleeping = asleep(p, now) && mode !== "game";
      let k = busy ? face : sleeping ? "sleep" : p.sick ? "sick" : p.bad ? "sulky" : p.hun <= 1 ? "hungry" : p.cln <= 1 ? "sweat" : p.sl >= 2 ? "tired" : p.sl ? "sleepy" : p.hap <= 1 ? "sad" : p.hap >= 4 ? "happy" : "normal";
      if(k === "normal" && tick % 47 < 2) k = "sleepy";   // 眨眼
      const wag = (!sleeping && !busy && tick % 90 < 12) ? [1,2,1,0,-1,0,1,2,1,0,-1,0][tick % 90] : 0;
      const look = (busy && mode !== "game") || sleeping || ["sleep","sleepy","happy","love","cry","dizzy"].includes(k) ? 0 : -1;   // 走路時臉看向走的方向（圖是朝左畫的，往右走會整張翻過來）
      const key = p.k + p.c + st + k + wag + look; if(drawCat.key !== key){ drawCat.key = key; cat.src = url(petSvg(p.k, p.c, st, k, wag, look)); } cat.style.width = cat.style.height = cs + "px";
      const fl = dir > 0;   // 圖的尾巴在右邊：往右走時翻過來，尾巴才會在後面
      const bob = (!sleeping && !busy && tick % 8 < 4) ? 0 : 2, top = g + H() * .1 - cs * .93 + bob, u = cs / 32, gm = geoK(p.k, st);
      cat.style.left = cx + "px"; cat.style.top = top + "px"; cat.style.transform = fl ? "scaleX(-1)" : "none";
      const hx = fl ? 32 - gm.x : gm.x; say.style.left = (cx + (hx + (fl ? -9 : 3)) * u) + "px"; say.style.top = (top + gm.top * u - 26) + "px";
      const c = CLOTHES.find(x => x.id === p.wear);
      if(c){ wear.style.display = ""; wear.src = url(bm(c.r, c.p)); const w = gm.w * c.s, h = w * c.r.length / c.r[0].length; wear.style.width = (w * u) + "px";
        let x = c.at === "top" ? gm.x - w / 2 : gm.ex - w / 2, y = c.at === "top" ? gm.top - h * c.up : gm.ey - h / 2; if(fl) x = 32 - x - w;
        wear.style.left = (cx + x * u) + "px"; wear.style.top = (top + y * u) + "px"; wear.style.transform = fl ? "scaleX(-1)" : "none"; }
      else wear.style.display = "none"; }
    function fx(){ const fl = dir > 0, p = P(), now = Date.now(), sleeping = p && !p.away && !p.dead && stageOf(p, now) > 0 && asleep(p, now);
      dark.classList.toggle("on", !!(p && p.lo && sleeping));
      if(sleeping){ if(!zz) zz = item(ZZ, 0, 0, 4); zz.style.left = (cx + CS() * .8) + "px"; zz.style.top = (G() - CS() * .8 - (tick % 20)) + "px"; } else if(zz){ zz.remove(); zz = null; }
      if(p && !p.away && !p.dead && p.cln <= 1 && !sleeping && stageOf(p, now) > 0){ if(!stk) stk = item(STINK, 0, 0, 4); stk.style.left = (cx + (fl ? CS() * .75 : CS() * .05)) + "px"; stk.style.top = (G() - CS() * .55 - (tick % 10)) + "px"; } else if(stk){ stk.remove(); stk = null; }
      if(p && p.dead){ if(!away){ away = document.createElement("div"); away.className = "mpAway mpDead"; away.innerHTML = p.old ? `<span>${esc(p.n || "小貓")} 活了 ${Math.floor((p.deadAt - p.born) / DAY)} 天<br>安詳地回喵星了<br>按 B 跟牠說再見</span>` : `<span>${esc(p.n || "小貓")} 回喵星了…<br>按 B 跟牠說再見</span>`; room.appendChild(away); } }
      else if(p && p.away){ if(!away){ away = document.createElement("div"); away.className = "mpAway"; away.innerHTML = `${bm(NOTE.r, NOTE.p)}<span>小貓離家出走了…<br>到「玩耍」裡去找牠</span>`; room.appendChild(away); } }
      else if(away){ away.remove(); away = null; }
      if(!p){ gt.innerHTML = mode === "home" ? `<div class="mpBig">${eggArt(PET_COLORS[tick / 40 % 5 | 0])}</div>按 B 領一顆蛋` : gt.innerHTML; }
    }

    // ---------- 選單 ----------
    let pList = null, opt = 0, pPick = null, pTitle = "", pBack = null;
    function panelOpen(title, list, onPick, back){ mode = "panel"; opt = 0; pList = list; pPick = onPick; pTitle = title; pBack = back || null; drawPanel(); paint(); }
    function drawPanel(){ panel.classList.add("on"); const n = pList.length, top = clamp(opt - 2, 0, Math.max(0, n - 5));
      panel.innerHTML = `<h4>${pTitle}</h4>` + (n ? pList.slice(top, top + 5).map((o, j) => { const i = top + j; return `<div class="mpOpt ${i === opt ? "on" : ""}">${o.ic ? (o.ic.r ? bm(o.ic.r, o.ic.p) : o.ic) : ""}<span>${esc(o.n)}</span><em>${esc(o.d || "")}</em></div>`; }).join("") : `<div class="mpEmpty">（沒有東西）</div>`) + (n > 5 ? `<div class="mpMore">${opt + 1}／${n}</div>` : ""); }
    function closePanel(){ panel.classList.remove("on"); mode = "home"; pList = null; paint(); }
    function info(title, html, back){ mode = "info"; panel.classList.add("on"); panel.innerHTML = `<h4>${title}</h4><div class="mpInfo">${html}</div><div class="mpMore">C 返回</div>`; pBack = back || null; }
    const hearts = n => `<span class="mpHs">${[0,1,2,3].map(i => bm((i < n ? HEART : HEART0).r, (i < n ? HEART : HEART0).p)).join("")}</span>`;
    const sp = (c, k, kind) => `<img src="${url(petSvg(kind, c, 3, k || "normal"))}" style="width:20px;height:20px;image-rendering:pixelated">`;

    // ---------- 動作 ----------
    let wakeAsk = 0;
    function wakeUp(p, now){ p.wk = now + WAKE; p.lo = 0; p.lon = 0; p.tir = Math.min(600, (p.tir || 0) + 30); busy = 40; face = "sleepy"; emo("moon"); SND.light(true);
      gtShow("把牠叫醒了！\n玩完記得關燈讓牠睡，\n叫醒越久明天越睏", 2600); hud(); save(); }
    function enter(id){
      const p = P(), now = Date.now();
      if(!p){ beep(1200); return; }
      const st = stageOf(p, now);
      if(p.dead){ SND.no(); return; }
      if(p.away && id !== "play" && id !== "stat"){ SND.no(); return; }
      if(st === 0 && !["stat","play"].includes(id)){ SND.no(); return; }
      const up = nightUp(p, now), sleeping = isNight(now) && !up;
      if(p.place === "park" && !p.away && asleep(p, now)){ p.place = "room"; bg(); save(); }
      if(up && id !== "light") p.wk = Math.max(p.wk, now + WAKE);   // 陪牠玩就不會睡著
      if(sleeping && st > 0 && !p.sick && !p.away && !["light","stat","toilet"].includes(id)){   // 12/21 晚上也能玩：再按一次叫醒牠
        if(wakeAsk && now - wakeAsk < 3000){ wakeAsk = 0; wakeUp(p, now); }
        else { wakeAsk = now; emo("moon"); gtShow("牠在睡覺…\n再按一次叫醒牠", 2200); }
        return; }
      if(!sleeping && !p.away && napping(p, now) && id !== "stat" && id !== "light"){ emo("moon"); gtShow("牠在睡午覺，等牠睡醒", 1600); return; }
      if(sleeping && !p.away && !["light","stat","toilet"].includes(id) && !(id === "med" && p.sick)){ emo("moon"); return; }   // 12/22 離家出走時晚上也要能去「玩耍」找牠（🍕回報）
      if(id === "food") panelOpen("要吃什麼？", FOODS.map(f => ({ ...f, ic:f })), f => { closePanel();
        if(f.id === "meal" && p.hun >= 4){ busy = 20; face = "sulky"; emo("no"); shake(); SND.no(); return; }
        if(f.cost > S.coins){ ctx.toast("星星幣不夠喔"); SND.no(); return; }
        S.coins -= f.cost; const it = item(f, cx + CS() * .85, G() + 6, 4); busy = 40; face = "tongue"; emo("heart"); SND.eat(f.cost > 0);
        p.hun = Math.min(4, p.hun + f.hun); p.hap = Math.min(4, p.hap + f.hap); p.w = Math.min(99, p.w + f.w); p.ch = 0; if(f.hap) p.cp = 0;
        setTimeout(() => it.remove(), 1600); hud(); save(); });
      if(id === "light" && !isNight(now) && !(p.sick || p.dead || p.away || stageOf(p, now) === 0)){   // 12/21 白天關燈＝睡午覺，睡到一半開燈＝叫醒
        if(!p.lo || !napping(p, now)){ p.lo = 1; p.lon = 0; p.napUntil = now + HR; p.place = "room"; busy = 0; emo("moon"); SND.light(false); gtShow(p.sl ? "關燈睡午覺\n1 小時後會比較有精神" : "關燈睡午覺\n睡 1 小時再開燈", 2000); }
        else { p.lo = 0; p.napUntil = 0; SND.light(true); busy = 30; face = "sleepy"; emo("moon"); gtShow("午覺被叫醒了\n還沒睡飽喔", 1800); }
        hud(); save(); return; }
      if(id === "light" && st > 0 && !p.sick && !p.away){   // 12/21 晚上：開燈＝叫醒陪玩，叫醒時關燈＝讓牠回去睡
        if(up){ p.wk = 0; p.lo = 1; p.lon = 0; p.place = "room"; busy = 0; SND.light(false); emo("moon"); gtShow("晚安～\n牠回去睡覺了", 1800); }
        else if(p.lo){ p.lo = 0; p.lon = 0; SND.light(true); wakeUp(p, now); }
        else { p.lo = 1; p.lon = 0; SND.light(false); }
        hud(); save(); return; }
      if(id === "light"){ p.lo = p.lo ? 0 : 1; p.lon = 0; SND.light(!p.lo); if(!p.lo && sleeping){ p.tir = Math.min(600, (p.tir || 0) + 30); busy = 30; face = "angry"; emo("angry"); shake(); } save(); }   // 12/21 半夜開燈會吵醒牠（少睡 30 分鐘）
      if(id === "med"){ if(!p.sick){ emo("no"); shake(); SND.no(); return; } p.sick = 0; p.ns = 0; p.nh = 0; p.np = 0; p.nc = 0; busy = 50; face = "cry"; emo("sweat"); SND.med(); setTimeout(() => { face = "happy"; busy = 15; }, 2600); hud(); save(); }
      if(id === "toilet"){ if(!p.poop){ emo("no"); shake(); SND.no(); return; } busy = 40; face = "surprised";
        const w = item({ r:["..BB..BB..","BBBBBBBBBB","BWBBBWBBBB","BBBBBBBBBB"], p:{B:"#7ab8e6",W:"#fff"} }, -W(), G() + 4, 6); w.style.width = W() + "px"; w.style.transition = "left 1.1s linear"; requestAnimationFrame(() => requestAnimationFrame(() => { w.style.left = W() + "px"; }));
        const ps = poopEls; poopEls = []; ps.forEach(e => { e.style.transition = "left 1.1s linear"; e.style.left = W() + 40 + "px"; });
        p.poop = 0; p.np = 0; p.cpo = 0; save(); SND.flush();
        setTimeout(() => { w.remove(); ps.forEach(e => e.remove()); face = "happy"; busy = 20; emo("note"); }, 1150); }
      if(id === "bath"){ if(p.cln >= 4){ emo("no"); shake(); SND.no(); return; } busy = 60; face = "happy"; SND.bath(); const bubs = []; for(let i = 0; i < 10; i++) bubs.push(item(BUB, cx + Math.random() * CS(), G() - Math.random() * CS() * .7, 4));
        p.cln = 4; p.cc = 0; p.nc = 0; save(); face = "dizzy"; setTimeout(() => { bubs.forEach(b => b.remove()); face = "star"; busy = 20; emo("star"); }, 1500); }
      if(id === "disc"){ if(p.bad){ p.bad = 0; p.dis = Math.min(4, p.dis + 1); busy = 40; face = "sad"; emo("sad"); SND.scold(); } else { p.hap = Math.max(0, p.hap - 1); busy = 30; face = "angry"; emo("angry"); SND.scold(); } save(); }
      if(id === "stat") statPage(0);
      if(id === "play") playMenu();
      paint();
    }
    // 狀態頁
    let spg = 0;
    function statPages(){ const p = P(), now = Date.now(); if(!p) return ["還沒有小貓"];
      const days = Math.floor((now - p.born) / DAY), st = stageOf(p, now);
      const pages = [
        `<h4>${esc(p.n || "？？")}</h4><div class="mpRow"><b>年紀</b>${STAGES[st]}・${days} 天</div><div class="mpRow"><b>體重</b>${p.w} 克</div><div class="mpRow"><b>品種</b>${esc(kindName(p.k))}・第 ${p.g} 代</div>${kindBlood(p.k) ? `<div class="mpRow"><b>血統</b>${esc(kindBlood(p.k))}</div>` : ""}${p.dead || p.away || st < 3 ? "" : `<div class="mpRow"><b>照顧</b>${careTxt(p)}</div>`}<div class="mpRow"><b>身體</b>${p.dead ? "回喵星了" : p.away ? "離家出走中" : p.sick ? "生病了" : "健康"}</div>${p.dead || p.away ? "" : `<div class="mpRow"><b>睡眠</b>${napping(p, now) ? "睡午覺中" : sleepTxt(p)}</div>`}`,
        `<h4>肚子</h4><div class="mpRow c">${hearts(p.hun)}</div>`, `<h4>心情</h4><div class="mpRow c">${hearts(p.hap)}</div>`, `<h4>乾淨</h4><div class="mpRow c">${hearts(p.cln)}</div>`,
        `<h4>管教</h4><div class="mpRow c"><span class="mpBar"><i style="width:${p.dis * 25}%"></i></span></div>`,
        `<h4>家族</h4><div class="mpRow"><b>爸媽</b>${p.par ? esc(p.par.join(" ＆ ")) : "（從蛋開始的）"}</div>${S.kid ? `<div class="mpRow"><b>小貓</b>${esc(S.kid.n || "（還是蛋）")}・${esc(kindName(S.kid.k))}・${STAGES[stageOf({ born: S.kid.born }, now)]}</div>` : ""}<div class="mpRow"><b>貓咪村</b>${S.album.length} 隻</div>${S.egg ? `<div class="mpRow"><b>新的蛋</b><span class="mpEggI">${eggArt(S.egg.c)}</span>到「玩耍」孵</div>` : ""}`,
      ];
      if(S.album.length) pages.push(`<h4>貓咪村・喵星</h4><div class="mpVil">${S.album.slice(-6).map(a => `<span class="${a.dead ? "dd" : ""}">${sp(a.c, a.dead ? "sleep" : "happy", a.k)}${esc(a.n)}<small>${a.old ? `活了${a.d}天` : a.dead ? "在喵星" : `第${a.g}代`}</small></span>`).join("")}</div>`);
      return pages; }
    function statPage(i){ mode = "stat"; spg = i; const ps = statPages(); panel.classList.add("on"); panel.innerHTML = ps[i] + `<div class="mpMore">${i + 1}／${ps.length}　A 下一頁・C 返回</div>`; statPage.n = ps.length; }

    // 玩耍選單
    function playMenu(){ const p = P(), now = Date.now(), st = stageOf(p, now), L = [];
      if(p.away){ L.push({ n:"去找小貓", d:"", ic:TREE, f: findPet }); }
      else if(st > 0){
        const sk = (f) => p.sick ? () => { closePanel(); busy = 30; face = "sick"; emo("sick"); shake(); SND.no(); gtShow("生病了，先看醫生吧", 1800); } : f;   // 生病時不能玩、不能出門、不能去配對
        const sz = (f) => p.sick ? sk(f) : p.sl >= 2 ? () => { closePanel(); busy = 30; face = "sleepy"; emo("moon"); SND.no(); gtShow("好睏…玩不動\n讓牠睡個午覺吧", 1800); } : f;   // 12/21 很睏的時候不想玩
        if(!isNight(now)) L.push({ n:"睡午覺", d: p.sl ? "1 小時・會比較有精神" : "1 小時（還不睏）", ic:EMO.moon, f: () => { closePanel(); p.napUntil = now + HR; p.lo = 1; p.place = "room"; busy = 0; emo("moon"); SND.light(false); gtShow("牠去睡午覺了\n1 小時後會比較有精神", 2000); hud(); save(); } });
        L.push({ n:"猜猜往哪邊看", d: p.sick ? "生病了" : p.sl >= 2 ? "很睏" : "A左 C右", ic:MI.play, f: sz(guessGame) });
        L.push({ n:"逗貓棒", d: p.sick ? "生病了" : p.sl >= 2 ? "很睏" : "按 B", ic:FOODS[1], f: sz(wandGame) });
        L.push({ n: p.place === "park" ? "回家" : "出門散步", d: p.place === "park" ? "" : p.sick ? "生病了" : p.sl >= 2 ? "很睏" : "", ic:TREE, f: p.place === "park" ? walk : sz(walk) });
        L.push({ n:"換裝", d:"", ic:CLOTHES[0], f: dressMenu });
        L.push({ n:"商店", d:"", ic:COIN, f: shopMenu });
        L.push({ n: S.mute ? "聲音：關" : "聲音：開", d:"按 B 切換", ic: S.mute ? SPK0 : SPK1, f: () => { S.mute = S.mute ? 0 : 1; save(); if(!S.mute) SND.happy(); playMenu(); } });
        L.push({ n:"配對廣場", d: p.sick ? "生病了" : p.sl >= 2 ? "很睏" : MATCH_OPEN ? "" : "去逛逛", ic:MI.stat, f: sz(plazaGo) });   // 12/22 站長：做成真的廣場（進場動畫）；配種還沒開放時只能逛逛、打招呼
      }
      if(S.kid && !p.dead){ const kb = stageOf({ born: S.kid.born }, now) >= 3; L.push({ n: kb ? "選要留哪一隻" : "讓一隻去貓咪村", d: kb ? "小貓長大了" : "", ic:MI.stat, f: kidAskOpen }); }
      if(S.album && S.album.length) L.push({ n:"貓咪村・喵星", d:`${S.album.length} 隻`, ic: VILI, f: () => { closePanel(); vilOpen(); } });
      if(S.egg) L.push({ n:"孵新的蛋", d: S.kid ? "已經有小貓了" : "", ic: { r:["..KKKK..",".KAAAAK.","KAABAAAK","KAAAAABK","KABAAAAK",".KAAAAK.","..KKKK.."], p:{K, A:"#fff3e6", B:"#f39a3c"} }, f: hatchEgg });
      if(!L.length){ emo("no"); return; }
      panelOpen(p.away ? "小貓不見了" : "玩耍", L, o => o.f());
    }
    function walk(){ closePanel(); const p = P(), now = Date.now(); p.place = p.place === "park" ? "room" : "park"; bg(); SND.walk();
      if(p.place === "park"){ p.hap = Math.min(4, p.hap + 1); p.cp = 0; busy = 40; face = "happy"; emo("note");
        if(now - p.walkAt > 30 * MIN){ p.walkAt = now; setTimeout(() => { if(alive && P() === p && p.place === "park"){ S.coins += 5; hud(); emo("coin"); SND.coin(); save(); } }, 2500); } }
      else emo("heart"); save(); }
    function dressMenu(){ const p = P(); const own = CLOTHES.filter(c => S.items[c.id]);
      panelOpen("換裝", [{ n:"不穿", d: p.wear ? "" : "現在", id:"" }, ...own.map(c => ({ ...c, ic:c, d: p.wear === c.id ? "穿著" : "" }))], c => { p.wear = c.id; closePanel(); busy = 30; face = "love"; emo(c.id ? "star" : "note"); SND.dress(); save(); }, playMenu); }
    function shopMenu(){ panelOpen("商店・" + S.coins + " 星星幣", CLOTHES.map(c => ({ ...c, ic:c, d: S.items[c.id] ? "買過了" : c.cost + " 星" })), c => {
      if(S.items[c.id]){ SND.no(); return; }
      if(S.coins < c.cost){ ctx.toast("星星幣不夠喔，玩小遊戲可以賺星星幣"); SND.no(); return; }
      S.coins -= c.cost; S.items[c.id] = 1; P().wear = c.id; closePanel(); busy = 40; face = "love"; emo("star"); SND.buy(); hud(); save(); }, playMenu); }
    function findPet(){ closePanel(); const p = P(), now = Date.now();
      if(now < p.fcd){ gtShow(`再等 ${Math.ceil((p.fcd - now) / MIN)} 分鐘再去找`, 1800); return; }
      const hrs = (now - p.awayAt) / HR, chance = Math.min(.85, .3 + hrs * .1);
      mode = "game"; p.place = "park"; bg(); gtShow("到處找小貓…", 1600);
      setTimeout(() => { if(!alive) return; mode = "home";
        if(Math.random() < chance){ Object.assign(p, { away:0, awayAt:0, hun:2, hap:1, cln:2, sick:0, poop:0, bad:0, ns:0, nh:0, np:0, nc:0, nhp:0, ch:0, cp:0, cc:0, cpo:0, place:"room" }); cx = W() / 2 - CS() / 2; bg(); SND.found(); busy = 50; face = "cry"; emo("heart", 2500); gtShow("找到了！要好好照顧喔", 2200); }
        else { p.fcd = now + 10 * MIN; p.place = "room"; bg(); SND.lose(); gtShow("沒找到…10 分鐘後再去找", 2000); }
        hud(); paint(); save(true); }, 1700); }
    function hatchEgg(){ const e = S.egg, p = P(); if(!e) return;
      if(S.kid){ closePanel(); gtShow("已經在帶一隻小貓了\n先選好要留哪一隻再孵", 2200); return; }
      if(p && !p.dead && !p.away){   // 12/22 站長：小貓孵在大貓旁邊，一起生活
        panelOpen("孵新的蛋？", [{ n:"孵！", d:"小貓會跟著大貓一起住" }, { n:"再等等", d:"" }], async o => { closePanel(); if(o.n !== "孵！") return;
          const now = Date.now(); S.kid = { k: kindOk(e.k) ? e.k : "mochi", c: e.c, n:"", g: e.g || 2, par: e.par || null, born: now, id: now.toString(36) + Math.random().toString(36).slice(2, 6), ask: 0 };
          S.egg = null; SND.egg(); await unpost(true); kidX = null; gtShow("蛋放在大貓旁邊了\n5 分鐘後會孵出來", 2400); hud(); save(true); }, playMenu); return; }
      panelOpen("孵新的蛋？", [{ n:"孵！", d: p ? "現在的貓去貓咪村" : "" }, { n:"再等等", d:"" }], async o => { closePanel(); if(o.n !== "孵！") return;
        if(p) S.album.push({ n: p.n || "小喵", k: p.k, c: p.c, g: p.g, why: "去貓咪村生活了", at: Date.now() }); S.album = S.album.slice(-20);
        S.pet = newPet(e.c, e.g, e.par, e.k); S.egg = null; SND.egg(); await unpost(true); cx = W() / 2 - CS() / 2; bg(); hud(); save(true); }, playMenu); }

    // 小遊戲
    let gPick = null;
    function guessGame(){ closePanel(); mode = "game"; const p = P(); let round = 0, win = 0;
      const next = () => { if(!alive) return; if(round >= 5){ const ok = win >= 3; gtShow(ok ? `猜對 ${win} 次！\n心情＋1・星星幣＋10` : `猜對 ${win} 次`, 2200);
          if(ok){ p.hap = Math.min(4, p.hap + 1); p.cp = 0; S.coins += 10; p.w = Math.max(3, p.w - 1); hud(); save(); } (ok ? SND.win : SND.lose)(); busy = 40; face = ok ? "star" : "cry"; setTimeout(() => { mode = "home"; paint(); }, 2200); return; }
        gt.textContent = `第 ${round + 1}／5 回\n往哪邊看？\nA 左・C 右`; gPick = side => { gPick = null; const ans = Math.random() < .5 ? -1 : 1; dir = ans; busy = 25; const ok = side === ans; face = ok ? "happy" : "surprised"; if(ok) win++; round++; gt.textContent = ok ? "猜對了！" : "猜錯了～"; (ok ? SND.hit : SND.miss)(); drawCat(); setTimeout(next, 900); }; };
      next(); }
    let wand = null;
    function wandGame(){ closePanel(); mode = "game"; const p = P(); let tries = 0, hits = 0;
      const bar = document.createElement("div"); bar.className = "mpWand"; bar.innerHTML = `<i class="z"></i><i class="k"></i>`; room.appendChild(bar);
      wand = { x: 0, v: .022, bar };
      const end = () => { bar.remove(); wand = null; const ok = hits >= 3; gtShow(ok ? `抓到 ${hits} 次！\n心情＋1・星星幣＋10` : `抓到 ${hits} 次`, 2200);
        if(ok){ p.hap = Math.min(4, p.hap + 1); p.cp = 0; S.coins += 10; p.w = Math.max(3, p.w - 1); hud(); save(); } (ok ? SND.win : SND.lose)(); busy = 40; face = ok ? "love" : "cry"; setTimeout(() => { mode = "home"; paint(); }, 2200); };
      gt.textContent = "逗貓棒到中間時按 B"; gPick = k => { if(k !== "b" || !wand) return; const ok = Math.abs(wand.x - .5) < .1; tries++; if(ok) hits++; busy = 15; face = ok ? "happy" : "surprised"; gt.textContent = (ok ? "抓到了！" : "沒抓到～") + `（${tries}／5）`; (ok ? SND.hit : SND.miss)(); wand.v *= 1.15; if(tries >= 5) setTimeout(end, 600); };
    }
    function gtShow(t, ms){ gt.textContent = t; clearTimeout(gtShow.t); gtShow.t = setTimeout(() => { if(mode !== "game") gt.textContent = ""; }, ms || 1500); }

    // ---------- 配對廣場（12/22：場景＋進場動畫）----------
    // 進場：小貓跑出畫面 → 愛心形狀的鏡頭收起來 → 換成廣場 → 鏡頭打開 → 小貓走進來、招牌彈出來、別的小窩的貓走過來
    function iris(close, ms){ return new Promise(res => { let e = scr.querySelector(".mpIris"); if(!e){ e = document.createElement("div"); e.className = "mpIris"; scr.appendChild(e); }
      const N = 8, R = Math.hypot(W(), H()) * .62; let i = 0;
      const step = () => { if(!alive) return res(); const t = i / N, r = Math.round(R * (close ? 1 - t : t)); e.style.background = `radial-gradient(circle at 50% 56%, transparent ${r}px, #2b1d33 ${r + 1}px)`;
        if(i++ < N) setTimeout(step, ms / N); else { if(!close) e.remove(); res(); } };
      step(); }); }
    const wait = ms => new Promise(r => setTimeout(r, ms));
    function plazaBg(night, g, add){
      room.style.background = night ? "linear-gradient(#2d2a5e 0,#5b4b7a 66%,#9b8aa8 66%,#8a7a9a 100%)" : "linear-gradient(#ffd9e8 0,#efdcff 66%,#f2dcc4 66%,#e6c9a8 100%)";
      const w = W(), h = H();
      const ct = document.createElement("div"); ct.className = "mpBgI mpCobble"; room.prepend(ct);
      add(BUNT, w * .06, h * .34, 3).style.width = (w * .88) + "px";
      if(night){ [[.18,.4],[.8,.44],[.5,.38]].forEach(([x, y]) => add(EMO.star, w * x, h * y, 1.6)); }
      const fs = Math.max(3, w / 62), f = add(FOUNT, w * .46 - 7 * fs, g - 12 * fs + fs * 2, fs); f.classList.add("mpFnt");
      for(let i = 0; i < 3; i++){ const d = add(DROP, w * .46 - fs * 1.5 + (i - 1) * fs * 4, g - 12 * fs - fs * 2, fs * .7); d.classList.add("mpDrop"); d.style.animationDelay = (i * .27) + "s"; }
      [.06, .88].forEach(x => { const l = add(LAMP(!night), w * x, g - 13 * 3 + 6, 3); if(night) l.classList.add("mpLit"); });
      [.03, .91].forEach(x => add(FLOWER, w * x, g + 2, 3));
      if(!MATCH_OPEN) add(CONE, w * .9, g + h * .16, 3);
    }
    function npcMake(){ const p = P(), ks = KIND_IDS.slice().sort(() => Math.random() - .5), cs = PET_COLORS.filter(c => c !== p.c).sort(() => Math.random() - .5);
      return [0, 1].map(i => { const e = document.createElement("img"); e.className = "mpNpc"; room.appendChild(e);
        return { e, k: ks[i], c: cs[i], x: W() + 20 + i * 30, tx: W() * (i ? .7 : .52), f: "normal", hop: 0, key: "" }; }); }
    function npcDraw(){ const cs = CS() * .84, g = G();
      pz.npc.forEach((n, i) => { if(Math.abs(n.tx - n.x) > 2) n.x += Math.sign(n.tx - n.x) * 4; const walking = Math.abs(n.tx - n.x) > 2;
        const key = n.k + n.c + n.f + (walking ? "w" : ""); if(n.key !== key){ n.key = key; n.e.src = url(petSvg(n.k, n.c, 3, n.f, 0, walking ? -1 : 0)); }
        if(n.hop) n.hop--; const bob = (walking ? (tick + i) % 4 < 2 : (tick + i * 3) % 10 < 5) ? 0 : 2, jump = n.hop ? Math.round(Math.sin(n.hop / 8 * Math.PI) * 10) : 0;
        n.e.style.width = n.e.style.height = cs + "px"; n.e.style.left = n.x + "px"; n.e.style.top = (g + H() * .1 - cs * .93 + bob - jump) + "px"; }); }
    function npcHeart(n){ const h = item(EMO.heart, n.x + CS() * .3, G() - CS() * .45, 2.4, "mpFloat"); setTimeout(() => h.remove(), 1200); }
    function plazaClear(){ pz.npc.forEach(n => n.e.remove()); pz.npc = []; pz.els.forEach(e => e.remove()); pz.els = []; }
    async function plazaGo(){ closePanel(); const p = P(); if(!p || pz.on || pz.lock) return;
      mode = "plaza"; pz.lock = true; sel = -1; paint(); gt.textContent = ""; SND.walk(); busy = 0; face = "happy";
      pz.tx = W() + 10; await wait(650); SND.whoosh ? SND.whoosh() : beep(900, .08);
      await iris(true, 360); if(!alive) return;
      pz.on = true; hudEl.style.display = "none"; bg(); cx = -CS(); pz.tx = null;
      const hz = item(HEART, W() / 2 - 15, H() * .56 - 15, 6, "mpIrisH"); await wait(280); hz.remove();
      await iris(false, 360); if(!alive) return;
      pz.tx = W() * .12; pz.npc = npcMake();
      const sg = document.createElement("div"); sg.className = "mpPSign"; sg.innerHTML = `<b>配對廣場</b><i></i><i></i>${MATCH_OPEN ? "" : `<u>施工中</u>`}`; scr.appendChild(sg); pz.els.push(sg);
      await wait(700); SND.match(); busy = 30; face = "happy"; emo("note");
      await wait(500); pz.npc.forEach((n, i) => setTimeout(() => { if(pz.on){ n.hop = 8; npcHeart(n); } }, i * 260));
      const hint = document.createElement("div"); hint.className = "mpPHint"; hint.textContent = MATCH_OPEN ? "A 看看　B 配對　C 回家" : "A 看看　B 打招呼　C 回家"; scr.appendChild(hint); pz.els.push(hint); setTimeout(() => hint.classList.add("off"), 4500);
      if(!MATCH_OPEN) gtShow("配對生小貓還在準備中\n先來交新朋友吧！", 2600);
      pz.lock = false; }
    async function plazaLeave(){ if(pz.lock) return; pz.lock = true; SND.walk(); pz.tx = -CS() - 10; await wait(600);
      await iris(true, 320); if(!alive) return;
      plazaClear(); pz.on = false; hudEl.style.display = ""; gt.textContent = ""; bg(); cx = W() / 2 - CS() / 2; pz.tx = null;
      await iris(false, 320); mode = "home"; pz.lock = false; busy = 25; face = "happy"; emo("heart"); paint(); }
    let pzPick = 0;
    function plazaPress(k){ if(pz.lock) return; const p = P();
      if(k === "c") return plazaLeave();
      if(k === "a"){ const n = pz.npc[pzPick++ % pz.npc.length]; if(!n) return; n.hop = 8; n.f = ["happy","love","surprised"][Math.random() * 3 | 0]; npcHeart(n); SND.happy(); setTimeout(() => { n.f = "normal"; }, 1400);
        gtShow(`${kindName(n.k)}${isBase(n.k) ? "・" + (CNAME_PET[n.c] || "") : ""}\n住在別的小窩`, 1600); return; }
      if(k === "b"){ if(MATCH_OPEN){ if(stageOf(p, Date.now()) !== 3){ gtShow("長成大貓（還沒變老）\n才能配對", 1800); return; } plazaLeaveTo(plazaPage); return; }
        const n = pz.npc.reduce((a, b) => Math.abs(b.x - cx) < Math.abs(a.x - cx) ? b : a, pz.npc[0]); if(!n) return;
        busy = 30; face = "love"; emo("heart"); n.f = "love"; n.hop = 8; npcHeart(n); SND.match(); setTimeout(() => { n.f = "normal"; }, 1500);
        if(p.hap < 4 && Date.now() - (pz.hapAt || 0) > 10 * MIN){ pz.hapAt = Date.now(); p.hap = Math.min(4, p.hap + 1); p.cp = 0; save(); gtShow("交到新朋友！心情＋1", 1800); }
        else gtShow("跟新朋友打招呼～", 1400); } }
    function plazaLeaveTo(fn){ plazaClear(); pz.on = false; hudEl.style.display = ""; bg(); cx = W() / 2 - CS() / 2; mode = "home"; fn(); }

    // ---------- 配對廣場 ----------
    const ERR = { not_member:"要先加入小窩", bad_name:"名字不能用", bad_color:"花色不對", not_found:"找不到（可能已經配對了）", self:"不能跟自己配對", dup:"已經送過邀請了", too_many:"今天送太多邀請了，明天再試", not_listed:"要先登記自己的貓", done:"已經處理過了", bad_kind:"品種資料不對，請重新整理", no_more:"今天換不了了，明天再來" };
    const rpcErr = e => /mpet_|function/i.test(String(e && e.message || e)) ? "配對廣場還在準備中，等站長更新資料庫" : "連不上伺服器，等一下再試";
    async function call(fn, args){ try{ const r = await ctx.rpc(fn, args || {}); if(r && r.error){ ctx.toast(ERR[r.error] || "沒有成功"); return null; } return r || {}; }catch(e){ ctx.toast(rpcErr(e)); return null; } }
    // 回喵星：說再見 → 放進貓咪村（喵星），可以再拿一顆蛋
    async function farewell(){ const p = P(); if(!p || !p.dead) return; SND.bye();
      S.album.push({ n: p.n || "小喵", k: p.k, c: p.c, g: p.g, why: p.old ? "壽終正寢" : "回喵星了", dead: 1, old: p.old ? 1 : 0, d: Math.floor(((p.deadAt || Date.now()) - p.born) / DAY), at: Date.now() }); S.album = S.album.slice(-20);
      S.pet = null; if(away){ away.remove(); away = null; } drawCat.key = ""; await unpost(true);
      if(S.kid){ kidPromote(); bg(); hud(); paint(); save(true); gtShow(`${S.pet.n || "小貓"} 會好好長大的`, 3000); return; }
      bg(); hud(); paint(); save(true);
      gtShow(S.egg ? "按 B 孵新的蛋" : "按 B 拿一顆新的蛋", 4000); }
    // 小貓變成主角（大貓去貓咪村或回喵星）：照小貓自己的年紀，需求從健康開始
    function kidPromote(from){ const k = S.kid; if(!k) return; const np = newPet(k.c, k.g, k.par, k.k);
      Object.assign(np, { n: k.n || "小喵", born: k.born, id: k.id || np.id, lt: Date.now() });
      if(from){ ["hun","hap","cln","w","lo","place","sl","tir"].forEach(x => { if(from[x] != null) np[x] = from[x]; }); }
      S.pet = np; S.kid = null; kidX = null; drawCat.key = ""; cx = W() / 2 - CS() / 2; lastStage = stageOf(np, Date.now()); }
    // 送其中一隻去貓咪村（keepKid＝留小貓）
    async function kidChoose(keepKid){ const p = P(), k = S.kid; if(!p || !k) return;
      if(keepKid){ S.album.push({ n: p.n || "小喵", k: p.k, c: p.c, g: p.g, why: "去貓咪村生活了", at: Date.now() }); kidPromote(p); }
      else { S.album.push({ n: k.n || "小喵", k: k.k, c: k.c, g: k.g, why: "長大去貓咪村生活了", at: Date.now() }); S.kid = null; kidX = null; }
      S.album = S.album.slice(-20); await unpost(true); SND.egg(); bg(); hud(); paint(); save(true); }
    function kidAskOpen(){ const p = P(), k = S.kid; if(!p || !k) return; k.ask = Date.now(); save();
      const big = stageOf({ born: k.born }, Date.now()) >= 3;
      panelOpen(big ? "小貓長大了！留哪一隻？" : "要讓誰去貓咪村？", [
        { n:`留 ${p.n || "大貓"}`, d:`${k.n || "小貓"} 去貓咪村`, keep: 0 },
        { n:`留 ${k.n || "小貓"}`, d:`${p.n || "大貓"} 去貓咪村`, keep: 1 },
        { n: big ? "先不要決定" : "再想想", d: big ? "兩隻都在時不能配對" : "" }], o => { closePanel(); if(o.keep == null) return;
        const who = o.keep ? (p.n || "大貓") : (k.n || "小貓");
        panelOpen(`真的要讓 ${who} 去貓咪村嗎？`, [{ n:"確定", d:"去了就回不來喔" }, { n:"不要", d:"" }], a => { closePanel(); if(a.n === "確定") kidChoose(!!o.keep); }, kidAskOpen); }, playMenu); }
    async function unpost(quiet){ try{ await ctx.rpc("mpet_unpost", {}); }catch(e){ if(!quiet) ctx.toast(rpcErr(e)); } }
    let IB = null;
    async function matchMenu(){ const p = P(), now = Date.now();
      if(stageOf(p, now) < 3){ closePanel(); gtShow("長成大貓（3 天）\n才能去配對廣場", 2200); return; }
      if(stageOf(p, now) === 4){ closePanel(); gtShow("老貓了，不能配對了\n好好陪牠過老年生活吧", 2200); return; }
      gt.textContent = "讀取中…"; const ib = await call("mpet_inbox"); gt.textContent = ""; if(!alive || !ib) { closePanel(); return; } IB = ib;
      const wait = now - p.lastBreed < BREED_GAP;
      const L = [];
      if(ib.eggs && ib.eggs.length) L.push({ n:`領蛋`, d:`${ib.eggs.length} 顆`, ic:{ r:["..KKKK..",".KAAAAK.","KAABAAAK","KAAAAABK","KABAAAAK",".KAAAAK.","..KKKK.."], p:{K, A:"#fff3e6", B:"#f39a3c"} }, f: claimMenu });
      if(ib.ins && ib.ins.length) L.push({ n:"收到的邀請", d:`${ib.ins.length} 個`, ic:MI.stat, f: inMenu });
      if(wait) L.push({ n:"休息中", d:`${Math.ceil((BREED_GAP - (now - p.lastBreed)) / HR)} 小時後`, ic:EMO.moon, f: () => gtShow("生完蛋要休息 3 天", 1800) });
      else if(ib.mine) L.push({ n:"取消登記", d:"登記中", ic:MI.disc, f: async () => { await unpost(); matchMenu(); } });
      else L.push({ n:"登記我的貓", d:"讓別人找到", ic:MI.stat, f: async () => { if(await call("mpet_post", { p_name: p.n || "小喵", p_color: p.c, p_kind: p.k, p_gen: p.g })){ ctx.toast("登記好了！別的小窩看得到牠"); SND.match(); } matchMenu(); } });
      if(!wait) L.push({ n:"找對象", d:"", ic:TREE, f: findMenu });
      if(ib.outs && ib.outs.length) L.push({ n:"送出的邀請", d:`${ib.outs.length} 個`, ic:NOTE, f: outMenu });
      panelOpen("配對廣場", L, o => o.f(), playMenu); }
    async function findMenu(){ gt.textContent = "讀取中…"; const list = await call("mpet_list"); gt.textContent = ""; if(!alive || !list) return;
      if(!IB || !IB.mine){ ctx.toast("先「登記我的貓」，才能送邀請"); }
      panelOpen("找對象", (Array.isArray(list) ? list : []).map(x => ({ n: x.name, d: `第${x.gen}代`, ic: sp(x.color, "happy", x.kind), x })), async o => {
        if(!IB || !IB.mine){ ctx.toast("先「登記我的貓」，才能送邀請"); return; }
        if(await call("mpet_propose", { p_id: o.x.id })){ ctx.toast(`送出邀請給「${o.x.name}」了`); SND.match(); }
      }, matchMenu); }
    function inMenu(){ panelOpen("收到的邀請", (IB.ins || []).map(x => ({ n: x.pet.name, d: `第${x.pet.gen}代`, ic: sp(x.pet.color, "love", x.pet.kind), x })), o => {
      panelOpen(`和「${o.x.pet.name}」配對？`, [{ n:"答應", d:"兩邊各得到一顆蛋" }, { n:"拒絕", d:"" }], async a => {
        const r = await call("mpet_answer", { p_id: o.x.id, p_ok: a.n === "答應" }); if(!r) return;
        if(a.n === "答應"){ P().lastBreed = Date.now(); save(); busy = 60; face = "love"; emo("heart", 2500); ctx.toast("配對成功！到「領蛋」把蛋帶回家"); }
        matchMenu(); }, matchMenu); }, matchMenu); }
    function outMenu(){ panelOpen("送出的邀請", (IB.outs || []).map(x => ({ n: x.pet.name, d: x.st === "no" ? "被拒絕了" : "等回覆", ic: sp(x.pet.color, x.st === "no" ? "cry" : "normal", x.pet.kind), x })), o => {
      if(o.x.st !== "wait") return; panelOpen(`收回給「${o.x.pet.name}」的邀請？`, [{ n:"收回" }, { n:"不要" }], async a => { if(a.n === "收回") await call("mpet_cancel", { p_id: o.x.id }); matchMenu(); }, matchMenu); }, matchMenu); }
    function claimMenu(){ panelOpen("領蛋", (IB.eggs || []).map(x => ({ n: `和${x.partner.name}的蛋`, d: `第${x.gen}代`, ic: eggArt(x.egg), x })), async o => {
      if(S.egg){ ctx.toast("已經有一顆蛋了，先到「玩耍」把它孵掉"); return; }
      const r = await call("mpet_claim", { p_id: o.x.id }); if(!r) return;
      S.egg = { k: r.kind, c: r.egg, g: r.gen || 2, par: [P().n || "小喵", (r.partner && r.partner.name) || "？"] }; P().lastBreed = Math.max(P().lastBreed, Date.now()); save(true);
      ctx.toast("領到蛋了！到「玩耍」→「孵新的蛋」"); SND.egg(); matchMenu(); }, matchMenu); }

    // ---------- 整頁配對廣場（12/22 上線，設計照 docs/mpet_breeds/plaza_body.html）----------
    const PZ = { tab:"plaza", ib:null, draw:null, left:3, sent:new Set(), o:null, npc:null };   // npc：常駐小貓（12/24，update_136）
    const pzImg = (k, f, c) => url(petSvg(kind0(k), c || "orange", 3, f || "normal"));
    const kind0 = k => kindOk(k) ? k : "mochi";
    const pzEsc = v => ctx.esc(String(v == null ? "" : v));
    const pzCan = () => { const p = P(), now = Date.now(); if(!p || p.dead) return "還沒有貓"; if(p.away) return "牠離家出走了"; const st = stageOf(p, now);
      if(st < 3) return "長成大貓（3 天）才能配對"; if(st === 4) return "老貓不能配對了";
      if(S.kid){ const kb = stageOf({ born: S.kid.born }, now) >= 3; return kb ? "小貓長大了，先選好要留哪一隻才能再配對" : `正在帶小貓，小貓長大（${Math.max(1, Math.ceil((S.kid.born + 3 * DAY - now) / HR))} 小時後）才能再配對`; }
      if(S.egg) return "有一顆蛋還沒孵，先回寵物機把它孵出來"; if(now - p.lastBreed < BREED_GAP) return `剛生完蛋，${Math.ceil((BREED_GAP - (now - p.lastBreed)) / HR)} 小時後才能再配對`; return ""; };
    const kidBig = () => !!(S.kid && P() && !P().dead && stageOf({ born: S.kid.born }, Date.now()) >= 3);
    const pzNew = (k, a, b) => { const co = x => { const r = kindParse(x); return r && r.q.coat; }; const c = co(k); return !!c && c !== co(a) && c !== co(b); };
    // 12/29 使用者回報：換成小貓當主角後，配對還是用第一代。登記和收到的邀請都記著「當時那隻貓」→ 換貓以前的都不算
    const pzSwapAt = () => { const p = P(); return Math.max(p && !p.par ? +p.born || 0 : 0, ...(S.album || []).filter(a => a.dead || a.why === "去貓咪村生活了").map(a => +a.at || 0)); };
    const pzOld = x => { const t = Date.parse(x && x.at); return isFinite(t) && t < pzSwapAt(); };
    async function pzFix(ib){ const p = P(), m = ib.mine;
      const old = (ib.ins || []).filter(pzOld); if(old.length){ ib.ins = ib.ins.filter(x => !pzOld(x)); old.forEach(x => { ctx.rpc("mpet_answer", { p_id: x.id, p_ok: false }).catch(() => {}); }); }
      if(!m) return; const n = (p && p.n) || "小喵"; if(p && !p.dead && m.kind === p.k && m.color === p.c && +m.gen === +p.g && m.name === n) return;
      let ok = null; if(p && !pzCan()) try{ ok = await ctx.rpc("mpet_post", { p_name: n, p_color: p.c, p_kind: p.k, p_gen: p.g }); }catch(e){}
      if(ok && ok.ok) ib.mine = Object.assign({}, m, { name: n, color: p.c, kind: p.k, gen: p.g }); else { await unpost(true); ib.mine = null; } }
    async function pzBadge(){ const e = el.querySelector("#mpPzN"); if(!e) return; let ib = null; try{ ib = await ctx.rpc("mpet_inbox", {}); }catch(x){}
      const n = ib && !ib.error ? (ib.ins || []).filter(x => !pzOld(x)).length + (ib.eggs || []).length : 0; e.hidden = !n; e.textContent = n > 9 ? "9+" : n; }
    async function plazaPage(){
      if(PZ.o) return; const o = document.createElement("div"); o.className = "mpz"; PZ.o = o; document.body.appendChild(o); document.body.classList.add("mpzOn");
      o.innerHTML = `<div class="mpzSky"><div class="mpzHd"><button class="mpzBk" data-x>◀ 回寵物機</button><h2>配對廣場<small>找別的小窩的貓，一起生小貓</small></h2></div>
        <div class="mpzSign"><i></i><span>今天的緣分在這裡</span><i></i></div><div class="mpzGround"></div></div>
        <div class="mpzWrap"><div class="mpzMe" id="pzMe"></div><div class="mpzTabs"><button data-t="plaza">逛廣場</button><button data-t="inv">邀請<em id="pzInv"></em></button><button data-t="egg">蛋<em id="pzEgg"></em></button></div><div id="pzPane"><p class="mpzEmpty">讀取中…</p></div></div>
        <div class="mpzMask" id="pzMask"><div class="mpzMd" id="pzMd"></div></div>`;
      o.querySelector("[data-x]").onclick = plazaClose;
      o.querySelectorAll(".mpzTabs button").forEach(b => b.onclick = () => { PZ.tab = b.dataset.t; pzPaint(); });
      o.querySelector("#pzMask").onclick = e => { if(e.target.id === "pzMask") pzMd(false); };
      await pzLoad(); }
    function plazaClose(){ if(!PZ.o) return; PZ.o.remove(); PZ.o = null; document.body.classList.remove("mpzOn"); hud(); paint(); pzBadge(); }
    async function pzLoad(drawNew){ const ib = await call("mpet_inbox"); if(!PZ.o) return; if(ib) await pzFix(ib); if(!PZ.o) return; PZ.ib = ib || { ins:[], outs:[], eggs:[] };
      if(!PZ.draw || drawNew != null){ const d = await call("mpet_draw", { p_new: !!drawNew }); if(!PZ.o) return; if(d){ PZ.draw = Array.isArray(d.cats) ? d.cats : []; PZ.left = +d.left || 0; } else if(!PZ.draw) PZ.draw = []; }
      if(!PZ.npc){ try{ const r = await ctx.rpc("mpet_npcs", {}); PZ.npc = Array.isArray(r) ? r : []; }catch(e){ PZ.npc = []; } if(!PZ.o) return; }   // 後端還沒跑 136 就不顯示
      pzPaint(); }
    function pzMd(on, html){ const m = PZ.o && PZ.o.querySelector("#pzMask"); if(!m) return; if(html != null) m.querySelector("#pzMd").innerHTML = html; m.classList.toggle("on", !!on); }
    function pzPaint(){ const o = PZ.o; if(!o) return; const p = P(), ib = PZ.ib || {}, mine = ib.mine, why = pzCan();
      o.querySelector("#pzMe").innerHTML = p && !p.dead ? `<img src="${pzImg(p.k, "happy", p.c)}" alt=""><div><b>${pzEsc(p.n || "小喵")}</b><span>${pzEsc(kindName(p.k))}・第 ${p.g} 代<br>${why ? pzEsc(why) : mine ? "在廣場上，別的小窩看得到" : "沒有登記，別人看不到"}</span>${kidBig() ? `<button class="mpzBtn" id="pzKid" style="display:block">選要留哪一隻</button>` : ""}</div>${why ? "" : `<div class="mpzTg"><button class="mpzSw ${mine ? "on" : ""}" id="pzSw" aria-label="登記到廣場"></button>${mine ? "登記中" : "沒登記"}</div>`}`
        : `<div><b>還沒有貓</b><span>回寵物機孵一顆蛋吧</span></div>`;
      const sw = o.querySelector("#pzSw"); if(sw) sw.onclick = pzToggle;
      const kb = o.querySelector("#pzKid"); if(kb) kb.onclick = () => { plazaClose(); if(mode === "plaza") plazaLeaveTo(kidAskOpen); else kidAskOpen(); };
      const ni = (ib.ins || []).length, ne = (ib.eggs || []).length, setN = (id, n) => { const e = o.querySelector(id); e.textContent = n || ""; e.style.display = n ? "" : "none"; };
      setN("#pzInv", ni); setN("#pzEgg", ne);
      o.querySelectorAll(".mpzTabs button").forEach(b => b.classList.toggle("on", b.dataset.t === PZ.tab));
      const pane = o.querySelector("#pzPane");
      if(PZ.tab === "plaza"){ const L = PZ.draw || [], outN = new Set((ib.outs || []).filter(x => x.st === "wait").map(x => x.pet && x.pet.name));
        pane.innerHTML = `<div class="mpzDrawH"><span>今天的緣分</span><button id="pzRe" ${PZ.left ? "" : "disabled"}>換一批<small>今天還能換 ${PZ.left} 次</small></button></div>
          ${L.length ? `<div class="mpzCards">${L.map((c, i) => { const sent = PZ.sent.has(c.id) || outN.has(c.name); return `<div class="mpzCd" style="animation-delay:${i * .12}s"><span class="g">第 ${+c.gen || 1} 代</span><img src="${pzImg(c.kind, "normal", c.color)}" alt=""><b>${pzEsc(c.name)}</b><div class="k">${pzEsc(kindName(kind0(c.kind)))}</div><button data-i="${i}" class="${sent ? "sent" : ""}">${sent ? "等回覆" : "看看配對"}</button></div>`; }).join("")}</div>`
            : `<p class="mpzEmpty">廣場上現在沒有別的小窩的貓<br>${(PZ.npc || []).length ? "可以先找下面的常駐小貓配對" : "晚一點再來看看，或先把自己的貓登記上去"}</p>`}
          ${(PZ.npc || []).length ? `<div class="mpzDrawH npc"><span>常駐的小貓</span></div><p class="mpzNpcH">牠們一直住在廣場上，送邀請會<b>馬上答應</b>，沒遇到別人也能配對</p>
            <div class="mpzCards npc">${PZ.npc.map((c, i) => `<div class="mpzCd"><span class="g">常駐</span><img src="${pzImg(c.kind, "happy", c.color)}" alt=""><b>${pzEsc(c.name)}</b><div class="k">${pzEsc(kindName(kind0(c.kind)))}</div><button data-n="${i}">看看配對</button></div>`).join("")}</div>` : ""}
          <p class="mpzHint">每次隨機遇到 3 隻廣場上的貓，一天可以換 3 批。被邀請滿 3 次的貓今天不會再出現，讓每隻貓都有機會。</p>`;
        const re = pane.querySelector("#pzRe"); if(re) re.onclick = async () => { if(!PZ.left) return; re.disabled = true; await pzLoad(true); };
        pane.querySelectorAll(".mpzCd button[data-n]").forEach(b => b.onclick = () => pzPreview(PZ.npc[+b.dataset.n]));
        pane.querySelectorAll(".mpzCd button[data-i]").forEach(b => b.onclick = () => { const c = L[+b.dataset.i]; if(b.classList.contains("sent")){ ctx.toast("已經送出邀請，等牠回覆"); return; } pzPreview(c); });
      } else if(PZ.tab === "inv"){
        const ins = ib.ins || [], outs = ib.outs || [];
        pane.innerHTML = `<h4 class="mpzH4">收到的邀請</h4><div class="mpzList">${ins.length ? ins.map((x, i) => `<div class="mpzIt"><img src="${pzImg(x.pet.kind, "love", x.pet.color)}" alt=""><div><b>${pzEsc(x.pet.name)} 想跟你的貓生小貓</b><span>${pzEsc(kindName(kind0(x.pet.kind)))}・第 ${+x.pet.gen || 1} 代</span></div><div class="act"><button data-pv="${i}">看看</button></div></div>`).join("") : `<div class="mpzEmpty">還沒有人邀請</div>`}</div>
          <h4 class="mpzH4">我送出的</h4><div class="mpzList">${outs.length ? outs.map((x, i) => `<div class="mpzIt"><img src="${pzImg(x.pet.kind, x.st === "no" ? "cry" : "normal", x.pet.color)}" alt=""><div><b>${pzEsc(x.pet.name)}</b><span>${pzEsc(kindName(kind0(x.pet.kind)))}・${x.st === "no" ? "被拒絕了" : "等對方回覆"}</span></div>${x.st === "wait" ? `<div class="act"><button data-cc="${i}">收回</button></div>` : ""}</div>`).join("") : `<div class="mpzEmpty">還沒有送出邀請</div>`}</div>`;
        pane.querySelectorAll("[data-pv]").forEach(b => b.onclick = () => pzPreview(ins[+b.dataset.pv].pet, ins[+b.dataset.pv]));
        pane.querySelectorAll("[data-cc]").forEach(b => b.onclick = async () => { const x = outs[+b.dataset.cc]; b.disabled = true; if(await call("mpet_cancel", { p_id: x.id })){ ctx.toast("收回了"); } pzLoad(); });
      } else {
        const eggs = ib.eggs || [];
        pane.innerHTML = `<div class="mpzList">${eggs.length ? eggs.map((x, i) => `<div class="mpzIt"><div class="mpzEggI">${eggArt(x.egg)}</div><div><b>跟 ${pzEsc(x.partner && x.partner.name)} 生的蛋</b><span>領了之後回寵物機孵化，孵出來才知道是什麼品種！</span></div><div class="act"><button class="y" data-eg="${i}">領蛋</button></div></div>`).join("") : `<div class="mpzEmpty">還沒有蛋<br>配對成功後，兩邊都會拿到一顆蛋</div>`}</div>`;
        pane.querySelectorAll("[data-eg]").forEach(b => b.onclick = async () => { const x = eggs[+b.dataset.eg];
          if(S.egg){ ctx.toast("已經有一顆蛋在等孵化了，先回寵物機把它孵掉"); return; } b.disabled = true;
          const r = await call("mpet_claim", { p_id: x.id }); if(!r){ b.disabled = false; return; }
          S.egg = { k: kindOk(r.kind) ? r.kind : "mochi", c: r.egg, g: r.gen || 2, par: [(P() && P().n) || "小喵", (r.partner && r.partner.name) || "？"] }; if(P()) P().lastBreed = Math.max(P().lastBreed || 0, Date.now()); save(true); SND.egg();
          pzMd(true, `<h3>領到蛋了！</h3><div class="mpzBigEgg">${eggArt(r.egg)}</div><p class="mpzNote">回寵物機，到「玩耍」→「孵新的蛋」<br>孵出來才知道是什麼品種喔</p><div class="mpzRow"><button class="mpzBtn sub" id="pzStay">留在廣場</button><button class="mpzBtn" id="pzHome">回寵物機</button></div>`);
          PZ.o.querySelector("#pzStay").onclick = () => { pzMd(false); pzLoad(); }; PZ.o.querySelector("#pzHome").onclick = () => { pzMd(false); plazaClose(); }; });
      } }
    async function pzToggle(){ const p = P(), ib = PZ.ib || {}; if(pzCan()) return;
      if(ib.mine){ await unpost(); ctx.toast("取消登記了"); }
      else if(await call("mpet_post", { p_name: p.n || "小喵", p_color: p.c, p_kind: p.k, p_gen: p.g })){ ctx.toast("登記到廣場了！別的小窩看得到牠"); SND.match(); }
      pzLoad(); }
    // 12/22 站長：不公開會生出什麼品種，讓大家自己試；只提示「有機會配出新品種」
    const pzHasNew = (a, b) => { try{ return window.MB.eggOutcomes(a, b).some(x => pzNew(x.kind, a, b)); }catch(e){ return false; } };
    function pzOutsHtml(a, ac, b, bc){ let L = []; try{ L = window.MB.eggOutcomes(a, b); }catch(e){}
      return L.map(x => { const col = x.kind === a ? ac : x.kind === b ? bc : ac, bl = (() => { try{ return (window.MB.kindBlood(window.MB.splitCol(x.kind).k) || "").split("・")[1] || ""; }catch(e){ return ""; } })();
        return `<div class="${pzNew(x.kind, a, b) ? "new" : ""}"><img src="${pzImg(x.kind, "happy", col)}" alt="">${pzEsc(kindName(kind0(x.kind)))}${bl ? `<small>${pzEsc(bl)}</small>` : ""}<i>${Math.round(x.p * 1000) / 10}%</i></div>`; }).join(""); }
    function pzPreview(c, inv){ const p = P(), why = pzCan(); if(!p || p.dead){ ctx.toast("還沒有貓"); return; }
      pzMd(true, `<h3>${inv ? `${pzEsc(c.name)} 想跟 ${pzEsc(p.n || "小喵")} 生小貓` : "看看配對"}</h3>
        <div class="mpzPair"><div><img src="${pzImg(p.k, "love", p.c)}" alt=""><br>${pzEsc(p.n || "小喵")}<br><small>${pzEsc(kindName(p.k))}</small></div><span class="x">${bm(HEARTI.r, HEARTI.p)}</span><div><img src="${pzImg(c.kind, "love", c.color)}" alt=""><br>${pzEsc(c.name)}<br><small>${pzEsc(kindName(kind0(c.kind)))}</small></div></div>
        <div class="mpzMyst">${eggArt(p.c)}<div><b>會生出什麼小貓呢？</b><span>孵出來才知道！${pzHasNew(p.k, kind0(c.kind)) ? `<br><em>這一對有機會配出新品種喔</em>` : ""}</span></div></div>
        ${why ? `<p class="mpzWhy">${pzEsc(why)}</p>` : ""}
        <div class="mpzRow"><button class="mpzBtn sub" id="pzNo">${inv ? "拒絕" : "再想想"}</button><button class="mpzBtn" id="pzGo" ${why ? "disabled" : ""}>${inv ? "答應" : c.npc ? "跟牠配對" : "送出邀請"}</button></div>${inv ? `<p class="mpzNote">答應後兩邊各得到一顆蛋，3 天內不能再配對</p>` : c.npc ? `<p class="mpzNote">常駐小貓會馬上答應，蛋會出現在「蛋」分頁；配完 3 天內不能再配對</p>` : ""}`);
      PZ.o.querySelector("#pzNo").onclick = async () => { pzMd(false); if(inv){ if(await call("mpet_answer", { p_id: inv.id, p_ok: false })) ctx.toast("拒絕了"); pzLoad(); } };
      PZ.o.querySelector("#pzGo").onclick = async e => { if(why) return; e.currentTarget.disabled = true;
        if(inv){ const r = await call("mpet_answer", { p_id: inv.id, p_ok: true }); pzMd(false); if(!r){ pzLoad(); return; }
          P().lastBreed = Date.now(); save(true); busy = 60; face = "love"; emo("heart", 2500); SND.match(); ctx.toast("配對成功！到「蛋」把蛋帶回家"); PZ.tab = "egg"; pzLoad(); return; }
        if(!(PZ.ib && PZ.ib.mine)){ if(!(await call("mpet_post", { p_name: p.n || "小喵", p_color: p.c, p_kind: p.k, p_gen: p.g }))){ pzMd(false); return; } ctx.toast("也幫你把貓登記到廣場了"); }
        const r = await call("mpet_propose", { p_id: c.id }); pzMd(false); if(!r){ pzLoad(); return; }
        if(r.npc){ P().lastBreed = Date.now(); save(true); busy = 60; face = "love"; emo("heart", 2500); SND.match(); ctx.toast(`${c.name} 答應了！到「蛋」把蛋帶回家`); PZ.tab = "egg"; pzLoad(); return; }
        PZ.sent.add(c.id); SND.match(); ctx.toast(`送出邀請給「${c.name}」了，等牠回覆`); pzLoad(); }; }

    // ---------- 說明書 ----------
    function manual(){
      const ic = id => `<i class="mpMI">${bm(MI[id].r, MI[id].p)}</i>`, cat = (c, k, kind, st) => `<img src="${url(petSvg(kind || "mochi", c, st || 3, k))}" alt="">`;
      const btn = (l, t) => `<div class="mpMB"><span class="b">${l}</span><span>${t}</span></div>`;
      const PG = [
        { t:"歡迎來到 MEOW PET", h:`<div class="mpMHero">${cat("orange","happy","star")}</div><p>這是一台可以帶著走的寵物機！<br>從一顆蛋開始，<b>照真的時間</b>把小貓養大。</p><div class="mpMSteps"><span>${eggArt("orange")}<small>蛋</small></span><em>→</em><span>${cat("orange","normal","mochi",1)}<small>小小貓<br>5 分鐘</small></span><em>→</em><span>${cat("orange","happy","mochi",2)}<small>小貓<br>1 天</small></span><em>→</em><span>${cat("orange","love","mochi",3)}<small>大貓<br>3 天</small></span><em>→</em><span>${cat("orange","happy","mochi",4)}<small>老貓<br>21 天</small></span></div><p class="s">蛋裡會孵出 4 種品種之一：</p><div class="mpMKinds">${KIND_IDS.map((k, i) => `<span>${cat(["orange","white","calico","gray"][i], "happy", k)}<small>${KINDS[k][0]}</small></span>`).join("")}</div>` },
        { t:"三顆按鈕", h:`${btn("A","換下一個圖示")}${btn("B","確定（沒選圖示時看時間）")}${btn("C","取消、返回")}<p class="s">螢幕上的圖示不能用點的，<br>跟真的寵物機一樣只用按鈕喔！</p>` },
        { t:"上面的圖示", h:`<div class="mpMI2">${ic("food")}<span><b>吃東西</b>肚子餓了就餵牠</span></div><div class="mpMI2">${ic("light")}<span><b>開燈／關燈</b>晚上睡覺要關燈，早上會自己開；晚上開燈＝叫醒牠陪玩；白天關燈＝睡午覺</span></div><div class="mpMI2">${ic("play")}<span><b>玩耍</b>小遊戲、散步、換裝、商店</span></div><div class="mpMI2">${ic("med")}<span><b>打針</b>生病的時候用，生病時不能玩遊戲</span></div>` },
        { t:"下面的圖示", h:`<div class="mpMI2">${ic("toilet")}<span><b>清便便</b>便便要沖掉</span></div><div class="mpMI2">${ic("bath")}<span><b>洗澡</b>身上冒臭臭線就幫牠洗</span></div><div class="mpMI2">${ic("stat")}<span><b>狀態</b>按 A 一頁一頁看</span></div><div class="mpMI2">${ic("disc")}<span><b>管教</b>牠亂叫的時候才罵，沒亂叫就罵牠會傷心</span></div>` },
        { t:"小貓在想什麼？", h:`<p>小貓不會說話，頭上會冒出小泡泡：</p><div class="mpMEmo">${[["heart","開心"],["note","好玩"],["star","好棒"],["moon","在睡覺"],["food","肚子餓"],["bath","想洗澡"],["sick","不舒服"],["excl","亂叫"],["angry","生氣"],["no","不要"]].map(([k, t]) => `<span>${bm(EMO[k].r, EMO[k].p)}<small>${t}</small></span>`).join("")}</div>` },
        { t:"要好好照顧喔", h:`<div class="mpMWarn">${cat("orange","cry","chibi")}<p>這些情況放太久，<br>小貓會<b>生病</b>：<br>・肚子空空 6 小時<br>・便便 3 坨放 2 小時<br>・髒髒 6 小時</p></div><p class="s">生病 <b>12 小時</b>沒打針，牠會<b>回喵星</b>（死掉），<br>住進「貓咪村・喵星」，再拿新的蛋重新開始。</p><p class="s">心情 0 格超過 <b>12 小時</b>，牠會<b>離家出走</b>。<br>到「玩耍」→「去找小貓」找回來，<br>離開越久越好找。</p>` },
        { t:"變老和壽命", h:`<div class="mpMWarn">${cat("orange","happy","mochi",4)}<p>小貓 <b>21 天</b>會變成<b>老貓</b>，<br>戴上毛線帽。<br>老貓不能配對了。</p></div><p class="s">大約 <b>30 天</b>，老貓會安詳地<b>回喵星</b>，<br>住進「貓咪村・喵星」。</p><p class="s">每天照顧得好（不餓、開心、乾淨），<br>最多可以<b>多活 5 天</b>；<br>常生病、常餓肚子會少活幾天。<br>「狀態」可以看「照顧」好不好。</p>` },
        { t:"貓咪村・喵星", h:`<div class="mpMSteps"><span>${cat("orange","happy","mochi")}<small>貓咪村</small></span><span><img src="${url(angelSvg("chibi","white"))}" style="width:44px;height:44px;image-rendering:pixelated" alt=""><small>喵星</small></span></div><p class="s"><b>貓咪村</b>：讓貓去貓咪村、孵新的蛋、小貓長大選了留哪一隻，換下來的貓會搬到這裡快樂生活。</p><p class="s"><b>喵星</b>：生病太久或老了回喵星的貓，會變成小天使住在這裡。</p><p class="s">想看牠們：按寵物機下面的<b>「貓咪村」</b>按鈕，或「玩耍」→<b>「貓咪村・喵星」</b>。最多記得最近 20 隻。</p>` },
        { t:"晚上睡覺", h:`<div class="mpMWarn">${cat("orange","sleep","mochi")}<p><b>晚上 10 點到早上 8 點</b><br>小貓在睡覺，<br>不會餓也不會髒。</p></div><p class="s">記得幫牠<b>關燈</b>。沒關燈、半夜一直開燈吵醒牠，<br>牠會<b>睡不飽</b>：隔天心情掉得比較快，<br>很睏的時候不想玩遊戲、不想出門。</p><p class="s">白天很睏的話，到「玩耍」→「睡午覺」<br>睡 1 小時會比較有精神。</p><p class="s">晚上想玩的話，<b>開燈</b>（或按其他圖示兩次）就能叫醒牠，<br>可以餵東西、玩遊戲。玩完記得<b>關燈</b>讓牠回去睡，<br>叫醒越久，明天越睏喔。</p>` },
        { t:"星星幣", h:`<p>一開始有 <b>100</b> 星星幣。</p><div class="mpMI2">${ic("play")}<span><b>怎麼賺</b>玩小遊戲贏了 +10，帶牠去公園散步 +5（30 分鐘一次）</span></div><div class="mpMI2">${ic("food")}<span><b>怎麼用</b>飯飯、小魚乾免費；罐罐 5 星、小蛋糕 15 星；商店可以買衣服</span></div>` },
        { t:"配對生小貓", h:`<p>大貓（3 天以上、還沒變老）可以到<b>配對廣場</b>，跟別的小窩的貓生小貓！</p><div class="mpMSteps"><span>${cat("calico","love","loaf")}<small>你的貓</small></span><em>＋</em><span>${cat("white","love","fold")}<small>別人的貓</small></span><em>→</em><span>${eggArt("calico")}<small>兩邊各<br>一顆蛋</small></span></div><p class="s">寵物機下面按「配對廣場」：登記你的貓 → 看「今天的緣分」挑一隻送邀請 → 對方答應後到「蛋」領回來孵。</p><p class="s">孵出來的小貓會<b>跟著大貓一起住</b>（最多兩隻），照顧大貓時小貓也一起吃飽、玩開心。小貓長大（3 天）後，選要留哪一隻，另一隻去貓咪村，騰出位置才能再配對。想提早讓大貓去貓咪村，可以在「玩耍」裡選。</p>` },
        { t:"新品種和混血", h:`<p>蛋裡一開始只會孵出 4 種基礎貓。還有<b>好多神秘的品種</b>，要靠配種才配得出來！</p><div class="mpMKinds">${["mochi","chibi","loaf","star"].map((k, i) => `<span>${cat(["orange","white","calico","gray"][i], "happy", k)}<small>${kindName(k)}</small></span>`).join("")}<span><b class="mpMQ">？</b><small>？？？</small></span></div><p class="s">哪兩隻貓配在一起會生出什麼，要自己試試看才知道！品種貓跟基礎貓配，還可能生出<b>混血貓</b>。按「看看配對」時，如果這一對有機會配出新品種，會偷偷提示你。</p>` },
      ];
      let i = 0; const o = document.createElement("div"); o.className = "mpMan"; document.body.appendChild(o);
      const draw = () => { o.innerHTML = `<div class="mpMBk"><div class="mpMHd"><b>MEOW PET 說明書</b><button data-x>✕</button></div><div class="mpMPg"><h3>${PG[i].t}</h3>${PG[i].h}</div><div class="mpMFt"><button data-p ${i ? "" : "disabled"}>上一頁</button><span>${PG.map((_, j) => `<i class="${j === i ? "on" : ""}"></i>`).join("")}</span><button data-n>${i < PG.length - 1 ? "下一頁" : "開始玩！"}</button></div></div>`;
        o.querySelector("[data-x]").onclick = close; o.querySelector("[data-p]").onclick = () => { if(i){ i--; draw(); } }; o.querySelector("[data-n]").onclick = () => { if(i < PG.length - 1){ i++; draw(); } else close(); }; };
      const close = () => { o.remove(); if(!S.man){ S.man = 1; save(); } };
      o.addEventListener("click", e => { if(e.target === o) close(); });
      let sx = null; o.addEventListener("touchstart", e => { sx = e.touches[0].clientX; }, { passive:true }); o.addEventListener("touchend", e => { if(sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if(dx < -50 && i < PG.length - 1){ i++; draw(); } else if(dx > 50 && i){ i--; draw(); } });
      draw(); manual.o = o; }
    el.querySelector("#mpMan").onclick = manual;
    // ---------- 品種圖鑑（12/22）：孵過的才亮，沒孵過的是「？」 ----------
    function dexOpen(){ dexSync(); const o = document.createElement("div"); o.className = "mpMan"; document.body.appendChild(o); manual.o = o;
      const base = ["mochi","chibi","loaf","star"], real = (window.MB && window.MB.real || []).map(r => r.id), got = new Set(S.dex);
      const mixes = S.dex.filter(d => d.includes("+")), have = base.concat(real).filter(k => got.has(k)).length, all = base.length + real.length;
      const mixAll = base.length * real.length || 1, mixN = mixes.filter(d => kindOk(d + "@4b")).length;
      const BN = ["糰子","大眼Q","吐司","星星"], BC = ["orange","white","calico","gray"];
      // 12/23 站長選「家族相簿＋黑影」：一個品種一排（純種＋4 種混血），沒孵到的是黑影
      const pic = (k, col, on) => `<img class="${on ? "" : "sil"}" src="${url(petSvg(k, col || "orange", 3, "happy"))}" alt="">`;
      const fam = r => { const ks = [r].concat(base.map(b => b + "+" + r)), on = ks.map(k => got.has(k)), n = on.filter(Boolean).length;
        return { n, h: `<div class="mpDexF${n ? "" : " no"}"><h5><span>${n ? esc(kindName(r)) : "？？？"}家族</span><i>${n}/5</i></h5><div class="r">${ks.map((k, i) => `<span class="${i ? "" : "pure "}${on[i] ? "on" : ""}">${pic(i ? k + "@4b" : r, "orange", on[i])}</span>`).join("")}</div></div>` }; };
      const fams = real.map(fam), total = have + mixN, totAll = all + mixAll;
      const famHtml = fams.filter(f => f.n).concat(fams.filter(f => !f.n)).map(f => f.h).join("");
      o.innerHTML = `<div class="mpMBk mpDex"><div class="mpMHd"><b>品種圖鑑</b><button data-x>✕</button></div><div class="mpMPg">
        <div class="mpDexN"><b>${total}</b> / ${totAll} 種<i style="width:${Math.round(total / totAll * 100)}%"></i></div>
        <h4>基礎貓</h4><div class="mpDexB">${base.map((k, i) => `<span class="${got.has(k) ? "on" : ""}">${pic(k, BC[i], got.has(k))}<small>${got.has(k) ? esc(kindName(k)) : "？？？"}</small></span>`).join("")}</div>
        <h4>品種家族・${fams.filter(f => f.n).length} / ${real.length} 個家族</h4>
        <div class="mpDexL"><span>純種</span>${BN.map(x => `<span>${x}混血</span>`).join("")}</div>
        ${famHtml}
        <p class="s">孵出來的貓會自動記進圖鑑。哪兩隻配在一起會生出什麼，自己試試看吧！</p></div></div>`;
      const close = () => { o.remove(); manual.o = null; };
      o.querySelector("[data-x]").onclick = close; o.addEventListener("click", e => { if(e.target === o) close(); }); }
    // 12/24 站長：貓咪村和喵星要找得到 → 下面一顆「貓咪村」按鈕，整頁看全部（去貓咪村生活的／回喵星的分開）
    function vilOpen(){ const o = document.createElement("div"); o.className = "mpMan"; document.body.appendChild(o); manual.o = o;
      const all = (S.album || []).slice().reverse(), live = all.filter(a => !a.dead), star = all.filter(a => a.dead);
      const when = a => { if(!a.at) return ""; const d = new Date(a.at + 8*3600e3); return `${d.getUTCMonth()+1}/${d.getUTCDate()}`; };
      const card = (a, dead) => `<span class="${dead ? "dd" : ""}"><img src="${url(dead ? angelSvg(a.k, a.c) : petSvg(a.k, a.c, 3, "happy"))}" alt=""><b>${esc(a.n || "小喵")}</b><small>${dead ? (a.old ? `活了 ${a.d} 天` : "回喵星了") : `${esc(kindName(a.k))}・第 ${a.g || 1} 代`}${when(a) ? `<br>${when(a)}` : ""}</small></span>`;
      o.innerHTML = `<div class="mpMBk mpDex mpVilP"><div class="mpMHd"><b>貓咪村・喵星</b><button data-x>✕</button></div><div class="mpMPg">
        <div class="mpVilH v"><b>貓咪村</b><i>${live.length} 隻</i><small>讓牠去貓咪村、孵新蛋時換下來的貓，都在這裡快樂生活</small></div>
        ${live.length ? `<div class="mpVilG">${live.map(a => card(a, 0)).join("")}</div>` : `<p class="s">還沒有貓住在貓咪村</p>`}
        <div class="mpVilH s"><b>喵星</b><i>${star.length} 隻</i><small>回喵星的貓變成小天使，在星星上看著你</small></div>
        ${star.length ? `<div class="mpVilG st">${star.map(a => card(a, 1)).join("")}</div>` : `<p class="s">還沒有貓回喵星</p>`}
        <p class="s">最多記得最近 20 隻。也可以在狀態頁最後一頁看到喔</p></div></div>`;
      const close = () => { o.remove(); manual.o = null; };
      o.querySelector("[data-x]").onclick = close; o.addEventListener("click", e => { if(e.target === o) close(); }); }
    { const b = el.querySelector("#mpDex"); if(b) b.onclick = () => { SND.b(); dexOpen(); }; }
    { const b = el.querySelector("#mpVil"); if(b) b.onclick = () => { SND.b(); vilOpen(); }; }
    { const b = el.querySelector("#mpPz"); if(b){ b.onclick = () => { SND.b();
        // 12/22 站長：按鈕也要先看小貓走進廣場的動畫（在寵物機裡），到了按 B 再進配對頁；貓不能出門（睡覺、生病、蛋…）才直接開配對頁
        const p = P(), now = Date.now(), canWalk = p && !p.dead && !p.away && !p.sick && (p.sl || 0) < 2 && stageOf(p, now) >= 1 && !asleep(p, now) && mode !== "game" && mode !== "plaza" && !pz.on && !pz.lock;
        if(!canWalk){ plazaPage(); return; }
        try{ egg.scrollIntoView({ block:"center", behavior:"smooth" }); }catch(e){}
        setTimeout(plazaGo, 250); }; pzBadge(); } }

    // ---------- 按鈕 ----------
    function press(k){
      (SND[k] || SND.b)();
      const p = P();
      if(mode === "plaza"){ plazaPress(k); return; }
      if(mode === "game"){ if(gPick){ if(wand) gPick(k); else if(k === "a") gPick(-1); else if(k === "c") gPick(1); } return; }
      if(mode === "stat"){ if(k === "a") statPage((spg + 1) % statPage.n); else if(k === "c"){ panel.classList.remove("on"); mode = "home"; paint(); } return; }
      if(mode === "info"){ if(k === "c" || k === "b"){ if(pBack) pBack(); else { panel.classList.remove("on"); mode = "home"; } } return; }
      if(mode === "panel"){ if(k === "a" && pList.length){ opt = (opt + 1) % pList.length; drawPanel(); } else if(k === "b" && pList.length) pPick(pList[opt]); else if(k === "c"){ const b = pBack; closePanel(); if(b) b(); } return; }
      if(mode === "clock") return;
      if(p && p.dead){ if(k === "b") farewell(); return; }
      if(!p){ if(k === "b"){ const e = S.egg; S.pet = e ? newPet(e.c, e.g, e.par, e.k) : newPet(); S.egg = null; gt.innerHTML = ""; cx = W() / 2 - CS() / 2; bg(); hud(); save(true); ctx.toast("拿到一顆蛋！5 分鐘後會孵出來"); } return; }
      if(k === "a"){ sel = (sel + 1) % 8; paint(); }
      else if(k === "b"){ if(sel < 0){ mode = "clock"; const d = new Date(); gt.classList.add("clk"); gt.textContent = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); setTimeout(() => { gt.textContent = ""; gt.classList.remove("clk"); mode = "home"; }, 1600); } else enter(ALLM[sel]); }
      else { sel = -1; paint(); }
    }
    el.querySelectorAll("[data-b]").forEach(b => b.addEventListener("click", () => press(b.dataset.b)));

    // 第一次孵出來：取名字
    let naming = false;
    async function maybeName(){ const p = P(); if(!p || p.n || naming || stageOf(p, Date.now()) === 0) return; naming = true;
      busy = 60; face = "surprised"; emo("star", 2500); SND.hatch();
      let n = ""; try{ n = await ctx.askText("小貓孵出來了！幫牠取名字", "", 8); }catch(e){}
      n = String(n || "").replace(/[<>&"]/g, "").trim().slice(0, 8) || "小喵"; if(P() === p){ p.n = n; hud(); save(true); } naming = false; }

    // ---------- 主迴圈 ----------
    let lastNight = isNight(Date.now()), lastStage = P() ? stageOf(P(), Date.now()) : -1;
    let lastF = null;
    const loop = setInterval(() => { if(!alive) return; tick++; const p = P(), now = Date.now();
      if(p){ if(sim(p, now)){ hud(); bg(); save(); }
        if(p.place === "park" && !p.away && mode !== "game" && asleep(p, now)){ p.place = "room"; bg(); save(); }   // 12/22 在外面睏了／天黑了就自己回家睡（以前晚上叫不開玩耍，回不了家）
        { const f = { s:p.sick, po:p.poop, a:p.away, d:p.dead, id:p.id }, w = lastF; lastF = f;   // 狀態變了就出聲（第一次不算）
          if(w && w.id === f.id){ if(f.d && !w.d) SND.dead(); else if(f.a && !w.a) SND.away(); else if(f.s && !w.s) SND.sick(); else if(f.po > w.po) SND.poop(); } }
        const st = stageOf(p, now); if(st !== lastStage){ if(st === 4 && lastStage === 3){ unpost(true); gtShow("牠變成老貓了\n戴上毛線帽，不能配對了", 3000); } if(lastStage >= 0 && st > lastStage){ busy = 50; face = "happy"; emo("star", 2500); if(lastStage > 0) SND.grow(); } lastStage = st; hud(); save(); }
        maybeName(); maybeNameKid();
        // 小貓長大了：問一次要留哪一隻（之後一天問一次，也可以在「玩耍」裡選）
        if(S.kid && mode === "home" && !busy && !naming && !kidNaming && !p.dead && stageOf({ born: S.kid.born }, now) >= 3 && now - (S.kid.ask || 0) > DAY && !asleep(p, now)) kidAskOpen();
        const n = isNight(now); if(n !== lastNight){ lastNight = n; bg(); }
        if(!p.away && !p.dead && st > 0 && !n && !napping(p, now) && mode === "home"){
          if(!busy){ cx += dir * 2; if(cx < W() * .1 || cx > W() * .9 - CS()) dir *= -1; if(Math.random() < .02) dir *= -1; }
          if(tick % 600 === 0 && !p.bad && !needy(p) && Math.random() < .35){ p.bad = 1; p.badAt = now; emo("excl", 2200); SND.mischief(); save(); }
          if(p.bad && now - (p.badAt || now) > 30 * MIN) p.bad = 0;
          if(p.sl >= 2 && !busy && tick % 220 === 110){ busy = 24; face = "surprised"; emo("moon", 1600); }   // 12/21 睡不飽：打哈欠
          if(tick % 80 === 0){ if(p.bad) emo("excl"); else if(p.sick) emo("sick"); else if(p.hun <= 1) emo("food"); else if(p.cln <= 1) emo("bath"); else if(p.sl) emo("moon"); if(tick % 240 === 0 && needy(p)) SND.need(); }
        }
      }
      if(mode === "plaza" && p){ if(pz.tx != null && Math.abs(pz.tx - cx) > 3){ dir = Math.sign(pz.tx - cx); cx += dir * 6; } else if(pz.on && !pz.lock){ dir = 1; } if(pz.on) npcDraw(); }
      if(busy) busy--;
      if(wand){ wand.x += wand.v; if(wand.x > 1 || wand.x < 0){ wand.v *= -1; wand.x = clamp(wand.x, 0, 1); } wand.bar.querySelector(".k").style.left = (wand.x * 100) + "%"; }
      drawCat(); drawKid(); fx(); paint();
      if(tick % 150 === 0) flush();
    }, 100);
    window.addEventListener("resize", bg);

    // 讀雲端存檔（比手機新就用雲端的）
    ctx.getState(KEY).then(r => { if(!alive || !r || !r.state) return; const R = norm(r.state);
      if((R.t || 0) > (S.t || 0)){ S = R; try{ localStorage.setItem(LK, JSON.stringify(S)); }catch(e){} applyTheme(); cx = W() / 2 - CS() / 2; lastStage = P() ? stageOf(P(), Date.now()) : -1; bg(); hud(); paint(); } }).catch(() => {});
    requestAnimationFrame(() => { cx = W() / 2 - CS() / 2; bg(); hud(); paint(); drawCat(); });
    setTimeout(() => { if(alive && !S.man && !S.pet) manual(); }, 600);
    if(window.__mock) window.__mpDbg = { snd: SND, S: () => S, sv: petSvg, angel: angelSvg, kindName, kindOk, stat: i => statPage(i), statN: () => statPages().length, hatch: () => hatchEgg(), kidAsk: () => kidAskOpen(), pzCan: () => pzCan(), press: k => press(k), ff: mins => { const p = P(); if(!p) return; p.born -= mins * MIN; p.lt -= mins * MIN; p.lastBreed -= mins * MIN; }, age: mins => { const p = P(); if(!p) return; p.born -= mins * MIN; p.lastBreed -= mins * MIN; }, set: o => Object.assign(P(), o), press, home: () => { panel.classList.remove("on"); mode = "home"; sel = -1; pList = null; paint(); }, opts: () => pList ? pList.map(o => o.n) : null, pick: t => { const i = pList ? pList.findIndex(o => o.n.includes(t)) : -1; if(i < 0) return false; opt = i; drawPanel(); pPick(pList[i]); return true; }, icon: id => { sel = ALLM.indexOf(id); enter(id); }, hud: () => { hud(); bg(); save(); } };

    this._stop = () => { alive = false; plazaClear(); if(manual.o) manual.o.remove(); if(PZ.o){ PZ.o.remove(); PZ.o = null; document.body.classList.remove("mpzOn"); } clearInterval(loop); window.removeEventListener("resize", bg); flush(); };
  },
  unmount(){ if(this._stop) this._stop(); },
});
})();
