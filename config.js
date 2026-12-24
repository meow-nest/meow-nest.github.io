/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// 喵的小窩設定（12/24 起只連自己架的主機，舊的 Supabase 已停用）
window.MEOW_CONFIG = {
  // 後端主機。改網址時 index.html 的 Content-Security-Policy 也要改（connect-src 要 https:// 和 wss:// 兩個，img-src、media-src 也要）
  API_URL: "https://meownest-api.duckdns.org",
  API_KEY: "meow",   // supabase-js 一定要有一個值，主機不看它
  VAPID_PUBLIC_KEY: "BMRHmKLduCmd-SAdnn6D4_tTM4Z7z-8KX9iAAhYulx3hvuICxSBRVykHadukdeAbbJTOYgW7EZPLCFRHtYygF8o",
};
