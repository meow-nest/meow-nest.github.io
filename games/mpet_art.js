/*! 喵喵小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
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
const svg=g=>{FSH=0;let r="";g.forEach((row,y)=>row.forEach((c,x)=>{if(c)r+=`<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${c}"/>`;}));return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${g.length} ${g.length}" shape-rendering="crispEdges">${r}</svg>`;};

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





})();
