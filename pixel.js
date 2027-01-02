/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// 效能：把一格一格的像素方塊合併成「每個顏色一個形狀」，畫面元素少很多、手機比較不會卡（外觀完全一樣）
const pxC = (function(){
  const cache = new Map(), RE = /<rect x="(-?[\d.]+)" y="(-?[\d.]+)" width="1\.02" height="1\.02" fill="([^"]+)"\/>/g;
  return function(r){
    if(!r || r.length < 200) return r;
    const hit = cache.get(r); if(hit) return hit;
    const by = new Map(), seen = new Set(), order = []; let m, dup = false;
    const rest = r.replace(RE, (_, x, y, c) => { const k = x + "," + y; if(seen.has(k)) dup = true; seen.add(k);
      if(!by.has(c)){ by.set(c, new Map()); order.push(c); } const rows = by.get(c); (rows.get(y) || rows.set(y, []).get(y)).push(+x); return ""; });
    if(dup) return r;   // 有重疊的就照原本的畫，保證外觀不變
    let out = "";
    for(const c of order){ let d = ""; for(const [y, xs] of by.get(c)){ xs.sort((a, b) => a - b); let s = xs[0], p = xs[0];
        for(let i = 1; i <= xs.length; i++){ const x = xs[i]; if(x === p + 1){ p = x; continue; } d += `M${s} ${y}h${p - s + 1.02}v1.02h-${p - s + 1.02}z`; s = p = x; } }
      out += `<path d="${d}" fill="${c}"/>`; }
    out += rest;
    if(cache.size > 600) cache.clear(); cache.set(r, out); return out;
  };
})();
// Pixel art engine & sprites (shared by the app and all games)
function pix(rows, pal, opt={}){
  const w = Math.max(...rows.map(r=>r.length)), h = rows.length;
  const pad = opt.pad ?? 2;
  let r = '';
  rows.forEach((row,y)=>[...row].forEach((c,x)=>{ const col = pal[c]; if(col) r += `<rect x="${x+pad}" y="${y+pad}" width="1.02" height="1.02" fill="${col}"/>`; }));
  const W = w+pad*2, H = h+pad*2, S = Math.max(W,H);
  const bg = opt.bg ? `<rect x="${-(S-W)/2}" y="${-(S-H)/2}" width="${S}" height="${S}" fill="${opt.bg}"/>` : '';
  return `<svg viewBox="${-(S-W)/2} ${-(S-H)/2} ${S} ${S}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">${bg}${pxC(r)}</svg>`;
}
function setEyes(rows, kind){
  rows = rows.map(r=>[...r]);
  const put=(x,y,c)=>{ rows[y][x]=c; };
  const L=5, R=15, Y=6; // eye left-top corners in SIT sprite (2x2)
  for(const ex of [L,R]){
    for(const [dx,dy] of [[0,0],[1,0],[0,1],[1,1],[2,0],[2,1],[-1,0],[-1,1]]) if(rows[Y+dy][ex+dx]==='E'||rows[Y+dy][ex+dx]==='H') put(ex+dx,Y+dy,'Y');
    if(kind==='normal'){ put(ex,Y,'E'); put(ex+1,Y,'H'); put(ex,Y+1,'E'); put(ex+1,Y+1,'E'); }
    if(kind==='happy'){ put(ex,Y,'E'); put(ex+1,Y,'E'); put(ex-1,Y+1,'E'); put(ex+2,Y+1,'E'); }
    if(kind==='sleep'){ put(ex-1,Y+1,'E'); put(ex,Y+1,'E'); put(ex+1,Y+1,'E'); put(ex+2,Y+1,'E'); }
    if(kind==='love'){ put(ex-1,Y,'K'); put(ex+1,Y,'K'); put(ex-1,Y+1,'K'); put(ex,Y+1,'K'); put(ex+1,Y+1,'K'); put(ex,Y,'Y'); put(ex,Y+2,'K'); }
    if(kind==='angry'){ if(ex===L){ put(ex-1,Y,'E'); put(ex,Y,'E'); put(ex+1,Y+1,'E'); put(ex+2,Y+1,'E'); } else { put(ex-1,Y+1,'E'); put(ex,Y+1,'E'); put(ex+1,Y,'E'); put(ex+2,Y,'E'); } }
    if(kind==='cry'){ put(ex-1,Y,'E'); put(ex,Y+1,'E'); put(ex+1,Y+1,'E'); put(ex+2,Y,'E'); put(ex,Y+2,'T'); put(ex+1,Y+2,'T'); }
    if(kind==='surprised'){ put(ex,Y,'E'); put(ex+1,Y,'E'); put(ex,Y+1,'E'); put(ex+1,Y+1,'E'); put(ex-1,Y,'Y'); }
  }
  return rows.map(r=>r.join(''));
}

// 20-wide sitting cat with shading
const SIT = [
"....O..........O....",
"...OPO........OPO...",
"...OPPO......OPPO...",
"..OYYYYOOOOOOYYYYO..",
"..OYYYYYSYYSYYYYYO..",
".OYYYYYYYSSYYYYYYYO.",
".OYYYEHYYYYYYYYEHYYO",
".OYYYEEYYYYYYYYEEYYO",
".OYBBYYYYYNNYYYYBBYO",
".OYYYYYYYYMMYYYYYYYO",
"..OYYYYYYYYYYYYYYYO.",
"...OOYYYYYYYYYYYOO..",
"....OYYWWWWWWWYYO...",
"...OYYWWWWWWWWWYYO.OO",
"...OSYWWWWWWWWWYSOOYO",
"...OYYWWWWWWWWWYYOSYO",
"...OSYYWWWWWWWYYSOYO.",
"...ODYYYYYYYYYYYDOO..",
"...OWWDOOOOOOODWWO...",
"....OOO.......OOO....",
];
// fix ragged widths
const sit = SIT.map(r=>r.padEnd(21,'.'));

const PAL = {
  orange: {O:'#5a3b2e',Y:'#f2b06a',S:'#d98546',D:'#d99858',P:'#f2a1ae',E:'#2b1d18',H:'#ffffff',B:'#f59aa6',N:'#e8798a',M:'#5a3b2e',W:'#fff1df',K:'#ec5f7e',T:'#7fc4ff'},
  white:  {O:'#5b5566',Y:'#fbf8f4',S:'#a9a4b6',D:'#e3ddd6',P:'#f2a1ae',E:'#2b2630',H:'#ffffff',B:'#f7b0bb',N:'#e8798a',M:'#5b5566',W:'#ffffff',K:'#ec5f7e',T:'#7fc4ff'},
  black:  {O:'#1d1a22',Y:'#3a3542',S:'#2c2833',D:'#2f2a36',P:'#e89aa8',E:'#f5d36b',H:'#fff6c8',B:'#c9707f',N:'#e8798a',M:'#9a92a8',W:'#5a5363',K:'#ec5f7e',T:'#7fc4ff'},
  calico: {O:'#5a3b2e',Y:'#fffaf2',S:'#e59a4f',D:'#3e3434',P:'#f2a1ae',E:'#2b1d18',H:'#ffffff',B:'#f59aa6',N:'#e8798a',M:'#5a3b2e',W:'#ffffff',K:'#ec5f7e',T:'#7fc4ff'},
  star:   {O:'#5a3b2e',Y:'#ead6b8',S:'#b98d62',D:'#d4b994',P:'#f2a1ae',E:'#2b1d18',H:'#ffffff',B:'#f59aa6',N:'#e8798a',M:'#5a3b2e',W:'#fff8ee',K:'#ec5f7e',T:'#7fc4ff',G:'#231c1f',L:'#f4f9ff'},
  pj:     {O:'#5a4a63',Y:'#fff4e6',S:'#f0d9c2',D:'#e9d3bd',P:'#f6b2bf',E:'#2b1d18',H:'#ffffff',B:'#f7a8b8',N:'#e8798a',M:'#5a4a63',W:'#fff8ee',K:'#ec5f7e',T:'#7fc4ff',J:'#a9c6f2',I:'#ffffff',Q:'#ffe27a',U:'#ffd35c'},
  gray:   {O:'#4a4f60',Y:'#a7aec2',S:'#868da3',D:'#9097ab',P:'#f2b1bc',E:'#232631',H:'#ffffff',B:'#f0a5b2',N:'#e8798a',M:'#4a4f60',W:'#e9ecf3',K:'#ec5f7e',T:'#7fc4ff'},
};
const soft = p => Object.assign({}, p, {O: p.D});      // no-outline soft version
const gb = {O:'#0f380f',Y:'#8bac0f',S:'#306230',D:'#306230',P:'#9bbc0f',E:'#0f380f',H:'#9bbc0f',B:'#306230',N:'#0f380f',M:'#0f380f',W:'#9bbc0f',K:'#0f380f',T:'#7fc4ff'};

// calico patches: recolor some Y as S/D in head & body
// 博士貓（id 還是 star）：大大的黑色圓框眼鏡
function starMark(rows){
  rows = rows.map(r=>[...r]);
  const at=(x,y)=>rows[y] && rows[y][x];
  const put=(x,y,c)=>{ if(at(x,y)!==undefined && at(x,y)!=='.' && at(x,y)!=='O') rows[y][x]=c; };
  for(const L of [3,13]){ for(let x=L+1;x<=L+4;x++){ put(x,5,'G'); put(x,9,'G'); } /* 圓框：四個角不畫 */ for(let y=6;y<=8;y++){ put(L,y,'G'); put(L+5,y,'G'); }
    for(let y=6;y<=8;y++) for(let x=L+1;x<=L+4;x++) if(at(x,y)==='Y'||at(x,y)==='B') rows[y][x]='L'; }
  for(let x=9;x<=12;x++) put(x,6,'G');
  put(2,6,'G'); put(19,6,'G');
  // 哭的時候眼淚從眼鏡下面流出來
  for(let x=0;x<rows[8].length;x++) if(rows[8][x]==='T'){ rows[8][x]='L'; put(x,10,'T'); put(x,11,'T'); }
  return rows.map(r=>r.join(''));
}
// 限定「睡衣小貓」：睡帽（尾巴垂下來、掛一顆毛球）＋條紋睡衣
const PJ_CAP = [
"...........OOO.........",
".........OOJJJOO.......",
"....O...OJJJIJJJO......",
"...OPO.OJJJJJJJJJO.....",
"...OPPOJJJJJJJJIJJO....",
"..OYYYOIIIIIIIIIIIOJO..",
".OYYYOIIIIIIIIIIIIIOJO.",
".OYYYYOOOOOOOOOOOOOOJO.",
];
const PJ_POM = [".OO.","OQQO","OQIO",".OO."];
function pjMark(rows, noCap){   // noCap：聖誕節換戴聖誕帽，睡帽拿掉（頭照原本的貓）
  const body = rows.slice(noCap ? 0 : 5).map((r, i) => { const oy = i + (noCap ? 0 : 5); const a = [...r.padEnd(27,'.')];
    a.forEach((c, x) => { if(oy===5 && c==='S') a[x]='Y';
      if(oy>=12 && oy<=17 && x<=17 && 'YSDW'.includes(c) && !(oy===17 && c==='D')) a[x] = oy % 2 ? 'I' : 'J'; });
    if(oy===13 || oy===15) a[10]='U';
    return a; });
  if(noCap) return body.map(r=>r.join(''));
  const out = PJ_CAP.map(r=>[...r.padEnd(27,'.')]).concat(body);
  PJ_POM.forEach((ln, dy) => [...ln].forEach((c, dx) => { if(c!=='.') out[8+dy][20+dx] = c; }));
  return out.map(r=>r.join(''));
}
function calicoize(rows){
  return rows.map((r,y)=>[...r].map((c,x)=>{
    if(c!=='Y') return c;
    if(y<=5 && x<=8) return 'S';
    if(y<=4 && x>=12) return 'D';
    if(y>=13 && x>=15) return 'S';
    if(y>=15 && x<=5) return 'D';
    return c;
  }).join(''));
}
const plain = rows => rows.map(r=>r.replace(/S/g,'Y'));

// loaf side view
const LOAF = [
"...............O....O..",
"..............OPO..OPO.",
"..............OPPOOPPO.",
"....OOOOOOOOOOYYYYYYYYO",
"...OYYSYYSYYSYYYYYYYYYYO",
"..OYYYSYYSYYSYYYEHYYEHYO",
"..OYYYYYYYYYYYYYEEYYEEYO",
".OYYYYYYYYYYYYYBBYNNYBBO",
".OYYYYYYYYYYYYYYYYMMYYYO",
"OYYYYYYYYYYYYYYYYYYYYYO.",
"OSYYYYYYYYYYYYYYWWWWWYO.",
"OSSYYYYYYYYYYYYWWOWWOWO.",
".OOOOOOOOOOOOOOOO.OO.O..",
];
// curled sleeping
const CURL = [
"......O...O..........",
".....OPO.OPO.........",
"....OYYYOYYYOOOOOO...",
"...OYYYYYYYYYYYYYYOO.",
"..OYYYYYYYYYYYYSYYYYO",
"..OYEEYYEEYYYYYYSYYYO",
".OBBYYNYYYBBYYYYYSYYO",
".OYYYYMYYYYYYYYYYYYYO",
".OWWWWYYYYYYYYYYYYYYO",
".OSSSSSSSSOYYYYYYYYO.",
"..OOOOOOOOOOOOOOOOO..",
];
// waving: add raised paw on right of SIT
function wave(rows){
  rows = rows.map(r=>[...r.padEnd(24,'.')]);
  const paw = [
    [17,8,'O'],[18,8,'O'],[19,8,'O'],
    [16,9,'O'],[17,9,'P'],[18,9,'W'],[19,9,'P'],[20,9,'O'],
    [16,10,'O'],[17,10,'W'],[18,10,'P'],[19,10,'W'],[20,10,'O'],
    [16,11,'O'],[17,11,'W'],[18,11,'W'],[19,11,'O'],
    [15,12,'O'],[16,12,'Y'],[17,12,'Y'],[18,12,'O'],
  ];
  paw.forEach(([x,y,c])=>rows[y][x]=c);
  return rows.map(r=>r.join(''));
}


const COLORS = ["orange","white","calico","black","gray","off"];   // off＝斷線喵（11/30 伺服器很卡時站長送大家的，大家都能選）
// ---- 生日限定「壽星貓」：九種顏色，壽星每年可以挑一隻 ----
const BD_BASE = [".OO.OO.......OVQQ.........", "ORROhRO.....OAVQQ...O.....", "ORRRRRO.....OVAO...OYO....", "ORRRRROO...OAVAO..OYYO....", ".ORRROYYOO.OVAVAOOYYYO....", "..OROYPYYYOAVAVAYYYPYO....", "...OYYPPPYOQQQQQQOPPYYO...", "...OYPPPIIYSYSYSYYPPPYO...", "...OYYIIIIIYYYYYYYYYYYO...", "..OOYYIIIIIYYYYYYYYYYYO...", "..OYYYYYIIYYYYYYYYYYYYYO..", ".OYYYYYYYYYYYYYYYYYYYYYYO.", ".OYYYYYEEYYYYYYYYEEYYYYYO.", ".OYYYYEHEEYYYYYYEHEEYYYSO.", ".OYYYYEEEEYYWWYYEEEEYYYSO.", ".OSYYYEELEWWWWWWEELEYYYSO.", ".OSYBBYEEWWWWWWWWEEYYBBSYO", "..OSYYYYYWWWWWWWWYYYYYSOYO", "..OSSYYYYWWWWWWWWYYYYSSYYO", "...OSSYWWWWWWWWWWWWSSSSYO.", "....OSSWWWWWFWWWWWWSSOOO..", ".....OOWWWWWCWWWWWWOO.....", "......OSWOOOOOOOWWSO......", ".......OOKKKKKKKOWO.......", "........OKQKKQKKOO........", "........ODDDDDDDO.........", "........ODDDDDDDO.........", ".........OOOOOOO.........."];
const BD_DIFF = {"surprised":{"15":".OSYYYEEEEWWWWWWEEEEYYYSO.","17":"..OSYYYYYWWWMMWWWYYYYYSOYO","18":"..OSSYYYYWWWMMWWWYYYYSSYYO"},"happy":{"12":".OYYYYYYYYYYYYYYYYYYYYYYO.","13":".OYYYYYEEYYYYYYYYEEYYYYSO.","14":".OYYYYEYYEYYWWYYEYYEYYYSO.","15":".OSYYYYYYYWWWWWWYYYYYYYSO.","16":".OSYBBYYYWWWWWWWWYYYYBBSYO"},"love":{"12":".OYYYYKYYKYYYYYYKYYKYYYYO.","13":".OYYYYKKKKYYYYYYKKKKYYYSO.","14":".OYYYYKKKKYYWWYYKKKKYYYSO.","15":".OSYYYYKKYWWWWWWYKKYYYYSO.","16":".OSYBBYYYWWWWWWWWYYYYBBSYO"},"sleep":{"12":".OYYYYYYYYYYYYYYYYYYYYYYO.","13":".OYYYYYYYYYYYYYYYYYYYYYSO.","15":".OSYYYYYYYWWWWWWYYYYYYYSO.","16":".OSYBBYYYWWWWWWWWYYYYBBSYO"},"angry":{"12":".OYYYYEYYYYYYYYYYYYEYYYYO.","13":".OYYYYYEEYYYYYYYYEEYYYYSO.","14":".OYYYYYYEEYYWWYYEEYYYYYSO.","15":".OSYYYYYYYWWWWWWYYYYYYYSO.","16":".OSYBBYYYWWWWWWWWYYYYBBSYO"},"cry":{"12":".OYYYYYYYYYYYYYYYYYYYYYYO.","13":".OYYYYEEEEYYYYYYEEEEYYYSO.","14":".OYYYYYYYYYYWWYYYYYYYYYSO.","15":".OSYYYTYYTWWWWWWTYYTYYYSO.","16":".OSYBBTYYTWWWWWWTYYTYBBSYO"}};
const BD_PLAIN = {"0":".............OVQQ.........","1":".....O......OAVQQ...O.....","2":"....OYO.....OVAO...OYO....","3":"....OYYO...OAVAO..OYYO....","4":"....OYYYOO.OVAVAOOYYYO....","5":"....OYPYYYOAVAVAYYYPYO....","9":"...OYYIIIIIYYYYYYYYYYYO...","20":"....OSSWWWWWWWWWWWWSSOOO..","21":".....OOWWWWWWWWWWWWOO.....","22":"......OSWWWWWWWWWWSO......","23":".......OWWWOOOOWWWO.......","24":"........OOO....OOO........","25":"..........................","26":"..........................","27":".........................."};   // 一般貼圖用：拿掉氣球和蛋糕
const BD_PALB = {h:'#ffb3c2',E:'#2e1a14',H:'#ffffff',L:'#7a5a6a',T:'#7fc4ff',K:'#ff6f91',A:'#ff6f91',V:'#fff1a8',Q:'#ffffff',R:'#ff5a7a',G:'#c93a5a',F:'#ffb347',C:'#8fd8f0',D:'#e0a86a',W:'#fffaf2',P:'#ff9eb0',B:'#ff8fa3',N:'#ff7f96'};
const BD_COL = [
  ["蜂蜜奶茶",{O:'#6b3f2a',Y:'#ffd9a8',S:'#f2b47c',I:'#ffeccc'}],
  ["雪白小糰子",{O:'#6b4a5a',Y:'#ffffff',S:'#e9e2ec',I:'#ffffff',W:'#fff3f6',A:'#7fd0f0',V:'#fff3a0'}],
  ["蜜桃粉",{O:'#7a4048',Y:'#ffc9bc',S:'#f4a596',I:'#ffe0d8',A:'#9b7fe0',V:'#ffe680'}],
  ["檸檬奶油",{O:'#6b5230',Y:'#fff0a8',S:'#f5d66e',I:'#fff9d6',A:'#7fd0f0',V:'#ffffff'}],
  ["薄荷牛奶",{O:'#3f6158',Y:'#cdf2e4',S:'#9fdcc6',I:'#e8fbf3',A:'#ff8fb1',V:'#fff1a8'}],
  ["天空藍",{O:'#3f5578',Y:'#cfe6ff',S:'#9fc6ef',I:'#e9f3ff',A:'#ffd36b',V:'#ffffff'}],
  ["薰衣草",{O:'#57457a',Y:'#e3d6ff',S:'#bfa8ef',I:'#f2ecff',A:'#ffd36b',V:'#ff9fb6'}],
  ["灰灰小貓",{O:'#3f4252',Y:'#c9ccd8',S:'#a3a7b9',I:'#e2e4ec',A:'#ff8fb1',V:'#fff1a8'}],
  ["黑糖可可",{O:'#2e1f1a',Y:'#8a5e48',S:'#6e4636',I:'#a8775e',W:'#f5e3d3',P:'#e8899a',E:'#1a100c',H:'#fff3d6',L:'#e0b070',A:'#ffd36b',V:'#ff8fb1'}],
];
const BD_IDS = BD_COL.map((_, i) => "bd" + (i + 1));
const isBd = c => /^bd[1-9]$/.test(c || "");
function bdPal(c){ const p = BD_COL[(+String(c).slice(2) || 1) - 1][1]; return Object.assign({}, BD_PALB, {M: p.O}, p); }
// 嘴巴和鼻子用圓滑線條畫（不是像素），看起來比較軟萌
function bdMouth(face, pal){
  const g = `fill="none" stroke="${pal.M}" stroke-width=".3" stroke-linecap="round" stroke-linejoin="round"`;
  const nose = `<path d="M12.25 16.2Q13 15.95 13.75 16.2Q13.85 16.45 13 17.1Q12.15 16.45 12.25 16.2Z" fill="${pal.N}"/>`;
  let m;
  if(face === "surprised") m = `<ellipse cx="13" cy="17.85" rx=".32" ry=".4" fill="#8a3a3a" stroke="${pal.M}" stroke-width=".22"/>`;
  else if(face === "angry" || face === "cry") m = `<path d="M13 17.05L13 17.4M12.1 18.1Q13 17.35 13.9 18.1" ${g}/>`;
  else m = `<path d="M13 17.05L13 17.55M13 17.55Q12.65 18.15 12 17.95M13 17.55Q13.35 18.15 14 17.95" ${g}/>`;
  return `<g transform="translate(1 1)" shape-rendering="geometricPrecision">${nose}${m}</g>`;
}
// 聖誕節：壽星貓的派對帽拿掉（換戴聖誕帽），頭頂補成一般的頭
function bdNoHat(rows){
  const R = rows.map(r => [...r]);
  for(let y = 0; y <= 4; y++) for(let x = 11; x <= 15; x++) if(R[y] && R[y][x] !== undefined) R[y][x] = '.';
  for(let y = 0; y <= 3; y++) for(let x = 16; x <= 17; x++) if(R[y] && 'AVQO'.includes(R[y][x])) R[y][x] = '.';
  for(let x = 11; x <= 15; x++) R[5][x] = 'O';
  for(let x = 10; x <= 17; x++) R[6][x] = 'Y';
  return R.map(r => r.join(''));
}
function bdSprite(c, kind, plain, xm){
  const face = {wave:"happy", loaf:"sleep", curl:"sleep"}[kind] || (BD_DIFF[kind] || kind === "normal" ? kind : "normal");
  let rows = BD_BASE.map((r, i) => (plain && BD_PLAIN[i]) || (BD_DIFF[face] || {})[i] || r), pal = bdPal(c);
  if(plain) rows = rows.slice(0, 25);
  if(xm) rows = bdNoHat(rows);
  return pix(rows, pal, {pad: 1}).replace("</svg>", bdMouth(face, pal) + "</svg>");
}
const CNAME = Object.assign({orange:"橘貓",white:"白灰斑貓",calico:"三花貓",black:"黑貓",gray:"灰貓",off:"斷線喵",star:"博士貓",pj:"睡衣小貓"}, Object.fromEntries(BD_IDS.map((id, i) => [id, "壽星貓・" + BD_COL[i][0]])));
// ---- 任務限定「雪之女王喵」（12/9）：冰晶皇冠＋金邊披風＋毛領＋寶石胸針，身邊會閃閃發亮；qn1～qn6 六種配色 ----
const QN_COL = [
  ["冰雪銀",  {O:'#3f4a6e',Y:'#f7fbff',S:'#cfe2f5',D:'#dce8f6',W:'#ffffff',P:'#c9b8f0',E:'#3a5fa8',H:'#ffffff',B:'#f3c1d6',N:'#e88aa8',M:'#3f4a6e',V:'#4f7fd4',U:'#8f7ce8',G:'#ffd45c',F:'#ffffff',X:'#b9c6e0',C:'#9fdcff',L:'#f0fbff',R:'#8c6cff',r:'#c8b8ff',c:'#5fb4f0',Q:'#ffd45c',q:'#e8a83a',Z:'#fff7c2'}],
  ["玫瑰金",  {O:'#6b3f45',Y:'#fff3ef',S:'#f3cfc6',D:'#f6ddd6',W:'#ffffff',P:'#ffb3c6',E:'#b0487a',H:'#ffffff',B:'#ffb8c8',N:'#e8798a',M:'#6b3f45',V:'#c9466e',U:'#ffb3c6',G:'#ffd45c',F:'#ffffff',X:'#f0c6cf',C:'#ffd9e3',L:'#ffffff',R:'#ff5a8a',r:'#ffc2d4',c:'#ff8fb1',Q:'#ffd45c',q:'#e8a83a',Z:'#fff7c2'}],
  ["夜空紫",  {O:'#3d3566',Y:'#efe8ff',S:'#c9b8f2',D:'#dcd2f8',W:'#ffffff',P:'#ffb8d9',E:'#6a3fc8',H:'#ffffff',B:'#ffc2dc',N:'#ff8ab8',M:'#3d3566',V:'#2f2f78',U:'#6c5cd8',G:'#ffd45c',F:'#ffffff',X:'#c6bde8',C:'#c8b8ff',L:'#f6f0ff',R:'#ffd45c',r:'#fff3b0',c:'#8f7cff',Q:'#ffd45c',q:'#e8a83a',Z:'#fff7c2'}],
  ["薄荷極光",{O:'#2f5a52',Y:'#effcf7',S:'#b9e8d8',D:'#d3f2e8',W:'#ffffff',P:'#ffc2dc',E:'#1f8a7a',H:'#ffffff',B:'#ffc2d6',N:'#ff8ab8',M:'#2f5a52',V:'#3fb39f',U:'#ffd1e8',G:'#eef3f8',F:'#ffffff',X:'#bfe3d8',C:'#bff6ff',L:'#ffffff',R:'#ff8ab8',r:'#ffd1e3',c:'#6fd8e8',Q:'#eef3f8',q:'#a9bccb',Z:'#ffffff'}],
  ["黑曜石",  {O:'#1d1a22',Y:'#4a4458',S:'#37323e',D:'#3f3a4a',W:'#6a6378',P:'#e89aa8',E:'#ffd45c',H:'#fff6c8',B:'#c9707f',N:'#e8798a',M:'#9a92a8',V:'#8a1f3a',U:'#d94a6a',G:'#ffd45c',F:'#f4f0fa',X:'#b8b0c8',C:'#c8e8ff',L:'#ffffff',R:'#ff4a6a',r:'#ffb3c2',c:'#ff6f8a',Q:'#ffd45c',q:'#e8a83a',Z:'#fff7c2'}],
  ["蜜糖金",  {O:'#6b4a22',Y:'#fff8e6',S:'#f2d9a0',D:'#f6e6bd',W:'#ffffff',P:'#ffc0b0',E:'#c07a1a',H:'#ffffff',B:'#ffc2a8',N:'#ef8a6a',M:'#6b4a22',V:'#5b7fd4',U:'#bcd4ff',G:'#ffd45c',F:'#ffffff',X:'#ead9b0',C:'#bfe8ff',L:'#ffffff',R:'#4f8ff0',r:'#bcdcff',c:'#6fb8f0',Q:'#ffd45c',q:'#e8a83a',Z:'#fff7c2'}],
];
const QN_IDS = QN_COL.map((_, i) => "qn" + (i + 1));
const isQn = c => /^qn[1-6]$/.test(c || "");
const qnPal = c => Object.assign({}, PAL.white, {T:'#9fd8ff', K:'#ec5f7e'}, QN_COL[(+String(c).slice(2) || 1) - 1][1]);
QN_IDS.forEach((id, i) => { CNAME[id] = "雪之女王喵・" + QN_COL[i][0]; });
// 冬至湯圓小貓 ty1～ty10（12/22 站長設計：頭上頂一顆代表自己的湯圓，坐著放頭上、趴著放背上、捲著放身上）
const TY_BALL = ["..OOOO..",".OAHAAO.","OAHAAAAO","OAAAFFAO","OAAAFFZO",".OAZZZO."];
const TY_COL = [
 ["白湯圓",  {Y:'#f7ecdc',S:'#e2d2bc',D:'#e2d2bc',O:'#6b5a5e',M:'#6b5a5e',A:'#ffffff',Z:'#ece4ea',F:'#ffffff'}],
 ["粉湯圓",  {Y:'#ffd6de',S:'#f4b3c1',D:'#f4b3c1',O:'#7a4d58',M:'#7a4d58',A:'#ffc6d2',Z:'#f4a6b8',F:'#ffc6d2'}],
 ["芝麻湯圓",{Y:'#f6f1ea',S:'#d9d0c6',D:'#d9d0c6',O:'#4a4046',M:'#4a4046',A:'#fffaf2',Z:'#e8e0d6',F:'#2e2629'}],
 ["花生湯圓",{Y:'#f3dcc0',S:'#dcbb93',D:'#dcbb93',O:'#6b4a33',M:'#6b4a33',A:'#fffaf2',Z:'#ebe0d2',F:'#c98a4b'}],
 ["紅豆湯圓",{Y:'#f4d0cc',S:'#dca9a3',D:'#dca9a3',O:'#6b3a3e',M:'#6b3a3e',A:'#fffaf2',Z:'#eadfd8',F:'#8e3b3f'}],
 ["抹茶湯圓",{Y:'#d8ecc8',S:'#b4d39c',D:'#b4d39c',O:'#4a5e3a',M:'#4a5e3a',A:'#bfe0a0',Z:'#9cc77c',F:'#bfe0a0'}],
 ["芋頭湯圓",{Y:'#e4d6f2',S:'#c7b2e2',D:'#c7b2e2',O:'#56456e',M:'#56456e',A:'#d4bff0',Z:'#b79bdf',F:'#d4bff0'}],
 ["黑糖湯圓",{Y:'#c9a07e',S:'#a87c5a',D:'#a87c5a',O:'#4a3020',M:'#4a3020',A:'#b5835e',Z:'#956545',F:'#b5835e'}],
 ["南瓜湯圓",{Y:'#ffd9a8',S:'#f2b47c',D:'#f2b47c',O:'#6b4224',M:'#6b4224',A:'#ffc27a',Z:'#f0a250',F:'#ffc27a'}],
 ["桂花湯圓",{Y:'#fff0b0',S:'#efd36c',D:'#efd36c',O:'#6b5a24',M:'#6b5a24',A:'#fff6c8',Z:'#f2df8a',F:'#f5b83c'}],
];
const TY_IDS = TY_COL.map((_, i) => "ty" + (i + 1));
const isTy = c => /^ty([1-9]|10)$/.test(c || "");
const tyPal = c => Object.assign({}, PAL.white, {W:'#ffffff', H:'#ffffff', B:'#ffb3c0', N:'#ef8a9c', P:'#f7b6c2'}, TY_COL[(+String(c).slice(2) || 1) - 1][1]);
TY_IDS.forEach((id, i) => { CNAME[id] = "湯圓小貓・" + TY_COL[i][0]; });
function tyMark(rows, kind){
  // 湯圓底部那排要剛好壓在頭頂（或背上）那排外框的上一排
  const at = kind === "loaf" ? {x: 5, y: 2} : kind === "curl" ? {x: 11, y: 1} : {x: 6, y: 2};
  const top = Math.max(0, TY_BALL.length - 1 - at.y);
  const W = Math.max(...rows.map(r => r.length), at.x + 8);
  const out = Array.from({length: top}, () => '.'.repeat(W).split('')).concat(rows.map(r => [...r.padEnd(W, '.')]));
  TY_BALL.forEach((ln, dy) => [...ln].forEach((c, dx) => { if(c !== '.') out[top + at.y - (TY_BALL.length - 1) + dy][at.x + dx] = c; }));
  return out.map(r => r.join(''));
}
// 在一張可以往外長的格子上畫（皇冠在頭上、披風往兩邊），最後裁掉空白
function qnGrid(rows, top, left, w, h){ const g = Array.from({length:h}, () => Array(w).fill('.')); rows.forEach((r, y) => [...r].forEach((c, x) => { if(c !== '.' && g[y + top]) g[y + top][x + left] = c; })); return g; }
function qnTrim(g){ let t = 0, b = g.length - 1, l = 99, r = 0; while(t < b && g[t].every(c => c === '.')) t++; while(b > t && g[b].every(c => c === '.')) b--;
  g.slice(t, b + 1).forEach(row => row.forEach((c, x) => { if(c !== '.'){ l = Math.min(l, x); r = Math.max(r, x); } })); return g.slice(t, b + 1).map(row => row.slice(l, r + 1).join('')); }
function qnCrown(P, cx, base){   // cx＝皇冠中間兩格的左邊那格，base＝金色底座那一排
  for(let x = cx - 3; x <= cx + 4; x++){ P(x, base, 'Q'); P(x, base - 1, 'q'); }
  P(cx - 4, base, 'O'); P(cx + 5, base, 'O'); P(cx - 4, base - 1, 'O'); P(cx + 5, base - 1, 'O');
  const sp = (x, top) => { for(let y = base - 2; y >= top; y--) P(x, y, 'C'); P(x, top, 'L'); P(x, top - 1, 'O'); };
  sp(cx - 3, base - 3); sp(cx + 4, base - 3); sp(cx, base - 5); sp(cx + 1, base - 5);
  P(cx - 1, base - 2, 'C'); P(cx + 2, base - 2, 'C');
  [[cx - 1, base - 3], [cx + 2, base - 3], [cx - 4, base - 2], [cx + 5, base - 2], [cx - 4, base - 3], [cx + 5, base - 3], [cx - 1, base - 4], [cx + 2, base - 4]].forEach(([x, y]) => P(x, y, 'O'));
  P(cx, base - 2, 'R'); P(cx + 1, base - 2, 'R'); P(cx, base - 3, 'R'); P(cx + 1, base - 3, 'R'); P(cx, base - 3, 'r');
}
function qnMark(rows, kind){
  const loaf = kind === "loaf", curl = kind === "curl";
  const TOP = 6, LEFT = loaf || curl ? 1 : 5, g = qnGrid(rows, TOP, LEFT, 36, rows.length + TOP + 3);
  const at = (x, y) => g[y + TOP] && g[y + TOP][x + LEFT];
  const P = (x, y, c) => { if(g[y + TOP] && g[y + TOP][x + LEFT] !== undefined) g[y + TOP][x + LEFT] = c; };
  if(loaf){   // 趴著：背上蓋披風、頭上戴皇冠
    for(let y = 3; y <= 9; y++) for(let x = 2; x <= 13; x++){ const c = at(x, y); if(c === 'Y' || c === 'S') P(x, y, y === 9 ? 'G' : (x + y) % 7 ? 'V' : 'U'); }
    for(let x = 3; x <= 13; x++) P(x, 3, 'F'); P(13, 4, 'F'); P(13, 5, 'F');
    qnCrown(P, 17, 2);
    return qnTrim(g); }
  if(curl){   // 捲著睡：披風蓋在身上當被子、頭上戴皇冠
    for(let y = 3; y <= 8; y++) for(let x = 11; x <= 19; x++){ const c = at(x, y); if(c === 'Y' || c === 'S' || c === 'W') P(x, y, y === 8 ? 'G' : 'V'); }
    for(let y = 3; y <= 8; y++) if(at(11, y) === 'V') P(11, y, 'F');
    qnCrown(P, 7, 2);
    return qnTrim(g); }
  // 坐著：披風只畫在貓後面的空格，越往下越寬
  for(let y = 11; y <= 20; y++){ const w = Math.min(5, 1 + Math.floor((y - 10) * 0.6));
    for(let x = 2 - w; x <= 17 + w; x++){ if(at(x, y) !== '.') continue; if(x > 2 && x < 17) continue;
      const outer = x === 2 - w || x === 17 + w, trim = x === 3 - w || x === 16 + w; P(x, y, outer ? 'O' : trim || y >= 19 ? 'G' : 'V'); } }
  for(let x = -4; x <= 23; x++) if(at(x, 21) === '.' && (at(x, 20) === 'V' || at(x, 20) === 'G')) P(x, 21, 'O');
  for(let x = 2; x <= 17; x++){ if(at(x, 11) !== '.') P(x, 11, 'F'); if(at(x, 12) !== '.' ) P(x, 12, x % 2 ? 'F' : 'X'); }
  P(1, 11, 'O'); P(18, 11, 'O'); P(1, 12, 'O'); P(18, 12, 'O');
  P(9, 13, 'c'); P(10, 13, 'c'); P(9, 14, 'c'); P(10, 14, 'c'); P(9, 13, 'L');
  [[8, 13], [11, 13], [8, 14], [11, 14], [9, 12], [10, 12], [9, 15], [10, 15]].forEach(([x, y]) => P(x, y, 'Q'));
  qnCrown(P, 9, 3);
  P(6, 3, 'O'); P(13, 3, 'O');
  if(at(19, 13) === 'Y' || at(19, 13) === 'O') { P(19, 13, 'C'); P(20, 13, 'C'); }
  return qnTrim(g);
}
// 身邊的小閃光（CSS .qnTw 會讓它一閃一閃）
function qnTwinkle(svg){
  const vb = (svg.match(/viewBox="([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+)"/) || []).slice(1).map(Number); if(vb.length < 4) return svg;
  const [x0, y0, W] = vb, st = (x, y, c, d) => `<g class="qnTw" style="animation-delay:${d}s"><rect x="${x}" y="${y - 1}" width="1" height="3" fill="${c}"/><rect x="${x - 1}" y="${y}" width="3" height="1" fill="${c}"/></g>`;
  return svg.replace('</svg>', st(x0 + 1.5, y0 + 3, '#fff7c2', 0) + st(x0 + W - 2.5, y0 + 6, '#ffffff', .7) + st(x0 + W - 3, y0 + W - 6, '#fff7c2', 1.3) + '</svg>');
}
const PC_IDS = Array.from({length:12}, (_, i) => "pc" + (i + 1));   // 乞丐貓（poorcat.js）
const PC_N = ["奶油","橘子","灰灰","雪白","可可","黑糖","虎斑","蜜桃","檸檬","薄荷","天空","薰衣草"];
const isPc = c => /^pc([1-9]|1[0-2])$/.test(c || "");
PC_IDS.forEach((id, i) => { CNAME[id] = "乞丐貓・" + PC_N[i]; });
// 女僕貓（12/15，站長小窩限定）：圖在 maidcat.js（window.MAID_DATA），所有表情、姿勢先用同一張
const MD_IDS = ["md1","md2","md3","md4","md5"], MD_BASE = {md1:"orange",md2:"white",md3:"calico",md4:"gray",md5:"black"};
const isMd = c => /^md[1-5]$/.test(c || "");
MD_IDS.forEach(id => { CNAME[id] = "女僕貓・" + CNAME[MD_BASE[id]]; });
// 表情：wave＝happy；趴著：curl＝閉眼睡、loaf＝睜眼趴著（d.L）；其他沒有的用平常的臉
function mdSprite(c, kind){ const d = window.MAID_DATA && window.MAID_DATA[c]; if(!d) return sprite(MD_BASE[c] || "orange", kind);
  if((kind === "curl" || kind === "loaf") && d.L) return pix(d.L[kind], d.L.p, {pad: 3});
  const k = kind === "wave" ? "happy" : kind === "loaf" || kind === "curl" ? "sleep" : kind, f = (d.f && d.f[k]) || {};
  return pix(d.r.map((r, y) => f[y] || r), d.p, {pad: 2}); }
// 小羊喵 lm1～lm8（12/26，第二份問卷送的，8 選 1）：圖在 lambcat.js（window.LAMB_DATA）；趴著：loaf＝張眼、curl＝閉眼
const LM_IDS = Array.from({length:8}, (_, i) => "lm" + (i + 1)), LM_N = ["白雪","新年","棉花糖","夜空","黑臉","花冠","奶茶捲毛","幸運草"];
const isLm = c => /^lm[1-8]$/.test(c || "");
LM_IDS.forEach((id, i) => { CNAME[id] = "小羊喵・" + LM_N[i]; });
const lmPal = c => (window.LAMB_DATA && window.LAMB_DATA[c] && window.LAMB_DATA[c].q) || PAL.white;
function lmSprite(c, kind){ const d = window.LAMB_DATA && window.LAMB_DATA[c]; if(!d) return null;
  if(kind === "loaf" || kind === "curl") return pix(d.l.map((r, y) => (kind === "curl" && d.c[y]) || r), d.p, {pad: 2});
  const f = d.f[kind] || {}; return pix(d.r.map((r, y) => f[y] || r), d.p, {pad: 1}); }
const SPECIAL = ["star","pj"].concat(BD_IDS, PC_IDS, QN_IDS, MD_IDS, TY_IDS, LM_IDS);   // 特別的貓：要完成條件才能選（例如填問卷）
const PC_YS = [["#efe3d3","#d7c3a8"],["#ffc68c","#f0a060"],["#c9ccd8","#a3a7b9"],["#ffffff","#e4e0ea"],["#a8775e","#8a5e48"],["#4a4452","#37323e"],["#e8c9a0","#b98d5c"],["#ffd6c8","#f4aa96"],["#fff0b0","#efd36c"],["#cdeedd","#9fd5bc"],["#d2e6fb","#9fc4ec"],["#e2d8f6","#bcaee6"]];
const palOf = c => isWt(c) ? (typeof Winter !== "undefined" ? Winter.palOf(c) : PAL.orange) : isLm(c) ? lmPal(c) : isTy(c) ? tyPal(c) : isMd(c) ? palOf(MD_BASE[c]) : c==="off" ? Object.assign({}, PAL.white, OFF_PAL) : isQn(c) ? qnPal(c) : isPc(c) ? Object.assign({}, PAL.orange, {O:'#4a3428', Y: PC_YS[+c.slice(2)-1][0], S: PC_YS[+c.slice(2)-1][1], D: PC_YS[+c.slice(2)-1][1], M:'#4a3428'}) : isBd(c) ? bdPal(c) : c==="white" ? Object.assign({},PAL.white,{S:'#a9a4b6',D:'#a9a4b6'}) : PAL[c];
function baseSit(c, face){
  let r = setEyes(c==="black"||c==="calico" ? plain(sit) : sit, face);
  if(c==="white"||c==="calico") r = calicoize(r);
  if(c==="star") r = starMark(r);
  return r;
}
const cache = {};
// ---- 斷線喵（off）：白貓換成黑白灰線稿色，右上角一個斷掉的 Wi-Fi（g.offW，外面包 .offLive 時會動）----
const OFF_PAL = {O:'#2b2b2b',Y:'#ffffff',S:'#cfcfcf',D:'#e6e6e6',E:'#202020',W:'#ffffff',P:'#cfcfcf',B:'#dcdcdc',N:'#9a9a9a',M:'#2b2b2b',K:'#888888',H:'#ffffff',T:'#bdbdbd'};
function offWifi(dx, dy){
  const R = (x, y, c, cl) => `<rect class="${cl}" x="${x + dx}" y="${y + dy}" width="1.02" height="1.02" fill="${c}"/>`, o = '#2b2b2b', r = '#e0607e';
  let g = '<g class="offW">';
  [[19,1],[20,0],[21,0],[22,0],[23,1]].forEach(([x,y]) => g += R(x, y, o, 'ow3'));
  [[20,2],[21,1.6],[22,2]].forEach(([x,y]) => g += R(x, y, o, 'ow2'));
  g += R(21, 3.4, o, 'ow1');
  [[24,0],[23,1],[22,2],[21,3],[20,4]].forEach(([x,y]) => g += R(x, y, r, 'owX'));
  return g + '</g>';
}
function offSprite(kind, opts){
  const wp = palOf("white"); let sv = sprite("white", kind, opts);
  const map = {}; for(const k in OFF_PAL){ if(wp[k] && !map[wp[k]]) map[wp[k]] = OFF_PAL[k]; }
  sv = sv.replace(/fill="(#[0-9a-fA-F]{3,6})"/g, (m, c) => `fill="${map[c] || map[c.toLowerCase()] || c}"`);
  // Wi-Fi 放在畫面的右上角（坐著的貓剛好在耳朵旁邊；趴著、捲著的貓上面有空位，放在頭上方）
  const vb = (sv.match(/viewBox="([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+)"/) || []).slice(1).map(Number);
  let dx = 0, dy = 0;
  if(vb.length === 4 && (kind === "loaf" || kind === "curl")){ dx = vb[0] + vb[2] - 25 - 1; dy = vb[1] + 0.5 + 1; }
  return sv.replace('</svg>', offWifi(dx, dy) + '</svg>');
}
const isWt = c => /^wt[0-9a-f]{8}-[0-9a-z]{1,5}$/.test(c || "");   // 冬季喵喵（winter.js，自己畫的）
function sprite(c, kind, opts){
  if(isWt(c)) return typeof Winter !== "undefined" ? Winter.svg(c, kind, opts) : sprite("orange", kind, opts);
  if(c === "off"){ const k2 = "off" + kind + (opts&&opts.soft?'s':'') + (opts&&opts.plain?'p':''); return cache[k2] || (cache[k2] = offSprite(kind, opts)); }
  c = COLORS.includes(c) || SPECIAL.includes(c) ? c : "orange";
  const xm = !!(opts && opts.xm);
  const key = c+kind+(opts&&opts.soft?'s':'')+(opts&&opts.plain?'p':'')+(xm?'x':'');
  if(cache[key]) return cache[key];
  if(isBd(c)) return cache[key] = bdSprite(c, kind, opts && opts.plain, xm);
  if(isMd(c)) return cache[key] = mdSprite(c, kind);
  if(isLm(c)){ const lv = lmSprite(c, kind); return lv ? (cache[key] = lv) : sprite("white", kind, opts); }
  if(isPc(c)) return window.PoorCat ? PoorCat.sprite(c, kind, opts, opts && opts.look) : sprite("orange", kind, opts);
  if(isTy(c)){ let tp = tyPal(c); if(opts && opts.soft) tp = Object.assign({}, tp, {O: tp.D});
    const tr = kind === "wave" ? wave(setEyes(plain(sit), "happy")) : kind === "loaf" ? LOAF : kind === "curl" ? CURL : setEyes(plain(sit), ["normal","happy","sleep","love","angry","cry","surprised"].includes(kind) ? kind : "normal");
    return cache[key] = pix(tyMark(tr, kind), tp, {pad: kind === "loaf" || kind === "curl" ? 3 : 1}); }
  if(isQn(c)){ let qp = qnPal(c); if(opts && opts.soft) qp = Object.assign({}, qp, {O: qp.D});
    const qr = kind === "wave" ? wave(baseSit("white", "happy")) : kind === "loaf" ? LOAF : kind === "curl" ? CURL : setEyes(sit, ["normal","happy","sleep","love","angry","cry","surprised"].includes(kind) ? kind : "normal");
    return cache[key] = qnTwinkle(pix(qnMark(qr.map(r => r.replace(/S/g, 'Y')), kind), qp, {pad: 1})); }
  let pal = palOf(c);
  if(opts && opts.soft) pal = Object.assign({}, pal, {O: pal.D});
  let rows;
  if(c==="pj" && kind!=="loaf" && kind!=="curl") return cache[key] = pix(pjMark(kind==="wave" ? wave(baseSit(c,"happy")) : baseSit(c, kind==="normal" ? "sleep" : kind), xm), pal, {pad: xm ? 2 : 1});
  if(kind==="wave") rows = wave(baseSit(c,"happy"));
  else if(kind==="loaf") rows = LOAF;   // 趴著睡覺時眼鏡拿下來了
  else if(kind==="curl") rows = CURL;
  else rows = baseSit(c, kind);
  return cache[key] = pix(rows, pal, {pad: kind==="loaf"||kind==="curl" ? 3 : 2});
}
// tiny icons
const ICON = {
  heart: ["..OO.OO..",".OKKOKKO.","OKWKKKKKO","OKKKKKKKO",".OKKKKKO.","..OKKKO..","...OKO...","....O...."],
  fish:  ["..........O...",".....OOOO.OO..","...OOBBBBOBO..","..OBBEBBBBBOO.","..OBBBBBBBBOBO",".OOBBBBBBBOO..","..OOOBBBBO.O..","....OOOO......"],
  paw:   ["..OO..OO..",".OPPOOPPO.",".OPPOOPPO.","..OO..OO..","...OOOO...","..OPPPPO..",".OPPPPPPO.",".OPPPPPPO.","..OOOOOO.."],
  star:  ["....O....","...OYO...","OOOOYOOOO","OYYYYYYYO",".OYYYYYO.","..OYYYO..",".OYYOYYO.",".OOO.OOO."],
  sweat: ["..O..",".OBO.","OBBBO","OBWBO",".OOO."],
};
const IPAL = {O:'#5a3b2e',K:'#f0708d',W:'#ffd1dc',B:'#8fc4e8',E:'#2b1d18',P:'#f2a1ae',Y:'#f6c45f'};
function icon(n, pal){ if(n === 'paw' && icon.paw4) n = 'paw4'; const k='i'+n+(pal?JSON.stringify(pal):''); return cache[k]||(cache[k]=pix(ICON[n], Object.assign({},IPAL,pal||{}), {pad:1})); }


// 1/2 站長：paw 只有兩個趾頭像小熊 → 四個趾頭的新貓掌。先只有站長小窩換（icon.paw4 = true）；開放給大家＝直接把 ICON.paw 換成這個
ICON.paw4 = ["....OO.OO....","...OPPOPPO...",".OOOPPOPPOOO.","OPPOOO.OOOPPO","OPPO.OOO.OPPO",".OO.OPPPO.OO.","...OPPPPPO...","..OPPPPPPPO..","..OPPPPPPPO..","...OOOOOOO..."];
ICON.bigpaw = [
"...OO.OO...",
"..OPPOPPO..",
".OOPPOPPOO.",
"OPPOOFOOPPO",
"OPPOFFFOPPO",
".OOFFFFFOO.",
".OFFPPPFFO.",
"OFFPPPPPFFO",
"OFFPPPPPFFO",
".OFFPPPFFO.",
"..OOOOOOO..",
];
ICON.duo = [   // 12/23 單人小窩下面選單「連線」：兩隻貓頭
".O...O......",
"OKO.OKO.....",
"OKKKKKO.....",
"OKEKEKO...O.",
"OKKWKKOO.OBO",
"OKKKKKOBBBBO",
".OOOOOBEBEBO",
".....OBBWBBO",
".....OBBBBBO",
"......OOOOO.",
];
ICON.sq = ["OO","OO"];
ICON.spark = [".O.","OOO",".O."];

ICON.mail = ["OOOOOOOOOOO","OWOWWWWWOWO","OWWOWWWOWWO","OWWWOKOWWWO","OWWWWOWWWWO","OWWWWWWWWWO","OOOOOOOOOOO"];
ICON.chat = ["OOOOOOOOO","OWWWWWWWO","OWEWEWEWO","OWWWWWWWO","OOOOWOOOO","...OWO...","...OO...."];
ICON.home = ["....O....","...OKO...","..OKKKO..",".OKKKKKO.","OOKKKKKOO",".OKWWWKO.",".OKWOWKO.",".OKWOWKO.",".OOOOOOO."];
ICON.gear = ["...OOO...",".O.OWO.O.","OOOWWWOOO",".OWWOWWO.","OWWO.OWWO",".OWWOWWO.","OOOWWWOOO",".O.OWO.O.","...OOO..."];
ICON.bell = ["....O....","...OYO...","..OYYYO..","..OYYYO..",".OYYYYYO.",".OYYYYYO.","OYYYYYYYO","OOOOOOOOO","...OEO..."];
ICON.camera = ["..OOO....","OOOWOOOOO","OWWWWWWWO","OWWOOOWWO","OWOBBBOWO","OWOBWBOWO","OWOBBBOWO","OWWOOOWWO","OOOOOOOOO"];
ICON.keys = ["OOOOOOOOOOO","OWOWOWOWOWO","OOOOOOOOOOO","OWOWOWOWOWO","OOOOOOOOOOO","OWOOOOOOOWO","OOOOOOOOOOO"];
ICON.play = ["OO.....","OWOO...","OWWWOO.","OWWWWWO","OWWWOO.","OWOO...","OO....."];
ICON.pause = ["OOO.OOO","OWO.OWO","OWO.OWO","OWO.OWO","OWO.OWO","OWO.OWO","OOO.OOO"];
ICON.note = ["...OOOO","...OKKO","...OOOO","...O..O","...O..O",".OOO.OO","OKKOOKO","OKKO.OO",".OO...."];
ICON.sun = ["....O....",".O..O..O.","..OYYYO..",".OYYYYYO.","OOYYYYYOO",".OYYYYYO.","..OYYYO..",".O..O..O.","....O...."];
ICON.moon = ["...OOOO..","..OYYO...",".OYYO....","OYYYO....","OYYYO....","OYYYYO...",".OYYYYOOO","..OOOOOO."];
ICON.board = [".OOOOOOO.","OWWOOOWWO","OWWWWWWWO","OWOOOOOWO","OWWWWWWWO","OWOOOOWWO","OWWWWWWWO","OWOOOWWWO","OWWWWWWWO","OOOOOOOOO"];
ICON.lips = [".OO.OO.","OKKOKKO","OKKKKKO",".OKKKO.","..OOO.."];
ICON.zz = ["OOOO....","...O....","..O.....",".O..OOO.","OOOO..O.",".....O..","....OOO."];
ICON.thumb = ["...OO...","..OYO...","..OYO...","OOOYYOOO","OYOYYYYO","OYOYYYYO","OYOYYYYO","OOOOOOOO"];
ICON.check = [".......OO","......OGO",".....OGO.","OO..OGO..","OGOOGO...",".OGGO....","..OO....."];
ICON.flower = ["..O.O..",".OKOKO.","OKKYKKO",".OKYKO.","OKKYKKO",".OKOKO.","...G...","..GG...","...G..."];
ICON.anger = ["OO.O.OO","OKKOKKO",".OKOKO.","OO...OO",".OKOKO.","OKKOKKO","OO.O.OO"];
ICON.qmark = [".OOOOO.","OKKKKKO","OKOOOKO","OOO.OKO","..OKKO.","..OKO..","..OOO..","..OKO..","..OOO.."];
ICON.excl = ["OOO","OKO","OKO","OKO","OKO","OOO","...","OOO","OKO","OOO"];
ICON.onigiri = ["...OO...","..OWWO..",".OWWWWO.",".OWWWWO.","OWWWWWWO","OWEEEEWO","OWEEEEWO","OOOOOOOO"];
ICON.laptop = [".OOOOOOOO.",".OBBBBBBO.",".OBWBBBBO.",".OBBBBBBO.",".OOOOOOOO.","OWWWWWWWWO","OOOOOOOOOO"];
ICON.hourglass = ["OOOOOOO",".OYYYO.","..OYO..","...O...","..OWO..",".OWYWO.","OOOOOOO"];
ICON.crown = ["O..O..O","OO.O.OO","OYOYOYO","OYYYYYO","OYKYKYO","OOOOOOO"];
ICON.bottle = ["..OO..","..OO..",".OGGO.","OGGGGO","OGWGGO","OGGGGO","OGGGGO","OOOOOO"];
ICON.dots = ["OO.OO.OO","OO.OO.OO"];
ICON.globe = ["...OOO...","..OBGBO..",".OBGGGBO.","OBBGGBBBO","OBBBBBGBO","OGBBBGGGO",".OGBBGGO.","..OBBGO..","...OOO..."];
ICON.drop = ["..O..",".OBO.","OBBBO","OBWBO",".OOO."];
ICON.headband = ["OOOOOOOOOOOOOO...","ORRRRRRRRRRRRRO.O","ORRRRRWRRRRRRROOO","ORRRRRRRRRRRRRO.O","OOOOOOOOOOOOOO..."];
ICON.flame = ["...O.....","..ORO....","..ORRO.O.",".ORRYRORO",".ORYYRRRO","ORRYYYRRO","ORYYWYYRO",".ORYYYRO.","..OOOOO.."];
ICON.battery = ["OOOOOOOOOO.","ORRWWWWWWOO","ORRWWWWWWOO","OOOOOOOOOO."];
ICON.pin = ["..OOOOO..",".OKKKKKO.",".OKWKKKO.",".OKKKKKO.","OOKKKKKOO","OKKKKKKKO","OOOOOOOOO","....O....","....O....","....O...."];
ICON.phone = ["OOOO........","OKKKO.......","OKKKO.......","OOKKO.......",".OKKO.......",".OKKKO......","..OKKKO.....","...OKKKOOOO.","....OOKKKKKO","......OOKKKO","........OOKO","..........OO"];
ICON.vcam = ["OOOOOOOO....","OKKKKKKO..OO","OKWWKKKOOOKO","OKWKKKKOKKKO","OKKKKKKOKKKO","OKKKKKKOOOKO","OKKKKKKO..OO","OOOOOOOO...."];
ICON.search = ["..OOOO.....",".OBBBBO....","OBWWBBBO...","OBWBBBBO...","OBBBBBBO...","OBBBBBBO...",".OBBBBO....","..OOOOOO...","......OOO..",".......OOO.","........OO."];
ICON.lock = ["...OOOO...","..OO..OO..",".OO....OO.",".O......O.","OOOOOOOOOO","OYYYYYYYYO","OYYYOOYYYO","OYYYOOYYYO","OYYYYOYYYO","OYYYYYYYYO","OOOOOOOOOO"];
ICON.memo = ["..O....O..",".OOOOOOOO.",".OKKKKKKO.",".OWWWWWWO.",".OWBBBBWO.",".OWWWWWWO.",".OWBBBWWO.",".OWWWWWWO.",".OWBBBBWO.",".OWWWWWWO.",".OOOOOOOO."];
ICON.mic = ["...OOO...","..OKKKO..","..OKWKO..","..OKKKO..","..OKWKO..","..OKKKO..","O.OKKKO.O","O..OOO..O",".O.....O.","..OOOOO..","....O....","..OOOOO.."];
// 生日貼圖用的小道具
ICON.twk = ["..O..","..O..","OOOOO","..O..","..O.."];   // 閃閃（稱號特效）
ICON.gift = ["..O...O..",".OKO.OKO.","..OOKOO..","OOOOKOOOO","OYYYKYYYO","OOOOKOOOO",".OYYKYYO.",".OYYKYYO.",".OOOOOOO."];
ICON.conf = ["K...Y..","..B...K",".Y..K..","B....B.","..K.Y..","Y.....B"];
ICON.cup = ["O.....O","OWWWWWO","OKKKKKO","OKWKKKO",".OKKKO.","..OKO..","...O...","..OOO.."];
ICON.horn = ["........OO","......OOKO","....OOYYKO","OOOOYYYYKO","OKKYYYYYKO","OOOOYYYYKO","....OOYYKO","......OOKO","........OO"];
ICON.snow = ["....O....",".O..O..O.","..O.O.O..","...OOO...","OOOOOOOOO","...OOO...","..O.O.O..",".O..O..O.","....O...."];   // 雪花（任務卡）
ICON.yarn = ["..OOOOO..",".OKKWKKO.","OKWKKWKKO","OKKWKKWKO","OWKKWKKKO","OKWKKWKWO",".OKKWKKO.","..OOOOOO.","......OOO"];   // 毛線球
const Pix = { COLORS, CNAME, SPECIAL, sprite, icon, palOf, isWt, BD_IDS, BD_COL, isBd, PC_IDS, PC_N, isPc, QN_IDS, QN_COL, isQn, MD_IDS, isMd, TY_IDS, TY_COL, isTy, LM_IDS, LM_N, isLm };
// 扳手（六日修 bug 回報區）
ICON.wrench = [
"......OOO.",
".....OLLO.",
"....OLGO..",
"...OLGO.OO",
"..OLGOOLLO",
".OLGGGGGO.",
"OLGGGGOO..",
"OGGGGO....",
"OGGO......",
".OO......."];
