/*! 喵喵小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// 遊戲：別吃那顆喵！（12/23）
// 每個人偷偷選一顆糖下毒，大家輪流吃糖，吃到毒（自己下的也算）就出局，最後留下的人贏。
// 規則和誰下毒都在伺服器（update_131，secret_games），這裡只負責畫面：poison_view／start／pick／eat／leave。
// 伺服器有變化會廣播 {t:"sg", g:"poison", id, v}（不帶秘密），收到就重新 poison_view。
// 每個玩家照順序配一個毒藥顏色（紫綠紅藍橘粉），被吃掉的毒糖用下毒的人的顏色顯示。
(function(){
const PX = (rows, pal, cls) => { const w = Math.max(...rows.map(r => r.length)), h = rows.length; let r = "";
  rows.forEach((row, y) => [...row].forEach((c, x) => { if(pal[c]) r += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${pal[c]}"/>`; }));
  return `<svg class="${cls || ""}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">${typeof pxC === "function" ? pxC(r) : r}</svg>`; };
const DK = "#2a1530";
const GOLD = { O:DK, G:"#f3c85a", g:"#b8862b", h:"#fff1b8" };
const PCOL = [["#b06bff","#ecd8ff","紫"],["#4fd36a","#d2ffd9","綠"],["#ff4f6a","#ffd0d8","紅"],["#3fa8ff","#d2ecff","藍"],["#ffa63d","#ffe6c4","橘"],["#ff6fd0","#ffd6f2","粉"]];
// 12/23 站長：糖果要再精緻一點 → 用形狀畫，自動光影、高光、外框（8 種形狀 × 6 種顏色）；太單調的（圓球、愛心、星星、軟糖、馬卡龍）加了淋醬、糖霜、糖珠
const OUT = "#2a1530";
const COL = [ // 主色, 亮, 暗, 更暗, 第二色
  ["#ff7aa8","#ffc2d8","#d9507e","#a8355c","#ffffff"],
  ["#5fd3a5","#bff5df","#2fa57a","#1f7a58","#ffffff"],
  ["#ffcf4a","#fff2b0","#e0a020","#b07810","#ffffff"],
  ["#a58cff","#ddd2ff","#7a5ce0","#5640b0","#ffffff"],
  ["#ff9b5a","#ffd6b8","#e06a2a","#b04a16","#fff3e0"],
  ["#5fb8ff","#c8e8ff","#2f86d8","#1f5ea8","#ffffff"],
];
const inE = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
const CW = 26, CH = 20;
// 每種形狀：回傳每格的「區域」：0 空、1 主體、2 包裝紙、3 夾心、4 棒子、5 第二色花紋
const SHAPE = {
  wrap: (x, y) => { // 包裝糖：中間橢圓＋兩邊扭轉的包裝紙
    if(inE(x, y, 13, 10, 6.6, 5.4)) return 1;
    const l = x < 7 && Math.abs(y - 10) <= (7 - x) * 0.9 + 1.2 && x >= 1.5, r = x > 19 && Math.abs(y - 10) <= (x - 19) * 0.9 + 1.2 && x <= 24.5;
    if(l || r) return 2; return 0; },
  ball: (x, y) => inE(x, y, 13, 10, 7.6, 7.6) ? 1 : 0,
  heart: (x, y) => { const X = (x - 13) / 7.8, Y = -(y - 9.4) / 7.8; const v = (X * X + Y * Y - 1) ** 3 - X * X * Y * Y * Y; return v <= 0 ? 1 : 0; },
  star: (x, y) => { const dx = x - 13, dy = y - 10.6, a = Math.atan2(dy, dx) + Math.PI / 2, r = Math.hypot(dx, dy); const k = Math.cos(Math.PI / 5) / Math.cos((a % (2 * Math.PI / 5) + 2 * Math.PI / 5) % (2 * Math.PI / 5) - Math.PI / 5); return r <= 8.8 * (0.52 + 0.48 * Math.pow(Math.abs(Math.cos(a * 2.5)), 1.6)) ? 1 : 0; },
  swirl: (x, y) => { if(!inE(x, y, 13, 10, 7.6, 7.6)) return 0; const a = Math.atan2(y - 10, x - 13), r = Math.hypot(x - 13, y - 10); return ((a + r * 0.55 + 7) % 1.57) < 0.78 ? 5 : 1; },
  macaron: (x, y) => { if(Math.abs(y - 10.2) <= 1.6 && Math.abs(x - 13) <= 7.4) return 3; if(inE(x, y, 13, 6.6, 8.2, 3.4) || inE(x, y, 13, 13.8, 8.2, 3.4)) return 1; return 0; },
  gum: (x, y) => { if(y > 15.6 || y < 3) return 0; const half = 3.6 + (y - 3) * 0.42 + (y > 13 ? -(y - 13) * 0.6 : 0); return Math.abs(x - 13) <= half ? (y > 14.6 ? 1 : 1) : 0; },
  lolly: (x, y) => { if(inE(x, y, 13, 8.2, 6.6, 6.6)){ const a = Math.atan2(y - 8.2, x - 13), r = Math.hypot(x - 13, y - 8.2); return ((a + r * 0.6 + 7) % 1.57) < 0.78 ? 5 : 1; } if(Math.abs(x - 13) <= 0.9 && y > 14 && y < 19.5) return 4; return 0; },
};
const SHN = Object.keys(SHAPE);
function grid(kind, ci){
  const c = COL[ci % COL.length], f = SHAPE[kind], g = [];
  for(let y = 0; y < CH; y++){ g[y] = []; for(let x = 0; x < CW; x++) g[y][x] = f(x + .5, y + .5); }
  const z = (x, y) => (g[y] && g[y][x]) || 0;
  const out = Array.from({ length: CH }, () => Array(CW).fill(null));
  // 找主體的範圍，算光影
  for(let y = 0; y < CH; y++) for(let x = 0; x < CW; x++){ const v = g[y][x]; if(!v) continue;
    let base = v === 2 ? c[4] : v === 3 ? "#fff6e8" : v === 4 ? "#fff6e8" : v === 5 ? c[4] : c[0];
    let light = v === 2 ? "#ffffff" : v === 5 ? "#ffffff" : c[1], dark = v === 2 ? c[1] : v === 5 ? c[1] : c[2], dark2 = v === 2 ? c[2] : c[3];
    if(v === 3){ light = "#ffffff"; dark = "#f0d9b8"; dark2 = "#d9b88a"; base = ci % 2 ? "#fff1d6" : c[1]; }
    if(v === 4){ light = "#ffffff"; dark = "#e6dcc8"; dark2 = "#cbbd9e"; }
    let col = base;
    const e1 = !z(x - 1, y) || !z(x, y - 1), d1 = !z(x + 1, y) || !z(x, y + 1), d2 = !z(x + 2, y + 1) || !z(x + 1, y + 2);
    if(d1) col = dark2; else if(d2) col = dark; else if(e1) col = light;
    out[y][x] = col; }
  // 包裝紙的摺痕
  if(kind === "wrap") [[3,7],[3,13],[4,9],[4,11],[22,7],[22,13],[21,9],[21,11],[2,10],[23,10]].forEach(([x, y]) => { if(g[y][x] === 2) out[y][x] = c[1]; });
  if(kind === "wrap") for(let y = 4; y < 17; y++) for(let x = 6; x < 21; x++) if(g[y][x] === 1 && (x + y) % 5 === 0 && out[y][x] === c[0]) out[y][x] = c[1];
  // 12/23 站長：太單調的加細節
  const inD = (x, y, d) => { for(let j = -d; j <= d; j++) for(let i = -d; i <= d; i++) if(!z(x + i, y + j)) return false; return true; };
  const SPR = ["#ff7aa8","#5fd3a5","#ffcf4a","#5fb8ff","#ffffff","#a58cff"];
  if(kind === "ball"){ // 巧克力松露：巧克力底＋彩色淋醬＋糖珠
    for(let y = 0; y < CH; y++) for(let x = 0; x < CW; x++) if(g[y][x]){ const e = out[y][x];
      out[y][x] = e === c[3] ? "#3e2216" : e === c[2] ? "#5a321f" : e === c[1] ? "#9a6440" : "#7a4a2e"; }
    for(let x = 6; x < 21; x++){ const yy = 6 + Math.round(Math.sin(x * 1.1) * 1.2); [yy, yy + 1].forEach((y, k) => { if(inD(x, y, 1)) out[y][x] = k ? c[0] : c[1]; }); const y2 = 11 + Math.round(Math.sin(x * 1.1 + 2) * 1.2); if(inD(x, y2, 1)) out[y2][x] = c[0]; }
    [[9,9,0],[14,8,2],[17,10,3],[11,13,5],[15,14,4],[8,12,1]].forEach(([x,y,k]) => { if(inD(x, y, 1)) out[y][x] = SPR[(k + ci) % 6]; }); }
  if(kind === "heart"){ // 糖霜邊＋彩色糖珠
    for(let y = 0; y < CH; y++) for(let x = 0; x < CW; x++) if(g[y][x] && inD(x, y, 1) && !inD(x, y, 2)) out[y][x] = "#ffffff";
    [[10,8,0],[15,7,2],[13,11,3],[11,12,1],[16,10,5]].forEach(([x,y,k]) => { if(inD(x, y, 2)) out[y][x] = SPR[(k + ci + 1) % 6]; }); }
  if(kind === "star"){ // 中間一顆亮色小星星＋閃光
    for(let y = 0; y < CH; y++) for(let x = 0; x < CW; x++) if(g[y][x] && SHAPE.star(13 + (x + .5 - 13) * 2.1, 10.6 + (y + .5 - 10.6) * 2.1)) out[y][x] = c[1];
    [[13,10],[12,10],[13,9]].forEach(([x,y]) => { if(g[y][x]) out[y][x] = "#ffffff"; }); }
  if(kind === "macaron"){ // 馬卡龍裙邊
    for(let x = 6; x < 21; x++){ [8, 12].forEach(y => { if(g[y] && g[y][x] === 1 && x % 2 === 0) out[y][x] = c[1]; }); } }
  if(kind === "gum"){ for(let x = 0; x < CW; x++) for(let y = 13; y < 16; y++) if(g[y][x] && out[y][x] === c[0]) out[y][x] = c[2];
    [[13,8],[10,10],[16,13],[12,12],[14,5],[9,9]].forEach(([x, y]) => { if(g[y][x] && inD(x, y, 1)) out[y][x] = "#ffffff"; }); }
  // 軟糖：糖粒
  if(kind === "gum") [[10,7],[15,6],[12,10],[17,11],[9,13],[14,14],[11,5],[16,9]].forEach(([x, y]) => { if(g[y][x]) out[y][x] = "#ffffff"; });
  // 高光
  const hl = { wrap:[[9,7],[10,6],[11,6],[9,8]], ball:[[8,5],[9,4],[10,4],[8,6],[11,4]], heart:[[8,6],[9,5],[10,5],[8,7]], star:[[11,6],[12,5],[11,7]], swirl:[[8,5],[9,4],[10,4],[8,6]], macaron:[[8,5],[9,4],[10,4],[11,4]], gum:[[11,4],[12,4],[10,5]], lolly:[[9,4],[10,3],[11,3],[9,5]] }[kind] || [];
  hl.forEach(([x, y]) => { if(g[y] && g[y][x] && g[y][x] !== 4) out[y][x] = "#ffffff"; });
  // 外框
  const res = out.map(r => r.slice());
  for(let y = 0; y < CH; y++) for(let x = 0; x < CW; x++) if(!out[y][x] && [[1,0],[-1,0],[0,1],[0,-1]].some(([dx, dy]) => out[y + dy] && out[y + dy][x + dx])) res[y][x] = OUT;
  // 區域交界（包裝紙和糖、夾心）也描線
  for(let y = 1; y < CH - 1; y++) for(let x = 1; x < CW - 1; x++){ const v = g[y][x]; if(!v) continue;
    if((v === 1 && (g[y][x + 1] === 2 || g[y][x - 1] === 2)) || (v === 1 && (g[y + 1][x] === 3 || g[y - 1][x] === 3))) res[y][x] = OUT; }
  return res;
}
function candySvg(kind, ci, cls){
  const g = grid(kind, ci); let r = "", minY = CH, maxY = 0;
  g.forEach((row, y) => row.forEach((c, x) => { if(c){ r += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${c}"/>`; minY = Math.min(minY, y); maxY = Math.max(maxY, y); } }));
  return `<svg class="${cls || ""}" viewBox="0 0 ${CW} ${CH}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">${typeof pxC === "function" ? pxC(r) : r}</svg>`;
}
const CANDY = []; SHN.forEach(k => COL.forEach((_, ci) => CANDY.push(candySvg(k, ci, "cdy " + k))));
const CANDLE = PX(["...Y...","..YFY..","..FWF..","..FWF..","...O...","..OCO..","..OCCO.","..OCLO.","..OCLO.","..OCLO.","..OCLO.","..OCLO.",".OGGGGO","OGgggggO".slice(0, 7),".OOOOO."],
  { Y:"#ffb347", F:"#ffd65c", W:"#fff7d6", O:DK, C:"#f4ecdc", L:"#d9ccb4", G:"#f3c85a", g:"#b8862b" });
const BOTTLE = (c1, c2) => PX(["...OOO...","...OKO...","...OKO...","..OOOOO..","..OGGGO..",".OCLLCCO.","OCLHCCCDO","OCHCCCCDO","OCCCCCCDO","OCCCCCDDO",".OCCCDDO.","..OOOOO.."],
  { O:DK, K:"#9c6b3c", G:"#f3c85a", C:c1, L:c2, H:"#ffffff", D:"#00000044" });
const ORN = PX(["OOOOOOO..","OhGGGGgO.","OGgOOOOgO","OGO.OGO.O","OGO.OhGO.","OGOOGGO..","OgO.OO...",".Og......","..O......"], GOLD);
const VIAL = i => PX(["..OOO..","..OKO..","..OGO..",".OPPPO.","OPHPPPO","OPPPPPO","OPPPPPO",".OPPPO.","..OOO.."], { O:DK, K:"#9c6b3c", G:"#f3c85a", P:PCOL[i % 6][0], H:PCOL[i % 6][1] });
const SKULL = i => PX([".OOOOOOO.","OWWWWWWWO","OWWWWWWWO","OWOOWOOWO","OWOOWOOWO","OWWWOWWWO",".OWWWWWO.","..OWOWO..","..OOOOO.."], { O:DK, W:PCOL[i % 6][0] });
const CROWN = PX(["....O....","...OhO...","O..OGO..O","OhOOGOOhO","OGhGGGhGO","OGGRGBGGO","OGGGGGGGO","OOOOOOOOO"], { O:DK, G:"#f3c85a", h:"#fff1b8", R:"#ff5a7a", B:"#5fb8ff" });
const HOUSE = PX(["....OO....","...OWWO...","..OWWWWO..",".OWWWWWWO.","OOOOOOOOOO",".OBBBBBBO.",".OBBOOBBO.",".OBBOOBBO.",".OOOOOOOO."], { O:DK, W:"#ff8a8a", B:"#f4ecdc" });
const SPARK = PX(["...O...","...Y...","OYYWYYO","...Y...","...O..."], { O:"#f3c85a", Y:"#ffe08a", W:"#ffffff" });
const orn4 = () => `<span class="zqOrn tl">${ORN}</span><span class="zqOrn tr">${ORN}</span><span class="zqOrn bl">${ORN}</span><span class="zqOrn br">${ORN}</span>`;
const scene = () => `<div class="zqScene"><div class="zqWin"></div><div class="zqShelf l"></div><div class="zqShelf r"></div>
  <span class="zqGlow" style="left:2px"></span><span class="zqGlow" style="right:2px"></span>
  <span class="zqObj zqFl" style="left:18px;width:20px">${CANDLE}</span><span class="zqObj" style="left:44px;width:24px">${BOTTLE("#b06bff","#e0c2ff")}</span><span class="zqObj" style="left:72px;width:20px">${BOTTLE("#5fd3a5","#c9f7e4")}</span>
  <span class="zqObj" style="right:74px;width:22px">${BOTTLE("#ff7aa8","#ffd0e0")}</span><span class="zqObj" style="right:48px;width:20px">${BOTTLE("#ffcf4a","#fff0a8")}</span><span class="zqObj zqFl" style="right:20px;width:20px">${CANDLE}</span></div>`;
const hash = s => { let h = 7; for(const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const ERR = { not_member:"不在這個小窩或房間裡", bad_players:"人數要 2～6 人", playing:"已經有一局在玩了", not_player:"你不是這局的玩家", picked:"已經下好毒了", not_turn:"還沒輪到你",
  eaten:"這顆已經被吃掉了", bad_n:"選的糖不對", out:"你已經出局了", ended:"這局結束了" };

App.registerGame({
  id: "poison", owner: true,   // 12/23 先給站長小窩試玩，開放給大家時拿掉 owner
  added: "2026-12-23",
  name: "別吃那顆喵！",
  desc: "每個人偷偷下毒，輪流吃糖，吃到毒就出局！",
  icon: () => CANDY[0],
  mount(el, ctx){
    const { esc, SFX } = ctx;
    el.classList.add("zqRoot");
    let cnt = null, V = null, alive = true, busy = false, sel = -1, seenEat = -1, seenId = null, popT = 0, tick = 0, poll = 0, base = 0, lastErr = "", dismissed = null;
    const room = () => (ctx.roomId && ctx.roomId()) || null;
    const FA = !!ctx.famAll, PARTY = !!ctx.party;
    const here = () => FA || PARTY ? ctx.players() : [ctx.me.uid].concat(ctx.partner() ? [ctx.partner().user_id] : []);
    const nm = u => u === ctx.me.uid ? "你" : ctx.nameOf(u);
    const pName = i => V && V.players[i] ? (i === V.me ? "你" : esc(V.players[i].name || "喵友")) : "";
    const pCol = (i, t) => `<span style="color:${PCOL[i % 6][0]}">${t}</span>`;
    const left = () => V && V.due ? Math.max(0, Math.ceil((V._due - Date.now()) / 1000)) : 0;
    const look = i => CANDY[(hash(V ? V.id : "") + i * 7) % CANDY.length];
    async function call(fn, args){
      try{ const r = await ctx.rpc(fn, args); return r; }
      catch(e){ const m = String(e && e.message || e); lastErr = /does not exist|function|schema cache|PGRST202|404/i.test(m) ? "nosql" : "net"; return null; }
    }
    function take(r){
      if(!r || r.error && !r.id){ if(r && r.error){ ctx.toast(ERR[r.error] || "沒有成功，再試一次"); if(["not_turn","picked","eaten","ended","out","not_player"].includes(r.error)) refresh(); } return false; }
      if(r.id === undefined) return false;
      const t = r.now ? new Date(r.now).getTime() : Date.now();
      r._due = r.due ? Date.now() + (new Date(r.due).getTime() - t) : 0;
      const prev = V; V = r.id ? r : null; lastErr = "";
      if(V && (!prev || prev.id !== V.id)) sel = -1;
      if(V && prev && prev.id === V.id && prev.phase !== V.phase) sel = -1;
      render(); return true;
    }
    async function refresh(){ const r = await call("poison_view", { p_room: room() }); if(!alive) return; if(r) take(r); else render(); }
    // 12/23 站長：可以自己選幾顆糖（按開始的人決定），預設照人數
    const nDef = k => k <= 2 ? 12 : k === 3 ? 15 : k === 4 ? 16 : 20;
    const nMin = k => Math.max(6, k * 2), N_MAX = 30;
    const nNow = k => Math.min(N_MAX, Math.max(nMin(k), cnt == null ? nDef(k) : cnt));
    async function start(){
      if(busy) return; busy = true; SFX.select();
      const pl = FA ? ctx.players() : null, k = here().length, n = nNow(k);
      let r = await call("poison_start", { p_room: room(), p_players: pl, p_n: n });
      if(!r && lastErr === "nosql"){ r = await call("poison_start", { p_room: room(), p_players: pl }); // 後端還沒加 p_n
        if(r && !r.error && n !== nDef(k)) ctx.toast("自己選顆數還沒開放，這局先用標準顆數"); }
      busy = false;
      if(r && r.error === "playing"){ ctx.toast("已經有一局在玩了，一起看看吧"); dismissed = null; refresh(); return; }
      if(r && !r.error){ dismissed = null; take(r); } else if(r) take(r); else ctx.toast(lastErr === "nosql" ? "還沒開放，等站長更新喔" : "連不上，再試一次");
    }
    async function act(fn){ if(busy || sel < 0 || !V) return; busy = true; const n = sel;
      const r = await call(fn, { p_id: V.id, p_n: n }); busy = false;
      if(r && !r.error){ if(fn === "poison_pick") SFX.select(); take(r); } else if(r) take(r); else ctx.toast("連不上，再試一次"); }
    async function leave(){ if(!V || busy) return; const b = el.querySelector("#zqLeave");
      if(b && !b.dataset.arm){ b.dataset.arm = "1"; b.textContent = "再按一次就離開這局"; setTimeout(() => { if(b.isConnected){ delete b.dataset.arm; b.textContent = "不玩了"; } }, 4000); return; }
      busy = true; await call("poison_leave", { p_id: V.id }); busy = false; refresh(); }

    // ---------- 畫面 ----------
    function plaque(sub){ const t = V && V.phase !== "end" && V.due ? left() : null;
      return `<div class="zqPlaque">${orn4()}${t != null ? `<span class="zqTime ${t <= 10 ? "hot" : ""}" id="zqT">${t}</span>` : ""}<h2>別吃那顆喵！</h2><small>${sub}</small></div>`; }
    function players(){
      if(!V) return "";
      return `<div class="zqPl">${V.players.map((p, i) => { const out = !!p.out, turn = V.phase === "eat" && V.turn === i;
        const badge = V.phase === "pick" && p.ready ? `<span class="bd ok">✓</span>` : out ? `<span class="bd">${p.out === "left" ? HOUSE : SKULL((p.by && p.by[0]) || 0)}</span>` : "";
        return `<div class="zqP ${turn ? "turn" : ""} ${out ? "out" : ""} ${i === V.me ? "me" : ""}">${turn ? `<span class="arr"></span>` : ""}${badge}<div class="fr">${ctx.sprite(p.cat || "orange", out ? "cry" : turn ? "surprised" : "normal")}<span class="pv">${VIAL(i)}</span></div><i style="border-color:${PCOL[i % 6][0]}">${i === V.me ? "你" : esc(p.name || "喵友")}</i></div>`; }).join("")}</div>`; }
    function table(fin){
      const E = {}; V.eat.forEach(e => E[e.i] = e); const P = {}; if(fin && V.poison) Object.keys(V.poison).forEach(k => { (P[V.poison[k]] = P[V.poison[k]] || []).push(+k); });
      const cols = V.n % 4 && !(V.n % 5) ? 5 : 4, can = (V.phase === "pick" && V.me != null && V.mine == null) || (V.phase === "eat" && V.turn === V.me && V.me != null && !V.players[V.me].out);
      return `<div class="zqTable"><div class="zqG c${cols}">${Array.from({ length: V.n }, (_, i) => { const e = E[i], mine = V.mine === i, rev = fin ? (P[i] || []) : e ? e.hit : [];
        const own = rev[0], cls = [e ? "eaten" : "", sel === i && !e ? "sel" : "", mine ? "mine" : "", rev.length && !e ? "rev" : "", can && !e ? "can" : ""].join(" ");
        return `<button class="zqC ${cls}" data-i="${i}" style="--pc:${PCOL[(own != null ? own : (V.me || 0)) % 6][0]}" ${can && !e ? "" : "disabled"}>${look(i)}${mine && !e ? `<span class="mk">${VIAL(V.me)}</span>` : ""}${rev.map((k, j) => `<span class="mk${e ? " dn" : ""}" style="${j ? `right:${6 + j * 12}px` : ""}">${SKULL(k)}</span>`).join("")}${rev.length && (fin || e) ? `<span class="who" style="border-color:${PCOL[own % 6][0]};color:${PCOL[own % 6][1]}">${rev.map(k => k === V.me ? "我" : esc(V.players[k].name || "")).join("、")}</span>` : ""}</button>`; }).join("")}</div></div>
        ${V.phase === "eat" ? `<div class="zqKey">${V.players.map((p, i) => `<span><i style="background:${PCOL[i % 6][0]}"></i>${i === V.me ? "我" : esc(p.name || "")}的毒</span>`).join("")}</div>` : ""}`; }
    function lobby(){
      const ps = here(), n = ps.length, ok = n >= 2 && n <= 6, why = !FA && !PARTY && !ctx.partner() ? "等另一半加入小窩，就可以一起玩" : n < 2 ? (FA ? "等家人也打開這個遊戲…" : "等朋友進房間…") : n > 6 ? "最多 6 個人一起玩" : "";
      return `${scene()}${plaque(FA ? "全家一起玩・2～6 人" : PARTY ? "跟朋友一起玩・2～6 人" : "兩個人一起玩")}
        <div class="zqPanel">${orn4()}<h4>✦ 遊戲規則 ✦</h4>
          <div class="zqStep"><span class="n">1</span><span class="ic">${VIAL(0)}</span><div>每個人<em>偷偷</em>選一顆糖下毒（60 秒）</div></div>
          <div class="zqStep"><span class="n">2</span><span class="ic">${CANDY[0]}</span><div>大家輪流吃一顆糖（每次 30 秒）</div></div>
          <div class="zqStep"><span class="n">3</span><span class="ic">${SKULL(2)}</span><div>吃到毒藥就出局（自己下的也算！）</div></div>
          <div class="zqStep"><span class="n">4</span><span class="ic">${CROWN}</span><div>撐到最後的人獲勝</div></div></div>
        <div class="zqMsg"><b>${n} 位玩家${ok ? "已入座" : ""}</b><small>${why || (FA ? "家人打開遊戲就會出現在這裡" : "每個人的毒藥有自己的顏色")}</small></div>
        <div class="zqPl">${ps.slice(0, 6).map(u => `<div class="zqP"><div class="fr">${ctx.sprite(ctx.catOf(u) || "orange", "happy")}</div><i>${esc(nm(u))}</i></div>`).join("")}</div>
        ${ok && lastErr !== "nosql" ? cntHtml(n) : ""}
        ${lastErr === "nosql" ? `<div class="zqNote">這個遊戲還在準備中，等站長更新喔</div>` : `<button class="zqBtn" id="zqGo" ${ok ? "" : "disabled"}>開始這一局</button><div class="zqNote">${ok ? `開始後每個人會分到一個毒藥顏色・${nNow(n)} 顆糖果・<b>${n} 瓶毒藥</b>` : ""}</div>`}`;
    }
    function cntHtml(k){ const v = nNow(k), d = nDef(k), lo = nMin(k);
      const feel = v <= Math.round(d * .7) ? "很快就有人中毒，超刺激！" : v < d ? "比較快分出勝負" : v === d ? `${k} 個人玩的標準顆數` : v < d * 1.5 ? "比較久、比較好躲" : "玩很久的大桌子";
      return `<div class="zqCnt"><div class="hd">${CANDY[11]}<b>要放幾顆糖？</b>${v === d ? `<span class="std">標準</span>` : ""}</div>
        <div class="row"><button class="zqStp" data-cn="-1" ${v <= lo ? "disabled" : ""}>－</button><div class="v"><b>${v}</b><small>顆</small></div><button class="zqStp" data-cn="1" ${v >= N_MAX ? "disabled" : ""}>＋</button></div>
        <div class="zqQk">${[...new Set([lo, Math.round(d * .7), d, Math.round(d * 1.5), N_MAX])].filter(x => x >= lo && x <= N_MAX).sort((a, b) => a - b).map(x => `<button class="${x === v ? "on" : ""}" data-cv="${x}">${x}</button>`).join("")}</div>
        <small class="ft">${feel}・按「開始」的人決定</small></div>`; }
    function rank(){ // 冠軍→最晚出局→最早出局，回家的人最後
      const out = {}; V.eat.forEach((e, k) => { if(e.hit.length) out[e.by] = k; });
      return V.players.map((p, i) => i).sort((a, b) => { const wa = (V.win || []).includes(a), wb = (V.win || []).includes(b); if(wa !== wb) return wa ? -1 : 1;
        const la = V.players[a].out === "left", lb = V.players[b].out === "left"; if(la !== lb) return la ? 1 : -1; return (out[b] ?? -1) - (out[a] ?? -1); }); }
    function render(){
      if(!alive) return;
      clearTimeout(poll);
      if(!V || dismissed === V.id){ el.innerHTML = `<div class="zq">${lobby()}</div>`; const b = el.querySelector("#zqGo"); if(b) b.onclick = start;
        const k = here().length; el.querySelectorAll("[data-cn]").forEach(x => x.onclick = () => { cnt = nNow(k) + +x.dataset.cn; SFX.tap && SFX.tap(); render(); });
        el.querySelectorAll("[data-cv]").forEach(x => x.onclick = () => { cnt = +x.dataset.cv; SFX.tap && SFX.tap(); render(); }); return; }
      const fin = V.phase === "end", me = V.me, out = me != null && V.players[me].out;
      let sub = "", msg = "", tip = "", btn = "";
      if(V.phase === "pick"){ sub = "第一幕・偷偷下毒";
        const wait = V.players.filter(p => !p.ready && !p.out).length;
        if(me == null){ msg = "大家正在偷偷下毒…"; tip = "你這局在旁邊看"; }
        else if(V.mine == null){ msg = "挑一顆糖，悄悄下毒"; tip = `你的毒是${pCol(me, PCOL[me % 6][2] + "色")}・只有你看得到`; btn = `<button class="zqBtn pur" id="zqAct" ${sel < 0 ? "disabled" : ""}>${sel < 0 ? "先點一顆糖" : "就決定是這顆"}</button><div class="zqNote">下好就不能換了・時間到會幫你隨便選一顆</div>`; }
        else { msg = "毒下好了"; tip = wait ? `等 ${wait} 個人下毒…` : "準備開始！"; }
      } else if(V.phase === "eat"){ sub = "第二幕・輪流吃糖";
        if(V.turn === me && !out){ msg = "輪到你了"; tip = V.mine != null ? `發${pCol(me, PCOL[me % 6][2] + "光")}的那顆是你下的毒，千萬別吃` : "挑一顆吃吃看";
          btn = `<button class="zqBtn" id="zqAct" ${sel < 0 ? "disabled" : ""}>${sel < 0 ? "先點一顆糖" : "吃掉這顆"}</button>`; }
        else { msg = `${pName(V.turn)} 正在挑糖…`; tip = out ? "你出局了，可以在旁邊看" : "輪到你的時候會提醒"; }
        const pois = V.players.filter(p => !p.out).length;
        btn += `<div class="zqNote">已經吃掉 ${V.eat.length} 顆・<b>還有 ${pois} 個人在場</b></div>`;
      }
      if(fin){ const w = V.win || [], r = rank();
        el.innerHTML = `<div class="zq">${scene()}${plaque("終幕")}
          <div class="zqWinBox"><span class="zqRays"></span>${orn4()}<div class="cr">${CROWN}</div>
            ${w.length ? `<div class="wc">${w.map(i => ctx.sprite(V.players[i].cat || "orange", "love")).join("")}</div><b>${w.length === 1 ? `${pName(w[0])} 獲勝` : "平手！"}</b><small>${w.length === 1 ? (w[0] === me ? "你撐到最後，一顆毒都沒吃到！" : "撐到最後，一顆毒都沒吃到") : `${w.map(pName).join("、")} 都活下來了`}</small>` : `<b>大家都回家了</b><small>這局沒有人留到最後</small>`}</div>
          <div class="zqMsg"><b>揭曉每個人的毒藥</b></div>${table(true)}
          <div class="zqLg">${r.map((i, k) => `<span style="border-color:${PCOL[i % 6][0]}">${ctx.sprite(V.players[i].cat || "orange", w.includes(i) ? "love" : "cry")}<b class="lv">${VIAL(i)}</b>${pName(i)}<em>${w.includes(i) ? (w.length > 1 ? "平手" : "冠軍") : V.players[i].out === "left" ? "回家了" : `第 ${k + 1} 名`}</em></span>`).join("")}</div>
          <button class="zqBtn" id="zqAgain">再來一局</button><button class="zqLink" id="zqBack">回到大廳</button></div>`;
        el.querySelector("#zqAgain").onclick = start; el.querySelector("#zqBack").onclick = () => { SFX.tap(); dismissed = V.id; render(); };
      } else {
        el.innerHTML = `<div class="zq">${scene()}${plaque(sub)}${players()}<div class="zqMsg"><b>${msg}</b><small>${tip}</small></div>${table(false)}${btn}${me != null && !out ? `<button class="zqLink" id="zqLeave">不玩了</button>` : ""}</div>`;
        el.querySelectorAll(".zqC.can").forEach(b => b.onclick = () => { const i = +b.dataset.i; sel = sel === i ? -1 : i; SFX.tap(); render(); });
        const a = el.querySelector("#zqAct"); if(a) a.onclick = () => act(V.phase === "pick" ? "poison_pick" : "poison_eat");
        const l = el.querySelector("#zqLeave"); if(l) l.onclick = leave;
        // 備援：萬一沒收到廣播，遊戲進行中 12 秒問一次
        poll = setTimeout(refresh, 12000);
      }
      showEat();
    }
    // 12/23 站長：吃到糖和毒藥都要有動畫 → 全螢幕小劇場：糖掉進嘴巴 → 嚼嚼（大家都不知道結果）→ 好甜／中毒
    function showEat(){
      if(!V || V.id !== seenId){ seenId = V && V.id; if(V) seenEat = V.eat.length - 1; return; }
      if(V.eat.length - 1 <= seenEat) return;
      const e = V.eat[V.eat.length - 1]; seenEat = V.eat.length - 1;
      const who = e.by, by = e.hit, bad = by.length > 0, cat = V.players[who].cat || "orange", meEat = who === V.me;
      const name = meEat ? "你" : esc(V.players[who].name || "喵友"), col = bad ? PCOL[by[0] % 6] : null;
      const old = document.querySelector(".zqEat"); if(old) old.remove(); clearTimeout(popT);
      const o = document.createElement("div"); o.className = "zqEat" + (bad ? " bad" : " ok");
      if(col) o.style.setProperty("--pc", col[0]);
      const parts = Array.from({ length: bad ? 14 : 18 }, (_, k) => { const a = (k / (bad ? 14 : 18)) * Math.PI * 2 + Math.random() * .4, r = 70 + Math.random() * 60;
        return bad ? `<i class="bb" style="--dx:${(Math.random() * 160 - 80) | 0}px;--d:${(k * 0.07).toFixed(2)}s;--s:${(6 + Math.random() * 10) | 0}px"></i>`
          : `<i class="${k % 3 ? "px" : "sp"}" style="--dx:${(Math.cos(a) * r) | 0}px;--dy:${(Math.sin(a) * r - 20) | 0}px;--c:${["#ff7aa8","#ffe08a","#5fd3a5","#5fb8ff","#ffffff","#c79bff"][k % 6]}">${k % 3 ? "" : SPARK}</i>`; }).join("");
      o.innerHTML = `<div class="stg"><div class="halo"></div><div class="cat">${ctx.sprite(cat, "happy")}</div><div class="cd">${look(e.i)}</div><div class="chew"><span>嚼</span><span>嚼</span><span>…</span></div><div class="fx">${parts}</div>${bad ? `<div class="sk">${SKULL(by[0])}</div>` : ""}</div>
        <div class="cap"><small>${name}吃了一顆糖</small><b>${bad ? "中毒了！" : "好甜～安全！"}</b><em>${bad ? `${name}吃到 ${by.map(k => pCol(k, (k === who ? "自己" : k === V.me ? "你" : esc(V.players[k].name)) + "的" + PCOL[k % 6][2] + "色")).join("、")}毒藥，出局` : meEat ? "呼～逃過一劫" : "還好不是毒藥"}</em></div>`;
      document.body.appendChild(o);   // 放在 body，畫面重畫才不會把動畫洗掉
      const catEl = o.querySelector(".cat"), T = [];
      const at = (ms, f) => T.push(setTimeout(() => { if(o.isConnected) f(); }, ms));
      at(520, () => { catEl.innerHTML = ctx.sprite(cat, "normal"); o.classList.add("chewing"); SFX.tap && SFX.tap(); });
      at(780, () => SFX.tap && SFX.tap()); at(1040, () => SFX.tap && SFX.tap());
      at(1350, () => { o.classList.add("rev"); catEl.innerHTML = ctx.sprite(cat, bad ? "cry" : "happy");
        if(bad){ SFX.boom && SFX.boom(); SFX.miss && SFX.miss(); if(meEat && navigator.vibrate) try{ navigator.vibrate([80, 60, 160]); }catch(x){} }
        else { SFX.match ? SFX.match() : SFX.coin && SFX.coin(); } });
      const end = () => { T.forEach(clearTimeout); o.classList.add("bye"); setTimeout(() => o.remove(), 250); };
      popT = setTimeout(end, bad ? 3600 : 2700); o.onclick = () => { clearTimeout(popT); end(); };
    }
    tick = setInterval(() => { if(!V || V.phase === "end") return; const t = left(), x = el.querySelector("#zqT");
      if(x){ x.textContent = t; x.classList.toggle("hot", t <= 10); }
      if(V.due && Date.now() > V._due + 800 && Date.now() - base > 2500){ base = Date.now(); refresh(); } }, 500);
    this._u = ctx.onSg ? ctx.onSg(p => { if(p.g !== "poison") return; if(PARTY ? p.room !== room() : p.room) return; if(!V || p.id !== V.id || p.v > V.v) refresh(); }) : null;
    this._m = ctx.onMembers ? ctx.onMembers(() => { if(!V || V.phase === "end" || dismissed === V.id) render(); }) : null;
    const vis = () => { if(document.visibilityState === "visible") refresh(); }; document.addEventListener("visibilitychange", vis);
    this._stop = () => { alive = false; clearInterval(tick); clearTimeout(poll); clearTimeout(popT); const zo = document.querySelector(".zqEat"); if(zo) zo.remove(); document.removeEventListener("visibilitychange", vis); if(this._m) this._m(); };
    el.innerHTML = `<div class="zq">${lobby()}</div>`; refresh();
  },
  unmount(){ if(this._u) this._u(); if(this._stop) this._stop(); },
});
if(window.GameArt) window.GameArt.poison = () => `<span class="zqArt">${CANDY[3]}${CANDY[25]}${CANDY[44]}<i>${SKULL(0)}</i></span>`;
})();
