/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ */
// 年度回顧「我們的 2026」（12/31）：全部在這支手機上算，不上傳；圖卡只有數字，不放聊天內容
// app.js 呼叫 Recap.open(api)：api 給 B、me、members、mode…（看 app.js「年度回顧」那段）
(function(){
  const YEAR = 2026, Y0 = new Date("2026-01-01T00:00:00+08:00").getTime(), Y1 = new Date("2027-01-01T00:00:00+08:00").getTime();
  const PAGE = 500, MAXP = 240;   // 一次問 500 則、最多 12 萬則
  const SKIP = { memo:1, ping:1, pin:1, call:1, watch:1, game:1, truce:1, makeup:1, status:1, album:1, poll:1 };
  const PAIR = { couple:"一對", bestie:"閨蜜", bro:"兄弟", family:"一家人", solo:"我和我的貓" };
  const WE = { couple:"你們", bestie:"你們", bro:"你們", family:"你們家", solo:"你" };
  let A = null, R = null;   // A＝app 給的東西、R＝算出來的數字

  // ---------- 算數字 ----------
  async function fetchAll(prog){
    const B = A.B, out = []; let batch = await B.messages(PAGE), n = 0;
    while(batch && batch.length){
      batch.sort((a, b) => a.id - b.id); let stop = false;
      for(let i = batch.length - 1; i >= 0; i--){ const m = batch[i], t = new Date(m.created_at).getTime(); if(t >= Y1) continue; if(t < Y0){ stop = true; break; } out.push(m); }
      prog(out.length);
      if(stop || batch.length < PAGE || ++n >= MAXP) break;
      await new Promise(r => setTimeout(r, 120));
      batch = await B.messagesBefore(batch[0].id, PAGE);
    }
    return out;
  }
  const kOf = t => { const d = new Date(t + 8 * 3600e3); return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); };   // 台灣日期 20261231
  const hOf = t => new Date(t + 8 * 3600e3).getUTCHours();
  function longestStreak(){
    const st = A.daily; if(!st || !st.days || A.solo) return 0;
    const ks = Object.keys(st.days).filter(k => /^2026-\d+-\d+$/.test(k) && (A.dayDone(st, k, "m") || A.dayDone(st, k, "n")))
      .map(k => { const [y, m, d] = k.split("-").map(Number); return Date.UTC(y, m - 1, d) / 864e5; }).sort((a, b) => a - b);
    let best = 0, cur = 0, prev = -9;
    ks.forEach(d => { cur = d === prev + 1 ? cur + 1 : 1; prev = d; if(cur > best) best = cur; });
    return best;
  }
  function compute(rows){
    const ids = new Set(A.members.map(m => m.user_id));
    const r = { total:0, per:{}, day:{}, mon:Array(12).fill(0), hr:Array(24).fill(0), night:0, k:{ sticker:0, poke:0, letter:0, greet:0, image:0, voice:0 }, first:0 };
    rows.forEach(m => { if(SKIP[m.kind] || (m.sender && !ids.has(m.sender) && A.members.length)) return;
      const t = new Date(m.created_at).getTime(); if(!(t >= Y0 && t < Y1)) return;
      r.total++; r.per[m.sender] = (r.per[m.sender] || 0) + 1;
      const k = kOf(t); r.day[k] = (r.day[k] || 0) + 1; r.mon[Math.floor(k / 100) % 100 - 1]++;
      const h = hOf(t); r.hr[h]++; if(h < 4) r.night++;
      if(m.kind in r.k) r.k[m.kind]++;
      if(!r.first || t < r.first) r.first = t; });
    let bd = 0, bn = 0; for(const k in r.day) if(r.day[k] > bn){ bn = r.day[k]; bd = +k; }
    r.bestDay = bd; r.bestDayN = bn; r.days = Object.keys(r.day).length;
    r.bestMon = r.mon.indexOf(Math.max(...r.mon));
    r.bestHr = r.hr.indexOf(Math.max(...r.hr));
    r.streak = longestStreak();
    const c0 = A.members.map(m => m.created_at ? new Date(m.created_at).getTime() : 0).filter(Boolean);
    r.born = c0.length ? Math.min(...c0) : 0;
    r.age = r.born ? Math.max(1, Math.floor((Date.now() - r.born) / 864e5) + 1) : 0;
    r.hearts = A.hearts; r.cats = A.cats;
    r.award = award(r);
    return r;
  }
  // 年度稱號：由上往下找第一個符合的
  function award(r){
    const pair = PAIR[A.mode] || "一對", n = r.total || 1, solo = A.solo;
    const L = [
      [!solo && r.night >= 80 && r.night / n >= .12, "深夜聊天王", "半夜 0～4 點還在聊的" + pair, "moon"],
      [!solo && r.k.greet >= 120, "早安晚安準時獎", "每天都記得說早安晚安", "sun"],
      [!solo && r.k.poke >= 60, "戳戳狂魔", "一年戳了 " + r.k.poke + " 下", "bigpaw"],
      [!solo && r.k.letter >= 5, "情書寫手", "寫了 " + r.k.letter + " 封信", "mail"],
      [!solo && r.k.sticker >= 80 && r.k.sticker / n >= .2, "貼圖收藏家", "能用貼圖說的就不打字", "spark"],
      [!solo && r.total >= 3000, "話很多的" + pair, "一年說了 " + r.total.toLocaleString() + " 句話", "chat"],
      [r.streak >= 14, "天天見面獎", "連續 " + r.streak + " 天都有來打卡", "check"],
      [r.cats >= 12, "小貓收藏家", "收集了 " + r.cats + " 隻小貓", "paw"],
      [!solo && r.total > 0 && r.total < 150, "剛開始的小窩", "故事才正要開始", "flower"],
      [solo, "自己也很好", "一個人的小窩，一樣溫暖", "heart"],
      [true, "每天都在的小窩", "謝謝" + (WE[A.mode] || "你們") + "陪喵的小窩過了 2026", "heart"],
    ];
    const a = L.find(x => x[0]); return { t:a[1], d:a[2], ic:a[3] };
  }

  // ---------- 卡片（12/31 改版：像抽抽屋一樣撕開「2026 回憶卡包」，一張一張翻） ----------
  const E = s => A.esc(s);
  const fmtD = k => `${Math.floor(k / 100) % 100} 月 ${k % 100} 日`;
  const hrTxt = h => (h < 5 ? "半夜 " : h < 11 ? "早上 " : h < 13 ? "中午 " : h < 18 ? "下午 " : "晚上 ") + (h % 12 || 12) + " 點";
  const everyone = () => [{ user_id:A.me.uid, name:A.me.name, cat:A.me.cat }].concat(A.members.filter(m => m.user_id !== A.me.uid));
  const qOf = (v, a) => v >= a[2] ? "SSR" : v >= a[1] ? "SR" : v >= a[0] ? "R" : "N";
  const fmt = n => (n || 0).toLocaleString();
  const QN = { N:"普通", R:"稀有", SR:"超稀有", SSR:"特別稀有", UR:"超級無敵稀有" };
  function cards(){
    const r = R, ppl = everyone(), we = WE[A.mode] || "你們", pc = ppl.slice(0, 5).map(m => m.cat || "orange"), L = [];
    const mine = (A.catList && A.catList.length ? A.catList : pc).slice(0, 12);
    if(!A.solo && r.total){
      L.push({ sc:"msgs", q:qOf(r.total, [300, 1500, 5000]), num:fmt(r.total), d:{ cats:pc }, short:"一起傳的訊息",
        t:`一起傳了 ${fmt(r.total)} 則訊息`, s:ppl.slice(0, 6).map(m => `${E(m.name)} ${fmt(r.per[m.user_id])}`).join("・") + (r.first > Y0 + 864e5 * 3 ? `<br><small>從 ${fmtD(kOf(r.first))} 開始的紀錄</small>` : "") });
      L.push({ sc:"day", q:qOf(r.bestDayN, [40, 120, 300]), num:fmt(r.bestDayN), d:{ cats:pc, mon:Math.floor(r.bestDay / 100) % 100, day:r.bestDay % 100 }, short:"最熱鬧的一天",
        t:`最熱鬧的一天：${fmtD(r.bestDay)}`, s:`那天聊了 ${fmt(r.bestDayN)} 則・${r.bestMon + 1} 月是最愛聊天的月份` });
      L.push({ sc:"time", q:qOf(r.hr[r.bestHr], [150, 500, 1500]), num:String(r.bestHr).padStart(2, "0") + ":00", d:{ cats:pc, hr:r.bestHr }, short:"最常聊天的時間",
        t:`${we}是「${hrTxt(r.bestHr)}」的小窩`, s:r.night ? `半夜 0～4 點還聊了 ${fmt(r.night)} 則` : "晚上都有乖乖睡覺" });
      const K = [["poke", "戳了", "下", "戳一下"], ["letter", "寫了", "封情書", "情書"], ["sticker", "傳了", "張貼圖", "貼圖"]].filter(x => r.k[x[0]] > 0).sort((a, b) => r.k[b[0]] / (b[0] === "letter" ? .1 : 1) - r.k[a[0]] / (a[0] === "letter" ? .1 : 1))[0];
      if(K){ const v = r.k[K[0]]; L.push({ sc:"heart", q:qOf(v, [10, 50, 200]), num:fmt(v), d:{ cats:pc.slice(1).concat(pc[0]), kind:K[0] }, short:K[3],
        t:`${K[1]} ${fmt(v)} ${K[2]}`, s:K[0] === "poke" ? (v > 30 ? "手指很忙喔" : "每一下都是想念") : K[0] === "letter" ? "每一封都好好收著" : "能用貼圖說的就不打字" }); }
    } else {
      L.push({ sc:"house", q:qOf(r.age, [30, 100, 200]), num:fmt(r.age), d:{ cats:pc.length > 1 ? pc : [pc[0], mine[1] || "gray"] }, short:"小窩的第幾天", t:`小窩成立第 ${fmt(r.age)} 天`, s:"謝謝你一直回來" });
    }
    if(!A.solo && r.streak) L.push({ sc:"streak", q:qOf(r.streak, [3, 10, 30]), num:fmt(r.streak), d:{ cats:pc, streak:r.streak }, short:"連續打卡", t:`連續 ${r.streak} 天打卡`, s:"早安晚安，一天都沒漏" });
    else if(r.hearts > 0) L.push({ sc:"fish", q:qOf(r.hearts, [100, 500, 1500]), num:fmt(r.hearts), d:{ cats:pc }, short:A.solo ? "小魚乾" : "親密小魚乾", t:`${A.solo ? "小魚乾" : "親密小魚乾"} ${fmt(r.hearts)} 條`, s:A.ttl ? "現在的稱號就是證明" : "一條一條存起來的" });
    if(A.solo || !r.total || (!r.streak && !(r.hearts > 0))) L.push({ sc:"shelf", q:qOf(r.cats, [3, 6, 12]), num:fmt(r.cats), d:{ cats:mine }, short:"收集的小貓", t:`收集了 ${r.cats} 隻小貓`, s:"每一隻都是寶貝" });
    L.push({ sc:"award", q:"UR", num:"2026", d:{ cats:pc }, short:"年度稱號", t:r.award.t, s:r.award.d, ur:1 });
    return L;
  }
  const img = cv => { const i = document.createElement("img"); i.src = cv.toDataURL(); i.alt = ""; i.draggable = false; return i; };
  function snd(k){ const S = A.SFX; try{
    if(k === "tear"){ S.tone(1800, .18, { to:300, vol:.18, type:"sawtooth", lp:2400 }); S.tone(600, .3, { to:1400, vol:.12, type:"triangle", delay:.12 }); }
    else if(k === "flip") S.next(); else if(k === "glow") S.select(); else if(k === "ur") S.match(); else S.tap(); }catch(e){} }

  function show(){
    const L = cards(), RA = window.RecapArt, K = Math.max(2, Math.min(3, Math.floor(Math.min(innerWidth * .82 / 104, innerHeight * .56 / 144))));
    const o = document.createElement("div"); o.className = "rcp rx"; o.setAttribute("data-notap", "");
    o.innerHTML = `<div class="rxSky"></div><button class="rcX" aria-label="關閉">×</button><div class="rxDots">${L.map(() => "<i></i>").join("")}</div><div class="rxStage"></div><div class="rxHint"></div>`;
    document.body.appendChild(o); document.body.classList.add("rcOn"); mark(o); o.style.setProperty("--k", K);
    const stage = o.querySelector(".rxStage"), hint = o.querySelector(".rxHint"), dots = [...o.querySelectorAll(".rxDots i")];
    let i = -1, busy = 0, timers = [], anim = 0, idle = 0;
    const later = (f, ms) => timers.push(setTimeout(f, ms));
    const clear = () => { timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(anim); anim = 0; };
    const close = () => { clear(); clearTimeout(idle); o.remove(); document.body.classList.remove("rcOn"); };
    new MutationObserver((_, ob) => { if(!o.isConnected){ clear(); document.body.classList.remove("rcOn"); ob.disconnect(); } }).observe(document.body, { childList:true });
    o.querySelector(".rcX").onclick = e => { e.stopPropagation(); snd(); close(); };
    const tip = (t, ms) => { hint.classList.remove("on"); clearTimeout(idle); if(!t) return; idle = setTimeout(() => { hint.textContent = t; hint.classList.add("on"); }, ms); };
    // 1. 卡包
    const pk = RA.pack().toCanvas(K), pu = pk.toDataURL(), cut = 23 * K;
    stage.innerHTML = `<div class="rxIntro"><b>${A.solo ? "我的 2026" : "我們的 2026"}</b><span>${R.age ? `小窩成立第 ${fmt(R.age)} 天` : "這一年的回憶"}・裡面有 ${L.length} 張卡</span></div>
      <div class="rxPack" style="width:${104 * K}px;height:${144 * K}px"><img class="t" draggable="false" src="${pu}" style="clip-path:inset(0 0 calc(100% - ${cut}px) 0)"><img class="b" draggable="false" src="${pu}" style="clip-path:inset(${cut}px 0 0 0)"><i class="rxSlit" style="top:${cut}px"></i><em class="rxArrow" style="top:${cut - 14}px">往右滑開 ▸▸</em></div>`;
    const P = stage.querySelector(".rxPack"), top = P.querySelector(".t");
    let x0 = null, dx = 0;
    P.addEventListener("dragstart", e => e.preventDefault()); P.addEventListener("pointerdown", e => { e.preventDefault(); x0 = e.clientX; dx = 0; P.setPointerCapture(e.pointerId); top.style.transition = "none"; tip(""); });
    P.addEventListener("pointermove", e => { if(x0 === null) return; dx = Math.max(0, e.clientX - x0); top.style.transform = `translate(${dx * .9}px,${-dx * .08}px) rotate(${dx / 14}deg)`; P.style.setProperty("--g", Math.min(1, dx / 120)); });
    const up = () => { if(x0 === null) return; x0 = null; top.style.transition = "";
      if(dx > Math.min(110, 104 * K * .35)){ snd("tear"); P.classList.add("open"); top.style.transform = ""; later(() => { P.classList.add("gone"); stage.querySelector(".rxIntro").classList.add("gone"); }, 650); later(() => next(), 1150); }
      else { top.style.transform = ""; P.style.setProperty("--g", 0); tip("用手指往右滑，把卡包撕開", 1500); } };
    P.addEventListener("pointerup", up); P.addEventListener("pointercancel", up);
    tip("用手指往右滑，把卡包撕開", 3500);
    // 2. 一張一張翻
    function next(){ clear(); if(i >= L.length - 1) return album(); i++; const c = L[i]; dots.forEach((d, j) => d.className = j < i ? "done" : j === i ? "on" : "");
      if(c.ur) return urCut(c);
      busy = 1; const front = img(RA.draw(c).toCanvas(K)), bk = img(RA.back().toCanvas(K));
      stage.innerHTML = `<div class="rxCard q${c.q}" style="width:${104 * K}px;height:${144 * K}px"><div class="rxIn"><div class="rxF"></div><div class="rxB"></div></div></div>
        <div class="rxTxt"><span class="rxQ q${c.q}">${c.q}・${QN[c.q]}</span><b>${E(c.t)}</b><p>${c.s}</p></div>`;
      stage.querySelector(".rxF").appendChild(front); stage.querySelector(".rxB").appendChild(bk);
      const card = stage.querySelector(".rxCard"), big = c.q === "SR" || c.q === "SSR";
      requestAnimationFrame(() => card.classList.add("in"));
      later(() => { if(big){ card.classList.add("glow"); snd("glow"); } }, 420);
      later(() => { card.classList.add("flip"); snd("flip"); }, big ? 1250 : 650);
      later(() => { stage.querySelector(".rxTxt").classList.add("on"); busy = 0; tip("點畫面任何地方，看下一張", 3500); if(c.q === "SSR") sparkle(card); }, big ? 1850 : 1200);
    }
    function finish(){ clear(); const card = stage.querySelector(".rxCard"); if(card) card.classList.add("in", "flip", "now"); const t = stage.querySelector(".rxTxt"); if(t) t.classList.add("on"); busy = 0; }
    function sparkle(el){ for(let k = 0; k < 14; k++){ const s = document.createElement("i"); s.className = "rxSp"; s.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 100}%;animation-delay:${Math.random() * 1.4}s`; el.appendChild(s); } }
    // 3. UR 全螢幕動畫：一滴光掉下來→炸開→光芒轉→卡片出現（卡片會動）
    function urCut(c){ busy = 1; snd("glow");
      stage.innerHTML = `<div class="rxCut"><i class="rxDrop"></i><i class="rxRays"></i><i class="rxFlash"></i>
        <div class="rxCard qUR ur" style="width:${104 * K}px;height:${144 * K}px"><div class="rxIn"><div class="rxF"><canvas></canvas></div></div><i class="rxSheen"></i></div>
        <div class="rxTxt"><span class="rxQ qUR">UR・${QN.UR}</span><small>2026 年度稱號</small><b class="aw">${E(c.t)}</b><p>${E(c.s)}</p></div></div>`;
      const cut = stage.querySelector(".rxCut"), cv = stage.querySelector(".rxF canvas"), g = cv.getContext("2d"); cv.width = 104 * K; cv.height = 144 * K; g.imageSmoothingEnabled = false;
      let f = 0, last = 0; const loop = t => { if(t - last > 140){ last = t; f++; g.clearRect(0, 0, cv.width, cv.height); g.drawImage(RA.draw(c, f / 24).toCanvas(1), 0, 0, cv.width, cv.height); } anim = requestAnimationFrame(loop); };
      anim = requestAnimationFrame(loop);
      requestAnimationFrame(() => cut.classList.add("s1"));
      later(() => { cut.classList.add("s2"); snd("ur"); }, 900);
      later(() => { cut.classList.add("s3"); sparkle(stage.querySelector(".rxCard")); }, 1300);
      later(() => { cut.classList.add("s4"); busy = 0; tip("點畫面任何地方，看收藏冊", 4000); }, 2300);
      finish = () => { timers.forEach(clearTimeout); timers = []; cut.classList.add("s1", "s2", "s3", "s4"); busy = 0; };
    }
    // 4. 收藏冊＋分享圖卡
    function album(){ clear(); i = L.length; dots.forEach(d => d.className = "done"); tip("");
      stage.innerHTML = `<div class="rxAlb"><b class="rxAT">${A.solo ? "我的 2026" : "我們的 2026"}・收藏冊</b><div class="rxGrid"></div>
        <div class="rcPrev" id="rcPrev"><span>做圖卡中…</span></div>
        <div class="rcBtns"><button class="rcB" data-share>存圖片・分享</button>${A.solo ? "" : `<button class="rcB m" data-chat>傳到聊天室</button>`}</div>
        <button class="rxAgain" data-again>再看一次</button><p class="rcS">2027 也請多多指教</p></div>`;
      const gr = stage.querySelector(".rxGrid"); L.forEach(c => { const d = document.createElement("div"); d.className = "rxMini q" + c.q; d.appendChild(img(RA.draw(c).toCanvas(2))); d.insertAdjacentHTML("beforeend", `<span>${E(c.short)}</span>`); gr.appendChild(d); });
      stage.querySelector("[data-again]").onclick = e => { e.stopPropagation(); snd(); i = -1; next(); };
      endPage(stage, L);
    }
    let finishOrig = finish;
    o.addEventListener("click", e => { if(e.target.closest("button,.rcPrev,.rxPack,.rxAlb")) return; if(i < 0) return; if(busy){ finish(); return; } finish = finishOrig; snd(); next(); });
  }

  // 開著回顧時，其他禮物、問卷彈窗先不要跳（它們會等畫面上沒有 .careModal）
  function mark(host){ const m = document.createElement("div"); m.className = "careModal rcMark"; m.style.display = "none"; host.appendChild(m); }

  // ---------- 分享圖卡 1080×1350：收藏冊的樣子 ----------
  async function card(L){
    const RA = window.RecapArt, W = 1080, H = 1350, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d"); g.imageSmoothingEnabled = false;
    try{ await document.fonts.load('40px "Cubic11"'); }catch(e){}
    const F = s => `${s}px "Cubic11","PingFang TC","Noto Sans TC",sans-serif`;
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#1c1a4a"); gr.addColorStop(.6, "#2e2a6e"); gr.addColorStop(1, "#5a3c8c"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    let sd = 7; const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
    for(let k = 0; k < 140; k++){ const x = Math.floor(rnd() * W / 6) * 6, y = Math.floor(rnd() * H / 6) * 6, r = rnd(); g.fillStyle = r < .3 ? "#ffe9a8" : r < .5 ? "#d9ccff" : "#ffffff"; g.globalAlpha = .35 + rnd() * .5;
      if(r < .1){ g.fillRect(x - 6, y, 18, 6); g.fillRect(x, y - 6, 6, 18); } else g.fillRect(x, y, 6, 6); } g.globalAlpha = 1;
    const n = L.length, cols = n <= 4 ? 2 : 3, rows = Math.ceil(n / cols), k = n <= 4 ? 3 : 3, cw = 104 * k, ch = 144 * k, gx = cols === 2 ? 60 : 24, lab = 54;
    const avail = H - 210 - 100, sc = Math.min(1, avail / (rows * (ch + lab) + (rows - 1) * 16)), w2 = cw * sc, h2 = ch * sc;
    g.textAlign = "center"; g.fillStyle = "#ffe9a8"; g.font = F(92); g.fillText("2026", W / 2, 110);
    g.fillStyle = "#ffffff"; g.font = F(44); g.fillText((A.solo ? "我的" : "我們的") + "回憶收藏冊", W / 2, 172);
    const ox = (W - (cols * w2 + (cols - 1) * gx)) / 2;
    for(let j = 0; j < n; j++){ const c = L[j], col = j % cols, row = Math.floor(j / cols), last = row === rows - 1, rowN = last ? n - row * cols : cols;
      const x = (W - (rowN * w2 + (rowN - 1) * gx)) / 2 + col * (w2 + gx), y = 210 + row * (h2 + lab + 16);
      if(c.ur){ g.fillStyle = "rgba(255,215,106,.25)"; g.fillRect(x - 12, y - 12, w2 + 24, h2 + 24); }
      g.drawImage(RA.draw(c, .3).toCanvas(1), x, y, w2, h2);
      g.fillStyle = c.ur ? "#ffd76a" : "#ffffff"; g.font = F(c.ur ? 34 : 30); g.fillText(c.ur ? c.t : c.short, x + w2 / 2, y + h2 + 40); }
    g.fillStyle = "#ffffff"; g.font = F(44); g.fillText("喵", W / 2 - 66, 1306); g.fillStyle = "#7fd1a8"; g.font = F(32); g.fillText("的", W / 2 - 16, 1306); g.fillStyle = "#ffb3c6"; g.font = F(44); g.fillText("小窩", W / 2 + 50, 1306);
    return cv;
  }
  async function endPage(stage, L){
    const pv = stage.querySelector("#rcPrev"); let cv = null, url = "";
    try{ cv = await card(L); url = cv.toDataURL("image/png"); if(pv && pv.isConnected) pv.innerHTML = `<img src="${url}" alt="我們的 2026">`; }catch(e){ console.error(e); if(pv) pv.innerHTML = "<span>圖卡做不出來，等一下再試試</span>"; }
    const sb = stage.querySelector("[data-share]"); if(sb) sb.onclick = async e => { e.stopPropagation(); if(!cv) return; snd();
      const blob = await new Promise(r => cv.toBlob(r, "image/png")), name = "喵的小窩_2026.png";
      try{ const f = new File([blob], name, { type:"image/png" }); if(navigator.canShare && navigator.canShare({ files:[f] })){ await navigator.share({ files:[f], title:"我們的 2026" }); return; } }catch(x){ if(x && x.name === "AbortError") return; }
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); A.toast("圖片存好了"); };
    const cb = stage.querySelector("[data-chat]"); if(cb) cb.onclick = async e => { e.stopPropagation(); if(cb.disabled) return; cb.disabled = true; snd(); const r = R;
      const t = r.total ? `📅 我們的 2026\n一起傳了 ${r.total.toLocaleString()} 則訊息，最熱鬧的是 ${fmtD(r.bestDay)}\n${WE[A.mode] || "你們"}是「${hrTxt(r.bestHr)}」的小窩\n年度稱號：${r.award.t}\n2027 也請多多指教！` : `📅 我們的 2026\n年度稱號：${r.award.t}\n2027 也請多多指教！`;
      const ok = await A.say(t); A.toast(ok ? "傳到聊天室了" : "沒有傳出去，等一下再試試"); if(!ok) cb.disabled = false; };
  }

  // ---------- 入口 ----------
  async function open(api){
    if(document.querySelector(".rcp,.rcLoad")) return;
    A = api;
    const L = document.createElement("div"); L.className = "rcp rcLoad"; L.innerHTML = `<div class="rcLd">${A.sprite(A.me.cat || "orange", "happy")}<b>正在翻 2026 的回憶…</b><span id="rcN"></span><button class="rcX" aria-label="關閉">×</button></div>`;
    document.body.appendChild(L); mark(L); let gone = false; L.querySelector(".rcX").onclick = () => { gone = true; L.remove(); };
    try{
      const rows = A.solo ? [] : await fetchAll(n => { const e = document.getElementById("rcN"); if(e) e.textContent = n ? `已經看了 ${n.toLocaleString()} 則` : ""; });
      if(gone) return;
      R = compute(rows);
    }catch(e){ console.error(e); if(!gone){ L.remove(); A.toast("回憶讀不出來，等一下再試試"); } return; }
    const ks = new Set(everyone().map(m => m.cat || "orange").concat((A.catList || []).slice(0, 12)));
    await Promise.all([...ks].map(c => window.RecapArt.loadCat(c, A.sprite(c, "happy")))); if(gone) return;
    L.remove(); show();
  }
  window.Recap = { open, _compute: rows => compute(rows), _award: award };
})();
