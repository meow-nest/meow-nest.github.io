/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// 抽抽屋的翻譯：語言跟著小窩（mw_lang）。英日韓查字典 lang_xx.js（tools/gacha/lang/ 產生的），簡體用小窩的繁轉簡，香港話（yue）查 lang_yue.js，沒寫的照繁體。
// 程式照舊寫中文，畫面出現的字會自動換；畫在圖上的字用 GT("中文")
(function(){
let l='zh';try{l=localStorage.getItem('mw_lang')||'zh'}catch(e){}
if(!/^(en|ja|ko|zhs|yue)$/.test(l))return;
document.documentElement.lang={zhs:'zh-Hans',yue:'zh-HK'}[l]||l;
const V={"en": "0e63ac4c", "ja": "169dbdc7", "ko": "4fa4486b", "yue": "3917a462"};if(l!=='zhs')document.write('<script src="../lang_'+l+'.js?v='+V[l]+'"><\/script>');
const CJ=/[\u3400-\u9fff]|？？？/,OUT=new Set;let P=null;
const t1=s=>{const D=window.GTD||{};if(Object.hasOwn(D,s))return D[s];
 if(!P)P=Object.keys(D).filter(k=>k.includes('{')).sort((a,b)=>b.replace(/\{\w\}/g,'').length-a.replace(/\{\w\}/g,'').length).map(k=>[new RegExp('^'+k.replace(/[.*+?^$()|[\]\\]/g,'\\$&').replace(/\{\w\}/g,'([^　]{1,40}?)')+'$'),[...k.matchAll(/\{(\w)\}/g)].map(m=>m[1]),D[k]]);
 for(const[r,n,to]of P){const m=r.exec(s);if(m)return to.replace(/\{(\w)\}/g,(_,c)=>{const v=m[n.indexOf(c)+1];return t1(v)??v})}};
const GT=window.GT=s=>{s=String(s);if(!CJ.test(s)&&!/收|碎/.test(s))return s;
 if(l==='zhs'){try{return parent.I18N.t2s(s)}catch(e){return s}}
 const m=/^(\s*)([^]*?)(\s*)$/.exec(s),a=t1(m[2]);if(a!=null)return m[1]+a+m[3];
 if(m[2].includes('　'))return m[1]+m[2].split('　').map(x=>t1(x)??x).join('　')+m[3];
 if(l!=='yue')GT.miss.add(m[2]);return s};GT.miss=new Set;
const put=(o,k,v)=>{if(!v||OUT.has(v))return;const n=GT(v);if(n!==v){OUT.add(n);o[k]=n}};
const AT=['aria-label','alt','placeholder','title'];
const at=e=>{for(const a of AT)if(e.hasAttribute(a)){const v=e.getAttribute(a),n=OUT.has(v)?v:GT(v);if(n!==v){OUT.add(n);e.setAttribute(a,n)}}};
const walk=n=>{if(n.nodeType===3)return put(n,'data',n.data);if(n.nodeType!==1||/^(SCRIPT|STYLE)$/.test(n.tagName))return;at(n);for(let c=n.firstChild;c;c=c.nextSibling)walk(c)};
const go=()=>{document.title=GT(document.title);walk(document.body);new MutationObserver(r=>{for(const m of r)if(m.type==='childList')m.addedNodes.forEach(walk);else if(m.type==='attributes')at(m.target);else walk(m.target)}).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:AT})};
document.addEventListener('DOMContentLoaded',go);
})();
