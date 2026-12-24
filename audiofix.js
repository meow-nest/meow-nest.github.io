/*! 喵的小窩 Meow Nest © 2026 jeanlike-catanddog. All rights reserved. 保留所有權利，未經書面同意禁止複製、改作（含用 AI 重新生成仿作）、散布與商用。https://meow-nest.github.io/ ・ 授權：LICENSE */
// 12/24：聲音放完自動把用過的節點拆掉。
// iPhone Safari 的 WebAudio 節點只要還連著就不會被回收；遊戲和音樂每個音都新開節點，開久了記憶體一直漲，整頁會被系統關掉（「開沒多久就當掉」）。
// 規則：音源（Oscillator／BufferSource…）放完就拆掉；只服務這個音源的節點（先收到音源、還沒往外接的 gain／filter）也一起拆。
// 共用的節點（先接到喇叭再收聲音的 master、bus）不會動；被拆掉的節點之後又有新的聲音接進來，會自動接回原本的地方。
(function(){
  var AN = window.AudioNode, SS = window.AudioScheduledSourceNode; if(!AN || !SS) return;
  var oc = AN.prototype.connect, od = AN.prototype.disconnect, st = SS.prototype.start, M = new WeakMap();
  var off = function(n){ try{ return !!window.OfflineAudioContext && n.context instanceof window.OfflineAudioContext; }catch(e){ return true; } };
  var S = function(n){ var s = M.get(n); if(!s){ s = { outs: [], ins: 0, auto: false, first: false, done: false }; M.set(n, s); } return s; };
  var args = function(o){ return o[2] !== undefined ? [o[0], o[1], o[2]] : o[1] !== undefined ? [o[0], o[1]] : [o[0]]; };
  AN.prototype.connect = function(t, a, b){
    var r = oc.apply(this, arguments);
    try{ if(!off(this)){ var s = S(this); s.outs.push([t, a, b]);
      if(t instanceof AN){ var ts = S(t);
        if(!ts.first){ ts.first = true; ts.auto = !ts.outs.length && (this instanceof SS || s.auto); }
        ts.ins++;
        if(ts.done){ ts.done = false; for(var i = 0; i < ts.outs.length; i++){ try{ oc.apply(t, args(ts.outs[i])); }catch(e){} } } } } }catch(e){}
    return r; };
  function clean(n){ var s = M.get(n); try{ od.call(n); }catch(e){} if(!s) return; s.done = true;
    for(var i = 0; i < s.outs.length; i++){ var t = s.outs[i][0]; if(!(t instanceof AN)) continue; var ts = M.get(t); if(!ts) continue;
      ts.ins--; if(ts.auto && ts.ins <= 0 && !ts.done) clean(t); }
    if(n instanceof SS) s.outs = []; }
  SS.prototype.start = function(){
    try{ if(!this.__afx && !off(this)){ this.__afx = 1; var n = this; this.addEventListener("ended", function(){ clean(n); }, { once: true }); } }catch(e){}
    return st.apply(this, arguments); };
})();
