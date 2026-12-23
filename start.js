/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// 啟動（從 index.html 移出來，讓網站可以開啟「不准執行頁面裡的程式碼」的保護）
// 別的網站把小窩嵌在自己的網頁裡（騙人點擊）時，直接跳回小窩本身
if (window.top !== window.self) { try { window.top.location = window.self.location.href; } catch (e) { document.documentElement.style.display = "none"; } }
// 著作權：只在正版網址執行。別人把程式複製去架在別的網址時，顯示盜用說明、不啟動（本機測試、假後端除外）
(function(){
  const h = location.hostname, ok = h === "meow-nest.github.io" || h === "localhost" || h === "127.0.0.1" || h === "[::1]" || /\.localhost$/.test(h) || window.__mock;
  try{ console.log("%c喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved.\n保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。\nhttps://meow-nest.github.io/", "color:#c0587e;font-size:13px"); }catch(e){}
  if(ok){ App.start(); return; }
  document.body.innerHTML = '<div style="max-width:420px;margin:60px auto;padding:20px;font:16px/1.7 sans-serif;color:#5a3b2e;background:#fff8ef;border:3px solid #5a3b2e;border-radius:12px;text-align:center"><b style="font-size:20px">這不是正版的喵的小窩</b><p>這個網站複製了「喵的小窩」的程式碼與美術，沒有經過作者同意。</p><p>正版網址：<br><a href="https://meow-nest.github.io/" style="color:#c0587e">https://meow-nest.github.io/</a></p><p style="font-size:13px;color:#8f7365">© 2026 jeanlike-catanddog. All rights reserved.</p></div>';
})();
