/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// 咪的小碗：跟對面的對手貓輪流掀碗（像桌遊對決，沒有任何武器、酒精、賭注）。
// 每一輪桌上擺幾個碗，先公布「幾個小魚乾、幾個狗狗玩偶」，蓋起來洗牌。輪到你時選一個碗：自己掀，或推給對面掀。
//   自己掀到小魚乾＝吃掉、再輪你一次；推給對面時掀到玩偶＝對面少一個貓爪；其他情況換人。誰的貓爪先用完誰輸。
// 單人、對手是電腦，紀錄只存在這支手機（localStorage mw_bowl），不連資料庫。
// 兩種模式：闖關（每隻對手貓，每隻會一種規則變化）、無限（一直換對手，規則變化隨機，記連勝）。
// 這個檔案自己帶樣式（.bwRoot），喵喵小小窩也可以直接拿去用：只需要 Pix、ctx.sprite／SFX。
(function(){
const O = "#5a3b2e";
const px = (rows, pal) => { const w = Math.max(...rows.map(r => r.length)), h = rows.length; let r = "";
  rows.forEach((row, y) => [...row].forEach((c, x) => { if(c !== "." && pal[c]) r += `<rect x="${x}" y="${y}" width="1.04" height="1.04" fill="${pal[c]}"/>`; }));
  return `<svg viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">${r}</svg>`; };

// ---------- 像素圖（全部原創） ----------
const BOWL = [
  "........OOOOOOOO........",
  "......OOAAAAAAAAOO......",
  ".....OABBAAAAAAAAAO.....",
  "....OABBAAAAAAAAAAAO....",
  "...OABAAAAAAAAAAAAACO...",
  "...OAAAAAAAAAAAAAAACO...",
  "..OAAAAAAAAPPAAAAAAACO..",
  "..OAAAAAAAPPPPAAAAAACO..",
  "..OAAAAAAAAPPAAAAAAACO..",
  ".OAAAAAAPAAAAPAAAAAACCO.",
  ".OAAAAAAAAAAAAAAAAAACCO.",
  "ORRRRRRRRRRRRRRRRRRRRRRO",
  "ORSSSSSSSSSSSSSSSSSSSSRO",
  ".OOOOOOOOOOOOOOOOOOOOOO.",
];
// 碗全部同一個顏色（不能靠顏色認碗，要盯著看）
const BOWL_P = { O, A:"#f9efe0", B:"#ffffff", C:"#e3cfb4", P:"#f28ba3", R:"#fffaf2", S:"#e8d6bd" };
const BOWL_PAL = [BOWL_P, BOWL_P, BOWL_P];
// 表情符號（像素，畫在對手頭上）
const EMO = {
  sweat: { r:["..O..",".OBO.","OBBBO","OBWBO",".OOO."], p:{ O, B:"#8fc4e8", W:"#ffffff" } },
  bang:  { r:[".OOO.",".ORO.",".ORO.",".ORO.",".ORO.",".OOO.",".....",".OOO.",".ORO.",".OOO."], p:{ O, R:"#f0506d" } },
  ask:   { r:[".OOOO.","OYYYYO","OOO.YO","..OYYO","..OYO.","..OOO.","......","..OOO.","..OYO.","..OOO."], p:{ O, Y:"#f6c45f" } },
  heart: { r:["..OO.OO..",".OKKOKKO.","OKWKKKKKO","OKKKKKKKO",".OKKKKKO.","..OKKKO..","...OKO...","....O...."], p:{ O, K:"#f0708d", W:"#ffd1dc" } },
  anger: { r:["O.O...O.O",".OAO.OAO.","OAAO.OAAO",".........","OAAO.OAAO",".OAO.OAO.","O.O...O.O"], p:{ O, A:"#e8394f" } },
  tear:  { r:["..O..",".OBO.","OBBBO","OBBBO",".OOO.","..O..",".OBO.","OBBBO",".OOO."], p:{ O, B:"#6fb7e8" } },
  dots:  { r:["..........","OO..OO..OO","OO..OO..OO"], p:{ O } },
  star:  { r:["....O....","...OYO...","OOOOYOOOO","OYYYYYYYO",".OYYYYYO.","..OYYYO..",".OYYOYYO.",".OOO.OOO."], p:{ O, Y:"#f6c45f" } },
};
// 第一人稱：你的兩隻貓掌（在畫面最下面）
const HAND = [
  ".....OOOOOOOO.....",
  "...OOFFFFFFFFOO...",
  "..OFFOFFFOFFFOFO..",
  ".OFFFOFFFOFFFOFFO.",
  ".OFFFFFFFFFFFFFFO.",
  "OFHHFFFFFFFFFFFFFO",
  "OFHFFFFFFFFFFFFFSO",
  "OFFFFFFFFFFFFFFFSO",
  ".OFFFFFFFFFFFFFSO.",
  "..OFFFFFFFFFFFFO..",
  "..OFFFFFFFFFFFSO..",
  "..OFFFFFFFFFFFSO..",
  "..OFFFFFFFFFFFSO..",
  "..OFFFFFFFFFFFSO..",
];
const FISH = [
  "......OOOOO.......",
  "..OOOOYYYYYOO..OO.",
  ".OYYKYYYYZYYYOOYO.",
  "OYYYYYYZYYYYYYYYO.",
  ".OYYYYYYYZYYYOOYO.",
  "..OOOOYYYYYOO..OO.",
  "......OOOOO.......",
];
const FISH_PAL = { O, Y:"#f2b45a", Z:"#d98b34", K:"#2b1d18" };
const DOG = [
  "..OOO......OOO..",
  ".OEEEO....OEEEO.",
  ".OEEEOOOOOOEEEO.",
  ".OEEODDDDDDOEEO.",
  "..OOODDDDDDOOO..",
  "...ODDKDDKDDO...",
  "...ODWDDDDWDO...",
  "...ODDDNNDDDO...",
  "....ODDMMDDO....",
  "...OOODDDDOOO...",
  "..OSDDDDDDDDSO..",
  ".OSDDDXDDDDDDSO.",
  ".OSDDDDXDDDDDSO.",
  "..ODDDDDDDDDDO..",
  "..ODDOOOOOODDO..",
  "..OOO......OOO..",
];
// 伸長手用：拿掉左手的玩偶身體＋肉球
const DOG_NOL = DOG.map((r, y) => y === 10 ? "..ODDDDDDDDDSO.." : y === 11 ? ".ODDDDXDDDDDDSO." : y === 12 ? ".ODDDDDXDDDDDSO." : r);
const DPAW = ["....O....","..OODOO..",".ODDPDDO.",".OPDDDPO.","ODDDDDDDO",".ODPPPDO.",".ODDDDDO.","..OODOO..","....O...."];
const DPAW_PAL = { O:"#5a3b2e", D:"#f3dcb8", P:"#e98f9f" };
const DOG_PAL = { O, E:"#b07a4a", D:"#f3dcb8", S:"#e2c49a", K:"#2b1d18", W:"#f5a3b5", N:"#4a2c22", M:"#e9799a", X:"#c99a6a" };
const YARN = [
  "....OOOOO....",
  "..OOAABAAOO..",
  ".OABBAAABBAO.",
  ".OAAABBBAAAO.",
  "OABBAAAAABBAO",
  "OAAABBBBAAAAO",
  "OABAAAAAABBAO",
  ".OAABBBAAAAO.",
  ".OABAAABBBAO.",
  "..OOAAAAAOOOO",
  "....OOOOO..OO",
];
const YARN_PAL = { O, A:"#f28ba3", B:"#ffd1dc" };
// 技能卡小圖示
const IC = {
  crown:  ["O.O.O.O.O","OYOYOYOYO","OYYYYYYYO","OYPYYYPYO","OYYYYYYYO","OOOOOOOOO"],
  peek: [".OOO.OOO.","OPPPOPPPO","OPKPOPKPO","OPPPOPPPO",".OOO.OOO."],
  skip: ["O....O...","OO...OO..","OYO..OYO.","OYYO.OYYO","OYO..OYO.","OO...OO..","O....O..."],
  move: ["...O.....","..OYO....",".OYYYOOOO","OYYYYYYYO",".OYYYOOOO","..OYO....","...O....."],
  shield: [".OOOOOOO.","OBBBBBBBO","OBWWBBBBO","OBWBBBBBO","OBBBBBBBO",".OBBBBBO.","..OBBBO..","...OBO...","....O...."],
  lock: ["..OOOO..",".O....O.",".O....O.","OOOOOOOO","OYYYYYYO","OYYOOYYO","OYYOOYYO","OYYYYYYO","OOOOOOOO"],
  star: ["....O....","...OYO...","OOOOYOOOO","OYYYYYYYO",".OYYYYYO.","..OYYYO..",".OYYOYYO.",".OOO.OOO."],
  spark: ["...O...","...Y...","O.OYO.O",".YYWYY.","O.OYO.O","...Y...","...O..."],
};
const ICP = { O, P:"#ffd1dc", K:"#2b1d18", Y:"#f6c45f", B:"#8fc4e8", W:"#ffffff" };

// ---------- 對手貓的大頭像（這個遊戲專用：只畫到肩膀，坐在桌子後面） ----------
// sp：毛色＋花紋＋配件；face：表情；ST：畫風（A 標準、B 大眼Q版、C 麻糬圓臉、D 細緻）
const BUST_W = 64, BUST_H = 52;
const BUST_ST = {
  A: { hx:32, hy:22, rx:18, ry:15, er:4, ery:4.5, eyeY:21, eyeDX:8, earH:1, earW:0, bodyRX:25, out:1, cheek:1, whisk:0, shade:1, iris2:0, slit:0, blushR:0 },
  B: { hx:32, hy:23, rx:21, ry:17, er:5.5, ery:6.5, eyeY:23, eyeDX:9, earH:4, earW:-2, bodyRX:20, out:1, cheek:0, whisk:0, shade:1, iris2:1, slit:0, blushR:1 },
  C: { hx:32, hy:25, rx:21, ry:14, er:2.2, ery:3, eyeY:25, eyeDX:9, earH:6, earW:-4, bodyRX:23, out:2, cheek:0, whisk:0, shade:0, iris2:0, slit:0, blushR:2, dot:1 },
  // 站長選了 C（麻糬圓臉），下面是 C 的六種臉
  C1:{ hx:32, hy:25, rx:21, ry:14, er:2.2, ery:3, eyeY:25, eyeDX:9, earH:6, earW:-4, bodyRX:23, out:2, cheek:0, whisk:0, shade:0, iris2:0, slit:0, blushR:2, eyeT:"dot",    mouthN:"w",     blushT:"oval",  muzzle:1 },
  C2:{ hx:32, hy:25, rx:21, ry:14, er:3.4, ery:3.8, eyeY:24, eyeDX:9, earH:6, earW:-4, bodyRX:23, out:2, cheek:0, whisk:0, shade:0, iris2:0, slit:0, blushR:2, eyeT:"shiny",  mouthN:"three", blushT:"lines", muzzle:0 },
  C3:{ hx:32, hy:25, rx:21, ry:14, er:3,   ery:3,   eyeY:25, eyeDX:9, earH:6, earW:-4, bodyRX:23, out:2, cheek:0, whisk:0, shade:0, iris2:0, slit:0, blushR:2, eyeT:"line",   mouthN:"w",     blushT:"big",   muzzle:1 },
  C4:{ hx:32, hy:25, rx:21, ry:14, er:2.2, ery:3.8, eyeY:24, eyeDX:8, earH:6, earW:-4, bodyRX:23, out:2, cheek:0, whisk:0, shade:0, iris2:0, slit:0, blushR:2, eyeT:"oval",   mouthN:"mlem",  blushT:"oval",  muzzle:0 },
  C5:{ hx:32, hy:25, rx:21, ry:14, er:4,   ery:4,   eyeY:24, eyeDX:9, earH:6, earW:-4, bodyRX:23, out:2, cheek:0, whisk:0, shade:0, iris2:0, slit:0, blushR:1, eyeT:"sclera", mouthN:"w",     blushT:"oval",  muzzle:1 },
  C6:{ hx:32, hy:25, rx:21, ry:14, er:1.6, ery:1.8, eyeY:25, eyeDX:10,earH:6, earW:-4, bodyRX:23, out:2, cheek:0, whisk:1, shade:0, iris2:0, slit:0, blushR:2, eyeT:"dot",    mouthN:"three", blushT:"lines", muzzle:1 },
  D: { hx:32, hy:22, rx:17, ry:14.5, er:4.2, ery:3.6, eyeY:21, eyeDX:8, earH:-2, earW:1, bodyRX:24, out:1, cheek:1, whisk:1, shade:2, iris2:1, slit:1, blushR:0 },
};
let BUST_STYLE = "C2", BUST_BODY = "K1";
// 身體（站長選臉用 C2 之後再選身體）
const BUST_BODY_ST = {
  K1: { n:"圓肩膀" },
  K2: { n:"胖胖麻糬", blob:1 },
  K3: { n:"小小身體", small:1 },
  K4: { n:"毛毛胸口", fluff:1 },
  K5: { n:"穿毛衣", sweater:1 },
  K6: { n:"趴在桌上", lean:1 },
};
// 表情：眼、嘴、耳朵、眉毛、額外
const FACES = {
  normal: { e:"n",     m:"w",     ear:"up" },
  blink:  { e:"closed",m:"w",     ear:"up" },
  happy:  { e:"happy", m:"open",  ear:"up",   x:"spark" },
  smug:   { e:"lid",   m:"smirk", ear:"tilt", br:"raise" },
  nervous:{ e:"side",  m:"wob",   ear:"back", br:"worry", x:"sweat" },
  shock:  { e:"wide",  m:"O",     ear:"perk", x:"lines" },
  cry:    { e:"sad",   m:"wail",  ear:"flat", br:"worry", x:"tears" },
  angry:  { e:"mad",   m:"teeth", ear:"flat", br:"angry", x:"vein" },
  love:   { e:"heart", m:"open",  ear:"up" },
  think:  { e:"look",  m:"dot",   ear:"tilt", x:"chin" },
  dizzy:  { e:"swirl", m:"wob",   ear:"flat", x:"stars" },
};
function bust(sp, face, style, body){
  const S0 = BUST_ST[style || BUST_STYLE] || BUST_ST.A, F = FACES[face] || FACES.normal, BD = BUST_BODY_ST[body || BUST_BODY] || BUST_BODY_ST.K1;
  const S = Object.assign({}, S0, BD.lean ? { hy: S0.hy + 4, eyeY: S0.eyeY + 4 } : null, BD.small ? { rx: S0.rx + 1 } : null);
  const W = BUST_W, H = BUST_H, g = Array.from({ length:H }, () => Array(W).fill(null));
  const set = (x, y, c) => { x = Math.round(x); y = Math.round(y); if(x >= 0 && x < W && y >= 0 && y < H) g[y][x] = c; };
  const get = (x, y) => { x = Math.round(x); y = Math.round(y); return (x >= 0 && x < W && y >= 0 && y < H) ? g[y][x] : null; };
  const ell = (cx, cy, rx, ry, c, keep) => { for(let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for(let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++){
      if(((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1 && (!keep || keep(x, y, get(x, y)))) set(x, y, c); } };
  const tri = (p, c, keep) => { const [a, b, d] = p; const s = (p1, p2, p3) => (p1[0] - p3[0]) * (p2[1] - p3[1]) - (p2[0] - p3[0]) * (p1[1] - p3[1]);
    for(let y = Math.floor(Math.min(a[1], b[1], d[1])); y <= Math.max(a[1], b[1], d[1]); y++) for(let x = Math.floor(Math.min(a[0], b[0], d[0])); x <= Math.max(a[0], b[0], d[0]); x++){
      const q = [x + .5, y + .5], d1 = s(q, a, b), d2 = s(q, b, d), d3 = s(q, d, a);
      if(!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)) && (!keep || keep(x, y, get(x, y)))) set(x, y, c); } };
  const line = (x1, y1, x2, y2, c) => { const n = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) || 1; for(let i = 0; i <= n; i++) set(x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n, c); };
  const fur = c => c === "F" || c === "S" || c === "D" || c === "D2";
  const big = sp.big || 0, hx = S.hx, hy = S.hy, rx = S.rx + big, ry = S.ry;
  const inHead = (x, y) => ((x + .5 - hx) / rx) ** 2 + ((y + .5 - hy) / ry) ** 2 <= 1;
  // 耳朵：up 直立、perk 豎很高、tilt 一邊歪、back 往後、flat 壓平
  const ear = (side, pose) => { const k = side < 0 ? -1 : 1;
    if(pose === "fold"){ // 折耳：大片耳朵從頭頂往兩側折下來，內側是粉色
      const p1 = [hx + k * rx * .3, hy - ry - 2], p2 = [hx + k * (rx + 6), hy - ry + 15], p3 = [hx + k * rx * .9, hy - ry * .1];
      tri([p1, p2, p3], "F");
      const cx = (p1[0] + p2[0] + p3[0]) / 3, cy = (p1[1] + p2[1] + p3[1]) / 3, sh = q => [cx + (q[0] - cx) * .55, cy + (q[1] - cy) * .55];
      tri([sh(p1), sh(p2), sh(p3)], "P");
      return { tx: p2[0], ty: p2[1] };
    }
    const up = pose === "up" || !pose;  // 立耳：底邊加寬、耳尖加高
    const bx1 = hx + k * (rx * (up ? .3 : .42)), bx2 = hx + k * (rx * (up ? 1.06 : .98)), by = hy - ry * .55 + (S.earH > 3 ? 2 : 0);
    let tx = hx + k * (rx * .80 + S.earW + (up ? 2 : 0)), ty = hy - ry - 6 + S.earH - (up ? 4 : 0);
    if(pose === "perk") ty -= 3;
    if(pose === "back"){ tx += k * 4; ty += 3; }
    if(pose === "flat"){ tx = hx + k * (rx + 5); ty = by + 3; }
    if(pose === "tilt" && side > 0){ tx += 3; ty += 3; }
    tri([[bx1, by], [tx, ty], [bx2, by + 4]], "F");
    const ix = (bx1 + tx + bx2) / 3, iy = (by + ty + by + 4) / 3;
    tri([[bx1 + (ix - bx1) * .35, by + (iy - by) * .2], [tx + (ix - tx) * .35, ty + (iy - ty) * .35], [bx2 + (ix - bx2) * .45, by + 4 + (iy - by - 4) * .45]], "P");
    return { tx, ty };
  };
  // 身體、耳朵、頭、臉頰毛
  if(BD.blob) ell(32, 50, 28 + big, 20, "F");
  else if(BD.small) ell(32, 55, 15 + big, 14, "F");
  else if(BD.lean){ ell(32, 58, 27 + big, 14, "F"); ell(12, 50, 7, 5, "F"); ell(52, 50, 7, 5, "F"); }
  else ell(32, 53, S.bodyRX + big, 16, "F");
  const pose = sp.fold ? "fold" : F.ear;
  const eL = ear(-1, pose), eR = ear(1, pose);
  ell(hx, hy, rx, ry, "F");
  if(S.cheek){ ell(hx - rx + 1, hy + 5, 4.5, 4, "F"); ell(hx + rx - 1, hy + 5, 4.5, 4, "F"); }
  // 陰影（光從上面的燈照下來）
  if(S.shade){ for(let y = 0; y < H; y++) for(let x = 0; x < W; x++) if(g[y][x] === "F"){
      const bottomHead = inHead(x, y) && !inHead(x, y + 3) && y > hy, rightEdge = !get(x + 2, y) && x > hx, neck = y > hy + ry - 1 && y < hy + ry + 4 && Math.abs(x - 32) < rx - 2;
      if(bottomHead || rightEdge || neck) g[y][x] = "S";
      else if(S.shade > 1 && (x + y * 3) % 7 === 0 && x > hx + rx * .35) g[y][x] = "S"; } }
  // 花紋
  if(sp.pat === "tabby"){ [[-3,-ry+6,-3,-ry+10],[0,-ry+5,0,-ry+10],[3,-ry+6,3,-ry+10]].forEach(l => line(hx + l[0], hy + l[1], hx + l[2], hy + l[3], "D"));
    [[-rx+2,2,-rx+5,3],[-rx+2,5,-rx+5,5],[rx-5,3,rx-2,2],[rx-5,5,rx-2,5]].forEach(l => line(hx + l[0], hy + l[1], hx + l[2], hy + l[3], "D"));
    [[20,42,22,48],[26,41,27,48],[37,41,36,48],[44,42,42,48]].forEach(l => line(...l, "D")); }
  if(sp.pat === "calico"){ ell(hx - 9, hy - 9, 10, 8, "D2", (x, y, c) => fur(c)); ell(hx + 11, hy - 10, 8, 6, "D", (x, y, c) => fur(c)); ell(46, 46, 7, 6, "D2", (x, y, c) => fur(c));
    tri([[0,0],[eL.tx,eL.ty],[hx - 2, hy - ry]], "D2", (x, y, c) => c === "F"); tri([[64,0],[eR.tx,eR.ty],[hx + 2, hy - ry]], "D", (x, y, c) => c === "F"); }
  if(sp.pat === "point"){ ell(hx, hy + 3, 12, 9, "D2", (x, y, c) => fur(c)); tri([[0,0],[eL.tx,eL.ty],[hx - 4, hy - ry + 2]], "D", (x, y, c) => c === "F" || c === "S"); tri([[64,0],[eR.tx,eR.ty],[hx + 4, hy - ry + 2]], "D", (x, y, c) => c === "F" || c === "S"); }
  if(sp.pat === "patch"){ ell(hx - rx * .5, hy - ry * .45, 5, 4.5, "D", (x, y, c) => fur(c)); ell(hx - rx * .5, hy - ry * .45, 2.5, 2, "D2", (x, y, c) => fur(c)); }
  if(sp.pat === "tux"){ ell(hx, hy + 7, 8.5, 6, "L", (x, y, c) => !!c && c !== "O" && c !== "P"); }
  if(sp.pat === "spot"){ [[-9,-5],[4,-8],[11,0],[-3,3],[-12,4],[7,6]].forEach(([dx, dy]) => ell(hx + dx, hy + dy, 2.2, 2, "D", (x, y, c) => fur(c))); }
  if(sp.pat === "tiger"){ [-7,-2,3,8].forEach(d => line(hx + d, hy - ry + 2, hx + d * .6, hy - ry + 9, "D")); [[-rx+1,-1,-rx+6,1],[rx-6,-1,rx-1,1],[-rx+1,3,-rx+5,5],[rx-5,3,rx-1,5]].forEach(l => line(hx + l[0], hy + l[1], hx + l[2], hy + l[3], "D")); }
  // 嘴邊、胸口淺色毛
  if(S.muzzle !== 0) ell(hx, hy + 6, (S.dot || S.eyeT) ? 6 : 7.5, (S.dot || S.eyeT) ? 4.5 : 5.5, "L", (x, y, c) => !!c && c !== "P");
  if(sp.chest) ell(32, 49, 9, 9, "L", (x, y, c) => fur(c));
  if(sp.notch){ const x = Math.round(eL.tx), y = Math.round(eL.ty); set(x, y, null); set(x, y + 1, null); set(x + 1, y + 1, null); set(x - 1, y + 2, null); }
  // 外框（C 畫風兩圈）
  for(let k = 0; k < S.out; k++){ const f = g.map(r => r.slice());
    for(let y = 0; y < H; y++) for(let x = 0; x < W; x++) if(!f[y][x] && (f[y][x-1] || f[y][x+1] || (f[y-1]||[])[x] || (f[y+1]||[])[x])) g[y][x] = "O"; }
  // 下巴線
  if(!BD.blob) for(let x = hx - rx + 4; x <= hx + rx - 4; x++){ const y = hy + ry * Math.sqrt(Math.max(0, 1 - ((x + .5 - hx) / rx) ** 2)); if(get(x, Math.round(y)) && get(x, Math.round(y)) !== "O") set(x, y, "O"); }
  // 毛毛胸口：鋸齒狀的白毛
  if(BD.fluff){ const top = hy + ry - 1; for(let y = top; y < H; y++) for(let x = 18; x <= 46; x++){ const dx = Math.abs(x - 32); if(!fur(get(x, y))) continue;
      const start = top + dx * .55 + ((dx % 3) === 1 ? 2 : 0); if(y >= start && dx <= 3 + (y - top) * 1.1) set(x, y, "FL"); }
    for(let x = 18; x <= 46; x++){ for(let y = top; y < H; y++){ if(get(x, y) === "FL"){ if(fur(get(x, y - 1))) set(x, y - 1, "LS"); break; } } } }
  // 毛衣：身體換成毛衣的顏色＋領口＋橫條紋
  if(BD.sweater){ const top = hy + ry - 1, cA = "SW", cB = "SW2"; for(let y = top; y < H; y++) for(let x = 0; x < W; x++){ const c = get(x, y); if(c && c !== "O" && !inHead(x, y)) set(x, y, (y - top) % 6 === 4 ? cB : cA); }
    for(let x = 22; x <= 42; x++){ const y = Math.round(hy + ry * Math.sqrt(Math.max(0, 1 - ((x + .5 - hx) / rx) ** 2))) + 1; if(get(x, y) === cA || get(x, y) === cB){ set(x, y, cB); set(x, y + 1, cB); } } }
  // 配件
  const acc = BD.sweater && (sp.acc === "bandana") ? null : sp.acc;
  if(acc === "beanie"){ for(let y = 0; y < hy - ry + 9; y++) for(let x = 0; x < W; x++) if(inHead(x, y) && y >= hy - ry + 1){ set(x, y, y >= hy - ry + 6 ? "A2" : "A"); }
    ell(hx, hy - ry - 1, 3, 3, "A2"); for(let x = 0; x < W; x++) if(inHead(x, hy - ry + 1) && !inHead(x, hy - ry)) set(x, hy - ry, "O"); for(let x = hx - rx + 3; x < hx + rx - 3; x += 3) for(let y = hy - ry + 3; y < hy - ry + 6; y++) if(get(x, y) === "A") set(x, y, "A2"); }
  if(acc === "bow"){ const bx = Math.round(hx + rx * .62), by = Math.round(hy - ry + 3); tri([[bx - 7, by - 4], [bx - 7, by + 4], [bx, by]], "A"); tri([[bx + 7, by - 4], [bx + 7, by + 4], [bx, by]], "A"); ell(bx, by, 2, 2, "A2"); [[bx-7,by-4,bx-7,by+4],[bx+7,by-4,bx+7,by+4],[bx-7,by-4,bx,by-1],[bx+7,by-4,bx,by-1],[bx-7,by+4,bx,by+1],[bx+7,by+4,bx,by+1]].forEach(l => line(...l, "O")); }
  if(acc === "scarf"){ const y0 = hy - ry + 3; for(let y = y0; y < y0 + 6; y++) for(let x = 0; x < W; x++) if(inHead(x, y)) set(x, y, (x + y) % 5 === 0 ? "A2" : "A"); for(let x = 0; x < W; x++) if(inHead(x, y0 + 6) && get(x, y0 + 6) !== "O") set(x, y0 + 6, "O");
    const kx = hx + rx - 2; tri([[kx, y0 + 4], [kx + 9, y0 + 1], [kx + 7, y0 + 8]], "A"); tri([[kx + 1, y0 + 5], [kx + 10, y0 + 9], [kx + 5, y0 + 11]], "A"); }
  if(acc === "bandana"){ for(let y = hy + ry; y < hy + ry + 7; y++) for(let x = 0; x < W; x++){ const c = get(x, y); if(c && c !== "O" && y >= hy + ry + 1 + Math.abs(x - 32) * .08 && y <= hy + ry + 4 + Math.abs(x - 32) * .1) set(x, y, (x * 3 + y) % 7 === 0 ? "A2" : "A"); }
    const ty = hy + ry + 4; tri([[28, ty], [36, ty], [32, ty + 7]], "A"); line(28, ty, 32, ty + 7, "O"); line(36, ty, 32, ty + 7, "O"); }
  if(acc === "crown"){ const b = hy - ry + 1; for(let y = b - 3; y <= b; y++) for(let x = hx - 8; x <= hx + 8; x++) set(x, y, "G");
    [[hx - 8, hx - 5], [hx - 1, hx + 1], [hx + 5, hx + 8]].forEach(([l, r]) => tri([[l, b - 3], [r, b - 3], [(l + r) / 2, b - 9]], "G"));
    for(let x = hx - 8; x <= hx + 8; x++) set(x, b + 1, "O"); set(hx, b - 1, "G2"); }
  if(acc === "tophat"){ const b = hy - ry + 1; for(let y = b - 11; y < b - 1; y++) for(let x = hx - 6; x <= hx + 6; x++) set(x, y, "A"); for(let x = hx - 6; x <= hx + 6; x++) set(x, b - 4, "A2");
    for(let x = hx - 12; x <= hx + 12; x++) for(let y = b - 2; y <= b; y++) set(x, y, "A"); for(let x = hx - 12; x <= hx + 12; x++) set(x, b + 1, "O"); }
  if(acc === "flower"){ const b = hy - ry + 1; [[-11,3],[-6,-1],[-1,-3],[5,-2],[10,2]].forEach(([dx, dy]) => { const x = hx + dx, y = b + dy; ell(x, y, 2, 2, "A"); set(x, y, "A2"); }); }
  if(acc === "headphones"){ for(let a = 0; a <= 180; a += 2){ const t = a * Math.PI / 180; set(hx + Math.cos(t) * (rx + 3), hy - Math.sin(t) * (ry + 3), "A"); }
    ell(hx - rx - 2, hy + 4, 3, 4.5, "A"); ell(hx + rx + 2, hy + 4, 3, 4.5, "A"); set(hx - rx - 2, hy + 4, "A2"); set(hx + rx + 2, hy + 4, "A2"); }
  if(acc === "bell"){ const y0 = hy + ry + 1; for(let x = hx - 9; x <= hx + 9; x++){ set(x, y0, "A"); set(x, y0 + 1, "A"); } ell(hx, y0 + 4, 2.2, 2.4, "G"); set(hx, y0 + 5, "O"); }
  if(acc === "cap"){ ell(hx, hy - ry + 4, rx - 1, 6, "A"); tri([[hx, hy - ry + 6], [hx + rx + 8, hy - ry + 7], [hx, hy - ry + 9]], "A2"); }
  // ---------- 臉 ----------
  const ey = S.eyeY, ex = [hx - S.eyeDX, hx + S.eyeDX], er = S.er, ery = S.ery;
  const eye = (x, kind, L) => {
    const lineArc = (up) => { const w = Math.max(3, Math.round(er)); for(let d = -w; d <= w; d++){ const h = Math.round((1 - (d / w) ** 2) * (w * .55)); set(x + d, ey + (up ? -h : h) + (up ? 1 : -1), "Q"); } };
    if(kind === "closed"){ for(let d = -Math.round(er); d <= Math.round(er); d++) set(x + d, ey + 1, "Q"); return; }
    if(kind === "swirl"){ for(let a = 0; a < 70; a++){ const t = a / 70 * Math.PI * 4.2, r = .4 + a / 70 * 3.6; set(x + Math.cos(t) * r, ey + Math.sin(t) * r, "Q"); } return; }
    if(kind === "happy"){ lineArc(true); return; }
    if(kind === "sad"){ // 哭到眼睛擠成 ><
      const w = Math.max(3, Math.round(er)); for(let d = 0; d <= w; d++){ set(x + (L ? -d : d), ey - Math.round(d * .6), "Q"); set(x + (L ? -d : d), ey + Math.round(d * .6), "Q"); } return; }
    if(kind === "heart"){ const r = [".OO.OO.","OKKOKKO","OKWKKKO","OKKKKKO",".OKKKO.","..OKO..","...O..."]; r.forEach((row, j) => [...row].forEach((c, i) => { if(c !== ".") set(x - 3 + i, ey - 3 + j, c === "O" ? "Q" : c === "W" ? "W" : "HK"); })); return; }
    const T = S.eyeT, plain = kind === "n" || kind === "look" || kind === "side" || kind === "lid";
    if(T && T !== "dot" && plain){
      let dx = kind === "look" ? 1 : kind === "side" ? 1.4 : 0, dy = kind === "look" ? -1 : 0;
      if(T === "line"){ const w = 3; for(let d = -w; d <= w; d++) set(x + d, ey + (kind === "lid" ? 1 : Math.round((d / w) ** 2 * 1.5) - 1), "Q"); if(kind === "look"){ set(x + 2, ey - 3, "Q"); } return; }
      if(T === "shiny"){ ell(x + dx, ey + dy, er, ery, "K"); ell(x + dx, ey + dy + 1.6, er - .8, 1.4, "E", (xx, yy, c) => c === "K"); set(x - 1 + dx, ey - 2 + dy, "W"); set(x + dx, ey - 2 + dy, "W"); set(x - 1 + dx, ey - 1 + dy, "W"); set(x + dx, ey - 1 + dy, "W"); set(x + 2 + dx, ey + 1 + dy, "W"); }
      if(T === "oval"){ ell(x + dx, ey + dy, er, ery, "K"); set(x - 1 + dx, ey - 2 + dy, "W"); set(x - 1 + dx, ey - 1 + dy, "W"); set(x + 1 + dx, ey + 2 + dy, "W2"); }
      if(T === "sclera"){ ell(x, ey, er, ery, "Q"); ell(x, ey, er - 1, ery - 1, "W"); ell(x + dx * .8, ey + .5 + dy * .5, 2, 2.4, "E", (xx, yy, c) => c === "W"); ell(x + dx * .8, ey + .5 + dy * .5, 1, 1.4, "K", (xx, yy, c) => c === "E"); set(x - 1 + dx, ey - 1 + dy * .5, "W"); }
      if(kind === "lid"){ for(let y = ey - ery - 2; y < ey; y++) for(let d = -er - 1; d <= er + 1; d++){ const c = get(x + d, y); if(c === "E" || c === "K" || c === "W" || c === "Q" || c === "W2") set(x + d, y, sp.pat === "point" ? "D2" : "F"); } for(let d = -Math.ceil(er); d <= Math.ceil(er); d++) set(x + d, ey, "Q"); }
      return; }
    if(T && T !== "dot" && kind === "mad"){ ell(x, ey + 1, Math.max(2, er - .5), Math.max(2, ery - 1), "K"); for(let d = -er - 1; d <= er + 1; d++){ const top = ey - 1 + (L ? (d + er) * .45 : (er - d) * .45); for(let y = ey - ery - 2; y < top; y++){ const c = get(x + d, y); if(c === "K") set(x + d, y, "F"); } } set(x - 1, ey + 1, "W"); return; }
    if((S.dot || T === "dot") && kind !== "wide" && kind !== "mad"){ // 麻糬：小黑豆眼
      ell(x, ey, er, ery, "K"); set(x - 1, ey - 1, "W"); if(kind === "lid"){ for(let d = -3; d <= 3; d++){ set(x + d, ey - 2, "Q"); set(x + d, ey - 1, get(x + d, ey - 1) === "K" || get(x + d, ey - 1) === "W" ? "F" : get(x + d, ey - 1)); } }
      if(kind === "look" || kind === "side"){ g.forEach(()=>{}); set(x - 1, ey - 1, "K"); set(x + 1, ey - 1, "W"); } return; }
    if(kind === "wide"){ ell(x, ey, er + .5, ery + 1, "Q"); ell(x, ey, er - .5, ery, "W"); set(x, ey, "K"); set(x, ey + 1, "K"); if(er > 3) set(x + 1, ey, "K"); return; }
    ell(x, ey, er, ery, "Q"); ell(x, ey, er - 1, ery - 1, "E");
    if(S.iris2) ell(x, ey + ery * .35, er - 1, (ery - 1) * .55, "E2", (xx, yy, c) => c === "E");
    let dx = 0, dy = 0; if(kind === "look"){ dx = 1; dy = -1.5; } if(kind === "side"){ dx = L ? 1.6 : 1.6; dy = .5; }
    if(S.slit) ell(x + dx, ey + .3 + dy, .8, ery - 1.4, "K"); else ell(x + dx, ey + .5 + dy, Math.max(1.4, er * .42), Math.max(2, ery * .58), "K");
    set(x - Math.round(er * .35) + dx, ey - Math.round(ery * .45) + dy, "W"); set(x - Math.round(er * .35) - 1 + dx, ey - Math.round(ery * .45) + 1 + dy, "W");
    if(er >= 5){ set(x - 2 + dx, ey - 3 + dy, "W"); set(x - 3 + dx, ey - 2 + dy, "W"); set(x + 2 + dx, ey + 2 + dy, "W2"); } else set(x + 1 + dx, ey + 2 + dy, "W2");
    if(kind === "lid"){ const top = ey - 1; for(let y = ey - ery - 2; y < top; y++) for(let d = -er - 1; d <= er + 1; d++){ const c = get(x + d, y); if(c === "E" || c === "E2" || c === "K" || c === "W" || c === "Q" || c === "W2") set(x + d, y, sp.pat === "point" ? "D2" : "F"); } for(let d = -Math.ceil(er); d <= Math.ceil(er); d++) set(x + d, top, "Q"); }
    if(kind === "mad"){ for(let d = -Math.ceil(er) - 1; d <= Math.ceil(er) + 1; d++){ const top = ey - ery + 1.5 + (L ? (d + er) * .5 : (er - d) * .5); for(let y = ey - ery - 3; y < top; y++){ const c = get(x + d, y); if(c === "E" || c === "E2" || c === "K" || c === "W" || c === "Q" || c === "W2") set(x + d, y, sp.pat === "point" ? "D2" : "F"); } if(Math.abs(d) <= er) set(x + d, top, "Q"); } }
  };
  eye(ex[0], F.e, true); eye(ex[1], F.e, false);
  // 鼻子
  const ny = hy + (S.dot ? 4 : 3); set(31, ny, "N"); set(32, ny, "N"); set(33, ny, "N"); set(32, ny + 1, "N");
  // 嘴
  const my = ny + 3;
  const mouth = {
    w(){ set(32, my - 1, "O"); [[29,my],[30,my+1],[31,my+1],[32,my],[33,my+1],[34,my+1],[35,my]].forEach(p => set(...p, "O")); },
    open(){ set(32, my - 1, "O"); for(let x = 28; x <= 36; x++) set(x, my, "O"); for(let x = 29; x <= 35; x++) set(x, my + 1, "M"); for(let x = 30; x <= 34; x++) set(x, my + 2, "M"); set(28, my + 1, "O"); set(36, my + 1, "O"); set(29, my + 2, "O"); set(35, my + 2, "O"); for(let x = 30; x <= 34; x++) set(x, my + 3, "O"); set(32, my + 2, "TG"); set(33, my + 2, "TG"); },
    smirk(){ set(32, my - 1, "O"); [[29,my+1],[30,my+1],[31,my+1],[32,my],[33,my],[34,my],[35,my-1],[36,my-2]].forEach(p => set(...p, "O")); set(36, my - 1, "O"); },
    wob(){ set(32, my - 1, "O"); [[27,my+1],[28,my],[29,my+1],[30,my],[31,my+1],[32,my],[33,my+1],[34,my],[35,my+1],[36,my],[37,my+1]].forEach(p => set(...p, "O")); },
    O(){ set(32, my - 1, "O"); ell(32, my + 2.5, 3, 3.5, "O"); ell(32, my + 2.5, 2, 2.5, "M"); ell(32, my + 4, 1.4, 1, "TG"); },
    wail(){ set(32, my - 1, "O"); for(let x = 27; x <= 37; x++) set(x, my, "O"); for(let y = my + 1; y <= my + 5; y++){ const w = 5 - Math.max(0, y - my - 3) * 1.5; for(let x = 32 - w; x <= 32 + w; x++) set(x, y, Math.abs(x - 32) >= w - .5 ? "O" : "M"); } for(let x = 30; x <= 34; x++) set(x, my + 6, "O"); set(31, my + 4, "TG"); set(32, my + 4, "TG"); set(33, my + 4, "TG"); },
    teeth(){ set(32, my - 1, "O"); for(let x = 27; x <= 37; x++){ set(x, my, "O"); set(x, my + 3, "O"); } for(let x = 28; x <= 36; x++){ set(x, my + 1, "T2"); set(x, my + 2, "T2"); } set(27, my + 1, "O"); set(27, my + 2, "O"); set(37, my + 1, "O"); set(37, my + 2, "O"); for(let x = 29; x <= 35; x += 2){ set(x, my + 1, "O"); set(x, my + 2, "O"); } },
    dot(){ set(32, my - 1, "O"); set(33, my + 1, "O"); set(34, my + 1, "O"); set(32, my + 1, "O"); },
  };
  mouth.three = () => { set(32, my - 1, "O"); [[30,my],[31,my+1],[32,my],[33,my+1],[34,my]].forEach(p => set(...p, "O")); };
  mouth.mlem = () => { mouth.w(); set(32, my + 1, "O"); set(31, my + 2, "O"); set(33, my + 2, "O"); set(32, my + 2, "TG"); set(31, my + 3, "O"); set(32, my + 3, "O"); set(33, my + 3, "O"); };
  (mouth[F.m === "w" && S.mouthN ? S.mouthN : F.m] || mouth.w)();
  // 腮紅
  if(S.blushT === "lines"){ const by = ey + 4; [ex[0] - 3, ex[1] - 1].forEach(bx => { for(let k = 0; k < 3; k++){ set(bx + k * 2, by, "BL"); set(bx + k * 2 + 1, by - 1, "BL"); } }); }
  else if(/happy|smug|love|nervous|cry/.test(face) || S.blushR){ const r = S.blushT === "big" ? 3 : S.blushR ? 2 : 1, by = ey + 4;
    [[ex[0] - 2, by], [ex[1] + 2, by]].forEach(([bx, byy]) => { for(let d = -1 - r; d <= 1 + r; d++) if(fur(get(bx + d, byy)) || get(bx + d, byy) === "L") set(bx + d, byy, "B"); if(r > 1) for(let d = -r; d <= r; d++) if(fur(get(bx + d, byy + 1)) || get(bx + d, byy + 1) === "L") set(bx + d, byy + 1, "B"); }); }
  // 眉毛
  const bry = ey - ery - 2;
  if(F.br === "angry"){ line(ex[0] - er - 1, bry - 1, ex[0] + er, bry + 2, "Q"); line(ex[1] + er + 1, bry - 1, ex[1] - er, bry + 2, "Q"); line(ex[0] - er - 1, bry, ex[0] + er, bry + 3, "Q"); line(ex[1] + er + 1, bry, ex[1] - er, bry + 3, "Q"); }
  if(F.br === "worry"){ line(ex[0] - er, bry + 1, ex[0] + er, bry - 1, "Q"); line(ex[1] + er, bry + 1, ex[1] - er, bry - 1, "Q"); }
  if(F.br === "raise"){ line(ex[1] - er, bry - 1, ex[1] + er, bry - 2, "Q"); line(ex[0] - er, bry + 1, ex[0] + er, bry + 1, "Q"); }
  // 鬍鬚
  if(S.whisk){ [[-1,0],[0,2]].forEach(([a, b]) => { line(hx - 9, ny + 2 + b, hx - 20, ny + a + b - 1, "WH"); line(hx + 9, ny + 2 + b, hx + 20, ny + a + b - 1, "WH"); }); }
  // 額外效果
  if(F.x === "stars"){ [[hx - 12, hy - ry - 2], [hx, hy - ry - 5], [hx + 12, hy - ry - 2]].forEach(([x, y]) => { set(x, y, "SP"); set(x - 1, y, "SP"); set(x + 1, y, "SP"); set(x, y - 1, "SP"); set(x, y + 1, "SP"); set(x - 1, y - 1, "O"); set(x + 1, y + 1, "O"); set(x + 1, y - 1, "O"); set(x - 1, y + 1, "O"); }); }
  if(F.x === "tears"){ [ex[0], ex[1]].forEach((x, i) => { for(let y = ey + 1; y < H - 6; y++){ const k = Math.round((y - ey) * .15) * (i ? 1 : -1); if(get(x + k - 1, y) !== "O") set(x + k - 1, y, "TB"); if(get(x + k, y) !== "O") set(x + k, y, "TB"); if(y % 4 === 0) set(x + k, y, "TL"); } }); }
  if(F.x === "sweat"){ const sx = hx + rx - 2, sy = hy - 6; ell(sx, sy + 1, 2, 3, "O"); ell(sx, sy + 1, 1, 2, "TB"); set(sx, sy - 2, "O"); set(sx, sy, "W"); }
  if(F.x === "vein"){ const vx = hx + 9, vy = hy - ry + 5; [[0,-2],[0,-1],[1,0],[2,0],[-1,0],[-2,0],[0,1],[0,2],[2,-2],[-2,2],[2,2],[-2,-2]].forEach(([a, b]) => set(vx + a, vy + b, "VN")); set(vx, vy, "O"); }
  if(F.x === "lines"){ [[-rx - 3, -8, -rx - 6, -11], [-rx - 3, -3, -rx - 7, -3], [rx + 3, -8, rx + 6, -11], [rx + 3, -3, rx + 7, -3]].forEach(l => line(hx + l[0], hy + l[1], hx + l[2], hy + l[3], "O")); }
  if(F.x === "spark"){ [[hx - rx - 2, hy - 10], [hx + rx + 2, hy - 6]].forEach(([x, y]) => { set(x, y, "SP"); set(x - 1, y, "SP"); set(x + 1, y, "SP"); set(x, y - 1, "SP"); set(x, y + 1, "SP"); set(x, y - 2, "O"); set(x, y + 2, "O"); set(x - 2, y, "O"); set(x + 2, y, "O"); }); }
  if(F.x === "chin"){ // 托腮：右手手肘撐在桌上，前臂直直往上，手掌托著下巴
    const cx = hx + 8, cy = hy + ry - 1, bx = cx + 4, by = H + 2, n = 20;
    const pts = Array.from({ length:n + 1 }, (_, i) => { const t = i / n; return [bx + (cx - bx) * t, by + (cy + 2 - by) * t]; });
    pts.forEach(([x, y]) => ell(x, y, 5.6, 5.6, "O"));
    pts.forEach(([x, y]) => ell(x, y, 4.4, 4.4, "F"));
    pts.forEach(([x, y]) => { set(x + 3, y, "S"); set(x + 4, y, "S"); });
    ell(cx, cy, 6.5, 4.8, "O"); ell(cx, cy, 5.4, 3.7, "F");
    [-2, 1].forEach(d => { set(cx + d, cy - 3, "O"); set(cx + d, cy - 2, "O"); });
    set(cx + 4, cy + 1, "S"); set(cx + 4, cy + 2, "S"); }
  if(acc === "glasses"){ [ex[0], ex[1]].forEach(x => { for(let a = 0; a < 48; a++){ const t = a / 48 * Math.PI * 2; set(x + Math.cos(t) * (er + 2), ey + Math.sin(t) * (er + 1.5), "O"); } }); line(hx - S.eyeDX + er + 2, ey - 1, hx + S.eyeDX - er - 2, ey - 1, "O"); }
  const C = Object.assign({ G:"#f2c14e", G2:"#fff0a8", O:"#3a2530", Q:"#3a2530", K:"#22161c", W:"#ffffff", W2:"#ffffffaa", P:"#f3a0b0", N:"#ee7a92", M:"#b83a55", TG:"#f37b95", T2:"#ffffff", B:"#ff9fb3", TB:"#7ec4f2", TL:"#d6f0ff", HK:"#ff5f86", BL:"#f0708d", LS:"#d9c8b8", FL:"#fffaf2", SW: (sp.col && sp.col.A) || "#7cc7a5", SW2: "#ffffffcc", VN:"#e8394f", SP:"#ffe27a", WH:"#ffffffcc", E2:"#00000033", L2:"#ffffff" }, sp.col);
  let r = "";
  for(let y = 0; y < H; y++){ let x = 0; while(x < W){ const c = g[y][x]; if(!c){ x++; continue; } let e = x; while(e + 1 < W && g[y][e + 1] === c) e++; r += `<rect x="${x}" y="${y}" width="${e - x + 1.02}" height="1.02" fill="${C[c] || "#f0f"}"/>`; x = e + 1; } }
  return `<svg viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">${r}</svg>`;
}
// 放在桌上的兩隻前腳
function bustPaws(sp){
  const pw = ["..OOOOOOOO..",".OFFOFFOFFO.","OFFFOFFOFFFO","OFFFFFFFFFFO","OFFFFFFFFFSO",".OSSSSSSSSO.","..OOOOOOOO.."];
  const C = Object.assign({ O:"#3a2530" }, sp.col);
  const one = px(pw, C);
  return `<span class="pl">${one}</span><span class="pr">${one}</span>`;
}

if(window.__mock) window.__bwArt = () => ({ bust, bustPaws, BUST_BODY_ST, setStyle: k => { BUST_STYLE = k; } });
// ---------- 對手貓 ＋ 規則變化（闖關第 N 關的對手會第 N 種） ----------
// 背景音樂：用「喵喵節奏樂隊」那三首原創歌（站長說要用之前寫的音樂）
const RM = (() => {
const NOTE = { C:0, D:2, E:4, F:5, G:7, A:9, B:11 };
const midi = t => { const m = /^([A-G])([#b]?)(-?\d)$/.exec(t); if(!m) return null; return 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0); };
const CH = {   // 和弦：根音＋組成（半音）
  C:[48,[0,4,7]], Dm:[50,[0,3,7]], Em:[52,[0,3,7]], F:[53,[0,4,7]], G:[55,[0,4,7]], Am:[57,[0,3,7]], Bb:[58,[0,4,7]], Gm:[55,[0,3,7]], E:[52,[0,4,7]], A:[57,[0,4,7]], D:[50,[0,4,7]], Bm:[59,[0,3,7]], G7:[55,[0,4,10]], C7:[48,[0,4,10]],
};

// ---- 歌 ----
// chords：每小節一個或兩個（"F G" 表示前半、後半）
// mel：主旋律（琴）
// drum：段落樣式名稱陣列；bass／gtr：樣式名稱（自動照和弦產生）
const SONGS = [
  { id:"can", name:"罐罐進行曲", sub:"開罐頭的聲音就是幸福的聲音", bpm:116, color:"#f28ba3", lv:[1,3,6],
    chords:"C G Am F C G F_G C F G Em Am F G C C C G Am F C G F_G C".split(" "),
    mel:[
      "E5 . G5 . C6 - G5 .","D5 . G5 . B5 - G5 .","C5 . E5 . A5 - G5 E5","F5 - E5 - D5 - . .",
      "E5 . G5 . C6 - D6 .","B5 - G5 . D5 . G5 .","A5 . G5 . F5 . D5 .","C5 - - - . . . .",
      "A4 C5 F5 . A5 . F5 .","B4 D5 G5 . B5 . G5 .","G5 . E5 . B4 . E5 .","A5 - - . G5 . E5 .",
      "F5 . A5 . C6 . A5 .","G5 . B5 . D6 . B5 .","C6 . G5 . E5 . G5 .","C6 - - - . . . .",
      "E5 . G5 . C6 - G5 .","D5 . G5 . B5 - G5 .","C5 . E5 . A5 - G5 E5","F5 - E5 - D5 - . .",
      "E5 . G5 . C6 - D6 .","B5 - G5 . D5 . G5 .","A5 . B5 . D6 . B5 .","C6 - - - - - . ."],
    drum:"pop pop pop pop pop pop pop fill pop2 pop2 pop2 pop2 pop2 pop2 pop2 fill pop pop pop pop pop pop pop end".split(" "),
    bass:"walk", gtr:"strum" },
  { id:"nap", name:"午後散步曲", sub:"曬太陽、踩落葉、慢慢走回家", bpm:96, color:"#7fd1b0", lv:[1,2,5],
    chords:"F Dm Bb C F Dm Gm_C F Bb C Am Dm Gm C F F F Dm Bb C F Dm Gm_C F".split(" "),
    mel:[
      "A4 - C5 - F5 - E5 .","D5 - F5 - A5 - . .","Bb4 . D5 . F5 - D5 .","C5 - - - E5 . G5 .",
      "A5 - G5 - F5 - C5 .","D5 . F5 . A5 . D6 .","Bb5 - A5 . G5 - E5 .","F5 - - - - - . .",
      "D5 . F5 . Bb5 - A5 .","G5 . E5 . C5 - E5 .","A5 . G5 . E5 . C5 .","D5 - - . F5 . A5 .",
      "Bb5 . A5 . G5 . D5 .","E5 . G5 . C6 - Bb5 .","A5 . F5 . C5 . A4 .","F5 - - - . . . .",
      "A4 - C5 - F5 - E5 .","D5 - F5 - A5 - . .","Bb4 . D5 . F5 - D5 .","C5 - - - E5 . G5 .",
      "A5 - G5 - F5 - C5 .","D5 . F5 . A5 . D6 .","Bb5 - A5 . G5 - E5 .","F5 - - - - - - ."],
    drum:"soft soft soft soft soft soft soft sfill soft2 soft2 soft2 soft2 soft2 soft2 soft2 sfill soft soft soft soft soft soft soft end".split(" "),
    bass:"two", gtr:"arp" },
  { id:"roof", name:"屋頂夜跑", sub:"月亮很圓，今晚要跑到最高的屋頂", bpm:144, color:"#7fb2ef", lv:[3,5,8],
    chords:"Am F C G Am F G E F G Am Am F G E E Am F C G Am F G E Am".split(" "),
    mel:[
      "A5 . E5 A5 . C6 B5 A5","A5 . F5 . C6 . A5 .","G5 . E5 G5 . C6 B5 G5","B5 - D6 - B5 - G5 .",
      "A5 . E5 A5 . C6 B5 A5","C6 . A5 . F5 . A5 .","B5 . D6 . G5 . F5 .","E5 - - - G#5 . B5 .",
      "!F5 A5 C6 A5 F5 A5 C6 A5 F5 A5 C6 A5 E6 - D6 -","!G5 B5 D6 B5 G5 B5 D6 B5 G5 B5 D6 B5 F6 - E6 -","!A5 C6 E6 C6 A5 C6 E6 C6 A5 . B5 . C6 . D6 .","E6 - - - D6 . C6 .",
      "A5 . C6 . F6 . E6 .","D6 . B5 . G5 . B5 .","G#5 . B5 . E6 . D6 .","E6 - - - - - . .",
      "A5 . E5 A5 . C6 B5 A5","A5 . F5 . C6 . A5 .","G5 . E5 G5 . C6 B5 G5","B5 - D6 - B5 - G5 .",
      "A5 . E5 A5 . C6 B5 A5","C6 . A5 . F5 . A5 .","B5 . D6 . E6 . G#5 .","A5 - - - - - . .","A4 - - - . . . ."],
    drum:"rock rock rock rock rock rock rock rfill drive drive drive drive drive drive drive rfill rock rock rock rock rock rock rock rfill end".split(" "),
    bass:"pump", gtr:"stab" },
];

const DRUM = {
  pop:   { k:"k.......k.k.....", s:"....s.......s...", h:"h.h.h.h.h.h.h.h." },
  pop2:  { k:"k.....k.k.......", s:"....s.......s..s", h:"h.h.h.h.h.h.h.h.", o:"..............o." },
  fill:  { k:"k.......k.......", s:"....s...s.s.ssss", h:"h.h.h.h........." },
  soft:  { k:"k.......k..k....", s:"....s.......s...", h:"h...h...h...h..." },
  soft2: { k:"k.......k..k....", s:"....s.......s...", h:"h.h.h.h.h.h.h.h." },
  sfill: { k:"k.......k.......", s:"....s.....s.s.s.", h:"h...h..........." },
  rock:  { k:"k.....k.k.......", s:"....s.......s...", h:"h.h.h.h.h.h.h.h." },
  drive: { k:"k.k...k.k.k...k.", s:"....s.......s...", h:"hhhhhhhhhhhhhhhh" },
  rfill: { k:"k.....k.k.......", s:"....s...ssssssss", h:"h.h.h.h........." },
  end:   { k:"k...............", s:"................", h:"................", c:"c..............." },
};

// 解析一小節的旋律 → [{st 小節內拍數, p 音高, d 拍數}]
function parseBar(str){
  let s = str.trim(), sub = 0.5; if(s[0] === "!"){ sub = 0.25; s = s.slice(1); }
  const tk = s.split(/\s+/), out = []; let last = null;
  tk.forEach((t, i) => { const at = i * sub;
    if(t === "-"){ if(last) last.d += sub; return; }
    if(t === "."){ last = null; return; }
    const p = midi(t); if(p == null){ last = null; return; }
    last = { st: at, p, d: sub }; out.push(last); });
  return out;
}
// 整首歌 → 每個聲部的事件 [{t 拍, p, d, v, x(鼓種類)}]
function build(song){
  const ev = { keys: [], bass: [], gtr: [], drum: [] }, B = 4;
  const intro = 2;   // 前面 2 小節只有鼓（倒數）
  for(let i = 0; i < intro; i++){ const t0 = i * B; [0,1,2,3].forEach(b => ev.drum.push({ t: t0 + b, x: b === 0 && i === 0 ? "c" : "h", v: b ? .5 : .8, cnt: i === 1 })); }
  song.chords.forEach((cs, bi) => {
    const t0 = (bi + intro) * B, parts = cs.split("_");
    const chordAt = beat => CH[parts[parts.length > 1 && beat >= 2 ? 1 : 0]] || CH.C;
    // 主旋律
    const mel = song.mel[bi]; if(mel) parseBar(mel).forEach(n => ev.keys.push({ t: t0 + n.st, p: n.p, d: n.d, v: .9 }));
    // 鼓
    const dp = DRUM[song.drum[bi]] || DRUM.pop;
    Object.keys(dp).forEach(x => [...dp[x]].forEach((c, i) => { if(c !== ".") ev.drum.push({ t: t0 + i * .25, x, v: x === "h" ? (i % 4 ? .45 : .7) : 1 }); }));
    // 貝斯
    for(let b = 0; b < 4; b++){ const [r] = chordAt(b), root = r - 12;
      if(song.bass === "walk"){ ev.bass.push({ t: t0 + b, p: root + (b === 3 ? 7 : 0), d: .9, v: 1 }); if(b % 2) ev.bass.push({ t: t0 + b + .5, p: root + 12, d: .4, v: .7 }); }
      else if(song.bass === "two"){ if(b % 2 === 0) ev.bass.push({ t: t0 + b, p: root, d: 1.6, v: 1 }); else ev.bass.push({ t: t0 + b + .5, p: root + 7, d: .45, v: .7 }); }
      else { ev.bass.push({ t: t0 + b, p: root, d: .45, v: 1 }); ev.bass.push({ t: t0 + b + .5, p: root, d: .45, v: .8 }); } }
    // 吉他（和弦）
    for(let b = 0; b < 4; b++){ const [r, iv] = chordAt(b), notes = iv.map(x => r + 12 + x);
      if(song.gtr === "strum"){ if(b % 2 === 0) ev.gtr.push({ t: t0 + b, ch: notes, p: notes[0], d: 1.5, v: .9 }); else ev.gtr.push({ t: t0 + b + .5, ch: notes, p: notes[0], d: .45, v: .7 }); }
      else if(song.gtr === "arp"){ [0, .5].forEach((o, j) => ev.gtr.push({ t: t0 + b + o, ch: [notes[(b * 2 + j) % 3] + (j ? 12 : 0)], p: notes[(b * 2 + j) % 3] + (j ? 12 : 0), d: .45, v: .7 })); }
      else { ev.gtr.push({ t: t0 + b + .5, ch: notes, p: notes[0], d: .3, v: .85 }); } }
  });
  const len = (song.chords.length + intro) * B;
  return { ev, len, intro: intro * B };
}

function makeSynth(ac, out){
  const noiseBuf = (() => { const b = ac.createBuffer(1, ac.sampleRate * .5, ac.sampleRate), d = b.getChannelData(0); for(let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
  const hz = p => 440 * Math.pow(2, (p - 69) / 12);
  const env = (g, t, a, peak, dec, end) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, end || t + a + dec); };
  const noise = (t, dur, type, f, q, vol) => { const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; fl.type = type; fl.frequency.value = f; if(q) fl.Q.value = q;
    env(g, t, .002, vol, dur); s.connect(fl); fl.connect(g); g.connect(out); s.start(t); s.stop(t + dur + .05); return g; };
  const voices = new Set();
  const S = {
    drum(x, t, v){ v = v == null ? 1 : v;
      if(x === "k"){ const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + .18); env(g, t, .003, .7 * v, .28); o.connect(g); g.connect(out); o.start(t); o.stop(t + .35); }
      else if(x === "s"){ noise(t, .16, "bandpass", 1900, .7, .45 * v); const o = ac.createOscillator(), g = ac.createGain(); o.type = "triangle"; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(150, t + .08); env(g, t, .002, .35 * v, .09); o.connect(g); g.connect(out); o.start(t); o.stop(t + .15); }
      else if(x === "h") noise(t, .045, "highpass", 7500, 0, .22 * v);
      else if(x === "o") noise(t, .28, "highpass", 6500, 0, .2 * v);
      else if(x === "c" || x === "c2") noise(t, .9, "highpass", 4500, 0, .26 * v);
    },
    keys(p, t, d, v, hold){ v = v == null ? 1 : v; const end = t + Math.max(.18, d), g = ac.createGain(), f = hz(p);
      const a = ac.createOscillator(), b = ac.createOscillator(), bg = ac.createGain(); a.type = "triangle"; b.type = "sine"; a.frequency.value = f; b.frequency.value = f * 2; bg.gain.value = .25;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.32 * v, t + .006); g.gain.exponentialRampToValueAtTime(.12 * v, t + .25); g.gain.setTargetAtTime(.0001, end, .09);
      a.connect(g); b.connect(bg); bg.connect(g); g.connect(out); a.start(t); b.start(t); a.stop(end + .6); b.stop(end + .6);
      const vo = { g, stop(at){ try{ g.gain.cancelScheduledValues(at); g.gain.setTargetAtTime(.0001, at, .05); a.stop(at + .3); b.stop(at + .3); }catch(e){} } };
      if(hold){ voices.add(vo); } return vo; },
    bass(p, t, d, v){ v = v == null ? 1 : v; const end = t + Math.max(.12, d * .95), o = ac.createOscillator(), s = ac.createOscillator(), fl = ac.createBiquadFilter(), g = ac.createGain();
      o.type = "sawtooth"; s.type = "sine"; o.frequency.value = hz(p); s.frequency.value = hz(p); fl.type = "lowpass"; fl.frequency.setValueAtTime(900, t); fl.frequency.exponentialRampToValueAtTime(320, t + .2);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.055 * v, t + .01); g.gain.setTargetAtTime(.0001, end, .05);
      o.connect(fl); s.connect(fl); fl.connect(g); g.connect(out); o.start(t); s.start(t); o.stop(end + .4); s.stop(end + .4);
      return { stop(at){ try{ g.gain.cancelScheduledValues(at); g.gain.setTargetAtTime(.0001, at, .04); }catch(e){} } }; },
    gtr(ch, t, d, v){ v = v == null ? 1 : v; const vs = [];
      ch.forEach((p, i) => { const tt = t + i * .012, end = tt + Math.max(.15, d), o = ac.createOscillator(), fl = ac.createBiquadFilter(), g = ac.createGain();
        o.type = "sawtooth"; o.frequency.value = hz(p); fl.type = "lowpass"; fl.frequency.setValueAtTime(2600, tt); fl.frequency.exponentialRampToValueAtTime(700, tt + .3);
        g.gain.setValueAtTime(.0001, tt); g.gain.exponentialRampToValueAtTime(.17 * v, tt + .005); g.gain.exponentialRampToValueAtTime(.07 * v, tt + .2); g.gain.setTargetAtTime(.0001, end, .06);
        o.connect(fl); fl.connect(g); g.connect(out); o.start(tt); o.stop(end + .5); vs.push(g); });
      return { stop(at){ vs.forEach(g => { try{ g.gain.cancelScheduledValues(at); g.gain.setTargetAtTime(.0001, at, .04); }catch(e){} }); } }; },
    play(part, e, t, hold){ if(part === "drum") return S.drum(e.x, t, e.v);
      if(part === "keys") return S.keys(e.p, t, e.d * hold, e.v, hold);
      if(part === "bass") return S.bass(e.p, t, e.d * hold, e.v);
      if(part === "gtr") return S.gtr(e.ch || [e.p], t, e.d * hold, e.v); },
  };
  return S;
}

return { SONGS, build, makeSynth };
})();
const CHAP = [
  { n:"巷口的鄰居", c:"#f6c27a", d:"#c98a3e" },
  { n:"城裡的高手", c:"#9cc6f2", d:"#4f7fb8" },
  { n:"港邊與花園", c:"#97dcbd", d:"#3f9a72" },
  { n:"夜王的宮殿", c:"#c3a6f0", d:"#6b4fa8" },
];
const TW = [
  { id:"rev",  n:"貓咪睡迷糊", s:"效果反過來", d:"這一輪玩偶和小魚乾的效果反過來：自己掀到「玩偶」才是安全、可以再一次；掀到小魚乾反而少一個貓爪！", c:"#9b8be8" },
  { id:"fast", n:"貓咪玩瘋了", s:"限時 6 秒",  d:"這一輪輪到你時只有 6 秒，時間到就會自動「自己掀」一個碗！", c:"#f28b5a" },
  { id:"daze", n:"貓咪發呆",   s:"數錯了",     d:"對手發呆把數量報錯了：公布的玩偶數量可能多 1 或少 1，自己小心判斷。", c:"#6fb7e8" },
  { id:"yarn", n:"毛線球纏住", s:"看不到數量", d:"毛線球把公告板纏住了，這一輪不知道有幾個玩偶！只看得到總共幾個碗。", c:"#f28ba3" },
  { id:"hic",  n:"貓咪打嗝",   s:"第一隻不算", d:"嗝～這一輪不管是誰，第一次掀到玩偶都不會少貓爪。", c:"#f2b45a" },
  { id:"mess", n:"貓咪搗亂",   s:"偷改一個碗", d:"這一輪掀了兩個碗之後，對手會偷偷亂抓一個碗（閃亮亮），那個碗底下的東西可能被換掉了。", c:"#6cc49d" },
  { id:"fast", n:"奶茶貓搶時間", s:"限時 6 秒", d:"這一輪輪到你時只有 6 秒，時間到就會自動「自己掀」一個碗！", c:"#d9a066" },
  { id:"hic",  n:"咖啡貓打嗝連連", s:"第一隻不算", d:"嗝嗝～這一輪不管是誰，第一次掀到玩偶都不會少貓爪。", c:"#8a5a44" },
  { id:"rev",  n:"布丁貓做夢", s:"效果反過來", d:"這一輪玩偶和小魚乾的效果反過來：自己掀到「玩偶」才是安全、可以再一次；掀到小魚乾反而少一個貓爪！", c:"#f5c86b" },
  { id:"daze", n:"雪糕王發呆", s:"數錯了", d:"王者發呆把數量報錯了：公布的玩偶數量可能多 1 或少 1，自己小心判斷。", c:"#9fd8f0" },
  { id:"mess", n:"海盜船長偷偷換碗", s:"偷改一個碗", d:"這一輪掀了兩個碗之後，對手會偷偷亂抓一個碗（閃亮亮），那個碗底下的東西可能被換掉了。", c:"#4f8fbf" },
  { id:"yarn", n:"紳士的毛線球", s:"看不到數量", d:"毛線球把公告板纏住了，這一輪不知道有幾個玩偶！只看得到總共幾個碗。", c:"#8f7ac8" },
  { id:"fast", n:"花花玩瘋了", s:"限時 6 秒", d:"這一輪輪到你時只有 6 秒，時間到就會自動「自己掀」一個碗！", c:"#f0a35e" },
  { id:"hic", n:"虎斑大哥打嗝", s:"第一隻不算", d:"嗝～這一輪不管是誰，第一次掀到玩偶都不會少貓爪。", c:"#e0b84a" },
  { id:"rev", n:"耳機喵睡迷糊", s:"效果反過來", d:"這一輪玩偶和小魚乾的效果反過來：自己掀到「玩偶」才是安全、可以再一次；掀到小魚乾反而少一個貓爪！", c:"#9b8be8" },
  { id:"daze", n:"鈴鐺發呆", s:"數錯了", d:"對手發呆把數量報錯了：公布的玩偶數量可能多 1 或少 1，自己小心判斷。", c:"#6fb7e8" },
  { id:"mess", n:"紳士帽子歪了", s:"偷改一個碗", d:"這一輪掀了兩個碗之後，對手會偷偷亂抓一個碗（閃亮亮），那個碗底下的東西可能被換掉了。", c:"#6cc49d" },
  { id:"fast", n:"阿球投球玩瘋了", s:"限時 6 秒", d:"這一輪輪到你時只有 6 秒，時間到就會自動「自己掀」一個碗！", c:"#f28b5a" },
  { id:"yarn", n:"花冠的毛線球", s:"看不到數量", d:"毛線球把公告板纏住了，這一輪不知道有幾個玩偶！只看得到總共幾個碗。", c:"#f28ba3" },
  { id:"mess", n:"夜王偷偷換碗", s:"偷改一個碗", d:"這一輪掀了兩個碗之後，對手會偷偷亂抓一個碗（閃亮亮），那個碗底下的東西可能被換掉了。", c:"#3d3350" },
];
const OPP = [
  { cat:"gray", art:{ pat:"tabby", acc:"beanie", col:{ F:"#b3b4c2", S:"#9293a4", D:"#73748a", L:"#eceaf2", E:"#d9c44a", A:"#5f8fd0", A2:"#eef2fa" } }, honest:.85,   n:"灰灰",     t:"慢吞吞的鄰居", lives:3, smart:.35, card:.4, lines:{ think:["嗯……","讓我想想喵","這個好像不錯"], self:["我自己來～"], push:["這個給你！"], ok:["呼，好吃"], ouch:["喵嗚！"], win:["嘿嘿，我贏了"], lose:["你好厲害喵"] } },
  { cat:"white", art:{ acc:"bow", col:{ F:"#fbf7f2", S:"#e0d8d0", L:"#ffffff", E:"#6fb7e8", A:"#f28ba3", A2:"#ffd1dc" } }, honest:.75,  n:"白白",     t:"愛乾淨的小姐", lives:3, smart:.5,  card:.5, lines:{ think:["哼，選哪個呢","別催我"], self:["本小姐自己來"], push:["請～你～掀"], ok:["優雅地吃掉"], ouch:["我的毛！"], win:["早就知道了"], lose:["……下次再來"] } },
  { cat:"calico", art:{ pat:"calico", acc:"scarf", col:{ F:"#fbf3ea", S:"#e6d9ca", D:"#3a3036", D2:"#e9944a", L:"#ffffff", E:"#5fbf8f", A:"#e0566b", A2:"#ffffff" } }, honest:.65, n:"三花姐",   t:"市場老闆娘",   lives:3, smart:.6,  card:.6, lines:{ think:["算一算機率…","老闆娘看人很準"], self:["這碗姐姐包了"], push:["這碗送你啦"], ok:["新鮮的！"], ouch:["哎唷喂"], win:["回去多練練"], lose:["算你行！"] } },
  { cat:"black", art:{ notch:1, chest:1, col:{ F:"#3a3541", S:"#2b2731", L:"#f4f0ea", E:"#f5d36b", Q:"#d8cfe3" } }, honest:.3,  n:"小黑",     t:"愛唬人的",     lives:4, smart:.7,  card:.7, bluff:1, lines:{ think:["我知道玩偶在哪喔","你猜我在想什麼"], self:["嘿嘿嘿"], push:["這個絕對安全，真的"], ok:["我就說吧"], ouch:["……不算不算"], win:["被我唬到了吧"], lose:["你看穿我了？"] } },
  { cat:"orange", art:{ pat:"tabby", acc:"bandana", big:1, col:{ F:"#f2a24f", S:"#d9823a", D:"#c4662a", L:"#fff0dc", E:"#78b04f", A:"#3e7bd6", A2:"#ffffff" } }, honest:.55, n:"橘老大",   t:"巷口的老大",   lives:4, smart:.8,  card:.8, lines:{ think:["老大在思考","安靜"], self:["老大親自掀"], push:["小弟，你來"], ok:["不錯不錯"], ouch:["可惡！"], win:["巷口還是我的"], lose:["老大的位子給你坐"] } },
  { cat:"star", art:{ pat:"point", acc:"glasses", col:{ F:"#f4e8d6", S:"#dccbb2", D:"#6b4a3a", D2:"#c9a68a", L:"#a98266", E:"#5aa0e6" } }, honest:.5,   n:"博士貓",   t:"什麼都算得到", lives:4, smart:.95, card:.9, lines:{ think:["根據計算……","機率是……"], self:["數據說安全"], push:["數據說換你"], ok:["果然如此"], ouch:["計算錯誤？！"], win:["一切都在計算中"], lose:["不可能……你是天才"] } },
  { cat:"milk", art:{ pat:"tabby", acc:"bow", col:{ F:"#f0d2a8", S:"#d9b07c", D:"#a57a4e", L:"#fff6e8", E:"#7fb36b", A:"#f28ba3", A2:"#ffd1dc" } }, honest:.45, n:"奶茶貓", t:"甜點店的貓", lives:4, smart:.75, card:.75, lines:{ think:["甜的還是鹹的呢","慢慢選喵"], self:["我的甜點我自己拿"], push:["這個請你吃"], ok:["好甜～"], ouch:["我的奶茶！"], win:["甜甜的勝利"], lose:["下次請你喝奶茶"] } },
  { cat:"coffee", art:{ pat:"tabby", acc:"scarf", col:{ F:"#8a6450", S:"#6b4a3a", D:"#4a3228", L:"#e9dccb", E:"#e0b84a", A:"#3f5f7a", A2:"#7fa0bb" } }, honest:.4, n:"咖啡貓", t:"圖書館常客", lives:4, smart:.85, card:.8, lines:{ think:["讓我翻一下筆記","安靜喵"], self:["這本我看過了"], push:["請你翻一翻"], ok:["提神！"], ouch:["書掉了！"], win:["安靜地贏了"], lose:["借我再想想"] } },
  { cat:"pudding", art:{ pat:"point", acc:"beanie", col:{ F:"#fff1c4", S:"#f0d48e", D:"#c98a3e", D2:"#f5c86b", L:"#fffaf0", E:"#e07a4a", A:"#e0566b", A2:"#ffd1dc" } }, honest:.35, n:"布丁貓", t:"愛撒嬌的", lives:4, smart:.8, card:.85, lines:{ think:["人家想想嘛～","你幫我選好不好"], self:["人家自己來啦"], push:["拜託你掀嘛"], ok:["Q彈！"], ouch:["嗚嗚好痛"], win:["你讓讓我嘛"], lose:["人家不要輸啦"] } },
  { cat:"icecream", art:{ big:1, pat:"tabby", acc:"bandana", col:{ F:"#fbf7f2", S:"#dfe8f2", D:"#9bb6d0", D2:"#b9cde3", L:"#ffffff", E:"#3e6fb8", A:"#5fbf8f", A2:"#ffffff" } }, honest:.25, n:"雪糕王", t:"最後的大王", lives:5, smart:1, card:1, bluff:1, lines:{ think:["王者不慌","本王自有安排"], self:["本王親自來"], push:["跪下，掀吧"], ok:["本王的賞賜"], ouch:["放肆！"], win:["天下還是本王的"], lose:["……本王記住你了"] } },
  { cat:"sailor", art:{ pat:"patch", acc:"bandana",  col:{ F:"#e8c9a4", S:"#c9a27c", D:"#7a5a3e", D2:"#5a4130", L:"#fff6e8", E:"#4f8fbf", A:"#3e7bd6", A2:"#ffffff" } }, honest:0.5, n:"小水手", t:"海邊的老水手", lives:4, smart:0.55, card:0.55, lines:{ think:["風向不錯喵","等一下下"], self:["我來掀"], push:["拿去吧，水手"], ok:["海風的味道"], ouch:["哎呀船搖了"], win:["一路順風"], lose:["下次乘風再來"] } },
  { cat:"tux", art:{ pat:"tux", acc:"bow",  col:{ F:"#3a3640", S:"#2b2731", L:"#ffffff", E:"#f5d36b", A:"#7b5cc4", A2:"#c9b6f0" } }, honest:0.6, n:"燕尾紳士", t:"很有禮貌的紳士", lives:4, smart:0.7, card:0.7, lines:{ think:["請容我想想","不急不急"], self:["由我來吧"], push:["請您掀"], ok:["多謝款待"], ouch:["我的燕尾服！"], win:["承蒙指教"], lose:["佩服佩服"] } },
  { cat:"flowerc", art:{ pat:"spot", acc:"flower",  col:{ F:"#fbf1dd", S:"#e6d3b1", D:"#b07a48", D2:"#8c5a34", L:"#fff8ec", E:"#4a9b6e", A:"#f28ba3", A2:"#ffe066" } }, honest:0.7, n:"花花", t:"花園裡的野貓", lives:3, smart:0.45, card:0.45, lines:{ think:["聞聞看花香","這朵好香"], self:["我摘到了"], push:["送你一朵"], ok:["好香喔"], ouch:["我的花！"], win:["花開富貴"], lose:["花謝了…"] } },
  { cat:"tigerb", art:{ pat:"tiger", acc:"scarf",  col:{ F:"#e89a4c", S:"#c4742f", D:"#6b3a1e", D2:"#8c5024", L:"#fff0dc", E:"#e0b84a", A:"#3c5a8a", A2:"#8fb3e0" } }, honest:0.4, n:"虎斑大哥", t:"脾氣有點大", lives:4, smart:0.85, card:0.85, lines:{ think:["哼，想清楚","看我的眼色"], self:["我親自來"], push:["你，掀"], ok:["哈！就是這樣"], ouch:["可惡！"], win:["還是我厲害"], lose:["這次算你狠"] } },
  { cat:"headph", art:{ pat:"tabby", acc:"headphones",  col:{ F:"#9fb4c9", S:"#7a8fa6", D:"#4e6078", D2:"#3d4d62", L:"#eef4fa", E:"#f28ba3", A:"#2b2731", A2:"#5f5a6b" } }, honest:0.55, n:"耳機喵", t:"一直在聽歌", lives:3, smart:0.5, card:0.5, lines:{ think:["（跟著節拍）","嗯？你說什麼"], self:["我來～"], push:["拿去，拍子對嗎"], ok:["好聽！"], ouch:["耳機掉了！"], win:["節奏很對喔"], lose:["這首歌好長…"] } },
  { cat:"bellc", art:{ pat:"calico", acc:"bell",  col:{ F:"#fbf3ea", S:"#e6d9ca", D:"#3a3036", D2:"#e9944a", L:"#ffffff", E:"#5fbf8f", A:"#e0566b", A2:"#ffffff" } }, honest:0.8, n:"鈴鐺", t:"走到哪響到哪", lives:4, smart:0.4, card:0.4, lines:{ think:["叮叮…","讓我看看"], self:["叮！我來"], push:["叮，給你"], ok:["叮叮叮"], ouch:["叮噹！"], win:["叮～贏了"], lose:["叮嚀再來"] } },
  { cat:"topcat", art:{ pat:"point", acc:"tophat",  col:{ F:"#f4e8d6", S:"#dccbb2", D:"#6b4a3a", D2:"#c9a68a", L:"#f7ecd9", E:"#5aa0e6", A:"#2b2731", A2:"#e0566b" } }, honest:0.5, n:"紳士帽", t:"收藏很多帽子", lives:4, smart:0.85, card:0.8, lines:{ think:["帽子要配哪頂呢","慢慢來"], self:["我來脫帽子"], push:["請你掀，紳士"], ok:["真好"], ouch:["我的帽子歪了"], win:["帽子沒掉就是我贏"], lose:["下次戴高一點"] } },
  { cat:"ball", art:{ pat:"tabby", acc:"cap",  col:{ F:"#f4a460", S:"#d88545", D:"#a0522d", D2:"#8b4513", L:"#fff3e0", E:"#6ab04c", A:"#1f6f8b", A2:"#f5f5f5" } }, honest:0.4, n:"阿球", t:"運動健將", lives:4, smart:0.4, card:0.45, lines:{ think:["來一球！","專心專心"], self:["我來投一球"], push:["接住！你掀"], ok:["全壘打！"], ouch:["哎唷腰"], win:["三振出局"], lose:["下場比賽再贏"] } },
  { cat:"pcprin", art:{ pat:"point", acc:"flower",  col:{ F:"#fff4fb", S:"#f0d6e6", D:"#8a6a9a", D2:"#d9b8e6", L:"#ffffff", E:"#7a4fd1", A:"#f28bc2", A2:"#ffd1ec" } }, honest:0.6, n:"花冠公主", t:"宮廷裡的小公主", lives:4, smart:0.9, card:0.9, lines:{ think:["公主要慢慢想","你好呀"], self:["我自己來喔"], push:["請你幫我掀"], ok:["好優雅"], ouch:["我的花冠！"], win:["本公主贏了"], lose:["我會記住的"] } },
  { cat:"nightk", art:{ pat:"tiger", acc:"crown", big:1,  col:{ F:"#3a3541", S:"#2b2731", D:"#1f1a24", D2:"#4f4660", L:"#d8cfe3", E:"#f5d36b", A:"#f2c14e", A2:"#fff0a8" } }, honest:0.2, n:"夜王", t:"最後的挑戰", lives:5, smart:1, card:1, lines:{ think:["本王在想","安靜"], self:["本王親自來"], push:["跪下，掀吧"], ok:["本王的賞賜"], ouch:["放肆！"], win:["夜空還是本王的"], lose:["……本王記住你了"] } },
];
const CARDS = {
  peek:   { n:"貓爪探查", d:"偷看一個碗", ic:"peek", pick:true },
  skip:   { n:"跳過一次", d:"拿走一個碗，誰都不算", ic:"skip", pick:true },
  move:   { n:"玩偶移位", d:"選一個碗，是玩偶就換走", ic:"move", pick:true },
  shield: { n:"打嗝免疫", d:"下次掀到玩偶不少貓爪", ic:"shield" },
};
const CARD_IDS = Object.keys(CARDS);
if(window.__mock) window.__bwOpp = OPP;
// 遊戲大廳卡片圖（gameart.js 用）
window.BowlArt = () => { const L = (h, c) => `<span class="gaL" style="${c}">${h}</span>`;
  return L(bust(OPP[1].art, "smug"), "right:-4%;top:-6%;width:56%") + L(px(BOWL, BOWL_PAL[0]), "left:2%;bottom:4%;width:34%") + L(px(BOWL, BOWL_PAL[1]), "left:34%;bottom:10%;width:30%;transform:rotate(-12deg)") + L(px(DOG, DOG_PAL), "left:39%;bottom:30%;width:18%") + L(px(FISH, FISH_PAL), "left:4%;top:10%;width:28%;transform:rotate(-14deg)"); };
const MAX_CARD = 2;
const rnd = n => (Math.random() * n) | 0;
const pickOne = a => a[rnd(a.length)];

let styled = false;
function injectStyle(){
  if(styled || document.getElementById("bwStyle")){ styled = true; return; } styled = true;
  const s = document.createElement("style"); s.id = "bwStyle"; s.textContent = CSS; document.head.appendChild(s);
}

App.registerGame({
  id: "bowl",
  solo: true,
  added: "2026-12-14",
  name: "咪的小碗",
  desc: "跟對面的貓輪流掀碗，玩偶要推給對方！",
  icon: () => px(BOWL, BOWL_PAL[0]),
  mount(el, ctx){
    injectStyle();
    const { SFX } = ctx;
    const esc = ctx.esc || (s => String(s).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c])));
    const myCat = (ctx.me && ctx.me.cat) || "orange";
    const spr = (c, f) => ctx.sprite ? ctx.sprite(c, f) : Pix.sprite(c, f);
    const pic = k => px(IC[k], ICP);
    const paw = () => Pix.icon ? Pix.icon("paw") : "";
    el.classList.add("bwRoot");
    let alive = true; const timers = new Set();
    const wait = ms => new Promise(r => { const t = setTimeout(() => { timers.delete(t); r(); }, ms); timers.add(t); });
    // 讀進來先整理：手機裡的紀錄可能被改過，只留合法的值（數字、已知的技能卡），不會把奇怪的字放進畫面
    const cleanLS = o => { o = (o && typeof o === "object" && !Array.isArray(o)) ? o : {}; const r = {}, int = (v, lo, hi) => { v = Math.floor(+v); return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : lo; };
      if(o.lv != null) r.lv = int(o.lv, 1, OPP.length);
      if(o.best != null) r.best = int(o.best, 0, 9999);
      if(o.cl && typeof o.cl === "object"){ r.cl = {}; Object.keys(o.cl).forEach(k => { const n = +k; if(Number.isInteger(n) && n >= 1 && n <= OPP.length && o.cl[k]) r.cl[n] = 1; }); }
      r.bonus = CARD_IDS.includes(o.bonus) ? o.bonus : null;
      if(o.tw && typeof o.tw === "object"){ r.tw = {}; TW.forEach(w => { if(o.tw[w.id]) r.tw[w.id] = 1; }); }
      if(o.mus === 0 || o.mus === 1) r.mus = o.mus;
      ["seenHelp"].forEach(k => { if(o[k]) r[k] = 1; });
      return r; };
    const LS = { get(){ try{ return cleanLS(JSON.parse(localStorage.getItem("mw_bowl2") || "{}")); }catch(e){ return {}; } },
                 set(o){ try{ localStorage.setItem("mw_bowl2", JSON.stringify(Object.assign(LS.get(), o))); }catch(e){} } };
    // ---------- 聲音 ----------
    let ac = null, master = null;
    const AC = () => { if(ac && ac.state !== "closed"){ if(ac.state !== "running") ac.resume().catch(()=>{}); return ac; }
      ac = (SFX.audioCtx && SFX.audioCtx()) || window.__bwAC || (window.__bwAC = new (window.AudioContext || window.webkitAudioContext)());
      master = ac.createDynamicsCompressor(); master.connect(ac.destination); if(ac.state !== "running") ac.resume().catch(()=>{}); return ac; };
    const tone = (f, d, o = {}) => { try{ const a = AC(), t = a.currentTime + (o.delay || 0), g = a.createGain(), os = a.createOscillator();
        os.type = o.type || "square"; os.frequency.setValueAtTime(f, t); if(o.to) os.frequency.exponentialRampToValueAtTime(o.to, t + d);
        let n = os; if(o.lp){ const fl = a.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.value = o.lp; os.connect(fl); n = fl; }
        const v = (o.vol || .2) * (o.mus ? 1 : .8); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d + .04);
        n.connect(g); g.connect(o.bus || master); os.start(t); os.stop(t + d + .06); }catch(e){} };
    const T = (f, d, o) => SFX.tone ? SFX.tone(f, d, o) : tone(f, d, o);
    // 背景音樂：主選單＝午後散步曲、對局＝罐罐進行曲、有人只剩一個貓爪＝屋頂夜跑（切換時接在下一小節）
    const MUS = (() => {
      const songs = {}; RM.SONGS.forEach(sg => { const b = RM.build(sg), list = [];
        Object.keys(b.ev).forEach(pt => b.ev[pt].forEach(e => { if(e.t >= b.intro) list.push({ pt, e, t: e.t - b.intro }); }));
        list.sort((x, y) => x.t - y.t); songs[sg.id] = { list, len: b.len - b.intro, bpm: sg.bpm }; });
      let on = false, cur = "nap", want = "nap", timer = 0, bus = null, syn = null, t0 = 0, idx = 0, loopN = 0;
      const tick = () => { const a = AC(), sg = songs[cur], spb = 60 / sg.bpm, ahead = a.currentTime + .3;
        while(true){ if(idx >= sg.list.length){ idx = 0; loopN++; }
          const it = sg.list[idx], at = t0 + (loopN * sg.len + it.t) * spb;
          if(at > ahead) break; idx++;
          if(at >= a.currentTime - .02) syn.play(it.pt, it.e, at, 1); }
        // 換歌：在目前這首的下一小節開始新歌
        if(want !== cur){ const pos = (a.currentTime - t0) / spb, bar = Math.ceil(pos / 4 + .01) * 4, at = t0 + bar * spb;
          if(at - a.currentTime < .35){ cur = want; t0 = at; idx = 0; loopN = 0; } } };
      return {
        start(){ if(on) return; const a = AC(); bus = a.createGain(); bus.gain.value = .32; bus.connect(master); syn = RM.makeSynth(a, bus);
          on = true; cur = want; t0 = a.currentTime + .08; idx = 0; loopN = 0; tick(); timer = setInterval(tick, 90); },
        stop(){ on = false; clearInterval(timer); if(bus){ const b = bus; try{ b.gain.setTargetAtTime(0, ac.currentTime, .06); }catch(e){} setTimeout(() => { try{ b.disconnect(); }catch(e){} }, 500); bus = null; } },
        song(id){ if(!songs[id] || id === want) return; want = id; if(!on) cur = id; },
        fast(v){ if(G) MUS.song(v ? "roof" : "can"); },
      }; })();
    const musWant = () => LS.get().mus !== 0;
    const musSync = () => { if(musWant() && alive && !document.hidden) MUS.start(); else MUS.stop(); };
    const onVis = () => musSync(); document.addEventListener("visibilitychange", onVis);
    const SPK = ["....O...","...OO.O.","OOOWO..O","OWWWO.O.","OWWWO.O.","OOOWO..O","...OO.O.","....O..."];
    const SPKX = ["....O...","...OO...","OOOWO.O.","OWWWO..O","OWWWO.O.","OOOWO..O","...OO...","....O..."];
    const musBtn = () => `<button class="bwMus${musWant() ? "" : " off"}" data-mus aria-label="音樂">${px(musWant() ? SPK : SPKX, { O:"#5a3b2e", W:"#fff" })}<span>${musWant() ? "音樂開" : "音樂關"}</span></button>`;
    const musBind = () => el.querySelectorAll("[data-mus]").forEach(b => b.onclick = () => { LS.set({ mus: musWant() ? 0 : 1 }); musSync(); b.outerHTML = musBtn(); musBind(); tap(); });
    const snd = {
      lift(){ T(420, .07, { to:640, vol:.22, type:"triangle" }); },
      down(){ T(300, .06, { to:200, vol:.2, type:"triangle" }); },
      slide(){ T(260, .18, { to:520, vol:.12, type:"sine" }); },
      swish(){ T(700 + Math.random() * 200, .05, { to:380, vol:.08, type:"sine" }); },
      chew(){ [0,.09,.18].forEach((d,i) => T(180 + i*30, .05, { vol:.28, delay:d, lp:900 })); T(988, .08, { vol:.18, delay:.28 }); T(1319, .12, { vol:.16, delay:.34 }); },
      dog(){ T(520, .09, { to:760, vol:.3, type:"square" }); T(300, .22, { to:160, vol:.26, delay:.1, type:"sawtooth", lp:1200 }); },
      boing(){ T(260, .25, { to:520, vol:.2, type:"sine" }); },
      card(){ [784, 988, 1175].forEach((f,i) => T(f, .09, { vol:.2, delay:i*.06, type:"triangle" })); },
      tick(){ T(1100, .03, { vol:.12 }); },
      think(){ T(660, .05, { vol:.08, type:"sine" }); },
      win(){ SFX.match ? SFX.match() : [523,659,784,1047].forEach((f,i) => T(f, .13, { vol:.3, delay:i*.09 })); },
      lose(){ [523, 440, 349, 262].forEach((f,i) => T(f, .16, { vol:.24, delay:i*.14, type:"triangle" })); },
    };
    const tap = () => SFX.tap && SFX.tap();

    let G = null, busy = false, sel = null, cardMode = null;

    // ---------- 主選單 ----------
    function menu(){
      G = null; clearT();
      const st = LS.get(), unlocked = Math.max(1, st.lv || 1), cl = st.cl || {};
      el.innerHTML = `<div class="bwMenu">
        <div class="bwTitle"><div class="bwTArt">
          <span class="bwTO">${bust(OPP[3].art, "smug")}</span>
          <span class="bwTB b0">${px(BOWL, BOWL_PAL[0])}</span><span class="bwTB b1">${px(BOWL, BOWL_PAL[1])}</span><span class="bwTB b2">${px(BOWL, BOWL_PAL[2])}</span>
          <span class="bwTF">${px(FISH, FISH_PAL)}</span><span class="bwTD">${px(DOG, DOG_PAL)}</span></div>
          <h2>咪的小碗</h2><p>跟對面的貓輪流掀碗，玩偶要推給對方！</p></div>
        <div class="bwBoard"><div class="bwBdH"><b>挑戰者佈告欄</b><span>已打敗 ${Object.keys(cl).length} / ${OPP.length}</span></div>
          ${CHAP.map((c, ci) => { const from = ci * 5, list = OPP.slice(from, from + 5); if(!list.length) return ""; const chLock = from + 1 > unlocked;
            return `<div class="bwBdSign" style="--cc:${c.c};--cd:${c.d}"><i></i><b>第${"一二三四五六"[ci]}章・${chLock ? "？？？" : esc(c.n)}</b><i></i></div>
              <div class="bwLv">${list.map((o, k) => { const n = from + k + 1, lock = n > unlocked, ok = cl[n], cur = !lock && !ok, boss = k === 4, rot = [-3, 2, -1.5, 2.5, -2, 1.5, -2.5, 1][(n * 3) % 8];
                return `<button data-lv="${n}" class="bwPst${lock ? " lock" : ""}${ok ? " ok" : ""}${cur ? " cur" : ""}${boss ? " boss" : ""}" style="--r:${rot}deg" ${lock ? "disabled" : ""}>
                  <span class="pin"></span><span class="pt">${boss ? "大魔王" : "挑戰"}</span>
                  <span class="av">${bust(o.art, ok ? "happy" : cur ? "smug" : "normal")}</span>
                  <b>${lock ? "？？？" : esc(o.n)}</b><small>第 ${n} 關${lock ? "" : "・貓爪 " + o.lives}</small>
                  ${ok ? `<span class="stamp">已打敗</span>` : ""}${cur ? `<span class="go">挑戰中</span>` : ""}</button>`; }).join("")}</div>`; }).join("")}</div>
        <div class="bwBox"><div class="bwBH">無限模式<small>一直換對手，看你能連勝幾場</small></div>
          <div class="bwEnd"><div>最高連勝 <b>${st.best || 0}</b></div><button class="bwBtn ghost bwRkB" data-rank>${pic("crown")}排行榜</button><button class="bwBtn" data-endless>開始挑戰</button></div></div>
        <div class="bwMenuFoot"><button class="bwHelpB" data-help>怎麼玩？</button>${musBtn()}</div></div>`;
      el.querySelectorAll("[data-lv]").forEach(b => b.onclick = () => { tap(); start("stage", +b.dataset.lv); });
      el.querySelector("[data-endless]").onclick = () => { tap(); start("endless"); };
      el.querySelector("[data-rank]").onclick = () => { tap(); rankSheet(); };
      el.querySelector("[data-help]").onclick = () => { tap(); help(); };
      MUS.song("nap"); musBind(); musSync();
      if(!st.seenHelp){ LS.set({ seenHelp:1 }); help(); }
    }
    function sheet(html, cls){
      const o = document.createElement("div"); o.className = "bwSheet " + (cls || ""); o.innerHTML = `<div class="bwCard">${html}</div>`;
      el.appendChild(o); requestAnimationFrame(() => o.classList.add("on"));
      return { o, close(){ o.classList.remove("on"); setTimeout(() => o.remove(), 200); } };
    }
    function help(){
      const s = sheet(`<h3>怎麼玩</h3>
        <ul class="bwRules">
          <li><span>${px(BOWL, BOWL_PAL[0])}</span><div>每一輪桌上擺幾個碗，會先公布有幾個<b>小魚乾</b>、幾個<b>狗狗玩偶</b>，然後蓋起來洗牌。</div></li>
          <li><span>${paw()}</span><div>輪到你：選一個碗，決定<b>自己掀</b>還是<b>推給對面</b>掀。</div></li>
          <li><span>${px(FISH, FISH_PAL)}</span><div>自己掀到小魚乾：吃掉，<b>還是輪你</b>！推給對面掀到小魚乾：對面吃掉，換對面。</div></li>
          <li><span>${px(DOG, DOG_PAL)}</span><div>掀到玩偶的那一方嚇一跳，<b>少一個貓爪</b>，然後換人。</div></li>
          <li><span>${pic("star")}</span><div>誰的貓爪先用完誰輸。看不出碗裡藏什麼，賭一把，要自己掀還是推過去？</div></li>
          <li><span>${pic("peek")}</span><div>每一輪開始雙方各拿一張技能卡（最多 2 張），輪到自己時可以用。</div></li>
        </ul><button class="bwBtn" data-x>知道了</button>`);
      s.o.querySelector("[data-x]").onclick = () => { tap(); s.close(); };
    }

    // ---------- 一場對決 ----------
    function start(mode, lv){
      const st = LS.get();
      const oi = mode === "stage" ? lv - 1 : rnd(OPP.length);
      const o = OPP[oi], streak = mode === "endless" ? (G && G.mode === "endless" ? G.streak : 0) : 0;
      G = { mode, lv: lv || 0, oi, o, streak,
            smart: mode === "endless" ? Math.min(.97, o.smart + streak * .04) : o.smart,
            me: { lives: o.lives, max: o.lives, cards: [], shield: false, fish: 0 },
            op: { lives: o.lives, max: o.lives, cards: [], shield: false, fish: 0 },
            bowls: [], round: 0, turn: "me", tw: null, shown: 0, known: {}, hicUsed: false, picks: 0, timer: 0, messed: false };
      if(mode === "stage" && st.bonus){ G.me.cards.push(st.bonus); LS.set({ bonus:null }); }
      if(mode === "endless" && !streak) srvGo();
      render(); intro();
    }
    async function intro(){
      busy = true;
      opSay(mode0line(), "happy"); await wait(1400); if(!ok()) return;
      await newRound();
    }
    function mode0line(){ return G.mode === "endless" && G.streak ? `第 ${G.streak + 1} 場！我是${G.o.n}` : `我是${G.o.n}，${G.o.t}。來吧！`; }
    const ok = () => alive && G;

    // ---------- 畫面 ----------
    const furOf = c => { try{ const p = Pix.palOf ? Pix.palOf(c) : null; return (p && p.Y) || "#f2b06a"; }catch(e){ return "#f2b06a"; } };
    const handPal = () => { let p = {}; try{ p = Pix.palOf(myCat) || {}; }catch(e){} return { O: p.O || O, F: p.Y || "#f2b06a", H: p.W || "#fff1df", S: p.S || "#d98546" }; };
    function render(){
      const o = G.o;
      el.innerHTML = `<div class="bwGame">
        <div class="bwTop"><button class="bwBack" data-back>‹</button>
          <div class="bwMode">${G.mode === "stage" ? `第 ${G.lv} 關` : `無限模式・第 ${G.streak + 1} 場`}<small>${esc(o.n)}・${esc(o.t)}</small></div>
          <div class="bwRnd" id="bwRnd"></div>${musBtn()}</div>
        <div class="bwStage" id="bwStage">
          <div class="bwWall"></div><div class="bwLamp"></div>
          <div class="bwOpp" id="bwOpp"><div class="bwOppCat" id="bwOppCat">${bust(o.art, "normal")}</div><div class="bwEmo" id="bwEmo"></div></div>
          <div class="bwTbl"></div><div class="bwOppPaws" id="bwOppPaws">${bustPaws(o.art)}</div>
          <div class="bwPlate op"><span class="nm">${esc(o.n)}</span><span class="lv" id="bwOpL"></span><span class="cd" id="bwOpC"></span></div>
          <div class="bwBub" id="bwBub"></div>
          <div class="bwSign" id="bwSign"></div>
          <div class="bwTw" id="bwTw"></div>
          <div class="bwRow" id="bwRow"></div>
          <div class="bwHand l">${px(HAND, handPal())}</div><div class="bwHand r" id="bwHandR">${px(HAND, handPal())}</div>
          <div class="bwPlate me"><span class="nm">你</span><span class="lv" id="bwMeL"></span></div>
          <div class="bwTurn" id="bwTurn"></div><div class="bwTime" id="bwTime"></div>
          <div class="bwVig"></div><div class="bwFx" id="bwFx"></div>
        </div>
        <div class="bwAct" id="bwAct"></div>
        <div class="bwCards" id="bwCards"></div>
        <div class="bwTip" id="bwTip"></div></div>`;
      MUS.song("can"); musBind(); musSync();
      el.querySelector("[data-back]").onclick = () => { tap(); const s = sheet(`<h3>要離開嗎？</h3><p>這一場會直接結束喔。</p><div class="bwBtns"><button class="bwBtn ghost" data-n>繼續玩</button><button class="bwBtn" data-y>離開</button></div>`);
        s.o.querySelector("[data-n]").onclick = () => s.close(); s.o.querySelector("[data-y]").onclick = () => { s.close(); menu(); }; };
      paint(); blinkLoop();
      requestAnimationFrame(() => { const g = el.querySelector(".bwGame"); if(!g) return; const r = g.getBoundingClientRect(); if(r.top < 60 || r.bottom > innerHeight) window.scrollTo({ top: Math.max(0, scrollY + r.top - 64), behavior:"smooth" }); });
    }
    function lives(p){ return Array.from({ length:p.max }, (_, i) => `<span class="${i < p.lives ? "" : "gone"}">${paw()}</span>`).join("") + (p.shield ? `<span class="sh">${pic("shield")}</span>` : ""); }
    function paint(){
      if(!G) return; const q = s => el.querySelector(s);
      q("#bwOpL") && (q("#bwOpL").innerHTML = lives(G.op));
      q("#bwMeL") && (q("#bwMeL").innerHTML = lives(G.me));
      MUS.fast(G.me.lives <= 1 || G.op.lives <= 1);
      q("#bwOpC") && (q("#bwOpC").innerHTML = G.op.cards.map(() => `<i>${pic("star")}</i>`).join(""));
      q("#bwRnd") && (q("#bwRnd").innerHTML = G.round ? `第 ${G.round} 輪` : "");
      const sg = q("#bwSign"); if(sg){ sg.innerHTML = ""; sg.style.display = "none"; } // 不顯示還剩幾個（站長：要刺激）
      const tw = q("#bwTw"); if(tw) tw.innerHTML = G.tw ? `<div class="bwTwC" style="--tc:${G.tw.c}"><b>${esc(G.tw.n)}</b><span>${esc(G.tw.s)}</span></div>` : "";
      const C = q("#bwCards");
      if(C){ C.innerHTML = Array.from({ length:MAX_CARD }, (_, i) => { const k = G.me.cards[i]; if(!k) return `<div class="bwC empty"><small>技能卡</small></div>`;
          const c = CARDS[k]; return `<button class="bwC${cardMode && cardMode.i === i ? " on" : ""}" data-c="${i}"><span>${pic(c.ic)}</span><div><b>${c.n}</b><small>${c.d}</small></div></button>`; }).join("");
        C.querySelectorAll("[data-c]").forEach(b => b.onclick = () => useCard(+b.dataset.c)); }
      const tn = q("#bwTurn"); if(tn){ tn.className = "bwTurn " + (G.turn === "me" ? "me" : "op"); tn.textContent = G.turn === "me" ? "輪到你" : "對手回合"; }
    }
    function drawRow(){
      const R = el.querySelector("#bwRow"); if(!R) return;
      R.style.setProperty("--n", G.bowls.length);
      R.innerHTML = G.bowls.map((b, i) => `<div class="bwSlot${b.gone ? " gone" : ""}" data-i="${i}"><div class="bwItem">${b.item === "dog" ? px(DOG, DOG_PAL) : px(FISH, FISH_PAL)}</div><div class="bwBowl">${px(BOWL, BOWL_P)}</div><div class="bwMark"></div></div>`).join("");
      G.bowls.forEach((b, i) => { b.el = R.children[i]; b.el.onclick = () => pickBowl(b); refreshItem(b); });
    }
    function refreshItem(b){ if(!b.el) return; b.el.querySelector(".bwItem").innerHTML = b.item === "dog" ? px(DOG, DOG_PAL) : px(FISH, FISH_PAL); b.el.classList.toggle("isDog", b.item === "dog"); }
    let face = "normal", emoT = 0, blinkT = 0;
    const FMAP = { surprised:"shock", sleep:"blink" };
    function setFace(f){ f = FMAP[f] || f; face = f; const c = el.querySelector("#bwOppCat"); if(c) c.innerHTML = bust(G.o.art, f); const pr = el.querySelector("#bwOppPaws .pr"); if(pr) pr.style.visibility = (FACES[f] && FACES[f].x === "chin") ? "hidden" : ""; }
    function blinkLoop(){ clearTimeout(blinkT); blinkT = setTimeout(() => { if(!ok()) return; const c = el.querySelector("#bwOppCat");
        if(c && face === "normal"){ c.innerHTML = bust(G.o.art, "blink"); setTimeout(() => { if(ok() && face === "normal" && c.isConnected) c.innerHTML = bust(G.o.art, "normal"); }, 140); }
        blinkLoop(); }, 2200 + Math.random() * 2600); timers.add(blinkT); }
    function emote(k, ms){ const e = el.querySelector("#bwEmo"); if(!e) return; clearTimeout(emoT); if(!k){ e.innerHTML = ""; return; }
      const m = EMO[k]; e.innerHTML = `<span class="e ${k}">${px(m.r, m.p)}</span>`; emoT = setTimeout(() => { if(e.isConnected) e.innerHTML = ""; }, ms || 1500); }
    function anim(sel, cls){ const c = el.querySelector(sel); if(!c) return; c.classList.remove("hop", "ouch", "shiver", "lean", "sway", "cheer", "reach"); void c.offsetWidth; if(cls) c.classList.add(cls); }
    // 對手的反應：表情＋頭上符號＋動作，一次做齊
    const REACT = {
      think:  ["think",  "dots",  "sway"],
      smug:   ["smug",   "star",  "lean"],
      nervous:["nervous","sweat","shiver"],
      ouch:   ["cry",    "tear",  "ouch"],
      dizzy:  ["dizzy",  null,    null],
      gloat:  ["happy",  "heart", "cheer"],
      yum:    ["love",   "heart", "hop"],
      mad:    ["angry",  "anger", "shiver"],
      shock:  ["shock",  "bang",  "ouch"],
      calm:   ["normal", null,    null],
    };
    function react(k, line, ms){ const r = REACT[k] || REACT.calm; setFace(r[0]); emote(r[1], ms); anim("#bwOppCat", r[2]); if(line !== undefined) opSay(line); }
    function opSay(t, f){ const s = el.querySelector("#bwBub"); if(s){ s.textContent = t || ""; s.classList.remove("on"); void s.offsetWidth; s.classList.toggle("on", !!t); } if(f) setFace(f); }
    function meFace(){}   // 第一人稱：你看不到自己的臉
    function tip(t){ const s = el.querySelector("#bwTip"); if(s) s.textContent = t || ""; }
    function floatAt(b, t, cls){ if(!b.el) return; const f = document.createElement("div"); f.className = "bwFloat " + (cls || ""); f.textContent = t; b.el.appendChild(f); setTimeout(() => f.remove(), 1200); }
    function jolt(who, cls){ if(who === "op") anim("#bwOppCat", cls === "fright" ? "ouch" : cls); else { const st = el.querySelector("#bwStage"); if(st && cls === "fright"){ st.classList.remove("quake"); void st.offsetWidth; st.classList.add("quake"); } } }
    function act(html){ const a = el.querySelector("#bwAct"); if(a) a.innerHTML = html || ""; return a; }
    function bigText(t, cls){ const f = el.querySelector("#bwFx"); if(!f) return; const d = document.createElement("div"); d.className = "bwBig " + (cls || ""); d.textContent = t; f.appendChild(d); setTimeout(() => d.remove(), 1100); }
    function flash(cls){ const f = el.querySelector("#bwFx"); if(!f) return; f.classList.remove("red", "gold"); void f.offsetWidth; f.classList.add(cls); }
    function burst(b){ if(!b.el) return; for(let i = 0; i < 8; i++){ const s = document.createElement("span"); s.className = "bwSpk"; s.innerHTML = px(EMO.star.r, EMO.star.p);
        const a = (i / 8) * Math.PI * 2; s.style.setProperty("--dx", Math.cos(a) * 60 + "px"); s.style.setProperty("--dy", Math.sin(a) * 40 - 20 + "px"); b.el.appendChild(s); setTimeout(() => s.remove(), 800); } }

    // ---------- 一輪 ----------
    async function newRound(){
      busy = true; sel = null; act("");
      G.round++; G.picks = 0; G.messed = false; G.known = {}; G.hicUsed = false;
      const early = G.mode === "stage" && G.lv <= 2;
      const n = early ? 3 + rnd(2) : 3 + rnd(4);
      const d = 1 + rnd(n - 1);
      const items = Array.from({ length:n }, (_, i) => i < d ? "dog" : "fish").sort(() => Math.random() - .5);
      G.bowls = items.map((it, i) => ({ item: it, c: i % 3, gone:false, el:null }));
      // 規則變化：闖關從第 2 輪起是這隻對手的招式；無限模式第 2 輪起一半機會
      G.tw = null;
      if(G.round >= 2){ if(G.mode === "stage") G.tw = TW[G.oi]; else if(Math.random() < .5) G.tw = pickOne(TW); }
      G.shown = d;
      if(G.tw && G.tw.id === "daze"){ const o = Math.random() < .5 ? -1 : 1; G.shown = Math.min(n - 1, Math.max(1, d + o)); if(G.shown === d) G.shown = d + (d + 1 <= n - 1 ? 1 : -1); }
      // 每輪各拿一張技能卡
      [G.me, G.op].forEach(p => { if(p.cards.length < MAX_CARD) p.cards.push(pickOne(CARD_IDS)); });
      paint(); drawRow();
      if(G.tw) await twistIntro(G.tw); if(!ok()) return;
      // 先全部掀開給大家看，蓋回去洗牌
      opSay(G.tw && G.tw.id === "yarn" ? "嘿嘿，看不到吧～" : `這一輪 ${n} 個碗，${G.tw && G.tw.id === "daze" ? G.shown : d} 個玩偶`, "normal");
      if(!(G.tw && G.tw.id === "yarn")){ G.bowls.forEach(b => b.el.classList.add("up")); snd.lift(); await wait(1300); if(!ok()) return; G.bowls.forEach(b => b.el.classList.remove("up")); snd.down(); }
      else await wait(900);
      await shuffle(); if(!ok()) return;
      paint();
      await nextTurn();
    }
    async function twistIntro(w){
      const seen = LS.get().tw || {};
      if(!seen[w.id]){
        LS.set({ tw: Object.assign(seen, { [w.id]: 1 }) });
        await new Promise(res => { const s = sheet(`<div class="bwWin big">${bust(G.o.art, "smug")}</div><div class="bwTwBig" style="--tc:${w.c}"><span>${esc(G.o.n)}的招式</span><b>${esc(w.n)}</b><i>${esc(w.s)}</i></div><p>${esc(w.d)}</p><button class="bwBtn" data-x>知道了</button>`);
          s.o.querySelector("[data-x]").onclick = () => { tap(); s.close(); res(); }; });
      } else { snd.boing(); opSay(`看招！${w.n}！`, "happy"); await wait(1000); }
    }
    async function shuffle(){
      const R = el.querySelector("#bwRow"); if(!R) return;
      const n = G.bowls.length, k = 4 + rnd(3);
      for(let i = 0; i < k; i++){
        if(!ok()) return;
        const a = rnd(n), b = (a + 1 + rnd(n - 1)) % n;
        const A = G.bowls[a].el, B = G.bowls[b].el, ra = A.getBoundingClientRect(), rb = B.getBoundingClientRect(), dx = rb.left - ra.left;
        A.style.transform = `translate(${dx}px,-10px)`; B.style.transform = `translate(${-dx}px,6px)`; A.classList.add("mv"); B.classList.add("mv");
        snd.swish(); await wait(210);
        A.style.transform = B.style.transform = ""; A.classList.remove("mv"); B.classList.remove("mv");
        const t = G.bowls[a]; G.bowls[a] = G.bowls[b]; G.bowls[b] = t;
        drawRow();
      }
    }

    // ---------- 回合 ----------
    async function nextTurn(){
      if(!ok()) return;
      if(G.me.lives <= 0 || G.op.lives <= 0) return endMatch();
      const left = G.bowls.filter(b => !b.gone);
      if(!left.length){ opSay("這一輪的碗用完了，再來！", "normal"); await wait(1100); if(!ok()) return; return newRound(); }
      if(G.tw && G.tw.id === "mess" && !G.messed && G.picks >= 2 && left.length >= 2){
        G.messed = true; const b = pickOne(left); const was = b.item; b.item = Math.random() < .5 ? "dog" : "fish"; refreshItem(b);
        if(was !== b.item) Object.keys(G.known).forEach(k => { if(G.bowls[k] === b) delete G.known[k]; });
        b.el.querySelector(".bwMark").innerHTML = `<span class="sp">${pic("spark")}</span>`; opSay("嘻嘻，我亂抓了一個碗～", "happy"); snd.boing(); paint(); await wait(1200); if(!ok()) return;
      }
      paint();
      if(G.turn === "me"){ busy = false; meTurn(); }
      else { busy = true; await opTurn(); }
    }
    function meTurn(){
      paint();
      react("calm", pickOne(["換你囉", "你要怎麼做？", "盯～", "快點啦"]));
      tip("點一個碗，再決定自己掀還是推給對面");
      if(G.tw && G.tw.id === "fast") startTimer(6);
    }
    function pickBowl(b){
      if(!G || G.turn !== "me" || b.gone) return;
      if(cardMode) return cardOn(b);
      if(busy) return;
      tap(); sel = b;
      G.bowls.forEach(x => x.el && x.el.classList.toggle("sel", x === b));
      // 看對面的表情：玩偶的碗她會偷笑（希望你自己掀）、小魚乾的碗她會冒汗。誠實度看對手，小黑很愛反著演
      if(b.tk !== G.picks){ b.tk = G.picks; b.tell = Math.random() < .85 ? (Math.random() < (G.o.honest ?? .6) ? 1 : -1) : 0; }   // 同一個碗同一回合反應一樣（不能一直點來看）
      if(b.tell){ const isDog = b.item === (G.tw && G.tw.id === "rev" ? "fish" : "dog");
        const showDog = b.tell > 0 ? isDog : !isDog;
        if(showDog) react("smug", pickOne(["嘿嘿……", "那個很好喔～", "快掀快掀"]), 1800); else react("nervous", pickOne(["欸、那個……", "你、你確定？", "……喵"]), 1800); }
      act(`<button class="bwA self" data-a="self">${spr(myCat, "normal")}<span>自己掀<small>小魚乾可以再一次</small></span></button>
           <button class="bwA push" data-a="push">${bust(G.o.art, "shock")}<span>推給${esc(G.o.n)}<small>玩偶讓對面嚇一跳</small></span></button>`);
      el.querySelector('[data-a="self"]').onclick = () => { act(""); resolve("me", "me", b); };
      el.querySelector('[data-a="push"]').onclick = () => { act(""); resolve("me", "op", b); };
      tip("");
    }
    function startTimer(s){
      stopTimer(); const Tm = el.querySelector("#bwTime"); let left = s * 10;
      G.timer = setInterval(() => { if(!ok() || busy || G.turn !== "me"){ stopTimer(); return; } left--;
        if(Tm){ Tm.className = "bwTime on"; Tm.innerHTML = `<i style="width:${left / (s * 10) * 100}%"></i><b>${Math.ceil(left / 10)}</b>`; }
        if(left % 10 === 0 && left > 0) snd.tick();
        if(left <= 0){ stopTimer(); act(""); cardMode = null; const b = sel && !sel.gone ? sel : pickOne(G.bowls.filter(x => !x.gone)); opSay("時間到！你自己掀吧", "happy"); resolve("me", "me", b); } }, 100);
    }
    function stopTimer(){ if(G && G.timer){ clearInterval(G.timer); G.timer = 0; } const Tm = el.querySelector("#bwTime"); if(Tm) Tm.className = "bwTime"; }

    // 掀碗：actor 決定、target 掀
    async function resolve(actor, target, b){
      if(!ok() || b.gone) return;
      busy = true; stopTimer(); sel = null; G.bowls.forEach(x => x.el && x.el.classList.remove("sel")); tip(""); paint();
      const who = target === "me" ? G.me : G.op;
      const st = el.querySelector("#bwStage");
      // 推給對方：碗滑過去
      if(actor !== target){ b.el.classList.add(target === "op" ? "toOp" : "toMe"); snd.slide(); if(target === "op") react("shock", pickOne(["欸欸欸？！", "給、給我？", "喵？！"]), 1400); else opSay(pickOne(G.o.lines.push)); await wait(480); }
      else if(target === "op"){ b.el.classList.add("toOp"); react("nervous", undefined, 1600); await wait(380); }
      else { anim("#bwHandR", "reach"); }
      if(!ok()) return;
      // 緊張時刻：燈光聚到這個碗、碗抖一抖、心跳
      st && st.classList.add("focus"); b.el.classList.add("tense");
      T(70, .12, { vol:.5, type:"sine" }); T(60, .14, { vol:.45, type:"sine", delay:.18 });
      await wait(420); if(!ok()) return; T(70, .12, { vol:.5, type:"sine" }); T(60, .14, { vol:.45, type:"sine", delay:.18 });
      await wait(420); if(!ok()) return;
      b.el.classList.remove("tense"); b.el.classList.add("up"); snd.lift(); await wait(260); if(!ok()) return;
      const rev = G.tw && G.tw.id === "rev";
      const bad = rev ? b.item === "fish" : b.item === "dog";
      G.picks++;
      if(!bad){
        who.fish++; burst(b); flash("gold"); bigText(b.item === "fish" ? "喀滋！" : "抱抱！", "good"); snd.chew();
        if(target === "me") react(actor === "me" ? "mad" : "shock", actor === "me" ? pickOne(["嘖！", "運氣真好……", "哼！"]) : pickOne(["咦？！", "居然是小魚乾……"]), 1600);
        else react("yum", pickOne(G.o.lines.ok), 1600);
      } else {
        let hurt = true;
        if(G.tw && G.tw.id === "hic" && !G.hicUsed){ G.hicUsed = true; hurt = false; floatAt(b, "嗝！不算", "lock"); bigText("嗝！", "lock"); snd.boing(); }
        else if(who.shield){ who.shield = false; hurt = false; floatAt(b, "打嗝免疫！", "lock"); bigText("免疫！", "lock"); snd.boing(); }
        else { snd.dog(); b.el.classList.add("hit"); if(target === "op") react("shock", "咦？！", 900);
          await dogSlap(b, target); if(!ok()) return;
          who.lives--; floatAt(b, "-1 貓爪", "bad"); dropPaw(target); }
        if(target === "me") react("gloat", hurt ? (actor === "me" ? pickOne(["哈哈哈！", "嚇到了吧～"]) : pickOne(["送你的～", "嘿嘿嘿！"])) : "可惡……", 1800);
        else react(hurt ? "dizzy" : "mad", hurt ? pickOne(G.o.lines.ouch) : "差一點……", 1800);
      }
      paint(); await wait(1150); if(!ok()) return;
      st && st.classList.remove("focus");
      b.gone = true; b.el.classList.add("gone"); paint();
      const again = actor === target && !bad;
      if(!again) G.turn = actor === "me" ? "op" : "me";
      await wait(350);
      nextTurn();
    }
    // 抽到玩偶：玩偶從碗裡變大隻跳出來，甩一巴掌（卡通的「啪！」，不會受傷）
    async function dogSlap(b, target){
      const st = el.querySelector("#bwStage"); if(!st || !b.el) return;
      const sr = st.getBoundingClientRect(), br = b.el.getBoundingClientRect();
      const fishy = b.item !== "dog";
      const d = document.createElement("div"); d.className = "bwDogBig " + (target === "op" ? "toOp" : "toMe");
      d.style.left = ((br.left - sr.left) / sr.width * 100) + "%"; d.style.top = ((br.top - sr.top) / sr.height * 100) + "%";
      d.innerHTML = `<div class="dg"><div class="arm2"><i></i><span class="pw">${px(DPAW, DPAW_PAL)}</span></div>${fishy ? px(FISH, FISH_PAL) : px(DOG_NOL, DOG_PAL)}</div>`;
      st.appendChild(d);
      T(180, .3, { to:520, vol:.22, type:"sine" });   // 變大
      await wait(30); d.classList.add("grow"); await wait(520); if(!ok()) return;
      d.classList.add("wind"); await wait(260); if(!ok()) return;
      d.classList.remove("wind"); d.classList.add("swing"); T(300, .16, { to:1500, vol:.2, type:"sine" }); await wait(170); if(!ok()) return;
      // 啪！
      T(140, .12, { vol:.45, type:"square", lp:1400 }); T(2200, .05, { vol:.2, type:"square", delay:.01 }); T(90, .18, { vol:.4, type:"sine", delay:.02 });
      flash("red"); bigText("啪！", "bad"); st.classList.remove("quake"); void st.offsetWidth; st.classList.add("quake");
      if(target === "op"){ anim("#bwOppCat", "slapped"); setFace("dizzy"); emote("anger", 900); const m = document.createElement("div"); m.className = "bwSlapMark op"; m.innerHTML = px(DPAW, DPAW_PAL); el.querySelector("#bwOpp") && el.querySelector("#bwOpp").appendChild(m); setTimeout(() => m.remove(), 1500); }
      else { const m = document.createElement("div"); m.className = "bwSlapMark me"; m.innerHTML = px(DPAW, DPAW_PAL); st.appendChild(m); setTimeout(() => m.remove(), 1100); }
      await wait(520); if(!ok()) return;
      d.classList.add("out"); await wait(320); d.remove();
    }
    function dropPaw(who){ const L = el.querySelector(who === "me" ? "#bwMeL" : "#bwOpL"); const s = L && L.children[(who === "me" ? G.me : G.op).lives]; if(s) s.classList.add("drop"); }

    // ---------- 對手 AI ----------
    async function opTurn(){
      paint(); const o = G.o;
      react("think", pickOne(o.lines.think), 1600); snd.think();
      await wait(900 + rnd(700)); if(!ok()) return;
      const left = G.bowls.filter(b => !b.gone);
      const rev = G.tw && G.tw.id === "rev";
      const knownOf = b => G.known[G.bowls.indexOf(b)];
      // 估計剩幾個玩偶（看不到數量或報錯時只能猜）
      const est = () => { const L = G.bowls.filter(b => !b.gone && knownOf(b) === undefined); const kd = G.bowls.filter(b => !b.gone && knownOf(b) === "dog").length;
        let d = G.bowls.filter(b => !b.gone && b.item === "dog").length;
        if(G.tw && (G.tw.id === "yarn" || G.tw.id === "daze") || G.messed){ d = Math.round(L.length / 2 + kd); }
        const unk = L.length, ud = Math.max(0, d - kd); return unk ? ud / unk : 0; };
      // 用卡
      if(G.op.cards.length && Math.random() < o.card){
        const unknown = left.filter(b => knownOf(b) === undefined);
        const i = G.op.cards.indexOf("peek");
        if(i >= 0 && unknown.length > 1){ const b = pickOne(unknown); G.op.cards.splice(i, 1); await opCard("peek", b); G.known[G.bowls.indexOf(b)] = b.item; if(!ok()) return; }
        else if(G.op.cards.includes("shield") && !G.op.shield && est() >= .4){ G.op.cards.splice(G.op.cards.indexOf("shield"), 1); await opCard("shield"); G.op.shield = true; paint(); if(!ok()) return; }
      }
      // 決定碗和推不推
      const good = rev ? "dog" : "fish", badI = rev ? "fish" : "dog";
      const smart = Math.random() < G.smart;
      let b = null, self;
      const kGood = left.filter(x => knownOf(x) === good), kBad = left.filter(x => knownOf(x) === badI);
      if(smart && kGood.length){ b = kGood[0]; self = true; }
      else if(smart && kBad.length){ b = kBad[0]; self = false; }
      else {
        const pool = left.filter(x => knownOf(x) === undefined); b = pickOne(pool.length ? pool : left);
        let p = est(); if(rev) p = 1 - p;
        if(G.op.cards.includes("move") && p > .45 && Math.random() < o.card){ G.op.cards.splice(G.op.cards.indexOf("move"), 1); await opCard("move", b); if(!ok()) return; moveDog(b); G.known[G.bowls.indexOf(b)] = b.item; self = b.item === good; }
        else self = smart ? (p < .5 || (p === .5 && Math.random() < .5)) : Math.random() < .5;
      }
      if(!ok()) return;
      b.el.classList.add("sel"); await wait(500); if(!ok()) return;
      if(self) react("calm", pickOne(o.lines.self)); else react("smug", pickOne(o.lines.push), 1200);
      await wait(650); if(!ok()) return;
      b.el.classList.remove("sel");
      await resolve("op", self ? "op" : "me", b);
    }
    async function opCard(k, b){
      const c = CARDS[k]; snd.card(); opSay(`使用「${c.n}」！`, "happy"); paint();
      const f = document.createElement("div"); f.className = "bwFly op"; f.innerHTML = `<span>${pic(c.ic)}</span><b>${c.n}</b>`;
      const st = el.querySelector("#bwStage"); st && st.appendChild(f);
      if(b && k === "peek"){ b.el.classList.add("peekOp"); }
      await wait(1000); f.remove(); if(b && b.el) b.el.classList.remove("peekOp");
    }
    function moveDog(b){ if(b.item !== "dog") return; const f = G.bowls.filter(x => !x.gone && x !== b && x.item === "fish"); if(!f.length) return; const y = pickOne(f); y.item = "dog"; b.item = "fish"; refreshItem(y); refreshItem(b);
      Object.keys(G.known).forEach(k => { if(G.bowls[k] === y || G.bowls[k] === b) delete G.known[k]; }); }

    // ---------- 你的技能卡 ----------
    async function useCard(i){
      if(!G || busy || G.turn !== "me") return;
      const k = G.me.cards[i]; if(!k) return; const c = CARDS[k];
      if(c.pick){ act(""); sel = null; G.bowls.forEach(x => x.el && x.el.classList.remove("sel"));
        if(cardMode && cardMode.i === i){ cardMode = null; el.querySelector("#bwRow").classList.remove("aim"); tip(""); paint(); return; }
        cardMode = { k, i }; el.querySelector("#bwRow").classList.add("aim"); tip(k === "peek" ? "點一個碗偷看底下" : k === "skip" ? "點一個碗把它拿走（誰都不算）" : "點一個碗，如果是玩偶就跟別的碗換掉"); snd.card(); paint(); return; }
      G.me.cards.splice(i, 1); snd.card(); await meCardFly(c);
      if(k === "shield"){ G.me.shield = true; opSay("哼，打嗝免疫…", "angry"); paint(); }
    }
    async function cardOn(b){
      const { k, i } = cardMode; cardMode = null; el.querySelector("#bwRow").classList.remove("aim"); tip("");
      G.me.cards.splice(i, 1); busy = true; paint(); await meCardFly(CARDS[k]); if(!ok()) return;
      if(k === "peek"){ b.el.classList.add("peek"); snd.lift(); meFace(b.item === "dog" ? "surprised" : "happy"); opSay("偷看！不公平喵", "angry"); await wait(1200); if(!ok()) return; b.el.classList.remove("peek"); snd.down();
        b.el.querySelector(".bwMark").innerHTML = `<span class="kn">${b.item === "dog" ? px(DOG, DOG_PAL) : px(FISH, FISH_PAL)}</span>`; }
      if(k === "move"){ const was = b.item; moveDog(b); b.el.querySelector(".bwMark").innerHTML = `<span class="kn">${px(FISH, FISH_PAL)}</span>`; snd.boing(); opSay(was === "dog" ? "欸？剛剛那個…" : "你在幹嘛？", "surprised"); }
      if(k === "skip"){ b.el.classList.add("up"); snd.lift(); await wait(800); if(!ok()) return; b.gone = true; b.el.classList.add("gone"); paint(); await wait(300);
        if(!G.bowls.some(x => !x.gone)){ return nextTurn(); } }
      busy = false; paint();
      if(G.tw && G.tw.id === "fast") startTimer(6);
    }
    async function meCardFly(c){ const f = document.createElement("div"); f.className = "bwFly"; f.innerHTML = `<span>${pic(c.ic)}</span><b>${c.n}</b>`; const st = el.querySelector("#bwStage"); if(!st) return; st.appendChild(f); await wait(600); f.remove(); }

    // ---------- 結束 ----------
    async function endMatch(){
      busy = true; stopTimer(); act("");
      const win = G.op.lives <= 0, o = G.o;
      opSay(pickOne(win ? o.lines.lose : o.lines.win), win ? "cry" : "happy"); meFace(win ? "love" : "cry");
      win ? snd.win() : snd.lose(); await wait(1300); if(!ok()) return;
      const st = LS.get(); let extra = "";
      if(G.mode === "stage" && win){
        const cl = Object.assign({}, st.cl || {}); cl[G.lv] = 1; const bonus = G.lv < OPP.length ? pickOne(CARD_IDS) : null;
        LS.set({ cl, lv: Math.max(st.lv || 1, Math.min(OPP.length, G.lv + 1)), bonus });
        extra = bonus ? `<div class="bwBonus"><span>${pic(CARDS[bonus].ic)}</span>過關獎勵：技能卡「${CARDS[bonus].n}」<small>下一關一開始就有</small></div>` : `<p>全部的對手貓都打敗了！去無限模式挑戰連勝吧。</p>`;
      }
      let rec = false;
      if(G.mode === "endless"){ if(win) G.streak++; if(G.streak > (st.best || 0)){ LS.set({ best: G.streak }); rec = true; } srvDone(G.streak); }
      const mode = G.mode, lv = G.lv;
      const s = sheet(`<div class="bwVs"><span>${spr(myCat, win ? "love" : "cry")}</span><b>VS</b><span class="ob">${bust(o.art, win ? "cry" : "happy")}</span></div>
        <h3>${win ? (mode === "stage" ? `打敗${esc(o.n)}了！` : "贏了！") : `${esc(o.n)}贏了…`}</h3>
        <p>你吃了 <b>${G.me.fish}</b> 個小魚乾・${esc(o.n)}吃了 <b>${G.op.fish}</b> 個</p>
        ${mode === "endless" ? `<p>${win ? `目前連勝 <b>${G.streak}</b> 場` : `這次連勝 <b>${G.streak}</b> 場`}${rec ? "・新紀錄！" : ""}</p>` : ""}
        ${extra}
        <div class="bwBtns"><button class="bwBtn ghost" data-m>回選單</button>
        ${mode === "stage" ? (win && lv < OPP.length ? `<button class="bwBtn" data-n>下一關</button>` : `<button class="bwBtn" data-r>再一次</button>`) : (win ? `<button class="bwBtn" data-c>下一位對手</button>` : `<button class="bwBtn" data-r>重新挑戰</button>`)}</div>`, win ? "win" : "over");
      const keep = G;
      s.o.querySelector("[data-m]").onclick = () => { tap(); s.close(); menu(); };
      const n = s.o.querySelector("[data-n]"); if(n) n.onclick = () => { tap(); s.close(); start("stage", lv + 1); };
      const r = s.o.querySelector("[data-r]"); if(r) r.onclick = () => { tap(); s.close(); G = null; start(mode, lv); };
      const c = s.o.querySelector("[data-c]"); if(c) c.onclick = () => { tap(); s.close(); G = keep; start("endless"); };
    }
    // ---------- 無限模式排行榜（伺服器：update_117 bowl_guard／bowl_rank） ----------
    const UID = String((ctx.me && ctx.me.uid) || "");
    const obj = v => (v && typeof v === "object" && !Array.isArray(v)) ? v : {};
    function srvGo(){ if(!UID || !ctx.update) return; ctx.update("bowl", st => { st = obj(st); st.go = Object.assign({}, obj(st.go), { [UID]: Math.random().toString(36).slice(2, 8) }); return st; }).catch(() => {}); }
    function srvDone(n){ if(!UID || !ctx.update) return; ctx.update("bowl", st => { st = obj(st); const pl = obj(st.plays), be = obj(st.best);
      st.plays = Object.assign({}, pl, { [UID]: (+pl[UID] || 0) + 1 }); st.best = Object.assign({}, be, { [UID]: Math.max(+be[UID] || 0, n | 0) }); return st; }).catch(() => {}); }
    async function rankSheet(){
      const s = sheet(`<h3>${pic("crown")} 全站排行榜</h3><p>比誰在無限模式連勝最多場</p><div class="bwRkL" id="bwRkL"><p>讀取中…</p></div><div class="bwBtns"><button class="bwBtn" data-x>關閉</button></div>`, "bwRkS");
      s.o.querySelector("[data-x]").onclick = () => { tap(); s.close(); };
      let r; try{ r = await ctx.rpc("bowl_rank"); }catch(e){ const L = s.o.querySelector("#bwRkL"); if(L) L.innerHTML = `<p>${/bowl_rank|function|not_allowed|allow/i.test(String(e && e.message || e)) ? "排行榜還在準備中，等站長更新資料庫" : "讀不到排行榜，等一下再試"}</p>`; return; }
      const L = s.o.querySelector("#bwRkL"); if(!L || !r) return;
      const top = Array.isArray(r.top) ? r.top : [], me = r.mine, CAT = c => (typeof c === "string" && /^[a-z0-9]{1,12}$/.test(c)) ? c : "orange";
      const row = (x, mine) => { const rk = x.rk | 0, b = x.best | 0; return `<div class="nbRk${mine ? " me" : ""}${rk <= 3 ? " t" + rk : ""}"><b>${rk <= 3 ? `<i>${pic("crown")}</i>` : ""}${rk}</b><span class="c">${spr(CAT(x.cat || (mine ? myCat : "")), rk === 1 ? "love" : "happy")}</span><span class="n">${mine ? esc((ctx.me && ctx.me.name) || "你") + "（你）" : esc(x.name || "")}</span><em>${b} 連勝</em></div>`; };
      L.innerHTML = top.length ? `<div class="nbRks">${top.map(x => row(x, x.me)).join("")}${me && !top.some(x => x.me) ? `<div class="nbGap">⋯</div>${row(me, true)}` : ""}</div><p>共 ${(r.total | 0) || top.length} 人上榜</p>`
        : `<p>還沒有人上榜，第一名就是你的！</p>`;
    }
    function clearT(){ timers.forEach(t => clearTimeout(t)); timers.clear(); if(G && G.timer) clearInterval(G.timer); }

    el.addEventListener("pointerdown", () => { AC(); musSync(); }, { once:true });
    menu();
    this._stop = () => { alive = false; clearT(); MUS.stop(); document.removeEventListener("visibilitychange", onVis); };
  },
  unmount(){ this._stop && this._stop(); },
});

const CSS = `
.bwRoot{--ln:#5a3b2e;--pk:#f28ba3;--cr:#fff8ec;color:#4a3328;font-family:inherit;position:relative;width:100%;max-width:560px;margin:0 auto;user-select:none;-webkit-user-select:none}
.bwRoot svg{display:block;width:100%;height:auto}
.bwRoot button{font:inherit;color:inherit;cursor:pointer}
.bwBtn{background:var(--pk);color:#fff!important;border:3px solid var(--ln);box-shadow:3px 3px 0 var(--ln);padding:8px 18px;font-size:16px}
.bwBtn:active{transform:translate(2px,2px);box-shadow:1px 1px 0 var(--ln)}
.bwBtn.ghost{background:#fff;color:#4a3328!important}
.bwBtns{display:flex;gap:10px;justify-content:center;margin-top:12px;flex-wrap:wrap}
/* 選單 */
.bwMenu{display:flex;flex-direction:column;gap:12px;padding:6px 2px 16px}
.bwTitle{text-align:center;background:radial-gradient(ellipse at 50% 0,#fff3c4,#f7d9b8 60%,#e9c09a);border:3px solid var(--ln);box-shadow:4px 4px 0 var(--ln);padding:10px 10px 12px;overflow:hidden}
.bwTitle h2{margin:6px 0 2px;font-size:28px;font-weight:400;letter-spacing:2px;color:#c0506d;text-shadow:2px 2px 0 #fff}
.bwTitle p{margin:0;font-size:13px}
.bwTArt{position:relative;height:120px;margin:0 auto;max-width:300px}
.bwTArt>span{position:absolute}
.bwTO{width:46%;left:27%;top:0;animation:bwBob 1.6s steps(2) infinite}
.bwTArt::after{content:"";position:absolute;left:-10%;right:-10%;bottom:0;height:34px;background:#c98d5a;border-top:3px solid var(--ln)}
.bwTB{width:24%;bottom:14px;z-index:2}.bwTB.b0{left:4%}.bwTB.b1{left:38%;bottom:36px;transform:rotate(-10deg)}.bwTB.b2{left:72%}
.bwTF{width:17%;left:41.5%;bottom:16px;z-index:1}
.bwTD{width:12%;left:78%;bottom:42px;z-index:3;animation:bwBob 1.1s steps(2) infinite}
.bwBox{background:var(--cr);border:3px solid var(--ln);box-shadow:3px 3px 0 var(--ln);padding:8px 10px 10px}
.bwBH{font-size:17px;margin-bottom:8px;display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}.bwBH small{font-size:12px;color:#8a6a58}
.bwBoard{border:4px solid #3a2418;box-shadow:4px 4px 0 var(--ln);background:#7a5238;background-image:repeating-linear-gradient(90deg,transparent 0 30px,rgba(0,0,0,.12) 30px 32px),repeating-linear-gradient(0deg,transparent 0 9px,rgba(255,255,255,.04) 9px 10px);padding:8px 10px 14px}
.bwBdH{display:flex;align-items:center;justify-content:space-between;background:#3a2418;color:#ffe3b0;margin:-8px -10px 6px;padding:6px 10px;border-bottom:3px solid #2a180f}.bwBdH b{font-weight:400;font-size:18px;letter-spacing:2px;text-shadow:2px 2px 0 #000}.bwBdH span{font-size:12px;background:#ffe3b0;color:#5a3b2e;padding:1px 6px}
.bwBdSign{display:flex;align-items:center;justify-content:center;gap:6px;margin:14px 0 8px}.bwBdSign b{font-weight:400;font-size:13px;background:var(--cc);color:#3a2530;border:3px solid #2a180f;padding:2px 10px;box-shadow:2px 2px 0 rgba(0,0,0,.4);white-space:nowrap}.bwBdSign i{width:7px;height:7px;border-radius:50%;background:#c9c4bb;border:2px solid #2a180f}
.bwLv{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px 14px;padding:0 4px}
.bwPst{position:relative;background:#f4e4c1;border:2px solid #3a2530;box-shadow:3px 4px 0 rgba(0,0,0,.35);padding:10px 6px 6px;display:flex;flex-direction:column;align-items:center;transform:rotate(var(--r));transition:transform .15s}
.bwPst:not(.lock):active{transform:rotate(0) scale(.97)}
.bwPst .pin{position:absolute;left:50%;top:-7px;width:13px;height:13px;border-radius:50%;background:#e0566b;border:2px solid #3a2530;transform:translateX(-50%);box-shadow:inset -2px -2px 0 rgba(0,0,0,.25)}
.bwPst .pt{font-size:15px;letter-spacing:4px;color:#8a3a2a;line-height:1.1}
.bwPst .av{display:block;width:100%;background:#fff;border:2px solid #3a2530;height:82px;overflow:hidden;margin-top:2px}.bwPst .av svg{width:86%;height:auto;margin:4px auto 0}.bwPst.boss .av{height:auto;aspect-ratio:64/44}.bwPst.boss .av svg{width:80%}
.bwPst b{font-weight:400;font-size:14px;margin-top:3px}.bwPst small{font-size:10px;color:#8a3a2a}
.bwPst .stamp{position:absolute;right:-4px;bottom:24px;border:3px solid #e0566b;color:#e0566b;font-size:13px;padding:0 4px;transform:rotate(-16deg);background:rgba(255,250,240,.75);letter-spacing:1px}
.bwPst .go{position:absolute;left:50%;bottom:-12px;z-index:2;transform:translateX(-50%);background:#f28ba3;color:#fff;border:2px solid #3a2530;font-size:11px;padding:0 6px;white-space:nowrap;animation:bwGo 1s steps(2) infinite}
@keyframes bwGo{50%{transform:translateX(-50%) translateY(-2px)}}
.bwPst.cur{padding-bottom:16px;animation:bwCur 1.4s ease-in-out infinite}@keyframes bwCur{50%{box-shadow:0 0 0 4px #ffe066,3px 4px 0 rgba(0,0,0,.35)}}
.bwPst.boss{grid-column:1/-1;justify-self:center;width:62%;background:#f7d98a;border-color:#3a2530;box-shadow:0 0 0 3px #c99a2e,3px 4px 0 3px rgba(0,0,0,.35)}.bwPst.boss .pt{color:#7a2a1a}
.bwPst.lock{background:#d8c9a8;box-shadow:2px 3px 0 rgba(0,0,0,.3);cursor:default}.bwPst.lock .av{background:#bfb29a}.bwPst.lock .av svg{filter:brightness(0);opacity:.35}.bwPst.lock b{color:#7a6a58}.bwPst.lock .pt{color:#9a8a70}.bwPst.lock .pin{background:#9a9088}
.bwRkB{display:flex;align-items:center;gap:4px;margin-left:auto}.bwRkB svg{width:16px;height:16px}
.bwRkS .bwCard{max-height:86dvh;display:flex;flex-direction:column}.bwRkS h3 svg{width:22px;height:22px;display:inline-block;vertical-align:-3px}.bwRkL{overflow:auto;overscroll-behavior:contain;min-height:80px;text-align:left}.bwRkL>p{text-align:center}
.bwEnd{display:flex;align-items:center;justify-content:space-between;gap:8px}.bwEnd b{font-weight:400;font-size:22px;color:#c0506d}
.bwMenuFoot{display:flex;justify-content:center;align-items:center;gap:14px}
.bwMus{flex:none;display:flex;align-items:center;gap:4px;background:#fff;border:2px solid var(--ln);box-shadow:2px 2px 0 var(--ln);padding:2px 6px;font-size:12px!important}.bwMus svg{width:16px;height:16px}.bwMus.off{opacity:.6}
.bwHelpB{align-self:center;background:none;border:0;text-decoration:underline;font-size:14px;color:#8a6a58!important}
/* 彈窗 */
.bwSheet{position:fixed;inset:0;z-index:170;background:rgba(60,35,25,.5);display:flex;align-items:center;justify-content:center;padding:16px;opacity:0;transition:opacity .2s}
.bwSheet.on{opacity:1}
.bwCard{background:var(--cr);border:3px solid var(--ln);box-shadow:5px 5px 0 var(--ln);padding:14px 14px 16px;max-width:380px;width:100%;max-height:calc(90vh / var(--z,1));overflow:auto;text-align:center;color:#4a3328;transform:scale(.9);transition:transform .2s}
.bwSheet.on .bwCard{transform:none}
.bwCard h3{margin:4px 0 8px;font-weight:400;font-size:20px;color:#c0506d}
.bwCard p{margin:6px 0;font-size:14px;line-height:1.6}.bwCard p b{font-weight:400;color:#c0506d;font-size:17px}
.bwRules{list-style:none;margin:0 0 12px;padding:0;text-align:left;display:flex;flex-direction:column;gap:8px}
.bwRules li{display:flex;gap:8px;align-items:center;font-size:13.5px;line-height:1.5}.bwRules li>span{flex:0 0 30px}
.bwRules b{font-weight:400;color:#c0506d}
.bwTwBig{background:var(--tc);border:3px solid var(--ln);box-shadow:3px 3px 0 var(--ln);color:#fff;padding:8px;margin:8px 0;display:flex;flex-direction:column;align-items:center}
.bwTwBig span{font-size:12px}.bwTwBig b{font-weight:400;font-size:22px;text-shadow:2px 2px 0 rgba(0,0,0,.2)}.bwTwBig i{font-style:normal;font-size:13px}
.bwWin{width:72px;margin:0 auto;animation:bwBob .8s steps(2) infinite}
.bwVs{display:flex;align-items:center;justify-content:center;gap:10px}.bwVs span{width:70px}.bwVs span.ob{width:96px}.bwWin.big{width:120px}.bwVs b{font-weight:400;font-size:22px;color:#c0506d}
.bwBonus{display:flex;align-items:center;gap:8px;justify-content:center;background:#fff4c9;border:2px dashed var(--ln);padding:6px;font-size:13px;flex-wrap:wrap;margin-top:8px}.bwBonus span{width:20px}.bwBonus small{width:100%;color:#8a6a58}
/* 對決（第一人稱：對手坐在桌子對面，你的兩隻貓掌在畫面下面） */
.bwGame{display:flex;flex-direction:column;gap:8px;padding-bottom:12px}
.bwTop{display:flex;align-items:center;gap:8px}
.bwBack{width:36px;height:36px;flex:none;border:3px solid var(--ln);background:#fff;box-shadow:2px 2px 0 var(--ln);font-size:20px!important;line-height:1}
.bwMode{flex:1;font-size:16px;display:flex;flex-direction:column;line-height:1.25}.bwMode small{font-size:12px;color:#8a6a58}
.bwRnd{font-size:13px;background:#fff;border:2px solid var(--ln);padding:1px 8px}.bwRnd:empty{display:none}
.bwStage{position:relative;width:100%;aspect-ratio:10/12.5;max-height:calc(100vh / var(--z,1) - 230px);min-height:400px;border:3px solid var(--ln);box-shadow:4px 4px 0 var(--ln);overflow:hidden;background:#3b2a3a}
.bwWall{position:absolute;inset:0 0 50% 0;background:
  radial-gradient(ellipse 55% 70% at 50% 0,rgba(255,214,140,.55),rgba(255,214,140,0) 70%),
  repeating-linear-gradient(90deg,#5d3f55 0 22px,#553a4e 22px 44px)}
.bwWall::after{content:"";position:absolute;left:0;right:0;bottom:0;height:10px;background:#3f2b3c;border-top:3px solid #2b1d28}
.bwLamp{position:absolute;left:50%;top:0;width:22%;height:6.5%;transform:translateX(-50%);background:linear-gradient(#ffd77a,#f6b94a);border:3px solid var(--ln);border-top:0;border-radius:0 0 50% 50%;z-index:6;animation:bwLamp 4s ease-in-out infinite}
.bwLamp::after{content:"";position:absolute;left:-60%;right:-60%;top:100%;height:420%;background:radial-gradient(ellipse at 50% 0,rgba(255,226,150,.38),rgba(255,226,150,0) 70%);pointer-events:none}
.bwOpp{position:absolute;left:50%;bottom:50%;width:62%;transform:translateX(-50%);z-index:2}
.bwOppPaws{position:absolute;left:50%;top:41.5%;width:52%;transform:translateX(-50%);display:flex;justify-content:space-between;z-index:4;pointer-events:none}
.bwOppPaws span{width:24%;transition:transform .2s}
.bwOppCat{transform-origin:50% 100%}
.bwOppCat.sway{animation:bwSway 1.2s ease-in-out infinite}
.bwOppCat.lean{animation:bwLean .6s ease-out forwards}
.bwOppCat.shiver{animation:bwShiver .12s linear 8}
.bwOppCat.ouch{animation:bwOuch .7s ease-out}
.bwOppCat.cheer{animation:bwCheer .5s ease-in-out 2}
.bwOppCat.hop{animation:bwHop .45s ease-out}
.bwEmo{position:absolute;right:-6%;top:-6%;width:34%;z-index:3;pointer-events:none}
.bwEmo .e{display:block;width:100%;animation:bwEmoIn .25s cubic-bezier(.3,1.8,.5,1)}.bwEmo .e.dots{width:90%;margin-top:30%;animation:bwBlinkDots 1s steps(2) infinite}
.bwEmo .e.sweat{width:60%;animation:bwEmoIn .25s cubic-bezier(.3,1.8,.5,1),bwDrip 1s .25s ease-in infinite}
.bwEmo .e.tear{width:50%;animation:bwEmoIn .25s,bwDrip .8s .25s ease-in infinite}
.bwTbl{position:absolute;left:-14%;right:-14%;top:44%;bottom:0;background:linear-gradient(#a7643a,#c98551 12%,#b9774a);border-top:5px solid #3a2418;clip-path:polygon(14% 0,86% 0,100% 100%,0 100%);z-index:3}
.bwTbl::before{content:"";position:absolute;left:0;right:0;top:0;height:10px;background:#d99a62;border-bottom:3px solid #3a2418}
.bwTbl::after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0 9%,rgba(58,36,24,.16) 9% calc(9% + 3px)),radial-gradient(ellipse 50% 40% at 50% 35%,rgba(255,226,150,.28),transparent 70%)}
.bwPlate{position:absolute;z-index:6;display:flex;flex-direction:column;gap:3px;background:rgba(43,29,40,.72);border:3px solid #2b1d28;padding:4px 6px;color:#fff6e6}
.bwPlate.op{left:3%;top:3%}.bwPlate.me{left:3%;bottom:3%}
.bwPlate .nm{font-size:13px}
.bwPlate .lv{display:flex;gap:3px}.bwPlate .lv span{width:20px}
.bwPlate .cd{display:flex;gap:3px}.bwPlate .cd i{width:16px;background:#fff4c9;border:2px solid var(--ln);padding:1px}.bwPlate .cd:empty{display:none}
.lv span.gone{opacity:.2;filter:grayscale(1)}.lv span.drop{animation:bwDrop .7s forwards}.lv .sh{width:18px!important}
.bwBub{position:absolute;left:66%;right:3%;top:8%;background:#fff;border:3px solid var(--ln);box-shadow:3px 3px 0 rgba(0,0,0,.3);padding:4px 8px;font-size:13.5px;line-height:1.4;opacity:0;transform:scale(.6);transform-origin:0 60%;transition:.18s cubic-bezier(.3,1.6,.5,1);z-index:7}
.bwBub.on{opacity:1;transform:none}
.bwBub::before{content:"";position:absolute;left:-13px;top:12px;border:6px solid transparent;border-right-color:var(--ln)}
.bwSign{position:absolute;left:50%;top:48%;transform:translateX(-50%);z-index:5;display:flex;align-items:center;gap:6px;background:#fff8ec;border:3px solid var(--ln);box-shadow:2px 2px 0 rgba(0,0,0,.35);padding:2px 10px}
.bwSign:empty{display:none}.bwSign .it{width:26px}.bwSign .dg{width:20px}.bwSign b{font-weight:400;font-size:18px;min-width:16px;text-align:center}.bwSign .yn{position:absolute;inset:-6px;display:flex;justify-content:center;align-items:center}.bwSign .yn svg{width:44px}
.bwTw{position:absolute;left:0;right:0;top:54%;display:flex;justify-content:center;z-index:5;pointer-events:none}
.bwTwC{background:var(--tc);color:#fff;border:2px solid var(--ln);padding:1px 10px;display:flex;gap:6px;align-items:baseline;font-size:12px}.bwTwC b{font-weight:400;font-size:13px}
.bwRow{position:absolute;left:4%;right:4%;top:58%;height:22%;display:flex;justify-content:center;align-items:flex-end;gap:2%;z-index:6}
.bwSlot{position:relative;flex:0 0 min(22%,calc(92% / var(--n,3)));height:100%;cursor:pointer;transition:transform .25s ease,opacity .35s,filter .3s}
.bwSlot.mv{transition:transform .2s ease-in-out;z-index:3}
.bwItem{position:absolute;left:22%;right:22%;bottom:14%}
.bwSlot.isDog .bwItem{left:26%;right:26%;bottom:10%}
.bwBowl{position:absolute;left:0;right:0;bottom:4%;transition:transform .32s cubic-bezier(.3,1.5,.5,1);transform-origin:20% 100%;z-index:2}
.bwSlot.up .bwBowl{transform:translateY(-96%) rotate(-12deg)}
.bwSlot.peek .bwBowl{transform:translateY(-72%) rotate(-6deg)}
.bwSlot.peekOp .bwBowl{transform:translateY(-16%) rotate(8deg)}
.bwSlot.tense .bwBowl{animation:bwTense .09s linear infinite}
.bwSlot.up.isDog .bwItem{animation:bwPopUp .55s cubic-bezier(.3,1.7,.5,1)}
.bwSlot.up:not(.isDog) .bwItem{animation:bwPopUp .45s cubic-bezier(.3,1.7,.5,1)}
.bwSlot::after{content:"";position:absolute;left:8%;right:8%;bottom:0;height:9%;background:rgba(40,20,10,.3);border-radius:50%}
.bwSlot.sel{transform:translateY(-10%)}.bwSlot.sel .bwBowl{filter:drop-shadow(0 0 4px #fff4a8) drop-shadow(0 0 10px #ffd76a)}
.bwSlot.toOp{transform:translateY(-62%) scale(.78)}.bwSlot.toMe{transform:translateY(22%) scale(1.12)}
.bwSlot.gone{opacity:0;pointer-events:none}
.bwStage.focus .bwSlot:not(.tense):not(.up){filter:brightness(.45)}
.bwStage.focus .bwVig{opacity:1}
.bwMark{position:absolute;left:0;right:0;top:-20%;display:flex;justify-content:center;z-index:3;pointer-events:none}
.bwMark .sp{width:30%;animation:bwSpin 1s steps(4) infinite}.bwMark .kn{width:34%;background:#fff;border:2px solid var(--ln);padding:2px}
.bwRow.aim .bwSlot .bwBowl{animation:bwAim .8s steps(2) infinite}
.bwHand{position:absolute;bottom:-7%;width:20%;z-index:7;pointer-events:none;filter:drop-shadow(0 -3px 0 rgba(0,0,0,.25));animation:bwIdle 2.4s ease-in-out infinite}
.bwHand.l{left:20%;transform:rotate(10deg)}.bwHand.r{right:20%;transform:rotate(-10deg) scaleX(-1);animation-delay:-1.2s}
.bwHand.r.reach{animation:bwReach .7s ease-in-out}
.bwTurn{position:absolute;right:3%;bottom:4%;z-index:8;font-size:14px;padding:3px 10px;border:3px solid var(--ln);box-shadow:2px 2px 0 rgba(0,0,0,.35)}
.bwTurn.me{background:#f28ba3;color:#fff;animation:bwBob 1s steps(2) infinite}.bwTurn.op{background:#fff8ec}
.bwVig{position:absolute;inset:0;z-index:4;pointer-events:none;background:radial-gradient(ellipse 60% 50% at 50% 62%,transparent 40%,rgba(20,10,20,.55));opacity:.55;transition:opacity .3s}
.bwFx{position:absolute;inset:0;z-index:11;pointer-events:none;display:flex;align-items:center;justify-content:center}
.bwFx.red{animation:bwRed .5s}.bwFx.gold{animation:bwGold .5s}
.bwBig{position:absolute;top:28%;font-size:30px;line-height:1;padding:8px 18px 10px;background:#fff;color:#5a3b2e;border:4px solid #5a3b2e;box-shadow:5px 5px 0 rgba(0,0,0,.35);animation:bwBig 1.05s cubic-bezier(.3,1.6,.5,1) forwards;letter-spacing:2px}
.bwBig.bad{background:#ff8aa3;color:#fff}.bwBig.good{background:#ffe08a}.bwBig.lock{background:#ffcf6a}
.bwStage.quake{animation:bwQuake .45s}
.bwDogBig{position:absolute;z-index:9;width:16%;pointer-events:none;transition:left .5s cubic-bezier(.3,1.4,.5,1),top .5s cubic-bezier(.3,1.4,.5,1),width .5s cubic-bezier(.3,1.4,.5,1)}
.bwDogBig .dg{position:relative;filter:drop-shadow(4px 6px 0 rgba(0,0,0,.35))}
.bwDogBig .arm2{position:absolute;z-index:-1;pointer-events:none}
.bwDogBig .arm2 i{position:absolute;inset:0;background:#f3dcb8;border:3px solid #5a3b2e;box-shadow:inset 0 -4px 0 #e2c49a}
.bwDogBig .arm2 .pw{position:absolute;display:block}
.bwDogBig .arm2 .pw svg{display:block;width:100%;height:auto}
.bwDogBig.toOp.grow{left:58%!important;top:6%!important;width:34%}
.bwDogBig.toOp .arm2{right:62%;top:62%;height:16%;width:12%;transition:width .16s cubic-bezier(.4,0,.9,.6)}
.bwDogBig.toOp .arm2 i{border-right:none}
.bwDogBig.toOp .arm2 .pw{right:100%;top:50%;width:44%;min-width:28px;transform:translate(35%,-50%) rotate(-90deg)}
.bwDogBig.toOp.wind .arm2{width:4%}
.bwDogBig.toOp.swing .arm2{width:150%}
.bwDogBig.toMe.grow{left:24%!important;top:6%!important;width:52%}
.bwDogBig.toMe .arm2{left:12%;top:62%;width:16%;height:12%;transition:height .16s cubic-bezier(.4,0,.9,.6)}
.bwDogBig.toMe .arm2 i{border-top:none}
.bwDogBig.toMe .arm2 .pw{left:50%;top:100%;width:150%;transform:translate(-50%,-35%);transition:transform .16s cubic-bezier(.4,0,.9,.6)}
.bwDogBig.toMe.wind .arm2{height:4%}
.bwDogBig.toMe.swing .arm2{height:95%}
.bwDogBig.toMe.swing .arm2 .pw{transform:translate(-50%,-35%) scale(3.2)}
.bwDogBig.grow .dg{animation:bwDogPop .5s cubic-bezier(.3,1.7,.5,1)}
.bwDogBig.wind .dg{transform:translateX(5%) rotate(5deg)}
.bwDogBig.swing .dg{animation:bwDogLunge .3s ease-out forwards}
.bwDogBig.out{transition:opacity .3s,transform .3s;opacity:0;transform:scale(.6)}
.bwSlapMark{position:absolute;pointer-events:none;z-index:4;opacity:.85}
.bwSlapMark.op{left:12%;top:38%;width:22%;transform:rotate(-20deg);animation:bwStamp 1.5s forwards}
.bwSlapMark.me{left:50%;top:40%;width:44%;transform:translate(-50%,-50%) rotate(-15deg);z-index:10;animation:bwStampMe 1.1s forwards}
.bwOppCat.slapped{animation:bwSlapped .7s ease-out}
.bwSpk{position:absolute;left:42%;top:20%;width:16%;z-index:5;animation:bwSpk .8s ease-out forwards}
.bwFloat{position:absolute;left:50%;top:-12%;transform:translateX(-50%);font-size:17px;color:#2f8a52;text-shadow:2px 2px 0 #fff,-1px -1px 0 #fff;z-index:6;animation:bwUp 1.2s forwards;white-space:nowrap;pointer-events:none}
.bwFloat.bad{color:#d0405f}.bwFloat.lock{color:#b87a1a}.bwFloat.good{color:#2f8a52}
.bwTime{position:absolute;left:30%;right:30%;top:40%;height:14px;border:2px solid var(--ln);background:#fff;z-index:8;display:none}
.bwTime.on{display:block}.bwTime i{display:block;height:100%;background:#f28b5a;transition:width .1s linear}.bwTime b{position:absolute;right:-22px;top:-4px;font-weight:400;font-size:13px;color:#fff}
.bwFly{position:absolute;left:50%;bottom:16%;transform:translateX(-50%);z-index:9;background:#fff4c9;border:3px solid var(--ln);box-shadow:2px 2px 0 var(--ln);padding:4px 10px;display:flex;gap:6px;align-items:center;animation:bwFly .6s forwards;white-space:nowrap}
.bwFly.op{bottom:auto;top:30%;animation:bwFlyO 1s forwards}
.bwFly span{width:20px}.bwFly b{font-weight:400;font-size:14px}
.bwAct{display:grid;grid-template-columns:1fr 1fr;gap:8px}.bwAct:empty{display:none}
.bwA{display:flex;align-items:center;gap:8px;padding:6px 8px;border:3px solid var(--ln);box-shadow:3px 3px 0 var(--ln);text-align:left;animation:bwPop .25s}
.bwA svg{width:40px;flex:none}.bwA span{display:flex;flex-direction:column;font-size:17px;line-height:1.2}.bwA small{font-size:11px;opacity:.9}
.bwA.self{background:#7cc7a5;color:#fff!important}.bwA.push{background:#f28ba3;color:#fff!important}
.bwA:active{transform:translate(2px,2px);box-shadow:1px 1px 0 var(--ln)}
.bwCards{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.bwC{background:#fff4c9;border:3px solid var(--ln);box-shadow:2px 2px 0 var(--ln);padding:4px 6px;display:flex;align-items:center;gap:6px;text-align:left;min-height:50px}
.bwC span{width:22px;flex:none}.bwC b{font-weight:400;font-size:14px;display:block}.bwC small{font-size:10.5px;color:#8a6a58;line-height:1.3;display:block}
.bwC.on{background:#ffe08a;transform:translateY(-3px)}
.bwC.empty{background:transparent;border-style:dashed;box-shadow:none;justify-content:center;color:#b8a090}
.bwTip{text-align:center;font-size:12.5px;color:#8a6a58;min-height:16px}
@media (min-width:700px){.bwStage{aspect-ratio:16/11}.bwOpp{width:38%}.bwOppPaws{width:32%}.bwBub{left:63%;right:4%;font-size:15px}.bwHand{width:15%}.bwHand.l{left:30%}.bwHand.r{right:30%}.bwSlot{flex-basis:min(15%,calc(92% / var(--n,3)))}}
@media (min-width:700px) and (max-height:820px){.bwStage{max-height:calc(100vh / var(--z,1) - 200px);min-height:340px}}
@keyframes bwBob{50%{transform:translateY(-3px)}}
@keyframes bwDogPop{0%{transform:scale(.4)}60%{transform:scale(1.2,.9)}100%{transform:none}}
@keyframes bwDogLunge{50%{transform:translateX(-8%) rotate(-8deg) scale(1.05)}100%{transform:rotate(-4deg)}}
@keyframes bwSlapped{0%{transform:none}20%{transform:translateX(-14%) rotate(-16deg)}45%{transform:translateX(-8%) rotate(-10deg)}70%{transform:translateX(3%) rotate(4deg)}100%{transform:none}}
@keyframes bwStamp{0%{opacity:0;transform:rotate(-20deg) scale(1.6)}12%{opacity:.85;transform:rotate(-20deg) scale(1)}70%{opacity:.8}100%{opacity:0}}
@keyframes bwStampMe{0%{opacity:0;transform:translate(-50%,-50%) rotate(-15deg) scale(2)}15%{opacity:.9;transform:translate(-50%,-50%) rotate(-15deg) scale(1)}70%{opacity:.85}100%{opacity:0}}
@keyframes bwLamp{50%{transform:translateX(-50%) rotate(1.5deg)}}
@keyframes bwSway{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg) translateY(-2px)}}
@keyframes bwLean{to{transform:translateY(6%) scale(1.08)}}
@keyframes bwShiver{0%,100%{transform:translateX(0)}50%{transform:translateX(-2.5%)}}
@keyframes bwOuch{0%{transform:none}15%{transform:translateY(-16%) scale(1.12,.9) rotate(-8deg)}35%{transform:translateY(-6%) rotate(8deg)}55%{transform:rotate(-5deg)}75%{transform:rotate(3deg)}100%{transform:none}}
@keyframes bwCheer{0%,100%{transform:none}50%{transform:translateY(-10%) scale(1.04)}}
@keyframes bwEmoIn{0%{transform:scale(0)}100%{transform:none}}
@keyframes bwBlinkDots{50%{opacity:.3}}
@keyframes bwDrip{0%{transform:translateY(0)}100%{transform:translateY(40%);opacity:.4}}
@keyframes bwTense{0%,100%{transform:translateX(0)}25%{transform:translateX(-3%) rotate(-2deg)}75%{transform:translateX(3%) rotate(2deg)}}
@keyframes bwPopUp{0%{transform:translateY(40%) scale(.5)}60%{transform:translateY(-30%) scale(1.25)}100%{transform:none}}
@keyframes bwIdle{50%{bottom:-4%}}
@keyframes bwReach{40%{bottom:14%}100%{bottom:-6%}}
@keyframes bwRed{0%{background:rgba(255,60,90,.3)}100%{background:transparent}}
@keyframes bwGold{0%{background:rgba(255,220,120,.35)}100%{background:transparent}}
@keyframes bwBig{0%{transform:scale(0) rotate(-12deg);opacity:0}25%{transform:scale(1.25) rotate(4deg);opacity:1}45%{transform:scale(1) rotate(0)}80%{opacity:1}100%{transform:translateY(-30px);opacity:0}}
@keyframes bwQuake{0%,100%{transform:none}15%{transform:translate(-6px,3px)}30%{transform:translate(5px,-4px)}45%{transform:translate(-4px,2px)}60%{transform:translate(3px,-2px)}80%{transform:translate(-2px,1px)}}
@keyframes bwSpk{0%{transform:translate(0,0) scale(.4);opacity:1}100%{transform:translate(var(--dx),var(--dy)) scale(1);opacity:0}}
@keyframes bwWob{0%,100%{transform:none}25%{transform:rotate(-12deg) translateY(-6px)}50%{transform:rotate(10deg)}75%{transform:rotate(-6deg)}}
@keyframes bwBoing{0%{transform:scale(.3)}50%{transform:scale(1.25,.85)}75%{transform:scale(.95,1.08)}100%{transform:none}}
@keyframes bwHop{40%{transform:translateY(-14px)}}
@keyframes bwFright{20%{transform:translate(-8px,6px) rotate(-10deg)}60%{transform:translate(-4px,2px) rotate(-4deg)}}
@keyframes bwFrightO{20%{transform:translate(0,-10px) scale(1.06) rotate(8deg)}60%{transform:translate(0,-4px) rotate(-4deg)}}
@keyframes bwUp{0%{opacity:0;transform:translate(-50%,10px)}20%{opacity:1}100%{opacity:0;transform:translate(-50%,-40px)}}
@keyframes bwDrop{0%{transform:none}30%{transform:translateY(-6px) rotate(-15deg)}100%{transform:translateY(30px) rotate(40deg);opacity:0}}
@keyframes bwPop{0%{transform:scale(.7)}60%{transform:scale(1.06)}100%{transform:none}}
@keyframes bwSpin{25%{transform:rotate(45deg) scale(1.2)}50%{transform:rotate(90deg)}75%{transform:rotate(135deg) scale(1.2)}}
@keyframes bwAim{50%{transform:translateY(-8%)}}
@keyframes bwFly{0%{bottom:-10%;opacity:0}40%{opacity:1}100%{bottom:30%;opacity:0}}
@keyframes bwFlyO{0%{top:10%;opacity:0}30%{opacity:1}80%{opacity:1}100%{top:40%;opacity:0}}
@media (prefers-reduced-motion:reduce){.bwRoot *{animation:none!important;transition:none!important}}
`;
if(window.GameArt) window.GameArt.bowl = () => `<span class="gaL" style="left:30%;top:0;width:40%">${bust(OPP[3].art,"smug")}</span><span class="gaL" style="left:4%;bottom:6%;width:30%">${px(BOWL, BOWL_PAL[0])}</span><span class="gaL" style="left:36%;bottom:24%;width:30%;transform:rotate(-12deg)">${px(BOWL, BOWL_PAL[1])}</span><span class="gaL" style="left:40%;bottom:6%;width:20%">${px(FISH, FISH_PAL)}</span><span class="gaL" style="left:68%;bottom:6%;width:30%">${px(BOWL, BOWL_PAL[2])}</span>`;
})();
