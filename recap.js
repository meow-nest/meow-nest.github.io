/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ */
// 年度回顧「我們的 2026」（12/31）：全部在這支手機上算，不上傳；圖卡只有數字，不放聊天內容
// app.js 呼叫 Recap.open(api)：api 給 B、me、members、mode…（看 app.js「年度回顧」那段）
(function(){
  const YEAR = 2026, Y0 = new Date("2026-01-01T00:00:00+08:00").getTime(), Y1 = new Date("2027-01-01T00:00:00+08:00").getTime();
  const PAGE = 500, MAXP = 240;   // 一次問 500 則、最多 12 萬則
  const SKIP = { memo:1, ping:1, pin:1, call:1, watch:1, game:1, truce:1, makeup:1, status:1, album:1, poll:1 };
  const PAIR = { couple:"一對", bestie:"閨蜜", bro:"兄弟", family:"一家人", solo:"我和我的貓" };
  const WE = { couple:"你們", bestie:"你們", bro:"你們", family:"你們家", solo:"你" };
  let A = null, R = null;   // A＝app 給的東西、R＝算出來的數字
  // 翻譯：字典在 recap_i18n.js（RECAP_I18N.en／ja／ko／yue），{x} 是數字或名字；名字、口頭禪不翻。
  // 日文韓文沒有的句子用英文，廣東話沒有的照繁體，簡體直接繁轉簡。整個回顧畫面加 data-noi18n，網站的自動翻譯不會再動。
  const LG = () => (window.I18N && window.I18N.lang) || "zh";
  function tt(s, p){ const l = LG(), D = window.RECAP_I18N || {}; let t = s;
    if(l === "zhs"){ try{ t = window.I18N.t2s(s); }catch(e){} }
    else if(l !== "zh"){ const d = D[l] || {}, e = D.en || {}; t = d[s] != null ? d[s] : l === "yue" ? s : e[s] != null ? e[s] : s; }
    return p ? t.replace(/\{(\w+)\}/g, (m, k) => k in p ? p[k] : m) : t; }

  // ---------- 算數字 ----------
  async function fetchAll(prog){
    const B = A.B, out = []; let batch = await B.messages(PAGE), n = 0;
    while(batch && batch.length){
      batch.sort((a, b) => a.id - b.id); let stop = false;
      for(let i = batch.length - 1; i >= 0; i--){ const m = batch[i], t = new Date(m.created_at).getTime(); if(t >= Y1) continue; if(t < Y0){ stop = true; break; } out.push(m); }
      prog(out.length);
      if(stop || batch.length < PAGE || ++n >= MAXP) break;
      await new Promise(r => setTimeout(r, 120));
      batch = await B.messagesBefore(batch[0].id, PAGE);
    }
    return out;
  }
  const kOf = t => { const d = new Date(t + 8 * 3600e3); return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); };   // 台灣日期 20261231
  const hOf = t => new Date(t + 8 * 3600e3).getUTCHours();
  function longestStreak(){
    const st = A.daily; if(!st || !st.days || A.solo) return 0;
    const ks = Object.keys(st.days).filter(k => /^2026-\d+-\d+$/.test(k) && (A.dayDone(st, k, "m") || A.dayDone(st, k, "n")))
      .map(k => { const [y, m, d] = k.split("-").map(Number); return Date.UTC(y, m - 1, d) / 864e5; }).sort((a, b) => a - b);
    let best = 0, cur = 0, prev = -9;
    ks.forEach(d => { cur = d === prev + 1 ? cur + 1 : 1; prev = d; if(cur > best) best = cur; });
    return best;
  }
  function compute(rows){
    const ids = new Set(A.members.map(m => m.user_id));
    const r = { total:0, per:{}, day:{}, mon:Array(12).fill(0), hr:Array(24).fill(0), night:0, k:{ sticker:0, poke:0, letter:0, greet:0, image:0, voice:0 }, first:0 };
    rows.forEach(m => { if(SKIP[m.kind] || (m.sender && !ids.has(m.sender) && A.members.length)) return;
      const t = new Date(m.created_at).getTime(); if(!(t >= Y0 && t < Y1)) return;
      r.total++; r.per[m.sender] = (r.per[m.sender] || 0) + 1;
      const k = kOf(t); r.day[k] = (r.day[k] || 0) + 1; r.mon[Math.floor(k / 100) % 100 - 1]++;
      const h = hOf(t); r.hr[h]++; if(h < 4) r.night++;
      if(m.kind in r.k) r.k[m.kind]++;
      if(!r.first || t < r.first) r.first = t; });
    let bd = 0, bn = 0; for(const k in r.day) if(r.day[k] > bn){ bn = r.day[k]; bd = +k; }
    r.bestDay = bd; r.bestDayN = bn; r.days = Object.keys(r.day).length;
    r.bestMon = r.mon.indexOf(Math.max(...r.mon));
    r.bestHr = r.hr.indexOf(Math.max(...r.hr));
    r.streak = longestStreak();
    const c0 = A.members.map(m => m.created_at ? new Date(m.created_at).getTime() : 0).filter(Boolean);
    r.born = c0.length ? Math.min(...c0) : 0;
    r.age = r.born ? Math.max(1, Math.floor((Date.now() - r.born) / 864e5) + 1) : 0;
    r.since = r.first > Y0 + 30 * 864e5 ? kOf(r.first) : 0;   // 紀錄從年中才開始的話，不要說「這一年」
    people(rows, r);
    r.hearts = A.hearts; r.cats = A.cats;
    r.award = award(r);
    return r;
  }
  // 口頭禪：整理成可以比的樣子，不適合的回 ""
  //   不算：太普通的回應（好、嗯、喔…）、只有符號／表情／數字、網址、信箱、電話、邀請碼、髒話和色色的字
  const FILLER = new Set("好 嗯 喔 哦 噢 恩 欸 誒 蛤 啊 阿 對 是 喔喔 嗯嗯 恩恩 好喔 好哦 好的 好滴 好啊 好呀 好欸 好der 對啊 對阿 對呀 是喔 是哦 真的 可以 沒事 沒有 有 不要 要 ok okk okay k kk 嗯哼 嗯啊 喔好 好吧 欸欸 嘿 嘿嘿 ?? ? 。 … 喔對 啊啊 阿阿".split(" "));
  const BAD = /幹(?![嘛麻啥什])|靠北|靠杯|機掰|雞掰|基掰|操你|肏|屌|賤|婊|淦|媽的|他媽|你媽|三小|小雞雞|雞雞|老二|奶子|做愛|打炮|打砲|上床|色色|f+u+c+k|sh[i1]t|b[i1]tch|dick|pussy|sex/i;
  const wordShow = w => w === "xd" ? "XD" : w === "lol" ? "LOL" : w;
  function wordKey(raw){
    let b = raw.toLowerCase().replace(/\s+/g, " ").replace(/[~～!！?？.。,，、…:：;；'"“”‘’()（）\[\]【】\-_=+*^`|\\/]+$/u, "").replace(/^[~～\s]+/u, "").trim();
    if(!b || /https?:|www\.|@|[<>]/.test(b)) return "";
    if(/\d{4,}/.test(b) || /^[a-z0-9]{6}$/i.test(raw.trim()) && /\d/.test(raw)) return "";        // 電話、代碼、邀請碼
    if(!/[\p{L}]/u.test(b)) return "";                                                        // 只有符號、表情、數字
    b = b.replace(/(.)\1{2,}/gu, "$1$1$1");
    if(/^(哈){2,}$/.test(b)) b = "哈哈哈"; else if(/^(呵){2,}$/.test(b)) b = "呵呵"; else if(/^(嘻){2,}$/.test(b)) b = "嘻嘻"; else if(/^x+d+$/.test(b)) b = "xd"; else if(/^(笑死)+$/.test(b)) b = "笑死"; else if(/^(ha){2,}h?$/.test(b)) b = "hahaha"; else if(/^(lo+l)+$/.test(b)) b = "lol";
    const n = [...b].length; if(n < 2 || n > 10 || FILLER.has(b) || BAD.test(b)) return "";
    return b;
  }
  // 每個人的小統計：誰先開口、誰晚睡、誰回得快、口頭禪
  function people(rows, r){
    const ids = new Set(A.members.map(m => m.user_id)), P = {}, nights = new Set();
    const per = u => P[u] || (P[u] = { n:0, late:0, first:0, stk:0, poke:0, len:0, txt:0, gaps:[], w:{} });
    let lastDay = 0, prev = null;
    rows.map(m => ({ m, t:new Date(m.created_at).getTime() })).filter(x => x.t >= Y0 && x.t < Y1 && !SKIP[x.m.kind] && (!A.members.length || ids.has(x.m.sender)))
      .sort((a, b) => a.t - b.t).forEach(({ m, t }) => {
        const u = m.sender, p = per(u), h = hOf(t); p.n++;
        if(h >= 23 || h < 4) p.late++;
        if(h >= 21 || h < 4) nights.add(kOf(t - 4 * 3600e3));
        const dk = kOf(t - 4 * 3600e3); if(dk !== lastDay){ p.first++; lastDay = dk; }
        if(prev && prev.u !== u && t - prev.t < 6 * 3600e3) p.gaps.push(t - prev.t);
        prev = { u, t };
        if(m.kind === "sticker") p.stk++; else if(m.kind === "poke") p.poke++;
        else if(m.kind === "text"){ const raw = String(m.body || "").trim(); p.len += [...raw].length; p.txt++; const w = wordKey(raw); if(w) p.w[w] = (p.w[w] || 0) + 1; }
      });
    Object.values(P).forEach(p => { const g = p.gaps.sort((a, b) => a - b); p.med = g.length >= 5 ? g[Math.floor(g.length / 2)] / 6e4 : 0;
      let bw = "", bn = 1; for(const k in p.w) if(p.w[k] > bn){ bn = p.w[k]; bw = k; } p.word = bn >= 3 ? bw : ""; p.wordN = bn; p.avg = p.txt ? p.len / p.txt : 0; delete p.w; delete p.gaps; });
    r.P = P; r.nights = nights.size;
    // 每個人一個稱號（分數＝跟大家平均比，一人一個不重複）
    const ms = A.members.filter(m => P[m.user_id] && P[m.user_id].n >= 10), k = ms.length, sum = f => ms.reduce((a, m) => a + f(P[m.user_id]), 0) || 1;
    const avgMed = ms.filter(m => P[m.user_id].med).reduce((a, m, _, l) => a + P[m.user_id].med / l.length, 0), avgLen = sum(p => p.avg) / (k || 1);
    const T = [
      ["first", "每天先開口", p => tt(r.since ? "這段時間有 {n} 天，第一句話是你說的" : "一年裡有 {n} 天，第一句話是你說的", { n:p.first }), p => p.first / sum(q => q.first) * k],
      ["late", "深夜話癆", p => tt("晚上 11 點以後還講了 {n} 句", { n:p.late.toLocaleString() }), p => p.late >= 30 ? p.late / sum(q => q.late) * k * 1.05 : 0],
      ["fast", "秒回小天使", p => tt("回訊息平均只要 {n} 分鐘", { n:Math.max(1, Math.round(p.med)) }), p => p.med && p.med <= 10 && avgMed ? avgMed / p.med * 1.1 : 0],
      ["stk", "貼圖製造機", p => tt("傳了 {n} 張貼圖", { n:p.stk.toLocaleString() }), p => p.stk >= 20 ? p.stk / sum(q => q.stk) * k : 0],
      ["poke", "戳戳狂魔", p => tt("戳了 {n} 下", { n:p.poke.toLocaleString() }), p => p.poke >= 10 ? p.poke / sum(q => q.poke) * k : 0],
      ["n", "話最多的那個", p => tt(r.since ? "這段時間說了 {n} 句" : "一年說了 {n} 句", { n:p.n.toLocaleString() }), p => p.n / sum(q => q.n) * k * .95],
      ["long", "小作文家", p => tt("一則平均 {n} 個字", { n:Math.round(p.avg) }), p => avgLen && p.avg >= 12 ? p.avg / avgLen : 0],
      ["short", "一句話高手", p => tt("一則平均只有 {n} 個字", { n:Math.max(1, Math.round(p.avg)) }), p => p.avg && p.avg <= 5 ? avgLen / p.avg * .95 : 0],
    ];
    const cand = []; ms.forEach(m => T.forEach(t => cand.push([t[3](P[m.user_id]) || 0, m.user_id, t])));
    cand.sort((a, b) => b[0] - a[0]); const done = new Set(), used = new Set();
    cand.forEach(([sc, u, t]) => { if(done.has(u) || used.has(t[0]) || sc <= 0) return; done.add(u); used.add(t[0]); P[u].role = [tt(t[1]), t[2](P[u])]; });
    A.members.forEach(m => { const p = per(m.user_id); if(!p.role) p.role = [tt("安靜的守護者"), tt("話不多，但一直都在")]; });
  }
  // 年度稱號：由上往下找第一個符合的
  function award(r){
    const pair = tt(PAIR[A.mode] || "一對"), n = r.total || 1, solo = A.solo, sn = r.since ? 1 : 0;
    const L = [
      [!solo && r.night >= 80 && r.night / n >= .12, "深夜聊天王", tt("半夜 0～4 點還在聊的{p}", { p:pair }), "moon"],
      [!solo && r.k.greet >= 120, "早安晚安準時獎", tt("每天都記得說早安晚安"), "sun"],
      [!solo && r.k.poke >= 60, "戳戳狂魔", tt(sn ? "這段時間戳了 {n} 下" : "一年戳了 {n} 下", { n:r.k.poke }), "bigpaw"],
      [!solo && r.k.letter >= 5, "情書寫手", tt("寫了 {n} 封信", { n:r.k.letter }), "mail"],
      [!solo && r.k.sticker >= 80 && r.k.sticker / n >= .2, "貼圖收藏家", tt("能用貼圖說的就不打字"), "spark"],
      [!solo && r.total >= 3000, "話很多的" + (PAIR[A.mode] || "一對"), tt(sn ? "這段時間說了 {n} 句話" : "一年說了 {n} 句話", { n:r.total.toLocaleString() }), "chat"],
      [r.streak >= 14, "天天見面獎", tt("連續 {n} 天都有來打卡", { n:r.streak }), "check"],
      [r.cats >= 12, "小貓收藏家", tt("收集了 {n} 隻小貓", { n:r.cats }), "paw"],
      [r.age && r.age <= 14 && r.total < 1500, "剛開始的小窩", tt(solo ? "小窩才剛蓋好，故事才正要開始" : "故事才正要開始"), "flower"],
      [!solo && r.total > 0 && r.total < 150, "剛開始的小窩", tt("故事才正要開始"), "flower"],
      [solo, "自己也很好", tt("一個人的小窩，一樣溫暖"), "heart"],
      [true, "每天都在的小窩", tt("謝謝{w}陪喵的小窩過了 2026", { w:tt(WE[A.mode] || "你們") }), "heart"],
    ];
    const a = L.find(x => x[0]); return { t:tt(a[1]), d:a[2], ic:a[3] };
  }

  // ---------- 卡片（12/31 改版：像抽抽屋一樣撕開「2026 回憶卡包」，一張一張翻） ----------
  const E = s => A.esc(s);
  const fmtD = k => tt("{m} 月 {d} 日", { m:Math.floor(k / 100) % 100, d:k % 100 });
  const hrTxt = h => tt(h < 5 ? "半夜 {n} 點" : h < 11 ? "早上 {n} 點" : h < 13 ? "中午 {n} 點" : h < 18 ? "下午 {n} 點" : "晚上 {n} 點", { n:h % 12 || 12 });
  const everyone = () => [{ user_id:A.me.uid, name:A.me.name, cat:A.me.cat }].concat(A.members.filter(m => m.user_id !== A.me.uid));
  const fmt = n => (n || 0).toLocaleString();
  // 每一頁：sc＝畫面、k＝小標、num／u＝大數字、s＝說明
  function cards(){
    const r = R, ppl = everyone(), we = tt(WE[A.mode] || "你們"), pc = ppl.slice(0, 5).map(m => m.cat || "orange"), L = [], nm = m => `<span data-n>${E(m.name)}</span>`;
    const mine = (A.catList && A.catList.length ? A.catList : pc).slice(0, 12);
    L.push({ sc:"open", d:{ cats:pc }, k:tt(A.solo ? "我的 2026" : "我們的 2026"), num:r.age ? fmt(r.age) : "", u:r.age ? tt("天") : "", pre:r.age ? tt("小窩成立第") : "", s:tt(r.age && r.age <= 30 ? "一起來看看這段時間" : "一起來看看這一年"), open:1 });
    if(!A.solo && r.total){
      L.push({ sc:"msgs", d:{ cats:pc }, k:r.since ? tt("從 {d} 到現在", { d:fmtD(r.since) }) : tt("這一年"), pre:tt("{w}一共傳了", { w:we }), num:fmt(r.total), u:tt("則訊息"), short:tt("一起傳的訊息"),
        s:ppl.slice(0, 6).map(m => `${nm(m)} ${fmt(r.per[m.user_id])}`).join("・") + (r.since ? `<br><small>${tt("更早的聊天紀錄沒有留下來，從有紀錄的那天開始算")}</small>` : "") });
      L.push({ sc:"day", d:{ cats:pc, mon:Math.floor(r.bestDay / 100) % 100, day:r.bestDay % 100 }, k:tt("最熱鬧的一天"), num:fmtD(r.bestDay), u:"", short:tt("最熱鬧的一天"), v:fmtD(r.bestDay),
        s:(r.since ? tt("那天聊了 {n} 則", { n:fmt(r.bestDayN) }) : tt("那天聊了 {n} 則・{m} 月最愛聊天", { n:fmt(r.bestDayN), m:r.bestMon + 1 })) + "<br>" + tt("{w}是「{h}」的小窩", { w:we, h:hrTxt(r.bestHr) }) });
      // 三回合對決：誰先開口、誰晚睡、誰回得快 → 一頁
      const ms = ppl.filter(m => r.P[m.user_id]);
      if(ms.length >= 2){
        const rounds = [["每天先開口", "max", p => p.first, v => tt("{n} 天", { n:v })], ["比較晚睡", "max", p => p.late, v => tt("{n} 句", { n:v.toLocaleString() })], ["回得比較快", "min", p => p.med, v => v < 1 ? tt("不到 1 分") : tt("{n} 分鐘", { n:Math.round(v) })]]
          .map(([lb, best, f, fv]) => { const rows = ms.map(m => ({ m, v:f(r.P[m.user_id]) || 0 })).filter(x => best === "max" || x.v > 0); if(rows.length < 2 || (best === "max" && !rows.some(x => x.v))) return null;
            rows.sort((x, y) => best === "min" ? x.v - y.v : y.v - x.v); const tie = fv(rows[0].v) === fv(rows[1].v); return { lb:tt(lb), rows, win:tie ? null : rows[0].m, fv }; }).filter(Boolean);
        if(rounds.length){ const wins = new Map(ms.map(m => [m.user_id, 0])); rounds.forEach(x => { if(x.win) wins.set(x.win.user_id, wins.get(x.win.user_id) + 1); });
          const rk = ms.slice().sort((x, y) => wins.get(y.user_id) - wins.get(x.user_id)), top = rk[0], tie = rk[1] && wins.get(rk[1].user_id) === wins.get(top.user_id);
          const two = ms.length === 2, d = two ? { cats:ms.map(m => m.cat || "orange"), share:(wins.get(ms[0].user_id) + .5 * (rounds.length - wins.get(ms[0].user_id) - wins.get(ms[1].user_id))) / rounds.length, win:tie ? -1 : ms.indexOf(top) } : { cats:rk.map(m => m.cat || "orange") };
          L.push({ sc:"vs", d, vs:1, sm:1, k:tt(two ? "兩個人的對決" : "誰是小窩之最"), pre:two ? tt("{n} 回合比下來", { n:rounds.length }) : "", num:tie ? tt("平手！") : top.name, nameNum:!tie,
            u:tie ? "" : two ? tt("{a} : {b} 勝出", { a:wins.get(top.user_id), b:wins.get(ms.find(m => m !== top).user_id) }) : tt("拿最多個第一"), short:tt("對決"),
            list:rounds.map(x => `<div class="ryLi"><small>${E(x.lb)}</small><b>${x.win ? nm(x.win) : tt("平手")}</b><em>${x.rows.slice(0, two ? 2 : 1).map(y => x.fv(y.v)).join(" vs ")}</em></div>`).join(""),
            s:"" }); }
        const wd = ms.filter(m => r.P[m.user_id].word);
        if(wd.length) L.push({ sc:"words", d:{ cats:wd.map(m => m.cat || "orange") }, words:1, sm:1, k:tt("最常說的話"), short:tt("口頭禪"), num:"", u:"",
          list:wd.slice(0, 5).map(m => `<div class="ryLi w"><b>「<span data-n>${E(wordShow(r.P[m.user_id].word))}</span>」</b><em>${nm(m)}・${tt("{n} 次", { n:r.P[m.user_id].wordN })}</em></div>`).join(""),
          s:`<small>${tt("只在你的手機上算，不會上傳，也不會放進分享圖")}</small>` });
      }
      const K = [["poke", "戳了", "下", "戳一下"], ["letter", "寫了", "封情書", "情書"], ["sticker", "傳了", "張貼圖", "貼圖"]].filter(x => r.k[x[0]] > 0).sort((a, b) => r.k[b[0]] / (b[0] === "letter" ? .1 : 1) - r.k[a[0]] / (a[0] === "letter" ? .1 : 1))[0];
      if(K){ const v = r.k[K[0]]; L.push({ sc:"heart", d:{ cats:pc.slice(1).concat(pc[0]), kind:K[0] }, k:tt("小小的心意"), pre:tt(K[1]), num:fmt(v), u:tt(K[2]), short:tt(K[3]),
        s:tt(K[0] === "poke" ? (v > 30 ? "手指很忙喔" : "每一下都是想念") : K[0] === "letter" ? "每一封都好好收著" : "能用貼圖說的就不打字") }); }
    } else if(!A.solo){
      L.push({ sc:"house", d:{ cats:pc.length > 1 ? pc : [pc[0], mine[1] || "gray"] }, k:tt("我們的小窩"), pre:tt("小窩成立第"), num:fmt(r.age), u:tt("天"), short:tt("小窩的天數"), s:tt(r.age && r.age <= 14 ? "歡迎住進喵的小窩" : "謝謝你們一直回來") });
    }
    if(!A.solo && r.streak) L.push({ sc:"streak", d:{ cats:pc, streak:r.streak }, k:tt("最長連續打卡"), num:fmt(r.streak), u:tt("天"), short:tt("連續打卡"), s:tt("早安晚安，一天都沒漏") });
    if(r.hearts > 0 && (A.solo || !r.total)) L.push({ sc:"fish", d:{ cats:pc }, k:tt(A.solo ? "小魚乾" : "親密小魚乾"), num:fmt(r.hearts), u:tt("條"), short:tt(A.solo ? "小魚乾" : "親密小魚乾"), s:tt("一條一條存起來的") });
    if(!A.solo && r.P && ppl.filter(m => r.P[m.user_id] && r.P[m.user_id].n >= 10).length >= 2){ const rr = ppl.filter(m => r.P[m.user_id]).slice(0, 5);
      L.push({ sc:"roles", d:{ cats:rr.map(m => m.cat || "orange") }, roles:1, sm:1, rows:rr.map(m => ({ m, t:r.P[m.user_id].role })), k:tt("你們各自的稱號"), short:tt("各自的稱號"), num:"", u:"",
        list:rr.map(m => `<div class="ryLi r"><small>${nm(m)}</small><b>${E(r.P[m.user_id].role[0])}</b><span>${E(r.P[m.user_id].role[1])}</span></div>`).join(""), s:"" }); }
    if(A.solo || !r.total) L.push({ sc:"shelf", d:{ cats:mine }, k:tt("收集的小貓"), num:fmt(r.cats), u:tt("隻"), short:tt("收集的小貓"), s:tt("每一隻都是寶貝") });
    L.push({ sc:"award", d:{ cats:pc }, k:tt("2026 年度稱號"), num:r.award.t, u:"", short:tt("年度稱號"), s:r.award.d, ur:1 });
    const nt = !A.solo && r.nights >= 3;
    L.push({ sc:"end", d:{ cats:pc }, fin:1, k:tt("謝謝這一年"), pre:nt ? tt(r.since ? "這段時間一起聊過" : "這一年一起聊過") : "", num:nt ? fmt(r.nights) : "2027", nc:!nt, u:nt ? tt("個晚上") : "",
      s:A.solo ? tt("明年也要常常回來看小貓喔") : (nt ? tt("晚上 9 點以後還有話想說的日子") + "<br>" : "") + `<b class="ryLast">${tt("2027 也要一起")}</b>` });
    return L;
  }
  const img = cv => { const i = document.createElement("img"); i.src = cv.toDataURL(); i.alt = ""; i.draggable = false; return i; };
  function snd(k){ const S = A.SFX; try{
    if(k === "tear"){ S.tone(1800, .18, { to:300, vol:.18, type:"sawtooth", lp:2400 }); S.tone(600, .3, { to:1400, vol:.12, type:"triangle", delay:.12 }); }
    else if(k === "flip") S.next(); else if(k === "glow") S.select(); else if(k === "ur") S.match(); else S.tap(); }catch(e){} }

  // 畫面的底色（跟每一頁的畫面搭）
  const BG = { open:["#141238", "#3a2a6e"], msgs:["#4a2a5e", "#a0507a"], day:["#5a3a3a", "#c0786a"], time:["#1c2a5e", "#4a5aa0"], heart:["#5a2a4a", "#b05a8a"],
    streak:["#2a2458", "#8a6aa0"], vs:["#3a1e4e", "#a0466e"], words:["#1e3a5a", "#5a7ab0"], roles:["#3a2a14", "#a07a3a"], together:["#141238", "#3a2a6e"], end:["#0e0c30", "#4a3478"], fish:["#1e4a6a", "#4a9ac0"], house:["#141238", "#4a3a7a"], shelf:["#4a3020", "#a07050"], award:["#2a1a5a", "#8a3a8a"] };
  function show(){
    const L = cards(), RA = window.RecapArt;
    const o = document.createElement("div"); o.className = "rcp ry"; o.setAttribute("data-notap", ""); o.setAttribute("data-noi18n", "");
    o.innerHTML = `<div class="ryBg"></div><div class="rySky"></div><div class="rcTop">${L.concat([0]).map(() => `<i><b></b></i>`).join("")}</div><button class="rcX" aria-label="${tt("關閉")}">×</button><div class="ryStage"></div>`;
    document.body.appendChild(o); document.body.classList.add("rcOn"); mark(o);
    const stage = o.querySelector(".ryStage"), bg = o.querySelector(".ryBg"), bars = [...o.querySelectorAll(".rcTop i")];
    let i = -1, timers = [], anim = 0, done = true;
    const later = (f, ms) => timers.push(setTimeout(f, ms));
    const clear = () => { timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(anim); anim = 0; };
    const close = () => { clear(); o.remove(); document.body.classList.remove("rcOn"); };
    new MutationObserver((_, ob) => { if(!o.isConnected){ clear(); document.body.classList.remove("rcOn"); ob.disconnect(); } }).observe(document.body, { childList:true });
    o.querySelector(".rcX").onclick = e => { e.stopPropagation(); snd(); close(); };
    function go(k){ clear(); if(k < 0) k = 0; if(k > L.length) return; i = k; bars.forEach((b, j) => b.className = j < i ? "done" : j === i ? "on" : "");
      if(i === L.length) return endView();
      const c = L[i], col = BG[c.sc] || BG.open; bg.style.background = `linear-gradient(${col[0]},${col[1]})`;
      const numeric = !c.nc && /^[\d,]+$/.test(c.num || "");
      stage.innerHTML = `<div class="ryPg ${c.ur ? "ur" : ""} ${c.open ? "op" : ""} ${c.sm ? "sm" : ""} ${c.fin ? "fin" : ""}"><i class="ryDrop"></i><i class="ryFlash"></i>${c.ur ? `<i class="ryRays"></i>` : ""}
        <div class="ryPic"><canvas width="84" height="90"></canvas><i class="ryShine"></i></div>
        <div class="ryTxt"><span class="ryK">${E(c.k)}</span>${c.pre ? `<p class="ryPre">${E(c.pre)}</p>` : ""}
          ${c.num || c.u ? `<div class="ryBig ${numeric ? "" : "w"}">${numeric ? `<b class="rcNum" data-n="${(c.num || "").replace(/,/g, "")}">0</b>` : `<b>${E(c.num)}</b>`}${c.u ? `<small>${E(c.u)}</small>` : ""}</div>` : ""}
          ${c.list ? `<div class="ryList">${c.list}</div>` : ""}${c.s ? `<p class="ryS">${c.s}</p>` : ""}${i === 0 ? `<p class="ryTip">${tt("點一下畫面看下一頁")}</p>` : ""}</div></div>`;
      const pg = stage.querySelector(".ryPg"), cv = stage.querySelector("canvas"), g = cv.getContext("2d");
      let f = 0, last = 0; const loop = t => { if(t - last > (c.ur || c.fin ? 110 : 260)){ last = t; f++; g.clearRect(0, 0, 84, 90); g.drawImage(RA.scene(c, (f % 48) / 48), 0, 0); } anim = requestAnimationFrame(loop); };
      g.drawImage(RA.scene(c, 0), 0, 0); anim = requestAnimationFrame(loop);
      done = false; snd(c.ur ? "glow" : "tap");
      const T = c.ur ? [80, 820, 1250, 1900, 2500] : c.fin ? [200, 900, 1500, 2200, 3000] : [60, 420, 640, 900, 1150];
      later(() => pg.classList.add("s1"), T[0]);
      later(() => { pg.classList.add("s2"); if(c.ur) snd("ur"); }, T[1]);
      later(() => pg.classList.add("s3"), T[2]);
      later(() => { pg.classList.add("s4"); countUp(stage); }, T[3]);
      later(() => { pg.classList.add("s5"); done = true; if(c.ur || c.fin) sparkle(stage.querySelector(".ryPic")); }, T[4]);
    }
    function finish(){ timers.forEach(clearTimeout); timers = []; const pg = stage.querySelector(".ryPg"); if(pg){ pg.classList.add("s1", "s2", "s3", "s4", "s5", "now"); countUp(stage, 1); } done = true; }
    function sparkle(el){ if(!el) return; for(let k = 0; k < 16; k++){ const s = document.createElement("i"); s.className = "rySp"; s.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 100}%;animation-delay:${Math.random() * 1.6}s`; el.appendChild(s); } }
    function endView(){ bg.style.background = "linear-gradient(#141238,#4a3478)"; done = true;
      stage.innerHTML = `<div class="ryEnd"><b class="ryET">${tt(A.solo ? "我的 2026" : "我們的 2026")}</b><div class="rcPrev" id="rcPrev"><span>${tt("做圖卡中…")}</span></div>
        <div class="rcBtns"><button class="rcB" data-share>${tt("存圖片・分享")}</button>${A.solo ? "" : `<button class="rcB m" data-chat>${tt("傳到聊天室")}</button>`}</div>
        <button class="ryAgain" data-again>${tt("再看一次")}</button><p class="ryS">${tt("2027 也請多多指教")}</p></div>`;
      stage.querySelector("[data-again]").onclick = e => { e.stopPropagation(); snd(); go(0); };
      endPage(stage, L); }
    o.addEventListener("click", e => { if(e.target.closest("button,.rcPrev,.ryEnd")) return; const x = e.clientX / innerWidth;
      if(x < .28){ go(i - 1); return; } if(!done){ finish(); return; } go(i + 1); });
    go(0);
  }
  function countUp(el, now){ el.querySelectorAll(".rcNum").forEach(b => { const n = +b.dataset.n || 0; if(now){ b.textContent = n.toLocaleString(); return; } const t0 = performance.now(), d = Math.min(1200, 400 + n);
    const f = t => { const p = Math.min(1, (t - t0) / d), v = Math.round(n * (1 - Math.pow(1 - p, 3))); b.textContent = v.toLocaleString(); if(p < 1 && b.isConnected) requestAnimationFrame(f); }; requestAnimationFrame(f); }); }

  // 開著回顧時，其他禮物、問卷彈窗先不要跳（它們會等畫面上沒有 .careModal）
  function mark(host){ const m = document.createElement("div"); m.className = "careModal rcMark"; m.style.display = "none"; host.appendChild(m); }

  // ---------- 分享圖卡 1080×1350：收藏冊的樣子 ----------
  async function card(L){
    const RA = window.RecapArt, W = 1080, H = 1350, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d"); g.imageSmoothingEnabled = false;
    try{ await document.fonts.load('40px "Cubic11"'); }catch(e){}
    const F = s => `${s}px "Cubic11","PingFang TC","Noto Sans TC",sans-serif`;
    // 換行：英文照單字、中日韓照字，最多 n 行
    const wrap = (t, mw, n) => { const tk = String(t).match(/[A-Za-z0-9'’!?.,:;()\-–]+\s*|\s+|./gu) || [], out = []; let ln = "";
      for(const w of tk){ if(g.measureText(ln + w).width > mw && ln.trim()){ out.push(ln.trim()); ln = w.trimStart(); } else ln += w; } if(ln.trim()) out.push(ln.trim());
      if(out.length > n){ out.length = n; out[n - 1] = out[n - 1].replace(/.$/u, "…"); } return out; };
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#141238"); gr.addColorStop(.6, "#2a2464"); gr.addColorStop(1, "#5a3c8c"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    let sd = 7; const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
    for(let k = 0; k < 140; k++){ const x = Math.floor(rnd() * W / 6) * 6, y = Math.floor(rnd() * H / 6) * 6, r = rnd(); if((y > 820 && y < 920) || (y > 230 && y < 560 && x > 440) || (y > 20 && y < 175 && x > 400 && x < 690) || y > 1275) continue; g.fillStyle = r < .3 ? "#ffe9a8" : r < .5 ? "#d9ccff" : "#ffffff"; g.globalAlpha = .35 + rnd() * .5;
      if(r < .1){ g.fillRect(x - 6, y, 18, 6); g.fillRect(x, y - 6, 6, 18); } else g.fillRect(x, y, 6, 6); } g.globalAlpha = 1;
    const frame = (x, y, w, h, gold) => { g.fillStyle = "#14102e"; g.fillRect(x - 12, y - 12, w + 24, h + 24); g.fillStyle = gold ? "#ffc84a" : "#8a7ac8"; g.fillRect(x - 6, y - 6, w + 12, h + 12); g.fillStyle = "#14102e"; g.fillRect(x - 2, y - 2, w + 4, h + 4); };
    g.textAlign = "center"; g.fillStyle = "#ffe9a8"; g.font = F(84); g.fillText("2026", W / 2, 100); g.fillStyle = "#ffffff"; g.font = F(40); g.fillText(tt(A.solo ? "我的小窩" : "我們的小窩"), W / 2, 156);
    // 年度稱號：大圖
    const aw = L.find(c => c.ur), big = 336, bx = 84, by = 200;
    if(aw){ frame(bx, by, big, big * 90 / 84, true); g.drawImage(RA.scene(aw, .2), bx, by, big, big * 90 / 84);
      g.textAlign = "left"; g.fillStyle = "#ffd76a"; g.font = F(30); g.fillText(tt("2026 年度稱號"), bx + big + 50, by + 70);
      const tx = bx + big + 50, mw = W - tx - 50; let fs = 58; g.font = F(fs); while(fs > 30 && g.measureText(aw.num).width > mw){ fs -= 2; g.font = F(fs); }
      g.fillStyle = "#ffffff"; const tl = wrap(aw.num, mw, 2); tl.forEach((ln, q) => g.fillText(ln, tx, by + 150 + q * (fs + 8)));
      g.fillStyle = "#d9ccff"; g.font = F(28); wrap(aw.s, mw, 3).forEach((ln, q) => g.fillText(ln, tx, by + 150 + tl.length * (fs + 8) + 30 + q * 40)); }
    // 其他的：小圖＋數字（有各自的稱號時只放一排，下面放稱號）
    const ro = L.find(c => c.roles), rest = L.filter(c => c.sc && !c.ur && !c.open && !c.fin && !c.vs && !c.words && !c.roles).slice(0, ro ? 3 : 6), cols = 3, sw = 200, sh = sw * 90 / 84, gx = 80, y0 = ro ? 610 : 630;
    rest.forEach((c, j) => { const row = Math.floor(j / cols), rn = Math.min(cols, rest.length - row * cols), ox = (W - (rn * sw + (rn - 1) * gx)) / 2, x = ox + (j % cols) * (sw + gx), y = y0 + row * (sh + 104); frame(x, y, sw, sh); g.drawImage(RA.scene(c, .2), x, y, sw, sh);
      g.textAlign = "center"; g.fillStyle = "#d9ccff"; g.font = F(24); g.fillText(c.short || c.k, x + sw / 2, y + sh + 40); g.fillStyle = "#ffffff"; g.font = F(30); g.fillText((c.v || c.num) + (c.v ? "" : " " + (c.u || "")), x + sw / 2, y + sh + 78); });
    if(ro){ const rows = ro.rows.slice(0, 5), top = 930, bot = 1262, rh = Math.min(118, (bot - top - 70) / rows.length), yy0 = top + 62 + ((bot - top - 70) - rows.length * rh) / 2, bw = 900, bxx = (W - bw) / 2;
      g.fillStyle = "#14102e"; g.fillRect(bxx - 8, top - 8, bw + 16, bot - top + 16); g.fillStyle = "#ffc84a"; g.fillRect(bxx - 4, top - 4, bw + 8, bot - top + 8); g.fillStyle = "#1e1a4e"; g.fillRect(bxx, top, bw, bot - top);
      g.textAlign = "center"; g.fillStyle = "#ffd76a"; g.font = F(30); g.fillText(tt("各自的稱號"), W / 2, top + 44);
      rows.forEach((x, j) => { const y = yy0 + j * rh, cc = RA.catCv(x.m.cat || "orange", 4); if(cc){ const s2 = Math.min((rh - 10) / cc.height, (rh - 10) / cc.width); g.drawImage(cc, bxx + 40, y + (rh - cc.height * s2) / 2, cc.width * s2, cc.height * s2); }
        g.textAlign = "left"; const nm = x.m.name.length > 8 ? x.m.name.slice(0, 8) + "…" : x.m.name, tx = bxx + 40 + rh;
        if(rh >= 100){ g.fillStyle = "#d9ccff"; g.font = F(26); g.fillText(nm, tx + 10, y + 32); g.fillStyle = "#ffe9a8"; g.font = F(42); g.fillText(x.t[0], tx + 10, y + 78); g.fillStyle = "#b8aee0"; g.font = F(22); g.fillText(wrap(x.t[1], bxx + bw - tx - 40, 1)[0] || "", tx + 10, y + 108); }
        else if(rh >= 70){ g.fillStyle = "#d9ccff"; g.font = F(24); g.fillText(nm, tx, y + 30); g.fillStyle = "#ffe9a8"; g.font = F(34); g.fillText(x.t[0], tx, y + 68); }
        else { g.fillStyle = "#ffe9a8"; g.font = F(32); g.fillText(x.t[0], tx, y + rh / 2 + 11); const tw = g.measureText(x.t[0]).width; g.fillStyle = "#d9ccff"; g.font = F(24); g.fillText(nm, tx + tw + 24, y + rh / 2 + 9); } });  }
    // 頁尾：網站名字＋網址（分享到 IG、脆時別人才知道去哪裡）
    g.textAlign = "center"; g.fillStyle = "#ffffff"; g.font = F(36);
    if(/^(en|ja|ko)$/.test(LG())) g.fillText("Meow Nest", W / 2, 1306);
    else { const a = tt("喵"), b = tt("的"), c = tt("小窩"); g.font = F(36); const wa = g.measureText(a).width, wc = g.measureText(c).width; g.font = F(27); const wb = g.measureText(b).width; const x0 = W / 2 - (wa + wb + wc) / 2;
      g.textAlign = "left"; g.font = F(36); g.fillStyle = "#ffffff"; g.fillText(a, x0, 1306); g.font = F(27); g.fillStyle = "#9ef0c8"; g.fillText(b, x0 + wa, 1306); g.font = F(36); g.fillStyle = "#ffffff"; g.fillText(c, x0 + wa + wb, 1306); }
    g.textAlign = "center"; g.fillStyle = "#b8aee0"; g.font = F(22); g.fillText("meow-nest.github.io", W / 2, 1338);
    return cv;
  }
  async function endPage(stage, L){
    const pv = stage.querySelector("#rcPrev"); let cv = null, url = "";
    try{ cv = await card(L); url = cv.toDataURL("image/png"); if(pv && pv.isConnected) pv.innerHTML = `<img src="${url}" alt="2026">`; }catch(e){ console.error(e); if(pv) pv.innerHTML = `<span>${tt("圖卡做不出來，等一下再試試")}</span>`; }
    const sb = stage.querySelector("[data-share]"); if(sb) sb.onclick = async e => { e.stopPropagation(); if(!cv) return; snd();
      const blob = await new Promise(r => cv.toBlob(r, "image/png")), name = "喵的小窩_2026.png";
      try{ const f = new File([blob], name, { type:"image/png" }); if(navigator.canShare && navigator.canShare({ files:[f] })){ await navigator.share({ files:[f], title:tt("我們的 2026") }); return; } }catch(x){ if(x && x.name === "AbortError") return; }
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); A.toast(tt("圖片存好了")); };
    const cb = stage.querySelector("[data-chat]"); if(cb) cb.onclick = async e => { e.stopPropagation(); if(cb.disabled) return; cb.disabled = true; snd(); const r = R;
      const t = "📅 " + tt("我們的 2026") + "\n" + (r.total ? tt("一起傳了 {n} 則訊息，最熱鬧的是 {d}", { n:r.total.toLocaleString(), d:fmtD(r.bestDay) }) + "\n" + tt("{w}是「{h}」的小窩", { w:tt(WE[A.mode] || "你們"), h:hrTxt(r.bestHr) }) + "\n" : "") + tt("年度稱號：{t}", { t:r.award.t }) + "\n" + tt("2027 也請多多指教！");
      const ok = await A.say(t, JSON.stringify({ rc:1, t:String(r.award.t).slice(0, 24), n:r.total || 0 })); A.toast(tt(ok ? "傳到聊天室了" : "沒有傳出去，等一下再試試")); if(!ok) cb.disabled = false; };
  }

  // ---------- 入口 ----------
  async function open(api){
    if(document.querySelector(".rcp,.rcLoad")) return;
    A = api;
    const L = document.createElement("div"); L.className = "rcp rcLoad"; L.setAttribute("data-noi18n", ""); L.innerHTML = `<div class="rcLd">${A.sprite(A.me.cat || "orange", "happy")}<b>${tt("正在翻 2026 的回憶…")}</b><span id="rcN"></span><button class="rcX" aria-label="${tt("關閉")}">×</button></div>`;
    document.body.appendChild(L); mark(L); let gone = false; L.querySelector(".rcX").onclick = () => { gone = true; L.remove(); };
    try{
      const rows = A.solo ? [] : await fetchAll(n => { const e = document.getElementById("rcN"); if(e) e.textContent = n ? tt("已經看了 {n} 則", { n:n.toLocaleString() }) : ""; });
      if(gone) return;
      R = compute(rows);
    }catch(e){ console.error(e); if(!gone){ L.remove(); A.toast(tt("回憶讀不出來，等一下再試試")); } return; }
    const ks = new Set(everyone().map(m => m.cat || "orange").concat((A.catList || []).slice(0, 12)));
    await Promise.all([...ks].map(c => window.RecapArt.loadCat(c, A.sprite(c, "happy")))); if(gone) return;
    L.remove(); show();
  }
  window.Recap = { open, tt, _test:(api, rows) => { A = api; R = compute(rows); return { R, L:cards() }; } };
})();
