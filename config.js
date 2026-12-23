/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// 喵的小窩設定：填上你自己的 Supabase 專案（這兩個值本來就是公開用的，可以放在網站上）
// 怎麼申請請看 README.md
window.MEOW_CONFIG = {
  SUPABASE_URL: "https://rtwgkdqekhzshuvkoxig.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_WeyvTkzlMp58UfvyUthD-A_47FcTlMA",
  // 自己架的新後端（搬離 Supabase 用）：填了就改連這裡，空的＝照舊連 Supabase。
  // 填之前 index.html 的 Content-Security-Policy 也要加上新網址（connect-src 要 https:// 和 wss:// 兩個，img-src、media-src 也要）
  API_URL: "https://meownest-api.duckdns.org",
  VAPID_PUBLIC_KEY: "BMRHmKLduCmd-SAdnn6D4_tTM4Z7z-8KX9iAAhYulx3hvuICxSBRVykHadukdeAbbJTOYgW7EZPLCFRHtYygF8o",
};
