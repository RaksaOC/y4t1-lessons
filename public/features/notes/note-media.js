/* Voice notes and photos for the workspace's AI panel.
   NoteMedia.record({ host, toast, onDone({ text, secs, blob, missing }) }): the recorder card. Sound goes to /api/voice in one-minute
   parts while you record, so the words appear as you go and a long lecture is ready soon after it ends. The whole recording is
   also kept in memory, so nothing is lost if a part can't be turned into text.
   NoteMedia.photo(file) -> { data, mime, thumb }: a picture made small enough to send. */
(function () {
  "use strict";
  var PART = 60e3, rec = null;
  var fmt = function (s) { s = Math.floor(s); var h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(s % 60).padStart(2, "0"); };
  function css() {
    if (document.getElementById("vr-css")) return; var s = document.createElement("style"); s.id = "vr-css";
    s.textContent = ".vrec{flex:none;margin:0 12px 8px;border:1px solid var(--nb);border-radius:16px;padding:12px 14px;background:var(--card-bg,var(--bg));display:grid;gap:10px}.vrec-r{display:flex;align-items:center;gap:8px}.vrec-dot{width:10px;height:10px;border-radius:50%;background:#e03131;flex:none}.vrec.rec .vrec-dot{animation:vr-p 1.4s infinite ease-in-out}@keyframes vr-p{50%{opacity:.25}}.vrec-r b{font-size:15px;font-variant-numeric:tabular-nums}.vrec-st{flex:1;font-size:12.5px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
      ".vrec canvas{width:100%;height:36px;display:block}.vrec-tx{font-size:13px;line-height:1.5;max-height:84px;overflow:auto;color:var(--ink)}.vrec-tx:empty{display:none}.vrec button,.vrec select{font:650 12.5px var(--f-body,system-ui);border:1px solid var(--nb);background:var(--bg);color:var(--ink);border-radius:99px;padding:6px 13px;cursor:pointer}.vrec button.pri{background:var(--acc);border-color:var(--acc);color:var(--on-acc,#fff)}.vrec button:disabled{opacity:.5;cursor:default}.vrec select{padding:5px 8px}@media (prefers-reduced-motion:reduce){.vrec.rec .vrec-dot{animation:none}}";
    document.head.appendChild(s);
  }
  function mimeOf() { return ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"].filter(function (m) { return window.MediaRecorder && MediaRecorder.isTypeSupported(m); })[0] || ""; }
  function send(blob, lang, before, tries) {
    var f = new FormData(); f.append("audio", blob, "part"); f.append("lang", lang); f.append("before", before.slice(-400));
    return fetch("/api/voice", { method: "POST", body: f }).then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).then(function (j) { return j.text || ""; })
      .catch(function (e) { if (tries <= 0 || /^4(00|13)$/.test(e.message)) throw e; return new Promise(function (ok) { setTimeout(ok, (4 - tries) * 5000); }).then(function () { return send(blob, lang, before, tries - 1); }); });
  }
  function record(o) {
    if (rec) { rec.card.scrollIntoView({ block: "nearest" }); return; }
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder)) return o.toast("This browser can't record sound.");
    var mime = mimeOf(); rec = { card: document.createElement("div") };
    navigator.mediaDevices.getUserMedia({ audio: { noiseSuppression: true, autoGainControl: true, echoCancellation: false, channelCount: 1 } }).then(function (stream) { start(o, stream, mime); }, function (e) {
      rec = null; o.toast(e && e.name === "NotFoundError" ? "No microphone was found." : "The microphone is blocked. Allow it for this site in the browser's address bar, then try again.");
    });
  }
  function start(o, stream, mime) {
    css(); var c = rec.card, lang = "Auto"; try { lang = localStorage.getItem("hub-voice-lang") || "Auto"; } catch (e) {}
    c.className = "vrec rec";
    c.innerHTML = '<div class="vr-r"><span class="vr-dot"></span><b>0:00</b><span class="vr-st" role="status">Recording</span><select aria-label="Language spoken" title="Language spoken">' + ["Auto", "English", "Khmer"].map(function (l) { return "<option" + (l === lang ? " selected" : "") + ' value="' + l + '">' + (l === "Auto" ? "Any language" : l) + "</option>"; }).join("") + '</select></div><canvas height="36"></canvas><div class="vr-tx"></div><div class="vr-r"><button type="button" class="pri" data-n="done">Finish</button><button type="button" data-n="pause">Pause</button><span style="flex:1"></span><button type="button" data-n="cancel">Discard</button></div>';
    o.host.before(c);
    var $ = function (q) { return c.querySelector(q); }, st = $(".vrec-st"), tx = $(".vrec-tx"), part = null, partT = 0, full = [], text = [], missing = 0, waiting = 0, chain = Promise.resolve(), secs = 0, t0 = Date.now(), paused = false, over = false, raf = 0;
    var opt = { audioBitsPerSecond: 32000 }; if (mime) opt.mimeType = mime;
    var whole = new MediaRecorder(stream, opt); whole.ondataavailable = function (e) { if (e.data.size) full.push(e.data); }; whole.start(5000);
    var say = function () { st.textContent = over ? (waiting ? "Writing it down\u2026 " + waiting + " to go" : "Almost there\u2026") : paused ? "Paused" : waiting > 1 ? "Recording \u00b7 " + waiting + " parts to write down" : "Recording"; };
    function begin() {
      var r = new MediaRecorder(stream, opt), bits = [], from = Date.now(); r.ondataavailable = function (e) { if (e.data.size) bits.push(e.data); };
      r._end = new Promise(function (ok) { r.onstop = function () {
        ok(); if (c._dead || !bits.length || Date.now() - from < 500 || (an && ac.state === "running" && r._peak < 0.015)) return; /* nothing but silence */
        var b = new Blob(bits, { type: r.mimeType || mime || "audio/webm" }), i = text.push("") - 1; waiting++; say();
        chain = chain.then(function () { return send(b, $("select").value, text.slice(0, i).join(" "), 3); }).then(function (t) { text[i] = t; }, function () { missing++; text[i] = "[a part is missing here]"; }).then(function () { waiting--; if (!c._dead) { tx.textContent = text.join(" ").trim().slice(-700); tx.scrollTop = tx.scrollHeight; say(); } });
      }; });
      r._peak = 0; r.start(); part = r; clearTimeout(partT);
      partT = setTimeout(function () { if (part === r && !paused && !over) { begin(); r.stop(); } }, PART); /* the next part starts before this one stops: no words fall between */
    }
    function stopPart() { clearTimeout(partT); var p = part; part = null; if (p && p.state !== "inactive") { p.stop(); return p._end; } return Promise.resolve(); }
    begin();
    /* the sound level, so you can see it hears you */
    var AC = window.AudioContext || window.webkitAudioContext, ac = AC && new AC(), an = null, cv = $("canvas"), bars = [];
    if (ac) { an = ac.createAnalyser(); an.fftSize = 512; ac.createMediaStreamSource(stream).connect(an); }
    var buf = new Uint8Array(512), lastBar = 0;
    (function tick() {
      if (over || c._dead) return; raf = requestAnimationFrame(tick); var now = Date.now(); if (!paused) { secs += (now - t0) / 1000; } t0 = now; $("b").textContent = fmt(secs);
      if (!an || now - lastBar < 60) return; lastBar = now; an.getByteTimeDomainData(buf); var p = 0; for (var i = 0; i < 512; i++) p = Math.max(p, Math.abs(buf[i] - 128) / 128); if (part) part._peak = Math.max(part._peak, p); if (!paused) bars.push(p);
      var w = cv.clientWidth, d = devicePixelRatio || 1; if (cv.width !== w * d) { cv.width = w * d; cv.height = 36 * d; } var g = cv.getContext("2d"); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, 36); g.fillStyle = getComputedStyle(c).getPropertyValue("--acc") || "#06c"; var n = Math.floor(w / 5); bars = bars.slice(-n);
      bars.forEach(function (v, i) { var h = Math.max(3, Math.min(34, v * 60)); g.fillRect(w - (bars.length - i) * 5, 18 - h / 2, 3, h); });
    })();
    var warn = function (e) { e.preventDefault(); e.returnValue = ""; }; addEventListener("beforeunload", warn);
    function clean() { c._dead = true; over = true; cancelAnimationFrame(raf); clearTimeout(partT); removeEventListener("beforeunload", warn); stream.getTracks().forEach(function (t) { t.stop(); }); if (ac) ac.close().catch(function () {}); c.remove(); rec = null; }
    function finish() {
      if (over) return; over = true; c.classList.remove("rec"); c.querySelectorAll("button:not([data-n=cancel])").forEach(function (b) { b.disabled = true; }); say();
      var w = new Promise(function (ok) { if (whole.state === "inactive") return ok(); whole.onstop = ok; whole.stop(); });
      Promise.all([w, stopPart()]).then(function () { stream.getTracks().forEach(function (t) { t.stop(); }); return chain; }).then(function () {
        if (c._dead) return; var out = { text: text.join(" ").replace(/\s+/g, " ").trim(), secs: secs, blob: new Blob(full, { type: whole.mimeType || mime || "audio/webm" }), missing: missing }; clean(); o.onDone(out);
      });
    }
    stream.getAudioTracks()[0].addEventListener("ended", finish); /* the microphone was unplugged */
    $("select").addEventListener("change", function (e) { try { localStorage.setItem("hub-voice-lang", e.target.value); } catch (x) {} });
    c.addEventListener("click", function (e) {
      var b = e.target.closest("[data-n]"); if (!b) return;
      if (b.dataset.n === "done") finish();
      if (b.dataset.n === "pause") { paused = !paused; b.textContent = paused ? "Carry on" : "Pause"; c.classList.toggle("rec", !paused); if (paused) { stopPart(); whole.pause(); } else { whole.resume(); begin(); } say(); }
      if (b.dataset.n === "cancel") { if (!b.dataset.sure && secs > 5) { b.dataset.sure = 1; b.textContent = "Discard it?"; b.style.color = "#e03131"; setTimeout(function () { if (b.isConnected) { delete b.dataset.sure; b.textContent = "Discard"; b.style.color = ""; } }, 4000); return; } clean(); }
    });
  }
  function photo(file) {
    return new Promise(function (ok, no) {
      var im = new Image(), u = URL.createObjectURL(file);
      im.onload = function () {
        var mk = function (max, q) { var k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k)); var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", q); };
        var big = mk(2200, 0.86), th = mk(280, 0.7); URL.revokeObjectURL(u); ok({ data: big.slice(big.indexOf(",") + 1), mime: "image/jpeg", thumb: th });
      };
      im.onerror = function () { URL.revokeObjectURL(u); no(new Error("That picture couldn't be opened.")); }; im.src = u;
    });
  }
  window.NoteMedia = { record: record, photo: photo, busy: function () { return !!rec; }, time: fmt };
})();
