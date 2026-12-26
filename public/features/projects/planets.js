/* The planets of the home page in 3D (WebGL): one small shader draws all of them on one hidden sheet, and each planet takes its own part of it, so that
   they stay ordinary links that can be pointed at, dragged and tabbed to. HomePlanets.make() gives draw(list, now, lite), or null where there is no WebGL.
   In the list: { cv: canvas, z: size in px, seed: 0 to 1, rgb: colour, moons: colours }. The canvas is WIDE times as wide as its planet: moons go round it */
(function () {
  "use strict";
  var WIDE = 1.56, COLS = 6;
  var VS = "attribute vec2 p;varying vec2 q;void main(){q=p*" + WIDE + ";gl_Position=vec4(p,0.,1.);}";
  var FS = "precision highp float;varying vec2 q;uniform vec3 C;uniform float T,S,px,lite;uniform vec4 M[3];uniform vec3 MC[3];" +
    "const vec3 NAVY=vec3(.016,.086,.169);" +
    "float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}" +
    "float no(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}" +
    "float fb(vec3 p){return no(p)*.55+no(p*2.1)*.29+no(p*4.3)*.16;}" +
    /* craters: a bowl with a rim round the nearest of some scattered points */
    "float cr(vec3 p){vec3 i=floor(p),f=fract(p);float d=9.,r=0.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 g=vec3(x,y,z),c=i+g;float k=h(c+3.7);vec3 o=g+.25+.5*vec3(h(c),h(c+1.3),h(c+2.9))-f;float w=.16+.34*k,e=length(o)/w;if(k>.38&&e<d){d=e;}}return d>1.35?0.:d<1.?-(1.-d*d)*.9+.28*smoothstep(.7,1.,d):.28*(1.-smoothstep(1.,1.35,d));}" +
    /* how high the ground is: bands of cloud, craters, or land and sea */
    "float kind(){return floor(fract(S*7.31)*3.);}" +
    "float up(vec3 p){float k=kind();vec3 s=p+S*31.;if(k<.5)return sin(p.y*8.5+fb(s*2.2)*4.2)*.5+.5;if(k<1.5)return cr(s*1.55);return smoothstep(.44,.56,fb(s*1.9));}" +
    "vec3 lamp(vec3 a,vec3 dk,vec3 n,float gloss){vec3 L=normalize(vec3(-.5,.66,.62)),r=reflect(vec3(0.,0.,-1.),n);float d=dot(n,L),l=smoothstep(-.38,.62,d),f=pow(1.-max(n.z,0.),3.);vec3 o=mix(dk,a,l);o+=vec3(1.)*pow(max(dot(r,L),0.),26.)*gloss*step(0.,d);return o+mix(vec3(.35,.62,1.),vec3(.7,.85,1.),lite)*f*(.16+.5*l);}" +
    "void main(){vec4 o=vec4(0.);float r2=dot(q,q),r=sqrt(r2),zz=-9.;" +
      /* a thin air around it, on the side of the light */
      "float air=exp(-max(r-1.,0.)*11.)*(.5+.5*dot(q/max(r,.01),normalize(vec2(-.5,.66))))*.42*(1.-.5*lite);o=vec4(mix(C,vec3(1.),.25)*air,air);" +
      "if(r<1.+px){float z=sqrt(max(0.,1.-r2));vec3 n=vec3(q,z);if(r>1.)n.xy/=r;zz=z;" +
        "float ct=cos(T),st=sin(T),ca=.921,sa=.389;vec3 a=vec3(n.x*ca+n.y*sa,n.y*ca-n.x*sa,n.z),g=vec3(a.x*ct-a.z*st,a.y,a.x*st+a.z*ct);" +
        "float k=kind(),u=up(g),e=.03;vec3 b=vec3(up(g+vec3(e,0,0))-u,up(g+vec3(0,e,0))-u,up(g+vec3(0,0,e))-u)/e;b=vec3(b.x*ct+b.z*st,b.y,b.z*ct-b.x*st);b=vec3(b.x*ca-b.y*sa,b.y*ca+b.x*sa,b.z);" +
        "vec3 m=normalize(n-(b-n*dot(b,n))*(k<.5?.018:k<1.5?.20:.045)),c=C;" +
        "if(k<.5)c=mix(mix(C*C,C,.45),mix(C,vec3(1.),.22),u);else if(k<1.5)c=mix(C,C*C*.8,clamp(-u*.95,0.,.85)+.25*fb(g*5.));else{c=mix(mix(C*C,C,.3),mix(C,vec3(1.),.14),u);float w=smoothstep(.55,.72,fb(g*vec3(2.,4.4,2.)+S*9.+vec3(T*.25,0.,0.)));c=mix(c,mix(C,vec3(1.),.72),w*.75);}" +
        "vec3 v=lamp(c,mix(c*c,NAVY,.62-.16*lite),m,k>1.5?.34*(1.-u)+.10:.24);float al=1.-smoothstep(1.-px,1.+px,r);o=mix(o,vec4(v,1.),al);}" +
      "for(int i=0;i<3;i++){vec4 w=M[i];if(w.w<=0.)continue;vec2 d=(q-w.xy)/w.w;float l=length(d),x=px/w.w;if(l<1.+x&&w.z>(r<1.?zz:-9.)){vec3 n=normalize(vec3(d,sqrt(max(0.001,1.-l*l))));vec3 v=lamp(MC[i],mix(MC[i],NAVY,.75),n,.3);o=mix(o,vec4(v,1.),1.-smoothstep(1.-x,1.+x,l));}}" +
      "gl_FragColor=o;}";

  function make() {
    var c = document.createElement("canvas"), g = null; try { g = c.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true }); } catch (e) {} if (!g) return null;
    var sh = function (t, s) { var x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); return x; }, p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VS)); g.attachShader(p, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) return null; g.useProgram(p);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); var l = g.getAttribLocation(p, "p"); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, 2, g.FLOAT, false, 0, 0); g.enable(g.SCISSOR_TEST);
    var U = {}; ["C", "T", "S", "px", "lite", "M", "MC"].forEach(function (n) { U[n] = g.getUniformLocation(p, n); });
    return function (list, now, lite) {
      if (!list.length || g.isContextLost()) return false; var D = Math.min(2, devicePixelRatio || 1), cell = 0;
      list.forEach(function (b) { b.px = Math.max(16, Math.round(b.z * WIDE * D)); cell = Math.max(cell, b.px); }); var w = COLS * cell, hi = Math.ceil(list.length / COLS) * cell; if (c.width < w || c.height < hi) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, hi); }
      g.uniform1f(U.lite, lite ? 1 : 0);
      list.forEach(function (b, i) {
        var x = i % COLS * cell, y = Math.floor(i / COLS) * cell, m = [], mc = []; b.sx = x; b.sy = c.height - y - b.px; g.viewport(x, y, b.px, b.px); g.scissor(x, y, b.px, b.px); g.uniform3fv(U.C, b.rgb); g.uniform1f(U.S, b.seed); g.uniform1f(U.T, now * (.13 + b.seed * .12) + b.seed * 9); g.uniform1f(U.px, 1.1 * WIDE * 2 / b.px);
        for (var j = 0; j < 3; j++) { var a = now * .45 + j * 2.094 + b.seed * 6, t = b.moons[j]; m.push(Math.cos(a) * 1.32, -Math.sin(a) * .42 + Math.cos(a) * .22, Math.sin(a) * 1.25, t ? .19 : 0); mc = mc.concat(t || [0, 0, 0]); }
        g.uniform4fv(U.M, m); g.uniform3fv(U.MC, mc); g.drawArrays(g.TRIANGLES, 0, 3);
      });
      list.forEach(function (b) { if (b.cv.width !== b.px) b.cv.width = b.cv.height = b.px; var k = b.cv.getContext("2d"); k.clearRect(0, 0, b.px, b.px); k.drawImage(c, b.sx, b.sy, b.px, b.px, 0, 0, b.px, b.px); }); return true;
    };
  }
  window.HomePlanets = { make: make };
})();
