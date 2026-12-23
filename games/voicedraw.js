/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ */
// 聲音畫畫（12/23 試玩版，owner:true＝只有站長小窩看得到）
// 用聲音的高低當畫筆：筆自己從左往右走，唱高往上、唱低往下，不出聲就不畫。描得越貼虛線分數越高。
// 麥克風只在手機上當下分析音高，不錄音、不存檔、不上傳。
(function(){
const LV = [
  { n:"平平的地平線", t:"穩住同一個音就好", sec:9,  f:x => 0 },
  { n:"上坡",         t:"音慢慢變高",       sec:9,  f:x => -0.7 + 1.4 * x },
  { n:"小山",         t:"先上去再下來",     sec:10, f:x => 0.6 - 1.3 * Math.sin(Math.PI * x) },
  { n:"樓梯",         t:"一階一階往上跳",   sec:11, f:x => -0.75 + 0.5 * Math.min(3, Math.floor(x * 4)) },
  { n:"波浪",         t:"高低高低",         sec:11, f:x => 0.55 * Math.sin(x * Math.PI * 4) },
  { n:"貓耳朵",       t:"兩個尖尖的耳朵",   sec:12, f:x => { const p = x < .5 ? x * 2 : (x - .5) * 2; return 0.6 - 1.3 * (1 - Math.abs(p * 2 - 1)); } },
  { n:"彩虹",         t:"大大的半圓",       sec:12, f:x => 0.75 - 1.5 * Math.sqrt(Math.max(0, 1 - (2 * x - 1) ** 2)) },
  { n:"心跳",         t:"平…咚！平…咚！",   sec:12, f:x => { const p = (x * 3) % 1; return p > .42 && p < .5 ? -0.85 : p >= .5 && p < .58 ? 0.6 : 0.15; } },
];
let stopFn = null;
const RANGES = { s:5, m:7, l:10 };   // 上下各幾個半音
const LS = "mw_vdraw";
const ld = () => { try{ return JSON.parse(localStorage.getItem(LS) || "{}") || {}; }catch(e){ return {}; } };
const sv = o => { try{ localStorage.setItem(LS, JSON.stringify(o)); }catch(e){} };

// 自相關找音高（人聲 80～1000Hz）
function pitchOf(buf, sr){
  let rms = 0; for(let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
  rms = Math.sqrt(rms / buf.length); if(rms < 0.012) return { f:0, v:rms };
  const N = buf.length, minL = Math.floor(sr / 1000), maxL = Math.floor(sr / 80);
  let best = -1, bestL = 0, prev = 0, rising = false;
  const c = new Float32Array(maxL + 2);
  for(let L = minL; L <= maxL + 1; L++){ let s = 0; for(let i = 0; i < N - L; i++) s += buf[i] * buf[i + L]; c[L] = s; }
  let e0 = 0; for(let i = 0; i < N; i++) e0 += buf[i] * buf[i];
  for(let L = minL + 1; L <= maxL; L++){ if(c[L] > c[L - 1] && c[L] >= c[L + 1] && c[L] > best){ best = c[L]; bestL = L; } }
  if(!bestL || best / e0 < 0.45) return { f:0, v:rms };
  const a = c[bestL - 1], b = c[bestL], d = c[bestL + 1], sh = (a - d) / (2 * (a - 2 * b + d) || 1);
  return { f: sr / (bestL + (isFinite(sh) ? sh : 0)), v:rms };
}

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
    const st = Object.assign({ lv:0, best:{}, rng:"m", c0:0 }, ld());
    let alive = true, raf = 0, ac = null, an = null, stream = null, osc = null, buf = null;
    let mode = "menu", run = null, cur = { f:0, y:null, on:false };
    const catC = (ctx.me && ctx.me.cat) || "orange";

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
    function readPitch(){
      if(!an) return { f:0 };
      an.getFloatTimeDomainData(buf);
      return pitchOf(buf, ac.sampleRate);
    }

    // ===== 畫面 =====
    function menu(){
      mode = "menu"; cancelAnimationFrame(raf);
      const paws = n => [0,1,2].map(i => `<i class="${i < n ? "on" : ""}">${Pix.icon("paw")}</i>`).join("");
      el.innerHTML = `<div class="vdTop"><div class="vdHero">${Pix.sprite(catC, "happy")}</div>
        <div><h3>聲音畫畫</h3><p>唱高往上、唱低往下，不出聲就不畫。<br>哼、喵、唱都可以，聲音不會被錄下來。</p></div></div>
        <div class="vdCal">${st.c0 ? `你的基準音：<b>${noteName(st.c0)}</b>` : `先找你最舒服的音`} <button class="btn sub" id="vdCalB">${st.c0 ? "重新找" : "開始找"}</button></div>
        <div class="vdRng">音域 ${["s","m","l"].map(k => `<button data-r="${k}" class="${st.rng === k ? "on" : ""}">${{s:"窄",m:"中",l:"寬"}[k]}</button>`).join("")}<small>上下差越多，畫筆越難動</small></div>
        <div class="vdLv">${LV.map((L, i) => `<button data-lv="${i}"><canvas width="120" height="64" data-pv="${i}"></canvas><b>${i + 1}. ${esc(L.n)}</b><span class="vdPaw">${paws(st.best[i] || 0)}</span></button>`).join("")}
          <button data-lv="free"><div class="vdFreeIc">${Pix.icon("star")}</div><b>自由畫</b><span class="vdPaw">想怎麼唱就怎麼畫</span></button></div>`;
      el.querySelectorAll("canvas[data-pv]").forEach(c => { const g = c.getContext("2d"); drawTarget(g, LV[+c.dataset.pv].f, c.width, c.height, 3, "#f08aa0"); });
      el.querySelector("#vdCalB").onclick = () => { SFX.tap && SFX.tap(); calibrate(); };
      el.querySelectorAll("[data-r]").forEach(b => b.onclick = () => { st.rng = b.dataset.r; sv(st); SFX.tap && SFX.tap(); menu(); });
      el.querySelectorAll("[data-lv]").forEach(b => b.onclick = () => { if(b.disabled) return; SFX.tap && SFX.tap(); if(!st.c0){ calibrate(b.dataset.lv); return; } play(b.dataset.lv === "free" ? -1 : +b.dataset.lv); });
    }
    const NN = ["La","La#","Si","Do","Do#","Re","Re#","Mi","Fa","Fa#","Sol","Sol#"];
    function noteName(s){ const r = Math.round(s); return NN[((r % 12) + 12) % 12]; }
    function noMic(){ el.innerHTML = `<div class="vdMsg">${Pix.sprite(catC, "sad")}<p>沒辦法使用麥克風<br><small>請在瀏覽器的網站設定裡允許麥克風，再按一次</small></p><button class="btn" id="vdBk">回去</button></div>`; el.querySelector("#vdBk").onclick = menu; }

    async function calibrate(after){
      if(!(await startMic())){ noMic(); return; }
      mode = "cal"; cancelAnimationFrame(raf);
      el.innerHTML = `<div class="vdMsg">${Pix.sprite(catC, "normal")}<p><b>哼一個你覺得最舒服的音</b><br><small>像平常說話那樣，不用太高也不用太低，撐 2 秒</small></p>
        <div class="vdBar"><i id="vdCalP"></i></div><p id="vdCalT" class="vdHint">等你出聲…</p><button class="btn sub" id="vdBk">取消</button></div>`;
      el.querySelector("#vdBk").onclick = menu;
      const got = []; let t0 = 0;
      const step = () => {
        if(!alive || mode !== "cal") return;
        const p = readPitch();
        if(p.f){ got.push(semi(p.f)); if(!t0) t0 = performance.now(); }
        const pr = Math.min(1, got.length / 90);
        const bar = el.querySelector("#vdCalP"); if(bar) bar.style.width = (pr * 100) + "%";
        const tx = el.querySelector("#vdCalT"); if(tx) tx.textContent = p.f ? "很好，繼續～ " + noteName(semi(p.f)) : got.length ? "再撐一下下" : "等你出聲…";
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

    function drawTarget(g, f, W, H, lw, col){
      g.save(); g.strokeStyle = col; g.lineWidth = lw; g.setLineDash([lw * 2.2, lw * 1.6]); g.lineCap = "round"; g.beginPath();
      for(let i = 0; i <= 200; i++){ const x = i / 200, y = f(x); const px = x * W, py = H / 2 + y * H * 0.42; i ? g.lineTo(px, py) : g.moveTo(px, py); }
      g.stroke(); g.restore();
    }
    function gridBg(g, W, H){
      g.fillStyle = "#fffaf2"; g.fillRect(0, 0, W, H);
      g.strokeStyle = "#efe2cf"; g.lineWidth = 1; const s = W / 24;
      for(let x = s; x < W; x += s){ g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
      for(let y = s; y < H; y += s){ g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    }

    async function play(i){
      if(!(await startMic())){ noMic(); return; }
      mode = "play"; cancelAnimationFrame(raf);
      const L = i >= 0 ? LV[i] : { n:"自由畫", t:"想怎麼唱就怎麼畫", sec:14, f:null };
      el.innerHTML = `<div class="vdHead"><button class="btn sub" id="vdBk">◀</button><div><b>${i >= 0 ? (i + 1) + ". " : ""}${esc(L.n)}</b><small>${esc(L.t)}</small></div><div class="vdSc" id="vdSc"></div></div>
        <div class="vdStage"><canvas id="vdCv"></canvas><div class="vdPen" id="vdPen">${Pix.sprite(catC, "normal")}</div><div class="vdMeter"><i id="vdNow"></i></div>
        <div class="vdCount" id="vdCount">3</div></div>
        <p class="vdHint" id="vdHint">準備好了嗎？</p>`;
      el.querySelector("#vdBk").onclick = menu;
      const cv = el.querySelector("#vdCv"), stage = cv.parentElement;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = stage.clientWidth, H = Math.round(W * 0.72);
      cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + "px"; stage.style.height = H + "px";
      const g = cv.getContext("2d"); g.scale(dpr, dpr);
      run = { i, L, W, H, g, pts:[], t0:0, y:null, last:0 };
      const base = () => { gridBg(g, W, H); if(L.f) drawTarget(g, L.f, W, H, 4, "#f08aa0"); };
      base();
      // 倒數
      const cnt = el.querySelector("#vdCount"); let n = 3;
      const cd = () => { if(!alive || mode !== "play") return; if(n > 0){ cnt.textContent = n; SFX.tone && SFX.tone(660, .08); n--; setTimeout(cd, 650); } else { cnt.textContent = "唱！"; SFX.tone && SFX.tone(990, .12); setTimeout(() => cnt.remove(), 500); run.t0 = performance.now(); raf = requestAnimationFrame(loop); } };
      cd();
      const pen = el.querySelector("#vdPen"), meter = el.querySelector("#vdNow"), hint = el.querySelector("#vdHint");
      const R = RANGES[st.rng] || 7;
      function loop(t){
        if(!alive || mode !== "play") return;
        const x = Math.min(1, (t - run.t0) / (L.sec * 1000));
        const p = readPitch();
        let y = null;
        if(p.f){ let d = semi(p.f) - st.c0; while(d > 18) d -= 12; while(d < -18) d += 12; y = Math.max(-1.15, Math.min(1.15, -d / R)); }
        if(y !== null) run.y = run.y === null ? y : run.y + (y - run.y) * 0.35;
        const on = y !== null;
        const px = x * W, py = H / 2 + (run.y ?? 0) * H * 0.42;
        if(on){
          const prev = run.pts[run.pts.length - 1];
          const tgt = L.f ? L.f(x) : null, err = tgt === null ? 0 : Math.abs((run.y) - tgt);
          g.strokeStyle = !L.f ? `hsl(${(x * 360) | 0} 70% 55%)` : err < .18 ? "#3f9c76" : err < .4 ? "#e3a03c" : "#c9576d";
          g.lineWidth = err < .18 ? 7 : 5; g.lineCap = "round";
          if(prev && prev.on && px - prev.x < 8){ g.beginPath(); g.moveTo(prev.x, prev.y); g.lineTo(px, py); g.stroke(); }
          else { g.beginPath(); g.arc(px, py, g.lineWidth / 2, 0, 7); g.fillStyle = g.strokeStyle; g.fill(); }
        }
        run.pts.push({ x:px, y:py, on, nx:x, ny:run.y });
        pen.style.transform = `translate(${px - 22}px, ${py - 40}px)`;
        pen.classList.toggle("sing", on);
        if(meter) meter.style.top = (50 + (run.y ?? 0) * 42) + "%";
        meter && meter.classList.toggle("on", on);
        if(hint) hint.textContent = on ? (L.f ? (Math.abs(run.y - L.f(x)) < .18 ? "好準！" : run.y > L.f(x) ? "再高一點 ↑" : "再低一點 ↓") : "♪ " + noteName(semi(p.f))) : "出聲音才會畫喔";
        if(x >= 1){ finish(); return; }
        raf = requestAnimationFrame(loop);
      }
    }

    function finish(){
      mode = "end";
      const { i, L, g, W, H, pts } = run;
      let score = 100, paws = 3;
      if(L.f){
        let tot = 0, n = 0;
        for(let k = 0; k <= 60; k++){
          const x = k / 60; let near = null, dx = 1e9;
          for(const p of pts){ const d = Math.abs(p.nx - x); if(d < dx){ dx = d; near = p; } }
          const e = near && near.on ? Math.abs(near.ny - L.f(x)) : 1;
          tot += Math.max(0, 1 - e / 0.45); n++;
        }
        score = Math.round(tot / n * 100);
        paws = score >= 82 ? 3 : score >= 66 ? 2 : score >= 45 ? 1 : 0;
        if(L.f) drawTarget(g, L.f, W, H, 3, "rgba(240,138,160,.85)");
        if(paws > (st.best[i] || 0)) st.best[i] = paws;
        if(paws >= 1 && i === st.lv && st.lv < LV.length - 1) st.lv++;
        sv(st);
      }
      (paws >= 2 ? SFX.level : SFX.match) && (paws >= 2 ? SFX.level() : SFX.match());
      const msg = !L.f ? "畫好了！" : paws === 3 ? "完美！你是音準大師喵" : paws === 2 ? "很棒！差一點點就滿分" : paws === 1 ? "過關了～再練練會更準" : "有點歪歪的，再試一次吧";
      const pawsH = L.f ? `<div class="vdPaw big">${[0,1,2].map(k => `<i class="${k < paws ? "on" : ""}">${Pix.icon("paw")}</i>`).join("")}</div><div class="vdScore">${score} 分</div>` : "";
      const box = document.createElement("div"); box.className = "vdEnd";
      box.innerHTML = `${pawsH}<p>${msg}</p><div class="vdBtns"><button class="btn sub" data-a="menu">選關</button><button class="btn sub" data-a="save">存圖</button><button class="btn sub" data-a="again">再一次</button>${L.f && i < LV.length - 1 && st.lv > i ? `<button class="btn" data-a="next">下一關</button>` : ""}</div>`;
      el.querySelector(".vdStage").after(box);
      const h = el.querySelector("#vdHint"); if(h) h.textContent = "";
      el.querySelector("#vdPen").classList.remove("sing");
      box.querySelectorAll("[data-a]").forEach(b => b.onclick = () => {
        SFX.tap && SFX.tap(); const a = b.dataset.a;
        if(a === "menu") menu(); else if(a === "again") play(i); else if(a === "next") play(i + 1);
        else if(a === "save"){ try{ const c = el.querySelector("#vdCv"); const ln = document.createElement("a"); ln.href = c.toDataURL("image/png"); ln.download = "聲音畫畫.png"; ln.click(); }catch(e){ ctx.toast("存不了圖"); } }
      });
    }

    menu();
    if(window.__mock) window.__vd = { st:() => st, play, calibrate, run:() => run, mode:() => mode };
    stopFn = () => { alive = false; cancelAnimationFrame(raf); stopMic(); try{ ac && ac.close(); }catch(e){} };
  },
  unmount(){ stopFn && stopFn(); stopFn = null; },
});
})();
