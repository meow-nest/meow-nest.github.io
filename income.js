/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// 我們的收入（12/30）：貓幣、親密小魚乾、貓糧各從哪裡來
// 帳本存在共用的 pet 存檔裡：st.inc = { b: 上次記帳後的貓幣, t: 哪天開始記, d: { "2026-12-30": { c:{來源:賺到}, o:{用在哪:花掉}, u:{uid8:今天賺到}, s:[當天開始時的 小魚乾, 釣魚÷5, 打卡次數, 你畫我猜, 送的貓糧, 餵掉的] } } }，留 7 天。
// app.js 的 update("pet") 每次存檔會呼叫 book()，遊戲照平常寫就會自動記；新的來源在 SRC 加一行（鑰匙＝pet.log 的 a）。
(function(){
const bm = (r, p) => `<svg viewBox="0 0 ${r[0].length} ${r.length}" shape-rendering="crispEdges" aria-hidden="true">${r.map((l, y) => [...l].map((c, x) => p[c] ? `<rect x="${x}" y="${y}" width="1.03" height="1.03" fill="${p[c]}"/>` : "").join("")).join("")}</svg>`;
const IC = {
  coin: bm(["...KKKK...",".KKYYYYKK.",".KYWWYYYK.","KYWYOYOYYK","KYYYOYOYDK","KYYOOOOYDK","KYYOOOOYDK",".KYYOOYDK.",".KKYDDDKK.","...KKKK..."], { K:"#7a4a18", Y:"#ffd34d", W:"#fff3b0", O:"#d08a1c", D:"#eeb02c" }),
  fish: bm(["....KKKKK...KK",".KKKPPPPPKKKPK","KPPPPPPPPPPPPK","KPKPPLPLPLPPPK","KPPPPPPPPPPPPK",".KKKPPPPPKKKPK","....KKKKK...KK"], { K:"#8f3f52", P:"#f08aa0", L:"#c95f78" }),
  food: bm(["...BB.BB.B....","..BbBBbBBbB...",".KKKKKKKKKKKK.",".KGGGGGGGGGGK.",".KGWGGWWGGWGK.","KGGGGWWWWGGGGK","KGGGGGWWGGGGDK","KKKKKKKKKKKKKK"], { K:"#3f6b35", G:"#8ccf78", D:"#6bb058", W:"#fff", B:"#8a5a34", b:"#b98250" })
};
const ic = k => `<i class="icI ${k}">${IC[k]}</i>`;
const NAME = { coin:"貓幣", fish:"親密小魚乾", food:"貓糧" };
const nm = k => k === "fish" && A && A.solo() ? "小魚乾" : NAME[k];
const SRC = { __proto__:null,  run:"喵喵大逃亡", boat:"喵喵划龍舟", td:"守護罐罐大作戰", tetris:"喵喵方塊", catstack:"疊貓貓", pool:"喵喵撞球", catch:"接小魚", catlife:"貓貓的一生", match3:"喵喵消消樂", memory:"貓貓翻牌配對", whack:"打老鼠", stars:"等你的星星罐", sys:"站長補發", etc:"其他來源" };
const OUT = { __proto__:null,  buy:"買家具、飾品、房間", fx:"換成貓糧", claw:"夾娃娃機和其他" };
const CAP = 1500, ONE = 100, KEEP = 7;
let A = null, pend = null;   // A＝app.js 給的工具；pend＝伺服器沒有全部入帳時，下次記帳要扣回來的
const num = v => { v = +v; return isFinite(v) && v > 0 ? Math.min(1e9, Math.floor(v)) : 0; };
const day = t => new Date((t || Date.now()) + 8 * 3600e3).toISOString().slice(0, 10);
const DAY = /^20\d\d-\d\d-\d\d$/;
// 存檔大家都能寫 → 只留認得的來源、數字
function norm(x){
  const r = { b: x && typeof x.b === "number" ? num(x.b) : null, t: x && DAY.test(x.t) ? x.t : "", d: {} }, from = day(Date.now() - (KEEP - 1) * 864e5), now = day();
  const d = x && x.d && typeof x.d === "object" ? x.d : {};
  for(const k of Object.keys(d)){ if(!DAY.test(k) || k < from || k > now) continue; const y = d[k] || {}, z = { c:{}, o:{}, u:{} };
    for(const s in SRC) if(y.c && num(y.c[s])) z.c[s] = num(y.c[s]);
    for(const s in OUT) if(y.o && num(y.o[s])) z.o[s] = num(y.o[s]);
    if(y.u && typeof y.u === "object") Object.keys(y.u).filter(u => /^[0-9a-z-]{1,8}$/i.test(u)).slice(0, 8).forEach(u => z.u[u] = num(y.u[u]));
    if(Array.isArray(y.s) && y.s.length === 6) z.s = y.s.map(num); r.d[k] = z; }
  return r;
}
const me8 = () => String(A.uid()).slice(0, 8);
function add(o, k, n){ const v = num((o[k] || 0) + n); if(v) o[k] = v; else delete o[k]; }
function totals(st){ const t = A && A.totals(); return t && [t[0], t[1], t[2], t[3], num(st && st.gift), num(st && st.spent)].map(num); }
function today(inc){ const k = day(); if(!inc.t) inc.t = k; return inc.d[k] = inc.d[k] || { c:{}, o:{}, u:{} }; }
// 今天已經拿到的親密小魚乾（lv_status）
const lvFix = r => r ? { both: !!r.both, moqi: num(r.moqi), play: num(r.play), streak: num(r.streak), in: Array.isArray(r.in) ? r.in.length : 0 } : null;
const lvAll = r => A.fam() && A.people() > 2 && r.in >= A.people(), lvWk = r => r.both && r.streak >= 7 && r.streak % 7 === 0;
const lvSum = r => (r.both ? 2 : 0) + (lvAll(r) ? 3 : 0) + r.moqi + r.play + (lvWk(r) ? 5 : 0);
// 夾娃娃機是伺服器直接扣、舊版手機不會記帳 → 用「上次記帳後的貓幣」跟現在的差來補
function settle(inc, d, coins, dry){
  if(inc.b == null){ inc.b = coins; return; } let x = coins - inc.b;
  if(x < 0 && pend){ const t = Math.min(-x, pend.n); add(d.c, pend.k, -t); add(d.u, me8(), -t); x += t; if(!dry) pend = null; }
  if(x < 0) add(d.o, "claw", -x); else if(x > 0) add(d.c, "etc", x);
  inc.b = coins;
}
const last = st => { const l = st && st.log; return Array.isArray(l) && l.length ? l[l.length - 1] || {} : {}; };
function book(prev, next){
  if(!A || !next || typeof next !== "object") return;
  const inc = norm(next.inc), d = today(inc), c0 = num(prev && prev.coins), c1 = num(next.coins), g = c1 - c0;
  settle(inc, d, c0);
  if(g){ const a = last(prev), b = last(next), fresh = b.a && (b.at !== a.at || b.a !== a.a), k = fresh ? (b.a === "cattris" ? "tetris" : b.a) : "";
    if(g > 0){ const got = Math.min(g, ONE, Math.max(0, CAP - (d.u[me8()] || 0))), s = SRC[k] ? k : g === 1 ? "stars" : "etc"; add(d.c, s, got); add(d.u, me8(), got); inc.b = c0 + got; }
    else { add(d.o, OUT[k] ? k : "claw", -g); inc.b = c1; } }
  next.inc = inc;
}
// 存完以後伺服器說實際上只入帳多少（每天上限）：下次記帳時修正
function credited(st){ const inc = norm(st && st.inc), l = last(st), n = inc.b == null ? 0 : inc.b - num(st.coins); pend = n > 0 ? { k: SRC[l.a] ? l.a : "etc", n } : null; }
// 每天第一次打開：記下今天開始時各有多少
async function snap(){
  if(!A) return; const st = A.pet(); if(st && norm(st.inc).d[day()] && norm(st.inc).d[day()].s) return; if(!(await A.ready())) return;
  const l = lvFix(await A.rpc("lv_status").catch(() => null));
  await A.update(st => { st = window.PetLogic ? window.PetLogic.wallet(st) : st; if(!st) return undefined; const inc = norm(st.inc), d = today(inc), t = totals(st); if(d.s || !t) return undefined;
    if(l) t[0] = Math.max(0, t[0] - lvSum(l)); d.s = t; if(inc.b == null) inc.b = num(st.coins); st.inc = inc; return st; });
}
// 最近 n 天加起來
function sum(n){
  const st = A.pet() || {}, inc = norm(st.inc), coins = num(st.coins), d0 = today(inc); settle(inc, d0, coins, true);
  const ks = Object.keys(inc.d).sort().filter(k => n > 1 || k === day()), c = {}, o = {};
  for(const k of ks){ for(const s in inc.d[k].c) add(c, s, inc.d[k].c[s]); for(const s in inc.d[k].o) add(o, s, inc.d[k].o[s]); }
  const first = ks.find(k => inc.d[k].s), now = totals(st), base = first ? inc.d[first].s : now;
  return { c, o, coins, mine: d0.u[me8()] || 0, df: now ? now.map((v, i) => Math.max(0, v - base[i])) : null, now, since: inc.t && inc.t > day(Date.now() - (KEEP - 1) * 864e5) ? inc.t : "" };
}
const fmt = n => String(n).replace(/\B(?=(\d{3})+$)/g, ",");
const row = (t, v, cls) => `<div class="icR"><span>${t}</span><b class="${cls || ""}">${v}</b></div>`;
const plus = (t, n, no) => n ? row(t, `+${fmt(n)}`) : row(t, no || (tab > 1 ? "0" : "還沒拿"), "no");
const head = (k, sub, n) => `<div class="icH">${ic(k)}<div><b>${nm(k)}</b><small>${sub}</small></div><em>${fmt(n)}</em></div>`;
let box = null, tab = 1, lv = null, sv = {};
// 伺服器記的帳（update_144 income_detail）：這段時間都有記到才用，不然用手機記的 inc
function served(S){
  const r = sv[tab]; if(!r) return S; const first = day(Date.now() - (tab - 1) * 864e5), full = tab > 1 ? r.since <= first : r.since < first;
  if(!full && !(tab > 1 && S.since && r.since <= S.since)) return S;
  const n = r.n, c = {}, o = {}; for(const k in SRC) add(c, k, num(n["c_" + k])); for(const k in OUT) add(o, k, num(n["o_" + k]));
  return Object.assign({}, S, { c, o, mine: r.mine, since: full ? "" : r.since, srv: r,
    df: [num(n.h), num(n.f_fish), Math.floor(num(n.f_greet) / 2), num(n.f_draw), num(n.f_adopt) + num(n.f_fx) + num(n.f_sys), num(n.f_eat)] });
}
function paint(){
  if(!box || !box.isConnected) return;
  const S = served(sum(tab)), wk = S.srv, solo = A.solo(), fam = A.fam(), many = fam && A.people() > 2, T = S.now || [0, 0, 0, 0, 0, 0], F = S.df || [0, 0, 0, 0, 0, 0]; if(tab === 1 && lv) F[0] = lvSum(lv);
  const cs = Object.keys(SRC).filter(k => S.c[k]).sort((a, b) => S.c[b] - S.c[a]), os = Object.keys(OUT).filter(k => S.o[k]);
  const coin = (cs.length ? cs.map(k => plus(SRC[k], S.c[k])).join("") : `<p class="icN">${tab === 1 ? "今天還沒賺到貓幣" : "這幾天還沒賺到貓幣"}</p>`) + os.map(k => row(OUT[k], `−${fmt(S.o[k])}`, "out")).join("")
    + (tab === 1 ? row("你今天賺到", `${fmt(S.mine)} / 1,500`, "no") : "") + `<p class="icN">遊戲頁有「貓幣」標籤的遊戲都能賺</p>`;
  let fish = "";
  if(tab === 1){ const r = lv;
    if(!r) fish = `<p class="icN">${lv === false ? "連不上伺服器，等一下再打開看看" : "讀取中…"}</p>`;
    else { 
      fish = plus(solo ? "今天打開小窩" : many ? "家裡有兩個人今天都有來" : "兩個人今天都有來", r.both ? 2 : 0) + (many ? plus("全家今天都到齊", lvAll(r) ? 3 : 0) : "")
        + (solo ? "" : row("默契大考驗 答得一樣", r.moqi ? `+${r.moqi} / 20` : "還沒拿", r.moqi ? "" : "no"))
        + row(solo ? "玩有「小魚乾」標籤的遊戲" : "你畫我猜 猜對", r.play ? `+${r.play} / 3` : "還沒拿", r.play ? "" : "no")
        + (lvWk(r) ? plus("連續 7 天都有來", 5) : row("連續 7 天都有來 +5", `第 ${Math.min(r.streak % 7, 7)} 天`, "no")); } }
  else if(wk) fish = plus(solo ? "打開小窩" : "兩個人都有來", wk.both, "0") + (many ? plus("全家到齊", wk.all, "0") : "") + (solo ? "" : plus("默契大考驗 答得一樣", wk.moqi, "0")) + plus(solo ? "玩遊戲" : "你畫我猜 猜對", wk.play, "0") + plus("連續 7 天都有來", wk.week, "0");
  else fish = plus("這幾天一共", F[0], "0");
  const food = plus("釣魚大賽 每 5 條", F[1]) + (solo ? "" : plus("早安、晚安一起打卡", F[2] * 2)) + (solo || fam ? "" : plus("你畫我猜 猜對", F[3])) + (F[0] || tab === 1 ? plus(solo ? "拿到小魚乾時一起送" : "拿到親密小魚乾時一起送", F[0]) : "") + (F[4] ? plus("領養禮、用貓幣換", F[4]) : "") + (F[5] ? row("餵貓", `−${fmt(F[5])}`, "out") : "");
  const left = Math.max(0, T[0] + T[1] + T[2] * 2 + T[3] + T[4] - T[5]), at = S.since.split("-");
  box.querySelector(".icBody").innerHTML = `<section class="icC coin">${head("coin", "買家具、飾品", S.coins)}${coin}</section><section class="icC fish">${head("fish", "升等級用，只會變多", T[0])}${fish}</section><section class="icC food">${head("food", "餵貓用，餵了會變少", left)}${food}</section>`
    + (tab > 1 && at.length === 3 ? `<p class="icN">從 ${+at[1]}/${+at[2]} 開始記的，之前的沒有紀錄</p>` : "");
  box.querySelectorAll("[data-ict]").forEach(b => b.classList.toggle("on", +b.dataset.ict === tab));
}
function open(){
  if(!A || document.querySelector(".icModal")) return; tab = 1; lv = null; sv = {};
  box = A.modal(`<h3>${A.solo() ? "我的收入" : "我們的收入"}</h3><div class="icT"><button data-ict="1">今天</button><button data-ict="7">最近 7 天</button></div><div class="icBody"></div><button class="btn sub" data-icx>關閉</button>`, "svModal icModal");
  box.querySelector("[data-icx]").addEventListener("click", () => box.remove());
  box.querySelectorAll("[data-ict]").forEach(b => b.addEventListener("click", () => { A.tap(); tab = +b.dataset.ict; paint(); }));
  paint();
  A.ready().then(() => { paint(); return snap(); }).then(paint).catch(() => {});
  A.rpc("lv_status").then(r => { lv = lvFix(r) || false; paint(); }).catch(() => { lv = false; paint(); });
  // 後端還沒跑 update_144 也沒關係，失敗就用手機記的
  for(const n of [1, KEEP]) A.rpc("income_detail", { p_days: n }).then(r => { if(!r || !r.ok || !DAY.test(r.since) || !r.n || typeof r.n !== "object") return;
    const x = { since: r.since, n: r.n, mine: num(r.mine) }; ["both", "all", "week", "play", "moqi"].forEach(k => x[k] = num(r[k])); sv[n] = x; paint(); }).catch(() => {});
}
// 玩完的結果：得到什麼、怎麼算的、現在一共幾個
function got(kind, n, how, more){
  n = num(n); const over = kind === "coin" && n > ONE; if(over) n = ONE;
  return `<div class="icG ${kind}${n ? "" : " zero"}">${ic(kind)}<div class="icGt"><b>${n ? `得到${NAME[kind]}` : `這次沒有${NAME[kind]}`}</b>${how ? `<span>${how}</span>` : ""}${over ? `<span>一場最多 100 個</span>` : ""}${more ? `<span>${more}</span>` : ""}</div>${n ? `<em>+${n}</em>` : ""}<button type="button" class="icSee" data-ic-open><span>現在一共</span><b data-ic-now="${kind}">${now(kind)}</b><i>看來源</i></button></div>`;
}
let rdy = 0;
const now = k => { if(!A) return "…"; const st = A.pet() || {}, t = totals(st); if(k !== "coin" && !t){ if(!rdy){ rdy = 1; A.ready().then(refresh).catch(() => {}); } return "…"; } return fmt(k === "coin" ? num(st.coins) : k === "fish" ? t[0] : Math.max(0, t[0] + t[1] + t[2] * 2 + t[3] + t[4] - t[5])); };
const refresh = () => { document.querySelectorAll("[data-ic-now]").forEach(e => { const v = now(e.dataset.icNow); if(e.textContent !== v) e.textContent = v; }); paint(); };
// 遊戲卡片的小標籤：玩之前就知道會拿到什麼
const COIN = ["runaway", "boat", "tetris", "catstack", "catlife", "defense", "match3", "memory", "whack", "pool", "stars"], SOLO = ["catlife", "catstack", "runaway", "runner", "tetris", "fishing", "memory", "bingo"];
function tags(id){
  if(!A) return ""; const t = [], solo = A.solo(), T = (k, n) => `<i class="icTag ${k}">${IC[k] || ""}<span>${n}</span></i>`;
  if(COIN.includes(id)) t.push(T("coin", "貓幣")); if(id === "claw" || id === "claw3d") t.push(T("coin", "用貓幣玩"));
  if(solo ? SOLO.includes(id) : id === "moqi" || id === "draw") t.push(T("fish", "小魚乾"));
  if(id === "fishing" || (id === "draw" && !solo && !A.fam())) t.push(T("food", "貓糧"));
  return `<span class="icTags">${t.join("") || T("fun", "純好玩")}</span>`;
}
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-ic-open]"); if(!b || !A) return; e.preventDefault(); e.stopPropagation(); A.tap(); open(); }, true);
window.Income = { IC, init: a => { A = a; }, book, credited, snap, open, got, tags, ic, refresh, norm, sum };
})();
