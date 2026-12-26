/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ */
// 貓貓占卜（12/25）：四款遊戲共用一個舞台 —— 每日運勢 fdaily／貓咪塔羅牌 ftarot／問一個問題 fask／默契占卜 fduo
// 舞台＝三段循環影片（fortune/<貓>_idle｜cast｜talk.mp4，頭尾姿勢一樣，切換看不出來）＋對話框。純好玩：沒有獎勵、沒有排行。
// 存檔：game_state「fortune」（全小窩共用，看得到彼此）{v:1, u:{uid前8碼:{d:"YYYY-MM-DD", k:選第幾張 0~77, t:[塔羅牌 ±(序號+1)]}}}
//       game_state「fduo」（兩個人）{v:1, u:{uid前8碼:{d, a:[顏色,圖案,地方]}}}。文字都在 fortune_data.js，存檔只放編號。
(function(){
const F = window.FORTUNE, AV = "1";                          // 換圖、換影片時 AV 加一
F.AV = AV;   // 聊天室的占卜卡片也用同一個版本
const url = f => `fortune/${f}?v=${AV}`;
const pad = n => String(n).padStart(2, "0");
const tpDay = (off = 0) => { const d = new Date(Date.now() + 8 * 3600e3 + off * 86400e3); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };
const u8 = u => String(u || "").slice(0, 8);
// 固定種子的亂數：同一個人、同一天、選同一張 → 每支手機算出來都一樣
const hash = s => { let h = 2166136261; for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = s => { let a = hash(s); return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const pick = (R, a) => a[Math.floor(R() * a.length)];
const wpick = (R, a) => { let s = 0; a.forEach(x => s += x.w); let r = R() * s; for(const x of a){ r -= x.w; if(r < 0) return x; } return a[0]; };
const DAY = /^\d{4}-\d\d-\d\d$/;
const int = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
const SEEN = 3500, LS = "mw_fz"; const ld = () => { let o; try{ o = JSON.parse(localStorage.getItem(LS) || "{}"); }catch(e){} if(!o || typeof o !== "object" || Array.isArray(o)) o = {}; o.askLog = (Array.isArray(o.askLog) ? o.askLog : []).filter(x => x && typeof x.q === "string" && typeof x.a === "string").slice(0, 6); o.seen = (Array.isArray(o.seen) ? o.seen : []).filter(x => typeof x === "string").slice(0, SEEN); { const m = o.ans && typeof o.ans === "object" && o.ans.d === tpDay() && o.ans.m && typeof o.ans.m === "object" ? o.ans.m : {}, q = {}; for(const k of Object.keys(m).slice(-40)){ const g = m[k]; if(g && ["n", "t", "a"].every(x => typeof g[x] === "string")) q[k] = { n:g.n, t:g.t, a:g.a, s:typeof g.s === "string" ? g.s : "" }; } o.ans = { d:tpDay(), m:q }; } if(!o.cat || typeof o.cat !== "object") o.cat = {}; return o; }, sv = o => { try{ localStorage.setItem(LS, JSON.stringify(o)); }catch(e){} };
const NAME = { fdaily:"每日運勢", ftarot:"貓咪塔羅牌", fask:"問一個問題", fduo:"默契占卜" };
const DEF = { fdaily:"orange", ftarot:"black", fask:"white", fduo:"lilac" };
// 外文介面：占卜內容（題目、結果）留中文、不讓翻譯去動它（只翻到一半會很怪）；簡體照樣轉。引導的句子（GUIDE）有翻譯
const HANS = !!(window.I18N && window.I18N.hans), NOI = HANS ? "" : "data-noi18n";
const GUIDE = new Set(["選好了嗎？想換就再點別張，決定了就翻牌。","選好了！想換哪張就點上面那張，決定了就翻牌。","78 張都洗好了。想著你的問題，滑到有感覺的那張放手。","78 張都洗好了。想著你的問題，依序選三張。","78 張都洗好了。想著你的問題，依序選五張。","把手放在水晶球上，心裡想著 ta。","我收到你的心意了，等 ta 來。","還想問什麼？","先坐下來，我陪你。","嗯……這題要問專家。","這題要問更厲害的人喔。","兩個人的心意都到了……"].concat(F.care.split("\n"), F.pro));
const tt = t => { const I = window.I18N; if(!I || !I.on) return t; if(I.hans) return I.t2s ? I.t2s(t) : t; return GUIDE.has(t) && window.T ? window.T(t) : t; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const blobs = {};   // 影片整段抓下來變成 blob（iPhone 的影片一定要能分段讀，service worker 給的快取不行）
const clip = f => blobs[f] || (blobs[f] = fetch(url(f)).then(r => { if(!r.ok) throw 0; return r.blob(); }).then(b => URL.createObjectURL(b)).catch(() => { delete blobs[f]; return null; }));

// ===== 整理存檔（別人也能寫，讀進來先檢查）=====
const cleanF = st => { const o = {}; const u = st && st.u && typeof st.u === "object" ? st.u : {}; for(const k of Object.keys(u).slice(0, 12)){ const x = u[k]; if(!/^[0-9a-f]{8}$/i.test(k) && !/^[\w-]{1,8}$/.test(k)) continue; if(!x || !DAY.test(x.d)) continue;
  const y = { d:x.d }; if(int(x.k, 0, 77)) y.k = x.k; if(Array.isArray(x.t)){ const t = x.t.filter(n => Number.isInteger(n) && n !== 0 && Math.abs(n) <= 78).slice(0, 5); if(t.length) y.t = t; } o[k] = y; } return o; };
const cleanD = st => { const o = {}; const u = st && st.u && typeof st.u === "object" ? st.u : {}; for(const k of Object.keys(u).slice(0, 6)){ const x = u[k]; if(!x || !DAY.test(x.d) || !Array.isArray(x.a) || x.a.length !== 3 || !x.a.every(n => int(n, 0, 5))) continue; o[k] = { d:x.d, a:x.a.slice() }; } return o; };

// 每日運勢的內容
// 每天一次的占卜（每日運勢、默契占卜）：每個人（每一對）有自己的句子順序，一天用一句，整疊用完才從頭來。只看日期和帳號，每支手機都一樣
const NEW_DAY = "2026-12-28";   // 這天起用新的挑法；以前的日子照舊的算，當天的結果才不會變
const dayNo = d => Math.floor(Date.parse(d + "T00:00:00Z") / 864e5);
const old_ = a => a.n0 ? a.slice(0, a.n0) : a;
const turn = (a, who, d, tag, per = 1, k = 0) => { const R = rng(`t|${who}|${tag}`), o = a.map((_, i) => i); for(let i = o.length - 1; i > 0; i--){ const j = Math.floor(R() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return a[o[(dayNo(d) * per + k) % o.length]]; };
const daily_ = (R, a, who, d, tag) => { const x = pick(R, old_(a)); return d >= NEW_DAY ? turn(a, who, d, tag) : x; };
// 想玩幾次就幾次的（塔羅、問一個問題）：看過的記在手機，沒看過的先出；全部看過了就從最久以前看的那幾句挑
const sid = x => hash(Array.isArray(x) ? x[0] + x[1] : x).toString(36);
function fresh_(L, a, R){ const at = x => L.seen.indexOf(sid(x)); let b = a.filter(x => at(x) < 0); if(!b.length) b = a.slice().sort((x, y) => at(y) - at(x)).slice(0, R ? Math.max(1, Math.ceil(a.length / 4)) : 1); const x = R ? pick(R, b) : b[0], h = sid(x); L.seen = [h, ...L.seen.filter(q => q !== h)].slice(0, SEEN); return x; }
function daily(uid, d, k, mode){
  const Q = rng(`fd|${u8(uid)}|${d}`), dk = Array.from({ length:78 }, (_, i) => i); for(let i = 77; i > 0; i--){ const j = Math.floor(Q() * (i + 1)); [dk[i], dk[j]] = [dk[j], dk[i]]; }
  const card = dk[k] || 0, hd = F.tarot[card].h, R = rng(`f1|${u8(uid)}|${d}|${k}`), lv = wpick(R, hd ? F.lv.slice(2) : F.lv), base = { "大吉":4, "中吉":3.4, "小吉":3, "平穩":2.6, "貓貓運":2.2 }[lv.n];
  const st = () => Math.max(2, Math.min(5, Math.round(base + R() * 2 - .6)));
  const o = { lv:lv.n, msg:daily_(R, lv.t, u8(uid), d, lv.n), s:[["mood", st()], [F.asp[mode] ? mode : "couple", st()], ["work", st()], ["luck", st()]], good:daily_(R, F.good, u8(uid), d, "g"), bad:daily_(R, F.bad, u8(uid), d, "b"), item:daily_(R, F.item, u8(uid), d, "i"), color:daily_(R, F.color, u8(uid), d, "c"), num:1 + Math.floor(R() * 99), card };
  const top = Math.max(...o.s.map(x => x[1])), a = pick(R, o.s.filter(x => x[1] === top))[0]; o.hint = daily_(R, F.hint[a] || F.hint.mood, u8(uid), d, "h" + a); return o;
}

function game(id, host, ctx){
  const esc = ctx.esc, tap = () => { try{ ctx.SFX.tap(); }catch(e){} }, tone = (f, d, o) => { try{ ctx.SFX.tone(f, d, o); }catch(e){} };
  const chime = (up = 0) => [784, 988, 1175, 1568].forEach((f, i) => tone(f * (up ? 1.12 : 1), .5, { type:"sine", vol:.22, delay:i * .09 })), shim = () => [1568, 1976, 2349, 2637, 3136].forEach((f, i) => tone(f, .28, { type:"sine", vol:.09, delay:i * .055 })), whoosh = () => tone(180, .5, { type:"sine", to:720, vol:.16 });
  const mode = () => { try{ return ctx.mode() || "couple"; }catch(e){ return "couple"; } };
  let alive = true, L = ld(), cat = F.cats.find(c => c.k === (L.cat || {})[id]) || F.cats.find(c => c.k === DEF[id]), subs = [], typeT = 0, busy = false, ov = null;
  document.body.classList.add("fzOn");
  // 全螢幕：整間占卜小屋是背景（fortune/room.webp），貓的影片疊在桌上，內容在前面捲動
  const el = document.createElement("div"); el.className = "fz fzV"; host.innerHTML = "";
  el.innerHTML = `<div class="fzScene" id="fzSc"><img class="fzRoom" src="${url("room.webp")}" alt=""><div class="fzStage" id="fzSt"><img class="fzPo" id="fzPo" alt=""><video muted playsinline loop preload="auto"></video><video muted playsinline preload="auto"></video><video muted playsinline loop preload="auto"></video></div><div class="fzFx" id="fzFx"></div><div class="fzMo">${Array.from({ length:12 }, (_, i) => `<i style="left:${(i * 37 + 9) % 96}%;top:${34 + (i * 23) % 50}%;--t:${7 + (i * 5) % 6}s;--w:${-(i * 1.7).toFixed(1)}s"></i>`).join("")}</div></div><div class="fzShade" id="fzSh"></div>
    <div class="fzBar"><button class="fzBk" id="fzBk" aria-label="回小窩"><i></i></button><h2>${NAME[id]}</h2><button class="fzPw" id="fzPw" hidden>呼叫</button><button class="fzCat" id="fzCat" aria-label="換占卜師"><img id="fzAv" alt=""><span>換</span></button></div>
    <div class="fzScroll" id="fzScr"><div class="fzGap"></div><div class="fzCol"><div class="fzSay" id="fzSay"><b id="fzNm"></b><p id="fzTx" data-noi18n></p></div><div class="fzWt" id="fzWt" aria-live="polite"><div class="cs"></div><p id="fzWp"></p><div class="bar"><i></i></div></div><div class="fzBody" id="fzB"></div><p class="fzFoot">占卜純屬好玩，重要的事自己決定喔</p></div></div>`; document.body.appendChild(el); document.body.classList.add("fzOn");
  const $ = s => el.querySelector(s), st = $("#fzSt"), V = [...el.querySelectorAll("video")], B = $("#fzB"), FX = $("#fzFx"), scr = $("#fzScr"), scene = $("#fzSc"), rm = $(".fzRoom"); rm.complete && rm.naturalWidth ? rm.classList.add("ok") : rm.onload = () => rm.classList.add("ok");
  { const gt = i => document.getElementById(i); $("#fzBk").onclick = () => { tap(); const b = gt("bBack"); b ? b.click() : history.back(); }; if(gt("bPaw")){ $("#fzPw").hidden = false; $("#fzPw").onclick = () => gt("bPaw") && gt("bPaw").click(); } }
  // 版面：S＝貓那張方形畫面的邊長；直的手機在上面、橫的（電腦）在左邊
  let lastW = 0; const lay = () => { const w = el.clientWidth, h = el.clientHeight; if(!w || !h) return; if(document.body.classList.contains("dockKb") && w === lastW) return; lastW = w; const wide = w / h > (document.body.classList.contains("desk") ? .92 : 1.05), S = Math.round(wide ? Math.max(h * .82, w * .5) : Math.max(Math.min(w, h * .46), w / 1.78)), x = Math.round(wide ? w * .3 - S / 2 : (w - S) / 2), y = Math.round(wide ? (h - S) * .42 : Math.min(92, Math.max(50, h * .078))); el.classList.toggle("wide", wide); el.classList.toggle("low", h < 480); el.classList.toggle("nar", wide && w < 760); const t = el.style; t.setProperty("--H", h + "px"); t.setProperty("--S", S + "px"); t.setProperty("--x", x + "px"); t.setProperty("--y", y + "px"); };
  const ro = window.ResizeObserver ? new ResizeObserver(lay) : null; ro && ro.observe(el); lay();
  scr.addEventListener("scroll", () => { $("#fzSh").style.opacity = Math.min(.8, scr.scrollTop / (el.clientHeight * .42)).toFixed(2); }, { passive:true });
  el.addEventListener("focusin", e => { if(/INPUT|TEXTAREA/.test(e.target.tagName)) setTimeout(() => alive && toY(e.target, .3), 380); });
  V.forEach(v => { v.muted = true; v.setAttribute("muted", ""); v.setAttribute("webkit-playsinline", ""); v.disableRemotePlayback = true; });
  const NM = ["idle", "cast", "talk"]; let cur = -1, want = "idle", gen = 0;

  // ===== 舞台 =====
  async function load(){
    const g = ++gen, k = cat.k; V.forEach(v => { v.pause(); v.classList.remove("on"); v.removeAttribute("src"); v._ok = false; }); cur = -1;
    $("#fzPo").src = url(k + ".jpg"); $("#fzAv").src = url("s_" + k + ".jpg"); $("#fzNm").textContent = cat.n;
    for(let i = 0; i < 3; i++){ const s = await clip(`${k}_${NM[i]}.mp4`); if(!alive || g !== gen) return; if(s){ V[i].src = s; V[i]._ok = true; try{ V[i].load(); }catch(e){} if(NM[i] === want) show(want); } }
  }
  function show(n){
    want = n; const i = NM.indexOf(n), v = V[i]; if(!v._ok || cur === i) return; const old = cur; cur = i; const g = gen;
    try{ v.currentTime = 0; }catch(e){}
    const on = () => { if(!alive || g !== gen || cur !== i) return; V.forEach((x, j) => x.style.zIndex = j === i ? 3 : j === old ? 2 : 1); v.classList.add("on"); setTimeout(() => { if(alive && cur === i) V.forEach((x, j) => { if(j !== i){ x.classList.remove("on"); x.pause(); } }); }, 260); };
    const p = v.play(); if(p && p.then) p.then(on).catch(() => {}); else on();
  }
  V[1].addEventListener("ended", () => { if(cur === 1) show("talk"); });
  // 等待畫面：占卜的時候、連線慢的時候，都看得到「正在做什麼」和進度（n＝選了幾張牌）
  const WT = $("#fzWt"), bar = WT.querySelector(".bar i"), late = (p, ms, d) => Promise.race([p, wait(ms).then(() => d)]);
  const wt = (t, k) => { const e = $("#fzWp"); if(e.dataset.t !== t){ e.dataset.t = t; e.textContent = t; } bar.style.width = Math.round(k * 100) + "%"; };
  const wtOn = (n = 0) => { WT.querySelector(".cs").innerHTML = n ? Array.from({ length:n }, (_, i) => `<img src="${url("back.webp")}" alt="" style="--i:${i}">`).join("") : `<b></b><b></b><b></b>`; bar.style.width = "0"; el.classList.add("wt"); }, wtOff = () => el.classList.remove("wt");
  // 施法：回傳「球亮起來」那一刻（影片 3.5 秒）；影片放不出來就用時間算。o：{n 牌數, p 要等的存檔}
  async function cast(line, o = {}){
    let ok = !o.p; if(o.p) o.p.then(() => ok = true, () => ok = true); wtOn(o.n);
    say(line || F.cast[Math.floor(Math.random() * F.cast.length)]); top_(); el.classList.add("cast"); show("cast"); whoosh(); setTimeout(() => alive && shim(), 900); setTimeout(() => alive && shim(), 2100);
    const t0 = Date.now(), v = V[1]; while(alive && Date.now() - t0 < 5200){ const q = Date.now() - t0; wt(q < 1300 ? "正在感應你的心意" : q < 2600 ? "水晶球慢慢亮起來了" : "看到了，快好了", Math.min(.94, q / 3600)); if(v._ok && cur === 1 && !v.paused ? v.currentTime >= 3.42 : q > 3400) break; await wait(60); }
    if(!alive) return false; setTimeout(() => el.classList.remove("cast"), 420); FX.innerHTML = `<i class="fzFl"></i>` + Array.from({ length:20 }, (_, i) => `<i class="fzSp" style="--a:${i * 18}deg;--d:${70 + (i * 37) % 110}px;--w:${(i % 4) * .05}s"></i>`).join(""); chime(); setTimeout(() => alive && (FX.innerHTML = ""), 1500);
    if(!ok){ const t1 = Date.now(); while(alive && !ok && Date.now() - t1 < 6000){ if(Date.now() - t1 > 500) wt("網路有點慢，再等我一下", .97); await wait(80); } if(!alive) return false; }
    wt("好了！", 1); await wait(180); wtOff(); return alive;
  }
  // 占卜時看舞台、翻牌時看牌（手機一個畫面放不下）
  const toY = (e, f) => { const a = e.getBoundingClientRect(), b = scr.getBoundingClientRect(); scr.scrollTo({ top:scr.scrollTop + a.top - b.top - b.height * f, behavior:"smooth" }); }, top_ = () => scr.scrollTo({ top:0, behavior:"smooth" }), look = e => e && setTimeout(() => alive && toY(e, el.classList.contains("wide") ? .03 : .17), 60);
  function say(t, talk){
    clearInterval(typeT); const p = $("#fzTx"), s = tt(String(t)); let i = 0; p.textContent = ""; if(talk) show("talk");
    const a = [...s]; typeT = setInterval(() => { if(!alive) return clearInterval(typeT); i++; p.textContent = a.slice(0, i).join(""); if(talk && i % 3 === 1) tone(520 + (i * 53) % 180, .045, { type:"triangle", vol:.10 }); if(i >= a.length){ clearInterval(typeT); if(talk) setTimeout(() => alive && cur === 2 && want === "talk" && show("idle"), 900); } }, 46);
    p.onclick = () => { clearInterval(typeT); p.textContent = s; };
  }
  const hi = () => say(cat.hi[Math.floor(Math.random() * cat.hi.length)], true);

  // ===== 彈窗 =====
  function sheet(html, cls){ closeOv(); ov = document.createElement("div"); ov.className = "careModal fzOv fzV " + (cls || ""); ov.innerHTML = `<div class="cmBox"><div class="fzOvIn">${html}</div></div>`; document.body.appendChild(ov); ov.addEventListener("click", e => { if(e.target === ov || e.target.closest("[data-x]")){ tap(); closeOv(); } }); return ov; }
  const closeOv = () => { if(ov){ ov.remove(); ov = null; } };
  $("#fzCat").onclick = () => { if(busy) return; tap();
    const o = sheet(`<h3>想找哪一位？</h3><div class="fzCats">${F.cats.map(c => `<button data-c="${c.k}" class="${c.k === cat.k ? "on" : ""}"><img src="${url("s_" + c.k + ".jpg")}" alt=""><b>${c.n}</b><small>${c.d}</small></button>`).join("")}</div><button class="btn sub" data-x>關閉</button>`);
    o.querySelectorAll("[data-c]").forEach(b => b.onclick = () => { tap(); const c = F.cats.find(x => x.k === b.dataset.c); closeOv(); if(!c || c.k === cat.k) return; cat = c; L = ld(); L.cat = Object.assign({}, L.cat, { [id]:c.k }); sv(L); want = "idle"; load(); hi(); }); };

  // ===== 牌 =====
  const cardHtml = (n, rev, cls, face) => `<span class="fzC ${cls || ""}${face ? " face" : ""}"><span class="in"><img class="bk" src="${url("back.webp")}" alt=""><img class="ft${rev ? " rev" : ""}" ${face ? `src="${url("c" + n + ".webp")}"` : `data-s="${url("c" + n + ".webp")}"`} alt=""></span></span>`;
  const flip = c => new Promise(ok => { const im = c.querySelector(".ft"); const go = () => { c.classList.add("face"); whoosh(); setTimeout(() => chime(1), 260); setTimeout(ok, 760); }; if(im.getAttribute("src")) return go(); let d = 0; const f = () => { if(!d){ d = 1; go(); } }; im.onload = f; im.onerror = f; im.src = im.dataset.s; setTimeout(f, 2500); });
  const stars = n => `<span class="fzStar">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}</span>`;
  const dstr = d => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;
  const btns = a => `<div class="fzBtns">${a.map(([k, t, c]) => `<button class="btn ${c || ""}" data-b="${k}">${t}</button>`).join("")}</div>`;
  const bind = m => B.querySelectorAll("[data-b]").forEach(b => b.onclick = () => { if(busy) return; tap(); m[b.dataset.b] && m[b.dataset.b](b); });
  async function chat(t, b, o){ if(b){ b.disabled = true; } const ok = await ctx.say(t, JSON.stringify(Object.assign({ fz:1, g:id }, o))); ctx.toast(ok ? (mode() === "solo" ? "存到聊天室了" : "傳到聊天室囉") : "傳不出去，等一下再試"); if(b && !ok) b.disabled = false; }

  // ===== 存成圖片（寬 1080，高度看文字多少）=====
  const img = s => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = s; });
  async function save(o){       // 直式海報 1080×1920（字多就更長）：占卜小屋＋貓＋牌＋金框。o：{title, sub, cards:[{n,rev,l}], lv, lead, lines:[{t,c,z,g,stars}]}
    if(busy) return; busy = true; ctx.toast("正在做圖片…");
    try{
      try{ await document.fonts.load("40px Cubic11"); }catch(e){}
      const [room, po, frm] = await Promise.all([img(url("room.webp")), img(url(cat.k + ".jpg")), img(url("frame.svg"))]), cs = o.cards || [], cim = await Promise.all(cs.map(k => img(url("c" + k.n + ".webp"))));
      const W = 1080, c = document.createElement("canvas"); c.width = W; c.height = 10; const g = c.getContext("2d"), Fo = n => `${Math.round(n / 12) * 12}px Cubic11, sans-serif`, three = cs.length > 1, ink = "#f6ead8";
      const nine = (x, y, w, h, k) => { if(!frm) return; const q = 70, e = q * k, X = [[0, q, x, e], [q, 60, x + e, w - 2 * e], [130, q, x + w - e, e]], Y = [[0, q, y, e], [q, 60, y + e, h - 2 * e], [130, q, y + h - e, e]]; X.forEach((a, i) => Y.forEach((b, j) => { if(i === 1 && j === 1) return; g.drawImage(frm, a[0], b[0], a[1], b[1], a[2], b[2], a[3], b[3]); })); };
      const gold = (y, z) => { const l = g.createLinearGradient(0, y - z, 0, y + z * .2); l.addColorStop(0, "#fff6cf"); l.addColorStop(.5, "#ffd98a"); l.addColorStop(1, "#d9943a"); return l; };
      const px = 72, pw = W - 2 * px, tx = px + 62, maxW = W - 2 * tx, py = three ? 1180 : 1010;
      const wrap = (t, mw) => { const r = []; let s = ""; for(const ch of [...String(t)]){ if(g.measureText(s + ch).width > mw && !/[，。、！？」）：…]/.test(ch)){ r.push(s); s = ch; } else s += ch; } if(s) r.push(s); return r; };
      const y0 = py + (o.lv ? (o.lead ? 286 : 250) : 100), cx = W / 2;
      let kz = 1, dy = 0; const text = draw => { let y = y0 + dy; const st = o.lines.filter(l => l.stars);
        for(const l of o.lines){ const z = Math.round((l.z || 34) * kz / 12) * 12; g.font = Fo(z);
          if(l.stars){ const i = st.indexOf(l), xx = tx + (i % 2) * (maxW / 2 + 14); if(draw){ g.fillStyle = "#d8c8ee"; g.fillText(l.t, xx, y); for(let n = 0; n < 5; n++){ g.fillStyle = n < l.stars ? "#ffcf62" : "rgba(255,255,255,.16)"; const sx = xx + maxW / 2 - 206 + n * 40, sy = y - z * .36; g.beginPath(); for(let q = 0; q < 10; q++){ const a = -Math.PI / 2 + q * Math.PI / 5, r = q % 2 ? 7 : 17; g.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r); } g.fill(); } } if(i % 2 || i === st.length - 1) y += z * 1.75; if(i === st.length - 1) y += 14; continue; }
          if(l.hr){ if(draw){ const q = g.createLinearGradient(tx, 0, W - tx, 0); q.addColorStop(0, "rgba(232,176,74,0)"); q.addColorStop(.5, "rgba(232,176,74,.9)"); q.addColorStop(1, "rgba(232,176,74,0)"); g.fillStyle = q; g.fillRect(tx, y - 26, maxW, 2); g.save(); g.translate(cx, y - 25); g.rotate(Math.PI / 4); g.fillStyle = "#ffe39a"; g.fillRect(-7, -7, 14, 14); g.restore(); } y += 46; continue; }
          let x = tx; if(l.tag){ g.font = Fo(z - 3); const tw = g.measureText(l.tag).width + 28; if(draw){ g.fillStyle = l.tc || "#5f9e78"; g.fillRect(tx, y - z * .98, tw, z * 1.34); g.fillStyle = "#fff"; g.fillText(l.tag, tx + 14, y - 1); } x += tw + 20; g.font = Fo(z); }
          for(const s of wrap(l.t, maxW - (x - tx))){ if(draw){ g.textAlign = l.a || "left"; g.fillStyle = l.c || ink; g.fillText(s, l.a ? cx : x, y); g.textAlign = "left"; } y += z * 1.5; } y += (l.g == null ? 12 : l.g) * kz; } return y; };
      for(kz = 1.5; kz > 1 && text(false) > 1716; kz -= .05); if(kz < 1) kz = 1; { const f = 1716 - text(false); if(f > 0) dy = Math.min(90, f / 2); }
      const pe = Math.max(1760, Math.round(text(false) + 34)), H = pe + 160; c.height = H; g.imageSmoothingQuality = "high";
      // 房間＋貓（跟遊戲畫面同一個位置算法：原圖 640 單位＝貓的畫面）
      g.fillStyle = "#0b0616"; g.fillRect(0, 0, W, H); const u = W / 640, sy = 150; if(room) g.drawImage(room, -450 * u, sy - 250 * u, 1344 * u, 1586 * u);
      if(po){ const t = document.createElement("canvas"); t.width = t.height = W; const h = t.getContext("2d"); h.drawImage(po, 0, 0, W, W); h.globalCompositeOperation = "destination-in"; const m = h.createLinearGradient(0, 0, 0, W); m.addColorStop(0, "rgba(0,0,0,0)"); m.addColorStop(.05, "#000"); m.addColorStop(.95, "#000"); m.addColorStop(1, "rgba(0,0,0,0)"); h.fillStyle = m; h.fillRect(0, 0, W, W); g.drawImage(t, 0, sy); }
      let sh = g.createLinearGradient(0, py - 130, 0, py + 260); sh.addColorStop(0, "rgba(14,6,30,0)"); sh.addColorStop(1, "rgba(14,6,30,.86)"); g.fillStyle = sh; g.fillRect(0, py - 130, W, H); sh = g.createLinearGradient(0, 0, 0, 230); sh.addColorStop(0, "rgba(14,6,30,.75)"); sh.addColorStop(1, "rgba(14,6,30,0)"); g.fillStyle = sh; g.fillRect(0, 0, W, 230);
      const R = rng(o.title + o.sub); for(let i = 0; i < 70; i++){ const x = R() * W, y = R() * H, q = 1 + R() * 3.4; g.globalAlpha = .25 + R() * .6; g.fillStyle = "#ffe9a8"; g.beginPath(); for(let k = 0; k < 8; k++){ const a = k * Math.PI / 4, e = k % 2 ? q * .35 : q * 1.9; g.lineTo(x + Math.cos(a) * e, y + Math.sin(a) * e); } g.fill(); } g.globalAlpha = 1;
      // 標題
      g.textAlign = "center"; g.font = Fo(66); g.shadowColor = "rgba(20,5,40,.95)"; g.shadowBlur = 22; g.fillStyle = gold(118, 66); g.fillText(o.title, cx, 122); g.shadowBlur = 14; g.font = Fo(30); g.fillStyle = "#f3e2ff"; g.fillText(o.sub, cx, 172); g.shadowBlur = 0; { const tw = 66 * [...o.title].length / 2 + 40; for(const d of [-1, 1]){ g.save(); g.translate(cx + d * tw, 98); g.rotate(Math.PI / 4); g.fillStyle = "#ffe39a"; g.fillRect(-8, -8, 16, 16); g.restore(); g.fillStyle = "#e8b04a"; g.fillRect(cx + d * (tw + 20) - (d < 0 ? 90 : 0), 97, 90, 2); } }
      // 內容框
      const pg = g.createLinearGradient(0, py, 0, pe); pg.addColorStop(0, "rgba(48,22,84,.93)"); pg.addColorStop(.5, "rgba(28,13,56,.95)"); pg.addColorStop(1, "rgba(18,8,38,.96)"); g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 40; g.fillStyle = pg; g.fillRect(px, py, pw, pe - py); g.shadowBlur = 0; nine(px - 8, py - 8, pw + 16, pe - py + 16, 1.5);
      if(o.lv){ let z = o.pct ? 116 : 96; g.font = Fo(z); const mw = cs.length === 1 ? pw - 420 : maxW; while(z > 50 && g.measureText(o.lv).width > mw){ z -= 4; g.font = Fo(z); } const lx = cs.length === 1 ? tx : cx, by = py + 132; g.textAlign = cs.length === 1 ? "left" : "center"; g.shadowColor = "rgba(255,190,90,.55)"; g.shadowBlur = 34; g.fillStyle = gold(by, z); g.fillText(o.lv, lx, by); g.shadowBlur = 0; if(o.lead){ g.font = Fo(32); g.fillStyle = "#c9b3ea"; g.fillText(o.lead, lx, by + 58); } }
      g.textAlign = "left"; text(true);
      // 牌
      const five = cs.length > 3, cw = five ? 176 : three ? 262 : 286, chh = cw * 1.6, gap = five ? 13 : 38; let x = three ? (W - cs.length * cw - (cs.length - 1) * gap) / 2 : W - px - 44 - cw; cs.forEach((k, i) => { const im = cim[i], y = five ? 838 + Math.abs(i - 2) * 14 : three ? 738 + (i === 1 ? -22 : 0) : py - 268, a = five ? (i - 2) * .035 : three ? (i - 1) * .055 : .05; g.save(); g.translate(x + cw / 2, y + chh / 2); g.rotate(a); const gl = g.createRadialGradient(0, 0, cw * .3, 0, 0, chh * .78); gl.addColorStop(0, "rgba(255,214,120,.55)"); gl.addColorStop(1, "rgba(190,110,255,0)"); g.fillStyle = gl; g.fillRect(-chh, -chh, chh * 2, chh * 2); g.shadowColor = "rgba(5,0,15,.75)"; g.shadowBlur = 30; g.shadowOffsetY = 14; if(im){ if(k.rev){ g.rotate(Math.PI); g.shadowOffsetY = 14; } g.drawImage(im, -cw / 2, -chh / 2, cw, chh); } g.restore(); if(k.l){ g.font = Fo(32); g.textAlign = "center"; g.shadowColor = "rgba(20,5,40,1)"; g.shadowBlur = 12; g.fillStyle = "#ffe9a8"; g.fillText(k.l, x + cw / 2, y - 22); g.shadowBlur = 0; g.textAlign = "left"; } x += cw + gap; });
      // 外框、落款
      nine(18, 18, W - 36, H - 36, 1.7); g.textAlign = "center"; g.font = Fo(38); g.fillStyle = gold(H - 88, 38); g.fillText("喵的小窩", cx, H - 88); g.font = Fo(24); g.fillStyle = "#b8a6d2"; g.fillText("meow-nest.github.io・占卜純屬好玩", cx, H - 50); g.textAlign = "left";
      if(!alive) return; const uu = c.toDataURL("image/jpeg", .93), m = sheet(`<img class="fzPic" alt="占卜圖片" src="${uu}"><div class="fzBtns"><button class="btn" data-s>存到手機</button><button class="btn sub" data-x>關閉</button></div><small class="fzSm">存不下來的話，長按圖片選「下載圖片」</small>`, "pic");
      m.querySelector("[data-s]").onclick = async () => { tap(); try{ const b = await new Promise(k => c.toBlob(k, "image/jpeg", .93)), f = new File([b], "貓貓占卜.jpg", { type:"image/jpeg" }); if(navigator.canShare && navigator.canShare({ files:[f] })){ await navigator.share({ files:[f] }); return; } const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); ctx.toast("圖片下載中"); }catch(e){ if(e && e.name === "AbortError") return; ctx.toast("長按圖片選「下載圖片」"); } };
    } finally { busy = false; }
  }

  // ===== 小窩的人今天抽了沒 =====
  let S = {};     // 共用存檔整理過的
  const meK = () => u8(ctx.me.uid), today = () => tpDay();
  const mine = () => { const x = S[meK()]; return x && x.d === today() ? x : null; };
  const people = () => { try{ return ctx.allMembers(); }catch(e){ return []; } };
  function nestHtml(){ const m = people(); if(m.length < 2) return ""; const d = today();
    return `<div class="fzNest"><h4>小窩今天的占卜</h4><div class="r">${m.map(p => { const x = S[u8(p.uid)], has = x && x.d === d, r = has && x.k != null ? daily(p.uid, d, x.k, mode()) : null; const tt = has && x.t ? x.t.map(n => F.tarot[Math.abs(n) - 1].n + (n < 0 ? "（逆）" : "")).join("、") : "";
      return `<button class="fzP${r || tt ? "" : " no"}" data-p="${esc(u8(p.uid))}"><span class="av">${ctx.sprite(p.cat, r ? "happy" : "normal")}</span><b data-noi18n>${esc(p.name)}</b><small>${r ? r.lv : tt ? "抽了塔羅" : "還沒來"}</small></button>`; }).join("")}</div></div>`; }
  function nestBind(){ B.querySelectorAll("[data-p]").forEach(b => b.onclick = () => { const p = people().find(q => u8(q.uid) === b.dataset.p), x = p && S[u8(p.uid)]; if(!x || x.d !== today() || (x.k == null && !x.t)) return ctx.toast("ta 今天還沒來喔"); tap();
      const r = x.k != null ? daily(p.uid, x.d, x.k, mode()) : null;
      sheet(`<h3><span data-noi18n>${esc(p.name)}</span>・<span>今天</span></h3>${r ? `<div ${NOI}><div class="fzMini">${cardHtml(r.card, 0, "s", 1)}<div><em class="fzLv">${r.lv}</em><p>${r.msg}</p></div></div>${scoreHtml(r)}</div>` : ""}${x.t ? `<h4 class="fzH4">塔羅牌</h4><div class="fzRow">${x.t.map(n => `<div class="fzT">${cardHtml(Math.abs(n) - 1, n < 0, "s", 1)}<small ${NOI}>${F.tarot[Math.abs(n) - 1].n}${n < 0 ? "・逆位" : ""}</small></div>`).join("")}</div>` : ""}<button class="btn sub" data-x>關閉</button>`); }); }
  const scoreHtml = r => `<div class="fzSc">${r.s.map(([k, n]) => `<div><span>${F.asp[k]}</span>${stars(n)}</div>`).join("")}</div>`;
  const loc = o => { const k = meK(), d = today(); S[k] = Object.assign(S[k] && S[k].d === d ? S[k] : { d }, o); };   // 伺服器沒回應時，自己手機先看得到結果
  async function putMine(o){ const k = meK(), d = today(); const r = await ctx.update("fortune", s => { const u = cleanF(s), x = u[k] && u[k].d === d ? u[k] : { d }; u[k] = Object.assign(x, o); const lim = tpDay(-7); for(const q of Object.keys(u)) if(u[q].d < lim) delete u[q]; return { v:1, u }; }); if(r) S = cleanF(r); else { loc(o); ctx.toast("網路不太順，這次的結果沒有存到小窩"); } }

  // ===================== 選牌：整副 78 張攤開，手指滑到哪張哪張就浮起來，放手選那張；翻牌前可以換 =====================
  function fan(N, PO, tip, after, done){
    const sl = Array(N).fill(-1), has = i => sl.includes(i), next = () => sl.indexOf(-1);
    B.innerHTML = `<div class="fzSl n${N}">${sl.map((_, k) => `<button data-s="${k}" aria-label="換這張牌">${N > 1 ? `<small>${PO[k]}</small>` : ""}<span><img src="${url("back.webp")}" alt=""></span></button>`).join("")}</div><div class="fzAct"><p class="fzTip" id="fzNt"></p>${btns([["flip", "翻牌"], ["re", "全部重選", "sub"]])}</div>
      <div class="fzFan" data-notap>${Array.from({ length:78 }, (_, i) => `<button data-i="${i}" style="--i:${i % 13 + Math.floor(i / 13) * 3};--r:${((i % 13 - 6) * 1.5).toFixed(1)}deg" aria-label="第 ${i + 1} 張牌"></button>`).join("")}</div>${after || ""}`;
    const fn = B.querySelector(".fzFan"), bs = [...fn.children], ss = [...B.querySelectorAll("[data-s]")], act = B.querySelector(".fzAct"); let hot = -1, down = false, told = false;
    const paint = () => { const n = next(), full = n < 0; bs.forEach((b, i) => b.classList.toggle("sel", has(i))); ss.forEach((b, k) => { b.classList.toggle("on", sl[k] >= 0); b.classList.toggle("now", k === n); }); act.classList.toggle("full", full); fn.classList.toggle("full", full); $("#fzNt").textContent = full ? "" : N === 1 ? tip : `選第 ${n + 1} 張：${PO[n]}`; if(full && !told){ told = true; say(N === 1 ? "選好了嗎？想換就再點別張，決定了就翻牌。" : "選好了！想換哪張就點上面那張，決定了就翻牌。", true); } };
    const fly = (a, b) => { try{ const r = a.getBoundingClientRect(), t = b.getBoundingClientRect(), m = document.createElement("img"); m.src = url("back.webp"); m.className = "fzFly"; m.style.cssText = `left:${t.left - el.getBoundingClientRect().left}px;top:${t.top - el.getBoundingClientRect().top}px;width:${t.width}px;height:${t.height}px`; el.appendChild(m); const w = r.width || 40; m.animate([{ transform:`translate(${r.left + w / 2 - t.left - t.width / 2}px,${r.top + w * .8 - t.top - t.height / 2}px) scale(${w / t.width * 1.2})` }, { transform:"none" }], { duration:340, easing:"cubic-bezier(.3,.8,.3,1)" }).onfinish = () => { m.remove(); b.classList.remove("fl"); }; b.classList.add("fl"); setTimeout(() => { m.remove(); b.classList.remove("fl"); }, 600); }catch(e){ b.classList.remove("fl"); } };
    const take = i => { if(busy || i < 0 || has(i)) return; let k = next(); if(k < 0){ if(N > 1) return ctx.toast("先點上面要換的那張牌"); k = 0; } tone(880 + k * 160, .3, { type:"sine", vol:.2 }); try{ navigator.vibrate && navigator.vibrate(14); }catch(e){} sl[k] = i; paint(); fly(bs[i], ss[k].querySelector("span")); };
    const heat = i => { if(i === hot) return; if(hot >= 0) bs[hot].classList.remove("hot"); hot = i; if(i >= 0){ bs[i].classList.add("hot"); tone(1250 + (i % 13) * 22, .045, { type:"sine", vol:.07 }); if(down) try{ navigator.vibrate && navigator.vibrate(5); }catch(e){} } };
    // 用位置算手指在哪張牌上（牌疊在一起，不能靠瀏覽器判斷）
    const at = e => { const r = fn.getBoundingClientRect(), k = fn.offsetWidth / (r.width || 1), x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k, x0 = bs[0].offsetLeft, y0 = bs[0].offsetTop, cw = bs[1].offsetLeft - x0, rh = bs[13].offsetTop - y0, c = Math.floor((x - x0) / cw), w = Math.floor((y - y0) / rh); if(y < y0 - 26 || y > y0 + rh * 5 + cw * 3.6 || c < -1 || c > 15) return -1; const i = Math.max(0, Math.min(5, w)) * 13 + Math.max(0, Math.min(12, c)); return has(i) ? -1 : i; };
    fn.addEventListener("pointerdown", e => { if(busy || e.button) return; e.preventDefault(); down = true; try{ fn.setPointerCapture(e.pointerId); }catch(x){} heat(at(e)); });
    fn.addEventListener("pointermove", e => { if(busy || (!down && e.pointerType !== "mouse")) return; heat(at(e)); });
    fn.addEventListener("pointerup", e => { if(!down) return; down = false; const i = at(e); heat(-1); take(i); });
    fn.addEventListener("pointercancel", () => { down = false; heat(-1); }); fn.addEventListener("pointerleave", () => { if(!down) heat(-1); });
    fn.addEventListener("click", e => { const b = e.target.closest("[data-i]"); if(b && e.detail === 0) take(+b.dataset.i); });   // 鍵盤、輔助功能
    ss.forEach((b, k) => b.onclick = () => { if(busy || sl[k] < 0) return; tap(); sl[k] = -1; paint(); });
    bind({ re:() => { sl.fill(-1); whoosh(); paint(); }, flip:() => { if(next() >= 0) return; done(sl.slice()); } }); paint(); setTimeout(() => alive && fn.isConnected && toY(B.querySelector(".fzSl"), .16), 700);
  }
  const pre = a => a.forEach(i => { new Image().src = url("c" + i + ".webp"); });   // 牌面先下載，翻牌才不會卡

  // ===================== 每日運勢 =====================
  function dStart(){
    if(mine() && mine().k != null) return dShow(false);
    fan(1, [], "想著今天，滑到有感覺的那張放手", nestHtml(), async ([i]) => { busy = true; pre([daily(ctx.me.uid, today(), i, mode()).card]); const ok = await cast("", { n:1, p:putMine({ k:i }) }); if(!ok) return; if(!mine() || mine().k == null) loc({ k:i }); busy = false; dShow(true); }); nestBind();
  }
  async function dShow(fresh){
    const d = today(), x = mine(), r = daily(ctx.me.uid, d, x.k, mode()), T = F.tarot[r.card];
    B.innerHTML = `<div class="fzRes" ${NOI}><div class="fzTop">${`<span class="fzHalo">${cardHtml(r.card, 0, "l", !fresh)}</span>`}<div class="fzIn"><small>${dstr(d)} 今天的運勢</small><em class="fzLv">${r.lv}</em><p>${r.msg}</p><small class="fzG">今天的牌：${T.n}<br>${T.k}</small></div></div>${scoreHtml(r)}<p class="fzHint">${r.hint}</p>
      <div class="fzGB"><div><b>宜</b>${r.good}</div><div><b class="b">忌</b>${r.bad}</div></div><div class="fzLk"><span>幸運色<b><i style="background:${r.color[1]}"></i>${r.color[0]}</b></span><span>幸運小物<b>${r.item}</b></span><span>幸運數字<b>${r.num}</b></span></div></div>
      ${btns([["chat", mode() === "solo" ? "記到聊天室" : "傳到聊天室"], ["img", "存成圖片", "sub"]].filter(q => !(q[0] === "chat" && mode() === "solo")))}<p class="fzTip s">每天一次，明天再來找我</p>${nestHtml()}`; nestBind();
    bind({ chat:b => chat(`🔮 我今天的運勢是「${r.lv}」\n${r.msg}\n${r.hint}\n宜：${r.good}\n忌：${r.bad}\n幸運色 ${r.color[0]}・幸運小物 ${r.item}・幸運數字 ${r.num}`, b, { c:[r.card + 1], h:r.lv }),
      img:() => save({ title:"今天的運勢", sub:`${d.replace(/-/g, "/")}・${ctx.me.name}`, cards:[{ n:r.card }], lv:r.lv, lead:`今天的牌：${T.n}・${T.k}`, lines:[{ t:r.msg, z:40, g:20 }, ...r.s.map(([k, n]) => ({ t:F.asp[k], stars:n, z:32 })), { t:r.hint, z:32, c:"#d9b8ff", g:6 }, { hr:1 }, { tag:"宜", t:r.good, z:34, g:10 }, { tag:"忌", tc:"#c0605a", t:r.bad, z:34, g:14 }, { t:`幸運色 ${r.color[0]}・幸運數字 ${r.num}`, z:30, c:"#ffd98a", g:0 }, { t:`幸運小物 ${r.item}`, z:30, c:"#ffd98a" }] }) });
    if(fresh){ say(F.jump[Math.floor(Math.random() * F.jump.length)]); const R = B.querySelector(".fzRes"); R.classList.add("hold"); look(R); await wait(520); if(!alive) return; await flip(B.querySelector(".fzTop .fzC")); if(!alive) return; R.classList.remove("hold"); say(`${r.lv}！你抽到「${T.n}」。${T.t}`, true); }
    else say(`今天是「${r.lv}」喔。${T.t}`, true);
  }

  // ===================== 塔羅牌 =====================
  let tq = "any", tn = 1, tQ = "", RD = null;   // RD＝看懂的問題（狀況、是誰、最想知道哪一個），tQ＝自己打的問題（可以不寫，只在這支手機上，不存不傳）
  function tStart(){
    const last = mine() && mine().t;
    B.innerHTML = `<div class="fzOpt"><small>想問什麼？</small><div class="q4">${F.tq.map(([k, n]) => `<button data-q="${k}" class="${k === tq ? "on" : ""}">${n}</button>`).join("")}</div></div><div class="fzAsk fzTQ"><textarea id="fzTQ" maxlength="60" rows="2" placeholder="把想問的事寫下來（可以不寫）">${esc(tQ)}</textarea><small>問題只留在你的手機，不會傳出去</small></div><div class="fzOpt"><small>抽幾張？</small><div><button data-n="1" class="${tn === 1 ? "on" : ""}"><b>一張</b><i>仔細看一張</i></button><button data-n="3" class="${tn === 3 ? "on" : ""}"><b>三張</b><i>過去現在接下來</i></button><button data-n="5" class="${tn === 5 ? "on" : ""}"><b>五張</b><i>問題解析</i></button></div></div>${btns([["go", "開始洗牌"]])}${last ? `<p class="fzTip s"><span>你今天抽過：</span><span ${NOI}>${last.map(n => F.tarot[Math.abs(n) - 1].n).join("、")}</span></p>` : ""}${nestHtml()}`; nestBind();
    B.querySelectorAll("[data-q]").forEach(b => b.onclick = () => { tap(); tq = b.dataset.q; B.querySelectorAll("[data-q]").forEach(x => x.classList.toggle("on", x === b)); }); B.querySelectorAll("[data-n]").forEach(b => b.onclick = () => { tap(); tn = +b.dataset.n; B.querySelectorAll("[data-n]").forEach(x => x.classList.toggle("on", x === b)); });
    bind({ go:() => { tQ = $("#fzTQ").value.replace(/\s+/g, " ").trim(); RD = null; try{ document.activeElement.blur(); }catch(e){}
      const q = F.read.norm(toT(tQ)), K = F.read, no = (x, c) => { tQ = ""; aCare(x, c, tStart); };
      if(K.DANGER.test(q)) return no(K.DANGERT, true); if(CARE.test(tQ) && !JOKE.test(tQ)) return no(F.care, true); { const h = K.help(q); if(h) return no(h[1], h[2] === "c"); } if(PRO.test(tQ) || K.ILL.test(q)) return no(F.pro, false);
      if(!q || !zhUI()) return tDeal(); { const m = K.chat(q, a => a[Math.floor(Math.random() * a.length)], today()); if(m) return aChat(m); } RD = K.parse(q, tq); RD.f = K.focus(RD); tAsk(); } });
  }
  // 抽牌前先問一句：貓貓看到的是哪種事、你最想知道哪一個（看錯了可以改）
  const zhUI = () => { try{ return !/^(en|ja|ko)$/.test(localStorage.getItem("mw_lang") || "zh"); }catch(e){ return true; } };
  const toT = s => { const M = window.I18N_T2S; if(!M) return s; if(!toT.m){ toT.m = {}; for(const k in M) if([...k].length === 1 && !toT.m[M[k]]) toT.m[M[k]] = k; } return [...s].map(c => toT.m[c] || c).join(""); };
  const fw = s => String(s).split("{w}").join(esc(RD ? RD.w : "對方")).split("{o}").join(esc(RD && RD.o || "對方")).split("{p}").join(esc(RD && RD.p || "你第一個想到的"));
  // 閒聊、亂打、看不懂的：貓貓直接回一句，想抽還是可以抽
  function aChat(m){
    show("idle"); say(m, true); B.innerHTML = `<div class="fzCare" ${NOI}><p class="fzQs" data-noi18n>「${esc(tQ)}」</p><p>${esc(m)}</p></div>${btns([["wr", "寫一題給貓貓"], ["go", "直接抽牌", "sub"]])}`;
    bind({ wr:() => { tQ = ""; tStart(); const e = $("#fzTQ"); e && e.focus(); }, go:() => { tQ = ""; RD = null; tDeal(); } });
  }
  let ac0 = "";
  function tAsk(chg){
    const K = F.read, s = K.get(RD.id), chips = () => { const cc = ac0 || s.c; return `<div class="q4 fzCc">${Object.keys(K.CN).map(c => `<button data-c="${c}" class="${c === cc ? "on" : ""}">${K.CN[c]}</button>`).join("")}</div><div class="fzCh2"><div>${K.S.filter(x => x.c === cc).map(x => `<button data-s="${x.id}" class="${x.id === RD.id ? "on" : ""}">${x.n}</button>`).join("")}</div></div>`; };
    B.innerHTML = `<div class="fzOpt fzPre" ${NOI}><p class="fzQs" data-noi18n>「${esc(tQ)}」</p>${chg ? `<small>你問的是哪一種事？</small>${chips()}` : `<div class="fzSee"><span>貓貓看到的是<b>${s.c === "any" ? s.n : K.CN[s.c] + (s.n === K.CN[s.c] ? "" : "・" + s.n)}</b></span><button data-b="chg">${RD.sure ? "不是這個" : "看全部"}</button></div>${RD.alt && RD.alt.length ? `<small>也可能是這個？</small><div class="fzCh2 fzAl"><div>${RD.alt.map(x => `<button data-s="${x}">${K.get(x).n}</button>`).join("")}</div></div>` : ""}<small>你最想知道哪一個？</small><div class="fzFo">${s.f.map((x, i) => `<button data-f="${i}" class="${i === RD.f ? "on" : ""}">${fw(x[1])}</button>`).join("")}</div>`}</div>${chg ? "" : btns([["go", "開始洗牌"], ["bk", "回上一頁", "sub"]])}`;
    if(!chg) say(RD.sure ? "我看到了。先告訴我，你最想知道哪一個？" : s.id === "any" ? "這題很特別。你最想知道的是哪一個？" : "我先猜一個，你幫我看看對不對。", true); toY(B.querySelector(".fzPre"), .2);
    B.querySelectorAll("[data-c]").forEach(b => b.onclick = () => { tap(); ac0 = b.dataset.c; tAsk(true); }); B.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { tap(); ac0 = ""; const n = K.get(b.dataset.s), dw = { love:"對方", work:"對方", friend:"朋友", family:"家人", mood:"對方", any:"對方" }; if(n.c !== s.c && !/^(他|她|他們)$/.test(RD.w)) RD.w = dw[n.c]; if(n.o && !RD.o) RD.o = "對方"; RD.alt = [RD.id, ...(RD.alt || [])].filter(x => x !== n.id).slice(0, 4); RD.id = n.id; RD.sure = true; RD.f = K.focus(RD); tAsk(); });
    B.querySelectorAll("[data-f]").forEach(b => b.onclick = () => { tap(); RD.f = +b.dataset.f; B.querySelectorAll("[data-f]").forEach(x => x.classList.toggle("on", x === b)); });
    bind({ chg:() => { ac0 = ""; tAsk(true); }, bk:tStart, go:() => {
      // 同一題今天問過：先問要看剛剛的，還是真的要重抽（只記代碼，不記問題）
      const h = hash(toT(tQ).replace(/[\s?？!！。，,.～~]/g, "") + "|" + RD.id + RD.f).toString(36), o = ld().tl, old = o && o.d === today() && Array.isArray(o.m) && o.m.find(x => Array.isArray(x) && x[0] === h && Array.isArray(x[1]) && [1, 3, 5].includes(x[1].length) && x[1].every(n => Number.isInteger(n) && n && Math.abs(n) <= 78)); RD.h = h;
      if(!old) return tDeal(); say("這題你今天問過囉。同一天一直重抽，心會更亂喔。", true);
      B.innerHTML = btns([["old", "看剛剛的答案"], ["new", "還是要重抽", "sub"]]); bind({ old:() => { tn = old[1].length; tShow(old[1]); }, new:tDeal }); } });
  }
  // 針對問題的回答：你問的事 → 大概方向 → 現在的心情 →（牌的意思 → 放到你的問題上）→ 今天能做的小事 → 反問一句
  function readOf(C, sum, tip){
    const K = F.read, V = K.VOICE, s = K.get(RD.id), f = s.f[RD.f] || s.f[0], N = C.length, R = rng(`rd|${C.map(c => c.i + "" + c.rev).join()}|${RD.id}|${toT(tQ)}`), q = K.norm(toT(tQ)), P = x => `<p>${x}</p>`;
    { const x = C[N === 3 ? 1 : 0], op = RD.op; RD.p = op && s.p ? op[x.i % op.length] : s.p ? s.p[x.i < 22 ? 4 : x.T.su] : ""; }
    const core = c => K.CORE[c.i][c.rev ? 1 : 0], su = c => c.i < 22 ? 4 : c.T.su, nm = c => `${c.rev ? "倒過來的" : ""}<b>「${c.T.n}」</b>`, v = leanOf(C), now = core(C[N === 3 ? 1 : 0]).v, end = core(C[N - 1]).v;
    const say_ = (a, c) => pick(R, a).split("{c}").join(nm(c)), is = c => pick(R, V.is).split("{x}").join(core(c).t), own = c => s.c === "work" ? c.T.w[c.rev ? 1 : 0] : s.c === "mood" ? c.T.m[c.rev ? 1 : 0] : "";
    // 先拿他自己寫的那幾個字來回，不換句話說
    const cl = tQ.split(/[，,。.！!？?；;～~\n]+/).map(x => x.trim()).filter(x => x.length > 3 && x.length < 25), hit = cl.find(x => s.re.test(toT(x))) || cl[0], ask = cl.length > 1 ? cl.slice().reverse().find(x => x !== hit && /嗎|是不是|會不會|該不該|要不要|怎麼|為什麼|什麼時候|有沒有|還是|能不能/.test(toT(x))) : "";
    const dur = K.DUR.exec(q), soon = !dur && K.SOON.exec(q), det = K.DET.filter(x => x[0].test(q)).slice(0, 1).map(x => fw(x[1])); if(!det.length && dur) det.push(`「${esc(dur[1])}」你記得這麼清楚，表示你一直有在數。`); if(!det.length && soon) det.push(`時間很近了，所以先看眼前做得到的就好。`);
    const quo = s.id === "any" || hit && cl.length < 2 && s.c === "any" ? `<span data-noi18n>你問「${esc(tQ.replace(/[?？。!！\s]+$/, ""))}」。</span>` : hit && cl.length > 1 ? `<span data-noi18n>你說「${esc(hit)}」${ask ? `，其實最想問的是「${esc(ask)}」` : ""}。</span>` : "";
    const how = /^(food|wear)$/.test(s.id) ? "" : fw(K.line(s, f[0], su(C[N === 3 ? 1 : 0]))), first = say_(V.open[now], C[N === 3 ? 1 : 0]) + is(C[N === 3 ? 1 : 0]), tail = "這是照現在走下去的樣子，你做了不一樣的事，它也會跟著變。", low = c => { const x = K.CORE[c.i]; return (core(c).v < 2 ? core(c) : x[0].v < x[1].v ? x[0] : x[1]).t; };
    let h = P(quo + (det[0] || fw(s.s))) + `<section class="an">${/^(food|wear)$/.test(s.id) ? "" : `<span class="fzTn v${v}">${["有點卡，要換個方法", "還沒定，要再等等", "比較順，可以往前"][v]}</span>`}${P(`<b>${fw(f[4 - v])}</b>`)}</section>` + P(fw(s.m)) + `<section><h5>牌是這樣說的</h5>`;
    if(N === 1) h += P(first) + (own(C[0]) ? P(own(C[0])) : "") + P(how);
    else if(N === 3) h += P(first + (own(C[1]) || "")) + P(how) + P(say_(V.past, C[0]).split("{x}").join(core(C[0]).t)) + P(say_(V.next, C[2]).split("{x}").join(core(C[2]).t) + K.PATH[now * 3 + end]) + P(tail);
    else h += P(first + (own(C[0]) || "")) + P(`${say_(V.block, C[1]).split("{x}").join(low(C[1]))}${say_(V.root, C[2]).split("{x}").join(core(C[2]).t)}`) + P(`${say_(V.tip, C[3]).split("{x}").join(core(C[3]).t)}${how}`) + P(say_(V.next, C[4]).split("{x}").join(core(C[4]).t) + K.PATH[now * 3 + end]) + P(tail);
    const Q = s.q, PO = N === 5 ? F.p5 : F.tpos;
    return h + `</section><section><h5>今天可以做的</h5>${P(fw(pick(R, s.a)))}</section><section><h5>換我問你</h5>${P(fw(Q[0]))}<div class="fzFo"><button data-r="1">${fw(Q[1])}</button><button data-r="2">${fw(Q[3])}</button></div><div class="fzRp" id="fzRp" aria-live="polite"></div></section>`
      + `<section><h5>還沒講到你想問的？</h5><div class="fzFo">${s.f.map((x, i) => i === (s.f[RD.f] ? RD.f : 0) ? "" : `<button data-m="${i}">${fw(x[1])}</button>`).join("")}</div><div class="fzRp" id="fzRm" aria-live="polite"></div></section>`
      + `<details class="fzMr"><summary>看每張牌的牌面和牌義</summary>${C.map((c, k) => `<h6>${N > 1 ? PO[k] + "・" : ""}${c.T.n}<small>${c.rev ? "逆位・" : ""}${c.T.k}</small></h6>${P(`<i>${F.deep.s[c.i]}</i>`)}${P(c.rev ? c.T.r : c.T.u)}`).join("")}</details>`;
  }
  // 整體偏向：0 有點卡、1 還要等、2 比較順（現在的牌＋最後那張）
  function leanOf(C){ const K = F.read, N = C.length, g = c => K.CORE[c.i][c.rev ? 1 : 0].v, a = g(C[N === 3 ? 1 : 0]), b = g(C[N - 1]); return a === b ? a : Math.abs(a - b) === 2 ? 1 : b; }
  function tDeal(){
    // 真的洗 78 張：順序和正逆位都在洗牌時決定（正位、逆位各一半），抽過的不會再出現
    const rn = n => { try{ const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; }catch(e){ return Math.floor(Math.random() * n); } };
    const deck = Array.from({ length:78 }, (_, i) => (i + 1) * (rn(2) ? 1 : -1)); for(let i = 77; i > 0; i--){ const j = rn(i + 1); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    const N = tn, PO = N === 5 ? F.p5 : F.tpos; say(N === 1 ? "78 張都洗好了。想著你的問題，滑到有感覺的那張放手。" : `78 張都洗好了。想著你的問題，依序選${N === 3 ? "三" : "五"}張。`, true); whoosh();
    fan(N, PO, "選一張牌", "", async a => { const got = a.map(i => deck[i]); busy = true; pre(got.map(n => Math.abs(n) - 1)); const ok = await cast("", { n:N, p:putMine({ t:got }) }); if(!ok) return; busy = false; tShow(got); });
  }
  // 整體解讀：大牌多不多、哪個牌組最多、有沒有重複的數字、人物牌、正逆位
  function whole(C, fr){
    const N = C.length, o = [], mj = C.filter(c => c.i < 22).length, rv = C.filter(c => c.rev).length, mi = C.filter(c => c.i > 21).map(c => c.T), W = F.whole, V = F.whole2;
    if(mj >= Math.ceil(N / 2)) o.push(fr(V.major).replace("{n}", mj)); else if(!mj) o.push(fr(V.minor));
    const sc = F.suit.map(x => mi.filter(t => t.su === x).length), mx = Math.max(...sc); if(mx >= 2 && sc.filter(x => x === mx).length === 1) o.push(fr(V["s" + sc.indexOf(mx)]));
    for(let n = 1; n <= 10; n++) if(mi.filter(t => t.no === n).length > 1) o.push(W.no[n - 1]);
    const ct = mi.filter(t => t.no > 10).length; if(ct > 1) o.push(fr(V.court).replace("{n}", ct));
    if(N === 5){ if(!rv && !C.some(c => c.T.h)) o.push(fr(V.up)); else if(rv >= 3) o.push(fr(V.rev)); o.push(fr(V[(C[4].T.h ? "H" : "G") + (C[4].rev ? "R" : "U")])); }
    return o;
  }
  // 沒選主題但有打問題：看字猜是關係、課業工作還是心情
  const tkOf = q => { const i = q ? F.topic.findIndex(x => x.re.test(q)) : -1; return [0, 5, 8].includes(i) ? "l" : [1, 2].includes(i) ? "w" : i === 6 ? "m" : undefined; };
  const TN = { l:"關係", w:"課業工作", m:"心情" };
  // 深入解讀（12/26 站長：要像 AI 回答那樣完整）：牌面象徵 → 牌義 → 放到問題上 → 換個角度 → 可以怎麼做 → 祝福
  function deep(C, PO, TK, sum, tip, M, R){
    const D = F.deep, N = C.length, fr = a => fresh_(M, a, R), P = x => `<p>${x}</p>`, H = (t, b) => `<section><h5>${t}</h5>${b}</section>`;
    const pool = (T, rv) => (rv ? [T.r, T.r2, T.r3] : [T.u, T.u2, T.u3]).filter(Boolean), other = (c, used) => { const a = pool(c.T, c.rev).filter(x => !used.some(u => u.includes(x.slice(0, 5)))); return a.length ? fr(a) : ""; };
    const su = C.filter(c => c.i > 21).map(c => c.T.su), top = [0, 1, 2, 3].map(s => su.filter(x => x === s).length), mj = N - su.length, bl = fr(D.bless[mj >= Math.max(...top) ? 0 : 1 + top.indexOf(Math.max(...top))]);
    const step = a => `<ol>${a.map(x => `<li>${x}</li>`).join("")}</ol>`, last = `<p class="bl">${bl}</p>`;
    if(N === 1){ const c = C[0], rv = c.rev ? 1 : 0, a = c.rev ? c.T.r : c.T.u, b = other(c, [a]);
      return H("牌面象徵", P(D.s[c.i])) + H("這張牌想說", P(a) + P(fr(rv ? D.rev : D.up) + b))
        + H(TK ? `放到你的${TN[TK]}上` : "放到你的生活裡", TK ? P(c.T[TK][rv]) + P(other(c, [a, b])) : `<dl>${["l", "w", "m"].map(k => `<dt>${TN[k]}</dt><dd>${c.T[k][rv]}</dd>`).join("")}</dl>`)
        + H("換個角度看", P(`如果覺得不太像你，也可能是這樣：${fr(pool(c.T, !c.rev))}`)) + H("可以怎麼做", step([c.T.t, c.T.t2, c.T.t3])) + last; }
    return C.map((c, k) => { const z = other(c, [c.x]); return `<section class="cd"><h5>${PO[k]}・${c.T.n}<small>${c.rev ? "逆位・" : ""}${c.T.k}</small></h5>${P(`<i>${D.s[c.i]}</i>`)}${P(c.x)}${z && !c.x.includes(z) ? P(z) : ""}${TK && k === (N === 5 ? 0 : 1) && !c.x.includes(c.T[TK][c.rev ? 1 : 0]) ? P(`放到${TN[TK]}上：${c.T[TK][c.rev ? 1 : 0]}`) : ""}</section>`; }).join("")
      + H(`${N === 3 ? "三" : "五"}張牌連起來看`, P(N === 3 ? `你從「${C[0].T.k}」一路走過來，現在站在「${C[1].T.k}」，正往「${C[2].T.k}」的方向去。` : `現在的狀況是「${C[0].T.k}」，卡住的地方是「${C[1].T.k}」，它是從「${C[2].T.k}」來的。牌建議你用「${C[3].T.k}」去面對，就會慢慢走向「${C[4].T.k}」。`) + sum.map(P).join(""))
      + H("可以怎麼做", step((N === 3 ? C : [C[0], C[1], C[3]]).map((c, k) => k === 2 ? tip : fr([c.T.t, c.T.t2, c.T.t3])))) + last;
  }
  async function tShow(got){
    const N = got.length, C = got.map(n => ({ i:Math.abs(n) - 1, rev:n < 0, T:F.tarot[Math.abs(n) - 1] })), R = rng(got.join() + today()), PO = N === 5 ? F.p5 : F.tpos, TK = RD ? undefined : { love:"l", work:"w", mood:"m" }[tq] || tkOf(tQ), M = ld(), one = (...a) => fresh_(M, a.filter(Boolean)), U = T => one(T.u, T.u2, T.u3), V = T => one(T.r, T.r2, T.r3), topic = c => one(TK && c.T[TK][c.rev ? 1 : 0], c.rev ? c.T.r : c.T.u, c.rev ? c.T.r2 : c.T.u2, c.rev ? c.T.r3 : c.T.u3), past = c => one(c.T.p, c.T.p2) + (c.rev ? fresh_(M, F.revP, R) : ""), next = c => one(c.T.f, c.T.f2) + (c.rev ? fresh_(M, F.revF, R) : "");
    // 每個位置有自己的唸法。三張：過去、現在、接下來；五張：現況、阻礙、原因、建議、結果
    C.forEach((c, k) => c.x = N === 1 ? topic(c) : N === 3 ? [past, topic, next][k](c) : [topic, q => `擋在前面的是「${q.T.k}」的課題。${q.T.h ? U(q.T) : V(q.T)}`, past, q => q.T.h ? q.rev ? V(q.T) : `要小心「${q.T.k}」的狀況，先有準備就不怕。` : q.rev ? `先不要急。${V(q.T)}` : U(q.T), next][k](c));
    const pr = N === 3 ? fresh_(M, F.pair.find(x => x.k === C.map(c => !!c.T.h === c.rev ? "G" : "B").join("")).t, R) : "", wh = N > 1 ? whole(C, a => fresh_(M, a, R)) : [], sum = [pr, ...wh].filter(Boolean), tipAt = N === 5 ? 3 : N - 1, tip = one(C[tipAt].T.t, C[tipAt].T.t2, C[tipAt].T.t3), dp = RD ? readOf(C, sum, tip) : deep(C, PO, TK, sum, tip, M, R); L = ld(); L.seen = M.seen; if(RD && RD.h){ const o = L.tl && L.tl.d === today() && Array.isArray(L.tl.m) ? L.tl.m : []; L.tl = { d:today(), m:[[RD.h, got], ...o.filter(x => Array.isArray(x) && x[0] !== RD.h)].slice(0, 20) }; } sv(L);
    B.innerHTML = `<div class="fzRes hold" ${NOI}>${tQ ? `<small class="fzQs" data-noi18n>「${esc(tQ)}」</small>` : ""}<div class="fzRow${N === 1 ? " one" : N === 5 ? " five" : ""}">${C.map((c, k) => `<div class="fzT">${N > 1 ? `<small>${PO[k]}</small>` : ""}<button data-z="${k}" aria-label="放大看">${cardHtml(c.i, c.rev, N === 1 ? "xl" : "m3")}</button><b>${c.T.n}${c.rev ? "<i>逆位</i>" : ""}</b></div>`).join("")}</div><p class="fzHw" id="fzHw">正在翻牌……</p><p class="fzTip s">點牌可以放大看</p>
      <div class="fzDp">${dp}</div></div>
      ${btns([...(mode() === "solo" ? [] : [["chat", "傳到聊天室"]]), ["img", "存成圖片", "sub"], ["again", "再問一題", "sub"]])}`;
    B.querySelectorAll("[data-z]").forEach(b => b.onclick = () => { const c = C[+b.dataset.z]; if(!b.querySelector(".face")) return; tap(); sheet(`<img class="fzBig${c.rev ? " rev" : ""}" src="${url("c" + c.i + ".webp")}" alt=""><h3>${c.T.n}${c.rev ? "・逆位" : ""}</h3><p class="fzTip">${c.T.k}</p><button class="btn sub" data-x>關閉</button>`, "big"); });
    if(RD){ const s = F.read.get(RD.id), txt = i => fw(s.q[i]); B.querySelectorAll("[data-r]").forEach(b => b.onclick = () => { tap(); const i = +b.dataset.r * 2; B.querySelectorAll("[data-r]").forEach(x => x.classList.toggle("on", x === b)); $("#fzRp").innerHTML = `<p>${txt(i)}</p>`; chime(); });
      B.querySelectorAll("[data-m]").forEach(b => b.onclick = () => { tap(); const x = s.f[+b.dataset.m]; B.querySelectorAll("[data-m]").forEach(y => y.classList.toggle("on", y === b)); $("#fzRm").innerHTML = `<p>${fw(x[4 - leanOf(C)])}</p><p>${fw(F.read.line(s, x[0], C[N === 3 ? 1 : 0].i < 22 ? 4 : C[N === 3 ? 1 : 0].T.su))}</p>`; chime(); }); }
    bind({ again:() => { tQ = ""; RD = null; show("idle"); tStart(); hi(); }, chat:b => chat(`🔮 我抽到的塔羅牌：${C.map((c, k) => (N > 1 ? PO[k] + "「" : "「") + c.T.n + (c.rev ? "・逆位" : "") + "」").join(" ")}\n${N === 1 ? C[0].x + "\n貓貓建議：" + tip : sum.join("\n") + "\n貓貓建議：" + tip}`.slice(0, 480), b, { c:got, h:N === 1 ? C[0].T.n + (C[0].rev ? "・逆位" : "") : "" }),
      img:() => save({ title:"貓咪塔羅牌", sub:`${today().replace(/-/g, "/")}・${ctx.me.name}`, cards:C.map((c, k) => ({ n:c.i, rev:c.rev, l:N > 1 ? PO[k] : "" })), lv:N === 1 ? C[0].T.n : "", lead:N === 1 ? (C[0].rev ? "逆位・" : "") + C[0].T.k : "", lines:N === 1 ? [{ t:C[0].x, z:42, g:20 }, { hr:1 }, { t:"貓貓建議", z:32, c:"#ffd98a", g:0 }, { t:tip, z:38, c:"#a8e6c0" }] : [...C.map((c, k) => [{ t:`${PO[k]}・${c.T.n}${c.rev ? "（逆位）" : ""}`, z:38, c:"#ffd98a", g:-2 }, { t:c.x, z:32, g:18 }]).flat(), { hr:1 }, ...sum.map(t => ({ t, z:34, c:"#a8e6c0", g:4 }))] }) });
    say(F.jump[Math.floor(Math.random() * F.jump.length)]); look(B.querySelector(".fzRes")); await wait(520); { let q = 0; for(const c of B.querySelectorAll(".fzRow .fzC")){ if(!alive) return; q++; if(N > 1 && $("#fzHw")) $("#fzHw").textContent = `正在翻第 ${q} 張，共 ${N} 張……`; await flip(c); } } if(!alive) return; B.querySelector(".fzRes").classList.remove("hold");
    say(RD ? "我看完了，先跟你說重點。" : N === 1 ? `是「${C[0].T.n}」${C[0].rev ? "，而且牠倒過來了" : ""}。${tip}` : sum[0] || tip, true);
  }

  // ===================== 問一個問題 =====================
  const CARE = /(想|要|去|好想).{0,3}(死|消失|自殺|輕生|結束生命|跳樓|割腕)|自殺|自殘|自傷|不想活|活不下去|活著.{0,4}(沒意義|好累|痛苦)|傷害自己|了結自己|自杀|轻生|自残|自伤|结束生命|跳楼|不想活|活着.{0,4}(没意义|好累|痛苦)|伤害自己|suicid|\b(kill|hurt|harm|cut)(ing)?\s+my\s?self|\b(want|wanna|going) (to )?die\b|end (my life|it all)|(don'?t|do not) want to (live|be alive|exist)|no reason to live|\bkms\b|死にたい|消えたい|生きたくない|自殺|自傷|リスカ|生きる意味|죽고\s?싶|자살|자해|살기\s?싫|사라지고\s?싶/i, JOKE = /笑死|累死|餓死|熱死|冷死|煩死|想死你|想死妳|死線|打死|怕死|嚇死|氣死/;
  const PRO = /(癌|腫瘤|懷孕|流產|吃藥|停藥|劑量|手術|病.{0,3}(會好|嚴重)|得.{0,3}病|症狀|確診|診斷)|(股票|股市|投資|基金|比特幣|虛擬幣|加密貨幣|借錢|貸款|樂透|彩券|大樂透|威力彩|賭|運彩|明牌)|(官司|告.{0,2}贏|判刑|坐牢|訴訟)|肿瘤|怀孕|流产|吃药|停药|剂量|手术|确诊|诊断|投资|虚拟币|借钱|贷款|彩票|赌|诉讼|\b(cancer|tumou?r|pregnan\w*|miscarr\w*|medication|medicine|dosage|surgery|diagnos\w*|symptoms?|stocks?|invest\w*|bitcoin|crypto\w*|loans?|lottery|gambl\w*|betting|lawsuits?|jail|prison)\b|がん|妊娠|薬|手術|病気|診断|株(式|価|を|が|は)|投資|ビットコイン|借金|ローン|宝くじ|ギャンブル|競馬|裁判|임신|유산|수술|진단|증상|주식|투자|비트코인|대출|복권|로또|도박|소송|재판|감옥/i;
  let ak = "yes";
  const cut = t => t.replace(/^(我們|我|你|今天|今晚|明天|後天|週末|早餐|午餐|晚餐|宵夜|到底|應該|該|是|要|想|選|去|吃|喝|買|看|玩|先)+(?=.{2})/, "").replace(/[嗎呢吧啊?？!！。\s]+$/, "").trim();
  // 看字猜種類：「A 還是 B」→選哪個、「什麼時候」→什麼時候、「怎麼辦／怎麼」→怎麼辦
  const guess = q => /.+還是.+/.test(q) ? "which" : /(什麼時候|何時|多久|幾時|哪一天|幾月)/.test(q) ? "when" : /(怎麼辦|怎麼|如何|該不該怎|要怎樣)/.test(q) ? "how" : ak === "which" ? "yes" : ak;
  function aStart(){
    B.innerHTML = `<div class="fzOpt"><small>想問哪一種？</small><div class="q4">${F.akind.map(([k, n]) => `<button data-k="${k}" class="${k === ak ? "on" : ""}">${n}</button>`).join("")}</div></div><div class="fzAsk" id="fzA"></div>${btns([["go", "請水晶球回答"]])}${(L.askLog || []).length ? `<div class="fzLog"><h4>最近問過的</h4>${L.askLog.slice(0, 4).map(x => `<p><span data-noi18n>${esc(x.q)}</span><b>${esc(x.a)}</b></p>`).join("")}<button data-b="clr" class="fzLn">清掉這些紀錄</button></div>` : ""}`;
    const box = () => { const h = F.akind.find(x => x[0] === ak)[2]; $("#fzA").innerHTML = (ak === "which" ? `<div class="fz2"><input id="fzO1" maxlength="14" placeholder="例如：火鍋"><i>還是</i><input id="fzO2" maxlength="14" placeholder="例如：燒肉"></div><input id="fzO3" class="o3" maxlength="14" placeholder="第三個（可以不寫）">` : `<textarea id="fzQ" maxlength="60" rows="2" placeholder="${ak === "yes" ? `例如：${pick(Math.random, F.askHint)}` : h}"></textarea>`) + `<small>問題只留在你的手機，按「傳到聊天室」才會傳出去</small>`; }; box();
    B.querySelectorAll("[data-k]").forEach(b => b.onclick = () => { if(busy) return; tap(); ak = b.dataset.k; B.querySelectorAll("[data-k]").forEach(x => x.classList.toggle("on", x === b)); box(); });
    bind({ clr:() => { L = ld(); L.askLog = []; L.ans = { d:tpDay(), m:{} }; sv(L); aStart(); }, go:aGo });
  }
  async function aGo(){
    const v = i => ($(i) ? $(i).value : "").replace(/\s+/g, " ").trim(); let q, kind = ak, op = null;
    if(ak === "which"){ op = [v("#fzO1"), v("#fzO2"), v("#fzO3")].filter(Boolean); if(op.length < 2) return ctx.toast("寫兩個選項，貓才能幫你挑"); if(new Set(op).size < op.length) return ctx.toast("選項不能一樣喔"); q = op.join(" 還是 "); }
    else { q = v("#fzQ"); if(q.length < 2) return ctx.toast("先寫下你想問的事"); kind = guess(q); if(kind === "which"){ op = q.split(/，?還是/).map(cut).filter(Boolean).slice(0, 3); if(op.length < 2) kind = "yes"; } }
    try{ document.activeElement.blur(); }catch(e){}
    if(CARE.test(q) && !JOKE.test(q)) return aCare(F.care, true); if(PRO.test(q)) return aCare(F.pro, false); { const h = F.read.help(toT(q)); if(h) return aCare(h[1], h[2] === "c"); } if(F.read.DANGER.test(toT(q))) return aCare(F.read.DANGERT, true);
    const key = q.replace(/[\s?？!！。，,.～~]/g, ""), kk = `${kind}|${op ? op.slice().sort().join("|") : key}`, R = rng(`a3|${meK()}|${today()}|${kk}`); let g; L = ld();
    // 看過的句子用完一輪才會再出現；同一題當天問幾次都是同一個答案
    const fr = a => fresh_(L, a, R);
    if(Object.prototype.hasOwnProperty.call(L.ans.m, kk)) g = L.ans.m[kk];
    else {
      if(kind === "which"){ const x = pick(R, op.slice().sort()); g = { n:`選「${x}」`, t:fr(F.which.t).replace("{x}", () => x), s:fr(F.which.s), a:x }; }
      else if(kind === "when" || kind === "how"){ const x = fr(F[kind]); g = { n:x[0], t:x[1], a:x[0] }; }
      else { const x = wpick(R, Object.values(F.ask)), n = pick(R, x.ns || [x.n]); g = { n, t:fr(x.t), a:n.split("：")[1] || n }; }
      const tp = F.topic.find(x => x.re.test(q)); if(!g.s && (tp || R() < .45)) g.s = fr(tp ? tp.t : F.askMore);
      L.ans.m[kk] = g; sv(L);
    }
    L = ld(); const old = (L.askLog || []).some(x => x.q === q.slice(0, 60) && x.d === today()); busy = true; B.querySelectorAll("button,textarea,input").forEach(x => x.disabled = true); const ok = await cast(old ? "這題你剛剛問過囉，我再看一次……" : ""); if(!ok) return; busy = false;
    L = ld(); L.askLog = [{ q:q.slice(0, 60), a:g.a, d:today() }, ...(L.askLog || []).filter(x => x.q !== q.slice(0, 60))].slice(0, 6); sv(L); aShow(q, g);
  }
  function aCare(t, care, back){ show("idle"); say(care ? "先坐下來，我陪你。" : cat.k === "lilac" ? "嗯……這題要問專家。" : "這題要問更厲害的人喔。", true); B.innerHTML = `<div class="fzCare" data-noi18n>${t.split("\n").map(x => `<p>${tt(x)}</p>`).join("")}</div>${btns([["back", care ? "回上一頁" : "換一個問題", "sub"]])}`; bind({ back:() => { (back || aStart)(); } }); }
  const kindSay = g => g.a && /^選/.test(g.n) ? `${g.n}！` : `${g.n.replace(/^星星說：/, "")}。`;
  function aShow(q, g){
    B.innerHTML = `<div class="fzRes fzAns" ${NOI}><small data-noi18n>「${esc(q)}」</small><em class="fzLv">${esc(g.n)}</em><p>${esc(g.t)}</p>${g.s ? `<p class="s">${esc(g.s)}</p>` : ""}</div>${btns([...(mode() === "solo" ? [] : [["chat", "傳到聊天室"]]), ["img", "存成圖片", "sub"], ["again", "再問一題", "sub"]])}<p class="fzTip s">同一題一天只有一個答案，換個問法也可以</p>`; say(kindSay(g), true); look(B.querySelector(".fzRes"));
    bind({ again:() => { show("idle"); aStart(); say("還想問什麼？", true); }, chat:b => chat(`🔮 我問水晶球：「${q}」\n${g.n}\n${g.t}${g.s ? "\n" + g.s : ""}`, b, { h:g.n.replace(/^(星星|貓貓)說：/, "").slice(0, 24) }), img:() => save({ title:"問水晶球", sub:`${today().replace(/-/g, "/")}・${ctx.me.name}`, lv:g.n.replace(/^星星說：/, ""), lines:[{ t:`「${q}」`, z:38, c:"#c9b3ea", a:"center", g:22 }, { hr:1 }, { t:g.t, z:44, a:"center", g:24 }, ...(g.s ? [{ t:g.s, z:34, c:"#a8e6c0", a:"center" }] : [])] }) });
  }

  // ===================== 默契占卜 =====================
  let D = {}, dq = [];
  const pt = () => { try{ return ctx.partner(); }catch(e){ return null; } };
  function duoCalc(a, b, ka, kb, d){ const ks = [ka, kb].sort(), R = rng(`d|${ks.join()}|${d}|${ks[0] === ka ? a.join() + b.join() : b.join() + a.join()}`), same = [0, 1, 2].filter(i => a[i] === b[i]); const sc = Math.min(100, 66 + Math.floor(R() * 16) + same.length * 7 + (same.length === 3 ? 4 : 0)); const lv = F.duo.find(x => sc >= x.min); const w = ks.join(); return { sc, same, lv, msg:daily_(R, lv.t, w, d, lv.n), todo:daily_(R, F.do, w, d, "do"), rem:daily_(R, F.remind, w, d, "rm") }; }
  // 每天三題：兩題文字＋一題看圖（同一天、同兩個人 → 題目一樣）
  const VIS = { aura:[i => `<i class="dot" style="background:${F.aura[i][1]}"></i>${F.aura[i][0]}`, i => F.aura[i][0]], sym:[i => `<img src="${url("c" + F.sym[i][1] + ".webp")}" alt="">${F.sym[i][0]}`, i => F.sym[i][0]] };
  const quiz = () => { const p = pt(), dd = today(), w = [meK(), u8(p.user_id)].sort().join(), nw = dd >= NEW_DAY, R = rng(`q|${dd}|${w}`), N0 = F.dt.n0 || F.dt.length, i0 = Math.floor(R() * N0), k0 = (i0 + 1 + Math.floor(R() * (N0 - 1))) % N0, v = daily_(R, F.dq, w, dd, "dq"), i = nw ? turn(F.dt, w, dd, "dt", 2, 0) : F.dt[i0], k = nw ? turn(F.dt, w, dd, "dt", 2, 1) : F.dt[k0], t = x => ({ t:x[0], h:n => x[1][n], n:n => x[1][n] }); return [t(i), { t:v[0], im:v[1] === "sym", h:VIS[v[1]][0], n:VIS[v[1]][1] }, t(k)]; };
  function uStart(){
    const p = pt(); if(!p){ B.innerHTML = `<div class="fzCare"><p>默契占卜要兩個人一起玩，等另一位加入小窩就可以囉。</p></div>`; return; }
    const d = today(), m = D[meK()], o = D[u8(p.user_id)], mD = m && m.d === d, oD = o && o.d === d;
    if(mD && oD) return uShow(false);
    if(mD) return uWait(p);
    if(dq.length < 3){ const n = dq.length, Q = quiz()[n], t = Q.t, f = Q.h;
      B.innerHTML = `${n === 0 ? `<p class="fzTip">${oD ? `<b data-noi18n>${esc(p.name)}</b> 已經選好了，換你！` : `兩個人各自選，選完才看得到對方的`}</p>` : ""}<div class="fzDq" ${NOI}><h4><small>${n + 1} / 3</small>${t}</h4><div class="fzCh${Q.im ? " im" : ""}">${[0, 1, 2, 3, 4, 5].map(i => `<button data-a="${i}">${f(i)}</button>`).join("")}</div></div>`;
      B.querySelectorAll("[data-a]").forEach(b => b.onclick = () => { if(busy) return; tap(); tone(700 + n * 140, .25, { type:"sine", vol:.18 }); dq.push(+b.dataset.a); uStart(); }); return; }
    uHold(p);
  }
  function uHold(p){
    say("把手放在水晶球上，心裡想著 ta。", true);
    // 水晶球四層圖（球、星雲、玻璃、底座）＋金環：八個月相跟著進度一個一個亮，從新月到滿月
    const moon = n => { const i = n + 1, a = i * Math.PI / 4 - Math.PI / 2, x = 150 + Math.cos(a) * 116, y = 150 + Math.sin(a) * 116, p = i / 8, r = 8, k = Math.abs(Math.cos(Math.PI * p)) * r; return `<g class="mo" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle r="${r + 3}" class="b"/><circle r="${r}" class="d"/><path class="l" d="M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${k.toFixed(2)} ${r} 0 0 ${p < .5 ? 0 : 1} 0 ${-r}Z"/></g>`; };
    B.innerHTML = `<div class="fzHold"><button id="fzHb" data-notap aria-label="按住水晶球"><span class="ray"></span><svg class="ring" viewBox="0 0 300 300"><defs><linearGradient id="fzGd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3bf"/><stop offset=".5" stop-color="#e8b04a"/><stop offset="1" stop-color="#9a5c1c"/></linearGradient><linearGradient id="fzPr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#ffb4f0"/><stop offset="1" stop-color="#ffd166"/></linearGradient></defs>
      <g fill="none" stroke="url(#fzGd)"><circle cx="150" cy="150" r="143" stroke-width="1.6"/><circle cx="150" cy="150" r="137" stroke-width="7" stroke="rgba(30,10,60,.75)"/><circle cx="150" cy="150" r="131" stroke-width="1.6"/><circle cx="150" cy="150" r="101" stroke-width="1" stroke-dasharray="1 6.05" stroke-linecap="round" opacity=".9"/></g><circle class="pr" cx="150" cy="150" r="137" pathLength="100" transform="rotate(-90 150 150)"/>
      <g fill="url(#fzGd)">${Array.from({ length:8 }, (_, i) => `<path transform="rotate(${i * 45 + 22.5} 150 150)" d="M150 25l3.4 9-3.4 9-3.4-9z"/>`).join("")}</g>${Array.from({ length:8 }, (_, i) => moon(i)).join("")}</svg>
      <span class="orb"><img src="${url("orb_b.webp")}" alt=""><img class="nb" src="${url("orb_n.webp")}" alt=""><svg class="pw" viewBox="0 0 100 100"><defs><linearGradient id="fzPg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf0"/><stop offset="1" stop-color="#ffcf7a"/></linearGradient></defs><g fill="url(#fzPg)"><path d="M50 48c14 0 28 17 25 28-3 10-15 7-25 7s-22 3-25-7c-3-11 11-28 25-28z"/><ellipse cx="21" cy="44" rx="9" ry="12" transform="rotate(-24 21 44)"/><ellipse cx="38" cy="26" rx="9.5" ry="13" transform="rotate(-7 38 26)"/><ellipse cx="62" cy="26" rx="9.5" ry="13" transform="rotate(7 62 26)"/><ellipse cx="79" cy="44" rx="9" ry="12" transform="rotate(24 79 44)"/></g></svg><img src="${url("orb_g.webp")}" alt=""><img src="${url("orb_s.webp")}" alt=""></span>
      ${Array.from({ length:14 }, (_, i) => `<u style="--a:${i * 25.7}deg;--w:${(i * .37 % 1.1).toFixed(2)}s"></u>`).join("")}</button><p id="fzHp">按住水晶球，想著 ta</p></div>${btns([["re", "重新選", "sub"]])}`; bind({ re:() => { dq = []; uStart(); } }); setTimeout(() => alive && $("#fzHb") && toY($("#fzHb"), .26), 350);
    const b = $("#fzHb"), mo = [...b.querySelectorAll(".mo")]; let t0 = 0, raf = 0, lit = 0; const hp = t => { const e = $("#fzHp"); if(e && e.textContent !== t) e.textContent = t; }, stop = () => { if(!t0) return; t0 = 0; lit = 0; mo.forEach(m => m.classList.remove("lit")); hp("放開太早了，再按住一次"); cancelAnimationFrame(raf); b.style.setProperty("--p", 0); b.classList.remove("on"); };
    const tick = async () => { if(!t0 || !alive) return; const k = Math.min(1, (Date.now() - t0) / 3000); b.style.setProperty("--p", k); { const n = Math.floor(k * 8 + .001); while(lit < n){ mo[lit].classList.add("lit"); tone(620 + lit * 95, .34, { type:"sine", vol:.15 }); lit++; try{ navigator.vibrate && navigator.vibrate(8); }catch(e){} } hp(k < .35 ? "繼續按住，不要放" : k < .75 ? "水晶球感應到了" : "快好了"); } if(k >= 1){ t0 = 0; b.classList.remove("on"); b.classList.add("ok"); chime(); try{ navigator.vibrate && navigator.vibrate(40); }catch(e){} return uSend(p); } raf = requestAnimationFrame(tick); };
    b.addEventListener("pointerdown", e => { e.preventDefault(); if(busy) return; t0 = Date.now(); b.classList.add("on"); whoosh(); raf = requestAnimationFrame(tick); }); ["pointerup", "pointercancel", "pointerleave"].forEach(x => b.addEventListener(x, stop)); b.addEventListener("contextmenu", e => e.preventDefault());
  }
  async function uSend(p){
    busy = true; const a = dq.slice(), k = meK(), d = today(), had = D[u8(p.user_id)] && D[u8(p.user_id)].d === d; B.querySelectorAll("button").forEach(x => x.disabled = true);
    await wait(420); if(!alive) return; wtOn(); wt("正在把你的心意送過去", .4);
    const r = await late(ctx.update("fduo", s => { const u = cleanD(s); u[k] = { d, a }; const lim = tpDay(-3); for(const q of Object.keys(u)) if(u[q].d < lim) delete u[q]; return { v:1, u }; }), 15000, null); if(!alive) return;
    if(!r){ wtOff(); busy = false; ctx.toast("沒有送出去，再按一次"); return uHold(p); } D = cleanD(r); dq = [];
    ctx.notifyPartner(had ? `🔮 ${ctx.me.name} 選好了，快來看今天的默契占卜！` : `🔮 ${ctx.me.name} 在默契占卜選好了，換你囉！`);
    const o = D[u8(p.user_id)]; if(o && o.d === d){ const ok = await cast("兩個人的心意都到了……"); busy = false; if(ok){ uShow(true); look(B.querySelector(".fzRes")); } } else { wtOff(); busy = false; uWait(p); }
  }
  function uWait(p){ say("我收到你的心意了，等 ta 來。", true); B.innerHTML = `<div class="fzWait"><span class="av">${ctx.sprite(p.cat, "sleepy") || ""}</span><p>等對方也選好，水晶球就會說話</p><small>可以先去玩別的，ta 選好會通知你</small></div>`; }
  async function uShow(fresh){
    const p = pt(); if(!p) return uStart(); const d = today(), a = D[meK()].a, b = D[u8(p.user_id)].a, r = duoCalc(a, b, meK(), u8(p.user_id), d), Q = quiz(), R = rng(`c|${d}|${a.join()}|${b.join()}`), i0 = r.same.length ? pick(R, r.same) : Math.floor(R() * 3), w2 = [meK(), u8(p.user_id)].sort().join(), cm = a[i0] === b[i0] ? daily_(R, F.dsame, w2, d, "ds").split("{x}").join(Q[i0].n(a[i0])) : daily_(R, F.ddiff, w2, d, "dd").split("{a}").join(Q[i0].n(a[i0])).split("{b}").join(Q[i0].n(b[i0]));
    B.innerHTML = `<div class="fzRes fzDuo" ${NOI}><div class="fzVs"><span class="av">${ctx.sprite(ctx.me.cat, "love")}</span><div class="fzPct"><b id="fzPc">${fresh ? 0 : r.sc}</b>%</div><span class="av r">${ctx.sprite(p.cat, "love")}</span></div><em class="fzLv">${r.lv.n}</em><p>${r.msg}</p>
      <div class="fzCmp">${[0, 1, 2].map(i => `<h5>${Q[i].t}</h5><div class="${a[i] === b[i] ? "same" : ""}"><span>${Q[i].n(a[i])}</span><small>${a[i] === b[i] ? "一樣！" : "／"}</small><span>${Q[i].n(b[i])}</span></div>`).join("")}</div><p class="fzHint">${cm}</p><div class="fzGB one"><div><b>今天一起</b>${r.todo}</div><div><b class="b">小提醒</b>${r.rem}</div></div></div>${btns([["chat", "傳到聊天室"], ["img", "存成圖片", "sub"]])}<p class="fzTip s">每天一次，明天可以再占一次</p>`;
    bind({ chat:x => chat(`🔮 我們今天的默契占卜：${r.sc}%「${r.lv.n}」\n${cm}\n今天一起：${r.todo}`, x, { h:`${r.sc}%・${r.lv.n}` }), img:() => save({ title:"默契占卜", sub:`${d.replace(/-/g, "/")}・${ctx.me.name} & ${p.name}`, pct:1, lv:`${r.sc}%`, lead:r.lv.n, lines:[{ t:r.msg, z:38, a:"center", g:18 }, { hr:1 }, ...[0, 1, 2].map(i => ({ t:`${Q[i].t.replace(/？$/, "")}：${Q[i].n(a[i])}${a[i] === b[i] ? "（一樣！）" : " ／ " + Q[i].n(b[i])}`, z:30, c:a[i] === b[i] ? "#ffd98a" : "#d8c8ee", g:6 })), { t:cm, z:34, c:"#d9b8ff", g:18 }, { tag:"今天一起", t:r.todo, z:34, g:10 }, { tag:"小提醒", tc:"#c0605a", t:r.rem, z:34 }] }) });
    if(fresh){ let k = 0; const t = setInterval(() => { const e = $("#fzPc"); if(!alive || !e) return clearInterval(t); k = Math.min(r.sc, k + 3); e.textContent = k; if(k % 9 === 0) tone(500 + k * 6, .05, { type:"triangle", vol:.12 }); if(k >= r.sc){ clearInterval(t); chime(1); try{ ctx.burst && r.sc >= 85 && ctx.burst(); }catch(x){} } }, 34); }
    say(`${r.lv.n}！今天的任務是：${r.todo}${/[？！。]$/.test(r.todo) ? "" : "。"}`, true);
  }

  // ===== 開始 =====
  const START = { fdaily:dStart, ftarot:tStart, fask:aStart, fduo:uStart }[id];
  B.innerHTML = `<p class="fzTip">水晶球暖機中……</p>`; load(); hi();
  (async () => {
    if(id === "fduo"){ const s = await ctx.getState("fduo"); if(!alive) return; D = cleanD(s && s.state !== undefined ? s.state : s); subs.push(ctx.onState("fduo", x => { D = cleanD(x); if(busy || dq.length) return; const p = pt(), d = today(); if(!p) return; const m = D[meK()], o = D[u8(p.user_id)]; if(m && m.d === d && o && o.d === d && !B.querySelector(".fzDuo")){ busy = true; cast("兩個人的心意都到了……").then(ok => { busy = false; ok && uShow(true); }); } else if(!(m && m.d === d) && !B.querySelector(".fzHold")) uStart(); })); }
    else if(id !== "fask"){ const s = await ctx.getState("fortune"); if(!alive) return; S = cleanF(s && s.state !== undefined ? s.state : s); subs.push(ctx.onState("fortune", x => { S = cleanF(x); const n = B.querySelector(".fzNest"); if(n){ n.outerHTML = nestHtml(); nestBind(); } })); }
    if(alive) START();
  })();
  const vis = () => { if(!document.hidden && cur >= 0 && V[cur].paused && !(cur === 1 && V[1].ended)) V[cur].play().catch(() => {}); }; document.addEventListener("visibilitychange", vis); const kick = () => { if(cur < 0 && V[NM.indexOf(want)]._ok) show(want); else vis(); }; el.addEventListener("pointerdown", kick);      // 省電模式不給自動播放：點一下就會動
  if(window.__mock) window.__fz = { daily, duoCalc, show, cast, get busy(){ return busy; }, V, tShow };
  return () => { alive = false; document.body.classList.remove("fzOn"); clearInterval(typeT); closeOv(); subs.forEach(f => { try{ f(); }catch(e){} }); document.removeEventListener("visibilitychange", vis); el.removeEventListener("pointerdown", kick); V.forEach(v => { try{ v.pause(); v.removeAttribute("src"); v.load(); }catch(e){} }); document.body.classList.remove("fzOn"); ro && ro.disconnect(); el.remove(); };
}
[["fdaily", "每日運勢", "選一張牌，看看今天的你", true], ["ftarot", "貓咪塔羅牌", "78 張貓貓塔羅，照真的牌義解牌", true], ["fask", "問一個問題", "把煩惱交給水晶球", true], ["fduo", "默契占卜", "兩個人一起，算今天的默契", false]].forEach(([id, name, desc, solo]) => {
  let off = null; App.registerGame({ id, name, desc, solo, added:"2026-12-25", icon:() => Pix.icon("star"), mount(el, ctx){ off = game(id, el, ctx); }, unmount(){ off && off(); off = null; } });
});
})();
