/* Class battle's sounds. The guitar is a real one, recorded note by note (battle-guitar.bin: University of Iowa Musical Instrument
   Samples, by way of tonejs-instruments, CC BY 3.0). Everything else is made on the spot. */
(function () {
  "use strict";
  var KEY = "hub-battle-mute", LEVEL = "hub-battle-vol", level = 0.7, ctx = null, out = null, noise = null, vol = null, mute = false;
  var DEMO = document.documentElement.hasAttribute("data-demo"); /* inside the landing page it starts silent and nothing is kept */
  if (DEMO) mute = true; else try { mute = localStorage.getItem(KEY) === "1"; var kept = parseFloat(localStorage.getItem(LEVEL)); if (kept > 0 && kept <= 1) level = kept; } catch (e) { /* storage blocked */ }
  function tone(c, d, t, f, len, vol, type, to) {
    var o = c.createOscillator(), g = c.createGain(); o.type = type || "sine"; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(d); o.start(t); o.stop(t + len + 0.02);
  }
  function hiss(c, d, t, len, vol, from, to) {
    if (!noise || noise.sampleRate !== c.sampleRate) { noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); var a = noise.getChannelData(0); for (var i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
    var s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise; s.loop = true; f.type = "bandpass"; f.Q.value = 0.8; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f).connect(g).connect(d); s.start(t); s.stop(t + len);
  }
  var S = {
    join: function (c, d, t) { pluck(c, d, t, 220, 0.9, 0.3); pluck(c, d, t + 0.09, 329.6, 1.1, 0.3); },
    count: function (c, d, t) { toll(c, d, t, 220, 1.8, 0.3); thump(c, d, t, 0.6); pluck(c, d, t, 110, 1, 0.6); },
    go: function (c, d, t) { shot(c, d, t); strum(c, d, t + 0.04, AM, 1.6, 0.3); },
    slam: function (c, d, t) { hiss(c, d, t, 0.2, 0.08, 700, 3200); thump(c, d, t + 0.17, 0.4); pluck(c, d, t + 0.17, 110, 0.8, 0.4); },
    beat: function (c, d, t, heat) { heat = heat || 0; thump(c, d, t, 0.3 + 0.35 * heat); click(c, d, t, 0.1 + 0.08 * heat); if (heat > 0.6) click(c, d, t + 0.15, 0.1); },
    lock: function (c, d, t) { click(c, d, t, 0.5); click(c, d, t + 0.09, 0.7); },
    other: function (c, d, t) { click(c, d, t, 0.16); },
    /* the wait: wind, a far church bell, spurs, and a guitar that shivers higher and higher */
    drum: function (c, d, t) {
      wind(c, d, t, 3, 0.5); toll(c, d, t + 0.02, 110, 4, 0.5); strum(c, d, t + 0.05, [82.4, 110, 164.8, 220], 3, 0.55, 0.05); spur(c, d, t + 0.5, 0.3); spur(c, d, t + 0.72, 0.18);
      [0.85, 1.05, 1.5, 1.68, 2.0, 2.16, 2.36, 2.48].forEach(function (x, i) { thump(c, d, t + x, (i % 2 ? 0.4 : 0.6) + i * 0.04); });
      tremble(c, amp(c, d), t + 0.8, [[329.6, 0.6], [349.2, 0.55], [392, 0.65]], 0.12, 0.34); hiss(c, d, t + 1.72, 0.26, 0.16, 420, 800); click(c, d, t + 2.05, 0.8); click(c, d, t + 2.17, 1);
    },
    finish: function (c, d, t, f) {
      f = f || { fire: 0.62, impact: 1.42, knees: 3.28, thud: 4.74, spin: 6.1 };
      wind(c, d, t, 8.6, 0.55); hiss(c, d, t + Math.max(0, f.fire - 0.46), 0.14, 0.4, 600, 1300); click(c, d, t + f.fire - 0.24, 0.9); click(c, d, t + f.fire - 0.13, 1);
      shot(c, d, t + f.fire); shot(c, d, t + f.fire + 0.02); hiss(c, d, t + f.fire + 0.12, f.impact - f.fire, 0.25, 2400, 420);
      struck(c, d, t + f.impact, 1, f.me); thump(c, d, t + f.impact, 1); strum(c, d, t + f.impact, AM, 3, 0.62, 0.012); toll(c, d, t + f.impact + 0.04, 110, 4.5, 0.6);
      [[0.62, 329.6], [0.98, 311.1], [1.34, 261.6]].forEach(function (n) { sing(c, d, t + f.impact + n[0], n[1], 1.1, 0.34); }); spur(c, d, t + f.impact + 0.5, 0.25);
      hiss(c, d, t + f.knees, 0.22, 0.6, 500, 120); thump(c, d, t + f.knees, 1); spur(c, d, t + f.knees, 0.4); pluck(c, d, t + f.knees, 82.4, 2, 0.6); [0.4, 0.56, 1.02, 1.18].forEach(function (x) { thump(c, d, t + f.knees + x, 0.5); });
      tremble(c, d, t + f.knees + 0.45, [[329.6, 0.5], [349.2, f.thud - f.knees - 0.95]], 0.1, 0.32);
      hiss(c, d, t + f.thud, 0.5, 0.9, 500, 90); thump(c, d, t + f.thud, 1.6); toll(c, d, t + f.thud + 0.05, 110, 4, 0.5);
      flourish(c, d, t, f.blow || 7.6, f.spin);
      tune(c, d, t + f.thud + 1);
    },
    /* the shootout after a question */
    fire: function (c, d, t, f) {
      hiss(c, d, t + 0.05, 0.14, 0.35, 600, 1300); click(c, d, t + f.fire - 0.2, 0.9); shot(c, d, t + f.fire); shot(c, d, t + f.fire + 0.02); hiss(c, d, t + f.fire + 0.04, 0.16, 0.25, 2600, 700);
      struck(c, d, t + f.impact, f.me ? 1 : 0.75, f.me); strum(c, d, t + f.impact, f.me ? [82.4, 123.5, 164.8, 207.7, 246.9] : AM, 1.8, 0.46, 0.012); spur(c, d, t + f.impact + 0.45, 0.3); spur(c, d, t + f.impact + 0.95, 0.2);
    },
    /* Many shots. A whole class firing would be a wall of noise, so only some of them are heard, softer the more there are.
       hits and falls: when they land and drop; me: when I am hit; whine: shots flying off; clash: two that meet; show: the winner's flourish */
    volley: function (c, d, t, f) {
      var few = function (l, n) { return l.length <= n ? l : l.filter(function (x, i) { return Math.floor(i * n / l.length) !== Math.floor((i - 1) * n / l.length); }); }, S2 = few(f.shots.slice().sort(function (a, b) { return a - b; }), 14), g = c.createGain(); g.gain.value = S2.length > 3 ? 0.55 : 0.9; g.connect(d);
      click(c, d, t + 0.35, 0.8); click(c, d, t + 0.47, 0.9); S2.forEach(function (x) { shot(c, g, t + x); }); few(f.hits, 9).forEach(function (x) { if (x !== f.me) struck(c, g, t + x, 0.55); }); if (f.me) struck(c, d, t + f.me, 1, true);
      if (f.hits.length) strum(c, d, t + f.hits[0], f.me ? [82.4, 123.5, 164.8, 207.7, 246.9] : AM, 1.8, 0.46, 0.012); f.whine.forEach(function (x) { whine(c, d, t + x); }); if (f.clash) { toll(c, d, t + f.clash, 440, 2.4, 0.5); whine(c, d, t + f.clash + 0.05); thump(c, d, t + f.clash, 1); }
      few(f.falls || [], 5).forEach(function (x) { thump(c, d, t + x + 1.42, 0.7); hiss(c, d, t + x + 2.2, 0.4, 0.6, 500, 90); thump(c, d, t + x + 2.2, 1.1); }); if (f.show) { flourish(c, d, t + f.show, 2.42, 3.5); tune(c, d, t + f.show + 0.5); }
    },
    bang: function (c, d, t) { shot(c, d, t); shot(c, d, t + 0.02); },
    right: function (c, d, t, quiet) { if (!quiet) { shot(c, d, t); struck(c, d, t + 0.16, 0.4); } [220, 329.6, 440, 554.4].forEach(function (f, i) { pluck(c, d, t + 0.3 + i * 0.08, f, 1.4, 0.3); }); },
    wrong: function (c, d, t, quiet) { if (!quiet) { shot(c, d, t); struck(c, d, t + 0.1, 0.95, true); } [110, 103.8, 82.4].forEach(function (f, i) { sing(c, d, t + 0.6 + i * 0.22, f, 1.2, 0.4); }); },
    pass: function (c, d, t) { hiss(c, d, t, 0.3, 0.1, 600, 3000); pluck(c, d, t + 0.1, 440, 0.6, 0.26); },
    step: function (c, d, t, n) { hiss(c, d, t, 0.09, 0.5, 2000, 500); thump(c, d, t, 1); strum(c, d, t + 0.04, n === 1 ? AM : [[], [], [82.4, 123.5, 164.8, 207.7, 246.9], [87.3, 130.8, 174.6, 220, 261.6]][n] || AM, 1.4, 0.36, 0.014); },
    win: function (c, d, t) { shot(c, d, t); shot(c, d, t + 0.22); strum(c, d, t + 0.5, [82.4, 110, 164.8, 220, 277.2, 329.6], 3, 0.5, 0.03); }
  };
  var AM = [82.4, 110, 164.8, 220, 261.6, 329.6];
  /* blowing the smoke off, the guns spinning on a finger and dropping home */
  function flourish(c, d, t, blow, spin) { hiss(c, d, t + blow, 0.55, 0.3, 1500, 520); hiss(c, d, t + blow + 0.05, 0.4, 0.14, 4200, 1800); for (var i = 0; i < 9; i++) click(c, d, t + spin + i * 0.078, 0.2 + i * 0.03); hiss(c, d, t + spin + 0.75, 0.12, 0.3, 1100, 500); [1.2, 1.65].forEach(function (x) { spur(c, d, t + spin + x, 0.3); }); }
  function tune(c, d, t) { [[0, 220, 0.4], [0.25, 261.6, 0.4], [0.5, 329.6, 1.3], [1.4, 293.7, 0.3], [1.65, 220, 1.4]].forEach(function (n) { sing(c, d, t + n[0], n[1], n[2] + 0.4, 0.42); }); strum(c, d, t + 1.65, AM, 2.4, 0.5, 0.035); }
  /* a shot that hit nothing, singing off into the distance */
  function whine(c, d, t) { tone(c, d, t, 2600, 0.5, 0.09, "sine", 620); tone(c, d, t + 0.01, 3900, 0.34, 0.04, "triangle", 900); }
  function thump(c, d, t, v) { tone(c, d, t, 78, 0.26, v, "sine", 40); hiss(c, d, t, 0.06, v * 0.35, 260, 110); }
  function click(c, d, t, v) { hiss(c, d, t, 0.018, v, 4200, 2600); hiss(c, d, t + 0.012, 0.05, v * 0.45, 2300, 1100); }
  function spur(c, d, t, v) { [4180, 5630, 7240, 9100].forEach(function (f, i) { tone(c, d, t + i * 0.011, f, 0.13 + i * 0.03, v * 0.055 / (1 + i * 0.4)); tone(c, d, t + 0.085 + i * 0.009, f * 1.03, 0.1, v * 0.035 / (1 + i * 0.4)); }); hiss(c, d, t, 0.05, v * 0.12, 7000, 5000); }
  /* a bullet landing: the crack of it passing, the slap into cloth and body, the breath knocked out. "me" adds the ringing quiet and a heart after it */
  function struck(c, d, t, v, me) {
    hiss(c, d, t - 0.035 > 0 ? t - 0.035 : t, 0.03, v * 0.9, 6500, 3000); hiss(c, d, t, 0.05, v * 1.3, 1900, 700); hiss(c, d, t + 0.008, 0.2, v * 1.5, 420, 110); tone(c, d, t, 125, 0.24, v * 1.3, "sine", 36); hiss(c, d, t + 0.06, 0.26, v * 0.3, 2600, 900);
    breath(c, d, t + 0.09, v * (me ? 0.9 : 0.45)); if (me) { hiss(c, d, t + 0.25, 1.5, v * 0.05, 6200, 5600); [0.55, 0.73, 1.35, 1.53, 2.25, 2.43].forEach(function (x, i) { tone(c, d, t + x, i % 2 ? 50 : 58, 0.2, v * (0.75 - i * 0.07), "sine", 34); }); breath(c, d, t + 1.05, v * 0.28); }
  }
  function breath(c, d, t, v) {
    hiss(c, d, t, 0.01, 0.0001, 500, 400);
    [[520, 5, 1], [1080, 7, 0.55], [2450, 6, 0.22]].forEach(function (w) { var s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise; s.loop = true; f.type = "bandpass"; f.Q.value = w[1]; f.frequency.setValueAtTime(w[0] * 1.15, t); f.frequency.exponentialRampToValueAtTime(w[0] * 0.72, t + 0.32); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * w[2], t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36); s.connect(f).connect(g).connect(d); s.start(t); s.stop(t + 0.4); });
  }
  /* a cast bell rings with a low hum and a sour minor third, not with clean overtones */
  function toll(c, d, t, f, len, v) { [[0.5, 1, 0.5], [1, 0.8, 0.45], [1.19, 0.62, 0.36], [1.5, 0.42, 0.2], [2, 0.5, 0.42], [2.51, 0.25, 0.14], [2.66, 0.25, 0.13], [3.01, 0.2, 0.1], [4.17, 0.12, 0.07]].forEach(function (p) { tone(c, d, t, f * p[0], len * p[1], v * p[2] * 0.42); tone(c, d, t, f * p[0] * 1.0035, len * p[1] * 0.9, v * p[2] * 0.2); }); hiss(c, d, t, 0.03, v * 0.2, 2600, 900); }
  function wind(c, d, t, len, v) {
    hiss(c, d, t, 0.01, 0.0001, 500, 400);
    [[330, 6, 0.5], [610, 9, 0.24]].forEach(function (w, i) { var s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise; s.loop = true; s.playbackRate.value = 0.8 + i * 0.17; f.type = "bandpass"; f.Q.value = w[1]; f.frequency.setValueAtTime(w[0], t); g.gain.setValueAtTime(0.0001, t);
      for (var x = 0.7, k = 0; x < len - 0.3; x += 0.85, k++) { var u = Math.sin(k * 2.1 + i * 1.7); f.frequency.linearRampToValueAtTime(w[0] * (1 + 0.32 * u), t + x); g.gain.linearRampToValueAtTime(v * w[2] * (0.75 + 0.45 * u), t + x); }
      g.gain.linearRampToValueAtTime(0.0001, t + len); s.connect(f).connect(g).connect(d); s.start(t); s.stop(t + len + 0.05); });
  }
  /* half revolver, half ray gun */
  function shot(c, d, t) { tone(c, d, t, 2100, 0.2, 0.16, "sawtooth", 150); tone(c, d, t, 1300, 0.26, 0.2, "sine", 90); hiss(c, d, t, 0.13, 1.5, 2400, 380); hiss(c, d, t + 0.02, 0.9, 0.42, 1000, 140); [[0.34, 0.22], [0.71, 0.13], [1.16, 0.07]].forEach(function (e) { hiss(c, d, t + e[0], 0.5, e[1], 700, 130); }); tone(c, d, t, 170, 0.32, 1, "sine", 34); }
  /* The recordings, one per note or close to it. Each is cut to the instant the string is struck, so notes land on time. */
  var guitar = [];
  var ready = fetch("/features/battle/battle-guitar.bin").then(function (r) { if (!r.ok) throw new Error("no guitar"); return r.arrayBuffer(); }).then(function (b) {
    var n = new DataView(b).getUint32(0, true), at = 4 + n, c = new OfflineAudioContext(1, 1, 44100);
    return Promise.all(JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))).map(function (x) { return c.decodeAudioData(b.slice(at + x[1], at + x[1] + x[2])).then(function (buf) {
      var a = buf.getChannelData(0), top = 0, i; for (i = 0; i < 8000; i++) top = Math.max(top, Math.abs(a[i])); for (i = 0; i < 8000 && Math.abs(a[i]) < top * 0.12; i++); return { m: x[0], buf: buf, from: Math.max(0, i / buf.sampleRate - 0.004) };
    }); }));
  }).then(function (g) { guitar = g; }).catch(function () { /* the rest of the sounds still play */ });
  function pluck(c, d, t, f, len, v) { return note(c, d, t, f, len, v); }
  /* no two notes alike: loudness, brightness and tuning drift a little, and "other" takes the recording next door, so a fast
     repeated note is not the same sound again and again */
  function note(c, d, t, f, len, v, other) {
    if (!guitar.length) return null; var m = 69 + 12 * Math.log2(f / 440), near = guitar.slice().sort(function (a, b) { return Math.abs(a.m - m) - Math.abs(b.m - m); }), g = near[other && near[1].m - m < 3 ? 1 : 0], s = c.createBufferSource(), a = c.createGain(), l = c.createBiquadFilter();
    s.buffer = g.buf; s.pitch = Math.pow(2, (m - g.m) / 12) * (1 + (Math.random() - 0.5) * 0.003); s.playbackRate.value = s.pitch; v *= 1.15 * (0.86 + Math.random() * 0.28); l.type = "lowpass"; l.Q.value = 0.2; l.frequency.value = 4200 + 9000 * Math.min(1, v * 1.5);
    a.gain.setValueAtTime(v, t); a.gain.setValueAtTime(v, t + len * 0.8); a.gain.setTargetAtTime(0, t + len * 0.8, Math.min(0.07, len * 0.2)); s.connect(l).connect(a).connect(d); s.start(t, g.from); s.stop(t + len * 0.8 + 0.45); return s;
  }
  /* an old amp for the lead: a hard bright twang, a slow wobble in loudness and one slap of echo off the wall */
  var amps = new WeakMap();
  function amp(c, d) {
    if (amps.has(d)) return amps.get(d);
    var a = c.createBiquadFilter(), b = c.createBiquadFilter(), w = c.createWaveShaper(), g = c.createGain(), o = c.createOscillator(), og = c.createGain(), e = c.createDelay(1), eg = c.createGain(), fb = c.createGain(), k = new Float32Array(1025), i;
    for (i = 0; i < 1025; i++) k[i] = Math.tanh((i / 512 - 1) * 2.2) / 1.55; w.curve = k; w.oversample = "2x"; a.type = "highpass"; a.frequency.value = 130; b.type = "peaking"; b.frequency.value = 2300; b.Q.value = 0.7; b.gain.value = 9;
    g.gain.value = 1.15; o.frequency.value = 5.6; og.gain.value = 0.28; e.delayTime.value = 0.135; eg.gain.value = 0.34; fb.gain.value = 0.28;
    a.connect(b).connect(w).connect(g).connect(d); o.connect(og).connect(g.gain); o.start(); g.connect(e).connect(eg).connect(d); e.connect(fb).connect(e); amps.set(d, a); return a;
  }
  /* a lead note, through the amp: bent up into pitch from a half step below, then rocked while it rings */
  function sing(c, d, t, f, len, v) {
    var s = note(c, amp(c, d), t, f, len, v), p, x, k; if (!s) return; p = s.playbackRate; p.setValueAtTime(s.pitch * (len > 0.5 ? 0.944 : 0.985), t); p.linearRampToValueAtTime(s.pitch, t + (len > 0.5 ? 0.11 : 0.03));
    if (len > 0.8) for (x = 0.4, k = 1; x < len; x += 0.095 + Math.random() * 0.015, k = -k) p.linearRampToValueAtTime(s.pitch * (1 + 0.007 * k * Math.min(1, x)), t + x);
  }
  function strum(c, d, t, notes, len, v, gap) { notes.forEach(function (f, i) { note(c, d, t + i * (gap || 0.018) * (0.8 + Math.random() * 0.4), f, len, v * (0.85 - i * 0.05)); }); }
  /* tremolo picking, swelling from one loudness to another */
  function tremble(c, d, t, notes, from, to) { var all = notes.reduce(function (n, x) { return n + x[1]; }, 0), at = 0; notes.forEach(function (n) { for (var x = 0, i = 0; x < n[1] - 0.02; x += 0.082, i++) note(c, d, t + at + x + Math.random() * 0.009, n[0], 0.3, (from + (to - from) * (at + x) / all) * (i % 2 ? 0.72 : 1), i % 2); at += n[1]; }); }
  /* the theme, all guitar, A minor falling to E the Spanish way: a gallop of damped strings, a twanging lead, then a second half
     where the lead shivers on top and the low strings answer. "duel" is almost nothing: a low string, a clock of dead notes, a wail */
  var BEAT = 0.5, hz = function (m) { return 440 * Math.pow(2, (m - 69) / 12); };
  var CH = { Am: [45, 52, 57, 60, 64], G: [43, 50, 55, 59, 62], F: [41, 48, 53, 57, 60], E: [40, 47, 52, 56, 59], C: [48, 52, 55, 60, 64], Dm: [50, 53, 57, 62, 65] };
  var SONG = [["Am", [[0, 0.5, 57], [0.5, 0.5, 60], [1, 2.5, 64], [3.5, 0.5, 62]]], ["Am", [[0, 0.5, 60], [0.5, 0.5, 62], [1, 3, 57]]], ["G", [[0, 0.5, 59], [0.5, 0.5, 62], [1, 2, 67], [3, 1, 64]]], ["Am", [[0, 3.5, 64]]],
    ["F", [[0, 0.5, 57], [0.5, 0.5, 60], [1, 2, 65], [3, 1, 64]]], ["G", [[0, 1, 62], [1, 1, 59], [2, 2, 62]]], ["E", [[0, 0.5, 64], [0.5, 0.5, 65], [1, 1, 64], [2, 0.5, 62], [2.5, 0.5, 60], [3, 1, 59]]], ["E", [[0, 2.5, 56]]],
    ["Am", 69, 72], ["G", 67, 71], ["F", 65, 69], ["E", 64, 68], ["Am", 69, 72], ["C", 72, 67], ["Dm", 74, 69], ["E", 71, 68]];
  function bar(c, d, mode, n, t) {
    var late = function () { return Math.random() * 0.01; }, B = BEAT, i;
    if (mode === "duel") {
      note(c, d, t, hz(n % 4 === 3 ? 41 : 40), 2 * B * 1.9, 0.6); for (i = 0; i < 4; i++) dead(c, d, t + i * B, i ? 0.16 : 0.24);
      if (n % 4 === 1) { sing(c, d, t + 2 * B, hz(64), 0.9, 0.34); sing(c, d, t + 3.5 * B, hz(65), 1.9, 0.38); } if (n % 4 === 2) sing(c, d, t + 2 * B, hz(64), 1.8, 0.34); if (n % 4 === 3) { strum(c, d, t + 2 * B, [52, 56, 59, 64].map(hz), 1.8, 0.22, 0.07); }
      return;
    }
    if (mode === "win") n += 2;
    var x = n < 2 ? ["Am"] : SONG[(n - 2) % 16], h = CH[x[0]].map(hz), k = n < 2 ? -1 : (n - 2) % 16;
    for (i = 0; i < 4; i++) {
      note(c, d, t + i * B + late(), i % 2 ? h[1] : h[0], B * 0.9, i % 2 ? 0.42 : 0.6);
      gallop(c, d, t + (i + 0.5) * B, h, 0.15); gallop(c, d, t + (i + 0.75) * B, h, 0.22); if (i % 2) strum(c, d, t + i * B + 0.004, h.slice(1), 0.2, 0.26, 0.007);
    }
    if (n < 2 || k > 7) [[0, 0], [0.5, 0], [1, 3], [1.5, 5], [2, 7], [3, 5], [3.5, 3]].forEach(function (m) { if (n < 2 ? n === 1 || m[0] < 2.5 : k % 2) sing(c, d, t + m[0] * B, h[0] * Math.pow(2, m[1] / 12), m[0] === 2 ? 0.6 : 0.34, 0.5); });
    if (k < 0) return;
    if (k > 7) { tremble(c, amp(c, d), t, [[hz(x[1]), 2.5 * B], [hz(x[2]), 1.5 * B]], 0.42, 0.3); if (k === 15) roll(c, d, t + 3 * B, h); return; }
    x[1].forEach(function (m) { sing(c, d, t + m[0] * B + late(), hz(m[2]), m[1] * B + (m[1] > 1 ? 0.35 : 0.08), m[1] > 1 ? 0.72 : 0.6); }); if (k === 3 || k === 7) roll(c, d, t + 3 * B, h);
  }
  /* the damped "da-da" of the gallop, one dead string, and a flamenco roll of the fingers across all of them */
  function gallop(c, d, t, h, v) { strum(c, d, t + Math.random() * 0.008, h.slice(2), 0.085, v, 0.005); }
  function dead(c, d, t, v) { note(c, d, t, 164.8, 0.04, v); note(c, d, t + 0.004, 246.9, 0.03, v * 0.7); }
  function roll(c, d, t, h) { for (var i = 0; i < 4; i++) strum(c, d, t + i * 0.062, i % 2 ? h.slice().reverse() : h, i === 3 ? 0.7 : 0.09, 0.2 + i * 0.07, 0.006); }
  /* a dusty canyon: everything also goes through this echo */
  function room(c, to) {
    var v = c.createConvolver(), n = Math.floor(c.sampleRate * 1.9), b = c.createBuffer(1, n, c.sampleRate), a = b.getChannelData(0), inn = c.createGain(), wet = c.createGain();
    for (var i = 0, soft = 0; i < n; i++) { soft += 0.35 * (Math.random() * 2 - 1 - soft); a[i] = soft * 2 * Math.pow(1 - i / n, 3.2); } v.buffer = b; wet.gain.value = 0.3; inn.connect(to); inn.connect(v).connect(wet).connect(to); return inn;
  }
  var mode = "", at = 0, count = 0, band = null;
  function play() {
    if (!ctx || ctx.state !== "running" || !mode || !guitar.length) return;
    if (document.hidden) { at = 0; return; }
    if (at < ctx.currentTime) at = ctx.currentTime + 0.08;
    while (at < ctx.currentTime + 0.5) { bar(ctx, band, mode, count++, at); at += 4 * BEAT; }
  }
  setInterval(play, 120);
  function apply() { if (vol) vol.setTargetAtTime(mute ? 0 : level, ctx.currentTime, 0.02); if (!DEMO) try { localStorage.setItem(KEY, mute ? "1" : "0"); localStorage.setItem(LEVEL, String(level)); } catch (e) { /* storage blocked */ } }
  window.BattleSound = {
    ready: ready, BAR: 4 * BEAT, bar: bar, room: room,
    /* pace: how much faster than usual, for the rounds of Last Hand */
    music: function (m, pace) {
      BEAT = 0.5 / (pace || 1);
      if (m === mode) return; mode = m; at = count = 0;
      if (ctx) { if (band) { band.gain.setTargetAtTime(0, ctx.currentTime, 0.08); } band = ctx.createGain(); band.gain.value = 0.5; band.connect(out); }
    },
    render: function (c, d, name, t, arg) { S[name](c, d, t, arg); },
    wake: function () { try { if (!ctx) { ctx = new AudioContext(); var k = ctx.createDynamicsCompressor(); var g = ctx.createGain(); vol = g.gain; vol.value = mute ? 0 : level; g.connect(k).connect(ctx.destination); out = room(ctx, g); band = ctx.createGain(); band.gain.value = 0.5; band.connect(out); } if (ctx.state === "suspended") ctx.resume(); } catch (e) { ctx = null; } },
    hit: function (name, arg) { if (ctx && !mute && ctx.state === "running" && !document.hidden) S[name](ctx, out, ctx.currentTime + 0.01, arg); },
    /* where cards.js plays its own sounds, or nothing while the sound is off */
    line: function () { return ctx && !mute && ctx.state === "running" && !document.hidden ? { c: ctx, to: out } : null; },
    muted: function () { return mute; },
    toggle: function () { mute = !mute; apply(); return mute; },
    level: function (v) { if (v !== undefined) { mute = !v; if (v) level = v; apply(); } return level; }
  };
})();
