/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// 喵的小窩 service worker：負責跳通知、點通知打開 App
const CACHE = "meow-pub-v627";
const SHELL = ["./", "index.html"];   // 其他檔案用到時才存（帶版本號，存在 ASSET 裡，更新時沒改到的不用重新下載）
const ASSET = "meow-pub-assets";
// 英文通知（12/24）：語言存在 Cache 的 __lang（i18n.js 寫的），句子在 lang/push_en.js。讀不到就照中文
try { importScripts("lang/push_en.js?v=eb1dc2e7", "lang/push_ja.js?v=4c0279e4", "lang/push_ko.js?v=e80e7e78"); } catch (_) { try { importScripts("lang/push_en.js?v=eb1dc2e7"); } catch (_) {} }
async function pushLang() { try { const r = await (await caches.open(ASSET)).match("__lang"); return r ? (await r.text()).trim() : "zh"; } catch (_) { return "zh"; } }
// 照收的人的語言改標題、內文；出任何錯都回原本的
// ja／ko 沒有的句子用英文
function pushPack(lang) { const A = self.I18N_PUSHES || {}, b = A.en || self.I18N_PUSH; if (!b) return null; const x = A[lang]; if (!x || x === b) return b;
  const m = k => Object.assign({}, b[k], x[k]); return { i: m("i"), kind: m("kind"), s: m("s"), act: m("act"), name: m("name"), g: m("g") }; }
function pushEn(d, kind, body, title, lang) {
  const P = pushPack(lang || "en"); if (!P) return null;
  let b = null;
  if (typeof d.i === "string" && P.i[d.i]) {
    const p = (d.p && typeof d.p === "object") ? d.p : {}; let ok = true;
    b = P.i[d.i].replace(/\{(\w+)\}/g, (_, k) => { if (!(k in p)) { ok = false; return ""; } let v = String(p[k]); if (k === "t" && v.length > 120) v = v.slice(0, 120) + "…"; if (k === "g") v = (P.g || {})[v] || v; return v; });
    if (!ok) b = null;
  }
  if (b == null && P.kind[kind] && kind !== "text") { const who = String(d.n || title.replace(/\s*\S*$/, "") || ""); b = ((kind === "sticker" && d.s && P.s[d.s]) || P.kind[kind]).replace(/\{n\}/g, who); }
  let t = title; for (const k in P.name) t = t.split(k).join(P.name[k]);
  return { body: b == null ? body : b, title: t };
}

self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {})); });
self.addEventListener("activate", e => { e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== CACHE && k !== ASSET) await caches.delete(k); await self.clients.claim(); })()); });

// 首頁永遠先問網路（更新才會馬上出現）；帶版本號的檔案、字型、圖示內容不會變，直接用手機裡存好的，開啟才快
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.searchParams.has("__speed") || /\/notice\.json$|\/gacha\/.*\.mp4$/.test(u.pathname)) return;   // 測速用的不經過快取
  const net = () => fetch(e.request, { cache: "no-cache" }).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)).catch(() => {}); } return r; });
  const fixed = e.request.mode !== "navigate" && (u.searchParams.has("v") || /\/(fonts|icons|gacha\/a\d+)\//.test(u.pathname) || /zhuyin\.txt$/.test(u.pathname));
  if (fixed) {
    // 帶版本號的檔案：同一個版本內容永遠一樣，存一次就好；換新版本時把同一個檔案的舊版本刪掉，手機空間不會越來越多
    const getA = () => fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(ASSET).then(async x => {
        for (const k of await x.keys()) { const ku = new URL(k.url); if (ku.pathname === u.pathname && ku.search !== u.search) x.delete(k); }
        await x.put(e.request, c); }).catch(() => {}); } return r; });
    e.respondWith(caches.open(ASSET).then(c => c.match(e.request)).then(hit => hit || caches.open(CACHE).then(c => c.match(e.request))).then(hit => hit || getA())
      .catch(() => getA().catch(() => caches.match(e.request, { ignoreSearch: true }))));
    return; }
  e.respondWith(net().catch(() => caches.match(e.request, { ignoreSearch: true })));
});

// 推播診斷：手機一收到推播就記下時間，設定頁會顯示「最近一次收到推播」，用來分辨「沒送到手機」還是「送到了但沒顯示」
async function diag(fn) {
  try {
    const c = await caches.open(ASSET), req = new Request(self.registration.scope + "__diag/push");
    const old = await c.match(req).then(r => r ? r.json() : {}).catch(() => ({}));
    await c.put(req, new Response(JSON.stringify(fn(old || {})), { headers: { "Content-Type": "application/json" } }));
  } catch (_) {}
}

const CAT_RE = /^(orange|white|calico|black|gray|off|star|pj|bd[1-9]|pc([1-9]|1[0-2])|qn[1-6]|md[1-5]|ty([1-9]|10)|lm[1-8])$/;   // 加新的貓要一起加（還要重跑 tools/notif）
// 12/24 通知大圖（Android 才看得到）：背景 icons/nb/*.png，送出的人的貓在這裡畫上去
// cx／by＝貓的中間、腳底，h／w＝貓最多多高、多寬（720x360 的座標；小貓圖已經切掉透明邊）
const NB = { poke:{f:"surprised",cx:240,by:318,h:250,w:300}, letter:{f:"love",cx:186,by:336,h:260,w:300}, am:{f:"happy",cx:180,by:292,h:230,w:300},
  pm:{f:"curl",cx:204,by:280,h:150,w:210}, memo:null, game:{f:"happy",cx:204,by:292,h:220,w:300} };
async function nbImage(k, cat){
  try {
    if (!(k in NB) || typeof OffscreenCanvas === "undefined" || /iPhone|iPad|iPod/.test(navigator.userAgent)) return "";   // iPhone 不會顯示大圖
    const bmp = async u => createImageBitmap(await (await fetch(u)).blob());
    const cv = new OffscreenCanvas(720, 360), g = cv.getContext("2d");
    g.drawImage(await bmp(`icons/nb/${k}.png?v=1`), 0, 0);
    const a = NB[k];
    if (a && CAT_RE.test(cat || "")) {
      const s = await bmp(`icons/cs/${a.f}/${cat}.png?v=1`), z = Math.max(1, Math.round(Math.min(a.h / s.height, a.w / s.width)));
      g.imageSmoothingEnabled = false;
      g.drawImage(s, Math.round(a.cx - s.width * z / 2), a.by - s.height * z, s.width * z, s.height * z);
    }
    const buf = new Uint8Array(await (await cv.convertToBlob({ type: "image/png" })).arrayBuffer());
    let bin = ""; for (let i = 0; i < buf.length; i += 8192) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 8192));
    return "data:image/png;base64," + btoa(bin);
  } catch (_) { return ""; }
}
// 通知下面的按鈕（Android、電腦才有）
const ACTS = { text:[["open","回覆"]], sticker:[["open","回覆"]], image:[["open","看照片"]], voice:[["open","聽語音"]], album:[["open","看照片"]],
  poke:[["poke","戳回去"],["open","打開聊天室"]], letter:[["open","讀信"]], greet:[["open","也打個招呼"]], memo:[["ok","知道了"]], game:[["open","去玩"]] };
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: "喵的小窩", body: e.data ? e.data.text() : "" }; }
  e.waitUntil((async () => {
    await diag(o => ({ recv: Date.now(), shown: 0, err: "", n: (o.n || 0) + 1 }));
    // always show it: iPhone/Chrome may cancel the subscription if a push shows nothing.
    // (the app closes these by itself when it's open)
    const kind = String(d.tag || "").replace(/^meow-/, "") || "text";
    const body = String(d.body || "");
    const love = /我愛你|愛你|愛妳|想你|❤|💗|💕/.test(body) && (kind === "text" || kind === "sticker");
    const ICON = { text:1, sticker:1, image:1, voice:1, letter:1, poke:1, game:1, status:1, greet:1, album:1, truce:1, makeup:1 };
    const DECO = { memo:"⏰", text:"💬", sticker:"🐾", image:"📷", voice:"🎤", letter:"💌", poke:"👉", status:"📋", greet:/🌙/.test(body)?"🌙":"☀️", album:"📷", truce:"🏳️", makeup:"🤝", pin:"📌", game:"" };
    let title = d.title || "喵的小窩";
    if (kind !== "game") { const who = title.replace(/\s*🐾$/, ""); title = `${who} ${love ? "💗" : (DECO[kind] || "🐾")}`; }
    let showBody = body, acts = ACTS[kind] || [];
    try { const lg = await pushLang(); if (lg === "en" || lg === "ja" || lg === "ko") { const r = pushEn(d, kind, body, title, lg); const P = pushPack(lg); if (r) { showBody = r.body; title = r.title; acts = acts.map(([a, t]) => [a, ((P && P.act) || {})[t] || t]); } } } catch (_) {}
    const cat = String(d.cat || "");
    const img = await nbImage(kind === "greet" ? (/🌙/.test(body) ? "pm" : "am") : kind, cat);
    const VIB = { poke:[90,60,90,60,160], voice:[120,60,120], letter:[60,40,60,40,200] };
    try { await self.registration.showNotification(title, {
      body: showBody,
      // 12/24：後端會帶送出的人的貓（d.cat），有就用那隻貓的頭像
      icon: CAT_RE.test(String(d.cat || "")) ? `icons/c/${d.cat}.png?v=1` : `icons/n/${love ? "love" : (ICON[kind] ? kind : "text")}.png`,
      badge: "icons/badge-96.png",
      tag: d.tag || "meow",
      renotify: true,
      timestamp: Date.now(),
      vibrate: VIB[kind] || [60, 40, 60],
      ...(img ? { image: img } : {}),
      actions: acts.map(([action, title]) => ({ action, title })),
      data: { url: d.url || "./#chat" },
    }); } catch (err) { await diag(o => ({ ...o, err: String((err && err.message) || err) })); throw err; }
    await diag(o => ({ ...o, shown: Date.now() }));
  })());
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  if (e.action === "ok") return;
  let url = new URL((e.notification.data && e.notification.data.url) || "./#chat", self.registration.scope).href;
  if (e.action === "poke") url = new URL("./?act=poke#chat", self.registration.scope).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const w of wins) { if ("focus" in w) { w.postMessage({ go: url.split("#")[1] || "chat", act: e.action === "poke" ? "poke" : "" }); return w.focus(); } }
    return self.clients.openWindow(url);
  })());
});
