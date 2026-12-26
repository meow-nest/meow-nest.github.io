/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// 喵的小窩 內建鍵盤：注音（含選字、詞語聯想）、英文、數字符號、常用語、表情
// 詞庫：zhuyin.txt（由酷音 libchewing 詞庫轉換，LGPL-2.1-or-later）
const IME = (function(){
  const INIT = "ㄅㄆㄇㄈㄉㄊㄋㄌㄍㄎㄏㄐㄑㄒㄓㄔㄕㄖㄗㄘㄙ", MED = "ㄧㄨㄩ", FIN = "ㄚㄛㄜㄝㄞㄟㄠㄡㄢㄣㄤㄥㄦ", TONE = "ˊˇˋ˙";
  const ZH_ROWS = ["ㄅㄉˇˋㄓˊ˙ㄚㄞㄢㄦ","ㄆㄊㄍㄐㄔㄗㄧㄛㄟㄣ","ㄇㄋㄎㄑㄕㄘㄨㄜㄠㄤ","ㄈㄌㄏㄒㄖㄙㄩㄝㄡㄥ"];
  const EN_ROWS = ["qwertyuiop","asdfghjkl","zxcvbnm"];
  const SYM_ROWS = [["1","2","3","4","5","6","7","8","9","0"],["，","。","？","！","、","：","；","「","」","…"],["～","（","）","@","#","%","&","+","❤"]];
  /* 符號兩頁（跟手機一樣 123／#+=），中文、英文各一套全形／半形 */
  const SYM_PAGES = {
    zh: [[["1","2","3","4","5","6","7","8","9","0"],["－","／","：","；","（","）","＄","＠","「","」"],["。","，","、","？","！","～","…"]],
         [["【","】","｛","｝","＃","％","＾","＊","＋","＝"],["＿","＼","｜","《","》","〈","〉","『","』","・"],["．","￥","＆","❤","★","♪","＊"]]],
    en: [[["1","2","3","4","5","6","7","8","9","0"],["-","/",":",";","(",")","$","&","@","\""],[".",",","?","!","'","…","~"]],
         [["[","]","{","}","#","%","^","*","+","="],["_","\\","|","<",">","€","£","¥","•","`"],[".",",","?","!","'","❤","★"]]]
  };

  const hooks = {};   // hooks.listen(): played when voice input starts (set by app.js)
  // ---------- dictionary ----------
  const EXTRA = [["好想你",["ㄏㄠˇ","ㄒㄧㄤˇ","ㄋㄧˇ"]],["想你了",["ㄒㄧㄤˇ","ㄋㄧˇ","ㄌㄜ˙"]],["抱抱",["ㄅㄠˋ","ㄅㄠˋ"]],["親親",["ㄑㄧㄣ","ㄑㄧㄣ"]],["在幹嘛",["ㄗㄞˋ","ㄍㄢˋ","ㄇㄚˊ"]],
    ["到家了",["ㄉㄠˋ","ㄐㄧㄚ","ㄌㄜ˙"]],["下班了",["ㄒㄧㄚˋ","ㄅㄢ","ㄌㄜ˙"]],["等我",["ㄉㄥˇ","ㄨㄛˇ"]],["睡了嗎",["ㄕㄨㄟˋ","ㄌㄜ˙","ㄇㄚ˙"]],["想我嗎",["ㄒㄧㄤˇ","ㄨㄛˇ","ㄇㄚ˙"]],
    ["我愛你",["ㄨㄛˇ","ㄞˋ","ㄋㄧˇ"]],["愛你",["ㄞˋ","ㄋㄧˇ"]],["晚安",["ㄨㄢˇ","ㄢ"]],["早安",["ㄗㄠˇ","ㄢ"]],["寶貝",["ㄅㄠˇ","ㄅㄟˋ"]],["吃飯了嗎",["ㄔ","ㄈㄢˋ","ㄌㄜ˙","ㄇㄚ˙"]]];
  let dict = null, sylList = [], sylCode = {}, sylParts = [], loading = null;
  function parseSyl(s){ const o={i:"",m:"",f:"",t:""}; for(const ch of s){ if(INIT.includes(ch)) o.i=ch; else if(MED.includes(ch)) o.m=ch; else if(FIN.includes(ch)) o.f=ch; else if(TONE.includes(ch)) o.t=ch; } return o; }
  function load(url){
    if(dict) return Promise.resolve();
    if(loading) return loading;
    loading = fetch(url).then(r=>{ if(!r.ok) throw new Error("dict "+r.status); return r.text(); }).then(txt=>{
      const nl = txt.indexOf("\n");
      sylList = txt.slice(0,nl).split(" ");
      const A = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_-";
      sylList.forEach((s,i)=>{ sylCode[s] = A[(i/64)|0]+A[i%64]; sylParts[i] = parseSyl(s); });
      dict = new Map();
      let p = nl+1;
      while(p < txt.length){ let e = txt.indexOf("\n",p); if(e<0) e = txt.length; const t = txt.indexOf("\t",p); if(t>0 && t<e) dict.set(txt.slice(p,t), txt.slice(t+1,e)); p = e+1; }
      // couple phrases that should win over more "common" words
      for(const [w, ss] of EXTRA){ let key = ""; for(const x of ss){ const c = sylCode[x]; if(!c){ key = null; break; } key += c; } if(!key) continue;
        const cur = dict.get(key) || ""; if(!cur.split(" ").some(e=>e.split(":")[0]===w)) dict.set(key, (w+":9000000 "+cur).trim()); }
    });
    loading.catch(()=>{ loading = null; });
    return loading;
  }
  const parsed = new Map(), NONE = [];
  // 字典載入後，趁手機有空的時候先把單一個音的字整理好（第一次打字就不會卡）
  let warmed = false;
  function warm(){ if(warmed || !dict) return; warmed = true; let i = 0; const idle = window.requestIdleCallback || (f => setTimeout(() => f({ timeRemaining: () => 8 }), 30));
    const step = dl => { while(i < sylList.length && dl.timeRemaining() > 2){ lookupKey(sylCode[sylList[i]]); i++; } if(i < sylList.length) idle(step); else if(!sylFreq) idle(() => buildSylFreq()); }; idle(step); }
  function lookupKey(key){
    const raw = dict && dict.get(key); if(!raw) return NONE;
    if(typeof raw !== "string") return raw;   // 已經整理過的直接用
    const out = raw.split(" ").map(x=>{ const k = x.lastIndexOf(":"); return k>0 ? { w:x.slice(0,k), f:+x.slice(k+1) } : { w:x, f:0 }; });
    dict.set(key, out); return out;
  }
  function lookup(syls){
    let key = "";
    for(const s of syls){ const c = sylCode[s]; if(!c) return []; key += c; }
    return lookupKey(key);
  }
  // a syllable typed without a tone is stored as "ㄋㄧ*" and matches every tone
  function expand(s){ if(!s.endsWith("*")) return sylCode[s] ? [s] : []; const b = s.slice(0,-1); return [b, b+"ˊ", b+"ˇ", b+"ˋ", b+"˙"].filter(v=>sylCode[v]); }
  const anyCache = new Map(), expCache = new Map();
  function expCodes(x){ let v = expCache.get(x); if(!v){ v = expand(x).map(y=>sylCode[y]); expCache.set(x, v); } return v; }
  function lookupAny(syls){
    if(!syls.some(x=>x.endsWith("*"))) return lookup(syls);
    const key = syls.join("|"); if(anyCache.has(key)) return anyCache.get(key);
    // 直接把每種聲調組合接成查字典用的代碼（打字時每按一下要查上萬次，這樣快很多）
    let combos = [""];
    for(const x of syls){ const v = expCodes(x); if(!v.length){ anyCache.set(key, []); return []; } const nx = []; outer: for(const c of combos) for(const y of v){ nx.push(c + y); if(nx.length >= 400) break outer; } combos = nx; }
    const best = new Map();
    for(const c of combos){ const rs = lookupKey(c); for(let i = 0; i < rs.length; i++){ const r = rs[i], o = best.get(r.w); if(!o || r.f > o.f) best.set(r.w, r); } }
    const out = [...best.values()].sort((a,b)=>b.f-a.f); if(anyCache.size > 4000) anyCache.clear(); anyCache.set(key, out); return out;
  }
  function partialSyls(cur){
    // all known syllables matching what has been typed so far (any tone)
    const res = [];
    sylList.forEach((s,i)=>{ const p = sylParts[i]; if(!p.i && !p.m && !p.f) return;
      if(cur.i && p.i!==cur.i) return; if(!cur.i && p.i && (cur.m||cur.f)) return;
      if(cur.m && p.m!==cur.m) return; if(!cur.m && cur.f && p.m) return;
      if(cur.f && p.f!==cur.f) return; if(!cur.f && cur.m && p.f && !cur.i && false) return;
      res.push(s); });
    return res;
  }
  // ---------- 記住使用者選過的字（同一個音，選過的排前面；只存在這支手機）----------
  const LKEY = "mw_imeLearn"; let learn = null;
  const learnLoad = () => { if(learn) return learn; try{ learn = JSON.parse(localStorage.getItem(LKEY) || "{}") || {}; }catch(e){ learn = {}; } return learn; };
  const readKey = syls => syls.map(x=>String(x).replace(/[*ˊˇˋ˙]/g,"")).join("|");
  function learnScore(syls, w){ const L = learnLoad()[readKey(syls)]; return L && L[w] || 0; }
  function learnAdd(syls, w){
    if(!syls.length || !w) return; const L = learnLoad(), k = readKey(syls); const m = L[k] = L[k] || {};
    m[w] = (m[w] || 0) + 1;
    const ks = Object.keys(L); if(ks.length > 1500){ for(const x of ks.slice(0, ks.length - 1200)) delete L[x]; }
    try{ localStorage.setItem(LKEY, JSON.stringify(L)); }catch(e){}
  }
  // best conversion of the syllables: prefer long phrases, then frequent characters
  function convert(syls){
    const n = syls.length; if(!n) return "";
    const best = new Array(n+1).fill(-1e9), back = new Array(n+1); best[0] = 0;
    for(let i=1;i<=n;i++) for(let j=Math.max(0,i-5);j<i;j++){
      if(best[j] < -1e8) continue;
      const c = lookupAny(syls.slice(j,i)); if(!c.length) continue;
      let top = c[0], ls = 0; for(const x of c.slice(0, 60)){ const v = learnScore(syls.slice(j,i), x.w); if(v > ls){ ls = v; top = x; } }
      const sc = best[j] + (i-j>1 ? 9*(i-j) : 0) + Math.log((top.f||0)+2) + (ls ? 6 + Math.log(ls + 1) * 3 : 0);
      if(sc > best[i]){ best[i] = sc; back[i] = [j, top.w]; }
    }
    if(best[n] < -1e8){ // unknown syllable somewhere: fall back per syllable
      return syls.map(s=>{ const c=lookupAny([s]); return c.length?c[0].w:s.replace("*",""); }).join("");
    }
    let out = "", i = n; while(i>0){ const [j,w] = back[i]; out = w + out; i = j; } return out;
  }

  // ---------- next-key prediction (for smart touch) ----------
  let sylFreq = null, startDist = null;
  function buildSylFreq(){
    sylFreq = {};
    sylList.forEach((s0,i)=>{ const c = lookup([s0]); let f = 0; for(const x of c) f += (x.f||0); sylFreq[s0] = Math.sqrt(f+1); });
  }
  // probability of each key being the next one, given what's being typed right now
  function nextKeyProbs(cur){
    if(!sylFreq) buildSylFreq();
    const P = {}, add = (k,w)=>{ P[k] = (P[k]||0) + w; };
    let completeW = 0;
    sylList.forEach((s0,i)=>{ const p = sylParts[i], F = sylFreq[s0]; if(!F || (!p.i && !p.m && !p.f)) return;
      if(cur.i && p.i!==cur.i) return; if(cur.m && p.m!==cur.m) return; if(cur.f && p.f!==cur.f) return;
      if(!cur.i && (cur.m||cur.f) && p.i) return; if(!cur.m && cur.f && p.m) return;
      let next;
      if(!cur.i && !cur.m && !cur.f) next = p.i || p.m || p.f;
      else if(cur.f) next = null;
      else if(cur.m) next = p.f || null;
      else next = p.m || p.f || null;
      if(next) add(next, F); else { add(p.t || " ", F); completeW += F; } });
    if(completeW && (cur.i||cur.m||cur.f)){ // toneless typing: the next syllable may start right away
      if(!startDist) startDist = nextKeyProbs({i:"",m:"",f:""});
      for(const k in startDist) add(k, startDist[k] * completeW * 0.35);
    }
    let sum = 0; for(const k in P) sum += P[k]; if(sum) for(const k in P) P[k] /= sum;
    return P;
  }

  // ---------- 聯想詞: words that start with a character ----------
  let assocIdx = null;
  function buildAssoc(){
    assocIdx = new Map();
    for(const v of dict.values()) for(const e of (typeof v === "string" ? v.split(" ") : v)){
      let w, f; if(typeof e === "string"){ const k = e.lastIndexOf(":"); w = k>0 ? e.slice(0,k) : e; f = k>0 ? +e.slice(k+1) : 0; } else { w = e.w; f = e.f || 0; }
      const ch = [...w];
      if(ch.length < 2 || ch.length > 4) continue;
      let l = assocIdx.get(ch[0]); if(!l){ l = []; assocIdx.set(ch[0], l); } l.push([ch.slice(1).join(""), f]);
    }
    for(const [k,l] of assocIdx){ l.sort((a,b)=>b[1]-a[1]); const seen = new Set(), out = []; for(const [w] of l){ if(!seen.has(w)){ seen.add(w); out.push(w); if(out.length>=18) break; } } assocIdx.set(k, out); }
  }
  const ALT_ZH0 = "1234567890-", ALT_EN = ["1234567890", "@#$_&-+()", "*\"':;!?"];
  const PUNCT_ZH = ["。","？","！","、","…","～","：","；","「","」"], PUNCT_EN = [".","?","!","'","\"","-",":",";","(",")"];
  const LS_ = { get(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }, set(k,v){ try{ localStorage.setItem(k,v); }catch(e){} } };

  // ---------- 拼音／粵拼／日文（12/10）：打羅馬字母，跟注音一樣選字 ----------
  // 拼音直接借注音字典（拼音一個音＝注音一個音，不分聲調）；粵拼、日文、繁轉簡各自另外的字典（ime/，用到才下載）
  const LANGS = { zh:{ n:"注音", s:"注" }, py:{ n:"拼音", s:"拼" }, yue:{ n:"粵拼", s:"粵" }, ja:{ n:"日本語", s:"あ" }, en:{ n:"English", s:"ABC" } };
  const ROM = m => m === "py" || m === "yue" || m === "ja";
  function langsOn(){ let v = String(LS_.get("mw_kbLangs") || "zh,en").split(",").filter((x, i, a) => LANGS[x] && a.indexOf(x) === i); if(!v.length) v = ["zh", "en"]; return v; }
  const wantHans = () => LS_.get("mw_kbHans") === "1";
  let imeBase = "";   // ime/ 資料夾的位置（跟 zhuyin.txt 同一層）
  const IME_V = "1";
  function fetchTxt(name){ return fetch(imeBase + "ime/" + name + "?v=" + IME_V).then(r => { if(!r.ok) throw new Error(name + " " + r.status); return r.text(); }); }
  // 分隔音節：一串字母切成最少個音（xian＝先，不是 xi an），最後沒打完的音留在 rest
  function romSeg(raw, set, pre, maxL){
    const syls = [], raws = []; let rest = "";
    const parts = String(raw).split("'");
    parts.forEach((p, pi) => {
      if(!p) return;
      const last = pi === parts.length - 1, n = p.length, f = new Array(n + 1).fill(1e9), bk = new Array(n + 1); f[0] = 0;
      for(let i = 1; i <= n; i++) for(let l = Math.min(maxL, i); l >= 1; l--){ const j = i - l; if(f[j] + 1 < f[i] && set.has(p.slice(j, i))){ f[i] = f[j] + 1; bk[i] = j; } }
      let end = n;
      if(f[n] >= 1e9){ end = -1; for(let i = n - 1; i >= 0; i--) if(f[i] < 1e9 && pre.has(p.slice(i))){ end = i; break; } }
      if(end < 0){ syls.push("?" + p); raws.push(p); return; }   // 切不出來：整段當成一個不認得的音
      const seg = []; let i = end; while(i > 0){ seg.unshift(p.slice(bk[i], i)); i = bk[i]; }
      for(const s of seg){ syls.push(s); raws.push(s); }
      if(end < n){ if(last) rest = p.slice(end); else { syls.push("?" + p.slice(end)); raws.push(p.slice(end)); } }
    });
    return { syls, raws, rest };
  }
  function prefixSet(list){ const s = new Set(); for(const x of list) for(let i = 1; i <= x.length; i++) s.add(x.slice(0, i)); return s; }
  // 一串音轉成最好的一句（先選長的詞，再選常用的字）
  function romConv(syls, look, learnK){
    const n = syls.length; if(!n) return "";
    const best = new Array(n + 1).fill(-1e9), back = new Array(n + 1); best[0] = 0;
    for(let i = 1; i <= n; i++) for(let j = Math.max(0, i - 6); j < i; j++){
      if(best[j] < -1e8) continue;
      const c = look(syls.slice(j, i)); if(!c.length) continue;
      let top = c[0], ls = 0; for(const x of c.slice(0, 40)){ const v = learnScore(learnK(syls.slice(j, i)), x.w); if(v > ls){ ls = v; top = x; } }
      const sc = best[j] + (i - j > 1 ? 9 * (i - j) : 0) + Math.log((top.f || 0) + 2) + (ls ? 6 + Math.log(ls + 1) * 3 : 0);
      if(sc > best[i]){ best[i] = sc; back[i] = [j, top.w]; }
    }
    if(best[n] < -1e8) return syls.map(s => { const c = look([s]); return c.length ? c[0].w : s.replace(/^\?/, ""); }).join("");
    let out = "", i = n; while(i > 0){ const [j, w] = back[i]; out = w + out; i = j; } return out;
  }
  // 注音 → 拼音（不帶聲調），用來把注音字典變成拼音字典
  const ZY_I = { "ㄅ":"b","ㄆ":"p","ㄇ":"m","ㄈ":"f","ㄉ":"d","ㄊ":"t","ㄋ":"n","ㄌ":"l","ㄍ":"g","ㄎ":"k","ㄏ":"h","ㄐ":"j","ㄑ":"q","ㄒ":"x","ㄓ":"zh","ㄔ":"ch","ㄕ":"sh","ㄖ":"r","ㄗ":"z","ㄘ":"c","ㄙ":"s" };
  const ZY_F = { "":"", "ㄚ":"a","ㄛ":"o","ㄜ":"e","ㄝ":"e","ㄞ":"ai","ㄟ":"ei","ㄠ":"ao","ㄡ":"ou","ㄢ":"an","ㄣ":"en","ㄤ":"ang","ㄥ":"eng","ㄦ":"er",
    "ㄧ":"i","ㄧㄚ":"ia","ㄧㄛ":"io","ㄧㄝ":"ie","ㄧㄞ":"iai","ㄧㄠ":"iao","ㄧㄡ":"iu","ㄧㄢ":"ian","ㄧㄣ":"in","ㄧㄤ":"iang","ㄧㄥ":"ing",
    "ㄨ":"u","ㄨㄚ":"ua","ㄨㄛ":"uo","ㄨㄞ":"uai","ㄨㄟ":"ui","ㄨㄢ":"uan","ㄨㄣ":"un","ㄨㄤ":"uang","ㄨㄥ":"ong",
    "ㄩ":"v","ㄩㄝ":"ve","ㄩㄢ":"van","ㄩㄣ":"vn","ㄩㄥ":"iong" };
  function zy2py(z){
    const p = parseSyl(z), I = ZY_I[p.i] || "", F = ZY_F[p.m + p.f];
    if(F == null) return null;
    if(!I){
      if(!F) return null;
      if(p.m === "ㄧ") return F === "i" ? "yi" : F === "iu" ? "you" : F === "in" || F === "ing" ? "y" + F : "y" + F.slice(1);
      if(p.m === "ㄨ") return F === "u" ? "wu" : F === "ui" ? "wei" : F === "un" ? "wen" : F === "ong" ? "weng" : "w" + F.slice(1);
      if(p.m === "ㄩ") return F === "iong" ? "yong" : "yu" + F.slice(1).replace(/^e/, "e");
      return F;
    }
    if(!F) return /^(zh|ch|sh|r|z|c|s)$/.test(I) ? I + "i" : null;
    if(p.m === "ㄩ" && /^[jqx]$/.test(I)) return I + F.replace(/^v/, "u");
    if(F === "o" && !/^[bpmfl]$/.test(I)) return null;
    return I + F;
  }
  let PY = null;   // 拼音 → 注音（不帶聲調）
  function pyBuild(){
    if(PY || !dict) return PY; const m = new Map();
    for(const s of sylList){ const b = s.replace(/[ˊˇˋ˙]/g, ""); if(m.has(b)) continue; const p = zy2py(b); if(!p) continue;
      const add = k => { if(!PY_SET.has(k)){ PY_SET.add(k); PY_Z.set(k, b); } };
      add(p); if(p.includes("v")){ add(p.replace(/v/g, "u:")); if(/^[nl]ve$/.test(p)) add(p.replace("ve", "ue")); }
      m.set(b, p); }
    PY = m; PY_PRE = prefixSet(PY_SET); return PY;
  }
  const PY_SET = new Set(), PY_Z = new Map(); let PY_PRE = new Set();
  const E_PY = {
    ready: () => !!dict && !!pyBuild(), load: () => Promise.resolve(),
    seg: raw => (pyBuild(), romSeg(raw.replace(/u:/g, "v"), PY_SET, PY_PRE, 6)),
    comps: r => [...PY_SET].filter(s => s.startsWith(r) && !s.includes(":")),
    look: syls => { const z = []; for(const s of syls){ const b = PY_Z.get(s); if(!b) return NONE; z.push(b + "*"); } return lookupAny(z); }
  };
  // 粵拼：ime/yue.txt 每行「音 音\t詞:頻率 …」
  let YUE = null, YUE_SET = new Set(), YUE_PRE = new Set(), yueLoading = null;
  const E_YUE = {
    ready: () => !!YUE,
    load: () => YUE ? Promise.resolve() : (yueLoading = yueLoading || fetchTxt("yue.txt").then(t => { const m = new Map();
      for(const line of t.split("\n")){ const k = line.indexOf("\t"); if(k < 0) continue; const key = line.slice(0, k); m.set(key, line.slice(k + 1)); for(const s of key.split(" ")) YUE_SET.add(s); }
      YUE_PRE = prefixSet(YUE_SET); YUE = m; }).catch(e => { yueLoading = null; throw e; })),
    seg: raw => romSeg(raw, YUE_SET, YUE_PRE, 6),
    comps: r => [...YUE_SET].filter(s => s.startsWith(r)),
    look: syls => { if(!YUE || syls.some(s => s[0] === "?")) return NONE; const key = syls.join(" "), raw = YUE.get(key); if(!raw) return NONE; if(typeof raw !== "string") return raw;
      const out = raw.split(" ").map(x => { const k = x.lastIndexOf(":"); return { w: x.slice(0, k), f: +x.slice(k + 1) }; }); YUE.set(key, out); return out; }
  };
  // 日文：羅馬字 → 平假名，再查 ime/ja.txt（「讀音\t寫法,分數 …」，分數越小越常用；= 跟讀音一樣、~ 片假名）
  const KANA_ROWS = { "":"あいうえお", k:"かきくけこ", g:"がぎぐげご", s:"さしすせそ", z:"ざじずぜぞ", t:"たちつてと", d:"だぢづでど", n:"なにぬねの", h:"はひふへほ", b:"ばびぶべぼ", p:"ぱぴぷぺぽ", m:"まみむめも", y:"や\u0000ゆいぇよ", r:"らりるれろ", w:"わうぃううぇを", l:"ぁぃぅぇぉ", x:"ぁぃぅぇぉ", v:"ゔぁゔぃゔゔぇゔぉ", f:"ふぁふぃふふぇふぉ", j:"じゃじじゅじぇじょ" };
  const RK = (() => { const m = { "-":"ー", nn:"ん", "n'":"ん", shi:"し", chi:"ち", tsu:"つ", fu:"ふ", ji:"じ", xtu:"っ", ltu:"っ", xtsu:"っ", xya:"ゃ", xyu:"ゅ", xyo:"ょ", lya:"ゃ", lyu:"ゅ", lyo:"ょ", xwa:"ゎ", xka:"ヵ", xke:"ヶ", wo:"を", wa:"わ", wi:"うぃ", we:"うぇ", wu:"う", ye:"いぇ", yi:"い",
      tsa:"つぁ", tsi:"つぃ", tse:"つぇ", tso:"つぉ", thi:"てぃ", dhi:"でぃ", thu:"てゅ", dhu:"でゅ", twu:"とぅ", dwu:"どぅ", she:"しぇ", che:"ちぇ", je:"じぇ", "zh":"←", "zj":"↓", "zk":"↑", "zl":"→", "z.":"…", "z,":"‥" };
    const V = "aiueo";
    for(const [c, row] of Object.entries(KANA_ROWS)){ if(c === "y" || c === "w" || c === "v" || c === "f" || c === "j") continue; for(let i = 0; i < 5; i++) if(!m[c + V[i]]) m[c + V[i]] = row[i]; }
    "vfj".split("").forEach(c => { const r = { v:["ゔぁ","ゔぃ","ゔ","ゔぇ","ゔぉ"], f:["ふぁ","ふぃ","ふ","ふぇ","ふぉ"], j:["じゃ","じ","じゅ","じぇ","じょ"] }[c]; for(let i = 0; i < 5; i++) m[c + V[i]] = r[i]; });
    m.ya = "や"; m.yu = "ゆ"; m.yo = "よ";
    const I = { k:"き", g:"ぎ", s:"し", z:"じ", t:"ち", c:"ち", d:"ぢ", n:"に", h:"ひ", b:"び", p:"ぴ", m:"み", r:"り" };
    for(const [c, k] of Object.entries(I)){ m[c + "ya"] = k + "ゃ"; m[c + "yu"] = k + "ゅ"; m[c + "yo"] = k + "ょ"; m[c + "ye"] = k + "ぇ"; }
    for(const [c, k] of [["sh","し"],["ch","ち"],["j","じ"]]){ m[c + "a"] = k + "ゃ"; m[c + "u"] = k + "ゅ"; m[c + "o"] = k + "ょ"; }
    m.ja = "じゃ"; m.ju = "じゅ"; m.jo = "じょ"; m.cha = "ちゃ"; m.chu = "ちゅ"; m.cho = "ちょ"; m.ca = "か"; m.cu = "く"; m.co = "こ"; m.qa = "くぁ"; m.qi = "くぃ"; m.qe = "くぇ"; m.qo = "くぉ";
    return m; })();
  const RK_PRE = prefixSet(Object.keys(RK));
  // 羅馬字轉假名：回傳假名（一個字一個音）和還沒打完的字母
  function toKana(raw){
    let out = "", i = 0; const s = String(raw);
    while(i < s.length){
      const c = s[i];
      if(!/[a-z'\-.,]/.test(c)){ out += c; i++; continue; }   // 已經是假名（選字後剩下的）
      if(c === "n" && i + 1 < s.length && !/[aiueony']/.test(s[i + 1])){ out += "ん"; i++; continue; }
      if(c === "n" && s[i + 1] === "n" && i + 2 < s.length && /[aiueoy]/.test(s[i + 2])){ out += "ん"; i++; continue; }   // konnichiha → こんにちは
      if(i + 1 < s.length && c === s[i + 1] && /[bcdfghjklmpqrstvwxyz]/.test(c)){ out += "っ"; i++; continue; }
      let hit = 0; for(let l = 4; l >= 1; l--){ const p = s.slice(i, i + l); if(p.length === l && RK[p]){ out += RK[p]; i += l; hit = 1; break; } }
      if(hit) continue;
      const tail = s.slice(i);
      if(RK_PRE.has(tail)) return { kana: out, rest: tail };
      out += c; i++;   // 認不得的字母就照打
    }
    return { kana: out, rest: "" };
  }
  const kata = s => s.replace(/[\u3041-\u3096]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
  let JA = null, jaLoading = null;
  function jaLook(r){ if(!JA) return NONE; const raw = JA.get(r); if(!raw) return NONE; if(typeof raw !== "string") return raw;
    const out = raw.split(" ").map(x => { const k = x.lastIndexOf(","), t = x.slice(0, k), c = +x.slice(k + 1); return { w: t === "=" ? r : t === "~" ? kata(r) : t, c, f: 1000 - c }; }); JA.set(r, out); return out; }
  // 一段讀音要寫成哪個：一個假名（助詞）照打；有常用的漢字就用漢字，不然用平假名
  function jaPick(r, c){
    const hira = c.find(x => x.w === r), kan = c.find(x => /[\u3400-\u9fff]/.test(x.w));
    if([...r].length === 1 && hira) return r;
    if(kan && kan.c <= (hira ? hira.c : 1e9) + 150) return kan.w;
    if(hira) return r;
    return c[0].w;
  }
  const E_JA = {
    ready: () => !!JA,
    load: () => JA ? Promise.resolve() : (jaLoading = jaLoading || fetchTxt("ja.txt").then(t => { const m = new Map(); for(const line of t.split("\n")){ const k = line.indexOf("\t"); if(k > 0) m.set(line.slice(0, k), line.slice(k + 1)); } JA = m; }).catch(e => { jaLoading = null; throw e; })),
    seg: raw => { const { kana, rest } = toKana(raw); let k = kana, r = rest; if(r === "n"){ k += "ん"; r = ""; } const syls = [...k]; return { syls, raws: syls, rest: r, nTail: rest === "n" }; },
    comps: () => [],
    look: syls => jaLook(syls.join("")),
    // 日文的整句：用字典的分數切（越常用越好），每多切一段扣一點
    conv(syls){ const s = syls.join(""), n = s.length; if(!n) return ""; const best = new Array(n + 1).fill(1e9), bk = new Array(n + 1); best[0] = 0;
      for(let i = 1; i <= n; i++) for(let j = Math.max(0, i - 12); j < i; j++){ if(best[j] >= 1e9) continue; const r = s.slice(j, i), c = jaLook(r);
        const cost = c.length ? Math.min(...c.map(x => x.c)) + 500 + (i - j === 1 ? 100 : 0) : (i - j === 1 ? 800 : 1e9); if(cost >= 1e9) continue;   // 每多切一段扣分，才不會切成一個一個假名
        if(best[j] + cost < best[i]){ best[i] = best[j] + cost; bk[i] = [j, c.length ? jaPick(r, c) : r]; } }
      let out = "", i = n; while(i > 0){ const [j, w] = bk[i]; out = w + out; i = j; } return out; }
  };
  const ENG = { py: E_PY, yue: E_YUE, ja: E_JA };
  // 繁轉簡（ime/t2s.txt，OpenCC）：先換詞再換字
  let T2S = null, T2S_MAX = 1, t2sLoading = null;
  function t2sLoad(){ return T2S ? Promise.resolve() : (t2sLoading = t2sLoading || fetchTxt("t2s.txt").then(t => { const m = new Map(); for(const line of t.split("\n")){ const k = line.indexOf("\t"); if(k > 0){ const a = line.slice(0, k); if(!m.has(a)) m.set(a, line.slice(k + 1)); if(a.length > T2S_MAX) T2S_MAX = a.length; } } T2S = m; }).catch(e => { t2sLoading = null; throw e; })); }
  function t2s(w){ if(!T2S) return w; const ch = [...w]; let out = "", i = 0;
    while(i < ch.length){ let hit = 0; for(let l = Math.min(T2S_MAX, ch.length - i); l >= 1; l--){ const p = ch.slice(i, i + l).join(""), v = T2S.get(p); if(v != null){ out += v; i += l; hit = 1; break; } } if(!hit){ out += ch[i]; i++; } }
    return out; }

  // ---------- keyboard ----------
  // 鍵盤款式（12/8）：meow 喵喵（原本的）、ios 像 iPhone、android 像 Android；body[data-kbstyle]，後面可以加 -dark
  const IOS_IC = {   // 像 iPhone 用的線條小圖示（自己畫的，不是 emoji）
    back: `<svg viewBox="0 0 28 20" width="25" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M9 2h15a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H9L2 10z"/><path d="M13 7l6 6M19 7l-6 6"/></svg>`,
    emo: `<svg viewBox="0 0 24 24" width="24" height="24"><circle cx="12" cy="12" r="10.5" fill="currentColor"/><circle cx="8.6" cy="9.5" r="1.6" fill="var(--kb-fn)"/><circle cx="15.4" cy="9.5" r="1.6" fill="var(--kb-fn)"/><path d="M6.8 13.2h10.4a5.2 5.2 0 0 1-10.4 0z" fill="var(--kb-fn)"/></svg>`,
    globe: `<svg viewBox="0 0 24 24" width="27" height="27" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.3" ry="10"/><path d="M2 12h20M4 6.5h16M4 17.5h16"/></svg>`,
    mic: `<svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="8.5" y="2.5" width="7" height="12" rx="3.5"/><path d="M5 11.5a7 7 0 0 0 14 0M12 18.5v3M8.5 21.5h7"/></svg>` };
  const KS = () => ((document.body && document.body.dataset.kbstyle) || "meow").split("-")[0];
  const SKIN = () => { const v = (document.body && document.body.dataset.kbstyle) || "meow"; return v === "meow" || /-meow$/.test(v) ? "meow" : "real"; };   // 外觀：喵喵（含 iPhone／Android 排版的喵喵風）或手機內建的樣子
  function mount(root, opt){
    imeBase = String(opt.dictUrl || "").replace(/[^/]*$/, "");
    const LL = () => opt.plain ? ["zh", "en"] : langsOn();   // 打字遊戲只用注音、英文
    const TEXT = m => m === "zh" || m === "en" || ROM(m);
    const RS = { raw: "" };   // 拼音／粵拼／日文：打了還沒選的字母
    let mode = opt.startMode === "en" ? "en" : (LL().includes("zh") ? "zh" : LL()[0]), shift = false, caps = !!opt.startCaps, lastText = mode, pickTab = "recent", kaoCat = null, assoc = null, lastShiftAt = 0, lastSpaceAt = 0;
    const pref = k => (opt.prefs && opt.prefs()[k]);
    let probs = null, lastXY = null, likelyEls = [], keyMap = new Map(), kRects = null, geo = { bx: 0, by: 0 };
    // 按鍵位置先量好存起來（相對鍵盤本體），每按一下就不用重新量全部的鍵（手機上會卡）
    function measure(){ const B = body.getBoundingClientRect(); kRects = new Map(); for(const k of body.querySelectorAll(".k")){ const r = k.getBoundingClientRect(); kRects.set(k, { x: r.left - B.left, y: r.top - B.top, w: r.width, h: r.height }); } }
    function rectOf(el){ if(!kRects) measure(); let r = kRects.get(el); if(!r){ const a = el.getBoundingClientRect(), B = body.getBoundingClientRect(); r = { x: a.left - B.left, y: a.top - B.top, w: a.width, h: a.height }; } return r; }
    function updateProbs(){
      probs = null; for(const x of likelyEls) x.classList.remove("likely"); likelyEls = [];
      if(mode!=="zh" || !dict) return;
      probs = nextKeyProbs(st.cur);
      if(pref("hint")===false) return;
      const top = Object.entries(probs).filter(([k,v])=>v>=0.07).sort((a,b)=>b[1]-a[1]).slice(0,4);
      for(const [k] of top){ const el = k===" " ? keyMap.get(" ") : keyMap.get(k); if(el){ el.classList.add("likely"); likelyEls.push(el); } }
    }
    // smart touch: a tap near the edge of a key goes to the neighbour if that one is much more likely
    function resolveKey(b){
      if(mode!=="zh" || !probs || !lastXY || pref("smart")===false) return b;
      const [x,y] = lastXY, cands = [];
      for(const k of zhKeys){ const r = rectOf(k); const dx = (x-(r.x+r.w/2))/r.w, dy = (y-(r.y+r.h/2))/r.h; const d = Math.hypot(dx, dy*0.9); if(d < 1.0) cands.push([k, d]); }
      if(cands.length < 2) return b;
      const pOf = k => probs[k.dataset.k] || 0, maxP = Math.max(...cands.map(([k])=>pOf(k)), 0.0001);
      let best = b, bestS = Infinity;
      for(const [k,d] of cands){ if(k!==b && d > 0.85) continue; const sc = d / (1 + 1.2*Math.sqrt(pOf(k)/maxP)); if(sc < bestS){ bestS = sc; best = k; } }
      return best;
    }
    const textBefore = () => (opt.textBefore ? String(opt.textBefore()||"") : null);
    // 正在打字的框（給「空白鍵滑動移游標」用）：主程式有給 opt.field 就用它，不然用目前選到的輸入框
    const fieldEl = () => { const f = opt.field ? opt.field() : document.activeElement; return f && (f.tagName === "TEXTAREA" || f.tagName === "INPUT") ? f : null; };
    function moveCaret(n){
      const el = fieldEl(); if(!el || !n) return false; const len = el.value.length;
      let a = el.selectionStart == null ? len : el.selectionStart; const chars = [...el.value];
      // 照「字」移動（emoji 不會被切半）：把 UTF-16 位置換成第幾個字
      let ci = 0, u = 0; while(ci < chars.length && u < a){ u += chars[ci].length; ci++; }
      ci = Math.max(0, Math.min(chars.length, ci + n)); const pos = chars.slice(0, ci).join("").length;
      try{ el.setSelectionRange(pos, pos); el._touched = true; if(document.activeElement !== el) el.focus({ preventScroll:true }); }catch(e){}
      if(el._caretUpdate) el._caretUpdate(); return true;
    }
    // 刪掉前面一整段：往前刪到上一個空白、標點或換行（最多 40 個字）
    function deleteChunk(){
      const t = textBefore(); if(t === null){ opt.backspace(); return; }
      const ch = [...t]; let n = 0;
      while(n < ch.length && /\s/.test(ch[ch.length-1-n])) n++;
      while(n < ch.length && n < 40 && !/[\s，。！？、；：,.!?;:~～…「」『』()（）]/.test(ch[ch.length-1-n])) n++;
      if(n === 0) n = 1; for(let i = 0; i < n; i++) opt.backspace();
    }
    function setAssoc(text){ assoc = null; if(mode!=="zh" || !dict) return; const ch = [...String(text||"")].pop(); if(!ch || !/[\u3400-\u9fff]/.test(ch)) return; if(!assocIdx) buildAssoc(); const l = assocIdx.get(ch); assoc = l && l.length ? l : null; }
    function autoCap(){ if(mode!=="en" || caps || opt.plain) return; const t = textBefore(); if(t===null) return; const want = t==="" || /[.!?]\s$/.test(t) || /\n$/.test(t); if(want!==shift){ shift = want; caseVis(); } }
    function recentAdd(t){ let r = []; try{ r = JSON.parse(LS_.get("mw_recent_ins")||"[]"); }catch(e){} r = [t].concat(r.filter(x=>x!==t)).slice(0,24); LS_.set("mw_recent_ins", JSON.stringify(r)); }
    function recentList(){ try{ return JSON.parse(LS_.get("mw_recent_ins")||"[]"); }catch(e){ return []; } }
    const st = { syl: [], cur: {i:"",m:"",f:""} };
    let symPage = 0;
    const curStr = () => st.cur.i + st.cur.m + st.cur.f;
    const composing = () => st.syl.length>0 || !!curStr() || (ROM(mode) && RS.raw !== "");
    root.innerHTML = `<div class="ime"><span class="ear l"></span><span class="ear r"></span>${opt.mascot?`<span class="mascot">${opt.mascot}</span>`:""}<div class="ime-top"><div class="pre" id="imePre"></div><div class="cands" id="imeCands"></div></div><div class="ime-body" id="imeBody"></div></div>`;
    const imeEl = root.querySelector(".ime");
    if(imeEl && !imeEl._cm){ imeEl._cm = 1; imeEl.addEventListener("contextmenu", e => e.preventDefault()); }   // 長按不要跳出系統選單（會中斷長按刪除）
    const preEl = root.querySelector("#imePre"), candEl = root.querySelector("#imeCands"), body = root.querySelector("#imeBody");
    // 在鍵盤最上面那條往下滑＝收起鍵盤（跟手機鍵盤一樣）
    if(opt.hide && imeEl){ let sy = null, sx = 0;
      imeEl.addEventListener("pointerdown", e => { const top = imeEl.getBoundingClientRect().top; sy = e.clientY - top < 70 ? e.clientY : null; sx = e.clientX; }, true);
      imeEl.addEventListener("pointermove", e => { if(sy == null) return; if(e.clientY - sy > 46 && Math.abs(e.clientX - sx) < 40){ sy = null; if(composing()) commitAll(); opt.hide(); } }, true);
      imeEl.addEventListener("pointerup", () => { sy = null; }, true); }
    // 「更多字」：把候選字攤開成好幾排，蓋在鍵盤上面，不用一直往右滑
    // 12/23 臼罪回報（iPad Chrome）：貼上後看不出來有沒有貼到 → 鍵盤上方跳一下「已貼上：…」
    function pasteTip(t){
      document.querySelectorAll(".imePaste").forEach(x => x.remove());
      const d = document.createElement("div"); d.className = "imePaste" + (t ? "" : " bad");
      const cs = t ? [...t.replace(/\s+/g, " ")] : [];
      d.textContent = t ? `已貼上：${cs.slice(0, 30).join("")}${cs.length > 30 ? "…" : ""}（${cs.length} 字）` : t === "" ? "剪貼簿是空的，先去複製文字再貼上" : "這個瀏覽器不讓喵喵鍵盤貼上，請長按輸入框選「貼上」";
      // 放在輸入框上面（不要蓋住剛貼上的字），找不到輸入框就放在鍵盤上面
      const ae = document.activeElement, fr = ae && /^(TEXTAREA|INPUT)$/.test(ae.tagName) ? ae.getBoundingClientRect() : null, r = root.getBoundingClientRect();
      const top = fr && fr.height && fr.top < r.top ? fr.top : r.top;
      d.style.bottom = Math.max(8, innerHeight - top + 8) + "px";
      document.body.appendChild(d);
      setTimeout(() => d.classList.add("out"), 2600); setTimeout(() => d.remove(), 3000);
    }
    const moreEl = document.createElement("button"); moreEl.className = "imeMore"; moreEl.type = "button"; moreEl.hidden = true; moreEl.innerHTML = "<i></i>";
    candEl.parentNode.insertBefore(moreEl, candEl.nextSibling);
    function setGrid(on){ imeGrid = !!on; const ime = root.querySelector(".ime"); const topEl = candEl.parentNode; topEl.style.minHeight = imeGrid ? topEl.offsetHeight + "px" : "";
      if(imeGrid){ const cr0 = candEl.getBoundingClientRect(), pr = preEl.getBoundingClientRect(), br = body.getBoundingClientRect(); const cr = { left: cr0.left, width: cr0.width, top: pr.bottom + 2, right: cr0.right }; candEl.style.left = cr.left + "px"; candEl.style.width = cr.width + "px"; candEl.style.top = cr.top + "px"; candEl.style.height = Math.max(120, br.bottom - cr.top) + "px"; }
      else { candEl.style.left = candEl.style.width = candEl.style.top = candEl.style.height = ""; }
      ime.classList.toggle("candGrid", imeGrid); moreEl.classList.toggle("on", imeGrid);
      if(imeGrid){ const cr = candEl.getBoundingClientRect(); moreEl.style.left = (cr.right - 36) + "px"; moreEl.style.top = (cr.top + 6) + "px"; moreEl.style.right = moreEl.style.bottom = "auto"; } else { moreEl.style.left = moreEl.style.top = moreEl.style.right = moreEl.style.bottom = ""; } }
    let imeGrid = false, zhKeys = [], enterEl = null;
    moreEl.addEventListener("click", ()=>{ setGrid(!imeGrid); if(imeGrid) moreCands(); opt.fx("key"); });
    let dictReady = false;
    load(opt.dictUrl).then(()=>{ dictReady = true; refresh(); warm(); }).catch(()=>{ candEl.innerHTML = `<span class="hint">字典載入失敗，請檢查網路後重開聊天室</span>`; });

    // ---- 拼音／粵拼／日文 ----
    const romOut = w => (mode === "py" || mode === "yue") && wantHans() ? t2s(w) : w;
    const rLK = syls => [mode, ...syls];   // 記住選過的字：每種輸入法分開記
    function romEnsure(){
      if(!ROM(mode)) return; const E = ENG[mode];
      if(!E.ready()) E.load().then(() => { candEl._idle = null; refresh(); }).catch(() => { candEl._idle = null; candEl.innerHTML = `<span class="hint">字典載入失敗，請檢查網路後重開鍵盤</span>`; });
      if(wantHans() && (mode === "py" || mode === "yue")) t2sLoad().then(() => refresh()).catch(() => {});
    }
    function romCands(){
      const E = ENG[mode]; if(!E.ready()) return [];
      if((mode === "py" || mode === "yue") && wantHans() && !T2S) t2sLoad().then(() => refresh()).catch(() => {});
      const g = E.seg(RS.raw), S = g.syls, P = g.rest, out = [], seen = new Set();
      const add = (w, n, all) => { if(!w) return; w = romOut(w); const k = w + "|" + n + "|" + (all ? 1 : 0); if(seen.has(k)) return; seen.add(k); out.push({ w, n, all }); };
      const conv = syls => E.conv ? E.conv(syls) : romConv(syls, E.look, rLK);
      if(mode === "ja"){
        if(S.length){ const kana = S.join(""), ex = E.look(S), whole = !P;
          if(ex.length) add(ex[0].w, S.length, whole);
          if(S.length > 1) add(conv(S), S.length, whole);
          for(const c of ex.slice(1)) add(c.w, S.length, whole);
          add(kana, S.length, whole); add(kata(kana), S.length, whole);
          for(let k = S.length - 1; k >= 1; k--) for(const c of E.look(S.slice(0, k))) add(c.w, k, false);
          add(S[0], 1, false); }
      } else {
        const comp = [];
        if(P){ for(const ps of E.comps(P).slice(0, 40)) for(const c of E.look([...S, ps]).slice(0, S.length ? 6 : 12)) comp.push(c); comp.sort((a, b) => b.f - a.f); }
        if(P && S.length && comp.length) add(comp[0].w, S.length, true);
        if(!P && S.length >= 2){ const ex = E.look(S); if(ex.length) add(ex[0].w, S.length, false); add(conv(S), S.length, false);
          const lst = S[S.length - 1], more = [];   // 最後一個音可能還沒打完（ni ha → 你好）
          for(const ps of E.comps(lst).slice(0, 30)) if(ps !== lst) for(const c of E.look([...S.slice(0, -1), ps]).slice(0, 4)) more.push(c);
          more.sort((a, b) => b.f - a.f); for(const c of more.slice(0, 6)) add(c.w, S.length, false); }
        for(const c of comp.slice(0, S.length ? 60 : 120)) add(c.w, S.length, true);
        for(let k = S.length; k >= 2; k--) for(const c of E.look(S.slice(0, k))) add(c.w, k, false);
        if(S.length) for(const c of E.look([S[0]])) add(c.w, 1, false);
      }
      const rk = c => c.all && P ? rLK([...S.slice(0, c.n), P + "*"]) : rLK(S.slice(0, c.n));
      const scored = out.map((c, i) => ({ c, i, l: learnScore(rk(c), c.w) }));
      scored.sort((a, b) => (b.l > 0) - (a.l > 0) || (a.l > 0 && b.l > 0 ? (b.c.n + (b.c.all?1:0)) - (a.c.n + (a.c.all?1:0)) || b.l - a.l : 0) || a.i - b.i);
      return scored.map(x => x.c).slice(0, 150);
    }
    function romPick(c){
      const E = ENG[mode], g = E.seg(RS.raw);
      learnAdd(c.all && g.rest ? rLK([...g.syls.slice(0, c.n), g.rest + "*"]) : rLK(g.syls.slice(0, c.n)), c.w);
      setGrid(false); opt.commit(c.w);
      if(c.all) RS.raw = "";
      else if(mode === "ja"){ let tail = g.raws.slice(c.n); if(g.nTail) tail = tail.slice(0, -1); RS.raw = tail.join("") + (g.nTail ? "n" : g.rest); }
      else RS.raw = [...g.raws.slice(c.n), g.rest].filter(Boolean).join("'");
      opt.fx("pick", [...c.w].length); refresh(); updEnter();
    }
    function romCommitBest(){ for(let i = 0; i < 12 && composing(); i++){ const c = candidates()[0]; if(!c){ commitAll(); return; } romPick(c); } }
    function romKey(k){ if(RS.raw.length < 60){ RS.raw += String(k).toLowerCase(); } opt.fx("key"); refresh(); updEnter(); }
    function romSep(){ if(mode === "ja"){ RS.raw += "-"; } else if(RS.raw && !RS.raw.endsWith("'")) RS.raw += "'"; else if(!RS.raw){ opt.commit("'"); opt.fx("key"); return; } opt.fx("key"); refresh(); updEnter(); }

    function candidates(){
      if(ROM(mode)) return romCands();
      if(!dictReady) return [];
      const out = [], seen = new Set();
      const add = (w, n, takeCur) => { const k = w+"|"+n+"|"+(takeCur?1:0); if(seen.has(k)) return; seen.add(k); out.push({w, n, takeCur}); };
      const S = st.syl, P = curStr();
      if(P && S.length && expand(P+"*").length){ const ex = lookupAny([...S, P+"*"]); if(ex.length) add(ex[0].w, S.length, true);
        const whole = convert([...S, P+"*"]); if(whole) add(whole, S.length, true); }
      if(S.length>=2 && !P){ const ex = lookupAny(S); if(ex.length) add(ex[0].w, S.length, false); }   /* 整串剛好是字典裡的一個詞（為什麼、不知道）就排第一，不要被逐字猜的結果蓋掉 */
      if(S.length>=2){ const whole = convert(S); if(whole) add(whole, S.length, false); }
      if(P && S.length){ // phrases including the syllable being typed
        for(const ps of partialSyls(st.cur).slice(0,40)) for(const c of lookupAny([...S, ps])) add(c.w, S.length, true);
      }
      for(let k=S.length;k>=2;k--) for(const c of lookupAny(S.slice(0,k))) add(c.w, k, false);
      if(S.length){ for(const c of lookupAny([S[0]]).slice().sort((a,b)=>b.f-a.f)) add(c.w, 1, false); }
      else if(P){
        const all = []; for(const ps of partialSyls(st.cur)) for(const c of lookup([ps])) all.push(c);
        all.sort((a,b)=>b.f-a.f); for(const c of all.slice(0,120)) add(c.w, 0, true);
      }
      // 選過的字往前排（只在同樣長度的那一組裡面往前，不會把整句的轉換擠掉）
      const rk = c => c.takeCur ? [...S.slice(0, c.n), P + "*"] : S.slice(0, c.n);
      const scored = out.map((c, i) => ({ c, i, l: learnScore(rk(c), c.w) }));
      scored.sort((a, b) => (b.l > 0) - (a.l > 0) || (a.l > 0 && b.l > 0 ? (b.c.n + (b.c.takeCur?1:0)) - (a.c.n + (a.c.takeCur?1:0)) || b.l - a.l : 0) || a.i - b.i);
      return scored.map(x => x.c).slice(0,150);
    }
    // 打一個注音：上面那排的組字馬上更新，候選字等下一格畫面再一起算（打很快的時候不會每個鍵都算一次）
    let candRaf = 0, curCs = [], candShown = 0;
    const CAND_FIRST = 24;
    // 候選字按鈕重複使用（只換字，不要每按一下就整排重畫）
    function setCands(n){ const kids = candEl.children; let i = 0;
      if(kids.length && !kids[0].hasAttribute("data-i")) candEl.textContent = "";
      for(; i < n; i++){ let b = kids[i]; const w = curCs[i].w; if(!b){ b = document.createElement("button"); b.dataset.i = i; candEl.appendChild(b); } if(b.textContent !== w) b.textContent = w; }
      while(candEl.children.length > n) candEl.lastChild.remove(); }
    function refresh(){
      if(ROM(mode)){ let ph = "";
        if(RS.raw){ if(mode === "ja"){ const g = toKana(RS.raw); ph = `<u>${esc(g.kana)}</u><b>${esc(g.rest)}</b>`; }
          else { const E = ENG[mode], g = E.ready() ? E.seg(RS.raw) : { syls: [], rest: RS.raw }; ph = `<u>${esc(g.syls.map(x => x.replace(/^\?/, "")).join(" "))}</u><b>${esc((g.syls.length && g.rest ? " " : "") + g.rest)}</b>`; } }
        if(preEl._h !== ph){ preEl._h = ph; preEl.innerHTML = ph; }
        if(!candRaf) candRaf = requestAnimationFrame(renderCands); return; }
      if(!probT) probT = setTimeout(()=>{ probT = 0; updateProbs(); }, 0);
      const conv = dictReady ? convert(st.syl) : st.syl.join("").replace(/\*/g,"");
      const ph = composing() ? `<u>${esc(conv)}</u><b>${esc(curStr())}</b>` : "";
      if(preEl._h !== ph){ preEl._h = ph; preEl.innerHTML = ph; if(!ph){ preEl.style.display = "none"; void preEl.offsetHeight; preEl.style.display = ""; } }   // iPhone 有時清空了還留著舊的注音 → 強迫重畫
      if(!candRaf) candRaf = requestAnimationFrame(renderCands);
    }
    let probT = 0;
    function candBtns(from, to){ let h = ""; for(let i=from;i<to;i++) h += `<button data-i="${i}">${esc(curCs[i].w)}</button>`; return h; }
    function moreCands(){ if(candShown >= curCs.length) return; const to = curCs.length; candEl.insertAdjacentHTML("beforeend", candBtns(candShown, to)); candShown = to; }
    function renderCands(){
      candRaf = 0;
      if(!composing()){
        curCs = []; candShown = 0;
        if(assoc){ // 聯想詞 after committing a word
          candEl.innerHTML = `<span class="hint as">聯想</span>` + assoc.map((w,i)=>`<button class="asc" data-as="${i}">${esc(w)}</button>`).join("") + `<button class="sysk asx">✕</button>`;
          candEl.scrollLeft = 0; if(moreEl) moreEl.hidden = true;
          return;
        }
        const canPaste = !opt.plain && !!(navigator.clipboard && navigator.clipboard.readText);   // opt.plain：打字遊戲用，沒有貼上、語音、表情
        const gear = opt.settings ? `<button class="sysk setk${LS_.get("mw_kbSetSeen")?"":" new"}" aria-label="鍵盤設定">${art("gear")}<span>設定</span></button>` : "";
        const idle = `${gear}<span class="hint">${ROM(mode) ? (ENG[mode].ready() ? ({ py:"打拼音，空白鍵選第一個", yue:"打粵拼，唔使打聲調", ja:"ローマ字で入力" })[mode] : "字典載入中…") : dictReady ? (mode==="zh"?"免聲調也能打":mode==="en"?"⇧ 點兩下＝大寫鎖定":"") : "字典載入中…"}</span>${mode==="py"||mode==="yue" ? `<button class="sysk hansk">${wantHans()?"簡體":"繁體"}</button>` : ""}${canPaste?`<button class="sysk pastek">📋 貼上</button>`:""}${opt.toSys?`<button class="sysk syskb">${window.matchMedia && matchMedia("(hover:hover) and (pointer:fine)").matches ? "用電腦鍵盤" : "📱 手機鍵盤"}</button>`:""}${opt.hide?`<button class="sysk hidek">收起 ▾</button>`:""}`;
        if(candEl._idle !== idle){ candEl.innerHTML = idle; candEl._idle = idle; } else if(!candEl.querySelector(".hint")) candEl.innerHTML = idle;
        { const h = candEl.querySelector(".hint"); if(h){ h.style.visibility = ""; requestAnimationFrame(() => { if(h.isConnected && h.scrollWidth > h.clientWidth + 1) h.style.visibility = "hidden"; }); } }   // 位置不夠放整句提示就不顯示（不要只剩「免…」）
        if(moreEl) moreEl.hidden = true;
        return; }
      candEl._idle = null;
      curCs = candidates();
      candShown = Math.min(curCs.length, CAND_FIRST);
      if(candShown) setCands(candShown); else candEl.innerHTML = `<span class="hint">${ROM(mode) && !ENG[mode].ready() ? "字典載入中…" : "沒有這個音，按 ⌫ 修改"}</span>`;
      candEl.scrollLeft = 0; candEl.scrollTop = 0;
      if(moreEl) moreEl.hidden = curCs.length < 5;
      if(imeGrid) moreCands();
    }
    // 候選字列只掛一次事件（不用每次都幫每個字掛）
    candEl.addEventListener("scroll", ()=>{ if(candShown < curCs.length && (candEl.scrollLeft + candEl.clientWidth * 2 > candEl.scrollWidth || candEl.scrollTop + candEl.clientHeight * 2 > candEl.scrollHeight)) moreCands(); }, { passive: true });
    candEl.addEventListener("pointerdown", e=>{ const b = e.target.closest("button[data-i],button[data-as]"); if(b) pop(b); });
    candEl.addEventListener("click", async e=>{
      const b = e.target.closest("button"); if(!b || !candEl.contains(b)) return;
      if(b.classList.contains("syskb")){ opt.toSys(); return; }   // 12/19：換手機鍵盤不用等候選字更新（以前可能被吃掉，要按好幾次）
      if(candRaf) return;   // 候選字還沒更新好（剛按了注音），這一下先不算
      if(b.dataset.i != null){ const c = curCs[+b.dataset.i]; if(c) pick(c); return; }
      if(b.dataset.as != null){ const w = assoc && assoc[+b.dataset.as]; if(!w) return; opt.commit(w); opt.fx("pick", [...w].length); setAssoc(w); refresh(); return; }
      if(b.classList.contains("asx")){ assoc = null; refresh(); return; }
      if(b.classList.contains("syskb")){ opt.toSys(); return; }
      if(b.classList.contains("hansk")){ LS_.set("mw_kbHans", wantHans() ? "0" : "1"); opt.fx("key"); candEl._idle = null; if(wantHans()) t2sLoad().then(() => refresh()).catch(() => {}); refresh(); return; }
      if(b.classList.contains("hidek")){ clearTimeout(rep.t); clearTimeout(rep.i); opt.hide(); return; }
      if(b.classList.contains("setk")){ openSettings(); return; }
      if(b.classList.contains("pastek")){ try{ const t = await navigator.clipboard.readText(); if(t){ opt.commit(t); opt.fx("pick", Math.min(4,[...t].length)); pasteTip(t); } else pasteTip(""); }catch(err){ b.textContent = "沒辦法貼上"; pasteTip(null); } }
    });
    // 鍵盤上的齒輪：直接在鍵盤上改設定（內容由主程式 opt.settings 畫）
    function openSettings(){
      if(imeEl.querySelector(".imeSet")) return;
      LS_.set("mw_kbSetSeen", "1"); candEl._idle = null; refresh();
      opt.fx("key");
      const p = document.createElement("div"); p.className = "imeSet";
      p.innerHTML = `<div class="isHd"><b>鍵盤設定</b><button class="isX" aria-label="關閉">完成</button></div><div class="isBody"></div>`;
      imeEl.appendChild(p);
      const close = () => { p.classList.add("out"); setTimeout(()=>p.remove(), 160); };
      p.querySelector(".isX").addEventListener("click", ()=>{ opt.fx("key"); close(); });
      opt.settings(p.querySelector(".isBody"), close, () => { kRects = null; draw(); refresh(); });
    }
    function pick(c){
      if(ROM(mode)) return romPick(c);
      learnAdd(c.takeCur ? [...st.syl.slice(0, c.n), curStr() + "*"] : st.syl.slice(0, c.n), c.w);
      setGrid(false);
      opt.commit(c.w);
      st.syl = st.syl.slice(c.n); if(c.takeCur) st.cur = {i:"",m:"",f:""};
      if(!composing()) setAssoc(c.w);
      opt.fx("pick", [...c.w].length); refresh(); updEnter();
    }
    function commitAll(){ if(!composing()) return false;
      if(ROM(mode)){ let t = RS.raw.replace(/'/g, ""); if(mode === "ja"){ const g = toKana(RS.raw); t = g.kana + (g.rest === "n" ? "ん" : g.rest); } RS.raw = ""; if(t){ opt.commit(t); } opt.fx("pick", [...t].length); refresh(); return true; } if(curStr() && dictReady) finishSyl("*"); const t = (dictReady?convert(st.syl):st.syl.join("")) + curStr(); st.syl=[]; st.cur={i:"",m:"",f:""}; if(t){ opt.commit(t); setAssoc(t); } opt.fx("pick",[...t].length); refresh(); return true; }
    function finishSyl(tone){
      const s = curStr(); if(!s) return false;
      st.syl.push(s + (tone||"")); st.cur = {i:"",m:"",f:""};
      if(st.syl.length > 12){ const t = convert(st.syl.slice(0,5)); opt.commit(t); st.syl = st.syl.slice(5); }
      return true;
    }
    function zhKey(k){
      if(TONE.includes(k)){ if(!finishSyl(k)){ /* tone with nothing typed: ignore */ } }
      else if(INIT.includes(k)){ if(st.cur.i||st.cur.m||st.cur.f){ finishSyl("*"); } st.cur.i = k; }
      else if(MED.includes(k)){ if(st.cur.m||st.cur.f){ finishSyl("*"); } st.cur.m = k; }
      else if(FIN.includes(k)){ if(st.cur.f){ finishSyl("*"); } st.cur.f = k; }
      opt.fx("key"); refresh();
    }
    function space(){
      if(ROM(mode) && composing()){ const c = candidates()[0]; if(c) romPick(c); else commitAll(); return; }
      if(mode==="zh" && curStr()){ finishSyl(""); opt.fx("key"); refresh(); return; }
      if(mode==="zh" && composing()){ commitAll(); return; }
      const now = Date.now(), t = textBefore();
      if(mode==="en" && !opt.plain && now - lastSpaceAt < 450 && t!==null && /[A-Za-z0-9] $/.test(t)){ opt.backspace(); opt.commit(". "); lastSpaceAt = 0; opt.fx("key"); autoCap(); return; }
      lastSpaceAt = now; opt.commit(" "); opt.fx("key"); autoCap();
    }
    function back(){
      if(imeGrid) setGrid(false);
      if(ROM(mode) && RS.raw){ RS.raw = RS.raw.slice(0, -1).replace(/'+$/, ""); opt.fx("del"); refresh(); return; }
      if(curStr()){ if(st.cur.f) st.cur.f=""; else if(st.cur.m) st.cur.m=""; else st.cur.i=""; }
      else if(st.syl.length){ const last = parseSyl(st.syl.pop()); st.cur = {i:last.i,m:last.m,f:last.f}; }
      else { opt.backspace(); }
      opt.fx("del"); refresh();
    }
    function enter(){ if(commitAll()) return; opt.send(); }

    function key(label, cls, act, bub, alt){ const B = bub!==undefined ? bub : (act ? "" : label);
      const hint = alt && alt.length===1 ? `<sup class="ka">${esc(alt)}</sup>` : alt ? `<sup class="ka">…</sup>` : "";
      return `<button class="k ${cls||""}" data-a="${act||""}" data-k="${esc(label)}" data-bub="${esc(B)}" ${alt?`data-alt="${esc(Array.isArray(alt)?alt.join("\u0001"):alt)}"`:""}><span class="kv">${label}${hint}</span></button>`; }
    /* 大小寫切換只改按鍵上的字，不重畫整個鍵盤（以前每打一個字母都重畫一次 → 卡、按到一半的鍵會不見） */
    function caseVis(){
      if(mode!=="en" || !body) return;
      const up = shift || caps;
      for(const b of body.querySelectorAll(".row:not(.bottom) .k")){
        const kv = b.querySelector(".kv"), tx = kv && kv.firstChild;
        if(b.dataset.a==="shift"){ b.classList.toggle("on", up); b.classList.toggle("caps", caps); if(tx && tx.nodeType===3) tx.nodeValue = caps ? "⇪" : "⇧"; continue; }
        if(b.dataset.a) continue;
        const k = b.dataset.k; if(!k || k.length!==1 || !/[a-z]/i.test(k)) continue;
        const nk = up ? k.toUpperCase() : k.toLowerCase(); if(nk===k) continue;
        b.dataset.k = nk; b.dataset.bub = nk; if(tx && tx.nodeType===3) tx.nodeValue = nk;
      }
    }
    function draw(){
      let h = "";
      if(mode==="zh"){
        const ios = KS()==="ios";   // 像 iPhone：第 2、3 排內縮，⌫ 在第 4 排最右邊
        h += ZH_ROWS.map((r,ri)=>`<div class="row r${ri}">${[...r].map((k,i)=>key(k, TONE.includes(k)?"tone":"", "", undefined, ri===0 && pref("altnum")!==false ? ALT_ZH0[i] : null)).join("")}${ios && ri===3 ? key(IOS_IC.back,"fn","back") : ""}</div>`).join("");
      } else if(mode==="en"){
        const up = shift || caps;
        h += EN_ROWS.map((r,i)=>`<div class="row r${i}">${i===2?key(caps?"⇪":"⇧","fn"+(up?" on":"")+(caps?" caps":""),"shift"):""}${[...r].map((k,j)=>key(up?k.toUpperCase():k, "", "", undefined, ALT_EN[i][j]||null)).join("")}${i===2?key(KS()==="ios"?IOS_IC.back:"⌫","fn","back"):""}</div>`).join("");
      } else if(ROM(mode)){   // 拼音／粵拼／日文：字母鍵盤，左下是分隔號（日文是長音 ー）
        h += EN_ROWS.map((r,i)=>`<div class="row r${i}">${i===2?key(mode==="ja"?"ー":"分隔","fn"+(mode==="ja"?"":" sep"),"romsep","'"):""}${[...r].map((k,j)=>key(k, "", "", undefined, ALT_EN[i][j]||null)).join("")}${i===2?key(KS()==="ios"?IOS_IC.back:"⌫","fn","back"):""}</div>`).join("");
      } else if(mode==="sym"){
        const P = SYM_PAGES[lastText==="en" ? "en" : "zh"][symPage ? 1 : 0];
        h += P.map((r,i)=>`<div class="row r${i}">${i===2?key(symPage?"123":"#+=","fn sw sympg","sympg"):""}${r.map(k=>key(esc(k), "", "symk", k)).join("")}${i===2?key("⌫","fn","back"):""}</div>`).join("");
      } else if(mode==="pick"){
        const kao = opt.kaomoji && typeof opt.kaomoji === "object" ? opt.kaomoji : null;
        const tabs = [["recent","最近"],["emo", kao ? "(◕ᴗ◕) 顏文字" : "表情"],["fav","常用語"]];
        let list;
        if(pickTab==="emo" && kao){ const cats = Object.keys(kao); if(!kaoCat || !kao[kaoCat]) kaoCat = cats[0]; list = kao[kaoCat]; }
        else list = pickTab==="recent" ? recentList() : pickTab==="emo" ? (opt.emojis||[]) : opt.phrases;
        const short = list.every(x=>[...x].length<=2);
        h += `<div class="ptabs">${tabs.map(([t,n])=>`<button class="pt ${pickTab===t?"on":""}" data-pt="${t}">${n}</button>`).join("")}</div>`;
        if(pickTab==="emo" && kao) h += `<div class="kcats">${Object.keys(kao).map(c=>`<button class="kc ${c===kaoCat?"on":""}" data-kc="${esc(c)}">${esc(c)}</button>`).join("")}</div>`;
        h += list.length ? `<div class="grid ${pickTab==="emo" && kao ? "kao" : short?"emo":"fav"+(list.some(x=>[...x].length>7)?" long":"")}">${list.map(k=>key(esc(k),"wide","ins")).join("")}</div>` : `<div class="pempty">還沒有最近用過的～</div>`;
      }
      const isText = TEXT(mode), curL = isText ? mode : lastText, LLs = LL();
      const nxtL = LLs.length > 1 ? (LLs[(LLs.indexOf(curL) + 1) % LLs.length] || LLs[0]) : (curL === "en" ? "zh" : "en");   // 換語言鍵：照設定的順序輪流
      const k123 = mode==="sym" ? key((LANGS[lastText]||LANGS.zh).s,"fn sw","mode:"+lastText) : key("123","fn sw","mode:sym");
      const kLang = key(LANGS[nxtL].s,"fn sw","mode:"+nxtL);
      const kPick = key(opt.kaomoji ? "^ω^" : "☺","fn sw"+(mode==="pick"?" on":""), mode==="pick" ? "mode:"+lastText : "mode:pick");
      const en = (isText?mode:lastText)==="en";
      const kPunct = key(en?",":"，","fn punct","punct", en?",":"，", en?PUNCT_EN:PUNCT_ZH);
      const ks = KS(), kBack = mode==="zh"||mode==="pick" ? key("⌫","fn","back") : "", kMic = opt.plain ? "" : key(art("mic")||"🎤","fn mic","mic","");
      if(ks === "ios"){   // 像 iPhone（照站長給的 iOS 注音鍵盤）：123・表情・長空白（右下小字「注」）・傳送；下面一排地球（換注音／英文）和麥克風
        const kEmo = opt.plain ? "" : key(IOS_IC.emo,"fn sw"+(mode==="pick"?" on":""), mode==="pick" ? "mode:"+lastText : "mode:pick");
        const zhNow = curL!=="en";
        h += `<div class="row bottom">${k123}${kEmo}${key(`<i class="spL">${zhNow?(LANGS[curL]||LANGS.zh).s:""}</i>`,"space","space")}${mode==="pick"?kBack:""}${key(composing()?"確定":(opt.enterLabel||"傳送"),"send","enter")}</div>`;
        h += `<div class="row iosx">${key(IOS_IC.globe,"ix","mode:"+nxtL)}<span class="ixSp"></span>${opt.plain ? "" : key(IOS_IC.mic,"ix","mic","")}</div>`;
      } else if(ks === "android"){   // 像 Android：?123・注／ABC・表情・空白（寫現在的語言）・句號（長按更多標點）・⌫・圓形送出
        const kDot = key(en?".":"。","fn punct","punct", en?".":"。", en?PUNCT_EN:PUNCT_ZH);
        h += `<div class="row bottom">${mode==="sym" ? k123 : key("?123","fn sw","mode:sym")}${kLang}${opt.plain ? "" : kPick}${key((LANGS[curL]||LANGS.zh).n,"space","space")}${kDot}${kBack}${key(composing()?"確定":(opt.enterLabel||"➤"),"send","enter")}</div>`;
      } else
      h += `<div class="row bottom">${k123}${kLang}${opt.plain ? "" : kPick}${kPunct}${kMic}${key("ฅ 空白 ฅ","space","space")}${kBack}${key(composing()?"確定":(opt.enterLabel||"傳送 ฅ"),"send","enter")}</div>`;
      body.innerHTML = h; kRects = null; likelyEls = []; keyMap = new Map(); zhKeys = [];
      for(const k of body.querySelectorAll(".k")){ if(k.closest(".row.bottom")){ if(k.dataset.a==="space") keyMap.set(" ", k); else if(k.dataset.a==="enter") enterEl = k; continue; } if(!k.dataset.a && k.closest(".row")){ keyMap.set(k.dataset.k, k); zhKeys.push(k); } }
      body.querySelectorAll("[data-pt]").forEach(b=>b.addEventListener("click", ()=>{ pickTab = b.dataset.pt; opt.fx("key"); draw(); }));
      body.querySelectorAll("[data-kc]").forEach(b=>b.addEventListener("click", ()=>{ kaoCat = b.dataset.kc; opt.fx("key"); draw(); const gr = body.querySelector(".grid"); if(gr) gr.scrollTop = 0; }));
      const typeChar = ch => {
        if(mode==="zh"){ if(composing()) commitAll(); assoc = null; opt.commit(ch); opt.fx("key"); refresh(); updEnter(); return; }
        if(ROM(mode)){ if(composing()) romCommitBest(); opt.commit(ch); opt.fx("key"); refresh(); updEnter(); return; }
        opt.commit(ch); opt.fx("key"); if(shift && !caps){ shift=false; caseVis(); } autoCap();
      };
      const act = (b, useAlt) => {
        const a = b.dataset.a, k = b.dataset.k;
        if(a!=="ins" && assoc && a!=="back"){ assoc = null; refresh(); }
        if(useAlt!=null){ typeChar(useAlt); return; }
        if(a==="back"){ if(assoc){ assoc = null; refresh(); } back(); updEnter(); }
        else if(a==="space"){ space(); updEnter(); }
        else if(a==="enter"){ enter(); if(TEXT(mode)){ updEnter(); caseVis(); } else draw(); }
        else if(a==="mic"){ mic(); }
        else if(a==="romsep"){ romSep(); }
        else if(a==="punct"){ typeChar(b.dataset.bub); }
        else if(a==="shift"){ const now = Date.now();
          if(caps){ caps = false; shift = false; } else if(shift && now - lastShiftAt < 350){ caps = true; } else shift = !shift;
          lastShiftAt = now; opt.fx("key"); caseVis(); }
        else if(a==="symk"){ typeChar(b.dataset.bub); }
        else if(a==="sympg"){ symPage = symPage ? 0 : 1; opt.fx("key"); draw(); }
        else if(a.startsWith("mode:")){ commitAll(); symPage = 0; const m = a.slice(5); if(TEXT(m)) lastText = m; mode = m; shift = false; caps = false; opt.fx("key"); draw(); refresh(); autoCap(); romEnsure(); }
        else if(a==="ins"){ opt.commit(b.textContent); recentAdd(b.textContent); opt.fx("key", [...b.textContent].length); }
        else if(ROM(mode)) { romKey(k); }
        else if(mode==="zh") { const rb = resolveKey(b); if(rb!==b){ rb.classList.add("down"); setTimeout(()=>rb.classList.remove("down"), 110); } zhKey(rb.dataset.k); updEnter(); }
        else { typeChar(k); }
      };
      if(!body._xy){ body._xy = 1; body.addEventListener("pointerdown", e=>{ const B = body.getBoundingClientRect(), I = imeEl.getBoundingClientRect(); geo = { bx: B.left - I.left, by: B.top - I.top }; lastXY = [e.clientX - B.left, e.clientY - B.top]; }, true);
        if(window.ResizeObserver) new ResizeObserver(()=>{ kRects = null; }).observe(body); }
      setTimeout(updateProbs, 0);
      body.querySelectorAll(".k").forEach(b=>{
        if(b.dataset.a==="ins"){ // list keys: a tap must not fire while scrolling the list
          b.addEventListener("pointerdown", ()=>pop(b));
          b.addEventListener("click", ()=>act(b));
          return;
        }
        const alt = b.dataset.alt ? b.dataset.alt.split("\u0001") : null;
        b.addEventListener("pointerdown", e=>{
          if(e.pointerType==="mouse" && e.button) return;
          e.preventDefault();
          b.classList.add("down"); setTimeout(()=>b.classList.remove("down"), 110);
          requestAnimationFrame(()=>{ pop(b); if(pref("preview")!==false) bubble(b); });
          if(alt){ // 有長按符號的鍵：跟手機一樣按下去就出字（以前放開才出字 → 慢半拍、快打時順序會亂）；按住 0.38 秒才收回這個字、改出長按的符號
            try{ b.setPointerCapture(e.pointerId); }catch(_){}
            b._lp = false; clearTimeout(b._lt);
            b._snap = { zh: mode==="zh" && !b.dataset.a, rom: ROM(mode) && !b.dataset.a, raw: RS.raw, syl: st.syl.slice(), cur: Object.assign({}, st.cur), shift, caps };
            act(b);
            b._lt = setTimeout(()=>{ b._lp = true; undoTap(b); if(opt.haptic) opt.haptic(); if(alt.length===1) bubble(b, alt[0]); else altRow(b, alt); }, 380);
            return;
          }
          // 空白鍵：按著左右滑＝移動游標；沒有滑就放開時打空白（跟手機鍵盤一樣）
          if(b.dataset.a==="space" && !composing() && !curStr()){
            try{ b.setPointerCapture(e.pointerId); }catch(_){}
            const x0 = e.clientX; let moved = 0, used = 0;
            const mv = ev => { const steps = Math.trunc((ev.clientX - x0)/12); if(Math.abs(ev.clientX - x0) > 10) moved = 1; if(steps !== used){ if(moveCaret(steps - used)){ if(opt.haptic && Math.abs(steps - used) >= 1) opt.haptic(); } used = steps; b.classList.add("sliding"); } };
            const up = () => { b.removeEventListener("pointermove", mv); b.removeEventListener("pointerup", up); b.removeEventListener("pointercancel", up); b.classList.remove("sliding"); if(!moved) act(b); };
            b.addEventListener("pointermove", mv); b.addEventListener("pointerup", up); b.addEventListener("pointercancel", up);
            return;
          }
          act(b);
          if(b.dataset.a==="back"){ // 往左滑＝刪一整段
            try{ b.setPointerCapture(e.pointerId); }catch(_){}
            const x0 = e.clientX; let done = false;
            const mv = ev => { if(done || ev.clientX - x0 > -36) return; done = true; clearTimeout(rep.t); clearTimeout(rep.i); deleteChunk(); opt.fx("del"); if(opt.haptic) opt.haptic(); refresh(); updEnter(); };
            const end = () => { b.removeEventListener("pointermove", mv); b.removeEventListener("pointerup", end); b.removeEventListener("pointercancel", end); };
            b.addEventListener("pointermove", mv); b.addEventListener("pointerup", end); b.addEventListener("pointercancel", end);
          }
          if(b.dataset.a==="back"){ // hold to keep deleting, faster after a while
            clearTimeout(rep.t); clearInterval(rep.i);
            const stop = ()=>{ clearTimeout(rep.t); clearInterval(rep.i); b.removeEventListener("pointerup", stop); b.removeEventListener("pointercancel", stop); b.removeEventListener("pointerleave", stop); };
            b.addEventListener("pointerup", stop); b.addEventListener("pointercancel", stop); b.addEventListener("pointerleave", stop);
            const t0 = Date.now(); rep.stop = stop;
            // 12/12：iPhone 放開手指有時收不到 pointerup → 一直刪、一直響。手指放開（任何地方）、鍵盤收起／被拿掉、刪到沒東西就停
            const gone = () => !b.isConnected || !imeEl || !imeEl.isConnected || imeEl.offsetParent === null;
            rep.t = setTimeout(()=>{ const tick = ()=>{ if(gone() || Date.now() - t0 > 20000){ stop(); return; }
                const had = !!(curStr() || st.syl.length || (ROM(mode) && RS.raw) || (opt.textBefore ? opt.textBefore() : true));
                if(!had){ stop(); return; }
                back(); updEnter(); rep.i = setTimeout(tick, Date.now()-t0 > 1600 ? 35 : 75); }; tick(); }, 420);
          }
        });
        if(alt){
          b.addEventListener("pointermove", e=>{ if(!b._lp || alt.length===1) return; const row = imeEl.querySelector(".altRow"); if(!row) return;
            const el = document.elementFromPoint(e.clientX, e.clientY); row.querySelectorAll("button").forEach(x=>x.classList.toggle("on", x===el)); });
          b.addEventListener("pointerup", e=>{
            clearTimeout(b._lt); b._snap = null;
            if(!b._lp) return;   /* 已經在按下時出過字了 */
            b._lp = false;
            if(alt.length===1){ act(b, alt[0]); return; }
            const row = imeEl.querySelector(".altRow"), on = row && row.querySelector("button.on");
            if(on){ act(b, on.dataset.v); row.remove(); }      // slid onto a choice
          });
          b.addEventListener("pointercancel", ()=>{ clearTimeout(b._lt); b._lp = false; b._snap = null; });
        }
        b.addEventListener("click", e=>{ if(e.detail===0) act(b); }); // keyboard/assistive "click" without a pointer
      });
      function undoTap(b){ const s = b._snap; b._snap = null; if(!s) return;
        if(s.zh && mode==="zh"){ st.syl = s.syl; st.cur = s.cur; refresh(); updEnter(); }
        else if(s.rom && ROM(mode)){ RS.raw = s.raw; refresh(); updEnter(); }
        else { opt.backspace(); shift = s.shift; caps = s.caps; caseVis(); updEnter(); } }
      function altRow(b, list){
        const old = imeEl.querySelector(".altRow"); if(old) old.remove();
        const r = b.getBoundingClientRect(), R = imeEl.getBoundingClientRect();
        const row = document.createElement("div"); row.className = "altRow";
        row.innerHTML = list.map(v=>`<button data-v="${esc(v)}">${esc(v)}</button>`).join("");
        imeEl.appendChild(row);
        row.style.maxWidth = (R.width - 8) + "px";
        const w = row.offsetWidth; row.style.left = Math.max(4, Math.min(R.width - w - 4, r.left - R.left + r.width/2 - w/2)) + "px"; row.style.top = (r.top - R.top - row.offsetHeight - 6) + "px";
        row.querySelectorAll("button").forEach(x=>x.addEventListener("click", ev=>{ ev.stopPropagation(); act(b, x.dataset.v); row.remove(); }));
        setTimeout(()=>{ const off = ev=>{ if(!row.contains(ev.target)){ row.remove(); document.removeEventListener("pointerdown", off, true); } }; document.addEventListener("pointerdown", off, true); }, 0);
      }
    }
    const rep = {};
    const REP_EV = ["pointerup", "pointercancel", "touchend", "touchcancel"];
    const repStop = () => { clearTimeout(rep.t); clearTimeout(rep.i); if(rep.stop) rep.stop(); rep.stop = null;
      if(imeEl && !imeEl.isConnected){ REP_EV.forEach(t => window.removeEventListener(t, repStop, true)); document.removeEventListener("visibilitychange", repStop); } };
    REP_EV.forEach(t => window.addEventListener(t, repStop, true));
    document.addEventListener("visibilitychange", repStop);
    // ---------- voice input ----------
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    let rec = null;
    // 12/24：說話的語言可以直接在畫面上選（國語／廣東話／English／日本語），記在 mw_micLang
    const MIC_L = [["zh-TW","國語"],["yue-Hant-HK","廣東話"],["en-US","English"],["ja-JP","日本語"]];
    function micLang(){ let v = ""; try{ v = localStorage.getItem("mw_micLang") || ""; }catch(e){}
      if(MIC_L.some(x => x[0] === v) || v === "zh-CN") return v;
      return ({ py: wantHans() ? "zh-CN" : "zh-TW", yue: "yue-Hant-HK", ja: "ja-JP", en: "en-US" })[lastText] || "zh-TW"; }
    const micName = l => l === "zh-CN" ? "普通話" : (MIC_L.find(x => x[0] === l) || MIC_L[0])[1];
    function micUi(text, cls, sub){
      let ov = imeEl.querySelector(".micOv");
      if(!ov){ ov = document.createElement("div"); ov.className = "micOv";
        ov.innerHTML = `<div class="micLangs">${MIC_L.map(([l, n]) => `<button data-ml="${l}">${n}</button>`).join("")}</div>
          <div class="micCat">${art("cat")||"🐱"}<span class="micWave"><i></i><i></i><i></i></span></div><div class="micTxt"></div><div class="micSub"></div>
          <div class="micBtns"><button class="micStop">✔ 說完了</button><button class="micX">取消</button></div>`;
        ov.querySelector(".micStop").addEventListener("click", ()=>{ if(rec) rec.stop(); else closeMic(); });
        ov.querySelector(".micX").addEventListener("click", ()=>{ if(rec){ rec._cancel = true; rec.abort(); } closeMic(); });
        ov.querySelectorAll("[data-ml]").forEach(x => x.addEventListener("click", ev => { ev.stopPropagation();
          try{ localStorage.setItem("mw_micLang", x.dataset.ml); }catch(e){}
          if(rec){ rec._cancel = true; try{ rec.abort(); }catch(_){} rec = null; } mic(true); }));
        imeEl.appendChild(ov); }
      const L = micLang(); ov.querySelectorAll("[data-ml]").forEach(x => x.classList.toggle("on", x.dataset.ml === L || (L === "zh-CN" && x.dataset.ml === "zh-TW")));
      ov.className = "micOv " + (cls||""); ov.querySelector(".micTxt").textContent = text; ov.querySelector(".micSub").textContent = sub || "";
    }
    function closeMic(){ const ov = imeEl.querySelector(".micOv"); if(ov) ov.remove(); rec = null; }
    function sysFallback(msg){
      micUi(msg, "info");
      setTimeout(()=>{ closeMic(); if(opt.toSys) opt.toSys(); }, opt.toSys ? 2600 : 3200);
    }
    function mic(again){
      if(!again) commitAll();
      if(rec && !again){ rec.stop(); return; }
      if(!SR){ sysFallback(opt.toSys ? "這支手機的瀏覽器不支援直接說話打字，幫你換成手機自己的鍵盤，按鍵盤上的 🎤 麥克風就能說話" : "這裡不支援說話打字，可以到聊天室用手機鍵盤上的 🎤"); return; }
      let finalText = "", shown = "";
      try{ rec = new SR(); }catch(e){ sysFallback("說話打字開不起來，幫你換成手機鍵盤，按鍵盤上的 🎤 試試"); return; }
      const L = micLang();
      rec.lang = L; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
      rec.onresult = e => { let interim = ""; finalText = "";
        for(let i=0;i<e.results.length;i++){ const r = e.results[i]; if(r.isFinal) finalText += r[0].transcript; else interim += r[0].transcript; }
        shown = finalText + interim; micUi(shown || "正在聽…", "on heard", "說完停一下會自動放進輸入框"); };
      rec.onerror = e => { const er = e.error; rec && (rec._err = er);
        if(er==="not-allowed" || er==="service-not-allowed"){ rec = null; sysFallback(opt.toSys ? "麥克風沒有開放，幫你換成手機鍵盤，按鍵盤上的 🎤 也能說話（或到手機設定允許麥克風）" : "麥克風沒有開放，請到手機設定允許這個 App／瀏覽器使用麥克風"); }
        else if(er==="no-speech"){ micUi("沒聽到聲音", "info again", "靠近手機一點，再按一次 🎤 試試"); setTimeout(closeMic, 2600); }
        else if(er==="network"){ micUi("說話打字需要網路", "info", "連上網路再試一次"); setTimeout(closeMic, 2400); }
        else if(er==="language-not-supported"){ micUi(`這支手機不支援「${micName(L)}」`, "on", "換一個語言試試，或用手機鍵盤的 🎤"); rec = null; }
        else if(er!=="aborted"){ micUi("沒聽清楚", "info", "再按一次 🎤 試試"); setTimeout(closeMic, 2200); } };
      rec.onend = () => { const r = rec; if(!r || r._err || r._cancel) return;
        const t = (finalText || shown).trim();
        if(t){ opt.commit(t); opt.fx("pick", [...t].length); micUi("「" + t + "」", "done", "已經放進輸入框了，按「傳送」就會送出"); setTimeout(() => { if(!rec || rec === r) closeMic(); }, 1600); rec = null; }
        else { micUi("沒聽到內容", "info", "再按一次 🎤 試試"); setTimeout(closeMic, 2000); rec = null; } };
      // a little "meow" first, then start listening once it has finished (so the meow isn't transcribed)
      micUi("喵～", "on", "");
      if(hooks.listen && !again) hooks.listen();
      const r0 = rec;
      setTimeout(()=>{ if(rec!==r0 || r0._cancel) return; micUi(`請說${micName(L)}…`, "on", "說完停一下就好，也可以按「說完了」");
        try{ r0.start(); }catch(e){ rec = null; sysFallback("說話打字開不起來，幫你換成手機鍵盤，按鍵盤上的 🎤 試試"); } }, hooks.listen && !again ? 480 : 120);
    }
    function updEnter(){ const e = enterEl && enterEl.isConnected ? enterEl : body.querySelector('.k[data-a="enter"]'); if(!e) return; const v = composing() ? "確定" : (opt.enterLabel||"傳送 ฅ"); if(e._v !== v){ e._v = v; (e.querySelector(".kv")||e).innerHTML = v; } }
    // key press animations (chosen in settings)
    const ANIMS = {
      jelly(b){ b.animate([{transform:"scale(1)"},{transform:"scale(1.32) translateY(-5px)",offset:.3},{transform:"scale(.88)",offset:.62},{transform:"scale(1.06)",offset:.82},{transform:"scale(1)"}],{duration:340,easing:"ease-out"}); },
      paw(b){ b.animate([{transform:"scale(1)"},{transform:"scale(1.12,.78) translateY(3px)",offset:.3},{transform:"scale(.95,1.1)",offset:.65},{transform:"scale(1)"}],{duration:320,easing:"ease-out"});
        overlay(b, art("paw"), 30, [{transform:"translate(-50%,-50%) scale(.2) rotate(-20deg)",opacity:0},{transform:"translate(-50%,-50%) scale(1.25) rotate(8deg)",opacity:1,offset:.35},{transform:"translate(-50%,-50%) scale(1) rotate(0)",opacity:1,offset:.7},{transform:"translate(-50%,-50%) scale(.9)",opacity:0}], 420); },
      hearts(b){ b.animate([{transform:"scale(1)"},{transform:"scale(1.22)",offset:.35},{transform:"scale(1)"}],{duration:260,easing:"ease-out"});
        for(let i=0;i<6;i++){ const a=Math.PI*2*i/6+Math.random()*.5, d=26+Math.random()*12; overlay(b, art("heart"), 13, [{transform:"translate(-50%,-50%) scale(.3)",opacity:1},{transform:`translate(calc(-50% + ${Math.cos(a)*d}px),calc(-50% + ${Math.sin(a)*d}px)) scale(1.1)`,opacity:1,offset:.6},{transform:`translate(calc(-50% + ${Math.cos(a)*d*1.2}px),calc(-50% + ${Math.sin(a)*d*1.2-8}px)) scale(.6)`,opacity:0}], 520); } },
      jump(b){ b.animate([{transform:"translateY(0)"},{transform:"translateY(-16px) scale(1.12)",offset:.35},{transform:"translateY(0) scale(1.15,.82)",offset:.65},{transform:"translateY(0) scale(.96,1.05)",offset:.82},{transform:"none"}],{duration:380,easing:"ease-out"});
        [-1,1].forEach(sd=>overlay(b, `<i style="display:block;width:100%;height:100%;background:#fff;border:2px solid currentColor;border-radius:50%"></i>`, 8, [{transform:"translate(-50%,-50%)",opacity:0},{transform:"translate(-50%,-50%)",opacity:0,offset:.6},{transform:`translate(calc(-50% + ${sd*22}px),calc(-50% + 14px)) scale(1.3)`,opacity:.9,offset:.8},{transform:`translate(calc(-50% + ${sd*30}px),calc(-50% + 12px)) scale(.4)`,opacity:0}], 420)); },
      spin(b){ b.animate([{transform:"rotate(0) scale(1)"},{transform:"rotate(-14deg) scale(1.28)",offset:.3},{transform:"rotate(9deg) scale(1.05)",offset:.6},{transform:"rotate(0) scale(1)"}],{duration:360,easing:"ease-out"});
        [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([x,y])=>overlay(b, art("star"), 13, [{transform:"translate(-50%,-50%) scale(.2) rotate(0)",opacity:0},{transform:`translate(calc(-50% + ${x*22}px),calc(-50% + ${y*22}px)) scale(1.1) rotate(90deg)`,opacity:1,offset:.5},{transform:`translate(calc(-50% + ${x*28}px),calc(-50% + ${y*28}px)) scale(.4) rotate(180deg)`,opacity:0}], 460)); },
      peek(b){ b.animate([{transform:"scale(1)"},{transform:"scale(.9)",offset:.3},{transform:"scale(1.06)",offset:.7},{transform:"scale(1)"}],{duration:300,easing:"ease-out"});
        overlay(b, art("cat"), 30, [{transform:"translate(-50%,-10%) scale(.6)",opacity:0},{transform:"translate(-50%,-105%) scale(1.1)",opacity:1,offset:.35},{transform:"translate(-50%,-95%) scale(1)",opacity:1,offset:.7},{transform:"translate(-50%,-20%) scale(.6)",opacity:0}], 560); },
      ripple(b){ b.animate([{transform:"scale(1)",filter:"brightness(1)"},{transform:"scale(1.15)",filter:"brightness(1.12) saturate(1.6)",offset:.3},{transform:"scale(1)",filter:"brightness(1)"}],{duration:300,easing:"ease-out"});
        [0,120].forEach(dl=>overlay(b, `<i style="display:block;width:100%;height:100%;border:3px solid var(--kb-accent);border-radius:50%"></i>`, 20, [{transform:"translate(-50%,-50%) scale(.6)",opacity:.9},{transform:"translate(-50%,-50%) scale(3.4)",opacity:0}], 480, dl)); },
    };
    function art(n){ return (opt.art && opt.art[n]) || ""; }
    function overlay(b, html, size, frames, dur, delay){
      const r = keyPos(b);
      const d=document.createElement("div"); d.className="kfx"; d.innerHTML=html;
      d.style.cssText=`left:${r.x+r.w/2}px;top:${r.y+r.h/2}px;width:${size}px;height:${size}px`;
      imeEl.appendChild(d);
      d.animate(frames,{duration:dur,delay:delay||0,easing:"ease-out",fill:"both"});
      setTimeout(()=>d.remove(), dur+(delay||0)+40);
    }
    let lastBub = null;
    // 按鍵相對整個鍵盤（.ime）的位置：鍵盤本體裡的鍵用存好的位置，其他（候選字）才現量
    function keyPos(b){ if(body.contains(b)){ const r = rectOf(b); return { x: r.x + geo.bx, y: r.y + geo.by, w: r.w, h: r.h }; } const a = b.getBoundingClientRect(), I = imeEl.getBoundingClientRect(); return { x: a.left - I.left, y: a.top - I.top, w: a.width, h: a.height }; }
    function pop(b){ if(SKIN() !== "meow") return; const a = (opt.anim && opt.anim()) || "jelly"; (ANIMS[a]||ANIMS.jelly)(b.querySelector(".kv") || b); }
    function bubble(b, text){
      const t = text || b.dataset.bub; if(!t || (!text && opt.anim && opt.anim()==="peek")) return;
      if(lastBub && lastBub.isConnected) lastBub.remove();
      const r = keyPos(b);
      const d = lastBub = document.createElement("div"); d.className = "keybub"; d.textContent = t;
      d.style.left = (r.x + r.w/2) + "px"; d.style.top = r.y + "px";
      imeEl.appendChild(d);
      if(SKIN() !== "meow"){ d.classList.add("real"); d.animate([{opacity:1},{opacity:1,offset:.8},{opacity:0}],{duration:420,fill:"both"}); setTimeout(()=>d.remove(),430); return; }
      d.animate([{transform:"translate(-50%,-30%) scale(.4)",opacity:0},{transform:"translate(-50%,-115%) scale(1.15)",opacity:1,offset:.35},{transform:"translate(-50%,-110%) scale(1)",opacity:1,offset:.7},{transform:"translate(-50%,-140%) scale(.8)",opacity:0}],{duration:420,easing:"ease-out",fill:"forwards"});
      setTimeout(()=>d.remove(),450);
    }
    function esc(s){ return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
    draw(); refresh(); romEnsure();
    return { flush: commitAll, composing };
  }
  return { mount, load, hooks, _test: { convert, lookup, parseSyl, ready: ()=>!!dict, ENG, toKana, zy2py, t2s, t2sLoad, romConv, setBase: b => { imeBase = b; } } };
})();
