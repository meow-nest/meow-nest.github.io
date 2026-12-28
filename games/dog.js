/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ */
// 領養小狗（12/23 站長小窩試玩）
// 小窩一起養一隻小狗（存檔 game_state "dog"，全小窩共用）。玩法像會說話的寵物：學你說話（變聲重播）、摸頭摸肚子、餵飯、洗澡、睡覺、跳起來接球、換衣服。
// 沒有貓幣、小魚乾、獎勵；也不會生病或死掉，只是肚子餓、髒了、想睡、不開心時會表現出來。
// 狗的圖是站長設計的（games/dog_art.js，品種_階段：pp 小狗、ad 長大），出生 3 天後長大。
// 「說話」：麥克風只在這個畫面開著時聽，講完一句馬上用小狗的聲音放一次，聲音只在手機的記憶體裡，放完就丟掉，不錄檔、不上傳。
(function(){
const ART = () => (window.DogArt && window.DogArt.SETS) || {};
const BREEDS = [
  { k:"shiba", n:"橘橘", d:"活潑的橘色小狗，最喜歡跳跳" },
  { k:"jack",  n:"奶油", d:"白白軟軟，咖啡色的大耳朵" },
  { k:"dach",  n:"黑豆", d:"黑黑亮亮，黃色的小眉毛" },
].concat(window.DogBreeds ? window.DogBreeds.list.map(b => ({ k: b.k, n: b.n, d: b.d, vp: b.vp })) : []);   // 12/24：更多品種（dog_breeds.js）
// 性格（12/24 站長要求：可以選活潑還是文靜）。idle＝多久做一次動作、voice＝多久自己叫一次、w＝動作比例、eng/joy/hun＝掉得快慢
const PERS = {
  act:  { b:{wreck:.05,zoom:.14,walk:.16,tail:.12,spin:.12,hop:.1,happy:.1,paw:.06,sniff:.08,scratch:.04,bowl:.04,window:.04}, n:"活潑", d:"精力旺盛，愛跳愛叫，要常常陪牠玩", ic:"sun",   idle:[1600,3200], voice:[8000,18000],  w:{bob:.15,look:.1,paw:.25,happy:.3,jump:.2}, eng:1.3, joy:1.2, hun:1.1, say:["汪汪！來玩嘛！","我好有精神！","丟球丟球！"] },
  calm: { b:{wreck:.015,look:.2,bob:.16,walk:.12,window:.16,yawn:.14,sniff:.1,lie:.08,paw:.04}, n:"文靜", d:"安安靜靜，喜歡待在你旁邊發呆、睡覺", ic:"moon",  idle:[6500,12000], voice:[35000,70000], w:{bob:.45,look:.45,paw:.07,happy:.03,jump:0}, eng:0.8, joy:0.8, hun:0.9, say:["…（靜靜看著你）","嗯…","（打了個小哈欠）"] },
  cling:{ b:{wreck:.03,beg:.2,paw:.12,happy:.12,walk:.14,spin:.1,bob:.1,look:.08,tail:.08,sniff:.06}, n:"黏人", d:"最喜歡被摸摸，一下沒理牠就會撒嬌", ic:"heart", idle:[3000,6000],  voice:[12000,26000], w:{bob:.3,look:.2,paw:.3,happy:.2,jump:0},   eng:1, joy:1.4, hun:1, say:["摸摸我～","不要走嘛","你在看我嗎？"] },
  food: { b:{wreck:.03,bowl:.28,sniff:.2,look:.12,bob:.1,walk:.12,paw:.08,beg:.1}, n:"貪吃", d:"整天都在想吃的，肚子餓得特別快", ic:"bone",  idle:[3000,7000],  voice:[15000,30000], w:{bob:.35,look:.35,paw:.2,happy:.1,jump:0},  eng:1, joy:1, hun:1.5, say:["有吃的嗎？","（聞聞聞）","肉乾…肉乾…"] },
};
const PK = Object.keys(PERS);
const GROW = 3 * 864e5;            // 3 天長大
const LW = 160, LH = 150, BASE = 136, CX = 80;   // 房間像素、小狗腳底的位置
const TICK = 80;                   // 動畫每格 80ms（跟原圖一樣）
const OL = "#5a3b2e";

// ---------- 小圖示（像素字串，O＝外框）----------
const ICP = { O:OL, W:"#fffaf2", w:"#f0dcc4", R:"#e5484d", r:"#b8323a", P:"#f59aa6", p:"#e56f92", Y:"#ffd24a", y:"#e0a52a", B:"#7fc4ff", b:"#4f95d6", L:"#dff3ff", G:"#5fbf7f", g:"#3f9c5f", K:"#2b1d18", N:"#c98a5a", n:"#9a6440", M:"#ffe9a8", H:"#ffffff" };
function icoSvg(rows, pal){ const P = Object.assign({}, ICP, pal||{}); const h = rows.length, w = Math.max(...rows.map(r=>r.length)); let s = "";
  rows.forEach((r,y)=>{ for(let x=0;x<r.length;x++){ const c = P[r[x]]; if(c) s += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${c}"/>`; } });
  return `<svg viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" style="width:100%;height:100%;display:block">${s}</svg>`; }
const IC = {
  bone:["..OO.....OO..",".OWWO...OWWO.","OWWWWOOOWWWWO",".OWWWWWWWWWO.","OWWWWOOOWWWWO",".OWWO...OWWO.","..OO.....OO.."],
  bowl:["...N.N.n.N...","..NnNNnNNnN..",".OOOOOOOOOOO.","OppppppppppPO","OPpPPpPPpPPPO",".OPPPPPPPPPO.","..OOOOOOOOO.."],
  soap:["......OO....",".....OLLO...","..OOO.OO....",".OLLLO..OO..","OLHLLLO.OLO.","OLLLLLO..O..","OLLLLLO.....",".OLLLO......","..OOO......."],
  moon:["...OOOO...","..OYYYO...",".OYYYO....","OYYYO.....","OYYYO.....","OYYYYO...O",".OYYYYOOYO","..OYYYYYO.","...OOOOO.."],
  ball:["..OOOOO..",".ORRRRRO.","ORRHRRRRO","ORHRRRRRO","OWWWWWWWO","ORRRRRRRO","ORRRRRRrO",".ORRRRrO.","..OOOOO.."],
  bow:["OO.....OO","OPPO.OPPO","OPPPOPPPO","OPPOpOPPO","OPPO.OPPO","OO.....OO"],
  mic:["..OOOO..",".OwwwwO.",".OwKwKO.",".OwwwwO.",".OwKwKO.",".OwwwwO.","O.OOOO.O","OO....OO",".OOOOOO.","...OO...","..OOOO.."],
  heart:["..OO.OO..",".OPPOPPO.","OPHPPPPPO","OPPPPPPPO",".OPPPPPO.","..OPPPO..","...OPO...","....O...."],
  drop:["...O...","..OLO..",".OLLLO.","OLHLLLO","OLLLLLO",".OLLLO.","..OOO.."],
  sun:["....O....",".O.OYO.O.","..OYYYO..",".OYYYYYO.","OYYYYYYYO",".OYYYYYO.","..OYYYO..",".O.OYO.O.","....O...."],
  pen:["......OO",".....OYO","....OYYO","...OYYO.","..OYYO..",".OPYO...","OKPO....","OOO....."],
  x:["O.....O",".O...O.","..O.O..","...O...","..O.O..",".O...O.","O.....O"],
  frame:["....O....","...O.O...","OOOOOOOOO","OLLLLLLLO","OLHLLGGLO","OLLLGGGGO","OLGGGGGGO","OOOOOOOOO"],
};
const ico = (k, pal) => icoSvg(IC[k], pal);

// ---------- 衣服（狗的像素格）----------
const HATS = {
  bow:{ n:"蝴蝶結", r:["OO.....OO","OPPO.OPPO","OPPPOPPPO","OPPOpOPPO","OPPO.OPPO","OO.....OO"], dx:4, dy:3 },
  beanie:{ n:"毛線帽", r:[".....OOO.....","....OWWWO....","...OOWWWOO...","..ORRRRRRRO..",".ORRrRRRrRRO.","ORRRRRRRRRRRO","OWWWWWWWWWWWO","OwWwWwWwWwWwO","OOOOOOOOOOOOO"], dy:4 },
  party:{ n:"派對帽", r:["...Y...","..OYO..","..OBO..",".OBPBO.",".OPBPO.","OBPBPBO","OPBPBPO","OOOOOOO"], dy:2 },
  flower:{ n:"小花", r:[".O.O.O.","OPOPOPO",".OPYPO.","OPPYPPO",".OPPPO.","..OOO.."], dx:6, dy:3 },
  crown:{ n:"皇冠", r:["O....O....O","OY..OYO..YO","OYYOYYYOYYO","OYYYYRYYYYO","OYYYYYYYYYO","OOOOOOOOOOO"], dy:2 },
  santa:{ n:"聖誕帽", r:["..........OWW",".......OOOOWW",".....ORRRRO..","....ORRRRRO..","...ORRRRRRRO.","..ORRRRRRRRRO","OWWWWWWWWWWWO","OWWWWWWWWWWWO","OOOOOOOOOOOOO"], dy:4 },
};
const NECKS = {
  red:{ n:"紅領巾", c:"#e5484d", d:"#b8323a", t:"band" },
  blue:{ n:"藍領巾", c:"#5aa9e6", d:"#3a7fbf", t:"band" },
  bell:{ n:"鈴鐺項圈", c:"#e56f92", d:"#b84a6c", t:"bell" },
  green:{ n:"格子圍巾", c:"#5fbf7f", d:"#3f9c5f", t:"scarf" },
};
const FOODS = [
  { k:"kib", n:"狗狗飼料", hun:30, joy:2, ic:"bowl" },
  { k:"bone", n:"小骨頭", hun:15, joy:8, ic:"bone" },
  { k:"jerky", n:"肉乾", hun:10, joy:10, ic:"jerky" },
];
IC.jerky = ["..OOOO......",".ONNNNOO....","ONnNNNNNOO..","ONNNnNNNNNO.",".OONNNnNNNNO","...OONNNNnO.",".....OOOOO.."];

// ---------- 畫狗：每一格先畫成小畫布 ----------
const CH = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const cache = {}, artC = {};
const breedArt = k => artC[k] || (artC[k] = ART()[k] || (window.DogBreeds && window.DogBreeds.make(k)) || null);
// 選品種的小圖（12/26）：只畫用到的那一格，不算帽子、項圈、眼睛的位置（那些選好了才要算），第一次打開才不會等
const thumbC = {};
function thumbOf(k, fi){ if(cache[k]) return cache[k].fr[fi].c; const id = k + "/" + fi; if(thumbC[id]) return thumbC[id]; const S = breedArt(k); if(!S || !S.f[fi]) return null;
  const c = document.createElement("canvas"); c.width = S.w; c.height = S.h; const g = c.getContext("2d"), im = g.createImageData(S.w, S.h), rgb = S.pal.map(h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)]);
  S.f[fi].forEach((r, y) => { for(let x=0; x<r.length; x++){ const p = rgb[CH.indexOf(r[x])]; if(!p) continue; const o = (y*S.w+x)*4; im.data[o] = p[0]; im.data[o+1] = p[1]; im.data[o+2] = p[2]; im.data[o+3] = 255; } });
  g.putImageData(im, 0, 0); return thumbC[id] = c; }
function setOf(k){ if(cache[k]) return cache[k]; const S = breedArt(k); if(!S) return null;
  const rgb = S.pal.map(h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)]);
  const fr = S.f.map(rows => { const c = document.createElement("canvas"); c.width = S.w; c.height = S.h; const g = c.getContext("2d"); const im = g.createImageData(S.w, S.h);
    const ext = []; let top = S.h, bot = 0; const m = new Uint8Array(S.w*S.h);
    rows.forEach((r,y)=>{ let a = -1, b = -1; for(let x=0;x<r.length;x++){ const i = CH.indexOf(r[x]); if(i<0) continue; const o = (y*S.w+x)*4, p = rgb[i]; im.data[o]=p[0]; im.data[o+1]=p[1]; im.data[o+2]=p[2]; im.data[o+3]=255; m[y*S.w+x] = 1; if(a<0) a = x; b = x; } ext.push(a<0 ? null : [a,b]); if(a>=0 && y<top) top = y; if(a>=0) bot = y; });
    g.putImageData(im, 0, 0);
    let hx = 0, n = 0; for(let y=top+3;y<top+7;y++){ const e = ext[y]; if(e){ hx += (e[0]+e[1])/2; n++; } } hx = n ? hx/n : S.w/2;
    return { c, ext, top, bot, hx, m }; });
  // 12/24：每一格用「臉」去對張眼那一格，找出頭移到哪裡（跳起來身體拉長也找得到），帽子、項圈、衣服都跟著頭走
  const o = fr[S.c.open], O = S.f[S.c.open], y0 = o.top + 3, y1 = Math.min(S.h - 1, o.top + 12);
  fr.forEach((f, fi) => { const R = S.f[fi]; let best = -1, by = 0, bx = 0;
    for(let dy=-14; dy<=14; dy++) for(let dx=-5; dx<=5; dx++){ let n = 0;
      for(let y=y0; y<=y1; y++){ const ty = y + dy; if(ty < 0 || ty >= S.h) continue; const a = O[y], b = R[ty];
        for(let x=0; x<S.w; x++){ const ch = a[x]; if(ch === "." || ch === undefined) continue; const tx = x + dx; if(tx >= 0 && tx < S.w && b[tx] === ch) n++; } }
      const sc = n*10 - Math.abs(dx) - Math.abs(dy); if(sc > best){ best = sc; by = dy; bx = dx; } }
    f.head = o.top + by; f.dx = bx; });
  fr.forEach(f => { f.hx = o.hx + f.dx; const cx = Math.round(f.hx); f.ctop = S.h; for(let x=cx-1; x<=cx+1; x++) for(let y=0; y<S.h; y++) if(f.m[y*S.w+x]){ f.ctop = Math.min(f.ctop, y); break; } });
  fr.forEach(f => { f.hatY = f.ctop + (o.head - o.ctop); });   // 帽子：貼著頭頂正中間
  // 眼睛的位置：張眼和閉眼那兩格不一樣的地方（髒髒、黑眼圈、眼淚都照這個放）
  const zz = S.f[S.c.sleepy], eye = [S.w, S.h, -1, -1]; if(zz) for(let y=0; y<S.h; y++) for(let x=0; x<S.w; x++) if((O[y]||"")[x] !== (zz[y]||"")[x] && Math.abs(x - o.hx) < 9){ eye[0] = Math.min(eye[0],x); eye[1] = Math.min(eye[1],y); eye[2] = Math.max(eye[2],x); eye[3] = Math.max(eye[3],y); }
  if(eye[2] < 0 || eye[3] - eye[1] > 6){ const h = Math.round(o.hx); eye[0] = h-5; eye[1] = o.top+7; eye[2] = h+5; eye[3] = o.top+8; }
  { let bn = 0; eye[4] = eye[3]; if(zz) for(let y=eye[1]; y<=eye[3]; y++){ let n = 0; for(let x=eye[0]; x<=eye[2]; x++) if((O[y]||"")[x] !== (zz[y]||"")[x]) n++; if(n >= bn && n){ bn = n; eye[4] = y; } } }   // 閉眼那條線在哪一行
  // 其他品種都是用橘橘的身形畫的（上面多幾行放耳朵），眼睛位置照橘橘的
  if(!ART()[k]){ const B = setOf("shiba_" + k.split("_").pop()); if(B){ const up = S.h - B.S.h; for(let i=0;i<5;i++) eye[i] = B.eye[i] + (i === 0 || i === 2 ? 0 : up); } }
  // 毛色深的小狗用淺色的泥巴，才看得出來
  let lum = 0, ln = 0; const od = o.c.getContext("2d").getImageData(0, 0, S.w, S.h).data; for(let i=0;i<od.length;i+=4) if(od[i+3]){ const v = od[i]*.3 + od[i+1]*.59 + od[i+2]*.11; if(v > 45){ lum += v; ln++; } }
  return cache[k] = { S, fr, still: o.top, eye, darkCoat: ln ? lum/ln < 105 : true };
}
// 12/29 使用者回報：睡覺還坐著、長大的還抬一隻腳 → 真的趴下來睡：頭用閉眼那一格、身體照這隻狗的顏色畫成趴著的樣子（br＝吸氣）
function lieOf(set, key, br){ const ck = "lie_"+key+br; if(cache[ck]) return cache[ck]; const S = set.S, W = S.w, H = S.h, O = S.f[S.c.open], Q = S.f[S.c.sleepy], of = set.fr[S.c.open], qf = set.fr[S.c.sleepy], E = set.eye;
  const hx = Math.round(of.hx), chin = E[4] + 4, up = H - 3 - chin, pal = i => S.pal[i];
  const cnt = (y0, y1, ok) => { const n = {}; for(let y=y0; y<=y1; y++){ const e = runAt0(of, y, W); if(!e) continue; for(let x=e[0]; x<=e[1]; x++){ const i = CH.indexOf((O[y]||"")[x]); if(i >= 0 && ok(x, e, y)) n[i] = (n[i]||0) + 1; } } return Object.entries(n).sort((a,b) => b[1]-a[1]).map(x => pal(+x[0])); };
  const line = cnt(E[4], H-1, (x,e) => x === e[0] || x === e[1])[0] || OL, not = l => l.find(c => c !== line);
  const by = chin + 2, kid = /_ad$/.test(key) ? setOf(key.replace("_ad", "_pp")) : null, coat = kid ? lieOf(kid, key.replace("_ad", "_pp"), 0).coat : not(cnt(by, H-4, (x,e) => x > e[0] && x < e[1] && (x < e[0]+3 || x > e[1]-3))) || "#eba45f", belly = not(cnt(by, H-4, (x,e) => Math.abs(x-hx) < 2)) || coat;
  const rgb = h => [1,3,5].map(i => parseInt(h.slice(i,i+2),16)), mul = (h, k) => "#" + rgb(h).map(v => Math.max(0, Math.min(255, Math.round(k > 1 ? v + (255-v)*(k-1) : v*k))).toString(16).padStart(2,"0")).join(""), dk = mul(coat, .84), lt = mul(coat, 1.16);
  const c = document.createElement("canvas"); c.width = W + 14; c.height = H; const g = c.getContext("2d"), P = (x,y,col) => { g.fillStyle = col; g.fillRect(x,y,1,1); };
  const cx = hx + 9.5, rx = 10.5, ry = 6 + (br ? .7 : 0), cy = H - 1 - 6, M = new Uint8Array(c.width*H), at = (x,y) => x >= 0 && y >= 0 && x < c.width && y < H && M[y*c.width+x];
  for(let y=0; y<H-1; y++) for(let x=0; x<c.width; x++){ const u = (x + .5 - cx)/rx, v = (y + .5 - cy)/(y + .5 < cy ? ry : 6.4); if(Math.pow(Math.abs(u), 2.4) + Math.pow(Math.abs(v), 2.4) < 1) M[y*c.width+x] = 1; }
  const spot = /^dalmatian/.test(key), sad = /^(beagle|gsd|yorkie)/.test(key) ? cnt(of.top+1, E[1]-1, (x,e) => Math.abs(x-hx) < 4)[0] : null, cap = sad && sad !== line ? sad : /^beagle/.test(key) ? "#3a2f2c" : null;
  for(let y=0; y<H; y++) for(let x=0; x<c.width; x++) if(at(x,y)){ const edge = !at(x-1,y) || !at(x+1,y) || !at(x,y-1) || !at(x,y+1), v = (y - cy)/6; let k = edge ? line : v > .62 ? belly === coat ? dk : belly : v > .3 ? dk : v < -.62 ? lt : coat;
    if(!edge && cap && v < -.05 && x < hx + 17) k = v < -.62 ? mul(cap, 1.1) : cap; if(!edge && spot && [[11,-3],[15,-1],[13,1],[17,-3],[10,2]].some(q => (x-hx-q[0])*(x-hx-q[0]) + (y-cy-q[1])*(y-cy-q[1]) < 1.7)) k = "#2b2528"; P(x, y, k); }
  // 後腿的弧線、後腳、尾巴繞到前面
  const L = mul(line, 1.25); [[14,-1],[13,0],[12,1],[12,2],[12,3]].forEach(q => at(hx+q[0]+2, cy+q[1]) && P(hx+q[0]+1, Math.round(cy+q[1]), dk === coat ? L : mul(coat, .68)));
  const box = (x, y, w, h, f) => { g.fillStyle = line; g.fillRect(x+1, y, w-2, h); g.fillRect(x, y+1, w, h-1); g.fillStyle = f; g.fillRect(x+1, y+1, w-2, h-2); };
  const paw = not(cnt(H-4, H-2, (x,e) => x > e[0] && x < e[1])) || belly; box(hx+12, H-4, 6, 4, paw); P(hx+14, H-2, line);
  [[19,-5,3],[20,-4,3],[19,-3,4],[18,-2,4]].forEach(([x,y,w]) => { g.fillStyle = line; g.fillRect(hx+x, H+y-1, w+1, 3); }); [[20,-5,2],[20,-4,3],[19,-3,3],[19,-2,2]].forEach(([x,y,w]) => { g.fillStyle = y < -3 ? belly : coat; g.fillRect(hx+x, H+y, w, 1); });
  // 頭（閉眼那一格，下巴以上）往下放到地板，下面補外框
  const dx = Math.round(qf.hx - of.hx), HM = new Uint8Array(W*H); for(let y=0; y<=chin; y++){ const e = y > E[4] + 1 ? runAt0(qf, y, W) : null; for(let x=0; x<W; x++){ if((Q[y]||"")[x] === "." || CH.indexOf((Q[y]||"")[x]) < 0) continue; if(e && (x < e[0] || x > e[1])) continue; if(y > E[4]+2 && Math.abs(x-hx-dx) > 7) continue; const X = x - dx, Y = y + up; if(X < 0 || Y >= H) continue; HM[Y*W+X] = 1; P(X, Y, pal(CH.indexOf(Q[y][x]))); } }
  const Yc = chin + up; for(let x=0; x<W; x++) if(HM[Yc*W+x]) P(x, Yc, Math.abs(x-hx) < 7 ? line : line);
  box(hx-6, H-3, 5, 3, paw); box(hx+1, H-3, 5, 3, paw);   // 兩隻前腳墊在下巴下面
  const ext = []; for(let y=0; y<H; y++){ let a = -1, b = -1; for(let x=0; x<c.width; x++) if(at(x,y) || (x < W && HM[y*W+x])){ if(a < 0) a = x; b = x; } ext.push(a < 0 ? null : [a, b]); }
  const F = { c, ext, top: of.top + up, bot: H-1, hx: of.hx, dx: 0, head: of.head + up, hatY: of.hatY + up, ctop: of.ctop + up, m: HM, BM: M, HM, cx, cy, hxi: hx, lie: 1, coat };
  return cache[ck] = F; }
function runAt0(F, y, W){ const cx = Math.round(F.hx); if(y < 0 || !F.m[y*W+cx]) return null; let a = cx, b = cx; while(a > 0 && F.m[y*W+a-1]) a--; while(b < W-1 && F.m[y*W+b+1]) b++; return [a, b]; }
// 12/26 站長：身體髒了看不出來 → 直接在身上畫泥巴。0 乾淨、1 腳腳髒、2 身上有泥巴、3 整隻髒髒
const dirtLv = v => v < 25 ? 3 : v < 45 ? 2 : v < 70 ? 1 : 0;
const MUD = [["#7d5434","#5f3d26","#9c7048"], ["#b08a5c","#8c6a42","#cfae80"]];
const BLOB = [[".MMM.","MMHMM","MMMMM",".MDM.","..D.."], [".MM.","MHMM","MMMD",".D.."], ["MM.","MHM",".MD"]];
// [第幾級開始, 哪個形狀, 從哪裡算(f 臉／b 身體), 左右, 上下]
const SPOTS = [[1,2,"b",3,3],[2,1,"f",2,-4],[2,1,"b",-6,1],[2,2,"b",1,5],[3,0,"f",-9,-3],[3,2,"f",5,4],[3,0,"b",0,1],[3,2,"b",5,5],[3,2,"f",-4,5]];
function mudOf(set, key, fi, lv){ const ck = "mud_"+key+"_"+fi+"_"+lv; if(cache[ck]) return cache[ck]; const F = set.fr[fi] || set.fr[0], O = set.fr[set.S.c.open], W = set.S.w, H = set.S.h;
  const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"), P = MUD[set.darkCoat ? 1 : 0], col = { M:P[0], D:P[1], H:P[2] };
  const dy = F.head - O.head, hx = Math.round(F.hx), E = set.eye, in_ = (x,y) => x > 0 && y > 0 && x < W-1 && y < H-1 && F.m[y*W+x] && F.m[y*W+x-1] && F.m[y*W+x+1] && F.m[(y-1)*W+x];   // 不蓋到外框
  const eyeAt = (x,y) => { const ox = x - Math.round(F.hx - O.hx), oy = y - dy; return ox >= E[0]-1 && ox <= E[2]+1 && oy >= E[1]-1 && oy <= E[3] ; };
  // 腳腳：最下面幾行都是泥巴，上緣一高一低
  const base = [0,2,3,4][lv]; for(let x=Math.max(0,hx-10); x<=Math.min(W-1,hx+10); x++){ const h = base - [0,1,0,1,1][(x*7+3)%5]; for(let y=F.bot-h; y<F.bot; y++) if(in_(x,y)){ g.fillStyle = y === F.bot-h ? col.H : (x*3+y*5)%7 === 0 ? col.D : col.M; g.fillRect(x,y,1,1); } }
  const by = E[3] + 7 + dy; for(const [l, b, w, sx, sy] of SPOTS){ if(lv < l) continue; const y0 = w === "f" ? E[1] + dy + sy : by + sy, x0 = hx + sx;
    BLOB[b].forEach((r,j) => { for(let i=0;i<r.length;i++){ const x = x0+i, y = y0+j; if(r[i] === "." || !in_(x,y) || eyeAt(x,y)) continue; g.fillStyle = col[r[i]]; g.fillRect(x,y,1,1); } }); }
  return cache[ck] = c; }
function hatCanvas(k){ const key = "hat_"+k; if(cache[key]) return cache[key]; const h = HATS[k]; const w = Math.max(...h.r.map(r=>r.length));
  const c = document.createElement("canvas"); c.width = w; c.height = h.r.length; const g = c.getContext("2d");
  h.r.forEach((r,y)=>{ for(let x=0;x<r.length;x++){ const col = ICP[r[x]]; if(col){ g.fillStyle = col; g.fillRect(x,y,1,1); } } });
  return cache[key] = c; }

// 自己設計：16 色（0～f），. ＝透明
const DPAL = ["#ffffff","#fff1d6","#f59aa6","#e56f92","#e5484d","#f39a4a","#ffd24a","#9ad98a","#4fae6a","#7fc4ff","#4f7fd6","#a98ad8","#9a6440","#a8a0a0","#3e3946","#1d1a22"];
const HW = 16, HH = 12, MAXD = 6, WW = 32, WH = 24, MAXW = 6;   // 12/24：牆壁裝飾自己畫 32×24，每人最多 6 件（跟衣服頭飾分開算）
const WALL = { win:{ n:"窗戶", w:58, h:50, d:[8,10], on:1 }, pic:{ n:"貓掌畫", w:34, h:28, d:[104,22], on:1 }, clock:{ n:"時鐘", w:21, h:21, d:[136,58], on:0 }, shelf:{ n:"小架子", w:32, h:20, d:[100,68], on:0 } };
const WALL_Y = 100;   // 牆壁的下面（再下面是踢腳板和地板）
const isCH = x => x.k !== "w";
// 牆上的東西（12/24 站長：牆上的東西都可以移、拿掉、自己畫）：d.rm = { b:{ 內建的 key: [x,y] 或 0＝拿掉（沒寫＝照預設） }, a:[[自己畫的 id, x, y]] }
const SCS = [0.5, 0.75, 1, 1.5, 2];   // 12/24：牆上的東西可以放大縮小
function fitSc(v, w, h){ let sc = SCS.includes(+v) ? +v : 1; while(sc > 0.5 && (w*sc > LW || h*sc > WALL_Y)) sc = SCS[SCS.indexOf(sc) - 1]; return sc; }
function rmOf(d){ const r = d && d.rm && typeof d.rm === "object" ? d.rm : {}, b = {};
  for(const k in WALL){ const v = r.b && r.b[k], w = WALL[k]; if(v === 0) b[k] = 0; else if(Array.isArray(v) && (v.length === 2 || v.length === 3)){ const sc = fitSc(v[2], w.w, w.h);
    b[k] = [Math.max(0, Math.min(LW - Math.round(w.w*sc), +v[0]|0)), Math.max(0, Math.min(WALL_Y - Math.round(w.h*sc), +v[1]|0))]; if(sc !== 1) b[k].push(sc); } }
  const a = (Array.isArray(r.a) ? r.a : []).filter(x => Array.isArray(x) && /^[a-z0-9]{1,8}$/.test(String(x[0]))).slice(0, MAXW).map(x => { const sc = fitSc(x[3], WW, WH);
    const e = [String(x[0]), Math.max(0, Math.min(LW - Math.round(WW*sc), +x[1]|0)), Math.max(0, Math.min(WALL_Y - Math.round(WH*sc), +x[2]|0))]; if(sc !== 1) e.push(sc); return e; });
  return { b, a }; }
const wpos = (r, k) => r.b[k] === 0 ? null : (r.b[k] || (WALL[k].on ? WALL[k].d : null));   // 自己畫的：每個人各自最多 6 件（存在各自的 game_state "dogds:uid前8碼"）
function okDes(x){ if(!x || typeof x !== "object") return null; const k = x.k === "h" ? "h" : x.k === "c" ? "c" : x.k === "w" ? "w" : null; if(!k) return null;
  const w = k === "h" ? HW : k === "w" ? WW : Math.min(24, Math.max(1, +x.w|0)), h = k === "h" ? HH : k === "w" ? WH : Math.min(32, Math.max(1, +x.h|0));
  const p = String(x.p||""); if(p.length !== w*h || /[^0-9a-f.]/.test(p)) return null;
  return { id: String(x.id||"").replace(/[^a-z0-9]/g,"").slice(0,8) || "d0", k, n: String(x.n||"").slice(0,8), w, h, p }; }
function customHat(des){ const key = "uh_"+des.id+des.p; if(cache[key]) return cache[key]; let x0 = HW, x1 = -1, y0 = HH, y1 = -1;
  for(let y=0;y<HH;y++) for(let x=0;x<HW;x++) if(des.p[y*HW+x] !== "."){ x0 = Math.min(x0,x); x1 = Math.max(x1,x); y0 = Math.min(y0,y); y1 = Math.max(y1,y); }
  if(x1 < 0) return null; const c = document.createElement("canvas"); c.width = x1-x0+1; c.height = y1-y0+1; const g = c.getContext("2d");
  for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++){ const ch = des.p[y*HW+x]; if(ch !== "."){ g.fillStyle = DPAL[parseInt(ch,16)]; g.fillRect(x-x0, y-y0, 1, 1); } }
  return cache[key] = c; }

// 12/24：頭飾轉角度用 RotSprite 簡化版（Scale2x 放大 8 倍 → 轉 → 每格取最多的顏色），以前直接用畫布轉，旁邊會多出幾格、形狀會壞掉
const SX2 = 3;   // Scale2x 放大 3 次（8 倍）再轉，邊比較平順
function rotSprite(c, deg, ok){ ok = ok || 1;
  const w = c.width, h = c.height, sd = c.getContext("2d").getImageData(0, 0, w, h).data;
  let W = w, H = h, a = new Uint32Array(w*h); for(let i=0;i<w*h;i++){ const o = i*4; a[i] = sd[o+3] < 128 ? 0 : ((sd[o]<<24)|(sd[o+1]<<16)|(sd[o+2]<<8)|255)>>>0; }
  for(let s=0;s<SX2;s++){ const b = new Uint32Array(W*H*4), W2 = W*2;
    for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const P = a[y*W+x], A = y>0 ? a[(y-1)*W+x] : P, B = x<W-1 ? a[y*W+x+1] : P, C = x>0 ? a[y*W+x-1] : P, D = y<H-1 ? a[(y+1)*W+x] : P;
      let e0 = P, e1 = P, e2 = P, e3 = P; if(A !== D && C !== B){ if(C === A) e0 = C; if(A === B) e1 = B; if(D === C) e2 = C; if(B === D) e3 = D; }
      const o = (y*2)*W2 + x*2; b[o] = e0; b[o+1] = e1; b[o+W2] = e2; b[o+W2+1] = e3; }
    a = b; W *= 2; H *= 2; }
  const K = 1 << SX2, cx = Math.floor(w/2), R = Math.ceil(Math.hypot(Math.max(cx, w-cx), h)) + 1, S = R*2*ok, out = document.createElement("canvas"); out.width = S; out.height = S;
  const g = out.getContext("2d"), od = g.createImageData(S, S), r = -deg*Math.PI/180, ca = Math.cos(r), sa = Math.sin(r);
  for(let y=0;y<S;y++) for(let x=0;x<S;x++){ const cnt = new Map(); let best = 0, bc = 0;
    for(let j=0;j<4;j++) for(let i=0;i<4;i++){ const dx = (x + (i+.5)/4)/ok - R, dy = (y + (j+.5)/4)/ok - R;
      const sx = Math.floor((dx*ca - dy*sa + cx)*K), sy = Math.floor((dx*sa + dy*ca + h)*K);
      const v = (sx < 0 || sy < 0 || sx >= W || sy >= H) ? 0 : a[sy*W+sx]; const n = (cnt.get(v)||0) + 1; cnt.set(v, n); if(n > best){ best = n; bc = v; } }
    if(bc){ const o = (y*S+x)*4; od.data[o] = bc>>>24; od.data[o+1] = (bc>>>16)&255; od.data[o+2] = (bc>>>8)&255; od.data[o+3] = 255; } }
  g.putImageData(od, 0, 0); return { c: out, R, cx };   // 支點（帽子底部、第 cx 格）在 (R, R)
}
const rotC = new WeakMap();
function hatRot(c, deg, f, ok){ let m = rotC.get(c); if(!m){ m = {}; rotC.set(c, m); } const key = deg + "_" + (f ? 1 : 0) + "_" + ok; if(m[key]) return m[key];
  let src = c; if(f){ src = document.createElement("canvas"); src.width = c.width; src.height = c.height; const g = src.getContext("2d"); g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(c, 0, 0); }
  return m[key] = rotSprite(src, deg, ok); }

App.registerGame({
  id: "dog",
  added: "2026-12-24",
  name: "領養小狗",
  desc: "領養一隻自己的小狗，牠會學你說話",
  solo: true,
  icon: () => icoSvg(IC.bone),
  mount(el, ctx){
    const { esc, SFX } = ctx;
    el.classList.add("dgRoot"); document.body.classList.add("dgOn"); setTimeout(() => loadSmp(), 300);
    let alive = true, S0 = null, mode = "home", raf = 0, subs = [], pend = 0, pendT = 0, lastDraw = 0;
    const me8 = () => String(ctx.me.uid||"").slice(0,8);
    const now = () => Date.now();
    const clone = o => JSON.parse(JSON.stringify(o));
    const twH = () => new Date(now() + 8*3600e3).getUTCHours();
    const nameBy = u8 => { const m = (ctx.allMembers ? ctx.allMembers() : []).find(x => String(x.uid).slice(0,8) === u8); return m ? m.name : "家人"; };

    // ---------- 存檔 ----------
    function norm(st){ if(!st || typeof st !== "object") return { v:1 }; const d = st.d; if(d && typeof d === "object"){
        if(!BREEDS.some(b=>b.k===d.b)) d.b = "shiba"; d.n = String(d.n||"小狗").slice(0,10); d.born = +d.born || now(); d.t = +d.t || now();
        d.s = d.s && typeof d.s === "object" ? d.s : {}; for(const k of ["hun","cln","eng","joy"]){ const v = +d.s[k]; d.s[k] = isFinite(v) ? Math.max(0, Math.min(100, v)) : 80; }
        d.zz = d.zz ? 1 : 0; if(!PERS[d.p]) d.p = "act"; d.ds = (Array.isArray(d.ds) ? d.ds : []).map(okDes).filter(Boolean);   // 舊版（12/23）存在這裡的，開了會搬到自己的那份
        d.w = d.w && typeof d.w === "object" ? d.w : {};
        if(!(HATS[d.w.h] || /^u:[a-z0-9]{1,8}$/.test(d.w.h||""))) delete d.w.h; if(!NECKS[d.w.n]) delete d.w.n; if(d.w.c != null && !/^[a-z0-9]{1,8}$/.test(String(d.w.c))) delete d.w.c;
        d.rm = rmOf(d);
        const ho = d.w.ho; if(ho && typeof ho === "object"){ d.w.ho = { x: Math.max(-10, Math.min(10, +ho.x|0)), y: Math.max(-10, Math.min(10, +ho.y|0)), f: ho.f ? 1 : 0, r: Math.max(-60, Math.min(60, Math.round((+ho.r||0)/15)*15)) }; } else delete d.w.ho;
        st.log = Array.isArray(st.log) ? st.log.filter(x=>x && typeof x.a === "string").slice(-12) : [];
      } else delete st.d;
      return st; }
    // 現在的狀態（照時間算，睡飽了自己醒）。12/25：醒著時精神最低只會自己掉到 50（一天來一次的人打開就能玩）；玩累了低於 50 會慢慢回到 50，要更有精神就去睡覺
    let washed = false;   // 洗完澡、存檔還在路上：畫面先當作乾淨的，不然會閃一下又變髒
    function stats(d, t){ t = t || now(); let dt = Math.max(0, (t - d.t) / 3600e3); const o = Object.assign({}, d.s); let zz = d.zz;
      if(zz){ const full = Math.max(0, (100 - o.eng) / 50), a = Math.min(dt, full);
        o.eng += a*50; o.hun -= a*2.5; o.cln -= a*1.2; o.joy -= a*1; dt -= a; if(dt > 0){ zz = 0; } }
      if(!zz && dt > 0){ const P = PERS[d.p] || PERS.act; o.hun -= dt*5*P.hun; o.cln -= dt*2.8; o.eng = o.eng > 50 ? Math.max(50, o.eng - dt*5.5*P.eng) : Math.min(50, o.eng + dt*8); o.joy -= dt*6*P.joy; }
      for(const k in o) o[k] = Math.max(0, Math.min(100, o[k]));
      if(washed && S0 && d === S0.d) o.cln = 100;
      return Object.assign(o, { zz }); }
    const dog = () => S0 && S0.d;
    const stage = d => (now() - d.born >= GROW) ? "ad" : "pp";
    const setKey = d => d.b + "_" + stage(d);
    // 每個人各自養一隻（12/24）：存檔 "dog:uid前8碼"；可以切換去看別人的，但不能幫別人做任何事
    const dkey = u => "dog:" + u;
    const STS = {};   // uid8 → 那個人的小狗存檔
    let view = "";    // 現在在看誰的（uid8）
    const ro = () => view !== me8();
    const viewName = () => nameBy(view);
    async function commit(a, fn){
      if(ro()) return null;
      const ns = await ctx.update(dkey(me8()), st => { st = norm(st ? clone(st) : null); if(!st.d) return undefined; const d = st.d, t = now();
        const s = stats(d, t); d.s = { hun:s.hun, cln:s.cln, eng:s.eng, joy:s.joy }; d.zz = s.zz; d.t = t;
        if(fn(d) === false) return undefined;
        for(const k in d.s) d.s[k] = Math.round(Math.max(0, Math.min(100, d.s[k]))*10)/10;
        if(a) st.log = (st.log||[]).concat([{ u: me8(), a, t }]).slice(-12);
        return st; });
      if(ns){ STS[me8()] = norm(clone(ns)); if(!ro()) S0 = STS[me8()]; paintTop(); }
      else if(ctx.updErr && ctx.updErr()) ctx.toast("沒有存到，網路好像不太穩，等一下再試試");
      return ns; }
    function addJoy(n){ pend += n; if(!pendT) pendT = setTimeout(flushJoy, 12000); }
    function flushJoy(){ clearTimeout(pendT); pendT = 0; if(!pend || !dog() || ro()){ pend = 0; return; } const n = pend; pend = 0; commit(null, d => { d.s.joy += n; }); }

    // ---------- 聲音 ----------
    const ac = () => { try{ return SFX.audioCtx ? SFX.audioCtx() : null; }catch(e){ return null; } };
    const soundOn = () => SFX.on !== false;
    // 小狗的叫聲（12/23：WebAudio 合成，像真的小狗：汪汪、嗚嗚撒嬌、哈哈喘氣、打呼）
    const VP = { shiba:1, jack:1.08, dach:0.92 };   // 各品種的音高
    const vm = () => { const d = dog(); return (d ? VP[d.b] || (BREEDS.find(b => b.k === d.b) || {}).vp || 1 : 1) * (d && stage(d) === "pp" ? 1.06 : 0.9); };
    const vout = c => { if(!vout.n || vout.n.context !== c){ const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; const g = c.createGain(); g.gain.value = 0.85; comp.connect(g); g.connect(c.destination); vout.n = comp; } return vout.n; };
    function noiseBuf(c){ if(noiseBuf.b && noiseBuf.b.sampleRate === c.sampleRate) return noiseBuf.b; const len = c.sampleRate, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0); for(let i=0;i<len;i++) d[i] = Math.random()*2-1; return noiseBuf.b = b; }
    // 真的狗叫錄音（sounds/dog/，站長給的音檔剪成一聲一聲）：用播放速度變音高，配合品種、大小、心情
    const SMPN = ["bark1","bark2","bark3","bark4","bark5","whine1","whine2","whine3","whine4","pant","snore1","snore2","snore3"], SMP = {};
    let smpP = null;
    function loadSmp(){ if(smpP) return smpP; const c = ac(); if(!c) return null;
      smpP = Promise.all(SMPN.map(n => fetch(`sounds/dog/${n}.mp3?v=1`).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => new Promise((ok, no) => c.decodeAudioData(b, ok, no))).then(buf => { SMP[n] = buf; }).catch(() => {})));
      return smpP; }
    let lastSrc = [];
    function smp(kind, rate, vol, delay){ const c = ac(); if(!c || !soundOn()) return 0; const list = SMPN.filter(n => n.startsWith(kind) && SMP[n]); if(!list.length){ loadSmp(); return 0; }
      const b = SMP[pick(list)], s = c.createBufferSource(); s.buffer = b; const r = rate * (1 + (Math.random()-.5)*0.06); s.playbackRate.value = r;
      const g = c.createGain(); g.gain.value = vol == null ? 1 : vol; s.connect(g); g.connect(vout(c)); s.start(c.currentTime + (delay||0) + 0.01);
      lastSrc.push(s); if(lastSrc.length > 8) lastSrc.shift(); return b.duration / r; }
    // 汪汪：hi＝開心（音高一點、快一點）
    function bark(n, hi){ const m = vm() * (hi ? 1.1 : 1); let t = 0; for(let i=0;i<(n||1);i++){ const d = smp("bark", m, 1, t); t += Math.max(0.16, d*0.85) + Math.random()*0.05; } }
    // 嗚嗚：sad＝比較低、比較慢（不開心）；soft＝小聲撒嬌（被摸）
    function whine(sad, soft){ smp("whine", vm() * (sad ? 0.9 : 1.05), soft ? 0.45 : 0.85); }
    // 喘氣：玩完、洗完、開心
    function pant(n){ smp("pant", vm() * 0.98, 0.22); }
    // 打呼
    function snore(){ smp("snore", 0.92 + Math.random()*0.12, 0.55); }
    function stopVoice(){ lastSrc.forEach(s => { try{ s.stop(); }catch(e){} }); lastSrc = []; }
    // 平常自己會叫：15～40 秒一次，看心情
    let selfT = now() + 6000 + Math.random()*6000;
    const per = () => PERS[(dog() || {}).p] || PERS.act;
    function selfVoice(s){ const t = now(); if(t < selfT || !geo) return; const P = per(), pk = dog().p; selfT = t + P.voice[0] + Math.random()*(P.voice[1]-P.voice[0]);
      if(document.hidden) return;
      if(s.zz){ if(mode === "home"){ snore(); selfT = t + 5000 + Math.random()*3000; } return; }
      if(mode !== "home" || clip || eatT > t || beh && (beh.k === "wreck" || beh.k === "fake")) return;
      if(s.hun < 30){ whine(); play("look"); say(pick(["嗚嗚…肚子餓了","汪…（看著碗）","想吃飯～"])); return; }
      if(s.joy < 25){ whine(true); say(pick(["嗚…陪我玩嘛","摸摸我好不好"])); return; }
      if(s.eng < 20){ snore(); play("look"); return; }
      if(s.cln < 30){ whine(false, true); startBeh("scratch"); say(pick(["身上黏黏的…","（抓抓抓）好癢喔","我想洗澡～","嗅嗅…是我臭臭的嗎？"])); return; }
      const r = Math.random();
      if(Math.random() < .35) say(pick(P.say));
      if(pk === "calm"){ if(r < .5){ play("look"); whine(false, true); } else if(r < .8) play("bob"); else { play("paw"); smp("bark", vm()*0.95, 0.5); } return; }
      if(pk === "cling"){ if(r < .5){ play("paw"); whine(false, true); } else { play("happy"); bark(1, true); } return; }
      if(pk === "food"){ if(r < .45){ play("look"); whine(false, true); } else { play("happy"); bark(1, true); } return; }
      if(r < .5){ play(Math.random() < .5 ? "jump" : "happy"); bark(2 + (Math.random() < .4 ? 1 : 0), true); }
      else if(r < .8){ play("happy"); pant(4); }
      else { play("paw"); bark(1); }
    }
    const blip = (f, d, o) => { try{ if(SFX.tone) SFX.tone(f, d||0.08, Object.assign({ vol:0.18, type:"triangle" }, o||{})); }catch(e){} };
    const giggle = () => { [900,1150,1000,1300].forEach((f,i)=>blip(f, 0.06, { delay:i*0.07 })); };
    const chomp = () => { blip(220, 0.05, { type:"square", vol:0.12 }); };
    const splash = () => { const c = ac(); if(!c || !soundOn()) return; const t = c.currentTime, len = c.sampleRate*0.5, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0); for(let i=0;i<len;i++) d[i] = (Math.random()*2-1) * Math.pow(1-i/len, 2);
      const s = c.createBufferSource(); s.buffer = b; const f = c.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 1500; const g = c.createGain(); g.gain.value = 0.25; s.connect(f); f.connect(g); g.connect(c.destination); s.start(t); };

    // ---------- 動畫 ----------
    let clip = null, ci = 0, cT = 0, idleT = now() + 3000, fx = [], suds = [], ball = null, talkLv = 0, faceHold = 0, holdF = -1, eatT = 0, shake = 0;
    function play(name, opt){ const st = setOf(setKey(dog())); if(!st) return; const f = st.S.c[name]; if(!Array.isArray(f)) return; clip = { name, f, loop: opt && opt.loop, done: opt && opt.done, t0: now() }; ci = 0; cT = now(); }
    // 走來走去、轉圈圈、追尾巴…（12/24 站長：動作要豐富多元一點）
    const pos = { x: CX, tx: CX, sp: 0.6, face: -1, hop: 0 };   // face：往哪邊走（-1 左、1 右）。圖本來尾巴在右邊，所以往右走要翻面讓尾巴在後面
    let beh = null, faceT = 0;
    const XMIN = 30, XMAX = 130;
    function goTo(x, sp){ pos.tx = Math.max(XMIN, Math.min(XMAX, x)); pos.sp = sp || 0.6; }
    function startBeh(k){ const t = now(), s = stats(dog()); beh = { k, t0: t, n: 0 };
      switch(k){
        case "walk": goTo(XMIN + Math.random()*(XMAX-XMIN), 0.55); break;
        case "zoom": goTo(pos.x < CX ? XMAX : XMIN, 2.2); beh.back = true; bark(1, true); break;
        case "sniff": goTo(pos.x + (Math.random() < .5 ? -1 : 1)*(10 + Math.random()*14), 0.3); break;
        case "window": goTo(44, 0.6); break;
        case "bowl": goTo(126, s.hun < 50 ? 0.9 : 0.6); break;
        case "beg": goTo(CX, 0.8); break;
        case "tail": case "spin": beh.end = t + (k === "tail" ? 1500 : 900); play(k === "tail" ? "paw" : "happy", { loop: true }); break;
        case "hop": play("jump"); beh.end = t + 900; break;
        case "scratch": play("paw"); beh.end = t + 800; break;
        case "yawn": beh.end = t + 1500; break;
        case "lie": case "fake": beh.end = t + (k === "fake" ? 2600 : 3500); break;
        case "wreck": wreckStart(); break;
        default: play(k); beh = null; }
    }
    function stepMove(){ const t = now(), d = pos.tx - pos.x;
      if(Math.abs(d) > 0.6){ pos.x += Math.sign(d) * Math.min(Math.abs(d), pos.sp); pos.face = Math.sign(d); pos.hop = Math.floor(t / (pos.sp > 1.5 ? 70 : 140)) % 2; pos.mv = t; return true; } if(!beh && pos.face > 0 && t - (pos.mv||0) > 1500) pos.face = -1;   // 停下來一下就轉回正面（尾巴在右邊）
      pos.x = pos.tx; pos.hop = 0; return false; }
    function stepBeh(){ if(!beh) return; const t = now(), b = beh, k = b.k;
      const arrived = Math.abs(pos.tx - pos.x) <= 0.6;
      if(k === "zoom"){ if(arrived){ if(b.back){ b.back = false; goTo(CX + (Math.random()-.5)*30, 2.2); } else { play("happy"); pant(4); beh = null; } } return; }
      if(k === "window"){ if(arrived && !b.at){ b.at = t; pos.face = -1; play("look"); if(Math.random() < .4) say(pick(["外面有什麼？","有小鳥！","（看著窗外）"])); } if(b.at && t - b.at > 2400){ beh = null; } return; }
      if(k === "bowl"){ if(arrived && !b.at){ b.at = t; pos.face = 1; play("look"); const s = stats(dog()); if(s.hun < 60){ whine(false, true); say(pick(["碗空空的…","肚子餓了～"])); } else say(pick(["（聞聞碗）","還有一點點"])); } if(b.at && t - b.at > 2000) beh = null; return; }
      if(k === "beg"){ if(arrived && !b.at){ b.at = t; pos.face = -1; play("paw", { loop: true }); whine(false, true); say(pick(["摸摸我～","陪我玩嘛","看我看我！"])); } if(b.at && t - b.at > 1800){ clip = null; beh = null; } return; }
      if(k === "walk" || k === "sniff"){ if(arrived){ if(k === "sniff" && !b.at){ b.at = t; play("look"); } if(!b.at || t - b.at > 900) beh = null; } return; }
      if(k === "tail" || k === "spin"){ if(t > faceT){ pos.face = -pos.face; faceT = t + (k === "tail" ? 160 : 120); if(k === "tail") pos.x += pos.face * 1.5; } if(t > b.end){ clip = null; beh = null; if(k === "tail") say(pick(["抓不到…","（頭暈）"])); } return; }
      if(k === "wreck"){ wreckStep(arrived); return; }
      if(k === "scratch"){ shake = Math.max(shake, t + 60); if(t > b.end) beh = null; return; }
      if(t > (b.end || 0)) beh = null; }
    // ---------- 拆家（12/29 使用者想看）：咬枕頭、衛生紙、拖鞋，弄得滿地都是再裝無辜；只是演戲，不存檔、不扣數值、不會弄壞佈置 ----------
    const WRK = {
      pillow: { c:{ O:"#5a3b2e", A:"#8fb4ea", B:"#c3dafa", W:"#ffffff", D:"#e3ddea" }, a:["O............O","OOOOOOOOOOOOOO",".OBAABAABAABO.",".OBAABAABAABO.",".OBAABAABAABO.",".OBAABAABAABO.","OOOOOOOOOOOOOO","O............O"], b:["O....WW......O","OOO.WWWWD.OOOO",".OBOWWDWWWOABO",".OBAOWWWWOAABO",".OBAAOWDOBAABO",".OBAABOOBAABO.","OOOOOOOOOOOOOO","O............O"], bit:["#ffffff","#f3eef8","#e3ddea"], t:"fluff" },
      slip: { c:{ O:"#5a3b2e", A:"#f59aa6", B:"#ffd3da", W:"#fff6e6", D:"#d9788a" }, a:["....OOOOO.....","..OOBBBBBOO...",".OBBBWWBBBAO..","OBBBWWWWBBAAOO","OAAABWWBAAOWWO","OAAAAAAAAOWWWO","ODDDDDDDDDDDDO",".OOOOOOOOOOOO."], b:["....OOO.......","..OOBBBO......",".OBBBWWO.OO...","OBBBWWO.OBAOOO","OAAABOWOBAOWWO","OAAAAOWAAOWWWO","ODDDDDODDDDDDO",".OOOOO.OOOOOO."], bit:["#f59aa6","#ffd3da","#fff6e6"], t:"scrap" },
      paper: { c:{ O:"#6b5b66", W:"#ffffff", D:"#e6e0ee", B:"#c99a6c" }, a:["..OOOOOO..",".OWWWWWDO.","OWWOOWWDDO","OWOBBOWDDO","OWOBBOWDDO","OWWOOWWDDO",".OWWWWWDO.","..OOOOOO.."], b:["...OOOO...","..OWWWDO..",".OWOOWDDO.",".OOBBOWDO.",".OOBBOWDO.",".OWOOWDDO.","..OWWWDO..","...OOOO..."], bit:["#ffffff","#efeaf5"], t:"scrap" } };
    let wr = null, wreckT = now() + 45000;   // wr：現在這一場；wreckT：下一次最快什麼時候
    const wrPix = (g, rows, C, x, y, k, fl) => rows.forEach((r,j) => { for(let i=0;i<r.length;i++){ const q = C[r[fl ? r.length-1-i : i]]; if(q){ g.fillStyle = q; g.fillRect(Math.round(x+i*k), Math.round(y+j*k), k, k); } } });
    function rip(v){ const c = ac(); if(!c || !soundOn()) return; const n = Math.floor(c.sampleRate*0.12), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for(let i=0;i<n;i++) d[i] = (Math.random()*2-1) * Math.pow(1-i/n, 1.5) * (Math.floor(i/260)%2 ? 1 : .35);
      const s = c.createBufferSource(); s.buffer = b; const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1900 + Math.random()*900; const g = c.createGain(); g.gain.value = v || .16; s.connect(f); f.connect(g); g.connect(c.destination); s.start(); }
    function wreckStart(kind){ const ks = Object.keys(WRK); kind = WRK[kind] ? kind : pick(ks); const x = kind === "paper" ? 44 : pick([54, 104]); wr = { k: kind, ph: 0, x, deb: [], tr: [], n: 0, a: now() }; beh = { k: "wreck", t0: now(), n: 0 }; goTo(x, 0.7); say(pick(["嗯？這是什麼…","（盯～）","嘿嘿…"])); }
    const wrDrop = () => { const d = 14*(stage(dog()) === "ad" ? 4 : 3); return Math.max(24, Math.min(LW-24, pos.x + (pos.x > CX ? -d : d))); };   // 吐在旁邊，不要被自己擋住
    const wrS = () => stage(dog()) === "ad" ? 3 : 2;   // 長大的狗嘴裡的東西也大一點
    const wrFloor = (g, w, K) => { const r = w.torn ? K.b : K.a, q = wrS(); g.fillStyle = "rgba(90,40,50,.2)"; ell(g, Math.round(w.x), BASE+6, r[0].length*q/2+1, 2); wrPix(g, r, K.c, w.x - r[0].length*q/2, BASE + 6 - r.length*q, q); };
    const mouthAt = () => geo ? { x: geo.hx, y: geo.y0 + (geo.E[3] + 3) * geo.k } : { x: pos.x, y: BASE - 40 };
    function wreckStep(arrived){ const t = now(), w = wr; if(!w){ beh = null; return; } const K = WRK[w.k];
      const bit = (x, y) => { if(w.deb.length < 60) w.deb.push({ x: Math.round(Math.max(4, Math.min(LW-8, x + (Math.random()-.5)*46))), y: Math.round(BASE - 14 + Math.random()*24), c: pick(K.bit), s: 2 + Math.floor(Math.random()*3), a: t }); addFx(K.t, x, y, { vx:(Math.random()-.5)*1.7, vy:-0.7-Math.random()*1.1, gr:0.022, life:1100, c: pick(K.bit), s: 2 + Math.floor(Math.random()*3) }); };
      if(w.ph === 0){ if(arrived){ w.ph = 1; w.p1 = t; w.leg = 0; clip = null; smp("bark", vm()*0.8, 0.45); if(w.k === "paper") goTo(118, 1.7); } return; }
      if(w.ph === 1){ const m = mouthAt(), done = () => { w.ph = 2; w.p2 = t; w.torn = true; w.x = wrDrop(); pos.tx = pos.x; pos.face = -1; faceT = 0; };
        if(w.k === "paper"){ const l = w.tr[w.tr.length-1]; if(!l || Math.abs(l[0]-pos.x) > 3) w.tr.push([Math.round(pos.x), Math.round((w.leg%3-1)*7 + Math.sin(pos.x/7 + w.leg*2)*3)]);
          if(t - (w.lt||0) > 260){ w.lt = t; bit(m.x + (Math.random()-.5)*16, m.y); rip(.1); } if(arrived){ w.leg++; if(w.leg > 3) done(); else goTo(w.leg % 2 ? 40 : 118, 1.9); } return; }
        if(t > faceT){ pos.face = -pos.face; faceT = t + 130; w.n++; if(w.n % 2 === 0) for(let i=0;i<4;i++) bit(m.x + (Math.random()-.5)*34, m.y - 4); if(w.n % 3 === 0) rip(); if(w.n === 9) smp("bark", vm()*0.75, 0.5); if(w.n > 7) w.torn = true; }
        if(t - w.p1 > 3000) done(); return; }
      if(w.ph === 2){ if(!w.said && t - w.p2 > 800){ w.said = 1; say(pick(["不是我弄的…","它自己壞掉的！","（裝無辜）"]), 2600); whine(false, true); }
        if(t - w.p2 > 3600){ beh = null; idleT = t + 2500; } } }
    function wreckEnd(quick){ if(!wr) return; const w = wr; wr = null; wreckT = now() + 200000 + Math.random()*160000; if(quick) w.deb.slice(0, 14).concat([{ x:w.x, y:BASE-4 }]).forEach(d => addFx("star", d.x, d.y, { vy:-0.35, life:700 })); if(beh && beh.k === "wreck") beh = null; pos.tx = pos.x; }
    // 點到牠：正在拆＝被抓包；拆完了＝趴下裝睡，順便收乾淨。點地上的東西＝幫忙收拾
    function wreckTap(z){ const w = wr; if(w.ph < 2){ if(!z) return false; if(w.ph === 0){ wreckEnd(); say(pick(["沒有啦，我只是看看","…被發現了"])); return true; } w.ph = 2; w.p2 = now() - 800; w.said = 1; w.torn = true; w.x = wrDrop(); pos.tx = pos.x; pos.face = -1; play("jump"); say(pick(["啊！被抓到了","！！！"]), 1600); return true; }
      wreckEnd(true); if(z){ clip = null; pos.face = -1; startBeh("fake"); say("Zzz…（裝睡）", 2400); } else { SFX.select && SFX.select(); say(pick(["收乾淨了～","謝謝你幫我收拾"])); } return true; }
    // 地上的碎片和紙（小狗後面）
    function drawWreck(g){ const w = wr; if(!w) return; const t = now(), K = WRK[w.k]; if(w.ph === 2 && t - w.p2 > 16000){ wreckEnd(); return; } if(mode !== "home" || stats(dog()).zz){ wreckEnd(); return; }
      if(w.ph === 2 && t - w.p2 > 13500 && Math.floor(t/160)%2) return;   // 快收掉前閃一閃
      const T = w.tr; for(let i=1;i<T.length;i++){ const [x0,y0] = T[i-1], [x1,y1] = T[i], n = Math.max(1, Math.abs(x1-x0)); for(let q=0;q<=n;q++){ const x = Math.round(x0+(x1-x0)*q/n), y = BASE + Math.round(y0+(y1-y0)*q/n); g.fillStyle = "#b8adc4"; g.fillRect(x, y+4, 1, 1); g.fillStyle = x%6 === 0 ? "#ddd5e6" : "#ffffff"; g.fillRect(x, y, 1, 4); } }
      for(const d of w.deb){ if(t - d.a < 700) continue; const s = d.s; g.fillStyle = "rgba(90,59,46,.35)"; g.fillRect(d.x, d.y+s, s+1, 1); g.fillStyle = d.c; g.fillRect(d.x, d.y, s+1, s); if(K.t === "fluff"){ g.fillRect(d.x+1, d.y-1, s, 1); g.fillRect(d.x-1, d.y+1, 1, Math.max(1,s-1)); } }
      if(w.ph === 2) wrFloor(g, w, K); }
    // 咬在嘴巴上（小狗前面）、裝無辜的汗
    function drawWreckTop(g){ const w = wr; if(!w || !geo || mode !== "home") return; const t = now(), K = WRK[w.k], m = mouthAt(), q = wrS(); if(w.ph === 0) wrFloor(g, w, K);
      if(w.ph === 1){ const r = w.torn ? K.b : K.a, sw = w.k === "paper" ? 0 : (pos.face > 0 ? 7 : -7), W = r[0].length; wrPix(g, r, K.c, m.x - W*q/2 + sw, m.y - 2 + (w.k === "paper" ? pos.hop*2 : w.n%2 ? -2 : 1), q, pos.face > 0); }
      if(w.ph === 2 && beh && beh.k === "wreck"){ const x = geo.hx + 9*geo.k, y = geo.y0 + (geo.E[1]-3)*geo.k + Math.floor((t - w.p2)/220)%5; g.fillStyle = OL; g.fillRect(x+1, y-1, 2, 1); g.fillRect(x, y, 4, 5); g.fillStyle = "#7fc4ff"; g.fillRect(x+1, y, 2, 4); g.fillStyle = "#dff3ff"; g.fillRect(x+1, y+1, 1, 1); } }
    const LIE = -7, SHUT = -8; let lieFlip = false;   // LIE＝趴著、SHUT＝坐著閉眼（長大的閉眼那格有抬腳，只借眼睛）
    function frameIdx(set){ const c = set.S.c, t = now(), d = dog(), s = stats(d);
      if(mode === "talk" && talk.st === "play") return talkLv > 0.035 ? c.mouth : c.open;
      if(mode === "talk" && talk.st === "rec") return c.open;
      if(eatT > t) return Math.floor(t/140)%2 ? c.mouth : c.open;
      if(holdF >= 0 && faceHold > t) return holdF;
      if(s.zz && !clip) return LIE;
      if(beh && beh.k === "yawn") return (t - beh.t0) < 700 ? c.mouth : SHUT;
      if(beh && (beh.k === "lie" || beh.k === "fake")) return LIE;
      if(beh && beh.k === "wreck" && wr && wr.ph){ if(wr.ph === 2) return c.open; if(wr.k !== "paper") return Math.floor(t/130)%2 ? c.mouth : c.open; }
      if(!clip && Math.abs(pos.tx - pos.x) > 0.6){ const f = c.bob; return f[Math.floor(t / (pos.sp > 1.5 ? 60 : 110)) % f.length]; }
      if(clip){ const step = Math.floor((t - cT) / TICK); if(step >= clip.f.length){ if(clip.loop){ cT = t; return clip.f[0]; } const dn = clip.done; clip = null; if(dn) dn(); return c.open; } return clip.f[step]; }
      if(t > idleT && !beh){ const P = per(); idleT = t + P.idle[0] + Math.random()*(P.idle[1]-P.idle[0]);
        if(mode !== "home"){ play("look"); return frameIdx(set); }
        if(s.eng < 25){ startBeh(Math.random() < .5 ? "yawn" : "lie"); return frameIdx(set); }
        const W = P.b || P.w; let r = Math.random() * Object.values(W).reduce((a,b)=>a+b,0), k = "bob"; for(const [n, w] of Object.entries(W)){ if(r < w){ k = n; break; } r -= w; }
        if(Math.min(s.hun, s.cln, s.joy) < 25 && /^(zoom|spin|hop|tail)$/.test(k)) k = s.cln < 25 ? "scratch" : "sniff";   // 不舒服的時候不會蹦蹦跳跳
        if(s.hun < 35 && Math.random() < .5) k = "bowl"; else if(s.cln < 30 && Math.random() < .4) k = "scratch";
        if(k === "wreck" && (wr || t < wreckT || ro())) k = "bob";
        startBeh(k); return frameIdx(set); }
      if(s.eng < 25 && Math.floor(t/2500)%3 !== 1) return SHUT;
      return Math.floor(t/2600)%9 === 0 ? SHUT : c.open;   // 偶爾眨眼
    }

    // ---------- 房間 ----------
    function room(g, s){ const h = twH(), night = h >= 19 || h < 6, dusk = h >= 17 && h < 19;
      g.fillStyle = "#ffe9ee"; g.fillRect(0,0,LW,LH);
      g.fillStyle = "#fff4f6"; for(let x=4;x<LW;x+=12) g.fillRect(x,0,5,104);
      g.fillStyle = "#f6cdd8"; g.fillRect(0,96,LW,12); g.fillStyle = "#e3a9b8"; g.fillRect(0,95,LW,2); g.fillRect(0,107,LW,1);
      drawWall(g, s, night, dusk);
      // 地板
      g.fillStyle = "#e9bc8c"; g.fillRect(0,108,LW,LH-108);
      g.fillStyle = "#d29a68"; for(let y=114;y<LH;y+=8){ g.fillRect(0,y,LW,1); for(let x=((y/8)%2)*20; x<LW; x+=40) g.fillRect(x,y-7,1,7); }
      // 地毯
      g.fillStyle = "#e58fa6"; ell(g, CX, BASE-2, 58, 11); g.fillStyle = "#f7c2d0"; ell(g, CX, BASE-2, 55, 9); g.fillStyle = "#fbe0e8"; for(let x=CX-48;x<CX+48;x+=8) g.fillRect(x, BASE-2, 2, 1);
      // 12/24 站長：睡覺要關燈 → 天花板吊燈（醒著亮、睡覺關掉）＋睡覺時小狗躺在狗窩上
      const on = !(s && s.zz); g.fillStyle = OL; g.fillRect(CX-1, 0, 2, 14); g.fillRect(CX-9, 14, 18, 2); g.fillRect(CX-11, 16, 22, 6);
      g.fillStyle = on ? "#ffd8a8" : "#8a7a8c"; g.fillRect(CX-10, 17, 20, 4); g.fillStyle = on ? "#fff4c8" : "#5e5466"; g.fillRect(CX-4, 22, 8, 3);
      if(on && night){ g.fillStyle = "rgba(255,236,170,.16)"; for(let y=25; y<108; y+=2){ const w = 6 + (y-25)*0.55; g.fillRect(CX - w, y, w*2, 2); } }
      if(s && s.zz) bed(g, 0);
      // 碗
      const full = s && s.hun > 40; g.fillStyle = OL; g.fillRect(132,126,22,8); g.fillStyle = "#e56f92"; g.fillRect(133,127,20,6); g.fillStyle = "#f59aa6"; g.fillRect(133,127,20,2);
      if(full){ g.fillStyle = "#9a6440"; g.fillRect(135,124,16,3); g.fillStyle = "#c98a5a"; [[137,123],[141,123],[145,123],[148,124]].forEach(([x,y])=>g.fillRect(x,y,2,1)); }
    }
    const bedX = () => stage(dog()) === "ad" ? CX - 8 : CX;   // 長大的狗窩比較大，往左一點才不會壓到碗
    // 狗窩：後面的圍邊＋軟墊（0）先畫，小狗畫好再蓋上前面的圍邊（1）；大小跟著小狗
    function bed(g, front){ const R = stage(dog()) === "ad" ? 62 : 50, C = bedX(), y = BASE - 1; if(!front){ g.fillStyle = OL; ell(g, C, y-5, R, 13); g.fillStyle = "#7fa6e0"; ell(g, C, y-5, R-1, 12); g.fillStyle = "#5f86c4"; ell(g, C, y-4, R-6, 9); g.fillStyle = "#dbe8fb"; ell(g, C, y-2, R-7, 8); g.fillStyle = "#c3d8f6"; for(let x=C-R+16; x<C+R-14; x+=9){ g.fillRect(x, y-3, 3, 1); g.fillRect(x+4, y+1, 3, 1); } return; }
      for(let x=-R; x<=R; x++){ const u = x/R, e = Math.sqrt(Math.max(0, 1-u*u)), t = Math.round(y - 3 + e*3), b = Math.round(y - 3 + e*12); if(b - t < 2) continue; g.fillStyle = OL; g.fillRect(C+x, t, 1, b-t+1); g.fillStyle = "#8fb4ea"; g.fillRect(C+x, t+1, 1, b-t-1); g.fillStyle = "#c3dafa"; g.fillRect(C+x, t+1, 1, 2); g.fillStyle = "#6c94d2"; if(b-t > 6) g.fillRect(C+x, b-2, 1, 2); }
      const P = (x,y2,w,h) => g.fillRect(C+x, y+y2, w, h); g.fillStyle = "#fff6e6"; P(-2,5,5,2); P(-1,4,3,1); P(-4,3,1,1); P(-2,2,1,1); P(1,2,1,1); P(3,3,1,1); }   // 圍邊中間一個小肉球
    // ---------- 牆上的東西 ----------
    function drawItem(g, k, ox, oy, night, dusk){ g.save(); g.translate(ox, oy);
      if(k === "win"){ g.translate(-8, -10);
        g.fillStyle = OL; g.fillRect(14,14,46,42); g.fillStyle = night ? "#2f2a5c" : dusk ? "#ffbe93" : "#bfe6ff"; g.fillRect(17,17,40,36);
        if(night){ g.fillStyle = "#fff3b0"; [[22,22],[44,20],[50,34],[28,40],[38,28]].forEach(([x,y])=>g.fillRect(x,y,1,1)); g.fillStyle = "#ffe48a"; g.fillRect(44,24,5,5); g.fillStyle = "#2f2a5c"; g.fillRect(46,23,4,4); }
        else { g.fillStyle = "#fff"; g.fillRect(22,26,9,3); g.fillRect(24,24,5,2); g.fillRect(42,36,10,3); g.fillRect(44,34,5,2); if(dusk){ g.fillStyle = "#ff8a5c"; g.fillRect(36,44,8,6); } }
        g.fillStyle = OL; g.fillRect(36,17,2,36); g.fillRect(17,34,40,2);
        g.fillStyle = "#f59aa6"; g.fillRect(10,12,6,48); g.fillRect(58,12,6,48); g.fillStyle = "#e56f92"; for(let y=14;y<60;y+=4){ g.fillRect(12,y,1,2); g.fillRect(60,y,1,2); }
        g.fillStyle = OL; g.fillRect(8,10,58,3); }
      else if(k === "pic"){ g.translate(-104, -22);
        g.fillStyle = OL; g.fillRect(104,22,34,28); g.fillStyle = "#fffaf2"; g.fillRect(106,24,30,24); g.fillStyle = "#f59aa6"; [[118,32,6,5],[112,29,3,3],[117,27,3,3],[122,27,3,3],[127,29,3,3]].forEach(r=>g.fillRect(...r)); }
      else if(k === "clock"){ g.fillStyle = OL; ell(g, 10, 10, 10, 10); g.fillStyle = "#ffd24a"; ell(g, 10, 10, 9, 9); g.fillStyle = "#fffaf2"; ell(g, 10, 10, 7, 7);
        g.fillStyle = "#e56f92"; [[10,3],[17,10],[10,17],[3,10]].forEach(([x,y]) => g.fillRect(x, y, 1, 1));
        const t = new Date(now() + 8*3600e3), hh = (t.getUTCHours() % 12) + t.getUTCMinutes()/60, mm = t.getUTCMinutes();
        const hand = (a, len, c) => { g.fillStyle = c; for(let i=0;i<=len;i+=0.5) g.fillRect(Math.round(10 + Math.sin(a)*i), Math.round(10 - Math.cos(a)*i), 1, 1); };
        hand(mm/60*Math.PI*2, 6, "#9a6440"); hand(hh/12*Math.PI*2, 4, OL); g.fillStyle = OL; g.fillRect(10, 10, 1, 1); }
      else if(k === "shelf"){ g.fillStyle = OL; g.fillRect(0, 14, 32, 4); g.fillStyle = "#c98a5a"; g.fillRect(1, 15, 30, 2); g.fillStyle = OL; g.fillRect(4, 18, 2, 2); g.fillRect(26, 18, 2, 2);
        g.fillStyle = OL; g.fillRect(3, 7, 10, 7); g.fillStyle = "#e56f92"; g.fillRect(4, 8, 8, 6); g.fillStyle = "#5fbf7f"; g.fillRect(5, 3, 2, 4); g.fillRect(8, 1, 2, 6); g.fillRect(10, 4, 2, 3); g.fillStyle = "#3f9c5f"; g.fillRect(8, 1, 1, 6);
        g.fillStyle = OL; g.fillRect(17, 3, 5, 11); g.fillRect(22, 5, 5, 9); g.fillStyle = "#7fc4ff"; g.fillRect(18, 4, 3, 10); g.fillStyle = "#ffd24a"; g.fillRect(23, 6, 3, 8); g.fillStyle = "#fffaf2"; g.fillRect(18, 7, 3, 1); g.fillRect(23, 9, 3, 1); }
      g.restore(); }
    function wallArt(des){ const key = "wa_" + des.id + des.p; if(cache[key]) return cache[key]; const c = document.createElement("canvas"); c.width = WW; c.height = WH; const g = c.getContext("2d");
      for(let i=0;i<des.p.length;i++){ const ch = des.p[i]; if(ch === ".") continue; g.fillStyle = DPAL[parseInt(ch,16)]; g.fillRect(i%WW, Math.floor(i/WW), 1, 1); } return cache[key] = c; }
    const artOf = id => (DS[view] || []).find(x => x.id === id && x.k === "w") || findDes(id, "w");
    // 牆上現在有的東西（畫的順序＝後面的在上面）
    function wallItems(d){ const r = rmOf(d), out = [];
      for(const k in WALL){ const ps = wpos(r, k); if(ps){ const sc = ps[2] || 1; out.push({ t:"b", k, x: ps[0], y: ps[1], sc, w: Math.round(WALL[k].w*sc), h: Math.round(WALL[k].h*sc) }); } }
      r.a.forEach(([id, x, y, sc]) => { const des = artOf(id); sc = sc || 1; if(des) out.push({ t:"a", k: id, x, y, sc, w: Math.round(WW*sc), h: Math.round(WH*sc), des }); });
      return out; }
    let rdrag = null, rsel = null;
    const icv = {};
    function itemCv(k, night, dusk){ const key = k + (night ? "n" : dusk ? "d" : "") + (k === "clock" ? Math.floor(now()/60e3) : ""); if(icv[k] && icv[k].key === key) return icv[k].c;
      const c = (icv[k] && icv[k].c) || document.createElement("canvas"); c.width = WALL[k].w; c.height = WALL[k].h; drawItem(c.getContext("2d"), k, 0, 0, night, dusk); icv[k] = { key, c }; return c; }
    function drawWall(g, s, night, dusk){ const items = wallItems(dog());
      items.forEach(it => { if(it.t === "b"){ if(it.sc === 1) drawItem(g, it.k, it.x, it.y, night, dusk); else g.drawImage(itemCv(it.k, night, dusk), it.x, it.y, it.w, it.h); } else g.drawImage(wallArt(it.des), it.x, it.y, it.w, it.h); });
      if(mode === "room") items.forEach(it => { const sel = (rdrag && rdrag.k === it.k) || rsel === it.k; g.fillStyle = sel ? "#e56f92" : "rgba(229,111,146,.75)";
        for(let x=it.x-1; x<=it.x+it.w; x++) if(sel || (x+it.y) % 3 === 0){ g.fillRect(x, it.y-1, 1, 1); g.fillRect(x, it.y+it.h, 1, 1); }
        for(let y=it.y-1; y<=it.y+it.h; y++) if(sel || (y+it.x) % 3 === 0){ g.fillRect(it.x-1, y, 1, 1); g.fillRect(it.x+it.w, y, 1, 1); } }); }
    function freeSpot(d){ const items = wallItems(d), C = [[64,40],[16,64],[112,60],[100,8],[20,8],[64,64],[8,40],[124,30]];
      for(const [x,y] of C){ if(!items.some(it => x < it.x+it.w && x+WW > it.x && y < it.y+it.h && y+WH > it.y)) return [x, y]; } return [64, 40]; }
    function itemAt(p){ const items = wallItems(dog()); for(let i=items.length-1;i>=0;i--){ const it = items[i]; if(p.x >= it.x-2 && p.x <= it.x+it.w+2 && p.y >= it.y-2 && p.y <= it.y+it.h+2) return it; } return null; }
    function setItemPos(it, x, y){ const d = dog(), r = rmOf(d); x = Math.round(Math.max(0, Math.min(LW - it.w, x))); y = Math.round(Math.max(0, Math.min(WALL_Y - it.h, y)));
      if(it.t === "b") r.b[it.k] = it.sc !== 1 ? [x, y, it.sc] : [x, y]; else { const e = r.a.find(z => z[0] === it.k); if(e){ e[1] = x; e[2] = y; } } d.rm = r; }
    // 放大縮小（中心不動）
    function setItemSc(k, dir){ const it = wallItems(dog()).find(z => z.k === k); if(!it) return; const bw = it.t === "b" ? WALL[k].w : WW, bh = it.t === "b" ? WALL[k].h : WH;
      const i = SCS.indexOf(it.sc), ns = SCS[Math.max(0, Math.min(SCS.length - 1, i + dir))]; if(ns === it.sc || fitSc(ns, bw, bh) !== ns){ SFX.tap && SFX.tap(); say(dir > 0 ? "不能再大了" : "不能再小了", 1400); return; }
      const d = dog(), r = rmOf(d), cx = it.x + it.w/2, cy = it.y + it.h/2, nw = Math.round(bw*ns), nh = Math.round(bh*ns);
      const x = Math.round(Math.max(0, Math.min(LW - nw, cx - nw/2))), y = Math.round(Math.max(0, Math.min(WALL_Y - nh, cy - nh/2)));
      if(it.t === "b") r.b[k] = ns !== 1 ? [x, y, ns] : [x, y]; else { const e = r.a.find(z => z[0] === k); if(e){ e[1] = x; e[2] = y; if(ns !== 1) e[3] = ns; else e.length = 3; } }
      d.rm = r; SFX.select && SFX.select(); saveRoom(); paintSz(); }
    const itName = k => WALL[k] ? WALL[k].n : ((artOf(k) || {}).n || "裝飾");
    function paintSz(){ const z = el.querySelector("#dgSz"); if(!z) return; const it = rsel && wallItems(dog()).find(x => x.k === rsel);
      if(!it){ rsel = null; z.innerHTML = `<span class="dgSzT">點一下牆上的東西，就可以調大小</span>`; return; }
      z.innerHTML = `<span class="dgSzT"><b>${esc(itName(it.k))}</b> 大小</span><button data-sz="-1" ${it.sc <= SCS[0] ? "disabled" : ""} aria-label="縮小">－</button><span class="dgSzN">${Math.round(it.sc*100)}%</span><button data-sz="1" ${it.sc >= SCS[SCS.length-1] ? "disabled" : ""} aria-label="放大">＋</button>`;
      z.querySelectorAll("[data-sz]").forEach(b => b.addEventListener("click", () => setItemSc(rsel, +b.dataset.sz))); }
    let rmT = 0;
    function saveRoom(){ clearTimeout(rmT); rmT = setTimeout(() => { const r = clone(rmOf(dog())); commit(null, dd => { dd.rm = r; }); }, 500); }
    function openRoom(){ if(ro() || !dog()) return; if(mode === "room"){ setMode("home"); return; } setMode("room"); paintRoom(); say("可以直接拖動牆上的東西喔", 2400); }
    function paintRoom(){ const T = el.querySelector("#dgTray"); if(!T || mode !== "room") return; const d = dog(), r = rmOf(d), arts = myDs().filter(x => x.k === "w"), full = arts.length >= MAXW;
      const card = (attr, on, art, name, extra) => `<div class="dgWc"><button class="dgW ${on?"on":""}" ${attr}><span>${art}</span><b>${esc(name)}</b><small class="dgBy">${on ? "掛著" : "沒掛"}</small></button>${extra||""}</div>`;
      const bc = Object.entries(WALL).map(([k,w]) => card(`data-wb="${k}"`, !!wpos(r,k), `<canvas data-wv="${k}" width="${w.w}" height="${w.h}"></canvas>`, w.n)).join("");
      const ac = arts.map(x => card(`data-wa="${x.id}"`, r.a.some(y => y[0] === x.id), desThumb(x), x.n || "裝飾", `<button class="dgEdit" data-ed="${x.id}">改</button><button class="dgDel" data-del="${x.id}" aria-label="刪掉">✕</button>`)).join("");
      T.innerHTML = `<div class="dgSz" id="dgSz"></div><div class="dgTrayH">牆上的東西 <small>點一下＝掛上去／拿下來，在房間裡直接拖動換位置</small></div>
        <div class="dgWs">${bc}</div>
        <div class="dgTrayH">自己畫的裝飾</div>
        <div class="dgWs">${ac}<div class="dgWc"><button class="dgW add" data-new="w" ${full?"disabled":""}><span>${ico("pen")}</span><b>自己畫</b></button></div></div>
        <div class="dgCnt ${full?"full":""}">你畫的裝飾：${arts.length} / ${MAXW} 件${full ? "・滿了，按 ✕ 刪掉舊的才能再畫" : ""}</div>
        <div class="dgRow"><button class="dgBtn ghost" data-reset>牆上恢復原本的樣子</button><button class="dgBtn" data-done>好了</button></div>`;
      const h = twH(), night = h >= 19 || h < 6, dusk = h >= 17 && h < 19;
      T.querySelectorAll("canvas[data-wv]").forEach(c => { const g = c.getContext("2d"); drawItem(g, c.dataset.wv, 0, 0, night, dusk); });
      const upd = async fn => { SFX.select && SFX.select(); const ns = await commit("room", dd => { const rr = rmOf(dd); fn(rr, dd); dd.rm = rr; }); paintRoom(); return ns; };
      T.querySelectorAll("[data-wb]").forEach(b => b.addEventListener("click", () => { const k = b.dataset.wb; upd(rr => { if(wpos(rr, k)) rr.b[k] = 0; else rr.b[k] = WALL[k].d.slice(); }); }));
      T.querySelectorAll("[data-wa]").forEach(b => b.addEventListener("click", () => { const id = b.dataset.wa; upd((rr, dd) => { if(rr.a.some(y => y[0] === id)) rr.a = rr.a.filter(y => y[0] !== id); else { const sp = freeSpot(dd); rr.a.push([id, sp[0], sp[1]]); } }); }));
      T.querySelectorAll("[data-new]").forEach(b => b.addEventListener("click", () => designer("w")));
      T.querySelectorAll("[data-ed]").forEach(b => b.addEventListener("click", () => { const x = myDs().find(y => y.id === b.dataset.ed); if(x) designer("w", x); }));
      T.querySelectorAll("[data-del]").forEach(b => b.addEventListener("click", async () => { const id = b.dataset.del;
        if(!b.classList.contains("arm")){ T.querySelectorAll(".dgDel.arm").forEach(x => { x.classList.remove("arm"); x.textContent = "✕"; }); b.classList.add("arm"); b.textContent = "刪？"; setTimeout(() => { if(b.isConnected){ b.classList.remove("arm"); b.textContent = "✕"; } }, 3000); return; }
        const ns = await delDes(id); if(ns){ ctx.toast("刪掉了"); paintRoom(); } }));
      T.querySelector("[data-reset]").addEventListener("click", () => upd(rr => { rr.b = {}; }));
      T.querySelector("[data-done]").addEventListener("click", () => setMode("home")); paintSz(); }
    function ell(g, cx, cy, rx, ry){ for(let y=-ry;y<=ry;y++){ const w = Math.round(rx*Math.sqrt(1-(y*y)/(ry*ry))); g.fillRect(cx-w, cy+y, w*2, 1); } }
    function pix(g, rows, x, y, k){ k = k||1; rows.forEach((r,j)=>{ for(let i=0;i<r.length;i++){ const c = ICP[r[i]]; if(c){ g.fillStyle = c; g.fillRect(Math.round(x+i*k), Math.round(y+j*k), k, k); } } }); }

    // 小狗目前在畫面上的位置（給點擊和道具用）
    let geo = null;
    const clnNow = s => mode === "bath" ? s.cln + (100 - s.cln) * Math.min(1, suds.length/24) : s.cln;   // 洗澡時越搓越乾淨
    let comp = null;
    function drawDog(g){ const d = dog(), set = setOf(setKey(d)); if(!set) return; const k = stage(d) === "ad" ? 4 : 3;
      if(!stats(d).zz && mode === "home"){ stepMove(); stepBeh(); } else if(mode !== "home"){ pos.x = pos.tx = CX; pos.face = -1; beh = null; } else { beh = null; pos.hop = 0; pos.face = lieFlip ? 1 : -1; pos.x += (bedX() - pos.x) * 0.2; pos.tx = bedX(); }
      const f0 = frameIdx(set), lie = f0 === LIE, shut = f0 === SHUT, fi = lie || shut ? set.S.c.open : f0, SW = set.S.w, SH = set.S.h;
      const s0 = stats(d), { F, hp, PX, PY, cw, chh } = buildComp(d, set, fi, null, dirtLv(clnNow(s0)), mode === "home" && !s0.zz && eatT < now() ? (s0.eng < 25 ? 2 : Math.min(s0.hun, s0.joy, s0.cln) < 25 ? 1 : 0) : 0, lie ? 1 + (Math.floor(now()/1300)%2) : 0, shut);
      const W = SW*k, H = SH*k, flip = pos.face > 0;
      let x0 = Math.round(pos.x - W/2), y0 = BASE - H - pos.hop*k; if(lie) x0 += (flip ? 7 : -5)*k; if(lie && !s0.zz) x0 = flip ? Math.max(12*k, Math.min(LW - 20*k, x0)) : Math.max(0, Math.min(LW - 33*k, x0));   // 醒著趴在牆邊時不要超出房間
      if(shake > now()) x0 += (Math.floor(now()/50)%2 ? 2 : -2);
      const lift = Math.max(0, set.still - F.top) + pos.hop;
      g.fillStyle = "rgba(120,60,70,.18)"; if(!lie) ell(g, Math.round(pos.x), BASE, Math.max(10, 26 - lift*k/2), 3); else if(!s0.zz) ell(g, Math.round(pos.x), BASE, 13*k, 3);
      g.save(); if(flip){ g.translate(x0 + W/2, 0); g.scale(-1, 1); g.translate(-(x0 + W/2), 0); }
      g.drawImage(comp, x0 - PX*k, y0 - PY*k, cw*k, chh*k);
      if(hp && hp.r){ const q = hatRot(hp.c, hp.r, hp.f, k); g.drawImage(q.c, x0 + (hp.x + q.cx - q.R)*k, y0 + (hp.y + hp.c.height - q.R)*k); }
      g.restore();
      geo = { E: [set.eye[0] + F.dx, set.eye[1] + F.head - set.fr[set.S.c.open].head, set.eye[2] + F.dx, set.eye[4] + F.head - set.fr[set.S.c.open].head], fi, x0, y0, k, W, H, top: y0 + F.top*k, hx: flip ? x0 + (SW - F.hx)*k : x0 + F.hx*k, F, flip, sw: SW };
      geo.hat = hp ? { x: flip ? x0 + (SW - (hp.x + hp.c.width))*k : x0 + hp.x*k, y: y0 + hp.y*k, w: hp.c.width*k, h: hp.c.height*k } : null;
    }
    // 先把小狗＋衣服＋項圈＋帽子畫在小畫布上（翻面時整個一起翻）
    function buildComp(d, set, fi, cv0, mud, sad, lie, shut){ const F = lie ? lieOf(set, setKey(d), lie - 1) : set.fr[fi] || set.fr[0], SW = set.S.w, SH = set.S.h;
      const PX = 14, PY = 16, cw = SW + PX*2, chh = SH + PY; let cc = cv0;
      if(!cc){ if(!comp) comp = document.createElement("canvas"); cc = comp; } if(cc.width !== cw || cc.height !== chh){ cc.width = cw; cc.height = chh; }
      const cg = cc.getContext("2d"); cg.imageSmoothingEnabled = false; cg.clearRect(0, 0, cw, chh);
      cg.drawImage(F.c, PX, PY);
      // 不舒服的時候不要瞇眼笑：把張眼（或睏睏眼）的眼睛貼上去
      if(shut){ const O = set.fr[set.S.c.open], Q = set.fr[set.S.c.sleepy], E = set.eye, dx = Math.round(Q.hx - O.hx), dy = Q.head - O.head, ex = Math.max(0, E[0]-1), ey = Math.max(0, E[1]-1), ew = E[2]-ex+2, eh = E[4]-ey+1; cg.drawImage(Q.c, ex+dx, ey+dy, ew, eh, PX + ex, PY + ey, ew, eh); }
      if(!lie && sad && fi !== set.S.c.open && fi !== set.S.c.sleepy){ const O = set.fr[set.S.c.open], Q = set.fr[sad === 2 ? set.S.c.sleepy : set.S.c.open], E = set.eye, ex = Math.max(0, E[0]-1), ey = Math.max(0, E[1]-1), ew = E[2]-ex+2, eh = E[3]-ey+1; cg.drawImage(Q.c, ex, ey, ew, eh, PX + ex + F.dx, PY + ey + F.head - O.head, ew, eh); }
      const w = d.w || {};
      if(w.c){ const des = findDes(w.c, "c"); if(des) lie ? lieClothes(cg, F, PX, PY, des) : clothes(cg, set, fi, F, PX, PY, 1, des); }
      if(mud && lie) lieMud(cg, F, set, PX, PY, mud); else if(mud) cg.drawImage(mudOf(set, setKey(d), fi, mud), PX, PY);
      if(w.n && lie) lieNeck(cg, F, PX, PY, NECKS[w.n]); else if(w.n) neck(cg, F, PX, PY, 1, NECKS[w.n], set);
      const hp = hatPos(d, F);
      if(hp){ if(hp.r){ /* 歪的頭飾畫在大畫布上（比較細，不會變形），見 draw */ }
        else { cg.save(); cg.translate(PX + hp.x + hp.c.width/2, PY + hp.y + hp.c.height); if(hp.f) cg.scale(-1, 1); cg.drawImage(hp.c, -hp.c.width/2, -hp.c.height); cg.restore(); } }
      return { F, hp, PX, PY, cw, chh, cc }; }
    // 自己畫的衣服、頭飾：每個人各自一份 dogds:uid8
    const DS = {};   // uid8 → [設計]
    const dsKey = u => "dogds:" + u;
    const myDs = () => DS[me8()] || [];
    const allDs = () => Object.entries(DS).flatMap(([u, l]) => l.map(x => Object.assign({ u }, x)));
    const findDes = (id, k) => allDs().find(x => x.id === id && x.k === k);
    const okList = st => { const l = (st && Array.isArray(st.l) ? st.l : []).map(okDes).filter(Boolean); return l.filter(isCH).slice(0, MAXD).concat(l.filter(x => !isCH(x)).slice(0, MAXW)); };
    async function dsLoad(){ const ms = ctx.allMembers ? ctx.allMembers() : [{ uid: ctx.me.uid }];
      await Promise.all(ms.map(async m => { const u = String(m.uid).slice(0,8); try{ const r = await ctx.getState(dsKey(u)); DS[u] = okList(r && r.state); }catch(e){ DS[u] = DS[u] || []; }
        subs.push(ctx.onState(dsKey(u), st => { DS[u] = okList(st); if(mode === "wear") paintWear(); if(mode === "room") paintRoom(); })); }));
      // 舊版存在小狗存檔裡的設計，搬到自己那份
      const myd = STS[me8()] && STS[me8()].d, old = myd && myd.ds; if(old && old.length){ const mv = old.slice(0, MAXD); const ns = await ctx.update(dsKey(me8()), st => { const l = okList(st); mv.forEach(x => { if(l.length < MAXD && !l.some(y => y.id === x.id)) l.push(x); }); return { l }; });
        if(ns){ DS[me8()] = okList(ns); await commit(null, dd => { dd.ds = []; }); } } }
    async function dsSave(fn){ const ns = await ctx.update(dsKey(me8()), st => { const l = okList(st); return fn(l) === false ? undefined : { l }; }); if(ns) DS[me8()] = okList(ns); return ns; }
    function hatPos(d, F){ const w = d.w || {}; if(!w.h) return null; let c, dx = 0, dy = 3;
      if(w.h.startsWith("u:")){ const des = findDes(w.h.slice(2), "h"); if(!des) return null; c = customHat(des); if(!c) return null; }
      else { const h = HATS[w.h]; if(!h) return null; c = hatCanvas(w.h); dx = h.dx||0; dy = h.dy||0; }
      const o = w.ho || {}; return { c, x: Math.round(F.hx + dx - c.width/2) + (o.x||0), y: F.hatY + dy - c.height + (o.y||0), f: o.f, r: Math.max(-60, Math.min(60, +o.r || 0)) }; }
    // 自己畫的衣服：畫在小狗身上（照張眼那一格的位置畫的），其他動作照腳的高度移動、只畫在小狗身上
    // 這一行身體那一段（從中間往兩邊找，不含分開的尾巴）
    function runAt(F, y, W){ const m = F.m, cx = Math.round(F.hx); if(!m[y*W+cx]){ let f = -1; for(let d=1; d<6 && f<0; d++){ if(m[y*W+cx-d]) f = cx-d; else if(m[y*W+cx+d]) f = cx+d; } if(f < 0) return null; return runAt(Object.assign({}, F, { hx: f }), y, W); }
      let a = cx, b = cx; while(a > 0 && m[y*W+a-1]) a--; while(b < W-1 && m[y*W+b+1]) b++; return [a, b]; }
    // 12/24 站長：跳起來衣服會跑掉 → 以前照腳的高度移，跳起來腳伸長衣服就掉下去；改成跟著頭的位置整件一起移，再只畫在身上
    function clothes(g, set, fi, F, x0, y0, k, des){ const key = "cl_"+des.id+des.p+"_"+setKey(dog())+"_"+fi; let c = cache[key];
      if(!c){ const W = set.S.w, H = set.S.h, sy = H - des.h, pts = [];
        for(let y=0;y<des.h;y++) for(let x=0;x<Math.min(W, des.w);x++){ const ch = des.p[y*des.w+x]; if(ch !== ".") pts.push([x, y + sy, ch]); }
        const O = set.fr[set.S.c.open], bx = Math.round(F.hx - O.hx), by = F.head - O.head;   // 跟著頭（耳朵不算）一起移動：身體就在頭下面
        c = document.createElement("canvas"); c.width = W; c.height = H; const cg = c.getContext("2d");
        // 每一行照身體的寬度對過去（身體變窄、變寬，衣服跟著縮放，不會被切掉）
        for(const [x, y, ch] of pts){ const ty = y+by; if(ty < 0 || ty >= H) continue; const e0 = runAt(O, y, W), e1 = runAt(F, ty, W); let tx;
          if(e0 && e1 && e0[1] > e0[0]){ tx = Math.round(e1[0] + (x - e0[0]) * (e1[1] - e1[0]) / (e0[1] - e0[0])); } else tx = x + bx;
          if(tx < 0 || tx >= W || !F.m[ty*W+tx]) continue; cg.fillStyle = DPAL[parseInt(ch,16)]; cg.fillRect(tx, ty, 1, 1); }
        cache[key] = c; }
      g.drawImage(c, x0, y0, c.width*k, c.height*k); }
    // 趴著的時候：衣服整件轉 90 度蓋在身體上、項圈在脖子後面露一段、泥巴在身體和腳
    const lieIn = (F, x, y) => { const cw = F.c.width, W = cw - 14, M = F.BM; return x > 0 && y > 0 && x < cw-1 && y < F.c.height-1 && M[y*cw+x] && M[y*cw+x-1] && M[y*cw+x+1] && M[(y-1)*cw+x] && M[(y+1)*cw+x] && !(x < W && F.HM[y*W+x]) && y < F.c.height-4; };
    function lieClothes(g, F, x0, y0, des){ let a = 99, b = -1, c = 99, e = -1; for(let y=0;y<des.h;y++) for(let x=0;x<des.w;x++) if(des.p[y*des.w+x] !== "."){ a = Math.min(a,x); b = Math.max(b,x); c = Math.min(c,y); e = Math.max(e,y); } if(b < 0) return;
      const X0 = F.hxi + 4, X1 = F.hxi + 16, Y0 = F.cy - 6, Y1 = F.c.height - 3; for(let y=Math.floor(Y0); y<=Y1; y++) for(let x=X0; x<=X1; x++){ if(!lieIn(F,x,y)) continue; const u = c + Math.round((x-X0)/(X1-X0)*(e-c)), v = b - Math.round((y-Y0)/(Y1-Y0)*(b-a)), ch = (des.p[u*des.w+v]||"."); if(ch === ".") continue; g.fillStyle = DPAL[parseInt(ch,16)]; g.fillRect(x0+x, y0+y, 1, 1); } }
    function lieNeck(g, F, x0, y0, N){ if(!N) return; const W = F.c.width - 14; for(let y=1; y<F.c.height-4; y++){ let x = W-1; while(x > 0 && !F.HM[y*W+x]) x--; if(x < 1) continue; [1,2].forEach(i => { if(lieIn(F, x+i, y)){ g.fillStyle = i === 1 ? N.d : N.c; g.fillRect(x0+x+i, y0+y, 1, 1); } }); } }
    function lieMud(g, F, set, x0, y0, lv){ const P = MUD[set.darkCoat ? 1 : 0], col = { M:P[0], D:P[1], H:P[2] }; [[1,2,12,2],[2,1,15,-3],[2,2,17,1],[3,0,9,-3],[3,2,13,-5],[1,2,16,3]].forEach(([l,b,sx,sy]) => { if(lv < l) return; BLOB[b].forEach((r,j) => { for(let i=0;i<r.length;i++){ const x = F.hxi+sx+i, y = Math.round(F.cy)+sy+j; if(r[i] !== "." && lieIn(F,x,y)){ g.fillStyle = col[r[i]]; g.fillRect(x0+x, y0+y, 1, 1); } } }); }); }
    const NK = { shiba_ad:13, shiba_pp:12, jack_ad:12, jack_pp:12, dach_ad:13, dach_pp:13 };
    function neck(g, F, x0, y0, k, N, set){ const ny = F.head + (NK[setKey(dog())] || set.S.nk || 12), W = set.S.w; if(ny < 0 || ny >= set.S.h) return;
      // 只算身體那一段（不要連尾巴一起包）
      let cx = Math.round(F.hx); if(!F.m[ny*W+cx]) return; let a = cx, b = cx; while(a > 0 && F.m[ny*W+a-1]) a--; while(b < W-1 && F.m[ny*W+b+1]) b++;
      a += 1; b -= 1; if(b - a < 4) return;
      const R = (x,y,w,h,c)=>{ g.fillStyle = c; g.fillRect(x0+x*k, y0+y*k, w*k, h*k); };
      R(a, ny, b-a+1, 2, N.c); R(a, ny+1, b-a+1, 1, N.d);
      const mid = Math.round((a+b)/2);
      if(N.t === "band"){ R(mid-2, ny+2, 5, 1, N.c); R(mid-1, ny+3, 3, 1, N.c); R(mid, ny+4, 1, 1, N.d); }
      else if(N.t === "bell"){ R(mid-1, ny+2, 3, 2, "#ffd24a"); R(mid, ny+3, 1, 1, "#b8862a"); R(mid-1, ny+2, 1, 1, "#fff6c8"); }
      else { R(a+1, ny+2, 2, 3, N.c); R(a+1, ny+4, 2, 1, N.d); for(let x=a;x<=b;x+=2) R(x, ny, 1, 1, "#ffffff"); }
    }

    // ---------- 特效 ----------
    function addFx(t, x, y, o){ fx.push(Object.assign({ t, x, y, vx:(Math.random()-.5)*0.6, vy:-0.6-Math.random()*0.4, a:now(), life:900 }, o||{})); if(fx.length > 60) fx.shift(); }
    function drawFx(g){ const t = now(); fx = fx.filter(p => t - p.a < p.life);
      for(const p of fx){ const age = (t - p.a)/16; const x = p.x + p.vx*age, y = p.y + p.vy*age + (p.gr ? p.gr*age*age : 0);
        if(p.t === "heart") pix(g, ["OO.OO","OPOPO","OPPPO",".OPO.","..O.."], x-2, y-2);
        else if(p.t === "z"){ g.fillStyle = "#7a6fb8"; const s = p.s||3; g.fillRect(x,y,s,1); g.fillRect(x+s-1-0,y+1,1,1); g.fillRect(x+1,y+2,1,1); g.fillRect(x,y+s-1,s,1); }
        else if(p.t === "crumb"){ g.fillStyle = "#9a6440"; g.fillRect(x,y,2,1); }
        else if(p.t === "drop"){ g.fillStyle = "#7fc4ff"; g.fillRect(x,y,1,3); g.fillStyle = "#dff3ff"; g.fillRect(x,y,1,1); }
        else if(p.t === "fluff"){ g.fillStyle = "#cfc6da"; g.fillRect(x,y+1,p.s+1,p.s); g.fillStyle = p.c; g.fillRect(x,y,p.s+1,p.s); g.fillRect(x+1,y-1,p.s-1,1); }
        else if(p.t === "scrap"){ g.fillStyle = p.c; const f = Math.floor(age/5)%2; g.fillRect(x,y,f ? p.s+1 : 1,f ? 1 : p.s+1); }
        else if(p.t === "star"){ g.fillStyle = "#ffd24a"; g.fillRect(x-1,y,3,1); g.fillRect(x,y-1,1,3); }
        else if(p.t === "note"){ g.fillStyle = "#e56f92"; g.fillRect(x,y,1,4); g.fillRect(x-2,y+3,3,2); g.fillRect(x+1,y,2,1); }
        else if(p.t === "bub"){ g.fillStyle = "#ffffff"; g.fillRect(x-1,y-2,3,1); g.fillRect(x-2,y-1,1,3); g.fillRect(x+2,y-1,1,3); g.fillRect(x-1,y+2,3,1); g.fillStyle = "#dff3ff"; g.fillRect(x-1,y-1,3,3); }
        else if(p.t === "stink"){ g.fillStyle = "#9bbf6a"; const w = Math.sin(age/4)*2; g.fillRect(x+w,y,1,2); g.fillRect(x-1-w,y+2,1,2); g.fillRect(x+w,y+4,1,2); }
      } }
    function moodFx(s){ const t = now(); if(!geo || Math.random() > 0.02) return;
      if(s.zz){ addFx("z", geo.hx + 10, geo.top - 2, { vx:0.25, vy:-0.35, life:1800, s: 3 + Math.floor(Math.random()*2) }); return; }
    }
    // 狀態畫在小狗身上（12/26：以前只看上面的數字才知道）：髒＝臭味線和蒼蠅、餓＝流口水和肚子叫、累＝黑眼圈、不開心＝眼淚
    const wave = (g, x, y, n, ph, c1, c2) => { for(let i=0;i<n;i++){ const w = Math.round(Math.sin(i/1.7 + ph)*1.6); g.fillStyle = c2; g.fillRect(x+w-1, y-i*2, 4, 2); } for(let i=0;i<n;i++){ const w = Math.round(Math.sin(i/1.7 + ph)*1.6); g.fillStyle = c1; g.fillRect(x+w, y-i*2, 2, 2); } };
    function drawState(g, s){ if(!geo || s.zz || eatT > now()) return; const t = now(), k = geo.k, E = geo.E, X = x => geo.flip ? geo.x0 + (geo.sw - x)*k : geo.x0 + x*k, Y = y => geo.y0 + y*k, box = (x,y,w,h,c) => { g.fillStyle = c; g.fillRect(geo.flip ? X(x+w) : X(x), Y(y), w*k, h*k); };
      const sit = mode === "home" && pos.hop < 2 && !(clip && clip.f.some(f => { const st = setOf(setKey(dog())), F = st.fr[f]; return !F || Math.abs(F.head - st.still) > 4; }));
      const cl = clnNow(s), hw = 13*k/3*3 - 4, lx = Math.round(geo.hx - hw) - 10, rx = Math.round(geo.hx + hw) + 8;
      if(cl < 45){ const ph = t/260, up = Math.round((t/90)%5); wave(g, lx, Y(E[1]) - 4 - up, 8, ph, "#a9c25c", "#6f8a3a"); if(cl < 25){ wave(g, rx, Y(E[1]) + 2 - up, 8, ph+2, "#a9c25c", "#6f8a3a"); } }
      if(cl < 25 && mode !== "bath") for(let i=0;i<3;i++){ const a = t/(520+i*90) + i*2.1, fx_ = Math.round(geo.hx + Math.cos(a)*(26+i*5)), fy = Math.round(geo.top + 4 + Math.sin(a*1.7)*9 - i*4); g.fillStyle = Math.floor(t/60 + i)%2 ? "#dfe8f0" : "#aebccb"; g.fillRect(fx_-2, fy-2, 2, 2); g.fillRect(fx_+2, fy-2, 2, 2); g.fillStyle = "#2b2430"; g.fillRect(fx_-1, fy, 4, 2); }
      if(s.eng < 25 && sit){ const w = Math.max(2, Math.round((E[2]-E[0]+1)/3)); box(E[0], E[3]+1, w, 1, "rgba(108,84,140,.75)"); box(E[2]-w+1, E[3]+1, w, 1, "rgba(108,84,140,.75)"); }
      if(s.joy < 25 && sit){ for(const [x, o] of [[E[0]+1, 0], [E[2]-1, 700]]){ const a = ((t + o)%1400)/1400; box(x, E[3]+1, 1, 1, "#8fd0ff"); if(a < .85) { const y = E[3]+1 + a*7; g.fillStyle = "#4f9fe0"; g.fillRect(Math.round(X(x + (geo.flip?1:0))) , Math.round(Y(y)), k, k+2); g.fillStyle = "#dff3ff"; g.fillRect(Math.round(X(x + (geo.flip?1:0))), Math.round(Y(y)), 1, 2); } } }
      if(s.hun < 30){ if(sit){ const mx = Math.round((E[0]+E[2])/2) + 2, l = 2 + Math.floor((t%2400)/800); box(mx, E[3]+4, 1, l, "#58b0ee"); box(mx, E[3]+4+l-1, 1, 1, "#c9ecff"); }
        if(Math.floor(t/900)%3 !== 2 && sit && Math.abs(pos.tx - pos.x) < 1){ const j = Math.floor(t/120)%2, yy = Y(E[3]+7); for(const [x, d] of [[geo.hx - 11*k + 2, -1], [geo.hx + 11*k - 4, 1]]) for(const [q, len] of [[0,5],[5,3]]) for(let i=0;i<len;i++){ g.fillStyle = "#e07b2e"; g.fillRect(Math.round(x + d*(q + j) + (i%2 ? 2 : 0)), Math.round(yy + (5-len)*1.5 + i*3), 2, 3); } } }
    }
    function drawBubble(g, s){ if(!geo || s.zz || mode !== "home") return; const need = [["hun","bone",30],["cln","soap",30],["joy","heart",25],["eng","moon",25]].filter(x => s[x[0]] < x[2]); if(!need.length) return; const want = need[Math.floor(now()/3000/3) % need.length][1];   // 有好幾樣就輪流想
      if(Math.floor(now()/3000)%3 === 2) return; const bx = Math.min(LW - 23, geo.hx + 22), by = Math.max(2, geo.top - 22);
      g.fillStyle = OL; g.fillRect(bx-1, by-1, 22, 16); g.fillStyle = "#fffaf2"; g.fillRect(bx, by, 20, 14); g.fillStyle = OL; g.fillRect(bx-4, by+15, 2, 2); g.fillRect(bx-7, by+18, 2, 2);
      const r = IC[want === "heart" ? "heart" : want]; pix(g, r, bx + Math.round((20 - r[0].length)/2), by + Math.round((14 - r.length)/2));
      if(want === "heart"){ g.fillStyle = OL; g.fillRect(bx+3, by+12, 14, 1); }   // 劃一條：不開心
    }

    // ---------- 主畫面 ----------
    let cv = null, g2 = null, darkA = 0;
    function loop(){ if(!alive) return; raf = requestAnimationFrame(loop); const t = now(); if(t - lastDraw < 33) return; lastDraw = t; if(!cv || !dog()) return;
      const d = dog(), s = stats(d); g2.imageSmoothingEnabled = false;
      room(g2, s); drawWreck(g2); drawDog(g2); drawWreckTop(g2); if(s.zz && mode === "home") bed(g2, 1);
      if(mode === "bath") drawBath(g2);
      if(ball) drawBall(g2);
      drawState(g2, s); drawFx(g2); moodFx(s); drawBubble(g2, s); selfVoice(s);
      darkA += ((s.zz ? 0.62 : 0) - darkA) * 0.12; if(darkA < 0.01) darkA = 0;
      if(darkA > 0){ g2.fillStyle = `rgba(18,14,48,${darkA.toFixed(3)})`; g2.fillRect(0,0,LW,LH);
        const wp = wpos(rmOf(dog()), "win"); if(wp){ g2.fillStyle = `rgba(200,210,255,${(darkA*0.3).toFixed(3)})`; const ws = wp[2] || 1; g2.fillRect(wp[0]+Math.round(9*ws), wp[1]+Math.round(7*ws), Math.round(40*ws), Math.round(36*ws)); }   // 窗戶的月光
        if(s.zz){ drawFx(g2); if(geo){ const t = now(); const Zg = (x, y, n) => { g2.fillRect(x, y, n, 1); g2.fillRect(x, y+n-1, n, 1); for(let i=1;i<n-1;i++) g2.fillRect(x+n-1-i, y+i, 1, 1); };
          const Z = (x, y, n, a) => { g2.fillStyle = `rgba(40,30,90,${a})`; [[-1,0],[1,0],[0,-1],[0,1]].forEach(([dx,dy]) => Zg(x+dx, y+dy, n)); g2.fillStyle = `rgba(236,232,255,${a})`; Zg(x, y, n); };
          for(let i=0;i<3;i++){ const ph = ((t/2400) + i/3) % 1, n = 6 + i, x = geo.hx + 10 + i*8 + Math.sin(ph*6)*2, y = geo.top - 4 - ph*26 - i*4, a = Math.min(1, Math.sin(ph*Math.PI)*1.6); if(a > 0.05) Z(Math.round(x), Math.round(y), n, a.toFixed(2)); } } } }
    }

    function mini(u){ const st = STS[u], d = st && st.d; if(!d) return `<i class="dgWhoE">？</i>`; const set = setOf(d.b + "_pp"); if(!set) return ""; const S = set.S, f = S.f[S.c.open]; let r = "";
      f.forEach((row,y)=>{ for(let x=0;x<row.length;x++){ const i = CH.indexOf(row[x]); if(i >= 0) r += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${S.pal[i]}"/>`; } });
      return `<svg viewBox="0 0 ${S.w} ${S.h}" shape-rendering="crispEdges">${r}</svg>`; }
    function whoBar(){ const ms = (ctx.allMembers ? ctx.allMembers() : []).map(m => String(m.uid).slice(0,8)); if(ms.length < 2) return "";
      const order = [me8()].concat(ms.filter(u => u !== me8()));
      return `<div class="dgWho">${order.map(u => `<button class="dgWhoB ${u===view?"on":""}" data-who="${u}"><span>${mini(u)}</span><b>${u === me8() ? "我的" : esc(nameBy(u))}</b></button>`).join("")}</div>`; }
    function bindWho(){ el.querySelectorAll("[data-who]").forEach(b => b.addEventListener("click", () => switchTo(b.dataset.who))); }
    function switchTo(u){ if(u === view) return; flushJoy(); if(mode === "talk") micOff(); washed = false; view = u; S0 = STS[u] || { v:1 }; clip = null; ball = null; suds = []; fx = []; pos.x = pos.tx = CX; pos.face = -1; beh = null; SFX.select && SFX.select(); render(); }
    function shell(){
      el.innerHTML = `${whoBar()}<div class="dgTop"><button class="dgName" id="dgName"></button><span class="dgAge" id="dgAge"></span>${ro() ? "" : `<button class="dgRoomB" id="dgRoomB">${ico("frame")}<b>佈置</b></button>`}<button class="dgMore" id="dgMore">⋯</button></div>
        <div class="dgMeters" id="dgMeters"></div>
        <div class="dgStage" id="dgStage"><canvas id="dgCv" width="${LW}" height="${LH}"></canvas><div class="dgSay" id="dgSay"></div><div class="dgLog" id="dgLog"></div></div>
        <div class="dgTray" id="dgTray"></div>
        <div class="dgBar" id="dgBar"></div>`;
      cv = el.querySelector("#dgCv"); g2 = cv.getContext("2d");
      bindStage();
      el.querySelector("#dgName").addEventListener("click", rename);
      el.querySelector("#dgMore").addEventListener("click", more);
      const rb = el.querySelector("#dgRoomB"); if(rb) rb.addEventListener("click", () => { SFX.tap && SFX.tap(); openRoom(); });
      bindWho(); paintTop(); paintBar(); }
    function say(t, ms){ const b = el.querySelector("#dgSay"); if(!b) return; b.textContent = t; b.classList.add("on"); clearTimeout(say._t); say._t = setTimeout(()=>b.classList.remove("on"), ms||1800); }
    function paintTop(){ const d = dog(); if(!d || !el.querySelector("#dgName")) return; const s = stats(d), days = Math.floor((now()-d.born)/864e5)+1;
      el.querySelector("#dgName").innerHTML = `${esc(d.n)}<i>✎</i>`;
      el.querySelector("#dgAge").innerHTML = [(PERS[d.p]||PERS.act).n, `第 ${days} 天`, stage(d) === "ad" ? "長大了" : "小狗狗", s.zz ? "睡覺中" : ""].filter(Boolean).map(x => `<span>${x}</span>`).join("・");   // 分開放，外文才翻得到
      const M = [["hun","肚子","bone"],["cln","乾淨","soap"],["eng","精神","moon"],["joy","開心","heart"]];
      el.querySelector("#dgMeters").innerHTML = M.map(([k,n,ic])=>{ const v = Math.round(s[k]); return `<div class="dgM ${v<30?"low":""}"><span class="dgMi">${ico(ic)}</span><span class="dgMb"><i style="width:${v}%"></i></span><span class="dgMn">${v<30 ? { hun:"餓了", cln:"髒髒", eng:"累了", joy:"想玩" }[k] : n}</span></div>`; }).join("");
      const L = el.querySelector("#dgLog");
      const AN = { room:"佈置了房間", breed:"換了品種", pers:"改了性格", feed:"餵過飯", bath:"洗過澡", sleep:"哄睡過", wake:"叫醒過", play:"陪玩過", wear:"換過衣服", adopt:"把牠帶回家", pet:"摸過牠" };
      if(L) L.innerHTML = ro() ? `${esc(viewName())} 的小狗・只能看看喔` : "";
    }
    const ago = t => { const m = Math.floor((now()-t)/6e4); return m < 1 ? "剛剛" : m < 60 ? `${m} 分鐘前` : `${Math.floor(m/60)} 小時前`; };
    function paintBar(){ if(ro()){ el.querySelector("#dgBar").innerHTML = `<div class="dgRo">這是 ${esc(viewName())} 的小狗，可以看看牠在做什麼，但不能幫牠餵飯、洗澡或換衣服喔</div>`; return; } const s = stats(dog()); const B = [["feed","餵飯","bowl"],["bath","洗澡","soap"],["sleep", s.zz ? "叫醒" : "睡覺", s.zz ? "sun" : "moon"],["ball","接球","ball"],["wear","換裝","bow"],["talk", mode === "talk" ? "停止" : "說話","mic"]];
      el.querySelector("#dgBar").innerHTML = B.map(([k,n,ic])=>`<button class="dgB ${mode===k?"on":""}" data-a="${k}"><span class="dgBi">${ico(ic)}</span><b>${n}</b></button>`).join("");
      el.querySelectorAll("#dgBar [data-a]").forEach(b => b.addEventListener("click", () => act(b.dataset.a)));
    }
    function setMode(m){ if(mode === "talk" && m !== "talk") micOff(); if(mode === "ball" && m !== "ball") ball = null; mode = m; el.querySelector("#dgTray").innerHTML = ""; el.classList.toggle("dgBath", m === "bath"); paintBar(); }
    function act(a){ SFX.tap && SFX.tap(); if(ro()){ say(`這是 ${viewName()} 的小狗，只能看看喔`); return; } const s = stats(dog());
      if(a === mode){ setMode("home"); return; }
      if(s.zz && a !== "sleep"){ say("噓…牠在睡覺，先叫醒牠吧"); return; }
      if(a === "feed") openFeed();
      else if(a === "bath") openBath();
      else if(a === "sleep") toggleSleep();
      else if(a === "ball") openBall();
      else if(a === "wear") openWear();
      else if(a === "talk") openTalk();
    }

    // ---------- 摸摸 ----------
    function toRoom(e){ const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * LW, y: (e.clientY - r.top) / r.height * LH }; }
    function zone(p){ if(!geo) return null; const F = geo.F, ry = Math.floor((p.y - geo.y0)/geo.k); let rx = (p.x - geo.x0)/geo.k; if(geo.flip) rx = geo.sw - rx; const e = F.ext[ry]; if(!e || rx < e[0]-1 || rx > e[1]+1) return null;
      const rel = (ry - F.top) / (geo.H/geo.k - F.top); return rel < .45 ? "head" : rel < .82 ? "belly" : "feet"; }
    function bindStage(){ let down = null, moved = 0, last = null, rubT = 0;
      let drag = null;
      cv.addEventListener("pointerdown", e => { const p = toRoom(e); down = { p, t: now(), z: zone(p) }; moved = 0; last = p; if(mode === "bath") scrub(p);
        if(mode === "ball" && !ro()){ jumpCatch(); try{ cv.setPointerCapture(e.pointerId); }catch(x){} return; }   // 接球：手指一碰到就跳，不等放開（12/28：以前放開才跳、滑到一點就不算，常常接不到）
        if(mode === "room" && !ro()){ const it = itemAt(p); if(it){ rdrag = { k: it.k, it, dx: p.x - it.x, dy: p.y - it.y }; if(rsel !== it.k){ rsel = it.k; paintSz(); } try{ cv.setPointerCapture(e.pointerId); }catch(x){} } return; }
        const h = geo && geo.hat; if(mode === "wear" && h && p.x > h.x-4 && p.x < h.x+h.w+4 && p.y > h.y-4 && p.y < h.y+h.h+4){ const o = Object.assign({ x:0, y:0, f:0 }, dog().w.ho); drag = { p, o }; try{ cv.setPointerCapture(e.pointerId); }catch(x){} } });
      cv.addEventListener("pointermove", e => { if(!down) return; const p = toRoom(e); moved += Math.hypot(p.x-last.x, p.y-last.y); last = p;
        if(rdrag){ setItemPos(rdrag.it, p.x - rdrag.dx, p.y - rdrag.dy); return; }
        if(drag){ const k = geo.k, d = dog(); d.w = Object.assign({}, d.w); d.w.ho = { x: Math.max(-10, Math.min(10, drag.o.x + Math.round((p.x - drag.p.x)/k) * (geo.flip ? -1 : 1))), y: Math.max(-10, Math.min(10, drag.o.y + Math.round((p.y - drag.p.y)/k))), f: drag.o.f, r: drag.o.r || 0 }; return; }
        if(mode === "bath"){ scrub(p); return; }
        if(mode === "ball"){ const b = ball; if(b && !b.gone && !ro() && Math.hypot(p.x-b.x, p.y-b.y) < 12) jumpCatch(); return; }   // 手指追著球碰到也算
        if(mode === "home" && zone(p) && moved > 14 && now() - rubT > 220){ rubT = now(); rub(p); } });
      const up = e => { if(!down) return; const d = down; down = null; if(rdrag){ rdrag = null; if(moved > 1) saveRoom(); return; } if(mode === "room") return; if(drag){ drag = null; if(moved > 2) saveHo(); return; } if(moved > 10) return; tapAt(d.p, d.z); };
      cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", () => { down = null; if(rdrag){ rdrag = null; saveRoom(); } });
    }
    function tapAt(p, z){ if(wr && mode === "home" && !ro() && (z || p.y > BASE - 22) && wreckTap(z)) return; if(z && beh){ beh = null; pos.tx = pos.x; } const s = stats(dog()); if(ro()){ if(z){ play("look"); say(pick(["（歪頭看你）","你是誰呀？","汪？"])); } return; }
      if(mode === "ball" || mode === "bath" || mode === "talk" || !z) return;
      if(s.zz){ snore(); lieFlip = !lieFlip; say("Zzz…（翻個身繼續睡）"); return; }
      if(z === "head"){ play("happy"); addFx("heart", geo.hx, geo.top+2); addFx("heart", geo.hx+6, geo.top+6); bark(1, true); addJoy(1); say(pick(["嘿嘿～","最喜歡摸頭了","汪！"])); }
      else if(z === "belly"){ play("paw"); giggle(); addFx("note", geo.hx+12, geo.top+20); addJoy(1); say(pick(["好癢喔哈哈","肚肚不要啦～","嘻嘻嘻"])); }
      else if(dog().p === "calm"){ play("paw"); smp("bark", vm()*0.95, 0.6); say(pick(["嗯？","（歪頭）"])); }
      else { play("jump", { done: () => bark(2) }); addFx("star", geo.hx-10, BASE-6); addFx("star", geo.hx+10, BASE-6); say("汪汪！"); }
    }
    function rub(p){ if(stats(dog()).zz || ro()) return; addFx("heart", p.x, p.y-4); if(!clip || clip.name !== "happy") play("happy"); addJoy(0.5); if(Math.random() < .12) whine(false, true); }
    const pick = a => a[Math.floor(Math.random()*a.length)];

    // ---------- 餵飯 ----------
    function openFeed(){ setMode("feed"); const s = stats(dog());
      el.querySelector("#dgTray").innerHTML = `<div class="dgTrayH">要吃什麼呢？</div><div class="dgFoods">${FOODS.map((f,i)=>`<button class="dgFood" data-f="${i}"><span>${ico(f.ic)}</span><b>${f.n}</b></button>`).join("")}</div>`;
      el.querySelectorAll("[data-f]").forEach(b => b.addEventListener("click", () => feed(FOODS[+b.dataset.f], b)));
      if(s.hun > 92) say("我好飽喔～");
    }
    let feeding = false;
    async function feed(f, btn){ if(feeding) return; const s = stats(dog());
      if(s.hun > 95){ play("look"); say("吃不下了啦…"); return; }
      feeding = true; SFX.tap && SFX.tap();
      // 食物飛到嘴巴
      const r = btn.getBoundingClientRect(), cr = cv.getBoundingClientRect(); const fly = document.createElement("div"); fly.className = "dgFly"; fly.innerHTML = ico(f.ic);
      el.appendChild(fly); const er = el.getBoundingClientRect(); fly.style.left = (r.left - er.left + r.width/2 - 18) + "px"; fly.style.top = (r.top - er.top + 4) + "px";
      const mx = cr.left - er.left + (geo.hx / LW) * cr.width - 18, my = cr.top - er.top + ((geo.top + geo.k*9) / LH) * cr.height - 18;
      requestAnimationFrame(() => { fly.style.transform = `translate(${mx - parseFloat(fly.style.left)}px, ${my - parseFloat(fly.style.top)}px) scale(.55)`; });
      setTimeout(() => { fly.remove(); eatT = now() + 1300; const t0 = now(); const iv = setInterval(() => { if(now() > eatT){ clearInterval(iv); return; } chomp(); addFx("crumb", geo.hx + (Math.random()-.5)*10, geo.top + geo.k*10, { vy:0.2, gr:0.01, life:700 }); }, 280); }, 450);
      setTimeout(async () => { feeding = false; play("happy"); addFx("heart", geo.hx, geo.top); bark(1, true); say(pick(["好好吃！","謝謝你～","還想要（舔舔）"]));
        await commit("feed", d => { d.s.hun += f.hun; d.s.joy += f.joy; }); }, 1850);
    }

    // ---------- 洗澡 ----------
    function openBath(){ setMode("bath"); suds = []; washed = false; el.querySelector("#dgTray").innerHTML = `<div class="dgTrayH">用手指在小狗身上搓一搓 <span id="dgSudN"></span></div><div class="dgRow"><button class="dgBtn" id="dgRinse" disabled>沖水</button><button class="dgBtn ghost" id="dgBathX">先不要</button></div>`;
      el.querySelector("#dgRinse").addEventListener("click", rinse); el.querySelector("#dgBathX").addEventListener("click", () => setMode("home")); say("要洗香香囉～"); }
    function scrub(p){ if(!geo || zone(p) === null || suds.length >= 36) return; if(suds.some(b => Math.hypot(b.x-p.x, b.y-p.y) < 5)) return;
      suds.push({ x: p.x, y: p.y, r: 3 + Math.random()*2 }); blip(1400+Math.random()*500, 0.03, { vol:0.08 });
      const n = Math.min(100, Math.round(suds.length/24*100)), sn = el.querySelector("#dgSudN"); if(sn) sn.textContent = n + "%";
      if(suds.length >= 24){ const b = el.querySelector("#dgRinse"); if(b) b.disabled = false; } }
    function drawBath(g){ // 澡盆＋泡泡
      for(const b of suds){ const ox = Math.round(Math.sin(now()/400 + b.x)*0.6); g.fillStyle = "#ffffff"; ell(g, b.x+ox, b.y, b.r, b.r); g.fillStyle = "#dff3ff"; g.fillRect(b.x+ox-1, b.y-1, 1, 1); }
      g.fillStyle = OL; g.fillRect(CX-46, BASE-26, 92, 30); g.fillStyle = "#bfe6ff"; g.fillRect(CX-44, BASE-24, 88, 26); g.fillStyle = "#7fc4ff"; g.fillRect(CX-44, BASE-24, 88, 3);
      g.fillStyle = "#ffffff"; for(let x=CX-44;x<CX+44;x+=7) ell(g, x+3, BASE-25, 3, 2);
      g.fillStyle = OL; g.fillRect(CX-40, BASE+4, 4, 4); g.fillRect(CX+36, BASE+4, 4, 4); }
    async function rinse(){ const b = el.querySelector("#dgRinse"); if(b) b.disabled = true; splash();
      for(let i=0;i<40;i++) setTimeout(() => addFx("drop", geo.x0 + Math.random()*geo.W, geo.top - 20, { vx:0, vy:1.6, life:600 }), i*30);
      setTimeout(() => { suds = []; washed = true; shake = now() + 700; for(let i=0;i<14;i++) addFx("drop", geo.hx, geo.top + 30, { vx:(Math.random()-.5)*3, vy:-1-Math.random(), gr:0.05, life:700 }); }, 1300);
      setTimeout(async () => { setMode("home"); play("happy"); pant(4); addFx("star", geo.hx-14, geo.top+6); addFx("star", geo.hx+14, geo.top+10); bark(1, true); say("香香的！");
        try{ await commit("bath", d => { d.s.cln = 100; d.s.joy += 6; }); }finally{ washed = false; } }, 2100); }

    // ---------- 睡覺 ----------
    async function toggleSleep(){ const s = stats(dog());
      if(s.zz){ SFX.tone && SFX.tone(1500, 0.04, { vol:.15 }); await commit("wake", d => { d.zz = 0; }); play("jump"); say(s.eng > 80 ? "早安！睡飽了～" : "嗚…還好睏…"); paintBar(); return; }
      if(s.eng > 85){ play("look"); say("我還不想睡！"); return; }
      SFX.tone && SFX.tone(1500, 0.04, { vol:.15 }); say("關燈囉～晚安"); await commit("sleep", d => { d.zz = 1; }); setTimeout(() => say("Zzz…"), 1200); paintBar(); }

    // ---------- 接球 ----------
    let streak = 0, best = 0, jumpAt = 0;
    function openBall(){ jumpAt = 0; const s = stats(dog()); if(s.eng < 12){ say("好累…想先睡一下"); return; } setMode("ball"); streak = 0;
      el.querySelector("#dgTray").innerHTML = `<div class="dgTrayH">球飛到頭上的時候，按小狗跳起來接！</div><div class="dgRow"><span class="dgStreak" id="dgStk">連續接到 0 次</span><button class="dgBtn ghost" id="dgBallX">不玩了</button></div>`;
      el.querySelector("#dgBallX").addEventListener("click", endBall); setTimeout(throwBall, 600); }
    // 長大的狗比較高，球要丟高一點，不然飛不到嘴巴（12/28 使用者回報長大後接不到）
    function throwBall(){ if(mode !== "ball" || !alive) return; const fromR = Math.random() < .5, sp = 0.92 + Math.random()*0.16;
      const vy = (stage(dog()) === "ad" ? 2.25 : 1.8) + Math.random()*0.22, fr = vy / 0.045, vx = (CX + 6 + (Math.random()-.5)*16) / fr * sp;
      ball = { x: fromR ? LW+6 : -6, y: BASE - 22, vx: (fromR ? -1 : 1) * vx, vy: -vy, t: now(), caught: false, gone: false }; blip(500, 0.06); }
    function drawBall(g){ const b = ball; if(!b) return; const dt = Math.min(3, (now() - (b.lt || now() - 33)) / 33.3); b.lt = now();   // 照時間走，手機慢的時候球也不會變慢
      if(!b.caught){ b.x += b.vx*dt; b.y += b.vy*dt; b.vy += 0.045*dt; tryCatch(b); if(b.y > BASE - 4){ b.y = BASE - 4; b.vy *= -0.4; b.vx *= 0.8; if(!b.gone){ b.gone = true; streak = 0; stk(); say(pick(["沒接到～","再來一次！","哎呀"])); setTimeout(()=>{ if(mode==="ball"){ ball = null; throwBall(); } }, 1100); } } }
      else { b.x = geo.hx; b.y = headY() + geo.k*11; }
      pix(g, IC.ball, b.x - 4, b.y - 4);
      // 提示圈：球快到頭上時
      if(!b.caught && !b.gone && geo && Math.abs(b.x - geo.hx) < 18 && b.y < headY() + 10){ g.fillStyle = "rgba(255,210,74,.5)"; g.fillRect(b.x-7, b.y+6, 14, 1); }
    }
    const headY = () => geo.y0 + (geo.E[1] - 7) * geo.k;   // 頭頂：從眼睛往上算，立起來的耳朵才不會算進去
    function jumpCatch(){ if(now() - jumpAt < 420) return; jumpAt = now(); play("jump"); }
    // 跳起來的整段時間，球碰到頭或胸口就算接到（以前只看跳起來那一瞬間，看起來碰到了卻沒接到）
    function tryCatch(b){ const a = now() - jumpAt; if(b.gone || a < 40 || a > 620 || !geo || mode !== "ball") return; const k = geo.k, mx = geo.hx, hy = headY(), my = hy + k*9;
      if(Math.abs(b.x - mx) > k*5.5 + 3 || b.y < hy - 9 || b.y > hy + k*17) return;
      b.caught = true; streak++; best = Math.max(best, streak); stk(); bark(1, true); addFx("star", mx-8, my-6); addFx("star", mx+8, my-6); say(streak >= 5 ? `好厲害！連續 ${streak} 次` : pick(["接到了！","汪！","再丟一次！"]));
      setTimeout(()=>{ if(mode === "ball"){ ball = null; throwBall(); } }, 900); }
    function stk(){ const e = el.querySelector("#dgStk"); if(e) e.textContent = `連續接到 ${streak} 次`; }
    async function endBall(){ const n = best; setMode("home"); if(n > 0) pant(6); if(n > 0){ await commit("play", d => { d.s.joy += Math.min(20, 4 + n*2); d.s.eng -= Math.min(15, 3 + n); }); say("好好玩！"); } best = 0; }

    // ---------- 換裝（12/23：可以自己畫衣服、頭飾，頭飾可以移位置、翻面）----------
    function openWear(){ setMode("wear"); paintWear(); }
    function desThumb(des){ if(des.k === "w"){ let r = ""; for(let y=0;y<WH;y++) for(let x=0;x<WW;x++){ const ch = des.p[y*WW+x]; if(ch !== ".") r += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${DPAL[parseInt(ch,16)]}"/>`; } return `<svg viewBox="0 0 ${WW} ${WH}" shape-rendering="crispEdges" style="width:100%;height:100%">${r}</svg>`; }
      if(des.k === "h"){ let r = ""; for(let y=0;y<HH;y++) for(let x=0;x<HW;x++){ const ch = des.p[y*HW+x]; if(ch !== ".") r += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${DPAL[parseInt(ch,16)]}"/>`; } return `<svg viewBox="0 0 ${HW} ${HH}" shape-rendering="crispEdges" style="width:100%;height:100%">${r}</svg>`; }
      const set = setOf(setKey(dog())); if(!set) return ""; const S = set.S, O = set.fr[S.c.open], sy = S.h - des.h; let r = "";
      S.f[S.c.open].forEach((row,y)=>{ for(let x=0;x<row.length;x++){ const i = CH.indexOf(row[x]); if(i < 0) continue; const yy = y - sy, ch = yy >= 0 && yy < des.h && x < des.w ? des.p[yy*des.w+x] : "."; r += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${ch !== "." ? DPAL[parseInt(ch,16)] : S.pal[i]}"/>`; } });
      return `<svg viewBox="0 0 ${S.w} ${S.h}" shape-rendering="crispEdges" style="width:100%;height:100%">${r}</svg>`; }
    function paintWear(){ const d = dog(), w = d.w || {}, me = me8(), ds = allDs().filter(x => x.u === me), mine = myDs().filter(isCH);
      const myC = ds.filter(x => x.k === "c"), myH = ds.filter(x => x.k === "h");
      const own = x => x.u === me, who = x => own(x) ? "" : nameBy(x.u);
      const card = (attr, on, art, name, edit, by) => `<div class="dgWc"><button class="dgW ${on?"on":""}" ${attr}><span>${art}</span><b>${esc(name)}</b>${by ? `<small class="dgBy">${esc(by)} 畫的</small>` : ""}</button>${edit ? `<button class="dgEdit" data-ed="${edit}">改</button><button class="dgDel" data-del="${edit}" aria-label="刪掉">✕</button>` : ""}</div>`;
      const hb = Object.entries(HATS).map(([k,h]) => card(`data-h="${k}"`, w.h===k, icoSvg(h.r), h.n)).join("") + myH.map(x => card(`data-h="u:${x.id}"`, w.h===`u:${x.id}`, desThumb(x), x.n || "頭飾", own(x) ? x.id : "", who(x))).join("");
      const cb = myC.map(x => card(`data-c="${x.id}"`, w.c===x.id, desThumb(x), x.n || "衣服", own(x) ? x.id : "", who(x))).join("");
      const nb = Object.entries(NECKS).map(([k,n]) => card(`data-n="${k}"`, w.n===k, `<span class="dgSw" style="background:${n.c};box-shadow:inset 0 -4px 0 ${n.d}"></span>`, n.n)).join("");
      const full = mine.length >= MAXD;
      el.querySelector("#dgTray").innerHTML = `
        <div class="dgTrayH">頭上 <small>${w.h ? "可以直接在小狗身上拖頭飾" : ""}</small></div>
        <div class="dgWs">${card(`data-h=""`, !w.h, ico("x"), "不戴")}${hb}<div class="dgWc"><button class="dgW add" data-new="h" ${full?"disabled":""}><span>${ico("pen")}</span><b>自己畫</b></button></div></div>
        ${w.h ? `<div class="dgAdj"><button data-mv="-1,0">◀</button><button data-mv="0,-1">▲</button><button data-mv="0,1">▼</button><button data-mv="1,0">▶</button><button data-mv="rl">左歪</button><button data-mv="rr">右歪</button><button data-mv="flip">翻面</button><button data-mv="reset">還原</button></div>` : ""}
        <div class="dgTrayH">衣服</div>
        <div class="dgWs">${card(`data-c=""`, !w.c, ico("x"), "不穿")}${cb}<div class="dgWc"><button class="dgW add" data-new="c" ${full?"disabled":""}><span>${ico("pen")}</span><b>自己畫</b></button></div></div>
        <div class="dgTrayH">脖子</div>
        <div class="dgWs">${card(`data-n=""`, !w.n, ico("x"), "不戴")}${nb}</div>
        <div class="dgCnt ${full?"full":""}">你畫的：${mine.length} / ${MAXD} 件${full ? "・滿了，按 ✕ 刪掉舊的才能再畫" : "・按 ✕ 可以刪掉"}（只有你的小狗能穿）</div>`;
      const T = el.querySelector("#dgTray");
      T.querySelectorAll("[data-h]").forEach(b => b.addEventListener("click", () => wear("h", b.dataset.h)));
      T.querySelectorAll("[data-c]").forEach(b => b.addEventListener("click", () => wear("c", b.dataset.c)));
      T.querySelectorAll("[data-n]").forEach(b => b.addEventListener("click", () => wear("n", b.dataset.n)));
      T.querySelectorAll("[data-new]").forEach(b => b.addEventListener("click", () => designer(b.dataset.new)));
      T.querySelectorAll("[data-ed]").forEach(b => b.addEventListener("click", () => { const x = myDs().find(y => y.id === b.dataset.ed); if(x) designer(x.k, x); }));
      T.querySelectorAll("[data-mv]").forEach(b => b.addEventListener("click", () => nudge(b.dataset.mv)));
      T.querySelectorAll("[data-del]").forEach(b => b.addEventListener("click", async () => { const id = b.dataset.del;
        if(!b.classList.contains("arm")){ T.querySelectorAll(".dgDel.arm").forEach(x => { x.classList.remove("arm"); x.textContent = "✕"; }); b.classList.add("arm"); b.textContent = "刪？"; setTimeout(() => { if(b.isConnected){ b.classList.remove("arm"); b.textContent = "✕"; } }, 3000); return; }
        const ns = await delDes(id); if(ns){ ctx.toast("刪掉了"); paintWear(); } }));
    }
    async function wear(k, v){ SFX.select && SFX.select(); const d = dog(); d.w = Object.assign({}, d.w); if(v) d.w[k] = v; else delete d.w[k]; if(k === "h") delete d.w.ho; play("happy"); if(geo) addFx("star", geo.hx, geo.top);
      paintWear();
      await commit("wear", dd => { dd.w = Object.assign({}, dd.w); if(v) dd.w[k] = v; else delete dd.w[k]; if(k === "h") delete dd.w.ho; }); }
    async function delDes(id){ const ns = await dsSave(l => { const i = l.findIndex(x => x.id === id); if(i < 0) return false; l.splice(i, 1); }); if(!ns) return null;
      if((rmOf(dog()).a || []).some(x => x[0] === id)) await commit(null, dd => { const r = rmOf(dd); r.a = r.a.filter(x => x[0] !== id); dd.rm = r; });
      const w = dog().w || {}; if(w.c === id || w.h === "u:"+id) await commit("wear", dd => { dd.w = Object.assign({}, dd.w); if(dd.w.c === id) delete dd.w.c; if(dd.w.h === "u:"+id){ delete dd.w.h; delete dd.w.ho; } });
      return ns; }
    let hoT = 0;
    function nudge(a){ const d = dog(); d.w = Object.assign({}, d.w); const o = Object.assign({ x:0, y:0, f:0 }, d.w.ho);
      if(a === "flip") o.f = o.f ? 0 : 1; else if(a === "reset"){ o.x = 0; o.y = 0; o.f = 0; o.r = 0; } else if(a === "rl" || a === "rr"){ o.r = Math.max(-60, Math.min(60, (+o.r||0) + (a === "rl" ? -15 : 15))); } else { const [dx, dy] = a.split(",").map(Number); o.x = Math.max(-10, Math.min(10, o.x + dx)); o.y = Math.max(-10, Math.min(10, o.y + dy)); }
      d.w.ho = o; SFX.tap && SFX.tap(); saveHo(); }
    function saveHo(){ clearTimeout(hoT); hoT = setTimeout(() => { const o = Object.assign({}, dog().w.ho); commit(null, dd => { dd.w = Object.assign({}, dd.w); dd.w.ho = o; }); }, 700); }

    // 畫畫板：衣服直接畫在小狗身上；頭飾畫在 16×12 的格子裡
    function designer(kind, des){ const lim = kind === "w" ? MAXW : MAXD, grp = x => (x.k === "w") === (kind === "w");
      if(!des && myDs().filter(grp).length >= lim){ ctx.toast(`你已經畫了 ${lim} 件，先刪掉一件才能再畫`); return; } const d = dog(), set = setOf(setKey(d)); if(!set) return; const S = set.S, O = set.fr[S.c.open];
      const W = kind === "c" ? S.w : kind === "w" ? WW : HW, H = kind === "c" ? S.h : kind === "w" ? WH : HH;
      let p = Array(W*H).fill(".");
      if(des){ const sy = kind === "c" ? H - des.h : 0; for(let y=0;y<des.h;y++) for(let x=0;x<Math.min(W, des.w);x++){ const yy = y + sy; if(yy >= 0 && yy < H) p[yy*W+x] = des.p[y*des.w+x]; } }
      const can = i => kind !== "c" || O.m[i];
      let col = kind === "c" ? 4 : 2, tool = "pen", undo = [], name = des ? des.n : "";
      const o = document.createElement("div"); o.className = "dgEd";
      o.innerHTML = `<div class="dgEdIn"><div class="dgEdTop"><b>${kind === "c" ? "設計衣服" : kind === "w" ? "畫牆壁裝飾" : "設計頭飾"}</b><button class="dgEdX" data-x>✕</button></div>
        <div class="dgEdHint">${kind === "c" ? "直接畫在小狗身上，只會畫到牠身上的地方" : kind === "w" ? "畫一個掛在牆上的東西：畫、海報、時鐘、名牌都可以，畫好可以在牆上拖來拖去" : "畫一個戴在頭上的東西，畫好可以在小狗身上移位置"}</div>
        <div class="dgEdBoard"><canvas id="dgEdCv"></canvas>${kind === "h" ? `<canvas id="dgEdPv"></canvas>` : ""}</div>
        <div class="dgEdTools">${[["pen","筆"],["era","橡皮擦"],["fill","油漆桶"]].map(([k,n])=>`<button data-t="${k}" class="${tool===k?"on":""}">${n}</button>`).join("")}<button data-u>復原</button><button data-clr>清空</button></div>
        <div class="dgEdPal">${DPAL.map((c,i)=>`<button data-c="${i}" class="${i===col?"on":""}" style="background:${c}"></button>`).join("")}</div>
        <div class="dgEdBtm">${des ? `<button class="dgBtn ghost" data-del>刪掉</button>` : ""}<button class="dgBtn ghost" data-name>${name ? esc(name) : "取名字"}</button><button class="dgBtn" data-save>${des ? "存起來" : kind === "w" ? "存起來並掛上去" : "存起來並穿上"}</button></div></div>`;
      document.body.appendChild(o); document.body.classList.add("dgEdOn");
      const cv2 = o.querySelector("#dgEdCv"), g = cv2.getContext("2d"), pv = o.querySelector("#dgEdPv");
      const avail = Math.min(436, innerWidth - 30) - (pv ? 76 : 0) - 6, cs = Math.max(8, Math.floor(Math.min(320 / W, avail / W, 300 / H))); cv2.width = W*cs; cv2.height = H*cs;   // 12/24：放得下預覽，不會被擠出去
      const colAt = i => { if(p[i] !== ".") return DPAL[parseInt(p[i],16)]; if(kind === "c"){ const y = Math.floor(i/W), x = i%W, ch = S.f[S.c.open][y][x], k = CH.indexOf(ch); if(k >= 0) return S.pal[k]; } return null; };
      function draw(){ g.clearRect(0,0,cv2.width,cv2.height);
        for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const i = y*W+x, c = colAt(i); if(c){ g.fillStyle = c; g.fillRect(x*cs, y*cs, cs, cs); }
          else { g.fillStyle = (x+y)%2 ? "#fbeff2" : "#fff8fa"; g.fillRect(x*cs, y*cs, cs, cs); } }
        g.strokeStyle = "rgba(90,59,46,.12)"; g.lineWidth = 1; for(let x=0;x<=W;x++){ g.beginPath(); g.moveTo(x*cs+.5,0); g.lineTo(x*cs+.5,H*cs); g.stroke(); } for(let y=0;y<=H;y++){ g.beginPath(); g.moveTo(0,y*cs+.5); g.lineTo(W*cs,y*cs+.5); g.stroke(); }
        if(pv) drawPv(); }
      function drawPv(){ // 頭飾預覽：戴在小狗頭上
        const k = 3; pv.width = S.w*k; pv.height = (S.h+6)*k; const pg = pv.getContext("2d"); pg.imageSmoothingEnabled = false; pg.clearRect(0,0,pv.width,pv.height);
        pg.drawImage(O.c, 0, 6*k, S.w*k, S.h*k); const tmp = { id:"pv", p: p.join("") }; delete cache["uh_pv"+tmp.p]; const c = customHat(tmp); delete cache["uh_pv"+tmp.p];
        if(c) pg.drawImage(c, (Math.round(O.hx - c.width/2))*k, (6 + O.head + 3 - c.height)*k, c.width*k, c.height*k); }
      function cellOf(e){ const r = cv2.getBoundingClientRect(); const x = Math.floor((e.clientX - r.left) / r.width * W), y = Math.floor((e.clientY - r.top) / r.height * H); return x >= 0 && y >= 0 && x < W && y < H ? y*W+x : -1; }
      function fill(i){ const base = colAt(i), nv = col.toString(16); const st = [i], seen = new Set();
        while(st.length){ const j = st.pop(); if(seen.has(j) || !can(j) || colAt(j) !== base) continue; seen.add(j); p[j] = nv; const x = j%W, y = Math.floor(j/W); if(x>0) st.push(j-1); if(x<W-1) st.push(j+1); if(y>0) st.push(j-W); if(y<H-1) st.push(j+W); } }
      function put(i){ if(i < 0 || !can(i)) return; if(tool === "fill"){ fill(i); return; } p[i] = tool === "era" ? "." : col.toString(16); }
      let painting = false;
      // 12/24：手指點一下會輕微滑動，以前會多畫到旁邊的格子 → 要移動超過半格才開始算「畫線」
      let d0 = null, slid = false;
      cv2.addEventListener("pointerdown", e => { e.preventDefault(); if(painting) return; undo.push(p.join("")); if(undo.length > 40) undo.shift(); painting = true; d0 = { x: e.clientX, y: e.clientY }; slid = false; try{ cv2.setPointerCapture(e.pointerId); }catch(x){} put(cellOf(e)); draw(); });
      cv2.addEventListener("pointermove", e => { if(!painting || tool === "fill") return;
        if(!slid){ const cw = cv2.getBoundingClientRect().width / W; if(Math.hypot(e.clientX - d0.x, e.clientY - d0.y) < cw * 0.6) return; slid = true; }
        const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; (evs.length ? evs : [e]).forEach(ev => put(cellOf(ev))); draw(); });
      const stop = () => { painting = false; }; cv2.addEventListener("pointerup", stop); cv2.addEventListener("pointercancel", stop);
      o.querySelectorAll("[data-t]").forEach(b => b.addEventListener("click", () => { tool = b.dataset.t; o.querySelectorAll("[data-t]").forEach(x => x.classList.toggle("on", x === b)); }));
      o.querySelectorAll(".dgEdPal [data-c]").forEach(b => b.addEventListener("click", () => { col = +b.dataset.c; if(tool === "era") { tool = "pen"; o.querySelectorAll("[data-t]").forEach(x => x.classList.toggle("on", x.dataset.t === "pen")); } o.querySelectorAll(".dgEdPal [data-c]").forEach(x => x.classList.toggle("on", x === b)); }));
      o.querySelector("[data-u]").addEventListener("click", () => { if(undo.length){ p = undo.pop().split(""); draw(); } });
      o.querySelector("[data-clr]").addEventListener("click", () => { undo.push(p.join("")); p = Array(W*H).fill("."); draw(); });
      const close = () => { o.remove(); document.body.classList.remove("dgEdOn"); if(mode === "wear") paintWear(); if(mode === "room") paintRoom(); };
      o.querySelector("[data-x]").addEventListener("click", close);
      o.querySelector("[data-name]").addEventListener("click", async e => { const v = await ctx.askText("幫它取名字", name || (kind === "c" ? "我的衣服" : kind === "w" ? "我的裝飾" : "我的頭飾"), 8); if(v == null) return; name = String(v).trim().slice(0,8); e.target.textContent = name || "取名字"; });
      const del = o.querySelector("[data-del]"); if(del){ let arm = 0; del.addEventListener("click", async () => { if(!arm){ arm = 1; del.textContent = "再按一次刪掉"; setTimeout(()=>{ arm = 0; del.textContent = "刪掉"; }, 3000); return; }
        const ns = await delDes(des.id); if(ns){ ctx.toast("刪掉了"); close(); } }); }
      o.querySelector("[data-save]").addEventListener("click", async () => { const str = p.join(""); if(!/[0-9a-f]/.test(str)){ ctx.toast("還沒畫東西喔"); return; }
        // 衣服只存有畫到的那幾行（從最上面有畫的那行到最下面），對齊腳底
        let rec; if(kind === "c"){ let top = H; for(let i=0;i<str.length;i++) if(str[i] !== "."){ top = Math.floor(i/W); break; } rec = { k:"c", w: W, h: H - top, p: str.slice(top*W) }; } else if(kind === "w") rec = { k:"w", w: WW, h: WH, p: str }; else rec = { k:"h", w: HW, h: HH, p: str };
        rec.n = name || (kind === "c" ? "我的衣服" : kind === "w" ? "我的裝飾" : "我的頭飾"); rec.id = des ? des.id : Math.random().toString(36).slice(2, 8);
        let ns = await dsSave(l => { const i = l.findIndex(x => x.id === rec.id); if(i >= 0) l[i] = rec; else { if(l.filter(grp).length >= lim) return false; l.push(rec); } });
        if(kind === "w"){ delete cache["wa_"+rec.id]; if(ns && !des) ns = await commit("room", dd => { const r = rmOf(dd); const sp = freeSpot(dd); r.a.push([rec.id, sp[0], sp[1]]); dd.rm = r; });
          if(ns){ close(); play("happy"); bark(1, true); say(des ? "改好了！" : "掛上去了！好看嗎？"); } else ctx.toast("沒有存到，再試一次"); return; }
        if(ns && !des) ns = await commit("wear", dd => { dd.w = Object.assign({}, dd.w); if(kind === "c") dd.w.c = rec.id; else { dd.w.h = "u:" + rec.id; delete dd.w.ho; } });
        if(ns){ close(); play("happy"); bark(1, true); say(kind === "c" ? "新衣服！好看嗎？" : "新頭飾！"); } else ctx.toast("沒有存到，再試一次"); });
      draw(); }

    // ---------- 學你說話 ----------
    const talk = { st: "off", stream: null, src: null, proc: null, sink: null, pre: [], chunks: [], sil: 0, nf: 0.01, len: 0, an: null, buf: null };
    async function openTalk(){ stopVoice(); setMode("talk");
      el.querySelector("#dgTray").innerHTML = `<div class="dgTalk"><div class="dgTalkS" id="dgTalkS">打開麥克風中…</div><div class="dgNoRec">聲音只在你的手機上，小狗學完就忘記，不會錄下來也不會上傳</div></div>`;
      try{ await micOn(); talkTxt("說點什麼吧～小狗在聽"); }
      catch(e){ talkTxt(e && e.name === "NotAllowedError" ? "沒有麥克風權限，要到瀏覽器設定打開喔" : "麥克風打不開，換個瀏覽器試試"); setTimeout(()=>{ if(mode === "talk") setMode("home"); }, 2600); } }
    const talkTxt = t => { const e = el.querySelector("#dgTalkS"); if(e) e.textContent = t; };
    async function micOn(){ const c = ac(); if(!c) throw new Error("noac"); if(c.state !== "running") await c.resume().catch(()=>{});
      talk.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation:true, noiseSuppression:true, autoGainControl:true } });
      if(!alive || mode !== "talk"){ talk.stream.getTracks().forEach(t=>t.stop()); talk.stream = null; return; }
      talk.src = c.createMediaStreamSource(talk.stream); talk.proc = c.createScriptProcessor(2048, 1, 1); talk.sink = c.createGain(); talk.sink.gain.value = 0;
      talk.src.connect(talk.proc); talk.proc.connect(talk.sink); talk.sink.connect(c.destination);
      talk.st = "idle"; talk.pre = []; talk.nf = 0.01;
      talk.proc.onaudioprocess = e => { if(talk.st === "off" || talk.st === "play" || talk.st === "wait") return; const d = new Float32Array(e.inputBuffer.getChannelData(0)); let r = 0; for(let i=0;i<d.length;i++) r += d[i]*d[i]; r = Math.sqrt(r/d.length);
        const th = Math.max(0.018, talk.nf*3.2), ms = d.length / c.sampleRate * 1000;
        if(talk.st === "idle"){ talk.nf = talk.nf*0.97 + Math.min(r, 0.05)*0.03; talk.pre.push(d); if(talk.pre.length > 6) talk.pre.shift();
          if(r > th){ talk.st = "rec"; talk.chunks = talk.pre.slice(); talk.pre = []; talk.sil = 0; talk.len = 0; talkTxt("在聽…"); } return; }
        if(talk.st === "rec"){ talk.chunks.push(d); talk.len += ms; talk.sil = r < th*0.7 ? talk.sil + ms : 0;
          if(talk.sil > 700 || talk.len > 7000) repeat(c); } };
    }
    function repeat(c){ const ch = talk.chunks; talk.chunks = []; if(talk.len < 300){ talk.st = "idle"; talkTxt("說點什麼吧～小狗在聽"); return; }
      // 去掉最後的安靜
      let keep = ch.length - Math.max(0, Math.floor((talk.sil - 150) / (2048 / c.sampleRate * 1000))); keep = Math.max(1, keep);
      const n = ch.slice(0, keep).reduce((a,b)=>a+b.length, 0), buf = c.createBuffer(1, n, c.sampleRate), out = buf.getChannelData(0); let o = 0; for(const b of ch.slice(0, keep)){ out.set(b, o); o += b.length; }
      talk.st = "play"; talkTxt(`${dog().n} 在學你說話～`);
      const s = c.createBufferSource(); s.buffer = buf; s.playbackRate.value = stage(dog()) === "pp" ? 1.7 : 1.5;
      const an = c.createAnalyser(); an.fftSize = 512; const g = c.createGain(); g.gain.value = 1.4; s.connect(an); an.connect(g); g.connect(c.destination);
      talk.an = an; const arr = new Float32Array(an.fftSize);
      const meter = () => { if(talk.st !== "play") { talkLv = 0; return; } an.getFloatTimeDomainData(arr); let r = 0; for(let i=0;i<arr.length;i++) r += arr[i]*arr[i]; talkLv = Math.sqrt(r/arr.length); requestAnimationFrame(meter); }; meter();
      s.onended = () => { talkLv = 0; talk.an = null; try{ s.disconnect(); an.disconnect(); g.disconnect(); }catch(e){} if(talk.st === "off") return; talk.st = "wait"; addFx("note", geo.hx+10, geo.top); addJoy(1);
        setTimeout(() => { if(talk.st === "wait"){ talk.st = "idle"; talk.pre = []; talkTxt("再說一句～"); } }, 450); };
      s.start(); }
    function micOff(){ talk.st = "off"; talkLv = 0; try{ if(talk.proc){ talk.proc.onaudioprocess = null; talk.proc.disconnect(); } if(talk.src) talk.src.disconnect(); if(talk.sink) talk.sink.disconnect(); }catch(e){}
      if(talk.stream) talk.stream.getTracks().forEach(t => t.stop()); talk.stream = talk.src = talk.proc = talk.sink = null; talk.pre = []; talk.chunks = []; }

    // ---------- 改名字、其他 ----------
    async function rename(){ if(ro()) return; const d = dog(); const v = await ctx.askText("幫小狗取名字", d.n, 8); if(v == null) return; const n = String(v).trim().slice(0, 8); if(!n || n === d.n) return;
      await commit("rename", dd => { dd.n = n; }); say(`我叫 ${n}！`); bark(2, true); }
    // 選性格（領養時、之後在「⋯」也能改）
    function pickPers(cur, title){ return new Promise(done => { const o = document.createElement("div"); o.className = "careModal dgSheetM"; let sel = cur || "act";
      o.innerHTML = `<div class="cmBox"><h3>${esc(title)}</h3><div class="dgPers">${PK.map(k => `<button class="dgPer ${k===sel?"on":""}" data-p="${k}"><span>${ico(PERS[k].ic)}</span><b>${PERS[k].n}</b><small>${PERS[k].d}</small></button>`).join("")}</div><div class="dgRow"><button class="dgBtn ghost" data-x>取消</button><button class="dgBtn" data-ok>就是這個</button></div></div>`;
      document.body.appendChild(o);
      o.querySelectorAll("[data-p]").forEach(b => b.addEventListener("click", () => { sel = b.dataset.p; SFX.select && SFX.select(); o.querySelectorAll("[data-p]").forEach(x => x.classList.toggle("on", x === b)); }));
      const end = v => { o.remove(); done(v); };
      o.querySelector("[data-x]").addEventListener("click", () => end(null)); o.querySelector("[data-ok]").addEventListener("click", () => end(sel));
      o.addEventListener("click", e => { if(e.target === o) end(null); }); }); }
    async function changePers(){ if(ro()) return; const d = dog(); const p = await pickPers(d.p, `${d.n} 是什麼性格？`); if(!p || p === d.p) return; await commit("pers", dd => { dd.p = p; }); paintTop(); idleT = 0; selfT = now() + 1500; say(PERS[p].say[0]); }
    function more(){ const o = document.createElement("div"); o.className = "careModal dgSheetM";
      o.innerHTML = `<div class="cmBox"><h3>${esc(dog().n)}</h3><p class="dgHow">・摸頭、摸肚子、按腳腳都有不同反應，手指在牠身上滑來滑去是摸摸<br>・按「說話」對牠講話，牠會用小狗的聲音學你<br>・肚子餓、髒了、想睡、不開心的時候頭上會冒泡泡<br>・出生 3 天就會長大<br>・每個人各自養一隻，上面可以切換去看家人的小狗（只能看看，不能幫忙照顧）</p>${ro() ? "" : `<div class="dgRow"><button class="dgBtn ghost" data-breed>換品種（現在：${esc((BREEDS.find(b => b.k === dog().b) || BREEDS[0]).n)}）</button></div><div class="dgRow"><button class="dgBtn ghost" data-pers>改性格（現在：${(PERS[dog().p]||PERS.act).n}）</button></div>`}<div class="dgRow"><button class="dgBtn" data-x>知道了</button></div></div>`;
      document.body.appendChild(o); o.addEventListener("click", e => { if(e.target === o || e.target.closest("[data-x]")) o.remove(); else if(e.target.closest("[data-pers]")){ o.remove(); changePers(); } else if(e.target.closest("[data-breed]")){ o.remove(); changeBreed(); } }); }

    // ---------- 領養中心 ----------
    let adoptRaf = 0, iAdopted = false;
    // 品種清單（12/24：很多品種，小卡片＋下面寫介紹）。stage＝pp／ad；回傳 { html, bind(root, onPick) }
    const BH = 36;   // 卡片的畫布高度（多的格子留在上面，腳都對齊下面）
    function breedGrid(sel, stage){ stage = stage || "pp";
      const html = `<div class="dgBreeds">${BREEDS.map((b,i)=>`<button class="dgBreed ${i===sel?"on":""}" data-i="${i}"><canvas width="22" height="${BH}"></canvas><b>${esc(b.n)}</b></button>`).join("")}</div><div class="dgBrInfo" id="dgBrInfo"></div>`;
      function bind(root, onPick){ const cvs = [...root.querySelectorAll(".dgBreed canvas")]; let raf2 = 0, lastT = 0;
        const info = () => { const b = BREEDS[sel], e = root.querySelector("#dgBrInfo"); if(e) e.innerHTML = `<b>${esc(b.n)}</b>${esc(b.d)}`; };
        const draw = () => { if(!alive || !cvs.length || !cvs[0].isConnected){ cancelAnimationFrame(raf2); return; } raf2 = requestAnimationFrame(draw); const t = now(); if(t - lastT < TICK) return; lastT = t;
          const p0 = performance.now(), rs = cvs.map(c => c.getBoundingClientRect()); let made = 0;   // 先一起量，再一起畫
          cvs.forEach((c,i) => { const r = rs[i], k = BREEDS[i].k + "_" + stage; if(r.bottom < 0 || r.top > innerHeight + 50) return; if(!artC[k]){ if(made && performance.now() - p0 > 24) return; made++; }   // 慢的手機一次先畫幾隻，其他的下一格再畫
            const S = breedArt(k); if(!S) return; const g = c.getContext("2d"); const f = i === sel ? S.c.happy : S.c.bob; const fi = f[Math.floor(t/TICK + i*3) % f.length], im = thumbOf(k, fi); if(!im) return; g.clearRect(0,0,c.width,c.height); g.drawImage(im, 0, BH - S.h); }); };
        draw(); info();
        root.querySelectorAll(".dgBreed").forEach(b => b.addEventListener("click", () => { sel = +b.dataset.i; SFX.select && SFX.select(); const vb = BREEDS[sel].vp || VP[BREEDS[sel].k] || 1; smp("bark", vb * 1.06, 0.8); root.querySelectorAll(".dgBreed").forEach(x => x.classList.toggle("on", x === b)); info(); onPick && onPick(sel); }));
        return () => cancelAnimationFrame(raf2); }
      return { html, bind }; }
    // 換品種（12/24 站長：隨時免費換，名字、性格、年紀、衣服都留著）
    function changeBreed(){ if(ro() || !dog()) return; const d = dog(); let sel = Math.max(0, BREEDS.findIndex(b => b.k === d.b));
      const G = breedGrid(sel, stage(d)); const o = document.createElement("div"); o.className = "careModal dgSheetM dgBrM";
      o.innerHTML = `<div class="cmBox"><h3>幫 ${esc(d.n)} 換品種</h3><p class="dgHow">名字、性格、年紀和衣服都會留著，隨時都可以再換</p><div class="dgBrScroll">${G.html}</div><div class="dgRow"><button class="dgBtn ghost" data-x>先不要</button><button class="dgBtn" data-ok>換成這隻</button></div></div>`;
      document.body.appendChild(o); const stop = G.bind(o, i => { sel = i; });
      const on = o.querySelector(".dgBreed.on"); if(on) on.scrollIntoView({ block: "center" });
      const close = () => { stop(); o.remove(); };
      o.addEventListener("click", async e => { if(e.target === o || e.target.closest("[data-x]")) close();
        else if(e.target.closest("[data-ok]")){ const k = BREEDS[sel].k; close(); if(k === dog().b) return; clip = null; await commit("breed", dd => { dd.b = k; }); paintTop(); play("happy"); bark(2, true); say(`我變成${BREEDS[sel].n}了！`); } }); }

    function adoptView(){ mode = "adopt"; let sel = 0; const G = breedGrid(sel, "pp");
      el.innerHTML = `${whoBar()}<div class="dgAdopt"><div class="dgAdH">${icoSvg(IC.bone)}<b>小狗領養中心</b></div><p class="dgAdP">選一隻小狗帶回家（之後也可以隨時換品種）</p>
        ${G.html.replace('<div class="dgBrInfo"', '<div class="dgAdFoot"><div class="dgBrInfo"')}
        <button class="dgBtn big" id="dgAdoptGo">帶牠回家</button></div></div>`;
      G.bind(el, i => { sel = i; }); bindWho();
      el.querySelector("#dgAdoptGo").addEventListener("click", async () => { const B = BREEDS[sel]; const pp = await pickPers("act", "牠是什麼性格？"); if(!pp) return; const v = await ctx.askText("幫牠取個名字", B.n, 8); if(v == null) return; const n = String(v).trim().slice(0,8) || B.n;
        iAdopted = true; const ns = await ctx.update(dkey(me8()), st => { st = norm(st ? clone(st) : null); if(st.d) return undefined; const t = now(); st.d = { b: B.k, n, born: t, t, s: { hun: 80, cln: 90, eng: 90, joy: 85 }, zz: 0, p: pp, w: {}, by: me8() }; st.log = [{ u: me8(), a: "adopt", t }]; return st; });
        if(ns){ S0 = STS[me8()] = norm(clone(ns)); }
        else { iAdopted = false; const cur = await ctx.getState(dkey(me8())).catch(()=>null); S0 = STS[me8()] = norm(cur ? clone(cur.state) : null); if(!S0.d){ ctx.toast("沒有成功，再試一次"); return; } }
        cancelAnimationFrame(adoptRaf); homeView(true); });
    }

    function homeView(fresh){ mode = "home"; shell(); cancelAnimationFrame(raf); loop();
      if(fresh){ setTimeout(() => { play("jump"); bark(2, true); for(let i=0;i<6;i++) setTimeout(()=>addFx("heart", geo ? geo.hx + (Math.random()-.5)*30 : CX, geo ? geo.top : 60), i*120); say(`我是 ${dog().n}，請多多指教！`, 2600); }, 300); }
      const d = dog(), key = "mw_dogGrow_" + d.born; if(stage(d) === "ad"){ try{ if(!localStorage.getItem(key)){ localStorage.setItem(key, "1"); setTimeout(() => { play("jump"); say(`${d.n} 長大了！`, 3000); for(let i=0;i<8;i++) setTimeout(()=>addFx("star", CX + (Math.random()-.5)*60, 40 + Math.random()*40), i*100); }, 600); } }catch(e){} }
    }
    function render(){ if(!alive) return; cancelAnimationFrame(adoptRaf); if(dog()) homeView(); else if(ro()) emptyView(); else adoptView(); }
    function emptyView(){ mode = "empty"; cancelAnimationFrame(raf); el.innerHTML = `${whoBar()}<div class="dgAdopt"><div class="dgAdH"><b>${esc(viewName())} 還沒有小狗</b></div><p class="dgAdP">等 ta 去領養中心帶一隻回家吧</p></div>`; bindWho(); }

    // 狀態條每 30 秒更新
    const timer = setInterval(() => { if(dog() && mode !== "adopt"){ paintTop(); if(mode === "home") paintBar(); } }, 30000);
    const onVis = () => { if(document.hidden){ if(mode === "talk") setMode("home"); flushJoy(); } };
    document.addEventListener("visibilitychange", onVis);
    (async () => {
      view = me8();
      const ms = (ctx.allMembers ? ctx.allMembers() : [{ uid: ctx.me.uid }]).map(m => String(m.uid).slice(0,8)); if(!ms.includes(me8())) ms.push(me8());
      await Promise.all(ms.map(async u => { const r = await ctx.getState(dkey(u)).catch(()=>null); STS[u] = norm(r ? clone(r.state) : null); }));
      // 12/23 試玩時是全小窩一隻（存檔 "dog"）：是自己領養的就搬過來
      if(!STS[me8()].d){ const old = await ctx.getState("dog").catch(()=>null), od = old && old.state && old.state.d;
        if(od && od.by === me8()){ const ns = await ctx.update(dkey(me8()), st => (st && st.d) ? undefined : clone(old.state)); if(ns) STS[me8()] = norm(clone(ns)); } }
      S0 = STS[me8()]; render(); dsLoad().catch(()=>{});
      ms.forEach(u => subs.push(ctx.onState(dkey(u), st => { const had = !!(STS[u] && STS[u].d); STS[u] = norm(clone(st||{}));
        if(u !== view){ if(!had && STS[u].d && el.querySelector(".dgWho")) { const w = el.querySelector(".dgWho"); if(w) w.outerHTML = whoBar(); bindWho(); } return; }
        S0 = STS[u];
        if(u === me8() && !had && dog() && mode === "adopt" && !iAdopted){ homeView(); return; }
        if(ro() && !had && dog()){ render(); return; }
        if(dog() && mode !== "adopt" && mode !== "empty"){ paintTop(); if(mode === "home") paintBar(); } })));
    })();
    if(ctx.__mockDbg !== false && window.__mock) window.__dog = { get S(){ return S0; }, stats: () => dog() && stats(dog()), play, mode: () => mode, act, say, age: ms => { S0.d.born -= ms; }, ball: () => ball, geo: () => geo, jump: jumpCatch, set: (k,v) => { S0.d.s[k] = v; S0.d.t = now(); }, talk: () => talk.st, beh: k => startBeh(k), wreck: k => wreckStart(k), wr: () => wr, pos: () => pos, view: u => switchTo(u), STS: () => STS, DS: () => DS, pers: p => commit(null, d => { d.p = p; }), snd: { bark, whine, pant, snore, n: () => Object.keys(SMP).length }, born: ms => commit(null, d => { d.born -= ms; }), breed: (b, ad) => commit(null, d => { d.b = b; d.born = ad ? now() - 4*864e5 : now(); }), view: () => homeView(), designer, nudge, sheet: nm => { const d = dog(), set = setOf(setKey(d)), fs = nm ? set.S.c[nm] : set.fr.map((_, i) => i); const arr = Array.isArray(fs) ? fs : [fs]; const out = document.createElement("canvas"); const one = buildComp(d, set, arr[0], document.createElement("canvas")); out.width = one.cw*arr.length*4; out.height = one.chh*4; const og = out.getContext("2d"); og.imageSmoothingEnabled = false; og.fillStyle = "#fff"; og.fillRect(0,0,out.width,out.height); arr.forEach((fi, i) => { const r = buildComp(d, set, fi, document.createElement("canvas")); og.drawImage(r.cc, i*one.cw*4, 0, one.cw*4, one.chh*4); }); return out.toDataURL(); }, wearDes: async des => { await dsSave(l => { l.push(des); }); await commit("wear", dd => { dd.w = Object.assign({}, dd.w, { c: des.id }); }); } };
    this._cleanup = () => { alive = false; stopVoice(); cancelAnimationFrame(raf); cancelAnimationFrame(adoptRaf); clearInterval(timer); micOff(); flushJoy(); subs.forEach(u => u && u()); document.removeEventListener("visibilitychange", onVis); el.classList.remove("dgRoot", "dgBath"); document.body.classList.remove("dgOn", "dgEdOn"); document.querySelectorAll(".dgEd").forEach(x => x.remove()); };
  },
  unmount(){ if(this._cleanup) this._cleanup(); },
});
})();
