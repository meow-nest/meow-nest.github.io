/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ */
// 冬季喵喵（12/25～2/28 限定）：每個人自己畫毛色和圍巾，圍著圍巾、流一點鼻水、臉頰紅紅的
// 貓的代號是 wt＋自己 uid 前 8 碼＋-＋版本（例如 wt3fa29c1d-5），畫的內容存在伺服器（wt_get 拿）。
// 設計字串：1|樣式4碼|調色盤(6碼×N)|毛色RLE|圍巾RLE|垂下來那條RLE
//   樣式：粗細 t(0 細 1 一般 2 厚)、垂下來 h(0 沒有 1 左 2 右 3 兩邊)、長度 l(0 短 1 長)、包住嘴巴 m(0/1)
//   RLE：每一段＝顏色序號(0～f)＋長度(36 進位 1 碼)
const Winter = (function(){
  const RE = /^wt([0-9a-f]{8})-([0-9a-z]{1,5})$/;
  const isWt = c => RE.test(c || "");
  const MAXP = 16, BW = 17, BH = 5, TW = 3, TH = 5;
  // 可以畫的毛：坐著的貓裡面 Y／S／D／W 的格子（照順序）
  const CELLS = []; sit.forEach((r, y) => [...r].forEach((c, x) => { if("YSDW".includes(c)) CELLS.push([x, y]); }));
  const CIDX = {}; CELLS.forEach(([x, y], i) => { CIDX[x + "," + y] = i; });
  const hex6 = s => /^[0-9a-f]{6}$/.test(s);
  const cl = h => "#" + h;
  function lum(h){ const n = parseInt(h, 16); return (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; }
  function mix(a, b, t){ const A = parseInt(a, 16), B = parseInt(b, 16); const f = s => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t);
    return [f(16), f(8), f(0)].map(v => v.toString(16).padStart(2, "0")).join(""); }
  // ---- 預設的毛色（從原本的貓抄）----
  function coatFrom(base){
    const p = PAL[base] || PAL.orange; let rows = base === "black" || base === "calico" ? plain(sit) : sit;
    if(base === "white" || base === "calico") rows = calicoize(rows);
    const pal = [], idx = h => { h = h.replace("#", "").toLowerCase(); let i = pal.indexOf(h); if(i < 0){ pal.push(h); i = pal.length - 1; } return i; };
    const cells = CELLS.map(([x, y]) => idx(p[rows[y][x]] || p.Y));
    return { pal, cells };
  }
  const COATS = { orange: "橘貓", white: "白貓", calico: "三花", black: "黑貓", gray: "灰貓" };
  // ---- 預設的圍巾 ----
  const SCARVES = [
    ["e24a4a", "fff4e8"], ["3f9a5c", "f04f4f"], ["4f7fd6", "ffffff"], ["f2c23a", "7a4fd0"], ["f58fb0", "ffffff"], ["3d4f8f", "e2c56a"],
  ];
  function scarfCells(a, b, kind){   // kind：0 直條紋 1 橫條紋 2 格子
    const band = [], tail = [];
    for(let y = 0; y < BH; y++) for(let x = 0; x < BW; x++) band.push(kind === 0 ? (x % 3 === 1 ? b : a) : kind === 1 ? (y % 2 ? b : a) : ((x % 4 < 2) !== (y % 2 === 1) ? a : b));
    for(let y = 0; y < TH; y++) for(let x = 0; x < TW; x++) tail.push(kind === 2 ? ((x + y) % 2 ? b : a) : (y % 2 ? b : a));
    return { band, tail };
  }
  function makeDesign(base, sc, kind, opt){
    const c = coatFrom(base || "orange"), pal = c.pal.slice();
    const s = SCARVES[sc || 0] || SCARVES[0], ia = pal.length, ib = pal.length + 1; pal.push(s[0], s[1]);
    const sf = scarfCells(ia, ib, kind || 0);
    return { o: Object.assign({ t: 1, h: 1, l: 0, m: 0 }, opt || {}), pal, coat: c.cells, band: sf.band, tail: sf.tail };
  }
  const DEF = makeDesign("orange", 0, 0);
  // ---- 存成字串／讀回來 ----
  function rle(a){ let s = "", i = 0; while(i < a.length){ let n = 1; while(i + n < a.length && a[i + n] === a[i] && n < 35) n++; s += a[i].toString(16) + n.toString(36); i += n; } return s; }
  function unrle(s, len, max){ const out = []; if(!/^([0-9a-f][1-9a-z])*$/.test(s)) return null;
    for(let i = 0; i < s.length; i += 2){ const v = parseInt(s[i], 16), n = parseInt(s[i + 1], 36); if(v >= max) return null; for(let k = 0; k < n; k++) out.push(v); }
    return out.length === len ? out : null; }
  function encode(d){ const o = d.o; return ["1", "" + o.t + o.h + o.l + o.m, d.pal.join(""), rle(d.coat), rle(d.band), rle(d.tail)].join("|"); }
  function decode(s){
    if(typeof s !== "string" || s.length > 1500) return null;
    const p = s.split("|"); if(p.length !== 6 || p[0] !== "1" || !/^[0-2][0-3][01][01]$/.test(p[1]) || p[2].length % 6 || p[2].length > MAXP * 6 || !p[2].length) return null;
    const pal = p[2].match(/.{6}/g); if(!pal.every(hex6)) return null;
    const coat = unrle(p[3], CELLS.length, pal.length), band = unrle(p[4], BW * BH, pal.length), tail = unrle(p[5], TW * TH, pal.length);
    if(!coat || !band || !tail) return null;
    return { o: { t: +p[1][0], h: +p[1][1], l: +p[1][2], m: +p[1][3] }, pal, coat, band, tail };
  }
  // ---- 伺服器上的設計：uid8 → {d, v} ----
  const DES = {}, want = new Set(); let loader = null, tmr = 0;
  function need(u8){ if(DES[u8] || want.has(u8) || !loader) return; want.add(u8); clearTimeout(tmr); tmr = setTimeout(flush, 60); }
  async function flush(){ const ids = [...want].filter(u => !DES[u]); if(!ids.length) return;
    let r = null; try{ r = await loader(ids); }catch(e){}
    let got = 0;
    ids.forEach(u => { const s = r && typeof r === "object" ? r[u] : null, d = decode(s); if(d){ DES[u] = { d }; got++; } else DES[u] = { d: null }; want.delete(u); });
    if(got) try{ window.dispatchEvent(new Event("wtload")); }catch(e){} }
  function put(u8, d){ DES[u8] = { d }; Object.keys(cache).forEach(k => { if(k.indexOf(u8) >= 0) delete cache[k]; }); }
  function designOf(c){ const m = RE.exec(c || ""); if(!m) return { d: DEF, ok: true }; const e = DES[m[1]]; if(e) return { d: e.d || DEF, ok: true }; need(m[1]); return { d: DEF, ok: false }; }
  // ---- 畫 ----
  const cache = {};
  function colorsOf(d){
    const cnt = {}; d.coat.forEach(i => { cnt[i] = (cnt[i] || 0) + 1; });
    const ord = Object.keys(cnt).map(Number).sort((a, b) => cnt[b] - cnt[a]);
    const main = ord[0] ?? 0, sec = ord[1] ?? main, belly = d.coat[CIDX["10,14"]] ?? main;
    const head = d.pal[d.coat[CIDX["8,7"]] ?? main], dark = lum(head) < 0.35;   // 臉（眼睛旁邊）的顏色：臉紅、眼睛顏色看它
    return { main, belly, sec, head, dark };
  }
  function palFor(d, k){
    const p = {}; d.pal.forEach((h, i) => { p[i.toString(16)] = cl(h); });
    const dark = k.dark, base = dark ? PAL.black : PAL.orange;
    Object.assign(p, { O: dark ? "#1d1a22" : lum(k.head) > 0.8 ? "#5b5566" : "#5a3b2e", E: base.E, H: base.H, P: base.P, N: "#e8798a", M: dark ? "#9a92a8" : "#5a3b2e",
      K: "#ec5f7e", T: "#7fc4ff", V: "#cdeeff", X: "#ffffff" });
    p.R = cl(mix(k.head, "ff6f8e", 0.62)); p.r = cl(mix(k.head, "ff6f8e", 0.3));   // 臉頰：中間紅一點，旁邊淡淡的
    return p;
  }
  // 坐著（含揮手）：毛色照畫的、圍巾照樣式
  function sitRows(d, kind, k){
    const face = kind === "wave" ? "happy" : ["normal","happy","sleep","love","angry","cry","surprised"].includes(kind) ? kind : "normal";
    const base = setEyes(sit, face), g = base.map(r => [...r.padEnd(24, ".")]);
    const P = (x, y, c) => { if(g[y] && g[y][x] !== undefined) g[y][x] = c; };
    const at = (x, y) => g[y] && g[y][x];
    // 毛
    for(let y = 0; y < g.length; y++) for(let x = 0; x < g[y].length; x++){
      const i = CIDX[x + "," + y], c = g[y][x];
      if(i !== undefined && "YSDW".includes(c)) g[y][x] = d.coat[i].toString(16);
      else if("YSDW".includes(c)){   // 眼睛旁邊被改成 Y 的格子：用同一排左邊的毛色
        let xx = x - 1; while(xx >= 0 && CIDX[xx + "," + y] === undefined) xx--; g[y][x] = (xx >= 0 ? d.coat[CIDX[xx + "," + y]] : k.main).toString(16); }
    }
    // 臉頰
    for(const x of [3, 4, 16, 17]) if(at(x, 8) === "B") P(x, 8, "R");
    for(const x of [2, 18]) if(at(x, 8) !== "O" && at(x, 8) !== ".") P(x, 8, "r");
    for(const x of [3, 4, 16, 17]) P(x, 9, "r");
    // 鼻水（小小一滴，會被吸回去；包住嘴巴時沒有）
    if(!d.o.m && face !== "sleep") P(12, 9, "V");
    // 圍巾
    const rows = d.o.m ? [9, 10, 11, 12, 13] : [[11, 12], [11, 12, 13], [10, 11, 12, 13]][d.o.t];
    rows.forEach((y, r) => { for(let x = 2; x <= 18; x++) P(x, y, d.band[r * BW + (x - 2)].toString(16)); P(1, y, "O"); P(19, y, "O"); });
    const top = rows[0], bot = rows[rows.length - 1];
    for(let x = 1; x <= 19; x++){ if(at(x, top - 1) === "." ) P(x, top - 1, "O"); if(at(x, bot + 1) === ".") P(x, bot + 1, "O"); }
    // 垂下來那條
    const tl = d.o.l ? 5 : 3, sides = [[], [4], [14], [4, 14]][d.o.h];
    sides.forEach(x0 => { for(let r = 0; r < tl; r++){ const y = bot + 1 + r; P(x0 - 1, y, "O"); P(x0 + TW, y, "O");
        for(let x = 0; x < TW; x++) P(x0 + x, y, d.tail[r * TW + x].toString(16)); }
      const fy = bot + 1 + tl; P(x0, fy, d.tail[(tl - 1) * TW].toString(16)); P(x0 + 2, fy, d.tail[(tl - 1) * TW + 2].toString(16)); });
    let out = g.map(a => a.join(""));
    if(kind === "wave"){ out = wave(out).map(r => r.replace(/Y/g, k.main.toString(16)).replace(/W/g, k.belly.toString(16))); }
    return out;
  }
  // 趴著／捲著：用主要的毛色，圍巾用畫的第一排
  function lieRows(d, kind, k){
    const src = kind === "loaf" ? LOAF : CURL;
    const g = src.map(r => [...r.padEnd(26, ".")]);
    const m = k.main.toString(16), s = k.sec.toString(16), w = k.belly.toString(16);
    for(const row of g) for(let x = 0; x < row.length; x++){ const c = row[x]; if(c === "Y") row[x] = m; else if(c === "S" || c === "D") row[x] = s; else if(c === "W") row[x] = w; else if(c === "B") row[x] = "R"; }
    const P = (x, y, c) => { if(g[y] && g[y][x] !== undefined) g[y][x] = c; };
    if(kind === "loaf"){ for(let x = 14; x <= 22; x++){ P(x, 9, d.band[(x - 14) % BW].toString(16)); P(x, 10, d.band[BW + (x - 14) % BW].toString(16)); } P(13, 9, "O"); P(13, 10, "O"); P(23, 9, "O"); P(23, 10, "O"); }
    else { for(let x = 2; x <= 9; x++) P(x, 8, d.band[(x - 2) % BW].toString(16)); P(1, 8, "O"); }
    return g.map(a => a.join(""));
  }
  function svg(c, kind, opts){
    const { d, ok } = designOf(c), key = c + "|" + kind + (opts && opts.soft ? "s" : "");
    if(ok && cache[key]) return cache[key];
    const s = draw(d, kind, opts);
    if(ok){ if(Object.keys(cache).length > 400) Object.keys(cache).forEach(q => delete cache[q]); cache[key] = s; }
    return s;
  }
  function draw(d, kind, opts){
    const k = colorsOf(d), pal = palFor(d, k); if(opts && opts.soft) pal.O = pal[k.sec.toString(16)];
    const lie = kind === "loaf" || kind === "curl", pad = lie ? 3 : 1;
    let s = pix(lie ? lieRows(d, kind, k) : sitRows(d, kind, k), pal, { pad });
    if(!lie && !d.o.m && kind !== "sleep"){   // 吸鼻涕：鼻水慢慢流下來，再一下子吸回去（style.css .wtSn）
      const x = 12 + pad, y = 10 + pad;
      s = s.replace("</svg>", `<g class="wtSn"><rect x="${x}" y="${y}" width="1.02" height="1.02" fill="#cdeeff"/><rect x="${x}" y="${y}" width=".4" height=".5" fill="#ffffff"/></g></svg>`);
      s = s.replace(/(<svg[^>]*>)([\s\S]*)(<\/svg>)/, "$1<g class=\"wtB\">$2</g>$3");   // 吸鼻涕的時候整隻貓抖一下
    }
    return s;
  }
  function palOfWt(c){ const { d } = designOf(c), k = colorsOf(d), p = palFor(d, k);
    return Object.assign({}, PAL.orange, { O: p.O, Y: cl(d.pal[k.main]), S: cl(d.pal[k.sec]), D: cl(d.pal[k.sec]), W: cl(d.pal[k.belly]), E: p.E, H: p.H, M: p.M }); }
  return { RE, isWt, CELLS, BW, BH, TW, TH, MAXP, COATS, SCARVES, coatFrom, scarfCells, makeDesign, DEF, encode, decode, svg, draw, palOf: palOfWt, sitRows: (d, kind) => sitRows(d, kind, colorsOf(d)), palFor: d => palFor(d, colorsOf(d)), put, need,
    has: u8 => !!(DES[u8] && DES[u8].d), setLoader(f){ loader = f; } };
})();
