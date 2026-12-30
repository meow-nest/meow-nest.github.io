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

  // ---------- 畫面 ----------
  const E = s => A.esc(s), ic = n => A.icon(n);
  const fmtD = k => `${Math.floor(k / 100) % 100} 月 ${k % 100} 日`;
  const hrTxt = h => (h < 5 ? "半夜 " : h < 11 ? "早上 " : h < 13 ? "中午 " : h < 18 ? "下午 " : "晚上 ") + (h % 12 || 12) + " 點";
  const cat = (c, k, cls) => `<span class="rcCat ${cls || ""}">${A.sprite(c || "orange", k || "happy")}</span>`;
  const everyone = () => [{ user_id:A.me.uid, name:A.me.name, cat:A.me.cat }].concat(A.members.filter(m => m.user_id !== A.me.uid));
  const num = n => `<b class="rcNum" data-n="${n}">0</b>`;
  function pages(){
    const r = R, me = A.me, ppl = everyone(), we = WE[A.mode] || "你們", P = [];
    const cats = ppl.slice(0, 6).map((m, i) => cat(m.cat, "happy", "j" + i)).join("");
    P.push({ bg:"night", h:`<div class="rcSky"></div><div class="rcY">2026</div><div class="rcT">${A.solo ? "我的小窩" : "我們的小窩"}</div><div class="rcCats">${cats}</div>
      <p class="rcP">${r.age ? `小窩成立第 ${num(r.age)} 天` : "一起來看看這一年"}</p><p class="rcS">點一下畫面看下一頁</p>` });
    if(!A.solo && r.total){
      const mx = Math.max(...ppl.map(m => r.per[m.user_id] || 0), 1);
      P.push({ bg:"pink", h:`<div class="rcK">${ic("chat")}這一年</div><p class="rcP">${we}一共傳了</p><div class="rcBig">${num(r.total)}<small>則訊息</small></div>
        <div class="rcBars">${ppl.slice(0, 6).map(m => { const v = r.per[m.user_id] || 0; return `<div class="rcBar">${cat(m.cat, v === mx ? "happy" : "normal")}<i style="--h:${Math.max(6, v / mx * 100)}%"></i><b>${v.toLocaleString()}</b><span>${E(m.name)}</span></div>`; }).join("")}</div>
        <p class="rcS">${r.first > Y0 + 864e5 * 3 ? `從 ${fmtD(kOf(r.first))} 開始的紀錄` : `有聊天的日子：${r.days} 天`}</p>` });
      const mm = Math.max(...r.mon, 1);
      P.push({ bg:"cream", h:`<div class="rcK">${ic("star")}最熱鬧的一天</div><div class="rcBig sm">${fmtD(r.bestDay)}</div><p class="rcP">那天聊了 ${num(r.bestDayN)} 則</p>
        <div class="rcMon">${r.mon.map((v, i) => `<div class="${i === r.bestMon ? "on" : ""}"><i style="--h:${Math.max(4, v / mm * 100)}%"></i><span>${i + 1}</span></div>`).join("")}</div>
        <p class="rcS">${r.bestMon + 1} 月是${we}最愛聊天的月份</p>` });
      const hm = Math.max(...r.hr, 1);
      P.push({ bg:"dusk", h:`<div class="rcK">${ic(r.bestHr >= 5 && r.bestHr < 18 ? "sun" : "moon")}聊天時間</div><p class="rcP">${we}是</p><div class="rcBig sm">${hrTxt(r.bestHr)}</div><p class="rcP">的小窩</p>
        <div class="rcHr">${r.hr.map((v, i) => `<i class="${i === r.bestHr ? "on" : ""}${i < 4 ? " n" : ""}" style="--h:${Math.max(3, v / hm * 100)}%"></i>`).join("")}</div><div class="rcHrL"><span>0</span><span>6</span><span>12</span><span>18</span><span>24</span></div>
        <p class="rcS">${r.night ? `半夜 0～4 點還聊了 ${r.night.toLocaleString()} 則` : "晚上都有乖乖睡覺"}</p>` });
      const T = [["sticker", "spark", "貼圖"], ["poke", "bigpaw", "戳一下"], ["letter", "mail", "情書"], ["greet", "sun", "早晚安"]];
      P.push({ bg:"mint", h:`<div class="rcK">${ic("heart")}小小的心意</div><div class="rcTiles">${T.map(([k, i, n]) => `<div class="rcTile"><span>${ic(i)}</span>${num(r.k[k])}<small>${n}</small></div>`).join("")}</div>
        <p class="rcS">${r.k.poke ? `戳了 ${r.k.poke} 下，${r.k.poke > 30 ? "手指很忙喔" : "每一下都是想念"}` : "下一年多戳戳對方吧"}</p>` });
    }
    P.push({ bg:"sky", h:`<div class="rcK">${ic("crown")}小窩成績</div><div class="rcTtl">${A.ttl}</div>
      <div class="rcRows"><div>${ic("fish")}<span>${A.solo ? "小魚乾" : "親密小魚乾"}</span>${num(r.hearts)}</div>${A.solo ? "" : `<div>${ic("check")}<span>最長連續打卡</span>${num(r.streak)}<em>天</em></div>`}<div>${ic("paw")}<span>收集的小貓</span>${num(r.cats)}<em>隻</em></div></div>` });
    P.push({ bg:"gold", h:`<div class="rcK">${ic("crown")}2026 年度稱號</div><div class="rcAw"><span class="rcAwI">${ic(r.award.ic)}</span><div class="rcAwT">${E(r.award.t)}</div><div class="rcAwD">${E(r.award.d)}</div></div><div class="rcCats sm">${cats}</div>` });
    P.push({ bg:"night", end:1, h:`<div class="rcSky"></div><div class="rcK">${ic("gift")}${A.solo ? "我的 2026" : "我們的 2026"}</div><div class="rcPrev" id="rcPrev"><span>做圖卡中…</span></div>
      <div class="rcBtns"><button class="rcB" data-share>存圖片・分享</button>${A.solo ? "" : `<button class="rcB m" data-chat>傳到聊天室</button>`}</div><p class="rcS">2027 也請多多指教</p>` });
    return P;
  }
  function countUp(el){ el.querySelectorAll(".rcNum").forEach(b => { const n = +b.dataset.n || 0, t0 = performance.now(), d = Math.min(1200, 400 + n);
    const f = t => { const p = Math.min(1, (t - t0) / d), v = Math.round(n * (1 - Math.pow(1 - p, 3))); b.textContent = v.toLocaleString(); if(p < 1 && b.isConnected) requestAnimationFrame(f); }; requestAnimationFrame(f); }); }

  function show(){
    const P = pages(); let i = 0, timer = 0;
    const o = document.createElement("div"); o.className = "rcp"; o.setAttribute("data-notap", "");
    o.innerHTML = `<div class="rcTop">${P.map(() => `<i><b></b></i>`).join("")}</div><button class="rcX" aria-label="關閉">×</button><div class="rcStage"></div>`;
    document.body.appendChild(o); document.body.classList.add("rcOn"); mark(o);
    const stage = o.querySelector(".rcStage"), bars = [...o.querySelectorAll(".rcTop i")];
    const close = () => { clearTimeout(timer); o.remove(); document.body.classList.remove("rcOn"); };
    new MutationObserver((_, ob) => { if(!o.isConnected){ document.body.classList.remove("rcOn"); ob.disconnect(); } }).observe(document.body, { childList:true });
    o.querySelector(".rcX").onclick = e => { e.stopPropagation(); A.SFX.tap(); close(); };
    function go(k){ if(k < 0) k = 0; if(k >= P.length) return; i = k; const p = P[i];
      bars.forEach((b, j) => b.className = j < i ? "done" : j === i ? "on" : "");
      stage.innerHTML = `<div class="rcPg bg-${p.bg}">${p.h}</div>`; countUp(stage);
      if(p.end) endPage(stage);
      try{ A.SFX.tap(); }catch(e){} }
    o.addEventListener("click", e => { if(e.target.closest("button,.rcPrev")) return; const x = e.clientX / innerWidth; go(x < .3 ? i - 1 : i + 1); });
    go(0);
  }

  // 開著回顧時，其他禮物、問卷彈窗先不要跳（它們會等畫面上沒有 .careModal）
  function mark(host){ const m = document.createElement("div"); m.className = "careModal rcMark"; m.style.display = "none"; host.appendChild(m); }

  // ---------- 圖卡 1080×1350 ----------
  const svgImg = s => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s.includes("xmlns") ? s : s.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"')); });
  async function card(){
    const r = R, W = 1080, H = 1350, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d");
    try{ await document.fonts.load('40px "Cubic11"'); }catch(e){}
    const F = (s, w) => `${w || ""} ${s}px "Cubic11","PingFang TC","Noto Sans TC",sans-serif`;
    // 背景：深藍星空＋奶油色卡片
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#232a5c"); gr.addColorStop(1, "#4a3a78"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    let sd = 7; const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
    for(let k = 0; k < 90; k++){ const s = rnd() < .2 ? 8 : 4; g.fillStyle = rnd() < .3 ? "#ffe9a8" : "#ffffff"; g.globalAlpha = .4 + rnd() * .6; g.fillRect(Math.floor(rnd() * W / 4) * 4, Math.floor(rnd() * 330 / 4) * 4, s, s); } g.globalAlpha = 1;
    const box = (x, y, w, h, fill, line) => { g.fillStyle = line; g.fillRect(x - 8, y - 8, w + 16, h + 16); g.fillStyle = fill; g.fillRect(x, y, w, h); };
    g.textAlign = "center"; g.fillStyle = "#ffe9a8"; g.font = F(150); g.fillText("2026", W / 2, 190);
    g.fillStyle = "#ffffff"; g.font = F(54); g.fillText(A.solo ? "我的小窩" : "我們的小窩", W / 2, 270);
    box(80, 330, W - 160, 900, "#fff7ec", "#5a3b2e");
    // 貓
    const ppl = everyone().slice(0, 6), cw = Math.min(190, 820 / ppl.length);
    for(let k = 0; k < ppl.length; k++){ const im = await svgImg(A.sprite(ppl[k].cat || "orange", "happy")); if(im){ g.imageSmoothingEnabled = false; g.drawImage(im, W / 2 - ppl.length * cw / 2 + k * cw, 340, cw, cw); } }
    let y = 340 + cw + 24;
    const rows = [];
    if(!A.solo && r.total) rows.push(["一起傳了", r.total.toLocaleString() + " 則訊息"], ["最熱鬧的一天", fmtD(r.bestDay) + "・" + r.bestDayN + " 則"], ["最常聊天", hrTxt(r.bestHr)]);
    if(!A.solo && r.k.poke) rows.push(["戳一下", r.k.poke.toLocaleString() + " 次"]);
    if(!A.solo && r.streak) rows.push(["最長連續打卡", r.streak + " 天"]);
    rows.push([A.solo ? "小魚乾" : "親密小魚乾", (r.hearts || 0).toLocaleString() + " 條"], ["收集的小貓", r.cats + " 隻"]);
    const rh = Math.min(84, (1230 - 40 - 150 - 46 - y) / rows.length), ty = Math.round(rh * .66);
    rows.forEach(([a, b], k) => { const yy = y + k * rh; g.textAlign = "left"; g.fillStyle = "#9a7b6a"; g.font = F(38); g.fillText(a, 150, yy + ty); g.textAlign = "right"; g.fillStyle = "#5a3b2e"; g.font = F(44); g.fillText(b, W - 150, yy + ty);
      g.fillStyle = "#ecdccb"; for(let x = 150; x < W - 150; x += 16) g.fillRect(x, yy + rh - 6, 8, 3); });
    y = 1230 - 40 - 150;
    box(150, y, W - 300, 150, "#ffe08a", "#5a3b2e");
    g.textAlign = "center"; g.fillStyle = "#8a5a1e"; g.font = F(32); g.fillText("2026 年度稱號", W / 2, y + 48); g.fillStyle = "#5a3b2e"; g.font = F(60); g.fillText(r.award.t, W / 2, y + 120);
    g.fillStyle = "#ffffff"; g.font = F(44); g.fillText("喵", W / 2 - 66, 1300); g.fillStyle = "#7fd1a8"; g.font = F(32); g.fillText("的", W / 2 - 16, 1300); g.fillStyle = "#ffb3c6"; g.font = F(44); g.fillText("小窩", W / 2 + 50, 1300);
    return cv;
  }
  async function endPage(stage){
    const pv = stage.querySelector("#rcPrev"); let cv = null, url = "";
    try{ cv = await card(); url = cv.toDataURL("image/png"); if(pv && pv.isConnected) pv.innerHTML = `<img src="${url}" alt="我們的 2026">`; }catch(e){ if(pv) pv.innerHTML = "<span>圖卡做不出來，等一下再試試</span>"; }
    const sb = stage.querySelector("[data-share]"); if(sb) sb.onclick = async e => { e.stopPropagation(); if(!cv) return; A.SFX.tap();
      const blob = await new Promise(r => cv.toBlob(r, "image/png")), name = "喵的小窩_2026.png";
      try{ const f = new File([blob], name, { type:"image/png" }); if(navigator.canShare && navigator.canShare({ files:[f] })){ await navigator.share({ files:[f], title:"我們的 2026" }); return; } }catch(x){ if(x && x.name === "AbortError") return; }
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); A.toast("圖片存好了"); };
    const cb = stage.querySelector("[data-chat]"); if(cb) cb.onclick = async e => { e.stopPropagation(); if(cb.disabled) return; cb.disabled = true; A.SFX.tap(); const r = R;
      const t = `📅 我們的 2026\n一起傳了 ${r.total.toLocaleString()} 則訊息，最熱鬧的是 ${fmtD(r.bestDay)}\n${WE[A.mode] || "你們"}是「${hrTxt(r.bestHr)}」的小窩\n年度稱號：${r.award.t}\n2027 也請多多指教！`;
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
    L.remove(); show();
  }
  window.Recap = { open, _compute: rows => compute(rows), _award: award };
})();
