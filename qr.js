/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// 喵的小窩・小小的 QR code 產生器（只支援位元組模式、版本 1～10、錯誤修正 M）
// 用法：QR.svg("https://…", {px: 4, fg: "#3a2a22", bg: "#fff"}) → SVG 字串；QR.matrix(文字) → 0/1 二維陣列
(function(){
  // 每個版本（1～10）在錯誤修正 M 的：每塊修正碼數、塊數
  const ECC_M = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
  const BLK_M = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
  const ALIGN = [[], [], [6,18], [6,22], [6,26], [6,30], [6,34], [6,22,38], [6,24,42], [6,26,46], [6,28,50]];

  // GF(256) 乘法（多項式 0x11D）
  const mul = (x, y) => { let z = 0; for(let i = 7; i >= 0; i--){ z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z & 0xFF; };
  function rsDivisor(deg){
    const r = new Array(deg).fill(0); r[deg - 1] = 1; let root = 1;
    for(let i = 0; i < deg; i++){
      for(let j = 0; j < deg; j++){ r[j] = mul(r[j], root); if(j + 1 < deg) r[j] ^= r[j + 1]; }
      root = mul(root, 0x02);
    }
    return r;
  }
  function rsRemainder(data, div){
    const r = new Array(div.length).fill(0);
    for(const b of data){ const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => r[i] ^= mul(c, f)); }
    return r;
  }
  const rawModules = v => { let r = (16 * v + 128) * v + 64; if(v >= 2){ const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if(v >= 7) r -= 36; } return r; };
  const dataCodewords = v => Math.floor(rawModules(v) / 8) - ECC_M[v] * BLK_M[v];

  function utf8(s){ return Array.from(new TextEncoder().encode(s)); }

  function encode(text){
    const bytes = utf8(text);
    let ver = 1;
    for(; ver <= 10; ver++){ const cap = dataCodewords(ver) * 8, need = 4 + (ver < 10 ? 8 : 16) + bytes.length * 8; if(need <= cap) break; }
    if(ver > 10) throw new Error("qr_too_long");
    // 位元串：模式 0100、長度、資料
    const bits = []; const put = (v, n) => { for(let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1); };
    put(4, 4); put(bytes.length, ver < 10 ? 8 : 16); bytes.forEach(b => put(b, 8));
    const cap = dataCodewords(ver) * 8;
    put(0, Math.min(4, cap - bits.length)); while(bits.length % 8) bits.push(0);
    for(let p = 0xEC; bits.length < cap; p ^= 0xEC ^ 0x11) put(p, 8);
    const data = []; for(let i = 0; i < bits.length; i += 8){ let b = 0; for(let j = 0; j < 8; j++) b = (b << 1) | bits[i + j]; data.push(b); }
    // 分塊、加上修正碼、交錯
    const nb = BLK_M[ver], ecl = ECC_M[ver], raw = Math.floor(rawModules(ver) / 8), nShort = nb - raw % nb, shortLen = Math.floor(raw / nb);
    const div = rsDivisor(ecl), blocks = [];
    for(let i = 0, k = 0; i < nb; i++){
      const len = shortLen - ecl + (i < nShort ? 0 : 1), dat = data.slice(k, k + len); k += len;
      const ecc = rsRemainder(dat, div); if(i < nShort) dat.push(0); blocks.push(dat.concat(ecc));
    }
    const out = [];
    for(let i = 0; i < blocks[0].length; i++) blocks.forEach((b, j) => { if(i !== shortLen - ecl || j >= nShort) out.push(b[i]); });
    return { ver, codewords: out };
  }

  function build(text){
    const { ver, codewords } = encode(text), N = ver * 4 + 17;
    const M = Array.from({length: N}, () => new Array(N).fill(0)), F = Array.from({length: N}, () => new Array(N).fill(false));
    const set = (x, y, d) => { M[y][x] = d ? 1 : 0; F[y][x] = true; };
    // 計時線
    for(let i = 0; i < N; i++){ set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    // 三個定位方塊
    const finder = (cx, cy) => { for(let dy = -4; dy <= 4; dy++) for(let dx = -4; dx <= 4; dx++){ const d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy; if(x >= 0 && x < N && y >= 0 && y < N) set(x, y, d !== 2 && d !== 4); } };
    finder(3, 3); finder(N - 4, 3); finder(3, N - 4);
    // 對齊方塊
    const al = ALIGN[ver];
    al.forEach((a, i) => al.forEach((b, j) => { if((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) return;
      for(let dy = -2; dy <= 2; dy++) for(let dx = -2; dx <= 2; dx++) set(a + dx, b + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }));
    // 先佔位：格式資訊、版本資訊
    const fmt = mask => {
      const d = (0 << 3) | mask;   // 錯誤修正 M 的代號是 00
      let r = d; for(let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      const b = ((d << 10) | r) ^ 0x5412;
      for(let i = 0; i <= 5; i++) set(8, i, (b >>> i) & 1);
      set(8, 7, (b >>> 6) & 1); set(8, 8, (b >>> 7) & 1); set(7, 8, (b >>> 8) & 1);
      for(let i = 9; i < 15; i++) set(14 - i, 8, (b >>> i) & 1);
      for(let i = 0; i < 8; i++) set(N - 1 - i, 8, (b >>> i) & 1);
      for(let i = 8; i < 15; i++) set(8, N - 15 + i, (b >>> i) & 1);
      set(8, N - 8, 1);
    };
    fmt(0);
    if(ver >= 7){
      let r = ver; for(let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25);
      const b = (ver << 12) | r;
      for(let i = 0; i < 18; i++){ const bit = (b >>> i) & 1, a = N - 11 + i % 3, c = Math.floor(i / 3); set(a, c, bit); set(c, a, bit); }
    }
    // 放資料（之字形）
    let i = 0;
    for(let right = N - 1; right >= 1; right -= 2){
      if(right === 6) right = 5;
      for(let vert = 0; vert < N; vert++) for(let j = 0; j < 2; j++){
        const x = right - j, up = ((right + 1) & 2) === 0, y = up ? N - 1 - vert : vert;
        if(!F[y][x] && i < codewords.length * 8){ M[y][x] = (codewords[i >>> 3] >>> (7 - (i & 7))) & 1; i++; }
      }
    }
    // 選最好的遮罩
    const MASKS = [(x,y)=>(x+y)%2===0, (x,y)=>y%2===0, (x,y)=>x%3===0, (x,y)=>(x+y)%3===0, (x,y)=>(Math.floor(x/3)+Math.floor(y/2))%2===0,
      (x,y)=>x*y%2+x*y%3===0, (x,y)=>(x*y%2+x*y%3)%2===0, (x,y)=>((x+y)%2+x*y%3)%2===0];
    const apply = m => { for(let y = 0; y < N; y++) for(let x = 0; x < N; x++) if(!F[y][x] && MASKS[m](x, y)) M[y][x] ^= 1; };
    const penalty = () => {
      let p = 0;
      const runs = line => { let s = 0, c = -1, n = 0; for(const v of line){ if(v === c) n++; else { if(n >= 5) s += n - 2; c = v; n = 1; } } if(n >= 5) s += n - 2; return s; };
      const pat = line => { let s = 0; const a = line.join(""); for(const q of ["10111010000", "00001011101"]){ let k = a.indexOf(q); while(k >= 0){ s += 40; k = a.indexOf(q, k + 1); } } return s; };
      for(let y = 0; y < N; y++){ p += runs(M[y]) + pat(M[y]); }
      for(let x = 0; x < N; x++){ const col = M.map(r => r[x]); p += runs(col) + pat(col); }
      for(let y = 0; y < N - 1; y++) for(let x = 0; x < N - 1; x++){ const c = M[y][x]; if(c === M[y][x+1] && c === M[y+1][x] && c === M[y+1][x+1]) p += 3; }
      let dark = 0; M.forEach(r => r.forEach(v => dark += v));
      p += Math.floor(Math.abs(dark * 20 - N * N * 10) / (N * N)) * 10;
      return p;
    };
    let best = 0, bestP = Infinity;
    for(let m = 0; m < 8; m++){ apply(m); fmt(m); const p = penalty(); if(p < bestP){ bestP = p; best = m; } apply(m); }
    apply(best); fmt(best);
    return M;
  }

  function svg(text, o){
    o = o || {}; const M = build(text), N = M.length, q = 4, px = o.px || 4, S = (N + q * 2);
    let d = ""; for(let y = 0; y < N; y++) for(let x = 0; x < N; x++) if(M[y][x]) d += `M${x + q} ${y + q}h1v1h-1z`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S * px}" height="${S * px}" shape-rendering="crispEdges"><rect width="${S}" height="${S}" fill="${o.bg || "#fff"}"/><path d="${d}" fill="${o.fg || "#000"}"/></svg>`;
  }
  window.QR = { matrix: build, svg };
})();
