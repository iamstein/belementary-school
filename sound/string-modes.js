/* A String's Modes: a string held at both ends, and the first eight shapes
   it can vibrate in. Each mode row turns its mode on and off; the string at
   the top shows the modes that are on, added together. Tapping the string
   plucks it, which starts all eight modes at once, each with the size the
   pluck gives it. Sine waves at C4 and its harmonics play what is shown. */
(function () {
  'use strict';

  var MODES = 8;
  var F1 = 261.63;   // C4, in hertz
  var NOTES = ['C4', 'C5', 'G5', 'C6', 'E6', 'G6', 'B♭6', 'C7'];
  var COLORS = ['#e0352b', '#e8741c', '#e5b400', '#3fae5a', '#2b7fc4', '#5a4fcf', '#a24bb0', '#e0679f'];
  var SLOW = 0.35;   // turns a second for mode 1 on screen: slow motion
  var LEVEL = 0.32;  // loudness of everything playing at once

  var root = document.getElementById('sm-game');
  if (!root) { return; }
  var stringCanvas = root.querySelector('.sm-string canvas');
  var list = root.querySelector('.sm-modes');
  var soundButton = root.querySelector('[data-sound]');
  var clearButton = root.querySelector('[data-clear]');

  var on = [];         // whether each mode is switched on
  var pluck = null;    // { at: seconds, size: [...], fade: [...] } after a tap
  var sound = true;
  var rows = [];

  /* ---------- Sound ---------- */

  var audio = null;

  function silentWav() {
    var n = 800;
    var bytes = [82, 73, 70, 70];
    var word = function (v, len) {
      for (var i = 0; i < len; i++) { bytes.push((v >> (8 * i)) & 255); }
    };
    word(36 + n, 4);
    bytes.push(87, 65, 86, 69, 102, 109, 116, 32);
    word(16, 4); word(1, 2); word(1, 2); word(8000, 4); word(8000, 4); word(1, 2); word(8, 2);
    bytes.push(100, 97, 116, 97);
    word(n, 4);
    for (var i = 0; i < n; i++) { bytes.push(128); }
    return 'data:audio/wav;base64,' + btoa(String.fromCharCode.apply(null, bytes));
  }

  /* Made on the first tap, as a phone asks. Playing a moment of silence
     through an audio element lets an iPhone play sound with its silent
     switch on. */
  function getAudio() {
    if (!audio) {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) { return null; }
      try {
        if (navigator.audioSession) { navigator.audioSession.type = 'playback'; }
      } catch (e) { /* not offered */ }
      try {
        var el = new Audio(silentWav());
        el.setAttribute('playsinline', '');
        var played = el.play();
        if (played && played.catch) { played.catch(function () {}); }
      } catch (e) { /* no audio element */ }
      var ctx = new Ctx();
      var comp = ctx.createDynamicsCompressor();
      var master = ctx.createGain();
      master.gain.value = sound ? 1 : 0;
      master.connect(comp);
      comp.connect(ctx.destination);
      var tick = ctx.createBufferSource();
      tick.buffer = ctx.createBuffer(1, 1, 22050);
      tick.connect(ctx.destination);
      tick.start(0);
      /* One steady sine wave per mode, silent until its mode is on. */
      var voices = [];
      for (var n = 1; n <= MODES; n++) {
        var osc = ctx.createOscillator();
        var g = ctx.createGain();
        osc.frequency.value = n * F1;
        g.gain.value = 0;
        osc.connect(g);
        g.connect(master);
        osc.start();
        voices.push(g);
      }
      audio = { ctx: ctx, out: master, voices: voices };
    }
    if (audio.ctx.state !== 'running') { audio.ctx.resume(); }
    return audio;
  }

  /* Each mode that is on plays at the same loudness, shared out so that
     more modes are no louder than one. */
  function steadySound() {
    if (!audio) { return; }
    var count = on.filter(Boolean).length;
    var now = audio.ctx.currentTime;
    audio.voices.forEach(function (g, i) {
      g.gain.cancelScheduledValues(now);
      g.gain.setTargetAtTime(on[i] ? LEVEL / Math.max(1, count) : 0, now, 0.03);
    });
  }

  function pluckSound(size, fade) {
    var a = getAudio();
    if (!a) { return; }
    var total = size.reduce(function (s, b) { return s + Math.abs(b); }, 0) || 1;
    var now = a.ctx.currentTime;
    size.forEach(function (b, i) {
      if (Math.abs(b) < 1e-3) { return; }
      var osc = a.ctx.createOscillator();
      var g = a.ctx.createGain();
      osc.frequency.value = (i + 1) * F1;
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(1.4 * LEVEL * Math.abs(b) / total, now + 0.005);
      g.gain.setTargetAtTime(0, now + 0.005, fade[i]);
      osc.connect(g);
      g.connect(a.out);
      osc.start(now);
      osc.stop(now + 6 * fade[i] + 0.1);
    });
  }

  /* ---------- Pictures ---------- */

  function fit(canvas) {
    var r = canvas.getBoundingClientRect();
    var dpr = window.devicePixelRatio || 1;
    var w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    var c = canvas.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { c: c, w: r.width, h: r.height };
  }

  /* How far each mode is swung out at time t, as a share of its full
     size: on modes at full size, plus whatever is left of a pluck. */
  function amounts(t) {
    var out = [];
    for (var i = 0; i < MODES; i++) {
      var n = i + 1;
      var a = on[i] ? Math.cos(2 * Math.PI * n * SLOW * t) : 0;
      if (pluck) {
        var since = t - pluck.at;
        a += pluck.size[i] * Math.exp(-since / pluck.fade[i]) * Math.cos(2 * Math.PI * n * SLOW * since);
      }
      out.push(a);
    }
    return out;
  }

  function sizes(t) {
    var out = [];
    for (var i = 0; i < MODES; i++) {
      var s = on[i] ? 1 : 0;
      if (pluck) { s += Math.abs(pluck.size[i]) * Math.exp(-(t - pluck.at) / pluck.fade[i]); }
      out.push(s);
    }
    return out;
  }

  function drawWave(c, w, h, pad, shape, color, width) {
    c.beginPath();
    var steps = Math.max(60, Math.round(w / 2));
    for (var k = 0; k <= steps; k++) {
      var x = k / steps;
      var px = pad + x * (w - 2 * pad);
      var py = h / 2 - shape(x);
      if (k === 0) { c.moveTo(px, py); } else { c.lineTo(px, py); }
    }
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.stroke();
  }

  function pegs(c, w, h, pad) {
    c.fillStyle = Shade('#6b4a2b', '#b98a5e');
    [pad, w - pad].forEach(function (x) {
      c.beginPath();
      c.arc(x, h / 2, 6, 0, 2 * Math.PI);
      c.fill();
    });
  }

  var PAD = 14;

  function draw(t) {
    var amt = amounts(t);
    var size = sizes(t);

    /* The string: every mode added up, scaled so the most it could ever
       swing still fits. */
    var s = fit(stringCanvas);
    s.c.clearRect(0, 0, s.w, s.h);
    var bound = Math.max(1, size.reduce(function (x, y) { return x + y; }, 0));
    var scale = 0.42 * s.h / bound;
    s.c.strokeStyle = Shade('rgba(107, 74, 43, 0.25)', 'rgba(230, 200, 170, 0.3)');
    s.c.lineWidth = 1;
    s.c.beginPath(); s.c.moveTo(PAD, s.h / 2); s.c.lineTo(s.w - PAD, s.h / 2); s.c.stroke();
    drawWave(s.c, s.w, s.h, PAD, function (x) {
      var y = 0;
      for (var i = 0; i < MODES; i++) { y += amt[i] * Math.sin((i + 1) * Math.PI * x); }
      return scale * y;
    }, Shade('#3b2314', '#f3d7c7'), 4);
    pegs(s.c, s.w, s.h, PAD);

    /* One row per mode. A smaller mode is drawn smaller, but by the square
       root of its share, so the small high modes of a pluck can still be
       seen. */
    rows.forEach(function (row, i) {
      var r = fit(row.canvas);
      r.c.clearRect(0, 0, r.w, r.h);
      var live = size[i] > 0.01;
      var full = 0.4 * r.h;
      if (!live) {
        // The mode's shape, faint and still, so a row that is off shows
        // what it would do.
        drawWave(r.c, r.w, r.h, 6, function (x) {
          return full * Math.sin((i + 1) * Math.PI * x);
        }, Shade('rgba(0, 0, 0, 0.12)', 'rgba(255, 255, 255, 0.16)'), 2);
      } else {
        var biggest = Math.max.apply(null, size);
        var k = full * Math.sqrt(size[i] / biggest) * (amt[i] / size[i]);
        drawWave(r.c, r.w, r.h, 6, function (x) {
          return k * Math.sin((i + 1) * Math.PI * x);
        }, COLORS[i], 3);
      }
      row.button.classList.toggle('is-live', live);
    });

    if (pluck && t - pluck.at > 6 * Math.max.apply(null, pluck.fade)) { pluck = null; }
  }

  function frame(ms) {
    draw(ms / 1000);
    requestAnimationFrame(frame);
  }

  /* ---------- Controls ---------- */

  function build() {
    for (var i = 0; i < MODES; i++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'sm-mode';
      b.style.setProperty('--sm', COLORS[i]);
      b.setAttribute('aria-label', 'Mode ' + (i + 1) + ', ' + (i + 1) + (i ? ' loops' : ' loop') +
        ', plays ' + NOTES[i].replace('♭', ' flat'));
      b.innerHTML = '<span class="sm-num">' + (i + 1) + '</span><canvas aria-hidden="true"></canvas>' +
        '<span class="sm-note">' + NOTES[i] + '</span>';
      b.dataset.mode = String(i);
      list.appendChild(b);
      rows.push({ button: b, canvas: b.querySelector('canvas') });
      on.push(i === 0);
    }
  }

  function showButtons() {
    rows.forEach(function (row, i) { row.button.setAttribute('aria-pressed', String(on[i])); });
    soundButton.setAttribute('aria-pressed', String(sound));
    soundButton.textContent = sound ? '🔊 Sound on' : '🔇 Sound off';
  }

  build();
  showButtons();

  list.addEventListener('click', function (e) {
    var b = e.target.closest('[data-mode]');
    if (!b) { return; }
    var i = Number(b.dataset.mode);
    on[i] = !on[i];
    getAudio();
    steadySound();
    showButtons();
  });

  clearButton.addEventListener('click', function () {
    on = on.map(function () { return false; });
    pluck = null;
    steadySound();
    showButtons();
  });

  soundButton.addEventListener('click', function () {
    sound = !sound;
    var a = getAudio();
    if (a) { a.out.gain.setTargetAtTime(sound ? 1 : 0, a.ctx.currentTime, 0.03); }
    steadySound();
    showButtons();
  });

  /* A pluck at a point p along the string, as a share of its length,
     starts mode n with size sin(n pi p) / n^2: the Fourier series of the
     triangle a finger pulls the string into. The high modes die away
     sooner than the low ones. */
  stringCanvas.addEventListener('pointerdown', function (e) {
    var r = stringCanvas.getBoundingClientRect();
    var p = (e.clientX - r.left - PAD) / (r.width - 2 * PAD);
    p = Math.max(0.02, Math.min(0.98, p));
    var size = [], fade = [];
    for (var n = 1; n <= MODES; n++) {
      size.push(Math.sin(n * Math.PI * p) / (n * n));
      fade.push(2.4 / Math.sqrt(n));
    }
    var top = Math.max.apply(null, size.map(Math.abs));
    size = size.map(function (b) { return Math.abs(b) < 1e-9 ? 0 : b / top; });
    pluck = { at: performance.now() / 1000, size: size, fade: fade };
    getAudio();
    steadySound();
    if (sound) { pluckSound(size, fade); }
  });

  requestAnimationFrame(frame);
})();
