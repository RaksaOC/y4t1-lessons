/* Annotate: highlight, underline, add notes and draw on a subject page. Everything is kept in this
   browser only (localStorage, one entry per page) and comes back when you open the page again.
   Text highlights are found again by their words (with a little of the text before and after), so
   they survive small edits to the page. Drawings, text labels and sticky notes are pinned to the
   paragraph they were made on, so they move with it when the page above it grows or shrinks.
   Open it with "Annotate" in the contents panel. Keys while it's open: V select, H highlight, P pen,
   M marker, L line, A arrow, R rectangle, O ellipse, T text, N sticky note, E eraser,
   Ctrl/Cmd+Z undo, Shift+Ctrl/Cmd+Z redo, Esc back to select. */
(function(){
  "use strict";
  if(window.top!==window.self)return;
  var main=document.querySelector("main");if(!main)return;

  /* Ctrl/Cmd A selects the lesson text, not the menus and buttons around it */
  document.addEventListener("keydown",function(e){
    if(!(e.metaKey||e.ctrlKey)||e.altKey||e.shiftKey||(e.key!=="a"&&e.key!=="A"))return;
    var t=e.target;if(t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))return;
    e.preventDefault();var r=document.createRange();r.selectNodeContents(main);var sl=getSelection();sl.removeAllRanges();sl.addRange(r);
  },true);
  var PAGE=(location.pathname.split("/").pop()||"").replace(/\.html?$/,"").replace(/^lessons$/,"index")||"index";
  var KEY="hub-ann-"+PAGE,UKEY="hub-ann-ui";
  var HL=[{id:"yellow",v:"#ffd43b",n:"Yellow"},{id:"green",v:"#69db7c",n:"Green"},{id:"blue",v:"#74c0fc",n:"Blue"},{id:"pink",v:"#f783ac",n:"Pink"},{id:"orange",v:"#ffa94d",n:"Orange"},{id:"purple",v:"#b197fc",n:"Purple"}];
  var INK=[{id:"ink",v:"var(--ink)",n:"Text colour"},{id:"red",v:"#e03131",n:"Red"},{id:"orange",v:"#f76707",n:"Orange"},{id:"yellow",v:"#f59f00",n:"Yellow"},{id:"green",v:"#2f9e44",n:"Green"},{id:"blue",v:"#1c7ed6",n:"Blue"},{id:"purple",v:"#7048e8",n:"Purple"},{id:"pink",v:"#d6336c",n:"Pink"}];
  var SIZES=[{n:"Thin",w:2,fs:14},{n:"Medium",w:4,fs:18},{n:"Thick",w:8,fs:26}];
  var STYLES=[{id:"hl",n:"Highlight"},{id:"ul",n:"Underline"},{id:"st",n:"Strike through"}];
  function hlColor(id){for(var i=0;i<HL.length;i++)if(HL[i].id===id)return HL[i];return HL[0];}
  function inkColor(id){for(var i=0;i<INK.length;i++)if(INK[i].id===id)return INK[i].v;return INK[0].v;}

  /* ================================================================ saved data */
  var D={v:1,hl:[],ink:[],notes:[]};
  function strip(k,v){return k.charAt(0)==="_"?undefined:v;}
  function load(){
    try{var j=JSON.parse(localStorage.getItem(KEY)||"null");if(j&&typeof j==="object")D={v:1,hl:Array.isArray(j.hl)?j.hl:[],ink:Array.isArray(j.ink)?j.ink:[],notes:Array.isArray(j.notes)?j.notes:[]};}catch(e){}
  }
  var saveT=0;
  function save(){
    clearTimeout(saveT);
    saveT=setTimeout(function(){
      try{
        if(!D.hl.length&&!D.ink.length&&!D.notes.length)localStorage.removeItem(KEY);
        else localStorage.setItem(KEY,JSON.stringify(D,strip));
      }catch(e){toast("This browser is out of room for notes. Export them, then delete some drawings.");}
    },150);
  }
  var U={open:false,tool:"select",ink:"red",hl:"yellow",size:1,style:"hl",off:false};
  try{var su=JSON.parse(localStorage.getItem(UKEY)||"null");if(su&&typeof su==="object")Object.assign(U,su);}catch(e){}
  function saveU(){try{localStorage.setItem(UKEY,JSON.stringify(U));}catch(e){}}
  load();

  var undoS=[],redoS=[];
  function snap(){undoS.push(JSON.stringify(D,strip));if(undoS.length>100)undoS.shift();redoS=[];paintDock();}
  function undo(){if(!undoS.length)return;redoS.push(JSON.stringify(D,strip));D=JSON.parse(undoS.pop());save();renderAll();paintDock();}
  function redo(){if(!redoS.length)return;undoS.push(JSON.stringify(D,strip));D=JSON.parse(redoS.pop());save();renderAll();paintDock();}
  function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7);}

  /* ================================================================ the page's text */
  var SKIPT="mjx-container,script,style,svg,noscript,template,textarea,input,select,button,.tts-here,.tts-ui,.ann-ui";
  function index(){
    var nodes=[],starts=[],parts=[],pos=0;
    var w=document.createTreeWalker(main,NodeFilter.SHOW_TEXT,{acceptNode:function(n){var p=n.parentElement;return !p||p.closest(SKIPT)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT;}});
    for(var n=w.nextNode();n;n=w.nextNode()){nodes.push(n);starts.push(pos);parts.push(n.nodeValue);pos+=n.nodeValue.length;}
    return {nodes:nodes,starts:starts,text:parts.join("")};
  }
  /* a point in the page (node, offset) as a position in the text */
  function offsetOf(ix,node,off){
    if(node.nodeType===3){var i=ix.nodes.indexOf(node);if(i>=0)return ix.starts[i]+Math.min(off,node.nodeValue.length);}
    var r=document.createRange();try{r.setStart(node,off);}catch(e){return 0;}r.collapse(true);
    var lo=0,hi=ix.nodes.length;
    while(lo<hi){var mid=(lo+hi)>>1;if(r.comparePoint(ix.nodes[mid],0)<0)lo=mid+1;else hi=mid;}
    return lo<ix.nodes.length?ix.starts[lo]:ix.text.length;
  }
  function same(a,b,fromEnd){var n=0,la=a.length,lb=b.length;while(n<la&&n<lb&&(fromEnd?a[la-1-n]===b[lb-1-n]:a[n]===b[n]))n++;return n;}
  /* where a saved highlight is now: the same words, best matched by the text around them */
  function locate(text,h){
    if(text.slice(h.s,h.e)===h.q&&text.slice(Math.max(0,h.s-(h.pre||"").length),h.s)===(h.pre||""))return h.s;
    var best=-1,score=-1e9,i=text.indexOf(h.q);
    while(i>=0){
      var sc=same(text.slice(Math.max(0,i-32),i),h.pre||"",true)+same(text.slice(i+h.q.length,i+h.q.length+32),h.suf||"",false)-Math.abs(i-h.s)/1e5;
      if(sc>score){score=sc;best=i;}
      i=text.indexOf(h.q,i+1);
    }
    return best;
  }
  function wrap(ix,s,e,h){
    var marks=[];
    for(var i=0;i<ix.nodes.length;i++){
      var n=ix.nodes[i],ns=ix.starts[i],len=n.nodeValue.length;
      if(ns+len<=s||ns>=e)continue;
      var a=Math.max(0,s-ns),b=Math.min(len,e-ns);
      if(!n.nodeValue.slice(a,b).trim())continue;
      var p=n.parentNode;if(!p||/^(TR|TBODY|THEAD|TFOOT|TABLE|UL|OL|DL|SELECT|COLGROUP)$/.test(p.nodeName))continue;
      var t=n;
      if(b<len)t.splitText(b);
      if(a>0)t=t.splitText(a);
      var m=document.createElement("mark");m.className="ann-hl";
      t.parentNode.insertBefore(m,t);m.appendChild(t);marks.push(m);
    }
    /* inline formulas inside the highlight take its colour too */
    if(marks.length>1){
      var r=document.createRange();r.setStartBefore(marks[0]);r.setEndAfter(marks[marks.length-1]);
      var root=r.commonAncestorContainer;root=root.nodeType===1?root:root.parentNode;
      [].slice.call(root.querySelectorAll("mjx-container:not([display=\"true\"])")).forEach(function(mj){
        if(mj.parentNode.closest("mark.ann-hl[data-ann=\""+h.id+"\"]")||!r.intersectsNode(mj))return;
        var a=r.comparePoint(mj,0),b=r.comparePoint(mj,mj.childNodes.length);if(a!==0||b!==0)return;
        var m=document.createElement("mark");m.className="ann-hl";mj.parentNode.insertBefore(m,mj);m.appendChild(mj);
        marks.push(m);
      });
      marks.sort(function(x,y){return x.compareDocumentPosition(y)&Node.DOCUMENT_POSITION_FOLLOWING?-1:1;});
    }
    paintMarks(h,marks);
    return marks.length;
  }
  function marksOf(id){return [].slice.call(main.querySelectorAll('mark.ann-hl[data-ann="'+id+'"]'));}
  function paintMarks(h,marks){
    marks=marks||marksOf(h.id);
    marks.forEach(function(m,k){
      m.dataset.ann=h.id;m.dataset.c=h.c;m.dataset.s=h.st||"hl";
      m.classList.toggle("ann-end",k===marks.length-1);m.classList.toggle("has-note",!!h.note);
      m.removeAttribute("title");
      if(h.note){m.dataset.tip="Your note";m.dataset.tipSub=h.note;m.dataset.tipKey="";}else{delete m.dataset.tip;delete m.dataset.tipSub;}
    });
  }
  function unwrapMarks(list){
    var parents=new Set();
    list.forEach(function(m){var p=m.parentNode;if(!p)return;while(m.firstChild)p.insertBefore(m.firstChild,m);p.removeChild(m);parents.add(p);});
    parents.forEach(function(p){if(p.isConnected)p.normalize();});
  }
  function applyHighlights(){
    unwrapMarks([].slice.call(main.querySelectorAll("mark.ann-hl")));
    if(!D.hl.length)return;
    var ix=index(),found=[];
    D.hl.forEach(function(h){var i=locate(ix.text,h);h._miss=i<0;if(i>=0){found.push([i,h]);}});
    /* later ones first: wrapping never moves the text before it */
    found.sort(function(a,b){return b[0]-a[0];});
    found.forEach(function(f){var h=f[1];if(f[0]!==h.s){h.e=f[0]+h.q.length;h.s=f[0];}if(!wrap(ix,h.s,h.e,h))h._miss=true;});
  }
  function addHighlight(range,c,st,note){
    var ix=index(),s=offsetOf(ix,range.startContainer,range.startOffset),e=offsetOf(ix,range.endContainer,range.endOffset);
    while(s<e&&/\s/.test(ix.text[s]))s++;while(e>s&&/\s/.test(ix.text[e-1]))e--;
    if(e-s<1){toast("Select some text first.");return null;}
    /* a selection that cuts a word in half takes the whole word */
    var W=/[A-Za-z0-9\u00C0-\u024F\u1780-\u17FF'’-]/;
    while(s>0&&W.test(ix.text[s-1])&&W.test(ix.text[s]))s--;
    while(e<ix.text.length&&W.test(ix.text[e-1])&&W.test(ix.text[e]))e++;
    var h={id:uid(),c:c,st:st||"hl",s:s,e:e,q:ix.text.slice(s,e),pre:ix.text.slice(Math.max(0,s-32),s),suf:ix.text.slice(e,e+32),note:note||"",t:Date.now(),sec:sectionOf(range.startContainer)};
    snap();D.hl.push(h);
    if(!wrap(ix,s,e,h)){D.hl.pop();undoS.pop();toast("That part of the page can't be highlighted.");return null;}
    save();paintPanel();return h;
  }
  function removeHighlight(h){snap();D.hl=D.hl.filter(function(x){return x!==h;});unwrapMarks(marksOf(h.id));save();paintPanel();}
  function sectionOf(node){
    var el=node.nodeType===1?node:node.parentElement,s=el&&el.closest("section[id]");
    var h=s&&s.querySelector("h2,h3");return h?h.textContent.replace(/\s+/g," ").trim().slice(0,80):"";
  }

  /* ================================================================ pinning drawings to paragraphs */
  var BLOCK="p,li,figure,h1,h2,h3,h4,h5,h6,table,pre,blockquote,dt,dd,.call,.lab,.math,.kpis,.tbl,section,header,article,details,div";
  function skipEl(c){return c.matches(".tts-here,.tts-ui,.ann-ui,mark.ann-hl");}
  function anchorAt(px,py){
    var els=document.elementsFromPoint(px-scrollX,py-scrollY);
    for(var i=0;i<els.length;i++){var e=els[i];if(e===main||!main.contains(e))continue;var b=e.closest(BLOCK);if(b&&b!==main&&main.contains(b))return b;}
    /* in the margins: the section at that height */
    var best=main,secs=main.querySelectorAll("section[id]");
    for(var k=0;k<secs.length;k++){var r=secs[k].getBoundingClientRect();if(r.top+scrollY<=py&&r.bottom+scrollY>=py)best=secs[k];}
    return best;
  }
  function pathOf(el){
    var p=[],e=el;
    while(e&&e!==main&&!e.id){var par=e.parentElement,i=0;for(var c=par.firstElementChild;c&&c!==e;c=c.nextElementSibling)if(!skipEl(c))i++;p.unshift(i);e=par;}
    return {id:e&&e!==main?e.id:"",p:p};
  }
  function resolve(a){
    var e=a&&a.id?document.getElementById(a.id):main;if(!e||!main.contains(e))e=main;
    (a&&a.p||[]).forEach(function(i){
      if(!e)return;var k=-1,c=e.firstElementChild;
      for(;c;c=c.nextElementSibling){if(skipEl(c))continue;k++;if(k===i)break;}
      if(c)e=c;
    });
    return e||main;
  }
  function origin(it){
    if(!it._el||!it._el.isConnected)it._el=resolve(it.a);
    var r=it._el.getBoundingClientRect();
    if(!r.width&&!r.height&&it._el!==main)return null;
    return {x:r.left+scrollX,y:r.top+scrollY};
  }
  function pin(px,py){var el=anchorAt(px,py),r=el.getBoundingClientRect();return {el:el,a:pathOf(el),x:r.left+scrollX,y:r.top+scrollY};}

  /* ================================================================ drawing layer */
  var NS="http://www.w3.org/2000/svg";
  function sv(tag,attrs){var e=document.createElementNS(NS,tag);for(var k in attrs)e.setAttribute(k,attrs[k]);return e;}
  function el(tag,cls,html){var e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e;}
  var layer=el("div","ann-layer ann-ui"),svg=sv("svg",{"class":"ann-svg",width:"1",height:"1","aria-hidden":"true"}),live=sv("g",{});
  svg.appendChild(live);layer.appendChild(svg);
  function smooth(pts){
    if(!pts.length)return "";
    if(pts.length<3)return "M"+pts.map(function(p){return p[0].toFixed(1)+" "+p[1].toFixed(1);}).join(" L");
    var d="M"+pts[0][0].toFixed(1)+" "+pts[0][1].toFixed(1);
    for(var i=1;i<pts.length-1;i++){var mx=(pts[i][0]+pts[i+1][0])/2,my=(pts[i][1]+pts[i+1][1])/2;d+=" Q"+pts[i][0].toFixed(1)+" "+pts[i][1].toFixed(1)+" "+mx.toFixed(1)+" "+my.toFixed(1);}
    var l=pts[pts.length-1];return d+" L"+l[0].toFixed(1)+" "+l[1].toFixed(1);
  }
  function shape(it){
    var c=inkColor(it.c),w=it.w||4,g=sv("g",{"class":"ann-ink","data-id":it.id||""});
    var base={fill:"none",stroke:c,"stroke-width":w,"stroke-linecap":"round","stroke-linejoin":"round"};
    if(it.k==="pen"||it.k==="marker"){
      var p=sv("path",Object.assign({},base,{d:smooth(it.pts)}));
      if(it.k==="marker"){p.setAttribute("stroke-width",w*3.2);p.setAttribute("stroke-opacity",".38");p.setAttribute("stroke-linecap","square");}
      g.appendChild(p);
    }else if(it.k==="line"||it.k==="arrow"){
      g.appendChild(sv("line",Object.assign({},base,{x1:it.x1,y1:it.y1,x2:it.x2,y2:it.y2})));
      if(it.k==="arrow"){
        var ang=Math.atan2(it.y2-it.y1,it.x2-it.x1),L=Math.max(12,w*4),t=0.5;
        var h1=[it.x2-L*Math.cos(ang-t),it.y2-L*Math.sin(ang-t)],h2=[it.x2-L*Math.cos(ang+t),it.y2-L*Math.sin(ang+t)];
        g.appendChild(sv("path",Object.assign({},base,{d:"M"+h1.join(" ")+" L"+it.x2+" "+it.y2+" L"+h2.join(" ")})));
      }
    }else if(it.k==="rect"){
      g.appendChild(sv("rect",Object.assign({},base,{x:Math.min(it.x1,it.x2),y:Math.min(it.y1,it.y2),width:Math.abs(it.x2-it.x1),height:Math.abs(it.y2-it.y1),rx:3})));
    }else if(it.k==="ellipse"){
      g.appendChild(sv("ellipse",Object.assign({},base,{cx:(it.x1+it.x2)/2,cy:(it.y1+it.y2)/2,rx:Math.abs(it.x2-it.x1)/2,ry:Math.abs(it.y2-it.y1)/2})));
    }
    return g;
  }
  function drawInk(it){var g=shape(it);it._g=g;svg.insertBefore(g,live);}
  /* sticky notes and text labels */
  var ICON={
    select:'<path d="M6 3l12 9-5.5 1.2L15 19l-2.4 1.2-2.6-5.6L6 18z"/>',
    highlight:'<path d="M14.5 4.5l5 5L11 18H6v-5z"/><path d="M4 21h16" stroke-width="3" stroke="var(--ann-cur,currentColor)"/>',
    pen:'<path d="M4 20l1.2-4.8L16 4.4a2 2 0 0 1 2.8 0l.8.8a2 2 0 0 1 0 2.8L8.8 18.8z"/><path d="M14 6.5l3.5 3.5"/>',
    marker:'<path d="M8 15l-3 3v2h5l3-3"/><path d="M8 15l8.5-8.5a2 2 0 0 1 2.8 0l.2.2a2 2 0 0 1 0 2.8L11 18z"/>',
    line:'<path d="M5 19L19 5"/>',
    arrow:'<path d="M5 19L19 5M10 5h9v9"/>',
    rect:'<rect x="3.5" y="6" width="17" height="12" rx="1.5"/>',
    ellipse:'<ellipse cx="12" cy="12" rx="9" ry="6.5"/>',
    text:'<path d="M5 7V4.5h14V7M12 4.5v15M9 19.5h6"/>',
    note:'<path d="M5 4h14v10l-6 6H5z"/><path d="M13 20v-6h6"/>',
    eraser:'<path d="M8 20h12"/><path d="M4.6 15.4l9.2-9.2a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L11.5 18.5 7.5 19z"/><path d="M9 10.8l5.2 5.2"/>',
    undo:'<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    redo:'<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
    eye:'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    music:'<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
    grip:'<path d="M8 9h.01M12 9h.01M16 9h.01M8 14h.01M12 14h.01M16 14h.01" stroke-width="2.8"/>',
    timer:'<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 2M9.5 3h5M12 3v3"/>',
    eyeoff:'<path d="M2 12s3.6-7 10-7c2 0 3.7.7 5.1 1.6M22 12s-3.6 7-10 7c-2 0-3.7-.7-5.1-1.6"/><path d="M4 4l16 16"/>',
    list:'<path d="M9 6h12M9 12h12M9 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01" stroke-width="3"/>',
    close:'<path d="M6 6l12 12M18 6L6 18"/>',
    copy:'<rect x="9" y="9" width="11" height="11" rx="1.5"/><path d="M5 15V5.5A1.5 1.5 0 0 1 6.5 4H15"/>',
    trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    ul:'<path d="M7 4v7a5 5 0 0 0 10 0V4M5 20h14"/>',
    st:'<path d="M4 12h16"/><path d="M16.5 7.5C16 5.8 14.3 5 12 5c-2.5 0-4 1.2-4 3 0 1.5 1 2.4 3 3M8 16.5c.5 1.6 2 2.5 4 2.5 2.6 0 4.2-1.2 4.2-3 0-.9-.3-1.6-.9-2.2"/>',
    hl:'<rect x="4" y="7" width="16" height="10" rx="1.5" fill="currentColor" fill-opacity=".3"/><path d="M8 14l2.5-5h1L14 14M8.8 12.5h4.4"/>',
    comment:'<path d="M4 5h16v11H9.5L5 20v-4H4z"/><path d="M8 9.5h8M8 12.5h5"/>',
    pin:'<path d="M12 21s-6-5.4-6-10a6 6 0 0 1 12 0c0 4.6-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>',
    min:'<path d="M6 12h12"/>',
    dup:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    grip:'<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" stroke-width="3"/>',
    annot:'<path d="M4 20l1.2-4.8L15 5.4a2 2 0 0 1 2.8 0l.8.8a2 2 0 0 1 0 2.8L8.8 18.8z"/><path d="M13 20h7"/>'
  };
  function ico(n){return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+ICON[n]+'</svg>';}
  var MAC=/Mac|iPhone|iPad/.test(navigator.platform||navigator.userAgent||"");
  var MOD=MAC?"\u2318":"Ctrl",SHIFT=MAC?"\u21e7":"Shift";
  /* name for screen readers and the tooltip, a one-line hint, and the key(s) as "A" or ["Ctrl","Z"] */
  function tip(b,label,sub,key){
    b.setAttribute("aria-label",label);b.removeAttribute("title");
    b.dataset.tip=label;
    if(sub)b.dataset.tipSub=sub;else delete b.dataset.tipSub;
    if(key)b.dataset.tipKey=[].concat(key).join("\u0001");else delete b.dataset.tipKey;
    if(tipFor===b)showTip(b,true);
    return b;
  }
  function btn(cls,icon,label,sub,key){var b=el("button",cls,ico(icon));b.type="button";return tip(b,label,sub,key);}
  function nextHl(id){for(var i=0;i<HL.length;i++)if(HL[i].id===id)return HL[(i+1)%HL.length];return HL[0];}

  /* one tooltip for every control: the name, a short hint and the shortcut keys */
  var tipEl=el("div","ann-tip ann-ui"),tipFor=null,tipT=0,tipLast=0;
  tipEl.setAttribute("role","tooltip");tipEl.hidden=true;
  function showTip(b,now){
    clearTimeout(tipT);tipT=0;
    if(!b||!b.isConnected||!b.dataset.tip){hideTip();return;}
    var go=function(){
      tipT=0;if(!b.isConnected)return;
      tipFor=b;tipEl.innerHTML="";
      var head=el("div","ann-tip-head"),name=el("b");name.textContent=b.dataset.tip;head.appendChild(name);
      if(b.dataset.tipKey){var keys=el("span","ann-tip-keys");b.dataset.tipKey.split("\u0001").forEach(function(k){var kb=el("kbd");kb.textContent=k;keys.appendChild(kb);});head.appendChild(keys);}
      tipEl.appendChild(head);
      if(b.dataset.tipSub){var s=el("span","ann-tip-sub");s.textContent=b.dataset.tipSub;tipEl.appendChild(s);}
      tipEl.hidden=false;placeTip(b);
    };
    /* the first one waits a moment; moving along the toolbar after that is instant */
    if(now||!tipEl.hidden||Date.now()-tipLast<700)go();else tipT=setTimeout(go,320);
  }
  function hideTip(){
    clearTimeout(tipT);tipT=0;
    if(tipFor){tipLast=Date.now();tipFor=null;}
    tipEl.hidden=true;
  }
  function placeTip(b){
    var r=b.getBoundingClientRect(),w=tipEl.offsetWidth,h=tipEl.offsetHeight,vw=document.documentElement.clientWidth,vh=innerHeight,side,x,y;
    var ds=b.closest(".ann-dock")?dock.dataset.side:"";if(ds==="right"){side="left";x=r.left-w-12;y=r.top+r.height/2-h/2;}
    else if(ds==="left"){side="right";x=r.right+12;y=r.top+r.height/2-h/2;}
    else if(ds==="top"){side="bottom";x=r.left+r.width/2-w/2;y=r.bottom+10;}
    else{side="top";x=r.left+r.width/2-w/2;y=r.top-h-10;if(y<8){side="bottom";y=r.bottom+10;}}
    x=Math.max(8,Math.min(vw-w-8,x));y=Math.max(8,Math.min(vh-h-8,y));
    tipEl.dataset.side=side;tipEl.style.left=x+"px";tipEl.style.top=y+"px";
    if(side==="left"||side==="right")tipEl.style.setProperty("--ay",Math.max(10,Math.min(h-10,r.top+r.height/2-y))+"px");
    else tipEl.style.setProperty("--ax",Math.max(10,Math.min(w-10,r.left+r.width/2-x))+"px");
  }
  function tipTarget(node){
    var b=node&&node.closest?node.closest("[data-tip]"):null;if(!b)return null;
    if(b.matches("mark.ann-hl"))return document.documentElement.classList.contains("ann-off")?null:b;
    return b.closest(".ann-ui")?b:null;
  }
  document.addEventListener("pointerover",function(e){
    if(e.pointerType==="touch")return;
    var b=tipTarget(e.target);
    if(b===tipFor&&b)return;
    if(b)showTip(b);else if(tipFor||tipT)hideTip();
  },true);
  document.addEventListener("pointerleave",function(){hideTip();});
  document.addEventListener("focusin",function(e){var b=tipTarget(e.target);if(b&&b.matches(":focus-visible"))showTip(b,true);});
  document.addEventListener("focusout",function(){if(tipFor&&!tipFor.matches(":hover"))hideTip();});
  document.addEventListener("pointerdown",hideTip,true);
  document.addEventListener("keydown",function(e){if(e.key==="Escape"&&tipFor)hideTip();},true);
  addEventListener("scroll",function(){if(tipFor||tipT)hideTip();},{passive:true,capture:true});

  function drawNote(n){
    var box;
    if(n.k==="text"){
      box=el("div","ann-text");
      var tb=el("div","ann-text-bar"),drag=btn("ann-mini ann-drag","grip","Move","Drag to put the label somewhere else"),del=btn("ann-mini","trash","Delete label");
      tb.appendChild(drag);tb.appendChild(del);
      var body=el("div","ann-text-body");body.setAttribute("contenteditable","true");body.setAttribute("role","textbox");body.setAttribute("aria-label","Text label");body.textContent=n.text||"";
      box.appendChild(tb);box.appendChild(body);
      box.style.color=inkColor(n.c);box.style.fontSize=(n.fs||18)+"px";
      body.addEventListener("input",function(){edit(n,function(){n.text=body.innerText.replace(/\n$/,"");});});
      body.addEventListener("blur",function(){n._snap=false;if(!(n.text||"").trim()){D.notes=D.notes.filter(function(x){return x!==n;});box.remove();save();paintPanel();}});
      body.addEventListener("paste",function(e){e.preventDefault();var t=(e.clipboardData||window.clipboardData).getData("text");document.execCommand("insertText",false,t);});
      del.addEventListener("click",function(){removeNote(n);});
      dragBy(drag,box,n);n._focus=body;
    }else{
      box=el("div","ann-note");box.dataset.c=n.c||"yellow";if(n.min)box.classList.add("ann-min");
      var bar=el("div","ann-note-bar"),grip=el("span","ann-drag ann-note-grip",ico("grip"));tip(grip,"Move","Drag the bar to put the note somewhere else");
      var col=btn("ann-mini ann-dot","pin","Colour","Next: "+nextHl(n.c).n),mn=btn("ann-mini","min",n.min?"Unfold":"Fold",n.min?"Show the note again":"Shrink it to its bar"),rm=btn("ann-mini","trash","Delete note","Undo brings it back");
      [grip,col,mn,rm].forEach(function(x){bar.appendChild(x);});
      var ta=el("textarea","ann-note-text");ta.value=n.text||"";ta.placeholder="Write a note…";ta.setAttribute("aria-label","Sticky note");ta.rows=3;
      if(n.w)box.style.width=n.w+"px";if(n.h)ta.style.height=n.h+"px";
      box.appendChild(bar);box.appendChild(ta);
      ta.addEventListener("input",function(){edit(n,function(){n.text=ta.value;});});
      ta.addEventListener("blur",function(){n._snap=false;setTimeout(function(){if(!ta.value.trim()&&document.activeElement!==ta&&!box.matches(":hover")&&D.notes.indexOf(n)>=0){D.notes=D.notes.filter(function(x){return x!==n;});box.remove();save();paintPanel();}},200);});
      col.addEventListener("click",function(){snap();var i=0;for(;i<HL.length;i++)if(HL[i].id===n.c)break;n.c=HL[(i+1)%HL.length].id;box.dataset.c=n.c;tip(col,"Colour","Next: "+nextHl(n.c).n);save();paintPanel();});
      mn.addEventListener("click",function(){snap();n.min=!n.min;box.classList.toggle("ann-min",n.min);tip(mn,n.min?"Unfold":"Fold",n.min?"Show the note again":"Shrink it to its bar");save();});
      rm.addEventListener("click",function(){removeNote(n);});
      if(window.ResizeObserver)new ResizeObserver(function(){if(!box.isConnected||n.min)return;var w=Math.round(box.offsetWidth),h=Math.round(ta.offsetHeight);if(w&&h&&(Math.abs(w-(n.w||0))>2||Math.abs(h-(n.h||0))>2)){n.w=w;n.h=h;save();}}).observe(ta);
      dragBy(grip,box,n);n._focus=ta;
    }
    box.classList.add("ann-ui");box.dataset.id=n.id;n._box=box;layer.appendChild(box);
  }
  function edit(n,fn){if(!n._snap){snap();n._snap=true;}fn();save();paintPanelSoon();}
  function removeNote(n){snap();D.notes=D.notes.filter(function(x){return x!==n;});if(n._box)n._box.remove();save();paintPanel();}
  function dragBy(handle,box,n){
    handle.addEventListener("pointerdown",function(e){
      if(e.button!==0)return;e.preventDefault();
      var sx=e.pageX,sy=e.pageY,l=parseFloat(box.style.left)||0,t=parseFloat(box.style.top)||0,moved=false;
      try{handle.setPointerCapture(e.pointerId);}catch(x){}
      function mv(ev){var dx=ev.pageX-sx,dy=ev.pageY-sy;if(!moved&&Math.abs(dx)+Math.abs(dy)<3)return;moved=true;box.style.left=(l+dx)+"px";box.style.top=(t+dy)+"px";}
      function up(ev){
        handle.removeEventListener("pointermove",mv);handle.removeEventListener("pointerup",up);handle.removeEventListener("pointercancel",up);
        if(!moved)return;
        var nx=l+ev.pageX-sx,ny=t+ev.pageY-sy;
        box.style.visibility="hidden";var p=pin(nx+4,ny+4);box.style.visibility="";
        snap();n.a=p.a;n._el=p.el;n.x=nx-p.x;n.y=ny-p.y;save();relayout();if(picked)placePick();
      }
      handle.addEventListener("pointermove",mv);handle.addEventListener("pointerup",up);handle.addEventListener("pointercancel",up);
    });
  }

  var relT=0;
  function relayout(){
    relT=0;
    D.ink.forEach(function(it){if(!it._g)return;var o=origin(it);if(!o){it._g.style.display="none";return;}it._g.style.display="";it._g.setAttribute("transform","translate("+o.x.toFixed(1)+" "+o.y.toFixed(1)+")");});
    D.notes.forEach(function(n){if(!n._box)return;var o=origin(n);if(!o){n._box.style.display="none";return;}n._box.style.display="";n._box.style.left=(o.x+n.x)+"px";n._box.style.top=(o.y+n.y)+"px";});
  }
  function relayoutSoon(){if(!relT)relT=requestAnimationFrame(relayout);}

  function renderAll(){
    if(typeof unpick==="function")unpick();
    applyHighlights();
    [].slice.call(svg.querySelectorAll(".ann-ink")).forEach(function(g){g.remove();});
    [].slice.call(layer.querySelectorAll(".ann-note,.ann-text")).forEach(function(b){b.remove();});
    D.notes=D.notes.filter(function(n){return n.k!=="text"||(n.text||"").trim();});
    D.ink.forEach(drawInk);D.notes.forEach(drawNote);
    relayout();paintPanel();closePops();
  }

  /* ================================================================ drawing with the pointer */
  var DRAW={pen:1,marker:1,line:1,arrow:1,rect:1,ellipse:1,eraser:1,text:1,note:1};
  var cap=el("div","ann-capture ann-ui");cap.hidden=true;
  var cur=null;
  cap.addEventListener("pointerdown",function(e){
    if(e.button!==0&&e.pointerType==="mouse")return;
    e.preventDefault();closePops();
    var t=U.tool,px=e.pageX,py=e.pageY;
    if(t==="text"||t==="note"){
      cap.hidden=true;var p=pin(px,py);cap.hidden=false;
      var n=t==="note"?{id:uid(),k:"note",a:p.a,x:px-p.x,y:py-p.y,c:U.hl,text:"",w:220,t:Date.now()}:{id:uid(),k:"text",a:p.a,x:px-p.x,y:py-p.y-SIZES[U.size].fs*0.8,c:U.ink,fs:SIZES[U.size].fs,text:"",t:Date.now()};
      snap();D.notes.push(n);n._el=p.el;drawNote(n);relayout();save();paintPanel();
      setTool("select");n._snap=true;if(n._focus)n._focus.focus({preventScroll:true});
      return;
    }
    try{cap.setPointerCapture(e.pointerId);}catch(x){}
    if(t==="eraser"){cur={k:"eraser",hit:false};erase(px,py);return;}
    cap.hidden=true;var pp=pin(px,py);cap.hidden=false;
    cur={k:t,p:pp,pts:[[px,py]],x1:px,y1:py,x2:px,y2:py,c:U.ink,w:SIZES[U.size].w};
    live.innerHTML="";live.appendChild(shape(cur));
  });
  cap.addEventListener("pointermove",function(e){
    if(!cur)return;
    var evs=e.getCoalescedEvents?e.getCoalescedEvents():[e];if(!evs.length)evs=[e];
    if(cur.k==="eraser"){evs.forEach(function(v){erase(v.pageX,v.pageY);});return;}
    if(cur.k==="pen"||cur.k==="marker"){
      evs.forEach(function(v){var l=cur.pts[cur.pts.length-1];if(Math.abs(v.pageX-l[0])+Math.abs(v.pageY-l[1])>=1.5)cur.pts.push([v.pageX,v.pageY]);});
    }else{
      var x=e.pageX,y=e.pageY;
      if(e.shiftKey){
        if(cur.k==="line"||cur.k==="arrow"){var dx=x-cur.x1,dy=y-cur.y1,a=Math.round(Math.atan2(dy,dx)/(Math.PI/4))*(Math.PI/4),r=Math.hypot(dx,dy);x=cur.x1+r*Math.cos(a);y=cur.y1+r*Math.sin(a);}
        else{var s=Math.max(Math.abs(x-cur.x1),Math.abs(y-cur.y1));x=cur.x1+s*Math.sign(x-cur.x1||1);y=cur.y1+s*Math.sign(y-cur.y1||1);}
      }
      cur.x2=x;cur.y2=y;
    }
    live.innerHTML="";live.appendChild(shape(cur));
  });
  function endDraw(){
    if(!cur)return;var c=cur;cur=null;live.innerHTML="";
    if(c.k==="eraser"){if(c.hit)save(),paintPanel();return;}
    var ox=c.p.x,oy=c.p.y,it={id:uid(),k:c.k,c:c.c,w:c.w,a:c.p.a,t:Date.now()};
    if(c.k==="pen"||c.k==="marker"){
      if(c.pts.length===1)c.pts.push([c.pts[0][0]+0.5,c.pts[0][1]+0.5]);
      it.pts=c.pts.map(function(p){return [Math.round((p[0]-ox)*10)/10,Math.round((p[1]-oy)*10)/10];});
    }else{
      if(Math.hypot(c.x2-c.x1,c.y2-c.y1)<4)return;
      it.x1=Math.round(c.x1-ox);it.y1=Math.round(c.y1-oy);it.x2=Math.round(c.x2-ox);it.y2=Math.round(c.y2-oy);
    }
    snap();D.ink.push(it);it._el=c.p.el;drawInk(it);relayout();save();paintPanel();
  }
  cap.addEventListener("pointerup",endDraw);cap.addEventListener("pointercancel",endDraw);
  function segDist(px,py,a,b){var dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,((px-a[0])*dx+(py-a[1])*dy)/l)):0;return Math.hypot(px-(a[0]+t*dx),py-(a[1]+t*dy));}
  function near(it,px,py){
    var o=origin(it);if(!o)return false;
    var x=px-o.x,y=py-o.y,tol=Math.max(9,(it.k==="marker"?it.w*3.2:it.w)/2+6);
    if(it.pts){if(it.pts.length===1)return Math.hypot(x-it.pts[0][0],y-it.pts[0][1])<tol;for(var i=1;i<it.pts.length;i++)if(segDist(x,y,it.pts[i-1],it.pts[i])<tol)return true;return false;}
    var a=[it.x1,it.y1],b=[it.x2,it.y2];
    if(it.k==="line"||it.k==="arrow")return segDist(x,y,a,b)<tol;
    if(it.k==="rect"){var c1=[it.x1,it.y2],c2=[it.x2,it.y1];return segDist(x,y,a,c1)<tol||segDist(x,y,c1,b)<tol||segDist(x,y,b,c2)<tol||segDist(x,y,c2,a)<tol;}
    if(it.k==="ellipse"){var cx=(it.x1+it.x2)/2,cy=(it.y1+it.y2)/2,rx=Math.abs(it.x2-it.x1)/2||1,ry=Math.abs(it.y2-it.y1)/2||1,v=Math.hypot((x-cx)/rx,(y-cy)/ry);return Math.abs(v-1)*Math.min(rx,ry)<tol;}
    return false;
  }
  function erase(px,py){
    var hit=D.ink.filter(function(it){return near(it,px,py);});
    if(!hit.length)return;
    if(!cur.hit){snap();cur.hit=true;}
    D.ink=D.ink.filter(function(it){return hit.indexOf(it)<0;});
    hit.forEach(function(it){if(it._g)it._g.remove();});
  }

  /* ================================================================ select tool: pick, drag and delete drawings, labels and notes */
  var picked=null,pickBar=el("div","ann-pick ann-ui");pickBar.hidden=true;
  var pickDel=btn("ann-ib","trash","Delete","",["Del"]),pickDup=btn("ann-ib","dup","Duplicate","",["Ctrl","D"]);
  pickBar.appendChild(pickDup);pickBar.appendChild(pickDel);
  pickDel.addEventListener("click",function(){delPicked();});
  pickDup.addEventListener("click",function(){dupPicked();});
  pickBar.addEventListener("pointerdown",function(e){e.preventDefault();e.stopPropagation();});
  function selecting(){return U.open&&U.tool==="select"&&!U.off;}
  function inkAt(px,py){for(var i=D.ink.length-1;i>=0;i--)if(D.ink[i]._g&&D.ink[i]._g.style.display!=="none"&&near(D.ink[i],px,py))return D.ink[i];return null;}
  function unpick(){
    if(!picked)return;
    if(picked._g){var b=picked._g.querySelector(".ann-selbox");if(b)b.remove();}
    if(picked._box)picked._box.classList.remove("ann-picked");
    picked=null;pickBar.hidden=true;
  }
  function pick(it){
    if(picked===it){placePick();return;}
    unpick();picked=it;
    if(it._g){var bb=it._g.getBBox(),pad=6+(it.k==="marker"?it.w*1.6:it.w/2);it._g.insertBefore(sv("rect",{"class":"ann-selbox",x:bb.x-pad,y:bb.y-pad,width:bb.width+pad*2,height:bb.height+pad*2,rx:4}),it._g.firstChild);}
    if(it._box)it._box.classList.add("ann-picked");
    placePick();
  }
  function placePick(){
    if(!picked)return;var t=picked._g?(picked._g.querySelector(".ann-selbox")||picked._g):picked._box;if(!t||!t.isConnected){unpick();return;}
    var r=t.getBoundingClientRect();pickBar.hidden=false;
    var w=pickBar.offsetWidth,h=pickBar.offsetHeight,y=r.top-h-8;if(y<8)y=r.bottom+8;
    pickBar.style.left=Math.max(8,Math.min(r.left+r.width/2-w/2,innerWidth-w-8))+"px";pickBar.style.top=y+"px";
  }
  addEventListener("scroll",function(){if(picked)placePick();},{passive:true,capture:true});
  function delPicked(){
    var it=picked;if(!it)return;unpick();
    if(it._box){removeNote(it);return;}
    snap();D.ink=D.ink.filter(function(x){return x!==it;});if(it._g)it._g.remove();save();paintPanel();
  }
  function shiftItem(it,dx,dy){
    if(it.pts)it.pts=it.pts.map(function(p){return [Math.round((p[0]+dx)*10)/10,Math.round((p[1]+dy)*10)/10];});
    else if(it.x1!=null){it.x1+=dx;it.y1+=dy;it.x2+=dx;it.y2+=dy;}
    else{it.x+=dx;it.y+=dy;}
  }
  function dupPicked(){
    var it=picked;if(!it)return;
    var c=JSON.parse(JSON.stringify(it,strip));c.id=uid();c.t=Date.now();c._el=it._el;shiftItem(c,18,18);
    snap();unpick();
    if(it._box){D.notes.push(c);drawNote(c);}else{D.ink.push(c);drawInk(c);}
    relayout();save();paintPanel();pick(c);
  }
  function nudge(dx,dy){
    var it=picked;if(!it)return;
    if(!it._nudge){snap();it._nudge=1;}clearTimeout(it._nt);it._nt=setTimeout(function(){it._nudge=0;},800);
    shiftItem(it,dx,dy);if(it._g){it._g.remove();drawInk(it);var p=it;picked=null;pick(p);}relayout();placePick();save();
  }
  /* drag a drawing, or a label or note by its body (a plain click on a label still puts the caret in it) */
  function dragItem(e,it,onClick){
    var sx=e.pageX,sy=e.pageY,moved=false,o=origin(it),bx=it._box?parseFloat(it._box.style.left)||0:0,by=it._box?parseFloat(it._box.style.top)||0:0;
    var tgt=e.target;try{tgt.setPointerCapture(e.pointerId);}catch(x){}
    document.documentElement.classList.add("ann-dragging");
    function mv(ev){
      var dx=ev.pageX-sx,dy=ev.pageY-sy;if(!moved&&Math.abs(dx)+Math.abs(dy)<4)return;
      if(!moved){moved=true;pickBar.hidden=true;}
      if(it._g&&o)it._g.setAttribute("transform","translate("+(o.x+dx).toFixed(1)+" "+(o.y+dy).toFixed(1)+")");
      if(it._box){it._box.style.left=(bx+dx)+"px";it._box.style.top=(by+dy)+"px";}
    }
    function up(ev){
      document.removeEventListener("pointermove",mv,true);document.removeEventListener("pointerup",up,true);document.removeEventListener("pointercancel",up,true);
      document.documentElement.classList.remove("ann-dragging");
      if(!moved){if(onClick)onClick(ev);else pick(it);return;}
      var dx=ev.pageX-sx,dy=ev.pageY-sy;snap();
      if(it._box){
        var nx=bx+dx,ny=by+dy;it._box.style.visibility="hidden";var p=pin(nx+4,ny+4);it._box.style.visibility="";
        it.a=p.a;it._el=p.el;it.x=nx-p.x;it.y=ny-p.y;
      }else shiftItem(it,dx,dy);
      if(it._g){it._g.remove();drawInk(it);}
      save();relayout();picked=null;pick(it);
    }
    document.addEventListener("pointermove",mv,true);document.addEventListener("pointerup",up,true);document.addEventListener("pointercancel",up,true);
  }
  function caretAt(x,y){
    var r=null;
    if(document.caretRangeFromPoint)r=document.caretRangeFromPoint(x,y);
    else if(document.caretPositionFromPoint){var cp=document.caretPositionFromPoint(x,y);if(cp){r=document.createRange();r.setStart(cp.offsetNode,cp.offset);}}
    if(r){var s2=getSelection();s2.removeAllRanges();s2.addRange(r);}
  }
  document.addEventListener("pointerdown",function(e){
    if(e.button!==0||!selecting())return;
    if(e.target.closest(".ann-pick"))return;
    var box=e.target.closest(".ann-text,.ann-note");
    if(box&&layer.contains(box)){
      var n=null;for(var i=0;i<D.notes.length;i++)if(D.notes[i]._box===box)n=D.notes[i];if(!n)return;
      if(e.target.closest("button,.ann-drag"))return pick(n);
      if(n.k==="text"){
        var body=n._focus;if(document.activeElement===body)return; /* editing: select text as normal */
        e.preventDefault();pick(n);
        dragItem(e,n,function(ev){unpick();body.focus({preventScroll:true});caretAt(ev.clientX,ev.clientY);});
        return;
      }
      if(!e.target.closest("textarea"))pick(n);
      if(e.target.closest(".ann-note-bar")&&!e.target.closest("button")){e.preventDefault();dragItem(e,n);}
      else if(e.target.closest("textarea"))unpick();
      return;
    }
    if(e.target.closest(".ann-ui,.tts-ui,input,textarea,select,[contenteditable]"))return;
    var it=inkAt(e.pageX,e.pageY);
    if(it){e.preventDefault();try{getSelection().removeAllRanges();}catch(x){}pick(it);dragItem(e,it);return;}
    unpick();
  },true);
  document.addEventListener("pointermove",function(e){
    if(e.buttons||!selecting()||e.pointerType!=="mouse")return;
    if(e.target.closest(".ann-ui,.tts-ui"))return;
    var hit=!!inkAt(e.pageX,e.pageY);document.documentElement.classList.toggle("ann-over-ink",hit);
  },{passive:true});

  /* ================================================================ selection toolbar and highlight popover */
  var pop=el("div","ann-pop ann-ui");pop.hidden=true;pop.setAttribute("role","toolbar");
  var selRange=null,selT=0,popFor=null;
  function closePops(){pop.hidden=true;popFor=null;pop.dataset.kind="";if(flyout)flyout.hidden=true;}
  function placePop(rect){
    pop.hidden=false;
    var w=pop.offsetWidth,h=pop.offsetHeight,vw=document.documentElement.clientWidth;
    var x=Math.max(8,Math.min(vw-w-8,rect.left+rect.width/2-w/2)),y=rect.bottom+10;
    if(y+h>innerHeight-8)y=Math.max(8,rect.top-h-10);
    pop.style.left=(x+scrollX)+"px";pop.style.top=(y+scrollY)+"px";
  }
  function swatches(box,current,onPick,label){
    HL.forEach(function(c){
      var b=el("button","ann-sw"+(c.id===current?" on":""));b.type="button";b.style.setProperty("--sw",c.v);tip(b,typeof label==="function"?label(c):c.n);
      b.addEventListener("click",function(){onPick(c.id);});box.appendChild(b);
    });
  }
  function showSelPop(range){
    pop.innerHTML="";pop.dataset.kind="sel";popFor=null;
    var row=el("div","ann-pop-row");
    swatches(row,null,function(c){var h=addHighlight(selRange,c,U.style==="hl"?"hl":U.style);if(h){U.hl=c;saveU();paintDock();}clearSel();},function(c){return "Highlight "+c.n.toLowerCase();});
    row.appendChild(el("span","ann-sep"));
    var ul=btn("ann-ib","ul","Underline","In your highlight colour"),st=btn("ann-ib","st","Strike through","For things you've ruled out"),nb=btn("ann-ib","comment","Add a note","Highlights it and opens a note"),cp=btn("ann-ib","copy","Copy","Copies the selected text");
    ul.addEventListener("click",function(){addHighlight(selRange,U.hl,"ul");clearSel();});
    st.addEventListener("click",function(){addHighlight(selRange,U.hl,"st");clearSel();});
    nb.addEventListener("click",function(){var h=addHighlight(selRange,U.hl,"hl");clearSel();if(h)openMarkPop(h,true);});
    cp.addEventListener("click",function(){copyText(selRange.toString().replace(/\s+/g," ").trim());clearSel();});
    [ul,st,nb,cp].forEach(function(b){row.appendChild(b);});
    pop.appendChild(row);
    var rs=range.getClientRects(),last=rs.length?rs[rs.length-1]:range.getBoundingClientRect();
    placePop(last);
  }
  function clearSel(){try{getSelection().removeAllRanges();}catch(e){}selRange=null;closePops();}
  function openMarkPop(h,focusNote){
    var ms=marksOf(h.id);if(!ms.length)return;
    pop.innerHTML="";pop.dataset.kind="mark";popFor=h;
    var row=el("div","ann-pop-row");
    swatches(row,h.c,function(c){snap();h.c=c;paintMarks(h);save();paintPanel();openMarkPop(h);},function(c){return c.id===h.c?c.n+" (now)":"Change to "+c.n.toLowerCase();});
    row.appendChild(el("span","ann-sep"));
    STYLES.forEach(function(s){var b=btn("ann-ib"+((h.st||"hl")===s.id?" on":""),s.id,s.n,(h.st||"hl")===s.id?"The style now":"Show it as "+s.n.toLowerCase());b.setAttribute("aria-pressed",(h.st||"hl")===s.id?"true":"false");b.addEventListener("click",function(){snap();h.st=s.id;paintMarks(h);save();openMarkPop(h);});row.appendChild(b);});
    row.appendChild(el("span","ann-sep"));
    var cp=btn("ann-ib","copy","Copy","Copies the text and its note"),del=btn("ann-ib","trash","Remove highlight","Undo brings it back",[MOD,"Z"]);
    cp.addEventListener("click",function(){copyText(h.q+(h.note?"\n\nNote: "+h.note:""));});
    del.addEventListener("click",function(){removeHighlight(h);closePops();});
    row.appendChild(cp);row.appendChild(del);
    var ta=el("textarea","ann-pop-note");ta.rows=2;ta.placeholder="Add a note to this highlight…";ta.value=h.note||"";ta.setAttribute("aria-label","Note for this highlight");
    ta.addEventListener("input",function(){edit(h,function(){h.note=ta.value;paintMarks(h);});});
    ta.addEventListener("blur",function(){h._snap=false;});
    ta.addEventListener("keydown",function(e){if(e.key==="Escape"){e.stopPropagation();closePops();}});
    pop.appendChild(row);pop.appendChild(ta);
    placePop(ms[ms.length-1].getBoundingClientRect());
    if(focusNote)ta.focus({preventScroll:true});
  }
  pop.addEventListener("pointerdown",function(e){if(!e.target.closest("textarea"))e.preventDefault();});
  pop.addEventListener("mousedown",function(e){if(!e.target.closest("textarea"))e.preventDefault();});
  function inMainSel(){
    var s=window.getSelection&&getSelection();if(!s||s.isCollapsed||!s.rangeCount)return null;
    var r=s.getRangeAt(0),n=r.commonAncestorContainer;if(n.nodeType!==1)n=n.parentNode;
    if(!n||!main.contains(n)||n.closest("input,textarea,select,[contenteditable],.ann-ui,.tts-ui"))return null;
    if(!r.toString().trim())return null;
    return r;
  }
  document.addEventListener("selectionchange",function(){
    clearTimeout(selT);
    selT=setTimeout(function(){
      var r=inMainSel();
      if(!r){if(pop.dataset.kind==="sel")closePops();return;}
      if(U.tool==="highlight"&&U.open&&!U.off)return; /* the pen applies it on release */
      if(U.off)return;
      selRange=r.cloneRange();showSelPop(selRange);
    },180);
  });
  document.addEventListener("pointerup",function(){
    if(!(U.open&&U.tool==="highlight"&&!U.off))return;
    setTimeout(function(){var r=inMainSel();if(r){addHighlight(r.cloneRange(),U.hl,U.style);clearSel();}},10);
  });
  main.addEventListener("click",function(e){
    var m=e.target.closest&&e.target.closest("mark.ann-hl");
    if(!m||e.target.closest("a")||U.off)return;
    var s=getSelection();if(s&&!s.isCollapsed)return;
    var h=D.hl.filter(function(x){return x.id===m.dataset.ann;})[0];if(!h)return;
    e.preventDefault();openMarkPop(h);
  });
  document.addEventListener("pointerdown",function(e){if(!pop.hidden&&!e.target.closest(".ann-pop,mark.ann-hl"))closePops();if(flyout&&!flyout.hidden&&!e.target.closest(".ann-fly,.ann-style"))flyout.hidden=true;},true);
  function copyText(t){
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(function(){toast("Copied.");},function(){toast("Copy was blocked by the browser.");});
  }

  /* ================================================================ the toolbar */
  var TOOLS=[
    {id:"select",n:"Select",d:"Read, scroll and select text as usual",k:"V"},
    {id:"highlight",n:"Highlighter",d:"Select text and it's coloured straight away",k:"H"},
    {id:"pen",n:"Pen",d:"Draw freehand. It sticks to the paragraph under it",k:"P"},
    {id:"marker",n:"Marker",d:"A wide, see-through stroke for marking up",k:"M"},
    {id:"line",n:"Line",d:"Drag to draw. Hold Shift to snap to 45\u00b0",k:"L"},
    {id:"arrow",n:"Arrow",d:"Drag from tail to tip. Hold Shift to snap to 45\u00b0",k:"A"},
    {id:"rect",n:"Rectangle",d:"Drag to box something in. Hold Shift for a square",k:"R"},
    {id:"ellipse",n:"Ellipse",d:"Drag to circle something. Hold Shift for a circle",k:"O"},
    {id:"text",n:"Text",d:"Click where the label should go, then type",k:"T"},
    {id:"note",n:"Sticky note",d:"Click to pin a note. Drag its bar to move it",k:"N"},
    {id:"eraser",n:"Eraser",d:"Drag over drawings to delete them",k:"E"}
  ];
  var dock=el("div","ann-dock ann-ui");dock.setAttribute("role","toolbar");dock.setAttribute("aria-label","Annotate");dock.hidden=true;
  var tb={},flyout=null,ui={};
  ui.grip=btn("ann-db ann-grip","grip","Move","Drag it to any side. The arrow keys move it too");dock.appendChild(ui.grip);
  TOOLS.forEach(function(t){var b=btn("ann-db",t.id,t.n,t.d,t.k);b.addEventListener("click",function(){setTool(t.id);});tb[t.id]=b;dock.appendChild(b);});
  dock.appendChild(el("span","ann-dsep"));
  ui.style=el("button","ann-db ann-style");ui.style.type="button";ui.style.setAttribute("aria-haspopup","true");tip(ui.style,"Colour and size");
  ui.style.innerHTML='<span class="ann-cur" aria-hidden="true"></span>';
  ui.style.addEventListener("click",function(){toggleFly();});
  dock.appendChild(ui.style);
  ui.undo=btn("ann-db","undo","Undo","",[MOD,"Z"]);ui.redo=btn("ann-db","redo","Redo","",[SHIFT,MOD,"Z"]);
  ui.eye=btn("ann-db","eye","Hide");ui.list=btn("ann-db","list","My notes","List, search and export everything on this page");ui.timer=btn("ann-db","timer","Focus timer","Study in short blocks. It counts your time per subject");ui.timer.addEventListener("click",function(){if(window.HubFocus)HubFocus.open(ui.timer);});ui.music=btn("ann-db","music","Music and sounds");ui.music.hidden=!document.querySelector('script[src*="music.js"]');ui.music.addEventListener("click",function(){if(window.HubMusic)HubMusic.open(ui.music);});ui.close=btn("ann-db","close","Close the toolbar","Your notes and drawings stay on the page");
  ui.undo.addEventListener("click",undo);ui.redo.addEventListener("click",redo);
  ui.eye.addEventListener("click",function(){setOff(!U.off);});
  ui.list.addEventListener("click",function(){panel(panelEl.hidden);});
  ui.close.addEventListener("click",function(){openDock(false);});
  dock.appendChild(el("span","ann-dsep"));
  [ui.undo,ui.redo,ui.eye,ui.list,ui.timer,ui.music,ui.close].forEach(function(b){dock.appendChild(b);});

  /* where the toolbar sits: against one of the four sides, at the place along it where it was let go. U.side, U.at (0 to 1 along the side).
     It keeps clear of a docked AI panel, the reading player and, on a small screen, the bar at the top */
  function dockArea(){
    var h=document.documentElement,a={l:0,t:0,r:h.clientWidth,b:innerHeight},ai=h.classList.contains("lai-on")&&document.getElementById("lai"),pp=document.getElementById("pp"),tts=h.classList.contains("tts-open")&&document.querySelector(".tts-bar"),q;
    if(ai&&!ai.hidden)a.r=ai.getBoundingClientRect().left;
    if(pp&&innerWidth<=960){q=pp.getBoundingClientRect();if(q.height&&q.top<=0)a.t=q.bottom;}
    if(tts&&!tts.hidden){q=tts.getBoundingClientRect();if(q.height)a.pb=q.top;}
    return a;
  }
  function dockSide(){return U.side||(innerWidth<=640?"bottom":"right");}
  function dockSpot(side,at,w,h){
    var a=dockArea(),g=10,b=side==="bottom"&&a.pb?a.pb:a.b,flat=side==="top"||side==="bottom";
    return flat?{x:a.l+8+Math.max(0,a.r-a.l-16-w)*at,y:side==="top"?a.t+g:b-g-h}:{x:side==="left"?a.l+g:a.r-g-w,y:a.t+12+Math.max(0,a.b-a.t-24-h)*at};
  }
  function placeDock(){
    if(dock.hidden||dock.classList.contains("drag"))return;
    var side=dockSide(),a=dockArea(),flat=side==="top"||side==="bottom";dock.dataset.side=side;dock.classList.toggle("flat",flat);
    dock.style.maxWidth=flat?a.r-a.l-16+"px":"";dock.style.maxHeight=flat?"":a.b-a.t-24+"px";
    var p=dockSpot(side,U.at==null?.5:U.at,dock.offsetWidth,dock.offsetHeight);dock.style.left=p.x+"px";dock.style.top=p.y+"px";
    if(flyout&&!flyout.hidden)placeFly();
  }
  /* how big it is standing up and lying down: the two aren't the same length */
  function dockSizes(){
    var was=dock.classList.contains("flat"),mw=dock.style.maxWidth,mh=dock.style.maxHeight,out=[];dock.style.maxWidth=dock.style.maxHeight="none";
    [false,true].forEach(function(f){dock.classList.toggle("flat",f);out.push([dock.offsetWidth,dock.offsetHeight]);});
    dock.classList.toggle("flat",was);dock.style.maxWidth=mw;dock.style.maxHeight=mh;return out;
  }
  function moveDock(side,at){U.side=side;U.at=at;saveU();placeDock();}
  ui.grip.addEventListener("keydown",function(e){var s={ArrowLeft:"left",ArrowRight:"right",ArrowUp:"top",ArrowDown:"bottom"}[e.key];if(s){e.preventDefault();e.stopPropagation();moveDock(s,U.at==null?.5:U.at);}});
  ui.grip.addEventListener("pointerdown",function(e){
    if(e.button)return;e.preventDefault();var r=dock.getBoundingClientRect(),dx=e.clientX-r.left,dy=e.clientY-r.top,x0=e.clientX,y0=e.clientY,ghost=null,to=null,go=false,size=null,grab=dock.classList.contains("flat")?dx:dy;
    ui.grip.setPointerCapture(e.pointerId);hideTip();
    var mv=function(ev){
      if(!go){if(Math.hypot(ev.clientX-x0,ev.clientY-y0)<8)return;go=true;hideTip();size=dockSizes();if(flyout)flyout.hidden=true;closePops();dock.classList.add("drag");ghost=el("div","ann-ghost");document.body.appendChild(ghost);}
      dock.style.left=ev.clientX-dx+"px";dock.style.top=ev.clientY-dy+"px";
      var a=dockArea(),d={left:ev.clientX-a.l,right:a.r-ev.clientX,top:ev.clientY-a.t,bottom:a.b-ev.clientY},s=Object.keys(d).sort(function(p,q){return d[p]-d[q];})[0],flat=s==="top"||s==="bottom",z=size[flat?1:0],w=flat?Math.min(z[0],a.r-a.l-16):z[0],h=flat?z[1]:Math.min(z[1],a.b-a.t-24);
      /* the dots stay under the pointer: they are at the start of the toolbar, whichever way it lies. With no room to slide, the old place is kept */
      var room=flat?a.r-a.l-16-w:a.b-a.t-24-h,start=flat?ev.clientX-grab-a.l-8:ev.clientY-grab-a.t-12,at=room>8?Math.max(0,Math.min(1,start/room)):U.at==null?.5:U.at;if(room>8&&Math.abs(at-.5)*room<14)at=.5;
      var p=dockSpot(s,at,w,h);to=[s,at];ghost.style.cssText="left:"+p.x+"px;top:"+p.y+"px;width:"+w+"px;height:"+h+"px";
    };
    var up=function(ev){ui.grip.removeEventListener("pointermove",mv);ui.grip.removeEventListener("pointerup",up);ui.grip.removeEventListener("pointercancel",up);if(ghost)ghost.remove();dock.classList.remove("drag");if(go&&to&&ev.type==="pointerup")moveDock(to[0],to[1]);else placeDock();};
    ui.grip.addEventListener("pointermove",mv);ui.grip.addEventListener("pointerup",up);ui.grip.addEventListener("pointercancel",up);
  });
  addEventListener("resize",placeDock);
  new MutationObserver(function(){requestAnimationFrame(placeDock);}).observe(document.documentElement,{attributes:true,attributeFilter:["class","data-look"]});
  function placeFly(){
    var r=ui.style.getBoundingClientRect(),w=flyout.offsetWidth,h=flyout.offsetHeight,s=dock.dataset.side,x=s==="left"?r.right+12:s==="right"?r.left-w-12:r.left+r.width/2-w/2,y=s==="top"?r.bottom+12:s==="bottom"?r.top-h-12:r.top+r.height/2-h/2;
    flyout.style.left=Math.max(8,Math.min(innerWidth-w-8,x))+"px";flyout.style.top=Math.max(8,Math.min(innerHeight-h-8,y))+"px";
  }
  function toggleFly(){
    if(!flyout){flyout=el("div","ann-fly ann-ui");flyout.hidden=true;document.body.appendChild(flyout);}
    if(!flyout.hidden){flyout.hidden=true;return;}
    paintFly();flyout.hidden=false;
    placeFly();
  }
  function paintFly(){
    flyout.innerHTML="";
    function group(title){var g=el("div","ann-fly-g"),t=el("b");t.textContent=title;g.appendChild(t);var row=el("div","ann-pop-row");g.appendChild(row);flyout.appendChild(g);return row;}
    var r1=group("Pen colour");
    INK.forEach(function(c){var b=el("button","ann-sw ann-sw-ink"+(c.id===U.ink?" on":""));b.type="button";b.style.setProperty("--sw",c.v);tip(b,c.n+(c.id===U.ink?" (now)":""));b.addEventListener("click",function(){U.ink=c.id;saveU();paintDock();paintFly();if(!DRAW[U.tool]||U.tool==="eraser"||U.tool==="note")setTool("pen");});r1.appendChild(b);});
    var r2=group("Size");
    SIZES.forEach(function(s,i){var b=el("button","ann-size"+(i===U.size?" on":""));b.type="button";tip(b,s.n+(i===U.size?" (now)":""),"For the pen, marker, shapes and text");b.innerHTML='<i style="height:'+Math.max(2,s.w)+'px"></i>';b.addEventListener("click",function(){U.size=i;saveU();paintFly();});r2.appendChild(b);});
    var r3=group("Highlight colour");
    swatches(r3,U.hl,function(c){U.hl=c;saveU();paintDock();paintFly();},function(c){return c.n+(c.id===U.hl?" (now)":"")+" highlight";});
    var r4=group("Highlight style");
    STYLES.forEach(function(s){var b=btn("ann-ib"+(U.style===s.id?" on":""),s.id,s.n+(U.style===s.id?" (now)":""),"What the highlighter does");b.addEventListener("click",function(){U.style=s.id;saveU();paintFly();});r4.appendChild(b);});
  }
  function paintDock(){
    TOOLS.forEach(function(t){var on=U.tool===t.id;tb[t.id].classList.toggle("on",on);tb[t.id].setAttribute("aria-pressed",on?"true":"false");});
    var hl=hlColor(U.hl).v,ink=inkColor(U.ink);
    dock.style.setProperty("--ann-cur",U.tool==="highlight"?hl:ink);
    ui.style.style.setProperty("--ann-cur",U.tool==="highlight"||U.tool==="note"?hl:ink);
    ui.undo.setAttribute("aria-disabled",undoS.length?"false":"true");ui.redo.setAttribute("aria-disabled",redoS.length?"false":"true");
    ui.eye.innerHTML=ico(U.off?"eyeoff":"eye");ui.eye.classList.toggle("on",U.off);
    tip(ui.eye,U.off?"Show":"Hide",U.off?"Bring your notes and drawings back":"Hide your notes and drawings. They stay saved");
    tip(ui.undo,"Undo",undoS.length?"":"Nothing to undo yet",[MOD,"Z"]);tip(ui.redo,"Redo",redoS.length?"":"Nothing to redo",[SHIFT,MOD,"Z"]);
    var inkName=INK.filter(function(c){return c.id===U.ink;})[0]||INK[0];
    tip(ui.style,"Colour and size","Pen: "+inkName.n.toLowerCase()+", "+SIZES[U.size].n.toLowerCase()+". Highlight: "+hlColor(U.hl).n.toLowerCase());
    if(ui.go)ui.go.querySelector("b").textContent=U.open?"Annotating":"Annotate";
  }
  function refresh(){
    cap.hidden=!(U.open&&DRAW[U.tool]&&!U.off);
    document.documentElement.setAttribute("data-ann-tool",U.open?U.tool:"");
    paintDock();
  }
  function setTool(t){U.tool=t;saveU();closePops();if(t!=="select")unpick();refresh();}
  function setOff(v){
    U.off=v;saveU();document.documentElement.classList.toggle("ann-off",v);
    if(v&&DRAW[U.tool])U.tool="select";
    closePops();refresh();if(v)toast("Your notes and drawings are hidden. They're still saved.");
  }
  function openDock(v){
    U.open=v;saveU();dock.hidden=!v;if(!v)unpick();placeDock();
    if(flyout)flyout.hidden=true;closePops();refresh();
  }

  /* ================================================================ the notes panel */
  var panelEl=el("aside","ann-panel ann-ui");panelEl.hidden=true;panelEl.setAttribute("aria-label","My notes on this page");
  var pf={q:"",c:""},clearArm=0,panelT=0;
  function panel(v){panelEl.hidden=!v;ui.list.classList.toggle("on",v);if(v){paintPanel();var s=panelEl.querySelector(".ann-search");if(s)s.focus();}}
  function paintPanelSoon(){clearTimeout(panelT);panelT=setTimeout(paintPanel,400);}
  function paintPanel(){
    if(panelEl.hidden)return;
    var active=document.activeElement,keepSearch=active&&active.classList&&active.classList.contains("ann-search");
    if(active&&panelEl.contains(active)&&active.tagName==="TEXTAREA")return; /* don't redraw while typing a note */
    panelEl.innerHTML="";
    var head=el("div","ann-p-head"),h=el("h4");h.textContent="My notes";
    var x=btn("ann-ib","close","Close","",["Esc"]);x.addEventListener("click",function(){panel(false);});
    head.appendChild(h);head.appendChild(x);panelEl.appendChild(head);
    var sub=el("p","ann-p-sub");sub.textContent=D.hl.length+" highlight"+(D.hl.length===1?"":"s")+", "+D.notes.length+" note"+(D.notes.length===1?"":"s")+" and "+D.ink.length+" drawing"+(D.ink.length===1?"":"s")+". Saved in this browser only.";
    panelEl.appendChild(sub);
    var srch=el("input","ann-search");srch.type="search";srch.placeholder="Search highlights and notes";srch.value=pf.q;srch.setAttribute("aria-label","Search highlights and notes");
    srch.addEventListener("input",function(){pf.q=srch.value;paintPanel();});
    panelEl.appendChild(srch);
    var chips=el("div","ann-pop-row ann-chips"),all=el("button","ann-chip"+(pf.c?"":" on"));all.type="button";all.textContent="All";all.addEventListener("click",function(){pf.c="";paintPanel();});chips.appendChild(all);
    swatches(chips,pf.c,function(c){pf.c=pf.c===c?"":c;paintPanel();});
    panelEl.appendChild(chips);
    var list=el("ul","ann-p-list"),q=pf.q.toLowerCase(),items=[];
    D.hl.forEach(function(hh){items.push({h:hh,s:hh.s});});
    D.notes.forEach(function(n){var o=n._box?parseFloat(n._box.style.top)||0:0;items.push({n:n,s:null,y:o});});
    /* highlights in page order, notes by their place on the page */
    var hs=items.filter(function(i){return i.h;}).sort(function(a,b){return a.s-b.s;}),ns=items.filter(function(i){return i.n;}).sort(function(a,b){return a.y-b.y;});
    hs.concat(ns).forEach(function(it){
      var hh=it.h,n=it.n,c=hh?hh.c:n.k==="note"?n.c:"",txt=hh?hh.q:n.text||"",note=hh?hh.note||"":"";
      if(pf.c&&c!==pf.c)return;
      if(q&&(txt+" "+note+" "+(hh&&hh.sec||"")).toLowerCase().indexOf(q)<0)return;
      var li=el("li","ann-p-item");if(c)li.style.setProperty("--sw",c==="ink"?"var(--ink)":(hh||n.k==="note"?hlColor(c).v:inkColor(c)));
      var top=el("div","ann-p-top"),kind=el("span");kind.textContent=hh?(hh.st==="ul"?"Underline":hh.st==="st"?"Strike through":"Highlight")+(hh.sec?" · "+hh.sec:""):n.k==="note"?"Sticky note":"Text";
      top.appendChild(kind);if(hh&&hh._miss){var miss=el("em");miss.textContent="Not found on the page now";top.appendChild(miss);}
      li.appendChild(top);
      var body=el(hh?"blockquote":"p","ann-p-q");body.textContent=txt||"(empty)";li.appendChild(body);
      if(hh){
        var ta=el("textarea","ann-p-note");ta.rows=1;ta.placeholder="Add a note…";ta.value=note;ta.setAttribute("aria-label","Note");
        ta.addEventListener("input",function(){edit(hh,function(){hh.note=ta.value;paintMarks(hh);});});ta.addEventListener("blur",function(){hh._snap=false;});
        li.appendChild(ta);
      }
      var acts=el("div","ann-p-acts"),go=el("button","btn sm");go.type="button";go.textContent="Go to";
      go.addEventListener("click",function(){if(hh){var ms=marksOf(hh.id);if(ms.length)flash(ms);}else if(n._box)flash([n._box]);});
      if(hh&&hh._miss)go.disabled=true;
      var del=el("button","btn sm");del.type="button";del.textContent="Delete";
      del.addEventListener("click",function(){if(hh)removeHighlight(hh);else removeNote(n);});
      acts.appendChild(go);acts.appendChild(del);li.appendChild(acts);
      list.appendChild(li);
    });
    if(!list.children.length){var e=el("li","ann-p-empty");e.textContent=D.hl.length||D.notes.length?"Nothing matches.":"No notes yet. Select text to highlight it, or open Annotate to draw and add sticky notes.";list.appendChild(e);}
    panelEl.appendChild(list);
    var foot=el("div","ann-p-foot");
    function fb(label,fn){var b=el("button","btn sm");b.type="button";b.textContent=label;b.addEventListener("click",fn);foot.appendChild(b);return b;}
    fb("Copy as Markdown",function(){copyText(markdown());});
    fb("Export",exportJSON);
    var file=el("input");file.type="file";file.accept="application/json,.json";file.hidden=true;file.addEventListener("change",function(){if(file.files[0])importJSON(file.files[0]);file.value="";});foot.appendChild(file);
    fb("Import",function(){file.click();});
    if(D.ink.length)fb("Delete drawings",function(){snap();D.ink=[];save();renderAll();toast("Drawings deleted. Undo brings them back.");});
    var clr=fb(clearArm?"Press again to clear":"Clear page",function(){
      if(!clearArm){clearArm=1;clr.textContent="Press again to clear";setTimeout(function(){clearArm=0;},4000);return;}
      clearArm=0;snap();D={v:1,hl:[],ink:[],notes:[]};save();renderAll();toast("This page's notes are cleared. Undo brings them back.");
    });
    panelEl.appendChild(foot);
    if(keepSearch){srch.focus();srch.setSelectionRange(srch.value.length,srch.value.length);}
  }
  function flash(els){
    var r=els[0].getBoundingClientRect();
    window.scrollTo({top:scrollY+r.top-innerHeight/3,behavior:window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
    els.forEach(function(e){e.classList.remove("ann-flash");void e.offsetWidth;e.classList.add("ann-flash");});
    setTimeout(function(){els.forEach(function(e){e.classList.remove("ann-flash");});},1800);
    if(innerWidth<=640)panel(false);
  }
  function markdown(){
    var out=["# "+document.title.split("·")[0].trim(),""],hs=D.hl.slice().sort(function(a,b){return a.s-b.s;}),sec=null;
    if(hs.length)out.push("## Highlights","");
    hs.forEach(function(h){
      if(h.sec&&h.sec!==sec){sec=h.sec;out.push("### "+sec,"");}
      out.push("> "+h.q.replace(/\s+/g," "));if(h.note)out.push("","- "+h.note.replace(/\n+/g," "));out.push("");
    });
    var ns=D.notes.filter(function(n){return (n.text||"").trim();});
    if(ns.length){out.push("## Notes","");ns.forEach(function(n){out.push("- "+n.text.replace(/\n+/g," "));});}
    return out.join("\n");
  }
  function exportJSON(){
    var blob=new Blob([JSON.stringify({page:PAGE,title:document.title,saved:new Date().toISOString(),v:1,hl:D.hl,ink:D.ink,notes:D.notes},strip,1)],{type:"application/json"});
    var a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="notes-"+PAGE+".json";document.body.appendChild(a);a.click();
    setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},1000);
  }
  function importJSON(f){
    var r=new FileReader();
    r.onload=function(){
      try{
        var j=JSON.parse(r.result);if(!j||typeof j!=="object")throw 0;
        if(j.page&&j.page!==PAGE)toast("Those notes are from another page ("+j.page+"). Adding them anyway.");
        var have={};D.hl.concat(D.ink,D.notes).forEach(function(x){have[x.id]=1;});
        var n=0;snap();
        ["hl","ink","notes"].forEach(function(k){(Array.isArray(j[k])?j[k]:[]).forEach(function(x){if(x&&x.id&&!have[x.id]){D[k].push(x);n++;}});});
        save();renderAll();toast(n?"Added "+n+" item"+(n===1?"":"s")+".":"Nothing new in that file.");
      }catch(e){toast("That file isn't a notes export.");}
    };
    r.readAsText(f);
  }

  var toastEl=el("div","ann-toast ann-ui"),toastT=0;toastEl.hidden=true;toastEl.setAttribute("role","status");
  function toast(m){toastEl.textContent=m;toastEl.hidden=false;clearTimeout(toastT);toastT=setTimeout(function(){toastEl.hidden=true;},3800);}

  /* ================================================================ styles */
  var CSS=
    "mark.ann-hl{--ann-c:#ffd43b;background:color-mix(in srgb,var(--ann-c) 45%,transparent);color:inherit;border-radius:2px;padding:0;-webkit-box-decoration-break:clone;box-decoration-break:clone;cursor:pointer}"+
    HL.map(function(c){return "mark.ann-hl[data-c=\""+c.id+"\"],.ann-note[data-c=\""+c.id+"\"]{--ann-c:"+c.v+"}";}).join("")+
    "mark.ann-hl[data-s=\"ul\"]{background:transparent;text-decoration:underline 3px var(--ann-c);text-decoration-skip-ink:none;text-underline-offset:3px}"+
    "mark.ann-hl[data-s=\"st\"]{background:transparent;text-decoration:line-through 2.5px var(--ann-c)}"+
    "mark.ann-hl mark.ann-hl{background:color-mix(in srgb,var(--ann-c) 60%,transparent)}"+
    "mark.ann-hl.has-note.ann-end::after{content:\"\";display:inline-block;width:.55em;height:.55em;margin:0 0 0 3px;border-radius:50%;background:var(--ann-c);box-shadow:0 0 0 1.5px var(--bg);vertical-align:super}"+
    ".ann-flash{animation:ann-flash 1.6s ease-out}@keyframes ann-flash{0%,40%{box-shadow:0 0 0 4px var(--hi,#f4c430)}100%{box-shadow:0 0 0 0 transparent}}"+
    "html.ann-off mark.ann-hl{background:none;text-decoration:none;cursor:auto}html.ann-off mark.ann-hl::after{display:none}html.ann-off .ann-layer{display:none}"+
    ".ann-layer{position:absolute;left:0;top:0;width:0;height:0;z-index:40;pointer-events:none}"+
    ".ann-svg{position:absolute;left:0;top:0;overflow:visible;pointer-events:none}"+
    ".ann-capture{position:fixed;inset:0;z-index:45;cursor:crosshair;touch-action:none}.ann-capture[hidden]{display:none}"+
    "html[data-ann-tool=\"eraser\"] .ann-capture{cursor:cell}html[data-ann-tool=\"text\"] .ann-capture{cursor:text}html[data-ann-tool=\"note\"] .ann-capture{cursor:copy}"+
    "html[data-ann-tool=\"highlight\"] main{cursor:text}"+
    /* sticky notes */
    ".ann-note{position:absolute;pointer-events:auto;resize:horizontal;overflow:hidden;width:220px;min-width:140px;max-width:min(520px,90vw);background:color-mix(in srgb,var(--ann-c) 32%,var(--bg));color:var(--ink);border:1.5px solid color-mix(in srgb,var(--ann-c) 70%,var(--ink));border-radius:6px;box-shadow:0 8px 22px rgba(0,0,0,.18);font-family:var(--f-body);font-size:14px;line-height:1.45}"+
    ".ann-note-bar{display:flex;align-items:center;gap:2px;padding:2px 4px;border-bottom:1px solid color-mix(in srgb,var(--ann-c) 70%,var(--ink))}.ann-note-grip{flex:1;display:flex;align-items:center;min-height:26px;cursor:grab;color:var(--muted);touch-action:none}.ann-note-grip svg{width:16px;height:16px}"+
    ".ann-note-text{display:block;width:100%!important;max-width:100%;box-sizing:border-box;min-height:56px;resize:vertical;border:0;background:transparent;color:inherit;font:inherit;padding:8px 10px;outline:none}"+
    ".ann-note.ann-min .ann-note-text{display:none}.ann-note.ann-min{width:auto!important;min-width:0}"+
    ".ann-mini{display:inline-grid;place-items:center;width:26px;height:26px;padding:0;border:0;border-radius:4px;background:transparent;color:var(--ink);cursor:pointer}.ann-mini:hover{background:color-mix(in srgb,var(--ink) 12%,transparent)}.ann-mini svg{width:15px;height:15px}"+
    ".ann-dot svg{color:color-mix(in srgb,var(--ann-c) 60%,var(--ink))}"+
    /* text labels */
    ".ann-text{position:absolute;pointer-events:auto;min-width:40px;width:max-content;max-width:min(560px,80vw);font-family:var(--f-body);font-weight:600;line-height:1.25}"+
    ".ann-text-body{white-space:pre-wrap;outline:none;padding:2px 4px;border:1.5px dashed transparent;border-radius:3px;min-height:1.25em;max-width:min(560px,80vw)}"+
    ".ann-text:hover .ann-text-body,.ann-text-body:focus{border-color:color-mix(in srgb,currentColor 50%,transparent)}"+
    ".ann-text-bar{position:absolute;left:0;bottom:100%;display:flex;gap:2px;opacity:0;transition:opacity .12s;background:var(--bg);border:1px solid var(--line,#ccc);border-radius:4px;color:var(--ink)}"+
    ".ann-text:hover .ann-text-bar,.ann-text:focus-within .ann-text-bar{opacity:1}.ann-text-bar .ann-drag{cursor:grab;touch-action:none}"+
    "@media (hover:none){.ann-text-bar{opacity:1}}"+
    /* pop-ups */
    ".ann-pop,.ann-fly{position:absolute;z-index:57;display:grid;gap:8px;padding:8px;background:var(--bg);color:var(--ink);border:var(--bw15,1.5px) solid var(--box,var(--ink));border-radius:min(var(--r-card,0px),12px);box-shadow:0 12px 32px rgba(0,0,0,.22);font-family:var(--f-body);font-size:13px;letter-spacing:normal;text-transform:none;max-width:calc(100vw - 16px)}"+
    ".ann-pop[hidden],.ann-fly[hidden]{display:none}.ann-fly{position:fixed;width:max-content}"+
    ".ann-pop-row{display:flex;flex-wrap:wrap;align-items:center;gap:4px}"+
    ".ann-sep{width:1px;align-self:stretch;margin:2px 3px;background:var(--line,#ccc)}"+
    ".ann-sw{width:26px;height:26px;padding:0;border-radius:50%;border:2px solid var(--bg);background:var(--sw);box-shadow:0 0 0 1.5px color-mix(in srgb,var(--ink) 25%,transparent);cursor:pointer}"+
    ".ann-sw.on,.ann-sw:hover{box-shadow:0 0 0 2.5px var(--ink)}"+
    ".ann-ib{display:inline-grid;place-items:center;width:32px;height:32px;padding:0;border:0;border-radius:min(var(--r-btn,0px),8px);background:transparent;color:var(--ink);cursor:pointer}"+
    ".ann-ib:hover{background:var(--surface-2)}.ann-ib.on{background:var(--fill,var(--ink));color:var(--on-fill,var(--bg))}.ann-ib svg{width:18px;height:18px}"+
    ".ann-pop-note,.ann-p-note,.ann-search{display:block;width:100%;box-sizing:border-box;font:inherit;font-size:13.5px;padding:7px 9px;border:var(--bw15,1.5px) solid var(--box,var(--ink));border-radius:min(var(--r-btn,0px),8px);background:var(--bg);color:var(--ink);resize:vertical;min-width:240px}"+
    ".ann-fly-g{display:grid;gap:5px}.ann-fly-g b{font-size:11px;font-weight:var(--w-lbl,800);text-transform:var(--lbl-tt,uppercase);letter-spacing:calc(.05em * var(--lk,1));color:var(--muted)}"+
    ".ann-size{display:grid;align-items:center;width:44px;height:30px;padding:0 8px;border:1.5px solid transparent;border-radius:6px;background:transparent;cursor:pointer}.ann-size i{display:block;border-radius:4px;background:var(--ink)}.ann-size.on,.ann-size:hover{border-color:var(--ink)}"+
    /* dock */
    ".ann-dock{position:fixed;z-index:58;left:0;top:0;display:flex;flex-direction:column;box-sizing:border-box;align-items:center;gap:2px;padding:5px;max-height:calc(100vh - 24px);overflow-y:auto;overscroll-behavior:contain;scrollbar-width:none;"+
      "background:var(--bg);color:var(--ink);border:var(--bw15,1.5px) solid var(--box,var(--ink));border-radius:min(var(--r-card,0px),14px);box-shadow:0 12px 32px rgba(0,0,0,.22)}"+
    ".ann-dock[hidden]{display:none}:root[data-look=\"frosted\"] .ann-dock,:root[data-look=\"frosted\"] .ann-pop,:root[data-look=\"frosted\"] .ann-panel{background:var(--glass-strong,var(--bg));-webkit-backdrop-filter:blur(20px) saturate(180%);backdrop-filter:blur(20px) saturate(180%)}"+
    ".ann-db{display:inline-grid;place-items:center;width:36px;height:34px;flex:none;padding:0;border:0;border-radius:min(var(--r-btn,0px),8px);background:transparent;color:var(--ink);cursor:pointer}"+
    ".ann-db:hover{background:var(--surface-2)}.ann-db.on{background:var(--fill,var(--ink));color:var(--on-fill,var(--bg))}.ann-db[aria-disabled=\"true\"]{opacity:.35;cursor:default;background:transparent}.ann-db svg{width:19px;height:19px}"+
    ".ann-db:focus-visible,.ann-ib:focus-visible,.ann-sw:focus-visible,.ann-mini:focus-visible{outline:3px solid var(--hi,var(--ink));outline-offset:1px}"+
    ".ann-cur{display:block;width:20px;height:20px;border-radius:50%;background:var(--ann-cur,var(--ink));box-shadow:0 0 0 2px var(--bg),0 0 0 3.5px var(--ink)}"+
    ".ann-dsep{flex:none;width:22px;height:1px;margin:3px 0;background:var(--line,#ccc)}"+
    ".ann-dock.flat{flex-direction:row;overflow-x:auto;overflow-y:hidden;overscroll-behavior:contain}.ann-dock.flat .ann-dsep{width:1px;height:22px;margin:0 3px}.ann-dock.drag{opacity:.9;box-shadow:0 22px 60px rgba(0,0,0,.4)}.ann-grip{cursor:grab;touch-action:none;opacity:.55}.ann-dock:not(.flat) .ann-grip{height:22px}.ann-dock.flat .ann-grip{width:24px}.ann-dock.flat .ann-grip svg{transform:rotate(90deg)}.ann-grip:hover{opacity:1}.ann-dock.drag .ann-grip{cursor:grabbing}.ann-ghost{position:fixed;z-index:57;box-sizing:border-box;border:2px dashed var(--hi,var(--ink));border-radius:14px;background:color-mix(in srgb,var(--hi,var(--ink)) 12%,transparent);pointer-events:none}"+
    /* notes panel */
    ".ann-panel{position:fixed;z-index:59;top:0;right:0;bottom:0;width:min(400px,100vw);display:flex;flex-direction:column;gap:10px;padding:16px 16px 12px;box-sizing:border-box;background:var(--bg);color:var(--ink);border-left:var(--bw2,2px) solid var(--box,var(--ink));box-shadow:-12px 0 40px rgba(0,0,0,.2);font-family:var(--f-body);font-size:14px;letter-spacing:normal;text-transform:none}"+
    ".ann-panel[hidden]{display:none}.ann-p-head{display:flex;justify-content:space-between;align-items:center}.ann-p-head h4{margin:0;font-family:var(--f-display);font-size:22px;text-transform:var(--h-tt,none)}"+
    ".ann-p-sub{margin:0;font-size:12.5px;color:var(--muted);max-width:none}.ann-chips{gap:6px}.ann-chips .ann-sw{width:22px;height:22px}"+
    ".ann-chip{font:inherit;font-size:12px;font-weight:700;padding:2px 10px;min-height:24px;border:1.5px solid var(--box,var(--ink));border-radius:999px;background:var(--bg);color:var(--ink);cursor:pointer}.ann-chip.on{background:var(--fill,var(--ink));color:var(--on-fill,var(--bg))}"+
    ".ann-p-list{list-style:none;margin:0;padding:0;flex:1;overflow-y:auto;overscroll-behavior:contain;display:grid;align-content:start;gap:10px}"+
    ".ann-p-item{margin:0;padding:10px 10px 10px 14px;border:1px solid var(--line,#ccc);border-left:5px solid var(--sw,var(--line,#ccc));border-radius:min(var(--r-in,0px),8px);display:grid;gap:6px}"+
    ".ann-p-top{display:flex;justify-content:space-between;gap:8px;font-size:11px;font-weight:var(--w-lbl,800);text-transform:var(--lbl-tt,uppercase);letter-spacing:calc(.04em * var(--lk,1));color:var(--muted)}.ann-p-top span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ann-p-top em{font-style:normal;color:var(--bad,#c62828);flex:none}"+
    ".ann-p-q{margin:0;padding:0;border:0;font-size:13.5px;line-height:1.45;max-width:none;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}blockquote.ann-p-q{font-style:normal}"+
    ".ann-p-note{min-width:0;font-size:13px;padding:5px 8px}.ann-p-acts{display:flex;gap:6px}.ann-p-empty{color:var(--muted);font-size:13px;padding:8px 0}"+
    ".ann-p-foot{display:flex;flex-wrap:wrap;gap:6px;padding-top:10px;border-top:1px solid var(--line,#ccc)}"+
    /* tooltips */
    ".ann-tip{position:fixed;z-index:63;pointer-events:none;width:max-content;max-width:260px;display:grid;gap:3px;padding:7px 10px;border-radius:min(var(--r-btn,0px),8px);background:var(--ink);color:var(--bg);font:500 12.5px/1.4 var(--f-body);letter-spacing:normal;text-transform:none;text-align:left;box-shadow:0 8px 24px rgba(0,0,0,.28);animation:ann-tip .12s ease-out}"+
    ".ann-tip[hidden]{display:none}@keyframes ann-tip{from{opacity:0}}"+
    ".ann-tip-head{display:flex;align-items:center;justify-content:space-between;gap:14px}.ann-tip-head b{font-weight:700;font-size:13px}"+
    ".ann-tip-keys{display:flex;gap:3px;flex:none}"+
    ".ann-tip kbd{font:600 11px/1 var(--f-mono,ui-monospace,monospace);min-width:12px;padding:3px 5px;text-align:center;border-radius:4px;color:var(--bg);background:color-mix(in srgb,var(--bg) 16%,transparent);border:1px solid color-mix(in srgb,var(--bg) 38%,transparent)}"+
    ".ann-tip-sub{font-size:12px;opacity:.8;white-space:pre-line;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:6;-webkit-box-orient:vertical;overflow:hidden}"+
    ".ann-tip::after{content:\"\";position:absolute;width:8px;height:8px;background:inherit;transform:rotate(45deg)}"+
    ".ann-tip[data-side=\"right\"]::after{left:-4px;top:calc(var(--ay,50%) - 4px)}.ann-tip[data-side=\"left\"]::after{right:-4px;top:calc(var(--ay,50%) - 4px)}.ann-tip[data-side=\"top\"]::after{bottom:-4px;left:calc(var(--ax,50%) - 4px)}.ann-tip[data-side=\"bottom\"]::after{top:-4px;left:calc(var(--ax,50%) - 4px)}"+
    ".ann-toast{position:fixed;z-index:61;left:50%;top:calc(env(safe-area-inset-top,0px) + 14px);transform:translateX(-50%);max-width:min(440px,calc(100vw - 32px));padding:9px 14px;background:var(--ink);color:var(--bg);border-radius:min(var(--r-btn,0px),10px);font:600 13px/1.4 var(--f-body);box-shadow:0 10px 30px rgba(0,0,0,.25)}.ann-toast[hidden]{display:none}"+
    /* launcher in the contents panel */
    ".ann-launch .ann-go{flex:1 1 auto;width:auto;min-width:0;min-height:40px;margin:0;display:flex;align-items:center;gap:10px;text-align:left}.ann-launch .ann-go svg{width:18px;height:18px;flex:none}"+
    "@media (max-width:960px){.toc-top .ann-launch{grid-column:1 / -1;margin:0}}"+
    ".ann-pick{position:fixed;z-index:2147483000;display:flex;gap:2px;padding:3px;background:var(--bg);color:var(--ink);border:1px solid var(--line,#ccc);border-radius:min(var(--r-btn,0px),10px);box-shadow:0 8px 24px rgba(0,0,0,.18)}.ann-pick[hidden]{display:none}.ann-pick .ann-ib:hover{background:var(--surface-2,rgba(128,128,128,.15))}"+
    ".ann-selbox{fill:none;stroke:var(--hi,#1c7ed6);stroke-width:1.5;stroke-dasharray:5 4;vector-effect:non-scaling-stroke}"+
    ".ann-picked{outline:2px solid var(--hi,#1c7ed6);outline-offset:3px;border-radius:4px}"+
    "html[data-ann-tool=select] .ann-text:not(:focus-within) .ann-text-body{cursor:move}html[data-ann-tool=select] .ann-note-bar{cursor:move}"+
    "html.ann-over-ink[data-ann-tool=select] body,html.ann-over-ink[data-ann-tool=select] main *{cursor:move!important}html.ann-dragging,html.ann-dragging *{cursor:grabbing!important;user-select:none!important}"+
    "@media print{.ann-pick,.ann-tip,.ann-dock,.ann-pop,.ann-fly,.ann-panel,.ann-toast,.ann-capture,.ann-launch,.ann-text-bar,.ann-note-bar{display:none!important}}"+
    "@media (prefers-reduced-motion: reduce){.ann-flash{animation:none;outline:3px solid var(--hi,#f4c430)}.ann-text-bar{transition:none}.ann-tip{animation:none}}";

  /* ================================================================ start */
  function launcher(){
    var toc=document.getElementById("toc-nav");if(!toc)return;
    var d=document.getElementById("toc-d"),box=el("div","dl ann-launch ann-ui"),row=el("div","dl-row");
    var go=el("button","btn ann-go",ico("annot")+'<span><b>Annotate</b></span>');go.type="button";
    tip(go,"Annotate","Highlight, draw and add notes on this page. Saved in this browser");
    go.addEventListener("click",function(){openDock(!U.open);if(U.open&&innerWidth<=960){var pp=document.getElementById("pp");if(pp&&pp.getAttribute("aria-expanded")==="true")pp.click();}});
    var ls=btn("btn dl-fs ann-listbtn","list","My notes","Everything you've marked on this page");
    ls.addEventListener("click",function(){panel(panelEl.hidden);});
    row.appendChild(go);row.appendChild(ls);box.appendChild(row);
    toc.insertBefore(box,d&&d.parentNode===toc?d:toc.children[1]||null);
    ui.go=go;
  }
  function start(){
    var st=document.createElement("style");st.textContent=CSS;document.head.appendChild(st);
    [layer,cap,dock,pop,panelEl,toastEl,tipEl,pickBar].forEach(function(x){document.body.appendChild(x);});
    launcher();
    document.documentElement.classList.toggle("ann-off",!!U.off);
    /* a drawing tool left on would block the page on the next visit; the highlighter is fine */
    if(DRAW[U.tool])U.tool="select";
    dock.hidden=!U.open;refresh();placeDock();requestAnimationFrame(placeDock);addEventListener("load",placeDock);
    renderAll();
    if(window.ResizeObserver)new ResizeObserver(relayoutSoon).observe(main);
    addEventListener("resize",relayoutSoon);
    document.addEventListener("toggle",relayoutSoon,true);
    if(document.fonts&&document.fonts.ready)document.fonts.ready.then(relayoutSoon);
    addEventListener("load",relayoutSoon);
    document.addEventListener("keydown",function(e){
      var t=e.target,typing=t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      if(picked&&!typing&&U.open){
        if(e.key==="Delete"||e.key==="Backspace"){e.preventDefault();delPicked();return;}
        if(e.key==="Escape"){unpick();return;}
        if((e.metaKey||e.ctrlKey)&&(e.key==="d"||e.key==="D")){e.preventDefault();dupPicked();return;}
        var nd={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
        if(nd&&!e.metaKey&&!e.ctrlKey&&!e.altKey){e.preventDefault();var st=e.shiftKey?10:1;nudge(nd[0]*st,nd[1]*st);return;}
      }
      if(e.key==="Escape"){if(!pop.hidden||(flyout&&!flyout.hidden)){closePops();return;}if(!panelEl.hidden){panel(false);return;}if(U.open&&U.tool!=="select"&&!typing){setTool("select");return;}}
      if(typing||!U.open||e.altKey)return;
      var mod=e.metaKey||e.ctrlKey;
      if(mod&&(e.key==="z"||e.key==="Z")){e.preventDefault();if(e.shiftKey)redo();else undo();return;}
      if(mod&&(e.key==="y"||e.key==="Y")){e.preventDefault();redo();return;}
      if(mod)return;
      var k=e.key.toUpperCase();
      for(var i=0;i<TOOLS.length;i++)if(TOOLS[i].k===k){e.preventDefault();if(U.off)setOff(false);setTool(TOOLS[i].id);return;}
    });
  }
  function ready(){
    var mj=window.MathJax&&MathJax.startup&&MathJax.startup.promise;
    /* highlights are placed after the formulas are drawn, because drawing them changes the text */
    if(mj)Promise.race([mj,new Promise(function(r){setTimeout(r,8000);})]).then(start,start);else start();
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",ready);else ready();

  window.StudyHubNotes={data:function(){return JSON.parse(JSON.stringify(D,strip));},markdown:markdown};
})();
