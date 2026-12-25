/* The themes. A look is a full design (colour, type, shape), and each has a light and a dark side. They are chosen in Settings (settings.js),
   through HubLooks. The admin panel has no Settings: there, a page with #theme-btn gets a picker of its own. */
(function(){
  var LOOKS=[{"id":"","name":"Lecture Slides","note":"Black ink, hard edges, condensed capitals","sw":{"l":["#ffffff","#000000","#9b9b9b"],"d":["#0e0e0e","#f2f2f2","#7d7d7d"]}},{"id":"reading-room","name":"Reading Room","note":"Warm paper, clay and serif headlines","fonts":"family=Cormorant+Garamond:wght@500;600&family=Inter:wght@400;500;600;700","sw":{"l":["#faf9f5","#cc785c","#141413"],"d":["#181715","#cc785c","#faf9f5"]}},{"id":"gallery","name":"Quiet Gallery","note":"Calm space, soft greys and one blue","fonts":"family=Inter:wght@400;500;600;700","sw":{"l":["#ffffff","#0066cc","#1d1d1f"],"d":["#000000","#2997ff","#ffffff"]}},{"id":"open-house","name":"Open House","note":"Friendly, rounded and a rosy welcome","fonts":"family=Inter:wght@400;500;600;700","sw":{"l":["#ffffff","#ff385c","#222222"],"d":["#181818","#ff385c","#f7f7f7"]}},{"id":"machined","name":"Machined","note":"Square edges, heavy heads, thin body","fonts":"family=Inter:wght@300;400;700","sw":{"l":["#ffffff","#1c69d4","#262626"],"d":["#1a2129","#5a96ea","#ffffff"]}},{"id":"deep-lab","name":"Deep Lab","note":"Austere research, forest bands, mono labels","fonts":"family=Space+Grotesk:wght@400;500;700&family=Inter:wght@400;500;600;700","sw":{"l":["#ffffff","#ff7759","#000000"],"d":["#00211c","#ff7759","#ffffff"]}},{"id":"neon-poster","name":"Neon Poster","note":"Huge tight type and glowing colour cards","fonts":"family=Geist:wght@500;700&family=Inter:wght@400;500;600;700","sw":{"l":["#ffffff","#0088e6","#090909"],"d":["#090909","#0099ff","#ffffff"]}},{"id":"orbit","name":"Orbit","note":"Warm stone, big curves and orange arcs","fonts":"family=Sofia+Sans:wght@400;450;500;700","sw":{"l":["#f3f0ee","#cf4500","#141413"],"d":["#141413","#f37338","#f3f0ee"]}},{"id":"night-session","name":"Night Session","note":"Dark room, green glow and pill buttons","fonts":"family=Figtree:wght@400;600;700","sw":{"l":["#ffffff","#1db954","#121212"],"d":["#121212","#1ed760","#ffffff"]}},{"id":"frosted","name":"Frosted Glass","note":"Soft gradients, frosted cards and glossy buttons","fonts":"family=Inter:wght@400;500;600;700;800","sw":{"l":["#f2f2f7","#0071e3","#000000"],"d":["#000000","#0a84ff","#ffffff"]}},{"id":"clay","name":"Clay Play","note":"Pastel, puffy and soft like modelling clay","fonts":"family=Inter:wght@400;500;600;700","sw":{"l":["#f1edfb","#d9796c","#2e2a3a"],"d":["#1f1b2a","#ffb4a9","#f6f2ff"]}},{"id":"pop-block","name":"Pop Block","note":"Thick outlines, candy colours and hard shadows","fonts":"family=Inter:wght@400;500;700;800","sw":{"l":["#fffbea","#ff5252","#111111"],"d":["#121214","#ff6b6b","#f7f7f7"]}},{"id":"neon-terminal","name":"Neon Terminal","note":"Monospace, neon green and a scanline glow","fonts":"family=JetBrains+Mono:wght@400;500;700","sw":{"l":["#f2f4ef","#c2189b","#0d1a0d"],"d":["#0d0d0d","#ff3bd4","#e6ffe6"]}},{"id":"heads-up","name":"Heads-Up","note":"Cyan hairlines, corner brackets and a grid","fonts":"family=IBM+Plex+Mono:wght@400;500;600","sw":{"l":["#eef5f8","#007c99","#06202b"],"d":["#05090d","#00e5ff","#e0fbff"]}},{"id":"brass-works","name":"Brass Works","note":"Parchment, brass rivets and gaslight glow","fonts":"family=IM+Fell+English:ital@0;1&family=IM+Fell+English+SC","sw":{"l":["#f3e2bd","#a85f22","#2b1a0e"],"d":["#1a100a","#d4893f","#f5deb3"]}}];
  var KEY="hub-look",root=document.documentElement;
  function find(id){for(var i=0;i<LOOKS.length;i++)if(LOOKS[i].id===id)return LOOKS[i];return LOOKS[0];}
  function fonts(l){
    var el=document.getElementById("look-fonts");
    if(!l.fonts){if(el)el.remove();return;}
    var href="https://fonts.googleapis.com/css2?"+l.fonts+"&display=swap";
    if(!el){el=document.createElement("link");el.id="look-fonts";el.rel="stylesheet";document.head.appendChild(el);}
    if(el.getAttribute("href")!==href)el.setAttribute("href",href);
  }
  function set(l){if(l.id)root.setAttribute("data-look",l.id);else root.removeAttribute("data-look");fonts(l);}
  var saved="";try{saved=localStorage.getItem(KEY)||"";}catch(e){}
  var cur=find(saved);set(cur);

  function hex(c){c=c.replace("#","");if(c.length===3)c=c.replace(/./g,"$&$&");return [0,2,4].map(function(i){return parseInt(c.substr(i,2),16);});}
  function mix(a,b,t){var x=hex(a),y=hex(b);return "#"+x.map(function(v,i){return ("0"+Math.round(v+(y[i]-v)*t).toString(16)).slice(-2);}).join("");}
  function lum(c){var x=hex(c);return (0.2126*x[0]+0.7152*x[1]+0.0722*x[2])/255;}
  /* the logo: a note-taker's helmet with a planet's ring, resting on a space bar. No background. Its colours all come from one accent:
     t = { l: outlines, m: visor, s: ears, r: ring and space bar, q: shade on the helmet, v: the writing }. tiny = the bolder drawing for a browser tab */
  function logo(t,tiny){
    var w=tiny?14:9,k=tiny?13:10,o=' stroke="'+t.l+'" stroke-width="'+w+'" stroke-linejoin="round"',far='<ellipse cx="120" cy="129" rx="129" ry="36"',near='<path d="M',line=' fill="none" stroke-linecap="round" stroke-linejoin="round" stroke="';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+(tiny?"-32 14 304 210":"-26 20 292 198")+'"><g transform="rotate(-8 120 129)" fill="none">'+far+' stroke="'+t.l+'" stroke-width="'+(k+w*2)+'"/>'+far+' stroke="'+t.r+'" stroke-width="'+k+'"/></g>'+
      '<g fill="'+t.s+'"'+o+'><rect x="26" y="92" width="30" height="52" rx="12"/><rect x="184" y="92" width="30" height="52" rx="12"/></g>'+
      '<circle cx="120" cy="112" r="82" fill="#fff"/><path d="M162.600 41.900A82 82 0 1 1 61 169A82 82 0 0 0 162.600 41.900Z" fill="'+t.q+'"/><circle cx="120" cy="112" r="82" fill="none"'+o+'/>'+
      '<rect x="62" y="66" width="116" height="88" rx="36" fill="'+t.m+'"'+o+'/><path d="'+(tiny?"M91 96H131M91 122H149":"M86 94H122M86 112H154M86 130H138")+'"'+line+t.v+'" stroke-width="'+(tiny?14:9)+'"/>'+
      '<rect x="58" y="174" width="124" height="34" rx="13" fill="'+t.r+'"'+o+'/>'+(tiny?"":'<path d="M100 187v10h40v-10"'+line+t.l+'" stroke-width="7"/>')+
      '<g transform="rotate(-8 120 129)" fill="none">'+near+'-7.400 134.600A129 36 0 0 0 247.400 134.600" stroke="'+t.l+'" stroke-width="'+(k+w*2)+'"/>'+near+'-9 129.600A129 36 0 0 0 249 129.600" stroke="'+t.r+'" stroke-width="'+k+'"/></g></svg>';
  }
  /* c = a look's swatch: [page, accent, second]. A look without a colour of its own (black and white) gets greys */
  function tones(c,dark){
    var a=c[1],x=hex(a),grey=Math.max.apply(null,x)-Math.min.apply(null,x)<24;if(grey)a=dark?"#74747e":"#55555f";
    var l=dark?mix(c[0],"#000000",.25):mix(a,"#0a0b10",grey?.8:.84);
    return {l:l,m:a,s:mix(a,"#000000",.3),r:mix(a,"#ffffff",dark?.55:.5),q:mix(a,"#ffffff",.76),v:lum(a)>.6?mix(a,"#0a0b10",.84):"#ffffff"};
  }
  /* the tab icon and the logo on the page, redrawn when the theme or light/dark changes */
  var lastIcon="",big="";
  function favicon(){
    var dark=isDark(),t=tones(cur.sw[dark?"d":"l"],dark),svg=logo(t,true),full=logo(t);
    if(full===lastIcon)return;lastIcon=full;big="data:image/svg+xml,"+encodeURIComponent(full);
    var url="data:image/svg+xml,"+encodeURIComponent(svg);
    [].slice.call(document.querySelectorAll('link[rel~="icon"]')).forEach(function(l){if(!l.hasAttribute("data-live"))l.remove();});
    var ln=document.querySelector("link[data-live]");
    if(!ln){ln=document.createElement("link");ln.rel="icon";ln.type="image/svg+xml";ln.setAttribute("data-live","");document.head.appendChild(ln);}
    ln.href=url;logos();
  }
  /* the logo on the page: img.sb-ico in the home page's bar, Spacebar's sidebar and the admin panel */
  function logos(){if(big)[].forEach.call(document.querySelectorAll("img.sb-ico"),function(im){if(im.getAttribute("src")!==big)im.src=big;});}
  document.addEventListener("DOMContentLoaded",logos);
  if(window.MutationObserver)new MutationObserver(favicon).observe(root,{attributes:true,attributeFilter:["data-theme","data-look"]});
  if(window.matchMedia){var mq=matchMedia("(prefers-color-scheme: dark)");if(mq.addEventListener)mq.addEventListener("change",favicon);}
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",favicon);
  function isDark(){var a=root.getAttribute("data-theme");if(a)return a==="dark";return !!(window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches);}
  var MOON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M20.4 14.5A8.5 8.5 0 0 1 9.5 3.6a8.5 8.5 0 1 0 10.9 10.9z"/></svg>';
  /* Light or dark: a switch pinned to the bottom of the theme list. The page's own script still handles the click on
     #theme-btn and writes "Dark mode" or "Light mode" into it; keep the switch drawn whatever it writes. */
  function modeSwitch(tb){
    tb.className="mode-sw";tb.setAttribute("role","switch");tb.removeAttribute("aria-label");
    var lbl=document.getElementById("theme-lbl"),ob;
    var ic=document.createElement("span");ic.className="mode-ic";ic.setAttribute("aria-hidden","true");ic.innerHTML=MOON;
    var tx=document.createElement("span");tx.className="mode-tx";tx.textContent="Dark mode";
    var tr=document.createElement("span");tr.className="mode-tr";tr.setAttribute("aria-hidden","true");tr.appendChild(document.createElement("i"));
    function setup(){
      if(!lbl||!tb.contains(lbl)){lbl=document.createElement("span");lbl.id="theme-lbl";}
      lbl.className="sr";
      while(tb.firstChild)tb.removeChild(tb.firstChild);
      tb.appendChild(ic);tb.appendChild(tx);tb.appendChild(tr);tb.appendChild(lbl);
    }
    function paint(){
      if(ob)ob.disconnect();
      if(!tb.contains(tr)||!tb.contains(lbl))setup();
      var d=isDark();
      tb.setAttribute("aria-checked",d?"true":"false");tb.title=d?"Dark mode is on":"Dark mode is off";
      if(window.MutationObserver){ob=ob||new MutationObserver(paint);ob.observe(tb,{childList:true,subtree:true,characterData:true});}
    }
    setup();paint();
    tb.addEventListener("click",function(){setTimeout(paint,0);});
    return paint;
  }
  function choose(l){cur=l;set(l);try{if(l.id)localStorage.setItem(KEY,l.id);else localStorage.removeItem(KEY);}catch(e){}window.dispatchEvent(new Event("qc-theme"));}
  /* mode: "light", "dark" or "" (what the device says) */
  window.HubLooks={list:LOOKS,now:function(){return cur.id;},choose:function(id){choose(find(id));},dark:isDark,
    mode:function(){var a=root.getAttribute("data-theme");return a==="dark"||a==="light"?a:"";},
    setMode:function(m){if(m)root.setAttribute("data-theme",m);else root.removeAttribute("data-theme");try{if(m)localStorage.setItem("qc-theme",m);else localStorage.removeItem("qc-theme");}catch(e){}}};
  function build(){
    var tb=document.getElementById("theme-btn");if(!tb||document.getElementById("look-btn"))return;
    var box=document.createElement("div");box.className="look";
    var btn=document.createElement("button");btn.type="button";btn.id="look-btn";btn.className="btn look-btn";btn.setAttribute("aria-expanded","false");btn.setAttribute("aria-controls","look-list");
    var now=document.createElement("span");now.className="look-now";var ico=document.createElement("span");ico.className="ico";ico.setAttribute("aria-hidden","true");ico.textContent="▾";
    btn.appendChild(now);btn.appendChild(ico);
    var ul=document.createElement("ul");ul.className="look-list";ul.id="look-list";ul.hidden=true;
    var opts=LOOKS.map(function(l){
      var li=document.createElement("li"),o=document.createElement("button");o.type="button";o.className="look-opt";o.setAttribute("data-id",l.id);
      var sw=document.createElement("span");sw.className="look-sw";sw.setAttribute("aria-hidden","true");for(var i=0;i<3;i++)sw.appendChild(document.createElement("i"));
      var b=document.createElement("b");b.textContent=l.name;var s=document.createElement("small");s.textContent=l.note;
      o.appendChild(sw);o.appendChild(b);o.appendChild(s);li.appendChild(o);ul.appendChild(li);
      o.addEventListener("click",function(){choose(l);paint();});
      return o;
    });
    var inHub=tb.parentNode.className==="hub-ctl";
    var bar=document.createElement("div");bar.className="look-bar";bar.appendChild(btn);
    tb.parentNode.insertBefore(box,tb);box.appendChild(bar);box.appendChild(ul);
    var mli=document.createElement("li");mli.className="look-mode";mli.appendChild(tb);ul.appendChild(mli);
    var paintMode=modeSwitch(tb);
    function swatches(){var k=isDark()?"d":"l";opts.forEach(function(o,n){var c=LOOKS[n].sw[k],d=o.querySelectorAll(".look-sw i");for(var i=0;i<3;i++)d[i].style.background=c[i];});}
    function paint(){now.textContent=cur.name;btn.setAttribute("aria-label","Theme: "+cur.name+". Choose a theme");opts.forEach(function(o){o.setAttribute("aria-pressed",o.getAttribute("data-id")===cur.id?"true":"false");});}
    function open(v){ul.hidden=!v;btn.setAttribute("aria-expanded",v?"true":"false");ico.textContent=v?"▴":"▾";if(v){swatches();paintMode();}}
    btn.addEventListener("click",function(){open(ul.hidden);});
    box.addEventListener("keydown",function(e){if(e.key==="Escape"&&!ul.hidden){open(false);btn.focus();e.stopPropagation();}});
    document.addEventListener("click",function(e){if(!ul.hidden&&inHub&&!box.contains(e.target))open(false);});
    tb.addEventListener("click",swatches);
    paint();
  }
  favicon();
  /* iPhones and iPads zoom in when a box with small text is tapped, and stay there. This stops it; pinching to zoom still works on them */
  if(/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1)){var vp=document.querySelector('meta[name="viewport"]');if(vp&&!/maximum-scale/.test(vp.content))vp.content+=",maximum-scale=1";}
  /* a mouse pointer to match the theme (cursors.js), where there is a mouse */
  if(window.matchMedia&&matchMedia("(any-pointer:fine)").matches){var me=document.querySelector('script[src*="/shared/ui/themes.js"]'),cs=document.createElement("script");cs.src=me?me.getAttribute("src").replace("/shared/ui/themes.js","/shared/ui/cursors.js"):"/shared/ui/cursors.js";document.head.appendChild(cs);}
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",build);else build();
})();
