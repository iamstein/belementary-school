/* Bell Harmonics and Gong Harmonics: a bell seen from below and a flat
   gong seen from the front, each struck and left to ring. Each rings with
   a handful of partials, and each partial bends the metal in its own
   pattern: a bell's rim into an oval, a three-cornered shape, a square and
   so on; a gong's face into patterns of still lines across it and still
   rings around it.

   The model is the one String Harmonics uses. A strike starts every
   partial at a size set by how much it moves where the strike lands. Each
   fades at its own rate, and a finger held on the metal fades each partial
   by how much it moves under the finger, so a partial that is still there
   keeps ringing. The picture is slowed down but drawn at one scale, and
   the sound is one sine wave per partial at its real pitch.

   The page says which instrument it is with data-instrument on #rh-tool. */
(function () {
  'use strict';

  var SLOW = 0.45;       // turns a second on screen for a partial at ratio 1: slow motion
  var DAMP = 400;        // how fast a finger stills a partial that moves under it, per second
  var MIN_TOUCH = 0.25;  // a quick tap still touches the metal this long, in seconds
  var MUTE = 25;         // how fast Mute, a whole hand, stills everything, per second
  var LEVEL = 0.16;      // loudness of a partial of size 1
  var STORE = 'round-harmonics-1';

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

  /* A well-tuned church bell, its partials as bell founders name them,
     against the prime. m is how many times the rim bends in and out going
     once around, so the rim is still at 2m points; rings is how many still
     rings run around the bell's side. The tierce, a minor third above the
     prime, is what makes a bell sound like a bell. Sizes are for a clapper
     striking the thick lip. */
  var BELL = {
    base: 72,            // the prime: C5
    partials: [
      { name: 'Hum', ratio: 0.5, m: 2, rings: 0, tau: 10, w: 0.5 },
      { name: 'Prime', ratio: 1.0, m: 2, rings: 1, tau: 6, w: 0.55 },
      { name: 'Tierce', ratio: 1.2, m: 3, rings: 1, tau: 5, w: 0.7 },
      { name: 'Quint', ratio: 1.5, m: 3, rings: 1, tau: 2.5, w: 0.3 },
      { name: 'Nominal', ratio: 2.0, m: 4, rings: 1, tau: 4, w: 1.0 },
      { name: 'Deciem', ratio: 2.5, m: 4, rings: 1, tau: 2.5, w: 0.45 },
      { name: 'Un\u00ADdeciem', ratio: 2.67, m: 2, rings: 2, tau: 1.8, w: 0.25 },
      { name: 'Duo\u00ADdeciem', ratio: 3.0, m: 5, rings: 1, tau: 1.8, w: 0.45 },
      { name: 'Upper octave', ratio: 4.0, m: 6, rings: 1, tau: 1.2, w: 0.35 }
    ],
    /* Where a finger on the rim leaves the partials with m bends ringing,
       in degrees from the clapper: at m × degrees = 90 their rim is still.
       One side of the clapper holds the even ones, the other the odd. */
    marks: [
      { m: 2, deg: 45, side: 1 },
      { m: 4, deg: 67.5, side: 1 },
      { m: 3, deg: 30, side: -1 },
      { m: 5, deg: 54, side: -1 },
      { m: 6, deg: 75, side: -1 }
    ]
  };

  /* A flat round gong, free at its edge, its partials against the lowest.
     m is how many still lines cross it, n how many still rings run around
     it; the ratios are those of a flat plate, so about right for a flat
     gong without a bump in the middle. */
  var GONG = {
    base: 48,            // the lowest partial: C3
    partials: [
      { m: 2, n: 0, ratio: 1.0, tau: 9, w: 1.0 },
      { m: 0, n: 1, ratio: 1.73, tau: 7, w: 0.8 },
      { m: 3, n: 0, ratio: 2.33, tau: 6, w: 0.75 },
      { m: 1, n: 1, ratio: 3.91, tau: 4.5, w: 0.55 },
      { m: 4, n: 0, ratio: 4.11, tau: 4, w: 0.55 },
      { m: 5, n: 0, ratio: 6.30, tau: 3, w: 0.4 },
      { m: 2, n: 1, ratio: 6.71, tau: 2.8, w: 0.4 },
      { m: 0, n: 2, ratio: 7.34, tau: 2.5, w: 0.4 },
      { m: 6, n: 0, ratio: 8.94, tau: 2, w: 0.3 }
    ],
    /* Where each still ring sits, as a share of the radius, and the first
       zero of the Bessel function that draws the shape across the radius. */
    rings: { '0,1': [2.405, 0.68], '1,1': [3.832, 0.78], '2,1': [5.136, 0.82], '0,2': [5.520, 0.84] }
  };

  /* A drumhead: a skin held tight at its rim, so the rim cannot move. Its
     shapes are Bessel functions, each with a zero at the rim, and its
     partials sit at the ratios of those zeros: m still lines across, and
     n still rings counting the rim itself. */
  var DRUM = {
    base: 40,            // the lowest partial: E2, about where a floor tom sits
    thump: true,         // a stick's knock and a skin's pitch drop, in the sound only
    partials: [
      { m: 0, n: 1, zero: 2.4048, tau: 0.45, w: 1.0 },
      { m: 1, n: 1, zero: 3.8317, tau: 0.4, w: 0.8 },
      { m: 2, n: 1, zero: 5.1356, tau: 0.3, w: 0.65 },
      { m: 0, n: 2, zero: 5.5201, tau: 0.2, w: 0.5 },
      { m: 3, n: 1, zero: 6.3802, tau: 0.25, w: 0.5 },
      { m: 1, n: 2, zero: 7.0156, tau: 0.18, w: 0.4 },
      { m: 4, n: 1, zero: 7.5883, tau: 0.2, w: 0.35 },
      { m: 2, n: 2, zero: 8.4172, tau: 0.15, w: 0.3 },
      { m: 0, n: 3, zero: 8.6537, tau: 0.12, w: 0.3 }
    ]
  };
  DRUM.partials.forEach(function (p) { p.ratio = Math.round(p.zero / 2.4048 * 100) / 100; });

  /* ---------- The metal, without a screen ---------- */

  function besselJ(m, x) {
    var t = Math.pow(x / 2, m), sum = 0;
    for (var f = 2; f <= m; f++) { t /= f; }
    for (var k = 0; k < 40; k++) {
      sum += t;
      t *= -(x * x / 4) / ((k + 1) * (k + 1 + m));
    }
    return sum;
  }

  /* A gong partial's shape across the radius, from 0 at the center to 1 at
     the edge, at most 1 in size. With no still ring it grows toward the
     edge; with rings it is a Bessel function with zeros where they are. */
  function radialMaker(p) {
    if (p.n === 0) { return function (r) { return Math.pow(r, p.m); }; }
    var spec = GONG.rings[p.m + ',' + p.n];
    var lambda = spec[0] / spec[1];
    var most = 0;
    for (var i = 0; i <= 200; i++) { most = Math.max(most, Math.abs(besselJ(p.m, lambda * i / 200))); }
    return function (r) { return besselJ(p.m, lambda * r) / most; };
  }
  GONG.partials.forEach(function (p) { p.radial = radialMaker(p); });
  DRUM.partials.forEach(function (p) {
    var most = 0;
    for (var i = 0; i <= 200; i++) { most = Math.max(most, Math.abs(besselJ(p.m, p.zero * i / 200))); }
    p.radial = function (r) { return besselJ(p.m, p.zero * r) / most; };
  });

  /* The nearest note to `midi`, spelled by its step above `base`. */
  function noteOf(midi, base) {
    var near = Math.round(midi);
    var spelled = spellAbove(((base % 12) + 12) % 12, near - base);
    return {
      midi: near,
      cents: Math.round((midi - near) * 100),
      name: spelled.name,
      octave: Math.floor((near - spelled.acc) / 12) - 1,
      color: COLORS[((near % 12) + 12) % 12]
    };
  }
  function partialNote(inst, p) { return noteOf(inst.base + 12 * Math.log(p.ratio) / Math.LN2, inst.base); }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { BELL: BELL, GONG: GONG, DRUM: DRUM, besselJ: besselJ, partialNote: partialNote };
  }
  if (typeof document === 'undefined') { return; }

  var root = document.getElementById('rh-tool');
  if (!root) { return; }
  var KIND = { gong: 'gong', drum: 'drum' }[root.dataset.instrument] || 'bell';
  var INST = { gong: GONG, drum: DRUM, bell: BELL }[KIND];
  var FACE = KIND !== 'bell';   // seen from the front, struck and touched anywhere
  var P = INST.partials, N = P.length;
  var canvas = root.querySelector('.rh-picture canvas');
  var barsBox = root.querySelector('.rh-bars');
  var status = root.querySelector('.rh-status');
  var strikeButton = root.querySelector('.rh-strike');
  var muteButton = root.querySelector('.rh-mute');
  var options = document.getElementById('rh-options');

  // the strike sizes add up to 1, so the picture's scale is the same for both
  var wSum = P.reduce(function (s, p) { return s + p.w; }, 0);
  P.forEach(function (p) { p.w /= wSum; p.note = partialNote(INST, p); });

  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { saved = {}; }
  var settings = {
    parts: saved.parts === 'hide' ? 'hide' : 'show',
    sound: saved.sound === 'off' ? 'off' : 'on',
    spot: saved.spot === 'center' || saved.spot === 'centre' ? 'center' : 'edge'   // 'centre' was saved before 2027
  };
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch (e) { /* private mode */ }
  }

  /* Where the clapper or mallet strikes: an angle (0 to the right, a
     quarter turn up from there), and for the gong a share of the radius. */
  var strikeAngle = Math.PI, strikeR = 0.55;
  function setSpot() {
    if (FACE) {
      strikeR = settings.spot === 'center' ? 0 : (KIND === 'drum' ? 0.7 : 0.55);
      strikeAngle = Math.PI * 1.15;
    } else {
      strikeAngle = Math.PI;
    }
  }
  setSpot();

  /* How much partial k moves at (r, angle): the bell's rim only, so r is
     ignored; on the gong, across the face. */
  function shapeAt(k, r, angle) {
    var p = P[k], around = Math.cos(p.m * (angle - strikeAngle));
    return FACE ? p.radial(r) * around : around;
  }

  var size = [], rate = [], at = 0, born = 0, finger = null, muted = false;
  for (var i = 0; i < N; i++) { size.push(0); rate.push(1 / P[i].tau); }

  function now() { return performance.now() / 1000; }
  function sizeNow(k, t) { return size[k] * Math.exp(-rate[k] * (t - at)); }
  function settle(t) {
    for (var k = 0; k < N; k++) { size[k] = sizeNow(k, t); }
    at = t;
  }
  function fadeRate(k) {
    var r = 1 / P[k].tau + (muted ? MUTE : 0);
    if (finger) {
      var s = shapeAt(k, finger.r, finger.angle);
      r += DAMP * s * s;
    }
    return r;
  }

  /* ---------- Sound ---------- */

  var audio = null, voices = null;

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

  function hertz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function loudness(k, s) { return LEVEL * Math.abs(s); }

  function stopVoices(when) {
    if (!voices) { return; }
    voices.forEach(function (v) {
      v.gain.gain.cancelScheduledValues(when);
      v.gain.gain.setTargetAtTime(0, when, 0.01);
      try { v.osc.stop(when + 0.1); } catch (e) { /* already stopped */ }
    });
    voices = null;
  }

  function soundStrike() {
    var a = getAudio();
    if (!a) { return; }
    var t = a.ctx.currentTime;
    stopVoices(t);
    var f1 = hertz(INST.base);
    voices = P.map(function (p, k) {
      var osc = a.ctx.createOscillator();
      var g = a.ctx.createGain();
      osc.frequency.value = p.ratio * f1;
      if (INST.thump) {
        // a hit skin is stretched tighter for a moment, so it starts a
        // little sharp and settles
        osc.frequency.setValueAtTime(p.ratio * f1 * 1.1, t);
        osc.frequency.setTargetAtTime(p.ratio * f1, t, 0.05);
      }
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(loudness(k, size[k]), t + 0.003);
      g.gain.setTargetAtTime(0, t + 0.003, 1 / rate[k]);
      osc.connect(g);
      g.connect(a.master);
      osc.start(t);
      osc.stop(t + 60);
      return { osc: osc, gain: g };
    });
    if (INST.thump) { knock(a, t); }
  }

  /* The stick's knock on a drum: a few hundredths of a second of muffled noise. */
  function knock(a, t) {
    var len = Math.round(a.ctx.sampleRate * 0.06), buf = a.ctx.createBuffer(1, len, a.ctx.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) { d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (a.ctx.sampleRate * 0.012)); }
    var src = a.ctx.createBufferSource(), low = a.ctx.createBiquadFilter(), g = a.ctx.createGain();
    src.buffer = buf;
    low.type = 'lowpass';
    low.frequency.value = 1200;
    var hit = 0;
    for (var k = 0; k < N; k++) { hit += Math.abs(size[k]); }
    g.gain.value = 0.5 * Math.min(1, hit);
    src.connect(low);
    low.connect(g);
    g.connect(a.master);
    src.start(t);
  }

  function soundFades(t) {
    if (!voices || !audio) { return; }
    var when = audio.ctx.currentTime;
    voices.forEach(function (v, k) {
      v.gain.gain.cancelScheduledValues(when);
      v.gain.gain.setValueAtTime(loudness(k, sizeNow(k, t)), when);
      v.gain.gain.setTargetAtTime(0, when, 1 / rate[k]);
    });
  }

  function soundOne(k) {
    var a = getAudio();
    if (!a) { return; }
    var t = a.ctx.currentTime;
    var osc = a.ctx.createOscillator();
    var g = a.ctx.createGain();
    osc.frequency.value = P[k].ratio * hertz(INST.base);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.22, t + 0.01);
    g.gain.setTargetAtTime(0, t + 0.01, 0.6);
    osc.connect(g);
    g.connect(a.master);
    osc.start(t);
    osc.stop(t + 4);
  }

  /* ---------- Striking and the finger ---------- */

  var strikeFlash = -10;

  function strike() {
    var t = now();
    muted = false;
    for (var k = 0; k < N; k++) {
      size[k] = P[k].w * (FACE ? P[k].radial(strikeR) : 1);
      rate[k] = fadeRate(k);
    }
    at = t;
    born = t;
    strikeFlash = t;
    if (FACE) { patterns(); }
    soundStrike();
  }

  function setFinger(f) {
    var t = now();
    settle(t);
    finger = f;
    for (var k = 0; k < N; k++) { rate[k] = fadeRate(k); }
    soundFades(t);
  }

  /* Mute: a whole hand on the instrument, which stills every partial in
     a quarter of a second, until the next strike. */
  function mute() {
    var t = now();
    settle(t);
    muted = true;
    for (var k = 0; k < N; k++) { rate[k] = fadeRate(k); }
    soundFades(t);
  }

  /* ---------- Drawing ---------- */

  var c2 = canvas.getContext('2d');
  var W = 0, H = 0, dpr = 1, cx = 0, cy = 0, R = 0;

  function layout() {
    var box = canvas.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    W = box.width;
    H = box.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    cx = W / 2;
    cy = KIND === 'gong' ? H * 0.53 : H / 2;
    R = Math.min(W, H) * (KIND === 'gong' ? 0.4 : KIND === 'drum' ? 0.42 : 0.31);
  }

  function letterOn(hex) {
    var v = [1, 3, 5].map(function (i) {
      var c = parseInt(hex.substr(i, 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    var l = 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    return 1.05 / (l + 0.05) >= (l + 0.05) / 0.0625 ? '#fff' : '#2a1a0e';
  }

  /* Each partial's size times where it is in its swing, now. */
  function swings(t) {
    var tt = t - born, out = [];
    for (var k = 0; k < N; k++) {
      out.push(sizeNow(k, t) * Math.cos(2 * Math.PI * P[k].ratio * SLOW * tt));
    }
    return out;
  }

  /* The bell: the rim seen from below, pushed out and in by every partial
     at once, at one scale throughout. */
  function drawBell(t) {
    var c = c2, sw = swings(t), steps = 180, px = R * 0.32;
    function rimAt(angle) {
      var d = 0;
      for (var k = 0; k < N; k++) { d += sw[k] * Math.cos(P[k].m * (angle - strikeAngle)); }
      return R + px * d;
    }
    function trace(fn) {
      c.beginPath();
      for (var i = 0; i <= steps; i++) {
        var a = 2 * Math.PI * i / steps, r = fn(a);
        var x = cx + r * Math.cos(a), y = cy - r * Math.sin(a);
        if (i === 0) { c.moveTo(x, y); } else { c.lineTo(x, y); }
      }
      c.closePath();
    }
    // inside the bell, dark toward its top
    var g = c.createRadialGradient(cx, cy, R * 0.1, cx, cy, R * 1.1);
    g.addColorStop(0, '#1d120a');
    g.addColorStop(1, '#5a3a1e');
    trace(rimAt);
    c.fillStyle = g;
    c.fill();
    // the rim
    c.lineWidth = Math.max(6, R * 0.13);
    c.strokeStyle = '#c99a4b';
    c.lineJoin = 'round';
    c.stroke();
    c.lineWidth = 1.5;
    c.strokeStyle = '#7a5424';
    c.stroke();
    // each loud partial's own rim, thin, in its color
    if (settings.parts === 'show') {
      var loudest = 0;
      for (var k = 0; k < N; k++) { loudest = Math.max(loudest, Math.abs(sizeNow(k, t))); }
      for (var j = 0; j < N; j++) {
        var share = loudest > 0 ? Math.abs(sizeNow(j, t)) / loudest : 0;
        if (share < 0.06) { continue; }
        (function (j) {
          trace(function (a) { return R + px * sw[j] * Math.cos(P[j].m * (a - strikeAngle)); });
        })(j);
        c.strokeStyle = P[j].note.color;
        c.globalAlpha = Math.min(0.75, 0.25 + 0.5 * share);
        c.lineWidth = 1.75;
        c.stroke();
        c.globalAlpha = 1;
      }
    }
    // the marks where a finger leaves some partials ringing
    var mr = Math.max(7, Math.min(11, R * 0.085));
    c.font = '800 ' + Math.round(mr * 1.3) + 'px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    INST.marks.forEach(function (mk) {
      var a = markAngle(mk), color = markColor(mk.m);
      var r0 = R + R * 0.09, r1 = R + R * 0.2, r2 = R + R * 0.2 + mr + 2;
      c.strokeStyle = color;
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(cx + r0 * Math.cos(a), cy - r0 * Math.sin(a));
      c.lineTo(cx + r1 * Math.cos(a), cy - r1 * Math.sin(a));
      c.stroke();
      c.fillStyle = color;
      c.beginPath();
      c.arc(cx + r2 * Math.cos(a), cy - r2 * Math.sin(a), mr, 0, 2 * Math.PI);
      c.fill();
      c.fillStyle = letterOn(color);
      c.fillText(String(mk.m), cx + r2 * Math.cos(a), cy - r2 * Math.sin(a) + 0.5);
    });
    // the clapper, resting just inside the rim where it strikes
    var since = t - strikeFlash, kx = cx + (R - R * 0.2) * Math.cos(strikeAngle), ky = cy - (R - R * 0.2) * Math.sin(strikeAngle);
    c.fillStyle = '#8a6a4a';
    c.beginPath();
    c.arc(kx, ky, R * 0.09, 0, 2 * Math.PI);
    c.fill();
    if (since < 0.5) {
      c.globalAlpha = 1 - since / 0.5;
      c.fillStyle = '#f5b51f';
      c.beginPath();
      c.arc(cx + R * Math.cos(strikeAngle), cy - R * Math.sin(strikeAngle), 8 + 16 * since, 0, 2 * Math.PI);
      c.fill();
      c.globalAlpha = 1;
    }
    if (finger) {
      var fr = rimAt(finger.angle);
      drawFinger(cx + fr * Math.cos(finger.angle), cy - fr * Math.sin(finger.angle));
    }
  }

  function markAngle(mk) { return strikeAngle + mk.side * mk.deg * Math.PI / 180; }

  /* A mark takes the color of the loudest partial it keeps. */
  function markColor(m) {
    var best = null;
    P.forEach(function (p) { if (p.m === m && (!best || p.w > best.w)) { best = p; } });
    return best ? best.note.color : '#888';
  }

  function drawFinger(x, y) {
    var c = c2;
    c.fillStyle = 'rgba(244, 196, 160, 0.92)';
    c.strokeStyle = '#a86b4a';
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(x, y, 10, 14, 0, 0, 2 * Math.PI);
    c.fill();
    c.stroke();
  }

  /* The gong: its face, lighter where the metal moves toward you and
     darker where it moves away, worked out on a small grid. */
  var GRID = 120, gridR = [], gridA = [], inside = [], pattern = [];
  var off = document.createElement('canvas');
  off.width = GRID;
  off.height = GRID;
  var offCtx = off.getContext('2d');
  var img = offCtx.createImageData(GRID, GRID);
  if (FACE) {
    for (var y = 0; y < GRID; y++) {
      for (var x = 0; x < GRID; x++) {
        var u = (x + 0.5) / GRID * 2 - 1, v = 1 - (y + 0.5) / GRID * 2;
        var rr = Math.sqrt(u * u + v * v);
        gridR.push(rr);
        gridA.push(Math.atan2(v, u));
        inside.push(rr <= 1.02);
      }
    }
  }
  /* Each partial's shape on the grid, turned to face the mallet. */
  function patterns() {
    pattern = P.map(function (p, k) {
      var a = new Float32Array(GRID * GRID);
      for (var i = 0; i < a.length; i++) {
        if (inside[i]) { a[i] = shapeAt(k, Math.min(1, gridR[i]), gridA[i]); }
      }
      return a;
    });
  }
  if (FACE) { patterns(); }

  // bronze for the gong; a cream skin for the drum
  var BRONZE = KIND === 'drum' ? [236, 222, 192] : [196, 146, 72];
  var LIGHT = KIND === 'drum' ? [255, 253, 244] : [255, 238, 184];
  var DARK = KIND === 'drum' ? [150, 122, 84] : [86, 52, 20];
  function shade(v, out, o) {
    var to = v > 0 ? LIGHT : DARK, s = Math.min(1, Math.abs(v));
    out[o] = BRONZE[0] + (to[0] - BRONZE[0]) * s;
    out[o + 1] = BRONZE[1] + (to[1] - BRONZE[1]) * s;
    out[o + 2] = BRONZE[2] + (to[2] - BRONZE[2]) * s;
    out[o + 3] = 255;
  }

  function drawGong(t) {
    var c = c2, sw = swings(t), d = img.data;
    if (KIND === 'drum') {
      // the drum's shell, seen from above, with its tuning lugs
      c.fillStyle = '#b5362b';
      c.beginPath();
      c.arc(cx, cy, R * 1.12, 0, 2 * Math.PI);
      c.fill();
      c.fillStyle = '#c9ccd1';
      for (var lug = 0; lug < 10; lug++) {
        var la = lug * Math.PI / 5;
        c.beginPath();
        c.arc(cx + R * 1.06 * Math.cos(la), cy - R * 1.06 * Math.sin(la), Math.max(2.5, R * 0.03), 0, 2 * Math.PI);
        c.fill();
      }
    } else {
    // the frame it hangs from
    c.strokeStyle = Shade('#6b4226', '#a87850');
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(cx - R * 1.25, cy + R * 1.1);
    c.lineTo(cx - R * 1.25, cy - R * 1.22);
    c.lineTo(cx + R * 1.25, cy - R * 1.22);
    c.lineTo(cx + R * 1.25, cy + R * 1.1);
    c.stroke();
    c.strokeStyle = Shade('#8a6a4a', '#b0906e');
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(cx - R * 0.45, cy - R * 1.22);
    c.lineTo(cx - R * 0.3, cy - R * 0.95);
    c.moveTo(cx + R * 0.45, cy - R * 1.22);
    c.lineTo(cx + R * 0.3, cy - R * 0.95);
    c.stroke();
    }
    for (var i = 0, o = 0; i < GRID * GRID; i++, o += 4) {
      if (!inside[i]) { d[o + 3] = 0; continue; }
      var disp = 0;
      for (var k = 0; k < N; k++) { disp += sw[k] * pattern[k][i]; }
      shade(disp * 6, d, o);
    }
    offCtx.putImageData(img, 0, 0);
    c.save();
    c.beginPath();
    c.arc(cx, cy, R, 0, 2 * Math.PI);
    c.clip();
    c.imageSmoothingEnabled = true;
    c.drawImage(off, cx - R * 1.0, cy - R * 1.0, R * 2.0, R * 2.0);
    c.restore();
    c.strokeStyle = '#7a5424';
    c.lineWidth = Math.max(3, R * 0.03);
    c.beginPath();
    c.arc(cx, cy, R, 0, 2 * Math.PI);
    c.stroke();
    // where the mallet strikes
    var mx = cx + strikeR * R * Math.cos(strikeAngle), my = cy - strikeR * R * Math.sin(strikeAngle);
    c.strokeStyle = 'rgba(59, 35, 20, 0.6)';
    c.lineWidth = 2;
    c.setLineDash([4, 4]);
    c.beginPath();
    c.arc(mx, my, Math.max(8, R * 0.07), 0, 2 * Math.PI);
    c.stroke();
    c.setLineDash([]);
    var since = t - strikeFlash;
    if (since < 0.5) {
      c.globalAlpha = 1 - since / 0.5;
      c.fillStyle = '#f5b51f';
      c.beginPath();
      c.arc(mx, my, 8 + 16 * since, 0, 2 * Math.PI);
      c.fill();
      c.globalAlpha = 1;
    }
    if (finger) {
      drawFinger(cx + finger.r * R * Math.cos(finger.angle), cy - finger.r * R * Math.sin(finger.angle));
    }
  }

  /* ---------- The bars ---------- */

  var bars = [];

  function stepLabel(p) { return '×' + String(Math.round(p.ratio * 100) / 100); }

  function buildBars() {
    barsBox.innerHTML = '';
    barsBox.style.gridTemplateColumns = 'repeat(' + N + ', minmax(0, 1fr))';
    bars = [];
    P.forEach(function (p, k) {
      var h = p.note;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'rh-bar';
      b.style.gridRow = '1';
      b.style.setProperty('--hv', h.color);
      b.style.setProperty('--hv-ink', letterOn(h.color));
      var offBy = Math.abs(h.cents) >= 15 ? (h.cents > 0 ? '+' : '−') + Math.abs(h.cents) + '¢' : '';
      var label = KIND === 'bell' ? p.name : String(k + 1);
      b.setAttribute('aria-label', (KIND === 'bell' ? p.name : 'Partial ' + (k + 1)) + ', ' + h.name + h.octave +
        (offBy ? ', ' + offBy : '') + '. Tap to hear it alone.');
      b.innerHTML = '<span class="rh-num">' + label + '</span>' +
        '<span class="hv-well"><span class="hv-fill"></span></span>' +
        '<span class="hv-name">' + h.name + '<sub>' + h.octave + '</sub></span>' +
        '<span class="hv-step">' + stepLabel(p) + '</span>' +
        '<span class="hv-off">' + offBy + '</span>';
      b.addEventListener('click', function () {
        soundOne(k);
        b.classList.add('is-ringing');
        setTimeout(function () { b.classList.remove('is-ringing'); }, 700);
      });
      barsBox.appendChild(b);
      bars.push(b.querySelector('.hv-fill'));
    });
    if (KIND !== 'bell') { return; }
    /* For the bell, the rim mark that keeps each partial ringing; tapping
       one strikes the bell with a finger on that mark. */
    var caption = document.createElement('span');
    caption.className = 'hv-caption';
    caption.style.gridRow = '2';
    caption.style.gridColumn = '1 / ' + (N + 1);
    caption.textContent = 'Touch the rim at this mark to keep the partial ringing:';
    barsBox.appendChild(caption);
    P.forEach(function (p, k) {
      var cell = document.createElement('span');
      cell.className = 'hv-frets';
      cell.style.gridRow = '3';
      cell.style.gridColumn = String(k + 1);
      var mk = INST.marks.filter(function (x) { return x.m === p.m; })[0];
      if (mk) {
        var f = document.createElement('button');
        f.type = 'button';
        f.className = 'hv-fret';
        f.style.background = markColor(p.m);
        f.style.color = letterOn(markColor(p.m));
        f.style.borderColor = markColor(p.m);
        f.textContent = String(mk.m);
        f.setAttribute('aria-label', 'Strike the bell and touch mark ' + mk.m);
        f.addEventListener('click', function () { touchAndStrike({ r: 1, angle: markAngle(mk) }); });
        cell.appendChild(f);
      }
      barsBox.appendChild(cell);
    });
  }

  function drawBars(t) {
    for (var k = 0; k < bars.length; k++) {
      var l = Math.abs(sizeNow(k, t)) / 0.25;
      var db = l > 0 ? 20 * Math.log(l) / Math.LN10 : -99;
      bars[k].style.height = (Math.max(0, Math.min(1, (db + 48) / 48)) * 100).toFixed(1) + '%';
    }
  }

  /* Quiet: never struck, or rung right down, as the status line has it. */
  function quiet(t) {
    var total = 0;
    for (var k = 0; k < N; k++) { total += Math.abs(sizeNow(k, t)); }
    return total < 0.002;
  }

  var lastStatus = '';
  function drawStatus(t) {
    var best = -1, most = 0, total = 0;
    for (var k = 0; k < N; k++) {
      var l = Math.abs(sizeNow(k, t));
      total += l;
      if (l > most) { most = l; best = k; }
    }
    var text;
    if (total < 0.002 || best < 0) {
      text = born > 0 && muted ? 'Muted.' : born > 0 && finger ? 'The finger stopped the ' + KIND + '.' :
        (KIND === 'bell' ? 'Tap the bell, or press Strike, to ring it.' : 'Tap the ' + KIND + ' anywhere, or press Strike, to strike it.');
    } else {
      var p = P[best], h = p.note;
      text = 'Loudest now: <b style="background:' + h.color + ';color:' + letterOn(h.color) + '">' +
        h.name + '<sub>' + h.octave + '</sub></b>, ' +
        (KIND === 'bell' ? 'the ' + p.name.toLowerCase() : 'partial ' + (best + 1));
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
    if (FACE) { drawGong(t); } else { drawBell(t); }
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

  /* The partials' frequencies beside a string's harmonics: gray dashed
     lines for a string whose open note is the lowest partial. */
  function compareSvg() {
    var low = P[0].ratio, top = P[N - 1].ratio / low + 0.6;
    var left = 20, right = 585, base = 170, roof = 50;
    var xOf = function (q) { return left + (q / top) * (right - left); };
    var out = '<line x1="' + left + '" y1="' + base + '" x2="' + right + '" y2="' + base + '" stroke="#6b4a2b" stroke-width="2"/>';
    for (var n = 1; n < top; n++) {
      var x = xOf(n);
      out += '<line x1="' + x + '" y1="' + base + '" x2="' + x + '" y2="' + roof + '" stroke="#9a8a74" stroke-width="2" stroke-dasharray="4 5"/>';
      out += '<text x="' + x + '" y="' + (base + 20) + '" text-anchor="middle" font-size="15" fill="#6b4a2b">' + n + '</text>';
    }
    P.forEach(function (p, k) {
      var x = xOf(p.ratio / low), h = p.note, tall = (base - roof - 22) * (0.45 + 0.55 * p.w / P.reduce(function (s, q) { return Math.max(s, q.w); }, 0));
      out += '<line x1="' + x + '" y1="' + base + '" x2="' + x + '" y2="' + (base - tall) + '" stroke="' + h.color + '" stroke-width="7" stroke-linecap="round"/>';
      // every other chip sits higher, so close partials do not cover each other
      out += chipSvg(x, base - tall - 13 - (k % 2) * 20, h, 13);
    });
    out += '<text x="' + ((left + right) / 2) + '" y="' + (base + 42) + '" text-anchor="middle" font-size="15" fill="#6b4a2b">' +
      'times the frequency of the lowest partial</text>';
    return '<svg viewBox="0 0 600 220" role="img" aria-label="The partials beside a string\'s harmonics">' + out + '</svg>';
  }

  /* One card per partial: its shape, still points or lines in white. */
  function bellShapeSvg(p) {
    var r0 = 46, bump = 13, c0 = 60, out = '', path = '', pale = '';
    out += '<circle cx="' + c0 + '" cy="' + c0 + '" r="' + r0 + '" fill="#2a1a0e" opacity="0.12"/>';
    out += '<circle cx="' + c0 + '" cy="' + c0 + '" r="' + r0 + '" fill="none" stroke="#6b4a2b" stroke-width="1" stroke-dasharray="3 3"/>';
    for (var i = 0; i <= 120; i++) {
      var a = 2 * Math.PI * i / 120, r1 = r0 + bump * Math.cos(p.m * (a - Math.PI)), r2 = r0 - bump * Math.cos(p.m * (a - Math.PI));
      path += (i ? 'L' : 'M') + (c0 + r1 * Math.cos(a)).toFixed(1) + ' ' + (c0 - r1 * Math.sin(a)).toFixed(1);
      pale += (i ? 'L' : 'M') + (c0 + r2 * Math.cos(a)).toFixed(1) + ' ' + (c0 - r2 * Math.sin(a)).toFixed(1);
    }
    out += '<path d="' + path + 'Z" fill="none" stroke="#3b2314" stroke-width="5" opacity="0.2"/>';
    out += '<path d="' + path + 'Z" fill="none" stroke="' + p.note.color + '" stroke-width="3.5"/>';
    out += '<path d="' + pale + 'Z" fill="none" stroke="' + p.note.color + '" stroke-width="3" opacity="0.4"/>';
    for (var j = 0; j < 2 * p.m; j++) {
      var na = Math.PI + (Math.PI / 2 + j * Math.PI) / p.m;
      out += '<circle cx="' + (c0 + r0 * Math.cos(na)).toFixed(1) + '" cy="' + (c0 - r0 * Math.sin(na)).toFixed(1) +
        '" r="4" fill="#fff" stroke="#3b2314" stroke-width="1.5"/>';
    }
    return '<svg viewBox="0 0 120 120" aria-hidden="true">' + out + '</svg>';
  }

  function gongShapeCanvas(k) {
    var S = 120, cv = document.createElement('canvas');
    cv.width = S;
    cv.height = S;
    var x2 = cv.getContext('2d'), im = x2.createImageData(S, S), d = im.data, p = P[k];
    for (var y = 0; y < S; y++) {
      for (var x = 0; x < S; x++) {
        var o = (y * S + x) * 4, u = (x + 0.5) / S * 2 - 1, v = 1 - (y + 0.5) / S * 2, r = Math.sqrt(u * u + v * v);
        if (r > 1) { d[o + 3] = 0; continue; }
        var around = Math.cos(p.m * Math.atan2(v, u)), val = p.radial(r) * around;
        // the still lines and rings in white, where sand would gather
        var onLine = p.m > 0 && Math.abs(around) < 0.07 * Math.max(1, p.m / 2);
        var onRing = p.n > 0 && r > 0.04 && p.radial(Math.max(0, r - 0.018)) * p.radial(Math.min(1, r + 0.018)) < 0;
        if (onLine || onRing) { d[o] = 255; d[o + 1] = 255; d[o + 2] = 255; d[o + 3] = 255; continue; }
        shade(val * 1.6, d, o);
      }
    }
    x2.putImageData(im, 0, 0);
    return cv;
  }

  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  function buildGraphs() {
    var cmp = document.getElementById('rh-compare');
    if (cmp) { cmp.innerHTML = compareSvg(); }
    var box = document.getElementById('rh-shapes');
    if (!box) { return; }
    box.innerHTML = '';
    var f1 = hertz(INST.base);
    P.forEach(function (p, k) {
      var h = p.note;
      var fig = document.createElement('figure');
      fig.className = 'hv-shape';
      var title = KIND === 'bell' ? p.name : 'Partial ' + (k + 1);
      var text;
      if (KIND === 'bell') {
        text = 'The rim bends in and out ' + plural(p.m, 'time', 'times') + ' around, still at ' + (2 * p.m) +
          ' points; ' + (p.rings === 0 ? 'no still ring up the side' : plural(p.rings, 'still ring', 'still rings') + ' up the side');
      } else if (KIND === 'drum') {
        text = plural(p.m, 'still line', 'still lines') + ' across, ' + plural(p.n - 1, 'still ring', 'still rings') + ' inside the rim';
      } else {
        text = plural(p.m, 'still line', 'still lines') + ' across, ' + plural(p.n, 'still ring', 'still rings');
      }
      fig.innerHTML = '<figcaption><b>' + title + '</b> <span class="hv-chip" style="background:' + h.color + ';color:' + letterOn(h.color) + '">' +
        h.name + '<sub>' + h.octave + '</sub></span> ' + Math.round(p.ratio * f1) + ' Hz</figcaption>' +
        (KIND === 'bell' ? bellShapeSvg(p) : '') + '<p>' + text + '</p>';
      if (FACE) {
        var cv = gongShapeCanvas(k);
        cv.className = 'rh-gong-card';
        fig.insertBefore(cv, fig.querySelector('p'));
      }
      box.appendChild(fig);
    });
  }

  /* ---------- Taps ---------- */

  var pointer = null, downAt = 0, liftTimer = null;

  function touchAndStrike(f) {
    clearTimeout(liftTimer);
    setFinger(f);
    strike();
    liftTimer = setTimeout(function () { if (pointer == null) { setFinger(null); } }, 400);
  }

  /* Where a press lands: for the bell, a spot on the rim, moved onto a
     mark if one is within 7 degrees; for the gong, anywhere on its face. */
  function touchAt(e) {
    var box = canvas.getBoundingClientRect();
    var x = e.clientX - box.left - cx, y = cy - (e.clientY - box.top);
    var dist = Math.sqrt(x * x + y * y) / R, angle = Math.atan2(y, x);
    if (FACE) { return dist <= 1.05 ? { r: Math.min(1, dist), angle: angle } : null; }
    if (dist < 0.72 || dist > 1.45) { return dist < 0.72 ? 'inside' : null; }
    var best = null, bestD = 7 * Math.PI / 180;
    INST.marks.forEach(function (mk) {
      var dA = Math.abs(Math.atan2(Math.sin(angle - markAngle(mk)), Math.cos(angle - markAngle(mk))));
      if (dA < bestD) { bestD = dA; best = markAngle(mk); }
    });
    return { r: 1, angle: best == null ? angle : best };
  }

  canvas.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    if (Math.abs(canvas.getBoundingClientRect().width - W) > 0.5) { layout(); }
    var f = touchAt(e);
    if (!f) { return; }
    getAudio();
    /* A tap inside the bell, or any touch while it is quiet, strikes it
       where the touch is: on the bell, toward that side of the rim; on a
       face, at that very spot. A touch while it rings is a finger. */
    if (f === 'inside' || quiet(now())) {
      var box = canvas.getBoundingClientRect();
      var x = e.clientX - box.left - cx, y = cy - (e.clientY - box.top);
      strikeAngle = Math.atan2(y, x);
      if (FACE) { strikeR = Math.min(1, Math.sqrt(x * x + y * y) / R); }
      strike();
      return;
    }
    pointer = e.pointerId;
    downAt = now();
    clearTimeout(liftTimer);
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* not offered */ }
    setFinger(f);
  });
  canvas.addEventListener('pointermove', function (e) {
    if (e.pointerId !== pointer) { return; }
    var f = touchAt(e);
    if (f && f !== 'inside') { setFinger(f); }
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

  strikeButton.addEventListener('click', function () { setSpot(); strike(); });
  if (muteButton) { muteButton.addEventListener('click', mute); }
  document.addEventListener('keydown', function (e) {
    if (e.code === 'Space' && !e.repeat && !/^(INPUT|TEXTAREA|BUTTON)$/.test(e.target.tagName)) {
      e.preventDefault();
      setSpot();
      strike();
    }
  });

  /* ---------- Settings ---------- */

  function showSettings() {
    if (!options) { return; }
    ['parts', 'sound', 'spot'].forEach(function (key) {
      options.querySelectorAll('[data-' + key + ']').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset[key] === settings[key]));
      });
    });
  }
  if (options) {
    options.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) { return; }
      if (b.dataset.parts) {
        settings.parts = b.dataset.parts;
      } else if (b.dataset.sound) {
        settings.sound = b.dataset.sound;
        if (audio) { audio.master.gain.setTargetAtTime(settings.sound === 'on' ? 1 : 0, audio.ctx.currentTime, 0.02); }
      } else if (b.dataset.spot) {
        settings.spot = b.dataset.spot;
        setSpot();
      } else {
        return;
      }
      save();
      showSettings();
    });
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      for (var k = 0; k < N; k++) { size[k] = 0; }
      voices = null;
    }
  });

  window.addEventListener('resize', layout);
  layout();
  buildBars();
  showSettings();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', buildGraphs);
  } else {
    buildGraphs();
  }
  requestAnimationFrame(frame);
})();
