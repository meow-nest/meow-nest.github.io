/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// 多語言（12/24 起）。語言跟著每支手機（localStorage mw_lang：zh／en／ja／ko／zhs），預設中文。
// zhs＝簡體：不用字典，畫面上的中文直接繁轉簡（lang/zhs.js）。ja／ko 字典沒有的句子先用英文，英文也沒有才留中文。
// 做法：程式照舊寫中文，畫面出現的字如果在語言檔（lang/en.js 的 I18N_EN）裡，就自動換成那個語言。
//   - 整句一樣才換（前後空白不算）。有數字、名字的句子用 {n}、{x} 這種寫法，例如 "有 {n} 則新的更新": "{n} new updates"。
//   - 換的時間是畫面畫好之後（microtask），所以程式自己在同一段裡讀到的還是中文，不會壞。
//   - 使用者自己寫的東西（聊天、記事、名字…）不換：在 NO 裡的地方，或加 data-noi18n。
//   - 程式裡想直接拿翻好的字：T("中文", {參數})。
// 中文模式完全不做事。
(function () {
  let lang = "zh";
  const OK = { zh:1, en:1, ja:1, ko:1, zhs:1, yue:1 };
  try { const v = localStorage.getItem("mw_lang"); if (OK[v]) lang = v; } catch (e) {}
  const I = window.I18N = { lang, on: lang !== "zh", hans: lang === "zhs", yue: lang === "yue" };
  document.documentElement.lang = { en:"en", ja:"ja", ko:"ko", zhs:"zh-Hans", yue:"zh-HK" }[lang] || "zh-Hant";
  // 選到的語言才下載語言檔（版本號由 bump.py 更新）
  const F = {
    en: '<script src="lang/en.js?v=9f366394"><\/script><script src="lang/push_en.js?v=6bd64525"><\/script>',
    ja: '<script src="lang/en.js?v=9f366394"><\/script><script src="lang/push_en.js?v=6bd64525"><\/script><script src="lang/ja.js?v=fbfcf18c"><\/script><script src="lang/push_ja.js?v=e64cdcaa"><\/script>',
    ko: '<script src="lang/en.js?v=9f366394"><\/script><script src="lang/push_en.js?v=6bd64525"><\/script><script src="lang/ko.js?v=f1bb6dd7"><\/script><script src="lang/push_ko.js?v=8effa5b9"><\/script>',
    zhs: '<script src="lang/zhs.js?v=cd376f21"><\/script>',
    yue: '<script src="lang/yue.js?v=39b76bcc"><\/script>' };
  if (F[lang]) document.write(F[lang]);
  // 通知（sw.js）讀不到 localStorage，把語言也存一份到 Cache
  try { if (self.caches) caches.open("meow-pub-assets").then(c => c.put("__lang", new Response(lang))).catch(() => {}); } catch (e) {}

  const CJK = /[\u3400-\u9fff\uff01-\uff5e「」『』、。]/;
  let exact = null, pats = [];
  function prep() {
    if (exact) return;
    exact = new Map(); pats = [];
    // 廣東話只用自己的字典（沒有的句子照繁體中文，不會跑出英文）
    const d = I.yue ? Object.assign({}, window.I18N_YUE) : Object.assign({}, I.on && window.I18N_EN, lang === "ja" && window.I18N_JA, lang === "ko" && window.I18N_KO);
    for (const k in d) {
      if (k.indexOf("{") < 0) { exact.set(k, d[k]); continue; }
      const names = [];
      // {#n}＝只能是數字；{n}＝名字之類（最多 16 字、不含句讀，免得吃掉整句）
      const src = k.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{(#?)(\w+)\}/g, (_, h, n) => { names.push(n); return h ? "([0-9][0-9,.]*)" : "([^：:・，,。！？!?「」]{1,16}?)"; });
      pats.push({ re: new RegExp("^" + src + "$"), names, to: d[k] });
    }
  }
  function fill(s, p) { return p ? String(s).replace(/\{#?(\w+)\}/g, (m, n) => (n in p ? p[n] : m)) : s; }
  // 翻一句；找不到就回原本的
  // 簡體：先換長的詞再換字
  let T2 = null, T2MAX = 1;
  function t2s(s) {
    if (!T2) { T2 = window.I18N_T2S || {}; for (const k in T2) if (k.length > T2MAX) T2MAX = k.length; }
    let out = "", i = 0;
    while (i < s.length) {
      let hit = 0;
      for (let L = Math.min(T2MAX, s.length - i); L > 1; L--) { const w = s.substr(i, L); if (T2[w] !== undefined) { out += T2[w]; i += L; hit = 1; break; } }
      if (!hit) { const c = s[i]; out += T2[c] !== undefined ? T2[c] : c; i++; }
    }
    return out;
  }
  I.t2s = t2s;
  // 暱稱、別人取的名字：不翻、不轉簡體（data.js 從伺服器拿到時記下來）
  const KEEP = new Set(); let UI_CTX = false;   // 選單、標題裡一定是介面文字，暱稱剛好一樣也照翻
  const KEY_RE = /^(name|names|nm|n|pname|nick|who|by_name|from_name|partner_name|a_name|b_name)$/i;
  I.keep = v => { if (typeof v === "string") { const t = v.trim(); if (t && t.length <= 24 && CJK.test(t)) KEEP.add(t); } };
  I.keepIn = (o) => { if (!I.on || !o) return; let c = 0;
    (function w(x, d){ if (!x || d > 6 || ++c > 4000) return;
      if (Array.isArray(x)) { for (const y of x) w(y, d + 1); return; }
      if (typeof x !== "object") return;
      for (const k in x) { const v = x[k]; if (typeof v === "string") { if (KEY_RE.test(k)) I.keep(v); } else if (v && typeof v === "object") w(v, d + 1); }
    })(o, 0); };
  function tr(s) {
    if (!I.on || !s || !CJK.test(s)) return null;
    if (KEEP.size && !UI_CTX && KEEP.has(s.trim())) return null;
    if (I.hans) { const r = t2s(s); return r === s ? null : r; }
    prep();
    const t = s.trim(); if (!t) return null;
    let r = exact.get(t);
    if (r === undefined) {
      for (const p of pats) { const m = p.re.exec(t); if (m) { const o = {}; p.names.forEach((n, i) => o[n] = tr(m[i + 1]) || m[i + 1]); r = fill(p.to, o); break; } }
    }
    if (r === undefined) { if (I.miss) I.miss.add(t); return null; }
    if (t === s) return r;
    const a = s.indexOf(t); return s.slice(0, a) + r + s.slice(a + t.length);
  }
  // 有代碼的訊息（docs/translate.md 7-1：只有這些種類看 media 裡的 i、p）→ 翻好的文字；沒有就回 null
  const CODE_K = { game:1, truce:1, makeup:1, status:1, call:1, memo:1, ping:1, pin:1, greet:1, album:1, watch:1 };
  // 這個語言的通知／訊息句子（ja、ko 沒有的句子用英文）
  I.push = () => { const A = self.I18N_PUSHES || {}, b = A.en || self.I18N_PUSH; if (!b || lang === "zh" || lang === "zhs") return null; const x = A[lang]; if (!x || x === b) return b;
    return { i: Object.assign({}, b.i, x.i), kind: Object.assign({}, b.kind, x.kind), s: Object.assign({}, b.s, x.s), act: Object.assign({}, b.act, x.act), name: Object.assign({}, b.name, x.name), g: Object.assign({}, b.g, x.g) }; };
  I.msg = function (m, gameName) {
    const P = I.push();
    if (!I.on || !m || !CODE_K[m.kind] || !P) return null;
    let o; try { o = JSON.parse(m.media || ""); } catch (e) { return null; }
    if (!o || typeof o.i !== "string") return null;
    const t = P.i[o.i]; if (!t) return null;
    const p = (o.p && typeof o.p === "object") ? o.p : {};
    let ok = true;
    const r = t.replace(/\{(\w+)\}/g, (_, k) => {
      if (!(k in p)) { ok = false; return ""; }
      const v = String(p[k]);
      return k === "g" ? ((P.g || {})[v] || (gameName && gameName(v)) || v) : v;
    });
    return ok ? r : null;
  };
  window.T = function (s, p) { const r = tr(s); return fill(r == null ? s : r, p); };
  I.tr = tr;
  // 元素原本的中文（被翻過的話），程式拿來判斷用，不要拿畫面上的字判斷
  const NID = new WeakMap(), OUT = new WeakMap(); let nidC = 0;
  I.zh = el => {
    if (!el) return "";
    const d = el.dataset, c = el.firstChild;
    // data-zh 只有在還是同一段字的時候才算數（程式剛換字、翻譯還沒跑時，直接看畫面上的字）
    const now = (el.textContent || "").trim();
    if (d && d.zh) {
      if (!d.zhN || (el.childNodes.length === 1 && c && NID.get(c) === +d.zhN)) return d.zh.trim();
      // 複製出來的元素（cloneNode）節點不一樣，但畫面上的字還是 data-zh 的翻譯，就照舊用 data-zh
      const t = tr(d.zh); if (t != null && String(t).trim() === now) return d.zh.trim();
    }
    return now;
  };
  if (!I.on) return;
  I.miss = new Set();   // 還沒翻的字（測試用：I18N.miss）

  // 使用者自己寫的東西、輸入框、程式碼不換
  const NO = "input,textarea,select,script,style,[contenteditable],[data-noi18n],.bub,.bubble,.fbM,.ime";
  const NO_AT = "[data-noi18n],.bub,.bubble,.fbM,.ime";   // 輸入框的提示字（placeholder）可以換，裡面的字不換
  const ATTR = ["placeholder", "title", "aria-label"];
  function skip(el) { return !el || (el.closest && el.closest(NO)); }
  const nid = n => NID.get(n) || (NID.set(n, ++nidC), nidC);
  function doText(n) {
    const v = n.nodeValue; if (v != null && OUT.get(n) === v) return;   // 是我們自己翻好的字（日文漢字、簡體字也是 CJK）
    const pe = n.parentElement, one = pe && pe.dataset && pe.childNodes.length === 1;
    // 程式換了字（新的文字節點），舊的 data-zh 要跟著換掉，不然 I18N.zh 會讀到舊的
    if (one && pe.dataset.zh != null && pe.dataset.zhN !== String(nid(n))) delete pe.dataset.zh;
    if (!v || !CJK.test(v)) return;
    if (skip(pe)) return;
    UI_CTX = !!(pe && pe.closest && pe.closest("#nav,.setHd,.gTabs,h1,h2,h3,.cmBox>b,.btn")); const r = tr(v); UI_CTX = false; if (r != null && r !== v) {
      // 原本的中文留在 data-zh，程式要判斷的時候用 I18N.zh(元素)
      if (one) { pe.dataset.zh = v.trim(); pe.dataset.zhN = String(nid(n)); }
      OUT.set(n, r); n.nodeValue = r;
    } else if (one && r == null) delete pe.dataset.zh;
  }
  function doEl(el) {
    if (!el || (el.closest && el.closest(NO_AT))) return;
    // 站名「喵<i>的</i><b>小窩</b>」拆成好幾段，整個換
    if (!I.hans && !I.yue && el.classList && el.classList.contains("ttlDe")) {
      const a = el.previousSibling, b = el.nextElementSibling;
      if (a && a.nodeType === 3 && a.nodeValue === "喵") a.nodeValue = "Meow";
      el.textContent = " "; if (b && b.tagName === "B" && b.textContent === "小窩") b.textContent = "Nest";
      return;
    }
    if (el.matches && el.matches("input,textarea,select,[contenteditable]")) { attrs(el); return; }
    if (skip(el)) return;
    attrs(el);
  }
  // 12/25：日文、韓文翻出來的字也有漢字，以前會被當成中文再翻一次；設成一樣的值也會觸發 MutationObserver → 聊天頁無限迴圈卡死
  const AOUT = new WeakMap();
  function attrs(el) {
    let o = AOUT.get(el);
    for (const a of ATTR) { const v = el.getAttribute(a); if (!v || !CJK.test(v) || (o && o[a] === v)) continue;
      const r = tr(v); if (r != null && r !== v) { if (!o) AOUT.set(el, o = {}); o[a] = r; el.setAttribute(a, r); } }
  }
  function walk(root) {
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1) return;
    doEl(root);
    if (skip(root)) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode: x => x.nodeType === 1 && x.matches(NO) ? (doEl(x), NodeFilter.FILTER_REJECT) : NodeFilter.FILTER_ACCEPT });
    let n; while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doEl(n); }
  }
  I.apply = walk;
  function start() {
    prep(); walk(document.body);
    document.title = T(document.title);
    new MutationObserver(list => {
      for (const m of list) {
        if (m.type === "characterData") doText(m.target);
        else if (m.type === "attributes") doEl(m.target);
        else for (const n of m.addedNodes) walk(n);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR });
  }
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();
