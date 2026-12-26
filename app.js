/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// 喵的小窩 — app shell
const App = (function(){
  const $ = id => document.getElementById(id);
  const store = { get(k){try{return localStorage.getItem(k)}catch(e){return null}}, set(k,v){try{localStorage.setItem(k,v)}catch(e){}} };
  const esc = s => String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const cfg = window.MEOW_CONFIG || {};
  const NO_MEDIA = true;   // 公開版：不傳照片、不傳語音、沒有相簿（不用任何儲存空間）
  const { sprite, icon, COLORS, CNAME, palOf } = Pix;

  let B = null;
  const me = { uid:null, name: store.get("mw_name")||"", cat: store.get("mw_cat")||"" };
  try{ if(window.I18N && I18N.keep) I18N.keep(me.name); }catch(e){}
  let members = [], online = new Set(), messages = [], route = "home", connected = false;
  const games = [];
  const stateCache = {}, stateSubs = {};
  const sfix = (g, s) => window.SaveFix ? window.SaveFix(g, s) : s;   // 存檔別人也能寫，讀進來先整理（savefix.js）
  let curGame = null;

  /* ---------- 遊戲檔案要用才載（12/27）：先載 games/list.js 的名字和說明，畫面馬上出來；點了哪個遊戲就先載那個，其他的趁空檔一個一個載 ----------
     games/list.js 是 tools/gamelist.js 產生的（加新遊戲、改名字說明都要重跑）。g.mount 有了＝檔案載好了 */
  const GL = { files:{}, js:{}, need:{}, art:{}, base:[] };
  function setGames(o){
    GL.base = o.base || [];
    const A = window.GameArt = window.GameArt || {};
    o.list.forEach(x => { const { f, w, ...g } = x; GL.files[g.id] = f; g.icon = () => Pix.icon("paw"); games.push(g);
      if(w){ const old = A[g.id], st = (o.art || {})[g.id], ph = () => st || `<span class="gaW" data-gw="${g.id}"></span>`; GL.art[g.id] = { old, ph }; A[g.id] = ph; } });
  }
  function gJs(f){
    return GL.js[f] || (GL.js[f] = new Promise((ok, no) => { let n = 0;
      const go = () => { const s = document.createElement("script"); s.src = f; s.onload = () => ok();
        s.onerror = () => { s.remove(); if(++n < 3) setTimeout(go, n * 1200); else { delete GL.js[f]; no(new Error("load " + f)); } }; document.head.appendChild(s); };
      go(); }));
  }
  // 檔案有先後順序：一起下載、照順序執行；前面的沒載到就不跑後面的
  function gNeed(id){
    if(GL.need[id]) return GL.need[id];
    const fs = [...new Set([...GL.base, ...(GL.files[id] || [])])];
    fs.forEach(f => { if(GL.js[f]) return; const l = document.createElement("link"); l.rel = "preload"; l.as = "script"; l.href = f; document.head.appendChild(l); });
    const p = (async () => { for(const f of fs) await gJs(f); const g = games.find(x => x.id === id); if(!g || !g.mount) throw new Error("no game " + id); gReady(id); })();
    GL.need[id] = p; p.catch(() => { delete GL.need[id]; });
    return p;
  }
  function gReady(id){
    (GL.files[id] || []).length && games.filter(g => GL.files[g.id] && GL.files[g.id].join() === GL.files[id].join()).forEach(g => {
      const a = GL.art[g.id], A = window.GameArt; if(!a) return; delete GL.art[g.id];
      if(A[g.id] === a.ph){ if(a.old) A[g.id] = a.old; else delete A[g.id]; }
      document.querySelectorAll(`[data-gw="${g.id}"]`).forEach(e => { e.outerHTML = A[g.id] ? A[g.id]() : g.icon(); }); });
    try{
      if(id === "mpet") navPetPaint();
      if(id === "pet" || id === "notes"){ refreshTiles(); if(id === "pet") refreshHomeBox("petGo", petStrip, () => { const pg = $("petGo"); if(pg) pg.addEventListener("click", () => go("game-pet")); }); }
      if(id === "ftarot" && document.querySelector("#list .fzMsg")) drawList(false, true);
    }catch(e){ console.error(e); }
  }
  const gHome = () => Promise.all(["pet", "notes", "mpet"].map(id => gNeed(id).catch(() => {})));   // 小窩首頁會用到的（養貓、記事、寵物機的小圖）
  // 還沒載好就打開遊戲：先放「準備中」，好了再叫一次 again；載不到給重試按鈕
  function gWait(box, id, again){
    box.innerHTML = `<div class="box gWaitB"><span>${sprite("orange", "happy")}</span>遊戲準備中…</div>`;
    gNeed(id).then(() => { if(box.isConnected) again(); }, () => { if(!box.isConnected) return;
      box.innerHTML = `<div class="box gWaitB no"><span>${sprite("orange", "surprised")}</span>遊戲沒有載到，可能是網路不穩<button class="btn">再試一次</button></div>`;
      box.querySelector("button").addEventListener("click", () => { SFX.tap(); gWait(box, id, again); }); });
  }
  let gBgOn = false;
  async function gBg(first){
    if(gBgOn) return; gBgOn = true;
    const idle = () => new Promise(r => window.requestIdleCallback ? requestIdleCallback(r, { timeout:1500 }) : setTimeout(r, 120));
    const ids = [...new Set([...(first || []), "pet", "notes", "mpet", "ftarot", ...gPins(), ...gRecent(), ...games.map(g => g.id)])].filter(id => GL.files[id]);
    for(const id of ids){
      while(route === "game" || route === "watch" || (PT && PT.mounted)) await new Promise(r => setTimeout(r, 2500));   // 正在玩的時候不要在旁邊載，怕卡一下
      await idle(); try{ await gNeed(id); }catch(e){}
    }
  }

  // ---------- helpers ----------
  // 家人模式（最多 6 人）：partner() 是「現在一起玩的家人」（可以在上面點貓咪換人），其他模式就是另一個人
  const others = () => members.filter(m => m.user_id !== me.uid);
  let buddyId = null; try{ buddyId = localStorage.getItem("mw_buddy") || null; }catch(e){}
  const partner = () => { const o = others(); if(o.length < 2 || roomMode !== "family") return o[0] || null; return o.find(m => m.user_id === buddyId) || o[0]; };
  const isOnline = uid => online.has(uid);
  let roomMode = "couple";                       // "couple" | "bestie" | "bro" (stored in game_state "room")
  const MODES = {
    couple: { name:"情侶模式", desc:"跟另一半一起", pw:"另一半", qk:"常用語", love:"啾～", a:["orange","love"], b:["white","love"], mid:"heart" },
    bestie: { name:"閨蜜模式", desc:"跟好姊妹一起", pw:"閨蜜", qk:"閨蜜", love:"抱抱～", a:["calico","happy"], b:["white","happy"], mid:"star" },
    bro:    { name:"兄弟模式", desc:"跟好兄弟一起", pw:"兄弟", qk:"兄弟", love:"兄弟！", a:["black","wave"], b:["gray","wave"], mid:"bigpaw" },
    family: { name:"家人模式", desc:"一家人一起", pw:"家人", qk:"家人", love:"抱抱～", a:["orange","happy"], b:["white","happy"], mid:"home", fam:true },
    solo:   { name:"單人模式", desc:"一個人慢慢玩", pw:"你", qk:"常用語", love:"喵～", a:["orange","happy"], b:["orange","happy"], mid:"star", solo:true },
  };
  const MI = () => MODES[roomMode] || MODES.couple;
  const validMode = m => MODES[m] ? m : "couple";
  const isBestie = () => roomMode==="bestie" || roomMode==="bro";      // any friends mode (閨蜜 / 兄弟)
  const isSolo = () => roomMode==="solo";
  const isFam = () => roomMode==="family";
  const FAM_MAX = 6;        // 單人模式：只有單人遊戲，沒有聊天和邀請
  const pw = () => MI().pw;
  function modeArt(m){ const d = MODES[m]; if(d.solo) return `<span class="mpArt solo"><span class="mpA">${sprite(me.cat||d.a[0], d.a[1])}</span><span class="mpMid">${icon(d.mid)}</span></span>`; return `<span class="mpArt${d.fam ? " fam" : ""}"><span class="mpA">${sprite(d.a[0], d.a[1])}</span><span class="mpMid">${icon(d.mid)}</span><span class="mpB">${sprite(d.b[0], d.b[1])}</span></span>`; }
  const nameOf = uid => uid===me.uid ? (me.name||"我") : ((members.find(m=>m.user_id===uid)||{}).name || pw());
  const catOf = uid => uid===me.uid ? (me.cat||"orange") : ((members.find(m=>m.user_id===uid)||{}).cat || "white");
  // 聊天室頭像用「現在」的貓（12/15 站長：換貓後舊訊息也跟著換）；已經不在小窩的人才用訊息當時存的貓
  const msgCat = m => (m.sender===me.uid ? me.cat : (members.find(x=>x.user_id===m.sender)||{}).cat) || m.cat || "white";
  const players = () => { if(isFam()){ const p = partner(); return (p ? [me.uid, p.user_id] : [me.uid]).sort(); } return members.map(m=>m.user_id).sort(); };
  // 家人模式：雙人遊戲的存檔分開存（每一對家人各自一份），才不會兩組人同時玩同一個遊戲互相打架
  // 單人模式：玩完單人遊戲（遊戲存成績的時候）就算玩了一局，可以升等級（伺服器每天最多算 3 次）
  const SOLO_LV = new Set(["catlife","catstack","runaway","runner","blast","fishing","memory","bingo"]);
  let soloLvAt = 0;
  const soloPlayed = g => { if(!isSolo() || !SOLO_LV.has(g) || Date.now() - soloLvAt < 60000) return; soloLvAt = Date.now(); setTimeout(() => ctx.lvPlay(g), 800); };
  const PAIR_GAMES = new Set(["banqi","battleship","bingo","boat","chess","defense","draw","fight","gomoku","guess","fduo","kitchen","meld","memoryduo","moqi","quickdraw","pool"]);
  // 默契大考驗：家人 3 人以上才兩兩配對（存檔 moqi:uid-uid，小魚乾由伺服器加到全家的 moqi，update_119）；兩個人的家照舊用 moqi
  const gk = g => { if(!isFam() || !PAIR_GAMES.has(g) || (g === "moqi" && others().length < 2)) return g; const p = partner(); if(!p) return g; return g + ":" + [me.uid, p.user_id].map(u => String(u).slice(0, 8)).sort().join("-"); };
  const clone = o => o==null ? o : JSON.parse(JSON.stringify(o));
  function toast(html, ms=2600){ const t=$("toast"); t.innerHTML=html; t.classList.remove("hidden"); clearTimeout(toast._t); toast._t=setTimeout(()=>t.classList.add("hidden"),ms); }
  const hhmm = d => { const x=new Date(d); return String(x.getHours()).padStart(2,"0")+":"+String(x.getMinutes()).padStart(2,"0"); };
  const dayStr = d => { const x=new Date(d); return `${x.getMonth()+1}/${x.getDate()}`; };

  // ---------- sound (synthesized 8-bit) ----------
  const SFX=(function(){
    let ctx=null, master=null, on = store.get("mw_sfx")!=="0";
    function ensure(){ if(!on) return null; try{ if(!ctx){ const AC=window.AudioContext||window.webkitAudioContext; if(!AC) return null; ctx=new AC(); master=ctx.createGain(); master.gain.value=.22; master.connect(ctx.destination);} if(ctx.state==="closed"){ ctx=null; master=null; return ensure(); } if(ctx.state!=="running") ctx.resume().catch(()=>{}); }catch(e){return null} return ctx; }
    /* 手機有時會把聲音暫停（切 App、LINE 通知響、來電…），打字到一半就沒聲音：回到畫面或一按螢幕就叫醒 */
    /* 12/21 奶茶回報脆皮捏捏玩到一半沒聲音：iPhone 只有「放開手指／點一下」才算可以叫醒聲音（按下去不算），
       捏捏是按住拖的，所以加上 pointerup／touchend／click；叫了兩次以上還是醒不來（iPhone 有時聲音卡死）就整個重開一個 */
    let wakeFail=0, wakeChk=null;
    const wake=(e)=>{ try{ if(!ctx || ctx.state==="closed" || ctx.state==="running"){ wakeFail=0; return; }
      ctx.resume().catch(()=>{});
      if(e && e.type!=="pointerdown" && !document.hidden){ clearTimeout(wakeChk); const c0=ctx; wakeChk=setTimeout(()=>{ if(ctx!==c0 || c0.state==="running"){ wakeFail=0; return; }
        if(++wakeFail>=2){ wakeFail=0; try{ c0.close(); }catch(_){} ctx=null; master=null; ensure(); } }, 600); } }catch(_){} };
    window.__sfxDbg=()=>({state:ctx&&ctx.state, fail:wakeFail});
    document.addEventListener("visibilitychange", ()=>{ if(!document.hidden) wake(); });
    ["pointerdown","pointerup","touchend","click","keydown"].forEach(ev=>document.addEventListener(ev, wake, {capture:true, passive:true}));
    // 12/24：聲音放完要把用過的節點拆掉（iPhone Safari 不拆會一直留在記憶體，開久了整頁當掉）
    const fin=(src,...ns)=>{ try{ src.addEventListener("ended",()=>{ [src,...ns].forEach(n=>{ try{ n&&n.disconnect(); }catch(e){} }); },{once:true}); }catch(e){} }; window.__afin=fin;
    function tone(f,dur,o={}){ const c=ensure(); if(!c) return; const t=c.currentTime+(o.delay||0); const osc=c.createOscillator(), g=c.createGain(); osc.type=o.type||"square"; osc.frequency.setValueAtTime(f,t); if(o.to) osc.frequency.exponentialRampToValueAtTime(o.to,t+dur); const v=o.vol??.5; g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(v,t+.008); g.gain.exponentialRampToValueAtTime(.0001,t+dur); let n=osc; if(o.lp){const lp=c.createBiquadFilter(); lp.type="lowpass"; lp.frequency.value=o.lp; osc.connect(lp); n=lp;} n.connect(g); g.connect(master); fin(osc, n!==osc?n:null, g); osc.start(t); osc.stop(t+dur+.02); }
    function meow(p=1,delay=0){ const c=ensure(); if(!c) return; const t=c.currentTime+delay, d=.42; const osc=c.createOscillator(), g=c.createGain(), bp=c.createBiquadFilter(), vib=c.createOscillator(), vg=c.createGain(); osc.type="sawtooth"; bp.type="bandpass"; bp.Q.value=2.2; osc.frequency.setValueAtTime(520*p,t); osc.frequency.linearRampToValueAtTime(820*p,t+.12); osc.frequency.linearRampToValueAtTime(600*p,t+d); bp.frequency.setValueAtTime(900,t); bp.frequency.linearRampToValueAtTime(2200,t+.12); bp.frequency.linearRampToValueAtTime(1000,t+d); vib.frequency.value=7; vg.gain.value=14*p; vib.connect(vg); vg.connect(osc.frequency); g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(.55,t+.05); g.gain.setValueAtTime(.5,t+.25); g.gain.exponentialRampToValueAtTime(.0001,t+d); osc.connect(bp); bp.connect(g); g.connect(master); fin(osc, bp, g); fin(vib, vg); osc.start(t); vib.start(t); osc.stop(t+d+.05); vib.stop(t+d+.05); }
    // ---------- 鍵盤按鍵聲音：每種風格先「錄」成幾段聲音（OfflineAudioContext），打字時直接播，手機比較不會卡 ----------
    function kOsc(c,out,t,o){ const g=c.createGain(), s=c.createOscillator(); s.type=o.type||"sine"; s.frequency.setValueAtTime(o.f,t); if(o.to) s.frequency.exponentialRampToValueAtTime(o.to,t+(o.tt||o.dur)); const v=o.vol??.5, a=o.att||.002; g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(v,t+a); g.gain.exponentialRampToValueAtTime(.0001,t+o.dur); let n=s; if(o.lp){ const f=c.createBiquadFilter(); f.type="lowpass"; f.frequency.value=o.lp; n.connect(f); n=f; } n.connect(g); g.connect(out); s.start(t); s.stop(t+o.dur+.02); }
    function kNoise(c,out,t,o){ const len=Math.max(1,Math.floor(c.sampleRate*o.dur)), buf=c.createBuffer(1,len,c.sampleRate), d=buf.getChannelData(0); for(let i=0;i<len;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/len,o.decay||3); const s=c.createBufferSource(); s.buffer=buf; let n=s; for(const [ty,fq] of [["lowpass",o.lp],["highpass",o.hp],["bandpass",o.bp]]) if(fq){ const f=c.createBiquadFilter(); f.type=ty; f.frequency.value=fq; if(ty==="bandpass") f.Q.value=o.q||1.2; n.connect(f); n=f; } const g=c.createGain(); g.gain.value=o.vol??.5; n.connect(g); g.connect(out); s.start(t); }
    const PENTA=[1046,1175,1318,1568,1760];
    // 真的鍵盤系列：每顆鍵音高差一點點，空白／選字是大鍵比較低
    const KPM={k0:1,k1:1.05,k2:.96,k3:1.09,sp:.6,del:.9,ent:.78};
    const kG=(c,o,v)=>{ const g=c.createGain(); g.gain.value=v; g.connect(o); return g; };
    // k0~k3 一般按鍵（四種音高輪流，聽起來不會一直同一聲）、sp 空白、del 刪除、ent 選字／確定
    const KB_SOUNDS={
      pop:{ n:"泡泡", fn(c,o,t,k){ const f={k0:880,k1:990,k2:1100,k3:1240,sp:620,del:520,ent:1320}[k]; kOsc(c,o,t,{f:f*1.5,to:f*.8,dur:.07,vol:.55,tt:.05}); if(k==="ent") kOsc(c,o,t+.06,{f:f*1.9,to:f*1.2,dur:.08,vol:.4}); } },
      type:{ n:"打字機", fn(c,o,t,k){ if(k==="ent"){ kOsc(c,o,t,{f:2093,dur:.5,vol:.32,type:"triangle"}); kOsc(c,o,t,{f:4186,dur:.25,vol:.1}); return; } const hv=k==="sp"; kNoise(c,o,t,{dur:.025,bp:hv?1800:3200+(+k.slice(1)||0)*200,q:1.5,vol:.9}); kOsc(c,o,t,{f:hv?130:180,dur:.05,vol:.45,type:"triangle"}); if(k==="del") kNoise(c,o,t+.03,{dur:.03,bp:1500,vol:.5}); } },
      mech:{ n:"機械鍵盤", fn(c,o,t,k){ const lo=k==="sp"||k==="ent"; kNoise(c,o,t,{dur:.012,hp:4000,vol:.55}); kNoise(c,o,t+.004,{dur:lo?.06:.04,lp:lo?700:1100+(+k.slice(1)||0)*120,vol:1,decay:4}); kOsc(c,o,t+.004,{f:lo?95:150,dur:lo?.07:.045,vol:.5}); } },
      wood:{ n:"木琴", fn(c,o,t,k){ const f={k0:523,k1:587,k2:659,k3:784,sp:392,del:330,ent:880}[k]; kOsc(c,o,t,{f,dur:.28,vol:.6}); kOsc(c,o,t,{f:f*4,dur:.06,vol:.22}); if(k==="ent") kOsc(c,o,t+.08,{f:f*1.5,dur:.3,vol:.45}); } },
      piano:{ n:"鋼琴", fn(c,o,t,k){ const f={k0:523,k1:659,k2:784,k3:880,sp:392,del:349,ent:1047}[k]; for(const [m,v] of [[1,.45],[2,.16],[3,.08]]) kOsc(c,o,t,{f:f*m,dur:.5/m+.15,vol:v,type:m===1?"triangle":"sine",att:.004}); if(k==="ent"){ kOsc(c,o,t+.06,{f:f*1.26,dur:.45,vol:.3,type:"triangle"}); kOsc(c,o,t+.12,{f:f*1.5,dur:.45,vol:.3,type:"triangle"}); } } },
      bell:{ n:"小鈴鐺", fn(c,o,t,k){ const f={k0:2349,k1:2637,k2:2793,k3:3136,sp:1760,del:1568,ent:3520}[k]; kOsc(c,o,t,{f,dur:.32,vol:.32}); kOsc(c,o,t,{f:f*2.76,dur:.12,vol:.12}); if(k==="ent") kOsc(c,o,t+.09,{f:f*1.25,dur:.35,vol:.28}); } },
      drop:{ n:"水滴", fn(c,o,t,k){ const f={k0:500,k1:560,k2:630,k3:700,sp:380,del:300,ent:760}[k]; kOsc(c,o,t,{f,to:f*2.6,dur:.09,tt:.05,vol:.6}); if(k==="ent") kOsc(c,o,t+.08,{f:f*1.3,to:f*3,dur:.09,tt:.05,vol:.45}); } },
      meow:{ n:"小貓喵", sample:"sounds/meow.mp3?v=1", sGain:.4, fn(c,o,t,k){ const p={k0:1,k1:1.08,k2:1.16,k3:1.24,sp:.85,del:.75,ent:1.3}[k], d=k==="ent"?.2:.11; const s=c.createOscillator(), g=c.createGain(), bp=c.createBiquadFilter(); s.type="sawtooth"; bp.type="bandpass"; bp.Q.value=2.5; s.frequency.setValueAtTime(700*p,t); s.frequency.linearRampToValueAtTime(1050*p,t+d*.35); s.frequency.linearRampToValueAtTime(820*p,t+d); bp.frequency.setValueAtTime(1500,t); bp.frequency.linearRampToValueAtTime(2600,t+d*.35); bp.frequency.linearRampToValueAtTime(1600,t+d); g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(.7,t+.015); g.gain.exponentialRampToValueAtTime(.0001,t+d); s.connect(bp); bp.connect(g); g.connect(o); s.start(t); s.stop(t+d+.02); } },
      game:{ n:"電玩", fn(c,o,t,k){ const f={k0:PENTA[0],k1:PENTA[1],k2:PENTA[2],k3:PENTA[3],sp:784,del:520,ent:PENTA[4]}[k]; if(k==="del"){ kOsc(c,o,t,{f,to:300,dur:.05,vol:.5,type:"square",lp:2000}); return; } kOsc(c,o,t,{f,dur:.035,vol:.5,type:"square",lp:4000}); kOsc(c,o,t+.01,{f:f*2,dur:.02,vol:.2,type:"triangle"}); if(k==="ent") kOsc(c,o,t+.05,{f:f*1.5,dur:.06,vol:.4,type:"square",lp:4000}); } },
      soft:{ n:"輕輕的", fn(c,o,t,k){ kNoise(c,o,t,{dur:k==="sp"?.03:.018,lp:k==="sp"?900:1600,vol:.7,decay:5}); if(k==="ent") kOsc(c,o,t+.02,{f:1320,dur:.08,vol:.15}); } },
      // ↓ 11/22 加的「真的鍵盤」系列（按下＋放開兩聲都錄在一起；G 是讓大小跟上面那些差不多）
      paw:{ n:"軟Q肉球", nw:"2026-11-29", fn(c,o,t,k){ const f={k0:300,k1:330,k2:360,k3:390,sp:220,del:190,ent:420}[k]; kOsc(c,o,t,{f,to:f*.55,dur:.07,tt:.06,vol:.55,att:.006}); kNoise(c,o,t,{dur:.035,lp:700,vol:.35,decay:4}); if(k==="ent") kOsc(c,o,t+.08,{f:f*1.3,to:f*.7,dur:.07,vol:.4,att:.006}); } },
      jelly:{ n:"果凍", nw:"2026-11-29", fn(c,o,t,k){ const f={k0:330,k1:370,k2:415,k3:466,sp:262,del:220,ent:523}[k]; kOsc(c,o,t,{f,to:f*1.6,dur:.05,tt:.04,vol:.45}); kOsc(c,o,t+.045,{f:f*1.5,to:f*.95,dur:.06,tt:.05,vol:.35}); kOsc(c,o,t+.1,{f:f*1.05,to:f*1.25,dur:.06,tt:.05,vol:.18}); } },
      bird:{ n:"啾啾小鳥", nw:"2026-11-29", fn(c,o,t,k){ const f={k0:2600,k1:2800,k2:3000,k3:3200,sp:2200,del:3400,ent:2900}[k]; if(k==="del"){ kOsc(c,o,t,{f,to:f*.6,dur:.06,vol:.28}); return; } kOsc(c,o,t,{f,to:f*1.5,dur:.045,tt:.035,vol:.28}); if(k==="ent"||k==="sp"){ kOsc(c,o,t+.07,{f:f*1.1,to:f*1.7,dur:.05,tt:.04,vol:.24}); } if(k==="ent") kOsc(c,o,t+.14,{f:f*1.2,to:f*1.8,dur:.06,tt:.05,vol:.22}); } },
      fizz:{ n:"氣泡水", nw:"2026-11-29", fn(c,o,t,k){ kNoise(c,o,t,{dur:k==="sp"?.14:.08,hp:5200,vol:.22,decay:2}); const f={k0:1400,k1:1600,k2:1800,k3:2000,sp:1200,del:1000,ent:2200}[k]; kOsc(c,o,t+.01,{f,to:f*2.2,dur:.035,tt:.03,vol:.3}); kOsc(c,o,t+.045,{f:f*1.4,to:f*2.8,dur:.03,tt:.025,vol:.2}); if(k==="ent") kOsc(c,o,t+.08,{f:f*1.7,to:f*3,dur:.03,tt:.025,vol:.2}); } },
      rain:{ n:"雨滴", nw:"2026-11-29", fn(c,o,t,k){ const f={k0:1900,k1:2150,k2:2400,k3:2650,sp:1500,del:1300,ent:2900}[k]; kNoise(c,o,t,{dur:.012,hp:3000,vol:.3,decay:4}); kOsc(c,o,t,{f,to:f*1.35,dur:.04,tt:.03,vol:.14}); kNoise(c,o,t+.004,{dur:.06,bp:900,q:1,vol:.06,decay:3}); if(k==="ent") kOsc(c,o,t+.07,{f:f*1.2,to:f*1.6,dur:.05,tt:.04,vol:.12}); } },
      musicbox:{ n:"八音盒", nw:"2026-11-29", len:.75, fn(c,o,t,k){ const f={k0:1047,k1:1175,k2:1319,k3:1568,sp:784,del:698,ent:2093}[k]; kOsc(c,o,t,{f,dur:.6,vol:.28}); kOsc(c,o,t,{f:f*3,dur:.07,vol:.08}); kNoise(c,o,t,{dur:.006,hp:6000,vol:.15,decay:5}); if(k==="ent"){ kOsc(c,o,t+.09,{f:f*1.26,dur:.5,vol:.2}); kOsc(c,o,t+.18,{f:f*1.5,dur:.45,vol:.18}); } } },
      harp:{ n:"豎琴", nw:"2026-11-29", len:.75, fn(c,o,t,k){ const f={k0:523,k1:587,k2:659,k3:784,sp:392,del:349,ent:880}[k]; kOsc(c,o,t,{f,dur:.65,vol:.38,type:"triangle",att:.003}); kOsc(c,o,t,{f:f*2,dur:.35,vol:.1,att:.003}); if(k==="ent") for(const [i,m] of [[1,1.26],[2,1.5],[3,2]]) kOsc(c,o,t+i*.06,{f:f*m,dur:.45,vol:.24,type:"triangle",att:.003}); } },
      guitar:{ n:"吉他", nw:"2026-11-29", len:.75, fn(c,o,t,k){ const f={k0:196,k1:220,k2:247,k3:294,sp:165,del:147,ent:196}[k]; kNoise(c,o,t,{dur:.012,bp:f*8,q:2,vol:.25,decay:4}); kOsc(c,o,t,{f,dur:.5,vol:.36,type:"sawtooth",lp:1500,att:.003}); kOsc(c,o,t,{f:f*2,dur:.3,vol:.16,type:"triangle",att:.003}); if(k==="ent") for(const [i,m] of [[1,1.26],[2,1.5],[3,2]]) kOsc(c,o,t+i*.025,{f:f*m,dur:.5,vol:.24,type:"sawtooth",lp:1600,att:.003}); } },
      kalimba:{ n:"拇指琴", nw:"2026-11-29", len:.75, fn(c,o,t,k){ const f={k0:784,k1:880,k2:1047,k3:1175,sp:587,del:523,ent:1319}[k]; kOsc(c,o,t,{f,dur:.5,vol:.36}); kOsc(c,o,t,{f:f*5.9,dur:.04,vol:.06}); kNoise(c,o,t,{dur:.015,bp:f,q:8,vol:.2,decay:4}); if(k==="ent") kOsc(c,o,t+.1,{f:f*1.5,dur:.45,vol:.28}); } },
      coin:{ n:"金幣", nw:"2026-11-29", len:.5, fn(c,o,t,k){ const f={k0:988,k1:1047,k2:1109,k3:1175,sp:784,del:659,ent:988}[k]; if(k==="del"){ kOsc(c,o,t,{f,to:f*.5,dur:.07,vol:.30,type:"square",lp:3000}); return; } if(k==="ent"){ kOsc(c,o,t,{f,dur:.06,vol:.30,type:"square",lp:4000}); kOsc(c,o,t+.06,{f:f*1.335,dur:.3,vol:.30,type:"square",lp:4000}); return; } kOsc(c,o,t,{f:f*1.335,dur:.05,vol:.3,type:"square",lp:3500}); } },
      laser:{ n:"雷射", nw:"2026-11-29", fn(c,o,t,k){ const f={k0:1800,k1:2000,k2:2200,k3:2400,sp:1400,del:900,ent:2600}[k]; if(k==="del"){ kOsc(c,o,t,{f:300,to:1200,dur:.08,vol:.3,type:"square",lp:2500}); return; } kOsc(c,o,t,{f,to:f*.15,dur:.09,vol:.3,type:"square",lp:3000}); if(k==="ent") kOsc(c,o,t+.07,{f:f*1.2,to:f*.2,dur:.12,vol:.18,type:"square",lp:3000}); } },
      kBlue:{ n:"青軸", real:1, fn(c,o,t,k){ const m=KPM[k]; o=kG(c,o,3.5);
        kNoise(c,o,t,{dur:.008,bp:5600*m,q:4,vol:.55,decay:5}); kNoise(c,o,t+.012,{dur:.008,bp:4300*m,q:5,vol:.35,decay:5});
        kNoise(c,o,t+.012,{dur:.015,bp:2100*m,q:2,vol:.12}); kNoise(c,o,t+.07,{dur:.006,bp:5000*m,q:4,vol:.16,decay:5}); } },
      kRed:{ n:"紅軸", real:1, fn(c,o,t,k){ const m=KPM[k]; o=kG(c,o,4.2);
        kNoise(c,o,t,{dur:.03,bp:1150*m,q:5,vol:.55,decay:5}); kOsc(c,o,t,{f:620*m,to:420*m,dur:.03,vol:.1,att:.004});
        kNoise(c,o,t+.09,{dur:.015,bp:1400*m,q:4,vol:.1,decay:5}); } },
      kCream:{ n:"奶油軸", real:1, fn(c,o,t,k){ const m=KPM[k]; o=kG(c,o,3);
        kOsc(c,o,t,{f:330*m,to:230*m,dur:.05,vol:.15,att:.006}); kNoise(c,o,t,{dur:.03,lp:650*m,vol:.18,decay:5}); } },
      kLaptop:{ n:"筆電鍵盤", real:1, fn(c,o,t,k){ const m=KPM[k]; o=kG(c,o,5.8);
        kNoise(c,o,t,{dur:.007,bp:2900*m,q:2,vol:.35,decay:5}); kNoise(c,o,t+.04,{dur:.005,bp:3300*m,q:2,vol:.1,decay:5}); } },
      kSpring:{ n:"彈簧鍵盤", real:1, fn(c,o,t,k){ const m=KPM[k]; o=kG(c,o,3);
        kNoise(c,o,t,{dur:.02,bp:2600*m,q:3,vol:.45,decay:4}); kOsc(c,o,t,{f:2400*m,dur:.28,vol:.05}); kOsc(c,o,t,{f:3720*m,dur:.18,vol:.03});
        kNoise(c,o,t+.09,{dur:.012,bp:2900*m,q:3,vol:.2,decay:4}); kOsc(c,o,t+.09,{f:2400*m,dur:.15,vol:.025}); } },
      kSilent:{ n:"靜音鍵盤", real:1, fn(c,o,t,k){ const m=KPM[k]; o=kG(c,o,3.7);
        kNoise(c,o,t,{dur:.03,lp:420*m,vol:.35,decay:5}); } },
      kCeramic:{ n:"陶瓷鍵帽", real:1, fn(c,o,t,k){ const m=KPM[k]; o=kG(c,o,2.4);
        kOsc(c,o,t,{f:3150*m,dur:.1,vol:.14}); kOsc(c,o,t,{f:3150*m*2.71,dur:.04,vol:.05}); kNoise(c,o,t,{dur:.02,bp:3150*m,q:10,vol:.25,decay:5}); kOsc(c,o,t+.08,{f:3600*m,dur:.06,vol:.05}); } },
      kWood:{ n:"木頭鍵帽", real:1, fn(c,o,t,k){ const m=KPM[k]; o=kG(c,o,3.1);
        kNoise(c,o,t,{dur:.06,bp:760*m,q:9,vol:.6,decay:4}); kOsc(c,o,t,{f:760*m,to:700*m,dur:.05,vol:.12});
        kNoise(c,o,t,{dur:.015,bp:1650*m,q:6,vol:.18,decay:5}); kNoise(c,o,t+.09,{dur:.03,bp:900*m,q:8,vol:.15,decay:5}); } },
      kBrown:{ n:"茶軸", nw:"2026-11-29", real:1, fn(c,o,t,k){ const m=KPM[k]; o=kG(c,o,3.8);
        kNoise(c,o,t,{dur:.008,bp:2600*m,q:3,vol:.28,decay:5}); kNoise(c,o,t+.006,{dur:.03,bp:1250*m,q:4,vol:.45,decay:5}); kOsc(c,o,t+.006,{f:560*m,to:400*m,dur:.03,vol:.08,att:.004});
        kNoise(c,o,t+.085,{dur:.014,bp:1500*m,q:4,vol:.1,decay:5}); } },
      kThock:{ n:"低音軸", nw:"2026-11-29", real:1, fn(c,o,t,k){ const m=KPM[k]; o=kG(c,o,2.1);
        kNoise(c,o,t,{dur:.055,lp:420*m,vol:.6,decay:4}); kOsc(c,o,t,{f:150*m,to:105*m,dur:.07,vol:.28,att:.004}); kNoise(c,o,t,{dur:.012,bp:950*m,q:3,vol:.12,decay:5});
        kNoise(c,o,t+.09,{dur:.03,lp:500*m,vol:.18,decay:5}); } },
      kMetal:{ n:"金屬鍵帽", nw:"2026-11-29", real:1, fn(c,o,t,k){ const m=KPM[k]; o=kG(c,o,3.6);
        kNoise(c,o,t,{dur:.014,bp:4200*m,q:6,vol:.4,decay:5}); kOsc(c,o,t,{f:4200*m,dur:.16,vol:.05}); kOsc(c,o,t,{f:6750*m,dur:.08,vol:.03}); kNoise(c,o,t+.004,{dur:.025,lp:900*m,vol:.2,decay:5});
        kNoise(c,o,t+.08,{dur:.008,bp:4800*m,q:6,vol:.12,decay:5}); } },
      kGlass:{ n:"玻璃鍵帽", nw:"2026-11-29", real:1, fn(c,o,t,k){ const m=KPM[k]; o=kG(c,o,2.4);
        kOsc(c,o,t,{f:5200*m,dur:.07,vol:.1}); kOsc(c,o,t,{f:7900*m,dur:.035,vol:.04}); kNoise(c,o,t,{dur:.012,bp:5200*m,q:12,vol:.3,decay:5}); kNoise(c,o,t,{dur:.02,lp:1200*m,vol:.12,decay:5}); } },
      kOld:{ n:"古董打字機", nw:"2026-11-29", real:1, len:.75, fn(c,o,t,k){ const m=KPM[k]; o=kG(c,o,3.2);
        if(k==="ent"){ kOsc(c,o,t,{f:2093,dur:.55,vol:.16}); kOsc(c,o,t,{f:5650,dur:.15,vol:.04}); for(let i=0;i<7;i++) kNoise(c,o,t+.12+i*.035,{dur:.01,bp:2600-i*120,q:3,vol:.22-i*.02,decay:5}); return; }
        kNoise(c,o,t,{dur:.012,bp:2300*m,q:2,vol:.6,decay:5}); kNoise(c,o,t+.004,{dur:.05,lp:520*m,vol:.45,decay:4}); kOsc(c,o,t,{f:3900*m,dur:.12,vol:.03});
        kNoise(c,o,t+.06,{dur:.008,bp:3100*m,q:3,vol:.18,decay:5}); } },
      kMahjong:{ n:"麻將牌", nw:"2026-11-29", real:1, len:.5, fn(c,o,t,k){ const m=KPM[k]; o=kG(c,o,3.8);
        const clack=(tt,v,mm)=>{ kNoise(c,o,tt,{dur:.006,bp:3400*mm,q:6,vol:.7*v,decay:5}); kNoise(c,o,tt+.002,{dur:.02,bp:2500*mm,q:5,vol:.35*v,decay:5}); kOsc(c,o,tt,{f:2900*mm,to:2650*mm,dur:.035,vol:.08*v}); };
        clack(t,1,m); if(k==="ent"){ clack(t+.07,.7,m*1.06); clack(t+.11,.55,m*.95); clack(t+.17,.45,m*1.03); } else if(k==="sp") clack(t+.05,.5,m*1.04); } },
    };
    let kbGain=null; const kbBufs={}, kbBusy={};
    const kbStyle=()=>{ const s=store.get("mw_kbsfx"); if(s) return s; return store.get("mw_kbsnd")==="0" ? "off" : "pop"; };
    const kbVolOf=()=>({s:.45,m:1,l:1.8})[store.get("mw_kbvol")||"m"]||1;
    function kbOut(c){ if(!kbGain || kbGain.context!==c){ kbGain=c.createGain(); kbGain.connect(master); } kbGain.gain.value=1.6*kbVolOf(); return kbGain; }
    // 真的錄音做的聲音（sample）：先下載解碼，一般鍵用開頭那一小段、選字用整聲，音高用播放速度變化
    const kbSamp={};
    function kbSample(url){ if(!kbSamp[url]) kbSamp[url]=fetch(url).then(r=>r.arrayBuffer()).then(a=>new Promise((ok,no)=>{ try{ const p=ctx.decodeAudioData(a,ok,no); if(p&&p.then) p.then(ok,no); }catch(e){ no(e); } })); return kbSamp[url]; }
    const SAMP_RATE={k0:1,k1:1.06,k2:.95,k3:1.12,sp:.86,del:.8,ent:1.1};
    function kbRender(st){ if(kbBufs[st]||kbBusy[st]) return; const OAC=window.OfflineAudioContext||window.webkitOfflineAudioContext; if(!OAC||!ctx) return; kbBusy[st]=1; const S=KB_SOUNDS[st], sr=ctx.sampleRate, res={};
      const one=(k,len,draw)=>new Promise(ok=>{ try{ const oc=new OAC(1,len,sr); draw(oc); const p=oc.startRendering(); if(p&&p.then) p.then(b=>{res[k]=b;ok();},()=>ok()); else oc.oncomplete=e=>{res[k]=e.renderedBuffer;ok();}; }catch(e){ ok(); } });
      const KS=["k0","k1","k2","k3","sp","del","ent"];
      const job = S.sample
        ? kbSample(S.sample).then(full=>Promise.all(KS.map(k=>{ const r=SAMP_RATE[k], whole=k==="ent", dur=whole?full.duration:Math.min(full.duration,.27);
            return one(k, Math.ceil(sr*(dur/r+.02)), oc=>{ const src=oc.createBufferSource(); src.buffer=full; src.playbackRate.value=r; const g=oc.createGain(); const T=dur/r, v=S.sGain||1;
              g.gain.setValueAtTime(v,0); g.gain.setValueAtTime(v,Math.max(0,T-(whole?.1:.06))); g.gain.linearRampToValueAtTime(0,T); src.connect(g); g.connect(oc.destination); src.start(0, 0, dur); }); })))
        : Promise.all(KS.map(k=>one(k, Math.ceil(sr*(S.len||(st==="type"&&k==="ent"||st==="piano"?.75:.4))), oc=>S.fn(oc,oc.destination,0,k))));
      job.catch(()=>{}).then(()=>{ kbBusy[st]=0; if(Object.keys(res).length===7) kbBufs[st]=res; else if(S.sample) kbBusy[st]=0; }); }
    let kbLast=0;
    function kb(kind, style){ const st=style||kbStyle(); if(st==="off") return; const S=KB_SOUNDS[st]||KB_SOUNDS.pop, c=ensure(); if(!c) return;
      const k = kind==="del"?"del" : kind==="space"?"sp" : (kind==="pick"||kind==="enter")?"ent" : "k"+(kbLast=(kbLast+1+((Math.random()*2)|0))%4);
      const out=kbOut(c), b=kbBufs[st] && kbBufs[st][k];
      if(b){ const s=c.createBufferSource(); s.buffer=b; s.connect(out); fin(s); s.start(); return; }
      kbRender(st); try{ S.fn(c,out,c.currentTime,k); }catch(e){} }
    const N={C5:523,E5:659,G5:784,A5:880,C6:1047,E6:1319,G6:1568};
    return { tone, kb, kbStyle, KB_SOUNDS, audioCtx(){ return ensure(); }, get kbReady(){ return Object.keys(kbBufs); }, kbWarm(){ if(ensure()) kbRender(kbStyle()); }, get on(){return on}, toggle(){ on=!on; store.set("mw_sfx",on?"1":"0"); if(on) this.select(); return on; },
      tap(){ const f=900+Math.random()*300; tone(f,.06,{to:f*1.6,vol:.18,lp:3000}); },
      select(){ tone(N.E5,.07,{vol:.3}); tone(N.A5,.1,{vol:.3,delay:.07}); },
      match(){ [N.C5,N.E5,N.G5,N.C6].forEach((f,i)=>tone(f,.13,{vol:.32,delay:i*.09})); tone(N.E6,.25,{vol:.22,delay:.38,type:"triangle"}); tone(N.G6,.3,{vol:.18,delay:.46,type:"triangle"}); },
      miss(){ tone(392,.18,{to:330,vol:.3,type:"triangle"}); tone(330,.32,{to:220,vol:.3,type:"triangle",delay:.2}); },
      next(){ tone(440,.12,{to:1200,vol:.16,lp:2500}); },
      level(){ [N.G5,N.C6,N.E6,N.G6].forEach((f,i)=>tone(f,.16,{vol:.28,delay:i*.12})); meow(1.15,.6); },
      heart(){ tone(N.A5,.09,{vol:.28,type:"triangle"}); tone(N.E6,.16,{vol:.25,type:"triangle",delay:.09}); },
      // 貓爪拍拍：軟軟的「啪、啪、啪」再一聲喵（呼叫 ta 用）
      paw(n=3){ for(let i=0;i<n;i++){ tone(320-i*20,.07,{vol:.42,type:"sine",to:150,lp:900,delay:i*.38}); tone(1600,.03,{vol:.06,type:"triangle",delay:i*.38+.005}); } meow(1.15, n*.38+.05); },
      pawSend(){ tone(300,.07,{vol:.4,type:"sine",to:150,lp:900}); tone(N.A5,.08,{vol:.2,type:"triangle",delay:.08}); tone(N.E6,.12,{vol:.18,type:"triangle",delay:.15}); },
      msg(){ tone(N.E6,.08,{vol:.2,type:"triangle"}); tone(N.C6,.12,{vol:.2,type:"triangle",delay:.08}); },
      place(){ tone(220,.05,{vol:.35,type:"triangle"}); tone(160,.08,{vol:.25,type:"square",lp:800,delay:.02}); },
      key(p){ const base=[1046,1175,1318,1397,1568][(Math.random()*5)|0]*(p||1); tone(base,.035,{vol:.13,type:"square",lp:4000}); tone(base*2,.02,{vol:.05,type:"triangle",delay:.01}); },
      del(){ tone(520,.05,{to:300,vol:.12,type:"square",lp:2000}); },
      send(){ [N.G5,N.C6,N.E6].forEach((f,i)=>tone(f,.07,{vol:.2,delay:i*.05,type:"square",lp:3500})); tone(600,.25,{to:1800,vol:.08,type:"triangle",delay:.05}); },
      combo(){ [N.C6,N.E6,N.G6].forEach((f,i)=>tone(f,.08,{vol:.18,delay:i*.06,type:"triangle"})); },
      boom(big){ const c=ensure(); if(!c) return; const t=c.currentTime, d=big?.7:.45; const buf=c.createBuffer(1, c.sampleRate*d, c.sampleRate), ch=buf.getChannelData(0); for(let i=0;i<ch.length;i++) ch[i]=(Math.random()*2-1)*Math.pow(1-i/ch.length, 2.2); const src=c.createBufferSource(); src.buffer=buf; const lp=c.createBiquadFilter(); lp.type="lowpass"; lp.frequency.setValueAtTime(big?1800:1200,t); lp.frequency.exponentialRampToValueAtTime(120,t+d); const g=c.createGain(); g.gain.value=big?.9:.6; src.connect(lp); lp.connect(g); g.connect(master); src.start(t); tone(big?90:120,d*.8,{to:40,vol:.5,type:"sine"}); },
      shoot(){ tone(300,.18,{to:900,vol:.18,type:"sawtooth",lp:2000}); tone(180,.12,{to:80,vol:.3,type:"square",lp:600}); },
      hit(){ tone(160,.12,{to:70,vol:.4,type:"square",lp:900}); tone(900,.05,{vol:.15,type:"square",delay:.01}); },
      block(){ tone(1400,.06,{vol:.18,type:"square"}); tone(700,.1,{vol:.15,type:"triangle",delay:.03}); },
      charge(){ tone(300,.35,{to:1200,vol:.14,type:"triangle"}); },
      beep(hi){ tone(hi?1320:660,.09,{vol:.22,type:"square"}); },
      bang(){ this.boom(false); tone(1800,.04,{vol:.2,type:"square"}); },
      splash(){ const c=ensure(); if(!c) return; const t=c.currentTime; const buf=c.createBuffer(1,c.sampleRate*.4,c.sampleRate), ch=buf.getChannelData(0); for(let i=0;i<ch.length;i++) ch[i]=(Math.random()*2-1)*Math.pow(1-i/ch.length,1.5); const src=c.createBufferSource(); src.buffer=buf; const bp=c.createBiquadFilter(); bp.type="bandpass"; bp.frequency.value=1800; bp.Q.value=.8; const g=c.createGain(); g.gain.value=.35; src.connect(bp); bp.connect(g); g.connect(master); src.start(t); },
      jump(){ tone(420,.12,{to:900,vol:.16,type:"square",lp:2500}); },
      coin(){ tone(1568,.06,{vol:.16,type:"square"}); tone(2093,.12,{vol:.14,type:"square",delay:.06}); },
      meow(p){ meow(p||1); }, join(){ meow(1.05); tone(N.E6,.18,{vol:.15,type:"triangle",delay:.45}); } };
  })();

  // ---------- tap fx + haptics ----------
  const SPARK_COLS=['#f08aa0','#f6c45f','#7cc7a5','#8fc4e8','#c6a8f0','#ffb38a'];
  ICON.sq=["OO","OO"]; ICON.spark=[".O.","OOO",".O."];
  function pawSvg(){ const p=palOf(me.cat||"orange"); return icon("bigpaw",{F:p.Y,O:p.O,P:'#f7a7b8'}); }
  function tapFx(x,y){
    const L=document.createElement("div"); L.style.cssText=`position:fixed;left:${x}px;top:${y}px;width:0;height:0;pointer-events:none;z-index:70`;
    const paw=document.createElement("div"); const rot=(Math.random()*24-12).toFixed(0);
    paw.style.cssText="position:absolute;width:50px;height:50px;left:-25px;top:-25px;filter:drop-shadow(2px 2px 0 rgba(90,59,46,.25))"; paw.innerHTML=pawSvg(); L.appendChild(paw);
    paw.animate([{transform:`rotate(${rot}deg) scale(.2)`},{transform:`rotate(${rot}deg) scale(1.25)`,offset:.25},{transform:`rotate(${rot}deg) scale(.95)`,offset:.45},{transform:`rotate(${rot}deg) scale(1)`,opacity:1,offset:.7},{transform:`rotate(${rot}deg) scale(1) translateY(-6px)`,opacity:0}],{duration:700,easing:"steps(10,end)",fill:"forwards"});
    const ring=document.createElement("div"); ring.style.cssText="position:absolute;left:-6px;top:-6px;width:12px;height:12px;border:3px dashed #f08aa0"; L.appendChild(ring);
    ring.animate([{transform:"scale(.5)",opacity:.9},{transform:"scale(4.2) rotate(45deg)",opacity:0}],{duration:450,easing:"steps(6,end)",fill:"forwards"});
    for(let i=0;i<8;i++){ const a=(Math.PI*2*i/8)+Math.random()*.4, d=44+Math.random()*24; const s=document.createElement("div");
      const k=i%4===0?"heart":i%4===2?"star":(i%2?"spark":"sq"), sz=(k==="heart"||k==="star")?16:10;
      s.style.cssText=`position:absolute;width:${sz}px;height:${sz}px;left:${-sz/2}px;top:${-sz/2}px`;
      s.innerHTML=(k==="heart"||k==="star")?icon(k):icon(k,{O:SPARK_COLS[(Math.random()*6)|0]}); L.appendChild(s);
      const dx=Math.cos(a)*d, dy=Math.sin(a)*d;
      s.animate([{transform:`translate(${dx*.45}px,${dy*.45}px) scale(.4)`,opacity:0},{transform:`translate(${dx*.8}px,${dy*.8}px) scale(1.1)`,opacity:1,offset:.5},{transform:`translate(${dx}px,${dy+14}px) scale(.6)`,opacity:0}],{duration:650+Math.random()*200,easing:"steps(9,end)",fill:"forwards"}); }
    document.body.appendChild(L); setTimeout(()=>L.remove(),1000);
  }
  let hapLabel=null;
  function setupHaptic(){ try{ const inp=document.createElement("input"); inp.type="checkbox"; inp.setAttribute("switch",""); inp.id="hapSw"; const lab=document.createElement("label"); lab.htmlFor="hapSw"; const w=document.createElement("div"); w.setAttribute("aria-hidden","true"); w.style.cssText="position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none"; w.append(inp,lab); document.body.appendChild(w); hapLabel=lab; }catch(e){} }
  const kbPrefs = () => ({ preview: store.get("mw_kbpop")!=="0", altnum: store.get("mw_kbnum")!=="0", smart: store.get("mw_kbsmart")!=="0", hint: store.get("mw_kbhint")!=="0" });
  const kbSound = () => SFX.kbStyle()!=="off", kbVib = () => store.get("mw_kbvib")!=="0";
  function applyKbSize(){ document.body.dataset.kbsize = store.get("mw_kbsize") || "m"; applyKbLift(); }
  // 12/12：iPhone 的 Safari 下面有工具列，喵喵鍵盤最下面那排會被蓋住 → 鍵盤往上抬（自動：iPhone 用瀏覽器開時抬一點）
  const KB_LIFT = { "0":0, "1":30, "2":60 };
  function kbLiftAuto(){ const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform==="MacIntel" && navigator.maxTouchPoints>1);
    const sa = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone; return ios && !sa ? "1" : "0"; }
  function applyKbLift(){ const v = store.get("mw_kblift") || "auto"; document.body.style.setProperty("--kbLift", KB_LIFT[v === "auto" ? kbLiftAuto() : v] + "px");
    document.body.classList.toggle("iosWeb", kbLiftAuto() === "1"); }   // iPhone 用 Safari 開（不是加到主畫面）：下面選單抬高一點（12/13）
  function haptic(){ try{ if(typeof navigator.vibrate==="function"){ navigator.vibrate(12); return; } if(hapLabel) hapLabel.click(); }catch(e){} }
  function burst(){ for(let i=0;i<10;i++) setTimeout(()=>{ const d=document.createElement("div"); d.className="float"; d.innerHTML=icon(i%3===0?"fish":i%3===1?"heart":"star"); d.style.left=(8+Math.random()*80)+"vw"; d.style.top=(60+Math.random()*20)+"vh"; document.body.appendChild(d); setTimeout(()=>d.remove(),2300); }, i*80); }
  function floatSvg(svg, left){ const d=document.createElement("div"); d.className="float"; d.innerHTML=svg; d.style.left=(left??(20+Math.random()*60))+"%"; d.style.top="70%"; document.body.appendChild(d); setTimeout(()=>d.remove(),2300); }

  // ---------- shared game state (compare-and-swap) ----------
  async function getState(game){
    if(stateCache[game]) return stateCache[game];
    const r = await B.getState(game);
    if(r && (!stateCache[game] || r.version > stateCache[game].version)) stateCache[game] = { version:r.version, state:sfix(game, r.state) };
    return stateCache[game] || null;
  }
  const gameSave = async k => { const c = await getState(k); return c && c.state == null ? null : c; };   // 給遊戲用：整份壞掉就當作沒有存檔，遊戲會自己重新開一局
  function emitState(game){ (stateSubs[game]||[]).forEach(h=>{ try{ h(stateCache[game] ? clone(stateCache[game].state) : null); }catch(e){ console.error(e); } }); if(game==="moqi") renderMeter(); if(game==="notes") refreshTiles(); }
  let updErr = "";   // 最近一次 update 失敗的原因（"too_big"＝存檔超過 20KB、"net"＝連不上）
  async function update(game, fn){
    updErr = "";
    for(let i=0;i<6;i++){
      const cur = await getState(game);
      const ns = fn(clone(cur ? cur.state : null));
      if(ns===undefined) return null;
      let v;
      // 以前存檔失敗（太大、網路斷掉）會直接丟錯誤，畫面上什麼都不說、剛寫的東西也不見 → 改成回傳 null 並記下原因
      try{ v = await B.casState(game, cur ? cur.version : 0, ns); }
      catch(e){ const m = String((e && e.message) || e || "");
        if(/too_big/.test(m)){ updErr = "too_big"; return null; }
        if(i < 2){ await new Promise(r => setTimeout(r, 900 * (i + 1))); continue; }
        updErr = "net"; toast("連不上伺服器，這次沒有存到，等一下再試"); return null; }
      if(v){
        // 貓幣由伺服器檢查（超過上限會被扣回去），所以存完再讀一次伺服器上真正的樣子
        if(game==="pet"){ const real = await B.getState(game).catch(()=>null); if(real && real.version===v){ stateCache[game] = { version:v, state:real.state }; emitState(game);
            // 伺服器有每日上限：沒有全部入帳就要老實告訴玩家，不然會以為壞掉
            const c0 = Math.floor(+(cur && cur.state && cur.state.coins) || 0), want = Math.floor(+(ns && ns.coins) || 0) - c0, got = Math.floor(+(real.state && real.state.coins) || 0) - c0;
            if(want > 0 && got < want) setTimeout(() => toast(got <= 0 ? "今天的貓幣已經賺滿 1,500 個囉！<br>這次沒有入帳，半夜 12 點後就能繼續賺" : want > 100 && got === 100 ? "一場遊戲最多入帳 100 個貓幣，<br>這次入帳 100 個" : `今天的貓幣快賺滿了（每天最多 1,500 個）<br>這次只入帳 ${got} 個，半夜 12 點後重新計算`, 5200), 600);
            return real.state; } }
        if(!stateCache[game] || v > stateCache[game].version){ stateCache[game] = { version:v, state:ns }; emitState(game); } return ns; }
      const fresh = await B.getState(game), had = stateCache[game];
      // 別人剛好先改了：把新的進度也通知畫面（不然即時通知晚到時會被當成舊的丟掉，畫面就卡在舊的樣子）
      if(fresh){ stateCache[game] = { version:fresh.version, state:sfix(game, fresh.state) }; if(!had || fresh.version > had.version) emitState(game); } else delete stateCache[game];
    }
    toast("同步失敗，請再試一次"); return null;
  }
  function onState(game, h){ (stateSubs[game] = stateSubs[game]||[]).push(h); return ()=>{ stateSubs[game] = stateSubs[game].filter(x=>x!==h); }; }
  // 12/24 多存代碼（docs/translate.md 7-1），英文的手機才看得懂；沒給代碼的遊戲通知用 game.ping（誰＋哪個遊戲）
  async function notifyPartner(text, code, params){ const p=partner(); if(!p || isOnline(p.user_id)) return;
    let media = null; try{ const g = curGame ? curGame.id : ""; media = JSON.stringify(code ? { i: code, p: params || {} } : (g ? { i: "game.ping", p: { n: me.name || "", g } } : {})); if(media === "{}") media = null; }catch(e){}
    try{ const row=await B.send(text,"game",me.name,me.cat,media); addMessage(row); }catch(e){} }

  const ctx = { get me(){return me}, partner, isOnline, nameOf, catOf, players, sprite, icon, SFX, burst, toast, floatSvg, esc,
    lvHearts: () => { const s = stateCache.moqi && stateCache.moqi.state; return s ? (+s.hearts || 0) : 0; }, getState: g => gameSave(gk(g)), update: (g, fn) => { soloPlayed(g); return update(gk(g), fn); }, updErr: () => updErr, onState: (g, h) => onState(gk(g), h), notifyPartner, back: ()=>go("games") };
  ctx.rawGetState = gameSave; ctx.rawOnState = onState;
  // 只補還沒問過的（設定頁問過就不再問伺服器）
  ctx.myCats = async () => { try{ await Promise.all([MDG.ld ? 0 : mdgLoad(), SV.ok ? 0 : svLoad(), GIFT.ok ? 0 : giftLoad(), PC.ok ? 0 : pcLoad(), BD.ok ? 0 : bdLoad(), QS.ok ? 0 : qsLoad(), TY.ok ? 0 : tyLoad(), WT.ok ? 0 : wtLoad()].map(p => Promise.resolve(p).catch(() => {}))); }catch(e){} return ownedCats(); };
  // 用自己的名字在聊天室說一句話（例如轉盤結果「傳給 ta」）；成功回傳 true
  ctx.say = async (text, media) => { try{ const row = await B.send(String(text).slice(0, 500), "text", me.name, me.cat, media || undefined); addMessage(row); return true; }catch(e){ return false; } };
  ctx.allMembers = () => members.map(m => ({ uid: m.user_id, name: m.name, cat: m.cat }));   // 全部成員（家人模式也是全家，記帳分帳用）
  ctx.rpc = (fn, args) => B.rpc ? B.rpc(fn, args) : Promise.reject(new Error("no_rpc"));
  // 12/23 秘密遊戲（update_131）：伺服器只廣播「有更新」{t:"sg", g, id, v, room?}，遊戲自己再用 RPC 拿畫面
  const SGH = []; ctx.onSg = h => { SGH.push(h); return () => { const i = SGH.indexOf(h); if(i >= 0) SGH.splice(i, 1); }; }; ctx.roomId = () => null; ctx.mode = () => roomMode; ctx.pw = pw; ctx.isAdmin = () => isAdmin;
  // 站長測試模式：只改自己這支手機看到的畫面（家具、房間、龍舟賽道全部當作已解鎖），不會動到伺服器上的資料
  ctx.testAll = () => { try{ return isAdmin && localStorage.getItem("mw_testAll") === "1"; }catch(e){ return false; } }; ctx.isBusy = uid => isBusy(uid); Object.defineProperty(ctx, "backend", { get: () => B });
  // fast, unsaved messages between the two phones (real-time co-op games)
  const bcSubs = [];
  ctx.broadcast = p => { if(!B.bcast) return; const o = Object.assign({ from: me.uid }, p); if(isFam()){ const pp = partner(); if(pp) o.to = pp.user_id; } B.bcast(o); };
  ctx.onBroadcast = h => { bcSubs.push(h); return ()=>{ const i = bcSubs.indexOf(h); if(i>=0) bcSubs.splice(i,1); }; };
  // ---- 雙人遊戲的「呼叫 ta」貓爪按鈕 ----
  const PAW_SVG = `<svg viewBox="0 0 64 64" class="pawSvg"><ellipse cx="32" cy="42" rx="17" ry="14" fill="#fff4f6" stroke="#5a3b2e" stroke-width="3.5"/><ellipse cx="32" cy="43" rx="10" ry="8" fill="#f7a0b4"/>
    <ellipse cx="13" cy="26" rx="7" ry="8.5" fill="#fff4f6" stroke="#5a3b2e" stroke-width="3.5"/><ellipse cx="13" cy="27" rx="3.6" ry="4.4" fill="#f7a0b4"/>
    <ellipse cx="25" cy="15" rx="7" ry="8.5" fill="#fff4f6" stroke="#5a3b2e" stroke-width="3.5"/><ellipse cx="25" cy="16" rx="3.6" ry="4.4" fill="#f7a0b4"/>
    <ellipse cx="39" cy="15" rx="7" ry="8.5" fill="#fff4f6" stroke="#5a3b2e" stroke-width="3.5"/><ellipse cx="39" cy="16" rx="3.6" ry="4.4" fill="#f7a0b4"/>
    <ellipse cx="51" cy="26" rx="7" ry="8.5" fill="#fff4f6" stroke="#5a3b2e" stroke-width="3.5"/><ellipse cx="51" cy="27" rx="3.6" ry="4.4" fill="#f7a0b4"/></svg>`;
  const PAW_SKIP = ["notes","pet","stars","petdeco","petcatch","minikit"];
  const pawCallable = g => !!(partner() && g && !PAW_SKIP.includes(g.id) && (!g.solo || g.id === "bingo"));
  let pawLast = 0, pawGot = 0;
  async function pawCall(g){
    const p = partner(); if(!p) return;
    const wait = Math.ceil((pawLast + 20000 - Date.now())/1000);
    if(wait > 0){ toast(`剛剛拍過了，${wait} 秒後可以再拍一次`); return; }
    pawLast = Date.now();
    const b = $("bPaw"); if(b){ b.classList.remove("tap"); void b.offsetWidth; b.classList.add("tap"); }
    SFX.pawSend(); if(navigator.vibrate) try{ navigator.vibrate(30); }catch(e){}
    ctx.broadcast({ g:"paw", game: g.id });
    if(isOnline(p.user_id)) toast(`拍拍 ${esc(p.name)} 了，叫 ta 快來玩「${esc(g.name)}」！`);
    else { notifyPartner(`${me.name} 在「${g.name}」呼叫你，快來一起玩！`, "game.call", { n: me.name || "", g: g.id }); toast(`${esc(p.name)} 現在不在線上，已經傳通知給 ta 了`); }
  }
  ctx.onBroadcast(p=>{
    if(!p || p.g !== "paw" || p.from === me.uid) return;
    if(document.body.classList.contains("locked")) return;
    const pp = partner(); if(!pp || p.from !== pp.user_id) return;            // 只接受另一半的拍拍
    if(Date.now() - pawGot < 15000) return; pawGot = Date.now();             // 就算對方改程式狂按，15 秒內也只會跳一次
    const g = games.find(x=>x.id === p.game); if(!g || ((g.wip || g.owner) && !isAdmin)) return;
    document.querySelectorAll(".pawPop").forEach(x=>x.remove());
    const here = curGame && curGame.id === g.id && route === "game";
    const d = document.createElement("div"); d.className = "pawPop";
    d.innerHTML = `<div class="pawHits">${[0,1,2].map(i=>`<span style="--i:${i}">${PAW_SVG}</span>`).join("")}</div>
      <div class="pawCard">${sprite(catOf(p.from),"happy")}<div><b>${esc(nameOf(p.from))} 拍拍你！</b><small>${here ? "ta 在等你一起玩喔" : `在「${esc(g.name)}」等你一起玩`}</small></div>
      ${here ? `<button class="btn sub" data-x>好！</button>` : `<button class="btn" data-go>去玩</button><button class="btn sub" data-x>等等</button>`}</div>`;
    document.body.appendChild(d); SFX.paw(); if(navigator.vibrate) try{ navigator.vibrate([40,340,40,340,40]); }catch(e){}
    const close = ()=>d.remove(); const tm = setTimeout(close, 9000);
    d.querySelectorAll("[data-x]").forEach(b=>b.addEventListener("click", ()=>{ clearTimeout(tm); close(); }));
    const gb = d.querySelector("[data-go]"); if(gb) gb.addEventListener("click", ()=>{ clearTimeout(tm); close(); go("game-" + g.id); });
  });
  // 12/26 電腦有實體鍵盤：預設直接打，喵喵鍵盤不自己跳出來（會蓋掉畫面 6 成），要用再按框框旁邊的鍵盤圖示；電腦和手機分開記
  const onPC = () => !!(window.matchMedia && matchMedia("(hover:hover) and (pointer:fine)").matches);
  const sysKbOn = () => onPC() ? store.get("mw_sysKbPc") !== "0" : store.get("mw_sysKb") === "1";
  const sysKbSet = on => store.set(onPC() ? "mw_sysKbPc" : "mw_sysKb", on ? "1" : "0");
  ctx.keyboard = (host, o) => IME.mount(host, Object.assign({ dictUrl:"zhuyin.txt", prefs: kbPrefs, settings: kbQuickSettings, haptic: ()=>{ if(kbVib()) haptic(); }, anim: ()=>store.get("mw_anim")||"jelly", art: kbArt(), phrases: QK[MI().qk], kaomoji: window.KAOMOJI, mascot: sprite(me.cat||"orange","loaf"),
    fx: (k)=>SFX.kb(k) }, o));

  // ---------- header ----------
  let lastHdr="", wasOnline=null;
  // 家人模式：最上面一次排出全家的貓（不用選一個人）
  let lastFamTop = "";
  function famTopRender(){
    const box = $("famTop"), duo = document.querySelector("#top .duo");
    if(!isFam()){ if(box) box.remove(); if(duo) duo.hidden = false; lastFamTop = ""; return; }
    const list = [{ user_id: me.uid, name: me.name || "我", cat: me.cat || "orange", me: true }].concat(others());
    const k = (xmOn() ? "x" : "") + list.map(m => m.user_id + m.cat + m.name + (m.me || isOnline(m.user_id)) + (moodOf(m.user_id) || [""])[2]).join("|");
    if(duo) duo.hidden = true;
    let b = box; if(!b){ b = document.createElement("div"); b.id = "famTop"; document.getElementById("top").prepend(b); }
    if(k === lastFamTop) return; lastFamTop = k;
    b.className = "famTop n" + list.length;
    b.innerHTML = list.map((m, i) => { const on = m.me || isOnline(m.user_id), md = moodOf(m.user_id);
      return `<div class="ftW"><div class="ftC ${i % 2 ? "bob2" : "bob"}" data-ft="${i}">${xmSprite(m.cat || "white", moodFace(m.user_id, on ? "normal" : "curl"))}</div><div class="ftN">${esc(m.me ? (me.name || "我") : m.name)}</div><div class="ftS${on ? " on" : ""}">${m.me ? "● 你" : on ? "● 在線" : "○ 睡著了"}${md ? " " + md[2] : ""}</div></div>`; }).join("")
      + (list.length < FAM_MAX ? "" : "");
    // 乞丐貓在家人模式最上面也會動、換裝
    if(window.PoorCat) list.forEach((m, i) => { const el = b.querySelector(`[data-ft="${i}"]`), c = m.cat || "white"; if(el && Pix.isPc(c)){ el.classList.remove("bob", "bob2"); el.innerHTML = ""; PoorCat.live(el, c, Object.assign({ quiet: true, noTap: true, face: moodFace(m.user_id, (m.me || isOnline(m.user_id)) ? "normal" : "curl") }, xmLive(c))); } });
  }
  function renderHeader(){
    famTopRender();
    { const mh = $("midHeart"), mi = MI().mid || "heart"; if(mh && mh.dataset.m !== mi){ mh.dataset.m = mi; mh.innerHTML = icon(mi); } }
    const p = partner(); const here = p && isOnline(p.user_id);
    // 12/21 一直閃：以前任何一邊變了（對方上線／離線）兩隻貓都整個重畫；現在每隻貓只有自己的樣子變了才重畫
    const fMe = moodFace(me.uid,"normal"), fTh = p ? moodFace(p.user_id, here?"normal":"curl") : "normal", xo = xmOn()?"x":"";
    const kMe = xo+(me.cat||"orange")+fMe, kTh = p ? xo+p.cat+fTh+(isFam() && others().length > 1) : "-";
    if(kMe+"|"+kTh!==lastHdr){ const [oMe,oTh] = lastHdr.split("|"); lastHdr=kMe+"|"+kTh;
      const put = (el, c, f, o) => { if(window.PoorCat && Pix.isPc(c)) PoorCat.live(el, c, Object.assign({ quiet: true, noTap: o, face: f }, xmLive(c))); else { el._pc = null; el.innerHTML = xmSprite(c, f); } };
      if(kMe !== oMe) put($("catMe"), me.cat||"orange", fMe);
      if(kTh !== oTh){ if(p) put($("catThem"), p.cat, fTh, isFam() && others().length > 1); else { $("catThem")._pc = null; $("catThem").innerHTML = sprite("white","normal",{soft:true}); } }
    }
    $("nmMe").textContent = me.name||"我";
    $("nmThem").textContent = p ? p.name : "???";
    const fm = isFam() && others().length > 1, wt = $("catThem").parentNode; wt.classList.toggle("famPick", fm);
    let fb = wt.querySelector(".famN"); if(fm){ if(!fb){ fb = document.createElement("span"); fb.className = "famN"; wt.appendChild(fb); } fb.textContent = `換人 ${others().length}`; } else if(fb) fb.remove();
    if(!wt.dataset.fam){ wt.dataset.fam = "1"; wt.addEventListener("click", ()=>{ if(isFam() && others().length > 1){ SFX.tap(); famPick(); } }); }
    const pm = p && moodOf(p.user_id), mm = moodOf(me.uid);
    const st=$("stThem"); const ps = p && statusOf(p.user_id);
    st.textContent = (!p ? "還沒加入" : ps && ps.def[0]!=="free" ? (here?"● ":"○ ")+ps.def[2]+ps.def[1] : here ? "● 在線" : "○ 睡著了") + (pm ? " "+pm[2] : ""); st.className = "st"+(here?" on":"");
    const sm = document.querySelector("#top .who .st:not(#stThem)"); if(sm) sm.textContent = "● 你" + (mm ? " "+mm[2] : "");
    if(p){ if(wasOnline===false && here){ SFX.join(); toast(`${sprite(p.cat,"wave")} ${esc(p.name)} 上線了！`); } wasOnline = !!here; }
  }

  // ---------- hub ----------
  const LV_C=[[0,"Lv1 陌生小貓"],[3,"Lv2 開始蹭蹭"],[8,"Lv3 心有靈喵"],[15,"Lv4 默契滿喵"],[25,"Lv5 靈魂貓伴"],[40,"Lv6 宇宙第一喵情侶"]];
  const LV_B=[[0,"Lv1 剛認識的貓"],[3,"Lv2 一起喝珍奶"],[8,"Lv3 心有靈喵"],[15,"Lv4 默契滿喵"],[25,"Lv5 靈魂姊妹喵"],[40,"Lv6 宇宙第一喵閨蜜"]];
  const LV_S=[[0,"Lv1 一個人的小窩"],[3,"Lv2 自得其樂"],[8,"Lv3 慢活小貓"],[15,"Lv4 生活達人喵"],[25,"Lv5 自在靈魂喵"],[40,"Lv6 宇宙第一喵獨行俠"]];
  const LV_F=[[0,"Lv1 剛搬進來的貓"],[3,"Lv2 一起吃晚餐"],[8,"Lv3 心有靈喵"],[15,"Lv4 默契滿喵"],[25,"Lv5 溫暖貓窩"],[40,"Lv6 宇宙第一喵家庭"]];
  const LV_M=[[0,"Lv1 點頭之交喵"],[3,"Lv2 一起打電動"],[8,"Lv3 心有靈喵"],[15,"Lv4 默契滿喵"],[25,"Lv5 換帖兄弟喵"],[40,"Lv6 宇宙第一喵兄弟"]];
  // 親密等級沒有上限：Lv6 之後每升一級要多 5 條小魚乾（Lv7 60、Lv8 85、Lv9 115、Lv10 150…）
  const lvNeed = n => n <= 6 ? LV_C[n-1][0] : 40 + 15*(n-6) + 5*(n-6)*(n-5)/2;   // 直接算，等級很高也不會變慢
  function lvName(n){
    const LV = roomMode==="bro" ? LV_M : roomMode==="bestie" ? LV_B : roomMode==="family" ? LV_F : roomMode==="solo" ? LV_S : LV_C;
    if(n <= 6) return LV[n-1][1];
    const who = roomMode==="bro" ? "兄弟" : roomMode==="bestie" ? "閨蜜" : roomMode==="family" ? "一家人" : roomMode==="solo" ? "獨行俠" : "情侶";
    return `Lv${n} ${(["銀河","流星","彩虹","永恆"][n-7] || "傳說")}喵${who}`;
  }
  function lvOf(h){ let n = 1; while(h >= lvNeed(n+1) && n < 9999) n++; return n; }
  function lvInfo(h){ const n = lvOf(h); return { n, name:lvName(n), cur:lvNeed(n), next:lvNeed(n+1), nextName:lvName(n+1) }; }
  ctx.lvInfo = lvInfo; ctx.lvRank = () => lvRank();
  // ---- 稱號徽章：越高等越華麗；Lv7 起有小翅膀（小天使／小惡魔，兩個人一起選）----
  let roomWing = "angel", roomWc = "gold", roomDc = "red";
  // ---- 顯示的稱號（12/18 Trotter 建議）：可以選已經解鎖的舊稱號，0＝跟著等級自動換；Lv 數字照樣顯示真正的等級（站長選 A 方案）----
  // 1～11 每級長得不一樣，12～39 都跟 11 一樣（傳說喵），40 起是大翅膀
  let roomTl = 0;
  const validTl = v => { v = v | 0; return v >= 40 ? 40 : v >= 11 ? 11 : v >= 1 ? v : 0; };
  const tlOpts = n => { const a = []; for(let i = 1; i <= Math.min(n, 11); i++) a.push(i); if(n >= 40) a.push(40); return a; };
  // ---- Lv40 起的熾天使翅膀（站長給的參考圖描成像素），五種顏色可以選，兩個人一起換 ----
  const S40 = ["..................................................................WW.", ".................................................................LOOM", "...............................................................WWOMOM", "...............................................................OOMMOM", "...........................................................LLOODLMOM.", "..........................................................WOOMOLLDOMW", "........................................................WWOWWOLLDOLWO", "......................................................MMOOWMDMMDOMOOD", "....................................................MLOOWWLOMMDODOMMD", "..................................................MLOOLWWLOMDDODMMMOO", "................................................DDDDLWWWMDDDDDDODOODD", "..............................................DDDDLWWWWMODDDDWMOOOOOO", "............................................DDDDLWWWWLMDDDLWLMODDMMMD", "..........................................OOMLWWWWWWLMLLWWWDODMMMMDOD", ".......................................LOOMLLWWWWWWWWLWWWLDOMMLMMOOOO", "....................................OOOOMLLWWWWWWDDWWWWWMODMMOODOOMMM", "........................OOD....OOOOOMWWWWWWWWWWMDMMWWWMOODDDDLWOMLMDO", ".......................OMODOOOOMLWWWWWWWWWWWWWLLMMWWWMMMWWWWWWOLLDOOL", "......................OMWOODLWWWWWWWWLODWWWWWWWMWWWWWWWWWWWMOOMLOOODO", "......................DLMMLLWWWWWWLLDDMDDDDOMMMWWWWWWWWWWMOODMOOODMMM", ".....................OMWLWWWWWWWWLDDMLWWWWMOLWWWWWWWWWLMOODDDDLLLMMMO", ".....................OLWWWWWWWWWLMMLWWWWWOOWWWWWWWWWMDOODDMMLMMLLMOOD", "....................LOLWWWWWWWWWWWWWWWWOOODLWWWWWWWWWWMMMMOODMMDOODL.", "....................OMWWWWWWWWWWWWWWMMDMMLMOOLWWWWWWWWWWWWWWMDOOOOMMM", "....................OLWWWWWWWWWWWWWWWWWWWWWWMOLWWWWWWWWWWWLLLLMODDOOO", "...................DDWWWWWWWWWWWWWWWLLLLMDDDDLWWWLMMMMMMDOOOOODMMMOOO", "...................OMWWWWWWWWWWWWWWWMDDDMMLMWWWWWLDDOOOODDDDOOOOOOMML", "..................WOMWWWWWWWWWWWWWWWWWWMDMWWWWWWWWWLDDDDLMLDOOMLWW...", "..................OLWWWWWLMDDMMLLLMMDDDDLWWWWWWWWWWWWWMDDDMMMMDODDL..", ".................LOLWWWWWWWWWLMMDMLLLLLWWWWWWWWWWWWWWWWWLMDDDDDDOODW.", ".................OMWWWWWWWWLMDODMLWWWWWWWWWWMDWWMMDDLWLLLWWWODOOODDW.", "................LDWWWWWWWWWWWLMDDLWWWWWWLLWWWLDLWWMMOOOOOOOOLMMMDO...", "................OMWWWWWWWWWLLMDMDDLWWWWWLLDDDDDLWWWWWLMMDODDDDOOOM...", "...............WOLWWWWWWWWWWWWWLMDDLWWWWWWWWWWWWWWWWWWWWWWOOOOM......", "...............OLWWWWWWWWLMMMLWLWLMDWWWWWWWWWWWMOOOOOOOOOOMLLDOLW....", "..............OLWWWWWWWWWWMDOOODODMWWWWLWLLWWWWWWLDDODDOOOODDDDOL....", ".............OMWWWWWWWWWMLWWMDDDLLWWWWWLMDDDDMMMMMMMOLDOODDDDDD......", ".............OWWWWWWWWWWWMDODDMDOMLMDLWWWWMDOOODDOODMLLMDOOM.........", "............OLWWWWWWWWWWWWWWWLMMDOMLMOOOMMLLODLLDDOOODDDDDOO.........", "...........OLWWWWWWWWWWWWWLLMMMMDDOOLMODDOOODMMLLDOODOOOOOO..........", "..........OMWWWWWWWWWWWWWWWWLMDDMOODOODMMMDOOODLLLMDO................", "........LOLWWWWWWWWWWWWLMMLWWLDOOMMOMDDDDDLMOWOOODLLMO...............", ".......OOLWWWWWWWWWWWWWWODMLLMMMDOOOMDOOMMODDO...OOOOO...............", ".....LOLWWWWWWWWWWWWWMLLLDOMDDOOOOOOODOLOOOODD.......................", "...WOOMWWWWWWWWWWWMLWWDOODMDDMDOOOODMOOWWOOO.........................", "...OLWWWWWWWWWWWDMWDOOOOMMMMDOOOOWWWWWOOOO...........................", "..LMWWWWWWWWWWWWWLOOMMMMMMDDMDOMWWWWMOMLLMO..........................", "WMOWWWWWWWLWWWLMWWWLMMMDDDOOOOODWWWLOLWWWWMO.........................", "LOLWWWMLWWMDWWWMMMMMDOOMDDDOOOOMWWMOLWWWWWWMO........................", "LOMWWWMDLWLDMWWLODOLLMOOOOOODMLWWDOLWWWWWWWWO........................", "LODMWWWMODWMOLMDMODDOOOOMLLLLWWMOMWWWWWWWWWWLO.......................", "LODDLWWLDODWOMDMOOOOOMMMWWWWWWDDMLWWLLWWWWWWWO.......................", "LODODMLLMDMODMMODOOLWWWWWWWWDODLWWWLOOLWWWWWWMO......................", ".WOLODOMMOMMMMOOOOMWWWWWWWDODMLWWWMDDOLWWWWWWLDO.....................", "..W.MODOODDDDLMDOODLWWWDOODDMLWWLDDDDDLWWWWWWWLO.....................", ".....OOOOODOOOOOOLODMOODMLLWWWMOODDDDLLWWWWWWWLMO....................", "......OOMLOOOOOOOOODDMMLWWWWLDDDDDDDDWLWWWWWWWWMD....................", ".......WWWWOOOOOOMMMLWWWWWLLMMMMMDDDDDLWWWWWWWWOMO...................", ".....MLOOOODMMLWWWWWWWLLLLMLLLLLLMMDDOLWWWWWWWWMOO...................", "....MOODLLWWWWWWWLLLLLLLLLLMLLLLLLMMDDLWWWWWWWWLDO...................", "...MOMWWWWWWWLLWWLLLMLMLLLMMMMMLLLMMDDWWWWWWWWWWDO...................", "...OMLLLLLLLLLLLLLMMLDMLLLMMMMMLLLMDDOWWWWWWWWWWLO...................", "...OMLLLLMLMMLDLMMMDMDMMMLMMLMMMMLMDDOWWWWWWWWMWWDD..................", "...ODMMMLDMMDLDMDDMOMDMDMLDMLMMMDLMDDDWWWWWWWWDWWMO..................", "...DODMMDDODMDMODODDDOMDMLDMLMMMDMMDDMWWWWWWWWOWWMOW.................", "....OODMDDDODOOOOOODDOMDDMDDMMDMDMDDDLWWWWWWWWOWWMMO.................", ".....ODDMODDOOOODODDDODDOMDDMMDDDDODDWWWWWWLWWOLWDLO.................", "......LDOOOOODDDDDDDDDODDDDDDDDDMODOLWWWWWWLWLODWOLOM................", "........OODDDDDLDMDMMDDDDODDOODDDODDWWWWWWWLWMOOWOMMO................", "..........ODDDMMLLMMDMMMDDDDDDDDODDWWWWWWWWLWMOOWOOLOW...............", "...........ODODMLDMDOODMDMMMMDDOODLWWWWWMWWLWODDMODMMO...............", "............OOODMDDDOODDMLLMMMDDOMWWWWWLMWWLWODDODDOMOL..............", ".............OODDDODOOOODMLMLMDDDWWWWWWLDWMMWODWMLLMOOOW.............", "...............DOOOOOWOODDMMMMDDLWWWWWWMLWOLODDWMMLLOLOW.............", "................OO.OL.OOODDMMDDDWWWWLWWOLWOLODLWWMLLOL...............", ".......................DOODDDODLWWWMWWMOWMOODMLWWMLMOL...............", "........................OODDDOMWWWWLWLDOWODDMMLWWLMMMOW..............", "........................OOODDDLWWLMLWLODODDLLMLWWLLMMOW..............", "........................OOOODDMWWMDWLDDMDMLWWMLWLLLMLOW..............", "........................MDOOODWWLDMWDODMMLWWWMLWLLMDLOW..............", ".........................LDOOMWMDDLLDDMMMMWWWMLWDLMOLOW..............", "..........................DODWMDODLDDLLWWMWWWMLWDLMOLOW..............", "...........................ODWDODDDOMLWWWMWWWMWWDLLODOW..............", "..........................DMWMDDMDDMLWWLMLWWWLWWDLLODOW..............", ".........................LDDDOMLLLMMWWWWMWWWWWWWOLLOOOW..............", ".........................DOODMLLLWWMWWWWMWWWWWWWOMLO.OW..............", ".........................MMLLLLLWWWMLMWWMWWWWWWWOMMO.................", "........................ODLWWLMLWLLWLMWMWLWMWWLLOMMO.................", "........................OMWWMDLWWLLWLWWMLLWMWWLDOMO..................", "........................OMWLMLLWWLMWLWWDMWWDWWDDOMO..................", ".......................DLWWDDLWWWLMLLWWMWWWMWWOOMOO..................", ".......................DLWMDMLWWWMDLWWWWWWMMWLOO.O...................", ".......................OLLDMLLLLWMMWWWWWWWDLWDO..W...................", "......................DDMDDLLLLLWLLWLWWLWWDWWO.......................", "......................ODDDLWLLLWWWLLWWWLWMDWLO.......................", "......................OODMLWLLLWWWLMWWLLWDDWMO.......................", "......................OOMLWWWLWWWLMMWWMWWOLLO........................", "......................ODMLWWWWWWWMDLLMMLMOLMO........................", "......................ODLLWWLLWWLDMWMDLLDOLDD........................", ".....................MDMLLWLLLWWMDLWDDWMOOMO.........................", ".....................OMLLWWMMWWLDMLMDMLDD.DD.........................", ".....................OMLWWLMMWLMDMMOOLMO..D..........................", "....................LOMLWWMMLWMDDMDOOLDO.............................", "....................OMMLWLDLWLDDMDDLODD..............................", "....................OMLLWMDLLMOODD.LOD...............................", "....................OMLWLDMWLDOOO....................................", "...................LOMLLDDMLDOM......................................", "...................OOLLLODLMDD.......................................", "...................ODWLMODMOD........................................", "...................ODLDOODDL.........................................", "...................ODLODOOD..........................................", "...................ODMOD.............................................", "...................ODOL..............................................", "....................OW..............................................."];
  const S40C = {
    gold:    { n:"金色・光之翼", P:{O:"#7a4a12",D:"#c98a1e",M:"#e8b84a",L:"#f8dc8a",W:"#fff8e0"}, gl:"#ffd76a", hc:"#ffd13d", b1:"#e0a72a", b2:"#ffe28a", ol:"#7a4a12" },
    pink:    { n:"粉紅・櫻花翼", P:{O:"#8a2f52",D:"#d0648c",M:"#ee9bb8",L:"#fbcfe0",W:"#fff4f8"}, gl:"#ff9ec4", hc:"#ffb3d1", b1:"#e86b98", b2:"#ffc2d8", ol:"#8a2f52" },
    galaxy:  { n:"星空紫・銀河翼", P:{O:"#2e2470",D:"#6a5ad0",M:"#9d8ef0",L:"#cfc6ff",W:"#f6f3ff"}, gl:"#a99bff", hc:"#c9bfff", b1:"#5a48c8", b2:"#9f8ff5", ol:"#2e2470" },
    mint:    { n:"薄荷・精靈翼", P:{O:"#1f6a5a",D:"#3fb39a",M:"#7fd8c4",L:"#c4f0e6",W:"#f4fffb"}, gl:"#7fe8cf", hc:"#9ff3dd", b1:"#2fa58b", b2:"#9be9d6", ol:"#1f6a5a" },
    rainbow: { n:"彩虹・極光翼", P:{O:"#4a3a6a",D:"#e88aa8",M:"#8ac8f0",L:"#f8e08a",W:"#ffffff"}, gl:"#ffd1f0", hc:"#fff0a0", b1:"#ff9ec4", b2:"#8ad8ff", ol:"#4a3a6a" },
  };
  const validWc = c => S40C[c] ? c : "gold";
  // Lv40 的稱號名牌（跟翅膀一樣細的像素畫：銀框、金線、寶石色底、上面一頂小皇冠）：左邊、中間（會重複）、右邊三張圖
  const S40PL = {"gold": {"l": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACQAAAA4CAYAAACVFFp4AAAC30lEQVR42u2ZT2gaQRjFn4sRkdCGtB5kEXtL8ZBC6MnWnEIJLT2H3PvnEkIQ7EF6rF4EEQ+F/rk0UIReQikk1qYgTRo8FDGB2h4bRIKYBltKCRpID/INs6u7auN+WuhcPh47K79582bW3bGhzzbtnzuFhc3WL8Tu53cYGhCByBCVgx/DAdLDEEjkYZIfaNo/d2oG8iJxmQ9ID0MgMsSVwHMeIDMYGSK6NGUZkL3TSjKCIZAv+dfWA1GAO8HIIPsHv+HzuMQ9g9aKfqrk4OphAGhutkIrsiB35Gk6rDeEMzQiK6tiNp/RpSnUvm5oRmJ1VWi65OzIjcsZQ4fk7GTW0vB5XCJ4HNVwyg7rDXYYn8dlDHRxwsEO09WhkciQ7JCc/ruRFM8q69WhZ7HlvkYaWHg0+H3oLDtvOhnqq//iSqIzUDW/2nEfslrTABSMWPsP9NdA3382AQDl2jFrNQS6cG4MAOB1O3H7fhxetxNblRl43U6Ua8fwup3i+iB1Tw69eRLGVmUGuzt3NFB0Xa8fRB+bXjfTpg5RZ4LB+QVkE46uTqWTob6cWVxJCK0AQPZ9Eesb2xqgtVcvNTDV/Cqqb2+13tHmSz051atOJ0NCGzpEnYNqQfydzWWLyGWLiGX8CKoFzY8OqhoCySMJqgXcCLWebTLMWZ3pK0P6uQ6qhTZnrFhl9l4conrJsYNyDcPZh4iYW3fNELf+9x6ulaMTVt0VSJ20s2plVJwhrYyKM6TbgHLZooaYu3Z1SJ20o3J0wqa7Zog6c+k2oPX6PUTmS2iOz2o6c1Vlr7RpCy+H4fOpuH7tatu0cTtlug99awTYs2Sjj57xVLz1JrlfwfbHT7g58RSxjB9jvz7wPzpo2oyypF91Vlab/sN5PBUXLgEQTgFgcUtkaK+0KeDkgJNTANAcnxWOsR6+6PNETlEjx1iPp2QoAAJMD8d+gGcGNrQjToKSwUbmEFiGGxoQ5zH5H2TbpMayRaaCAAAAAElFTkSuQmCC", "m": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAA4CAYAAAD0DHg6AAABUUlEQVR42sWXMUsDMRzFX8IhEpwOHM6qNxYc5EA3xcmut3fp0MGlDqWfwMXFoZ+jq4ufwW/gXMpxQ6HUpRQsxCklAYXL/x00y+OXcO/e/58LXNT11aMFMZS1ljJIqvobVILB8IUsYT3jDNgmJq/PXaoHydfnO2Wg5/UmmIhl9TY4t60kkOrhE+g8M5jXG0hVMw/nmeETqFEv5ZqYZwYAINX2ErgRy43PQn88/fss0CWAHLzBYrkFAEhVjXqpXSy3uDg93rvGsHbgO8dwsAuSJLrJm/rj6b/rQQ8kqsrCWN8ZAGJY+47+YlNWZWHa+ZT97sZwewnEBtVqF0zEcnslSJPwCZyTVFVZGFutduikSRCvKWsHvnMMawdSVTeXR/sm+s5NWbtafOcYDhKIttF3lCifgD2Nyc/JA3dfmE3OuL/1j/UTV8L93S1nkOcdHPTG8gtsk9R4QOofjgAAAABJRU5ErkJggg==", "r": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACQAAAA4CAYAAACVFFp4AAADPUlEQVR42tWZQUhUQRzGv7dsDxHJqDyY2W4ny8CF8hCreLIQQjpKEAZhCWViC3ZYPXTY3YOCSIQQecmLdggRQW01EorHHjq4gqvdFNtELNk6iKjwOtg85+2bN/u23szWXP7838y8/c0335t5+0apqW7UIbAspuaUfNoruq4LBQpcupYXnPLla0YoUEV5qQWOB6a03n0qFCgW6TKB5YJS9MyYMKA7oRUuGAtKEWnqpNZmgYtFurhQyuTQQ2FAPc8/m+CcQCl9rWeFAV28etMExoLK9pRnbWPHdBM38+XEBGbGRxHtqEK0owqB4DBeDVwAAIR7B5He+IHk0qypv8dXXmy6ICJfTkwAgAXKmM6lWRAvGwqJjjPjo0fr0W8oohJTIRlxOTGBaEcV13fSFCLxW2bPBEB7qaa6Uff4youxtrEDVgy2RMCr/5O4tTKNx7fPM71kKGTXWXvdm9eP3Qs/c9Tu9AnVfsrcVOBlrNNRu+xpK6iHstctpkKynjLWOvX/KCRypebltgqJ2Mty5ZuJESuQHemtrgEUotgCjQ6G8rqRWwPwuDWyfAdgC7S+tQsAkB1tgSrLirC+tYvKsiIAgNv56l7QUv/95z5fIXITMgK38g/py0hqbQYUqT91/BhfIVHKJLU2oLQF8QHVopQjD7mtzGZiBJtvbxy+9zSlDKhP79+YIKamPyL+bsHqIRKb2/vBuu40+lUNgeAwAGA+voD5+AJiM9Xwq5ppEI49NPmiOy9lnkSHLPV+VcP10OFrBoGh64U+ZX09D5j1flUzKUPqm9v7C7cO0cqQOBR5lHulzpZRdJ4TKNtoonPhe5lru316+8B0QXZuAao46TV/gpOc205ZoZWxABVaGYuHZEeyrTA9lN4+MEYgK+cqRDeSlXOfMrqTjLi6F0S4KYWpzH2+h2QqRUp9XS18vgp0d3ZjMTWneGR7Z7+kgX/WceWcqsvcGvZLGozpIuoAYCskOtIwdCEw0hQi00TD0N6hP5x7ZYDYwbDO0by5TPY3JdyUOvpnwYChp8ow9VjojLApo71SX1d7+H2IAwMAXtbi5GZhgfAO8Lykg6hCeyUXDAB46Q4iCoFwfAj8rx2T/wL4R6pF7sYVYAAAAABJRU5ErkJggg==", "cr": "<svg viewBox=\"0 0 22 11\" shape-rendering=\"crispEdges\"><rect x=\"10\" y=\"0\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"11\" y=\"0\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"9\" y=\"1\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"10\" y=\"1\" width=\"1\" height=\"1\" fill=\"#fff6c0\"/><rect x=\"11\" y=\"1\" width=\"1\" height=\"1\" fill=\"#fff6c0\"/><rect x=\"12\" y=\"1\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"2\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"9\" y=\"2\" width=\"1\" height=\"1\" fill=\"#fff6c0\"/><rect x=\"10\" y=\"2\" width=\"1\" height=\"1\" fill=\"#ffffff\"/><rect x=\"11\" y=\"2\" width=\"1\" height=\"1\" fill=\"#fff6c0\"/><rect x=\"12\" y=\"2\" width=\"1\" height=\"1\" fill=\"#ffd24a\"/><rect x=\"13\" y=\"2\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"3\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"3\" width=\"1\" height=\"1\" fill=\"#fff6c0\"/><rect x=\"9\" y=\"3\" width=\"1\" height=\"1\" fill=\"#ffffff\"/><rect x=\"10\" y=\"3\" width=\"1\" height=\"1\" fill=\"#fff6c0\"/><rect x=\"11\" y=\"3\" width=\"1\" height=\"1\" fill=\"#ffd24a\"/><rect x=\"12\" y=\"3\" width=\"1\" height=\"1\" fill=\"#ffd24a\"/><rect x=\"13\" y=\"3\" width=\"1\" height=\"1\" fill=\"#c98a1e\"/><rect x=\"14\" y=\"3\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"2\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"3\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"4\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"4\" width=\"1\" height=\"1\" fill=\"#fff6c0\"/><rect x=\"8\" y=\"4\" width=\"1\" height=\"1\" fill=\"#fff6c0\"/><rect x=\"9\" y=\"4\" width=\"1\" height=\"1\" fill=\"#ffd24a\"/><rect x=\"10\" y=\"4\" width=\"1\" height=\"1\" fill=\"#ffd24a\"/><rect x=\"11\" y=\"4\" width=\"1\" height=\"1\" fill=\"#ffd24a\"/><rect x=\"12\" y=\"4\" width=\"1\" height=\"1\" fill=\"#c98a1e\"/><rect x=\"13\" y=\"4\" width=\"1\" height=\"1\" fill=\"#c98a1e\"/><rect x=\"14\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"16\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"17\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"18\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"1\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"2\" y=\"5\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"3\" y=\"5\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"4\" y=\"5\" width=\"1\" height=\"1\" fill=\"#fff0a8\"/><rect x=\"5\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"5\" width=\"1\" height=\"1\" fill=\"#ffd24a\"/><rect x=\"8\" y=\"5\" width=\"1\" height=\"1\" fill=\"#ffd24a\"/><rect x=\"9\" y=\"5\" width=\"1\" height=\"1\" fill=\"#ffd24a\"/><rect x=\"10\" y=\"5\" width=\"1\" height=\"1\" fill=\"#ffd24a\"/><rect x=\"11\" y=\"5\" width=\"1\" height=\"1\" fill=\"#c98a1e\"/><rect x=\"12\" y=\"5\" width=\"1\" height=\"1\" fill=\"#c98a1e\"/><rect x=\"13\" y=\"5\" width=\"1\" height=\"1\" fill=\"#c98a1e\"/><rect x=\"14\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"15\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"16\" y=\"5\" width=\"1\" height=\"1\" fill=\"#fff0a8\"/><rect x=\"17\" y=\"5\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"18\" y=\"5\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"19\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"0\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"1\" y=\"6\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"2\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"4\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"5\" y=\"6\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"6\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"6\" width=\"1\" height=\"1\" fill=\"#ffd24a\"/><rect x=\"9\" y=\"6\" width=\"1\" height=\"1\" fill=\"#ffd24a\"/><rect x=\"10\" y=\"6\" width=\"1\" height=\"1\" fill=\"#ffd24a\"/><rect x=\"11\" y=\"6\" width=\"1\" height=\"1\" fill=\"#c98a1e\"/><rect x=\"12\" y=\"6\" width=\"1\" height=\"1\" fill=\"#c98a1e\"/><rect x=\"13\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"14\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"15\" y=\"6\" width=\"1\" height=\"1\" fill=\"#ffd24a\"/><rect x=\"16\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"18\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"19\" y=\"6\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"20\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"0\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"1\" y=\"7\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"2\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"5\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"7\" width=\"1\" height=\"1\" fill=\"#ffd24a\"/><rect x=\"7\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"9\" y=\"7\" width=\"1\" height=\"1\" fill=\"#ffd24a\"/><rect x=\"10\" y=\"7\" width=\"1\" height=\"1\" fill=\"#c98a1e\"/><rect x=\"11\" y=\"7\" width=\"1\" height=\"1\" fill=\"#c98a1e\"/><rect x=\"12\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"13\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"14\" y=\"7\" width=\"1\" height=\"1\" fill=\"#ffd24a\"/><rect x=\"15\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"18\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"19\" y=\"7\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"20\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"1\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"2\" y=\"8\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"3\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"8\" width=\"1\" height=\"1\" fill=\"#ffd24a\"/><rect x=\"8\" y=\"8\" width=\"1\" height=\"1\" fill=\"#ffd24a\"/><rect x=\"9\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"10\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"11\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"12\" y=\"8\" width=\"1\" height=\"1\" fill=\"#ffd24a\"/><rect x=\"13\" y=\"8\" width=\"1\" height=\"1\" fill=\"#ffd24a\"/><rect x=\"14\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"17\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"18\" y=\"8\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"19\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"2\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"3\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"4\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"5\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"6\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"9\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"10\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"11\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"12\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"13\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"14\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"15\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"16\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"17\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"18\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"3\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"4\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"5\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"9\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"10\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"11\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"12\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"13\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"14\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"15\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"16\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"17\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/></svg>"}, "pink": {"l": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACQAAAA4CAYAAACVFFp4AAAC8ElEQVR42u2ZMWgTURjH/zlKBkPVNEaKNm3IomSoi4NoxyKt4qqBmwQR2sFByFICLqFLsJQOIYggdrFYhE5JTWvIECWggaTQjDVNbTWtTdUQkSx1aN/x7pK7y2nuuwi+5ePPexy/9/++997dPRsMtmH/6CFMbDajEIX1FVgGxEB4iO3P360BUsIwkKnQLD3QsH/0UAvk+cxFOiAlDAPhIS5dfUoDpAXDQ8RE0TSgnlYrSQ2GgZRTOdOABF4U1ldawsREETFRRDmVQ3pxSfaAjf2tjmqbWqp4GLNdUXVICQMAu7UqyqmcNBOzo6BFGxNF/Hr/EQDgc3lIosDSxddOqxxb5hBfO+nFJfhcHmzsb5FF1ZTt1qrkMD6XRx3obG8fOYyuQ11RQ7xDfPXfDgdpVlm7Dr0MRQzN9MLErc7vQzy5UZ0IRw2NHw9NtgaqZOdNPavUNJuAgC5r/4H+GOhr/QcAoHSwRxpVgc44TgIAvE43RoJ34XW6sdCow+t0o3SwB6/TLfV3UrflUCbyDAuNOgrv7smgWL9STzx+pNmvpTUdYoMZDE7dQXLGrutUIhw15Mx4aFLSAgAk3+QRT2RkQPEXr2Qwlew8Kq9vHn2jjRXbcqpdnQhHJa3qEBscsDuk19l0Mo90Mo/pZT8CdofsoZ2KqkD8TAJ2B64/bACADOZvnTFUQ8pcB+yOJmfMWGU97TjE4hUApfpPa/YhRkytdWuIWv97h2v5+M2RSusCDR6/W1NpoVucYVroFmeYbgJKJ/MyYuqo69Bgbx/KtSqZ1q0hNphKNwHFv93H1FgRO/0DssFUUVgrrtqCD4IYGjqPkWuXm9JG7ZTmPpR1nCCvJemnZ2Tu6Nt9c3MbmbcfcOP0E0wv+3Huyyf6o4OlTa2WlKvOzGhT/jiPzEUklwBITgEgcUuqobXiqgTHFzhzCgB2+gckx0gvX5T1xJxijTlGej3FQwGQwJRw5Bd4WmCWXXEyKB6say6BeTjLgCivyX8DYtqkiYJH6esAAAAASUVORK5CYII=", "m": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAA4CAYAAAD0DHg6AAABUElEQVR42sWXvU7DMBSFj62uDDRCQkBwlQkxoA5MgQ0GOvUNGBgyVJ2YO7DQ12DNEzAysvEKVZUKGKr+oD6AmVzZEkjxPZHq5eizlZNzr2MpVhfntxbEUNZayqD1+f0DKsH9wxNZwrrkDOgmvj+/cE2s3j6oJurJYhZMxLIqb4a2kQRS3X0CnSUpJosZpKqZh7Mk5ROocbfPNTFLUgCAVJtL4EYs1z4LvdHg77NAlwBy8AbT1RwAIFU17vbtdDVHZ/9g6xrD2oHvHMPBLkiS6Dpv6o0G/64HPZCoKkxufWcAiGHtO/qLdVkVJm/mU/a7G8PNJRAbVJtlMBHLzZUgTcIncE5SVYXJbbVZ4nSvHcSry9qB7xzD2oFU1V37bNtE37kua1eL7xzDQQLRNvqOEuUTsKex9XV4wt0Xyscj7mf7dV1wJVxfXXIGxhxjpzeWX94A2F/GG2X0AAAAAElFTkSuQmCC", "r": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACQAAAA4CAYAAACVFFp4AAADVElEQVR42tWZT0gUURzHv7MsHnYpUTMs/+IlMdBDEovuqSxWoo51WCgMkYwIMbaDCP1h8yJJp/QgSIIgehECtdVEQpaFEFzBpS4maxlq/inZJbxMB53ZNzNv3s7mvLf1u/z47Zs3+3nf9933ZvZJNdWNMjjGUmxGyuR6SZZlrkC1569kBCd9Xd/jClR8JtcAxwKTbt99yhWoO9iuAUsHJcl7I9yA7nR8YoLRoCSepo6GWwxw3cF2JpQUfjHIDeje8LAGzgqUNHL5ATegsksXNGA0KL2nHCvba5qb2FnHZxcwNzaOfr8f/X4/ausH8Ka3CgDQ2fUK377/RHR5WtPfUVlQqvmARx2fXQAAA5Q6ncvTULysKsQ7z42Np9ajIyhFJapCInJ8dgH9fj/Td8IUUvLm/o4GgPRSTXWj7KgsKMXK9hpo+VzbdbDa/yb//vgFz280Ub2kKmTW+XPf24y+7GYwYOm60yfyzafMTgVGu3osXaeftqx6SL9uURUS9SujrVP/j0I8V2pWbaoQj70sXb0RGTICmZE2dd1HNsIUaDL4OqMb2TUAh10jy3QApkCru1sAANHZLJwVeYVY3d1CRV4hAMDuOuJ2Abr2H4lfbIWUmygjsKseOUggGm5BxO3StJ9ynzQH4qlMNNwC5N5CqDdHhVLaLXnIbmU2IkPYeHft8LnHF1OhYlMfNBATk/MIvV9MKUTerCKvEN5AM2ifW82eRBK19QOHj66hRcyFFtE9VQ1PIqkZhGUPzfcMZqRM28snhnZPIomrHQeHrzxHMGQ700PH9U7fo2fUdk8iqVFGafcGms3//Wgtr5ezsUVE3C6EenPwePQivA11KC8vRuBhILVS62XkXafdOvRG411z38ts2+3jugdu0bUBqEz3SiK6Np2ybCtjAMq2MgYPic7KtkL1UHx/Rx2BqJqpEHmRqJr5KyM7icgRtwudvhgm9lrZHhKplBLkPrYUm5Ecor2zXlTCPuvw5VcJ3e3Xi0rU6VLUAUBXiHcmYchQYIQppEwTCUN6h/zj3CkCxAyGdo7mTGey40SnL5Z6s6DAkFOVOuvoOMttykiveBvqAIAJAwBO2uJkZ9BAWAd4TqUDryC9kg4GAJxkBx6hQFg+BP7Xjsn/AD+qh6z04bNtAAAAAElFTkSuQmCC", "cr": "<svg viewBox=\"0 0 22 11\" shape-rendering=\"crispEdges\"><rect x=\"10\" y=\"0\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"11\" y=\"0\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"9\" y=\"1\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"10\" y=\"1\" width=\"1\" height=\"1\" fill=\"#ffe4ef\"/><rect x=\"11\" y=\"1\" width=\"1\" height=\"1\" fill=\"#ffe4ef\"/><rect x=\"12\" y=\"1\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"2\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"9\" y=\"2\" width=\"1\" height=\"1\" fill=\"#ffe4ef\"/><rect x=\"10\" y=\"2\" width=\"1\" height=\"1\" fill=\"#ffffff\"/><rect x=\"11\" y=\"2\" width=\"1\" height=\"1\" fill=\"#ffe4ef\"/><rect x=\"12\" y=\"2\" width=\"1\" height=\"1\" fill=\"#ff8fb8\"/><rect x=\"13\" y=\"2\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"3\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"3\" width=\"1\" height=\"1\" fill=\"#ffe4ef\"/><rect x=\"9\" y=\"3\" width=\"1\" height=\"1\" fill=\"#ffffff\"/><rect x=\"10\" y=\"3\" width=\"1\" height=\"1\" fill=\"#ffe4ef\"/><rect x=\"11\" y=\"3\" width=\"1\" height=\"1\" fill=\"#ff8fb8\"/><rect x=\"12\" y=\"3\" width=\"1\" height=\"1\" fill=\"#ff8fb8\"/><rect x=\"13\" y=\"3\" width=\"1\" height=\"1\" fill=\"#c94d7c\"/><rect x=\"14\" y=\"3\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"2\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"3\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"4\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"4\" width=\"1\" height=\"1\" fill=\"#ffe4ef\"/><rect x=\"8\" y=\"4\" width=\"1\" height=\"1\" fill=\"#ffe4ef\"/><rect x=\"9\" y=\"4\" width=\"1\" height=\"1\" fill=\"#ff8fb8\"/><rect x=\"10\" y=\"4\" width=\"1\" height=\"1\" fill=\"#ff8fb8\"/><rect x=\"11\" y=\"4\" width=\"1\" height=\"1\" fill=\"#ff8fb8\"/><rect x=\"12\" y=\"4\" width=\"1\" height=\"1\" fill=\"#c94d7c\"/><rect x=\"13\" y=\"4\" width=\"1\" height=\"1\" fill=\"#c94d7c\"/><rect x=\"14\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"16\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"17\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"18\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"1\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"2\" y=\"5\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"3\" y=\"5\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"4\" y=\"5\" width=\"1\" height=\"1\" fill=\"#fff0a8\"/><rect x=\"5\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"5\" width=\"1\" height=\"1\" fill=\"#ff8fb8\"/><rect x=\"8\" y=\"5\" width=\"1\" height=\"1\" fill=\"#ff8fb8\"/><rect x=\"9\" y=\"5\" width=\"1\" height=\"1\" fill=\"#ff8fb8\"/><rect x=\"10\" y=\"5\" width=\"1\" height=\"1\" fill=\"#ff8fb8\"/><rect x=\"11\" y=\"5\" width=\"1\" height=\"1\" fill=\"#c94d7c\"/><rect x=\"12\" y=\"5\" width=\"1\" height=\"1\" fill=\"#c94d7c\"/><rect x=\"13\" y=\"5\" width=\"1\" height=\"1\" fill=\"#c94d7c\"/><rect x=\"14\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"15\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"16\" y=\"5\" width=\"1\" height=\"1\" fill=\"#fff0a8\"/><rect x=\"17\" y=\"5\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"18\" y=\"5\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"19\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"0\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"1\" y=\"6\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"2\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"4\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"5\" y=\"6\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"6\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"6\" width=\"1\" height=\"1\" fill=\"#ff8fb8\"/><rect x=\"9\" y=\"6\" width=\"1\" height=\"1\" fill=\"#ff8fb8\"/><rect x=\"10\" y=\"6\" width=\"1\" height=\"1\" fill=\"#ff8fb8\"/><rect x=\"11\" y=\"6\" width=\"1\" height=\"1\" fill=\"#c94d7c\"/><rect x=\"12\" y=\"6\" width=\"1\" height=\"1\" fill=\"#c94d7c\"/><rect x=\"13\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"14\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"15\" y=\"6\" width=\"1\" height=\"1\" fill=\"#ff8fb8\"/><rect x=\"16\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"18\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"19\" y=\"6\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"20\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"0\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"1\" y=\"7\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"2\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"5\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"7\" width=\"1\" height=\"1\" fill=\"#ff8fb8\"/><rect x=\"7\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"9\" y=\"7\" width=\"1\" height=\"1\" fill=\"#ff8fb8\"/><rect x=\"10\" y=\"7\" width=\"1\" height=\"1\" fill=\"#c94d7c\"/><rect x=\"11\" y=\"7\" width=\"1\" height=\"1\" fill=\"#c94d7c\"/><rect x=\"12\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"13\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"14\" y=\"7\" width=\"1\" height=\"1\" fill=\"#ff8fb8\"/><rect x=\"15\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"18\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"19\" y=\"7\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"20\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"1\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"2\" y=\"8\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"3\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"8\" width=\"1\" height=\"1\" fill=\"#ff8fb8\"/><rect x=\"8\" y=\"8\" width=\"1\" height=\"1\" fill=\"#ff8fb8\"/><rect x=\"9\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"10\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"11\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"12\" y=\"8\" width=\"1\" height=\"1\" fill=\"#ff8fb8\"/><rect x=\"13\" y=\"8\" width=\"1\" height=\"1\" fill=\"#ff8fb8\"/><rect x=\"14\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"17\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"18\" y=\"8\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"19\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"2\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"3\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"4\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"5\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"6\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"9\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"10\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"11\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"12\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"13\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"14\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"15\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"16\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"17\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"18\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"3\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"4\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"5\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"9\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"10\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"11\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"12\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"13\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"14\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"15\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"16\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"17\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/></svg>"}, "galaxy": {"l": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACQAAAA4CAYAAACVFFp4AAAC00lEQVR42u2ZMWgTURzGvxxFoq2nCcFCHXpkUTLUxUk7hSKt7nHoqoJLh0KHBMHYIQEDQToWF7uIBdekxlgiRO0gkhbMWFKhSkqxmjYaHFoH+T/fXXJ3Oc39c4Jv+fNxL8nvfe977y73fHDYxiITR3Cx+ZxCrL9/jr4BEYgMsf3pa3+AjDAEkrjzgB9oLDJxZAXyKHueD8gIQyAyxIVLD3mArGBkiOnYvGtAA51WkhkMgbwsfnAfiALcCUYG2f28iVAwLD7Ta+0zm6pOMBxNkYURBgD2mzvCGRqRm1Wxop2OzePdmxYACFvdrgpNl5wduXE5Y+qQnJ2nyyWEgmERPI5qOmX7zR12mFAwbA50cvAMO4ytQ57IkOyQnP576RjPKuvWobvxZUcjvTlzrvf7kEzuVKeTeUf948mpzkD1taWO+5DbmgagwGPtP9AfAzW/7QIA9ho11moKNHgiBAAIqBpmE+MIqBpaWEVA1bDXqCGgauJ6L3VXDmVTZbSwivXXN3RQdN2o72dvW1630pYOUWeCwanrKGSP2TqVTuYdORNPTgmtAEDhRQW5fFkH9ORxTgdTX1tC/dm1X//RJqtdOdWtTifzQps6RJ39iIrH2VKhglKhgtRKBH5EdV/aq2oKJI/EjyiuzP4AAB3M3zrjKEPGufYj2uaMG6tsoBuHftcwvqNP+xARc2vbDHHrf+/m2jiosWpbIHVIY9WKV5whrXjFGdJtQKVCRUfMXW0dUoc0NA5qbNo2Q9SZS7cB5b7cQmKyiuGRQ11nrqpsVIu+uZk5jI6exfjli23Txu2U5T50XN1kz5J46ZlZyAAAtra2UX71FldPLyK1EkH9o8J/66BpM8uScdW5WX3GF+eZhYxwCYBwCgCLW+IXNqpFAScHnJwCgOGRQ+EY6+GLMU/kFDVyjPV4SoYCIMCMcOwHeFZgfTviJCgZzDOHwDJc34A4j8l/Ag00nwXDGt/FAAAAAElFTkSuQmCC", "m": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAA4CAYAAAD0DHg6AAABTklEQVR42sWXMWrDMBiFn4THElpjCKSGBIMXD51KlmYshfQAXQodMvgA3bKZDjlLTtCpSy8STKF0CUlqMledZCRowfqfIVoen4Sf3//LAktdFbcGxFDGGMog+vz6BpXgaVGRJRzWnAHbxOjx4YXqQfT+9kEZ6O1u402EsrqfcU1sE0j19Al0EmfY7jaQqmYeTuKMT6CmxYprYhJnAACp9pfAjlDufBaW1fzvs0CXAHLwBvumBgBIVU2Lldk3NS4Gk9Y1hLUF1zmEvV2QJNFd3rSs5v+uez2QqMrT0rjOABDC2nV0F7uyytOyn0/Z7W4I95dAbNAca28ilPsrQZqET2CdpKrytDTNscbgbOLF68raguscwtqCVNXw/K5touvclbWtxXUOYS+BaBtdR4nyCdjTGA1HP9x9Yf084v7WXw8lV8Ls5pozGI8vcdIbyy9b89XRSCRHggAAAABJRU5ErkJggg==", "r": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACQAAAA4CAYAAACVFFp4AAADR0lEQVR42tWZT0gUURzHv7MsgVljhiQppOylMNCLJ13oYmIJHbeDUBAWBCGyYOTSn01kpQ5LdOmQl4RAFjymtW6xgmyewhVc6rIs0h8MUZu0lQ5OB32zb3bevJ3NeW/rXX785s2b/bzv7zvv7e5TWlu6dAhsS5mEUs79iq7rQoHazp4vC075/HVTKFDjyRoLHA9MuXItLBQoMjpoAisFpeibk8KArgY/csFYUIpIU6dT/Ra4yOggF0p5FE4JA3oZu2+CcwKlXPSLK9m5rlMmMBZUsac8a+tZ00PczOcSK5iKJdEXGEFfYARtHeN4ET0DAAjdfYIv334gvTxrGu+pO+4zXRCRzyVWAMACZZRzeRbEy4ZCouNULFlYj/ahiEpMhWTEucQK+gIjXN9JU4jEn9vfTQC0l1pbunRP3XEf1tazYMXrA6fB6/+b+OH9Di713mJ6yVDIbvDzp5/K+rCHYwFH9x2tPmFfMjcVeDAcc3Rfcdkq6qHidYupkKy3jLVO/T8KiVypebmtQiL2slL56sKEFciOdDh8AZVotkBj4ZmyHuTWBDxuzazcCdgCbWg5AIDsaNe8tWozNrQcatVmAIDbeZWaxYYGU//2rzW+QuQhZAZu5Tt4h3Sqfx+q0F99uM4eSKQy6VQ/UHMZ8eghA4r0O/KQ28qsLkxg9U3v3veenowBFX+VMUFMz8wj/naxoBD9sFq1GcGQH6zrTmNe86GtYxwAkIwvIhlfROR1C/KazzQJxx6KRubLUuZx9KalP6/50B38vfeTZx+G7ud66KDeuR18xuzPaz6TMqQ/GPLbv/ai1xtaGRLv3cmhSi2xUhfLKDovuXUUG010Lnwvc22317bM5LJzC5B6xFxb2bltySqtjAWo0spYPCQ7km2F6SFtK2fMQFbOVYi+SVbOfcvoQTJilZpFqCeD6c0bfA/JVIo0f2c7mpoaMTQwhKVMQvHI9k59wy7/rKP+WLcuc2uob9g1ykXUAcBWSHSkYehGYKQpRMpEw9Deof8498oAsYNhnaN5S5nsIC3UU/h1wYKhS2WYejLYIKxktFf8ne0AwIUBAC9rcXKzsUB4B3heMkBUo71SCgYAvPQAEY1AOD4E/teOyf8AsAip4iO5rwcAAAAASUVORK5CYII=", "cr": "<svg viewBox=\"0 0 22 11\" shape-rendering=\"crispEdges\"><rect x=\"10\" y=\"0\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"11\" y=\"0\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"9\" y=\"1\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"10\" y=\"1\" width=\"1\" height=\"1\" fill=\"#f1edff\"/><rect x=\"11\" y=\"1\" width=\"1\" height=\"1\" fill=\"#f1edff\"/><rect x=\"12\" y=\"1\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"2\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"9\" y=\"2\" width=\"1\" height=\"1\" fill=\"#f1edff\"/><rect x=\"10\" y=\"2\" width=\"1\" height=\"1\" fill=\"#ffffff\"/><rect x=\"11\" y=\"2\" width=\"1\" height=\"1\" fill=\"#f1edff\"/><rect x=\"12\" y=\"2\" width=\"1\" height=\"1\" fill=\"#b4a6ff\"/><rect x=\"13\" y=\"2\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"3\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"3\" width=\"1\" height=\"1\" fill=\"#f1edff\"/><rect x=\"9\" y=\"3\" width=\"1\" height=\"1\" fill=\"#ffffff\"/><rect x=\"10\" y=\"3\" width=\"1\" height=\"1\" fill=\"#f1edff\"/><rect x=\"11\" y=\"3\" width=\"1\" height=\"1\" fill=\"#b4a6ff\"/><rect x=\"12\" y=\"3\" width=\"1\" height=\"1\" fill=\"#b4a6ff\"/><rect x=\"13\" y=\"3\" width=\"1\" height=\"1\" fill=\"#6a5ad0\"/><rect x=\"14\" y=\"3\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"2\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"3\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"4\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"4\" width=\"1\" height=\"1\" fill=\"#f1edff\"/><rect x=\"8\" y=\"4\" width=\"1\" height=\"1\" fill=\"#f1edff\"/><rect x=\"9\" y=\"4\" width=\"1\" height=\"1\" fill=\"#b4a6ff\"/><rect x=\"10\" y=\"4\" width=\"1\" height=\"1\" fill=\"#b4a6ff\"/><rect x=\"11\" y=\"4\" width=\"1\" height=\"1\" fill=\"#b4a6ff\"/><rect x=\"12\" y=\"4\" width=\"1\" height=\"1\" fill=\"#6a5ad0\"/><rect x=\"13\" y=\"4\" width=\"1\" height=\"1\" fill=\"#6a5ad0\"/><rect x=\"14\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"16\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"17\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"18\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"1\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"2\" y=\"5\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"3\" y=\"5\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"4\" y=\"5\" width=\"1\" height=\"1\" fill=\"#fff0a8\"/><rect x=\"5\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"5\" width=\"1\" height=\"1\" fill=\"#b4a6ff\"/><rect x=\"8\" y=\"5\" width=\"1\" height=\"1\" fill=\"#b4a6ff\"/><rect x=\"9\" y=\"5\" width=\"1\" height=\"1\" fill=\"#b4a6ff\"/><rect x=\"10\" y=\"5\" width=\"1\" height=\"1\" fill=\"#b4a6ff\"/><rect x=\"11\" y=\"5\" width=\"1\" height=\"1\" fill=\"#6a5ad0\"/><rect x=\"12\" y=\"5\" width=\"1\" height=\"1\" fill=\"#6a5ad0\"/><rect x=\"13\" y=\"5\" width=\"1\" height=\"1\" fill=\"#6a5ad0\"/><rect x=\"14\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"15\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"16\" y=\"5\" width=\"1\" height=\"1\" fill=\"#fff0a8\"/><rect x=\"17\" y=\"5\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"18\" y=\"5\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"19\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"0\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"1\" y=\"6\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"2\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"4\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"5\" y=\"6\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"6\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"6\" width=\"1\" height=\"1\" fill=\"#b4a6ff\"/><rect x=\"9\" y=\"6\" width=\"1\" height=\"1\" fill=\"#b4a6ff\"/><rect x=\"10\" y=\"6\" width=\"1\" height=\"1\" fill=\"#b4a6ff\"/><rect x=\"11\" y=\"6\" width=\"1\" height=\"1\" fill=\"#6a5ad0\"/><rect x=\"12\" y=\"6\" width=\"1\" height=\"1\" fill=\"#6a5ad0\"/><rect x=\"13\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"14\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"15\" y=\"6\" width=\"1\" height=\"1\" fill=\"#b4a6ff\"/><rect x=\"16\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"18\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"19\" y=\"6\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"20\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"0\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"1\" y=\"7\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"2\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"5\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"7\" width=\"1\" height=\"1\" fill=\"#b4a6ff\"/><rect x=\"7\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"9\" y=\"7\" width=\"1\" height=\"1\" fill=\"#b4a6ff\"/><rect x=\"10\" y=\"7\" width=\"1\" height=\"1\" fill=\"#6a5ad0\"/><rect x=\"11\" y=\"7\" width=\"1\" height=\"1\" fill=\"#6a5ad0\"/><rect x=\"12\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"13\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"14\" y=\"7\" width=\"1\" height=\"1\" fill=\"#b4a6ff\"/><rect x=\"15\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"18\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"19\" y=\"7\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"20\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"1\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"2\" y=\"8\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"3\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"8\" width=\"1\" height=\"1\" fill=\"#b4a6ff\"/><rect x=\"8\" y=\"8\" width=\"1\" height=\"1\" fill=\"#b4a6ff\"/><rect x=\"9\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"10\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"11\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"12\" y=\"8\" width=\"1\" height=\"1\" fill=\"#b4a6ff\"/><rect x=\"13\" y=\"8\" width=\"1\" height=\"1\" fill=\"#b4a6ff\"/><rect x=\"14\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"17\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"18\" y=\"8\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"19\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"2\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"3\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"4\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"5\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"6\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"9\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"10\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"11\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"12\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"13\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"14\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"15\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"16\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"17\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"18\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"3\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"4\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"5\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"9\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"10\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"11\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"12\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"13\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"14\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"15\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"16\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"17\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/></svg>"}, "mint": {"l": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACQAAAA4CAYAAACVFFp4AAAC2UlEQVR42u2ZP2gTURzHvzlCJQZ6FcJRTkiHLiVDuzhFp1CkreBqwaFLcFQoFuEQB4dAiQTbUW6xIGYUxf6JtShU6SDYFowughUaTQy0CaRBlzqU3+PlkrvLae6XCL7lx5d7CZ/3/X3fO7gXgMcxGhs/ho8j4BVi58MLdA2IQGSI/W+V7gBZYQjEuH2fH2g0Nn7sBPIwM8IHZIUhEBliLG7yADnByBCT8zO+AQVb7SQ7GAJZ+fjefyAKcCsYGaTytQA1qovfdFoH7FrVCoZjKLKwwgDAUflAOEMr8rMqTrST8zN4/eMLAAhb/a4KtUvOjjy4nLF1SM5Odu051KgugsdRbVt2VD5gh1Gjuj3Q6cgZdhhXh3oiQ7JDcvrvJW/w7LJ2HbppLnha6a34VOfPIZncqzaypqf5qelka6Di1lLLc8hvTQtQ0GPjP9AfA/08rAIAaoUSa7UFOjXQDwAI6xruXr6KsK5B3SgjrGuoFUoI65p43kndlkN3nj6CulHGzttkAxQ9t+qFWcPxuZN2dIgmEwzUK8hl+lydMrKmJ2dS00mhFQDIvdzG8spmA9DjZ08aYIpbSyiuXTo5MybybTnVrjayptBBO4fEjxMaxuImcpk+vMptn5yqqzFUEpGGP+1UtW2ZvJJKIoKLs7+aYP7WGU8Zsva6kog0OePHLgu24xDV2giAbp1DRMytXTPErf+9l2vdshK/tStQyNJrv7XSK87U3TLE7UzIbpfR64GIuaurQyFdQ71QYtOuGaLJXLoJaPnwGoyJPIargw2Tuaqym18PzF2fw9DQWVw4f66pbdxOOZ5D+ieFPUvio2d6MQ0A2Nvbx+abd5gaeIDUagyf+7/zvzqobXZZsu46P2vA+uE8vZgWLgEQTgFgcUtkaDe/LuDkgJNTADBcHRSOsV6+WPNETtEgx1ivp2QoAALMCsd+gecE1rUrToKSwXrmEliG6xoQ5zX5b4FHpIRdv7MxAAAAAElFTkSuQmCC", "m": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAA4CAYAAAD0DHg6AAABSklEQVR42sWXsUrEQBRF7wxpZIs0QWSEpLAT2cpC0CrY2KZKpSCL1Vb7BVYL+iX7BfoZlvYLRki1EZYtx2qWF1DIvBvYaS4nQ+7c9yYDGTM9v/UghvHeUwbJ13cHKsH94zNZwmbFGbBNTO5eHqgeJO+fH5SB7dZN70Esm+nrwo+SQKuHT2DT3KFbN9CqZV5Oc8cnMMW85pqY5g4AoNXxEoQRy4PPwrKe/X0W6BJADt5g27QAAK2aYl77bdNi4o73rjFsA0jnGO7tgiaJHbLSsp79O9/rgUZNVpVeOgNADFvpKCeHssmqcpxPWXY3hsdLoDbYie4CQCyPV4I2CZ8gOGnVZFXpd02LI7HPMWwDSOcYtgG0aiZXF/smSuehbEMt0jmGewlU2ygdNconYE9jcvZzwt0XVgvH/a2/bZ64Em6uLzmDojjFQW8sv4xQ1fhdmhx9AAAAAElFTkSuQmCC", "r": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACQAAAA4CAYAAACVFFp4AAADPElEQVR42tWZQUgUURjH/zMsRS20BSE2gh68bBZK0CFU6GLhFngtEFqIpWPKlghLRIgsbITlrYMXjWDPhm6uFgaxeAldwXWPITWhCa2CSR12OqxvfDPz5u1szntb7/Lx7Zs3+3v/7z/vze5T2tt6DAhsq4UFpZbrFcMwhAJ1XLhWE5zyRS8JBWo6F3LA8cCUO3efCAVKjg5awKpBKUYpLQwoGi9ywVhQikhT53MxB1xydJALpQy/eSUMKDM8aYHzAqW0P40LA4qcv2QBY0HZPaXubOiWm/iZZ9aXkZ6bQSQVRSQVRUfnBCbHwgCAxKMX+PptB/m1ect4NdSsWT4QkWfWlyuK2aDMcq7Ng3jZVEh0TM/NHK5HB1BEJaZCMmJmfRmRVJTrO2kKkfhz+4cFgPZSe1uPoYaaNexs6GDF4c4b4PX/Tfzw/TOuDvUxvWQq5DY4lZut6cuexQY8XXfy7Bn3kvmpwMOJcU/X2ctWVw/Z1y2mQrKeMtY69f8oJHKl5uWuConYy6rlm0tTTiDXN73bMdSjuQIl0hO1var6NAHVr5nVOgFXoD19CwAgO7q1QFBrwJ6+haDWAADwO9eKKnRY+3+VdvkKkZuQGfiVh95vI5+LQSuqlv7jp0+5A4lUJp+LAaFbyI4dM6FIvycP+a3M5tIUNuduVkzfWzChpj/lLBCzmY/Ivls5VIi+WVBrwEhfP1ife416uIyOzspTt5hdwWJ2Bcm3bdDDZcskPHvo8fTrmpQZjycc/Xq4jOvx35U16gCG7ud66KjeGRhLMvv1cNmiDOkf6euv3zpEK0Pig5fPq6/UdhlF51WB7EYTnQvfy3zb7fdt5LJzB9AJW21l564lq7cyDqB6K+PwkOxIthWmh/b1LXMGsnKuQvRFsnLuU0YPkhG1oopEbwGzpXt8D8lUirTurstoaWnC0P0hrBYWFFW2d1p3G/lnHcErFw2ZW0PrbqNZLqIOALZCoiMNQzcCI00hUiYahvYO/cd5QAaIGwzrHC1QzWRH+nndWzj8ZcGAoUtlmjod14SVjPZKd9dlAODCAECAtTj52VggvAO8ABkgqtFeqQYDAAF6gIhGIDwfAv9rx+R/AKypqe6cFtKDAAAAAElFTkSuQmCC", "cr": "<svg viewBox=\"0 0 22 11\" shape-rendering=\"crispEdges\"><rect x=\"10\" y=\"0\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"11\" y=\"0\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"9\" y=\"1\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"10\" y=\"1\" width=\"1\" height=\"1\" fill=\"#e8fff8\"/><rect x=\"11\" y=\"1\" width=\"1\" height=\"1\" fill=\"#e8fff8\"/><rect x=\"12\" y=\"1\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"2\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"9\" y=\"2\" width=\"1\" height=\"1\" fill=\"#e8fff8\"/><rect x=\"10\" y=\"2\" width=\"1\" height=\"1\" fill=\"#ffffff\"/><rect x=\"11\" y=\"2\" width=\"1\" height=\"1\" fill=\"#e8fff8\"/><rect x=\"12\" y=\"2\" width=\"1\" height=\"1\" fill=\"#8ff0d4\"/><rect x=\"13\" y=\"2\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"3\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"3\" width=\"1\" height=\"1\" fill=\"#e8fff8\"/><rect x=\"9\" y=\"3\" width=\"1\" height=\"1\" fill=\"#ffffff\"/><rect x=\"10\" y=\"3\" width=\"1\" height=\"1\" fill=\"#e8fff8\"/><rect x=\"11\" y=\"3\" width=\"1\" height=\"1\" fill=\"#8ff0d4\"/><rect x=\"12\" y=\"3\" width=\"1\" height=\"1\" fill=\"#8ff0d4\"/><rect x=\"13\" y=\"3\" width=\"1\" height=\"1\" fill=\"#3fb39a\"/><rect x=\"14\" y=\"3\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"2\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"3\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"4\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"4\" width=\"1\" height=\"1\" fill=\"#e8fff8\"/><rect x=\"8\" y=\"4\" width=\"1\" height=\"1\" fill=\"#e8fff8\"/><rect x=\"9\" y=\"4\" width=\"1\" height=\"1\" fill=\"#8ff0d4\"/><rect x=\"10\" y=\"4\" width=\"1\" height=\"1\" fill=\"#8ff0d4\"/><rect x=\"11\" y=\"4\" width=\"1\" height=\"1\" fill=\"#8ff0d4\"/><rect x=\"12\" y=\"4\" width=\"1\" height=\"1\" fill=\"#3fb39a\"/><rect x=\"13\" y=\"4\" width=\"1\" height=\"1\" fill=\"#3fb39a\"/><rect x=\"14\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"16\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"17\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"18\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"1\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"2\" y=\"5\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"3\" y=\"5\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"4\" y=\"5\" width=\"1\" height=\"1\" fill=\"#fff0a8\"/><rect x=\"5\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"5\" width=\"1\" height=\"1\" fill=\"#8ff0d4\"/><rect x=\"8\" y=\"5\" width=\"1\" height=\"1\" fill=\"#8ff0d4\"/><rect x=\"9\" y=\"5\" width=\"1\" height=\"1\" fill=\"#8ff0d4\"/><rect x=\"10\" y=\"5\" width=\"1\" height=\"1\" fill=\"#8ff0d4\"/><rect x=\"11\" y=\"5\" width=\"1\" height=\"1\" fill=\"#3fb39a\"/><rect x=\"12\" y=\"5\" width=\"1\" height=\"1\" fill=\"#3fb39a\"/><rect x=\"13\" y=\"5\" width=\"1\" height=\"1\" fill=\"#3fb39a\"/><rect x=\"14\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"15\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"16\" y=\"5\" width=\"1\" height=\"1\" fill=\"#fff0a8\"/><rect x=\"17\" y=\"5\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"18\" y=\"5\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"19\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"0\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"1\" y=\"6\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"2\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"4\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"5\" y=\"6\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"6\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"6\" width=\"1\" height=\"1\" fill=\"#8ff0d4\"/><rect x=\"9\" y=\"6\" width=\"1\" height=\"1\" fill=\"#8ff0d4\"/><rect x=\"10\" y=\"6\" width=\"1\" height=\"1\" fill=\"#8ff0d4\"/><rect x=\"11\" y=\"6\" width=\"1\" height=\"1\" fill=\"#3fb39a\"/><rect x=\"12\" y=\"6\" width=\"1\" height=\"1\" fill=\"#3fb39a\"/><rect x=\"13\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"14\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"15\" y=\"6\" width=\"1\" height=\"1\" fill=\"#8ff0d4\"/><rect x=\"16\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"18\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"19\" y=\"6\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"20\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"0\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"1\" y=\"7\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"2\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"5\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"7\" width=\"1\" height=\"1\" fill=\"#8ff0d4\"/><rect x=\"7\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"9\" y=\"7\" width=\"1\" height=\"1\" fill=\"#8ff0d4\"/><rect x=\"10\" y=\"7\" width=\"1\" height=\"1\" fill=\"#3fb39a\"/><rect x=\"11\" y=\"7\" width=\"1\" height=\"1\" fill=\"#3fb39a\"/><rect x=\"12\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"13\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"14\" y=\"7\" width=\"1\" height=\"1\" fill=\"#8ff0d4\"/><rect x=\"15\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"18\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"19\" y=\"7\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"20\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"1\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"2\" y=\"8\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"3\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"8\" width=\"1\" height=\"1\" fill=\"#8ff0d4\"/><rect x=\"8\" y=\"8\" width=\"1\" height=\"1\" fill=\"#8ff0d4\"/><rect x=\"9\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"10\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"11\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"12\" y=\"8\" width=\"1\" height=\"1\" fill=\"#8ff0d4\"/><rect x=\"13\" y=\"8\" width=\"1\" height=\"1\" fill=\"#8ff0d4\"/><rect x=\"14\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"17\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"18\" y=\"8\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"19\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"2\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"3\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"4\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"5\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"6\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"9\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"10\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"11\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"12\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"13\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"14\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"15\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"16\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"17\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"18\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"3\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"4\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"5\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"9\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"10\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"11\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"12\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"13\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"14\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"15\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"16\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"17\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/></svg>"}, "rainbow": {"l": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACQAAAA4CAYAAACVFFp4AAAC1ElEQVR42u2ZMWgTURzGvxwli/E8jgyhHnSVG+riZB2LFHXP4FAQDU4GlRIognSphEK1TiIi2C2CiCK1phUi1NKhQ1rxnAtpbUCOmKZLB+tg/4/3LrlLzub+ieBb/nzcu/B73/veu8u9GEK2YXv0EBG2WFiIja9L6BkQgcgQ299/9gbIC0Mgk/ce8QMN26OHQSAvZs/wAXlhCESGOHv+GQ9QEIwMkRnPRgY00Gol+cEQyOqnb9EDUYBbwcggP9wKkqYl7um21rxTJQfXCwNAuTkKrcmC3JGnaW/fFc7QiKKsWtB8Zsaz+LJeVUYSddVouuTsyI3LGV+H5Oy8fb2EpGmJ4HFU3ynb23fZYZKm5Q908oTJDtPWob7IkOyQnP7c/Ws8q6xTh/JTz0ON9OqNke7vQ8fZeefyhVD9s7l0a6Dq2nzLfShqTQPQ0GftP9BfAzWOVplbq7BWX6DE0T5kGhZu3r4C07CwW3dgGhbcWgWmYYnr3dQdOfTk4Tvs1h1srF5XoOi6V089uBt4PUgHOkSdCQan0ijOxts6NZcvhHImm0sLrQFA8WMZC+9XFKBXL98oMNW1eVQ/XP7zH23M6cipTvVcviC0r0PUOaXb4nW2VCyjVCxjetFGSreVH+1W9QWSR5LSbVy8cwAACsxxnQmVIe9cp3S7yZkoVtlAJw5RjUPv3T5ExNy6bYa49b/3cHXrO6y6LZCpD7JqrV+cIa31izOkm4BKxbJCzF3bOmTqg3DrO2y6bYaoM5duAlqoZTA55iBhJJTOXDVGn/RmHs9ga2sbK5/Xccl4iulFG/FfurIa5JFEpQP3oQOtzp4lxSEATS41ag3+R8emsxybuDXhmyXvqouyxrwfzuUsARBOAWBxS2Ro01kWcENDp3Fh5JziFAAkjIRwjPXwxZsncooaOcZ6PCVDARBgXjj2A7wgsJ4dcRKUDNY3h8AyXM+AOI/JfwPKRpcn3dsmigAAAABJRU5ErkJggg==", "m": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAA4CAYAAAD0DHg6AAABT0lEQVR42sVXMUsDMRj98tGxSAk3nQcFp8Oh0w0HOkoHx1sKDg4Oji24dHWtsz+iu+Du4l/wD5x1KeHsH4iDpCag9PK9gFke7wv38r6XBC5qcnphCRjKWgsJDN4/PglycH1zD7bQrTEBOMTH1RMW4uvLGxQib00bFGI5Z7oICrF870CK6urywSbJQIqc6YK2piUpMvJxpgvcgZrWcyxEt69STOcAPomHzv5iOft1Hm+BwIELmO67JymqaT23pmtJj37SjeHsiK8cw4NdkDjhPistlrM/54MMJKiqsrG+MhFRDGdf0Z/sy1VVNmmOsp9uDE/nQH4XdpugEMvTtSB1gjtwSlJUVdlYs9uQPsoDe305O+Irx3B2RIrqJK/3IfrKfTm7XnzlGB44EG2jryhB3AF6GwfD0RB7L6zvcuxn+7m7xVo4P6swgfH4mP71xfIFIcrV6d+VIw4AAAAASUVORK5CYII=", "r": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACQAAAA4CAYAAACVFFp4AAADM0lEQVR42tWZwWsTQRjF3y4hF2MaQi+2hYInrdBeepC24KVK0R6FoqKBEkNPpq2UYhFqoUQqWC14KFqEFoR6KlSpmlRsQUMPCkmlqX9AjAbKEqNeesh6iLOdzc5ONroz0bl8fDszm9+8eTOTZJT2tl4dAst2Zl2ppb2i67pQoI4Tp2uCU7K5glCg5iMNFjgemHJl8JZQoNj0sAmsGpSiF5aFAYVGP3HBWFCKSFOnk2ELXGx6mAulPJh5Jgzo4eKcCc4JlHLx7B1hQF2njpvAWFCVnlL3tKzpJW7myc1drK4kEAlFEQlF0dG1gMXZYwCAiZv38fnLN6R3Eqb+amOwxfRARJ7c3AUAC5QxnTsJEC8bComOqysHShAoohJTIRkxubmLSCjK9Z00hUj8/lMzAdBeam/r1dXGYAv2tCxY8dLVbvDq/yR+fJ/HhfOXmV4yFLLr/OTRu5o+bHxy0FG7w4eC9lPmpgIzU48dtauctrp6qHLfYioka5Wx9qn/RyGROzUvt1VIxFlWLc9vLVmB7Eij4wOoR7EFmpt5WtOL3BqA6tbIah2ALZBWKM+p7GgLFAy0QCtkEQyU3e92vq8WLfU/eDs1aUyPwK38azGDdDJsQJF6H+8sE6lMOhkGGgYQn/ValHLkIbeVyW8tIf/qXPl7T1/GgHoT/2CCWHvxFvHXKauHSBwa6QfrudPoLfnR0bUAANiIp7ARTyH2sg3ekt80CMcemr/3vCZlpm5ft9R7S36cGd0v/+T5DUPXC11lkzfuMuu9Jb9JGVI/NNJfv32IVobE2OR89Z26UkbReVWgSqOJzoWfZa6d9loxZx6J5Ny6yvxN5rmWnNt7qM7KWFdZnZWxeEh2JMcK00NaMWeMQFbOVYhuJCvnrjK6k4y4rxYx0ZfBWiHC95BMpUjp6e5Ea2szxq6NYTuzrqiyveML+Ph3HUebTuoyjwZfwGdMF1EHAFsh0ZGGoQuBkaYQmSYahvYO/ce5RwaIHQzrHs1TzWR/Uyb6Mge/LBgw9FQZpl4ebRI2ZbRXero7AYALAwAe1ubkZmGB8C7wPKSDqEJ7pRoMAHjoDiIKgXB8CfyvXZP/Aoopphg6kIHXAAAAAElFTkSuQmCC", "cr": "<svg viewBox=\"0 0 22 11\" shape-rendering=\"crispEdges\"><rect x=\"10\" y=\"0\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"11\" y=\"0\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"9\" y=\"1\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"10\" y=\"1\" width=\"1\" height=\"1\" fill=\"#ffffff\"/><rect x=\"11\" y=\"1\" width=\"1\" height=\"1\" fill=\"#ffffff\"/><rect x=\"12\" y=\"1\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"2\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"9\" y=\"2\" width=\"1\" height=\"1\" fill=\"#ffffff\"/><rect x=\"10\" y=\"2\" width=\"1\" height=\"1\" fill=\"#ffffff\"/><rect x=\"11\" y=\"2\" width=\"1\" height=\"1\" fill=\"#ffffff\"/><rect x=\"12\" y=\"2\" width=\"1\" height=\"1\" fill=\"#ffd1f0\"/><rect x=\"13\" y=\"2\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"3\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"3\" width=\"1\" height=\"1\" fill=\"#ffffff\"/><rect x=\"9\" y=\"3\" width=\"1\" height=\"1\" fill=\"#ffffff\"/><rect x=\"10\" y=\"3\" width=\"1\" height=\"1\" fill=\"#ffffff\"/><rect x=\"11\" y=\"3\" width=\"1\" height=\"1\" fill=\"#ffd1f0\"/><rect x=\"12\" y=\"3\" width=\"1\" height=\"1\" fill=\"#ffd1f0\"/><rect x=\"13\" y=\"3\" width=\"1\" height=\"1\" fill=\"#8ac8f0\"/><rect x=\"14\" y=\"3\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"2\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"3\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"4\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"4\" width=\"1\" height=\"1\" fill=\"#ffffff\"/><rect x=\"8\" y=\"4\" width=\"1\" height=\"1\" fill=\"#ffffff\"/><rect x=\"9\" y=\"4\" width=\"1\" height=\"1\" fill=\"#ffd1f0\"/><rect x=\"10\" y=\"4\" width=\"1\" height=\"1\" fill=\"#ffd1f0\"/><rect x=\"11\" y=\"4\" width=\"1\" height=\"1\" fill=\"#ffd1f0\"/><rect x=\"12\" y=\"4\" width=\"1\" height=\"1\" fill=\"#8ac8f0\"/><rect x=\"13\" y=\"4\" width=\"1\" height=\"1\" fill=\"#8ac8f0\"/><rect x=\"14\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"16\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"17\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"18\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"1\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"2\" y=\"5\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"3\" y=\"5\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"4\" y=\"5\" width=\"1\" height=\"1\" fill=\"#fff0a8\"/><rect x=\"5\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"5\" width=\"1\" height=\"1\" fill=\"#ffd1f0\"/><rect x=\"8\" y=\"5\" width=\"1\" height=\"1\" fill=\"#ffd1f0\"/><rect x=\"9\" y=\"5\" width=\"1\" height=\"1\" fill=\"#ffd1f0\"/><rect x=\"10\" y=\"5\" width=\"1\" height=\"1\" fill=\"#ffd1f0\"/><rect x=\"11\" y=\"5\" width=\"1\" height=\"1\" fill=\"#8ac8f0\"/><rect x=\"12\" y=\"5\" width=\"1\" height=\"1\" fill=\"#8ac8f0\"/><rect x=\"13\" y=\"5\" width=\"1\" height=\"1\" fill=\"#8ac8f0\"/><rect x=\"14\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"15\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"16\" y=\"5\" width=\"1\" height=\"1\" fill=\"#fff0a8\"/><rect x=\"17\" y=\"5\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"18\" y=\"5\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"19\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"0\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"1\" y=\"6\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"2\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"4\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"5\" y=\"6\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"6\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"6\" width=\"1\" height=\"1\" fill=\"#ffd1f0\"/><rect x=\"9\" y=\"6\" width=\"1\" height=\"1\" fill=\"#ffd1f0\"/><rect x=\"10\" y=\"6\" width=\"1\" height=\"1\" fill=\"#ffd1f0\"/><rect x=\"11\" y=\"6\" width=\"1\" height=\"1\" fill=\"#8ac8f0\"/><rect x=\"12\" y=\"6\" width=\"1\" height=\"1\" fill=\"#8ac8f0\"/><rect x=\"13\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"14\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"15\" y=\"6\" width=\"1\" height=\"1\" fill=\"#ffd1f0\"/><rect x=\"16\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"18\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"19\" y=\"6\" width=\"1\" height=\"1\" fill=\"#e8b84a\"/><rect x=\"20\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"0\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"1\" y=\"7\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"2\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"5\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"7\" width=\"1\" height=\"1\" fill=\"#ffd1f0\"/><rect x=\"7\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"9\" y=\"7\" width=\"1\" height=\"1\" fill=\"#ffd1f0\"/><rect x=\"10\" y=\"7\" width=\"1\" height=\"1\" fill=\"#8ac8f0\"/><rect x=\"11\" y=\"7\" width=\"1\" height=\"1\" fill=\"#8ac8f0\"/><rect x=\"12\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"13\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"14\" y=\"7\" width=\"1\" height=\"1\" fill=\"#ffd1f0\"/><rect x=\"15\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"18\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"19\" y=\"7\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"20\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"1\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"2\" y=\"8\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"3\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"8\" width=\"1\" height=\"1\" fill=\"#ffd1f0\"/><rect x=\"8\" y=\"8\" width=\"1\" height=\"1\" fill=\"#ffd1f0\"/><rect x=\"9\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"10\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"11\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"12\" y=\"8\" width=\"1\" height=\"1\" fill=\"#ffd1f0\"/><rect x=\"13\" y=\"8\" width=\"1\" height=\"1\" fill=\"#ffd1f0\"/><rect x=\"14\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"17\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"18\" y=\"8\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"19\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"2\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"3\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"4\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"5\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"6\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"9\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"10\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"11\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"12\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"13\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"14\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"15\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"16\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"17\" y=\"9\" width=\"1\" height=\"1\" fill=\"#a8721a\"/><rect x=\"18\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"3\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"4\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"5\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"9\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"10\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"11\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"12\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"13\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"14\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"15\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"16\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"17\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/></svg>"}};
  // 翅膀分成上、下兩片，拍的時候上面那片往上抬、下面那片往下展開
  // 上下兩片的分界改成斜線（原本是直角切口，拍動時看得出斷掉）；下面那片往上多畫 9 列藏在上片後面，拍開時補住縫
  const s40Seam = x => Math.max(44, Math.min(56, Math.round(58 - (x - 16) * 0.55)));
  const s40Up = (x, y) => y < s40Seam(x);
  const s40In = (x, y, part) => part === "u" ? s40Up(x, y) : !s40Up(x, y + (x <= 44 ? 9 : 0));
  const s40Url = (() => { const c = {}; return (k, part) => c[k + part] || (c[k + part] = (() => { const P = k === "mask" ? { O:"#000", D:"#000", M:"#000", L:"#000", W:"#000" } : S40C[k].P; let r = "";
    S40.forEach((row, y) => { let x = 0; while(x < row.length){ const ch = row[x]; if(ch === "." || !s40In(x, y, part)){ x++; continue; } let e = x; while(e < row.length && row[e] === ch && s40In(e, y, part)) e++; r += `<rect x="${x}" y="${y}" width="${e-x}" height="1" fill="${P[ch]}"/>`; x = e; } });
    return "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S40[0].length} ${S40.length}" shape-rendering="crispEdges">${r}</svg>`); })()); })();
  const FEATHER = `<svg viewBox="0 0 5 9" shape-rendering="crispEdges"><rect x="2" y="0" width="1" height="1" fill="#6a6a80"/><rect x="1" y="1" width="3" height="5" fill="#fff"/><rect x="0" y="2" width="1" height="3" fill="#d4d4e4"/><rect x="2" y="6" width="1" height="3" fill="#9a9ab0"/></svg>`;
  // 稱號的語言（12/25）：可以跟介面不一樣，例如介面中文、稱號用日文。只存這支手機（mw_ttlLang），auto＝跟著介面
  const TTL_LANGS = [["auto","跟著介面"],["zh","繁體中文"],["zhs","简体中文"],["yue","廣東話"],["en","English"],["ja","日本語"],["ko","한국어"]];
  const ttlLang = () => { const v = store.get("mw_ttlLang"); return TTL_LANGS.some(x => x[0] === v) ? v : "auto"; };
  function ttlNm(name){ const L = ttlLang(); if(L === "auto") return esc(name);
    const T = window.MEOW_TTL || {}, v = L === "zh" ? name : (T[L] && T[L][name]) || name;
    return `<span data-noi18n class="tNm">${esc(v)}</span>`; }
  function s40Html(n, name, sm, wc){
    const k = validWc(wc), C = S40C[k], st = `--gl:${C.gl};--hc:${C.hc};--b1:${C.b1};--b2:${C.b2};--ol:${C.ol};--wmu:url('${s40Url("mask", "u")}');--wmd:url('${s40Url("mask", "d")}')`;
    const w = `<span class="twi"><span class="wp d"><img src="${s40Url(k, "d")}" alt=""><span class="shn"></span></span><span class="wp u"><img src="${s40Url(k, "u")}" alt=""><span class="shn"></span></span></span>`;
    return `<span class="ttlW hw s40${sm ? " sm" : ""}" style="${st}"><span class="twg l">${w}</span><span class="twg r">${w}</span><span class="halo"></span>`
      + `<span class="ttl t40${sm ? " sm" : ""}" style="--pl:url('${S40PL[k].l}');--pm:url('${S40PL[k].m}');--pr:url('${S40PL[k].r}')"><span class="pcr">${S40PL[k].cr}</span><span class="psh"></span><span class="tlv">Lv${n}</span>${ttlNm(name)}</span>`
      + `<span class="spk a">${icon("twk",{O:C.hc})}</span><span class="spk b">${icon("twk",{O:"#fff"})}</span><span class="spk c">${icon("twk",{O:C.gl})}</span><span class="spk d">${icon("twk",{O:C.hc})}</span>`
      + `<span class="fth a">${FEATHER}</span><span class="fth b">${FEATHER}</span></span>`;
  }
  const ANGEL_W1 = [".................................OOOOO..", "..............................OOOOOOOOO.", ".............................OOOOOWWWOOO", "............................OOOWWWWWWWOO", "...........................OOOWWWWWWWWWO", ".........................OOOOWWWWWWWWWWO", "........................OOOOWWWWWWWWWWWO", ".......................OOOOWWWWWWWWWWWWO", "......................OOOWWWWWWWWWWWWWOO", "....................OOOOWWWWWWWWWWWWWWOO", "..................OOOOOWWWWWWWWWWWWWWOOO", "...............OOOOOOWWWWWWWWWWWWWWWOOO.", "............OOOOOOOWWWWWWWWWWWWWWWWOOO..", ".......OOOOOOOOOOWWWWWWWWWWWWWWWWWOOOO..", ".....OOOOOOOOWWWWWWWWWWWWWWWWWWWWOOOOO..", "...OOOOOWWWWWWWWWWWWWWWWWWWWWWWOOOOWWOO.", "..OOOOWWWWWWWWWWWWWWWWWWWWWWWOOOOOWWWOO.", ".OOOOWWWWWWWWWWWWWWWWWWWWWOOOOOOWWWWWOO.", ".OOOWWWWWWWWWWWWWWWWWWWWWWOOOOWWWWWWWOO.", "OOOWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWOO.", "OOWWWWWOOOWWWWWWWWWWWWWWWWWWWWWWWWWWOOO.", "OOWWWWWOOOOWWWWWWWWWWWWWWWWWWWWWWWWOOO..", "OOWWWWWWWOOOWWWWWWWWWWWWWWWWWWWWWOOOO...", "OOWWWWWWWWOOOWWWWWWWWWWWWWWWWWOOOOOO....", "OOWWWWWWWWWOOWWWWWWWWWWWOOOOOOOOOO......", "OOWWWWWWWWWOOWWWWWWWWWWWOOOOOOOO........", "OOOWWWWWWWWOOWWWWWWWWWWWWWWWWWOO........", "OOOWWWWWWWOOOWWWWWWWWWWWWWWWWOOO........", ".OOOOWWWWOOOWWWWWWWWWWWWWWWWOOO.........", "..OOOOOOOOOWWWWWOOOOWWWWWWWOOO..........", "....OOOOOOWWWWWWOOOOOOOOOOOOO...........", ".......OOOOWWWWWWWWWOOOOOOO.............", "........OOOOOWWWWWWOOOO.................", "..........OOOOOOOOOOOO..................", "............OOOOOOOO...................."];
  const DEVIL_W1 = [".........OOOOOO...........................", ".....OOOOOOOOOOOOOOOOOO...................", "...OOOOOOOOOOOOOOOOOOOOOOOO...............", "...OOOOOOOOOOOOOOOOOOOOOOOOOOO............", "....OOOOOOOOBBBBBOOOOOOOOOOOOOOOO.........", "....OOOOOOOOOMMMMMMMMMMMBBBOOOOOOOO.......", "....OOOOOOOOOOBMMMMMMMMMMMMMMMBBOOOOOO....", "....OOOOOOOOOOOBMMMMMMMMMMMMMMMMMBOOOOOO..", ".....OOOOOBOOOOOBMMMMMMMMMMMMMBOOOOOOOOOO.", ".....OOOOOOMBOOOOBMMMMMMMMMMMOOO..........", "......OOOOOMMMOOOOBMMMMMMMMMOO............", "......OOOOOBMMMOOOOBMMMMMMMOO.............", "......OOOOOOMMMMBOOOMMMMMMOO..............", "......OOOOOOMMMMMBOOOMMMMBO...............", "......OOOOOOBMMMMMMOOOMMMOO...............", "......OOOBOOOMMMMMMMOOOMBO................", ".....OOOOMOOOMMMMMMMMOOMOO................", "....OOOOBMOOOBMMMMMMMMOOOO................", "..OOOOOBMMMOOBMMMMMMMMBOOO................", ".OOOOOBMMMMOOOMMMMMMMMMBOO................", "OOOOBMMMMMMBOOMMMMMMMBOBOO................", "OOOMMMMMMMMMOOMMMMMOOOOOOO................", "OOOOOOBMMMMMOOBMMBOO......................", ".OOO.OOOOMMMBOOMBOO.......................", "........OOOMMOOMO.........................", "..........OOMOOOO.........................", "...........OOBOO..........................", "............OOOO..........................", ".............OOO..........................", ".............OOO..........................", "..............OO..........................", "..............OO..........................", "...............O.........................."];
  const WING_SVG = {
    // 天使翅膀基礎版：像素風（站長給的參考圖），疊在稱號兩側上面
    angel: e => pix(ANGEL_W1, { O:e, W:"#ffffff" }, { pad:0 }),
    // 小惡魔翅膀基礎版：像素風（站長給的參考圖）
    devil: () => pix(DEVIL_W1, { O:"#1a1720", B:"#34303e", M:"#857f94" }, { pad:0 }),
  };
  const WING_EDGE = { 7:"#8a7cf0", 8:"#5fb8f0", 9:"#ff9ec4", 10:"#e0b54a", 11:"#d9a521" };
  const TTL_IC = { 3:()=>icon("heart"), 4:()=>icon("heart",{K:"#6fcf9f",W:"#fff",O:"#2f9467"}), 6:()=>icon("crown") };
  // ---- Lv40 小惡魔大翅膀（站長給的參考圖描成像素）：灰黑和紅黑兩種顏色，拍到側面時互換；尾巴 8 字形纏著名牌，尾巴尖會輕輕甩 ----
  const D40 = {"pl": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACQAAAA4CAYAAACVFFp4AAAC2ElEQVR42u2ZP2gTURzHv7lcbnAxWAgWA+0QiBRsO2SpFroUp44OTuLUpaYSbBYRxFETraYGlw41Q5RSFKQo1DoItVOGpGBRcEghpSHQ0q75Qx3s73h3l7vL2dwvV+hbfnx5747P+/5+7x3czweHY3ho8hguDp9TiNLPr+gZEIGIELt7R70B0sMQyMNHL/mBhocmj61A3l69wAekhyEQEWJkaY0HyApGhJgei7gGJLc7SWYwBLK58sF9ICrgdjAiSKVRRzigqM90W0v6VImFq4cBoHnYDS2JgtwR03TQaqrO0I7cjJJVPqfHIvj18ZNmJ25HidIl1o44uJwxdUisneV37xEOKGrhcUTTlB20muww4YBiDnTJL7PD2DrkiRoSHRKr/3E2w3PKOnXoycyso53efvG0+/fQaW7edDzhaP3cwnx7oNJiru095LamDUjw2DgH+m+go5NTVmvWWaMp0MWTeygkK5h59RwhWcHhYAwhWUGtWUdIVtT5buqOHMref4DDwRhKd29qoGher5+9yVrOW2lLh2gxwSCZRK5ZtXUqHU84cmZuYV7VEgCsfSvi85cNDVA+n9fAlBZzKEWvAQCmKsWOnOpUp+MJVctmDqk7KBcwsgTkACxXqwCA1fAoguWC5qXdiqYpE3cSLBdwR75sgDmtM45qSJ/rYLlgcMaNUyZ34pAa/2yiZjXv5j1ExNzatoa49dn7uO63GqzaFqjPH2DVklecIS15xRnSBiD6PBAxd7R1qM8fwH6rwaZta4gWc2kDUOXWPUxViuiPTmgWc0Vpa3vdl5xNYmDgCsZvxAxp43bK8h5SItfZa0kDRC5R2np2yihtZrWkP3VuRp/+x3kqk8LOzi42fhT+/QxYeY3V8CgAYO/3d76P69b2uk+fOtEpAOiPTqiOsTZfUpkUABicokGOsbanRCgAKpgejr2BZwXWsxYnQYlgnmkCi3A9A+Jsk/8Fl8m+XdldZ/oAAAAASUVORK5CYII=", "pm": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAA4CAYAAAD0DHg6AAABQ0lEQVR42sWXsUoDQRCGZze3W2xjQAyIB2kED4tUaUSJjaWllYVFilSWeQDfIEWewDfyIU6EQArbu4S1kNVdUNiZfyHT/Py73H/fzN4WpyaXd56AUt57KKB6//gkiOBp/oIRvDYOI0CHWC2uzjGCx6MRRKDbvksWuL4cgVQPT6BrY6ntO5KqRh6ujcUJ1MwNsSHWxhIRkVTLEYTi+uy7sFyv/r4LcAsEFh6w2X33JFU1c0O/2XU0qn6ny/E6mDiZ45NTkJDonDct16t/95MZSFQ11vk4mYiI43WcGG/metVYV+ZTjqfL8eUIxAHbfZ8scH25FqQkOEFIkqpqrPPbfU/HA5Pg5XodTJzM8ToYqaqTgfkZYpyc63XoJU7m+IRAdIxxokRxAvQ2VqcXt1jAffuGBbQPz1jAzfUUCxiPzw77x/IFS0nMfGZQTGYAAAAASUVORK5CYII=", "pr": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACQAAAA4CAYAAACVFFp4AAADMklEQVR42tWZT0gUURzHv7PO7qGLUCSJgh4WDCPtIIF/wIvtaU+xh+hgUiDFqtmfTYjAAhGSrKwkCA/mRVkWg4gCtVtM1x1B8bDHqRbB0EuH2ZXpYG98s/Pm7WzNe2vv8uM3773Zz/u+7/zesKO0tfZZENjWN9eUSsYrlmUJBWo/c6EiOMX4visUqKG+1gXHA1P6rz4UCjQ5MeoAKwelWFNTwoCubP3igrGgFJGm1gdiLrjJiVEulPLq2nVhQG++5hxwfqCUy7V1woC6EhcdYCyoUk+FjILpuEmQuZZZRnpxCYOdUQx2RtE+v4K3p48BAO4/eI5vP/agb6w65ocawxHHBRG5llkGABeUvZ0bqyBethUSHdOLS4f16A8UUYmpkIyoZZYx2Bnl+k6aQiT+3C86AGgvtbX2WaHGcARGwQQrXnr6GLz+v4lb794jcb6Z6SVbIa/JS7fHKvqx8dkXvsYdr1G9tyxIBR4lR3yNK922qnqotG4xFZL1lLHq1P+jkMhKzcs9FRJxlpXL9bkFN5AX6d2Xz1CN5gn0ZPhWRTcKagGhoFZW6QI8gbaLB3sqO3oC1akRbBdN1KkH7g86j0S7XP17vEpNBtMrCCrfbe6APhCzoUh/Le8sE6mMPhADUiksFPMupXx5KGhl9LkF6C1nAQBxI2tDraUzDoiPn75g5XPW7SESkzPTYF33G82chvb5lYNX13we6XweHxrPwcxpjkX49tDszTsVKTP1etbVb+Y09KunAMCGofuFPmX3biSZ/WZOcyhD+pMz09WrQ7QyJI4nh8tX6lIZRedlgUqNJjoXfpYFdtrv7BccF2TnLqATNWHHBdm555ZVWxkXULWVcXlIdiTHCtNDO/sFewWycq5C9CBZOfcpoyfJiJFoF+JGFkZiiO8hmUqR1tPdgaamBqRGUljfXFNCsr1T39J7tJ4y8vZoJIZsdZiVWkasb+lleodsFwAoJ2vClugDk2wTDUN7h/7jXJUB4gXD+o6mljPZv7S4kT3814MBQ2+VDURPCrrRXunp7gAALgwAqKziFGRjgfA+4KlkgqhGe6UcDACopXUg6EYgfH8EPmqfyX8DopnI67qEjZsAAAAASUVORK5CYII=", "cr": "<svg viewBox=\"0 0 22 11\" shape-rendering=\"crispEdges\"><rect x=\"10\" y=\"0\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"11\" y=\"0\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"9\" y=\"1\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"10\" y=\"1\" width=\"1\" height=\"1\" fill=\"#ffd0d0\"/><rect x=\"11\" y=\"1\" width=\"1\" height=\"1\" fill=\"#ffd0d0\"/><rect x=\"12\" y=\"1\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"2\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"9\" y=\"2\" width=\"1\" height=\"1\" fill=\"#ffd0d0\"/><rect x=\"10\" y=\"2\" width=\"1\" height=\"1\" fill=\"#ffffff\"/><rect x=\"11\" y=\"2\" width=\"1\" height=\"1\" fill=\"#ffd0d0\"/><rect x=\"12\" y=\"2\" width=\"1\" height=\"1\" fill=\"#ff3a44\"/><rect x=\"13\" y=\"2\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"3\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"3\" width=\"1\" height=\"1\" fill=\"#ffd0d0\"/><rect x=\"9\" y=\"3\" width=\"1\" height=\"1\" fill=\"#ffffff\"/><rect x=\"10\" y=\"3\" width=\"1\" height=\"1\" fill=\"#ffd0d0\"/><rect x=\"11\" y=\"3\" width=\"1\" height=\"1\" fill=\"#ff3a44\"/><rect x=\"12\" y=\"3\" width=\"1\" height=\"1\" fill=\"#ff3a44\"/><rect x=\"13\" y=\"3\" width=\"1\" height=\"1\" fill=\"#8c0f18\"/><rect x=\"14\" y=\"3\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"2\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"3\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"4\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"4\" width=\"1\" height=\"1\" fill=\"#ffd0d0\"/><rect x=\"8\" y=\"4\" width=\"1\" height=\"1\" fill=\"#ffd0d0\"/><rect x=\"9\" y=\"4\" width=\"1\" height=\"1\" fill=\"#ff3a44\"/><rect x=\"10\" y=\"4\" width=\"1\" height=\"1\" fill=\"#ff3a44\"/><rect x=\"11\" y=\"4\" width=\"1\" height=\"1\" fill=\"#ff3a44\"/><rect x=\"12\" y=\"4\" width=\"1\" height=\"1\" fill=\"#8c0f18\"/><rect x=\"13\" y=\"4\" width=\"1\" height=\"1\" fill=\"#8c0f18\"/><rect x=\"14\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"16\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"17\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"18\" y=\"4\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"1\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"2\" y=\"5\" width=\"1\" height=\"1\" fill=\"#d0262c\"/><rect x=\"3\" y=\"5\" width=\"1\" height=\"1\" fill=\"#d0262c\"/><rect x=\"4\" y=\"5\" width=\"1\" height=\"1\" fill=\"#ff8a8a\"/><rect x=\"5\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"5\" width=\"1\" height=\"1\" fill=\"#ff3a44\"/><rect x=\"8\" y=\"5\" width=\"1\" height=\"1\" fill=\"#ff3a44\"/><rect x=\"9\" y=\"5\" width=\"1\" height=\"1\" fill=\"#ff3a44\"/><rect x=\"10\" y=\"5\" width=\"1\" height=\"1\" fill=\"#ff3a44\"/><rect x=\"11\" y=\"5\" width=\"1\" height=\"1\" fill=\"#8c0f18\"/><rect x=\"12\" y=\"5\" width=\"1\" height=\"1\" fill=\"#8c0f18\"/><rect x=\"13\" y=\"5\" width=\"1\" height=\"1\" fill=\"#8c0f18\"/><rect x=\"14\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"15\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"16\" y=\"5\" width=\"1\" height=\"1\" fill=\"#ff8a8a\"/><rect x=\"17\" y=\"5\" width=\"1\" height=\"1\" fill=\"#d0262c\"/><rect x=\"18\" y=\"5\" width=\"1\" height=\"1\" fill=\"#d0262c\"/><rect x=\"19\" y=\"5\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"0\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"1\" y=\"6\" width=\"1\" height=\"1\" fill=\"#d0262c\"/><rect x=\"2\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"4\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"5\" y=\"6\" width=\"1\" height=\"1\" fill=\"#d0262c\"/><rect x=\"6\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"6\" width=\"1\" height=\"1\" fill=\"#ff3a44\"/><rect x=\"9\" y=\"6\" width=\"1\" height=\"1\" fill=\"#ff3a44\"/><rect x=\"10\" y=\"6\" width=\"1\" height=\"1\" fill=\"#ff3a44\"/><rect x=\"11\" y=\"6\" width=\"1\" height=\"1\" fill=\"#8c0f18\"/><rect x=\"12\" y=\"6\" width=\"1\" height=\"1\" fill=\"#8c0f18\"/><rect x=\"13\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"14\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"15\" y=\"6\" width=\"1\" height=\"1\" fill=\"#ff3a44\"/><rect x=\"16\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"18\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"19\" y=\"6\" width=\"1\" height=\"1\" fill=\"#d0262c\"/><rect x=\"20\" y=\"6\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"0\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"1\" y=\"7\" width=\"1\" height=\"1\" fill=\"#7a0e14\"/><rect x=\"2\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"5\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"7\" width=\"1\" height=\"1\" fill=\"#ff3a44\"/><rect x=\"7\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"9\" y=\"7\" width=\"1\" height=\"1\" fill=\"#ff3a44\"/><rect x=\"10\" y=\"7\" width=\"1\" height=\"1\" fill=\"#8c0f18\"/><rect x=\"11\" y=\"7\" width=\"1\" height=\"1\" fill=\"#8c0f18\"/><rect x=\"12\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"13\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"14\" y=\"7\" width=\"1\" height=\"1\" fill=\"#ff3a44\"/><rect x=\"15\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"18\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"19\" y=\"7\" width=\"1\" height=\"1\" fill=\"#7a0e14\"/><rect x=\"20\" y=\"7\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"1\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"2\" y=\"8\" width=\"1\" height=\"1\" fill=\"#7a0e14\"/><rect x=\"3\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"8\" width=\"1\" height=\"1\" fill=\"#ff3a44\"/><rect x=\"8\" y=\"8\" width=\"1\" height=\"1\" fill=\"#ff3a44\"/><rect x=\"9\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"10\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"11\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"12\" y=\"8\" width=\"1\" height=\"1\" fill=\"#ff3a44\"/><rect x=\"13\" y=\"8\" width=\"1\" height=\"1\" fill=\"#ff3a44\"/><rect x=\"14\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"17\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"18\" y=\"8\" width=\"1\" height=\"1\" fill=\"#7a0e14\"/><rect x=\"19\" y=\"8\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"2\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"3\" y=\"9\" width=\"1\" height=\"1\" fill=\"#7a0e14\"/><rect x=\"4\" y=\"9\" width=\"1\" height=\"1\" fill=\"#7a0e14\"/><rect x=\"5\" y=\"9\" width=\"1\" height=\"1\" fill=\"#7a0e14\"/><rect x=\"6\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"9\" width=\"1\" height=\"1\" fill=\"#7a0e14\"/><rect x=\"9\" y=\"9\" width=\"1\" height=\"1\" fill=\"#7a0e14\"/><rect x=\"10\" y=\"9\" width=\"1\" height=\"1\" fill=\"#7a0e14\"/><rect x=\"11\" y=\"9\" width=\"1\" height=\"1\" fill=\"#7a0e14\"/><rect x=\"12\" y=\"9\" width=\"1\" height=\"1\" fill=\"#7a0e14\"/><rect x=\"13\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"14\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"15\" y=\"9\" width=\"1\" height=\"1\" fill=\"#7a0e14\"/><rect x=\"16\" y=\"9\" width=\"1\" height=\"1\" fill=\"#7a0e14\"/><rect x=\"17\" y=\"9\" width=\"1\" height=\"1\" fill=\"#7a0e14\"/><rect x=\"18\" y=\"9\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"3\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"4\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"5\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"6\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"7\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"8\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"9\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"10\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"11\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"12\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"13\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"14\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"15\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"16\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/><rect x=\"17\" y=\"10\" width=\"1\" height=\"1\" fill=\"#2e2a44\"/></svg>", "tf": "data:image/png;base64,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", "tb": "data:image/png;base64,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AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIBp+QMMfoZZFXWBogAAAABJRU5ErkJggg==", "N": 12, "TW": 212, "TH": 88, "TX": -30, "TY": -34};
  // 惡魔翅膀的配色（兩個人一起換）：平常的顏色 → 拍到側面換成第二個顏色
  const D40C = {"red": {"n": "灰黑・血紅", "gl": "255,40,60", "Ai": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEsAAABoCAYAAAC5dg1yAAACuUlEQVR42u2asWrbUBSGj4xsrzKSCJRC0GKbQMgSisHQLq6XzFm6tEvpm/QF2qV0aZcufYp27AMYO4sIlIKRL/IqaVCnc7mWHfn6ttBy7/8tiSMy5M9//nvO0SUCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACA/55ur1/b/Pd18C/+B2LZ7ioiIt9UiKosPNec5esIFUQxDcJQ/iwXgrabrHZNLM+ktJLRmK4nE7pPU7pbLGi7yYiIKIhiyn799JzLLBaqKguvKgsvGY2lIOlqSV8/f6LzJKFBGFIQxdR0H9oA5Vm316+ns3kdP3q8872Tp2FbgKvPtpuMktGYsvXaXWe18eL1G+mo4eVV3e315Weoo5TfdDbfEWk6m9dv372vuTShkpJTqlBN0TDuKGH/5OkzIiJKV0v57HoyISKiH9+/URDFcFXTMWpG8VeUYUvAqyWoliXUORL2qruwdXiAbL2WvZYLedUxLUP1cxDFcj50dpA+tolQXcVi2by6+aMyZIFQhkdQ50BX+quOaQnGZ2d7z2wXzchZw4sLulssnHIVkeYOnlH3VS6cfsbO4obz+c2NdNWhsHe+dWBHcajzIH2oBG3ewfu6A/QgDPmtjnNZ1SoWi8QvKXIhdtYyrq5i/LbuPBdCO4/Yec6ehroiqcI6cxqqGXXq6TYIQ+vf7nQOvW0+RSgXHLUn1vDyqm7u108tz0MjkJVipaul8SmXC2G9UEc7+CCKH9xPsbs4q3hr6oxYanlVZeFxN9620MuFkM6yXTAp1u3LV633HNoE41PQmcz68vGDx9eLSPOySDPoz5MEWwdd7tMUYum6y/bM8k1+qSoLT+32uTG1vUE1LkO1J9tuMvdmw1NoLvmcnA1N80tnTMJpqMB3tSCWhrtsbx3+CrifBQAAAAAAAAAAAAAAAADs8Rtf/knH/nbSVgAAAABJRU5ErkJggg==", "Bi": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEsAAABoCAYAAAC5dg1yAAACrElEQVR42u2aQWrbQBSGf8njSKEmEaUgQwvBB+gim2ICuURX3eQEAZ+kt+gmqxwjeJcDdGEKycKQRRYOSNY46qK8yasT2xO10DLzf2As2Sv//ufN/94IIIQQQgghhBBCCCGEEEIIIYQQQgghhBBCCCGEkP+efs+0If++lH/xPxArdFcBgOkqRLOySWzOMj5ClanByOTus5mtMAfa2MRKuiyt8d4A5weHuKprXD7cY/5oAQBlanDTVEl0NUuEalY2aVY2Ge8NnCDT5QJnd7c4yTKMTI4yNVh3H2OA+q7fM+2kGLYf+vlv11HuhtsKuP5u/mgx3hvguq7iddY2Lsoj56jT/aLt94y7Z85Sy29SDNuzu1vnouMsx/ePn1yRJ6pOaTfp60kxbGMIpt5CiSD6dVEeuevQC3ynnVHXKHmXV/Q1a31n/PbuvdsF5Z14FPt1d3E33MB1XbmsVaYGHNFsyFn6vkxNFNEh6boExUniKhEr5NHNHy1DEYjLcAe6D4xBqE5iyRI8zp43zaGL1slZn98UuHy4j8pVgOcMXtDtTIyNc/ralufr29K56qViH310EEdJUZ8uFxuXYMgzeOPbQI9M/utURx1OgKc7TyJJg6xF2iVUVM7S6XxmK+96JM6Ldjf0FUkLG41Yuka9dncT0W6aKp7oIAM9X2Jw1DOxTveLVseCLsvzpRYoSLGmy0XnODCzVfBC7UzwZWo2zqfEXSOTY2RyNzWNRiy9vJqVTSQzbRvozWzlnBW6YKk+sdn2nMM2wfTpdBRifZn/SOTxIngeia0X+pMs49TBl6u6pli+7gq9ZnXKCs3KJjrtSzCNujfcFSv06Q5sxUkpPEcxkrcolkf98mmTuBsqzg8OKZavu0KPDn8F/dgk1SCEEEIIIYQQQgghhBBCAAA/AX3XTuoJTHXwAAAAAElFTkSuQmCC", "Am": "data:image/png;base64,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", "Bm": "data:image/png;base64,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", "Ao": "data:image/png;base64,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", "Bo": "data:image/png;base64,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"}, "purple": {"n": "灰黑・暗紫", "gl": "170,80,255", "Ai": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEsAAABoCAYAAAC5dg1yAAACuUlEQVR42u2asWrbUBSGj4xsrzKSCJRC0GKbQMgSisHQLq6XzFm6tEvpm/QF2qV0aZcufYp27AMYO4sIlIKRL/IqaVCnc7mWHfn6ttBy7/8tiSMy5M9//nvO0SUCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACA/55ur1/b/Pd18C/+B2LZ7ioiIt9UiKosPNec5esIFUQxDcJQ/iwXgrabrHZNLM+ktJLRmK4nE7pPU7pbLGi7yYiIKIhiyn799JzLLBaqKguvKgsvGY2lIOlqSV8/f6LzJKFBGFIQxdR0H9oA5Vm316+ns3kdP3q8872Tp2FbgKvPtpuMktGYsvXaXWe18eL1G+mo4eVV3e315Weoo5TfdDbfEWk6m9dv372vuTShkpJTqlBN0TDuKGH/5OkzIiJKV0v57HoyISKiH9+/URDFcFXTMWpG8VeUYUvAqyWoliXUORL2qruwdXiAbL2WvZYLedUxLUP1cxDFcj50dpA+tolQXcVi2by6+aMyZIFQhkdQ50BX+quOaQnGZ2d7z2wXzchZw4sLulssnHIVkeYOnlH3VS6cfsbO4obz+c2NdNWhsHe+dWBHcajzIH2oBG3ewfu6A/QgDPmtjnNZ1SoWi8QvKXIhdtYyrq5i/LbuPBdCO4/Yec6ehroiqcI6cxqqGXXq6TYIQ+vf7nQOvW0+RSgXHLUn1vDyqm7u108tz0MjkJVipaul8SmXC2G9UEc7+CCKH9xPsbs4q3hr6oxYanlVZeFxN9620MuFkM6yXTAp1u3LV633HNoE41PQmcz68vGDx9eLSPOySDPoz5MEWwdd7tMUYum6y/bM8k1+qSoLT+32uTG1vUE1LkO1J9tuMvdmw1NoLvmcnA1N80tnTMJpqMB3tSCWhrtsbx3+CrifBQAAAAAAAAAAAAAAAADs8Rtf/knH/nbSVgAAAABJRU5ErkJggg==", "Bi": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEsAAABoCAYAAAC5dg1yAAACnUlEQVR42u2au2obQRRA79pavASERBACqVoCIqDKVUCdalX6hFSp1aTxB6TOb6TTJ7gzuFKVxs12AmGMhMFILGJSJHczeu54E0iYOQcMshcXPr6vubMiAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP898eWV8fnvu+Bf/A9k+R5VIiK1qiLy7SYKLbJqLqIacUfaSVr8bLHOZCVzE5qsqEpq9eoDGXcnMlveyv3TVFb5XEREGnFHHtdZFGRns2X1m0MTX16ZVpIafXbTn5p+c2haSWpaSWr6zWFw0VZasFXWqDsp5OnnILvhuQJuP1vlc+nVB5K9zHbqGvzipj8tImo/PbFjpd+oO9mRNOpOzPTj0uzXuOBF6ZeK2peGrL2CbkvTjqiffS/wlTqjXaPsUYLIOlHg7RS00xI7JcXeji62DifIXmbFrNWIO6xoTqWh/X0j7hTnw2AP0mWbCDuqVJbPq5s/SkMVRBqWYJ8DQxBVSZamYPrm+uCZ79IqRdaHt2O5f5oGFVUijjt4xT7OhND9KkeWDpyf3n0toupYsQ9+dNCI0qL+8Hx3MgV93sHXXA/Q7ST9eatjXU4Itzu/JfXqAxGRHUllooKKLHs6X6wz53qkkRdsN3SVZIsNRpZdo17b3VTao8fSLo7dNr9GVAgRdSBLb5N1LKiSnseOQF7Keni+qzwOLNaZ96JKJ/hG3Dm5n9LoaieptJO02JoGI8tOr3y7iXRmOrfQW6yzIrJ8F1bI+vz+29n3HM4J004YTM368n0c5dtN5PpCyLFCf90csnVwZba8RZZrdPles2pVfinfbiJ72tfBNOizYdlYYd/usCk9w/4qRuctZDnUL5djEt3QYtydIMs1unwfHf4KvJ8FAAAAAAAAAAAAAHDADwi4V9Aj9Gh4AAAAAElFTkSuQmCC", "Am": "data:image/png;base64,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", "Bm": "data:image/png;base64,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", "Ao": "data:image/png;base64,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", "Bo": "data:image/png;base64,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"}, "blue": {"n": "灰黑・冰藍", "gl": "60,160,255", "Ai": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEsAAABoCAYAAAC5dg1yAAACuUlEQVR42u2asWrbUBSGj4xsrzKSCJRC0GKbQMgSisHQLq6XzFm6tEvpm/QF2qV0aZcufYp27AMYO4sIlIKRL/IqaVCnc7mWHfn6ttBy7/8tiSMy5M9//nvO0SUCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACA/55ur1/b/Pd18C/+B2LZ7ioiIt9UiKosPNec5esIFUQxDcJQ/iwXgrabrHZNLM+ktJLRmK4nE7pPU7pbLGi7yYiIKIhiyn799JzLLBaqKguvKgsvGY2lIOlqSV8/f6LzJKFBGFIQxdR0H9oA5Vm316+ns3kdP3q8872Tp2FbgKvPtpuMktGYsvXaXWe18eL1G+mo4eVV3e315Weoo5TfdDbfEWk6m9dv372vuTShkpJTqlBN0TDuKGH/5OkzIiJKV0v57HoyISKiH9+/URDFcFXTMWpG8VeUYUvAqyWoliXUORL2qruwdXiAbL2WvZYLedUxLUP1cxDFcj50dpA+tolQXcVi2by6+aMyZIFQhkdQ50BX+quOaQnGZ2d7z2wXzchZw4sLulssnHIVkeYOnlH3VS6cfsbO4obz+c2NdNWhsHe+dWBHcajzIH2oBG3ewfu6A/QgDPmtjnNZ1SoWi8QvKXIhdtYyrq5i/LbuPBdCO4/Yec6ehroiqcI6cxqqGXXq6TYIQ+vf7nQOvW0+RSgXHLUn1vDyqm7u108tz0MjkJVipaul8SmXC2G9UEc7+CCKH9xPsbs4q3hr6oxYanlVZeFxN9620MuFkM6yXTAp1u3LV633HNoE41PQmcz68vGDx9eLSPOySDPoz5MEWwdd7tMUYum6y/bM8k1+qSoLT+32uTG1vUE1LkO1J9tuMvdmw1NoLvmcnA1N80tnTMJpqMB3tSCWhrtsbx3+CrifBQAAAAAAAAAAAAAAAADs8Rtf/knH/nbSVgAAAABJRU5ErkJggg==", "Bi": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEsAAABoCAYAAAC5dg1yAAACqUlEQVR42u2avWrbUBSAjxrLMRjsxQgMGUyxKXjqULoZOngonjKGPkCfIAWTB+gz9BEytlvGQLaQIVOXePBmMB7qQMCWMLdLj3r9K0UttNz7fRCQIzL4y/m7RxIBAAAAAAAAAAAAAAAAAAAAAAAAAAAA+O85Co+Ny9/vBf/ifyDL9agSESkVFbFKloFvkVXKIyqsN6UctdPfxdORyHxifJMVFEmtaqcnJ6fnMru/lsfbS0nmExERCetNWczGgZedzZZV6/bNUXhsKo2W0XvdiytT6/ZNpdEylUbL1Lp976Its2CrrGgwTOXptZfd8FABt+8l84lUOz1ZjO/W6hr8ontxlUbUZnpix0q/aDBckxQNhubD1x9ms8Z5L0p/VNSmNGRtFHRbmnZEvXa9wBfqjHaNskcJImtPgbdT0E5L7GQUezu62DrsYTG+S2etsN5kRbMvDe3PYb2Zng+9PUhnbSLsqFJZLq9u/igNVRBpmIF9DvRBVCFZmoKV1pute65LKxRZtbdn8nh76VVUieTcwSv2ccaH7lc4snTgfPnxSxpVu4q996ODRpQW9aeHm70p6PIOvpT3AF2O2hJPR2sPJ4SnO78lVTs9EZE1SVmivIosezqPp6Pc9Ugjz9tumFeSLdYbWXaNem53U2mL2dif0aHa6T1LlA8RtSVLnybrWFAkPXcdgZyU9fRwU3gciKcj50VlTvBhvbl3P6XRVY7aUo7a6dbUG1l2eq2SZaAz06GFXjwdpZHlurBU1qtP3w6+53BImHZCb2rW98/vg1WyDPK+ELKr0Ddev2PrkJfZ/TWy8kaX6zWrVOSPVskysKd9HUy9PhtmjRX20x02pQfYXMXovIWsHPUrzzGJbmhxcnqOrLzR5fro8Ffg/SwAAAAAAAAAAAAAgC1+Ah2fWCreNed8AAAAAElFTkSuQmCC", "Am": "data:image/png;base64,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", "Bm": "data:image/png;base64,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", "Ao": "data:image/png;base64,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", "Bo": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEsAAABoCAYAAAC5dg1yAAAHtklEQVR42u2cz0tbWxDHv4lNDAjJwpAiuEglImSVRZBuhC6StohQKW2fuMiqhNKdRcH6B6hQqbsioausrE9KhL6HNS6EbkrIIqtCaahZCPJCBBMopJFy3uIx58093ht/xXLvzR0IWqO199OZOTPfOecAjjl2Hebq1gfv8fQKo/d+nfzU5eLuFjih8XnR4+mVLwDwBAbgCQzoguTf1zXmC4blg/uCYcH/fBYUfzShed/VDWFG3nNSP9R8T9/wGHzhOKp/L5+Lg9suIaaGWX9yBn3DYxISgfIEBtA3PIa/9puYWNxEMHane8KMIIXG54U/mhDRhW3hjyaEXvj5gmHhjybE9oGQr+ncsfAFw6IrVsMeT68YmdsCABzkVtCqljVepNrDtyUAQCoeAAC8ePMRXxbvn4vDDTvkpVppD43CuiYnqaC8oQgmFjclpIuCskXO6k/OaECp5YA3FMHDtyX4wnENKAD4nnnWPUUl5SCemyhf+YJhERqfF9sHQviCYTGdOxbTuWOZqy7zOy3tWd5QBD++fZIe5Q1F5HtD6TVkM0t48eYjhtJrKBU+n6qhbL/y0YPy1c4fTcjVkLyKVjp6j69+lwXlthKoRHoe07ljQd5EHuULxzXe5h+dQrZYx/unMQBAIj0vE/puZhmNL7uurmikezy9whMYkAmdqnAAaFaK2NjJYzJ26/9wG51CNrOE+4OuKz+r20rh1+PpFVSVy96PeVWrWka2WIc3FJEv8qpO5Ci3VcKPQP349smw6PSGIviw8EgDMhUPIJV+eenQsxSsRmEd7x7fBACouYqvfuRZBMkXjkuvahTWO/JvuWH2/KQqBQSJhx/PT9xS8QCe3E2iWat0JDeb2rPUMGsHiiwYuyOVhGyxLr3N1p6lCnIqqGalCF843lZiodKhU+Y2s1epiZx7VDvvIpjeUOSU4GdLWCooNZnreVSttKf52Gm7YaWcZQRJzyhXeQID+FWr2D8MyZtUrzqPd5HI1xVhqIIyylE85JqVovyoale2htWqljVFJhWXB7kVXVD0eaOwjo2dvAStF8q2y1kn9UONosDrJ4JD5QMHzAvTVrWMofQaaqU9cd5xl2WLUqNcpReKFILZzJLmvdjobTQK67IZtyUsLr3olQPcq5qVovQio8KU94fRhW1hu9KBg6AHpjDjoLgXZot1qTR4QxFNu+MLhgUB7fH0CqMNIJaDRa1MjdVM3KMahXV4QxEMTs7ie+YZvKEIXj+/h8nYLbxnjTWpD6l4AC/efMTXVw80LdVFgLnMLvip4XaeQpRX/+Rx6vCV+syj/Cr6kzMAcOaeB5eZd79QePnCcU040kqp1x61G7IOTs7KxYBWzqP8quZn2sk5LiuoDn3DY5pQ7GRVTjYyt4Wvrx6gXViaOgz5/7qe15CHGSmm1PJwqbkd9P7kDI7yq4bAXFbaX8XDklZHDmpicRNcJQX+G3/xqp9scHJWU6PxYe1J/VAXmMvsIy+1OFV7RKOkT6spgWpVy7p/Dy9HyJPp96r5yzIJHm1kZLX14QB5SH5YeGQ45YkubAvaKELh2Z+c0ayQpoWlN+dTZeSD3MqpcFJzFw1ZqWBtB0wvBfBwdJu5KKUX5ZiLCH8EigNMxQNoVctn9okcEAdn+qKU5ybuRXrgeH4CgFxpX3qTWqvxXDg4Oau7qY1AETzTwooubIt2WroKi4ehOv7yj07hshINB2ZqiUaVW4xWPoLqC8dPgWrWKq6raFk8JE2f4Dd28kilX4KP8/Wmz3pj+qH02oX2jJ7lXaaFNZ07FqXCZ5mHVO1Kr2ZqVoqYWNyUGlanxvYEzFKlg15Lwy1X2seTu0nDhA27avCq3EINNQzkZ/r+VrV8LaBMP5FWj5D8+PZJQuFhSF+jjWzXtbnWZaXzgFyq4TWUHsBObF6zDCzVO1Sl86R+iJG5LcRGbwP4fzBBwLoKll4FT8Z3AI7MbeH183sAgMnYLQcWDCY+PPn/8ec/SMUDEth1wDJtgm/XNPvCcfhHpzSr47vHN2XxetbeLdt5Fg1CqWmulfaQSM9rjpXw/Q2qRHzRmaDlx/dcXQjG7mA3s6yRiBPpeWQzS5rWh1TO6zgM7rYCKK4qDE7OSmC7mWUJjY7OcQ877wlVWyR4VRVtVcvIlfYBAE/uJmV+UmVkDqw/OYNg7E5HqnpTh+FBbkWzIcQbikhIGzt5tKplNArrp/pECkVPYABH+dWO7TE1NSw6HX+QW5Eb1Kie4oeZVFlG3e18lF/tyJYjU1fw/EiJKg3zUFM1c09gQEL7+uqB7CuvY4U0DazQ+Lw8aMmvIKAjvfwuB72f90cTYjp3LGx/XQo9LEGj+xeMHrjd1wm6bWHR8Vx+gcV07li027VnlJf4EWHbqw6tahnNWsXljybEZXs+daxlu9WQyoNObDGS53+uUKi6rXAdAXkDDVkvYzS8uAp4Ux8ayBbrGu3qqnbV0sHUGvz7p7GOnpCAna9PoStTfpeo6MDqBmCdqo3QDXrWec/tOLBMapa4qsAsoWjqszvXdUDAdr0hrYJ0MMBob7rjWSbzKNPnrF8nP122VTZ/x2WIDokrXkfuhKFTZzmwHFiOWRgWHfh2zDHHHHPMMcccc8wxxxxzzDHHHHPMMcccuxb7F7HBqPVGOu52AAAAAElFTkSuQmCC"}, "gold": {"n": "黑・暗金", "gl": "255,190,60", "Ai": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEsAAABoCAYAAAC5dg1yAAACoUlEQVR42u2az2rbQBDGR16D0CIVO9h1MCnoEHwwLaSHQqCQYx+gxzxuoVDopdBHCAQch9hEQsaHRT3NMlEseaMUWna/38WWhQ/+PPPNnxURAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/PcopWqff98Af/E/EMv3qCIiGvYVwhgThRZZQxehdBJTlmr7WVFWVO32dWhiRX1SazYd03l+RvcPW7q5vaNqtyciIp3EVJRVFJxnsVDGmMgYE82mYyvIar2h7z9/0+RkRFmqSScxNaMPbYC4p5Sql4u8zlL95H2Q1bDLwOW9aren2XRM28cy3Mjq4urywkbU/HRSK6XsNdQR6bdc5E9EWi7y+vrrl5pTEyoJn5JCNUWDWA1Dl6Ippeqrywv73neD71UZpUfxawhp6DQbNivj508fbBXkV+Bo9jK6sHVoYftY2l5LJzFWNG19lrzWSWznw2AH6WObCBlVLJbPq5tXpSELhDQ8gpwDQxCql1icgqM36bN7vovWK7Lezd/Sze1dUFFF5LiDF6lXN/2KcLrTPvJ8fL+wUXXI7INvHTii2NRX601rCvq8gx+6DtBZqvlUJziv6hSLReIBuSgrG02hCnVQLNmdF2Xl7EccecFWQ1eRpLDBVEPpUS+tblmqvT/dGRw6bX6JUCFE1DOx5qeTWrYFfdLz0AjkpVir9aZ3lSvKynuhjnbwOolb91McXexVvDUNRiyZXsaYiLvxroVeUVY2snwXbCBPbLqec+gSjKtgMJ717ceviB8vIscjsabRT05G2Dq4cv+whViu0eW7Zw37fMkYE8lunxvToGfDY22FPN3BprS7EY2Cnw37+pfLmIRqKDjPzyCWa3T53jr8FeRjk1ADAAAAAAAAAAAAAAAAACAioj/hukiZTmRdRwAAAABJRU5ErkJggg==", "Bi": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEsAAABoCAYAAAC5dg1yAAACnUlEQVR42u2asWrjQBCGR2YRwqQQRhgVhzBXuHB1pbjC3AO4uPLqK1O4uCIPkcdIldJPEVymSpEiCFfGpHDhwojFe0VudBPbkja6QI7d/wODjdz49z//zI5EBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP89oeoZl39fD3/xB4jluquIiFRXIUp9CHxzlrIRKo0VjYZ/v1psNK232vgmVtCltPJxRJezhO4edrRY7mi91URElMaKVs9l4GVnk2JNJ30Tqp7JktDwtdurzEwnfZMlocmS0Ewnfe/c1hrYLNZ8NqjE4/dedsOmAJfX1ltN+Tii+6f9q1wDf7i9yipHHZcn1BHlN58NXok0nw1MsfhmjjPOe6H4xUIdiwaxjgJdisYdkd+7HvCdOqPMKDlKwFk1AS9LUJYl1GkJe+kubB1quH/aV7NWGiusaOrKUH5OY1WdD709SLdtIqSrWCyXVzf/VIYsEMqwBXkO9EGoTmJxCX75HJ1cc120Ts76nl/QYrnzylVEljt4Rh5nfOh+nZ3FA+f1z7Ry1bmw9350YEdxqC8f97Ul6PIOXtkeoEdDxXd1vMuqRmexSPk4kre+rLqeV86S03mx0dZ5xM7zthvaiiSF9UYsmVFv7W4s2uq59Gd0yMfRm4TywVEnYvHdZB4LupTnuSOQk2ItH/edx4Fio50XqnWCT2NVu59id42GL0/Y8NbUG7FkeZX6EPDM1LTQKza6cpbrglVi3fz61PicQ5Ng3Am9yawf16ug1IfA9oGQc0H/dXKBrYMtdw87iGXrLtczq9OsUOpDIKf9l8F07/fZsG2skHd3sClt4HgVw/MWxLLIL5tjErqh4HKWQCxbd7k+OrwLeD4LAAAAAAAAAAAAAAAAADjhNzcMV+EhGRxXAAAAAElFTkSuQmCC", "Am": "data:image/png;base64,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", "Bm": "data:image/png;base64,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", "Ao": "data:image/png;base64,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", "Bo": "data:image/png;base64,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"}, "pink": {"n": "灰黑・桃粉", "gl": "255,90,170", "Ai": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEsAAABoCAYAAAC5dg1yAAACuUlEQVR42u2asWrbUBSGj4xsrzKSCJRC0GKbQMgSisHQLq6XzFm6tEvpm/QF2qV0aZcufYp27AMYO4sIlIKRL/IqaVCnc7mWHfn6ttBy7/8tiSMy5M9//nvO0SUCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACA/55ur1/b/Pd18C/+B2LZ7ioiIt9UiKosPNec5esIFUQxDcJQ/iwXgrabrHZNLM+ktJLRmK4nE7pPU7pbLGi7yYiIKIhiyn799JzLLBaqKguvKgsvGY2lIOlqSV8/f6LzJKFBGFIQxdR0H9oA5Vm316+ns3kdP3q8872Tp2FbgKvPtpuMktGYsvXaXWe18eL1G+mo4eVV3e315Weoo5TfdDbfEWk6m9dv372vuTShkpJTqlBN0TDuKGH/5OkzIiJKV0v57HoyISKiH9+/URDFcFXTMWpG8VeUYUvAqyWoliXUORL2qruwdXiAbL2WvZYLedUxLUP1cxDFcj50dpA+tolQXcVi2by6+aMyZIFQhkdQ50BX+quOaQnGZ2d7z2wXzchZw4sLulssnHIVkeYOnlH3VS6cfsbO4obz+c2NdNWhsHe+dWBHcajzIH2oBG3ewfu6A/QgDPmtjnNZ1SoWi8QvKXIhdtYyrq5i/LbuPBdCO4/Yec6ehroiqcI6cxqqGXXq6TYIQ+vf7nQOvW0+RSgXHLUn1vDyqm7u108tz0MjkJVipaul8SmXC2G9UEc7+CCKH9xPsbs4q3hr6oxYanlVZeFxN9620MuFkM6yXTAp1u3LV633HNoE41PQmcz68vGDx9eLSPOySDPoz5MEWwdd7tMUYum6y/bM8k1+qSoLT+32uTG1vUE1LkO1J9tuMvdmw1NoLvmcnA1N80tnTMJpqMB3tSCWhrtsbx3+CrifBQAAAAAAAAAAAAAAAADs8Rtf/knH/nbSVgAAAABJRU5ErkJggg==", "Bi": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEsAAABoCAYAAAC5dg1yAAACqklEQVR42u2avWrbUBSAjypF4GJMMUVeTKjBUBO6dClevHTykKF0zNgHMIXkMTr2IQqFkCfIHLJkCZ0CzpDFJgTjIQHZQh2ao17/6kYttOh+HwSciAz5cv7uuRIBAAAAAAAAAAAAAAAAAAAAAAAAAAAA+O/Z8YO0zH/fM/7F/0BW2aNKRCQoKmKWzD3XIiuwEdXwa9IKo+xnw3gsI5mmrsnyiqRWt9KWw919Ob29lOPJuYySqYiINPya3MR3npOdzZTVq3bSHT9Im2E91Wcne0dpr9pJm2E9bYb1tFftOBdtuQVbZQ2ifiZPPzvZDbcVcPPZKJlKt9KWi/vrhboGj5zsHWURtZye2DHSbxD1FyQNon46OfiWLtc450Xpl4paloaspYJuStOOqJ/LXuALdUazRpmjBJG1ocCbKWimJXZyir0ZXWwdNnBxf53NWg2/xopmUxqa3zf8WnY+dPYgnbeJMKNKZZV5dfNHaaiCSMMczHOgC6IKydIUfPv81cqzsksrFFkfX7yT48m5U1ElYrmDV8zjjAvdr3Bk6cD5tf0pi6p1xd750UEjSov62cPVxhQs8w4+sD1At8Lo162OcTkh3O78ltSttEVEFiTliXIqsszpfBiPreuRRp6z3dBWkinWGVlmjXpqd1NpN/GdO6NDt9J+kigXImpFlt4m61hQJD3XHYFKKevs4arwODCMx6UXlTvBN/zaxv2URlcrjKQVRtnW1BlZZnrNkrmnM9O2hd4wHmeRVXZhmazvrz9vfc9hmzDthM7UrA8/vnizZO7ZvhCyrtC/f/mGrYMtp7eXyLKNrrLXrKDIL82SuWdO+zqYOn02zBsrzNsdidmUiu0qRuctZFnUL5tjEt3Q4HB3H1m20VX20eGvwPtZAAAAAAAAAAAAAAAr/AQ5CVdmF2cooQAAAABJRU5ErkJggg==", "Am": "data:image/png;base64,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", "Bm": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEsAAABoCAYAAAC5dg1yAAAGc0lEQVR42u1cTUhbWRT+kpe8wTSotTbCICWBQIO4MEMQNw4iLoSxFmRmU4q4bIfSKdV1ybifMi2FdjUUVy0tYussspAgMzCICHWRxQwELNPZJJMONkwrtQ23m57b++67z2Y6iVzfuweC5k98H9/53nfOPfcCJkyYMGHChAkTJkyYMGHChAkTJkx8iKgVYTr/f2GdgLp4YsIwphmgdGeVFsxaGVhgAGBY9T9ZpRvbtNCsPqvzP70eeIGndASAy4lJLTUspINV6LM6UWnUXayqNOp403gbMswSImUnHCmnAs+A9T7mT01xwESgjGYpRLxYK2Fjr4yUnXAAlbITBiwxKo06bj9fcwGoG1AAENGhDhzpSCMbSzpA29mvGhNK1mA0nmFRK8L67R62MrDAyJyKj367J7imdDSe4Re/sVfGSEcaAPDDnz8rjaiOqXhobGKFMmOFMmdNv92jZNNoPMNG4xl2OTEZTGbdrBZCocl06MXSFgBgpntYaUQD33UghrBCmZ28fx4XT0w4xJz8FUU2lkQ2lsR472AwrQMrlNmjq3cAwAWUqFEpO4Enr54CAIq1UjBrw91z99jJ++c9Hboo5qJt+Gv/nxCCEisDC1zUyS7Igi4/xPcDl4Yk6ht75QPFvNKoo9Ko48HpK8HrnJJdIAZ5sUl+XVdmhVpdwoj9p6gVYVTnqVglWgevnpZOmhU5jNpPFGwVUOJznb1WuB3gkK8a6Ug72i6iLqlaNSob4WuBj1oRdvv5GhdoMf3g0c9SsYmMqa9bNASS3KNqdvUmZSe0bc9EWt31XN7ddAm3rEvic5UxTdkJjPcOaufgw60Eii72wekrjn66Sqe80k+MG0u3/FnuXE5MMplVXiknMkpMO5Wg//rv79pYB6tVf8gORfLHrWM40/UFIgjjDXuLePgzvGSvAQAv2Wu8ZK/5a/Toj/bguHUMx61jjr+3Op3H53tx3Pv7t+99x6x+u4epUm2me5jrj5foi95LXqzQiVkhXQfRCECdHHy41ZahWSA+Ju5e5tU3zJLTycupe1kHVfmj06xDW9JQBupT6j3SLZ00K9KO5XivIll838u9i+XOe7D8W+58qs6k7IR2tWBbHXyzYBK7qLOgAkq3lZ2WgnVQ20WevYLQ51IVzQSU75fCVADJxjNlJzDSkea/A8Dy7qYLIF8X0h/TLPrMxl4ZO/tVPDh9RdnvKtZKKNZKwVxkFe9yNAxSadTxzR8/os/qxM5+lS+uFmslvsjq6+X7g9g10z3MhZwAU+ndk1dPudiL0zWBYRaJeDaW5KyR3b4Y9JnV6bw/yx1x8EzVr5LtAQFCmkV2QmRdNpbEzWoh5HvrQM+JVbJFoAUJAucoDK61xZR6aZeXcPdZncq7om5CH27nna/ZEoi+Q3dGHfWqLbWhvPos65AqSMuIXSkkcOZx3r9pKC5jqRiVjSUxf2pKCdR476DyvV8e+tQ6iPZgpnvYpUfjvYMYG8pxHVLVf82uYvuCWSKrSOQJuGKthPXtLcesqErA6Xs7+1U+1+V7UzrTPcxXqAkYKoxVBfLZ6xewODHHAa806hh8+K1/wZJNpzxBQ2nnVSB3zeaQjSWbKsqPNFhy8041kwXF1jkKmmQW2eVbzZL151Mu+NHVO1jf3sLqdF7LobaWzjoQYMSyJ6+eYmOv7BJ7KDqjY0M5AMC1tbuO7/p22282luTpR8DJhlTuiC5OzOHs9QtcsxYn5oLRzxrvHcRM97DjYnf2q3x1+cbSLUeTjwCiny+WttA1m+OA+3rbL3U5RXF/9njTJerU15IZtL79YRNUNpb090ypePGr03lkY0mXsSzWSo4hNfn9L7+ewvLuJpZ3N/27m3U0nuFD/6PxDKNtKHSgRdSK8Of0k74jf873mwbETimlTzaWxI2lW7C/yrjmtcaGcri2dpfPoOp01zv02pDS8rvZS67Pjg3lsL69hcWJuSMDVMunaEY60q750NXpPK/x6E5JAq+bjzpUgZ8/NYVnjzf53Wx1Ou9o4sndhqMEVFusA/BhJLtrNudoD18q/8TrQV17VjjMQ8PEOyLtthfvlLvn7jHxyAKY09YiHBhWKLOVgQXXHkODkgIwcdtv1IowXQ8S0yo1RWNqwDqgdaOrI9cyiFl0bIpBpEkNM+zy2Um32h+9acKDXUa3ApKK5tx3nTVrpCMN3U5dM+wyYcKECRMmTLQ43gHYVKI58FLgYQAAAABJRU5ErkJggg==", "Ao": "data:image/png;base64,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", "Bo": "data:image/png;base64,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"}, "green": {"n": "灰黑・毒綠", "gl": "90,230,90", "Ai": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEsAAABoCAYAAAC5dg1yAAACuUlEQVR42u2asWrbUBSGj4xsrzKSCJRC0GKbQMgSisHQLq6XzFm6tEvpm/QF2qV0aZcufYp27AMYO4sIlIKRL/IqaVCnc7mWHfn6ttBy7/8tiSMy5M9//nvO0SUCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACA/55ur1/b/Pd18C/+B2LZ7ioiIt9UiKosPNec5esIFUQxDcJQ/iwXgrabrHZNLM+ktJLRmK4nE7pPU7pbLGi7yYiIKIhiyn799JzLLBaqKguvKgsvGY2lIOlqSV8/f6LzJKFBGFIQxdR0H9oA5Vm316+ns3kdP3q8872Tp2FbgKvPtpuMktGYsvXaXWe18eL1G+mo4eVV3e315Weoo5TfdDbfEWk6m9dv372vuTShkpJTqlBN0TDuKGH/5OkzIiJKV0v57HoyISKiH9+/URDFcFXTMWpG8VeUYUvAqyWoliXUORL2qruwdXiAbL2WvZYLedUxLUP1cxDFcj50dpA+tolQXcVi2by6+aMyZIFQhkdQ50BX+quOaQnGZ2d7z2wXzchZw4sLulssnHIVkeYOnlH3VS6cfsbO4obz+c2NdNWhsHe+dWBHcajzIH2oBG3ewfu6A/QgDPmtjnNZ1SoWi8QvKXIhdtYyrq5i/LbuPBdCO4/Yec6ehroiqcI6cxqqGXXq6TYIQ+vf7nQOvW0+RSgXHLUn1vDyqm7u108tz0MjkJVipaul8SmXC2G9UEc7+CCKH9xPsbs4q3hr6oxYanlVZeFxN9620MuFkM6yXTAp1u3LV633HNoE41PQmcz68vGDx9eLSPOySDPoz5MEWwdd7tMUYum6y/bM8k1+qSoLT+32uTG1vUE1LkO1J9tuMvdmw1NoLvmcnA1N80tnTMJpqMB3tSCWhrtsbx3+CrifBQAAAAAAAAAAAAAAAADs8Rtf/knH/nbSVgAAAABJRU5ErkJggg==", "Bi": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEsAAABoCAYAAAC5dg1yAAACmklEQVR42u2av2rbUBTGj2LLFnaxwcQeRPDQIYVAcQbTuc9h8hCd+hJd8kiZMyVLhzyAFptAQlJkC3E7tEe5/itZLbTc+/tBwInIkC/f+c6550oEAAAAAAAAAAAAAAAAAAAAAAAAAAAA4L+nETaMy3/fCf/ifyCW664SEWnWFSLP8sA3ZzWrCBUO29KKo+JnqyQVmS+Nb2IFdUqrO+nL2dVYFreP8nyzkGy+FBGRcNiWNPkReNnZbLF604FphA0TxR2jzy6uL01vOjBR3DFR3DG96cA7t5UGtoo1mo0L8fSzl93wUIDbz7L5UrqTvqQPL2u5Br+5uL4sHLVZnqhjld9oNl4TaTQbm9ndzGxmnPdC6ZcKtSkaYm0Eui2adkT97HrA1+qMdkbZowTO2hPwdgnaZYk6JWFvu4utwx7Sh5di1gqHbVY0+8rQ/j4ctovzobcH6bJNhO0qFcvl1c0flaEKRBmWYJ8DfRCqllhagtH5u61nrotWy1m9z6fyfLPwylUiFXfwin2c8aH71XaWDpzvv54XrtoV9t6PDuooDfXX+6e9JejyDr5Z9QDdiiNZJena5YRwFfYmUnfSF5FfV1/qJl+F2imWPZ2vkrRyHqnzvO2GVUWyhfWmG9oZdWx3a8WR87c7J7tum48RygdHbYmlt8l2kB9bnruOQE6K9Xr/VLvLrZLUeaFKJ/hw2N67n1J3aVbp1tQbsezyyrM80Gn80EJvlaSFs1wXrBDrw7ePB99zOCSYdkFvMuv7l7sgz/Kg6gshu4L+9NOArUNVFrePiFXVXa5nVrPOL+VZHtjTvg6mXp8Ny8YK+3aHTekBNpd8Xp4N6+ZXlWMS3dDi7GqMWFXd5fro8Ffg/SwAAAAAAAAAAAAAgC1+Ai7lSvK8HpaxAAAAAElFTkSuQmCC", "Am": "data:image/png;base64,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", "Bm": "data:image/png;base64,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", "Ao": "data:image/png;base64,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", "Bo": "data:image/png;base64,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"}};
  const validDc = c => D40C[c] ? c : "red";
  const D40H = `<svg viewBox="0 0 6 8" shape-rendering="crispEdges"><rect x="0" y="0" width="1" height="1" fill="#0b0305"/><rect x="1" y="0" width="1" height="1" fill="#0b0305"/><rect x="0" y="1" width="1" height="1" fill="#0b0305"/><rect x="1" y="1" width="1" height="1" fill="#8c0f18"/><rect x="2" y="1" width="1" height="1" fill="#0b0305"/><rect x="1" y="2" width="1" height="1" fill="#0b0305"/><rect x="2" y="2" width="1" height="1" fill="#8c0f18"/><rect x="3" y="2" width="1" height="1" fill="#0b0305"/><rect x="1" y="3" width="1" height="1" fill="#0b0305"/><rect x="2" y="3" width="1" height="1" fill="#8c0f18"/><rect x="3" y="3" width="1" height="1" fill="#ff5a64"/><rect x="4" y="3" width="1" height="1" fill="#0b0305"/><rect x="2" y="4" width="1" height="1" fill="#0b0305"/><rect x="3" y="4" width="1" height="1" fill="#8c0f18"/><rect x="4" y="4" width="1" height="1" fill="#0b0305"/><rect x="2" y="5" width="1" height="1" fill="#0b0305"/><rect x="3" y="5" width="1" height="1" fill="#8c0f18"/><rect x="4" y="5" width="1" height="1" fill="#8c0f18"/><rect x="5" y="5" width="1" height="1" fill="#0b0305"/><rect x="1" y="6" width="1" height="1" fill="#0b0305"/><rect x="2" y="6" width="1" height="1" fill="#8c0f18"/><rect x="3" y="6" width="1" height="1" fill="#8c0f18"/><rect x="4" y="6" width="1" height="1" fill="#8c0f18"/><rect x="5" y="6" width="1" height="1" fill="#0b0305"/><rect x="0" y="7" width="1" height="1" fill="#0b0305"/><rect x="1" y="7" width="1" height="1" fill="#0b0305"/><rect x="2" y="7" width="1" height="1" fill="#0b0305"/><rect x="3" y="7" width="1" height="1" fill="#0b0305"/><rect x="4" y="7" width="1" height="1" fill="#0b0305"/><rect x="5" y="7" width="1" height="1" fill="#0b0305"/></svg>`;
  function d40Html(n, name, sm, dc){
    const K = D40C[validDc(dc === undefined ? roomDc : dc)];
    const w = `<span class="dfr"><img class="a" src="${K.Ai}" alt=""><img class="b" src="${K.Bi}" alt=""><span class="dmid"><img class="a" src="${K.Am}" alt=""><img class="b" src="${K.Bm}" alt=""><span class="dout"><img class="a" src="${K.Ao}" alt=""><img class="b" src="${K.Bo}" alt=""></span></span></span>`;
    const emb = [[-30,10,0],[-18,-4,.9],[-44,2,1.7],[-8,16,2.4],[100,8,.4],[112,-2,1.3],[126,6,2.1],[106,16,.2]].map(([x,y,d])=>`<i class="emb" style="${x<0?`left:${x}px`:`right:${-x+100}px`};top:${y}px;animation-delay:${d}s"></i>`).join("");
    const spk = [[-50,-20,0,"#ff4a5a"],[-30,24,.5,"#ffb0b0"],[150,-18,.8,"#ff4a5a"],[136,26,1.1,"#ff7a5a"]].map(([x,y,d,c])=>`<span class="rsp" style="${x<0?`left:${x}px`:`right:${100-x}px`};top:${y}px;animation-delay:${d}s">${icon("twk",{O:c})}</span>`).join("");
    return `<span class="ttlW hw d40${sm ? " sm" : ""}" style="--dg:${K.gl}"><span class="twg l">${w}</span><span class="twg r">${w}</span>`
      + `<span class="tail bk"><img src="${D40.tb}" alt=""></span><span class="tail fr"><img src="${D40.tf}" alt=""></span>`
      + `<span class="hrn l">${D40H}</span><span class="hrn r">${D40H}</span><span class="ttl t40d"><span class="pcr">${D40.cr}</span><span class="psh"></span><span class="tlv">Lv${n}</span>${ttlNm(name)}</span>${emb}<span class="aura"></span>${spk}</span>`;
  }
  // sl＝要顯示成哪一級的樣子（選舊稱號用；比真正等級高就不管它），Lv 數字一律是真正的等級 n
  function ttlHtml(h, wing, sm, wc, sl){
    const n = lvOf(h || 0), v = sl && sl < n ? sl : n, t = Math.min(v, 11), name = lvName(v).replace(/^Lv\d+\s*/, "");
    if(v >= 40 && wing === "devil") return d40Html(n, name, sm, wc && wc.dc);
    if(v >= 40) return s40Html(n, name, sm, wc === undefined ? roomWc : wc);
    const ic = TTL_IC[t] ? `<span class="tic">${TTL_IC[t]()}</span>` : "", cr = t >= 10 ? `<span class="tcr">${icon("crown")}</span>` : "";
    const badge = `<span class="ttl t${t}${sm ? " sm" : ""}">${t === 11 ? `<span class="tsh"></span>` : ""}${cr}${ic}<span class="tlv">Lv${n}</span>${ttlNm(name)}</span>`;
    if(t < 7) return `<span class="ttlW">${badge}</span>`;
    const w = (WING_SVG[wing] || WING_SVG.angel)(WING_EDGE[t]);
    // Lv9 起翅膀會拍動＋小星星閃閃；Lv11 起再多愛心飄上去
    const fx = t >= 9 ? `<span class="tfx s1">${icon("twk",{O:"#ffd36b"})}</span><span class="tfx s2">${icon("twk",{O:"#ff9ec4"})}</span><span class="tfx s3">${icon("twk",{O:WING_EDGE[t]})}</span>`
      + (t >= 11 ? `<span class="tfx h1">${icon("heart")}</span><span class="tfx h2">${icon("heart")}</span>` : "") : "";
    // 小惡魔：名牌上面長一對小惡魔角（跟 Lv40 同一個角），也不會有天使光環
    const hrn = wing === "devil" ? `<span class="hrn l">${D40H}</span><span class="hrn r">${D40H}</span>` : "";
    return `<span class="ttlW hw ${wing === "devil" ? "dv" : ""} ${t >= 9 ? "fl" : ""}"><span class="twg l">${w}</span><span class="twg r">${w}</span>${badge}${hrn}${fx}</span>`;
  }
  const myTtl = (h, sm) => ttlHtml(h, roomWing, sm, undefined, roomTl);
  const myHearts = () => stateCache.moqi && stateCache.moqi.state ? +stateCache.moqi.state.hearts || 0 : 0;
  function tlPickHtml(){
    const hh = myHearts(), n = lvOf(hh), cur = roomTl && roomTl < n && roomTl !== (n >= 40 ? 40 : Math.min(n, 11)) ? roomTl : 0;
    const row = (v, label) => `<button data-tl="${v}" class="${cur === v ? "on" : ""}"><span class="wcPrev">${ttlHtml(hh, roomWing, true, undefined, v)}</span><b>${label}</b></button>`;
    return row(0, "跟著等級自動換") + tlOpts(n).filter(v => v !== (n >= 40 ? 40 : Math.min(n, 11))).reverse().map(v => row(v, v >= 40 ? "Lv40 大翅膀" : v >= 11 ? "傳說喵" : `Lv${v} 的稱號`)).join("");
  }
  ctx.ttlHtml = (h, sm) => myTtl(h, sm);
  // 給遊戲用的同款稱號牌：t 是外觀等級（0~11，40＝最高的大翅膀），name 是稱號、tag 是前面的小字（原本的 Lv 那格）
  ctx.ttlBadge = (t, name, tag, sm) => {
    if(t >= 40) return s40Html(0, name, sm, "gold").replace('<span class="tlv">Lv0</span>', `<span class="tlv">${esc(tag || "")}</span>`);
    t = Math.max(0, Math.min(11, t | 0));
    const ic = TTL_IC[t] ? `<span class="tic">${TTL_IC[t]()}</span>` : "", cr = t >= 10 ? `<span class="tcr">${icon("crown")}</span>` : "";
    const badge = `<span class="ttl t${t}${sm ? " sm" : ""}">${t === 11 ? `<span class="tsh"></span>` : ""}${cr}${ic}${tag ? `<span class="tlv">${esc(tag)}</span>` : ""}${esc(name)}</span>`;
    if(t < 7) return `<span class="ttlW">${badge}</span>`;
    const w = WING_SVG.angel(WING_EDGE[t]);
    const fx = t >= 9 ? `<span class="tfx s1">${icon("twk",{O:"#ffd36b"})}</span><span class="tfx s2">${icon("twk",{O:"#ff9ec4"})}</span><span class="tfx s3">${icon("twk",{O:WING_EDGE[t]})}</span>`
      + (t >= 11 ? `<span class="tfx h1">${icon("heart")}</span><span class="tfx h2">${icon("heart")}</span>` : "") : "";
    return `<span class="ttlW hw ${t >= 9 ? "fl" : ""}"><span class="twg l">${w}</span><span class="twg r">${w}</span>${badge}${fx}</span>`;
  };
  // 會動的稱號只在畫面上看得到的時候才動，排行榜、圖鑑一次很多個也不會卡
  (() => {
    if(!("IntersectionObserver" in window) || !("MutationObserver" in window)) return;
    const io = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle("off", !e.isIntersecting)), { rootMargin:"40px" });
    const seen = new WeakSet();
    const scan = root => { if(!root.querySelectorAll) return; const list = root.matches && root.matches(".ttlW") ? [root] : []; root.querySelectorAll(".ttlW").forEach(x => list.push(x));
      list.forEach(x => { if(seen.has(x)) return; seen.add(x); x.classList.add("off"); io.observe(x); }); };
    const go2 = () => { new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(scan))).observe(document.body, { childList:true, subtree:true }); scan(document.body); };
    if(document.body) go2(); else document.addEventListener("DOMContentLoaded", go2);
  })();
  // 首頁：稱號自己佔一整行（點一下可以放大看）；下面是「今日簽到」和「小魚乾」左右並排
  function renderMeter(){
    const s = stateCache.moqi && stateCache.moqi.state; const h = s ? (+s.hearts||0) : 0; const L=lvInfo(h);
    const frac = L.next ? (h-L.cur)/(L.next-L.cur) : 1;
    const tr = $("ttlRow");
    if(tr){ const sig = h + roomWing + roomWc + roomDc + roomMode + "|" + roomTl; if(tr.dataset.sig !== sig){ tr.dataset.sig = sig; tr.innerHTML = `<span class="ttlBig">${myTtl(h)}</span><span class="ttlTap">點一下放大看</span>`; }
      if(!tr.dataset.b){ tr.dataset.b = "1"; tr.addEventListener("click", ()=>{ SFX.tap(); ttlZoom(); }); } }
    const el=$("meter"); if(!el) return;
    el.innerHTML = `<div class="fcH">${icon("fish")}<b>${h}</b></div><div class="fcT">${isSolo() ? "小魚乾" : "親密小魚乾"}</div><span class="segs">${[...Array(8)].map((_,i)=>`<i class="${i<Math.round(frac*8)?'f':''}"></i>`).join("")}</span><div class="fcN">再 <b>${L.next-h}</b> 條升 Lv${L.n+1}</div><div class="fcR">${icon("crown")}排行榜</div>`;
    if(!el.dataset.rk){ el.dataset.rk = "1"; el.addEventListener("click", ()=>{ SFX.tap(); lvRank(); }); window.addEventListener("resize", ()=>meterFit(el)); }
    meterFit(el);
  }
  // 小魚乾那一條：「親密小魚乾」放不下整個字就整個藏起來（不要被切一半）
  function meterFit(el){ requestAnimationFrame(()=>{ if(!el.isConnected) return; el.classList.remove("tight"); const t = el.querySelector(".fcT"); if(t && t.scrollWidth > t.clientWidth + 1) el.classList.add("tight"); }); }
  function ttlZoom(){
    const s = stateCache.moqi && stateCache.moqi.state; const h = s ? (+s.hearts||0) : 0; const L = lvInfo(h);
    const o = modal(`<div class="tzStage"><span class="tzBadge">${myTtl(h)}</span></div>
      <div class="tzInfo"><b>${esc(L.name)}</b><span>${icon("fish")} ${h} 條・再 ${L.next-h} 條升 Lv${L.n+1}</span></div>
      <div class="tzBtns"><button class="btn sub" id="tzBook">${icon("star")} 稱號圖鑑</button><button class="btn sub" id="tzRank">${icon("crown")} 排行榜</button></div><button class="btn sub tzOwn" id="tzOwn">${icon("crown")} 看站長小窩的稱號</button>
      <button class="btn" id="tzOk" style="width:100%;margin-top:8px">關閉</button>`, "tzModal");
    o.querySelector("#tzOk").addEventListener("click", ()=>o.remove());
    o.querySelector("#tzBook").addEventListener("click", ()=>{ o.remove(); lvBook(); });
    o.querySelector("#tzRank").addEventListener("click", ()=>{ o.remove(); lvRank(); });
    const tw = o.querySelector("#tzOwn"); if(tw) tw.addEventListener("click", async ()=>{ const ow = await ownerShow(); if(!ow){ toast("站長小窩的稱號還沒開放喔"); return; } o.remove(); ownerZoom(ow); });
  }
  // ---------- 家人模式：選「現在一起玩的家人」＋首頁的全家福 ----------
  function setBuddy(uid){
    if(uid === buddyId) return; buddyId = uid; try{ localStorage.setItem("mw_buddy", uid); }catch(e){}
    lastHdr = ""; wasOnline = null; renderHeader();
    if(route === "game"){ go("home"); }
    else if(onNest()) render();
    toast(`現在跟 ${esc(nameOf(uid))} 一起玩`);
  }
  function famHtml(){
    const p = partner(), list = [{ user_id: me.uid, name: me.name || "我", cat: me.cat || "orange", me: true }].concat(others());
    return `<div class="famHd"><b>我們家</b><span>${list.length} / ${FAM_MAX} 人</span></div><div class="famRow">${list.map(m => { const on = m.me || isOnline(m.user_id), sel = p && m.user_id === p.user_id;
      return `<button class="famCat${sel ? " sel" : ""}${m.me ? " me" : ""}" ${m.me ? "" : `data-bud="${esc(m.user_id)}"`}><span class="fcS">${sprite(m.cat || "white", m.me ? moodFace(me.uid, "normal") : moodFace(m.user_id, on ? "normal" : "curl"))}</span><b>${esc(m.me ? "我" : m.name)}</b><i class="${on ? "on" : ""}"></i>${sel ? `<em>一起玩</em>` : ""}</button>`; }).join("")}
      ${list.length < FAM_MAX ? `<button class="famCat add" id="famAdd"><span class="fcS"><span class="fcPlus">+</span></span><b>邀請</b></button>` : ""}</div>
      ${others().length > 1 ? `<div class="k famTip">點家人的貓咪，就能換成跟 ta 一起玩雙人遊戲</div>` : ""}`;
  }
  // ---- 家人模式觀戰：家人之間正在下的棋，其他家人可以點進去看（只能看不能下）----
  const WATCHABLE = ["gomoku","chess","banqi","pool"];   // 海戰有藏起來的船，不開放觀戰
  let WATCH = null, famLiveT = 0;
  function famLiveParse(rows){
    const myP = String(me.uid).slice(0, 8);
    return (rows || []).map(r => { const i = String(r.game).indexOf(":"); if(i < 0) return null;
      const g = r.game.slice(0, i), ids = r.game.slice(i + 1).split("-"); if(ids.length !== 2 || ids.includes(myP) || !WATCHABLE.includes(g)) return null;
      const ms = ids.map(x => members.find(m => String(m.user_id).slice(0, 8) === x)); if(ms.some(m => !m)) return null;
      return { key: r.game, g, a: ms[0], b: ms[1], at: r.updated_at }; }).filter(Boolean)
      .sort((x, y) => String(y.at).localeCompare(String(x.at)));
  }
  // 首頁列表和上方浮動通知共用同一次查詢（12 秒內不重複查，省連線紀錄）
  let FLR = { t:0, p:null };
  function famLiveRows(){ if(FLR.p && Date.now() - FLR.t < 12000) return FLR.p; FLR.t = Date.now(); FLR.p = B.liveGames(WATCHABLE, 30); FLR.p.catch(() => { FLR.t = 0; }); return FLR.p; }
  async function famLiveLoad(){
    clearTimeout(famLiveT);
    const el = $("famLive"); if(!el || !isFam() || (route !== "home" && route !== "games") || others().length < 2 || !B.liveGames) return;
    if(document.visibilityState === "visible"){
      let rows = null; try{ rows = (await famLiveRows()).filter(r => !r.win); }catch(e){}
      const box = $("famLive"); if(!box) return;
      if(rows){ const xs = famLiveParse(rows);
        box.innerHTML = xs.length ? `<div class="box famLive"><h3>家人正在玩<small>點進去觀戰</small></h3>${xs.slice(0, 4).map(x => { const g = games.find(z => z.id === x.g);
          return `<button class="flRow" data-wk="${esc(x.key)}"><span class="flCats">${sprite(x.a.cat || "orange", "happy")}<i>VS</i>${sprite(x.b.cat || "white", "happy")}</span><span class="flTxt"><b>${esc(x.a.name)} 和 ${esc(x.b.name)}</b><small>正在玩「${esc(g ? g.name : x.g)}」</small></span><em>去看</em></button>`; }).join("")}</div>` : "";
        box.querySelectorAll("[data-wk]").forEach(b => b.addEventListener("click", () => { const x = xs.find(z => z.key === b.dataset.wk); if(!x) return; SFX.tap(); WATCH = x; go("watch"); }));
      }
    }
    famLiveT = setTimeout(famLiveLoad, 20000 * LF());
  }
  // ---- 家人模式「全家一起玩」：你畫我猜、賓果、釣魚大賽（存檔用 遊戲:fam，大家共用）----
  const FAM_ALL = ["draw", "bingo", "fishing", "poison", "wolf"];
  const FAM_ONLY = ["poison", "wolf"];   // 只有「全家一起玩」，不分兩兩（12/23 別吃那顆喵：一個小窩同時只有一局）
  const famAllOk = g => isFam() && others().length >= 2 && FAM_ALL.includes(g);
  const famAllOn = g => { if(!famAllOk(g)) return false; if(FAM_ONLY.includes(g)) return true; try{ const v = sessionStorage.getItem("mw_famAll_" + g); return v == null ? true : v === "1"; }catch(e){ return true; } };
  const FH = { seen: {}, subs: [], beat: 0, g: null };   // 誰現在也在「全家一起玩」同一個遊戲
  const famHere = g => { const t = Date.now(), o = FH.seen[g] || {}; return [me.uid].concat(Object.keys(o).filter(u => u !== me.uid && t - o[u] < 26000 && members.some(m => m.user_id === u))).sort(); };
  function famHereBeat(){ if(!FH.g || !B.bcast) return; B.bcast({ t: "famHere", to: "__fam", g: FH.g, from: me.uid }); }
  function famHereGot(p){
    const o = FH.seen[p.g] = FH.seen[p.g] || {}, was = !!(o[p.from] && Date.now() - o[p.from] < 26000);
    if(p.bye) delete o[p.from]; else o[p.from] = Date.now();
    if(was !== !p.bye && p.g === FH.g){ FH.subs.slice().forEach(h => { try{ h(); }catch(e){} }); if(!was && !p.bye) famHereBeat(); }
  }
  setInterval(() => { if(!FH.g) return; famHereBeat();
    const o = FH.seen[FH.g] || {}, t = Date.now(); let ch = false; for(const u in o) if(t - o[u] > 26000){ delete o[u]; ch = true; }
    if(ch) FH.subs.slice().forEach(h => { try{ h(); }catch(e){} }); }, 9000);   // 每 9 秒報一次「我在」（省即時訊息量），26 秒沒收到才算離開
  function famAllCtx(gid){
    // 釣魚大賽：圖鑑和最高分照舊存在 fishing，全家比賽另外存在 fishrace:fam
    const fg = gid === "fishing" ? "fishrace" : gid, c = Object.create(ctx), key = fg + ":fam";
    FH.g = gid; FH.subs = []; famHereBeat();
    const bcs = [];
    c.famAll = true; c.party = gid === "draw";
    c.players = () => famHere(gid);
    c.partner = () => { const u = famHere(gid).find(x => x !== me.uid); const m = u && members.find(z => z.user_id === u); return m ? { user_id: m.user_id, name: m.name, cat: m.cat } : null; };
    c.partyHost = () => famHere(gid)[0];
    c.onMembers = h => { FH.subs.push(h); return () => { FH.subs = FH.subs.filter(x => x !== h); }; };
    c.getState = g => g === fg ? gameSave(key) : ctx.getState(g);
    c.update = (g, fn) => g === fg ? update(key, fn) : ctx.update(g, fn);
    c.onState = (g, h) => g === fg ? onState(key, h) : ctx.onState(g, h);
    c.broadcast = p => { if(B.bcast) B.bcast(Object.assign({ from: me.uid, to: "__fam", famg: gid }, p)); };
    c.onBroadcast = h => { bcs.push(h); FH.bcs = bcs; return () => { const i = bcs.indexOf(h); if(i >= 0) bcs.splice(i, 1); }; };
    c.notifyPartner = async () => {};
    c.mode = () => "family"; c.pw = () => "家人";
    c.isBusy = () => false;
    return c;
  }
  function famAllLeave(){ if(!FH.g) return; if(B.bcast) B.bcast({ t: "famHere", to: "__fam", g: FH.g, from: me.uid, bye: 1 }); FH.g = null; FH.subs = []; FH.bcs = []; }
  // 家人在下棋時，聊天室貼一則「誰跟誰在玩什麼」，其他家人點一下就能觀戰（同一組同一個遊戲 30 分鐘最多一則）
  async function famAnnounce(g){
    if(!isFam() || others().length < 2 || !WATCHABLE.includes(g)) return;
    const p = partner(); if(!p) return;
    const key = gk(g), lk = "mw_famAnn:" + key, now = Date.now();
    if(Object.values(FINV).some(x => x.g === g && x.b && now - x.at < 30 * 60000 && [x.a, x.b].includes(me.uid) && [x.a, x.b].includes(p.user_id))) return;   // 已經有「邀請一起玩」那則了
    try{ if(now - (+localStorage.getItem(lk) || 0) < 30 * 60000) return; localStorage.setItem(lk, String(now)); }catch(e){ return; }
    const dup = () => messages.some(m => m.kind === "watch" && String(m.media || "").includes(key) && Date.now() - new Date(m.created_at).getTime() < 30 * 60000);
    if(dup()) return;
    await new Promise(r => setTimeout(r, 1000 + Math.random() * 2500));   // 兩個人同時開始時，晚一點的人看到已經有了就不貼
    if(dup()) return;
    const gm = games.find(z => z.id === g); if(!gm) return;
    const media = JSON.stringify({ k: key, g, a: me.uid, b: p.user_id });
    try{ const row = await B.send(`${me.name} 和 ${p.name} 在玩「${gm.name}」，大家可以來觀戰！`, "watch", me.name, me.cat, media); addMessage(row); }catch(e){}
  }
  // 家人對局中：畫面最上面一直浮著「誰跟誰在玩」，直到分出勝負（或 30 分鐘沒動）
  const famBanHide = new Set(), famBanSeen = new Set(); let famBanLast = [];
  async function famLivePoll(){
    if(!isFam() || others().length < 2 || !B.liveGames || document.visibilityState !== "visible"){ famBanPaint([]); return; }
    let rows; try{ rows = await famLiveRows(); }catch(e){ return; }
    famBanPaint(famLiveParse(rows.filter(r => !r.win)));
  }
  function famBanPaint(xs){
    famBanLast = xs;
    const x = route === "watch" ? null : xs.find(z => !famBanHide.has(z.key));
    let el = $("famBan");
    if(!x){ if(el) el.remove(); return; }
    const g = games.find(z => z.id === x.g), isNew = !famBanSeen.has(x.key);
    famBanSeen.add(x.key);
    if(!el){ el = document.createElement("div"); el.id = "famBan"; document.body.appendChild(el); }
    if(el.dataset.k !== x.key){
      el.dataset.k = x.key;
      el.innerHTML = `<span class="flCats">${sprite(x.a.cat || "orange", "happy")}<i>VS</i>${sprite(x.b.cat || "white", "happy")}</span><span class="flTxt"><b>${esc(x.a.name)} 和 ${esc(x.b.name)}</b><small>正在玩「${esc(g ? g.name : x.g)}」</small></span><button class="btn" id="fbGo">觀戰</button><button class="fbX" id="fbX" aria-label="收起來">×</button>`;
      el.querySelector("#fbGo").addEventListener("click", () => { SFX.tap(); WATCH = x; el.remove(); go("watch"); });
      el.querySelector("#fbX").addEventListener("click", () => { SFX.tap(); famBanHide.add(x.key); el.remove(); });
      if(isNew){ el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop"); SFX.match(); }
    }
  }
  function famWatchOpen(media){
    let o = null; try{ o = JSON.parse(media); }catch(e){}
    const a = o && members.find(m => m.user_id === o.a), b = o && members.find(m => m.user_id === o.b);
    if(!o || !a || !b || !WATCHABLE.includes(o.g)){ toast("找不到這場遊戲了"); return; }
    SFX.tap(); WATCH = { key: o.k, g: o.g, a, b }; go("watch");
  }
  // ---- 家人模式「邀請一起玩」：在遊戲裡按邀請 → 聊天室貼一則，第一個按「一起玩」的家人直接跟你玩，後來的人去觀戰 ----
  // 誰搶到了記在共用存檔 faminv（{v:{邀請id:{g,a,b,at}}}，用 cas 比對版本，兩個人同時按也只有一個人搶到）
  let FINV = {}, finvSub = null;
  const FINV_TTL = 30 * 60000;
  const finvKey = (g, a, b) => g + ":" + [a, b].map(u => String(u).slice(0, 8)).sort().join("-");
  function finvWatch(){
    if(finvSub || !isFam()) return;
    finvSub = onState("faminv", st => { FINV = (st && st.v) || {};
      finvCheck(); if(chatVisible()) drawList(false); });
    getState("faminv").then(r => { FINV = (r && r.state && r.state.v) || {}; finvCheck(); if(chatVisible()) drawList(false); }).catch(() => {});
  }
  // 我邀請的、有人加入了、還沒處理過的（手機關著的時候被加入，下次打開也會換成跟 ta 玩）
  function finvCheck(){
    let done = []; try{ done = JSON.parse(localStorage.getItem("mw_finvDone") || "[]"); }catch(e){}
    for(const id in FINV){ const x = FINV[id]; if(x.a !== me.uid || !x.b || done.includes(id) || Date.now() - (x.at || 0) > FINV_TTL) continue;
      done.push(id); try{ localStorage.setItem("mw_finvDone", JSON.stringify(done.slice(-40))); }catch(e){}
      finvGotJoin(x); }
  }
  // 我邀請的人來了：換成跟 ta 一起玩，還在遊戲裡就重新開這個遊戲
  function finvGotJoin(x){
    const f = members.find(m => m.user_id === x.b); if(!f) return;
    const gm = games.find(z => z.id === x.g);
    if(buddyId !== x.b){ buddyId = x.b; try{ localStorage.setItem("mw_buddy", x.b); }catch(e){} lastHdr = ""; wasOnline = null; renderHeader(); }
    SFX.match();
    if(route === "game" && curGame && curGame.id === x.g){ toast(`${sprite(f.cat || "orange", "happy")} ${esc(f.name)} 來跟你一起玩了！`, 3500); render(); return; }
    const o = modal(`<div class="soloWarn">${sprite(f.cat || "orange", "wave")}</div><h3>${esc(f.name)} 來了！</h3><p style="text-align:center">要一起玩「${esc(gm ? gm.name : x.g)}」</p>
      <button class="btn" id="fiGo" style="width:100%">去玩</button><button class="btn sub" id="fiNo" style="width:100%;margin-top:8px">等一下</button>`);
    o.querySelector("#fiGo").addEventListener("click", () => { o.remove(); go("game-" + x.g); });
    o.querySelector("#fiNo").addEventListener("click", () => o.remove());
  }
  const finvCan = g => isFam() && others().length >= 1 && PAIR_GAMES.has(g.id) && !g.solo && !famAllOn(g.id);
  let finvLast = {};
  async function finvSend(g){
    const t = Date.now(); if(t - (finvLast[g.id] || 0) < 60000){ toast("剛剛已經邀請過了，等大家回應一下～"); return; }
    finvLast[g.id] = t; SFX.tap();
    const id = t.toString(36) + Math.random().toString(36).slice(2, 6);
    try{ const row = await B.send(`${me.name} 正在玩「${g.name}」，誰要來一起玩？`, "watch", me.name, me.cat, JSON.stringify({ inv: id, g: g.id, a: me.uid, at: t })); addMessage(row);
      toast("已經在聊天室邀請家人了！<br>第一個按「一起玩」的人會直接跟你玩", 3500); }
    catch(e){ finvLast[g.id] = 0; toast("邀請沒有送出去，再試一次"); }
  }
  async function finvJoin(o){
    const a = members.find(m => m.user_id === o.a), gm = games.find(z => z.id === o.g);
    if(!a || !gm){ toast("找不到這場遊戲了"); return; }
    if(Date.now() - (+o.at || 0) > FINV_TTL){ toast("這個邀請已經過期了"); return; }
    SFX.tap();
    let got = null;
    const ns = await update("faminv", st => { st = st && st.v ? st : { v: {} }; const x = st.v[o.inv];
      if(x && x.b){ got = x; return undefined; }
      const now = Date.now(); st.v[o.inv] = { g: o.g, a: o.a, b: me.uid, at: now };
      const ks = Object.keys(st.v).filter(k => now - (st.v[k].at || 0) < 2 * FINV_TTL).sort((p, q) => st.v[q].at - st.v[p].at).slice(0, 30);
      st.v = Object.fromEntries(ks.map(k => [k, st.v[k]])); return st; });
    if(ns && ns.v[o.inv] && ns.v[o.inv].b === me.uid){ FINV = ns.v;
      if(buddyId !== o.a){ buddyId = o.a; try{ localStorage.setItem("mw_buddy", o.a); }catch(e){} lastHdr = ""; wasOnline = null; }
      if(sheetOpen) closeSheet();
      toast(`跟 ${esc(a.name)} 一起玩「${esc(gm.name)}」！`); go("game-" + o.g); return; }
    if(!got){ toast("沒有連上，再試一次"); return; }
    const b = members.find(m => m.user_id === got.b);
    if(got.b === me.uid){ if(buddyId !== o.a){ buddyId = o.a; try{ localStorage.setItem("mw_buddy", o.a); }catch(e){} lastHdr = ""; wasOnline = null; } if(sheetOpen) closeSheet(); go("game-" + o.g); return; }
    if(!b){ toast("這場已經有人了"); return; }
    if(!WATCHABLE.includes(o.g)){ toast(`${esc(b.name)} 先到了，已經在跟 ${esc(a.name)} 玩囉<br>「${esc(gm.name)}」不能觀戰，下次早一點～`, 4000); return; }
    toast(`${esc(b.name)} 先到了，帶你去觀戰！`); if(sheetOpen) closeSheet();
    WATCH = { key: finvKey(o.g, o.a, got.b), g: o.g, a, b }; go("watch");
  }
  function viewWatch(v){
    const W = WATCH, g = W && games.find(z => z.id === W.g);
    if(!W || !g || !isFam()){ go("home"); return; }
    const a = members.find(m => m.user_id === W.a.user_id) || W.a, b = members.find(m => m.user_id === W.b.user_id) || W.b;
    v.innerHTML = `<div class="gtop"><button class="btn sub" id="bBack">◀ 回小窩</button><span class="gname">觀戰・${esc(g.name)}</span></div>
      <div class="box wBar"><span class="flCats">${sprite(a.cat || "orange", "happy")}<i>VS</i>${sprite(b.cat || "white", "happy")}</span><span class="flTxt"><b>${esc(a.name)} 和 ${esc(b.name)}</b><small>只能看，不能幫忙下喔・畫面是從 ${esc(a.name)} 那邊看的</small></span><button class="btn sub" id="wCheer">加油</button></div>
      <div id="gArea" class="watching"></div>`;
    $("bBack").addEventListener("click", () => go("games"));
    $("wCheer").addEventListener("click", () => { const t = Date.now(); if(t - (WATCH.cheerAt || 0) < 8000){ toast("加油收到了，等一下再喊～"); return; } WATCH.cheerAt = t; SFX.heart();
      B.bcast({ t: "famCheer", from: me.uid, to: [a.user_id, b.user_id], g: g.id }); toast(`你幫 ${esc(a.name)} 和 ${esc(b.name)} 加油了！`); });
    // 觀戰用的 ctx：用 A 的角度顯示，所有寫入都擋掉
    const c = Object.create(ctx), aM = { uid: a.user_id, name: a.name, cat: a.cat };
    Object.defineProperty(c, "me", { get: () => aM });
    c.spectate = true;
    c.partner = () => ({ user_id: b.user_id, name: b.name, cat: b.cat });
    c.players = () => [a.user_id, b.user_id].sort();
    c.getState = gid => gid === g.id ? gameSave(W.key) : getState(gid);
    c.onState = (gid, h) => gid === g.id ? onState(W.key, h) : (() => {});
    c.update = async () => null;
    c.notifyPartner = async () => {};
    c.restartable = () => () => {}; c.askRestart = async () => {};
    c.broadcast = () => {}; c.onBroadcast = () => () => {};
    c.lvPlay = () => {};
    if(!g.mount){ gWait($("gArea"), g.id, render); return; }
    curGame = g;
    try{ g.mount($("gArea"), c); }catch(e){ console.error(e); $("gArea").innerHTML = `<div class="box"><div class="k">這個遊戲現在沒辦法觀戰</div></div>`; }
    // 遊戲裡寫「你」的地方改成名字（畫面是從 A 那邊看的）
    const ga = $("gArea"), RE = [[/輪到你了/g, `輪到${a.name}了`], [/你贏了/g, `${a.name}贏了`], [/你輸了/g, `${b.name}贏了`], [/等 ?(.{1,10}?) ?下棋/g, `輪到${b.name}了`], [/^你$/, a.name], [/決定你的隊伍/g, `決定${a.name}的隊伍`]];
    const fix = () => { const w = document.createTreeWalker(ga, NodeFilter.SHOW_TEXT); let n; while((n = w.nextNode())){ let t = n.nodeValue, o = t; for(const [r, x] of RE) t = t.replace(r, x); if(t !== o) n.nodeValue = t; } };
    fix(); const mo = new MutationObserver(() => { mo.disconnect(); fix(); mo.observe(ga, { childList: true, subtree: true, characterData: true }); });
    mo.observe(ga, { childList: true, subtree: true, characterData: true });
  }
  function famBind(root){
    root.querySelectorAll("[data-bud]").forEach(b => b.addEventListener("click", () => { SFX.tap(); setBuddy(b.dataset.bud); }));
    const a = root.querySelector("#famAdd"); if(a) a.addEventListener("click", () => { SFX.tap(); shareInvite(); });
  }
  function famPick(){
    const o = modal(`<h3>要跟誰一起玩？</h3><div class="famBox">${famHtml()}</div><button class="btn sub" id="fpOk" style="width:100%;margin-top:8px">關閉</button>`, "famModal");
    famBind(o); o.querySelectorAll("[data-bud]").forEach(b => b.addEventListener("click", () => o.remove()));
    o.querySelector("#fpOk").addEventListener("click", () => o.remove());
  }
  const famHides = g => false;   // 12/15 起家人 3 人以上的默契大考驗改成兩兩配對（update_119）
  // 首頁像翻書：第 1 頁是小窩（稱號、簽到、小按鈕…到「跟其他小窩的朋友一起玩」），第 2 頁起是遊戲，一頁 4 個
  // 左右滑或按下面的 ◀ ▶ 換頁；記住看到第幾頁，從遊戲回來會停在同一頁
  const H_FX = "slide";   // 翻頁動畫：slide 滑動、fade 淡入縮放、book 翻書、bounce 彈跳、pixel 像素擦、paw 貓掌拍
  let pinEdit = false;
  const gPins = () => { try{ const a = JSON.parse(localStorage.getItem("mw_pins") || "[]"); return Array.isArray(a) ? a.filter(x=>typeof x==="string").slice(0, 40) : []; }catch(e){ return []; } };
  const gPinToggle = id => { const a = gPins(), k = a.indexOf(id); if(k >= 0) a.splice(k, 1); else a.push(id); try{ localStorage.setItem("mw_pins", JSON.stringify(a)); }catch(e){} };
  let hPage = 0; try{ hPage = +sessionStorage.getItem("mw_hpg") || 0; }catch(e){}
  // 12/24 站長：遊戲太多、翻頁麻煩 → 遊戲頁改成「分類標籤＋往下滑」，最上面置頂、最近玩的（只有一頁，不用翻）
  function homePagesHtml(top, gamesHtml){
    return `<div class="hPages" id="hPages"><section class="hPg first" data-p="0">${top}</section><section class="hPg" data-p="1">${gamesHtml}</section></div>`
      + `<div class="hPgBar" id="hPgBar"><button class="hArr" id="hPrev" aria-label="上一頁">◀</button><span class="hDots"><i data-pg="0" class="home"></i><i data-pg="1"></i></span><button class="hArr" id="hNext" aria-label="下一頁"></button></div>`;
  }
  // 遊戲分類（一個遊戲只放一類）；沒列到的算「一個人玩」或「雙人」（看 solo）
  // 12/25 站長：占卜是第一個分類，「全部」裡也排最上面
  const G_CAT = { fdaily:"fortune", ftarot:"fortune", fask:"fortune", fduo:"fortune", banqi:"duo", battleship:"duo", chess:"duo", gomoku:"duo", pool:"duo", fight:"duo", quickdraw:"duo", guess:"duo", boat:"duo", defense:"duo", kitchen:"duo", meld:"duo", moqi:"duo", memoryduo:"duo", stars:"duo",
    draw:"party", poison:"party", wolf:"party", bingo:"party", fishing:"party",
    tetris:"solo", bowl:"solo", catlife:"solo", claw:"solo", claw3d:"solo", match3:"solo", memory:"solo", nobump:"solo", runaway:"solo", runner:"solo", catstack:"solo", stock:"solo", typing:"solo", whack:"solo",
    crispy:"toy", squish:"toy", voicedraw:"toy", wheel:"toy", dog:"toy" };
  const G_TABS = [["all","全部"],["fortune","占卜"],["duo","雙人"],["party","多人"],["solo","單人"],["toy","小玩具"]];
  const G_SEC = { fortune:"貓貓占卜", duo:"雙人對戰", party:"多人派對", solo:"一個人玩", toy:"小玩具・放鬆" };
  const gCatOf = g => G_CAT[g.id] || (g.solo ? "solo" : "duo");
  let gTab = "all"; try{ gTab = sessionStorage.getItem("mw_gTab") || "all"; }catch(e){}
  const gRecent = () => { try{ const a = JSON.parse(localStorage.getItem("mw_gRecent") || "[]"); return Array.isArray(a) ? a.filter(x => typeof x === "string").slice(0, 6) : []; }catch(e){ return []; } };
  const gRecentAdd = id => { const a = gRecent().filter(x => x !== id); a.unshift(id); try{ localStorage.setItem("mw_gRecent", JSON.stringify(a.slice(0, 6))); }catch(e){} };
  // 第 1 頁撐滿一個畫面：內容少（例如已經開通知、沒有提醒）時，各區塊平均拉開，下面不會空一大塊
  function fitFirst(){
    const p = document.querySelector("#view .hPg.first"), bar = $("hPgBar"), nav = $("nav");
    if(!p || !p.classList.contains("on")) return;
    p.style.minHeight = "";
    const top = p.getBoundingClientRect().top + window.scrollY, navH = nav && !nav.classList.contains("hidden") ? nav.offsetHeight : 0;
    const barH = bar ? bar.offsetHeight + 22 : 0, avail = Math.min(window.innerHeight, document.documentElement.clientHeight || 1e9) - top - navH - barH - 32;
    if(avail > p.offsetHeight) p.style.minHeight = avail + "px";
  }
  // iPhone Safari 往下滑時網址列會縮起來，也會觸發 resize（只有高度變）。那時候重算第 1 頁高度，畫面會一直跳、捲不下去，
  // 所以只有寬度變了（轉向）或高度差很多時才重算。
  let ffW = window.innerWidth, ffH = window.innerHeight;
  window.addEventListener("resize", ()=>{ const w = window.innerWidth, h = window.innerHeight;
    if(w === ffW && Math.abs(h - ffH) < 160) return; ffW = w; ffH = h; if(onNest()) fitFirst(); });
  // 12/18 首頁和遊戲分開（站長）：一般人 route home 只有小窩那頁（沒有翻頁列），route games 只有遊戲頁；站長的遊戲頁照舊全部（hMode "all"）
  let hMode = "all";
  // 12/19 站長選 A：站長下面多一顆「首頁」（route nest），跟大家的 home 一樣只放小窩；站長的「遊戲」也只放遊戲
  const onNest = () => route === (isAdmin ? "nest" : "home");
  function homePagesBind(v){
    const box = $("hPages"); if(!box) return;
    const all = [...box.children];
    if(hMode === "home"){ all.forEach((p, i) => { p.classList.toggle("on", i === 0); if(i) p.hidden = true; }); const bar = $("hPgBar"); if(bar) bar.remove();
      document.body.classList.remove("hOnGames"); const gog = $("hGoG"); if(gog) gog.addEventListener("click", () => { SFX.tap(); go("games"); }); fitFirst(); return; }
    if(hMode === "games"){ all[0].hidden = true; all[0].classList.remove("on", "first"); all[1].classList.add("on"); const bar = $("hPgBar"); if(bar) bar.remove();
      document.body.classList.add("hOnGames", "compact"); if(!store.get("mw_gSeen")) store.set("mw_gSeen", "1"); return; }
    const pgs = hMode === "games" ? all.slice(1) : all, n = pgs.length, G = hMode === "games";
    if(hPage >= n) hPage = 0;
    const show = (k, dir) => {
      k = Math.max(0, Math.min(n - 1, k)); const prev = hPage, changed = k !== prev; hPage = k;
      try{ sessionStorage.setItem("mw_hpg", k); }catch(e){}
      const fx = H_FX, anim = changed && dir && !matchMedia("(prefers-reduced-motion: reduce)").matches;
      pgs.forEach((p, i) => { p.classList.toggle("on", i === k); p.classList.remove("fxIn", "fxOut", "fwd", "back"); p.style.top = ""; });
      box.className = "hPages";
      if(anim){
        // 翻頁動畫：舊的那頁疊在上面播「離開」，新的那頁播「進來」；動畫種類看 H_FX
        const old = pgs[prev], d = dir > 0 ? "fwd" : "back";
        box.classList.add("anim", "fx-" + fx);
        old.classList.add("fxOut", d); old.style.top = "0px";
        void pgs[k].offsetWidth; pgs[k].classList.add("fxIn", d);
        clearTimeout(box._t); box._t = setTimeout(()=>{ old.classList.remove("fxOut", "fwd", "back"); old.style.top = ""; pgs[k].classList.remove("fxIn", "fwd", "back"); box.className = "hPages"; }, 560);
        window.scrollTo(0, 0);
      }
      document.querySelectorAll("#hPgBar .hDots i").forEach((d, i) => d.classList.toggle("on", i === k));
      const pv = $("hPrev"), nx = $("hNext");
      if(pv) pv.disabled = k === 0;
      if(nx){ nx.disabled = k === n - 1; nx.textContent = k === 0 && !G ? "遊戲 ▶" : "▶"; nx.classList.toggle("wide", k === 0 && !G); }
      if((k > 0 || G) && !store.get("mw_gSeen")){ store.set("mw_gSeen", "1"); document.querySelectorAll(".hGoG.fresh,#hNext.fresh").forEach(x => x.classList.remove("fresh")); }
      if(nx) nx.classList.toggle("fresh", k === 0 && !G && !store.get("mw_gSeen"));
      document.body.classList.toggle("hOnGames", k > 0 || G); document.body.classList.toggle("compact", k > 0 || G);
      fitFirst();
      if(k === 0 && pinEdit && !G){ pinEdit = false; }
    };
    $("hPrev").addEventListener("click", () => { SFX.tap(); show(hPage - 1, -1); });
    const gog = $("hGoG"); if(gog) gog.addEventListener("click", () => { SFX.tap(); if(G) return; show(1, 1); });
    $("hNext").addEventListener("click", () => { SFX.tap(); show(hPage + 1, 1); });
    // 12/18 站長：遊戲第 2 頁起最上面有「回到第一頁」
    box.querySelectorAll("[data-gfirst]").forEach(b => b.addEventListener("click", () => { SFX.tap(); show(G ? 0 : 1, -1); window.scrollTo(0, 0); }));
    document.querySelectorAll("#hPgBar .hDots i").forEach(d => d.addEventListener("click", () => { SFX.tap(); const k = +d.dataset.pg; show(k, k > hPage ? 1 : -1); }));
    // 手指左右滑：橫向移動夠多、而且比上下移動多才算翻頁（上下滑還是正常捲動）
    let sx = 0, sy = 0, st = 0, ok = false;
    box.addEventListener("touchstart", e => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; st = Date.now(); ok = !e.target.closest("input,textarea,.noSwipe"); }, { passive:true });
    box.addEventListener("touchend", e => { if(!ok) return; const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if(Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5 && Date.now() - st < 800){ show(hPage + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); } }, { passive:true });
    show(hPage, 0);
  }
  // 首頁「活動」那格：左右滑，下面圓點（空的那頁自動藏起來）
  window.MpetNavRefresh = () => navPetPaint();
  function navPetPaint(){ const e = $("niPet"); if(e && window.MpetNavArt){ try{ const a = MpetNavArt(); e.innerHTML = a.img; e.style.background = a.sky; e.parentNode.style.background = a.rim; }catch(x){} } }
  function hActBind(){ const a = $("hAct"); if(!a) return;
    const list = () => [...a.children].filter(x => x.offsetWidth && x.innerHTML.trim());
    const cur = ss => { let b = 0, bd = 1e9; const L = a.getBoundingClientRect().left; ss.forEach((x, k) => { const dd = Math.abs(x.getBoundingClientRect().left - L); if(dd < bd){ bd = dd; b = k; } }); return b; };
    const go = k => { const ss = list(); if(!ss.length) return; k = (k + ss.length) % ss.length; a.scrollTo({ left: a.scrollLeft + ss[k].getBoundingClientRect().left - a.getBoundingClientRect().left, behavior:"smooth" }); };
    const paint = () => { const ss = list(), d = $("hActDots"); if(!d) return;
      const i = cur(ss), arr = ss.length > 1 && matchMedia("(hover:hover) and (pointer:fine)").matches;
      d.innerHTML = ss.length > 1 ? (arr ? `<button class="hActA" data-ha="-1" aria-label="上一個">◀</button>` : "") + ss.map((_, k) => `<i class="${k === i ? "on" : ""}" data-hk="${k}"></i>`).join("") + (arr ? `<button class="hActA" data-ha="1" aria-label="下一個">▶</button>` : "") : ""; const n = $("hActN"); if(n) n.textContent = ss.length > 1 ? `${i + 1}／${ss.length} ▸` : ""; };
    a.addEventListener("scroll", () => { clearTimeout(a._t); a._t = setTimeout(paint, 60); }, { passive:true });
    const d = $("hActDots"); if(d) d.onclick = e => { const t = e.target.closest("[data-ha],[data-hk]"); if(!t) return; const ss = list(), i = cur(ss); go(t.dataset.ha ? i + +t.dataset.ha : +t.dataset.hk); };
    const n = $("hActN"); if(n){ n.style.cursor = "pointer"; n.onclick = () => go(cur(list()) + 1); }
    // 電腦用滑鼠拖著換
    let dr = null; a.addEventListener("pointerdown", e => { if(e.pointerType !== "mouse" || e.button) return; dr = { x:e.clientX, s:a.scrollLeft, mv:false, i:cur(list()) }; });
    a.addEventListener("pointermove", e => { if(!dr) return; const dx = e.clientX - dr.x; if(!dr.mv && Math.abs(dx) > 6){ dr.mv = true; a.style.scrollSnapType = "none"; try{ a.setPointerCapture(e.pointerId); }catch(x){} } if(dr.mv){ a.scrollLeft = dr.s - dx; e.preventDefault(); } });
    a.addEventListener("pointercancel", () => { if(dr){ dr = null; a.style.scrollSnapType = ""; } });
    a.addEventListener("pointerup", e => { if(!dr) return; const o = dr; dr = null; if(!o.mv) return; a.style.scrollSnapType = ""; const dx = e.clientX - o.x; go(Math.abs(dx) > 40 ? o.i + (dx < 0 ? 1 : -1) : o.i);
      const stop = ev => { ev.stopPropagation(); ev.preventDefault(); }; a.addEventListener("click", stop, { capture:true, once:true }); setTimeout(() => a.removeEventListener("click", stop, true), 50); });
    a.addEventListener("dragstart", e => e.preventDefault());
    paint(); setTimeout(paint, 900); setTimeout(paint, 2500); }
  function viewHome(v, force){
    if(isAdmin && !force) return viewAdmin(v);
    const p = partner();
    let html = `<div class="title">喵<i class="ttlDe">的</i><b>小窩</b>${isBestie()||isSolo()||isFam()?`<span class="modeTag">${modeArt(roomMode)}${MI().name}</span>`:""}</div><div class="ttlRow" id="ttlRow"></div>${isFam() ? `<div id="famLive"></div><div class="box famBox" id="famBox">${famHtml()}</div>` : ""}<div id="truceHome">${truceBar()}</div><div class="hStat cmp${p ? "" : " one"}">${p ? `<div class="box ckCard" id="ckCard">${ckHtml()}</div>` : ""}<button class="box fishCard" id="meter"></button></div><div class="hTiles" id="hTiles">${homeTiles()}</div>`;
    if(!p && !isSolo()) html += `<div class="box banner warn waitBan"><span class="bi">⚠️</span><div style="flex:1">${pw()}還沒加入！把邀請碼 <b style="font-weight:400;color:var(--pinkT);letter-spacing:2px">${esc(B.code||"")}</b> 傳給 ta<div class="waitWarn">⏰ <b>14 天</b>都沒人加入、你也沒打開的話，<b>小窩會自動刪除</b>，裡面的紀錄也會不見！</div></div><button class="btn" id="bInv">傳邀請</button></div>`;
    const alb = stateCache.album && stateCache.album.state, apct = alb ? (alb.bytes||0)/albumLimit : 0;
    if(apct >= .7 && !NO_MEDIA) html = html.replace('<div id="truceHome">', `<div class="box banner ${apct>=.85?"warn":""}" id="albBan"><span class="bi">${icon("camera")}</span><div style="flex:1">相簿已經用了 ${Math.round(apct*100)}%${apct>=.85?"，該刪一些照片了 🥺":"，可以開始整理照片囉"}</div><button class="btn" id="bAlbum">去整理</button></div><div id="truceHome">`);
    if(false) html += `<div class="box banner ${apct>=.85?"warn":""}"><span class="bi">${icon("camera")}</span><div style="flex:1">相簿已經用了 ${Math.round(apct*100)}%${apct>=.85?"，該刪一些照片了 🥺":"，可以開始整理照片囉"}</div><button class="btn" id="bAlbum">去整理</button></div>`;
    if(!standalone && !store.get("mw_instHide")) html += `<div class="box banner instBan"><span class="bi">📲</span><div style="flex:1">下載到手機，用起來像 App，也收得到通知</div><button class="btn" id="bInstH">下載</button><button class="instX" id="bInstX" aria-label="關閉">✕</button></div>`;
    if(pushState()!=="on" && store.get("mw_pushOff")!=="1") html += `<div class="box banner slim"><span class="bi">${icon("bell")}</span><div style="flex:1">${isSolo() ? "開通知，提醒時間到會跳出來" : "開通知，ta 傳訊息會跳出來"}</div><button class="btn mint" id="bPush">開啟</button></div>`;
    // 雙人小窩還在等 ta 加入：一個人能玩的排前面，要兩個人的加上「等 ta 加入」
    const waitingTa = !p && !isSolo(), ALONE = ["pool","stars","notes","pet"];
    const canAlone = g => g.solo || ALONE.includes(g.id);
    const gl = games.filter(g=>!g.hidden && (!g.owner || isAdmin) && (!isSolo() || g.solo) && !famHides(g));   // owner:true＝只有站長小窩看得到（先試玩）
    // 新遊戲排最前面：registerGame 有寫 added（"YYYY-MM-DD"）的，上線 3 天內排最前面（越新越前面），之後回到原本的位置；NEW 標籤顯示 14 天
    const gAge = g => g.added ? Date.now() - new Date(g.added + "T00:00:00+08:00").getTime() : 1e15;
    const frontKey = g => gAge(g) < 3*86400e3 ? String(g.added) : "";
    gl.sort((a,b)=>frontKey(b).localeCompare(frontKey(a)));
    const isNewG = g => gAge(g) < 14*86400e3;
    // 12/25 多語言：內容是中文的遊戲（題庫、詞庫、故事、新聞），外文介面在卡片上標「中文」
    const zhOnlyG = g => { const L = window.I18N; return !!(L && L.on && !L.hans && !L.yue && { moqi:1, draw:1, meld:1, catlife:1, stock:1, fdaily:1, ftarot:1, fask:1, fduo:1 }[g.id]); };
    if(waitingTa) gl.sort((a,b)=>(canAlone(b)?1:0)-(canAlone(a)?1:0));
    // 置頂（每個人存在自己的手機）：照置頂的先後排在最前面
    const pins = gPins(); gl.sort((a,b)=>{ const x = pins.indexOf(a.id), y = pins.indexOf(b.id); return (x<0?1e9:x) - (y<0?1e9:y); });
    const gCard = (g, sm) => g.wip && !isAdmin ? `<div class="gcard soon wip" data-wip="1"><span class="gi">${window.GameArt && GameArt[g.id] ? `<span class="ga">${GameArt[g.id]()}</span>` : g.icon()}</span><span class="gn">${esc(g.name)}</span><span class="gd">🚧 待開發中</span></div>`
      : sm ? `<button class="gRc" data-g="${g.id}"><span class="gi">${window.GameArt && GameArt[g.id] ? `<span class="ga">${GameArt[g.id]()}</span>` : g.icon()}</span><span class="gn">${esc(g.name)}</span></button>`
      : `<button class="gcard${G_CAT[g.id] === "fortune" ? " fzCard" : ""}${waitingTa && !canAlone(g) ? " needTa" : ""}${pins.includes(g.id) ? " pinned" : ""}" data-g="${g.id}">${pins.includes(g.id) || pinEdit ? `<span class="gPin">${pins.includes(g.id) ? "置頂" : "＋置頂"}</span>` : ""}<span class="gi">${window.GameArt && GameArt[g.id] ? `<span class="ga">${GameArt[g.id]()}</span>` : g.icon()}</span>${isNewG(g) ? `<span class="gNew">NEW</span>` : ""}${zhOnlyG(g) ? `<span class="gZh">中文</span>` : ""}<span class="gn">${esc(g.name)}</span><span class="gd">${esc(g.desc)}</span>${waitingTa && !canAlone(g) ? `<span class="gb gWait">等 ta 加入</span>` : g.wip?`<span class="gb">🚧 測試中</span>`:g.badge&&g.badge()?`<span class="gb">${esc(g.badge())}</span>`:""}</button>`;
    const tabs = G_TABS.filter(([k]) => k === "all" || gl.some(g => gCatOf(g) === k));
    if(!tabs.some(([k]) => k === gTab)) gTab = "all";
    const gPanel = () => {
      const grid = (list, cls) => `<div class="games gGrid${pinEdit?" pinEdit":""}${cls ? " " + cls : ""}">${list.map(g => gCard(g)).join("")}</div>`;
      if(gTab !== "all"){ const list = gl.filter(g => gCatOf(g) === gTab); return `<div class="gSecH">${G_SEC[gTab]}<small>${list.length} 個</small></div>` + grid(list); }
      let h = "";
      const pg = gl.filter(g => pins.includes(g.id));
      if(pg.length || pinEdit) h += `<div class="gSecH">${icon("star")}置頂</div>` + (pg.length ? grid(pg, "gMix") : `<p class="gEmpty">點下面的遊戲就能置頂</p>`);
      const sec = k => { const list = gl.filter(g => gCatOf(g) === k && !pins.includes(g.id)); return list.length ? `<div class="gSecH">${G_SEC[k]}<small>${list.length} 個</small></div>` + grid(list) : ""; };
      const rc = gRecent().map(id => gl.find(g => g.id === id)).filter(g => g && !pins.includes(g.id));
      if(rc.length && !pinEdit) h += `<div class="gSecH">最近玩的</div><div class="gRcRow" data-noswipe>${rc.map(g => gCard(g, 1)).join("")}</div>`;
      h += sec("fortune");
      h += `<div class="gThxW">${thxCard()}</div>`;
      tabs.slice(1).forEach(([k]) => { if(k !== "fortune") h += sec(k); });
      return h;
    };
    const gamesHtml = `<div class="gHead"><span>遊戲 <b>${gl.length}</b> 個</span><button class="gPinBtn${pinEdit?" on":""}" id="gPinEd">${pinEdit ? "完成" : "置頂設定"}</button></div>${PT.ok ? ptEntryHtml() : ""}<div class="gTabs" id="gTabs" data-noswipe>${tabs.map(([k, n]) => `<button class="gTab${k === gTab ? " on" : ""}" data-gt="${k}">${n}</button>`).join("")}</div><div id="gPanel">${gPanel()}</div>`;
    const gNote = `<p class="gNote">本站遊戲純屬娛樂，不是賭博。貓幣、股市資金等都是虛擬的，不能儲值、不能換成現金或獎品。</p>`;
    html = html.replace('<div id="truceHome">', () => iaHomeHtml() + '<div id="truceHome">');
    if(fbUnread > 0) html = html.replace('<div id="truceHome">', `<div class="box banner fbBan" id="fbBan"><span class="bi">📮</span><div style="flex:1">站長回覆你的回報了！</div><button class="btn" id="bFbH">看看</button></div><div id="truceHome">`);
    // 第 1 頁最下面：大大的「去玩遊戲」卡片（新來的人才找得到遊戲在第 2 頁），3 個遊戲的小圖＋有幾個遊戲；還沒翻過遊戲頁的人箭頭會跳
    const gArt = g => window.GameArt && GameArt[g.id] ? `<span class="ga">${GameArt[g.id]()}</span>` : g.icon();
    const gSeen = !!store.get("mw_gSeen"), gNew = gl.find(isNewG);
    // 12/20 首頁整理（A 版）：「來玩遊戲」卡拿掉（下面有遊戲按鈕）；聖誕樹、冬日任務、六日修 bug 放進同一格「活動」左右滑
    html = html.replace('<div class="hTiles" id="hTiles">', () => `<div class="hSec">活動<span id="hActN"></span></div><div class="hAct" id="hAct" data-noswipe><div class="hActS" id="wtCardW"></div><div class="hActS" id="tyCardW"></div><div class="hActS">${xmCardHtml()}</div><div class="hActS" id="qsCardW"></div><div class="hActS">${bugCardHtml()}</div></div><div class="hActDots" id="hActDots"></div><div class="hSec">小工具</div><div class="hTiles" id="hTiles">`);
    hMode = route === "games" ? "games" : "home";
    v.innerHTML = homePagesHtml(html, gamesHtml + gNote);
    xmCardBind(); qsCardRefresh(); tyCardRefresh(); wtCardRefresh(); bugCardBind(); iaHomeBind(); hActBind();
    renderMeter(); if(p) ckRefresh(); if(isFam()){ famBind(v); famLiveLoad(); }
    const bfh=$("bFbH"); if(bfh) bfh.addEventListener("click", ()=>askFeedback());
    const gpBind = () => {
      $("gPanel").querySelectorAll("[data-g]").forEach(b=>b.addEventListener("click",()=>{ if(pinEdit){ SFX.tap(); gPinToggle(b.dataset.g); render(); return; } gRecentAdd(b.dataset.g); if(b.classList.contains("fzCard")){ if(b.classList.contains("in")) return; SFX.tap(); b.classList.add("in"); setTimeout(() => { if(b.isConnected) go("game-"+b.dataset.g); }, 420); return; } go("game-"+b.dataset.g); }));
      $("gPanel").querySelectorAll("[data-wip]").forEach(b=>b.addEventListener("click",()=>{ SFX.tap(); toast("🚧 這個遊戲還在開發中，敬請期待～"); }));
      const thc = $("gThx"); if(thc) thc.addEventListener("click", () => { SFX.tap(); if(pinEdit){ toast("感謝走廊一直都在，不用置頂喔"); return; } thxFrom = "games"; go("thanks"); });
    };
    gpBind();
    v.querySelectorAll("[data-gt]").forEach(b => b.addEventListener("click", () => { if(b.dataset.gt === gTab) return; SFX.tap(); gTab = b.dataset.gt; try{ sessionStorage.setItem("mw_gTab", gTab); }catch(e){}
      v.querySelectorAll("[data-gt]").forEach(x => x.classList.toggle("on", x === b)); $("gPanel").innerHTML = gPanel(); gpBind();
      const t = $("gTabs"); if(t && t.getBoundingClientRect().top < 0) t.scrollIntoView({ block:"start" }); }));
    const pe = $("gPinEd"); if(pe) pe.addEventListener("click", ()=>{ SFX.tap(); pinEdit = !pinEdit; render(); if(pinEdit) toast("點遊戲就能置頂或取消置頂，好了按「完成」", 3500); });
    ptEntryBind(); homePagesBind(v);
    bindTiles();
    const bi=$("bInv"); if(bi) bi.addEventListener("click", shareInvite);
    if(!p && !isSolo() && !store.get("mw_waitWarn")){ store.set("mw_waitWarn","1");
      setTimeout(()=>{ if(route!=="home" || partner() || document.querySelector(".careModal, .mwTour")) { store.set("mw_waitWarn",""); return; }
        const o = modal(`<h3>⚠️ 重要提醒</h3><p style="text-align:left;line-height:1.8">你的小窩還在等 ${esc(pw())} 加入。<br><b style="color:var(--pinkT);font-weight:400">開了 14 天都沒人加入、你也沒打開的話，小窩會自動刪除</b>，裡面的紀錄也會一起不見。<br><br>記得把邀請碼 <b style="font-weight:400;color:var(--pinkT);letter-spacing:2px">${esc(B.code||"")}</b> 傳給 ta 喔！只想自己玩的話，可以重新開一個「單人模式」的小窩。</p><button class="btn" id="wwInv" style="width:100%">💌 現在傳邀請給 ta</button><button class="btn sub" id="wwOk" style="width:100%;margin-top:8px">我知道了</button>`, "waitModal");
        o.querySelector("#wwInv").addEventListener("click", ()=>{ o.remove(); shareInvite(); });
        o.querySelector("#wwOk").addEventListener("click", ()=>o.remove()); }, 2200); }
    const ba=$("bAlbum"); if(ba) ba.addEventListener("click", ()=>go("album"));
    const bp=$("bPush"); if(bp) bp.addEventListener("click", ()=>enablePush().then(()=>render()));
    const bih=$("bInstH"); if(bih) bih.addEventListener("click", doInstall);
    const bix=$("bInstX"); if(bix) bix.addEventListener("click", ()=>{ store.set("mw_instHide","1"); const b=bix.closest(".instBan"); if(b) b.remove(); toast("之後可以在「設定 → 下載 App」下載"); });
  }

  // ---------- chat ----------
  const STK=["normal","happy","love","surprised","sleep","wave","loaf"];
  // [id, face/pose, caption, decoration]
  // [id, face, caption (used for notifications / tooltip only), props: [icon, css, palette, extraClass]]
  const SP = (n, css, pal, cls) => [n, css, pal, cls];
  const STICKERS = [
    ["loveyou","love","愛你",[SP("heart","left:28%;top:-6%;width:46%",null,"beat")]],
    ["miss","cry","想你",[SP("heart","right:2%;top:2%;width:35%",null,"float"),SP("drop","left:18%;top:46%;width:14%"),SP("drop","right:22%;top:50%;width:14%")]],
    ["hug","wave","抱抱",[SP("heart","left:2%;top:30%;width:27%",null,"beat"),SP("heart","right:2%;top:30%;width:27%",null,"beat")],"hug"],
    ["kiss","love","啾～",[SP("lips","right:2%;top:4%;width:40%",null,"beat"),SP("heart","left:6%;top:8%;width:19%",null,"float")]],
    ["morning","happy","早安",[SP("sun","right:0;top:0;width:46%",null,"spin")]],
    ["night","sleep","晚安",[SP("moon","right:4%;top:2%;width:38%"),SP("star","left:6%;top:6%;width:22%",null,"blink")]],
    ["tired","sleep","好累",[SP("battery","right:0;top:2%;width:40%",{R:"#e5486a"},"blink"),SP("drop","left:14%;top:30%;width:15%",null,"fall")],"bow"],
    ["sleepy","curl","好睏",[SP("zz","right:6%;top:4%;width:40%",{O:"#7a8aa0"},"float")],"low"],
    ["bye","wave","掰掰",[SP("paw","left:2%;top:4%;width:24%",null,"blink"),SP("paw","left:20%;top:-4%;width:19%",null,"blink2")]],
    ["haha","happy","哈哈哈",[SP("drop","left:10%;top:28%;width:18%"),SP("drop","right:12%;top:28%;width:18%")],"shake"],
    ["yay","wave","耶～",[SP("spark","left:2%;top:2%;width:24%",{O:"#f0708d"},"blink"),SP("spark","right:2%;top:4%;width:24%",{O:"#6fb7e8"},"blink2"),SP("spark","left:40%;top:-6%;width:22%",{O:"#ffd36b"},"blink")],"jump"],
    ["good","happy","讚啦",[SP("thumb","right:0;top:20%;width:40%",null,"beat")]],
    ["ok","normal","OK",[SP("check","right:2%;top:4%;width:40%",{G:"#6cc49d"})]],
    ["thanks","love","謝謝",[SP("flower","left:2%;top:26%;width:32%",null,"sway")]],
    ["sorry","cry","對不起",[SP("drop","right:10%;top:6%;width:18%",null,"float")],"bow"],
    ["cry","cry","哭哭",[SP("drop","left:16%;top:46%;width:16%",null,"fall"),SP("drop","right:20%;top:46%;width:16%",null,"fall2"),SP("drop","left:30%;bottom:0;width:14%")]],
    ["angry","angry","哼！",[SP("anger","right:2%;top:2%;width:35%",null,"beat")],"shake"],
    ["what","surprised","蛤？",[SP("qmark","right:2%;top:-2%;width:32%",null,"sway")]],
    ["shock","surprised","嚇死",[SP("excl","right:8%;top:0;width:14%",null,"beat"),SP("excl","right:22%;top:4%;width:11%",null,"beat")],"shake"],
    ["hungry","normal","好餓",[SP("fish","right:-2%;top:4%;width:46%",null,"sway"),SP("drop","left:44%;top:56%;width:12%")]],
    ["eat","happy","吃飯了",[SP("onigiri","right:0;top:24%;width:40%",null,"beat")]],
    ["shy","love","害羞",[SP("heart","right:4%;top:6%;width:22%",null,"float"),SP("heart","right:20%;top:-2%;width:16%",null,"float2")],"shy"],
    ["busy","normal","忙碌中",[SP("laptop","left:16%;bottom:0;width:46%"),SP("drop","right:8%;top:8%;width:16%",null,"fall")]],
    ["home","wave","到家了",[SP("home","right:0;top:0;width:43%")]],
    ["wait","normal","等我",[SP("hourglass","right:4%;top:2%;width:30%",null,"spin")]],
    ["cute","love","你好可愛",[SP("spark","left:4%;top:6%;width:24%",{O:"#ffd36b"},"blink"),SP("spark","right:4%;top:20%;width:19%",{O:"#f0708d"},"blink2"),SP("star","right:6%;top:-2%;width:24%",null,"blink")]],
    ["cheer","angry","加油",[SP("headband","left:26%;top:6%;width:50%",{R:"#e5486a"}),SP("flame","right:0;top:0;width:28%",{R:"#ff7a3a",Y:"#ffd36b"},"beat"),SP("flame","left:2%;top:10%;width:18%",{R:"#ff7a3a",Y:"#ffd36b"},"blink")],"jump"],
    ["best","happy","你最棒",[SP("crown","left:30%;top:-10%;width:46%",null,"beat")]],
    ["jealous","angry","吃醋",[SP("bottle","right:0;top:14%;width:32%",null,"sway")]],
    ["please","love","拜託嘛",[SP("bigpaw","left:34%;bottom:2%;width:43%"),SP("spark","right:4%;top:4%;width:22%",{O:"#ffd36b"},"blink")]],
    ["loaf","loaf","耍廢中",[SP("note","right:6%;top:4%;width:27%",null,"float")]],
    ["curl","curl","不想動",[SP("dots","right:8%;top:14%;width:35%",null,"blink")]],
  ];
  const STK_BY = Object.fromEntries(STICKERS.map(x=>[x[0],x]));
  // 生日限定的會動貼圖（有壽星貓的人才能傳）：[id, 兩格動畫的表情, 說明, 道具, 動作]
  const BD_STK = [
    ["hbd",["happy","love"],"生日快樂",[SP("conf","left:0;top:0;width:30%",null,"blink"),SP("conf","right:0;top:4%;width:30%",null,"blink2")],"jump"],
    ["wish",["sleep","love"],"許願中",[SP("star","left:2%;top:30%;width:18%",null,"blink"),SP("star","right:4%;top:36%;width:15%",null,"blink2"),SP("spark","left:18%;top:2%;width:13%",{O:"#ffd36b"},"blink2")],"sway"],
    ["gift",["surprised","love"],"收到禮物",[SP("gift","right:-2%;bottom:2%;width:34%",null,"beat"),SP("spark","right:4%;top:30%;width:14%",{O:"#ffd36b"},"blink")]],
    ["cheers",["happy","love"],"乾杯",[SP("cup","left:0;top:52%;width:24%",null,"sway"),SP("cup","right:0;top:52%;width:24%",null,"sway")],"jump"],
    ["thx",["love","happy"],"謝謝大家",[SP("heart","left:2%;top:34%;width:20%",null,"float"),SP("heart","right:0;top:24%;width:17%",null,"float2")],"sway"],
    ["party",["happy","surprised"],"派對開始",[SP("horn","right:-6%;top:44%;width:32%",null,"beat"),SP("conf","left:0;top:2%;width:28%",null,"fall"),SP("conf","right:2%;top:0;width:24%",null,"fall2")],"shake"],
    ["older",["cry","normal"],"又老一歲",[SP("drop","left:12%;top:42%;width:12%",null,"fall"),SP("drop","right:16%;top:42%;width:12%",null,"fall2")]],
    ["fly",["normal","happy"],"飛起來了",[SP("spark","left:4%;bottom:6%;width:14%",{O:"#6fb7e8"},"blink"),SP("spark","right:6%;bottom:14%;width:12%",{O:"#f0708d"},"blink2")],"bdFly"],
  ];
  function stkLook(id){
    const m = /^bd:([a-z]+):([1-9])$/.exec(id || "");
    if(m){ const b = BD_STK.find(x=>x[0]===m[1]); return b ? { bd:b, col:+m[2] } : null; }
    return STK_BY[id] ? { st:STK_BY[id] } : null;
  }
  const stkCap = id => { const l = stkLook(id); return l ? (l.bd ? l.bd[2] : l.st[2]) : ""; };
  const spHtml = list => (list||[]).map(([n,css,pal,cls])=>`<span class="sp ${cls||""}" style="${css}">${icon(n,pal||undefined)}</span>`).join("");
  function bdStkHtml(b, col){
    const c = "bd" + col, [f1, f2] = b[1];
    return `<span class="stkArt bdStk ${b[4]||""}" title="${esc(b[2])}"><span class="stkCat bdF"><span class="f1">${sprite(c,f1)}</span><span class="f2">${sprite(c,f2)}</span></span>${spHtml(b[3])}</span>`;
  }
  // 我現在能傳的貼圖（有壽星貓的話，生日貼圖排最前面）
  function bdStkCol(){ return Pix.isBd(me.cat) ? +me.cat.slice(2) : BD.cols.length ? BD.cols[0] : (ctx.testAll() ? 1 : 0); }
  function myStk(){
    const col = bdStkCol(), base = STICKERS.map(x=>[x[0], x[2]]);
    return col ? BD_STK.map(b=>[`bd:${b[0]}:${col}`, b[2], 1]).concat(base) : base;
  }
  function stickerHtml(id, cat){
    const L = stkLook(id); if(L && L.bd) return bdStkHtml(L.bd, L.col);
    const st = STK_BY[id];
    if(!st){ return id==="heart" ? icon("heart") : sprite(cat||"orange", STK.includes(id)?id:"normal", Pix.isBd(cat) ? {plain:true} : undefined); }
    const props = (st[3]||[]).map(([n,css,pal,cls])=>`<span class="sp ${cls||""}" style="${css}">${icon(n,pal||undefined)}</span>`).join("");
    // 壽星貓傳一般貼圖時，拿掉氣球和蛋糕，跟其他貓咪一樣
    // 乞丐貓：一半的貼圖用第二型態（住紙箱的樣子）
    const so = Pix.isBd(cat) ? {plain:true} : Pix.isPc(cat) ? {look: STICKERS.findIndex(x=>x[0]===id) % 2} : undefined;
    return `<span class="stkArt ${st[4]||""}" title="${esc(st[2])}"><span class="stkCat">${sprite(cat||"orange", st[1], so)}</span>${props}</span>`;
  }

  const QK = {
    "兄弟": ["兄弟！","笑死 (≧▽≦)","出來打球","開黑嗎 (•̀ᴗ•́)و","吃宵夜？","讚啦 (ゝω・)v","衝啊！","等我一下","在幹嘛？","到家了","晚安 ( ˘ω˘ )zzZ","請你喝飲料","辛苦了","抱歉啦","好喔 (｀・ω・´)ゞ","哈哈哈哈"],
    "閨蜜": ["愛你 (♡˙︶˙♡)","想你了","抱抱 (つ≧▽≦)つ","姊妹！","笑死 (≧▽≦)","出來玩！","八卦時間 (¬‿¬)","晚安 ( ˘ω˘ )zzZ","早安 ヾ(＾∇＾)","在幹嘛？","吃飯了嗎？","好想見你","你最棒了！","對不起嘛 (｡•́︿•̀｡)","快回我～","我到家了","好喔 (｀・ω・´)ゞ","哈哈哈哈"],
    "家人": ["回家吃飯囉","吃飽了嗎？","我到家了","晚安 ( ˘ω˘ )zzZ","早安 ヾ(＾∇＾)","在幹嘛？","今天辛苦了","記得帶傘","愛你們 (♡˙︶˙♡)","想你們了","等我一下","好喔 (｀・ω・´)ゞ","謝謝！","週末一起出去玩？","注意安全","哈哈哈哈"],
    "常用語": ["我愛你 (♡˙︶˙♡)","想你了","抱抱 (つ≧▽≦)つ","親親 (づ￣ ³￣)づ","晚安 ( ˘ω˘ )zzZ","早安 ヾ(＾∇＾)","在幹嘛？","吃飯了嗎？","好想見你","你最棒了！","對不起嘛 (｡•́︿•̀｡)","快回我～","我到家了","等等打給你","好喔 (｀・ω・´)ゞ","哈哈哈哈"],
  };
  let lastSeen = +(store.get("mw_seen")||0);
  const imgCache = {};
  // ---- 聊天室傳圖片／語音（12/22，後端 docs/chat_files.md）：後端開了（CF.on 且沒被停用）才顯示相機和麥克風 ----
  let CF = null, CF_AT = 0;
  const cfOn = () => !!(CF && CF.on && !CF.ban);
  async function cfLoad(force){ if(!B || !B.chatFileStatus) return CF = { on:false }; if(CF && !force && Date.now() - CF_AT < 120000) return CF;
    try{ CF = await B.chatFileStatus() || { on:false }; }catch(e){ CF = { on:false }; } CF_AT = Date.now(); return CF; }
  const CF_ERR = { off:"傳照片和語音還沒開放", no_member:"要先加入小窩才能傳", ban:"這個小窩的傳照片和語音被站長停用了", too_many:"今天傳太多了，明天再試", too_big:"檔案太大了", bad_type:"不支援這種格式", full:"主機空間滿了，先用文字聊吧", auth:"登入過期了，請重新整理再試", busy:"傳送失敗，請檢查網路再試一次", bad_file:"檔案過期了，請重新選一次" };
  const cfErrTxt = m => { m = String(m || ""); const k = Object.keys(CF_ERR).find(k => m.includes(k)); return k ? CF_ERR[k] : null; };
  // 網址快取（後端同一個檔案約 6 小時才換網址，這裡記 5 小時；空字串＝過期／被檢舉）
  const CFU = {};
  async function cfUrls(ids, force){
    const now = Date.now(), need = [...new Set(ids)].filter(id => id && (force || !(CFU[id] && now - CFU[id].at < 18e6)));
    for(let i = 0; i < need.length; i += 200){ const part = need.slice(i, i + 200); const got = await B.chatFileUrls(part).catch(() => null);
      if(got) part.forEach(id => { CFU[id] = { u: got[id] || "", at: now }; }); }
    return Object.fromEntries(ids.map(id => [id, CFU[id] ? CFU[id].u : null]));
  }
  // 第一次傳檔案前的說明（站長同意的規則）
  function cfRules(){
    if(store.get("mw_cfRule") === "1") return Promise.resolve(true);
    return new Promise(res => { const o = modal(`<h3 class="cfRH">${icon("camera")}傳照片和語音之前</h3>
      <ul class="cfRL"><li><b>禁止傳私密、裸露的影像。</b>未滿 18 歲的私密影像是<b>違法</b>的，傳了會被停用並配合調查。</li>
      <li>照片和語音只有這個小窩的人看得到，<b>30 天後自動刪除，沒有備份</b>，重要的請自己存起來。</li>
      <li>管主機的人技術上看得到檔案，只有處理檢舉或法律要求時才會碰。</li>
      <li>看到不舒服的照片或語音，長按那則訊息可以<b>檢舉</b>。</li></ul>
      <button class="btn" id="cfOk" style="width:100%">我知道了</button><button class="btn sub" id="cfNo" style="width:100%;margin-top:8px">先不要</button>`, "cfRule");
      o.querySelector("#cfOk").onclick = () => { store.set("mw_cfRule", "1"); o.remove(); res(true); };
      o.querySelector("#cfNo").onclick = () => { o.remove(); res(false); }; });
  }
  async function cfReport(m){
    const WHY = [["nude","私密或裸露的影像"],["minor","可能是未成年的私密影像"],["harass","騷擾、威脅或霸凌"],["other","其他讓我不舒服的內容"]];
    const o = modal(`<h3>檢舉這個${m.kind === "voice" ? "語音" : "照片"}</h3><p class="k" style="text-align:left">檢舉後<b>兩邊都看不到這個檔案</b>，站長會收到通知（只有小窩邀請碼、訊息編號和原因，不會看到你們的聊天）。</p>
      <div class="cfWhy">${WHY.map(([k, t], i) => `<label><input type="radio" name="cfw" value="${k}"${i ? "" : " checked"}> ${t}</label>`).join("")}</div>
      <button class="btn" id="cfRp" style="width:100%">送出檢舉</button><button class="btn sub" id="cfRx" style="width:100%;margin-top:8px">取消</button>`);
    o.querySelector("#cfRx").onclick = () => o.remove();
    o.querySelector("#cfRp").onclick = async e => { const b = e.currentTarget, why = (o.querySelector("input[name=cfw]:checked") || {}).value || "other"; b.disabled = true; b.textContent = "送出中…";
      try{ const r = await B.rpc("chat_file_report", { p_msg: m.id, p_why: why });
        if(r && r.ok){ o.remove(); CFU[m.media] = { u:"", at: Date.now() }; SFX.tap(); toast("檢舉送出了，這個檔案已經看不到了"); if(chatVisible()) drawList(false); return; }
        b.disabled = false; b.textContent = "送出檢舉"; toast(r && r.error === "own" ? "不能檢舉自己傳的" : r && r.error === "too_many" ? "檢舉太多次了，晚點再試" : r && r.error === "not_found" ? "找不到這則訊息了" : "沒有成功，再試一次", 4000); }
      catch(err){ b.disabled = false; b.textContent = "送出檢舉"; toast("沒有成功，再試一次", 4000); } };
  }
  // 站長小窩：「📮 ○○ 傳了回報／回覆了」是回報信箱的提醒（後台有自己的數字），不算進聊天的未讀；
  // 伺服器會幫小窩每個人各插一則（推播用），所以其他管理員以前會一次算 2～3 則（12/13）
  const fbMemo = m => m.kind==="memo" && String(m.body||"").startsWith("📮") && !String(m.body||"").startsWith("📮 站長回覆");
  function unread(){ return messages.filter(m=>m.id>lastSeen && m.sender!==me.uid && m.kind!=="ping" && !(isAdmin && fbMemo(m))).length; }
  let lastReported = 0;
  function markSeen(){
    const mx=messages.reduce((a,m)=>Math.max(a,m.id),0);
    if(mx>lastSeen){ lastSeen=mx; store.set("mw_seen",String(mx)); }
    renderBadge();
    if(chatVisible() && document.visibilityState==="visible" && mx>lastReported){
      const myRow = members.find(x=>x.user_id===me.uid);
      if(!myRow || (myRow.last_read||0) < mx){ lastReported = mx; B.updateMe({ last_read: mx }).catch(()=>{ lastReported = 0; }); }
    }
  }
  function renderBadge(){ const n=unread(); for(const id of ["badge","fabBadge"]){ const b=$(id); if(!b) continue; b.textContent=n>99?"99+":n; b.classList.toggle("hidden", n===0); } }
  // ---------- chat sheet (chat without leaving a game) ----------
  let sheetOpen = false, lastGame = null;
  function chatVisible(){ return route==="chat" || sheetOpen || (!!$("deskChat") && !document.body.classList.contains("tyPlaying")); }

  // 12/25 電腦橫螢幕：左邊主畫面、右邊一直開著聊天室（手機、窄螢幕、單人小窩照舊）
  const DESK_MIN = 900;
  function deskWant(){ return innerWidth >= DESK_MIN && innerWidth / innerHeight >= 1.15 && !isSolo() && !!B.coupleId && !!partner() && route !== "chat" && !$("onboard"); }
  function deskDrop(){ const p = $("deskChat"); if(p){ p.remove(); kb = null; document.body.classList.remove("kbd"); } document.body.classList.remove("desk"); }
  function deskBot(){ const nav = $("nav"); if(!nav || nav.classList.contains("hidden")) return 12; const r = nav.getBoundingClientRect(); if(!r.height || getComputedStyle(nav).display === "none") return 12; return Math.max(12, innerHeight - r.top + (document.body.classList.contains("xmas") ? 18 : 8) + 30); }
  function deskSync(){
    if(!deskWant()){ deskDrop(); return; }
    document.body.classList.add("desk"); document.body.style.setProperty("--deskBot", deskBot() + "px");
    let p = $("deskChat");
    // 喵喵打字打字中要用整個寬度：聊天室先藏起來（style.css body.tyPlaying），打完回來再補上這段時間的訊息
    const hid = document.body.classList.contains("tyPlaying"); if(p){ if(hid){ const t = $("txt"); if(t && document.activeElement === t) t.blur(); } else if(p._hid){ drawList(true); markSeen(); } p._hid = hid; }
    if(!p){ if(sheetOpen) closeSheet(); const pp = partner();
      p = document.createElement("aside"); p.id = "deskChat"; p.className = "deskChat";
      p.innerHTML = `<div class="dcHd"><span class="dcC">${sprite(pp ? pp.cat : "white", "happy")}</span><b>${esc(pp ? (isFam() ? "全家聊天室" : pp.name) : "聊天")}</b><button class="btn sub" id="dcFull" title="打開完整的聊天室（搜尋、通話）">完整聊天室 ▸</button></div><div class="sheetBody" id="deskBody"></div>`;
      document.body.appendChild(p); kb = null;
      p.querySelector("#dcFull").addEventListener("click", () => { SFX.tap(); go("chat"); });
      viewChat($("deskBody")); }
  }
  addEventListener("resize", () => setTimeout(deskSync, 80));
  function openSheet(){
    if($("deskChat")){ const t = $("txt"); if(t) t.focus(); return; }
    if(sheetOpen) return;
    sheetOpen = true; kb = null;
    const sh = document.createElement("div"); sh.id="sheet"; sh.className="sheet";
    sh.innerHTML = `<div class="sheetIn"><div class="sheetHd"><span>${sprite(partner()?partner().cat:"white","happy")}</span><b>${esc(partner()?partner().name:"聊天")}</b><button id="sheetX">收起 ▾</button></div><div class="sheetBody" id="sheetBody"></div></div>`;
    document.body.appendChild(sh);
    sh.addEventListener("click", e=>{ if(e.target===sh) closeSheet(); });
    $("sheetX").addEventListener("click", closeSheet);
    viewChat($("sheetBody"));
    sh.querySelector(".sheetIn").animate([{transform:"translateY(100%)"},{transform:"translateY(-8px)",offset:.75},{transform:"translateY(0)"}],{duration:320,easing:"ease-out"});
    const f=$("fab"); if(f) f.classList.add("hidden");
  }
  function closeSheet(){
    if(!sheetOpen) return;
    sheetOpen = false; kb = null; document.body.classList.remove("kbd");
    const sh=$("sheet"); if(sh){ const a=sh.querySelector(".sheetIn").animate([{transform:"translateY(0)"},{transform:"translateY(100%)"}],{duration:200,easing:"ease-in"}); a.onfinish=()=>sh.remove(); }
    const f=$("fab"); if(f) f.classList.remove("hidden");
    renderBadge();
  }
  // ---- 聊天室表情回應（12/13，update_115）：每人每則一個，家人小窩合在一起顯示 ----
  const MRX = {};          // 訊息 id → { uid: 表情 }
  const mrxAsked = new Set();
  const MRX_KINDS = /^(text|sticker|image|voice|poke|letter)$/;
  function mRxHtml(m){
    const o = MRX[m.id]; if(!o) return ""; const cnt = {}, ord = [];
    for(const u in o){ const r = o[u]; if(!FB_RX.some(x => x[0] === r)) continue; if(!cnt[r]){ cnt[r] = 0; ord.push(r); } cnt[r]++; }
    if(!ord.length) return ""; const mineR = o[me.uid];
    return `<button class="mRx${mineR ? " mine" : ""}" data-rxw="${m.id}">${ord.map(r => `<span class="mRxI">${fbRxIc(r)}</span>`).join("")}${Object.keys(o).length > 1 ? `<b>${Object.keys(o).length}</b>` : ""}</button>`;
  }
  let mrxT = 0;
  function mRxLoad(){   // 畫面上的訊息還沒問過表情的，一批一起問
    clearTimeout(mrxT); mrxT = setTimeout(async () => {
      if(!B || !B.msgReacts) return;
      const ids = messages.filter(m => m.id > 0 && MRX_KINDS.test(m.kind) && m.sender && !mrxAsked.has(m.id)).map(m => m.id).slice(-300);
      if(!ids.length) return; ids.forEach(i => mrxAsked.add(i));
      try{ const list = await B.msgReacts(ids); let any = false;
        (list || []).forEach(x => { (MRX[x.m] = MRX[x.m] || {})[x.u] = x.r; any = true; });
        if(any && chatVisible()) drawList(false, true); }
      catch(e){ ids.forEach(i => mrxAsked.delete(i)); }
    }, 250);
  }
  async function mRxSet(id, r){
    const o = MRX[id] = MRX[id] || {}, was = o[me.uid] || "";
    if(r) o[me.uid] = r; else delete o[me.uid];
    if(chatVisible()) drawList(false, true); if(r){ SFX.select(); haptic(); }
    try{ const x = await B.msgReact(id, r || ""); if(x && x.error) throw new Error(x.error); }
    catch(e){ if(was) o[me.uid] = was; else delete o[me.uid]; if(chatVisible()) drawList(false, true);
      toast(/msg_react|function|not.allowed|404/i.test(String(e.message || e)) ? "表情回應還沒開放（要等後端更新）" : "沒有成功，再試一次"); }
  }
  function mRxWho(id){   // 點表情：看誰放了什麼（家人小窩很多人時看得到），自己的可以拿掉
    const o = MRX[id] || {}, rows = Object.entries(o).filter(([, r]) => FB_RX.some(x => x[0] === r));
    if(!rows.length) return; SFX.tap();
    rows.sort((a, b) => (a[0] === me.uid ? -1 : b[0] === me.uid ? 1 : 0));
    const md = modal(`<h3>表情回應</h3><div class="mRxList">${rows.map(([u, r]) => { const meR = u === me.uid;
      return `<div class="mRxRow"><span class="mRxAv">${sprite(catOf(u) || "white", "happy")}</span><b>${meR ? "你" : esc(nameOf(u) || "家人")}</b><span class="mRxBig">${fbRxIc(r)}</span>${meR ? `<button class="btn sub" data-rxrm>拿掉</button>` : ""}</div>`; }).join("")}</div>
      <button class="btn sub" data-x style="width:100%;margin-top:10px">關閉</button>`);
    md.querySelector("[data-x]").onclick = () => md.remove();
    const rm = md.querySelector("[data-rxrm]"); if(rm) rm.onclick = () => { md.remove(); mRxSet(id, ""); };
  }
  // 有代碼的系統訊息照看的人的語言顯示（中文模式就是 body）
  function mBody(m){ const r = window.I18N && I18N.msg(m, g => { const x = games.find(z => z.id === g); return x ? T(x.name) : g; }); return r == null ? String(m.body || "") : r; }
  function msgHtml(m){
    const mine = m.sender===me.uid;
    if(m.kind==="game") return `<div class="msg sys"><div class="bub">${/^[🏳🤝💗]/u.test(m.body)||m.body.includes("心情")?"":"🎮 "}${esc(mBody(m))}</div></div>`;
    if(m.kind==="ping") return "";
    if(m.kind==="poll") return pollMsgHtml(m);
    if(m.kind==="watch"){ let o = null; try{ o = JSON.parse(m.media || ""); }catch(e){}
      if(o && o.inv){ const x = FINV[o.inv], old = Date.now() - (+o.at || 0) > FINV_TTL, gm = games.find(z => z.id === o.g), b = x && x.b && members.find(z => z.user_id === x.b), mineInv = o.a === me.uid;
        let st;
        if(b) st = `<div class="fiSt">${sprite(catOf(o.a), "happy")}<i>VS</i>${sprite(b.cat || "white", "happy")}<span>${esc(b.user_id === me.uid ? "你" : b.name)} 加入了</span></div>${!mineInv && b.user_id !== me.uid && WATCHABLE.includes(o.g) && !old ? `<button class="btn sub" data-finv="${esc(m.media)}">去觀戰</button>` : ""}`;
        else if(old) st = `<div class="fiSt off">邀請過期了</div>`;
        else if(mineInv) st = `<div class="fiSt wait">等家人加入中…</div>`;
        else st = `<button class="btn" data-finv="${esc(m.media)}">一起玩${gm ? "「" + esc(gm.name) + "」" : ""}</button><small class="fiTip">第一個按的人一起玩${WATCHABLE.includes(o.g) ? "，晚到的可以觀戰" : ""}</small>`;
        return `<div class="msg sys watchMsg finvMsg"><div class="bub">${esc(mBody(m))}${st}</div></div>`; }
      const inIt = o && (o.a === me.uid || o.b === me.uid);
      return `<div class="msg sys watchMsg"><div class="bub">${esc(mBody(m))}${o && !inIt ? `<button class="btn" data-watch="${esc(m.media)}">去觀戰</button>` : ""}</div></div>`; }
    if(m.kind==="memo" && String(m.body||"").startsWith("📮") && m.sender===me.uid && partner()) return "";   // 這則是推播給另一個人的
    // 站長小窩有好幾個人時，伺服器會給每個人各存一則（為了每支手機都收到推播）：畫面上同一則只顯示一次
    if(m.kind==="memo" && String(m.body||"").startsWith("📮") && messages.some(x => x.kind==="memo" && x.id < m.id && x.sender !== me.uid && x.body===m.body && Math.abs(new Date(x.created_at) - new Date(m.created_at)) < 120000)) return "";
    if(m.kind==="memo" && isAdmin && String(m.body||"").startsWith("📮") && !String(m.body||"").startsWith("📮 站長回覆")) return `<div class="msg sys memoMsg"><button class="bub" data-goadm="1">${esc(mBody(m))}</button></div>`;
    if(m.kind==="memo") return String(m.body||"").startsWith("📮 站長回覆") ? `<div class="msg sys memoMsg"><button class="bub" data-gofb="1">${esc(mBody(m))}</button></div>` : `<div class="msg sys memoMsg"><button class="bub" data-gonotes="1">${esc(mBody(m))}</button></div>`;
    if(m.kind==="call" && /全家/.test(m.body||"")) return `<div class="msg sys callMsg"><span class="bub">${esc(mBody(m))}</span><button class="cbk" data-gcjoin="${m.body.includes("視訊")?1:0}">${/開了/.test(m.body) ? "加入" : "再開一通"}</button></div>`;
    if(m.kind==="call") return `<div class="msg sys callMsg"><span class="bub">${esc(mBody(m))}</span><button class="cbk" data-callback="${m.body.includes("視訊")?1:0}">${m.sender===me.uid ? "再打一次" : "回撥"}</button></div>`;
    if(m.kind==="album") return `<div class="msg sys albumMsg"><button class="bub" data-goalbum>${esc(mBody(m))}<br><small>點我去整理相簿 ▶</small></button></div>`;
    if(m.kind==="photo_gone") return `<div class="msg ${mine?"me":""}">${mine?"":`<span class="av">${sprite(msgCat(m),"normal")}</span>`}<div class="bub gone">📷 照片已刪除</div><span class="tm">${hhmm(m.created_at)}</span></div>`;
    if(m.kind==="pin") return `<div class="msg sys pinMsg"><div class="bub">${esc(mBody(m))}</div></div>`;
    if(m.kind==="greet") return `<div class="msg sys greet"><div class="bub">${esc(mBody(m))}</div></div>`;
    if(m.kind==="status") return `<div class="msg sys status"><div class="bub">${esc(mBody(m))}</div></div>`;
    if(m.kind==="truce") return `<div class="msg sys truce"><div class="bub">${esc(mBody(m))}</div></div>`;
    if(m.kind==="letter"){ const opened = mine || openedLetters.has(m.id);
      return `<div class="msg ${mine?"me":""}">${mine?"":`<span class="av">${sprite(msgCat(m),"normal")}</span>`}<button class="letterBub ${opened?"":"new"}" data-letter="${m.id}"><span class="lb1">💌</span><span><b>${mine?"你寫的信":"一封信"}</b><i>${opened?"點開再看一次":"點我拆信"}</i></span></button><span class="tm">${hhmm(m.created_at)}</span></div>`; }
    if(m.kind==="makeup"){ const mk = (moodSt&&moodSt.makeup)||{}; const pending = !mine && mk.req && mk.req[m.sender] && Date.now()-mk.req[m.sender] < 864e5;
      return `<div class="msg ${mine?"me":""}">${mine?"":`<span class="av">${sprite(msgCat(m),"cry")}</span>`}<div class="bub makeupBub">${mine?"你說：想跟 ta 和好 🤝":`${esc(m.name||"")} 想跟你和好 🥺`}${pending?`<button class="btn" data-makeup>🤝 好，我們和好</button>`:""}${!mk.req||!mk.req[m.sender]?`<i class="mkDone">${m.created_at && mk.last && mk.last.at > new Date(m.created_at).getTime() ? "已和好 💗" : "（已取消）"}</i>`:""}</div><span class="tm">${hhmm(m.created_at)}</span></div>`; }
    const av = `<span class="av">${sprite(msgCat(m), m.kind==="poke"?"wave":"normal")}</span>`;
    let bub;
    const rq = replyOf(m), quote = rq ? `<button class="rq" data-jump="${esc(String(rq.r))}"><b>${esc(rq.n||"")}</b><span>${esc(rq.t||"")}</span></button>` : "";
    if(m.kind==="sticker") bub = quote ? `<div class="bub rqBub">${quote}<span class="stk">${stickerHtml(m.body, msgCat(m))}</span></div>` : `<span class="stk">${stickerHtml(m.body, msgCat(m))}</span>`;
    else if(m.kind==="voice") bub = voiceHtml(m, mine);
    else if(m.kind==="image") bub = `<span class="pic"><img data-media="${esc(m.media||"")}" ${imgCache[m.media]?`src="${esc(imgCache[m.media])}"`:""} alt="照片"></span>`;
    else if(m.kind==="poke") bub = `<div class="bub">戳了${mine?"對方":"你"}一下 🐾</div>`;
    else if(fzOf(m)) bub = fzMsgHtml(m, fzOf(m), mine);
    else if(isSched(m)) bub = `<div class="bub schBub"><span class="schTag">${icon("hourglass")}定時訊息</span>${esc(m.body)}</div>`;
    else bub = `<div class="bub ${quote?"rqBub":""}">${quote}${esc(m.body)}</div>`;
    const p = partner(); let read = mine && p && (p.last_read||0) >= m.id;
    if(isFam() && mine){ const n = others().filter(x => (x.last_read||0) >= m.id).length; read = n ? (others().length > 1 ? `已讀 ${n}` : "已讀") : ""; } else if(read) read = "已讀";
    const who = isFam() && !mine && others().length > 1 ? `<span class="mWho">${esc(m.name || nameOf(m.sender))}</span>` : "";
    const rxh = mRxHtml(m);
    return `<div class="msg ${mine?"me":""} ${m.kind==="poke"?"poke":""} ${who?"named":""}${rxh ? " hasRx" : ""}">${mine?"":av}${who}<span class="bubW">${bub}${rxh}<button class="mMore" aria-label="訊息選項" title="訊息選項（也可以按右鍵）">⋯</button></span><span class="tm">${read?`<span class="rd">${read}</span>`:""}${hhmm(m.created_at)}</span></div>`;
  }
  let kb = null;

  // 12/25 RWD：遊戲裡的聊天圓鈕可以拖到不擋東西的地方（記在這支手機）
  function fabDrag(fab){
    const K = "mw_fabPos";
    const put = (x, y) => { const w = innerWidth, h = innerHeight, r = fab.getBoundingClientRect(), s = r.width || 48;
      x = Math.max(4, Math.min(w - s - 4, x)); y = Math.max(60, Math.min(h - s - 8, y));
      fab.style.left = x + "px"; fab.style.top = y + "px"; fab.style.right = "auto"; fab.style.bottom = "auto"; };
    try{ const p = JSON.parse(localStorage.getItem(K) || "null"); if(p && isFinite(p.x) && isFinite(p.y)) requestAnimationFrame(() => put(p.x * innerWidth, p.y * innerHeight)); }catch(e){}
    let st = null;
    fab.addEventListener("pointerdown", e => { const r = fab.getBoundingClientRect(); st = { x: e.clientX, y: e.clientY, ox: r.left, oy: r.top, moved: false }; fab._drag = false; try{ fab.setPointerCapture(e.pointerId); }catch(_){} });
    fab.addEventListener("pointermove", e => { if(!st) return; const dx = e.clientX - st.x, dy = e.clientY - st.y;
      if(!st.moved && Math.hypot(dx, dy) < 8) return; st.moved = true; fab.classList.add("dragging"); put(st.ox + dx, st.oy + dy); });
    const end = () => { if(!st) return; if(st.moved){ fab._drag = true; setTimeout(() => { fab._drag = false; }, 60);
        const r = fab.getBoundingClientRect(), x = r.left + r.width / 2 < innerWidth / 2 ? 8 : innerWidth - r.width - 8; put(x, r.top);
        try{ localStorage.setItem(K, JSON.stringify({ x: x / innerWidth, y: r.top / innerHeight })); }catch(_){} }
      fab.classList.remove("dragging"); st = null; };
    fab.addEventListener("pointerup", end); fab.addEventListener("pointercancel", end);
  }
  // 12/25 RWD：聊天框高度照畫面算，輸入框不會被下面的選單、積雪、寵物機的蛋蓋住
  function chatFit(){
    const c = document.querySelector("#view > .chat"); if(!c || route !== "chat" || document.body.classList.contains("kbd") || document.body.classList.contains("dockKb")) { if(c) { c.classList.remove("fitH"); c.style.height = ""; } return; }
    const nav = $("nav"); let bottom = innerHeight;
    if(nav && !nav.classList.contains("hidden") && getComputedStyle(nav).display !== "none"){
      bottom = nav.getBoundingClientRect().top;
      const egg = nav.querySelector(".navEgg"); if(egg && egg.offsetParent){ const er = egg.getBoundingClientRect(); bottom = Math.min(bottom - (document.body.classList.contains("xmas") ? 14 : 0), er.top + er.height * .35); }
      else if(document.body.classList.contains("xmas")) bottom -= 14;
    }
    const top = c.getBoundingClientRect().top + (scrollY || 0) - (scrollY || 0), h = Math.floor(bottom - c.getBoundingClientRect().top - 8);
    if(h > 120){ c.classList.add("fitH"); c.style.height = h + "px"; }
  }
  addEventListener("resize", () => setTimeout(chatFit, 60));
  { let kbWas = null; new MutationObserver(() => { const k = document.body.classList.contains("kbd") || document.body.classList.contains("dockKb"); if(k !== kbWas){ kbWas = k; setTimeout(chatFit, 30); } }).observe(document.body, { attributes: true, attributeFilter: ["class"] }); }
  function viewChat(v){
    { let tt = $("topTools"); if(!tt){ tt = document.createElement("div"); tt.id = "topTools"; $("top").appendChild(tt); }
      tt.innerHTML = v.id==="view" ? `<div class="tl"><button class="ctB find" id="bSearch" title="搜尋訊息">${icon("search")}<span>搜尋</span></button>${others().length ? `<button class="ctB sched" id="bSched" title="定時訊息">${icon("hourglass")}<span>定時</span></button>` : ""}</div><div class="tr"><button class="ctB voice" id="bCallA" title="語音通話">${icon("phone")}<span>語音</span></button><button class="ctB video" id="bCallV" title="視訊通話">${icon("vcam")}<span>視訊</span></button></div>` : ""; }
    v.innerHTML = `<div class="box chat"><div class="chatTruce">${truceBar()}${busyBar()}</div><div class="pinBar hidden"></div><div class="lw"><div class="list" id="list"></div></div>
      <div class="stickers hidden" id="stk"><button data-s="poke" class="pokeBtn" title="戳一下">${icon("paw")}<b>戳一下</b></button>${isFam() && others().length >= 2 ? `<button data-newpoll class="pokeBtn pollBtn" title="發起投票">${icon("board")}<b>投票</b></button>` : ""}${myStk().map(x=>`<button data-s="${x[0]}" class="${x[2]?"bdS":""}">${stickerHtml(x[0], me.cat||"orange")}</button>`).join("")}</div>
      <div class="combo hidden" id="combo"></div>
      <div class="replyBar hidden" id="replyBar"></div>
      <div class="bar"><button id="bStk" title="貼圖">${sprite(me.cat||"orange","happy")}</button><button id="bPic" class="${cfOn() ? "" : "hidden"}" title="傳照片">${icon("camera")}</button>
      <textarea id="txt" placeholder="點這裡打字…" maxlength="1000" inputmode="none" autocomplete="off" autocorrect="off" spellcheck="false"></textarea><button class="send" id="bSend">傳送</button></div>
      <div id="kbd" class="hidden"></div>
      </div>`;
    drawList(true);
    const txt=$("txt"); let sysKb = false;
    const autoSize = () => { txt.style.height="44px"; txt.style.height=Math.max(44, Math.min(110,txt.scrollHeight))+"px";   /* 不要比空的時候矮（以前打第一個字框框會縮 6px，畫面跳一下） */ if(chatUpdSend) chatUpdSend(); };
    const showKb = (on) => {
      $("kbd").classList.toggle("hidden", !on); document.body.classList.toggle("kbd", on);
      if(on){ $("stk").classList.add("hidden"); if(!kb) kb = IME.mount($("kbd"), { dictUrl:"zhuyin.txt", prefs: kbPrefs, settings: kbQuickSettings, haptic: ()=>{ if(kbVib()) haptic(); }, field: ()=>$("txt"), textBefore: ()=>txt.value.slice(0, txt.selectionStart==null ? txt.value.length : txt.selectionStart), mascot: sprite(me.cat||"orange","loaf"), anim: ()=>store.get("mw_anim")||"jelly", art: kbArt(), phrases: QK[MI().qk], kaomoji: window.KAOMOJI,
        commit: t => { insertAt(t); autoSize(); },
        backspace: () => { delBefore(); autoSize(); },
        send: () => sendText(), toSys: () => toSys(), hide: () => showKb(false),
        fx: (k,n) => { typeFx(k, n||1); setTimeout(()=>chatUpdSend && chatUpdSend(), 0); } });
        const L=$("list"); setTimeout(()=>{ L.scrollTop=L.scrollHeight; }, 50); }
    };
    function toSys(){ return toSys_(); }
    // the meow keyboard types at the caret, so you can drag the cursor (or select text) and edit in the middle
    const caret = () => { const n = txt.value.length; let a = txt.selectionStart, b = txt.selectionEnd; if(a==null || (document.activeElement!==txt && !txt._touched)) a = b = n; return [Math.min(a,n), Math.min(b,n)]; };
    function insertAt(t){ const [a,b] = caret(); const room = 1000 - (txt.value.length - (b-a)); if(room<=0) return; t = [...t].slice(0, room).join(""); txt.setRangeText(t, a, b, "end"); keepCaret();
      if(t.length > 1) requestAnimationFrame(() => { autoSize(); if(txt.selectionEnd >= txt.value.length) txt.scrollTop = txt.scrollHeight; if(txt._caretUpdate) txt._caretUpdate(); }); }   // 12/23 一次貼很多字時捲到最後，看得到剛貼的字
    txt.addEventListener("paste", () => setTimeout(() => { autoSize(); if(txt.selectionEnd >= txt.value.length) txt.scrollTop = txt.scrollHeight; if(txt._caretUpdate) txt._caretUpdate(); }, 30));   // 長按輸入框貼上也一樣
    function delBefore(){ const [a,b] = caret(); if(a!==b){ txt.setRangeText("", a, b, "end"); keepCaret(); return; } if(a===0) return;
      const before = txt.value.slice(0, a), last = [...before].pop() || ""; txt.setRangeText("", a - last.length, a, "end"); keepCaret(); }
    function keepCaret(){ if(document.activeElement!==txt){ try{ txt.focus({ preventScroll:true }); }catch(e){} } if(txt._caretUpdate) txt._caretUpdate(); }
    txt.addEventListener("pointerdown", ()=>{ txt._touched = true; });
    setupCaret(txt);
    const toSys_ = () => { sysKb=true; sysKbSet(true); showKb(false); txt.placeholder=onPC() ? "點這裡打字…" : "手機鍵盤模式"; sysFocus(txt); $("bKb").classList.remove("hidden"); toast(onPC() ? "改用電腦鍵盤打字了" : "換成手機鍵盤了，鍵盤沒跳出來就點一下輸入框"); };
    const toMeow = () => { sysKb=false; sysKbSet(false); txt.setAttribute("inputmode","none"); txt.placeholder="點這裡打字…"; txt.blur(); $("bKb").classList.add("hidden"); showKb(true); };
    txt.insertAdjacentHTML("beforebegin", `<button id="bKb" class="hidden" title="喵喵鍵盤">${icon("keys")}</button>`);
    $("bKb").addEventListener("click", toMeow);
    if(sysKbOn()){ sysKb = true; txt.removeAttribute("inputmode"); txt.placeholder = onPC() ? "點這裡打字…" : "手機鍵盤模式"; $("bKb").classList.remove("hidden"); }
    txt.addEventListener("click", ()=>{ if(!sysKb){ showKb(true); keepCaret(); } });
    txt.addEventListener("input", ()=>{ if(!sysKb){ autoSize(); if(chatUpdSend) chatUpdSend(); } });
    $("bSend").addEventListener("click", ()=>{ if(!txt.value.trim() && !(kb && kb.composing())){ if(cfOn()) startVoice(); return; } if(kb && kb.composing()) kb.flush(); sendText(); });
    const updSend = () => { const b=$("bSend"); if(!b) return; const voice = cfOn() && !txt.value.trim() && !(kb && kb.composing()); b.classList.toggle("mic", voice); b.innerHTML = voice ? icon("mic",{K:"#ffffff",W:"#ffd1dc"}) : "傳送"; };
    chatUpdSend = updSend; updSend();
    txt.addEventListener("input", e=>{ if(!sysKb) return; autoSize(); if(e.inputType && e.inputType.startsWith("delete")) typeFx("del"); else typeFx("key"); });
    // 12/12：電腦用實體鍵盤按 Enter 也要能送出（以前只有手機鍵盤模式才送，電腦按 Enter 只會換行 → 以為傳不出去）；Shift＋Enter 換行
    txt.addEventListener("keydown", e=>{ if(e.key==="Enter" && !e.shiftKey && !e.isComposing && e.keyCode!==229 && (sysKb || e.isTrusted)){ e.preventDefault(); if(kb && kb.composing && kb.composing()){ try{ kb.flush(); }catch(_){} } sendText(); } });
    $("bStk").addEventListener("click", ()=>{ showKb(false); $("stk").classList.toggle("hidden"); });
    $("bPic").addEventListener("click", async ()=>{ SFX.tap(); showKb(false); if(!cfOn()) return; if(!(await cfRules())) return;
      const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*"; inp.multiple = true; inp.setAttribute("data-nokb", ""); inp.style.display = "none"; document.body.appendChild(inp);
      inp.onchange = () => { const fs = [...(inp.files || [])]; inp.remove(); if(fs.length) sendPhotos(fs); }; inp.click(); });
    cfLoad().then(() => { const b = $("bPic"); if(b) b.classList.toggle("hidden", !cfOn()); if(chatUpdSend) chatUpdSend(); });
    if($("bSched")) $("bSched").addEventListener("click", ()=>{ SFX.tap(); showKb(false); schedWriter(); });
    if($("bSearch")){ $("bSearch").addEventListener("click", ()=>{ SFX.tap(); showKb(false); openSearch(); });
      $("bCallA").addEventListener("click", ()=>{ showKb(false); gcCan() ? gcChooser(false) : startCall(false); });
      $("bCallV").addEventListener("click", ()=>{ showKb(false); gcCan() ? gcChooser(true) : startCall(true); }); }

    $("stk").querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{ if(b.hasAttribute("data-newpoll")){ $("stk").classList.add("hidden"); showKb(false); pollNew(); return; } if(b.dataset.s==="poke"){ sendMsg("poke","poke"); SFX.meow(); } else sendMsg(b.dataset.s,"sticker"); $("stk").classList.add("hidden"); }));
    bindVoiceLongPress($("list")); bindSwipeReply($("list")); drawPinBar(); drawReplyBar(); $("list").addEventListener("click", e=>{ const im=e.target.closest(".pic img"); if(im && im.src){ viewPhoto(im.src); return; }
      if(e.target.closest("[data-goalbum]")){ go("album"); return; }
      { const w = e.target.closest("[data-watch]"); if(w){ famWatchOpen(w.dataset.watch); return; } }
      { const w = e.target.closest("[data-finv]"); if(w){ let o = null; try{ o = JSON.parse(w.dataset.finv); }catch(e){} if(o) finvJoin(o); return; } }
      const cb = e.target.closest("[data-callback]"); if(cb){ startCall(cb.dataset.callback==="1"); return; }
      { const gj = e.target.closest("[data-gcjoin]"); if(gj){ const v = gj.dataset.gcjoin === "1";
        if(GCLIVE && Date.now() - GCLIVE.at < 12000) gcJoin(GCLIVE.id, v); else if(gcCan()) gcStart(v); else toast("通話已經結束了"); return; } }
      if(e.target.closest("[data-gonotes]")){ SFX.tap(); go("game-notes"); return; }
      if(e.target.closest("[data-gofb]")){ askFeedback(); return; }
      if(e.target.closest("[data-goadm]")){ SFX.tap(); go("home"); return; }
      const jq=e.target.closest("[data-jump]"); if(jq){ jumpTo(+jq.dataset.jump); return; }
      const vb=e.target.closest("[data-voice]"); if(vb){ if(vb._lp){ vb._lp=false; return; } playVoice(+vb.dataset.voice); return; }
      const lt=e.target.closest("[data-letter]"); if(lt){ const m=messages.find(x=>x.id===+lt.dataset.letter); if(m) openLetter(m); return; }
      if(e.target.closest("[data-makeup]")){ askMakeup(); return; }
      showKb(false); });
    ctx._toSys = toSys;
    const unreadLove = messages.filter(m=>m.id>lastSeen && m.sender!==me.uid && isLove(m));
    if(unreadLove.length) setTimeout(()=>playLove(unreadLove.length, unreadLove[0].sender), 350);
    markSeen();
  }
  function insertText(t){ const x=$("txt"); x.value = (x.value + t).slice(0,1000); typeFx("key", [...t].length); }
  function keyPop(btn){ btn.animate([{transform:"translate(2px,2px) scale(.92)"},{transform:"translate(0,0) scale(1.06)"},{transform:"none"}],{duration:180,easing:"steps(3,end)"}); }
  // typing sound + effects
  let combo = 0, comboT = null;
  const TYPE_ICONS = ["heart","star","spark","paw","fish","sq"];
  // 打字的小特效：聲音馬上播，飄出來的小圖示等下一格畫面再畫（不要卡住打字）
  const typeIco = {}; const tIcon = (k, c) => typeIco[k + (c||"")] || (typeIco[k + (c||"")] = c ? icon(k, {O:c}) : icon(k));
  let typeQ = 0, typeRaf = 0, typeRect = null, typeRectAt = 0;
  function typeFx(kind, n=1){
    SFX.kb(kind);
    if(kind==="del"){ combo=Math.max(0,combo-1); showCombo(); return; }
    if(kind==="space") n = 0;
    typeQ = Math.min(4, typeQ + n);
    if(!typeRaf) typeRaf = requestAnimationFrame(typeDraw);
    combo += n; showCombo();
    if(n && combo>0 && combo%10 < n){ requestAnimationFrame(()=>{ const T = typeRect; if(!T) return; SFX.combo(); const c=document.createElement("div"); c.className="float"; c.style.cssText+=`;left:${T.l+T.w/2-22}px;top:${T.top-50}px`; c.innerHTML=sprite(me.cat||"orange", combo%20<n?"love":"happy"); document.body.appendChild(c); setTimeout(()=>c.remove(),2300); }); }
  }
  function typeDraw(){
    typeRaf = 0; const n = typeQ; typeQ = 0;
    const bar = document.querySelector(".chat .bar"), tx = $("txt"); if(!bar || !tx){ typeRect = null; return; }
    const now = performance.now(); if(!typeRect || now - typeRectAt > 400){ const r = bar.getBoundingClientRect(), t = tx.getBoundingClientRect(); typeRect = { top: r.top, l: t.left, w: t.width }; typeRectAt = now; }
    const T = typeRect;
    for(let i=0;i<n;i++){
      if(typeLive >= 10) break;   /* 打很快時畫面上最多 10 個小特效，不然手機會卡 */
      typeLive++;
      const d=document.createElement("div"); const k=TYPE_ICONS[(Math.random()*TYPE_ICONS.length)|0];
      const sz = k==="spark"||k==="sq" ? 10 : 18;
      d.style.cssText=`position:fixed;left:${T.l+20+Math.random()*(T.w-40)}px;top:${T.top-4}px;width:${sz}px;height:${sz}px;pointer-events:none;z-index:45`;
      d.innerHTML = (k==="spark"||k==="sq") ? tIcon(k, SPARK_COLS[(Math.random()*6)|0]) : tIcon(k);
      document.body.appendChild(d);
      const dx=(Math.random()-.5)*60, dy=-50-Math.random()*60;
      d.animate([{transform:"translate(0,0) scale(.3)",opacity:0},{transform:`translate(${dx*.5}px,${dy*.6}px) scale(1.15)`,opacity:1,offset:.35},{transform:`translate(${dx}px,${dy}px) scale(.7)`,opacity:0}],{duration:700,easing:"steps(8,end)",fill:"forwards"});
      setTimeout(()=>{ d.remove(); typeLive--; },750);
    }
  }
  let typeLive = 0;
  function showCombo(){
    const c=$("combo"); if(!c) return;
    clearTimeout(comboT);
    if(combo<3){ c.classList.add("hidden"); }
    else { c.classList.remove("hidden"); c.innerHTML=`${tIcon("star")}<b>${combo}</b> 連擊！`; c.animate([{transform:"scale(1.3)"},{transform:"scale(1)"}],{duration:160,easing:"steps(2,end)"}); }
    comboT=setTimeout(()=>{ combo=0; c.classList.add("hidden"); },1600);
  }
  async function sendText(){
    const txt=$("txt"); const t=txt.value.trim(); if(!t) return;
    txt.value=""; txt.style.height="44px"; combo=0; showCombo(); if(chatUpdSend) chatUpdSend();
    SFX.send(); sendFx();
    if(!(await sendMsg(t,"text"))){
      // 傳不出去：把字放回輸入框，不用重打（框裡已經又打了新的字就接在前面）
      const cur = txt.value; txt.value = cur.trim() ? t + "\n" + cur : t;
      try{ txt.dispatchEvent(new Event("input", { bubbles:true })); }catch(e){}
    }
  }
  function sendFx(){
    const b=$("bSend").getBoundingClientRect();
    for(let i=0;i<6;i++){ const d=document.createElement("div"); d.style.cssText=`position:fixed;left:${b.left+b.width/2-9}px;top:${b.top}px;width:18px;height:18px;pointer-events:none;z-index:45`; d.innerHTML=icon(i%2?"heart":"star"); document.body.appendChild(d);
      const dx=-30-Math.random()*120, dy=-80-Math.random()*120;
      d.animate([{transform:"translate(0,0) scale(.5)"},{transform:`translate(${dx}px,${dy}px) scale(1.2)`,opacity:1,offset:.6},{transform:`translate(${dx*1.2}px,${dy*1.3}px) scale(.5)`,opacity:0}],{duration:650,easing:"steps(8,end)",fill:"forwards"}); setTimeout(()=>d.remove(),700); }
  }
  // ---------- "我愛你" kiss animation ----------
  const LOVE_RE = /我愛你|我愛妳|愛你|愛妳|love\s*you|ily/i;
  const isLove = m => m && (m.kind==="text" ? LOVE_RE.test(m.body) : (m.kind==="sticker" && (m.body==="loveyou"||m.body==="kiss")));
  let loveBusy = false, loveQueue = 0, loveFrom = null, loveT = null;
  function queueLove(fromUid){ loveQueue++; loveFrom = fromUid; clearTimeout(loveT); loveT = setTimeout(()=>{ const n=loveQueue; loveQueue=0; playLove(n, loveFrom); }, 500); }
  function playLove(n, fromUid){
    if(loveBusy || !n) return; loveBusy = true;
    const p = partner(); if(!p){ loveBusy=false; return; }
    const fromCat = catOf(fromUid), toUid = fromUid===me.uid ? p.user_id : me.uid, toCat = catOf(toUid);
    const o = document.createElement("div"); o.className = "loveFx";
    o.innerHTML = `<div class="lfBg"></div><div class="lfStage"><div class="lfCat l" id="lfL">${sprite(fromCat,"happy")}</div><div class="lfCat r" id="lfR">${sprite(toCat,"happy")}</div>
      <div class="lfKiss hidden" id="lfKiss">${MI().love}</div><div class="lfBig hidden" id="lfBig">${icon("heart")}${n>1?`<b>×${n}</b>`:""}</div></div>
      <div class="lfTxt">${esc(nameOf(fromUid))} 說：我愛你${n>1?` ×${n}`:""} 💗</div>`;
    document.body.appendChild(o);
    const L = o.querySelector("#lfL"), R = o.querySelector("#lfR");
    const walk = [{transform:"translateX(0) translateY(0)"},{transform:"translateX(25%) translateY(-6px)"},{transform:"translateX(50%) translateY(0)"},{transform:"translateX(75%) translateY(-6px)"},{transform:"translateX(100%) translateY(0)"}];
    L.animate(walk,{duration:1300,easing:"steps(8,end)",fill:"forwards"});
    R.animate(walk.map(k=>({transform:k.transform.replace("translateX(","translateX(-")})),{duration:1300,easing:"steps(8,end)",fill:"forwards"});
    SFX.meow(1); setTimeout(()=>SFX.meow(1.15), 350);
    const done = () => { o.animate([{opacity:1},{opacity:0}],{duration:350,fill:"forwards"}).onfinish=()=>{ o.remove(); loveBusy=false; }; };
    let finished = false; const finish = ()=>{ if(finished) return; finished=true; done(); };
    o.addEventListener("click", finish);
    setTimeout(()=>{
      L.innerHTML = sprite(fromCat,"love"); R.innerHTML = sprite(toCat,"love");
      L.animate([{transform:"translateX(100%) rotate(0)"},{transform:"translateX(108%) rotate(10deg)"},{transform:"translateX(100%) rotate(0)"}],{duration:600,fill:"forwards"});
      R.animate([{transform:"translateX(-100%) rotate(0)"},{transform:"translateX(-108%) rotate(-10deg)"},{transform:"translateX(-100%) rotate(0)"}],{duration:600,fill:"forwards"});
      const k = o.querySelector("#lfKiss"); k.classList.remove("hidden"); k.animate([{transform:"translate(-50%,0) scale(.3)",opacity:0},{transform:"translate(-50%,-20px) scale(1.2)",opacity:1,offset:.5},{transform:"translate(-50%,-30px) scale(1)",opacity:1}],{duration:500,fill:"forwards"});
      SFX.heart(); haptic();
      for(let i=0;i<14;i++) setTimeout(()=>{ const h=document.createElement("div"); h.className="float"; h.innerHTML=icon(i%3?"heart":"star"); h.style.left=(35+Math.random()*30)+"vw"; h.style.top=(45+Math.random()*10)+"vh"; document.body.appendChild(h); setTimeout(()=>h.remove(),2300); }, i*70);
    }, 1350);
    setTimeout(()=>{ const b = o.querySelector("#lfBig"); b.classList.remove("hidden"); b.animate([{transform:"translate(-50%,-50%) scale(0)"},{transform:"translate(-50%,-50%) scale(1.3)",offset:.6},{transform:"translate(-50%,-50%) scale(1)"}],{duration:500,easing:"ease-out",fill:"forwards"}); if(n>1) SFX.combo(); }, 1900);
    setTimeout(finish, 3600);
  }
  // 一次把畫面上的照片網址要齊；沒回＝過期／被檢舉，顯示「照片已過期」；載入失敗重要一次網址
  async function fillImages(){
    const ims = [...document.querySelectorAll(".pic img[data-media]")].filter(im => im.dataset.media && !im.getAttribute("src") && !im.dataset.ld);
    if(!ims.length) return; ims.forEach(im => im.dataset.ld = "1");
    const gone = im => { const p = im.closest(".pic"); if(p){ p.classList.add("gone"); p.innerHTML = `<span class="picGone">${icon("camera")}照片已過期</span>`; } };
    const ids = ims.map(im => im.dataset.media).filter(id => !imgCache[id]);
    const got = ids.length && B.chatFileUrls ? await cfUrls(ids) : {};
    ims.forEach(im => { const id = im.dataset.media, u = imgCache[id] || got[id];
      if(u === "") return gone(im); if(!u){ im.alt = "照片載入失敗"; im.dataset.ld = ""; return; }
      im.onerror = async () => { im.onerror = null; if(imgCache[id]) return; const r = await cfUrls([id], true); if(r[id]) im.src = r[id]; else gone(im); };
      im.src = u; });
  }
  // ---- older history: the chat first loads the latest 80, more are fetched when you scroll to the top ----
  let olderDone = false, olderLoading = false, olderLoaded = false;
  async function loadOlder(){
    if(olderDone || olderLoading || !messages.length || !B.messagesBefore) return false;
    olderLoading = true; const L = $("list"), btn = $("bOlder"); if(btn) btn.textContent = "載入中…";
    try{
      const first = messages.reduce((a,m)=>Math.min(a,m.id), Infinity);
      const more = await B.messagesBefore(first, 80);
      if(!more.length){ olderDone = true; }
      else { olderLoaded = true; const have = new Set(messages.map(m=>m.id)); messages = more.filter(m=>!have.has(m.id)).concat(messages); if(more.length < 80) olderDone = true; }
      if(L){ const prevH = L.scrollHeight, prevTop = L.scrollTop; drawList(false, true); L.scrollTop = L.scrollHeight - prevH + prevTop; }
      return more.length > 0;
    }catch(e){ toast("載入失敗，等一下再試試"); return false; }
    finally{ olderLoading = false; }
  }
  function drawList(force, keep){
    const L=$("list"); if(!L) return; finvWatch(); pollWatch();
    const atBottom = force || (L.scrollHeight - L.scrollTop - L.clientHeight < 80);
    let html="", lastDay="";
    if(!messages.length) html = `<div class="day">還沒有訊息，先打個招呼吧 🐾</div>`;
    else if(!olderDone) html = `<button class="older" id="bOlder">↑ 載入更早的訊息</button>`;
    else html = `<div class="day older-end">— 這是你們最早的訊息 —</div>`;
    messages.forEach(m=>{ const d=dayStr(m.created_at); if(d!==lastDay){ html+=`<div class="day">${d}</div>`; lastDay=d; } html+=msgHtml(m).replace(/^<div class="msg/, `<div data-mid="${m.id}" class="msg`); });
    L.innerHTML=html;
    const ob = $("bOlder"); if(ob) ob.addEventListener("click", loadOlder);
    if(!L._olderBound){ L._olderBound = true; L.addEventListener("scroll", ()=>{ if(L.scrollTop < 40) loadOlder(); }, { passive:true }); }
    L.querySelectorAll(".pic img").forEach(im=>im.addEventListener("load",()=>{ if(atBottom && !keep) L.scrollTop=L.scrollHeight; }));
    fillImages();
    if(!L._rxBound){ L._rxBound = true; let lt = 0, lid = 0;   // 點兩下文字泡泡＝愛心（再點兩下拿掉）
      L.addEventListener("click", e => { const b = e.target.closest(".bub,.stk,.fzMsg"); const w = b && b.closest("[data-mid]");
        if(!w || w.classList.contains("sys") || !B.msgReact || e.target.closest("button,a,[data-voice],img")) return;
        const id = +w.dataset.mid, m = messages.find(x => x.id === id); if(!m || !m.sender || !MRX_KINDS.test(m.kind)) return;
        const now = Date.now(); if(id === lid && now - lt < 320){ lt = 0; mRxSet(id, (MRX[id] || {})[me.uid] === "heart" ? "" : "heart"); } else { lt = now; lid = id; } }); }
    L.querySelectorAll("[data-rxw]").forEach(b => b.addEventListener("click", e => { e.stopPropagation(); mRxWho(+b.dataset.rxw); }));
    mRxLoad();
    if(atBottom && !keep) L.scrollTop=L.scrollHeight;
  }
  async function shrink(file){
    if(file.type==="image/gif" && file.size<6e6) return file;
    const url=URL.createObjectURL(file);
    try{
      const img=await new Promise((res,rej)=>{ const i=new Image(); i.onload=()=>res(i); i.onerror=rej; i.src=url; });
      const max=1440, sc=Math.min(1, max/Math.max(img.naturalWidth,img.naturalHeight));
      const c=document.createElement("canvas"); c.width=Math.round(img.naturalWidth*sc); c.height=Math.round(img.naturalHeight*sc);
      c.getContext("2d").drawImage(img,0,0,c.width,c.height);
      return await new Promise(r=>c.toBlob(r,"image/jpeg",.82));
    } finally { URL.revokeObjectURL(url); }
  }
  function albumFull(){
    const st = stateCache.album && stateCache.album.state; if(!st || (st.bytes||0) < albumLimit) return false;
    const o = modal(`<h3>🚨 相簿滿了</h3><p>你們的相簿已經用了 ${fmtMB(st.bytes)} / ${limitTxt()}，<br>先刪一些照片才能再傳喔 🥺</p><button class="btn" id="afGo" style="width:100%">去相簿整理</button>`);
    o.querySelector("#afGo").addEventListener("click", ()=>{ o.remove(); go("album"); });
    return true;
  }
  // 一次最多 9 張，一張一張傳、各送一則（後端：一則訊息一個檔案）
  async function sendPhotos(files){
    files = files.filter(f => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name)); if(!files.length){ toast("只能傳圖片喔"); return; }
    if(files.length > 9){ toast("一次最多 9 張，先傳前 9 張"); files = files.slice(0, 9); }
    let ok = 0;
    for(let i = 0; i < files.length; i++){
      toast(`${sprite(me.cat||"orange","happy")} 照片傳送中${files.length > 1 ? ` ${i + 1}/${files.length}` : ""}…`, 20000);
      let blob = null; try{ blob = await shrink(files[i]); }catch(e){}
      if(!blob){ toast("這張照片打不開（可能是 HEIC 格式），截圖後再傳看看", 4500); continue; }
      if(CF && CF.image_bytes && blob.size > CF.image_bytes){ toast("這張照片太大了"); continue; }
      const r = await B.chatFileUpload(blob, "image");
      if(!r || r.error || !r.id){ toast(CF_ERR[r && r.error] || CF_ERR.busy, 4500); if(r && (r.error === "off" || r.error === "ban")){ CF = null; cfLoad(true).then(() => { const b = $("bPic"); if(b) b.classList.toggle("hidden", !cfOn()); if(chatUpdSend) chatUpdSend(); }); } break; }
      imgCache[r.id] = URL.createObjectURL(blob);
      let row = null; for(let t = 0; t < 2 && !row; t++){ try{ row = await B.send("傳了一張照片 📷","image",me.name,me.cat,r.id); }catch(e){ if(cfErrTxt(e && e.message) === CF_ERR.bad_file){ break; } await new Promise(z => setTimeout(z, 1200)); } }
      if(!row){ toast("照片傳送失敗，請再試一次", 4500); break; }
      addMessage(row); ok++; if(CF && CF.left != null) CF.left = Math.max(0, CF.left - 1);
    }
    if(ok){ SFX.send(); toast(`${sprite(me.cat||"orange","wave")} 照片傳出去了！`); }
  }
  async function makeThumb(blob){
    const url = URL.createObjectURL(blob);
    try{
      const img = await new Promise((res,rej)=>{ const i=new Image(); i.onload=()=>res(i); i.onerror=rej; i.src=url; });
      const sc = Math.min(1, 360/Math.min(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas"); c.width = Math.round(img.naturalWidth*sc); c.height = Math.round(img.naturalHeight*sc);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      return await new Promise(r=>c.toBlob(r, "image/jpeg", .72));
    } finally { URL.revokeObjectURL(url); }
  }
  function viewPhoto(src){
    const o=document.createElement("div"); o.className="viewer"; o.innerHTML=`<img src="${esc(src)}" alt="照片"><div class="vx">點一下關閉</div>`;
    o.addEventListener("click",()=>o.remove()); document.body.appendChild(o);
  }
  // replies are stored in the (otherwise unused) media column of text/sticker messages: {"r":id,"n":name,"t":preview}
  let replyTo = null;
  // 占卜結果卡片（12/25）：kind text，media＝{"fz":1,g:遊戲,c:[±(牌序號+1)],h:大字}；內文照舊是整段文字（舊版、推播、搜尋看這個），這裡把牌面畫出來。別人也能寫，先檢查
  const FZ_NAME = { fdaily:"每日運勢", ftarot:"貓咪塔羅牌", fask:"問一個問題", fduo:"默契占卜" };
  function fzOf(m){ if(!m || m.kind !== "text" || typeof m.media !== "string" || !m.media.startsWith('{"fz":1')) return null;
    let o; try{ o = JSON.parse(m.media); }catch(e){ return null; } if(!o || !Object.prototype.hasOwnProperty.call(FZ_NAME, o.g)) return null;
    return { g:o.g, c:(Array.isArray(o.c) ? o.c : []).filter(n => Number.isInteger(n) && n !== 0 && Math.abs(n) <= 78).slice(0, 5), h:typeof o.h === "string" ? o.h.slice(0, 24) : "" }; }
  function fzMsgHtml(m, o, mine){
    const F = window.FORTUNE || {}, av = "?v=" + (F.AV || 1), T = F.tarot || [], L = String(m.body || "").split("\n").map(x => x.trim()), ask = o.g === "fask", q = ask ? L[0].replace(/^🔮 我問水晶球：/, "") : "", rest = L.slice(ask ? 2 : 1).filter(Boolean), one = o.c.length === 1;
    const pic = o.c.length ? `<span class="fmC n${o.c.length}">${o.c.map(n => `<i><img src="fortune/c${Math.abs(n) - 1}.webp${av}" class="${n < 0 ? "rev" : ""}" alt="" loading="lazy"><small>${esc((T[Math.abs(n) - 1] || {}).n || "")}${n < 0 ? "<b>逆位</b>" : ""}</small></i>`).join("")}</span>` : `<span class="fmO"><img src="fortune/n_${o.g}.jpg?v=1" alt="" loading="lazy"></span>`;
    const line = x => { const t = /^(宜|忌)：(.*)$/.exec(x); return t ? `<p class="tg"><b class="${t[1] === "忌" ? "no" : ""}">${t[1]}</b>${esc(t[2])}</p>` : `<p>${esc(x)}</p>`; };
    return `<div class="fzMsg"><span class="fmH">${FZ_NAME[o.g]}</span><div class="${one ? "fmR" : ""}" data-noi18n>${pic}<div class="fmT">${q ? `<p class="q">${esc(q)}</p>` : ""}${o.h ? `<em>${o.h.split("・").map(x => `<span>${esc(x)}</span>`).join(one ? " " : "・")}</em>` : ""}${one ? line(rest[0] || "") : ""}</div></div>${(one ? rest.slice(1) : rest).length ? `<div class="fmB" data-noi18n>${(one ? rest.slice(1) : rest).map(line).join("")}</div>` : ""}${mine ? "" : `<button class="fmGo" data-fzgo="${o.g}">我也來占卜</button>`}</div>`; }
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-fzgo]"); if(!b || !FZ_NAME[b.dataset.fzgo]) return; e.stopPropagation(); SFX.tap(); go("game-" + b.dataset.fzgo); });
  const isSched = m => m && m.kind==="text" && m.media === '{"sch":1}';   // 定時訊息（伺服器時間到才送出的）
  function replyOf(m){ if(!m || !m.media || (m.kind!=="text" && m.kind!=="sticker") || m.media[0]!=="{") return null; try{ const o = JSON.parse(m.media); return o && o.r ? o : null; }catch(e){ return null; } }
  function startReply(m){
    replyTo = { r:m.id, n:m.sender===me.uid ? (me.name||"我") : (m.name||nameOf(m.sender)), t:msgPreview(m).slice(0,60) };
    drawReplyBar(); SFX.tap(); haptic();
    const t = $("txt"); if(t){ if(t.getAttribute("inputmode")!=="none") t.focus(); else if($("kbd") && $("kbd").classList.contains("hidden")) t.click(); }
  }
  function drawReplyBar(){
    const r = $("replyBar"); if(!r) return;
    if(!replyTo){ r.classList.add("hidden"); r.innerHTML = ""; return; }
    r.classList.remove("hidden");
    r.innerHTML = `<span class="rbI">↩</span><span class="rbTx">回覆 <b>${esc(replyTo.n)}</b>：${esc(replyTo.t)}</span><button id="rbX">✕</button>`;
    r.querySelector("#rbX").addEventListener("click", ()=>{ replyTo = null; drawReplyBar(); });
  }
  async function sendMsg(body, kind){
    const rp = (kind==="text" || kind==="sticker") && replyTo ? JSON.stringify(replyTo) : null;
    const rpWas = replyTo; if(rp){ replyTo = null; drawReplyBar(); }
    // 網路或伺服器一下子沒回應時自動再試（最多 3 次）；再試之前先看看是不是其實已經送到了（避免重複）
    const had = new Set(messages.map(m => m.id)), gotIt = () => messages.some(m => !had.has(m.id) && m.sender === me.uid && m.kind === kind && m.body === body);
    for(let i = 0; i < 3; i++){
      if(i){ await new Promise(r => setTimeout(r, i === 1 ? 900 : 2500)); if(gotIt()) return true; }
      try{ const row = await B.send(body, kind, me.name, me.cat, rp); addMessage(row); if(kind === "text" || kind === "sticker") qsPoke(); return true; }
      catch(e){ console.warn("send fail", i, e); }
    }
    if(gotIt()) return true;
    if(rpWas && !replyTo){ replyTo = rpWas; drawReplyBar(); }
    toast(kind === "text" ? "傳送失敗，字幫你留在輸入框了，等一下再按傳送" : "傳送失敗，請檢查網路", 4000);
    return false;
  }
  // 新訊息只加在最下面，不用每次把整個聊天室重畫一遍（訊息多的時候才不會卡）
  function appendMsg(m){
    const L = $("list"), n = messages.length; if(!L || n < 2 || messages[n-1] !== m || !L.querySelector("[data-mid]")) return false;
    const h = msgHtml(m); if(!h) return true;
    const atBottom = L.scrollHeight - L.scrollTop - L.clientHeight < 80;
    const d = dayStr(m.created_at), pd = dayStr(messages[n-2].created_at);
    L.insertAdjacentHTML("beforeend", (d !== pd ? `<div class="day">${d}</div>` : "") + h.replace(/^<div class="msg/, `<div data-mid="${m.id}" class="msg`));
    const first = messages[0].id;
    for(;;){ const f = L.querySelector("[data-mid]"); if(!f || !(+f.dataset.mid < first)) break; const pv = f.previousElementSibling, nx = f.nextElementSibling;
      if(pv && pv.classList.contains("day") && !pv.classList.contains("older-end") && (!nx || nx.classList.contains("day"))) pv.remove(); f.remove(); }
    const el = L.lastElementChild, im = el && el.querySelector(".pic img"); if(im){ im.addEventListener("load", ()=>{ if(atBottom) L.scrollTop = L.scrollHeight; }); fillImages(); }
    if(atBottom) L.scrollTop = L.scrollHeight;
    return true;
  }
  // 對方已讀：只補上「已讀」兩個字
  function markReadDom(){
    const L = $("list"), p = partner(); if(!L || !p) return;
    if(isFam() && others().length > 1){ drawList(false); return; }   // 家人模式：已讀人數會變，整個重畫
    const lr = p.last_read || 0;
    const all = L.querySelectorAll(".msg.me[data-mid]"); for(let i = all.length - 1; i >= 0; i--){ const e = all[i]; if(+e.dataset.mid > lr || e.querySelector(".letterBub,.makeupBub,.gone")) continue; const tm = e.querySelector(".tm"); if(!tm) continue; if(tm.querySelector(".rd")) break; tm.insertAdjacentHTML("afterbegin", `<span class="rd">已讀</span>`); }
  }
  function addMessage(m){
    if(!m || messages.some(x=>x.id===m.id)) return;
    if(m.kind==="memo" && String(m.body||"").startsWith("📮 站長回覆")) setTimeout(checkFb, 300);
    messages.push(m); messages.sort((a,b)=>a.id-b.id); if(messages.length>300 && !olderLoaded) messages=messages.slice(-300);
    if(chatVisible()){ if(!appendMsg(m)) drawList(false); markSeen(); if(isLove(m)) queueLove(m.sender); }
    else renderBadge();
    if(m.sender!==me.uid){
      if(m.kind==="poke"){ SFX.meow(1.12); haptic(); floatSvg(sprite(msgCat(m),"wave")); }
      else if(m.kind==="sticker"){ SFX.heart(); }
      else SFX.msg();
      if(!chatVisible() && m.kind!=="game" && m.kind!=="ping"){
        const txt = m.kind==="poke"?"戳了你一下 🐾":m.kind==="sticker"?"傳了一張貼圖":m.kind==="image"?"傳了一張照片 📷":m.kind==="voice"?"傳了一段語音 🎤":m.kind==="pin"?m.body:m.kind==="letter"?"寫了一封信給你 💌":m.body;
        toast(`${sprite(msgCat(m),"happy")}<span><b style="font-weight:400">${esc(m.name||pw())}</b>：${esc(txt.slice(0,40))}</span>`);
      }
    }
  }

  // ---------- keyboard look ----------
  const KB_THEMES = [["strawberry","草莓牛奶","#fff0f3","#f28ba3"],["milktea","奶茶","#f3e6d8","#b98560"],["mint","薄荷","#e6f5ee","#6cc49d"],["lavender","薰衣草","#f0ecfb","#a58be8"],["night","夜空","#2e3150","#ffc94d"],
    ["peach","蜜桃","#ffeee4","#ff9f7a"],["sky","天空藍","#e8f3fd","#7fb5ee"],["cream","奶油","#fbf6ec","#5a3b2e"],["tuxedo","黑白賓士貓","#ececec","#222222"],["matcha","抹茶","#eef2df","#93ad55"]];
  const KB_ANIMS = [["jelly","果凍彈跳"],["paw","貓掌蓋章"],["hearts","愛心爆炸"],["jump","跳跳落地"],["spin","旋轉星星"],["peek","貓咪探頭"],["ripple","波紋擴散"]];
  // [id, name, bg, paper, line, accent, shadow]
  const SITE_THEMES = [["cream","奶茶喵","#f6eee3","#fffaf2","#5a3b2e","#f08aa0","#e3cfba"],["strawberry","草莓牛奶","#ffeef2","#fff8fa","#6b2f3f","#ff7fa3","#f5c3cf"],
    ["mint","薄荷汽水","#e4f5ee","#f6fffb","#2f5a4b","#4fb894","#bde2d2"],["sky","海鹽藍","#e7f0fb","#f8fbff","#34496a","#5e9de6","#c6d7ee"],
    ["lavender","薰衣草","#f0eafa","#fbf8ff","#4e3a6e","#a77fe6","#dacdef"],["honey","蜂蜜吐司","#fff1cf","#fffaee","#6b4a1f","#f0973a","#eed29a"],
    ["gameboy","經典掌機","#b9c78f","#cfdba6","#1f3a1f","#3f6b30","#879a5e"],["night","星空夜貓","#1b1f35","#272c48","#0b0d1a","#ff8fb1","#0b0d1a"],["mono","黑白漫畫","#efefef","#fafafa","#222222","#333333","#bdbdbd"]];
  function applyTheme(){ const t = store.get("mw_theme") || "cream"; if(t==="cream") delete document.body.dataset.theme; else document.body.dataset.theme = t; applyKbStyle();
    const d = SITE_THEMES.find(x=>x[0]===t); const m = document.querySelector('meta[name="theme-color"]'); if(m && d) m.setAttribute("content", d[2]); }
  // 12/25 字體大小（zoom.js 讀 mw_fsz 放大整個畫面）
  const FSZ = [["1","標準",13],["1.1","大",15],["1.2","特大",17]];
  function fszCur(){ const v = store.get("mw_fsz") || "1"; return FSZ.some(x => x[0] === v) ? v : "1"; }
  function applyFont(){ if(store.get("mw_font")==="sys") document.body.dataset.font="sys"; else delete document.body.dataset.font; }
  function applyKbTheme(){ document.body.dataset.kb = store.get("mw_kb") || "strawberry"; applyKbStyle(); applyKbImg(); }
  // 鍵盤款式（12/8）：mw_kbstyle＝meow 喵喵／ios 像 iPhone／android 像 Android；mw_kbdark＝auto（跟網站的星空夜貓）／light／dark
  const kbStyle = () => { const v = store.get("mw_kbstyle"); return v === "ios" || v === "android" ? v : "meow"; };
  // 12/9：像 iPhone／像 Android 多了「喵喵風」（只借排版，外觀跟網站的喵喵鍵盤一樣，配色、照片、動畫都能用）＝ body[data-kbstyle="ios-meow"／"android-meow"]
  const kbLook = () => { const v = store.get("mw_kbdark"); return v === "light" || v === "dark" ? v : "meow"; };
  const kbMeowSkin = () => kbStyle() === "meow" || kbLook() === "meow";
  function applyKbStyle(){ const st = kbStyle(), lk = kbLook();
    document.body.dataset.kbstyle = st === "meow" ? "meow" : st + (lk === "meow" ? "-meow" : lk === "dark" ? "-dark" : ""); }
  // 鍵盤背景用自己的照片（只存在這支手機）：mw_kbimg＝裁好的圖、mw_kbimg_src＝原圖（給重新調整）、mw_kbimg_pos＝{x,y,s,fog}、mw_kbphoto＝"1" 開
  function kbImgPos(){ try{ return JSON.parse(store.get("mw_kbimg_pos")||"null"); }catch(e){ return null; } }
  function applyKbImg(){
    const img = store.get("mw_kbimg"), on = store.get("mw_kbphoto") === "1" && !!img && kbMeowSkin(), b = document.body;
    if(store.get("mw_kbline") === "0" && kbMeowSkin()) b.dataset.kbline = "0"; else delete b.dataset.kbline;   // 按鍵框線關掉：只剩字（像手機內建鍵盤）
    if(!on){ delete b.dataset.kbimg; b.style.removeProperty("--kb-img"); return; }
    b.dataset.kbimg = "1"; b.style.setProperty("--kb-img", `url("${img}")`);
    const p = kbImgPos(), fg = p && p.fog != null ? Math.max(-70, Math.min(70, +p.fog)) : 25;   // 正的＝蓋一層淡色（配色的底色）、負的＝調暗（字變白）
    b.style.setProperty("--kb-fog", Math.max(0, fg) / 100); b.style.setProperty("--kb-dim", Math.max(0, -fg) / 100);
    if(fg < 0) b.dataset.kbdark = "1"; else delete b.dataset.kbdark;
    const ka = +store.get("mw_kbkeya"); b.style.setProperty("--kb-keya", (store.get("mw_kbkeya") != null && !isNaN(ka) ? Math.max(0, Math.min(100, ka)) : 62) + "%");
  }
  function kbImgShrink(src, max, lim){ return new Promise(res => { const im = new Image(); im.onload = () => { const sc = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement("canvas");
      c.width = Math.round(im.naturalWidth * sc); c.height = Math.round(im.naturalHeight * sc); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      let q = .8, d = c.toDataURL("image/jpeg", q); while(d.length > lim && q > .35){ q -= .12; d = c.toDataURL("image/jpeg", q); } res(d); }; im.onerror = () => res(null); im.src = src; }); }
  function pickKbPhoto(){
    return new Promise(res => { const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*";
      inp.onchange = async () => { const f = inp.files && inp.files[0]; if(!f) return res(false); const url = URL.createObjectURL(f);
        const data = await kbImgShrink(url, 1000, 350000); URL.revokeObjectURL(url);
        if(!data){ toast("這張照片讀不出來，換一張試試"); return res(false); }
        kbImgEditor(data, null).then(res); };
      inp.click(); });
  }
  function kbImgEditor(src, pos){
    return new Promise(done => {
      const p0 = Object.assign({ x:0, y:0, s:1, fog:25 }, pos || {}); if(p0.fog < 0) p0.fog = 0;
      const ref = document.querySelector(".ime"), ar = ref && ref.offsetHeight > 80 ? ref.offsetWidth / ref.offsetHeight : 1.35;
      const keys = ["ㄅㄉˇˋㄓ", "ㄆㄊㄍㄐㄔ", "ㄇㄋㄎㄑㄕ"].map(r => `<div class="kbpR">${[...r].map(c => `<b>${c}</b>`).join("")}</div>`).join("");
      const o = modal(`<h3 class="wpH">${icon("camera")} 調整鍵盤照片</h3>
        <div class="wpFrame kbpF" id="kpF"><img id="kpI" alt="" draggable="false"><div class="wpFog" id="kpFog"></div><div class="kbpKeys">${keys}</div>
          <div class="wpHint" id="kpHint">拖曳移動・兩指放大縮小</div></div>
        <label class="wpRow"><span>大小</span><input type="range" id="kpS" min="100" max="400" step="1" value="${Math.round(p0.s*100)}"></label>
        <label class="wpRow"><span>白霧</span><input type="range" id="kpG" min="0" max="70" step="1" value="${p0.fog}"></label>
        <div class="wpBtns"><button class="btn sub" id="kpC">置中</button><button class="btn sub" id="kpNew">換一張</button></div>
        <div class="row" style="gap:8px;margin-top:8px"><button class="btn sub" id="kpX" style="flex:1">取消</button><button class="btn" id="kpOk" style="flex:1">完成</button></div>`, "wpModal kbpModal");
      const F = o.querySelector("#kpF"), I = o.querySelector("#kpI"), S = o.querySelector("#kpS"), G = o.querySelector("#kpG"), fogEl = o.querySelector("#kpFog");
      let st = { x:p0.x, y:p0.y, s:p0.s, fog:p0.fog }, iw = 1, ih = 1, fw = 1, fh = 1, fin = false;
      { const bw = Math.min(340, (F.parentElement.clientWidth || 320)); F.style.width = Math.round(bw) + "px"; F.style.height = Math.round(bw / ar) + "px"; }
      const finish = v => { if(fin) return; fin = true; o.remove(); done(v); };
      const dims = () => { const r = F.getBoundingClientRect(); fw = r.width; fh = r.height; const base = Math.max(fw/iw, fh/ih); return { dw: iw*base*st.s, dh: ih*base*st.s }; };
      const draw = () => { const { dw, dh } = dims(), mx = Math.max(0, (dw - fw) / 2) / fw, my = Math.max(0, (dh - fh) / 2) / fh;
        st.x = Math.max(-mx, Math.min(mx, st.x)); st.y = Math.max(-my, Math.min(my, st.y));
        I.style.width = dw + "px"; I.style.height = dh + "px"; I.style.left = (fw/2 - dw/2 + st.x*fw) + "px"; I.style.top = (fh/2 - dh/2 + st.y*fh) + "px";
        fogEl.style.background = `rgba(255,255,255,${st.fog/100})`; };
      I.onload = () => { iw = I.naturalWidth || 1; ih = I.naturalHeight || 1; draw(); }; I.src = src;
      const pts = new Map(); let g0 = null; const hint = () => { const h = o.querySelector("#kpHint"); if(h) h.remove(); };
      F.addEventListener("pointerdown", e => { e.preventDefault(); F.setPointerCapture && F.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x:e.clientX, y:e.clientY }); g0 = null; hint(); });
      F.addEventListener("pointermove", e => { if(!pts.has(e.pointerId)) return; const prev = pts.get(e.pointerId); pts.set(e.pointerId, { x:e.clientX, y:e.clientY });
        if(pts.size === 1){ st.x += (e.clientX - prev.x) / fw; st.y += (e.clientY - prev.y) / fh; draw(); }
        else { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if(!g0) g0 = { d, s: st.s }; else { st.s = Math.max(1, Math.min(4, g0.s * d / Math.max(10, g0.d))); S.value = Math.round(st.s*100); draw(); } } });
      const up = e => { pts.delete(e.pointerId); g0 = null; }; F.addEventListener("pointerup", up); F.addEventListener("pointercancel", up);
      F.addEventListener("wheel", e => { e.preventDefault(); st.s = Math.max(1, Math.min(4, st.s * (e.deltaY < 0 ? 1.08 : 1/1.08))); S.value = Math.round(st.s*100); draw(); hint(); }, { passive:false });
      S.addEventListener("input", () => { st.s = +S.value / 100; draw(); }); G.addEventListener("input", () => { st.fog = +G.value; draw(); });
      o.querySelector("#kpC").addEventListener("click", () => { SFX.tap(); st.x = 0; st.y = 0; draw(); });
      o.querySelector("#kpNew").addEventListener("click", () => { SFX.tap(); finish(false); pickKbPhoto().then(done); });
      o.querySelector("#kpX").addEventListener("click", () => { SFX.tap(); finish(false); });
      o.addEventListener("click", e => { if(e.target === o) finish(false); });
      o.querySelector("#kpOk").addEventListener("click", () => {
        const { dw, dh } = dims(), CW = 720, CH = Math.round(CW * fh / fw), k = CW / fw, c = document.createElement("canvas"); c.width = CW; c.height = CH; const x = c.getContext("2d");
        x.fillStyle = "#fff8f2"; x.fillRect(0, 0, CW, CH); x.drawImage(I, (fw/2 - dw/2 + st.x*fw) * k, (fh/2 - dh/2 + st.y*fh) * k, dw * k, dh * k);
        let q = .8, data = c.toDataURL("image/jpeg", q); while(data.length > 300000 && q > .35){ q -= .12; data = c.toDataURL("image/jpeg", q); }
        try{ localStorage.removeItem("mw_kbimg"); }catch(e){}
        store.set("mw_kbimg", data); if(store.get("mw_kbimg") !== data){ toast("手機空間不夠，存不下這張照片 🥺"); return; }
        store.set("mw_kbimg_src", src); if(store.get("mw_kbimg_src") !== src){ try{ localStorage.removeItem("mw_kbimg_src"); }catch(e){} }
        store.set("mw_kbimg_pos", JSON.stringify(st)); store.set("mw_kbphoto", "1"); applyKbImg(); SFX.select(); finish(true); });
    });
  }
  const WALLS = [["paws","貓掌"],["night","星空"],["aqua","魚缸"],["sky","雲朵"],["sakura","櫻花"],["picnic","野餐布"],["meadow","小花園"],["dots","點點"],["photo","我的照片"]];
  function applyWall(){
    const w = store.get("mw_wall") || "paws", img = store.get("mw_wall_img");
    document.body.dataset.wall = (w==="photo" && !img) ? "paws" : w;
    if(img) document.body.style.setProperty("--wall-img", `url("${img}")`);
    const wp = wallPos(); document.body.style.setProperty("--wall-fog", wp && wp.fog != null ? (Math.max(0, Math.min(70, +wp.fog)) / 100) : .35);
  }
  const WALL_CSS = {};   // 每種聊天背景的預覽只算一次（每次算都要量畫面，很慢）
  function wallCss(id){
    const wk = id + "|" + (document.body.dataset.theme || "") + "|" + (id === "photo" ? (store.get("mw_wall_img") || "").length + (store.get("mw_wall_pos") || "") : "");
    if(WALL_CSS[wk]) return WALL_CSS[wk];
    return WALL_CSS[wk] = wallCss0(id);
  }
  function wallCss0(id){
    const prev = document.body.dataset.wall;
    const probe = document.createElement("div"); probe.className="chat"; probe.style.cssText="position:absolute;left:-9999px;width:60px;height:80px"; probe.innerHTML='<div class="list" style="height:80px"></div>';
    document.body.appendChild(probe); document.body.dataset.wall = (id==="photo" && !store.get("mw_wall_img")) ? "paws" : id;
    const cs = getComputedStyle(probe.firstChild); const css = `background:${cs.backgroundImage==="none"?"":cs.backgroundImage} ${cs.backgroundColor};background-size:${cs.backgroundSize};background-position:${cs.backgroundPosition};background-repeat:${cs.backgroundRepeat}`;
    document.body.dataset.wall = prev; probe.remove(); return css;
  }
  // 聊天背景用自己的照片：選好照片後可以拖曳移動、兩指／滑桿放大縮小、調整白霧，存成剛好聊天畫面大小的圖
  // mw_wall_src＝原圖（縮到 1400px，給之後重新調整用）、mw_wall_img＝裁好的圖、mw_wall_pos＝{x,y,s,fog}
  function pickWallPhoto(){
    return new Promise(res=>{
      const inp=document.createElement("input"); inp.type="file"; inp.accept="image/*";
      inp.onchange = ()=>{ const f=inp.files&&inp.files[0]; if(!f) return res(false);
        const url=URL.createObjectURL(f); const im=new Image();
        im.onload=()=>{ const max=1400, sc=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight)); const c=document.createElement("canvas"); c.width=Math.round(im.naturalWidth*sc); c.height=Math.round(im.naturalHeight*sc);
          c.getContext("2d").drawImage(im,0,0,c.width,c.height); URL.revokeObjectURL(url);
          let q=.8, data=c.toDataURL("image/jpeg",q); while(data.length>900000 && q>.35){ q-=.12; data=c.toDataURL("image/jpeg",q); }
          wallEditor(data, null).then(res); };
        im.onerror=()=>{ URL.revokeObjectURL(url); toast("這張照片讀不出來，換一張試試"); res(false); }; im.src=url; };
      inp.click();
    });
  }
  function wallPos(){ try{ return JSON.parse(store.get("mw_wall_pos")||"null"); }catch(e){ return null; } }
  function wallEditor(src, pos){
    return new Promise(done=>{
      const p0 = Object.assign({ x:0, y:0, s:1, fog:35 }, pos || {});
      const ar = Math.max(.45, Math.min(1.2, innerWidth / Math.max(300, innerHeight - 250)));   // 聊天畫面大約的寬高比
      const o = modal(`<h3 class="wpH">${icon("camera")} 調整聊天背景</h3>
        <div class="wpFrame" id="wpF"><img id="wpI" alt="" draggable="false"><div class="wpFog" id="wpFog"></div>
          <div class="wpBub l"><span>${sprite(me.cat||"orange","happy")}</span><i>今天也好想你～</i></div><div class="wpBub r"><i>我也是 ♡</i></div>
          <div class="wpHint" id="wpHint">拖曳移動・兩指放大縮小</div></div>
        <label class="wpRow"><span>大小</span><input type="range" id="wpS" min="100" max="400" step="1" value="${Math.round(p0.s*100)}"></label>
        <label class="wpRow"><span>白霧</span><input type="range" id="wpG" min="0" max="70" step="1" value="${p0.fog}"></label>
        <div class="wpBtns"><button class="btn sub" id="wpC">置中</button><button class="btn sub" id="wpNew">換一張</button></div>
        <div class="row" style="gap:8px;margin-top:8px"><button class="btn sub" id="wpX" style="flex:1">取消</button><button class="btn" id="wpOk" style="flex:1">完成</button></div>`, "wpModal");
      const F = o.querySelector("#wpF"), I = o.querySelector("#wpI"), S = o.querySelector("#wpS"), G = o.querySelector("#wpG"), fogEl = o.querySelector("#wpFog");
      let st = { x:p0.x, y:p0.y, s:p0.s, fog:p0.fog }, iw = 1, ih = 1, fw = 1, fh = 1, fin = false;
      { const bw = F.parentElement.clientWidth || 320, h = Math.min(innerHeight * .52, bw / ar); F.style.height = Math.round(h) + "px"; F.style.width = Math.round(h * ar) + "px"; }
      const finish = v => { if(fin) return; fin = true; o.remove(); done(v); };
      const dims = () => { const r = F.getBoundingClientRect(); fw = r.width; fh = r.height; const base = Math.max(fw/iw, fh/ih), dw = iw*base*st.s, dh = ih*base*st.s; return { dw, dh }; };
      const draw = () => { const { dw, dh } = dims();
        const mx = Math.max(0, (dw - fw) / 2) / fw, my = Math.max(0, (dh - fh) / 2) / fh;   // 圖一定蓋滿框框
        st.x = Math.max(-mx, Math.min(mx, st.x)); st.y = Math.max(-my, Math.min(my, st.y));
        I.style.width = dw + "px"; I.style.height = dh + "px"; I.style.left = (fw/2 - dw/2 + st.x*fw) + "px"; I.style.top = (fh/2 - dh/2 + st.y*fh) + "px";
        fogEl.style.background = `rgba(255,255,255,${st.fog/100})`; };
      I.onload = () => { iw = I.naturalWidth || 1; ih = I.naturalHeight || 1; draw(); };
      I.src = src;
      const pts = new Map(); let g0 = null;
      const hint = () => { const h = o.querySelector("#wpHint"); if(h) h.remove(); };
      F.addEventListener("pointerdown", e => { e.preventDefault(); F.setPointerCapture && F.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x:e.clientX, y:e.clientY }); g0 = null; hint(); });
      F.addEventListener("pointermove", e => { if(!pts.has(e.pointerId)) return; const prev = pts.get(e.pointerId); pts.set(e.pointerId, { x:e.clientX, y:e.clientY });
        if(pts.size === 1){ st.x += (e.clientX - prev.x) / fw; st.y += (e.clientY - prev.y) / fh; draw(); }
        else if(pts.size >= 2){ const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
          if(!g0) g0 = { d, s: st.s }; else { st.s = Math.max(1, Math.min(4, g0.s * d / Math.max(10, g0.d))); S.value = Math.round(st.s*100); draw(); } } });
      const up = e => { pts.delete(e.pointerId); g0 = null; };
      F.addEventListener("pointerup", up); F.addEventListener("pointercancel", up);
      F.addEventListener("wheel", e => { e.preventDefault(); st.s = Math.max(1, Math.min(4, st.s * (e.deltaY < 0 ? 1.08 : 1/1.08))); S.value = Math.round(st.s*100); draw(); hint(); }, { passive:false });
      S.addEventListener("input", () => { st.s = +S.value / 100; draw(); });
      G.addEventListener("input", () => { st.fog = +G.value; draw(); });
      o.querySelector("#wpC").addEventListener("click", () => { SFX.tap(); st.x = 0; st.y = 0; draw(); });
      o.querySelector("#wpNew").addEventListener("click", () => { SFX.tap(); finish(false); pickWallPhoto().then(ok => { if(ok) render(); }); });
      o.querySelector("#wpX").addEventListener("click", () => { SFX.tap(); finish(false); });
      o.addEventListener("click", e => { if(e.target === o) finish(false); });
      o.querySelector("#wpOk").addEventListener("click", () => {
        const { dw, dh } = dims(), CW = 720, CH = Math.round(CW * fh / fw), k = CW / fw;
        const c = document.createElement("canvas"); c.width = CW; c.height = CH; const x = c.getContext("2d");
        x.fillStyle = "#fff8f2"; x.fillRect(0, 0, CW, CH);
        x.drawImage(I, (fw/2 - dw/2 + st.x*fw) * k, (fh/2 - dh/2 + st.y*fh) * k, dw * k, dh * k);
        let q = .82, data = c.toDataURL("image/jpeg", q); while(data.length > 700000 && q > .35){ q -= .12; data = c.toDataURL("image/jpeg", q); }
        try{ localStorage.removeItem("mw_wall_img"); }catch(e){}
        store.set("mw_wall_img", data);
        if(store.get("mw_wall_img") !== data){ toast("手機空間不夠，存不下這張照片 🥺"); return; }
        store.set("mw_wall_src", src); if(store.get("mw_wall_src") !== src){ try{ localStorage.removeItem("mw_wall_src"); }catch(e){} }   // 原圖存不下就算了，只是之後不能重新調整
        store.set("mw_wall_pos", JSON.stringify(st)); store.set("mw_wall", "photo");
        applyWall(); finish(true);
      });
    });
  }


  // ---------- 鍵盤設定（設定頁和鍵盤上的齒輪共用） ----------
  const kbSndHtml = () => { const cur = SFX.kbStyle(), E = Object.entries(SFX.KB_SOUNDS), nw = k => { const d = SFX.KB_SOUNDS[k] && SFX.KB_SOUNDS[k].nw; return d && Date.now() - new Date(d.replace(/-/g,"/")).getTime() < 14*864e5; }, btn = ([k,n]) => `<button data-snd="${k}" class="${cur===k?"on":""}">${nw(k)?`<em class="kbNew">NEW</em>`:""}${k==="off"?"":`<i class="kbWave"><b></b><b></b><b></b></i>`}${n}</button>`;
    return `<div class="kbSnd">${[["off","關"]].concat(E.filter(([,v])=>!v.real).map(([k,v])=>[k,v.n])).map(btn).join("")}</div>
    <div class="kbSndSub">真的鍵盤</div><div class="kbSnd">${E.filter(([,v])=>v.real).map(([k,v])=>[k,v.n]).map(btn).join("")}</div>
    <div class="kbOpt"><span>音量</span><div class="seg" data-kbvol>${[["s","小"],["m","中"],["l","大"]].map(([v,n])=>`<button data-v="${v}" class="${(store.get("mw_kbvol")||"m")===v?"on":""}">${n}</button>`).join("")}</div></div>`; };
  function kbSndBind(root){
    root.querySelectorAll("[data-snd]").forEach(b=>b.addEventListener("click", ()=>{ const k = b.dataset.snd; store.set("mw_kbsfx", k); store.set("mw_kbsnd", k==="off"?"0":"1"); root.querySelectorAll("[data-snd]").forEach(x=>x.classList.toggle("on", x===b));
      if(k!=="off"){ SFX.kbWarm(); SFX.kb("key", k); setTimeout(()=>SFX.kb("key", k), 130); setTimeout(()=>SFX.kb("pick", k), 300); b.classList.remove("play"); void b.offsetWidth; b.classList.add("play"); } }));
    const vs = root.querySelector("[data-kbvol]"); if(vs) vs.querySelectorAll("[data-v]").forEach(b=>b.addEventListener("click", ()=>{ store.set("mw_kbvol", b.dataset.v); vs.querySelectorAll("button").forEach(x=>x.classList.toggle("on", x===b)); SFX.kb("key"); setTimeout(()=>SFX.kb("key"), 120); }));
  }
  const KB_TOGS = [["mw_kbvib","按鍵震動"],["mw_kbpop","按鍵放大預覽"],["mw_kbsmart","智慧觸控（猜下一個注音）"],["mw_kbhint","微微提示下一個注音"],["mw_kbnum","長按第一排打數字"]];
  /* 鍵盤的輸入法（12/10）：注音、拼音、粵拼、日文、英文，可以開好幾個（ime.js 讀 mw_kbLangs、mw_kbHans） */
  const KB_LANGS = [["zh","注","注音"],["py","拼","拼音"],["yue","粵","粵拼"],["ja","あ","日文"],["en","A","英文"]];
  const kbLangs = () => { const v = String(store.get("mw_kbLangs") || "zh,en").split(",").filter(x => KB_LANGS.some(l => l[0] === x)); return v.length ? v : ["zh","en"]; };
  function kbQuickSettings(host, close, redraw){
    const KST = [["meow","喵喵",["#fff0f3","#fff","#f28ba3"]],["ios","像 iPhone",["#d1d4da","#fff","#0a7aff"]],["android","像 Android",["#eef0f6","#fff","#0b57d0"]]];
    const ksPv = c => `<span class="ksPv" style="background:${c[0]}">${Array.from({length:10},()=>`<i style="background:${c[1]}"></i>`).join("")}<i style="background:${c[1]}"></i><i class="sp" style="background:${c[1]}"></i><i style="background:${c[2]}"></i></span>`;
    host.innerHTML = `<h4>鍵盤款式</h4><div class="isStyle" data-kbst>${KST.map(([v,n,c])=>`<button data-v="${v}" class="${kbStyle()===v?"on":""}">${ksPv(c)}${n}</button>`).join("")}</div>
      ${kbStyle() !== "meow" ? `<div class="kbOpt"><span>外觀</span><div class="seg" data-kbdk>${[["meow","喵喵風"],["light","手機淺色"],["dark","手機深色"]].map(([v,n])=>`<button data-v="${v}" class="${kbLook()===v?"on":""}">${n}</button>`).join("")}</div></div>
      <div class="isTip" style="margin-top:4px">${kbLook()==="meow" ? "喵喵風：用這個排版，外觀跟網站一樣（下面的配色、背景照片都能用）" : "手機淺色／深色：看起來像手機內建的鍵盤"}</div>` : ""}
      <h4>輸入法</h4><div class="isAnm isLang" data-kblang>${KB_LANGS.map(([v,s,n])=>`<button data-v="${v}" class="${kbLangs().includes(v)?"on":""}"><b>${s}</b>${n}</button>`).join("")}</div>
      <div class="isTip" style="margin-top:4px">可以選好幾個，鍵盤下面換語言的那顆鍵會照這個順序輪流換</div>
      ${kbLangs().some(v=>v==="py"||v==="yue") ? `<div class="kbOpt"><span>拼音、粵拼打出來的字</span><div class="seg" data-kbhans>${[["0","繁體"],["1","簡體"]].map(([v,n])=>`<button data-v="${v}" class="${(store.get("mw_kbHans")==="1"?"1":"0")===v?"on":""}">${n}</button>`).join("")}</div></div>` : ""}
      <h4>按鍵聲音</h4>${kbSndHtml()}
      <h4>游標樣式</h4><div class="isAnm isCar" data-kbcar>${CARETS.map(([v,n])=>`<button data-v="${v}" class="${(store.get("mw_caret")||"ear")===v?"on":""}">${n}</button>`).join("")}</div>
      <h4>手感</h4>
      <div class="kbOpt"><span>鍵盤高度</span><div class="seg" data-kblift>${[["auto","自動"],["0","貼底"],["1","抬高"],["2","再高"]].map(([v,n])=>`<button data-v="${v}" class="${(store.get("mw_kblift")||"auto")===v?"on":""}">${n}</button>`).join("")}</div></div>
      <div class="kbOpt"><span>按鍵大小</span><div class="seg" data-kbsz>${[["s","小"],["m","中"],["l","大"]].map(([v,n])=>`<button data-v="${v}" class="${(store.get("mw_kbsize")||"m")===v?"on":""}">${n}</button>`).join("")}</div></div>
      ${KB_TOGS.map(([k,n])=>`<div class="kbOpt"><span>${n}</span><button class="tog ${store.get(k)!=="0"?"on":""}" data-tog="${k}"><i></i></button></div>`).join("")}
      <div class="kbMeowOnly"><h4>配色</h4><div class="isThm">${KB_THEMES.map(([id,n,bg,ac])=>`<button data-t="${id}" class="${(store.get("mw_kb")||"strawberry")===id?"on":""}"><span class="sw" style="background:${bg}"><i style="background:${ac}"></i></span>${n}</button>`).join("")}</div>
      <div class="kbOpt kbPhoto"><span>背景照片<small>只存在這支手機</small></span><div class="seg" data-kbph>${store.get("mw_kbimg") ? `<button data-v="on" class="${store.get("mw_kbphoto")==="1"?"on":""}">開</button><button data-v="off" class="${store.get("mw_kbphoto")==="1"?"":"on"}">關</button><button data-v="adj">調整</button>` : `<button data-v="pick">選照片</button>`}</div></div>
      ${store.get("mw_kbimg") && store.get("mw_kbphoto")==="1" ? `<div class="kbOpt kbSl"><span>照片深淺</span><i>暗</i><input type="range" min="-70" max="70" step="1" data-kbsh value="${(kbImgPos()||{}).fog ?? 25}"><i>淡</i></div>
      <div class="kbOpt kbSl"><span>按鍵底色</span><i>透明</i><input type="range" min="0" max="100" step="1" data-kbka value="${store.get("mw_kbkeya") ?? 62}"><i>實心</i></div>` : ""}
      <div class="kbOpt"><span>按鍵框線</span><button class="tog ${store.get("mw_kbline")!=="0"?"on":""}" data-tog="mw_kbline"><i></i></button></div>
      <h4>打字動畫</h4><div class="isAnm">${KB_ANIMS.map(([id,n])=>`<button data-a="${id}" class="${(store.get("mw_anim")||"jelly")===id?"on":""}">${n}</button>`).join("")}</div></div>
      <div class="isTip">長按「，」有更多標點・點兩下 ⇧ 鎖定大寫・按住 ⌫ 越刪越快・在空白鍵上左右滑可以移動游標</div>`;
    kbSndBind(host);
    { const again = () => { const sc = host.scrollTop; kbQuickSettings(host, close, redraw); host.scrollTop = sc; };
      host.querySelectorAll("[data-kbst] [data-v]").forEach(b=>b.addEventListener("click", ()=>{ store.set("mw_kbstyle", b.dataset.v); applyKbStyle(); applyKbImg(); SFX.kb("pick"); redraw(); again(); }));
      host.querySelectorAll("[data-kblang] [data-v]").forEach(b=>b.addEventListener("click", ()=>{ const v = b.dataset.v; let L = kbLangs(); L = L.includes(v) ? L.filter(x=>x!==v) : KB_LANGS.map(x=>x[0]).filter(x=>x===v||L.includes(x));
        if(!L.length){ toast("至少要留一種輸入法喔"); return; } store.set("mw_kbLangs", L.join(",")); SFX.kb("key"); redraw(); again(); }));
      host.querySelectorAll("[data-kbhans] [data-v]").forEach(b=>b.addEventListener("click", ()=>{ store.set("mw_kbHans", b.dataset.v); SFX.kb("key"); redraw(); again(); }));
      host.querySelectorAll("[data-kbdk] [data-v]").forEach(b=>b.addEventListener("click", ()=>{ store.set("mw_kbdark", b.dataset.v); applyKbStyle(); applyKbImg(); SFX.kb("key"); redraw(); again(); })); }
    host.querySelectorAll("[data-kbcar] [data-v]").forEach(b=>b.addEventListener("click", ()=>{ store.set("mw_caret", b.dataset.v); caretRefresh(); SFX.kb("key"); host.querySelectorAll("[data-kbcar] button").forEach(x=>x.classList.toggle("on", x===b)); }));
    host.querySelectorAll("[data-kblift] [data-v]").forEach(b=>b.addEventListener("click", ()=>{ store.set("mw_kblift", b.dataset.v); applyKbLift(); SFX.kb("key"); host.querySelectorAll("[data-kblift] button").forEach(x=>x.classList.toggle("on", x===b)); redraw(); }));
    host.querySelectorAll("[data-kbsz] [data-v]").forEach(b=>b.addEventListener("click", ()=>{ store.set("mw_kbsize", b.dataset.v); applyKbSize(); SFX.kb("key"); host.querySelectorAll("[data-kbsz] button").forEach(x=>x.classList.toggle("on", x===b)); redraw(); }));
    host.querySelectorAll("[data-tog]").forEach(b=>b.addEventListener("click", ()=>{ const k = b.dataset.tog, on = store.get(k)==="0"; store.set(k, on?"1":"0"); b.classList.toggle("on", on); SFX.kb("key"); if(k==="mw_kbvib" && on) haptic(); if(k==="mw_kbnum"||k==="mw_kbhint") redraw(); if(k==="mw_kbline") applyKbImg(); }));
    host.querySelectorAll(".isThm [data-t]").forEach(b=>b.addEventListener("click", ()=>{ store.set("mw_kb", b.dataset.t); applyKbTheme(); host.querySelectorAll(".isThm button").forEach(x=>x.classList.toggle("on", x===b)); SFX.kb("pick"); }));
    { const sh = host.querySelector("[data-kbsh]"); if(sh) sh.addEventListener("input", () => { const p = Object.assign({ x:0, y:0, s:1 }, kbImgPos() || {}); p.fog = +sh.value; store.set("mw_kbimg_pos", JSON.stringify(p)); applyKbImg(); }); }
    { const ka = host.querySelector("[data-kbka]"); if(ka) ka.addEventListener("input", () => { store.set("mw_kbkeya", String(+ka.value)); applyKbImg(); }); }
    host.querySelectorAll("[data-kbph] [data-v]").forEach(b=>b.addEventListener("click", async ()=>{ const v = b.dataset.v; SFX.kb("key");
      const again = () => { const sc = host.scrollTop; kbQuickSettings(host, close, redraw); host.scrollTop = sc; };
      if(v === "on" || v === "off"){ store.set("mw_kbphoto", v === "on" ? "1" : "0"); applyKbImg(); again(); return; }
      const ok = v === "pick" ? await pickKbPhoto() : await kbImgEditor(store.get("mw_kbimg_src") || store.get("mw_kbimg"), store.get("mw_kbimg_src") ? kbImgPos() : null);
      if(ok) again(); }));
    host.querySelectorAll(".isAnm [data-a]").forEach(b=>b.addEventListener("click", ()=>{ store.set("mw_anim", b.dataset.a); host.querySelectorAll(".isAnm button").forEach(x=>x.classList.toggle("on", x===b)); SFX.kb("key"); }));
  }
  function kbArt(){ const p=palOf(me.cat||"orange"); return { paw: icon("bigpaw",{F:p.Y,O:p.O,P:'#f7a7b8'}), heart: icon("heart"), star: icon("star"), cat: sprite(me.cat||"orange","happy"), mic: icon("mic"), gear: icon("gear") }; }


  // ================= 吵架救援：心情、休戰旗、和好信箱、和好儀式 =================
  const MOODS = [["happy","開心","😊","happy"],["love","超愛你","🥰","love"],["ok","普通","🙂","normal"],["tired","好累","😴","sleep"],["sad","難過","😢","cry"],["angry","生氣","😠","angry"],["hug","需要抱抱","🫂","cry"]];
  const MOOD_BY = Object.fromEntries(MOODS.map(m=>[m[0],m]));
  let moodSt = null, truceTimer = null;
  const moodOf = uid => { const m = moodSt && moodSt.moods && moodSt.moods[uid]; return m && (Date.now()-m.at < 36*3600e3) ? MOOD_BY[m.m] : null; };
  function moodFace(uid, fallback){ const m = moodOf(uid); return m ? m[3] : fallback; }
  const truce = () => moodSt && moodSt.truce && !moodSt.truce.done ? moodSt.truce : null;
  const fmtLeft = ms => { ms=Math.max(0,ms); const m=Math.floor(ms/60000), s=Math.floor(ms%60000/1000); return `${m}:${String(s).padStart(2,"0")}`; };

  function careCard(){
    const p = partner(); if(!p) return "";
    const mm = moodOf(me.uid), pm = moodOf(p.user_id), mk = (moodSt && moodSt.makeup) || {};
    const myReq = mk.req && mk.req[me.uid] && Date.now()-mk.req[me.uid] < 864e5, theirReq = mk.req && mk.req[p.user_id] && Date.now()-mk.req[p.user_id] < 864e5;
    // the 和好 button only shows up when there's something to make up for
    const upset = m => m && ["angry","sad","hug"].includes(m[0]);
    const conflict = !!(truce() || upset(mm) || upset(pm) || myReq || theirReq);
    return `<div class="box care" id="care">
      <div class="careHd">💗 心情小站${+mk.count?`<span>一起和好過 ${+mk.count} 次</span>`:""}</div>
      <div class="careMoods">
        <button class="cm" id="cmMe"><span class="cmCat">${sprite(me.cat||"orange", mm?mm[3]:"normal")}</span><b>${esc(me.name||"我")}</b><i>${mm?`${mm[2]} ${mm[1]}`:"點我設定心情"}</i></button>
        <div class="cmMid">${theirReq&&!myReq?`<span class="cmHeart">🤝</span>`:`<span class="cmHeart">${icon("heart")}</span>`}</div>
        <div class="cm"><span class="cmCat">${sprite(p.cat, pm?pm[3]:"normal")}</span><b>${esc(p.name)}</b><i>${pm?`${pm[2]} ${pm[1]}`:"還沒設定"}</i></div>
      </div>
      ${theirReq && !myReq ? `<div class="careAsk">${esc(p.name)} 想跟你和好 🥺 <button class="btn" id="cmYes">🤝 好，我們和好</button></div>`:""}
      <div class="careBtns ${conflict?"":"three"}">
        <button id="cbMood"><span>🌡️</span>心情</button><button id="cbTruce"><span>🏳️</span>休戰旗</button><button id="cbLetter"><span>💌</span>寫信</button>${conflict?`<button id="cbMake" class="${myReq?"on":""}"><span>🤝</span>${myReq?"等 ta 回應":"和好"}</button>`:""}
      </div></div>`;
  }
  function bindCare(root){
    const q = id => root.querySelector("#"+id);
    if(q("cmMe")) q("cmMe").addEventListener("click", moodPicker);
    if(q("cbMood")) q("cbMood").addEventListener("click", moodPicker);
    if(q("cbTruce")) q("cbTruce").addEventListener("click", trucePicker);
    if(q("cbLetter")) q("cbLetter").addEventListener("click", ()=>letterWriter());
    if(q("cbMake")) q("cbMake").addEventListener("click", ()=>{
      const mk = (moodSt && moodSt.makeup) || {}, mine = mk.req && mk.req[me.uid] && Date.now()-mk.req[me.uid] < 864e5;
      if(!mine){ askMakeup(); return; }
      const o = modal(`<h3>🤝 已經跟 ta 說想和好了</h3><p>在等 ${esc(partner()?partner().name:"ta")} 按下和好。<br>不小心按到的話可以取消。</p>
        <button class="btn sub" id="mkCancel" style="width:100%">取消和好請求</button><button class="btn" id="mkKeep" style="width:100%;margin-top:8px">繼續等 ta</button>`);
      o.querySelector("#mkKeep").addEventListener("click", ()=>o.remove());
      o.querySelector("#mkCancel").addEventListener("click", async ()=>{ o.remove(); await cancelMakeup(); });
    });
    if(q("cmYes")) q("cmYes").addEventListener("click", askMakeup);
  }
  function modal(html, cls){
    const o = document.createElement("div"); o.className = "careModal "+(cls||""); o.innerHTML = `<div class="cmBox">${html}</div>`;
    o.addEventListener("click", e=>{ if(e.target===o) o.remove(); }); document.body.appendChild(o);
    o.firstChild.animate([{transform:"translateY(40px) scale(.95)",opacity:0},{transform:"none",opacity:1}],{duration:220,easing:"ease-out"});
    return o;
  }
  // ---- 感謝走廊（update_100＋贊助者自己貼，需求 docs/thanks/self_post.md）：3D 走廊，往上滑往前走；不記金額、不排名 ----
  const THX_COL = [["#fff3a8","#f0d860"],["#ffd6e3","#f2a6bd"],["#d4f2dd","#93d3a8"],["#d6e9ff","#9cc3ee"],["#ead9ff","#c4a6ee"]];
  const THX_TAPE = ["#f6a5b8","#9fd4f0","#ffd36b","#b5e3a8","#c9b1f0"];
  const thxLen = t => [...String(t||"").trim()].length;
  const thxCi = n => (n && n.color != null && n.color >= 0 && n.color < 5) ? +n.color : ((+(n && n.id) || 0) % 5);
  function thxNote(n, opt){
    const id = +n.id || 0, c = THX_COL[thxCi(n)], rot = ((id * 37) % 7) - 3, tape = THX_TAPE[(id * 3) % 5], pin = id % 3 === 0;
    const day = n.at ? new Date(n.at).toLocaleDateString("zh-TW", { year:"numeric", month:"numeric", day:"numeric" }) : "";
    const name = String(n.name||"").trim() || "匿名喵友";
    return `<div class="thxNote${opt && opt.preview ? " pv" : ""}" data-id="${id}" style="--nb:${c[0]};--ns:${c[1]};--rot:${opt && opt.preview ? 0 : rot}deg">
      ${pin ? `<span class="thxPin">${icon("pin")}</span>` : `<span class="thxTape" style="--tp:${tape}"></span>`}
      <div class="thxWho"><span class="thxPaw">${icon("bigpaw")}</span><b>${esc(name)}</b></div>
      ${String(n.wish||"").trim() ? `<div class="thxWish">「${esc(String(n.wish).trim())}」</div>` : ""}
      ${String(n.reply||"").trim() ? `<div class="thxReply"><span class="thxCat">${sprite("orange","happy")}</span><span>${esc(String(n.reply).trim())}</span></div>` : ""}
      ${day && !(opt && opt.noDay) ? `<div class="thxDay">${esc(day)}</div>` : ""}
      ${opt && opt.admin ? `<div class="thxAdm"><button class="btn sub" data-te="${id}">修改</button><button class="btn sub" data-td="${id}">撕掉</button></div>` : ""}
    </div>`;
  }
  function thxForm(n, keys){
    const L = { name:["名字（空白＝匿名喵友）",12], wish:["想說的話（祝福）",30], reply:["我們的感謝語",30], code:["便利貼券碼",12], memo:["小備註（只有你看得到）",20] };
    return (keys || ["name","wish","reply"]).map(k => `<label class="thxF"><span>${L[k][0]}</span><input data-tf="${k}" data-max="${L[k][1]}" value="${esc((n&&n[k])||"")}" autocomplete="off"${k==="code" ? ` autocapitalize="characters" spellcheck="false"` : ""}><i data-tc="${k}">0/${L[k][1]}</i></label>`).join("");
  }
  function thxBindForm(box, onChange){
    const read = () => { const o = {}; box.querySelectorAll("[data-tf]").forEach(i => o[i.dataset.tf] = i.value); return o; };
    const upd = () => { let ok = true;
      box.querySelectorAll("[data-tf]").forEach(i => { const n = thxLen(i.value), m = +i.dataset.max, c = box.querySelector(`[data-tc="${i.dataset.tf}"]`); if(c){ c.textContent = n + "/" + m; c.classList.toggle("over", n > m); } if(n > m) ok = false; });
      onChange(read(), ok); };
    box.querySelectorAll("[data-tf]").forEach(i => { i.addEventListener("input", upd); i.addEventListener("change", upd); i.addEventListener("keyup", upd); });
    upd(); return { read, upd };
  }
  const thxColPick = cur => `<div class="thxCols">${THX_COL.map((c, i) => `<button class="thxCol${i===cur ? " on" : ""}" data-col="${i}" style="--nb:${c[0]};--ns:${c[1]}" aria-label="顏色 ${i+1}"></button>`).join("")}</div>`;
  const thxErr = (r, e) => { const m = String((e && (e.message||e)) || ""), k = r && r.error;
    if(k === "too_long") return "字太多了，名字最多 12 字、想說的話最多 30 字";
    if(k === "too_many") return "走廊貼滿了，請跟站長說一聲"; if(k === "not_found") return "這張已經不在了";
    if(k === "bad_code") return "券碼不對，再確認一下（不分大小寫）"; if(k === "used") return "這張券已經用過了，或是正在等站長看（可以在「我的便利貼」看狀態）";
    if(k === "slow") return "試太多次了，休息一下再試"; if(k === "bad_color") return "顏色選錯了，再選一次"; if(/not_owner/.test(m)) return "只有站長可以用";
    if(/thanks|function|404|allow/i.test(m)) return "伺服器還沒有這個功能，等站長更新一下"; return "連線有點問題，等一下再試"; };
  const PAY_IC = {   // 贊助的兩個選項小圖示（自己畫的線條圖）
    globe: `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="#5a3b2e" stroke-width="1.8"><circle cx="12" cy="12" r="10" fill="#d6e9ff"/><ellipse cx="12" cy="12" rx="4.3" ry="10"/><path d="M2 12h20M4 6.5h16M4 17.5h16"/></svg>`,
    home: `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="#5a3b2e" stroke-width="1.8" stroke-linejoin="round"><path d="M3 11 12 3l9 8" /><path d="M5.5 9.5V21h13V9.5" fill="#ffe1e8"/><path d="M10 21v-6h4v6" fill="#fff6d6"/><path d="M12 13.2c-1.6-1.4-3-.2-2 1 .6.7 2 1.6 2 1.6s1.4-.9 2-1.6c1-1.2-.4-2.4-2-1z" fill="#f28ba3" stroke="none"/></svg>` };
  const THX_ST = { wait:["等站長看","wait"], ok:["貼上走廊了","ok"], no:["沒有通過，券可以再用一次","no"] };

  // 遊戲頁最前面的「感謝走廊」卡片：小小的 3D 走廊畫（像素風），自己的貓站在走廊口
  let thxFrom = "settings";
  // 卡片圖的款式（站長挑選中）：a 走廊遠景、b 夜晚燈串、c 軟木板特寫、d 走廊門口、e 愛心便利貼牆
  const THX_ART = "a";
  const thxArtPick = () => { try{ if(window.__mock && localStorage.getItem("mw_thxArt")) return localStorage.getItem("mw_thxArt"); }catch(e){} return THX_ART; };
  const thxSV = (inner, bg) => `<svg class="thxArt" viewBox="0 0 120 64" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true"><rect width="120" height="64" fill="${bg||"#2b1d16"}"/>${inner}</svg>`;
  const thxST = (x, y, t, sz, col, ls) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${sz}" fill="${col}" font-family="Cubic11,monospace" letter-spacing="${ls||.6}">${t}</text>`;
  const NOTES = [["4,15 15,19 15,29 4,27","#ead9ff",0],["5,33 15,34 15,44 5,46","#d4f2dd",1],["19,21 26,23 26,30 19,29","#fff3a8",2],["19,34 26,34 26,40 19,41","#ffd6e3",0],["30,24 34,25 34,30 30,30","#d6e9ff",1],
    ["116,15 105,19 105,29 116,27","#d4f2dd",2],["115,33 105,34 105,44 115,46","#ffd6e3",0],["101,21 94,23 94,30 101,29","#d6e9ff",1],["101,34 94,34 94,40 101,41","#fff3a8",2],["90,24 86,25 86,30 90,30","#ead9ff",0]];
  const notesSvg = (op) => NOTES.map(n => `<polygon class="thxNt n${n[2]}" points="${n[0]}" fill="${n[1]}" stroke="rgba(90,59,46,.35)" stroke-width=".5"${op ? ` opacity="${op}"` : ""}/>`).join("");
  const THX_ARTS = {
    b: () => thxSV(`<polygon points="0,0 120,0 80,22 40,22" fill="#3a3560"/>
      <polygon points="0,64 120,64 80,40 40,40" fill="#7a5040"/><g stroke="#5a3628" stroke-width=".8" opacity=".6"><line x1="60" y1="40" x2="60" y2="64"/><line x1="50" y1="40" x2="36" y2="64"/><line x1="70" y1="40" x2="84" y2="64"/></g>
      <polygon points="0,0 40,22 40,40 0,64" fill="#4b4478"/><polygon points="120,0 80,22 80,40 120,64" fill="#433d6c"/>
      <rect x="40" y="22" width="40" height="18" fill="#2e2a4e"/><circle cx="60" cy="31" r="6" fill="#fff3a8"/><circle cx="62.5" cy="29.5" r="5" fill="#2e2a4e"/>
      <g fill="#fff9d8"><rect x="47" y="26" width="1" height="1" class="thxTw"/><rect x="72" y="27" width="1" height="1" class="thxTw d1"/><rect x="69" y="35" width="1" height="1" class="thxTw d2"/></g>
      ${notesSvg()}
      <polyline points="0,4 8,9 16,9 24,14 32,15 40,20" fill="none" stroke="#2b2440" stroke-width=".6"/><polyline points="120,4 112,9 104,9 96,14 88,15 80,20" fill="none" stroke="#2b2440" stroke-width=".6"/>
      ${[[4,7,"#ffd36b"],[12,10,"#f6a5b8"],[20,12,"#9fd4f0"],[28,15,"#b5e3a8"],[36,18,"#ffd36b"],[116,7,"#f6a5b8"],[108,10,"#9fd4f0"],[100,12,"#ffd36b"],[92,15,"#c9b1f0"],[84,18,"#f6a5b8"]].map((l,i)=>`<rect class="thxBulb d${i%3}" x="${l[0]-1}" y="${l[1]-1}" width="2" height="2" fill="${l[2]}"/>`).join("")}
      <rect x="37" y="7" width="46" height="9" fill="#2b2440" stroke="#f6a5b8" stroke-width="1"/>${thxST(60,14.2,"感謝走廊",6.2,"#ffd6e3")}`, "#1e1a33"),
    c: () => thxSV(`<rect width="120" height="64" fill="#f3e2c4"/><rect y="52" width="120" height="12" fill="#c99a6b"/><rect y="51" width="120" height="2" fill="#8a5a3a"/>
      <rect x="9" y="4" width="102" height="46" fill="#8a5a3a"/><rect x="12" y="7" width="96" height="40" fill="#c99a6b"/>
      <g fill="#7a4a2a" opacity=".35">${Array.from({length:40},(_,i)=>`<rect x="${14+(i*23)%92}" y="${9+(i*17)%36}" width="1" height="1"/>`).join("")}</g>
      <rect x="40" y="2" width="40" height="9" fill="#fff6d6" stroke="#5a3b2e" stroke-width="1"/>${thxST(60,8.8,"THANK YOU",5,"#c46a4a",.8)}
      ${[[16,13,"#fff3a8",-6],[31,11,"#ffd6e3",5],[84,12,"#d4f2dd",-4],[98,14,"#ead9ff",6],[17,30,"#d6e9ff",4],[93,30,"#fff3a8",-5],[32,29,"#d4f2dd",-3],[78,29,"#ffd6e3",3]].map((n,i)=>`<g class="thxNt n${i%3}" transform="rotate(${n[3]} ${n[0]+6} ${n[1]+6})"><rect x="${n[0]}" y="${n[1]}" width="12" height="12" fill="${n[2]}" stroke="rgba(90,59,46,.35)" stroke-width=".5"/><rect x="${n[0]+2}" y="${n[1]+4}" width="8" height="1" fill="rgba(90,59,46,.35)"/><rect x="${n[0]+2}" y="${n[1]+7}" width="6" height="1" fill="rgba(90,59,46,.35)"/><rect x="${n[0]+5}" y="${n[1]-1}" width="2" height="2" fill="${["#e2574c","#6fb7e8","#ffd36b"][i%3]}"/></g>`).join("")}
      <g transform="translate(51 16)"><path d="M2 0h5v1h2v-1h5v1h1v1h1v5h-1v1h-1v1h-1v1h-1v1h-1v1h-1v1h-2v1h-1v-1h-2v-1h-1v-1h-1v-1h-1v-1h-1v-1h-1v-1h-1v-5h1v-1h1z" fill="#f2a6bd" class="thxBeat" style="transform-box:fill-box;transform-origin:50% 50%"/><rect x="3" y="2" width="2" height="2" fill="#fff"/></g>`, "#f3e2c4"),
    d: () => thxSV(`<rect width="120" height="64" fill="#e9d6b6"/>
      <g fill="#d8bf98">${Array.from({length:24},(_,i)=>`<rect x="${(i%6)*20+((i/6|0)%2?10:0)}" y="${(i/6|0)*8+2}" width="18" height="6"/>`).join("")}</g>
      <rect y="54" width="120" height="10" fill="#b9784a"/><rect y="53" width="120" height="2" fill="#8a5a3a"/>
      <path d="M40 54V26q0-14 20-14t20 14v28z" fill="#5a3b2e"/><path d="M43 54V27q0-12 17-12t17 12v27z" fill="#2b1d16"/>
      <polygon points="45,54 75,54 66,38 54,38" fill="#9a663f"/><polygon points="45,22 54,30 54,38 45,46" fill="#a8714a"/><polygon points="75,22 66,30 66,38 75,46" fill="#9a663f"/>
      <rect x="54" y="30" width="12" height="8" fill="#c99a6b"/>
      <g class="thxNt n1"><rect x="46" y="31" width="4" height="4" fill="#fff3a8"/></g><g class="thxNt n2"><rect x="70" y="30" width="4" height="4" fill="#ffd6e3"/></g><rect x="48" y="38" width="3" height="3" fill="#d4f2dd"/><rect x="69" y="38" width="3" height="3" fill="#d6e9ff"/>
      <rect x="36" y="3" width="48" height="8" fill="#3a2a40" stroke="#5a3b2e" stroke-width="1"/><g class="thxNeon">${thxST(60,9.4,"THANK YOU",5.4,"#ff8fb3",1)}</g>
      <rect x="47" y="55" width="26" height="4" fill="#e2574c"/><rect x="49" y="56" width="22" height="2" fill="#f2a6bd"/>
      <rect x="22" y="46" width="10" height="8" fill="#c46a4a"/><rect x="21" y="45" width="12" height="2" fill="#a8553a"/><g fill="#6fbf73"><rect x="24" y="37" width="2" height="8"/><rect x="21" y="39" width="3" height="2"/><rect x="26" y="40" width="4" height="2"/><rect x="27" y="35" width="2" height="5"/></g>
      <rect x="88" y="46" width="10" height="8" fill="#c46a4a"/><rect x="87" y="45" width="12" height="2" fill="#a8553a"/><g fill="#6fbf73"><rect x="92" y="36" width="2" height="9"/><rect x="89" y="38" width="3" height="2"/><rect x="94" y="40" width="3" height="2"/></g><rect x="92" y="34" width="2" height="2" fill="#f6a5b8"/>`, "#e9d6b6"),
    e: () => { const H = ["..XX...XX..",".XXXX.XXXX.","XXXXXXXXXXX","XXXXXXXXXXX",".XXXXXXXXX.","..XXXXXXX..","...XXXXX...","....XXX....",".....X....."]; const C = ["#fff3a8","#ffd6e3","#d4f2dd","#d6e9ff","#ead9ff","#f6a5b8"];
      let r = ""; H.forEach((row, y) => [...row].forEach((ch, x) => { if(ch === "X"){ const k = (x*7 + y*3) % 6; r += `<rect class="thxHc d${(x+y)%3}" x="${27+x*6}" y="${4+y*5.4}" width="5.2" height="4.8" fill="${C[k]}" stroke="rgba(90,59,46,.3)" stroke-width=".4"/>`; } }));
      return thxSV(`<g fill="#7a4a2a" opacity=".3">${Array.from({length:50},(_,i)=>`<rect x="${(i*29)%120}" y="${(i*13)%64}" width="1" height="1"/>`).join("")}</g>${r}
        <rect x="11" y="40" width="13" height="12" fill="#fff6d6" transform="rotate(-8 17 46)" stroke="rgba(90,59,46,.35)" stroke-width=".5"/><rect x="96" y="40" width="13" height="12" fill="#fff6d6" transform="rotate(7 102 46)" stroke="rgba(90,59,46,.35)" stroke-width=".5"/>
        ${thxST(17.5,48.5,"謝",6,"#c46a4a")}${thxST(102.5,48.5,"謝",6,"#c46a4a")}`, "#c99a6b"); }
  };
  function thxCardArt(){ const k = thxArtPick(); if(THX_ARTS[k]) return THX_ARTS[k]();
    const N = [ // 牆上的便利貼（左牆、右牆，越裡面越小）
      ["4,15 15,19 15,29 4,27","#ead9ff",0],["5,33 15,34 15,44 5,46","#d4f2dd",1],["19,21 26,23 26,30 19,29","#fff3a8",2],["19,34 26,34 26,40 19,41","#ffd6e3",0],["30,24 34,25 34,30 30,30","#d6e9ff",1],
      ["116,15 105,19 105,29 116,27","#d4f2dd",2],["115,33 105,34 105,44 115,46","#ffd6e3",0],["101,21 94,23 94,30 101,29","#d6e9ff",1],["101,34 94,34 94,40 101,41","#fff3a8",2],["90,24 86,25 86,30 90,30","#ead9ff",0]];
    const G = "#e8b84a", GD = "#a8741e", GL = "#fff0b8";   // 金色點綴
    const spark = (x, y, d) => `<g class="thxTw d${d}" fill="${GL}"><rect x="${x}" y="${y-1}" width="1" height="3"/><rect x="${x-1}" y="${y}" width="3" height="1"/></g>`;
    const post = (x, y, h) => `<rect x="${x}" y="${y}" width="1.6" height="${h}" fill="${G}"/><rect x="${x+1}" y="${y}" width=".6" height="${h}" fill="${GD}"/><rect x="${x-.6}" y="${y-1.6}" width="2.8" height="2" fill="${GL}"/><rect x="${x-1}" y="${y+h-1}" width="3.6" height="1.4" fill="${GD}"/>`;
    return `<svg class="thxArt" viewBox="0 0 120 64" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true">
      <defs><linearGradient id="thxCone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6cc" stop-opacity=".75"/><stop offset="1" stop-color="#fff6cc" stop-opacity="0"/></linearGradient></defs>
      <rect width="120" height="64" fill="#2b1d16"/>
      <polygon points="0,0 120,0 80,22 40,22" fill="#f3e2c4"/><polygon points="0,0 120,0 116,2 4,2" fill="#e9d6b6"/>
      <polygon points="0,1 120,1 119,2 1,2" fill="${G}" opacity=".8"/>
      <polygon points="0,64 120,64 80,40 40,40" fill="#b9784a"/>
      <g stroke="#8a5434" stroke-width=".8" opacity=".55"><line x1="44" y1="40" x2="12" y2="64"/><line x1="76" y1="40" x2="108" y2="64"/></g>
      <polygon points="53,40 67,40 86,64 34,64" fill="#b8323f"/><polygon points="54.5,40 65.5,40 82,64 38,64" fill="#d24a55"/>
      <g stroke="${G}" stroke-width=".7"><line x1="54.5" y1="40" x2="38" y2="64"/><line x1="65.5" y1="40" x2="82" y2="64"/></g>
      <g fill="#b8323f" opacity=".7"><rect x="59" y="44" width="2" height="1"/><rect x="58.5" y="50" width="3" height="1"/><rect x="58" y="57" width="4" height="1.4"/></g>
      <polygon points="0,0 40,22 40,40 0,64" fill="#c99a6b"/><polygon points="120,0 80,22 80,40 120,64" fill="#b88a5e"/>
      <polygon points="0,52 40,37 40,40 0,64" fill="#a8714a"/><polygon points="120,52 80,37 80,40 120,64" fill="#9a663f"/>
      <polygon points="0,51 40,36.6 40,37.2 0,52" fill="${G}"/><polygon points="120,51 80,36.6 80,37.2 120,52" fill="${GD}"/>
      <g fill="#7a4a2a" opacity=".35"><rect x="7" y="9" width="1" height="1"/><rect x="22" y="16" width="1" height="1"/><rect x="12" y="38" width="1" height="1"/><rect x="31" y="33" width="1" height="1"/><rect x="110" y="9" width="1" height="1"/><rect x="97" y="16" width="1" height="1"/><rect x="108" y="38" width="1" height="1"/><rect x="88" y="33" width="1" height="1"/></g>
      <rect x="40" y="22" width="40" height="18" fill="#a8714a"/>
      <rect class="thxGlow" x="48" y="23.5" width="24" height="15" fill="#ffd6e3"/>
      <rect x="50" y="25" width="20" height="12" fill="${G}"/><rect x="51" y="26" width="18" height="10" fill="#fff6d6"/><rect x="50" y="36" width="20" height="1" fill="${GD}"/>
      <path class="thxBeat" style="transform-box:fill-box;transform-origin:50% 50%" d="M57 28h2v1h2v-1h2v1h1v2h-1v1h-1v1h-1v1h-2v-1h-1v-1h-1v-1h-1v-2h1z" fill="#e2574c"/><rect x="57" y="29" width="1" height="1" fill="#fff"/>
      ${N.map((n, i) => `<polygon class="thxNt n${n[2]}" points="${n[0]}" fill="${n[1]}" stroke="rgba(90,59,46,.35)" stroke-width=".5"/>`).join("")}
      <polygon class="thxCone" points="52,11 68,11 90,46 30,46" fill="url(#thxCone)"/>
      <ellipse class="thxLamp" cx="60" cy="18.5" rx="5" ry="1.3" fill="#fff9d8" opacity=".9"/>
      <path d="M44 50q-5 4 -10 3" fill="none" stroke="#b8323f" stroke-width="1.4"/><path d="M76 50q5 4 10 3" fill="none" stroke="#b8323f" stroke-width="1.4"/>
      ${post(43.2, 46, 7)}${post(32.4, 50, 11)}${post(75.2, 46, 7)}${post(86, 50, 11)}
      <line x1="42" y1="2" x2="42" y2="6" stroke="${GD}"/><line x1="78" y1="2" x2="78" y2="6" stroke="${GD}"/>
      <rect x="35.5" y="5.5" width="49" height="11" fill="${G}"/><rect x="36.5" y="6.5" width="47" height="9" fill="#fff6d6"/><rect x="35.5" y="15.5" width="49" height="1" fill="${GD}"/>
      <rect x="34.5" y="4.5" width="2" height="2" fill="${GL}"/><rect x="83.5" y="4.5" width="2" height="2" fill="${GL}"/><rect x="34.5" y="15.5" width="2" height="2" fill="${GD}"/><rect x="83.5" y="15.5" width="2" height="2" fill="${GD}"/>
      <text x="60" y="13.6" text-anchor="middle" font-size="6.2" fill="#5a3b2e" font-family="Cubic11,monospace" letter-spacing=".6">感謝走廊</text>
      <g fill="${G}"><rect x="38.5" y="10" width="1.4" height="1.4"/><rect x="80.1" y="10" width="1.4" height="1.4"/></g>
      ${spark(10, 8, 0)}${spark(27, 12, 1)}${spark(98, 7, 2)}${spark(110, 20, 0)}${spark(20, 44, 2)}${spark(102, 46, 1)}
    </svg>`;
  }
  function thxCard(){ let n = 0; try{ n = +localStorage.getItem("mw_thxN") || 0; }catch(e){}
    return `<button class="gcard gWide" id="gThx"><span class="thxShine"></span><i class="thxCo c1"></i><i class="thxCo c2"></i><i class="thxCo c3"></i><i class="thxCo c4"></i><span class="thxCw"><span class="thxCa">${thxCardArt()}<span class="thxCcat">${sprite(me.cat||"orange","wave")}</span><i class="thxHt h1"></i><i class="thxHt h2"></i><i class="thxHt h3"></i></span>
      <span class="thxCt"><span class="thxCtag"><i class="thxCtS"></i>特別感謝<i class="thxCtS"></i></span><b class="gn">感謝走廊</b><span class="gd">貼滿喵友們的祝福便利貼，往裡面走走看</span>${n ? `<span class="thxCn">${n} 張便利貼</span>` : ""}</span></span></button>`; }
  // 3D 走廊的尺寸（場景座標，眼睛在原點）
  const HL = { HW:150, CY:-175, FY:165, SEG:120, BAY:200, NW:110, NH:116, FAR:2300 };
  async function viewThanks(v){
    const from = thxFrom; thxFrom = "settings";
    v.innerHTML = `<div class="gtop"><button class="btn sub" id="bBack">◀ ${from === "games" ? "回遊戲" : "回設定"}</button><span class="gname">感謝走廊</span>${isAdmin ? `<button class="btn sub thxAdmB" id="thxAdm">管理<i id="thxPend"></i></button>` : ""}</div>
      <div class="thxHall" id="thxHall"><div class="thxCam"><div class="thxWorld" id="thxW"></div></div>
        <div class="thxFog"></div>
        <div class="thxHud"><span id="thxCnt">讀取中…</span></div>
        <div class="thxBar"><i id="thxBarI"></i></div>
        <div class="thxHint" id="thxHint"><span class="thxHA">▲</span>往上滑，往前走</div>
        <div class="thxMe" id="thxMe">${sprite(me.cat||"orange","normal")}</div></div>
      <button class="thxPayB" id="thxPay"><span class="thxPayC">${sprite(me.cat||"orange","love")}</span><span class="thxPayT"><b>贊助喵的小窩</b><i>為什麼需要贊助？點進來看看</i></span><span class="thxPayA">▶</span></button>
      <div class="thxBtns"><button class="btn sub" id="thxRed">${icon("memo")} 用便利貼券</button><button class="btn sub" id="thxMine" hidden>我的便利貼</button></div>
      <div class="thxSmall">贊助喵的小窩之後，站長會給你一張「便利貼券」，就能寫一張便利貼貼在這條走廊上。不記金額、也不排名，謝謝每一位喵友。</div>
      <div class="thxSmall">便利貼券會寄到你贊助時填的信箱，沒收到的話記得看看垃圾郵件匣。</div>`;
    $("bBack").addEventListener("click", () => go(from));
    const hall = $("thxHall"), W = $("thxW");
    let fogEl = hall.querySelector(".thxFog"), endZ0 = 0, list = [], items = [], cam = 0, vel = 0, maxZ = 0, raf = 0, alive = true, endEl = null;
    const gone = () => !alive || !document.body.contains(hall);
    // ---- 建場景 ----
    const seg = (cls, tf, w, h) => { const d = document.createElement("div"); d.className = "thxS " + cls; d.style.cssText = `width:${w}px;height:${h}px;transform:${tf}`; return d; };
    // iPhone／iPad／Safari 的 CSS 3D 會畫不出側面的牆（12/8 站長回報），改用畫布自己算透視（use2d）；其他瀏覽器照舊用 CSS 3D
    const UA = navigator.userAgent || "";
    const use2d = /iP(hone|ad|od)/.test(UA) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) || (/Safari/.test(UA) && !/Chrome|Chromium|CriOS|Edg|Android|Firefox|FxiOS/.test(UA)) || store.get("mw_thx2d") === "1";
    let cv = null, cx2 = null, tex = null, notes2 = [], dpr = 1;
    if(use2d){ hall.querySelector(".thxCam").innerHTML = `<canvas class="thxCv" id="thxCv"></canvas>`; cv = $("thxCv"); cx2 = cv.getContext("2d"); }
    function build(){
      if(use2d) return build2d();
      W.innerHTML = ""; items = [];
      const L = list.slice().reverse(), nBay = Math.ceil(L.length / 4);
      const lastZ = 40 + Math.max(0, nBay - 1) * HL.BAY + 120;
      const endZ = lastZ + 260; endZ0 = endZ; maxZ = Math.max(0, endZ - 420);   // 眼睛在 z=+300（perspective），所以 z 0 的東西其實在前面 300
      const WH = HL.FY - HL.CY;
      for(let z0 = -460; z0 < endZ; z0 += HL.SEG){ const len = Math.min(HL.SEG, endZ - z0);
        items.push({ z: z0, zn: z0, z2: z0 + len, els: [
          seg("fl", `translate3d(${-HL.HW}px,${HL.FY}px,${-(z0+len)}px) rotateX(90deg)`, HL.HW*2, len + 2),
          seg("cl", `translate3d(${-HL.HW}px,${HL.CY}px,${-z0}px) rotateX(-90deg)`, HL.HW*2, len + 2),
          seg("wl", `translate3d(${-HL.HW}px,${HL.CY}px,${-z0}px) rotateY(90deg)`, len + 2, WH),
          seg("wr", `translate3d(${HL.HW}px,${HL.CY}px,${-(z0+len)}px) rotateY(-90deg)`, len + 2, WH) ] });   /* 每段多 2px 疊在一起，接縫才不會有黑線 */
      }
      // 入口的布條
      const ban = document.createElement("div"); ban.className = "thxS thxBan"; ban.style.transform = `translate3d(-120px,${HL.CY + 34}px,20px)`;
      ban.innerHTML = `<b>感謝走廊</b><i>THANK YOU</i>`; items.push({ z:-20, z2:-20, els:[ban] });
      // 盡頭的牆
      endEl = document.createElement("div"); endEl.className = "thxS thxEnd"; endEl.style.cssText = `width:${HL.HW*2}px;height:${WH}px;transform:translate3d(${-HL.HW}px,${HL.CY}px,${-endZ}px)`;
      endEl.innerHTML = L.length ? `<div class="thxEndIn"><span>${sprite("calico","love")}</span><b>走到盡頭了</b><i>謝謝你們讓小窩繼續營業</i></div>`
        : `<div class="thxEndIn"><span>${sprite("pj","sleep")}</span><b>還沒有便利貼</b><i>第一張會是誰呢？</i></div>`;
      items.push({ z: endZ, z2: endZ, els:[endEl], end:true });
      // 便利貼：一格 4 張（左上、右上、左下、右下），左右錯開
      L.forEach((n, i) => { const bay = Math.floor(i / 4), k = i % 4, right = k % 2 === 1, low = k >= 2;
        const z = 40 + bay * HL.BAY + (right ? HL.BAY/2 : 0) + (low ? 26 : 0), y = low ? -28 : -152;
        const d = document.createElement("div"); d.className = "thxS thxN3"; d.dataset.id = n.id;
        d.style.cssText = `width:${HL.NW}px;height:${HL.NH}px;transform:` + (right
          ? `translate3d(${HL.HW-2}px,${y}px,${-(z + HL.NW/2)}px) rotateY(-90deg)`
          : `translate3d(${-HL.HW+2}px,${y}px,${-(z - HL.NW/2)}px) rotateY(90deg)`);
        d._n = n; items.push({ z, zn: z - HL.NW/2, z2: z, els:[d], note:n, idx:i });
      });
      items.forEach(it => it.els.forEach(e => { e.style.display = "none"; W.appendChild(e); }));
      cam = Math.min(cam, maxZ); paint();
      $("thxCnt").textContent = L.length ? `共 ${L.length} 張便利貼` : "還沒有便利貼";
    }
    function fill(d){ if(d._f) return; d._f = 1; const n = d._n, c = THX_COL[thxCi(n)], id = +n.id || 0;
      d.style.setProperty("--nb", c[0]); d.style.setProperty("--ns", c[1]);
      d.innerHTML = `<div class="thxN3i" style="--rot:${((id * 37) % 7) - 3}deg">${id % 3 === 0 ? `<span class="thxPin">${icon("pin")}</span>` : `<span class="thxTape" style="--tp:${THX_TAPE[(id*3)%5]}"></span>`}
        <b>${esc(String(n.name||"").trim() || "匿名喵友")}</b>${String(n.wish||"").trim() ? `<p>${esc(String(n.wish).trim())}</p>` : ""}${String(n.reply||"").trim() ? `<span class="thxN3c">${sprite("orange","happy")}</span>` : ""}</div>`; }
    function paint(){ raf = 0; if(gone()) return;
      if(use2d) return paint2d();
      W.style.transform = `translateZ(${cam}px)`; if(fogEl && endEl) fogEl.style.opacity = Math.max(0.15, Math.min(1, (items.length ? (endZ0 - cam - 300) / 1200 : 1))).toFixed(2);
      let first = -1;
      for(const it of items){ const d1 = it.z - cam, d2 = it.z2 - cam, show = (it.zn != null ? it.zn : it.z) - cam > -280 && d1 < HL.FAR + (it.end ? 400 : 0);   /* iPhone（Safari）遇到跨過眼睛的平面會整塊不畫：只畫整塊都在眼睛前面的（牆、地板切成 120 一段） */
        for(const e of it.els){ if(show){ if(e.style.display) e.style.display = ""; if(it.note){ fill(e); e.style.opacity = d1 > 1500 ? Math.max(0, 1 - (d1 - 1500) / (HL.FAR - 1500)).toFixed(2) : ""; } }
          else if(!e.style.display) e.style.display = "none"; }
        if(it.note && first < 0 && d1 > -150) first = it.idx; }
      const tot = list.length; if(tot){ const p = maxZ ? cam / maxZ : 1; $("thxBarI").style.height = Math.round(8 + p * 92) + "%";
        $("thxCnt").textContent = cam < 30 ? `共 ${tot} 張便利貼` : `第 ${Math.min(tot, (first < 0 ? tot - 1 : first) + 1)} 張 / 共 ${tot} 張`; } }
    // ---- 畫布版（iPhone）：自己把 3D 位置換算成畫面位置；牆和便利貼一條一條直的畫（直立的平面每一條的遠近都一樣，所以透視是對的） ----
    let lastZ2 = 0, endZ2 = 0;
    function mkTex(w, h, draw){ const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); return c; }
    function wrapTxt(g, t, maxW, maxL){ const out = []; let line = ""; for(const ch of [...t]){ if(g.measureText(line + ch).width > maxW && line){ out.push(line); line = ch; if(out.length >= maxL) break; } else line += ch; } if(out.length < maxL && line) out.push(line); return out; }
    function noteTex(n){ const S = 2, w = HL.NW * S, h = HL.NH * S, c = THX_COL[thxCi(n)], id = +n.id || 0;
      return mkTex(w, h, (g) => { g.fillStyle = c[1]; g.fillRect(4, 8, w - 4, h - 8); g.fillStyle = c[0]; g.fillRect(0, 4, w - 6, h - 10);
        g.fillStyle = THX_TAPE[(id * 3) % 5]; g.globalAlpha = .85; g.fillRect(w / 2 - 46, 0, 92, 24); g.globalAlpha = 1;
        g.fillStyle = "#4a3326"; g.font = `${28}px Cubic11, sans-serif`; g.textBaseline = "top";
        const nm = String(n.name || "").trim() || "匿名喵友"; g.fillText(wrapTxt(g, nm, w - 34, 1)[0] || "", 16, 36);
        g.fillStyle = "#5a3b2e"; g.font = `${22}px Cubic11, sans-serif`;
        wrapTxt(g, String(n.wish || "").trim(), w - 34, 4).forEach((l, i) => g.fillText(l, 16, 78 + i * 30));
        if(String(n.reply || "").trim()){ g.fillStyle = "#f28ba3"; g.fillRect(w - 34, h - 36, 8, 6); g.fillRect(w - 24, h - 36, 8, 6); g.fillRect(w - 36, h - 32, 22, 8); g.fillRect(w - 32, h - 24, 14, 6); g.fillRect(w - 28, h - 18, 6, 4); } }); }
    function wallTex(){ const WH = HL.FY - HL.CY; return mkTex(200, WH, (g, w, h) => { g.fillStyle = "#c99a6b"; g.fillRect(0, 0, w, h);
      g.fillStyle = "rgba(120,72,36,.35)"; for(let y = 4; y < h - 78; y += 9) for(let x = 4; x < w; x += 9) g.fillRect(x, y, 2, 2);
      g.fillStyle = "#e9d6b6"; g.fillRect(0, 0, w, 12); g.fillStyle = "#8a5a3a"; g.fillRect(0, 12, w, 6);
      g.fillStyle = "#8a5a3a"; g.fillRect(0, h - 78, w, 6); g.fillStyle = "#a8714a"; g.fillRect(0, h - 72, w, 72); g.fillStyle = "rgba(0,0,0,.12)"; g.fillRect(0, 0, 3, h); }); }
    function build2d(){
      const L = list.slice().reverse(), nBay = Math.ceil(L.length / 4);
      lastZ2 = 40 + Math.max(0, nBay - 1) * HL.BAY + 120; endZ2 = lastZ2 + 260; endZ0 = endZ2; maxZ = Math.max(0, endZ2 - 420);
      tex = tex || wallTex();
      notes2 = L.map((n, i) => { const bay = Math.floor(i / 4), k = i % 4, right = k % 2 === 1, low = k >= 2;
        const z = 40 + bay * HL.BAY + (right ? HL.BAY/2 : 0) + (low ? 26 : 0), y = low ? -28 : -152;
        return { n, i, right, y, z0: z - HL.NW / 2, z1: z + HL.NW / 2, t: null }; });
      endEl = { empty: !L.length };
      cam = Math.min(cam, maxZ); resize2d(); paint();
      $("thxCnt").textContent = L.length ? `共 ${L.length} 張便利貼` : "還沒有便利貼";
    }
    function resize2d(){ dpr = Math.min(2, window.devicePixelRatio || 1); const r = hall.getBoundingClientRect(); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); cv.style.width = r.width + "px"; cv.style.height = r.height + "px"; }
    function paint2d(){
      if(!cv || !tex) return; const Wd = cv.width / dpr, Hd = cv.height / dpr; if(!Wd) return;
      const g = cx2, F = 300, CX = Wd / 2, CY0 = Hd * 0.46, HW = HL.HW, TOP = HL.CY, BOT = HL.FY, NEAR = 24;
      const dOf = z => 300 + z - cam, sx = (x, d) => CX + x * F / d, sy = (y, d) => CY0 + y * F / d;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.imageSmoothingEnabled = false;
      g.fillStyle = "#2b1d16"; g.fillRect(0, 0, Wd, Hd);
      const dEnd = dOf(endZ2);
      // 天花板、地板（梯形）
      const quad = (pts, fill) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = fill; g.fill(); };
      quad([[sx(-HW, NEAR), sy(TOP, NEAR)], [sx(HW, NEAR), sy(TOP, NEAR)], [sx(HW, dEnd), sy(TOP, dEnd)], [sx(-HW, dEnd), sy(TOP, dEnd)]], "#f3e2c4");
      quad([[sx(-HW, NEAR), sy(BOT, NEAR)], [sx(HW, NEAR), sy(BOT, NEAR)], [sx(HW, dEnd), sy(BOT, dEnd)], [sx(-HW, dEnd), sy(BOT, dEnd)]], "#b9784a");
      g.strokeStyle = "rgba(80,40,20,.35)"; g.lineWidth = 1.5;
      for(let x = -HW + 50; x < HW; x += 50){ g.beginPath(); g.moveTo(sx(x, NEAR), sy(BOT, NEAR)); g.lineTo(sx(x, dEnd), sy(BOT, dEnd)); g.stroke(); }
      for(let z = Math.ceil((cam - 300 + NEAR) / 80) * 80; dOf(z) < dEnd; z += 80){ const d = dOf(z); if(d < NEAR) continue; g.strokeStyle = "rgba(255,220,170,.14)"; g.beginPath(); g.moveTo(sx(-HW, d), sy(BOT, d)); g.lineTo(sx(HW, d), sy(BOT, d)); g.stroke(); }
      for(let z = 60; z < endZ2; z += 200){ const d = dOf(z); if(d < NEAR + 20 || d > dEnd) continue; g.fillStyle = "rgba(255,249,216,.95)"; g.beginPath(); g.ellipse(CX, sy(TOP, d), 34 * F / d, 12 * F / d, 0, 0, Math.PI * 2); g.fill(); }
      // 兩邊的牆：螢幕上一條一條往遠處畫
      const WH = HL.FY - HL.CY;
      const wall = side => { const xNear = sx(side * HW, NEAR), xFar = sx(side * HW, dEnd), step = 2;
        for(let x = side < 0 ? Math.max(0, xNear) : Math.min(Wd, xNear); side < 0 ? x < xFar : x > xFar; x += side < 0 ? step : -step){
          const d = side * HW * F / (x - CX); if(d < NEAR || d > dEnd) continue;
          const u = ((d - 300 + cam) % 200 + 200) % 200, y0 = sy(TOP, d), y1 = sy(BOT, d);
          g.drawImage(tex, Math.floor(u), 0, 1, WH, side < 0 ? x : x - step, y0, step + .6, y1 - y0); }
        if(side > 0){ g.fillStyle = "rgba(0,0,0,.1)"; quad([[xNear, sy(TOP, NEAR)], [xFar, sy(TOP, dEnd)], [xFar, sy(BOT, dEnd)], [xNear, sy(BOT, NEAR)]], "rgba(0,0,0,.1)"); } };
      wall(-1); wall(1);
      // 盡頭的牆
      { const x0 = sx(-HW, dEnd), x1 = sx(HW, dEnd), y0 = sy(TOP, dEnd), y1 = sy(BOT, dEnd), sc = F / dEnd;
        g.drawImage(tex, 0, 0, 200, WH, x0, y0, x1 - x0, y1 - y0);
        g.fillStyle = "#fff6d6"; g.fillRect(CX - 90 * sc, y0 + 90 * sc, 180 * sc, 120 * sc); g.strokeStyle = "#5a3b2e"; g.lineWidth = Math.max(1, 4 * sc); g.strokeRect(CX - 90 * sc, y0 + 90 * sc, 180 * sc, 120 * sc);
        g.fillStyle = "#5a3b2e"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `${Math.max(6, 20 * sc)}px Cubic11, sans-serif`;
        g.fillText(endEl && endEl.empty ? "還沒有便利貼" : "走到盡頭了", CX, y0 + 135 * sc); g.font = `${Math.max(5, 12 * sc)}px Cubic11, sans-serif`; g.fillStyle = "#8a6a5a";
        g.fillText(endEl && endEl.empty ? "第一張會是誰呢？" : "謝謝你們讓小窩繼續營業", CX, y0 + 170 * sc); }
      // 便利貼：遠的先畫
      const vis = notes2.filter(o => dOf(o.z1) > NEAR + 4 && dOf(o.z0) < HL.FAR + 300).sort((a, b) => dOf(b.z0) - dOf(a.z0));
      let first = -1;
      for(const o of notes2){ if(dOf(o.z0) > NEAR + 150){ first = o.i; break; } }
      g.imageSmoothingEnabled = true;
      for(const o of vis){ if(!o.t) o.t = noteTex(o.n); const side = o.right ? 1 : -1, X = side * (HW - 2);
        const da = Math.max(NEAR, dOf(o.z0)), db = dOf(o.z1), tw = o.t.width, th = o.t.height;
        const fade = da > 1500 ? Math.max(0, 1 - (da - 1500) / (HL.FAR - 1500)) : 1; if(fade <= 0) continue; g.globalAlpha = fade;
        const xa = sx(X, da), xb = sx(X, db), n = Math.max(2, Math.ceil(Math.abs(xb - xa) / 2));
        for(let k = 0; k < n; k++){ const xs = xa + (xb - xa) * k / n, xe = xa + (xb - xa) * (k + 1) / n, d = X * F / (((xs + xe) / 2) - CX);
          const u = (d - dOf(o.z0)) / (HL.NW) * tw; if(u < 0 || u >= tw) continue;
          g.drawImage(o.t, Math.floor(u), 0, Math.max(1, Math.ceil(tw / n)), th, Math.min(xs, xe), sy(o.y, d), Math.abs(xe - xs) + .6, HL.NH * F / d); }
        { const ys = [sy(o.y, da), sy(o.y, db), sy(o.y + HL.NH, da), sy(o.y + HL.NH, db)]; o.box = [Math.min(xa, xb), Math.min(...ys), Math.max(xa, xb), Math.max(...ys), da]; } }
      g.globalAlpha = 1;
      notes2.forEach(o => { if(!vis.includes(o)) o.box = null; });
      // 入口布條
      { const d = dOf(-20); if(d > NEAR + 10){ const sc = F / d, w = 240 * sc, h = 52 * sc, x = CX - w / 2, y = sy(TOP + 34, d);
        g.fillStyle = "#5a3b2e"; g.fillRect(x + 30 * sc, y - 30 * sc, 3 * sc, 30 * sc); g.fillRect(x + w - 33 * sc, y - 30 * sc, 3 * sc, 30 * sc);
        g.fillStyle = "#8a5a3a"; g.fillRect(x - 4 * sc, y - 4 * sc, w + 8 * sc, h + 8 * sc); g.fillStyle = "#fff6d6"; g.fillRect(x, y, w, h);
        g.fillStyle = "#5a3b2e"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `${20 * sc}px Cubic11, sans-serif`; g.fillText("感謝走廊", CX, y + h * .42);
        g.fillStyle = "#c46a4a"; g.font = `${10 * sc}px Cubic11, sans-serif`; g.fillText("THANK YOU", CX, y + h * .78); } }
      if(fogEl) fogEl.style.opacity = Math.max(0.15, Math.min(1, (endZ0 - cam - 300) / 1200)).toFixed(2);
      const tot = list.length; if(tot){ const p = maxZ ? cam / maxZ : 1; $("thxBarI").style.height = Math.round(8 + p * 92) + "%";
        $("thxCnt").textContent = cam < 30 ? `共 ${tot} 張便利貼` : `第 ${Math.min(tot, (first < 0 ? tot - 1 : first) + 1)} 張 / 共 ${tot} 張`; }
    }
    if(window.__mock){ window.__thx2d = () => notes2.map(o => o.box); window.__thxHit = (x, y) => { const n = hit2d(x, y); return n ? n.name : null; }; }
    function hit2d(px, py){ const r = cv.getBoundingClientRect(), x = px - r.left, y = py - r.top; let best = null;
      for(const o of notes2){ const b = o.box; if(b && x >= b[0] && x <= b[2] && y >= b[1] - 6 && y <= b[3] + 6 && (!best || b[4] < best.box[4])) best = o; }
      return best ? best.n : null; }
    if(use2d){ let rt = 0; const ro = () => { clearTimeout(rt); rt = setTimeout(() => { if(gone() || !cv) return; resize2d(); paint(); }, 120); }; window.addEventListener("resize", ro);
      if(document.fonts && document.fonts.ready) document.fonts.ready.then(() => { notes2.forEach(o => o.t = null); if(!gone()) paint(); }); }
    const req = () => { if(!raf) raf = requestAnimationFrame(paint); };
    const moveTo = z => { const nz = Math.max(0, Math.min(maxZ, z)); if(nz === cam) return false; cam = nz; req(); return true; };
    // 慣性
    let inertia = 0, walkT = 0; const meEl = $("thxMe");
    const walking = () => { meEl.classList.add("walk"); clearTimeout(walkT); walkT = setTimeout(() => meEl.classList.remove("walk"), 260); };
    function coast(){ inertia = 0; if(gone()) return; vel *= 0.94; if(Math.abs(vel) < 0.3) return; if(moveTo(cam + vel)) walking(); else vel = 0; inertia = requestAnimationFrame(coast); }
    // 拖曳：往上滑往前走；點一下看便利貼
    let pd = null;
    hall.addEventListener("pointerdown", e => { if(e.button) return; cancelAnimationFrame(inertia); vel = 0;
      pd = { y: e.clientY, x: e.clientX, y0: e.clientY, t: performance.now(), moved: false, tgt: e.target.closest(".thxN3"), id: e.pointerId }; });
    hall.addEventListener("pointermove", e => { if(!pd || e.pointerId !== pd.id) return; const dy = e.clientY - pd.y, now = performance.now();
      if(!pd.moved && Math.abs(e.clientY - pd.y0) + Math.abs(e.clientX - pd.x) > 8){ pd.moved = true; try{ hall.setPointerCapture(e.pointerId); }catch(_){}
        const h = $("thxHint"); if(h) h.classList.add("off"); }
      if(!pd.moved) return; const dz = -dy * 1.7; if(moveTo(cam + dz)) walking();
      const dt = Math.max(8, now - pd.t); vel = vel * 0.6 + (dz / dt * 16) * 0.4; pd.y = e.clientY; pd.t = now; });
    const up = e => { if(!pd || e.pointerId !== pd.id) return; const p = pd; pd = null;
      if(!p.moved){ const n = use2d ? hit2d(p.x, p.y0) : (p.tgt && p.tgt._n);
        /* 手機點一下：放開後瀏覽器還會補一個 click，如果馬上開視窗，那個 click 會點到視窗外面的暗處把視窗關掉 → 等 click 來了再開 */
        if(n){ SFX.tap(); tapNote = n; clearTimeout(tapT); tapT = setTimeout(() => { if(tapNote){ const m = tapNote; tapNote = null; openNote(m); } }, 450); } return; }
      if(performance.now() - p.t > 90) vel = 0; inertia = requestAnimationFrame(coast); };
    let tapNote = null, tapT = 0;
    hall.addEventListener("click", () => { if(!tapNote) return; clearTimeout(tapT); const m = tapNote; tapNote = null; setTimeout(() => openNote(m), 0); });
    hall.addEventListener("pointerup", up); hall.addEventListener("pointercancel", e => { pd = null; });
    hall.addEventListener("wheel", e => { e.preventDefault(); cancelAnimationFrame(inertia); if(moveTo(cam + e.deltaY * 1.4)) walking(); const h = $("thxHint"); if(h) h.classList.add("off"); }, { passive:false });
    const onKey = e => { if(gone()){ document.removeEventListener("keydown", onKey); return; } if(e.target && /input|textarea/i.test(e.target.tagName)) return;
      if(e.key === "ArrowUp" || e.key === "ArrowDown"){ e.preventDefault(); vel = e.key === "ArrowUp" ? 22 : -22; cancelAnimationFrame(inertia); inertia = requestAnimationFrame(coast); } };
    document.addEventListener("keydown", onKey);
    // ---- 看一張便利貼 ----
    function openNote(n){ const o = modal(`<div class="thxBig">${thxNote(n, { preview:true, admin:isAdmin })}</div><button class="btn sub" id="thxBC" style="width:100%;margin-top:12px">回走廊</button>`, "thxModal");
      o.querySelector("#thxBC").addEventListener("click", () => o.remove());
      const te = o.querySelector("[data-te]"), td = o.querySelector("[data-td]");
      if(te) te.addEventListener("click", () => { o.remove(); thxEdit(n); }); if(td) td.addEventListener("click", () => { o.remove(); thxDel(n); }); }
    const load = async () => { try{ const r = await B.rpc("thanks_list"); if(gone()) return; list = Array.isArray(r) ? r : []; try{ localStorage.setItem("mw_thxN", String(list.length)); }catch(_){} build(); }
      catch(e){ if(gone()) return; list = []; build(); $("thxCnt").textContent = "讀不到便利貼：" + thxErr(null, e); } };
    // ---- 我有便利貼券 ----
    function redeem(){ let col = Math.floor(Math.random() * 5), cur = {}, ok = true;
      const o = modal(`<h3 style="text-align:center;margin:0 0 4px">寫一張便利貼</h3><div class="k" style="text-align:center;margin-bottom:8px">站長看過之後，就會貼上感謝走廊</div>
        <div class="thxEdF">${thxForm(null, ["code","name","wish"])}</div><div class="thxPvT">便利貼的顏色</div>${thxColPick(col)}
        <div class="thxPvT">預覽</div><div class="thxPv" id="thxRPv"></div><div class="thxRErr" id="thxRE"></div>
        <div class="row" style="margin-top:10px"><button class="btn sub" id="thxRC">取消</button><button class="btn" id="thxRS">送出</button></div>`, "thxModal");
      const pv = o.querySelector("#thxRPv"), sv = o.querySelector("#thxRS"), er = o.querySelector("#thxRE");
      const draw = () => { pv.innerHTML = thxNote({ id: 1, name: cur.name, wish: cur.wish, color: col }, { preview:true, noDay:true }); sv.disabled = !ok || !String(cur.code||"").trim(); };
      thxBindForm(o.querySelector(".thxEdF"), (val, good) => { cur = val; ok = good; er.textContent = ""; draw(); });
      o.querySelectorAll("[data-col]").forEach(b => b.addEventListener("click", () => { col = +b.dataset.col; o.querySelectorAll("[data-col]").forEach(x => x.classList.toggle("on", x === b)); SFX.tap(); draw(); }));
      o.querySelector("#thxRC").addEventListener("click", () => o.remove());
      sv.addEventListener("click", async () => { if(sv.disabled) return; sv.disabled = true; er.textContent = "";
        try{ const r = await B.rpc("thanks_redeem", { p_code: cur.code, p_name: cur.name, p_wish: cur.wish, p_color: col });
          if(r && r.ok){ SFX.select(); o.remove(); await loadMine(); mine(true); return; }   /* 先讀到剛送出的那張再顯示（以前顯示的是舊的清單） */
          er.textContent = thxErr(r); }
        catch(e){ er.textContent = thxErr(null, e); }
        sv.disabled = false; }); }
    // ---- 我的便利貼 ----
    let myList = [];
    async function loadMine(){ try{ const r = await B.rpc("thanks_mine"); myList = Array.isArray(r) ? r : []; }catch(e){ myList = []; }
      const b = $("thxMine"); if(b) b.hidden = !myList.length; }
    function mine(justSent){
      const o = modal(`${justSent ? `<div class="thxSent"><span>${sprite(me.cat||"orange","love")}</span><b>送出了！</b><i>站長看過之後，就會貼上感謝走廊</i></div>` : `<h3 style="text-align:center;margin:0 0 8px">我的便利貼</h3>`}
        <div class="thxMyL">${myList.map(n => `<div class="thxMy"><div class="thxMyN">${thxNote(n, { preview:true, noDay:true })}</div><span class="thxTag ${(THX_ST[n.status]||THX_ST.wait)[1]}">${(THX_ST[n.status]||THX_ST.wait)[0]}</span></div>`).join("")}</div>
        <button class="btn sub" id="thxMC" style="width:100%;margin-top:12px">好</button>`, "thxModal");
      o.querySelector("#thxMC").addEventListener("click", () => o.remove()); }
    $("thxRed").addEventListener("click", () => { SFX.tap(); redeem(); });
    $("thxPay").addEventListener("click", () => { SFX.tap(); payOpen(); });
    // ---- 贊助（update_102 pay_list）：兩個按鈕，海外喵友＝Ko-fi（網址付款），國內喵友＝之後開放 ----
    async function payOpen(){
      let L = []; try{ const r = await B.rpc("pay_list"); L = Array.isArray(r) ? r : []; }catch(e){ L = null; }
      const isOver = x => /ko-?fi/i.test(String(x.label||"")) || /ko-fi\.com/i.test(String(x.url||""));
      const over = (L || []).filter(x => isOver(x) && /^https:\/\//.test(String(x.url||""))), home = (L || []).filter(x => !isOver(x));
      const o = modal(`<div class="payHd"><span>${sprite("calico","love")}</span><div><b>贊助喵的小窩</b><i>謝謝你願意幫小窩！</i></div></div>
        <div class="payWhy"><b>小窩為什麼需要贊助？</b>
          <div class="pwI"><span>${icon("heart")}</span><p>喵的小窩是兩個學生自己做、自己顧的，沒有公司、也沒有廣告。</p></div>
          <div class="pwI"><span>${icon("star")}</span><p>為了讓大家不再卡、不用排隊，小窩搬到了自己租的主機，每個月都要付主機的錢。</p></div>
          <div class="pwI"><span>${icon("bigpaw")}</span><p>贊助會全部用在主機和維持小窩運作；不贊助也能玩全部功能，不會有要付錢才能玩的東西。</p></div></div>
        ${L === null ? `<div class="k" style="text-align:center;margin:10px 0">${esc(thxErr(null, "network"))}</div>` : ""}
        <button class="payOpt over" id="payOver"${over.length ? "" : " disabled"}><span class="payIc">${PAY_IC.globe}</span><span class="payTx"><b>海外喵友</b><i>用 Ko-fi 贊助（信用卡、PayPal）</i></span>${over.length ? `<span class="payGo">▶</span>` : `<span class="paySoon">準備中</span>`}</button>
        <button class="payOpt home" id="payHome"${home.length ? "" : " disabled"}><span class="payIc">${PAY_IC.home}</span><span class="payTx"><b>國內喵友</b><i>${home.length ? esc(home.map(x => x.label).join("、")) : "台灣的付款方式過幾天就開放"}</i></span>${home.length ? `<span class="payGo">▶</span>` : `<span class="paySoon">幾天後開放</span>`}</button>
        <div class="payKid"><span>${sprite("pj","love")}</span><p>未滿 18 歲的喵友們，想贊助的心我們收到了，但還是希望等你們長大再支持我們喔！</p></div>
        <div class="payNote">贊助完成後，站長會把「便利貼券」傳給你，就能在感謝走廊貼一張便利貼。<br>不記金額、也不排名，多少都是心意。</div>
        <div class="payNote payWait">站長不一定隨時在線，便利貼券會寄到你贊助時填的信箱，可能要等一下下；沒看到的話，記得看看垃圾郵件匣。<br>想讓站長知道你是誰，可以在贊助留言寫上你在小窩的暱稱。</div>
        <button class="btn sub" id="payX" style="width:100%;margin-top:10px">先不要</button>`, "thxModal payModal");
      o.querySelector("#payX").addEventListener("click", () => o.remove());
      o.querySelector("#payHome").addEventListener("click", () => { SFX.tap(); if(!home.length){ toast("國內的付款方式過幾天就開放，再等等喔"); return; } payList(home, "國內喵友"); });
      o.querySelector("#payOver").addEventListener("click", () => { SFX.tap(); if(!over.length){ toast("海外的付款方式還在準備中"); return; } payList(over, "海外喵友"); });
      function payList(items, title){
        const box = o.querySelector(".cmBox");
        box.innerHTML = `<div class="payHd"><span>${sprite(me.cat||"orange","happy")}</span><div><b>${esc(title)}</b><i>點下面的按鈕，會打開付款頁</i></div></div>
          ${items.map(x => `<div class="payItem"><b>${esc(x.label)}</b>${x.note ? `<i>${esc(x.note)}</i>` : ""}${/^https:\/\//.test(String(x.url||"")) ? `<a class="btn payLink" href="${esc(x.url)}" target="_blank" rel="noopener">打開付款頁 ▶</a>` : `<div class="k">請用另一支手機掃描（QR code 畫面準備中）</div>`}</div>`).join("")}
          <div class="payNote">付款時可以在留言寫上你在小窩的暱稱，站長比較好找到你、傳便利貼券給你。</div>
          <div class="row" style="margin-top:10px"><button class="btn sub" id="payB">◀ 回上一步</button><button class="btn sub" id="payX2">關掉</button></div>`;
        box.querySelector("#payX2").addEventListener("click", () => o.remove());
        box.querySelector("#payB").addEventListener("click", () => { o.remove(); payOpen(); });
        box.querySelectorAll(".payLink").forEach(a => a.addEventListener("click", () => SFX.select()));
      }
    }
    $("thxMine").addEventListener("click", async () => { SFX.tap(); await loadMine(); mine(false); });
    // ---- 站長：修改、撕掉 ----
    function thxEdit(n){ if(!n) return; let col = thxCi(n);
      const o = modal(`<h3 style="text-align:center">修改便利貼</h3><div class="thxEdF">${thxForm(n)}</div>${thxColPick(col)}<div class="thxPv" id="thxEPv"></div><div class="row" style="margin-top:10px"><button class="btn sub" id="thxEC">取消</button><button class="btn" id="thxES">存起來</button></div>`, "thxModal");
      let cur = null, ok = true; const pv = o.querySelector("#thxEPv"), sv = o.querySelector("#thxES");
      const draw = () => { pv.innerHTML = thxNote(Object.assign({}, n, cur, { color: col }), { preview: true }); sv.disabled = !ok; };
      thxBindForm(o.querySelector(".thxEdF"), (val, good) => { cur = val; ok = good; draw(); });
      o.querySelectorAll("[data-col]").forEach(b => b.addEventListener("click", () => { col = +b.dataset.col; o.querySelectorAll("[data-col]").forEach(x => x.classList.toggle("on", x === b)); draw(); }));
      o.querySelector("#thxEC").addEventListener("click", () => o.remove());
      sv.addEventListener("click", async () => { if(!ok) return; sv.disabled = true;
        try{ const r = await B.rpc("admin_thanks_edit", { p_id: n.id, p_name: cur.name, p_wish: cur.wish, p_reply: cur.reply, p_color: col });
          if(r && r.ok){ SFX.select(); toast("改好了"); o.remove(); load(); } else { toast(thxErr(r)); sv.disabled = false; if(r && r.error === "not_found"){ o.remove(); load(); } } }
        catch(e){ toast(thxErr(null, e)); sv.disabled = false; } }); }
    function thxDel(n){ if(!n) return;
      const o = modal(`<div style="text-align:center"><div class="thxDelPv">${thxNote(n, { preview: true })}</div><b>確定撕掉這張便利貼嗎？</b><div class="k" style="margin-top:4px">撕掉就找不回來了</div>
        <div class="row" style="margin-top:12px"><button class="btn sub" id="thxDC">先不要</button><button class="btn" id="thxDS">撕掉</button></div></div>`, "thxModal");
      o.querySelector("#thxDC").addEventListener("click", () => o.remove());
      o.querySelector("#thxDS").addEventListener("click", async e => { e.target.disabled = true;
        try{ const r = await B.rpc("admin_thanks_delete", { p_id: n.id }); if(r && r.ok){ SFX.del ? SFX.del() : SFX.tap(); toast("撕掉了"); } else toast(thxErr(r)); }
        catch(err){ toast(thxErr(null, err)); }
        o.remove(); load(); }); }
    // ---- 站長：管理（券、審核、自己貼） ----
    async function pendCount(){ if(!isAdmin) return; try{ const r = await B.rpc("admin_thanks_pending"); const n = Array.isArray(r) ? r.length : 0, i = $("thxPend"); if(i) i.textContent = n ? n : ""; if(Array.isArray(r)){ THXP.n = n; THXP.at = Date.now(); } return r; }catch(e){ return null; } }
    function admin(tab){
      const o = modal(`<h3 style="text-align:center;margin:0 0 8px">感謝走廊・站長</h3><div class="thxTabs"><button data-tab="rev">等你看<i id="thxTP"></i></button><button data-tab="tk">便利貼券</button><button data-tab="add">自己貼</button></div><div id="thxAB"></div>
        <button class="btn sub" id="thxAC" style="width:100%;margin-top:12px">關掉</button>`, "thxModal thxAdmM");
      const box = o.querySelector("#thxAB"); o.querySelector("#thxAC").addEventListener("click", () => o.remove());
      const tabs = o.querySelectorAll("[data-tab]"); tabs.forEach(b => b.addEventListener("click", () => { SFX.tap(); show(b.dataset.tab); }));
      async function show(t){ tab = t; tabs.forEach(b => b.classList.toggle("on", b.dataset.tab === t)); box.innerHTML = `<div class="k" style="text-align:center;padding:16px">讀取中…</div>`;
        if(t === "rev") return rev(); if(t === "tk") return tk(); return add(); }
      async function rev(){ const r = await pendCount(), tp = o.querySelector("#thxTP"); if(tab !== "rev") return;
        if(!Array.isArray(r)){ box.innerHTML = `<div class="k" style="text-align:center;padding:16px">${esc(thxErr(null, "function"))}</div>`; return; }
        if(tp) tp.textContent = r.length ? r.length : "";
        if(!r.length){ box.innerHTML = `<div class="thxSent sm"><span>${sprite("orange","sleep")}</span><b>沒有等你看的便利貼</b></div>`; return; }
        box.innerHTML = r.map(n => `<div class="thxRev" data-rid="${n.id}"><div class="thxMyN">${thxNote(n, { preview:true })}</div>
          <label class="thxF"><span>回 ta 的感謝語（可以空白）</span><input data-tf="reply" data-max="30" autocomplete="off"><i data-tc="reply">0/30</i></label>
          <div class="row"><button class="btn sub" data-rno="${n.id}">退回</button><button class="btn" data-rok="${n.id}">通過</button></div></div>`).join("");
        box.querySelectorAll(".thxRev").forEach(el => { const btn = el.querySelector("[data-rok]"); thxBindForm(el, (v, good) => { btn.disabled = !good; });
          const go2 = async okv => { el.querySelectorAll("button").forEach(b => b.disabled = true);
            try{ const x = await B.rpc("admin_thanks_review", { p_id: +el.dataset.rid, p_ok: okv, p_reply: el.querySelector("input").value });
              if(x && x.ok){ SFX.select(); toast(okv ? "貼上走廊了！" : "退回了，ta 的券可以再用一次"); if(okv) load(); }
              else toast(thxErr(x)); }
            catch(e){ toast(thxErr(null, e)); }
            rev(); };
          btn.addEventListener("click", () => go2(true)); el.querySelector("[data-rno]").addEventListener("click", () => go2(false)); }); }
      async function tk(){
        box.innerHTML = `<div class="thxTkNew"><div id="thxTkF">${thxForm(null, ["memo"])}</div><button class="btn" id="thxTkB">產生一張便利貼券</button><div id="thxTkOut"></div></div><div class="thxTkL" id="thxTkL"></div>`;
        thxBindForm(box.querySelector("#thxTkF"), (v, good) => { const b = box.querySelector("#thxTkB"); if(b) b.disabled = !good; });
        box.querySelector("#thxTkB").addEventListener("click", async e => { const b = e.target; b.disabled = true;
          try{ const r = await B.rpc("admin_thanks_ticket_new", { p_memo: box.querySelector('[data-tf="memo"]').value });
            if(r && r.ok){ SFX.select(); const msg = `謝謝你贊助喵的小窩！這是你的便利貼券：${r.code}\n打開喵的小窩 → 設定 →「其他」→「感謝走廊」→ 按「用便利貼券」，就能寫一張便利貼貼在走廊上喔`;
              box.querySelector("#thxTkOut").innerHTML = `<div class="thxCode">${esc(r.code)}</div><div class="k">複製下面這段私訊給 ta（券碼只能用一次）</div><div class="thxMsg">${esc(msg).replace(/\n/g,"<br>")}</div><button class="btn sub" id="thxCp" style="width:100%">複製這段話</button>`;
              box.querySelector("#thxCp").addEventListener("click", async () => { try{ await navigator.clipboard.writeText(msg); toast("複製好了"); }catch(_){ toast("沒辦法自動複製，請長按選取"); } });
              box.querySelector('[data-tf="memo"]').value = ""; list2(); }
            else toast(thxErr(r)); }
          catch(err){ toast(thxErr(null, err)); }
          b.disabled = false; });
        list2(); }
      async function list2(){ const L = box.querySelector("#thxTkL"); if(!L) return;
        let r; try{ r = await B.rpc("admin_thanks_tickets"); }catch(e){ L.innerHTML = `<div class="k">${esc(thxErr(null, e))}</div>`; return; }
        if(!Array.isArray(r) || !r.length){ L.innerHTML = `<div class="k" style="text-align:center">還沒有發過券</div>`; return; }
        const st = k => k.used_at ? ["已貼上","ok"] : k.status === "wait" ? ["等你看","wait"] : k.status === "no" ? ["退回了，可以再用","no"] : ["還沒用","new"];
        L.innerHTML = `<div class="thxPvT">最近的券</div>` + r.map(k => { const s = st(k); return `<div class="thxTk"><b>${esc(k.code)}</b><span class="thxTkM">${esc(k.memo||"")}<i>${new Date(k.at).toLocaleDateString("zh-TW")}</i></span><span class="thxTag ${s[1]}">${s[0]}</span>${!k.used_at && !k.status ? `<button class="btn sub" data-tkd="${k.id}">作廢</button>` : ""}</div>`; }).join("");
        L.querySelectorAll("[data-tkd]").forEach(b => b.addEventListener("click", async () => { b.disabled = true;
          try{ const x = await B.rpc("admin_thanks_ticket_delete", { p_id: +b.dataset.tkd }); if(x && x.ok) toast("作廢了"); else toast(thxErr(x)); }catch(e){ toast(thxErr(null, e)); } list2(); })); }
      function add(){ let cur = null, ok = true, col = 0;
        box.innerHTML = `<div class="k" style="margin-bottom:6px">直接幫贊助的人貼（例如 ta 沒有用喵的小窩）</div><div id="thxF">${thxForm()}</div>${thxColPick(col)}<div class="thxPvT">預覽</div><div class="thxPv" id="thxPv"></div><button class="btn" id="thxAdd" style="width:100%">貼上去</button>`;
        const pv = box.querySelector("#thxPv"), ad = box.querySelector("#thxAdd");
        const draw = () => { pv.innerHTML = thxNote({ id: 1, name: cur.name, wish: cur.wish, reply: cur.reply, color: col }, { preview: true, noDay:true }); ad.disabled = !ok; };
        const F = thxBindForm(box.querySelector("#thxF"), (val, good) => { cur = val; ok = good; draw(); });
        box.querySelectorAll("[data-col]").forEach(b => b.addEventListener("click", () => { col = +b.dataset.col; box.querySelectorAll("[data-col]").forEach(x => x.classList.toggle("on", x === b)); draw(); }));
        ad.addEventListener("click", async () => { if(!ok) return; ad.disabled = true;
          try{ const r = await B.rpc("admin_thanks_add", { p_name: cur.name, p_wish: cur.wish, p_reply: cur.reply });
            if(r && r.ok){ if(col !== (r.id % 5)) try{ await B.rpc("admin_thanks_edit", { p_id: r.id, p_name: cur.name, p_wish: cur.wish, p_reply: cur.reply, p_color: col }); }catch(_){}
              SFX.select(); toast("貼上去了！"); box.querySelectorAll("[data-tf]").forEach(i => i.value = ""); F.upd(); load(); }
            else toast(thxErr(r)); }
          catch(e){ toast(thxErr(null, e)); }
          ad.disabled = false; }); }
      show(tab || "rev"); }
    if(isAdmin){ $("thxAdm").addEventListener("click", () => { SFX.tap(); admin(); }); pendCount(); }
    load(); loadMine();
    const obs = new MutationObserver(() => { if(gone()){ alive = false; obs.disconnect(); document.removeEventListener("keydown", onKey); cancelAnimationFrame(inertia); } });
    obs.observe(v, { childList: true });
  }
  // ================= 聖誕節活動（12/15～12/26）：全站聖誕氣氛＋小窩共用聖誕樹（存檔 game_state「xmastree」，不用 SQL） =================
  const XM = { deco:"2026-12-08", start:"2026-12-15", end:"2026-12-26", viewEnd:"2027-01-10", perDay:2, slots:60 };
  const tpDay = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);   // 台灣日期
  const xmasPrev = () => (isAdmin || !!window.__mock) && store.get("mw_xmasPrev") === "1";   // 站長預覽（設定 → 其他）
  const xmasOn = () => xmasPrev() || (tpDay() >= XM.start && tpDay() <= XM.end);
  const xmasDeco = () => xmasPrev() || (tpDay() >= XM.deco && tpDay() <= XM.end);   // 全站裝飾：12/8 就開始（站長說先上）
  const xmasView = () => xmasOn() || (tpDay() > XM.end && tpDay() <= XM.viewEnd);
  const xmasEve = () => { const d = tpDay().slice(5); return d === "12-24" || d === "12-25" || (xmasPrev() && store.get("mw_xmasEve") === "1"); };
  // 像素小圖：每個字一格（. 空白）
  const pxArt = (rows, pal, s) => { let r = ""; rows.forEach((row, y) => [...row].forEach((ch, x) => { const c = pal[ch]; if(c) r += `<rect x="${x * (s||1)}" y="${y * (s||1)}" width="${s||1}" height="${s||1}" fill="${c}"/>`; })); return r; };
  // 有外框的聖誕帽（畫進貓的圖裡用，淺色的貓也看得清楚帽緣）
  const XHAT2 = ["..........OO..",".........OWWO.",".......OOOWWO.","......ORRDOO..",".....ORRRDO...","....ORRRRRDO..",".OOORRRRRRDOOO","OWWWWWWWWWWWWO","OWWWWWWWWWWWWO",".OOOOOOOOOOOO."];
  const XHAT = ["........WW..","......RRWW..",".....RRRD...","....RRRRD...","...RRRRRRD..","..RRRRRRRD..",".WWWWWWWWWW.",".WWWWWWWWWW."];
  const xHatSvg = () => `<svg viewBox="0 0 12 8" shape-rendering="crispEdges">${pxArt(XHAT, { R:"#e2574c", D:"#b8323f", W:"#fff6f0" })}</svg>`;
  // 聖誕帽直接畫進貓的圖裡（跟著貓一起動）。聖誕節期間壽星貓的派對帽、乞丐貓的草帽、睡衣小貓的睡帽先拿掉，換戴聖誕帽。
  // 座標是像素圖的格子（不含外框留白）：[帽緣中心 x, 帽緣 y, 寬, 旋轉, 外框留白, 左右翻]
  function xmHatSpec(c, kind){
    const lie = kind === "curl" ? "curl" : kind === "loaf" ? "loaf" : "";
    if(Pix.isPc(c)) return [27.5, 9.5, 23, 10, 1];
    if(Pix.isBd(c)) return [17.5, 7.5, 15, 10, 1];
    if(lie === "curl") return [9.5, 3.5, 10.5, 8, 3];
    if(lie === "loaf") return [19, 4, 10.5, 10, 3];
    if(c === "off") return [6, 5, 11.5, -14, 2, 1];   // 斷線喵右上角有 Wi-Fi，帽子戴左邊
    return [14.5, 4.3, 11, 14, 2];
  }
  const xmOn = () => document.body.classList.contains("xmas");
  function xmHatIn(svg, c, kind){
    const [cx, by, w, rot, pad, flip] = xmHatSpec(c, kind), k = w / 14;
    const g = `<g transform="translate(${cx + pad} ${by + pad}) rotate(${rot}) scale(${flip ? -k : k} ${k}) translate(-7 -9.5)">${pxArt(XHAT2, { R:"#e2574c", D:"#b8323f", W:"#fff6f0", O:"#4a3428" })}</g>`;
    return svg.replace("<svg ", '<svg style="overflow:visible" ').replace(/<\/svg>\s*$/, g + "</svg>");
  }
  // 小窩最上面、家人那排、聖誕樹旁邊的貓用這個：聖誕節期間戴聖誕帽
  function xmSprite(c, kind, opts){ if(!xmOn() || (Pix.isQn && Pix.isQn(c)) || (Pix.isMd && Pix.isMd(c)) || (Pix.isTy && Pix.isTy(c)) || Pix.isWt(c)) return sprite(c, kind, opts);   // 雪之女王喵已經戴皇冠了，不戴聖誕帽
    return xmHatIn(sprite(c, kind, Object.assign({}, opts, { xm: 1 })), c, kind); }
  if(window.__mock) window.__xmSprite = (c, k, o) => xmSprite(c, k, o);
  const xmLive = c => xmOn() ? { xm: true, wrap: (svg, f) => xmHatIn(svg, c, f) } : {};
  const ORN = {   // 樹上的裝飾（10×10）
    red:  ["....OO....","...OYYO...","..OOOOOO..",".OCHCCCCO.","OCHCCCCCDO","OCCCCCCCDO","OCCCCCCCDO",".OCCCCCDO.","..OODDOO..","....OO...."],
    star: ["....OO....","...OYYO...","OOOOYYOOOO","OYYYHYYYYO",".OYYYYYYO.","..OYYYYO..",".OYYOOYYO.",".OYO..OYO.",".OO....OO.",".........."],
    bell: ["....OO....","...OYYO...","..OYHYYO..","..OYHYYO..",".OYHYYYYO.",".OYYYYYDO.","OYYYYYYYDO","OOOOOOOOOO","....OO....",".........."],
    cane: ["...OOOO...","..ORWRWO..",".OWO..ORO.",".ORO..OWO.",".OWO..OO..",".ORO......",".OWO......",".ORO......",".OWO......","..O......."],
    gift: ["..OO..OO..",".OYYOOYYO.","OOOOYYOOOO","OCCCYYCCCO","OCCCYYCCCO","OYYYYYYYYO","OCCCYYCCCO","OCCCYYCCCO","ODDDYYDDDO","OOOOOOOOOO"],
    heart:[".OO...OO..","OCCO.OCCO.","OCHCOCCCO.","OCCCCCCCO.",".OCCCCCO..","..OCCCO...","...OCO....","....O.....","..........",".........."],
    snow: ["....W.....",".W..W..W..","..W.W.W...","...WWW....","WWWWBWWWW.","...WWW....","..W.W.W...",".W..W..W..","....W.....",".........."],
    paw:  ["....OO....","...OYYO...","..OOOOOO..",".OHPCCPCO.","OCPCCCCPDO","OCCCPPCCDO","OCCPPPPCDO",".OCPPPPDO.","..OODDOO..","....OO...."],   // 12/15 改成奶油色小球＋粉紅貓掌印
  };
  const ORN_T = [["red","紅色球","#e2574c","#b8323f"],["blue","藍色球","#6fa8e8","#3f78b8"],["gold","金色球","#ffd36b","#d9a441"],["pink","粉紅球","#f6a5b8","#d9708c"],["star","星星"],["bell","鈴鐺"],["cane","拐杖糖"],["gift","小禮物","#9fd4a0","#5fa86a"],["heart","愛心","#f28ba3","#c9607c"],["snow","雪花"],["paw","貓掌","#fff4e6","#e8c9a8"]];
  function ornSvg(t){ const d = ORN_T.find(x => x[0] === t) || ORN_T[0], key = Object.prototype.hasOwnProperty.call(ORN, d[0]) ? d[0] : "red";
    return pxArt(ORN[key], { O:"#5a3b2e", Y:"#ffd36b", H:"#ffffff", C:d[2] || "#e2574c", D:d[3] || "#b8323f", R:"#e2574c", W: t === "snow" ? "#9fd0f5" : "#ffffff", B:"#4f8fd0", P:"#f28ba3" }); }
  // 樹上可以掛的位置（固定，每個小窩都一樣）
  const XTIERS = [[22, 72, 30], [44, 108, 46], [72, 142, 60], [100, 172, 74]];   // [頂, 底, 底的半寬]
  const inTree = (x, y) => XTIERS.some(([t, b, w]) => y >= t + 6 && y <= b - 3 && Math.abs(x - 80) <= (y - t) / (b - t) * w - 5);
  const XSLOTS = (() => { let s = 20241225; const R = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648; const out = [];
    for(let n = 0; n < 20000 && out.length < XM.slots; n++){ const x = 14 + R() * 132, y = 34 + R() * 132;
      if(inTree(x, y) && out.every(p => (p[0] - x) ** 2 + (p[1] - y) ** 2 > 130)) out.push([Math.round(x), Math.round(y)]); }
    return out.sort((a, b) => a[1] - b[1]); })();
  function xTreeSvg(st, opt){
    const o = xmO(st), n = o.length, eve = xmasEve(), lit = eve || n >= 30, sc = (0.78 + 0.22 * Math.min(1, n / 24)).toFixed(3);
    let h = `<svg class="xmTree${lit ? " lit" : ""}" viewBox="0 0 160 200" shape-rendering="crispEdges">`;
    h += `<ellipse cx="80" cy="192" rx="70" ry="6" fill="rgba(0,0,0,.25)"/>`;
    // 樹下的禮物（裝飾越多越多個）
    const gifts = Math.min(6, Math.floor(n / 4)), GX = [44, 104, 30, 118, 60, 92], GC = [["#e2574c","#ffd36b"],["#6fa8e8","#fff6f0"],["#9fd4a0","#e2574c"],["#f6a5b8","#fff6f0"],["#ffd36b","#e2574c"],["#c9b1f0","#ffd36b"]];
    h += `<g transform="translate(80 190) scale(${sc}) translate(-80 -190)">`;
    h += `<rect x="72" y="170" width="16" height="22" fill="#7a4a2a"/><rect x="72" y="170" width="5" height="22" fill="#9a6a44"/>`;
    XTIERS.slice().reverse().forEach(([t, b, w], i) => { const k = 6, pts = [`80,${t}`];
      for(let j = 0; j <= k; j++){ const x = 80 + w - (2 * w) * j / k, y = b + (j % 2 ? 4 : 0); pts.push(`${x.toFixed(1)},${y}`); }
      h += `<polygon points="${pts.join(" ")}" fill="#2f7d4f"/>`;
      h += `<polygon points="80,${t} ${80 - w * .25},${b} ${80 - w},${b} " fill="#3f9a5f"/>`;
      h += `<polygon points="80,${t + 2} ${(80 - w * .9).toFixed(1)},${b - 2} ${(80 - w * .6).toFixed(1)},${b - 1}" fill="#57b873" opacity=".6"/>`;
      for(let j = 0; j <= k; j++){ const x = 80 + w - (2 * w) * j / k; h += `<rect x="${(x - 4).toFixed(1)}" y="${b - 2 + (j % 2 ? 3 : 0)}" width="8" height="3" fill="#f4f8ff"/>`; } });
    // 燈串
    XTIERS.forEach(([t, b, w], ti) => { for(let j = 0; j < 7; j++){ const f = (j + .5) / 7, x = 80 - w * .82 + w * 1.64 * f, y = t + (b - t) * .72 + Math.sin(f * Math.PI) * 6;
      h += `<rect class="xmLt d${(j + ti) % 3}" x="${(x - 1.5).toFixed(1)}" y="${(y - 1.5).toFixed(1)}" width="3" height="3" fill="${["#ffd36b","#f6a5b8","#9fd4f0","#b5e3a8"][(j + ti) % 4]}"/>`; } });
    // 頂端的星星（12/15 放大、加光暈；30 個裝飾或聖誕夜更亮）
    h += `<defs><radialGradient id="xmGlow"><stop offset="0" stop-color="#fff6c0" stop-opacity="${lit ? .95 : .6}"/><stop offset=".45" stop-color="#ffd36b" stop-opacity="${lit ? .5 : .25}"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient></defs>`;
    h += `<circle class="xmGlow" cx="80" cy="12" r="${lit ? 30 : 20}" fill="url(#xmGlow)"/>`;
    h += `<g class="xmTop" transform="translate(70.25 2.5) scale(1.5)">${pxArt(["......O......",".....OYO.....",".....OYO.....","....OYHYO....","OOOOOYHYOOOOO","OYYYYHHYYYYYO",".OYYYYHYYYYO.","..OYYYYYYYO..","...OYYYYYO...","..OYYYOYYYO..","..OYYO.OYYO..",".OYO.....OYO.",".OO.......OO."], { O:"#b07a1a", Y: lit ? "#ffe066" : "#ffd36b", H:"#fffbe0" })}</g>`;
    // 裝飾
    o.forEach((x, i) => { const p = XSLOTS[x.s]; if(!p) return;
      h += `<g class="xmOrn${opt && opt.fresh === x.s ? " fresh" : ""}" data-oi="${i}" transform="translate(${p[0] - 6} ${p[1] - 5}) scale(1.25)"><rect x="-1" y="-1" width="12" height="12" fill="transparent"/>${ornSvg(x.t)}</g>`; });
    if(opt && opt.place){ const used = new Set(o.map(x => x.s)); XSLOTS.forEach((p, i) => { if(!used.has(i)) h += `<g class="xmSlot" data-si="${i}" transform="translate(${p[0]} ${p[1]})"><rect x="-6" y="-6" width="12" height="12" fill="transparent"/><rect x="-1" y="-3" width="2" height="6" fill="#fff6c8"/><rect x="-3" y="-1" width="6" height="2" fill="#fff6c8"/></g>`; }); }
    h += `</g>`;
    for(let i = 0; i < gifts; i++){ const x = GX[i], c = GC[i]; h += `<g transform="translate(${x - 8} 178)"><rect width="16" height="13" fill="${c[0]}"/><rect x="6.5" width="3" height="13" fill="${c[1]}"/><rect y="4" width="16" height="3" fill="${c[1]}"/><rect x="3" y="-3" width="4" height="3" fill="${c[1]}"/><rect x="9" y="-3" width="4" height="3" fill="${c[1]}"/></g>`; }
    return h + `</svg>`;
  }
  const xmName = u => { const m = members.find(m => String(m.user_id).slice(0, 8) === u); return m ? (m.user_id === me.uid ? (me.name || "我") : m.name) : null; };
  const xmO = st => (st && Array.isArray(st.o) ? st.o : []).filter(x => x && typeof x === "object" && Number.isInteger(x.s) && x.s >= 0 && x.s < XSLOTS.length).slice(0, XSLOTS.length);   // 存檔壞掉（或被亂改）也不會當掉；位置要在樹上
  const xmToday = st => xmO(st).filter(x => x.u === String(me.uid).slice(0, 8) && x.d === tpDay()).length;
  // ---- 全站聖誕氣氛：下雪、標題的燈串、小貓戴聖誕帽 ----
  function xmasApply(){
    const on = xmasDeco(), b = document.body; b.classList.toggle("xmas", on); b.classList.toggle("xmasEve", on && xmasEve());
    if(on){ document.documentElement.style.setProperty("--xm-hat", `url("data:image/svg+xml,${encodeURIComponent(xHatSvg().replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" '))}")`); }
    let sn = $("xmSnow"); const want = on && store.get("mw_snow") !== "0" && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    if(want && !sn){ sn = document.createElement("div"); sn.id = "xmSnow"; sn.setAttribute("aria-hidden", "true");
      sn.innerHTML = Array.from({ length: 20 }, (_, i) => { const x = (i * 37 + 7) % 100, d = 9 + (i * 7) % 9, dl = -((i * 13) % 17), s = 3 + (i % 3) * 2; return `<i style="left:${x}%;width:${s}px;height:${s}px;animation-duration:${d}s,${3 + i % 3}s;animation-delay:${dl}s,${dl / 2}s"></i>`; }).join("");
      document.body.appendChild(sn); }
    if(!want && sn) sn.remove();
  }
  // ---- 小窩的聖誕音樂（12/15～12/26，只在首頁放；聖誕節過了自動不放）----
  // 曲子是〈We Wish You a Merry Christmas〉（傳統民謠，已經是公共財），自己編成鐵琴華爾滋＋低音＋鈴鼓，用 WebAudio 合成。設定「其他」和首頁聖誕卡下面可以關（mw_xmBgm="0"）。網站音效關掉時也不放。
  const XBGM = (() => {
    const N = m => 440 * 2 ** ((m - 69) / 12);
    // 〈We Wish You a Merry Christmas〉（傳統民謠，公共財）3/4 拍：[音, 拍數]；鐵琴旋律＋低音＋鈴鼓＋雪橇鈴
    const WW = [[79,1],[79,.5],[81,.5],[79,.5],[78,.5],[76,1],[76,1],[76,1],[81,1],[81,.5],[83,.5],[81,.5],[79,.5],[78,1],[74,1],[74,1],[83,1],[83,.5],[84,.5],[83,.5],[81,.5],[79,1],[76,1],[74,.5],[74,.5],[76,1],[81,1],[78,1],[79,2],[74,1]];
    const MEL = WW.concat(WW), BAS = [43,48,45,50,47,52,48,43, 43,48,45,50,47,52,48,43];   // 每小節的低音（第 7 小節後半換 D）
    const BPM = 186, SPB = 60 / BPM, M = 3;
    let on = false, bus = null, timer = 0, t0 = 0, mi = 0, mt = 0, bar = 0, unlockBound = false, NZ = null;
    const want = () => { try{ return xmasOn() && store.get("mw_xmBgm") !== "0" && SFX.on && onNest() && !document.hidden && !CALL && !GC; }catch(e){ return false; } };   // 通話中不放；站長的小窩首頁是「遊戲」頁（route games，home 是後台）
    function dec(g, at, v, end){ g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + .003); g.gain.exponentialRampToValueAtTime(.0005, end); }
    function osc(c, t, f, at, end, d){ const o = c.createOscillator(); o.type = t; o.frequency.value = f; o.connect(d); window.__afin(o, d); o.start(at); o.stop(end + .05); return o; }   // 放完連 d（這個音自己的 gain）一起拆掉
    function glock(c, f, at, d, v){ const g = c.createGain(), h = c.createGain(); h.connect(g); g.connect(bus); const e = at + 1.1 + d * .3;
      dec(g, at, v, e); dec(h, at, .18, at + .35); osc(c, "sine", f, at, e, g); osc(c, "sine", f * 4, at, at + .4, h); }   // 高音那層先淡出再停，不然會「啪」
    function bass(c, f, at, d, v){ const g = c.createGain(), h = c.createGain(); h.gain.value = .4; h.connect(g); g.connect(bus); const e = at + d * .9;
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + .008); g.gain.exponentialRampToValueAtTime(v * .35, e - .02); g.gain.linearRampToValueAtTime(0, e);
      osc(c, "triangle", f, at, e, g); osc(c, "sine", f * 2, at, e, h); }
    function kick(c, at, v){ const g = c.createGain(), o = c.createOscillator(); o.frequency.setValueAtTime(160, at); o.frequency.exponentialRampToValueAtTime(45, at + .12);
      o.connect(g); g.connect(bus); window.__afin(o, g); dec(g, at, v, at + .28); o.start(at); o.stop(at + .3); }
    function nz(c, at, dur, type, f, v, q){ if(!NZ){ NZ = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = NZ.getChannelData(0); for(let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = NZ; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q || 1;
      s.connect(b); b.connect(g); g.connect(bus); window.__afin(s, b, g); dec(g, at, v, at + dur); s.start(at, Math.random() * .5); s.stop(at + dur + .05); }
    const tamb = (c, at, v) => { nz(c, at, .14, "highpass", 5500, v); nz(c, at + .01, .1, "bandpass", 7500, v * .7, 6); };
    const sleigh = (c, at, v) => { nz(c, at, .09, "highpass", 7000, v); nz(c, at + .02, .07, "bandpass", 9000, v * .6, 4); };
    function tick(){ const c = SFX.audioCtx(); if(!c || !bus){ stop(); return; } if(bus.context !== c){ stop(); setTimeout(sync, 60); return; }   // 聲音被重開過：用新的重新開始
      const ahead = c.currentTime + .4;
      while(t0 + mt * SPB < ahead){ const [m, d] = MEL[mi]; glock(c, N(m), t0 + mt * SPB, d * SPB, .17); mt += d; mi = (mi + 1) % MEL.length; }
      while(t0 + bar * M * SPB < ahead){ const at = t0 + bar * M * SPB, k = bar % BAS.length, T = b => at + b * SPB;
        bass(c, N(BAS[k]), T(0), (k % 8 === 6 ? 1.5 : 3) * SPB, .26); if(k % 8 === 6) bass(c, N(50), T(1.5), 1.5 * SPB, .22);
        kick(c, T(0), .4); tamb(c, T(1), .045); tamb(c, T(2), .045);
        if(k >= 8){ sleigh(c, T(.5), .035); sleigh(c, T(1.5), .035); sleigh(c, T(2.5), .035); }
        bar++; } }
    function start(){ if(on) return; const c = SFX.audioCtx(); if(!c) return;
      if(c.state !== "running"){ try{ const r = c.resume && c.resume(); if(r && r.then) r.then(() => setTimeout(sync, 30)).catch(() => {}); }catch(e){} return; }   // 還沒解鎖：等它 resume 好再開
      const cp = c.createDynamicsCompressor(); cp.connect(c.destination); bus = c.createGain(); bus.gain.setValueAtTime(0, c.currentTime); bus.gain.linearRampToValueAtTime(.5, c.currentTime + 1.2); bus.connect(cp);
      on = true; t0 = c.currentTime + .1; mi = 0; mt = 0; bar = 0; tick(); timer = setInterval(tick, 120); }
    function stop(){ on = false; clearInterval(timer); timer = 0; const b = bus; bus = null;
      if(b){ try{ const c = b.context; b.gain.cancelScheduledValues(c.currentTime); b.gain.setValueAtTime(b.gain.value, c.currentTime); b.gain.linearRampToValueAtTime(0, c.currentTime + .5); }catch(e){} setTimeout(() => { try{ b.disconnect(); }catch(e){} }, 700); } }
    function sync(){ if(want()){ start();
        if(!on && !unlockBound){ unlockBound = true; document.addEventListener("pointerdown", () => { unlockBound = false; setTimeout(sync, 60); }, { once: true, capture: true }); } }
      else stop(); }
    document.addEventListener("visibilitychange", sync);
    return { sync, stop, get on(){ return on; } };
  })();
  const xmBgmOn = () => store.get("mw_xmBgm") !== "0";
  function xmBgmToggle(){ store.set("mw_xmBgm", xmBgmOn() ? "0" : "1"); if(xmBgmOn() && !SFX.on) toast("網站音效關著，要先在設定打開音效才聽得到"); XBGM.sync();
    document.querySelectorAll("[data-xmbgm]").forEach(b => b.innerHTML = xmBgmLabel()); }
  const xmBgmLabel = () => `${icon("note")} 聖誕音樂 ${xmBgmOn() ? "開" : "關"}`;
  // ---- 首頁卡片 ----
  function xmCardHtml(){ if(!xmasView()) return "";
    return `<button class="box xmCard" id="xmCard"><span class="xmCt">${xTreeSvg(stateCache.xmastree && stateCache.xmastree.state)}</span><span class="xmCx"><b>我們的聖誕樹</b><i id="xmCi">${xmasEve() ? "聖誕快樂！樹亮起來了" : "一起幫樹掛上裝飾吧"}</i></span><span class="xmCg">▶</span></button>${xmasOn() ? `<div class="xmBgmRow"><button class="xmBgmB" data-xmbgm>${xmBgmLabel()}</button></div>` : ""}`; }
  async function xmCardBind(){ document.querySelectorAll(".xmBgmRow [data-xmbgm]").forEach(b => b.addEventListener("click", () => { SFX.tap(); xmBgmToggle(); }));
    const c = $("xmCard"); if(!c) return; c.addEventListener("click", () => { SFX.tap(); go("xmas"); });
    try{ const r = await getState("xmastree"), st = r && r.state, n = xmO(st).length, left = XM.perDay - xmToday(st), i = $("xmCi"), t = c.querySelector(".xmCt");
      if(t) t.innerHTML = xTreeSvg(st);
      if(i){ const tx = xmasEve() ? `聖誕快樂！樹上有 ${n} 個裝飾` : !xmasOn() ? `活動結束了，樹上有 ${n} 個裝飾` : left > 0 ? `已經掛了 ${n} 個・今天還可以掛 ${left} 個` : `已經掛了 ${n} 個・明天再來掛`; const zhL = !window.I18N || /^zh|^yue/.test(I18N.lang || "zh"); i.innerHTML = zhL ? tx.split(/(?<=・)/).map(p => `<span style="white-space:nowrap">${esc(p)}</span>`).join("") : esc(tx); } }catch(e){} }   // 12/21 窄手機最後一個字不要自己掉到下一行
  // ---- 聖誕樹頁面 ----
  function viewXmas(v){
    if(!xmasView()){ go(isAdmin ? "nest" : "home"); return; }   // 活動還沒開始（或已經結束很久）
    const cats = (isSolo() ? [{ user_id: me.uid, cat: me.cat, name: me.name }] : members).slice(0, 6);
    v.innerHTML = `<div class="gtop"><button class="btn sub" id="bBack">◀ 回小窩</button><span class="gname">我們的聖誕樹</span></div>
      <div class="xmScene" id="xmScene"><div class="xmWin"><i></i></div><div class="xmFlakes">${Array.from({ length: 14 }, (_, i) => `<i style="left:${(i * 29 + 5) % 100}%;animation-delay:${-((i * 11) % 13)}s;animation-duration:${7 + i % 5}s"></i>`).join("")}</div>
        <div class="xmEveB" id="xmEveB">Merry Christmas<b>聖誕快樂</b></div>
        <div class="xmTreeW" id="xmTreeW"></div>
        <div class="xmCats">${cats.map((m, i) => `<span class="xmCat ${i % 2 ? "bob2" : "bob"}">${xmSprite(m.cat || "white", "happy")}</span>`).join("")}</div>
        <div class="xmFloor"></div><div class="xmHint" id="xmHint" hidden>點樹上發亮的小十字，把裝飾掛上去</div></div>
      <div class="xmInfo" id="xmInfo"></div><div class="box xmPanel" id="xmPanel"></div>`;
    $("bBack").addEventListener("click", () => go(isAdmin ? "nest" : "home"));
    let st = null, pick = store.get("mw_xmPick") || "red", placing = false, fresh = -1;
    const draw = () => { const tw = $("xmTreeW"); if(!tw) return; tw.innerHTML = xTreeSvg(st, { place: placing, fresh });
      $("xmScene").classList.toggle("placing", placing); $("xmHint").hidden = !placing;
      tw.querySelectorAll("[data-oi]").forEach(g => g.addEventListener("click", e => { if(placing) return; e.stopPropagation(); const x = xmO(st)[+g.dataset.oi]; if(x) showOrn(x); }));
      tw.querySelectorAll("[data-si]").forEach(g => g.addEventListener("click", () => hang(+g.dataset.si)));
      const n = xmO(st).length, left = XM.perDay - xmToday(st);
      $("xmInfo").innerHTML = xmasEve() ? `<b>聖誕快樂！</b>這棵樹上有 ${n} 個大家的心意` : `樹上有 <b>${n}</b> 個裝飾${n < 30 ? `・掛到 30 個，頂端的星星會亮起來` : "・星星亮起來了！"}`;
      const P = $("xmPanel");
      if(!xmasOn()){ P.innerHTML = `<div class="xmDone">${sprite("orange", "sleep")}<span>聖誕活動結束了，<br>這棵樹會留到 1/10 給大家看</span></div>`; return; }
      if(left <= 0){ P.innerHTML = `<div class="xmDone">${sprite(me.cat || "orange", "love")}<span>今天掛滿 ${XM.perDay} 個了！<br>明天再來幫樹添裝飾吧</span></div>`; return; }
      if(P.dataset.ready === "1"){ P.querySelector("#xmLeft").textContent = left; return; }
      P.dataset.ready = "1";
      P.innerHTML = `<h3>選一個裝飾 <small>今天還可以掛 <b id="xmLeft">${left}</b> 個</small></h3>
        <div class="xmPick">${ORN_T.map(([k, nm]) => `<button data-ot="${k}" class="${k === pick ? "on" : ""}" title="${nm}"><svg viewBox="0 0 10 10" shape-rendering="crispEdges">${ornSvg(k)}</svg><i>${nm}</i></button>`).join("")}</div>
        <label class="thxF"><span>想說的話（可以空白，掛在樹上大家都看得到）</span><input id="xmMsg" data-tf="m" data-max="20" autocomplete="off"><i data-tc="m">0/20</i></label>
        <button class="btn xmGo" id="xmGo">選好了，點樹上的位置掛上去</button>`;
      thxBindForm(P, (val, ok) => { $("xmGo").disabled = !ok; });
      P.querySelectorAll("[data-ot]").forEach(b => b.addEventListener("click", () => { pick = b.dataset.ot; store.set("mw_xmPick", pick); SFX.tap(); P.querySelectorAll("[data-ot]").forEach(x => x.classList.toggle("on", x === b)); }));
      $("xmGo").addEventListener("click", () => { SFX.tap(); placing = !placing; $("xmGo").textContent = placing ? "先不要掛" : "選好了，點樹上的位置掛上去"; draw(); if(placing) $("xmScene").scrollIntoView({ behavior: "smooth", block: "center" }); });
    };
    async function hang(si){ const msg = ($("xmMsg") && $("xmMsg").value || "").trim(); if([...msg].length > 20){ toast("想說的話最多 20 個字"); return; }
      const u8 = String(me.uid).slice(0, 8); let why = "";
      const r = await update("xmastree", s => { s = { v: 1, o: xmO(s) };
        if(s.o.some(x => x.s === si)){ why = "taken"; return undefined; }
        if(s.o.filter(x => x.u === u8 && x.d === tpDay()).length >= XM.perDay){ why = "full"; return undefined; }
        if(s.o.length >= XSLOTS.length){ why = "tree"; return undefined; }
        s.o.push({ s: si, t: pick, u: u8, n: (me.name || "").slice(0, 12), m: msg, d: tpDay() }); return s; });
      if(!r){ toast(why === "taken" ? "這個位置剛剛被掛走了，換一個吧" : why === "full" ? "今天已經掛滿了，明天再來" : why === "tree" ? "樹掛滿了！好熱鬧" : "沒掛上去，再試一次"); if(why) { st = (await getState("xmastree") || {}).state || st; draw(); } return; }
      st = r; placing = false; fresh = si; SFX.select(); haptic();
      const P = $("xmPanel"); P.dataset.ready = ""; const m = $("xmMsg"); if(m) m.value = "";
      draw(); toast("掛上去了！");
      if(xmToday(st) === 1) notifyPartner(`${me.name || "我"} 在我們的聖誕樹上掛了一個裝飾`);
    }
    function showOrn(x){ const nm = xmName(x.u) || (typeof x.n === "string" && x.n.slice(0, 12)) || "喵友", tn = (ORN_T.find(t => t[0] === x.t) || [0, "裝飾"])[1];
      const o = modal(`<div class="xmOrnBig"><svg viewBox="0 0 10 10" shape-rendering="crispEdges">${ornSvg(x.t)}</svg></div><div style="text-align:center"><b>${esc(nm)}</b> 掛的${esc(tn)}<div class="k">${/^\d{4}-\d{2}-\d{2}$/.test(String(x.d)) ? String(x.d).slice(5).replace("-", "/") : ""}</div>${typeof x.m === "string" && x.m ? `<div class="xmMsgB">「${esc(x.m.slice(0, 20))}」</div>` : ""}</div><button class="btn sub" id="xmOk" style="width:100%;margin-top:12px">好</button>`, "xmModal");
      o.querySelector("#xmOk").addEventListener("click", () => o.remove()); }
    const off = onState("xmastree", s => { st = s; draw(); });
    const scene = $("xmScene"), obs = new MutationObserver(() => { if(!document.body.contains(scene)){ off(); obs.disconnect(); } });
    obs.observe(v, { childList: true });
    if(xmasEve()) setTimeout(() => { const e = $("xmEveB"); if(e) e.classList.add("on"); }, 300);
    draw(); getState("xmastree").then(r => { st = r ? r.state : null; draw(); }).catch(() => draw());
  }
  // ---- 換手機 ----
  function moveText(){ return `喵的小窩・換手機用（不要給別人看）\n網址：${location.origin}${location.pathname}\n邀請碼：${B.code||""}\n暱稱：${me.name||""}`; }
  function moveCard(){
    return `<div class="mvCard"><div><span>邀請碼</span><b>${esc(B.code||"")}</b></div><div><span>暱稱</span><b>${esc(me.name||"")}</b></div></div>
      <ol class="mvSteps"><li>在新手機打開喵的小窩</li><li>按「我有邀請碼／換手機」</li><li>輸入<b>邀請碼</b>，暱稱填得<b>一模一樣</b></li></ol>`;
  }
  function appBox(){
    return standalone ? "" : `<div class="box set"><h2>下載 App</h2>${0 ? "" : `<div class="k">下載後喵的小窩會出現在手機桌面，打開就像一般的 App，也才收得到通知。</div>${installBtn("bInstS")}`}</div>`;
  }
  function moveBox(){
    // 站長小窩（139 之後）不能用「同暱稱＋邀請碼」回來，只能用 Google 登入或連結裝置
    if(isAdmin) return `<div class="box set"><h2>換手機</h2>
      <div class="k">站長小窩為了安全，不能用「邀請碼＋暱稱」回來。請先綁好 Google，手機壞掉或清掉資料時才回得來。</div>
      <ol class="mvSteps"><li>現在先到上面的<b>「Google 帳號」</b>綁定</li><li>在新手機打開喵的小窩</li><li>按<b>「用 Google 登入」</b></li></ol>
      <div class="lkSet"><b>舊手機還在身邊？</b><div class="k">也可以用「連結另一台裝置」，兩台都是同一個帳號，聊天和遊戲自動同步，不會把這台擠掉。</div><button class="btn" id="bLink">連結另一台裝置</button></div></div>`;
    return `<div class="box set"><h2>換手機</h2>${moveCard()}
      <div class="k">請自己記好，${isSolo() ? "" : `除了${pw()}以外，`}不要給別人看：知道這兩個的人就能進你的小窩。改了暱稱的話，要記新的暱稱喔。</div>
      <button class="btn sub" id="bMove">📋 複製起來（貼到記事本保存）</button>
      <div class="lkSet"><b>手機、電腦想一起用？</b><div class="k">用「連結另一台裝置」，兩台都是同一個帳號，聊天和遊戲自動同步，不會把這台擠掉。</div><button class="btn" id="bLink">連結另一台裝置</button></div></div>`;
  }
  async function copyMove(){
    try{ await navigator.clipboard.writeText(moveText()); toast("複製好了！貼到記事本或備忘錄存起來吧"); SFX.select(); }
    catch(e){ toast("沒辦法自動複製，請把邀請碼和暱稱抄下來", 4000); }
  }
  function showMoveTip(){
    const o = modal(`<h3>📱 先記下來，換手機會用到</h3><p class="k" style="margin:0 0 8px">沒有帳號密碼，換手機時要用這兩個：</p>${moveCard()}
      <button class="btn" id="mvCopy" style="width:100%;margin-top:6px">📋 複製起來</button><button class="btn sub" id="mvOk" style="width:100%;margin-top:8px">我記好了</button>
      <div class="k" style="margin-top:8px;text-align:center">之後也可以在「設定 → 換手機」看到</div>`);
    o.querySelector("#mvCopy").addEventListener("click", copyMove);
    o.querySelector("#mvOk").addEventListener("click", ()=>o.remove());
  }
  // ---- 連結裝置：手機＋電腦一起用同一個帳號（需求 docs/link_device.md，後端 link_*）----
  // 舊裝置：設定 → 換手機 →「連結另一台裝置」產生 6 位數＋QR；新裝置輸入 → 舊裝置按允許 → 新裝置拿到同一個帳號的登入憑證
  const LINK_KEYS = ["mw_theme","mw_font","mw_fsz","mw_anim","mw_wall","mw_sfx","mw_chStyle","mw_tapfx","mw_snow","mw_lobOff","mw_pins","mw_pick_mode",
    "mw_sysKb","mw_kblift","mw_kbLangs","mw_kbHans","mw_kb","mw_kbsize","mw_kbline","mw_kbkeya","mw_kbdark","mw_kbvol","mw_kbvib","mw_kbstyle","mw_kbnum","mw_kbhint","mw_caret","mw_kbsnd","mw_kbsmart","mw_kbsfx","mw_kbpop","mw_imeLearn",
    "mw_newsSeen","mw_offSeen","mw_pcSeen","mw_gSeen","mw_kbSetSeen","mw_instHide"];
  function linkPrefs(){ const o = {}; let n = 0;
    LINK_KEYS.forEach(k => { const v = store.get(k); if(v == null || v.length > 6000 || n + v.length > 14000) return; o[k] = v; n += v.length; });
    if(o.mw_wall === "photo") o.mw_wall = "paws";   // 照片背景太大不帶過去
    return o; }
  function linkApplyPrefs(p){ if(!p || typeof p !== "object") return; Object.keys(p).forEach(k => { if(LINK_KEYS.includes(k) && typeof p[k] === "string") store.set(k, p[k]); }); }
  function devName(){
    const u = navigator.userAgent || "";
    const os = /iPad/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) ? "iPad" : /iPhone/.test(u) ? "iPhone" : /Android/.test(u) ? (/Mobile/.test(u) ? "Android 手機" : "Android 平板") : /Windows|Macintosh|Linux|CrOS/.test(u) ? "電腦" : "裝置";
    const br = /MiuiBrowser|XiaoMi/.test(u) ? "小米瀏覽器" : /Edg\//.test(u) ? "Edge" : /SamsungBrowser/.test(u) ? "三星瀏覽器" : /Firefox|FxiOS/.test(u) ? "Firefox" : /CriOS|Chrome/.test(u) ? "Chrome" : /Safari/.test(u) ? "Safari" : "";
    return (os + " " + br).trim().slice(0, 20);
  }
  const linkErrTxt = e => { const m = String((e && (e.error || e.message)) || e || "");
    return /does not exist|PGRST202|not allowed|404|allowlist/i.test(m) ? "這個功能還在準備中，過幾天再試試看" : m.includes("slow") ? "輸錯太多次了，請 10 分鐘後再試" : m.includes("bad_code") ? "找不到這組數字，或已經過期了，再確認一下"
      : m.includes("self") ? "這是這台自己產生的數字喔，要在「另一台」裝置輸入" : m.includes("no_member") ? "要先加入小窩才能連結" : m.includes("too_big") ? "設定太多了，帶不過去" : "連不上伺服器，等一下再試試"; };
  const linkCodeFmt = c => String(c).replace(/^(\d{3})(\d{3})$/, "$1 $2");
  // 舊裝置：產生數字、等人輸入、問要不要允許
  function linkShow(){
    SFX.tap();
    const o = modal(`<h3>連結另一台裝置</h3><div class="k lkTip">在另一台裝置（例如電腦）打開喵的小窩，按<b>「用已登入的裝置連結」</b>，輸入下面的數字；手機也可以直接用相機掃 QR code。</div>
      <div class="lkBody" id="lkB"><div class="lkWait">${sprite(me.cat || "orange", "loaf")}<div>產生中…</div></div></div>
      <button class="btn sub" id="lkX" style="width:100%;margin-top:10px">取消</button>`, "lkModal");
    const body = o.querySelector("#lkB"); let code = null, exp = 0, done = false, pollT = 0, tickT = 0, asked = false;
    const stop = () => { clearInterval(pollT); clearInterval(tickT); };
    const close = () => { stop(); if(!done && code) B.rpc("link_cancel").catch(() => {}); o.remove(); };
    o.querySelector("#lkX").addEventListener("click", close);
    o.addEventListener("click", e => { if(e.target === o && !done && code) B.rpc("link_cancel").catch(() => {}); if(e.target === o) stop(); });
    const showCode = () => {
      const url = location.origin + location.pathname + "?link=" + code;
      let qr = ""; try{ qr = QR.svg(url, { px: 4, fg: "#3a2a22", bg: "#fffdf7" }); }catch(e){}
      body.innerHTML = `<div class="lkCode">${linkCodeFmt(code)}</div><div class="lkQr">${qr}</div><div class="lkLeft" id="lkLeft"></div>`;
      tickT = setInterval(paintLeft, 1000); paintLeft();
    };
    const paintLeft = () => { const el = o.querySelector("#lkLeft"); if(!el) return; const s = Math.max(0, Math.round((exp - Date.now()) / 1000));
      el.textContent = s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} 內有效・只能用一次` : "";
      if(!s){ stop(); if(!done) expired(); } };
    const expired = () => { body.innerHTML = `<div class="lkWait">${sprite(me.cat || "orange", "sleep")}<div>數字過期了</div></div><button class="btn" id="lkAgain" style="width:100%">再產生一組</button>`;
      body.querySelector("#lkAgain").addEventListener("click", start); };
    const ask = dev => { asked = true; SFX.notify ? SFX.notify() : SFX.tap();
      body.innerHTML = `<div class="lkAsk">${sprite(me.cat || "orange", "surprised")}<div class="lkDev">${esc(dev || "另一台裝置")}</div><div>想登入你的帳號</div></div>
        <div class="k lkWarn">是<b>你自己的裝置</b>才按允許。允許後，那台就能看你們的聊天、用你的名字說話。</div>
        <div class="lkBtns"><button class="btn sub" id="lkNo">不是我</button><button class="btn" id="lkYes">允許</button></div>`;
      body.querySelector("#lkYes").addEventListener("click", async e => { e.target.disabled = true; try{ const r = await B.rpc("link_approve", { p_ok: true }); if(r && r.error) throw r;
        body.innerHTML = `<div class="lkWait">${sprite(me.cat || "orange", "happy")}<div>等那台裝置完成…</div></div>`; }catch(err){ toast(linkErrTxt(err)); expired(); } });
      body.querySelector("#lkNo").addEventListener("click", async () => { try{ await B.rpc("link_approve", { p_ok: false }); }catch(err){}
        done = true; stop(); body.innerHTML = `<div class="lkWait">${sprite(me.cat || "orange", "angry")}<div>已經拒絕了，那台不能登入</div></div>`; o.querySelector("#lkX").textContent = "關掉"; });
    };
    const poll = async () => { if(!o.isConnected){ stop(); return; }
      let r; try{ r = await B.rpc("link_mine"); }catch(e){ return; } if(!r || done) return;
      if(r.state === "claimed" && !asked) ask(r.dev);
      else if(r.state === "ok"){ done = true; stop(); SFX.select && SFX.select();
        body.innerHTML = `<div class="lkWait">${sprite(me.cat || "orange", "love")}<div><b>連結好了！</b><br>兩台都可以用了，聊天和遊戲會自動同步</div></div>`; o.querySelector("#lkX").textContent = "好"; }
      else if(r.state === "none" && code && Date.now() > exp - 1000){ stop(); expired(); } };
    async function start(){ asked = false; done = false; stop();
      body.innerHTML = `<div class="lkWait">${sprite(me.cat || "orange", "loaf")}<div>產生中…</div></div>`;
      try{ const r = await B.rpc("link_new", { p_prefs: linkPrefs() }); if(!r || r.error || !r.code) throw (r || "x");
        code = r.code; exp = r.exp ? new Date(r.exp).getTime() : Date.now() + 300000; showCode(); pollT = setInterval(poll, 3000); }
      catch(e){ body.innerHTML = `<div class="lkWait">${sprite(me.cat || "orange", "cry")}<div>${esc(linkErrTxt(e))}</div></div>`; } }
    start();
  }
  // 新裝置：輸入數字，等原本的裝置允許
  function linkJoin(pre){
    SFX.tap();
    const isMem = !!(B && B.coupleId);
    const o = modal(`<h3>用已登入的裝置連結</h3><div class="lkBody" id="lkB">
      <div class="k lkTip">在<b>原本的裝置</b>打開「設定 → 換手機 → 連結另一台裝置」，輸入那邊顯示的 6 位數字。</div>
      ${isMem ? `<div class="k lkWarn">這台現在是「${esc(me.name || "")}」。連結後會換成另一台裝置的帳號（這台原本的帳號還在小窩裡，之後可以用邀請碼＋暱稱拿回來）。</div>` : ""}
      <input id="lkIn" class="lkIn" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="6 位數字" value="${esc(String(pre || "").replace(/\D/g, "").slice(0, 6))}">
      <div class="err" id="lkErr"></div><button class="btn" id="lkGo" style="width:100%">連結</button></div>
      <button class="btn sub" id="lkX" style="width:100%;margin-top:10px">取消</button>`, "lkModal");
    const body = o.querySelector("#lkB"); let pollT = 0, t0 = 0;
    const stop = () => clearInterval(pollT);
    o.querySelector("#lkX").addEventListener("click", () => { stop(); o.remove(); });
    o.addEventListener("click", e => { if(e.target === o) stop(); });
    const inp = o.querySelector("#lkIn"), err = o.querySelector("#lkErr"), go = o.querySelector("#lkGo");
    inp.addEventListener("input", () => { const v = inp.value.replace(/\D/g, "").slice(0, 6); if(v !== inp.value) inp.value = v; });
    inp.addEventListener("keydown", e => { if(e.key === "Enter") go.click(); });
    go.addEventListener("click", async () => {
      const c = inp.value.replace(/\D/g, ""); if(c.length !== 6){ err.textContent = "是 6 位數字喔"; return; }
      go.disabled = true; err.textContent = "";
      try{ const r = await B.rpc("link_claim", { p_code: c, p_dev: devName() }); if(!r || r.error) throw (r || "x"); }
      catch(e){ go.disabled = false; err.textContent = linkErrTxt(e); return; }
      body.innerHTML = `<div class="lkWait">${sprite("orange", "wave")}<div>請在<b>原本的裝置</b>按「允許」</div><div class="k">這台會顯示成「${esc(devName())}」</div></div>`;
      t0 = Date.now();
      pollT = setInterval(async () => { if(!o.isConnected){ stop(); return; }
        if(Date.now() - t0 > 330000){ stop(); body.innerHTML = `<div class="lkWait">${sprite("orange", "sleep")}<div>等太久了，請在原本的裝置重新產生數字</div></div>`; return; }
        let r; try{ r = await B.rpc("link_poll", { p_code: c }); }catch(e){ return; } if(!r) return;
        if(r.state === "no"){ stop(); body.innerHTML = `<div class="lkWait">${sprite("orange", "cry")}<div>原本的裝置按了「不是我」</div></div>`; }
        else if(r.state === "none"){ stop(); body.innerHTML = `<div class="lkWait">${sprite("orange", "sleep")}<div>數字過期了，請在原本的裝置重新產生</div></div>`; }
        else if(r.state === "ok" && r.access_token){ stop();
          body.innerHTML = `<div class="lkWait">${sprite("orange", "love")}<div><b>連結好了！</b><br>正在進入小窩…</div></div>`;
          try{ ["mw_name","mw_cat","mw_code","mw_buddy"].forEach(k => { try{ localStorage.removeItem(k); }catch(e){} });
            linkApplyPrefs(r.prefs); await B.linkSession(r); SFX.select && SFX.select();
            setTimeout(() => { location.replace(location.pathname + "#home"); location.reload(); }, 700); }
          catch(e){ body.innerHTML = `<div class="lkWait">${sprite("orange", "cry")}<div>登入失敗了，請再試一次</div></div>`; } }
      }, 2000);
    });
    setTimeout(() => { if(inp.value.length === 6) go.click(); else inp.focus(); }, 250);
  }
  // ---- 綁定 Google（12/22，docs/google_link.md）：一個 Google 綁好幾個小窩帳號（最多 10），隨時切換；不綁也照常用 ----
  // 試用階段只有站長小窩看得到（後端 GOOGLE_STAGE=owner）；網址加 ?google=1 也會顯示（新手機用 Google 登入、測試用）
  const GG = { ok:false, on:false, can_link:false, linked:false, n:0, can_switch:true, client_id:"" };
  const gTry = () => { try{ if(/[?&]google=1/.test(location.search)) sessionStorage.setItem("mw_gTry", "1"); return sessionStorage.getItem("mw_gTry") === "1"; }catch(e){ return false; } };
  async function gLoad(){ const r = B.google ? await B.google("GET", "") : { error:"off" };
    if(r && !r.error){ Object.assign(GG, { ok:true, on:!!r.on, can_link:!!r.can_link, linked:!!r.linked, n:+r.n || 0, can_switch: r.can_switch !== false, client_id: String(r.client_id || "") }); }
    else GG.ok = false;
    return GG; }
  const gShow = () => GG.ok && (GG.on || GG.linked || gTry());
  const G_ERR = { off:"這個功能還沒開放", no_member:"要先開好或加入小窩才能綁定", has:"這個帳號已經綁了別的 Google，要先解除綁定", full:"這個 Google 已經綁滿 10 個小窩帳號了",
    not_linked:"這個 Google 還沒有綁定小窩帳號，要先在原本的手機綁定", need_google:"要先用 Google 確認是你本人", bad:"找不到這個帳號，清單更新了，再選一次",
    expired:"放太久了，請再按一次 Google 按鈕", bad_google:"Google 那邊沒有確認成功，請再試一次", auth:"登入過期了，請重新整理", busy:"伺服器忙線中，等一下再試" };
  const gErr = e => G_ERR[e] || "出了點問題，等一下再試";
  let gsiP = null;
  function gsiLoad(){ if(window.google && google.accounts && google.accounts.id) return Promise.resolve(); if(gsiP) return gsiP;
    gsiP = new Promise((ok, no) => { const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true; s.onload = ok; s.onerror = () => { gsiP = null; no(new Error("gsi")); }; document.head.appendChild(s); });
    return gsiP; }
  // Google 自己畫的按鈕（不能自己畫一顆去觸發）；每次顯示都重新要 nonce
  async function gButton(box, onCred){
    if(!box) return;
    if(inAppName){ box.innerHTML = `<div class="gNote">在 ${esc(inAppName)} 裡面 Google 不讓登入，請用 Chrome 或 Safari 打開喵的小窩再按</div>`; return; }
    box.innerHTML = `<div class="gNote">準備 Google 按鈕…</div>`;
    const n = await B.google("POST", "/nonce");
    if(!n || n.error){ box.innerHTML = `<div class="gNote">${esc(gErr(n && n.error))}</div>`; return; }
    if(window.__mock){ box.innerHTML = `<button class="gFake" type="button"><b>G</b>用 Google 帳號繼續（測試）</button>`; box.querySelector("button").onclick = () => onCred(window.__gCred || "cred:test-sub"); return; }
    try{ await gsiLoad(); }catch(e){ box.innerHTML = `<div class="gNote">連不上 Google，請檢查網路再試一次</div>`; return; }
    if(!box.isConnected) return;
    box.innerHTML = ""; const w = document.createElement("div"); w.className = "gGsi"; box.appendChild(w);
    try{
      google.accounts.id.initialize({ client_id: n.client_id || GG.client_id, nonce: n.nonce, auto_select: false, callback: r => { if(r && r.credential) onCred(r.credential); } });
      google.accounts.id.renderButton(w, { type:"standard", theme:"outline", size:"large", text:"continue_with", shape:"pill", locale:"zh_TW", width: Math.max(200, Math.min(320, box.clientWidth || 280)) });
    }catch(e){ box.innerHTML = `<div class="gNote">Google 按鈕出不來，請重新整理再試</div>`; }
  }
  function gConfirm(html, yes, no){ return new Promise(res => { const o = modal(`<div class="gAsk">${html}</div><button class="btn" id="gYes" style="width:100%">${yes || "確定"}</button><button class="btn sub" id="gNo" style="width:100%;margin-top:8px">${no || "取消"}</button>`, "gModal");
    o.querySelector("#gYes").onclick = () => { o.remove(); res(true); }; o.querySelector("#gNo").onclick = () => { o.remove(); res(false); };
    o.addEventListener("click", e => { if(e.target === o) res(false); }); }); }
  function gClear(){ ["mw_name","mw_cat","mw_code","mw_buddy"].forEach(k => { try{ localStorage.removeItem(k); }catch(e){} });
    try{ if(window.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect(); }catch(e){} }
  async function gEnter(sess, msg){ gClear(); try{ await B.linkSession(sess); }catch(e){ toast("登入沒有成功，請再試一次"); return; }
    toast(msg || "換好了！"); if(SFX.select) SFX.select(); setTimeout(() => { location.replace(location.pathname + "#home"); location.reload(); }, 650); }
  const gModeTxt = m => m && MODES[m] ? MODES[m].name : "";
  function gAccRow(a, i){
    const sub = a.code ? `小窩號 <b>${esc(a.code)}</b>${a.mode ? "・" + esc(gModeTxt(a.mode)) : ""}${a.partner ? "・和 " + esc(a.partner) : ""}` : "已經沒有小窩了";
    return `<button class="gAcc ${a.me ? "me" : ""} ${a.code ? "" : "gone"}" data-i="${i}" type="button"><span class="gAC">${sprite(a.cat || "gray", a.code ? "normal" : "sleep")}</span><span class="gAN"><b>${esc(a.name || "（沒有名字）")}</b><small>${sub}</small></span>${a.me ? `<em>現在</em>` : `<i>切換 ›</i>`}</button>`; }
  // 切換帳號（已登入）：不用再跳 Google；這台還沒用 Google 確認過（need_google）就先確認一次
  function gSwitchOpen(){
    const o = modal(`<h3>切換帳號</h3><div class="k">同一個 Google 綁的小窩帳號</div><div class="gList" id="gList"></div><button class="btn sub" id="gX" style="width:100%;margin-top:10px">關閉</button>`, "gModal");
    o.querySelector("#gX").onclick = () => o.remove();
    const L = o.querySelector("#gList");
    const confirmG = () => { L.innerHTML = `<div class="gNote">這台裝置要先用 Google 確認是你本人，才看得到其他帳號。</div><div class="gBox"></div>`;
      gButton(L.querySelector(".gBox"), async cred => { const r = await B.google("POST", "/link", { credential: cred }); if(r.error){ toast(gErr(r.error)); return confirmG(); } GG.can_switch = true; load(); }); };
    const load = async () => { L.innerHTML = `<div class="gNote">讀取中…</div>`;
      const r = await B.google("GET", "/accounts");
      if(r.error === "need_google") return confirmG();
      if(r.error){ L.innerHTML = `<div class="gNote">${esc(gErr(r.error))}</div>`; return; }
      const acc = Array.isArray(r.accounts) ? r.accounts : [];
      L.innerHTML = acc.map(gAccRow).join("") + (acc.length < 2 ? `<div class="gNote">這個 Google 目前只綁了這個帳號。想再開一個小窩，按設定裡的「新增另一個小窩帳號」。</div>` : "");
      L.querySelectorAll("[data-i]").forEach(b => b.onclick = async () => { const a = acc[+b.dataset.i]; if(!a || a.me) return; b.disabled = true; b.classList.add("wait");
        const s = await B.google("POST", "/switch", { uid: a.uid });
        if(s.error === "same"){ o.remove(); return; }
        if(s.error === "need_google") return confirmG();
        if(s.error){ b.disabled = false; b.classList.remove("wait"); toast(gErr(s.error)); if(s.error === "bad") load(); return; }
        o.remove(); gEnter(s, `換到「${a.name || "小窩帳號"}」了`); }); };
    if(GG.linked && !GG.can_switch) confirmG(); else load();
  }
  // 用 Google 登入（新手機、還沒開小窩的畫面）：綁了好幾個帳號就讓他選
  function gLoginOpen(){
    const o = modal(`<h3>用 Google 登入</h3><div class="k">用之前綁定過的 Google，回到你的小窩帳號。</div><div class="gBox" id="gLB"></div><div class="gList" id="gLL"></div><button class="btn sub" id="gX" style="width:100%;margin-top:10px">取消</button>`, "gModal");
    o.querySelector("#gX").onclick = () => o.remove();
    const box = o.querySelector("#gLB"), L = o.querySelector("#gLL");
    const pick = async (tk, a, force) => {
      const s = await B.google("POST", "/login/pick", { ticket: tk, uid: a.uid, force: !!force });
      if(s.error === "same"){ o.remove(); toast("已經是這個帳號了"); return; }
      if(s.error === "has_nest"){
        const ok = await gConfirm(s.linked ? "這台現在的小窩帳號有綁 Google，換過去以後還能用「切換帳號」回來。要換嗎？"
          : `<b class="gWarn">⚠ 這台現在的小窩帳號沒有綁 Google</b><br>換走以後，這個帳號就<b>再也回不來了</b>（裡面的聊天、遊戲紀錄都找不到）。<br>確定要換嗎？`, s.linked ? "換過去" : "我知道，還是要換", "不要換");
        if(ok) return pick(tk, a, true); return; }
      if(s.error){ toast(gErr(s.error)); if(s.error === "expired") start(); return; }
      o.remove(); gEnter(s, `歡迎回來，${a.name || ""}！`); };
    const start = () => { L.innerHTML = "";
      gButton(box, async cred => { const r = await B.google("POST", "/login", { credential: cred });
        if(r.error){ toast(gErr(r.error)); return start(); }
        const acc = Array.isArray(r.accounts) ? r.accounts : [];
        if(!acc.length){ toast(gErr("not_linked")); return start(); }
        if(acc.length === 1) return pick(r.ticket, acc[0]);
        box.innerHTML = ""; L.innerHTML = `<div class="gNote">這個 Google 綁了 ${acc.length} 個小窩帳號，要登入哪一個？</div>` + acc.map(gAccRow).join("");
        L.querySelectorAll("[data-i]").forEach(b => b.onclick = () => pick(r.ticket, acc[+b.dataset.i])); }); };
    start();
  }
  // 設定裡的「Google 帳號」
  function gSetPaint(){ const box = $("gSet"), el = $("gSetIn"); if(!box || !el) return;
    if(!gShow()){ box.classList.add("hidden"); return; } box.classList.remove("hidden");
    const hd = box.querySelector(".setHd"); if(hd && hd._paint) hd._paint();
    if(GG.linked){
      el.innerHTML = `<div class="gStat">${sprite(me.cat || "orange", "happy")}<span><b>已綁定 Google</b><small>這個 Google 綁了 ${GG.n || 1} 個小窩帳號</small></span></div>
        <div class="k">換手機、清掉瀏覽器資料時，用「用 Google 登入」就能回來。</div>
        <button class="btn" id="gSw">切換帳號</button><button class="btn sub" id="gNew">新增另一個小窩帳號</button><button class="btn sub gUn" id="gUn">解除綁定</button>`;
      $("gSw").onclick = () => { SFX.tap(); gSwitchOpen(); };
      $("gNew").onclick = async () => { SFX.tap();
        if(GG.n >= 10){ toast(gErr("full")); return; }
        const ok = await gConfirm(`會先離開<b>現在這個帳號</b>（它有綁 Google，之後用「切換帳號」就能回來），然後開一個新的小窩帳號。<br><br>新的小窩開好後，記得把新帳號<b>也綁上同一個 Google</b>，才能在兩個帳號之間切換。`, "開新的小窩帳號");
        if(!ok) return; store.set("mw_gAddLink", "1"); gClear(); await B.signOutLocal(); location.replace(location.pathname); location.reload(); };
      $("gUn").onclick = async () => { SFX.tap();
        const ok = await gConfirm(`解除以後，<b>這個帳號</b>換手機就不能用 Google 登入了（同一個 Google 綁的其他帳號不受影響）。<br>確定要解除嗎？`, "解除綁定", "不要");
        if(!ok) return; const r = await B.google("POST", "/unlink"); if(r.error){ toast(gErr(r.error)); return; }
        toast("解除了"); await gLoad(); gSetPaint(); };
    } else {
      el.innerHTML = `<div class="k">綁定 Google 以後，換手機、清掉瀏覽器資料都能用 Google 登入回來；一個 Google 可以綁好幾個小窩帳號、隨時切換。<b>不綁也可以照常用。</b></div>
        <div class="gBox" id="gLinkB"></div><div class="k gPriv">只存 Google 給的使用者編號，不存信箱、名字、照片。</div>`;
      gButton($("gLinkB"), async cred => { const r = await B.google("POST", "/link", { credential: cred });
        if(r.error){ toast(gErr(r.error)); gSetPaint(); return; }
        toast("綁定好了！"); if(SFX.select) SFX.select(); await gLoad(); gSetPaint(); });
    } }
  // 從「新增另一個小窩帳號」開好新小窩以後：提醒把新帳號也綁上同一個 Google
  async function gAfterNew(){ if(store.get("mw_gAddLink") !== "1" || !B.coupleId) return; await gLoad(); if(GG.linked){ store.set("mw_gAddLink", ""); return; }
    const o = modal(`<h3>把新帳號也綁上 Google</h3><div class="k">用同一個 Google 綁定，就能在小窩帳號之間切換。</div><div class="gBox" id="gANB"></div><button class="btn sub" id="gX" style="width:100%;margin-top:10px">之後再說</button>`, "gModal");
    o.querySelector("#gX").onclick = () => { store.set("mw_gAddLink", ""); o.remove(); };
    gButton(o.querySelector("#gANB"), async cred => { const r = await B.google("POST", "/link", { credential: cred });
      if(r.error){ toast(gErr(r.error)); return; } store.set("mw_gAddLink", ""); o.remove(); toast(`綁好了！這個 Google 現在有 ${r.n || 2} 個小窩帳號`); if(SFX.select) SFX.select(); gLoad().then(gSetPaint); }); }
  // 站長後台：哪些區塊是打開的（記在這支手機上）
  const admFoldGet = () => { try{ return JSON.parse(localStorage.getItem("adm_fold") || "{}"); }catch(e){ return {}; } };
  const admOpen = (k, d) => { const v = admFoldGet()[k]; return v == null ? d : !!v; };
  const admFoldSet = (k, v) => { try{ const o = admFoldGet(); o[k] = v; localStorage.setItem("adm_fold", JSON.stringify(o)); }catch(e){} };
  // ---- 回報問題給站長 ----
  // ---- 站長信箱（回報＋對話）----
  let fbUnread = 0;
  const fbThread = f => (f.thread && f.thread.length) ? f.thread : [{ by:"u", body:f.body, at:f.created_at }].concat(f.reply ? [{ by:"a", body:f.reply, at:f.replied_at }] : []);
  // 使用者那邊：跟站長後台同一套像素泡泡（自己在右邊、站長在左邊）
  // 回報對話的表情回應（像 IG 私訊）：對方的訊息長按／點兩下／按旁邊的小笑臉就能放一個表情，再按一次同一個就拿掉
  const FB_RX = [["heart", "愛心"], ["thumb", "讚"], ["paw", "貓掌"], ["star", "星星"], ["happy", "開心"], ["cry", "感動"]];
  // 貓掌用自己畫的掌印（粉紅肉球），內建的 paw 圖示太小看不清楚
  const FB_PAW = ["...........S...","..........SYS..","....OOO.OOOS...","...OPPPOPPPO...","...OPLPOPLPO...",".OOOPPPOPPPOOO.","OPPPOOO.OOOPPPO","OPLPO.....OPLPO","OPPPO.....OPPPO",".OOO.......OOO.","....OOOOOOO....","...OPPPPPPPO...","..OPLPPPPPPPO..","..OPPPPPPPPPO..","..OPPPPPPPPPO..","...OPPPOPPPO...","....OOO.OOO...."];
  const fbPawSvg = (() => { const C = { O:"#5a3b2e", P:"#f58fa8", L:"#ffd6e0", S:"#ffd84d", Y:"#fff6b0" }; let r = ""; FB_PAW.forEach((row, y) => [...row].forEach((c, x) => { if(C[c]) r += `<rect x="${x}" y="${y}" width="1.04" height="1.04" fill="${C[c]}"/>`; }));
    return `<svg viewBox="0 0 15 17" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">${r}</svg>`; })();
  const fbRxIc = k => k === "happy" ? sprite("orange", "happy") : k === "cry" ? sprite("white", "cry") : k === "paw" ? fbPawSvg : icon(k);
  const fbRxBadge = t => t.r && FB_RX.some(x => x[0] === t.r) ? `<span class="fbRx" title="${esc((FB_RX.find(x => x[0] === t.r) || [])[1] || "")}">${fbRxIc(t.r)}</span>` : "";
  const fbRxAdd = `<button class="fbRxAdd" aria-label="放表情">${sprite("gray", "happy")}</button>`;
  // ---- 站長信箱附圖片／影片（12/22，後端 docs/feedback_files.md）----
  // 選了先只在手機預覽，按送出才一個一個上傳；拿到 id 再用 RPC 送出（失敗時 id 留著，1 小時內重送不用重傳）
  let FBF = null, FBF_AT = 0;   // 後端狀態 {on,left,max_images,max_videos,image_bytes,video_bytes}
  const fbfStatus = async (force) => { if(!B || !B.fbFileStatus) return { on:false }; if(FBF && !force && Date.now() - FBF_AT < 60000) return FBF;
    try{ FBF = await B.fbFileStatus() || { on:false }; }catch(e){ FBF = { on:false }; } FBF_AT = Date.now(); return FBF; };
  const FBF_ERR = { off:"附加檔案還沒開放", no_member:"要先加入小窩才能附檔案", too_many:"今天傳太多個檔案了，明天再試", too_big:"檔案太大了", bad_type:"不支援這種格式（圖片請用 JPG／PNG，影片請用 MP4／MOV）", full:"站長信箱的空間滿了，先用文字回報喔", auth:"登入過期了，請重新整理再試", busy:"上傳失敗，請檢查網路再試一次", bad_files:"檔案過期了，請重新選一次", too_many_files:"檔案太多了，一次最多 3 張圖片和 1 段影片" };
  const fbfErrTxt = m => { m = String(m || ""); const k = Object.keys(FBF_ERR).find(k => m.includes(k)); return k ? FBF_ERR[k] : null; };
  const fbfMB = b => (b / 1048576).toFixed(b >= 10485760 ? 0 : 1) + " MB";
  // 圖片縮到長邊 1600、JPEG 0.85（順便拿掉拍攝地點）；打不開（例如 HEIC）回 null
  async function fbfShrink(file){
    const url = URL.createObjectURL(file);
    try{ const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
      const w = img.naturalWidth, h = img.naturalHeight; if(!w || !h) return null; const k = Math.min(1, 1600 / Math.max(w, h));
      const c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k);
      const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      return await new Promise(r => c.toBlob(b => r(b), "image/jpeg", .85)); }
    catch(e){ return null; } finally { URL.revokeObjectURL(url); }
  }
  const fbfDur = file => new Promise(r => { const v = document.createElement("video"), u = URL.createObjectURL(file); let t = setTimeout(() => fin(NaN), 6000);
    const fin = d => { clearTimeout(t); URL.revokeObjectURL(u); r(d); }; v.preload = "metadata"; v.muted = true; v.onloadedmetadata = () => fin(v.duration); v.onerror = () => fin(NaN); v.src = u; });
  let fbfGeoTold = false;
  function fbAttach(){
    const A = { items: [], host: null, up: null, st: null };
    const nImg = () => A.items.filter(x => x.kind === "image").length, nVid = () => A.items.filter(x => x.kind === "video").length;
    const left = () => A.st && A.st.left != null ? Math.max(0, A.st.left - A.items.filter(x => !x.id).length) : 99;
    A.has = () => A.items.length > 0;
    A.busy = () => !!A.up;
    A.clear = () => { A.items.forEach(x => URL.revokeObjectURL(x.url)); A.items = []; A.paint(); };
    A.paint = () => { const h = A.host; if(!h || !h.isConnected) return; const st = A.st;
      if(!st || !st.on){ h.innerHTML = ""; return; }
      const mi = st.max_images || 3, mv = st.max_videos || 1;
      h.innerHTML = `<div class="fbAt">${A.items.length ? `<div class="fbAtL">${A.items.map((x, i) => `<div class="fbAtI${x.id ? " ok" : ""}">${x.kind === "image" ? `<img src="${x.url}" alt="">` : `<span class="fbAtV">${icon("vcam")}<small>${x.dur ? Math.round(x.dur) + " 秒" : "影片"}</small></span>`}${A.up ? "" : `<button class="fbAtX" data-rm="${i}" aria-label="拿掉">×</button>`}</div>`).join("")}</div>` : ""}
        ${A.up ? `<div class="fbAtP"><div class="fbAtPb"><i style="width:${Math.round(A.up.p * 100)}%"></i></div><span>上傳中 ${A.up.n}/${A.up.of}</span><button data-abort>取消</button></div>`
          : `<div class="fbAtB"><button type="button" data-pick="image"${nImg() >= mi || !left() ? " disabled" : ""}>${icon("camera")}圖片 ${nImg()}/${mi}</button><button type="button" data-pick="video"${nVid() >= mv || !left() ? " disabled" : ""}>${icon("vcam")}影片 ${nVid()}/${mv}</button><span class="fbAtLeft">${st.left != null ? (left() ? `今天還能附 ${left()} 個` : "今天的附檔用完了") : ""}</span></div>`}</div>`;
      h.querySelectorAll("[data-rm]").forEach(b => b.onclick = e => { e.preventDefault(); const x = A.items.splice(+b.dataset.rm, 1)[0]; if(x) URL.revokeObjectURL(x.url); SFX.tap(); A.paint(); });
      h.querySelectorAll("[data-pick]").forEach(b => b.onclick = e => { e.preventDefault(); SFX.tap(); A.pick(b.dataset.pick); });
      const ab = h.querySelector("[data-abort]"); if(ab) ab.onclick = e => { e.preventDefault(); if(A.up){ A.up.cancel = true; A.up.abort && A.up.abort(); } };
    };
    A.mount = (host, st) => { A.host = host; if(st) A.st = st; A.paint(); };
    A.pick = kind => { const inp = document.createElement("input"); inp.type = "file"; inp.accept = kind === "image" ? "image/*" : "video/*"; if(kind === "image") inp.multiple = true;
      inp.setAttribute("data-nokb", ""); inp.style.display = "none"; document.body.appendChild(inp);
      inp.onchange = async () => { const fs = [...(inp.files || [])]; inp.remove(); const st = A.st || {};
        for(const f of fs){
          if(kind === "image"){ if(nImg() >= (st.max_images || 3)){ toast(`圖片一次最多 ${st.max_images || 3} 張`); break; } if(!left()){ toast("今天的附檔用完了"); break; }
            const b = await fbfShrink(f); if(!b){ toast("這張圖片打不開（可能是 HEIC 格式），截圖後再選一次看看", 4500); continue; }
            if(st.image_bytes && b.size > st.image_bytes){ toast("這張圖片太大了"); continue; }
            A.items.push({ kind:"image", blob:b, url:URL.createObjectURL(b) }); }
          else { if(nVid() >= (st.max_videos || 1)){ toast("影片一次只能附 1 段"); break; } if(!left()){ toast("今天的附檔用完了"); break; }
            if(st.video_bytes && f.size > st.video_bytes){ toast(`影片太大了（最多 ${fbfMB(st.video_bytes)}），剪短一點再試`, 4000); continue; }
            const d = await fbfDur(f); if(d > 30.5){ toast(`影片最長 30 秒喔（這段 ${Math.round(d)} 秒），剪短一點再試`, 4500); continue; }
            A.items.push({ kind:"video", blob:f, url:URL.createObjectURL(f), dur: isFinite(d) ? d : 0 });
            if(!fbfGeoTold){ fbfGeoTold = true; toast("提醒：影片裡可能記著拍攝地點，介意的話先用剪輯 App 另存一份再傳", 5000); } }
        }
        A.paint(); };
      inp.click(); };
    // 依序上傳還沒傳過的，全部成功回傳 id 陣列；失敗或取消回 null（已經傳好的 id 留著，下次不用重傳）
    A.upload = async () => { const todo = A.items.filter(x => !x.id); let n = A.items.length - todo.length;
      A.up = { p:0, n:n + 1, of:A.items.length }; A.paint();
      try{ for(const x of todo){ A.up.n = ++n; A.up.p = 0; A.paint();
          const u = B.fbFileUpload(x.blob, p => { if(A.up){ A.up.p = p; const bar = A.host && A.host.querySelector(".fbAtPb i"); if(bar) bar.style.width = Math.round(p * 100) + "%"; } });
          A.up.abort = u.abort; const r = await u.done;
          if(A.up.cancel || (r && r.error === "abort")){ toast("取消上傳了"); return null; }
          if(!r || r.error || !r.id){ toast(FBF_ERR[r && r.error] || FBF_ERR.busy, 4000); if(r && r.error === "off"){ A.st = { on:false }; FBF = null; } return null; }
          x.id = r.id; if(A.st && A.st.left != null) A.st.left = Math.max(0, A.st.left - 1); }
        return A.items.map(x => x.id); }
      finally { A.up = null; A.paint(); } };
    return A;
  }
  // 對話裡的檔案：先放格子，畫好後 fbFilesLoad 一次問網址（網址 1 小時有效，只放記憶體 50 分鐘）
  const FBF_URL = {};
  const fbAutoBody = t => t.files && t.files.length && /^（(圖片|影片|圖片和影片)）$/.test(String(t.body || "").trim());
  const fbFilesHtml = t => t && Array.isArray(t.files) && t.files.length ? `<div class="fbFs">${t.files.slice(0, 6).map(x => `<span class="fbF ${x.kind === "video" ? "vid" : "img"}" data-fid="${esc(String(x.id || ""))}" data-k="${x.kind === "video" ? "video" : "image"}"><small>讀取中…</small></span>`).join("")}</div>` : "";
  async function fbFilesLoad(root){
    if(!root || !B || !B.fbFileUrls) return; const els = [...root.querySelectorAll(".fbF[data-fid]:not([data-ld])")]; if(!els.length) return;
    els.forEach(e => e.dataset.ld = "1");
    const now = Date.now(), need = [...new Set(els.map(e => e.dataset.fid).filter(id => id && !(FBF_URL[id] && now - FBF_URL[id].at < 3e6)))];
    let got = {}; if(need.length){ got = await B.fbFileUrls(need).catch(() => null); }
    if(got) need.forEach(id => { FBF_URL[id] = { u: got[id] || "", at: now }; });
    els.forEach(e => { const id = e.dataset.fid, c = FBF_URL[id];
      if(!c){ e.innerHTML = `<small>讀不到檔案</small>`; e.dataset.ld = ""; e.classList.add("bad"); return; }
      if(!c.u){ e.innerHTML = `<small>檔案已過期</small>`; e.classList.add("bad"); return; }
      if(e.dataset.k === "video"){ e.innerHTML = `<video controls playsinline preload="metadata" src="${esc(c.u)}"></video>`;
        const v = e.querySelector("video"); v.onerror = () => { e.innerHTML = `<a class="fbFdl" href="${esc(c.u)}" download target="_blank" rel="noopener">${icon("vcam")}這支手機播不了，按這裡下載影片</a>`; }; }
      else { e.innerHTML = `<img src="${esc(c.u)}" alt="圖片" loading="lazy">`; const im = e.querySelector("img");
        im.onerror = () => { e.innerHTML = `<small>讀不到圖片</small>`; e.classList.add("bad"); };
        e.onclick = ev => { ev.stopPropagation(); SFX.tap(); const lb = document.createElement("div"); lb.className = "fbLb"; lb.innerHTML = `<img src="${esc(c.u)}" alt=""><button aria-label="關閉">×</button>`; lb.onclick = () => lb.remove(); document.body.appendChild(lb); }; } });
  }
  const fbUserBubbles = f => `<div class="fbUTh">${fbThread(f).map((t, i) => { const a = t.by === "a", can = a && f.thread && f.thread.length;
    return `<div class="fbM ${a ? "u" : "a"}${t.r ? " hasRx" : ""}" data-i="${i}"${can ? ` data-rx="1"` : ""}>${a ? `<span class="fbMav fbBoss">${icon("crown")}</span>` : ""}<div class="fbMb">${a ? `<b class="fbMn">站長</b>` : ""}${fbAutoBody(t) ? "" : `<div class="fbMt">${esc(bugStrip(t.body).trim())}</div>`}${fbFilesHtml(t)}<i>${agoTxt(t.at)}</i>${fbRxBadge(t)}</div>${can ? fbRxAdd : ""}</div>`; }).join("")}</div>`;
  // 選表情的小泡泡（固定在那則訊息上面）
  function fbRxPick(bub, cur, onPick){
    document.querySelectorAll(".fbRxBar").forEach(x => x.remove());
    const bar = document.createElement("div"); bar.className = "fbRxBar";
    bar.innerHTML = FB_RX.map(([k, n]) => `<button data-k="${k}" class="${k === cur ? "on" : ""}" aria-label="${n}">${fbRxIc(k)}</button>`).join("");
    document.body.appendChild(bar);
    const r = bub.getBoundingClientRect(), bw = bar.offsetWidth, bh = bar.offsetHeight;
    let x = Math.min(Math.max(8, r.left + r.width / 2 - bw / 2), window.innerWidth - bw - 8), y = r.top - bh - 8;
    if(y < 8) y = r.bottom + 8;
    bar.style.left = x + "px"; bar.style.top = y + "px";
    const off = e => { if(bar.contains(e.target)) return; bar.remove(); document.removeEventListener("pointerdown", off, true); };
    setTimeout(() => document.addEventListener("pointerdown", off, true), 0);
    bar.querySelectorAll("[data-k]").forEach(b => b.onclick = e => { e.stopPropagation(); const k = b.dataset.k; bar.remove(); document.removeEventListener("pointerdown", off, true); onPick(k === cur ? "" : k); });
    SFX.tap();
  }
  // 把可以回應的訊息接上：長按、點兩下（愛心）、旁邊的小笑臉
  function fbRxBind(root, f, send, redraw){
    root.querySelectorAll(".fbM[data-rx]").forEach(m => {
      const i = +m.dataset.i, bub = m.querySelector(".fbMb");
      const set = async k => { const th = f.thread, t = th && th[i]; if(!t) return; const was = t.r || "";
        if(k) t.r = k; else delete t.r; redraw(); if(k) SFX.select && SFX.select();
        try{ const r = await send(f.id, i, k); if(r && r.error) throw new Error(r.error); }
        catch(e){ if(was) t.r = was; else delete t.r; redraw(); toast(/feedback_react|function|not.allowed|404/i.test(String(e.message || e)) ? "表情回應還沒開放（要等後端更新）" : "沒有成功，再試一次"); } };
      const pick = () => fbRxPick(bub, (f.thread[i] || {}).r || "", set);
      const add = m.querySelector(".fbRxAdd"); if(add) add.onclick = e => { e.stopPropagation(); pick(); };
      let lt = 0, lastTap = 0, sx = 0, sy = 0;
      bub.addEventListener("pointerdown", e => { sx = e.clientX; sy = e.clientY; clearTimeout(lt); lt = setTimeout(() => { lt = 0; try{ navigator.vibrate && navigator.vibrate(12); }catch(_){} pick(); }, 450); });
      bub.addEventListener("pointermove", e => { if(Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) > 10) clearTimeout(lt); });
      ["pointerup", "pointercancel", "pointerleave"].forEach(ev => bub.addEventListener(ev, () => clearTimeout(lt)));
      bub.addEventListener("contextmenu", e => e.preventDefault());
      bub.addEventListener("click", () => { const now = Date.now(); if(now - lastTap < 320){ lastTap = 0; const c = (f.thread[i] || {}).r; set(c === "heart" ? "" : "heart"); } else lastTap = now; });
    });
  }
  const fbBubbles = (f, uName, aName) => `<div class="fbTh">${fbThread(f).map(t=>`<div class="fbT ${t.by==="a"?"a":"u"}"><div class="fbTH"><b>${esc(t.by==="a" ? aName : uName)}</b><i>${agoTxt(t.at)}</i></div><div class="fbTB">${esc(bugStrip(t.body).trim())}</div></div>`).join("")}</div>`;
  function fbBadges(){
    const bf = $("bFeedback"); if(bf) bf.innerHTML = `📮 站長信箱・回報問題${fbUnread ? ` <span class="fbDot">${fbUnread}</span>` : ""}`;
    const ban = $("fbBan");
    if(route==="home" && !isAdmin && (!!ban) !== (fbUnread>0)) render();
  }
  function checkFb(){
    if(isAdmin || !B || !B.myFeedbackUnread) return;
    B.myFeedbackUnread().then(n=>{ const was = fbUnread; fbUnread = +n || 0; fbBadges();
      if(fbUnread > was) toast(`${sprite("orange","wave")} 站長回覆你的回報了！`, 3500); }).catch(()=>{});
  }
  function askFeedback(){
    SFX.tap();
    const o = modal(`<h3>📮 站長信箱</h3>
      <div id="fbMine"><div class="k" style="text-align:center">讀取中…</div></div>
      <h4 class="fbMH">✏️ 寫新的回報</h4>
      <p class="k" style="margin:0 0 8px;text-align:left">遇到的問題、想要的功能、想請站長幫忙的事，都可以寫在這裡。站長會看到你的暱稱和小窩邀請碼，方便幫你處理。</p>
      <textarea id="fbTxt" maxlength="500" rows="4" placeholder="例如：玩喵喵方塊的時候畫面卡住了…" class="fbTxt"></textarea>
      <div class="fbCnt"><span id="fbN">0</span> / 500</div>
      <div id="fbAtNew"></div>
      <button class="btn" id="fbGo" style="width:100%">送出新回報</button><button class="btn sub" id="fbNo" style="width:100%;margin-top:8px">關閉</button>`, "fbModal");
    const tooMany = m => m.includes("too_many_files") ? FBF_ERR.too_many_files : m.includes("too_many") ? "一小時最多只能傳 10 則喔，晚點再試" : null;
    // 附圖片／影片：後端開了才顯示（每個回覆框各一組）
    let fst = null; const atNew = fbAttach(), atRe = {};
    fbfStatus(true).then(st => { fst = st; if(!o.isConnected) return; atNew.mount(o.querySelector("#fbAtNew"), st); Object.values(atRe).forEach(a => a.mount(a.host, st)); });
    // 有檔案：先上傳再用 feedback_send_files；沒有：照舊
    const sendWith = async (at, id, t) => { if(!at.has()) return id == null ? B.sendFeedback(t) : B.feedbackFollowup(id, t);
      const ids = await at.upload(); if(!ids) return "cancel"; await B.feedbackSendFiles(id, t, ids); at.clear(); };
    const drawMine = () => B.myFeedback && B.myFeedback().then(list=>{ const el = o.querySelector("#fbMine"); if(!el) return;
      if(!list || !list.length){ el.innerHTML = ""; return; }
      el.innerHTML = `<h4 class="fbMH" style="margin-top:4px">💬 我和站長的對話</h4><p class="fbRxHint">長按站長的訊息（或按旁邊的小貓）可以放表情</p>` + list.map(f=>{ const th = fbThread(f), hasA = th.some(t=>t.by==="a"), last = th[th.length-1];
        return `<div class="fbMI ${f.user_seen===false?"new":""}" data-id="${f.id}"><div class="fbUH">${f.user_seen===false ? `<span class="fbNew">新回覆</span>` : ""}${f.done ? `<em class="fbS done">已處理</em>` : f.wip ? `<em class="fbS wip">處理中</em>` : ""}<i>${new Date(f.created_at).toLocaleDateString("zh-TW", { month:"numeric", day:"numeric" })} 的回報</i></div>${fbUserBubbles(f)}
          ${f.wip && !f.done ? `<div class="fbMW fbWipU">🔧 站長正在處理中，好了會再告訴你</div>` : last.by==="u" ? `<div class="fbMW">${hasA ? "站長看到會再回覆你 🐾" : "站長還沒回覆，看到會盡快處理 🐾"}</div>` : ""}
          <div class="fbRe hidden"><textarea maxlength="500" rows="2" placeholder="${hasA ? "回覆站長…" : "想補充什麼？"}"></textarea><div class="fbAtRe"></div><div class="admFbA"><button data-a="cancel">取消</button><button data-a="send" class="pri">送出</button></div></div>
          <div class="admFbA fbActs"><button data-a="reply">${hasA ? "💬 回覆站長" : "✏️ 補充"}</button></div></div>`; }).join("");
      el.querySelectorAll(".fbMI").forEach(it=>{ const id = +it.dataset.id, rb = it.querySelector(".fbRe"), acts = it.querySelector(".fbActs"), ta2 = rb.querySelector("textarea");
        { const f = list.find(x => x.id === id); if(f && B.fbReact){ const redraw = () => { const old = it.querySelector(".fbUTh"); const tmp = document.createElement("div"); tmp.innerHTML = fbUserBubbles(f); const nu = tmp.firstElementChild; old.replaceWith(nu); fbRxBind(nu, f, B.fbReact, redraw); fbFilesLoad(nu); };
          fbRxBind(it.querySelector(".fbUTh"), f, B.fbReact, redraw); } }
        const at = atRe[id] = atRe[id] || fbAttach(); at.mount(rb.querySelector(".fbAtRe"), fst);
        acts.querySelector('[data-a="reply"]').addEventListener("click", ()=>{ SFX.tap(); rb.classList.remove("hidden"); acts.classList.add("hidden"); ta2.focus(); });
        rb.querySelector('[data-a="cancel"]').addEventListener("click", ()=>{ rb.classList.add("hidden"); acts.classList.remove("hidden"); });
        rb.querySelector('[data-a="send"]').addEventListener("click", async e=>{ const t = ta2.value.trim(), at = atRe[id]; if(!t && !at.has()){ toast("先寫一點內容喔"); return; }
          if(!B.feedbackFollowup){ toast("網站還沒設定好回覆功能"); return; } if(at.busy()) return;
          const b = e.currentTarget; b.disabled = true; b.textContent = "送出中…";
          try{ const r = await sendWith(at, id, t); if(r === "cancel"){ b.disabled = false; b.textContent = "送出"; return; } SFX.select(); toast("送出了，站長看到會回覆你 🐾"); drawMine(); }
          catch(err){ console.error(err); b.disabled = false; b.textContent = "送出"; const m = String(err.message||err);
            toast(tooMany(m) || fbfErrTxt(m) || (m.includes("too_long") ? "這則對話太長了，請寫一則新的回報" : /feedback_followup|function/i.test(m) ? "網站還沒設定好回覆功能（更新 14）" : "送出失敗，請檢查網路再試一次"), 4000); } });
      });
      fbFilesLoad(el);
      if(B.myFeedbackSeen && list.some(f=>f.user_seen===false)) B.myFeedbackSeen().then(()=>{ fbUnread = 0; fbBadges(); });
    }).catch(()=>{ const el = o.querySelector("#fbMine"); if(el) el.innerHTML = ""; });
    drawMine();
    const ta = o.querySelector("#fbTxt"); ta.addEventListener("input", ()=>{ o.querySelector("#fbN").textContent = ta.value.length; });
    o.querySelector("#fbNo").addEventListener("click", ()=>o.remove());
    o.querySelector("#fbGo").addEventListener("click", async ()=>{
      const t = ta.value.trim(); if(!t && !atNew.has()){ toast("先寫一點內容喔"); return; } if(atNew.busy()) return;
      const b = o.querySelector("#fbGo"); b.disabled = true; b.textContent = "送出中…";
      try{ const r = await sendWith(atNew, null, t); if(r === "cancel"){ b.disabled = false; b.textContent = "送出新回報"; return; } SFX.select(); toast("送出了 🐾 謝謝你！站長看到會盡快處理"); ta.value = ""; o.querySelector("#fbN").textContent = "0"; b.disabled = false; b.textContent = "送出新回報"; drawMine(); }
      catch(e){ console.error(e); b.disabled = false; b.textContent = "送出新回報";
        const m = String(e.message||e); toast(tooMany(m) || fbfErrTxt(m) || (/send_feedback|function/i.test(m) ? "網站還沒設定好回報功能" : "送出失敗，請檢查網路再試一次"), 4000); }
    });
  }

  // 開 App 失敗時的說明：網路／伺服器忙的錯誤換成看得懂的話，並自動再試
  const bootErrNet = e => { const m = String((e && e.message) || e || ""); return m === "auth_busy" || /fetch|network|timeout|timed out|load failed|502|503|504|gateway|unavailable/i.test(m); };
  const bootErrTxt = e => { const m = String((e && e.message) || e || "");
    if(m === "auth_busy") return "伺服器有點忙，暫時確認不到你的登入。<b>你的帳號和資料都還在</b>，請過一下再試，不要清掉瀏覽器資料喔。";
    if(bootErrNet(e)) return "連不上伺服器，可能是網路不穩或伺服器在忙。<b>你的資料都還在</b>，等一下再試試看。";
    return esc(m); };
  // ---- 在 LINE／IG／脆 裡面開的人：首頁提醒用「連結裝置」把小窩搬到 Chrome／Safari（12/12）----
  // 這些 App 內的瀏覽器有自己的儲存空間，換瀏覽器就找不到小窩；連結裝置可以把同一個帳號帶過去
  function iaHomeHtml(){
    if(!inAppName) return "";
    try{ if(+localStorage.getItem("mw_iaHide") > Date.now()) return ""; }catch(e){}
    const br = isIOS ? "Safari" : "Chrome";
    return `<div class="box iaHome" id="iaHome"><div class="iaHd">${sprite(me.cat || "orange", "surprised")}<div><b>你現在是在「${inAppName}」裡面用小窩</b><small>${inAppName} 清掉資料、或改用 ${br} 打開時，會找不到這個小窩</small></div></div>
      <div class="iaSteps"><div><i>1</i>${isIOS ? `按「複製網址」，打開 Safari 貼上` : `按「用 Chrome 開」`}</div><div><i>2</i>在 ${br} 那邊按「用已登入的裝置連結」</div><div><i>3</i>回來這裡按「產生連結數字」，輸入到 ${br}</div></div>
      <div class="iaBtns">${isIOS ? `<button class="btn sub" id="iaCopy">複製網址</button>` : `<button class="btn sub" id="iaOut">用 Chrome 開</button>`}<button class="btn" id="iaLink">產生連結數字</button></div>
      <button class="iaX" id="iaX">之後再說</button></div>`;
  }
  function iaHomeBind(){
    const r = $("iaHome"); if(!r) return;
    const url = location.origin + location.pathname;
    const o = r.querySelector("#iaOut"); if(o) o.addEventListener("click", () => { SFX.tap(); openOutside(); });
    const c = r.querySelector("#iaCopy"); if(c) c.addEventListener("click", async () => { SFX.tap(); try{ await navigator.clipboard.writeText(url); c.textContent = "已複製！"; }catch(e){ prompt("長按複製這個網址：", url); } });
    r.querySelector("#iaLink").addEventListener("click", () => linkShow());
    r.querySelector("#iaX").addEventListener("click", () => { try{ localStorage.setItem("mw_iaHide", String(Date.now() + 3 * 86400e3)); }catch(e){} r.remove(); });
  }
  // ---- 已經在小窩裡又點了別的小窩的邀請連結（12/12）----
  // 以前會直接進「加入小窩」畫面，加入後就離開原本的小窩；原本的小窩只剩自己的話會整個被刪掉、紀錄救不回來
  async function switchAsk(mem, code){
    let n = 0; try{ n = ((await B.members()) || []).length; }catch(e){}
    const alone = n <= 1;
    const v = $("view");
    v.innerHTML = `<div class="box form swAsk"><div class="preview">${sprite(mem.cat || "orange", "surprised")}</div>
      <h2>你已經有小窩了</h2>
      <p>你現在在小窩 <b>${esc(mem.code)}</b>（暱稱「${esc(mem.name || "")}」）。<br>這個連結是邀請你加入<b>另一個</b>小窩 <b>${esc(String(code).toUpperCase().slice(0, 8))}</b>。</p>
      <div class="swWarn">${alone
        ? `<b>現在的小窩只有你一個人。</b><br>加入新的小窩後，現在的小窩和裡面的紀錄（遊戲進度、記事、記帳、星星罐…）<b>會全部刪掉，救不回來</b>。`
        : `加入新的小窩後，你會<b>離開現在的小窩</b>，在那裡的遊戲進度和紀錄不會跟著你過去。`}
        <br>一個帳號同時只能在一個小窩。</div>
      <button class="btn" id="swStay" style="width:100%">回到我的小窩</button>
      <button class="btn sub" id="swGo" style="width:100%;margin-top:8px">我知道，還是要換小窩</button></div>`;
    $("swStay").addEventListener("click", () => { location.replace(location.pathname + "#home"); location.reload(); });
    const go = $("swGo");
    go.addEventListener("click", () => {
      if(go.dataset.arm !== "1"){ go.dataset.arm = "1"; go.textContent = alone ? "再按一次：刪掉現在的小窩並換過去" : "再按一次確定換小窩"; return; }
      onboarding(code);
    });
  }
  // ---- 六日修 bug 回報區（每天都能傳，站長每週六、日統一修）----
  // 送出時內容最前面加上 BUG_TAG，後台靠這個認出是六日回報（不用改資料庫）
  const BUG_TAG = "【六日回報】";
  const isBugFb = f => String((fbThread(f)[0] || {}).body || f.body || "").startsWith(BUG_TAG);
  const bugStrip = t => String(t || "").startsWith(BUG_TAG) ? String(t).slice(BUG_TAG.length) : t;
  const BUG_KIND = [["stuck","畫面卡住／打不開"],["game","遊戲怪怪的"],["lost","資料或東西不見了"],["send","訊息傳不出去"],["look","畫面跑掉、看不清楚"],["other","其他問題"]];
  const tpWeekday = () => new Date(Date.now() + 8*3600e3).getUTCDay();   // 台灣時間星期幾（0＝日）
  function bugCardHtml(){
    const wd = tpWeekday(), fixDay = wd === 0 || wd === 6;
    const days = ["一","二","三","四","五","六","日"].map((d, i) => { const n = (i + 1) % 7;
      return `<i class="${n === 0 || n === 6 ? "fx" : ""}${n === wd ? " td" : ""}">${d}</i>`; }).join("");
    return `<button class="box bugCard${fixDay ? " today" : ""}" id="bugCard" data-notap>
      <span class="bugArt">${sprite(me.cat || "orange", fixDay ? "wave" : "happy")}<span class="bugW">${icon("wrench", { G:"#9aa7b0", L:"#e4ebef" })}</span></span>
      <span class="bugT"><b>六日修 bug 回報區</b><small>遇到問題寫這裡，六日統一修</small><span class="bugDays">${days}</span></span>
      <span class="bugGo">${fixDay ? "今天在修" : "我要回報"}</span></button>`;
  }
  function bugCardBind(){ const b = $("bugCard"); if(b) b.addEventListener("click", () => bugReport()); }
  function bugReport(){
    SFX.tap();
    const gl = games.filter(g => !g.wip && !g.owner);
    const gArt = g => window.GameArt && GameArt[g.id] ? `<span class="ga">${GameArt[g.id]()}</span>` : `<span class="gaI">${g.icon ? g.icon() : ""}</span>`;
    const WH = [["首頁", icon("home")], ["聊天室", icon("chat")], ["設定", icon("gear")], ["鍵盤", icon("keys")], ["遊戲", icon("play")], ["其他地方", icon("qmark")]];
    const o = modal(`<h3>六日修 bug 回報區</h3>
      <div class="bugHd">${sprite("orange", "wave")}<div>每天都可以傳，站長<b>每週六、日</b>統一修。<br>站長會回覆你，回覆時間看站長的作息，請耐心等等 🐾</div></div>
      <h4 class="fbMH">1. 遇到什麼問題？</h4><div class="bugChips" id="bugK">${BUG_KIND.map(([k, t]) => `<button data-k="${k}">${t}</button>`).join("")}</div>
      <h4 class="fbMH">2. 在哪裡發生的？</h4><div class="bugWh" id="bugW">${WH.map(([w, ic]) => `<button data-w="${w}"><i>${ic}</i>${w}</button>`).join("")}</div>
      <div class="bugGs hidden" id="bugG"><div class="bugGsT">是哪個遊戲？</div><div class="bugGsL">${gl.map(g => `<button data-g="${esc(g.name)}"><i>${gArt(g)}</i><span>${esc(g.name)}</span></button>`).join("")}</div></div>
      <h4 class="fbMH">3. 發生了什麼事？</h4>
      <textarea id="bugTxt" maxlength="380" rows="4" class="fbTxt" placeholder="例如：按開始以後畫面就不動了，重新整理也一樣…"></textarea>
      <div class="fbCnt"><span id="bugN">0</span> / 380</div>
      <p class="k bugDev">會一起送出：你的暱稱、小窩邀請碼、手機和瀏覽器（${esc(devName())}），方便站長找問題。</p>
      <div class="err" id="bugErr"></div>
      <button class="btn" id="bugGo" style="width:100%">送出回報</button>
      <button class="btn sub" id="bugMine" style="width:100%;margin-top:8px">看我和站長的對話</button>
      <button class="btn sub" id="bugNo" style="width:100%;margin-top:8px">關閉</button>`, "fbModal bugModal");
    let kind = "", wh = "", wg = "";
    const gBox = o.querySelector("#bugG");
    o.querySelectorAll("#bugW [data-w]").forEach(b => b.addEventListener("click", () => { SFX.tap(); wh = b.dataset.w;
      o.querySelectorAll("#bugW [data-w]").forEach(x => x.classList.toggle("on", x === b));
      gBox.classList.toggle("hidden", wh !== "遊戲"); if(wh === "遊戲") setTimeout(() => gBox.scrollIntoView({ block:"nearest", behavior:"smooth" }), 30); }));
    o.querySelectorAll("#bugG [data-g]").forEach(b => b.addEventListener("click", () => { SFX.tap(); wg = b.dataset.g;
      o.querySelectorAll("#bugG [data-g]").forEach(x => x.classList.toggle("on", x === b)); }));
    o.querySelectorAll("#bugK [data-k]").forEach(b => b.addEventListener("click", () => { SFX.tap(); kind = b.dataset.k; o.querySelectorAll("#bugK [data-k]").forEach(x => x.classList.toggle("on", x === b)); }));
    const ta = o.querySelector("#bugTxt"), err = o.querySelector("#bugErr");
    ta.addEventListener("input", () => { o.querySelector("#bugN").textContent = ta.value.length; });
    o.querySelector("#bugNo").addEventListener("click", () => o.remove());
    o.querySelector("#bugMine").addEventListener("click", () => { o.remove(); askFeedback(); });
    o.querySelector("#bugGo").addEventListener("click", async () => {
      const w = wh === "遊戲" ? wg : wh, t = ta.value.trim();
      if(!kind){ err.textContent = "先選一下遇到什麼問題喔"; return; }
      if(!wh){ err.textContent = "選一下在哪裡發生的喔"; return; }
      if(!w){ err.textContent = "選一下是哪個遊戲喔"; return; }
      if(!t){ err.textContent = "寫一點發生了什麼事，站長才找得到問題"; return; }
      err.textContent = "";
      const kt = (BUG_KIND.find(x => x[0] === kind) || [, ""])[1];
      const body = `${BUG_TAG}${kt}｜${w}\n${t}\n（${devName()}）`.slice(0, 500);
      const b = o.querySelector("#bugGo"); b.disabled = true; b.textContent = "送出中…";
      try{ await B.sendFeedback(body); SFX.select();
        o.querySelector(".cmBox").innerHTML = `<div class="bugOk">${sprite("orange", "love")}<b>收到了，謝謝你！</b><div>站長會在<b>週六、日</b>修，回覆會出現在「站長信箱」，手機也會收到通知。</div><button class="btn" id="bugOkX" style="width:100%">好</button></div>`;
        o.querySelector("#bugOkX").addEventListener("click", () => o.remove()); }
      catch(e){ console.error(e); b.disabled = false; b.textContent = "送出回報"; const m = String(e.message || e);
        err.textContent = m.includes("too_many") ? "一小時最多只能傳 10 則喔，晚點再試" : "送出失敗，請檢查網路再試一次"; }
    });
  }
  // ---- 站長後台 ----
  let isAdmin = false, admRole = "boss", admTab = "new", admTimer = 0;
  const isBoss = () => admRole === "boss";
  const agoTxt = t => { const d = (Date.now() - new Date(t).getTime())/1000; return d < 60 ? "剛剛" : d < 3600 ? `${Math.floor(d/60)} 分鐘前` : d < 86400 ? `${Math.floor(d/3600)} 小時前` : d < 86400*30 ? `${Math.floor(d/86400)} 天前` : new Date(t).toLocaleDateString("zh-TW"); };
  let admUsersData = null, admQ = "", admSort = "recent", admShow = 20, admMode = "all", admUOpen = "";
  const seenTxt = t => { const d = (Date.now() - new Date(t).getTime())/1000; return d < 3600 ? "1 小時內" : d < 86400 ? `${Math.floor(d/3600)} 小時前` : `${Math.floor(d/86400)} 天前`; };
  const idleDays = t => Math.floor((Date.now() - new Date(t).getTime())/86400000);
  function drawUsers(){
    const el = $("admUL"); if(!el || !admUsersData) return;
    const q = admQ.trim().toLowerCase();
    let list = admUsersData.filter(n=>!q || String(n.code||"").toLowerCase().includes(q) || (n.members||[]).some(m=>String(m.name||"").toLowerCase().includes(q)));
    // 依小窩模式分開看（數字是搜尋後的數量）
    const mOf = n => validMode(n.mode), cnt = {}; list.forEach(n=>{ cnt[mOf(n)] = (cnt[mOf(n)]||0) + 1; });
    if(admMode !== "all" && !MODES[admMode]) admMode = "all";
    const modeBar = `<div class="admModes">${[["all","全部",list.length]].concat(Object.keys(MODES).map(k=>[k, MODES[k].name.replace("模式",""), cnt[k]||0])).map(([k,t,c])=>`<button data-md="${k}" class="${admMode===k?"on":""}">${t}<small>${c}</small></button>`).join("")}</div>`;
    if(admMode !== "all") list = list.filter(n=>mOf(n)===admMode);
    const ts = n => new Date(n.last_at||n.created_at).getTime();
    if(admSort==="idle") list = list.slice().sort((a,b)=>ts(a)-ts(b));
    else if(admSort==="new") list = list.slice().sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
    else list = list.slice().sort((a,b)=>ts(b)-ts(a));
    const shown = list.slice(0, admShow);
    el.innerHTML = modeBar + `<div class="k admNote" style="margin:4px 0 6px">${q ? `找到 ${list.length} 個小窩` : `${admMode==="all" ? "共" : MODES[admMode].name.replace("模式","") + "小窩"} ${list.length} 個・${list.reduce((s,n)=>s+(n.members||[]).length,0)} 個人`}</div>`
      + (shown.length ? `<table class="admUT"><tr><th>邀請碼</th><th>模式</th><th>成員</th><th>最後上線</th></tr>` + shown.map(n=>{ const ms = n.members||[], md = MODES[n.mode] || MODES.couple, idle = idleDays(n.last_at||n.created_at), open = admUOpen === n.id;
        const last = ms.reduce((t, m) => Math.max(t, m.seen ? new Date(m.seen).getTime() : 0), 0), ld = last ? idleDays(last) : 999;
        return `<tr class="auR ${open ? "on" : ""} ${n.owner?"own":""}" data-uo="${esc(n.id)}"><td><b>${esc(n.code||"")}</b></td><td><i class="admSw" style="background:${n.owner ? "#f6c45f" : ADM_MC[validMode(n.mode)] || "#ccc"}"></i>${n.owner ? "站長" : esc(md.name.replace("模式",""))}</td><td class="auM">${ms.length ? ms.map(m => esc(m.name || "？")).join("、") : "－"}</td><td class="${ld>=60?"old":ld>=14?"mid":""}">${last ? seenTxt(last) : "－"}</td></tr>
        <tr class="auD" ${open ? "" : "hidden"}><td colspan="4"><div class="admN ${n.owner?"own":""}" data-id="${esc(n.id)}">
          <div class="admNH"><span class="admMT">${n.owner ? "👑 站長" : esc(md.name)}</span><b class="cpy" data-c="${esc(n.code||"")}">${esc(n.code||"")}</b><i>開了 ${Math.max(0, idleDays(n.created_at))} 天・${n.msgs||0} 則訊息</i></div>
          ${ms.map(m=>{ const d = idleDays(m.seen); return `<div class="admU" data-uid="${esc(m.uid)}"><span class="admUC">${sprite(m.cat||"orange","normal")}</span><div class="admUN"><b>${esc(m.name||"（沒有暱稱）")}</b><i class="${d>=60?"old":d>=14?"mid":""}">上線：${seenTxt(m.seen)}</i></div>${isBoss() && !n.owner && ms.length>1 ? `<button class="admUX" data-a="rm">移出</button>` : ""}</div>`; }).join("")}
          ${!n.owner && n.mode!=="solo" && ms.length<2 ? `<div class="k admNote">等另一個人加入中・等了 ${Math.max(0, idleDays(n.created_at))} 天（滿 14 天又沒動靜會自動刪除）</div>` : ""}
          ${!n.owner ? `<div class="admFbA"><span class="k admIdle">${idle>=60 ? `⚠ ${idle} 天沒人用，滿 90 天自動刪除` : ""}</span>${isBoss() ? `<button data-a="delnest">🗑 刪除小窩</button>` : ""}</div>` : ""}</div></td></tr>`; }).join("") + `</table><div class="k admNote">點一列看詳細、複製邀請碼、移出或刪除</div>`
        : `<div class="k" style="text-align:center;padding:10px">${q ? "找不到符合的使用者" : admMode!=="all" ? "這種小窩還沒有人開" : "還沒有人開小窩"}</div>`)
      + (list.length > admShow ? `<button class="btn sub" id="admMore" style="width:100%;margin-top:6px">顯示更多（還有 ${list.length-admShow} 個）</button>` : "");
    const more = $("admMore"); if(more) more.addEventListener("click", ()=>{ admShow += 20; drawUsers(); });
    el.querySelectorAll(".auR").forEach(r => r.addEventListener("click", () => { SFX.tap(); const id = r.dataset.uo, d = r.nextElementSibling; const op = d.hidden;
      el.querySelectorAll(".auR.on").forEach(x => { x.classList.remove("on"); x.nextElementSibling.hidden = true; });
      if(op){ r.classList.add("on"); d.hidden = false; admUOpen = id; } else admUOpen = ""; }));
    el.querySelectorAll(".admModes [data-md]").forEach(b=>b.addEventListener("click", ()=>{ if(admMode===b.dataset.md) return; admMode = b.dataset.md; admShow = 20; SFX.tap(); drawUsers(); }));
    el.querySelectorAll(".admN").forEach(card=>{ const n = admUsersData.find(x=>x.id===card.dataset.id); if(!n) return;
      const names = (n.members||[]).map(m=>`「${esc(m.name||"沒有暱稱")}」`).join("和") || "這個";
      const dn = card.querySelector('[data-a="delnest"]');
      if(dn) dn.addEventListener("click", ()=>admConfirm(`🗑 刪除小窩`, `確定要刪除${names}的小窩（${esc(n.code||"")}）嗎？<br><br>聊天、遊戲紀錄、記事都會一起刪掉，<b>沒辦法復原</b>。<br>對方下次打開 App 會回到一開始的畫面。`, "刪除小窩",
        async ()=>{ await B.adminDeleteNest(n.id); admUsersData = admUsersData.filter(x=>x!==n); toast("小窩刪除了"); }));
      card.querySelectorAll('[data-a="rm"]').forEach(b=>{ const u = b.closest(".admU").dataset.uid, m = (n.members||[]).find(x=>x.uid===u);
        b.addEventListener("click", ()=>admConfirm(`把人移出小窩`, `確定要把「${esc(m.name||"沒有暱稱")}」移出小窩（${esc(n.code||"")}）嗎？<br><br>ta 下次打開 App 會回到一開始的畫面，小窩和另一個人的資料會留著。<br><span class="k">如果 ta 還記得邀請碼，還是可以重新加入；要完全擋掉，請刪除整個小窩。</span>`, "移出",
          async ()=>{ await B.adminRemoveMember(u); n.members = n.members.filter(x=>x.uid!==u); toast(`已經把 ${esc(m.name||"ta")} 移出小窩`); })); });
    });
  }
  function admConfirm(title, html, okTxt, fn){
    SFX.tap(); clearInterval(admTimer);
    const o = modal(`<h3>${title}</h3><p style="text-align:left;line-height:1.7">${html}</p><button class="btn danger" id="acOk" style="width:100%">${okTxt}</button><button class="btn sub" id="acNo" style="width:100%;margin-top:8px">取消</button>`);
    o.querySelector("#acNo").addEventListener("click", ()=>o.remove());
    o.querySelector("#acOk").addEventListener("click", async e=>{ const b = e.currentTarget; b.disabled = true; b.textContent = "處理中…";
      try{ await fn(); o.remove(); drawUsers(); SFX.select(); }
      catch(err){ console.error(err); b.disabled = false; b.textContent = okTxt; const m = String(err.message||err);
        toast(m.includes("not_boss") ? "只有站長本人可以做這件事" : m.includes("owner_nest") ? "站長自己的小窩不能刪" : /admin_|function/i.test(m) ? "資料庫還沒加上這個功能（更新 15）" : m.includes("not_found") ? "找不到這個人，可能已經離開了" : "沒有成功，再試一次", 4000); } });
  }
  // 後台：點邀請碼就複製
  async function copyText(t){ try{ await navigator.clipboard.writeText(t); return true; }catch(e){ try{ const ta = document.createElement("textarea"); ta.value = t; ta.setAttribute("data-nokb", ""); ta.readOnly = true; ta.style.cssText = "position:fixed;left:-9999px"; document.body.appendChild(ta); ta.select(); const ok = document.execCommand("copy"); ta.remove(); return ok; }catch(e2){ return false; } } }
  document.addEventListener("click", async e => { const c = e.target.closest && e.target.closest(".cpy[data-c]"); if(!c || !c.dataset.c) return; e.stopPropagation(); const ok = await copyText(c.dataset.c); SFX.tap(); toast(ok ? `已複製 ${esc(c.dataset.c)}` : `邀請碼：${esc(c.dataset.c)}`, ok ? 1800 : 6000); c.classList.add("copied"); setTimeout(() => c.classList.remove("copied"), 900); });
  /* ---- 後台「小窩待遇」（update_128）：幫小窩開 VIP／全部小貓／參加排行／女僕貓、VIP 名單、一鍵補送禮包 ----
     PK 放在外面，後台自動重畫也不會不見 */
  const PK = { code:"", info:null, list:null, err:"", arm:"", armT:0 };
  const PK_KEYS = [
    ["vip", "VIP 小窩", "全部小貓都能用、送滿貓幣家具娃娃和壽星貓", "crown"],
    ["allcats", "全部小貓", "限定小貓都能選（不送東西）", "paw"],
    ["maid", "女僕貓", "全家都能選女僕貓，第一次打開會跳禮物視窗", "gift"],
  ];
  const pkMiss = e => /does not exist|PGRST202|Could not find/.test(String(e && e.message || e));
  const pkErr = e => pkMiss(e) ? "後端還沒跑更新 128" : "沒有成功：" + String(e && e.message || e).slice(0, 60);
  const pkMode = m => (MODES[m] && MODES[m].name) || "小窩";
  const pkDay = t => t ? new Date(t).toLocaleDateString("zh-TW", { month:"numeric", day:"numeric" }) : "";
  function pkTags(n){ return PK_KEYS.filter(k => n[k[0]]).map(k => `<i class="pkT pkT_${k[0]}">${k[1]}</i>`).join(""); }
  function pkCardHtml(){
    if(PK.err) return `<div class="k">${esc(PK.err)}</div>`;
    const n = PK.info; if(!n) return "";
    if(!n.ok) return `<div class="k">${n.reason === "not_found" ? "找不到這個邀請碼" : "沒有成功"}</div>`;
    const cats = (n.members || []).map(m => `<span class="pkM">${sprite(m.cat || "orange", "normal")}<b>${esc(m.name || "")}</b></span>`).join("");
    return `<div class="pkCard"><div class="pkHd"><span class="cpy pkCode" data-c="${esc(n.code)}">${esc(n.code)}</span><span class="pkMd">${esc(pkMode(n.mode))}</span><span class="pkLast">最後使用 ${pkDay(n.last)}</span></div>
      <div class="pkCats">${cats || `<div class="k">還沒有人</div>`}</div>
      ${n.owner ? `<div class="k">這是站長小窩，本來就全部都有</div>` : PK_KEYS.map(k => `<button class="pkRow ${n[k[0]] ? "on" : ""} ${PK.arm === k[0] ? "arm" : ""}" data-pk="${k[0]}"><span class="pkIc">${icon(k[3])}</span><span class="pkTx"><b>${k[1]}</b><small>${PK.arm === k[0] ? (n[k[0]] ? "再按一次關掉" : "再按一次打開") : k[2]}</small></span><span class="pkSw"><i></i></span></button>`).join("")}
      ${!n.owner && PK.cfb != null ? `<button class="pkRow ${PK.cfb ? "" : "on"} ${PK.arm === "cf" ? "arm" : ""}" data-pkcf="1"><span class="pkIc">${icon("camera")}</span><span class="pkTx"><b>可以傳照片和語音</b><small>${PK.arm === "cf" ? (PK.cfb ? "再按一次恢復" : "再按一次停用") : PK.cfb ? "已經停用（例如被檢舉後）" : "關掉＝停用這個小窩傳檔案"}</small></span><span class="pkSw"><i></i></span></button>` : ""}
      ${n.owner ? "" : `<div class="pkBtns"><button class="btn sub ${PK.arm === "fill" ? "arm" : ""}" data-pkb="fill" ${n.vip ? "" : "disabled"}>${PK.arm === "fill" ? "再按一次送出" : "再送一次 VIP 禮包"}</button><button class="btn sub ${PK.arm === "title" ? "arm" : ""}" data-pkb="title">${PK.arm === "title" ? "再按一次送出" : "稱號升到 Lv40"}</button></div>
      <div class="k pkH">默契愛心 ${n.hearts == null ? 0 : n.hearts}${n.vip ? "" : "・禮包要先打開 VIP"}</div>`}</div>`;
  }
  function pkListHtml(){
    const L = PK.list;
    if(L === null) return `<div class="k">讀取中…</div>`;
    if(L && L.err) return `<div class="k">${esc(L.err)}</div>`;
    if(!L.length) return `<div class="k">還沒有小窩有待遇</div>`;
    return `<div class="pkList">${L.map(n => `<button class="pkI" data-pkc="${esc(n.code)}"><span class="pkIC">${esc(n.code)}</span><span class="pkIN"><b>${esc(n.names || "（沒有人）")}</b><small>${esc(pkMode(n.mode))}・最後使用 ${pkDay(n.last)}</small></span><span class="pkIT">${pkTags(n)}</span></button>`).join("")}</div>`;
  }
  function pkPaint(){
    const r = $("pkR"), l = $("pkL"), nEl = $("pkN"), all = $("pkAll");
    if(r) r.innerHTML = pkCardHtml();
    if(l) l.innerHTML = pkListHtml();
    if(nEl) nEl.textContent = Array.isArray(PK.list) ? `VIP ${PK.list.filter(n => n.vip).length}・全部 ${PK.list.length}` : "";
    if(all){ all.classList.toggle("arm", PK.arm === "all"); all.innerHTML = PK.arm === "all" ? "再按一次，全部 VIP 送出" : `${icon("gift")}全部 VIP 再送一次禮包`; }
  }
  function pkArm(k){ if(PK.arm === k){ clearTimeout(PK.armT); PK.arm = ""; return true; } PK.arm = k; clearTimeout(PK.armT); PK.armT = setTimeout(() => { PK.arm = ""; pkPaint(); }, 4000); pkPaint(); SFX.tap(); return false; }
  async function pkLoadList(){ try{ const r = await B.rpc("admin_vip_list"); PK.list = Array.isArray(r) ? r : []; }catch(e){ PK.list = { err: pkErr(e) }; } pkPaint(); }
  async function pkLookup(code){
    code = String(code || "").trim().toUpperCase(); if(!code){ toast("先填邀請碼"); return; }
    PK.code = code; PK.err = ""; PK.arm = ""; PK.info = null; clearInterval(admTimer);
    const r = $("pkR"); if(r) r.innerHTML = `<div class="k">查詢中…</div>`;
    try{ PK.info = await B.rpc("admin_nest_info", { p_code: code }); }catch(e){ PK.err = pkErr(e); }
    PK.cfb = null; if(PK.info && PK.info.ok && !PK.info.owner){ try{ const r = await B.rpc("admin_chat_files_ban", { p_code: code }); if(r && r.ok) PK.cfb = !!r.ban; }catch(e){} }
    pkPaint();
  }
  function admPerk(){
    const q = $("pkQ"); if(!q) return;
    const inp = $("pkC"); if(PK.code) inp.value = PK.code;
    q.addEventListener("click", () => { SFX.tap(); pkLookup(inp.value); });
    inp.addEventListener("keydown", e => { if(e.key === "Enter"){ e.preventDefault(); pkLookup(inp.value); } });
    $("pkR").addEventListener("click", async e => {
      const row = e.target.closest("[data-pk]"), btn = e.target.closest("[data-pkb]"); if(!PK.info || !PK.info.ok) return;
      if(e.target.closest("[data-pkcf]")){ if(!pkArm("cf")) return; const on = !PK.cfb;
        try{ const r = await B.rpc("admin_chat_files_ban", { p_code: PK.info.code, p_on: on }); if(r && r.ok){ PK.cfb = !!r.ban; toast(PK.cfb ? "停用了，這個小窩不能傳照片和語音" : "恢復了，可以傳照片和語音"); if(SFX.select) SFX.select(); } else toast("沒有成功"); }
        catch(err){ toast(pkErr(err), 4000); }
        pkPaint(); return; }
      if(row){ const k = row.dataset.pk; if(!pkArm(k)) return; const on = !PK.info[k]; row.disabled = true;
        try{ const r = await B.rpc("admin_nest_set", { p_code: PK.info.code, p_key: k, p_on: on });
          if(r && r.ok){ PK.info = r; const K = PK_KEYS.find(x => x[0] === k); toast(`${K[1]}${on ? "打開了" : "關掉了"}${r.filled ? "，禮包也送好了" : ""}`); if(SFX.select) SFX.select(); pkLoadList(); }
          else toast(r && r.reason === "owner" ? "站長小窩不用改" : "沒有成功"); }
        catch(e){ toast(pkErr(e), 4000); }
        pkPaint(); return; }
      if(btn){ const k = btn.dataset.pkb; if(!pkArm(k)) return; btn.disabled = true;
        try{ const r = k === "fill" ? await B.rpc("admin_vip_fill", { p_code: PK.info.code }) : await B.rpc("admin_vip_title", { p_code: PK.info.code });
          if(r && r.ok){ if(k === "title") PK.info.hearts = r.hearts; toast(k === "fill" ? "禮包送好了（ta 們重新打開 App 就會看到）" : `稱號升好了：默契愛心 ${r.hearts}`); if(SFX.select) SFX.select(); }
          else toast("沒有成功"); }
        catch(e){ toast(pkErr(e), 4000); }
        pkPaint(); }
    });
    $("pkL").addEventListener("click", e => { const b = e.target.closest("[data-pkc]"); if(!b) return; SFX.tap(); inp.value = b.dataset.pkc; pkLookup(b.dataset.pkc); const r = $("pkR"); if(r) r.closest(".admBox").scrollIntoView({ block:"start", behavior:"smooth" }); });
    $("pkAll").addEventListener("click", async () => { if(!pkArm("all")) return; const b = $("pkAll"); b.disabled = true;
      try{ const r = await B.rpc("admin_vip_fill", { p_code: "" }); toast(r && r.ok ? `送好了：${r.n} 個小窩（含站長小窩）` : "沒有成功"); if(r && r.ok && SFX.select) SFX.select(); }
      catch(e){ toast(pkErr(e), 4000); }
      b.disabled = false; pkPaint(); });
    pkPaint();
    if(PK.code && !PK.info && !PK.err) pkLookup(PK.code);
    pkLoadList();
  }
  /* ---- 後台首頁：總覽圖表＋功能格子（12/21）----
     admPg＝現在看哪一頁（home＝總覽和格子；其他＝只顯示 data-pg 一樣的區塊），記在 sessionStorage mw_admPg */
  const ADM_PAGES = [
    { k:"fb", t:"回報信箱", ic:"mail" },
    { k:"notice", t:"緊急公告", ic:"bell" },
    { k:"users", t:"使用者", ic:"home" },
    { k:"nests", t:"小窩和用量", ic:"board" },
    { k:"mpet", t:"寵物機", ic:"heart" },
    { k:"help", t:"幫人處理", ic:"wrench", sub:"生日・限定小貓・接回帳號" },
    { k:"perk", t:"小窩待遇", ic:"crown", sub:"VIP・全部小貓・送禮包" },
    { k:"prep", t:"配對檢舉", ic:"excl" },
    { k:"survey", t:"意見問卷", ic:"memo" },
    { k:"test", t:"測試模式", ic:"gear" },
  ];
  let admPg = (()=>{ try{ return sessionStorage.getItem("mw_admPg") || "home"; }catch(e){ return "home"; } })();
  if(!ADM_PAGES.some(p => p.k === admPg)) admPg = "home";
  function admGo(k){ admPg = ADM_PAGES.some(p => p.k === k) ? k : "home"; try{ sessionStorage.setItem("mw_admPg", admPg); }catch(e){}
    const body = $("admBody"); if(body) admPgApply(body); window.scrollTo(0, 0); SFX.tap(); }
  function admPgApply(body){
    const adm = body.closest(".adm"); if(adm) adm.dataset.pg = admPg;
    body.querySelectorAll(":scope > [data-pg]").forEach(el => { const pg = el.dataset.pg; el.hidden = admPg === "home" ? pg !== "home" : !(pg === admPg || pg === "sub"); });
    const sub = body.querySelector(".admSub b"), P = ADM_PAGES.find(p => p.k === admPg);
    if(sub && P) sub.innerHTML = `${icon(P.ic)}${P.t}`;
  }
  const ADM_MC = { couple:"#f08aa0", bestie:"#f6c45f", bro:"#7cb7e0", family:"#7cc7a5", solo:"#b49ad8" };
  // 甜甜圈圖：parts＝[[名字, 數量, 顏色]]
  function admDonut(parts, mid, midSub){
    const tot = parts.reduce((s, p) => s + (+p[1] || 0), 0), R = 38, C = 2 * Math.PI * R; let off = 0;
    const segs = tot ? parts.filter(p => +p[1] > 0).map(p => { const len = p[1] / tot * C, gap = parts.filter(q => +q[1] > 0).length > 1 ? 1.5 : 0;
      const el = `<circle cx="50" cy="50" r="${R}" fill="none" stroke="${p[2]}" stroke-width="16" stroke-dasharray="${Math.max(0, len - gap)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 50 50)"/>`; off += len; return el; }).join("")
      : `<circle cx="50" cy="50" r="${R}" fill="none" stroke="var(--shadow)" stroke-width="16"/>`;
    return `<svg class="admDonut" viewBox="0 0 100 100" style="image-rendering:auto"><circle cx="50" cy="50" r="${R + 9}" fill="none" stroke="var(--line)" stroke-width="2"/><circle cx="50" cy="50" r="${R - 9}" fill="none" stroke="var(--line)" stroke-width="2"/>${segs}<text x="50" y="51" text-anchor="middle" class="adT1">${mid}</text><text x="50" y="64" text-anchor="middle" class="adT2">${midSub}</text></svg>`;
  }
  // 半圓儀表
  function admGauge(pct, big, label, sub){
    pct = Math.max(0, Math.min(1, +pct || 0));
    const col = pct >= .85 ? "var(--pinkT)" : pct >= .7 ? "var(--sun)" : "var(--mint)";
        const LEN = Math.PI * 38;
    return `<div class="admGauge"><svg viewBox="0 0 100 58" style="image-rendering:auto"><path d="M12 50 A38 38 0 0 1 88 50" fill="none" stroke="var(--shadow)" stroke-width="11"/>${pct > 0 ? `<path d="M12 50 A38 38 0 0 1 88 50" fill="none" stroke="${col}" stroke-width="11" stroke-dasharray="${(pct * LEN).toFixed(2)} ${LEN.toFixed(2)}"/>` : ""}<path d="M6 50 A44 44 0 0 1 94 50 M18 50 A32 32 0 0 1 82 50" fill="none" stroke="var(--line)" stroke-width="1.6"/><text x="50" y="49" text-anchor="middle" class="adT1">${big}</text></svg><b>${label}</b><i>${sub}</i></div>`;
  }
  // 直條圖：rows＝[[名字, 數量, 顏色?]]
  function admCols(rows){
    const mx = Math.max(1, ...rows.map(r => +r[1] || 0));
    return `<div class="admCols">${rows.map(r => `<div class="acC"><b>${+r[1] || 0}</b><div class="acBar"><i style="height:${Math.round((+r[1] || 0) / mx * 100)}%;${r[2] ? `background:${r[2]}` : ""}"></i></div><span>${r[0]}</span></div>`).join("")}</div>`;
  }
  const ADM_DM = [["people", "每天上線的人", "人"], ["peak", "最多同時在線", "人"], ["msgs", "每天的訊息", "則"], ["nests", "每天新開的小窩", "個"]];
  let admDailyData = null, admDailyAt = 0, admDailyErr = "", admDm = "people", admDailyN = 14;
  // 12/21 上線人數（更新 124 那天才開始記）、最多同時在線（只留 14 天）：前面還沒記錄的日子不算 0
  const admDS0 = (rows, key) => { if(key !== "people" && key !== "peak") return 0; const i = rows.findIndex(r => +r[key] > 0); return i < 0 ? rows.length : i; };
  function admLine(rows, key, unit){
    const W = 320, H = 150, L = 34, Rr = 8, T = 14, Bm = 26, n = rows.length, s0 = admDS0(rows, key);
    const vals = rows.map(r => +r[key] || 0), mx0 = Math.max(...vals, 1);
    const step = Math.pow(10, Math.floor(Math.log10(mx0))), nice = [1, 2, 2.5, 5, 10].map(m => m * step).find(v => v * 4 >= mx0) || mx0, mx = nice * 4 >= mx0 ? Math.max(nice * 4, 4) : mx0;
    const X = i => L + (n > 1 ? i * (W - L - Rr) / (n - 1) : 0), Y = v => T + (H - T - Bm) * (1 - v / mx);
    const grid = [0, 1, 2, 3, 4].map(g => { const v = mx * g / 4, y = Y(v); return `<line x1="${L}" x2="${W - Rr}" y1="${y}" y2="${y}" stroke="var(--shadow)" stroke-width="${g ? 1 : 2}" ${g ? 'stroke-dasharray="3 3"' : ""}/><text x="${L - 4}" y="${y + 3.5}" text-anchor="end" class="adAx">${v >= 10000 ? (v / 10000).toFixed(v % 10000 ? 1 : 0) + "萬" : Math.round(v)}</text>`; }).join("");
    const every = n > 20 ? 5 : n > 10 ? 3 : 1;
    const xl = rows.map((r, i) => (i % every === (n - 1) % every) ? `<text x="${X(i)}" y="${H - 8}" text-anchor="${i === n - 1 ? "end" : i === 0 ? "start" : "middle"}" class="adAx">${esc(String(r.d).replace(/^0/, ""))}</text>` : "").join("");
    const pts = vals.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).slice(s0).join(" ");
    const area = s0 < n ? `M${X(s0)},${Y(0)} L${pts.split(" ").join(" L")} L${X(n - 1)},${Y(0)} Z` : "";
    const dots = vals.map((v, i) => i < s0 ? `<rect x="${X(i) - 2}" y="${Y(0) - 2}" width="4" height="4" fill="var(--card)" stroke="#b8a9a0" stroke-width="1.2"/>` : `<rect x="${X(i) - 3}" y="${Y(v) - 3}" width="6" height="6" fill="${i === n - 1 ? "var(--pinkT)" : "var(--card)"}" stroke="var(--line)" stroke-width="1.6"/>`).join("");
    const gap = s0 > 0 ? `<rect x="${L}" y="${T}" width="${Math.max(0, X(Math.min(s0, n - 1)) - L - (s0 < n ? 4 : 0))}" height="${H - T - Bm}" fill="#b8a9a0" opacity=".12"/><line x1="${L}" x2="${X(Math.min(s0, n) - 1)}" y1="${Y(0)}" y2="${Y(0)}" stroke="#b8a9a0" stroke-width="2.4" stroke-dasharray="5 4"/>${s0 >= 2 ? `<text x="${(L + X(Math.min(s0, n) - 1)) / 2}" y="${(T + Y(0)) / 2 + 4}" text-anchor="middle" class="adAx" style="fill:#9c8b82">還沒開始記錄</text>` : ""}` : "";
    return `<svg class="admLine" viewBox="0 0 ${W} ${H}" style="image-rendering:auto">${grid}${gap}${area ? `<path d="${area}" fill="var(--pinkL)" opacity=".85"/>` : ""}${s0 < n ? `<polyline points="${pts}" fill="none" stroke="var(--pinkT)" stroke-width="2.4" stroke-linejoin="round"/>` : ""}${dots}${xl}<line class="adCur" x1="0" x2="0" y1="${T}" y2="${H - Bm}" stroke="var(--line)" stroke-width="1" stroke-dasharray="2 2" visibility="hidden"/></svg>`;
  }
  async function admDaily(force){
    const box = $("admDaily"); if(!box) return;
    if(force || !admDailyData || Date.now() - admDailyAt > 300000){
      try{ admDailyData = await B.rpc("admin_daily_stats", { p_days: admDailyN }); admDailyAt = Date.now(); admDailyErr = ""; }
      catch(e){ admDailyErr = /admin_daily_stats|function|not found|allow|404|PGRST/i.test(String(e.message || e)) ? "need" : "net"; }
    }
    if(!$("admDaily")) return;
    if(admDailyErr || !Array.isArray(admDailyData)){
      box.innerHTML = `<div class="admEmpty">${icon("hourglass")}<div>${admDailyErr === "need" ? "後端跑好「更新 124」以後，這裡會出現每天的折線圖" : "讀不到，等一下再按更新"}</div></div>`; return; }
    const rows = admDailyData, M = ADM_DM.find(m => m[0] === admDm) || ADM_DM[0];
    const s0 = admDS0(rows, M[0]), n0 = rows.length;
    const last = rows[n0 - 1] || {}, prev = rows[n0 - 2] || {};
    const v = +last[M[0]] || 0, pv = +prev[M[0]] || 0, df = n0 - 2 >= s0 ? v - pv : 0, noPrev = n0 - 2 < s0;
    const got = rows.slice(s0), sum = got.reduce((s, r) => s + (+r[M[0]] || 0), 0), avg = Math.round(sum / Math.max(1, got.length));
    const empty = s0 > 0;
    box.innerHTML = `<div class="admDTabs">${ADM_DM.map(m => `<button data-dm="${m[0]}" class="${m[0] === M[0] ? "on" : ""}">${m[1].replace("每天", "").replace("的", "")}</button>`).join("")}</div>
      <div class="admDNow"><span>今天 <b>${v.toLocaleString()}</b> ${M[2]}</span>${noPrev ? `<i>－<small>昨天沒有紀錄</small></i>` : `<i class="${df > 0 ? "up" : df < 0 ? "dn" : ""}">${df > 0 ? "▲" : df < 0 ? "▼" : "－"} ${Math.abs(df).toLocaleString()}<small>比昨天</small></i>`}<span class="k">${s0 > 0 && got.length ? `有紀錄的 ${got.length} 天平均` : "平均"} ${avg.toLocaleString()}</span></div>
      <div class="admLineW">${admLine(rows, M[0], M[2])}<div class="admTip" hidden></div></div>
      ${empty ? `<div class="k admNote">灰色虛線＝那幾天還沒有記錄（不是 0 人）。${M[0] === "people" ? `「上線的人」${s0 < n0 ? `從 ${esc(String(rows[s0].d).replace(/^0/, ""))} 開始記錄` : "從今天開始記錄"}，之後每天會多一點。` : "「最多同時在線」只保留最近 14 天。"}</div>` : ""}
      <div class="admDRange">${[7, 14, 30].map(d => `<button data-dn="${d}" class="${admDailyN === d ? "on" : ""}">${d} 天</button>`).join("")}</div>`;
    box.querySelectorAll("[data-dm]").forEach(b => b.addEventListener("click", () => { admDm = b.dataset.dm; SFX.tap(); admDaily(); }));
    box.querySelectorAll("[data-dn]").forEach(b => b.addEventListener("click", () => { const d = +b.dataset.dn; if(d === admDailyN) return; admDailyN = d; SFX.tap(); box.querySelector(".admLineW").style.opacity = ".4"; admDaily(true); }));
    const w = box.querySelector(".admLineW"), svg = w.querySelector("svg"), tip = w.querySelector(".admTip"), cur = svg.querySelector(".adCur");
    const pick = e => { const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 320, n = rows.length;
      const i = Math.max(0, Math.min(n - 1, Math.round((x - 34) / ((320 - 42) / Math.max(1, n - 1))))), cx = 34 + i * (320 - 42) / Math.max(1, n - 1);
      cur.setAttribute("x1", cx); cur.setAttribute("x2", cx); cur.setAttribute("visibility", "visible");
      tip.hidden = false; tip.innerHTML = i < s0 ? `${esc(rows[i].d)}<b>沒有紀錄</b>` : `${esc(rows[i].d)}<b>${(+rows[i][M[0]] || 0).toLocaleString()}</b>${M[2]}`; tip.style.left = Math.max(8, Math.min(92, cx / 320 * 100)) + "%"; };
    svg.addEventListener("pointerdown", pick); svg.addEventListener("pointermove", e => { if(e.buttons || e.pointerType === "mouse") pick(e); });
    svg.addEventListener("pointerleave", () => { tip.hidden = true; cur.setAttribute("visibility", "hidden"); });
  }
  // 功能格子的小字：從各區塊標題的小字抄過來（那些是之後才讀到的）
  function admMirror(body){
    const map = { notice:"#admNotice .admFH small", mpet:"#admMpN", prep:"#admPrN", survey:"#admSvN", nests:"#admDelN" };
    Object.entries(map).forEach(([k, sel]) => { const src = body.querySelector(sel), dst = body.querySelector(`[data-go-adm="${k}"] .amS`); if(!src || !dst) return;
      const cp = () => { const t = src.textContent.trim(); if(t && !/讀取中/.test(t)) dst.textContent = k === "nests" ? (dst.dataset.base || "") + "・" + t : t; };
      cp(); new MutationObserver(cp).observe(src, { childList:true, characterData:true, subtree:true }); });
  }
  function admHomeHtml(st, on, fbAll, nUse, max, cPct, dbMB, dbCap, dbPct){
    const M = st.modes || {}, need = fbAll.filter(fbNeed).length, newN = fbAll.filter(f => !f.done && !f.wip).length;
    const parts = ["couple", "bestie", "bro", "family", "solo"].map(k => [MODES[k].name.replace("模式", ""), M[k] || 0, ADM_MC[k]]);
    const mtot = parts.reduce((s, p) => s + p[1], 0);
    const lim = on && on.now != null ? (on.limit || 200) : 0;
    const subOf = { fb: need ? `${need} 則等你回` : newN ? `${newN} 則未處理` : "都處理好了", users:`${st.people} 人`, nests:`${nUse} / ${max || "不限"}`, test: ctx.testAll() ? "開著" : "關著" };
    return `<div class="admSub" data-pg="sub"><button class="btn sub" data-go-adm="home">◀ 後台首頁</button><b></b></div>
    <div data-pg="home">
      ${need ? `<button class="admAlert" data-go-adm="fb">${icon("mail")}<span>有 <b>${need}</b> 則回報在等你回覆</span><i>去看 ▶</i></button>` : ""}
      <div id="admThxA"></div>
      <div class="admBig">
        <div><b>${st.active1}</b><span>${st.people_based ? "今天上線" : "今天有動靜"}</span></div>
        <div><b>${st.active7}</b><span>這 7 天上線</span></div>
        <div><b>${on && on.now != null ? on.now : "－"}</b><span>現在在線</span></div></div>
      <div class="box admCard"><h3>${icon("star")}每天的變化</h3><div id="admDaily"><div class="k">讀取中…</div></div></div>
      <div class="box admCard"><h3>${icon("home")}小窩模式</h3><div class="admDW">${admDonut(parts, nUse, "個小窩")}
        <table class="admTbl"><tr><th></th><th>模式</th><th>數量</th><th>比例</th></tr>${parts.map(p => `<tr><td><i class="admSw" style="background:${p[2]}"></i></td><td>${p[0]}</td><td>${p[1]}</td><td>${mtot ? Math.round(p[1] / mtot * 100) : 0}%</td></tr>`).join("")}</table></div>
        ${st.waiting ? `<div class="k admNote">另外有 ${st.waiting} 個雙人小窩還在等另一個人</div>` : ""}</div>
      <div class="box admCard"><h3>${icon("battery")}用量</h3><div class="admGs">
        ${admGauge(cPct, Math.round(cPct * 100) + "%", "小窩上限", `${nUse} / ${max || "不限"}`)}
        ${admGauge(dbPct, (dbPct < .01 ? "<1" : Math.round(dbPct * 100)) + "%", "資料庫", `${dbMB.toFixed(0)} MB / ${dbCap >= 1024 ? Math.round(dbCap / 1024) + " GB" : dbCap + " MB"}`)}
        ${lim ? admGauge(on.now / lim, Math.round(on.now / lim * 100) + "%", "同時在線", `${on.now} / ${lim} 人`) : admGauge(0, "－", "同時在線", "還沒有資料")}</div>
        ${lim ? `<div class="k admNote">今天最多同時 <b>${on.peak1}</b> 人・這 7 天最多 <b>${on.peak7}</b> 人</div>` : ""}</div>
      <div class="admMenuH">管理功能</div>
      <div class="admMenu">${ADM_PAGES.map(p => `<button class="amI ${p.k === "fb" && need ? "hot" : ""}" data-go-adm="${p.k}"><span class="amIc">${icon(p.ic)}</span><b>${p.t}</b><span class="amS" ${p.k === "nests" ? `data-base="${esc(subOf.nests)}"` : ""}>${esc(subOf[p.k] || p.sub || "")}</span>${p.k === "fb" && need ? `<em>${need}</em>` : ""}</button>`).join("")}</div>
    </div>`;
  }
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-go-adm]"); if(!b || !b.closest("#admBody")) return; admGo(b.dataset.goAdm); });
  async function viewAdmin(v){
    v.innerHTML = `<div class="adm"><div class="box admHead"><div><h2>👑 ${isBoss() ? "站長後台" : "管理員後台"}</h2><span class="k" id="admAt">讀取中…</span></div><button class="btn sub" id="admRf">🔄 更新</button></div><div id="admBody"><div class="box k" style="text-align:center">讀取中…</div></div></div>`;
    $("admRf").addEventListener("click", ()=>{ SFX.tap(); drawAdmin(); });
    clearInterval(admTimer); admTimer = setInterval(()=>{ if(route==="home" && isAdmin && document.visibilityState==="visible"){ if(liteGate("adm", 180000)) drawAdmin(true); } else if(route!=="home") clearInterval(admTimer); }, 60000);
    drawAdmin();
  }
  let admLastKey = "";
  async function drawAdmin(quiet){
    const body = $("admBody"); if(!body) return;
    let st, fb, us = null;
    let on = null;
    try{ [st, fb, us, on] = await Promise.all([B.adminStats(), B.adminFeedback(admTab==="all" || admTab==="sug"), B.adminUsers ? B.adminUsers().catch(e=>{ console.error(e); return null; }) : null, B.adminOnline ? B.adminOnline().catch(()=>null) : null]); }
    catch(e){ console.error(e); if(!quiet) body.innerHTML = `<div class="box k" style="text-align:center">讀不到資料 🥺<br>${/admin_|function/i.test(String(e.message||e)) ? "資料庫還沒加上站長後台的設定（更新 11）" : "請檢查網路再按更新"}</div>`; return; }
    if(!$("admBody")) return;
    // 每分鐘的自動更新：資料沒變就不重畫；正在打字／點開回覆框／鍵盤開著也先不重畫（不然打到一半會被洗掉）
    if(quiet && document.querySelector(".fbSheet")) return;   // 正在看某一則回報的對話：先不要重畫
    if(quiet){
      const k = JSON.stringify([st, fb, us, on]);
      const busy = body.querySelector("input:focus, textarea:focus") || [...body.querySelectorAll("input[type=text], input:not([type]), textarea")].some(x => x.value && x.value.trim()) || body.querySelector(".admActs.hidden") || document.querySelector(".dockKbHost") || document.querySelector(".careModal");
      const at0 = $("admAt");
      if(k === admLastKey){ if(at0) at0.textContent = "更新於 " + new Date().toLocaleTimeString("zh-TW", { hour:"2-digit", minute:"2-digit" }); return; }
      if(busy){ if(at0) at0.innerHTML = `<b style="color:var(--pinkT)">有新資料，按「更新」看</b>`; return; }
      admLastKey = k;
    } else admLastKey = JSON.stringify([st, fb, us, on]);
    const keepY = window.scrollY;
    const fbAll0 = fb || [], fbSug = fbAll0.filter(fbIsSug), fbAll = fbAll0.filter(f => !fbIsSug(f));
    // 12/23 站長：先不要自動回覆（fbAutoSug 留著沒用）
    fb = admTab==="sug" ? fbSug : admTab==="new" ? fbAll.filter(f=>!f.done && !f.wip) : admTab==="wip" ? fbAll.filter(f=>!f.done && f.wip) : admTab==="bug" ? fbAll.filter(f=>!f.done && isBugFb(f)) : fbAll;
    const nBug = fbAll.filter(f=>!f.done && isBugFb(f)).length;
    thxAlertFill();   // 非同步：等這次重畫完才填
    const at = $("admAt"); if(at) at.textContent = "更新於 " + new Date().toLocaleTimeString("zh-TW", { hour:"2-digit", minute:"2-digit" });
    const M = st.modes || {}, max = st.max || 0, dbMB = (st.db||0)/1048576, dbCap = +st.db_limit_mb || 76800, dbPct = Math.min(1, dbMB/dbCap), nUse = st.active != null ? st.active : st.total, cPct = max ? Math.min(1, nUse/max) : 0;
    const tile = (n, label, sub) => `<div class="admTile"><b>${n}</b><span>${label}</span>${sub ? `<i>${sub}</i>` : ""}</div>`;
    const bar = (pct) => `<div class="pbBar auBar"><i class="${pct>=.85?"low":pct>=.7?"mid":""}" style="width:${Math.round(pct*100)}%"></i></div>`;
    const modeRow = (k) => { const n = M[k]||0, tot = Math.max(1, st.total); return `<div class="admMode"><span>${MODES[k].name}</span><div class="admMB"><i style="width:${Math.round(n/tot*100)}%"></i></div><b>${n}</b></div>`; };
    body.innerHTML = admHomeHtml(st, on, fbAll, nUse, max, cPct, dbMB, dbCap, dbPct) + `<div class="admGrid" data-pg="nests">
        ${tile(nUse, st.active != null ? "有在用的小窩" : "小窩", max ? `上限 ${max}${st.active != null ? `・全部 ${st.total}` : ""}` : "")}${tile(st.people, "使用人數")}${tile(st.active1, st.people_based ? "今天上線的人" : "今天有動靜的小窩", st.people_based ? "台灣時間 0 點起" : "")}
        ${tile(st.active7, st.people_based ? "這 7 天上線的人" : "這 7 天有動靜的小窩")}${tile(st.new7, "這 7 天新開")}${tile(st.msgs7, "這 7 天訊息")}</div>
      <div class="box admBox admFold ${admOpen("notice", false) || admPg !== "home" ? "open" : ""}" data-pg="notice" data-fold="notice" id="admNotice"><h3 class="admFH">📢 緊急公告／省電模式<small>讀取中…</small><i class="admArr">▾</i></h3><div class="admFB"></div></div>
      <div class="box admBox" data-pg="fb"><h3>📮 回報信箱 ${st.unread ? `<span class="admBadge">${st.unread}</span>` : ""}</h3>
        <div class="admTabs"><button data-t="new" class="${admTab==="new"?"on":""}">未處理${fbAll.filter(f=>!f.done&&!f.wip).length ? ` ${fbAll.filter(f=>!f.done&&!f.wip).length}` : ""}</button><button data-t="wip" class="${admTab==="wip"?"on":""}">處理中${fbAll.filter(f=>!f.done&&f.wip).length ? ` ${fbAll.filter(f=>!f.done&&f.wip).length}` : ""}</button><button data-t="bug" class="bugTab ${admTab==="bug"?"on":""}">六日回報${nBug ? ` ${nBug}` : ""}</button><button data-t="all" class="${admTab==="all"?"on":""}">全部</button><button data-t="sug" class="sugTab ${admTab==="sug"?"on":""}">建議箱</button></div>
        ${admTab==="sug" ? `<div class="fbSugHint">${icon("star")}這裡是系統判斷「建議／想要新東西」的回報，先放這裡，想看再看就好 🐾<br><small>分錯了可以點進去按「移回收件匣」</small></div>` : ""}
        ${(()=>{ const n = admTab === "sug" ? 0 : fbAll.filter(fbNeed).length; return n ? `<div class="fbSum">${icon("mail")}有 <b>${n}</b> 則在等你回覆</div>` : ""; })()}
        <div class="admFb fbList">${(fb||[]).length ? fb.slice().sort((a,b)=> (fbNeed(b)-fbNeed(a)) || (new Date(b.last_at||b.created_at) - new Date(a.last_at||a.created_at))).reduce((g, f) => { const k = fbKey(f), x = g.find(y => y.k === k); x ? x.l.push(f) : g.push({ k, l:[f] }); return g; }, []).map(g => g.l.length > 1 ? fbGroupHtml(g) : fbRowHtml(g.l[0])).join("")
          : `<div class="k" style="text-align:center;padding:10px">${admTab==="new" ? "目前沒有未處理的回報 🐾" : admTab==="wip" ? "目前沒有處理中的回報" : admTab==="bug" ? "目前沒有還沒修的六日回報 🐾" : admTab==="sug" ? "建議箱是空的 🐾" : "還沒有人傳回報"}</div>`}</div></div>
      <div class="box admBox admFold open" data-pg="nests" data-fold="modes"><h3 class="admFH">小窩模式<small>${st.waiting ? `${st.waiting} 個在等人` : ""}</small><i class="admArr">▾</i></h3><div class="admFB">${["couple","bestie","bro","family","solo"].map(modeRow).join("")}
        ${st.waiting ? `<div class="k admNote">有 ${st.waiting} 個雙人小窩還在等另一個人加入</div>` : ""}</div></div>
      <div class="box admBox admFold open" data-pg="nests" data-fold="usage"><h3 class="admFH">用量<small>${Math.round(cPct*100)}%</small><i class="admArr">▾</i></h3><div class="admFB">
        <div class="auTop"><span>${st.active != null ? "有在用的小窩" : "小窩"} <b>${nUse}</b> / ${max||"不限"}</span><span>${Math.round(cPct*100)}%</span></div>${bar(cPct)}${st.active != null && st.waiting ? `<div class="k admNote">還在等另一半的 ${st.waiting} 個不算進上限</div>` : ""}
        <div class="auTop" style="margin-top:8px"><span>資料庫 <b>${dbMB.toFixed(1)} MB</b> / ${dbCap >= 1024 ? Math.round(dbCap/1024) + " GB" : dbCap + " MB"}</span><span>${dbPct < .01 ? "<1" : Math.round(dbPct*100)}%</span></div>${bar(dbPct)}
        ${on && on.now != null ? `<div class="auTop" style="margin-top:8px"><span>現在在線 <b>${on.now}</b> 人 / 同時上限 ${on.limit||200}</span><span>${Math.round(on.now/(on.limit||200)*100)}%</span></div>${bar(on.now/(on.limit||200))}
        <div class="k admNote">今天最多同時 <b>${on.peak1}</b> 人・這 7 天最多 <b>${on.peak7}</b> 人${on.peak7 >= (on.limit||200)*.75 ? `<br><span class="waitWarn">快接近同時在線上限了，可以請架主機的人看看主機負載</span>` : ""}</div>`
        : `<div class="k admNote" style="margin-top:8px">在線人數：資料庫還沒加上這個設定（更新 21）</div>`}
        <div class="k admNote" id="admKnock"></div>
        <div class="k admNote" id="admIdleN">${st.idle60 ? `有 ${st.idle60} 個小窩超過 60 天沒人用，滿 90 天會自動刪除` : "沒有小窩快滿 90 天沒人用"}</div></div></div>
      <div class="box admBox admFold open" data-pg="mpet" data-fold="mpet"><h3 class="admFH">🥚 寵物機<small id="admMpN">讀取中…</small><i class="admArr">▾</i></h3><div class="admFB" id="admMp"><div class="k">讀取中…</div></div></div>
      <div class="box admBox admFold open" data-pg="users" data-fold="users" id="admUsers"><h3 class="admFH">👥 使用者<small>${st.people} 人</small><i class="admArr">▾</i></h3><div class="admFB">
        ${us ? `<input id="admQ" class="admQ" placeholder="搜尋暱稱或邀請碼" value="${esc(admQ)}" autocomplete="off">
        <div class="admTabs admSort"><button data-s="recent" class="${admSort==="recent"?"on":""}">最近上線</button><button data-s="idle" class="${admSort==="idle"?"on":""}">很久沒上線</button><button data-s="new" class="${admSort==="new"?"on":""}">最新加入</button></div>
        <div id="admUL"></div>` : `<div class="k" style="text-align:center;padding:8px">資料庫還沒加上使用者名單（更新 15）</div>`}</div></div>
      <div class="box admBox admFold open" data-pg="test" data-fold="test"><h3 class="admFH">🧪 站長測試模式<small>${ctx.testAll() ? "開著" : "關著"}</small><i class="admArr">▾</i></h3><div class="admFB"><div class="k">打開後，你這支手機會看到全部解鎖：家具、飾品、臥室和院子、龍舟賽道都能直接用，不用花貓幣。<br>只影響你自己的畫面，伺服器上的資料不會改，關掉就恢復成一般使用者的樣子。</div><button class="btn ${ctx.testAll() ? "" : "sub"}" id="admTest" style="width:100%;margin-top:8px">${ctx.testAll() ? "✔ 測試模式開著（點一下關掉）" : "打開測試模式"}</button></div></div>
      <div class="box admBox admFold ${admOpen("bday", false) ? "open" : ""}" data-pg="help" data-fold="bday"><h3 class="admFH">🎂 壽星貓<small>重設生日・預覽</small><i class="admArr">▾</i></h3><div class="admFB"><div class="k">有人生日填錯：輸入 ta 的邀請碼和暱稱，選好正確的生日，按「改成這天」就幫 ta 改好（已經領到的壽星貓會留著）。</div>
        <div class="bdAdm"><input id="admBdC" placeholder="邀請碼" maxlength="8" autocomplete="off"><input id="admBdN" placeholder="暱稱" maxlength="10" autocomplete="off"></div>
        <div class="bdAdm bdMD"><select id="admBdM">${Array.from({length:12},(_,i)=>`<option value="${i+1}">${i+1} 月</option>`).join("")}</select><select id="admBdD">${Array.from({length:31},(_,i)=>`<option value="${i+1}">${i+1} 日</option>`).join("")}</select></div>
        <button class="btn" id="admBdS" style="width:100%;margin-top:6px">改成這天</button>
        <button class="btn sub" id="admBdR" style="width:100%;margin-top:6px">清掉 ta 的生日（讓 ta 自己重填）</button>
        <div class="bdLH"><b>大家的生日</b><button class="btn sub" id="admBdL">看列表</button></div><div id="admBdList"></div><button class="btn sub" id="admBdP" style="width:100%;margin-top:6px">預覽生日領取畫面</button></div></div>
      <div class="box admBox admFold ${admOpen("gift", false) ? "open" : ""}" data-pg="help" data-fold="gift"><h3 class="admFH">🎁 限定小貓<small>查詢・補發睡衣小貓</small><i class="admArr">▾</i></h3><div class="admFB"><div class="k">有人說換手機後限定小貓不見了：輸入 ta 的邀請碼，看看小窩裡每個人什麼時候加入、有沒有領過。睡衣小貓只有 11/30 以前能領，「12/1 前就在」的人說法才合理。</div>
        <div class="bdAdm"><input id="admGfC" placeholder="邀請碼" maxlength="8" autocomplete="off" autocapitalize="characters"><button class="btn" id="admGfQ" style="flex:none;width:auto;padding:6px 16px">查詢</button></div><div id="admGfR"></div></div></div>
      <div class="box admBox admFold ${admOpen("tyg", false) ? "open" : ""}" data-pg="help" data-fold="tyg"><h3 class="admFH">🥟 湯圓小貓<small>補發冬至湯圓小貓</small><i class="admArr">▾</i></h3><div class="admFB"><div class="k">冬至活動（12/22～12/24）錯過、或說選了卻不見的人：填邀請碼和 ta 的暱稱、選一隻，按補發。已經有湯圓小貓的人不會被換掉。</div>
        <div class="bdAdm"><input id="admTyC" placeholder="邀請碼" maxlength="8" autocomplete="off" autocapitalize="characters"><input id="admTyN" placeholder="暱稱" maxlength="10" autocomplete="off"></div>
        <div class="tyAdmC" id="admTyP">${Pix.TY_IDS.map((id, i) => `<button data-tyc="${i + 1}">${sprite(id, "normal")}<i>${Pix.TY_COL[i][0]}</i></button>`).join("")}</div>
        <button class="btn" id="admTyGo" style="margin-top:6px">補發</button><div id="admTyR" class="k"></div></div></div>
      <div class="box admBox admFold ${admOpen("merge", false) ? "open" : ""}" data-pg="help" data-fold="merge"><h3 class="admFH">🔗 接回帳號<small>被登出後換了暱稱</small><i class="admArr">▾</i></h3><div class="admFB"><div class="k">有人被登出、用<b>不同的暱稱</b>重新加入，舊的遊戲紀錄就接不回來（同一個暱稱會自動接）。輸入 ta 的邀請碼，先點「舊帳號」、再點「現在的帳號」，按接回就好。</div>
        <div class="bdAdm"><input id="admMgC" placeholder="邀請碼" maxlength="8" autocomplete="off" autocapitalize="characters"><button class="btn" id="admMgQ" style="flex:none;width:auto;padding:6px 16px">查詢</button></div><div id="admMgR"></div></div></div>
      <div class="box admBox" data-pg="perk"><h3>${icon("crown")}幫小窩開待遇</h3><div class="k">輸入邀請碼，就能幫那個小窩打開 VIP、全部小貓、女僕貓。開關按兩下才會改。VIP 小窩一樣參加排行榜（只有站長小窩不參加）。</div>
        <div class="bdAdm"><input id="pkC" placeholder="邀請碼" maxlength="8" autocomplete="off" autocapitalize="characters"><button class="btn" id="pkQ" style="flex:none;width:auto;padding:6px 16px">查詢</button></div><div id="pkR"></div></div>
      <div class="box admBox" data-pg="perk"><h3>${icon("star")}有待遇的小窩<small id="pkN" class="pkN"></small></h3><div class="k">出了新家具、新娃娃，按「全部 VIP 再送一次」就全部補好。新的限定小貓 VIP 會自動有，不用送。點一列可以改那個小窩。</div>
        <button class="btn pkAll" id="pkAll">${icon("gift")}全部 VIP 再送一次禮包</button><div id="pkL"><div class="k">讀取中…</div></div></div>
      <div class="box admBox admFold open" data-pg="nests" data-fold="ndel"><h3 class="admFH">🗑 小窩刪除<small id="admDelN"></small><i class="admArr">▾</i></h3><div class="admFB" id="admDel"><div class="k">讀取中…</div></div></div>
      <div class="box admBox admFold open" data-pg="prep" data-fold="prep"><h3 class="admFH">🚩 配對檢舉<small id="admPrN"></small><i class="admArr">▾</i></h3><div class="admFB" id="admPr"><div class="k">讀取中…</div></div></div>
      <div class="box admBox admFold open" data-pg="survey" data-fold="survey"><h3 class="admFH">📋 意見問卷<small id="admSvN"></small><i class="admArr">▾</i></h3><div class="admFB" id="admSv"><div class="k">讀取中…</div></div></div>`;
    body.querySelectorAll(".admFH").forEach(h=>h.addEventListener("click", ()=>{ const box = h.closest(".admFold"), k = box.dataset.fold; if(box.dataset.pg !== "help") return; const open = !box.classList.contains("open");
      if(open) body.querySelectorAll('.admFold[data-pg="help"].open').forEach(o => { if(o !== box){ o.classList.remove("open"); admFoldSet(o.dataset.fold, false); } });
      box.classList.toggle("open", open); admFoldSet(k, open); SFX.tap(); }));
    admPgApply(body); admMirror(body);
    admSurvey(); admReports(); admNestWatch(); admNotice(); admKnock(); admMpet(); admDaily(); admPerk();
    /* 接回帳號（update_113）：舊帳號 → 現在的帳號 */
    { const q = $("admMgQ"); if(q) q.addEventListener("click", async () => { const c = $("admMgC").value.trim(), box = $("admMgR"); if(!c){ toast("先填邀請碼"); return; }
        SFX.tap(); clearInterval(admTimer);
        const day = t => t ? new Date(t).toLocaleString("zh-TW", { month:"numeric", day:"numeric", hour:"2-digit", minute:"2-digit", hour12:false }) : "";
        const draw = async () => { box.innerHTML = `<div class="k">查詢中…</div>`; let r;
          try{ r = await B.rpc("admin_merge_list", { p_code:c }); }
          catch(e){ box.innerHTML = `<div class="k">${/admin_merge|function|not allowed|404|PGRST/i.test(String(e.message||e)) ? "後端還沒加上這個功能（更新 113）" : "讀不到，再試一次"}</div>`; return; }
          if(!r || !r.ok){ box.innerHTML = `<div class="k">找不到這個小窩，檢查一下邀請碼</div>`; return; }
          const G = r.gone || [], M = r.members || [];
          let old = null, nw = null;
          const row = (x, k, sub) => `<button class="gfRow mgRow" data-k="${k}" data-u="${esc(x.uid)}"><span class="gfCat">${sprite(x.cat || "gray", k === "g" ? "sleep" : "happy")}</span><span class="gfWho"><b>${esc(x.name || "（沒有暱稱）")}</b><i>${sub}・${esc(String(x.uid).slice(0, 8))}</i></span><span class="mgTag"></span></button>`;
          box.innerHTML = `<div class="mgH">① 舊帳號（已經不在小窩）</div>${G.length ? G.map(x => row(x, "g", `最後出現 ${day(x.last)}`)).join("") : `<div class="k">沒有找到舊帳號（90 天內沒說過話的找不到）</div>`}
            <div class="mgH">② 現在的帳號</div>${M.map(x => row(x, "m", `${day(x.joined)} 加入`)).join("")}
            <div class="k" style="margin-top:4px">舊帳號還佔著位置的話，第一下直接點「現在的帳號」裡的那個舊帳號就好（接回時會把它移出小窩）。</div>
            <div class="mgDo"><div id="mgSum" class="k">先點舊帳號，再點現在的帳號</div><button class="btn" id="mgGo" disabled>接回</button></div>`;
          const sum = box.querySelector("#mgSum"), go = box.querySelector("#mgGo");
          const nameOf2 = u => { const x = G.concat(M).find(y => y.uid === u); return x ? x.name : String(u).slice(0, 8); };
          const paint = () => { box.querySelectorAll(".mgRow").forEach(b => { const u = b.dataset.u; b.classList.toggle("mgO", u === old); b.classList.toggle("mgN", u === nw);
              b.querySelector(".mgTag").textContent = u === old ? "舊的" : u === nw ? "接到這裡" : ""; });
            const ghost = old && M.some(x => x.uid === old);
            go.disabled = !(old && nw && old !== nw); go.dataset.arm = "";
            go.textContent = "接回";
            sum.innerHTML = old && nw ? `把「<b>${esc(nameOf2(old))}</b>」的紀錄接到「<b>${esc(nameOf2(nw))}</b>」${ghost ? `<br><span style="color:#d35d7b">「${esc(nameOf2(old))}」還在小窩裡，接回後會被移出小窩</span>` : ""}` : old ? "再點要接到哪個「現在的帳號」" : "先點舊帳號，再點現在的帳號"; };
          box.querySelectorAll(".mgRow").forEach(b => b.addEventListener("click", () => { SFX.tap(); const u = b.dataset.u;
            // 第一下＝舊的；之後點現在的帳號＝接到這裡；再點一次同一個＝取消
            if(u === old){ old = null; }
            else if(u === nw){ nw = null; }
            else if(!old || b.dataset.k === "g"){ old = u; }
            else { nw = u; }
            paint(); }));
          go.addEventListener("click", async () => { if(go.disabled) return;
            if(go.dataset.arm !== "1"){ go.dataset.arm = "1"; go.textContent = "再按一次確定接回"; setTimeout(() => { if(go.isConnected && go.dataset.arm === "1"){ go.dataset.arm = ""; go.textContent = "接回"; } }, 3000); return; }
            go.disabled = true; go.textContent = "接回中…";
            try{ const x = await B.rpc("admin_merge_do", { p_code:c, p_old:old, p_new:nw });
              if(x && x.ok){ SFX.select(); const m = (x.res && x.res.merge) || {}; toast(`接回好了！搬了 ${+m.saves || 0} 份遊戲存檔${x.res && x.res.stars ? `、${x.res.stars} 顆星星` : ""}<br>請 ta 重新整理就看得到`, 5000); draw(); }
              else { const R = { new_not_here:"「現在的帳號」不在這個小窩", old_other_nest:"舊帳號現在在別的小窩，不能接", old_not_here:"舊帳號不是這個小窩的", bad:"選錯了，再選一次", not_found:"找不到這個小窩" };
                toast(R[x && x.reason] || "沒有成功，再試一次", 4000); paint(); } }
            catch(e){ toast("沒有成功：" + esc(String(e && e.message || e).slice(0, 60)), 4000); paint(); } });
          paint(); };
        draw(); }); }
    /* 限定小貓查詢／補發（update_99） */
    { let tc = 0; const pp = $("admTyP"); if(pp){ pp.querySelectorAll("[data-tyc]").forEach(b => b.addEventListener("click", () => { tc = +b.dataset.tyc; pp.querySelectorAll("[data-tyc]").forEach(x => x.classList.toggle("on", x === b)); }));
      $("admTyGo").addEventListener("click", async () => { const code = $("admTyC").value.trim(), nm = $("admTyN").value.trim(), out = $("admTyR"); if(!code || !nm){ toast("先填邀請碼和暱稱"); return; } if(!tc){ toast("選一隻湯圓小貓"); return; }
        let r = null; try{ r = await B.rpc("admin_ty_give", { p_code: code, p_name: nm, p_c: tc }); }catch(e){ out.textContent = /does not exist|PGRST202|Could not find/.test(String(e && e.message)) ? "後端還沒跑更新 126" : "沒有成功：" + String(e && e.message || e).slice(0, 60); return; }
        out.textContent = r && r.ok ? `補發好了：${r.name || nm} 拿到 ${Pix.TY_COL[tc - 1][0]}（ta 重新打開 App 就會看到）` : r && r.reason === "has" ? `ta 已經有湯圓小貓了（${Pix.TY_COL[(+r.c || 1) - 1][0]}）` : r && r.reason === "not_found" ? "找不到這個人：邀請碼或暱稱不對" : "沒有成功"; }); } }
    { const q = $("admGfQ"); if(q) q.addEventListener("click", async () => { const c = $("admGfC").value.trim(), box = $("admGfR"); if(!c){ toast("先填邀請碼"); return; }
        SFX.tap(); box.innerHTML = `<div class="k">查詢中…</div>`;
        const day = t => t ? new Date(t).toLocaleDateString("zh-TW", { month:"numeric", day:"numeric" }) : "";
        const EARLY = new Date("2026-12-01T00:00:00+08:00").getTime();
        const draw = async () => { let r;
          try{ r = await B.rpc("admin_gift_lookup", { p_code:c }); }
          catch(e){ box.innerHTML = `<div class="k">${/admin_gift|function/i.test(String(e.message||e)) ? "資料庫還沒加上這個功能（更新 99）" : "讀不到，再試一次"}</div>`; return; }
          if(!r || !r.ok){ box.innerHTML = `<div class="k">找不到這個小窩，檢查一下邀請碼</div>`; return; }
          const P = r.people || [];
          box.innerHTML = `<div class="k" style="margin-top:6px">小窩 ${esc(r.code)}・${day(r.nest_at)} 開的</div>` + (P.length ? P.map(x => { const old = new Date(x.joined).getTime() < EARLY || x.early;
            return `<div class="gfRow"><span class="gfCat">${sprite(x.cat || "orange", "happy")}</span><span class="gfWho"><b>${esc(x.name)}</b><i>${day(x.joined)} 加入${x.early ? "・12/1 前有說過話" : ""}</i>
              <span class="gfTags"><em class="${old ? "ok" : "no"}">${old ? "12/1 前就在" : "12/1 後才來"}</em><em class="${x.pj ? "ok" : ""}">${x.pj ? "已經有睡衣小貓" : "沒有睡衣小貓"}</em>${x.other ? `<em>別的小窩有同名的領取紀錄</em>` : ""}</span></span>
              ${x.pj ? "" : `<button class="btn sub gfGive" data-n="${esc(x.name)}">補發</button>`}</div>`; }).join("") : `<div class="k">這個小窩沒有人</div>`);
          box.querySelectorAll(".gfGive").forEach(b => b.addEventListener("click", async () => { const n = b.dataset.n;
            if(!confirm(`要補發睡衣小貓給「${n}」嗎？`)) return; b.disabled = true;
            try{ const x = await B.rpc("admin_gift_give", { p_code:c, p_name:n }); if(x && x.ok){ SFX.select(); toast(`補好了！請 ${esc(x.name)} 重開 App，到「設定 → 我的貓」換上`); draw(); } else { toast("找不到這個人"); b.disabled = false; } }
            catch(e){ toast("沒有成功，再試一次"); b.disabled = false; } })); };
        draw(); }); }
    { const r = $("admBdR"); if(r) r.addEventListener("click", async ()=>{ const c = $("admBdC").value.trim(), n = $("admBdN").value.trim(); if(!c || !n){ toast("邀請碼和暱稱都要填"); return; }
        if(!confirm(`確定要清掉「${n}」的生日嗎？`)) return; r.disabled = true;
        try{ const x = await B.rpc("admin_bday_reset", { p_code:c, p_name:n }); toast(x && x.ok ? "清掉了，ta 可以重新填生日了" : "找不到這個人，檢查一下邀請碼和暱稱"); }catch(e){ toast("資料庫還沒加上壽星貓的設定（更新 46）"); }
        r.disabled = false; });
      const bdList = async () => { const box = $("admBdList"); if(!box) return; box.innerHTML = `<div class="k">讀取中…</div>`;
        try{ const L = await B.rpc("admin_bday_list", {}); const f = t => t ? new Date(t).toLocaleString("zh-TW", { month:"numeric", day:"numeric", hour:"2-digit", minute:"2-digit", hour12:false }) : "";
          box.innerHTML = !L || !L.length ? `<div class="k">還沒有人填生日</div>` : `<div class="bdList">${L.map(x => { const [mm, dd] = String(x.md).split("-").map(Number);
            return `<div class="bdIt${x.admin_at ? " adm" : ""}"><b>${esc(x.name)}</b><span>${esc(x.code||"")}</span><em>${mm} 月 ${dd} 日</em><i>${x.admin_at ? "站長改的・" + f(x.admin_at) : "自己填・" + f(x.set_at)}</i></div>`; }).join("")}</div>`;
        }catch(e){ box.innerHTML = `<div class="k">${/admin_bday_list|function/i.test(String(e.message||e)) ? "資料庫還沒加上這個功能（更新 79）" : "讀不到，再試一次"}</div>`; } };
      const ls = $("admBdL"); if(ls) ls.addEventListener("click", () => { SFX.tap(); bdList(); });
      const sv = $("admBdS"); if(sv) sv.addEventListener("click", async () => { const c = $("admBdC").value.trim(), n = $("admBdN").value.trim(); if(!c || !n){ toast("邀請碼和暱稱都要填"); return; }
        const md = String($("admBdM").value).padStart(2, "0") + "-" + String($("admBdD").value).padStart(2, "0");
        try{ const x = await B.rpc("admin_bday_set", { p_code:c, p_name:n, p_md:md }); if(x && x.ok){ SFX.select(); toast(`改好了：${esc(x.name)} 的生日是 ${+md.slice(0,2)} 月 ${+md.slice(3)} 日`); bdList(); }
          else toast(x && x.reason === "bad" ? "這個月沒有這一天喔" : "找不到這個人，檢查一下邀請碼和暱稱"); }
        catch(e){ toast(/admin_bday_set|function/i.test(String(e.message||e)) ? "資料庫還沒加上這個功能（更新 79）" : "沒有成功，再試一次"); } });
      const pv = $("admBdP"); if(pv) pv.addEventListener("click", ()=>{ SFX.select(); bdClaim(true); }); }
    { const tb = $("admTest"); if(tb) tb.addEventListener("click", ()=>{ const on = !ctx.testAll(); try{ localStorage.setItem("mw_testAll", on ? "1" : "0"); }catch(e){} SFX.select(); toast(on ? "測試模式打開了：全部都解鎖囉" : "測試模式關掉了，恢復一般使用者的樣子"); drawAdmin(); }); }
    admUsersData = us;
    if(us){ drawUsers();
      const q = body.querySelector("#admQ"); if(q) q.addEventListener("input", ()=>{ admQ = q.value; admShow = 20; drawUsers(); });
      if(q) q.addEventListener("focus", ()=>clearInterval(admTimer));
      body.querySelectorAll(".admSort [data-s]").forEach(b=>b.addEventListener("click", ()=>{ admSort = b.dataset.s; admShow = 20; SFX.tap(); body.querySelectorAll(".admSort [data-s]").forEach(x=>x.classList.toggle("on", x===b)); drawUsers(); })); }
    body.querySelectorAll(".admTabs [data-t]").forEach(b=>b.addEventListener("click", ()=>{ admTab = b.dataset.t; SFX.tap(); drawAdmin(); }));
    body.querySelectorAll(".fbRow").forEach(r => r.addEventListener("click", () => { SFX.tap(); if(r.dataset.g != null) fbGroupOpen(r.dataset.g, fb); else fbOpen(+r.dataset.id, fbAll); }));
    if(quiet) window.scrollTo(0, keepY);   // 自動更新後停在原本看的位置
  }

  // ---- 站長回報信箱（12/12 改版）：列表一則一行，點開才看整段對話、在下面回覆 ----
  // 12/23 站長：建議／想要新東西的回報自動分到「建議箱」＋自動回覆，不算進「等你回」；分不出來的當成問題留著
  const SUG_FROM = Date.parse("2026-12-23T09:00:00Z");   // 這之後傳來的建議才自動回覆（以前的只收進建議箱）
  const SUG_REPLY = "謝謝你的建議！站長收到了，會慢慢參考，不一定每個都能做到，請見諒 🐱";
  const SUG_RE = /建議|希望|想要|可以加|能加|加一個|多一個|多加|新增|增加|推出|出一個|許願|期待|要是有|如果有|想玩|可不可以|能不能|可以做|做一個|有沒有可能|可以有|能有/;
  const BUGW_RE = /bug|壞|不能|無法|沒辦法|沒反應|卡住|卡卡|很卡|好卡|閃退|當掉|錯誤|跑掉|不見|消失|傳不出|送不出|打不開|進不去|看不到|失敗|怪怪|奇怪|異常|黑屏|白屏|一直跳|沒聲音|登出|掉了|不會動|修|故障|按不到|點不到|顯示不|轉圈|載入|扣|沒收到|收不到|重複|爛/i;
  const fbKindOv = () => { try{ return JSON.parse(localStorage.getItem("mw_fbKind") || "{}") || {}; }catch(e){ return {}; } };
  function fbIsSug(f){
    const ov = fbKindOv()[f.id]; if(ov) return ov === "sug";
    if(isBugFb(f)) return false;
    const t = String((fbThread(f)[0] || {}).body || f.body || "");
    if(/^【/.test(t)) return false;   // 配對檢舉等系統格式
    return SUG_RE.test(t) && !BUGW_RE.test(t.replace(/能不能|可不可以|行不行|會不會/g, ""));
  }
  let sugBusy = false;
  async function fbAutoSug(list){
    if(sugBusy) return; sugBusy = true;
    let done; try{ done = JSON.parse(localStorage.getItem("mw_fbAuto") || "[]"); }catch(e){ done = []; }
    try{ for(const f of list){
      if(!fbIsSug(f) || f.done || done.includes(f.id)) continue;
      if(!(Date.parse(f.created_at) >= SUG_FROM)) continue;
      if(fbThread(f).some(m => m.by === "a")) continue;
      try{ await B.adminReply(f.id, SUG_REPLY); f.done = true; done.push(f.id); }catch(e){ console.error(e); break; }
    } }finally{ sugBusy = false; try{ localStorage.setItem("mw_fbAuto", JSON.stringify(done.slice(-300))); }catch(e){} }
  }
  // ===== 12/23 站長的桌寵：只有站長小窩看得到，每一頁都在（遊戲裡、鍵盤打開時躲起來）=====
  const DP_LINES = ["今天也辛苦了 🐾", "你做的小窩好多人喜歡喔", "累了就休息一下，網站不會跑掉的", "站長最棒了！", "不用每個意見都放在心上喔，慢慢來就好", "喵～我在這裡陪你", "做不完的明天再做也沒關係", "記得對自己好一點 🐱", "你已經做得很好了", "深呼吸～放輕鬆", "有你在，大家才有這個小窩", "今天也要開開心心的喔"];
  const DP_PET = ["呼嚕呼嚕～", "再摸一下嘛", "喵！", "好舒服～", "最喜歡站長了 💕", "嘿嘿"];
  const DP = { el:null, st:null, x:0, y:0, dir:1, mode:"sit", t:0, raf:0, last:0, tx:0, need:-1, bubT:0, busy:false, hideUntil:0 };
  const dpLoad = () => { try{ return Object.assign({ c:"orange", n:"小窩喵", talk:2, x:null, y:null }, JSON.parse(localStorage.getItem("mw_dpet") || "{}")); }catch(e){ return { c:"orange", n:"小窩喵", talk:2 }; } };
  const dpSave = () => { try{ localStorage.setItem("mw_dpet", JSON.stringify(DP.st)); }catch(e){} };
  const dpCats = () => [...new Set(COLORS.concat(Pix.SPECIAL || []))].filter(c => c !== "off");
  const dpTP = () => { const d = new Date(Date.now() + 8*3600e3); return { h: d.getUTCHours(), m: d.getUTCMinutes(), wd: d.getUTCDay(), day: d.toISOString().slice(0, 10) }; };
  function dpInit(){
    if(DP.el || !isAdmin) return;
    DP.st = dpLoad();
    const el = document.createElement("div"); el.id = "dpet"; el.innerHTML = `<div class="dpBub" hidden></div><div class="dpCat"></div><div class="dpName"></div>`;
    document.body.appendChild(el); DP.el = el;
    const W = () => innerWidth, H = () => innerHeight;
    DP.x = DP.st.x != null ? Math.min(DP.st.x, W() - 70) : W() - 90; DP.y = DP.st.y != null ? Math.min(DP.st.y, H() - 160) : 96;
    dpPose("normal"); dpPlace(); dpName();
    // 點一下＝摸摸；按住拖＝搬家；長按不動＝設定
    let sx = 0, sy = 0, ox = 0, oy = 0, moved = false, lp = 0, down = false;
    const cat = el.querySelector(".dpCat");
    cat.addEventListener("pointerdown", e => { e.stopPropagation(); down = true; moved = false; sx = e.clientX; sy = e.clientY; ox = DP.x; oy = DP.y; try{ cat.setPointerCapture(e.pointerId); }catch(_){}
      clearTimeout(lp); lp = setTimeout(() => { if(down && !moved){ down = false; dpSettings(); } }, 650); });
    cat.addEventListener("pointermove", e => { if(!down) return; const dx = e.clientX - sx, dy = e.clientY - sy; if(!moved && Math.hypot(dx, dy) < 8) return;
      if(!moved){ moved = true; clearTimeout(lp); DP.mode = "drag"; dpPose("surprised"); el.classList.add("drag"); }
      DP.x = Math.max(0, Math.min(W() - 64, ox + dx)); DP.y = Math.max(60, Math.min(H() - 120, oy - dy)); dpPlace(); });
    const up = () => { if(!down) return; down = false; clearTimeout(lp); el.classList.remove("drag");
      if(moved){ DP.st.x = Math.round(DP.x); DP.st.y = Math.round(DP.y); dpSave(); DP.mode = "sit"; dpPose("happy"); dpNext(2500); }
      else dpPetMe(); };
    cat.addEventListener("pointerup", up); cat.addEventListener("pointercancel", up);
    el.querySelector(".dpBub").addEventListener("click", e => { e.stopPropagation(); const a = DP.bubAct; dpBubble(""); if(a) a(); });
    window.addEventListener("resize", () => { DP.x = Math.min(DP.x, W() - 64); DP.y = Math.min(DP.y, H() - 120); dpPlace(); });
    document.addEventListener("visibilitychange", () => { if(document.visibilityState === "visible") dpCheckFb(); });
    window.addEventListener("hashchange", () => setTimeout(dpPlace, 50));
    document.addEventListener("pointerdown", dpSeeTap, true);
    dpNext(1500); setInterval(dpTick, 60e3); setTimeout(() => { dpCheckFb(); dpTick(); }, 4000); setInterval(dpCheckFb, 5 * 60e3);
    DP.since = Date.now();
    if(window.__mock) window.__dp = { beg: (x, y) => { DP.begNext = 0; DP.lastTap = Date.now() - 11 * 60e3; const r = Math.random; Math.random = () => 0; try{ dpSeeTap({ clientX: x, clientY: y, target: document.body }); } finally { Math.random = r; } }, fb: () => { DP.need = -1; return dpCheckFb(); }, tick: dpTick, st: () => DP };
  }
  const dpSpr = (c, k) => { const hat = DP.st && DP.st.hat; return hat === "xm" && !(Pix.isQn && Pix.isQn(c)) && !(Pix.isMd && Pix.isMd(c)) && !(Pix.isTy && Pix.isTy(c)) && !Pix.isWt(c) ? xmHatIn(sprite(c, k, { xm: 1 }), c, k) : sprite(c, k); };
  function dpPose(k){ if(!DP.el) return; const c = DP.el.querySelector(".dpCat"); c.innerHTML = dpSpr(DP.st.c, k); c.dataset.k = k; }
  function dpName(){ if(DP.el) DP.el.querySelector(".dpName").textContent = DP.st.n || ""; }
  function dpPlace(){ if(!DP.el) return; DP.el.style.left = DP.x + "px"; DP.el.style.bottom = (route === "chat" ? Math.max(DP.y, 150) : DP.y) + "px"; /* 聊天頁別擋到輸入框 */ DP.el.classList.toggle("flip", DP.dir < 0); }
  function dpHidden(){ return !DP.el || Date.now() < DP.hideUntil || document.body.classList.contains("ingame") || document.body.classList.contains("dockKb") || document.body.classList.contains("kbd"); }
  function dpNext(ms){ clearTimeout(DP.t); DP.t = setTimeout(dpAct, ms); }
  function dpAct(){
    if(!DP.el) return; DP.el.hidden = dpHidden(); if(DP.el.hidden){ dpNext(4000); return; }
    if(DP.mode === "drag") return;
    const r = Math.random(), h = dpTP().h, night = h >= 23 || h < 6;
    DP.el.classList.remove("stretch", "zz");
    if(r < (night ? .45 : .2)){ DP.mode = "sleep"; dpPose(Math.random() < .5 ? "loaf" : "curl"); DP.el.classList.add("zz"); dpNext(15000 + Math.random() * 20000); return; }
    if(r < .32){ DP.mode = "stretch"; dpPose("loaf"); DP.el.classList.add("stretch"); setTimeout(() => { if(DP.mode === "stretch"){ DP.el.classList.remove("stretch"); dpPose("happy"); } }, 1600); dpNext(3500); return; }
    if(r < .72){ // 在畫面上到處走（上下左右都會去）
      const tx = 6 + Math.random() * Math.max(10, innerWidth - 76), ty = 70 + Math.random() * Math.max(10, innerHeight - 230);
      dpGo(tx, ty, Math.random() < .5 ? "normal" : "happy", 34); return; }
    DP.mode = "sit"; dpPose(["normal", "happy", "wave"][Math.floor(Math.random() * 3)]);
    if(DP.st.talk && Math.random() < [0, .15, .3, .5][DP.st.talk]) dpBubble(DP_LINES[Math.floor(Math.random() * DP_LINES.length)]);
    dpNext(5000 + Math.random() * 7000);
  }
  // 走到 (tx, ty)：ty 是離畫面下面的距離；done 走到了要做的事
  function dpGo(tx, ty, face, spd, done){
    if(!DP.el) return; clearTimeout(DP.t); DP.el.classList.remove("stretch", "zz");
    DP.mode = "walk"; DP.spd = spd || 34; DP.done = done || null; dpPose(face || "normal"); DP.el.classList.add("walk"); DP.el.classList.toggle("run", DP.spd > 60);
    DP.tx = Math.max(4, Math.min(innerWidth - 68, tx)); DP.ty = Math.max(60, Math.min(innerHeight - 130, ty));
    DP.dir = DP.tx < DP.x ? -1 : 1; dpPlace(); DP.last = performance.now(); cancelAnimationFrame(DP.raf); DP.raf = requestAnimationFrame(dpWalk);
  }
  function dpWalk(t){
    if(DP.mode !== "walk" || !DP.el) return;
    const dt = Math.min(.1, (t - DP.last) / 1000); DP.last = t;
    const dx = DP.tx - DP.x, dy = DP.ty - DP.y, d = Math.hypot(dx, dy), st = DP.spd * dt;
    if(d <= st){ DP.x = DP.tx; DP.y = DP.ty; dpPlace(); DP.el.classList.remove("walk", "run"); DP.mode = "sit"; DP.st.x = Math.round(DP.x); DP.st.y = Math.round(DP.y); dpSave();
      const f = DP.done; DP.done = null; if(f) f(); else { dpPose("normal"); dpNext(2500 + Math.random() * 4000); } return; }
    DP.x += dx / d * st; DP.y += dy / d * st; if(Math.abs(dx) > 2) DP.dir = dx < 0 ? -1 : 1; dpPlace();
    DP.raf = requestAnimationFrame(dpWalk);
  }
  // 偶爾看到站長在點畫面，就跑過去撒嬌要貼貼
  const DP_BEG = ["貼貼～ 🐾", "摸摸我嘛～", "我也要玩！", "陪我一下下好不好", "你在忙什麼呀？", "喵～看我看我", "抱抱！"];
  function dpSeeTap(e){
    if(!DP.el || dpHidden() || DP.mode === "drag" || DP.mode === "beg" || (e.target && e.target.closest && e.target.closest("#dpet, .dpSet"))) return;
    const now = Date.now(), idle = now - (DP.lastTap || now); DP.lastTap = now;
    if(now < (DP.begNext || 0)) return;
    const odds = idle > 10 * 60e3 ? .8 : DP.mode === "sleep" ? .05 : .12;   // 很久沒動、剛回來時比較會跑過來
    if(Math.random() > odds) return;
    DP.begNext = now + (90 + Math.random() * 150) * 1000;
    const tx = e.clientX + (e.clientX > innerWidth / 2 ? -80 : 20), ty = innerHeight - e.clientY - 40;
    const back = idle > 10 * 60e3;
    dpGo(tx, ty, "happy", 120, () => {
      DP.mode = "beg"; dpPose("love"); DP.el.classList.add("beg");
      dpBubble(back ? "你回來了！好想你～" : DP_BEG[Math.floor(Math.random() * DP_BEG.length)]);
      setTimeout(() => { if(DP.mode === "beg"){ DP.el.classList.remove("beg"); DP.mode = "sit"; dpPose("normal"); dpNext(3000); } }, 7000);
    });
  }
  function dpBubble(txt, act){
    if(!DP.el) return; const b = DP.el.querySelector(".dpBub"); clearTimeout(DP.bubT); DP.bubAct = act || null;
    if(!txt){ b.hidden = true; return; }
    b.innerHTML = esc(txt) + (act ? ` <u>去看 ▶</u>` : ""); b.classList.toggle("act", !!act); b.hidden = false;
    b.style.left = "50%"; b.style.marginLeft = "0px"; const r = b.getBoundingClientRect(), pad = 8;
    let sh = 0; if(r.right > innerWidth - pad) sh = innerWidth - pad - r.right; else if(r.left < pad) sh = pad - r.left;
    b.style.marginLeft = sh + "px"; b.style.setProperty("--dpTail", sh + "px");
    DP.bubT = setTimeout(() => { b.hidden = true; DP.bubAct = null; }, act ? 12000 : 6000);
  }
  function dpPetMe(){
    if(!DP.el) return; SFX.tap && SFX.tap(); const wasBeg = DP.mode === "beg"; DP.mode = "pet"; cancelAnimationFrame(DP.raf); DP.el.classList.remove("walk", "run", "stretch", "zz", "beg");
    dpPose("love"); DP.el.classList.remove("hop"); void DP.el.offsetWidth; DP.el.classList.add("hop");
    for(let i = 0; i < 4; i++){ const h = document.createElement("i"); h.className = "dpHeart"; h.style.left = (14 + Math.random() * 36) + "px"; h.style.animationDelay = (i * .12) + "s"; DP.el.appendChild(h); setTimeout(() => h.remove(), 1400); }
    if(wasBeg){ dpBubble("嘿嘿～最喜歡你了 💕"); DP.mode = "sit"; dpNext(4000); return; }
    dpBubble(Math.random() < .5 ? DP_PET[Math.floor(Math.random() * DP_PET.length)] : DP_LINES[Math.floor(Math.random() * DP_LINES.length)]);
    DP.mode = "sit"; dpNext(3500);
  }
  // 感謝走廊：有便利貼等站長看（12/25，沒有 SQL；admin_thanks_pending）
  const THXP = { n: 0, at: 0 };
  async function thxPendLoad(force){
    if(!isAdmin) return 0;
    if(!force && Date.now() - THXP.at < 3 * 60e3) return THXP.n;
    try{ const r = await B.rpc("admin_thanks_pending"); THXP.n = Array.isArray(r) ? r.length : 0; THXP.at = Date.now(); }catch(e){}
    return THXP.n;
  }
  async function thxAlertFill(){
    const n = await thxPendLoad(), el = $("admThxA"); if(!el) return;
    el.innerHTML = n ? `<button class="admAlert" id="admThxGo">${icon("memo")}<span>有 <b>${n}</b> 張便利貼等你看</span><i>去看 ▶</i></button>` : "";
    const b = $("admThxGo"); if(b) b.addEventListener("click", () => { SFX.tap(); thxFrom = "settings"; go("thanks"); });
  }
  async function dpCheckFb(){
    if(!DP.el || document.visibilityState !== "visible" || !B.adminFeedback) return;
    try{ const l = await B.adminFeedback(false); const n = (l || []).filter(fbNeed).length;
      if(n > 0 && n !== DP.need && !dpHidden()) dpBubble(`有 ${n} 則回報在等你回`, () => { admGo("fb"); go("home"); });
      DP.need = n; }catch(e){}
    try{ const t = await thxPendLoad(); if(t > 0 && t !== DP.thx && !dpHidden() && !(DP.need > 0)) dpBubble(`有 ${t} 張便利貼等你看`, () => { thxFrom = "settings"; go("thanks"); }); DP.thx = t; }catch(e){}
  }
  function dpTick(){
    if(!DP.el || dpHidden() || document.visibilityState !== "visible") return;
    const { h, m, wd, day } = dpTP(), mm = h * 60 + m;
    const slots = [[7*60, 10*60, "am", "早安～記得吃早餐喔 🍞"], [12*60, 13*60+30, "noon", "午餐時間到了，先去吃飯吧"], [15*60, 16*60, "tea", "喝口水、站起來動一動～"], [18*60, 19*60+30, "eve", "晚餐時間！吃飽才有力氣 🐾"], [22*60+30, 24*60, "late", "很晚了，準備休息了喔"], [0, 4*60, "night", "這麼晚還沒睡…快去睡覺啦 🌙"]];
    let said; try{ said = JSON.parse(localStorage.getItem("mw_dpSaid") || "{}"); }catch(e){ said = {}; }
    if(said.d !== day) said = { d: day };
    let line = "";
    for(const [a, b, k, t] of slots) if(mm >= a && mm < b && !said[k]){ said[k] = 1; line = t; break; }
    if(!line && (wd === 0 || wd === 6) && h >= 10 && !said.wk){ said.wk = 1; line = "今天是修 bug 日～但也別太累喔"; }
    if(!line && DP.since && Date.now() - DP.since > 50 * 60e3){ DP.since = Date.now(); line = "看螢幕好久了，讓眼睛休息一下吧 👀"; }
    try{ localStorage.setItem("mw_dpSaid", JSON.stringify(said)); }catch(e){}
    if(line){ DP.mode = "sit"; cancelAnimationFrame(DP.raf); DP.el.classList.remove("walk", "run", "beg", "zz", "stretch"); dpPose("wave"); dpBubble(line); dpNext(6000); }
  }
  function dpSettings(){
    if(!DP.el) return; SFX.tap && SFX.tap();
    const o = document.createElement("div"); o.className = "careModal dpSet";
    const paint = () => { o.innerHTML = `<div class="cmBox"><h3>我的桌寵</h3>
      <div class="dpSetPrev">${dpSpr(DP.st.c, "happy")}<b>${esc(DP.st.n || "")}</b></div>
      <label class="dpL">名字</label><input id="dpN" maxlength="8" value="${esc(DP.st.n || "")}" placeholder="幫牠取名字">
      <label class="dpL">選一隻貓</label><div class="dpGrid">${dpCats().map(c => `<button data-c="${c}" class="${c === DP.st.c ? "on" : ""}" title="${esc(CNAME[c] || c)}">${sprite(c, "normal")}</button>`).join("")}</div>
      <label class="dpL">帽子</label><div class="dpTalk">${[["", "不戴"], ["xm", "聖誕帽"]].map(([k, t]) => `<button data-h="${k}" class="${(DP.st.hat || "") === k ? "on" : ""}">${t}</button>`).join("")}</div>
      <label class="dpL">說話</label><div class="dpTalk">${["安靜", "偶爾", "常常", "很多"].map((t, i) => `<button data-t="${i}" class="${(DP.st.talk|0) === i ? "on" : ""}">${t}</button>`).join("")}</div>
      <div class="dpBtns"><button class="btn sub" data-hide>先收起來 1 小時</button><button class="btn" data-ok>好了</button></div></div>`;
      o.querySelectorAll("[data-c]").forEach(b => b.onclick = () => { SFX.tap(); DP.st.c = b.dataset.c; DP.st.n = o.querySelector("#dpN").value.trim() || DP.st.n; dpSave(); dpPose("happy"); paint(); });
      o.querySelectorAll("[data-h]").forEach(b => b.onclick = () => { SFX.tap(); DP.st.hat = b.dataset.h; DP.st.n = o.querySelector("#dpN").value.trim() || DP.st.n; dpSave(); dpPose("happy"); paint(); });
      o.querySelectorAll("[data-t]").forEach(b => b.onclick = () => { SFX.tap(); DP.st.talk = +b.dataset.t; DP.st.n = o.querySelector("#dpN").value.trim() || DP.st.n; dpSave(); paint(); });
      o.querySelector("[data-ok]").onclick = () => { DP.st.n = o.querySelector("#dpN").value.trim().slice(0, 8) || "小窩喵"; dpSave(); dpName(); o.remove(); dpBubble(`我是${DP.st.n}，請多指教 🐾`); };
      o.querySelector("[data-hide]").onclick = () => { DP.hideUntil = Date.now() + 3600e3; DP.el.hidden = true; o.remove(); toast("桌寵去睡午覺了，1 小時後回來 🐾"); };
    };
    const shut = () => { o.remove(); document.body.classList.remove("dpSetOn"); };
    const rm = o.remove.bind(o); o.remove = () => { rm(); document.body.classList.remove("dpSetOn"); };
    paint(); o.addEventListener("click", e => { if(e.target === o) shut(); }); document.body.appendChild(o); document.body.classList.add("dpSetOn");
  }
  const fbNeed = f => { const th = fbThread(f), last = th[th.length - 1]; return !f.done && last && last.by === "u" && !last.r && !fbIsSug(f); };   // 最後一句是對方說的＝在等你回（建議箱的不算）
  const fbCatOf = f => { const s = String(f.code || "") + (f.name || ""); let h = 0; for(const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return COLORS.filter(c => c !== "off")[Math.abs(h) % 5]; };
  const fbParts = f => ({ tag: isBugFb(f) ? "六日回報" : "", text: bugStrip(String((fbThread(f)[0] || {}).body || f.body || "")).trim() });
  const fbKey = f => (f.code || "") + "|" + (f.name || "");   // 同一個小窩、同一個暱稱＝同一個人
  const fbSortL = l => l.slice().sort((a,b) => (fbNeed(b)-fbNeed(a)) || (new Date(b.last_at||b.created_at) - new Date(a.last_at||a.created_at)));
  function fbGroupHtml(g){
    const l = fbSortL(g.l), f = l[0], nNeed = l.filter(fbNeed).length, th = fbThread(f), last = th[th.length - 1] || {};
    const prev = (last.by === "a" ? "你：" : "") + bugStrip(String(last.body || "")).replace(/\s+/g, " ").slice(0, 40);
    return `<button class="fbRow fbGrp${nNeed ? " need" : ""}${l.every(x => x.done) ? " done" : ""}" data-g="${esc(g.k)}">
      <span class="fbAv">${sprite(fbCatOf(f), nNeed ? "surprised" : "happy")}</span>
      <span class="fbMid"><span class="fbNm"><b>${esc(f.name || "（沒有暱稱）")}</b><em class="fbS cnt">${l.length} 則回報</em>${l.some(isBugFb) ? `<em class="fbS bug">六日回報</em>` : ""}</span><small>${esc(prev)}</small></span>
      <span class="fbRt"><i>${agoTxt(f.last_at || f.created_at)}</i>${nNeed ? `<span class="fbWait">${nNeed > 1 ? nNeed + " 則" : ""}等你回</span>` : ""}</span></button>`;
  }
  function fbGroupOpen(k, list){
    const l = fbSortL((list || []).filter(f => fbKey(f) === k)); if(!l.length){ drawAdmin(); return; }
    document.querySelectorAll(".fbSheet").forEach(x => x.remove());
    const o = document.createElement("div"); o.className = "fbSheet"; document.body.appendChild(o); document.body.classList.add("fbOpen");
    const f0 = l[0];
    o.innerHTML = `<div class="fbsTop"><button class="fbsBack" data-x>‹ 回信箱</button><div class="fbsWho">${sprite(fbCatOf(f0), "happy")}<span><b>${esc(f0.name || "（沒有暱稱）")}</b><span class="cpy">${esc(f0.code || "")}</span></span></div></div>
      <div class="fbgHint">${esc(f0.name || "ta")} 傳了 ${l.length} 則回報，點一則看對話</div>
      <div class="fbgList">${l.map(f => { const th = fbThread(f), first = fbParts(f).text.replace(/\s+/g, " ").slice(0, 34), need = fbNeed(f);
        return `<button class="fbRow${need ? " need" : ""}${f.done ? " done" : ""}" data-id="${f.id}"><span class="fbMid"><span class="fbNm">${isBugFb(f) ? `<em class="fbS bug">六日回報</em>` : ""}${f.done ? `<em class="fbS done">已處理</em>` : f.wip ? `<em class="fbS wip">處理中</em>` : `<em class="fbS">新的</em>`}<small class="fbgD">${new Date(f.created_at).toLocaleDateString("zh-TW", { month:"numeric", day:"numeric" })} 傳的</small></span><span class="fbgT">${esc(first)}</span></span>
          <span class="fbRt"><i>${agoTxt(f.last_at || f.created_at)}</i>${need ? `<span class="fbWait">等你回</span>` : `<span class="fbCnt">${th.length} 則</span>`}</span></button>`; }).join("")}</div>`;
    o.querySelector("[data-x]").onclick = () => { SFX.tap(); o.remove(); document.body.classList.remove("fbOpen"); drawAdmin(); };
    o.querySelector(".cpy").onclick = () => { try{ navigator.clipboard.writeText(f0.code || ""); toast("邀請碼複製了"); }catch(_){} };
    o.querySelectorAll(".fbRow").forEach(r => r.onclick = () => { SFX.tap(); fbOpen(+r.dataset.id, list, () => fbGroupOpen(k, list)); });
  }
  function fbRowHtml(f){
    const th = fbThread(f), last = th[th.length - 1] || {}, need = fbNeed(f);
    const prev = (last.by === "a" ? "你：" : "") + bugStrip(String(last.body || "")).replace(/\s+/g, " ").slice(0, 40);
    const st = f.done ? `<em class="fbS done">已處理</em>` : f.wip ? `<em class="fbS wip">處理中</em>` : "";
    return `<button class="fbRow${need ? " need" : ""}${f.done ? " done" : ""}" data-id="${f.id}">
      <span class="fbAv">${sprite(fbCatOf(f), need ? "surprised" : "happy")}</span>
      <span class="fbMid"><span class="fbNm"><b>${esc(f.name || "（沒有暱稱）")}</b>${isBugFb(f) ? `<em class="fbS bug">六日回報</em>` : ""}${st}</span><small>${esc(prev)}</small></span>
      <span class="fbRt"><i>${agoTxt(f.last_at || f.created_at)}</i>${need ? `<span class="fbWait">等你回</span>` : th.length > 1 ? `<span class="fbCnt">${th.length} 則</span>` : ""}</span></button>`;
  }
  // 12/23 快捷回覆：分情境，點了填進回覆框（已經有字就接在後面）
  const FB_QR = [
    { k:"ack", n:"收到了", l:["收到了，謝謝你的回報！站長週末會來修 🐾", "收到～謝謝你特地告訴我！我會找時間看看", "謝謝回報！我先記下來，有進度會再跟你說", "收到了！這幾天比較忙，可能要晚一點才能處理，謝謝你的耐心 🐱"] },
    { k:"ask", n:"問清楚", l:["可以再多說一點嗎？例如在哪個畫面、按了什麼之後發生的？", "請問是在哪個遊戲（或哪一頁）發生的呢？", "請問你是用手機還是電腦？用什麼瀏覽器呢？", "這個問題是每次都會發生，還是偶爾才會？", "可以描述一下當時畫面上看到什麼嗎？"] },
    { k:"try", n:"先試試", l:["可以先重新整理（或把 App 關掉重開）看看嗎？", "可以先離開遊戲，再進來一次看看嗎？", "有可能是網路不穩，換個網路再試一次看看～", "如果還是不行，可以換 Chrome 或 Safari 開開看", "資料都存在伺服器上，重新整理不會不見，可以放心 🐾"] },
    { k:"wip", n:"處理中", l:["找到原因了，正在修！修好會再跟你說 🔧", "這個我這邊也看到了，週末會修好 🐾", "這個比較複雜，可能要多花一點時間，謝謝你的耐心", "這個問題我記下來了，修好會再跟你說"] },
    { k:"fix", n:"修好了", l:["已經修好了，重新整理（或重開 App）看看～", "修好囉！更新之後再試一次，還有問題隨時跟我說 🐱", "謝謝你的回報，多虧你才找到這個問題 🐾"] },
    { k:"sug", n:"建議", l:["謝謝你的建議！我會想想怎麼加進去 🐱", "謝謝你的建議！站長收到了，會慢慢參考，不一定每個都能做到，請見諒 🐱", "這個想法很可愛！先記下來，有機會再做 🐾", "這個目前比較難做到，不過謝謝你的想法～", "這個功能其實已經有囉！在「」可以找到"] },
    { k:"acct", n:"帳號資料", l:["你的資料都還在，不用擔心！", "可以告訴我你的小窩邀請碼和暱稱嗎？我幫你查查看", "換手機可以用「設定 → 換手機 → 連結另一台裝置」把小窩帶過去", "也可以在設定綁定 Google，之後換手機用 Google 登入就能回來"] },
    { k:"bye", n:"謝謝結尾", l:["謝謝你喜歡喵的小窩！🐱", "有任何問題隨時跟我說喔～", "祝你們玩得開心 🐾", "謝謝你的支持，站長會繼續努力的！"] },
  ];
  let fbQrK = "", fbQrId = null;
  async function fbOpen(id, list, back){
    let f = (list || []).find(x => x.id === id); if(!f) return; const orig = f;
    document.querySelectorAll(".fbSheet").forEach(x => x.remove());
    const o = document.createElement("div"); o.className = "fbSheet"; document.body.appendChild(o); document.body.classList.add("fbOpen");
    let doneAfter = false, keepScroll = null; const at = fbAttach(); let fst = null;
    fbfStatus().then(st => { fst = st; if(o.isConnected) at.mount(o.querySelector(".fbAtAdm"), st); });
    const close = (gone) => { o.remove(); document.body.classList.remove("fbOpen"); if(back && !gone){ if(f !== orig) Object.assign(orig, f); back(); } else drawAdmin(); };
    const paint = (keepTxt) => {
      const th = fbThread(f), pp = fbParts(f), cat = fbCatOf(f), txt = keepTxt != null ? keepTxt : "";
      o.innerHTML = `<div class="fbsTop"><button class="fbsBack" data-x>‹ ${back ? "返回" : "回信箱"}</button><div class="fbsWho">${sprite(cat, "happy")}<span><b>${esc(f.name || "（沒有暱稱）")}</b><span class="cpy" data-c="${esc(f.code || "")}">${esc(f.code || "")}</span></span></div><button class="fbsCopy" data-cpall>複製回報</button></div>
        <div class="fbsSt"><button data-s="new" class="${!f.done && !f.wip ? "on" : ""}">新的</button><button data-s="wip" class="${!f.done && f.wip ? "on wip" : ""}">🔧 處理中</button><button data-s="done" class="${f.done ? "on done" : ""}">✓ 已處理</button></div>
        <div class="fbsKind">${fbIsSug(f) ? `<span>📦 這則在建議箱</span><button data-kind="bug">移回收件匣</button>` : `<button data-kind="sug">這是建議，放進建議箱</button>`}</div>
        ${f.alive === false ? `<div class="fbsWarn">這個小窩已經刪除了，對方收不到回覆</div>` : ""}
        <div class="fbsTh">${th.map((t, i) => { const a = t.by === "a", body = i === 0 ? pp.text : bugStrip(t.body).trim();
          const can = !a && f.thread && f.thread.length;
          return `<div class="fbM ${a ? "a" : "u"}${t.r ? " hasRx" : ""}" data-i="${i}"${can ? ` data-rx="1"` : ""}>${a ? "" : `<span class="fbMav">${sprite(cat, "happy")}</span>`}<div class="fbMb">${i === 0 && pp.tag ? `<em class="fbS bug">${esc(pp.tag)}</em>` : ""}${fbAutoBody(t) ? "" : `<div class="fbMt">${esc(body)}</div>`}${fbFilesHtml(t)}<i>${a ? "你・" : ""}${agoTxt(t.at)}</i>${fbRxBadge(t)}</div>${can ? fbRxAdd : ""}</div>`; }).join("")}</div>
        <div class="fbsRe"><button class="fbQrBtn" data-qr>⚡ 快捷回覆</button>
          <textarea maxlength="500" rows="3" placeholder="${f.alive === false ? "這個小窩已經刪除了" : "回覆給 " + esc(f.name || "對方") + "，對方的手機會收到通知"}"></textarea>
          <div class="fbAtAdm"></div>
          <div class="fbsAct"><label class="fbChk"><input type="checkbox" ${doneAfter ? "checked" : ""}> 送出後標成已處理</label><button class="btn" data-send>送出回覆</button></div>
          ${isBoss() ? `<button class="fbsDel" data-del>🗑 刪除這則回報</button>` : ""}</div>`;
      const ta = o.querySelector("textarea"); ta.value = txt; at.mount(o.querySelector(".fbAtAdm"), fst);
      o.querySelector("[data-x]").onclick = () => { SFX.tap(); close(); };
      o.querySelector(".cpy").onclick = e => { e.stopPropagation(); try{ navigator.clipboard.writeText(f.code || ""); toast("邀請碼複製了"); }catch(_){} };
      // 整則回報（含後面的對話）複製成文字，貼給 Claude 或存起來，不用一直截圖（12/13）
      o.querySelector("[data-cpall]").onclick = async e => { e.stopPropagation(); SFX.tap();
        const t = fbThread(f).map((x, i) => { const b = bugStrip(x.body).trim(); return i === 0 ? b : (x.by === "a" ? "站長：" : (f.name || "對方") + "：") + b; });
        const txt = `${f.name || "（沒有暱稱）"}（${f.code || "沒有邀請碼"}）\n${t[0] || ""}` + (t.length > 1 ? "\n\n— 後來的對話 —\n" + t.slice(1).join("\n") : "");
        toast(await copyText(txt) ? "整則回報複製好了" : "沒辦法自動複製"); };
      o.querySelector(".fbChk input").onchange = e => { doneAfter = e.target.checked; };
      o.querySelectorAll("[data-kind]").forEach(b => b.onclick = () => { SFX.tap(); const ov = fbKindOv(); ov[f.id] = b.dataset.kind; const ks = Object.keys(ov); if(ks.length > 400) delete ov[ks[0]];
        try{ localStorage.setItem("mw_fbKind", JSON.stringify(ov)); }catch(e){} toast(b.dataset.kind === "sug" ? "放進建議箱了 📦" : "移回收件匣了"); paint(ta.value); });
      // 快捷回覆：平常收成一顆按鈕，按了才從下面跳出來，選一句就關掉（12/23 站長說擋到訊息）
      if(fbQrId !== f.id){ fbQrId = f.id; fbQrK = fbIsSug(f) ? "sug" : "ack"; }
      o.querySelector("[data-qr]").onclick = () => { SFX.tap();
        const pop = document.createElement("div"); pop.className = "fbQrPop";
        pop.innerHTML = `<div class="fbQr"><div class="fbQrH">⚡ 快捷回覆<small>點一句就會填進回覆框</small><button class="fbQrX" data-qx>✕</button></div><div class="fbQrC">${FB_QR.map(c => `<button data-qc="${c.k}">${c.n}</button>`).join("")}</div><div class="fbQrL"></div></div>`;
        const shut = () => pop.remove();
        const qrPaint = () => { const c = FB_QR.find(x => x.k === fbQrK) || FB_QR[0];
          pop.querySelectorAll("[data-qc]").forEach(b => b.classList.toggle("on", b.dataset.qc === c.k));
          pop.querySelector(".fbQrL").innerHTML = c.l.map((t, i) => `<button data-qt="${i}">${esc(t)}</button>`).join("");
          pop.querySelectorAll("[data-qt]").forEach(b => b.onclick = () => { SFX.tap(); const t = c.l[+b.dataset.qt]; ta.value = ta.value.trim() ? ta.value.trim() + "\n" + t : t; ta.dispatchEvent(new Event("input")); shut(); toast("填進回覆框了，看一下再送出 🐾"); }); };
        pop.querySelectorAll("[data-qc]").forEach(b => b.onclick = () => { SFX.tap(); fbQrK = b.dataset.qc; qrPaint(); });
        pop.querySelector("[data-qx]").onclick = () => { SFX.tap(); shut(); };
        pop.addEventListener("click", e => { if(e.target === pop) shut(); });
        qrPaint(); document.body.appendChild(pop); };
      o.querySelectorAll("[data-s]").forEach(b => b.onclick = async () => { const k = b.dataset.s; SFX.tap();
        try{ if(k === "done"){ if(!f.done) await B.adminFeedbackSet(f.id, true, false); }
          else { if(f.done) await B.adminFeedbackSet(f.id, false, false); await B.adminFeedbackWip(f.id, k === "wip"); }
          f.done = k === "done"; f.wip = k === "wip"; SFX.select(); toast(k === "done" ? "標成已處理了" : k === "wip" ? "標成處理中了，對方也看得到 🔧" : "改回新的了"); paint(ta.value); }
        catch(e){ toast("沒有成功，再試一次"); } });
      o.querySelector("[data-send]").onclick = async e => { const t = ta.value.trim(); if(!t && !at.has()){ toast("先寫一點回覆喔"); return; } if(at.busy()) return;
        const b = e.currentTarget; b.disabled = true; b.textContent = "送出中…";
        try{ let sent = [];
          if(at.has()){ const ids = await at.upload(); if(!ids){ b.disabled = false; b.textContent = "送出回覆"; return; }
            await B.adminReplyFiles(f.id, t, ids); sent = at.items.map(x => ({ id: x.id, kind: x.kind })); at.clear(); }
          else await B.adminReply(f.id, t);
          // 伺服器的 admin_reply 會自動標成已處理；沒勾「送出後標成已處理」就改回「處理中」
          if(doneAfter) await B.adminFeedbackSet(f.id, true, false).catch(() => {});
          else { await B.adminFeedbackSet(f.id, false, false).catch(() => {}); await B.adminFeedbackWip(f.id, true).catch(() => {}); }
          SFX.select(); toast("回覆送出了 🐾");
          const all = await B.adminFeedback(true).catch(() => null); const nf = all && all.find(x => x.id === f.id);
          if(nf) f = nf; else { f.thread = fbThread(f).concat([{ by: "a", body: t, at: new Date().toISOString(), files: sent.length ? sent : undefined }]); f.done = doneAfter; f.wip = !doneAfter; }
          paint(""); }
        catch(err){ console.error(err); b.disabled = false; b.textContent = "送出回覆"; toast(fbfErrTxt(err && err.message) || "沒有成功，再試一次", 4000); } };
      const del = o.querySelector("[data-del]"); if(del) del.onclick = async () => { if(del.dataset.arm !== "1"){ del.dataset.arm = "1"; del.textContent = "再按一次刪除"; setTimeout(() => { if(del.isConnected){ del.dataset.arm = ""; del.textContent = "🗑 刪除這則回報"; } }, 2500); return; }
        try{ await B.adminFeedbackSet(f.id, false, true); SFX.tap(); toast("刪除了"); if(back){ const i = list.indexOf(orig); if(i >= 0) list.splice(i, 1); close(); } else close(); }catch(e){ toast("沒有成功，再試一次"); } };
      const thEl = o.querySelector(".fbsTh"); fbFilesLoad(thEl); requestAnimationFrame(() => { thEl.scrollTop = keepScroll != null ? keepScroll : thEl.scrollHeight; keepScroll = null; });
      // 表情回應：回應最後一句（例如對方說謝謝）＝當作回覆了，自動標成已處理
      if(B.adminFbReact) fbRxBind(thEl, f, async (id, i, k) => { const r = await B.adminFbReact(id, i, k); if(k && i === f.thread.length - 1 && !f.done){ f.done = true; f.wip = false; toast("放好表情了，這則標成已處理 ✓"); const te = o.querySelector(".fbsTh"); keepScroll = te ? te.scrollTop : null; paint(o.querySelector("textarea") ? o.querySelector("textarea").value : ""); } return r; },
        () => { keepScroll = thEl.scrollTop; paint(ta.value); });
    };
    paint();
  }
  // ---- 刪除小窩 ----
  function wipeLocal(){   // keep only look-and-feel preferences on this phone
    const keep = /^mw_(theme|font|kb|kbsize|sysKb|tsFeel|sfx|anim|caret|wall)$/;
    try{ Object.keys(localStorage).filter(k=>k.startsWith("mw_") && !keep.test(k)).forEach(k=>localStorage.removeItem(k)); }catch(e){}
  }
  let stillChk = 0;
  function checkStillIn(){   // 站長把人移出或刪掉小窩後，打開 App 時發現
    if(isAdmin || !B || !B.membership || Date.now() - stillChk < 60000) return; stillChk = Date.now();
    const cid = B.coupleId;
    B.membership().then(m=>{ if(m && m.couple_id===cid) return;
      const o = modal(`<h3>你已經不在這個小窩了 🐾</h3><p>這個小窩已經被刪除，或你已經被移出小窩。</p><button class="btn" id="ngOk" style="width:100%">好</button>`);
      const go2 = ()=>{ wipeLocal(); location.replace(location.pathname); };
      o.querySelector("#ngOk").addEventListener("click", go2); setTimeout(go2, 8000);
    }).catch(()=>{});
  }
  function nestGone(){
    const o = modal(`<h3>這個小窩已經被刪除了 🐾</h3><p>${esc(partner() ? partner().name : "ta")} 刪除了你們的小窩，聊天和遊戲紀錄都已經清掉了。</p><button class="btn" id="ngOk" style="width:100%">好</button>`);
    const go2 = ()=>{ wipeLocal(); location.replace(location.pathname); };
    o.querySelector("#ngOk").addEventListener("click", go2); setTimeout(go2, 8000);
  }
  function askLeaveFam(){
    SFX.tap();
    const fam = isFam(); const o = modal(`<h3>${fam ? "要離開這個家嗎？" : "要離開小窩嗎？"}</h3><p>離開之後你就看不到${fam ? "家裡" : "小窩"}的聊天和遊戲了，${fam ? "其他家人" : "對方"}的紀錄都會留著。<br>想回來的話，再請${fam ? "家人" : "對方"}給你邀請碼就好。</p>
      <button class="btn" id="lvGo" style="width:100%">確定離開</button><button class="btn sub" id="lvNo" style="width:100%;margin-top:8px">先不要</button>`);
    o.querySelector("#lvNo").addEventListener("click", ()=>o.remove());
    o.querySelector("#lvGo").addEventListener("click", async ()=>{
      const b = o.querySelector("#lvGo"); b.disabled = true; b.textContent = "離開中…";
      try{
        try{ await B.send(fam ? `${me.name||"家人"} 離開了這個家` : `${me.name||"ta"} 離開了小窩`, "game", me.name, me.cat); }catch(e){}
        await B.leaveNest(); wipeLocal();
        o.querySelector(".cmBox").innerHTML = `<h3>已經離開了 🐾</h3><p>謝謝你來玩！</p>`;
        setTimeout(()=>location.replace(location.pathname), 1800);
      }catch(e){ console.error(e); b.disabled = false; b.textContent = "確定離開";
        toast(String(e.message||e).includes("NEED_SQL") ? "網站還沒設定好離開功能，請聯絡站長" : "離開失敗，請檢查網路再試一次", 4000); }
    });
  }
  function askDeleteNest(){
    if(members.length > 1) return askLeaveFam();
    SFX.tap();
    const o = modal(`<h3>🗑 要刪除小窩嗎？</h3><p>這個小窩的聊天、遊戲紀錄、記事本、養的貓會全部刪掉。<br><b>刪了就救不回來喔</b></p>
      <button class="btn" id="dnNext" style="width:100%">繼續</button><button class="btn sub" id="dnNo" style="width:100%;margin-top:8px">不要刪</button>`);
    o.querySelector("#dnNo").addEventListener("click", ()=>o.remove());
    o.querySelector("#dnNext").addEventListener("click", ()=>{
      o.querySelector(".cmBox").innerHTML = `<h3>最後確認</h3><p>請輸入「<b>刪除</b>」兩個字，再按確定。</p><input id="dnTxt" maxlength="4" placeholder="刪除" style="width:100%;box-sizing:border-box;font:inherit;font-size:18px;padding:8px;border:3px solid var(--line);margin:6px 0 10px">
        <button class="btn" id="dnGo" style="width:100%">確定刪除</button><button class="btn sub" id="dnNo2" style="width:100%;margin-top:8px">不要刪</button>`;
      o.querySelector("#dnNo2").addEventListener("click", ()=>o.remove());
      o.querySelector("#dnGo").addEventListener("click", async ()=>{
        if(o.querySelector("#dnTxt").value.trim() !== "刪除"){ toast("要輸入「刪除」兩個字喔"); return; }
        const b = o.querySelector("#dnGo"); b.disabled = true; b.textContent = "刪除中…";
        try{
          await B.deleteNest();
          ctx.broadcast({ g:"nest", k:"gone" });
          wipeLocal();
          o.querySelector(".cmBox").innerHTML = `<h3>小窩刪除了 🐾</h3><p>資料都清掉了，謝謝你來玩！</p>`;
          setTimeout(()=>location.replace(location.pathname), 1800);
        }catch(e){ console.error(e); b.disabled = false; b.textContent = "確定刪除"; if(String(e.message||e).includes("family_leave_instead")){ o.remove(); askLeaveFam(); return; }
          toast(String(e.message||e).includes("NEED_SQL") ? "網站還沒設定好刪除功能，請聯絡站長" : "刪除失敗，請檢查網路再試一次", 4000); }
      });
    });
  }
  ctx.onBroadcast(p=>{ if(p && p.g === "nest" && p.k === "gone" && p.from !== me.uid) nestGone(); });
  // ---- 意見問卷（填完送博士貓） ----
  const SV = { on:false, done:false, ok:false, declines:0, today:false, shown:false };
  // 選項前面有「+」的是後來加的（12/9），要等資料庫跑了 update_106（survey_me 回傳 v >= 2）才顯示，不然送出會被伺服器擋掉
  const SV_O = (s) => s.split("|").map(x=>{ const nw = x[0] === "+", [v, l] = (nw ? x.slice(1) : x).split(":"); return [v, l, nw]; });
  const SV_PAGES = [
    { t:"整體感覺", q:[["r1","star","整體來說，你喜歡喵的小窩嗎？"],["r2","star","畫面好不好看、可不可愛？"],["r3","star","用起來順不順、會不會卡卡的？"]] },
    { t:"平常怎麼用", q:[["q4","one","你通常跟誰一起用？",SV_O("couple:情侶|bestie:閨蜜|bro:兄弟|+family:家人|solo:自己一個人")],
      ["q5","many","你最常用哪些功能？（最多選 3 個）",SV_O("chat:聊天|sticker:傳貼圖|pet:養貓咪|deco:佈置房間|games:小遊戲|claw:夾娃娃|stock:貓貓股市|"+(NO_MEDIA?"":"album:相簿|")+"daily:早安晚安|notes:記事本|+money:記帳存錢|+keyboard:喵喵鍵盤"),3],
      ["q6","one","你多久來一次？",SV_O("many:每天好幾次|daily:每天一次|week:一週幾次|rare:偶爾想到才來")]] },
    { t:"遊戲", q:[["q7","many","你最喜歡哪幾個遊戲？（最多選 3 個）",SV_O("moqi:默契大考驗|meld:想到一起|draw:你畫我猜|bingo:喵喵賓果|fishing:釣魚大賽|claw:喵喵夾娃娃機|claw3d:3D 夾娃娃機|stock:貓貓股市|match3:喵喵消消樂|tetris:喵喵方塊|catstack:疊貓貓|runner:跳跳貓|whack:打老鼠|memory:貓貓翻牌配對|defense:守護罐罐大作戰|boat:喵喵划龍舟|runaway:喵喵大逃亡|fight:貓咪格鬥|quickdraw:西部快槍手|pool:喵喵撞球|gomoku:五子棋|chess:喵喵西洋棋|banqi:喵喵暗棋|battleship:喵喵海戰|guess:終極密碼|sashimi:喵喵廚房|stars:等你的星星罐|+catlife:貓貓的一生|+nobump:喵喵別亂碰|+typing:喵喵打字|+wheel:幫我選|+squish:捏捏喵|+crispy:脆皮捏捏"),3],
      ["q8","one","遊戲的難度你覺得？",SV_O("easy:太簡單|ok:剛剛好|hard:有點難|toohard:太難了")]] },
    { t:"希望小窩多什麼", q:[["q9","many","你最希望小窩多出什麼？（最多選 3 個）",SV_O("duo:更多雙人遊戲|deco:更多家具和裝飾|gift:送禮物給另一半|sticker:更多貼圖|breed:更多貓咪品種|room2:第二個房間|holiday:節日活動|spend:更多可以花貓幣的地方|+quest:做任務拿限定小貓"),3],
      ["q10","many","有沒有遇到讓你不開心的地方？（可以複選）",SV_O("lag:會卡卡的|howto:看不懂怎麼玩|small:字太小|coins:貓幣太難賺|none:沒有遇到，都很好"),5]] },
    { t:"想說的話", q:[["txt","text","有什麼想對小窩說的嗎？\n想要的功能、遇到的問題，或是單純打聲招呼都可以喔～（可以不填）"]] },
  ];
  const SV_NEED = 5;
  async function svLoad(){ try{ const r = await B.rpc("survey_me"); SV.on = !!(r && r.on); SV.done = !!(r && r.done); SV.declines = +(r && r.declines) || 0; SV.today = !!(r && r.declined_today); SV.v = +(r && r.v) || 1; SV.ok = true; }catch(e){ SV.ok = false; } return SV; }
  const svStar = on => `<svg viewBox="0 0 11 11" shape-rendering="crispEdges"><path d="M5 0h1v2h1v2h4v1h-1v1h-1v1h1v4h-1v-1h-1v-1h-1v-1h-3v1h-1v1h-1v1h-1v-4h1v-1h-1v-1h-1v-1h4v-2h1z" fill="${on?"#ffcf4a":"#ece3d8"}" stroke="${on?"#5a3b2e":"#cbbdb0"}" stroke-width=".6" paint-order="stroke"/></svg>`;
  function svIntro(){
    const o = modal(`<div class="svTop">${sprite("star","wave")}</div>
      <h3>嗨嗨～打擾一下下！</h3>
      <p class="svP">喵的小窩開張一段時間了，謝謝你一直來陪貓咪玩 💕<br>想聽聽你的想法，讓小窩變得更好。<br>只要點一點，大約 1～2 分鐘就好～</p>
      <div class="svGift">${sprite("star","happy")}<div><b>填完送你一隻「博士貓」</b><small>戴著黑框眼鏡、博學多聞的限定小貓，只有填問卷才拿得到喔！</small></div></div>
      <button class="btn" id="svGo" style="width:100%">好呀，幫忙填一下</button><button class="btn sub" id="svLater" style="width:100%;margin-top:8px">下次再說</button>
      <div class="k svK">想填的時候，可以到「設定」最上面找到問卷</div>`, "svModal");
    o.querySelector("#svGo").addEventListener("click", ()=>{ SFX.select(); o.remove(); svForm(false); });
    o.querySelector("#svLater").addEventListener("click", ()=>{ SFX.tap(); o.remove(); svDecline(); });
    o.addEventListener("click", e=>{ if(e.target===o) svDecline(); });
  }
  function svForm(preview){
    const A = {}, O = {}; let pg = 0;
    const o = modal(`<div id="svB"></div>`, "svModal svForm");
    o.addEventListener("click", e=>{ if(e.target===o){ kbOff(); if(!preview) svDecline(); } });
    const box = o.querySelector("#svB");
    const ansd = k => A[k] != null && A[k] !== "skip" && !(Array.isArray(A[k]) && !A[k].length);
    const cnt = () => SV_PAGES.flatMap(p=>p.q).filter(q=>q[1]!=="text" && ansd(q[0])).length;
    const skipBtn = k => `<button class="svSkip ${A[k]==="skip"?"on":""}" data-skip="${k}">不想回答</button>`;
    function qHtml(q){
      const [k, type, label, opts0, max] = q, opts = (opts0 || []).filter(o => !o[2] || SV.v >= 2);
      let body = "";
      if(type==="star") body = `<div class="svStars">${[1,2,3,4,5].map(n=>`<button data-k="${k}" data-v="${n}" aria-label="${n} 顆星">${svStar(typeof A[k]==="number" && A[k]>=n)}</button>`).join("")}<span>${typeof A[k]==="number" ? ["","不太喜歡","普通","還不錯","喜歡","超喜歡！"][A[k]] : ""}</span></div>`;
      else if(type==="text") body = `<textarea id="svTxt" maxlength="300" rows="4" placeholder="寫在這裡～">${esc(A.txt||"")}</textarea><div class="svCnt"><span id="svTN">${(A.txt||"").length}</span> / 300</div>`;
      else { const sel = v => type==="one" ? A[k]===v : Array.isArray(A[k]) && A[k].includes(v);
        body = `<div class="svOpts ${opts.length>8?"many":""}">${opts.map(([v,n])=>`<button class="${sel(v)?"on":""}" data-k="${k}" data-v="${v}">${esc(n)}</button>`).join("")}<button class="${sel("other")?"on":""}" data-k="${k}" data-v="other">其他（自己寫）</button></div>
          ${sel("other") ? `<input class="svOther" data-o="${k}" maxlength="60" placeholder="寫下你的想法（最多 60 字）" value="${esc(O[k]||"")}">` : ""}`; }
      return `<div class="svQ" data-q="${k}"><div class="svQH"><b>${esc(label).replace(/\n/g,"<br>")}</b>${type==="text" ? "" : skipBtn(k)}</div>${body}${max && type==="many" ? `<div class="svCnt">${Array.isArray(A[k]) ? A[k].length : 0} / ${max}</div>` : ""}</div>`;
    }
    const kbOff = () => { if(dock && dock.host && dock.fld && o.contains(dock.fld.el)) dock.close(); };
    // 跟聊天一樣用喵喵鍵盤（設定成手機鍵盤的人就用手機鍵盤）
    const meowKb = (el, max, onIn) => { const f = caretField(el, max); el.addEventListener("input", ()=>onIn(el.value)); const d = dockKeyboard(f, { enterLabel:"完成" });
      el.addEventListener("click", ()=>setTimeout(()=>{ try{ el.scrollIntoView({ block:"center", behavior:"smooth" }); }catch(e){} }, 120)); return d; };
    function draw(){
      kbOff();
      const P = SV_PAGES[pg], last = pg === SV_PAGES.length - 1, n = cnt();
      box.innerHTML = `<div class="svHd"><span>${preview ? "預覽模式・" : ""}${pg+1} / ${SV_PAGES.length}</span><b>${P.t}</b><button class="svX" id="svClose" aria-label="關閉">✕</button></div>
        <div class="svBar"><i style="width:${Math.round((pg+1)/SV_PAGES.length*100)}%"></i></div>
        ${P.q.map(qHtml).join("")}
        ${last ? `<div class="svNeed ${n>=SV_NEED?"ok":""}">${n>=SV_NEED ? `${sprite("star","happy")}已經回答 ${n} 題，可以送出拿博士貓囉！` : `已經回答 ${n} 題，至少回答 ${SV_NEED} 題才能送出喔<br><small>（選「不想回答」的不算）</small>`}</div>` : ""}
        <div class="svNav">${pg ? `<button class="btn sub" id="svPrev">上一頁</button>` : `<span></span>`}${last ? `<button class="btn" id="svSend" ${n>=SV_NEED?"":"disabled"}>送出 💌</button>` : `<button class="btn" id="svNext">下一頁</button>`}</div>`;
      box.querySelectorAll("[data-v]").forEach(b=>b.addEventListener("click", ()=>{
        const k = b.dataset.k, v = b.dataset.v, q = P.q.find(x=>x[0]===k); SFX.tap();
        if(q[1]==="star") A[k] = +v;
        else if(q[1]==="one") A[k] = A[k]===v ? undefined : v;
        else { let a = Array.isArray(A[k]) ? A[k].slice() : [];
          if(a.includes(v)) a = a.filter(x=>x!==v);
          else { if(v==="none") a = []; else a = a.filter(x=>x!=="none"); if(a.length >= (q[4]||3)){ toast(`最多只能選 ${q[4]||3} 個喔`); return; } a.push(v); }
          A[k] = a; }
        draw(); }));
      box.querySelectorAll("[data-skip]").forEach(b=>b.addEventListener("click", ()=>{ const k = b.dataset.skip; SFX.tap(); A[k] = A[k]==="skip" ? undefined : "skip"; draw(); }));
      box.querySelectorAll("[data-o]").forEach(i=>meowKb(i, 60, v=>{ O[i.dataset.o] = v; }));
      const tx = box.querySelector("#svTxt"); if(tx) meowKb(tx, 300, v=>{ A.txt = v; const c = box.querySelector("#svTN"); if(c) c.textContent = [...v].length; });
      const pv = box.querySelector("#svPrev"); if(pv) pv.addEventListener("click", ()=>{ SFX.tap(); pg--; draw(); box.scrollIntoView({block:"start"}); });
      const nx = box.querySelector("#svNext"); if(nx) nx.addEventListener("click", ()=>{ SFX.tap(); pg++; draw(); o.querySelector(".cmBox").scrollTop = 0; });
      box.querySelector("#svClose").addEventListener("click", ()=>{ if(!preview && cnt() && !confirm("還沒送出，確定要關掉嗎？填的內容不會保存喔")) return; kbOff(); o.remove(); if(!preview) svDecline(); });
      const sd = box.querySelector("#svSend"); if(sd) sd.addEventListener("click", send);
    }
    async function send(){
      const sd = box.querySelector("#svSend"); sd.disabled = true; sd.textContent = "送出中…";
      const ans = {};
      SV_PAGES.flatMap(p=>p.q).forEach(([k,type])=>{ if(type==="text"){ const t = (A.txt||"").trim(); if(t) ans.txt = t.slice(0,300); return; }
        ans[k] = ansd(k) ? A[k] : "skip"; const oth = (O[k]||"").trim(); if(oth && (A[k]==="other" || (Array.isArray(A[k]) && A[k].includes("other")))) ans[k+"o"] = oth.slice(0,60); });
      kbOff();
      if(preview){ o.remove(); svThanks(true); return; }
      try{ const r = await B.rpc("survey_submit", { p_ans: ans });
        if(r && r.ok){ SV.done = true; o.remove(); svThanks(false); return; }
        toast(r && r.reason==="done" ? "你已經填過囉，謝謝你！" : r && r.reason==="off" ? "問卷已經結束了，謝謝你～" : r && r.reason==="few" ? `至少要回答 ${SV_NEED} 題喔` : "沒有送出成功，再試一次");
        if(r && (r.reason==="done" || r.reason==="off")){ o.remove(); SV.done = r.reason==="done"; return; } }
      catch(e){ toast("連不上網路，再試一次"); }
      sd.disabled = false; sd.textContent = "送出 💌";
    }
    draw();
  }
  function svThanks(preview){
    SFX.level(); burst && burst();
    const o = modal(`<div class="svTop big">${sprite("star","wave")}</div><h3>${preview ? "預覽結束" : "收到了！謝謝你 💕"}</h3>
      <p class="svP">每一則意見我們都會認真看，<br>一起讓小窩越來越好～</p>
      ${preview ? `<div class="svGift">${sprite("star","happy")}<div><b>預覽模式：不會送出，也不會拿到博士貓</b><small>正式填寫要先在後台按「開始問卷」</small></div></div>` : `<div class="svGift">${sprite("star","happy")}<div><b>你得到了「博士貓」！</b><small>隨時可以到「設定」換成牠</small></div></div>`}
      ${preview || me.cat==="star" ? "" : `<button class="btn" id="svUse" style="width:100%">現在就換成博士貓</button>`}
      <button class="btn sub" id="svOk" style="width:100%;margin-top:8px">${preview ? "關閉（預覽不會送出）" : "好的"}</button>`, "svModal");
    o.querySelector("#svOk").addEventListener("click", ()=>o.remove());
    const u = o.querySelector("#svUse"); if(u) u.addEventListener("click", async ()=>{ u.disabled = true; if(!(await wearCat("star"))){ u.disabled = false; return; } o.remove(); toast(`${sprite("star","wave")} 換好了，博士貓來囉！`); if(view==="settings") render(); });
  }
  // 站長後台：自己發緊急公告（最上面的跑馬燈）、開關省電模式（update_92）
  /* 卡片公告（12/10）：後台發的公告寫成「【標題】〔時間〕說明」就是卡片樣式（不用改資料庫；舊版手機看到的跑馬燈也讀得懂） */
  const NT_RE = /^【([^】]{1,24})】(?:〔([^〕]{1,40})〕)?([\s\S]*)$/;
  function ntParse(txt){ const m = NT_RE.exec(String(txt || "").trim()); if(!m) return null; return { t: m[1].trim(), time: (m[2] || "").trim(), msg: m[3].trim() }; }
  function ntHash(t){ let h = 0; for(const c of String(t)) h = (h * 31 + c.codePointAt(0)) | 0; return (h >>> 0).toString(36); }
  const NT_CARD_TPL = [["停機維護", "伺服器要睡個小覺", "今天 01:00 ～ 01:10", "這段時間聊天和遊戲會連不上，資料都不會不見喔～時間到之後重新整理就好了"],
    ["伺服器很卡", "小窩有點卡卡的", "", "伺服器太累了，站長正在修理中！先不要一直重新整理，聊天和遊戲紀錄都不會不見喔～"],
    ["修好了", "小窩修好囉！", "", "謝謝大家的耐心等待，有任何問題可以到設定的「回報問題」告訴站長"]];
  const NT_TPL = [
    ["伺服器很卡", "🐾 緊急公告：小窩現在比較卡，是伺服器太累了，站長正在修理中！先不要一直重新整理，聊天和遊戲紀錄都不會不見喔～修好會再通知大家 🧡"],
    ["維修中", "🔧 小窩正在維修中，有些功能可能暫時不能用，修好會再通知大家，謝謝耐心等待 🐾"],
    ["修好了", "🎉 小窩修好囉！謝謝大家的耐心等待，有任何問題可以到設定的「回報問題」告訴站長 🧡"],
  ];
  async function admNotice(){
    const box = $("admNotice"); if(!box) return;
    if(box.contains(document.activeElement) && document.activeElement.tagName === "TEXTAREA") return;   // 正在打字就先不重畫
    let d = null, err = "";
    try{ d = await B.siteNotice(); }catch(e){ err = /site_notice|relation|schema/i.test(String(e && e.message || e)) ? "db" : "net"; }
    if(!$("admNotice")) return;
    // 可以收合（跟其他後台區塊一樣，記住開關）；標題旁邊顯示現在的狀態
    const head = (sm) => `<h3 class="admFH">📢 緊急公告／省電模式<small>${sm}</small><i class="admArr">▾</i></h3>`;
    const foldBind = () => { const h = box.querySelector(".admFH"); if(h) h.addEventListener("click", () => { const open = !box.classList.contains("open"); box.classList.toggle("open", open); admFoldSet("notice", open); SFX.tap(); }); };
    if(err === "db"){ box.innerHTML = head("還沒開") + `<div class="admFB"><div class="k">資料庫還沒加上這個功能（要先跑 update_92）</div></div>`; foldBind(); return; }
    d = d || { is_on:false, txt:"", lite:false };
    box.innerHTML = head(d.is_on ? (d.lite ? "公告中・省電中" : "公告中") : d.lite ? "省電中" : "關著") + `<div class="admFB">
      <div class="ntNow ${d.is_on ? "on" : ""}">${d.is_on ? `現在公告中：<b>${esc(d.txt)}</b>` : "現在沒有公告"}${d.lite ? `<br>🔋 省電模式開著（大家的背景更新變慢 3 倍）` : ""}${err ? `<br><small>（讀不到最新狀態，網路或伺服器在卡）</small>` : ""}</div>
      <div class="kbOpt ntKind"><span>樣式</span><div class="seg" id="ntKind"><button data-k="card" class="${!d.txt || ntParse(d.txt) ? "on" : ""}">卡片</button><button data-k="run" class="${d.txt && !ntParse(d.txt) ? "on" : ""}">跑馬燈</button></div></div>
      <div id="ntCardF" class="${!d.txt || ntParse(d.txt) ? "" : "hidden"}">
        <div class="ntTpl">${NT_CARD_TPL.map((t, i) => `<button class="btn sub" data-ntc="${i}">${esc(t[0])}</button>`).join("")}</div>
        <input id="ntT" maxlength="24" placeholder="標題（例如：伺服器要睡個小覺）" value="${esc((ntParse(d.txt) || {}).t || "")}">
        <input id="ntTime" maxlength="40" placeholder="時間（可以不寫，例如：今天 01:00 ～ 01:10）" value="${esc((ntParse(d.txt) || {}).time || "")}">
        <textarea id="ntMsg" maxlength="200" rows="3" placeholder="說明（最多 200 字）">${esc((ntParse(d.txt) || {}).msg || "")}</textarea>
        <button class="btn sub" id="ntPrev" style="width:100%;margin-top:6px">先看看卡片長怎樣（只有你看得到）</button>
        <div class="k" style="margin-top:4px">大家打開 App 會跳一次卡片，之後收成右上角「公告」小標籤；停機時連不上的人也會看到（要在停機前發）。</div></div>
      <div id="ntRunF" class="${d.txt && !ntParse(d.txt) ? "" : "hidden"}">
      <div class="ntTpl">${NT_TPL.map((t, i) => `<button class="btn sub" data-nt="${i}">${esc(t[0])}</button>`).join("")}</div>
      <textarea id="ntTxt" maxlength="300" rows="3" placeholder="公告內容（最多 300 字），也可以按上面的範本">${esc(d.txt && !ntParse(d.txt) ? d.txt : "")}</textarea></div>
      <label class="ntLite"><input type="checkbox" id="ntLite" ${d.lite ? "checked" : ""}> 🔋 同時開省電模式（伺服器很卡的時候用）</label>
      <div class="row" style="gap:8px;margin-top:8px"><button class="btn" id="ntGo" style="flex:1">發布公告</button><button class="btn sub" id="ntOff" style="flex:1">${d.is_on || d.lite ? "全部關掉" : "關掉"}</button></div>
      <div class="k" style="margin-top:6px">發布後大家幾分鐘內就會看到（不用等更新網站）。修好之後記得按「全部關掉」。</div></div>`;
    foldBind();
    const ta = box.querySelector("#ntTxt");
    box.querySelectorAll("[data-nt]").forEach(b => b.addEventListener("click", () => { SFX.tap(); ta.value = NT_TPL[+b.dataset.nt][1]; if(+b.dataset.nt === 0) box.querySelector("#ntLite").checked = true; if(+b.dataset.nt === 2) box.querySelector("#ntLite").checked = false; }));
    const isCard = () => box.querySelector('#ntKind [data-k="card"]').classList.contains("on");
    const cardTxt = () => { const t = box.querySelector("#ntT").value.trim(), tm = box.querySelector("#ntTime").value.trim().replace(/[〔〕]/g, ""), m = box.querySelector("#ntMsg").value.trim(); return t ? `【${t.replace(/[【】]/g, "")}】${tm ? `〔${tm}〕` : ""}${m}` : ""; };
    box.querySelectorAll("#ntKind [data-k]").forEach(b => b.addEventListener("click", () => { SFX.tap(); box.querySelectorAll("#ntKind button").forEach(x => x.classList.toggle("on", x === b)); box.querySelector("#ntCardF").classList.toggle("hidden", b.dataset.k !== "card"); box.querySelector("#ntRunF").classList.toggle("hidden", b.dataset.k === "card"); }));
    box.querySelectorAll("[data-ntc]").forEach(b => b.addEventListener("click", () => { SFX.tap(); const t = NT_CARD_TPL[+b.dataset.ntc]; box.querySelector("#ntT").value = t[1]; box.querySelector("#ntTime").value = t[2]; box.querySelector("#ntMsg").value = t[3]; }));
    box.querySelector("#ntPrev").addEventListener("click", () => { SFX.tap(); const c = ntParse(cardTxt()); if(!c){ toast("先寫標題喔"); return; } noticeCard({ id: "prev", text: cardTxt(), card: c }, null, true); });
    const send = async (on) => { const txt = isCard() ? cardTxt() : ta.value.trim(), lite = on ? box.querySelector("#ntLite").checked : false;
      if(on && isCard() && !txt){ toast("先寫標題喔"); return; }
      if(on && !txt){ toast("先寫公告內容喔"); return; }
      box.querySelectorAll("button").forEach(b => b.disabled = true);
      try{ await B.rpc("admin_notice_set", { p_on: on, p_text: on ? txt : (txt || ""), p_lite: lite }); SFX.select(); toast(on ? "公告發布了！大家幾分鐘內會看到" : "公告關掉了"); }
      catch(e){ toast("沒有成功：" + esc(String(e && e.message || e).slice(0, 60))); }
      await noticeLoad(true); admNotice(); };
    box.querySelector("#ntGo").addEventListener("click", () => send(true));
    box.querySelector("#ntOff").addEventListener("click", () => send(false));
  }
  // 站長：隨機配對被檢舉的人，可以禁止 ta 配對（更新 68）
  // 站長後台：快被刪掉的等人小窩＋最近被刪的小窩（update_88）
  const DEL_WHY = { wait14:"等人超過 14 天", idle90:"90 天沒人用", empty:"沒有人的空小窩", self:"自己按刪除", left:"最後一個人離開", join:"加入別的小窩", admin:"站長刪除" };
  let admDelTab = "soon";
  // 客滿時按「跟站長抗議」的人數（更新 97）
  async function admKnock(){
    const el = $("admKnock"); if(!el) return;
    let r; try{ r = await B.rpc("admin_full_knocks"); }catch(e){ el.textContent = ""; return; }
    if(!r || !r.week){ el.textContent = "還沒有人因為客滿開不了小窩"; return; }
    el.innerHTML = `<b style="color:var(--pinkT)">今天有 ${r.today||0} 位</b>想開小窩但客滿、跟站長抗議了（這 7 天 ${r.week} 位）`;
  }
  /* 寵物機統計（update_123：admin_mpet_stats，只有數量） */
  async function admMpet(){
    const box = $("admMp"), nn = $("admMpN"); if(!box) return;
    let r; try{ r = await B.rpc("admin_mpet_stats"); }catch(e){ if(nn) nn.textContent = ""; box.innerHTML = `<div class="k">${/admin_mpet_stats|function|not found|allow/i.test(String(e.message||e)) ? "資料庫還沒加上這個功能（更新 123）" : "讀不到，等一下再試"}</div>`; return; }
    if(!r || !$("admMp")) return;
    const n = v => +v || 0, st = r.stage || {}, kd = r.kind || {};
    if(nn) nn.textContent = `${n(r.pets)} 隻`;
    const sv = (k, c) => { const f = { mochi:window.Mochi2 && (() => window.Mochi2(3, c, "happy", 3, {})), chibi:window.Chibi2 && (() => window.Chibi2(3, c, "happy", 2, {})), loaf:window.LoafO && (() => window.LoafO(3, c, "happy", {})), star:window.Star2 && (() => window.Star2(3, c, "happy", 2, { fs:"bean" })) }[k];
      try{ return f ? `<img src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(f())}" alt="">` : ""; }catch(e){ return ""; } };
    const row = (lab, v, tot) => `<div class="admMode"><span>${lab}</span><div class="admMB"><i style="width:${Math.round(n(v) / Math.max(1, tot) * 100)}%"></i></div><b>${n(v)}</b></div>`;
    const live = n(r.pets);
    box.innerHTML = `<div class="admGrid">
        <div class="admTile"><b>${live}</b><span>現在養著</span><i>${n(r.total)} 人玩過</i></div>
        <div class="admTile"><b>${n(r.act1)}</b><span>今天有打開</span><i>這 7 天 ${n(r.act7)} 人</i></div>
        <div class="admTile"><b>${n(r.dead_total)}</b><span>回喵星總共</span><i>${n(r.dead_now) ? `${n(r.dead_now)} 隻還沒說再見` : ""}</i></div></div>
      <div class="admMpH">長到哪裡了</div>${admCols([["蛋", st.egg, "#f6c45f"], ["小小貓", st.s1, "#f8b4c4"], ["小貓", st.s2, "#f08aa0"], ["大貓", st.s3, "#d35d7b"]])}
      <div class="admMpH">健康狀況</div>${(()=>{ const sk = n(r.sick), aw = n(r.away), ok = Math.max(0, live - sk - aw), T = Math.max(1, live); const seg = (v, c, t) => v ? `<i style="flex:${v};background:${c}" title="${t}"></i>` : "";
        return `<div class="admStack">${seg(ok, "var(--mint)", "健康")}${seg(sk, "var(--sun)", "生病")}${seg(aw, "var(--pinkT)", "離家出走")}</div><table class="admTbl admTblW"><tr><th></th><th>狀況</th><th>數量</th><th>比例</th></tr>${[["健康", ok, "var(--mint)"], ["生病", sk, "var(--sun)"], ["離家出走", aw, "var(--pinkT)"]].map(x => `<tr><td><i class="admSw" style="background:${x[2]}"></i></td><td>${x[0]}</td><td>${x[1]}</td><td>${Math.round(x[1] / T * 100)}%</td></tr>`).join("")}</table>`; })()}
      <div class="admMpH">品種</div><div class="admMpK">${[["mochi","糰子貓","orange"],["chibi","大眼Q貓","white"],["loaf","吐司貓","calico"],["star","星星貓","gray"]].map(([k, t, c]) => `<span>${sv(k, c)}<small>${t}</small><b>${n(kd[k])}</b></span>`).join("")}</div>
      <div class="k admNote">${n(r.eggs) ? `還有 <b>${n(r.eggs)}</b> 顆蛋等著孵。` : ""}生病、離家出走是主人最後一次打開時的樣子；只算數量，看不到是誰養的。</div>`;
  }
  async function admNestWatch(){
    const box = $("admDel"); if(!box) return;
    let r; try{ r = await B.rpc("admin_nest_watch", {}); }catch(e){ box.innerHTML = `<div class="k">${/admin_nest_watch|function/i.test(String(e.message||e)) ? "資料庫還沒加上這個功能（更新 88）" : "讀不到，等一下再試"}</div>`; return; }
    if(!r || !$("admDel")) return;
    const soon = r.soon || [], log = r.log || [], wk = r.week || {}, wkN = Object.values(wk).reduce((a, b) => a + b, 0);
    const n = $("admDelN"); if(n) n.textContent = soon.length ? `${soon.length} 個快被刪` : "";
    const idle = $("admIdleN"); if(idle){ if(idle.dataset.base == null) idle.dataset.base = idle.innerHTML; idle.innerHTML = idle.dataset.base + (soon.length ? `<br>有 <b>${soon.length}</b> 個小窩等人快滿 14 天（5 天內會被刪），在「小窩刪除」看` : "<br>5 天內沒有等人的小窩要被刪"); }
    const md = m => (MODES[m] || MODES.couple).name.replace("模式", "");
    const d = t => t ? new Date(t).toLocaleString("zh-TW", { month:"numeric", day:"numeric", hour:"2-digit", minute:"2-digit", hour12:false }) : "—";
    const left = t => { const h = (new Date(t).getTime() - Date.now()) / 36e5; return h <= 0 ? "今天就會被刪" : h < 24 ? `${Math.ceil(h)} 小時後` : `${Math.ceil(h / 24)} 天後`; };
    box.innerHTML = `<div class="k">雙人小窩開了 14 天還是只有一個人、而且 14 天沒人打開，會自動刪除；最後一個人離開、加入別的小窩，也會刪掉舊的小窩。</div>
      <div class="admDelWk">這 7 天刪了 <b>${wkN}</b> 個${wkN ? "：" + Object.entries(wk).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${DEL_WHY[k] || k} ${v}`).join("、") : ""}<br><small>（從跑更新 88 開始記錄）</small></div>
      <div class="admTabs"><button data-dt="soon" class="${admDelTab === "soon" ? "on" : ""}">快被刪 ${soon.length}</button><button data-dt="log" class="${admDelTab === "log" ? "on" : ""}">最近被刪 ${log.length}</button></div>
      <div class="admDelL">${admDelTab === "soon"
        ? (soon.length ? soon.map(x => `<div class="admDelI"><b>${esc(x.names || "（沒有暱稱）")}</b><span class="cpy" data-c="${esc(x.code || "")}">${esc(x.code || "")}</span><em>${md(x.mode)}</em><i class="warnT">${left(x.del_at)}</i><small>開了 ${idleDays(x.created_at)} 天・最後有人用：${agoTxt(x.last_at)}</small></div>`).join("") : `<div class="k" style="text-align:center;padding:8px">5 天內沒有要被刪的小窩</div>`)
        : (log.length ? log.map(x => `<div class="admDelI"><b>${esc(x.names || "（沒有人了）")}</b><span>${esc(x.code || "")}</span><em>${md(x.mode)}</em><i>${esc(DEL_WHY[x.reason] || x.reason || "")}</i><small>${d(x.at)} 刪除・開了 ${Math.max(0, Math.round((new Date(x.at) - new Date(x.created_at)) / 864e5))} 天・${x.n} 人・${x.msgs} 則訊息</small></div>`).join("") : `<div class="k" style="text-align:center;padding:8px">還沒有被刪的紀錄</div>`)}</div>`;
    box.querySelectorAll("[data-dt]").forEach(b => b.addEventListener("click", () => { SFX.tap(); admDelTab = b.dataset.dt; admNestWatch(); }));
  }
  async function admReports(){
    const el = $("admPr"), nEl = $("admPrN"); if(!el) return;
    let xs; try{ xs = await B.rpc("admin_party_reports"); }catch(e){ el.innerHTML = `<div class="k">${/admin_party_reports|function|schema cache/i.test(String(e && e.message || e)) ? "資料庫還沒加上配對檢舉（更新 68）" : "讀不到，等一下再看"}</div>`; return; }
    if(!$("admPr")) return;
    xs = Array.isArray(xs) ? xs : [];
    const banned = xs.filter(x => x.banned).length;
    if(nEl) nEl.textContent = xs.length ? `${xs.length} 人被檢舉${banned ? `・${banned} 人禁止中` : ""}` : "";
    const gn = id => { const g = ptGame(id); return g ? g.name : id; };
    const d = t => { const x = new Date(t); return `${x.getMonth()+1}/${x.getDate()} ${String(x.getHours()).padStart(2,"0")}:${String(x.getMinutes()).padStart(2,"0")}`; };
    el.innerHTML = `<div class="k admNote">檢舉會自動封鎖：被檢舉的人不會再配到檢舉的人。被很多人檢舉的話，可以「禁止配對」，ta 就完全不能用隨機配對（用房間碼跟朋友玩不受影響）。</div>`
      + (xs.length ? xs.map(x => `<div class="admPrR ${x.banned ? "ban" : ""}"><div class="admPrH">${sprite(x.cat || "white", x.banned ? "cry" : "normal")}<span><b>${esc(x.name || "（已經離開小窩）")}</b><small>${esc(x.anon)}・小窩 ${esc(x.code || "?")}</small></span><em class="admPrN ${x.n >= 3 ? "hot" : ""}">${x.n} 次<small>${x.who} 人檢舉</small></em></div>
          <ul>${(x.recent || []).map(r => `<li>${esc(d(r.at))}・${esc(gn(r.game))}・${esc(r.reason)}${r.note ? `<small class="admPrNote">${esc(r.note)}</small>` : ""}</li>`).join("")}</ul>
          <button class="btn ${x.banned ? "sub" : "admPrBan"}" data-ban="${esc(x.id)}" data-on="${x.banned ? 0 : 1}">${x.banned ? "解除禁止（讓 ta 可以再配對）" : "禁止 ta 隨機配對"}</button></div>`).join("")
        : `<div class="k" style="text-align:center;padding:8px">目前沒有人被檢舉 🎉</div>`);
    el.querySelectorAll("[data-ban]").forEach(b => { let arm = false; b.addEventListener("click", async () => {
      const on = b.dataset.on === "1";
      if(!arm){ arm = true; const t = b.textContent; b.textContent = on ? "確定要禁止嗎？再按一次" : "確定要解除嗎？再按一次"; setTimeout(() => { if(arm && b.isConnected){ arm = false; b.textContent = t; } }, 3000); return; }
      b.disabled = true; clearInterval(admTimer);
      try{ await B.rpc("admin_party_ban", { p_uid: b.dataset.ban, p_on: on }); toast(on ? "已經禁止 ta 隨機配對了" : "解除了，ta 又可以隨機配對"); }catch(e){ toast("沒有成功，再試一次"); }
      admReports();
    }); });
  }
  async function admSurvey(){
    const box = $("admSv"); if(!box) return; let r;
    try{ r = await B.rpc("survey_results"); }catch(e){ box.innerHTML = `<div class="k">資料庫還沒加上問卷的設定（更新 38）</div>`; return; }
    if(!$("admSv")) return;
    const n = Math.max(0, +r.n || 0), C = r.cnt || {}, nEl = $("admSvN"); if(nEl) nEl.textContent = `${r.on ? "進行中・" : ""}${n} 人填了`;
    const LAB = {}; SV_PAGES.flatMap(p=>p.q).forEach(q=>{ LAB[q[0]] = q[2].replace(/（.*）/,"").split("\n")[0]; });
    const avg = k => { const c = C[k] || {}; let t = 0, m = 0; for(const v in c){ if(/^[1-5]$/.test(v)){ t += +v * c[v]; m += c[v]; } } return m ? (t/m).toFixed(1) : "—"; };
    const bars = q => { const c = C[q[0]] || {}, opts = (q[3] || []).concat([["other","其他"],["skip","不想回答"]]), mx = Math.max(1, ...opts.map(o=>c[o[0]]||0));
      return opts.map(o=>({ o, v:c[o[0]]||0 })).sort((a,b)=>(a.o[0]==="skip")-(b.o[0]==="skip") || b.v-a.v).filter(x=>x.v || (x.o[0]!=="skip" && opts.length <= 12)).map(x=>`<div class="admMode"><span>${esc(x.o[1])}</span><div class="admMB"><i style="width:${Math.round(x.v/mx*100)}%"></i></div><b>${x.v}</b></div>`).join(""); };
    const others = (r.other || []).slice(0, 100), txts = (r.txt || []).slice(0, 200);
    box.innerHTML = `<div class="svAdmTop"><button class="btn ${r.on ? "sub" : ""}" id="svTog">${r.on ? "結束問卷" : "開始問卷"}</button><button class="btn sub" id="svPrev">預覽問卷</button></div>
      <div class="k admNote">${r.on ? "問卷進行中：每個人打開小窩時會跳出一次，設定裡也找得到" : "問卷還沒開始（或已經結束），使用者看不到"}・結果是匿名的，看不到是誰填的</div>
      ${n ? `<div class="svAvg">${["r1","r2","r3"].map(k=>`<div><small>${esc(LAB[k])}</small><b>${avg(k)}</b><i>${svStar(true)}</i></div>`).join("")}</div>
        ${SV_PAGES.flatMap(p=>p.q).filter(q=>q[1]==="one"||q[1]==="many").map(q=>`<div class="svAdmQ"><b>${esc(LAB[q[0]])}</b>${bars(q)}</div>`).join("")}
        ${others.length ? `<div class="svAdmQ"><b>「其他」寫了什麼</b>${others.map(o=>`<div class="svAdmT"><i>${esc(LAB[o.q]||"")}</i>${esc(o.t)}</div>`).join("")}</div>` : ""}
        <div class="svAdmQ"><b>想說的話（${txts.length}）</b>${txts.length ? txts.map(t=>`<div class="svAdmT">${esc(t.t)}<i>${agoTxt(new Date(t.at*1000).toISOString())}</i></div>`).join("") : `<div class="k">還沒有人留言</div>`}</div>`
      : `<div class="k" style="text-align:center;padding:8px">還沒有人填</div>`}`;
    box.querySelector("#svPrev").addEventListener("click", ()=>{ SFX.tap(); svForm(true); });
    const tg = box.querySelector("#svTog"); tg.addEventListener("click", async ()=>{
      if(!tg.dataset.ok){ tg.dataset.ok = 1; tg.textContent = r.on ? "確定要結束？再按一次" : "確定開始？大家會看到，再按一次"; return; }
      tg.disabled = true; try{ await B.rpc("survey_toggle", { p_on: !r.on }); toast(r.on ? "問卷結束了" : "問卷開始了！大家打開小窩就會看到"); }catch(e){ toast("沒有成功，再試一次"); } admSurvey(); });
  }
  // 拒絕：每個帳號記在伺服器，拒絕兩次就不再自動跳出
  let svDeclined = false;
  async function svDecline(){
    if(svDeclined || SV.done) return; svDeclined = true;
    let n = SV.declines + 1; try{ const r = await B.rpc("survey_decline"); n = +(r && r.declines) || n; }catch(e){}
    SV.declines = n; SV.today = true;
    if(n >= 2) setTimeout(svCry, 350);
  }
  function svCry(){
    SFX.miss && SFX.miss();
    const o = modal(`<div class="svTop">${sprite("star","cry")}</div><h3>嗚嗚…好吧～</h3>
      <p class="svP">博士貓之後不會再來打擾你了。<br>如果哪天回心轉意，<br>可以到「<b>設定</b>」最上面的<br>「填問卷，拿限定博士貓」找到問卷喔！</p>
      <button class="btn" id="svOk" style="width:100%">知道了</button>`, "svModal");
    o.querySelector("#svOk").addEventListener("click", ()=>o.remove());
  }
  async function maybeSurvey(){
    if(isAdmin || SV.shown) return;
    // 剛加入的人先好好玩，加入滿 3 天後才問問卷（以前一進來就跳出來）
    const mine = members.find(m => m.user_id === me.uid), at = mine && mine.created_at ? new Date(mine.created_at).getTime() : 0;
    if(!at || Date.now() - at < 3 * 864e5) return;
    await svLoad(); if(!SV.on || SV.done || SV.declines >= 2 || SV.today) return;
    const tryShow = (n) => { if(SV.shown || SV.done) return; if(document.querySelector(".careModal")){ if(n < 40) setTimeout(()=>tryShow(n+1), 1500); return; }
      SV.shown = true; svDeclined = false; svIntro(); };
    tryShow(0);
  }

  // ---------- 首頁「今日簽到」小卡 ----------
  let CK = null;
  // 印章：粉色小翅膀（天使翅膀左右各一隻）
  let WING_STAMP = null;
  const wingStamp = () => WING_STAMP || (WING_STAMP = pix(ANGEL_W1.map(r => r.split("").reverse().join("") + ".." + r), { O:"#ff7fa6", W:"#ffffff" }, { pad:1 }));
  function ckHtml(){
    const p = partner(); if(!p) return "";
    const ins = (CK && CK.in) || [], meIn = ins.includes(me.uid) || !CK, taIn = ins.includes(p.user_id);
    const st = (CK && CK.streak) || 0, both = CK && CK.both, inWeek = both ? ((st - 1) % 7) + 1 : st % 7, left = 7 - inWeek;
    const cat = (c, ok) => `<span class="ckC ${ok?"":"no"}">${sprite(c||"orange", ok?"happy":"sleep")}</span>`;
    return `<div class="ckT">今日簽到<small>${both ? "今天親密小魚乾 +2 拿到了！" : "兩個人今天都來，親密小魚乾 +2"}</small></div>
      <div class="ckCats">${cat(me.cat, meIn)}<span class="ckH">${icon("heart")}</span>${cat(p.cat, taIn)}</div>
      <div class="ckLab">${meIn ? `<b>${esc(me.name)} 來了</b>` : `<i>${esc(me.name)} 還沒來</i>`}${taIn ? `<b>${esc(p.name)} 來了</b>` : `<i>${esc(p.name)} 還沒來</i>`}</div>
      <div class="ckPaws">${Array.from({length:7},(_,i)=>`<span class="${i<inWeek?"on":""} ${i===6?"gift":""}">${i===6 ? icon("gift") : i<inWeek ? wingStamp() : ""}</span>`).join("")}</div>
      <div class="ckS">已連續 <b>${st}</b> 天${left === 0 && both ? "・今天拿到 7 天大獎 +5！" : `・再 <b>${left}</b> 天拿大獎 +5`}</div>`;
  }
  async function ckRefresh(){
    try{ const r = await B.rpc("lv_status"); if(r && Array.isArray(r.in)){ CK = r; const el = $("ckCard"); if(el) el.innerHTML = ckHtml(); } }catch(e){}
  }

  // ---------- 親密小魚乾的其他拿法（更新 50）：簽到、一起玩、連續 7 天 ----------
  async function lvCheckin(){
    if(!partner() && !isSolo()) return;
    let r; try{ r = await B.rpc("lv_checkin"); }catch(e){ return; }
    ckRefresh();
    if(!r || !r.got) return;
    const t = r.all ? (r.week ? `全家都到齊，還連續 ${r.streak} 天！小魚乾 +${r.got}` : `全家今天都到齊了！小魚乾 +${r.got}`) : isSolo() ? (r.week ? `連續 ${r.streak} 天都有來！小魚乾 +${r.got}` : `今天來小窩了！小魚乾 +${r.got}`) : r.week ? `兩個人連續 ${r.streak} 天都有來！親密小魚乾 +${r.got}` : `兩個人今天都來了！親密小魚乾 +${r.got}`;
    setTimeout(()=>{ toast(`${icon("fish")} ${t}`); SFX.coin && SFX.coin(); }, 2500);
  }
  let lvPlayBusy = false;
  ctx.lvPlay = async (game) => {
    if(lvPlayBusy || (!partner() && !isSolo())) return; lvPlayBusy = true;
    try{ const r = await B.rpc("lv_play", { p_game: String(game || "").slice(0, 20) }); if(r && r.ok) setTimeout(()=>toast(`${icon("fish")} ${isSolo() ? "玩遊戲，小魚乾" : "一起玩遊戲，親密小魚乾"} +1（今天 ${r.n}/3）`), 1200); }catch(e){}
    lvPlayBusy = false;
  };

  // ---------- 稱號圖鑑：從 Lv1 到最高級的樣子 ----------
  function lvBook(){
    const s = stateCache.moqi && stateCache.moqi.state, h = s ? (+s.hearts || 0) : 0, cur = lvOf(h);
    const rows = Array.from({ length: 12 }, (_, i) => i + 1).concat([40]).map(n => {
      const need = lvNeed(n), got = h >= need;
      return `<div class="lbRow ${n === cur ? "cur" : ""} ${got ? "got" : ""}"><div class="lbT">${ttlHtml(need, roomWing)}</div>
        <small>${n === cur ? `<b>${isSolo() ? "你" : "你們"}在這裡！</b>` : got ? "已經解鎖" : `需要 ${need} 條小魚乾・還差 ${need - h} 條`}${n === 12 ? "<br>之後每一級都是傳說喵，一直升下去" : n === 40 ? `<br>Lv40 起${roomWing === "devil" ? "換成會變色的惡魔大翅膀，還有尾巴纏著" : "換成會發光的熾天使大翅膀"}` : ""}</small></div>`; }).join("");
    const o = modal(`<div class="lrHd">${icon("star")}<h3>稱號圖鑑</h3></div><div class="lbHow" id="lbHow">${isSolo() ? `<b>怎麼拿小魚乾升等級</b>
        <span>每天打開小窩 +2<i id="lbB"></i></span><span>玩單人遊戲 +1<i id="lbP">每天最多 3</i></span><span>連續 7 天都有來 +5<i id="lbS"></i></span><i id="lbM" hidden></i></div>` : `<b>怎麼拿親密小魚乾</b>
        ${isFam() && others().length > 1 ? `<i id="lbM" hidden></i>` : `<span>默契大考驗答得一樣 +1<i id="lbM">每天最多 20</i></span>`}<span>${isFam() ? "家裡有兩個人當天都打開小窩" : "兩個人當天都打開小窩"} +2<i id="lbB"></i></span>${isFam() && others().length > 1 ? `<span>全家當天都到齊 +3<i></i></span>` : ""}<span>一起玩你畫我猜猜對 +1<i id="lbP">每天最多 3</i></span><span>連續 7 天兩個人都有來 +5<i id="lbS"></i></span></div>`}
      <div class="k" style="text-align:center">Lv7 開始會長出小翅膀（到設定選小天使或小惡魔）</div>
      <div class="lbList">${rows}</div><button class="btn sub" id="lbOk" style="width:100%;margin-top:8px">關閉</button>`, "svModal lbModal");
    o.querySelector("#lbOk").addEventListener("click", ()=>o.remove());
    B.rpc("lv_status").then(r=>{ if(!r || !o.isConnected) return; const q = id => o.querySelector(id);
      q("#lbM").textContent = `今天 ${r.moqi||0}/20`; q("#lbB").textContent = r.both ? "今天 ✓" : "今天還沒"; q("#lbP").textContent = `今天 ${r.play||0}/3`; q("#lbS").textContent = `已連續 ${r.streak||0} 天`; }).catch(()=>{});
    const c = o.querySelector(".lbRow.cur"); if(c) setTimeout(()=>c.scrollIntoView({ block:"center" }), 60);
  }
  ctx.lvBook = () => lvBook();

  // ---------- 全站親密等級排行榜（更新 47）：只跟同一種模式比（情侶／閨蜜／兄弟） ----------
  // ---------- 站長小窩的稱號（給大家看，當作努力的目標；站長小窩不參加排名）----------
  let ownerCache = null, ownerAt = 0;
  async function ownerShow(){
    if(ownerCache && Date.now() - ownerAt < 300000) return ownerCache;
    try{ const r = await B.rpc("owner_show"); if(r && typeof r.h === "number"){ ownerCache = r; ownerAt = Date.now(); } }catch(e){}
    return ownerCache;
  }
  let ownWing = null;   // 大家看站長小窩時選的翅膀（天使／惡魔都能切換）
  const ownW = o => ownWing || (o.wing === "devil" ? "devil" : "angel");
  const ownSw = o => `<div class="ownSw">${[["angel","天使"],["devil","惡魔"]].map(([w,t])=>`<button data-ow="${w}" class="${ownW(o)===w?"on":""}">${WING_SVG[w] ? WING_SVG[w](w==="devil"?"#b43a5a":"#8a7cf0") : ""}${t}</button>`).join("")}</div>`;
  // 切換後，排行榜上的小卡和放大的都一起換
  function ownPaint(o){
    document.querySelectorAll("#lrOwn .ownT").forEach(t=>t.innerHTML = ownerTtl(o, true));
    document.querySelectorAll("#owBadge").forEach(t=>t.innerHTML = ownerTtl(o));
    document.querySelectorAll(".ownSw [data-ow]").forEach(x=>x.classList.toggle("on", x.dataset.ow===ownW(o)));
  }
  function ownSwBind(box, o){ box.querySelectorAll("[data-ow]").forEach(b=>b.addEventListener("click", e=>{ e.stopPropagation(); if(ownW(o)===b.dataset.ow) return; SFX.tap(); ownWing = b.dataset.ow; ownPaint(o); })); }
  function ownerTtl(o, sm){
    const old = roomMode; roomMode = validMode(o.mode);
    try{ const dv = ownW(o) === "devil"; return ttlHtml(o.h, dv ? "devil" : "angel", sm, dv ? { dc: validDc(o.dc) } : validWc(o.wc)); } finally { roomMode = old; }
  }
  function ownerZoom(o){
    const L = lvInfo(o.h), cats = (o.cats || []).slice(0, 2).map(c=>`<span>${sprite(c || "orange", "love", { plain:true })}</span>`).join(`<i>${icon("heart")}</i>`);
    const old = roomMode; roomMode = validMode(o.mode); const nm = lvName(L.n); roomMode = old;
    const m = modal(`<div class="ownHd">${icon("crown")}<b>站長小窩</b></div><div class="ownCats">${cats}</div>
      <div class="tzStage"><span class="tzBadge" id="owBadge">${ownerTtl(o)}</span></div>${ownSw(o)}
      <div class="tzInfo"><b>${esc(nm)}</b><span>${icon("fish")} ${o.h} 條小魚乾</span></div>
      <div class="k" style="text-align:center;margin-top:6px">每天來小窩、一起玩遊戲就能拿小魚乾升等級，總有一天也能長出這樣的翅膀！<br>站長小窩不參加排名，把名次留給大家～</div>
      <button class="btn" id="owOk" style="width:100%;margin-top:10px">我也要努力！</button>`, "tzModal ownModal");
    m.querySelector("#owOk").addEventListener("click", ()=>m.remove());
    ownSwBind(m, o);
  }
  async function lvRank(){
    const who = roomMode==="bro" ? "兄弟" : roomMode==="bestie" ? "閨蜜" : roomMode==="family" ? "家人" : roomMode==="solo" ? "單人" : "情侶";
    const o = modal(`<div class="lrHd">${icon("crown")}<h3>${who}貓貓等級排行榜</h3></div><button class="lbOpen" id="lrBook">${icon("star")}看所有稱號</button><div id="lrOwn"></div><div class="lrTabs"><button data-t="week" class="on">本週排行</button><button data-t="all">總排行</button></div><div class="k lrWkNote" id="lrWk"></div><div class="lrList" id="lrL"><div class="k" style="text-align:center;padding:20px">讀取中…</div></div>
      <div class="k lrNote">${isSolo() ? "只跟單人小窩比。每天來、玩遊戲就會得到小魚乾、升等級。" : isFam() ? "只跟家人小窩比。家人每天都來、一起玩就會得到小魚乾、升等級。" : "默契大考驗答得一樣就會得到小魚乾、升等級。"}名字只會顯示第一個字。</div>
      <button class="btn sub" id="lrOk" style="width:100%;margin-top:8px">關閉</button>`, "svModal lrModal");
    o.querySelector("#lrOk").addEventListener("click", ()=>o.remove());
    o.querySelector("#lrBook").addEventListener("click", ()=>{ SFX.tap(); lvBook(); });
    ownerShow().then(ow=>{ const el = o.querySelector("#lrOwn"); if(!el || !ow) return;
      el.innerHTML = `<button class="ownCard"><span class="ownTag">${icon("crown")}站長小窩・最高等級的樣子</span><span class="ownT">${ownerTtl(ow, true)}</span><span class="ownGo">點一下放大看</span></button>${ownSw(ow)}`;
      el.querySelector(".ownCard").addEventListener("click", ()=>{ SFX.tap(); ownerZoom(ow); });
      ownSwBind(el, ow); });
    // 本週排行（更新 61）：只算這個禮拜拿到的小魚乾，每週一重新開始；總排行：累積的小魚乾
    let tab = "week", seq = 0;
    o.querySelectorAll(".lrTabs button").forEach(b=>b.addEventListener("click", ()=>{ if(b.dataset.t === tab) return; SFX.tap(); tab = b.dataset.t; o.querySelectorAll(".lrTabs button").forEach(x=>x.classList.toggle("on", x===b)); load(); }));
    const load = async () => {
    const my = ++seq, wk = tab === "week";
    o.querySelector("#lrL").innerHTML = `<div class="k" style="text-align:center;padding:20px">讀取中…</div>`;
    o.querySelector("#lrWk").textContent = wk ? "每週一重新開始，看這個禮拜誰拿到最多小魚乾！" : "從開始到現在累積的小魚乾";
    let r;
    try{ r = await B.rpc(wk ? "lv_rank_week" : "lv_rank"); }catch(e){ if(my !== seq) return; o.querySelector("#lrL").innerHTML = `<div class="k" style="text-align:center;padding:20px">${/lv_rank|function|schema/.test(String(e && e.message || e)) ? (wk ? "本週排行還沒開放喔（更新 61）" : "排行榜還沒開放喔（更新 47）") : "網路好像不太穩，等等再試～"}</div>`; return; }
    if(!o.isConnected || my !== seq) return;
    if(!wk && r && r.season) o.querySelector("#lrWk").textContent = `家人總排行第二季：從 ${+r.season.slice(5,7)}/${+r.season.slice(8)} 開始累積的小魚乾（等級稱號不變）`;
    const mine = members.map(m=>m.name), myCats = members.map(m=>m.cat);
    const row = (x, me) => { const L = lvInfo(x.h), w = x.who || [];
      const sep = isFam() ? "・" : " ♥ ", cl = me ? myCats : w.map(m=>m.cat);
      const names = me ? mine.map(esc).join(sep) : w.map(m=>esc(m.name)).join(sep);
      const cats = cl.slice(0, 2).map(c=>`<span>${sprite(c||"orange",isFam() ? "happy" : "love",{plain:true})}</span>`).join("") + (cl.length > 2 ? `<em class="lrMore">+${cl.length - 2}</em>` : "");
      const th = (wk || (r && r.season)) ? (x.tot || 0) : x.h;   // 家人總排行換季（update_120）：排名用 h，稱號照舊用全部的小魚乾 tot
      return `<div class="lrRow ${me?"me":""} ${x.rk<=3?"top"+x.rk:""}"><b class="lrRk">${x.rk<=3 ? icon("crown") : ""}<i>${x.rk}</i></b><span class="lrCats">${cats}</span><span class="lrWho"><b>${names}</b><span class="lrT">${(() => { const dv = me ? roomWing === "devil" : x.wing === "devil"; return ttlHtml(th, dv ? "devil" : "angel", true, dv ? { dc: me ? roomDc : validDc(x.dc) } : (me ? roomWc : validWc(x.wc))); })()}</span></span><span class="lrH">${icon("fish")}${wk ? "+" : ""}${x.h}</span></div>`; };
    const top = (r && r.top) || [], me = r && r.mine;
    o.querySelector("#lrL").innerHTML = (top.length ? top.map(x=>row(x, x.me)).join("") : `<div class="k" style="text-align:center;padding:20px">還沒有人上榜，快去玩默契大考驗！</div>`)
      + (me && !top.some(x=>x.me) ? `<div class="lrGap">⋯</div>${row(me, true)}` : "")
      + (r && r.owner ? `<div class="k" style="text-align:center;margin-top:8px">${r.vip ? "VIP 小窩" : "站長小窩"}不參加排名，把名次留給大家～</div>` : !me ? `<div class="k" style="text-align:center;margin-top:8px">${wk ? "這週還沒拿到小魚乾，今天來簽到、一起玩遊戲就上榜囉！" : "你們還沒上榜，默契大考驗答對一題就上榜囉！"}</div>` : "");
    if(wk && !top.length) o.querySelector("#lrL").innerHTML = `<div class="k" style="text-align:center;padding:20px">這週還沒有人拿到小魚乾，現在衝就是第一名！</div>` + (r && r.owner ? "" : `<div class="k" style="text-align:center">今天來簽到、一起玩遊戲就上榜囉！</div>`);
    };
    load();
  }

  // ---------- 生日限定「壽星貓」（更新 46）：生日前後 7 天挑一隻，每年都能再挑一隻 ----------
  const BD = { ok:false, md:null, gap:null, can:false, got:false, cols:[], shown:false };
  const BDN = Pix.BD_COL.map(x=>x[0]);
  async function bdLoad(){
    try{ const r = await B.rpc("bday_me"); Object.assign(BD, { ok:!!r, md:(r && r.md) || null, gap:r ? r.gap : null, can:!!(r && r.can), got:!!(r && r.got), cols:((r && r.cols) || []).map(Number).filter(n=>n>=1&&n<=9).sort((a,b)=>a-b) }); }
    catch(e){ BD.ok = false; }
    return BD;
  }
  const bdTxt = md => md ? `${+md.slice(0,2)} 月 ${+md.slice(3)} 日` : "";
  const bdWhen = () => BD.gap === 0 ? "今天就是你的生日！" : BD.gap > 0 ? `再 ${BD.gap} 天就是你的生日` : `生日剛過 ${-BD.gap} 天`;
  function bdClaim(preview){
    const all = BD.cols.length >= 9; let sel = 0;
    const o = modal(`<div class="bdHd" id="bdHd">${sprite("bd1","love")}</div><h3>生日快樂！</h3>
      <p class="svP">${preview ? "（站長預覽：不會真的領）<br>" : esc(bdWhen()) + "<br>"}挑一隻壽星貓帶回家吧～<br><small>每年生日都可以再挑一隻不一樣的</small></p>
      <div class="bdGrid">${Pix.BD_IDS.map((id,i)=>{ const own = !all && BD.cols.includes(i+1); return `<button data-i="${i+1}" class="${own?"own":""}" ${own?"disabled":""}>${sprite(id,"happy")}<span>${BDN[i]}</span>${own?"<i>已擁有</i>":""}</button>`; }).join("")}</div>
      <button class="btn" id="bdGo" style="width:100%" disabled>先點一隻喜歡的</button>
      <button class="btn sub" id="bdLater" style="width:100%;margin-top:8px">等等再選</button>`, "svModal bdModal");
    const go = o.querySelector("#bdGo");
    o.querySelectorAll(".bdGrid [data-i]").forEach(b=>b.addEventListener("click", ()=>{
      sel = +b.dataset.i; SFX.tap(); o.querySelectorAll(".bdGrid [data-i]").forEach(x=>x.classList.toggle("on", x===b));
      o.querySelector("#bdHd").innerHTML = sprite("bd"+sel, "love"); go.disabled = false; go.textContent = `就決定是「${BDN[sel-1]}」了！`; }));
    o.querySelector("#bdLater").addEventListener("click", ()=>{ if(!preview) store.set("mw_bdLater", new Date().toDateString()); o.remove(); });
    go.addEventListener("click", async ()=>{
      if(!sel) return; go.disabled = true;
      if(!preview){
        let r; try{ r = await B.rpc("bday_claim", { p_col: sel }); }catch(e){ go.disabled = false; toast("網路好像不太穩，再試一次～"); return; }
        if(!r || !r.ok){ o.remove(); toast(r && r.reason === "already" ? "今年的壽星貓已經領過囉" : "現在不是領壽星貓的時間喔"); await bdLoad(); if(view === "settings") render(); return; }
        await bdLoad();
      }
      o.remove(); bdDone(sel, preview);
    });
  }
  function bdDone(col, preview){
    SFX.level(); burst && burst();
    const id = "bd" + col, nm = BDN[col-1];
    const o = modal(`<div class="bdHd big">${sprite(id,"wave")}</div><h3>「${esc(nm)}」來囉！</h3>
      <p class="svP">${preview ? "（預覽：不會真的拿到）<br>" : ""}生日快樂！祝你天天開心 💕<br>專屬的<b>會動生日貼圖</b>也解鎖了，<br>聊天的貼圖裡找找看～</p>
      <div class="bdStkPrev">${BD_STK.slice(0,4).map(b=>bdStkHtml(b, col)).join("")}</div>
      ${preview || me.cat === id ? "" : `<button class="btn" id="bdUse" style="width:100%">現在就換成牠</button>`}
      <button class="btn sub" id="bdOk" style="width:100%;margin-top:8px">好的</button>`, "svModal bdModal");
    o.querySelector("#bdOk").addEventListener("click", ()=>{ o.remove(); if(view === "settings" || view === "chat") render(); });
    const u = o.querySelector("#bdUse"); if(u) u.addEventListener("click", async ()=>{ u.disabled = true; if(!(await wearCat(id))){ u.disabled = false; return; } o.remove(); toast(`${sprite(id,"wave")} 換好了，壽星貓來囉！`); if(view === "settings" || view === "chat") render(); });
  }
  async function maybeBday(){
    if(BD.shown) return;
    await bdLoad(); if(!BD.ok || !BD.can || BD.got) return;
    if(store.get("mw_bdLater") === new Date().toDateString()) return;
    const tryShow = (n) => { if(BD.shown || BD.got) return; if(document.querySelector(".careModal")){ if(n < 40) setTimeout(()=>tryShow(n+1), 1500); return; }
      BD.shown = true; bdClaim(false); };
    tryShow(0);
  }
  // 設定裡的「我的生日」
  function bdSetBox(){
    const outer = $("bdSet"), box = $("bdIn"); if(!outer || !box) return;
    if(!BD.ok){ outer.classList.add("hidden"); return; }
    outer.classList.remove("hidden");
    if(BD.can && !BD.got) setOpen.add("我的生日");   // 可以領的時候自動打開
    const hd = outer.querySelector(".setHd"); if(hd && hd._paint) hd._paint();
    const n = BD.cols.length;
    if(!BD.md){
      box.innerHTML = `<div class="svGift">${sprite("bd1","happy")}<div><b>填生日，拿限定「壽星貓」</b><small>生日前後 7 天可以從 9 種顏色挑一隻，每年都能再挑一隻！</small></div></div>
        <div class="bdIn"><select id="bdM">${Array.from({length:12},(_,i)=>`<option value="${i+1}">${i+1} 月</option>`).join("")}</select><select id="bdD"></select></div>
        <button class="btn" id="bdSave">儲存生日</button><div class="k">生日填了之後就不能自己改，要確認清楚喔。</div>`;
      const M = box.querySelector("#bdM"), D = box.querySelector("#bdD");
      const fillD = () => { const max = [31,29,31,30,31,30,31,31,30,31,30,31][+M.value-1], v = Math.min(+D.value||1, max); D.innerHTML = Array.from({length:max},(_,i)=>`<option value="${i+1}">${i+1} 日</option>`).join(""); D.value = v; };
      fillD(); M.addEventListener("change", fillD);
      box.querySelector("#bdSave").addEventListener("click", ()=>{
        const md = String(M.value).padStart(2,"0") + "-" + String(D.value).padStart(2,"0"); SFX.tap();
        const o = modal(`<div class="bdHd">${sprite("bd1","surprised")}</div><h3>你的生日是<br>${bdTxt(md)} 對嗎？</h3><p class="svP">填了之後就<b>不能自己改</b>囉，<br>確認一下再按確定～</p>
          <button class="btn" id="bdYes" style="width:100%">對，就是這天</button><button class="btn sub" id="bdNo" style="width:100%;margin-top:8px">再想想</button>`, "svModal bdModal");
        o.querySelector("#bdNo").addEventListener("click", ()=>o.remove());
        o.querySelector("#bdYes").addEventListener("click", async e=>{ e.target.disabled = true;
          let r; try{ r = await B.rpc("bday_set", { p_md: md }); }catch(err){ e.target.disabled = false; toast("網路好像不太穩，再試一次～"); return; }
          o.remove(); if(!r || !r.ok){ toast(r && r.reason === "locked" ? "生日已經填過了喔" : "日期好像怪怪的，再選一次～"); }
          else toast(`${sprite("bd1","love")} 記住你的生日了！`);
          await bdLoad(); bdSetBox(); if(BD.can && !BD.got) bdClaim(false); });
      });
      return;
    }
    box.innerHTML = `<div class="svGift">${sprite(Pix.isBd(me.cat) ? me.cat : "bd" + (BD.cols[0]||1), BD.can ? "love" : "happy")}<div><b>${bdTxt(BD.md)}</b><small>${BD.can ? esc(bdWhen()) + (BD.got ? "・今年的壽星貓領過囉" : "") : "生日前後 7 天可以挑一隻壽星貓"}</small></div></div>
      ${BD.can && !BD.got ? `<button class="btn" id="bdPick">挑一隻壽星貓</button>` : ""}
      <div class="k">已收集 ${n} / 9 隻壽星貓${n ? "，有壽星貓就能傳專屬的會動生日貼圖" : ""}。生日填錯的話，可以寫信給站長幫你改。</div>`;
    const pb = box.querySelector("#bdPick"); if(pb) pb.addEventListener("click", ()=>{ SFX.select(); bdClaim(false); });
  }

  // ---------- 跟其他小窩的朋友開房間一起玩（更新 40）----------
  const PARTY_GAMES = ["draw","poison","wolf","typing","pool","gomoku","chess","banqi","battleship"];
  const PT_MAX = { draw: 6, poison: 6, wolf: 10 }, ptMax = g => PT_MAX[g] || 2;   // 房間最多幾人（伺服器 party_max，update_131）
  // 單人小窩隨機配對陌生人（更新 66）：只開放雙人、不用打字的遊戲；只能用固定短句
  const MATCH_GAMES = ["poison","typing","gomoku","pool","chess","banqi","battleship"];   // 12/23 別吃那顆喵也開放隨機配對（沒有打字聊天）   // 喵喵打字打的是固定的句子，不能自己打字聊天，所以可以配對
  const QP = [["happy","你好～"],["love","好厲害！"],["surprised","哇！"],["cry","嗚嗚我輸了"],["happy","再玩一局？"],["wave","謝謝你陪我玩～"],["sleep","我先去休息囉"],["normal","等我一下"]];
  const PT = { room:null, online:new Set(), subs:[], bcs:[], msubs:[], psubs:[], rs:{}, view:false, conn:null, mounted:null, loaded:false, busy:false, leaveArm:0, poll:0, waitAt:0 };
  const ptPub = () => !!(PT.room && PT.room.pub);
  const ptErr = e => /party_|function|schema cache|404/i.test(String(e && e.message || e)) ? "資料庫還沒加上開房間的功能（更新 40）" : /not_member/.test(String(e && e.message || e)) ? "要先有自己的小窩才能開房間喔" : "連不上，檢查一下網路再試一次";
  const ptMembers = () => (PT.room && PT.room.members) || [];
  const ptOther = () => ptMembers().find(m => m.user_id !== me.uid) || null;
  function ptSetState(v, st){
    if(!PT.room || !(v > PT.room.version)) return;
    PT.room.version = v; PT.room.state = st;
    PT.subs.slice().forEach(h => { try{ h(sfix(PT.room && PT.room.game, clone(st))); }catch(e){ console.error(e); } });
  }
  async function ptRefresh(){
    let r; try{ r = await B.rpc("party_mine"); }catch(e){ if(!PT.loaded){ PT.loaded = true; PT.err = ptErr(e); ptPaint(); } return; }
    PT.loaded = true; PT.err = ""; if(!PT.ok){ PT.ok = true; document.querySelectorAll('#view .hPg:not(.first) .gHead').forEach(h=>{ if(!h.nextElementSibling || !h.nextElementSibling.classList.contains("ptEntry")) h.insertAdjacentHTML("afterend", ptEntryHtml()); }); ptEntryBind(); }
    const old = PT.room;
    if(!r){ if(old && PT.view) toast(old.pub ? ((old.members||[]).length > 1 ? "喵友離開了，可以再找下一位喔" : "沒有在找了") : "房間已經關掉了"); if(old && old.pub){ ptUnmount(); PT.waitAt = 0; } PT.room = null; }
    else if(old && old.id === r.id){
      const was = (old.members||[]).map(m=>m.user_id), now = r.members.map(m=>m.user_id), oldM = old.members || [];
      old.members = r.members; old.code = r.code; old.host = r.host;
      if(r.version > old.version) ptSetState(r.version, r.state);
      const gone = oldM.filter(m=>!now.includes(m.user_id)), came = r.members.filter(m=>!was.includes(m.user_id));
      if(PT.view && gone.length) toast(`${esc(gone.map(m=>m.name).join("、"))} 離開房間了`);
      if(PT.view && came.length){ SFX.match(); toast(`${esc(came.map(m=>m.name).join("、"))} 進房間了！`); }
      if(gone.length || came.length || was.join() !== now.join()) PT.msubs.slice().forEach(h => { try{ h(); }catch(e){ console.error(e); } });
    } else PT.room = r;
    ptPaint();
  }
  // 房間裡的遊戲用的 ctx：遊戲本身的存檔改存在房間裡，其他（貓幣、貓咪）照舊存在自己的小窩
  function ptCtx(){
    const c = Object.create(ctx), G = () => PT.room && PT.room.game;
    c.party = true; c.roomId = () => PT.room && PT.room.id;
    c.partyHost = () => PT.room && PT.room.host;
    c.onMembers = h => { PT.msubs.push(h); return () => { PT.msubs = PT.msubs.filter(x => x !== h); }; };
    c.partner = () => { const m = ptOther(); return m ? { user_id:m.user_id, name:m.name, cat:m.cat } : null; };
    c.players = () => ptMembers().map(m => m.user_id).sort();
    c.nameOf = uid => uid === me.uid ? (me.name || "我") : ((ptMembers().find(m => m.user_id === uid) || {}).name || "朋友");
    c.catOf = uid => uid === me.uid ? (me.cat || "orange") : ((ptMembers().find(m => m.user_id === uid) || {}).cat || "white");
    c.isOnline = uid => uid === me.uid || PT.online.has(uid);
    c.isBusy = () => false; c.mode = () => "bestie"; c.pw = () => ptPub() ? "喵友" : "朋友";
    c.onPresence = h => { PT.psubs.push(h); return () => { PT.psubs = PT.psubs.filter(x => x !== h); }; };
    c.getState = async g => { if(g !== G()) return getState(g); const st = PT.room && PT.room.version > 0 && PT.room.state != null ? sfix(g, clone(PT.room.state)) : null; return st != null ? { version: PT.room.version, state: st } : null; };
    c.update = async (g, fn) => {
      if(g !== G()) return update(g, fn);
      for(let i = 0; i < 6; i++){
        const R = PT.room; if(!R) return null;
        const ns = fn(sfix(G(), clone(R.state))); if(ns === undefined) return null;
        let v; try{ v = await B.rpc("party_cas", { p_room: R.id, p_version: R.version, p_state: ns }); }catch(e){ toast(/too_big/.test(String(e.message||e)) ? "這局的資料太多了，重新開一局吧" : ptErr(e)); return null; }
        if(v){ ptSetState(v, ns); return ns; }
        let f; try{ f = await B.rpc("party_mine"); }catch(e){ f = null; }
        if(!f || f.id !== R.id){ ptRefresh(); return null; }
        if(PT.room === R){ R.members = f.members; if(f.version > R.version) ptSetState(f.version, f.state); }
      }
      toast("同步失敗，請再試一次"); return null;
    };
    c.onState = (g, h) => { if(g !== G()) return onState(g, h); PT.subs.push(h); return () => { PT.subs = PT.subs.filter(x => x !== h); }; };
    c.broadcast = p => { if(B.partyBcast) B.partyBcast(Object.assign({ from: me.uid }, p)); };
    c.onBroadcast = h => { PT.bcs.push(h); return () => { PT.bcs = PT.bcs.filter(x => x !== h); }; };
    c.notifyPartner = async () => {};
    c.restartable = (id, o) => { PT.rs[id] = o; return () => { if(PT.rs[id] === o) delete PT.rs[id]; }; };
    c.askRestart = async id => { const o = PT.rs[id]; if(!o) return;
      if(o.done()){ await o.run(); return; }
      const m = modal(`<h3>要重新開一局嗎？</h3><p>這局還沒打完，${esc((ptOther()||{}).name||"朋友")} 那邊也會一起重新開始喔</p><button class="btn" id="ptRY" style="width:100%">重新開一局</button><button class="btn sub" id="ptRN" style="width:100%;margin-top:8px">先不要</button>`);
      m.querySelector("#ptRN").addEventListener("click", () => m.remove());
      m.querySelector("#ptRY").addEventListener("click", async () => { m.remove(); await o.run(); }); };
    return c;
  }
  const ptHandlers = {
    state: (v, st) => ptSetState(v, st),
    members: () => ptRefresh(),
    bc: p => { if(!p || p.from === me.uid) return;
      if(p.qp != null){ ptQpShow(p.from, +p.qp); return; }
      PT.bcs.slice().forEach(h => { try{ h(p); }catch(e){ console.error(e); } }); },
    presence: list => { PT.online = new Set(list); ptPaintBar(); PT.psubs.slice().forEach(h => { try{ h(); }catch(e){ console.error(e); } }); },
    status: ok => { if(ok) ptRefresh(); },
  };
  const ptEntryHtml = () => `<button class="box ptEntry"><span class="ptEI">${icon("star")}</span><span><b>跟其他小窩的朋友一起玩</b><small>${PT.room ? (PT.room.pub ? (ptMembers().length > 1 ? "正在跟喵友一起玩" : "正在幫你找喵友…") : `你在房間裡・房間碼 ${esc(PT.room.code)}`) : "開房間找朋友，或隨機配對其他小窩的喵友"}</small></span><em>▶</em></button>`;
  function ptEntryBind(){ document.querySelectorAll("#view .ptEntry").forEach(bp=>{ if(bp._b) return; bp._b = 1; bp.addEventListener("click", ()=>{ SFX.tap(); go("party"); }); }); }
  function ptConnect(){ const id = PT.room && PT.view ? PT.room.id : null; if(id === PT.conn) return; PT.conn = id; PT.online = new Set();
    if(id){ if(B.partyConnect) B.partyConnect(id, ptHandlers); } else if(B.partyClose) B.partyClose(); }
  function ptUnmount(){ const m = PT.mounted; if(!m) return; PT.mounted = null; try{ m.g.unmount && m.g.unmount(); }catch(e){ console.error(e); } PT.subs = []; PT.bcs = []; PT.msubs = []; PT.psubs = []; PT.rs = {}; document.querySelectorAll(".rqBar").forEach(x => x.remove()); }
  function ptLeaveView(){ if(!PT.view) return; PT.view = false; ptUnmount(); ptConnect(); ptPollSet(); }
  // 配對中：每 4 秒問一次伺服器（也順便告訴伺服器「我還在等」），配到人就開始
  // 現在在等連線的喵友（更新 69）：大廳開著時每 5 秒更新一次，點一位就直接一起玩
  async function ptWaitTick(){
    clearTimeout(PT.wt);
    if(!PT.view || (PT.room && !(PT.room.pub && ptMembers().length < 2)) || !$("ptWaitL")){ PT.wt = 0; return; }
    if(document.visibilityState === "visible"){
      try{ PT.waiting = await B.rpc("party_waiting"); PT.wErr = ""; }
      catch(e){ PT.wErr = /party_waiting|function|schema cache/i.test(String(e && e.message || e)) ? "db" : "net"; }
      ptWaitPaint();
    }
    PT.wt = setTimeout(ptWaitTick, 12000 * LF());
  }
  function ptWaitPaint(){
    const L = $("ptWaitL"); if(!L) return;
    const xs = Array.isArray(PT.waiting) ? PT.waiting : null, n = $("ptWaitN");
    const by = {}; (xs || []).forEach(x => { by[x.game] = (by[x.game] || 0) + 1; });
    document.querySelectorAll("[data-pm]").forEach(b => { let t = b.querySelector(".ptWB"); const c = by[b.dataset.pm] || 0;
      if(!c){ if(t) t.remove(); return; } if(!t){ t = document.createElement("i"); t.className = "ptWB"; b.appendChild(t); } t.textContent = `${c} 人在等`; });
    if(n) n.textContent = xs && xs.length ? `${xs.length} 位` : "";
    { const dn = $("ptDoorN"); if(dn){ dn.textContent = xs && xs.length ? `${xs.length} 位在等` : ""; dn.hidden = !(xs && xs.length); } }
    if(PT.wErr === "db"){ L.innerHTML = `<div class="k" style="text-align:center;padding:6px">資料庫還沒加上這個功能（更新 69）</div>`; return; }
    if(!xs){ return; }
    if(!xs.length){ L.innerHTML = PT.room ? `<div class="ptWaitE">${sprite("white", "sleep")}<span>現在只有你在等～<br>別人打開配對就會看到你喔</span></div>` : `<div class="ptWaitE">${sprite(me.cat || "orange", "sleep")}<span>現在沒有人在等～<br>按下面的遊戲開始找，別人就會看到你喔</span></div>`; return; }
    const ago = t => t < 60 ? "剛剛" : `${Math.floor(t / 60)} 分鐘`;
    L.innerHTML = xs.map(x => { const g = ptGame(x.game);
      return `<div class="ptWR">${sprite(x.cat || "white", "happy")}<span><b>${esc(x.name)}</b><small>想玩「${esc(g ? g.name : x.game)}」・等了${ago(x.since)}</small></span><button class="btn" data-meet="${esc(x.room)}">一起玩</button></div>`; }).join("");
    L.querySelectorAll("[data-meet]").forEach(b => b.addEventListener("click", () => ptMeet(b.dataset.meet)));
  }
  // ---- 全站飄屏：有喵友在等配對（更新 75：伺服器從 meow-lobby 頻道發 w＝在等、x＝結束了）----
  // 第一次收到顯示 25 秒；同一位還在等的話，3 分鐘後才會再跳一次。自己小窩的人（c＝小窩的雜湊）不顯示。
  const LOBBY = new Map(), lobHide = new Set(); let lobT = 0, lobMyC = "", lobPop = 0;
  const lobOff = () => { try{ return localStorage.getItem("mw_lobOff") === "1"; }catch(e){ return false; } };   // 設定「配對提醒」可以關掉
  async function lobbyStart(){
    try{ const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(B.coupleId)));
      lobMyC = [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 12); }catch(e){}
    if(B.lobbyConnect) B.lobbyConnect(lobbyMsg);
  }
  function lobbyMsg(ev, p){
    if(!p || !p.room) return;
    if(ev === "x"){ LOBBY.delete(p.room); lobbyPaint(); return; }
    if(!MATCH_GAMES.includes(p.game) || (lobMyC && p.c === lobMyC) || lobHide.has(p.room)) return;
    const now = Date.now(), o = LOBBY.get(p.room) || {};
    Object.assign(o, { room:p.room, game:p.game, name:String(p.name || "喵友").slice(0, 12), cat:p.cat, at:now });
    if((!o.shown || now - o.shown > 180000) && now - lobPop > 90000){ o.shown = now; o.until = now + 25000; o.pop = true; lobPop = now; }   // 人多也不洗版：每 90 秒最多跳一次
    LOBBY.set(p.room, o); lobbyPaint();
  }
  function lobbyPaint(){
    clearTimeout(lobT); const now = Date.now();
    for(const [k, v] of LOBBY) if(now - v.at > 150000) LOBBY.delete(k);   // 2 分半沒再聽到＝大概不等了
    const off = route === "party" || route === "watch" || PT.room || lobOff();
    const x = off ? null : [...LOBBY.values()].filter(v => v.until > now && !lobHide.has(v.room)).sort((a, b) => b.until - a.until)[0];
    let el = $("ptBan");
    if(!x){ if(el) el.remove(); return; }
    if(!el){ el = document.createElement("div"); el.id = "ptBan"; document.body.appendChild(el); }
    el.classList.toggle("low", !!$("famBan"));
    if(el.dataset.k !== x.room){
      el.dataset.k = x.room; const g = ptGame(x.game);
      el.innerHTML = `<span class="pbCat">${sprite(x.cat || "white", "happy")}</span><span class="flTxt"><small class="pbTag">${icon("star")}${esc(x.name)} 在等配對<em id="pbMore"></em></small><b>想玩「${esc(g ? g.name : x.game)}」</b></span><button class="btn" id="pbGo">一起玩</button><button class="fbX" id="pbX" aria-label="關掉">×</button>`;
      el.querySelector("#pbGo").addEventListener("click", () => { SFX.tap(); lobHide.add(x.room); el.remove(); PT.pendMeet = x.room; go("party"); });
      el.querySelector("#pbX").addEventListener("click", () => { SFX.tap(); lobHide.add(x.room); el.remove(); });
    }
    { const more = LOBBY.size - 1, m = el.querySelector("#pbMore"); if(m) m.textContent = more > 0 ? `・還有${more}位` : ""; }
    if(x.pop){ x.pop = false; el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop"); SFX.pop && SFX.pop(); }
    lobT = setTimeout(lobbyPaint, Math.max(400, x.until - now + 50));
  }
  async function ptMeet(room){
    if(PT.busy) return; PT.busy = true; SFX.tap();
    try{ const r = await B.rpc("party_meet", { p_room: room });
      if(r && r.error){ toast(r.error === "gone" ? "ta 已經跟別人玩了，或不等了<br>換一位喵友試試吧" : r.error === "banned" ? "你暫時不能使用隨機配對<br>有問題可以到設定寫信給站長" : r.error === "too_many" ? "配對太多次了，休息一下再來吧" : "沒有成功，再試一次", 3000); }
      else if(r){ PT.room = r; SFX.match(); }
    }catch(e){ toast(ptErr(e), 4000); }
    PT.busy = false; ptPaint(); if(!PT.room) ptWaitTick();
  }
  function ptPollSet(){ const want = PT.view && ptPub() && ptMembers().length < 2;
    // 等人的時候每 10 秒報到一次（伺服器 30 秒沒報到才不配；以前 4 秒一次，人多時很吃資料庫）。不跟省電模式加倍，不然會超過 30 秒
    if(want && !PT.poll){ PT.poll = setInterval(() => { if(document.visibilityState === "visible") ptRefresh(); }, 10000); }
    if(!want && PT.poll){ clearInterval(PT.poll); PT.poll = 0; } }
  async function ptMatch(game){
    if(PT.busy) return; PT.busy = true; SFX.tap();
    try{ const r = await B.rpc("party_match", { p_game: game });
      if(r && r.error) toast(r.error === "banned" ? "你暫時不能使用隨機配對<br>有問題可以到設定寫信給站長" : r.error === "not_solo" ? "隨機配對只開放給單人小窩喔" : r.error === "too_many" ? "配對太多次了，休息一下再來吧" : "沒有成功，再試一次");
      else if(r){ PT.room = r; PT.waitAt = Date.now(); if(r.members && r.members.length > 1) SFX.match(); }
    }catch(e){ if(/bad_game/.test(String(e && e.message || e))){ toast("這個遊戲的隨機配對還在準備中，先開房間找朋友玩吧", 4000); PT.busy = false; ptPaint(); return; }
      toast(/party_match|function|schema cache/i.test(String(e && e.message || e)) ? "資料庫還沒加上配對的功能（更新 66）" : ptErr(e), 4000); }
    PT.busy = false; ptPaint();
  }
  function ptQpShow(uid, i){
    const q = QP[i]; if(!q) return;
    const o = ptMembers().find(m => m.user_id === uid) || {};
    SFX.pop && SFX.pop();
    const b = document.createElement("div"); b.className = "ptQpB";
    b.innerHTML = `${sprite(o.cat || "white", q[0])}<span><small>${esc(o.name || "喵友")}</small>${esc(q[1])}</span>`;
    document.body.appendChild(b); setTimeout(() => b.classList.add("out"), 2600); setTimeout(() => b.remove(), 3100);
  }
  function ptQpPick(){
    const m = modal(`<h3>說句話</h3><div class="ptQpL">${QP.map((q, i) => `<button data-q="${i}">${sprite(me.cat || "orange", q[0])}<span>${esc(q[1])}</span></button>`).join("")}</div><p class="k" style="text-align:center;margin:8px 0 0">跟喵友只能用這些固定的話，保護大家的安全</p><button class="btn sub" id="qpX" style="width:100%;margin-top:8px">取消</button>`);
    m.querySelector("#qpX").addEventListener("click", () => m.remove());
    m.querySelectorAll("[data-q]").forEach(b => b.addEventListener("click", () => {
      const t = Date.now(); if(t - (PT.qpAt || 0) < 1500){ toast("慢一點點～"); return; }
      PT.qpAt = t; m.remove(); SFX.tap();
      if(B.partyBcast) B.partyBcast({ from: me.uid, qp: +b.dataset.q });
      toast(`${sprite(me.cat || "orange", QP[+b.dataset.q][0])} 你說：${esc(QP[+b.dataset.q][1])}`);
    }));
  }
  // 我檢舉過（封鎖）的喵友：可以解除封鎖，之後又可能配到
  async function ptBlocks(){
    SFX.tap();
    const m = modal(`<h3>我檢舉過的喵友</h3><p class="k" style="text-align:center">檢舉過的喵友不會再配到你<br>解除封鎖後，之後又可能配到 ta</p><div class="ptBlkL"><div class="k" style="text-align:center;padding:10px">讀取中…</div></div><button class="btn sub" id="bkX" style="width:100%;margin-top:8px">關掉</button>`);
    m.querySelector("#bkX").addEventListener("click", () => m.remove());
    const L = m.querySelector(".ptBlkL");
    let xs = null; try{ xs = await B.rpc("party_my_blocks"); }catch(e){ L.innerHTML = `<div class="k" style="text-align:center;padding:10px">${/party_my_blocks|function|schema cache/i.test(String(e && e.message || e)) ? "資料庫還沒加上這個功能（更新 68）" : "讀不到，網路不太穩"}</div>`; return; }
    if(!xs || !xs.length){ L.innerHTML = `<div class="k" style="text-align:center;padding:10px">你還沒有檢舉過任何人</div>`; return; }
    const gn = id => { const g = ptGame(id); return g ? g.name : ""; };
    L.innerHTML = xs.map(x => `<div class="ptBlkR" data-id="${esc(x.id)}">${sprite(x.cat || "white", "normal")}<span><b>${esc(x.name)}</b><small>${esc(x.reason || "")}${x.game ? "・" + esc(gn(x.game)) : ""}・${new Date(x.at).getMonth()+1}/${new Date(x.at).getDate()}</small></span><button class="btn sub">解除封鎖</button></div>`).join("");
    L.querySelectorAll(".ptBlkR").forEach(r => { const b = r.querySelector("button"); let arm = false;
      b.addEventListener("click", async () => {
        if(!arm){ arm = true; b.textContent = "確定？"; setTimeout(() => { if(arm && b.isConnected){ arm = false; b.textContent = "解除封鎖"; } }, 3000); return; }
        b.disabled = true;
        try{ await B.rpc("party_unblock", { p_other: r.dataset.id }); r.remove(); toast("解除封鎖了，之後可能又會配到 ta"); if(!L.children.length) L.innerHTML = `<div class="k" style="text-align:center;padding:10px">你還沒有檢舉過任何人</div>`; }
        catch(e){ b.disabled = false; toast("沒有成功，再試一次"); }
      }); });
  }
  function ptReport(){
    const o = ptOther(); if(!o) return;
    const RS = ["說話讓我不舒服","故意亂玩、一直不動","名字或行為很奇怪","其他"];
    const m = modal(`<h3>檢舉 ${esc(o.name)}</h3><p class="k" style="text-align:center">檢舉後會離開房間，以後不會再配到 ta，站長也會收到通知</p><div class="ptRepL">${RS.map(r => `<button class="btn sub" data-r="${esc(r)}">${esc(r)}</button>`).join("")}</div><button class="btn sub" id="rpX" style="width:100%;margin-top:8px">取消</button>`);
    m.querySelector("#rpX").addEventListener("click", () => m.remove());
    m.querySelectorAll("[data-r]").forEach(b => b.addEventListener("click", async () => {
      m.remove();
      let r = null;
      try{ r = await B.rpc("party_report", { p_reason: b.dataset.r }); }catch(e){ toast(ptErr(e)); }
      if(r && r.error === "your_turn"){ toast("最後一步是 ta 下的，現在輪到你喔～", 3500); return; }
      if(r && r.ok) toast("收到了，謝謝你告訴我們 💗 以後不會再配到 ta", 3500);
      ptUnmount(); PT.room = null; ptConnect(); ptPaint();
    }));
  }
  const ptGame = id => games.find(g => g.id === id);
  async function ptShare(){
    const R = PT.room; if(!R) return; const g = ptGame(R.game);
    const url = location.origin + location.pathname + "?room=" + encodeURIComponent(R.code);
    const text = `來喵的小窩跟我一起玩「${g ? g.name : "遊戲"}」🎲 房間碼：${R.code}\n${url}`;
    try{ if(navigator.share){ await navigator.share({ title:"喵的小窩", text, url }); return; } }catch(e){ if(e && e.name === "AbortError") return; }
    try{ await navigator.clipboard.writeText(text); toast("房間連結已複製，貼給朋友吧！"); }catch(e){ toast("房間碼：" + esc(R.code), 6000); }
  }
  async function ptCreate(game){
    if(PT.busy) return; PT.busy = true; SFX.tap();
    try{ const r = await B.rpc("party_create", { p_game: game });
      if(r && r.error) toast(r.error === "too_many" ? "今天開太多房間了，明天再來吧" : "沒有成功，再試一次");
      else if(r){ PT.room = r; try{ localStorage.removeItem("mw_ptJoin"); }catch(e){} }
    }catch(e){ toast(ptErr(e), 4000); }
    PT.busy = false; ptPaint();
  }
  async function ptJoin(code){
    code = String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if(code.length !== 6){ toast("房間碼是 6 個英文或數字喔"); return; }
    if(PT.busy) return; PT.busy = true; SFX.tap();
    try{ const r = await B.rpc("party_join", { p_code: code });
      if(r && r.error) toast(r.error === "full" ? "這個房間已經滿了" : r.error === "too_many" ? "試太多次了，等一下再試" : "找不到這個房間<br>可能是房間碼打錯，或房間已經關掉了", 3500);
      else if(r){ PT.room = r; SFX.match(); }
    }catch(e){ toast(ptErr(e), 4000); }
    try{ localStorage.removeItem("mw_ptJoin"); }catch(e){}
    PT.busy = false; ptPaint();
  }
  async function ptLeave(){
    const t = Date.now();
    if(ptMembers().length > 1 && t - PT.leaveArm > 2500){ PT.leaveArm = t; toast("再按一次離開房間"); return; }
    PT.leaveArm = 0; SFX.tap(); ptUnmount();
    try{ await B.rpc("party_leave"); }catch(e){ toast(ptErr(e)); return; }
    PT.room = null; ptConnect(); ptPaint();
  }
  function ptPaintBar(){
    const b = $("ptBar"), R = PT.room; if(!b || !R) return;
    if(R.pub){ const o = ptOther();
      b.innerHTML = `<span class="ptWho">${sprite(o ? o.cat || "white" : "white", o && PT.online.has(o.user_id) ? "happy" : "sleep")}<span><b>${esc(o ? o.name : "喵友")}</b><small>${o && PT.online.has(o.user_id) ? "隨機配對" : "暫時離開了"}</small></span></span><button class="btn sub" id="ptQp">說句話</button><button class="btn sub ptRepB" id="ptRep">檢舉</button><button class="btn sub" id="ptOut">離開</button>`;
      b.querySelector("#ptQp").addEventListener("click", ptQpPick); b.querySelector("#ptRep").addEventListener("click", ptReport); b.querySelector("#ptOut").addEventListener("click", ptLeave); return; }
    const o = ptOther(), g = ptGame(R.game), others = ptMembers().filter(m => m.user_id !== me.uid);
    const inv = ptMax(R.game) > 2 && ptMembers().length < ptMax(R.game) ? `<button class="btn sub ptInv" id="ptInv">📤 邀請</button>` : "";
    const bindInv = () => { const x = b.querySelector("#ptInv"); if(x) x.addEventListener("click", ptShare); };
    if(others.length > 1){ b.innerHTML = `<span class="ptWho ptMany"><span class="ptAv">${others.map(m=>`<i class="${PT.online.has(m.user_id)?"":"off"}">${sprite(m.cat || "white", PT.online.has(m.user_id) ? "happy" : "sleep")}</i>`).join("")}</span><span><b>${ptMembers().length} 人在房間</b><small>房間碼 ${esc(R.code)}</small></span></span>${inv}<button class="btn sub" id="ptOut">離開房間</button>`;
      b.querySelector("#ptOut").addEventListener("click", ptLeave); bindInv(); return; }
    b.innerHTML = o ? `<span class="ptWho">${sprite(o.cat || "white", PT.online.has(o.user_id) ? "happy" : "sleep")}<span><b>${esc(o.name)}</b><small>${PT.online.has(o.user_id) ? "在房間裡" : "暫時離開了"}・房間碼 ${esc(R.code)}${ptMax(R.game) > 2 ? `・還能再邀 ${ptMax(R.game) - ptMembers().length} 人` : ""}</small></span></span>${inv}<button class="btn sub" id="ptOut">離開房間</button>`
      : `<span class="ptWho">${g ? (window.GameArt && GameArt[g.id] ? "" : g.icon()) : ""}<span><b>${esc(g ? g.name : "")}</b><small>房間碼 ${esc(R.code)}</small></span></span><button class="btn sub" id="ptOut">離開房間</button>`;
    b.querySelector("#ptOut").addEventListener("click", ptLeave); bindInv();
  }
  function ptPaint(){
    const a = $("ptArea"); if(!a || !PT.view) return;
    const R = PT.room;
    ptConnect();
    if(!PT.loaded){ a.innerHTML = `<div class="box ptBox"><div class="k" style="text-align:center">載入中…</div></div>`; return; }
    if(!R){
      ptUnmount();
      const pend = (()=>{ try{ return localStorage.getItem("mw_ptJoin") || ""; }catch(e){ return ""; } })();
      // 12/23 站長選 B：第一頁只問「想跟誰一起玩」，三個大門（隨機配對／開房間／輸入房間碼），選了才看遊戲
      const step = PT.step === "match" || PT.step === "room" ? PT.step : "";
      const gameCard = (id, k, sub) => { const g = ptGame(id); if(!g || (g.owner && !isAdmin)) return ""; return `<button class="gcard" data-${k}="${id}"><span class="gi">${window.GameArt && GameArt[id] ? `<span class="ga">${GameArt[id]()}</span>` : g.icon()}</span><span class="gn">${esc(g.name)}</span><span class="gd">${sub(id)}</span></button>`; };
      const backBtn = `<button class="btn sub ptBackS" id="ptBackS">◀ 換一種玩法</button>`;
      const codeBox = `<div class="ptJoin ptCodeIn"><input id="ptCode" maxlength="6" placeholder="6 碼房間碼" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(pend)}"><button class="btn" id="ptGo">加入</button></div>`;
      if(step === "match") a.innerHTML = `${backBtn}<div class="box ptBox ptMatchBox"><div class="ptHead">${sprite(me.cat || "orange", "happy")}<p><b>隨機配對喵友</b><br>系統幫你找其他小窩的人一起玩</p></div>
        <h3 class="ptH ptWaitH">現在在等連線的喵友<small id="ptWaitN"></small></h3><div class="ptWaitL" id="ptWaitL"><div class="k" style="text-align:center;padding:6px">看看有誰在等…</div></div>
        <h3 class="ptH">或是選一個遊戲開始找</h3>
        <div class="ptGames">${MATCH_GAMES.map(id => gameCard(id, "pm", () => "隨機配對")).join("")}</div>
        <div class="k ptNote">喵友只看得到你的貓咪和「喵友」編號，看不到你的暱稱<br>不能打字聊天，只能用固定的短句・遇到怪怪的人可以按「檢舉」</div>
        <button class="btn sub ptBlkB" id="ptBlk" style="width:100%">我檢舉過的喵友</button></div>`;
      else if(step === "room") a.innerHTML = `${backBtn}<div class="box ptBox ptRoomBox"><div class="ptHead">${sprite(me.cat || "orange", "wave")}<p><b>開房間找朋友</b><br>選一個遊戲開房間，再把<b>房間碼</b>傳給朋友</p></div>
        ${PT.err ? `<div class="k ptErrT">${esc(PT.err)}</div>` : ""}
        <div class="ptGames">${PARTY_GAMES.map(id => gameCard(id, "pc", id => ({ wolf:"3～10 人", draw:"2～6 人", poison:"2～6 人" })[id] || "2 人")).join("")}</div>
        <div class="k ptNote">房間碼只給想一起玩的朋友・一天沒玩房間會自動關掉</div></div>`;
      else a.innerHTML = `<div class="ptHi">${sprite(me.cat || "orange", "wave")}<b>想跟誰一起玩？</b></div>
        ${PT.err ? `<div class="k ptErrT">${esc(PT.err)}</div>` : ""}
        <button class="ptDoor m" data-step="match"><span class="ptDN" id="ptDoorN"></span><span class="pic"><i>${sprite(me.cat || "orange", "happy")}</i><i>${sprite("gray", "surprised")}</i></span><span class="t"><b>隨機配對喵友</b><span>不認識的人也可以！<br>匿名・只能用短句聊天</span></span><em>▶</em></button>
        <button class="ptDoor r" data-step="room"><span class="pic"><i>${sprite(me.cat || "orange", "love")}</i><i>${sprite("white", "love")}</i></span><span class="t"><b>開房間找朋友</b><span>選一個遊戲開房間，<br>把房間碼傳給朋友</span></span><em>▶</em></button>
        <div class="ptDoor j"><span class="pic"><i>${sprite("white", "happy")}</i></span><span class="t"><b>朋友給了我房間碼</b><span>輸入 6 碼就能加入</span></span>${codeBox}</div>
        <div class="ptWaitL" id="ptWaitL" style="display:none"></div>`;
      a.querySelectorAll("[data-step]").forEach(b => b.addEventListener("click", () => { SFX.tap(); PT.step = b.dataset.step; PT.err = ""; ptPaint(); try{ window.scrollTo(0, 0); }catch(e){} }));
      { const bk = a.querySelector("#ptBackS"); if(bk) bk.addEventListener("click", () => { SFX.tap(); PT.step = ""; ptPaint(); }); }
      a.querySelectorAll("[data-pc]").forEach(b => b.addEventListener("click", () => ptCreate(b.dataset.pc)));
      a.querySelectorAll("[data-pm]").forEach(b => b.addEventListener("click", () => ptMatch(b.dataset.pm)));
      { const bb = a.querySelector("#ptBlk"); if(bb) bb.addEventListener("click", ptBlocks); }
      ptWaitPaint(); PT.wtRoom = null; ptWaitTick();
      const inp = a.querySelector("#ptCode");
      if(inp){ inp.addEventListener("input", () => { const v = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6); if(v !== inp.value) inp.value = v; });
        inp.addEventListener("keydown", e => { if(e.key === "Enter") ptJoin(inp.value); });
        a.querySelector("#ptGo").addEventListener("click", () => ptJoin(inp.value)); }
      if(pend && !PT.busy && !PT.autoTried){ PT.autoTried = true; ptJoin(pend); }
      else if(PT.pendMeet && !PT.busy){ const rm = PT.pendMeet; PT.pendMeet = null; ptMeet(rm); }   // 從飄屏按「一起玩」過來
      return;
    }
    const g = ptGame(R.game), two = ptMembers().length >= 2;
    ptPollSet();
    if(!two && R.pub){
      ptUnmount(); if(!PT.waitAt) PT.waitAt = Date.now();
      const long = Date.now() - PT.waitAt > 45000;
      a.innerHTML = `<div class="box ptBox ptWait ptSeek"><div class="ptSeekCats"><i>${sprite(me.cat || "orange", "happy")}</i><em>${icon("star")}</em><i class="q">${sprite("white", "sleep")}</i></div>
        <p class="ptSeekT">正在幫你找喵友一起玩「${esc(g ? g.name : "")}」<span class="ptDots"><b>.</b><b>.</b><b>.</b></span></p>
        <div class="k ptNote">${long ? "現在找喵友的人比較少，可以多等一下，或換一個遊戲試試<br>" : ""}有人也在找「${esc(g ? g.name : "")}」會自動開始，可以先放著</div>
        <button class="btn sub" id="ptOut" style="width:100%">不找了</button></div>
        <div class="box ptBox"><h3 class="ptH ptWaitH">其他在等連線的喵友<small id="ptWaitN"></small></h3><div class="ptWaitL" id="ptWaitL"></div>
        <div class="k ptNote">想玩別的遊戲也可以，按「一起玩」就會直接換過去</div></div>`;
      a.querySelector("#ptOut").addEventListener("click", async () => { PT.waitAt = 0; ptLeave(); });
      ptWaitPaint(); if(!PT.wt || PT.wtRoom !== R.id){ PT.wtRoom = R.id; ptWaitTick(); }
      return;
    }
    if(!two){
      ptUnmount();
      a.innerHTML = `<div class="box ptBox ptWait"><div class="ptHead">${sprite(me.cat || "orange", "happy")}<p>房間開好了！<br>把房間碼傳給朋友，等 ta 進來就能開始玩「${esc(g ? g.name : "")}」</p></div>
        <div class="ptCode">${esc(R.code).split("").map(ch => `<b>${ch}</b>`).join("")}</div>
        <button class="btn" id="ptShare" style="width:100%">📤 把房間傳給朋友</button>
        <div class="k ptNote">朋友打開連結，或在「跟朋友一起玩」輸入房間碼就能進來<br>等的時候可以先去別的地方逛，房間會一直開著</div>
        <button class="btn sub" id="ptOut" style="width:100%">離開房間</button></div>`;
      a.querySelector("#ptShare").addEventListener("click", ptShare);
      a.querySelector("#ptOut").addEventListener("click", ptLeave);
      return;
    }
    if(PT.mounted && PT.mounted.id === R.id && $("ptGame")){ ptPaintBar(); return; }
    ptUnmount();
    a.innerHTML = `<div class="box ptBar" id="ptBar"></div><div id="ptGame"></div>`;
    ptPaintBar();
    if(!g){ $("ptGame").innerHTML = `<div class="box"><div class="k">這個遊戲不見了，離開房間再開一間吧</div></div>`; return; }
    if(!g.mount){ gWait($("ptGame"), g.id, () => { if(PT.room && PT.room.id === R.id) ptPaint(); }); return; }
    PT.mounted = { g, id: R.id };
    try{ g.mount($("ptGame"), ptCtx()); }catch(e){ console.error(e); }
  }
  function viewParty(v){
    v.innerHTML = `<div class="gtop"><button class="btn sub" id="bBack">◀ 回小窩</button><span class="gname">跟朋友一起玩</span></div><div id="ptArea"></div>`;
    $("bBack").addEventListener("click", () => go("home"));
    PT.view = true; ptPaint(); ptRefresh();
  }
  document.addEventListener("visibilitychange", () => { if(document.visibilityState === "visible" && PT.view) ptRefresh(); });

  // ---- 更新通知 (changelog.js) ----
  const NEWS_K = "mw_newsSeen";
  const newsSeen = () => { try{ return JSON.parse(localStorage.getItem(NEWS_K)||"null"); }catch(e){ return null; } };
  // 更新通知可以寫 from:"YYYY-MM-DD"：那天（台灣時間）以前不顯示、也不算看過（例如聖誕活動 12/15 才出現）
  const newsLog = () => (window.CHANGELOG||[]).filter(n => !n.from || n.from <= tpDay());
  const markNews = () => { try{ const old = newsSeen() || []; localStorage.setItem(NEWS_K, JSON.stringify([...new Set(old.concat(newsLog().map(n=>n.id)))])); }catch(e){} };
  // ---- 限定禮物（例如睡衣小貓）：看到那則通知就送 ----
  const GIFT = { has: new Set(), ok: false };
  const GIFT_END = { pj: Date.parse("2026-12-01T00:00:00+08:00") };
  async function giftLoad(){ try{ const r = await B.rpc("gift_me"); GIFT.has = new Set((Array.isArray(r) ? r : []).filter(k=>k==="pj")); GIFT.ok = true; }catch(e){} return GIFT; }
  async function giftClaim(k){
    if(GIFT.has.has(k)) return true;
    if(!(Date.now() < (GIFT_END[k]||0))) return false;
    try{ const r = await B.rpc("claim_gift", { p_k: k }); if(r && r.ok){ GIFT.has.add(k); return true; } if(r && r.reason === "ended") return false; }catch(e){}
    return null;   // 網路或伺服器出問題：之後打開 app 會自動再領一次
  }
  // 看過通知但當時沒領成功的，下次打開 app 時偷偷補領
  async function giftRetry(){
    const seen = new Set(newsSeen()||[]);
    for(const n of newsLog()) if(n.gift && seen.has(n.id) && Date.now() < (GIFT_END[n.gift]||0) && !GIFT.has.has(n.gift)){
      await giftLoad(); if(GIFT.has.has(n.gift)) continue;
      if(await giftClaim(n.gift)) toast(`${sprite(n.gift,"wave")} 限定「${CNAME[n.gift]}」送到你的小窩了！`);
    }
  }
  // ---- 乞丐貓（poorcat.js）：每個人開一次禮物盒，顏色由伺服器隨機決定；站長小窩全部顏色都有 ----
  const PC = { col: 0, all: false, ok: false };
  async function pcLoad(){ try{ const r = await B.rpc("poorcat_me"); PC.col = (r && +r.col) || 0; PC.all = !!(r && r.all); PC.cats = !!(r && r.cats); PC.ok = true; }catch(e){ PC.ok = false; } return PC; }
  const pcOwned = () => PC.all ? Pix.PC_IDS.slice() : PC.col ? ["pc" + PC.col] : [];
  // 自己已經解鎖、可以換上的貓（跟「設定 → 我的貓」同一套規則）；遊戲用 ctx.myCats()
  function ownedCats(){
    const out = COLORS.slice();
    if(SV.done || me.cat === "star" || PC.cats) out.push("star");
    if(GIFT.has.has("pj") || me.cat === "pj" || PC.cats) out.push("pj");
    (PC.cats ? [1,2,3,4,5,6,7,8,9] : (BD.cols || [])).forEach(i => out.push("bd" + i));
    pcOwned().forEach(c => out.push(c));
    if(QS.got) Pix.QN_IDS.forEach(c => out.push(c));
    if(TY.all) Pix.TY_IDS.forEach(c => out.push(c)); else if(TY.c) out.push("ty" + TY.c);   // 冬至湯圓小貓（update_126）
    if(isAdmin || MDG.ok) Pix.MD_IDS.forEach(c => out.push(c));   // 女僕貓：站長小窩＋站長送的家人小窩（update_121）
    if(wtCan() && WT.id) out.push(WT.id);   // 冬季喵喵（update_137）
    if(MDG.vip) Pix.SPECIAL.forEach(c => out.push(c));   // VIP 小窩：全部限定貓（以後的新貓加進 Pix.SPECIAL 就會有）
    if(me.cat) out.push(me.cat);
    return [...new Set(out)];
  }
  // ---------- 冬至包湯圓（12/22～12/24，站長設計：docs/tangyuan_cat）：包一顆湯圓 → 放進碗 → 10 隻湯圓小貓選一隻（永久） ----------
  // 後端 update_126（ty_me／ty_pick／admin_ty_give）還沒跑時 TY.ok = false，畫面上什麼都不顯示
  const TY = { ok:false, on:false, c:0, dough:"", fill:"", all:false };
  const TY_DOUGH = [["white","白",0],["pink","粉紅",1],["matcha","抹茶",5],["taro","芋頭",6],["brown","黑糖",7],["pumpkin","南瓜",8]];
  const TY_FILL = [["","不包餡",""],["sesame","芝麻","#2e2629"],["peanut","花生","#c98a4b"],["redbean","紅豆","#8e3b3f"],["osmanthus","桂花","#f5b83c"]];
  const tyPrev = () => (isAdmin || !!window.__mock) && store.get("mw_tyPrev") === "1";
  async function tyLoad(){ try{ const r = await B.rpc("ty_me"); if(r && typeof r === "object" && "c" in r){ TY.ok = true; TY.on = !!r.on; TY.c = (+r.c >= 1 && +r.c <= 10) ? +r.c : 0; TY.dough = String(r.dough || ""); TY.fill = String(r.fill || ""); TY.all = !!r.all; } }catch(e){ TY.ok = false; } return TY; }
  const tyCol = d => { const x = TY_DOUGH.find(t => t[0] === d) || TY_DOUGH[0], p = Pix.TY_COL[x[2]][1]; return { A:p.A, Z:p.Z, O:p.O }; };
  // 一顆湯圓（像素 SVG）：dough 粉的顏色、fill 內餡（有餡的前面開一個小缺口）
  function tyBallSvg(dough, fill, cls){ const c = tyCol(dough), f = (TY_FILL.find(t => t[0] === fill) || TY_FILL[0])[2] || c.A;
    const R = ["..OOOO..",".OAHAAO.","OAHAAAAO","OAAAFFAO","OAAAFFZO",".OAZZZO."], P = { O:c.O, A:c.A, H:"#ffffff", Z:c.Z, F:f };
    let s = ""; R.forEach((r, y) => [...r].forEach((ch, x) => { if(P[ch]) s += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${P[ch]}"/>`; }));
    return `<svg class="${cls || ""}" viewBox="0 0 8 6" shape-rendering="crispEdges">${s}</svg>`; }
  function tyCardRefresh(){ const w = $("tyCardW"); if(!w) return;
    if(!TY.ok || !(TY.on || tyPrev())){ w.innerHTML = ""; return; }
    const got = TY.c && !tyPrev();
    w.innerHTML = `<button class="box tyCard" id="tyCard"><span class="tyCc">${got ? sprite("ty" + TY.c, "happy") : `<span class="tyCb">${tyBallSvg("white", "sesame")}${tyBallSvg("pink", "")}${tyBallSvg("matcha", "")}</span>`}</span>
      <span class="tyCx"><b>冬至包湯圓</b><i>${got ? `你的湯圓小貓：${esc(Pix.TY_COL[TY.c - 1][0])}` : "包一顆湯圓，帶一隻湯圓小貓回家"}</i><small>${got ? "點一下再看一次" : "12/22～12/24 限定・貓會一直留著"}</small></span></button>`;
    $("tyCard").addEventListener("click", () => { SFX.tap(); tyOpen(); }); }
  async function tyBoot(){ await tyLoad(); tyCardRefresh(); }
  async function tyOpen(){
    if(document.querySelector(".tyModal")) return;
    const o = modal(`<div class="tyBox"><div class="tyLoad">${tyBallSvg("white", "")}<span>讀取中…</span></div></div>`, "tyModal");
    await tyLoad(); if(!o.isConnected) return;
    if(!TY.ok){ o.remove(); toast("湯圓活動準備中，等一下再來看看～"); return; }
    tyCardRefresh();
    const box = o.querySelector(".tyBox"), st = { dough: TY.dough || "white", fill: TY.fill || "", pick: 0, ask: 0 };
    let raf = 0; const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    new MutationObserver((_, ob) => { if(!o.isConnected){ stop(); ob.disconnect(); } }).observe(document.body, { childList:true });
    const head = t => `<div class="tyHd"><b>${t}</b><button class="tyX" data-x aria-label="關閉">×</button></div>`;
    const bindX = () => box.querySelectorAll("[data-x]").forEach(b => b.addEventListener("click", () => { stop(); o.remove(); }));
    // 已經選過：看自己的湯圓小貓
    function mine(){ stop(); const c = TY.c, id = "ty" + c, worn = me.cat === id;
      box.innerHTML = head("你的湯圓小貓") + `<div class="tyMine"><div class="tyBig">${sprite(id, "wave")}</div><div class="tyNm">${esc(Pix.TY_COL[c - 1][0])}</div>
        ${TY.dough ? `<div class="tyMy">你包的湯圓 ${tyBallSvg(TY.dough, TY.fill, "tyMyB")}<small>${esc((TY_DOUGH.find(t => t[0] === TY.dough) || TY_DOUGH[0])[1])}・${esc((TY_FILL.find(t => t[0] === TY.fill) || TY_FILL[0])[1])}</small></div>` : ""}
        <div class="k">湯圓小貓會一直留著，隨時可以在「設定 → 我的貓」換上。</div>
        <button class="btn tyGo" id="tyWear" ${worn ? "disabled" : ""}>${worn ? "已經換上了" : "換上牠"}</button>${tyPrev() ? `<button class="btn sub" id="tyAgain">（站長預覽）再包一次</button>` : ""}</div>`;
      bindX(); const w = $("tyWear"); if(w && !worn) w.addEventListener("click", async () => { w.disabled = true; if(await wearCat(id)){ SFX.select && SFX.select(); toast("換上湯圓小貓了！"); mine(); } else w.disabled = false; });
      const ag = $("tyAgain"); if(ag) ag.addEventListener("click", () => { SFX.tap(); step1(); }); }
    // 1. 選粉和內餡
    function step1(){ stop();
      if(!TY.on && !tyPrev()){ box.innerHTML = head("冬至包湯圓") + `<div class="tyEnd">湯圓活動已經結束了，明年冬至見！</div>`; bindX(); return; }
      const draw = () => {
        box.innerHTML = head("冬至包湯圓") + `<div class="tyStep">1／3</div><div class="tyPv">${tyBallSvg(st.dough, st.fill, "tyPvB")}</div>
          <div class="tyLbl">選一種粉</div><div class="tyOpts">${TY_DOUGH.map(d => `<button class="${st.dough === d[0] ? "on" : ""}" data-d="${d[0]}">${tyBallSvg(d[0], "")}<i>${d[1]}</i></button>`).join("")}</div>
          <div class="tyLbl">包什麼餡</div><div class="tyOpts">${TY_FILL.map(f => `<button class="${st.fill === f[0] ? "on" : ""}" data-f="${f[0]}"><span class="tyDot" style="background:${f[2] || "transparent"}">${f[2] ? "" : "—"}</span><i>${f[1]}</i></button>`).join("")}</div>
          <div class="k">粉和餡只是好玩，不會影響拿到哪隻貓喔</div><button class="btn tyGo" id="tyNext">開始搓湯圓</button>`;
        bindX();
        box.querySelectorAll("[data-d]").forEach(b => b.addEventListener("click", () => { st.dough = b.dataset.d; SFX.tap(); draw(); }));
        box.querySelectorAll("[data-f]").forEach(b => b.addEventListener("click", () => { st.fill = b.dataset.f; SFX.tap(); draw(); }));
        $("tyNext").addEventListener("click", () => { SFX.tap(); step2(); }); };
      draw(); }
    // 2. 手指畫圈搓圓（不是難的小遊戲：畫大約 4 圈就好）
    function step2(){ stop();
      box.innerHTML = head("冬至包湯圓") + `<div class="tyStep">2／3</div><div class="tyRubW" data-notap><canvas id="tyRub" width="64" height="64"></canvas><div class="tyHand" id="tyHand"></div></div>
        <div class="tyTip" id="tyTip">手指在湯圓上畫圈圈，把它搓圓！</div><div class="tyBar"><i id="tyBarI"></i></div><button class="btn tyGo hidden" id="tyNext2">放進碗裡</button>`;
      bindX();
      const cv = $("tyRub"), g = cv.getContext("2d"), col = tyCol(st.dough), fc = (TY_FILL.find(t => t[0] === st.fill) || TY_FILL[0])[2];
      const ph1 = Math.random() * 6, ph2 = Math.random() * 6; let prog = 0, tot = 0, la = null, spin = 0, done = false, lastSnd = 0;
      const img = g.createImageData(64, 64), hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
      const CA = hex(col.A), CZ = hex(col.Z), CO = hex(col.O), CH = [255, 255, 255], CF = fc ? hex(fc) : CA, PL = hex("#fbe3d6"), PLE = hex("#e9c3b2");
      const inside = (x, y) => { const dx = x - 32, dy = (y - 33) / (1 - (1 - prog) * .22), r = Math.hypot(dx, dy), t = Math.atan2(dy, dx) + spin;
        const R = 17 * (1 + (1 - prog) * .26 * (Math.sin(3 * t + ph1) * .6 + Math.sin(5 * t + ph2) * .4)); return r < R; };
      const paint = () => { const d = img.data;
        for(let y = 0; y < 64; y++) for(let x = 0; x < 64; x++){ const i = (y * 64 + x) * 4; let c = null;
          const pr = Math.hypot(x - 32, (y - 40) * 1.9); if(pr < 30) c = pr > 28 ? PLE : PL;   // 盤子
          if(inside(x, y)){ const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1); const nx = (x - 32) / 17, ny = (y - 33) / 17;
            c = edge ? CO : (nx + ny > .55 ? CZ : CA);
            if(!edge && prog > .45){ const hr = 1.2 + (prog - .45) * 5; if(Math.hypot(x - 25, y - 26) < hr) c = CH; }
            if(!edge && prog < .4 && fc){ const fr = 7 * (1 - prog / .4); if(Math.hypot(x - 32, y - 33) < fr) c = CF; } }
          if(c){ d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; } else d[i + 3] = 0; }
        g.putImageData(img, 0, 0); const bi = $("tyBarI"); if(bi) bi.style.width = Math.round(prog * 100) + "%"; };
      paint();
      const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 64, (e.clientY - r.top) / r.height * 64]; };
      cv.addEventListener("pointerdown", e => { cv.setPointerCapture && cv.setPointerCapture(e.pointerId); const [x, y] = pos(e); la = Math.atan2(y - 33, x - 32); const h = $("tyHand"); if(h) h.remove(); });
      cv.addEventListener("pointermove", e => { if(la === null || done) return; const [x, y] = pos(e); if(Math.hypot(x - 32, y - 33) < 4) return;
        const a = Math.atan2(y - 33, x - 32); let dd = a - la; if(dd > Math.PI) dd -= 2 * Math.PI; if(dd < -Math.PI) dd += 2 * Math.PI; la = a;
        if(Math.abs(dd) > 1.2) return; tot += Math.abs(dd); spin += dd * .5; prog = Math.min(1, tot / (2 * Math.PI * 4));
        const now = performance.now(); if(now - lastSnd > 160){ lastSnd = now; SFX.tone && SFX.tone(300 + prog * 400, .04, "sine", .03); }
        if(!raf) raf = requestAnimationFrame(() => { raf = 0; paint(); });
        if(prog >= 1 && !done){ done = true; paint(); SFX.select && SFX.select(); navigator.vibrate && navigator.vibrate(30);
          const t = $("tyTip"); if(t) t.textContent = "搓得圓滾滾的！"; $("tyNext2").classList.remove("hidden"); } });
      const up = () => { la = null; }; cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
      $("tyNext2").addEventListener("click", () => { SFX.tap(); step3(); }); }
    // 3. 放進碗裡（滾進甜湯、冒熱氣）
    function step3(){ stop();
      box.innerHTML = head("冬至包湯圓") + `<div class="tyStep">3／3</div><div class="tyBowlW"><canvas id="tyBowl" width="64" height="52"></canvas></div><div class="tyTip" id="tyTip3">湯圓滾進甜湯裡了…</div><button class="btn tyGo hidden" id="tyNext3">選一隻湯圓小貓</button>`;
      bindX();
      const cv = $("tyBowl"), g = cv.getContext("2d"), col = tyCol(st.dough), t0 = performance.now(); let splashed = false;
      const ball = (x, y) => { const R = ["..OOOO..",".OAHAAO.","OAHAAAAO","OAAAAAAO","OAAAAAZO",".OAZZZO."], P = { O:col.O, A:col.A, H:"#fff", Z:col.Z };
        R.forEach((r, j) => [...r].forEach((ch, i) => { if(P[ch]){ g.fillStyle = P[ch]; g.fillRect(Math.round(x) + i, Math.round(y) + j, 1, 1); } })); };
      const frame = now => { const t = (now - t0) / 1000; g.clearRect(0, 0, 64, 52);
        // 熱氣
        if(t > 1.1) for(let k = 0; k < 3; k++){ const sx = 22 + k * 10, ph = (t * 1.2 + k * .33) % 1; g.fillStyle = `rgba(255,255,255,${.75 * (1 - ph)})`;
          for(let s = 0; s < 6; s++){ const yy = 22 - ph * 16 - s * 2; if(yy > 0) g.fillRect(Math.round(sx + Math.sin(yy * .5 + k) * 1.5), Math.round(yy), 1, 1); } }
        // 碗
        g.fillStyle = "#f6e6cf"; g.fillRect(8, 28, 48, 3); g.fillStyle = "#e7a7a0"; g.fillRect(10, 29, 44, 2);
        for(let y = 31; y < 48; y++){ const w = Math.round(24 * Math.sqrt(Math.max(0, 1 - ((y - 31) / 18) ** 2))); g.fillStyle = y > 44 ? "#c97b6e" : "#e9978a"; g.fillRect(32 - w, y, w * 2, 1); }
        g.fillStyle = "#fff4ea"; for(let x = 14; x < 50; x += 6) g.fillRect(x, 36, 2, 1);
        g.fillStyle = "#c97b6e"; g.fillRect(24, 48, 16, 2);
        g.fillStyle = "#5a3b2e"; g.fillRect(8, 27, 48, 1); g.fillRect(7, 28, 1, 3); g.fillRect(56, 28, 1, 3);
        // 湯圓：從上面掉下來、彈一下、浮在湯上
        let by; if(t < .7) by = -6 + (t / .7) ** 2 * 28; else if(t < 1.1){ const u = (t - .7) / .4; by = 22 - Math.sin(u * Math.PI) * 4; } else by = 22 + Math.sin(t * 2.4) * .6;
        if(t >= .7 && !splashed){ splashed = true; SFX.tone && SFX.tone(220, .08, "sine", .05); }
        if(t > .7 && t < 1.3){ g.fillStyle = "#fff"; const u = (t - .7) / .6; [[-1, -1], [1, -1], [-1.5, -.6], [1.5, -.6]].forEach(([vx, vy]) => g.fillRect(Math.round(32 + vx * u * 12), Math.round(28 + vy * u * 8 + u * u * 6), 1, 1)); }
        g.fillStyle = "#f8d7a8"; g.fillRect(10, 28, 44, 1);   // 湯面（蓋在湯圓下半）
        ball(28, by);
        if(by > 21){ g.fillStyle = "#f3cf9a"; g.fillRect(27, 28, 10, 1); }
        if(t > 1.5){ const b = $("tyNext3"); if(b && b.classList.contains("hidden")){ b.classList.remove("hidden"); const tp = $("tyTip3"); if(tp) tp.textContent = "熱騰騰的湯圓煮好了～"; } }
        if(o.isConnected && $("tyBowl")) raf = requestAnimationFrame(frame); };
      raf = requestAnimationFrame(frame);
      $("tyNext3").addEventListener("click", () => { SFX.tap(); step4(); }); }
    // 4. 10 隻湯圓小貓選一隻（按兩次才算）
    function step4(){ stop();
      const draw = () => { const p = st.pick;
        box.innerHTML = head("選一隻湯圓小貓") + `<div class="tySel">${p ? `<div class="tyBig">${sprite("ty" + p, "wave")}</div><div class="tyNm">${esc(Pix.TY_COL[p - 1][0])}</div>` : `<div class="tySelE">點一隻看看牠～</div>`}</div>
          <div class="tyCats">${Pix.TY_IDS.map((id, i) => `<button class="${p === i + 1 ? "on" : ""}" data-c="${i + 1}">${sprite(id, "normal")}<i>${esc(Pix.TY_COL[i][0])}</i></button>`).join("")}</div>
          <div class="k">只能選一隻，選了就不能換喔</div><button class="btn tyGo" id="tyOk" ${p ? "" : "disabled"}>${st.ask && Date.now() - st.ask < 4000 ? "再按一次確定" : "就是牠！"}</button>`;
        bindX();
        box.querySelectorAll("[data-c]").forEach(b => b.addEventListener("click", () => { st.pick = +b.dataset.c; st.ask = 0; SFX.tap(); draw(); }));
        $("tyOk").addEventListener("click", async () => { if(!st.pick) return;
          if(!st.ask || Date.now() - st.ask > 4000){ st.ask = Date.now(); SFX.tap(); draw(); return; }
          const btn = $("tyOk"); btn.disabled = true; btn.textContent = "送出中…";
          let r = null; try{ r = await B.rpc("ty_pick", { p_c: st.pick, p_dough: st.dough, p_fill: st.fill }); }catch(e){ r = { error: "net" }; }
          if(r && r.ok){ TY.c = +r.c || st.pick; TY.dough = st.dough; TY.fill = st.fill; tyCardRefresh(); reveal(); return; }
          if(r && r.error === "has"){ TY.c = +r.c || TY.c; tyCardRefresh(); toast("你已經選過湯圓小貓了"); mine(); return; }
          if(r && r.error === "closed"){ toast("湯圓活動已經結束了"); TY.on = false; tyCardRefresh(); o.remove(); return; }
          st.ask = 0; toast(r && r.error === "net" ? "網路不太穩，請再按一次" : "沒有成功，請再試一次"); draw(); }); };
      draw(); }
    function reveal(){ const id = "ty" + TY.c;
      box.innerHTML = head("湯圓小貓來了！") + `<div class="tyMine tyRev"><div class="tyBig">${sprite(id, "love")}</div><div class="tyNm">${esc(Pix.TY_COL[TY.c - 1][0])}</div>
        <div class="k">冬至快樂！湯圓小貓會一直留著，隨時可以在「設定 → 我的貓」換上。</div><button class="btn tyGo" id="tyWear2">馬上換上</button><button class="btn sub" data-x>先不要</button></div>`;
      bindX(); SFX.select && SFX.select();
      $("tyWear2").addEventListener("click", async e => { const b = e.currentTarget; b.disabled = true; if(await wearCat(id)){ toast("換上湯圓小貓了！"); stop(); o.remove(); } else b.disabled = false; }); }
    if(TY.c && !tyPrev()) mine(); else step1();
  }
  // ---------- 冬季喵喵（12/25～2/28，update_137，winter.js）：打開就能領，毛色和圍巾自己畫 ----------
  // 後端還沒跑（wt_me 不存在）時 WT.ok = false，畫面上什麼都不顯示
  const WT = { ok:false, on:false, got:false, all:false, v:0, d:"", id:"" };
  const wtCan = () => WT.ok && (WT.got || WT.all);
  async function wtLoad(){ try{ const r = await B.rpc("wt_me"); if(r && typeof r === "object" && "got" in r){
      WT.ok = true; WT.on = !!r.on; WT.got = !!r.got; WT.all = !!r.all; WT.v = +r.v || 0; WT.d = String(r.d || "");
      WT.id = Pix.isWt(r.id) ? r.id : "";
      const d = Winter.decode(WT.d), m = Winter.RE.exec(WT.id); if(d && m) Winter.put(m[1], d); } }catch(e){ WT.ok = false; } return WT; }
  Winter.setLoader(async ids => { try{ return await B.rpc("wt_get", { p_ids: ids }); }catch(e){ return null; } });
  window.addEventListener("wtload", () => { lastHdr = ""; try{ renderHeader(); }catch(e){} if(route === "settings" && $("pk") && !document.querySelector(".wtStudio")) try{ render(); }catch(e){} });
  const wtDefSvg = k => Winter.draw(Winter.DEF, k || "normal");
  function wtCardRefresh(){ const w = $("wtCardW"); if(!w) return;
    if(!WT.ok || !(WT.on || WT.all)){ w.innerHTML = ""; return; }
    const mine = wtCan() && WT.d;
    w.innerHTML = `<button class="box wtCard" id="wtCard"><span class="wtCc">${mine ? sprite(WT.id, "happy") : wtDefSvg("happy")}</span>
      <span class="wtCx"><b>冬季喵喵</b><i>${mine ? "點一下再改改圍巾和毛色" : wtCan() ? "領到了！來畫你的冬季喵喵" : "圍著圍巾、吸著鼻涕的冬天小貓"}</i><small>12/25～2/28 限定・領了一直都能用</small></span></button>`;
    $("wtCard").addEventListener("click", () => { SFX.tap(); wtOpen(); }); }
  // 開 App 時問不到（伺服器忙、網路斷一下）也不能讓卡片一直不見：過一下再問，回到畫面時也再問（12/25）
  let wtTry = 0;
  async function wtBoot(){ await wtLoad(); wtCardRefresh(); if(WT.ok) return;
    if(wtTry < 6) setTimeout(() => wtBoot().catch(() => {}), [3, 8, 20, 45, 90, 180][wtTry++] * 1000); }
  document.addEventListener("visibilitychange", () => { if(!document.hidden && !WT.ok && wtTry >= 6) wtLoad().then(wtCardRefresh).catch(() => {}); });
  async function wtOpen(){
    if(!WT.ok) await wtLoad();
    if(!WT.ok){ toast("冬季喵喵準備中，等一下再來看看～"); return; }
    if(wtCan()) return wtStudio();
    if(!WT.on){ toast("冬季喵喵活動已經結束了"); return; }
    const o = modal(`<div class="wtGift"><div class="wtSnow"></div><div class="wtGBig">${wtDefSvg("happy")}</div>
      <h3>冬季喵喵來了！</h3><p>圍著圍巾、臉頰凍得紅紅的，還一直吸鼻涕。<br>毛色和圍巾都可以自己畫。</p>
      <button class="btn mint" id="wtGet">領取冬季喵喵</button><div class="k">12/25～2/28 打開小窩就能領，領了以後一直都能用。</div></div>`, "wtModal");
    o.querySelector("#wtGet").addEventListener("click", async e => { const b = e.currentTarget; b.disabled = true; SFX.select && SFX.select();
      let r = null; try{ r = await B.rpc("wt_claim"); }catch(err){}
      if(r && r.ok){ WT.got = true; WT.id = Pix.isWt(r.id) ? r.id : WT.id; wtCardRefresh(); o.remove(); toast(`${wtDefSvg("love")} 冬季喵喵送到你的小窩了！`); wtStudio(); return; }
      b.disabled = false; toast(r && r.error === "closed" ? "冬季喵喵活動已經結束了" : "領取沒有成功，請再試一次"); }); }
  // 顏色選單（自己畫的時候用）
  const WT_SW = ["ffffff","f4f1ea","e8e2d8","c9c3bb","8f8a86","4f4b4d","2b2730","000000","fff1df","f6dcc0","f2b06a","d98546","a86a3c","6b4224","3e3434","5a3b2e",
    "ffd6de","f58fb0","e24a4a","b02a3a","ffb37a","f2c23a","fff2b8","cdeedd","3f9a5c","2f6b45","bfe7ff","8fc4e8","4f7fd6","3d4f8f","d4bff0","7a4fd0"];
  function wtColorSheet(cur, done){
    const o = modal(`<div class="wtCs"><h3>選一個顏色</h3><div class="wtCsG">${WT_SW.map(h => `<button data-h="${h}" class="${h === cur ? "on" : ""}" style="background:#${h}" aria-label="#${h}"></button>`).join("")}</div>
      <label class="wtCsMore"><span class="wtCsRb"></span>更多顏色（自己調）<input type="color" value="#${/^[0-9a-f]{6}$/.test(cur || "") ? cur : "ffffff"}"></label><button class="btn sub" id="wtCsX">取消</button></div>`, "wtModal");
    o.querySelectorAll("[data-h]").forEach(b => b.addEventListener("click", () => { o.remove(); done(b.dataset.h); }));
    o.querySelector("input[type=color]").addEventListener("change", e => { const v = String(e.target.value || "").replace("#", "").toLowerCase(); if(/^[0-9a-f]{6}$/.test(v)){ o.remove(); done(v); } });
    o.querySelector("#wtCsX").addEventListener("click", () => o.remove()); }
  function wtStudio(){
    let d = Winter.decode(WT.d) || JSON.parse(JSON.stringify(Winter.DEF)); d = JSON.parse(JSON.stringify(d));
    let tab = "coat", tool = "pen", sel = d.coat[0] || 0, undo = [], busy = false, dirty = false;
    const C = Winter.CELLS, CI = {}; C.forEach(([x, y], i) => CI[x + "," + y] = i);
    const o = document.createElement("div"); o.className = "wtStudio"; document.body.appendChild(o); document.body.classList.add("wtOn");
    const mk = document.createElement("div"); mk.className = "careModal wtMark"; mk.style.display = "none"; document.body.appendChild(mk);   // 開著的時候別的彈窗（禮物、問卷）先不要跳
    const close = () => { o.remove(); mk.remove(); document.body.classList.remove("wtOn"); };
    const push = () => { undo.push(JSON.stringify(d)); if(undo.length > 40) undo.shift(); dirty = true; };
    // 調色盤：用到的顏色才留（最多 16 個）
    function compact(){ const used = new Set(d.coat.concat(d.band, d.tail)); if(used.size === d.pal.length) return;
      const map = {}, pal = []; d.pal.forEach((h, i) => { if(used.has(i) || i === sel){ map[i] = pal.length; pal.push(h); } });
      const m = a => a.map(i => map[i] ?? 0); d.coat = m(d.coat); d.band = m(d.band); d.tail = m(d.tail); sel = map[sel] ?? 0; d.pal = pal; }
    function addColor(h){ let i = d.pal.indexOf(h); if(i >= 0) return i; if(d.pal.length >= Winter.MAXP) compact(); if(d.pal.length >= Winter.MAXP){ toast(`最多 ${Winter.MAXP} 個顏色，先把沒用到的顏色換掉`); return -1; } d.pal.push(h); return d.pal.length - 1; }
    const HTML = () => `<div class="wtTop"><button class="wtX" id="wtClose" aria-label="關閉">✕</button><b>冬季喵喵工作室</b><button class="wtUndo" id="wtUndo">復原</button></div>
      <div class="wtPrev"><div class="wtBig" id="wtBig"></div><div class="wtPoses" id="wtPoses"></div></div>
      <div class="wtTabs">${[["coat","毛色"],["scarf","圍巾"],["style","樣式"]].map(([k, n]) => `<button data-tab="${k}" class="${tab === k ? "on" : ""}">${n}</button>`).join("")}</div>
      <div class="wtBody" id="wtBody"></div>
      <div class="wtFoot"><button class="btn sub" id="wtSave">存起來</button><button class="btn mint" id="wtWear">存起來並換上</button></div>`;
    o.innerHTML = HTML();
    function prev(){ $("wtBig").innerHTML = Winter.draw(d, "normal"); $("wtPoses").innerHTML = ["happy","wave","cry","loaf","curl"].map(k => `<span>${Winter.draw(d, k)}</span>`).join(""); }
    function palHtml(){ return `<div class="wtPal">${d.pal.map((h, i) => `<button data-p="${i}" class="${i === sel ? "on" : ""}" style="background:#${h}" aria-label="顏色 ${i + 1}"></button>`).join("")}<button class="wtAdd" id="wtAdd" aria-label="加一個顏色">＋</button></div>
      <div class="wtTools">${[["pen","筆"],["fill","油漆桶"],["pick","吸管"]].map(([k, n]) => `<button data-tool="${k}" class="${tool === k ? "on" : ""}">${n}</button>`).join("")}<button id="wtRe">換掉這個顏色</button></div>`; }
    // 毛色畫布：坐著的貓，外框、眼睛、鼻子不能畫
    function coatColors(){ const pf = Winter.palFor(d), base = setEyes(sit, "normal"), out = [];
      for(let y = 0; y < base.length; y++){ const row = []; for(let x = 0; x < 21; x++){ const c = base[y][x] || ".", i = CI[x + "," + y];
          if(i !== undefined && "YSDW".includes(c)) row.push("#" + d.pal[d.coat[i]]);
          else if("YSDW".includes(c)){ let xx = x - 1; while(xx >= 0 && CI[xx + "," + y] === undefined) xx--; row.push("#" + d.pal[d.coat[xx >= 0 ? CI[xx + "," + y] : 0]]); }
          else if(c === "B") row.push(pf.R); else row.push(c === "." ? null : pf[c] || null); } out.push(row); } return out; }
    let cv = null, cs = 14, geo = null;
    function body(){ const b = $("wtBody");
      if(tab === "style"){ const ch = (key, opts) => `<div class="wtOpt">${opts.map(([v, n]) => `<button data-o="${key}" data-v="${v}" class="${d.o[key] === v ? "on" : ""}">${n}</button>`).join("")}</div>`;
        b.innerHTML = `<div class="wtSL">圍巾粗細</div>${ch("t", [[0,"細"],[1,"一般"],[2,"厚"]])}<div class="wtSL">垂下來</div>${ch("h", [[0,"沒有"],[1,"左邊"],[2,"右邊"],[3,"兩邊"]])}
          <div class="wtSL">垂下來的長度</div>${ch("l", [[0,"短"],[1,"長"]])}<div class="wtSL">拉高包住嘴巴</div>${ch("m", [[0,"不要"],[1,"包住"]])}
          <div class="k">包住嘴巴的時候看不到鼻水，也不會吸鼻涕喔。</div>`;
        b.querySelectorAll("[data-o]").forEach(x => x.addEventListener("click", () => { SFX.tap(); push(); d.o[x.dataset.o] = +x.dataset.v; body(); prev(); })); return; }
      const coat = tab === "coat";
      b.innerHTML = (coat ? `<div class="wtTpl">${Object.entries(Winter.COATS).map(([k, n]) => `<button data-coat="${k}">${sprite(k, "normal")}<i>${n}</i></button>`).join("")}</div>`
          : `<div class="wtTpl sc">${Winter.SCARVES.map((s, i) => `<button data-sc="${i}"><span style="background:linear-gradient(90deg,#${s[0]} 60%,#${s[1]} 60%)"></span></button>`).join("")}${[["直條",0],["橫條",1],["格子",2]].map(([n, k]) => `<button data-pat="${k}" class="pat">${n}</button>`).join("")}</div>`)
        + palHtml() + `<div class="wtCvW"><canvas id="wtCv"></canvas></div>` + (coat ? `<div class="k">外框、眼睛、鼻子是固定的，其他都可以畫。</div>` : `<div class="k">上面是繞在脖子上的，下面是垂下來的那條。比較淡的格子是目前的樣式用不到的。</div>`);
      cv = $("wtCv"); const maxW = Math.min(330, (window.innerWidth || 360) - 40);
      if(coat){ cs = Math.floor(maxW / 21); geo = { w: 21, h: 20 }; } else { cs = Math.floor(maxW / Winter.BW); geo = { w: Winter.BW, h: Winter.BH + 1 + Winter.TH }; }
      const dpr = window.devicePixelRatio || 1; cv.width = geo.w * cs * dpr; cv.height = geo.h * cs * dpr; cv.style.width = geo.w * cs + "px"; cv.style.height = geo.h * cs + "px";
      paint(); bindTools(); }
    // 圍巾畫布：上面 17×5，下面中間 3×5
    const TX = Math.floor((Winter.BW - Winter.TW) / 2);
    function scarfAt(x, y){ if(y < Winter.BH) return { a: "band", i: y * Winter.BW + x, r: y };
      const ty = y - Winter.BH - 1, tx = x - TX; if(ty >= 0 && ty < Winter.TH && tx >= 0 && tx < Winter.TW) return { a: "tail", i: ty * Winter.TW + tx, r: ty }; return null; }
    function paint(){ if(!cv) return; const g = cv.getContext("2d"), dpr = window.devicePixelRatio || 1; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, geo.w * cs, geo.h * cs);
      if(tab === "coat"){ const cc = coatColors(); cc.forEach((row, y) => row.forEach((c, x) => { if(!c) return; g.fillStyle = c; g.fillRect(x * cs, y * cs, cs, cs);
          if(CI[x + "," + y] === undefined){ g.fillStyle = "rgba(255,255,255,.18)"; g.fillRect(x * cs, y * cs, cs, cs); } })); }
      else { const bandRows = d.o.m ? 5 : [2, 3, 4][d.o.t], tailRows = d.o.l ? 5 : 3;
        for(let y = 0; y < geo.h; y++) for(let x = 0; x < geo.w; x++){ const s = scarfAt(x, y); if(!s) continue; g.fillStyle = "#" + d.pal[d[s.a][s.i]]; g.fillRect(x * cs, y * cs, cs, cs);
          const off = s.a === "band" ? s.r >= bandRows : (s.r >= tailRows || !d.o.h); if(off){ g.fillStyle = "rgba(255,255,255,.62)"; g.fillRect(x * cs, y * cs, cs, cs); } } }
      g.strokeStyle = "rgba(0,0,0,.08)"; g.lineWidth = 1; for(let x = 0; x <= geo.w; x++){ g.beginPath(); g.moveTo(x * cs + .5, 0); g.lineTo(x * cs + .5, geo.h * cs); g.stroke(); }
      for(let y = 0; y <= geo.h; y++){ g.beginPath(); g.moveTo(0, y * cs + .5); g.lineTo(geo.w * cs, y * cs + .5); g.stroke(); } }
    let raf = 0; const later = () => { if(raf) return; raf = requestAnimationFrame(() => { raf = 0; paint(); prev(); }); };
    function cellAt(e){ const r = cv.getBoundingClientRect(); const x = Math.floor((e.clientX - r.left) / (r.width / geo.w)), y = Math.floor((e.clientY - r.top) / (r.height / geo.h));
      if(tab === "coat"){ const i = CI[x + "," + y]; return i === undefined ? null : { a: "coat", i, x, y }; } const s = scarfAt(x, y); return s ? Object.assign(s, { x, y }) : null; }
    function flood(c){ const arr = d[c.a], from = arr[c.i]; if(from === sel) return;
      const key = (x, y) => tab === "coat" ? CI[x + "," + y] : (() => { const s = scarfAt(x, y); return s && s.a === c.a ? s.i : undefined; })();
      const st = [[c.x, c.y]], seen = new Set();
      while(st.length){ const [x, y] = st.pop(), i = key(x, y); if(i === undefined || seen.has(x + "," + y) || arr[i] !== from) continue; seen.add(x + "," + y); arr[i] = sel; st.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); } }
    function bindTools(){ const b = $("wtBody");
      b.querySelectorAll("[data-p]").forEach(x => x.addEventListener("click", () => { sel = +x.dataset.p; b.querySelectorAll("[data-p]").forEach(y => y.classList.toggle("on", y === x)); if(tool === "pick"){ tool = "pen"; body(); } }));
      b.querySelectorAll("[data-tool]").forEach(x => x.addEventListener("click", () => { tool = x.dataset.tool; b.querySelectorAll("[data-tool]").forEach(y => y.classList.toggle("on", y === x)); }));
      $("wtAdd").addEventListener("click", () => wtColorSheet("", h => { const i = addColor(h); if(i < 0) return; sel = i; body(); }));
      $("wtRe").addEventListener("click", () => wtColorSheet(d.pal[sel], h => { if(d.pal.indexOf(h) >= 0 && d.pal.indexOf(h) !== sel){ toast("這個顏色已經有了，直接點它就好"); return; } push(); d.pal[sel] = h; body(); prev(); }));
      b.querySelectorAll("[data-coat]").forEach(x => x.addEventListener("click", () => { SFX.tap(); const t = Winter.coatFrom(x.dataset.coat); push();
        const keep = d.pal.slice(); const map = t.pal.map(h => { let i = keep.indexOf(h); if(i < 0){ keep.push(h); i = keep.length - 1; } return i; });
        d.pal = keep; d.coat = t.cells.map(i => map[i]); compact(); if(d.pal.length > Winter.MAXP){ d = JSON.parse(undo.pop()); toast("顏色太多了，先把沒用到的顏色換掉"); } body(); prev(); }));
      let pat = 0;
      const scApply = (si, pk) => { const s = Winter.SCARVES[si]; push(); const keep = new Set(d.coat);   // 先把圍巾原本的顏色拿掉，再放新的
        d.band = d.band.map(() => d.coat[0]); d.tail = d.tail.map(() => d.coat[0]); compact(); const a = addColor(s[0]), c2 = addColor(s[1]); if(a < 0 || c2 < 0){ d = JSON.parse(undo.pop()); return; }
        const sf = Winter.scarfCells(a, c2, pk); d.band = sf.band; d.tail = sf.tail; compact(); body(); prev(); };
      let lastSc = 0;
      b.querySelectorAll("[data-sc]").forEach(x => x.addEventListener("click", () => { SFX.tap(); lastSc = +x.dataset.sc; scApply(lastSc, pat); }));
      b.querySelectorAll("[data-pat]").forEach(x => x.addEventListener("click", () => { SFX.tap(); pat = +x.dataset.pat;
        const a = d.band[0], c2 = d.band.find(i => i !== a) ?? a; push(); const sf = Winter.scarfCells(a, c2, pat); d.band = sf.band; d.tail = sf.tail; body(); prev(); }));
      let down = false, last = "";
      const act = e => { const c = cellAt(e); if(!c) return; const k = c.a + c.i; if(k === last && tool === "pen") return; last = k;
        if(tool === "pick"){ sel = d[c.a][c.i]; tool = "pen"; body(); return; }
        if(tool === "fill") flood(c); else d[c.a][c.i] = sel; later(); };
      cv.addEventListener("pointerdown", e => { e.preventDefault(); down = true; last = ""; push(); try{ cv.setPointerCapture(e.pointerId); }catch(_){} act(e); });
      cv.addEventListener("pointermove", e => { if(down && tool === "pen") act(e); });
      const up = () => { down = false; }; cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up); }
    function bindTop(){
      $("wtClose").addEventListener("click", () => { if(dirty && !o.dataset.ask){ o.dataset.ask = 1; toast("還沒存喔，再按一次 ✕ 就不存直接離開"); setTimeout(() => { delete o.dataset.ask; }, 3000); return; } close(); });
      $("wtUndo").addEventListener("click", () => { if(!undo.length){ toast("沒有可以復原的了"); return; } d = JSON.parse(undo.pop()); sel = Math.min(sel, d.pal.length - 1); body(); prev(); });
      o.querySelectorAll("[data-tab]").forEach(x => x.addEventListener("click", () => { tab = x.dataset.tab; o.querySelectorAll("[data-tab]").forEach(y => y.classList.toggle("on", y === x)); body(); }));
      const save = async wear => { if(busy) return; busy = true; compact(); const s = Winter.encode(d); let r = null; try{ r = await B.rpc("wt_save", { p_d: s }); }catch(e){} busy = false;
        if(!r || !r.ok){ toast(r && r.error === "slow" ? "存太快了，等兩秒再按一次" : r && r.error === "not_got" ? "還沒領冬季喵喵喔" : "沒有存成功，請再試一次"); return; }
        WT.d = s; WT.v = +r.v || WT.v; if(Pix.isWt(r.id)) WT.id = r.id; { const m = Winter.RE.exec(WT.id); if(m) Winter.put(m[1], JSON.parse(JSON.stringify(d))); } dirty = false; wtCardRefresh();
        if((wear || Pix.isWt(me.cat)) && Pix.isWt(WT.id)){ if(await wearCat(WT.id)) toast(`${sprite(WT.id, "happy")} 換上你的冬季喵喵了！`); } else toast("存好了！");
        if(wear) close(); else if(route === "settings" && $("pk")) render(); };
      $("wtSave").addEventListener("click", () => { SFX.select && SFX.select(); save(false); });
      $("wtWear").addEventListener("click", () => { SFX.select && SFX.select(); save(true); }); }
    bindTop(); body(); prev();
  }
  // ---------- 任務限定「雪之女王喵」（12/9，API 見 docs/quest_cat.md）：每個人自己集滿 8 片雪花就能領，一直都能拿 ----------
  // 後端還沒做（quest_status 不存在或回傳不對）時 QS.on = false，畫面上什麼都不顯示
  const QS = { ok: false, on: false, done: false, got: 0, p: {}, need: {} };
  const QT = [["day","來小窩報到 3 天","每天打開 App 就會自動報到"],["game","玩 3 種不同的遊戲","每種玩 20 秒以上"],["play","玩遊戲 5 次","每次隔 3 分鐘以上才算新的一次"],
    ["note","寫一張記事","記事本 → 記事"],["ledger","記一筆帳","記事本 → 記帳"],["save","存一次錢到撲滿","記事本 → 存錢"],["text","在聊天室傳 10 則訊息","打字傳的訊息"],["sticker","傳一張貼圖","聊天室的貼圖"]];
  function qsSet(r){ if(!r || r.on !== true || !r.p || typeof r.p !== "object" || !r.need || typeof r.need !== "object"){ QS.on = false; return; }
    QS.on = true; QS.p = {}; QS.need = {}; QT.forEach(([k]) => { QS.need[k] = Math.max(1, +r.need[k] || 1); QS.p[k] = Math.max(0, Math.min(QS.need[k], +r.p[k] || 0)); });
    QS.skip = Array.isArray(r.skip) ? r.skip.filter(k => typeof k === "string") : [];
    QS.done = !!r.done || QT.every(([k]) => QS.p[k] >= QS.need[k]); const g = +r.got || 0; QS.got = g >= 1 && g <= 6 ? g : 0; }
  async function qsLoad(){ try{ qsSet(await B.rpc("quest_status")); }catch(e){ QS.on = false; } QS.ok = true; return QS; }
  // 伺服器說不用做的任務（單人小窩沒有聊天室：text／sticker）不顯示
  const QTv = () => QT.filter(([k]) => !(QS.skip || []).includes(k));
  const qsN = () => QTv().filter(([k]) => (QS.p[k] || 0) >= (QS.need[k] || 1)).length;
  const qsSnow = (on, big) => icon("snow", { O: on ? "#5fb4f0" : "#cfc6dc" });
  function qsToastUp(before){ const n = qsN(); if(n <= before) return; SFX.select && SFX.select();
    toast(`<span class="qsToast">${qsSnow(true)}</span> 冬日任務 ${n}/${QTv().length}${QS.done ? "・全部完成！去領雪之女王喵" : ""}`, 3400); }
  const qsLast = {};
  async function questTick(task, ref){
    if(!QS.on || QS.got || !QT.some(([k]) => k === task || (task === "game" && k === "play"))) return;
    const key = task + ":" + (ref || ""); if(Date.now() - (qsLast[key] || 0) < 20000) return; qsLast[key] = Date.now();
    const before = qsN(); let r; try{ r = await B.rpc("quest_tick", { p_task: task, p_ref: String(ref || "").slice(0, 20) }); }catch(e){ return; }
    qsSet(r); qsToastUp(before); qsCardRefresh(); }
  ctx.quest = (task, ref) => questTick(task, ref);
  if(window.__mock) window.__qsDbg = { tick: questTick, QS, load: qsLoad, open: questOpen };   // 只有測試用假後端才有
  // 聊天的訊息、貼圖是伺服器自己算的：傳完過一下再問一次進度
  let qsPokeT = null;
  function qsPoke(){ if(!QS.on || QS.got) return; clearTimeout(qsPokeT); qsPokeT = setTimeout(async () => { const before = qsN(); await qsLoad(); qsToastUp(before); qsCardRefresh(); }, 2500); }
  let qsGameT = null;
  function qsGameStart(g){ clearTimeout(qsGameT); if(!QS.on || QS.got || !g || g.hidden || g.id === "notes") return; qsGameT = setTimeout(() => { if(curGame === g && !document.hidden) questTick("game", g.id); }, 20000); }
  async function qsBoot(){ await qsLoad(); qsCardRefresh(); if(QS.on && !QS.got) questTick("day"); }
  // 首頁第 1 頁的任務卡（還沒領之前才顯示）
  const qsPrev = () => (isAdmin || !!window.__mock) && store.get("mw_qsPrev") === "1";   // 站長預覽任務卡（設定 → 其他）
  function qsCardRefresh(){ const w = $("qsCardW"); if(!w) return;
    if(!QS.on || (QS.got && !qsPrev())){ w.innerHTML = ""; return; }
    const n = qsN(), all = QS.done;
    w.innerHTML = `<button class="box qsCard ${all ? "ready" : ""}" id="qsCard"><span class="qsCc ${all ? "" : "lock"}">${sprite("qn1", "happy")}</span>
      <span class="qsCx"><b>冬日任務</b><i>${all ? "8 片雪花都集滿了，快來領！" : "集滿 8 片雪花，拿限定「雪之女王喵」"}</i>
      <span class="qsDots">${QTv().map(([k]) => `<em class="${(QS.p[k] || 0) >= (QS.need[k] || 1) ? "on" : ""}">${qsSnow((QS.p[k] || 0) >= (QS.need[k] || 1))}</em>`).join("")}<small>${n}/${QTv().length}</small></span></span></button>`;
    $("qsCard").addEventListener("click", () => { SFX.tap(); questOpen(); }); }
  async function questOpen(){
    if(document.querySelector(".qsModal")) return;
    const o = modal(`<div class="qsBox"><div class="qsLoad">${qsSnow(true)}<span>讀取中…</span></div></div>`, "qsModal");
    await qsLoad(); if(!o.isConnected) return;
    if(!QS.on){ o.remove(); toast("任務卡準備中，過幾天再來看看～"); return; }
    qsCardRefresh(); qsPaint(o);
  }
  function qsPaint(o){
    const n = qsN(), all = QS.done, box = o.querySelector(".cmBox"), QG = qsPrev() ? 0 : QS.got;   // 站長預覽：當作還沒領，看一般人看到的樣子
    box.innerHTML = `<div class="qsBox"><button class="qsX" aria-label="關閉">×</button>
      <div class="qsHd"><span class="qsCat ${QG || all ? "" : "lock"}">${sprite(QG ? "qn" + QG : "qn1", "happy")}</span>
        <div class="qsHt"><span class="qsTag">任務限定</span><b>雪之女王喵</b><i>冰晶皇冠、金邊披風，身邊會一閃一閃的高級小貓</i></div></div>
      <div class="qsBar"><i style="width:${Math.round(n / QTv().length * 100)}%"></i><span>${n} / ${QTv().length} 片雪花</span></div>
      <div class="qsList">${QTv().map(([k, t, h]) => { const v = QS.p[k] || 0, nd = QS.need[k] || 1, ok = v >= nd;
        return `<div class="qsT ${ok ? "ok" : ""}"><span class="qsF">${qsSnow(ok)}</span><span class="qsTx"><b>${t}</b><i>${h}</i></span><span class="qsN">${ok ? icon("check", { G: "#5fb4f0" }) : `${v}/${nd}`}</span></div>`; }).join("")}</div>
      ${QG ? `<div class="qsGot">已經領到了！到「設定 → 我的貓」可以換 6 種顏色</div>` : `<button class="btn qsGo" id="qsGo" ${all ? "" : "disabled"}>${all ? "領取雪之女王喵" : `還差 ${QTv().length - n} 片雪花`}</button>`}
      <div class="qsTip">每個人自己集，單人小窩也能拿・一直都能領</div></div>`;
    box.querySelector(".qsX").addEventListener("click", () => o.remove());
    const go = box.querySelector("#qsGo"); if(go) go.addEventListener("click", () => { if(!QS.done) return; SFX.select && SFX.select(); qsPick(o); });
  }
  // 領取：先挑要先換上的顏色（之後 6 種都能換）
  function qsPick(o){
    let pick = 1; const box = o.querySelector(".cmBox");
    const draw = () => { box.innerHTML = `<div class="qsBox"><button class="qsX" aria-label="關閉">×</button><h3 class="qsH3">挑一個顏色</h3><p class="qsP">先換上你最喜歡的顏色，之後在「設定 → 我的貓」6 種都能換</p>
      <div class="qsCols">${Pix.QN_IDS.map((id, i) => `<button class="${pick === i + 1 ? "on" : ""}" data-qc="${i + 1}"><span>${sprite(id, "happy")}</span><i>${Pix.QN_COL[i][0]}</i></button>`).join("")}</div>
      <button class="btn qsGo" id="qsOk">就是這個顏色！</button><button class="btn sub" id="qsBackB" style="width:100%;margin-top:8px">◀ 回任務卡</button></div>`;
      box.querySelector(".qsX").addEventListener("click", () => o.remove());
      box.querySelectorAll("[data-qc]").forEach(b => b.addEventListener("click", () => { pick = +b.dataset.qc; SFX.tap(); draw(); }));
      box.querySelector("#qsBackB").addEventListener("click", () => { SFX.tap(); qsPaint(o); });
      box.querySelector("#qsOk").addEventListener("click", async e => { const b = e.currentTarget; b.disabled = true;
        let r; try{ r = await B.rpc("quest_claim", { p_color: pick }); }catch(err){ r = null; }
        if(!r || !r.ok){ b.disabled = false; toast(r && r.error === "not_done" ? "還有任務沒完成喔" : "領取失敗，請再試一次"); if(r && r.error === "not_done"){ await qsLoad(); qsPaint(o); } return; }
        const c = +r.color >= 1 && +r.color <= 6 ? +r.color : pick; QS.got = c; o.remove(); qsCardRefresh(); qsReveal(c); }); };
    draw();
  }
  // 開箱：大雪花轉一轉、碎掉、女王喵登場
  function qsReveal(c){
    const id = "qn" + c, ov = document.createElement("div"); ov.className = "qsRev";
    ov.innerHTML = `<div class="qsRvFlake">${qsSnow(true)}</div><div class="qsRvFlash"></div>
      <div class="qsRvCat"><span>${sprite(id, "wave")}</span></div><div class="qsRvSp">${Array.from({ length: 12 }, (_, i) => `<i style="--a:${i * 30}deg;--d:${(i % 3) * .12}s"></i>`).join("")}</div>
      <div class="qsRvTx"><small>任務限定</small><b>${esc(CNAME[id] || "雪之女王喵")}</b><span>來到你的小窩了！</span>
        <button class="btn qsGo" id="qsWear">馬上換上</button><button class="btn sub" id="qsLater">之後再說（設定 → 我的貓）</button></div>`;
    document.body.appendChild(ov); SFX.level && setTimeout(() => SFX.level(), 1300);
    const close = () => { ov.classList.add("out"); setTimeout(() => ov.remove(), 260); if(route === "settings") render(); };
    ov.querySelector("#qsWear").addEventListener("click", async () => { SFX.select && SFX.select(); if(!(await wearCat(id))) return; toast(`${sprite(id, "happy")} 換上「${esc(CNAME[id] || "")}」了！`); close(); });
    ov.querySelector("#qsLater").addEventListener("click", () => { SFX.tap(); close(); });
  }
  let pcShown = false;
  // 開過但還沒看到開箱結果（例如開到一半關掉 app）：下次再演一次，顏色還是同一個
  const pcSeen = () => +(store.get("mw_pcSeen") || 0);
  const pcNeed = () => PC.ok && !PC.all && (!PC.col || pcSeen() !== PC.col);
  function pcGiftOpen(force){
    if(!window.PoorCat || !(force ? (PC.ok && !PC.all) : pcNeed()) || (pcShown && !force) || document.querySelector(".pcGift")) return;
    pcShown = true;
    PoorCat.gift({
      title: "站長給你的小禮物",
      sfx: { tap: () => SFX.tap(), boom: () => SFX.boom && SFX.boom(), level: () => SFX.level && SFX.level(), meow: () => SFX.meow && SFX.meow() },
      open: async () => { const r = await B.rpc("poorcat_open"); if(r && r.all){ PC.all = true; return 1; } const c = r && +r.col; if(c){ PC.col = c; } return c; },
      wear: async id => { if(!(await wearCat(id))) return; toast(`${sprite(id,"happy")} 換上「${esc(CNAME[id]||"")}」了！`); if(route === "settings") render(); },
      onLater: () => {},
      onReveal: c => store.set("mw_pcSeen", String(c)),
      onClose: () => { if(route === "settings") render(); },
    });
  }
  // 女僕貓禮物（update_121）：站長送給 3 人以上家人小窩的女僕貓；maid_me 沒有（後端還沒跑）就當沒有
  const MDG = { ok:false, gift:false, vip:false, ld:false };   // vip：VIP 小窩（update_127），全部限定貓都能選
  async function mdgLoad(){ try{ const r = await B.rpc("maid_me"); MDG.ok = !!(r && r.ok); MDG.gift = !!(r && r.gift); MDG.vip = !!(r && r.vip); }catch(e){ MDG.ok = false; MDG.gift = false; MDG.vip = false; } MDG.ld = true; return MDG; }
  async function maybeMaidGift(){
    await mdgLoad(); if(!MDG.gift || isAdmin || store.get("mw_mdGift") === "1") return;
    for(let i = 0; i < 600; i++){ if(onNest() && !document.querySelector(".careModal, .pcGift, .lockOv, .mwTour") && !document.hidden) break; await new Promise(r => setTimeout(r, 1000)); }
    if(route !== "home") return;
    store.set("mw_mdGift", "1");
    const cats = Pix.MD_IDS.map(c => `<span class="mdgC">${sprite(c, "happy")}</span>`).join("");
    const o = modal(`<div class="mdgT">${icon("gift")}站長送給全家的禮物</div><div class="mdgRow">${cats}</div>
      <div class="mdgM">之前 3 個人以上的家人小窩不能玩默契大考驗，小魚乾少拿了很多，對不起！<br>站長親手設計的<b>女僕貓</b>送給你們全家，5 種花色都能換～</div>
      <button class="btn" id="mdgWear" style="width:100%">馬上換上</button><button class="btn sub" id="mdgOk" style="width:100%;margin-top:8px">謝謝站長！</button>`, "careModal mdgModal");
    o.querySelector("#mdgOk").addEventListener("click", () => o.remove());
    o.querySelector("#mdgWear").addEventListener("click", async () => { o.remove(); const c = { orange:"md1", white:"md2", calico:"md3", gray:"md4", black:"md5" }[me.cat] || "md1"; if(await wearCat(c)) toast(`${sprite(c,"happy")} 換上「${esc(CNAME[c]||"")}」了！`); });
  }
  async function maybePcGift(){
    await pcLoad(); if(!pcNeed()) return;
    // 等到在小窩首頁、沒有其他彈窗時才跳出來（玩遊戲、聊天到一半不會被打斷）
    for(let i = 0; i < 600; i++){ if(onNest() && !document.querySelector(".careModal, .pcGift, .lockOv, .mwTour") && !document.hidden) break; await new Promise(r => setTimeout(r, 1000)); }
    if(onNest()) pcGiftOpen(false);
  }
  // 斷線喵（off，11/30）：伺服器很卡的時候站長送大家的貓，每個人第一次看到跳一次小動畫（mw_offSeen）
  async function maybeOffGift(){
    if(store.get("mw_offSeen") === "1") return;
    for(let i = 0; i < 600; i++){ if(onNest() && !document.querySelector(".careModal, .pcGift, .lockOv, .mwTour") && !document.hidden) break; await new Promise(r => setTimeout(r, 1000)); }
    if(route !== "home" || store.get("mw_offSeen") === "1") return;
    offGiftOpen();
  }
  function offGiftOpen(){
    store.set("mw_offSeen", "1");
    const o = modal(`<div class="offGift"><div class="ogScr"><div class="ogBar"><i></i></div><div class="ogTxt" id="ogT">連線中…</div><div class="ogCat">${sprite("off", "normal")}</div></div>
      <h3>斷線喵來報到！</h3><p>小窩最近卡卡的，站長送大家一隻<b>斷線喵</b> 🐾<br>連不上的時候，就讓牠陪你等一下吧～</p>
      <button class="btn" id="ogWear" style="width:100%">馬上換上斷線喵</button><button class="btn sub" id="ogLater" style="width:100%;margin-top:8px">之後再說（設定 → 我的貓）</button></div>`, "offGiftM");
    const T = o.querySelector("#ogT"), C = o.querySelector(".ogCat"), steps = [[900, "連線中…", "normal"], [1900, "連線失敗 ✕", "surprised"], [2900, "再試一次…", "normal"], [3900, "還是連不上…", "cry"], [5000, "算了，先睡一下 💤", "sleep"], [6400, "斷線喵 來了！", "happy"]];
    steps.forEach(([t, txt, f]) => setTimeout(() => { if(!o.isConnected) return; T.textContent = txt; C.innerHTML = sprite("off", f); C.classList.remove("hop"); void C.offsetWidth; C.classList.add("hop"); if(f === "happy"){ SFX.level && SFX.level(); o.querySelector(".offGift").classList.add("done"); } else SFX.tap(); }, t));
    o.querySelector("#ogWear").addEventListener("click", async () => { SFX.select(); o.remove(); if(!(await wearCat("off"))) return; toast(`${sprite("off", "happy")} 換上斷線喵了！`); });
    o.querySelector("#ogLater").addEventListener("click", () => { SFX.tap(); o.remove(); });
  }
  // 換貓：伺服器沒存到（網路斷、沒有資格）就改回原本的貓，不然自己手機一種顏色、別人看到另一種（12/15 月的女王喵）
  async function wearCat(c){ const old = me.cat; me.cat = c; store.set("mw_cat", c);
    let ok = true; try{ await B.updateMe({ cat: c }); }catch(e){ ok = false; }
    if(!ok){ me.cat = old; store.set("mw_cat", old); toast("換貓沒有成功，請再試一次"); }
    B.track({ name: me.name, cat: me.cat }); lastHdr = ""; renderHeader(); return ok; }
  // 開 App 時：手機記的貓跟伺服器不一樣（以前換貓沒存到）→ 先把手機的送上去，伺服器不收就改回伺服器的
  async function catSync(sv){
    if(!sv || !me.cat || me.cat === sv) return;
    try{ await B.updateMe({ cat: me.cat }); }
    catch(e){ const m = String(e && (e.message || e) || ""); if(/fetch|network|timeout|Failed/i.test(m)) return;   // 網路問題：下次再試
      me.cat = sv; store.set("mw_cat", sv); }
    B.track({ name: me.name, cat: me.cat }); lastHdr = ""; renderHeader(); }
  function giftHtml(n){
    if(!n.gift) return "";
    const live = Date.now() < (GIFT_END[n.gift]||0) || GIFT.has.has(n.gift);
    if(!live) return "";
    return `<div class="svGift nwGift" data-gk="${esc(n.gift)}">${sprite(n.gift,"wave")}<div><b>限定「${esc(CNAME[n.gift]||"")}」送給你！</b><small class="nwGs">正在送到你的小窩…</small></div></div><button class="btn sub nwWear hidden" data-wear="${esc(n.gift)}" style="width:100%;margin:-4px 0 4px">馬上換上</button>`;
  }
  function newsHtml(n, isNew){ return `<div class="nwItem${isNew ? " nwNew" : ""}">${isNew ? `<span class="nwNewT">NEW</span>` : ""}<div class="nwHd"><span class="nwI">${icon(n.icon||"star")}</span><b>${esc(n.title)}</b><i>${esc(n.date||"")}</i></div><ul>${n.items.map(t=>`<li>${esc(t)}</li>`).join("")}</ul>${giftHtml(n)}</div>`; }
  function newsGifts(o){
    o.querySelectorAll(".nwGift").forEach(async box=>{
      const k = box.dataset.gk, ok = await giftClaim(k), sm = box.querySelector(".nwGs"), w = o.querySelector(`[data-wear="${k}"]`);
      if(sm) sm.textContent = ok ? (me.cat===k ? "已經換上囉～晚安喵" : "已經放進「設定 → 我的貓」，隨時可以換上") : ok === false ? "這份禮物領取時間已經結束了" : "網路不太穩，下次打開小窩會自動補送給你～";
      if(w && ok && me.cat!==k){ w.classList.remove("hidden"); w.addEventListener("click", async ()=>{ SFX.select(); w.disabled = true; if(!(await wearCat(k))){ w.disabled = false; return; } w.textContent = "換好了！"; if(sm) sm.textContent = "已經換上囉～晚安喵"; toast(`${sprite(k,"wave")} 換上${CNAME[k]}了！`); }); }
    });
  }
  function showNews(all){
    const log = newsLog(); if(!log.length) return;
    const seen = new Set(newsSeen()||[]);
    const fresh = all ? log : log.filter(n=>!seen.has(n.id));
    if(!fresh.length) return;
    const shown = all ? fresh : fresh.slice(0, 3), more = fresh.length - shown.length;
    const o = modal(`<div class="nwTop">${sprite(me.cat||"orange","wave")}<div><h3>${all ? "📢 更新紀錄" : "🆕 喵的小窩更新了！"}</h3><div class="k" style="margin:0">${all ? "最新的在最上面" : "這次多了這些新東西～"}</div></div></div>
      <div class="nwList">${shown.map(n => newsHtml(n, all && !seen.has(n.id))).join("")}</div>
      ${more>0 ? `<button class="btn sub" id="nwAll" style="width:100%;margin-bottom:8px">還有 ${more} 則，看全部</button>` : ""}
      <button class="btn" id="nwOk" style="width:100%">${all ? "關閉" : "知道了 💗"}</button>`, "newsModal");
    markNews(); newsDot(); SFX.select(); newsGifts(o);
    o.querySelector("#nwOk").addEventListener("click", ()=>o.remove());
    const a = o.querySelector("#nwAll"); if(a) a.addEventListener("click", ()=>{ o.remove(); showNews(true); });
  }
  // 12/23 站長：更新不再跳視窗，只在「設定」和「更新紀錄」上放紅點，點進去看過就消失
  const newsUnseen = () => { const sn = newsSeen(); if(sn === null) return 0; const seen = new Set(sn); return newsLog().filter(n => !seen.has(n.id)).length; };
  function newsDot(){
    const on = newsUnseen() > 0;
    [document.querySelector('#nav [data-go="settings"]'), document.getElementById("bNews"), document.querySelector('.setHd[data-t="其他"]')].forEach(el => {
      if(!el) return; let d = el.querySelector(":scope > .nDot");
      if(on && !d){ d = document.createElement("i"); d.className = "nDot"; el.appendChild(d); }
      if(!on && d) d.remove();
    });
    // 12/24 站長：設定裡紅點找不到 → 設定頁最上面放一條「有新的更新」，點了直接打開更新紀錄
    const v = document.getElementById("view"), ban = document.getElementById("nwBan");
    if(on && route === "settings" && v && !ban){ const n = newsUnseen(), b = document.createElement("button"); b.className = "box nwBan"; b.id = "nwBan";
      b.innerHTML = `<span class="nwBanI">${icon("bell")}</span><span class="nwBanT"><b>有 ${n} 則新的更新</b><small>點這裡看看多了什麼</small></span><em>▶</em><i class="nDot"></i>`;
      b.addEventListener("click", () => { SFX.tap(); showNews(true); }); v.prepend(b); }
    if(ban && (!on || route !== "settings")) ban.remove();
  }
  function maybeNews(justCreated){
    if(newsSeen()===null){ markNews(); newsDot(); return; }   // 新加入（或手機紀錄被清掉）：全部當作看過，不要一次冒一堆紅點
    giftRetry();
    newsDot();
  }
  // ---- mood ----
  function moodPicker(){
    const cur = moodOf(me.uid);
    const o = modal(`<h3>你現在的心情是？</h3><div class="mdGrid">${MOODS.map(m=>`<button data-m="${m[0]}" class="${cur&&cur[0]===m[0]?"on":""}"><span>${sprite(me.cat||"orange", m[3])}</span>${m[2]} ${m[1]}</button>`).join("")}</div><div class="k">對方會在首頁和頂端看到你的貓咪表情</div>`);
    o.querySelectorAll("[data-m]").forEach(b=>b.addEventListener("click", async ()=>{
      const m = b.dataset.m; o.remove(); SFX.select();
      await update("mood", st=>{ st = st || {}; st.moods = st.moods || {}; st.moods[me.uid] = { m, at: Date.now() }; return st; });
      const md = MOOD_BY[m];
      if(["sad","angry","hug","tired"].includes(m)){ const pp = partner(); if(pp){ try{ const row = await B.send(`${me.name} 現在的心情：${md[2]} ${md[1]}`, "game", me.name, me.cat); addMessage(row); }catch(e){} } }
      toast(`${sprite(me.cat||"orange", md[3])} 心情設定成「${md[1]}」`);
    }));
  }
  // ---- truce flag ----
  function trucePicker(){
    const t = truce();
    if(t){ const mine = t.by===me.uid;
      const o = modal(`<h3>🏳️ 休戰中</h3><p>${mine?"你":esc(nameOf(t.by))} 想冷靜一下，還剩 <b>${fmtLeft(t.until-Date.now())}</b></p>${mine?`<button class="btn" id="tcEnd">我好了，提早結束</button>`:`<p class="k">先讓 ta 冷靜一下，時間到會提醒你們 💗</p>`}<button class="btn sub" id="tcClose" style="width:100%;margin-top:8px">關閉</button>`);
      o.querySelector("#tcClose").addEventListener("click", ()=>o.remove());
      const e = o.querySelector("#tcEnd"); if(e) e.addEventListener("click", async ()=>{ o.remove(); await endTruce(true); });
      return; }
    const o = modal(`<h3>🏳️ 舉起休戰旗</h3><p>想先冷靜一下嗎？選一段時間，對方會知道你<b>會回來</b>，不是不理 ta。</p>
      <div class="tcGrid">${[10,20,30,60].map(m=>`<button data-min="${m}">${m} 分鐘</button>`).join("")}</div><div class="k">時間到的時候，兩邊都會收到提醒</div>`);
    o.querySelectorAll("[data-min]").forEach(b=>b.addEventListener("click", async ()=>{
      const min = +b.dataset.min; o.remove(); SFX.select();
      await update("mood", st=>{ st = st || {}; st.truce = { by: me.uid, until: Date.now()+min*60000, min, done:false }; return st; });
      try{ const row = await B.send(`🏳️ ${me.name} 想先冷靜 ${min} 分鐘，等等一定回來找你 💗`, "truce", me.name, me.cat); addMessage(row); }catch(e){}
    }));
  }
  async function endTruce(early){
    const ok = await update("mood", st=>{ if(!st || !st.truce || st.truce.done) return undefined; st.truce.done = true; return st; });
    if(ok){ try{ const row = await B.send(early ? `🏳️ ${me.name} 冷靜好了，想跟你聊聊 💗` : "🏳️ 冷靜時間到了，可以聊聊了嗎？💗", "game", me.name, me.cat); addMessage(row); }catch(e){} }
  }
  function truceBar(){
    const t = truce(); if(!t) return "";
    const mine = t.by===me.uid;
    return `<div class="truceBar" data-truce>🏳️ <span>${mine?"你正在冷靜":esc(nameOf(t.by))+" 想先冷靜一下"}</span><b class="tLeft">${fmtLeft(t.until-Date.now())}</b></div>`;
  }
  function tickTruce(){
    if(Date.now()%20000 < 1000) refreshStatus(false);
    const t = truce();
    document.querySelectorAll("[data-truce] .tLeft").forEach(e=>e.textContent = t ? fmtLeft(t.until-Date.now()) : "");
    if(t && Date.now() >= t.until) endTruce(false);
  }
  // ---- letters ----
  function letterWriter(){
    const p = partner(); if(!p) return;
    let text = "";
    const o = modal(`<div class="ltPaper"><div class="ltTo">給 ${esc(p.name)}：</div><div class="ltWrap"><textarea class="ltBody" id="ltBody" placeholder="想說的話，寫在這裡…"></textarea></div><div class="ltFrom">—— ${esc(me.name)}</div></div>
      <div class="ltBtns"><button class="btn sub" id="ltCancel">取消</button><button class="btn" id="ltSend">💌 寄出</button></div>`, "letter");
    const fld = caretField(o.querySelector("#ltBody"), 800);
    fld.el.addEventListener("input", ()=>{ text = fld.value; });
    // 鍵盤跟聊天室一樣貼在螢幕最下面；設定成手機鍵盤的人就用手機鍵盤
    const kbx = dockKeyboard(fld, { enterLabel:"換行", onEnter: () => fld.insert("\n") });
    setTimeout(() => kbx.open(), 60);
    o.querySelector("#ltCancel").addEventListener("click", ()=>{ kbx.close(); o.remove(); });
    o.querySelector("#ltSend").addEventListener("click", async ()=>{
      if(kbx.composing()) kbx.flush();
      const t = text.trim(); if(!t){ toast("先寫點什麼吧"); return; }
      kbx.close(); o.remove();
      try{ const row = await B.send("💌 寫了一封信給你", "letter", me.name, me.cat, t); addMessage(row); SFX.send(); toast(`${sprite(me.cat||"orange","love")} 信寄出去了！`); }catch(e){ toast("寄信失敗，請再試一次"); }
    });
  }
  // ---- 定時訊息：寫好、選時間，時間到伺服器自動用自己的名字傳出去（送出前只有自己看得到）----
  const WD = ["日","一","二","三","四","五","六"];
  const schWhen = d => { const h = d.getHours(), part = h < 5 ? "凌晨" : h < 11 ? "早上" : h < 13 ? "中午" : h < 18 ? "下午" : "晚上";
    const today = new Date(); today.setHours(0,0,0,0); const dd = new Date(d); dd.setHours(0,0,0,0); const diff = Math.round((dd - today)/864e5);
    const day = diff === 0 ? "今天" : diff === 1 ? "明天" : diff === 2 ? "後天" : `${d.getMonth()+1}/${d.getDate()}（${WD[d.getDay()]}）`;
    return `${day} ${part} ${h}:${String(d.getMinutes()).padStart(2,"0")}`; };
  const SCH_ERR = { too_soon:"時間要選 1 分鐘以後喔", too_late:"最多只能排一年內的訊息", too_many:"已經排了 30 則了，等它們送出或取消一些再排",
    no_partner:"小窩裡還沒有其他人", empty:"先寫點什麼吧", too_long:"訊息太長了（最多 500 字）", not_member:"請重新整理再試一次" };
  async function schedWriter(){
    if(!others().length) return;
    const to = others().length > 1 ? "大家" : esc(partner() ? partner().name : "對方");
    const pad = n => String(n).padStart(2,"0"), ymd = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`, hm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    let when = new Date(Date.now() + 36e5); when.setMinutes(Math.ceil(when.getMinutes()/5)*5, 0, 0);
    const maxD = new Date(Date.now() + 365*864e5);
    const o = modal(`<div class="scHd"><span class="scHi">${icon("hourglass")}</span><b>定時訊息</b><button class="scX" id="scX">關閉</button></div>
      <p class="scK">寫好訊息、選好時間，時間到會自動傳給${to}。<br>送出前只有你看得到，可以隨時取消。</p>
      <div class="scList" id="scList"><div class="scEmpty">讀取中…</div></div>
      <div class="scNew">
        <div class="scLbl">要說的話</div>
        <div class="scTxtW"><textarea id="scBody" class="scTxt" placeholder="點這裡打字…" maxlength="500" inputmode="none"></textarea><span class="scCnt" id="scCnt">0/500</span></div>
        <div class="scLbl">什麼時候傳</div>
        <div class="scQ"><button data-q="1h">1 小時後</button><button data-q="tn">今晚 22:00</button><button data-q="m8">明天早上 8:00</button><button data-q="m0">明天 0:00</button></div>
        <div class="scWhen"><input type="date" id="scD" min="${ymd(new Date())}" max="${ymd(maxD)}"><input type="time" id="scT"></div>
        <div class="scPrev" id="scPrev"></div>
        <button class="btn scGo" id="scGo">排好了</button>
      </div>`, "schedM");
    const $o = id => o.querySelector("#"+id), dI = $o("scD"), tI = $o("scT");
    const fld = caretField($o("scBody"), 500);
    const cnt = () => { $o("scCnt").textContent = `${fld.value.length}/500`; };
    fld.el.addEventListener("input", cnt);
    // 鍵盤貼在螢幕最下面（設定成手機鍵盤的人就用手機鍵盤）；點時間的地方會先收起鍵盤
    const kbx = dockKeyboard(fld, { enterLabel:"換行", onEnter: () => { fld.insert("\n"); cnt(); } });
    const showKb = on => { if(on) kbx.open(); else { if(kbx.composing()) kbx.flush(); kbx.close(); } };
    o.querySelector(".scQ").addEventListener("click", () => showKb(false));
    [dI, tI].forEach(x => x.addEventListener("focus", () => showKb(false)));
    const setWhen = d => { when = d; dI.value = ymd(d); tI.value = hm(d); paintPrev(); };
    const paintPrev = () => { const ok = when && when - Date.now() > 55e3 && when <= maxD;
      $o("scPrev").innerHTML = !when ? "請選日期和時間" : ok ? `會在 <b>${schWhen(when)}</b> 傳出` : when <= Date.now() + 55e3 ? `<span class="bad">這個時間已經過了，選晚一點</span>` : `<span class="bad">最多只能排一年內</span>`;
      o.querySelectorAll(".scQ button").forEach(b => b.classList.remove("on")); };
    const readWhen = () => { if(!dI.value || !tI.value){ when = null; paintPrev(); return; } const [y,mo,da] = dI.value.split("-").map(Number), [h,mi] = tI.value.split(":").map(Number); when = new Date(y, mo-1, da, h, mi, 0, 0); paintPrev(); };
    dI.addEventListener("change", readWhen); tI.addEventListener("change", readWhen); tI.addEventListener("input", readWhen);
    o.querySelectorAll(".scQ button").forEach(b => b.addEventListener("click", () => { const n = new Date(); let d;
      if(b.dataset.q === "1h"){ d = new Date(Date.now() + 36e5); d.setSeconds(0, 0); }
      else if(b.dataset.q === "tn"){ d = new Date(n); d.setHours(22, 0, 0, 0); if(d - n < 6e4) d.setDate(d.getDate() + 1); }
      else if(b.dataset.q === "m8"){ d = new Date(n); d.setDate(d.getDate() + 1); d.setHours(8, 0, 0, 0); }
      else { d = new Date(n); d.setDate(d.getDate() + 1); d.setHours(0, 0, 0, 0); }
      SFX.tap(); setWhen(d); b.classList.add("on"); }));
    setWhen(when);
    async function paintList(){
      const L = $o("scList"); if(!L) return; let rows = [];
      try{ rows = await B.rpc("sched_list", {}) || []; }catch(e){ L.innerHTML = `<div class="scEmpty">讀不到排好的訊息（網路或伺服器還沒更新）</div>`; return; }
      L.innerHTML = rows.length ? `<div class="scLbl">排好、還沒送出的（${rows.length}）</div>` + rows.map(r => `<div class="scIt"><div class="scItT">${icon("hourglass")}<b>${schWhen(new Date(r.at))}</b></div><div class="scItB">${esc(r.body)}</div><button class="scCx" data-cx="${r.id}">取消</button></div>`).join("")
        : `<div class="scEmpty">還沒有排好的訊息</div>`;
      L.querySelectorAll("[data-cx]").forEach(b => b.addEventListener("click", async () => {
        if(!b._sure){ b._sure = 1; b.textContent = "確定取消？"; b.classList.add("sure"); setTimeout(() => { if(b.isConnected){ b._sure = 0; b.textContent = "取消"; b.classList.remove("sure"); } }, 3000); return; }
        try{ await B.rpc("sched_cancel", { p_id: +b.dataset.cx }); toast("取消了"); }catch(e){ toast("取消失敗，請再試一次"); } paintList(); }));
    }
    paintList();
    $o("scX").addEventListener("click", () => { kbx.close(); o.remove(); });
    let busy = false;
    $o("scGo").addEventListener("click", async () => {
      if(busy) return; if(kbx.composing()) kbx.flush();
      const t = fld.value.trim(); if(!t){ toast("先寫點什麼吧"); return; }
      readWhen(); if(!when){ toast("請選日期和時間"); return; }
      if(when - Date.now() < 55e3){ toast(SCH_ERR.too_soon); return; } if(when > maxD){ toast(SCH_ERR.too_late); return; }
      busy = true;
      try{ await B.rpc("sched_add", { p_body: t, p_at: when.toISOString() }); SFX.send(); toast(`${sprite(me.cat||"orange","love")} 排好了！${schWhen(when)} 會傳出去`);
        fld.value = ""; cnt(); showKb(false); paintList(); }
      catch(e){ const k = Object.keys(SCH_ERR).find(k => String(e && e.message || e).includes(k)); toast(k ? SCH_ERR[k] : "排程失敗，請再試一次"); }
      busy = false;
    });
  }
  const openedLetters = new Set(JSON.parse(store.get("mw_letters")||"[]"));
  function openLetter(m){
    openedLetters.add(m.id); store.set("mw_letters", JSON.stringify([...openedLetters].slice(-300)));
    const from = m.sender===me.uid ? "你" : esc(m.name||nameOf(m.sender)), to = m.sender===me.uid ? esc(partner()?partner().name:"") : esc(me.name);
    const o = document.createElement("div"); o.className = "ltOpen";
    o.innerHTML = `<div class="env"><div class="envBack"></div><div class="ltPaper inEnv"><div class="ltTo">給 ${to}：</div><div class="ltBody">${esc(m.media||"").replace(/\n/g,"<br>")}</div><div class="ltFrom">—— ${from}</div></div><div class="envFront"></div><div class="envFlap"></div><div class="envSeal">💗</div></div><div class="k" style="color:#fff;margin-top:14px">點一下關閉</div>`;
    document.body.appendChild(o);
    const flap = o.querySelector(".envFlap"), paper = o.querySelector(".inEnv"), seal = o.querySelector(".envSeal");
    seal.animate([{transform:"translate(-50%,-50%) scale(1)"},{transform:"translate(-50%,-50%) scale(1.4)",opacity:1},{transform:"translate(-50%,-50%) scale(0)",opacity:0}],{duration:400,fill:"forwards"});
    flap.animate([{transform:"rotateX(0)"},{transform:"rotateX(180deg)"}],{duration:500,delay:300,fill:"forwards",easing:"ease-in-out"});
    paper.animate([{transform:"translateY(0)"},{transform:"translateY(-62%)"}],{duration:600,delay:750,fill:"forwards",easing:"ease-out"});
    setTimeout(()=>{ paper.classList.add("up"); SFX.heart(); }, 1350);
    SFX.select();
    o.addEventListener("click", ()=>{ o.animate([{opacity:1},{opacity:0}],{duration:250}).onfinish=()=>o.remove(); drawList(false); });
  }
  // ---- make up ----
  async function askMakeup(){
    const p = partner(); if(!p) return;
    let completed = false, count = 0;
    const ok = await update("mood", st=>{
      st = st || {}; st.makeup = st.makeup || { count:0, req:{} }; st.makeup.req = st.makeup.req || {};
      const theirs = st.makeup.req[p.user_id];
      if(theirs && Date.now()-theirs < 864e5){
        st.makeup.count = (+st.makeup.count||0)+1; st.makeup.req = {}; st.makeup.last = { at: Date.now(), n: st.makeup.count };
        if(st.truce) st.truce.done = true;
        st.moods = st.moods || {}; for(const u of [me.uid, p.user_id]) st.moods[u] = { m:"love", at: Date.now() };
        completed = true; count = st.makeup.count;
      } else {
        if(st.makeup.req[me.uid] && Date.now()-st.makeup.req[me.uid] < 864e5) return undefined;
        st.makeup.req[me.uid] = Date.now();
      }
      return st;
    });
    if(!ok){ toast("已經跟 ta 說想和好了，等 ta 回應 🥺"); return; }
    try{
      const row = completed ? await B.send(`🤝 我們和好了！這是第 ${count} 次一起和好 💗`, "game", me.name, me.cat)
                            : await B.send("想跟你和好 🤝", "makeup", me.name, me.cat);
      addMessage(row);
    }catch(e){}
    if(!completed) toast(`${sprite(me.cat||"orange","cry")} 已經跟 ${esc(p.name)} 說了，等 ta 按下和好`);
  }
  async function cancelMakeup(){
    const ok = await update("mood", st=>{ if(!st || !st.makeup || !st.makeup.req || !st.makeup.req[me.uid]) return undefined; delete st.makeup.req[me.uid]; return st; });
    if(ok) toast(`${sprite(me.cat||"orange","normal")} 已經取消和好請求`);
  }
  let shownMakeup = null;
  function playHug(n){
    n = +n || 1;   // 存檔裡的數字放進畫面前先轉成數字（12/25 安全檢查）
    const p = partner(); if(!p) return;
    const o = document.createElement("div"); o.className = "loveFx hugFx";
    o.innerHTML = `<div class="lfBg"></div><div class="lfStage"><div class="lfCat l" id="hgL">${sprite(me.cat||"orange","cry")}</div><div class="lfCat r" id="hgR">${sprite(p.cat,"cry")}</div>
      <div class="lfKiss hidden" id="hgTxt">抱抱～</div><div class="lfBig hidden" id="hgBig">🤝</div></div><div class="lfTxt">和好了！第 ${n} 次一起和好 💗</div>`;
    document.body.appendChild(o);
    const L=o.querySelector("#hgL"), R=o.querySelector("#hgR");
    L.animate([{transform:"translateX(0)"},{transform:"translateX(118%)"}],{duration:1200,easing:"steps(8,end)",fill:"forwards"});
    R.animate([{transform:"translateX(0)"},{transform:"translateX(-118%)"}],{duration:1200,easing:"steps(8,end)",fill:"forwards"});
    setTimeout(()=>{ L.innerHTML=sprite(me.cat||"orange","love"); R.innerHTML=sprite(p.cat,"love"); const t=o.querySelector("#hgTxt"); t.classList.remove("hidden"); t.animate([{transform:"translate(-50%,0) scale(.3)",opacity:0},{transform:"translate(-50%,-20px) scale(1.2)",opacity:1}],{duration:400,fill:"forwards"}); SFX.level(); burst(); haptic(); }, 1250);
    setTimeout(()=>{ const b=o.querySelector("#hgBig"); b.classList.remove("hidden"); b.animate([{transform:"translate(-50%,-50%) scale(0)"},{transform:"translate(-50%,-50%) scale(1.3)",offset:.6},{transform:"translate(-50%,-50%) scale(1)"}],{duration:500,fill:"forwards"}); }, 1800);
    const close=()=>{ o.animate([{opacity:1},{opacity:0}],{duration:300}).onfinish=()=>o.remove(); };
    o.addEventListener("click", close); setTimeout(close, 4200);
  }
  // ---- status board (上班中 / 開會中 …) ----
  const STATUSES = [["free","有空","🟢"],["work","上班中","💼"],["meeting","開會中","🗣️"],["drive","開車中","🚗"],["busy","忙碌中","⏳"],["eat","吃飯中","🍙"],["bath","洗澡中","🛁"],["sleep","睡覺中","🌙"],["out","出門中","🚶"],["game","打遊戲","🎮"]];
  const STATUS_BY = Object.fromEntries(STATUSES.map(x=>[x[0],x]));
  const GRACE = 3*3600e3;
  // returns {def, until, over} or null when nothing worth showing
  function statusOf(uid){
    const s = moodSt && moodSt.status && moodSt.status[uid]; if(!s || !STATUS_BY[s.s]) return null;
    const now = Date.now(), def = STATUS_BY[s.s];
    if(s.s==="free") return now - s.at < GRACE ? { def, until:null, over:false } : null;
    const end = s.until || (s.at + 12*3600e3);
    if(now > end + (s.until ? GRACE : 0)) return null;
    return { def, until: s.until||null, over: !!s.until && now > s.until };
  }
  const isBusy = uid => { const x = statusOf(uid); return !!x && x.def[0]!=="free"; };
  function fmtUntil(t){
    const d = new Date(t), now = new Date(), tm = hhmm(t);
    if(d.toDateString()===now.toDateString()) return tm;
    const tmr = new Date(now); tmr.setDate(now.getDate()+1);
    return (d.toDateString()===tmr.toDateString() ? "明天 " : `${d.getMonth()+1}/${d.getDate()} `) + tm;
  }
  const statusLine = x => !x ? "" : x.def[0]==="free" ? "現在有空" : x.until ? (x.over ? `說 ${fmtUntil(x.until)} 有空・快好了？` : `大概 ${fmtUntil(x.until)} 有空`) : "還不確定幾點有空";
  function statusCard(){
    const p = partner(); if(!p) return "";
    const mine = statusOf(me.uid), theirs = statusOf(p.user_id), busy = mine && mine.def[0]!=="free";
    const tile = (x, name, who) => `<span class="stEm">${x?x.def[2]:"🐾"}</span><span class="stTx"><b>${esc(name)}${x?`・${x.def[1]}`:""}</b><i>${x?statusLine(x):who==="me"?"點我設定狀態":"還沒設定狀態"}</i></span>`;
    return `<div class="box statBox" id="statBox">
      <div class="careHd">📋 狀態牌</div>
      <div class="stTiles"><button class="stT" id="stMe">${tile(mine, me.name||"我", "me")}</button><div class="stT them ${theirs&&theirs.def[0]!=="free"?"busy":""}">${tile(theirs, p.name, "them")}</div></div>
      ${theirs && theirs.def[0]!=="free" ? `<button class="btn sub stStars" id="stStars">⭐ ${esc(p.name)} 在忙，去摺星星等 ta</button>` : ""}
      ${busy ? `<div class="stAct">${mine.over?`<span>已經過了你說的時間，忙完了嗎？</span>`:""}<button class="btn mint" id="stDone">🟢 我忙完了</button>${mine.over?`<button class="btn sub" id="stMore">還在忙 +1 小時</button>`:""}</div>` : ""}
    </div>`;
  }
  function bindStatus(root){
    const q = id => root.querySelector("#"+id);
    if(q("stMe")) q("stMe").addEventListener("click", statusPicker);
    if(q("stDone")) q("stDone").addEventListener("click", ()=>setStatus("free", null));
    if(q("stStars")) q("stStars").addEventListener("click", ()=>{ SFX.tap(); go("game-stars"); });
    if(q("stMore")) q("stMore").addEventListener("click", ()=>{ const cur = moodSt.status[me.uid]; setStatus(cur.s, Date.now()+3600e3, true); });
  }
  function busyBar(){
    const p = partner(); if(!p) return ""; const x = statusOf(p.user_id);
    if(!x || x.def[0]==="free") return "";
    return `<div class="busyBar">${x.def[2]} <span>${esc(p.name)} ${x.def[1]}，${statusLine(x)}<br><small>訊息可能會晚點回喔</small></span></div>`;
  }
  let statusKey = "";
  function refreshStatus(force){
    const p = partner();
    const k = JSON.stringify([statusOf(me.uid), p && statusOf(p.user_id)]);
    if(!force && k===statusKey) return; statusKey = k;
    if(onNest()){ const c=$("statBox"); if(c){ const tmp=document.createElement("div"); tmp.innerHTML=statusCard(); if(tmp.firstChild){ c.replaceWith(tmp.firstChild); bindStatus(document); } } } refreshTiles();
    document.querySelectorAll(".chatTruce").forEach(e=>e.innerHTML = truceBar()+busyBar());
    lastHdr = ""; renderHeader();
  }
  function statusPicker(){
    const cur = statusOf(me.uid);
    const o = modal(`<h3>你現在在做什麼？</h3><div class="stGrid">${STATUSES.map(x=>`<button data-s="${x[0]}" class="${cur&&cur.def[0]===x[0]?"on":""} ${x[0]==="free"?"free":""}"><span>${x[2]}</span>${x[1]}</button>`).join("")}</div><div class="k">對方會在大廳、聊天室上面看到你的狀態</div>`);
    o.querySelectorAll("[data-s]").forEach(b=>b.addEventListener("click", ()=>{
      const sid = b.dataset.s; SFX.select();
      if(sid==="free"){ o.remove(); setStatus("free", null); return; }
      untilPicker(o, sid);
    }));
  }
  function untilPicker(o, sid){
    const def = STATUS_BY[sid], now = new Date();
    const at = (h,m) => { const d = new Date(now); d.setHours(h,m,0,0); if(d <= now) d.setDate(d.getDate()+1); return d.getTime(); };
    const opts = [["不確定", null],["30 分鐘", Date.now()+30*60e3],["1 小時", Date.now()+3600e3],["2 小時", Date.now()+2*3600e3],["3 小時", Date.now()+3*3600e3]];
    if(sid==="work") opts.push(["到 18:00", at(18,0)]);
    if(sid==="sleep") opts.push(["到早上 8:00", at(8,0)]);
    const def0 = new Date(Date.now()+3600e3);
    o.querySelector(".cmBox").innerHTML = `<h3>${def[2]} ${def[1]}・大概什麼時候有空？</h3>
      <div class="tcGrid">${opts.map((x,i)=>`<button data-u="${i}">${x[0]}</button>`).join("")}</div>
      <div class="stTime"><span>或指定時間</span><input type="time" id="stT" value="${hhmm(def0)}"><button class="btn" id="stTOk">好</button></div>
      <div class="k">時間到之後，你這邊會問你忙完了沒</div>`;
    o.querySelectorAll("[data-u]").forEach(b=>b.addEventListener("click", ()=>{ o.remove(); setStatus(sid, opts[+b.dataset.u][1]); }));
    o.querySelector("#stTOk").addEventListener("click", ()=>{
      const v = o.querySelector("#stT").value; if(!/^\d\d:\d\d$/.test(v)) return;
      o.remove(); setStatus(sid, at(+v.slice(0,2), +v.slice(3)));
    });
  }
  async function setStatus(sid, until, quiet){
    const was = isBusy(me.uid);
    const ok = await update("mood", st=>{ st = st || {}; st.status = st.status || {}; st.status[me.uid] = { s: sid, until: until||null, at: Date.now() }; return st; });
    if(!ok) return;
    const def = STATUS_BY[sid], p = partner();
    if(sid==="free"){
      toast(`${sprite(me.cat||"orange","happy")} 狀態改成「有空」`);
      if(was && p){ try{ const row = await B.send(`🟢 ${me.name} 忙完了，現在有空！`, "status", me.name, me.cat); addMessage(row); }catch(e){} }
    } else {
      toast(`${sprite(me.cat||"orange","normal")} 狀態改成「${def[1]}」`);
      if(p && !quiet){ try{ const row = await B.send(`${def[2]} ${me.name} ${def[1]}，${until?`大概 ${fmtUntil(until)} 有空`:"晚點回你"}`, "status", me.name, me.cat); addMessage(row); }catch(e){} }
    }
  }
  // ---------- home quick tiles (狀態 / 打卡 / 心情 / 養貓) ----------
  function homeTiles(){
    const p = partner();
    // 單人小窩、或另一半還沒加入：只放記事、養貓（這兩個一個人也能用；以前還沒人加入時整排都不見，閨蜜模式等人時找不到記事本）
    if(isSolo() || !p){ const P = window.PetLogic, pet = P && stateCache.pet ? P.norm(stateCache.pet.state) : null, cats = (pet && pet.cats) || [];
      const T = [["notes", notesIc(), "記事", notesSub(), notesDue()],
        ["pet", `<span class="tI cat">${cats.length ? sprite(cats[0].color, P.mood(cats[0]).face) : sprite("white","curl",{soft:true})}</span>`, "養貓", !P ? "" : !cats.length ? "去領養" : "看看牠", false]];
      return T.map(([k,ic,name,sub,dot])=>`<button class="hTile ${dot?"alert":""}" data-tile="${k}">${ic}<b>${name}</b><i>${esc(sub)}</i></button>`).join(""); }
    const ps = statusOf(p.user_id), pm = moodOf(p.user_id), mk = (moodSt && moodSt.makeup) || {};
    const slot = greetSlot(), dst = stateCache.daily && stateCache.daily.state, dk = dayKeyOf(), dx = (dst && dst.days && dst.days[dk] && slot && dst.days[dk][slot]) || {};
    const n = streak(dst, slot || "m"), needGreet = !!slot && !dx[me.uid];
    const P = window.PetLogic, pet = P && stateCache.pet ? P.norm(stateCache.pet.state) : null, cats = (pet && pet.cats) || [];
    const hungry = cats.filter(c=>P.mood(c).hungry);
    const theirReq = mk.req && mk.req[p.user_id] && Date.now()-mk.req[p.user_id] < 864e5;
    const careAlert = !!(truce() || theirReq || (pm && ["angry","sad","hug"].includes(pm[0])));
    const T = [
      ["status", `<span class="tI">${icon("board")}</span>`, "狀態", ps && ps.def[0]!=="free" ? ps.def[2]+ps.def[1] : "看 ta 在幹嘛", ps && ps.def[0]!=="free"],
      ["daily", `<span class="tI">${icon(slot==="n"?"moon":"sun")}</span>`, "打卡", needGreet ? (slot==="m"?"說早安":"說晚安") : n ? `🔥${n} 天` : "晚點再來", needGreet],
      ["care", `<span class="tI cat">${sprite(p.cat, pm?pm[3]:"normal")}</span>`, "心情", truce() ? "休戰中" : theirReq ? "想和好" : pm ? pm[1] : "心情小站", careAlert],
      ["notes", notesIc(), "記事", notesSub(), notesDue()],
      ["pet", `<span class="tI cat">${cats.length ? sprite(cats[0].color, P.mood(cats[0]).face) : sprite("white","curl",{soft:true})}</span>`, "養貓", !P ? "" : !cats.length ? "去領養" : hungry.length ? "肚子餓了" : cats.map(c=>c.name).join("・"), (P && !cats.length) || hungry.length>0],
    ];
    return T.map(([k,ic,name,sub,dot])=>`<button class="hTile ${dot?"alert":""}" data-tile="${k}">${ic}<b>${name}</b><i>${esc(sub)}</i>${dot?`<span class="tSpark a">${icon("spark",{O:"#ffd36b"})}</span><span class="tSpark b">${icon("spark",{O:"#ffffff"})}</span>`:""}</button>`).join("");
  }
  // 記事本多了記帳、存錢（12/9）：還沒點進去看過的人，小格子掛 NEW、圖示多一枚金幣（到 12/23）
  function mnNew(){ try{ return !localStorage.getItem("mw_mnSeen") && Date.now() < new Date("2026-12-23T00:00:00+08:00").getTime(); }catch(e){ return false; } }
  function notesIc(){ const coin = window.Money ? `<span class="tCoin">${Money.icon("coin")}</span>` : "";
    return `<span class="tI tNote">${icon("memo",{W:"#fffaf0"})}${coin}</span>${mnNew() ? `<span class="tNew">NEW</span>` : ""}`; }
  function notesList(){ const n = stateCache.notes && stateCache.notes.state; return (n && n.list) || []; }
  function notesDue(){ return notesList().some(n => n.rem && !n.done && n.rem.at <= Date.now()); }
  function notesSub(){ const L = notesList(); if(notesDue()) return "時間到了！"; const up = L.filter(n => n.rem && !n.done && n.rem.at > Date.now()).sort((a,b)=>a.rem.at-b.rem.at)[0];
    if(up){ const d = new Date(up.rem.at); return `⏰ ${d.toDateString()===new Date().toDateString() ? "" : (d.getMonth()+1)+"/"+d.getDate()+" "}${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`; }
    return mnNew() ? "記帳存錢" : L.length ? `${L.length} 則` : "寫點什麼"; }
  function bindTiles(){ const h = $("hTiles"); if(!h) return; h.querySelectorAll("[data-tile]").forEach(b=>b.addEventListener("click", ()=>openTile(b.dataset.tile))); }
  function refreshTiles(){ const h = $("hTiles"); if(!h || route!=="home") return; h.innerHTML = homeTiles(); bindTiles(); }
  function openTile(k){
    SFX.tap();
    if(k==="pet"){ go("game-pet"); return; }
    if(k==="notes"){ go("game-notes"); return; }
    const html = k==="status" ? statusCard() : k==="daily" ? dailyCard() : careCard();
    const o = document.createElement("div"); o.className = "hSheet";
    o.innerHTML = `<div class="hsIn"><button class="hsX">收起 ▾</button>${html}</div>`;
    document.body.appendChild(o);
    o.querySelector(".hsIn").animate([{transform:"translateY(100%)"},{transform:"none"}],{duration:220,easing:"ease-out"});
    const close = ()=>{ const a = o.querySelector(".hsIn").animate([{transform:"none"},{transform:"translateY(100%)"}],{duration:180,easing:"ease-in"}); a.onfinish = ()=>o.remove(); };
    o.addEventListener("click", e=>{ if(e.target===o) close(); });
    o.querySelector(".hsX").addEventListener("click", close);
    if(k==="status") bindStatus(o); else if(k==="daily") bindDaily(o); else bindCare(o);
  }
  // ---- home box helper ----
  function refreshHomeBox(id, html, bind){
    refreshTiles(); const c=$(id); if(!c) return;
    const tmp=document.createElement("div"); tmp.innerHTML=html(); if(tmp.firstElementChild){ c.replaceWith(tmp.firstElementChild); if(bind) bind(document); }
  }
  // ---- our cat (strip on home; the room itself lives in games/pet.js) ----
  function petStrip(){
    const P = window.PetLogic; if(!P || !partner()) return "";
    const ps = stateCache.pet && P.norm(stateCache.pet.state);
    if(!ps || !ps.cats.length) return `<button class="box petStrip" id="petGo"><span class="psCat">${sprite("white","curl",{soft:true})}</span><span class="psTx"><b>領養一隻我們的貓 🐾</b><i>兩個人一起餵牠、陪牠長大</i></span><span class="psGo">▶</span></button>`;
    const cs = ps.cats, hungry = cs.filter(c=>P.mood(c).hungry), lo = Math.min(...cs.map(c=>P.fullness(c)));
    const text = hungry.length ? `${hungry.map(c=>esc(c.name)).join("、")} 肚子餓了～` : cs.length>1 ? "兩隻在家裡玩得很開心 💗" : esc(P.mood(cs[0]).text) + "・可以再養一隻喔";
    return `<button class="box petStrip ${hungry.length?"hungry":""}" id="petGo"><span class="psCats">${cs.map(c=>`<span class="psCat">${sprite(c.color, P.mood(c).face)}</span>`).join("")}</span><span class="psTx"><b>${cs.map(c=>esc(c.name)).join(" & ")}</b><i>${text}</i><span class="pbBar"><i class="${lo<15?"low":lo<40?"mid":""}" style="width:${lo}%"></i></span></span><span class="psGo">▶</span></button>`;
  }
  // ---- 早安 / 晚安 check-in ----
  const dayKeyOf = t => { const d = new Date((t||Date.now()) - 4*3600e3); return d.getFullYear()+"-"+(d.getMonth()+1)+"-"+d.getDate(); };
  const prevDay = k => { const [y,m,d] = k.split("-").map(Number); const x = new Date(y, m-1, d-1, 12); return x.getFullYear()+"-"+(x.getMonth()+1)+"-"+x.getDate(); };
  function greetSlot(){ const h = new Date().getHours(); return h>=4 && h<16 ? "m" : "n"; }   // 早安 4:00～15:59、晚安 16:00～隔天 3:59（11/27 起沒有空檔）
  const SLOT = { m:["☀️","早安"], n:["🌙","晚安"] };
  // 打卡時間說明（12/15 使用者問幾點算早安／晚安）：現在這段會亮起來
  const dyWhen = slot => `<div class="dyWhen">${[["m","早上 4:00～下午 3:59"],["n","下午 4:00～凌晨 3:59"]].map(([k,t]) => `<span class="${slot===k?"on":""}"><b>${SLOT[k][0]} ${SLOT[k][1]}${slot===k?"<em>現在</em>":""}</b><i>${t}</i></span>`).join("")}</div>`;
  // 家人模式：全家一起打卡（那天已經在小窩的家人都說了才算一天）；情侶／閨蜜／兄弟照舊是兩個人
  const kNum = k => k.split("-").reduce((t,v)=>t*100+ +v, 0);
  function famGreeters(k){ const all = [{ user_id: me.uid, name: me.name, cat: me.cat }].concat(others());
    return all.filter(m => m.user_id === me.uid || !m.created_at || kNum(dayKeyOf(new Date(m.created_at).getTime())) <= kNum(k)); }
  function dayDone(st, k, slot){ const x = st && st.days && st.days[k] && st.days[k][slot];
    if(isFam()){ const ps = famGreeters(k); return !!(x && ps.length >= 2 && ps.every(m => x[m.user_id])); }
    const p = partner(); return !!(x && p && x[me.uid] && x[p.user_id]); }
  function streak(st, slot){
    let k = dayKeyOf(), n = 0;
    if(!dayDone(st, k, slot)) k = prevDay(k);
    while(dayDone(st, k, slot) && n < 400){ n++; k = prevDay(k); }
    return n;
  }
  function dailyCard(){
    const p = partner(); if(!p) return "";
    const st = stateCache.daily && stateCache.daily.state, k = dayKeyOf(), slot = greetSlot();
    const row = sl => {
      const n = streak(st, sl), best = st && st.best && st.best[sl] || 0, x = (st && st.days && st.days[k] && st.days[k][sl]) || {};
      const broke = n===0 && best>0;
      return `<div class="dyRow ${broke?"broke":""}"><span class="dyIc">${broke?sprite(me.cat||"orange","cry"):SLOT[sl][0]}</span><span class="dyTx"><b>${SLOT[sl][1]}${n?` 連續 🔥${n} 天`:broke?"・斷掉了…今天重新開始吧":"・還沒開始"}</b><i>你 ${x[me.uid]?"✔":"—"}・${esc(p.name)} ${x[p.user_id]?"✔":"—"}${best?`・最高 ${best} 天`:""}</i></span></div>`;
    };
    if(isFam()) return famDailyCard(st, k, slot);
    let btn;
    if(!slot) btn = `<button class="btn sub" disabled>晚上 7 點後可以說晚安 🌙</button>`;
    else { const x = (st && st.days && st.days[k] && st.days[k][slot]) || {};
      btn = x[me.uid] ? `<button class="btn sub" disabled>${SLOT[slot][0]} 你今天說過${SLOT[slot][1]}了${x[p.user_id]?" 💗":"，等 ta"}</button>`
                      : `<button class="btn" id="dyBtn">${SLOT[slot][0]} 跟 ${esc(p.name)} 說${SLOT[slot][1]}</button>`; }
    return `<div class="box daily" id="dailyBox"><div class="careHd">📅 早安晚安打卡<span>兩個人都說了才算一天 · 每次 +2 🐟</span></div>${row("m")}${row("n")}${dyWhen(slot)}${btn}</div>`;
  }
  function famDailyCard(st, k, slot){
    const ps = famGreeters(k), x = (st && st.days && st.days[k] && st.days[k][slot]) || {}, said = ps.filter(m => x[m.user_id]).length;
    const row = sl => { const n = streak(st, sl), best = st && st.best && st.best[sl] || 0, broke = n===0 && best>0;
      return `<div class="dyRow ${broke?"broke":""}"><span class="dyIc">${broke?sprite(me.cat||"orange","cry"):SLOT[sl][0]}</span><span class="dyTx"><b>全家${SLOT[sl][1]}${n?` 連續 🔥${n} 天`:broke?"・斷掉了…今天重新開始吧":"・還沒開始"}</b>${best?`<i>最高紀錄 ${best} 天</i>`:""}</span></div>`; };
    const cats = `<div class="dyFam">${ps.map(m => { const ok = !!x[m.user_id], mine = m.user_id === me.uid;
      return `<span class="dyF ${ok?"ok":""}">${sprite(m.cat || "orange", ok ? (slot==="n" ? "sleep" : "happy") : "normal")}<b>${esc(mine ? "我" : m.name)}</b><i>${ok ? "✔" : "…"}</i></span>`; }).join("")}</div>`;
    const btn = x[me.uid] ? `<button class="btn sub" disabled>${SLOT[slot][0]} 你今天說過${SLOT[slot][1]}了${said >= ps.length ? " 💗" : `，還差 ${ps.length - said} 人`}</button>`
                          : `<button class="btn" id="dyBtn">${SLOT[slot][0]} 跟全家說${SLOT[slot][1]}</button>`;
    return `<div class="box daily" id="dailyBox"><div class="careHd">📅 全家早安晚安打卡<span>全家都說了才算一天 · 現在 ${said} / ${ps.length} 人</span></div>${row("m")}${row("n")}${cats}${dyWhen(slot)}${btn}</div>`;
  }
  function bindDaily(root){ const b = root.querySelector("#dyBtn"); if(b) b.addEventListener("click", sayGreet); }
  async function sayGreet(){
    const slot = greetSlot(), p = partner(); if(!slot || !p) return;
    const k = dayKeyOf(); let completed = false;
    const ns = await update("daily", st=>{
      st = st || { days:{}, done:0, best:{} }; st.days = st.days||{}; st.best = st.best||{};
      const d = st.days[k] = st.days[k] || {}, x = d[slot] = d[slot] || {};
      if(x[me.uid]) return undefined;
      x[me.uid] = Date.now(); completed = isFam() ? famGreeters(k).length >= 2 && famGreeters(k).every(m => x[m.user_id]) : !!x[p.user_id];
      if(completed){ st.done = (st.done||0)+1; }
      const kn = q => q.split("-").reduce((t,v)=>t*100+ +v, 0); const keys = Object.keys(st.days).sort((a,b)=>kn(b)-kn(a)); for(const old of keys.slice(60)) delete st.days[old];
      return st;
    });
    if(!ns) return;
    const n = streak(ns, slot);
    if(completed && n > ((ns.best||{})[slot]||0)){ await update("daily", st=>{ if(!st) return undefined; st.best = st.best||{}; if(n <= (st.best[slot]||0)) return undefined; st.best[slot] = n; return st; }); }
    SFX.select();
    const [ic, word] = SLOT[slot];
    const fam = isFam(), left = fam ? famGreeters(k).filter(m => !(ns.days[k][slot]||{})[m.user_id]).length : 0;
    const body = completed ? (fam ? `${ic} ${me.name} 也說${word}了！全家都到齊，${word}連續 🔥${n} 天` : `${ic} ${me.name} 也說${word}了！${word}連續 🔥${n} 天・小魚乾 +2 🐟`)
      : `${ic} ${me.name} 說${word}！${slot==="m"?"今天也要加油喔":"好好睡喔"} 💗${fam && left ? `（還差 ${left} 人）` : ""}`;
    try{ const row = await B.send(body, "greet", me.name, me.cat); addMessage(row); }catch(e){}
    if(completed){ SFX.level(); burst(); toast(fam ? `${sprite(me.cat||"orange","love")} 全家都說${word}了！連續 ${n} 天` : `${sprite(me.cat||"orange","love")} ${word}連續 ${n} 天！我們的貓多了 2 條小魚乾`, 3500); }
    else toast(fam ? `${sprite(me.cat||"orange", slot==="m"?"wave":"sleep")} 已經跟全家說${word}，還差 ${left} 人就算一天` : `${sprite(me.cat||"orange", slot==="m"?"wave":"sleep")} 已經跟 ${esc(p.name)} 說${word}，等 ta 也說就算一天`);
  }
  function onMood(st){
    const prev = moodSt; moodSt = st;
    const mk = st && st.makeup && st.makeup.last;
    if(mk && shownMakeup!==null && mk.n !== shownMakeup) playHug(mk.n);
    if(mk) shownMakeup = mk.n; else if(shownMakeup===null) shownMakeup = 0;
    lastHdr = ""; renderHeader();
    if(onNest()){ const c=$("care"); if(c){ const tmp=document.createElement("div"); tmp.innerHTML=careCard(); c.replaceWith(tmp.firstChild); bindCare(document); } refreshTiles(); const tb=$("truceHome"); if(tb) tb.innerHTML = truceBar(); }
    document.querySelectorAll(".chatTruce").forEach(e=>e.innerHTML = truceBar()+busyBar());
    refreshStatus(true);
    if(chatVisible()) drawList(false);
  }



  // ---------- custom pixel caret for the chat box ----------
  const CARETS = [["ear","貓耳"],["paw","貓掌"],["heart","愛心"],["fish","小魚"],["bar","經典"]];
  // 游標樣式：換的時候畫面上已經有的游標也馬上換（經典＝用手機原本的直線游標）
  function caretLook(c){ const style = store.get("mw_caret") || "ear", txt = c._txt;
    c.className = "pxCaret " + style; c.hidden = style === "bar"; if(txt) txt.classList.toggle("pxCaretOn", style !== "bar");
    c.innerHTML = style==="paw" ? `<i class="pcHead">${icon("paw")}</i>` : style==="heart" ? `<i class="pcHead">${icon("heart")}</i>` : style==="fish" ? `<i class="pcHead">${icon("fish")}</i>` : `<i class="pcEar l"></i><i class="pcEar r"></i>`; }
  const caretRefresh = () => document.querySelectorAll(".pxCaret").forEach(caretLook);
  function setupCaret(txt){
    const bar = txt.parentElement; if(!bar || bar._caret) return; bar._caret = true;
    const c = document.createElement("span"); c._txt = txt;
    bar.appendChild(c); caretLook(c);
    const mirror = document.createElement("div"); mirror.className = "pxMirror"; document.body.appendChild(mirror);
    const PROPS = ["boxSizing","width","fontFamily","fontSize","fontWeight","lineHeight","letterSpacing","paddingTop","paddingRight","paddingBottom","paddingLeft","borderTopWidth","borderRightWidth","borderBottomWidth","borderLeftWidth","wordSpacing","textIndent","whiteSpace","wordBreak","overflowWrap"];
    let raf = 0, mW = -1, csC = null;
    const place = () => { raf = 0;
      if(!txt.isConnected){ c.remove(); mirror.remove(); return; }
      const a = txt.selectionStart, b = txt.selectionEnd, focused = document.activeElement===txt;
      const kbOpen = $("kbd") && !$("kbd").classList.contains("hidden");
      if(!(focused || kbOpen) || a==null || a!==b){ c.style.display = "none"; return; }
      /* 樣式只在框框寬度變了才重新複製（以前每打一個字都整份複製 → 每個字都要重算樣式，打字會卡） */
      const cw = txt.clientWidth;
      if(cw !== mW || !csC){ const cs0 = getComputedStyle(txt); PROPS.forEach(k=>mirror.style[k] = cs0[k]); mW = cw;
        csC = { bl: parseFloat(cs0.borderLeftWidth)||0, br: parseFloat(cs0.borderRightWidth)||0, bt: parseFloat(cs0.borderTopWidth)||0, lh: parseFloat(cs0.lineHeight) || parseFloat(cs0.fontSize)*1.3 };
        mirror.style.borderStyle = "solid"; mirror.style.borderColor = "transparent";   // 沒有這行時框線寬度不算，鏡像比框框寬 4px，換行位置不一樣 → 游標跑到前一個字
        mirror.style.whiteSpace = "pre-wrap"; mirror.style.overflowWrap = "break-word"; mirror.style.width = cw + csC.bl + csC.br + "px"; }
      const cs = { borderLeftWidth: csC.bl, borderTopWidth: csC.bt, lineHeight: csC.lh, fontSize: csC.lh };
      mirror.textContent = txt.value.slice(0, a); const mk = document.createElement("span"); mk.textContent = "​"; mirror.appendChild(mk);
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize)*1.3;
      const x = txt.offsetLeft + parseFloat(cs.borderLeftWidth) + mk.offsetLeft - txt.scrollLeft, y = txt.offsetTop + parseFloat(cs.borderTopWidth) + mk.offsetTop - txt.scrollTop;
      if(y < txt.offsetTop - 2 || y > txt.offsetTop + txt.offsetHeight - lh + 2){ c.style.display = "none"; return; }
      c.style.display = "block"; c.style.left = x + "px"; c.style.top = y + "px"; c.style.height = lh + "px";
    };
    const sched = () => { if(!raf) raf = requestAnimationFrame(place); };
    const bump = () => { sched(); c.classList.remove("typing"); requestAnimationFrame(() => c.classList.add("typing")); };   /* 不用 offsetWidth 強迫重排（每打一字都卡一下） */
    document.addEventListener("selectionchange", ()=>{ if(document.activeElement===txt) sched(); });
    ["input","focus","blur","click","keyup","scroll","pointerup"].forEach(ev=>txt.addEventListener(ev, ev==="input"?bump:sched));
    window.addEventListener("resize", sched);
    txt._caretUpdate = bump;
    const iv = setInterval(()=>{ if(!txt.isConnected){ clearInterval(iv); c.remove(); mirror.remove(); return; } sched(); }, 400);
    sched();
  }
  // A real text box that the meow keyboard types into AT THE CARET, like the chat box:
  // tap or drag inside it to move the cursor, select text to replace it, delete in the middle.
  function caretField(input, max){
    if(input._cf) return input._cf;
    input.setAttribute("inputmode", "none"); input.setAttribute("autocomplete", "off"); input.setAttribute("autocorrect", "off"); input.setAttribute("spellcheck", "false");
    if(max) input.maxLength = max;
    const caret = () => { const n = input.value.length; let a = input.selectionStart, b = input.selectionEnd; if(a==null || (document.activeElement!==input && !input._touched)) a = b = n; return [Math.min(a,n), Math.min(b,n)]; };
    const keep = () => { if(document.activeElement!==input){ try{ input.focus({ preventScroll:true }); }catch(e){} } if(input._caretUpdate) input._caretUpdate(); };
    const fire = () => input.dispatchEvent(new Event("input", { bubbles:true }));
    input.addEventListener("pointerdown", ()=>{ input._touched = true; });
    // one-line boxes use the phone's own cursor (always exactly between the letters); multi-line boxes get the cat-ear cursor
    if(input.tagName === "TEXTAREA") setupCaret(input); else input.classList.add("nativeCaret");
    const fld = {
      el: input,
      get value(){ return input.value; },
      set value(v){ input.value = v; input._touched = false; if(input._caretUpdate) input._caretUpdate(); },
      before(){ return input.value.slice(0, caret()[0]); },
      insert(t){ const [a,b] = caret(); if(max){ const room = max - (input.value.length - (b-a)); if(room <= 0) return; t = [...t].slice(0, room).join(""); } input.setRangeText(t, a, b, "end"); keep(); fire(); },
      del(){ const [a,b] = caret(); if(a!==b){ input.setRangeText("", a, b, "end"); keep(); fire(); return; } if(a===0) return;
        const last = [...input.value.slice(0, a)].pop() || ""; input.setRangeText("", a - last.length, a, "end"); keep(); fire(); },
      focus: keep,
    };
    input._cf = fld; return fld;
  }
  ctx.caretField = caretField;
  // The same meow keyboard as the chat, docked at the bottom of the screen, for any caretField:
  // types at the cursor, 常用語, 顏文字, 📱 手機鍵盤 (remembered for every box), 收起.
  let dock = null;
  // 12/19 yh 回報 iPhone 換手機鍵盤要按好幾次：框框本來就在 focus（inputmode none），直接 focus() 不會叫出鍵盤
  // → 拿掉 inputmode 後先 blur 再 focus（同一次點擊裡做，iPhone 才肯打開鍵盤）
  function sysFocus(el){ try{ el.removeAttribute("inputmode"); el.blur(); el.focus(); }catch(e){} }
  function dockKeyboard(fld, o){
    o = o || {};
    const wrap = fld.el.parentElement; if(wrap && getComputedStyle(wrap).position === "static") wrap.style.position = "relative";
    let swap = null;
    const sysMode = () => sysKbOn();
    const showSwap = on => { if(on && !swap){ swap = document.createElement("button"); swap.type = "button"; swap.className = "kbSwap"; swap.title = "打開喵喵鍵盤"; swap.innerHTML = icon("keys");
        swap.addEventListener("click", e => { e.preventDefault(); sysKbSet(false); fld.el.setAttribute("inputmode", "none"); fld.el.blur(); showSwap(false); open(); }); wrap.appendChild(swap); swapAt(); }
      if(!on && swap){ swap.remove(); swap = null; } };
    // 框框外面那層比框框高很多時（例如設定的改名字、記事本），按鈕對齊框框自己；電腦上正在打的那格才顯示
    const swapAt = () => { const e = fld.el; if(!swap || e.closest(".drGuess") || e.offsetParent !== wrap || wrap.offsetHeight < e.offsetHeight * 1.4) return; swap.style.top = (e.offsetTop + (e.offsetHeight > 60 ? e.offsetHeight - 20 : e.offsetHeight / 2)) + "px"; swap.style.right = Math.max(4, wrap.clientWidth - e.offsetLeft - e.offsetWidth + 5) + "px"; };
    if(onPC()){ fld.el.addEventListener("blur", () => setTimeout(() => { if(swap && document.activeElement !== fld.el) swap.style.display = "none"; }, 250)); fld.el.addEventListener("focus", () => { if(swap){ swap.style.display = ""; swapAt(); } }); }
    const applyMode = () => { if(sysMode()){ fld.el.removeAttribute("inputmode"); showSwap(true); } else { fld.el.setAttribute("inputmode", "none"); showSwap(false); } };
    function close(){ if(dock && dock.fld === fld){ dock.host.remove(); dock = null; document.body.classList.remove("dockKb"); document.body.style.removeProperty("--dockH"); if(o.onClose) o.onClose(); } }
    function open(){
      if(sysMode()){ applyMode(); return; }
      if(dock && dock.fld === fld) { fld.focus(); return; }
      if(dock) dock.close();
      const host = document.createElement("div"); host.className = "dockKbHost"; document.body.appendChild(host);
      const kb = IME.mount(host, { dictUrl:"zhuyin.txt", prefs: kbPrefs, settings: kbQuickSettings, haptic: ()=>{ if(kbVib()) haptic(); }, textBefore: ()=>fld.before(), field: ()=>fld.el, mascot: sprite(me.cat||"orange","loaf"),
        anim: ()=>store.get("mw_anim")||"jelly", art: kbArt(), phrases: o.phrases || QK[MI().qk], kaomoji: window.KAOMOJI, enterLabel: o.enterLabel || "完成", startMode: o.startMode, startCaps: o.startCaps,
        commit: t => fld.insert(t), backspace: () => fld.del(), send: () => { if(o.onEnter) o.onEnter(); else close(); },
        hide: () => close(), toSys: () => { sysKbSet(true); close(); applyMode(); sysFocus(fld.el); toast(onPC() ? "改用電腦鍵盤打字了" : "換成手機鍵盤了，想換回來按框框旁邊的 ⌨"); },
        fx: (k) => SFX.kb(k) });
      dock = { host, kb, fld, close };
      // 打字的框被關掉了（例如對話框關了），鍵盤也跟著收起來
      const watch = setInterval(() => { if(!dock || dock.fld !== fld){ clearInterval(watch); return; } if(!fld.el.isConnected){ clearInterval(watch); close(); } }, 400);
      document.body.classList.add("dockKb");
      requestAnimationFrame(() => { document.body.style.setProperty("--dockH", host.offsetHeight + "px"); fld.focus();
        // 框框下面緊接著的按鈕（例如「送出回覆」）也要露出來：外層小區塊放得下就整塊捲上來
        const room = window.innerHeight - host.offsetHeight - 16, par = fld.el.parentElement;
        const tgt = par && par !== document.body && par.querySelector("button") && par.getBoundingClientRect().height <= room ? par : fld.el;
        const r = tgt.getBoundingClientRect(), top = window.innerHeight - host.offsetHeight; if(r.bottom > top - 8) window.scrollBy({ top: Math.min(r.bottom - top + 16, Math.max(0, r.top - 8)), behavior: "smooth" });
        // 框框在會自己捲的視窗裡（例如記事本、對話框）：等一下再看一次，還被鍵盤蓋住就捲到中間
        const hid = e => { const q = e.getBoundingClientRect(); return q.bottom > window.innerHeight - host.offsetHeight - 4 || q.top < 0; };
        setTimeout(() => { if(!fld.el.isConnected || !dock || dock.host !== host) return; if(!hid(tgt)) return;
          const q = tgt.getBoundingClientRect(), d = q.bottom - (window.innerHeight - host.offsetHeight) + 12; window.scrollBy({ top: q.top < 0 ? q.top - 8 : Math.min(d, Math.max(0, q.top - 8)) });
          setTimeout(() => { if(fld.el.isConnected && hid(fld.el)) try{ fld.el.scrollIntoView({ block: "center", behavior: "smooth" }); }catch(e){} }, 120); }, 350); });
    }
    applyMode();
    fld.el.addEventListener("click", () => { if(!sysMode()) open(); });
    fld.el.addEventListener("keydown", e => { if(sysMode() && e.key === "Enter" && !e.isComposing && e.keyCode !== 229 && o.onEnter){ e.preventDefault(); o.onEnter(); } });
    return { open, close, composing: () => !!(dock && dock.fld === fld && dock.kb.composing()), flush: () => { if(dock && dock.fld === fld) dock.kb.flush(); }, isOpen: () => !!(dock && dock.fld === fld) };
  }
  ctx.dockKeyboard = dockKeyboard;
  // 電腦用實體鍵盤打字時，也播喵喵鍵盤的按鍵聲音（跟鍵盤設定裡選的聲音一樣，「關」就不播）
  { let hwAt = 0; document.addEventListener("keydown", e => {
      if(!e.isTrusted || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target; if(!t) return;
      const typing = t.tagName === "TEXTAREA" || t.isContentEditable || (t.tagName === "INPUT" && !/^(range|checkbox|radio|file|color|button|submit|reset|image|hidden)$/.test(t.type || "text"));
      if(!typing || t.readOnly || t.disabled) return;
      const k = e.key; let kind;
      if(k === "Backspace" || k === "Delete") kind = "del"; else if(k === " " || k === "Spacebar") kind = "space"; else if(k === "Enter") kind = "enter";
      else if(k === "Process" || e.keyCode === 229 || (k && k.length === 1)) kind = "key"; else return;
      const now = Date.now(); if(e.repeat && now - hwAt < 45) return; hwAt = now;
      try{ SFX.kb(kind); }catch(_){}
    }, true); }
  // 全站所有要打字的框框都自動換成喵喵鍵盤（數字框、檔案、滑桿這些不算；data-nokb 可以排除）
  const KB_SKIP_TYPES = /^(range|file|checkbox|radio|color|number|date|time|datetime-local|month|week|hidden|button|submit|reset|image|password|email|tel)$/;
  function kbEligible(el){
    if(!el || el._cf || el._noAuto) return false;
    if(el.tagName === "TEXTAREA"){ if(el.id === "txt") return false; }
    else if(el.tagName === "INPUT"){ if(KB_SKIP_TYPES.test(el.type || "text")) return false; const im = el.getAttribute("inputmode"); if(im && im !== "text" && im !== "search" && im !== "none") return false; }
    else return false;
    return !el.readOnly && !el.disabled && !el.closest("[data-nokb]");
  }
  function kbAuto(el){
    const one = el.tagName === "INPUT";
    const code = one && (el.getAttribute("autocapitalize") === "characters" || /text-transform:\s*uppercase/.test(el.getAttribute("style") || ""));
    const fld = caretField(el, el.maxLength > 0 ? el.maxLength : 0);
    const hint = el.getAttribute("enterkeyhint");
    const kb = dockKeyboard(fld, { startMode: code ? "en" : undefined, startCaps: code,
      enterLabel: !one ? "換行" : hint === "send" ? "送出" : hint === "search" ? "搜尋" : "完成",
      onEnter: () => { if(!one){ fld.insert("\n"); return; }
        const ev = new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true });
        const go = el.dispatchEvent(ev); el.dispatchEvent(new KeyboardEvent("keyup", { key: "Enter", code: "Enter", keyCode: 13, bubbles: true }));
        if(go && hint !== "send" && hint !== "search"){ const k = dock && dock.fld === fld ? dock.close : null; if(k) k(); el.blur(); } } });
    el._autoKb = kb; return kb;
  }
  document.addEventListener("pointerdown", e => { const el = e.target; if(kbEligible(el)) kbAuto(el); }, true);   // 按下去之前先換好，手機鍵盤才不會跳出來；放開後 click 會打開喵喵鍵盤
  document.addEventListener("focusin", e => { const el = e.target; if(!kbEligible(el)) return; const kb = kbAuto(el); setTimeout(() => { if(document.activeElement === el) kb.open(); }, 0); }, true);
  // ---------- voice messages ----------
  let chatUpdSend = null, voiceRec = null, voiceAudio = null, voicePlaying = 0;
  const voiceCache = {};
  const heardVoices = new Set(JSON.parse(store.get("mw_heard")||"[]"));
  const voiceSecs = m => +((String(m.body||"").match(/(\d+)\s*秒/)||[])[1]) || 0;
  const fmtSec = n => `${Math.floor(n/60)}:${String(n%60).padStart(2,"0")}`;
  const VOICE_TTL = 30*864e5;   // 12/22 起：跟後端一樣 30 天自動刪（以前 24 小時、可以儲存）
  const savedVoices = () => new Set((stateCache.voice && stateCache.voice.state && stateCache.voice.state.saved) || []);
  const voiceExpired = m => Date.now() - new Date(m.created_at).getTime() > VOICE_TTL || (m.media && CFU[m.media] && CFU[m.media].u === "");
  function voiceHtml(m, mine){
    if(!m.media || voiceExpired(m)) return `<button class="voiceBub gone" data-voice="${m.id}"><span class="vbGone">⌛ 語音已過期</span></button>`;
    return `<span class="voiceWrap">${voiceBubCore(m, mine)}</span>`;
  }
  function voiceBubCore(m, mine){
    const secs = voiceSecs(m), n = Math.max(8, Math.min(22, 6 + Math.round(secs/2)));
    let seed = m.id * 9301 + 49297; const bars = Array.from({length:n}, ()=>{ seed = (seed*9301+49297)%233280; return 1 + Math.floor(seed/233280*4); });
    const unheard = !mine && !heardVoices.has(m.id), playing = voicePlaying===m.id;
    return `<button class="voiceBub ${unheard?"new":""} ${playing?"playing":""}" data-voice="${m.id}"><span class="vbEar l"></span><span class="vbEar r"></span><span class="vbI">${icon(playing?"pause":"play",{W:"#ffffff"})}</span><span class="vbW">${bars.map(h=>`<i class="h${h}"></i>`).join("")}</span><span class="vbT">${fmtSec(secs)}</span>${unheard?`<span class="vbNew">${icon("heart")}</span>`:""}<span class="vbNotes"></span></button>`;
  }
  function voiceUi(id, playing, frac){
    document.querySelectorAll(`[data-voice="${id}"]`).forEach(b=>{ const was = b.classList.contains("playing"); b.classList.toggle("playing", playing); if(was!==playing) b.querySelector(".vbI").innerHTML = icon(playing ? "pause" : "play",{W:"#ffffff"});
      if(playing){ const nt = b.querySelector(".vbNotes"); if(nt && !nt._t){ nt._t = setInterval(()=>{ if(!b.isConnected || !b.classList.contains("playing")){ clearInterval(nt._t); nt._t = null; return; } const d = document.createElement("i"); d.innerHTML = icon("note"); d.style.left = (20+Math.random()*60)+"%"; nt.appendChild(d); setTimeout(()=>d.remove(), 1300); }, 450); } }
      const bars = b.querySelectorAll(".vbW i"); bars.forEach((x,i)=>x.classList.toggle("on", playing && i/bars.length < (frac||0))); });
  }
  async function playVoice(id){
    const m = messages.find(x=>x.id===id); if(!m) return;
    if(!m.media || voiceExpired(m)){ toast("這段語音已經過期了（30 天後會自動刪除）"); return; }
    if(voiceAudio && voicePlaying===id){ if(voiceAudio.paused){ voiceAudio.play(); voiceUi(id, true, 0); } else { voiceAudio.pause(); voiceUi(id, false); } return; }
    if(voiceAudio){ voiceAudio.pause(); voiceUi(voicePlaying, false); }
    let url = voiceCache[m.media];
    if(!url){ try{ url = (await cfUrls([m.media]))[m.media]; }catch(e){} }
    if(url === ""){ toast("這段語音已經過期了"); if(chatVisible()) drawList(false); return; }
    if(!url){ toast("語音載入失敗，請檢查網路"); return; }
    const a = new Audio(url); voiceAudio = a; voicePlaying = id;
    a.addEventListener("timeupdate", ()=>{ if(voicePlaying===id) voiceUi(id, !a.paused, a.duration && isFinite(a.duration) ? a.currentTime/a.duration : a.currentTime/Math.max(1,voiceSecs(m))); });
    a.addEventListener("ended", ()=>{ voiceUi(id, false); voicePlaying = 0; });
    a.addEventListener("error", ()=>{ voiceUi(id, false); voicePlaying = 0; toast("這段語音在這支手機播不出來 🥺", 3500); });
    try{ await a.play(); voiceUi(id, true, 0); }catch(e){ voicePlaying = 0; toast("播放失敗，再點一次試試"); return; }
    if(m.sender!==me.uid && !heardVoices.has(id)){ heardVoices.add(id); store.set("mw_heard", JSON.stringify([...heardVoices].slice(-500))); document.querySelectorAll(`[data-voice="${id}"]`).forEach(b=>{ b.classList.remove("new"); const nw=b.querySelector(".vbNew"); if(nw) nw.remove(); }); }
  }

  function bindSwipeReply(L){
    let sx=0, sy=0, el=null, dx=0, lock=null;
    L.addEventListener("touchstart", e=>{ const b = e.target.closest("[data-mid]"); if(!b || b.classList.contains("sys")) { el=null; return; } el=b; sx=e.touches[0].clientX; sy=e.touches[0].clientY; dx=0; lock=null; }, {passive:true});
    L.addEventListener("touchmove", e=>{ if(!el) return; const x=e.touches[0].clientX-sx, y=e.touches[0].clientY-sy;
      if(lock===null && (Math.abs(x)>8 || Math.abs(y)>8)) lock = Math.abs(x) > Math.abs(y)*1.4 && x>0 ? "x" : "y";
      if(lock!=="x") return; dx = Math.max(0, Math.min(80, x)); el.style.transform = `translateX(${dx}px)`; el.classList.toggle("swipeOk", dx>55); }, {passive:true});
    const end = ()=>{ if(!el) return; const b=el; el=null; b.style.transition="transform .15s"; b.style.transform=""; setTimeout(()=>{ b.style.transition=""; }, 160);
      if(lock==="x" && dx>55){ const m = messages.find(x=>x.id===+b.dataset.mid); if(m) startReply(m); } b.classList.remove("swipeOk"); };
    L.addEventListener("touchend", end, {passive:true}); L.addEventListener("touchcancel", end, {passive:true});
  }
  function bindVoiceLongPress(L){
    let t = null, el = null;
    const clear = () => { clearTimeout(t); t = null; };
    L.addEventListener("pointerdown", e=>{ const b = e.target.closest("[data-mid]"); if(!b || e.target.closest(".letterBub,[data-makeup],[data-goalbum],[data-watch],[data-finv]")) return; el = b; clear();
      t = setTimeout(()=>{ t = null; b._lp = true; const v = b.querySelector("[data-voice]"); if(v) v._lp = true; haptic(); msgMenu(+b.dataset.mid); }, 520); });
    ["pointerup","pointercancel","pointerleave","scroll"].forEach(ev=>L.addEventListener(ev, clear, {passive:true}));
    L.addEventListener("pointermove", e=>{ if(t && el && (Math.abs(e.movementX)+Math.abs(e.movementY) > 6)) clear(); });
    // 電腦：右鍵、或滑鼠移到訊息上出現的「⋯」，都可以打開訊息選單（以前右鍵被擋掉、電腦不知道要長按）
    L.addEventListener("contextmenu", e=>{ const b = e.target.closest("[data-mid]"); if(!b) return; e.preventDefault();
      if(!b.classList.contains("sys") && !e.target.closest(".letterBub,[data-makeup],[data-goalbum],[data-watch],[data-finv]") && !document.querySelector(".careModal")) msgMenu(+b.dataset.mid); });
    L.addEventListener("click", e=>{ const m = e.target.closest(".mMore"); if(!m) return; e.stopPropagation(); const b = m.closest("[data-mid]"); if(b) msgMenu(+b.dataset.mid); });
  }
  function msgMenu(id){
    const m = messages.find(x=>x.id===id); if(!m || m.kind==="ping") return;
    const canRep = /^(image|voice)$/.test(m.kind) && m.media && m.sender && m.sender !== me.uid && m.id > 0 && !(CFU[m.media] && CFU[m.media].u === "");
    const pinned = pinList().some(p=>p.id===m.id);
    const canCopy = m.kind==="text" || m.kind==="game" || m.kind==="status" || m.kind==="greet";
    const canReply = !/^(game|status|greet|pin|album|truce|makeup|photo_gone)$/.test(m.kind);
    const canRx = B.msgReact && m.id > 0 && m.sender && MRX_KINDS.test(m.kind), myR = (MRX[m.id] || {})[me.uid] || "";
    const o = modal(`${canRx ? `<div class="mmRx">${FB_RX.map(([k, n]) => `<button data-mrx="${k}" class="${k === myR ? "on" : ""}" aria-label="${n}">${fbRxIc(k)}</button>`).join("")}</div>` : ""}<div class="mmPrev">${esc(msgPreview(m))}</div>
      ${canReply ? `<button class="btn" id="mmReply" style="width:100%;margin-bottom:8px">↩ 回覆</button>` : ""}
      <button class="btn ${pinned?"sub":""}" id="mmPin" style="width:100%"><span class="h3i">${icon("pin")}</span> ${pinned?"取消置頂":"置頂這則訊息"}</button>
      ${canRep ? `<button class="btn sub mmRep" id="mmRep" style="width:100%;margin-top:8px"><span class="h3i">${icon("excl")}</span> 檢舉這個${m.kind === "voice" ? "語音" : "照片"}</button>` : ""}
      ${canCopy ? `<button class="btn sub" id="mmCopy" style="width:100%;margin-top:8px">複製文字</button>` : ""}
      ${m.sender===me.uid && /^(text|sticker|poke|letter|image|voice)$/.test(m.kind) ? `<button class="btn sub mmUnsend" id="mmDel" style="width:100%;margin-top:8px">🗑 收回這則訊息</button>` : ""}
      <button class="btn sub" id="vmX" style="width:100%;margin-top:8px">關閉</button>`);
    const md = o.querySelector("#mmDel"); if(md) md.addEventListener("click", async ()=>{
      if(md.dataset.arm !== "1"){ md.dataset.arm = "1"; md.textContent = `再按一次，${partner() ? pw()+"那邊也會一起消失" : "確定收回"}`; return; }
      md.disabled = true; md.textContent = "收回中…";
      try{ await B.unsend(m.id); o.remove(); if(pinned) togglePin(m, false); dropMsg(m.id); ctx.broadcast({ g:"msgdel", id: m.id }); SFX.tap(); toast("訊息收回了"); }
      catch(e){ console.error(e); md.disabled = false; md.dataset.arm = ""; md.textContent = "🗑 收回這則訊息"; toast(/unsend|function/i.test(String(e.message||e)) ? "網站還沒設定好收回功能" : "收回失敗，請檢查網路再試一次", 4000); }
    });
    o.querySelectorAll("[data-mrx]").forEach(b => b.addEventListener("click", () => { const k = b.dataset.mrx; o.remove(); mRxSet(m.id, k === myR ? "" : k); }));
    o.querySelector("#mmPin").addEventListener("click", ()=>{ o.remove(); togglePin(m, !pinned); });
    const rb = o.querySelector("#mmReply"); if(rb) rb.addEventListener("click", ()=>{ o.remove(); startReply(m); });
    const cp = o.querySelector("#mmCopy"); if(cp) cp.addEventListener("click", async ()=>{ o.remove(); try{ await navigator.clipboard.writeText(m.body); toast("複製好了"); }catch(e){ toast("複製失敗"); } });
    o.querySelector("#vmX").addEventListener("click", ()=>o.remove());
    const rp = o.querySelector("#mmRep"); if(rp) rp.addEventListener("click", ()=>{ o.remove(); cfReport(m); });
  }
  function dropMsg(id){ const n = messages.length; messages = messages.filter(x=>x.id!==id); if(messages.length!==n && chatVisible()) drawList(false); }
  ctx.onBroadcast(p=>{ if(p && p.g === "msgdel" && p.from !== me.uid) dropMsg(+p.id); });
  // ---------- pinned messages ----------
  const pinList = () => (stateCache.pins && stateCache.pins.state && stateCache.pins.state.list) || [];
  function msgPreview(m){
    const k = m.kind, b = String(m.body||"");
    if(k==="image" || k==="photo_gone") return "📷 照片"; if(k==="voice") return "🎤 語音訊息"; if(k==="sticker") return "貼圖：" + (stkCap(b) || "貓咪");
    if(k==="poke") return "戳了一下 🐾"; if(k==="letter") return "💌 一封信"; return b.slice(0, 80);
  }
  async function togglePin(m, on){
    SFX.select();
    const ok = await update("pins", st=>{ st = st || { list:[] }; st.list = (st.list||[]).filter(p=>p.id!==m.id);
      if(on){ st.list.push({ id:m.id, kind:m.kind, text:msgPreview(m), name:m.name||nameOf(m.sender), cat:msgCat(m), by:me.uid, at:Date.now() }); st.list = st.list.slice(-10); }
      return st; });
    if(!ok) return;
    if(on){ toast(`${sprite(me.cat||"orange","happy")} 置頂好了`); try{ const row = await B.send(`📌 ${me.name} 置頂了：${msgPreview(m).slice(0,40)}`, "pin", me.name, me.cat); addMessage(row); }catch(e){} }
    else toast("已取消置頂");
    drawPinBar();
  }
  let pinOpen = false;
  function drawPinBar(){
    document.querySelectorAll(".pinBar").forEach(bar=>{
      const list = pinList().slice().reverse();
      if(!list.length){ bar.innerHTML = ""; bar.classList.add("hidden"); return; }
      bar.classList.remove("hidden");
      const top = list[0];
      bar.innerHTML = `<button class="pbTop" data-pintop><span class="pbI">${icon("pin")}</span><span class="pbTx"><b>${esc(top.name)}</b>：${esc(top.text)}</span>${list.length>1?`<span class="pbN">${list.length}</span>`:""}<span class="pbArr">${pinOpen?"▴":"▾"}</span></button>
        ${pinOpen ? `<div class="pbList">${list.map(p=>`<div class="pbItem"><button class="pbGo" data-pgo="${p.id}"><span class="pbCat">${sprite(p.cat||"orange","normal")}</span><span><b>${esc(p.name)}</b><br>${esc(p.text)}</span></button><button class="pbUn" data-pun="${p.id}">取消</button></div>`).join("")}</div>` : ""}`;
      bar.querySelector("[data-pintop]").addEventListener("click", ()=>{ pinOpen = !pinOpen; SFX.tap(); drawPinBar(); });
      bar.querySelectorAll("[data-pgo]").forEach(b=>b.addEventListener("click", ()=>jumpTo(+b.dataset.pgo)));
      bar.querySelectorAll("[data-pun]").forEach(b=>b.addEventListener("click", ()=>{ const p = pinList().find(x=>x.id===+b.dataset.pun); if(p) togglePin({ id:p.id }, false); }));
    });
  }
  // ---- 通話：語音＋視訊（WebRTC，兩支手機直接連；訊號用即時頻道傳）----
  let CALL = null; const declined = new Set();
  // 連線用的伺服器清單先存起來（10 分鐘內不用重抓，接通比較快）
  let iceCache = null;
  const callIce = async () => { if(iceCache && Date.now() - iceCache.at < 600000) return iceCache.list; const list = await callIce0(); iceCache = { at: Date.now(), list }; return list; };
  const callIce0 = async () => {
    const cfg = window.MEOW_CONFIG || {}, base = [{ urls:["stun:stun.l.google.com:19302","stun:stun1.l.google.com:19302","stun:stun.cloudflare.com:3478"] }];
    if(cfg.TURN_API){ try{ const ctl = new AbortController(), tm = setTimeout(()=>ctl.abort(), 2500); const r = await fetch(cfg.TURN_API, { signal: ctl.signal }); clearTimeout(tm); const list = await r.json(); if(Array.isArray(list) && list.length) return base.concat(list); }catch(e){} }
    if(cfg.TURN) return base.concat([].concat(cfg.TURN));
    return base;
  };
  const csend = (k, extra) => ctx.broadcast(Object.assign({ g:"call", k, id: CALL && CALL.id }, extra||{}));
  const fmtDur = s => `${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,"0")}`;
  async function getMedia(video, facing){
    return navigator.mediaDevices.getUserMedia({ audio:{ echoCancellation:true, noiseSuppression:true, autoGainControl:true },
      video: video ? { facingMode: facing || "user", width:{ ideal:640 }, height:{ ideal:480 } } : false });
  }
  function ringTone(kind){
    stopRing(); let n = 0;
    const once = () => { if(kind==="in"){ SFX.meow(1.12); setTimeout(()=>SFX.beep && SFX.beep(true), 420); if(navigator.vibrate) navigator.vibrate([350,200,350]); }
      else { SFX.beep && SFX.beep(false); setTimeout(()=>SFX.beep && SFX.beep(false), 250); } n++; };
    once(); CALL && (CALL.ringT = setInterval(once, kind==="in" ? 1800 : 2600));
  }
  function stopRing(){ if(CALL && CALL.ringT){ clearInterval(CALL.ringT); CALL.ringT = null; } if(navigator.vibrate) navigator.vibrate(0); }
  async function postCallLog(text){ try{ const row = await B.send(text, "call", me.name, me.cat); addMessage(row); }catch(e){} }
  async function startCall(video){
    const p = partner(); if(!p){ toast("要等 ta 加入小窩才能打電話喔"); return; }
    if(CALL || GC){ toast("已經在通話中了"); return; }
    if(!navigator.mediaDevices || !window.RTCPeerConnection){ toast("這個瀏覽器不支援通話 (´・ω・`)"); return; }
    let local; try{ local = await getMedia(video); }catch(e){ toast(video ? "要允許使用相機和麥克風才能視訊喔" : "要允許使用麥克風才能打電話喔"); return; }
    CALL = { id: Date.now() + "-" + Math.random().toString(36).slice(2,6), role:"caller", video, local, peer:p.user_id, phase:"ringing", ice:[], camOn:true, micOn:true, facing:"user", started: Date.now() };
    callUI(); ringTone("out");
    // 對方還在響鈴時就先把連線準備好，對方一接馬上送出去
    CALL.prep = (async () => { const c0 = CALL; const pc = await makePc(true); const off = await pc.createOffer(); await pc.setLocalDescription(off); if(c0 !== CALL) return null; const ld = pc.localDescription; CALL.offer = ld.toJSON ? ld.toJSON() : { type:ld.type, sdp:ld.sdp }; ring(); return pc; })().catch(()=>null);
    // 響鈴時就把連線資料一起帶過去，對方按接聽可以直接回覆，少來回兩趟
    const ring = () => CALL && csend("ring", { video, name: me.name, cat: me.cat, sdp: CALL.offer || undefined });
    ring(); CALL.ringBc = setInterval(ring, 2500);
    if(!isOnline(p.user_id)) postCallLog(`📞 ${me.name} 打${video ? "視訊" : "語音"}電話給你，快打開喵的小窩接聽！`);
    CALL.timeout = setTimeout(()=>{ if(CALL && CALL.phase==="ringing"){ csend("cancel"); endCall("對方沒有接聽", "missed"); } }, 45000);
  }
  async function makePc(hold){
    const c0 = CALL; const ice = await callIce(); if(CALL !== c0 || !CALL) throw new Error("gone");
    const pc = new RTCPeerConnection({ iceServers: ice, iceCandidatePoolSize: 2 }); CALL.pc = pc; CALL.myIce = []; CALL.hold = !!hold;
    CALL.local.getTracks().forEach(t=>pc.addTrack(t, CALL.local));
    pc.onicecandidate = e => { if(!e.candidate || !CALL || CALL.pc !== pc) return; const c = e.candidate.toJSON(); if(CALL.hold) CALL.myIce.push(c); else csend("ice", { c }); };
    pc.ontrack = e => { CALL.remote = e.streams[0]; attachMedia(); };
    pc.onconnectionstatechange = () => { if(!CALL || CALL.pc !== pc) return; const s2 = pc.connectionState;
      if(s2==="connected"){ if(CALL.phase!=="live"){ CALL.phase = "live"; CALL.t0 = Date.now(); stopRing(); SFX.select(); callUI(); } clearTimeout(CALL.lostT); CALL.lostT = null; setCallSt(""); }
      if(s2==="disconnected"){ setCallSt("連線不穩定，努力重新連線中…"); clearTimeout(CALL.lostT); CALL.lostT = setTimeout(()=>{ if(CALL && CALL.pc===pc && pc.connectionState!=="connected"){ csend("hang"); endCall("連線中斷了", "lost"); } }, 12000); }
      if(s2==="failed"){ csend("hang"); endCall("連不上對方 (´；ω；`) 可能是網路擋住了，換成 Wi-Fi 再試試", "fail"); } };
    return pc;
  }
  async function flushIce(){ if(!CALL || !CALL.pc || !CALL.pc.remoteDescription) return; const q = CALL.ice.splice(0); for(const c of q){ try{ await CALL.pc.addIceCandidate(c); }catch(e){} } }
  async function acceptCall(asVideo){
    if(!CALL || CALL.phase!=="incoming") return;
    stopRing();
    try{ CALL.local = await getMedia(asVideo); }catch(e){ toast("要允許使用麥克風" + (asVideo ? "和相機" : "") + "才能接聽喔"); return; }
    CALL.myVideo = asVideo; CALL.phase = "connecting"; callUI();
    const pc = await makePc();
    if(CALL && CALL.offer){ try{ await pc.setRemoteDescription(CALL.offer); const ans = await pc.createAnswer(); await pc.setLocalDescription(ans); const ld = pc.localDescription;
        CALL.answered = true; csend("accept", { video: asVideo, sdp: ld.toJSON ? ld.toJSON() : { type:ld.type, sdp:ld.sdp } }); flushIce(); }
      catch(e){ csend("accept", { video: asVideo }); } }
    else csend("accept", { video: asVideo });
    CALL.connT = setTimeout(()=>{ if(CALL && CALL.phase==="connecting"){ csend("hang"); endCall("連不上對方 (´；ω；`) 可能是網路擋住了，換成 Wi-Fi 再試試", "fail"); } }, 30000);
  }
  function declineCall(){ if(!CALL) return; declined.add(CALL.id); csend("decline"); endCall("", "declined"); }
  function hangUp(){ if(!CALL) return; if(CALL.phase==="ringing"){ csend("cancel"); endCall("", "cancel"); } else { csend("hang"); endCall("通話結束", "hang"); } }
  // 通話中讓螢幕保持亮著：很多手機螢幕一暗，瀏覽器就會把麥克風停掉，對方就聽不到了
  let wakeL = null;
  async function wakeOn(){ try{ if(!("wakeLock" in navigator) || wakeL || document.visibilityState !== "visible") return; wakeL = await navigator.wakeLock.request("screen"); wakeL.addEventListener("release", ()=>{ wakeL = null; }); }catch(e){ wakeL = null; } }
  function wakeOff(){ try{ wakeL && wakeL.release(); }catch(e){} wakeL = null; }
  function dimOn(){
    if((!CALL && !GC) || document.getElementById("callDim")) return;
    const d = document.createElement("div"); d.id = "callDim"; d.className = "callDim";
    d.innerHTML = `<div><b>通話中</b><span id="dimTm"></span><small>螢幕已調暗，電話會繼續<br>點兩下回到通話畫面</small></div>`;
    document.body.appendChild(d); let lt = 0;
    d.addEventListener("click", ()=>{ const t = Date.now(); if(t - lt < 450) d.remove(); lt = t; });
    const up = () => { if(!document.getElementById("callDim")) return; const c = CALL || GC; if(!c){ d.remove(); return; } const e = document.getElementById("dimTm"); if(e) e.textContent = c.t0 ? fmtDur((Date.now()-c.t0)/1000) : ""; setTimeout(up, 1000); }; up();
  }
  // 螢幕關掉又打開時，如果麥克風被系統停掉了，自動重新接上
  async function micFix(){
    if(!CALL || !CALL.pc || !CALL.local) return;
    const t = CALL.local.getAudioTracks()[0]; if(t && t.readyState === "live" && !t.muted) return;
    try{ const ns = await navigator.mediaDevices.getUserMedia({ audio:{ echoCancellation:true, noiseSuppression:true, autoGainControl:true } }); const nt = ns.getAudioTracks()[0]; if(!CALL){ nt.stop(); return; }
      nt.enabled = CALL.micOn; const snd = CALL.pc.getSenders().find(x=>x.track ? x.track.kind==="audio" : false) || CALL.pc.getSenders().find(x=>!x.track);
      if(snd) await snd.replaceTrack(nt); if(t){ try{ t.stop(); }catch(e){} CALL.local.removeTrack(t); } CALL.local.addTrack(nt); toast("麥克風重新接上了"); }catch(e){}
  }
  // 12/19 紙鳶回報：iPhone 通話中滑回主畫面會沒聲音（iPhone 不讓網頁在背景用麥克風、放聲音，這個擋不掉）
  // 回到小窩時，對方的聲音／畫面如果被系統暫停了，自動再播放
  function callMediaResume(){ document.querySelectorAll("#callOv audio, #callOv video, #gcOv audio, #gcOv video").forEach(m => { if(m.srcObject && m.paused){ try{ m.play().catch(() => {}); }catch(e){} } }); }
  // iPhone：通話中離開過小窩，回來時說明一次（每通電話一次）
  let callAwayAt = 0, callAwayTold = null;
  document.addEventListener("visibilitychange", () => { const c = CALL || GC; if(!c) return; if(document.visibilityState === "hidden"){ callAwayAt = Date.now(); return; }
    const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if(iOS && callAwayAt && Date.now() - callAwayAt > 1500 && callAwayTold !== c){ callAwayTold = c; toast("iPhone 離開小窩時麥克風會暫停，通話時請留在小窩畫面"); } callAwayAt = 0; });
  document.addEventListener("visibilitychange", ()=>{ if(!CALL || document.visibilityState !== "visible") return; if(CALL.phase === "live" || CALL.phase === "connecting"){ wakeOn(); micFix(); callMediaResume(); } });
  function endCall(msg, why){
    if(!CALL) return; const c = CALL; CALL = null; wakeOff(); { const d = document.getElementById("callDim"); if(d) d.remove(); }
    stopRingFor(c); [c.ringBc, c.timer].forEach(t=>clearInterval(t)); [c.timeout, c.lostT, c.connT].forEach(t=>clearTimeout(t));
    try{ c.pc && c.pc.close(); }catch(e){} try{ c.ac && c.ac.close(); }catch(e){} [c.local].forEach(st=>st && st.getTracks().forEach(t=>t.stop()));
    const ov = document.getElementById("callOv"); if(ov) ov.remove(); document.body.classList.remove("inCall");
    if(msg) toast(msg); SFX.next && SFX.next();
    // the caller writes the call into the chat history
    if(c.role==="caller"){ const kind = c.video ? "視訊" : "語音";
      if(c.t0) postCallLog(`📞 ${kind}通話 ${fmtDur((Date.now()-c.t0)/1000)}`);
      else if(why==="missed" || why==="declined_by_them") postCallLog(`📞 ${kind}通話・對方沒有接`);
      else if(why==="cancel") postCallLog(`📞 ${kind}通話・已取消`); }
  }
  function stopRingFor(c){ if(c.ringT) clearInterval(c.ringT); if(navigator.vibrate) navigator.vibrate(0); }
  function setCallSt(t){ const e = document.getElementById("callSt"); if(e) e.textContent = t; }
  function attachMedia(){
    const ov = document.getElementById("callOv"); if(!ov || !CALL) return;
    const rv = ov.querySelector("#cvRemote"), lv = ov.querySelector("#cvLocal"), ra = ov.querySelector("#caRemote");
    if(CALL.remote){ if(rv && rv.srcObject !== CALL.remote){ rv.srcObject = CALL.remote; rv.play().catch(()=>{}); } if(ra && ra.srcObject !== CALL.remote){ ra.srcObject = CALL.remote; ra.play().catch(()=>{}); } }
    if(lv && CALL.local && lv.srcObject !== CALL.local){ lv.srcObject = CALL.local; lv.play().catch(()=>{}); }
  }
  function callUI(){
    if(!CALL) return; let ov = document.getElementById("callOv");
    if(!ov){ ov = document.createElement("div"); ov.id = "callOv"; ov.className = "callOv"; document.body.appendChild(ov); document.body.classList.add("inCall"); }
    const p = members.find(m=>m.user_id===CALL.peer) || {}, pname = esc(p.name || pw()), pcat = p.cat || "white";
    const showVideo = CALL.phase==="live" && (CALL.video || CALL.myVideo || (CALL.remote && CALL.remote.getVideoTracks().length));
    const live = CALL.phase==="live", hearts = `<div class="callHearts">${[0,1,2,3,4].map(i=>`<i style="left:${12+i*18}%;animation-delay:${i*.45}s">${icon("heart")}</i>`).join("")}</div>`;
    const duo = `<div class="callDuo ${live ? "live" : ""}"><div class="cMe">${sprite(me.cat||"orange", live ? "love" : "normal")}<span>你</span></div>
      <div class="cLink">${live ? `<span class="wave">${[0,1,2,3,4].map(i=>`<i style="animation-delay:${i*.12}s"></i>`).join("")}</span>` : `<span class="dots"><i></i><i></i><i></i></span>`}</div>
      <div class="cThem ${live ? "" : "ring"}">${sprite(pcat, CALL.phase==="incoming" ? "wave" : live ? "love" : "surprised")}<span>${pname}</span></div></div>`;
    const head = `${hearts}<b class="callName">${CALL.phase==="incoming" ? `${pname} 打來了！` : pname}</b>${duo}`;
    let status = "", btns = "";
    const PH = `<svg viewBox="0 0 12 12" shape-rendering="crispEdges"><path fill="#5a3b2e" d="M0 0h1v1h-1zM1 0h1v1h-1zM2 0h1v1h-1zM3 0h1v1h-1zM0 1h1v1h-1zM4 1h1v1h-1zM0 2h1v1h-1zM4 2h1v1h-1zM0 3h1v1h-1zM1 3h1v1h-1zM4 3h1v1h-1zM1 4h1v1h-1zM4 4h1v1h-1zM1 5h1v1h-1zM5 5h1v1h-1zM2 6h1v1h-1zM6 6h1v1h-1zM3 7h1v1h-1zM7 7h1v1h-1zM8 7h1v1h-1zM9 7h1v1h-1zM10 7h1v1h-1zM4 8h1v1h-1zM5 8h1v1h-1zM11 8h1v1h-1zM6 9h1v1h-1zM7 9h1v1h-1zM11 9h1v1h-1zM8 10h1v1h-1zM9 10h1v1h-1zM11 10h1v1h-1zM10 11h1v1h-1zM11 11h1v1h-1z"/><path fill="#fff" d="M1 1h1v1h-1zM2 1h1v1h-1zM3 1h1v1h-1zM1 2h1v1h-1zM2 2h1v1h-1zM3 2h1v1h-1zM2 3h1v1h-1zM3 3h1v1h-1zM2 4h1v1h-1zM3 4h1v1h-1zM2 5h1v1h-1zM3 5h1v1h-1zM4 5h1v1h-1zM3 6h1v1h-1zM4 6h1v1h-1zM5 6h1v1h-1zM4 7h1v1h-1zM5 7h1v1h-1zM6 7h1v1h-1zM6 8h1v1h-1zM7 8h1v1h-1zM8 8h1v1h-1zM9 8h1v1h-1zM10 8h1v1h-1zM8 9h1v1h-1zM9 9h1v1h-1zM10 9h1v1h-1zM10 10h1v1h-1z"/></svg>`;
    const B2 = (c, cls, ic, label) => `<button class="cBtn ${cls}" data-c="${c}"><span class="ci">${ic}</span><span class="cl">${label}</span></button>`;
    if(CALL.phase==="ringing"){ status = `<span class="bubble">正在打給 ${pname}<i class="ell"><b>.</b><b>.</b><b>.</b></i></span>`; btns = B2("hang", "end", PH, "掛斷"); }
    else if(CALL.phase==="incoming"){ status = `<span class="bubble">${CALL.video ? "🎥 視訊" : "📞 語音"}電話，要接嗎？</span>`;
      btns = B2("decline", "end", PH, "拒接") + (CALL.video ? B2("acceptA", "ok alt", PH, "用語音接") : "") + B2(CALL.video ? "acceptV" : "acceptA", "ok", PH, "接聽"); }
    else if(CALL.phase==="connecting"){ status = `<span class="bubble">連線中<i class="ell"><b>.</b><b>.</b><b>.</b></i></span>`; btns = B2("hang", "end", PH, "掛斷"); }
    else { status = `<span class="timer" id="callTm">0:00</span>`; const hasCam = CALL.local && CALL.local.getVideoTracks().length;
      btns = B2("mic", CALL.micOn ? "" : "off", icon("mic"), CALL.micOn ? "靜音" : "已靜音") + (hasCam ? B2("cam", CALL.camOn ? "" : "off", icon("camera"), CALL.camOn ? "關鏡頭" : "開鏡頭") + B2("flip", "", icon("spark"), "翻轉") : B2("dim", "", icon("moon"), "暗螢幕")) + B2("mini", "mini", icon("dots"), "縮小") + B2("hang", "end", PH, "掛斷"); }
    if(CALL.phase==="live" || CALL.phase==="connecting" || CALL.phase==="ringing") wakeOn();
    if(CALL.mini && CALL.phase==="live"){ return miniUI(ov, pcat, pname, PH); }
    document.body.classList.add("inCall"); ov.style.left = ov.style.top = "";
    ov.className = "callOv" + (showVideo ? " video" : "");
    ov.innerHTML = `${showVideo ? `<video id="cvRemote" autoplay playsinline></video><div class="cvLocalWrap"><video id="cvLocal" class="${CALL.facing==="user" ? "mirror" : ""}" autoplay playsinline muted></video></div>` : `<div class="callBg"></div>`}
      <audio id="caRemote" autoplay playsinline></audio>
      <div class="callTop">${showVideo ? `<b class="callName small">${sprite(pcat,"happy")}${pname}</b>` : head}<div class="callStatus">${status}</div><div class="callSub" id="callSt"></div>${CALL.phase==="live" && !showVideo ? `<div class="callTip">通話時不要關掉螢幕，對方才聽得到喔<br>想省電可以按「暗螢幕」</div>` : ""}</div>
      <div class="callBtns">${btns}</div>`;
    ov.querySelectorAll("[data-c]").forEach(b=>b.addEventListener("click", ()=>callBtn(b.dataset.c)));
    attachMedia(); startTimer();
  }
  function startTimer(){
    if(CALL.phase==="live" && !CALL.timer){ CALL.timer = setInterval(()=>{ const t = document.getElementById("callTm"); if(t && CALL && CALL.t0) t.textContent = fmtDur((Date.now()-CALL.t0)/1000); talkCheck(); }, 200); }
  }
  // 對方講話時泡泡會閃
  function talkCheck(){
    const ov = document.getElementById("callOv"); if(!ov || !CALL || !CALL.remote) return;
    try{
      if(!CALL.an && CALL.remote.getAudioTracks().length){ const AC = window.AudioContext || window.webkitAudioContext; const ac = CALL.ac = new AC();
        const src = ac.createMediaStreamSource(CALL.remote); const an = ac.createAnalyser(); an.fftSize = 256; src.connect(an); CALL.an = an; CALL.abuf = new Uint8Array(an.fftSize); }
      if(!CALL.an) return; if(CALL.ac.state==="suspended") CALL.ac.resume().catch(()=>{});
      CALL.an.getByteTimeDomainData(CALL.abuf); let m = 0; for(const v of CALL.abuf) m = Math.max(m, Math.abs(v-128));
      ov.classList.toggle("talk", m > 10);
    }catch(e){ CALL.an = CALL.an || 0; }
  }
  function miniUI(ov, pcat, pname, PH){
    document.body.classList.remove("inCall");
    const rvid = CALL.remote && CALL.remote.getVideoTracks().some(t=>t.readyState==="live");
    ov.className = "callOv mini" + (rvid ? " mvid" : "");
    ov.innerHTML = `<audio id="caRemote" autoplay playsinline></audio>
      <div class="mFace">${rvid ? `<video id="cvRemote" autoplay playsinline muted></video>` : sprite(pcat, "love")}</div>
      <div class="mInfo"><b>${pname}</b><span class="timer" id="callTm">${CALL.t0 ? fmtDur((Date.now()-CALL.t0)/1000) : "0:00"}</span></div>
      <button class="mB ${CALL.micOn ? "" : "off"}" data-c="mic" aria-label="靜音">${icon("mic")}</button>
      <button class="mB end" data-c="hang" aria-label="掛斷">${PH}</button>`;
    const pos = CALL.mpos || [window.innerWidth - 222, Math.max(70, window.innerHeight*0.14)];
    const place = (x, y) => { x = Math.max(4, Math.min(window.innerWidth - ov.offsetWidth - 4, x)); y = Math.max(4, Math.min(window.innerHeight - ov.offsetHeight - 4, y)); ov.style.left = x + "px"; ov.style.top = y + "px"; CALL.mpos = [x, y]; };
    place(pos[0], pos[1]);
    ov.querySelectorAll("[data-c]").forEach(b=>b.addEventListener("click", e=>{ e.stopPropagation(); callBtn(b.dataset.c); }));
    let st = null;
    ov.onpointerdown = e => { if(e.target.closest("[data-c]")) return; st = { x:e.clientX, y:e.clientY, ox:ov.offsetLeft, oy:ov.offsetTop, moved:false }; try{ ov.setPointerCapture(e.pointerId); }catch(_){} };
    ov.onpointermove = e => { if(!st) return; const dx = e.clientX-st.x, dy = e.clientY-st.y; if(Math.abs(dx)+Math.abs(dy) > 6) st.moved = true; if(st.moved) place(st.ox+dx, st.oy+dy); };
    ov.onpointerup = () => { if(st && !st.moved && CALL){ SFX.tap(); CALL.mini = false; ov.onpointerdown = ov.onpointermove = ov.onpointerup = null; callUI(); } st = null; };
    attachMedia(); startTimer();
  }
  async function callBtn(c){
    if(!CALL) return; SFX.tap();
    if(c==="hang") return hangUp();
    if(c==="decline") return declineCall();
    if(c==="mini"){ CALL.mini = true; callUI(); return; }
    if(c==="dim"){ dimOn(); return; }
    if(c==="acceptA") return acceptCall(false);
    if(c==="acceptV") return acceptCall(true);
    if(c==="mic"){ CALL.micOn = !CALL.micOn; CALL.local.getAudioTracks().forEach(t=>t.enabled = CALL.micOn); callUI(); }
    if(c==="cam"){ CALL.camOn = !CALL.camOn; CALL.local.getVideoTracks().forEach(t=>t.enabled = CALL.camOn); callUI(); }
    if(c==="flip"){ try{ const facing = CALL.facing==="user" ? "environment" : "user"; const ns = await navigator.mediaDevices.getUserMedia({ video:{ facingMode: facing } }); const nt = ns.getVideoTracks()[0];
      const snd = CALL.pc && CALL.pc.getSenders().find(x=>x.track && x.track.kind==="video"); if(snd) await snd.replaceTrack(nt);
      CALL.local.getVideoTracks().forEach(t=>{ t.stop(); CALL.local.removeTrack(t); }); CALL.local.addTrack(nt); CALL.facing = facing; callUI(); }catch(e){ toast("沒辦法切換鏡頭"); } }
  }
  ctx.onBroadcast(async p=>{
    if(!p || p.g!=="call") return;
    if(p.k==="ring"){
      if(CALL && CALL.id === p.id && CALL.role === "callee"){ if(p.sdp && !CALL.offer) CALL.offer = p.sdp; return; }
      if(CALL){ if(CALL.id !== p.id && CALL.phase!=="ringing") ctx.broadcast({ g:"call", k:"busy", id:p.id }); return; }
      if(typeof GC !== "undefined" && GC){ ctx.broadcast({ g:"call", k:"busy", id:p.id }); return; }
      if(declined.has(p.id)) return;
      CALL = { id:p.id, role:"callee", video:!!p.video, peer:p.from, phase:"incoming", ice:[], camOn:true, micOn:true, facing:"user", offer: p.sdp || null };
      callUI(); ringTone("in"); clearNotifs && clearNotifs(); callIce().catch(()=>{});
      CALL.timeout = setTimeout(()=>{ if(CALL && CALL.phase==="incoming") endCall("", "missed"); }, 47000);
      return; }
    if(!CALL || p.id !== CALL.id) return;
    if(p.k==="accept" && CALL.role==="caller" && CALL.phase==="ringing"){
      clearInterval(CALL.ringBc); clearTimeout(CALL.timeout); stopRing(); CALL.phase = "connecting"; callUI();
      const c0 = CALL; let pc = await CALL.prep; if(CALL !== c0) return;
      if(p.sdp && pc && pc.signalingState === "have-local-offer"){ try{ await pc.setRemoteDescription(p.sdp); }catch(e){ p.sdp = null; } }
      else p.sdp = null;
      if(!p.sdp){
        if(!pc || pc.signalingState === "closed"){ pc = await makePc(false); const off = await pc.createOffer(); await pc.setLocalDescription(off); }
        const ld = pc.localDescription; csend("offer", { sdp: ld.toJSON ? ld.toJSON() : { type:ld.type, sdp:ld.sdp } }); }
      else flushIce();
      // 響鈴時先收集好的連線資訊一次送過去，之後的照常一個一個送
      CALL.hold = false; const q = CALL.myIce.splice(0); if(q.length) csend("iceb", { cs: q });
      CALL.connT = setTimeout(()=>{ if(CALL && CALL.phase==="connecting"){ csend("hang"); endCall("連不上對方 (´；ω；`) 可能是網路擋住了，換成 Wi-Fi 再試試", "fail"); } }, 30000);
    }
    if(p.k==="offer" && CALL.role==="callee" && CALL.pc && !CALL.answered){ await CALL.pc.setRemoteDescription(p.sdp); const ans = await CALL.pc.createAnswer(); await CALL.pc.setLocalDescription(ans); csend("answer", { sdp: CALL.pc.localDescription.toJSON ? CALL.pc.localDescription.toJSON() : { type:ans.type, sdp:ans.sdp } }); flushIce(); }
    if(p.k==="answer" && CALL.role==="caller" && CALL.pc){ await CALL.pc.setRemoteDescription(p.sdp); flushIce(); }
    if(p.k==="ice"){ if(CALL.pc && CALL.pc.remoteDescription){ try{ await CALL.pc.addIceCandidate(p.c); }catch(e){} } else CALL.ice.push(p.c); }
    if(p.k==="iceb" && Array.isArray(p.cs)){ for(const c of p.cs.slice(0, 40)){ if(CALL.pc && CALL.pc.remoteDescription){ try{ await CALL.pc.addIceCandidate(c); }catch(e){} } else CALL.ice.push(c); } }
    if(p.k==="decline"){ endCall("對方現在不方便接 (´・ω・`)", "declined_by_them"); }
    if(p.k==="busy"){ endCall("對方正在通話中", "busy"); }
    if(p.k==="cancel"){ endCall(CALL.phase==="incoming" ? `錯過了一通電話` : "", "cancel_by_them"); }
    if(p.k==="hang"){ endCall("對方掛斷了", "hang_by_them"); }
  });
  window.addEventListener("pagehide", ()=>{ if(CALL){ csend(CALL.phase==="ringing" ? "cancel" : "hang"); } });

  // ======== 全家通話（12/12，沒有 SQL）========
  // 家人模式 3 人以上：每支手機跟其他每支手機直接連（mesh），伺服器只幫忙傳「打招呼」的訊息，聲音畫面不經過伺服器。
  // 語音最多 6 人；視訊最多 4 個人開鏡頭（第 5 個以後用語音加入）。uid 小的那邊送 offer，避免兩邊同時送。
  // 訊號：B.bcast({ g:"gcall", k, id, from, to? })；k＝ring 響鈴／join 我加入了／here 我在（回給剛加入的人）／alive 每 5 秒報到／leave／offer／answer／ice
  const GC_MAX = 6, GC_VMAX = 4;
  const GC_WHY = "https://www.threads.com/share/BAZvDPj2vA";   // 站長在脆的說明貼文（為什麼只能這樣做、會有什麼問題）
  let GC = null, GCLIVE = null;   // GC＝我正在的全家通話；GCLIVE＝別人正在的全家通話（我沒加入）
  const gcDeclined = new Set();
  const gcSend = (k, extra) => { if(!B.bcast) return; B.bcast(Object.assign({ g:"gcall", k, id: GC && GC.id, from: me.uid }, extra || {})); };
  const gcCan = () => isFam() && others().length >= 2;
  const gcName = uid => { const m = members.find(x => x.user_id === uid); return m ? m.name : "家人"; };
  const gcCat = uid => { const m = members.find(x => x.user_id === uid); return (m && m.cat) || "white"; };
  const gcSdp = d => d.toJSON ? d.toJSON() : { type: d.type, sdp: d.sdp };
  function gcChooser(video){
    SFX.tap();
    const p = partner();
    const o = modal(`<h3>${video ? "視訊" : "語音"}通話</h3>
      <button class="btn gcOpt" data-o="all"><span>${others().slice(0, 5).map(m => sprite(m.cat || "white", "happy")).join("")}</span><b>全家一起通話</b><small>${video ? "最多 4 人開鏡頭，其他人用語音" : "最多 6 人"}</small></button>
      ${p ? `<button class="btn sub gcOpt" data-o="one"><span>${sprite(p.cat || "white", "happy")}</span><b>只打給 ${esc(p.name)}</b><small>一對一</small></button>` : ""}
      <a class="gcWhy" href="${GC_WHY}" target="_blank" rel="noopener">為什麼最多 6 人？會不會卡？<b>到脆看站長的說明 →</b></a>
      <button class="btn sub" data-o="x" style="width:100%;margin-top:6px">取消</button>`, "gcPick");
    o.querySelectorAll("[data-o]").forEach(b => b.addEventListener("click", () => { const k = b.dataset.o; o.remove(); if(k === "all") gcStart(video); else if(k === "one") startCall(video); }));
  }
  async function gcStart(video){
    if(CALL || GC){ toast("已經在通話中了"); return; }
    if(GCLIVE && Date.now() - GCLIVE.at < 12000){ return gcJoin(GCLIVE.id, video); }   // 家人已經在通話了：直接加入
    if(!navigator.mediaDevices || !window.RTCPeerConnection){ toast("這個瀏覽器不支援通話 (´・ω・`)"); return; }
    let local; try{ local = await getMedia(video); }catch(e){ toast(video ? "要允許使用相機和麥克風才能視訊喔" : "要允許使用麥克風才能打電話喔"); return; }
    GC = { id: "g" + Date.now() + "-" + Math.random().toString(36).slice(2, 6), video, local, peers: {}, micOn: true, camOn: true, facing: "user", t0: 0, start: Date.now(), host: true };
    gcUI(); ringTone("out");
    const ring = () => GC && gcSend("ring", { video, name: me.name, cat: me.cat });
    ring(); GC.ringBc = setInterval(() => { if(!GC || Object.keys(GC.peers).length || Date.now() - GC.start > 45000){ clearInterval(GC.ringBc); return; } ring(); }, 3000);
    GC.alive = setInterval(() => gcSend("alive", { video: GC.video, list: gcList() }), 5000);
    GC.timeout = setTimeout(() => { if(GC && !Object.keys(GC.peers).length){ gcEnd("家人都沒有接 (´・ω・`)"); } }, 50000);
    postCallLog(`📞 ${me.name} 開了全家${video ? "視訊" : "語音"}通話，快來加入！`);
    wakeOn(); callIce().catch(() => {});
  }
  const gcList = () => [me.uid].concat(Object.keys(GC ? GC.peers : {}));
  async function gcJoin(id, video){
    if(CALL || GC) return;
    const n = GCLIVE && GCLIVE.id === id ? (GCLIVE.list || []).length : 0;
    if(n >= GC_MAX){ toast(`全家通話最多 ${GC_MAX} 個人，現在滿了`); return; }
    let useV = !!video;
    if(useV && n >= GC_VMAX){ useV = false; toast(`視訊最多 ${GC_VMAX} 個人開鏡頭，你先用語音加入`, 3500); }
    let local; try{ local = await getMedia(useV); }catch(e){ toast("要允許使用麥克風" + (useV ? "和相機" : "") + "才能加入喔"); return; }
    GC = { id, video: !!(GCLIVE && GCLIVE.video), local, peers: {}, micOn: true, camOn: true, facing: "user", t0: Date.now(), start: Date.now() };
    gcInvClose(); stopGcRing(); gcBanner(false);
    gcSend("join", { name: me.name, cat: me.cat });
    GC.alive = setInterval(() => gcSend("alive", { video: GC.video, list: gcList() }), 5000);
    SFX.select(); gcUI(); wakeOn();
    GC.lonely = setTimeout(() => { if(GC && !Object.keys(GC.peers).length) gcEnd("大家好像都離開了"); }, 20000);
  }
  async function gcPeer(uid, offer){
    const c0 = GC; const ice = await callIce(); if(GC !== c0 || !GC) return null;
    if(GC.peers[uid]){ try{ GC.peers[uid].pc.close(); }catch(e){} }
    const pc = new RTCPeerConnection({ iceServers: ice, iceCandidatePoolSize: 2 });
    const P = GC.peers[uid] = { pc, ice: [], stream: null, st: "connecting", at: Date.now() };
    GC.local.getTracks().forEach(t => pc.addTrack(t, GC.local));
    pc.onicecandidate = e => { if(e.candidate && GC && GC.peers[uid] === P) gcSend("ice", { to: uid, c: e.candidate.toJSON() }); };
    pc.ontrack = e => { P.stream = e.streams[0]; gcUI(); };
    pc.onconnectionstatechange = () => { if(!GC || GC.peers[uid] !== P) return; const s = pc.connectionState; P.st = s;
      if(s === "connected"){ if(!GC.t0) GC.t0 = Date.now(); stopRing(); clearInterval(GC.ringBc); clearTimeout(GC.timeout); clearTimeout(GC.lonely); SFX.select(); }
      if(s === "failed"){ gcDrop(uid, `連不上 ${gcName(uid)}（可能是網路擋住了）`); }
      gcUI(); };
    if(offer){ const off = await pc.createOffer(); await pc.setLocalDescription(off); gcSend("offer", { to: uid, sdp: gcSdp(pc.localDescription) }); }
    setTimeout(() => { if(GC && GC.peers[uid] === P && P.st !== "connected") gcDrop(uid, `連不上 ${gcName(uid)}（可能是網路擋住了）`); }, 30000);
    return P;
  }
  function gcDrop(uid, msg){
    if(!GC || !GC.peers[uid]) return; const P = GC.peers[uid];
    try{ P.pc.close(); }catch(e){} try{ P.ac && P.ac.close(); }catch(e){} delete GC.peers[uid];
    if(msg) toast(msg); gcUI();
    if(!Object.keys(GC.peers).length && GC.t0){ clearTimeout(GC.lonely); GC.lonely = setTimeout(() => { if(GC && !Object.keys(GC.peers).length) gcEnd("大家都離開了，通話結束"); }, 4000); }
  }
  function gcEnd(msg){
    if(!GC) return; const g = GC; GC = null; wakeOff(); { const d = document.getElementById("callDim"); if(d) d.remove(); }
    try{ B.bcast && B.bcast({ g:"gcall", k:"leave", id: g.id, from: me.uid }); }catch(e){}
    [g.ringBc, g.alive, g.timer].forEach(t => clearInterval(t)); [g.timeout, g.lonely].forEach(t => clearTimeout(t));
    if(g.ringT) clearInterval(g.ringT); if(navigator.vibrate) navigator.vibrate(0);
    Object.values(g.peers).forEach(P => { try{ P.pc.close(); }catch(e){} try{ P.ac && P.ac.close(); }catch(e){} });
    g.local && g.local.getTracks().forEach(t => t.stop());
    const ov = document.getElementById("gcOv"); if(ov) ov.remove(); document.body.classList.remove("inCall");
    if(msg) toast(msg); SFX.next && SFX.next();
    if(g.host && g.t0) postCallLog(`📞 全家${g.video ? "視訊" : "語音"}通話 ${fmtDur((Date.now() - g.t0) / 1000)}`);
  }
  function stopGcRing(){ if(GC && GC.ringT){ clearInterval(GC.ringT); GC.ringT = null; } stopRing(); }
  // 響鈴的邀請視窗
  let gcInv = null;
  function gcInvClose(){ if(gcInv){ clearInterval(gcInv.t); clearTimeout(gcInv.to); if(navigator.vibrate) navigator.vibrate(0); gcInv.o.remove(); gcInv = null; } }
  function gcInvite(p){
    if(gcInv && gcInv.id === p.id){ gcInv.upd(); return; }
    gcInvClose();
    const o = document.createElement("div"); o.className = "callOv gcInv"; document.body.appendChild(o);
    const upd = () => { const L = (GCLIVE && GCLIVE.id === p.id && GCLIVE.list) || [p.from];
      o.innerHTML = `<div class="callBg"></div><div class="callTop"><b class="callName">${esc(p.name || gcName(p.from))} 開了全家通話！</b>
        <div class="gcInvCats">${L.slice(0, 6).map(u => `<div>${sprite(gcCat(u), "wave")}<span>${esc(gcName(u))}</span></div>`).join("")}</div>
        <div class="callStatus"><span class="bubble">${p.video ? "🎥 視訊" : "📞 語音"}・${L.length} 人在線上，要加入嗎？</span></div></div>
        <div class="callBtns"><button class="cBtn end" data-g="no"><span class="ci">${icon("phone")}</span><span class="cl">不要</span></button>${p.video ? `<button class="cBtn ok alt" data-g="a"><span class="ci">${icon("mic")}</span><span class="cl">用語音</span></button>` : ""}<button class="cBtn ok" data-g="${p.video ? "v" : "a"}"><span class="ci">${icon(p.video ? "vcam" : "phone")}</span><span class="cl">加入</span></button></div>`;
      o.querySelectorAll("[data-g]").forEach(b => b.addEventListener("click", () => { SFX.tap(); const k = b.dataset.g; if(k === "no"){ gcDeclined.add(p.id); gcInvClose(); gcBanner(true); return; } gcJoin(p.id, k === "v"); })); };
    upd();
    let n = 0; const once = () => { SFX.meow(1.12); if(navigator.vibrate) navigator.vibrate([300, 200, 300]); n++; };
    once();
    gcInv = { id: p.id, o, upd, t: setInterval(() => { if(n < 15) once(); }, 2200), to: setTimeout(() => { gcInvClose(); gcBanner(true); }, 40000) };
  }
  // 沒加入的人：最上面小橫幅「全家正在通話 N 人 加入」
  function gcBanner(show){
    let b = document.getElementById("gcBan");
    const ok = show && !GC && !CALL && GCLIVE && Date.now() - GCLIVE.at < 12000 && !gcInv;
    if(!ok){ if(b) b.remove(); return; }
    if(!b){ b = document.createElement("div"); b.id = "gcBan"; b.className = "gcBan"; document.body.appendChild(b); }
    const L = GCLIVE.list || [];
    b.innerHTML = `<span class="gcBc">${L.slice(0, 4).map(u => sprite(gcCat(u), "happy")).join("")}</span><span class="gcBt">全家正在${GCLIVE.video ? "視訊" : "通話"}・${L.length} 人</span><button class="gcBj">加入</button><button class="gcBx" aria-label="收起">✕</button>`;
    b.querySelector(".gcBj").onclick = () => { SFX.tap(); gcJoin(GCLIVE.id, GCLIVE.video); };
    b.querySelector(".gcBx").onclick = () => { GCLIVE.hide = GCLIVE.id; b.remove(); };
  }
  // 通話畫面：每個人一格
  function gcUI(){
    if(!GC) return; let ov = document.getElementById("gcOv");
    if(!ov){ ov = document.createElement("div"); ov.id = "gcOv"; document.body.appendChild(ov); }
    const ids = Object.keys(GC.peers), live = ids.some(u => GC.peers[u].st === "connected");
    if(GC.mini){ document.body.classList.remove("inCall"); ov.className = "callOv mini gcMini";
      ov.innerHTML = `<div class="mFace">${sprite(me.cat || "orange", "love")}</div><div class="mInfo"><b>全家通話・${ids.length + 1} 人</b><span class="timer" id="gcTm">0:00</span></div>
        <button class="mB ${GC.micOn ? "" : "off"}" data-c="mic">${icon("mic")}</button><button class="mB end" data-c="hang">${icon("phone")}</button>${gcAudios(ids)}`;
      ov.querySelectorAll("[data-c]").forEach(b => b.addEventListener("click", e => { e.stopPropagation(); gcBtn(b.dataset.c); }));
      ov.onclick = e => { if(e.target.closest("[data-c]")) return; GC.mini = false; gcUI(); };
      gcAttach(ov); gcTimer(); return; }
    document.body.classList.add("inCall"); ov.onclick = null;
    ov.className = "callOv gcOv n" + Math.min(6, ids.length + 1);
    const hasCam = GC.local && GC.local.getVideoTracks().length;
    const tile = (u, mine) => { const P = mine ? null : GC.peers[u], st = mine ? GC.local : P && P.stream;
      const vid = st && st.getVideoTracks().some(t => t.readyState === "live" && t.enabled !== false) && (!mine || GC.camOn);
      const wait = !mine && P && P.st !== "connected";
      return `<div class="gcT${wait ? " wait" : ""}" data-u="${esc(u)}">${vid ? `<video data-v="${esc(u)}" autoplay playsinline muted class="${mine && GC.facing === "user" ? "mirror" : ""}"></video>` : `<div class="gcCat">${sprite(mine ? (me.cat || "orange") : gcCat(u), wait ? "surprised" : "love")}</div>`}
        <span class="gcN">${mine ? "你" : esc(gcName(u))}${mine && !GC.micOn ? "（靜音）" : ""}${wait ? "・連線中…" : ""}</span></div>`; };
    const B2 = (c, cls, ic, label) => `<button class="cBtn ${cls}" data-c="${c}"><span class="ci">${ic}</span><span class="cl">${label}</span></button>`;
    ov.innerHTML = `<div class="callBg"></div>
      <div class="gcHead"><b>全家${GC.video ? "視訊" : "語音"}通話</b><span class="timer" id="gcTm">${live ? "0:00" : ""}</span>${!ids.length ? `<span class="bubble">等家人加入<i class="ell"><b>.</b><b>.</b><b>.</b></i></span>` : ""}</div>
      <div class="gcGrid">${tile(me.uid, true)}${ids.map(u => tile(u, false)).join("")}</div>
      <div class="callTip">通話時不要關掉螢幕，大家才聽得到喔・人越多越耗電</div>
      <div class="callBtns">${B2("mic", GC.micOn ? "" : "off", icon("mic"), GC.micOn ? "靜音" : "已靜音")}${hasCam ? B2("cam", GC.camOn ? "" : "off", icon("camera"), GC.camOn ? "關鏡頭" : "開鏡頭") + B2("flip", "", icon("spark"), "翻轉") : B2("dim", "", icon("moon"), "暗螢幕")}${B2("mini", "mini", icon("dots"), "縮小")}${B2("hang", "end", icon("phone"), "離開")}</div>
      ${gcAudios(ids)}`;
    ov.querySelectorAll("[data-c]").forEach(b => b.addEventListener("click", () => gcBtn(b.dataset.c)));
    gcAttach(ov); gcTimer();
  }
  const gcAudios = ids => ids.map(u => `<audio data-a="${esc(u)}" autoplay playsinline></audio>`).join("");
  function gcAttach(ov){
    ov.querySelectorAll("audio[data-a]").forEach(a => { const P = GC.peers[a.dataset.a]; if(P && P.stream && a.srcObject !== P.stream){ a.srcObject = P.stream; a.play().catch(() => {}); } });
    ov.querySelectorAll("video[data-v]").forEach(v => { const u = v.dataset.v, st = u === me.uid ? GC.local : (GC.peers[u] || {}).stream; if(st && v.srcObject !== st){ v.srcObject = st; v.play().catch(() => {}); } });
  }
  function gcTimer(){
    if(GC.timer) return;
    GC.timer = setInterval(() => { if(!GC) return; const t = document.getElementById("gcTm"); if(t && GC.t0 && Object.values(GC.peers).some(P => P.st === "connected")) t.textContent = fmtDur((Date.now() - GC.t0) / 1000); gcTalk(); }, 250);
  }
  // 誰在講話：那一格會亮
  function gcTalk(){
    const ov = document.getElementById("gcOv"); if(!ov || !GC) return;
    Object.entries(GC.peers).forEach(([u, P]) => { try{
      if(!P.stream || !P.stream.getAudioTracks().length) return;
      if(!P.an){ const AC = window.AudioContext || window.webkitAudioContext; P.ac = new AC(); const src = P.ac.createMediaStreamSource(P.stream); P.an = P.ac.createAnalyser(); P.an.fftSize = 256; src.connect(P.an); P.buf = new Uint8Array(256); }
      if(P.ac.state === "suspended") P.ac.resume().catch(() => {});
      P.an.getByteTimeDomainData(P.buf); let m = 0; for(const v of P.buf) m = Math.max(m, Math.abs(v - 128));
      const el = ov.querySelector(`.gcT[data-u="${CSS.escape(u)}"]`); if(el) el.classList.toggle("talk", m > 10);
    }catch(e){ P.an = P.an || 0; } });
  }
  async function gcBtn(c){
    if(!GC) return; SFX.tap();
    if(c === "hang") return gcEnd("你離開了全家通話");
    if(c === "mini"){ GC.mini = true; gcUI(); return; }
    if(c === "dim"){ dimOn(); return; }
    if(c === "mic"){ GC.micOn = !GC.micOn; GC.local.getAudioTracks().forEach(t => t.enabled = GC.micOn); gcUI(); }
    if(c === "cam"){ GC.camOn = !GC.camOn; GC.local.getVideoTracks().forEach(t => t.enabled = GC.camOn); gcUI(); }
    if(c === "flip"){ try{ const facing = GC.facing === "user" ? "environment" : "user"; const ns = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing } }); const nt = ns.getVideoTracks()[0];
      for(const P of Object.values(GC.peers)){ const snd = P.pc.getSenders().find(x => x.track && x.track.kind === "video"); if(snd) await snd.replaceTrack(nt); }
      GC.local.getVideoTracks().forEach(t => { t.stop(); GC.local.removeTrack(t); }); GC.local.addTrack(nt); GC.facing = facing; gcUI(); }catch(e){ toast("沒辦法切換鏡頭"); } }
  }
  ctx.onBroadcast(async p => {
    if(!p || p.g !== "gcall" || !isFam()) return;
    const k = p.k;
    // 還沒加入的人：記下目前在進行的全家通話
    if(k === "ring" || k === "alive" || k === "join"){
      if(!GC || GC.id !== p.id){
        const was = GCLIVE && GCLIVE.id === p.id ? GCLIVE : null;
        GCLIVE = { id: p.id, video: !!p.video || !!(was && was.video), at: Date.now(), list: p.list || (was ? Array.from(new Set((was.list || []).concat([p.from]))) : [p.from]), hide: was && was.hide };
        if(k === "ring" && !GC && !CALL && !gcDeclined.has(p.id)) gcInvite(p);
        else if(gcInv && gcInv.id === p.id) gcInv.upd();
        else if(GCLIVE.hide !== p.id) gcBanner(true);
      }
    }
    if(k === "leave" && GCLIVE && GCLIVE.id === p.id){ GCLIVE.list = (GCLIVE.list || []).filter(u => u !== p.from); if(!GCLIVE.list.length){ GCLIVE = null; gcInvClose(); } gcBanner(true); }
    if(!GC || p.id !== GC.id) return;
    if(k === "join"){ gcSend("here", { to: p.from }); if(me.uid < p.from) await gcPeer(p.from, true); gcUI(); }
    if(k === "here"){ if(me.uid < p.from && !GC.peers[p.from]) await gcPeer(p.from, true); }
    if(k === "alive" && Array.isArray(p.list)){
      // 補上漏掉的連線（例如兩個人同時加入）
      for(const u of p.list){ if(u !== me.uid && !GC.peers[u] && me.uid < u && members.some(m => m.user_id === u)) await gcPeer(u, true); } }
    if(p.to !== me.uid) { if(k === "leave") gcDrop(p.from, `${gcName(p.from)} 離開了`); return; }
    if(k === "offer"){ const P = await gcPeer(p.from, false); if(!P) return; await P.pc.setRemoteDescription(p.sdp); const ans = await P.pc.createAnswer(); await P.pc.setLocalDescription(ans);
      gcSend("answer", { to: p.from, sdp: gcSdp(P.pc.localDescription) }); for(const c of P.ice.splice(0)){ try{ await P.pc.addIceCandidate(c); }catch(e){} } gcUI(); }
    if(k === "answer"){ const P = GC.peers[p.from]; if(P && P.pc.signalingState === "have-local-offer"){ await P.pc.setRemoteDescription(p.sdp); for(const c of P.ice.splice(0)){ try{ await P.pc.addIceCandidate(c); }catch(e){} } } }
    if(k === "ice"){ const P = GC.peers[p.from]; if(!P) return; if(P.pc.remoteDescription){ try{ await P.pc.addIceCandidate(p.c); }catch(e){} } else P.ice.push(p.c); }
  });
  setInterval(() => { if(GCLIVE && Date.now() - GCLIVE.at > 15000){ GCLIVE = null; gcBanner(false); } }, 5000);
  window.addEventListener("pagehide", () => { if(GC) gcSend("leave"); });
  document.addEventListener("visibilitychange", () => { if(GC && document.visibilityState === "visible"){ wakeOn(); gcMicFix(); callMediaResume(); } });
  async function gcMicFix(){
    if(!GC || !GC.local) return; const t = GC.local.getAudioTracks()[0]; if(t && t.readyState === "live" && !t.muted) return;
    try{ const ns = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); const nt = ns.getAudioTracks()[0]; if(!GC){ nt.stop(); return; }
      nt.enabled = GC.micOn; for(const P of Object.values(GC.peers)){ const snd = P.pc.getSenders().find(x => x.track && x.track.kind === "audio") || P.pc.getSenders().find(x => !x.track); if(snd) await snd.replaceTrack(nt); }
      if(t){ try{ t.stop(); }catch(e){} GC.local.removeTrack(t); } GC.local.addTrack(nt); toast("麥克風重新接上了"); }catch(e){}
  }
  if(window.__mock) window.__gc = () => ({ GC, GCLIVE, peers: GC ? Object.fromEntries(Object.entries(GC.peers).map(([u, P]) => [u, P.st])) : null });

  // ---- 重新開一局要兩個人都同意 ----
  // game modules: ctx.restartable(id, { title, done:()=>bool, run:async()=>{} }) on mount, ctx.askRestart(id) from the button.
  // the request lives in its own state key "rq_<id>", so it works even when the other one opens the game later.
  const RS = {};
  ctx.restartable = (id, o) => {
    const r = RS[id] = Object.assign({ seen: "" }, o);
    r.un = onState("rq_" + id, st => rqPaint(id, st));
    getState("rq_" + id).then(c => rqPaint(id, c ? c.state : null)).catch(()=>{});
    return () => { if(RS[id] === r){ r.un && r.un(); delete RS[id]; rqBar(null); } };
  };
  // 取代手機的 prompt()：用小窩的對話框＋喵喵鍵盤問一行字，回傳字串（按取消回傳 null）
  ctx.askText = (title, value, max) => new Promise(done => {
    const o = modal(`<h3>${esc(title)}</h3><input class="askTxt" maxlength="${max||20}" value="${esc(value||"")}" enterkeyhint="done" style="width:100%;box-sizing:border-box;font:inherit;font-size:18px;padding:8px;border:3px solid var(--line);margin:6px 0 10px;text-align:center"><div class="askBtns"><button class="btn sub" data-x>取消</button><button class="btn" data-ok>好</button></div>`);
    const inp = o.querySelector(".askTxt"); let fin = false;
    const end = v => { if(fin) return; fin = true; const d = document.querySelector(".dockKbHost"); if(inp._autoKb) inp._autoKb.close(); o.remove(); done(v); };
    o.querySelector("[data-x]").addEventListener("click", () => end(null));
    o.querySelector("[data-ok]").addEventListener("click", () => { if(inp._autoKb) inp._autoKb.flush(); end(inp.value); });
    inp.addEventListener("keydown", e => { if(e.key === "Enter"){ e.preventDefault(); end(inp.value); } });
    new MutationObserver((m, ob) => { if(!o.isConnected){ ob.disconnect(); if(!fin){ fin = true; if(inp._autoKb) inp._autoKb.close(); done(null); } } }).observe(document.body, { childList: true });
    setTimeout(() => { try{ inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }catch(e){} }, 250);
  });
  ctx.askRestart = async id => {
    const o = RS[id]; if(!o) return; const p = partner();
    if(o.done() || !p){ await o.run(); return; }
    const cur = await getState("rq_" + id).catch(()=>null), rq = cur && cur.state;
    if(rq && rq.st === "ask" && Date.now() - rq.at < 864e5){
      if(rq.by === me.uid){ toast(`還在等 ${esc(p.name)} 同意喔～`); return; }
      return rqAnswer(id, true);
    }
    await update("rq_" + id, () => ({ st:"ask", by: me.uid, at: Date.now() }));
    toast(`已經問 ${esc(p.name)} 了，ta 同意就會重新開始`);
    notifyPartner(`${me.name} 想重新開一局「${o.title}」，打開遊戲按「同意」就會重新開始`);
  };
  async function rqAnswer(id, yes){
    const o = RS[id]; if(!o) return;
    const ns = await update("rq_" + id, st => (!st || st.st !== "ask") ? undefined : { st: yes ? "ok" : "no", by: st.by, at: st.at, ans: me.uid, t: Date.now() });
    if(!ns) return;
    if(yes){ SFX.select(); await o.run(); toast("重新開始囉！"); } else toast("好，繼續玩這局～");
  }
  function rqPaint(id, rq){
    const o = RS[id]; if(!o) return;
    const key = rq ? rq.st + rq.at : "";
    if(!rq || Date.now() - rq.at > 864e5 || (rq.st === "ask" && o.done() && rq.by !== me.uid)){ rqBar(null); return; }
    if(rq.st === "ask"){
      if(rq.by === me.uid) rqBar(id, `等 ${esc(nameOf(rq.by === me.uid ? (partner()||{}).user_id : rq.by))} 同意重新開始…`, [["取消", "cancel"]]);
      else rqBar(id, `${sprite(catOf(rq.by), "wave")}<span><b>${esc(nameOf(rq.by))}</b> 想重新開一局，同意嗎？</span>`, [["同意 👍", "yes"], ["繼續玩", "no"]]);
    } else {
      rqBar(null);
      if(rq.by === me.uid && o.seen !== key && Date.now() - (rq.t||0) < 6e4){
        toast(rq.st === "ok" ? `${esc(nameOf(rq.ans))} 同意了，重新開始囉！` : `${esc(nameOf(rq.ans))} 想先把這局玩完喔～`);
      }
    }
    o.seen = key;
  }
  function rqBar(id, html, btns){
    let b = $("rqBar"); if(!id){ if(b) b.remove(); return; }
    if(!b){ b = document.createElement("div"); b.id = "rqBar"; b.className = "rqBar"; document.body.appendChild(b); }
    b.innerHTML = `<div class="rqTxt">${html}</div><div class="rqBtns">${btns.map(([t,k])=>`<button data-k="${k}" class="${k}">${t}</button>`).join("")}</div>`;
    b.querySelectorAll("button").forEach(x => x.addEventListener("click", async () => { SFX.tap(); const k = x.dataset.k;
      if(k === "cancel"){ await update("rq_" + id, st => st && st.st === "ask" && st.by === me.uid ? { st:"cancel", by: st.by, at: st.at, t: Date.now() } : undefined); rqBar(null); }
      else rqAnswer(id, k === "yes"); }));
  }

  // ---- 遊戲中傳貼圖：對方不管在哪個畫面都會跳出來 ----
  function stkFab(){
    if($("stkFab")) return;
    const b = document.createElement("button"); b.id = "stkFab"; b.className = "stkFab"; b.title = "傳貼圖給 ta";
    b.innerHTML = `<i>${icon("heart")}</i>`;
    // drag it up/down along the edge so it never covers what you're playing; position is remembered
    const y0 = +(store.get("mw_stkY") || 0) || 0.62;
    b.style.top = `calc(${(y0*100).toFixed(1)}% - 22px)`;
    let dr = null;
    b.addEventListener("pointerdown", e=>{ dr = { y: e.clientY, moved: false }; try{ b.setPointerCapture(e.pointerId); }catch(_){} });
    b.addEventListener("pointermove", e=>{ if(!dr) return; if(Math.abs(e.clientY - dr.y) > 6) dr.moved = true; if(dr.moved){ const f = Math.max(0.1, Math.min(0.9, e.clientY / window.innerHeight)); b.style.top = `calc(${(f*100).toFixed(1)}% - 22px)`; dr.f = f; } });
    b.addEventListener("pointerup", e=>{ const d = dr; dr = null; if(d && d.moved){ if(d.f) store.set("mw_stkY", d.f.toFixed(3)); return; } e.stopPropagation(); SFX.tap(); $("stkTray") ? stkClose() : stkTray(); });
    b.addEventListener("pointercancel", ()=>{ dr = null; });
    document.body.appendChild(b);
  }
  function stkClose(all){ const t = $("stkTray"); if(t) t.remove(); if(all){ const f = $("stkFab"); if(f) f.remove(); } }
  function stkTray(){
    const t = document.createElement("div"); t.id = "stkTray"; t.className = "stkTray";
    const p = partner(), off = !p || !isOnline(p.user_id);
    t.innerHTML = `<div class="stkTrayHd"><b>傳貼圖給${esc(p ? p.name : pw())}</b><button id="stkX">✕</button></div>${off ? `<div class="stkOff">${esc(p ? p.name : pw())} 現在不在線上，傳了 ta 也看不到喔 (；ω；)</div>` : ""}
      <div class="stkGrid">${myStk().map(x=>`<button data-s="${x[0]}" title="${esc(x[1])}" class="${x[2]?"bdS":""}">${stickerHtml(x[0], me.cat||"orange")}<span>${esc(x[1])}</span></button>`).join("")}</div>`;
    document.body.appendChild(t);
    t.addEventListener("pointerdown", e=>e.stopPropagation());
    t.querySelector("#stkX").addEventListener("click", ()=>stkClose());
    t.querySelectorAll("[data-s]").forEach(b=>b.addEventListener("click", ()=>{
      const id = b.dataset.s; ctx.broadcast({ g:"stk", s:id, cat: me.cat||"orange", name: me.name, game: curGame ? curGame.id : "" });
      SFX.heart(); stkClose(); stkShow(id, me.cat||"orange", "", true);
    }));
    setTimeout(()=>document.addEventListener("pointerdown", function h(e){ if(!t.isConnected){ document.removeEventListener("pointerdown", h, true); return; } if(!t.contains(e.target) && e.target.id!=="stkFab" && !e.target.closest("#stkFab")){ stkClose(); document.removeEventListener("pointerdown", h, true); } }, true), 0);
  }
  let stkN = 0, stkGot = [];
  function stkShow(id, cat, from, mine){
    const d = document.createElement("div"); d.className = "stkPop" + (mine ? " mine" : ""); d.style.setProperty("--x", mine ? "0px" : ((stkN++ % 3) - 1) * 40 + "px");
    d.innerHTML = mine ? `<div class="stkBig">${stickerHtml(id, cat)}</div><div class="stkFrom">傳出去了～</div>` : `<div class="stkFrom">${esc(from)} 傳來</div><div class="stkBig">${stickerHtml(id, cat)}</div><div class="stkCap">${esc(stkCap(id))}</div>`;
    document.body.appendChild(d); setTimeout(()=>d.remove(), mine ? 1300 : 3200);
  }
  ctx.onBroadcast(p=>{
    if(!p || p.g !== "stk" || !stkLook(p.s)) return;
    if(document.body.classList.contains("locked")) return;
    const pp = partner(); if(!pp || p.from !== pp.user_id) return;                 // 只接受另一半傳來的貼圖
    const now = Date.now(); stkGot = stkGot.filter(t => now - t < 4000);            // 4 秒內最多跳 3 張，就算對方改程式狂傳也不會洗版
    if(stkGot.length >= 3) return; stkGot.push(now);
    stkShow(p.s, catOf(p.from), nameOf(p.from), false); SFX.heart();
    if(navigator.vibrate) try{ navigator.vibrate(60); }catch(e){}
  });

  // ---- search messages ----
  function openSearch(){
    const o = document.createElement("div"); o.className = "srchSheet";
    o.innerHTML = `<div class="srchBox"><div class="srchHd"><input id="srchQ" type="search" placeholder="搜尋訊息裡的字…" autocomplete="off" enterkeyhint="search"><button class="btn sub" id="srchX">關閉</button></div>
      <div class="srchFil"><button data-f="all" class="on">全部</button><button data-f="me">我說的</button><button data-f="ta">${esc(partner() ? partner().name : "ta")} 說的</button></div>
      <div class="srchRes" id="srchRes"><div class="srchTip">輸入想找的字，例如「生日」「餐廳」「愛你」</div></div></div>`;
    document.body.appendChild(o);
    const q = o.querySelector("#srchQ"), res = o.querySelector("#srchRes"); let filter = "all", last = [], tmr = 0, seq = 0;
    const close = () => o.remove();
    o.querySelector("#srchX").addEventListener("click", close);
    o.addEventListener("click", e=>{ if(e.target===o) close(); });
    const hl = (text, w) => { const t = String(text||""), i = t.toLowerCase().indexOf(w.toLowerCase()); if(i < 0) return esc(t.slice(0, 60));
      const a = Math.max(0, i - 18), pre = (a > 0 ? "…" : "") + t.slice(a, i), hit = t.slice(i, i + w.length), post = t.slice(i + w.length, i + w.length + 40) + (i + w.length + 40 < t.length ? "…" : "");
      return esc(pre) + `<mark>${esc(hit)}</mark>` + esc(post); };
    const show = () => { const w = q.value.trim(); const list = last.filter(m => filter==="all" || (filter==="me" ? m.sender===me.uid : m.sender!==me.uid));
      if(!w){ res.innerHTML = `<div class="srchTip">輸入想找的字，例如「生日」「餐廳」「愛你」</div>`; return; }
      res.innerHTML = list.length ? `<div class="srchN">找到 ${list.length} 則${last.length >= 120 ? "（只顯示最新的 120 則）" : ""}</div>` + list.map(m=>`<button class="srchIt" data-id="${m.id}"><span class="av">${sprite(msgCat(m)||"orange","normal")}</span><span class="tx"><b>${esc(m.sender===me.uid ? "你" : (m.name||nameOf(m.sender)))}</b><i>${esc(dayStr(m.created_at))} ${hhmm(m.created_at)}</i><span>${hl(m.body, w)}</span></span></button>`).join("") : `<div class="srchTip">找不到「${esc(w)}」 (・_・;)</div>`;
      res.querySelectorAll("[data-id]").forEach(b=>b.addEventListener("click", ()=>{ close(); jumpTo(+b.dataset.id); })); };
    const run = async () => { const w = q.value.trim(), my = ++seq; if(!w){ last = []; show(); return; }
      res.innerHTML = `<div class="srchTip">搜尋中…</div>`;
      try{ const r = B.search ? await B.search(w) : messages.filter(m=>(m.body||"").includes(w)).reverse(); if(my !== seq) return; last = r; show(); }
      catch(e){ res.innerHTML = `<div class="srchTip">搜尋失敗，等一下再試試</div>`; } };
    q.addEventListener("input", ()=>{ clearTimeout(tmr); tmr = setTimeout(run, 350); });
    q.addEventListener("keydown", e=>{ if(e.key==="Enter"){ clearTimeout(tmr); run(); q.blur(); } });
    o.querySelectorAll("[data-f]").forEach(b=>b.addEventListener("click", ()=>{ filter = b.dataset.f; o.querySelectorAll("[data-f]").forEach(x=>x.classList.toggle("on", x===b)); show(); }));
    setTimeout(()=>q.focus(), 50);
  }
  function jumpTo(id){
    pinOpen = false; drawPinBar();
    let el = document.querySelector(`#list [data-mid="${id}"]`);
    if(!el){ (async()=>{ toast("往前找這則訊息中…"); for(let i=0;i<60 && !document.querySelector(`#list [data-mid="${id}"]`); i++){ if(!(await loadOlder())) break; }
      const e2 = document.querySelector(`#list [data-mid="${id}"]`); if(e2){ e2.scrollIntoView({ block:"center", behavior:"smooth" }); e2.classList.add("flash"); setTimeout(()=>e2.classList.remove("flash"), 1500); } else toast("找不到這則訊息了"); })(); return; }
    el.scrollIntoView({ block:"center", behavior:"smooth" });
    el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
  }
  // delete voice files that are older than 24 h and nobody saved (frees album space)
  async function cleanupVoices(){
    try{
      const files = await B.listVoices(), saved = savedVoices(), now = Date.now();
      const old = files.filter(f=>{ const ts = parseInt(f.name, 10); return ts && now - ts > VOICE_TTL + 3600e3 && !saved.has(f.path); }).map(f=>f.path);
      if(old.length){ await B.removeFiles(old); recountAlbum().catch(()=>{}); }
    }catch(e){}
  }
  async function startVoice(){
    if(voiceRec) return;
    if(!(await cfRules())) return;
    if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder){ toast("這支手機的瀏覽器不支援錄音 🥺", 3500); return; }
    if(voiceAudio){ voiceAudio.pause(); voiceUi(voicePlaying, false); voicePlaying = 0; }
    const o = document.createElement("div"); o.className = "vrec"; o.id = "vrec";
    o.innerHTML = `<div class="vrIn"><div class="vrCat">${sprite(me.cat||"orange","surprised")}</div><div class="vrBars" id="vrBars">${"<i></i>".repeat(16)}</div>
      <div class="vrTime" id="vrTime">喵～</div><div class="vrBtns"><button class="btn sub" id="vrX">取消</button><button class="btn" id="vrSend" disabled>傳送 ▶</button></div><div class="vrTip">說完按「傳送」，最長 60 秒</div></div>`;
    document.body.appendChild(o);
    const st = { o, stream:null, mr:null, chunks:[], t0:0, timer:null, raf:0, cancel:false };
    voiceRec = st;
    const done = (send) => { if(voiceRec!==st) return; st.cancel = !send; clearInterval(st.timer); cancelAnimationFrame(st.raf);
      if(st.mr && st.mr.state!=="inactive") st.mr.stop(); else finish(); };
    const finish = () => { if(st.stream) st.stream.getTracks().forEach(t=>t.stop()); if(st.ac) st.ac.close().catch(()=>{}); o.remove(); voiceRec = null;
      if(st.cancel || !st.chunks.length) return;
      const secs = Math.max(1, Math.round((Date.now()-st.t0)/1000));
      if(Date.now()-st.t0 < 800){ toast("太短了，按住多說一點吧"); return; }
      const blob = new Blob(st.chunks, { type: (st.mr && st.mr.mimeType) || "audio/webm" });
      sendVoice(blob, secs); };
    o.querySelector("#vrX").addEventListener("click", ()=>done(false));
    o.querySelector("#vrSend").addEventListener("click", ()=>done(true));
    try{ st.stream = await navigator.mediaDevices.getUserMedia({ audio:{ echoCancellation:true, noiseSuppression:true, autoGainControl:true } }); }
    catch(e){ o.remove(); voiceRec = null; toast("沒有麥克風權限，請到手機設定允許麥克風 🎤", 4000); return; }
    if(voiceRec!==st){ st.stream.getTracks().forEach(t=>t.stop()); return; }
    SFX.meow(1.18);
    await new Promise(r=>setTimeout(r, 480));   // let the meow finish before recording
    if(voiceRec!==st){ st.stream.getTracks().forEach(t=>t.stop()); return; }
    const types = ["audio/mp4;codecs=mp4a.40.2","audio/mp4","audio/aac","audio/webm;codecs=opus","audio/webm","audio/ogg;codecs=opus"];
    const type = types.find(t=>{ try{ return MediaRecorder.isTypeSupported(t); }catch(e){ return false; } }) || "";
    try{ st.mr = new MediaRecorder(st.stream, type ? { mimeType:type, audioBitsPerSecond:32000 } : {}); }catch(e){ st.mr = new MediaRecorder(st.stream); }
    st.mr.ondataavailable = e => { if(e.data && e.data.size) st.chunks.push(e.data); };
    st.mr.onstop = finish;
    st.mr.start(250); st.t0 = Date.now();
    o.querySelector("#vrSend").disabled = false; o.classList.add("on");
    const tm = o.querySelector("#vrTime");
    st.timer = setInterval(()=>{ const s = Math.floor((Date.now()-st.t0)/1000); tm.innerHTML = `<i class="recDot"></i>${fmtSec(s)} / 1:00`; if(s >= 60) done(true); }, 200);
    try{ // live level bars
      const AC = window.AudioContext || window.webkitAudioContext; st.ac = new AC(); const an = st.ac.createAnalyser(); an.fftSize = 64;
      st.ac.createMediaStreamSource(st.stream).connect(an); const buf = new Uint8Array(an.frequencyBinCount), bars = o.querySelectorAll("#vrBars i");
      const loop = () => { an.getByteFrequencyData(buf); bars.forEach((b,i)=>{ const v = buf[Math.min(buf.length-1, 1+i)]/255; b.style.height = (12 + v*88)+"%"; }); st.raf = requestAnimationFrame(loop); }; loop();
    }catch(e){}
  }
  async function sendVoice(blob, secs){
    if(!cfOn()){ toast(CF_ERR.off); return; }
    if(!(await cfRules())) return;
    if(CF && CF.voice_bytes && blob.size > CF.voice_bytes){ toast("語音太長了，短一點再試"); return; }
    toast(`${sprite(me.cat||"orange","happy")} 語音傳送中…`, 20000);
    const r = await B.chatFileUpload(blob, "voice");
    if(!r || r.error || !r.id){ toast(CF_ERR[r && r.error] || CF_ERR.busy, 4500); return; }
    voiceCache[r.id] = URL.createObjectURL(blob);
    let row = null; for(let t = 0; t < 2 && !row; t++){ try{ row = await B.send(`🎤 傳了一段語音（${secs} 秒）`, "voice", me.name, me.cat, r.id); }catch(e){ if(cfErrTxt(e && e.message) === CF_ERR.bad_file) break; await new Promise(z => setTimeout(z, 1200)); } }
    if(!row){ toast("語音傳送失敗，請再試一次", 4500); return; }
    addMessage(row); SFX.send(); toast(`${sprite(me.cat||"orange","wave")} 語音傳出去了！`); if(CF && CF.left != null) CF.left = Math.max(0, CF.left - 1);
  }
  // ---------- album ----------
  // each nest has its own album quota (couples.quota_mb, set in SQL); 1 GB = the whole free plan if not set
  let albumLimit = 1e9;
  const limitTxt = () => albumLimit >= 1e9 ? "1 GB" : Math.round(albumLimit/1e6)+" MB";
  const thumbOf = p => p.replace(/\.\w+$/, "_t.jpg");
  const fmtMB = b => b >= 1e9 ? (b/1e9).toFixed(2)+" GB" : b < 1e5 ? Math.max(1,Math.round(b/1e3))+" KB" : (b/1e6).toFixed(b<1e8?1:0)+" MB";
  let urlCache = {}; try{ urlCache = JSON.parse(store.get("mw_urls")||"{}"); }catch(e){}
  async function getUrls(paths){
    const now = Date.now(), need = [...new Set(paths)].filter(p=>!(urlCache[p] && urlCache[p][1] > now+3600e3));
    if(need.length){
      for(let i=0;i<need.length;i+=60){ const part = need.slice(i,i+60); let got = {}; try{ got = await B.imageUrls(part); }catch(e){} for(const p of part) urlCache[p] = [got[p]||"", now+6.5*864e5]; }
      const keys = Object.keys(urlCache); if(keys.length > 4000) keys.slice(0, keys.length-4000).forEach(k=>delete urlCache[k]);
      store.set("mw_urls", JSON.stringify(urlCache));
    }
    return Object.fromEntries(paths.map(p=>[p, urlCache[p] ? urlCache[p][0] : ""]));
  }
  async function urlFor(path){ if(imgCache[path]) return imgCache[path]; const u = (await getUrls([path]))[path]; if(u) imgCache[path] = u; return u; }
  const LEVEL_MSG = [null,
    p=>`📷 相簿已經用了 ${p}%，可以開始整理一下照片囉`,
    p=>`📷 相簿快滿了！已經用了 ${p}%，該刪一些照片了 🥺`,
    p=>`🚨 相簿幾乎滿了（${p}%）！再不刪照片就傳不了新照片了`];
  async function checkCapacity(st){
    const pct = (st.bytes||0)/albumLimit, lv = pct>=.95?3 : pct>=.85?2 : pct>=.7?1 : 0, warned = st.warned||0;
    if(lv === warned) return;
    const ok = await update("album", s=>{ if(!s || (s.warned||0)===lv) return undefined; s.warned = lv; return s; });
    if(!ok || lv < warned) return;
    const p = Math.round(pct*100);
    try{ const row = await B.send(LEVEL_MSG[lv](p), "album", me.name, me.cat); addMessage(row); }catch(e){}
    const o = modal(`<h3>${lv>=3?"🚨":"📷"} 相簿${lv>=2?"快滿了":"用了不少"}！</h3><p>已經用了 <b>${fmtMB(st.bytes)}</b> / ${limitTxt()}（${p}%）<br>${lv>=2?"該刪一些照片了，不然之後會傳不了新照片 🥺":"可以開始整理一下舊照片囉"}</p><p class="k">${esc(partner()?partner().name:"另一半")} 也會收到通知</p>
      <button class="btn" id="cpGo" style="width:100%">去相簿整理</button><button class="btn sub" id="cpLater" style="width:100%;margin-top:8px">晚點再說</button>`);
    o.querySelector("#cpGo").addEventListener("click", ()=>{ o.remove(); go("album"); });
    o.querySelector("#cpLater").addEventListener("click", ()=>o.remove());
  }
  async function recountAlbum(){
    const u = await B.photoUsage();
    const st = await update("album", s=>{ s = s || { warned:0 }; s.bytes = u.bytes; s.count = u.count; s.at = Date.now(); return s; });
    if(st) checkCapacity(st);
    return u;
  }
  function onAlbumState(st){
    const del = new Set((st && st.deleted) || []); let changed = false;
    for(const m of messages){ if(del.has(m.id) && m.kind==="image"){ m.kind = "photo_gone"; m.media = null; changed = true; } }
    if(changed && chatVisible()) drawList(false);
    if(route==="album" && album.rows){ const before = album.rows.length; album.rows = album.rows.filter(r=>!del.has(r.id)); if(album.rows.length!==before) drawAlbum(); }
    if(route==="album") drawUsage();
  }
  const album = { rows:null, filter:"all", sel:null };
  let siteU = null;
  async function loadSite(){
    try{ siteU = await B.siteUsage(); }catch(e){ siteU = null; }
    if(!siteU) return;
    const pct = siteU.bytes/1e9, lv = pct>=.95?3 : pct>=.85?2 : pct>=.7?1 : 0, seen = +(store.get("mw_sitewarn")||0);
    if(lv > seen){ store.set("mw_sitewarn", String(lv));
      const o = modal(`<h3>👑 全站空間提醒</h3><p>整個網站（${siteU.couples} 組）的照片和語音已經用了<br><b>${fmtMB(siteU.bytes)} / 1 GB（${Math.round(pct*100)}%）</b></p><p class="k">滿了的話大家都會傳不了照片，可以請朋友整理一下相簿</p><button class="btn" id="swOk" style="width:100%">知道了</button>`);
      o.querySelector("#swOk").addEventListener("click", ()=>o.remove()); }
    else if(lv < seen) store.set("mw_sitewarn", String(lv));
    if(route==="album") drawUsage();
  }
  function drawUsage(){
    const el = $("alUse"); if(!el) return;
    const st = stateCache.album && stateCache.album.state; if(!st){ el.innerHTML = "還沒有照片"; return; }
    const pct = Math.min(1, (st.bytes||0)/albumLimit), avg = st.count ? st.bytes/st.count : 3e5, left = Math.max(0, Math.floor((albumLimit-(st.bytes||0))/avg));
    el.innerHTML = `<div class="auTop"><span>已用 <b>${fmtMB(st.bytes||0)}</b> / ${limitTxt()}</span><span>${st.count||0} 張</span></div><div class="pbBar auBar"><i class="${pct>=.85?"low":pct>=.7?"mid":""}" style="width:${Math.max(1,pct*100)}%"></i></div>
      <div class="auTip">${pct>=.85?"🥺 快滿了，刪一些不需要的照片吧":pct>=.7?"📷 用了七成囉，可以開始整理":`大約還能再放 ${left} 張照片`}</div>
      ${siteU ? `<div class="siteU"><div class="auTop"><span>👑 全站 <b>${fmtMB(siteU.bytes)}</b> / 1 GB</span><span>${siteU.couples}${siteU.max?` / ${siteU.max}`:""} 組</span></div><div class="pbBar auBar"><i class="${siteU.bytes>=.85e9?"low":siteU.bytes>=.7e9?"mid":""}" style="width:${Math.max(1,Math.min(100,siteU.bytes/1e7))}%"></i></div><div class="auTip">只有你們這組看得到</div></div>` : ""}`;
  }
  async function viewAlbum(v){
    const p = partner();
    album.sel = null;
    v.innerHTML = `<div class="box album"><div class="alHd"><h2>📷 我們的相簿</h2><button class="btn sub" id="alSel">選取</button></div>
      <div class="alUse" id="alUse"></div>
      <div class="alTabs" id="alTabs">${[["all","全部"],["me","我傳的"],["them",(p?esc(p.name):"ta")+" 傳的"]].map(([k,n])=>`<button data-f="${k}" class="${album.filter===k?"on":""}">${n}</button>`).join("")}</div>
      <div class="alGrid" id="alGrid"><div class="k">載入中…</div></div></div>`;
    const bar = document.createElement("div"); bar.className = "alBar hidden"; bar.id = "alBar";
    bar.innerHTML = `<span id="alCnt">已選 0 張</span><button class="btn sub" id="alOld">選最舊 30 張</button><button class="btn" id="alDel">🗑 刪除</button>`;
    document.body.appendChild(bar);
    drawUsage(); loadSite();
    $("alTabs").querySelectorAll("[data-f]").forEach(b=>b.addEventListener("click", ()=>{ album.filter = b.dataset.f; $("alTabs").querySelectorAll("button").forEach(x=>x.classList.toggle("on", x===b)); drawAlbum(); }));
    $("alSel").addEventListener("click", ()=>{ album.sel = album.sel ? null : new Set(); $("alSel").textContent = album.sel ? "取消" : "選取"; drawAlbum(); });
    $("alOld").addEventListener("click", ()=>{ const rows = shownRows(); rows.slice(-30).forEach(r=>album.sel.add(r.id)); drawAlbum(); });
    $("alDel").addEventListener("click", ()=>{ if(album.sel && album.sel.size) confirmDelete(album.rows.filter(r=>album.sel.has(r.id))); });
    try{ album.rows = await B.images(); }catch(e){ $("alGrid").innerHTML = `<div class="k">相簿載入失敗，請檢查網路</div>`; return; }
    if(route!=="album") return;
    drawAlbum();
    recountAlbum().then(()=>drawUsage()).catch(()=>{});
  }
  const shownRows = () => (album.rows||[]).filter(r=> album.filter==="all" || (album.filter==="me") === (r.sender===me.uid));
  let alObs = null;
  function drawAlbum(){
    const g = $("alGrid"); if(!g || !album.rows) return;
    const rows = shownRows();
    if(!rows.length){ g.innerHTML = `<div class="alEmpty">${sprite(me.cat||"orange","sleep")}<div>${album.rows.length?"這裡還沒有照片":"還沒有照片～<br>在聊天室按 📷 傳照片，就會自動收進相簿"}</div></div>`; updBar(); return; }
    let html = "", mon = "";
    for(const r of rows){
      const d = new Date(r.created_at), mk = `${d.getFullYear()} 年 ${d.getMonth()+1} 月`;
      if(mk!==mon){ if(mon) html += `</div>`; mon = mk; html += `<div class="alMon">${mk}</div><div class="alRow">`; }
      const on = album.sel && album.sel.has(r.id);
      html += `<button class="alCell ${on?"on":""} ${album.sel?"selmode":""}" data-id="${r.id}"><img data-p="${esc(r.media)}" alt="">${r.sender!==me.uid?`<span class="alWho">${sprite(r.cat||catOf(r.sender),"normal")}</span>`:""}${album.sel?`<span class="alChk">${on?"✔":""}</span>`:""}</button>`;
    }
    g.innerHTML = html + `</div>`;
    g.querySelectorAll(".alCell").forEach(c=>c.addEventListener("click", ()=>{
      const id = +c.dataset.id;
      if(album.sel){ album.sel.has(id) ? album.sel.delete(id) : album.sel.add(id); c.classList.toggle("on"); c.querySelector(".alChk").textContent = album.sel.has(id)?"✔":""; updBar(); return; }
      openAlbumPhoto(rows.findIndex(r=>r.id===id), rows);
    }));
    if(alObs) alObs.disconnect();
    let pend = [], tmr = null;
    const flush = async ()=>{ const imgs = pend; pend = []; tmr = null;
      const th = await getUrls(imgs.map(i=>thumbOf(i.dataset.p)));
      const miss = imgs.filter(i=>!th[thumbOf(i.dataset.p)]);
      const full = miss.length ? await getUrls(miss.map(i=>i.dataset.p)) : {};
      for(const i of imgs){ const u = th[thumbOf(i.dataset.p)] || full[i.dataset.p] || imgCache[i.dataset.p]; if(u) i.src = u; else i.alt = "載入失敗"; } };
    alObs = new IntersectionObserver(es=>{ for(const e of es){ if(e.isIntersecting){ alObs.unobserve(e.target); pend.push(e.target); } } if(pend.length && !tmr) tmr = setTimeout(flush, 80); }, { rootMargin:"300px" });
    g.querySelectorAll("img[data-p]").forEach(i=>alObs.observe(i));
    updBar();
  }
  function updBar(){
    const bar = $("alBar"); if(!bar) return;
    bar.classList.toggle("hidden", !album.sel);
    if(album.sel){ const st = stateCache.album && stateCache.album.state, avg = st && st.count ? st.bytes/st.count : 3e5;
      $("alCnt").innerHTML = `已選 <b>${album.sel.size}</b> 張${album.sel.size?`<br><small>約可空出 ${fmtMB(album.sel.size*avg)}</small>`:""}`; $("alDel").disabled = !album.sel.size; }
  }
  async function openAlbumPhoto(i, rows){
    const r = rows[i]; if(!r) return;
    const o = document.createElement("div"); o.className = "viewer alView";
    const d = new Date(r.created_at);
    o.innerHTML = `<div class="avTop"><span>${esc(r.sender===me.uid?"你":(r.name||nameOf(r.sender)))}・${d.getMonth()+1}/${d.getDate()} ${hhmm(r.created_at)}</span><button class="avX">✕</button></div>
      <div class="avImg">${i>0?`<button class="avNav l">◀</button>`:""}<img alt="照片">${i<rows.length-1?`<button class="avNav r">▶</button>`:""}</div>
      <div class="avBtns"><button class="btn sub" id="avSave">⬇ 存到手機</button><button class="btn" id="avDel">🗑 刪除</button></div>`;
    document.body.appendChild(o);
    const img = o.querySelector("img"); const th = urlCache[thumbOf(r.media)]; if(th && th[0]) img.src = th[0];
    urlFor(r.media).then(u=>{ if(u) img.src = u; });
    const close = ()=>o.remove();
    o.querySelector(".avX").addEventListener("click", close);
    o.addEventListener("click", e=>{ if(e.target===o || e.target.classList.contains("avImg")) close(); });
    const l = o.querySelector(".avNav.l"), rr = o.querySelector(".avNav.r");
    if(l) l.addEventListener("click", ()=>{ close(); openAlbumPhoto(i-1, rows); });
    if(rr) rr.addEventListener("click", ()=>{ close(); openAlbumPhoto(i+1, rows); });
    let sx = null; img.addEventListener("touchstart", e=>{ sx = e.touches[0].clientX; }, {passive:true});
    img.addEventListener("touchend", e=>{ if(sx==null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if(Math.abs(dx)>60){ const j = dx<0 ? i+1 : i-1; if(rows[j]){ close(); openAlbumPhoto(j, rows); } } });
    o.querySelector("#avSave").addEventListener("click", async ()=>{
      try{ const u = await urlFor(r.media); const blob = await (await fetch(u)).blob(); const f = new File([blob], `meow-${r.id}.jpg`, { type: blob.type||"image/jpeg" });
        if(navigator.canShare && navigator.canShare({ files:[f] })){ await navigator.share({ files:[f] }); return; }
        const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); toast("照片下載中 📥");
      }catch(e){ if(e && e.name==="AbortError") return; toast("存不下來的話，長按照片選「下載圖片」", 4000); }
    });
    o.querySelector("#avDel").addEventListener("click", ()=>{ confirmDelete([r], close); });
  }
  function confirmDelete(rows, after){
    const n = rows.length;
    const o = modal(`<h3>🗑 要刪掉 ${n} 張照片嗎？</h3><p>你們兩個的相簿和聊天室裡都會消失，<br><b>刪了就救不回來喔</b></p>
      <button class="btn" id="dlYes" style="width:100%">確定刪除</button><button class="btn sub" id="dlNo" style="width:100%;margin-top:8px">不要刪</button>`);
    o.querySelector("#dlNo").addEventListener("click", ()=>o.remove());
    o.querySelector("#dlYes").addEventListener("click", async ()=>{
      o.querySelector("#dlYes").disabled = true; o.querySelector("#dlYes").textContent = "刪除中…";
      try{
        for(let i=0;i<rows.length;i+=50) await B.deletePhotos(rows.slice(i,i+50));
        o.remove(); if(after) after();
        const ids = rows.map(r=>r.id);
        await update("album", s=>{ s = s || {}; s.deleted = (s.deleted||[]).concat(ids).slice(-400); return s; });
        album.rows = (album.rows||[]).filter(r=>!ids.includes(r.id)); if(album.sel) album.sel = new Set();
        drawAlbum(); SFX.del(); toast(`${sprite(me.cat||"orange","happy")} 刪掉 ${n} 張照片了`);
        recountAlbum().then(()=>drawUsage()).catch(()=>{});
      }catch(e){
        o.remove(); console.error(e);
        if(String(e.message||e).includes("NEED_SQL")) modal(`<h3>還差一步 🔧</h3><p>刪除照片要先在 Supabase 開啟權限：<br>用電腦到 Supabase → <b>SQL Editor</b>，執行 <b>update_5_album.sql</b> 就好（只要做一次）。</p>`);
        else toast("刪除失敗："+esc(e.message||e), 5000);
      }
    });
  }
  // ---------- settings ----------

  // ---- 密碼鎖（只存在這支手機）----
  const Lock = {
    on(){ return !!store.get("mw_lock"); },
    after(){ const v = store.get("mw_lockafter"); return v==null ? 60 : +v; },
    async hash(pin){ const salt = store.get("mw_locksalt") || ""; try{ const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(salt + ":" + pin)); return [...new Uint8Array(d)].map(b=>b.toString(16).padStart(2,"0")).join(""); }catch(e){ let h = 5381; for(const c of salt+":"+pin) h = ((h<<5)+h+c.charCodeAt(0))|0; return "x"+h; } },
    async set(pin){ store.set("mw_locksalt", Math.random().toString(36).slice(2) + Date.now()); store.set("mw_lock", await Lock.hash(pin)); },
    async check(pin){ return (await Lock.hash(pin)) === store.get("mw_lock"); },
    off(){ try{ localStorage.removeItem("mw_lock"); localStorage.removeItem("mw_locksalt"); }catch(e){} },
    hiddenAt: 0,
  };
  // mode: "unlock" | "new" | "verify" — resolves with the pin (new) or true
  function pinPad(mode, opts){
    opts = opts || {};
    return new Promise(resolve=>{
      const ov = document.createElement("div"); ov.className = "lockOv" + (mode==="unlock" ? " full" : ""); if(mode==="unlock") ov.id = "lockOv";
      let pin = "", first = null, busy = false;
      const cat = me.cat || store.get("mw_cat") || "orange";
      const title = () => mode==="unlock" ? "喵～請輸入密碼" : mode==="verify" ? (opts.title || "輸入目前的密碼") : first==null ? "設定 4 位數密碼" : "再輸入一次確認";
      ov.innerHTML = `<div class="lockCard"><div class="lockCat">${sprite(cat, mode==="unlock" ? "loaf" : "normal")}</div><b class="lockT"></b><div class="lockDots">${[0,1,2,3].map(()=>`<i>${icon("paw")}</i>`).join("")}</div><div class="lockMsg"></div>
        <div class="lockPad">${[1,2,3,4,5,6,7,8,9].map(n=>`<button data-k="${n}">${n}</button>`).join("")}<button data-k="x" class="fn">${mode==="unlock" ? "忘記" : "取消"}</button><button data-k="0">0</button><button data-k="b" class="fn">⌫</button></div></div>`;
      document.body.appendChild(ov);
      const T = ov.querySelector(".lockT"), M = ov.querySelector(".lockMsg"), D = [...ov.querySelectorAll(".lockDots i")], C = ov.querySelector(".lockCat");
      const paint = () => { T.textContent = title(); D.forEach((d,i)=>d.classList.toggle("on", i < pin.length)); };
      const face = f => { C.innerHTML = sprite(cat, f); };
      const close = v => { document.removeEventListener("keydown", onKey); ov.classList.add("bye"); setTimeout(()=>ov.remove(), 220); resolve(v); };
      const wrong = msg => { M.textContent = msg; face("surprised"); ov.querySelector(".lockDots").classList.remove("shake"); void ov.offsetWidth; ov.querySelector(".lockDots").classList.add("shake"); if(navigator.vibrate) navigator.vibrate(120); pin = ""; paint(); setTimeout(()=>face(mode==="unlock" ? "loaf" : "normal"), 900); };
      const done = async () => {
        if(mode==="new"){
          if(first==null){ first = pin; pin = ""; M.textContent = ""; paint(); return; }
          if(pin !== first){ first = null; wrong("兩次不一樣，重新設定一次喔"); return; }
          face("love"); setTimeout(()=>close(pin), 300); return;
        }
        busy = true; const ok = await Lock.check(pin); busy = false;
        if(ok){ face("love"); SFX.select && SFX.select(); setTimeout(()=>close(true), 250); } else wrong("密碼不對喔 (｡•́︿•̀｡)");
      };
      const press = k => {
        if(busy) return; SFX.key && SFX.key();
        if(k==="b"){ pin = pin.slice(0,-1); paint(); return; }
        if(k==="x"){ if(mode==="unlock") return forgot(); return close(null); }
        if(pin.length >= 4) return; pin += k; M.textContent = ""; paint(); if(pin.length===4) setTimeout(done, 120);
      };
      const forgot = () => {
        M.innerHTML = `<span class="lockForgot">輸入你們的小窩邀請碼就能重設：<input id="lkCode" maxlength="8" autocomplete="off" autocapitalize="characters"><button id="lkGo">重設</button></span>`;
        const go2 = () => { const c = (ov.querySelector("#lkCode").value || "").trim().toUpperCase(); const real = (B && B.code) || store.get("mw_code") || "";
          if(real && c === String(real).toUpperCase()){ Lock.off(); toast("密碼鎖已經關掉了，可以到設定重新設定"); close(true); } else { M.querySelector("input").value = ""; toast("邀請碼不對喔"); } };
        ov.querySelector("#lkGo").addEventListener("click", go2); ov.querySelector("#lkCode").addEventListener("keydown", e=>{ e.stopPropagation(); if(e.key==="Enter") go2(); });
      };
      const onKey = e => { if(e.target && e.target.id==="lkCode") return; if(/^[0-9]$/.test(e.key)) press(e.key); else if(e.key==="Backspace") press("b"); };
      document.addEventListener("keydown", onKey);
      ov.querySelectorAll("[data-k]").forEach(b=>b.addEventListener("click", ()=>press(b.dataset.k)));
      paint();
    });
  }
  async function showLock(){
    if(!Lock.on() || document.getElementById("lockOv")) return;
    document.body.classList.add("locked"); await pinPad("unlock"); document.body.classList.remove("locked");
  }
  document.addEventListener("visibilitychange", ()=>{
    if(!Lock.on()) return;
    if(document.visibilityState==="hidden"){ Lock.hiddenAt = Date.now(); return; }
    const a = Lock.after(); if(a < 0 || !Lock.hiddenAt) return;
    if(Date.now() - Lock.hiddenAt >= a*1000) showLock();
  });
  function lockBox(){
    const on = Lock.on(), a = Lock.after();
    return `<div class="box set"><h2>密碼鎖</h2><div class="k">打開喵的小窩要先輸入 4 位數密碼，別人拿到你的手機也看不到聊天。只會鎖你自己這支手機。</div>
      ${on ? `<div class="kbOpt"><span>離開多久要重新輸入</span><div class="seg" id="lkAfter">${[[30,"30秒"],[60,"1分鐘"],[300,"5分鐘"],[-1,"只有打開時"]].map(([v,n])=>`<button data-v="${v}" class="${a===v?"on":""}">${n}</button>`).join("")}</div></div>
        <div class="row" style="justify-content:flex-start"><button class="btn sub" id="lkChange">🔑 改密碼</button><button class="btn sub" id="lkOff">🔓 關閉密碼鎖</button></div>`
      : `<button class="btn mint" id="lkOn">🔒 設定密碼</button>`}
      <div class="k">忘記密碼的話，可以輸入你們的「邀請碼」重設。</div></div>`;
  }
  function bindLockBox(){
    const rr = () => { const sb = document.querySelector(".setHd[data-t='密碼鎖']"); render(); setTimeout(()=>{ const h = document.querySelector(".setHd[data-t='密碼鎖']"); if(h && !h.classList.contains("open")) h.click(); }, 30); };
    const on = $("lkOn"); if(on) on.addEventListener("click", async ()=>{ const pin = await pinPad("new"); if(!pin) return; await Lock.set(pin); if(B && B.code) store.set("mw_code", B.code); toast(`${sprite(me.cat||"orange","love")} 密碼鎖設定好了！`); rr(); });
    const ch = $("lkChange"); if(ch) ch.addEventListener("click", async ()=>{ if(!await pinPad("verify")) return; const pin = await pinPad("new"); if(!pin) return; await Lock.set(pin); toast("密碼換好了"); });
    const off = $("lkOff"); if(off) off.addEventListener("click", async ()=>{ if(!await pinPad("verify", { title:"輸入密碼來關閉" })) return; Lock.off(); toast("密碼鎖已關閉"); rr(); });
    const af = $("lkAfter"); if(af) af.querySelectorAll("button").forEach(b=>b.addEventListener("click", ()=>{ store.set("mw_lockafter", b.dataset.v); af.querySelectorAll("button").forEach(x=>x.classList.toggle("on", x===b)); SFX.select(); }));
  }
  // 隱私說明（新使用者開小窩畫面、設定頁都會看到）
  const PRIVACY = [
    "站長後台<b>不會顯示你們的聊天內容</b>，站長也不會去看你們的聊天。",
    "站長看得到的只有：暱稱、選的貓咪、小窩模式、最後上線時間、訊息「數量」，用來了解大家使用的狀況、處理問題和容量。",
    "站長不會用你們的邀請碼進入你們的小窩。",
    "你寫到「站長信箱」的內容，站長會看到並回覆你。",
    "想把所有資料刪掉的話，小窩裡只剩自己時可以到「設定」刪除小窩，聊天、遊戲紀錄、記事會全部一起刪除。",
  ];
  const privacyList = () => `<ul class="privList">${PRIVACY.map(t=>`<li>${t}</li>`).join("")}</ul>`;
  const privacyBox = () => `<div class="box set"><h2>隱私說明</h2>${privacyList()}</div>`;
  function viewSettings(v){
    const ps=pushState();
    v.innerHTML = `${appBox()}<div class="box set svSetBox ${SV.on && !SV.done ? "" : "hidden"}" id="svSet"><div class="svGift">${sprite("star","happy")}<div><b>填問卷，拿限定「博士貓」</b><small>大約 1～2 分鐘，幫小窩變得更好～</small></div></div><button class="btn" id="svOpen">去填問卷</button></div><div class="box set bdSetBox ${BD.ok ? "" : "hidden"}" id="bdSet"><h2>我的生日</h2><div id="bdIn"></div></div><div class="box set"><h2>我的貓</h2><div class="picks" id="pk"></div><input id="nm" maxlength="10" value="${esc(me.name)}" style="font-size:17px;padding:8px;border:3px solid var(--line);text-align:center;border-radius:0"><button class="btn" id="bSave">儲存</button></div>
      <div class="box set"><h2>小窩模式</h2><div class="modePick" id="mSet">${Object.keys(MODES).map(m=>`<button data-m="${m}" class="${roomMode===m?"on":""}">${modeArt(m)}<b>${MODES[m].name}</b></button>`).join("")}</div><div class="k">${isFam() ? "全家人會一起切換。" : "兩個人會一起切換。"}閨蜜／兄弟／家人模式會換掉情侶向的題目和用語${isFam() ? "<br>家人模式最多 6 個人，家裡超過 2 個人時不能換成其他模式" : ""}</div></div>
      <div class="box set"><h2>稱號翅膀</h2><div class="wingPick" id="wPick">${["angel","devil"].map(w=>`<button data-w="${w}" class="${roomWing===w?"on":""}"><span class="wpPrev">${ttlHtml(lvNeed(7), w, true)}</span><b>${w==="angel"?"小天使":"小惡魔"}</b></button>`).join("")}</div><div class="k">親密等級到 Lv7 就會長出小翅膀，兩個人會一起換。</div>
      <h3 class="wcH" id="dcH" ${roomWing==="devil"?"":"hidden"}>Lv40 惡魔翅膀・選顏色</h3><div class="wcPick g3" id="dcPick" ${roomWing==="devil"?"":"hidden"}>${Object.keys(D40C).map(k=>`<button data-dc="${k}" class="${roomDc===k?"on":""}"><span class="wcPrev dcPrev">${d40Html(40, "", true, k)}</span><b>${D40C[k].n}</b></button>`).join("")}</div>
      <h3 class="wcH" id="wcH" ${roomWing==="devil"?"hidden":""}>Lv40 熾天使翅膀・選顏色</h3><div class="wcPick g3" id="wcPick" ${roomWing==="devil"?"hidden":""}>${Object.keys(S40C).map(k=>`<button data-wc="${k}" class="${roomWc===k?"on":""}"><span class="wcPrev">${s40Html(40, "", true, k)}</span><b>${S40C[k].n}</b></button>`).join("")}</div>
      <div class="k">${(() => { const hh = stateCache.moqi && stateCache.moqi.state ? +stateCache.moqi.state.hearts || 0 : 0; return lvOf(hh) >= 40 ? "你們已經是 Lv40 了！選好的顏色會馬上換上" : `親密等級到 Lv40（${lvNeed(40)} 條小魚乾）會換成會發光的大翅膀，可以先選好顏色`; })()}</div>
      <h3 class="wcH">顯示的稱號</h3><div class="wcPick tlPick" id="tlPick">${tlPickHtml()}</div><div class="k">可以換回喜歡的舊稱號，之後升級也不會被換掉；Lv 數字還是顯示真正的等級。${isSolo() ? "" : isFam() ? "全家人會一起換。" : "兩個人會一起換。"}</div><h3 class="wcH">稱號的文字</h3><div class="wcPick ttlLg" id="ttlLg">${TTL_LANGS.map(([k, n]) => `<button data-tlg="${k}" class="${ttlLang()===k?"on":""}"${k==="auto"?"":" data-noi18n"}>${n}</button>`).join("")}</div><div class="k">例如介面用中文、稱號用日文。只改這支手機看到的，不會改到別人。</div>
      <button class="btn sub" id="wBook" style="margin-top:8px">${icon("star")} 看所有稱號</button></div>
      <div class="box set"><h2>整體風格</h2><div class="sthemes" id="sthm">${SITE_THEMES.map(([id,n,bg,pa,ln,ac,sh])=>`<button data-st="${id}" class="${(store.get("mw_theme")||"cream")===id?"on":""}"><span class="stPrev" style="background-color:${bg};background-image:linear-gradient(${ln}14 1px,transparent 1px),linear-gradient(90deg,${ln}14 1px,transparent 1px)"><b style="background:${pa};border-color:${ln};box-shadow:2px 2px 0 ${sh}"></b><i style="background:${ac};border-color:${ln}"></i><s>${icon("heart",{K:ac,W:pa,O:ln})}</s></span>${n}</button>`).join("")}</div></div>
      <div class="box set"><h2>字體</h2><div class="fontPick" id="fPick"><button data-f="pixel" class="${store.get("mw_font")==="sys"?"":"on"}" style="font-family:Cubic11">像素字 喵的小窩</button><button data-f="sys" class="${store.get("mw_font")==="sys"?"on":""}" style="font-family:-apple-system,'PingFang TC','Noto Sans TC',sans-serif">一般字 喵的小窩</button></div><div class="k fszK">字體大小（整個畫面一起放大）</div><div class="fszPick" id="fszPick">${FSZ.map(([v,n,f])=>`<button data-fsz="${v}" class="${fszCur()===v?"on":""}"><b style="font-size:${f}px">喵</b>${n}</button>`).join("")}</div></div>
      <div class="box set"><h2>聊天背景</h2><div class="walls" id="wls">${WALLS.map(([id,n])=>`<button data-w="${id}" class="${(store.get("mw_wall")||"paws")===id?"on":""}"><span class="wv" data-wall="${id}"><span class="chat"><span class="list"></span></span></span>${n}</button>`).join("")}</div><button class="btn sub wpAdj ${store.get("mw_wall")==="photo" && store.get("mw_wall_src") ? "" : "hidden"}" id="wpAdj">${icon("camera")} 調整照片的位置和大小</button>
        <div class="k">「我的照片」可以選一張你們的合照當背景（只存在這支手機）。</div></div>
      <div class="box set"><h2>聊天紀錄</h2><div class="k">把聊天室的對話存成一個網頁檔，用手機或電腦打開就是小窩的聊天泡泡，可以留著回味。</div><button class="btn sub" id="bExport">${icon("chat")} 匯出聊天紀錄</button></div>
      <div class="box set"><h2>通知</h2><div class="k">${ps==="on"?(isSolo()?"✅ 已開啟：記事提醒時間到了手機會跳通知":"✅ 已開啟：ta 傳訊息時你的手機會跳通知"):ps==="denied"?"❌ 通知被封鎖了，請到手機的瀏覽器設定裡允許通知":ps==="ios-home"?"📱 iPhone 要先把這個網頁「加入主畫面」，從主畫面圖示打開後才能開通知":ps==="unsupported"?"這個瀏覽器不支援通知，請用 Chrome（Android）或 Safari 加入主畫面（iPhone）":"還沒開啟"}</div>
        ${ps!=="on"&&ps!=="unsupported"&&ps!=="ios-home"?`<button class="btn mint" id="bPush2">開啟通知</button>`:""}${ps==="on"?`<button class="btn mint" id="bSelfTest" style="margin-bottom:8px">🔔 傳一則測試通知給自己</button>${isSolo()?"":`<button class="btn sub" id="bTest">傳一則測試訊息給 ta</button>`}`:""}${store.get("mw_diag")==="1"?'<div class="k" id="pdg" style="margin:8px 0 0;cursor:pointer"></div>':""}<button class="btn sub" id="bPushHelp" style="margin-top:8px">🤔 收不到通知？看這裡</button>${ps==="on"?`<button class="btn sub" id="bPushOff" style="margin-top:8px">🔕 關掉通知</button>`:""}</div>
      <div class="box set"><h2>邀請碼</h2><div class="code" style="text-align:center">${esc(B.code||"")}</div><div class="k">${pw()}打開網址後輸入這組碼就能加入。${isAdmin ? "" : "換手機時，用同一個名字再輸入一次即可。"}</div>${isAdmin ? `<div class="k">換手機請用 Google 登入，或連結另一台裝置。</div>` : ""}<div class="k">邀請碼不要給不認識的人，截圖分享時記得遮起來。</div><button class="btn sub" id="bInv2">傳邀請連結</button><button class="btn sub" id="bNewCode" style="margin-top:8px">換一組新的邀請碼</button><div class="k">覺得邀請碼被別人知道了就換掉，舊的馬上不能用。已經在小窩裡的人不受影響。</div></div>
      <div class="box set hidden" id="gSet"><h2>Google 帳號</h2><div id="gSetIn"></div></div>${moveBox()}
      ${lockBox()}
      ${privacyBox()}
      <div class="box set"><h2>其他</h2><div class="row" style="justify-content:flex-start"><button class="btn sub" id="bSnd">${SFX.on?"♪ 音效 開":"♪ 音效 關"}</button><button class="btn sub" id="bTour">新手導覽</button><button class="btn sub" id="bTapFx">${store.get("mw_tapfx")!=="0"?"點螢幕特效 開":"點螢幕特效 關"}</button><button class="btn sub" id="bLob">${lobOff()?"配對提醒 關":"配對提醒 開"}</button><button class="btn sub" id="bNews">📢 更新紀錄</button><button class="btn sub" id="bThx">💌 感謝走廊</button>${xmasDeco() ? `<button class="btn sub" id="bSnow">${store.get("mw_snow")!=="0"?"下雪 開":"下雪 關"}</button>` : ""}${xmasOn() ? `<button class="btn sub" id="bXmBgm" data-xmbgm>${xmBgmLabel()}</button>` : ""}${isAdmin ? `<button class="btn sub" id="bXmPrev">${store.get("mw_xmasPrev")==="1"?"聖誕預覽 開":"聖誕預覽 關"}</button><button class="btn sub" id="bXmEve">${store.get("mw_xmasEve")==="1"?"聖誕夜預覽 開":"聖誕夜預覽 關"}</button><button class="btn sub" id="bQsPrev">${store.get("mw_qsPrev")==="1"?"任務卡預覽 開":"任務卡預覽 關"}</button><button class="btn sub" id="bTyPrev">${store.get("mw_tyPrev")==="1"?"湯圓預覽 開":"湯圓預覽 關"}</button>` : ""}${isAdmin ? `<button class="btn sub" id="bLangPv">選語言預覽</button>` : ""}${(isAdmin || LANG_OPEN) ? `<button class="btn sub" id="bLang" data-noi18n>🌐 ${({zh:"語言：繁體中文",zhs:"语言：简体中文",yue:"語言：廣東話",en:"Language: English",ja:"言語：日本語",ko:"언어: 한국어"})[(window.I18N&&I18N.lang)||"zh"]}</button>` : ""}<button class="btn sub" id="bReload">重新整理</button><a class="btn sub" href="about.html" style="text-decoration:none;color:inherit">📜 網站聲明</a></div>
        <div class="fbRow"><button class="btn sub" id="bFeedback">📮 站長信箱・回報問題${fbUnread ? ` <span class="fbDot">${fbUnread}</span>` : ""}</button><div class="k">遇到 bug、有建議，或想請站長幫忙，都可以寫給站長。</div></div>
        <div class="delNest">${members.length > 1 ? `<button class="btn sub" id="bDelNest">${isFam() ? "離開這個家" : "離開小窩"}</button><div class="k">${isFam() ? "只有你會離開，家裡其他人的聊天和紀錄都會留著。" : "只有你會離開，對方的聊天和紀錄都會留著。"}</div><div class="k">小窩裡還有別人的時候，為了安全不能一個人刪掉整個小窩。</div>` : `<button class="btn sub" id="bDelNest">🗑 刪除小窩</button><div class="k">把這個小窩的聊天、遊戲紀錄、記事本全部刪掉，刪了就救不回來。</div>`}</div>
        </div>`;
    let pick = me.cat||"orange";
    const drawPk=()=>{ const pk=$("pk"); if(!pk) return; const star = SV.done || me.cat==="star" || PC.cats;
      pk.innerHTML=COLORS.map(c=>`<button class="${c===pick?"on":""}" data-c="${c}">${sprite(c,"normal")}</button>`).join("")
        + (star ? `<button class="${pick==="star"?"on":""} svPk" data-c="star">${sprite("star","normal")}<i>限定</i></button>` : SV.on ? `<button class="svPk lock" data-sv="1">${sprite("star","normal")}<i>填問卷</i></button>` : "")
        + (GIFT.has.has("pj") || me.cat==="pj" || PC.cats ? `<button class="${pick==="pj"?"on":""} svPk" data-c="pj">${sprite("pj","normal")}<i>限定</i></button>` : "")
        + [...new Set((PC.cats ? [1,2,3,4,5,6,7,8,9] : BD.cols).map(i=>"bd"+i).concat(Pix.isBd(me.cat) ? [me.cat] : []))].map(c=>`<button class="${pick===c?"on":""} svPk bdPk" data-c="${c}">${sprite(c,"normal")}<i>壽星</i></button>`).join("")
        + (BD.ok && !PC.cats && !BD.cols.length && !Pix.isBd(me.cat) ? `<button class="svPk lock bdPk" data-bdl="1">${sprite("bd1","normal")}<i>生日限定</i></button>` : "")
        + [...new Set(pcOwned().concat(Pix.isPc(me.cat) ? [me.cat] : []))].map(c=>`<button class="${pick===c?"on":""} svPk" data-c="${c}">${sprite(c,"normal")}<i>${PC.all ? Pix.PC_N[+c.slice(2)-1] : "乞丐貓"}</i></button>`).join("")
        + (PC.ok && !PC.all && !PC.col ? `<button class="svPk lock" data-pcg="1">${sprite("pc1","normal")}<i>禮物盒</i></button>` : "")
        + (QS.got ? Pix.QN_IDS.map((c, i) => `<button class="${pick===c?"on":""} svPk qnPk" data-c="${c}">${sprite(c,"normal")}<i>${Pix.QN_COL[i][0]}</i></button>`).join("")
          : Pix.isQn(pick) ? `<button class="on svPk qnPk" data-c="${pick}">${sprite(pick,"normal")}<i>女王</i></button>` : QS.on ? `<button class="svPk lock qnPk" data-qs="1">${sprite("qn1","normal")}<i>任務限定</i></button>` : "")
        + (TY.all ? Pix.TY_IDS : TY.c ? ["ty" + TY.c] : Pix.isTy(me.cat) ? [me.cat] : []).map(c => `<button class="${pick===c?"on":""} svPk" data-c="${c}">${sprite(c,"normal")}<i>湯圓</i></button>`).join("")
          + (!TY.all && !TY.c && !Pix.isTy(me.cat) && TY.ok && TY.on ? `<button class="svPk lock" data-ty="1">${sprite("ty1","normal")}<i>冬至限定</i></button>` : "")
        + (wtCan() && WT.id ? `<button class="${pick===WT.id?"on":""} svPk" data-c="${WT.id}">${sprite(WT.id,"normal")}<i>冬季</i></button><button class="svPk wtPkE" data-wte="1"><b>畫畫</b><i>冬季喵喵</i></button>`
          : Pix.isWt(me.cat) ? `<button class="on svPk" data-c="${me.cat}">${sprite(me.cat,"normal")}<i>冬季</i></button>` : WT.ok && WT.on ? `<button class="svPk lock" data-wt="1">${Winter.draw(Winter.DEF,"normal")}<i>冬季限定</i></button>` : "")
        + (isAdmin || MDG.ok || Pix.isMd(me.cat) ? [...new Set((isAdmin || MDG.ok ? Pix.MD_IDS : []).concat(Pix.isMd(me.cat) ? [me.cat] : []))].map(c=>`<button class="${pick===c?"on":""} svPk" data-c="${c}">${sprite(c,"normal")}<i>女僕</i></button>`).join("") : "");
      if(MDG.vip){ pk.querySelectorAll(".svPk.lock").forEach(b => b.remove()); const has = new Set([...pk.querySelectorAll("[data-c]")].map(b => b.dataset.c));   // VIP 小窩：上面沒列到的限定貓（以後的新貓）也放上來
        pk.insertAdjacentHTML("beforeend", Pix.SPECIAL.filter(c => !has.has(c)).map(c=>`<button class="${pick===c?"on":""} svPk" data-c="${c}">${sprite(c,"normal")}<i>VIP</i></button>`).join("")); }
      pk.querySelectorAll("[data-c]").forEach(b=>b.addEventListener("click",()=>{pick=b.dataset.c;drawPk();}));
      const lk=pk.querySelector("[data-sv]"); if(lk) lk.addEventListener("click", ()=>{ SFX.tap(); svDeclined = true; svForm(false); });
      const pg=pk.querySelector("[data-pcg]"); if(pg) pg.addEventListener("click", ()=>{ SFX.tap(); pcGiftOpen(true); });
      const qg=pk.querySelector("[data-qs]"); if(qg) qg.addEventListener("click", ()=>{ SFX.tap(); questOpen(); });
      const tyg=pk.querySelector("[data-ty]"); if(tyg) tyg.addEventListener("click", ()=>{ SFX.tap(); tyOpen(); });
      pk.querySelectorAll("[data-wt],[data-wte]").forEach(b => b.addEventListener("click", ()=>{ SFX.tap(); wtOpen(); }));
      const bl=pk.querySelector("[data-bdl]"); if(bl) bl.addEventListener("click", ()=>{ SFX.tap(); const b=$("bdSet"); if(b){ setOpen.add("我的生日"); const h=b.querySelector(".setHd"); if(h && h._paint) h._paint(); b.scrollIntoView({behavior:"smooth",block:"center"}); b.classList.remove("flash"); void b.offsetWidth; b.classList.add("flash"); } toast(BD.md ? "生日前後 7 天就能挑一隻壽星貓喔" : "先在上面填生日，生日前後 7 天就能挑一隻喔"); }); };
    bdSetBox(); bdLoad().then(()=>{ if($("pk")) drawPk(); bdSetBox(); });
    giftLoad().then(()=>{ if($("pk")) drawPk(); });
    pcLoad().then(()=>{ if($("pk")) drawPk(); });
    mdgLoad().then(()=>{ if($("pk")) drawPk(); });
    qsLoad().then(()=>{ if($("pk")) drawPk(); });
    tyLoad().then(()=>{ if($("pk")) drawPk(); });
    wtLoad().then(()=>{ if($("pk")) drawPk(); });
    drawPk(); svLoad().then(()=>{ if($("pk")) drawPk(); const sb=$("svSet"); if(sb) sb.classList.toggle("hidden", !(SV.on && !SV.done)); });
    $("bSave").addEventListener("click", async()=>{ const n=$("nm").value.trim().slice(0,10); if(!n) return; const oc = me.cat; me.name=n; me.cat=pick; store.set("mw_name",n); store.set("mw_cat",pick); let ok = true; try{ await B.updateMe({name:n,cat:pick}); }catch(e){ ok = false; } if(!ok){ me.cat = oc; store.set("mw_cat", oc); } B.track({name:n,cat:me.cat}); lastHdr=""; renderHeader(); toast(ok ? `${sprite(pick,"wave")} 已儲存！` : "沒有存成功，請再按一次儲存"); });
    const svo=$("svOpen"); if(svo) svo.addEventListener("click", ()=>{ SFX.select(); svDeclined = true; svForm(false); });
    const b2=$("bPush2"); if(b2) b2.addEventListener("click", ()=>enablePush().then(()=>render()));
    const bst=$("bSelfTest"); if(bst) bst.addEventListener("click", async ()=>{
      SFX.tap(); bst.disabled = true;
      try{ await subscribePush(); }catch(e){}
      const ok = B.memoSet ? await B.memoSet("test-"+me.uid, "🔔 測試通知：收到這則就代表通知正常！", new Date().toISOString(), [me.uid]).catch(()=>false) : false;
      if(ok) toast("送出了！把螢幕關掉等 1 分鐘，看看會不會跳出通知 🐾<br>沒收到的話，按下面的「收不到通知？」", 8000);
      else toast("要先在 Supabase 跑 update_9_memo.sql，才能傳測試通知給自己喔", 6000);
      setTimeout(()=>{ if(bst.isConnected) bst.disabled = false; }, 60000);
    });
    const pdg=$("pdg"); if(pdg){ pdg.addEventListener("click", ()=>showPushDiag(pdg)); showPushDiag(pdg); }
    const bpo=$("bPushOff"); if(bpo) bpo.addEventListener("click", async ()=>{ if(!confirm(isSolo() ? "確定要關掉通知嗎？關掉後記事提醒時間到了手機不會跳通知。" : "確定要關掉通知嗎？關掉後 ta 傳訊息時手機不會跳通知。")) return; bpo.disabled = true; SFX.tap(); await disablePush(); render(); });
    const bthx=$("bThx"); if(bthx) bthx.addEventListener("click", ()=>{ SFX.tap(); go("thanks"); });
    const bxb=$("bXmBgm"); if(bxb) bxb.addEventListener("click", ()=>{ SFX.tap(); xmBgmToggle(); });
    const bsn=$("bSnow"); if(bsn) bsn.addEventListener("click", e=>{ const on = store.get("mw_snow")==="0"; store.set("mw_snow", on?"1":"0"); e.target.textContent = on?"下雪 開":"下雪 關"; SFX.tap(); xmasApply(); });
    const bxp=$("bXmPrev"); if(bxp) bxp.addEventListener("click", ()=>{ store.set("mw_xmasPrev", store.get("mw_xmasPrev")==="1"?"0":"1"); SFX.tap(); xmasApply(); render(); });
    const blp=$("bLangPv"); if(blp) blp.addEventListener("click", ()=>{ SFX.tap(); langPick(null, true); });
    const blg=$("bLang"); if(blg) blg.addEventListener("click", ()=>{ SFX.tap(); langPick(null, true); });
    const btp=$("bTyPrev"); if(btp) btp.addEventListener("click", ()=>{ store.set("mw_tyPrev", store.get("mw_tyPrev")==="1"?"0":"1"); SFX.tap(); render(); toast(store.get("mw_tyPrev")==="1" ? "首頁會出現湯圓卡，可以一直重包（只有站長看得到）" : "湯圓預覽關了"); });
    const bqp=$("bQsPrev"); if(bqp) bqp.addEventListener("click", ()=>{ store.set("mw_qsPrev", store.get("mw_qsPrev")==="1"?"0":"1"); SFX.tap(); render(); toast(store.get("mw_qsPrev")==="1" ? "首頁會出現任務卡（只有站長看得到）" : "任務卡預覽關了"); });
    const bxe=$("bXmEve"); if(bxe) bxe.addEventListener("click", ()=>{ store.set("mw_xmasEve", store.get("mw_xmasEve")==="1"?"0":"1"); SFX.tap(); xmasApply(); render(); });
    const bph=$("bPushHelp"); if(bph) bph.addEventListener("click", ()=>showPushHelp());
    const bt=$("bTest"); if(bt) bt.addEventListener("click", ()=>{ sendMsg("（測試通知）喵～收到了嗎？","text"); toast("已送出，看看 ta 的手機有沒有跳通知"); });
    $("bInv2").addEventListener("click", shareInvite); bindLockBox();
    $("bNewCode") && $("bNewCode").addEventListener("click", async e => { const b = e.currentTarget;
      if(!b.dataset.arm){ b.dataset.arm = 1; b.textContent = "再按一次就換（舊的會失效）"; setTimeout(() => { if(b.isConnected && !b.disabled){ delete b.dataset.arm; b.textContent = "換一組新的邀請碼"; } }, 4000); return; }
      b.disabled = true; let r = null; try{ r = await B.rpc("nest_new_code"); }catch(err){}
      if(r && r.ok && r.code){ B.code = r.code; SFX.select && SFX.select(); toast(`換好了！新的邀請碼是 ${esc(r.code)}`, 5000); render(); return; }
      b.disabled = false; delete b.dataset.arm; b.textContent = "換一組新的邀請碼";
      toast(r && r.error === "slow" ? "換太多次了，10 分鐘後再試" : !r ? "這個功能還在準備中，等一下再試" : "沒有換成功，請再試一次"); });
    // wallpaper previews reuse the real CSS by scoping data-wall on each swatch
    $("wls").querySelectorAll(".wv").forEach(v=>{ const id=v.dataset.wall; v.querySelector(".list").style.cssText = wallCss(id); });
    { const be=$("bExport"); if(be) be.addEventListener("click", ()=>{ SFX.tap(); chatExportOpen(); }); }
    { const adj=$("wpAdj"); if(adj) adj.addEventListener("click", async ()=>{ SFX.tap(); const ok = await wallEditor(store.get("mw_wall_src"), wallPos()); if(ok){ $("wls").querySelectorAll(".wv").forEach(v=>{ v.querySelector(".list").style.cssText = wallCss(v.dataset.wall); }); toast(`${sprite(me.cat||"orange","love")} 聊天背景調整好了！`); } }); }
    $("wls").querySelectorAll("button").forEach(b=>b.addEventListener("click", async ()=>{
      const id=b.dataset.w;
      if(id==="photo"){ const ok = await pickWallPhoto(); if(!ok) return; } else { store.set("mw_wall", id); applyWall(); }
      const adj=$("wpAdj"); if(adj) adj.classList.toggle("hidden", !(id==="photo" && store.get("mw_wall_src")));
      $("wls").querySelectorAll("button").forEach(x=>x.classList.toggle("on", x===b)); SFX.select();
      $("wls").querySelectorAll(".wv").forEach(v=>{ v.querySelector(".list").style.cssText = wallCss(v.dataset.wall); });
      toast(`${sprite(me.cat||"orange","love")} 聊天背景換好了！`);
    }));
    $("bSnd").addEventListener("click", e=>{ SFX.toggle(); e.target.textContent = SFX.on?"♪ 音效 開":"♪ 音效 關"; });
    $("bTour").addEventListener("click", ()=>{ SFX.tap(); tourStart(); });
    $("bTapFx").addEventListener("click", e=>{ const on = store.get("mw_tapfx")==="0"; store.set("mw_tapfx", on ? "1" : "0"); e.target.textContent = on ? "點螢幕特效 開" : "點螢幕特效 關"; toast(on ? "點螢幕會冒出小貓掌" : "點螢幕不會再冒出小貓掌了"); });
    $("bLob").addEventListener("click", e=>{ const off = !lobOff(); try{ localStorage.setItem("mw_lobOff", off ? "1" : "0"); }catch(_){} e.target.textContent = off ? "配對提醒 關" : "配對提醒 開"; toast(off ? "不會再跳出「有喵友在等配對」" : "有喵友在等配對時會提醒你"); lobbyPaint(); });
    $("bDelNest").addEventListener("click", ()=>askDeleteNest());
    $("bFeedback").addEventListener("click", ()=>askFeedback());
    const bis=$("bInstS"); if(bis) bis.addEventListener("click", doInstall);
    $("bMove") && $("bMove").addEventListener("click", copyMove);
    $("bLink").addEventListener("click", linkShow);
    gLoad().then(gSetPaint).catch(() => {});
    $("bReload").addEventListener("click", ()=>location.reload());
    $("bNews").addEventListener("click", ()=>{ SFX.tap(); showNews(true); });
    setTimeout(newsDot, 0);
    setTimeout(()=>collapseSettings(v), 0);
    $("mSet").querySelectorAll("[data-m]").forEach(b=>b.addEventListener("click", async ()=>{ const m=b.dataset.m; if(m===roomMode) return;
      if(roomMode==="family" && members.length > 2){ SFX.miss(); toast(`家裡有 ${members.length} 個人，其他模式最多 2 個人，所以不能換喔`); return; }
      SFX.select();
      await update("room", st=>Object.assign(st||{}, { mode:m })); roomMode = m; $("mSet").querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b)); toast(`換成${MODES[m].name}了`); }));
    $("wBook") && $("wBook").addEventListener("click", ()=>{ SFX.tap(); lvBook(); });
    $("wPick") && $("wPick").querySelectorAll("[data-w]").forEach(b=>b.addEventListener("click", async ()=>{ const w = b.dataset.w; if(w===roomWing) return; SFX.select();
      roomWing = w; $("wPick").querySelectorAll("[data-w]").forEach(x=>x.classList.toggle("on", x===b)); lastHdr = ""; renderHeader();
      ["dcH","dcPick"].forEach(id=>{ const e=$(id); if(e) e.hidden = w!=="devil"; }); ["wcH","wcPick"].forEach(id=>{ const e=$(id); if(e) e.hidden = w==="devil"; });
      // 以前存檔失敗也會說「換好了」，重新打開又變回原本的翅膀 → 失敗就改回來並老實說
      let ok = null; try{ ok = await update("room", st=>Object.assign(st||{}, { wing:w })); }catch(e){}
      if(!ok || ok.wing !== w){ const back = w === "devil" ? "angel" : "devil"; roomWing = back; $("wPick") && $("wPick").querySelectorAll("[data-w]").forEach(x=>x.classList.toggle("on", x.dataset.w===back)); lastHdr = ""; renderHeader();
        ["dcH","dcPick"].forEach(id=>{ const e=$(id); if(e) e.hidden = back!=="devil"; }); ["wcH","wcPick"].forEach(id=>{ const e=$(id); if(e) e.hidden = back==="devil"; });
        SFX.miss(); if(updErr !== "net") toast("翅膀沒有換成功，請再按一次"); return; }
      { const tb = $("tlPick"); if(tb){ tb.innerHTML = tlPickHtml(); tlBind(); } }
      toast(`換成${w==="angel"?"小天使":"小惡魔"}翅膀了`); }));
    const tlBind = () => { const box = $("tlPick"); if(!box) return; box.querySelectorAll("[data-tl]").forEach(b=>b.addEventListener("click", async ()=>{ const v = +b.dataset.tl, was = roomTl; if(v === (roomTl && roomTl < lvOf(myHearts()) ? roomTl : 0)) return; SFX.select();
      roomTl = v; box.querySelectorAll("[data-tl]").forEach(x=>x.classList.toggle("on", x===b)); renderMeter();
      let ok = null; try{ ok = await update("room", st=>Object.assign(st||{}, { tl:v })); }catch(e){}
      if(!ok || validTl(ok.tl) !== v){ roomTl = was; box.innerHTML = tlPickHtml(); tlBind(); renderMeter(); SFX.miss(); if(updErr !== "net") toast("稱號沒有換成功，請再按一次"); return; }
      toast(v ? "換好稱號了，升級也不會被換掉" : "稱號會跟著等級自動換"); })); };
    tlBind();
    $("ttlLg") && $("ttlLg").querySelectorAll("[data-tlg]").forEach(b=>b.addEventListener("click", ()=>{ const v = b.dataset.tlg; if(v === ttlLang()) return; SFX.select();
      if(v === "auto") localStorage.removeItem("mw_ttlLang"); else store.set("mw_ttlLang", v);
      $("ttlLg").querySelectorAll("[data-tlg]").forEach(x=>x.classList.toggle("on", x===b)); lastHdr = ""; renderHeader(); renderMeter();
      document.querySelectorAll("#wPick [data-w]").forEach(x=>{ const pv = x.querySelector(".wpPrev"); if(pv) pv.innerHTML = ttlHtml(lvNeed(7), x.dataset.w, true); });
      { const tb = $("tlPick"); if(tb){ tb.innerHTML = tlPickHtml(); tlBind(); } }
      toast("稱號的文字換好了"); }));
    $("dcPick") && $("dcPick").querySelectorAll("[data-dc]").forEach(b=>b.addEventListener("click", async ()=>{ const c = b.dataset.dc; if(c===roomDc) return; SFX.select();
      roomDc = c; $("dcPick").querySelectorAll("[data-dc]").forEach(x=>x.classList.toggle("on", x===b)); lastHdr = ""; renderHeader(); renderMeter();
      try{ await update("room", st=>Object.assign(st||{}, { dc:c })); }catch(e){} toast(`Lv40 惡魔翅膀換成「${D40C[c].n}」了`); }));
    $("wcPick") && $("wcPick").querySelectorAll("[data-wc]").forEach(b=>b.addEventListener("click", async ()=>{ const c = b.dataset.wc; if(c===roomWc) return; SFX.select();
      roomWc = c; $("wcPick").querySelectorAll("[data-wc]").forEach(x=>x.classList.toggle("on", x===b)); lastHdr = ""; renderHeader(); renderMeter();
      try{ await update("room", st=>Object.assign(st||{}, { wc:c })); }catch(e){} toast(`Lv40 翅膀換成「${S40C[c].n}」了`); }));
    v.querySelectorAll("[data-tog]").forEach(b=>b.addEventListener("click", ()=>{ const k = b.dataset.tog, on = store.get(k)==="0"; store.set(k, on?"1":"0"); b.classList.toggle("on", on); SFX.select(); }));
    $("fszPick").querySelectorAll("[data-fsz]").forEach(b=>b.addEventListener("click", ()=>{ const v=b.dataset.fsz; if(v===fszCur()) return; store.set("mw_fsz", v); SFX.select(); if(window.__zoomApply) window.__zoomApply(); $("fszPick").querySelectorAll("button").forEach(x=>x.classList.toggle("on", x===b)); toast(v==="1"?"字體改回標準":"字體變大了"); }));
    $("fPick").querySelectorAll("[data-f]").forEach(b=>b.addEventListener("click", ()=>{ store.set("mw_font", b.dataset.f); applyFont(); SFX.select(); $("fPick").querySelectorAll("button").forEach(x=>x.classList.toggle("on", x===b)); }));
    $("sthm").querySelectorAll("[data-st]").forEach(b=>b.addEventListener("click", ()=>{ store.set("mw_theme", b.dataset.st); applyTheme(); SFX.select(); $("sthm").querySelectorAll("button").forEach(x=>x.classList.toggle("on", x===b)); }));
  }
  // settings: every section folds away behind its title; tap the title to open it
  const setOpen = new Set();
  function setSummary(t){
    const th = SITE_THEMES.find(x=>x[0]===(store.get("mw_theme")||"cream")), kt = KB_THEMES.find(x=>x[0]===(store.get("mw_kb")||"strawberry")),
          an = KB_ANIMS.find(x=>x[0]===(store.get("mw_anim")||"jelly")), wl = WALLS.find(x=>x[0]===(store.get("mw_wall")||"paws"));
    return ({ "稱號翅膀": roomWing==="devil" ? "小惡魔" : "小天使", "我的生日": BD.md ? bdTxt(BD.md) + (BD.can && !BD.got ? "・可以領壽星貓！" : "") : "還沒填", "我的貓": me.name||"", "小窩模式": MI().name, "整體風格": th?th[1]:"", "字體": (store.get("mw_font")==="sys"?"一般字":"像素字") + (fszCur()!=="1" ? "・" + FSZ.find(x=>x[0]===fszCur())[1] : ""),
      "鍵盤設定": ({s:"小",m:"中",l:"大"})[store.get("mw_kbsize")||"m"]+"鍵", "鍵盤配色": kt?kt[1]:"", "打字動畫": an?an[1]:"", "聊天背景": wl?wl[1]:"", "通知": pushState()==="on"?"已開啟":"未開啟", "邀請碼": B.code||"", "下載 App": standalone ? "已下載" : "還沒下載", "換手機": "邀請碼＋暱稱", "Google 帳號": GG.linked ? `已綁定・${GG.n || 1} 個帳號` : "還沒綁定", "密碼鎖": Lock.on() ? "已開啟" : "未開啟" })[t] || "";
  }
  const SET_ICON = { "稱號翅膀":()=>WING_SVG[roomWing]("#8a7cf0"), "我的生日":()=>sprite(Pix.isBd(me.cat) ? me.cat : "bd1","happy",{plain:true}), "我的貓":()=>sprite(me.cat||"orange","happy"), "小窩模式":()=>icon("heart"), "整體風格":()=>icon("star"), "字體":()=>icon("chat"), "鍵盤設定":()=>icon("keys"), "鍵盤配色":()=>icon("star",{Y:"#f0708d"}),
    "打字動畫":()=>icon("spark"), "聊天背景":()=>icon("paw"), "聊天紀錄":()=>icon("chat"), "通知":()=>icon("bell"), "邀請碼":()=>icon("home"), "換手機":()=>icon("phone"), "Google 帳號":()=>icon("lock"), "下載 App":()=>icon("home"), "密碼鎖":()=>icon("lock"), "其他":()=>icon("gear") };
  function collapseSettings(v){
    // 單人模式：沒有模式切換、邀請碼、聊天背景；其他模式不能切成單人
    v.querySelectorAll(".box.set").forEach(box=>{ const h = box.querySelector("h2"), t = h ? I18N.zh(h) : "";
      if(isSolo() && ["小窩模式","邀請碼","聊天背景","聊天紀錄"].includes(t)) box.remove(); });
    if(!isSolo()) v.querySelectorAll('#mSet [data-m="solo"]').forEach(x=>x.remove());
    v.querySelectorAll(".box.set").forEach(box=>{
      if(box.dataset.folded) return; box.dataset.folded = "1";
      const kids = [...box.childNodes]; let body = null;
      kids.forEach(n=>{
        if(n.nodeType===1 && n.tagName==="H2"){
          const t = I18N.zh(n); n.removeAttribute("style");
          const hd = document.createElement("button"); hd.className = "setHd"; hd.dataset.t = t;
          hd.innerHTML = `<span class="shI">${SET_ICON[t]?SET_ICON[t]():""}</span><b>${esc(t)}</b><i class="shSum"${t === "我的貓" ? " data-noi18n" : ""}></i><span class="shArr">▸</span>`;
          body = document.createElement("div"); body.className = "setBody"; n.replaceWith(hd); hd.after(body);
          const bd = body;
          const paint = ()=>{ const open = setOpen.has(t); bd.classList.toggle("hidden", !open); hd.classList.toggle("open", open); hd.querySelector(".shArr").textContent = open?"▾":"▸"; hd.querySelector(".shSum").textContent = open ? "" : setSummary(t); };
          hd.addEventListener("click", ()=>{ setOpen.has(t) ? setOpen.delete(t) : setOpen.add(t); SFX.tap(); paint(); });
          hd._paint = paint; paint();
        } else if(body && !(n.nodeType===3 && !n.textContent.trim())) body.appendChild(n);
      });
    });
    { const h = v.querySelector('.setHd[data-t="通知"]'); if(h){ let n=0, tm=0; h.addEventListener("click", ()=>{ n++; clearTimeout(tm); tm=setTimeout(()=>n=0, 2500); if(n>=5){ n=0; store.set("mw_diag", store.get("mw_diag")==="1" ? "0" : "1"); render(); } }); } }   // 連點「通知」標題 5 次：顯示／隱藏推播診斷（只有需要查問題的人才會知道）
    v.addEventListener("click", ()=>setTimeout(()=>v.querySelectorAll(".setHd").forEach(h=>h._paint && h._paint()), 60));
  }
  function previewAnim(btn){
    // play the chosen animation on a little demo keyboard key
    let host = document.getElementById("animDemo");
    if(!host){ host=document.createElement("div"); host.id="animDemo"; btn.closest(".set").appendChild(host); }
    host.innerHTML=""; const k = IME.mount(host, { dictUrl:"zhuyin.txt", anim: ()=>store.get("mw_anim")||"jelly", art: kbArt(), phrases:[], emojis:[], commit(){}, backspace(){}, send(){}, fx(k){ SFX.kb(k); } });
    const key = host.querySelector('.k[data-k="ㄇ"]'); if(key){ setTimeout(()=>key.dispatchEvent(new PointerEvent("pointerdown",{bubbles:true})), 60); }
  }
  async function shareInvite(){
    const url = location.origin + location.pathname + "?join=" + encodeURIComponent(B.code||"");
    const text = isFam() ? `來我們家的喵的小窩 🐾 邀請碼：${B.code}\n${url}` : `來我們的喵的小窩玩 🐾 邀請碼：${B.code}\n${url}`;
    try{ if(navigator.share){ await navigator.share({ title:"喵的小窩", text, url }); return; } }catch(e){ if(e && e.name==="AbortError") return; }
    try{ await navigator.clipboard.writeText(text); toast("邀請連結已複製，貼給 ta 吧！"); }catch(e){ toast("邀請碼："+esc(B.code||""), 6000); }
  }

  // ---------- push notifications ----------
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform==="MacIntel" && navigator.maxTouchPoints>1);
  // 從脆、IG、LINE、FB 點連結進來時，是那個 App 裡面的瀏覽器，跟手機的 Chrome／Safari 是分開的（換過去小窩會找不到）
  const inAppName = (()=>{ const u=navigator.userAgent||""; return /Barcelona|Threads/i.test(u)?"脆":/Instagram/i.test(u)?"IG":/\bLine\//i.test(u)?"LINE":/FBAN|FBAV|FB_IAB/i.test(u)?"Facebook":/MicroMessenger/i.test(u)?"微信":""; })();
  // 網址帶遊戲（12/26 宣傳用）：?g=ftarot 或 #game-ftarot → 開好小窩直接進那個遊戲
  function wantGame(){ try{ const id = new URLSearchParams(location.search).get("g") || (/^#game-(\w+)$/.exec(location.hash) || [])[1]; return games.find(g => g.id === id && !g.hidden && !g.owner && !g.wip) || null; }catch(e){ return null; } }
  // 換瀏覽器時把要玩的遊戲一起帶過去（# 後面的帶不過去，改放 ?g=）
  const outSearch = () => { try{ const q = new URLSearchParams(location.search), g = wantGame(); if(g) q.set("g", g.id); const t = q.toString(); return t ? "?" + t : ""; }catch(e){ return location.search; } };
  const outBtn = !isIOS || inAppName === "LINE";   // iPhone 只有 LINE 能一鍵換到外面的瀏覽器
  function openOutside(){
    const sr = outSearch(), url = location.origin + location.pathname + sr;
    if(inAppName==="LINE"){ location.href = url + (sr ? "&" : "?") + "openExternalBrowser=1"; return true; }
    if(!isIOS){ location.href = "intent://" + location.host + location.pathname + sr + "#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=" + encodeURIComponent(url) + ";end"; return true; }
    return false;
  }
  function inAppBanner(){
    if(!inAppName) return "";
    const br = isIOS ? "Safari" : "Chrome";
    return `<div class="inAppWarn"><b>你現在是在「${inAppName}」裡面打開的</b>
      <div>要認真開小窩的話，建議先換到 ${br}，不然之後會找不到。</div>
      <div class="inAppBtns">${outBtn?`<button class="btn" id="bOut">用 ${br} 開</button>`:""}<button class="btn sub" id="bCopyUrl">複製網址</button></div>
      ${outBtn?"":`<div class="k">複製網址後，打開 Safari 貼上；或點右上角的「⋯」選「在瀏覽器中開啟」。</div>`}</div>`;
  }
  function bindInApp(root){
    const o=root.querySelector("#bOut"); if(o) o.addEventListener("click", ()=>{ openOutside(); });
    const c=root.querySelector("#bCopyUrl"); if(c) c.addEventListener("click", async()=>{ const url=location.origin+location.pathname+outSearch(); try{ await navigator.clipboard.writeText(url); c.textContent="已複製！"; }catch(e){ prompt("長按複製這個網址：", url); } });
  }
  const standalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone===true;
  // ---------- 下載 App（加到主畫面） ----------
  let installEvt = null;
  const inAppBrowser = /Instagram|Barcelona|Threads|FBAN|FBAV|FB_IAB|Line\/|MicroMessenger|KAKAOTALK/i.test(navigator.userAgent);
  window.addEventListener("beforeinstallprompt", e=>{ e.preventDefault(); installEvt = e; });
  window.addEventListener("appinstalled", ()=>{ installEvt = null; store.set("mw_instHide", "1"); document.querySelectorAll(".instBan").forEach(x=>x.remove()); toast("裝好了！之後從手機桌面的喵的小窩打開就好 🐾", 5000); });
  const installBtn = (id, cls) => standalone ? "" : `<button class="btn ${cls||""} instBtn" id="${id}">📲 下載 App 到手機</button>`;
  async function doInstall(){
    SFX.tap();
    if(inAppBrowser) return showInAppTip();
    if(installEvt){ try{
      const ev = installEvt; ev.prompt();
      // 有些手機（例如小米）瀏覽器不會跳出安裝視窗，userChoice 就永遠不會回來；3.5 秒沒反應就改顯示文字說明
      const r = await Promise.race([ev.userChoice, new Promise(res=>setTimeout(()=>res(null), 3500))]);
      if(r && r.outcome === "accepted"){ installEvt = null; return; }
    }catch(e){} }
    showInstallGuide();
  }
  async function copyUrl(){ const u = location.origin + location.pathname; try{ await navigator.clipboard.writeText(u); toast("網址複製好了！打開 Chrome 或 Safari 貼上就好"); }catch(e){ toast(u, 6000); } }
  function showInAppTip(){
    const o = modal(`<h3>📲 先換到瀏覽器打開</h3><p class="k" style="margin:0 0 8px">你現在是在 IG／脆／LINE 裡面打開的，這裡沒辦法下載 App，也收不到通知。</p>
      <ol class="mvSteps instSteps"><li>點右上角的「<b>⋯</b>」或「<b>⋮</b>」</li><li>選「<b>在瀏覽器中開啟</b>」</li><li>在瀏覽器裡再按一次「下載 App」</li></ol>
      <p class="k" style="margin:4px 0 8px">找不到的話，複製網址貼到 <b>Chrome</b>（Android）或 <b>Safari</b>（iPhone）也可以。</p>
      <button class="btn" id="iaCopy" style="width:100%">📋 複製網址</button><button class="btn sub" id="iaOk" style="width:100%;margin-top:8px">好</button>`, "inst");
    o.querySelector("#iaCopy").addEventListener("click", copyUrl); o.querySelector("#iaOk").addEventListener("click", ()=>o.remove());
  }
  function showInstallGuide(){
    const steps = isIOS
      ? `<ol class="mvSteps instSteps"><li>點 Safari 下面的「<b>分享</b>」按鈕（方框加向上箭頭）</li><li>往下滑，選「<b>加入主畫面</b>」</li><li>按右上角的「<b>新增</b>」</li></ol><p class="k" style="margin:4px 0 0">iPhone 要用 <b>Safari</b> 打開才能下載，下載後才收得到通知。</p>`
      : /Android/i.test(navigator.userAgent)
        ? `<ol class="mvSteps instSteps"><li>點 Chrome 右上角的「<b>⋮</b>」</li><li>選「<b>安裝應用程式</b>」或「<b>加到主畫面</b>」</li><li>按「<b>安裝</b>」</li></ol>`
        : `<ol class="mvSteps instSteps"><li>點網址列右邊的「<b>安裝</b>」小圖示</li><li>或打開瀏覽器選單，選「<b>安裝喵的小窩</b>」</li></ol><p class="k" style="margin:4px 0 0">用手機打開這個網址，就能下載到手機上。</p>`;
    const o = modal(`<h3>📲 把喵的小窩下載到手機</h3><p class="k" style="margin:0 0 8px">下載後會出現在手機桌面，打開就像一般的 App，也才收得到通知。</p>${steps}
      <button class="btn" id="igOk" style="width:100%;margin-top:10px">好</button>`, "inst");
    o.querySelector("#igOk").addEventListener("click", ()=>o.remove());
  }
  async function showPushDiag(el){   // 設定頁：顯示這支手機「最近一次收到推播」的時間（sw.js 收到時記錄）
    pushEnvDiag(el);
    try{
      if(!("serviceWorker" in navigator) || !("caches" in window)){ el.textContent = ""; return; }
      const reg = await navigator.serviceWorker.ready;
      const c = await caches.open("meow-pub-assets");
      const r = await c.match(new Request(reg.scope + "__diag/push"));
      const d = r ? await r.json() : null;
      const f = t => { const x = new Date(t), p = n => String(n).padStart(2,"0"); return `${x.getMonth()+1}/${x.getDate()} ${p(x.getHours())}:${p(x.getMinutes())}:${p(x.getSeconds())}`; };
      if(!d || !d.recv){ el.innerHTML = "📡 這支手機還沒有收到過推播的紀錄<br><span style='opacity:.7'>（更新後才開始記錄。請 ta 傳一則訊息，把 App 關掉等一下，再回來點這行看看）</span>"; return; }
      el.innerHTML = `📡 最近一次收到推播：<b>${f(d.recv)}</b>（共 ${d.n||1} 則）<br>` + (d.err ? `⚠️ 收到了但顯示失敗：${esc(d.err)}` : d.shown ? `✅ 已顯示 ${f(d.shown)}` : "⚠️ 收到了但還沒顯示成功") + `<br><span style='opacity:.7'>點這行可以重新整理</span>`;
    }catch(e){ el.textContent = ""; }
  }
  // 推播診斷第二段：這支手機是哪個瀏覽器在收通知、權限、訂閱送到哪裡；還有「不經過伺服器」直接跳一則通知的測試
  async function pushEnvDiag(el){
    try{
      const ua = navigator.userAgent, br = /MiuiBrowser|XiaoMi/i.test(ua) ? "小米瀏覽器" : /EdgA|Edg\//.test(ua) ? "Edge" : /Firefox|FxiOS/.test(ua) ? "Firefox" : /SamsungBrowser/.test(ua) ? "三星瀏覽器" : /OPR|Opera/.test(ua) ? "Opera" : /HeyTap|Vivo|OppoBrowser|Quark|UCBrowser|baidu/i.test(ua) ? "其他手機瀏覽器" : /Chrome\//.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "不知道";
      const mode = matchMedia("(display-mode: standalone)").matches || navigator.standalone ? "桌面 App" : "瀏覽器分頁";
      const box = document.createElement("div");
      box.style.cssText = "margin-top:6px;opacity:.95";
      box.innerHTML = `🧭 現在用：<b>${br}</b>（${mode}）・通知權限：<b>${Notification.permission === "granted" ? "允許" : Notification.permission === "denied" ? "封鎖" : "還沒問"}</b><br>📮 訂閱送到：<span class="pdgH">查詢中…</span><br><button class="btn sub" style="margin-top:6px;font-size:13px">馬上跳一則本機測試通知</button><span class="pdgR" style="display:block;margin-top:4px"></span>`;
      const old = el.parentNode && el.parentNode.querySelector(".pdgEnv"); if(old) old.remove();
      box.className = "pdgEnv"; el.after(box);
      const btn = box.querySelector("button"), out = box.querySelector(".pdgR");
      const hs = box.querySelector(".pdgH");
      (async () => { try{ const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
        hs.textContent = !sub ? "沒有訂閱（這個瀏覽器收不到通知）" : /fcm\.googleapis/.test(sub.endpoint) ? "Google（Chrome 系）" : /push\.apple/.test(sub.endpoint) ? "Apple" : /mozilla/.test(sub.endpoint) ? "Firefox" : new URL(sub.endpoint).host; }catch(e){ hs.textContent = "查不到"; } })();
      btn.addEventListener("click", async e => { e.stopPropagation();
        try{ const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error("背景程式（Service Worker）沒有在跑，請重新整理再試")), 4000))]);
          await reg.showNotification("喵的小窩 本機測試", { body:"看得到這則，代表手機可以顯示喵的小窩的通知", tag:"meow-localtest", icon:"icons/n/text.png", badge:"icons/badge-96.png", vibrate:[60,40,60], renotify:true });
          out.textContent = "已經叫手機顯示了：有跳出來嗎？（沒有的話，是手機或瀏覽器把它藏起來了）";
        }catch(err){ out.textContent = "顯示失敗：" + (err && err.message || err); } });
      speedTestUI(box);
    }catch(e){}
  }
  // 省電模式：notice.json 的 lite=true 時，背景自動問伺服器的頻率都變慢 3 倍（伺服器 Disk IO 用完時用）
  const LITE = { on:false, t:{} }; window.__lite = () => LITE.on;
  const LF = () => LITE.on ? 3 : 1;
  function liteGate(key, ms){ const now = Date.now(); if(now - (LITE.t[key] || 0) < ms * LF() - 300) return false; LITE.t[key] = now; return true; }
  // 緊急公告：讀網站上的 notice.json（放在 GitHub，不經過資料庫，伺服器卡住也看得到），on=true 時最上面跑馬燈；改成 false 再推上去就會消失
  let NOTICE_DB = null;
  async function noticeLoad(force){
    let n = null; try{ const r = await fetch("notice.json", { cache:"no-store" }); if(r.ok) n = await r.json(); }catch(e){}
    // 站長在後台發的公告（update_92，存在資料庫 site_notice）：大約每 4 分鐘讀一次（省電模式 12 分鐘），站長按發布時馬上讀
    if(B && B.siteNotice && (force || liteGate("ntc", 240000))){ try{ NOTICE_DB = await B.siteNotice(); }catch(e){} }
    const d = NOTICE_DB;
    LITE.on = !!((n && n.on !== false && n.lite) || (d && d.lite));
    if(d && d.is_on && d.txt){ const c = ntParse(d.txt); n = c ? { on:true, id: "db" + ntHash(d.txt), card: c, text: c.t + (c.time ? "（" + c.time + "）" : "") + "　" + c.msg } : { on:true, text:d.txt }; }
    if(d){ try{ if(d.is_on && d.txt && ntParse(d.txt)) store.set("mw_ntcDb", JSON.stringify({ on:true, card: ntParse(d.txt), text: d.txt })); else store.set("mw_ntcDb", ""); }catch(e){} }   // 停機時連不上資料庫，開 App 的等待畫面用這份
    let bar = document.getElementById("emNotice");
    if(!n || !n.on || !n.text){ if(bar){ bar.remove(); document.body.classList.remove("hasNotice"); } return; }
    if(!bar){ bar = document.createElement("div"); bar.id = "emNotice"; bar.setAttribute("role", "status"); document.body.prepend(bar); }
    if(bar.dataset.t !== n.text){ bar.dataset.t = n.text; const t = esc(n.text);
      bar.innerHTML = `<div class="emRun"><div class="emTrack"><span>${t}</span><span aria-hidden="true">${t}</span></div></div><button class="emX" type="button" aria-label="收起公告">收起 ▴</button><button class="emOpen" type="button" aria-label="打開公告">${icon("paw")}公告 ▾</button>`;
      const sp = bar.querySelector(".emTrack span"); requestAnimationFrame(() => { const w = sp.offsetWidth || 600; bar.style.setProperty("--emDur", Math.max(12, w / 45) + "s"); });
      /* 可以收起來：記住收起的是哪一則（換了新的公告文字會再打開） */
      const key = "mw_emHide", sig = String(n.text.length) + ":" + n.text.slice(0, 24);
      const fold = on => { bar.classList.toggle("fold", on); document.body.classList.toggle("hasNotice", !on); };
      fold(store.get(key) === sig);
      bar.querySelector(".emX").addEventListener("click", e => { e.stopPropagation(); SFX.tap(); store.set(key, sig); fold(true); });
      bar.querySelector(".emOpen").addEventListener("click", e => { e.stopPropagation(); SFX.tap(); store.set(key, ""); fold(false); });
    } else document.body.classList.toggle("hasNotice", !bar.classList.contains("fold"));
    if(n.card && n.id) noticeCard(n, bar);
  }
  /* 公告卡片（12/10）：notice.json 多 card:{t 標題, time 時間, msg 說明} → 每則公告跳一次漂亮的彈窗（記在 mw_ntcPop），
     之後最上面的跑馬燈預設收成右上角小標籤，想看再點開 */
  function noticeCard(n, bar, preview){
    const c = n.card || {}, id = String(n.id).slice(0, 40);
    if(preview){ if(document.querySelector(".ntcModal")) return; }
    else if(store.get("mw_ntcFold") !== id){ store.set("mw_ntcFold", id); store.set("mw_emHide", String(n.text.length) + ":" + n.text.slice(0, 24)); bar.classList.add("fold"); document.body.classList.remove("hasNotice"); }
    if(!preview){
      if(store.get("mw_ntcPop") === id || document.querySelector(".ntcModal")) return;
      if(document.querySelector(".careModal")){ setTimeout(() => noticeCard(n, bar), 4000); return; }
      store.set("mw_ntcPop", id); }
    const all = (c.t || "") + (c.msg || ""), fixed = /修好|恢復/.test(c.t || ""), sleep = !fixed && (!!c.time || /維護|停機|睡|維修/.test(all));
    const sign = fixed ? "修好囉" : sleep ? "維護中" : "公告";
    const o = modal(`<div class="ntcBox"><div class="ntcArt ${fixed ? "day" : ""}">${sleep ? `<span class="ntcZ">z</span><span class="ntcZ b">z</span>` : ""}${sprite(me.cat || "orange", sleep ? "sleep" : fixed ? "love" : "happy")}<span class="ntcSign">${sign}</span></div>
      <div class="ntcTag">${icon("bell")}<span>喵的小窩公告</span></div><b class="ntcT">${esc(c.t || "公告")}</b>
      ${c.time ? `<div class="ntcTime">${esc(c.time)}</div>` : ""}<p class="ntcMsg">${esc(c.msg || n.text)}</p>
      <button class="btn ntcOk">知道了</button></div>`, "ntcModal");
    o.querySelector(".ntcOk").addEventListener("click", () => { SFX.tap(); o.remove(); });
  }
  // 連線測速（隱藏診斷）：網路下載速度＋小窩伺服器回應時間，分辨是網路卡還是伺服器卡
  function speedTestUI(box){
    const w = document.createElement("div"); w.className = "pdgSpd"; w.style.cssText = "margin-top:8px";
    w.innerHTML = `<button class="btn sub" type="button" style="padding:4px 10px;font-size:13px">📶 連線測速</button><div class="pdgSR" style="margin-top:4px;line-height:1.6"></div>`;
    box.appendChild(w);
    const b = w.querySelector("button"), out = w.querySelector(".pdgSR");
    b.addEventListener("click", async e => { e.stopPropagation(); if(b.disabled) return; b.disabled = true; out.innerHTML = "測試中…（大約 5～10 秒）";
      const r = await speedTest().catch(() => null); b.disabled = false;
      if(!r){ out.textContent = "測不出來，可能完全連不上網路"; return; }
      const net = r.kbps == null ? "連不上" : r.kbps >= 500 ? "快" : r.kbps >= 100 ? "普通" : "慢", sv = r.ms == null ? "連不上" : r.ms <= 800 ? "正常" : r.ms <= 2500 ? "有點慢" : "很慢";
      const why = r.kbps == null && r.ms == null ? "網路好像斷了，檢查 Wi‑Fi／行動網路"
        : (r.kbps == null || r.kbps < 100) && (r.ms == null || r.ms > 800) ? "👉 是<b>網路</b>在卡（網路慢，伺服器也跟著慢）"
        : r.ms == null || r.ms > 2500 ? "👉 網路正常，是<b>小窩伺服器</b>在卡"
        : r.ms > 800 ? "👉 網路正常，伺服器有點慢（可能剛好很多人在用）"
        : r.kbps < 100 ? "👉 是<b>網路</b>在卡" : "👉 都正常！卡的話可能是剛更新完第一次打開，關掉再開一次";
      out.innerHTML = `網路下載：<b>${r.kbps == null ? "連不上" : r.kbps >= 1000 ? (r.kbps/1000).toFixed(1) + " MB/s" : r.kbps + " KB/s"}</b>（${net}）<br>伺服器回應：<b>${r.ms == null ? "連不上" : (r.ms/1000).toFixed(2) + " 秒"}</b>（${sv}）<br>${why}${r.err ? `<br><small style="opacity:.75">讀資料的錯誤：${esc(r.err)}</small>` : ""}<br><small style="opacity:.75">伺服器健康檢查：${esc(r.hs)}</small>`; });
  }
  async function speedTest(){
    const to = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("timeout")), ms))]);
    let kbps = null, ms = null;
    try{ const ac = new AbortController(), t = performance.now(), r = await to(fetch("style.css?__speed=" + Date.now(), { cache:"no-store", signal: ac.signal }), 12000);
      if(r.ok){ let got = 0;   // 最多量 8 秒，網路慢也量得出速度
        if(r.body && r.body.getReader){ const rd = r.body.getReader(); while(true){ const left = 8000 - (performance.now() - t); if(left <= 0){ ac.abort(); break; }
            const x = await Promise.race([rd.read(), new Promise(ok => setTimeout(() => ok({ wait:1 }), left))]); if(x.wait){ ac.abort(); break; } if(x.done) break; got += x.value.byteLength; } }
        else got = (await to(r.arrayBuffer(), 8000)).byteLength;
        const sec = (performance.now() - t) / 1000; if(got > 0) kbps = Math.round(got / 1024 / Math.max(.05, sec)); } }catch(e){}
    let err = "", hs = "";
    try{ const ts = []; for(let i = 0; i < 3; i++){ const t = performance.now(); await to(B.getState("daily"), 10000); ts.push(performance.now() - t); }
      ts.sort((a, b) => a - b); ms = Math.round(ts[1]); }
    catch(e){ err = e && e.message === "timeout" ? "等了 10 秒沒有回應" : String(e && (e.message || e.code || e.status) || e).slice(0, 120); }
    // 直接問伺服器的健康檢查（不用登入），看得到 HTTP 狀態碼
    try{ const cfg = window.MEOW_CONFIG || {}, t = performance.now(), r = await to(fetch(cfg.API_URL + "/auth/v1/health", { headers:{ apikey: cfg.API_KEY || "meow" }, cache:"no-store" }), 10000);
      hs = `HTTP ${r.status}・${((performance.now() - t)/1000).toFixed(2)} 秒`; }
    catch(e){ hs = e && e.message === "timeout" ? "等了 10 秒沒有回應" : "連不上（" + String(e && e.message || e).slice(0, 60) + "）"; }
    return { kbps, ms, err, hs };
  }
  function pushState(){
    if(!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return isIOS && !standalone ? "ios-home" : "unsupported";
    if(Notification.permission==="denied") return "denied";
    if(Notification.permission==="granted" && store.get("mw_push")==="1") return "on";
    return "off";
  }
  function b64u(s){ const p="=".repeat((4-s.length%4)%4); const b=(s+p).replace(/-/g,"+").replace(/_/g,"/"); const raw=atob(b); return Uint8Array.from([...raw].map(c=>c.charCodeAt(0))); }
  async function subscribePush(){
    const reg = await navigator.serviceWorker.ready;
    const key = b64u(cfg.VAPID_PUBLIC_KEY);
    let sub = await reg.pushManager.getSubscription();
    // 推播金鑰換過（12/8 搬到新主機）：舊訂閱是用舊金鑰建的，新主機送不出去 → 自動退掉、用新金鑰重新訂閱
    const had = sub && sub.options && sub.options.applicationServerKey;
    if(had){ const a = new Uint8Array(had); if(a.length !== key.length || a.some((x,i)=>x!==key[i])){ await sub.unsubscribe().catch(()=>{}); sub = null; } }
    if(!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly:true, applicationServerKey: key });
    await B.savePush(sub.toJSON());
    store.set("mw_push","1");
  }
  // 推播錯誤換成看得懂的話（小米等瀏覽器常見 push service error）
  const pushErrTxt = e => { const m = String((e && (e.name + " " + e.message)) || e || "");
    if(/push service|AbortError|Registration failed/i.test(m)) return "這個瀏覽器的通知服務沒回應。Android 建議用 Chrome 打開，或稍後再試";
    if(/NotAllowed|denied|permission/i.test(m)) return "通知權限被關掉了，請到手機設定打開這個 App 的通知";
    if(/fetch|network|timeout|5\d\d/i.test(m)) return "連不上伺服器，等一下再試";
    return esc(String((e && e.message) || e).slice(0, 80)); };
  async function disablePush(){
    try{ const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((_, rj) => setTimeout(() => rj(new Error("sw")), 4000))]); const sub = await reg.pushManager.getSubscription();
      if(sub){ const ep = sub.endpoint; await sub.unsubscribe().catch(()=>{}); if(B.delPush) await B.delPush(ep); } }catch(e){}
    store.set("mw_push","0"); store.set("mw_pushOff","1");
    toast("通知關掉了，之後想收再到這裡打開就好");
  }
  async function enablePush(){
    const st=pushState();
    if(st==="ios-home"){ toast("iPhone 請先「加入主畫面」，再從主畫面打開喔", 5000); return; }
    if(st==="unsupported"){ toast("這個瀏覽器不支援通知", 4000); return; }
    try{
      const perm = await Notification.requestPermission();
      if(perm!=="granted"){ toast("沒有允許通知，之後可以在設定裡再開"); return; }
      await subscribePush(); store.set("mw_pushOff","");
      toast(`${icon("bell")} 通知開好了！<br>之後收不到的話，到設定 → 通知 →「收不到通知？」`, 6000);
    }catch(e){ console.error(e); toast("開啟通知失敗：" + pushErrTxt(e), 6000); }
  }

  async function resetPush(){   // 重新訂閱：舊的訂閱失效時常常就是收不到的原因
    const st = pushState();
    if(st==="ios-home"){ toast("iPhone 請先「加入主畫面」，再從主畫面打開喔", 5000); return false; }
    if(st==="unsupported"){ toast("這個瀏覽器不支援通知，請換 Chrome（Android）或 Safari（iPhone）", 5000); return false; }
    if(st==="denied"){ toast("通知被封鎖了，請照上面第 3 步打開", 5000); return false; }
    try{
      const perm = await Notification.requestPermission();
      if(perm!=="granted"){ toast("沒有允許通知，跳出詢問時要按「允許」喔", 5000); return false; }
      const reg = await navigator.serviceWorker.ready;
      const old = await reg.pushManager.getSubscription(); if(old) await old.unsubscribe().catch(()=>{});
      await subscribePush();
      toast(`${icon("bell")} 通知重新設定好了！再傳一則測試看看`, 5000); return true;
    }catch(e){ console.error(e); toast("重新設定失敗：" + pushErrTxt(e), 6000); return false; }
  }
  function showPushHelp(){
    SFX.tap();
    const solo = isSolo(), ios = isIOS;
    const andSteps = `<ol class="mvSteps phSteps">
      <li><b>從桌面的喵的小窩打開</b>：不要在 LINE／IG／脆裡面打開，那裡收不到通知。還沒下載的話，到設定 →「下載 App」。</li>
      <li>在設定 → 通知按「<b>開啟通知</b>」，跳出詢問時按「<b>允許</b>」。</li>
      <li>打開手機的「設定」→「通知」→ 找到 <b>Chrome</b>（或喵的小窩）→ 打開「<b>允許通知</b>」，也把「<b>橫幅／懸浮通知</b>」「<b>鎖定畫面</b>」打開。</li>
      <li><b>小米／紅米／POCO</b>：設定 →「應用程式」→「管理應用程式」→ Chrome →「<b>省電策略</b>」選「<b>無限制</b>」，再把「<b>自動啟動</b>」打開。<br><b>三星</b>：設定 →「電池」→「背景使用限制」→ 不要讓 Chrome 進入睡眠。<br><b>OPPO／vivo／realme</b>：在電池或應用程式設定裡，允許 Chrome「<b>背景執行</b>」。</li>
      <li>確認<b>勿擾模式</b>沒有開。</li>
    </ol>`;
    const iosSteps = `<ol class="mvSteps phSteps">
      <li>iPhone 要 <b>iOS 16.4 以上</b>（設定 →「一般」→「關於本機」看版本）。</li>
      <li>一定要用 <b>Safari</b> 打開網站 → 下面的「<b>分享</b>」→「<b>加入主畫面</b>」，之後都<b>從主畫面的圖示打開</b>。直接在 Safari、LINE、IG 裡面開，是收不到通知的。</li>
      <li>從主畫面打開後，到設定 → 通知按「<b>開啟通知</b>」，跳出詢問時按「<b>允許</b>」。</li>
      <li>打開 iPhone 的「設定」→「通知」→ 找到<b>喵的小窩</b> → 打開「<b>允許通知</b>」，「<b>鎖定畫面</b>」「<b>橫幅</b>」都勾起來。</li>
      <li>確認<b>專注模式</b>（勿擾）沒有開，或把喵的小窩加到允許的 App。</li>
    </ol>`;
    const o = modal(`<h3>🤔 收不到通知？</h3>
      <p class="k" style="margin:0 0 8px;text-align:left">${solo ? "照著下面一步一步檢查。" : "<b>兩個人都要</b>照著下面檢查一次，你才收得到 ta 的訊息、ta 也才收得到你的。"}</p>
      <div class="admTabs phTabs"><button data-p="and" class="${ios?"":"on"}">Android</button><button data-p="ios" class="${ios?"on":""}">iPhone</button></div>
      <div id="phBody">${ios ? iosSteps : andSteps}</div>
      <div class="phBox"><b>都檢查過還是收不到？</b>
        <ol class="mvSteps phSteps"><li>先按下面的「<b>🔄 重新設定通知</b>」（換過手機、重新下載 App、清過瀏覽器資料之後，常常要重新設定）。</li>
        <li>再到設定 → 通知按「<b>🔔 傳一則測試通知給自己</b>」，然後<b>把螢幕關掉等 1 分鐘</b>。</li>
        <li>還是不行的話，到設定 →「<b>📮 站長信箱</b>」告訴站長你的手機型號，站長會幫你看看。</li></ol></div>
      <button class="btn mint" id="phReset" style="width:100%">🔄 重新設定通知</button><button class="btn sub" id="phNo" style="width:100%;margin-top:8px">關閉</button>`, "phModal");
    o.querySelectorAll(".phTabs [data-p]").forEach(b=>b.addEventListener("click", ()=>{ o.querySelectorAll(".phTabs [data-p]").forEach(x=>x.classList.toggle("on", x===b)); o.querySelector("#phBody").innerHTML = b.dataset.p==="ios" ? iosSteps : andSteps; }));
    o.querySelector("#phNo").addEventListener("click", ()=>o.remove());
    o.querySelector("#phReset").addEventListener("click", async e=>{ const b = e.currentTarget; b.disabled = true; b.textContent = "設定中…"; const ok = await resetPush(); b.disabled = false; b.textContent = "🔄 重新設定通知"; if(ok && route==="settings") render(); });
  }

  // ---------- routing ----------
  function go(r){ if(location.hash!=="#"+r) location.hash=r; else render(); }
  // 12/24 通知上的「戳回去」：等登入好、進了小窩再戳（最多等 30 秒）
  let pokeBackT = 0;
  function pokeBack(){ if(pokeBackT) return; const t0 = Date.now();
    pokeBackT = setInterval(async () => {
      if(Date.now() - t0 > 30000){ clearInterval(pokeBackT); pokeBackT = 0; return; }
      if(!me.uid || !B.coupleId || !me.name) return;
      clearInterval(pokeBackT); pokeBackT = 0;
      if(isSolo()) return;
      if(await sendMsg("poke", "poke")){ SFX.meow(); toast(`${sprite(me.cat||"orange","wave")} 戳回去了！`); }
    }, 500); }
  function render(){
    document.body.classList.toggle("solo", isSolo());
    const r = (location.hash||"#home").slice(1) || "home";
    document.querySelectorAll(".hSheet").forEach(x=>x.remove()); { const tt = $("topTools"); if(tt) tt.innerHTML = ""; }
    { const ab=$("alBar"); if(ab) ab.remove(); const vr=$("vrec"); if(vr){ const c=vr.querySelector("#vrX"); if(c) c.click(); else vr.remove(); } }
    ptLeaveView();
    if(curGame && curGame.unmount){ try{ curGame.unmount(); }catch(e){} } curGame=null; famAllLeave(); closeSheet(); kb=null; document.body.classList.remove("kbd"); const ofab=$("fab"); if(ofab) ofab.remove(); stkClose(true); Object.keys(RS).forEach(k=>{ RS[k].un && RS[k].un(); delete RS[k]; }); rqBar(null);
    route = r.startsWith("game-") ? "game" : r;
    if(route === "chat") deskDrop(); setTimeout(deskSync, 0);
    if(route !== "watch") setTimeout(() => famBanPaint(famBanLast), 0);
    setTimeout(lobbyPaint, 0);
    document.body.classList.toggle("admsolo", isAdmin && isSolo());
    document.body.classList.toggle("compact", !onNest()); document.body.classList.toggle("onHome", onNest()); setTimeout(() => XBGM.sync(), 0);
    document.body.classList.toggle("ingame", route==="game");
    document.body.classList.toggle("onPet", route==="pet");
    document.body.classList.toggle("onChat", route==="chat");   // 12/21 站長：寵物機頁不要上面的小窩（#top）
    document.querySelectorAll("#nav button").forEach(b=>b.classList.toggle("on", b.dataset.go===route || (route==="game"&&b.dataset.go==="games") || (route==="watch"&&b.dataset.go==="party")));
    const v=$("view");
    if(route==="chat" && isSolo()){ route = "home"; viewHome(v); }
    else if(route==="chat"){ viewChat(v); setTimeout(chatFit, 60); setTimeout(chatFit, 600); }
    else if(route==="settings"){ viewSettings(v); newsDot(); }
    else if(route==="party") viewParty(v);
    else if(route==="watch"){ const fb = $("famBan"); if(fb) fb.remove(); viewWatch(v); }
    else if(route==="thanks") viewThanks(v);
    else if(route==="xmas") viewXmas(v);
    else if(route==="album"){ if(NO_MEDIA) viewHome(v); else viewAlbum(v); }
    else if(route==="game"){
      const g = games.find(x=>x.id===r.slice(5));
      if(!g || ((g.wip || g.owner) && !isAdmin)){ go("home"); return; }
      if(famHides(g)){ toast("家人版的默契大考驗還在做，敬請期待～"); go("home"); return; }
      if(!g.hidden) gRecentAdd(g.id);
      if(!g.mount){ lastGame = r; v.innerHTML = `<div class="gtop"><button class="btn sub" id="bBack">◀ 回小窩</button><span class="gname">${esc(g.id==="pet" && isSolo() ? "我的貓" : g.name)}</span></div><div id="gArea"></div>`;
        $("bBack").addEventListener("click", ()=>go("games")); gWait($("gArea"), g.id, render); }
      else {
      v.innerHTML = `<div class="gtop"><button class="btn sub" id="bBack">◀ 回小窩</button><span class="gname">${esc(g.id==="pet" && isSolo() ? "我的貓" : g.name)}</span>${pawCallable(g) ? `<button class="pawCall" id="bPaw" aria-label="呼叫 ta">${PAW_SVG}<em>呼叫</em></button>` : ""}</div><div id="gArea"></div>`;
      $("bBack").addEventListener("click", ()=>go("games"));
      if($("bPaw")) $("bPaw").addEventListener("click", ()=>pawCall(g));
      curGame = g; lastGame = r;
      const fAll = famAllOn(g.id);
      if(famAllOk(g.id) && !FAM_ONLY.includes(g.id)){ $("gArea").insertAdjacentHTML("beforebegin", `<div class="famAllSw"><button data-fa="0" class="${fAll ? "" : "on"}">${g.id === "fishing" ? "自己釣" : `跟 ${esc((partner()||{}).name || "家人")} 兩個人`}</button><button data-fa="1" class="${fAll ? "on" : ""}">全家一起玩</button></div>`);
        v.querySelectorAll("[data-fa]").forEach(b => b.addEventListener("click", () => { if((b.dataset.fa === "1") === fAll) return; SFX.tap(); try{ sessionStorage.setItem("mw_famAll_" + g.id, b.dataset.fa); }catch(e){} render(); })); }
      finvWatch(); if(finvCan(g)){ $("gArea").insertAdjacentHTML("beforebegin", `<button class="finvBtn" id="bFinv">${icon("chat")}<span>在聊天室邀請家人一起玩</span></button>`); $("bFinv").addEventListener("click", () => finvSend(g)); }
      g.mount($("gArea"), fAll ? famAllCtx(g.id) : ctx); qsGameStart(g);
      const fab=document.createElement("button"); fab.id="fab"; fab.className="fab"; fab.innerHTML=`${icon("chat")}<b id="fabBadge" class="hidden">0</b>`; fab.addEventListener("click", e => { if(fab._drag){ e.preventDefault(); return; } openSheet(); }); document.body.appendChild(fab); fabDrag(fab); if(!curGame || curGame.id !== "notes") stkFab();
      }
    } else if(route==="pet"){ // 12/20 電子寵物：下面選單中間的「寵物機」，獨立一頁（不是遊戲列表裡的遊戲）
      const g = games.find(x => x.id === "mpet"); if(!g){ go("home"); return; }
      v.innerHTML = `<div id="gArea" class="petPage"></div>`; if(!g.mount) gWait($("gArea"), "mpet", render); else { curGame = g; g.mount($("gArea"), ctx); }
    } else if(route==="nest"){ if(!isAdmin){ go("home"); return; } lastGame = null; viewHome(v, true);
    } else if(route==="games"){ lastGame = null; viewHome(v, true); if(isAdmin)
      if(isSolo()) v.insertAdjacentHTML("afterbegin", `<div class="box banner admGamesTip"><span class="bi">👑</span><div style="flex:1">站長測試區：你的小窩是單人模式，這裡只看得到單人也能玩的遊戲。<br>雙人遊戲要用另一支手機開一個雙人小窩、兩個人一起測。</div></div>`); }
    else { if(r==="home") lastGame = null; viewHome(v); }
    renderHeader(); renderBadge(); navPetPaint(); { const af = $("admFab"); if(af) af.classList.toggle("on", route === "home"); }
    window.scrollTo(0,0);
  }

  // ---------- onboarding ----------
  let pendingMode = "couple";
  // 小窩額滿（開新小窩被 limit_couples 擋下）：跳一個可愛的說明，告訴大家「用邀請碼加入另一半的小窩」不受影響
  // 進不去（客滿、伺服器卡、連不上）時，介紹站長另外做的單人小遊戲站：不用登入、不經過小窩的伺服器
  const MINI_URL = "https://jeanlike-catanddog.github.io/meow/";
  const miniCard = (t) => `<a class="miniGo" href="${MINI_URL}" target="_blank" rel="noopener"><span class="mgCat">${sprite("orange","happy")}</span><span class="mgTx"><b>${t || "等的時候先去「喵喵小小窩」"}</b><i>像素貓小遊戲・不用登入就能玩</i></span><span class="mgArr">▸</span></a>`;
  function siteFullShow(){
    const old = document.getElementById("siteFull"); if(old) old.remove();
    try{ const hk = document.querySelector(".ime .hidek"); if(hk) hk.click(); if(document.activeElement) document.activeElement.blur(); }catch(e){}   // 先把鍵盤收起來
    const o = document.createElement("div"); o.id = "siteFull"; o.className = "careModal";
    o.innerHTML = `<div class="cmBox sfBox">
      <div class="sfCats">${sprite("orange","sleep")}${sprite("off","surprised")}${sprite("calico","sleep")}</div>
      <div class="sfSign">客滿中</div>
      <h3>喵的小窩的位子滿了！</h3>
      <p>最近來了好多新朋友 🧡 為了讓大家都玩得順，<b>暫時先不開新的小窩</b>，伺服器喘口氣之後會再開放。</p>
      <div class="sfOk">${icon("heart")}<span><b>要加入另一半的小窩？</b><br>用對方給你的<b>邀請碼</b>加入，不受影響喔！</span></div>
      <p class="k">過幾天再回來看看，或問問分享網址給你的人最新消息～</p>
      ${miniCard("先去「喵喵小小窩」玩玩")}
      <button class="btn" type="button" id="sfClose">好喔，我晚點再來</button>
      <button class="btn sub sfMail" type="button" id="sfKnock">${icon("mail")}<span>跟站長抗議！</span></button>
      <a class="sfMailTxt" href="about.html#contact" target="_blank" rel="noopener">想說更多？寫信給站長</a></div>`;
    document.body.appendChild(o);
    o.querySelector("#sfClose").addEventListener("click", () => o.remove());
    // 跟站長抗議：記一筆（更新 97），站長後台會看到今天有幾位想開小窩但客滿
    const kb = o.querySelector("#sfKnock");
    kb.addEventListener("click", async () => {
      if(kb.disabled) return; kb.disabled = true; kb.querySelector("span").textContent = "傳送中…";
      try{ await B.rpc("full_knock"); kb.classList.add("done"); kb.querySelector("span").textContent = "站長收到你的抗議了！"; SFX.tap && SFX.tap(); }
      catch(e){ kb.disabled = false; kb.querySelector("span").textContent = "跟站長抗議！"; toast("現在傳不出去，可以用下面的「寫信給站長」"); }
    });
    o.addEventListener("click", e => { if(e.target === o) o.remove(); });
  }
  // ---- 第一次來先選語言（12/24）：LANG_OPEN 打開前只有站長「選語言預覽」看得到；只問新來的人、沒選過的 ----
  const LANG_OPEN = true;   // 12/25 全部語言翻好了，打開（設定「其他」的語言按鈕大家都看得到、新來的人會先選語言）
  const LANGS = [["zh", "繁體中文", "", "歡迎來到喵的小窩"], ["zhs", "简体中文", "", "欢迎来到喵的小窝"], ["yue", "廣東話", "", "歡迎嚟到喵的小窩"], ["en", "English", "", "Welcome to Meow Nest"], ["ja", "日本語", "", "Meow Nest へようこそ"], ["ko", "한국어", "", "Meow Nest에 오신 걸 환영해요"]];
  const LGO = { zh:["就是這個","之後可以在設定裡換"], zhs:["就是这个","之后可以在设置里换"], yue:["就揀呢個","之後可以喺設定度改"], en:["Continue","You can change it anytime in Settings."], ja:["これにする","あとで設定から変えられます"], ko:["이걸로 할게요","나중에 설정에서 바꿀 수 있어요"] };
  function langAsk(){ try{ return LANG_OPEN && !localStorage.getItem("mw_lang"); }catch(e){ return false; } }
  function langPick(done, preview){
    const nl = String(navigator.language || ""); const guess = /^zh[-_](cn|sg|hans)/i.test(nl) ? "zhs" : /^(yue|zh[-_](hk|mo))/i.test(nl) ? "yue" : /^zh/i.test(nl) ? "zh" : /^ja/i.test(nl) ? "ja" : /^ko/i.test(nl) ? "ko" : "en";
    let sel = guess; try{ if(localStorage.getItem("mw_lang")) sel = (window.I18N && I18N.lang) || guess; }catch(e){}
    const o = document.createElement("div"); o.className = "lgPick"; o.setAttribute("data-noi18n", "");
    const cat = c => sprite(c, "happy");
    const paint = () => { o.innerHTML = `<div class="lgBox"><div class="lgCats"><span>${cat("orange")}</span><span>${cat("white")}</span></div>
      <h2>選一個語言<small>Choose your language</small></h2>
      <div class="lgList">${LANGS.map(([k, n, sub, hi]) => `<button data-lg="${k}" class="${sel === k ? "on" : ""}"><b>${n}</b><small>${hi}</small></button>`).join("")}</div>
      <button class="btn lgGo" id="lgGo">${(LGO[sel] || LGO.en)[0]}</button>
      <p class="lgTip">${(LGO[sel] || LGO.en)[1]}</p></div>`;
      o.querySelectorAll("[data-lg]").forEach(b => b.onclick = () => { sel = b.dataset.lg; SFX.tap(); paint(); });
      o.querySelector("#lgGo").onclick = () => { SFX.tap(); const cur = (window.I18N && I18N.lang) || "zh"; try{ if(!preview || sel !== cur) localStorage.setItem("mw_lang", sel); }catch(e){}
        if(sel !== cur){ o.querySelector("#lgGo").textContent = "…"; setTimeout(() => location.reload(), 300); return; }
        o.remove(); done && done(); }; };
    paint(); document.body.appendChild(o);
  }
  // 第一次進來最上面（12/26）：先讓人看到有什麼好玩、可以直接玩。點遊戲圖＝開單人小窩直接進那個遊戲
  const HI_G = ["ftarot", "dog", "runaway", "bowl", "claw", "squish"];
  const soloGames = () => games.filter(g => g.solo && !g.hidden && !g.owner && !g.wip);
  const hiArt = g => `<span class="gi">${window.GameArt && GameArt[g.id] ? `<span class="ga">${GameArt[g.id]()}</span>` : g.icon()}</span>`;
  function hiHtml(){
    const w = wantGame(), one = w && w.solo ? w : null, all = games.filter(g => !g.hidden && !g.owner && !g.wip).length;
    const L = HI_G.map(id => games.find(g => g.id === id)).filter(Boolean);
    return `<div class="box hiBox"><h2>${one ? esc(one.name) : "跟重要的人一起玩的小窩"}</h2><p>${one ? esc(one.desc || "") : `${all} 種小遊戲加聊天室，免費、不用下載`}</p>
      ${one ? `<button class="hiOne${G_CAT[one.id] === "fortune" ? " hiFz" : ""}" data-try="${one.id}">${hiArt(one)}</button>` : `<div class="hiG">${L.map(g => `<button data-try="${g.id}"${G_CAT[g.id] === "fortune" ? ' class="hiFz"' : ""}>${hiArt(g)}<span>${esc(g.name)}</span></button>`).join("")}</div>`}
      <button class="btn" data-try="${one ? one.id : ""}">${one ? "馬上玩" : "先自己玩玩看"}</button>
      <small>${`不用填資料，一個人就能玩 ${soloGames().length} 種`}</small></div>
      <div class="hiTwo"><button class="btn sub" id="hiNew">跟別人一起玩</button><button class="btn sub" id="hiOld">我有小窩了</button></div>`;
  }
  let quickGo = null;   // null＝一般開小窩；""＝到遊戲頁；遊戲 id＝直接進遊戲
  async function quickPlay(id, name, cat, btn){
    if(btn.disabled) return; document.querySelectorAll("[data-try]").forEach(b => b.disabled = true); SFX.tap();
    me.name = name || "小貓"; me.cat = cat; store.set("mw_name", me.name); store.set("mw_cat", cat); pendingMode = "solo"; quickGo = id || "";
    try{ await B.createCouple(me.name, cat); store.set("mw_tourNew", "1"); await enterNest(true); }
    catch(e){ quickGo = null; pendingMode = "couple"; const mp = $("mPick"); if(mp) mp.querySelectorAll("button").forEach(x => x.classList.toggle("on", x.dataset.m === "couple")); document.querySelectorAll("[data-try]").forEach(b => b.disabled = false); if(/site_full/.test(String(e.message||e))) siteFullShow(); else toast("建立失敗：" + esc(String(e.message||e))); }
  }
  function onboarding(prefCode, errMsg){
    if(langAsk()) return langPick(() => onboarding(prefCode, errMsg));
    $("nav").classList.add("hidden"); $("top").classList.add("hidden");
    let pick = me.cat||"orange";
    const v=$("view");
    v.innerHTML = `<div class="title" style="margin-top:8px">喵<i class="ttlDe">的</i><b>小窩</b></div>${prefCode ? "" : hiHtml()}<div id="nestForm"${prefCode || errMsg ? "" : ' class="hidden"'}>${inAppBanner()}
      <div class="box form"><div class="preview" id="pv"></div><div>選一隻代表你的貓</div><div class="picks" id="pk"></div>
      <input id="nm" maxlength="10" placeholder="你的暱稱，例如：小橘" value="${esc(me.name)}">
      ${prefCode?`<div>你收到的邀請碼</div><input id="cd" maxlength="6" value="${esc(prefCode)}" style="letter-spacing:6px;text-transform:uppercase"><button class="btn" id="bJoin">加入小窩</button>`:
      `<div class="modePick four" id="mPick">${Object.keys(MODES).map(m=>`<button data-m="${m}" class="${m==="couple"?"on":""}">${modeArt(m)}<b>${MODES[m].name}</b><i>${MODES[m].desc}</i></button>`).join("")}</div>
       <button class="btn" id="bCreate">建立我們的小窩</button><button class="btn sub" id="bHave" style="width:100%">我有邀請碼／換手機</button><button class="btn sub" id="bLinkIn" style="width:100%">用已登入的裝置連結</button><button class="btn sub" id="bGIn" style="width:100%">用 Google 登入</button>${installBtn("bInstW","sub")}
       <div id="joinBox" class="hidden" style="display:flex;flex-direction:column;gap:10px"><input id="cd" maxlength="6" placeholder="輸入 6 碼邀請碼" style="letter-spacing:6px;text-transform:uppercase"><div class="k joinTip">📱 換手機的話：輸入原本的邀請碼，上面的暱稱要填得<b>跟原本一模一樣</b>，就能回到原本的小窩。</div><button class="btn" id="bJoin">加入小窩</button></div>`}
      <div class="err" id="err">${esc(errMsg||"")}</div></div></div>
      <div class="privOnb"><div><span class="privHd">關於隱私</span>站長後台<b>不會顯示你們的聊天內容</b>，站長也不會去看。<button class="privMore" id="privMore">看完整說明</button></div><div id="privFull" class="hidden">${privacyList()}</div></div>`;
    const drawPk=()=>{ $("pv").innerHTML=sprite(pick,"wave"); $("pk").innerHTML=COLORS.map(c=>`<button class="${c===pick?"on":""}" data-c="${c}">${sprite(c,"normal")}</button>`).join(""); $("pk").querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{pick=b.dataset.c;drawPk();})); };
    drawPk();
    const getName=()=>{ const n=$("nm").value.trim().slice(0,10); if(!n){ $("err").textContent="先取個暱稱吧～"; $("nm").focus(); return null; } return n; };
    const save=(n)=>{ me.name=n; me.cat=pick; store.set("mw_name",n); store.set("mw_cat",pick); };
    const mp=$("mPick"); if(mp) mp.querySelectorAll("[data-m]").forEach(b=>b.addEventListener("click", ()=>{
        const pick = ()=>{ pendingMode=b.dataset.m; mp.querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b)); SFX.select(); const bc2=$("bCreate"); if(bc2) bc2.textContent = pendingMode==="solo" ? "建立我的小窩" : "建立我們的小窩"; };
        if(b.dataset.m!=="solo" || pendingMode==="solo") return pick();
        SFX.tap();
        const o = modal(`<div class="soloWarn">${sprite("orange","cry")}</div><h3>真的要選單人模式嗎？</h3>
<ul class="soloList"><li>${`能玩 ${soloGames().length} 種遊戲，也能養貓`}</li><li>可以跟其他小窩的喵友連線玩</li><li>沒有聊天和通話</li><li>之後不能邀請人，也不能改成雙人</li></ul>
          <p class="soloTip">兩個人一起玩會好玩很多喔 🥺<br>找朋友或另一半一起玩吧！</p>
          <button class="btn" id="swNo" style="width:100%">好，我找人一起玩</button><button class="btn sub" id="swYes" style="width:100%;margin-top:8px">還是要單人模式</button>`);
        o.querySelector("#swNo").addEventListener("click", ()=>{ SFX.tap(); o.remove(); });
        o.querySelector("#swYes").addEventListener("click", ()=>{ o.remove(); pick(); });
      }));
    bindInApp(v);
    // 12/26：表單先收起來，畫面才不會太擠；按「跟別人一起玩」才打開
    const nf = $("nestForm"), openForm = () => { nf.classList.remove("hidden"); const n2 = $("hiNew"); if(n2) n2.classList.add("on"); setTimeout(() => nf.scrollIntoView({ block:"start", behavior:"smooth" }), 60); };
    if($("hiNew")){ nf.classList.add("fromHi"); $("hiNew").addEventListener("click", openForm);
      $("hiOld").addEventListener("click", () => { const o = modal(`<h3>回到我的小窩</h3><div class="hiBack"><button class="btn" data-k="bHave">我有邀請碼／換手機</button><button class="btn sub" data-k="bLinkIn">用已登入的裝置連結</button><button class="btn sub" data-k="bGIn">用 Google 登入</button></div>`);
        o.querySelectorAll("[data-k]").forEach(b => b.addEventListener("click", () => { o.remove(); if(b.dataset.k === "bHave"){ openForm(); nf.classList.add("joinOnly"); } $(b.dataset.k).click(); })); }); 
      $("hiNew").addEventListener("click", () => { nf.classList.remove("joinOnly"); $("joinBox").classList.add("hidden"); }); }
    v.querySelectorAll("[data-try]").forEach(b => b.addEventListener("click", () => quickPlay(b.dataset.try, $("nm").value.trim().slice(0,10), pick, b)));
    const pm=$("privMore"); if(pm) pm.addEventListener("click", ()=>{ $("privFull").classList.toggle("hidden"); pm.textContent = $("privFull").classList.contains("hidden") ? "看完整說明" : "收起來"; });
    let inAppOk = false;
    const bc=$("bCreate"); if(bc) bc.addEventListener("click", async()=>{ const n=getName(); if(!n) return;
      if(inAppName && !inAppOk){ inAppOk = true; const w=v.querySelector(".inAppWarn"); if(w){ w.classList.add("shake"); w.scrollIntoView({block:"center",behavior:"smooth"}); } bc.textContent="還是要在這裡開？再按一次"; return; } bc.disabled=true; try{ save(n); await B.createCouple(n,pick); store.set("mw_tourNew","1"); await enterNest(true); }catch(e){ bc.disabled=false; if(/site_full/.test(String(e.message||e))){ $("err").textContent = ""; siteFullShow(); } else $("err").textContent = "建立失敗："+(e.message||e); } });
    const biw=$("bInstW"); if(biw) biw.addEventListener("click", doInstall);
    const bli=$("bLinkIn"); if(bli) bli.addEventListener("click", ()=>linkJoin(""));
    const bgi=$("bGIn"); if(bgi){ bgi.addEventListener("click", ()=>{ SFX.tap(); gLoginOpen(); });
      // 試用階段：網址有 ?google=1 就直接顯示（不用等伺服器回答）；主畫面 App 不能改網址 → 連點標題 5 下打開
      if(gTry()) bgi.classList.remove("hidden");
      gLoad().then(() => { if(gShow()) bgi.classList.remove("hidden"); }).catch(() => {});
      const tt = v.querySelector(".title"); let tn = 0, tT = 0;
      if(tt) tt.addEventListener("click", () => { clearTimeout(tT); tT = setTimeout(() => tn = 0, 1500); if(++tn >= 5){ tn = 0; try{ sessionStorage.setItem("mw_gTry", "1"); }catch(e){} bgi.classList.remove("hidden"); toast("已打開「用 Google 登入」"); } }); }
    const bh=$("bHave"); if(bh) bh.addEventListener("click", ()=>{ $("joinBox").classList.remove("hidden"); bh.classList.add("hidden"); $("cd").focus(); });
    const bj=$("bJoin"); if(bj) bj.addEventListener("click", async()=>{ const n=getName(); if(!n) return; const c=$("cd").value.trim().toUpperCase(); if(c.length!==6){ $("err").textContent="邀請碼是 6 碼喔"; return; } bj.disabled=true;
      try{ save(n); await B.joinCouple(c,n,pick); store.set("mw_tourNew","1"); history.replaceState(null,"",location.pathname+"#home"); await enterNest(false); }
      catch(e){ bj.disabled=false; const m=String(e.message||e); $("err").textContent = m.includes("code_not_found")?"找不到這個邀請碼，再確認一下":m.includes("too_many_tries")?"輸錯太多次了，請 1 小時後再試":m.includes("name_taken")?"這個名字不能用，請換一個暱稱":m.includes("solo_nest")?"這是單人模式的小窩，別人不能加入。如果是你自己換手機，暱稱要填得跟原本一模一樣喔":m.includes("full")?"這個小窩已經有兩個人了；如果是換手機，請用原本的名字加入":"加入失敗："+m; } });
  }




  // ---------- 聊天室投票（12/25）：所有有聊天室的小窩。題目和票存在共用存檔 polls，聊天室貼一則 kind "poll"（media＝投票 id） ----------
  // polls＝{p:{id:{q 題目, o:[選項], m 複選, a 匿名, by 發起人 uid, at, end 截止(ms，0＝不設), x 提早結束, v:{uid:[選的序號]}}}}，最多留 40 個
  // 匿名＝畫面上不顯示誰投了什麼（存檔裡還是記 uid，懂程式的人看得到）
  let POLLS = {}, pollSub = null, pollTick = null;
  const POLL_MAX = 40, POLL_Q = 40, POLL_O = 20;
  const pollId = id => /^[a-z0-9]{4,16}$/.test(String(id || "")) ? String(id) : "";
  function pollClean(st){
    const out = {}, src = (st && st.p && typeof st.p === "object") ? st.p : {};
    for(const id in src){ if(!pollId(id)) continue; const x = src[id]; if(!x || typeof x !== "object") continue;
      const o = (Array.isArray(x.o) ? x.o : []).slice(0, 6).map(t => String(t || "").slice(0, POLL_O)); if(o.length < 2) continue;
      const v = {}; if(x.v && typeof x.v === "object") for(const u in x.v){ if(!/^[\w-]{1,40}$/.test(u)) continue; const a = (Array.isArray(x.v[u]) ? x.v[u] : []).map(n => +n).filter(n => Number.isInteger(n) && n >= 0 && n < o.length); if(a.length) v[u] = [...new Set(a)].slice(0, x.m ? 6 : 1); }
      out[id] = { q: String(x.q || "").slice(0, POLL_Q), o, m: x.m ? 1 : 0, a: x.a ? 1 : 0, by: String(x.by || ""), at: +x.at || 0, end: +x.end || 0, x: x.x ? 1 : 0, v }; }
    return out;
  }
  const pollOver = x => !!x && (x.x || (x.end && Date.now() >= x.end));
  function pollWatch(){
    if(!pollSub){ pollSub = onState("polls", st => { POLLS = pollClean(st); pollPaint(); });
      getState("polls").then(r => { POLLS = pollClean(r && r.state); pollPaint(); }).catch(() => {}); }
    if(!pollTick) pollTick = setInterval(() => { if(!chatVisible()) return; const now = Date.now();
      if(Object.values(POLLS).some(x => x.end && !x.x && x.end <= now && x.end > now - 61000)) pollPaint(); }, 30000);
  }
  function pollPaint(){ document.querySelectorAll(".pollMsg[data-poll]").forEach(el => { const id = el.dataset.poll; el.innerHTML = pollCard(id); }); }
  function pollEndTxt(x){
    if(x.x) return "已結束";
    if(!x.end) return "";
    if(Date.now() >= x.end) return "已截止";
    const d = new Date(x.end), p = tpParts ? tpParts(x.end) : null, t = p ? `${+p.month}/${+p.day} ${p.hour}:${p.minute}` : d.toLocaleString();
    return `${t} 截止`;
  }
  function pollCard(id){
    const x = POLLS[id];
    if(!x) return `<div class="plHd">${icon("board")}<b>投票</b></div><p class="plWait">投票載入中…</p>`;
    const over = pollOver(x), mine = x.v[me.uid] || [], voters = Object.keys(x.v), tot = voters.length;
    const cnt = x.o.map((_, i) => voters.filter(u => x.v[u].includes(i)).length), top = Math.max(0, ...cnt);
    const nm = u => u === me.uid ? (me.name || "我") : ((members.find(z => z.user_id === u) || {}).name || "");
    const cat = u => u === me.uid ? (me.cat || "orange") : ((members.find(z => z.user_id === u) || {}).cat || "white");
    const tags = [x.m ? "可以複選" : "單選", x.a ? "匿名" : "公開", pollEndTxt(x)].filter(Boolean).map(t => `<i>${esc(t)}</i>`).join("");
    const rows = x.o.map((t, i) => { const n = cnt[i], pct = tot ? Math.round(n / tot * 100) : 0, on = mine.includes(i), win = over && n && n === top;
      const who = !x.a && n ? `<span class="plWho">${voters.filter(u => x.v[u].includes(i)).slice(0, 6).map(u => `<span title="${esc(nm(u))}">${sprite(cat(u), "happy")}</span>`).join("")}${n > 6 ? `<em>+${n - 6}</em>` : ""}</span>` : "";
      return `<button class="plOpt${on ? " on" : ""}${win ? " win" : ""}" data-pv="${i}" ${over ? "disabled" : ""}><span class="plBar" style="width:${pct}%"></span><span class="plBox ${x.m ? "sq" : ""}">${on ? icon("check") : ""}</span><span class="plT" data-noi18n>${esc(t)}</span>${win ? `<span class="plWin">${icon("crown")}</span>` : ""}${who}<span class="plN">${n}</span></button>`; }).join("");
    const by = nm(x.by);
    return `<div class="plHd">${icon("board")}<b>投票</b><span class="plTags">${tags}</span></div><div class="plQ" data-noi18n>${esc(x.q || "（沒有題目）")}</div>${rows}
      <div class="plFt"><span>${tot} 人投了${by ? `・<span data-noi18n>${esc(by)}</span> 發起` : ""}</span>${!over && x.by === me.uid ? `<button class="plEnd" data-pend="${id}">結束投票</button>` : ""}</div>`;
  }
  function pollMsgHtml(m){
    const id = pollId(m.media); if(!id) return `<div class="msg sys"><div class="bub">${esc(m.body || "")}</div></div>`;
    return `<div class="msg sys pollWrap"><div class="pollMsg" data-poll="${id}">${pollCard(id)}</div></div>`;
  }
  async function pollVote(id, i){
    const x0 = POLLS[id]; if(!x0 || pollOver(x0)) return;
    SFX.tap();
    const r = await update("polls", st => { const P = pollClean(st), x = P[id]; if(!x || pollOver(x)) return undefined;
      let a = (x.v[me.uid] || []).slice();
      if(x.m) a = a.includes(i) ? a.filter(n => n !== i) : a.concat(i); else a = a.includes(i) ? [] : [i];
      if(a.length) x.v[me.uid] = a; else delete x.v[me.uid];
      return { p: P }; });
    if(r){ POLLS = pollClean(r); pollPaint(); } else if(updErr) toast("投票沒有成功，再按一次試試");
  }
  async function pollEnd(id){
    const ok = await askConfirm("結束這個投票？", "結束後大家就不能再投了，結果會留在聊天室。", "結束投票");
    if(!ok) return;
    const r = await update("polls", st => { const P = pollClean(st); if(!P[id] || P[id].by !== me.uid) return undefined; P[id].x = 1; return { p: P }; });
    if(r){ POLLS = pollClean(r); pollPaint(); SFX.select(); }
  }
  function askConfirm(title, msg, yes){ return new Promise(res => { const o = modal(`<h3>${esc(title)}</h3><p>${esc(msg)}</p><div class="exAct"><button class="btn sub" data-no>取消</button><button class="btn" data-yes>${esc(yes)}</button></div>`);
    let done = false; const fin = v => { if(done) return; done = true; o.remove(); res(v); };
    o.querySelector("[data-no]").onclick = () => fin(false); o.querySelector("[data-yes]").onclick = () => fin(true);
    new MutationObserver((_, ob) => { if(!o.isConnected){ ob.disconnect(); fin(false); } }).observe(document.body, { childList:true }); }); }
  function pollNew(){
    const ENDS = [["0","不設"],["1h","1 小時"],["tn","今晚 12 點"],["1d","24 小時"],["3d","3 天"]];
    const o = modal(`<h3>發起投票</h3>
      <label class="plL">問題<input id="plQ" maxlength="${POLL_Q}" placeholder="例如：週末去哪裡吃？"></label>
      <div class="plL">選項</div><div class="plOs" id="plOs"></div>
      <button class="btn sub plAdd" id="plAdd">＋ 加一個選項</button>
      <div class="plSw"><button data-sw="m">可以複選</button><button data-sw="a">匿名投票</button></div>
      <div class="plL">截止時間</div><div class="plEnds" id="plEnds">${ENDS.map(([k, n]) => `<button data-end="${k}" class="${k === "0" ? "on" : ""}">${n}</button>`).join("")}</div>
      <p class="k plNote" id="plNote">公開投票：大家看得到誰投了什麼。</p>
      <div class="exAct"><button class="btn sub" id="plNo">取消</button><button class="btn" id="plGo">發起投票</button></div>`, "plModal");
    const box = o, os = box.querySelector("#plOs"); let sw = { m:0, a:0 }, endK = "0";
    const addOpt = (v = "") => { if(os.children.length >= 6) return; const d = document.createElement("div"); d.className = "plOr";
      d.innerHTML = `<input maxlength="${POLL_O}" placeholder="選項 ${os.children.length + 1}"><button class="plDel" title="拿掉">×</button>`; d.querySelector("input").value = v;
      d.querySelector(".plDel").onclick = () => { if(os.children.length <= 2){ toast("至少要 2 個選項"); return; } d.remove(); box.querySelector("#plAdd").classList.toggle("hidden", os.children.length >= 6); };
      os.appendChild(d); box.querySelector("#plAdd").classList.toggle("hidden", os.children.length >= 6); };
    addOpt(); addOpt();
    box.querySelector("#plAdd").onclick = () => { SFX.tap(); addOpt(); const l = os.lastElementChild; l && l.querySelector("input").focus(); };
    const note = () => { box.querySelector("#plNote").textContent = (sw.a ? "匿名投票：畫面上只顯示票數，不顯示誰投了什麼。" : "公開投票：大家看得到誰投了什麼。") + (sw.m ? "每個人可以選好幾個。" : ""); };
    box.querySelectorAll("[data-sw]").forEach(b => b.onclick = () => { const k = b.dataset.sw; sw[k] = sw[k] ? 0 : 1; b.classList.toggle("on", !!sw[k]); SFX.select(); note(); });
    box.querySelectorAll("[data-end]").forEach(b => b.onclick = () => { endK = b.dataset.end; box.querySelectorAll("[data-end]").forEach(x => x.classList.toggle("on", x === b)); SFX.select(); });
    box.querySelector("#plNo").onclick = () => o.remove();
    box.querySelector("#plGo").onclick = async () => {
      const q = box.querySelector("#plQ").value.trim().slice(0, POLL_Q), opts = [...os.querySelectorAll("input")].map(i => i.value.trim().slice(0, POLL_O)).filter(Boolean);
      if(!q){ toast("先寫一個問題吧"); return; }
      if(opts.length < 2){ toast("至少要 2 個選項"); return; }
      if(new Set(opts).size !== opts.length){ toast("有兩個選項一樣喔"); return; }
      const now = Date.now(); let end = 0;
      if(endK === "1h") end = now + 3600e3; else if(endK === "1d") end = now + 864e5; else if(endK === "3d") end = now + 3 * 864e5;
      else if(endK === "tn"){ const p = tpParts(now); end = Date.parse(`${p.year}-${p.month}-${p.day}T23:59:59+08:00`) + 1000; if(end - now < 600e3) end += 864e5; }
      const id = now.toString(36) + Math.random().toString(36).slice(2, 6), btn = box.querySelector("#plGo"); btn.disabled = true;
      const r = await update("polls", st => { const P = pollClean(st); P[id] = { q, o: opts, m: sw.m, a: sw.a, by: me.uid, at: now, end, x: 0, v: {} };
        const ids = Object.keys(P).sort((a, b) => P[b].at - P[a].at); ids.slice(POLL_MAX).forEach(k => delete P[k]); return { p: P }; });
      if(!r){ btn.disabled = false; toast(updErr === "too_big" ? "投票太多了，存不下" : "沒有發起成功，再試一次"); return; }
      POLLS = pollClean(r);
      try{ const row = await B.send(`📊 發起了投票：${q}`, "poll", me.name, me.cat, id); addMessage(row); o.remove(); SFX.select(); }
      catch(e){ btn.disabled = false; toast("傳送失敗，請檢查網路"); }
    };
  }
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest(".pollMsg [data-pv], .pollMsg [data-pend]"); if(!b) return;
    const card = b.closest(".pollMsg"), id = card && card.dataset.poll; if(!id) return;
    if(b.dataset.pend != null) pollEnd(id); else pollVote(id, +b.dataset.pv); });
  // ---------- 匯出聊天紀錄（12/25）：整個小窩的對話存成一個 .html，打開就是聊天泡泡 ----------
  // 只用前端：B.messages／B.messagesBefore 一批 500 則往前抓（每批之間停一下，不讓主機太忙）。照片、語音只放說明（照片網址會過期）。
  const EXP_PAGE = 500;
  function tpParts(t){ const d = new Date(t); const f = new Intl.DateTimeFormat("en-CA", { timeZone:"Asia/Taipei", year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit", hour12:false, weekday:"short" }).formatToParts(d); const o = {}; f.forEach(x => o[x.type] = x.value); if(o.hour === "24") o.hour = "00"; return o; }
  const WKZ = { Sun:"日", Mon:"一", Tue:"二", Wed:"三", Thu:"四", Fri:"五", Sat:"六" };
  function chatExportOpen(){
    const today = tpDay();
    const o = modal(`<h3>匯出聊天紀錄</h3>
      <div class="exRange" id="exR"><button data-r="all" class="on">全部</button><button data-r="30">最近 30 天</button><button data-r="cus">自己選日期</button></div>
      <div class="exDates hidden" id="exD"><label>從<input type="date" id="exFrom" max="${today}" data-nokb></label><label>到<input type="date" id="exTo" value="${today}" max="${today}" data-nokb></label></div>
      <p class="k exNote">檔案裡會有${isFam() ? "全家" : "你們"}的對話，傳給別人之前想一下喔。照片和語音只會寫「照片」「語音」，不會放進去。</p>
      <div class="exProg hidden" id="exP"><div class="exBar"><i id="exBarI"></i></div><span id="exPT">整理中…</span></div>
      <div class="exAct"><button class="btn sub" id="exNo">取消</button><button class="btn" id="exGo">開始匯出</button></div>`);
    const box = o.el || o; let r = "all", stop = false, busy = false;
    const q = sel => (box.querySelector ? box.querySelector(sel) : $(sel.slice(1)));
    box.querySelectorAll("#exR [data-r]").forEach(b => b.addEventListener("click", () => { if(busy) return; r = b.dataset.r; box.querySelectorAll("#exR button").forEach(x => x.classList.toggle("on", x === b)); q("#exD").classList.toggle("hidden", r !== "cus"); SFX.select(); }));
    q("#exNo").addEventListener("click", () => { stop = true; o.close ? o.close() : box.remove(); });
    q("#exGo").addEventListener("click", async () => {
      if(busy) return;
      let from = null, to = null;
      if(r === "30") from = new Date(Date.now() - 30 * 864e5);
      if(r === "cus"){ const a = q("#exFrom").value, b = q("#exTo").value;
        if(a) from = new Date(a + "T00:00:00+08:00"); if(b) to = new Date(b + "T23:59:59+08:00");
        if(from && to && from > to){ toast("開始的日期要比結束早喔"); return; } }
      busy = true; q("#exGo").disabled = true; q("#exP").classList.remove("hidden");
      try{
        const rows = await chatExportFetch(from, to, n => { if(stop) throw new Error("stop"); q("#exPT").textContent = `已經抓了 ${n} 則…`; q("#exBarI").style.width = Math.min(95, 8 + Math.log10(n + 1) * 22) + "%"; });
        if(stop) return;
        if(!rows.length){ q("#exPT").textContent = "這段時間沒有聊天紀錄"; busy = false; q("#exGo").disabled = false; return; }
        q("#exPT").textContent = `整理 ${rows.length} 則訊息…`;
        const html = await chatExportHtml(rows, from, to);
        q("#exBarI").style.width = "100%";
        const d = tpParts(Date.now()), name = `喵的小窩聊天紀錄 ${d.year}${d.month}${d.day}.html`;
        const file = new File([html], name, { type:"text/html" });
        q("#exPT").innerHTML = `好了！共 ${rows.length} 則`;
        const act = q(".exAct"); act.innerHTML = `<button class="btn sub" id="exDl">下載</button>${navigator.canShare && navigator.canShare({ files:[file] }) ? `<button class="btn" id="exSh">分享／存到檔案</button>` : ""}`;
        const dl = () => { const u = URL.createObjectURL(file), a = document.createElement("a"); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); toast("下載好了，到「下載」資料夾找找看"); };
        q("#exDl").addEventListener("click", () => { SFX.tap(); dl(); });
        const sh = q("#exSh"); if(sh) sh.addEventListener("click", async () => { SFX.tap(); try{ await navigator.share({ files:[file], title:"喵的小窩聊天紀錄" }); }catch(e){ if(e && e.name !== "AbortError") dl(); } });
      }catch(e){
        if(String(e && e.message) === "stop") return;
        busy = false; q("#exGo").disabled = false; q("#exPT").textContent = "網路有點不穩，沒有匯出成功，再按一次試試";
      }
    });
  }
  async function chatExportFetch(from, to, prog){
    const all = []; let batch = await B.messages(EXP_PAGE), guard = 0;
    while(batch && batch.length){
      batch.sort((a, b) => a.id - b.id);
      for(let i = batch.length - 1; i >= 0; i--){ const m = batch[i], t = new Date(m.created_at); if(to && t > to) continue; if(from && t < from) { batch = null; break; } all.push(m); }
      prog(all.length);
      if(!batch || batch.length < EXP_PAGE || ++guard > 400) break;
      const oldest = batch[0].id;
      await new Promise(res => setTimeout(res, 150));
      batch = await B.messagesBefore(oldest, EXP_PAGE);
    }
    return all.reverse();
  }
  async function chatExportHtml(rows, from, to){
    const E = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);
    const svgUri = svg => "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(svg)));
    const cls = new Map(), css = [];
    const art = (cat, pose, opt) => { const k = cat + "|" + pose; if(!cls.has(k)){ const n = "a" + cls.size; cls.set(k, n); let sv = ""; try{ sv = sprite(cat || "orange", pose, opt); }catch(e){ sv = sprite("orange", "normal"); } css.push(`.${n}{background-image:url("${svgUri(sv)}")}`); } return cls.get(k); };
    const catNow = uid => { const x = members.find(z => z.user_id === uid); return x ? x.cat : null; };
    const nm = m => m.sender === me.uid ? (me.name || "我") : (m.name || nameOf(m.sender));
    let font = "";
    try{ const b = await (await fetch("fonts/Cubic_11.woff2")).blob(); font = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => res(""); fr.readAsDataURL(b); }); }catch(e){}
    const out = []; let lastDay = "", lastWho = "";
    for(const m of rows){
      if(m.kind === "ping") continue;
      if(m.kind === "memo" && String(m.body || "").startsWith("📮")) continue;
      const p = tpParts(m.created_at), day = `${p.year}/${p.month}/${p.day}`;
      if(day !== lastDay){ out.push(`<div class="day"><span>${day}（${WKZ[p.weekday] || ""}）</span></div>`); lastDay = day; lastWho = ""; }
      const tm = `${p.hour}:${p.minute}`;
      const sysK = ["game","greet","status","truce","pin","memo","call","album","watch","makeup","poll"];
      if(sysK.includes(m.kind)){ out.push(`<div class="sys"><span>${E(mBody(m))}</span><i>${tm}</i></div>`); lastWho = ""; continue; }
      const mine = m.sender === me.uid, cat = catNow(m.sender) || m.cat || "orange";
      let inner = "";
      const rq = replyOf(m), quote = rq ? `<div class="rq"><b>${E(rq.n || "")}</b>${E(rq.t || "")}</div>` : "";
      if(m.kind === "sticker"){ const st = STK_BY[m.body], L = stkLook(m.body); const pose = st ? st[1] : (STK.includes(m.body) ? m.body : "happy");
        inner = `${quote}<span class="stk ${art(cat, L && L.bd ? "happy" : pose, Pix.isBd(cat) ? { plain:true } : undefined)}" title="${E(st ? st[2] : "貼圖")}"></span>${st ? `<small class="stkN">${E(st[2])}</small>` : ""}`; }
      else if(m.kind === "image" || m.kind === "photo_gone") inner = `<div class="bub note">📷 照片</div>`;
      else if(m.kind === "voice") inner = `<div class="bub note">🎤 語音${voiceSecs(m) ? " " + Math.round(voiceSecs(m)) + " 秒" : ""}</div>`;
      else if(m.kind === "poke") inner = `<div class="bub">🐾 戳了一下</div>`;
      else if(m.kind === "letter") inner = `<div class="bub letter"><b>💌 一封信</b>${E(m.body)}</div>`;
      else inner = `<div class="bub">${quote}${isSched(m) ? `<span class="tag">定時訊息</span>` : ""}${E(m.body)}</div>`;
      const showWho = !mine && lastWho !== m.sender;
      out.push(`<div class="m${mine ? " me" : ""}">${mine ? "" : `<span class="av ${showWho ? art(cat, "normal") : ""}"></span>`}<div class="col">${showWho ? `<span class="who">${E(nm(m))}</span>` : ""}<div class="line">${inner}<i class="tm">${tm}</i></div></div></div>`);
      lastWho = mine ? "" : m.sender;
    }
    const ppl = [me].concat(members.filter(x => x.user_id !== me.uid).map(x => ({ uid:x.user_id, name:x.name, cat:x.cat })));
    const head = ppl.map(x => `<span class="hp"><span class="av big ${art(x.cat || "orange", "happy")}"></span><b>${E(x.name || "")}</b></span>`).join(`<span class="hh">${MI().mid ? "♥" : ""}</span>`);
    const a = tpParts(rows[0].created_at), z = tpParts(rows[rows.length - 1].created_at), now = tpParts(Date.now());
    const range = `${a.year}/${a.month}/${a.day} ～ ${z.year}/${z.month}/${z.day}`;
    return `<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>喵的小窩・聊天紀錄</title><style>
${font ? `@font-face{font-family:Cubic;src:url(${font}) format("woff2")}` : ""}
*{box-sizing:border-box}body{margin:0;background:#fbf3e8;background-image:radial-gradient(#f0dcc8 1.2px,transparent 1.4px);background-size:22px 22px;font-family:Cubic,"PingFang TC","Noto Sans TC",sans-serif;color:#4a3b3b;-webkit-font-smoothing:none}
.wrap{max-width:560px;margin:0 auto;padding:14px 12px 40px}
header{background:#fffaf0;border:3px solid #4a3b3b;box-shadow:4px 4px 0 #c98fa0;padding:14px 12px;text-align:center;margin-bottom:14px}
header h1{margin:0 0 10px;font-size:20px;font-weight:400;color:#d45c7f}header h1 small{display:block;font-size:12px;color:#8a7777;margin-top:4px}
.ppl{display:flex;justify-content:center;align-items:flex-end;gap:10px;flex-wrap:wrap}.hp{display:flex;flex-direction:column;align-items:center;gap:2px;font-size:13px}.hp b{font-weight:400}.hh{color:#ff8fab;font-size:18px;padding-bottom:20px}
.meta{margin-top:10px;font-size:12px;color:#8a7777;line-height:1.7}
.av{flex:0 0 36px;width:36px;height:36px;background:center/contain no-repeat;image-rendering:pixelated}.av.big{width:54px;height:54px}
.day{text-align:center;margin:16px 0 8px}.day span{display:inline-block;background:#4a3b3b;color:#fff3e0;font-size:12px;padding:3px 10px}
.sys{text-align:center;margin:8px 0;font-size:12px;color:#7a6262}.sys span{display:inline-block;background:#fff0f4;border:2px dashed #e3b3c2;padding:4px 10px;max-width:88%;line-height:1.5}.sys i{display:block;font-style:normal;font-size:10px;color:#b09a9a;margin-top:2px}
.m{display:flex;gap:7px;margin:5px 0;align-items:flex-start}.m.me{justify-content:flex-end}.col{max-width:78%;display:flex;flex-direction:column}.m.me .col{align-items:flex-end}
.who{font-size:11px;color:#8a7777;margin:2px 0 2px 2px}.line{display:flex;align-items:flex-end;gap:5px}.m.me .line{flex-direction:row-reverse}
.bub{background:#fff;border:2px solid #4a3b3b;box-shadow:2px 2px 0 rgba(74,59,59,.25);padding:7px 10px;font-size:14px;line-height:1.55;white-space:pre-wrap;word-break:break-word}
.m.me .bub{background:#ffd6e2}.bub.note{color:#8a7777;background:#f6efe8}.bub.letter{background:#fff7d6}.bub.letter b{display:block;font-weight:400;color:#c7732e;margin-bottom:3px}
.tm{font-style:normal;font-size:10px;color:#a99;white-space:nowrap}.tag{display:inline-block;font-size:10px;background:#e8f4ff;border:1px solid #9cc4e4;padding:0 4px;margin-right:4px}
.rq{font-size:12px;color:#7a6262;border-left:3px solid #ff8fab;padding:2px 6px;margin-bottom:5px;background:rgba(255,255,255,.6)}.rq b{font-weight:400;margin-right:4px;color:#d45c7f}
.stk{display:block;width:84px;height:84px;background:center/contain no-repeat;image-rendering:pixelated}.stkN{display:block;font-size:10px;color:#a99}
footer{text-align:center;font-size:11px;color:#a99;margin-top:24px;line-height:1.7}
${css.join("\n")}
</style></head><body><div class="wrap"><header><h1>喵的小窩・聊天紀錄<small>${E(MI().name || "")}</small></h1><div class="ppl">${head}</div><div class="meta">${range}・共 ${rows.length} 則訊息<br>${now.year}/${now.month}/${now.day} ${now.hour}:${now.minute} 由 ${E(me.name || "")} 匯出</div></header>
${out.join("\n")}
<footer>喵的小窩 Meow Nest ・ https://meow-nest.github.io/<br>照片和語音沒有放進這個檔案・字型：俐方體11號（SIL Open Font License）</footer></div></body></html>`;
  }
  // ---------- 新手導覽（12/25）：第一次開小窩／加入的人，一隻貓帶著看 下面選單（首頁、遊戲、寵物機、聊天／連線、設定）----------
  // mw_tourNew＝建立或加入時設定，mw_tour＝看過（跳過也算）。設定「其他」→「新手導覽」可以再看一次。
  async function maybeTour(){
    if(store.get("mw_tourNew") !== "1" || store.get("mw_tour") === "1") return;
    for(let i = 0; i < 1200; i++){ if(onNest() && !document.querySelector(".careModal, .pcGift, .lockOv, .mwTour, .ime") && !document.hidden) break; await new Promise(r => setTimeout(r, 1000)); }
    if(onNest() && store.get("mw_tour") !== "1") tourStart();
  }
  function tourSteps(){
    const nb = k => { const b = document.querySelector(`#nav [data-go="${k}"]`); return b && b.offsetParent ? b : null; };
    const fam = isFam(), solo = isSolo();
    const L = [];
    const h = nb(isAdmin ? "nest" : "home");
    if(h) L.push({ el: h, t: "小窩首頁", d: "每天在這裡簽到、看你們的稱號和親密小魚乾，活動也會放在這裡。", go: isAdmin ? "nest" : "home" });
    const g = nb("games");
    if(g) L.push({ el: g, t: "小遊戲", d: `小遊戲都在這裡！不知道玩什麼的話，用上面的分類標籤找${solo ? "「單人」" : "「雙人」"}最快。`, go: "games", spot: "#gTabs" });
    const p = nb("pet");
    if(p) L.push({ el: p, t: "寵物機", d: "中間這顆蛋可以養一隻自己的電子小貓，記得常常回來照顧牠。" });
    const c = nb("chat");
    if(c) L.push({ el: c, t: "聊天", d: fam ? "跟家人聊天、傳貼圖、打電話都在這裡。" : "跟 ta 聊天、傳貼圖、打電話都在這裡。" });
    const pt = nb("party");
    if(pt) L.push({ el: pt, t: "連線", d: "想找人一起玩？這裡可以跟其他小窩的喵友配對、開房間。" });
    const st = nb("settings");
    if(st) L.push({ el: st, t: "設定", d: "換貓咪、整體風格、字體大小都在這裡。想再看一次導覽，也在設定的「其他」。" });
    return L;
  }
  function tourStart(){
    const old = document.querySelector(".mwTour"); if(old) old.remove();
    const steps = tourSteps(); if(!steps.length) return;
    if(kb){ try{ kb.hide && kb.hide(); }catch(e){} }
    const back = isAdmin ? "nest" : "home";
    if(route !== back) go(back);
    const root = document.createElement("div"); root.className = "mwTour"; root.setAttribute("data-notap", "");
    root.innerHTML = `<div class="mtSpot"></div><div class="mtCard"><div class="mtCat">${sprite(me.cat || "orange", "happy")}</div><div class="mtBody"><b class="mtT"></b><p class="mtD"></p><div class="mtDots"></div><div class="mtBtns"><button class="mtSkip">跳過</button><button class="btn mtNext">下一步</button></div></div></div>`;
    document.body.appendChild(root);
    const spot = root.querySelector(".mtSpot"), card = root.querySelector(".mtCard");
    let i = -1, raf = 0, cur = null, gone = false;
    const finish = () => { if(gone) return; gone = true; store.set("mw_tour", "1"); cancelAnimationFrame(raf); removeEventListener("resize", place); root.classList.add("out"); setTimeout(() => root.remove(), 260); if(route !== back) go(back); };
    function target(){ if(!cur) return null; if(cur.spot){ const e = document.querySelector(cur.spot); if(e && e.offsetParent){ const r = e.getBoundingClientRect(); if(r.bottom > 0 && r.top < innerHeight) return e; } } return cur.el && cur.el.isConnected ? cur.el : document.querySelector(`#nav [data-go="${cur.el && cur.el.dataset.go}"]`); }
    function place(){
      const e = target(); if(!e) return;
      const r = e.getBoundingClientRect(), pad = 6;
      Object.assign(spot.style, { left: (r.left - pad) + "px", top: (r.top - pad) + "px", width: (r.width + pad * 2) + "px", height: (r.height + pad * 2) + "px" });
      const cw = Math.min(340, innerWidth - 24), ch = card.offsetHeight || 150;
      let x = r.left + r.width / 2 - cw / 2; x = Math.max(12, Math.min(innerWidth - cw - 12, x));
      const below = r.top < innerHeight / 2;
      let y = below ? r.bottom + 16 : r.top - ch - 16; y = Math.max(10, Math.min(innerHeight - ch - 10, y));
      Object.assign(card.style, { left: x + "px", top: y + "px", width: cw + "px" });
      card.classList.toggle("up", !below);
    }
    function loop(){ place(); if(!gone) raf = requestAnimationFrame(loop); }
    function show(n){
      i = n; cur = steps[i]; if(!cur){ finish(); return; }
      if(cur.go && route !== cur.go) go(cur.go);
      else if(!cur.go && route !== back) go(back);
      root.querySelector(".mtT").textContent = cur.t;
      root.querySelector(".mtD").textContent = cur.d;
      root.querySelector(".mtDots").innerHTML = steps.map((_, k) => `<i class="${k === i ? "on" : ""}"></i>`).join("");
      root.querySelector(".mtNext").textContent = i === steps.length - 1 ? "開始玩吧！" : "下一步";
      card.classList.remove("pop"); void card.offsetWidth; card.classList.add("pop");
      if(SFX.select) SFX.select();
    }
    root.querySelector(".mtNext").addEventListener("click", e => { e.stopPropagation(); show(i + 1); });
    root.querySelector(".mtSkip").addEventListener("click", e => { e.stopPropagation(); SFX.tap(); finish(); });
    root.addEventListener("click", e => { if(e.target === root || e.target === spot) show(i + 1); });
    addEventListener("resize", place);
    show(0); loop();
  }
  // ---------- enter the nest ----------
  async function enterNest(justCreated){
    $("top").classList.remove("hidden"); $("nav").classList.remove("hidden");
    B.on("msg", addMessage);
    if(B._h && B._h.rx) B.on("rx", p => { if(!p || !p.m || p.u === me.uid) return; const o = MRX[p.m] = MRX[p.m] || {}; if(p.r) o[p.u] = p.r; else delete o[p.u]; if(chatVisible()) drawList(false, true); });
    B.on("bc", p=>{ if(p && p.from !== me.uid && (!p.to || p.to === me.uid)) bcSubs.slice().forEach(h=>{ try{ h(p); }catch(e){} }); });
    if(B._h && B._h.sg) B.on("sg", p => SGH.slice().forEach(h => { try{ h(p); }catch(e){} }));
    setInterval(() => { if(liteGate("flp", 30000)) famLivePoll(); }, 15000); setTimeout(famLivePoll, 3000); finvWatch();
    document.addEventListener("visibilitychange", () => { if(document.visibilityState === "visible") famLivePoll(); });
    // 全家一起玩：誰在場、遊戲廣播
    B.on("bc", p=>{ if(!p || p.to !== "__fam" || p.from === me.uid || !isFam()) return;
      if(p.t === "famHere"){ famHereGot(p); return; }
      if(p.famg && p.famg === FH.g) (FH.bcs || []).slice().forEach(h => { try{ h(p); }catch(e){} }); });
    // 家人觀戰的「加油」
    B.on("bc", p=>{ if(!p || p.t !== "famCheer" || p.from === me.uid || !Array.isArray(p.to) || !p.to.includes(me.uid)) return; const f = members.find(m => m.user_id === p.from); if(!f) return; SFX.heart(); toast(`${sprite(f.cat || "orange", "love")} ${esc(f.name)} 在旁邊看你們玩，幫你加油！`, 3500); });
    B.on("members", async()=>{ const sig = () => members.map(x=>[x.user_id,x.name,x.cat].join("|")).join(","); const s0 = sig(); members = await B.members(); renderHeader(); if(route==="home"){ if(sig() !== s0) render(); } else if(chatVisible()){ if(sig() === s0) markReadDom(); else drawList(false); } });
    B.on("msg", ()=>{ lastRt = Date.now(); }); B.on("bc", ()=>{ lastRt = Date.now(); });
    B.on("state", (game, version, state)=>{ lastRt = Date.now(); },);
    B.on("state", (game, version, state)=>{ if(!stateCache[game] || version > stateCache[game].version){
        // 家人模式：對方真的下了一步（不是自己存的）才在聊天室說「誰跟誰在玩」，只是打開遊戲不會說
        if(stateCache[game] && isFam()){ const i = String(game).indexOf(":"); if(i > 0 && game === gk(game.slice(0, i))) famAnnounce(game.slice(0, i)); }
        stateCache[game]={version,state:sfix(game,state)}; emitState(game); } });
    // someone whose app is in the background counts as offline, so they still get notifications
    // 12/21 一直閃：連線一下斷一下時，對方會「上線→離線→上線」一直跳（貓一直換姿勢）。上線馬上算，離線要 12 秒都沒回來才算
    const offT = {};
    const presApply = () => { renderHeader(); (ctx._presence||[]).forEach(h=>h()); };
    B.on("presence", list=>{ const now = new Set(list.filter(x=>!x.away).map(x=>x.uid)); let ch = false;
      now.forEach(u => { clearTimeout(offT[u]); delete offT[u]; if(!online.has(u)){ online.add(u); ch = true; } });
      [...online].forEach(u => { if(now.has(u) || offT[u]) return; offT[u] = setTimeout(() => { delete offT[u]; online.delete(u); presApply(); }, 12000); });
      if(ch) presApply(); });
    B.on("status", s=>{ connected = s==="SUBSCRIBED"; if(connected) lastUp = Date.now(); if(s==="SUBSCRIBED") resync(); });
    // 保險：連線斷掉太久就重新連；玩遊戲時每 10 秒偷偷確認有沒有新的一步（即時連線斷了也收得到 ta 的下一步）
    clearInterval(watchT); watchT = setInterval(async ()=>{
      if(!B || !B.coupleId || document.visibilityState !== "visible") return;
      if(!connected && Date.now() - lastUp > 15000){ lastUp = Date.now(); B.reconnect(); }
      // 省流量：即時連線正常時不用一直問，只有斷線中、或超過 30 秒都沒收到任何即時消息時才確認一次
      const quiet = Date.now() - lastRt > 30000;
      // 11/30 省資料庫：單人遊戲不用問；即時連線正常時，90 秒都沒消息才問一次（以前 30 秒就開始每 10 秒問）
      const longQuiet = Date.now() - lastRt > 90000;
      if(route === "game" && curGame && !curGame.solo && stateSubs[curGame.id] && stateSubs[curGame.id].length && (connected ? (longQuiet && liteGate("wt", 60000)) : liteGate("wt", 10000))){ const g = curGame.id; lastRt = Date.now();
        try{ const r = await B.getState(g); if(r && (!stateCache[g] || r.version > stateCache[g].version)){ stateCache[g] = { version:r.version, state:sfix(g, r.state) }; emitState(g); } }catch(e){} }
    }, 10000);
    window.addEventListener("online", ()=>{ if(B && B.coupleId) B.reconnect(); });
    members = await B.members();
    const mine = members.find(m=>m.user_id===me.uid); if(mine){ if(!me.name) me.name=mine.name; if(!me.cat) me.cat=mine.cat; }
    olderDone = false; olderLoaded = false;
    try{ messages = await B.messages(); }catch(e){ messages=[]; }
    if(messages.length < 80) olderDone = true;
    await getState("moqi").catch(()=>{});
    try{ const md = await getState("mood"); moodSt = md ? clone(md.state) : null; shownMakeup = moodSt && moodSt.makeup && moodSt.makeup.last ? moodSt.makeup.last.n : 0; }catch(e){}
    onState("mood", onMood);
    try{ const q = await B.quotaMB(); if(q) albumLimit = q*1e6; }catch(e){}
    setTimeout(loadSite, 5000); setInterval(loadSite, 6*3600e3);
    if(B.touch){ B.touch(); setInterval(()=>B.touch(), 3*3600e3); }
    B.isOwner && B.isOwner().then(async o=>{ if(!o) return; isAdmin = true; document.body.classList.add("admin"); try{ dpInit(); }catch(e){ console.error(e); } if(!$("admFab")){ const af = document.createElement("button"); af.id = "admFab"; af.innerHTML = icon("wrench") + "後台"; af.addEventListener("click", () => { SFX.tap(); lastGame = null; go("home"); }); document.body.appendChild(af); } xmasApply(); renderBadge(); if(B.adminRole) admRole = await B.adminRole(); document.body.classList.toggle("admsolo", isSolo());
      const hb = document.querySelector('#nav [data-go="home"]'); if(hb) hb.lastChild.textContent = "後台"; if($("niHome")) $("niHome").innerHTML = icon("wrench");
      if(route==="home" || route==="settings") render(); }).catch(()=>{});
    try{ const rm = await getState("room"); roomMode = validMode(rm && rm.state && rm.state.mode); roomWing = rm && rm.state && rm.state.wing === "devil" ? "devil" : "angel"; roomWc = validWc(rm && rm.state && rm.state.wc); roomDc = validDc(rm && rm.state && rm.state.dc); roomTl = validTl(rm && rm.state && rm.state.tl); }catch(e){}
    if(justCreated && pendingMode!=="couple"){ roomMode = pendingMode; await update("room", st=>Object.assign(st||{}, { mode:pendingMode })); }
    finvWatch();
    onState("room", st=>{ const m = validMode(st && st.mode), w = st && st.wing === "devil" ? "devil" : "angel", wc = validWc(st && st.wc), dc = validDc(st && st.dc), tl = validTl(st && st.tl); if(m!==roomMode || w!==roomWing || wc!==roomWc || dc!==roomDc || tl!==roomTl){ roomMode = m; roomWing = w; roomWc = wc; roomDc = dc; roomTl = tl; render(); } });
    for(const g of ["daily","pet","fishing","album","notes"]) await getState(g).catch(()=>{});
    onState("album", onAlbumState);
    await getState("voice").catch(()=>{});
    onState("voice", ()=>{ if(chatVisible()) drawList(false); });
    await getState("pins").catch(()=>{});
    onState("pins", ()=>drawPinBar());
    setTimeout(()=>maybeNews(justCreated), 1600);
    setTimeout(()=>maybeSurvey().catch(()=>{}), 4500);
    setTimeout(()=>lvCheckin().catch(()=>{}), 1500);
    bdLoad().then(()=>setTimeout(()=>maybeBday().catch(()=>{}), 2500)).catch(()=>{});
    setTimeout(()=>maybeTour().catch(()=>{}), 1400);
    setTimeout(()=>maybePcGift().catch(()=>{}), 3200);
    setTimeout(()=>maybeMaidGift().catch(()=>{}), 4200);
    setTimeout(()=>qsBoot().catch(()=>{}), 2600);
    setTimeout(()=>tyBoot().catch(()=>{}), 1800);
    setTimeout(()=>wtBoot().catch(()=>{}), 1500);
    setTimeout(()=>gAfterNew().catch(()=>{}), 2400);
    setTimeout(()=>maybeOffGift().catch(()=>{}), 4200);
    setTimeout(checkFb, 2400);
    setInterval(refreshTiles, 60000);
    if(!NO_MEDIA){ setTimeout(cleanupVoices, 8000); setInterval(cleanupVoices, 3*3600e3); }
    if(!NO_MEDIA) setTimeout(()=>{ const a = stateCache.album && stateCache.album.state; if(!a || Date.now()-(a.at||0) > 12*3600e3) recountAlbum().catch(()=>{}); }, 4000);
    onState("daily", ()=>refreshHomeBox("dailyBox", dailyCard, bindDaily));
    onState("pet", ()=>refreshHomeBox("petGo", petStrip, v=>{ const pg=$("petGo"); if(pg) pg.addEventListener("click", ()=>go("game-pet")); }));
    clearInterval(truceTimer); truceTimer = setInterval(tickTruce, 1000);
    B.track({ name: me.name, cat: me.cat });
    // 回報「我還在」：打開、回到畫面時一次，開著的話每 2 分鐘一次（後台的上線人數、現在在線用）
    let seenT = 0; const touchSeen = () => { if(!B.touchSeen || Date.now() - seenT < 2.9e5 * LF()) return; seenT = Date.now(); B.touchSeen().catch(e=>{ seenT = /touch_seen|function|404/i.test(String(e&&e.message||e)) ? Date.now() + 36e5 : 0; }); };   // 資料庫還沒更新的話，1 小時後再試
    touchSeen(); setInterval(()=>{ if(document.visibilityState==="visible") touchSeen(); }, 1.2e5);
    document.addEventListener("visibilitychange", ()=>{ if(document.visibilityState==="visible") touchSeen(); });
    B.connect(); lobbyStart();
    const wg = justCreated || new URLSearchParams(location.search).has("g") ? (quickGo ? games.find(g => g.id === quickGo) : wantGame()) : null;
    const wgOk = quickGo !== "" && wg && (wg.solo || (!justCreated && !isSolo()));   // 雙人遊戲要等另一半進來，剛開好的小窩先照舊給邀請碼
    try{ const u = new URL(location.href); if(u.searchParams.has("g")){ u.searchParams.delete("g"); history.replaceState(null, "", u.pathname + u.search + u.hash); } }catch(e){}
    if(wgOk) location.hash = "game-" + wg.id; else if(justCreated && quickGo === "") location.hash = "games";
    else if(justCreated) location.hash = isSolo() ? "home" : "settings"; else if(!location.hash || location.hash==="#") location.hash="home";
    ptRefresh();
    { const rc = new URLSearchParams(location.search).get("room");
      if(rc){ try{ localStorage.setItem("mw_ptJoin", rc.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6)); }catch(e){}
        try{ const u = new URL(location.href); u.searchParams.delete("room"); history.replaceState(null, "", u.pathname + u.search + "#party"); }catch(e){}
        location.hash = "party"; } }
    if(!/^#(game-|chat|party|watch)/.test(location.hash)) await Promise.race([gHome(), new Promise(r => setTimeout(r, 2500))]);   // 首頁的養貓、寵物機小圖一次畫好，不要先空著
    render(); gBg();
    // 換手機的提醒：直接進遊戲的人先讓他玩，回到首頁再說
    if(justCreated && isSolo()){ const mv = () => { if(onNest() && !document.querySelector(".careModal, .mwTour")) return showMoveTip(); setTimeout(mv, 700); }; setTimeout(mv, 900); }
    if(justCreated && !wgOk) setTimeout(()=>toast(isSolo() ? `${sprite(me.cat,"wave")} 小窩建好了！挑一個遊戲開始玩吧` : `${sprite(me.cat,"wave")} 小窩建好了！把邀請碼傳給${pw()}吧`, 5000), 300);
    if(pushState()==="on") subscribePush().catch(()=>{});
    clearNotifs();
  }
  let lastUp = Date.now(), watchT = 0, lastRt = Date.now();
  async function resync(){
    try{ const ms = await B.messages(); ms.forEach(addMessage); }catch(e){}
    for(const g of Object.keys(stateSubs)){ try{ const r=await B.getState(g); if(r && (!stateCache[g] || r.version>stateCache[g].version)){ stateCache[g]={version:r.version,state:sfix(g,r.state)}; emitState(g); } }catch(e){} }
    try{ members = await B.members(); renderHeader(); }catch(e){}
  }
  ctx.onPresence = h => { (ctx._presence = ctx._presence||[]).push(h); return ()=>{ ctx._presence = ctx._presence.filter(x=>x!==h); }; };

  IME.hooks.listen = () => SFX.meow(1.18);
  // ---------- start ----------
  async function start(){
    setupHaptic(); applyTheme(); applyFont(); applyKbTheme(); applyKbSize(); applyWall(); xmasApply();
    noticeLoad(); setInterval(noticeLoad, 120000); document.addEventListener("visibilitychange", () => { if(document.visibilityState === "visible") noticeLoad(); });
    document.addEventListener("pointerdown", e=>{ if(e.button>0) return;
      if(e.target.closest && e.target.closest(".ime")){ if(kbVib()) haptic(); return; }   // keyboard: own sound + animation
      if(e.target.closest && e.target.closest("[data-notap]")) return;   // 遊戲自己要安靜（例如脆皮捏捏：要聽捏的聲音）
      if(store.get("mw_tapfx")!=="0") tapFx(e.clientX,e.clientY); haptic(); SFX.tap(); }, {passive:true});
    if(Lock.on()) showLock();
    $("midHeart").innerHTML = icon(MI().mid || "heart");
    $("niHome").innerHTML = icon(isAdmin ? "wrench" : "home"); if($("niNest")) $("niNest").innerHTML = icon("home"); if($("niGames")) $("niGames").innerHTML = icon("paw"); if($("niParty")) $("niParty").innerHTML = icon("duo"); $("niChat").innerHTML = icon("chat"); $("niSet").innerHTML = icon("gear"); if($("niAlb")) $("niAlb").innerHTML = icon("camera");
    $("decos").innerHTML = [["orange","loaf","left:-8px;top:140px"],["gray","curl","right:-6px;top:340px"],["calico","normal","left:-10px;bottom:150px"],["black","happy","right:-8px;bottom:90px"]].map(([c,k,p])=>`<div class="deco" style="${p}">${sprite(c,k,{soft:true})}</div>`).join("");
    // 12/18 月建議＋站長：下面分成「首頁」（小窩）和「遊戲」兩顆，一般人按了直接到那一頁（不再跳回剛剛玩的遊戲）；站長的後台照舊
    document.querySelectorAll("#nav button").forEach(b=>b.addEventListener("click",()=>{ const t=b.dataset.go;
      if(t==="nest" || (!isAdmin && (t==="home" || t==="games")) || (isAdmin && t==="games")){ lastGame = null; go(t); try{ window.scrollTo(0, 0); }catch(e){} return; }
      if(t==="home" && route!=="game" && lastGame) go(lastGame); else go(t); }));
    window.addEventListener("hashchange", ()=>{ if(B && B.coupleId) render(); });
    let sleepT = 0;
    document.addEventListener("visibilitychange", ()=>{
      if(!B || !B.coupleId) return;
      if(document.visibilityState==="visible"){ clearTimeout(sleepT); if(!(B.wake && B.wake())) B.reconnect(); B.track({ name: me.name, cat: me.cat }); clearNotifs(); if(chatVisible()) markSeen(); checkFb(); checkStillIn(); }
      else { B.track({ name: me.name, cat: me.cat, away: Date.now() });
        // 放在背景超過 30 秒就先斷開即時頻道（省即時訊息額度；通話中、跟朋友的房間裡不斷）
        clearTimeout(sleepT); sleepT = setTimeout(() => { if(document.visibilityState === "hidden" && !CALL && !(PT && PT.room) && B.sleep) B.sleep(); }, 180000); }   // 背景 3 分鐘才斷線（以前 30 秒：切出去又回來就要重新連線＋重抓全部資料，人多時很吃資料庫）
    });
    window.addEventListener("pagehide", ()=>{ try{ B.track({ name: me.name, cat: me.cat, away: Date.now() }); }catch(e){} });
    if("serviceWorker" in navigator && !window.__mock){ navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(r=>r.update()).catch(()=>{}); navigator.serviceWorker.addEventListener("message", e=>{ if(e.data && e.data.go) go(e.data.go); if(e.data && e.data.act === "poke") pokeBack(); }); }
    try{ const q = new URLSearchParams(location.search); if(q.get("act") === "poke"){ q.delete("act"); history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : "") + location.hash); pokeBack(); } }catch(e){}
    if(!cfg.API_URL && !window.__mock){ $("view").innerHTML = `<div class="box form"><h2>還沒設定好</h2><div class="help">config.js 裡還沒有填主機網址。</div></div>`; $("top").classList.add("hidden"); return; }
    $("view").innerHTML = `<div class="box form" id="bootBox"><div class="preview">${sprite("orange","loaf")}</div>喵～載入中…<div class="help" id="bootWait"></div></div>`;
    // 伺服器很慢時不要讓人一直看著「載入中」：8 秒後說明、可以重新整理（載入完成就不會顯示）
    const ntcP = fetch("notice.json", { cache:"no-store" }).then(r => r.ok ? r.json() : null).catch(() => null);   // 有維護公告（card）時，等很久的說明改成維護中
    const bootT = [8000, 20000].map((ms, i) => setTimeout(async () => { const w = $("bootWait"); if(!w) return;
      let nt = await ntcP; if(!$("bootWait")) return;
      if(!(nt && nt.on && nt.card)){ try{ const x = JSON.parse(store.get("mw_ntcDb") || "null"); if(x && x.on && x.card) nt = x; }catch(e){} }
      if(nt && nt.on && nt.card && !/修好|恢復/.test(nt.card.t || "")){ const c = nt.card;
        w.innerHTML = `<div class="bootMt">${icon("bell")}<b>${esc(c.t || "維護中")}</b>${c.time ? `<span>${esc(c.time)}</span>` : ""}<i>${esc(c.msg || nt.text || "")}</i></div>`
          + (i ? `<div style="margin-top:10px"><button class="btn" data-reload="1">重新整理</button></div>${miniCard("維護的時候，先來玩單人小遊戲")}` : "");
        const rb = w.querySelector("[data-reload]"); if(rb) rb.addEventListener("click", () => location.reload()); return; }
      w.innerHTML = (i ? "還在排隊…是喵的小窩的伺服器太忙，<b>不是你的網路有問題</b>。資料都還在，不用擔心。<br>可以先等一下，或關掉 App 過幾分鐘再打開。" : "喵的小窩的伺服器有點慢（不是你的網路問題），正在排隊中，請稍等一下喵～")
        + (i ? `<div style="margin-top:10px"><button class="btn" data-reload="1">重新整理</button></div>${miniCard()}` : "");
      const rb = w.querySelector("[data-reload]"); if(rb) rb.addEventListener("click", () => location.reload()); }, ms));
    try{
      if(me.name){ const gh = (/^#game-(\w+)$/.exec(location.hash) || [])[1]; if(gh && GL.files[gh]) gNeed(gh).catch(() => {}); else gHome(); }   // 以前來過的人：一邊連線一邊先載
      B = makeBackend(cfg);
      me.uid = await B.init();
      const code = new URLSearchParams(location.search).get("join");
      const lk = new URLSearchParams(location.search).get("link");   // 掃 QR code 進來：連結裝置
      if(lk){ try{ const u = new URL(location.href); u.searchParams.delete("link"); history.replaceState(null, "", u.pathname + u.search + u.hash); }catch(e){} }
      const mem = await B.membership();
      if(mem && (!code || code.toUpperCase()===mem.code)){ me.name = me.name||mem.name; me.cat = me.cat||mem.cat; const svCat = mem.cat; await enterNest(false); catSync(svCat); }
      else if(mem && code){ await switchAsk(mem, code); }   // 已經在小窩裡，又點了別人的邀請連結：先說清楚會離開現在的小窩
      else { onboarding(code||""); const w = wantGame(); gBg((w ? [w.id] : []).concat(HI_G)); }
      if(lk) setTimeout(() => linkJoin(lk), 400);
    }catch(e){
      console.error(e);
      $("view").innerHTML = `<div class="box form"><div class="preview">${sprite("orange","surprised")}</div><h2>連不上小窩</h2><div class="err">${bootErrTxt(e)}</div><button class="btn" data-reload="1">再試一次</button>${bootErrNet(e) ? `<div class="k" id="bootAuto" style="text-align:center;margin-top:6px"></div>` : ""}${miniCard()}</div>`; const rl = $("view").querySelector("[data-reload]"); if(rl) rl.addEventListener("click", ()=>location.reload());
      if(bootErrNet(e)){ let n = 20; const ba = $("bootAuto"); const tk = setInterval(() => { if(!ba || !ba.isConnected){ clearInterval(tk); return; } n--; ba.textContent = `${n} 秒後自動再試一次…`; if(n <= 0){ clearInterval(tk); location.reload(); } }, 1000); if(ba) ba.textContent = `${n} 秒後自動再試一次…`; }
    }
  }

  function clearNotifs(){ try{ if(navigator.serviceWorker) navigator.serviceWorker.ready.then(r=>r.getNotifications()).then(ns=>ns.forEach(n=>n.close())).catch(()=>{}); }catch(e){} }
  function registerGame(g){ const s = games.find(x => x.id === g.id); if(s) Object.assign(s, g); else games.push(g); }
  return { start, registerGame, setGames, needGame: gNeed, ctx, svCheck: () => maybeSurvey() };
})();
