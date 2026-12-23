/*! 喵喵小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ */
// 遊戲：誰偷了小魚乾（喵喵版狼人殺，12/23）
// 規則、身分、晚上的行動、投票都在伺服器（update_132，secret_games），這裡只負責畫面：wolf_start／view／act／say／leave／report。
// 有變化會廣播 {t:"sg", g:"wolf", id, v}；白天有人講話會廣播 {t:"sg", g:"wolf", id, say}。晚上的行動不廣播，偷吃貓晚上要自己每 2 秒問一次。
// 遊戲裡的貓是專屬的（games/wolf_art.js 的 FC），照這局的 id 和玩家順序配長相，不用小窩的貓。
(function(){
const A = () => window.WolfArt;
const hash = s => { let h = 7; for(const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const rng = seed => () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
const ROLE = {
  thief: { n:"偷吃貓", team:"偷吃貓陣營", bad:true, art:{ fur:"gray", pat:"tabby", face:"thief", role:"thief" }, d:"知道同伴是誰。每晚一起選一隻好貓，偷走牠的小魚乾。白天要裝成好貓，別被發現！" },
  nose:  { n:"靈鼻喵", team:"好貓", art:{ fur:"cream", face:"normal", role:"sniff" }, d:"每晚偷偷湊過去聞一隻貓，知道牠是不是偷吃貓。結果一定正確。" },
  can:   { n:"罐罐喵", team:"好貓", art:{ fur:"orange", face:"happy", role:"can" }, d:"有鮪魚罐頭（救今晚被偷的貓）和鯡魚罐頭（臭暈一隻貓），整場各用一次，一晚最多開一罐。" },
  fluff: { n:"炸毛喵", team:"好貓", art:{ fur:"black", face:"angry", role:"puff" }, d:"餓到出局或被關進紙箱時氣到炸毛，可以撲一隻貓，讓牠也出局。被臭到就不能撲。" },
  guard: { n:"守夜喵", team:"好貓", art:{ fur:"white", pat:"calico", face:"normal", role:"watch" }, d:"每晚幫一隻貓看著小魚乾，今晚就偷不走。可以看自己，不能連續兩晚看同一隻。" },
  silly: { n:"呆呆貓", team:"好貓", art:{ fur:"brown", pat:"sock", face:"dizzy", role:"dizzy" }, d:"白天被投進紙箱時翻牌，以為紙箱是新家，留在場上，但之後不能投票。" },
  plain: { n:"乖乖喵", team:"好貓", art:{ fur:"orange", pat:"tabby", face:"happy", role:"good" }, d:"沒有特別的能力，靠推理和投票找出偷吃貓！" },
};
const ROLES_N = { 3:"thief nose plain", 4:"thief nose can plain", 5:"thief nose can fluff plain", 6:"thief thief nose can fluff guard", 7:"thief thief nose can fluff guard plain",
  8:"thief thief thief nose can fluff guard plain", 9:"thief thief thief nose can fluff guard plain plain", 10:"thief thief thief nose can fluff guard silly plain plain" };
const OUTN = { hungry:"餓到動不了", stinky:"臭到動不了", box:"關進紙箱", pounce:"被撲倒了", left:"回家了" };
const ERR = { not_member:"不在這個小窩或房間裡", bad_players:"人數不對（小窩 3～6 人、房間 3～10 人）", playing:"已經有一局在玩了", not_player:"你不是這局的玩家",
  ended:"這局結束了", out:"你已經出局了", not_now:"現在不能這樣做", bad_to:"不能選這隻貓", bad_body:"一句話 1～60 個字", too_fast:"講太快了，等一下下",
  no_say:"找不到這句話", too_many:"今天檢舉太多次了" };
const FURS = ["orange","cream","gray","black","white","brown"], NECKS = ["none","bell","scarf","bow","leaf"], HEADS = ["none","flower","beret","ribbon","sprout"];
const PATS = { orange:["none","tabby","sock"], cream:["none","tabby","sock"], gray:["none","tabby","tux"], black:["none","tux","sock"], white:["none","calico"], brown:["none","tabby","sock"] };
// 這局每隻貓的長相（同一局大家看到的一樣、不會重複）
function looks(id, n){ const r = rng(hash(id) || 1), off = (r() * 6) | 0, used = new Set(), L = [];
  for(let i = 0; i < n; i++){ let o, k, t = 0;
    do { const fur = FURS[(off + i + (t > 8 ? (r() * 6) | 0 : 0)) % 6]; o = { fur, pat:PATS[fur][(r() * PATS[fur].length) | 0], neck:NECKS[(r() * 5) | 0], head:HEADS[(r() * 5) | 0] }; k = JSON.stringify(o); t++; } while(used.has(k) && t < 40);
    used.add(k); L.push(o); }
  return L; }

App.registerGame({
  id: "wolf", owner: true,   // 12/23 先給站長小窩試玩，開放給大家時拿掉 owner
  added: "2026-12-23",
  name: "誰偷了小魚乾",
  desc: "喵喵狼人殺！找出晚上偷吃小魚乾的貓（3 人以上）",
  icon: () => A() ? A().PROP.fish : "",
  mount(el, ctx){
    const { esc, SFX } = ctx, W = A();
    el.classList.add("zvRoot"); document.body.classList.add("wfOn");   // 遊戲裡有自己的聊天，藏右下角聊天按鈕（會蓋住送出）
    const FA = !!ctx.famAll, PARTY = !!ctx.party;
    let V = null, alive = true, busy = false, sel = -1, lastErr = "", dismissed = null, look = [], lookId = null;
    let says = new Map(), sayMax = 0, newsSeen = -1, newsId = null, annQ = [], annT = 0, tick = 0, poll = 0, tpoll = 0, base = 0, rootKey = "", rep = {}, flip = 0;
    const room = () => (ctx.roomId && ctx.roomId()) || null;
    const here = () => FA || PARTY ? ctx.players() : [ctx.me.uid].concat(ctx.partner() ? [ctx.partner().user_id] : []);
    const maxN = PARTY ? 10 : 6;
    const left = () => V && V.due ? Math.max(0, Math.ceil((V._due - Date.now()) / 1000)) : 0;
    const mmss = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
    const P = i => V && V.players[i] || {};
    const nm = i => i === (V && V.me) ? "你" : esc(P(i).name || "喵友");
    const Q = i => `「${nm(i)}」`;
    const isOut = i => !!P(i).out;
    const cat = (i, o) => { if(!look[i]) return ""; return W.FC.svg(Object.assign({}, look[i], o || {}), "cat"); };
    const orn = c => `<span class="${c} tl">${W.ORN}</span><span class="${c} tr">${W.ORN}</span><span class="${c} bl">${W.ORN}</span><span class="${c} br">${W.ORN}</span>`;
    const night = () => V && ["role","night","can"].includes(V.phase);
    async function call(fn, args){
      try{ return await ctx.rpc(fn, args); }
      catch(e){ const m = String(e && e.message || e); lastErr = /does not exist|function|schema cache|PGRST202|404/i.test(m) ? "nosql" : "net"; return null; }
    }
    function take(r){
      if(!r || r.error && !r.id){ if(r && r.error){ ctx.toast(ERR[r.error] || "沒有成功，再試一次"); if(["not_now","ended","out","not_player"].includes(r.error)) refresh(); } return false; }
      if(r.id === undefined) return false;
      const t = r.now ? new Date(r.now).getTime() : Date.now();
      r._due = r.due ? Date.now() + (new Date(r.due).getTime() - t) : 0;
      const prev = V; V = r.id ? r : null; lastErr = "";
      if(!V){ render(); return true; }
      if(!prev || prev.id !== V.id){ sel = -1; says = new Map(); sayMax = 0; rep = {}; }
      else if(prev.phase !== V.phase || prev.day !== V.day) sel = -1;
      if(lookId !== V.id){ look = looks(V.id, V.players.length); lookId = V.id; }
      (V.says || []).forEach(addSay);
      if(newsId !== V.id){ newsId = V.id; newsSeen = V.phase === "show" ? Math.max(0, V.news.length - 1) : V.news.length; }
      if(V.news.length > newsSeen){ for(let k = newsSeen; k < V.news.length; k++) annQ.push(V.news[k]); newsSeen = V.news.length; playAnn(); }
      render(); thiefPoll(); return true;
    }
    function addSay(s){ if(!s || says.has(s.id)) return; says.set(s.id, s); if(s.id > sayMax) sayMax = s.id; }
    async function refresh(){ const r = await call("wolf_view", { p_room: room(), p_after: sayMax }); if(!alive) return; if(r) take(r); else render(); }
    async function start(){
      if(busy) return; busy = true; SFX.select();
      const r = await call("wolf_start", { p_room: room(), p_players: FA ? ctx.players() : null }); busy = false;
      if(r && r.error === "playing"){ ctx.toast("已經有一局在玩了，一起看看吧"); dismissed = null; refresh(); return; }
      if(r && !r.error){ dismissed = null; newsId = null; take(r); } else if(r) take(r); else ctx.toast(lastErr === "nosql" ? "還沒開放，等站長更新喔" : "連不上，再試一次");
    }
    async function act(d, to){ if(busy || !V) return; busy = true;
      const r = await call("wolf_act", { p_id: V.id, p_do: d, p_to: to == null ? null : to }); busy = false;
      if(r && !r.error){ SFX.select && SFX.select(); take(r); } else if(r) take(r); else ctx.toast("連不上，再試一次"); }
    async function say(ch){ const inp = el.querySelector("#wfIn"); if(!inp || !V) return; const b = inp.value.replace(/\s+/g, " ").trim(); if(!b) return;
      if(b.length > 60){ ctx.toast("一句話最多 60 個字"); return; }
      const r = await call("wolf_say", { p_id: V.id, p_ch: ch, p_body: b });
      if(r && r.ok){ inp.value = ""; addSay({ id:r.id, ch, by:V.me, body:b }); drawChat(); }
      else if(r) ctx.toast(ERR[r.error] || "沒有送出去"); else ctx.toast("連不上，再試一次"); }
    async function leave(){ if(!V || busy) return; const b = el.querySelector("#wfLeave");
      if(b && !b.dataset.arm){ b.dataset.arm = "1"; b.textContent = "再按一次就離開這局"; setTimeout(() => { if(b.isConnected){ delete b.dataset.arm; b.textContent = "不玩了"; } }, 4000); return; }
      busy = true; await call("wolf_leave", { p_id: V.id }); busy = false; refresh(); }
    async function report(id, btn){ if(!btn.dataset.arm){ btn.dataset.arm = "1"; btn.textContent = "再按一次檢舉"; setTimeout(() => { if(btn.isConnected){ delete btn.dataset.arm; btn.textContent = "檢舉"; } }, 4000); return; }
      const r = await call("wolf_report", { p_say: id, p_reason: "不當發言" }); if(r && r.ok){ rep[id] = 1; ctx.toast("收到了，站長會看"); drawChat(); } else ctx.toast(r && ERR[r.error] || "沒有送出去"); }
    // 偷吃貓晚上要自己問（密談、同伴選誰都不會廣播）
    function thiefPoll(){ clearInterval(tpoll); tpoll = 0;
      if(V && V.phase === "night" && V.role === "thief") tpoll = setInterval(() => { if(document.visibilityState === "visible" && !busy) refresh(); }, 2000); }

    // ---------- 公告（天亮、開票、撲人、回家） ----------
    function dawnAnn(n){
      const outs = n.out, peace = !outs.length;
      const sky = `<div class="dwSky"><span class="moon">${W.BIGMOON}</span><span class="sun">${W.BIGSUN}</span><span class="zvCloud c1"></span><span class="zvCloud c2"></span><span class="zvCloud c3"></span><div class="vl n">${W.VILLAGE(1)}</div><div class="vl d">${W.VILLAGE(0)}</div></div>`;
      const fx = w => w === "stinky" ? `<span class="pr cl1">${W.PROP.cloud}</span><span class="pr cl2">${W.PROP.cloud}</span><span class="pr sw">${W.PROP.swirl}</span><span class="pr can">${W.PROP.herring}</span>`
        : `<span class="pr bone">${W.PROP.bone}</span><span class="pr gr">${W.PROP.growl}</span><span class="pr gr2">${W.PROP.growl}</span>`;
      const stage = peace ? `<div class="dwStage peace"><span class="fish f1">${W.PROP.fish}</span><span class="fish f2">${W.PROP.fish}</span><span class="fish f3">${W.PROP.fish}</span><i class="sp s1"></i><i class="sp s2"></i><i class="sp s3"></i></div>`
        : `<div class="dwStage">${outs.map((o, k) => `<div class="dwOut ${o.why}" style="animation-delay:${1.25 + k * .25}s">${fx(o.why)}<span class="c">${outCat(o.i, o.why)}</span><i class="sh"></i></div>`).join("")}</div>`;
      const text = peace ? `<div class="dwNews"><p>昨晚很安靜……</p><div class="plate peace"><b>平安夜</b><span>大家的小魚乾都還在～</span></div></div>`
        : outs.map((o, k) => `<div class="dwNews" style="--d:${1.5 + k * 2.2}s"><p>${o.why === "stinky" ? "昨晚飄來一股可怕的味道……" : "昨晚有貓肚子餓了……"}</p><div class="plate ${o.why}" style="--d:${2.6 + k * 2.2}s"><b>${nm(o.i)}</b><span>${o.why === "stinky" ? "臭到動不了！" : "餓到動不了！"}</span></div></div>`).join("");
      return `<div class="wfAnn dawn2">${sky}<div class="dwBox">${orn("zvOrn")}<div class="dwHead"><small>第 ${n.d} 天</small><h3>天亮了</h3></div>${stage}${text}<small class="tap">點一下繼續</small></div></div>`;
    }
    function annHtml(n){
      if(n.t === "night") return dawnAnn(n);
      const outs = n.t === "night" ? n.out : n.t === "vote" && n.i != null && !n.silly ? [{ i:n.i, why:"box" }] : n.t === "pounce" && n.i != null ? [{ i:n.i, why:"pounce" }] : n.t === "left" ? [{ i:n.i, why:"left" }] : [];
      let title = "", lines = [], art = "", cls = "";
      if(n.t === "night"){ title = `第 ${n.d} 天・天亮了`; cls = "dawn";
        if(!n.out.length){ lines.push("昨晚是平安夜，大家都不餓～"); art = `<div class="wfAnC">${W.BIGSUN}</div>`; }
        n.out.forEach(o => lines.push(o.why === "stinky" ? ["昨晚飄來一股可怕的味道……", `${Q(o.i)}臭到動不了！`] : ["昨晚有人肚子餓了……", `${Q(o.i)}餓到動不了！`])); }
      if(n.t === "vote"){ title = `第 ${n.d} 天・開票`; cls = "vote";
        const tl = Object.keys(n.n || {}).sort((a, b) => n.n[b] - n.n[a]).map(k => `<span>${cat(+k, { face:"shock" })}<b>${n.n[k]} 票</b><i>${nm(+k)}</i></span>`).join("");
        art = tl ? `<div class="wfTally">${tl}</div>` : "";
        if(n.i == null) lines.push("大家吵成一團，今天沒有人進紙箱");
        else if(n.silly) lines.push([`大家把${Q(n.i)}關進紙箱……`, "等等！牠是呆呆貓！牠以為紙箱是新家，玩得好開心～（留在場上，之後不能投票）"]);
        else lines.push([`大家把${Q(n.i)}關進紙箱……`, "紙箱的蓋子闔上了"]); }
      if(n.t === "pounce"){ title = "氣到炸毛！"; cls = "puff";
        lines.push(n.i == null ? `${Q(n.by)}是炸毛喵！氣到炸毛，但最後沒有撲人` : [`${Q(n.by)}是炸毛喵！氣到炸毛撲了過去……`, `${Q(n.i)}的小魚乾被拍掉，也餓到動不了！`]); }
      if(n.t === "left"){ title = "有貓回家了"; lines.push(`${Q(n.i)}回家了`); }
      const cats = outs.map(o => `<span class="fr ${o.why}">${outCat(o.i, o.why)}</span>`).join("") || (n.t === "vote" && n.silly ? `<span class="fr">${cat(n.i, { role:"dizzy", face:"happy" })}</span>` : "");
      const body = lines.map((l, k) => Array.isArray(l) ? `<p>${l[0]}<b class="late" style="animation-delay:${1.6 + k * 2.2}s">${l[1]}</b></p>` : `<p>${l}</p>`).join("");
      return `<div class="wfAnn ${cls}"><div class="box">${orn("zvOrn")}<h3>${title}</h3>${art}${cats ? `<div class="cats">${cats}</div>` : ""}${body}<small>點一下繼續</small></div></div>`;
    }
    function outCat(i, why){ return why === "hungry" ? cat(i, { pose:"flat", face:"weak", out:"hungry" }) : why === "stinky" ? cat(i, { pose:"stiff", face:"ko", out:"stink" })
      : why === "box" ? cat(i, { face:"cry", out:"box" }) : why === "pounce" ? cat(i, { pose:"flat", face:"ko" }) : cat(i, { face:"sleep" }); }
    if(window.__mock) window.__wfAnn = n => { annQ.push(n); playAnn(); };
    function playAnn(){ if(document.querySelector(".wfAnn") || !annQ.length || !alive) return;
      const n = annQ.shift(), o = document.createElement("div"); o.innerHTML = annHtml(n); const box = o.firstElementChild; document.body.appendChild(box);
      if(n.t === "night" && n.out.length) n.out.forEach((o, k) => setTimeout(() => SFX.miss && SFX.miss(), 2600 + k * 2200)); else if(n.t === "night") setTimeout(() => SFX.coin && SFX.coin(), 1500); else if(n.t === "vote" && n.i != null || n.t === "pounce" && n.i != null) setTimeout(() => SFX.miss && SFX.miss(), 1700); else SFX.coin && SFX.coin();
      const long = n.t === "night" ? (n.out.length ? 3400 + n.out.length * 2300 : 4200) : n.t === "vote" ? 4600 : 3800;
      const end = () => { clearTimeout(annT); box.classList.add("bye"); setTimeout(() => { box.remove(); playAnn(); }, 250); };
      annT = setTimeout(end, long); box.onclick = end; }

    // ---------- 畫面 ----------
    function scene(n){ return `<div class="zvScene">${n ? `<span class="orb">${W.BIGMOON}</span>${W.VILLAGE(1)}` : `<span class="orb">${W.BIGSUN}</span><span class="zvCloud" style="left:150px;top:26px;width:60px"></span><span class="zvCloud" style="left:250px;top:44px;width:44px"></span>${W.VILLAGE(0)}`}</div>`; }
    function plaque(t, sub){ const tm = V && V.phase !== "end" && V.due ? left() : null;
      return `<div class="zvPlaque">${orn("zvOrn")}${tm != null ? `<span class="zvTime ${tm <= 10 ? "hot" : ""}" id="wfT">${mmss(tm)}</span>` : ""}<h2>${t}</h2><small>${sub}</small></div>`; }
    function face(i){ const me = V.me, n = night();
      if(P(i).silly) return { role:"dizzy", face:"happy" };
      if(V.phase === "end"){ const r = P(i).role; return { face: r === "thief" ? (V.win === "thief" ? "thief" : "cry") : (V.win === "good" ? "happy" : "sus") }; }
      if(n && i !== me && !(V.mates || []).includes(i)) return { face:"sleep" };
      if(n && (V.role === "thief") && (i === me || (V.mates || []).includes(i))) return { face:"thief" };
      if(sel === i) return { face:"shock" };
      return { face: V.phase === "vote" ? "sus" : "normal" }; }
    function village(pick, tags){ pick = pick || []; tags = tags || {};
      return `<div class="zvVil ${V.players.length > 8 ? "c5" : ""}">${V.players.map((p, i) => { const out = p.out, can = pick.includes(i);
        const badge = out ? `<span class="ob ob-${out}">${out === "box" ? W.PROP.box : out === "stinky" ? W.PROP.herring : out === "left" ? W.GHOST : W.PROP.fish}</span>` : "";
        return `<button class="zvP ${i === V.me ? "me" : ""} ${out ? "dead" : ""} ${sel === i ? "tgt" : ""} ${can ? "can" : ""}" data-i="${i}" ${can ? "" : "disabled"}><span class="no">${i + 1}</span>${badge}<div class="fr">${out ? outCat(i, out) : cat(i, face(i))}</div>${tags[i] ? `<span class="tag">${tags[i]}</span>` : ""}<i>${nm(i)}</i></button>`; }).join("")}</div>`; }
    function roleCard(r){ const R = ROLE[r]; if(!R) return "";
      const mates = (V.mates || []).filter(i => i !== V.me);
      return `<div class="zvTarot"><span class="rib">第 ${Math.max(1, V.day)} 天・${V.players.length} 人局</span><span class="halo"></span><span class="rk">${W.FC.svg(R.art)}</span>
        <b style="color:${R.bad ? "#c42a3a" : "#2f7a52"}">${R.n}</b><span class="team" style="color:${R.bad ? "#c42a3a" : "#2f7a52"};border-color:${R.bad ? "#c42a3a" : "#2f7a52"}">${R.team}</span><p>${R.d}</p>
        ${r === "thief" ? `<div class="mate">${mates.length ? `你的同伴 ${mates.map(i => `<span class="mc">${cat(i, { face:"thief" })}${nm(i)}</span>`).join("")}` : "這局只有你一隻偷吃貓"}</div>` : ""}</div>`; }
    function rolesHtml(n){ const L = (ROLES_N[n] || "").split(" ").filter(Boolean); if(!L.length) return "";
      return `<div class="zvRoles">${L.map(r => `<span class="${ROLE[r].bad ? "bad" : ""}">${W.FC.svg(Object.assign({}, ROLE[r].art), "rc")}${ROLE[r].n}</span>`).join("")}</div>`; }
    function chatMode(){ if(!V) return null;
      if(V.phase === "night" && V.role === "thief") return "thief";
      if(["show","fluff","day","vote"].includes(V.phase)) return "day";
      if(V.phase === "end") return "day";
      return null; }
    function chatHtml(mode){ const canTalk = V.me != null && !isOut(V.me) && ((mode === "day" && V.phase === "day") || (mode === "thief" && V.phase === "night"));
      return `<div class="zvPanel ${mode === "thief" ? "wolf" : ""}">${mode === "thief" ? `<h4><span class="ic">${W.PROP.fish}</span>偷吃貓密談<small>只有偷吃貓看得到</small></h4>` : `<h4>大家的討論<small>${V.phase === "day" ? "出局的貓只能看" : "討論時間才能講話"}</small></h4>`}
        <div class="zvChat" id="wfMsgs"></div>
        ${canTalk ? `<div class="zvIn"><input id="wfIn" maxlength="60" enterkeyhint="send" placeholder="${mode === "thief" ? "跟同伴說…" : "說點什麼…"}"><button id="wfSend">送出</button></div>` : ""}</div>`; }
    function drawChat(){ const box = el.querySelector("#wfMsgs"); if(!box || !V) return; const mode = chatMode();
      const L = [...says.values()].filter(s => s.ch === mode).sort((a, b) => a.id - b.id).slice(-80);
      const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
      box.innerHTML = (L.length ? "" : `<div class="zvM sys"><div>${mode === "thief" ? "跟同伴商量今晚偷誰" : V.phase === "day" ? "開始討論吧！誰最可疑？" : "還沒有人講話"}</div></div>`)
        + L.map(s => `<div class="zvM ${s.by === V.me ? "mine" : ""}"><span class="av">${cat(s.by, { face: mode === "thief" ? "thief" : "normal" })}</span><div><b>${nm(s.by)}</b>${esc(s.body)}${PARTY && s.by !== V.me && mode === "day" ? (rep[s.id] ? `<em class="rp">已檢舉</em>` : `<button class="rp" data-rp="${s.id}">檢舉</button>`) : ""}</div></div>`).join("");
      if(atBottom || L.length && L[L.length - 1].by === V.me) box.scrollTop = box.scrollHeight;
      box.querySelectorAll("[data-rp]").forEach(b => b.onclick = () => report(+b.dataset.rp, b)); }
    function lastNight(){ const L = (V.news || []).filter(n => n.d === V.day && n.t !== "vote"); return L; }
    function dawnHtml(){ const L = lastNight(); if(!L.length) return "";
      const outs = []; L.forEach(n => { if(n.t === "night") n.out.forEach(o => outs.push(o)); if(n.t === "pounce" && n.i != null) outs.push({ i:n.i, why:"pounce" }); if(n.t === "left") outs.push({ i:n.i, why:"left" }); });
      return `<div class="zvDawn">${outs.length ? `<div class="cats">${outs.map(o => `<span class="fr">${outCat(o.i, o.why)}</span>`).join("")}</div><b>${outs.map(o => `${nm(o.i)} ${OUTN[o.why]}`).join("、")}</b>` : `<b>昨晚是平安夜，大家都不餓～</b>`}<small>找出偷吃小魚乾的貓吧！</small></div>`; }

    function lobby(){
      const ps = here(), n = ps.length, ok = n >= 3 && n <= maxN;
      const why = !FA && !PARTY ? "這個遊戲要 3 個人以上，到「跟朋友一起玩」開房間找朋友吧" : n < 3 ? (FA ? "要 3 個人以上，等家人也打開這個遊戲…" : "要 3 個人以上，等朋友進房間…") : n > maxN ? `最多 ${maxN} 個人一起玩` : "";
      const L = looks("lobby", Math.max(n, 1));
      return `<div class="zv n">${scene(1)}${plaque("誰偷了小魚乾", FA ? "全家一起玩・3～6 人" : PARTY ? "跟朋友一起玩・3～10 人" : "喵喵狼人殺・3 人以上")}
        <div class="zvPanel">${orn("zvOrn")}<h4><span class="ic">${W.PROP.fish}</span>故事</h4><div class="wfStory">小窩裡每隻貓都有一條小魚乾，可是每天晚上都會少一條……<b>偷吃貓就混在大家裡面！</b><br>白天大家討論、投票，把最可疑的貓關進紙箱。</div>
          <div class="wfWin"><span>${W.FC.svg(ROLE.plain.art)}<b>好貓贏</b>偷吃貓全部出局</span><span class="bad">${W.FC.svg(ROLE.thief.art)}<b>偷吃貓贏</b>偷吃貓跟好貓一樣多</span></div></div>
        ${ok ? `<div class="zvPanel">${orn("zvOrn")}<h4>${n} 隻貓的角色</h4>${rolesHtml(n)}</div>` : ""}
        <div class="wfSeat"><b>${n} 位玩家${ok ? "已入座" : ""}</b><small>${why || "按開始後，每隻貓會換上這局的專屬造型"}</small></div>
        <div class="zvVil ${n > 8 ? "c5" : ""}">${ps.slice(0, 10).map((u, i) => `<div class="zvP"><div class="fr">${W.FC.svg(Object.assign({}, L[i], { face:"happy" }), "cat")}</div><i>${esc(u === ctx.me.uid ? "你" : ctx.nameOf(u))}</i></div>`).join("")}</div>
        ${lastErr === "nosql" ? `<div class="zvNote">這個遊戲還在準備中，等站長更新喔</div>` : `<button class="zvBtn" id="wfGo" ${ok ? "" : "disabled"}>開始這一局</button><div class="zvNote">大家坐在一起玩的話，直接講話就好</div>`}</div>`;
    }

    // 每個階段：上半（場景、說明、貓）＋下面的按鈕
    function phaseParts(){
      const me = V.me, r = V.role, a = V.act, live = me != null && !isOut(me), n = night();
      let top = "", info = "", vil = "", btn = "";
      const spect = me == null;
      if(V.phase === "role"){
        top = plaque("你的身分", spect ? "你在旁邊看" : "只有你看得到・不要給別人看喔");
        info = spect ? `<div class="zvSleep"><b>這局你在旁邊看</b><small>大家正在看自己的身分</small></div>` : roleCard(r);
        info += `<div class="zvPanel">${orn("zvOrn")}<h4>這一局的角色</h4>${rolesHtml(V.players.length)}</div>`;
        btn = a && a.do === "ready" ? `<button class="zvBtn" data-do="ready">我記住了</button>` : spect ? "" : `<div class="zvNote">等其他貓記住身分…</div>`;
        btn += V.count != null ? `<div class="zvNote">${V.count} / ${V.of} 隻貓記住了・全部記住就天黑</div>` : "";
      }
      else if(V.phase === "night" || V.phase === "can"){
        const dn = `第 ${V.day} 晚`;
        if(a && a.do === "steal"){ const tags = {}; Object.keys(V.steal || {}).forEach(k => { const t = V.steal[k]; if(+k !== me) tags[t] = (tags[t] ? tags[t] + "、" : "") + nm(+k) + "選了"; });
          if(a.now != null) tags[a.now] = (tags[a.now] ? tags[a.now] + "・" : "") + "你選了";
          top = plaque(`${dn}・偷吃時間`, "肚子又餓了……今晚要偷誰的小魚乾？"); vil = village(a.to, tags);
          const t = sel >= 0 ? sel : a.now;
          btn = sel >= 0 && sel !== a.now ? `<button class="zvBtn red" data-do="steal" data-to="${sel}">偷${Q(sel)}的小魚乾</button>` : a.now != null ? `<div class="zvNote">你選了${Q(a.now)}・可以改，時間到才算數</div><button class="zvBtn ghost" data-do="steal" data-to="">取消</button>` : `<div class="zvNote">點一隻貓，跟同伴一起決定・意見不同時最多人選的那隻</div>`;
          void t; }
        else if(a && a.do === "sniff"){ top = plaque(`${dn}・靈鼻喵`, "今晚要偷偷湊過去聞誰？"); vil = village(a.to);
          btn = sel >= 0 ? `<button class="zvBtn pur" data-do="sniff" data-to="${sel}">聞聞${Q(sel)}</button>` : `<div class="zvNote">點一隻貓・一晚只能聞一次，不能改</div>`; }
        else if(a && a.do === "watch"){ top = plaque(`${dn}・守夜喵`, "今晚要幫誰看著小魚乾？"); vil = village(a.to, a.now != null ? { [a.now]:"你看著" } : {});
          btn = sel >= 0 && sel !== a.now ? `<button class="zvBtn grn" data-do="watch" data-to="${sel}">幫${Q(sel)}看著</button>` : a.now != null ? `<div class="zvNote">今晚幫${Q(a.now)}看著・可以改</div>` : `<div class="zvNote">點一隻貓（可以選自己）・不能連續兩晚看同一隻</div>`; }
        else if(a && a.do === "can"){ top = plaque(`${dn}・罐罐喵`, a.hit != null ? `${Q(a.hit)}的魚乾被偷了，牠餓得喵喵叫！` : "要開罐頭嗎？");
          const k = a.now && a.now.k, st = a.now && a.now.to;
          vil = village(a.stink.length ? a.stink : [], k === "stink" ? { [st]:"要臭牠" } : a.hit != null ? { [a.hit]:"被偷了" } : {});
          info = `<div class="zvPanel">${orn("zvOrn")}<h4>你的罐頭</h4><div class="zvPot">
            <button class="${k === "tuna" ? "on" : ""} ${V.cans && !V.cans.tuna ? "used" : ""}" data-do="tuna" ${a.tuna ? "" : "disabled"}>${W.PROP.tuna}<b>鮪魚罐頭</b><small>${V.cans && !V.cans.tuna ? "用掉了" : a.hit != null ? `餵${Q(a.hit)}` : "今晚沒有貓被偷"}</small></button>
            <button class="${k === "stink" ? "on bad" : ""} ${!a.stink.length ? "used" : ""}" data-do="stinkhelp" ${a.stink.length ? "" : "disabled"}>${W.PROP.herring}<b>鯡魚罐頭</b><small>${!a.stink.length ? "用掉了" : k === "stink" ? `要臭${Q(st)}` : "點上面一隻貓"}</small></button></div></div>`;
          btn = sel >= 0 && a.stink.includes(sel) && !(k === "stink" && st === sel) ? `<button class="zvBtn red" data-do="stink" data-to="${sel}">在${Q(sel)}旁邊打開鯡魚罐頭</button>` : "";
          btn += k ? `<button class="zvBtn ghost" data-do="nocan">今晚不開罐頭</button>` : `<div class="zvNote">一晚最多開一罐・時間內可以改</div>`; }
        else {
          const line = !live ? (spect ? "你在旁邊看，大家正在睡覺" : "你已經出局了，在旁邊看就好") : r === "thief" && V.phase === "night" ? "第一晚大家都很飽，偷吃貓今晚不動手"
            : r === "nose" && V.phase === "night" ? "今晚已經聞過了，好好睡吧" : r === "guard" ? "今晚已經決定好了" : "呼嚕呼嚕……你睡得很香，什麼都不知道";
          top = plaque(dn, "天黑了，大家閉上眼睛");
          info = `<div class="zvSleep"><div class="bed ${flip % 2 ? "flip" : ""}"><span class="zz">z Z z</span>${me != null ? cat(me, isOut(me) ? { pose:"flat", face:"sleep" } : { pose:"flat", face:"sleep" }) : W.FC.svg({ fur:"gray", pose:"flat", face:"sleep" })}</div><b>${line}</b><small>有能力的貓正在偷偷行動…</small></div>`;
          btn = live ? `<button class="zvBtn ghost" id="wfFlip">點一下翻身</button><div class="zvNote">大家的手機都一樣有東西可以按，別讓旁邊的人看出來喔</div>` : "";
        }
        if(r === "nose" && (V.seen || []).length){ info += `<div class="zvPanel">${orn("zvOrn")}<h4><span class="ic">${W.FC.svg(ROLE.nose.art)}</span>你聞過的貓</h4><div class="wfSeen">${V.seen.map(s => `<div class="${s.bad ? "bad" : ""}">${cat(s.i, { face: s.bad ? "thief" : "happy" })}<span>第 ${s.d} 晚・${nm(s.i)}<b>${s.bad ? "身上有小魚乾的味道！！" : "香香的，不是壞貓～"}</b></span>${s.bad ? W.PROP.fish : ""}</div>`).join("")}</div></div>`; }
        if(!vil) vil = village([]);
      }
      else if(V.phase === "show"){ top = plaque(`第 ${V.day} 天`, "大家注意聽……"); info = dawnHtml(); vil = village([]); }
      else if(V.phase === "fluff"){
        if(a && a.do === "pounce"){ top = plaque("氣到炸毛！", "要撲誰？撲到的貓也會出局"); vil = village(a.to);
          btn = sel >= 0 ? `<button class="zvBtn red" data-do="pounce" data-to="${sel}">撲向${Q(sel)}</button>` : "";
          btn += `<button class="zvBtn ghost" data-do="pounce" data-to="">算了，不撲</button>`; }
        else { top = plaque("等一下！", "有一隻炸毛喵氣到炸毛了……"); info = dawnHtml(); vil = village([]); }
      }
      else if(V.phase === "day"){
        top = plaque(`第 ${V.day} 天・討論`, "找出誰是偷吃貓！"); info = dawnHtml(); vil = village([]);
        btn = a && a.do === "done" ? `<button class="zvBtn ghost" data-do="done">我說完了，可以投票（${V.count}/${V.of}）</button>` : live ? `<div class="zvNote">你說完了・等其他貓（${V.count}/${V.of}）</div>` : `<div class="zvNote">${spect ? "你在旁邊看" : "你已經出局了，只能看"}</div>`;
      }
      else if(V.phase === "vote"){
        top = plaque(`第 ${V.day} 天・投票`, "匿名投票・只會公布票數"); vil = village(a && a.do === "vote" ? a.to : []);
        if(a && a.do === "vote") btn = (sel >= 0 ? `<button class="zvBtn red" data-do="vote" data-to="${sel}">把${Q(sel)}關進紙箱</button>` : `<div class="zvNote">點一隻最可疑的貓・投了不能改</div>`) + `<button class="zvBtn ghost" data-do="vote" data-to="">棄票</button>`;
        else btn = `<div class="zvNote">${me != null && P(me).silly ? "呆呆貓不能投票，看大家怎麼選" : live ? "你投好了" : spect ? "你在旁邊看" : "你已經出局了"}</div>`;
        btn += V.count != null ? `<div class="zvNote">已經投了 ${V.count} / ${V.of} 票</div>` : "";
      }
      return { top, info, vil, btn };
    }
    function endPage(){
      const w = V.win, good = w === "good", L = V.news || [];
      const rev = V.players.map((p, i) => { const R = ROLE[p.role] || ROLE.plain; return `<div class="${R.bad ? "w" : ""}">${cat(i, { face: R.bad ? "thief" : "happy" })}<span>${nm(i)}<small>${R.n}${p.out ? `・${OUTN[p.out]}` : ""}</small></span><span class="ri">${W.FC.svg(R.art)}</span></div>`; }).join("");
      const log = L.map(n => n.t === "night" ? `第 ${n.d} 晚：${n.out.length ? n.out.map(o => `<b>${nm(o.i)}</b> ${OUTN[o.why]}`).join("、") : "平安夜"}`
        : n.t === "vote" ? `第 ${n.d} 天：${n.i == null ? "沒有貓進紙箱" : n.silly ? `<b>${nm(n.i)}</b> 是呆呆貓，留在場上` : `<b>${nm(n.i)}</b> 被關進紙箱（${(n.n || {})[n.i] || 0} 票）`}`
        : n.t === "pounce" ? `炸毛喵 <b>${nm(n.by)}</b> ${n.i == null ? "沒有撲人" : `撲倒了 <b>${nm(n.i)}</b>`}` : `<b>${nm(n.i)}</b> 回家了`).map(x => `<li>${x}</li>`).join("");
      const mine = V.me != null ? !!(ROLE[V.role] || {}).bad === !good ? "你這一隊贏了！" : "下次再加油～" : "";
      return `<div class="zv ${good ? "d" : "n"}">${scene(!good)}${plaque("遊戲結束", `第 ${V.day} 天`)}
        <div class="zvRes ${good ? "good" : ""}"><span class="rays"></span>${orn("zvOrn")}<div class="ics">${good ? `<span>${W.FC.svg(ROLE.nose.art)}</span><span>${W.FC.svg(ROLE.plain.art)}</span><span>${W.FC.svg(ROLE.guard.art)}</span>` : `<span>${W.FC.svg(ROLE.thief.art)}</span><span>${W.PROP.fish}</span>`}</div>
          <b>${good ? "好貓獲勝" : "偷吃貓獲勝"}</b><small>${good ? "偷吃小魚乾的貓全部被找出來了" : "偷吃貓跟好貓一樣多，小魚乾都被吃光了"}${mine ? `・${mine}` : ""}</small></div>
        <div class="zvPanel">${orn("zvOrn")}<h4>大家的身分</h4><div class="zvRev">${rev}</div></div>
        ${log ? `<div class="zvPanel">${orn("zvOrn")}<h4>這局發生了什麼</h4><ol class="zvLog">${log}</ol></div>` : ""}
        <div id="wfC"></div>
        <button class="zvBtn" id="wfAgain">再來一局</button><button class="zvBtn ghost" id="wfBack">回到大廳</button></div>`;
    }
    function bindCommon(){
      el.querySelectorAll(".zvP.can").forEach(b => b.onclick = () => { const i = +b.dataset.i; sel = sel === i ? -1 : i; SFX.tap(); render(); });
      el.querySelectorAll("[data-do]").forEach(b => b.onclick = () => { const d = b.dataset.do;
        if(d === "stinkhelp"){ ctx.toast("點上面一隻貓，再按下面的按鈕"); return; }
        const t = b.dataset.to === undefined || b.dataset.to === "" ? null : +b.dataset.to; act(d, t); });
      const f = el.querySelector("#wfFlip"); if(f) f.onclick = () => { flip++; SFX.tap(); const bed = el.querySelector(".zvSleep .bed"); if(bed) bed.classList.toggle("flip"); };
      const l = el.querySelector("#wfLeave"); if(l) l.onclick = leave;
    }
    function bindChat(mode){ const inp = el.querySelector("#wfIn"), sb = el.querySelector("#wfSend");
      if(sb) sb.onclick = () => say(mode);
      if(inp) inp.addEventListener("keydown", e => { if(e.key === "Enter"){ e.preventDefault(); say(mode); } }); }
    function render(){
      if(!alive) return;
      clearTimeout(poll);
      if(!V || dismissed === V.id){ rootKey = ""; el.innerHTML = lobby(); const b = el.querySelector("#wfGo"); if(b) b.onclick = start; return; }
      if(V.phase === "end"){ const k = "end|" + V.id; if(rootKey !== k){ rootKey = k; el.innerHTML = endPage();
          const c = el.querySelector("#wfC"); c.innerHTML = says.size ? chatHtml("day") : ""; drawChat();
          el.querySelector("#wfAgain").onclick = start; el.querySelector("#wfBack").onclick = () => { SFX.tap(); dismissed = V.id; render(); }; }
        return; }
      const mode = chatMode(), k = [V.id, V.phase, V.day, mode, V.me != null && isOut(V.me)].join("|");
      if(rootKey !== k){ rootKey = k; el.innerHTML = `<div class="zv ${night() ? "n" : "d"}">${scene(night())}<div id="wfA"></div><div id="wfC">${mode ? chatHtml(mode) : ""}</div><div id="wfB"></div></div>`; bindChat(mode); }
      const p = phaseParts(), A1 = el.querySelector("#wfA"), B1 = el.querySelector("#wfB");
      A1.innerHTML = p.top + p.info + p.vil;
      B1.innerHTML = p.btn + (V.me != null && !isOut(V.me) ? `<button class="zvLink" id="wfLeave">不玩了</button>` : "");
      bindCommon(); drawChat();
      poll = setTimeout(refresh, 15000);   // 備援：萬一沒收到廣播
    }

    tick = setInterval(() => { if(!V || V.phase === "end") return; const t = left(), x = el.querySelector("#wfT");
      if(x){ x.textContent = mmss(t); x.classList.toggle("hot", t <= 10); }
      if(V.due && Date.now() > V._due + 800 && Date.now() - base > 2500){ base = Date.now(); refresh(); } }, 500);
    this._u = ctx.onSg ? ctx.onSg(p => { if(p.g !== "wolf") return; if(PARTY ? p.room !== room() : p.room) return;
      if(p.say){ if(V && p.id === V.id){ addSay(p.say); drawChat(); } return; }
      if(!V || p.id !== V.id || p.v > V.v) refresh(); }) : null;
    this._m = ctx.onMembers ? ctx.onMembers(() => { if(!V || V.phase === "end" || dismissed === V.id) render(); }) : null;
    const vis = () => { if(document.visibilityState === "visible") refresh(); }; document.addEventListener("visibilitychange", vis);
    this._stop = () => { alive = false; document.body.classList.remove("wfOn"); clearInterval(tick); clearTimeout(poll); clearInterval(tpoll); clearTimeout(annT); document.querySelectorAll(".wfAnn").forEach(x => x.remove()); document.removeEventListener("visibilitychange", vis); if(this._m) this._m(); };
    el.innerHTML = lobby(); refresh();
  },
  unmount(){ if(this._u) this._u(); if(this._stop) this._stop(); },
});
if(window.GameArt) window.GameArt.wolf = () => A() ? `<span class="zvArt">${A().FC.svg({ fur:"gray", pat:"tabby", face:"thief", role:"thief" })}<i>${A().PROP.fish}</i></span>` : "";
})();
