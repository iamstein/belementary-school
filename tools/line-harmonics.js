/* Pipe Harmonics and Bar Harmonics: a tube of air and a bar, each seen
   from the side. They share the model String Harmonics uses: each partial
   has a size that fades at its own rate, and a finger, or an open hole,
   fades whatever moves where it is, so a partial that is still there keeps
   ringing. The picture is slowed down but drawn at one scale, and the sound
   is one sine wave per partial at its real pitch.

   The pipe is blown, not struck: while Blow is on, each harmonic grows
   toward a steady size and holds it, and an open hole lowers that size for
   every harmonic that squeezes the air where the hole is. The bars, of a
   glockenspiel, a xylophone, a marimba and a vibraphone, are struck and
   ring down, as the string does.

   The page says which with data-instrument on #lh-tool. */
(function () {
  'use strict';

  var SLOW = 0.45;       // turns a second on screen for a partial at ratio 1
  var DAMP = 400;        // how fast a finger stills what moves under it, per second
  var HOLE = 4000;       // the same for an open hole in the pipe, which leaks far more
  var MIN_TOUCH = 0.25;  // a quick tap still touches this long, in seconds
  var MUTE = 25;         // how fast Mute, a whole hand, stills everything, per second
  var LEVEL = 0.16;      // loudness of a partial of size 1
  var STORE = 'line-harmonics-1';

  var COLORS = ['#e0352b', '#e8622a', '#f08c25', '#f5b51f', '#f2d91c', '#8cc63f',
                '#3fae5a', '#1fa39a', '#2b7fc4', '#6c4fb5', '#a24bb0', '#e0679f'];
  /* A black key on its own goes by its commoner name. */
  var NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  var LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  var NATURAL = [0, 2, 4, 5, 7, 9, 11];
  var DEGREE = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6];

  /* The name of the note `steps` half steps above a root, spelled as the
     step from the root, the way music spells it: a minor third above C is
     E♭, not D♯, and above E it is G. A spelling that would need a double
     sharp or flat falls back to the plain name. As in String Harmonics. */
  function spellAbove(rootPc, steps) {
    var root = NAMES[rootPc];
    var letter = (LETTERS.indexOf(root[0]) + DEGREE[((steps % 12) + 12) % 12]) % 7;
    var pc = (((rootPc + steps) % 12) + 12) % 12;
    var acc = ((pc - NATURAL[letter]) % 12 + 18) % 12 - 6;
    if (Math.abs(acc) > 1) { return { name: NAMES[pc], acc: pc - NATURAL[LETTERS.indexOf(NAMES[pc][0])] }; }
    return { name: LETTERS[letter] + (acc > 0 ? '♯' : acc < 0 ? '♭' : ''), acc: acc };
  }

  /* ---------- The instruments, without a screen ---------- */

  /* A pipe open at both ends, like a flute: the air is never squeezed at
     either end, so harmonic n squeezes it in n humps, sin(nπx), and every
     whole-number harmonic fits. A pipe closed at the mouthpiece end, like
     a clarinet: the air is squeezed most at the closed end and never at
     the open one, so only odd harmonics fit, cos(nπx/2), and the same tube
     sounds an octave lower. x runs from the mouthpiece, 0, to the far end,
     1. `push` is how far the air itself moves, back and forth along the
     tube, which is greatest where the squeezing is least. */
  function pipe(kind) {
    var open = kind === 'open', list = [];
    for (var n = 1; list.length < 8; n++) {
      if (!open && n % 2 === 0) { continue; }
      (function (n) {
        list.push({
          n: n, ratio: n, tau: 0.06, w: 1 / Math.pow(n, open ? 1.3 : 1),
          shape: open ? function (x) { return Math.sin(n * Math.PI * x); } : function (x) { return Math.cos(n * Math.PI * x / 2); },
          push: open ? function (x) { return Math.cos(n * Math.PI * x) / n; } : function (x) { return Math.sin(n * Math.PI * x / 2) / n; }
        });
      })(n);
    }
    return { base: open ? 60 : 48, partials: list, blown: true };
  }

  /* A bar free at both ends, with an arch carved under its middle that
     tunes it: none on a glockenspiel, a short shallow one on a xylophone
     (partials at 1, 3 and 6) and a long deep one on a marimba or a
     vibraphone (1, 4 and 10). How a bar bends depends only on the shape of
     its arch, not on its length, its thickness or what it is made of, so a
     vibraphone bar, metal but carved in the marimba's proportions, bends
     as a marimba bar does. The shapes and partials come from
     _scripts/bar-shapes.py, by way of bar-shapes.js. */
  var SHAPES = typeof BAR_SHAPES !== 'undefined' ? BAR_SHAPES :
    (typeof require === 'function' ? require('./bar-shapes.js') : null);
  var BARS = {
    glockenspiel: { model: 'glockenspiel', base: 72, taus: [4, 2, 1.2, 0.8], thick: 1, fill: '#c9ccd1', edge: '#6b7079', tube: false },
    xylophone: { model: 'xylophone', base: 72, taus: [0.7, 0.3, 0.16, 0.1], thick: 1.5, fill: '#d39a5c', edge: '#7a4a22', tube: true },
    marimba: { model: 'marimba', base: 60, taus: [1.6, 0.5, 0.25, 0.15], thick: 1.7, fill: '#c98a4b', edge: '#7a4a22', tube: true },
    vibraphone: { model: 'marimba', base: 60, taus: [6, 1.5, 0.6, 0.3], thick: 1.2, fill: '#dfe2e6', edge: '#7d838c', tube: true }
  };
  function sampled(list) {
    var last = list.length - 1;
    return function (x) {
      var i = Math.max(0, Math.min(last, x * last)), j = Math.min(last - 1, Math.floor(i)), f = i - j;
      return list[j] * (1 - f) + list[j + 1] * f;
    };
  }
  /* How deep the bar is at s, as a share of its depth at the ends. */
  function arch(model) {
    var m = SHAPES[model];
    return function (s) {
      var d = Math.abs(s - 0.5);
      return d < m.half ? 1 - m.cut * (1 - Math.pow(d / m.half, 3)) : 1;
    };
  }
  function bar(kind) {
    var b = BARS[kind] || BARS.marimba, m = SHAPES[b.model];
    return {
      base: b.base, look: b, depth: arch(b.model),
      partials: m.ratios.map(function (r, k) {
        return { n: k + 1, ratio: r, tau: b.taus[k], w: 1 / (k + 1), shape: sampled(m.shapes[k]) };
      })
    };
  }

  /* Where a shape is zero between 0 and 1, found by its sign changing. */
  function zeros(f) {
    var out = [], steps = 2000, prev = f(0);
    for (var i = 1; i <= steps; i++) {
      var x = i / steps, v = f(x);
      if (prev === 0 || prev * v < 0) { out.push(Math.round((x - 0.5 / steps) * 1000) / 1000); }
      prev = v;
    }
    return out.filter(function (x) { return x > 0.01 && x < 0.99; });
  }

  /* The marks, places where a finger or a hole leaves some partials: for
     each partial in turn, its still points that leave nothing lower, and
     are not too close to a mark already made; only the first few
     partials get marks, so they do not crowd. */
  function marksFor(inst) {
    var marks = [], most = inst.blown && inst.partials[1].n === 2 ? 4 : 3;
    inst.partials.forEach(function (p, k) {
      if (k > most) { return; }
      zeros(p.shape).forEach(function (x) {
        var lower = inst.partials.slice(0, k).some(function (q) { return Math.abs(q.shape(x)) < 0.02; });
        if (lower) { return; }
        if (marks.some(function (m) { return Math.abs(m.x - x) < 0.045; })) { return; }
        marks.push({ x: x, k: k });
      });
    });
    return marks.sort(function (a, b) { return a.x - b.x; });
  }

  /* The nearest note to `midi`, spelled by its step above `base`. */
  function noteOf(midi, base) {
    var near = Math.round(midi);
    var spelled = spellAbove(((base % 12) + 12) % 12, near - base);
    return {
      midi: near, cents: Math.round((midi - near) * 100), name: spelled.name,
      octave: Math.floor((near - spelled.acc) / 12) - 1, color: COLORS[((near % 12) + 12) % 12]
    };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { pipe: pipe, bar: bar, BARS: BARS, zeros: zeros, marksFor: marksFor };
  }
  if (typeof document === 'undefined') { return; }

  var root = document.getElementById('lh-tool');
  if (!root) { return; }
  var KIND = root.dataset.instrument === 'bar' ? 'bar' : 'pipe';
  var canvas = root.querySelector('.rh-picture canvas');
  var barsBox = root.querySelector('.rh-bars');
  var status = root.querySelector('.rh-status');
  var actButton = root.querySelector('.rh-strike');
  var muteButton = root.querySelector('.rh-mute');
  var options = document.getElementById('rh-options');

  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { saved = {}; }
  var settings = {
    pipe: saved.pipe === 'closed' ? 'closed' : 'open',
    bar: saved.bar === 'plain' ? 'glockenspiel' : BARS[saved.bar] ? saved.bar : 'marimba',
    spot: { middle: 1, end: 1, cord: 1 }[saved.spot] ? saved.spot : 'middle',
    parts: saved.parts === 'hide' ? 'hide' : 'show',
    sound: saved.sound === 'off' ? 'off' : 'on'
  };
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch (e) { /* private mode */ }
  }

  var INST, P, N, MARKS;
  var size = [], target = [], rate = [], at = 0, born = 0, finger = null, blowing = false, muted = false;

  function choose() {
    INST = KIND === 'pipe' ? pipe(settings.pipe) : bar(settings.bar);
    P = INST.partials;
    N = P.length;
    var wSum = P.reduce(function (s, p) { return s + p.w; }, 0);
    P.forEach(function (p) {
      p.w /= wSum;
      p.note = noteOf(INST.base + 12 * Math.log(p.ratio) / Math.LN2, INST.base);
    });
    MARKS = marksFor(INST);
    size = []; target = []; rate = [];
    for (var k = 0; k < N; k++) { size.push(0); target.push(0); rate.push(1 / P[k].tau); }
    born = 0;
    blowing = false;
  }

  function now() { return performance.now() / 1000; }
  /* Each size moves toward its target at its rate: down to nothing after
     a strike, or up to a steady size while the pipe is blown. */
  function sizeNow(k, t) { return target[k] + (size[k] - target[k]) * Math.exp(-rate[k] * (t - at)); }
  function settle(t) {
    for (var k = 0; k < N; k++) { size[k] = sizeNow(k, t); }
    at = t;
  }
  function retune() {
    for (var k = 0; k < N; k++) {
      var natural = 1 / P[k].tau, r = natural + (muted ? MUTE : 0);
      if (finger != null) { var s = P[k].shape(finger); r += (INST.blown ? HOLE : DAMP) * s * s; }
      rate[k] = r;
      target[k] = INST.blown && blowing ? P[k].w * natural / r : 0;
    }
  }

  /* ---------- Sound ---------- */

  var audio = null, voices = null;
  function hertz(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  function getAudio() {
    var ctx = window.PhoneAudio && window.PhoneAudio.context();
    if (!ctx) { return null; }
    if (!audio || audio.ctx !== ctx) {
      var comp = ctx.createDynamicsCompressor();
      var master = ctx.createGain();
      master.gain.value = settings.sound === 'on' ? 1 : 0;
      master.connect(comp);
      comp.connect(ctx.destination);
      audio = { ctx: ctx, master: master };
      voices = null;
    }
    return audio;
  }

  function stopVoices() {
    if (!voices || !audio) { voices = null; return; }
    var when = audio.ctx.currentTime;
    voices.forEach(function (v) {
      v.gain.gain.cancelScheduledValues(when);
      v.gain.gain.setTargetAtTime(0, when, 0.01);
      try { v.osc.stop(when + 0.1); } catch (e) { /* already stopped */ }
    });
    voices = null;
  }

  /* One sine wave per partial, started at its size now and moving the way
     the model moves it. */
  function soundStart(t) {
    var a = getAudio();
    if (!a) { return; }
    stopVoices();
    var when = a.ctx.currentTime, f1 = hertz(INST.base);
    voices = P.map(function (p, k) {
      var osc = a.ctx.createOscillator(), g = a.ctx.createGain();
      osc.frequency.value = p.ratio * f1;
      g.gain.setValueAtTime(0, when);
      g.gain.linearRampToValueAtTime(LEVEL * Math.abs(sizeNow(k, t)), when + 0.003);
      g.gain.setTargetAtTime(LEVEL * Math.abs(target[k]), when + 0.003, 1 / rate[k]);
      osc.connect(g);
      g.connect(a.master);
      osc.start(when);
      if (!INST.blown) { osc.stop(when + 30); }
      return { osc: osc, gain: g };
    });
  }

  function soundFollow(t) {
    if (!voices || !audio) { return; }
    var when = audio.ctx.currentTime;
    voices.forEach(function (v, k) {
      v.gain.gain.cancelScheduledValues(when);
      v.gain.gain.setValueAtTime(LEVEL * Math.abs(sizeNow(k, t)), when);
      v.gain.gain.setTargetAtTime(LEVEL * Math.abs(target[k]), when, 1 / rate[k]);
    });
  }

  function soundOne(k) {
    var a = getAudio();
    if (!a) { return; }
    var t = a.ctx.currentTime, osc = a.ctx.createOscillator(), g = a.ctx.createGain();
    osc.frequency.value = P[k].ratio * hertz(INST.base);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.22, t + 0.01);
    g.gain.setTargetAtTime(0, t + 0.01, 0.6);
    osc.connect(g);
    g.connect(a.master);
    osc.start(t);
    osc.stop(t + 4);
  }

  /* ---------- Blowing, striking and the finger ---------- */

  var strikeFlash = -10, strikeSpot = 0.5;
  function strikeAt() { return { middle: 0.5, end: 0.05, cord: zeros(P[0].shape)[0] }[settings.spot]; }

  function act(spot) {
    var t = now();
    if (INST.blown) {
      settle(t);
      blowing = !blowing;
      if (blowing && born === 0) { born = t; }
      retune();
      if (blowing && !voices) { soundStart(t); } else { soundFollow(t); }
      showAct();
      return;
    }
    var x = spot != null ? spot : strikeAt();
    muted = false;
    for (var k = 0; k < N; k++) { size[k] = P[k].w * P[k].shape(x); }
    at = t;
    born = t;
    strikeFlash = t;
    strikeSpot = x;
    retune();
    soundStart(t);
  }

  /* Mute: a whole hand on the bar, which stills every partial in a
     quarter of a second, until the next strike. */
  function mute() {
    var t = now();
    settle(t);
    muted = true;
    retune();
    soundFollow(t);
  }

  function showAct() {
    if (!INST.blown) { return; }
    actButton.textContent = blowing ? 'Stop' : 'Blow';
    actButton.setAttribute('aria-pressed', String(blowing));
  }

  function setFinger(x) {
    var t = now();
    settle(t);
    finger = x;
    retune();
    soundFollow(t);
  }

  /* ---------- Drawing ---------- */

  var c2 = canvas.getContext('2d');
  var W = 0, H = 0, dpr = 1, x0 = 0, x1 = 0, midY = 0, graphY = 0, tubeH = 0;

  function layout() {
    var box = canvas.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    W = box.width;
    H = box.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    x0 = Math.max(24, W * 0.06);
    x1 = W - Math.max(16, W * 0.04);
    midY = KIND === 'pipe' ? H * 0.74 : H * 0.45;
    graphY = H * 0.33;
    tubeH = Math.max(26, H * 0.17);
  }
  function xOf(s) { return x0 + s * (x1 - x0); }
  function shareOf(x) { return (x - x0) / (x1 - x0); }

  function letterOn(hex) {
    var v = [1, 3, 5].map(function (i) {
      var c = parseInt(hex.substr(i, 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    var l = 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    return 1.05 / (l + 0.05) >= (l + 0.05) / 0.0625 ? '#fff' : '#2a1a0e';
  }

  function swings(t) {
    var tt = t - born, out = [];
    for (var k = 0; k < N; k++) { out.push(sizeNow(k, t) * Math.cos(2 * Math.PI * P[k].ratio * SLOW * tt)); }
    return out;
  }

  /* The marks there is room to draw, lower partials first, so that on a
     narrow screen the circles do not overlap. An open hole is always drawn. */
  function shown(r) {
    var out = [];
    MARKS.slice().sort(function (a, b) { return a.k - b.k; }).forEach(function (m) {
      var open = finger != null && Math.abs(finger - m.x) < 1e-6;
      if (open || out.every(function (o) { return Math.abs(xOf(o.x) - xOf(m.x)) >= 2.2 * r; })) { out.push(m); }
    });
    return out;
  }

  function markColor(m) { return P[m.k].note.color; }

  function drawMark(m, y, r) {
    var c = c2, color = markColor(m), x = xOf(m.x);
    var open = finger != null && Math.abs(finger - m.x) < 1e-6;
    c.fillStyle = open ? '#1d120a' : color;
    c.strokeStyle = open ? color : 'rgba(0,0,0,0.25)';
    c.lineWidth = open ? 3 : 1;
    c.beginPath();
    c.arc(x, y, r, 0, 2 * Math.PI);
    c.fill();
    c.stroke();
    if (!open) {
      c.fillStyle = letterOn(color);
      c.font = '800 ' + Math.round(r * 1.25) + 'px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(String(P[m.k].n), x, y + 0.5);
    }
  }

  /* The pipe: a graph of how squeezed the air is along the tube, above the
     tube itself with its air shown as dots that crowd together where it is
     squeezed. */
  function drawPipe(t) {
    var c = c2, sw = swings(t), steps = 160, gp = H * 0.34, pushPx = (x1 - x0) * 0.08;
    // the graph's middle line
    c.strokeStyle = Shade('#d9c6aa', '#7a6a54');
    c.lineWidth = 1;
    c.setLineDash([4, 4]);
    c.beginPath();
    c.moveTo(x0, graphY);
    c.lineTo(x1, graphY);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = Shade('#8a6a4a', '#d5b79a');
    c.font = '600 ' + Math.max(11, Math.min(14, H * 0.055)) + 'px system-ui, sans-serif';
    c.textAlign = 'left';
    c.textBaseline = 'top';
    c.fillText('squeezed ↑   stretched ↓', x0, 6);
    if (settings.parts === 'show') {
      var loudest = 0;
      for (var k = 0; k < N; k++) { loudest = Math.max(loudest, Math.abs(sizeNow(k, t))); }
      for (var j = 0; j < N; j++) {
        var share = loudest > 0 ? Math.abs(sizeNow(j, t)) / loudest : 0;
        if (share < 0.06) { continue; }
        c.strokeStyle = P[j].note.color;
        c.globalAlpha = Math.min(0.75, 0.25 + 0.5 * share);
        c.lineWidth = 1.75;
        c.beginPath();
        for (var i = 0; i <= steps; i++) {
          var s = i / steps, y = graphY - gp * sw[j] * P[j].shape(s);
          if (i === 0) { c.moveTo(xOf(s), y); } else { c.lineTo(xOf(s), y); }
        }
        c.stroke();
        c.globalAlpha = 1;
      }
    }
    c.strokeStyle = Shade('#3b2314', '#f3d7c7');
    c.lineWidth = 4;
    c.lineCap = 'round';
    c.beginPath();
    for (var q = 0; q <= steps; q++) {
      var sq = q / steps, p = 0;
      for (var a = 0; a < N; a++) { p += sw[a] * P[a].shape(sq); }
      if (q === 0) { c.moveTo(xOf(sq), graphY - gp * p); } else { c.lineTo(xOf(sq), graphY - gp * p); }
    }
    c.stroke();
    // the tube
    var top = midY - tubeH / 2, closed = settings.pipe === 'closed';
    c.fillStyle = closed ? Shade('#2f2a2a', '#6b6464') : '#c9ccd1';
    c.fillRect(x0 - 4, top - 5, x1 - x0 + 8, tubeH + 10);
    c.fillStyle = '#f6efe2';
    c.fillRect(x0, top, x1 - x0, tubeH);
    // the mouthpiece: a cap for the closed pipe, a lip plate for the open one
    if (closed) {
      c.fillStyle = Shade('#1d1a1a', '#565050');
      c.beginPath();
      c.moveTo(x0 - 4, top - 5);
      c.lineTo(x0 - 4, top + tubeH + 5);
      c.lineTo(x0 - 22, midY + tubeH * 0.2);
      c.lineTo(x0 - 22, midY - tubeH * 0.2);
      c.closePath();
      c.fill();
    } else {
      c.fillStyle = '#9aa0a8';
      c.fillRect(x0 + 6, top - 10, 22, 6);
    }
    // the air, as dots pushed back and forth
    var cols = Math.max(30, Math.round((x1 - x0) / 7)), rows = 4;
    c.fillStyle = '#2b7fc4';
    for (var col = 0; col <= cols; col++) {
      var rest = col / cols, push = 0;
      for (var b = 0; b < N; b++) { push += sw[b] * P[b].push(rest); }
      var dx = xOf(rest) + pushPx * push;
      if (dx < x0 + 1 || dx > x1 + 6) { continue; }
      for (var row = 0; row < rows; row++) {
        c.beginPath();
        c.arc(dx, top + tubeH * (row + 0.5) / rows, 2, 0, 2 * Math.PI);
        c.fill();
      }
    }
    // the holes
    var mr = Math.max(7, Math.min(10, tubeH * 0.3));
    shown(mr).forEach(function (m) { drawMark(m, top - mr - 9, mr); });
    if (finger != null && !MARKS.some(function (m) { return Math.abs(m.x - finger) < 1e-6; })) {
      c.fillStyle = Shade('#1d120a', '#ffffff');
      c.beginPath();
      c.arc(xOf(finger), top - mr - 9, mr * 0.8, 0, 2 * Math.PI);
      c.fill();
    }
  }

  /* The bar: seen from the side, bending, hung on cords through the two
     points where its lowest partial is still, with its arch carved under
     it. */
  function drawBar(t) {
    var c = c2, sw = swings(t), steps = 160, px = H * 0.4, look = INST.look, depth = INST.depth;
    var thick = Math.max(12, H * 0.08) * look.thick, top = thick * 0.4;
    function yAt(s, only) {
      var y = 0;
      for (var k = 0; k < N; k++) { if (only == null || only === k) { y += sw[k] * P[k].shape(s); } }
      return midY - px * y;
    }
    // a resonator tube under every bar but the glockenspiel's
    if (look.tube) {
      c.fillStyle = '#b8bcc4';
      c.fillRect(xOf(0.5) - thick * 0.55, midY + thick * 1.1, thick * 1.1, H * 0.95 - midY - thick * 1.1);
    }
    // the cord's posts
    var cords = zeros(P[0].shape);
    c.strokeStyle = Shade('#8a6a4a', '#b0906e');
    c.lineWidth = 3;
    cords.forEach(function (x) {
      c.beginPath();
      c.moveTo(xOf(x), midY - top + thick * depth(x));
      c.lineTo(xOf(x), H * 0.95);
      c.stroke();
    });
    if (settings.parts === 'show') {
      var loudest = 0;
      for (var k = 0; k < N; k++) { loudest = Math.max(loudest, Math.abs(sizeNow(k, t))); }
      for (var j = 0; j < N; j++) {
        var share = loudest > 0 ? Math.abs(sizeNow(j, t)) / loudest : 0;
        if (share < 0.06) { continue; }
        c.strokeStyle = P[j].note.color;
        c.globalAlpha = Math.min(0.75, 0.25 + 0.5 * share);
        c.lineWidth = 1.75;
        c.beginPath();
        for (var i = 0; i <= steps; i++) {
          var s = i / steps;
          if (i === 0) { c.moveTo(xOf(s), yAt(s, j)); } else { c.lineTo(xOf(s), yAt(s, j)); }
        }
        c.stroke();
        c.globalAlpha = 1;
      }
    }
    // the bar itself: a flat top, bending with the partials, and under it
    // its arch
    c.lineJoin = 'round';
    c.beginPath();
    for (var q = 0; q <= steps; q++) {
      var sq = q / steps;
      if (q === 0) { c.moveTo(xOf(sq), yAt(sq) - top); } else { c.lineTo(xOf(sq), yAt(sq) - top); }
    }
    for (var u = steps; u >= 0; u--) {
      var su = u / steps;
      c.lineTo(xOf(su), yAt(su) - top + thick * depth(su));
    }
    c.closePath();
    c.fillStyle = look.fill;
    c.globalAlpha = 0.92;
    c.fill();
    c.globalAlpha = 1;
    c.strokeStyle = look.edge;
    c.lineWidth = 2;
    c.stroke();
    // the cord holes, through the bar near its top
    c.fillStyle = '#3b2314';
    cords.forEach(function (x) {
      c.beginPath();
      c.arc(xOf(x), yAt(x) - top + thick * 0.3, Math.max(2.5, Math.min(5, thick * 0.12)), 0, 2 * Math.PI);
      c.fill();
    });
    // where the mallet hits, for a moment
    var since = t - strikeFlash, sx = strikeSpot;
    if (since < 0.5) {
      c.globalAlpha = 1 - since / 0.5;
      c.fillStyle = '#f5b51f';
      c.beginPath();
      c.arc(xOf(sx), yAt(sx) - top - 12, 8 + 16 * since, 0, 2 * Math.PI);
      c.fill();
      c.globalAlpha = 1;
    }
    var mr = Math.max(7, Math.min(10, H * 0.04));
    shown(mr).forEach(function (m) { drawMark(m, H * 0.1, mr); });
    if (finger != null) {
      c.fillStyle = 'rgba(244, 196, 160, 0.92)';
      c.strokeStyle = '#a86b4a';
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(xOf(finger), yAt(finger) - top - 12, 9, 14, 0, 0, 2 * Math.PI);
      c.fill();
      c.stroke();
    }
  }

  /* ---------- The bars of partials ---------- */

  var bars = [];

  /* A ratio within a hair of a whole number, as the carving aims for, is
     written as the whole number. */
  function ratioText(r) {
    return Math.abs(r - Math.round(r)) < 0.03 ? String(Math.round(r)) : r.toFixed(2);
  }

  function buildBars() {
    barsBox.innerHTML = '';
    barsBox.style.gridTemplateColumns = 'repeat(' + N + ', minmax(0, 1fr))';
    bars = [];
    P.forEach(function (p, k) {
      var h = p.note, b = document.createElement('button');
      b.type = 'button';
      b.className = 'rh-bar';
      b.style.gridRow = '1';
      b.style.setProperty('--hv', h.color);
      b.style.setProperty('--hv-ink', letterOn(h.color));
      var offBy = Math.abs(h.cents) >= 15 ? (h.cents > 0 ? '+' : '−') + Math.abs(h.cents) + '¢' : '';
      var label = (KIND === 'pipe' ? 'Harmonic ' : 'Partial ') + p.n;
      b.setAttribute('aria-label', label + ', ' + h.name + h.octave + (offBy ? ', ' + offBy : '') + '. Tap to hear it alone.');
      b.innerHTML = '<span class="rh-num">' + p.n + '</span>' +
        '<span class="hv-well"><span class="hv-fill"></span></span>' +
        '<span class="hv-name">' + h.name + '<sub>' + h.octave + '</sub></span>' +
        '<span class="hv-step">×' + ratioText(p.ratio) + '</span>' +
        '<span class="hv-off">' + offBy + '</span>';
      b.addEventListener('click', function () {
        soundOne(k);
        b.classList.add('is-ringing');
        setTimeout(function () { b.classList.remove('is-ringing'); }, 700);
      });
      barsBox.appendChild(b);
      bars.push(b.querySelector('.hv-fill'));
    });
    var caption = document.createElement('span');
    caption.className = 'hv-caption';
    caption.style.gridRow = '2';
    caption.style.gridColumn = '1 / ' + (N + 1);
    caption.textContent = KIND === 'pipe' ? 'Open this hole to keep the harmonic:' : 'Touch the bar at this mark to keep the partial:';
    barsBox.appendChild(caption);
    P.forEach(function (p, k) {
      var cell = document.createElement('span');
      cell.className = 'hv-frets';
      cell.style.gridRow = '3';
      cell.style.gridColumn = String(k + 1);
      var mine = MARKS.filter(function (m) { return m.k === k; });
      if (mine.length) {
        var f = document.createElement('button');
        f.type = 'button';
        f.className = 'hv-fret';
        f.style.background = p.note.color;
        f.style.borderColor = p.note.color;
        f.style.color = letterOn(p.note.color);
        f.textContent = String(p.n);
        f.setAttribute('aria-label', KIND === 'pipe' ? 'Blow with this hole open' : 'Strike the bar and touch this mark');
        f.addEventListener('click', function () { useMark(mine[0]); });
        cell.appendChild(f);
      }
      barsBox.appendChild(cell);
    });
  }

  /* A circle under the bars: the pipe blows with that hole open for a
     moment and a half; the bar is struck with a finger on the mark. */
  function useMark(m) {
    clearTimeout(liftTimer);
    if (INST.blown) {
      setFinger(m.x);
      if (!blowing) { act(); }
      liftTimer = setTimeout(function () { if (pointer == null) { setFinger(null); } }, 1500);
    } else {
      setFinger(m.x);
      act(0.05);   // near the end, where every partial starts
      liftTimer = setTimeout(function () { if (pointer == null) { setFinger(null); } }, 400);
    }
  }

  function drawBars(t) {
    for (var k = 0; k < bars.length; k++) {
      var l = Math.abs(sizeNow(k, t)) / 0.35;
      var db = l > 0 ? 20 * Math.log(l) / Math.LN10 : -99;
      bars[k].style.height = (Math.max(0, Math.min(1, (db + 48) / 48)) * 100).toFixed(1) + '%';
    }
  }

  var STEP_WORDS = ['', 'a half step', 'a second', 'a minor third', 'a third', 'a fourth',
                    'a sharp fourth', 'a fifth', 'a minor sixth', 'a sixth', 'a flat seventh', 'a seventh'];
  var OCTAVE_WORDS = ['', 'an octave', 'two octaves', 'three octaves', 'four octaves'];
  function intervalWords(ratio) {
    var steps = Math.round(12 * Math.log(ratio) / Math.LN2), oct = Math.floor(steps / 12), rest = steps - 12 * oct;
    if (steps === 0) { return 'the lowest note'; }
    return (OCTAVE_WORDS[oct] || oct + ' octaves') + (rest ? (oct ? ' and ' : '') + STEP_WORDS[rest] : '') + ' up';
  }

  /* Quiet: never struck, or rung right down, as the status line has it. */
  function quiet(t) {
    var total = 0;
    for (var k = 0; k < N; k++) { total += Math.abs(sizeNow(k, t)); }
    return total < 0.004;
  }

  var lastStatus = '';
  function drawStatus(t) {
    var total = 0, most = 0, low = -1, best = -1;
    for (var k = 0; k < N; k++) {
      var l = Math.abs(sizeNow(k, t));
      total += l;
      if (l > most) { most = l; best = k; }
    }
    for (var j = 0; j < N; j++) { if (Math.abs(sizeNow(j, t)) > 0.5 * most) { low = j; break; } }
    var text;
    if (total < 0.004 || best < 0) {
      text = INST.blown ? (blowing ? 'The hole stops every harmonic here.' : 'Press Blow to blow into the pipe.') :
        (born > 0 && muted ? 'Muted.' : born > 0 && finger != null ? 'The finger stopped the bar.' : 'Tap the bar anywhere, or press Strike, to hit it.');
    } else {
      var k2 = INST.blown ? low : best, p = P[k2], h = p.note;
      text = (INST.blown ? 'Sounding: ' : 'Loudest now: ') + '<b style="background:' + h.color + ';color:' + letterOn(h.color) + '">' +
        h.name + '<sub>' + h.octave + '</sub></b>, ' + (INST.blown ? 'harmonic ' : 'partial ') + p.n +
        (k2 > 0 ? ', ' + intervalWords(p.ratio / P[0].ratio) : '');
    }
    if (text !== lastStatus) {
      status.innerHTML = text;
      lastStatus = text;
    }
  }

  function frame() {
    var t = now();
    if (Math.abs(canvas.getBoundingClientRect().width - W) > 0.5) { layout(); }
    c2.setTransform(dpr, 0, 0, dpr, 0, 0);
    c2.clearRect(0, 0, W, H);
    if (KIND === 'pipe') { drawPipe(t); } else { drawBar(t); }
    drawBars(t);
    drawStatus(t);
    requestAnimationFrame(frame);
  }

  /* ---------- The graphs further down the page ---------- */

  function chipSvg(x, y, h, size) {
    var w = size * 1.9 + (h.name.length > 1 ? size * 0.6 : 0);
    return '<rect x="' + (x - w / 2) + '" y="' + (y - size * 0.8) + '" width="' + w + '" height="' + (size * 1.3) +
      '" rx="' + (size * 0.35) + '" fill="' + h.color + '"/>' +
      '<text x="' + x + '" y="' + (y + size * 0.15) + '" text-anchor="middle" font-size="' + size +
      '" font-weight="800" fill="' + letterOn(h.color) + '">' + h.name + '</text>';
  }

  function compareSvg() {
    var low = P[0].ratio, top = P[N - 1].ratio / low + 0.6;
    var left = 20, right = 585, base = 170, roof = 50, most = Math.max.apply(null, P.map(function (p) { return p.w; }));
    var xOfR = function (q) { return left + (q / top) * (right - left); };
    var out = '<line x1="' + left + '" y1="' + base + '" x2="' + right + '" y2="' + base + '" stroke="#6b4a2b" stroke-width="2"/>';
    for (var n = 1; n < top; n++) {
      var x = xOfR(n);
      out += '<line x1="' + x + '" y1="' + base + '" x2="' + x + '" y2="' + roof + '" stroke="#9a8a74" stroke-width="2" stroke-dasharray="4 5"/>';
      out += '<text x="' + x + '" y="' + (base + 20) + '" text-anchor="middle" font-size="15" fill="#6b4a2b">' + n + '</text>';
    }
    P.forEach(function (p, k) {
      var x = xOfR(p.ratio / low), tall = (base - roof - 22) * (0.45 + 0.55 * p.w / most);
      out += '<line x1="' + x + '" y1="' + base + '" x2="' + x + '" y2="' + (base - tall) + '" stroke="' + p.note.color + '" stroke-width="7" stroke-linecap="round"/>';
      out += chipSvg(x, base - tall - 13 - (k % 2) * 20, p.note, 13);
    });
    out += '<text x="' + ((left + right) / 2) + '" y="' + (base + 42) + '" text-anchor="middle" font-size="15" fill="#6b4a2b">' +
      'times the frequency of the lowest ' + (KIND === 'pipe' ? 'harmonic' : 'partial') + '</text>';
    return '<svg viewBox="0 0 600 220" role="img" aria-label="The partials beside a string\'s harmonics">' + out + '</svg>';
  }

  /* A card's picture: the partial's shape along the pipe or bar, at its
     widest both ways, with its still points as white dots. */
  function shapeSvg(p) {
    var Wd = 300, a = 8, b = 292, mid = 42, amp = 26, up = '', down = '';
    var xs = function (u) { return a + u * (b - a); };
    var out = KIND === 'pipe' ?
      '<rect x="' + a + '" y="' + (mid - 30) + '" width="' + (b - a) + '" height="60" rx="4" fill="#2b7fc4" opacity="0.08"/>' :
      '<rect x="' + a + '" y="' + (mid - 30) + '" width="' + (b - a) + '" height="60" rx="4" fill="#c98a4b" opacity="0.1"/>';
    for (var i = 0; i <= 120; i++) {
      var u = i / 120, y = amp * p.shape(u);
      up += (i ? 'L' : 'M') + xs(u).toFixed(1) + ' ' + (mid - y).toFixed(1);
      down += (i ? 'L' : 'M') + xs(u).toFixed(1) + ' ' + (mid + y).toFixed(1);
    }
    out += '<line x1="' + a + '" y1="' + mid + '" x2="' + b + '" y2="' + mid + '" stroke="#6b4a2b" stroke-width="1" stroke-dasharray="3 3"/>';
    out += '<path d="' + up + '" fill="none" stroke="#3b2314" stroke-width="4.5" opacity="0.25"/>';
    out += '<path d="' + up + '" fill="none" stroke="' + p.note.color + '" stroke-width="3"/>';
    out += '<path d="' + down + '" fill="none" stroke="' + p.note.color + '" stroke-width="3" opacity="0.45"/>';
    var still = zeros(p.shape);
    if (KIND === 'pipe') {
      if (Math.abs(p.shape(0)) < 1e-6) { still.unshift(0); }
      if (Math.abs(p.shape(1)) < 1e-6) { still.push(1); }
    }
    still.forEach(function (x) {
      out += '<circle cx="' + xs(x).toFixed(1) + '" cy="' + mid + '" r="4.5" fill="#fff" stroke="#3b2314" stroke-width="1.5"/>';
    });
    return { svg: '<svg viewBox="0 0 ' + Wd + ' 84" aria-hidden="true">' + out + '</svg>', still: still };
  }

  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  /* ---------- The bars side by side, on the Bar Harmonics page ---------- */

  /* The three kinds of bar that bend differently. A vibraphone bar is
     carved in the marimba's proportions, so it shares the marimba's
     column and row. */
  var KINDS = [
    { model: 'glockenspiel', name: 'Glockenspiel', fill: '#c9ccd1', edge: '#6b7079', line: '#6b7079', dash: '6 5' },
    { model: 'xylophone', name: 'Xylophone', fill: '#d39a5c', edge: '#7a4a22', line: '#e8622a', dash: '' },
    { model: 'marimba', name: 'Marimba and vibraphone', fill: '#c98a4b', edge: '#7a4a22', line: '#7a4a22', dash: '' }
  ];
  function noteAt(ratio) { return noteOf(60 + 12 * Math.log(ratio) / Math.LN2, 60); }

  /* One cell of the grid: the bar itself, its arch and all, bent into
     one partial's shape at its widest, a faint copy bent the other way,
     and white dots where it is still. */
  function bentSvg(kind, k) {
    var m = SHAPES[kind.model], f = sampled(m.shapes[k]), deep = arch(kind.model);
    var a = 6, b = 194, mid = 36, amp = 17, thick = 13, steps = 100;
    var xs = function (u) { return (a + u * (b - a)).toFixed(1); };
    function outline(sign) {
      var top = '', under = '';
      for (var i = 0; i <= steps; i++) {
        var u = i / steps, y = mid - sign * amp * f(u) - thick * 0.4;
        top += (i ? 'L' : 'M') + xs(u) + ' ' + y.toFixed(1);
      }
      for (var j = steps; j >= 0; j--) {
        var v = j / steps, y2 = mid - sign * amp * f(v) - thick * 0.4 + thick * deep(v);
        under += 'L' + xs(v) + ' ' + y2.toFixed(1);
      }
      return top + under + 'Z';
    }
    var out = '<line x1="' + a + '" y1="' + mid + '" x2="' + b + '" y2="' + mid + '" stroke="#6b4a2b" stroke-width="0.8" stroke-dasharray="3 3"/>';
    out += '<path d="' + outline(-1) + '" fill="' + kind.fill + '" opacity="0.28"/>';
    out += '<path d="' + outline(1) + '" fill="' + kind.fill + '" stroke="' + kind.edge + '" stroke-width="1.2" stroke-linejoin="round"/>';
    zeros(f).forEach(function (x) {
      out += '<circle cx="' + xs(x) + '" cy="' + (mid - thick * 0.4 + thick * deep(x) / 2).toFixed(1) +
        '" r="3.4" fill="#fff" stroke="#3b2314" stroke-width="1.2"/>';
    });
    return '<svg viewBox="0 0 200 72" role="img" aria-label="' + kind.name + ' bar, partial ' + (k + 1) +
      ', still at ' + plural(zeros(f).length, 'point', 'points') + '">' + out + '</svg>';
  }

  function chipHtml(h) {
    return '<span class="hv-chip" style="background:' + h.color + ';color:' + letterOn(h.color) + '">' + h.name + '</span>';
  }

  /* Every partial of every kind of bar: a row for each partial, a column
     for each kind of bar. */
  function buildGrid() {
    var box = document.getElementById('lh-grid');
    if (!box || !SHAPES) { return; }
    var html = '<span></span>' + KINDS.map(function (kind) {
      return '<b class="lh-grid-head">' + kind.name + '</b>';
    }).join('');
    for (var k = 0; k < 4; k++) {
      html += '<b class="lh-grid-row">' + (k + 1) + '</b>';
      KINDS.forEach(function (kind) {
        var r = SHAPES[kind.model].ratios[k];
        html += '<figure class="lh-grid-cell"><figcaption>×' + ratioText(r) + ' ' + chipHtml(noteAt(r)) +
          '</figcaption>' + bentSvg(kind, k) + '</figure>';
      });
    }
    box.innerHTML = html;
  }

  /* Every kind of bar's partials on one chart, a row each, against a
     string's harmonics on the whole numbers. */
  function buildChart() {
    var box = document.getElementById('lh-chart');
    if (!box || !SHAPES) { return; }
    var left = 112, right = 588, top = 30, gap = 46, most = 18.6;
    var base = top + gap * (KINDS.length - 1) + 26;
    var xOfR = function (q) { return left + (q - 0.4) / (most - 0.4) * (right - left); };
    var out = '';
    for (var n = 1; n <= 18; n++) {
      var x = xOfR(n);
      out += '<line x1="' + x + '" y1="' + (top - 18) + '" x2="' + x + '" y2="' + base + '" stroke="#9a8a74" stroke-width="1.5" stroke-dasharray="3 4"/>';
      out += '<text x="' + x + '" y="' + (base + 18) + '" text-anchor="middle" font-size="14" fill="#6b4a2b">' + n + '</text>';
    }
    out += '<line x1="' + left + '" y1="' + base + '" x2="' + right + '" y2="' + base + '" stroke="#6b4a2b" stroke-width="2"/>';
    KINDS.forEach(function (kind, i) {
      var y = top + gap * i, words = kind.name === 'Marimba and vibraphone' ? ['Marimba and', 'vibraphone'] : [kind.name];
      out += '<line x1="' + xOfR(1) + '" y1="' + y + '" x2="' + right + '" y2="' + y + '" stroke="#d9c6aa" stroke-width="2"/>';
      words.forEach(function (w, j) {
        out += '<text x="' + (left - 14) + '" y="' + (y + 5 + (j - (words.length - 1) / 2) * 17) +
          '" text-anchor="end" font-size="15" font-weight="700" fill="#3b2314">' + w + '</text>';
      });
      SHAPES[kind.model].ratios.forEach(function (r) {
        var h = noteAt(r), cx = xOfR(r);
        out += '<circle cx="' + cx.toFixed(1) + '" cy="' + y + '" r="12" fill="' + h.color + '" stroke="#3b2314" stroke-width="1.2"/>';
        out += '<text x="' + cx.toFixed(1) + '" y="' + (y + 4.5) + '" text-anchor="middle" font-size="13" font-weight="800" fill="' +
          letterOn(h.color) + '">' + h.name + '</text>';
      });
    });
    out += '<text x="' + ((left + right) / 2) + '" y="' + (base + 40) + '" text-anchor="middle" font-size="15" fill="#6b4a2b">times the frequency of the lowest partial</text>';
    box.innerHTML = '<svg viewBox="0 0 600 ' + (base + 50) + '" role="img" aria-label="Each kind of bar\'s partials on one scale, against a string\'s harmonics">' + out + '</svg>';
  }

  /* Which bars bend alike: for each partial, the glockenspiel's,
     xylophone's and marimba's shapes on one picture. */
  function buildSame() {
    var box = document.getElementById('lh-same');
    if (!box || !SHAPES) { return; }
    var html = '';
    for (var k = 0; k < 4; k++) {
      var a = 8, b = 292, mid = 42, amp = 30, out = '';
      out += '<line x1="' + a + '" y1="' + mid + '" x2="' + b + '" y2="' + mid + '" stroke="#6b4a2b" stroke-width="1" stroke-dasharray="3 3"/>';
      KINDS.forEach(function (s) {
        var f = sampled(SHAPES[s.model].shapes[k]), d = '';
        for (var i = 0; i <= 120; i++) {
          var u = i / 120;
          d += (i ? 'L' : 'M') + (a + u * (b - a)).toFixed(1) + ' ' + (mid - amp * f(u)).toFixed(1);
        }
        out += '<path d="' + d + '" fill="none" stroke="' + s.line + '" stroke-width="3"' +
          (s.dash ? ' stroke-dasharray="' + s.dash + '"' : '') + ' stroke-linecap="round"/>';
      });
      html += '<figure class="hv-shape hv-shape-wide"><figcaption><b>Partial ' + (k + 1) + '</b></figcaption>' +
        '<svg viewBox="0 0 300 84" role="img" aria-label="Partial ' + (k + 1) + ' of a glockenspiel, xylophone and marimba bar">' +
        out + '</svg></figure>';
    }
    box.innerHTML = html;
  }

  function buildGraphs() {
    if (KIND === 'bar') { buildGrid(); buildChart(); buildSame(); return; }
    var cmp = document.getElementById('rh-compare');
    if (cmp) { cmp.innerHTML = compareSvg(); }
    var box = document.getElementById('rh-shapes');
    if (!box) { return; }
    box.innerHTML = '';
    var f1 = hertz(INST.base);
    P.forEach(function (p) {
      var h = p.note, pic = shapeSvg(p), fig = document.createElement('figure');
      fig.className = 'hv-shape hv-shape-wide';
      var inner = pic.still.filter(function (x) { return x > 0.005 && x < 0.995; }).length;
      var text = KIND === 'pipe' ?
        'Never squeezed at ' + plural(pic.still.length, 'point', 'points') + ', counting the open end' + (settings.pipe === 'open' ? 's' : '') :
        'Still at ' + plural(inner, 'point', 'points') + ' along the bar';
      fig.innerHTML = '<figcaption><b>' + (KIND === 'pipe' ? 'Harmonic ' : 'Partial ') + p.n + '</b> ' +
        '<span class="hv-chip" style="background:' + h.color + ';color:' + letterOn(h.color) + '">' + h.name + '<sub>' + h.octave + '</sub></span> ' +
        Math.round(p.ratio * f1) + ' Hz</figcaption>' + pic.svg + '<p>' + text + '</p>';
      box.appendChild(fig);
    });
  }

  /* ---------- Taps ---------- */

  var pointer = null, downAt = 0, liftTimer = null;

  /* Where a press lands along the pipe or bar: on a mark if one is within
     3% of the length, or right there. Only presses near the tube or bar
     count. */
  function touchAt(e) {
    var box = canvas.getBoundingClientRect();
    var s = shareOf(e.clientX - box.left), y = e.clientY - box.top;
    var band = KIND === 'pipe' ? [midY - tubeH * 1.6, midY + tubeH] : [H * 0.02, H * 0.8];
    if (y < band[0] || y > band[1] || s < 0.01 || s > 0.99) { return null; }
    var best = null, bestD = 0.03;
    MARKS.forEach(function (m) { if (Math.abs(m.x - s) < bestD) { bestD = Math.abs(m.x - s); best = m.x; } });
    return best == null ? s : best;
  }

  canvas.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    if (Math.abs(canvas.getBoundingClientRect().width - W) > 0.5) { layout(); }
    var x = touchAt(e);
    if (x == null) { return; }
    getAudio();
    /* A touch while the bar is quiet strikes it right there; a touch while
       it rings is a finger. The pipe is only ever blown with Blow, so a
       touch on it is always an open hole. */
    if (!INST.blown && quiet(now())) {
      var box = canvas.getBoundingClientRect();
      act(Math.max(0.01, Math.min(0.99, shareOf(e.clientX - box.left))));
      return;
    }
    pointer = e.pointerId;
    downAt = now();
    clearTimeout(liftTimer);
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* not offered */ }
    setFinger(x);
  });
  canvas.addEventListener('pointermove', function (e) {
    if (e.pointerId !== pointer) { return; }
    var x = touchAt(e);
    if (x != null && x !== finger) { setFinger(x); }
  });
  function lift(e) {
    if (e.pointerId !== pointer) { return; }
    pointer = null;
    var wait = MIN_TOUCH - (now() - downAt);
    if (wait > 0) {
      liftTimer = setTimeout(function () { if (pointer == null) { setFinger(null); } }, wait * 1000);
    } else {
      setFinger(null);
    }
  }
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);

  actButton.addEventListener('click', function () { act(); });
  if (muteButton) { muteButton.addEventListener('click', mute); }
  document.addEventListener('keydown', function (e) {
    if (e.code === 'Space' && !e.repeat && !/^(INPUT|TEXTAREA|BUTTON)$/.test(e.target.tagName)) {
      e.preventDefault();
      act();
    }
  });

  /* ---------- Settings ---------- */

  var PICKERS = '#rh-options button';
  function showSettings() {
    document.querySelectorAll(PICKERS).forEach(function (b) {
      ['pipe', 'bar', 'spot', 'parts', 'sound'].forEach(function (key) {
        if (b.dataset[key]) { b.setAttribute('aria-pressed', String(b.dataset[key] === settings[key])); }
      });
    });
  }
  (function () {
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest(PICKERS);
      if (!b) { return; }
      var key = ['pipe', 'bar', 'spot', 'parts', 'sound'].filter(function (k) { return b.dataset[k]; })[0];
      if (!key) { return; }
      settings[key] = b.dataset[key];
      if (key === 'pipe' || key === 'bar') {
        stopVoices();
        finger = null;
        choose();
        buildBars();
        if (KIND === 'pipe') { buildGraphs(); }
        showAct();
      }
      if (key === 'sound' && audio) {
        audio.master.gain.setTargetAtTime(settings.sound === 'on' ? 1 : 0, audio.ctx.currentTime, 0.02);
      }
      save();
      showSettings();
    });
  })();

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      for (var k = 0; k < N; k++) { size[k] = 0; target[k] = 0; }
      blowing = false;
      voices = null;
      showAct();
    }
  });

  choose();
  window.addEventListener('resize', layout);
  layout();
  buildBars();
  showSettings();
  showAct();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', buildGraphs);
  } else {
    buildGraphs();
  }
  requestAnimationFrame(frame);
})();
