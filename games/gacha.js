/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// 喵喵抽抽屋（1/2）：每天 3 包，收集貓貓卡。畫面是 gacha/index.html（用 iframe 全螢幕打開，tools/gacha/site.py 產生的），這裡只負責存檔和進出。
// 每個人自己的卡存在 game_state「gacha:自己 uid 前 8 碼」。不花貓幣、沒有排行、沒有獎勵。owner:true＝只有站長小窩看得到（先試玩）
(function(){
const P = k => `<img src="gacha/a1/${k}.png" alt="" style="width:100%;display:block">`;
window.GameArt = window.GameArt || {};
GameArt.gacha = () => [["p0",0,22,38,-12],["p12",62,22,38,12],["0",25,0,50,0]].map(([k,l,t,w,r]) => `<span class="gaL gcP" style="left:${l}%;top:${t}%;width:${w}%;transform:rotate(${r}deg)">${P(k)}</span>`).join("");
App.registerGame({ id:"gacha", name:"喵喵抽抽屋", desc:"每天開 3 包，收集貓貓卡片", solo:true, owner:true, icon:() => P("0"),
  mount(el, ctx){
    const KEY = "gacha:" + String(ctx.me.uid).slice(0, 8), subs = [], off = ctx.onState(KEY, st => subs.forEach(f => { try{ f(st); }catch(e){} }));
    window.__gacha = { owner: ctx.isAdmin(), back: () => ctx.back(), cat: () => ctx.sprite(ctx.me.cat || "orange", "happy"), on: f => subs.push(f),
      get: () => ctx.getState(KEY).then(r => r ? r.state : null),
      update: fn => ctx.update(KEY, fn) };
    const box = document.createElement("div"); box.className = "gcF";
    box.innerHTML = '<iframe src="gacha/index.html" title="喵喵抽抽屋" allow="autoplay; web-share"></iframe>';
    document.body.append(box); document.body.classList.add("gcOn");
    el.innerHTML = "";
    this._un = () => { off && off(); subs.length = 0; box.remove(); document.body.classList.remove("gcOn"); delete window.__gacha; };
  },
  unmount(){ if(this._un){ this._un(); this._un = null; } },
});
})();
