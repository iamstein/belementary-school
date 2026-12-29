/* Triad Prism: every chord of three notes in a twisted ring.

   Take three notes and the three gaps between them going up: lowest to
   middle, middle to top, and top round to the lowest an octave higher. The
   gaps always add up to 12 half steps, so every chord's gaps are a point in
   a triangle: one note three times at a corner, a doubled note along a
   side, and the augmented chord, gaps 4, 4 and 4, in the middle.

   Moving all three notes up together keeps the gaps and carries the chord
   along a prism of these triangles, measured by the sum of the three
   notes. Four half steps up (the sum 12 higher) is the same three gaps
   taken from a different note, so the prism's ends join with the triangle
   turned a third of the way round: a twisted ring. Going round the ring
   three times is twelve half steps, back to the same chord.

   Each chord is placed by the three notes, lowest first, chosen so that
   their sum is between 0 and 12 half steps above three middle Cs; that is
   also how it is played, close together around middle C. */
(function () {
  'use strict';

  var STORE = 'triad-prism-1';
  var NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  // each note's colour, as on the bells
  var COLORS = ['#e0352b', '#e8622a', '#f08c25', '#f5b51f', '#f2d91c', '#8cc63f',
                '#3fae5a', '#1fa39a', '#2b7fc4', '#6c4fb5', '#a24bb0', '#e0679f'];
  var KIND_NAMES = { major: 'major', minor: 'minor', dim: 'diminished', aug: 'augmented' };
  var KIND_MARK = { major: '', minor: 'm', dim: '°', aug: '+' };
  var SHAPES = { major: [0, 4, 7], minor: [0, 3, 7], dim: [0, 3, 6], aug: [0, 4, 8] };

  function mod(a, n) { return ((a % n) + n) % n; }
  function noteName(n) { return NAMES[mod(Math.round(n), 12)]; }
  function colorOf(n) { return COLORS[mod(Math.round(n), 12)]; }

  /* A chord's place, from any three pitches in half steps from middle C:
     the same notes as three pitches, lowest first, whose sum s is from 0 up
     to 12, and the gaps g between them going up. */
  function canon(ps) {
    var x = ps.map(function (v) { return mod(v, 12); }).sort(function (a, b) { return a - b; });
    var s = x[0] + x[1] + x[2];
    while (s >= 12 - 1e-9) { x = [x[2] - 12, x[0], x[1]]; s -= 12; }
    while (s < -1e-9) { x = [x[1], x[2], x[0] + 12]; s += 12; }
    return { x: x, s: s, g: [x[1] - x[0], x[2] - x[1], x[0] + 12 - x[2]] };
  }
  function keyOf(c) { return c.x.map(function (v) { return mod(Math.round(v), 12); }).sort(function (a, b) { return a - b; }).join(','); }

  /* What kind of chord c is, and its root for the four with names. Gap k
     goes up from note k, so a major chord has a gap of 4 then 3 from its
     root, a minor one 3 then 4, a diminished one 3 then 3. */
  function kindOf(c) {
    var g = c.g.map(Math.round);
    for (var k = 0; k < 3; k++) {
      var a = g[k], b = g[(k + 1) % 3];
      if (a === 4 && b === 3) { return { kind: 'major', root: c.x[k] }; }
      if (a === 3 && b === 4) { return { kind: 'minor', root: c.x[k] }; }
      if (a === 3 && b === 3) { return { kind: 'dim', root: c.x[k] }; }
    }
    if (g[0] === 4 && g[1] === 4) { return { kind: 'aug', root: c.x[0] }; }
    var zeros = g.filter(function (v) { return v === 0; }).length;
    if (zeros >= 2) { return { kind: 'same' }; }
    if (zeros === 1) { return { kind: 'double' }; }
    return { kind: 'other' };
  }
  function triad(root, kind) { return canon(SHAPES[kind].map(function (v) { return v + root; })); }

  /* All 364 chords of three notes: 220 of three different notes, 132 with a
     note twice and 12 of one note three times. */
  var CHORDS = [];
  for (var p = 0; p < 12; p++) {
    for (var q = p; q < 12; q++) {
      for (var r = q; r < 12; r++) {
        var c0 = canon([p, q, r]);
        CHORDS.push({ c: c0, k: kindOf(c0), key: keyOf(c0) });
      }
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { canon: canon, kindOf: kindOf, triad: triad, CHORDS: CHORDS };
  }
  if (typeof document === 'undefined') { return; }

  var root = document.getElementById('tp-tool');
  if (!root) { return; }
  var options = document.getElementById('tp-options');
  var mainCanvas = root.querySelector('.tp-main');
  var panel = root.querySelector('.tp-panel');
  var chordText = root.querySelector('.tp-chord');
  var walkButton = root.querySelector('.tp-walk');

  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { saved = {}; }
  var settings = {
    others: saved.others === 'show' ? 'show' : 'hide',
    names: saved.names === 'hide' ? 'hide' : 'show',
    spin: saved.spin === 'off' ? 'off' : 'on'
  };
  if (!saved.spin && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    settings.spin = 'off';
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch (e) { /* private mode */ }
  }

  /* The chord playing as three pitches, as they sound; its place is
     canon(voice). */
  var pickRoot = 0, pickKind = 'major';
  var voice = triad(0, 'major').x.slice();
  var chord = canon(voice);

  /* ---------- Sound ---------- */

  var audio = null;
  function getAudio() {
    var ctx = window.PhoneAudio && window.PhoneAudio.context();
    if (!ctx) { return null; }
    if (!audio || audio.ctx !== ctx) {
      var comp = ctx.createDynamicsCompressor();
      var master = ctx.createGain();
      master.gain.value = 0.9;
      master.connect(comp);
      comp.connect(ctx.destination);
      var real = new Float32Array([0, 0, 0, 0, 0, 0, 0, 0]);
      var imag = new Float32Array([0, 1, 0.42, 0.22, 0.12, 0.07, 0.04, 0.02]);
      audio = { ctx: ctx, out: master, wave: ctx.createPeriodicWave(real, imag) };
    }
    return audio;
  }
  function held(a, n, t, dur, vol) {
    var osc = a.ctx.createOscillator(), g = a.ctx.createGain();
    osc.setPeriodicWave(a.wave);
    osc.frequency.value = 261.626 * Math.pow(2, n / 12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(vol * 0.6, t + Math.min(0.3, dur * 0.5));
    g.gain.setValueAtTime(vol * 0.6, t + Math.max(0.05, dur - 0.08));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05);
    osc.connect(g);
    g.connect(a.out);
    osc.start(t);
    osc.stop(t + dur + 0.1);
    return osc;
  }
  function whenReady(go) {
    var a = getAudio();
    if (!a) { return; }
    if (a.ctx.state === 'running') { go(a); return; }
    var resumed = a.ctx.resume();
    if (resumed && resumed.then) { resumed.then(function () { go(a); }, function () { go(a); }); } else { go(a); }
  }
  function play() {
    var notes = voice.slice();
    whenReady(function (a) {
      var t = a.ctx.currentTime + 0.02;
      notes.forEach(function (n) { held(a, n, t, 1.1, 0.14); });
    });
  }

  /* ---------- Choosing and moving ---------- */

  /* The track: voicings joined by a line, with an arrow at trackPos. */
  var track = [], trackPos = 0;
  function choose(ps, keep) {
    stopTune();
    voice = ps.slice();
    chord = canon(voice);
    if (!keep) { track = []; trackPos = 0; move = null; showMove(); }
    play();
    showChord();
    drawStills();
  }

  /* Moving one note: which of the three pitches (i), which way (d). The
     moving note goes round all twelve notes while the other two hold, and
     stays within an octave of them. */
  var move = null;
  function stepped(ps, mv) {
    var out = ps.slice(), i = mv.i;
    out[i] += mv.d;
    var others = out.filter(function (v, k) { return k !== i; });
    var lo = Math.min(others[0], others[1]), hi = Math.max(others[0], others[1]);
    if (out[i] >= lo + 12) { out[i] -= 12; }
    if (out[i] <= hi - 12) { out[i] += 12; }
    return out;
  }
  function loopOf(ps, mv) {
    var out = [ps.slice()], cur = ps.slice();
    for (var k = 0; k < 12; k++) { cur = stepped(cur, mv); out.push(cur); }
    return out;
  }
  /* Which of the pitches is the bottom (0), middle (1) or top (2) note. */
  function indexOfRank(ps, rank) {
    var order = [0, 1, 2].sort(function (a, b) { return ps[a] - ps[b] || a - b; });
    return order[rank];
  }
  function rankOf(ps, i) {
    var order = [0, 1, 2].sort(function (a, b) { return ps[a] - ps[b] || a - b; });
    return order.indexOf(i);
  }
  function moveStep() {
    if (!move) { return; }
    voice = stepped(voice, move);
    track = loopOf(voice, move);
    trackPos = 0;
    choose(voice, true);
    showMove();
  }

  var walking = false, walkTimer = null;
  function startWalk() {
    stopTune();
    if (!move) { move = { i: indexOfRank(voice, 2), d: 1 }; }
    walking = true;
    moveStep();
    walkTimer = setInterval(moveStep, 750);
    showWalk();
  }
  function stopWalk() {
    walking = false;
    clearInterval(walkTimer);
    walkTimer = null;
    showWalk();
  }
  function showWalk() {
    walkButton.textContent = walking ? '■ Stop' : '▶ Walk';
    walkButton.setAttribute('aria-pressed', String(walking));
  }
  function showMove() {
    var rank = move ? rankOf(voice, move.i) : -1;
    root.querySelectorAll('[data-rank]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(!!move && +b.dataset.rank === rank && +b.dataset.step === move.d));
    });
  }

  /* An augmented chord's root is any of its notes: the one picked, if it
     is one of them. */
  function rootFor(k) {
    if (k.kind === 'aug' && chord.x.some(function (v) { return mod(Math.round(v), 12) === pickRoot; })) { return pickRoot; }
    return k.root;
  }
  function showChord() {
    var k = kindOf(chord), names = chord.x.map(noteName).join(', ');
    if (KIND_NAMES[k.kind]) { k = { kind: k.kind, root: rootFor(k) }; }
    if (KIND_NAMES[k.kind]) {
      chordText.textContent = noteName(k.root) + ' ' + KIND_NAMES[k.kind] + ': ' + names;
    } else if (k.kind === 'same') {
      chordText.textContent = noteName(chord.x[0]) + ' three times';
    } else {
      chordText.textContent = names;
    }
    root.querySelectorAll('[data-root]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(KIND_NAMES[k.kind] && mod(Math.round(k.root), 12) === +b.dataset.root));
    });
    root.querySelectorAll('[data-kind]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.kind === k.kind));
    });
  }

  /* ---------- Tunes ---------- */

  var TUNES = {
    chain: { name: 'Major and minor, one note at a time', beat: 0.75,
             chords: [[0, 4, 7, 1], [0, 3, 7, 1], [0, 3, 8, 1], [-1, 3, 8, 1], [-1, 4, 8, 1], [-1, 4, 7, 1], [0, 4, 7, 2]] },
    up:    { name: 'C major, up by half steps', beat: 0.5, chords: (function () {
               var out = [];
               for (var k = 0; k <= 12; k++) { out.push([k, 4 + k, 7 + k, k === 12 ? 2 : 1]); }
               return out;
             })() },
    four:  { name: 'C, A minor, F, G', beat: 0.5,
             chords: [[0, 4, 7, 2], [0, 4, 9, 2], [0, 5, 9, 2], [-1, 2, 7, 2], [0, 4, 7, 2], [0, 4, 9, 2], [0, 5, 9, 2], [-1, 2, 7, 2], [0, 4, 7, 4]] }
  };
  var tune = null;
  function playTune(id) {
    stopTune();
    if (walking) { stopWalk(); }
    var def = TUNES[id];
    move = null;
    showMove();
    tune = { id: id, timers: [], oscs: [] };
    track = def.chords.map(function (c) { return [c[0], c[1], c[2]]; });
    var myTune = tune;
    var t = 0;
    def.chords.forEach(function (c, k) {
      var at = t;
      tune.timers.push(setTimeout(function () {
        voice = [c[0], c[1], c[2]];
        chord = canon(voice);
        trackPos = k;
        showChord();
        drawStills();
      }, at * def.beat * 1000 + 80));
      t += c[3];
    });
    whenReady(function (a) {
      if (tune !== myTune) { return; }
      var t0 = a.ctx.currentTime + 0.08, s = 0;
      def.chords.forEach(function (c) {
        for (var v = 0; v < 3; v++) { myTune.oscs.push(held(a, c[v], t0 + s * def.beat, c[3] * def.beat * 0.95, 0.13)); }
        s += c[3];
      });
    });
    tune.timers.push(setTimeout(function () { stopTune(true); }, (t * def.beat + 0.4) * 1000));
    voice = track[0].slice();
    chord = canon(voice);
    trackPos = 0;
    showTune();
    showChord();
    drawStills();
  }
  function stopTune(ended) {
    if (!tune) { return; }
    tune.timers.forEach(clearTimeout);
    if (!ended && audio) {
      var now = audio.ctx.currentTime;
      tune.oscs.forEach(function (o) { try { o.stop(now + 0.02); } catch (e) { /* done */ } });
    }
    tune = null;
    showTune();
  }
  function showTune() {
    root.querySelectorAll('[data-tune]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(!!tune && b.dataset.tune === tune.id));
    });
  }

  /* ---------- The ring ---------- */

  var RING = 1, TUBE = 0.62, NU = 96;
  /* A point of the ring: u along it (0 to 1, once round) and weights w on
     the triangle's three corners. The triangle turns a third of the way
     round on the way, so corner k at u = 1 is corner k + 1 at u = 0. */
  function at(u, w) {
    var th = 2 * Math.PI * u, ph = Math.PI / 2 + 2 * Math.PI / 3 * u, out = 0, up = 0;
    for (var k = 0; k < 3; k++) {
      var a = ph + 2 * Math.PI * k / 3;
      out += w[k] * Math.cos(a);
      up += w[k] * Math.sin(a);
    }
    var rr = RING + TUBE * out;
    return [rr * Math.cos(th), rr * Math.sin(th), TUBE * up];
  }
  function placeOf(c) { return at(c.s / 12, [c.g[0] / 12, c.g[1] / 12, c.g[2] / 12]); }
  var CORNER = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

  /* The ring's three faces, as four-sided pieces with their outward
     direction. */
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  var PIECES = [];
  for (var i = 0; i < NU; i++) {
    var u0 = i / NU, u1 = (i + 1) / NU;
    for (var k = 0; k < 3; k++) {
      var A = at(u0, CORNER[k]), B = at(u0, CORNER[(k + 1) % 3]), C = at(u1, CORNER[(k + 1) % 3]), D = at(u1, CORNER[k]);
      var n = cross(sub(B, A), sub(D, A));
      var mid = [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2, (A[2] + C[2]) / 2], axis = at((u0 + u1) / 2, [1 / 3, 1 / 3, 1 / 3]);
      if (dot(n, sub(mid, axis)) < 0) { n = [-n[0], -n[1], -n[2]]; }
      var len = Math.sqrt(dot(n, n));
      PIECES.push({ pts: [A, B, C, D], n: [n[0] / len, n[1] / len, n[2] / len] });
    }
  }

  function turnX(a) { var c = Math.cos(a), s = Math.sin(a); return [[1, 0, 0], [0, c, -s], [0, s, c]]; }
  function turnZ(a) { var c = Math.cos(a), s = Math.sin(a); return [[c, -s, 0], [s, c, 0], [0, 0, 1]]; }
  function times(X, Y) {
    var out = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (var a = 0; a < 3; a++) {
      for (var b = 0; b < 3; b++) { out[a][b] = X[a][0] * Y[0][b] + X[a][1] * Y[1][b] + X[a][2] * Y[2][b]; }
    }
    return out;
  }

  /* A place to draw the ring: its canvas, size and view, whose rows are
     the screen's right, the distance away and its up. */
  function scene(canvas, view, small) {
    return { canvas: canvas, cx: canvas.getContext('2d'), W: 0, H: 0, view: view, small: small, spots: [] };
  }
  var main = scene(mainCanvas, times(turnX(0.8), turnZ(0.5)), false);
  var stills = [].map.call(root.querySelectorAll('.tp-still'), function (c, n) {
    var views = [times(turnX(1.5), turnZ(0.5)), times(turnX(0.1), turnZ(0.5)), times(turnX(0.85), turnZ(2.4))];
    return scene(c, views[n], true);
  });

  function sizeScene(sc, h) {
    var ratio = window.devicePixelRatio || 1;
    sc.W = sc.canvas.clientWidth;
    sc.H = Math.round(h);
    sc.canvas.style.height = sc.H + 'px';
    sc.canvas.width = Math.round(sc.W * ratio);
    sc.canvas.height = Math.round(sc.H * ratio);
    sc.cx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  function sizeAll() {
    var w = mainCanvas.clientWidth;
    // beside the controls, as tall as they are
    var beside = panel && panel.offsetLeft > mainCanvas.offsetLeft + 10;
    var h = beside ? Math.max(380, panel.offsetHeight - chordText.offsetHeight - 6) : Math.max(300, Math.min(520, w * 0.75));
    sizeScene(main, h);
    stills.forEach(function (sc) { sizeScene(sc, Math.max(140, sc.canvas.clientWidth * 0.62)); });
  }

  function project(P, sc) {
    // seen at a slant the ring is lower than it is wide, so it may use a
    // little more than the height
    var V = sc.view, S = Math.min(sc.W, sc.H * 1.15) / (2 * (RING + TUBE) + 0.25);
    var x = V[0][0] * P[0] + V[0][1] * P[1] + V[0][2] * P[2];
    var d = V[1][0] * P[0] + V[1][1] * P[1] + V[1][2] * P[2];
    var z = V[2][0] * P[0] + V[2][1] * P[1] + V[2][2] * P[2];
    return { sx: sc.W / 2 + S * x, sy: sc.H / 2 - S * z, d: d };
  }

  /* The way each voice really moves from a to b: by the shorter way
     round, so a note that wraps an octave still moves a half step. */
  function between(a, b, t) {
    return a.map(function (v, k) {
      var dv = b[k] - v;
      dv -= 12 * Math.round(dv / 12);
      return v + dv * t;
    });
  }
  function leapy(a, b) {
    return a.some(function (v, k) { var dv = b[k] - v; dv -= 12 * Math.round(dv / 12); return Math.abs(dv) > 2; });
  }

  var LIGHT = (function () { var l = [-0.5, -0.5, 0.7], n = Math.hypot(l[0], l[1], l[2]); return l.map(function (v) { return v / n; }); })();
  function drawScene(sc) {
    var cx = sc.cx, small = sc.small, V = sc.view;
    if (!sc.W) { return; }
    cx.clearRect(0, 0, sc.W, sc.H);
    var faces = PIECES.map(function (pc) {
      var pts = pc.pts.map(function (P) { return project(P, sc); });
      var nx = V[0][0] * pc.n[0] + V[0][1] * pc.n[1] + V[0][2] * pc.n[2];
      var toward = V[1][0] * pc.n[0] + V[1][1] * pc.n[1] + V[1][2] * pc.n[2];
      var nz = V[2][0] * pc.n[0] + V[2][1] * pc.n[1] + V[2][2] * pc.n[2];
      // lit from the upper left, in front: the side of the face seen
      var side = toward < 0 ? 1 : -1;
      var lit = Math.max(0, side * (LIGHT[0] * nx + LIGHT[1] * toward + LIGHT[2] * nz));
      return { pts: pts, d: (pts[0].d + pts[2].d) / 2, front: toward < 0, lit: lit };
    }).sort(function (a, b) { return b.d - a.d; });
    function fillFace(f, style) {
      cx.fillStyle = style;
      cx.beginPath();
      cx.moveTo(f.pts[0].sx, f.pts[0].sy);
      for (var k = 1; k < 4; k++) { cx.lineTo(f.pts[k].sx, f.pts[k].sy); }
      cx.closePath();
      cx.fill();
      cx.strokeStyle = style;
      cx.lineWidth = 0.6;
      cx.stroke();
    }
    // the far walls, seen from inside: darker grey
    faces.forEach(function (f) { if (!f.front) { fillFace(f, 'hsl(270, 6%, ' + Math.round(Shade(55 + 38 * f.lit, 20 + 20 * f.lit)) + '%)'); } });

    // the one edge, where all three notes are the same: three times round
    var edges = [];
    for (var k = 0; k < 3; k++) {
      for (var i = 0; i < NU; i++) {
        var a = project(at(i / NU, CORNER[k]), sc), b = project(at((i + 1) / NU, CORNER[k]), sc);
        var axisD = project(at((i + 0.5) / NU, [1 / 3, 1 / 3, 1 / 3]), sc).d;
        edges.push({ a: a, b: b, near: (a.d + b.d) / 2 < axisD });
      }
    }
    function strokeEdges(near) {
      cx.strokeStyle = Shade('#444444', '#b3adbf');
      cx.lineWidth = small ? 1.5 : 2.5;
      cx.lineCap = 'round';
      cx.beginPath();
      edges.forEach(function (e) { if (e.near === near) { cx.moveTo(e.a.sx, e.a.sy); cx.lineTo(e.b.sx, e.b.sy); } });
      cx.stroke();
    }
    strokeEdges(false);

    // the triangle at twelve places round, each a quarter of a half step
    // further along, turning as it goes
    cx.strokeStyle = Shade('rgba(70, 55, 95, 0.6)', 'rgba(190, 178, 214, 0.5)');
    cx.lineWidth = small ? 1 : 1.6;
    cx.lineJoin = 'round';
    for (var sl = 0; sl < 12; sl++) { triangleAt(sc, sl / 12); cx.stroke(); }

    // the middle line, where the three gaps are equal: augmented chords
    cx.setLineDash(small ? [3, 3] : [5, 5]);
    cx.strokeStyle = '#c0582a';
    cx.lineWidth = small ? 1 : 1.5;
    cx.beginPath();
    for (var j = 0; j <= NU; j++) {
      var m = project(at(j / NU, [1 / 3, 1 / 3, 1 / 3]), sc);
      if (j) { cx.lineTo(m.sx, m.sy); } else { cx.moveTo(m.sx, m.sy); }
    }
    cx.stroke();
    cx.setLineDash([]);

    // the track
    if (track.length > 1) {
      cx.strokeStyle = Shade('#111111', '#ffffff');
      cx.globalAlpha = 0.75;
      cx.lineWidth = small ? 2 : 3;
      cx.lineCap = 'round';
      cx.lineJoin = 'round';
      for (var s = 1; s < track.length; s++) {
        var A0 = track[s - 1], B0 = track[s];
        cx.setLineDash(leapy(A0, B0) ? (small ? [4, 4] : [7, 7]) : []);
        cx.beginPath();
        for (var t = 0; t <= 10; t++) {
          var pt = project(placeOf(canon(between(A0, B0, t / 10))), sc);
          if (t) { cx.lineTo(pt.sx, pt.sy); } else { cx.moveTo(pt.sx, pt.sy); }
        }
        cx.stroke();
      }
      cx.setLineDash([]);
      cx.globalAlpha = 1;
    }

    // the chords, far ones first
    var here = keyOf(chord);
    sc.spots = [];
    CHORDS.forEach(function (ch) {
      var named = !!KIND_NAMES[ch.k.kind];
      if (!named && ch.k.kind !== 'same' && settings.others === 'hide' && ch.key !== here) { return; }
      var pr = project(placeOf(ch.c), sc);
      sc.spots.push({ ch: ch, p: pr, named: named });
    });
    sc.spots.sort(function (a, b) { return b.p.d - a.p.d; });
    var scale = small ? 0.6 : 1;
    sc.spots.forEach(function (it) {
      var kind = it.ch.k.kind, rad;
      if (kind === 'major' || kind === 'minor' || kind === 'aug') { rad = 6.5; } else if (kind === 'dim') { rad = 5; } else if (kind === 'same') { rad = 3.5; } else { rad = 3; }
      rad *= scale;
      cx.globalAlpha = it.named || kind === 'same' ? 1 : 0.55;
      bands(cx, it.p.sx, it.p.sy, rad, it.ch.c.x);
      cx.globalAlpha = 1;
      if (it.named && !small && settings.names === 'show') {
        cx.font = '600 10px system-ui, sans-serif';
        cx.fillStyle = Shade('#2a1a40', '#e6d9fe');
        cx.textAlign = 'left';
        cx.textBaseline = 'middle';
        cx.fillText(noteName(it.ch.k.root) + KIND_MARK[kind], it.p.sx + rad + 2, it.p.sy);
      }
    });

    // the near walls, like glass: a shine where the light falls on them
    faces.forEach(function (f) {
      if (f.front) { fillFace(f, f.lit > 0.35 ? 'rgba(255, 255, 255, ' + Shade(0.1 + 0.32 * f.lit, 0.03 + 0.1 * f.lit).toFixed(3) + ')' : 'rgba(60, 45, 85, ' + (0.1 - 0.15 * f.lit).toFixed(3) + ')'); }
    });
    strokeEdges(true);

    // the triangle through the chord playing, cut across the ring
    cx.strokeStyle = 'rgba(162, 75, 176, 0.9)';
    cx.lineWidth = small ? 1.5 : 2.5;
    triangleAt(sc, chord.s / 12);
    cx.stroke();

    // the chord playing: a black ring, and an arrow along the track
    var me = project(placeOf(chord), sc), ringR = small ? 6 : 10;
    cx.strokeStyle = Shade('#111111', '#ffffff');
    cx.lineWidth = small ? 2 : 3;
    cx.beginPath();
    cx.arc(me.sx, me.sy, ringR, 0, 2 * Math.PI);
    cx.stroke();
    var next = nextOnTrack();
    if (next) {
      var ahead = project(placeOf(canon(between(voice, next, 0.25))), sc);
      var dx = ahead.sx - me.sx, dy = ahead.sy - me.sy, len = Math.hypot(dx, dy);
      if (len > 0.5) {
        cx.fillStyle = Shade('#111111', '#ffffff');
        pointer(cx, me.sx, me.sy, dx / len, dy / len, ringR);
      }
    }
    if (!small) {
      var k2 = kindOf(chord), label = KIND_NAMES[k2.kind] ? noteName(rootFor(k2)) + KIND_MARK[k2.kind] : chord.x.map(noteName).join(' ');
      cx.font = '700 13px system-ui, sans-serif';
      var wTxt = cx.measureText(label).width;
      cx.fillStyle = Shade('rgba(255, 255, 255, 0.9)', 'rgba(30, 33, 41, 0.92)');
      cx.fillRect(me.sx + 13, me.sy - 22, wTxt + 10, 18);
      cx.fillStyle = Shade('#2a1a40', '#e6d9fe');
      cx.textAlign = 'left';
      cx.textBaseline = 'middle';
      cx.fillText(label, me.sx + 18, me.sy - 13);
    }
  }

  /* The triangle across the ring at u, as a path. */
  function triangleAt(sc, u) {
    var cx = sc.cx;
    cx.beginPath();
    for (var c3 = 0; c3 < 3; c3++) {
      var tp = project(at(u, CORNER[c3]), sc);
      if (c3) { cx.lineTo(tp.sx, tp.sy); } else { cx.moveTo(tp.sx, tp.sy); }
    }
    cx.closePath();
  }

  /* The ring cut across at the chord playing: the triangle, flat, with
     the chords whose notes add up to the same, so that sit at the same
     place round the ring. Outward from the ring is to the right. All of
     them show here, whatever the setting, to fill the triangle. */
  function drawSlice(sc) {
    var cx = sc.cx;
    if (!sc.W) { return; }
    cx.clearRect(0, 0, sc.W, sc.H);
    var ph = Math.PI / 2 + 2 * Math.PI / 3 * (chord.s / 12);
    var R = Math.min(sc.W / 2.2, sc.H / 2.15), ox = sc.W / 2, oy = sc.H / 2;
    function flat(w) {
      var x = 0, y = 0;
      for (var k = 0; k < 3; k++) { var a = ph + 2 * Math.PI * k / 3; x += w[k] * Math.cos(a); y += w[k] * Math.sin(a); }
      return { sx: ox + R * x, sy: oy - R * y };
    }
    var cs = CORNER.map(flat);
    cx.beginPath();
    cs.forEach(function (p, n) { if (n) { cx.lineTo(p.sx, p.sy); } else { cx.moveTo(p.sx, p.sy); } });
    cx.closePath();
    cx.fillStyle = Shade('hsl(270, 6%, 88%)', 'hsl(270, 6%, 27%)');
    cx.fill();
    cx.strokeStyle = 'rgba(162, 75, 176, 0.9)';
    cx.lineWidth = 2;
    cx.stroke();
    var mid = flat([1 / 3, 1 / 3, 1 / 3]);
    cx.fillStyle = '#c0582a';
    cx.beginPath();
    cx.arc(mid.sx, mid.sy, 1.5, 0, 2 * Math.PI);
    cx.fill();
    var here = keyOf(chord), me = null;
    CHORDS.forEach(function (ch) {
      if (ch.c.s !== chord.s) { return; }
      var kind = ch.k.kind, named = !!KIND_NAMES[kind];
      var p = flat([ch.c.g[0] / 12, ch.c.g[1] / 12, ch.c.g[2] / 12]);
      var rad = named ? (kind === 'dim' ? 3.6 : 4.5) : (kind === 'same' ? 3 : 2.4);
      cx.globalAlpha = named || kind === 'same' ? 1 : 0.55;
      bands(cx, p.sx, p.sy, rad, ch.c.x);
      cx.globalAlpha = 1;
      if (named && settings.names === 'show') {
        cx.font = '600 9px system-ui, sans-serif';
        cx.fillStyle = Shade('#2a1a40', '#e6d9fe');
        cx.textAlign = 'left';
        cx.textBaseline = 'middle';
        cx.fillText(noteName(ch.k.root) + KIND_MARK[kind], p.sx + rad + 1.5, p.sy);
      }
      if (ch.key === here) { me = p; }
    });
    if (me) {
      cx.strokeStyle = Shade('#111111', '#ffffff');
      cx.lineWidth = 2;
      cx.beginPath();
      cx.arc(me.sx, me.sy, 7, 0, 2 * Math.PI);
      cx.stroke();
    }
  }

  /* A dot in three bands: the top note's colour at the top, the middle
     note's in the middle, the bottom note's below. */
  function bands(c, x, y, r, notes) {
    c.save();
    c.beginPath();
    c.arc(x, y, r, 0, 2 * Math.PI);
    c.clip();
    for (var k = 0; k < 3; k++) {
      c.fillStyle = colorOf(notes[2 - k]);
      c.fillRect(x - r, y - r + (2 * r / 3) * k, 2 * r, 2 * r / 3 + 0.5);
    }
    c.restore();
    c.beginPath();
    c.arc(x, y, r, 0, 2 * Math.PI);
    c.strokeStyle = Shade('rgba(0, 0, 0, 0.3)', 'rgba(255, 255, 255, 0.35)');
    c.lineWidth = 0.8;
    c.stroke();
  }

  function pointer(c, x, y, ux, uy, rad) {
    var bx = x + ux * (rad + 1), by = y + uy * (rad + 1), tx0 = x + ux * (rad + 13), ty0 = y + uy * (rad + 13);
    c.beginPath();
    c.moveTo(tx0, ty0);
    c.lineTo(bx - uy * 7, by + ux * 7);
    c.lineTo(bx + uy * 7, by - ux * 7);
    c.closePath();
    c.fill();
  }

  /* The next voicing on the track that is a different chord. */
  function nextOnTrack() {
    if (!track.length) { return null; }
    var here = keyOf(chord);
    for (var k = 1; k < track.length; k++) {
      var cand = track[(trackPos + k) % track.length];
      if (keyOf(canon(cand)) !== here) { return k + trackPos < track.length || !tune ? cand : null; }
    }
    return null;
  }

  function drawStills() { stills.forEach(function (sc, n) { if (n === 1) { drawSlice(sc); } else { drawScene(sc); } }); }

  /* ---------- Turning and tapping ---------- */

  var turning = null;
  mainCanvas.addEventListener('pointerdown', function (e) {
    turning = { x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: false };
    try { mainCanvas.setPointerCapture(e.pointerId); } catch (err) { /* not offered */ }
  });
  mainCanvas.addEventListener('pointermove', function (e) {
    if (!turning) { return; }
    if (Math.abs(e.clientX - turning.x) > 4 || Math.abs(e.clientY - turning.y) > 4) { turning.moved = true; }
    var dx = e.clientX - turning.lastX, dy = e.clientY - turning.lastY;
    main.view = times(turnX(dy * 0.012), times(turnZ(dx * 0.012), main.view));
    turning.lastX = e.clientX;
    turning.lastY = e.clientY;
  });
  mainCanvas.addEventListener('pointerup', function (e) {
    if (turning && !turning.moved) {
      var box = mainCanvas.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
      var best = null, bestScore = Infinity;
      main.spots.forEach(function (it) {
        var dist = Math.hypot(it.p.sx - x, it.p.sy - y), score = dist - (it.named ? 6 : 0);
        if (dist < 16 && score < bestScore) { bestScore = score; best = it.ch; }
      });
      if (best) {
        if (walking) { stopWalk(); }
        choose(best.c.x);
      }
    }
    turning = null;
  });
  mainCanvas.addEventListener('pointercancel', function () { turning = null; });

  var last = 0;
  function frame(now) {
    if (settings.spin === 'on' && !turning) { main.view = times(main.view, turnZ(Math.min(50, now - last || 16) * 0.00022)); }
    last = now;
    drawScene(main);
    requestAnimationFrame(frame);
  }

  /* ---------- Controls ---------- */

  root.querySelector('.tp-roots').addEventListener('click', function (e) {
    var b = e.target.closest('[data-root]');
    if (!b) { return; }
    var k = kindOf(chord);
    pickRoot = +b.dataset.root;
    if (KIND_NAMES[k.kind]) { pickKind = k.kind; }
    if (walking) { stopWalk(); }
    choose(triad(pickRoot, pickKind).x);
  });
  root.querySelector('.tp-kinds').addEventListener('click', function (e) {
    var b = e.target.closest('[data-kind]');
    if (!b) { return; }
    var k = kindOf(chord);
    if (KIND_NAMES[k.kind]) { pickRoot = mod(Math.round(rootFor(k)), 12); }
    pickKind = b.dataset.kind;
    if (walking) { stopWalk(); }
    choose(triad(pickRoot, pickKind).x);
  });
  root.querySelector('.tp-moves').addEventListener('click', function (e) {
    var b = e.target.closest('[data-rank]');
    if (!b) { return; }
    stopTune();
    move = { i: indexOfRank(voice, +b.dataset.rank), d: +b.dataset.step };
    if (walking) {
      track = loopOf(voice, move);
      trackPos = 0;
      showMove();
      drawStills();
    } else {
      moveStep();
    }
  });
  walkButton.addEventListener('click', function () { if (walking) { stopWalk(); } else { startWalk(); } });
  root.querySelector('.tp-tunes').addEventListener('click', function (e) {
    var b = e.target.closest('[data-tune]');
    if (!b) { return; }
    if (tune && tune.id === b.dataset.tune) { stopTune(); return; }
    playTune(b.dataset.tune);
  });

  function showSettings() {
    if (!options) { return; }
    ['others', 'names', 'spin'].forEach(function (key) {
      options.querySelectorAll('[data-' + key + ']').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset[key] === settings[key]));
      });
    });
  }
  if (options) {
    options.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) { return; }
      var key = ['others', 'names', 'spin'].filter(function (k) { return b.dataset[k]; })[0];
      if (!key) { return; }
      settings[key] = b.dataset[key];
      save();
      showSettings();
      drawStills();
    });
  }

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) { return; }
    if (walking) { stopWalk(); }
    stopTune();
  });
  window.addEventListener('resize', function () { sizeAll(); drawStills(); });

  sizeAll();
  showChord();
  showWalk();
  showMove();
  showSettings();
  drawStills();
  requestAnimationFrame(frame);
})();
