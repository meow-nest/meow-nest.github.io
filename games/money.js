/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// 記帳＋存錢（放在記事本裡的分頁：記事｜記帳｜存錢，由 games/notes.js 叫出來）
// 只是記錄，不會動到真的錢。全部存在 game_state：
//   "money"          主檔：{ v, ms:[有記帳的月份], bud 每月預算, stl:[[id,時間,付的人,收的人,金額]] 結清紀錄（最多 80 筆）, sb:{人:金額} 丟掉的舊結清併成的總數,
//                          g:[存錢目標 {i,n 名字,t 目標,j 撲滿顏色,by,at,s:{人:累計},h:[[人,金額,時間,備註]],dn 達成時間}],
//                          c:[存錢挑戰 {i,k:"52"|"grid",n,u 單位,cells,tk:{格子:人},gl 連到的目標,at}] }
//   "money:YYYY-MM"  每個月的帳（第 1 本，多一個 n＝本數；第 2 本起 "money:YYYY-MM-2"…）：{ e:[[id, 0支出/1收入, 金額, 分類, 備註, 日, 付錢的人, 算誰的("a"大家平分 "s"自己 或某人)]] }
// 人都用 uid 前 8 碼。每份存檔 20KB 以內：一個月的帳分成好幾本（一本最多 PER_P 筆，滿了自動開下一本，最多 MAX_P 本）、目標最多 8 個、挑戰最多 4 個，紀錄太長會自動剪掉舊的。
(function(){
const PER_P = 320, MAX_P = 6, MAX_G = 8, MAX_C = 4;   // 一本最多 320 筆，一個月最多 6 本
const u8 = u => String(u || "").slice(0, 8);
const fmtN = n => Math.round(n).toLocaleString("en-US");
const money$ = n => (n < 0 ? "-$" : "$") + fmtN(Math.abs(n));
const rid = () => Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 5);
const ymOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
const ymAdd = (ym, k) => { const [y, m] = ym.split("-").map(Number), d = new Date(y, m - 1 + k, 1); return ymOf(d); };
const ymTxt = ym => { const [y, m] = ym.split("-").map(Number); return `${y} 年 ${m} 月`; };

// ---------- 像素小圖 ----------
const PAL0 = { O: "#5a3b2e", W: "#ffffff", E: "#2b1d18", Y: "#f6c45f", y: "#ffe7a3", K: "#f0708d", k: "#ffd1dc", B: "#8fc4e8", b: "#d8eefc", G: "#7cc47a", g: "#c9ecbf", R: "#e8475f", P: "#c9a0e0", T: "#d9a066", t: "#f3d2a6", N: "#9aa3ad" };
function px(rows, pal){ pal = Object.assign({}, PAL0, pal || {}); const h = rows.length, w = Math.max(...rows.map(r => r.length)); let s = "";
  rows.forEach((r, y) => { let x = 0; while(x < r.length){ const ch = r[x]; if(ch === "." || !pal[ch]){ x++; continue; } let e = x; while(e < r.length && r[e] === ch) e++; s += `<rect x="${x}" y="${y}" width="${e - x}" height="1" fill="${pal[ch]}"/>`; x = e; } });
  return `<svg viewBox="-.5 -.5 ${w + 1} ${h + 1}" shape-rendering="crispEdges" class="mnPx">${s}</svg>`; }
const IC = {
  food:  ["..OOOOO..", ".OWWWWWO.", "OWWWWyWWO", "OOOOOOOOO", "OKKKKKKKO", ".OKkKKKO.", "..OOOOO.."],
  drink: ["....OO...", "....O....", "..OOOOOO.", "..OWWWWO.", "..OTTTTO.", "..OTTTTO.", "..OETETO.", "..OTETEO.", "...OOOO.."],
  bus:   [".OOOOOOO.", "OBBBBBBBO", "OBbBBbBBO", "OBbBBbBBO", "OBBBBBBBO", "OYBBBBBYO", "OOOOOOOOO", ".OE...EO."],
  shop:  ["...OOO...", "..O...O..", ".OOOOOOO.", ".OKKKKKO.", ".OKkKKKO.", ".OKKKKKO.", ".OKKKKKO.", ".OOOOOOO."],
  fun:   [".OOOOOOO.", "OPPPPPPPO", "OPWPPPEPO", "OWWWPEPEO", "OPWPPPEPO", "OPPOOOPPO", ".OO...OO."],
  home:  ["....O....", "...OKO...", "..OKKKO..", ".OKKKKKO.", "OOOOOOOOO", ".OtttttO.", ".OtOOttO.", ".OtOEttO.", ".OOOOOOO."],
  daily: ["...OWO...", "..OWWWO..", ".OOOOOOO.", ".ObbbbbO.", ".ObBbBbO.", ".ObbbbbO.", ".OOOOOOO."],
  med:   ["..OOOOO..", ".OWWWWWO.", ".OWWKWWO.", ".OWKKKWO.", ".OWWKWWO.", ".OWWWWWO.", "..OOOOO.."],
  gift:  ["..O...O..", "...OKO...", "OOOOKOOOO", "OYYYKYYYO", "OOOOKOOOO", ".OYYKYYO.", ".OYYKYYO.", ".OOOOOOO."],
  date:  [".OO...OO.", "OKKO.OKKO", "OKkKOKKKO", "OKKKKKKKO", ".OKKKKKO.", "..OKKKO..", "...OKO...", "....O...."],
  pet:   [".O.....O.", "OTO...OTO", "OTTOOOTTO", "OTEtTtETO", "OTTtKtTTO", ".OTTTTTO.", "..OOOOO.."],
  other: ["..OOOOO..", ".OWWWWWO.", "OWWWWWWWO", "OWEWEWEWO", "OWWWWWWWO", ".OWWWWWO.", "..OOOOO.."],
  pay:   ["..OOOOO..", ".OYYYYYO.", "..OOOOO..", ".OYYYYYO.", "..OOOOO..", ".OYYYyYO.", "..OOOOO.."],
  pocket:[".OOOOOOO.", "OGGGGGGGO", "OGGGGOOOO", "OGGGGOYWO", "OGGGGOOOO", "OGGGGGGGO", ".OOOOOOO."],
  bonus: ["....O....", "...OYO...", "OOOOYOOOO", "OYYYyYYYO", ".OYYYYYO.", "..OYYYO..", ".OYYOYYO.", ".OOO.OOO."],
  hongbao:[".OOOOOOO.", ".ORRRRRO.", ".OOYYYOO.", ".ORRYRRO.", ".ORRRRRO.", ".ORRRRRO.", ".OOOOOOO."],
  sell:  ["...OOOO..", "..OtttO..", ".OtttOO..", "OtttOEO..", "OttOOO...", "OtOO.....", "OOO......"],
  coin:  ["..OOOOO..", ".OYYYYYO.", "OYYyyYYYO", "OYYyYYYYO", "OYYYYYYYO", ".OYYYYYO.", "..OOOOO.."],
  pig:   ["........O", ".OO..OO.O", "OKKOOKKO.", "OKKKKKKKO", "OKEKKKEKO", "OKKKkkKKO", ".OKKKKKO.", "..OO.OO.."],
  memo:  [".OOOOOO..", ".OyyyyOO.", ".OyOOOyO.", ".OyyyyyO.", ".OyOOOyO.", ".OyyyyyO.", ".OOOOOOO."],
  grid:  ["OOOOOOOOO", "OYOWOWOGO", "OOOOOOOOO", "OWOYOWOWO", "OOOOOOOOO", "OGOWOYOWO", "OOOOOOOOO"],
  crown: ["O...O...O", "OO.OYO.OO", "OYOYYYOYO", "OYYYYYYYO", "OYyYYYyYO", "OOOOOOOOO"],
  cup:   ["OOOOOOO", "OYYYYYO", "OYyYYYO", ".OYYYO.", "..OYO..", "..OYO..", ".OOOOO."],
  paw2:  [".O.O.O.", "OKOKOKO", ".O.O.O.", "..OOO..", ".OKKKO.", ".OKKKO.", "..OOO.."],
  star2: ["....O....", "...OYO...", "OOOOYOOOO", "OYYYyYYYO", ".OYYYYYO.", "..OYYYO..", ".OYYOYYO.", ".OOO.OOO."],
  check2:["........O", ".......OG", "O.....OGO", "GO...OGO.", ".GO.OGO..", "..OGGO...", "...OO...."],
  cal:   [".O.....O.", "OOOOOOOOO", "OKKKKKKKO", "OOOOOOOOO", "OWOWOWOWO", "OWOWOWOYO", "OOOOOOOOO"],
};
const ic = (k, pal) => px(IC[k] || IC.other, pal);
const OUT = [["food", "吃的"], ["drink", "飲料"], ["bus", "交通"], ["shop", "購物"], ["fun", "娛樂"], ["home", "居家"], ["daily", "日用品"], ["med", "醫療"], ["gift", "禮物"], ["date", "約會"], ["pet", "寵物"], ["other", "其他"]];
const INC = [["pay", "薪水"], ["pocket", "零用錢"], ["bonus", "獎金"], ["hongbao", "紅包"], ["sell", "賣東西"], ["other", "其他"]];
const CAT_COL = ["#f0a35e", "#d9a066", "#8fc4e8", "#f0708d", "#c9a0e0", "#e2a96c", "#9fd0e8", "#e8475f", "#f6c45f", "#ff9fb2", "#b88a5a", "#bfb3a8"];
const INC_COL = ["#f6c45f", "#7cc47a", "#ffd36b", "#e8475f", "#d9a066", "#bfb3a8"];
const catOf = (k, c) => (k ? INC : OUT)[c] || (k ? INC : OUT).slice(-1)[0];

// 撲滿（貓咪形狀的玻璃罐，越存越滿）
const JARS = [["#f0708d", "#ffd1dc", "草莓"], ["#5fa8d8", "#d8eefc", "汽水"], ["#6fb36a", "#d6f0cf", "抹茶"], ["#c98a3a", "#f6e2c4", "奶茶"], ["#9a72d0", "#ece0ff", "薰衣草"]];
function jarSvg(j, pct, sz){
  const [L, Lb] = JARS[j % JARS.length], W = 22, H = 22, cx = 11, cy = 13, rx = 9.6, ry = 8.4;
  const inS = (x, y) => (((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1) || (y >= 2 && y <= 7 && ((x >= 3 && x <= 6 && y - 2 >= Math.abs(x - 4.5) * 1.6) || (x >= 15 && x <= 18 && y - 2 >= Math.abs(x - 16.5) * 1.6)));
  const fillY = cy + ry - (2 * ry) * Math.max(0, Math.min(1, pct)), R = (x, y) => ((x * 7 + y * 13) % 5);
  let s = "";
  const put = (x, y, c) => { s += `<rect x="${x}" y="${y}" width="1" height="1" fill="${c}"/>`; };
  for(let y = 0; y < H; y++) for(let x = 0; x < W; x++){
    const i = inS(x, y);
    if(!i){ if(inS(x + 1, y) || inS(x - 1, y) || inS(x, y + 1) || inS(x, y - 1)) put(x, y, "#5a3b2e"); continue; }
    const edge = !inS(x + 1, y) || !inS(x - 1, y) || !inS(x, y + 1) || !inS(x, y - 1);
    if(edge){ put(x, y, L); continue; }
    if(y + .5 >= fillY){ const r = R(x, y); put(x, y, Math.abs(y + .5 - fillY) < 1 ? "#ffe7a3" : r === 0 ? "#fff3c4" : r === 1 ? "#e9a93a" : "#f6c45f"); }
    else put(x, y, (x + y) % 9 === 0 ? "#ffffff" : Lb);
  }
  // 臉、投幣孔、亮光
  [[7, 11], [14, 11]].forEach(([x, y]) => { put(x, y, "#2b1d18"); put(x, y + 1, "#2b1d18"); });
  put(10, 14, "#2b1d18"); put(11, 14, "#2b1d18"); put(5, 13, "#ff9fb2"); put(16, 13, "#ff9fb2");
  for(let x = 8; x <= 13; x++) put(x, 5, "#5a3b2e");
  put(4, 9, "#ffffff"); put(4, 10, "#ffffff"); put(5, 8, "#ffffff");
  return `<svg viewBox="-.5 -.5 ${W + 1} ${H + 1}" shape-rendering="crispEdges" class="mnJar" style="${sz ? `width:${sz}px;height:${sz}px` : ""}">${s}</svg>`;
}
// 每週一開始的日期當作「這週」的代號（存錢小比賽用）
const wkKey = (t) => { const d = new Date(t || Date.now()); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
// 存錢比賽：記一筆存／拿（a 可以是負的）。換週時先把上週結算（贏的人獎盃 +1）
function wkAdd(s, who8, a){ const k = wkKey(); s.wk = s.wk && s.wk.k ? s.wk : { k, s: {} };
  if(s.wk.k !== k){ const ent = Object.entries(s.wk.s || {}).filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]);
    if(ent.length && (ent.length < 2 || ent[0][1] > ent[1][1])){ s.cup = s.cup || {}; s.cup[ent[0][0]] = (s.cup[ent[0][0]] || 0) + 1; s.wkL = { k: s.wk.k, s: s.wk.s, win: ent[0][0] }; } else if(ent.length) s.wkL = { k: s.wk.k, s: s.wk.s, win: null };
    s.wk = { k, s: {} }; }
  s.wk.s[who8] = (s.wk.s[who8] || 0) + a; }
// 存錢格子：總數 tg 分成 100 格（單位 u 的倍數，有大有小）
function gridCells(tg, u, seed){ let s = seed | 0; const R = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  const n = 100, base = tg / n, a = []; for(let i = 0; i < n; i++) a.push(Math.max(u, Math.round(base * (.2 + R() * 1.6) / u) * u));
  let diff = tg - a.reduce((x, y) => x + y, 0), k = 0; while(diff !== 0 && k < 5000){ const i = Math.floor(R() * n), st = diff > 0 ? u : -u; if(a[i] + st >= u){ a[i] += st; diff -= st; } k++; }
  return a.sort((x, y) => x - y); }

window.Money = {
  // el：要畫在哪；ctx：遊戲 ctx；which："ledger" | "savings"
  mount(el, ctx, which){
    try{ localStorage.setItem("mw_mnSeen", "1"); }catch(e){}
    const { esc, SFX } = ctx;
    const me8 = u8(ctx.me.uid), solo0 = ctx.mode && ctx.mode() === "solo";
    const people = () => { const L = (ctx.allMembers ? ctx.allMembers() : null) || [{ uid: ctx.me.uid, name: ctx.me.name, cat: ctx.me.cat }].concat(ctx.partner() ? [{ uid: ctx.partner().user_id, name: ctx.partner().name, cat: ctx.partner().cat }] : []);
      return L.map(m => ({ id: u8(m.uid), name: m.uid === ctx.me.uid ? "我" : m.name, full: m.name, cat: m.cat || "white" })); };
    const solo = () => solo0 || people().length < 2;   // 單人或還沒人加入：不用分帳
    const who = id => people().find(p => p.id === id) || { id, name: "以前的成員", full: "以前的成員", cat: "white" };
    const sp = (cat, f) => ctx.sprite(cat || "orange", f || "normal");
    let M = null, cur = ymOf(new Date()), mon = {}, kindSel = 0, alive = true;
    const unsub = [];
    const sid = v => String(v == null ? "" : v).replace(/[^\w-]/g, "").slice(0, 40);
    const num = v => { v = +v; return isFinite(v) ? v : 0; };
    const norm = s => { s = s && typeof s === "object" ? s : {}; s.v = 1; s.ms = Array.isArray(s.ms) ? s.ms : []; s.bud = +s.bud || 0; s.stl = Array.isArray(s.stl) ? s.stl : []; s.g = Array.isArray(s.g) ? s.g : []; s.c = Array.isArray(s.c) ? s.c : []; s.w = Array.isArray(s.w) ? s.w : []; s.sb = s.sb && typeof s.sb === "object" ? s.sb : {}; s.cup = s.cup && typeof s.cup === "object" ? s.cup : {};
      s.ms = s.ms.filter(x => /^\d{4}-\d{2}$/.test(x)); s.bud = num(s.bud);
      s.stl = s.stl.filter(Array.isArray).map(x => [sid(x[0]), num(x[1]), sid(x[2]), sid(x[3]), Math.abs(num(x[4]))]);
      const okMap = o => { const r = {}; Object.keys(o || {}).forEach(k => { const kk = sid(k); if(kk) r[kk] = num(o[k]); }); return r; };
      s.sb = okMap(s.sb); s.cup = okMap(s.cup);
      [s.g, s.c, s.w].forEach(L => L.forEach(x => { if(x && typeof x === "object"){ x.i = sid(x.i); if("g" in x) x.g = sid(x.g); if("by" in x) x.by = sid(x.by); } }));
      s.g = s.g.filter(x => x && x.i); s.c = s.c.filter(x => x && x.i); s.w = s.w.filter(x => x && x.i);
      return s; };
    // 結清紀錄太多要丟掉舊的時，先把它們的金額併進 sb（誰多給了多少），錢才不會算錯
    const trimStl = (s, keep) => { while(s.stl.length > keep){ const x = s.stl.shift(); if(!x) continue; const [, , f, t, a] = x; s.sb[f] = Math.round(((+s.sb[f] || 0) + a) * 100) / 100; s.sb[t] = Math.round(((+s.sb[t] || 0) - a) * 100) / 100; } };
    const fit = s => { let n = 0; while(JSON.stringify(s).length > 17500 && n++ < 400){ const g = s.g.filter(x => x.h && x.h.length > 5).sort((a, b) => b.h.length - a.h.length)[0]; if(g) g.h.shift(); else if(s.stl.length > 5) trimStl(s, s.stl.length - 1); else break; } return s; };
    const upM = fn => ctx.update("money", st => fit(fn(norm(st)) || norm(st))).then(ns => { if(ns) M = norm(ns); return ns; });
    // 一個月的帳可以分好幾本（每本一份存檔 ≤20KB）：第 1 本 "money:YYYY-MM"（多一個 n＝本數），第 2 本起 "money:YYYY-MM-2"…
    const pk = (ym, i) => i ? `money:${ym}-${i + 1}` : "money:" + ym;
    const pg = {};
    // 讀進來先整理：id／人只留英數字、金額一定是數字（防止存檔被塞 HTML）
    const okRow = r => Array.isArray(r) ? [sid(r[0]), r[1] ? 1 : 0, Math.abs(num(r[2])), Math.max(0, Math.floor(num(r[3]))), String(r[4] == null ? "" : r[4]).slice(0, 40), Math.min(31, Math.max(1, Math.floor(num(r[5])) || 1)), sid(r[6]), sid(r[7]) || "a"] : null;
    const okSt = st => { if(!(st && Array.isArray(st.e))) return { e: [] }; st.e = st.e.map(okRow).filter(r => r && r[0]); return st; };
    const bytes = st => { try { return new TextEncoder().encode(JSON.stringify(st)).length; } catch(_){ return JSON.stringify(st).length * 3; } };
    const tooBig = st => st.e.length > PER_P || bytes(st) * 1.15 > 19000;   // 資料庫存的 jsonb 文字會多空白，留餘裕
    const merge = ym => { mon[ym] = { e: (pg[ym] || []).filter(Boolean).flatMap(x => x.e) }; return mon[ym]; };
    const pageOf = (ym, id) => (pg[ym] || []).findIndex(x => x && x.e.some(r => r[0] === id));
    const upPage = (ym, i, fn) => ctx.update(pk(ym, i), st => { st = okSt(st); const r = fn(st); return r === false ? undefined : st; }).then(ns => { if(ns){ (pg[ym] = pg[ym] || [])[i] = okSt(ns); merge(ym); } return ns; }).catch(() => null);
    async function loadMon(ym){ if(mon[ym]) return mon[ym];
      const r = await ctx.getState(pk(ym, 0)).catch(() => null), p0 = okSt(r && r.state), n = Math.min(MAX_P, Math.max(1, +p0.n || 1));
      const rest = await Promise.all(Array.from({ length: n - 1 }, (_, i) => ctx.getState(pk(ym, i + 1)).then(x => okSt(x && x.state)).catch(() => ({ e: [] }))));
      pg[ym] = [p0, ...rest]; return merge(ym); }
    function watchMon(ym){ if(watchMon.k === ym) return; watchMon.k = ym; (watchMon.u || []).forEach(f => f());
      watchMon.u = Array.from({ length: MAX_P }, (_, i) => ctx.onState(pk(ym, i), st => { (pg[ym] = pg[ym] || [])[i] = okSt(st); merge(ym); if(alive && !document.querySelector(".mnSheet")) paint(); })); }
    // 刪掉／改一筆：找到它在哪一本
    async function editRow(ym, id, fn){ await loadMon(ym); const i = pageOf(ym, id); if(i < 0) return null;
      let big = false; const r = await upPage(ym, i, st => { const j = st.e.findIndex(x => x[0] === id); if(j < 0) return false; fn(st, j); if(tooBig(st)){ big = true; return false; } });
      return r || (big ? "big" : null); }
    // 新的一筆：放進最後一本，滿了自動開下一本
    async function addRow(ym, row){ await loadMon(ym); let i = Math.max(0, (pg[ym] || [{}]).length - 1);
      for(let t = 0; t < MAX_P + 2; t++){
        let full = false; const r = await upPage(ym, i, st => { if(st.e.some(x => x[0] === row[0])) return; st.e.push(row); if(tooBig(st)){ full = true; return false; } });
        if(r) return r; if(!full) return null;
        if(++i >= MAX_P) return "full";
        const ok = await upPage(ym, 0, st => { if((+st.n || 1) >= i + 1) return false; st.n = i + 1; });
        if(!ok && !((pg[ym] && +pg[ym][0].n || 1) >= i + 1)){ const r0 = await ctx.getState(pk(ym, 0)).catch(() => null); if(!(r0 && r0.state && (+r0.state.n || 1) >= i + 1)) return null; }
      }
      return null; }
    unsub.push(() => (watchMon.u || []).forEach(f => f()));

    // ---------- 數字鍵盤 ----------
    function numpad(box, val, on){ let v = String(val || "");
      const show = () => { const d = box.querySelector(".mnAmt b"); if(d) d.textContent = v ? fmtN(+v) : "0"; on(+v || 0); };
      box.querySelector(".mnPad").innerHTML = ["7", "8", "9", "4", "5", "6", "1", "2", "3", "00", "0", "⌫"].map(k => `<button data-k="${k}">${k}</button>`).join("");
      box.querySelectorAll(".mnPad [data-k]").forEach(b => b.addEventListener("click", () => { const k = b.dataset.k; SFX.tap();
        if(k === "⌫") v = v.slice(0, -1); else if(v.length < 8){ v = (v + k).replace(/^0+/, ""); if(v.length > 8) v = v.slice(0, 8); }
        show(); })); show(); }

    // =============== 記帳 ===============
    function balances(){ const ps = people(), net = {}; ps.forEach(p => net[p.id] = 0);
      const all = ps.map(p => p.id);
      (M ? M.ms : []).forEach(ym => { const m = mon[ym]; if(!m) return; m.e.forEach(e => { if(e[1] !== 0) return; const a = e[2], pay = e[6], s = e[7];
        const part = s === "a" ? all : s === "s" ? [pay] : [s]; if(!part.length) return; net[pay] = (net[pay] || 0) + a; part.forEach(p => net[p] = (net[p] || 0) - a / part.length); }); });
      (M ? M.stl : []).forEach(([, , f, t, a]) => { net[f] = (net[f] || 0) + a; net[t] = (net[t] || 0) - a; });
      Object.entries(M ? M.sb : {}).forEach(([k, v]) => { net[k] = (net[k] || 0) + (+v || 0); });
      // 化簡成「誰給誰多少」
      const pos = [], neg = []; Object.entries(net).forEach(([k, v]) => { const r = Math.round(v); if(r > 0) pos.push([k, r]); else if(r < 0) neg.push([k, -r]); });
      pos.sort((a, b) => b[1] - a[1]); neg.sort((a, b) => b[1] - a[1]); const out = [];
      while(pos.length && neg.length){ const p = pos[0], n = neg[0], x = Math.min(p[1], n[1]); if(x > 0) out.push({ f: n[0], t: p[0], a: x }); p[1] -= x; n[1] -= x; if(!p[1]) pos.shift(); if(!n[1]) neg.shift(); }
      return out; }
    async function ledger(){
      const m = await loadMon(cur); watchMon(cur); loadMon(ymAdd(cur, -1)).catch(() => {});
      if(!solo() && M) await Promise.all(M.ms.map(loadMon));
      paint(); }
    // 花錢日曆：顏色越深花越多，過去整天沒花錢的蓋貓掌（無消費日）
    function calHtml(E, yy, mm, isNow){ const dim = new Date(yy, mm, 0).getDate(), first = new Date(yy, mm - 1, 1).getDay(), today = new Date().getDate();
      const by = {}; E.forEach(e => { if(e[1] === 0) by[e[5]] = (by[e[5]] || 0) + e[2]; });
      const vals = Object.values(by).sort((a, b) => a - b), q = p => vals.length ? vals[Math.min(vals.length - 1, Math.floor(vals.length * p))] : 0, th = [q(.25), q(.5), q(.8)];
      const lastDay = isNow ? today : (cur < ymOf(new Date()) ? dim : 0);
      let nos = 0, cells = "";
      for(let i = 0; i < first; i++) cells += `<span class="mnCd x"></span>`;
      for(let d = 1; d <= dim; d++){ const v = by[d] || 0, lv = !v ? 0 : v <= th[0] ? 1 : v <= th[1] ? 2 : v <= th[2] ? 3 : 4, past = d < lastDay || (!isNow && d <= lastDay);
        const no = !v && past; if(no) nos++;
        cells += `<button class="mnCd l${lv} ${isNow && d === today ? "today" : ""} ${no ? "no" : ""}" data-cd="${d}">${no ? `<span class="mnPaw">${ic("paw2")}</span>` : ""}<i>${d}</i></button>`; }
      return `<div class="mnCal"><div class="mnCalH"><b>花錢日曆</b><span>${ic("paw2")}無消費日 <b>${nos}</b> 天</span></div>
        <div class="mnCalW">${"日一二三四五六".split("").map(x => `<i>${x}</i>`).join("")}</div><div class="mnCalG">${cells}</div></div>`; }
    // 月底小報告
    function reportSheet(){ const E = (mon[cur] || { e: [] }).e, prev = mon[ymAdd(cur, -1)], [yy, mm] = cur.split("-").map(Number);
      const outs = E.filter(e => e[1] === 0), outT = outs.reduce((s, e) => s + e[2], 0), inT = E.filter(e => e[1] === 1).reduce((s, e) => s + e[2], 0);
      const by = {}; outs.forEach(e => by[e[3]] = (by[e[3]] || 0) + e[2]); const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
      const big = outs.slice().sort((a, b) => b[2] - a[2])[0];
      const pT = prev ? prev.e.filter(e => e[1] === 0).reduce((s, e) => s + e[2], 0) : null;
      const isNow = cur === ymOf(new Date()), lastDay = isNow ? new Date().getDate() : new Date(yy, mm, 0).getDate(), spentDays = new Set(outs.map(e => e[5])).size, nos = Math.max(0, lastDay - [...new Set(outs.map(e => e[5]))].filter(d => d <= lastDay).length);
      const bud = M ? M.bud : 0, diff = pT ? Math.round((outT - pT) / pT * 100) : null;
      const mood = !outs.length ? "sleep" : bud && outT > bud ? "cry" : diff != null && diff < -10 ? "love" : "happy";
      const line = !outs.length ? "這個月還沒花錢，好省！" : bud && outT > bud ? `超過預算 ${money$(outT - bud)}…下個月一起加油` : diff != null && diff < -10 ? `比上個月少花了 ${-diff}%，好棒！` : diff != null && diff > 15 ? `比上個月多花了 ${diff}%，要注意一下喔` : top ? `錢最常花在「${catOf(0, +top[0])[1]}」` : "";
      const o = sheet(`<div class="mnShTop"><button class="mnClose" id="rpX">✕</button><b>${mm} 月小報告</b><span></span></div>
        <div class="mnRep"><div class="mnRepT"><span>${sp(ctx.me.cat, mood)}</span><div><b>${yy} 年 ${mm} 月</b><i>${esc(line)}</i></div></div>
          <div class="mnRepG"><div><span>總共花了</span><b class="o">${money$(outT)}</b></div><div><span>收入</span><b class="i">${money$(inT)}</b></div>
            <div><span>花最多的</span><b>${top ? `${ic(catOf(0, +top[0])[0])}${catOf(0, +top[0])[1]}` : "—"}</b><em>${top ? money$(top[1]) : ""}</em></div>
            <div><span>最大一筆</span><b>${big ? esc(big[4] || catOf(0, big[3])[1]) : "—"}</b><em>${big ? money$(big[2]) : ""}</em></div>
            <div><span>跟上個月比</span><b class="${diff == null ? "" : diff > 0 ? "o" : "i"}">${diff == null ? "—" : (diff > 0 ? "+" : "") + diff + "%"}</b></div>
            <div><span>無消費日</span><b>${nos} 天</b></div></div>
          ${bud ? `<div class="mnRepBud">預算 ${money$(bud)}：${outT <= bud ? `還剩 ${money$(bud - outT)}` : `超過 ${money$(outT - bud)}`}</div>` : ""}</div>
        ${solo() ? "" : `<button class="btn mnSave" id="rpSend">傳到聊天室</button>`}`, "rep");
      o.querySelector("#rpX").addEventListener("click", () => { o.remove(); paint(); });
      const send = o.querySelector("#rpSend"); if(send) send.addEventListener("click", async () => { send.disabled = true;
        const txt = `📒 ${mm} 月記帳小報告\n總共花了 ${money$(outT)}${top ? `，花最多的是「${catOf(0, +top[0])[1]}」${money$(top[1])}` : ""}\n${big ? `最大一筆：${big[4] || catOf(0, big[3])[1]} ${money$(big[2])}\n` : ""}${diff != null ? `跟上個月比 ${diff > 0 ? "+" : ""}${diff}%\n` : ""}無消費日 ${nos} 天${line ? "\n" + line : ""}`;
        const ok = ctx.say ? await ctx.say(txt) : false; ctx.toast(ok ? "傳出去了！" : "傳不出去，等一下再試"); if(ok){ o.remove(); paint(); } else send.disabled = false; });
      if(!prev) loadMon(ymAdd(cur, -1)).then(() => { if(o.isConnected){ o.remove(); reportSheet(); } }); }
    // 可愛催還錢（同一個人 10 分鐘一次）
    async function nag(f, a){ const k = "mw_mnNag_" + f; try{ if(Date.now() - (+localStorage.getItem(k) || 0) < 6e5){ ctx.toast("剛剛才催過，等一下再催吧"); return; } }catch(e){}
      const lines = [`（討債貓出現）${who(f).full} 還欠 ${ctx.me.name} ${money$(a)} 喔～ 記得還錢錢`, `叮咚～討債貓來敲門 ${who(f).full}，${money$(a)} 什麼時候還呀？`, `${who(f).full}，討債貓盯著你看 ${money$(a)} 還沒還喔`];
      const ok = ctx.say ? await ctx.say(lines[Math.floor(Math.random() * lines.length)]) : false;
      if(ok){ try{ localStorage.setItem(k, Date.now()); }catch(e){} ctx.toast(`${sp(ctx.me.cat, "angry")} 在聊天室催了！`); } else ctx.toast("傳不出去，等一下再試"); }
    // 記帳小助手貓：記完一筆說一句話
    function helperSay(row){ const E = (mon[cur] || { e: [] }).e, outs = E.filter(e => e[1] === 0), outT = outs.reduce((s, e) => s + e[2], 0), bud = M ? M.bud : 0, [, k, a, c] = row;
      const avg = outs.length > 3 ? outs.reduce((s, e) => s + e[2], 0) / outs.length : 0, sameCat = outs.filter(e => e[3] === c && e[5] === row[5]).length;
      const R = L => L[Math.floor(Math.random() * L.length)]; let t, f = "happy";
      if(k === 1){ t = R(["有收入！存一點到撲滿吧～", "錢錢進來了，好開心", "記得先存再花喔"]); f = "love"; }
      else if(bud && outT > bud){ t = R(["超過預算了…喵嗚", "這個月要省一點點了", "預算爆掉了，撲滿在哭"]); f = "cry"; }
      else if(bud && outT > bud * .85){ t = R(["預算快用完了，小心喔", "剩沒多少了，喵！"]); f = "surprised"; }
      else if(avg && a > avg * 3){ t = R(["這筆好大！", "哇，大手筆", "是買了什麼好東西嗎"]); f = "surprised"; }
      else if(c === 0 && sameCat >= 3){ t = R(["今天吃好多餐", "吃飽飽才有力氣"]); }
      else if(c === 1 && sameCat >= 2){ t = R(["今天第二杯了！", "飲料錢存起來可以買好多東西…"]); f = "angry"; }
      else if(c === 10){ t = R(["是給貓咪的嗎！謝謝", "貓咪會很開心的"]); f = "love"; }
      else if(c === 9){ t = R(["約會開心嗎～", "甜甜的一筆"]); f = "love"; }
      else if(a <= 50){ t = R(["小錢錢也記下來，好棒", "連小錢都記，好認真"]); }
      else t = R(["記好了！", "好，記下來了", "收到～", "今天也有記帳，讚"]);
      const b = document.createElement("div"); b.className = "mnHelp"; b.innerHTML = `<span>${sp(ctx.me.cat, f)}</span><b>${esc(t)}</b>`; (el.querySelector(".mnBox") || el).appendChild(b); setTimeout(() => b.classList.add("out"), 2800); setTimeout(() => b.remove(), 3300); }
    function paintLedger(){
      const m = mon[cur] || { e: [] }, E = m.e, outT = E.filter(e => e[1] === 0).reduce((s, e) => s + e[2], 0), inT = E.filter(e => e[1] === 1).reduce((s, e) => s + e[2], 0);
      const bud = M ? M.bud : 0, left = bud - outT, isNow = cur === ymOf(new Date());
      const dLeft = isNow ? (new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate() - new Date().getDate() + 1) : 0;
      const pct = bud ? Math.min(1, outT / bud) : 0, budMood = !bud ? "normal" : left < 0 ? "cry" : pct > .85 ? "surprised" : "happy";
      // 分類統計
      const by = {}; E.filter(e => e[1] === kindSel).forEach(e => by[e[3]] = (by[e[3]] || 0) + e[2]);
      const tot = kindSel ? inT : outT, rows = Object.entries(by).sort((a, b) => b[1] - a[1]);
      const cols = kindSel ? INC_COL : CAT_COL;
      // 分帳
      const bal = solo() ? [] : balances();
      // 依日期分組
      const days = {}; E.forEach(e => (days[e[5]] = days[e[5]] || []).push(e));
      const dayKeys = Object.keys(days).map(Number).sort((a, b) => b - a);
      const [yy, mm] = cur.split("-").map(Number), wk = "日一二三四五六";
      return `
        <div class="mnMon"><button class="mnArr" data-mo="-1">◀</button><b>${ymTxt(cur)}</b><button class="mnArr" data-mo="1" ${isNow ? "disabled" : ""}>▶</button></div>
        <div class="mnSum">
          <div class="mnSumT"><div><span>支出</span><b class="o">${money$(outT)}</b></div><div><span>收入</span><b class="i">${money$(inT)}</b></div><div><span>結餘</span><b>${money$(inT - outT)}</b></div></div>
          <button class="mnBud" id="mnBud"><span class="mnBudCat">${sp(ctx.me.cat, budMood)}</span><span class="mnBudR">${bud ? `<span class="mnBudTx">預算 ${money$(bud)}・${left >= 0 ? `還可以花 <b>${money$(left)}</b>${isNow && dLeft ? `（一天約 ${money$(left / dLeft)}）` : ""}` : `<b class="o">超過 ${money$(-left)}</b>`}</span>
            <span class="mnBar"><i style="width:${pct * 100}%" class="${left < 0 ? "over" : pct > .85 ? "warn" : ""}"></i></span>` : `<span class="mnBudTx">還沒設每月預算，點這裡設定</span>`}</span></button>
        </div>
        ${solo() ? "" : `<div class="mnSplit"><div class="mnSplitH">${ic("coin")}<b>分帳</b><span>（全部月份一起算）</span></div>
          ${bal.length ? bal.map(b => `<div class="mnOwe"><span class="mnWho">${sp(who(b.f).cat, "sad")}<i>${esc(who(b.f).name)}</i></span><span class="mnArrow">要給 <b>${money$(b.a)}</b> ▶</span><span class="mnWho">${sp(who(b.t).cat, "happy")}<i>${esc(who(b.t).name)}</i></span><span class="mnOweB">${b.t === me8 ? `<button class="btn sub mnNag" data-nag="${b.f}" data-a="${b.a}">催一下</button>` : ""}<button class="btn sub mnSettle" data-f="${b.f}" data-t="${b.t}" data-a="${b.a}">結清</button></span></div>`).join("")
            : `<div class="mnEven">${sp(ctx.me.cat, "love")}<span>大家都不欠，剛剛好！</span></div>`}
          ${lastStl()}</div>`}
        ${calHtml(E, yy, mm, isNow)}
        <button class="mnRepBtn" id="mnRep">${ic("memo")}<span><b>${mm} 月小報告</b><i>${isNow ? "看看這個月到現在花在哪裡" : "這個月的總結"}</i></span><s>▶</s></button>
        <div class="mnStat"><div class="mnKind">${["支出", "收入"].map((t, i) => `<button data-kd="${i}" class="${kindSel === i ? "on" : ""}">${t}分類</button>`).join("")}</div>
          ${rows.length ? `<div class="mnStack">${rows.map(([c, a]) => `<i style="flex:${a};background:${cols[c] || "#ccc"}"></i>`).join("")}</div>
            ${rows.map(([c, a]) => { const [k, n] = catOf(kindSel, c); return `<div class="mnRow"><span class="mnIc" style="--cc:${cols[c]}">${ic(k)}</span><b>${n}</b><span class="mnBarS"><i style="width:${a / tot * 100}%;background:${cols[c]}"></i></span><span class="mnAmtS">${money$(a)}</span><span class="mnPct">${Math.round(a / tot * 100)}%</span></div>`; }).join("")}`
            : `<div class="mnNone">這個月還沒有${kindSel ? "收入" : "支出"}</div>`}</div>
        <div class="mnList">${dayKeys.length ? dayKeys.map(d => { const L = days[d], dow = new Date(yy, mm - 1, d).getDay(), dt = L.filter(e => e[1] === 0).reduce((s, e) => s + e[2], 0);
            return `<div class="mnDay"><span>${mm}/${d}（${wk[dow]}）</span><i>${dt ? `花了 ${money$(dt)}` : ""}</i></div>` + L.slice().reverse().map(e => { const [k, n] = catOf(e[1], e[3]), col = (e[1] ? INC_COL : CAT_COL)[e[3]];
              const tag = solo() || e[1] ? "" : e[7] === "a" ? "大家平分" : e[7] === "s" ? "自己的" : `幫${esc(who(e[7]).name)}付`;
              return `<button class="mnE" data-e="${e[0]}"><span class="mnIc" style="--cc:${col}">${ic(k)}</span><span class="mnET"><b>${esc(e[4] || n)}</b>${solo() ? "" : `<i>${sp(who(e[6]).cat)}${esc(who(e[6]).name)}${e[1] ? "收到" : "付"}${tag ? "・" + tag : ""}</i>`}</span><span class="mnEA ${e[1] ? "i" : "o"}">${e[1] ? "+" : "-"}${money$(e[2])}</span></button>`; }).join(""); }).join("")
          : `<div class="mnEmpty">${sp(ctx.me.cat, "sleep")}<p>這個月還沒記帳～<br>按下面「＋ 記一筆」開始吧</p></div>`}</div>
        <button class="btn mnAdd" id="mnAdd">＋ 記一筆</button>`;
    }
    function bindLedger(){
      el.querySelectorAll("[data-mo]").forEach(b => b.addEventListener("click", () => { SFX.tap(); cur = ymAdd(cur, +b.dataset.mo); ledger(); }));
      el.querySelectorAll("[data-kd]").forEach(b => b.addEventListener("click", () => { SFX.tap(); kindSel = +b.dataset.kd; paint(); }));
      el.querySelector("#mnAdd").addEventListener("click", () => { SFX.tap(); entrySheet(null); });
      el.querySelector("#mnBud").addEventListener("click", () => { SFX.tap(); budgetSheet(); });
      el.querySelectorAll("[data-e]").forEach(b => b.addEventListener("click", () => { const e = (mon[cur].e || []).find(x => x[0] === b.dataset.e); if(e){ SFX.tap(); entrySheet(e.slice()); } }));
      undoBind();
      el.querySelectorAll(".mnSettle").forEach(b => b.addEventListener("click", () => { SFX.tap(); settleSheet(b.dataset.f, b.dataset.t, +b.dataset.a); }));
      el.querySelectorAll(".mnNag").forEach(b => b.addEventListener("click", () => { SFX.tap(); nag(b.dataset.nag, +b.dataset.a); }));
      el.querySelector("#mnRep").addEventListener("click", () => { SFX.tap(); reportSheet(); });
      el.querySelectorAll("[data-cd]").forEach(b => b.addEventListener("click", () => { const d = +b.dataset.cd, L = (mon[cur].e || []).filter(e => e[5] === d && e[1] === 0), t = L.reduce((s, e) => s + e[2], 0);
        const [, mm] = cur.split("-").map(Number); ctx.toast(t ? `${mm}/${d} 花了 ${money$(t)}（${L.length} 筆）` : b.classList.contains("no") ? `${mm}/${d} 無消費日！` : `${mm}/${d} 還沒有花錢`); }));
    }
    function sheet(html, cls){ const o = document.createElement("div"); o.className = "mnSheet"; o.innerHTML = `<div class="mnSh ${cls || ""}">${html}</div>`; document.body.appendChild(o);
      o.querySelector(".mnSh").animate([{ transform: "translateY(40px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 180, easing: "ease-out" });
      o.addEventListener("click", e => { if(e.target === o){ o.remove(); paint(); } }); return o; }
    // 記一筆／修改
    function entrySheet(e){
      const isNew = !e, today = new Date();
      const ps = people();
      let k = e ? e[1] : 0, a = e ? e[2] : 0, c = e ? e[3] : 0, n = e ? e[4] : "", d = e ? e[5] : (cur === ymOf(today) ? today.getDate() : 1), pay = e ? e[6] : me8, spl = e ? e[7] : (solo() ? "s" : "a");
      const [yy, mm] = cur.split("-").map(Number), dim = new Date(yy, mm, 0).getDate();
      const o = sheet(`<div class="mnShTop"><button class="mnClose" id="enX">✕</button><b>${isNew ? "記一筆" : "修改"}</b>${isNew ? "<span></span>" : `<button class="mnDel" id="enDel">刪除</button>`}</div>
        <div class="mnKind big">${["支出", "收入"].map((t, i) => `<button data-kk="${i}" class="${k === i ? "on" : ""}">${t}</button>`).join("")}</div>
        <div class="mnAmt ${k ? "i" : "o"}"><span>$</span><b>0</b></div>
        <div class="mnCats" id="enCats"></div>
        <input id="enN" class="mnNote" maxlength="20" placeholder="備註（例如：午餐便當）" value="${esc(n)}" autocomplete="off">
        <div class="mnDate"><span>日期</span><button data-dd="${today.getDate()}" ${cur !== ymOf(today) ? "hidden" : ""}>今天</button><button data-dd="${today.getDate() - 1}" ${cur !== ymOf(today) || today.getDate() < 2 ? "hidden" : ""}>昨天</button>
          <select id="enD">${Array.from({ length: dim }, (_, i) => `<option value="${i + 1}" ${d === i + 1 ? "selected" : ""}>${mm}/${i + 1}</option>`).join("")}</select></div>
        <div id="enWho"></div>
        <div class="mnPad"></div>
        <button class="btn mnSave" id="enOk">${isNew ? "記下來" : "存好了"}</button>`, "entry");
      const paintCats = () => { o.querySelector("#enCats").innerHTML = (k ? INC : OUT).map(([key, nm], i) => `<button data-c="${i}" class="${c === i ? "on" : ""}" style="--cc:${(k ? INC_COL : CAT_COL)[i]}">${ic(key)}<i>${nm}</i></button>`).join("");
        o.querySelectorAll("[data-c]").forEach(b => b.addEventListener("click", () => { SFX.tap(); c = +b.dataset.c; paintCats(); })); };
      const paintWho = () => { const w = o.querySelector("#enWho"); if(solo()){ w.innerHTML = ""; return; }
        w.innerHTML = `<div class="mnWhoRow"><span>${k ? "誰收到" : "誰付的"}</span><div>${ps.map(p => `<button data-p="${p.id}" class="${pay === p.id ? "on" : ""}">${sp(p.cat)}${esc(p.name)}</button>`).join("")}</div></div>
          ${k ? "" : `<div class="mnWhoRow"><span>算誰的</span><div><button data-s="a" class="${spl === "a" ? "on" : ""}">大家平分</button><button data-s="s" class="${spl === "s" ? "on" : ""}">付的人自己的</button>${ps.filter(p => p.id !== pay).map(p => `<button data-s="${p.id}" class="${spl === p.id ? "on" : ""}">幫${esc(p.name)}付</button>`).join("")}</div></div>`}`;
        w.querySelectorAll("[data-p]").forEach(b => b.addEventListener("click", () => { SFX.tap(); pay = b.dataset.p; if(spl === pay) spl = "s"; paintWho(); }));
        w.querySelectorAll("[data-s]").forEach(b => b.addEventListener("click", () => { SFX.tap(); spl = b.dataset.s; paintWho(); })); };
      o.querySelectorAll("[data-kk]").forEach(b => b.addEventListener("click", () => { SFX.tap(); k = +b.dataset.kk; c = 0; o.querySelectorAll("[data-kk]").forEach(x => x.classList.toggle("on", +x.dataset.kk === k)); o.querySelector(".mnAmt").className = "mnAmt " + (k ? "i" : "o"); paintCats(); paintWho(); }));
      o.querySelectorAll("[data-dd]").forEach(b => b.addEventListener("click", () => { SFX.tap(); o.querySelector("#enD").value = b.dataset.dd; }));
      numpad(o, a || "", v => a = v); paintCats(); paintWho();
      const close = () => { o.remove(); paint(); };
      o.querySelector("#enX").addEventListener("click", close);
      const del = o.querySelector("#enDel"); if(del) del.addEventListener("click", async () => {
        if(!del.dataset.arm){ del.dataset.arm = 1; del.textContent = "再按一次刪除"; setTimeout(() => { if(del.isConnected){ delete del.dataset.arm; del.textContent = "刪除"; } }, 2500); return; }
        const ok = await editRow(cur, e[0], (st, j) => st.e.splice(j, 1)); if(!ok || ok === "big"){ ctx.toast("存檔失敗，再試一次"); return; } SFX.tap(); ctx.toast("刪掉了"); close(); });
      o.querySelector("#enOk").addEventListener("click", async () => {
        if(!(a > 0)){ ctx.toast("先輸入金額喔"); return; }
        n = o.querySelector("#enN").value.trim().slice(0, 20); d = +o.querySelector("#enD").value || 1;
        if(k) spl = "s"; if(solo()){ pay = me8; spl = "s"; }
        const row = [e ? e[0] : rid(), k, Math.round(a), c, n, d, pay, spl];
        const btn = o.querySelector("#enOk"); btn.disabled = true;
        const ok = isNew ? await addRow(cur, row) : await editRow(cur, row[0], (st, j) => { st.e[j] = row; });
        if(!ok || ok === "full" || ok === "big"){ btn.disabled = false; ctx.toast(ok === "full" ? "這個月記太多筆了，記不下了" : ok === "big" ? "備註太長存不下，改短一點試試" : "存檔失敗，再試一次"); return; }
        if(M && !M.ms.includes(cur)) await upM(s => { if(!s.ms.includes(cur)) s.ms.push(cur); s.ms.sort(); return s; });
        SFX.place ? SFX.place() : SFX.select(); close(); if(isNew){ helperSay(row); if(ctx.quest) ctx.quest("ledger"); }
        if(isNew && M && M.bud && !k){ const outT = mon[cur].e.filter(x => x[1] === 0).reduce((s, x) => s + x[2], 0); if(outT > M.bud && outT - row[2] <= M.bud) ctx.toast(`${sp(ctx.me.cat, "cry")} 這個月超過預算了！`, 3500); }
      });
    }
    function budgetSheet(){ let v = M ? M.bud : 0;
      const o = sheet(`<div class="mnShTop"><button class="mnClose" id="bgX">✕</button><b>每月預算</b><span></span></div>
        <div class="k" style="text-align:center">每個月最多想花多少？${solo() ? "" : "（大家一起的）"}設 0 就是不設預算</div>
        <div class="mnAmt o"><span>$</span><b>0</b></div><div class="mnPad"></div><button class="btn mnSave" id="bgOk">設定</button>`);
      numpad(o, v || "", x => v = x);
      o.querySelector("#bgX").addEventListener("click", () => { o.remove(); paint(); });
      o.querySelector("#bgOk").addEventListener("click", async () => { const ok = await upM(s => { s.bud = Math.round(v); return s; }); if(!ok){ ctx.toast("存檔失敗"); return; } SFX.select(); o.remove(); paint(); });
    }
    // 最近一次結清（7 天內），按錯可以復原
    function lastStl(){ const x = M && M.stl.length ? M.stl[M.stl.length - 1] : null; if(!x || Date.now() - x[1] > 7 * 864e5) return "";
      const d = new Date(x[1]); return `<div class="mnLastS"><span>上次結清 ${d.getMonth() + 1}/${d.getDate()}：${esc(who(x[2]).name)} ▶ ${esc(who(x[3]).name)} <b>${money$(x[4])}</b></span><button class="mnUndo" data-undo="${x[0]}">復原</button></div>`; }
    function undoBind(){ const b = el.querySelector("[data-undo]"); if(!b) return;
      b.addEventListener("click", async () => {
        if(!b.dataset.arm){ b.dataset.arm = 1; b.textContent = "確定復原？"; b.classList.add("arm"); setTimeout(() => { if(b.isConnected){ delete b.dataset.arm; b.textContent = "復原"; b.classList.remove("arm"); } }, 2500); return; }
        const id = b.dataset.undo, x = M.stl.find(r => r[0] === id);
        const ok = await upM(s => { s.stl = s.stl.filter(r => r[0] !== id); return s; }); if(!ok){ ctx.toast("存檔失敗"); return; }
        SFX.tap(); ctx.toast("已經復原這次結清"); paint();
        if(x && (x[2] === me8 || x[3] === me8)) ctx.notifyPartner(`${ctx.me.name} 在記帳裡復原了一次結清 ${money$(x[4])}`); }); }
    function settleSheet(f, t, a){
      const o = sheet(`<div class="mnShTop"><button class="mnClose" id="stX">✕</button><b>結清</b><span></span></div>
        <div class="mnSettleBig"><span>${sp(who(f).cat, "happy")}<i>${esc(who(f).name)}</i></span><b>▶ ${money$(a)} ▶</b><span>${sp(who(t).cat, "love")}<i>${esc(who(t).name)}</i></span></div>
        <div class="k" style="text-align:center">錢已經給了才按喔（這裡只是記下來，不會真的轉帳）</div>
        <button class="btn mnSave" id="stOk">已經給了，結清 ${money$(a)}</button>`);
      o.querySelector("#stX").addEventListener("click", () => { o.remove(); paint(); });
      o.querySelector("#stOk").addEventListener("click", async () => { const ok = await upM(s => { s.stl.push([rid(), Date.now(), f, t, a]); trimStl(s, 80); return s; });
        if(!ok){ ctx.toast("存檔失敗"); return; } SFX.select(); ctx.toast(`${sp(ctx.me.cat, "love")} 結清了！`); o.remove(); paint();
        if(f === me8 || t === me8) ctx.notifyPartner(`${ctx.me.name} 在記帳裡記下了結清 ${money$(a)}`); });
    }

    // =============== 存錢 ===============
    const gSum = g => Object.values(g.s || {}).reduce((a, b) => a + b, 0);
    function paintSavings(){
      const G = M ? M.g : [], C = M ? M.c : [];
      const totalSaved = G.reduce((s, g) => s + gSum(g), 0);
      return `
        <div class="mnSvTop">${jarSvg(0, G.length ? Math.min(1, totalSaved / Math.max(1, G.reduce((s, g) => s + g.t, 0))) : 0, 64)}<div><span>全部撲滿裡有</span><b>${money$(totalSaved)}</b><i>${G.length ? `${G.length} 個存錢目標` : "先開一個存錢目標吧"}</i></div></div>
        ${solo() ? "" : raceHtml()}
        <div class="mnH"><b>存錢目標</b><button class="btn sub mnSmall" id="svNew" ${G.length >= MAX_G ? "disabled" : ""}>＋ 新目標</button></div>
        <div class="mnGoals">${G.length ? G.map(g => { const s = gSum(g), p = Math.min(1, s / g.t);
            return `<button class="mnGoal ${g.dn ? "done" : ""}" data-g="${g.i}">${jarSvg(g.j, p, 72)}<b>${esc(g.n)}</b><span class="mnGA">${money$(s)} <i>/ ${money$(g.t)}</i></span><span class="mnBar"><i style="width:${p * 100}%"></i></span>${g.dn ? `<span class="mnDone">達成！</span>` : `<span class="mnPctB">${Math.floor(p * 100)}%</span>`}</button>`; }).join("")
          : `<div class="mnEmpty">${sp(ctx.me.cat, "happy")}<p>想存錢買什麼、去哪裡玩？<br>開一個目標，${solo() ? "每次存一點" : "大家一起存"}！</p></div>`}</div>
        <div class="mnH"><b>存錢挑戰</b><button class="btn sub mnSmall" id="chNew" ${C.length >= MAX_C ? "disabled" : ""}>＋ 新挑戰</button></div>
        <div class="mnChs">${C.length ? C.map(c => { const n = c.k === "52" ? 52 : 100, done = Object.keys(c.tk || {}).length, amt = Object.keys(c.tk || {}).reduce((s, i) => s + cellAmt(c, +i), 0), all = chTotal(c);
            return `<button class="mnCh" data-c="${c.i}"><span class="mnChIc">${ic(c.k === "52" ? "cal" : "grid")}</span><span class="mnChT"><b>${esc(c.n)}</b><i>${done}/${n} 格・已存 ${money$(amt)} / ${money$(all)}</i><span class="mnBar"><i style="width:${done / n * 100}%"></i></span></span></button>`; }).join("")
          : `<div class="mnNone">52 週存錢法、存錢格子…打勾打卡，慢慢存滿</div>`}</div>
        <div class="mnH"><b>願望清單</b><button class="btn sub mnSmall" id="wsNew" ${(M ? M.w.length : 0) >= 20 ? "disabled" : ""}>＋ 想要的東西</button></div>
        <div class="mnWish">${wishHtml()}</div>`;
    }
    // 這週存錢小比賽
    function raceHtml(){ const k = wkKey(), cur = M.wk && M.wk.k === k ? M.wk.s : {}, ps = people(), mx = Math.max(1, ...ps.map(p => cur[p.id] || 0));
      const lead = ps.slice().sort((a, b) => (cur[b.id] || 0) - (cur[a.id] || 0)); const tie = ps.length > 1 && (cur[lead[0].id] || 0) === (cur[lead[1].id] || 0);
      const left = 7 - ((new Date().getDay() + 6) % 7);
      // 上週（還沒結算的也算出來）
      let last = M.wkL || null; if(M.wk && M.wk.k !== k){ const ent = Object.entries(M.wk.s || {}).filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]); if(ent.length) last = { k: M.wk.k, s: M.wk.s, win: ent.length < 2 || ent[0][1] > ent[1][1] ? ent[0][0] : null }; }
      return `<div class="mnRace"><div class="mnRaceH"><b>這週存錢小比賽</b><span>還有 ${left} 天</span></div>
        ${ps.map(p => { const v = cur[p.id] || 0, top = !tie && v > 0 && lead[0].id === p.id, cups = (M.cup || {})[p.id] || 0;
          return `<div class="mnRaceR"><span class="mnRaceC">${sp(p.cat, top ? "happy" : v ? "normal" : "sleep")}${top ? `<i class="mnCrown">${ic("crown")}</i>` : ""}</span><span class="mnRaceN">${esc(p.name)}${cups ? `<em>${ic("cup")}×${cups}</em>` : ""}</span><span class="mnRaceB"><i style="width:${v / mx * 100}%"></i></span><b>${money$(v)}</b></div>`; }).join("")}
        <div class="mnRaceF">${last && last.win ? `上週冠軍：${sp(who(last.win).cat, "happy")}<b>${esc(who(last.win).name)}</b>（${money$(last.s[last.win] || 0)}）` : last ? "上週平手！" : "存錢（或塗存錢格子）就會算進這週，週日晚上結算"}</div></div>`; }
    // 願望清單：照最近 30 天的存錢速度算還要幾天
    function speed(){ const t0 = Date.now() - 30 * 864e5; let sum = 0; (M.g || []).forEach(g => (g.h || []).forEach(([, a, at]) => { if(at >= t0) sum += a; })); return Math.max(0, sum / 30); }
    function wishHtml(){ const W = M ? M.w : []; if(!W.length) return `<div class="mnNone">把想買的東西寫下來，看看還要存多久</div>`;
      const sv = (M.g || []).reduce((s, g) => s + gSum(g), 0), spd = speed();
      return W.slice().sort((a, b) => (a.got ? 1 : 0) - (b.got ? 1 : 0) || a.p - b.p).map(w => { const need = Math.max(0, w.p - sv), days = spd > 0 ? Math.ceil(need / spd) : null;
        const tip = w.got ? "買到了！" : need <= 0 ? "撲滿裡的錢已經夠了！" : days == null ? "開始存錢就能算出還要多久" : days > 999 ? "還要存很久…加油" : `照最近的速度，再存 <b>${days}</b> 天`;
        return `<button class="mnWi ${w.got ? "got" : ""}" data-w="${w.i}"><span class="mnWiIc">${ic(w.got ? "check2" : "star2")}</span><span class="mnWiT"><b>${esc(w.n)}</b><i>${tip}</i></span><span class="mnWiP">${money$(w.p)}</span></button>`; }).join(""); }
    function wishEdit(w){ const isNew = !w; let p = w ? w.p : 0;
      const o = sheet(`<div class="mnShTop"><button class="mnClose" id="wsX">✕</button><b>${isNew ? "想要的東西" : "修改"}</b>${isNew ? "<span></span>" : `<button class="mnDel" id="wsDel">刪除</button>`}</div>
        <input id="wsN" class="mnNote" maxlength="14" placeholder="想買什麼？（例如：新耳機）" value="${esc(w ? w.n : "")}" autocomplete="off">
        <div class="k">大概多少錢</div><div class="mnAmt"><span>$</span><b>0</b></div><div class="mnPad"></div>
        ${!isNew ? `<div class="mnWiAct"><button class="btn sub" id="wsGot">${w.got ? "還沒買到" : "買到了！"}</button><button class="btn sub" id="wsGoal" ${M.g.length >= MAX_G ? "disabled" : ""}>開一個撲滿存它</button></div>` : ""}
        <button class="btn mnSave" id="wsOk">${isNew ? "加進願望清單" : "存好了"}</button>`);
      numpad(o, p || "", v => p = v);
      o.querySelector("#wsX").addEventListener("click", () => { o.remove(); paint(); });
      const del = o.querySelector("#wsDel"); if(del) del.addEventListener("click", async () => {
        if(!del.dataset.arm){ del.dataset.arm = 1; del.textContent = "再按一次刪除"; setTimeout(() => { if(del.isConnected){ delete del.dataset.arm; del.textContent = "刪除"; } }, 2500); return; }
        if(await upM(s => { s.w = s.w.filter(x => x.i !== w.i); return s; })){ o.remove(); paint(); } });
      const got = o.querySelector("#wsGot"); if(got) got.addEventListener("click", async () => { if(await upM(s => { const x = s.w.find(y => y.i === w.i); if(x) x.got = x.got ? 0 : Date.now(); return s; })){ SFX.select(); o.remove(); paint(); if(!w.got){ coinDrop(); if(!solo()) ctx.notifyPartner(`${ctx.me.name} 買到「${w.n}」了！`); } } });
      const gl = o.querySelector("#wsGoal"); if(gl) gl.addEventListener("click", async () => { if(await upM(s => { if(s.g.length < MAX_G) s.g.push({ i: rid(), n: w.n, t: w.p, j: Math.floor(Math.random() * JARS.length), by: me8, at: Date.now(), s: {}, h: [] }); return s; })){ SFX.select(); ctx.toast("開好撲滿了！"); o.remove(); paint(); } });
      o.querySelector("#wsOk").addEventListener("click", async () => { const n = o.querySelector("#wsN").value.trim().slice(0, 14); if(!n){ ctx.toast("寫一下想買什麼"); return; } if(!(p > 0)){ ctx.toast("輸入大概的價錢"); return; }
        const ok = await upM(s => { if(isNew){ if(s.w.length < 20) s.w.push({ i: rid(), n, p: Math.round(p), by: me8, at: Date.now() }); } else { const x = s.w.find(y => y.i === w.i); if(x){ x.n = n; x.p = Math.round(p); } } return s; });
        if(!ok){ ctx.toast("存檔失敗"); return; } SFX.select(); o.remove(); paint(); }); }
    const cellAmt = (c, i) => c.k === "52" ? (i + 1) * c.u : (c.cells || [])[i] || 0;
    const chTotal = c => c.k === "52" ? 1378 * c.u : (c.cells || []).reduce((a, b) => a + b, 0);
    function bindSavings(){
      const nb = el.querySelector("#svNew"); if(nb) nb.addEventListener("click", () => { SFX.tap(); goalEdit(null); });
      const cb = el.querySelector("#chNew"); if(cb) cb.addEventListener("click", () => { SFX.tap(); chNew(); });
      el.querySelectorAll("[data-g]").forEach(b => b.addEventListener("click", () => { SFX.tap(); goalSheet(b.dataset.g); }));
      el.querySelectorAll(".mnCh[data-c]").forEach(b => b.addEventListener("click", () => { SFX.tap(); chSheet(b.dataset.c); }));
      const wn = el.querySelector("#wsNew"); if(wn) wn.addEventListener("click", () => { SFX.tap(); wishEdit(null); });
      el.querySelectorAll("[data-w]").forEach(b => b.addEventListener("click", () => { const w = M.w.find(x => x.i === b.dataset.w); if(w){ SFX.tap(); wishEdit(w); } }));
    }
    function goalEdit(g){
      const isNew = !g; let t = g ? g.t : 0, j = g ? g.j : Math.floor(Math.random() * JARS.length);
      const o = sheet(`<div class="mnShTop"><button class="mnClose" id="geX">✕</button><b>${isNew ? "新的存錢目標" : "修改目標"}</b>${isNew ? "<span></span>" : `<button class="mnDel" id="geDel">刪除</button>`}</div>
        <div class="mnJarPick" id="geJ"></div>
        <input id="geN" class="mnNote" maxlength="14" placeholder="要存來做什麼？（例如：一起去日本）" value="${esc(g ? g.n : "")}" autocomplete="off">
        <div class="k">目標金額</div><div class="mnAmt"><span>$</span><b>0</b></div><div class="mnPad"></div>
        <button class="btn mnSave" id="geOk">${isNew ? "開始存錢" : "存好了"}</button>`);
      const pj = () => { o.querySelector("#geJ").innerHTML = JARS.map((x, i) => `<button data-j="${i}" class="${j === i ? "on" : ""}">${jarSvg(i, .45, 44)}<i>${x[2]}</i></button>`).join("");
        o.querySelectorAll("[data-j]").forEach(b => b.addEventListener("click", () => { SFX.tap(); j = +b.dataset.j; pj(); })); };
      pj(); numpad(o, t || "", v => t = v);
      o.querySelector("#geX").addEventListener("click", () => { o.remove(); paint(); });
      const del = o.querySelector("#geDel"); if(del) del.addEventListener("click", async () => {
        if(!del.dataset.arm){ del.dataset.arm = 1; del.textContent = "再按一次刪除"; setTimeout(() => { if(del.isConnected){ delete del.dataset.arm; del.textContent = "刪除"; } }, 2500); return; }
        const ok = await upM(s => { s.g = s.g.filter(x => x.i !== g.i); s.c.forEach(c => { if(c.gl === g.i) c.gl = null; }); return s; }); if(!ok){ ctx.toast("存檔失敗"); return; } ctx.toast("刪掉了"); o.remove(); paint(); });
      o.querySelector("#geOk").addEventListener("click", async () => {
        const n = o.querySelector("#geN").value.trim().slice(0, 14); if(!n){ ctx.toast("幫目標取個名字吧"); return; } if(!(t > 0)){ ctx.toast("目標金額要大於 0"); return; }
        const ok = await upM(s => { if(isNew){ if(s.g.length >= MAX_G) return s; s.g.push({ i: rid(), n, t: Math.round(t), j, by: me8, at: Date.now(), s: {}, h: [] }); }
          else { const x = s.g.find(y => y.i === g.i); if(x){ x.n = n; x.t = Math.round(t); x.j = j; if(gSum(x) < x.t) delete x.dn; } } return s; });
        if(!ok){ ctx.toast("存檔失敗"); return; } SFX.select(); o.remove(); paint();
        if(isNew && !solo()) ctx.notifyPartner(`${ctx.me.name} 開了一個存錢目標「${n}」，一起存吧！`); });
    }
    function goalSheet(id){
      const g = M.g.find(x => x.i === id); if(!g) return;
      const s = gSum(g), p = Math.min(1, s / g.t), ps = people();
      const contrib = Object.entries(g.s || {}).filter(([, v]) => v).sort((a, b) => b[1] - a[1]);
      const o = sheet(`<div class="mnShTop"><button class="mnClose" id="gsX">✕</button><b>${esc(g.n)}</b><button class="mnDel" id="gsEd">修改</button></div>
        <div class="mnGBig">${jarSvg(g.j, p, 132)}<div><b>${money$(s)}</b><i>目標 ${money$(g.t)}</i><span class="mnBar big"><i style="width:${p * 100}%"></i></span><em>${g.dn ? "達成了！" : `還差 ${money$(Math.max(0, g.t - s))}`}</em></div></div>
        ${!solo() && contrib.length ? `<div class="mnContrib">${contrib.map(([u, v]) => `<span>${sp(who(u).cat, "happy")}<i>${esc(who(u).name)}</i><b>${money$(v)}</b></span>`).join("")}</div>` : ""}
        <div class="mnDepBtns"><button class="btn" id="gsIn">存進去</button><button class="btn sub" id="gsOut">拿出來</button></div>
        <div class="mnHist">${(g.h || []).slice().reverse().map(([u, a, at, n]) => { const d = new Date(at); return `<div class="mnHi"><span>${sp(who(u).cat)}</span><span class="mnHiT"><b>${esc(who(u).name)}${a >= 0 ? "存了" : "拿了"}</b><i>${d.getMonth() + 1}/${d.getDate()}${n ? "・" + esc(n) : ""}</i></span><span class="mnEA ${a >= 0 ? "i" : "o"}">${a >= 0 ? "+" : "-"}${money$(Math.abs(a))}</span></div>`; }).join("") || `<div class="mnNone">還沒有存錢紀錄</div>`}</div>`, "goal");
      o.querySelector("#gsX").addEventListener("click", () => { o.remove(); paint(); });
      o.querySelector("#gsEd").addEventListener("click", () => { o.remove(); goalEdit(g); });
      o.querySelector("#gsIn").addEventListener("click", () => { o.remove(); depSheet(g, 1); });
      o.querySelector("#gsOut").addEventListener("click", () => { o.remove(); depSheet(g, -1); });
    }
    async function deposit(gid, a, note){ let reached = false, gname = "";
      let before = null;
      const ok = await upM(s => { const x = s.g.find(y => y.i === gid); if(!x) return s; before = before || JSON.stringify((s.wk && s.wk.k === wkKey() && s.wk.s) || {}); wkAdd(s, me8, a); x.s = x.s || {}; x.s[me8] = Math.max(0, (x.s[me8] || 0) + a); x.h = x.h || []; x.h.push([me8, a, Date.now(), note || ""]); if(x.h.length > 30) x.h.splice(0, x.h.length - 30);
        const tot = gSum(x); gname = x.n; if(tot >= x.t && !x.dn){ x.dn = Date.now(); reached = true; } if(tot < x.t) delete x.dn; return s; });
      if(ok && a > 0 && !solo()) passCheck(JSON.parse(before || "{}"));
      if(ok && a > 0 && ctx.quest) ctx.quest("save");
      return ok ? { reached, gname } : null; }
    // 存錢比賽：剛剛超過對方 → 通知對方
    function passCheck(old){ const now = (M.wk && M.wk.s) || {}, mine0 = old[me8] || 0, mine1 = now[me8] || 0;
      people().filter(p => p.id !== me8).forEach(p => { const v = now[p.id] || 0; if(mine0 <= v && mine1 > v && v > 0) ctx.notifyPartner(`${ctx.me.name} 這週存錢超過你了！加油～`); }); }
    function depSheet(g, sign){ let a = 0;
      const o = sheet(`<div class="mnShTop"><button class="mnClose" id="dpX">✕</button><b>${sign > 0 ? "存進" : "從"}「${esc(g.n)}」${sign > 0 ? "" : "拿出來"}</b><span></span></div>
        <div class="mnAmt ${sign > 0 ? "i" : "o"}"><span>$</span><b>0</b></div>
        <input id="dpN" class="mnNote" maxlength="16" placeholder="${sign > 0 ? "備註（例如：這週省下的飲料錢）" : "備註（拿去做什麼）"}" autocomplete="off">
        <div class="mnPad"></div><button class="btn mnSave" id="dpOk">${sign > 0 ? "投進撲滿" : "拿出來"}</button>`);
      numpad(o, "", v => a = v);
      o.querySelector("#dpX").addEventListener("click", () => { o.remove(); paint(); });
      o.querySelector("#dpOk").addEventListener("click", async () => { if(!(a > 0)){ ctx.toast("先輸入金額喔"); return; }
        if(sign < 0 && a > ((g.s || {})[me8] || 0)){ ctx.toast(`你在這個撲滿裡只有 ${money$((g.s || {})[me8] || 0)}`); return; }
        const r = await deposit(g.i, sign * Math.round(a), o.querySelector("#dpN").value.trim().slice(0, 16)); if(!r){ ctx.toast("存檔失敗"); return; }
        o.remove(); paint(); if(sign > 0){ coinDrop(); if(!solo()) ctx.notifyPartner(`${ctx.me.name} 存了 ${money$(a)} 到「${r.gname}」`); }
        if(r.reached){ setTimeout(() => celebrate(r.gname), 500); if(!solo()) ctx.notifyPartner(`「${r.gname}」存滿了！🎉`); } });
    }
    function coinDrop(){ try{ SFX.coin ? SFX.coin() : SFX.select(); }catch(e){} const f = document.createElement("div"); f.className = "mnCoinFx"; f.innerHTML = ic("coin").repeat(5); document.body.appendChild(f); setTimeout(() => f.remove(), 1300); }
    function celebrate(name){ try{ SFX.win ? SFX.win() : SFX.select(); }catch(e){}
      const o = sheet(`<div class="mnCele">${jarSvg(0, 1, 120)}<b>「${esc(name)}」存滿了！</b><p>${sp(ctx.me.cat, "love")}</p><button class="btn mnSave" id="ceOk">太棒了</button></div>`);
      o.querySelector("#ceOk").addEventListener("click", () => { o.remove(); paint(); }); }
    // 存錢挑戰
    function chNew(){ let k = "52", u = 10, tg = 10000, gl = (M.g[0] || {}).i || null;
      const o = sheet(`<div class="mnShTop"><button class="mnClose" id="cnX">✕</button><b>新的存錢挑戰</b><span></span></div>
        <div class="mnChPick"><button data-ck="52">${ic("cal")}<b>52 週存錢法</b><i>第 1 週存 1 份、第 2 週存 2 份…第 52 週存 52 份</i></button><button data-ck="grid">${ic("grid")}<b>存錢格子</b><i>100 個格子大小不一，存一格塗一格，塗滿就達成</i></button></div>
        <div id="cnOpt"></div>
        <div class="mnWhoRow"><span>存到哪個撲滿</span><div id="cnGl"></div></div>
        <button class="btn mnSave" id="cnOk">開始挑戰</button>`);
      const paintOpt = () => { o.querySelectorAll("[data-ck]").forEach(b => b.classList.toggle("on", b.dataset.ck === k));
        o.querySelector("#cnOpt").innerHTML = k === "52" ? `<div class="mnWhoRow"><span>一份多少</span><div>${[10, 50, 100].map(x => `<button data-u="${x}" class="${u === x ? "on" : ""}">$${x}<i>（全部 ${money$(1378 * x)}）</i></button>`).join("")}</div></div>`
          : `<div class="mnWhoRow"><span>總共存</span><div>${[10000, 30000, 50000, 100000].map(x => `<button data-tg="${x}" class="${tg === x ? "on" : ""}">${money$(x)}</button>`).join("")}</div></div>`;
        o.querySelectorAll("[data-u]").forEach(b => b.addEventListener("click", () => { SFX.tap(); u = +b.dataset.u; paintOpt(); }));
        o.querySelectorAll("[data-tg]").forEach(b => b.addEventListener("click", () => { SFX.tap(); tg = +b.dataset.tg; paintOpt(); }));
        o.querySelector("#cnGl").innerHTML = `<button data-gl="" class="${!gl ? "on" : ""}">不連</button>` + M.g.map(g => `<button data-gl="${g.i}" class="${gl === g.i ? "on" : ""}">${esc(g.n)}</button>`).join("");
        o.querySelectorAll("[data-gl]").forEach(b => b.addEventListener("click", () => { SFX.tap(); gl = b.dataset.gl || null; paintOpt(); })); };
      o.querySelectorAll("[data-ck]").forEach(b => b.addEventListener("click", () => { SFX.tap(); k = b.dataset.ck; paintOpt(); })); paintOpt();
      o.querySelector("#cnX").addEventListener("click", () => { o.remove(); paint(); });
      o.querySelector("#cnOk").addEventListener("click", async () => {
        const c = { i: rid(), k, n: k === "52" ? `52 週存錢（每份 $${u}）` : `存錢格子 ${money$(tg)}`, u: k === "52" ? u : (tg >= 50000 ? 100 : tg >= 30000 ? 50 : 10), tk: {}, gl, at: Date.now() };
        if(k === "grid") c.cells = gridCells(tg, c.u, Date.now() & 0xffff);
        const ok = await upM(s => { if(s.c.length < MAX_C) s.c.push(c); return s; }); if(!ok){ ctx.toast("存檔失敗"); return; } SFX.select(); o.remove(); paint(); chSheet(c.i); });
    }
    function chSheet(id){
      const c = M.c.find(x => x.i === id); if(!c) return; const n = c.k === "52" ? 52 : 100, tk = c.tk || {};
      const done = Object.keys(tk).length, amt = Object.keys(tk).reduce((s, i) => s + cellAmt(c, +i), 0), gl = c.gl && M.g.find(g => g.i === c.gl);
      const o = sheet(`<div class="mnShTop"><button class="mnClose" id="chX">✕</button><b>${esc(c.n)}</b><button class="mnDel" id="chDel">刪除</button></div>
        <div class="mnChSum"><b>${money$(amt)}</b><i>/ ${money$(chTotal(c))}・${done}/${n} 格${gl ? `・存到「${esc(gl.n)}」` : ""}</i></div>
        <div class="k" style="text-align:center">${c.k === "52" ? "每週存一次，點那一週的格子打勾" : "存了多少就點一個一樣金額的格子塗起來"}${gl ? "，會一起存進撲滿" : ""}</div>
        <div class="mnCells ${c.k === "52" ? "w52" : "g100"}">${Array.from({ length: n }, (_, i) => { const t = tk[i]; return `<button data-i="${i}" class="${t ? "on" : ""}">${t ? `<span class="mnStamp">${sp(who(t).cat, "happy")}</span>` : ""}<i>${c.k === "52" ? `<s>${i + 1}週</s>` : ""}${fmtN(cellAmt(c, i))}</i></button>`; }).join("")}</div>`, "ch");
      o.querySelector("#chX").addEventListener("click", () => { o.remove(); paint(); });
      const del = o.querySelector("#chDel"); del.addEventListener("click", async () => {
        if(!del.dataset.arm){ del.dataset.arm = 1; del.textContent = "再按一次刪除"; setTimeout(() => { if(del.isConnected){ delete del.dataset.arm; del.textContent = "刪除"; } }, 2500); return; }
        const ok = await upM(s => { s.c = s.c.filter(x => x.i !== c.i); return s; }); if(!ok){ ctx.toast("存檔失敗"); return; } ctx.toast("刪掉了"); o.remove(); paint(); });
      o.querySelectorAll("[data-i]").forEach(b => b.addEventListener("click", async () => { const i = +b.dataset.i, on = !!tk[i], a = cellAmt(c, i);
        if(on && tk[i] !== me8){ ctx.toast(`這格是 ${esc(who(tk[i]).name)} 塗的喔`); return; }
        SFX.tap(); let reached = null;
        const ok = await upM(s => { const x = s.c.find(y => y.i === c.i); if(!x) return s; x.tk = x.tk || {}; if(on) delete x.tk[i]; else x.tk[i] = me8; wkAdd(s, me8, on ? -a : a);
          const g = x.gl && s.g.find(y => y.i === x.gl); if(g){ g.s = g.s || {}; const v = on ? -a : a; g.s[me8] = Math.max(0, (g.s[me8] || 0) + v); g.h = g.h || []; g.h.push([me8, v, Date.now(), x.k === "52" ? `52 週・第 ${i + 1} 週` : "存錢格子"]); if(g.h.length > 30) g.h.splice(0, g.h.length - 30);
            const tot = gSum(g); if(tot >= g.t && !g.dn){ g.dn = Date.now(); reached = g.n; } if(tot < g.t) delete g.dn; } return s; });
        if(!ok){ ctx.toast("存檔失敗"); return; } if(!on) coinDrop(); o.remove(); chSheet(c.i);
        if(reached){ setTimeout(() => celebrate(reached), 500); if(!solo()) ctx.notifyPartner(`「${reached}」存滿了！🎉`); }
        const x = M.c.find(y => y.i === c.i); if(x && !on && Object.keys(x.tk).length === n){ ctx.toast(`${sp(ctx.me.cat, "love")} 挑戰完成！全部塗滿了`, 4000); } }));
    }

    // =============== 共用 ===============
    function paint(){ if(!alive) return; const html = which === "ledger" ? paintLedger() : paintSavings(); el.innerHTML = `<div class="mnBox">${html}</div>`; which === "ledger" ? bindLedger() : bindSavings(); }
    unsub.push(ctx.onState("money", st => { M = norm(st); if(alive && !document.querySelector(".mnSheet")) which === "ledger" ? ledger() : paint(); }));
    el.innerHTML = `<div class="mnBox"><div class="mnEmpty">${sp(ctx.me.cat, "loaf")}<p>載入中…</p></div></div>`;
    (async () => { const r = await ctx.getState("money").catch(() => null); M = norm(r && r.state); if(which === "ledger") await ledger(); else paint(); })();
    if(window.__mock) window.__mn = { M: () => M, mon: () => mon, gridCells };
    return () => { alive = false; unsub.forEach(f => { try{ f(); }catch(e){} }); document.querySelectorAll(".mnSheet,.mnCoinFx").forEach(x => x.remove()); };
  },
  icon: k => ic(k), jar: jarSvg,
};
})();
