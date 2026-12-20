/*! 喵喵小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// 記事本＋備忘錄（兩個人共用）
// 一般記事、待辦清單；每則都可以設「提醒」：時間到推播給自己、ta 或兩個人（需要 update_9_memo.sql）。
// 不是遊戲：註冊成隱藏的 game，從首頁的「記事」小方塊進來。
(function(){
const COLORS = [["#fff3b0","檸檬"],["#ffd6e0","草莓"],["#d6f0ff","汽水"],["#dcf5d6","抹茶"],["#eadcff","薰衣草"],["#ffe2c4","奶茶"]];
const pad = n => String(n).padStart(2, "0");
const fmt = t => { const d = new Date(t), now = new Date(), tm = new Date(now); tm.setDate(now.getDate()+1);
  const day = d.toDateString() === now.toDateString() ? "今天" : d.toDateString() === tm.toDateString() ? "明天" : `${d.getMonth()+1}/${d.getDate()}`;
  return `${day} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const toLocalInput = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

App.registerGame({
  id: "notes",
  name: "記事本",
  desc: "記事、待辦清單、提醒、記帳、存錢",
  hidden: true,
  icon: () => Pix.icon("memo", { W:"#fffaf0" }),
  mount(el, ctx){
    const { esc, SFX } = ctx;
    // 上面的分頁：記事｜記帳｜存錢（記帳、存錢在 games/money.js）
    let tab = "notes"; try{ tab = sessionStorage.getItem("mw_ntTab") || "notes"; }catch(e){}
    if(!window.Money) tab = "notes";
    const outer = el; outer.innerHTML = `<div class="ntTop" id="ntTop"></div><div id="ntBody"></div>`; el = outer.querySelector("#ntBody");
    let mnStop = null;
    const TABS = [["notes", "記事", () => Pix.icon("memo", { W:"#fffaf0" })], ["ledger", "記帳", () => window.Money ? Money.icon("coin") : ""], ["savings", "存錢", () => window.Money ? Money.icon("pig") : ""]];
    const paintTabs = () => { const t = outer.querySelector("#ntTop"); t.innerHTML = TABS.map(([k, n, icf]) => `<button data-tab="${k}" class="${tab === k ? "on" : ""}"><span>${icf()}</span>${n}</button>`).join("");
      t.querySelectorAll("[data-tab]").forEach(b => b.addEventListener("click", () => { if(tab === b.dataset.tab) return; SFX.tap(); tab = b.dataset.tab; try{ sessionStorage.setItem("mw_ntTab", tab); }catch(e){} showTab(); })); };
    const showTab = () => { paintTabs(); if(mnStop){ mnStop(); mnStop = null; } if(tab === "notes") view(); else mnStop = window.Money.mount(el, ctx, tab); };
    this._mn = () => { if(mnStop){ mnStop(); mnStop = null; } };
    // 記事本分本（12/12）：每份存檔上限 20KB，滿了自動開下一本 notes:2、notes:3…（第 1 本的 n＝共幾本）
    // 畫面上還是同一個記事本；每則記事只放在其中一本
    const MAX_P = 8, CAP = 17000;
    const pk = i => i === 1 ? "notes" : "notes:" + i;
    const bytes = o => { try{ return new Blob([JSON.stringify(o || {})]).size; }catch(e){ return 0; } };
    let s = null, filter = "all", q = "";
    const P = {};   // 第 i 本的存檔 state（1 本＝s）
    const pages = () => { const n = Math.max(1, Math.min(MAX_P, +((s && s.n) || 1) || 1)); return Array.from({ length: n }, (_, i) => i + 1); };
    const pg = i => i === 1 ? s : P[i];
    const pageOf = id => pages().find(i => { const t = pg(i); return t && Array.isArray(t.list) && t.list.some(x => x && x.id === id); }) || 0;
    const me = () => ctx.me.uid, p = () => ctx.partner();
    // 存檔裡的 id／顏色先整理過才放進畫面（防止被塞 HTML）
    const okN = n => { if(!n || typeof n !== "object") return null; n.id = String(n.id == null ? "" : n.id).replace(/[^\w-]/g, "").slice(0, 40); if(!/^#[0-9a-f]{3,8}$/i.test(n.color || "")) n.color = COLORS[0][0]; if(n.by != null) n.by = String(n.by).replace(/[^\w-]/g, ""); return n.id ? n : null; };
    // 整理過的清單記在 WeakMap（以前記在存檔物件的 _ok 上，存檔時會被一起存進去，整份記事本變兩倍大、提早滿）
    const okd = new WeakMap();
    const list1 = t => { if(!(t && Array.isArray(t.list))) return []; if(okd.get(t) !== t.list){ if("_ok" in t) delete t._ok; t.list = t.list.map(okN).filter(Boolean); okd.set(t, t.list); } return t.list; };
    const list = () => { const seen = {}, out = []; pages().forEach(i => list1(pg(i)).forEach(n => { if(!seen[n.id]){ seen[n.id] = 1; out.push(n); } })); return out; };
    const remWho = r => !r ? "" : r.to === "both" ? "我們" : r.to === "me" ? (r.by === me() ? "我" : ctx.nameOf(r.by)) : (r.by === me() ? (p() ? p().name : "ta") : "我");
    const relTo = r => r.by === me() || r.to === "both" ? r.to : r.to === "me" ? "ta" : "me";
    const due = n => n.rem && !n.done && n.rem.at <= Date.now();
    function card(n){
      const items = n.items || [], doneN = items.filter(x => x.d).length;
      const body = n.t === "todo" ? `<ul>${items.slice(0, 5).map(x => `<li class="${x.d ? "d" : ""}">${x.d ? "☑" : "☐"} ${esc(x.x)}</li>`).join("")}${items.length > 5 ? `<li class="more">還有 ${items.length - 5} 項…</li>` : ""}</ul>` : `<p>${esc((n.body || "").slice(0, 140))}</p>`;
      return `<button class="ntCard ${n.done ? "done" : ""} ${due(n) ? "ring" : ""}" data-id="${n.id}" style="--nc:${n.color || COLORS[0][0]}">
        ${n.pin ? `<span class="ntPin">${Pix.icon("pin")}</span>` : ""}
        ${n.title ? `<b>${esc(n.title)}</b>` : ""}${body}
        <div class="ntMeta">${n.t === "todo" && items.length ? `<span class="ntProg">${doneN}/${items.length}</span>` : ""}${n.rem ? `<span class="ntRem ${due(n) ? "now" : ""}">⏰ ${fmt(n.rem.at)}・${esc(remWho(n.rem))}</span>` : ""}<span class="ntBy">${ctx.sprite(ctx.catOf(n.by), "normal")}</span></div></button>`;
    }
    function view(){
      const all = list(), ql = q.trim().toLowerCase();
      let L = all.filter(n => filter === "all" ? true : filter === "todo" ? n.t === "todo" : filter === "rem" ? !!n.rem && !n.done : true);
      if(ql) L = L.filter(n => (n.title + " " + (n.body || "") + " " + (n.items || []).map(x => x.x).join(" ")).toLowerCase().includes(ql));
      L.sort((a, b) => (due(b) - due(a)) || ((b.pin ? 1 : 0) - (a.pin ? 1 : 0)) || ((a.done ? 1 : 0) - (b.done ? 1 : 0)) || (b.up - a.up));
      const up = all.filter(n => n.rem && !n.done && n.rem.at > Date.now()).sort((a, b) => a.rem.at - b.rem.at).slice(0, 3);
      const ring = all.filter(due);
      el.innerHTML = `<div class="box ntBox">
        <div class="ntHead"><div class="ntNew"><button class="btn" id="ntAdd">＋ 記事</button><button class="btn sub" id="ntTodo">☑ 待辦清單</button></div>
          <input id="ntQ" class="ntQ" placeholder="🔍 找記事" value="${esc(q)}" autocomplete="off"></div>
        ${ring.length ? `<div class="ntAlarm">${ring.map(n => `<button data-id="${n.id}">⏰ <b>時間到了！</b>${esc(n.title || (n.body || "").slice(0, 20) || "待辦清單")}</button>`).join("")}</div>` : ""}
        ${up.length ? `<div class="ntUp"><span>接下來的提醒</span>${up.map(n => `<button data-id="${n.id}">⏰ ${fmt(n.rem.at)}　${esc(n.title || (n.body || "").slice(0, 18) || "待辦清單")}</button>`).join("")}</div>` : ""}
        <div class="ntTabs">${[["all","全部"],["todo","待辦"],["rem","有提醒"]].map(([k, t]) => `<button data-f="${k}" class="${filter === k ? "on" : ""}">${t}</button>`).join("")}</div>
        <div class="ntGrid">${L.length ? L.map(card).join("") : `<div class="ntEmpty">${ctx.sprite(ctx.me.cat || "orange", "sleep")}<p>${all.length ? "找不到喔" : "還沒有記事～<br>按「＋ 記事」寫下第一則吧"}</p></div>`}</div>
        ${(() => { const tot = pages().reduce((a, i) => a + bytes(pg(i)), 0), u = Math.min(100, Math.round(tot / (MAX_P * CAP) * 100)); return u >= 60 ? `<div class="ntCap${u >= 85 ? " full" : ""}"><div>記事本已經用了 <b>${u}%</b>${u >= 85 ? "，快滿了！" : ""}</div><i><b style="width:${u}%"></b></i><small>滿了就存不進去，刪掉用不到的記事就會空出位置</small></div>` : ""; })()}
        <div class="k" style="text-align:center">記事本是你們兩個人共用的，都看得到、都能改 📒</div></div>`;
      el.querySelector("#ntAdd").addEventListener("click", () => { SFX.tap(); edit({ id: uid(), t: "text", title: "", body: "", color: COLORS[(Math.random()*COLORS.length)|0][0] }, true); });
      el.querySelector("#ntTodo").addEventListener("click", () => { SFX.tap(); edit({ id: uid(), t: "todo", title: "", items: [], color: COLORS[(Math.random()*COLORS.length)|0][0] }, true); });
      el.querySelectorAll("[data-f]").forEach(b => b.addEventListener("click", () => { filter = b.dataset.f; SFX.tap(); view(); }));
      el.querySelectorAll("[data-id]").forEach(b => b.addEventListener("click", () => { const n = list().find(x => x.id === b.dataset.id); if(n){ SFX.tap(); edit(JSON.parse(JSON.stringify(n)), false); } }));
      const Q = el.querySelector("#ntQ"); Q.addEventListener("input", () => { q = Q.value; const pos = Q.selectionStart; view(); const Q2 = el.querySelector("#ntQ"); Q2.focus(); try{ Q2.setSelectionRange(pos, pos); }catch(e){} });
    }
    // 把記事放進第 i 本（null＝放不進去）
    const putIn = (i, n) => ctx.update(pk(i), st => { st = st || {}; st.list = Array.isArray(st.list) ? st.list : []; if(i === 1 && !st.n) st.n = pages().length;
      const k = st.list.findIndex(x => x && x.id === n.id); if(k >= 0) st.list[k] = n; else st.list.push(n); return st; });
    const dropFrom = (i, id) => ctx.update(pk(i), st => { if(!st || !Array.isArray(st.list) || !st.list.some(x => x && x.id === id)) return undefined; st.list = st.list.filter(x => !x || x.id !== id); return st; });
    async function addPage(){   // 多開一本（最多 MAX_P 本），回傳新的本數
      const k = pages().length + 1; if(k > MAX_P) return 0;
      const ns = await ctx.update("notes", st => { st = st || { list: [] }; st.n = Math.max(+(st.n || 1), k); return st; });
      if(ns) s = ns; return ns ? k : 0;
    }
    async function saveNote(n, isNew){
      n.up = Date.now(); if(isNew){ n.by = me(); n.at = Date.now(); }
      const at = pageOf(n.id);
      let ok = null, where = 0;
      if(at){ ok = await putIn(at, n); where = at; }   // 原本在哪一本就先存回那一本
      if(!ok && ctx.updErr && ctx.updErr() !== "too_big" && at) return false;   // 網路問題：不要亂搬
      if(!ok){
        // 找一本放得下的（先估大小，再真的存；最後一本也滿了就開新的一本）
        const need = bytes(n) + 40;
        const cand = pages().filter(i => i !== at && bytes(pg(i)) + need < CAP);
        for(const i of cand){ ok = await putIn(i, n); if(ok){ where = i; break; } if(ctx.updErr && ctx.updErr() !== "too_big") return false; }
        if(!ok){ const k = await addPage(); if(k){ ok = await putIn(k, n); where = k; } }
        if(ok && at && where !== at) await dropFrom(at, n.id);   // 搬家了：舊的那本拿掉
      }
      if(!ok) return false;
      if(where === 1) s = ok; else P[where] = ok;
      if(isNew && ctx.quest) ctx.quest("note");
      return true;
    }
    async function syncAlarm(n){
      if(!ctx.backend || !ctx.backend.memoSet) return true;
      const text = n.title || (n.t === "todo" ? (n.items || []).filter(x => !x.d).map(x => x.x).slice(0, 3).join("、") : (n.body || "")).slice(0, 60) || "記事本有一則提醒";
      if(!n.rem || n.done) return ctx.backend.memoSet(n.id, "", null, []);
      const ids = []; const P = p();
      if(n.rem.to === "me" || n.rem.to === "both") ids.push(n.rem.by);
      if((n.rem.to === "ta" || n.rem.to === "both") && P) ids.push(n.rem.by === me() ? P.user_id : me());
      return ctx.backend.memoSet(n.id, `⏰ ${ctx.nameOf(n.rem.by) || ""}的提醒：${text}`, new Date(n.rem.at).toISOString(), [...new Set(ids)]);
    }
    // ---------- editor ----------
    function edit(n, isNew, again){
      const o = document.createElement("div"); o.className = "ntSheet";
      let dirty = !!again;   // 存檔失敗重新打開時，再按完成一定要再存一次
      const P = p();
      function paint(){
        o.innerHTML = `<div class="ntEd" style="--nc:${n.color}">
          <div class="ntEdTop"><button class="ntX" id="neX">◀ 完成</button><div class="ntTools"><button id="nePin" class="${n.pin ? "on" : ""}" title="釘選">${Pix.icon("pin")}</button>${!isNew ? `<button id="neDel" title="刪除">🗑</button>` : ""}</div></div>
          <input id="neT" class="ntT" maxlength="40" placeholder="${n.t === "todo" ? "清單名稱（例如：要買的東西）" : "標題"}" value="${esc(n.title || "")}" autocomplete="off">
          ${n.t === "todo" ? `<div class="ntItems">${(n.items || []).map((x, i) => `<div class="ntIt ${x.d ? "d" : ""}"><button data-tg="${i}">${x.d ? "☑" : "☐"}</button><input data-ix="${i}" value="${esc(x.x)}" maxlength="80"><button data-rm="${i}" class="rm">✕</button></div>`).join("")}
              <div class="ntIt add"><span>＋</span><input id="neNew" placeholder="新增一項，按 Enter" maxlength="80" autocomplete="off"></div></div>`
            : `<textarea id="neB" class="ntB" placeholder="寫點什麼…" maxlength="3000">${esc(n.body || "")}</textarea>`}
          <div class="ntOpt"><span>顏色</span><div class="ntCols">${COLORS.map(([c, nm]) => `<button data-c="${c}" style="background:${c}" class="${n.color === c ? "on" : ""}" title="${nm}"></button>`).join("")}</div></div>
          <div class="ntOpt rem"><span>⏰ 提醒</span>${n.rem ? `<input type="datetime-local" id="neAt" value="${toLocalInput(n.rem.at)}">
              <div class="ntWho">${[["me","提醒我"],["ta",`提醒${P ? esc(P.name) : "ta"}`],["both","兩個都提醒"]].filter(x => P || x[0] === "me").map(([k, t]) => `<button data-w="${k}" class="${relTo(n.rem) === k ? "on" : ""}">${t}</button>`).join("")}</div>
              <button class="ntRm" id="neNoRem">取消提醒</button>`
            : `<div class="ntQuick">${[["30分鐘後", 30], ["1小時後", 60], ["今晚 9 點", "21"], ["明天早上 9 點", "9t"]].map(([t, v]) => `<button data-q="${v}">${t}</button>`).join("")}<button data-q="pick">自己選時間</button></div>`}</div>
          ${n.rem ? `<div class="ntDone"><label><input type="checkbox" id="neDone" ${n.done ? "checked" : ""}> 已經做完了（不用再提醒）</label></div>` : ""}
          <div class="ntFoot">${n.by ? `${esc(ctx.nameOf(n.by))} 寫的・` : ""}${n.up ? `最後修改 ${fmt(n.up)}` : "新記事"}</div></div>`;
        bind();
      }
      const grab = () => { const T = o.querySelector("#neT"); if(T) n.title = T.value.trim(); const Bd = o.querySelector("#neB"); if(Bd) n.body = Bd.value;
        o.querySelectorAll("[data-ix]").forEach(inp => { const i = +inp.dataset.ix; if(n.items[i]) n.items[i].x = inp.value; });
        const At = o.querySelector("#neAt"); if(At && At.value && n.rem){ const t = new Date(At.value).getTime(); if(t) n.rem.at = t; } };
      function bind(){
        o.querySelector("#neX").addEventListener("click", close);
        o.querySelector("#nePin").addEventListener("click", () => { grab(); n.pin = !n.pin; dirty = true; SFX.tap(); paint(); });
        const del = o.querySelector("#neDel"); if(del) del.addEventListener("click", async () => {
          if(!del.dataset.arm){ del.dataset.arm = 1; del.textContent = "再按一次刪除"; setTimeout(() => { if(del.isConnected){ delete del.dataset.arm; del.textContent = "🗑"; } }, 2500); return; }
          SFX.tap(); o.remove();
          const at = pageOf(n.id); if(at){ const r = await dropFrom(at, n.id); if(r){ if(at === 1) s = r; else P[at] = r; } }
          if(n.rem && ctx.backend && ctx.backend.memoSet) ctx.backend.memoSet(n.id, "", null, []).catch(()=>{});
          ctx.toast("刪掉了"); });
        o.querySelectorAll("input,textarea").forEach(x => x.addEventListener("input", () => { dirty = true; }));
        o.querySelectorAll("[data-c]").forEach(b => b.addEventListener("click", () => { grab(); n.color = b.dataset.c; dirty = true; SFX.tap(); paint(); }));
        o.querySelectorAll("[data-tg]").forEach(b => b.addEventListener("click", () => { grab(); const it = n.items[+b.dataset.tg]; it.d = !it.d; dirty = true; SFX[it.d ? "select" : "tap"](); paint(); }));
        o.querySelectorAll("[data-rm]").forEach(b => b.addEventListener("click", () => { grab(); n.items.splice(+b.dataset.rm, 1); dirty = true; SFX.tap(); paint(); }));
        const nw = o.querySelector("#neNew"); if(nw) nw.addEventListener("keydown", e => { if(e.key === "Enter" && nw.value.trim()){ e.preventDefault(); grab(); n.items.push({ x: nw.value.trim(), d: false }); dirty = true; SFX.tap(); paint(); o.querySelector("#neNew").focus(); } });
        o.querySelectorAll("[data-q]").forEach(b => b.addEventListener("click", () => { grab(); const v = b.dataset.q, d = new Date();
          let t = 0; if(v === "pick"){ d.setMinutes(d.getMinutes() + 60, 0, 0); t = d.getTime(); }
          else if(v === "21"){ d.setHours(21, 0, 0, 0); if(d.getTime() < Date.now() + 60e3) d.setDate(d.getDate() + 1); t = d.getTime(); }
          else if(v === "9t"){ d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); t = d.getTime(); }
          else t = Date.now() + (+v)*60e3;
          n.rem = { at: t, to: "me", by: me() }; n.done = false; dirty = true; SFX.select(); paint(); if(v === "pick"){ const At = o.querySelector("#neAt"); if(At){ At.focus(); try{ At.showPicker && At.showPicker(); }catch(e){} } } }));
        o.querySelectorAll("[data-w]").forEach(b => b.addEventListener("click", () => { grab(); n.rem.to = b.dataset.w; n.rem.by = me(); dirty = true; SFX.tap(); paint(); }));
        const nr = o.querySelector("#neNoRem"); if(nr) nr.addEventListener("click", () => { grab(); n.rem = null; n.done = false; dirty = true; SFX.tap(); paint(); });
        const dn = o.querySelector("#neDone"); if(dn) dn.addEventListener("change", () => { grab(); n.done = dn.checked; dirty = true; SFX[n.done ? "select" : "tap"](); });
        const At = o.querySelector("#neAt"); if(At) At.addEventListener("change", () => { dirty = true; });
      }
      async function close(){
        grab();
        const empty = !n.title && !(n.body || "").trim() && !(n.items || []).length;
        o.remove();
        if(isNew && empty){ view(); return; }
        if(!dirty && !isNew){ view(); return; }
        if(n.rem && n.rem.at < Date.now() - 60e3 && !n.done && dirty){ /* past time: keep but it shows as 時間到 */ }
        const ok = await saveNote(n, isNew).catch(() => false);
        if(!ok){   // 存不進去時不要讓剛寫的字不見：重新打開編輯視窗
          const big = ctx.updErr && ctx.updErr() === "too_big";
          ctx.toast(big ? "記事本滿了，存不進去 🥺<br>刪掉幾則用不到的記事，再按一次完成" : "存檔失敗，剛寫的內容還在，再按一次完成試試", 6000);
          view(); edit(n, isNew, true); return; }
        const sch = await Promise.resolve(syncAlarm(n)).catch(() => false);
        if(n.rem && !n.done && n.rem.at > Date.now()){
          if(sch) ctx.toast(`⏰ 好，${fmt(n.rem.at)} 會提醒${n.rem.to === "both" ? "你們" : n.rem.to === "me" ? "你" : (p() ? esc(p().name) : "ta")}`);
          else ctx.toast("記事存好了！不過準時推播要先在 Supabase 跑 update_9_memo.sql，現在只會在記事本裡顯示提醒", 6000);
        } else SFX.place();
        if(n.rem && !n.done && n.rem.at > Date.now() && n.rem.by === me() && n.rem.to !== "me") ctx.notifyPartner(`${ctx.me.name} 在記事本幫你設了一個提醒 ⏰ ${fmt(n.rem.at)}`);
        view();
      }
      paint(); document.body.appendChild(o);
      o.querySelector(".ntEd").animate([{ transform: "translateY(40px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 180, easing: "ease-out" });
      if(isNew) setTimeout(() => { const f = o.querySelector(n.t === "todo" ? "#neNew" : "#neB"); if(f) f.focus(); }, 200);
    }
    const redraw = () => { if(tab === "notes" && !document.querySelector(".ntSheet")) view(); };
    const subs = {};
    const watch = () => pages().forEach(i => { if(i === 1 || subs[i]) return;
      subs[i] = ctx.onState(pk(i), st => { P[i] = st; redraw(); });
      ctx.getState(pk(i)).then(c => { if(c && !P[i]){ P[i] = c.state; redraw(); } }).catch(() => {}); });
    const u1 = ctx.onState("notes", st => { s = st; watch(); redraw(); });
    this._u = () => { u1(); Object.values(subs).forEach(f => f && f()); };
    this._t = setInterval(() => { if(tab === "notes" && !document.querySelector(".ntSheet") && list().some(n => n.rem && !n.done && n.rem.at <= Date.now() && n.rem.at > Date.now() - 31e3)) view(); }, 30000);
    paintTabs(); if(tab !== "notes") showTab();
    (async () => { const cur = await ctx.getState("notes").catch(() => null); s = cur ? cur.state : null;
      await Promise.all(pages().filter(i => i > 1).map(i => ctx.getState(pk(i)).then(c => { P[i] = c ? c.state : null; }).catch(() => {})));
      watch(); if(tab === "notes") view(); })();
    if(window.__mock) window.__nt = { s: () => s, P: () => P, pages };
  },
  unmount(){ if(this._mn) this._mn(); if(this._u) this._u(); clearInterval(this._t); document.querySelectorAll(".ntSheet").forEach(x => x.remove()); },
});
})();
