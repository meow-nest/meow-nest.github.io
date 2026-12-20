// 喵喵小窩・本機測試工具（Playwright + 假後端）
// 網站在 window.__mock 存在時，data.js 會把所有後端呼叫轉到這裡的 op()，用記憶體裡的 DB 假裝 Supabase。
// 想測真的 SQL 函式：先把 supabase/setup.sql、update_*.sql 跑進本機 Postgres（資料庫 t，auth.uid() 用 set_config('t.uid',...) 假裝），
// 再把頁面的 page.__pg 設成一個 auth.users 裡的 uuid，rpc 就會直接打本機 Postgres。
// 用法見 tools/test/example.js
const {chromium}=require('playwright');
const CLOSED=false; const DB={couples:{},members:{},messages:[],state:{},pres:{}}; let mid=0;
const pages=[];
function emit(ev){ for(const p of pages) p.evaluate(e=>window.__mockEvent&&window.__mockEvent(e), ev).catch(()=>{}); }
function pres(cid){ const list=Object.entries(DB.pres[cid]||{}).map(([uid,m])=>Object.assign({uid},m)); emit({t:'presence',coupleId:cid,list}); }
function mem(cid){ return Object.values(DB.members).filter(m=>m.couple_id===cid).sort((a,b)=>a.created_at-b.created_at); }
async function op(page, name, a){
  switch(name){
    case 'hello': page.__uid=a.uid; return true;
    case 'membership': { const m=DB.members[a.uid]; return m?{couple_id:m.couple_id,code:DB.couples[m.couple_id].code,name:m.name,cat:m.cat}:null; }
    case 'create': { if(DB.siteFull) throw new Error('site_full'); const cid='c'+(++mid); const code='AB12CD'; DB.couples[cid]={code}; DB.members[a.uid]={user_id:a.uid,couple_id:cid,name:a.name,cat:a.cat,created_at:Date.now()}; return {couple_id:cid,code}; }
    case 'join': { const cid=Object.keys(DB.couples).find(k=>DB.couples[k].code===a.code.toUpperCase()); if(!cid) return {error:'code_not_found'};
      for(const m of mem(cid)) if(m.name===a.name && m.user_id!==a.uid) delete DB.members[m.user_id];
      if(mem(cid).filter(m=>m.user_id!==a.uid).length>=(DB.famMax||6)-1) return {error:'full'};
      DB.members[a.uid]={user_id:a.uid,couple_id:cid,name:a.name,cat:a.cat,created_at:Date.now()}; emit({t:'members',coupleId:cid}); return {couple_id:cid,code:DB.couples[cid].code}; }
    case 'update': { Object.assign(DB.members[a.uid],a.patch); emit({t:'members',coupleId:DB.members[a.uid].couple_id}); return true; }
    case 'members': return mem(a.cid);
    case 'messages': return DB.messages.filter(m=>m.couple_id===a.cid);
    case 'upload': { const path=a.cid+'/p'+(++mid)+'.jpg'; DB.files=DB.files||{}; DB.files[path]=a.dataUrl; return path; }
    case 'url': return (DB.files||{})[a.path]||'';
    case 'send': { const row={id:++mid,couple_id:a.cid,sender:a.uid,body:a.body,kind:a.kind,name:a.name,cat:a.cat,media:a.media,created_at:new Date().toISOString()}; DB.messages.push(row); setTimeout(()=>emit({t:'msg',coupleId:a.cid,row}),30); return row; }
    case 'live': return Object.keys(DB.state).filter(k=>k.startsWith(a.cid+'/') && a.games.some(g=>k.slice(a.cid.length+1).startsWith(g+':'))).map(k=>({game:k.slice(a.cid.length+1),updated_at:new Date().toISOString(),win:(DB.state[k].state||{}).win||null}));
    case 'get': { const s=DB.state[a.cid+'/'+a.game]; return s?JSON.parse(JSON.stringify(s)):null; }
    case 'cas': if(Buffer.byteLength(JSON.stringify(a.state||null))*1.08 > 20000) throw new Error('too_big');   // 跟伺服器一樣：存檔上限 20KB
    { const k=a.cid+'/'+a.game, s=DB.state[k];
      if(a.version===0){ if(s) return null; DB.state[k]={version:1,state:a.state}; }
      else { if(!s||s.version!==a.version) return null; DB.state[k]={version:s.version+1,state:a.state}; }
      const v=DB.state[k].version; setTimeout(()=>emit({t:'state',coupleId:a.cid,game:a.game,version:v,state:a.state}),40); return v; }
    case 'bc': { setTimeout(()=>emit({t:'bc',coupleId:a.cid,from:a.uid,payload:a.payload}),20); return true; }
    case 'adminStats': return {total:1061,active:743,max:1500,people:1,waiting:318,modes:{solo:1},active1:1,active7:1,new7:1,idle60:0,msgs7:0,db:1048576,db_limit_mb:20000,unread:0};
    case 'adminFeedback': return (DB.fb||[]).filter(f=>a.all||!f.done).slice().reverse(); case 'adminUsers': return [];
    case 'feedback': { DB.fb = DB.fb || []; const m = Object.values(DB.members).find(x=>x.uid===a.uid) || {}; DB.fb.push({ id: DB.fb.length+1, name: m.name || '小A', code: 'AB12CD', body: a.body, created_at: new Date().toISOString(), done:false, wip:false }); return true; }
    case 'adminReply': { const f=(DB.fb||[]).find(x=>x.id===a.id); if(f){ f.done=true; f.wip=false; f.thread=(f.thread&&f.thread.length?f.thread:[{by:'u',body:f.body,at:f.created_at}]).concat([{by:'a',body:a.body,at:new Date().toISOString()}]); f.last_at=new Date().toISOString(); } return true; }
    case 'adminFeedbackSet': { const L=DB.fb||[]; const i=L.findIndex(x=>x.id===a.id); if(i>=0){ if(a.del) L.splice(i,1); else { L[i].done=!!a.done; if(a.done) L[i].wip=false; } } return true; }
    case 'adminFeedbackWip': { const f=(DB.fb||[]).find(x=>x.id===a.id); if(f) f.wip=!!a.on; return true; }
    case 'siteNotice': return DB.notice || null;
    case 'rpc': if(page.__pg && !/^(stock_|claw_)/.test(a.fn||'')){  // 有設定 page.__pg：rpc 直接打本機 Postgres（資料庫 t）
      const fs=require('fs'), cp=require('child_process');
      const map=v=>{ for(const pg of pages) if(pg.__uid && v===pg.__uid) return pg.__pg; return v; };
      const lit=v=>v===null||v===undefined?'null':typeof v==='number'?String(v):"'"+String(map(v)).replace(/'/g,"''")+"'";
      const args=Object.entries(a.args||{}).map(([k,v])=>k+' => '+lit(v)).join(', ');
      fs.writeFileSync('/tmp/rt.sql',"select set_config('t.uid','"+page.__pg+"',false);\nselect 'RES:' || coalesce(("+a.fn+"("+args+"))::text, 'null');\n"); fs.chmodSync('/tmp/rt.sql',0o644);
      let out=''; try{ out=cp.execSync('su postgres -c "psql -q -t -A -d t -f /tmp/rt.sql" 2>&1',{encoding:'utf8'}); }catch(e){ out=String(e.stdout||e); }
      const m=out.match(/RES:(.*)/s); if(!m){ console.log('SQLERR',a.fn,out.slice(0,300)); throw new Error(out.slice(0,200)); }
      return JSON.parse(m[1].trim()); }
      // 站長後台「接回帳號」（update_113）：DB.mergeGone = [{uid, name, msgs, last}] 放假的舊帳號；admin_merge_do 只記錄在 DB.mergeLog
      if(a.fn === 'admin_merge_list'){ if(page.__notOwner) throw new Error('not_owner');
        const mem = Object.values(DB.members).map(m => ({ uid: m.user_id, name: m.name, cat: m.cat, joined: m.created_at || new Date().toISOString() }));
        return { ok: true, code: String((a.args||{}).p_code||'').toUpperCase(), members: mem, gone: DB.mergeGone || [] }; }
      if(a.fn === 'admin_merge_do'){ if(page.__notOwner) throw new Error('not_owner'); const g = a.args || {};
        (DB.mergeLog = DB.mergeLog || []).push([g.p_old, g.p_new]); DB.mergeGone = (DB.mergeGone || []).filter(x => x.uid !== g.p_old);
        return { ok: true, res: { merge: { ok: true, saves: 3, backup: 0 }, stars: 2 } }; }
      // 連結裝置（需求 docs/link_device.md）：DB.links[舊uid] = {code, exp, state, claim, dev, prefs}；憑證用 uid 假裝（mock 的 setSession 直接換 uid）
      if(/^link_(new|mine|approve|claim|poll|cancel)$/.test(a.fn||'')){ const L = DB.links = DB.links || {}, g = a.args || {}, me = page.__uid, now = Date.now();
        if(page.__noLink) throw new Error('function '+a.fn+' does not exist');
        const live = x => x && x.exp > now;
        if(a.fn==='link_new'){ if(!DB.members[me]) return {error:'no_member'}; if(JSON.stringify(g.p_prefs||null).length>16000) return {error:'too_big'};
          const code = DB.linkCode || String(Math.floor(Math.random()*1e6)).padStart(6,'0'); L[me] = {code, exp: now + 5*60e3, state:'wait', prefs:g.p_prefs||null}; return {code, exp:new Date(L[me].exp).toISOString()}; }
        if(a.fn==='link_mine'){ const x = L[me]; if(!live(x) && !(x && x.state==='ok')) return {state:'none'}; return {state:x.state==='ok1'?'ok':x.state, dev:x.dev||null, exp:new Date(x.exp).toISOString()}; }
        if(a.fn==='link_cancel'){ delete L[me]; return {ok:true}; }
        if(a.fn==='link_approve'){ const x = L[me]; if(!live(x) || x.state!=='claimed') return {error:'not_found'}; x.state = g.p_ok ? 'ok1' : 'no'; return {ok:true}; }
        if(a.fn==='link_claim'){ DB.linkFail = DB.linkFail || {}; const f = DB.linkFail[me] || 0; if(f >= 5) return {error:'slow'};
          const c = String(g.p_code||'').replace(/\D/g,''); const ent = Object.entries(L).find(([u,x]) => live(x) && x.code === c && x.state==='wait');
          if(!ent){ DB.linkFail[me] = f + 1; return {error:'bad_code'}; } if(ent[0]===me) return {error:'self'};
          Object.assign(ent[1], {state:'claimed', claim:me, dev:String(g.p_dev||'').trim().slice(0,20)}); return {ok:true}; }
        if(a.fn==='link_poll'){ const c = String(g.p_code||'').replace(/\D/g,''); const ent = Object.entries(L).find(([u,x]) => x.code === c && x.claim === me);
          if(!ent || !live(ent[1])) return {state:'none'}; const [u, x] = ent;
          if(x.state==='claimed') return {state:'wait'}; if(x.state==='no'){ x.code = null; return {state:'no'}; }
          if(x.state==='ok1'){ x.state = 'ok'; const pr = x.prefs; x.prefs = null; x.code = null; return {state:'ok', access_token:u, refresh_token:'r-'+u, expires_in:3600, user_id:u, prefs:pr}; }
          return {state:'none'}; }
      }
      if(a.fn==='full_knock'){ DB.knock=(DB.knock||0)+1; return {ok:true}; }
      if(a.fn==='admin_gift_lookup') return {ok:true, code:String(a.args&&a.args.p_code||'AB12CD').toUpperCase(), nest_at:'2026-11-20T10:00:00Z', people:[{name:'小A',cat:'pc4',joined:'2026-11-20T10:00:00Z',early:true,pj:!!DB.giftA,other:0},{name:'小B',cat:'off',joined:'2026-12-03T10:00:00Z',early:false,pj:false,other:0}]};
      if(a.fn==='admin_gift_give'){ DB.giftA = true; return {ok:true, name:a.args.p_name}; }
      // 更新 102：付款方式（測試頁可以先放 DB.pay = [{id,label,qr,url,note,on,sort}]）
      if(/^(pay_list|admin_pay_(list|save|delete))$/.test(a.fn||'')){ const P = DB.pay = DB.pay || [], g = a.args || {}, srt = (x,y)=>(x.sort-y.sort)||(x.id-y.id);
        if(a.fn==='pay_list') return P.filter(x=>x.on!==false).sort(srt).map(({id,label,qr,url,note})=>({id,label,qr,url,note}));
        if(page.__notOwner) throw new Error('not_owner');
        if(a.fn==='admin_pay_list') return P.slice().sort(srt).map(x=>({...x, on:x.on!==false}));
        if(a.fn==='admin_pay_delete'){ const i = P.findIndex(x=>x.id===g.p_id); if(i<0) return {error:'not_found'}; P.splice(i,1); return {ok:true}; }
        const l=String(g.p_label||'').trim(), q=String(g.p_qr||'').trim(), u=String(g.p_url||'').trim(), n=String(g.p_note||'').trim();
        if(!l || (!q && !u)) return {error:'empty'};
        if([...l].length>12 || [...q].length>1000 || [...u].length>500 || [...n].length>40) return {error:'too_long'};
        if(u && !u.startsWith('https://')) return {error:'bad_url'};
        if(g.p_id==null){ if(P.length>=10) return {error:'too_many'}; const id=(DB.payId=(DB.payId||0)+1); P.push({id,label:l,qr:q,url:u,note:n,on:g.p_on!==false,sort:g.p_sort||0}); return {ok:true,id}; }
        const x=P.find(x=>x.id===g.p_id); if(!x) return {error:'not_found'}; Object.assign(x,{label:l,qr:q,url:u,note:n}); if(g.p_on!=null) x.on=!!g.p_on; if(g.p_sort!=null) x.sort=g.p_sort; return {ok:true,id:x.id}; }
      // 更新 100（＋自己貼的需求 docs/thanks/self_post.md）：感謝便利貼（測試頁可以先放 DB.thanks = [{id,name,wish,reply,color,status,by,at}]、DB.thxTickets）
      if(/^(thanks_(list|redeem|mine)|admin_thanks_(add|edit|delete|ticket_new|tickets|ticket_delete|pending|review))$/.test(a.fn||'')){ const T = DB.thanks = DB.thanks || [], K = DB.thxTickets = DB.thxTickets || [], g = a.args || {}, me = 'me';
        const pub = x => ({id:x.id, name:x.name, wish:x.wish, reply:x.reply||'', color:x.color==null?null:x.color, at:x.at});
        if(a.fn==='thanks_list') return T.filter(x=>(x.status||'ok')==='ok').slice(0, 500).map(pub);
        if(a.fn==='thanks_mine') return T.filter(x=>x.by===me).slice().reverse().slice(0,20).map(x=>Object.assign(pub(x),{status:x.status}));
        if(a.fn==='thanks_redeem'){ if(page.__noRedeem) throw new Error('function thanks_redeem does not exist');
          const c = String(g.p_code||'').toUpperCase().replace(/[\s-]/g,''), k = K.find(x=>x.code===c);
          if(!k) return {error:'bad_code'}; if(k.used_at) return {error:'used'};
          if(T.some(x=>x.ticket===k.id && x.status==='wait')) return {error:'used'};
          const n = String(g.p_name||'').trim() || '匿名喵友', w = String(g.p_wish||'').trim();
          if([...n].length>12 || [...w].length>30) return {error:'too_long'};
          if(T.filter(x=>x.status!=='no').length>=500) return {error:'too_many'};
          const id = (DB.thanksId = (DB.thanksId||0)+1); T.push({id, name:n, wish:w, reply:'', color:g.p_color==null?null:g.p_color, status:'wait', by:me, ticket:k.id, at:new Date().toISOString()}); return {ok:true, id}; }
        if(page.__notOwner) throw new Error('not_owner');   // 測試「不是站長」：page.__notOwner = true
        if(a.fn==='admin_thanks_ticket_new'){ const A='23456789ABCDEFGHJKMNPQRSTUVWXYZ'; let c=''; for(let i=0;i<8;i++) c+=A[Math.floor(Math.random()*A.length)]; const id=(DB.thxTkId=(DB.thxTkId||0)+1); K.push({id, code:c, memo:String(g.p_memo||'').trim().slice(0,20), at:new Date().toISOString(), used_at:null, note_id:null}); return {ok:true, id, code:c}; }
        if(a.fn==='admin_thanks_tickets') return K.slice().reverse().slice(0,100).map(k=>{ const n = T.filter(x=>x.ticket===k.id).pop(); return Object.assign({}, k, {note_id:n?n.id:null, status:n?n.status:null}); });
        if(a.fn==='admin_thanks_ticket_delete'){ const i=K.findIndex(x=>x.id===g.p_id); if(i<0) return {error:'not_found'}; if(K[i].used_at) return {error:'used'}; K.splice(i,1); return {ok:true}; }
        if(a.fn==='admin_thanks_pending') return T.filter(x=>x.status==='wait').map(x=>({id:x.id, name:x.name, wish:x.wish, color:x.color, at:x.at}));
        if(a.fn==='admin_thanks_review'){ const x=T.find(x=>x.id===g.p_id && x.status==='wait'); if(!x) return {error:'not_found'}; const r=String(g.p_reply||'').trim(); if([...r].length>30) return {error:'too_long'};
          if(g.p_ok){ x.status='ok'; x.reply=r; x.at=new Date().toISOString(); const k=K.find(k=>k.id===x.ticket); if(k) k.used_at=x.at; } else x.status='no'; return {ok:true}; }
        if(a.fn==='admin_thanks_delete'){ const i = T.findIndex(x=>x.id===g.p_id); if(i<0) return {error:'not_found'}; T.splice(i,1); return {ok:true}; }
        const n = String(g.p_name||'').trim() || '匿名喵友', w = String(g.p_wish||'').trim(), r = String(g.p_reply||'').trim();
        if([...n].length>12 || [...w].length>30 || [...r].length>30) return {error:'too_long'};
        if(a.fn==='admin_thanks_add'){ if(T.length>=500) return {error:'too_many'}; const id = (DB.thanksId = (DB.thanksId||0)+1); T.push({id, name:n, wish:w, reply:r, color:null, status:'ok', at:new Date().toISOString()}); return {ok:true, id}; }
        const x = T.find(x=>x.id===g.p_id); if(!x) return {error:'not_found'}; Object.assign(x, {name:n, wish:w, reply:r}); if(g.p_color!==undefined) x.color=g.p_color; return {ok:true}; }
      if(a.fn==='admin_full_knocks') return {today:DB.knock||3, week:(DB.knock||3)+5, last:new Date().toISOString()};
      if(a.fn==='admin_notice_set'){ const n={is_on:!!a.args.p_on, txt:a.args.p_text||'', lite:!!a.args.p_lite}; DB.notice=n; return n; }
      // 電子寵物配對（update_122）：DB.mpb＝配對廣場、DB.mpp＝邀請。page.__noMpet = true 測後端還沒跑
      if(/^mpet_/.test(a.fn||'')){ if(page.__noMpet) throw new Error('function '+a.fn+' does not exist');
        const B = DB.mpb = DB.mpb || [], P = DB.mpp = DB.mpp || [], u = page.__uid || 'x', g = a.args || {}, pet = x => ({name:x.name, color:x.color, gen:x.gen});
        const mine = B.find(x=>x.uid===u);
        if(a.fn==='mpet_post'){ const n=String(g.p_name||'').trim(); if(!n||[...n].length>8||/[<>&"]/.test(n)) return {error:'bad_name'}; if(!['orange','white','calico','black','gray'].includes(g.p_color)) return {error:'bad_color'};
          if(mine) Object.assign(mine,{name:n,color:g.p_color,gen:g.p_gen||1,at:new Date().toISOString()}); else B.push({id:(DB.mpbId=(DB.mpbId||0)+1),uid:u,name:n,color:g.p_color,gen:g.p_gen||1,at:new Date().toISOString()}); return {ok:true}; }
        if(a.fn==='mpet_unpost'){ const i=B.indexOf(mine); if(i>=0) B.splice(i,1); P.forEach(x=>{ if(x.a===u&&x.st==='wait') x.st='gone'; }); return {ok:true}; }
        if(a.fn==='mpet_list') return B.filter(x=>x.uid!==u).slice().reverse().map(x=>({id:x.id,name:x.name,color:x.color,gen:x.gen,at:x.at}));
        if(a.fn==='mpet_propose'){ if(!mine) return {error:'not_listed'}; const t=B.find(x=>x.id===g.p_id); if(!t) return {error:'not_found'}; if(t.uid===u) return {error:'self'};
          if(P.some(x=>x.st==='wait'&&((x.a===u&&x.b===t.uid)||(x.a===t.uid&&x.b===u)))) return {error:'dup'}; P.push({id:(DB.mppId=(DB.mppId||0)+1),a:u,b:t.uid,a_pet:pet(mine),b_pet:pet(t),st:'wait',at:new Date().toISOString()}); return {ok:true}; }
        if(a.fn==='mpet_inbox') return { mine: mine ? {id:mine.id,name:mine.name,color:mine.color,gen:mine.gen,at:mine.at} : null,
          ins: P.filter(x=>x.b===u&&x.st==='wait').map(x=>({id:x.id,pet:x.a_pet,at:x.at})), outs: P.filter(x=>x.a===u&&(x.st==='wait'||x.st==='no')).map(x=>({id:x.id,pet:x.b_pet,st:x.st,at:x.at})),
          eggs: P.filter(x=>x.st==='ok'&&((x.a===u&&!x.a_got)||(x.b===u&&!x.b_got))).map(x=>({id:x.id,egg:x.egg,partner:x.a===u?x.b_pet:x.a_pet,gen:Math.max(x.a_pet.gen,x.b_pet.gen)+1})) };
        if(a.fn==='mpet_answer'){ const x=P.find(x=>x.id===g.p_id&&x.b===u); if(!x) return {error:'not_found'}; if(x.st!=='wait') return {error:'done'}; if(!g.p_ok){ x.st='no'; return {ok:true}; }
          x.st='ok'; x.egg=Math.random()<.5?x.a_pet.color:x.b_pet.color; for(let i=B.length-1;i>=0;i--) if(B[i].uid===x.a||B[i].uid===x.b) B.splice(i,1); return {ok:true, egg:x.egg}; }
        if(a.fn==='mpet_cancel'){ const x=P.find(x=>x.id===g.p_id&&x.a===u&&x.st==='wait'); if(x) x.st='gone'; return {ok:true}; }
        if(a.fn==='mpet_claim'){ const x=P.find(x=>x.id===g.p_id&&x.st==='ok'&&(x.a===u||x.b===u)); if(!x) return {error:'not_found'}; const k=x.a===u?'a_got':'b_got'; if(x[k]) return {error:'done'}; x[k]=true;
          return {ok:true, egg:x.egg, partner:x.a===u?x.b_pet:x.a_pet, gen:Math.max(x.a_pet.gen,x.b_pet.gen)+1}; }
      }
      if(a.fn==='catlife_rank') return page.__clRank || { top: [], mine: null };
      if(a.fn==='bowl_rank'){ if(page.__noBowlRank) throw new Error('function bowl_rank does not exist'); return page.__bwRank || { top: [], total: 0, mine: null }; }   // 咪的小碗排行（update_117）
      if(a.fn==='blast_rank'){ if(page.__noBlastRank) throw new Error('function blast_rank does not exist'); return page.__blRank || { top: [], total: 0, mine: null }; }   // 喵喵方塊排行（update_116）   // 貓貓的一生排行（測試頁可以設定 page.__clRank）
      // 任務限定「雪之女王喵」（docs/quest_cat.md）：quest_status／quest_tick／quest_claim。測試頁可以設 page.__noQuest = true（後端還沒做）
      if(/^quest_(status|tick|claim)$/.test(a.fn||'')){ if(page.__noQuest) throw new Error('function '+a.fn+' does not exist');
        const Q = DB.quest = DB.quest || {}, u = page.__uid || 'x', q = Q[u] = Q[u] || { days:[], games:[], plays:[], note:0, ledger:0, save:0, got:null };
        const NEED = {day:3, game:3, play:5, note:1, ledger:1, save:1, text:10, sticker:1};
        const msgs = k => DB.messages.filter(m=>m.sender===u && m.kind===k).length;
        const st = () => { const p = {day:q.days.length, game:q.games.length, play:q.plays.length, note:q.note, ledger:q.ledger, save:q.save, text:msgs('text'), sticker:msgs('sticker')};
          if(page.__qSolo){ p.text = NEED.text; p.sticker = NEED.sticker; }   // 單人小窩（update_111）：傳訊息、貼圖算完成
          Object.keys(p).forEach(k=>{ p[k]=Math.min(p[k], NEED[k]); }); const done = Object.keys(NEED).every(k=>p[k]>=NEED[k]);
          return { on:true, p, need:NEED, done, got: q.got, skip: page.__qSolo ? ['text','sticker'] : [] }; };
        if(a.fn==='quest_status') return st();
        const g = a.args || {};
        if(a.fn==='quest_tick'){ const t = String(g.p_task||''), ref = String(g.p_ref||'').slice(0,20), now = Date.now();
          if(t==='day'){ const d = new Date(now+8*3600e3).toISOString().slice(0,10); if(page.__qDay) q.days.push(page.__qDay+q.days.length); else if(!q.days.includes(d)) q.days.push(d); }
          else if(t==='game' && /^[a-z0-9]{2,20}$/.test(ref)){ if(!q.games.includes(ref)) q.games.push(ref); if(!q.plays.length || now - q.plays[q.plays.length-1] >= (page.__qGap ?? 180000)) q.plays.push(now); }
          else if(['note','ledger','save'].includes(t)) q[t]++;
          return st(); }
        if(a.fn==='quest_claim'){ const c = +g.p_color; if(!(c>=1 && c<=6)) return {error:'bad_color'}; if(q.got) return {ok:true, color:q.got, again:true}; if(!st().done) return {error:'not_done'}; q.got = c; return {ok:true, color:c}; }
      }
      if(a.fn==='maid_me') return {ok: !!page.__maid || !!page.__owner, gift: !!page.__maid};
      if(a.fn==='poorcat_me') return DB.pc || {col:null, all: !!page.__pcAll, cats: !!page.__pcAll};
      if(a.fn==='poorcat_open'){ if(page.__pcAll) return {ok:true, all:true}; DB.pc = DB.pc || {col: page.__pcCol || 8, all:false}; return {ok:true, col:DB.pc.col, new:true}; }
      if(a.fn && a.fn.startsWith('survey_')){ const fs=require('fs'), cp=require('child_process'); if(!/^survey_[a-z]+$/.test(a.fn)) return null;
      const lit=v=>v===null||v===undefined?'null':typeof v==='boolean'?String(v):typeof v==='number'?String(v):typeof v==='object'?"'"+JSON.stringify(v).replace(/'/g,"''")+"'::jsonb":"'"+String(v).replace(/'/g,"''")+"'";
      const args=Object.entries(a.args||{}).map(([k,v])=>k+' => '+lit(v)).join(', ');
      fs.writeFileSync('/tmp/rt.sql',"select set_config('t.uid','"+(process.env.SVUID||'aaaaaaaa-0000-0000-0000-000000000001')+"',false);\nselect 'RES:' || coalesce(("+a.fn+"("+args+"))::text, 'null');\n"); fs.chmodSync('/tmp/rt.sql',0o644);
      let out=''; try{ out=cp.execSync('su postgres -c "psql -q -t -A -d t -f /tmp/rt.sql" 2>&1',{encoding:'utf8'}); }catch(e){ out=String(e.stdout||e); }
      const m=out.match(/RES:(.*)/s); if(!m){ console.log('SQLERR',a.fn,out.slice(0,300)); throw new Error(out.slice(0,200)); }
      return JSON.parse(m[1].trim()); }
      if(a.fn && a.fn.startsWith('stock_')){ const SY=process.env.N8?['MEOW','PAW','TOY','CAN','FISH','SAND','NAP','NIP']:['MEOW','PAW','TOY','CAN','FISH','SAND','NAP','NIP','CLAW','TREE','COIN','TUNA','LASR','YARN','SUN','MILK','MAIL','VET','COMB','SOFA','BELL','FLY','DRIP','SAFE','WHSK','STAR','TAI','BUS','GYM','LUCK'], BASE=[520,210,128,86,64,42,35,18,310,240,150,96,74,52,28,12,132,410,46,58,88,33,24,165,275,62,38,71,29,118];
      const K=DB.stk=DB.stk||(()=>{ const ticks=[]; let p=Object.fromEntries(SY.map((s,i)=>[s,BASE[i]])); const ref={...p}; for(let i=0;i<200;i++){ p={...p}; SY.forEach(s=>{ p[s]=Math.round(p[s]*(1+(Math.random()-.48)*.012)*100)/100; }); ticks.push(p); } return {ticks,ref,acct:{},t:29910000}; })();
      const px=K.ticks[K.ticks.length-1]; const A=K.acct[page.__uid||'x']=K.acct[page.__uid||'x']||{cash:10000,hold:{},trades:[]};
      const assets=()=>Math.round((A.cash+Object.entries(A.hold).reduce((x,[k,v])=>x+v.q*px[k],0))*100)/100;
      if(a.fn==='stock_recs') return {counts:{MEOW:23,CAN:11,NIP:7,PAW:2,'<x>':9},mine:(K.rec=K.rec||['CAN'])}; if(a.fn==='stock_recommend'){ K.rec=K.rec||['CAN']; const i=K.rec.indexOf(a.args.p_sym); if(i>=0){K.rec.splice(i,1); return {ok:true,on:false};} if(K.rec.length>=3) return {ok:false,reason:'max'}; K.rec.push(a.args.p_sym); return {ok:true,on:true}; }
      if(a.fn==='stock_status') return {t:K.t,px,ref:K.ref,spark:K.ticks.slice(-30),cash:A.cash,hold:A.hold,assets:assets(),bail:0,can_bail:assets()<1000,rank:3,players:57,
        news:[{t:K.t-1,sym:'S:food',good:true,k:51,pct:2.1},{t:K.t-2,sym:'FISH',good:true,k:100+2*3,pct:1.4},{t:K.t-2,sym:'TUNA',good:false,k:100+3*2+1,pct:-1.3},{t:K.t-2,sym:'CAN',good:true,k:3,pct:4.0},{t:K.t-3,sym:'MEOW',good:false,k:0,pct:-4.2},{t:K.t-30,sym:'CAN',good:true,k:1,pct:3.1},{t:K.t-70,sym:'NAP',good:false,k:3,pct:-2.6}],trades:A.trades,
        top:[{name:'大＊',cat:'calico',assets:18230.5},{name:'<＊',cat:'x"onload="1',assets:15002},{name:'靜＊',cat:'black',assets:assets(),me:true}],nest:[],
        badges:{},nsolo:false,nprofit:2000,ncnt:2,ntotal:24000,nrank:1,nests:12,ntop:[{profit:2000,total:24000,cnt:2,me:true,who:[{name:'小＊',cat:'orange'},{name:'阿＊',cat:'gray'}]},{profit:1500,total:94500,cnt:6,who:[{name:'爸＊',cat:'black'},{name:'媽＊',cat:'calico'},{name:'哥＊',cat:'orange'}]},{profit:-320.5,total:19359,cnt:2,who:[{name:'奶＊',cat:'white'},{name:'茶＊',cat:'gray'}]}]};
      if(a.fn==='stock_history'){ const b=a.args.p_range==='3h'?5:20; const out=[]; for(let i=0;i+b<=K.ticks.length;i+=b){ const v=K.ticks.slice(i,i+b).map(x=>x[a.args.p_sym]); out.push([i,v[0],Math.max(...v),Math.min(...v),v[v.length-1]]); } return out; }
      if(a.fn==='stock_trade'){ const q=a.args.p_qty, s=a.args.p_sym, amt=px[s]*Math.abs(q); const fee=Math.ceil(amt*.1425)/100+(q<0?Math.ceil(amt*.3)/100:0); const h=A.hold[s]||{q:0,c:0};
        if(q>0){ if(amt+fee>A.cash) return {ok:false,reason:'cash'}; A.cash=Math.round((A.cash-amt-fee)*100)/100; A.hold[s]={q:h.q+q,c:h.c+amt+fee}; } else { if(-q>h.q) return {ok:false,reason:'shares'}; A.cash=Math.round((A.cash+amt-fee)*100)/100; if(h.q+q===0) delete A.hold[s]; else A.hold[s]={q:h.q+q,c:h.c*(h.q+q)/h.q}; }
        A.trades.unshift({at:Date.now()/1000|0,sym:s,qty:q,price:px[s],fee}); return {ok:true,price:px[s],fee,qty:q,cash:A.cash,hold:A.hold}; }
      return {ok:true}; }
      if(a.fn==='claw_status') return {day:new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'}),lineup:['sp_night','sp_gold','penguin','rabbit','cake','sushi','cat_orange','cat_white','cat_gray','cat_loaf','cat_sleepy','cat_heart','cat_grump','cat_wow','cat_cry','cat_bsleep','mouse','chick','bear','dog','frog','bird'],free_left:7,admin:true}; if(a.fn==='claw_pay') return {ok:true,free_left:10}; return null;
    case 'myFeedback': return DB.myFb || []; case 'fbUnread': return 0;
    case 'msgReact': { if(DB.noRx) throw new Error('function msg_react does not exist'); DB.rx = DB.rx || {}; const o = DB.rx[a.id] = DB.rx[a.id] || {}; if(a.r) o[a.uid] = a.r; else delete o[a.uid];
      setTimeout(()=>emit({t:'rx', coupleId:a.cid, m:a.id, u:a.uid, r:a.r||null}), 30); return {ok:true}; }
    case 'msgReacts': { const out = []; for(const id of a.ids||[]){ const o = (DB.rx||{})[id]; if(o) for(const u in o) out.push({m:id, u, r:o[u]}); } return out; }
    case 'fbReact': case 'adminFbReact': { const L = name === 'fbReact' ? (DB.myFb||[]) : (DB.fb||[]); const f = L.find(x=>x.id===a.id), t = f && f.thread && f.thread[a.i];
      if(!t || t.by !== (name === 'fbReact' ? 'a' : 'u')) return {error:'bad_i'}; if(a.r) t.r = a.r; else delete t.r;
      if(name === 'adminFbReact' && a.r && a.i === f.thread.length - 1){ f.done = true; f.wip = false; } (DB.rxLog = DB.rxLog || []).push([name, a.id, a.i, a.r]); return {ok:true}; }
    case 'track': { (DB.pres[a.cid]=DB.pres[a.cid]||{})[a.uid]=a.meta; page.__cid=a.cid; pres(a.cid); return true; }
  }
}

module.exports={chromium,DB,pages,op,emit};
