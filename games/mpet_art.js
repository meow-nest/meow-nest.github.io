/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// 喵喵電子寵物的 4 個品種（糰子貓 Mochi2、大眼Q貓 Chibi2、吐司貓 LoafO、星星貓 Star2），12/20 站長一隻一隻定案的像素圖，用程式畫。
// 表情：normal happy laugh love star wink tongue shy smug hungry sleepy sleep surprised sweat dizzy sad cry sulky angry sick
// 糰子貓精修：三種細節版本給站長選
(function(){
const KO="#3b2a30", W="#ffffff", R="#ff9fb3", T="#7ab8e6";
const COAT = {
  orange:{ b:"#ffbd6e", l:"#ffd9a3", s:"#ec9548", p:"#e07b35", belly:"#fff1dc", e:"#ffc2cf" },
  white: { b:"#ffffff", l:"#ffffff", s:"#e6ded6", p:"#d6ccc2", belly:"#ffffff", e:"#ffc2cf" },
  calico:{ b:"#fffaf2", l:"#ffffff", s:"#eadfce", p:"#f39a3c", p2:"#5a4a44", belly:"#ffffff", e:"#ffc2cf" },
  black: { b:"#4d4660", l:"#635b7a", s:"#36304a", p:"#2c2740", belly:"#6b6385", e:"#d49ab0", dark:1 },
  gray:  { b:"#bcc3d0", l:"#d6dbe4", s:"#99a1b1", p:"#848c9d", belly:"#eef0f4", e:"#ffc2cf" },
};
const G=n=>Array.from({length:n},()=>new Array(n).fill(null));
let FSH=0; // 臉往左右移幾格（看向走路的方向）
const set=(g,x,y,c)=>{x=Math.floor(x+FSH);y=Math.floor(y);if(y>=0&&y<g.length&&x>=0&&x<g.length)g[y][x]=c;};
const get=(g,x,y)=>(y>=0&&y<g.length&&x>=0&&x<g.length)?g[y][x]:null;
function ell(g,cx,cy,rx,ry,c,m){for(let y=Math.floor(cy-ry-1);y<=cy+ry+1;y++)for(let x=Math.floor(cx-rx-1);x<=cx+rx+1;x++){const dx=(x+.5-cx)/rx,dy=(y+.5-cy)/ry;if(dx*dx+dy*dy<=1&&(!m||g[y]&&g[y][x]))set(g,x,y,c);}}
function tri(g,a,b,c,col){const xs=[a[0],b[0],c[0]],ys=[a[1],b[1],c[1]];for(let y=Math.floor(Math.min(...ys));y<=Math.max(...ys);y++)for(let x=Math.floor(Math.min(...xs));x<=Math.max(...xs);x++){const px=x+.5,py=y+.5,d=(p,q)=>(px-q[0])*(p[1]-q[1])-(p[0]-q[0])*(py-q[1]);const d1=d(a,b),d2=d(b,c),d3=d(c,a);if(!((d1<0||d2<0||d3<0)&&(d1>0||d2>0||d3>0)))set(g,x,y,col);}}
const rect=(g,x,y,w,h,c)=>{for(let j=0;j<h;j++)for(let i=0;i<w;i++)set(g,x+i,y+j,c);};
function outline(g){const n=g.length,o=[];for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(!g[y][x]&&(get(g,x-1,y)||get(g,x+1,y)||get(g,x,y-1)||get(g,x,y+1)))o.push([x,y]);o.forEach(([x,y])=>g[y][x]=KO);}
let svg=g=>{FSH=0;let r="";g.forEach((row,y)=>row.forEach((c,x)=>{if(c)r+=`<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${c}"/>`;}));return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${g.length} ${g.length}" shape-rendering="crispEdges">${r}</svg>`;};

function eyes(g,f,x1,x2,y,C,big){
  const E=C.dark?"#fff3c4":KO;
  const open=x=>{rect(g,x,y,2,3,E);set(g,x,y,W);};
  if(f==="happy"){[x1,x2].forEach(x=>{set(g,x-1,y+2,E);set(g,x,y+1,E);set(g,x+1,y+1,E);set(g,x+2,y+2,E);});}
  else if(f==="sleep"){[x1,x2].forEach(x=>{rect(g,x-1,y+2,4,1,E);});}
  else if(f==="love"){[x1,x2].forEach(x=>pat(g,x-2,y-2,[".KK.KK.","KRRKRRK","KRWRRRK",".KRRRK.","..KRK..","...K..."],{K:"#a8183a",R:"#ff3d6a",W:"#ffffff"}));}
  else if(f==="angry"){[x1,x2].forEach((x,i)=>{rect(g,x,y+1,2,2,E);set(g,i?x+2:x-1,y,E);set(g,i?x+1:x,y,E);});}
  else if(f==="cry"){[x1,x2].forEach(x=>{rect(g,x-1,y+2,4,1,E);set(g,x,y+3,T);set(g,x,y+4,T);set(g,x+1,y+3,T);});}
  else if(f==="surprised"){[x1,x2].forEach(x=>{rect(g,x,y,2,3,E);});}
  else if(f==="wink"){open(x1);set(g,x2-1,y+2,E);set(g,x2,y+1,E);set(g,x2+1,y+1,E);set(g,x2+2,y+2,E);}
  else if(f==="star"){[x1,x2].forEach(x=>pat(g,x-3,y-3,["....K....","...KWK...","...KYK...","..KWYYK..","KKYYYYYKK","..KYYOK..","...KOK...","...KOK...","....K...."],{K:"#a86a00",Y:"#ffe14d",O:"#ffb400",W:"#ffffff"}));}
  else if(f==="dizzy"){[x1,x2].forEach(x=>{rect(g,x-1,y,3,1,E);set(g,x+1,y+1,E);set(g,x-1,y+1,E);rect(g,x-1,y+2,3,1,E);set(g,x,y+1,W);});}
  else if(f==="sleepy"){[x1,x2].forEach(x=>{rect(g,x-1,y+1,4,1,E);rect(g,x,y+2,2,1,E);});}
  else if(f==="tired"){[x1,x2].forEach(x=>{rect(g,x-1,y+1,4,1,E);rect(g,x,y+2,2,1,E);rect(g,x-1,y+3,4,1,"#9a86b8");});}   // 12/21 睡不飽：半閉眼＋黑眼圈
  else if(f==="shy"){[x1,x2].forEach(x=>{set(g,x-1,y+1,E);set(g,x,y+2,E);set(g,x+1,y+2,E);set(g,x+2,y+1,E);});}
  else if(f==="smug"){[x1,x2].forEach(x=>{rect(g,x-1,y+1,4,1,E);rect(g,x,y+2,2,1,E);set(g,x-1,y,E);});}
  else if(f==="sulky"){[x1,x2].forEach((x,i)=>{rect(g,x,y+1,2,2,E);rect(g,x-1,y,4,1,E);});}
  else if(f==="sick"){[x1,x2].forEach(x=>{rect(g,x-1,y+1,4,1,"#7a6a8a");set(g,x,y+2,"#7a6a8a");set(g,x+1,y+2,"#7a6a8a");});}
  else if(f==="sad"){[x1,x2].forEach((x,i)=>{rect(g,x,y+1,2,2,E);set(g,i?x-1:x+2,y,E);set(g,i?x:x+1,y-1,E);});}
  else{open(x1);open(x2);}
}
// 尾巴：從 (bx,by) 往右上長出去，ang＝角度（越大越往上），w＝搖擺（-2～2），回傳尖端位置
// 試做尾巴用：tv={a:"side"|"bot"|"back", p:[[x,y,粗細]], tip:"heart"|"white"|"bow"|"dark"}
function drawTV(g,tv,cx,cy,rx,ry,C){ const A={ side:[cx+rx*.86,cy+ry*.35], bot:[cx+rx*.62,cy+ry*.92], back:[cx+rx*.8,cy-ry*.35], left:[cx-rx*.62,cy+ry*.92] }[tv.a||"side"];
  const bx=Math.round(A[0]), by=Math.round(A[1]), out=[];
  tv.p.forEach(([x,y,t])=>{ t=t||1; for(let j=0;j<t;j++) for(let i=0;i<t;i++){ set(g,bx+x+i,by+y+j,C.b); out.push([bx+x+i,by+y+j]); } });
  out.tip=tv.tip; out.end=[bx+tv.p[tv.p.length-1][0], by+tv.p[tv.p.length-1][1]]; return out; }
const TAILG={ // 拖在地上的尾巴：沿著地板往右，尾巴尖輕輕翹起來
  "-1":[[0,0],[1,0],[2,0],[3,0],[4,0],[5,0],[6,-1]],
  "0":[[0,0],[1,0],[2,0],[3,0],[4,0],[5,-1],[5,-2]],
  "1":[[0,0],[1,0],[2,0],[3,0],[4,-1],[5,-2],[5,-3]],
  "2":[[0,0],[1,0],[2,0],[3,-1],[4,-2],[4,-3],[4,-4]] };
const TAILG0=[[-3,-3],[-2,-3],[-2,-2],[-1,-2],[-1,-1],[0,-1]];   // 從身體裡面接出來的那一段
const TAILF={ // 手畫的尾巴（從尾巴根往上），往右擺→往左擺
  "2":[[0,0],[1,-1],[2,-2],[3,-3],[4,-4],[4,-5],[5,-6],[4,-7]],
  "1":[[0,0],[1,-1],[2,-2],[2,-3],[3,-4],[3,-5],[3,-6],[2,-7]],
  "0":[[0,0],[1,-1],[1,-2],[2,-3],[2,-4],[2,-5],[2,-6],[1,-7]],
  "-1":[[0,0],[1,-1],[1,-2],[1,-3],[1,-4],[1,-5],[0,-6],[-1,-6]],
  "-2":[[0,0],[0,-1],[1,-2],[0,-3],[0,-4],[0,-5],[-1,-6],[-2,-6]] };
function tailDraw(g,bx,by,len,ang,w,col){ const k=String(Math.max(-1,Math.min(2,Math.round(w)))), pts=TAILF[k], n=Math.max(4,Math.round(len));
  const use=pts.slice(pts.length-n); const [ox,oy]=use[0]; let last=[bx,by];
  use.forEach(([x,y])=>{ last=[Math.round(bx+x-ox), Math.round(by+y-oy)]; set(g,last[0],last[1],col); });
  return last; }
function pat(g,x0,y0,rows,pal){ rows.forEach((r,j)=>[...r].forEach((ch,i)=>{ if(pal[ch]) set(g,x0+i,y0+j,pal[ch]); })); }
function mouth(g,f,mx,my){
  if(f==="tongue"||f==="wink"){set(g,mx-1,my,KO);set(g,mx,my+1,KO);set(g,mx+1,my+1,KO);set(g,mx+2,my,KO);rect(g,mx,my+2,2,2,"#ff7a9a");set(g,mx,my+2,"#ff9fb3");return;}
  if(f==="laugh"||f==="star"){rect(g,mx-1,my,4,1,KO);rect(g,mx-1,my+1,4,2,"#c94a62");set(g,mx-1,my+2,KO);set(g,mx+2,my+2,KO);rect(g,mx,my+2,2,1,"#ff9fb3");rect(g,mx,my+3,2,1,KO);return;}
  if(f==="hungry"){set(g,mx-1,my,KO);set(g,mx,my+1,KO);set(g,mx+1,my+1,KO);set(g,mx+2,my,KO);set(g,mx+2,my+1,"#bfe3ff");set(g,mx+2,my+2,"#bfe3ff");return;}
  if(f==="sulky"||f==="sad"||f==="sick"){set(g,mx-1,my+2,KO);rect(g,mx,my+1,2,1,KO);set(g,mx+2,my+2,KO);return;}
  if(f==="smug"){set(g,mx,my+1,KO);set(g,mx+1,my+1,KO);set(g,mx+2,my,KO);return;}
  if(f==="dizzy"){rect(g,mx,my+1,2,1,KO);set(g,mx-1,my+2,KO);set(g,mx+2,my,KO);return;}
  if(f==="surprised"){rect(g,mx,my,2,2,KO);} else if(f==="angry"){rect(g,mx-1,my+1,4,1,KO);} else if(f==="cry"){set(g,mx,my+1,KO);set(g,mx+1,my+1,KO);set(g,mx-1,my+2,KO);set(g,mx+2,my+2,KO);} else {set(g,mx-1,my,KO);set(g,mx,my+1,KO);set(g,mx+1,my+1,KO);set(g,mx+2,my,KO);} }

// v: 1 原版精修、2 扁扁麻糬＋小短手、3 白肚肚＋愛心尾巴
function mochi(stage,c,f,v,o){ v=v||1; o=o||{}; const tw=o.tail||0; let TP=[]; const C=COAT[c]||COAT.orange,g=G(32); const s=[.6,.72,.86,1][stage]||1;
  const flat = v===2 ? .86 : 1;
  const cx=o.tv?14.5:(v===3&&stage>=2)?15.5:16, rx=12*s*(v===2?1.08:1), ry=10.5*s*flat, cy=30-ry-1.5*s;
  // 耳朵（圓一點的三角）
  const ear=(sx)=>{ const bx=cx+sx*rx*.58, by=cy-ry*.62; tri(g,[bx-sx*rx*.32,by+1],[bx+sx*rx*.26,by-ry*.22],[bx+sx*rx*.06,by-ry*.78],C.b); };
  ear(-1); ear(1);
  // 尾巴（畫在身體後面）
  let tip=null;
  if(o.tv&&!o.tv.front){ TP=drawTV(g,o.tv,cx,cy,rx,ry,C); }
  else if(o.tv){}
  else if(stage>=2){ // 粗短尾巴、尾巴尖深色（站長選的第 12 款），w＝搖擺
    const F={"-1":[[0,0],[1,-1],[1,-2]],"0":[[0,0],[1,-1],[2,-2]],"1":[[0,0],[2,-1],[3,-1]],"2":[[0,0],[2,0],[3,-1]]}[String(Math.max(-1,Math.min(2,Math.round(tw))))];
    const bx=Math.round(cx+rx*.86), by=Math.round(cy+ry*.35); F.forEach(([x,y],n)=>{ for(let jj=0;jj<2;jj++) for(let ii=0;ii<2;ii++){ const q=[bx+x+ii,by+y+jj]; set(g,q[0],q[1],C.b); TP.push(q); } });
    TP.tip="dark"; TP.darkN=4; TP.end=TP[TP.length-1]; }
  else if(stage>=2){ const ts=o.ts||"a", w=tw;
    const P0=[cx+rx*.55, cy+ry*.72], P1= ts==="c" ? [cx+rx*1.3, cy+ry*.95] : [cx+rx*1.38, cy+ry*.62], P2= ts==="c" ? [cx+rx*1.22+w*1.1, cy+ry*.05] : [cx+rx*1.12+w*1.4, cy-ry*.55];
    const th = ts==="c" ? 1.5*s : 1.15*s;
    for(let i=0;i<=24;i++){ const t=i/24, a=(1-t)*(1-t), b=2*(1-t)*t, c2=t*t; const px=a*P0[0]+b*P1[0]+c2*P2[0], py=a*P0[1]+b*P1[1]+c2*P2[1]; ell(g,px,py,th,th,C.b); }
    if(ts==="c"){ // 尾巴尖捲一圈
      const qx=P2[0]-1.6*s, qy=P2[1]-1.2*s; for(let k=0;k<=14;k++){ const an=-Math.PI*.1 - k/14*Math.PI*1.3; ell(g,qx+Math.cos(an)*1.9*s,qy+Math.sin(an)*1.9*s,th*.9,th*.9,C.b); }
      tip=[Math.round(qx-1.6*s), Math.round(qy-2.4*s)];
    } else tip=[Math.round(P2[0]), Math.round(P2[1]-1)];
  }
  // 身體
  ell(g,cx,cy,rx,ry,C.b);
  // 腳
  const fy=cy+ry-.5; ell(g,cx-rx*.42,fy,2.6*s,1.5*s,C.b); ell(g,cx+rx*.42,fy,2.6*s,1.5*s,C.b); rect(g,Math.round(cx-rx*.42),Math.floor(fy-1),Math.round(rx*.84),2,C.b);
  if(o.tv&&o.tv.front){ TP=drawTV(g,o.tv,cx,cy,rx,ry,C); }
  // 小短手（v2）
  if(v===2){ ell(g,cx-rx*.55,cy+ry*.25,1.8*s,1.4*s,C.l); ell(g,cx+rx*.55,cy+ry*.25,1.8*s,1.4*s,C.l); }
  outline(g);
  // 立體：亮面（左上）、陰影（右下）
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){ if(g[y][x]!==C.b) continue; const dx=(x+.5-cx)/rx, dy=(y+.5-cy)/ry;
    if(dx*.7+dy*.9>.72 && (get(g,x+1,y)===KO||get(g,x,y+1)===KO||get(g,x+1,y+1)===KO||dx*.7+dy*.9>.95)) g[y][x]=C.s; }
  TP.forEach(([x,y])=>{ if(g[y]&&g[y][x]&&g[y][x]!==KO) g[y][x]=C.b; });
  if(TP.tip){ const [ex,ey]=TP.end; if(TP.tip==="white") { TP.slice(-3).forEach(([x,y])=>set(g,x,y,"#ffffff")); } else if(TP.tip==="dark") { TP.slice(-(TP.darkN||3)).forEach(([x,y])=>set(g,x,y,C.dark?"#2c2740":C.p)); } else if(TP.tip==="bow") pat(g,ex-2,ey-1,["KK.KK","KRKRK","KK.KK"],{K:KO,R:"#ff6f91"}); else if(TP.tip==="heart") pat(g,ex-2,ey-3,[".K.K.","KRKRK","KRRRK",".KRK.","..K.."],{K:KO,R:"#ff6f91"}); }
  ell(g,cx-rx*.42,cy-ry*.5,rx*.22,ry*.12,C.l,1);
  set(g,cx-rx*.62,cy-ry*.38,W); set(g,cx-rx*.55,cy-ry*.48,W);
  // 肚子
  if(v===3 || c==="calico" || c==="white") { const by0=Math.round(cy+ry*.28); ell(g,cx,cy+ry*.62,rx*.52,ry*.36,C.belly,1); for(let yy=0;yy<by0;yy++) for(let xx=0;xx<32;xx++) if(g[yy][xx]===C.belly) g[yy][xx]=C.b; } else ell(g,cx,cy+ry*.5,rx*.38,ry*.3,C.belly,1);
  // 耳內
  const ein=(sx)=>{ const bx=cx+sx*rx*.6, by=cy-ry*.7; tri(g,[bx-sx*rx*.14,by],[bx+sx*rx*.14,by-ry*.1],[bx+sx*rx*.04,by-ry*.48],C.e); }; ein(-1); ein(1);
  // 花紋
  if(c==="orange"||c==="gray"){ const ty=Math.floor(cy-ry+1); [-3,0,3].forEach((o,i)=>{ for(let j=0;j<(i===1?3:2);j++) for(let k=0;k<2;k++){ const xx=Math.floor(cx+o-1+k), yy=ty+(i===1?0:1)+j; if(get(g,xx,yy)&&get(g,xx,yy)!==KO) set(g,xx,yy,C.p); } }); ell(g,cx-rx*.85,cy+ry*.1,1,2.2*s,C.p,1); ell(g,cx+rx*.85,cy+ry*.1,1,2.2*s,C.p,1); }
  if(c==="calico"){ ell(g,cx-rx*.48,cy-ry*.55,rx*.3,ry*.26,C.p,1); ell(g,cx+rx*.6,cy+ry*.05,rx*.24,ry*.3,C.p2,1); ell(g,cx+rx*.3,cy-ry*.75,rx*.16,ry*.14,C.p2,1); }
  // 臉
  FSH=(o.look|0)*2;
  const ey=Math.round(cy-ry*.12), d=Math.round(rx*.4);
  eyes(g,f==="sweat"||f==="hungry"||f==="tongue"||f==="laugh"?(f==="laugh"?"happy":"normal"):f,cx-d-1,cx+d-1,ey,C);
  rect(g,cx-d-3,ey+3,2,1,R); rect(g,cx+d+1,ey+3,2,1,R);
  if(f==="love"){ set(g,cx-1,ey+4,KO); set(g,cx,ey+5,KO); set(g,cx+1,ey+5,KO); set(g,cx+2,ey+4,KO); } else mouth(g,f,cx-1,ey+3);
  if(f==="star"){ const sp=(x,y)=>{ set(g,x,y-1,"#fff3a0"); set(g,x-1,y,"#fff3a0"); set(g,x,y,"#ffffff"); set(g,x+1,y,"#fff3a0"); set(g,x,y+1,"#fff3a0"); }; sp(Math.round(cx-rx*.95),Math.round(cy-ry*.75)); sp(Math.round(cx+rx*.95),Math.round(cy-ry*.9)); }
  if(f==="love"){ pat(g,Math.round(cx+rx*.62),Math.round(cy-ry*1.25),[".R.R.","RRRRR",".RRR.","..R.."],{R:"#ff3d6a"}); }
  if(f==="shy"){ rect(g,cx-d-4,ey+3,3,2,R); rect(g,cx+d+1,ey+3,3,2,R); }
  if(f==="sweat"||f==="sick"){ const sx=Math.round(cx+rx*.62), sy=Math.round(cy-ry*.55); set(g,sx,sy,T); rect(g,sx-1,sy+1,2,2,T); set(g,sx-1,sy+1,"#d6ecff"); }
  if(f==="sick"){ for(let i=0;i<3;i++) set(g,cx-d-1+i*2,ey-2,"#9b8bb8"); }
  if(f==="angry"||f==="sulky"){ const ax=Math.round(cx+rx*.5), ay=Math.round(cy-ry*.62); set(g,ax,ay,"#e2445c"); set(g,ax+2,ay,"#e2445c"); set(g,ax+1,ay+1,"#e2445c"); set(g,ax,ay+2,"#e2445c"); set(g,ax+2,ay+2,"#e2445c"); }
  // 愛心尾巴尖
  if(false){ const [hx,hy]=tip; if((o.ts||"n")==="n"){ pat(g,hx-2,hy-3,[".K.K.","KRKRK","KRRRK",".KRK.","..K.."],{K:KO,R:"#ff6f91"}); } else { pat(g,hx-2,hy-2,[".K.K.","KRKRK","KRRRK",".KRK.","..K.."],{K:KO,R:"#ff6f91"}); set(g,hx-1,hy-1,"#ffd0dc"); } }
  return svg(g); }
window.Mochi2 = mochi;
// ===== 大眼Q貓 =====
const EYE = {
  normal:[".KK.","KWKK","KKPK",".KK."], happy:["....",".KK.","K..K","...."], sleep:["....","....","KKKK","...."],
  sleepy:["....","KKKK","KWPK",".KK."], tired:["....","KKKK","KKPK","BBBB"], surprised:[".KK.","KWWK","KWWK",".KK."], shy:["....","K..K",".KK.","...."],
  smug:["....","KKKK",".KPK","...."], sulky:["....","KKKK","KKPK",".KK."], dizzy:["K..K",".KK.",".KK.","K..K"],
  sick:["....","GGGG",".GG.","...."], cry:["....","KKKK",".T..",".T.."],
  angryL:["K...",".K..",".KKK",".KPK"], angryR:["...K","..K.","KKK.","KPK."], sadL:["...K","..K.",".KK.",".KP."], sadR:["K...",".K..",".KK.",".PK."],
};
function faceC(g,f,ey,d,C,cx,hy,hrx,hr,mc){ mc=mc||16; const o16=mc-16;
  const E=C.dark?"#fff3c4":KO, pal={K:E,W:"#ffffff",P:C.dark?"#ffe36b":"#8a6aa8",G:"#8f7fa8",T:"#7ab8e6",B:"#9a86b8"};
  const L=mc-d-4, Rx=mc+d, y=ey-1;
  const two=(a,b)=>{ pat(g,L,y,a,pal); pat(g,Rx,y,b||a,pal); };
  const eyeOf={ normal:"normal", hungry:"normal", sweat:"normal", happy:"happy", laugh:"happy", tongue:"happy", sleep:"sleep", sleepy:"sleepy", tired:"tired", surprised:"surprised", shy:"shy", smug:"smug", sulky:"sulky", dizzy:"dizzy", sick:"sick", cry:"cry" };
  if(f==="love"){ [L,Rx].forEach(x=>pat(g,x-1,y,["KK.KK.","KRKRRK","KWRRRK",".KRRK.","..KK.."].map(r=>r),{K:"#a8183a",R:"#ff3d6a",W:"#fff"})); }
  else if(f==="star"){ [L,Rx].forEach(x=>pat(g,x-2,y-2,["....K....","...KWK...","...KYK...","..KWYYK..","KKYYYYYKK","..KYYOK..","...KOK...","...KOK...","....K...."].map(r=>r.slice(1,8)),{K:"#a86a00",Y:"#ffe14d",O:"#ffb400",W:"#fff"})); }
  else if(f==="wink"){ pat(g,L,y,EYE.normal,pal); pat(g,Rx,y,EYE.happy,pal); }
  else if(f==="angry"){ two(EYE.angryL,EYE.angryR); }
  else if(f==="sad"){ two(EYE.sadL,EYE.sadR); }
  else two(EYE[eyeOf[f]||"normal"]);
  // 腮紅
  const B="#ff9fb3", by=ey+3; rect(g,L-1,by,2,1,B); rect(g,Rx+3,by,2,1,B);
  if(f==="shy"){ rect(g,L-1,by,3,2,B); rect(g,Rx+2,by,3,2,B); }
  // 嘴巴（中心在 15/16 之間）
  const m=ey+3, K2=KO, M=(pts,c)=>pts.forEach(([x,yy])=>set(g,x+o16,m+yy,c||K2));
  const w=[[14,0],[15,1],[16,1],[17,0]];
  if(f==="surprised"){ M([[15,0],[16,0],[15,1],[16,1]]); }
  else if(f==="laugh"||f==="star"){ M([[14,0],[15,0],[16,0],[17,0],[14,1],[17,1],[15,2],[16,2]]); M([[15,1],[16,1]],"#d9506a"); }
  else if(f==="tongue"||f==="wink"){ M(w); M([[15,2],[16,2],[15,3],[16,3]],"#ff7a9a"); }
  else if(f==="sad"||f==="cry"||f==="sick"){ M([[14,1],[15,0],[16,0],[17,1]]); }
  else if(f==="angry"||f==="sulky"){ M([[15,1],[16,1]]); }
  else if(f==="smug"){ M([[15,1],[16,1],[17,0]]); }
  else if(f==="dizzy"){ M([[14,1],[15,0],[16,1],[17,0]]); }
  else if(f==="love"){ M([[15,1],[16,1]]); M([[14,0],[17,0]]); }
  else { M(w); if(f==="hungry") M([[17,1],[17,2]],"#9fd3ff"); }
  // 額外
  if(f==="sweat"||f==="sick"){ const sx=Math.round(cx+hrx*.72), sy=Math.round(hy-hr*.55); set(g,sx,sy,"#7ab8e6"); rect(g,sx-1,sy+1,2,2,"#7ab8e6"); }
  if(f==="sick"){ for(let i=0;i<3;i++) set(g,L+1+i*2,ey-3,"#9b8bb8"); for(let i=0;i<3;i++) set(g,Rx+i*2,ey-3,"#9b8bb8"); }
  if(f==="angry"||f==="sulky"){ pat(g,Math.round(cx+hrx*.48),Math.round(hy-hr*.78),["R.R",".R.","R.R"],{R:"#e2445c"}); }
  if(f==="star"){ const sp=(x,yy)=>pat(g,x-1,yy-1,[".Y.","YWY",".Y."],{Y:"#fff3a0",W:"#fff"}); sp(Math.round(cx-hrx*1.02),Math.round(hy-hr*.6)); sp(Math.round(cx+hrx*1.02),Math.round(hy-hr*.75)); }
  if(f==="love"){ pat(g,Math.round(cx+hrx*.7),Math.round(hy-hr*1.32),[".R.R.","RRRRR",".RRR.","..R.."],{R:"#ff3d6a"}); }
}

function bigEyes(g,f,x1,x2,y,C){ // 大眼睛 3x4＋兩個亮點
  const E=C.dark?"#fff3c4":KO, I=C.dark?"#ffe36b":"#5a3b52";
  const open=x=>pat(g,x,y-1,[".KK.","KWKK","KKPK",".KK."],{K:E,W:W,P:C.dark?"#ffe36b":"#8a6aa8"});
  if(f==="normal"||f==="hungry"||f==="tongue"||f==="sweat"){ open(x1); open(x2); return true; }
  if(f==="surprised"){ [x1,x2].forEach(x=>pat(g,x,y-1,[".KK.","KWWK","KWWK",".KK."],{K:E,W:"#ffffff"})); return true; }
  if(f==="wink"){ open(x1); set(g,x2-1,y+2,E); set(g,x2,y+1,E); set(g,x2+1,y+1,E); set(g,x2+2,y+1,E); set(g,x2+3,y+2,E); return true; }
  return false; }
function chibi(stage,c,f,v,o){ v=v||1; o=o||{}; const tw=o.tail||0; const C=COAT[c]||COAT.orange,g=G(32); const s=[.6,.72,.86,1][stage]||1;
  const cx=16, base=30.5, hr=9.6*s, hrx=hr*1.18, hy=base-6.2*s-hr*.78, bw=6.2*s, bh=4.8*s, by=base-bh;
  // 尾巴（屁股後面露一點）
  let tip=null; if(stage>=2){ tip=tailDraw(g,cx+bw*1.02,base-1.5*s,5.5*s,0,tw,C.b); tip=[tip[0],tip[1]-1]; }
  // 身體＋腳
  ell(g,cx,by,bw,bh,C.b); ell(g,cx-bw*.5,base-.8,2*s,1.3,C.b); ell(g,cx+bw*.5,base-.8,2*s,1.3,C.b); rect(g,Math.round(cx-bw*.5),Math.floor(base-2),Math.round(bw),2,C.b);
  // 耳朵
  if(v===2){ [-1,1].forEach(sx=>tri(g,[cx+sx*hrx*.95,hy-hr*.1],[cx+sx*hrx*.25,hy-hr*.8],[cx+sx*hrx*.85,hy-hr*1.32],C.b)); }
  else { [-1,1].forEach(sx=>ell(g,cx+sx*hrx*.62,hy-hr*.72,hr*.36,hr*.38,C.b)); }
  // 頭
  ell(g,cx,hy,hrx,hr*.9,C.b);
  if(v===2){ [-1,1].forEach(sx=>{ const x=cx+sx*hrx*1.0, y=hy+hr*.35; set(g,x,y,C.b); set(g,x+sx,y+1,C.b); set(g,x,y+1,C.b); set(g,x+sx,y-1,C.b); }); }
  outline(g);
  // 陰影、亮面
  const sh=(x0,y0,rx0,ry0)=>{ for(let y=0;y<32;y++)for(let x=0;x<32;x++){ if(g[y][x]!==C.b) continue; const dx=(x+.5-x0)/rx0, dy=(y+.5-y0)/ry0; if(dx*.7+dy*.9>.8 && dx*dx+dy*dy<1.6 && (get(g,x+1,y)===KO||get(g,x,y+1)===KO||dx*.7+dy*.9>1)) g[y][x]=C.s; } };
  sh(cx,by,bw,bh); sh(cx,hy,hrx,hr*.9);
  ell(g,cx-hrx*.45,hy-hr*.55,hrx*.2,hr*.1,C.l,1); set(g,Math.floor(cx-hrx*.66),Math.floor(hy-hr*.45),W);
  // 肚子、嘴邊白毛
  ell(g,cx,by+bh*.25,bw*.55,bh*.6,C.belly,1);
  if(v===3&&stage>=1){ const py=Math.round(by-bh*.15); [Math.floor(cx)-4, Math.floor(cx)+1].forEach(px=>pat(g,px,py,[".KK.","KLLK","KLLK",".KK."],{K:KO,L:C.l})); }
  // 耳內
  if(v===2){ [-1,1].forEach(sx=>tri(g,[cx+sx*hrx*.78,hy-hr*.4],[cx+sx*hrx*.45,hy-hr*.75],[cx+sx*hrx*.78,hy-hr*1.05],C.e)); }
  else { [-1,1].forEach(sx=>ell(g,cx+sx*hrx*.64,hy-hr*.76,hr*.18,hr*.2,C.e,1)); }
  // 花紋
  if(c==="orange"||c==="gray"){ const ty=Math.floor(hy-hr*.88); [-3,0,3].forEach((o2,i)=>{ for(let j=0;j<(i===1?3:2);j++) for(let k=0;k<2;k++){ const xx=Math.floor(cx+o2-1+k), yy=ty+(i===1?0:1)+j; if(get(g,xx,yy)&&get(g,xx,yy)!==KO) set(g,xx,yy,C.p);} }); }
  if(c==="calico"){ ell(g,cx+hrx*.55,hy-hr*.4,hrx*.3,hr*.3,C.p,1); ell(g,cx-hrx*.6,hy-hr*.5,hrx*.22,hr*.24,C.p2,1); ell(g,cx+bw*.5,by,bw*.3,bh*.4,C.p,1); }
  // 臉（左右對稱：眼睛 4 格寬，嘴巴以 x=16 為中心）
  FSH=(o.look|0)*2; faceC(g,f,Math.round(hy-hr*.12),Math.max(3,Math.round(hrx*.3)),C,cx,hy,hrx,hr); FSH=0;
  if(tip){ const [hx,hy2]=tip; pat(g,hx-1,hy2-1,["R.R","RRR",".R."],{R:"#ff6f91"}); }
  return svg(g); }
window.Chibi2 = chibi;
// ===== 吐司貓 =====
function loaf2(stage,c,f,v,o){ v=v||1; o=o||{}; const tw=o.tail||0; const C=COAT[c]||COAT.orange, g=G(32); const s=[.6,.72,.86,1][stage]||1; let TP=[];
  const crust = v===3 ? (C.dark?"#2a2436":c==="white"?"#e8c79a":c==="gray"?"#8a8f9e":"#c7742c") : null;
  if(v===1){ // 側面趴著：頭在左、身體像一條吐司
    const cx=18, by=29, w=11*s, h=6.6*s, hx=cx-w*.55, hy=by-h*1.45, hr=7.6*s, hrx=hr*1.18;
    // 尾巴：沿著身體後面捲到前面
    if(stage>=2){ const tx=Math.round(cx+w*.85), ty=Math.round(by-1.5); [[0,0],[1,0],[2,-1],[2,-2],[2,-3],[1,-4]].forEach(([x,y],i)=>{ for(let k=0;k<(i<2?2:1);k++){ set(g,tx+x,ty+y-k,C.b); TP.push([tx+x,ty+y-k]); } }); }
    ell(g,cx,by-h*.55,w,h*.75,C.b); rect(g,Math.round(cx-w+1),Math.round(by-h*.55),Math.round(w*2-2),Math.round(h*.55),C.b);
    [-1,1].forEach(sx=>tri(g,[hx+sx*hrx*.95,hy-hr*.15],[hx+sx*hrx*.25,hy-hr*.78],[hx+sx*hrx*.82,hy-hr*1.35],C.b));
    ell(g,hx,hy,hrx,hr*.92,C.b);
    outline(g);
    for(let y=0;y<32;y++)for(let x=0;x<32;x++){ if(g[y][x]!==C.b) continue; if((get(g,x,y+1)===KO&&y>by-h*.9)||(get(g,x+1,y)===KO&&x>cx)) g[y][x]=C.s; }
    TP.forEach(([x,y])=>{ if(g[y][x]&&g[y][x]!==KO) g[y][x]=C.b; });
    ell(g,hx-hrx*.4,hy-hr*.55,hrx*.25,hr*.12,C.l,1); set(g,Math.round(hx-hrx*.65),Math.round(hy-hr*.45),W);
    ell(g,cx+w*.2,by-h*1.1,w*.45,h*.18,C.l,1);
    // 前腳收在胸前
    pat(g,Math.round(hx-3),by-3,["KKKK.KKKK","KLLK.KLLK",".KK...KK."].map(r=>r),{K:KO,L:C.belly});
    [-1,1].forEach(sx=>tri(g,[hx+sx*hrx*.78,hy-hr*.45],[hx+sx*hrx*.45,hy-hr*.75],[hx+sx*hrx*.76,hy-hr*1.08],C.e));
    if(c==="orange"||c==="gray"){ for(let i=0;i<4;i++){ const x=Math.round(cx-w*.1+i*3); for(let j=0;j<3;j++) if(g[Math.round(by-h*1.25)+j]&&g[Math.round(by-h*1.25)+j][x]===C.b) set(g,x,Math.round(by-h*1.25)+j,C.p); } }
    if(c==="calico"){ ell(g,cx+w*.45,by-h*.95,w*.25,h*.3,C.p,1); ell(g,cx+w*.05,by-h*.5,w*.18,h*.22,C.p2,1); ell(g,hx+hrx*.45,hy-hr*.45,hrx*.3,hr*.28,C.p,1); }
    if(TP.length){ TP.slice(-2).forEach(([x,y])=>set(g,x,y,C.dark?"#2c2740":C.p)); }
    faceC(g,f,Math.round(hy-hr*.1),3,C,hx,hy,hrx,hr,Math.round(hx));
    return svg(g); }
  // v2／v3：正面，像一片吐司（上面圓圓、下面方方），頭跟身體是同一片
  const cx=16, top=Math.round(31-24*s), bot=30, w=12*s, ry=w*.55;
  const cyTop=top+ry;
  // 尾巴（右下露一點、尖端深色）
  if(stage>=2){ const F={"-1":[[0,0],[1,-1],[1,-2]],"0":[[0,0],[1,-1],[2,-2]],"1":[[0,0],[2,-1],[3,-1]],"2":[[0,0],[2,0],[3,-1]]}[String(Math.max(-1,Math.min(2,Math.round(tw))))];
    const bx=Math.round(cx+w-1), by2=Math.round(bot-6*s); F.forEach(([x,y])=>{ for(let j=0;j<2;j++) for(let i=0;i<2;i++){ const q=[bx+x+i,by2+y+j]; set(g,q[0],q[1],C.b); TP.push(q); } }); }
  // 吐司的頭（上面兩個圓弧＝吐司的蓬起來）
  ell(g,cx-w*.48,cyTop,w*.58,ry,C.b); ell(g,cx+w*.48,cyTop,w*.58,ry,C.b); ell(g,cx,cyTop+1,w*.7,ry,C.b);
  rect(g,Math.round(cx-w),Math.round(cyTop),Math.round(w*2),Math.round(bot-cyTop),C.b);
  // 耳朵（小小的，從吐司上面冒出來）
  [-1,1].forEach(sx=>tri(g,[cx+sx*w*.92,cyTop-ry*.3],[cx+sx*w*.42,cyTop-ry*.85],[cx+sx*w*.82,cyTop-ry*1.55],C.b));
  // 小腳
  rect(g,Math.round(cx-w*.6),bot-1,3,2,C.b); rect(g,Math.round(cx+w*.6)-3,bot-1,3,2,C.b);
  outline(g);
  // 吐司邊（v3：烤焦的邊）
  if(crust){ for(let y=0;y<32;y++)for(let x=0;x<32;x++){ if(g[y][x]!==C.b) continue; let near=false; for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++) if(get(g,x+dx,y+dy)===KO) near=true; if(near) g[y][x]=crust; } }
  else { for(let y=0;y<32;y++)for(let x=0;x<32;x++){ if(g[y][x]!==C.b) continue; if(get(g,x+1,y)===KO||get(g,x,y+1)===KO) g[y][x]=C.s; } }
  TP.forEach(([x,y])=>{ if(g[y][x]&&g[y][x]!==KO) g[y][x]=C.b; });
  [-1,1].forEach(sx=>tri(g,[cx+sx*w*.78,cyTop-ry*.55],[cx+sx*w*.52,cyTop-ry*.85],[cx+sx*w*.76,cyTop-ry*1.25],C.e));
  ell(g,cx-w*.55,cyTop-ry*.25,w*.18,ry*.16,C.l,1); set(g,Math.round(cx-w*.75),Math.round(cyTop-ry*.1),W);
  ell(g,cx,bot-5*s,w*.5,4*s,C.belly,1);
  if(c==="orange"||c==="gray"){ const ty=Math.round(cyTop-ry*.75); [-3,0,3].forEach((o2,i)=>{ for(let j=0;j<(i===1?3:2);j++) for(let k=0;k<2;k++){ const xx=cx+o2-1+k, yy=ty+(i===1?0:1)+j; if(get(g,xx,yy)===C.b) set(g,xx,yy,C.p);} }); }
  if(c==="calico"){ ell(g,cx+w*.5,cyTop,w*.3,ry*.5,C.p,1); ell(g,cx-w*.55,bot-7*s,w*.22,ry*.35,C.p2,1); }
  if(TP.length){ TP.slice(-4).forEach(([x,y])=>set(g,x,y,C.dark?"#2c2740":C.p)); }
  faceC(g,f,Math.round(cyTop+ry*.45),4,C,cx,cyTop,w,ry*1.4,16);
  return svg(g); }
window.Loaf2 = loaf2;
// 豆豆眼的表情（吐司貓用）：眼睛中心 (fx-d, ey+1)、(fx+d, ey+1)，嘴巴在 fx
function beanFace(g,f,fx,ey,d,C,hx,hy,hr){
  const E=C.dark?"#fff3c4":KO, B="#ff9fb3", Lx=fx-d, Rx=fx+d, y=ey+1, my=ey+4;
  const both=fn=>{ fn(Lx,1); fn(Rx,-1); };
  const dot=(x)=>rect(g,x,y,1,2,E);
  const arcUp=(x)=>{ set(g,x-1,y+1,E); set(g,x,y,E); set(g,x+1,y+1,E); };     // ^
  const arcDn=(x)=>{ set(g,x-1,y,E); set(g,x,y+1,E); set(g,x+1,y,E); };       // ∪
  const line=(x,dy)=>rect(g,x-1,y+(dy||1),3,1,E);
  const blush=(w,h)=>{ rect(g,Lx-2-(w>2?1:0),my-1,w||2,h||1,B); rect(g,Rx+1,my-1,w||2,h||1,B); };
  const mo=(pts,c)=>pts.forEach(([x,yy])=>set(g,fx+x,my+yy,c||E));
  const happyM=()=>mo([[-1,0],[0,1],[1,0]]);
  blush();
  switch(f){
    case "happy": both(arcUp); happyM(); break;
    case "laugh": both(arcUp); mo([[-1,0],[0,0],[1,0]]); mo([[-1,1],[1,1]]); mo([[0,1]],"#d9506a"); mo([[0,2]]); break;
    case "love": both(x=>pat(g,x-1,y-1,["R.R","RRR",".R."],{R:"#ff3d6a"})); happyM(); pat(g,Math.round(hx+hr*.75),Math.round(hy-hr*1.35),["R.R","RRR",".R."],{R:"#ff3d6a"}); break;
    case "star": both(x=>pat(g,x-2,y-2,["..K..",".KWK.","KYWYK",".KYK.","..K.."],{K:"#8a5a00",Y:"#ffd84a",W:"#ffffff"})); mo([[-1,0],[0,0],[1,0],[-1,1],[1,1]]); mo([[0,1]],"#ff7a9a");
      pat(g,Math.round(hx-hr*1.2),Math.round(hy-hr*.7),[".Y.","YWY",".Y."],{Y:"#ffe14d",W:"#fff"}); pat(g,Math.round(hx+hr*1.05),Math.round(hy-hr*.9),[".Y.","YWY",".Y."],{Y:"#ffe14d",W:"#fff"}); break;
    case "wink": dot(Lx); arcUp(Rx); happyM(); mo([[0,2]],"#ff7a9a"); break;
    case "tongue": both(arcUp); happyM(); mo([[0,2],[0,3]],"#ff7a9a"); break;
    case "shy": both(arcDn); mo([[0,0]]); blush(3,2); break;
    case "smug": both((x,sd)=>{ rect(g,x-1,y,3,1,E); set(g,x+(sd>0?1:0),y+1,E); }); set(g,Lx-1,y-2,E); set(g,Lx,y-2,E); set(g,Rx,y-2,E); set(g,Rx+1,y-2,E); mo([[-1,1],[0,1],[1,0]]); blush(2,1); break;
    case "hungry": both(dot); mo([[0,0]]); mo([[1,1],[1,2]],"#9fd3ff"); break;
    case "sleepy": both(x=>{ line(x,0); set(g,x,y+1,E); }); mo([[0,0]]); break;
    case "tired": both(x=>{ line(x,0); set(g,x,y+1,E); rect(g,x-1,y+2,3,1,"#9a86b8"); }); mo([[-1,1],[0,0],[1,1]]); break;   // 12/21 睡不飽
    case "sleep": both(x=>line(x,1)); mo([[0,0]]); break;
    case "surprised": both(x=>rect(g,x,y-1,1,3,E)); mo([[0,0],[0,1]]); break;
    case "sweat": both(dot); mo([[-1,0],[0,0],[1,0]]); { const sx=Math.round(hx+hr*.8), sy=Math.round(hy-hr*.5); set(g,sx,sy,"#7ab8e6"); rect(g,sx-1,sy+1,2,2,"#7ab8e6"); } break;
    case "dizzy": both(x=>pat(g,x-1,y-1,["K.K",".K.","K.K"],{K:E})); mo([[-1,1],[0,0],[1,1]]); break;
    case "sad": both(dot); set(g,Lx+1,y-2,E); set(g,Lx,y-1,E); set(g,Rx-1,y-2,E); set(g,Rx,y-1,E); mo([[-1,1],[0,0],[1,1]]); break;
    case "cry": both(arcDn); both(x=>rect(g,x,y+1,1,3,"#7ab8e6")); mo([[-1,1],[0,0],[1,1]]); break;
    case "sulky": both(x=>line(x,1)); mo([[-1,0],[0,0],[1,0]]); blush(3,2); pat(g,Math.round(hx+hr*.6),Math.round(hy-hr*.8),["R.R",".R.","R.R"],{R:"#e2445c"}); break;
    case "angry": both(dot); set(g,Lx-1,y-2,E); set(g,Lx,y-1,E); set(g,Rx+1,y-2,E); set(g,Rx,y-1,E); mo([[-1,1],[0,1],[1,1]]); pat(g,Math.round(hx+hr*.6),Math.round(hy-hr*.8),["R.R",".R.","R.R"],{R:"#e2445c"}); break;
    case "sick": both(x=>{ set(g,x-1,y+1,"#8f7fa8"); set(g,x,y,"#8f7fa8"); set(g,x+1,y+1,"#8f7fa8"); }); mo([[-1,1],[0,0],[1,1]]); for(let i=0;i<3;i++){ set(g,Lx-1+i,ey-2,"#9b8bb8"); set(g,Rx-1+i,ey-2,"#9b8bb8"); } { const sx=Math.round(hx+hr*.8), sy=Math.round(hy-hr*.5); set(g,sx,sy,"#7ab8e6"); rect(g,sx-1,sy+1,2,2,"#7ab8e6"); } break;
    default: both(dot); mo([[0,0]]);
  }
}
// 吐司貓（照一開始的樣子：橫躺一條、頭在左邊、背上有條紋）
function loafO(stage,c,f,o){ o=o||{}; const tw=o.tail||0; const C=COAT[c]||COAT.orange, g=G(32); const s=[.6,.75,.88,1][stage]||1; let TP=[];
  const cx=16, by=27, w=13*s, h=7.5*s, hx=cx-w*.45, hy=by-h*1.25, hr=6.4*s;
  // 尾巴：身體右邊翹起一小截，尖端深色
  if(stage>=2){ const F={"-1":[[0,0],[1,-1],[1,-2]],"0":[[0,0],[1,-1],[2,-2]],"1":[[0,0],[2,-1],[3,-1]],"2":[[0,0],[2,0],[3,-1]]}[String(Math.max(-1,Math.min(2,Math.round(tw))))];
    const bx=Math.round(cx+w-2), b2=Math.round(by-h*1.1); F.forEach(([x,y])=>{ for(let j=0;j<2;j++) for(let i=0;i<2;i++){ const q=[bx+x+i,b2+y+j]; set(g,q[0],q[1],C.b); TP.push(q);} }); }
  // 身體（圓角的長吐司）
  ell(g,cx,by-h*.6,w,h,C.b); rect(g,Math.round(cx-w+1),Math.round(by-h*.6),Math.round(w*2-2),Math.round(h*.6),C.b);
  // 頭＋耳朵
  [-1,1].forEach(sx=>tri(g,[hx+sx*hr*1.0,hy-hr*.2],[hx+sx*hr*.3,hy-hr*.78],[hx+sx*hr*.88,hy-hr*1.38],C.b));
  ell(g,hx,hy,hr*1.18,hr*.96,C.b);
  // 前腳
  ell(g,hx-hr*.45,by-.5,2*s,1.3,C.b); ell(g,hx+hr*.55,by-.5,2*s,1.3,C.b);
  outline(g);
  // 立體：下面和右邊陰影、上面亮面
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){ if(g[y][x]!==C.b) continue; if(get(g,x,y+1)===KO||(get(g,x+1,y)===KO&&x>hx+hr)) g[y][x]=C.s; }
  TP.forEach(([x,y])=>{ if(g[y][x]&&g[y][x]!==KO) g[y][x]=C.b; });
  ell(g,cx+w*.25,by-h*1.35,w*.35,h*.14,C.l,1);
  ell(g,hx-hr*.5,hy-hr*.55,hr*.3,hr*.13,C.l,1); set(g,Math.round(hx-hr*.8),Math.round(hy-hr*.42),W);
  // 耳內
  [-1,1].forEach(sx=>tri(g,[hx+sx*hr*.82,hy-hr*.5],[hx+sx*hr*.5,hy-hr*.78],[hx+sx*hr*.8,hy-hr*1.08],C.e));
  // 花紋
  if(c==="orange"||c==="gray"){ for(let i=0;i<3;i++){ const x=Math.round(cx+i*3.2); for(let j=0;j<3;j++){ const yy=Math.round(by-h*1.52)+j; if(get(g,x,yy)===C.b||get(g,x,yy)===C.l) set(g,x,yy,C.p); } } }
  if(c==="calico"){ ell(g,cx+w*.4,by-h*.9,3.4*s,2.6*s,C.p,1); ell(g,cx+w*.05,by-h*.35,2.6*s,2*s,C.p2,1); ell(g,hx+hr*.55,hy-hr*.45,2.2*s,2*s,C.p,1); }
  if(TP.length) TP.slice(-4).forEach(([x,y])=>set(g,x,y,C.dark?"#2c2740":C.p));
  // 臉（小眼睛，跟糰子貓同一套）
  const ey=Math.round(hy-hr*.3), d=Math.round(hr*.48), fx=Math.round(hx);
  if(!o.fs) o.fs="bean";
  if(o.fs){ // 試臉型
    const E=C.dark?"#fff3c4":KO, B="#ff9fb3";
    if(o.fs==="big"){ faceC(g,f,Math.round(hy-hr*.05),2,C,hx,hy,hr*1.18,hr,fx); return svg(g); }
    if(o.fs==="bean"){ beanFace(g,f,fx,ey,d,C,hx,hy,hr); }
    if(o.fs==="omega"){ rect(g,fx-d,ey,2,2,E); rect(g,fx+d-1,ey,2,2,E); set(g,fx-d,ey,W); set(g,fx+d-1,ey,W); [[-2,0],[-1,1],[0,0],[1,1],[2,0]].forEach(([x,y])=>set(g,fx+x,ey+3+y,E)); rect(g,fx-d-3,ey+2,2,1,B); rect(g,fx+d+2,ey+2,2,1,B);
      [[-1,0],[-2,0],[-2,1]].forEach(([x,y])=>{ set(g,Math.round(hx-hr*1.15)+x+1,ey+2+y,"#a07a6a"); set(g,Math.round(hx+hr*1.15)-x-1,ey+2+y,"#a07a6a"); }); }
    if(o.fs==="sleepy"){ [[fx-d-1,0],[fx-d,1],[fx-d+1,1],[fx-d+2,0]].forEach(([x,y])=>set(g,x,ey+1+y,E)); [[fx+d-2,0],[fx+d-1,1],[fx+d,1],[fx+d+1,0]].forEach(([x,y])=>set(g,x,ey+1+y,E)); set(g,fx,ey+3,E); set(g,fx-1,ey+4,E); set(g,fx+1,ey+4,E); rect(g,fx-d-3,ey+3,3,1,B); rect(g,fx+d+1,ey+3,3,1,B); }
    if(o.fs==="dot"){ pat(g,fx-d-1,ey,["KK","KK"],{K:E}); pat(g,fx+d-1,ey,["KK","KK"],{K:E}); set(g,fx-d-1,ey,W); set(g,fx+d-1,ey,W); rect(g,fx-1,ey+3,2,1,"#ff7a9a"); set(g,fx-1,ey+4,E); set(g,fx,ey+4,E); rect(g,fx-d-3,ey+2,2,2,B); rect(g,fx+d+1,ey+2,2,2,B); }
    return svg(g); }
  eyes(g,f==="laugh"?"happy":(["sweat","hungry","tongue"].includes(f)?"normal":f),fx-d-1,fx+d-1,ey,C);
  rect(g,fx-d-3,ey+3,2,1,R); rect(g,fx+d+1,ey+3,2,1,R);
  if(f==="love"){ set(g,fx-1,ey+4,KO); set(g,fx,ey+5,KO); set(g,fx+1,ey+5,KO); set(g,fx+2,ey+4,KO); } else mouth(g,f,fx-1,ey+3);
  if(f==="angry"||f==="sulky") pat(g,Math.round(hx+hr*.6),Math.round(hy-hr*.75),["R.R",".R.","R.R"],{R:"#e2445c"});
  if(f==="love") pat(g,Math.round(hx+hr*.7),Math.round(hy-hr*1.35),[".R.R.","RRRRR",".RRR.","..R.."],{R:"#ff3d6a"});
  return svg(g); }
window.LoafO = loafO;
// ===== 星星貓 =====
function star2(stage,c,f,v,o){ v=v||1; o=o||{}; const tw=o.tail||0; const C=COAT[c]||COAT.orange, g=G(32); const s=[.6,.72,.86,1][stage]||1; let TP=[];
  const cx=16, base=30.5, hr=8.6*s, hrx=hr*1.15, bw=6.6*s, bh=5.4*s, by=base-bh, hy=by-bh*.55-hr*.55;
  const SY="#ffd84a", SO="#b37400";
  // 尾巴：從身體後面往上翹、尾巴尖是星星
  if(stage>=2){ const k=String(Math.max(-1,Math.min(2,Math.round(tw)))); const F={"-1":[[0,0],[1,-1],[1,-2],[1,-3],[1,-4]],"0":[[0,0],[1,-1],[2,-2],[2,-3],[2,-4]],"1":[[0,0],[1,-1],[2,-2],[3,-3],[3,-4]],"2":[[0,0],[1,-1],[2,-1],[3,-2],[4,-3]]}[k];
    const bx=Math.round(cx+bw*.75), b2=Math.round(base-2.5*s); F.forEach(([x,y],i)=>{ const t=i<2?2:1; for(let j=0;j<t;j++) for(let ii=0;ii<t;ii++){ const q=[bx+x+ii,b2+y+j]; set(g,q[0],q[1],C.b); TP.push(q);} }); TP.end=[bx+F[F.length-1][0], b2+F[F.length-1][1]]; }
  // 身體＋腳
  ell(g,cx,by,bw,bh,C.b); ell(g,cx-bw*.5,base-.8,2.2*s,1.3,C.b); ell(g,cx+bw*.5,base-.8,2.2*s,1.3,C.b); rect(g,Math.round(cx-bw*.5),Math.floor(base-2),Math.round(bw),2,C.b);
  // 耳朵＋頭
  [-1,1].forEach(sx=>tri(g,[cx+sx*hrx*.98,hy-hr*.15],[cx+sx*hrx*.28,hy-hr*.82],[cx+sx*hrx*.9,hy-hr*1.42],C.b));
  ell(g,cx,hy,hrx,hr*.9,C.b);
  outline(g);
  const sh=(x0,y0,rx0,ry0)=>{ for(let y=0;y<32;y++)for(let x=0;x<32;x++){ if(g[y][x]!==C.b) continue; const dx=(x+.5-x0)/rx0, dy=(y+.5-y0)/ry0; if(dx*.7+dy*.9>.8 && dx*dx+dy*dy<1.6 && (get(g,x+1,y)===KO||get(g,x,y+1)===KO||dx*.7+dy*.9>1)) g[y][x]=C.s; } };
  sh(cx,by,bw,bh); sh(cx,hy,hrx,hr*.9);
  TP.forEach(([x,y])=>{ if(g[y]&&g[y][x]&&g[y][x]!==KO) g[y][x]=C.b; });
  ell(g,cx-hrx*.45,hy-hr*.55,hrx*.2,hr*.1,C.l,1); set(g,Math.floor(cx-hrx*.68),Math.floor(hy-hr*.42),W);
  ell(g,cx,by+bh*.25,bw*.55,bh*.6,C.belly,1);
  [-1,1].forEach(sx=>tri(g,[cx+sx*hrx*.8,hy-hr*.45],[cx+sx*hrx*.5,hy-hr*.78],[cx+sx*hrx*.82,hy-hr*1.12],C.e));
  if(c==="calico"){ ell(g,cx+hrx*.55,hy-hr*.35,hrx*.28,hr*.28,C.p,1); ell(g,cx-bw*.5,by,bw*.3,bh*.35,C.p2,1); }
  if(c==="orange"||c==="gray"){ [-3,3].forEach(o2=>{ for(let j=0;j<2;j++){ const xx=cx+o2-1+(o2>0?1:0), yy=Math.round(hy-hr*.82)+j; if(get(g,xx,yy)===C.b) set(g,xx,yy,C.p); } }); }
  // v2：身上的小星點
  if(v===2){ [[-.5,-.3],[.55,.1],[-.2,.55],[.35,-.55]].forEach(([dx,dy],i)=>{ const x=Math.round(cx+dx*bw), y=Math.round(by+dy*bh); if(g[y]&&g[y][x]&&g[y][x]!==KO){ set(g,x,y,i%2?"#fff6c4":SY); } }); [[-.75,.25],[.8,.35]].forEach(([dx,dy])=>{ const x=Math.round(cx+dx*hrx), y=Math.round(hy+dy*hr); set(g,x,y,SY); }); }
  // 額頭的星星
  const fy=Math.round(hy-hr*.7); pat(g,cx-1,fy-1,[".Y.","YWY",".Y."],{Y:SY,W:"#fff6c4"});
  // v3：星星項圈
  if(v===3){ const ny=Math.round(by-bh*.85); rect(g,Math.round(cx-bw*.6),ny,Math.round(bw*1.2),1,"#7a5cc8"); pat(g,cx-2,ny,[".KYK.","KYWYK",".KYK.","..K.."],{K:SO,Y:SY,W:"#fff6c4"}); }
  // 尾巴尖的星星
  if(TP.end){ const [ex,ey]=TP.end; if(v===3) pat(g,ex-1,ey-3,[".KK","KYK.".slice(0,3),"KYY",".KK"],{K:SO,Y:SY}); else pat(g,ex-2,ey-3,["..K..",".KYK.","KYWYK",".KYK.","..K.."],{K:SO,Y:SY,W:"#fff6c4"}); }
  // 臉
  FSH=(o.look|0)*2;
  if(o.fs){ const E=C.dark?"#fff3c4":KO, B="#ff9fb3", ey=Math.round(hy-hr*.45), d=3, fx=cx;
    if(o.fs==="big") faceC(g,f,Math.round(hy+hr*.02),Math.max(3,Math.round(hrx*.3)),C,cx,hy,hrx,hr,16);
    else if(o.fs==="bean") beanFace(g,f,fx,ey,d,C,cx,hy,hrx*.9);
    else if(o.fs==="starpupil"){ [fx-d-5,fx+d].forEach(x=>pat(g,x,ey-1,[".KKK.","KKYKK","KYWYK","KKYKK",".KKK."],{K:E,Y:"#ffd84a",W:"#fff6c4"})); rect(g,fx-d-6,ey+4,2,1,B); rect(g,fx+d+4,ey+4,2,1,B); [[-2,0],[-1,1],[0,1],[1,0]].forEach(([x,y])=>set(g,fx+x,ey+4+y,KO)); }
    else if(o.fs==="omega"){ [fx-d-2,fx+d].forEach(x=>{ rect(g,x,ey,2,2,E); set(g,x,ey,W); }); [[-2,0],[-1,1],[0,0],[1,1]].forEach(([x,y])=>set(g,fx+x,ey+4+y,E)); rect(g,fx-d-4,ey+3,2,1,B); rect(g,fx+d+3,ey+3,2,1,B); [[0,0],[-1,0],[-1,1]].forEach(([x,y])=>{ set(g,Math.round(cx-hrx)+1+x,ey+2+y,"#a07a6a"); set(g,Math.round(cx+hrx)-2-x,ey+2+y,"#a07a6a"); }); }
    else if(o.fs==="sleepy"){ [fx-d-2,fx+d].forEach(x=>{ set(g,x-1,ey+1,E); set(g,x,ey+2,E); set(g,x+1,ey+2,E); set(g,x+2,ey+1,E); }); [[-1,0],[0,0]].forEach(([x,y])=>set(g,fx+x,ey+4+y,E)); set(g,fx-2,ey+5,E); set(g,fx+1,ey+5,E); rect(g,fx-d-4,ey+3,3,1,B); rect(g,fx+d+2,ey+3,3,1,B); }
    else if(o.fs==="dot"){ [fx-d-2,fx+d].forEach(x=>{ rect(g,x,ey,2,2,E); set(g,x,ey,W); }); rect(g,fx-1,ey+4,2,1,"#ff7a9a"); set(g,fx-1,ey+5,E); set(g,fx,ey+5,E); rect(g,fx-d-4,ey+3,2,2,B); rect(g,fx+d+3,ey+3,2,2,B); }
  }
  else if(v===2) faceC(g,f,Math.round(hy+hr*.02),Math.max(3,Math.round(hrx*.3)),C,cx,hy,hrx,hr,16);
  else { const fx=cx, ey=Math.round(hy-hr*.12), d=Math.round(hrx*.36); beanOrSmall(g,f,fx,ey,d,C,cx,hy,hrx); }
  return svg(g); }
function beanOrSmall(g,f,fx,ey,d,C,hx,hy,hr){ // 小圓眼（糰子貓那套縮小）
  const E=C.dark?"#fff3c4":KO;
  const simple={normal:1,hungry:1,sweat:1};
  if(simple[f]){ [fx-d-1,fx+d-1].forEach(x=>pat(g,x,ey,["KK","KK"].map(r=>r),{K:E})); set(g,fx-d-1,ey,W); set(g,fx+d-1,ey,W); rect(g,fx-d-3,ey+3,2,1,"#ff9fb3"); rect(g,fx+d+1,ey+3,2,1,"#ff9fb3"); [[-1,0],[0,1],[1,1],[2,0]].forEach(([x,y])=>set(g,fx-1+x,ey+4+y,KO)); if(f==="hungry"){ set(g,fx+1,ey+6,"#9fd3ff"); set(g,fx+1,ey+7,"#9fd3ff"); } if(f==="sweat"){ const sx=Math.round(hx+hr*.75), sy=Math.round(hy-hr*.5); set(g,sx,sy,"#7ab8e6"); rect(g,sx-1,sy+1,2,2,"#7ab8e6"); } return; }
  beanFace(g,f,fx,ey,d,C,hx,hy,hr*.9); }
window.Star2 = star2;






// ===================== palette_draft.js（12/22 配對上線：從私人倉庫 docs/mpet_breeds 搬過來）=====================
// ===== 配色＋花紋（預覽） =====
let PATN=null;
const _svg=svg.bind(null);
function hx(h){h=h.replace("#","");return[0,2,4].map(i=>parseInt(h.substr(i,2),16));}
function th(a){return"#"+a.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,"0")).join("");}
function mix(a,b,t){const A=hx(a),B=hx(b);return th(A.map((v,i)=>v+(B[i]-v)*t));}
function lum(c){const[r,g,b]=hx(c);return(.299*r+.587*g+.114*b)/255;}
function mkCoat(b,p,o){o=o||{};const dark=lum(b)<.42;return{b,l:mix(b,"#ffffff",dark?.18:.42),s:mix(b,"#3b2a30",dark?.25:.16),p:p,p2:o.p2||mix(p,"#3b2a30",.45),belly:o.belly||(dark?mix(b,"#ffffff",.25):mix(b,"#ffffff",.7)),e:o.e||"#ffc2cf",dark:dark?1:0,g:o.g};}
function applyPat(g){ const P=PATN; if(!P||P.k==="solid") return; const C=P.C, body=new Set([C.b,C.s,C.l]); let x0=99,y0=99,x1=-1,y1=-1;
  for(let y=0;y<32;y++)for(let x=0;x<32;x++) if(body.has(g[y][x])){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}
  if(x1<0) return; const w=x1-x0+1,h=y1-y0+1, isB=(x,y)=>g[y]&&body.has(g[y][x]);
  const put=(x,y,c)=>{ if(isB(x,y)) g[y][x]= g[y][x]===C.s ? mix(c,"#3b2a30",.18) : c; };
  const each=fn=>{ for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++) if(isB(x,y)) fn(x,y,(x-x0+.5)/w,(y-y0+.5)/h); };
  const blob=(cx,cy,r,c)=>{ for(let y=Math.floor(cy-r);y<=cy+r;y++)for(let x=Math.floor(cx-r);x<=cx+r;x++){ const dx=x+.5-cx,dy=y+.5-cy; if(dx*dx+dy*dy<=r*r) put(x,y,c);} };
  const W="#ffffff", cx=x0+w/2;
  switch(P.k){
    case "tabby": each((x,y,u,v)=>{ if(v<.2 && Math.abs(x+.5-cx)<4.5 && ((x-Math.floor(cx)+30)%3===0)) put(x,y,C.p); if((u<.14||u>.86) && v>.3 && v<.85 && (y%3===0)) put(x,y,C.p); }); break;
    case "tux": each((x,y,u,v)=>{ if((v>.6 && Math.abs(u-.5)<.26) || v>.9) put(x,y,W); }); break;
    case "socks": each((x,y,u,v)=>{ if(v>.86) put(x,y,W); }); break;
    case "point": each((x,y,u,v)=>{ if(v<.17 || v>.9 || u<.07 || u>.93) put(x,y,C.p); }); break;
    case "spots": { let k=(P.seed||5)*7919; for(let i=0;i<7;i++){ k=(k*1103515245+12345)&0x7fffffff; const u=.12+(k%1000)/1000*.76; k=(k*1103515245+12345)&0x7fffffff; const v=.15+(k%1000)/1000*.75; if(Math.abs(u-.5)<.22&&v>.25&&v<.55) continue; blob(x0+u*w,y0+v*h,1.3+(i%2)*.5,C.p);} break; }
    case "calico": blob(x0+w*.22,y0+h*.2,w*.17,C.p); blob(x0+w*.82,y0+h*.6,w*.16,C.p2); blob(x0+w*.65,y0+h*.12,w*.09,C.p2); break;
    case "cape": each((x,y,u,v)=>{ if(v<.38 && !(Math.abs(u-.5)<.18 && v>.22)) put(x,y,C.p); }); break;
    case "heart": { const hx0=Math.round(x0+w*.74), hy0=Math.round(y0+h*.55); [".R.R.","RRRRR",".RRR.","..R.."].forEach((r,j)=>[...r].forEach((ch,i)=>{ if(ch==="R") put(hx0-2+i,hy0+j,C.p); })); break; }
    case "grad": each((x,y,u,v)=>{ const t=Math.max(0,Math.min(1,(v-.15)/.8)); g[y][x]= mix(C.g||C.p, g[y][x]===C.s?C.s:C.b, t*.85+ (g[y][x]===C.l?.15:0)); }); break;
    case "star": each((x,y,u,v)=>{ const k=(x*73+y*151+(P.seed||1)*31)%41; if(k===0) g[y][x]=W; else if(k===7) g[y][x]="#ffe27a"; }); break;
  }
}
svg=g=>{ if(PATN) applyPat(g); return _svg(g); };
const COATS = [
 // 一般（自然色）
 ["橘子","#ffbd6e","#e07b35"],["牛奶","#ffffff","#d6ccc2"],["黑糖","#4d4660","#2c2740"],["灰灰","#bcc3d0","#848c9d"],["奶茶","#e9cfae","#b88a5e"],
 ["焦糖","#d99a5b","#a8642e"],["可可","#8a5f4a","#5e3d30"],["藍灰","#9aa7c2","#6b7896"],["奶油","#fff0c8","#e8c87a"],["肉桂","#c98463","#8f4f37"],
 ["銀白","#e4e8ee","#a9b2c0"],["煤炭","#5a5654","#353232"],
 // 稀有（粉彩）
 ["草莓","#ffc6d3","#f08aa6"],["薄荷","#c8f0de","#7ccaa6"],["薰衣草","#ddd0f5","#a68ad6"],["檸檬","#fff2a0","#e8c84a"],["蜜桃","#ffd3bd","#f59c7a"],
 ["天空","#c4e3ff","#7aaee6"],["櫻花","#ffe0ea","#f4a3bd"],["抹茶","#d8e6b0","#9cb46a"],["芋頭","#d9c4e6","#9d7bb8"],["蘇打","#c6f2f5","#6fcfd8"],
 ["棉花糖","#fff0f6","#ffb3d1"],["焦糖布丁","#ffe6a6","#c27a3a"],
 // 超稀有（夢幻）
 ["彩虹糖","#fff5fb","#ff8fc8",{g:"#8fd8ff"}],["夕陽","#ffd08a","#ff7a6a",{g:"#ff6f91"}],["深海","#5d7fc4","#2f4a8a",{g:"#7ef0e0"}],["星夜","#3a3470","#221d4a",{g:"#a48cff"}],
 ["蜜糖金","#ffe08a","#d9a520",{g:"#fff6c4"}],["玫瑰","#e86f8f","#a83a5c",{g:"#ffd0dc"}],["翡翠","#5fc9a0","#2e8a68",{g:"#d4ffe8"}],["琉璃","#7a9bff","#4a5fd6",{g:"#e0c4ff"}],
 ["雪花","#f2f8ff","#b8d4f0",{g:"#ffffff"}],["熔岩","#3f2f33","#ff6a3d",{g:"#ffb04d"}],["幽靈","#e8e4f8","#b8b0dc",{g:"#ffffff"}],["月光","#f6f0d8","#c9bb88",{g:"#ffffff"}],
].map(([n,b,p,o],i)=>({id:"c"+i,n,r:i<12?0:i<24?1:2,C:mkCoat(b,p,o)}));
const PATS=[["solid","純色",0],["tabby","虎斑",0],["tux","賓士",0],["socks","白襪",0],["spots","斑點",1],["calico","三花",1],["point","重點色",1],["cape","披風",1],["heart","愛心斑",2],["grad","漸層",2],["star","星屑",2]].map(([k,n,r])=>({k,n,r}));
const SHAPES=[["mochi","糰子貓",Mochi2,0],["chibi","大眼Q貓",Chibi2,0],["loaf","吐司貓",LoafO,0],["star","星星貓",Star2,0]];
function drawAny(shape,st,coat,pat,face,o){ o=o||{}; COAT.__x=coat.C; PATN={k:pat.k,C:coat.C,seed:o.seed||3};
  try{ if(shape.hy) return MpetHy.draw(shape.id,st,"__x",face,o);
    const [id,,fn]=shape.a; if(id==="loaf") return fn(st,"__x",face,o); return fn(st,"__x",face,1,o); } finally{ PATN=null; } }
window.MB={COATS,PATS,drawAny,shapes:()=>[...SHAPES.map(a=>({id:a[0],n:a[1],a,r:0})),...MpetHy.ids.filter(i=>!["aurora","galaxy","phoenix"].includes(i)).map(i=>({id:i,n:MpetHy.names[i],hy:1,r:1}))],legend:()=>["aurora","galaxy","phoenix"].map(i=>({id:i,n:MpetHy.names[i],hy:1,r:3}))};

// ===================== real_breeds.js（12/22 配對上線：從私人倉庫 docs/mpet_breeds 搬過來）=====================
// ===== 真實貓品種（預覽 12/21）：每個品種用頭型、耳朵、毛長、腳、尾巴、眼睛、花紋區分 =====
const EYEC={blue:"#5fa8ff",green:"#6fcf6a",gold:"#f2c12e",copper:"#ec8a2e",amber:"#e0a83a",aqua:"#5fd6c8",hazel:"#b7b84a",lemon:"#e8e05a"};
function coatOf(c){ const dk=lum(c.b)<.3; return Object.assign({l:mix(c.b,"#ffffff",.45),s:mix(c.b,"#3b2a30",.2),belly:mix(c.b,"#ffffff",.6),e:"#ffc2cf",dark:dk?1:0},c); }
function realCat(stage,B,f,o){ o=o||{}; const C=coatOf(B.c), g=G(32), R=G(32), s=[.6,.72,.86,1][stage]||1, tw=o.tail||0;
  const kit=stage<3, bf=B.big||1;
  const put=(x,y,c,t)=>{ x=Math.floor(x); y=Math.floor(y); if(x<0||y<0||x>31||y>31) return; g[y][x]=c; R[y][x]=t; };
  const fe=(cx,cy,rx,ry,t,c)=>{ for(let y=Math.floor(cy-ry-1);y<=cy+ry+1;y++)for(let x=Math.floor(cx-rx-1);x<=cx+rx+1;x++){ const dx=(x+.5-cx)/rx,dy=(y+.5-cy)/ry; if(dx*dx+dy*dy<=1) put(x,y,c||C.b,t);} };
  const ft=(a,b,c,t,col)=>{ const xs=[a[0],b[0],c[0]],ys=[a[1],b[1],c[1]]; for(let y=Math.floor(Math.min(...ys));y<=Math.max(...ys);y++)for(let x=Math.floor(Math.min(...xs));x<=Math.max(...xs);x++){ const px=x+.5,py=y+.5,d=(p,q)=>(px-q[0])*(p[1]-q[1])-(p[0]-q[0])*(py-q[1]); const d1=d(a,b),d2=d(b,c),d3=d(c,a); if(!((d1<0||d2<0||d3<0)&&(d1>0||d2>0||d3>0))) put(x,y,col||C.b,t);} };
  const cx=16, base=30.5, fluffy=B.fur==="long"||B.fur==="mane"||B.fur==="curlyL";
  let bw=6.4*s*(B.bw||1)*bf*(fluffy?1.08:1), bh=5.8*s*(B.bh||1)*bf, by=base-bh;
  if(B.legs==="short"){ bh*=.78; by=base-bh; }
  if(B.legs==="tall"){ by=base-bh-2.4*s; }
  const hr=7.9*([.8,.84,.92,1][stage]||1)*(B.hs||1)*Math.sqrt(stage<=1?Math.max(bf,1):bf), hrx=hr*Math.max(B.hw||1.15,stage<=1?1.15:stage===2?1.1:0), hry=hr*.9*(B.hh||1);
  let hy=by-bh*.55-hry*.5; const earTop=hy-hry*(1.6+(B.ear==="big"?.35:0)); if(earTop<1.5) hy+=1.5-earTop;
  realCat.geo={x:cx, top:hy-hry, ex:cx+hrx*.62, ey:hy-hry*.95, w:hrx*2};   // 12/22 給飾品、天使、老貓帽子用
  // 尾巴（身體後面）
  const T=B.tail||"norm";
  if(stage>=2&&T!=="none"){ const x0=cx+bw*.75, y0=base-1.4*s;
    if(T==="bob"){ fe(cx+bw*.98,base-2.2*s,1.9*s,1.7*s,"t"); }
    else { const P1=[cx+bw*1.5,base-.4], P2=[cx+Math.max(bw*1.5,hrx*.98)+1+tw*1.2, base-bh*(T==="thin"?1.75:1.5)]; const n=22;
      for(let i=0;i<=n;i++){ const t=i/n,a=(1-t)*(1-t),b=2*(1-t)*t,c=t*t; const px=a*x0+b*P1[0]+c*P2[0], py=a*y0+b*P1[1]+c*P2[1];
        const r=T==="plume"?(1+t*1.5)*s*1.05:T==="thin"?.75*s:T==="thick"?1.4*s:1.05*s; fe(px,py,Math.max(.7,r),Math.max(.7,r),"t"); } } }
  // 身體
  fe(cx,by,bw,bh,"b");
  if(B.legs==="tall"){ [-1,1].forEach(sx=>{ const lx=cx+sx*bw*.38; for(let y=Math.floor(by);y<=base;y++) for(let k=-1;k<=1;k++) if(k<1||s>.8) put(lx+k,y,C.b,"l"); fe(lx,base-.7,1.6*s,1,"l"); }); }
  else if(B.legs==="short"){ [-1,1].forEach(sx=>fe(cx+sx*bw*.36,base-.7,1.6*s,1.1,"l")); }
  else { [-1,1].forEach(sx=>{ const lx=cx+sx*bw*.3; for(let y=Math.floor(by+bh*.1);y<=base-1;y++) for(let k=-1;k<=1;k++) put(lx+k*s,y,C.b,"l"); fe(lx,base-.9,1.8*s,1.2,"l"); }); }
  // 耳朵（頭後面）
  const E=B.ear||"norm", ez=B.ez||1, tips=[], inner=[];
  [-1,1].forEach(sx=>{ let o,i,t;
    if(E==="big"){ o=[cx+sx*hrx*1.04,hy-hry*.12]; i=[cx+sx*hrx*.22,hy-hry*.78]; t=[cx+sx*hrx*1.12,hy-hry*(.85+.8*ez)]; }
    else if(E==="small"||E==="fold"){ o=[cx+sx*hrx*.95,hy-hry*.42]; i=[cx+sx*hrx*.36,hy-hry*.9]; t=[cx+sx*hrx*.84,hy-hry*(1.22+.1*ez)]; }
    else { o=[cx+sx*hrx*.95,hy-hry*.32]; i=[cx+sx*hrx*.22,hy-hry*.84]; t=[cx+sx*hrx*.8,hy-hry*(.92+.6*ez)]; }
    if(E!=="fold"){ ft(o,i,t,"e"); tips.push([t,sx]); inner.push([o,i,t]); }
    if(E==="curl"){ for(let k=1;k<=3;k++) fe(t[0]+sx*k*.9*s,t[1]+k*k*.35*s,.8,.8,"e"); }
  });
  // 頭（楔形／圓臉／大腮幫子）
  const wedge=(B.wedge||0)*([.15,.3,.65,1][stage]||1), jowl=B.jowl||0;   // 小貓臉圓圓的，長大才變尖
  for(let y=Math.floor(hy-hry-1);y<=hy+hry+1;y++){ const dy=(y+.5-hy)/hry; if(Math.abs(dy)>1) continue; let w=hrx*Math.sqrt(1-dy*dy);
    if(dy>0) w*=1-wedge*dy*.85; w*=1+jowl*Math.exp(-(((dy-.3)/.3)**2))*.12;
    for(let x=Math.floor(cx-w-1);x<=cx+w+1;x++) if(Math.abs(x+.5-cx)<=w) put(x,y,C.b,"h"); }
  if(fluffy){ // 長毛：臉頰下半和身體兩邊的毛一撮一撮翹出去
    const mane=B.fur==="mane"; for(let y=1;y<31;y++){ const v=(y+.5-hy)/hry; const onH=v>.05&&v<1.05, onB=y>by-bh*.4&&y<base-1.5; if(!onH&&!onB) continue; if((y+(mane?0:1))%2) continue;
      let L=-1,Rr=-1; for(let x=0;x<32;x++) if(R[y][x]&&R[y][x]!=="t"){ if(L<0) L=x; Rr=x; } if(L<0) continue; const n=mane&&onH?2:1;
      for(let k=1;k<=n;k++){ if(!R[y][L-k]) put(L-k,y,C.b,"f"); if(!R[y][Rr+k]) put(Rr+k,y,C.b,"f"); } if(mane&&onH&&!R[y+1][L-1]) put(L-1,y+1,C.b,"f"); if(mane&&onH&&!R[y+1][Rr+1]) put(Rr+1,y+1,C.b,"f"); } }
  outline(g); for(let y=0;y<32;y++)for(let x=0;x<32;x++) if(g[y][x]===KO&&!R[y][x]) R[y][x]="k";
  // 摺耳：小小的耳朵往前蓋在頭上
  if(E==="fold"){ [-1,1].forEach(sx=>ft([cx+sx*hrx*.1,hy-hry*.98],[cx+sx*hrx*.98,hy-hry*.62],[cx+sx*hrx*.72,hy-hry*.34],"e",mix(C.b,"#3b2a30",.2)));
    const isE=(x,y)=>R[y]&&R[y][x]==="e"; const cr=[]; for(let y=0;y<32;y++)for(let x=0;x<32;x++) if(isE(x,y)&&!isE(x,y+1)) cr.push([x,y]); cr.forEach(([x,y])=>{ g[y][x]=KO; R[y][x]="k"; }); }
  // 臉的位置先算好（花紋、捲毛不能畫在這裡）
  const ey=Math.round(hy-hry*.08+(B.flat?hry*.08:0));
  let hL=99,hR=99; for(let y=ey-1;y<=ey+3;y++){ let a=0,b2=0; while(R[y]&&R[y][15-a]==="h") a++; while(R[y]&&R[y][16+b2]==="h") b2++; hL=Math.min(hL,a); hR=Math.min(hR,b2); }
  // 眼睛（左眼 16-d-4～16-d-1、右眼 16+d～16+d+3）一定要在頭裡面，至少留 1 格
  const mL=5, mR=f==='love'||f==='star'?6:5;   // 愛心眼、星星眼 5 格寬
  const d=Math.max(2,Math.min(Math.round(hrx*(B.eyeGap||.3)),hL-mL,hR-mR));
  const sh0=Math.max(-Math.max(0,hL-mL-d),Math.min(Math.max(0,hR-mR-d),(o.look|0)*2));
  const inFace=(x,y)=>x>=16-d-5+sh0&&x<=16+d+4+sh0&&y>=ey-2&&y<=ey+5;
  const pre=g.map(r=>r.slice());
  // 花紋
  const P=B.pat||"solid", pc=C.p||mix(C.b,"#3b2a30",.45), p2=C.p2||mix(pc,"#3b2a30",.4), WH="#ffffff";
  const kitFade=c=> kit&&(P==="point"||P==="mitted"||P==="snow"||P==="mink") ? mix(c,C.b,[.75,.5,.25][stage]||0) : c;
  const hu=(x)=>(x+.5-cx)/hrx, hv=(y)=>(y+.5-hy)/hry, bu=(x)=>(x+.5-cx)/bw, bv=(y)=>(y+.5-by)/bh;
  const fur=(x,y)=>{ const r=R[y][x]; return r&&r!=="k"; };
  const HN=(x,y,n)=>{ let h=Math.imul(x+1,0x27d4eb2d)^Math.imul(y+7,0x165667b1)^Math.imul(B.seed||3,0x9e3779b1); h=Math.imul(h^(h>>>15),0x85ebca6b); h^=h>>>13; return (h>>>0)%n; };
  const each=fn=>{ for(let y=0;y<32;y++)for(let x=0;x<32;x++) if(fur(x,y)) fn(x,y,R[y][x]); };
  const paint=(x,y,c)=>{ if(y>=0&&y<32&&x>=0&&x<32&&fur(x,y)) g[y][x]=c; };
  const rnd=(k=>()=>{ k=(k*1103515245+12345)&0x7fffffff; return k/0x7fffffff; })(B.seed||11);
  const mask=(x,y)=>{ const u=hu(x),v=hv(y)-.28; return u*u/.2+v*v/.26<1; };
  const muzV=(x,y)=>{ const u=Math.abs(hu(x)),v=hv(y); return v>-.05 && u<(v+.05)*.55; };
  const stripes=(bold)=>each((x,y,r)=>{
    if(r==="h"){ const v=hv(y),u=hu(x); if(v<-.45&&v>-.98&&[-3,0,3].includes(x-Math.floor(cx))) paint(x,y,pc); if(Math.abs(u)>.6&&Math.abs(u)<.92&&Math.abs(v-.16)<.07) paint(x,y,pc); if(bold&&Math.abs(u)>.55&&Math.abs(u)<.88&&Math.abs(v-.4)<.07) paint(x,y,pc); }
    else if(r==="b"||r==="f"){ if(Math.abs(bu(x))>(bold?.3:.42)&&y%4!==0&&((x+(bold?0:1))%(bold?3:4)===0||(bold&&(x%3===1)&&Math.abs(bu(x))>.6))) paint(x,y,pc); }
    else if(r==="t"){ if(x%3===0) paint(x,y,pc); } });
  const dots=(ring,n)=>{ for(let i=0;i<n;i++){ const x=Math.floor(cx-bw*1.1+rnd()*bw*2.4), y=Math.floor(hy-hry*.9+rnd()*(base-hy+hry*.6)); if(R[y]&&R[y][x]==="h"&&!(hv(y)<-.6||Math.abs(hu(x))>.6)) continue;
      if(ring){ [[0,-1],[1,0],[0,1],[-1,0],[1,-1],[-1,1]].forEach(([a,b2])=>paint(x+a,y+b2,pc)); paint(x,y,p2); } else { paint(x,y,pc); if(rnd()<.5) paint(x+1,y,pc); } } };
  switch(P){
    case "tabby": stripes(false); break;
    case "toyger": stripes(true); break;
    case "rosette": stripes(false); dots(true,26); break;
    case "spots": dots(false,30); each((x,y,r)=>{ if(r==="h"&&hv(y)<-.45&&[-3,0,3].includes(x-Math.floor(cx))) paint(x,y,pc); if(r==="t"&&x%3===0) paint(x,y,pc); }); break;
    case "ticked": each((x,y,r)=>{ if(HN(x,y,4)===0) paint(x,y,mix(C.b,pc,.5)); else if(HN(x,y,7)===1) paint(x,y,mix(C.b,"#ffffff",.3)); if(r==="t"&&x>cx+bw*1.3&&y<by-bh) paint(x,y,pc); if(r==="h"&&hv(y)<-.6&&Math.abs(x-cx+.5)<1) paint(x,y,mix(C.b,pc,.6)); }); break;
    case "point": case "mitted": case "snow": case "mink": { const pk=kitFade(P==="mink"?mix(pc,C.b,.3):pc);
      each((x,y,r)=>{ if(r==="e"||r==="t"||r==="l"||(r==="h"&&mask(x,y))||(r==="b"&&bv(y)>.72)) paint(x,y,pk); });
      if(P==="mitted"||P==="snow") each((x,y,r)=>{ if(r==="l"||(r==="b"&&bv(y)>.7)) paint(x,y,WH); if(r==="r"||(r==="b"&&Math.abs(bu(x))<.4&&bv(y)<.45)) paint(x,y,WH); });
      if(P==="snow"||B.vmuz) each((x,y,r)=>{ if(r==="h"&&muzV(x,y)) paint(x,y,WH); });
      if(B.gloves) each((x,y,r)=>{ if(r==="l") paint(x,y,WH); }); break; }
    case "van": each((x,y,r)=>{ if(r==="t"||r==="e"||(r==="h"&&hv(y)<-.42&&Math.abs(hu(x))>.12)) paint(x,y,(r==="t"&&x%3===0)?p2:pc); }); break;
    case "calico": each((x,y,r)=>{ const a=(r==="h"&&hu(x)<-.15&&hv(y)<.1)||(r==="e"&&x<cx)||(r==="b"&&bu(x)>.35&&bv(y)<.3), b2=(r==="h"&&hu(x)>.3&&hv(y)<-.3)||(r==="e"&&x>cx)||r==="t"||(r==="b"&&bu(x)<-.5&&bv(y)<0); if(a) paint(x,y,pc); else if(b2) paint(x,y,p2); }); break;
    case "bicolor": each((x,y,r)=>{ const top=(r==="h"&&(hv(y)<-.08||Math.abs(hu(x))>.62)&&!muzV(x,y))||r==="e"||r==="t"||(r==="b"&&Math.abs(bu(x))>.45&&bv(y)<.5); if(top){ paint(x,y,pc); if((r==="b"||r==="t")&&x%3===0) paint(x,y,p2); if(r==="h"&&hv(y)<-.45&&[-3,0,3].includes(x-Math.floor(cx))) paint(x,y,p2); } }); break;
    case "roan": each((x,y,r)=>{ if(HN(x,y,4)===0) paint(x,y,mix(C.b,WH,.7)); else if(HN(x,y,5)===1) paint(x,y,pc); if(r==="h"&&(mask(x,y)||(Math.abs(hu(x))<.55&&Math.abs(hv(y)-.02)<.2))) paint(x,y,C.skin||"#7a5f5f"); if(r==="e") paint(x,y,C.skin||"#7a5f5f"); }); break;
    case "sable": each((x,y,r)=>{ if(r==="e"||r==="t"||r==="l"||(r==="h"&&mask(x,y))) paint(x,y,mix(C.b,"#2a1d18",.25)); }); break;
  }
  if(["tabby","toyger","rosette","spots","ticked","roan"].includes(P)) each((x,y,r)=>{ if(r==="h"&&inFace(x,y)) g[y][x]=pre[y][x]; });
  if(B.light!==0 && P!=="mitted" && P!=="snow" && P!=="roan" && P!=="point" && P!=="mink" && !B.nolight){ // 嘴邊、胸口淺色
    const lc=C.belly; each((x,y,r)=>{ if((r==="h"&&hv(y)>.32&&Math.abs(hu(x))<.32)||(r==="b"&&Math.abs(bu(x))<.38&&bv(y)<.35&&bv(y)>-.6)) paint(x,y,lc); if(r==="r") paint(x,y,mix(lc,WH,.4)); }); }
  if(fluffy){ const rc=mix(C.belly,"#ffffff",.3); each((x,y,r)=>{ if((r==="b"||r==="l")&&Math.abs(bu(x))<.5&&bv(y)<-.1+((x+16)%3)*.14) paint(x,y,P==="point"||P==="mitted"?WH:rc); }); }
  if(B.fur==="rex"||B.fur==="curlyL") each((x,y,r)=>{ if(r==="e"||inFace(x,y)) return; const k=HN(x>>1,y>>1,3), q=(x&1)+(y&1)*2; if(k===0&&q===0) g[y][x]=mix(g[y][x],"#ffffff",.4); else if(k===0&&q===3) g[y][x]=mix(g[y][x],"#3b2a30",.16); else if(k===1&&q===1) g[y][x]=mix(g[y][x],"#ffffff",.25); });
  // 陰影＋亮面
  const near=(x,y)=>get(g,x+1,y)===KO||get(g,x,y+1)===KO||get(g,x+1,y+1)===KO;
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){ const r=R[y][x]; if(!r||r==="k") continue; const dx=r==="h"?hu(x):bu(x), dy=r==="h"?hv(y):bv(y); if(near(x,y)&&dx*.7+dy*.9>.45) g[y][x]=mix(g[y][x],"#3b2a30",C.dark?.25:.16); }
  each((x,y,r)=>{ if(r==="h"){ const u=hu(x)+.48,v=hv(y)+.58; if(u*u/.04+v*v/.02<1) g[y][x]=mix(g[y][x],"#ffffff",.45); } });
  // 耳內粉紅、耳尖的毛
  inner.forEach(([o2,i2,t2])=>{ const m=[(o2[0]+i2[0]+t2[0])/3,(o2[1]+i2[1]+t2[1])/3], k=E==="big"?.5:.42, sh=p=>[m[0]+(p[0]-m[0])*k, m[1]+(p[1]-m[1])*k+.6]; const ec=C.ein||C.e; ft(sh(o2),sh(i2),sh(t2),"x",ec); });
  if(B.tuft) tips.forEach(([t,sx])=>{ const tc=C.tuft||mix(C.b,"#3b2a30",.6); put(t[0],t[1]-1,tc,"k"); put(t[0]+sx*.2,t[1]-2,tc,"k"); if(B.tuft>1) put(t[0]+sx,t[1]-3,tc,"k"); });
  // 無毛貓的皺紋
  if(B.fur==="none"){ const wc=mix(C.b,"#8a4a5a",.35); [-.62,-.46].forEach(v=>{ const y=Math.round(hy+v*hry); for(let x=Math.round(cx-hrx*.4);x<=cx+hrx*.4;x++) if(x!==Math.round(cx)-1&&R[y]&&R[y][x]==="h") g[y][x]=wc; }); const y2=Math.round(by-bh*.1); for(let x=Math.round(cx-bw*.4);x<cx+bw*.4;x++) if(R[y2]&&R[y2][x]==="b") g[y2][x]=wc; }
  // 臉：用網站原本的表情，再把睜開的眼睛換成品種的眼睛顏色
  FSH=sh0;
  const under=g.map(r=>r.slice());
  const FC=Object.assign({},C,{dark:C.dark||((P==='point'||P==='mitted'||P==='snow'||P==='sable'||P==='roan')&&stage>=2&&lum(pc)<.4)?1:0});
  const big=f==="love"||f==="star";
  faceC(g,big?"sleep":f,ey,d,FC,cx,hy,hrx,hr);
  if(big){ const L=16-d-4, Rx=16+d, y=ey-1;   // 小一點的愛心眼／星星眼，才放得進頭裡
    [L,Rx].forEach(x=>{ for(let j=0;j<5;j++) for(let i=0;i<5;i++) set(g,x+i,y-1+j,under[y-1+j]&&under[y-1+j][x+i+sh0]||null); });
    const HP=f==="love"?[".K.K.","KRKRK","KRWRK",".KRK.","..K.."]:["..K..",".KYK.","KYWYK",".KOK.","..K.."], pal=f==="love"?{K:"#a8183a",R:"#ff3d6a",W:"#ffffff"}:{K:"#a86a00",Y:"#ffe14d",O:"#ffb400",W:"#ffffff"};
    [L,Rx].forEach(x=>pat(g,x,y-1,HP,pal));
    if(f==="love"){ FSH=0; pat(g,Math.round(cx+hrx*.72),Math.round(hy-hry*1.38),[".R.R.","RRRRR",".RRR.","..R.."],{R:"#ff3d6a"}); FSH=sh0; }
    else { FSH=0; const sp=(x,yy)=>pat(g,x-1,yy-1,[".Y.","YWY",".Y."],{Y:"#fff3a0",W:"#ffffff"}); sp(Math.round(cx-hrx*1.05),Math.round(hy-hry*.7)); sp(Math.round(cx+hrx*1.05),Math.round(hy-hry*.85)); FSH=sh0;
      const m=ey+3; [[14,0],[15,0],[16,0],[17,0],[14,1],[17,1],[15,2],[16,2]].forEach(([a,b2])=>set(g,a,m+b2,KO)); set(g,15,m+1,"#d9506a"); set(g,16,m+1,"#d9506a"); } }
  const OPEN={normal:1,hungry:1,sweat:1,wink:1,tongue:0};
  if(OPEN[f]){ const L=16-d-4, Rx=16+d, y=ey-1, ec=EYEC[B.eye]||EYEC.gold, ec2=EYEC[B.eye2||B.eye]||ec, EK=C.dark?"#fff3c4":KO;
    const eyeP=(x,c)=>pat(g,x,y,[".KK.","KWIK","KIDK",".KK."],{K:EK,W:"#ffffff",I:c,D:mix(c,"#3b2a30",.5)});
    eyeP(L,ec); if(f!=="wink") eyeP(Rx,ec2); }
  const nose=C.nose||(C.dark?"#c98a9a":"#f2869e"), ny=ey+(B.flat?1:2);
  set(g,15,ny,nose); set(g,16,ny,nose);
  FSH=0;
  // 表情一定要看得到：線條跟底下的毛太像，就換成深色／淺色
  const LT="#fff3c4", lineC=new Set([KO,LT]);
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){ const c=g[y][x], b0=under[y][x]; if(c===b0||!lineC.has(c)||!b0||b0===KO) continue; if(R[y][x]!=="h"&&R[y][x]!=="x"&&R[y][x]!=="f"&&R[y][x]!=="e") continue;
    const want=lum(b0)>.5?KO:LT; if(Math.abs(lum(c)-lum(b0))<.4) g[y][x]=want; }
  const EMO=new Set(["#7ab8e6","#d6ecff","#9b8bb8","#e2445c","#ff3d6a","#fff3a0"]);
  const CL=[]; for(let y=0;y<32;y++)for(let x=0;x<32;x++){ if(g[y][x]!==under[y][x]&&inFace(x,y)&&R[y][x]!=="h"&&!EMO.has(g[y][x])){ CL.push(g[y][x]); g[y][x]=under[y][x]; } } if(o.dbg) window.__clip=CL;   // 腮紅等超出頭的部分切掉
  if(o.dbg){ const OUT=[]; for(let y=0;y<32;y++)for(let x=0;x<32;x++){ if(g[y][x]!==under[y][x]&&inFace(x,y)&&R[y][x]!=="h") OUT.push([x,y,R[y][x]||"-"]); } window.__faceOut=OUT; }
  if(o.dbg){ const L2=[]; for(let y=0;y<32;y++)for(let x=0;x<32;x++){ const c=g[y][x], b0=under[y][x]; if(c!==b0&&b0&&b0!==KO&&(c===KO||c===LT)) L2.push([c,b0]); } window.__faceDbg=L2; }
  return svg(g); }

const RB=[
 // 代號（存檔、後端用，不能改）, 名字, 特色說明, 參數
 ["mix","台灣米克斯","橘白配色、隨處可見的好朋友",{c:{b:"#ffffff",p:"#f4a04a",p2:"#d9782a",belly:"#ffffff"},pat:"bicolor",eye:"gold",nolight:1}],
 ["british","英國短毛貓","圓臉大腮幫子、灰藍色毛、橘色眼睛",{c:{b:"#9aa6ba"},jowl:1.1,hw:1.3,ear:"small",eye:"copper",bw:1.12,light:0}],
 ["fold","蘇格蘭摺耳貓","耳朵往前摺、像貓頭鷹的圓臉",{c:{b:"#f6efe2",p:"#c9a27a"},ear:"fold",hw:1.28,jowl:.6,eye:"copper",pat:"tabby"}],
 ["persian","波斯貓","扁扁的臉、長長的毛、小耳朵",{c:{b:"#fbf8f4",belly:"#ffffff"},fur:"long",flat:1,ear:"small",hw:1.2,hh:1.05,jowl:.5,eye:"copper",tail:"plume",light:0}],
 ["exotic","異國短毛貓","波斯臉但短毛、圓滾滾",{c:{b:"#f6b56a",p:"#d9843a"},flat:1,ear:"small",hw:1.3,jowl:.8,eye:"copper",pat:"tabby",bw:1.1}],
 ["himalayan","喜馬拉雅貓","波斯的長毛＋暹羅的重點色、藍眼睛",{c:{b:"#f4ead8",p:"#5a3f34"},fur:"long",flat:1,ear:"small",hw:1.3,jowl:.4,eye:"blue",pat:"point",tail:"plume"}],
 ["siamese","暹羅貓","三角臉、大耳朵、深色面具、藍眼睛",{c:{b:"#f3e6cf",p:"#4f362c"},wedge:.55,ear:"big",ez:1.05,hw:1.05,eye:"blue",pat:"point",tail:"thin",legs:"tall",bw:.85}],
 ["oriental","東方短毛貓","超大耳朵、細長的臉、綠眼睛",{c:{b:"#8a5a3c"},wedge:.6,ear:"big",ez:1.3,hw:1,eye:"green",tail:"thin",legs:"tall",bw:.82,light:0}],
 ["balinese","峇里貓","長毛版的暹羅、尾巴像羽毛",{c:{b:"#f5ead6",p:"#6a7fa8"},wedge:.45,ear:"big",hw:1.05,eye:"blue",pat:"point",fur:"long",tail:"plume"}],
 ["ragdoll","布偶貓","大大一隻、白手套白圍兜、倒V臉",{c:{b:"#f2efe8",p:"#8495b4"},fur:"long",big:1.08,hw:1.2,eye:"blue",pat:"mitted",vmuz:1,tail:"plume"}],
 ["birman","伯曼貓","重點色加上四隻白手套",{c:{b:"#f5e8d0",p:"#5e4232"},fur:"long",hw:1.2,eye:"blue",pat:"point",gloves:1,tail:"plume"}],
 ["snowshoe","雪鞋貓","重點色、白襪子、鼻子一塊倒V白",{c:{b:"#f2e6d2",p:"#5a4034"},hw:1.15,wedge:.2,eye:"blue",pat:"snow"}],
 ["mainecoon","緬因貓","超大隻、耳尖有毛、獅子鬃毛",{c:{b:"#b68a5e",p:"#5e4130",belly:"#f2e4cf"},fur:"mane",big:1.12,tuft:2,ear:"norm",ez:1.15,eye:"amber",pat:"tabby",tail:"plume",hh:1.08}],
 ["norwegian","挪威森林貓","三角臉、厚厚的毛、銀色虎斑",{c:{b:"#c9ced6",p:"#5c6270",belly:"#ffffff"},fur:"mane",wedge:.35,tuft:1,eye:"green",pat:"tabby",tail:"plume",big:1.06}],
 ["siberian","西伯利亞貓","圓圓的大毛球、金色虎斑",{c:{b:"#e8c48a",p:"#a2753e",belly:"#fff3dc"},fur:"long",hw:1.25,tuft:1,eye:"green",pat:"tabby",tail:"plume",big:1.05}],
 ["sphynx","斯芬克斯貓","沒有毛、皺皺的、超大耳朵",{c:{b:"#f2c6be",s:"#d9a39a",ein:"#e8a0a6",nose:"#d9707f"},fur:"none",ear:"big",ez:1.25,wedge:.3,eye:"lemon",tail:"thin",light:0,bw:.92}],
 ["devon","德文捷克貓","小精靈臉、低低的大耳朵、捲捲短毛",{c:{b:"#c8c2c8"},fur:"rex",ear:"big",ez:1.15,hw:1.15,wedge:.45,eye:"gold",eyeGap:.32,tail:"thin",light:0}],
 ["cornish","柯尼斯捷克貓","高高瘦瘦、波浪捲毛",{c:{b:"#e9c8b6"},fur:"rex",ear:"big",wedge:.5,hw:1,eye:"amber",legs:"tall",tail:"thin",bw:.8,light:0}],
 ["selkirk","塞爾凱克捲毛貓","全身蓬蓬捲捲像小綿羊",{c:{b:"#f2e2c8"},fur:"curlyL",hw:1.25,jowl:.4,eye:"copper",tail:"plume",light:0}],
 ["laperm","拉邦貓","捲捲的毛、紅色虎斑",{c:{b:"#f0a860",p:"#c46a2e"},fur:"rex",wedge:.25,ear:"norm",ez:1.1,eye:"gold",pat:"tabby"}],
 ["curl","美國捲耳貓","耳朵往後捲",{c:{b:"#d0d4da",p:"#4f5563",belly:"#ffffff"},ear:"curl",ez:1.05,eye:"green",pat:"tabby"}],
 ["munchkin","曼赤肯","短短的腿、走路搖搖擺擺",{c:{b:"#f4b56a",p:"#d27c36"},legs:"short",eye:"gold",pat:"tabby",hs:1.05}],
 ["bengal","孟加拉貓","金色身體加上豹紋",{c:{b:"#e8b45a",p:"#4a3020",p2:"#b26e2a",belly:"#fbe6c0"},wedge:.2,eye:"green",pat:"rosette",legs:"tall",bw:.9}],
 ["savannah","薩凡納貓","長腿、超大耳朵、黑色斑點",{c:{b:"#e6c27a",p:"#2f2320",belly:"#fff2d0"},ear:"big",ez:1.35,wedge:.25,eye:"gold",pat:"spots",legs:"tall",bw:.82,hs:.95}],
 ["mau","埃及貓","銀色斑點、綠眼睛、額頭有聖甲蟲紋",{c:{b:"#d4d7dc",p:"#3e4048",belly:"#f6f6f8"},wedge:.2,eye:"green",pat:"spots",seed:7}],
 ["ocicat","歐西貓","像小豹的大斑點",{c:{b:"#e0b98a",p:"#6a4632",belly:"#f8ead4"},eye:"amber",pat:"spots",seed:23,bw:1.05}],
 ["toyger","玩具虎貓","粗粗的虎紋、像迷你老虎",{c:{b:"#f2a246",p:"#3a2620",belly:"#ffeed2"},eye:"gold",pat:"toyger",hw:1.15,bw:1.05}],
 ["abyssinian","阿比西尼亞貓","每根毛都有好幾段顏色、大耳朵",{c:{b:"#d8924e",p:"#7a4a26",belly:"#f2cc9a"},ear:"big",ez:1.05,wedge:.35,eye:"hazel",pat:"ticked",legs:"tall",bw:.88}],
 ["somali","索馬利貓","長毛的阿比西尼亞、狐狸尾巴",{c:{b:"#d0783e",p:"#7a3e20",belly:"#f0c496"},fur:"long",ear:"big",tuft:1,wedge:.35,eye:"green",pat:"ticked",tail:"plume"}],
 ["singapura","新加坡貓","最小隻的貓、大眼睛大耳朵",{c:{b:"#e8d2b0",p:"#8a6a4a",belly:"#fbf0de"},hs:.92,big:.82,ear:"big",eye:"hazel",eyeGap:.33,pat:"ticked"}],
 ["russianblue","俄羅斯藍貓","銀藍色的毛、翠綠眼睛、微笑嘴角",{c:{b:"#8e9cb4"},wedge:.3,ear:"norm",ez:1.15,eye:"green",light:0}],
 ["nebelung","尼比龍貓","長毛的藍貓、像霧一樣",{c:{b:"#a3aec2"},fur:"long",wedge:.25,eye:"green",tail:"plume",light:0}],
 ["bombay","孟買貓","全身漆黑、銅色眼睛，像小黑豹",{c:{b:"#2c2830",nose:"#4a3a44"},hw:1.22,eye:"copper",light:0}],
 ["burmese","緬甸貓","深棕色、金色眼睛、圓圓的",{c:{b:"#6a4632"},hw:1.25,jowl:.3,eye:"gold",pat:"sable",light:0}],
 ["tonkinese","東奇尼貓","淡淡的重點色、湖水綠眼睛",{c:{b:"#d8b892",p:"#6e4a36"},wedge:.3,ear:"norm",ez:1.1,eye:"aqua",pat:"mink"}],
 ["havana","哈瓦那棕貓","巧克力色、綠眼睛、嘴巴凸凸的",{c:{b:"#7a4a34",nose:"#c07a6a"},wedge:.3,ear:"big",eye:"green",light:0,hh:1.08}],
 ["van","土耳其梵貓","白色身體、頭和尾巴是紅褐色",{c:{b:"#ffffff",p:"#d4743a",p2:"#a8501e",belly:"#ffffff"},eye:"amber",eye2:"blue",pat:"van",tail:"thick",nolight:1}],
 ["angora","土耳其安哥拉","雪白絲綢長毛、異色眼睛",{c:{b:"#ffffff",belly:"#ffffff"},fur:"long",wedge:.35,ear:"big",tuft:1,eye:"blue",eye2:"gold",tail:"plume",light:0}],
 ["bobtail","日本短尾貓","三花、尾巴短短像一顆毛球",{c:{b:"#ffffff",p:"#f0a050",p2:"#3e3438",belly:"#ffffff"},wedge:.3,ear:"norm",ez:1.1,eye:"gold",pat:"calico",tail:"bob",nolight:1}],
 ["manx","曼島貓","沒有尾巴、屁股圓圓的",{c:{b:"#a8a8ac",p:"#4a4850"},hw:1.25,eye:"gold",pat:"tabby",tail:"none",bw:1.12}],
 ["pixiebob","皮克斯短尾貓","像小山貓、短尾巴、耳尖有毛",{c:{b:"#c4a07a",p:"#4e3a2c",belly:"#f0e2cc"},tuft:2,eye:"hazel",pat:"spots",seed:41,tail:"bob",big:1.05}],
 ["lykoi","狼人貓","毛稀稀疏疏、眼睛周圍沒毛，像小狼人",{c:{b:"#8c8a8e",p:"#3a383c",skin:"#6e5a5c",ein:"#8a6a6c"},fur:"none",ear:"big",wedge:.25,eye:"gold",pat:"roan",tail:"thin",light:0}],
];
window.MB.real=RB.map(([id,n,d,B])=>({id,n,d,B}));
window.MB.drawReal=(B,st,f,o)=>realCat(st,B,f||"normal",o||{});

// ===== 配方（12/21 站長：不分稀有度；一開始只孵得到原本 4 種，真實品種都要配種混搭才有） =====
// 第一層：原本 4 種互配（10 種組合，每種組合會生出其中一種，各一半機會）
// 第二層：第一層的品種再互配
// 沒有在表上的組合：同品種×同品種＝同品種；其他＝爸爸或媽媽的品種（各一半）
// ★ 後端 backend_draft.sql 的 mpet_egg_kind 要跟這張表一模一樣
const BASE_KINDS=["mochi","chibi","loaf","star"], BASE_NAME={mochi:"糰子貓",chibi:"大眼Q貓",loaf:"吐司貓",star:"星星貓"};
const RECIPE=[
 // 第一層
 ["mochi","mochi",["british","exotic"]], ["chibi","chibi",["singapura","devon"]], ["loaf","loaf",["munchkin","manx"]], ["star","star",["bengal","abyssinian"]],
 ["mochi","chibi",["fold","ragdoll"]], ["mochi","loaf",["persian","burmese"]], ["mochi","star",["mix","russianblue"]],
 ["chibi","loaf",["siamese","sphynx"]], ["chibi","star",["curl","savannah"]], ["loaf","star",["mainecoon","bobtail"]],
 // 第二層
 ["persian","siamese",["himalayan"]], ["siamese","russianblue",["oriental"]], ["siamese","mainecoon",["balinese"]], ["ragdoll","burmese",["birman"]],
 ["siamese","mix",["snowshoe"]], ["mainecoon","russianblue",["norwegian"]], ["mainecoon","british",["siberian"]], ["devon","savannah",["cornish"]],
 ["persian","devon",["selkirk"]], ["devon","mix",["laperm"]], ["abyssinian","bengal",["mau"]], ["abyssinian","siamese",["ocicat"]],
 ["bengal","mix",["toyger"]], ["abyssinian","mainecoon",["somali"]], ["russianblue","persian",["nebelung"]], ["burmese","british",["bombay"]],
 ["siamese","burmese",["tonkinese"]], ["russianblue","burmese",["havana"]], ["curl","manx",["van"]], ["persian","curl",["angora"]],
 ["manx","bengal",["pixiebob"]], ["sphynx","mix",["lykoi"]],
];
// 爸媽的品種 → 蛋可能是哪幾種
function eggKinds(a,b){ const r=RECIPE.find(([p,q])=>(p===a&&q===b)||(p===b&&q===a)); if(r) return r[2].slice(); if(a===b) return [a]; return [a,b]; }
window.MB.base=BASE_KINDS.map(id=>({id,n:BASE_NAME[id]}));
window.MB.recipe=RECIPE; window.MB.eggKinds=eggKinds;
window.MB.parentsOf=id=>RECIPE.filter(r=>r[2].includes(id)).map(r=>[r[0],r[1]]);

// ===================== hybrid_mix.js（12/22 配對上線：從私人倉庫 docs/mpet_breeds 搬過來）=====================
// ===== 混血貓（12/21 站長）：基礎品種的身形＋真實品種的花紋和眼睛顏色 =====
// 做法：先用「探測顏色」畫一次基礎貓，就知道哪一格是毛（底色／陰影／亮面／肚子／耳內）、哪一格是臉（眼睛嘴巴）、
//       再照頭／身體／耳朵／尾巴／腳的位置，把真實品種的顏色和花紋畫回去。
// 眼睛：顏色一定跟真實品種；樣子看血統偏向哪邊（es：b＝真實品種的圓眼睛、k＝基礎貓原本的眼睛）。
// 規則跟真實品種一樣：臉的位置不畫花紋、線條看不清楚就換深淺、眼睛嘴巴一定在臉裡面。
const PROBE={b:"#102030",l:"#112131",s:"#122232",belly:"#132333",e:"#142434",p:"#152535",p2:"#162636",dark:1};
const PROLE={"#102030":"b","#112131":"l","#122232":"s","#132333":"belly","#142434":"e","#152535":"b","#162636":"b","#2c2740":"b"};
const FLINE=new Set(["#fff3c4","#ffe36b"]);   // 探測時臉的線條（深色貓的畫法）
const BASE_DRAW={
  mochi:(st,f,o)=>Mochi2(st,"__probe",f,3,{tail:o.tail||0,look:o.look||0}),
  chibi:(st,f,o)=>Chibi2(st,"__probe",f,2,{tail:o.tail||0,look:o.look||0}),
  loaf:(st,f,o)=>LoafO(st,"__probe",f,{tail:o.tail||0}),
  star:(st,f,o)=>Star2(st,"__probe",f,2,{fs:"bean",tail:o.tail||0,look:o.look||0}),
};
// 每種基礎貓的頭和身體位置（照 mpet_art.js 的畫法算）
function baseGeo(k,st){ let s;
  if(k==="chibi"){ s=[.6,.72,.86,1][st]||1; const hr=9.6*s, bw=6.2*s, bh=4.8*s; return {hx:16,hy:30.5-6.2*s-hr*.78,hrx:hr*1.18,hry:hr*.9,bx:16,by:30.5-bh,bw,bh}; }
  if(k==="loaf"){ s=[.6,.75,.88,1][st]||1; const w=13*s,h=7.5*s,hr=6.4*s,hx=16-w*.45; return {hx,hy:27-h*1.25,hrx:hr*1.18,hry:hr*.96,bx:16,by:27-h*.6,bw:w,bh:h}; }
  if(k==="star"){ s=[.6,.72,.86,1][st]||1; const hr=8.6*s,bw=6.6*s,bh=5.4*s,by=30.5-bh; return {hx:16,hy:by-bh*.55-hr*.55,hrx:hr*1.15,hry:hr*.9,bx:16,by,bw,bh}; }
  s=[.6,.72,.86,1][st]||1; const rx=12*s, ry=10.5*s, cy=30-ry-1.5*s, cx=st>=2?15.5:16;
  return {hx:cx,hy:cy-ry*.3,hrx:rx*.95,hry:ry*.7,bx:cx,by:cy+ry*.35,bw:rx,bh:ry*.65,blob:cy+ry*.3}; }
function parseSvg(sv){ const g=G(32); sv.replace(/<rect x="(-?\d+)" y="(-?\d+)"[^>]*fill="([^"]+)"/g,(m,x,y,c)=>{ x=+x; y=+y; if(x>=0&&y>=0&&x<32&&y<32) g[y][x]=c; }); return g; }
function mixCat(kind,breedB,es,st,f,o){ o=o||{}; COAT.__probe=PROBE;
  const g=parseSvg(BASE_DRAW[kind](st,f,o)), C=coatOf(breedB.c), B=breedB, P=B.pat||"solid", GM=baseGeo(kind,st), KOc=KO, LT="#fff3c4";
  const pc=C.p||mix(C.b,"#3b2a30",.45), p2=C.p2||mix(pc,"#3b2a30",.4), WH="#ffffff";
  const role=G(32), R=G(32);
  // 1. 每一格是什麼
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){ const c=g[y][x]; if(!c) continue; if(PROLE[c]) role[y][x]=PROLE[c]; else if(FLINE.has(c)) role[y][x]="F"; else if(c===KOc) role[y][x]="k"; else role[y][x]="o"; }
  // 白色：貼著臉線條的＝眼睛亮點，其他＝頭上的小亮點（當毛）
  const nb4=(x,y)=>[[1,0],[-1,0],[0,1],[0,-1]].map(([a,b])=>[x+a,y+b]).filter(([a,b])=>a>=0&&b>=0&&a<32&&b<32);
  for(let y=0;y<32;y++)for(let x=0;x<32;x++) if(g[y][x]==="#ffffff"){ role[y][x]=nb4(x,y).some(([a,b])=>role[b][a]==="F")?"F":"l"; }
  // 2. 每一格屬於頭／身體／耳朵／尾巴／腳
  const hu=x=>(x+.5-GM.hx)/GM.hrx, hv=y=>(y+.5-GM.hy)/GM.hry, bu=x=>(x+.5-GM.bx)/GM.bw, bv=y=>(y+.5-GM.by)/GM.bh;
  let maxY=0; for(let y=0;y<32;y++)for(let x=0;x<32;x++) if(role[y][x]&&role[y][x]!=="k") maxY=Math.max(maxY,y);
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){ const r=role[y][x]; if(!r||r==="k"||r==="o") continue; if(r==="F"){ R[y][x]="h"; continue; }
    const u=hu(x), v=hv(y), inH=u*u+v*v<=1.15, bd=bu(x)*bu(x)+bv(y)*bv(y);
    if(r==="e") R[y][x]="x";
    else if(v<-.5&&Math.abs(u)>.2&&!(u*u+v*v<=.95)) R[y][x]="e";
    else if(GM.blob!=null){ R[y][x]= y>maxY-1.5?"l": (y<GM.blob?"h":(x>GM.bx+GM.bw*.9?"t":"b")); }
    else if(inH) R[y][x]="h";
    else if(y>=maxY-1) R[y][x]="l";
    else if(bd<=1.3) R[y][x]="b";
    else R[y][x]="t"; }
  // 3. 先塗底色
  const ROLEC={b:C.b,l:C.b,s:C.b,belly:B.light===0?C.b:C.belly,e:C.ein||C.e};
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){ const r=role[y][x]; if(ROLEC[r]) g[y][x]=ROLEC[r]; }
  // 臉的範圍（臉的線條往外 2 格）：花紋不畫進來
  let fx0=99,fy0=99,fx1=-1,fy1=-1; for(let y=0;y<32;y++)for(let x=0;x<32;x++) if(role[y][x]==="F"){ fx0=Math.min(fx0,x);fy0=Math.min(fy0,y);fx1=Math.max(fx1,x);fy1=Math.max(fy1,y); }
  const inFace=(x,y)=>fx1>=0&&x>=fx0-2&&x<=fx1+2&&y>=fy0-1&&y<=fy1+1;
  const fur=(x,y)=>{ const r=role[y]&&role[y][x]; return r&&r!=="k"&&r!=="o"&&r!=="F"; };
  const paint=(x,y,c)=>{ if(x>=0&&y>=0&&x<32&&y<32&&fur(x,y)&&role[y][x]!=="e") g[y][x]=c; };
  const each=fn=>{ for(let y=0;y<32;y++)for(let x=0;x<32;x++) if(fur(x,y)) fn(x,y,R[y][x]); };
  const HN=(x,y,n)=>{ let h=Math.imul(x+1,0x27d4eb2d)^Math.imul(y+7,0x165667b1)^Math.imul(B.seed||3,0x9e3779b1); h=Math.imul(h^(h>>>15),0x85ebca6b); h^=h>>>13; return (h>>>0)%n; };
  const mask=(x,y)=>{ const u=hu(x),v=hv(y)-.28; return u*u/.22+v*v/.28<1; };
  const muzV=(x,y)=>{ const u=Math.abs(hu(x)),v=hv(y); return v>-.05&&u<(v+.05)*.55; };
  const kit=st<3, kitFade=c=>kit&&["point","mitted","snow","mink"].includes(P)?mix(c,C.b,[.75,.5,.25][st]||0):c;
  const stripes=bold=>each((x,y,r)=>{ if(inFace(x,y)) return;
    if(r==="h"){ const v=hv(y),u=hu(x); if(v<-.4&&[-3,0,3].includes(x-Math.floor(GM.hx))) paint(x,y,pc); if(Math.abs(u)>.62&&Math.abs(u)<.95&&Math.abs(v-.16)<.08) paint(x,y,pc); }
    else if(r==="b"){ if(y%4!==0&&(x+(bold?0:1))%(bold?3:4)===0) paint(x,y,pc); }
    else if(r==="t"){ if(x%3===0||y%3===0) paint(x,y,pc); } });
  const dots=(ring,n)=>{ let k=(B.seed||11)*7919; const rnd=()=>{ k=(k*1103515245+12345)&0x7fffffff; return k/0x7fffffff; };
    for(let i=0;i<n;i++){ const x=Math.floor(rnd()*32), y=Math.floor(rnd()*32); if(!fur(x,y)||inFace(x,y)) continue;
      if(ring){ [[0,-1],[1,0],[0,1],[-1,0],[1,-1],[-1,1]].forEach(([a,b2])=>{ if(!inFace(x+a,y+b2)) paint(x+a,y+b2,pc); }); paint(x,y,p2); } else { paint(x,y,pc); if(rnd()<.5&&!inFace(x+1,y)) paint(x+1,y,pc); } } };
  switch(P){
    case "tabby": stripes(false); break;
    case "toyger": stripes(true); break;
    case "rosette": stripes(false); dots(true,60); break;
    case "spots": dots(false,70); break;
    case "ticked": each((x,y,r)=>{ if(inFace(x,y)) return; if(HN(x,y,4)===0) paint(x,y,mix(C.b,pc,.5)); else if(HN(x,y,7)===1) paint(x,y,mix(C.b,"#ffffff",.3)); if(r==="t") paint(x,y,mix(C.b,pc,.4)); }); break;
    case "point": case "mitted": case "snow": case "mink": { const pk=kitFade(P==="mink"?mix(pc,C.b,.3):pc);
      each((x,y,r)=>{ if(r==="e"||r==="t"||r==="l"||(r==="h"&&mask(x,y))) paint(x,y,pk); });
      if(P==="mitted"||P==="snow"||B.gloves) each((x,y,r)=>{ if(r==="l") paint(x,y,WH); });
      if(P==="mitted") each((x,y,r)=>{ if(r==="b"&&Math.abs(bu(x))<.4&&bv(y)<.2) paint(x,y,WH); });
      if(P==="snow"||B.vmuz) each((x,y,r)=>{ if(r==="h"&&muzV(x,y)) paint(x,y,WH); }); break; }
    case "van": each((x,y,r)=>{ if(r==="t"||r==="e"||(r==="h"&&hv(y)<-.42&&Math.abs(hu(x))>.12)) paint(x,y,(r==="t"&&x%3===0)?p2:pc); }); break;
    case "calico": each((x,y,r)=>{ if(inFace(x,y)&&r==="h") return; const a=(r==="h"&&hu(x)<-.15&&hv(y)<.1)||(r==="e"&&x<GM.hx)||(r==="b"&&bu(x)>.3&&bv(y)<.3), b2=(r==="h"&&hu(x)>.3&&hv(y)<-.3)||(r==="e"&&x>GM.hx)||r==="t"||(r==="b"&&bu(x)<-.45); if(a) paint(x,y,pc); else if(b2) paint(x,y,p2); }); break;
    case "bicolor": each((x,y,r)=>{ const top=(r==="h"&&(hv(y)<-.08||Math.abs(hu(x))>.62)&&!muzV(x,y))||r==="e"||r==="t"||(r==="b"&&(Math.abs(bu(x))>.45||bv(y)<-.3)); if(top){ paint(x,y,pc); if((r==="b"||r==="t")&&x%3===0&&!inFace(x,y)) paint(x,y,p2); } }); break;
    case "roan": each((x,y,r)=>{ if(inFace(x,y)) return; if(HN(x,y,4)===0) paint(x,y,mix(C.b,WH,.7)); else if(HN(x,y,5)===1) paint(x,y,pc); }); each((x,y,r)=>{ if(r==="h"&&mask(x,y)) paint(x,y,C.skin||"#7a5f5f"); }); break;
    case "sable": each((x,y,r)=>{ if(r==="e"||r==="t"||r==="l"||(r==="h"&&mask(x,y))) paint(x,y,mix(C.b,"#2a1d18",.25)); }); break;
  }
  // 肚子：基礎貓本來的肚子位置，花紋是重點色／白手套那種就保留原色
  if(!B.nolight&&B.light!==0&&!["mitted","snow","point","mink","roan","bicolor","van","calico"].includes(P)) for(let y=0;y<32;y++)for(let x=0;x<32;x++) if(role[y][x]==="belly") g[y][x]=C.belly;
  // 陰影、亮面照基礎貓原本的位置
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){ const r=role[y][x]; if(r==="s") g[y][x]=mix(g[y][x],"#3b2a30",C.dark?.25:.16); else if(r==="l") g[y][x]=mix(g[y][x],"#ffffff",lum(g[y][x])<.35?.1:.4); }
  // 4. 臉：先把臉的格子塗回旁邊的毛色，再畫線條
  const under=G(32); for(let y=0;y<32;y++)for(let x=0;x<32;x++) if(role[y][x]==="F"){ const cs=[]; for(let r2=1;r2<=3&&!cs.length;r2++) for(let dy=-r2;dy<=r2;dy++)for(let dx=-r2;dx<=r2;dx++){ const a=x+dx,b=y+dy; if(fur(a,b)) cs.push(g[b][a]); }
    const cnt={}; cs.forEach(c=>cnt[c]=(cnt[c]||0)+1); under[y][x]=Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a])[0]||C.b; }
  // 找眼睛：臉的線條連在一起的一塊一塊
  const seen=G(32), comps=[]; for(let y=0;y<32;y++)for(let x=0;x<32;x++) if(role[y][x]==="F"&&!seen[y][x]){ const st2=[[x,y]], cs=[]; seen[y][x]=1;
    while(st2.length){ const [a,b]=st2.pop(); cs.push([a,b]); [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]].forEach(([dx,dy])=>{ const p=a+dx,q=b+dy; if(p>=0&&q>=0&&p<32&&q<32&&role[q][p]==="F"&&!seen[q][p]){ seen[q][p]=1; st2.push([p,q]); } }); } comps.push(cs); }
  const box=cs=>{ const xs=cs.map(c=>c[0]), ys=cs.map(c=>c[1]); return {x0:Math.min(...xs),x1:Math.max(...xs),y0:Math.min(...ys),y1:Math.max(...ys)}; };
  const OPEN=new Set(["normal","hungry","sweat","wink"]);
  let eyesC=[]; if(OPEN.has(f)){ const cand=comps.map(cs=>({cs,b:box(cs)})).filter(c=>c.cs.length>=1);
    cand.sort((a,b)=>a.b.y0-b.b.y0); const top=cand.filter(c=>c.b.y0<=cand[0].b.y0+1); eyesC=top.sort((a,b)=>a.b.x0-b.b.x0); if(f==="wink") eyesC=eyesC.slice(0,1); else eyesC=eyesC.slice(0,2); }
  const ec=EYEC[B.eye]||EYEC.gold, ec2=EYEC[B.eye2||B.eye]||ec;
  const onHead=(x,y)=>x>=0&&y>=0&&x<32&&y<32&&(R[y][x]==="h")&&role[y][x]!=="k";
  const draw=[]; // [x,y,顏色或 "L"＝線條]
  const isEye=new Set(); eyesC.forEach(e=>e.cs.forEach(([a,b])=>isEye.add(a+","+b)));
  // 不是眼睛的臉部線條（嘴巴、閉著的眼睛…）照原本畫
  const orig=parseSvg(BASE_DRAW[kind](st,f,o));
  for(let y=0;y<32;y++)for(let x=0;x<32;x++) if(role[y][x]==="F"&&!isEye.has(x+","+y)){ const c=orig[y][x]; draw.push([x,y,c==="#ffffff"?"#ffffff":c==="#ffe36b"?"P":"L"]); }
  eyesC.forEach((e,i)=>{ const col=i===0?ec:ec2, b=e.b, w=b.x1-b.x0+1, h=b.y1-b.y0+1;
    if(es==="b"){ // 真實品種的圓眼睛（4×4），中心對齊原本的眼睛
      const cx=Math.round((b.x0+b.x1)/2-1.5), cy=Math.round((b.y0+b.y1)/2-1.5), EYE4=[".KK.","KWIK","KIDK",".KK."], EYE3=["KKK","WIK","KDK"];
      const c3x=Math.round((b.x0+b.x1)/2-1), c3y=Math.round((b.y0+b.y1)/2-1), EYE2=["WI","ID"];
      const tries=[[EYE4,cx,cy],[EYE4,cx+1,cy],[EYE4,cx-1,cy],[EYE4,cx,cy+1],[EYE3,c3x,c3y],[EYE3,c3x+1,c3y],[EYE3,c3x-1,c3y],[EYE3,c3x,c3y+1],[EYE2,b.x0,b.y0],[EYE2,b.x0-1,b.y0]];
      let pick=null; for(const [pat2,ox,oy] of tries){
        let ok=true; pat2.forEach((r,j)=>[...r].forEach((ch,ii)=>{ if(ch!=="."&&!onHead(ox+ii,oy+j)&&role[oy+j]&&role[oy+j][ox+ii]!=="F") ok=false; })); if(ok){ pick=[pat2,ox,oy]; break; } }
      if(!pick) pick=[EYE2,b.x0,b.y0];
      const [pat2,ox,oy]=pick; pat2.forEach((r,j)=>[...r].forEach((ch,ii)=>{ if(ch==="K") draw.push([ox+ii,oy+j,"L"]); else if(ch==="W") draw.push([ox+ii,oy+j,"#ffffff"]); else if(ch==="I") draw.push([ox+ii,oy+j,col]); else if(ch==="D") draw.push([ox+ii,oy+j,mix(col,"#3b2a30",.5)]); }));
    } else { // 基礎貓原本的眼睛，只換顏色
      e.cs.forEach(([a,bb])=>{ const c=orig[bb][a]; if(c==="#ffffff"){ draw.push([a,bb,"#ffffff"]); return; }
        const edge=a===b.x0||a===b.x1||bb===b.y0||bb===b.y1, top=bb===b.y0;
        if(w>=3&&h>=3){ draw.push([a,bb,edge?"L":(bb===b.y1-1&&a===b.x1-1?mix(col,"#3b2a30",.5):col)]); }
        else if(w===1) draw.push([a,bb, top?mix(col,"#3b2a30",.55):col]);   // 小豆豆眼：上面深、下面亮，整顆都是眼睛顏色
        else draw.push([a,bb, top?"L":(bb===b.y1&&h>=3?mix(col,"#3b2a30",.45):col)]); });
    } });
  // 先把臉的格子清回毛色
  for(let y=0;y<32;y++)for(let x=0;x<32;x++) if(role[y][x]==="F") g[y][x]=under[y][x];
  // 畫上去：線條照底下毛色的深淺挑深色／淺色
  const drawn=new Set(draw.map(([x,y])=>x+","+y));
  const around=(x,y)=>{ let t=0,n=0; for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){ const a=x+dx,b=y+dy; if(a<0||b<0||a>31||b>31||drawn.has(a+","+b)) continue; if(fur(a,b)||role[b][a]==="F"){ t+=lum(g[b][a]); n++; } } return n?t/n:lum(g[y][x]||C.b); };
  const LUM=draw.map(([x,y])=>around(x,y));
  draw.forEach(([x,y,c],i)=>{ if(c==="L"||c==="P"){ g[y][x]=LUM[i]>.5?KOc:LT; } else g[y][x]=c; });
  // 不在頭上的臉部格子拿掉（眼睛嘴巴不能超出臉）
  const out=[]; draw.forEach(([x,y,c])=>{ if(R[y][x]!=="h"){ out.push(c); } });
  if(o.dbg) window.__mixDbg={eyes:eyesC.length,out,draw:draw.map(([x,y,c],i)=>[x,y,c,(c==="L"||c==="P")?g[y][x]:null,LUM[i]])};
  mixTraits(g,role,R,B,GM,KOc,kind);
  return svg(g); }
// ===== 品種特徵也會遺傳（12/21 站長：吐司貓×摺耳貓＝摺耳吐司貓）=====
// 摺耳（fold）：耳朵往前摺成小帽子；捲耳（curl）：耳尖往後捲；沒尾巴（manx）；短尾巴毛球（bobtail、pixiebob）
const TRAIT_OF=B=>B.ear==="fold"?"fold":B.ear==="curl"?"curl":B.tail==="none"?"notail":B.tail==="bob"?"bob":null;
function mixTraits(g,role,R,B,GM,KOc,kind){ const T=TRAIT_OF(B); if(!T) return;
  const IN=(x,y)=>x>=0&&y>=0&&x<32&&y<32, N4=[[1,0],[-1,0],[0,1],[0,-1]], N8=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  const isOut=(x,y)=>IN(x,y)&&g[y][x]===KOc&&role[y][x]==="k";
  // 拿掉一些格子，外框跟著補好
  const cut=cells=>{ const gone=new Set();
    cells.forEach(([x,y])=>{ g[y][x]=null; role[y][x]=null; R[y][x]=null; gone.add(x+","+y); });
    for(let pass=0;pass<2;pass++) for(let y=0;y<32;y++)for(let x=0;x<32;x++) if(isOut(x,y)&&!N8.some(([a,b])=>IN(x+a,y+b)&&g[y+b][x+a]&&g[y+b][x+a]!==KOc)){ g[y][x]=null; role[y][x]=null; gone.add(x+","+y); }
    gone.forEach(k=>{ const [x,y]=k.split(",").map(Number); if(g[y][x]) return; if(N4.some(([a,b])=>IN(x+a,y+b)&&g[y+b][x+a]&&g[y+b][x+a]!==KOc)){ g[y][x]=KOc; role[y][x]="k"; } }); };
  const cellsOf=r=>{ const a=[]; for(let y=0;y<32;y++)for(let x=0;x<32;x++) if(R[y][x]===r&&g[y][x]) a.push([x,y]); return a; };
  const C=coatOf(B.c);
  if(T==="fold"||T==="curl"){
    const ears=cellsOf("e"); if(!ears.length) return; if(T==="fold") ears.push(...cellsOf("x"));
    const sides=[ears.filter(([x])=>x<GM.hx),ears.filter(([x])=>x>=GM.hx)];
    if(T==="fold"){ // 摺耳：樣式 FOLD_V（12/21 站長說看不出來、不好看，做幾款給她挑）
      const V=window.__foldV||"E1",   // 12/21 站長最後選 E1（C 的方頭＋D 的圓耳在頭頂兩角）；A／B／C／D／E2 是備案
        lt=lum(C.b)>.7, flapC=mix(C.b,"#3b2a30",lt?.2:.12), rimC=mix(C.b,"#3b2a30",lt?.46:.34);
      const triIn=(px,py,A,B2,C2)=>{ const s1=(p,q,r)=>(p[0]-r[0])*(q[1]-r[1])-(q[0]-r[0])*(p[1]-r[1]); const P=[px,py], d1=s1(P,A,B2), d2=s1(P,B2,C2), d3=s1(P,C2,A); return !((d1<0||d2<0||d3<0)&&(d1>0||d2>0||d3>0)); };
      const head=(x,y)=>IN(x,y)&&R[y][x]==="h"&&role[y][x]!=="F"&&role[y][x]!=="k";
      if(V==="A"){ // 跟蘇格蘭摺耳貓本尊一樣：耳朵拿掉，小三角形往前蓋在頭頂兩角，下緣一條線
        cut(ears); const {hx,hy,hrx,hry}=GM;
        [-1,1].forEach(sx=>{ const A=[hx+sx*hrx*.1,hy-hry*.98], B2=[hx+sx*hrx*.98,hy-hry*.62], C2=[hx+sx*hrx*.72,hy-hry*.34], cells=[];
          for(let y=0;y<32;y++)for(let x=0;x<32;x++) if(head(x,y)&&triIn(x+.5,y+.5,A,B2,C2)) cells.push([x,y]);
          const set=new Set(cells.map(c=>c.join(",")));
          cells.forEach(([x,y])=>{ g[y][x]=set.has(x+","+(y+1))?flapC:KOc; R[y][x]="e"; }); });
      } else if(V==="C"){ // 耳朵只剩下半截，尖端往前摺下來蓋住（深一點的小三角）
        sides.forEach((s,si)=>{ if(!s.length) return; const sx=si?1:-1, ys=s.map(c=>c[1]), yt=Math.min(...ys), yb=Math.max(...ys), mid=Math.round((yt+yb)/2);
          cut(s.filter(c=>c[1]<mid)); const row=s.filter(c=>c[1]===mid).map(c=>c[0]); if(!row.length) return;
          const xo=sx<0?Math.min(...row):Math.max(...row), xi=sx<0?Math.max(...row):Math.min(...row);
          for(let k=0;k<3;k++){ const y=mid+k; for(let x=Math.min(xo,xi);x<=Math.max(xo,xi);x++){ const t=sx<0?x-xo:xo-x; if(t<k) continue; if(!IN(x,y)||role[y][x]==="F"||!g[y][x]) continue; g[y][x]=(t===k||y===mid)?KOc:flapC; } } });
      } else if(V==="E1"||V==="E2"){ // 12/21 站長：C 的頭型（耳朵留下半截，頭頂方方的）＋ D 的圓圓垂耳
        const {hx,hy,hrx,hry}=GM, r=Math.max(1.4,hrx*.22), stubs=[];
        sides.forEach((s,si)=>{ if(!s.length) return; const ys=s.map(c=>c[1]), yt=Math.min(...ys), yb=Math.max(...ys), mid=Math.round((yt+yb)/2);
          cut(s.filter(c=>c[1]<mid)); const keep=s.filter(c=>c[1]>=mid); keep.forEach(([x,y])=>{ if(g[y][x]&&g[y][x]!==KOc){ g[y][x]=mix(C.b,"#3b2a30",.0); R[y][x]="h"; } });
          const row=keep.filter(c=>c[1]===mid).map(c=>c[0]); stubs.push([si?Math.max(...row):Math.min(...row), mid]); });
        [-1,1].forEach((sx,k)=>{ const st=stubs[k]||[hx+sx*hrx*.85,hy-hry*.8];
          const ex=V==="E1"?st[0]+.5-sx*.3:hx+sx*(hrx*1.0), ey=V==="E1"?st[1]+.8:hy-hry*.38, cells=[];
          for(let y=0;y<32;y++)for(let x=0;x<32;x++){ const d=Math.hypot(x+.5-ex,(y+.5-ey)*1.15); if(d<=r&&IN(x,y)&&role[y][x]!=="F") cells.push([x,y]); }
          const set=new Set(cells.map(c=>c.join(",")));
          cells.forEach(([x,y])=>{ g[y][x]=flapC; role[y][x]="b"; R[y][x]="e"; });
          cells.forEach(([x,y])=>N8.forEach(([a,b])=>{ const p=x+a,q=y+b; if(!IN(p,q)||set.has(p+","+q)) return; if(!g[q][p]){ g[q][p]=KOc; role[q][p]="k"; } else if(head(p,q)&&N4.some(([c,d])=>set.has((p-c)+","+(q-d)))) g[q][p]=KOc; })); });
      } else if(V==="D"){ // 圓圓的垂耳：貼在頭兩側上方的小圓耳
        cut(ears); const {hx,hy,hrx,hry}=GM, r=Math.max(1.4,hrx*.22);
        [-1,1].forEach(sx=>{ const ex=hx+sx*hrx*.78, ey=hy-hry*.72, cells=[];
          for(let y=0;y<32;y++)for(let x=0;x<32;x++){ const d=Math.hypot(x+.5-ex,(y+.5-ey)*1.15); if(d<=r&&IN(x,y)&&role[y][x]!=="F") cells.push([x,y]); }
          const set=new Set(cells.map(c=>c.join(",")));
          cells.forEach(([x,y])=>{ g[y][x]=flapC; role[y][x]="b"; R[y][x]="e"; });
          cells.forEach(([x,y])=>N8.forEach(([a,b])=>{ const p=x+a,q=y+b; if(!IN(p,q)||set.has(p+","+q)) return; if(!g[q][p]){ g[q][p]=KOc; role[q][p]="k"; } else if(head(p,q)&&b>=0&&q>=ey) { g[q][p]=KOc; } })); });
      } else { // B：頭頂兩角畫有外框的小摺耳
      const inC=mix(C.ein||C.e||"#f4a6b5",C.b,.35);
      cut(ears);
      const big=GM.hrx>=6.5, PAT=big?[".KKK.","KfffK","KfinK",".KnK."]:["KKK.","KfnK",".KK."];   // 左耳；右耳左右翻
      sides.forEach((s,si)=>{ if(!s.length) return;
        const ecx=Math.round(s.reduce((t,c)=>t+c[0],0)/s.length), w=PAT[0].length, x0=si?ecx-Math.floor(w/2):ecx-Math.ceil(w/2)+1;
        let yb=0; while(yb<32&&!(g[yb][ecx]&&g[yb][ecx]!==KOc&&role[yb][ecx]!=="k")) yb++; if(yb>=31) return;
        const y0=yb-(big?2:1);
        PAT.forEach((row,j)=>[...row].forEach((ch,i0)=>{ if(ch===".") return; const i=si?w-1-i0:i0, x=x0+i, y=y0+j; if(!IN(x,y)||role[y][x]==="F") return;
          g[y][x]=ch==="K"?KOc:ch==="f"?flapC:ch==="n"?rimC:inC; role[y][x]=ch==="K"?"k":"b"; if(ch!=="K") R[y][x]="e"; })); });
      }
    } else {
      sides.forEach((s,si)=>{ if(!s.length) return; const sx=si?1:-1; const ty=Math.min(...s.map(c=>c[1])), tip=s.filter(c=>c[1]===ty);
        const tx=sx<0?Math.min(...tip.map(c=>c[0])):Math.max(...tip.map(c=>c[0]));
        cut(tip);   // 耳尖往後捲：尖端拿掉，旁邊捲一小圈
        [[tx+sx,ty+1],[tx+sx*2,ty+2]].forEach(([x,y])=>{ if(IN(x,y)&&!g[y][x]){ g[y][x]=mix(C.b,"#3b2a30",.12); role[y][x]="b";
          N8.forEach(([a,b])=>{ const p=x+a,q=y+b; if(IN(p,q)&&!g[q][p]){ g[q][p]=KOc; role[q][p]="k"; } }); } }); });
    }
  } else {
    // 尾巴：身體右邊那一條（大眼Q貓的 t 也包含手，所以只算身體高度以下的）
    const tx0=GM.bx+GM.bw*(kind==="loaf"||kind==="mochi"?.95:99), ty0=GM.by-GM.bh*.8, tail=[];
    for(let y=0;y<32;y++)for(let x=0;x<32;x++){ const r=R[y][x]; if(!r||!g[y][x]||role[y][x]==="k"||role[y][x]==="F") continue; if((r==="t"&&y>=ty0)||x>=tx0) tail.push([x,y]); }
    if(!tail.length) return;
    // 接在身體的那一格
    const nearBody=([x,y])=>N8.some(([a,b])=>IN(x+a,y+b)&&R[y+b][x+a]&&R[y+b][x+a]!=="t"&&!(x+a>=tx0)&&role[y+b][x+a]!=="k");
    const root=tail.find(nearBody)||tail.reduce((m,c)=>c[0]<m[0]?c:m,tail[0]);
    cut(tail);
    if(T==="bob"){ // 短尾巴：一顆 2×2 的毛球
      const fc=mix(C.b,"#3b2a30",.06), [rx,ry]=root, pts=[[rx,ry-1],[rx+1,ry-1],[rx,ry],[rx+1,ry]];
      pts.forEach(([x,y])=>{ if(IN(x,y)&&!(g[y][x]&&g[y][x]!==KOc)){ g[y][x]=fc; role[y][x]="b"; R[y][x]="t"; } });
      pts.forEach(([x,y])=>N8.forEach(([a,b])=>{ const p=x+a,q=y+b; if(IN(p,q)&&!g[q][p]){ g[q][p]=KOc; role[q][p]="k"; } }));
      if(IN(rx+1,ry-1)) g[ry-1][rx+1]=mix(fc,"#ffffff",.35);
    }
  }
}
const TRAIT_NAME={fold:"摺耳",curl:"捲耳",notail:"無尾",bob:"短尾"};
window.MB.drawMix=(kind,breedId,es,st,f,o)=>{ const r=window.MB.real.find(x=>x.id===breedId); return mixCat(kind,r.B,es||"k",st,f||"normal",o||{}); };

// ===== 血統規則（12/21 站長） =====
// 品種代號（存檔、後端都用這個字串）：
//   基礎品種   mochi／chibi／loaf／star
//   真實品種   siamese、bengal…（real_breeds.js 的 42 種）
//   混血       「身形+花色@血統e」例如 loaf+siamese@4b：吐司貓的身形、暹羅的花色、暹羅血統 4/8＝50%、眼睛 b（真實品種的圓眼睛）／k（基礎貓的眼睛）
// 生蛋：
//   1. 基礎×基礎、真實×真實 → 照配方（real_breeds.js 的 RECIPE）
//   2. 基礎×真實 → 一半機會生混血（血統 50%）、1/4 跟基礎爸媽一樣、1/4 跟真實爸媽一樣
//   3. 有混血的爸媽 → 一定還是混血：身形從有身形的爸媽挑一個、花色從有花色的爸媽挑一個（兩個都有就各一半），
//      血統＝爸媽對這個花色的血統平均（真實品種本身＝8/8、基礎品種＝0），除不盡的話各一半往上或往下；
//      到 8/8 就變回純的真實品種、到 0 就變回純的基礎品種
//   眼睛：血統超過一半→真實品種的圓眼睛（b）、不到一半→基礎貓的眼睛（k）、剛好一半→出生時隨機決定，之後不會變
const BASES=["mochi","chibi","loaf","star"];
function parseKind(k){ const m=/^(mochi|chibi|loaf|star)\+([a-z]+)@([1-7])([bk])$/.exec(k||"");
  if(m) return {shape:m[1],coat:m[2],bl:+m[3],es:m[4],mix:1};
  if(BASES.includes(k)) return {shape:k,coat:null,bl:0};
  if(window.MB.real.some(r=>r.id===k)) return {shape:null,coat:k,bl:8};
  return {shape:"mochi",coat:null,bl:0}; }
function mkKind(shape,coat,bl,es){ if(bl>=8) return coat; if(bl<=0) return shape; return `${shape}+${coat}@${bl}${es}`; }
// 所有可能的蛋＋機率
function eggOutcomes(ka,kb){ const a=parseKind(ka), b=parseKind(kb), out={}, add=(k,p)=>{ out[k]=(out[k]||0)+p; };
  if(!a.mix&&!b.mix){
    if(!!a.shape===!!b.shape){ const ks=window.MB.eggKinds(ka,kb); ks.forEach(k=>add(k,1/ks.length)); }
    else { const base=a.shape?ka:kb, real=a.shape?kb:ka; add(`${base}+${real}@4b`,.25); add(`${base}+${real}@4k`,.25); add(base,.25); add(real,.25); }
  } else {
    const shapes=[a.shape,b.shape].filter(Boolean), coats=[a.coat,b.coat].filter(Boolean);
    shapes.forEach(sh=>coats.forEach(co=>{ const p0=1/shapes.length/coats.length, sa=a.coat===co?a.bl:0, sb=b.coat===co?b.bl:0, sum=sa+sb;
      const opts=sum%2?[(sum-1)/2,(sum+1)/2]:[sum/2];
      opts.forEach(bl=>{ const p1=p0/opts.length; if(bl>4) add(mkKind(sh,co,bl,"b"),p1); else if(bl<4) add(mkKind(sh,co,bl,"k"),p1); else { add(mkKind(sh,co,4,"b"),p1/2); add(mkKind(sh,co,4,"k"),p1/2); } }); }));
  }
  return Object.entries(out).map(([kind,p])=>({kind,p})).sort((x,y)=>y.p-x.p); }
function rollEgg(ka,kb){ const o=eggOutcomes(ka,kb); let r=Math.random(); for(const x of o){ if((r-=x.p)<0) return x.kind; } return o[0].kind; }
function kindName(k){ const p=parseKind(k), bn={mochi:"糰子貓",chibi:"大眼Q貓",loaf:"吐司貓",star:"星星貓"}, rn=id=>(window.MB.real.find(r=>r.id===id)||{}).n||id;
  if(p.mix){ const r=window.MB.real.find(x=>x.id===p.coat), t=r&&TRAIT_OF(r.B); return t?`${TRAIT_NAME[t]}${bn[p.shape]}`:`${rn(p.coat).replace(/貓$/,"")}花色${bn[p.shape]}`; }
  return p.shape?bn[p.shape]:rn(p.coat); }
function kindBlood(k){ const p=parseKind(k); return p.mix?`${(window.MB.real.find(r=>r.id===p.coat)||{}).n.replace(/貓$/,"")}血統 ${p.bl*100/8}%・${p.es==="b"?"眼睛像"+(window.MB.real.find(r=>r.id===p.coat)||{}).n.replace(/貓$/,""):"眼睛像"+{mochi:"糰子貓",chibi:"大眼Q貓",loaf:"吐司貓",star:"星星貓"}[p.shape]}`:""; }
function drawKind(k,st,f,o){ const p=parseKind(k); if(p.mix) return mixCat(p.shape,window.MB.real.find(r=>r.id===p.coat).B,p.es,st,f,o||{});
  if(p.shape) return BASE_DRAW0[p.shape](st,f,o||{}); return realCat(st,window.MB.real.find(r=>r.id===p.coat).B,f,o||{}); }
const BASE_DRAW0={ mochi:(st,f,o)=>Mochi2(st,"orange",f,3,{tail:o.tail||0,look:o.look||0}), chibi:(st,f,o)=>Chibi2(st,"orange",f,2,{tail:o.tail||0,look:o.look||0}), loaf:(st,f,o)=>LoafO(st,"orange",f,{tail:o.tail||0}), star:(st,f,o)=>Star2(st,"orange",f,2,{fs:"bean",tail:o.tail||0,look:o.look||0}) };
Object.assign(window.MB,{parseKind,eggOutcomes,rollEgg,kindName,kindBlood,drawKind});

// ===================== breed_colors.js（12/22 配對上線：從私人倉庫 docs/mpet_breeds 搬過來）=====================
// ===== 每個品種的官方顏色（12/21 站長：每種都 2～4 色）=====
// 第 1 個（索引 0）一定是原本那隻；之後的只能加在最後面（索引會存進存檔）。
// 每個顏色＝[名字, 要換掉的參數]：c＝毛色（b 底色、p 花紋、p2 第二花紋、belly 肚子），也可以換 pat 花紋、eye 眼睛。
const BC={
 mix:[["橘白"],["黑白",{c:{b:"#ffffff",p:"#3e3438",p2:"#2a2328",belly:"#ffffff"}}],["橘虎斑",{c:{b:"#f4a04a",p:"#c96a22",belly:"#fff2dc"},pat:"tabby",nolight:0}],["賓士貓",{c:{b:"#ffffff",p:"#2e2a30",p2:"#1f1c22",belly:"#ffffff"},eye:"green"}]],
 british:[["藍灰"],["奶油",{c:{b:"#f0dcb8"}}],["金漸層",{c:{b:"#e8c88a",p:"#a87a3e",belly:"#fff1d4"},pat:"ticked",eye:"green",light:1}],["黑色",{c:{b:"#36323a"}}]],
 fold:[["奶油虎斑"],["藍灰",{c:{b:"#9aa6ba"},pat:"solid"}],["銀虎斑",{c:{b:"#d6dae0",p:"#4e535e"},eye:"green"}],["白色",{c:{b:"#ffffff"},pat:"solid",eye:"blue"}]],
 persian:[["白色"],["黑色",{c:{b:"#302c34"}}],["金吉拉銀",{c:{b:"#eef0f4",p:"#9aa0ac"},pat:"ticked",eye:"green"}],["奶油",{c:{b:"#f2dcb6"}}]],
 exotic:[["紅虎斑"],["藍灰",{c:{b:"#9aa6ba"},pat:"solid"}],["奶油",{c:{b:"#f2dcb6",p:"#d8b88a"}}]],
 himalayan:[["海豹色重點"],["藍色重點",{c:{b:"#f4f0ea",p:"#7486a8"}}],["火焰色重點",{c:{b:"#fbf0e0",p:"#e08a44"}}]],
 siamese:[["海豹色重點"],["藍色重點",{c:{b:"#f1eee8",p:"#6f7f9c"}}],["巧克力重點",{c:{b:"#f6ecdc",p:"#8a5a3e"}}],["丁香重點",{c:{b:"#f6f2f0",p:"#a898ac"}}]],
 oriental:[["栗色"],["白色",{c:{b:"#ffffff"},eye:"blue"}],["黑檀色",{c:{b:"#2e2a30"}}],["藍色",{c:{b:"#8e9cb4"}}]],
 balinese:[["藍色重點"],["海豹色重點",{c:{b:"#f4e8d4",p:"#4f362c"}}],["丁香重點",{c:{b:"#f6f2f0",p:"#a898ac"}}]],
 ragdoll:[["藍色手套"],["海豹色手套",{c:{b:"#f3eadc",p:"#5a4034"}}],["丁香手套",{c:{b:"#f6f2f0",p:"#a898ac"}}],["海豹色雙色",{c:{b:"#f3eadc",p:"#5a4034"},pat:"snow"}]],
 birman:[["海豹色重點"],["藍色重點",{c:{b:"#f2eee8",p:"#7486a8"}}],["巧克力重點",{c:{b:"#f7ecdc",p:"#8a5a3e"}}]],
 snowshoe:[["海豹色"],["藍色",{c:{b:"#f0ece6",p:"#7486a8"}}]],
 mainecoon:[["棕虎斑"],["紅虎斑",{c:{b:"#e89a52",p:"#b05a22",belly:"#fff0dc"}}],["黑色",{c:{b:"#2e2a30",belly:"#2e2a30"},pat:"solid",eye:"gold"}],["銀虎斑",{c:{b:"#d4d8de",p:"#3e424c",belly:"#ffffff"},eye:"green"}]],
 norwegian:[["銀虎斑"],["棕虎斑",{c:{b:"#b68a5e",p:"#4e3628",belly:"#f2e4cf"}}],["白色",{c:{b:"#ffffff",belly:"#ffffff"},pat:"solid",eye:"blue"}],["黑白",{c:{b:"#ffffff",p:"#2e2a30",p2:"#1f1c22",belly:"#ffffff"},pat:"bicolor"}]],
 siberian:[["金虎斑"],["銀虎斑",{c:{b:"#dadde2",p:"#4e535e",belly:"#ffffff"}}],["藍色",{c:{b:"#a3aec2",belly:"#c8d0dc"},pat:"solid",eye:"gold"}]],
 sphynx:[["粉膚色"],["黑膚色",{c:{b:"#7a6a72",s:"#5e5058",ein:"#a07c84",nose:"#c08890"},eye:"green"}],["奶油膚色",{c:{b:"#f2d2a8",s:"#d8b088",ein:"#eaa6a0",nose:"#d9807f"}}]],
 devon:[["藍灰"],["奶油",{c:{b:"#efd8b4"}}],["黑白",{c:{b:"#ffffff",p:"#36323a",p2:"#26222a",belly:"#ffffff"},pat:"bicolor"}]],
 cornish:[["奶油粉"],["黑色",{c:{b:"#36323a"},eye:"gold"}],["白色",{c:{b:"#ffffff"},eye:"blue"}]],
 selkirk:[["奶油"],["藍灰",{c:{b:"#a3aec2"}}],["白色",{c:{b:"#ffffff"},eye:"blue"}]],
 laperm:[["紅虎斑"],["巧克力",{c:{b:"#8a5a3e",p:"#5e3a26"},pat:"solid"}],["奶油",{c:{b:"#f2dcb6",p:"#d8b88a"}}]],
 curl:[["銀虎斑"],["紅虎斑",{c:{b:"#f0a860",p:"#c46a2e",belly:"#fff0dc"},eye:"gold"}],["黑色",{c:{b:"#2e2a30",belly:"#2e2a30"},pat:"solid",eye:"gold"}]],
 munchkin:[["橘虎斑"],["白色",{c:{b:"#ffffff"},pat:"solid",eye:"blue"}],["三花",{c:{b:"#ffffff",p:"#f0a050",p2:"#3e3438",belly:"#ffffff"},pat:"calico",nolight:1}],["灰虎斑",{c:{b:"#b6b8bc",p:"#4e5058"},eye:"green"}]],
 bengal:[["金色豹紋"],["雪豹",{c:{b:"#f4efe6",p:"#6a5a50",p2:"#a89a8a",belly:"#ffffff"},eye:"blue"}],["銀色豹紋",{c:{b:"#dfe2e6",p:"#2e3038",p2:"#80848e",belly:"#f6f6f8"}}]],
 savannah:[["金色斑點"],["銀色斑點",{c:{b:"#dcdfe4",p:"#2a2a30",belly:"#f6f6f8"}}],["黑色",{c:{b:"#2e2a30",p:"#1a181c",belly:"#2e2a30"},pat:"solid"}]],
 mau:[["銀色"],["古銅色",{c:{b:"#c89a62",p:"#4a3020",belly:"#f2dcb8"},eye:"green"}],["煙色",{c:{b:"#7a7880",p:"#2a282e",belly:"#a8a6ae"}}]],
 ocicat:[["黃褐色"],["巧克力",{c:{b:"#c89a76",p:"#5e3a26",belly:"#f2e0cc"}}],["銀色",{c:{b:"#dcdfe4",p:"#3a3c44",belly:"#f6f6f8"},eye:"green"}]],
 toyger:[["橘色虎紋"],["棕色虎紋",{c:{b:"#c88a4e",p:"#2e1e18",belly:"#f2dcb8"}}]],
 abyssinian:[["紅褐色"],["肉桂色",{c:{b:"#e0a070",p:"#a05a32",belly:"#f8d8b4"}}],["藍色",{c:{b:"#9aa6ba",p:"#5e6880",belly:"#d4dae6"}}],["小鹿色",{c:{b:"#e8c8a2",p:"#b08a66",belly:"#f8ead8"}}]],
 somali:[["紅褐色"],["肉桂色",{c:{b:"#e0a070",p:"#a05a32",belly:"#f8d8b4"}}],["藍色",{c:{b:"#9aa6ba",p:"#5e6880",belly:"#d4dae6"}}]],
 singapura:[["棕褐色"],["奶油色",{c:{b:"#f2e2c8",p:"#b8a07e",belly:"#fdf6ea"}}]],
 russianblue:[["藍色"],["深藍",{c:{b:"#6e7c94"}}]],
 nebelung:[["藍色"],["銀藍",{c:{b:"#bcc4d2"}}]],
 bombay:[["黑色"],["深咖啡",{c:{b:"#3e2e2a",nose:"#5a4038"}}]],
 burmese:[["深棕色"],["香檳色",{c:{b:"#c8a47e"}}],["藍色",{c:{b:"#8e98aa"}}],["白金色",{c:{b:"#d8ccc0"}}]],
 tonkinese:[["自然色"],["香檳色",{c:{b:"#e8d4b8",p:"#a07a56"}}],["藍色",{c:{b:"#c8ccd6",p:"#6e7a92"}}],["白金色",{c:{b:"#eee6e0",p:"#ac9ca4"}}]],
 havana:[["巧克力"],["淡紫棕",{c:{b:"#a8847a",nose:"#d0988a"}}]],
 van:[["紅褐色"],["奶油色",{c:{b:"#ffffff",p:"#eec890",p2:"#d4a868",belly:"#ffffff"}}],["黑色",{c:{b:"#ffffff",p:"#36323a",p2:"#26222a",belly:"#ffffff"}}]],
 angora:[["白色"],["黑色",{c:{b:"#2e2a30",belly:"#2e2a30"},eye:"green",eye2:"green"}],["奶油",{c:{b:"#f2dcb6",belly:"#f8eadc"},eye:"gold",eye2:"gold"}]],
 bobtail:[["三花"],["黑白",{c:{b:"#ffffff",p:"#36323a",p2:"#26222a",belly:"#ffffff"},pat:"bicolor"}],["紅白",{c:{b:"#ffffff",p:"#f0a050",p2:"#d07a32",belly:"#ffffff"},pat:"bicolor"}]],
 manx:[["灰虎斑"],["橘虎斑",{c:{b:"#f4a04a",p:"#c96a22"}}],["黑色",{c:{b:"#2e2a30"},pat:"solid"}],["三花",{c:{b:"#ffffff",p:"#f0a050",p2:"#3e3438",belly:"#ffffff"},pat:"calico",nolight:1}]],
 pixiebob:[["棕色斑點"],["灰色斑點",{c:{b:"#a8a6a2",p:"#3e3c3a",belly:"#e2e0dc"}}]],
 lykoi:[["黑色雜毛"],["藍色雜毛",{c:{b:"#9aa2b4",p:"#4e5468",skin:"#6e5a5c",ein:"#8a6a6c"}}]],
};
// 某品種第 n 個顏色的參數（合併到原本的參數上）
function breedVar(B,id,n){ const L=BC[id]; const v=L&&L[n]&&L[n][1]; if(!v) return B; return Object.assign({},B,v,{c:Object.assign({},B.c,v.c||{})}); }
window.MB.colors=id=>(BC[id]||[["原色"]]).map(v=>v[0]);
window.MB.drawRealColor=(id,n,st,f,o)=>{ const r=window.MB.real.find(x=>x.id===id); return realCat(st||3,breedVar(r.B,id,n||0),f||"normal",o||{}); };
window.MB.drawMixColor=(shape,id,n,es,st,f,o)=>{ const r=window.MB.real.find(x=>x.id===id); return mixCat(shape,breedVar(r.B,id,n||0),es||"b",st||3,f||"normal",o||{}); };
// ===== 顏色代號和遺傳（12/21 站長說可以）=====
// 代號：真實品種加「~顏色」例如 british~2（~0 可以省略）；混血加在花色後面 loaf+british~2@4b。基礎品種沒有。
// 遺傳：小貓的花色品種如果爸爸或媽媽也有 → 從有那個品種的爸媽的顏色裡隨機挑一個；
//       是配方配出來的新品種 → 從那個品種的顏色裡隨機挑。
// ★ 後端 backend_draft.sql 的 mpet_egg_kind 要一模一樣
const colN=id=>(BC[id]||[0]).length;
const splitCol=k=>{ const m=/^(.*?)~(\d)(@[1-7][bk])?$/.exec(k||""); return m?{k:m[1]+(m[3]||""),c:+m[2]}:{k:k||"",c:0}; };
const coatOfKind=k=>{ const p=window.MB.parseKind(k); return p.coat; };
const withCol=(k,c)=>{ if(!c) return k; const m=/^(.*?)(@[1-7][bk])$/.exec(k); return m?m[1]+"~"+c+m[2]:k+"~"+c; };
const _eggOutcomes=window.MB.eggOutcomes, _drawKind=window.MB.drawKind, _kindName=window.MB.kindName;
window.MB.eggOutcomes=(ka,kb)=>{ const A=splitCol(ka), Bp=splitCol(kb), out={};
  _eggOutcomes(A.k,Bp.k).forEach(({kind,p})=>{ const co=coatOfKind(kind); if(!co){ out[kind]=(out[kind]||0)+p; return; }
    const from=[[A.k,A.c],[Bp.k,Bp.c]].filter(([k])=>coatOfKind(k)===co).map(([,c])=>c);
    const cs=from.length?from:[...Array(colN(co)).keys()];
    cs.forEach(c=>{ const k=withCol(kind,c); out[k]=(out[k]||0)+p/cs.length; }); });
  return Object.entries(out).map(([kind,p])=>({kind,p})).sort((x,y)=>y.p-x.p); };
window.MB.rollEgg=(a,b)=>{ const o=window.MB.eggOutcomes(a,b); let r=Math.random(); for(const x of o){ if((r-=x.p)<0) return x.kind; } return o[0].kind; };
window.MB.drawKind=(k,st,f,o)=>{ const S=splitCol(k); if(!S.c) return _drawKind(S.k,st,f,o); const p=window.MB.parseKind(S.k);
  return p.mix?window.MB.drawMixColor(p.shape,p.coat,S.c,p.es,st,f,o):window.MB.drawRealColor(p.coat,S.c,st,f,o); };
window.MB.kindName=k=>{ const S=splitCol(k), p=window.MB.parseKind(S.k), n=_kindName(S.k); return (S.c&&!p.mix)?BC[p.coat][S.c][0]+n:n; };
window.MB.splitCol=splitCol;

// 12/22 給 mpet.js：真實品種的頭在哪裡（畫一次就知道）
window.MB.realGeo=(k,st)=>{ window.MB.drawKind(k,Math.min(3,Math.max(1,st||3)),"normal"); return Object.assign({},realCat.geo); };
})();
