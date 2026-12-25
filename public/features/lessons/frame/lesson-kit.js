/* What every demo in a lesson can use without writing it itself (the guide for agents, src/server/lessons/lesson-guide.ts, explains each one).
   $(id)  esc(text)  fmtN(12345)  f2(x) f3(x) sig3(x) fmt(x, digits)  rng(seed) -> repeatable random()  lsq(xs, ys) -> [slope, intercept]
   kpis(el, [[value, label], …])  group(el, fn): one button of a row on at a time  player(el, { count, render, interval }): Run / Step / Reset
   sc(d0, d1, r0, r1) a scale  axes(…), chart(W, H, inner, label), cross(x, y, r): SVG charts in the lesson's own style
   A lesson's own code may define any of these again: it wins, inside that lesson only. */
var $=function(id){return document.getElementById(id);};
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
function fmtN(n){return n.toLocaleString("en-US");}
function f2(x){return isNaN(x)?"n/a":x.toFixed(2);}
function f3(x){return x.toFixed(3);}
function sig3(x){var a=Math.abs(x);return a>=100?x.toFixed(0):a>=10?x.toFixed(1):x.toFixed(2);}
function fmt(x,n){return(x==null||isNaN(x)||!isFinite(x))?"n/a":x.toFixed(n==null?2:n);}
function kpis(el,arr){el.innerHTML=arr.map(function(k){return'<div class="kpi"><b>'+k[0]+'</b><span>'+k[1]+'</span></div>';}).join("");}
function group(el,fn){el.addEventListener("click",function(e){var b=e.target.closest("button");if(!b||!el.contains(b))return;el.querySelectorAll("button").forEach(function(x){x.classList.toggle("on",x===b);});fn(b);});}
function player(el,o){
  el.innerHTML='<button class="btn primary" type="button" data-a="run">▶ Run</button>'+
    '<button class="btn" type="button" data-a="step">Step ›</button>'+
    '<button class="btn" type="button" data-a="end">Skip to end</button>'+
    '<button class="btn" type="button" data-a="reset">Reset</button>'+
    '<label class="ctl">Speed <input type="range" min="1" max="5" value="3" aria-label="Animation speed"></label>'+
    '<span class="pos mono small"></span>';
  var run=el.querySelector('[data-a="run"]'),rng=el.querySelector("input"),pos=el.querySelector(".pos");
  var i=0,n=1,t=null,mult=[0,2.4,1.5,1,0.45,0.12];
  function wait(){return (o.interval||500)*mult[+rng.value];}
  function show(){pos.textContent="step "+i+" / "+(n-1);o.render(i);}
  function stop(){if(t){clearTimeout(t);t=null;}run.textContent="▶ Run";}
  function tick(){if(i>=n-1){stop();return;}i++;show();if(i>=n-1){stop();return;}t=setTimeout(tick,wait());}
  el.addEventListener("click",function(e){
    var b=e.target.closest("button");if(!b)return;var a=b.dataset.a;
    if(a==="run"){if(t){stop();return;}if(i>=n-1){i=0;show();}run.textContent="❚❚ Pause";t=setTimeout(tick,wait());}
    else if(a==="step"){stop();i=i>=n-1?0:i+1;show();}
    else if(a==="end"){stop();i=n-1;show();}
    else if(a==="reset"){stop();i=0;show();}
  });
  return{refresh:function(atStart){stop();n=Math.max(1,o.count());i=atStart?0:n-1;show();}};
}
function scrollInto(box,el){if(!el)return;var top=el.offsetTop;if(top<box.scrollTop+10||top>box.scrollTop+box.clientHeight-40)box.scrollTop=Math.max(0,top-box.clientHeight/2);}
function sc(d0,d1,r0,r1){return function(v){return r0+(v-d0)*(r1-r0)/(d1-d0);};}
function rng(seed){var s=seed;return function(){s=(s*1664525+1013904223)%4294967296;return s/4294967296;};}
function axes(W,H,L,R,T,B,xt,yt,xl,yl,sx,sy){
  var s='<line class="c-axis" x1="'+L+'" x2="'+(W-R)+'" y1="'+(H-B)+'" y2="'+(H-B)+'"/><line class="c-axis" x1="'+L+'" x2="'+L+'" y1="'+T+'" y2="'+(H-B)+'"/>';
  (xt||[]).forEach(function(v){s+='<line class="c-grid" x1="'+sx(v)+'" x2="'+sx(v)+'" y1="'+T+'" y2="'+(H-B)+'"/><text class="c-txt" text-anchor="middle" x="'+sx(v)+'" y="'+(H-B+14)+'">'+v+'</text>';});
  (yt||[]).forEach(function(v){s+='<line class="c-grid" x1="'+L+'" x2="'+(W-R)+'" y1="'+sy(v)+'" y2="'+sy(v)+'"/><text class="c-txt" text-anchor="end" x="'+(L-5)+'" y="'+(sy(v)+4)+'">'+v+'</text>';});
  if(xl)s+='<text class="c-txt" text-anchor="middle" x="'+((L+W-R)/2)+'" y="'+(H-3)+'">'+xl+'</text>';
  if(yl)s+='<text class="c-txt" x="'+L+'" y="'+(T-5)+'">'+yl+'</text>';
  return s;
}
function chart(W,H,inner,label){return'<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(label)+'">'+inner+'</svg>';}
function cross(x,y,r,cls){return'<path class="'+(cls||"c-x")+'" d="M'+(x-r)+' '+(y-r)+'L'+(x+r)+' '+(y+r)+'M'+(x-r)+' '+(y+r)+'L'+(x+r)+' '+(y-r)+'"/>';}
function lsq(x,y){var n=x.length,mx=0,my=0,s=0,t=0,i;for(i=0;i<n;i++){mx+=x[i];my+=y[i];}mx/=n;my/=n;for(i=0;i<n;i++){s+=(x[i]-mx)*(y[i]-my);t+=(x[i]-mx)*(x[i]-mx);}var a=s/t;return[a,my-a*mx];}
function tabs(sel,fn){var bs=document.querySelectorAll(sel);bs.forEach(function(b){b.addEventListener("click",function(){bs.forEach(function(x){x.classList.toggle("on",x===b);});fn(b);});});}
function sorter(pre,O,P){
  var at=0,picks=P.map(function(){return null;});
  $(pre+"-btn").innerHTML=O.map(function(o,i){return'<button class="btn" type="button" data-o="'+i+'">'+o+'</button>';}).join("");
  function draw(){
    var p=P[at],k=picks[at];
    $(pre+"-q").innerHTML="<b>"+(at+1)+" of "+P.length+".</b> "+p[0];
    $(pre+"-btn").querySelectorAll("button").forEach(function(b,i){b.classList.toggle("on",k!==null&&i===p[1]);b.style.textDecoration=(k===i&&k!==p[1])?"line-through":"";});
    $(pre+"-why").innerHTML=k===null?"Pick one.":(k===p[1]?"<b>Yes.</b> ":"<b>It's "+O[p[1]].toLowerCase()+".</b> ")+p[2];
    $(pre+"-prev").disabled=at===0;$(pre+"-next").disabled=at===P.length-1;
    var ok=picks.filter(function(v,i){return v===P[i][1];}).length,ans=picks.filter(function(v){return v!==null;}).length;
    $(pre+"-score").textContent=ok+" correct · "+ans+" of "+P.length+" answered";
  }
  $(pre+"-btn").addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;picks[at]=+b.dataset.o;draw();});
  $(pre+"-prev").addEventListener("click",function(){if(at>0){at--;draw();}});
  $(pre+"-next").addEventListener("click",function(){if(at<P.length-1){at++;draw();}});
  draw();
}
