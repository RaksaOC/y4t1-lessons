/* Music for studying. HubMusic.open() shows one card at the bottom of the page: the player, with the library unfolding above it.
   - Sounds (white noise, rain, waves…) are made right here: they never stop, need no account and work offline.
   - Spotify needs connecting first: "Connect with Spotify" opens Spotify's own sign-in page in a new tab. The app never sees the account; the
     sign-in stays between the browser and Spotify. Its playlists only show once whole songs can play here, and its own player is the one in the card.
     Spotify tells a track's length the moment it starts, and previews are under 31 seconds: one is paused before it makes a sound.
     Safari, Firefox and every browser on an iPhone keep Spotify's sign-in away from players inside other sites, and Spotify's doesn't ask for
     access, so it can never be connected there: the playlists open in Spotify itself instead (one tab, used again).
   Kept in localStorage: "hub-music" (last choice, volume, your links) and, for this device only, "sync:spotify" (connected here, cover pictures). */
(function () {
  "use strict";
  if (window.top !== window.self || window.HubMusic) return;
  var KEY = "hub-music", S = {}; try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {} S.mine = Array.isArray(S.mine) ? S.mine : [];
  var keep = function () { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }, esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var SOUNDS = [["white", "White noise", "#adb5bd"], ["pink", "Pink noise", "#f06595"], ["brown", "Brown noise", "#a0714f"], ["rain", "Rain", "#4dabf7"], ["waves", "Waves", "#15aabf"], ["wind", "Wind", "#69db7c"]];
  var LISTS = [["Focus", [["37i9dQZF1DWZeKCadgRdKQ", "Deep Focus"], ["37i9dQZF1DX8NTLI2TtZa6", "Intense Studying"], ["37i9dQZF1DX3PFzdbtx1Us", "Music for Concentration"], ["37i9dQZF1DX9sIqqvKsjG8", "Instrumental Study"], ["37i9dQZF1DWXLeA8Omikj7", "Brain Food"], ["37i9dQZF1DX5trt9i14X7j", "Coding Mode"], ["37i9dQZF1DX692WcMwL2yW", "All-Nighter"]]],
    ["Lofi", [["37i9dQZF1DWWQRwui0ExPn", "lofi beats"], ["37i9dQZF1DX8Uebhn9wzrS", "chill lofi study beats"], ["37i9dQZF1DWYoYGBbGKurt", "lofi chill"]]],
    ["Noise and nature", [["37i9dQZF1DWUZ5bk6qqDSy", "White Noise 10 Hours"], ["37i9dQZF1DX4hpot8sYudB", "Brown Noise"], ["37i9dQZF1DX8ymr6UES7vc", "Rain Sounds"], ["37i9dQZF1DXbcPC6Vvqudd", "Night Rain"], ["37i9dQZF1DWV90ZWj21ygB", "Sounds of the Ocean"], ["37i9dQZF1DX4PP3DA4J0N8", "Nature Sounds"]]],
    ["Piano, classical, jazz", [["37i9dQZF1DX4sWSpwq3LiO", "Peaceful Piano"], ["37i9dQZF1DXd5zUwdn6lPb", "Classical Focus"], ["37i9dQZF1DWWEJlAGA9gs0", "Classical Essentials"], ["37i9dQZF1DX0SM0LYsmbMT", "Jazz Vibes"], ["37i9dQZF1DX6ziVCJnEm59", "Your Favorite Coffeehouse"]]],
    ["Calm", [["37i9dQZF1DX3Ogo9pFvBkY", "Ambient Relaxation"], ["37i9dQZF1DWSiZVO2J6WeI", "Dreamy Vibes"], ["37i9dQZF1DWZd79rJ6a7lp", "Sleep"]]]];
  var IC = { play: '<path d="M8 5l11 7-11 7z" fill="currentColor"/>', pause: '<path d="M8.5 5.5v13M15.5 5.5v13" stroke-width="3.4"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', fold: '<path d="M6 9.5l6 6 6-6"/>', note: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>', plus: '<path d="M12 5v14M5 12h14"/>', vol: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6"/>' };
  IC.out = '<path d="M9 6h9v9M18 6L6.5 17.5"/>'; IC.list = '<path d="M4 6h11M4 12h11M4 18h7"/><path d="M17 15v-9l4-1"/><circle cx="15.5" cy="17.5" r="2.5"/>';
  IC.spotify = '<circle cx="12" cy="12" r="10" fill="currentColor" stroke="none"/><path d="M7 9.5c3.4-1 7.1-.7 10.1 1M7.5 12.7c2.8-.8 5.8-.5 8.2.9M8.1 15.7c2.2-.6 4.4-.4 6.3.7" stroke="var(--sp-arc,#1ed760)" stroke-width="1.7"/>';
  var svg = function (k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[k] + "</svg>"; };
  var root = null, box = null, bar = null, now = null, playing = false, spot = null, apiP = null, tab = "s", preview = function (d) { return d && d.duration > 0 && d.duration < 31000; };
  var DK = "sync:spotify", D = {}; try { D = JSON.parse(localStorage.getItem(DK)) || {}; } catch (e) {} D.covers = D.covers || {}; delete S.full;
  var keepD = function () { try { localStorage.setItem(DK, JSON.stringify(D)); } catch (e) {} }, look = "", checkP = null; /* look: "" | "checking" | "no" | "net" */
  var SP_LOGIN = "https://accounts.spotify.com/login?continue=" + encodeURIComponent("https://open.spotify.com/");
  function css() {
    if (document.getElementById("hm-css")) return; var s = document.createElement("style"); s.id = "hm-css";
    s.textContent = ".hm{--acc:var(--hi,var(--ink));--on-acc:var(--on-hi,var(--bg));--ln:var(--nb,var(--line,rgba(128,128,128,.35)));position:fixed;z-index:57;left:8px;bottom:14px;width:calc(100vw - 16px);display:flex;flex-direction:column;box-sizing:border-box;overflow:hidden;font-family:var(--f-body,system-ui);color:var(--ink);background:var(--bg);border:1px solid var(--ln);border-radius:20px;box-shadow:0 16px 50px rgba(0,0,0,.34);animation:hm-in .18s ease-out}.hm.lib{z-index:94}.hm[hidden],.hm [hidden]{display:none!important}@keyframes hm-in{from{opacity:0;transform:translateY(12px)}}.hm *{box-sizing:border-box}.hm svg{width:17px;height:17px;display:block}.hm button{font:650 13px var(--f-body,system-ui);color:inherit;cursor:pointer;border:0;background:none;padding:0}.hm button:focus-visible{outline:2px solid var(--acc);outline-offset:1px}" +
      /* the library */
      ".hm-top{display:flex;flex-direction:column;min-height:0;animation:hm-up .16s ease-out}@keyframes hm-up{from{opacity:0;transform:translateY(8px)}}.hm-h{display:flex;align-items:center;gap:8px;padding:10px 10px 10px}.hm-i{width:36px;height:36px;display:grid;place-items:center;border-radius:10px;flex:none}.hm-i:hover,.hm-i[aria-expanded=true]{background:color-mix(in srgb,var(--ink) 11%,transparent)!important}.hm-seg{flex:1;display:flex;padding:3px;border-radius:12px;background:var(--surface-2)}.hm-seg button{flex:1;padding:8px;border-radius:9px;font-size:13px}.hm-seg button[aria-pressed=true]{background:var(--bg);box-shadow:0 1px 3px rgba(0,0,0,.22)}" +
      ".hm-b{overflow-y:auto;overscroll-behavior:contain;padding:2px 12px 14px;min-height:0}.hm-g{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px}.hm-g button{display:grid;justify-items:center;gap:8px;padding:14px 4px 11px;border-radius:13px;background:var(--surface-2);font-size:12px}.hm-g button i{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:color-mix(in srgb,var(--c) 30%,var(--bg));color:color-mix(in srgb,var(--c) 70%,var(--ink))}.hm-g button:hover,.hm-g button.on{background:color-mix(in srgb,var(--c) 20%,var(--surface-2))}.hm-g button.on{box-shadow:inset 0 0 0 2px var(--c)}.hm.slim .hm-g{grid-template-columns:repeat(3,minmax(0,1fr))}" +
      ".hm-v{display:flex;align-items:center;gap:10px;margin:12px 4px 0;color:var(--muted)}.hm-v input,.hm-sn input{flex:1;accent-color:var(--acc);margin:0;min-width:0}.hm h5{margin:16px 2px 8px;font:700 12px var(--f-body,system-ui);color:var(--muted);letter-spacing:0;text-transform:none}.hm-b>h5:first-child{margin-top:4px}" +
      ".hm-c{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px 10px}.hm.slim .hm-c{grid-template-columns:repeat(3,minmax(0,1fr))}.hm-c>div{position:relative;min-width:0}.hm-c .p{display:block;width:100%;text-align:left}.hm-c .p i{position:relative;display:block;aspect-ratio:1;border-radius:11px;background:var(--surface-2) center/cover;overflow:hidden;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--ink) 8%,transparent)}.hm-c em{position:absolute;right:7px;bottom:7px;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;background:#1ed760;color:#000;box-shadow:0 4px 12px rgba(0,0,0,.35);opacity:0;transform:translateY(5px);transition:opacity .14s,transform .14s}.hm-c .p:hover em,.hm-c .p:focus-visible em,.hm-c .on em{opacity:1;transform:none}.hm-c .p span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin:6px 1px 0;font-size:12px;line-height:1.3}.hm-c .on .p i{box-shadow:0 0 0 2.5px #1ed760}" +
      ".hm-del{position:absolute!important;top:5px;right:5px;width:24px;height:24px;border-radius:50%;display:grid!important;place-items:center;background:rgba(0,0,0,.6)!important;color:#fff!important;opacity:0}.hm-c>div:hover .hm-del,.hm-del:focus-visible{opacity:1}.hm-del svg{width:12px!important;height:12px!important}@media (hover:none){.hm-c em,.hm-del{opacity:1;transform:none}}" +
      ".hm-a{display:flex;gap:6px}.hm-a input{flex:1;min-width:0;font:13px var(--f-body,system-ui);padding:9px 12px;border:1px solid var(--ln);border-radius:11px;background:var(--bg);color:var(--ink)}.hm-a button{background:var(--acc)!important;color:var(--on-acc)!important;border-radius:11px;width:40px;display:grid;place-items:center}" +
      /* connecting Spotify, in Spotify's green */
      ".hm-cn{display:flex;align-items:center;gap:14px;padding:12px 6px 6px 8px}.hm-cn>div:nth-child(2){flex:1;min-width:0;display:grid;justify-items:start;gap:2px}.hm-cn b{font-size:15.5px}.hm-lg{--sp-arc:var(--bg);color:#1ed760;flex:none}.hm .hm-lg svg{width:46px;height:46px}.hm.slim .hm-lg:not(.wait){display:none}.hm-lg.wait{animation:hm-w 1s infinite alternate ease-in-out}@keyframes hm-w{to{opacity:.35}}.hm .hm-sign{--sp-arc:#1ed760;display:inline-flex;align-items:center;justify-content:center;gap:9px;height:44px;padding:0 22px 0 16px;border-radius:99px;background:#1ed760;color:#000;font-weight:700;font-size:14px;white-space:nowrap}.hm .hm-sign svg{width:22px;height:22px}.hm .hm-sign:hover{background:#3be477}.hm-ag{display:flex;flex-wrap:wrap;justify-content:center;gap:2px}.hm-cn .hm-ag{justify-content:flex-start;margin-left:-9px}.hm .hm-sign{flex:none}.hm-sign span{margin-left:-9px}.hm.slim .hm-sign span{display:none}.hm .hm-again{font-size:12.5px;padding:5px 9px;border-radius:99px;color:var(--muted)}.hm .hm-again:hover{background:var(--surface-2);color:var(--ink)}" +
      /* the player: Spotify's own, or ours for a sound; the two buttons sit in the same block */
      ".hm-bar{display:flex;gap:6px;padding:6px;flex:none}.hm.lib .hm-bar{border-top:1px solid var(--ln)}.hm-sp{flex:1;min-width:0;height:80px;border-radius:14px;overflow:hidden;background:var(--surface-2)}.hm-sp iframe{display:block;border:0;width:100%!important;height:80px!important}.hm-sn{flex:1;min-width:0;display:flex;align-items:center;gap:12px;height:80px;padding:0 16px 0 14px;border-radius:14px;background:color-mix(in srgb,var(--c,#888) 16%,var(--surface-2))}.hm .hm-pp{width:50px;height:50px;border-radius:50%;display:grid;place-items:center;flex:none;background:color-mix(in srgb,var(--c,#888) 36%,var(--bg));color:color-mix(in srgb,var(--c,#888) 70%,var(--ink))}.hm-pp svg{width:20px!important;height:20px!important}.hm-t{min-width:0;flex:1 1 auto;display:grid;gap:2px}.hm-t b,.hm-t small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.hm-t b{font-size:14.5px}.hm-t small{font-size:12px;color:var(--muted)}.hm-sn label{display:flex;align-items:center;gap:8px;flex:0 1 160px;min-width:80px;color:var(--muted)}.hm.slim .hm-sn label{display:none}" +
      ".hm-x{display:flex;flex-direction:column;justify-content:space-between;flex:none;padding:2px;border-radius:14px;background:var(--surface-2)}.hm-x .hm-i{width:38px;height:37px;border-radius:12px}@media (prefers-reduced-motion:reduce){.hm,.hm-top{animation:none}}@media print{.hm{display:none!important}}";
    document.head.appendChild(s);
  }
  /* ---------- sounds made here ---------- */
  var ac = null, out = null, nodes = [];
  function noise(kind) { /* 12 seconds that loop without a click */
    var n = ac.sampleRate * 12, f = ac.sampleRate, b = ac.createBuffer(2, n, ac.sampleRate); for (var ch = 0; ch < 2; ch++) { var d = b.getChannelData(ch), x = new Float32Array(n + f), a = [0, 0, 0, 0, 0, 0, 0], l = 0; for (var i = 0; i < n + f; i++) { var w = Math.random() * 2 - 1; if (kind === "white") x[i] = w * 0.35; else if (kind === "pink") { a[0] = 0.99886 * a[0] + w * 0.0555179; a[1] = 0.99332 * a[1] + w * 0.0750759; a[2] = 0.969 * a[2] + w * 0.153852; a[3] = 0.8665 * a[3] + w * 0.3104856; a[4] = 0.55 * a[4] + w * 0.5329522; a[5] = -0.7616 * a[5] - w * 0.016898; x[i] = (a[0] + a[1] + a[2] + a[3] + a[4] + a[5] + a[6] + w * 0.5362) * 0.09; a[6] = w * 0.115926; } else { l = (l + 0.02 * w) / 1.02; x[i] = l * 2.6; } } for (i = 0; i < n; i++) d[i] = i < f ? x[i] * Math.sqrt(i / f) + x[n + i] * Math.sqrt(1 - i / f) : x[i]; } return b;
  }
  function src(kind) { var s = ac.createBufferSource(); s.buffer = noise(kind); s.loop = true; s.start(); nodes.push(s); return s; }
  function filt(type, f, q) { var b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; return b; }
  function lfo(param, hz, depth) { var o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = hz; g.gain.value = depth; o.connect(g).connect(param); o.start(); nodes.push(o); }
  function silence() { nodes.forEach(function (n) { try { n.stop(); } catch (e) {} }); nodes = []; if (out) { out.disconnect(); out = null; } }
  function sound(id) {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); silence(); out = ac.createGain(); out.gain.setValueAtTime(0.0001, ac.currentTime); out.gain.linearRampToValueAtTime(vol(), ac.currentTime + 0.8); out.connect(ac.destination); var g = ac.createGain();
    if (id === "rain") { var h = ac.createGain(); h.gain.value = 0.55; src("white").connect(filt("highpass", 1400)).connect(filt("lowpass", 9000)).connect(h).connect(out); lfo(h.gain, 0.13, 0.08); g.gain.value = 0.5; src("brown").connect(filt("lowpass", 500)).connect(g).connect(out); }
    else if (id === "waves") { g.gain.value = 0.55; lfo(g.gain, 0.09, 0.4); var p = filt("lowpass", 900); lfo(p.frequency, 0.09, 500); src("pink").connect(p).connect(g).connect(out); var r = ac.createGain(); r.gain.value = 0.35; src("brown").connect(r).connect(out); }
    else if (id === "wind") { g.gain.value = 0.9; var q = filt("bandpass", 420, 0.9); lfo(q.frequency, 0.07, 220); lfo(q.frequency, 0.19, 70); lfo(g.gain, 0.11, 0.35); src("pink").connect(q).connect(g).connect(out); }
    else src(id).connect(out);
  }
  function vol() { return Math.pow((S.vol == null ? 60 : S.vol) / 100, 1.6); }
  /* ---------- Spotify ---------- */
  function api() { if (!apiP) apiP = new Promise(function (ok, no) { var was = window.onSpotifyIframeApiReady; window.onSpotifyIframeApiReady = function (A) { if (was) was(A); ok(A); }; var s = document.createElement("script"); s.src = "https://open.spotify.com/embed/iframe-api/v1"; s.async = true; s.onerror = function () { apiP = null; no(); }; document.head.appendChild(s); }); return apiP; }
  function spotify(uri) {
    mkBar(); var f = bar.querySelector(".hm-sp"); if (spot) { spot.loadUri(uri); spot.play(); return; } f.innerHTML = "<div></div>";
    api().then(function (A) {
      if (!now || now.k !== "sp" || !bar) return;
      A.createController(f.firstChild, { uri: uri, width: "100%", height: 80 }, function (c) {
        spot = c; c.addListener("ready", function () { if (now && now.k === "sp") c.play(); });
        c.addListener("playback_update", function (e) {
          var d = e.data || {}; if (preview(d) && !D.long) { c.pause(); return lost(); }
          if (d.duration > 31000 && !D.long) { D.long = true; D.on = true; keepD(); }
          if (now && now.k === "sp") { var on = !d.isPaused; if (on !== playing) { playing = on; paint(); } }
        });
      });
    }, function () { toast(navigator.onLine ? "Spotify couldn\u2019t be reached. It may be blocked on this network." : "Spotify needs the internet. The sounds work offline."); stop(); });
  }
  /* signed out of Spotify since last time: back to the Connect button, not to previews */
  function lost() { D.on = D.long = false; keepD(); look = "no"; now = null; playing = false; dropSpot(); open("p"); toast("Connect Spotify again to keep listening."); }
  /* can whole songs play here? Starts a song off screen, reads its length and pauses it at once */
  function check() {
    if (checkP) return checkP; look = "checking"; paint();
    checkP = new Promise(function (ok) {
      var h = document.createElement("div"), c = null, done = function (v) { if (!h) return; clearTimeout(t); try { if (c) { c.pause(); c.destroy(); } } catch (e) {} h.remove(); h = null; ok(v); }, t = setTimeout(function () { done("no"); }, 9000);
      h.style.cssText = "position:fixed;left:-2000px;top:0;width:320px;height:80px;opacity:0;pointer-events:none"; h.setAttribute("aria-hidden", "true"); h.innerHTML = "<div></div>"; document.body.appendChild(h);
      api().then(function (A) { if (h) A.createController(h.firstChild, { uri: "spotify:playlist:" + LISTS[1][1][0][0], width: "100%", height: 80 }, function (k) { c = k; k.addListener("ready", function () { k.play(); }); k.addListener("playback_update", function (e) { var d = e.data || {}; if (d.duration > 0) { k.pause(); done(preview(d) ? "no" : "yes"); } }); }); }, function () { done("net"); });
    }).then(function (v) { checkP = null; D.on = v === "yes"; keepD(); look = v === "yes" ? "" : v; paint(); return v; });
    return checkP;
  }
  function dropSpot() { if (spot) { try { spot.destroy(); } catch (e) {} spot = null; } if (bar) bar.querySelector(".hm-sp").innerHTML = ""; }
  /* Spotify's own sign-in page, in a normal tab that knows nothing about this one: in a pop-up, signing in through Facebook or Google can get
     stuck talking to the page that opened it. Every time the person comes back here, it checks again until it's connected. */
  var tried = false, last = 0;
  /* where the embedded player can't see the person's Spotify sign-in, whatever they do */
  var UA = navigator.userAgent, SHUT = /iP(hone|ad|od)|Firefox|FxiOS/.test(UA) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) || (/Safari\//.test(UA) && !/Chrom(e|ium)|Android|Edg|OPR/.test(UA));
  var outside = function () { return SHUT || !!D.out; };
  function away(uri) { var q = uri.split(":"); window.open("https://open.spotify.com/" + q[1] + "/" + q[2], "studyhub-spotify"); }
  function signIn() { window.open(SP_LOGIN, "_blank", "noopener,noreferrer"); tried = true; look = "no"; paint(); }
  function back() { if (!tried || D.on || document.hidden || checkP || Date.now() - last < 2500) return; last = Date.now(); setTimeout(check, 500); }
  addEventListener("focus", back); document.addEventListener("visibilitychange", back);
  function link(t) { var m = String(t).match(/(?:open\.spotify\.com\/(?:intl-\w+\/)?(?:embed\/)?|spotify:)(playlist|album|track|artist|episode|show)[\/:]([A-Za-z0-9]{22})/); return m ? "spotify:" + m[1] + ":" + m[2] : null; }
  function toast(t) { var d = document.createElement("div"); d.className = "acct-toast"; d.setAttribute("role", "status"); d.textContent = t; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 4200); }
  /* ---------- playing ---------- */
  function play(k, id, name) {
    if (k === "sp" && outside()) return away(id);
    if (now && now.k === k && now.id === id) return toggle(); if (k === "sn") { if (spot) spot.pause(); sound(id); playing = true; } else { silence(); playing = false; }
    now = { k: k, id: id, name: name }; S.last = now; keep(); if (k === "sp") spotify(id); if (navigator.mediaSession) try { navigator.mediaSession.metadata = new MediaMetadata({ title: name, artist: "Spacebar" }); } catch (e) {} paint();
  }
  function toggle() { if (!now) return; if (now.k === "sp") { if (spot) spot.togglePlay(); else spotify(now.id); return; } if (playing) { silence(); playing = false; } else { sound(now.id); playing = true; } paint(); }
  function stop() { silence(); dropSpot(); now = null; playing = false; fold(); }
  function fold() { if (box) box.hidden = true; paint(); }
  function soundOf(id) { return SOUNDS.filter(function (s) { return s[0] === id; })[0] || [id, id, "#888"]; }
  /* ---------- the card: the library on top, the player under it ---------- */
  function mkBar() {
    if (root) return; css(); root = document.createElement("div"); root.className = "hm"; root.hidden = true; root.setAttribute("role", "region"); root.setAttribute("aria-label", "Music");
    root.innerHTML = '<div class="hm-top" hidden><div class="hm-h"><div class="hm-seg"><button type="button" data-tab="s">Sounds</button>' + (SHARE ? "" : '<button type="button" data-tab="p">Spotify</button>') + '</div><button type="button" class="hm-i" data-m="fold" aria-label="Close" title="Close">' + svg("x") + '</button></div><div class="hm-b"></div></div>' +
      '<div class="hm-bar" hidden><div class="hm-sp" hidden></div><div class="hm-sn" hidden><button type="button" class="hm-pp" data-m="pp"></button><div class="hm-t"><b></b><small>Works offline</small></div><label>' + svg("vol") + '<input type="range" min="0" max="100" aria-label="Volume"></label></div>' +
      '<div class="hm-x"><button type="button" class="hm-i" data-m="lib" aria-label="Library" title="Library">' + svg("list") + '</button><button type="button" class="hm-i" data-m="stop" aria-label="Stop the music" title="Stop">' + svg("x") + "</button></div></div>";
    document.body.appendChild(root); box = root.querySelector(".hm-top"); bar = root.querySelector(".hm-bar");
    root.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return; var d = b.dataset, m = d.m; if (d.tab) { tab = d.tab; paint(); } if (d.s) play("sn", d.s, d.n); if (d.sp) play("sp", d.sp, d.n); if (d.del) { S.mine = S.mine.filter(function (x) { return x[0] !== d.del; }); keep(); paint(); }
      if (m === "pp") toggle(); if (m === "stop") stop(); if (m === "lib") open(); if (m === "add") add(); if (m === "fold") fold(); if (m === "sign") signIn(); if (m === "again") check(); if (m === "out") { D.out = true; keepD(); paint(); } if (m === "in") { D.out = false; keepD(); look = "no"; paint(); }
    });
    root.addEventListener("input", function (e) { if (e.target.type === "range") setVol(+e.target.value); });
    root.addEventListener("keydown", function (e) { e.stopPropagation(); if (e.key === "Enter" && e.target.closest(".hm-a")) add(); if (e.key === "Escape") fold(); });
    document.addEventListener("pointerdown", function (e) { if (!box.hidden && !root.contains(e.target)) fold(); }, true);
    addEventListener("resize", place);
    var n = document.documentElement.getAttribute("data-app") === "notes" && document.getElementById("main"); if (n && window.ResizeObserver) new ResizeObserver(place).observe(n);
    new MutationObserver(function () { requestAnimationFrame(place); }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] }); /* a lesson's AI panel opened or closed */
  }
  /* a share page lets no other site in, so there only the sounds */
  var SHARE = document.documentElement.getAttribute("data-app") === "share";
  function setVol(v) { S.vol = v; keep(); if (out) out.gain.setTargetAtTime(vol(), ac.currentTime, 0.05); document.querySelectorAll('.hm input[type=range]').forEach(function (r) { if (+r.value !== v) r.value = v; }); }
  /* The card sits at the bottom middle of the page you read: the note in the workspace (between the list, split view and a docked AI panel),
     the lesson beside an open AI panel. The focus timer moves up if it would sit under it. */
  function area() {
    var notes = document.documentElement.getAttribute("data-app") === "notes", m = notes && document.getElementById("main"), r = m && m.getBoundingClientRect(), ai = !notes && document.documentElement.classList.contains("lai-on") && document.getElementById("lai"), foot = notes && document.querySelector(".foot"), f = foot && foot.getBoundingClientRect(), dk = !notes && document.querySelector('.ann-dock[data-side="bottom"]:not([hidden])'); if (dk) f = dk.getBoundingClientRect(); /* the annotate toolbar at the bottom of a lesson */
    return { l: r && r.width > 200 ? r.left : 0, r: r && r.width > 200 ? r.right : ai ? ai.getBoundingClientRect().left : document.documentElement.clientWidth, b: f && f.height ? innerHeight - f.top + 8 : 12 };
  }
  function place() {
    if (!root || root.hidden) return; var a = area(), w = Math.min(640, a.r - a.l - 16); root.classList.toggle("slim", w < 520);
    root.style.width = w + "px"; root.style.left = a.l + (a.r - a.l - w) / 2 + "px"; root.style.bottom = "calc(env(safe-area-inset-bottom,0px) + " + a.b + "px)"; root.style.maxHeight = Math.min(640, innerHeight - a.b - 12) + "px";
    var br = root.getBoundingClientRect(), fz = document.querySelector(".fz:not([hidden])"); if (!fz || !box.hidden) return; var r = fz.getBoundingClientRect(); if (r.bottom > br.top - 6 && r.top < br.bottom && r.right > br.left && r.left < br.right) fz.style.top = Math.max(6, br.top - r.height - 10) + "px";
  }
  function paint() {
    if (now) mkBar(); if (!root) return;
    bar.hidden = !now; root.hidden = !now && box.hidden; root.classList.toggle("lib", !box.hidden); root.querySelector(".hm-h>.hm-i").hidden = !!now;
    if (now) {
      var sp = now.k === "sp", snEl = bar.querySelector(".hm-sn"); bar.querySelector(".hm-sp").hidden = !sp; snEl.hidden = sp;
      if (!sp) { var s = soundOf(now.id), pp = bar.querySelector(".hm-pp"); snEl.style.setProperty("--c", s[2]); snEl.querySelector("b").textContent = now.name; pp.innerHTML = svg(playing ? "pause" : "play"); pp.title = playing ? "Pause" : "Play"; pp.setAttribute("aria-label", pp.title); snEl.querySelector("input").value = S.vol == null ? 60 : S.vol; }
      var lb = bar.querySelector('[data-m="lib"]'); lb.setAttribute("aria-expanded", !box.hidden); lb.title = box.hidden ? "Library" : "Close the library"; lb.setAttribute("aria-label", lb.title);
    }
    place();
    if (box.hidden) return; box.querySelectorAll("[data-tab]").forEach(function (x) { x.setAttribute("aria-pressed", x.dataset.tab === tab); });
    var is = function (k, id) { return now && now.k === k && now.id === id; }, item = function (uri, n, del) { var on = is("sp", uri), c = D.covers[uri]; return '<div class="' + (on ? "on" : "") + '"><button type="button" class="p" data-sp="' + esc(uri) + '" data-n="' + esc(n) + '" title="' + esc(n) + (outside() ? ": open in Spotify" : "") + '"><i' + (c ? ' style="background-image:url(' + esc(c) + ')"' : ' data-cv="' + esc(uri) + '"') + "><em>" + svg(outside() ? "out" : on && playing ? "pause" : "play") + "</em></i><span>" + esc(n) + "</span></button>" + (del ? '<button type="button" class="hm-del" data-del="' + esc(uri) + '" aria-label="Remove ' + esc(n) + '" title="Remove">' + svg("x") + "</button>" : "") + "</div>"; };
    var b2 = box.querySelector(".hm-b"), y = b2.scrollTop, typed = b2.querySelector(".hm-a input"); typed = typed ? typed.value : "";
    b2.innerHTML = tab === "s" ? '<div class="hm-g">' + SOUNDS.map(function (s) { var on = is("sn", s[0]); return '<button type="button" data-s="' + s[0] + '" data-n="' + s[1] + '" class="' + (on ? "on" : "") + '" style="--c:' + s[2] + '"><i>' + svg(on && playing ? "pause" : "play") + "</i>" + s[1] + "</button>"; }).join("") + '</div>' + (now && now.k === "sn" && !root.classList.contains("slim") ? "" : '<label class="hm-v">' + svg("vol") + '<input type="range" min="0" max="100" value="' + (S.vol == null ? 60 : S.vol) + '" aria-label="Volume"></label>')
      : !D.on && !outside() ? connect() : '<div class="hm-a"><input class="ta-plain" placeholder="Paste a Spotify link" aria-label="Spotify link" value="' + esc(typed) + '"><button type="button" data-m="add" aria-label="Add">' + svg("plus") + "</button></div>" + (S.mine.length ? '<h5>Yours</h5><div class="hm-c">' + S.mine.map(function (x) { return item(x[0], x[1], 1); }).join("") + "</div>" : "") + LISTS.map(function (g) { return "<h5>" + esc(g[0]) + '</h5><div class="hm-c">' + g[1].map(function (x) { return item("spotify:playlist:" + x[0], x[1]); }).join("") + "</div>"; }).join("") + (D.out && !SHUT ? '<div class="hm-ag" style="margin-top:12px"><button type="button" class="hm-again" data-m="in">Connect Spotify here</button></div>' : ""); b2.scrollTop = y; covers(b2); place(); if (tab === "p" && !D.on && !outside() && !look && navigator.onLine) check();
  }
  /* before it's connected: one button, nothing else */
  function connect() {
    if (look === "checking") return '<div class="hm-cn"><div class="hm-lg wait">' + svg("spotify") + "</div><div><b>Checking Spotify\u2026</b></div></div>";
    return '<div class="hm-cn"><div class="hm-lg">' + svg("spotify") + "</div><div><b>" + (look === "net" ? "Spotify can\u2019t be reached" : tried ? "Not connected yet" : "Study with your music") + "</b>" + (tried || look === "net" ? '<div class="hm-ag"><button type="button" class="hm-again" data-m="again">Check again</button>' + (tried ? '<button type="button" class="hm-again" data-m="out">Open in Spotify instead</button>' : "") + "</div>" : "") + '</div><button type="button" class="hm-sign" data-m="sign">' + svg("spotify") + "Connect<span>&nbsp;with Spotify</span></button></div>";
  }
  /* cover pictures come from Spotify as they scroll into view, and their addresses are remembered */
  var io = null;
  function covers(b) {
    if (io) io.disconnect(); if (!window.IntersectionObserver) return; io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (!e.isIntersecting) return; var i = e.target, u = i.dataset.cv, q = u.split(":"); io.unobserve(i); fetch("https://open.spotify.com/oembed?url=" + encodeURIComponent("https://open.spotify.com/" + q[1] + "/" + q[2])).then(function (r) { return r.json(); }).then(function (j) { if (!/^https:\/\/[\w.-]+\.(scdn\.co|spotifycdn\.com)\/[\w\/.-]+$/.test(j.thumbnail_url || "")) return; D.covers[u] = j.thumbnail_url; keepD(); document.querySelectorAll('.hm [data-cv="' + u + '"]').forEach(function (x) { x.style.backgroundImage = "url(" + j.thumbnail_url + ")"; }); }).catch(function () {}); }); }, { root: b, rootMargin: "80px" });
    b.querySelectorAll("[data-cv]").forEach(function (x) { io.observe(x); });
  }
  function add() {
    var i = box.querySelector(".hm-a input"), u = link(i.value); if (!u) { toast("Paste a link to a Spotify playlist, album or song."); i.focus(); return; } var p = u.split(":"), done = function (n) { S.mine = [[u, n]].concat(S.mine.filter(function (x) { return x[0] !== u; })).slice(0, 30); keep(); if (box) { i.value = ""; var q = box.querySelector(".hm-a input"); if (q) q.value = ""; } play("sp", u, n); };
    fetch("https://open.spotify.com/oembed?url=" + encodeURIComponent("https://open.spotify.com/" + p[1] + "/" + p[2])).then(function (r) { return r.json(); }).then(function (j) { done(String(j.title || "My " + p[1]).slice(0, 80)); }, function () { done("My " + p[1]); });
  }
  function open(want) {
    mkBar(); if (!box.hidden && !want) return fold();
    tab = SHARE ? "s" : want ? want : now ? (now.k === "sp" ? "p" : "s") : S.last && S.last.k === "sp" ? "p" : "s"; box.hidden = false; paint();
  }
  window.HubMusic = { open: function () { open(); }, playing: function () { return playing; }, sound: function (id) { var s = soundOf(id); if (now && now.k === "sn" && now.id === id && playing) return; play("sn", id, s[1]); }, stop: stop };
})();
