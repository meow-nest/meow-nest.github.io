/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// 大螢幕（電腦、平板）整個畫面放大：手機（寬度 < 700）完全不變。
// 用 CSS zoom 放大整頁。瀏覽器在 zoom 之後，「量出來的」數字（滑鼠座標、元素位置、視窗大小、捲動）是放大後的畫面像素，
// 但程式設定的樣式（left、width…）是放大前的 CSS 像素，兩個混在一起就會歪。
// 所以這裡把會量東西的 API 都換算回放大前的 CSS 像素，其他程式（遊戲、鍵盤、彈窗）完全不用改。
// style.css 裡的 vh／vw 也都除以 --z（不然高度會被放大超出畫面）。
(function(){
  let Z = 1;
  const desc = (o, k) => { for(let p = o; p; p = Object.getPrototypeOf(p)){ const d = Object.getOwnPropertyDescriptor(p, k); if(d) return d; } return null; };
  const wrapGet = (proto, keys, f) => keys.forEach(k => { const d = desc(proto, k); if(!d || !d.get) return;
    try{ Object.defineProperty(proto, k, { configurable: true, enumerable: d.enumerable, get(){ return f(d.get.call(this), this); } }); }catch(e){} });
  const div = v => Z === 1 ? v : v / Z;
  const realW = desc(window, "innerWidth").get.bind(window), realH = desc(window, "innerHeight").get.bind(window);
  const realDpr = desc(window, "devicePixelRatio");

  // 視窗大小、捲動位置
  try{
    Object.defineProperty(window, "innerWidth", { configurable: true, get: () => div(realW()) });
    Object.defineProperty(window, "innerHeight", { configurable: true, get: () => div(realH()) });
    ["scrollX", "scrollY", "pageXOffset", "pageYOffset"].forEach(k => { const d = desc(window, k); if(d && d.get) Object.defineProperty(window, k, { configurable: true, get: () => div(d.get.call(window)) }); });
    if(realDpr && realDpr.get) Object.defineProperty(window, "devicePixelRatio", { configurable: true, get: () => realDpr.get.call(window) * Z });   // 畫布照樣清楚
  }catch(e){}
  ["scrollTo", "scroll", "scrollBy"].forEach(k => { const f = window[k]; if(!f) return;
    window[k] = function(a, b){ if(Z === 1) return f.apply(window, arguments);
      if(a && typeof a === "object"){ const o = Object.assign({}, a); if(o.top != null) o.top *= Z; if(o.left != null) o.left *= Z; return f.call(window, o); }
      return f.call(window, (a || 0) * Z, (b || 0) * Z); }; });
  // 整頁的寬高（documentElement.clientWidth 是視窗大小）
  wrapGet(Element.prototype, ["clientWidth", "clientHeight"], (v, el) => el === document.documentElement ? div(v) : v);
  // 元素位置：新的瀏覽器（Safari 26.4、Chrome 128 起）回傳放大後的數字，要除回來；舊的（還沒更新的 iPad）本來就是放大前的，不能再除一次，不然手指的位置對不到
  // → 放一個 100px 的方塊量量看這支是哪一種（量到才記住）
  const rawRect = Element.prototype.getBoundingClientRect; let big = null;
  function rectBig(){ if(big !== null) return big; const h = document.documentElement; if(!h || !h.style.zoom) return true;
    const t = document.createElement("div"); t.style.cssText = "position:absolute;left:0;top:0;width:100px;height:1px;visibility:hidden;pointer-events:none;margin:0;padding:0;border:0"; h.appendChild(t);
    const w = rawRect.call(t).width; t.remove(); if(!(w > 0)) return true;
    return big = w > 100 * (1 + Z) / 2; }
  const scaleRect = r => Z === 1 || !rectBig() ? r : new DOMRect(r.x / Z, r.y / Z, r.width / Z, r.height / Z);
  for(const P of [Element.prototype, window.Range && Range.prototype]){ if(!P) continue;
    const g = P.getBoundingClientRect, gs = P.getClientRects;
    if(g) P.getBoundingClientRect = function(){ return scaleRect(g.call(this)); };
    if(gs) P.getClientRects = function(){ const l = gs.call(this); if(Z === 1) return l; const a = Array.from(l, scaleRect); a.item = i => a[i] || null; return a; };
  }
  // 滑鼠、手指的座標
  wrapGet(MouseEvent.prototype, ["clientX", "clientY", "pageX", "pageY", "x", "y", "offsetX", "offsetY"], div);
  if(window.Touch) wrapGet(Touch.prototype, ["clientX", "clientY", "pageX", "pageY"], div);
  if(window.VisualViewport) wrapGet(VisualViewport.prototype, ["width", "height", "offsetLeft", "offsetTop", "pageLeft", "pageTop"], div);
  // 座標找元素
  for(const k of ["elementFromPoint", "elementsFromPoint", "caretRangeFromPoint", "caretPositionFromPoint"]){ const f = Document.prototype[k]; if(!f) continue;
    Document.prototype[k] = function(x, y){ return f.call(this, x * Z, y * Z); }; }

  // 12/25 字體大小：設定裡選「標準／大／特大」（localStorage mw_fsz＝1／1.1／1.2），整個畫面一起放大，排版跟著縮成比較窄的寬度
  const userZ = () => { let u = 1; try{ u = parseFloat(localStorage.getItem("mw_fsz")) || 1; }catch(e){} return Math.max(1, Math.min(1.3, u)); };
  function calc(){
    const w = realW(), h = realH(), u = userZ();
    let z = w < 700 ? 1 : Math.max(1, Math.min(1.6, Math.min(w / 560, h / 600)));   // 手機（直的、大部分橫的）不放大
    z = Math.min(z * u, Math.max(1, w / 320));                                       // 放大後至少留 320 寬（排版最窄支援到 320）
    return Math.max(1, Math.round(z * 20) / 20);
  }
  // 放大後畫面的 CSS 寬度變窄，但 @media (max-width) 還是看手機原本的寬度 → 加 class 讓 style.css 的窄螢幕規則也套用（style.css 最後「字體放大：窄螢幕規則」）
  const MQ = [430, 400, 380, 370, 360];
  function mq(){ const d = document.documentElement, w = realW() / Z; MQ.forEach(n => d.classList.toggle("mq" + n, Z > 1 && w <= n)); }
  function apply(){
    const z = calc(), d = document.documentElement; if(z === Z && (z === 1 || d.style.zoom)){ mq(); return; }
    Z = z; d.style.zoom = z === 1 ? "" : String(z); d.style.setProperty("--z", String(z)); mq();
  }
  window.__zoom = () => Z;
  window.__zoomApply = () => { apply(); try{ window.dispatchEvent(new Event("resize")); }catch(e){} };
  apply();
  window.addEventListener("resize", apply);
})();
