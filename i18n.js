/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// 多語言（12/24 起）。語言跟著每支手機（localStorage mw_lang：zh／en），預設中文。
// 做法：程式照舊寫中文，畫面出現的字如果在語言檔（lang/en.js 的 I18N_EN）裡，就自動換成那個語言。
//   - 整句一樣才換（前後空白不算）。有數字、名字的句子用 {n}、{x} 這種寫法，例如 "有 {n} 則新的更新": "{n} new updates"。
//   - 換的時間是畫面畫好之後（microtask），所以程式自己在同一段裡讀到的還是中文，不會壞。
//   - 使用者自己寫的東西（聊天、記事、名字…）不換：在 NO 裡的地方，或加 data-noi18n。
//   - 程式裡想直接拿翻好的字：T("中文", {參數})。
// 中文模式完全不做事。
(function () {
  let lang = "zh";
  try { const v = localStorage.getItem("mw_lang"); if (v === "en") lang = v; } catch (e) {}
  const I = window.I18N = { lang, on: lang !== "zh" };
  document.documentElement.lang = lang === "en" ? "en" : "zh-Hant";
  // 選到的語言才下載語言檔（版本號由 bump.py 更新）
  if (I.on) document.write('<script src="lang/en.js?v=2f8ed175"><\/script><script src="lang/push_en.js?v=2ddd2b71"><\/script>');
  // 通知（sw.js）讀不到 localStorage，把語言也存一份到 Cache
  try { if (self.caches) caches.open("meow-pub-assets").then(c => c.put("__lang", new Response(lang))).catch(() => {}); } catch (e) {}

  const CJK = /[\u3400-\u9fff\uff01-\uff5e「」『』、。]/;
  let exact = null, pats = [];
  function prep() {
    if (exact) return;
    exact = new Map(); pats = [];
    const d = (I.on && window.I18N_EN) || {};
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
  function tr(s) {
    if (!I.on || !s || !CJK.test(s)) return null;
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
  I.msg = function (m, gameName) {
    if (!I.on || !m || !CODE_K[m.kind] || !self.I18N_PUSH) return null;
    let o; try { o = JSON.parse(m.media || ""); } catch (e) { return null; }
    if (!o || typeof o.i !== "string") return null;
    const t = self.I18N_PUSH.i[o.i]; if (!t) return null;
    const p = (o.p && typeof o.p === "object") ? o.p : {};
    let ok = true;
    const r = t.replace(/\{(\w+)\}/g, (_, k) => {
      if (!(k in p)) { ok = false; return ""; }
      const v = String(p[k]);
      return k === "g" ? ((self.I18N_PUSH.g || {})[v] || (gameName && gameName(v)) || v) : v;
    });
    return ok ? r : null;
  };
  window.T = function (s, p) { const r = tr(s); return fill(r == null ? s : r, p); };
  I.tr = tr;
  // 元素原本的中文（被翻過的話），程式拿來判斷用，不要拿畫面上的字判斷
  I.zh = el => el ? ((el.dataset && el.dataset.zh) || el.textContent || "").trim() : "";
  if (!I.on) return;
  I.miss = new Set();   // 還沒翻的字（測試用：I18N.miss）

  // 使用者自己寫的東西、輸入框、程式碼不換
  const NO = "input,textarea,select,script,style,[contenteditable],[data-noi18n],.bub,.bubble,.fbM,.ime";
  const NO_AT = "[data-noi18n],.bub,.bubble,.fbM,.ime";   // 輸入框的提示字（placeholder）可以換，裡面的字不換
  const ATTR = ["placeholder", "title", "aria-label"];
  function skip(el) { return !el || (el.closest && el.closest(NO)); }
  function doText(n) {
    const v = n.nodeValue; if (!v || !CJK.test(v)) return;
    if (skip(n.parentElement)) return;
    const r = tr(v); if (r != null && r !== v) {
      // 原本的中文留在 data-zh，程式要判斷的時候用 I18N.zh(元素)
      const pe = n.parentElement; if (pe && pe.childNodes.length === 1 && !pe.dataset.zh) pe.dataset.zh = v.trim();
      n.nodeValue = r;
    }
  }
  function doEl(el) {
    if (!el || (el.closest && el.closest(NO_AT))) return;
    // 站名「喵<i>的</i><b>小窩</b>」拆成好幾段，整個換
    if (el.classList && el.classList.contains("ttlDe")) {
      const a = el.previousSibling, b = el.nextElementSibling;
      if (a && a.nodeType === 3 && a.nodeValue === "喵") a.nodeValue = "Meow";
      el.textContent = " "; if (b && b.tagName === "B" && b.textContent === "小窩") b.textContent = "Nest";
      return;
    }
    if (el.matches && el.matches("input,textarea,select,[contenteditable]")) { attrs(el); return; }
    if (skip(el)) return;
    attrs(el);
  }
  function attrs(el) {
    for (const a of ATTR) { const v = el.getAttribute(a); if (v && CJK.test(v)) { const r = tr(v); if (r != null) el.setAttribute(a, r); } }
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
