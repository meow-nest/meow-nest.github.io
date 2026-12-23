/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ */
// 聲音畫畫（12/23 試玩版，owner:true＝只有站長小窩看得到）
// 用聲音的高低當畫筆：小貓自己從左往右走，唱高往上、唱低往下，不出聲就不畫。描得越貼路線分數越高，沿路吃小魚乾。
// 三種場景給使用者選（st.th）：night 星空夜晚／grass 草地追毛線／score 樂譜上散步。舞台是 LW×LH 的像素畫布再放大。
// 麥克風只在手機上當下分析音高，不錄音、不存檔、不上傳。
(function(){
const TEST_OPEN = true;   // 試玩版：全部關卡打開（正式版改 false＝照 st.lv 解鎖）
const LV = [
  { n:"平平的地平線", t:"穩住同一個音就好", sec:9,  f:x => 0 },
  { n:"上坡",         t:"音慢慢變高",       sec:9,  f:x => 0.7 - 1.4 * x },
  { n:"小山",         t:"先唱上去再唱下來", sec:10, f:x => 0.6 - 1.3 * Math.sin(Math.PI * x) },
  { n:"樓梯",         t:"一階一階往上跳",   sec:11, f:x => 0.75 - 0.5 * Math.min(3, Math.floor(x * 4)) },
  { n:"波浪",         t:"高低高低",         sec:11, f:x => 0.55 * Math.sin(x * Math.PI * 4) },
  { n:"貓耳朵",       t:"兩個尖尖的耳朵",   sec:12, f:x => { const p = x < .5 ? x * 2 : (x - .5) * 2; return 0.6 - 1.3 * (1 - Math.abs(p * 2 - 1)); } },
  { n:"彩虹",         t:"大大的半圓",       sec:12, f:x => 0.75 - 1.5 * Math.sqrt(Math.max(0, 1 - (2 * x - 1) ** 2)) },
  { n:"心跳",         t:"平…咚！平…咚！",   sec:12, f:x => { const p = (x * 3) % 1; return p > .42 && p < .5 ? -0.85 : p >= .5 && p < .58 ? 0.6 : 0.15; } },
];
const FISH_T = [.16, .33, .5, .67, .84];
const FREE_SEC = [15, 30, 60, 90];   // 自由畫可以選畫多久（秒），也可以中途按「畫好了」
const LW = 120, LH = 86;
const RANGES = { s:5, m:7, l:10 };   // 上下各幾個半音
const LS = "mw_vdraw";
const ld = () => { try{ return JSON.parse(localStorage.getItem(LS) || "{}") || {}; }catch(e){ return {}; } };
const sv = o => { try{ localStorage.setItem(LS, JSON.stringify(o)); }catch(e){} };
let stopFn = null;

// 自相關找音高（人聲 80～1000Hz）
function pitchOf(buf, sr){
  let rms = 0; for(let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
  rms = Math.sqrt(rms / buf.length); if(rms < 0.012) return { f:0, v:rms };
  const N = buf.length, minL = Math.floor(sr / 1000), maxL = Math.floor(sr / 80);
  let best = -1, bestL = 0;
  const c = new Float32Array(maxL + 2);
  for(let L = minL; L <= maxL + 1; L++){ let s = 0; for(let i = 0; i < N - L; i++) s += buf[i] * buf[i + L]; c[L] = s; }
  let e0 = 0; for(let i = 0; i < N; i++) e0 += buf[i] * buf[i];
  for(let L = minL + 1; L <= maxL; L++){ if(c[L] > c[L - 1] && c[L] >= c[L + 1] && c[L] > best){ best = c[L]; bestL = L; } }
  if(!bestL || best / e0 < 0.45) return { f:0, v:rms };
  const a = c[bestL - 1], b = c[bestL], d = c[bestL + 1], sh = (a - d) / (2 * (a - 2 * b + d) || 1);
  return { f: sr / (bestL + (isFinite(sh) ? sh : 0)), v:rms };
}

// ===== 像素小工具 =====
const mk = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
function px(g, x, y, c, w = 1, h = 1){ g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); }
function art(g, rows, pal, x, y, a){ if(a !== undefined) g.globalAlpha = a; rows.forEach((r, j) => [...r].forEach((ch, i) => { if(pal[ch]) px(g, x + i, y + j, pal[ch]); })); g.globalAlpha = 1; }
const FISH = ["..OOO..O", ".OYYYOOO", "OYEYYYYO", ".OYYYOOO", "..OOO..O"];
const FISH_P = { O:"#5a3b2e", Y:"#8fc4e8", E:"#2b1d18" };
const SPK = [".W.", "WYW", ".W."];
const YARN = [".OOO.", "OKWKO", "OWKWO", "OKWKO", ".OOO."];
const PAW = [".O.O.", "O...O", ".OOO.", ".OOO."];   // 草地的貓掌印：四個腳趾＋肉墊
// 肉球圖示（四個腳趾）：分數、選關、卡片都用這個
const PAW4 = ["....OOO.OOO....","...OPPPOPPPO...","...OPLPOPLPO...",".OOOPPPOPPPOOO.","OPPPOOO.OOOPPPO","OPLPO.....OPLPO","OPPPO.....OPPPO",".OOO.......OOO.","....OOOOOOO....","...OPPPPPPPO...","..OPLPPPPPPPO..","..OPPPPPPPPPO..","..OPPPPPPPPPO..","...OPPPOPPPO...","....OOO.OOO...."];
function paw4(on){ const c = on ? { O:"#5a3b2e", P:"#f2a1ae", L:"#ffd1dc" } : { O:"#d9c9b6", P:"#efe4d6", L:"#f7f0e6" }; let r = "";
  PAW4.forEach((row, y) => [...row].forEach((ch, x) => { if(c[ch]) r += `<rect x="${x}" y="${y}" width="1" height="1" fill="${c[ch]}"/>`; }));
  return `<svg viewBox="0 0 15 15" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">${r}</svg>`; }
const NOTE = ["...O", "...O", "...O", ".OOO", "OKKO", ".OO."];
const yOf = (y, H) => H / 2 + y * H * 0.40;
// 自由畫：彩虹線（三種場景都一樣）
function rainbow(g, tr){ let prev = null; for(let x = 0; x < tr.length; x++){ const y = tr[x]; if(y === null){ prev = null; continue; } const yy = Math.round(y), h = (x * 3) % 360;
    const a = prev === null ? yy : Math.min(prev, yy), b = prev === null ? yy : Math.max(prev, yy);
    px(g, x, a - 1, `hsl(${h} 70% 40%)`, 1, b - a + 4); px(g, x, a, `hsl(${h} 85% 66%)`, 1, b - a + 2); prev = yy; } }
function rnd(seed){ let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

// ===== 三種場景 =====
const TH = {
  night: { n:"星空夜晚", rib:"#e56f92", frame:"#3b2a4a", bar:"#f6c45f", nC:"#3b2a4a",
    bg(g, W, H, small){
      const band = ["#1b1740","#221c4e","#2b2259","#3a2a63","#4c3470","#5e3d76"];
      for(let y = 0; y < H; y++){ const t = y / H * band.length, i = Math.min(band.length - 1, t | 0); for(let x = 0; x < W; x++){ const d = ((x + y) % 2 === 0) && (t - i > .5) && i < band.length - 1; px(g, x, y, d ? band[i + 1] : band[i]); } }
      const r = rnd(7); for(let i = 0; i < W * H / 60; i++){ px(g, r() * W | 0, r() * H * .8 | 0, r() < .3 ? "#ffe9a8" : "#cfc6ff"); }
      if(!small){ const mx = W - 20, my = 7; for(let y = 0; y < 10; y++) for(let x = 0; x < 10; x++){ const d = (x - 4.5) ** 2 + (y - 4.5) ** 2, e = (x - 6.5) ** 2 + (y - 3.5) ** 2; if(d < 22 && e > 14) px(g, mx + x, my + y, d > 15 ? "#f0c75e" : "#ffe9a8"); } }
      const k = W / 120, roof = [[0,10,8],[10,22,12],[22,30,7],[30,44,14],[44,56,9],[56,70,13],[70,80,8],[80,94,11],[94,104,6],[104,120,12]];
      roof.forEach(([a, b, h]) => { a = Math.round(a * k); b = Math.round(b * k); h = Math.round(h * (small ? .7 : 1)); px(g, a, H - h, "#15112e", b - a, h); px(g, a + 2, H - h + 3, "#f6c45f", 2, 2); if(b - a > 10) px(g, a + 7, H - h + 3, "#f6c45f", 2, 2); });
    },
    tick(g, t){ const r = rnd(3); for(let i = 0; i < 14; i++){ const x = r() * LW | 0, y = r() * LH * .7 | 0; if(((t / 400 + i * 1.7) | 0) % 3 === 0) art(g, SPK, { W:"#fff", Y:"#cfc6ff" }, x - 1, y - 1); } },
    target(g, f, W, H){   // 星空：底下一條淡淡的光帶＋粉紅虛線＋深色描邊，星星多也看得清楚
      let prev = null; const ys = [];
      for(let x = 0; x <= W; x++) ys.push(Math.round(yOf(f(x / W), H)));
      g.globalAlpha = .35; for(let x = 0; x <= W; x++){ const y = ys[x], p = prev ?? y, a = Math.min(p, y), b = Math.max(p, y); px(g, x, a - 2, "#c9a8ff", 1, b - a + 5); prev = y; } g.globalAlpha = 1;
      prev = null;
      for(let x = 0; x <= W; x++){ const y = ys[x], p = prev ?? y; prev = y; if(x % 6 > 3) continue; const a = Math.min(p, y), b = Math.max(p, y);
        px(g, x, a - 1, "#2a1846", 1, b - a + 4); }
      prev = null;
      for(let x = 0; x <= W; x++){ const y = ys[x], p = prev ?? y; prev = y; if(x % 6 > 3) continue; const a = Math.min(p, y), b = Math.max(p, y);
        px(g, x, a, x % 6 === 1 || x % 6 === 2 ? "#ffd1e0" : "#ff7fae", 1, b - a + 2); } },
    trail(g, tr, er){ let prev = null; for(let x = 0; x < tr.length; x++){ const y = tr[x]; if(y === null){ prev = null; continue; } const yy = Math.round(y), good = er[x] < .22;
        const a = prev === null ? yy : Math.min(prev, yy), b = prev === null ? yy : Math.max(prev, yy);
        px(g, x, a - 1, good ? "#8a63c2" : "#5b4685", 1, b - a + 4); px(g, x, a, good ? "#ffe9a8" : "#c7b8e8", 1, b - a + 2); prev = yy; }
      for(let x = 8; x < tr.length; x += 15) if(tr[x] !== null && er[x] < .22) art(g, SPK, { W:"#fff", Y:"#ffe9a8" }, x - 1, Math.round(tr[x]) - 6); },
    pen(){ return ""; },
    say:{ good:["好準！","星星跟上來了！","飛得好穩～"], hi:"再高一點 ↑", lo:"再低一點 ↓", quiet:"出聲音小貓才會飛喔" },
  },
  grass: { n:"草地追毛線", rib:"#3f9c76", frame:"#5a3b2e", bar:"#f2a1ae", nC:"#5a3b2e",
    bg(g, W, H, small){
      const sky = ["#bfe6f5","#cdebf6","#dbf1f6","#e8f6f1"];
      for(let y = 0; y < H; y++) px(g, 0, y, sky[Math.min(3, y / H * 4 | 0)], W, 1);
      const cloud = (x, y) => { px(g, x + 2, y, "#fff", 8, 2); px(g, x, y + 2, "#fff", 13, 3); px(g, x + 1, y + 5, "#e3f1f7", 11, 1); };
      cloud(W * .07 | 0, small ? 4 : 8); cloud(W * .58 | 0, small ? 8 : 14); if(!small) cloud(W * .33 | 0, 4);
      for(let x = 0; x < W; x++){ const h = Math.round((small ? 6 : 10) + Math.sin(x / 14) * (small ? 2 : 3)); px(g, x, H - h, "#7cc48a", 1, 2); px(g, x, H - h + 2, "#5fae73", 1, h); if(x % 7 === 3) px(g, x, H - h - 1, "#7cc48a"); }
      for(let i = 6; i < W; i += 13) px(g, i, H - 3, (i / 13 | 0) % 2 ? "#f6c45f" : "#f2a1ae");
    },
    tick(){},
    target(g, f, W, H){ for(let x = 4; x <= W; x += 9) art(g, PAW, { O:"rgba(229,111,146,.5)" }, x - 2, Math.round(yOf(f(x / W), H)) - 2); },
    trail(g, tr, er){ let prev = null; for(let x = 0; x < tr.length; x++){ const y = tr[x]; if(y === null){ prev = null; continue; } const yy = Math.round(y), good = er[x] < .22;
        const a = prev === null ? yy : Math.min(prev, yy), b = prev === null ? yy : Math.max(prev, yy);
        px(g, x, a, good ? "#e0566f" : "#e79aa8", 1, b - a + 2); px(g, x, b + 2, good ? "#a8384f" : "#c97d8b"); if(x % 3 === 0) px(g, x, yy, "#f8b4c0"); prev = yy; } },
    pen(g, x, y){ art(g, YARN, { O:"#a8384f", K:"#e0566f", W:"#f59aa9" }, x + 1, y - 2); },
    say:{ good:["毛線跟得好緊！","好準！","貓掌印都踩到了～"], hi:"再高一點 ↑", lo:"再低一點 ↓", quiet:"出聲音毛線才會拉長喔" },
  },
  score: { n:"樂譜上散步", rib:"#8a6bd1", frame:"#5a3b2e", bar:"#b9a3ef", nC:"#5a3b2e",
    bg(g, W, H, small){
      for(let y = 0; y < H; y++) for(let x = 0; x < W; x++) px(g, x, y, (x + y) % 2 ? "#fff8ec" : "#fdf3e1");
      const gap = H * .14, y0 = H / 2 - gap * 2;
      for(let k = 0; k < 5; k++){ const y = Math.round(y0 + k * gap); for(let x = 0; x < W; x++) px(g, x, y, x % 2 ? "#d8c3a5" : "#e6d6be"); }
      if(!small){ px(g, 2, Math.round(y0), "#b89a78", 1, Math.round(gap * 4) + 1); px(g, 4, Math.round(y0), "#b89a78", 2, Math.round(gap * 4) + 1); }
    },
    tick(){},
    target(g, f, W, H, hit){ for(let i = 1; i < 12; i++){ const t = i / 12, x = Math.round(t * W), y = Math.round(yOf(f(t), H)); const h = hit && hit[i]; art(g, NOTE, { O: h === 1 ? "#3f9c76" : h === 0 ? "#c9b8a6" : "#e56f92", K: h === 1 ? "#8fd6b3" : h === 0 ? "#e6dacd" : "#ffb3c7" }, x - 2, y - 5); } },
    trail(g, tr, er){ for(let x = 0; x < tr.length; x += 2){ if(tr[x] === null) continue; px(g, x, Math.round(tr[x]), er[x] < .22 ? "#f0b03a" : "#d9c2a0", 2, 2); } },
    pen(){ return ""; },
    say:{ good:["踩在音符上了！","好準！","節奏好棒～"], hi:"再高一點 ↑", lo:"再低一點 ↓", quiet:"出聲音小貓才會走喔" },
  },
};
const TH_K = ["night", "grass", "score"];

App.registerGame({
  id: "voicedraw",
  owner: true,
  name: "聲音畫畫",
  desc: "用聲音的高低當畫筆，描出圖案",
  solo: true,
  icon: () => Pix.icon("note"),
  mount(el, ctx){
    const { esc, SFX } = ctx;
    el.classList.add("vdRoot");
    const st = Object.assign({ lv:0, best:{}, rng:"m", c0:0, th:"night", fish:0, fsec:30 }, ld());
    if(!FREE_SEC.includes(st.fsec)) st.fsec = 30;
    if(!TH[st.th]) st.th = "night";
    let alive = true, raf = 0, ac = null, an = null, stream = null, osc = null, buf = null;
    let mode = "menu", run = null;
    const catC = (ctx.me && ctx.me.cat) || "orange";
    const pt = ctx.partner && ctx.partner();
    const helpC = (pt && pt.cat) || (catC === "white" ? "orange" : "white");
    const T = () => TH[st.th];
    const tone = (f, d, o) => { try{ SFX.tone && SFX.tone(f, d, o); }catch(e){} };
    const tap = () => { try{ SFX.tap && SFX.tap(); }catch(e){} };

    function stopMic(){ try{ stream && stream.getTracks().forEach(t => t.stop()); }catch(e){} try{ osc && osc.stop(); }catch(e){} stream = null; osc = null; an = null; }
    async function startMic(){
      if(an) return true;
      try{
        ac = ac || new (window.AudioContext || window.webkitAudioContext)();
        if(ac.state !== "running") await ac.resume();
        an = ac.createAnalyser(); an.fftSize = 2048; buf = new Float32Array(an.fftSize);
        if(window.__mock && window.__vdSim){   // 測試用：用振盪器假裝唱歌
          osc = ac.createOscillator(); osc.type = "triangle"; const g = ac.createGain(); g.gain.value = 0.3;
          osc.connect(g); g.connect(an); osc.start(); window.__vdOsc = osc; return true;
        }
        stream = await navigator.mediaDevices.getUserMedia({ audio:{ echoCancellation:false, noiseSuppression:false, autoGainControl:false } });
        ac.createMediaStreamSource(stream).connect(an);
        return true;
      }catch(e){ an = null; return false; }
    }
    const semi = f => 12 * Math.log2(f / 440);
    function readPitch(){ if(!an) return { f:0 }; an.getFloatTimeDomainData(buf); return pitchOf(buf, ac.sampleRate); }
    const NN = ["La","La#","Si","Do","Do#","Re","Re#","Mi","Fa","Fa#","Sol","Sol#"];
    const noteName = s => NN[((Math.round(s) % 12) + 12) % 12];
    const pawsH = (n, cls) => `<span class="vdPaw ${cls || ""}">${[0,1,2].map(i => `<i class="${i < n ? "on" : ""}">${paw4(i < n)}</i>`).join("")}</span>`;

    // 小畫布（像素）放大成 <canvas>
    function scaled(w, h, paint, s){ const c = mk(w, h), g = c.getContext("2d"); paint(g, w, h); const b = mk(w * s, h * s), G = b.getContext("2d"); G.imageSmoothingEnabled = false; G.drawImage(c, 0, 0, w * s, h * s); return b; }
    function thumb(th, f, w, h){
      return scaled(w, h, (g, W, H) => { TH[th].bg(g, W, H, 1); if(f) TH[th].target(g, f, W, H); else { const r = rnd(11); for(let x = 3; x < W - 3; x += 2) px(g, x, Math.round(H / 2 + Math.sin(x / 6) * H * .22), `hsl(${x * 7} 80% 70%)`); } }, 3);
    }

    // ===== 選關 =====
    function menu(){
      mode = "menu"; cancelAnimationFrame(raf); stopMic();
      const th = T();
      el.innerHTML = `<div class="vdHero" style="border-color:${th.frame}"><div class="vdHeroIn"><div class="vdHeroC">${Pix.sprite(catC, "love")}</div>
          <div><h3>聲音畫畫</h3><p>唱高小貓就往上、唱低往下<br>沿著路線把小魚乾吃光！</p></div></div></div>
        <div class="vdTh">${TH_K.map(k => `<button data-th="${k}" class="${st.th === k ? "on" : ""}"><b>${TH[k].n}</b></button>`).join("")}</div>
        <div class="vdChip"><button id="vdCalB"><small>我的基準音</small><b>${st.c0 ? noteName(st.c0) + " ♪" : "還沒找"}</b><em>${st.c0 ? "重新找" : "先來找"}</em></button>
          <button id="vdRngB"><small>音域</small><b>${{ s:"窄", m:"中", l:"寬" }[st.rng]}</b><em>點一下換</em></button>
          <div><small>吃到的小魚乾</small><b><i>${Pix.icon("fish")}</i>${st.fish | 0}</b></div></div>
        <div class="vdMap">${LV.map((L, i) => { const lock = !TEST_OPEN && i > st.lv; return `<button class="vdLvB${lock ? " lock" : ""}" data-lv="${i}"${lock ? " disabled" : ""}><span class="no">${i + 1}</span><span class="cv" data-pv="${i}"></span><span class="t"><span>${esc(L.n)}</span>${pawsH(st.best[i] || 0)}</span>${lock ? `<span class="lk">？</span>` : ""}</button>`; }).join("")}
          <button class="vdLvB free" data-lv="free"><span class="no">★</span><span class="cv" data-pv="free"></span><span class="t"><span>自由畫</span><small>${secTxt(st.fsec)}・可以選多久</small></span></button></div>
        <p class="vdNoRec">聲音只在這支手機上當下聽音高，不會錄下來、也不會上傳。</p>`;
      const hero = el.querySelector(".vdHero");
      const hb = scaled(130, 46, (g, W, H) => th.bg(g, W, H, 0), 3); hb.className = "vdHeroBg"; hero.prepend(hb);
      el.querySelectorAll("[data-th]").forEach(b => { const c = thumb(b.dataset.th, LV[2].f, 40, 22); b.prepend(c);
        b.onclick = () => { st.th = b.dataset.th; sv(st); tap(); menu(); }; });
      el.querySelectorAll("[data-pv]").forEach(s => { const k = s.dataset.pv; s.appendChild(thumb(st.th, k === "free" ? null : LV[+k].f, 58, 30)); });
      el.querySelector("#vdCalB").onclick = () => { tap(); calibrate(); };
      el.querySelector("#vdRngB").onclick = () => { st.rng = { s:"m", m:"l", l:"s" }[st.rng] || "m"; sv(st); tap(); ctx.toast({ s:"窄：小小的高低就會動", m:"中：剛剛好", l:"寬：要唱很高很低才會動" }[st.rng]); menu(); };
      el.querySelectorAll("[data-lv]").forEach(b => b.onclick = () => { if(b.disabled) return; tap(); if(b.dataset.lv === "free"){ freePick(); return; } if(!st.c0){ calibrate(b.dataset.lv); return; } play(+b.dataset.lv); });
    }

    const secTxt = n => n >= 60 ? (n === 60 ? "1 分鐘" : "1 分半") : n + " 秒";
    function freePick(){
      const ov = document.createElement("div"); ov.className = "vdCardOv";
      ov.innerHTML = `<div class="vdPick"><div class="vdPickC">${Pix.sprite(catC, "happy")}</div><b>自由畫要畫多久？</b><small>畫到一半也可以按「畫好了」提早結束</small>
        <div class="vdPickB">${FREE_SEC.map(n => `<button data-s="${n}" class="${st.fsec === n ? "on" : ""}">${secTxt(n)}</button>`).join("")}</div>
        <div class="vdBtns"><button class="btn sub" data-c="x">取消</button><button class="btn" data-c="go">開始畫</button></div></div>`;
      document.body.appendChild(ov); run = run || {}; run.cardOv = ov;
      const close = () => ov.remove();
      ov.addEventListener("click", e => { if(e.target === ov) close(); });
      ov.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { tap(); st.fsec = +b.dataset.s; sv(st); ov.querySelectorAll("[data-s]").forEach(x => x.classList.toggle("on", x === b)); });
      ov.querySelector("[data-c=x]").onclick = () => { tap(); close(); };
      ov.querySelector("[data-c=go]").onclick = () => { tap(); close(); if(!st.c0) calibrate("free"); else play(-1); };
    }
    function noMic(){
      el.innerHTML = `<div class="vdBox"><div class="vdBigC">${Pix.sprite(catC, "sad")}</div><p><b>小貓聽不到你的聲音</b><br><small>請在瀏覽器的網站設定裡允許麥克風，再按一次</small></p><button class="btn" id="vdBk">回去</button></div>`;
      el.querySelector("#vdBk").onclick = menu;
    }

    // ===== 找基準音 =====
    async function calibrate(after){
      if(!(await startMic())){ noMic(); return; }
      mode = "cal"; cancelAnimationFrame(raf);
      el.innerHTML = `<div class="vdBox"><div class="vdBigC" id="vdCalC">${Pix.sprite(catC, "normal")}</div>
        <p><b>哼一個你覺得最舒服的音</b><br><small>像平常說話那樣，不用太高也不用太低，撐 2 秒</small></p>
        <div class="vdBar"><i id="vdCalP"></i></div><p id="vdCalT" class="vdHint">等你出聲…</p><button class="btn sub" id="vdBk">取消</button></div>`;
      el.querySelector("#vdBk").onclick = menu;
      const got = []; let lastOn = false;
      const step = () => {
        if(!alive || mode !== "cal") return;
        const p = readPitch();
        if(p.f) got.push(semi(p.f));
        const pr = Math.min(1, got.length / 90);
        const bar = el.querySelector("#vdCalP"); if(bar) bar.style.width = (pr * 100) + "%";
        const tx = el.querySelector("#vdCalT"); if(tx) tx.textContent = p.f ? "很好，繼續～ " + noteName(semi(p.f)) : got.length ? "再撐一下下" : "等你出聲…";
        if(!!p.f !== lastOn){ lastOn = !!p.f; const c = el.querySelector("#vdCalC"); if(c){ c.innerHTML = Pix.sprite(catC, lastOn ? "happy" : "normal"); c.classList.toggle("sing", lastOn); } }
        if(got.length >= 90){
          const s = got.slice(20).sort((a, b) => a - b); st.c0 = s[Math.floor(s.length / 2)]; sv(st);
          SFX.match && SFX.match(); ctx.toast("找到了！你的基準音是 " + noteName(st.c0));
          if(after !== undefined) play(after === "free" ? -1 : +after); else menu();
          return;
        }
        raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }

    // ===== 玩 =====
    async function play(i){
      if(!(await startMic())){ noMic(); return; }
      mode = "play"; cancelAnimationFrame(raf);
      const th = T(), L = i >= 0 ? LV[i] : { n:"自由畫", t:"想怎麼唱就怎麼畫・" + secTxt(st.fsec), sec:st.fsec, f:null };
      el.innerHTML = `<div class="vdHud"><button class="vdBk" id="vdBk">◀</button><div class="vdRib" style="background:${th.rib}"><b>${i >= 0 ? (i + 1) + ". " : ""}${esc(L.n)}</b><small>${esc(L.t)}</small></div>${L.f ? `<div class="vdFc"><i>${Pix.icon("fish")}</i><span id="vdFn">0/5</span></div>` : `<button class="vdDone" id="vdDone">畫好了</button>`}</div>
        <div class="vdStage" style="border-color:${th.frame}"><canvas id="vdCv"></canvas><div class="vdPen" id="vdPen">${Pix.sprite(catC, "normal")}</div>
          <div class="vdNote" id="vdNote" style="border-color:${th.nC};color:${th.nC}"></div><div class="vdCount" id="vdCount">3</div></div>
        <div class="vdProg"><i id="vdPg" style="background:${th.bar}"></i></div>
        <div class="vdHelp" id="vdHelp"><div class="c">${Pix.sprite(helpC, "happy")}</div><p id="vdHint">準備好了嗎？</p></div>`;
      el.querySelector("#vdBk").onclick = () => { tap(); menu(); };
      const dn = el.querySelector("#vdDone"); if(dn) dn.onclick = () => { tap(); if(run && run.t0) run.stop = true; };
      const cv = el.querySelector("#vdCv"), stage = cv.parentElement;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = stage.clientWidth, H = Math.round(W * LH / LW), S = W / LW;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + "px"; cv.style.height = H + "px";
      const G = cv.getContext("2d"); G.imageSmoothingEnabled = false;
      const lo = mk(LW, LH), g = lo.getContext("2d");
      const bgC = mk(LW, LH); th.bg(bgC.getContext("2d"), LW, LH, 0);
      run = { i, L, th, lo, pts:[], t0:0, y:null, tr:new Array(LW + 1).fill(null), er:new Array(LW + 1).fill(1), lx:-1,
        fish: L.f ? FISH_T.map(t => ({ t, st:0 })) : [], hit: L.f ? {} : null, parts:[], got:0, endX:0, endY:LH / 2 };
      const pen = el.querySelector("#vdPen"), note = el.querySelector("#vdNote"), hint = el.querySelector("#vdHint"), pg = el.querySelector("#vdPg"), fn = el.querySelector("#vdFn");
      const R = RANGES[st.rng] || 7;
      let face = "", sayT = 0, sayK = "";
      function draw(t, x, yl, on){
        g.drawImage(bgC, 0, 0); th.tick(g, t);
        if(L.f) th.target(g, L.f, LW, LH, run.hit);
        if(L.f) th.trail(g, run.tr, run.er); else rainbow(g, run.tr);
        run.fish.forEach(F => { if(F.st === 1) return; const fx = Math.round(F.t * LW), fy = Math.round(yOf(L.f(F.t), LH)) - 2 + (F.st ? 0 : Math.round(Math.sin(t / 220 + F.t * 9))); art(g, FISH, FISH_P, fx - 4, fy, F.st === 2 ? .3 : 1); });
        run.parts = run.parts.filter(p => (p.l -= 1) > 0); run.parts.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += .05; px(g, p.x, p.y, p.c); });
        if(x !== null && on && th.pen) th.pen(g, Math.round(x * LW), Math.round(yl));
        G.setTransform(1, 0, 0, 1, 0, 0); G.imageSmoothingEnabled = false; G.drawImage(lo, 0, 0, cv.width, cv.height);
      }
      run.draw = draw;
      draw(0, null);
      pen.style.transform = `translate(${-8}px, ${yOf(0, LH) * S - 34}px)`;
      // 倒數
      const cnt = el.querySelector("#vdCount"); let n = 3;
      const cd = () => { if(!alive || mode !== "play") return; if(n > 0){ cnt.textContent = n; tone(660, .08); n--; setTimeout(cd, 650); } else { cnt.textContent = "唱！"; tone(990, .14); if(hint) hint.textContent = th.say.quiet; setTimeout(() => cnt.remove(), 500); run.t0 = performance.now(); raf = requestAnimationFrame(loop); } };
      cd();
      function burst(x, y, cols){ for(let k = 0; k < 10; k++){ const a = Math.random() * 6.28, v = .4 + Math.random() * .8; run.parts.push({ x, y, vx:Math.cos(a) * v, vy:Math.sin(a) * v - .4, l:18 + Math.random() * 10, c:cols[k % cols.length] }); } }
      function loop(t){
        if(!alive || mode !== "play") return;
        const x = Math.min(1, (t - run.t0) / (L.sec * 1000));
        const p = readPitch();
        let y = null;
        if(p.f){ let d = semi(p.f) - st.c0; while(d > 18) d -= 12; while(d < -18) d += 12; y = Math.max(-1.15, Math.min(1.15, -d / R)); }
        if(y !== null) run.y = run.y === null ? y : run.y + (y - run.y) * 0.35;
        const on = y !== null, yv = run.y ?? 0, yl = yOf(yv, LH);
        const tgt = L.f ? L.f(x) : null, err = tgt === null ? 0 : Math.abs(yv - tgt);
        const xi = Math.min(LW, Math.floor(x * LW));
        for(let k = run.lx + 1; k <= xi; k++){ run.tr[k] = on ? yl : null; run.er[k] = on ? err : 1; }
        run.lx = xi;
        run.pts.push({ nx:x, ny:run.y, on });
        if(on){ run.endX = xi; run.endY = yl; }
        // 小魚乾
        run.fish.forEach(F => { if(F.st || x < F.t - .02) return;
          if(on && Math.abs(yv - L.f(F.t)) < .3){ F.st = 1; run.got++; st.fish = (st.fish | 0) + 1; burst(F.t * LW, yOf(L.f(F.t), LH), ["#8fc4e8","#fff","#ffe9a8"]); tone(1320, .07, { to:1760, vol:.3 }); tone(1760, .09, { to:2200, vol:.25, delay:.07 }); if(fn) fn.textContent = run.got + "/5"; }
          else if(x > F.t + .025){ F.st = 2; } });
        // 樂譜：音符
        if(run.hit) for(let k = 1; k < 12; k++){ if(run.hit[k] !== undefined || x < k / 12 + .01) continue; const col = Math.round(k / 12 * LW); run.hit[k] = run.er[col] < .25 ? 1 : 0; if(run.hit[k] && st.th === "score") tone(523.25 * Math.pow(2, (-L.f(k / 12) * 7) / 12), .12, { type:"triangle", vol:.25 }); }
        if(on && Math.random() < .35 && st.th === "night") run.parts.push({ x:xi - 2, y:yl + (Math.random() * 4 - 2), vx:-.3, vy:-.1, l:14, c:"#ffe9a8" });
        draw(t, x, yl, on);
        // 小貓
        const nf = !on ? "normal" : !L.f ? "happy" : err < .22 ? "happy" : err > .5 ? "surprised" : "normal";
        if(nf !== face){ face = nf; pen.innerHTML = Pix.sprite(catC, nf); }
        const ox = st.th === "grass" ? -30 : -18, tilt = st.th === "night" && run.pts.length > 6 ? Math.max(-18, Math.min(18, (run.y - (run.pts[run.pts.length - 6].ny ?? run.y)) * 120)) : 0;
        pen.style.transform = `translate(${Math.min(W - 40, x * W + ox)}px, ${yl * S - 34}px) rotate(${tilt}deg)`;
        pen.classList.toggle("sing", on);
        if(note){ note.style.display = on ? "" : "none"; if(on){ note.textContent = "♪ " + noteName(semi(p.f)); note.style.transform = `translate(${Math.min(W - 60, x * W + 10)}px, ${Math.max(0, yl * S - 66)}px)`; } }
        if(pg) pg.style.width = (x * 100) + "%";
        const sk = !on ? "quiet" : !L.f ? "free" : err < .22 ? "good" : yv > tgt ? "hi" : "lo";
        if(hint && (sk !== sayK && t - sayT > 450)){ sayK = sk; sayT = t; const s = th.say[sk]; hint.textContent = sk === "free" ? "♪ 想怎麼唱就怎麼唱～" : Array.isArray(s) ? s[(Math.random() * s.length) | 0] : s; }
        if(x >= 1 || run.stop){ finish(); return; }
        raf = requestAnimationFrame(loop);
      }
    }

    function finish(){
      mode = "end"; stopMic();
      const { i, L } = run;
      let score = 100, paws = 3;
      if(L.f){
        let tot = 0;
        for(let k = 0; k <= 60; k++){
          const x = k / 60; let near = null, dx = 1e9;
          for(const p of run.pts){ const d = Math.abs(p.nx - x); if(d < dx){ dx = d; near = p; } }
          const e = near && near.on ? Math.abs(near.ny - L.f(x)) : 1;
          tot += Math.max(0, 1 - e / 0.45);
        }
        score = Math.round(tot / 61 * 100);
        paws = score >= 82 ? 3 : score >= 66 ? 2 : score >= 45 ? 1 : 0;
        if(paws > (st.best[i] || 0)) st.best[i] = paws;
        if(paws >= 1 && i === st.lv && st.lv < LV.length - 1) st.lv++;
      }
      sv(st);
      run.score = score; run.paws = paws;
      run.draw(performance.now(), null);
      try{ paws >= 2 ? SFX.level && SFX.level() : SFX.match && SFX.match(); }catch(e){}
      const msg = !L.f ? "畫好了！" : paws === 3 ? "完美！你是音準大師喵" : paws === 2 ? "很棒！差一點點就滿分" : paws === 1 ? "過關了～再練練會更準" : "有點歪歪的，再試一次吧";
      run.msg = msg;
      const pen = el.querySelector("#vdPen"); if(pen){ pen.classList.remove("sing"); pen.innerHTML = Pix.sprite(catC, paws >= 2 || !L.f ? "love" : paws ? "happy" : "sad"); }
      const nt = el.querySelector("#vdNote"); if(nt) nt.style.display = "none";
      const help = el.querySelector("#vdHelp"); if(help) help.remove();
      const dn = el.querySelector("#vdDone"); if(dn) dn.remove();
      const box = document.createElement("div"); box.className = "vdEnd";
      box.innerHTML = `${L.f ? `${pawsH(paws, "big")}<div class="vdScore">${score}<small> 分</small></div><div class="vdGot"><i>${Pix.icon("fish")}</i>吃到 ${run.got} 條小魚乾</div>` : ""}
        <div class="vdSay"><div class="c">${Pix.sprite(helpC, paws >= 2 || !L.f ? "love" : "happy")}</div><p>${msg}</p></div>
        <div class="vdBtns"><button class="btn sub" data-a="menu">選關</button><button class="btn sub" data-a="save">做成卡片</button><button class="btn sub" data-a="again">再一次</button>${L.f && i < LV.length - 1 && (TEST_OPEN || st.lv > i) ? `<button class="btn" data-a="next">下一關 ▶</button>` : ""}</div>`;
      el.querySelector(".vdProg").after(box);
      box.querySelectorAll("[data-a]").forEach(b => b.onclick = () => {
        tap(); const a = b.dataset.a;
        if(a === "menu") menu(); else if(a === "again") play(i); else if(a === "next") play(i + 1); else if(a === "save") makeCard();
      });
    }

    // ===== 做成卡片（存圖）=====
    const svgImg = s => new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s); });
    async function makeCard(){
      const { L, th, lo, i } = run;
      try{ await document.fonts.load("40px Cubic11"); }catch(e){}
      const CW = 1080, CH = 1350, c = mk(CW, CH), g = c.getContext("2d"); g.imageSmoothingEnabled = false;
      const ink = "#5a3b2e", F = n => `${n}px Cubic11, sans-serif`;
      // 底：奶茶色＋方格
      g.fillStyle = "#f6eee3"; g.fillRect(0, 0, CW, CH);
      g.fillStyle = "rgba(90,59,46,.05)"; for(let x = 0; x < CW; x += 36) g.fillRect(x, 0, 2, CH); for(let y = 0; y < CH; y += 36) g.fillRect(0, y, CW, 2);
      // 卡片
      const box = (x, y, w, h, fill, line, sh) => { g.fillStyle = "rgba(90,59,46,.25)"; g.fillRect(x + sh, y + sh, w, h); g.fillStyle = line; g.fillRect(x, y, w, h); g.fillStyle = fill; g.fillRect(x + 10, y + 10, w - 20, h - 20); };
      box(48, 48, CW - 96, CH - 96, "#fffaf2", ink, 14);
      // 標題緞帶
      box(96, 96, CW - 192, 150, th.rib, ink, 10);
      g.fillStyle = "#fff"; g.font = F(64); g.textBaseline = "middle"; g.fillText("聲音畫畫", 136, 150);
      g.font = F(34); g.globalAlpha = .92; g.fillText(i >= 0 ? `第 ${i + 1} 關・${L.n}` : "自由畫・我的聲音畫", 136, 208); g.globalAlpha = 1;
      const note = await svgImg(Pix.icon("note", { O:"#ffffff", K:"#ffffff" })); if(note) g.drawImage(note, CW - 96 - 130, 116, 100, 100);
      // 舞台
      const sw = 820, sh = Math.round(sw * LH / LW), sx = (CW - sw) / 2, sy = 292;
      box(sx - 12, sy - 12, sw + 24, sh + 24, th.frame, th.frame, 10);
      g.drawImage(lo, sx, sy, sw, sh);
      const k = sw / LW, end = run.score !== undefined || !L.f, cat = await svgImg(Pix.sprite(catC, !end ? "happy" : run.paws >= 2 || !L.f ? "love" : "happy"));
      if(cat){ const cx = sx + Math.min(LW - 8, run.endX) * k, cy = sy + run.endY * k; g.drawImage(cat, cx - 60, cy - 112, 120, 120); }
      let y = sy + sh + 40;
      // 成績
      if(L.f){
        const paw = await svgImg(paw4(1)), pawG = await svgImg(paw4(0));
        for(let p = 0; p < 3; p++){ const im = p < (run.paws | 0) ? paw : pawG; if(im) g.drawImage(im, 120 + p * 96, y, 80, 80); }
        g.textBaseline = "alphabetic"; g.fillStyle = "#e56f92"; g.font = F(92); g.textAlign = "right"; g.fillText(String(run.score | 0), CW - 190, y + 80);
        g.font = F(42); g.fillText("分", CW - 130, y + 78); g.textAlign = "left"; g.textBaseline = "middle";
        y += 120;
        const fish = await svgImg(Pix.icon("fish")); if(fish) g.drawImage(fish, 124, y - 26, 52, 52);
        g.fillStyle = ink; g.font = F(36); g.fillText(`吃到 ${run.got} 條小魚乾`, 192, y + 2);
        y += 76;
      } else y += 40;
      // 說的話（泡泡）
      const help = await svgImg(Pix.sprite(helpC, run.paws >= 2 || !L.f ? "love" : "happy"));
      if(help) g.drawImage(help, 106, y - 56, 112, 112);
      box(244, y - 44, CW - 244 - 110, 88, "#fff8ec", ink, 6);
      g.fillStyle = ink; g.beginPath(); g.moveTo(244, y - 10); g.lineTo(222, y); g.lineTo(244, y + 10); g.fill();
      g.font = F(38); g.fillText(run.msg || "", 280, y + 2);
      // 底下：名字、日期、網站
      const d = new Date(), ds = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}`;
      const fy = CH - 172;
      g.fillStyle = "rgba(90,59,46,.18)"; for(let x = 96; x < CW - 96; x += 24) g.fillRect(x, fy, 12, 4);
      g.fillStyle = ink; g.font = F(32); g.fillText(`${(ctx.me && ctx.me.name) || "我"}・${ds}`, 110, fy + 58);
      g.textAlign = "right"; g.fillStyle = "#e56f92"; g.font = F(36); g.fillText("喵的小窩", CW - 110, fy + 46);
      g.fillStyle = "#8f7365"; g.font = F(22); g.fillText("meow-nest.github.io", CW - 110, fy + 84); g.textAlign = "left";
      // 預覽
      const url = c.toDataURL("image/png");
      const ov = document.createElement("div"); ov.className = "vdCardOv";
      ov.innerHTML = `<div class="vdCardIn"><img alt="聲音畫畫卡片" src="${url}"><div class="vdBtns"><button class="btn" data-c="save">存到手機</button><button class="btn sub" data-c="x">關閉</button></div><small>存不下來的話，長按圖片選「下載圖片」</small></div>`;
      document.body.appendChild(ov);
      run.cardOv = ov;
      ov.addEventListener("click", e => { if(e.target === ov) ov.remove(); });
      ov.querySelector("[data-c=x]").onclick = () => { tap(); ov.remove(); };
      ov.querySelector("[data-c=save]").onclick = async () => {
        tap();
        try{
          const blob = await new Promise(ok => c.toBlob(ok, "image/png")); const f = new File([blob], "聲音畫畫.png", { type:"image/png" });
          if(navigator.canShare && navigator.canShare({ files:[f] })){ await navigator.share({ files:[f] }); return; }
          const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); ctx.toast("卡片下載中");
        }catch(e){ if(e && e.name === "AbortError") return; ctx.toast("存不下來的話，長按圖片選「下載圖片」"); }
      };
    }

    // 切到背景（滑掉、鎖螢幕、切 App）就馬上關麥克風，回來停在選關
    const onVis = () => { if(document.hidden && (mode === "play" || mode === "cal")){ stopMic(); menu(); } };
    document.addEventListener("visibilitychange", onVis);
    menu();
    if(window.__mock) window.__vd = { st:() => st, play, calibrate, menu, run:() => run, mode:() => mode, card:makeCard };
    stopFn = () => { alive = false; document.removeEventListener("visibilitychange", onVis); cancelAnimationFrame(raf); stopMic(); try{ run && run.cardOv && run.cardOv.remove(); }catch(e){} try{ ac && ac.close(); }catch(e){} };
  },
  unmount(){ stopFn && stopFn(); stopFn = null; },
});
})();
