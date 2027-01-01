/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
/* 存下卡片：收藏卡（1080x1350）和手機桌布（1080x2400）。全部在手機上畫，不上傳。UR 另外有影片和 GIF（tools/gacha/vsave.js＋vsave.py 先做好）。 */
window.CardSave=(()=>{
const TH=[['#f4e3df','#c98a9b','#583846'],['#fde0e6','#e0708c','#5c2c3c'],['#e2dcf6','#8c7cc4','#3c3468'],['#fbe2c0','#c8643c','#5a2418'],['#d4ecf4','#4c94b8','#1c4660'],['#e6ead0','#7c9454','#3c4426'],['#d6d8f0','#4c5c9c','#1c2450'],['#e0ecf6','#6c94cc','#2c4468'],['#f0e6d2','#a87c4c','#4a3424'],['#d8f0dc','#489c68','#1c4430'],['#e8dcf4','#9468c0','#40285c'],['#f6e8d8','#b88c68','#5a3c34'],['#f4e6d6','#b8845c','#54382c'],['#f8ccd2','#e8283c','#4a1c28']];
const F='C11F,C11,"Noto Sans TC",sans-serif';let fontP;
const font=()=>fontP||(fontP=(async()=>{try{const f=new FontFace('C11F','url(../../fonts/Cubic_11.woff2)');await f.load();document.fonts.add(f)}catch(e){}})());
const img=s=>new Promise((y,n)=>{const i=new Image;i.onload=()=>y(i);i.onerror=n;i.src=s});
const dark=c=>'#'+[1,3,5].map(i=>Math.round(parseInt(c.substr(i,2),16)*.93).toString(16).padStart(2,'0')).join('');
const paw=(g,x,y,r)=>{const e=(a,b,p,q)=>{g.beginPath();g.ellipse(a,b,p,q,0,0,7);g.fill()};e(x,y+r*.25,r,r*.75);[[-1.05,-.55],[-.38,-1.1],[.38,-1.1],[1.05,-.55]].forEach(([a,b])=>e(x+a*r,y+b*r,r*.36,r*.42))};
const base=(W,H,bg)=>{const c=document.createElement('canvas'),g=c.getContext('2d');c.width=W;c.height=H;g.fillStyle=bg;g.fillRect(0,0,W,H);g.fillStyle=dark(bg);for(let j=0;j<=H/90;j++)for(let i=-1;i<=W/120;i++)paw(g,i*120+60+(j%2)*60,j*90+45,11);g.imageSmoothingEnabled=false;g.textBaseline='top';return[c,g]};
const put=(g,m,x,y,k)=>{const s=document.createElement('canvas'),q=s.getContext('2d');s.width=104;s.height=144;q.drawImage(m,0,0,104,144);q.globalCompositeOperation='source-in';q.fillStyle='rgba(0,0,0,.27)';q.fillRect(0,0,104,144);g.drawImage(s,x+8,y+12,104*k,144*k);g.drawImage(m,x,y,104*k,144*k)};
const L=s=>window.GT?GT(s):s;   // 網站版的翻譯（lang.js）；試玩頁沒有就照中文
// 字太長就縮小，再放不下就 …
const txt=(g,t,x,y,s,max,right)=>{g.font=s+'px '+F;while(g.measureText(t).width>max&&s>26)g.font=(s-=2)+'px '+F;if(g.measureText(t).width>max){const a=[...t];while(a.length&&g.measureText(a.join('')+'…').width>max)a.pop();t=a.join('')+'…'}g.textAlign=right?'right':'left';g.fillText(t,x,y)};
async function draw(kind,o){const[bg,ac,ink]=TH[o.k]||TH[0];await font();const m=await img(o.src);
 if(kind==='w'){const[c,g]=base(1080,2400,bg);put(g,m,124,720,8);g.fillStyle=ink;g.font='28px '+F;g.textAlign='center';g.fillText(L('喵的小窩')+' meow-nest.github.io',540,1930);return c}
 const[c,g]=base(1080,1350,bg);put(g,m,176,64,7);g.fillStyle=ac;g.fillRect(60,1098,960,198);g.fillStyle='#fffdf8';g.fillRect(66,1104,948,186);g.fillStyle=ink;
 txt(g,L(o.name),96,1120,56,600);txt(g,L(o.series)+'・'+o.q+'・'+L(o.date+' 收藏'),96,1190,30,530);if(o.who)txt(g,L('收藏者：')+o.who,96,1240,30,500);
 txt(g,L('喵的小窩'),984,1128,40,300,1);txt(g,'meow-nest.github.io',984,1184,24,400,1);txt(g,L('© 2027 歡迎分享・禁止商用和改圖'),984,1246,20,400,1);return c}
let who='';try{who=localStorage.gacha_who||''}catch(e){}
const cap=()=>{};
async function store(b,f){
 if(/iP(hone|ad|od)/.test(navigator.userAgent)&&navigator.canShare){const x=new File([b],f,{type:b.type});if(navigator.canShare({files:[x]}))try{await navigator.share({files:[x]});return 1}catch(e){return 0}}   // iPhone：跳分享，選「儲存影像／影片」
 const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=f;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);return 1}
// 存的畫面：o.vid＝UR 的動畫編號，有的話多「影片」「GIF」（vK.mp4、gK.gif 是先做好的檔案，選到才下載）
const KIND={c:'收藏卡',w:'桌布',v:'影片',g:'GIF'},TIP={c:'長按圖片也可以儲存',w:'長按圖片也可以儲存',v:'有動畫和音樂，可以發限動、脆',g:'會一直動的卡片，沒有聲音'};
function open(o){cap();let kind='c',b=null,url='',n=0,t;const ur=o.vid!=null,s=document.createElement('div');s.id='sv';
 s.innerHTML='<div class="svb"><div class="svt0">'+(ur?'cwvg':'cw').split('').map(k=>'<button class="b" data-k="'+k+'">'+KIND[k]+'</button>').join('')+'</div><div class="svi"></div><label>收藏者<input maxlength="10" placeholder="可以不填" autocomplete="off"></label><p class="svt"></p><div class="bar"><button class="b m" data-s disabled>存到手機</button><button class="b" data-c>關閉</button></div><p class="svr">歡迎分享、當桌布。不可以拿去賣，也不可以說是自己畫的。</p></div>';document.body.append(s);
 const box=s.querySelector('.svi'),btn=s.querySelector('[data-s]'),tip=s.querySelector('.svt'),inp=s.querySelector('input'),lab=s.querySelector('label');
 const free=()=>{if(url)URL.revokeObjectURL(url);url=''};
 const go=async()=>{const k=++n,K=kind;btn.disabled=true;b=null;try{let e;
  if(K==='c'||K==='w'){const c=await draw(K,{...o,who:who.trim()}),x=await new Promise(y=>c.toBlob(y,'image/png'));if(k!==n)return;b=x;e=new Image;e.alt=o.name;e.src=c.toDataURL('image/png')}
  else{const r=await fetch(K+o.vid+(K==='v'?'.mp4':'.gif'));if(!r.ok)throw 0;const x=new Blob([await r.arrayBuffer()],{type:K==='v'?'video/mp4':'image/gif'});if(k!==n)return;b=x;free();url=URL.createObjectURL(x);if(K==='v'){e=document.createElement('video');e.controls=e.loop=e.playsInline=true;e.src=url;o.hush&&o.hush()}else{e=new Image;e.alt=o.name;e.src=url}}
  box.replaceChildren(e);btn.disabled=false;if(K==='v'){e.muted=!!o.mute;const q=e.play();q&&q.catch(()=>{if(e.isConnected){e.muted=true;const z=e.play();z&&z.catch(()=>{})}})}}catch(x){if(k===n)box.textContent='沒有準備好，請再點一次上面的按鈕'}};
 const pick=k=>{kind=k;s.querySelectorAll('[data-k]').forEach(x=>{const y=x.dataset.k===k;x.classList.toggle('m',y);x.setAttribute('aria-pressed',y)});lab.style.display=k==='c'?'':'none';tip.textContent=TIP[k];btn.textContent='存到手機';clearTimeout(t);box.innerHTML='<span>'+(k==='v'?'影片準備中…':k==='g'?'GIF 準備中…':'畫圖中…')+'</span>';go()};
 inp.value=who;inp.oninput=()=>{who=inp.value;try{localStorage.gacha_who=who}catch(e){}btn.disabled=true;n++;clearTimeout(t);t=setTimeout(go,250)};
 btn.onclick=async()=>{if(!b)return;const K=kind;btn.disabled=true;const r=await store(b,L('喵的小窩')+'_'+L(o.name)+({c:'.png',w:'_'+L('桌布')+'.png',v:'.mp4',g:'.gif'})[K]);if(K!==kind)return;btn.disabled=false;tip.textContent=r?'存好了！在相簿或「下載」裡':K==='v'?'這裡不能直接存，請點影片右下角的選單下載':'這裡不能直接存，請長按圖片儲存'};
 s.onclick=e=>{const k=e.target.closest('[data-k]');if(k)return pick(k.dataset.k);if(e.target===s||e.target.closest('[data-c]')){n++;clearTimeout(t);free();s.remove()}};pick('c')}
return{open,draw}})();
