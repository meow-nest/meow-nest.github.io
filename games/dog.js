/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ */
// 領養小狗（12/23 站長小窩試玩）
// 小窩一起養一隻小狗（存檔 game_state "dog"，全小窩共用）。玩法像會說話的寵物：學你說話（變聲重播）、摸頭摸肚子、餵飯、洗澡、睡覺、跳起來接球、換衣服。
// 沒有貓幣、小魚乾、獎勵；也不會生病或死掉，只是肚子餓、髒了、想睡、不開心時會表現出來。
// 狗的圖是站長設計的（games/dog_art.js，品種_階段：pp 小狗、ad 長大），出生 3 天後長大。
// 「說話」：麥克風只在這個畫面開著時聽，講完一句馬上用小狗的聲音放一次，聲音只在手機的記憶體裡，放完就丟掉，不錄檔、不上傳。
(function(){
const ART = () => (window.DogArt && window.DogArt.SETS) || {};
const BREEDS = [
  { k:"shiba", n:"橘橘", d:"活潑的橘色小狗，最喜歡跳跳" },
  { k:"jack",  n:"奶油", d:"白白軟軟，咖啡色的大耳朵" },
  { k:"dach",  n:"黑豆", d:"黑黑亮亮，黃色的小眉毛" },
];
const GROW = 3 * 864e5;            // 3 天長大
const LW = 160, LH = 150, BASE = 136, CX = 80;   // 房間像素、小狗腳底的位置
const TICK = 80;                   // 動畫每格 80ms（跟原圖一樣）
const OL = "#5a3b2e";

// ---------- 小圖示（像素字串，O＝外框）----------
const ICP = { O:OL, W:"#fffaf2", w:"#f0dcc4", R:"#e5484d", r:"#b8323a", P:"#f59aa6", p:"#e56f92", Y:"#ffd24a", y:"#e0a52a", B:"#7fc4ff", b:"#4f95d6", L:"#dff3ff", G:"#5fbf7f", g:"#3f9c5f", K:"#2b1d18", N:"#c98a5a", n:"#9a6440", M:"#ffe9a8", H:"#ffffff" };
function icoSvg(rows, pal){ const P = Object.assign({}, ICP, pal||{}); const h = rows.length, w = Math.max(...rows.map(r=>r.length)); let s = "";
  rows.forEach((r,y)=>{ for(let x=0;x<r.length;x++){ const c = P[r[x]]; if(c) s += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${c}"/>`; } });
  return `<svg viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" style="width:100%;height:100%;display:block">${s}</svg>`; }
const IC = {
  bone:["..OO.....OO..",".OWWO...OWWO.","OWWWWOOOWWWWO",".OWWWWWWWWWO.","OWWWWOOOWWWWO",".OWWO...OWWO.","..OO.....OO.."],
  bowl:["...N.N.n.N...","..NnNNnNNnN..",".OOOOOOOOOOO.","OppppppppppPO","OPpPPpPPpPPPO",".OPPPPPPPPPO.","..OOOOOOOOO.."],
  soap:["......OO....",".....OLLO...","..OOO.OO....",".OLLLO..OO..","OLHLLLO.OLO.","OLLLLLO..O..","OLLLLLO.....",".OLLLO......","..OOO......."],
  moon:["...OOOO...","..OYYYO...",".OYYYO....","OYYYO.....","OYYYO.....","OYYYYO...O",".OYYYYOOYO","..OYYYYYO.","...OOOOO.."],
  ball:["..OOOOO..",".ORRRRRO.","ORRHRRRRO","ORHRRRRRO","OWWWWWWWO","ORRRRRRRO","ORRRRRRrO",".ORRRRrO.","..OOOOO.."],
  bow:["OO.....OO","OPPO.OPPO","OPPPOPPPO","OPPOpOPPO","OPPO.OPPO","OO.....OO"],
  mic:["..OOOO..",".OwwwwO.",".OwKwKO.",".OwwwwO.",".OwKwKO.",".OwwwwO.","O.OOOO.O","OO....OO",".OOOOOO.","...OO...","..OOOO.."],
  heart:["..OO.OO..",".OPPOPPO.","OPHPPPPPO","OPPPPPPPO",".OPPPPPO.","..OPPPO..","...OPO...","....O...."],
  drop:["...O...","..OLO..",".OLLLO.","OLHLLLO","OLLLLLO",".OLLLO.","..OOO.."],
  sun:["....O....",".O.OYO.O.","..OYYYO..",".OYYYYYO.","OYYYYYYYO",".OYYYYYO.","..OYYYO..",".O.OYO.O.","....O...."],
  x:["O.....O",".O...O.","..O.O..","...O...","..O.O..",".O...O.","O.....O"],
};
const ico = (k, pal) => icoSvg(IC[k], pal);

// ---------- 衣服（狗的像素格）----------
const HATS = {
  bow:{ n:"蝴蝶結", r:["OO.....OO","OPPO.OPPO","OPPPOPPPO","OPPOpOPPO","OPPO.OPPO","OO.....OO"], dx:4, dy:3 },
  beanie:{ n:"毛線帽", r:[".....OOO.....","....OWWWO....","...OOWWWOO...","..ORRRRRRRO..",".ORRrRRRrRRO.","ORRRRRRRRRRRO","OWWWWWWWWWWWO","OwWwWwWwWwWwO","OOOOOOOOOOOOO"], dy:4 },
  party:{ n:"派對帽", r:["...Y...","..OYO..","..OBO..",".OBPBO.",".OPBPO.","OBPBPBO","OPBPBPO","OOOOOOO"], dy:2 },
  flower:{ n:"小花", r:[".O.O.O.","OPOPOPO",".OPYPO.","OPPYPPO",".OPPPO.","..OOO.."], dx:6, dy:3 },
  crown:{ n:"皇冠", r:["O....O....O","OY..OYO..YO","OYYOYYYOYYO","OYYYYRYYYYO","OYYYYYYYYYO","OOOOOOOOOOO"], dy:2 },
  santa:{ n:"聖誕帽", r:["..........OWW",".......OOOOWW",".....ORRRRO..","....ORRRRRO..","...ORRRRRRRO.","..ORRRRRRRRRO","OWWWWWWWWWWWO","OWWWWWWWWWWWO","OOOOOOOOOOOOO"], dy:4 },
};
const NECKS = {
  red:{ n:"紅領巾", c:"#e5484d", d:"#b8323a", t:"band" },
  blue:{ n:"藍領巾", c:"#5aa9e6", d:"#3a7fbf", t:"band" },
  bell:{ n:"鈴鐺項圈", c:"#e56f92", d:"#b84a6c", t:"bell" },
  green:{ n:"格子圍巾", c:"#5fbf7f", d:"#3f9c5f", t:"scarf" },
};
const FOODS = [
  { k:"kib", n:"狗狗飼料", hun:30, joy:2, ic:"bowl" },
  { k:"bone", n:"小骨頭", hun:15, joy:8, ic:"bone" },
  { k:"jerky", n:"肉乾", hun:10, joy:10, ic:"jerky" },
];
IC.jerky = ["..OOOO......",".ONNNNOO....","ONnNNNNNOO..","ONNNnNNNNNO.",".OONNNnNNNNO","...OONNNNnO.",".....OOOOO.."];

// ---------- 畫狗：每一格先畫成小畫布 ----------
const CH = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const cache = {};
function setOf(k){ if(cache[k]) return cache[k]; const S = ART()[k]; if(!S) return null;
  const rgb = S.pal.map(h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)]);
  const fr = S.f.map(rows => { const c = document.createElement("canvas"); c.width = S.w; c.height = S.h; const g = c.getContext("2d"); const im = g.createImageData(S.w, S.h);
    const ext = []; let top = S.h, bot = 0;
    rows.forEach((r,y)=>{ let a = -1, b = -1; for(let x=0;x<r.length;x++){ const i = CH.indexOf(r[x]); if(i<0) continue; const o = (y*S.w+x)*4, p = rgb[i]; im.data[o]=p[0]; im.data[o+1]=p[1]; im.data[o+2]=p[2]; im.data[o+3]=255; if(a<0) a = x; b = x; } ext.push(a<0 ? null : [a,b]); if(a>=0 && y<top) top = y; if(a>=0) bot = y; });
    g.putImageData(im, 0, 0);
    let hx = 0, n = 0; for(let y=top+3;y<top+7;y++){ const e = ext[y]; if(e){ hx += (e[0]+e[1])/2; n++; } } hx = n ? hx/n : S.w/2;
    return { c, ext, top, bot, hx }; });
  const o = fr[S.c.open]; fr.forEach(f => { f.head = Math.max(f.top, o.top - (o.bot - f.bot)); });   // 頭頂（耳朵翹起來不算）
  return cache[k] = { S, fr, still: o.top };
}
function hatCanvas(k){ const key = "hat_"+k; if(cache[key]) return cache[key]; const h = HATS[k]; const w = Math.max(...h.r.map(r=>r.length));
  const c = document.createElement("canvas"); c.width = w; c.height = h.r.length; const g = c.getContext("2d");
  h.r.forEach((r,y)=>{ for(let x=0;x<r.length;x++){ const col = ICP[r[x]]; if(col){ g.fillStyle = col; g.fillRect(x,y,1,1); } } });
  return cache[key] = c; }

App.registerGame({
  id: "dog",
  owner: true,
  name: "領養小狗",
  desc: "大家一起養一隻會學你說話的小狗",
  solo: true,
  icon: () => icoSvg(IC.bone),
  mount(el, ctx){
    const { esc, SFX } = ctx;
    el.classList.add("dgRoot");
    let alive = true, S0 = null, mode = "home", raf = 0, subs = [], pend = 0, pendT = 0, lastDraw = 0;
    const me8 = () => String(ctx.me.uid||"").slice(0,8);
    const now = () => Date.now();
    const clone = o => JSON.parse(JSON.stringify(o));
    const twH = () => new Date(now() + 8*3600e3).getUTCHours();
    const nameBy = u8 => { const m = (ctx.allMembers ? ctx.allMembers() : []).find(x => String(x.uid).slice(0,8) === u8); return m ? m.name : "家人"; };

    // ---------- 存檔 ----------
    function norm(st){ if(!st || typeof st !== "object") return { v:1 }; const d = st.d; if(d && typeof d === "object"){
        if(!BREEDS.some(b=>b.k===d.b)) d.b = "shiba"; d.n = String(d.n||"小狗").slice(0,10); d.born = +d.born || now(); d.t = +d.t || now();
        d.s = d.s && typeof d.s === "object" ? d.s : {}; for(const k of ["hun","cln","eng","joy"]){ const v = +d.s[k]; d.s[k] = isFinite(v) ? Math.max(0, Math.min(100, v)) : 80; }
        d.zz = d.zz ? 1 : 0; d.w = d.w && typeof d.w === "object" ? d.w : {}; if(!HATS[d.w.h]) delete d.w.h; if(!NECKS[d.w.n]) delete d.w.n;
        st.log = Array.isArray(st.log) ? st.log.filter(x=>x && typeof x.a === "string").slice(-12) : [];
      } else delete st.d;
      return st; }
    // 現在的狀態（照時間算，睡飽了自己醒）
    function stats(d, t){ t = t || now(); let dt = Math.max(0, (t - d.t) / 3600e3); const o = Object.assign({}, d.s); let zz = d.zz;
      if(zz){ const full = Math.max(0, (100 - o.eng) / 50), a = Math.min(dt, full);
        o.eng += a*50; o.hun -= a*2.5; o.cln -= a*1.2; o.joy -= a*1; dt -= a; if(dt > 0){ zz = 0; } }
      if(!zz && dt > 0){ o.hun -= dt*5; o.cln -= dt*2.8; o.eng -= dt*5.5; o.joy -= dt*6; }
      for(const k in o) o[k] = Math.max(0, Math.min(100, o[k]));
      return Object.assign(o, { zz }); }
    const dog = () => S0 && S0.d;
    const stage = d => (now() - d.born >= GROW) ? "ad" : "pp";
    const setKey = d => d.b + "_" + stage(d);
    async function commit(a, fn){
      const ns = await ctx.update("dog", st => { st = norm(st ? clone(st) : null); if(!st.d) return undefined; const d = st.d, t = now();
        const s = stats(d, t); d.s = { hun:s.hun, cln:s.cln, eng:s.eng, joy:s.joy }; d.zz = s.zz; d.t = t;
        if(fn(d) === false) return undefined;
        for(const k in d.s) d.s[k] = Math.round(Math.max(0, Math.min(100, d.s[k]))*10)/10;
        if(a) st.log = (st.log||[]).concat([{ u: me8(), a, t }]).slice(-12);
        return st; });
      if(ns){ S0 = norm(clone(ns)); paintTop(); }
      else if(ctx.updErr && ctx.updErr()) ctx.toast("沒有存到，網路好像不太穩，等一下再試試");
      return ns; }
    function addJoy(n){ pend += n; if(!pendT) pendT = setTimeout(flushJoy, 12000); }
    function flushJoy(){ clearTimeout(pendT); pendT = 0; if(!pend || !dog()) return; const n = pend; pend = 0; commit(null, d => { d.s.joy += n; }); }

    // ---------- 聲音 ----------
    const ac = () => { try{ return SFX.audioCtx ? SFX.audioCtx() : null; }catch(e){ return null; } };
    const soundOn = () => SFX.on !== false;
    function bark(n, hi){ const c = ac(); if(!c || !soundOn()) return; const m = (hi ? 1.35 : 1) * (dog() && stage(dog()) === "pp" ? 1.25 : 1);
      for(let i=0;i<(n||1);i++){ const t = c.currentTime + i*0.2 + 0.01;
        const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.setValueAtTime(560*m, t); o.frequency.exponentialRampToValueAtTime(300*m, t+0.15);
        const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1000*m; f.Q.value = 1.3;
        const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5, t+0.015); g.gain.exponentialRampToValueAtTime(0.001, t+0.19);
        o.connect(f); f.connect(g); g.connect(c.destination); o.start(t); o.stop(t+0.22); } }
    const blip = (f, d, o) => { try{ if(SFX.tone) SFX.tone(f, d||0.08, Object.assign({ vol:0.18, type:"triangle" }, o||{})); }catch(e){} };
    const giggle = () => { [900,1150,1000,1300].forEach((f,i)=>blip(f, 0.06, { delay:i*0.07 })); };
    const chomp = () => { blip(220, 0.05, { type:"square", vol:0.12 }); };
    const splash = () => { const c = ac(); if(!c || !soundOn()) return; const t = c.currentTime, len = c.sampleRate*0.5, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0); for(let i=0;i<len;i++) d[i] = (Math.random()*2-1) * Math.pow(1-i/len, 2);
      const s = c.createBufferSource(); s.buffer = b; const f = c.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 1500; const g = c.createGain(); g.gain.value = 0.25; s.connect(f); f.connect(g); g.connect(c.destination); s.start(t); };

    // ---------- 動畫 ----------
    let clip = null, ci = 0, cT = 0, idleT = now() + 3000, fx = [], suds = [], ball = null, talkLv = 0, faceHold = 0, holdF = -1, eatT = 0, shake = 0;
    function play(name, opt){ const st = setOf(setKey(dog())); if(!st) return; const f = st.S.c[name]; if(!Array.isArray(f)) return; clip = { name, f, loop: opt && opt.loop, done: opt && opt.done, t0: now() }; ci = 0; cT = now(); }
    function frameIdx(set){ const c = set.S.c, t = now(), d = dog(), s = stats(d);
      if(mode === "talk" && talk.st === "play") return talkLv > 0.035 ? c.mouth : c.open;
      if(mode === "talk" && talk.st === "rec") return c.open;
      if(eatT > t) return Math.floor(t/140)%2 ? c.mouth : c.open;
      if(holdF >= 0 && faceHold > t) return holdF;
      if(s.zz && !clip) return c.sleepy;
      if(clip){ const step = Math.floor((t - cT) / TICK); if(step >= clip.f.length){ if(clip.loop){ cT = t; return clip.f[0]; } const dn = clip.done; clip = null; if(dn) dn(); return c.open; } return clip.f[step]; }
      if(t > idleT){ idleT = t + 4000 + Math.random()*5000; const r = Math.random();
        if(s.eng < 25) play("look"); else if(r < .45) play("bob"); else if(r < .75) play("look"); else if(r < .9) play("paw"); else play("happy");
        return frameIdx(set); }
      if(s.eng < 25 && Math.floor(t/2500)%3 === 0) return c.sleepy;
      return Math.floor(t/2600)%9 === 0 ? c.sleepy : c.open;   // 偶爾眨眼
    }

    // ---------- 房間 ----------
    function room(g, s){ const h = twH(), night = h >= 19 || h < 6, dusk = h >= 17 && h < 19;
      g.fillStyle = "#ffe9ee"; g.fillRect(0,0,LW,LH);
      g.fillStyle = "#fff4f6"; for(let x=4;x<LW;x+=12) g.fillRect(x,0,5,104);
      g.fillStyle = "#f6cdd8"; g.fillRect(0,96,LW,12); g.fillStyle = "#e3a9b8"; g.fillRect(0,95,LW,2); g.fillRect(0,107,LW,1);
      // 窗
      g.fillStyle = OL; g.fillRect(14,14,46,42); g.fillStyle = night ? "#2f2a5c" : dusk ? "#ffbe93" : "#bfe6ff"; g.fillRect(17,17,40,36);
      if(night){ g.fillStyle = "#fff3b0"; [[22,22],[44,20],[50,34],[28,40],[38,28]].forEach(([x,y])=>g.fillRect(x,y,1,1)); g.fillStyle = "#ffe48a"; g.fillRect(44,24,5,5); g.fillStyle = "#2f2a5c"; g.fillRect(46,23,4,4); }
      else { g.fillStyle = "#fff"; g.fillRect(22,26,9,3); g.fillRect(24,24,5,2); g.fillRect(42,36,10,3); g.fillRect(44,34,5,2); if(dusk){ g.fillStyle = "#ff8a5c"; g.fillRect(36,44,8,6); } }
      g.fillStyle = OL; g.fillRect(36,17,2,36); g.fillRect(17,34,40,2);
      g.fillStyle = "#f59aa6"; g.fillRect(10,12,6,48); g.fillRect(58,12,6,48); g.fillStyle = "#e56f92"; for(let y=14;y<60;y+=4){ g.fillRect(12,y,1,2); g.fillRect(60,y,1,2); }
      g.fillStyle = OL; g.fillRect(8,10,58,3);
      // 牆上的畫
      g.fillStyle = OL; g.fillRect(104,22,34,28); g.fillStyle = "#fffaf2"; g.fillRect(106,24,30,24); g.fillStyle = "#f59aa6"; [[118,32,6,5],[112,29,3,3],[117,27,3,3],[122,27,3,3],[127,29,3,3]].forEach(r=>g.fillRect(...r));
      // 地板
      g.fillStyle = "#e9bc8c"; g.fillRect(0,108,LW,LH-108);
      g.fillStyle = "#d29a68"; for(let y=114;y<LH;y+=8){ g.fillRect(0,y,LW,1); for(let x=((y/8)%2)*20; x<LW; x+=40) g.fillRect(x,y-7,1,7); }
      // 地毯
      g.fillStyle = "#e58fa6"; ell(g, CX, BASE-2, 58, 11); g.fillStyle = "#f7c2d0"; ell(g, CX, BASE-2, 55, 9); g.fillStyle = "#fbe0e8"; for(let x=CX-48;x<CX+48;x+=8) g.fillRect(x, BASE-2, 2, 1);
      // 碗
      const full = s && s.hun > 40; g.fillStyle = OL; g.fillRect(132,126,22,8); g.fillStyle = "#e56f92"; g.fillRect(133,127,20,6); g.fillStyle = "#f59aa6"; g.fillRect(133,127,20,2);
      if(full){ g.fillStyle = "#9a6440"; g.fillRect(135,124,16,3); g.fillStyle = "#c98a5a"; [[137,123],[141,123],[145,123],[148,124]].forEach(([x,y])=>g.fillRect(x,y,2,1)); }
    }
    function ell(g, cx, cy, rx, ry){ for(let y=-ry;y<=ry;y++){ const w = Math.round(rx*Math.sqrt(1-(y*y)/(ry*ry))); g.fillRect(cx-w, cy+y, w*2, 1); } }
    function pix(g, rows, x, y, k){ k = k||1; rows.forEach((r,j)=>{ for(let i=0;i<r.length;i++){ const c = ICP[r[i]]; if(c){ g.fillStyle = c; g.fillRect(Math.round(x+i*k), Math.round(y+j*k), k, k); } } }); }

    // 小狗目前在畫面上的位置（給點擊和道具用）
    let geo = null;
    function drawDog(g){ const d = dog(), set = setOf(setKey(d)); if(!set) return; const k = stage(d) === "ad" ? 4 : 3;
      const fi = frameIdx(set), F = set.fr[fi] || set.fr[0]; const W = set.S.w*k, H = set.S.h*k;
      let x0 = Math.round(CX - W/2), y0 = BASE - H;
      if(shake > now()){ x0 += (Math.floor(now()/50)%2 ? 2 : -2); }
      const lift = Math.max(0, set.still - F.top);
      g.fillStyle = "rgba(120,60,70,.18)"; ell(g, CX, BASE, Math.max(10, 26 - lift*k/2), 3);
      g.drawImage(F.c, x0, y0, W, H);
      geo = { x0, y0, k, W, H, top: y0 + F.top*k, hx: x0 + F.hx*k, F };
      // 衣服
      const w = d.w || {};
      if(w.n) neck(g, F, x0, y0, k, NECKS[w.n], set);
      if(w.h){ const hc = hatCanvas(w.h), h = HATS[w.h]; const hx = x0 + Math.round((F.hx + (h.dx||0)) - hc.width/2)*k, hy = y0 + (F.head + (h.dy||0) - hc.height)*k; g.drawImage(hc, hx, hy, hc.width*k, hc.height*k); }
    }
    const NK = { shiba_ad:13, shiba_pp:12, jack_ad:12, jack_pp:12, dach_ad:13, dach_pp:13 };
    function neck(g, F, x0, y0, k, N, set){ const ny = F.head + (NK[setKey(dog())] || 12); const e = F.ext[ny]; if(!e) return;
      const a = e[0]+1, b = e[1]-1; if(set.S.c && b - a < 4) return;
      const R = (x,y,w,h,c)=>{ g.fillStyle = c; g.fillRect(x0+x*k, y0+y*k, w*k, h*k); };
      R(a, ny, b-a+1, 2, N.c); R(a, ny+1, b-a+1, 1, N.d);
      const mid = Math.round((a+b)/2);
      if(N.t === "band"){ R(mid-2, ny+2, 5, 1, N.c); R(mid-1, ny+3, 3, 1, N.c); R(mid, ny+4, 1, 1, N.d); }
      else if(N.t === "bell"){ R(mid-1, ny+2, 3, 2, "#ffd24a"); R(mid, ny+3, 1, 1, "#b8862a"); R(mid-1, ny+2, 1, 1, "#fff6c8"); }
      else { R(a+1, ny+2, 2, 3, N.c); R(a+1, ny+4, 2, 1, N.d); for(let x=a;x<=b;x+=2) R(x, ny, 1, 1, "#ffffff"); }
    }

    // ---------- 特效 ----------
    function addFx(t, x, y, o){ fx.push(Object.assign({ t, x, y, vx:(Math.random()-.5)*0.6, vy:-0.6-Math.random()*0.4, a:now(), life:900 }, o||{})); if(fx.length > 60) fx.shift(); }
    function drawFx(g){ const t = now(); fx = fx.filter(p => t - p.a < p.life);
      for(const p of fx){ const age = (t - p.a)/16; const x = p.x + p.vx*age, y = p.y + p.vy*age + (p.gr ? p.gr*age*age : 0);
        if(p.t === "heart") pix(g, ["OO.OO","OPOPO","OPPPO",".OPO.","..O.."], x-2, y-2);
        else if(p.t === "z"){ g.fillStyle = "#7a6fb8"; const s = p.s||3; g.fillRect(x,y,s,1); g.fillRect(x+s-1-0,y+1,1,1); g.fillRect(x+1,y+2,1,1); g.fillRect(x,y+s-1,s,1); }
        else if(p.t === "crumb"){ g.fillStyle = "#9a6440"; g.fillRect(x,y,2,1); }
        else if(p.t === "drop"){ g.fillStyle = "#7fc4ff"; g.fillRect(x,y,1,3); g.fillStyle = "#dff3ff"; g.fillRect(x,y,1,1); }
        else if(p.t === "star"){ g.fillStyle = "#ffd24a"; g.fillRect(x-1,y,3,1); g.fillRect(x,y-1,1,3); }
        else if(p.t === "note"){ g.fillStyle = "#e56f92"; g.fillRect(x,y,1,4); g.fillRect(x-2,y+3,3,2); g.fillRect(x+1,y,2,1); }
        else if(p.t === "bub"){ g.fillStyle = "#ffffff"; g.fillRect(x-1,y-2,3,1); g.fillRect(x-2,y-1,1,3); g.fillRect(x+2,y-1,1,3); g.fillRect(x-1,y+2,3,1); g.fillStyle = "#dff3ff"; g.fillRect(x-1,y-1,3,3); }
        else if(p.t === "stink"){ g.fillStyle = "#9bbf6a"; const w = Math.sin(age/4)*2; g.fillRect(x+w,y,1,2); g.fillRect(x-1-w,y+2,1,2); g.fillRect(x+w,y+4,1,2); }
      } }
    function moodFx(s){ const t = now(); if(!geo || Math.random() > 0.02) return;
      if(s.zz){ addFx("z", geo.hx + 10, geo.top - 2, { vx:0.25, vy:-0.35, life:1800, s: 3 + Math.floor(Math.random()*2) }); return; }
      if(s.cln < 30) addFx("stink", geo.x0 + 10 + Math.random()*(geo.W-20), geo.top + 10, { vx:0, vy:-0.3, life:1400 });
    }
    function drawBubble(g, s){ if(!geo || s.zz || mode !== "home") return; const want = s.hun < 30 ? "bone" : s.joy < 25 ? "heart" : s.eng < 20 ? "moon" : null; if(!want) return;
      if(Math.floor(now()/3000)%3 === 2) return; const bx = geo.hx + 22, by = geo.top - 22;
      g.fillStyle = OL; g.fillRect(bx-1, by-1, 22, 16); g.fillStyle = "#fffaf2"; g.fillRect(bx, by, 20, 14); g.fillStyle = OL; g.fillRect(bx-4, by+15, 2, 2); g.fillRect(bx-7, by+18, 2, 2);
      const r = IC[want === "heart" ? "heart" : want]; pix(g, r, bx + Math.round((20 - r[0].length)/2), by + Math.round((14 - r.length)/2));
      if(want === "heart"){ g.fillStyle = OL; g.fillRect(bx+3, by+12, 14, 1); }   // 劃一條：不開心
    }

    // ---------- 主畫面 ----------
    let cv = null, g2 = null;
    function loop(){ if(!alive) return; raf = requestAnimationFrame(loop); const t = now(); if(t - lastDraw < 33) return; lastDraw = t; if(!cv || !dog()) return;
      const d = dog(), s = stats(d); g2.imageSmoothingEnabled = false;
      room(g2, s); drawDog(g2);
      if(mode === "bath") drawBath(g2);
      if(ball) drawBall(g2);
      drawFx(g2); moodFx(s); drawBubble(g2, s);
      if(s.zz && mode === "home"){ g2.fillStyle = "rgba(24,20,60,.45)"; g2.fillRect(0,0,LW,LH); g2.fillStyle = "rgba(255,240,180,.25)"; g2.fillRect(17,17,40,36); drawFx(g2); }
    }

    function shell(){
      el.innerHTML = `<div class="dgTop"><button class="dgName" id="dgName"></button><span class="dgAge" id="dgAge"></span><button class="dgMore" id="dgMore">⋯</button></div>
        <div class="dgMeters" id="dgMeters"></div>
        <div class="dgStage" id="dgStage"><canvas id="dgCv" width="${LW}" height="${LH}"></canvas><div class="dgSay" id="dgSay"></div><div class="dgLog" id="dgLog"></div></div>
        <div class="dgTray" id="dgTray"></div>
        <div class="dgBar" id="dgBar"></div>`;
      cv = el.querySelector("#dgCv"); g2 = cv.getContext("2d");
      bindStage();
      el.querySelector("#dgName").addEventListener("click", rename);
      el.querySelector("#dgMore").addEventListener("click", more);
      paintTop(); paintBar(); }
    function say(t, ms){ const b = el.querySelector("#dgSay"); if(!b) return; b.textContent = t; b.classList.add("on"); clearTimeout(say._t); say._t = setTimeout(()=>b.classList.remove("on"), ms||1800); }
    function paintTop(){ const d = dog(); if(!d || !el.querySelector("#dgName")) return; const s = stats(d), days = Math.floor((now()-d.born)/864e5)+1;
      el.querySelector("#dgName").innerHTML = `${esc(d.n)}<i>✎</i>`;
      el.querySelector("#dgAge").textContent = `第 ${days} 天・${stage(d) === "ad" ? "長大了" : "小狗狗"}${s.zz ? "・睡覺中" : ""}`;
      const M = [["hun","肚子","bone"],["cln","乾淨","soap"],["eng","精神","moon"],["joy","開心","heart"]];
      el.querySelector("#dgMeters").innerHTML = M.map(([k,n,ic])=>{ const v = Math.round(s[k]); return `<div class="dgM ${v<30?"low":""}"><span class="dgMi">${ico(ic)}</span><span class="dgMb"><i style="width:${v}%"></i></span><span class="dgMn">${n}</span></div>`; }).join("");
      const lg = (S0.log||[]).filter(x => x.u !== me8() && now() - x.t < 12*3600e3).slice(-1)[0], L = el.querySelector("#dgLog");
      const AN = { feed:"餵過飯", bath:"洗過澡", sleep:"哄睡過", wake:"叫醒過", play:"陪玩過", wear:"換過衣服", adopt:"把牠帶回家", pet:"摸過牠" };
      if(L) L.innerHTML = lg && AN[lg.a] ? `${esc(nameBy(lg.u))} ${ago(lg.t)}${AN[lg.a]}` : "";
    }
    const ago = t => { const m = Math.floor((now()-t)/6e4); return m < 1 ? "剛剛" : m < 60 ? `${m} 分鐘前` : `${Math.floor(m/60)} 小時前`; };
    function paintBar(){ const s = stats(dog()); const B = [["feed","餵飯","bowl"],["bath","洗澡","soap"],["sleep", s.zz ? "叫醒" : "睡覺", s.zz ? "sun" : "moon"],["ball","接球","ball"],["wear","換裝","bow"],["talk", mode === "talk" ? "停止" : "說話","mic"]];
      el.querySelector("#dgBar").innerHTML = B.map(([k,n,ic])=>`<button class="dgB ${mode===k?"on":""}" data-a="${k}"><span class="dgBi">${ico(ic)}</span><b>${n}</b></button>`).join("");
      el.querySelectorAll("#dgBar [data-a]").forEach(b => b.addEventListener("click", () => act(b.dataset.a)));
    }
    function setMode(m){ if(mode === "talk" && m !== "talk") micOff(); if(mode === "ball" && m !== "ball") ball = null; mode = m; el.querySelector("#dgTray").innerHTML = ""; el.classList.toggle("dgBath", m === "bath"); paintBar(); }
    function act(a){ SFX.tap && SFX.tap(); const s = stats(dog());
      if(a === mode){ setMode("home"); return; }
      if(s.zz && a !== "sleep"){ say("噓…牠在睡覺，先叫醒牠吧"); return; }
      if(a === "feed") openFeed();
      else if(a === "bath") openBath();
      else if(a === "sleep") toggleSleep();
      else if(a === "ball") openBall();
      else if(a === "wear") openWear();
      else if(a === "talk") openTalk();
    }

    // ---------- 摸摸 ----------
    function toRoom(e){ const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * LW, y: (e.clientY - r.top) / r.height * LH }; }
    function zone(p){ if(!geo) return null; const F = geo.F, ry = Math.floor((p.y - geo.y0)/geo.k), rx = (p.x - geo.x0)/geo.k; const e = F.ext[ry]; if(!e || rx < e[0]-1 || rx > e[1]+1) return null;
      const rel = (ry - F.top) / (geo.H/geo.k - F.top); return rel < .45 ? "head" : rel < .82 ? "belly" : "feet"; }
    function bindStage(){ let down = null, moved = 0, last = null, rubT = 0;
      cv.addEventListener("pointerdown", e => { const p = toRoom(e); down = { p, t: now(), z: zone(p) }; moved = 0; last = p; if(mode === "bath") scrub(p); });
      cv.addEventListener("pointermove", e => { if(!down) return; const p = toRoom(e); moved += Math.hypot(p.x-last.x, p.y-last.y); last = p;
        if(mode === "bath"){ scrub(p); return; }
        if(mode === "home" && zone(p) && moved > 14 && now() - rubT > 220){ rubT = now(); rub(p); } });
      const up = e => { if(!down) return; const d = down; down = null; if(moved > 10) return; tapAt(d.p, d.z); };
      cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", () => { down = null; });
    }
    function tapAt(p, z){ const s = stats(dog());
      if(mode === "ball"){ jumpCatch(); return; }
      if(mode === "bath" || mode === "talk" || !z) return;
      if(s.zz){ holdF = setOf(setKey(dog())).S.c.look[4] ?? -1; faceHold = now() + 500; say("Zzz…（翻個身繼續睡）"); return; }
      if(z === "head"){ play("happy"); addFx("heart", geo.hx, geo.top+2); addFx("heart", geo.hx+6, geo.top+6); bark(1, true); addJoy(1); say(pick(["嘿嘿～","最喜歡摸頭了","汪！"])); }
      else if(z === "belly"){ play("paw"); giggle(); addFx("note", geo.hx+12, geo.top+20); addJoy(1); say(pick(["好癢喔哈哈","肚肚不要啦～","嘻嘻嘻"])); }
      else { play("jump", { done: () => bark(2) }); addFx("star", geo.hx-10, BASE-6); addFx("star", geo.hx+10, BASE-6); say("汪汪！"); }
    }
    function rub(p){ if(stats(dog()).zz) return; addFx("heart", p.x, p.y-4); if(!clip || clip.name !== "happy") play("happy"); addJoy(0.5); if(Math.random() < .15){ blip(700+Math.random()*300, 0.05); } }
    const pick = a => a[Math.floor(Math.random()*a.length)];

    // ---------- 餵飯 ----------
    function openFeed(){ setMode("feed"); const s = stats(dog());
      el.querySelector("#dgTray").innerHTML = `<div class="dgTrayH">要吃什麼呢？</div><div class="dgFoods">${FOODS.map((f,i)=>`<button class="dgFood" data-f="${i}"><span>${ico(f.ic)}</span><b>${f.n}</b></button>`).join("")}</div>`;
      el.querySelectorAll("[data-f]").forEach(b => b.addEventListener("click", () => feed(FOODS[+b.dataset.f], b)));
      if(s.hun > 92) say("我好飽喔～");
    }
    let feeding = false;
    async function feed(f, btn){ if(feeding) return; const s = stats(dog());
      if(s.hun > 95){ play("look"); say("吃不下了啦…"); return; }
      feeding = true; SFX.tap && SFX.tap();
      // 食物飛到嘴巴
      const r = btn.getBoundingClientRect(), cr = cv.getBoundingClientRect(); const fly = document.createElement("div"); fly.className = "dgFly"; fly.innerHTML = ico(f.ic);
      el.appendChild(fly); const er = el.getBoundingClientRect(); fly.style.left = (r.left - er.left + r.width/2 - 18) + "px"; fly.style.top = (r.top - er.top + 4) + "px";
      const mx = cr.left - er.left + (geo.hx / LW) * cr.width - 18, my = cr.top - er.top + ((geo.top + geo.k*9) / LH) * cr.height - 18;
      requestAnimationFrame(() => { fly.style.transform = `translate(${mx - parseFloat(fly.style.left)}px, ${my - parseFloat(fly.style.top)}px) scale(.55)`; });
      setTimeout(() => { fly.remove(); eatT = now() + 1300; const t0 = now(); const iv = setInterval(() => { if(now() > eatT){ clearInterval(iv); return; } chomp(); addFx("crumb", geo.hx + (Math.random()-.5)*10, geo.top + geo.k*10, { vy:0.2, gr:0.01, life:700 }); }, 280); }, 450);
      setTimeout(async () => { feeding = false; play("happy"); addFx("heart", geo.hx, geo.top); bark(1, true); say(pick(["好好吃！","謝謝你～","還想要（舔舔）"]));
        await commit("feed", d => { d.s.hun += f.hun; d.s.joy += f.joy; }); }, 1850);
    }

    // ---------- 洗澡 ----------
    function openBath(){ setMode("bath"); suds = []; el.querySelector("#dgTray").innerHTML = `<div class="dgTrayH">用手指在小狗身上搓一搓 <span id="dgSudN"></span></div><div class="dgRow"><button class="dgBtn" id="dgRinse" disabled>沖水</button><button class="dgBtn ghost" id="dgBathX">先不要</button></div>`;
      el.querySelector("#dgRinse").addEventListener("click", rinse); el.querySelector("#dgBathX").addEventListener("click", () => setMode("home")); say("要洗香香囉～"); }
    function scrub(p){ if(!geo || zone(p) === null || suds.length >= 36) return; if(suds.some(b => Math.hypot(b.x-p.x, b.y-p.y) < 5)) return;
      suds.push({ x: p.x, y: p.y, r: 3 + Math.random()*2 }); blip(1400+Math.random()*500, 0.03, { vol:0.08 });
      const n = Math.min(100, Math.round(suds.length/24*100)), sn = el.querySelector("#dgSudN"); if(sn) sn.textContent = n + "%";
      if(suds.length >= 24){ const b = el.querySelector("#dgRinse"); if(b) b.disabled = false; } }
    function drawBath(g){ // 澡盆＋泡泡
      for(const b of suds){ const ox = Math.round(Math.sin(now()/400 + b.x)*0.6); g.fillStyle = "#ffffff"; ell(g, b.x+ox, b.y, b.r, b.r); g.fillStyle = "#dff3ff"; g.fillRect(b.x+ox-1, b.y-1, 1, 1); }
      g.fillStyle = OL; g.fillRect(CX-46, BASE-26, 92, 30); g.fillStyle = "#bfe6ff"; g.fillRect(CX-44, BASE-24, 88, 26); g.fillStyle = "#7fc4ff"; g.fillRect(CX-44, BASE-24, 88, 3);
      g.fillStyle = "#ffffff"; for(let x=CX-44;x<CX+44;x+=7) ell(g, x+3, BASE-25, 3, 2);
      g.fillStyle = OL; g.fillRect(CX-40, BASE+4, 4, 4); g.fillRect(CX+36, BASE+4, 4, 4); }
    async function rinse(){ const b = el.querySelector("#dgRinse"); if(b) b.disabled = true; splash();
      for(let i=0;i<40;i++) setTimeout(() => addFx("drop", geo.x0 + Math.random()*geo.W, geo.top - 20, { vx:0, vy:1.6, life:600 }), i*30);
      setTimeout(() => { suds = []; shake = now() + 700; for(let i=0;i<14;i++) addFx("drop", geo.hx, geo.top + 30, { vx:(Math.random()-.5)*3, vy:-1-Math.random(), gr:0.05, life:700 }); }, 1300);
      setTimeout(async () => { setMode("home"); play("happy"); addFx("star", geo.hx-14, geo.top+6); addFx("star", geo.hx+14, geo.top+10); bark(1, true); say("香香的！");
        await commit("bath", d => { d.s.cln = 100; d.s.joy += 6; }); }, 2100); }

    // ---------- 睡覺 ----------
    async function toggleSleep(){ const s = stats(dog());
      if(s.zz){ await commit("wake", d => { d.zz = 0; }); play("jump"); say(s.eng > 80 ? "早安！睡飽了～" : "嗚…還好睏…"); paintBar(); return; }
      if(s.eng > 85){ play("look"); say("我還不想睡！"); return; }
      await commit("sleep", d => { d.zz = 1; }); say("晚安…Zzz"); paintBar(); }

    // ---------- 接球 ----------
    let streak = 0, best = 0, jumpAt = 0;
    function openBall(){ const s = stats(dog()); if(s.eng < 12){ say("好累…想先睡一下"); return; } setMode("ball"); streak = 0;
      el.querySelector("#dgTray").innerHTML = `<div class="dgTrayH">球飛到頭上的時候，按小狗跳起來接！</div><div class="dgRow"><span class="dgStreak" id="dgStk">連續接到 0 次</span><button class="dgBtn ghost" id="dgBallX">不玩了</button></div>`;
      el.querySelector("#dgBallX").addEventListener("click", endBall); setTimeout(throwBall, 600); }
    function throwBall(){ if(mode !== "ball" || !alive) return; const fromR = Math.random() < .5, sp = 0.92 + Math.random()*0.16;
      const vy = 1.8 + Math.random()*0.25, fr = vy / 0.045, vx = (CX + 6 + (Math.random()-.5)*16) / fr * sp;
      ball = { x: fromR ? LW+6 : -6, y: BASE - 22, vx: (fromR ? -1 : 1) * vx, vy: -vy, t: now(), caught: false, gone: false }; blip(500, 0.06); }
    function drawBall(g){ const b = ball; if(!b) return;
      if(!b.caught){ b.x += b.vx; b.y += b.vy; b.vy += 0.045; if(b.y > BASE - 4){ b.y = BASE - 4; b.vy *= -0.4; b.vx *= 0.8; if(!b.gone){ b.gone = true; streak = 0; stk(); say(pick(["沒接到～","再來一次！","哎呀"])); setTimeout(()=>{ if(mode==="ball"){ ball = null; throwBall(); } }, 1100); } } }
      else { b.x = geo.hx; b.y = geo.top + geo.k*11; }
      pix(g, IC.ball, b.x - 4, b.y - 4);
      // 提示圈：球快到頭上時
      if(!b.caught && !b.gone && geo && Math.abs(b.x - geo.hx) < 18 && b.y < geo.top + 10){ g.fillStyle = "rgba(255,210,74,.5)"; g.fillRect(b.x-7, b.y+6, 14, 1); }
    }
    function jumpCatch(){ if(now() - jumpAt < 700) return; jumpAt = now(); play("jump"); const b = ball; if(!b || b.caught || b.gone) return;
      // 跳起來最高時看球在不在嘴巴附近
      setTimeout(() => { if(!ball || ball !== b || b.caught || b.gone || !geo) return; const mx = geo.hx, my = geo.top + geo.k*9;
        if(Math.abs(b.x - mx) < 16 && Math.abs(b.y - my) < 22){ b.caught = true; streak++; best = Math.max(best, streak); stk(); bark(1, true); addFx("star", mx-8, my-6); addFx("star", mx+8, my-6); say(streak >= 5 ? `好厲害！連續 ${streak} 次` : pick(["接到了！","汪！","再丟一次！"]));
          setTimeout(()=>{ if(mode === "ball"){ ball = null; throwBall(); } }, 900); } }, 260); }
    function stk(){ const e = el.querySelector("#dgStk"); if(e) e.textContent = `連續接到 ${streak} 次`; }
    async function endBall(){ const n = best; setMode("home"); if(n > 0){ await commit("play", d => { d.s.joy += Math.min(20, 4 + n*2); d.s.eng -= Math.min(15, 3 + n); }); say("好好玩！"); } best = 0; }

    // ---------- 換裝 ----------
    function openWear(){ setMode("wear"); const w = dog().w || {};
      const hb = Object.entries(HATS).map(([k,h])=>`<button class="dgW ${w.h===k?"on":""}" data-h="${k}"><span>${icoSvg(h.r)}</span><b>${h.n}</b></button>`).join("");
      const nb = Object.entries(NECKS).map(([k,n])=>`<button class="dgW ${w.n===k?"on":""}" data-n="${k}"><span class="dgSw" style="background:${n.c};box-shadow:inset 0 -4px 0 ${n.d}"></span><b>${n.n}</b></button>`).join("");
      el.querySelector("#dgTray").innerHTML = `<div class="dgTrayH">頭上</div><div class="dgWs"><button class="dgW ${!w.h?"on":""}" data-h=""><span>${ico("x")}</span><b>不戴</b></button>${hb}</div>
        <div class="dgTrayH">脖子</div><div class="dgWs"><button class="dgW ${!w.n?"on":""}" data-n=""><span>${ico("x")}</span><b>不戴</b></button>${nb}</div>`;
      el.querySelectorAll("[data-h]").forEach(b => b.addEventListener("click", () => wear("h", b.dataset.h)));
      el.querySelectorAll("[data-n]").forEach(b => b.addEventListener("click", () => wear("n", b.dataset.n))); }
    async function wear(k, v){ SFX.select && SFX.select(); const d = dog(); d.w = Object.assign({}, d.w); if(v) d.w[k] = v; else delete d.w[k]; play("happy"); addFx("star", geo.hx, geo.top);
      el.querySelectorAll(`[data-${k}]`).forEach(b => b.classList.toggle("on", b.dataset[k] === v));
      await commit("wear", dd => { dd.w = Object.assign({}, dd.w); if(v) dd.w[k] = v; else delete dd.w[k]; }); }

    // ---------- 學你說話 ----------
    const talk = { st: "off", stream: null, src: null, proc: null, sink: null, pre: [], chunks: [], sil: 0, nf: 0.01, len: 0, an: null, buf: null };
    async function openTalk(){ setMode("talk");
      el.querySelector("#dgTray").innerHTML = `<div class="dgTalk"><div class="dgTalkS" id="dgTalkS">打開麥克風中…</div><div class="dgNoRec">聲音只在你的手機上，小狗學完就忘記，不會錄下來也不會上傳</div></div>`;
      try{ await micOn(); talkTxt("說點什麼吧～小狗在聽"); }
      catch(e){ talkTxt(e && e.name === "NotAllowedError" ? "沒有麥克風權限，要到瀏覽器設定打開喔" : "麥克風打不開，換個瀏覽器試試"); setTimeout(()=>{ if(mode === "talk") setMode("home"); }, 2600); } }
    const talkTxt = t => { const e = el.querySelector("#dgTalkS"); if(e) e.textContent = t; };
    async function micOn(){ const c = ac(); if(!c) throw new Error("noac"); if(c.state !== "running") await c.resume().catch(()=>{});
      talk.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation:true, noiseSuppression:true, autoGainControl:true } });
      if(!alive || mode !== "talk"){ talk.stream.getTracks().forEach(t=>t.stop()); talk.stream = null; return; }
      talk.src = c.createMediaStreamSource(talk.stream); talk.proc = c.createScriptProcessor(2048, 1, 1); talk.sink = c.createGain(); talk.sink.gain.value = 0;
      talk.src.connect(talk.proc); talk.proc.connect(talk.sink); talk.sink.connect(c.destination);
      talk.st = "idle"; talk.pre = []; talk.nf = 0.01;
      talk.proc.onaudioprocess = e => { if(talk.st === "off" || talk.st === "play" || talk.st === "wait") return; const d = new Float32Array(e.inputBuffer.getChannelData(0)); let r = 0; for(let i=0;i<d.length;i++) r += d[i]*d[i]; r = Math.sqrt(r/d.length);
        const th = Math.max(0.018, talk.nf*3.2), ms = d.length / c.sampleRate * 1000;
        if(talk.st === "idle"){ talk.nf = talk.nf*0.97 + Math.min(r, 0.05)*0.03; talk.pre.push(d); if(talk.pre.length > 6) talk.pre.shift();
          if(r > th){ talk.st = "rec"; talk.chunks = talk.pre.slice(); talk.pre = []; talk.sil = 0; talk.len = 0; talkTxt("在聽…"); } return; }
        if(talk.st === "rec"){ talk.chunks.push(d); talk.len += ms; talk.sil = r < th*0.7 ? talk.sil + ms : 0;
          if(talk.sil > 700 || talk.len > 7000) repeat(c); } };
    }
    function repeat(c){ const ch = talk.chunks; talk.chunks = []; if(talk.len < 300){ talk.st = "idle"; talkTxt("說點什麼吧～小狗在聽"); return; }
      // 去掉最後的安靜
      let keep = ch.length - Math.max(0, Math.floor((talk.sil - 150) / (2048 / c.sampleRate * 1000))); keep = Math.max(1, keep);
      const n = ch.slice(0, keep).reduce((a,b)=>a+b.length, 0), buf = c.createBuffer(1, n, c.sampleRate), out = buf.getChannelData(0); let o = 0; for(const b of ch.slice(0, keep)){ out.set(b, o); o += b.length; }
      talk.st = "play"; talkTxt(`${dog().n} 在學你說話～`);
      const s = c.createBufferSource(); s.buffer = buf; s.playbackRate.value = stage(dog()) === "pp" ? 1.7 : 1.5;
      const an = c.createAnalyser(); an.fftSize = 512; const g = c.createGain(); g.gain.value = 1.4; s.connect(an); an.connect(g); g.connect(c.destination);
      talk.an = an; const arr = new Float32Array(an.fftSize);
      const meter = () => { if(talk.st !== "play") { talkLv = 0; return; } an.getFloatTimeDomainData(arr); let r = 0; for(let i=0;i<arr.length;i++) r += arr[i]*arr[i]; talkLv = Math.sqrt(r/arr.length); requestAnimationFrame(meter); }; meter();
      s.onended = () => { talkLv = 0; talk.an = null; try{ s.disconnect(); an.disconnect(); g.disconnect(); }catch(e){} if(talk.st === "off") return; talk.st = "wait"; addFx("note", geo.hx+10, geo.top); addJoy(1);
        setTimeout(() => { if(talk.st === "wait"){ talk.st = "idle"; talk.pre = []; talkTxt("再說一句～"); } }, 450); };
      s.start(); }
    function micOff(){ talk.st = "off"; talkLv = 0; try{ if(talk.proc){ talk.proc.onaudioprocess = null; talk.proc.disconnect(); } if(talk.src) talk.src.disconnect(); if(talk.sink) talk.sink.disconnect(); }catch(e){}
      if(talk.stream) talk.stream.getTracks().forEach(t => t.stop()); talk.stream = talk.src = talk.proc = talk.sink = null; talk.pre = []; talk.chunks = []; }

    // ---------- 改名字、其他 ----------
    async function rename(){ const d = dog(); const v = await ctx.askText("幫小狗取名字", d.n, 8); if(v == null) return; const n = String(v).trim().slice(0, 8); if(!n || n === d.n) return;
      await commit("rename", dd => { dd.n = n; }); say(`我叫 ${n}！`); bark(2, true); }
    function more(){ const o = document.createElement("div"); o.className = "careModal dgSheetM";
      o.innerHTML = `<div class="cmBox"><h3>${esc(dog().n)}</h3><p class="dgHow">・摸頭、摸肚子、按腳腳都有不同反應，手指在牠身上滑來滑去是摸摸<br>・按「說話」對牠講話，牠會用小狗的聲音學你<br>・肚子餓、髒了、想睡、不開心的時候頭上會冒泡泡<br>・出生 3 天就會長大<br>・小窩裡大家養同一隻，誰照顧過上面會寫</p><button class="dgBtn" data-x>知道了</button></div>`;
      document.body.appendChild(o); o.addEventListener("click", e => { if(e.target === o || e.target.closest("[data-x]")) o.remove(); }); }

    // ---------- 領養中心 ----------
    let adoptRaf = 0, iAdopted = false;
    function adoptView(){ mode = "adopt"; let sel = 0;
      el.innerHTML = `<div class="dgAdopt"><div class="dgAdH">${icoSvg(IC.bone)}<b>小狗領養中心</b></div><p class="dgAdP">選一隻小狗帶回小窩，大家一起照顧牠</p>
        <div class="dgBreeds">${BREEDS.map((b,i)=>`<button class="dgBreed ${i===sel?"on":""}" data-i="${i}"><canvas width="22" height="30"></canvas><b>${b.n}</b><small>${b.d}</small></button>`).join("")}</div>
        <button class="dgBtn big" id="dgAdoptGo">帶牠回家</button><div class="dgNoRec">之後會有更多小狗喔</div></div>`;
      const cvs = [...el.querySelectorAll(".dgBreed canvas")];
      const draw = () => { if(!alive || mode !== "adopt") return; adoptRaf = requestAnimationFrame(draw); const t = now();
        cvs.forEach((c,i) => { const set = setOf(BREEDS[i].k + "_pp"); if(!set) return; c.width = set.S.w; c.height = set.S.h; const g = c.getContext("2d"); const f = i === sel ? set.S.c.happy : set.S.c.bob; const fi = f[Math.floor(t/TICK + i*3) % f.length]; g.clearRect(0,0,c.width,c.height); g.drawImage(set.fr[fi].c, 0, 0); }); };
      draw();
      el.querySelectorAll(".dgBreed").forEach(b => b.addEventListener("click", () => { sel = +b.dataset.i; SFX.select && SFX.select(); bark(1, true); el.querySelectorAll(".dgBreed").forEach(x => x.classList.toggle("on", x === b)); }));
      el.querySelector("#dgAdoptGo").addEventListener("click", async () => { const B = BREEDS[sel]; const v = await ctx.askText("幫牠取個名字", B.n, 8); if(v == null) return; const n = String(v).trim().slice(0,8) || B.n;
        iAdopted = true; const ns = await ctx.update("dog", st => { st = norm(st ? clone(st) : null); if(st.d) return undefined; const t = now(); st.d = { b: B.k, n, born: t, t, s: { hun: 80, cln: 90, eng: 90, joy: 85 }, zz: 0, w: {}, by: me8() }; st.log = [{ u: me8(), a: "adopt", t }]; return st; });
        if(ns){ S0 = norm(clone(ns)); }
        else { iAdopted = false; const cur = await ctx.getState("dog").catch(()=>null); S0 = norm(cur ? clone(cur.state) : null); if(S0.d) ctx.toast(`家人已經領養了 ${S0.d.n}！`); else { ctx.toast("沒有成功，再試一次"); return; } }
        cancelAnimationFrame(adoptRaf); homeView(true); });
    }

    function homeView(fresh){ mode = "home"; shell(); cancelAnimationFrame(raf); loop();
      if(fresh){ setTimeout(() => { play("jump"); bark(2, true); for(let i=0;i<6;i++) setTimeout(()=>addFx("heart", geo ? geo.hx + (Math.random()-.5)*30 : CX, geo ? geo.top : 60), i*120); say(`我是 ${dog().n}，請多多指教！`, 2600); }, 300); }
      const d = dog(), key = "mw_dogGrow_" + d.born; if(stage(d) === "ad"){ try{ if(!localStorage.getItem(key)){ localStorage.setItem(key, "1"); setTimeout(() => { play("jump"); say(`${d.n} 長大了！`, 3000); for(let i=0;i<8;i++) setTimeout(()=>addFx("star", CX + (Math.random()-.5)*60, 40 + Math.random()*40), i*100); }, 600); } }catch(e){} }
    }
    function render(){ if(!alive) return; if(dog()) homeView(); else adoptView(); }

    // 狀態條每 30 秒更新
    const timer = setInterval(() => { if(dog() && mode !== "adopt"){ paintTop(); if(mode === "home") paintBar(); } }, 30000);
    const onVis = () => { if(document.hidden){ if(mode === "talk") setMode("home"); flushJoy(); } };
    document.addEventListener("visibilitychange", onVis);
    (async () => {
      const cur = await ctx.getState("dog").catch(()=>null); S0 = norm(cur ? clone(cur.state) : null); render();
      subs.push(ctx.onState("dog", st => { const had = !!dog(); S0 = norm(clone(st||{})); if(!had && dog() && mode === "adopt" && !iAdopted){ cancelAnimationFrame(adoptRaf); homeView(); ctx.toast(`家人領養了 ${dog().n}！`); } else if(dog() && mode !== "adopt"){ paintTop(); if(mode === "home") paintBar(); } }));
    })();
    if(ctx.__mockDbg !== false && window.__mock) window.__dog = { get S(){ return S0; }, stats: () => dog() && stats(dog()), play, mode: () => mode, act, say, age: ms => { S0.d.born -= ms; }, ball: () => ball, geo: () => geo, jump: jumpCatch, set: (k,v) => { S0.d.s[k] = v; S0.d.t = now(); }, talk: () => talk.st, born: ms => commit(null, d => { d.born -= ms; }), breed: (b, ad) => commit(null, d => { d.b = b; d.born = ad ? now() - 4*864e5 : now(); }), view: () => homeView() };
    this._cleanup = () => { alive = false; cancelAnimationFrame(raf); cancelAnimationFrame(adoptRaf); clearInterval(timer); micOff(); flushJoy(); subs.forEach(u => u && u()); document.removeEventListener("visibilitychange", onVis); el.classList.remove("dgRoot", "dgBath"); };
  },
  unmount(){ if(this._cleanup) this._cleanup(); },
});
})();
