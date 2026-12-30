/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ */
// 年度回顧的卡片畫法（12/31）：104×144 一格一格的像素卡，跟抽抽屋同一種做法（遮罩＋平塗＋框線＋網點漸層）
(function(){
  "use strict";
  const W = 104, H = 144, N = W * H;
  const M = () => new Uint8Array(N);
  const hx = s => { s = s.replace("#", ""); return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)]; };
  const mixc = (a, b, t) => { a = hx(a); b = hx(b); return "#" + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, "0")).join(""); };
  const BY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
  const bay = (x, y) => BY[(y & 3) * 4 + (x & 3)];
  // ---------- 遮罩 ----------
  function E(cx, cy, rx, ry, n){ n = n || 2; const m = M();
    for(let y = Math.max(0, Math.floor(cy - ry - 1)); y < Math.min(H, cy + ry + 1); y++) for(let x = Math.max(0, Math.floor(cx - rx - 1)); x < Math.min(W, cx + rx + 1); x++){
      const dx = Math.abs(x + .5 - cx) / rx, dy = Math.abs(y + .5 - cy) / ry; if(Math.pow(dx, n) + Math.pow(dy, n) <= 1) m[y * W + x] = 1; } return m; }
  function R(x, y, w, h, r){ const m = M(); r = r || 0;
    for(let j = Math.max(0, y); j < Math.min(H, y + h); j++) for(let i = Math.max(0, x); i < Math.min(W, x + w); i++){
      if(r){ const cx = i < x + r ? x + r : i >= x + w - r ? x + w - r : null, cy = j < y + r ? y + r : j >= y + h - r ? y + h - r : null;
        if(cx !== null && cy !== null){ const dx = i + .5 - cx, dy = j + .5 - cy; if(dx * dx + dy * dy > r * r) continue; } }
      m[j * W + i] = 1; } return m; }
  function P(pts){ const m = M(); let x0 = W, x1 = 0, y0 = H, y1 = 0; pts.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
    for(let y = Math.max(0, Math.floor(y0)); y <= Math.min(H - 1, y1); y++) for(let x = Math.max(0, Math.floor(x0)); x <= Math.min(W - 1, x1); x++){
      const px = x + .5, py = y + .5; let ins = false;
      for(let i = 0, j = pts.length - 1; i < pts.length; j = i++){ const [xi, yi] = pts[i], [xj, yj] = pts[j]; if((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) ins = !ins; }
      if(ins) m[y * W + x] = 1; } return m; }
  function T(pts){ const m = M(); for(let k = 0; k < pts.length - 1; k++){ const a = pts[k], b = pts[k + 1], n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2));
    for(let s = 0; s <= n; s++){ const t = s / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, r = a[2] + (b[2] - a[2]) * t; or(m, E(x, y, Math.max(.6, r), Math.max(.6, r))); } } return m; }
  function ST(cx, cy, r, k, rot, n){ k = k || .45; rot = rot || 0; n = n || 5; const p = []; for(let i = 0; i < n * 2; i++){ const a = i * Math.PI / n + rot, rr = i % 2 ? r * k : r; p.push([cx + rr * Math.sin(a), cy - rr * Math.cos(a)]); } return P(p); }
  function HT(cx, cy, s){ return P([[cx, cy + s], [cx - s, cy], [cx - s * .95, cy - s * .62], [cx - s * .5, cy - s * .9], [cx, cy - s * .42], [cx + s * .5, cy - s * .9], [cx + s * .95, cy - s * .62], [cx + s, cy]]); }
  function or(a){ for(let k = 1; k < arguments.length; k++){ const b = arguments[k]; for(let i = 0; i < N; i++) if(b[i]) a[i] = 1; } return a; }
  const U = function(){ const m = M(); for(const b of arguments) for(let i = 0; i < N; i++) if(b[i]) m[i] = 1; return m; };
  const and = (a, b) => { const m = M(); for(let i = 0; i < N; i++) m[i] = a[i] & b[i]; return m; };
  const sub = (a, b) => { const m = M(); for(let i = 0; i < N; i++) m[i] = a[i] && !b[i] ? 1 : 0; return m; };
  function sh(a, dx, dy){ const m = M(); for(let y = 0; y < H; y++){ const sy = y - dy; if(sy < 0 || sy >= H) continue; for(let x = 0; x < W; x++){ const sx = x - dx; if(sx >= 0 && sx < W && a[sy * W + sx]) m[y * W + x] = 1; } } return m; }
  const dil = a => U(a, sh(a, 1, 0), sh(a, -1, 0), sh(a, 0, 1), sh(a, 0, -1));
  const dil8 = a => U(dil(a), sh(a, 1, 1), sh(a, -1, -1), sh(a, 1, -1), sh(a, -1, 1));
  const ero = a => sub(a, dil(sub(R(0, 0, W, H), a)));
  const rowsM = (y0, y1) => R(0, y0, W, y1 - y0);
  const colsM = (x0, x1) => R(x0, 0, x1 - x0, H);
  // ---------- 畫筆 ----------
  function Pt(){ this.d = new Uint8ClampedArray(N * 4); this.clip = null; }
  Pt.prototype.set = function(i, c){ if(this.clip && !this.clip[i]) return; const o = i * 4; this.d[o] = c[0]; this.d[o + 1] = c[1]; this.d[o + 2] = c[2]; this.d[o + 3] = 255; };
  Pt.prototype.fill = function(m, c){ c = hx(c); for(let i = 0; i < N; i++) if(m[i]) this.set(i, c); return this; };
  Pt.prototype.tint = function(i, c, t){ if(this.clip && !this.clip[i]) return; c = hx(c); const o = i * 4; for(let k = 0; k < 3; k++) this.d[o + k] = this.d[o + k] + (c[k] - this.d[o + k]) * t; };
  Pt.prototype.px = function(c){ c = hx(c); for(let k = 1; k < arguments.length; k++){ const [x, y] = arguments[k]; if(x >= 0 && x < W && y >= 0 && y < H) this.set((y | 0) * W + (x | 0), c); } return this; };
  Pt.prototype.r = function(x, y, w, h, c){ return this.fill(R(x | 0, y | 0, w | 0, h | 0), c); };
  // 網點漸層：stops＝顏色，y0～y1（ax=1 時用 x）
  Pt.prototype.grad = function(m, stops, a0, a1, ax, steps){ steps = steps || 5; const cache = {};
    for(let y = 0; y < H; y++) for(let x = 0; x < W; x++){ const i = y * W + x; if(!m[i]) continue;
      let t = ((ax ? x : y) - a0) / (a1 - a0); t = Math.max(0, Math.min(.9999, t)); const s = t * (stops.length - 1), k = Math.floor(s), f = s - k;
      const q = f * steps, b = Math.floor(q) + (q - Math.floor(q) > bay(x, y) ? 1 : 0), key = k * 99 + b;
      const c = cache[key] || (cache[key] = hx(mixc(stops[k], stops[Math.min(stops.length - 1, k + 1)], Math.min(1, b / steps))));
      this.set(i, c); } return this; };
  // 平塗＋框線（l）＋右下影子（sd）＋左上亮邊（hi）
  Pt.prototype.ob = function(m, f, l, sd, hi){ if(l) this.fill(sub(dil(m), m), l); this.fill(m, f);
    if(sd) this.fill(sub(m, sh(m, -1, -1)), sd); if(hi) this.fill(and(sub(m, sh(m, 1, 1)), sh(m, -1, -1)), hi); return this; };
  Pt.prototype.line = function(x0, y0, x1, y1, c, w){ return this.fill(T([[x0, y0, w || .6], [x1, y1, w || .6]]), c); };
  Pt.prototype.tw = function(x, y, c, big){ c = c || "#ffffff"; if(TWK && (x * 3 + y + TWK) % 3 === 0) big = !big; this.px(c, [x, y], [x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]); if(big) this.px(c, [x - 2, y], [x + 2, y], [x, y - 2], [x, y + 2]); return this; };
  let TWK = 0;
  Pt.prototype.stars = function(seed, n, y0, y1, x0, x1){ let s = seed; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280; x0 = x0 || 0; x1 = x1 || W;
    for(let k = 0; k < n; k++){ const x = x0 + Math.floor(rnd() * (x1 - x0)), y = y0 + Math.floor(rnd() * (y1 - y0)), r = rnd();
      if((k * 5 + TWK) % 7 === 0) continue;
      if(r < .12) this.tw(x, y, rnd() < .5 ? "#fff6cf" : "#ffffff"); else this.px(r < .5 ? "#ffffff" : r < .8 ? "#ffe9b0" : "#d9ccff", [x, y]); } return this; };
  Pt.prototype.toCanvas = function(k){ k = k || 1; const c = document.createElement("canvas"); c.width = W; c.height = H; c.getContext("2d").putImageData(new ImageData(this.d, W, H), 0, 0);
    if(k === 1) return c; const o = document.createElement("canvas"); o.width = W * k; o.height = H * k; const g = o.getContext("2d"); g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, W * k, H * k); return o; };
  // ---------- 字：數字 5×7（粗），英文字母 3×5（品質牌） ----------
  const D7 = { "0":[" ### ","## ##","## ##","## ##","## ##","## ##"," ### "], "1":["  ## "," ### ","  ## ","  ## ","  ## ","  ## "," ####"], "2":[" ### ","## ##","   ##","  ## "," ##  ","##   ","#####"],
    "3":["#### ","   ##","   ##"," ### ","   ##","   ##","#### "], "4":["   ##","  ###"," # ##","#  ##","#####","   ##","   ##"], "5":["#####","##   ","#### ","   ##","   ##","## ##"," ### "],
    "6":[" ### ","##   ","#### ","## ##","## ##","## ##"," ### "], "7":["#####","   ##","  ## ","  ## "," ##  "," ##  "," ##  "], "8":[" ### ","## ##","## ##"," ### ","## ##","## ##"," ### "],
    "9":[" ### ","## ##","## ##"," ####","   ##","   ##"," ### "], ",":["  ","  ","  ","  ","  ","##"," #"], "/":["   ##","   ##","  ## ","  ## "," ##  "," ##  ","##   "], ":":["  ","##","##","  ","##","##","  "], "+":["     ","  #  ","  #  ","#####","  #  ","  #  ","     "] };
  const F3 = { S:["111","100","111","001","111"], R:["110","101","110","101","101"], N:["101","111","111","111","101"], U:["101","101","101","101","111"], "2":["111","001","111","100","111"], "0":["111","101","101","101","111"], "6":["111","100","111","101","111"] };
  function textM(s, x, y, k){ const m = M(); let cx = x;
    for(const ch of s){ const g = D7[ch]; if(!g){ cx += 3 * k; continue; } const w = g[0].length;
      g.forEach((row, j) => [...row].forEach((t, i) => { if(t === "#") for(let a = 0; a < k; a++) for(let b = 0; b < k; b++){ const X = cx + i * k + a, Y = y + j * k + b; if(X >= 0 && X < W && Y >= 0 && Y < H) m[Y * W + X] = 1; } }));
      cx += (w + 1) * k; } return m; }
  function textW(s, k){ let w = 0; for(const ch of s){ const g = D7[ch]; w += (g ? g[0].length + 1 : 3) * k; } return w - k; }
  // 金色數字：框線＋影子＋上亮下深
  function digits(c, s, cx, y, k, pal){ pal = pal || ["#fff6cf", "#ffd76a", "#e8a93c"]; const w = textW(s, k), m = textM(s, Math.round(cx - w / 2), y, k);
    c.fill(sh(dil8(m), 1, 1), "#14102e"); c.fill(dil8(m), "#14102e"); c.grad(m, pal, y, y + 7 * k - 1); c.fill(and(m, sub(m, sh(m, 0, 1))), "#ffffff"); return w; }
  function tiny(c, s, x, y, col){ let cx = x; for(const ch of s){ const g = F3[ch]; if(g) g.forEach((row, j) => [...row].forEach((t, i) => { if(t === "1") c.px(col, [cx + i, y + j]); })); cx += 4; } }
  // ---------- 品質 ----------
  const QC = { N:["#c8b8a8", "#907c70"], R:["#6cc8a4", "#3c9474"], SR:["#6cb0e8", "#3c78b4"], SSR:["#f0b040", "#c07c20"], UR:["#e878c0", "#a83c90"] };
  const TRIM = { N:["#efe8f4", "#bfb4cc", "#7e7096"], R:["#c8f4dc", "#6cc8a4", "#2e8070"], SR:["#d4ecff", "#6cb0e8", "#3a64b0"], SSR:["#fff0b0", "#ffc84a", "#b8741c"], UR:["#fff0b0", "#ffc84a", "#b8741c"] };
  function badge(c, q){ const w = q.length * 4 + 3, m = R(4, 4, w, 9, 2); c.fill(dil(m), "#14102e"); c.fill(m, QC[q][0]); c.fill(and(m, rowsM(9, 13)), QC[q][1]); c.px(mixc(QC[q][0], "#ffffff", .5), [6, 5], [7, 5]);
    tiny(c, q, 6, 6, "#ffffff"); }
  // ---------- 卡框：深藍星空票卡＋金邊（品質決定邊的顏色）；回傳窗戶的遮罩 ----------
  const OUT = R(2, 3, 100, 139, 7), TAB = R(37, 0, 30, 8, 3), WIN = R(10, 16, 84, 90, 4), PLQ = R(15, 111, 74, 24, 4);
  const SIL = U(OUT, TAB);
  function frame(c, q, scene){
    c.clip = null; c.fill(sub(dil(SIL), SIL), "#14102e");
    c.grad(OUT, ["#3a3c8c", "#2a2c70", "#1e1f52"], 3, 142);
    // 斜格子暗紋
    for(let y = 0; y < H; y++) for(let x = 0; x < W; x++){ const i = y * W + x; if(OUT[i] && (x + y) % 8 === 0 && (x - y + 400) % 8 === 0) c.px("#4a4ca0", [x, y]); }
    const t = TRIM[q], band = sub(ero(OUT), ero(ero(ero(OUT))));
    if(q === "UR"){ const rb = ["#ff9ec8", "#ffd76a", "#9ef0c8", "#9ecbff", "#c9a6ff", "#ff9ec8"];
      c.grad(band, rb, 0, 104, 1, 3); }
    else { c.fill(band, t[1]); c.fill(and(band, sub(band, sh(band, -1, -1))), t[2]); c.fill(and(band, sub(band, sh(band, 1, 1))), t[0]); }
    // 珠子
    for(let x = 12; x < 92; x += 6){ c.px(t[0], [x, 4]); c.px(t[2], [x, 139]); }
    for(let y = 14; y < 134; y += 6){ c.px(t[0], [3, y]); c.px(t[2], [100, y]); }
    // 上面的小牌子 2026
    c.fill(sub(dil(TAB), SIL), "#14102e"); c.ob(and(TAB, rowsM(0, 9)), t[1], null, t[2], t[0]); tiny(c, "2026", 44, 2, "#14102e");
    // 窗戶
    c.fill(dil(dil(WIN)), "#14102e"); c.fill(sub(dil(WIN), WIN), t[1]); c.px(t[0], [10, 15], [11, 15], [9, 16], [9, 17]);
    if(scene){ c.clip = WIN; scene(c); c.clip = null; }
    // 窗戶四角的小星星
    [[10, 16], [93, 16], [10, 105], [93, 105]].forEach(([x, y]) => { const s = ST(x + .5, y + .5, 3.6, .4, 0, 4); c.fill(sub(dil(s), s), "#14102e"); c.fill(s, t[0]); c.px("#ffffff", [x, y]); });
    // 數字牌
    c.fill(dil(dil(PLQ)), "#14102e"); c.fill(sub(dil(PLQ), PLQ), t[1]); c.grad(PLQ, ["#241e58", "#16123a"], 111, 134);
    c.px(t[0], [16, 112], [17, 112], [16, 113]);
    // 下面的小愛心
    [[46, 137], [52, 138], [58, 137]].forEach(([x, y], k) => { const h = HT(x + .5, y + .5, k === 1 ? 2.2 : 1.6); c.fill(h, k === 1 ? "#ff9ec8" : t[0]); });
    badge(c, q);
  }
  function plaque(c, s, pal){ let k = 2; if(textW(s, 2) > 70) k = 1; digits(c, s, 52, k === 2 ? 116 : 119, k, pal); }

  // ---------- 小貓（網站的貓 SVG 轉成像素） ----------
  const CAT = {};
  function loadCat(key, svg){ if(CAT[key]) return Promise.resolve(CAT[key]);
    return new Promise(res => { const vb = (svg.match(/viewBox="([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+)"/) || []).slice(1).map(Number), S = Math.round(vb[2] || 24);
      const im = new Image(); im.onload = () => { try{
          const cv = document.createElement("canvas"); cv.width = S; cv.height = S; const g = cv.getContext("2d"); g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0, S, S);
          const d = g.getImageData(0, 0, S, S).data; let x0 = S, x1 = -1, y0 = S, y1 = -1;
          for(let y = 0; y < S; y++) for(let x = 0; x < S; x++) if(d[(y * S + x) * 4 + 3] > 127){ x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
          const w = x1 - x0 + 1, h = y1 - y0 + 1, px = [];
          for(let y = y0; y <= y1; y++) for(let x = x0; x <= x1; x++){ const o = (y * S + x) * 4; if(d[o + 3] > 127) px.push([x - x0, y - y0, d[o], d[o + 1], d[o + 2]]); }
          res(CAT[key] = { w, h, px }); }catch(e){ res(null); } };
      im.onerror = () => res(null); im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.includes("xmlns") ? svg : svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"')); }); }
  // 貼一隻貓：cx＝中間、by＝腳底，k＝放大倍數；回傳頭頂位置
  function cat(c, key, cx, by, k, flip, fw, fh){ const r = CAT[key]; if(!r) return null; k = k || 2;
    fw = fw || 24 * k; fh = fh || 28 * k;
    if(fw && (r.w * k > fw || r.h * k > fh)) k = Math.min(fw / r.w, fh / r.h);
    if(!r.g){ r.g = {}; for(const p of r.px) r.g[p[1] * r.w + p[0]] = [p[2], p[3], p[4]]; }
    const ow = Math.round(r.w * k), oh = Math.round(r.h * k), x0 = Math.round(cx - ow / 2), y0 = Math.round(by - oh);
    c.fill(E(cx, by, ow * .42, 2.2), "#14102e"); c.fill(E(cx, by - .5, ow * .38, 1.5), mixc("#14102e", "#6a5aa0", .35));
    for(let y = 0; y < oh; y++) for(let x = 0; x < ow; x++){ const sx = Math.min(r.w - 1, Math.floor(x / k)), sy = Math.min(r.h - 1, Math.floor(y / k)), col = r.g[sy * r.w + (flip ? r.w - 1 - sx : sx)];
      const xx = x0 + x, yy = y0 + y; if(col && xx >= 0 && xx < W && yy >= 0 && yy < H) c.set(yy * W + xx, col); }
    return { x:cx, top:y0, w:ow, h:oh }; }
  function crown(c, cx, by){ const m = P([[cx - 6, by], [cx - 6, by - 6], [cx - 3, by - 3], [cx, by - 8], [cx + 3, by - 3], [cx + 6, by - 6], [cx + 6, by]]);
    c.ob(m, "#ffd76a", "#14102e", "#c88a2a", "#fff6cf"); c.px("#ff6b8a", [cx, by - 3]); c.px("#7fd1ff", [cx - 4, by - 2], [cx + 4, by - 2]); c.px("#fff6cf", [cx - 6, by - 7], [cx, by - 9], [cx + 6, by - 7]); }

  // ---------- 小東西 ----------
  function bubble(c, x, y, w, h, tailL, inner){ const b = R(x, y, w, h, 4), t = P(tailL ? [[x + 4, y + h - 1], [x + 9, y + h - 1], [x + 3, y + h + 4]] : [[x + w - 9, y + h - 1], [x + w - 4, y + h - 1], [x + w - 3, y + h + 4]]);
    const m = U(b, t); c.ob(m, "#ffffff", "#5a3b6e", "#f0dcef", null); if(inner) inner(x, y, w, h); }
  function heartS(c, x, y, s, col){ const h = HT(x, y, s); c.ob(h, col || "#ff7aa0", "#7a2848", mixc(col || "#ff7aa0", "#7a2848", .35)); c.px("#ffffff", [Math.round(x - s * .5), Math.round(y - s * .45)]); }
  function env(c, x, y, w, h, seal){ const m = R(x, y, w, h, 1); c.ob(m, "#fff7ec", "#7a5040", "#ecd6bf"); c.fill(T([[x + .5, y + .5, .5], [x + w / 2, y + h * .55, .5], [x + w - .5, y + .5, .5]]), "#c9a48a");
    if(seal) heartS(c, x + w / 2, y + h * .55, 2.4, "#ff5c7c"); }
  function fish(c, cx, cy, s, flip){ const f = flip ? -1 : 1; const body = E(cx, cy, s, s * .45), tail = P([[cx - f * s * .8, cy], [cx - f * s * 1.5, cy - s * .55], [cx - f * s * 1.5, cy + s * .55]]);
    const m = U(body, tail); c.ob(m, "#e8a45a", "#5a3020", "#b86e34", "#ffd59a"); c.px("#2a1810", [Math.round(cx + f * s * .5), Math.round(cy - s * .1)]); for(let k = -1; k <= 1; k++) c.px("#b86e34", [Math.round(cx + k * s * .3), Math.round(cy + s * .1)]); }
  function paw(c, cx, cy, s, col){ col = col || "#ff8fb0"; const pad = E(cx, cy + s * .35, s * .62, s * .5); const toes = [[-.62, -.32], [-.22, -.68], [.22, -.68], [.62, -.32]].map(([a, b]) => E(cx + a * s, cy + b * s, s * .22, s * .27));
    const m = U(pad, ...toes); c.ob(m, col, "#7a2848", mixc(col, "#7a2848", .3), mixc(col, "#ffffff", .5)); }
  function confetti(c, seed, n, y0, y1){ let s = seed; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280; const C = ["#ff7aa0", "#ffd76a", "#7fd1a8", "#7fb8ff", "#c9a6ff"];
    for(let k = 0; k < n; k++){ const x = 10 + Math.floor(rnd() * 84), y = y0 + Math.floor(rnd() * (y1 - y0)), col = C[k % 5]; if(rnd() < .5) c.px(col, [x, y], [x + 1, y]); else c.px(col, [x, y], [x, y + 1]); } }
  function clock(c, cx, cy, r, hr){ const face = E(cx, cy, r, r); c.fill(E(cx + 1, cy + 1, r + 2, r + 2), "#14102e"); c.fill(E(cx, cy, r + 2, r + 2), "#14102e"); c.fill(E(cx, cy, r + 1, r + 1), "#ffc84a"); c.fill(sub(E(cx, cy, r + 1, r + 1), sh(E(cx, cy, r + 1, r + 1), -1, -1)), "#b8741c");
    c.grad(face, ["#fffaf0", "#f4e4cc"], cy - r, cy + r);
    for(let k = 0; k < 12; k++){ const a = k / 12 * Math.PI * 2, x = cx + Math.sin(a) * (r - 2), y = cy - Math.cos(a) * (r - 2); c.px(k % 3 ? "#c9a48a" : "#5a3b2e", [Math.round(x - .5), Math.round(y - .5)]); }
    const ha = (hr % 12) / 12 * Math.PI * 2; c.line(cx, cy, cx + Math.sin(ha) * r * .5, cy - Math.cos(ha) * r * .5, "#5a3b2e", .9); c.line(cx, cy, cx, cy - r * .72, "#ff6b8a", .6); c.px("#14102e", [Math.round(cx - .5), Math.round(cy - .5)]); }

  // ---------- 每張卡的畫面（在窗戶裡，x 10～93、y 16～105） ----------
  const SC = {};
  // 一起傳了幾則訊息：粉紅房間、兩隻（或更多）貓坐在地毯上、對話泡泡飄上去
  SC.msgs = (c, d) => { c.grad(R(0, 0, W, H), ["#ffe0ec", "#ffc6dc", "#f0b0d6"], 16, 92);
    for(let y = 20; y < 84; y += 12) for(let x = 14 + (y % 24 ? 6 : 0); x < 94; x += 12){ c.fill(HT(x + .5, y + .5, 1.5), "#ffd6e6"); }
    c.fill(R(10, 84, 84, 22), "#e6a0c0"); c.fill(R(10, 84, 84, 1), "#c97aa4");
    const rug = E(52, 96, 40, 8); c.ob(rug, "#fff3f7", "#a8507a", "#f6d0e0"); for(let x = 18; x < 88; x += 5) c.px("#ff9ec8", [x, 96]);
    bubble(c, 14, 22, 30, 15, true, (x, y, w, h) => { for(let k = 0; k < 3; k++) c.r(x + 7 + k * 6, y + 6, 3, 3, "#c97aa4"); });
    bubble(c, 58, 28, 30, 16, false, (x, y, w, h) => heartS(c, x + w / 2, y + h / 2 + .5, 4, "#ff6b8a"));
    bubble(c, 36, 44, 24, 12, true, (x, y, w, h) => { c.r(x + 5, y + 4, 14, 1, "#c9a4c0"); c.r(x + 5, y + 7, 10, 1, "#c9a4c0"); });
    heartS(c, 50, 22, 2.4, "#ff8fb0"); heartS(c, 90, 52, 2, "#ff8fb0"); c.tw(26, 44, "#ffffff"); c.tw(84, 20, "#ffffff");
    const ks = d.cats.slice(0, 3), n = ks.length, xs = n === 1 ? [52] : n === 2 ? [32, 72] : [24, 52, 80];
    ks.forEach((k, i) => cat(c, k, xs[i], 98, n > 2 ? 1 : 2, i === 0 && n > 1, n > 2 ? 24 : 40, n > 2 ? 30 : 48)); };
  // 最熱鬧的一天：撕日曆＋彩帶＋氣球
  SC.day = (c, d) => { c.grad(R(0, 0, W, H), ["#fff3c4", "#ffe2b0", "#ffd0c4"], 16, 106); confetti(c, 7, 46, 18, 104);
    [[18, 34, "#ff8fb0"], [86, 28, "#7fb8ff"], [80, 52, "#ffd76a"]].forEach(([x, y, col], k) => { c.fill(T([[x, y + 8, .5], [x + (k ? -2 : 2), y + 22, .5], [x, y + 34, .5]]), "#a07060");
      const b = E(x, y, 6, 7.5); c.ob(b, col, "#5a3b4e", mixc(col, "#5a3b4e", .3), mixc(col, "#ffffff", .55)); c.px(col, [x, y + 8], [x - 1, y + 9], [x + 1, y + 9]); });
    const pg = R(28, 26, 48, 56, 3); c.fill(sh(dil(pg), 2, 2), "#c08a70"); c.ob(pg, "#fffaf0", "#5a3b2e", "#f0e0cc");
    c.fill(and(pg, rowsM(26, 39)), "#ff6b7a"); c.fill(and(pg, rowsM(37, 39)), "#d84a5c"); [38, 66].forEach(x => { c.r(x - 1, 23, 3, 6, "#5a3b2e"); c.r(x, 24, 1, 4, "#c9c0b8"); });
    const ms = String(d.mon); digits(c, ms, 52, 29, 1, ["#ffffff", "#fff0f0", "#ffd6dc"]);
    digits(c, String(d.day), 52, 46, 3, ["#ff8a96", "#e84a5c", "#b02a40"]);
    c.fill(P([[76, 72], [76, 82], [66, 82]]), "#e8d4bc"); c.fill(T([[66, 82, .5], [76, 72, .5]]), "#c9a48a");
    if(d.cats[0]) cat(c, d.cats[0], 22, 108, 2); };
  // 最常聊天的時段：照時間換天空，屋頂上的大時鐘
  SC.time = (c, d) => { const h = d.hr, night = h < 5 || h >= 20, eve = h >= 17 && h < 20, morn = h >= 5 && h < 11;
    const sky = night ? ["#1c1a4a", "#2e2a6e", "#5a3c8c"] : eve ? ["#4a3c8c", "#c86ea0", "#ffb070"] : morn ? ["#9ad4ff", "#c8e8ff", "#ffe0c4"] : ["#6cb8ff", "#9ad4ff", "#d4f0ff"];
    c.grad(R(0, 0, W, H), sky, 16, 92);
    if(night){ c.stars(11, 40, 18, 70, 10, 94); const mo = E(80, 28, 7, 7); c.ob(mo, "#fff3c0", null, "#f0d080", "#ffffff"); c.fill(E(83, 26, 6, 6), sky[0]); }
    else { const su = E(80, 30, 7, 7); c.fill(E(80, 30, 10, 10), mixc(sky[1], "#fff6cf", .5)); c.ob(su, "#ffe27a", "#e8903c", "#ffc84a", "#fffbe0");
      [[22, 30], [60, 22]].forEach(([x, y]) => { const cl = U(E(x, y, 7, 4), E(x - 5, y + 2, 4, 3), E(x + 6, y + 2, 4, 3)); c.ob(cl, "#ffffff", null, "#dcecff"); }); }
    // 房子
    const roofs = [[10, 80, 30, 26], [34, 74, 36, 32], [66, 82, 28, 24]];
    roofs.forEach(([x, y, w, hh], k) => { const body = R(x, y + 8, w, hh), roof = P([[x - 2, y + 9], [x + w / 2, y - 2], [x + w + 2, y + 9]]);
      c.ob(body, night ? "#3a3470" : "#f4dcc0", "#14102e", night ? "#2a2458" : "#e0bf9c"); c.ob(roof, k === 1 ? "#d85a6a" : "#7a62b8", "#14102e", k === 1 ? "#a83c50" : "#584090", k === 1 ? "#ff8a96" : "#9a82d8");
      for(let wx = x + 4; wx < x + w - 4; wx += 9) c.ob(R(wx, y + 13, 5, 6), night ? "#ffd76a" : "#9ad4ff", "#14102e", night ? "#e8a93c" : "#6ca8e8"); });
    clock(c, 52, 50, 15, h);
    if(d.cats[0]) cat(c, d.cats[0], 24, 82, 1); if(d.cats[1]) cat(c, d.cats[1], 82, 90, 1, true); };
  // 小小的心意：大貓掌／情書／貼圖
  SC.heart = (c, d) => { c.grad(R(0, 0, W, H), ["#fff0f6", "#ffd6e8", "#ffc0dc"], 16, 106);
    for(let y = 20; y < 106; y += 8) for(let x = 12 + (y % 16 ? 4 : 0); x < 94; x += 8) c.px("#ffe6f0", [x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]);
    if(d.kind === "letter"){ env(c, 30, 36, 44, 30, true); env(c, 16, 68, 22, 15, true); env(c, 66, 72, 22, 15, true); heartS(c, 26, 28, 3); heartS(c, 82, 32, 2.6); }
    else if(d.kind === "sticker"){ const sb = R(24, 28, 56, 56, 4); c.ob(sb, "#ffffff", "#7a5070", "#f0e0ec"); [[38, 42], [66, 42], [38, 70], [66, 70]].forEach(([x, y], k) => {
        if(k === 0) heartS(c, x, y + 1, 7, "#ff7aa0"); else if(k === 1){ const s = ST(x, y + 1, 8, .45); c.ob(s, "#ffd76a", "#7a5020", "#e8a93c", "#fff6cf"); } else if(k === 2) paw(c, x, y, 8, "#ffb06a"); else fish(c, x + 1, y + 1, 6); }); }
    else { paw(c, 52, 58, 24); c.px("#ffffff", [40, 62], [41, 61]); [[20, 26], [86, 30], [22, 84], [84, 86], [52, 22]].forEach(([x, y], k) => c.tw(x, y, k % 2 ? "#ffffff" : "#fff6cf", k === 4)); }
    if(d.cats[0]) cat(c, d.cats[0], 84, 108, 1); };
  // 最長連續打卡：一半早上一半晚上，下面一排肉球印章
  SC.streak = (c, d) => { const L = P([[0, 0], [104, 0], [0, 110]]); c.grad(R(0, 0, W, H), ["#1c1a4a", "#3a2e7a", "#5a3c8c"], 16, 106); c.clip = and(c.clip, L); c.grad(R(0, 0, W, H), ["#ffd9a8", "#ffe9c8", "#ffc8b8"], 16, 106); c.clip = WIN;
    c.stars(21, 26, 40, 96, 40, 94); const su = E(26, 30, 8, 8); c.fill(E(26, 30, 11, 11), "#fff0c8"); c.ob(su, "#ffe27a", "#e8903c", "#ffc84a", "#fffbe0");
    const mo = E(80, 46, 7, 7); c.ob(mo, "#fff3c0", null, "#f0d080", "#ffffff"); c.fill(E(83, 44, 6, 6), "#2e2a6e");
    const n = 7, on = Math.min(7, d.streak); for(let k = 0; k < n; k++){ const x = 17 + k * 11.5, y = 94; const s = E(x, y, 5, 5); c.ob(s, "#fff7ec", "#5a3b2e", "#ecd6bf");
      if(k < on) paw(c, x, y + .5, 4.2, k % 2 ? "#ff8fb0" : "#ffb06a"); }
    if(d.cats[0]) cat(c, d.cats[0], 52, 84, 2); };
  // 小魚乾：海邊一座小魚乾山
  SC.fish = (c, d) => { c.grad(R(0, 0, W, H), ["#8fe0ff", "#c8f0ff", "#fff0c8"], 16, 96); c.fill(R(0, 66, W, 10), "#5cb8e8"); c.fill(R(0, 66, W, 1), "#ffffff"); for(let x = 12; x < 94; x += 7) c.px("#ffffff", [x, 70], [x + 1, 70]);
    c.grad(R(0, 76, W, 40), ["#ffe0a0", "#f0c070"], 76, 106);
    const pile = [[30, 96], [46, 97], [62, 96], [76, 97], [38, 90], [54, 90], [70, 91], [46, 84], [62, 84], [54, 78]]; pile.forEach(([x, y], k) => fish(c, x, y, 7, k % 2));
    if(d.cats[0]) cat(c, d.cats[0], 54, 74, 2); c.tw(20, 30, "#ffffff", true); c.tw(86, 24, "#ffffff"); };
  // 小窩成立：夜晚亮著燈的小房子
  SC.house = (c, d) => { c.grad(R(0, 0, W, H), ["#1c1a4a", "#2e2a6e", "#6a4a9a"], 16, 90); c.stars(31, 44, 18, 70, 10, 94); const mo = E(78, 28, 8, 8); c.ob(mo, "#fff3c0", null, "#f0d080", "#ffffff"); c.fill(E(81, 26, 7, 7), "#1c1a4a");
    c.fill(E(52, 112, 60, 24), "#3a6a5a"); c.fill(sub(E(52, 112, 60, 24), sh(E(52, 112, 60, 24), 0, 1)), "#5a9a7a");
    const body = R(28, 58, 48, 34), roof = P([[24, 60], [52, 34], [80, 60]]); c.ob(body, "#fff0d8", "#14102e", "#e8cca8"); c.ob(roof, "#d85a6a", "#14102e", "#a83c50", "#ff8a96");
    c.fill(E(52, 75, 16, 12), "#ffe9a0"); c.ob(R(34, 66, 12, 11, 2), "#ffd76a", "#14102e", "#e8a93c"); c.r(39, 66, 1, 11, "#14102e"); c.r(34, 71, 12, 1, "#14102e");
    c.ob(R(56, 70, 12, 22, 2), "#a8704a", "#14102e", "#7a4a30"); c.px("#ffd76a", [65, 81]); c.ob(R(64, 40, 6, 12), "#c9a48a", "#14102e", "#a07a60");
    heartS(c, 52, 50, 3, "#ffd76a"); if(d.cats[0]) cat(c, d.cats[0], 22, 100, 1); if(d.cats[1]) cat(c, d.cats[1], 84, 100, 1, true); };
  // 收集的小貓：三層木架子
  SC.shelf = (c, d) => { c.grad(R(0, 0, W, H), ["#fff3dc", "#ffe6c4"], 16, 106); for(let y = 18; y < 106; y += 6) c.fill(R(10, y, 84, 1), "#fbe4c4");
    const ys = [44, 72, 100]; ys.forEach(y => { c.ob(R(12, y, 80, 4), "#c8885a", "#5a3020", "#9a5e38", "#e8a878"); });
    const ks = d.cats.slice(0, 12); ks.forEach((k, i) => { const row = Math.floor(i / 4), col = i % 4; cat(c, k, 22 + col * 20, ys[row], 1, false, 19, 24); }); };
  // 年度稱號（UR）：金色光芒＋極光＋全家戴皇冠
  SC.award = (c, d) => { const t = d.t || 0; c.grad(R(0, 0, W, H), ["#2a1e6a", "#6a3a9a", "#ff9ec8"], 16, 106);
    for(let y = 16; y < 106; y++) for(let x = 10; x < 94; x++){ const a = Math.atan2(y - 60, x - 52) + t * Math.PI * 2 / 12; if(((a / (Math.PI * 2) * 16 + 16) % 2) < 1) c.tint(y * W + x, "#ffe9a0", .28); }
    c.fill(E(52, 60, 24, 24), mixc("#ffd76a", "#ff9ec8", .3)); c.grad(E(52, 60, 20, 20), ["#fff6cf", "#ffd76a"], 40, 80);
    const rb = ["#ff9ec8", "#ffd76a", "#9ef0c8", "#9ecbff", "#c9a6ff"]; rb.forEach((col, k) => c.fill(T([[8, 30 + k * 2, .8], [40, 22 + k * 2, .8], [70, 28 + k * 2, .8], [98, 20 + k * 2, .8]]), col));
    c.stars(41 + Math.floor(t * 3), 26, 18, 50, 10, 94);
    const pod = R(18, 92, 68, 12, 3); c.ob(pod, "#ffd76a", "#14102e", "#c88a2a", "#fff6cf"); c.fill(R(18, 97, 68, 2), "#ff6b8a");
    const ks = d.cats.slice(0, 5), n = ks.length, k2 = n > 2 ? 1 : 2, gap = n > 3 ? 16 : n > 2 ? 22 : n > 1 ? 46 : 0, x0 = 52 - (n - 1) * gap / 2;
    ks.forEach((k, i) => { const r = cat(c, k, x0 + i * gap, 93, k2, i < n / 2 - .5, n > 2 ? 18 : 40, n > 2 ? 26 : 50); if(r) crown(c, Math.round(r.x), r.top + 1); });
    [[18, 24], [86, 40], [26, 70], [80, 76]].forEach(([x, y], k) => c.tw(x, y, "#ffffff", (k + Math.floor(t * 4)) % 2 === 0)); };

  // 開場：夜空、大月亮、2026、大家坐在山坡上
  SC.open = (c, d) => { c.grad(R(0, 0, W, H), ["#141238", "#2a2464", "#5a3c8c", "#9a5aa0"], 16, 106); c.stars(3, 60, 18, 80, 10, 94);
    const mo = E(82, 50, 8, 8); c.fill(E(82, 50, 11, 11), "#3a3070"); c.ob(mo, "#fff3c0", null, "#f0d080", "#ffffff"); c.px("#f0d080", [79, 48], [80, 48], [84, 53], [85, 52]);
    digits(c, "2026", 52, 22, 2, ["#fff6cf", "#ffd76a", "#e8a93c"]);
    const hill = E(52, 118, 62, 26); c.fill(hill, "#2e4a6e"); c.fill(and(hill, sub(hill, sh(hill, 0, 1))), "#5a7aa8"); for(let x = 14; x < 92; x += 9) c.px("#7a9ac8", [x, 98 + (x % 3)]);
    const ks = d.cats.slice(0, 4), n = ks.length, gap = n > 2 ? 18 : 30, x0 = 52 - (n - 1) * gap / 2;
    ks.forEach((k, i) => cat(c, k, x0 + i * gap, 96 + Math.abs(i - (n - 1) / 2) * 2, n > 2 ? 1 : 2, i < n / 2 - .5));
    [[16, 62], [88, 60], [30, 44]].forEach(([x, y]) => c.tw(x, y, "#fff6cf", true)); };
  // 一起的晚上：屋頂上兩隻貓靠在一起看月亮
  SC.together = (c, d) => { c.grad(R(0, 0, W, H), ["#0e0c30", "#24205e", "#4a3a86", "#8a5aa0"], 16, 106); c.stars(17, 70, 18, 74, 10, 94);
    const mo = E(52, 42, 17, 17); c.fill(E(52, 42, 23, 23), "#2e2a6e"); c.fill(E(52, 42, 20, 20), "#3e3888"); c.ob(mo, "#fff3c0", null, "#f0d080", "#ffffff"); c.px("#f0d080", [46, 36], [47, 36], [57, 46], [58, 47], [55, 34]);
    const roof = P([[0, 106], [0, 88], [52, 78], [104, 88], [104, 106]]); c.fill(roof, "#3a2a4e"); c.fill(and(roof, sub(roof, sh(roof, 0, 1))), "#7a5a8a"); for(let x = 4; x < 100; x += 8) c.fill(and(roof, R(x, 84, 1, 22)), "#2e2240");
    const ks = d.cats.slice(0, 4), n = ks.length, gap = n > 2 ? 17 : 32, x0 = 52 - (n - 1) * gap / 2;
    ks.forEach((k, i) => cat(c, k, x0 + i * gap, 84 - Math.abs(i - (n - 1) / 2) * 1.5, n > 2 ? 1 : 2, i < n / 2 - .5));
    heartS(c, 52, 58 - (d.t > .5 ? 1 : 0), 3, "#ff8fb0"); [[18, 30], [86, 28], [24, 60], [84, 62]].forEach(([x, y]) => c.tw(x, y, "#fff6cf", true)); };
  // 對決：兩個人拔河（3 人以上＝頒獎台）
  SC.vs = (c, d) => { const t = d.t || 0, ks = d.cats.slice(0, 5), n = ks.length;
    if(n <= 2){ const lm = R(0, 0, 52, H), rm = R(52, 0, 52, H), cl = c.clip;
      c.clip = and(cl, lm); c.grad(R(0, 0, W, H), ["#ffd0e0", "#ffb0cc", "#f08ab4"], 16, 92); c.clip = and(cl, rm); c.grad(R(0, 0, W, H), ["#cce4ff", "#a8ccff", "#86a8f0"], 16, 92); c.clip = cl;
      for(let y = 20; y < 90; y += 10) for(let x = 14; x < 94; x += 10) c.px("#ffffff", [x + (y % 20 ? 5 : 0), y]);
      const bolt = P([[55, 18], [47, 40], [53, 40], [46, 62], [60, 34], [54, 34], [60, 18]]); c.ob(bolt, "#ffe27a", "#14102e", "#e8a93c", "#fffbe0");
      c.fill(R(0, 90, W, 20), "#8a5a4a"); c.fill(R(0, 90, W, 2), "#c08a6a"); for(let x = 12; x < 94; x += 10) c.r(x, 94, 6, 1, "#6a4038");
      const sh2 = d.share == null ? .5 : d.share, kx = Math.round(52 - (sh2 - .5) * 36 + Math.sin(t * Math.PI * 4) * 1.5);
      c.fill(T([[30, 82, .9], [kx, 83, .9], [74, 82, .9]]), "#e8c890"); c.fill(T([[30, 81, .4], [74, 81, .4]]), "#fff0c8");
      c.ob(R(kx - 2, 79, 5, 8, 1), "#ff5a7a", "#14102e", "#c83a5a"); c.fill(R(52, 88, 1, 3), "#ffffff");
      const xs = n === 1 ? [52] : [26, 78];
      ks.forEach((k, i) => { const lean = i === 0 ? -1 : 1, win = d.win === i; if(win){ const cone = P([[xs[i] - 4, 16], [xs[i] + 4, 16], [xs[i] + 16, 92], [xs[i] - 16, 92]]); for(let y = 16; y < 92; y++) for(let x = 10; x < 94; x++){ const j = y * W + x; if(cone[j] && (x + y) % 2) c.tint(j, "#fffbe0", .45); } }
        const r = cat(c, k, xs[i] + (win ? 0 : lean * 2), 92, 2, i === 0, 36, 46); if(r && win){ crown(c, Math.round(r.x), r.top + 1); c.tw(xs[i] - 14, r.top + 4, "#ffffff", TWK % 2 === 0); c.tw(xs[i] + 14, r.top + 10, "#ffffff", TWK % 2 === 1); } });
      return; }
    c.grad(R(0, 0, W, H), ["#2a1e5a", "#5a3a8a", "#a05a9a"], 16, 106); c.stars(13, 30, 18, 60, 10, 94);
    const H3 = [26, 18, 12, 8, 6], order = n === 3 ? [1, 0, 2] : n === 4 ? [3, 1, 0, 2] : [3, 1, 0, 2, 4], bw = Math.floor(80 / n);
    order.forEach((rk, slot) => { const x = 12 + slot * bw, h = H3[rk], blk = R(x, 104 - h, bw - 1, h); c.ob(blk, rk ? "#c9a6ff" : "#ffd76a", "#14102e", rk ? "#9a7ad8" : "#c88a2a", rk ? "#ece0ff" : "#fff6cf");
      if(rk < 3) digits(c, String(rk + 1), x + bw / 2, 104 - h + 3, 1, ["#ffffff", "#fff6cf", "#14102e"]);
      const r = cat(c, ks[rk], x + bw / 2, 104 - h, 1, slot < n / 2 - .5, bw - 2, 26); if(r && rk === 0) crown(c, Math.round(r.x), r.top + 1); });
    [[20, 24], [84, 30]].forEach(([x, y], k) => c.tw(x, y, "#fff6cf", (TWK + k) % 2 === 0)); };
  // 口頭禪：兩隻貓面對面，頭上的泡泡在冒點點
  SC.words = (c, d) => { const t = d.t || 0, ks = d.cats.slice(0, 4), n = ks.length;
    c.grad(R(0, 0, W, H), ["#e0f0ff", "#c8e0ff", "#b0ccf0"], 16, 88); for(let y = 20; y < 86; y += 8) c.fill(R(10, y, 84, 1), "#d4e6fa");
    const win = R(38, 22, 28, 22, 2); c.ob(win, "#2a3a7a", "#5a3b2e", "#1e2a5e"); c.stars(5, 6, 23, 43, 39, 65); c.r(51, 22, 1, 22, "#5a3b2e"); c.r(38, 32, 28, 1, "#5a3b2e");
    c.fill(R(10, 86, 84, 20), "#9ab0d8"); c.fill(R(10, 86, 84, 1), "#7a90c0"); const rug = E(52, 96, 38, 7); c.ob(rug, "#fff3f7", "#7a6aa8", "#e8e0f6");
    const xs = n === 1 ? [52] : n === 2 ? [26, 78] : n === 3 ? [22, 52, 82] : [19, 41, 63, 85], k2 = n > 2 ? 1 : 2;
    ks.forEach((k, i) => { const r = cat(c, k, xs[i], 98, k2, i < n / 2 - .5, n > 2 ? 22 : 36, n > 2 ? 28 : 44); if(!r) return;
      const bw = n > 3 ? 15 : n > 2 ? 18 : 26, bh = n > 2 ? 11 : 14, bx = Math.round(Math.min(92 - bw, Math.max(12, xs[i] - bw / 2 + (n > 3 ? 0 : i < n / 2 - .5 ? 4 : -4)))), by = Math.max(18, r.top - bh - 6 - (n > 3 && i % 2 ? 13 : 0)), ph = (t * 2 + i * .5) % 1;
      bubble(c, bx, by, bw, bh, i < n / 2 - .5, (x, y, w, h) => { const dots = Math.floor(ph * 4); for(let q = 0; q < 3; q++) if(q < dots) c.r(Math.round(x + w / 2 - 5 + q * 4), Math.round(y + h / 2 - 1), 2, 2, "#5a6aa8"); if(dots === 0) heartS(c, x + w / 2, y + h / 2 + .5, 2.5, "#ff7aa0"); }); }); };
  // 各自的稱號：小舞台，每隻貓頭上一顆星星勳章
  SC.roles = (c, d) => { const ks = d.cats.slice(0, 5), n = ks.length;
    c.grad(R(0, 0, W, H), ["#3a1e3e", "#6a2a4e", "#9a3a5a"], 16, 90);
    for(let y = 16; y < 92; y++) for(let x = 10; x < 94; x++){ const a = Math.abs(x - 52) / ((y - 10) * .55 + 1); if(a < 1 && (x + y) % 2) c.tint(y * W + x, "#ffe9b0", .3); }
    [[10, 22], [80, 94]].forEach(([x0, x1]) => { const cur = R(x0, 16, x1 - x0, 76); c.grad(cur, ["#d8304a", "#a01e38"], 16, 92); for(let x = x0 + 2; x < x1; x += 4) c.r(x, 16, 1, 76, "#7a1428"); });
    c.fill(R(10, 16, 84, 6), "#d8304a"); for(let x = 10; x < 94; x += 6) c.fill(E(x + 3, 22, 3, 2), "#a01e38"); c.r(10, 16, 84, 1, "#ffd76a");
    c.fill(R(10, 92, 84, 14), "#8a5a3a"); c.fill(R(10, 92, 84, 2), "#ffd76a"); for(let x = 14; x < 94; x += 9) c.r(x, 97, 5, 1, "#6a4028");
    const gap = n > 3 ? 15 : n > 2 ? 20 : n > 1 ? 30 : 0, x0 = 52 - (n - 1) * gap / 2, k2 = n > 2 ? 1 : 2;
    ks.forEach((k, i) => { const r = cat(c, k, x0 + i * gap, 93, k2, i < n / 2 - .5, n > 2 ? 15 : 28, n > 2 ? 26 : 40); if(!r) return;
      const sy = r.top - 6, s = ST(r.x, sy, n > 2 ? 4 : 5, .45);       c.ob(s, "#ffd76a", "#14102e", "#e8a93c", "#fff6cf"); c.tw(r.x + 7, sy - 2, "#ffffff", (TWK + i) % 2 === 0); }); };
  // 結尾：屋頂上一起看 2027 的煙火
  SC.end = (c, d) => { const t = d.t || 0; c.grad(R(0, 0, W, H), ["#0e0c30", "#24205e", "#4a3a86", "#8a5aa0"], 16, 106); c.stars(29, 50, 18, 70, 10, 94);
    const FW = [[28, 38, 0, "#ff8fb0"], [74, 32, .33, "#ffd76a"], [52, 50, .66, "#9ef0c8"], [86, 56, .5, "#9ecbff"], [18, 60, .15, "#c9a6ff"]];
    FW.forEach(([x, y, o, col]) => { const p = (t * 1.5 + o) % 1; if(p < .12){ c.r(x, Math.round(y + 30 - p / .12 * 30), 1, 3, "#fff6cf"); return; } const q = (p - .12) / .88, rr = 2 + q * 11; if(q > .85) return;
      for(let k = 0; k < 12; k++){ const a = k / 12 * Math.PI * 2, px = Math.round(x + Math.sin(a) * rr), py = Math.round(y - Math.cos(a) * rr + q * q * 4); c.px(q > .6 ? mixc(col, "#24205e", .5) : col, [px, py]); if(q < .5) c.px("#ffffff", [Math.round(x + Math.sin(a) * rr * .6), Math.round(y - Math.cos(a) * rr * .6)]); } });
    digits(c, "2027", 52, 20, 2, ["#fff6cf", "#ffd76a", "#e8a93c"]);
    const roof = P([[0, 106], [0, 90], [52, 80], [104, 90], [104, 106]]); c.fill(roof, "#3a2a4e"); c.fill(and(roof, sub(roof, sh(roof, 0, 1))), "#7a5a8a"); for(let x = 4; x < 100; x += 8) c.fill(and(roof, R(x, 86, 1, 22)), "#2e2240");
    const ks = d.cats.slice(0, 4), n = ks.length, gap = n > 2 ? 17 : 26, x0 = 52 - (n - 1) * gap / 2;
    ks.forEach((k, i) => cat(c, k, x0 + i * gap, 86 - Math.abs(i - (n - 1) / 2) * 1.5, n > 2 ? 1 : 2, i < n / 2 - .5, n > 2 ? 16 : 30, n > 2 ? 26 : 40));
    if(n > 1) heartS(c, 52, 62 - (t * 4 % 2 > 1 ? 1 : 0), 3, "#ff8fb0"); };
  // 分享圖用：一隻貓的小畫布
  function catCv(key, k){ const r = CAT[key]; if(!r) return null; k = k || 4; const cv = document.createElement("canvas"); cv.width = r.w * k; cv.height = r.h * k; const g = cv.getContext("2d");
    for(const p of r.px){ g.fillStyle = `rgb(${p[2]},${p[3]},${p[4]})`; g.fillRect(p[0] * k, p[1] * k, k, k); } return cv; }
  const WINF = R(10, 16, 84, 90);
  // 只畫畫面（沒有卡框），t＝0～1 循環
  function scene(o, t){ t = t || 0; TWK = Math.floor(t * 16); const c = new Pt(); c.clip = WINF; c.fill(WINF, "#000000"); SC[o.sc](c, Object.assign({ t }, o.d)); c.clip = null; TWK = 0;
    const cv = document.createElement("canvas"); cv.width = 84; cv.height = 90; cv.getContext("2d").putImageData(new ImageData(c.d, W, H), -10, -16); return cv; }

  // ---------- 一張卡 ----------
  function draw(o, t){ const c = new Pt(); frame(c, o.q, cc => SC[o.sc](cc, Object.assign({ t:t || 0 }, o.d)));
    if(o.sc === "award") plaque(c, "2026", ["#fff6cf", "#ff9ec8", "#c9a6ff"]); else plaque(c, o.num); return c; }
  // 卡背
  function back(){ const c = new Pt(); c.fill(sub(dil(SIL), SIL), "#14102e"); c.grad(OUT, ["#3a3c8c", "#2a2c70", "#1e1f52"], 3, 142); const band = sub(ero(OUT), ero(ero(ero(OUT)))); c.fill(band, "#ffc84a"); c.fill(and(band, sub(band, sh(band, -1, -1))), "#b8741c"); c.fill(and(band, sub(band, sh(band, 1, 1))), "#fff0b0");
    c.fill(sub(dil(TAB), SIL), "#14102e"); c.ob(and(TAB, rowsM(0, 9)), "#ffc84a", null, "#b8741c", "#fff0b0"); tiny(c, "2026", 44, 2, "#14102e");
    for(let y = 10; y < 136; y += 8) for(let x = 10 + (y % 16 ? 4 : 0); x < 96; x += 8){ const s = ST(x + .5, y + .5, 2, .4, 0, 4); c.fill(s, "#4a4ca8"); }
    const med = E(52, 72, 28, 28); c.fill(dil(dil(med)), "#14102e"); c.fill(dil(med), "#ffc84a"); c.grad(med, ["#2e2a6e", "#4a3c8c"], 44, 100); c.stars(5, 30, 46, 98, 26, 78);
    const mo = E(52, 64, 11, 11); c.ob(mo, "#fff3c0", null, "#f0d080", "#ffffff"); c.fill(E(57, 61, 10, 10), "#3a3478");
    digits(c, "2026", 52, 82, 1, ["#fff6cf", "#ffd76a", "#e8a93c"]); for(let k = 0; k < 12; k++){ const a = k / 12 * Math.PI * 2; c.px("#fff0b0", [Math.round(52 + Math.sin(a) * 31), Math.round(72 - Math.cos(a) * 31)]); }
    return c; }
  // 卡包（緞面＋上下鋸齒封口）：top＝撕開的那段
  function pack(){ const c = new Pt(); const body = R(8, 10, 88, 124, 3), crimpT = R(6, 4, 92, 12, 2), crimpB = R(6, 128, 92, 12, 2), all = U(body, crimpT, crimpB);
    c.fill(sub(dil(all), all), "#14102e"); c.grad(body, ["#4a3c9c", "#2e2a7a", "#22205a"], 10, 134, 0, 7);
    for(let x = 12; x < 94; x += 1){ const v = Math.sin(x * .25) * .5 + .5; if(v > .82) c.fill(and(body, colsM(x, x + 1)), "#5a4cb0"); }
    [crimpT, crimpB].forEach(m => { c.fill(m, "#ffc84a"); for(let x = 6; x < 98; x += 3) c.fill(and(m, colsM(x, x + 1)), "#e8a93c"); c.fill(and(m, sub(m, sh(m, 0, -1))), "#b8741c"); c.fill(and(m, sub(m, sh(m, 0, 1))), "#fff0b0"); });
    for(let x = 7; x < 98; x += 4){ c.px("#14102e", [x, 3]); c.px("#14102e", [x, 140]); }
    // 撕開線
    for(let x = 10; x < 94; x += 4) c.px("#fff0b0", [x, 22], [x + 1, 22]);
    const med = E(52, 70, 30, 30); c.fill(dil(dil(med)), "#14102e"); c.fill(dil(med), "#ffc84a"); c.grad(med, ["#1c1a4a", "#3a2e7a", "#6a4a9a"], 40, 100); c.stars(9, 38, 42, 100, 24, 80);
    const mo = E(64, 56, 7, 7); c.ob(mo, "#fff3c0", null, "#f0d080", "#ffffff"); c.fill(E(67, 54, 6, 6), "#2a2464");
    digits(c, "2026", 52, 76, 2, ["#fff6cf", "#ffd76a", "#e8a93c"]);
    const rib = P([[14, 108], [90, 108], [86, 114], [90, 120], [14, 120], [18, 114]]); c.ob(rib, "#ff7a96", "#14102e", "#d04a6a", "#ffb0c0"); [30, 52, 74].forEach(x => heartS(c, x, 114, 2, "#fff0f4"));
    [[20, 34], [84, 38], [18, 96], [86, 100]].forEach(([x, y]) => c.tw(x, y, "#fff6cf", true));
    return c; }

  window.RecapArt = { W, H, loadCat, catCv, draw, back, pack, mixc, scene };
})();
