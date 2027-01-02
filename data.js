/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// Data layer. The app only talks to `Backend`; it is Supabase in real use,
// and an in-memory mock when the test harness provides window.__mock.
(function(){
  const LS = { get(k){try{return localStorage.getItem(k)}catch(e){return null}}, set(k,v){try{localStorage.setItem(k,v)}catch(e){}} };

  // ---------------- Supabase ----------------
  function SupabaseBackend(cfg){
    // config.js 有填 API_URL 就連自己架的後端（格式跟 Supabase 一樣），沒填照舊連 Supabase
    const sb = window.supabase.createClient(cfg.API_URL, cfg.API_KEY || "meow", {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: "meow-auth" },
      realtime: { params: { eventsPerSecond: 10 } },
    });
    const B = { kind: "supabase", uid: null, coupleId: null, code: null, _ch: null,
      _h: { msg: [], state: [], members: [], presence: [], status: [], bc: [], rx: [], sg: [] } };

    // 12/12：以前只要 getSession 拿不到登入（例如伺服器剛好卡住、換新憑證失敗），就直接開一個新的匿名帳號
    // → 使用者「突然被登出、資料都不見」。現在手機裡有存過登入時：先重試換新憑證，伺服器忙就報錯讓他重新整理，
    // 不會變新帳號；只有伺服器明確說這個登入已經失效，才開新帳號（舊帳號 id 記在 meow-auth-lost，給後端接回用）。
    const authBusy = e => { if (!e) return false; const st = +e.status || 0;
      return e.name === "AuthRetryableFetchError" || st === 0 || st === 408 || st === 429 || st >= 500 || /fetch|network|timeout|Failed to/i.test(e.message || ""); };
    const storedAuth = () => { try { const j = JSON.parse(LS.get("meow-auth") || "null"); const s = j && (j.currentSession || j);
      return s && s.refresh_token && s.user && s.user.id ? s : null; } catch (e) { return null; } };
    B.init = async () => {
      const had = storedAuth();
      let session = null, lastErr = null;
      for (let i = 0; i < 4; i++) {
        const r = await sb.auth.getSession().catch(e => ({ data: { session: null }, error: e }));
        session = r && r.data && r.data.session; lastErr = r && r.error;
        if (session || !had) break;
        const rr = await sb.auth.refreshSession({ refresh_token: had.refresh_token }).catch(e => ({ data: { session: null }, error: e }));
        if (rr && rr.data && rr.data.session) { session = rr.data.session; break; }
        lastErr = (rr && rr.error) || lastErr;
        if (lastErr && !authBusy(lastErr)) break;   // 伺服器明確說失效：不用再試
        await new Promise(res => setTimeout(res, [800, 2000, 4000][i] || 4000));
        if (!storedAuth()) LS.set("meow-auth", JSON.stringify(had));   // supabase-js 清掉了就放回去再試
      }
      if (!session && had && (!lastErr || authBusy(lastErr))) throw new Error("auth_busy");
      if (!session) {
        if (had) LS.set("meow-auth-lost", JSON.stringify({ uid: had.user.id, at: Date.now() }));
        const { data, error } = await sb.auth.signInAnonymously();
        if (error) throw new Error("anon:" + error.message);
        session = data.session;
      }
      B.uid = session.user.id;
      return B.uid;
    };
    B.membership = async () => {
      const { data, error } = await sb.from("members").select("couple_id,name,cat,couples(code)").eq("user_id", B.uid).maybeSingle();
      if (error) throw error;
      if (!data) return null;
      B.coupleId = data.couple_id; B.code = data.couples && data.couples.code;
      return { couple_id: data.couple_id, code: B.code, name: data.name, cat: data.cat };
    };
    B.createCouple = async (name, cat) => {
      const { data, error } = await sb.rpc("create_couple", { p_name: name, p_cat: cat });
      if (error) throw error;
      B.coupleId = data.couple_id; B.code = data.code; return data;
    };
    B.joinCouple = async (code, name, cat) => {
      const { data, error } = await sb.rpc("join_couple", { p_code: code, p_name: name, p_cat: cat });
      if (error) throw new Error((error.message || "").includes("code_not_found") ? "code_not_found" : (error.message || "").includes("full") ? "full" : error.message);
      if (data && data.error) throw new Error(data.error);
      B.coupleId = data.couple_id; B.code = data.code; return data;
    };
    B.updateMe = async (patch) => {
      const { error } = await sb.from("members").update(Object.assign({ updated_at: new Date().toISOString() }, patch)).eq("user_id", B.uid);
      if (error) throw error;
    };
    B.members = async () => {
      let { data, error } = await sb.from("members").select("user_id,name,cat,created_at,last_read").eq("couple_id", B.coupleId).order("created_at");
      if (error && /last_read/.test(error.message || "")) ({ data, error } = await sb.from("members").select("user_id,name,cat,created_at").eq("couple_id", B.coupleId).order("created_at"));
      if (error) throw error; return data || [];
    };
    B.messages = async (limit = 80) => {
      const { data, error } = await sb.from("messages").select("*").eq("couple_id", B.coupleId).order("id", { ascending: false }).limit(limit);
      if (error) throw error; return (data || []).reverse();
    };
    B.search = async (q, limit = 120) => {   // search text in this nest's messages (newest first)
      const pat = "%" + q.replace(/[\\%_]/g, m => "\\" + m) + "%";
      const { data, error } = await sb.from("messages").select("id,sender,name,cat,body,kind,created_at").eq("couple_id", B.coupleId).in("kind", ["text","letter","greet"]).ilike("body", pat).order("id", { ascending: false }).limit(limit);
      if (error) throw error; return data || [];
    };
    B.messagesBefore = async (beforeId, limit = 80) => {   // older history, page by page
      const { data, error } = await sb.from("messages").select("*").eq("couple_id", B.coupleId).lt("id", beforeId).order("id", { ascending: false }).limit(limit);
      if (error) throw error; return (data || []).reverse();
    };
    B.send = async (body, kind, name, cat, media) => {
      const row = { couple_id: B.coupleId, sender: B.uid, body, kind: kind || "text", name, cat };
      if (media) row.media = media;
      const { data, error } = await sb.from("messages").insert(row).select().single();
      if (error) throw error; return data;
    };
    // 站長後台＋回報信箱
    const rpcOrThrow = async (fn, args) => { const { data, error } = await sb.rpc(fn, args || {}); if (error) throw error; return data; };
    B.sendFeedback = (body) => rpcOrThrow("send_feedback", { p_body: body });
    B.rpc = (fn, args) => rpcOrThrow(fn, args);   // 遊戲用（例如夾娃娃機的投幣，由伺服器處理）
    // 連結裝置：換成另一台裝置的帳號（link_poll 拿到的登入憑證）
    B.linkSession = async (t) => { const { error } = await sb.auth.setSession({ access_token: t.access_token, refresh_token: t.refresh_token }); if (error) throw error; return true; };
    // 12/22 綁定 Google（docs/google_link.md）：/auth/v1/google…，不是 RPC，用 fetch 帶自己的登入憑證
    // 回傳 JSON；401 → {error:"auth"}、5xx／連不上 → {error:"busy"}
    B.google = async (method, path, body) => {
      if (!cfg.API_URL) return { error: "off" };
      try {
        const { data } = await sb.auth.getSession(); const tok = data && data.session && data.session.access_token;
        const h = { "Content-Type": "application/json" }; if (tok) h.Authorization = "Bearer " + tok;
        const r = await fetch(cfg.API_URL.replace(/\/+$/, "") + "/auth/v1/google" + (path || ""), { method, headers: h, body: body ? JSON.stringify(body) : undefined, cache: "no-store" });
        if (r.status === 401) return { error: "auth" };
        if (r.status >= 500 || r.status === 404) return { error: r.status === 404 ? "off" : "busy" };
        return await r.json();
      } catch (e) { return { error: "busy" }; }
    };
    B.signOutLocal = async () => { try { await sb.auth.signOut({ scope: "local" }); } catch (e) {} };
    // 站長信箱附圖片／影片（12/22，後端 docs/feedback_files.md）：不是 RPC，要自己帶通行證
    const fbApi = cfg.API_URL ? cfg.API_URL.replace(/\/+$/, "") : "";
    const fbTok = async () => { try { const { data } = await sb.auth.getSession(); return (data && data.session && data.session.access_token) || ""; } catch (e) { return ""; } };
    B.fbFileStatus = async () => {
      if (!fbApi) return { on: false };
      try { const t = await fbTok(); const r = await fetch(fbApi + "/feedback/v1/status", { headers: t ? { Authorization: "Bearer " + t } : {}, cache: "no-store" });
        if (!r.ok) return { on: false }; const j = await r.json(); return j && typeof j === "object" ? j : { on: false }; } catch (e) { return { on: false }; }
    };
    // 回傳 { done: Promise<{ok,id,kind}|{error}>, abort() }；onProg(0~1)
    B.fbFileUpload = (blob, onProg) => {
      const x = new XMLHttpRequest(); let aborted = false;
      const done = (async () => { const t = await fbTok(); if (aborted) return { error: "abort" };
        return await new Promise(res => {
          x.open("POST", fbApi + "/feedback/v1/file"); if (t) x.setRequestHeader("Authorization", "Bearer " + t);
          x.setRequestHeader("Content-Type", blob.type || "application/octet-stream");
          x.upload.onprogress = e => { if (e.lengthComputable && onProg) onProg(e.loaded / e.total); };
          x.onload = () => { if (x.status === 401) return res({ error: "auth" }); if (x.status === 413) return res({ error: "too_big" }); if (x.status >= 500) return res({ error: "busy" });
            try { res(JSON.parse(x.responseText)); } catch (e) { res({ error: "busy" }); } };
          x.onerror = () => res({ error: "busy" }); x.onabort = () => res({ error: "abort" });
          x.send(blob); }); })();
      return { done, abort: () => { aborted = true; try { x.abort(); } catch (e) {} } };
    };
    B.fbFileUrls = async (ids) => {
      if (!fbApi || !ids.length) return {};
      try { const t = await fbTok(); const r = await fetch(fbApi + "/feedback/v1/urls", { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, t ? { Authorization: "Bearer " + t } : {}), body: JSON.stringify({ ids: ids.slice(0, 200) }), cache: "no-store" });
        if (!r.ok) return null; const j = await r.json(); const o = {}; Object.entries((j && j.urls) || {}).forEach(([k, v]) => { if (typeof v === "string" && v.startsWith("/")) o[k] = fbApi + v; }); return o; } catch (e) { return null; }
    };
    // 聊天室傳圖片／語音（12/22，後端 docs/chat_files.md）
    B.chatFileStatus = async () => {
      if (!fbApi) return { on: false };
      try { const t = await fbTok(); const r = await fetch(fbApi + "/chat/v1/status", { headers: t ? { Authorization: "Bearer " + t } : {}, cache: "no-store" });
        if (!r.ok) return { on: false }; const j = await r.json(); return j && typeof j === "object" ? j : { on: false }; } catch (e) { return { on: false }; }
    };
    B.chatFileUpload = async (blob, kind) => {
      if (!fbApi) return { error: "off" };
      try { const t = await fbTok(); const h = { "Content-Type": blob.type || "application/octet-stream" }; if (t) h.Authorization = "Bearer " + t;
        const r = await fetch(fbApi + "/chat/v1/file?kind=" + encodeURIComponent(kind), { method: "POST", headers: h, body: blob });
        if (r.status === 401) return { error: "auth" }; if (r.status === 413) return { error: "too_big" }; if (r.status >= 500) return { error: "busy" };
        return await r.json(); } catch (e) { return { error: "busy" }; }
    };
    B.chatFileUrls = async (ids) => {
      if (!fbApi || !ids.length) return {};
      try { const t = await fbTok(); const r = await fetch(fbApi + "/chat/v1/urls", { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, t ? { Authorization: "Bearer " + t } : {}), body: JSON.stringify({ ids: ids.slice(0, 200) }), cache: "no-store" });
        if (!r.ok) return null; const j = await r.json(); const o = {}; Object.entries((j && j.urls) || {}).forEach(([k, v]) => { if (typeof v === "string" && v.startsWith("/")) o[k] = fbApi + v; }); return o; } catch (e) { return null; }
    };
    B.feedbackSendFiles = (id, body, files) => rpcOrThrow("feedback_send_files", { p_id: id == null ? null : id, p_body: body || "", p_files: files });
    B.adminReplyFiles = (id, body, files) => rpcOrThrow("admin_reply_files", { p_id: id, p_body: body || "", p_files: files });
    B.isOwner = async () => { try { return !!(await rpcOrThrow("is_site_owner")); } catch (e) { return false; } };
    B.adminRole = async () => { try { return (await rpcOrThrow("my_admin_role")) || "boss"; } catch (e) { return "boss"; } };
    B.adminStats = () => rpcOrThrow("admin_stats");
    B.adminFeedback = (all) => rpcOrThrow("admin_feedback", { p_all: !!all });
    B.adminFeedbackWip = (id, on) => rpcOrThrow("admin_feedback_wip", { p_id: id, p_on: !!on });
    B.adminFeedbackSet = (id, done, del) => rpcOrThrow("admin_feedback_set", { p_id: id, p_done: !!done, p_delete: !!del });
    B.adminReply = (id, body) => rpcOrThrow("admin_reply", { p_id: id, p_body: body });
    B.adminUsers = () => rpcOrThrow("admin_users");
    B.touchSeen = () => rpcOrThrow("touch_seen");
    B.adminOnline = () => rpcOrThrow("admin_online");   // 記錄「最後上線時間」（後台統計用）
    B.adminDeleteNest = (id) => rpcOrThrow("admin_delete_couple", { p_id: id });
    B.adminRemoveMember = (uid) => rpcOrThrow("admin_remove_member", { p_uid: uid });
    B.unsend = (id) => rpcOrThrow("unsend_message", { p_id: id });
    B.myFeedback = () => rpcOrThrow("my_feedback");
    B.feedbackFollowup = (id, body) => rpcOrThrow("feedback_followup", { p_id: id, p_body: body });
    B.msgReact = (id, r) => rpcOrThrow("msg_react", { p_msg: id, p_r: r || null });
    B.msgReacts = (ids) => rpcOrThrow("msg_reacts", { p_ids: ids });
    B.fbReact = (id, i, r) => rpcOrThrow("feedback_react", { p_id: id, p_i: i, p_r: r || null });
    B.adminFbReact = (id, i, r) => rpcOrThrow("admin_feedback_react", { p_id: id, p_i: i, p_r: r || null });
    B.myFeedbackUnread = async () => { try { return (await rpcOrThrow("my_feedback_unread")) || 0; } catch (e) { return 0; } };
    B.myFeedbackSeen = async () => { try { await rpcOrThrow("my_feedback_seen"); } catch (e) {} };
    B.touch = async () => { try { await sb.rpc("touch_me"); } catch (e) {} };
    // 刪除整個小窩（兩個人的聊天、遊戲紀錄、記事全部刪掉，救不回來）
    B.deleteNest = async () => {
      const { error } = await sb.rpc("delete_my_couple");
      if (error) { if (/delete_my_couple|function/i.test(error.message || "")) throw new Error("NEED_SQL"); throw error; }
      try { await sb.auth.signOut(); } catch (e) {}
    };
    // 家人模式：自己離開這個家（其他人的資料留著）
    B.leaveNest = async () => {
      const { error } = await sb.rpc("leave_couple");
      if (error) { if (/leave_couple|function/i.test(error.message || "")) throw new Error("NEED_SQL"); throw error; }
      try { await sb.auth.signOut(); } catch (e) {}
    };
    B.uploadImage = async (blob) => {
      const ext = blob.type === "image/gif" ? "gif" : blob.type === "image/png" ? "png" : "jpg";
      const path = `${B.coupleId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await sb.storage.from("photos").upload(path, blob, { contentType: blob.type || "image/jpeg", upsert: false });
      if (error) throw error; return path;
    };
    B.imageUrl = async (path) => {
      const { data, error } = await sb.storage.from("photos").createSignedUrl(path, 60 * 60 * 24 * 7);
      if (error) throw error; return data.signedUrl;
    };
    B.imageUrls = async (paths) => {
      if (!paths.length) return {};
      const { data, error } = await sb.storage.from("photos").createSignedUrls(paths, 60 * 60 * 24 * 7);
      if (error) throw error; const out = {}; (data || []).forEach(d => { if (d.signedUrl && !d.error) out[d.path] = d.signedUrl; }); return out;
    };
    B.uploadVoice = async (blob) => {
      const type = (blob.type || "audio/webm").split(";")[0];
      const ext = type === "audio/mp4" ? "m4a" : type === "audio/ogg" ? "ogg" : type === "audio/aac" ? "aac" : "webm";
      const path = `${B.coupleId}/v/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await sb.storage.from("photos").upload(path, blob, { contentType: type, upsert: false, cacheControl: "604800" });
      if (error) { if (/mime|type|not supported|invalid/i.test(error.message || "")) throw new Error("NEED_SQL_VOICE"); throw error; }
      return path;
    };
    B.uploadThumb = async (path, blob) => {
      const { error } = await sb.storage.from("photos").upload(path, blob, { contentType: "image/jpeg", upsert: true, cacheControl: "604800" });
      if (error) throw error; return path;
    };
    B.listVoices = async () => {
      const out = [];
      for (let off = 0; ; off += 1000) {
        const { data, error } = await sb.storage.from("photos").list(B.coupleId + "/v", { limit: 1000, offset: off });
        if (error) throw error;
        for (const f of data || []) if (f.name && f.metadata) out.push({ path: B.coupleId + "/v/" + f.name, name: f.name, size: f.metadata.size || 0 });
        if (!data || data.length < 1000) break;
      }
      return out;
    };
    B.removeFiles = async (paths) => {
      if (!paths.length) return 0;
      const { data, error } = await sb.storage.from("photos").remove(paths);
      if (error) throw error; return (data || []).length;
    };
    B.siteNotice = async () => { const { data, error } = await sb.from("site_notice").select("is_on,txt,lite,updated_at").eq("id", 1).maybeSingle(); if (error) throw error; return data; };
    B.siteUsage = async () => {
      const { data, error } = await sb.rpc("site_usage");
      if (error || !data) return null; return data;
    };
    // couples.quota_mb 從來沒有加進資料庫，以前每次都問 → 資料庫一直記錯誤日誌（吃日誌額度）。現在直接用預設值。
    B.quotaMB = async () => null;
    B.images = async () => {
      const { data, error } = await sb.from("messages").select("id,sender,name,cat,media,created_at").eq("couple_id", B.coupleId).eq("kind", "image").order("id", { ascending: false }).limit(5000);
      if (error) throw error; return data || [];
    };
    B.photoUsage = async () => {
      let bytes = 0, count = 0, offset = 0;
      for (;;) {
        const { data, error } = await sb.storage.from("photos").list(B.coupleId, { limit: 1000, offset });
        if (error) throw error;
        for (const f of data || []) { if (f.metadata && f.metadata.size) { bytes += f.metadata.size; if (!/_t\.jpg$/.test(f.name)) count++; } }
        if (!data || data.length < 1000) break; offset += 1000;
      }
      for (let off = 0; ; off += 1000) { // voice messages live in <couple>/v/
        const { data, error } = await sb.storage.from("photos").list(B.coupleId + "/v", { limit: 1000, offset: off });
        if (error) break;
        for (const f of data || []) if (f.metadata && f.metadata.size) bytes += f.metadata.size;
        if (!data || data.length < 1000) break;
      }
      return { bytes, count };
    };
    B.deletePhotos = async (rows) => {
      const paths = []; rows.forEach(r => { if (r.media) { paths.push(r.media); paths.push(r.media.replace(/\.\w+$/, "_t.jpg")); } });
      const { data, error } = await sb.storage.from("photos").remove(paths);
      if (error) throw error;
      if (!(data || []).length) throw new Error("NEED_SQL");
      const r = await sb.rpc("delete_photos", { ids: rows.map(x => x.id) });
      if (r.error) { if (/delete_photos|function/i.test(r.error.message || "")) throw new Error("NEED_SQL"); throw r.error; }
      return r.data;
    };
    // 家人模式觀戰：小窩裡最近有在動的對戰（例如 gomoku:aaaa-bbbb）
    B.liveGames = async (games, mins) => {
      const since = new Date(Date.now() - mins * 60000).toISOString();
      const { data, error } = await sb.from("game_state").select("game,updated_at,win:state->win").eq("couple_id", B.coupleId).gt("updated_at", since).or(games.map(g => `game.like.${g}:*`).join(","));
      if (error) throw error; return data || [];
    };
    // 首頁「換你了」：一次問幾個輪流玩的遊戲輪到誰（只拿要看的欄位，不拿整份存檔）
    B.turnGames = async (keys, days) => {
      const since = new Date(Date.now() - days * 864e5).toISOString(), F = ["turn","win","p","b","w","phase","ready","shots","ans","round","u","cur"];
      const { data, error } = await sb.from("game_state").select("game,updated_at," + F.map(f => `${f}:state->${f}`).join(",")).eq("couple_id", B.coupleId).gt("updated_at", since).in("game", keys);
      if (error) throw error; return data || [];
    };
    B.getState = async (game) => {
      const { data, error } = await sb.from("game_state").select("version,state").eq("couple_id", B.coupleId).eq("game", game).maybeSingle();
      if (error) throw error; return data;
    };
    B.casState = async (game, version, state) => {
      const { data, error } = await sb.rpc("cas_state", { p_game: game, p_version: version, p_state: state });
      if (error) throw error; return data; // new version or null on conflict
    };
    // 記事本提醒（需要 update_9_memo.sql）。回傳 true = 已排好準時推播
    B.memoSet = async (noteId, body, dueIso, toUids) => {
      const d = await sb.from("memo_alarms").delete().eq("note_id", noteId).eq("fired", false);
      if (d.error) return false;
      if (!dueIso || !toUids.length) return true;
      const { error } = await sb.from("memo_alarms").insert(toUids.map(u => ({ couple_id: B.coupleId, note_id: noteId, body: String(body).slice(0, 300), due_at: dueIso, to_uid: u })));
      return !error;
    };
    B.savePush = async (sub) => {
      const { error } = await sb.from("push_subs").upsert({ endpoint: sub.endpoint, sub, user_id: B.uid, couple_id: B.coupleId }, { onConflict: "endpoint" });
      if (error) throw error;
    };
    // 關掉通知：把這支手機的訂閱從伺服器刪掉（失敗也沒關係，手機那邊已經退訂了）
    B.delPush = async (endpoint) => { try { await sb.from("push_subs").delete().eq("endpoint", endpoint); } catch (e) {} };
    // 即時頻道用「私人頻道」：只有這個小窩的人能加入（資料庫的 realtime 規則會檢查，更新 23）
    // 資料庫還沒更新時私人頻道會失敗，就先退回一般頻道，不會斷線
    B._rtPrivate = true;
    // 資料庫有沒有跑過更新 95（有的話用「資料庫主動廣播」，沒有就照舊 postgres_changes）。問一次就記住；問不到（伺服器卡）下次連線再問
    B._rtDb = undefined;
    B.rtDbCheck = async () => {
      if (B._rtDb !== undefined) return B._rtDb;
      try { const { data, error } = await sb.rpc("rt_db_ver"); if (!error) B._rtDb = (data || 0) >= 1;
        else if (/rt_db_ver|function|schema cache|PGRST202/i.test(error.message || error.code || "")) B._rtDb = false; } catch (e) {}
      return !!B._rtDb;
    };
    B.connect = async () => {
      if (B._ch) { sb.removeChannel(B._ch); B._ch = null; }
      const gen = B._gen = (B._gen || 0) + 1;
      if (B._rtPrivate) { try { const { data } = await sb.auth.getSession(); if (data && data.session) sb.realtime.setAuth(data.session.access_token); } catch (e) {} }
      if (gen !== B._gen) return;   // 等待期間又重新連線了，用新的那次就好
      const priv = B._rtPrivate;
      const f = `couple_id=eq.${B.coupleId}`;
      await B.rtDbCheck(); if (gen !== B._gen) return;
      const ch = sb.channel("couple-" + B.coupleId, { config: { private: priv, presence: { key: B.uid } } });
      if (B._rtDb) {
        // 更新 95：資料庫有變動時自己往這個頻道廣播（event "db"），不用再請資料庫幫每支手機盯著表格
        ch.on("broadcast", { event: "db" }, m => { const p = m && m.payload; if (!p) return;
          if (p.t === "msg" && p.r) B._h.msg.forEach(h => h(p.r));
          else if (p.t === "st" && p.g) {
            if (p.s !== undefined) B._h.state.forEach(h => h(p.g, p.v, p.s));
            else B.getState(p.g).then(d => { if (d) B._h.state.forEach(h => h(p.g, d.version, d.state)); }).catch(() => {});   // 更新 96：存檔太大只說第幾版，自己讀
          }
          else if (p.t === "mem") B._h.members.forEach(h => h());
          else if (p.t === "rx" && p.m) B._h.rx.forEach(h => h(p));
          else if (p.t === "sg" && p.g) B._h.sg.forEach(h => h(p)); });   // 12/23 秘密遊戲（update_131）：只說有更新，內容自己用 RPC 拿
      } else {
        ch.on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: f }, p => B._h.msg.forEach(h => h(p.new)));
        ch.on("postgres_changes", { event: "*", schema: "public", table: "game_state", filter: f }, p => { const r = p.new; if (r && r.game) B._h.state.forEach(h => h(r.game, r.version, r.state)); });
        ch.on("postgres_changes", { event: "*", schema: "public", table: "members", filter: f }, () => B._h.members.forEach(h => h()));
      }
      ch.on("broadcast", { event: "g" }, m => { const p = m && m.payload; if (p) B._h.bc.forEach(h => h(p)); });   // fast game sync (not stored)
      ch.on("presence", { event: "sync" }, () => {
        const st = ch.presenceState(); const list = [];
        for (const k in st) { const m = st[k][0]; if (m) list.push(Object.assign({ uid: k }, m)); }
        B._h.presence.forEach(h => h(list));
      });
      let ok = false;
      ch.subscribe(status => {
        if (status === "SUBSCRIBED") { ok = true; B._rtBack = 0; }
        // 連不上或斷掉：等一下再連，越等越久（最多 60 秒，加一點隨機，避免大家同時重連把伺服器塞爆）
        // 專案只允許私人頻道，所以不再退回一般頻道（以前會退回 → 被拒絕 → 再試，伺服器慢的時候一直循環）
        if ((status === "CHANNEL_ERROR" || status === "TIMED_OUT" || (ok && status === "CLOSED")) && B._ch === ch) {
          B._rtBack = Math.min(60000, (B._rtBack || 1500) * 2); clearTimeout(B._rtRetry);
          B._rtRetry = setTimeout(() => { if (B._ch === ch) B.connect(); }, B._rtBack * (0.7 + Math.random() * 0.6)); }
        B._h.status.forEach(h => h(status)); if (status === "SUBSCRIBED" && B._meta) ch.track(B._meta);
      });
      B._ch = ch;
    };
    // 跟其他小窩的朋友開房間：另外一條只有房間裡的人能進的即時頻道（更新 40）
    B.partyConnect = async (id, h) => {
      B.partyClose();
      try { const { data } = await sb.auth.getSession(); if (data && data.session) sb.realtime.setAuth(data.session.access_token); } catch (e) {}
      await B.rtDbCheck();
      const ch = sb.channel("party-" + id, { config: { private: true, presence: { key: B.uid } } });
      if (B._rtDb) {
        ch.on("broadcast", { event: "db" }, m => { const p = m && m.payload; if (!p) return;
          if (p.t === "st") { if (p.s !== undefined) h.state(p.v, p.s); else h.members(); } else if (p.t === "mem") h.members();
          else if (p.t === "sg" && p.g) B._h.sg.forEach(f => f(Object.assign({ room: id }, p))); });
      } else {
        ch.on("postgres_changes", { event: "UPDATE", schema: "public", table: "party_rooms", filter: `id=eq.${id}` }, p => { const r = p.new; if (r) h.state(r.version, r.state); });
        ch.on("postgres_changes", { event: "*", schema: "public", table: "party_members", filter: `room_id=eq.${id}` }, () => h.members());
      }
      ch.on("broadcast", { event: "g" }, m => { if (m && m.payload) h.bc(m.payload); });
      ch.on("presence", { event: "sync" }, () => { const st = ch.presenceState(); h.presence(Object.keys(st)); });
      let retry = 0;
      ch.subscribe(status => {
        if (B._pch !== ch) return;
        if (status === "SUBSCRIBED") { B._pBack = 0; ch.track({ at: Date.now() }).catch(() => {}); h.status(true); }
        // 斷掉：等一下再連（記在 B._pBack，重連後才會越等越久，最多 30 秒；同一條頻道只排一次）
        if ((status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") && !retry) { h.status(false); B._pBack = Math.min(30000, (B._pBack || 1000) * 2);
          retry = setTimeout(() => { if (B._pch === ch) B.partyConnect(id, h); }, B._pBack * (0.7 + Math.random() * 0.6)); }
      });
      B._pch = ch;
    };
    B.partyClose = () => { if (B._pch) { const c = B._pch; B._pch = null; try { sb.removeChannel(c); } catch (e) {} } };
    B.partyBcast = (payload) => { try { if (B._pch) B._pch.send({ type: "broadcast", event: "g", payload }); } catch (e) {} };
    // 全站頻道 meow-lobby：「有喵友在等配對」（更新 75）。只能收聽，只有伺服器能發。
    // 資料庫還沒更新 75 時會一直被拒絕，試 3 次就放棄，不會一直重連。
    B.lobbyConnect = (h) => {
      B._lobH = h; if (B._lch) return; let tries = 0;
      const go = async () => {
        try { const { data } = await sb.auth.getSession(); if (data && data.session) sb.realtime.setAuth(data.session.access_token); } catch (e) {}
        const ch = sb.channel("meow-lobby", { config: { private: true } });
        ch.on("broadcast", { event: "w" }, m => { if (m && m.payload && B._lobH) B._lobH("w", m.payload); });
        ch.on("broadcast", { event: "x" }, m => { if (m && m.payload && B._lobH) B._lobH("x", m.payload); });
        let ok = false;
        ch.subscribe(st => {
          if (B._lch !== ch) return;
          if (st === "SUBSCRIBED") { ok = true; tries = 0; return; }
          if (st !== "CHANNEL_ERROR" && st !== "TIMED_OUT" && st !== "CLOSED") return;
          B._lch = null; try { sb.removeChannel(ch); } catch (e) {}
          if (!ok && ++tries > 3) return;
          B._lch = 1; setTimeout(go, Math.min(60000, 2000 * Math.pow(2, tries)));
        });
        B._lch = ch;
      };
      B._lch = 1; go();
    };
    B.track = (meta) => { B._meta = meta; if (B._ch) B._ch.track(meta).catch(() => {}); };
    B.bcast = (payload) => { try { if (B._ch) B._ch.send({ type: "broadcast", event: "g", payload }); } catch (e) {} };
    B.on = (what, h) => { B._h[what].push(h); };
    B.reconnect = () => { if (B.coupleId) B.connect(); };
    // 省即時訊息額度：App 放在背景一段時間就先斷開小窩頻道和全站頻道（推播通知不受影響），回來再接上
    B.sleep = () => {
      B._gen = (B._gen || 0) + 1; clearTimeout(B._rtRetry);
      if (B._ch) { const c = B._ch; B._ch = null; try { sb.removeChannel(c); } catch (e) {} }
      if (B._lch && B._lch !== 1) { const c = B._lch; B._lch = null; try { sb.removeChannel(c); } catch (e) {} }
      B._slept = true;
    };
    B.wake = () => { if (!B._slept) return false; B._slept = false; if (B.coupleId) B.connect(); if (B._lobH && !B._lch) B.lobbyConnect(B._lobH); return true; };
    // 登入憑證更新時，即時頻道也要換新的（不然大約一小時後私人頻道會被斷掉）
    try { sb.auth.onAuthStateChange((ev, session) => { if (session && (ev === "TOKEN_REFRESHED" || ev === "SIGNED_IN")) { try { sb.realtime.setAuth(session.access_token); } catch (e) {} } }); } catch (e) {}
    return B;
  }

  // ---------------- Mock (tests only) ----------------
  function MockBackend(){
    const call = (op, args) => window.__mock(op, args || {});
    const B = { kind: "mock", uid: null, coupleId: null, code: null, _h: { msg: [], state: [], members: [], presence: [], status: [], bc: [], rx: [], sg: [] } };
    window.__mockEvent = (ev) => {
      if (ev.coupleId !== B.coupleId) return;
      if (ev.t === "msg") B._h.msg.forEach(h => h(ev.row));
      if (ev.t === "state") B._h.state.forEach(h => h(ev.game, ev.version, ev.state));
      if (ev.t === "members") B._h.members.forEach(h => h());
      if (ev.t === "presence") B._h.presence.forEach(h => h(ev.list));
      if (ev.t === "bc" && ev.from !== B.uid) B._h.bc.forEach(h => h(ev.payload));
      if (ev.t === "rx") B._h.rx.forEach(h => h(ev));
      if (ev.t === "sg") B._h.sg.forEach(h => h(ev));
    };
    B.bcast = (payload) => { call("bc", { cid: B.coupleId, uid: B.uid, payload }); };
    B.lobbyConnect = (h) => { window.__lobby = h; };   // 測試：用 window.__lobby("w", {...}) 假裝伺服器發飄屏
    B.init = async () => { let id = LS.get("mock_uid"); if (!id) { id = "u" + Math.random().toString(36).slice(2, 8); LS.set("mock_uid", id); } B.uid = id; await call("hello", { uid: id }); return id; };
    B.membership = async () => { const m = await call("membership", { uid: B.uid }); if (m) { B.coupleId = m.couple_id; B.code = m.code; } return m; };
    B.createCouple = async (name, cat) => { const d = await call("create", { uid: B.uid, name, cat }); B.coupleId = d.couple_id; B.code = d.code; return d; };
    B.joinCouple = async (code, name, cat) => { const d = await call("join", { uid: B.uid, code, name, cat }); if (d.error) throw new Error(d.error); B.coupleId = d.couple_id; B.code = d.code; return d; };
    B.updateMe = async (patch) => call("update", { uid: B.uid, patch });
    B.members = async () => call("members", { cid: B.coupleId });
    B.messages = async (limit = 80) => (await call("messages", { cid: B.coupleId })).slice(-limit);
    B.messagesBefore = async (beforeId, limit = 80) => (await call("messages", { cid: B.coupleId })).filter(m => m.id < beforeId).slice(-limit);
    B.search = async (q, limit = 120) => (await call("messages", { cid: B.coupleId })).filter(m => ["text","letter","greet"].includes(m.kind) && (m.body||"").toLowerCase().includes(q.toLowerCase())).reverse().slice(0, limit);
    B.send = async (body, kind, name, cat, media) => call("send", { cid: B.coupleId, uid: B.uid, body, kind: kind || "text", name, cat, media: media || null });
    B.uploadImage = async (blob) => { const dataUrl = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); }); return call("upload", { cid: B.coupleId, dataUrl }); };
    B.imageUrl = async (path) => call("url", { path });
    B.imageUrls = async (paths) => { const out = {}; for (const p of paths) { const u = await call("url", { path: p }); if (u) out[p] = u; } return out; };
    B.uploadThumb = async (path, blob) => { const dataUrl = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); }); return call("upload", { cid: B.coupleId, dataUrl, path }); };
    B.images = async () => call("images", { cid: B.coupleId });
    B.quotaMB = async () => (window.__quotaMB || null);
    B.siteUsage = async () => (window.__site || null);
    B.siteNotice = async () => (window.__siteNotice || call("siteNotice", {}).catch(() => null));
    B.listVoices = async () => call("listv", { cid: B.coupleId });
    B.removeFiles = async (paths) => call("rmfiles", { paths });
    B.uploadVoice = async (blob) => { const dataUrl = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); }); return call("upload", { cid: B.coupleId, dataUrl, path: B.coupleId + "/v/" + Date.now() + ".webm" }); };
    B.photoUsage = async () => call("usage", { cid: B.coupleId });
    B.sendFeedback = async (body) => call("feedback", { body });
    B.rpc = async (fn, args) => call("rpc", { fn, args });
    B.linkSession = async (t) => { LS.set("mock_uid", t.access_token); return true; };
    B.google = async (method, path, body) => call("google", { m: method, p: path || "", b: body || null, uid: B.uid });
    B.signOutLocal = async () => { try { localStorage.removeItem("mock_uid"); } catch (e) {} };
    B.fbFileStatus = async () => call("fbFiles", { op: "status" });
    B.fbFileUpload = (blob, onProg) => { let ab = false;
      const done = (async () => { for (let i = 1; i <= 5; i++) { await new Promise(r => setTimeout(r, 120)); if (ab) return { error: "abort" }; onProg && onProg(i / 5); }
        const data = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); });
        return call("fbFiles", { op: "up", data, type: blob.type, size: blob.size }); })();
      return { done, abort: () => { ab = true; } }; };
    B.fbFileUrls = async (ids) => call("fbFiles", { op: "urls", ids });
    B.chatFileStatus = async () => call("chatFiles", { op: "status" });
    B.chatFileUpload = async (blob, kind) => { const data = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); }); return call("chatFiles", { op: "up", data, type: blob.type, size: blob.size, kind }); };
    B.chatFileUrls = async (ids) => call("chatFiles", { op: "urls", ids });
    B.feedbackSendFiles = async (id, body, files) => { const r = await call("fbSendFiles", { id, body, files }); if (r && r.error) throw new Error(r.error); return r; };
    B.adminReplyFiles = async (id, body, files) => { const r = await call("adminReplyFiles", { id, body, files }); if (r && r.error) throw new Error(r.error); return r; };
    B.isOwner = async () => !!window.__owner;
    B.adminRole = async () => window.__adminRole || "boss";
    B.adminStats = async () => call("adminStats");
    B.adminFeedback = async (all) => call("adminFeedback", { all });
    B.adminFeedbackWip = async (id, on) => call("adminFeedbackWip", { id, on });
    B.adminFeedbackSet = async (id, done, del) => call("adminFeedbackSet", { id, done, del });
    B.adminReply = async (id, body) => call("adminReply", { id, body });
    B.adminUsers = async () => call("adminUsers");
    B.touchSeen = async () => call("touchSeen");
    B.adminOnline = async () => call("adminOnline");
    B.adminDeleteNest = async (id) => call("adminDelNest", { id });
    B.adminRemoveMember = async (uid) => call("adminRmMember", { uid });
    B.unsend = async (id) => call("unsend", { id });
    B.myFeedback = async () => call("myFeedback");
    B.feedbackFollowup = async (id, body) => call("fbFollow", { id, body });
    B.msgReact = async (id, r) => call("msgReact", { cid: B.coupleId, uid: B.uid, id, r });
    B.msgReacts = async (ids) => call("msgReacts", { cid: B.coupleId, ids });
    B.fbReact = async (id, i, r) => call("fbReact", { id, i, r });
    B.adminFbReact = async (id, i, r) => call("adminFbReact", { id, i, r });
    B.myFeedbackUnread = async () => (await call("fbUnread")) || 0;
    B.myFeedbackSeen = async () => call("fbSeen");
    B.touch = async () => {};
    B.deleteNest = async () => call("delnest", { cid: B.coupleId });
    B.leaveNest = async () => call("leavenest", { cid: B.coupleId, uid: B.uid });
    B.deletePhotos = async (rows) => call("delphotos", { cid: B.coupleId, ids: rows.map(r => r.id) });
    B.getState = async (game) => call("get", { cid: B.coupleId, game });
    B.turnGames = async (keys) => { const o = []; for(const k of keys){ const r = await B.getState(k); if(r && r.state) o.push(Object.assign({}, r.state, { game: k, updated_at: new Date().toISOString() })); } return o; };
    B.liveGames = async (games, mins) => call("live", { cid: B.coupleId, games, mins });
    B.casState = async (game, version, state) => call("cas", { cid: B.coupleId, game, version, state });
    B.savePush = async () => {};
    B.memoSet = async (noteId, body, dueIso, toUids) => { try{ return await call("memo", { cid: B.coupleId, noteId, body, dueIso, toUids }); }catch(e){ return true; } };
    B.connect = () => { B._h.status.forEach(h => h("SUBSCRIBED")); if (B._meta) call("track", { cid: B.coupleId, uid: B.uid, meta: B._meta }); };
    B.track = (meta) => { B._meta = meta; if (B.coupleId) call("track", { cid: B.coupleId, uid: B.uid, meta }); };
    B.on = (what, h) => { B._h[what].push(h); };
    B.reconnect = () => B.connect();
    B.sleep = () => { B._slept = true; }; B.wake = () => { if (!B._slept) return false; B._slept = false; B.connect(); return true; };
    // 房間（測試用）：事件由測試程式轉送
    B.partyConnect = (id, h) => { B._party = { id, h }; call("pconn", { id, uid: B.uid }); setTimeout(() => h.status(true), 0); };
    B.partyClose = () => { if (B._party) call("pclose", { id: B._party.id, uid: B.uid }); B._party = null; };
    B.partyBcast = (payload) => { if (B._party) call("pbc", { id: B._party.id, uid: B.uid, payload }); };
    window.__partyEvent = (ev) => { const P = B._party; if (!P || ev.id !== P.id) return;
      if (ev.t === "state") P.h.state(ev.version, ev.state); if (ev.t === "members") P.h.members(); if (ev.t === "presence") P.h.presence(ev.list); if (ev.t === "bc" && ev.from !== B.uid) P.h.bc(ev.payload); if (ev.t === "sg") B._h.sg.forEach(h => h(Object.assign({ room: P.id }, ev))); };
    return B;
  }

  // 12/24 多語言：從伺服器拿到的暱稱、名字記下來，翻譯時不要動（站長：暱稱永遠照原本的字）
  function keepNames(B){
    const K = window.I18N && I18N.keepIn; if (!K) return B;
    const wrap = k => { const f = B[k]; if (typeof f !== "function") return;
      B[k] = async function(){ const r = await f.apply(this, arguments); try{ K(r); }catch(e){} return r; }; };
    ["rpc","members","messages","getState","liveGames","partyMine","partyMembers","adminFeedback","myFeedback"].forEach(wrap);
    const on = B.on; if (typeof on === "function") B.on = (what, h) => on(what, function(){ try{ for (const a of arguments) K(a); }catch(e){} return h.apply(this, arguments); });
    return B;
  }
  window.makeBackend = function(cfg){
    if (window.__mock) return keepNames(MockBackend());
    return keepNames(SupabaseBackend(cfg));
  };
})();
