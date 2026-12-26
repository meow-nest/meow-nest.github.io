/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// 更多狗狗品種（12/24）：用站長畫的橘橘（柴犬）動作當底，照真的品種換毛色、花紋、耳朵、毛的樣子。
// DogBreeds.list：品種；DogBreeds.make("品種_pp" 或 "品種_ad") 產生跟 dog_art.js 一樣格式的套件（w/h/pal/f/c）。
(function(){
const CH = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const PAD = 10;   // 上面多留幾行給立起來的耳朵
// 底圖（橘橘）每個顏色的用途
const ROLE = { "#5a3b2e":"line", "#eba45f":"coat", "#c9773c":"ear", "#2b1d18":"eye", "#f59aa6":"blush", "#fff3e2":"cream", "#3b2a25":"nose", "#c08466":"mouth", "#d98546":"shade", "#d4914f":"shade2", "#ff8fa3":"tongue", "#ffffff":"white" };
// 立耳（左邊，右邊對稱）：座標是頭頂往上數（y＝-5～0），x 是張眼那格的欄位；L＝外框、E＝耳朵、I＝耳朵裡面
const EAR_UP = [
  [-5, "...L........"],
  [-4, "..LEL......."],
  [-3, "..LIEL......"],
  [-2, ".LIIEL......"],
  [-1, ".LIIEEL....."],
  [ 0, ".LIEEEEL...."],
];
const EAR_BIG = [
  [-6, ".L.........."],
  [-5, ".LEL........"],
  [-4, ".LIEL......."],
  [-3, ".LIIEL......"],
  [-2, "LIIIEEL....."],
  [-1, "LIIIEEEL...."],
  [ 0, "LIIEEEEEL..."],
];
const B = (k, n, d, o) => Object.assign({ k, n, d }, o);
// col：coat 主色、shade 陰影、ear 耳朵、cream 白色部分、line 外框、mark 花紋／眉毛／面罩的顏色、inner 立耳裡面
// f：up 立耳、big 大立耳、brow 眉毛、blaze 額頭白線、face 臉下半白、mask 嘴巴黑面罩、spots 斑點、fluff 蓬蓬毛、curly 捲毛、beard 鬍子、cap 頭頂深色
const LIST = [
  B("akita", "秋田", "大大的秋田犬，白白的嘴邊", { col:{ coat:"#e0915a", shade:"#c9773c", ear:"#c06a32", cream:"#fff6ea", inner:"#f2b48c" }, f:["up","face"], vp:0.9 }),
  B("husky", "哈士奇", "藍灰色的毛，白眉毛超有神", { col:{ coat:"#8a94a6", shade:"#6f7890", ear:"#5d6578", cream:"#ffffff", line:"#3a3946", mark:"#ffffff", inner:"#d9dde6" }, f:["up","face","brow"], vp:0.95 }),
  B("corgi", "柯基", "短腿屁屁，愛笑的柯基", { col:{ coat:"#f0a050", shade:"#d98546", ear:"#d0772f", cream:"#ffffff", inner:"#f7b8a0" }, f:["big","blaze","face"], vp:1.05 }),
  B("pom", "博美", "毛蓬蓬的小橘球", { col:{ coat:"#f5a64a", shade:"#e08f3a", ear:"#e08f3a", cream:"#ffe2b8", inner:"#ffc9a0" }, f:["up","fluff"], vp:1.25 }),
  B("samoyed", "薩摩耶", "白白蓬蓬的微笑天使", { col:{ coat:"#ffffff", shade:"#e6e8f0", ear:"#eef0f6", cream:"#ffffff", line:"#6a6070", inner:"#f7c7cf" }, f:["up","fluff"], vp:0.95 }),
  B("chihuahua", "吉娃娃", "小小一隻，大大的耳朵", { col:{ coat:"#e8c08a", shade:"#d4a56c", ear:"#d4a56c", cream:"#fff3e2", inner:"#f7b0a8" }, f:["big"], vp:1.35 }),
  B("gsd", "德國狼犬", "帥氣的黑背，很會保護人", { col:{ coat:"#c98a4a", shade:"#a86e36", ear:"#2b2630", cream:"#e8b878", mark:"#2b2630", inner:"#4a4048" }, f:["up","mask","cap"], vp:0.85 }),
  B("westie", "西高地", "白白的毛，喜歡挖洞", { col:{ coat:"#ffffff", shade:"#ecebe6", ear:"#f2f1ec", cream:"#ffffff", line:"#6a6070", inner:"#f7c7cf" }, f:["up","fluff"], vp:1.15 }),
  B("frenchie", "法鬥", "蝙蝠耳朵，打呼很大聲", { col:{ coat:"#e2c29a", shade:"#cfa97c", ear:"#cfa97c", cream:"#f5e3c8", mark:"#3b302c", inner:"#f2b0aa" }, f:["big","mask"], vp:0.9 }),
  B("golden", "黃金獵犬", "金色的毛，最溫柔的大狗", { col:{ coat:"#eab865", shade:"#d9a24e", ear:"#d49440", cream:"#f7dca6" }, f:[], vp:0.85 }),
  B("labY", "拉不拉多", "奶油色，最愛吃東西", { col:{ coat:"#f2d49a", shade:"#e2bf80", ear:"#ddb473", cream:"#f9e7c2" }, f:[], vp:0.88 }),
  B("labB", "黑拉不拉多", "黑黑亮亮的乖狗狗", { col:{ coat:"#3a3540", shade:"#2c2833", ear:"#2a2630", cream:"#3a3540", line:"#14121a", eye:"#0e0c12" }, f:[], vp:0.85 }),
  B("labC", "巧克力拉拉", "巧克力色的大暖男", { col:{ coat:"#8a5a3c", shade:"#76492f", ear:"#6a4029", cream:"#8a5a3c", line:"#3a2418" }, f:[], vp:0.86 }),
  B("beagle", "米格魯", "三色毛，鼻子超靈", { col:{ coat:"#d28a48", shade:"#ffffff", ear:"#8a5230", cream:"#ffffff", mark:"#3b2f2a" }, f:["blaze","face","cap"], vp:1.05 }),
  B("maltese", "馬爾濟斯", "白白長毛的小公主", { col:{ coat:"#ffffff", shade:"#f0eee8", ear:"#f4f2ec", cream:"#ffffff", line:"#6a6070" }, f:["fluff"], vp:1.25 }),
  B("poodle", "貴賓", "捲捲毛的紅貴賓", { col:{ coat:"#d98d5a", shade:"#c47848", ear:"#c47848", cream:"#d98d5a" }, f:["curly"], vp:1.2 }),
  B("dachR", "臘腸", "紅色的短腿臘腸", { col:{ coat:"#b8603a", shade:"#a0502e", ear:"#8f4426", cream:"#c8744a", line:"#4a2a1e" }, f:[], vp:1.0 }),
  B("schnauzer", "雪納瑞", "灰色的毛，白鬍子老爺爺", { col:{ coat:"#8c8c94", shade:"#77777f", ear:"#6a6a72", cream:"#e8e8ec", line:"#3a3946", mark:"#f0f0f4", inner:"#d0d0d8" }, f:["brow","beard"], vp:1.1 }),
  B("dalmatian", "大麥町", "白底黑點點", { col:{ coat:"#ffffff", shade:"#ecebe6", ear:"#2b2630", cream:"#ffffff", line:"#4a4048", mark:"#2b2630" }, f:["spots"], vp:0.95 }),
  B("pug", "巴哥", "皺皺的黑臉，愛撒嬌", { col:{ coat:"#e6c89a", shade:"#d4b282", ear:"#3b302c", cream:"#e6c89a", mark:"#3b302c" }, f:["mask"], vp:0.95 }),
  B("bernese", "伯恩山", "三色的大熊狗", { col:{ coat:"#2c2833", shade:"#b8703a", ear:"#2a2630", cream:"#ffffff", line:"#14121a", mark:"#c47a3e", eye:"#0e0c12" }, f:["brow","blaze"], vp:0.82 }),
  B("collie", "邊境牧羊犬", "黑白毛，最聰明的狗", { col:{ coat:"#2c2833", shade:"#ffffff", ear:"#2a2630", cream:"#ffffff", line:"#14121a", eye:"#0e0c12" }, f:["blaze","face"], vp:1.0 }),
  B("yorkie", "約克夏", "藍灰色和金色的長毛", { col:{ coat:"#56607a", shade:"#c9955a", ear:"#c9955a", cream:"#d8a868", line:"#2a2c3a", inner:"#e8b8a0" }, f:["up","face","fluff"], vp:1.3 }),
  B("doberman", "杜賓", "黑色和咖啡色，站得挺挺的", { col:{ coat:"#2c2833", shade:"#a8663a", ear:"#2a2630", cream:"#b8743e", line:"#14121a", mark:"#b8743e", inner:"#6a4a40", eye:"#0e0c12" }, f:["up","brow"], vp:0.85 }),
  B("shibaB", "黑柴", "黑色的柴犬，有黃眉毛", { col:{ coat:"#3a3540", shade:"#2c2833", ear:"#2a2630", cream:"#f5e8d4", line:"#14121a", mark:"#e8b878", inner:"#5a4a50", eye:"#0e0c12" }, f:["up","brow"], vp:1.0 }),
  B("shibaW", "白柴", "白白的柴犬", { col:{ coat:"#fbf3e6", shade:"#ede0cc", ear:"#ede0cc", cream:"#ffffff", line:"#6a5048", inner:"#f2c0b0" }, f:["up"], vp:1.0 }),
];

function hexOk(h){ return /^#[0-9a-f]{6}$/i.test(h); }
// 跟 dog.js 一樣：用張眼那格的臉，找出每一格頭在哪裡
function heads(S){ const O = S.f[S.c.open]; let top = S.h; O.forEach((r,y) => { if(y < top && /[^.]/.test(r)) top = y; });
  const y0 = top + 3, y1 = Math.min(S.h - 1, top + 12);
  return S.f.map(R => { let best = -1, by = 0, bx = 0;
    for(let dy=-14; dy<=14; dy++) for(let dx=-5; dx<=5; dx++){ let n = 0;
      for(let y=y0; y<=y1; y++){ const ty = y + dy; if(ty < 0 || ty >= S.h) continue; const a = O[y], b = R[ty];
        for(let x=0; x<S.w; x++){ const ch = a[x]; if(ch === ".") continue; const tx = x + dx; if(tx >= 0 && tx < S.w && b[tx] === ch) n++; } }
      const sc = n*10 - Math.abs(dx) - Math.abs(dy); if(sc > best){ best = sc; by = dy; bx = dx; } }
    return { dy: by, dx: bx, top }; }); }
function hash(x, y){ let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

const HD = {};   // 26 種都是用橘橘那幾格畫的，頭的位置算一次就好
function make(key){ const m = /^(\w+)_(pp|ad)$/.exec(key || ""); if(!m) return null; const def = LIST.find(b => b.k === m[1]); if(!def) return null;
  const T = (window.DogArt && window.DogArt.SETS || {})["shiba_" + m[2]]; if(!T) return null;
  const C = def.col, f = new Set(def.f), W = T.w, H = T.h + PAD;
  const roles = T.pal.map(h => ROLE[h.toLowerCase()] || "x");
  // 新的調色盤：照用途換顏色
  const col = { line: T.pal[roles.indexOf("line")], eye: T.pal[roles.indexOf("eye")] };
  const pal = [], idx = {}; const P = (role, hex) => { const k = role; if(idx[k] == null){ idx[k] = pal.length; pal.push(hexOk(hex) ? hex : "#ff00ff"); } return CH[idx[k]]; };
  const colOf = r => (C[r] && hexOk(C[r])) ? C[r] : (r === "shade2" ? (C.shade || null) : null);
  roles.forEach((r, i) => { P(r, colOf(r) || T.pal[i]); });
  const ch = r => P(r, colOf(r) || (r === "mark" ? "#2b2630" : r === "inner" ? "#f7b0bb" : "#ff00ff"));
  const hd = HD[m[2]] || (HD[m[2]] = heads(T)), o = T.c.open, top = hd[o].top;
  const L = ch("line"), Bc = ch("coat"), Ec = ch("ear"), Ic = ch("inner"), Mk = ch("mark"), Cr = ch("cream"), Sh = ch("shade");
  const fr = T.f.map((rows, fi) => { const g = []; for(let y=0;y<PAD;y++) g.push(new Array(W).fill(".")); rows.forEach(r => g.push(r.split("").map(c => c === "." ? "." : CH[idx[roles[CH.indexOf(c)]]] )));
    const rr = (c) => roles[CH.indexOf(c)] || ""; // 原本的用途
    const orig = rows.map(r => r.split(""));
    const { dx, dy } = hd[fi]; const ht = top + dy + PAD;   // 這一格頭頂（新座標）
    const at = (x, y) => (y >= 0 && y < H && x >= 0 && x < W) ? g[y][x] : null;
    const role = (x, y) => { const oy = y - PAD; if(oy < 0) return x >= 0 && x < W ? oRole(x, y) : ""; return (oy < T.h && x >= 0 && x < W) ? rr(orig[oy][x]) : ""; };
    const put = (x, y, c) => { if(y >= 0 && y < H && x >= 0 && x < W) g[y][x] = c; };
    // 頭上的座標（張眼那格）→ 這一格
    const hx = (x) => x + dx, hy = (ry) => ht + ry;
    // 原圖跳太高時頭頂被切掉了：從張眼那格把頭頂補回來
    const OF = T.f[o];
    for(let y=Math.max(0, ht); y<PAD; y++){ const oy = top + (y - ht); if(oy < 0 || oy >= T.h) continue; for(let x=0;x<W;x++){ const sx = x - dx; if(sx < 0 || sx >= W) continue; const c = OF[oy][sx]; if(c !== ".") g[y][x] = CH[idx[roles[CH.indexOf(c)]]]; } }
    const oRole = (x, y) => { const oy = top + (y - ht); return (y < PAD && oy >= 0 && oy < T.h) ? rr(OF[oy][x - dx] || ".") : ""; };
    // 花紋：只畫在原本是毛色的地方
    const onCoat = (x, y, c, also) => { const r = role(x, y); if(r === "coat" || (also && also.includes(r))) put(x, y, c); };
    if(f.has("cap")) for(let ry=1; ry<=5; ry++) for(let x=0;x<W;x++) onCoat(hx(x), hy(ry), Mk);
    if(f.has("face")) for(let ry=6; ry<=12; ry++) for(let x=3;x<=16;x++){ const yy = hy(ry), r = role(hx(x), yy); if(r === "coat" && (ry >= 8 || x <= 5 || x >= 14)) put(hx(x), yy, Cr); }
    if(f.has("blaze")) for(let ry=1; ry<=8; ry++) for(const x of [9,10]) onCoat(hx(x), hy(ry), Cr, ["ear"]);
    if(f.has("brow")) for(const [x, ry] of [[6,5],[7,5],[12,5],[13,5]]) onCoat(hx(x), hy(ry), Mk);
    if(f.has("mask")) for(let ry=8; ry<=10; ry++) for(let x=6;x<=13;x++){ const r = role(hx(x), hy(ry)); if(r === "cream" || r === "coat") put(hx(x), hy(ry), Mk); }
    if(f.has("beard")) for(let ry=9; ry<=12; ry++) for(let x=5;x<=14;x++){ const r = role(hx(x), hy(ry)); if(r === "cream" || r === "coat") put(hx(x), hy(ry), Mk); }
    if(f.has("spots")) for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const r = role(x, y); if(r !== "coat" && r !== "cream") continue; const sx = x - dx, sy = y - dy - PAD; if(hash(Math.floor(sx/2), Math.floor(sy/2)) < 0.22 && hash(sx, sy) < 0.8) put(x, y, Mk); }
    if(f.has("curly")) for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const r = role(x, y); if(r !== "coat" && r !== "ear") continue; const sx = x - dx, sy = y - dy; if((sx + sy*2) % 3 === 0 && (sy % 2 === 0)) put(x, y, Sh); }
    // 蓬蓬毛：頭和胸口兩邊多長一圈毛
    if(f.has("fluff")) for(let y=ht+3; y<=Math.min(H-4, ht+14); y++){ if((y - ht) % 2) continue; const row = g[y]; let a = -1, b = -1; for(let x=0;x<W;x++) if(row[x] !== "."){ if(a < 0) a = x; b = x; } if(a < 1 || b > W-2) continue;
      if(row[a] === L){ put(a-1, y, L); put(a, y, Bc); } if(row[b] === L){ put(b+1, y, L); put(b, y, Bc); } }
    // 立耳：兩邊的垂耳改成臉頰的毛，頭頂畫三角形耳朵
    if(f.has("up") || f.has("big")){
      // 跳起來時垂耳會往上飛：頭頂上面的垂耳拿掉（連外框），其他的垂耳變成臉頰的毛
      for(let y=0;y<H;y++) for(let x=0;x<W;x++) if(role(x, y) === "ear") put(x, y, y < ht + 3 ? "." : Bc);
      for(let y=0;y<ht+3 && y<H;y++) for(let x=0;x<W;x++) if(g[y][x] === L){ let ok = false; for(const [ax, ay] of [[1,0],[-1,0],[0,1],[0,-1]]){ const c = at(x+ax, y+ay); if(c && c !== "." && c !== L) ok = true; } if(!ok) put(x, y, "."); }
      const E = f.has("big") ? EAR_BIG : EAR_UP, cx = 9.5;
      E.forEach(([ry, s]) => { for(let i=0;i<s.length;i++){ const c = s[i]; if(c === ".") continue; const v = c === "L" ? L : c === "E" ? Ec : Ic;
        for(const x of [i, Math.round(2*cx - i)]){ const tx = hx(x) + (x > cx ? 0 : 0), ty = hy(ry); const cur = at(tx, ty); if(cur == null) continue;
          if(cur === "." || (cur === L && c !== "L")) put(tx, ty, v); } } });
      // 耳朵根部跟頭連起來：耳朵下面那幾行（頭頂的弧線）把外框和空白補成毛色，外側補外框
      const base = E[E.length-1][1], a0 = base.indexOf("L"), a1 = base.lastIndexOf("L");
      for(let ry=1; ry<=3; ry++) for(let x=a0; x<a1; x++) for(const sx of [x, Math.round(2*cx - x)]){ const tx = hx(sx), ty = hy(ry), cur = at(tx, ty); if(cur == null) continue;
        if(x === a0){ if(cur === ".") put(tx, ty, L); } else if(cur === "." || cur === L) put(tx, ty, Bc); } }
    return g.map(r => r.join("")); });
  const OF2 = fr[o]; let first = H; OF2.forEach((r, y) => { if(y < first && /[^.]/.test(r)) first = y; });
  const nk = (m[2] === "ad" ? 13 : 12) + (top + hd[o].dy + PAD - first);   // 項圈：頭頂往下第幾格（立耳的耳朵不算）
  return { w: W, h: H, pal, f: fr, c: T.c, nk };
}
window.DogBreeds = { list: LIST, make };
})();
