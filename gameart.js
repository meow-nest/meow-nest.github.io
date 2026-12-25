/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// 遊戲卡片的像素小插圖：一眼看出是玩什麼
(function(){
const O = "#5a3b2e";
const L = (html, css) => `<span class="gaL" style="${css}">${html}</span>`;
const S = (c, f, flip) => Pix.sprite(c, f).replace("<svg", flip ? '<svg style="transform:scaleX(-1)"' : "<svg");
// exact-size pixel svg (no square padding, unlike pix())
const P = (rows, pal) => { pal = Object.assign({ O }, pal); const w = Math.max(...rows.map(r=>r.length)), h = rows.length; let r = "";
  rows.forEach((row,y)=>[...row].forEach((c,x)=>{ if(pal[c]) r += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${pal[c]}"/>`; }));
  return `<svg viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">${pxC(r)}</svg>`; };

function board(){
  const n = 15, pts = [2,5,8,11], g = [];
  for(let y=0;y<n;y++){ const r = []; for(let x=0;x<n;x++){
    r.push(x===0||y===0||x===n-1||y===n-1 ? "O" : (pts.includes(x)||pts.includes(y)) ? "G" : "B"); } g.push(r); }
  const stones = [[5,5,"E"],[8,5,"W"],[8,8,"E"],[11,8,"W"],[5,8,"W"],[11,2,"E"],[2,11,"E"]];
  for(const [x,y,c] of stones) for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++){ const X=x+dx, Y=y+dy; if(X>0&&Y>0&&X<n-1&&Y<n-1) g[Y][X] = (dx===0&&dy===0||c==="E") ? c : (c==="W" ? "W" : c); }
  return P(g.map(r=>r.join("")), { B:"#e9bd78", G:"#b8834a", E:"#2b1d18", W:"#ffffff" });
}
const QB = ["..OOOOOOO..",".OWWWWWWWO.","OWWWOOOWWWO","OWWOWWWOWWO","OWWWWWOWWWO","OWWWWOWWWWO","OWWWWOWWWWO",".OWWWWWWWO.","..OOOOOWWO.","......OOO..","....OOOO...","....OWWO...","....OOOO..."];
const PENCIL = [".........OO.","........OKKO",".......OYOKO","......OYYO..",".....OYYO...","....OYYO....","...OYYO.....","..OWWO......",".OWWO.......",".OEO........","OO.........."];
const SHIP = ["......O.........",".....OKO........",".....OKKO.......",".....OKKKO......",".....OOOOOO.....","......O.........","OOOOOOOOOOOOOOOO",".OYYYYYYYYYYYYO.","..OYYEYYEYYEYO..","...OOOOOOOOOO..."];
const WAVES = ["BB..BBB..BBB..BB",".BBBB.BBBB.BBBB.","................","..BB..BBB..BBB.."];
const HAT = ["....OOOOOO....","...OYYYYYYO...","...OYYYYYYO...","...ORRRRRRO...","OOOOYYYYYYOOOO","OYYYYYYYYYYYYO",".OOOOOOOOOOOO."];
const EXCL = ["OOOO","OKKO","OKKO","OKKO","OKKO","OOOO","....","OOOO","OKKO","OOOO"];
const CACTUS = ["...OO...","..OGGO..","..OGGO.O","O.OGGOOG","GOOGGOGO","OGGGGGGO",".OOGGOO.","..OGGO..","..OGGO..","..OGGO.."];
const ROD = ["OO..........","OGO.........",".OGO........","..OGO.......","...OGO......","....OGO.....",".....OGO....","......OGO...",".......OGO..","........OGO.",".........OO."];
const SPARK = ["....O....","...OYO...","O.OYYYO.O",".OYYWYYO.","OYYWWWYYO",".OYYWYYO.","O.OYYYO.O","...OYO...","....O...."];
const CANVAS = ["OOOOOOOOOOOOOO","OWWWWWWWWWWWWO","OWWKKWWWWWWWWO","OWKWWKWWWKKWWO","OWWWWWKWKWWKWO","OWWWWWWKWWWWWO","OWWBBWWWWWWWWO","OWBWWBWWWWBBWO","OWWBBWWWWBWWBO","OWWWWWWWWWBBWO","OOOOOOOOOOOOOO"];
const VAC = ["....OOOO..........OOOO....", "...OBBBBOOOOOOOOOOBBBBO...", "..OBBBBOYYYYYYYYYYOBBBBO..", "..OBBBOYYYYYYYYYYYYOBBBO..", "..OBBOYYLLYYYYYYLLYYOBBO..", "..OBBOYYEEYYYYYYEEYYOBBO..", "..OBBOYYEHYYYYYYEHYYOBBO..", "...OOYYYYYYWWWWYYYYYYOO...", "....OYYCYYWWNNWWYYCYYO....", "....OYYYYWWWNNWWWYYYYO....", "....OYYYWWWWWWWWWWYYYO....", ".....OYYWWWWOOWWWWYYO.....", "......OYWWWOKKOWWWYO......", ".......OOWWWKKWWWOO.......", ".........OOOKKOOO.........", "......OORRRRRRRRRROO......", ".....OYYYYYYGGYYYYYYO.....", "....OYYYYYYYGGYYYYYYYO....", "....OYWWYYYYYYYYYYWWYO....", "....OWWWOYYYYYYYYOWWWO....", "....OOOOO........OOOOO...."];
const VPAL = { Y:"#f5e2c4", B:"#b0784a", W:"#ffffff", E:"#2b1d18", H:"#ffffff", N:"#2b1d18", K:"#f0708d", R:"#e5486a", G:"#ffcf4a", L:"#fff6e6", C:"#f7b0bb" };
const FLAME = ["...O...","..OYO..",".OYYO..",".ORYRO.","ORRRRKO","ORKKRKO",".OKKKO.","..OOO.."];
const DROP = ["..O..","..O..",".OBO.",".OLBO","OBLBO","OBBBO",".OOO."];
const DOOR = ["OOOOOOOOOOOO","ONNNNNNNNNNO","ONOOOOOOOONO","ONONNNNNNONO","ONONNNNNNONO","ONOOOOOOOONO","ONNNNNNNNYNO","ONOOOOOOOONO","ONONNNNNNONO","ONONNNNNNONO","ONOOOOOOOONO","ONNNNNNNNNNO","OOOOOOOOOOOO"];
const KEY = [".OOO.......",'OYYYO......',"OY.YOOOOOOO","OYYYOYYYYYO",".OOO.OYOYO.","......O.O.."];
const POT = ["..W..W....","...W..W...","OOOOOOOOOO","OGGGGGGGGO","OGGGGGGGGOO","OGGGGGGGGO.","OGGGGGGGGO.",".OOOOOOOO..","..F.Y.F...",".YFYFYFY.."];
const BOAT = ["OOO..................","OGWO.................","OGGOOOOOOOOOOOOOOOOOO","OGGRRRRRRRRRRRRRRRRRO",".OGRYRRYRRYRRYRRYRRO.","..ORRRRRRRRRRRRRRRO..","...OOOOOOOOOOOOOOOO.."];
const CAN = [".OOOOOO.","OWWWWWWO","OOOOOOOO","OKKKKKKO","OKWKKWKO","OKKKKKKO","OKKKKKKO","OOOOOOOO"];
const MOUSE = [".OO..OO...","OKKO.OKO..","OGGGGGGGO.","OGEGGGEGGO","OGGGKGGGGOOOO",".OGGGGGGO....","..OOOOOO....."];
const DICE5 = ["OOOOOOO","OWWWWWO","OWOWOWO","OWWOWWO","OWOWOWO","OWWWWWO","OOOOOOO"].map(r=>r.replace(/W/g,"W"));
const DICE3 = ["OOOOOOO","OWWWWOO","OWWWWWO","OWWOWWO","OWWWWWO","OOWWWWO","OOOOOOO"];
const HOUSE = ["...OO...","..OGGO..",".OGGGGO.","OOOOOOOO",".OWWWWO.",".OWOOWO.",".OOOOOO."];
const WHEEL = ["......RR......","......RR......","....OOOOOO....","..OOKKKYYYOO..",".OKKKKKYYYYYO.",".OKKKKKYYYYYO.","OBBBBKKYYYYGGO","OBBBBBWWGGGGGO","OBBBBBWWGGGGGO","OBBBBBBGGGGGGO",".OBBBBBBGGGGO.",".OBBBBBBGGGGO.","..OOBBBGGGOO..","....OOOOOO...."];
const PAL = { K:"#f0708d", W:"#ffffff", Y:"#ffd36b", E:"#2b1d18", B:"#6fb7e8", G:"#6cc49d", R:"#e5486a" };

window.GameArt = {
  // 貓貓占卜（圖在 fortune/l_*.jpg）
  fdaily: () => `<img class="fzL" src="fortune/l_fdaily.jpg?v=1" alt="">`,
  ftarot: () => `<img class="fzL" src="fortune/l_ftarot.jpg?v=1" alt="">`,
  fask: () => `<img class="fzL" src="fortune/l_fask.jpg?v=1" alt="">`,
  fduo: () => `<img class="fzL" src="fortune/l_fduo.jpg?v=1" alt="">`,
  moqi: () => L(S("orange","love"), "left:0;bottom:0;width:46%") + L(S("white","love",1), "right:0;bottom:0;width:46%") + L(P(QB, PAL), "left:36%;top:-4%;width:28%"),
  gomoku: () => L(board(), "left:12%;top:4%;width:76%"),
  fight: () => L(S("gray","angry"), "left:-4%;bottom:0;width:50%") + L(S("orange","angry",1), "right:-4%;bottom:0;width:50%") + L(P(SPARK, PAL), "left:38%;top:16%;width:24%"),
  draw: () => L(P(CANVAS, PAL), "left:6%;top:10%;width:70%") + L(P(PENCIL, PAL), "right:2%;bottom:2%;width:40%"),
  battleship: () => L(P(SHIP, PAL), "left:10%;top:8%;width:80%") + L(P(WAVES, PAL), "left:6%;bottom:6%;width:88%"),
  quickdraw: () => L(S("calico","surprised"), "left:4%;bottom:0;width:62%") + L(P(HAT, { Y:"#c98a4a", R:"#e5486a" }), "left:14%;top:4%;width:42%") + L(P(EXCL, PAL), "right:10%;top:10%;width:9%"),
  fishing: () => L(S("white","happy"), "left:0;bottom:0;width:56%") + L(P(ROD, { G:"#a0703c" }), "left:40%;top:0;width:44%") + L(Pix.icon("fish"), "right:0;bottom:8%;width:30%") + `<span class="gaLine"></span>`,
  mono: () => L(P(DICE5, { W:"#ffffff" }), "left:8%;top:12%;width:30%") + L(P(DICE3, { W:"#ffffff" }), "left:40%;top:30%;width:26%") + L(S("orange","love"), "right:0;bottom:0;width:44%") + L(P(HOUSE, { G:"#5cb87a", W:"#fff6e6" }), "left:4%;bottom:4%;width:26%"),
  defense: () => L(S("calico","angry"), "left:0;bottom:0;width:46%") + L(P(CAN, { W:"#d6dbe3", K:"#f0708d" }), "right:30%;bottom:4%;width:20%") + L(P(MOUSE, { G:"#a7aec2", K:"#f7a7b8", E:"#2b1d18" }), "right:0;bottom:4%;width:28%"),
  boat: () => L(P(BOAT, { R:"#e5486a", Y:"#ffcf4a", G:"#5cb87a", W:"#ffffff" }), "left:4%;top:24%;width:92%") + L(S("orange","happy"), "left:22%;top:0;width:30%") + L(S("white","happy",1), "left:50%;top:0;width:30%") + `<span class="gaWater"></span>`,
  kitchen: () => L(S("white","happy"), "left:0;bottom:0;width:48%") + L(P(POT, { G:"#8a8aa0", F:"#ff7a3a", Y:"#ffcf4a", W:"#ffffff" }), "right:4%;bottom:6%;width:40%"),
  escape: () => L(S("calico","surprised"), "left:0;bottom:0;width:50%") + L(P(DOOR, { N:"#c98b4f", Y:"#ffcf4a" }), "right:6%;bottom:4%;width:34%") + L(P(KEY, { Y:"#ffcf4a" }), "left:40%;top:4%;width:24%"),
  coop: () => L(S("orange","happy"), "left:0;bottom:0;width:48%") + L(S("white","happy",1), "right:0;bottom:0;width:48%") + L(P(FLAME, { Y:"#ffcf4a", R:"#ff7a3a", K:"#e5486a" }), "left:16%;top:0;width:16%") + L(P(DROP, { B:"#4a90d6", L:"#7fc4ff" }), "right:16%;top:0;width:14%"),
  runaway: () => L(P(VAC, VPAL), "left:2%;bottom:2%;width:44%") + L(S("orange","surprised",1), "right:2%;top:2%;width:46%") + L(P(SPARK, PAL), "left:44%;top:30%;width:14%"),
  catlife: () => L(S("calico","happy"), "left:2%;bottom:0;width:26%") + L(S("orange","love"), "left:28%;bottom:0;width:40%") + L(S("gray","curl"), "right:0;bottom:0;width:34%") + L(Pix.icon("heart"), "left:44%;top:2%;width:14%"),
  dog: () => { const S = window.DogArt && DogArt.SETS; if(!S) return ""; const CH = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"; const one = (k, fi) => { const A = S[k], f = A.f[fi]; let r = ""; f.forEach((row,y)=>{ for(let x=0;x<row.length;x++){ const i = CH.indexOf(row[x]); if(i>=0) r += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${A.pal[i]}"/>`; } }); return `<svg viewBox="0 0 ${A.w} ${A.h}" shape-rendering="crispEdges" style="width:100%;height:100%;display:block">${r}</svg>`; };
    return `<svg viewBox="0 0 96 76" style="position:absolute;inset:0;width:100%;height:100%"><rect width="96" height="50" fill="#ffe9ee"/><rect y="50" width="96" height="26" fill="#e9bc8c"/><ellipse cx="48" cy="66" rx="40" ry="7" fill="#f7c2d0"/></svg>` + L(one("jack_pp", S.jack_pp.c.happy[0]), "left:4%;top:24%;width:30%") + L(one("shiba_pp", S.shiba_pp.c.open), "left:33%;top:10%;width:36%") + L(one("dach_pp", S.dach_pp.c.mouth), "right:3%;top:24%;width:30%"); },
  voicedraw: () => `<svg viewBox="0 0 96 76" style="position:absolute;inset:0;width:100%;height:100%"><rect x="6" y="8" width="84" height="52" fill="#fffaf2" stroke="#5a3b2e" stroke-width="3"/><path d="M12 44 Q24 18 36 36 T60 30 T84 22" fill="none" stroke="#f08aa0" stroke-width="3" stroke-dasharray="4 3"/><path d="M12 46 Q24 22 36 38 T58 32" fill="none" stroke="#3f9c76" stroke-width="4" stroke-linecap="round"/></svg>` + L(S("orange","happy"), "left:50%;top:6%;width:30%") + L(Pix.icon("note"), "right:2%;top:0;width:18%"),
  wheel: () => (window.PickArt ? PickArt() : "") + L(S("orange","happy"), "right:-2%;bottom:0;width:42%"),
  bowl: () => window.BowlArt ? BowlArt() : "",
  mpet: () => window.MpetArt ? MpetArt() : "",
  crispy: () => { const im = id => window.CrispyArt ? `<img src="${CrispyArt.img(id)}" alt="">` : "";
    const bk = P(["OOOOOOOOOOOOOOOOOOOO", "OpPpPpPpPpPpPpPpPpPO", ".OpwpwpwpwpwpwpwpwO.", ".OpPpPpPpPpPpPpPpPO.", ".OpwpwpwpwpwpwpwpwO.", "..OpPpPpPpPpPpPpPO..", "..OOOOOOOOOOOOOOOO.."], { p: "#e86f84", P: "#f49aaa", w: "#fff3f0" });
    return L(im("egg"), "left:30%;bottom:26%;width:34%") + L(im("melon"), "left:6%;bottom:16%;width:38%;transform:rotate(-10deg)") + L(im("star"), "left:50%;bottom:16%;width:38%;transform:rotate(9deg)") + L(bk, "left:4%;bottom:0;width:84%"); },
  squish: () => L(S("orange","happy"), "left:16%;bottom:0;width:62%;transform:scale(1.22,.7);transform-origin:50% 100%") + L(Pix.icon("paw"), "left:38%;top:4%;width:24%") + L(Pix.icon("heart"), "left:6%;top:8%;width:15%") + L(Pix.icon("heart"), "right:6%;top:20%;width:12%"),
  runner: () => L(S("white","wave"), "left:4%;top:-4%;width:50%") + L(P(CACTUS, PAL), "right:10%;bottom:6%;width:22%") + `<span class="gaGround"></span>`,
};
})();
