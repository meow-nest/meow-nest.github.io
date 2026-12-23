/*! 喵喵小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// 誰偷了小魚乾（喵喵狼人殺）的圖：專屬貓貓 FC（毛色×花紋×脖子×頭上）、角色造型、道具、出局的樣子、夜晚／白天的村莊（12/23）
(function(){
const PX = (rows, pal, cls) => { const w = Math.max(...rows.map(r => r.length)), h = rows.length; let r = "";
  rows.forEach((row, y) => [...row].forEach((c, x) => { if(pal[c]) r += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${pal[c]}"/>`; }));
  return `<svg class="${cls || ""}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">${r}</svg>`; };

// ---- 女巫的毒藥 ----
const GOLD = { O:"#2a1530", G:"#f3c85a", g:"#b8862b", h:"#fff1b8" };
const ORN = PX([ // 角落金色花紋 9x9
  "OOOOOOO..","OhGGGGgO.","OGgOOOOgO","OGO.OGO.O","OGO.OhGO.","OGOOGGO..","OgO.OO...",".Og......","..O......"], GOLD);
const GHOST = PX(["..OOOO..",".OWWWWO.","OWOWWOWO","OWWWWWWO","OWWWWWWO","OWWWWWWO","OWOWWOWO",".O.OO.O."], { O:"#7d7399", W:"#f4f1ff" });
const VILLAGE = (lit) => { // 村莊剪影 120x26
  const W = 120, H = 26, g = Array.from({length:H}, () => Array(W).fill("."));
  let x = 0, seed = 7; const r = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  while(x < W){ const w = 10 + Math.floor(r()*10), h = 8 + Math.floor(r()*10), top = H - h;
    for(let i = 0; i < w && x+i < W; i++) for(let y = top; y < H; y++) g[y][x+i] = "B";
    for(let k = 0; k < Math.ceil(w/2)+1; k++) for(let i = k; i < w-k && x+i < W; i++){ const y = top-1-k; if(y >= 0) g[y][x+i] = "R"; }
    if(r() > .3) for(let yy = top+3; yy < top+5; yy++) for(let xx = x+3; xx < x+5 && xx < W; xx++) g[yy][xx] = lit ? "Y" : "B";
    if(w > 13 && r() > .4) for(let yy = top+3; yy < top+5; yy++) for(let xx = x+w-5; xx < x+w-3 && xx < W; xx++) g[yy][xx] = lit ? "Y" : "B";
    x += w + Math.floor(r()*3); }
  return PX(g.map(r => r.join("")), lit ? { B:"#0c0f24", R:"#12163a", Y:"#ffcf6b" } : { B:"#c98a5a", R:"#b06a44", Y:"#ffe08a" }, "vil"); };
const BIGMOON = PX([
  "....OOOOOO....","..OOYYYYYYOO..",".OYYYYYYYYLYO.",".OYYLLYYYYYYO.","OYYYLLYYYYYYYO","OYYYYYYYYLLYYO","OYYYYYYYYLLYYO","OYYLYYYYYYYYYO",
  "OYYYYYYYYYYYYO",".OYYYYYYLYYYO.",".OYYYYYYYYYYO.","..OOYYYYYYOO..","....OOOOOO...."], { O:"#e8c85a", Y:"#fff2b0", L:"#f2dc8a" });
const BIGSUN = PX([
  "......Y......","..Y...Y...Y..","...Y.....Y...",".....OOO.....","....OYYYO....","YY.OYYHYYO.YY","...OYYYYYO...","....OYYYO....",
  ".....OOO.....","...Y.....Y...","..Y...Y...Y..","......Y......"], { O:"#e89a2e", Y:"#ffd65c", H:"#fff6cf" });

const PROP = {
 fish: PX(["......OOOOO....OO.","...OOOBBBBBOO.OBO.",".OOBBBLLBBBBBOOBBO","OBBKBBBBBBBBBBBBO.","OBBBBBBBBBBBBBOOBO",".OODDDDDDDDDOO.ODO","...OOOOOOOOO....OO"], { O:"#24161f", B:"#c98a4a", L:"#e8b27a", D:"#9a6232", K:"#24161f" }),
 tuna: PX(["..OOOOOOOOOO..",".OSSSSSSSSSSO.","OOOOOOOOOOOOOO","OBBBBBBBBBBBBO","OBWWWWWWWWWWBO","OBWFFFFFWWWWBO","OBWFFFFFFFWWBO","OBWWFFFFFWWWBO","OBWWWWWWWWWWBO","OBBBBBBBBBBBBO","OOOOOOOOOOOOOO",".OSSSSSSSSSSO.","..OOOOOOOOOO.."], { O:"#24161f", S:"#c9cfdc", B:"#3f7ee0", W:"#ffffff", F:"#7cc4f5" }),
 herring: PX(["..g...g...g...",".g...g...g....","..OOOOOOOOOO..",".OSSSSSSSSSSO.","OOOOOOOOOOOOOO","OGGGGGGGGGGGGO","OGYYYYYYYYYYGO","OGYKKYYYYKKYGO","OGYYYYYYYYYYGO","OGYYYKKKKYYYGO","OGGGGGGGGGGGGO","OOOOOOOOOOOOOO",".OSSSSSSSSSSO.","..OOOOOOOOOO.."], { O:"#24161f", S:"#c9cfdc", G:"#5fae4a", Y:"#d9f5c9", K:"#3a7a30", g:"#8fd66a" }),
 box: PX(["OO..................OO","OEO................OEO",".OEOOOOOOOOOOOOOOOOEO.","..OTTTTTTTTTTTTTTTTO..","..OBBBBBBBBBBBBBBBBO..","..OBBBBBBBBBBBBBBBBO..","..OBBBBBBDDDDBBBBBBO..","..OBBBBBBBBBBBBBBBBO..","..OBBBBBBBBBBBBBBBBO..","..OBBBBBBBBBBBBBBBBO..","..OOOOOOOOOOOOOOOOOO.."], { O:"#24161f", E:"#e6b66e", T:"#c58844", B:"#d9a15a", D:"#a8723a" }),
};
PROP.bone = PX(["..........O....","OO.......OBO...","OBO.O.O.OBBO.O.","OBBOBOBOBBBBOBO","OBBBBBBBBBBBBBO","OBBOBOBOBBBBOBO","OBO.O.O.OBBO.O.","OO.......OBO...","..........O...."], { O:"#24161f", B:"#f4ecdc" });
PROP.bag = PX(["...OOOOOO...","..OWWWWWWO..",".OWWOOOOWWO.","OWWWWWWWWWWO","OWWWBBBBWWWO","OWWBLLBBBWWO","OWWBBBBBBWWO","OWWWWWWWWWWO",".OOOOOOOOOO."], { O:"#24161f", W:"#e8dcc8", B:"#c9b49a", L:"#ddd0bc" });
PROP.drop = PX(["..O..",".OBO.","OBBLO","OBBBO",".OOO."], { O:"#24161f", B:"#7cc8ff", L:"#d6efff" });
PROP.growl = PX(["O..OO..OO..O",".OO..OO..OO."], { O:"#ffe08a" });
PROP.cloud = PX([
 "........OOOO.............",
 ".....OOOGGGGOO..OOOO.....",
 "....OGGGLLGGGGOOGGGGO....",
 "..OOGGLLGGGGGGGGLLGGGOO..",
 ".OGGGGGGGGGDGGGGGGGGGGGO.",
 "OGGLGGGGGDDGGGGGGGDGGLGGO",
 "OGGGGGGGGGGGGGGDDGGGGGGGO",
 ".OGGGDGGGGGGGGGGGGGGGGGO.",
 "..OOGGGGGGOOOGGGGGGGOOO..",
 "....OOOOOO...OOOOOOO....."], { O:"#2f5a2a", G:"#8fd66a", L:"#c9ffb0", D:"#5fae4a" });
PROP.canopen = PX(["....OOOOOO....","...OSSSSSSO...","..OOOOOOOOOO..","OOOOOOOOOOOOOO","OGGGGGGGGGGGGO","OGYYYYYYYYYYGO","OGYKKYYYYKKYGO","OGYYYYYYYYYYGO","OGGGGGGGGGGGGO","OOOOOOOOOOOOOO"], { O:"#24161f", S:"#c9cfdc", G:"#5fae4a", Y:"#d9f5c9", K:"#3a7a30" });
PROP.swirl = PX([".OOO.","O...O","O.O.O","O..O.",".OO.."], { O:"#8fd66a" });
PROP.boxbig = PX([
 "OO..........................OO",
 "OEOO......................OOEO",
 ".OEEOO..................OOEEO.",
 "..OEEEOOOOOOOOOOOOOOOOOOEEEO..",
 "...OTTTTTTTTTTTTTTTTTTTTTTO...",
 "...OBBBBBBBBBBBBBBBBBBBBBBO...",
 "...OBBBBBBBBBBBBBBBBBBBBBBO...",
 "...OBBBBBBBBBPPPPBBBBBBBBBO...",
 "...OBBBBBBBBBPPPPBBBBBBBBBO...",
 "...OBBBBBBBBBBBBBBBBBBBBBBO...",
 "...OBBBBBBBBBBBBBBBBBBBBBBO...",
 "...ODDDDDDDDDDDDDDDDDDDDDDO...",
 "...OOOOOOOOOOOOOOOOOOOOOOOO..."], { O:"#24161f", E:"#e6b66e", T:"#c58844", B:"#d9a15a", D:"#b8803e", P:"#f4ecdc" });
PROP.tape = PX(["OOOOOOOOOOOOOO","OYYYYYYYYYYYYO","OOOOOOOOOOOOOO"], { O:"#24161f", Y:"#e9e0c8" });
PROP.paw = PX([".OO.OO.","OBBOBBO",".OOOOO.","OBBBBBO","OBBBBBO",".OOOOO."], { O:"#24161f", B:"#ffffff" });

// ---------- 專屬貓貓 ----------
const FC = (function(){

const W = 30, H = 30;
const FUR = {
  orange: { n:"橘色", F:"#f4a35b", S:"#d9803a", L:"#ffc58a" },
  cream:  { n:"奶油色", F:"#fbe7c6", S:"#e6c79a", L:"#fff6e4" },
  gray:   { n:"灰色", F:"#9aa0b4", S:"#7a7f96", L:"#bcc1d2" },
  black:  { n:"黑色", F:"#3b3542", S:"#28232e", L:"#57505f" },
  white:  { n:"白色", F:"#ffffff", S:"#dde2ec", L:"#ffffff" },
  brown:  { n:"咖啡色", F:"#a8744e", S:"#87573a", L:"#c79470" },
};
const PAT = { none:"", tabby:"虎斑", calico:"三花", tux:"賓士", sock:"白手套" };
const NECK = {
  none:  { n:"" },
  bell:  { n:"鈴鐺項圈" },
  scarf: { n:"藍色圍巾" },
  bow:   { n:"紅色蝴蝶結" },
  leaf:  { n:"葉子領巾" },
};
const HEAD = { none:{ n:"" }, flower:{ n:"頭上的花" }, beret:{ n:"貝雷帽" }, ribbon:{ n:"粉紅髮帶" }, sprout:{ n:"頭上的小芽" } };

const inE = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
const inT = (px, py, a, b, c) => { const s = (p1, p2, p3) => (p1[0] - p3[0]) * (p2[1] - p3[1]) - (p2[0] - p3[0]) * (p1[1] - p3[1]);
  const d1 = s([px, py], a, b), d2 = s([px, py], b, c), d3 = s([px, py], c, a); return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)); };

// 姿勢：sit 坐著（一般）、flat 餓扁趴著、belly 翻肚
function shape(pose){
  const g = Array.from({ length: H }, () => Array(W).fill(""));
  const set = (x, y, v) => { if(x >= 0 && y >= 0 && x < W && y < H) g[y][x] = v; };
  const P = (x, y) => [x + .5, y + .5];
  if(pose === "sit"){
    for(let y = 0; y < H; y++) for(let x = 0; x < W; x++){ const [px, py] = P(x, y);
      if(inE(px, py, 15, 23.5, 8, 6.5) && py > 16) set(x, y, "B");                                   // 身體
      if(inE(px, py, 23.5, 25.5, 4.5, 2.2) || inE(px, py, 26.5, 22.5, 1.8, 3.5)) set(x, y, "T");      // 尾巴
      if(inE(px, py, 15, 12, 11, 7.6)) set(x, y, "H");                                                // 頭
      if(inT(px, py, [4.2, 9], [6.5, 1.2], [12, 6]) || inT(px, py, [25.8, 9], [23.5, 1.2], [18, 6])) set(x, y, "H"); // 耳朵
      if(inT(px, py, [6.2, 7], [7.2, 3.2], [10.2, 6]) || inT(px, py, [23.8, 7], [22.8, 3.2], [19.8, 6])) set(x, y, "E");
      if(inE(px, py, 11.5, 28.3, 2.4, 1.4) || inE(px, py, 18.5, 28.3, 2.4, 1.4)) set(x, y, "K");      // 前腳
    }
  } else {   // 趴著：頭貼地、身體往右長
    for(let y = 0; y < H; y++) for(let x = 0; x < W; x++){ const [px, py] = P(x, y);
      if(inE(px, py, 18, 24, 10.5, 4.6)) set(x, y, "B");
      if(inE(px, py, 28, 22, 1.6, 3)) set(x, y, "T");
      if(inE(px, py, 11, 21, 9.5, 6.6)) set(x, y, "H");
      if(inT(px, py, [2.6, 18], [4, 11], [8.6, 15]) || inT(px, py, [19.4, 18], [18, 11], [13.4, 15])) set(x, y, "H");
      if(inT(px, py, [4.4, 16.4], [5, 13.6], [7.4, 15.4]) || inT(px, py, [17.6, 16.4], [17, 13.6], [14.6, 15.4])) set(x, y, "E");
      if(pose === "stiff"){ if(inE(px, py, 23.5, 17.4, 1.5, 2.6) || inE(px, py, 27.2, 18, 1.5, 2.4)) set(x, y, "K"); }
      else if(inE(px, py, 6.5, 28, 2.6, 1.3) || inE(px, py, 14.5, 28, 2.6, 1.3)) set(x, y, "K");
    }
  }
  return g;
}
// 表情：在臉上的位置畫眼睛、鼻子、嘴
const FACE = {
  normal: { eye: ["KKH","KKK","KKK"], mouth: [".M.M."] },
  happy:  { eye: ["...","K.K",".K."].map(r => r), up: true, mouth: [".MMM."] },
  sus:    { eye: ["OOO","KKK","..."], mouth: ["..MM."] },
  shock:  { eye: ["HKH","KKK","KKK"], mouth: ["..O..","..O.."] },
  cry:    { eye: ["KKH","KKK","CCC"], mouth: [".MMM."], tear: true },
  sleep:  { eye: ["...","...","KKK"], mouth: ["..M.."] },
  dizzy:  { eye: ["KKK","K.K","KKK"], mouth: [".MMM.","..R.."] },
  ko:     { eye: ["K.K",".K.","K.K"], mouth: ["MMMMM","..R.."] },
  weak:   { eye: ["...","KKK","CCC"], mouth: ["..O.."], tear: true },
  angry:  { eye: ["O..","KKK","KKK"], mouth: [".MMM."], brow: true },
  thief:  { eye: ["HHK","HKK","..."], mouth: ["..MMM"] },
};
function draw(o){
  o = Object.assign({ fur:"orange", pat:"none", neck:"none", head:"none", face:"normal", pose:"sit" }, o);
  const fu = FUR[o.fur] || FUR.orange, g = shape(o.pose === "sit" ? "sit" : o.pose === "stiff" ? "stiff" : "flat");
  const col = Array.from({ length: H }, () => Array(W).fill(null));
  const SIT = o.pose === "sit";
  const hc = SIT ? [15, 12] : [11, 21];   // 臉的中心
  // 底色＋光影：左上亮、右下暗
  for(let y = 0; y < H; y++) for(let x = 0; x < W; x++){ const v = g[y][x]; if(!v) continue;
    let c = fu.F;
    if(v === "E") c = "#ffb3c2";
    const lt = (g[y - 1] || [])[x] === "" || (g[y][x - 1] === ""), dk = (g[y + 1] || [])[x] === "" || g[y][x + 1] === "";
    if(v !== "E"){ if(dk) c = fu.S; else if(lt && v === "H") c = fu.L; }
    if(v === "B" && SIT){ if(x >= 12 && x <= 17 && y >= 18 && y <= 26 && inE(x + .5, y + .5, 15, 22.5, 3.8, 5)) c = o.fur === "white" ? "#f4f6fb" : (o.pat === "tux" || o.pat === "sock" || o.fur === "cream" ? "#ffffff" : fu.L); }
    if(v === "K") c = (o.pat === "sock" || o.pat === "tux") ? "#ffffff" : fu.L;
    col[y][x] = c; }
  // 花紋
  const pt = (x, y, c) => { if(g[y] && g[y][x] && g[y][x] !== "E") col[y][x] = c; };
  if(o.pat === "tabby"){ const d = fu.S; if(SIT){ [[13,5],[13,6],[15,5],[15,6],[15,7],[17,5],[17,6],[5,11],[6,11],[24,11],[25,11],[5,13],[24,13],[9,19],[10,20],[20,19],[19,20],[24,25],[26,22]].forEach(([x,y]) => pt(x, y, d)); }
    else [[9,15],[9,16],[11,15],[11,16],[11,17],[13,15],[13,16],[22,21],[22,22],[25,21],[25,22],[19,21]].forEach(([x,y]) => pt(x, y, d)); }
  if(o.pat === "calico"){ const A = "#f2a65a", B2 = "#3b3542";
    for(let y = 0; y < H; y++) for(let x = 0; x < W; x++) if(g[y][x] === "H" || g[y][x] === "B" || g[y][x] === "T"){
      if(SIT && (inE(x, y, 7, 7, 4, 3.6) || inE(x, y, 21, 25, 3, 3))) pt(x, y, A);
      if(SIT && (inE(x, y, 23, 6, 3.4, 3.4) || inE(x, y, 25, 24, 2.6, 2.6))) pt(x, y, B2);
      if(!SIT && (inE(x, y, 6, 17, 3.6, 3) || inE(x, y, 22, 22, 3, 2.4))) pt(x, y, A);
      if(!SIT && inE(x, y, 17, 17, 3, 3)) pt(x, y, B2); } }
  if(o.pat === "tux" && SIT) for(let y = 12; y < 18; y++) for(let x = 11; x < 20; x++) if(inE(x + .5, y + .5, 15, 16.2, 4.2, 3.2) && g[y][x] === "H") col[y][x] = "#ffffff";
  // 臉
  const f = FACE[o.face] || FACE.normal, ex = SIT ? [8, 19] : [5, 14], ey = SIT ? 10 : 19;
  const KC = { K:"#24161f", H:"#ffffff", O:"#24161f", C:"#7cc8ff" };
  ex.forEach(x0 => f.eye.forEach((row, j) => [...row].forEach((c, i) => { if(c !== ".") col[ey + j][x0 + i] = KC[c] || c; })));
  if(f.brow) ex.forEach((x0, k) => { col[ey - 1][x0 + (k ? 2 : 0)] = "#24161f"; col[ey - 2][x0 + (k ? 3 : -1)] = "#24161f"; });
  const nx = SIT ? 14 : 9, ny = SIT ? 14 : 22;
  col[ny][nx] = "#ff7f93"; col[ny][nx + 1] = "#ff7f93";
  f.mouth.forEach((row, j) => [...row].forEach((c, i) => { if(c !== ".") col[ny + 1 + j][nx - 2 + i] = c === "R" ? "#ff7f93" : c === "O" ? "#5a2030" : "#a3505c"; }));
  // 腮紅
  [[ex[0] - 2, ey + 3], [ex[0] - 1, ey + 3], [ex[1] + 3, ey + 3], [ex[1] + 4, ey + 3]].forEach(([x, y]) => { if(g[y] && g[y][x]) col[y][x] = "#ffb0c0"; });
  if(f.tear){ col[ey + 3][ex[0] + 1] = "#7cc8ff"; col[ey + 4][ex[0] + 1] = "#7cc8ff"; col[ey + 3][ex[1] + 1] = "#7cc8ff"; }
  // 鬍鬚
  if(SIT) [[2, 13], [3, 13], [2, 15], [3, 14], [26, 13], [27, 13], [26, 14], [27, 15]].forEach(([x, y]) => { if(!g[y][x]) col[y][x] = "#00000000"; });
  // 脖子配件
  const NK = SIT ? 18 : 25;
  if(SIT && o.neck !== "none"){
    if(o.neck === "bell"){ for(let x = 9; x <= 21; x++) if(g[NK][x]) col[NK][x] = "#e0465a"; [[14,19,"#f3c85a"],[15,19,"#f3c85a"],[14,20,"#c99a2e"],[15,20,"#fff1b8"],[13,19,"#24161f"],[16,19,"#24161f"],[14,21,"#24161f"],[15,21,"#24161f"],[13,20,"#24161f"],[16,20,"#24161f"]].forEach(([x,y,c]) => col[y][x] = c); }
    if(o.neck === "scarf"){ for(let x = 8; x <= 22; x++){ if(g[NK][x]) col[NK][x] = "#4f8be0"; if(g[NK + 1][x]) col[NK + 1][x] = "#3a6dc0"; } [[19,20],[20,20],[19,21],[20,21],[19,22],[20,22],[20,23]].forEach(([x,y]) => col[y][x] = "#4f8be0"); [[21,20],[21,21],[21,22],[21,23],[20,24],[19,23]].forEach(([x,y]) => col[y][x] = "#24161f"); }
    if(o.neck === "bow"){ [[11,18],[12,18],[11,19],[12,19],[11,20],[18,18],[19,18],[18,19],[19,19],[19,20]].forEach(([x,y]) => col[y][x] = "#ff4f6a"); [[13,19],[17,19]].forEach(([x,y]) => col[y][x] = "#c42a46"); [[14,18],[15,18],[16,18],[14,19],[15,19],[16,19]].forEach(([x,y]) => col[y][x] = "#ff7f93"); [[10,18],[10,19],[10,20],[11,21],[12,20],[13,20],[17,20],[18,20],[19,21],[20,20],[20,19],[20,18],[13,18],[17,18],[14,20],[15,20],[16,20]].forEach(([x,y]) => col[y][x] = "#24161f"); }
    if(o.neck === "leaf"){ for(let x = 9; x <= 21; x++) if(g[NK][x]) col[NK][x] = "#4fb36a"; [[13,19],[14,19],[15,19],[16,19],[14,20],[15,20],[15,21]].forEach(([x,y]) => col[y][x] = "#6fd38a"); [[14,19],[15,20]].forEach(([x,y]) => col[y][x] = "#3a8f52"); }
  }
  // 外框（自動）
  const out = Array.from({ length: H + 6 }, () => Array(W).fill(null));
  for(let y = 0; y < H; y++) for(let x = 0; x < W; x++) out[y + 6][x] = col[y][x];
  const isF = (x, y) => y >= 0 && y < H + 6 && x >= 0 && x < W && out[y][x] && out[y][x] !== "#24161fOUT";
  const O = "#24161f";
  const base = out.map(r => r.slice());
  for(let y = 0; y < H + 6; y++) for(let x = 0; x < W; x++) if(!base[y][x]){
    if([[1,0],[-1,0],[0,1],[0,-1]].some(([dx, dy]) => base[y + dy] && base[y + dy][x + dx] && base[y + dy][x + dx] !== "#00000000")) out[y][x] = O; }
  // 頭和身體之間的下巴線、前腳分開
  if(SIT){ for(let x = 0; x < W; x++){ for(let y = 6; y < H + 5; y++){ const a = g[y - 6] && g[y - 6][x], b = g[y - 5] && g[y - 5][x]; if(a === "H" && (b === "B") && (x < 11 || x > 19)) out[y + 1][x] = O; } }
    [[15, 34], [15, 35]].forEach(([x, y]) => { if(out[y]) out[y][x] = O; }); }
  // 頭上配件
  const hy = 6;
  const put = (pts, c) => pts.forEach(([x, y]) => { if(out[y + hy] !== undefined) out[y + hy][x] = c; });
  if(SIT && o.head === "flower"){ put([[20,5],[22,5],[21,4],[21,6]], "#ff7aa8"); put([[21,5]], "#ffd65c"); put([[19,5],[23,5],[21,3],[21,7],[20,4],[22,4],[20,6],[22,6]], O); }
  if(SIT && o.head === "sprout"){ put([[15,3],[15,4],[15,5]], "#4fb36a"); put([[13,2],[14,2],[16,1],[17,1],[17,2]], "#6fd38a"); put([[12,2],[13,1],[14,1],[15,2],[16,0],[17,0],[18,1],[18,2],[14,3],[16,3],[14,4],[16,4],[14,5],[16,5],[16,2]], O); }
  if(SIT && o.head === "ribbon"){ const R = [[8,8],[9,7],[9,8],[9,9],[10,8],[11,8],[11,9]].map(([x,y]) => [x - 1, y - 3]); put(R, "#ff8fc0"); put([[9,5]], "#ff5aa0"); put([[7,8],[8,7],[8,9],[9,6],[9,10],[10,7],[10,9],[11,7],[11,10],[12,8],[12,9]].map(([x,y]) => [x - 1, y - 3]), O); }
  if(SIT && o.head === "beret"){ for(let y = 0; y <= 6; y++) for(let x = 6; x <= 24; x++){ const inn = inE(x + .5, y + .5, 15, 4.6, 7.8, 2.6), edge = !inn && inE(x + .5, y + .5, 15, 4.6, 8.9, 3.6);
      if(inn) out[y + hy][x] = y < 4 ? "#5f7fc8" : "#3f5fa8"; else if(edge && y <= 6) out[y + hy][x] = O; }
    put([[15,1],[15,0]], O); put([[15,1]], "#3f5fa8"); }
  if(o.pose === "stiff"){ [[23,20],[24,20],[27,21],[28,21]].forEach(([x,y]) => { if(out[y] && out[y][x]) out[y][x] = "#ffb3c2"; }); }
  // 角色造型
  const P2 = (pts, c) => pts.forEach(([x, y]) => { if(out[y] && x >= 0 && x < W) out[y][x] = c; });
  const rect = (x0, y0, w, h, c) => { for(let y = y0; y < y0 + h; y++) for(let x = x0; x < x0 + w; x++) if(out[y] && x >= 0 && x < W) out[y][x] = c; };
  const box = (x0, y0, w, h, fill, edge) => { rect(x0, y0, w, h, edge); rect(x0 + 1, y0 + 1, w - 2, h - 2, fill); };
  if(o.role === "thief" && SIT){ // 黑色眼罩＋叼小魚乾
    for(let y = 15; y <= 18; y++) for(let x = 4; x <= 26; x++){ const v = out[y][x]; if(v && v !== O && !["#24161f","#ffffff"].includes(v)) out[y][x] = "#2a2433"; }
    P2([[3,16],[3,17],[2,18],[1,19],[2,19]], "#2a2433");
    P2([[16,21],[17,21],[18,21],[19,21],[20,21],[21,20],[21,22],[22,19],[22,23]], O); P2([[17,22],[18,22],[19,22],[20,22]], O);
    P2([[16,22]], O); rect(17, 21, 4, 1, "#9fd0f5"); P2([[18,21]], "#d6efff"); P2([[21,21]], "#7cc4f5"); P2([[16,21]], O); }
  if(o.role === "sniff" && SIT){ // 偵探帽＋放大鏡
    for(let y = 3; y <= 9; y++) for(let x = 6; x <= 24; x++){ const inn = inE(x + .5, y + .5, 15, 8.4, 7.6, 3), ed = !inn && inE(x + .5, y + .5, 15, 8.4, 8.8, 4);
      if(inn) out[y][x] = y < 7 ? "#b0784a" : "#8a5a36"; else if(ed && y <= 9) out[y][x] = O; }
    rect(6, 9, 19, 1, O); rect(7, 8, 17, 1, "#6e4528"); P2([[11,6],[13,5],[17,5],[19,6]], "#c99060");
    box(22, 22, 6, 6, "#d6efff", O); P2([[23,23],[24,23]], "#ffffff"); P2([[21,28],[20,29],[19,30]], "#8a5a36"); P2([[22,28],[21,29],[20,30],[18,30],[19,31]], O); }
  if(o.role === "can" && SIT){ // 抱著兩個罐頭
    box(9, 26, 6, 6, "#4f8be0", O); rect(10, 27, 4, 1, "#d6efff"); rect(10, 29, 4, 1, "#ffffff"); P2([[11,29],[12,29]], "#7cc4f5");
    box(15, 26, 6, 6, "#6fbf5a", O); rect(16, 27, 4, 1, "#d9f5c9"); P2([[17,29],[18,29]], "#3a7a30"); P2([[16,24],[18,23],[17,22],[19,24]], "#9fe08a"); }
  if(o.role === "puff" && SIT){ // 炸毛：外框長出尖尖的毛
    const spikes = [[3,12],[2,14],[3,16],[2,18],[27,12],[28,14],[27,16],[28,18],[6,24],[5,26],[24,24],[25,26],[10,6],[14,5],[18,6],[29,22],[29,26]];
    spikes.forEach(([x, y]) => { P2([[x, y]], O); }); P2([[4,13],[3,15],[4,17],[26,13],[27,15],[26,17]], fu.F); }
  if(o.role === "watch" && SIT){ // 睡帽＋提燈
    for(let y = 1; y <= 10; y++) for(let x = 7; x <= 23; x++){ const t = (y - 1) / 9, half = 2 + t * 7.5, cx = 13 + (1 - t) * 6; if(Math.abs(x + .5 - cx) <= half) out[y][x] = Math.abs(x + .5 - cx) > half - 1 || y === 1 ? O : (y > 8 ? "#ffffff" : "#3f4fa8"); }
    rect(6, 10, 19, 1, O); rect(7, 9, 17, 1, "#ffffff"); P2([[19,1],[20,1],[19,0],[20,2],[21,1]], "#ffffff"); P2([[18,1],[19,2],[21,0],[21,2],[22,1],[20,0]], O); P2([[11,5],[15,6]], "#ffe08a");
    box(23, 23, 6, 8, "#ffc23d", O); P2([[25,25],[26,25],[25,26]], "#fff6cf"); P2([[25,22],[26,22],[25,21],[26,21]], O); }
  if(o.role === "dizzy" && SIT){ // 呆呆貓：坐在紙箱裡
    box(4, 25, 23, 11, "#d9a15a", O); rect(5, 26, 21, 2, "#c58844"); P2([[3,24],[2,23],[1,22],[28,24],[29,23]], O); P2([[4,24],[3,23],[27,24],[28,23]], "#e6b66e"); rect(13, 29, 5, 1, "#a8723a"); }
  if(o.role === "good" && SIT){ P2([[13,8],[14,8],[16,8],[17,8]], "#ff8fc0"); P2([[15,8]], "#ff5aa0"); P2([[12,8],[13,7],[14,7],[16,7],[17,7],[18,8],[13,9],[14,9],[16,9],[17,9]], O); }
  if(o.out === "box" && SIT){ box(3, 23, 25, 13, "#d9a15a", O); rect(4, 24, 23, 2, "#c58844"); P2([[2,22],[1,21],[0,20],[29,22]], O); P2([[3,22],[2,21],[28,22]], "#e6b66e"); rect(10, 30, 11, 1, "#a8723a"); }
  if(o.out === "stink"){ [[3,8],[4,7],[5,8],[6,7],[22,6],[23,5],[24,6],[25,5],[12,4],[13,3],[14,4]].forEach(([x, y]) => P2([[x, y + 6]], "#8fd66a")); [[4,9],[6,9],[23,7],[25,7],[13,5]].forEach(([x, y]) => P2([[x, y + 6]], "#5fae4a")); }
  if(o.out === "hungry"){ P2([[24,11],[25,10],[26,11],[27,10]], "#ffffff"); P2([[22,13],[23,13]], "#ffffff"); }
  return out;
}
function svg(o, cls){
  const g = draw(o); let r = "";
  g.forEach((row, y) => row.forEach((c, x) => { if(c && c !== "#00000000") r += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${c}"/>`; }));
  return `<svg class="${cls || ""}" viewBox="0 3 ${W} ${H + 3}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">${r}</svg>`;
}

return { FUR, PAT, NECK, HEAD, FACE, svg, draw };
})();
window.WolfArt = { PX, GOLD, ORN, GHOST, VILLAGE, BIGMOON, BIGSUN, PROP, FC };
})();
