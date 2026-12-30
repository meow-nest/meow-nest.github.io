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
    people(rows, r);
    r.hearts = A.hearts; r.cats = A.cats;
    r.award = award(r);
    return r;
  }
  // 每個人的小統計：誰先開口、誰晚睡、誰回得快、口頭禪
  function people(rows, r){
    const ids = new Set(A.members.map(m => m.user_id)), P = {}, nights = new Set();
    const per = u => P[u] || (P[u] = { n:0, late:0, first:0, stk:0, poke:0, len:0, txt:0, gaps:[], w:{} });
    let lastDay = 0, prev = null;
    rows.map(m => ({ m, t:new Date(m.created_at).getTime() })).filter(x => x.t >= Y0 && x.t < Y1 && !SKIP[x.m.kind] && (!A.members.length || ids.has(x.m.sender)))
      .sort((a, b) => a.t - b.t).forEach(({ m, t }) => {
        const u = m.sender, p = per(u), h = hOf(t); p.n++;
        if(h >= 23 || h < 4) p.late++;
        if(h >= 21 || h < 4) nights.add(kOf(t - 4 * 3600e3));
        const dk = kOf(t - 4 * 3600e3); if(dk !== lastDay){ p.first++; lastDay = dk; }
        if(prev && prev.u !== u && t - prev.t < 6 * 3600e3) p.gaps.push(t - prev.t);
        prev = { u, t };
        if(m.kind === "sticker") p.stk++; else if(m.kind === "poke") p.poke++;
        else if(m.kind === "text"){ const b = String(m.body || "").trim().toLowerCase().replace(/(.)\1{2,}/gu, "$1$1$1"); p.len += [...b].length; p.txt++;
          if(b && [...b].length <= 10 && !/https?:|[<>]/.test(b)) p.w[b] = (p.w[b] || 0) + 1; }
      });
    Object.values(P).forEach(p => { const g = p.gaps.sort((a, b) => a - b); p.med = g.length >= 5 ? g[Math.floor(g.length / 2)] / 6e4 : 0;
      let bw = "", bn = 1; for(const k in p.w) if(p.w[k] > bn){ bn = p.w[k]; bw = k; } p.word = bn >= 3 ? bw : ""; p.wordN = bn; p.avg = p.txt ? p.len / p.txt : 0; delete p.w; delete p.gaps; });
    r.P = P; r.nights = nights.size;
    // 每個人一個稱號（分數＝跟大家平均比，一人一個不重複）
    const ms = A.members.filter(m => P[m.user_id] && P[m.user_id].n >= 10), k = ms.length, sum = f => ms.reduce((a, m) => a + f(P[m.user_id]), 0) || 1;
    const avgMed = ms.filter(m => P[m.user_id].med).reduce((a, m, _, l) => a + P[m.user_id].med / l.length, 0), avgLen = sum(p => p.avg) / (k || 1);
    const T = [
      ["first", "每天先開口", p => `一年裡有 ${p.first} 天，第一句話是你說的`, p => p.first / sum(q => q.first) * k],
      ["late", "深夜話癆", p => `晚上 11 點以後還講了 ${p.late.toLocaleString()} 句`, p => p.late / sum(q => q.late) * k * 1.05],
      ["fast", "秒回小天使", p => `回訊息平均只要 ${Math.max(1, Math.round(p.med))} 分鐘`, p => p.med && avgMed ? avgMed / p.med * 1.1 : 0],
      ["stk", "貼圖製造機", p => `傳了 ${p.stk.toLocaleString()} 張貼圖`, p => p.stk / sum(q => q.stk) * k],
      ["poke", "戳戳狂魔", p => `戳了 ${p.poke.toLocaleString()} 下`, p => p.poke / sum(q => q.poke) * k],
      ["n", "話最多的那個", p => `一年說了 ${p.n.toLocaleString()} 句`, p => p.n / sum(q => q.n) * k * .95],
      ["long", "小作文家", p => `一則平均 ${Math.round(p.avg)} 個字`, p => avgLen ? p.avg / avgLen : 0],
      ["short", "一句話高手", p => `一則平均只有 ${Math.max(1, Math.round(p.avg))} 個字`, p => p.avg ? avgLen / p.avg * .95 : 0],
    ];
    const cand = []; ms.forEach(m => T.forEach(t => cand.push([t[3](P[m.user_id]) || 0, m.user_id, t])));
    cand.sort((a, b) => b[0] - a[0]); const done = new Set(), used = new Set();
    cand.forEach(([sc, u, t]) => { if(done.has(u) || used.has(t[0]) || sc <= 0) return; done.add(u); used.add(t[0]); P[u].role = [t[1], t[2](P[u])]; });
    A.members.forEach(m => { const p = per(m.user_id); if(!p.role) p.role = ["安靜的守護者", "話不多，但一直都在"]; });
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
  const fmt = n => (n || 0).toLocaleString();
  // 每一頁：sc＝畫面、k＝小標、num／u＝大數字、s＝說明
  function cards(){
    const r = R, ppl = everyone(), we = WE[A.mode] || "你們", pc = ppl.slice(0, 5).map(m => m.cat || "orange"), L = [];
    const mine = (A.catList && A.catList.length ? A.catList : pc).slice(0, 12);
    L.push({ sc:"open", d:{ cats:pc }, k:A.solo ? "我的 2026" : "我們的 2026", num:r.age ? fmt(r.age) : "", u:r.age ? "天" : "", pre:r.age ? "小窩成立第" : "", s:"一起來看看這一年", open:1 });
    if(!A.solo && r.total){
      L.push({ sc:"msgs", d:{ cats:pc }, k:"這一年", pre:`${we}一共傳了`, num:fmt(r.total), u:"則訊息", short:"一起傳的訊息",
        s:ppl.slice(0, 6).map(m => `${E(m.name)} ${fmt(r.per[m.user_id])}`).join("・") + (r.first > Y0 + 864e5 * 3 ? `<br><small>從 ${fmtD(kOf(r.first))} 開始的紀錄</small>` : "") });
      L.push({ sc:"day", d:{ cats:pc, mon:Math.floor(r.bestDay / 100) % 100, day:r.bestDay % 100 }, k:"最熱鬧的一天", num:fmtD(r.bestDay), u:"", short:"最熱鬧的一天", v:fmtD(r.bestDay),
        s:`那天聊了 ${fmt(r.bestDayN)} 則・${r.bestMon + 1} 月是最愛聊天的月份` });
      L.push({ sc:"time", d:{ cats:pc, hr:r.bestHr }, k:"最常聊天的時間", pre:`${we}是`, num:hrTxt(r.bestHr), u:"的小窩", short:"最常聊天", v:hrTxt(r.bestHr),
        s:r.night ? `半夜 0～4 點還聊了 ${fmt(r.night)} 則` : "晚上都有乖乖睡覺" });
      const ms = ppl.filter(m => r.P[m.user_id]), V = f => ms.map(m => ({ m, v:f(r.P[m.user_id]) }));
      if(ms.length >= 2){
        L.push({ vs:1, best:"max", rows:V(p => p.first), fmtV:v => `${v} 天`, k:"每天誰先開口", short:"誰先開口", s:"一天裡第一句話是誰說的（凌晨 4 點換一天）" });
        if(ms.some(m => r.P[m.user_id].late)) L.push({ vs:1, best:"max", rows:V(p => p.late), fmtV:v => `${v.toLocaleString()} 句`, k:"誰比較晚睡", short:"誰比較晚睡", s:"晚上 11 點到凌晨 4 點說的話" });
        if(ms.filter(m => r.P[m.user_id].med).length >= 2) L.push({ vs:1, best:"min", rows:V(p => p.med).filter(x => x.v), fmtV:v => v < 1 ? "不到 1 分鐘" : `${Math.round(v)} 分鐘`, k:"誰回得比較快", short:"誰回得快", s:"對方傳完，平均多久回（6 小時內）" });
        if(ms.some(m => r.P[m.user_id].word)) L.push({ words:1, rows:ms.filter(m => r.P[m.user_id].word).map(m => ({ m, w:r.P[m.user_id].word, n:r.P[m.user_id].wordN })), k:"最常說的話", short:"口頭禪", s:"只在你的手機上算，不會上傳，也不會放進分享圖" });
      }
      const K = [["poke", "戳了", "下", "戳一下"], ["letter", "寫了", "封情書", "情書"], ["sticker", "傳了", "張貼圖", "貼圖"]].filter(x => r.k[x[0]] > 0).sort((a, b) => r.k[b[0]] / (b[0] === "letter" ? .1 : 1) - r.k[a[0]] / (a[0] === "letter" ? .1 : 1))[0];
      if(K){ const v = r.k[K[0]]; L.push({ sc:"heart", d:{ cats:pc.slice(1).concat(pc[0]), kind:K[0] }, k:"小小的心意", pre:K[1], num:fmt(v), u:K[2], short:K[3],
        s:K[0] === "poke" ? (v > 30 ? "手指很忙喔" : "每一下都是想念") : K[0] === "letter" ? "每一封都好好收著" : "能用貼圖說的就不打字" }); }
    } else if(!A.solo){
      L.push({ sc:"house", d:{ cats:pc.length > 1 ? pc : [pc[0], mine[1] || "gray"] }, k:"我們的小窩", pre:"小窩成立第", num:fmt(r.age), u:"天", short:"小窩的天數", s:"謝謝你們一直回來" });
    }
    if(!A.solo && r.streak) L.push({ sc:"streak", d:{ cats:pc, streak:r.streak }, k:"最長連續打卡", num:fmt(r.streak), u:"天", short:"連續打卡", s:"早安晚安，一天都沒漏" });
    if(r.hearts > 0 && (A.solo || !r.total)) L.push({ sc:"fish", d:{ cats:pc }, k:A.solo ? "小魚乾" : "親密小魚乾", num:fmt(r.hearts), u:"條", short:A.solo ? "小魚乾" : "親密小魚乾", s:A.ttl ? `現在的稱號：${A.ttl.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()}` : "一條一條存起來的" });
    if(!A.solo && r.P && ppl.filter(m => r.P[m.user_id] && r.P[m.user_id].n >= 10).length >= 2) L.push({ roles:1, rows:ppl.filter(m => r.P[m.user_id]).map(m => ({ m, t:r.P[m.user_id].role })), k:"你們各自的稱號", short:"各自的稱號", s:"照這一年聊天的樣子分的" });
    if(!A.solo && r.nights >= 3) L.push({ sc:"together", d:{ cats:pc }, k:"一起的晚上", pre:"這一年一起聊過", num:fmt(r.nights), u:"個晚上", short:"一起的晚上", s:"晚上 9 點以後還有話想說的日子" });
    if(A.solo || !r.total) L.push({ sc:"shelf", d:{ cats:mine }, k:"收集的小貓", num:fmt(r.cats), u:"隻", short:"收集的小貓", s:"每一隻都是寶貝" });
    L.push({ sc:"award", d:{ cats:pc }, k:"2026 年度稱號", num:r.award.t, u:"", short:"年度稱號", s:r.award.d, ur:1 });
    return L;
  }
  const img = cv => { const i = document.createElement("img"); i.src = cv.toDataURL(); i.alt = ""; i.draggable = false; return i; };
  function snd(k){ const S = A.SFX; try{
    if(k === "tear"){ S.tone(1800, .18, { to:300, vol:.18, type:"sawtooth", lp:2400 }); S.tone(600, .3, { to:1400, vol:.12, type:"triangle", delay:.12 }); }
    else if(k === "flip") S.next(); else if(k === "glow") S.select(); else if(k === "ur") S.match(); else S.tap(); }catch(e){} }

  // 畫面的底色（跟每一頁的畫面搭）
  const BG = { open:["#141238", "#3a2a6e"], msgs:["#4a2a5e", "#a0507a"], day:["#5a3a3a", "#c0786a"], time:["#1c2a5e", "#4a5aa0"], heart:["#5a2a4a", "#b05a8a"],
    streak:["#2a2458", "#8a6aa0"], vs:["#3a1e4e", "#a0466e"], words:["#1e3a5a", "#5a7ab0"], roles:["#3a2a14", "#a07a3a"], together:["#141238", "#3a2a6e"], fish:["#1e4a6a", "#4a9ac0"], house:["#141238", "#4a3a7a"], shelf:["#4a3020", "#a07050"], award:["#2a1a5a", "#8a3a8a"] };
  function show(){
    const L = cards(), RA = window.RecapArt;
    const o = document.createElement("div"); o.className = "rcp ry"; o.setAttribute("data-notap", "");
    o.innerHTML = `<div class="ryBg"></div><div class="rySky"></div><div class="rcTop">${L.concat([0]).map(() => `<i><b></b></i>`).join("")}</div><button class="rcX" aria-label="關閉">×</button><div class="ryStage"></div>`;
    document.body.appendChild(o); document.body.classList.add("rcOn"); mark(o);
    const stage = o.querySelector(".ryStage"), bg = o.querySelector(".ryBg"), bars = [...o.querySelectorAll(".rcTop i")];
    let i = -1, timers = [], anim = 0, done = true;
    const later = (f, ms) => timers.push(setTimeout(f, ms));
    const clear = () => { timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(anim); anim = 0; };
    const close = () => { clear(); o.remove(); document.body.classList.remove("rcOn"); };
    new MutationObserver((_, ob) => { if(!o.isConnected){ clear(); document.body.classList.remove("rcOn"); ob.disconnect(); } }).observe(document.body, { childList:true });
    o.querySelector(".rcX").onclick = e => { e.stopPropagation(); snd(); close(); };
    function go(k){ clear(); if(k < 0) k = 0; if(k > L.length) return; i = k; bars.forEach((b, j) => b.className = j < i ? "done" : j === i ? "on" : "");
      if(i === L.length) return endView();
      const c = L[i], col = BG[c.sc] || (c.vs ? BG.vs : c.words ? BG.words : c.roles ? BG.roles : BG.open); bg.style.background = `linear-gradient(${col[0]},${col[1]})`;
      if(c.vs || c.words || c.roles) return boxPage(c);
      const numeric = /^[\d,]+$/.test(c.num || "");
      stage.innerHTML = `<div class="ryPg ${c.ur ? "ur" : ""} ${c.open ? "op" : ""}"><i class="ryDrop"></i><i class="ryFlash"></i>${c.ur ? `<i class="ryRays"></i>` : ""}
        <div class="ryPic"><canvas width="84" height="90"></canvas><i class="ryShine"></i></div>
        <div class="ryTxt"><span class="ryK">${E(c.k)}</span>${c.pre ? `<p class="ryPre">${E(c.pre)}</p>` : ""}
          <div class="ryBig ${numeric ? "" : "w"}">${numeric ? `<b class="rcNum" data-n="${(c.num || "").replace(/,/g, "")}">0</b>` : `<b>${E(c.num)}</b>`}${c.u ? `<small>${E(c.u)}</small>` : ""}</div>
          <p class="ryS">${c.s}</p>${i === 0 ? `<p class="ryTip">點一下畫面看下一頁</p>` : ""}</div></div>`;
      const pg = stage.querySelector(".ryPg"), cv = stage.querySelector("canvas"), g = cv.getContext("2d");
      let f = 0, last = 0; const loop = t => { if(t - last > (c.ur ? 110 : 260)){ last = t; f++; g.clearRect(0, 0, 84, 90); g.drawImage(RA.scene(c, (f % 48) / 48), 0, 0); } anim = requestAnimationFrame(loop); };
      g.drawImage(RA.scene(c, 0), 0, 0); anim = requestAnimationFrame(loop);
      done = false; snd(c.ur ? "glow" : "tap");
      const T = c.ur ? [80, 820, 1250, 1900, 2500] : [60, 420, 640, 900, 1150];
      later(() => pg.classList.add("s1"), T[0]);
      later(() => { pg.classList.add("s2"); if(c.ur) snd("ur"); }, T[1]);
      later(() => pg.classList.add("s3"), T[2]);
      later(() => { pg.classList.add("s4"); countUp(stage); }, T[3]);
      later(() => { pg.classList.add("s5"); done = true; if(c.ur) sparkle(stage.querySelector(".ryPic")); }, T[4]);
    }
    // 對比、口頭禪、稱號：用網站的貓畫成卡片
    const cat = (c, k) => `<span class="ryCat">${A.sprite(c || "orange", k || "happy")}</span>`;
    function boxPage(c){
      let body = "", big = "", sub = c.s;
      if(c.vs){ const rows = c.rows.slice().sort((a, b) => c.best === "min" ? a.v - b.v : b.v - a.v), win = rows[0], tie = rows[1] && c.fmtV(rows[1].v) === c.fmtV(win.v);
        if(rows.length === 2){ const [a, b] = c.rows, tot = (c.best === "min" ? 1 / (a.v || 1) + 1 / (b.v || 1) : a.v + b.v) || 1, wa = Math.round((c.best === "min" ? 1 / (a.v || 1) : a.v) / tot * 100);
          const side = (x, l) => `<div class="ryVsS ${!tie && x === win ? "win" : ""} ${l ? "l" : "r"}">${!tie && x === win ? `<i class="ryCrown">${A.icon("crown")}</i>` : ""}${cat(x.m.cat, !tie && x === win ? "happy" : "normal")}<b>${E(x.m.name)}</b><em>${c.fmtV(x.v)}</em></div>`;
          body = `<div class="ryVs">${side(a, 1)}<span class="ryVsX">VS</span>${side(b, 0)}</div><div class="ryTug"><i style="--w:${Math.max(6, Math.min(94, wa))}%"></i><span>${wa}%</span><span>${100 - wa}%</span></div>`; }
        else { const mx = Math.max(...rows.map(x => c.best === "min" ? 1 / (x.v || 1) : x.v), 1e-9);
          body = `<div class="ryRank">${rows.map((x, j) => `<div class="${j ? "" : "win"}">${j ? `<b class="n">${j + 1}</b>` : `<i class="ryCrown s">${A.icon("crown")}</i>`}${cat(x.m.cat, j ? "normal" : "happy")}<span class="nm">${E(x.m.name)}</span><i class="bar" style="--w:${Math.max(6, (c.best === "min" ? 1 / (x.v || 1) : x.v) / mx * 100)}%"></i><em>${c.fmtV(x.v)}</em></div>`).join("")}</div>`; }
        big = tie ? "平手！" : `${E(win.m.name)}`; }
      if(c.words) body = `<div class="ryWords">${c.rows.map((x, j) => `<div class="ryW ${j % 2 ? "r" : ""}">${cat(x.m.cat)}<div class="ryBub"><b>「${E(x.w)}」</b><small>${E(x.m.name)}・說了 ${x.n} 次</small></div></div>`).join("")}</div>`;
      if(c.roles) body = `<div class="ryRoles">${c.rows.map(x => `<div class="ryRole">${cat(x.m.cat, "happy")}<div><small>${E(x.m.name)}</small><b>${E(x.t[0])}</b><span>${E(x.t[1])}</span></div></div>`).join("")}</div>`;
      stage.innerHTML = `<div class="ryPg bx"><i class="ryDrop"></i><i class="ryFlash"></i><div class="ryTxt"><span class="ryK">${E(c.k)}</span></div>
        <div class="ryPic bx">${body}</div><div class="ryTxt">${big ? `<div class="ryBig w"><b>${big}</b>${big === "平手！" ? "" : "<small>贏了</small>"}</div>` : ""}<p class="ryS">${sub}</p></div></div>`;
      const pg = stage.querySelector(".ryPg"); done = false; snd("tap");
      [[60, "s1"], [380, "s2"], [600, "s3"], [1000, "s4"], [1300, "s5"]].forEach(([ms, k]) => later(() => { pg.classList.add(k); if(k === "s5"){ done = true; if(c.vs) snd("glow"); } }, ms));
    }
    function finish(){ timers.forEach(clearTimeout); timers = []; const pg = stage.querySelector(".ryPg"); if(pg){ pg.classList.add("s1", "s2", "s3", "s4", "s5", "now"); countUp(stage, 1); } done = true; }
    function sparkle(el){ if(!el) return; for(let k = 0; k < 16; k++){ const s = document.createElement("i"); s.className = "rySp"; s.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 100}%;animation-delay:${Math.random() * 1.6}s`; el.appendChild(s); } }
    function endView(){ bg.style.background = "linear-gradient(#141238,#4a3478)"; done = true;
      stage.innerHTML = `<div class="ryEnd"><b class="ryET">${A.solo ? "我的 2026" : "我們的 2026"}</b><div class="rcPrev" id="rcPrev"><span>做圖卡中…</span></div>
        <div class="rcBtns"><button class="rcB" data-share>存圖片・分享</button>${A.solo ? "" : `<button class="rcB m" data-chat>傳到聊天室</button>`}</div>
        <button class="ryAgain" data-again>再看一次</button><p class="ryS">2027 也請多多指教</p></div>`;
      stage.querySelector("[data-again]").onclick = e => { e.stopPropagation(); snd(); go(0); };
      endPage(stage, L.filter(c => !c.open && (c.sc || c.vs || c.roles))); }
    o.addEventListener("click", e => { if(e.target.closest("button,.rcPrev,.ryEnd")) return; const x = e.clientX / innerWidth;
      if(x < .28){ go(i - 1); return; } if(!done){ finish(); return; } go(i + 1); });
    go(0);
  }
  function countUp(el, now){ el.querySelectorAll(".rcNum").forEach(b => { const n = +b.dataset.n || 0; if(now){ b.textContent = n.toLocaleString(); return; } const t0 = performance.now(), d = Math.min(1200, 400 + n);
    const f = t => { const p = Math.min(1, (t - t0) / d), v = Math.round(n * (1 - Math.pow(1 - p, 3))); b.textContent = v.toLocaleString(); if(p < 1 && b.isConnected) requestAnimationFrame(f); }; requestAnimationFrame(f); }); }

  // 開著回顧時，其他禮物、問卷彈窗先不要跳（它們會等畫面上沒有 .careModal）
  function mark(host){ const m = document.createElement("div"); m.className = "careModal rcMark"; m.style.display = "none"; host.appendChild(m); }

  // ---------- 分享圖卡 1080×1350：收藏冊的樣子 ----------
  async function card(L){
    const RA = window.RecapArt, W = 1080, H = 1350, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d"); g.imageSmoothingEnabled = false;
    try{ await document.fonts.load('40px "Cubic11"'); }catch(e){}
    const F = s => `${s}px "Cubic11","PingFang TC","Noto Sans TC",sans-serif`;
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#141238"); gr.addColorStop(.6, "#2a2464"); gr.addColorStop(1, "#5a3c8c"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    let sd = 7; const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
    for(let k = 0; k < 140; k++){ const x = Math.floor(rnd() * W / 6) * 6, y = Math.floor(rnd() * H / 6) * 6, r = rnd(); g.fillStyle = r < .3 ? "#ffe9a8" : r < .5 ? "#d9ccff" : "#ffffff"; g.globalAlpha = .35 + rnd() * .5;
      if(r < .1){ g.fillRect(x - 6, y, 18, 6); g.fillRect(x, y - 6, 6, 18); } else g.fillRect(x, y, 6, 6); } g.globalAlpha = 1;
    const frame = (x, y, w, h, gold) => { g.fillStyle = "#14102e"; g.fillRect(x - 12, y - 12, w + 24, h + 24); g.fillStyle = gold ? "#ffc84a" : "#8a7ac8"; g.fillRect(x - 6, y - 6, w + 12, h + 12); g.fillStyle = "#14102e"; g.fillRect(x - 2, y - 2, w + 4, h + 4); };
    g.textAlign = "center"; g.fillStyle = "#ffe9a8"; g.font = F(84); g.fillText("2026", W / 2, 100); g.fillStyle = "#ffffff"; g.font = F(40); g.fillText(A.solo ? "我的小窩" : "我們的小窩", W / 2, 156);
    // 年度稱號：大圖
    const aw = L.find(c => c.ur), big = 336, bx = 84, by = 200;
    if(aw){ frame(bx, by, big, big * 90 / 84, true); g.drawImage(RA.scene(aw, .2), bx, by, big, big * 90 / 84);
      g.textAlign = "left"; g.fillStyle = "#ffd76a"; g.font = F(30); g.fillText("2026 年度稱號", bx + big + 50, by + 70);
      g.fillStyle = "#ffffff"; g.font = F(aw.num.length > 7 ? 46 : 58); g.fillText(aw.num, bx + big + 50, by + 150);
      g.fillStyle = "#d9ccff"; g.font = F(28); const ds = aw.s; g.fillText(ds.length > 14 ? ds.slice(0, 14) : ds, bx + big + 50, by + 205); if(ds.length > 14) g.fillText(ds.slice(14, 28), bx + big + 50, by + 245); }
    // 其他的：小圖＋數字
    const rest = L.filter(c => !c.ur && c.sc).slice(0, 6), cols = 3, sw = 200, sh = sw * 90 / 84, gx = 80, y0 = 630;
    rest.forEach((c, j) => { const row = Math.floor(j / cols), rn = Math.min(cols, rest.length - row * cols), ox = (W - (rn * sw + (rn - 1) * gx)) / 2, x = ox + (j % cols) * (sw + gx), y = y0 + row * (sh + 104); frame(x, y, sw, sh); g.drawImage(RA.scene(c, .2), x, y, sw, sh);
      g.textAlign = "center"; g.fillStyle = "#d9ccff"; g.font = F(24); g.fillText(c.short || c.k, x + sw / 2, y + sh + 40); g.fillStyle = "#ffffff"; g.font = F(30); g.fillText((c.v || c.num) + (c.v ? "" : " " + (c.u || "")), x + sw / 2, y + sh + 78); });
    g.textAlign = "center"; g.fillStyle = "#ffffff"; g.font = F(40); g.fillText("喵", W / 2 - 60, 1320); g.fillStyle = "#7fd1a8"; g.font = F(30); g.fillText("的", W / 2 - 14, 1320); g.fillStyle = "#ffb3c6"; g.font = F(40); g.fillText("小窩", W / 2 + 46, 1320);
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
