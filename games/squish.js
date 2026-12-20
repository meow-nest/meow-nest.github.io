/*! 喵喵小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// 遊戲：捏捏喵（舒壓小玩具，沒有分數、不記錄任何東西）
// 用網站本來的像素貓（Pix.sprite），把每一格像素放到「會變形的網格」上畫：
// 按下去會扁、拉會被拉長、放開會彈回來；一直按著會呼嚕呼嚕融化；貓的表情跟著變。
// 手感（MAT）決定彈簧和聲音；特效（FXS）決定點下去冒出什麼。
(function(){
// g/gc 整體彈簧、k/c 抓的地方、sq 最多壓扁多少、pull 最多拉多長（格）、hop 放開時跳一下、sag 平常往下垂
const MAT = {
  mochi:   { n: "麻糬",   d: "慢慢彈回來", g: 70,  gc: 6,   k: 60,  c: 6,   sq: .32, pull: 9,  snd: ["squish", "boing"] },
  jelly:   { n: "果凍",   d: "QQ 抖抖抖", g: 260, gc: 3.2, k: 240, c: 3.4, sq: .3,  pull: 8,  snd: ["squish", "jiggle"] },
  pudding: { n: "布丁",   d: "晃好久",    g: 130, gc: 1.6, k: 150, c: 1.8, sq: .28, pull: 7,  snd: ["plop", "wobble"] },
  slime:   { n: "史萊姆", d: "黏黏拉好長", g: 32,  gc: 7,   k: 22,  c: 5,   sq: .42, pull: 16, snd: ["gloop", "gloop2"], drag: "creak" },
  cloud:   { n: "棉花糖", d: "蓬蓬軟軟",  g: 120, gc: 11,  k: 110, c: 11,  sq: .36, pull: 7,  snd: ["poof", "poof2"] },
  balloon: { n: "氣球",   d: "吱吱叫",    g: 330, gc: 6,   k: 320, c: 8,   sq: .16, pull: 5,  snd: ["squeak", "squeak2"], hop: 1 },
  water:   { n: "水球",   d: "晃來晃去",  g: 90,  gc: 2.2, k: 85,  c: 2.4, sq: .3,  pull: 8,  snd: ["slosh", "slosh"], sag: .05 },
  rubber:  { n: "橡皮糖", d: "啪一下回來", g: 440, gc: 10,  k: 400, c: 11,  sq: .22, pull: 6,  snd: ["rub", "snap"] },
};
const FXS = { heart: "愛心", star: "星星", bubble: "泡泡", petal: "花瓣", note: "音符", paw: "貓掌", confetti: "彩帶", ripple: "漣漪", none: "不要" };
const SPR = {
  heart: [".OO.OO.", "OHHOPPO", "OHPPPPO", "OPPPPPO", ".OPPPO.", "..OPO..", "...O..."],
  star:  ["...O...", "..OYO..", "OOOYOOO", "OYYYYYO", ".OYYYO.", "OYYOYYO", "OO...OO"],
  note:  ["...OOO", "...OBO", "...O..", "...O..", ".OOO..", "OBBO..", ".OO..."],
  paw:   [".O.O.", "OPOPO", ".O.O.", "OPPPO", ".OOO."],
  petal: ["..PP", ".PHP", "PPP.", "PP.."],
};
const COLS = { O: "#5a3b2e", P: "#f28ba3", H: "#fff", Y: "#ffd36b", B: "#7fb2ef" };
const CONF = ["#f28ba3", "#ffd36b", "#7fd1b0", "#7fb2ef", "#c9a0e0"];
const FACE = { idle: "normal", blink: "sleep", press: "happy", pull: "surprised", love: "love", purr: "sleep", tickle: "happy", ouch: "cry" };
const pxSvg = rows => { let r = ""; rows.forEach((row, y) => [...row].forEach((c, x) => { if(c !== ".") r += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${COLS[c] || c}"/>`; }));
  return `<svg viewBox="0 0 ${rows[0].length} ${rows.length}" shape-rendering="crispEdges">${r}</svg>`; };
const FX_IC = {
  none: `<svg viewBox="0 0 7 7" shape-rendering="crispEdges"><path d="M1 1h1v1h1v1h1v-1h1v-1h1v1h-1v1h-1v1h1v1h1v1h-1v-1h-1v-1h-1v1h-1v1h-1v-1h1v-1h1v-1h-1v-1h-1z" fill="#b8a8a0"/></svg>`,
  bubble: `<svg viewBox="0 0 7 7" shape-rendering="crispEdges"><path d="M2 0h3v1h1v1h1v3h-1v1h-1v1h-3v-1h-1v-1h-1v-3h1v-1h1z" fill="#7fb2ef"/><path d="M2 1h3v1h1v3h-1v1h-3v-1h-1v-3h1z" fill="#e3f1ff"/><path d="M2 2h1v1h-1z" fill="#fff"/></svg>`,
  confetti: `<svg viewBox="0 0 7 7" shape-rendering="crispEdges"><path d="M0 1h2v1h-2z" fill="#f28ba3"/><path d="M4 0h1v2h-1z" fill="#ffd36b"/><path d="M2 3h2v1h-2z" fill="#7fd1b0"/><path d="M5 4h2v1h-2z" fill="#7fb2ef"/><path d="M1 5h1v2h-1z" fill="#c9a0e0"/><path d="M4 6h2v1h-2z" fill="#f28ba3"/></svg>`,
  ripple: `<svg viewBox="0 0 9 9" shape-rendering="crispEdges"><path d="M3 0h3v1h2v2h1v3h-1v2h-2v1h-3v-1h-2v-2h-1v-3h1v-2h2zM3 2v1h-1v3h1v1h3v-1h1v-3h-1v-1z" fill="#7fd1b0"/><path d="M4 4h1v1h-1z" fill="#7fd1b0"/></svg>`,
};
let STOP = null;

App.registerGame({
  id: "squish",
  solo: true,
  added: "2026-12-08",   // 新遊戲排在大廳最前面
  name: "捏捏喵",
  desc: "按扁、拉長、揉一揉，QQ 的貓咪最舒壓",
  icon: () => Pix.sprite("white", "happy"),
  mount(el, ctx){
    const { esc, SFX } = ctx;
    el.classList.add("sqRoot");
    let alive = true, raf = 0, ac = null;
    const LS = { get(){ try{ return JSON.parse(localStorage.getItem("mw_squish") || "{}"); }catch(e){ return {}; } }, set(o){ try{ localStorage.setItem("mw_squish", JSON.stringify(Object.assign(LS.get(), o))); }catch(e){} } };
    const pref = Object.assign({ mat: "mochi", fx: "heart", cat: ctx.me.cat || "orange", meow: 1 }, LS.get());
    if(!MAT[pref.mat]) pref.mat = "mochi"; if(!FXS[pref.fx]) pref.fx = "heart";
    let cats = [ctx.me.cat || "orange"];

    el.innerHTML = `<div class="box sqBox">
      <div class="sqStage" id="sqSt"><canvas id="sqCv"></canvas><div class="sqFx" id="sqFx"></div><div class="sqHint" id="sqHi">按下去、拉一拉、按著不放試試看</div></div>
      <div class="sqSec"><span class="sqLab">手感</span><div class="sqMats">${Object.keys(MAT).map(m => `<button class="sqMat ${m === pref.mat ? "on" : ""}" data-m="${m}"><b>${MAT[m].n}</b><i>${MAT[m].d}</i></button>`).join("")}</div></div>
      <div class="sqSec"><span class="sqLab">特效</span><div class="sqFxs">${Object.keys(FXS).map(k => `<button class="sqFxB ${k === pref.fx ? "on" : ""}" data-f="${k}"><i>${FX_IC[k] || pxSvg(SPR[k])}</i><b>${FXS[k]}</b></button>`).join("")}</div></div>
      <div class="sqSec"><span class="sqLab">貓咪</span><div class="sqCats" id="sqCats"></div></div>
      <label class="sqMeow"><input type="checkbox" id="sqMw" ${pref.meow ? "checked" : ""}> 開心的時候會喵喵叫</label>
    </div>`;
    const st = el.querySelector("#sqSt"), cv = el.querySelector("#sqCv"), g = cv.getContext("2d");
    el.querySelectorAll("[data-m]").forEach(b => b.addEventListener("click", () => { pref.mat = b.dataset.m; LS.set({ mat: pref.mat }); el.querySelectorAll("[data-m]").forEach(x => x.classList.toggle("on", x === b)); audio(); wobble(.5); playSnd(MAT[pref.mat].snd[1], .9); }));
    el.querySelectorAll("[data-f]").forEach(b => b.addEventListener("click", () => { SFX.select(); pref.fx = b.dataset.f; LS.set({ fx: pref.fx }); el.querySelectorAll("[data-f]").forEach(x => x.classList.toggle("on", x === b)); burst(W / 2, H * .45, 10, 1); }));
    el.querySelector("#sqMw").addEventListener("change", e => { pref.meow = e.target.checked ? 1 : 0; LS.set({ meow: pref.meow }); if(pref.meow){ audio(); meow(1); } });
    const drawCats = () => { el.querySelector("#sqCats").innerHTML = cats.map(c => `<button class="sqCat ${c === pref.cat ? "on" : ""}" data-c="${esc(c)}">${Pix.sprite(c, "normal")}</button>`).join("");
      el.querySelectorAll("[data-c]").forEach(b => b.addEventListener("click", () => { SFX.select(); pref.cat = b.dataset.c; LS.set({ cat: pref.cat }); drawCats(); loadCat(); wobble(.5); })); };
    drawCats();
    (ctx.myCats ? ctx.myCats() : Promise.resolve(cats)).then(list => { if(!alive) return; cats = list && list.length ? list : cats; if(!cats.includes(pref.cat)) pref.cat = ctx.me.cat || cats[0]; drawCats(); loadCat(); });

    // ---------- 把像素貓變成一格一格的顏色 ----------
    const rasterCache = {};
    function raster(c, kind){
      const key = c + "|" + kind; if(rasterCache[key]) return rasterCache[key];
      return rasterCache[key] = new Promise(ok => {
        let svg = Pix.sprite(c, kind); const m = /viewBox="([-\d.]+) ([-\d.]+) ([\d.]+) ([\d.]+)"/.exec(svg);
        const S = m ? Math.round(+m[3]) : 24, Sh = m ? Math.round(+m[4]) : S;
        svg = svg.replace("<svg ", `<svg width="${S}" height="${Sh}" `); if(!/xmlns=/.test(svg)) svg = svg.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ');
        const im = new Image(); im.onload = () => { const c2 = document.createElement("canvas"); c2.width = S; c2.height = Sh; const x = c2.getContext("2d"); x.imageSmoothingEnabled = false; x.drawImage(im, 0, 0, S, Sh);
          const d = x.getImageData(0, 0, S, Sh).data, cells = []; let x0 = S, x1 = 0, y0 = Sh, y1 = 0;
          for(let y = 0; y < Sh; y++) for(let xx = 0; xx < S; xx++){ const i = (y * S + xx) * 4; if(d[i + 3] < 110) continue; cells.push({ x: xx, y, col: `rgb(${d[i]},${d[i+1]},${d[i+2]})` }); x0 = Math.min(x0, xx); x1 = Math.max(x1, xx + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
          ok({ S, Sh, cells, box: { x0, x1, y0, y1 } }); };
        im.onerror = () => ok({ S, Sh, cells: [], box: { x0: 0, x1: S, y0: 0, y1: Sh } });
        im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); });
    }
    let faces = {}, cur = null, curVer = 0;
    async function loadCat(){ const c = pref.cat, out = {};
      await Promise.all(Object.keys(FACE).map(async f => { out[f] = await raster(c, FACE[f]); }));
      if(c !== pref.cat || !alive) return; faces = out; cur = faces.idle; curVer++; }
    loadCat();

    // ---------- 尺寸 ----------
    let W = 0, H = 0, DPR = 1, cell = 8, ox = 0, oy = 0;
    const fit = () => { W = st.clientWidth; H = Math.round(Math.min(440, Math.max(300, W * 1.02))); st.style.height = H + "px"; DPR = Math.min(3, window.devicePixelRatio || 1);
      cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); cv.style.width = W + "px"; cv.style.height = H + "px"; };
    fit(); window.addEventListener("resize", fit);
    const layout = () => { if(!cur) return; const b = cur.box, bw = b.x1 - b.x0, bh = b.y1 - b.y0;
      cell = Math.max(4, Math.floor(Math.min(W * .62 / bw, H * .58 / bh))); ox = W / 2 - (b.x0 + bw / 2) * cell; oy = H * .86 - b.y1 * cell; };

    // ---------- 變形 ----------
    // 整體：以腳底為支點的 2x2 矩陣（A），有彈簧；局部：幾個「抓點」，每個有偏移量和彈簧
    const A = { a: 1, b: 0, c: 0, d: 1 }, Av = { a: 0, b: 0, c: 0, d: 0 }, At = { a: 1, b: 0, c: 0, d: 1 };
    const grabs = [];
    let hopY = 0, hopV = 0;
    const wobble = amt => { Av.a += amt * 7; Av.d -= amt * 7; };
    const pivot = () => ({ x: W / 2, y: H * .86 });
    const defo = (x, y) => { const p = pivot(), dx = x - p.x, dy = y - p.y; let X = p.x + A.a * dx + A.b * dy, Y = p.y + A.c * dx + A.d * dy + hopY;
      for(const k of grabs){ const ddx = x - k.x, ddy = y - k.y, w = Math.exp(-(ddx * ddx + ddy * ddy) / (2 * k.r * k.r)); X += k.ox * w; Y += k.oy * w; }
      return [X, Y]; };

    // ---------- 特效粒子（畫在同一張畫布，像素風） ----------
    const parts = [];
    function burst(x, y, n, power, kind){ kind = kind || pref.fx; if(kind === "none") return;
      if(kind === "ripple"){ parts.push({ k: "ring", x, y, t: 0, life: .7, c: "#7fd1b0" }); parts.push({ k: "ring", x, y, t: -.15, life: .7, c: "#ffd36b" }); return; }
      for(let i = 0; i < n; i++){ const a = -Math.PI / 2 + (Math.random() - .5) * Math.PI * 1.5, v = (90 + Math.random() * 160) * (power || 1);
        parts.push({ k: kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: .9 + Math.random() * .6, rot: Math.random() * 6, vr: (Math.random() - .5) * 8,
          c: CONF[(Math.random() * CONF.length) | 0], s: kind === "confetti" ? 1 : .7 + Math.random() * .5 }); }
      if(parts.length > 160) parts.splice(0, parts.length - 160); }
    function stepParts(dt){ for(let i = parts.length - 1; i >= 0; i--){ const p = parts[i]; p.t += dt; if(p.t > p.life){ parts.splice(i, 1); continue; } if(p.k === "ring") continue;
      const float = p.k === "bubble" || p.k === "heart" || p.k === "note", fall = p.k === "petal" || p.k === "confetti";
      p.vy += (float ? -40 : fall ? 120 : 240) * dt; p.vx *= (1 - (fall ? 2.5 : 1.2) * dt); if(fall) p.vy = Math.min(p.vy, 70); p.vy *= (1 - .6 * dt);
      if(p.k === "petal" || p.k === "bubble") p.x += Math.sin(p.t * 5 + p.rot) * 30 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; } }
    const pxu = () => Math.max(2, Math.round(cell * .45));
    function drawSpr(rows, x, y, u, alpha){ g.globalAlpha = alpha; const w2 = rows[0].length * u / 2, h2 = rows.length * u / 2;
      rows.forEach((r, yy) => [...r].forEach((ch, xx) => { if(ch === ".") return; g.fillStyle = COLS[ch] || ch; g.fillRect(Math.round(x - w2 + xx * u), Math.round(y - h2 + yy * u), u, u); })); g.globalAlpha = 1; }
    function drawParts(){ const u = pxu();
      for(const p of parts){ if(p.t < 0) continue; const k = 1 - p.t / p.life, a = Math.min(1, k * 2.2);
        if(p.k === "ring"){ const r = 10 + (p.t / p.life) * cell * 9; g.globalAlpha = k; g.fillStyle = p.c; for(let i = 0; i < 28; i++){ const an = i / 28 * Math.PI * 2; g.fillRect(Math.round(p.x + Math.cos(an) * r - u / 2), Math.round(p.y + Math.sin(an) * r * .7 - u / 2), u, u); } g.globalAlpha = 1; continue; }
        if(p.k === "confetti"){ g.globalAlpha = a; g.fillStyle = p.c; const w2 = Math.abs(Math.cos(p.rot)) * u * 1.6 + 1; g.fillRect(Math.round(p.x - w2 / 2), Math.round(p.y), Math.round(w2), u); g.globalAlpha = 1; continue; }
        if(p.k === "bubble"){ const r = Math.round(u * 2.2 * p.s); g.globalAlpha = a; g.fillStyle = "rgba(227,241,255,.75)"; g.fillRect(Math.round(p.x - r), Math.round(p.y - r), r * 2, r * 2); g.fillStyle = "#7fb2ef";
          g.fillRect(Math.round(p.x - r), Math.round(p.y - r), r * 2, u); g.fillRect(Math.round(p.x - r), Math.round(p.y + r - u), r * 2, u); g.fillRect(Math.round(p.x - r), Math.round(p.y - r), u, r * 2); g.fillRect(Math.round(p.x + r - u), Math.round(p.y - r), u, r * 2);
          g.fillStyle = "#fff"; g.fillRect(Math.round(p.x - r + u), Math.round(p.y - r + u), u, u); g.globalAlpha = 1; continue; }
        drawSpr(SPR[p.k] || SPR.heart, p.x, p.y, Math.max(2, Math.round(u * .8 * p.s)), a); } }
    const loveFx = () => pref.fx === "none" ? "none" : "heart";

    // ---------- 互動 ----------
    const touches = new Map();
    let face = "idle", faceT = 0, blinkT = 3, purring = false, purrT = 0, taps = [], rub = 0, dragSnd = 0;
    const hideHint = () => { const h = el.querySelector("#sqHi"); if(h) h.classList.add("off"); };
    const onCat = (x, y) => { if(!cur) return false; const b = cur.box;
      const cx = ox + (b.x0 + b.x1) / 2 * cell, cy = oy + (b.y0 + b.y1) / 2 * cell, hw = (b.x1 - b.x0) * cell * .55 * Math.abs(A.a), hh = (b.y1 - b.y0) * cell * .55 * Math.abs(A.d);
      return Math.abs(x - cx) < hw + 24 && y > cy - hh - 30 && y < H * .86 + 20; };
    const pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    cv.addEventListener("pointerdown", e => { const q = pos(e); e.preventDefault(); audio();
      if(!onCat(q.x, q.y)){ burst(q.x, q.y, 4, .6); playSnd("pop", .9); return; }   // 點旁邊空白的地方也有小特效
      hideHint(); try{ cv.setPointerCapture(e.pointerId); }catch(_){}
      const k = { x: q.x, y: q.y, ox: 0, oy: 0, vx: 0, vy: 0, tx: 0, ty: 0, r: cell * 4.5, held: true };
      grabs.push(k); if(grabs.length > 6) grabs.shift();
      touches.set(e.pointerId, { x: q.x, y: q.y, x0: q.x, y0: q.y, lx: q.x, ly: q.y, t0: performance.now(), mode: "press", k });
      playSnd(MAT[pref.mat].snd[0], .8); vib(8); burst(q.x, q.y, 5, .7);
      taps.push(performance.now()); taps = taps.filter(t => performance.now() - t < 1000);
      if(taps.length >= 5){ taps = []; setFace("tickle", 1.2); giggle(); burst(W / 2, H * .3, 10, 1.1, loveFx()); hopV -= 520; } });
    cv.addEventListener("pointermove", e => { const t = touches.get(e.pointerId); if(!t) return; const q = pos(e); rub += Math.hypot(q.x - t.x, q.y - t.y); t.x = q.x; t.y = q.y;
      if(t.mode === "press" && Math.hypot(q.x - t.x0, q.y - t.y0) > 10) t.mode = "pull";
      if(Math.hypot(q.x - t.lx, q.y - t.ly) > 34){ t.lx = q.x; t.ly = q.y; burst(q.x, q.y, 1, .3); }   // 拖的時候留下一路特效
      const M = MAT[pref.mat]; if(M.drag && t.mode === "pull" && performance.now() - dragSnd > 160){ dragSnd = performance.now(); playSnd(M.drag, .5); } });
    const up = e => { const t = touches.get(e.pointerId); if(!t) return; touches.delete(e.pointerId);
      const k = t.k, M = MAT[pref.mat]; k.held = false; k.tx = 0; k.ty = 0;
      const pullAmt = Math.hypot(k.ox, k.oy) / (cell * 6), held = (performance.now() - t.t0) / 1000, energy = Math.min(1.4, .45 + pullAmt * 1.2);
      playSnd(M.snd[1], energy); vib(12);
      if(M.hop) hopV -= 260 + pullAmt * 300;
      burst(t.x, t.y, Math.round(4 + energy * 6), .6 + energy * .5);
      if(purring && !touches.size) stopPurr();
      else if(pullAmt > (M.pull > 10 ? 1.8 : .9)) setFace("ouch", .9);
      else if(pullAmt > .3 || held > .45){ setFace("love", 1.3); if(Math.random() < .35) meow(1); }
      else setFace("press", .35); };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    const setFace = (f, t) => { face = f; faceT = t; };

    // ---------- 物理 ----------
    function step(dt){
      const M = MAT[pref.mat], p = pivot(); let pressing = 0, pulling = false;
      At.a = 1 + (M.sag || 0); At.b = 0; At.c = 0; At.d = 1 - (M.sag || 0);
      touches.forEach(t => { const held = (performance.now() - t.t0) / 1000;
        if(t.mode === "press"){ const k = Math.min(1, held / .2); pressing = Math.max(pressing, k);
          let ux = p.x - t.x, uy = (p.y - H * .2) - t.y; const L = Math.hypot(ux, uy) || 1; ux /= L; uy /= L;
          const sq = 1 - M.sq * k - (purring ? Math.min(.18, purrT * .06) : 0), ex = 1 / Math.sqrt(sq), vx = -uy, vy = ux;
          At.a += (sq - 1) * ux * ux + (ex - 1) * vx * vx; At.b += (sq - 1) * ux * uy + (ex - 1) * vx * vy;
          At.c += (sq - 1) * ux * uy + (ex - 1) * vx * vy; At.d += (sq - 1) * uy * uy + (ex - 1) * vy * vy;
          t.k.tx = (p.x - t.x) * .06 * k; t.k.ty = cell * 1.2 * k;
          if(held > 1.1 && !purring) startPurr();
          if(purring && Math.random() < dt * 2.5) burst(t.x + (Math.random() - .5) * 40, t.y - 20, 1, .25); }
        else { pulling = true; let dx = t.x - t.x0, dy = t.y - t.y0; const L = Math.hypot(dx, dy), max = cell * M.pull; if(L > max){ dx *= max / L; dy *= max / L; }
          t.k.tx = dx; t.k.ty = dy;
          if(dy < 0){ const s = 1 + Math.min(M.pull > 10 ? .6 : .35, -dy / (cell * 30)); At.d *= s; At.a /= Math.sqrt(s); } } });
      ["a", "b", "c", "d"].forEach(k => { Av[k] += ((At[k] - A[k]) * M.g - Av[k] * M.gc) * dt; A[k] += Av[k] * dt; });
      for(let i = grabs.length - 1; i >= 0; i--){ const k = grabs[i], kk = k.held ? 300 : M.k, cc = k.held ? 22 : M.c;
        k.vx += ((k.tx - k.ox) * kk - k.vx * cc) * dt; k.vy += ((k.ty - k.oy) * kk - k.vy * cc) * dt; k.ox += k.vx * dt; k.oy += k.vy * dt;
        if(!k.held && Math.abs(k.ox) + Math.abs(k.oy) + Math.abs(k.vx) * .02 + Math.abs(k.vy) * .02 < .3) grabs.splice(i, 1); }
      hopV += (-hopY * 260 - hopV * 12) * dt; hopY += hopV * dt;
      faceT -= dt; blinkT -= dt; if(purring) purrT += dt;
      if(touches.size) face = purring ? "purr" : pulling ? "pull" : pressing > .3 ? "press" : face;
      else if(faceT <= 0) face = "idle";
      if(blinkT <= 0){ blinkT = 2.5 + Math.random() * 4; if(face === "idle") setFace("blink", .15); }
      if(rub > 700){ rub = 0; if(!purring){ setFace("love", 1); burst(W / 2, H * .3, 3, .6, loveFx()); playSnd("pop", 1); } }
    }

    // ---------- 畫 ----------
    function draw(){
      g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, W, H);
      const sp = faces[face] || cur; if(sp){ layout();
        const p = pivot(), bw = (sp.box.x1 - sp.box.x0) * cell * A.a, sh = Math.round(cell * 1.3);
        g.fillStyle = "rgba(90,59,46,.16)"; g.fillRect(Math.round(p.x - bw * .45), Math.round(p.y - sh * .4), Math.round(bw * .9), sh);
        const S = sp.S, Sh = sp.Sh, cx = [];
        for(let y = 0; y <= Sh; y++){ const row = []; for(let x = 0; x <= S; x++){ const [X, Y] = defo(ox + x * cell, oy + y * cell); row.push(X, Y); } cx.push(row); }
        // 拉很開的時候格子會斜，用四邊形畫＋同色描邊，才不會裂開
        g.lineWidth = 1.1 / DPR; g.lineJoin = "miter";
        for(const c of sp.cells){ const r0 = cx[c.y], r1 = cx[c.y + 1], i = c.x * 2;
          g.fillStyle = g.strokeStyle = c.col; g.beginPath(); g.moveTo(r0[i], r0[i + 1]); g.lineTo(r0[i + 2], r0[i + 3]); g.lineTo(r1[i + 2], r1[i + 3]); g.lineTo(r1[i], r1[i + 1]); g.closePath(); g.fill(); g.stroke(); } }
      drawParts();
    }
    let lastF = performance.now();
    // 完全靜止時不重畫（省電）：沒有手指、沒有在彈、沒有特效、表情沒變
    let quiet = 0, drawnKey = "";
    function frame(){ if(!alive) return; raf = requestAnimationFrame(frame); const now = performance.now(), dt = Math.min(.05, (now - lastF) / 1000); lastF = now;
      for(let i = 0; i < 4; i++) step(dt / 4); stepParts(dt);
      const moving = touches.size || grabs.length || parts.length || Math.abs(hopY) > .2 || Math.abs(hopV) > 1 || ["a","b","c","d"].some(k => Math.abs(A[k] - At[k]) > .002 || Math.abs(Av[k]) > .01);
      const key = face + "|" + curVer + "|" + W + "|" + H;
      quiet = moving ? 0 : quiet + 1;
      if(quiet > 3 && key === drawnKey) return;
      drawnKey = key; draw(); }
    raf = requestAnimationFrame(frame);

    function purrTxt(){ const d = document.createElement("b"); d.className = "sqPurr"; d.textContent = "呼嚕～"; d.style.left = (54 + Math.random() * 18) + "%"; el.querySelector("#sqFx").appendChild(d); setTimeout(() => d.remove(), 1800); }
    const vib = ms => { try{ navigator.vibrate && navigator.vibrate(ms); }catch(e){} };

    // ---------- 聲音（全部自己合成；貓叫用網站的 sounds/meow.mp3） ----------
    function audio(){ if(ac){ if(ac.state !== "running") ac.resume().catch(() => {}); return ac; }
      const AC = window.AudioContext || window.webkitAudioContext; if(!AC) return null; ac = new AC(); const m = ac.createGain(); m.gain.value = .55; m.connect(ac.destination); ac._m = m; return ac; }
    const noise = () => { if(ac._nb) return ac._nb; const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); for(let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return ac._nb = b; };
    const ok = () => audio() && SFX.on;
    const env = (gg, t, peak, a, dec) => { gg.gain.setValueAtTime(.0001, t); gg.gain.exponentialRampToValueAtTime(Math.max(.0002, peak), t + a); gg.gain.exponentialRampToValueAtTime(.0001, t + a + dec); };
    const osc = (type, t, f0, f1, dur, peak, a, vb) => { const o = ac.createOscillator(), gg = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if(f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur * .7);
      if(vb){ const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = vb[0]; lg.gain.value = vb[1]; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + .1); }
      env(gg, t, peak, a || .008, dur); o.connect(gg); gg.connect(ac._m); o.start(t); o.stop(t + dur + .1); };
    const nz = (t, type, f0, f1, q, dur, peak, a, lfo) => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), gg = ac.createGain(); s.buffer = noise(); f.type = type; f.Q.value = q || 1; f.frequency.setValueAtTime(f0, t); if(f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
      env(gg, t, peak, a || .01, dur); if(lfo){ const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = lfo; lg.gain.value = peak * .8; l.connect(lg); lg.connect(gg.gain); l.start(t); l.stop(t + dur + .1); }
      s.connect(f); f.connect(gg); gg.connect(ac._m); s.start(t); s.stop(t + dur + .1); };
    const SND = {
      squish: (t, v) => nz(t, "bandpass", 1100, 260, 3, .2, .45 * v),
      boing: (t, v) => osc("sine", t, 220 + v * 70, (220 + v * 70) * 1.7, .5 + v * .2, .3 * Math.min(1, .4 + v * .5), .01, [8, 30 * v]),
      jiggle: (t, v) => osc("sine", t, 360 + v * 80, (360 + v * 80) * 1.5, .6 + v * .2, .26, .01, [15, 50 * v]),
      plop: (t, v) => { osc("sine", t, 240, 90, .16, .45 * v, .005); nz(t, "lowpass", 600, 200, 1, .08, .15 * v); },
      wobble: (t, v) => osc("sine", t, 150 + v * 30, 120, .9, .32, .02, [5.5, 40 * v]),
      gloop: (t, v) => { nz(t, "bandpass", 300, 900, 8, .25, .5 * v, .02); osc("sine", t, 140, 70, .2, .25 * v, .01); },
      gloop2: (t, v) => { nz(t, "bandpass", 900, 250, 9, .35, .5 * v, .01); osc("sine", t, 90, 160, .3, .22 * v, .02); },
      creak: (t, v) => nz(t, "bandpass", 500 + Math.random() * 300, 350, 12, .12, .3 * v, .02),
      poof: (t, v) => nz(t, "lowpass", 900, 300, .7, .25, .35 * v, .03),
      poof2: (t, v) => { nz(t, "lowpass", 1400, 400, .7, .35, .3 * v, .04); osc("sine", t, 500, 700, .2, .08 * v, .03); },
      squeak: (t, v) => osc("sine", t, 900, 1400, .18, .22 * v, .01, [30, 40]),
      squeak2: (t, v) => osc("sine", t, 1300, 800, .22, .22 * v, .01, [28, 50]),
      slosh: (t, v) => { nz(t, "bandpass", 500, 350, 1.5, .55, .4 * v, .04, 7); osc("sine", t, 120, 95, .5, .12 * v, .05, [4, 12]); },
      rub: (t, v) => osc("square", t, 520, 760, .09, .09 * v, .005),
      snap: (t, v) => { osc("triangle", t, 1300, 320, .07, .32 * v, .002); nz(t, "highpass", 3000, 0, .7, .03, .2 * v, .002); },
      pop: (t, v) => osc("triangle", t, 650 * (v || 1), 1300 * (v || 1), .1, .25, .004),
    };
    function playSnd(k, v){ if(!ok() || !SND[k]) return; try{ SND[k](ac.currentTime, v == null ? 1 : v); }catch(e){} }
    function giggle(){ [0, .09, .18, .27].forEach((d, i) => setTimeout(() => playSnd("pop", 1 + i * .12), d * 1000)); meow(1.25); }
    let meowBuf = null, meowLoading = false;
    function meow(rate){ if(!pref.meow || !ok()) return;
      if(!meowBuf){ if(!meowLoading){ meowLoading = true; fetch("sounds/meow.mp3?v=1").then(r => r.arrayBuffer()).then(b => new Promise((y, n) => { const p = ac.decodeAudioData(b, y, n); if(p && p.then) p.then(y, n); })).then(b => { meowBuf = b; meow(rate); }).catch(() => {}); } return; }
      const s = ac.createBufferSource(), gg = ac.createGain(); s.buffer = meowBuf; s.playbackRate.value = (rate || 1) * (.92 + Math.random() * .2); gg.gain.value = .45; s.connect(gg); gg.connect(ac._m); s.start(); }
    let purrIv = 0, purrNode = null;
    function startPurr(){ purring = true; purrT = 0; vib([20, 40, 20]); purrTxt(); purrIv = setInterval(() => { if(purring){ purrTxt(); vib(15); } }, 1400);
      if(!ok()) return; const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), gg = ac.createGain(), lfo = ac.createOscillator(), lgn = ac.createGain();
      s.buffer = noise(); s.loop = true; f.type = "lowpass"; f.frequency.value = 180; lfo.frequency.value = 24; lgn.gain.value = .2; gg.gain.value = .0001; gg.gain.setTargetAtTime(.22, t, .2);
      lfo.connect(lgn); lgn.connect(gg.gain); s.connect(f); f.connect(gg); gg.connect(ac._m); s.start(t); lfo.start(t); purrNode = { s, lfo, gg }; }
    function stopPurr(){ purring = false; clearInterval(purrIv); if(purrNode && ac){ purrNode.gg.gain.setTargetAtTime(.0001, ac.currentTime, .15); const pn = purrNode; setTimeout(() => { try{ pn.s.stop(); pn.lfo.stop(); }catch(e){} }, 700); }
      purrNode = null; setFace("love", 1.6); burst(W / 2, H * .3, 4, .6, loveFx()); meow(.9); }

    if(window.__mock) window.__sqDbg = { A, grabs, parts, get face(){ return face; }, get cur(){ return cur; } };
    STOP = () => { alive = false; cancelAnimationFrame(raf); clearInterval(purrIv); window.removeEventListener("resize", fit); setTimeout(() => { try{ ac && ac.close(); }catch(e){} }, 300); };
  },
  unmount(){ if(STOP) STOP(); STOP = null; },
});
})();
