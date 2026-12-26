/* The mascot: the note helmet of the logo in 3D (WebGL), for the landing page and the home page.
   HubHelmet.model() gives a function that draws it: (size, face, tip, roll, look, wr, lite, eye) -> a canvas, where the shell's radius is a quarter of the size;
   or null where there is no WebGL (show logo.svg then). With eye ({ x, y, open, mood: 0 open, 1 glad, 2 lost }) it has a face; without, or with mood -1, it writes (wr: 0 to 1; caret: with a cursor). */
(function () {
  "use strict";
  var TAU = Math.PI * 2, LEAN = 0.16, clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  /* The note helmet: a white shell with a visor that has writing on it, an ear on each side, a four-sided space bar round the neck, and the ring.
     Every part is a small mesh; the visor, the writing and the space signs are worked out for each pixel, so they stay sharp at any size.
     g = which part: 0 shell, 1 ear, 2 space bar, 3 ring. Sizes come from logo.svg, where the shell's radius is 82. */
  var VS = "attribute vec3 p,n;attribute float g;uniform mat3 A,B;uniform vec3 at;varying vec3 P,N,W;varying float G;" +
    "void main(){P=p;G=g;vec3 w=g>2.5?B*(p-vec3(0.,.207,0.)):A*p;N=g>2.5?B*n:A*n;W=w;gl_Position=vec4(w.xy/2.,-w.z*.2,1.-w.z/8.);}";
  var FS = "precision highp float;varying vec3 P,N,W;varying float G;uniform mat3 A,B;uniform float lite,wr,mood,caret;uniform vec3 eye;" +
    "const vec3 INK=vec3(.063,.125,.235),SKY=vec3(.29,.64,1.),GOLD=vec3(1.,.757,.29);" +
    "float rr(vec2 q,vec2 b,float r){q=abs(q)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}" +
    "float seg(vec2 q,vec2 a,vec2 b){q-=a;b-=a;return length(q-b*clamp(dot(q,b)/dot(b,b),0.,1.));}" +
    "float row(vec2 q,float y,float a,float b,float s){float k=clamp(wr*3.-s,0.,1.);return k<=0.?1.:seg(q,vec2(a,y),vec2(mix(a,b,k),y))-.052;}" +
    /* the eyes: open, glad (two arcs) or lost (one big, one small). eye = where they look, and how far they are open */
    "float eyes(vec2 q){float d=9.;for(int i=0;i<2;i++){float s=i==0?-1.:1.;vec2 p=q-vec2(s*.215,.0)-eye.xy;if(mood>.5&&mood<1.5){p.y+=.06;d=min(d,max(abs(length(p)-.125)-.047,-p.y));}else{float h=mood>1.5?(s<0.?.125:.03):.095;p.y/=max(eye.z,.12);d=min(d,seg(p,vec2(0.,-h),vec2(0.,h))-(mood>1.5&&s<0.?.1:.082));}}return d;}" +
    /* what shiny things reflect: a dark floor, a bright sky, and a big window up on the left */
    "vec3 env(vec3 r){vec3 c=mix(vec3(.05,.10,.22),vec3(.62,.82,1.),smoothstep(-.5,.9,r.y));vec2 w=vec2(dot(r,normalize(vec3(.75,0.,.66)))+.04,r.y-.56);return c+vec3(1.)*(1.-smoothstep(-.03,.05,rr(w,vec2(.26,.17),.07)))*step(0.,r.z)*1.1;}" +
    "void main(){vec3 n=normalize(N),L=normalize(vec3(-.5,.66,.62)),E=normalize(vec3(0.,0.,8.)-W);float ao=1.,gloss=.0,spec=60.,shine=.5;vec3 c=vec3(1.),dk=vec3(0.);float glow=0.;" +
    "if(G<.5){vec2 q=P.xy-vec2(0.,.03);float d=rr(q,vec2(.70,.53),.43)+max(0.,-P.z)*4.,w=min(fwidth(d),.04);" +
      "ao=smoothstep(-1.02,-.60,P.y)*.55+.45;float er=length(P.yz-vec2(0.,-.07));if(abs(P.x)>.6)ao*=.55+.45*smoothstep(.30,.50,er);" +
      "c=vec3(1.);dk=vec3(.36,.56,.90);" +
      "if(d<.10){ao*=1.-.35*(1.-smoothstep(.07,.10,d));}" +
      "if(d<.078+w){vec2 gd=vec2(rr(q+vec2(.004,0.),vec2(.70,.53),.43)-d,rr(q+vec2(0.,.004),vec2(.70,.53),.43)-d)/.004;float k=clamp((d-.036)/.042,-1.,1.);vec3 m=normalize(A*normalize(vec3(gd*k*1.1,.0)+normalize(P)));float f=1.-smoothstep(.078-w,.078+w,d);n=normalize(mix(n,m,f));c=mix(c,INK,f);dk=mix(dk,INK*.5,f);gloss=.12*f;}" +
      "float in_=1.-smoothstep(-.006-w,-.006+w,d);if(in_>0.){vec3 v=mix(vec3(.16,.50,.96),vec3(.36,.70,1.),smoothstep(-.6,.55,P.y));v*=.72+.28*smoothstep(0.,-.11,d);n=normalize(mix(n,normalize(N),in_));c=mix(c,v,in_);dk=mix(dk,v*.62,in_);gloss=mix(gloss,.26,in_);shine=mix(shine,1.,in_);spec=mix(spec,180.,in_);" +
        "float t=min(min(row(P.xy,.22,-.415,.024,0.),row(P.xy,0.,-.415,.415,1.)),row(P.xy,-.22,-.415,.22,2.));if(mood>-.5)t=eyes(P.xy);else if(caret>.5){float r=min(floor(wr*3.),2.),y=.22-.22*r,x=-.415+(r<.5?.439:r<1.5?.83:.635)*clamp(wr*3.-r,0.,1.)+(wr>0.?.13:0.);t=min(t,seg(P.xy,vec2(x,y-.055),vec2(x,y+.055))-.022);}float tw=fwidth(t);glow=(1.-smoothstep(-tw,tw,t))*in_;c+=vec3(.25,.45,.7)*exp(-max(t,0.)*13.)*.30*in_;}" +
    "}else if(G<1.5){c=vec3(.122,.455,.855);dk=c*.32;float er=length(P.yz-vec2(0.,-.07)),w=fwidth(er);if(abs(P.x)>1.08){float k=1.-smoothstep(.012-w,.012+w,abs(er-.17));c=mix(c,INK,k*.8);}ao=smoothstep(.78,.98,abs(P.x))*.5+.5;gloss=.10;shine=.7;" +
    "}else if(G<2.5){c=GOLD*1.04;dk=vec3(.78,.45,.10);bool z=abs(P.z)>abs(P.x);vec2 q=vec2(z?P.x:P.z,P.y);float t=min(min(seg(q,vec2(-.25,-.93),vec2(-.25,-1.05)),seg(q,vec2(-.25,-1.05),vec2(.25,-1.05))),seg(q,vec2(.25,-1.05),vec2(.25,-.93)))-.040,w=fwidth(t);if(max(abs(P.x),abs(P.z))>.62){float k=1.-smoothstep(-w,w,t);c=mix(c,INK,k);dk=mix(dk,INK*.6,k);}ao=smoothstep(-.70,-.86,P.y)*.5+.5;gloss=.04;shine=.6;" +
    "}else{c=GOLD*1.05;dk=vec3(.74,.42,.10);gloss=.05;shine=.8;}" +
    "float d=dot(n,L),lit=smoothstep(-.35,.75,d);" +
    /* the ring's shadow on the helmet, and the helmet's on the ring */
    "vec3 up=B*vec3(0.,1.,0.),q=W+up*.207;if(G<2.5){float s=-dot(q,up)/dot(L,up);if(s>0.){float r=length(q+L*s);lit*=1.-.5*smoothstep(1.42,1.50,r)*(1.-smoothstep(1.64,1.72,r));}}else{float s=dot(W,L);if(s<0.)lit*=1.-.75*(1.-smoothstep(.86,1.08,sqrt(max(0.,dot(W,W)-s*s))));}" +
    "vec3 o=mix(dk*(.75+.35*lite),c,lit)*mix(vec3(.55,.66,.86),vec3(1.),ao);vec3 r=reflect(-E,n);float fr=pow(1.-max(dot(n,E),0.),3.5);" +
    "o=mix(o,env(r),clamp(gloss+fr*.30*shine,0.,.7));o+=pow(max(dot(r,L),0.),spec)*shine*.75*step(0.,d);o+=vec3(.30,.60,1.)*fr*(1.-lite)*.35;o=mix(o,vec3(1.),glow*.97);gl_FragColor=vec4(o,1.);}";
  /* one mesh from a few curved sheets: f(u, v) gives a point, and its neighbours give the way it faces */
  function helmet() {
    var v = [], ix = [], sq = function (x, e) { return (x < 0 ? -1 : 1) * Math.pow(Math.abs(x), e); };
    function sheet(g, U, V, f, out) {
      var at = v.length / 7, e = 1e-3; for (var j = 0; j <= V; j++) for (var i = 0; i <= U; i++) {
        var u = i / U, w = clamp(j / V, 0.004, 0.996), p = f(u, w), a = f(u + e, w), b = f(u - e, w), c = f(u, w + e), d = f(u, w - e), x = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], y = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
        var n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(n[0], n[1], n[2]) || 1, o = out(p); if (n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0) l = -l; v.push(p[0], p[1], p[2], n[0] / l, n[1] / l, n[2] / l, g);
        if (i < U && j < V) { var k = at + j * (U + 1) + i; ix.push(k, k + 1, k + U + 1, k + 1, k + U + 2, k + U + 1); }
      }
    }
    var self = function (p) { return p; };
    sheet(0, 96, 64, function (u, w) { var a = u * TAU, b = (w - 0.5) * Math.PI; return [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)]; }, self);
    [-1, 1].forEach(function (s) { sheet(1, 48, 28, function (u, w) { var a = u * TAU, t = w * Math.PI / 2, r = 0.33 * Math.pow(Math.max(0, Math.cos(t)), 0.5); return [s * (0.80 + 0.35 * Math.pow(Math.sin(t), 0.5)), -0.07 + r * Math.cos(a), r * Math.sin(a)]; }, function (p) { return [p[0] - s * 0.8, p[1] + 0.07, p[2]]; }); });
    sheet(2, 96, 40, function (u, w) { var a = u * TAU, t = (w - 0.5) * Math.PI, y = sq(Math.sin(t), 0.5), k = 0.775 * Math.pow(Math.max(0, Math.cos(t)), 0.3) * (1 - 0.045 * y); return [k * sq(Math.sin(a), 0.42), -0.975 + 0.2 * y, k * sq(Math.cos(a), 0.42)]; }, function (p) { return [p[0], (p[1] + 0.975) * 3, p[2]]; });
    sheet(3, 160, 16, function (u, w) { var a = u * TAU, t = w * TAU, r = 1.573 + 0.080 * Math.cos(t); return [Math.sin(a) * r, 0.042 * Math.sin(t), Math.cos(a) * r]; }, function (p) { var l = Math.hypot(p[0], p[2]); return [p[0] * (1 - 1.573 / l), p[1] * 3, p[2] * (1 - 1.573 / l)]; });
    return { v: new Float32Array(v), ix: new Uint16Array(ix) };
  }
  var MESH = null;
  /* turned to the side (y), then tipped (x), then rolled (z), as the columns WebGL wants */
  function turned(y, x, z) { var a = Math.cos(y), b = Math.sin(y), c = Math.cos(x), d = Math.sin(x), e = Math.cos(z), f = Math.sin(z); return [a * e - b * d * f, a * f + b * d * e, -b * c, -c * f, c * e, d, b * e + a * d * f, b * f - a * d * e, a * c]; }
  function model() {
    var c = document.createElement("canvas"), g = null; try { g = c.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true }); } catch (e) {}
    if (!g || !g.getExtension("OES_standard_derivatives")) return null;
    var sh = function (t, s) { var x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); return x; }, p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VS)); g.attachShader(p, sh(g.FRAGMENT_SHADER, "#extension GL_OES_standard_derivatives : enable\n" + FS)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) return null; g.useProgram(p);
    MESH = MESH || helmet(); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, MESH.v, g.STATIC_DRAW); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, MESH.ix, g.STATIC_DRAW);
    [["p", 3, 0], ["n", 3, 12], ["g", 1, 24]].forEach(function (x) { var l = g.getAttribLocation(p, x[0]); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, x[1], g.FLOAT, false, 28, x[2]); }); g.enable(g.DEPTH_TEST);
    var U = {}; ["A", "B", "lite", "wr", "mood", "caret", "eye"].forEach(function (n) { U[n] = g.getUniformLocation(p, n); });
    /* the helmet stands straighter than its ring, as in the logo */
    return function (size, face, tip, roll, look, wr, lite, eye) {
      size = clamp(Math.round(size), 8, 1900); if (c.width !== size) { c.width = c.height = size; g.viewport(0, 0, size, size); } if (g.isContextLost()) return null;
      g.uniformMatrix3fv(U.A, false, turned(face, tip * 0.55 + look, roll - LEAN + 0.03)); g.uniformMatrix3fv(U.B, false, turned(0, tip, roll)); g.uniform1f(U.lite, lite ? 1 : 0); g.uniform1f(U.wr, wr); g.uniform1f(U.mood, eye ? eye.mood : -1); g.uniform1f(U.caret, eye && eye.caret ? 1 : 0); if (eye) g.uniform3f(U.eye, eye.x, eye.y, eye.open);
      g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.drawElements(g.TRIANGLES, MESH.ix.length, g.UNSIGNED_SHORT, 0); return c;
    };
  }
  window.HubHelmet = { model: model, LEAN: LEAN, REST: Math.asin(0.3) };
})();
