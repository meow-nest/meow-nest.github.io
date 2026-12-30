/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// 讀進來的遊戲存檔先整理一次（12/26）
// 存檔是小窩裡每個人（連線房間是一起玩的喵友）都能寫的，所以不能相信它：型別不對的欄位改回空的、壞到不能用的整份當作沒有（＝重新開一局）。
// app.js 每次從伺服器拿到存檔都會先經過 SaveFix(遊戲, 存檔)。正常的存檔不會被改。沒列在 RULE 的遊戲自己有整理（fight、bingo、meld、typing、fortune…）。
(function(){
const isO = o => !!o && typeof o === "object" && !Array.isArray(o);
const num = (v, d) => { const n = typeof v === "number" || typeof v === "string" && v !== "" ? +v : NaN; return Number.isFinite(n) ? n : d; };
const int = (v, lo, hi, d) => { const n = num(v, NaN); return Number.isInteger(n) && n >= lo && n <= hi ? n : d; };
const str = v => typeof v === "string" ? v : null;
const arr = (a, f) => Array.isArray(a) ? (f ? a.filter(f) : a) : [];
// {誰: 數字}；不是數字的拿掉
const nmap = o => { const r = {}; if(isO(o)) for(const k of Object.keys(o)){ const n = num(o[k], null); if(n != null) r[k] = n; } return r; };
const omap = (o, f) => { const r = {}; if(isO(o)) for(const k of Object.keys(o)){ const v = f ? f(o[k]) : isO(o[k]) ? o[k] : null; if(v != null) r[k] = v; } return r; };
const two = p => Array.isArray(p) && p.length === 2 && p.every(x => typeof x === "string");
const has = (s, k) => s[k] !== undefined;
const setN = (s, ...ks) => ks.forEach(k => { if(has(s, k) && s[k] !== null) s[k] = num(s[k], 0); });
const setM = (s, ...ks) => ks.forEach(k => { if(has(s, k)) s[k] = nmap(s[k]); });
// 這些遊戲的存檔沒有使用者打的字：把 < > " 拿掉，就塞不了假的畫面（文字和欄位名稱都整理）
const BADC = /[<>"]/;
function strip(v, dep){
  if(typeof v === "string") return BADC.test(v) ? v.replace(/[<>"]/g, "") : v;
  if(!v || typeof v !== "object" || dep > 8) return dep > 8 ? null : v;
  if(Array.isArray(v)){ for(let i = 0; i < v.length; i++) v[i] = strip(v[i], dep + 1); return v; }
  for(const k of Object.keys(v)){ const x = strip(v[k], dep + 1); if(BADC.test(k)) delete v[k]; else v[k] = x; }
  return v;
}

const chessB = b => typeof b === "string" && /^[.pnbrqkPNBRQK]{64}$/.test(b);
const chessLast = l => { if(!isO(l)) return null; const f = int(l.from, 0, 63, -1), t = int(l.to, 0, 63, -1); return f < 0 || t < 0 ? null : Object.assign(l, { from: f, to: t }); };
const col = c => c === "w" || c === "b";
const castOf = c => typeof c === "string" ? c.replace(/[^KQkq]/g, "") : "";
const lastBy = s => { if(has(s, "last") && s.last !== null) s.last = isO(s.last) ? s.last : null; if(s.last) setN(s.last, "score", "floors", "at", "t", "fish", "course", "lines"); };
const board = s => { setM(s, "best", "plays", "floors", "lines", "runs"); lastBy(s); return s; };

const listOf = s => { if(has(s, "list")) s.list = arr(s.list, isO); return s; };

const RULE = {
  gomoku: s => {
    if(typeof s.board !== "string" || !/^[.bw]{225}$/.test(s.board)) return null;
    if(!col(s.turn)) s.turn = "b";
    s.last = int(s.last, -1, 224, -1); s.n = num(s.n, 0); s.sc = nmap(s.sc);
    if(s.win){ const w = s.win; s.win = isO(w) && (col(w.c) || w.c === "draw") ? { c: w.c, line: arr(w.line).map(i => int(i, 0, 224, -1)).filter(i => i >= 0) } : null; } else s.win = null;
    if(typeof s.b !== "string") delete s.b; if(typeof s.w !== "string") delete s.w;
    return s; },
  banqi: s => {
    if(!two(s.p) || !Array.isArray(s.board) || s.board.length !== 32) return null;
    for(let i = 0; i < 32; i++){ const q = s.board[i]; if(q === null) continue; if(!isO(q) || (q.t !== "o" && q.t !== "b") || !int(q.k, 1, 7, 0)) return null; s.board[i] = { t: q.t, k: +q.k, up: !!q.up }; }
    if(!s.p.includes(s.turn)) s.turn = s.p[0];
    if(!isO(s.color) || !s.p.every(u => s.color[u] === "o" || s.color[u] === "b") || s.color[s.p[0]] === s.color[s.p[1]]) s.color = null;
    const D = isO(s.dead) ? s.dead : {}, ks = a => arr(a).map(k => int(k, 1, 7, 0)).filter(Boolean).slice(0, 16); s.dead = { o: ks(D.o), b: ks(D.b) };
    s.n = num(s.n, 0); s.quiet = num(s.quiet, 0); s.sc = nmap(s.sc);
    if(s.last){ const L = s.last, to = isO(L) ? int(L.to, 0, 31, -1) : -1; if(to < 0) s.last = null; else { L.to = to; if(has(L, "from")) L.from = int(L.from, 0, 31, -1); } } else s.last = null;
    s.win = str(s.win);
    return s; },
  chess: s => {
    if(!two(s.p) || !chessB(s.b) || !s.b.includes("K") || !s.b.includes("k")) return null;
    if(!col(s.turn)) s.turn = "w";
    s.cast = castOf(s.cast); s.ep = int(s.ep, -1, 63, -1); s.half = num(s.half, 0); s.n = num(s.n, 0);
    s.last = chessLast(s.last); s.hist = arr(s.hist, h => typeof h === "string");
    const C = isO(s.caps) ? s.caps : {}, ps = a => arr(a, x => typeof x === "string" && /^[pnbrqPNBRQ]$/.test(x)).slice(0, 16); s.caps = { w: ps(C.w), b: ps(C.b) };
    s.sc = nmap(s.sc); s.seen = nmap(s.seen); s.win = str(s.win); s.why = str(s.why);
    if(s.undo){ const u = s.undo; s.undo = isO(u) && chessB(u.b) && col(u.turn) && typeof u.by === "string" ? Object.assign(u, { cast: castOf(u.cast), ep: int(u.ep, -1, 63, -1), half: num(u.half, 0), last: chessLast(u.last),
      cw: int(u.cw, 0, s.caps.w.length, s.caps.w.length), cb: int(u.cb, 0, s.caps.b.length, s.caps.b.length), hl: int(u.hl, 0, 80, s.hist.length) }) : null; }
    if(s.req && !(isO(s.req) && (s.req.k === "draw" || s.req.k === "undo") && s.p.includes(s.req.by))) s.req = null;
    if(s.reqNo && !isO(s.reqNo)) delete s.reqNo;
    return s; },
  pool: s => {
    if(!two(s.p) || !Array.isArray(s.balls)) return null;
    const seen = new Set(), B = []; for(const b of s.balls){ if(!Array.isArray(b)) return null; const n = int(b[0], 0, 15, -1), x = num(b[1], null), y = num(b[2], null); if(n < 0 || x == null || y == null || seen.has(n)) return null; seen.add(n); B.push([n, x, y]); }
    s.balls = B; s.seq = num(s.seq, 0); s.sc = nmap(s.sc); s.win = str(s.win); if(!seen.has(0) && !s.win) return null;   // 贏的那一桿白貓可能也進洞 if(!s.p.includes(s.turn)) s.turn = s.p[0];
    if(!isO(s.groups) || !s.p.every(u => s.groups[u] === "solid" || s.groups[u] === "stripe")) s.groups = null;
    if(s.last){ const L = s.last; if(!isO(L)) s.last = null; else { if(typeof L.msg !== "string") L.msg = ""; setN(L, "a", "pw");
      if(has(L, "start") && !(Array.isArray(L.start) && L.start.every(b => Array.isArray(b) && b.length >= 3 && b.every(Number.isFinite)))) delete L.start; } } else s.last = null;
    return s; },
  battleship: s => {
    if(!["place", "play", "end"].includes(s.phase) || !isO(s.shots)) return null;
    const cells = a => Array.isArray(a) ? a.map(c => int(c, 0, 399, -1)).filter(c => c >= 0) : null;
    s.shots = omap(s.shots, a => cells(a) || []);
    if(!Object.keys(s.shots).length) return null;
    let ok = true; s.fleets = omap(s.fleets, f => { if(!Array.isArray(f) || !f.length || !f.every(h => isO(h) && Array.isArray(h.cells) && h.cells.length)){ ok = false; return null; } f.forEach(h => { h.cells = cells(h.cells); if(!h.cells.length) ok = false; h.n = str(h.n) || ""; if(has(h, "len")) h.len = num(h.len, h.cells.length); }); return f; });
    if(!ok || s.phase === "play" && Object.keys(s.fleets).length < 2) return null;
    s.ready = isO(s.ready) ? s.ready : {}; s.sc = nmap(s.sc); s.win = str(s.win);
    if(s.last){ if(!isO(s.last)) s.last = null; else { s.last.c = int(s.last.c, 0, 399, 0); s.last.n = num(s.last.n, 0); s.last.sunk = str(s.last.sunk); } }
    return s; },
  quickdraw: s => {
    if(!["idle", "arming", "done"].includes(s.phase)) s.phase = "idle";
    s.round = num(s.round, 1); s.ready = nmap(s.ready); s.sc = nmap(s.sc); s.best = nmap(s.best);
    s.res = omap(s.res, r => isO(r) ? Object.assign(r, { ms: r.ms == null ? r.ms : num(r.ms, null) }) : null);
    s.hist = arr(s.hist, isO); if(has(s, "delay")) s.delay = Math.max(0, Math.min(20000, num(s.delay, 3000)));
    return s; },
  guess: s => {
    if(!s.mode) return s; if(s.mode !== "bomb" && s.mode !== "set") return null;
    s.lo = int(s.lo, 1, 101, 1); s.hi = int(s.hi, 0, 100, 100); s.secret = s.secret == null ? null : int(s.secret, 1, 100, null); if(s.secret == null && s.mode === "bomb") return null;
    s.guesses = arr(s.guesses, g => isO(g) && ["lo", "hi", "hit"].includes(g.res)).map(g => Object.assign(g, { n: num(g.n, 0) }));
    s.sc = nmap(s.sc); s.rounds = nmap(s.rounds); setN(s, "at");
    return s; },
  memoryduo: s => {
    if(!Array.isArray(s.deck) || s.deck.length !== 20 || !s.deck.every(c => int(c, 0, 9, -1) >= 0)) return null;
    s.deck = s.deck.map(Number); s.got = omap(s.got, str); s.open = arr(s.open).map(i => int(i, 0, 19, -1)).filter(i => i >= 0).slice(0, 2);
    s.sc = nmap(s.sc); s.miss = num(s.miss, 0); setN(s, "at");
    return s; },
  fishrace: s => { s.round = num(s.round, 0); s.start = num(s.start, 0); s.players = arr(s.players, x => typeof x === "string").slice(0, 6); s.scores = nmap(s.scores); s.done = isO(s.done) ? s.done : {}; return s; },
  fishing: s => { if(has(s, "dex")) s.dex = omap(s.dex, d => isO(d) ? nmap(d) : null); setM(s, "best", "deep"); return s; },
  fishdeep: s => { s.dex = omap(s.dex, d => isO(d) ? nmap(d) : null); return s; },
  runner: s => { s.daily = omap(s.daily, d => isO(d) ? nmap(d) : null); return s; },
  boat: s => { if(has(s, "best") && !Array.isArray(s.best)) s.best = nmap(s.best); setN(s, "run", "seed", "course"); lastBy(s); return s; },
  kitchen: s => { setM(s, "stars", "lvBest"); setN(s, "best", "last", "lastServed", "run"); if(has(s, "lv") && s.lv !== null) s.lv = num(s.lv, null); return s; },
  defense: s => { setN(s, "best", "last", "run"); return s; },
  catlife: s => { setM(s, "best", "score", "plays");
    if(has(s, "bt")) s.bt = omap(s.bt);
    if(has(s, "lives")) s.lives = omap(s.lives, a => Array.isArray(a) ? a.filter(isO).map(l => { setN(l, "m", "s", "g", "at"); return l; }) : null);
    if(has(s, "col")) s.col = omap(s.col, c => { if(!isO(c)) return null; ["t", "e", "b", "m"].forEach(k => { if(has(c, k)) c[k] = arr(c[k]); }); if(has(c, "j")) c.j = nmap(c.j); return c; });
    return s; },
  moqi: s => { if(has(s, "cp")) s.cp = arr(s.cp); if(has(s, "hist")) s.hist = arr(s.hist, isO); s.ans = omap(s.ans); if(s.q && !isO(s.q)) s.q = null; if(has(s, "custom")) s.custom = arr(s.custom, isO); return s; },
  draw: s => {
    ["opts", "strokes", "guesses"].forEach(k => { s[k] = arr(s[k]); }); ["used", "hist", "solvers", "order"].forEach(k => { if(has(s, k) && s[k] !== null) s[k] = arr(s[k]); });
    s.opts = s.opts.filter(o => Array.isArray(o) && typeof o[0] === "string"); s.strokes = s.strokes.filter(x => isO(x) && (!has(x, "q") || typeof x.q === "string")); if(s.word != null) s.word = str(s.word); if(s.cat != null) s.cat = str(s.cat); s.guesses = s.guesses.filter(isO); if(s.solvers) s.solvers = s.solvers.filter(isO);
    if(has(s, "scores")) s.scores = nmap(s.scores); if(has(s, "drawn") && s.drawn !== null && !isO(s.drawn)) s.drawn = {}; s.round = num(s.round, 0); setN(s, "until", "started", "hint");
    if(s.phase === "pick" && !s.opts.length || s.phase === "draw" && !s.word) return null;
    return s; },
  claw: s => { if(has(s, "col")) s.col = omap(s.col, c => isO(c) ? nmap(c) : null); setM(s, "luck"); if(has(s, "tries")) s.tries = omap(s.tries, t => isO(t) ? Object.assign(t, { n: num(t.n, 0) }) : null); return s; },
  pet: s => { ["coins", "gift", "spent", "earned"].forEach(k => { if(has(s, k)) s[k] = num(s[k], 0); }); if(has(s, "log")) s.log = arr(s.log, isO).map(l => { if(has(l, "n")) l.n = num(l.n, 0); return l; }); if(has(s, "cats")) s.cats = arr(s.cats); if(has(s, "inc") && !(s.inc && typeof s.inc === "object" && !Array.isArray(s.inc))) delete s.inc; return s; },
  wheel: s => { if(has(s, "list")) s.list = arr(s.list, w => isO(w) && Array.isArray(w.opts)); if(has(s, "hist") && !isO(s.hist)) s.hist = {}; return s; },
  pins: listOf, notes: listOf,
  fight: s => isO(s.hp) && isO(s.en) ? s : null,   // 其他欄位 fight.js 的 clean() 會整理
  blast: board, runaway: board, catstack: board, match3: board, whack: board, memory: board, bowl: board,
};
RULE.claw3d = RULE.claw;
const FREE = new Set(["draw", "moqi", "catlife", "fight", "pet", "wheel", "pins", "notes"]);   // 這幾個有使用者打的字，不拿掉符號（畫面本來就會處理）

window.SaveFix = function(key, st){
  if(st === null || st === undefined) return st;
  if(typeof st !== "object") return null;
  const g = String(key).split(":")[0], f = Object.prototype.hasOwnProperty.call(RULE, g) ? RULE[g] : null;
  if(!f) return st;
  if(!isO(st)) return null;
  try{ return f(FREE.has(g) ? st : strip(st, 0)); }catch(e){ console.error(e); return null; }
};
})();
