/* Möbius Chords: every two-note chord as a spot on a Möbius strip.

   A chord of two notes is placed by two numbers: its middle, halfway
   between the notes, from left to right, and the step between them, from
   the same note at the bottom to an octave at the top. Moving both notes up
   six half steps brings back the same two note names, the other way up,
   so the right edge joins the left edge upside down: a Möbius strip. The
   bottom edge (the same note twice) and the top edge (an octave) are one
   edge, as a Möbius strip has only one.

   On the strip the 78 chords that piano notes make (12 of a note with
   itself and 66 pairs of different notes) each have one spot. They are
   drawn flat, and on the strip itself, turning, with its ends joined.

   The middle runs over -0.25 to 5.75 half steps above middle C, so the
   joins fall between columns of spots; the low note is middle - step/2 and
   the high note middle + step/2, so every chord sounds between F♯3 and
   B4. */
(function () {
  'use strict';

  var STORE = 'mobius-chords-1';
  var NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  var STEP_NAMES = ['the same note twice', 'a half step', 'a whole step', 'a minor third', 'a major third',
                    'a fourth', 'a tritone', 'a fifth', 'a minor sixth', 'a major sixth', 'a minor seventh',
                    'a major seventh', 'an octave'];
  var SHORT = ['Same', 'Half', 'Whole', 'm3', 'M3', '4th', 'Tritone', '5th', 'm6', 'M6', 'm7', 'M7', 'Octave'];
  // a colour for each step and the step turned upside down: same/octave,
  // half/major 7th, whole/minor 7th, minor 3rd/major 6th, major 3rd/minor
  // 6th, 4th/5th, and the tritone, which is its own upside down
  var PAIR_COLORS = ['#f5b51f', '#e0679f', '#a24bb0', '#2b7fc4', '#1fa39a', '#3fae5a', '#e8622a'];
  var LEFT = -0.25, WIDTH = 6;

  function mod(a, n) { return ((a % n) + n) % n; }
  function pairOf(y) { return Math.min(y, 12 - y); }

  /* The spot for two notes p and q, in half steps from middle C: its middle
     m, between LEFT and LEFT + 6, and its step y, 0 to 12. */
  function place(p, q) {
    var y = mod(q - p, 12);
    var m = mod(p + y / 2, 12);
    if (m >= 12 + LEFT) { m -= 12; }
    if (m >= LEFT + WIDTH) {
      // the other way up: the top note goes to the bottom
      y = y === 0 ? 12 : 12 - y;
      m -= 6;
    }
    return { m: Math.round(m * 2) / 2, y: y };
  }
  function notesOf(c) { return { lo: c.m - c.y / 2, hi: c.m + c.y / 2 }; }

  /* All 78 spots. */
  var SPOTS = [];
  for (var y = 0; y <= 12; y++) {
    for (var k = 0; k < 6; k++) { SPOTS.push({ m: k + (y % 2 ? 0.5 : 0), y: y }); }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { place: place, notesOf: notesOf, SPOTS: SPOTS };
  }
  if (typeof document === 'undefined') { return; }

  var root = document.getElementById('mb-tool');
  if (!root) { return; }
  var options = document.getElementById('mb-options');
  var flat = root.querySelector('.mb-flat');
  var twist = root.querySelector('.mb-twist');
  var chordText = root.querySelector('.mb-chord');
  var walkButton = root.querySelector('.mb-walk');

  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { saved = {}; }
  var settings = {
    walk: saved.walk === 'one' ? 'one' : 'both',
    names: saved.names === 'hide' ? 'hide' : 'show',
    spin: saved.spin === 'off' ? 'off' : 'on'
  };
  if (!saved.spin && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    settings.spin = 'off';
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch (e) { /* private mode */ }
  }

  var chord = place(0, 4);   // C and E

  function noteName(n) { return NAMES[mod(Math.round(n), 12)]; }
  function same(a, b) { return a.m === b.m && a.y === b.y; }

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

  function tone(a, n, t, vol) {
    var osc = a.ctx.createOscillator(), g = a.ctx.createGain();
    osc.setPeriodicWave(a.wave);
    osc.frequency.value = 261.626 * Math.pow(2, n / 12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(vol * 0.55, t + 0.4);
    g.gain.setValueAtTime(vol * 0.55, t + 0.9);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
    osc.connect(g);
    g.connect(a.out);
    osc.start(t);
    osc.stop(t + 1.35);
  }

  function play() {
    var a = getAudio();
    if (!a) { return; }
    var go = function () {
      var t = a.ctx.currentTime + 0.02, n = notesOf(chord);
      if (n.lo === n.hi) { tone(a, n.lo, t, 0.3); return; }
      tone(a, n.lo, t, 0.2);
      tone(a, n.hi, t, 0.2);
    };
    if (a.ctx.state === 'running') { go(); return; }
    var resumed = a.ctx.resume();
    if (resumed && resumed.then) { resumed.then(go, go); } else { go(); }
  }

  function choose(c) {
    chord = c;
    play();
    showChord();
    drawFlat();
  }

  /* ---------- Moving the notes ---------- */

  function move(which, by) {
    var n = notesOf(chord);
    if (which === 'lo') { return place(n.lo + by, n.hi); }
    if (which === 'hi') { return place(n.lo, n.hi + by); }
    return place(n.lo + by, n.hi + by);
  }

  var walking = false, walkTimer = null, walkTurn = 0;
  function walkStep() {
    if (settings.walk === 'both') { choose(move('both', 1)); return; }
    choose(move(walkTurn % 2 ? 'hi' : 'lo', 1));
    walkTurn++;
  }
  function startWalk() {
    walking = true;
    walkTurn = 0;
    walkStep();
    walkTimer = setInterval(walkStep, 750);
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

  function showChord() {
    var n = notesOf(chord);
    chordText.textContent = noteName(n.lo) + ' and ' + noteName(n.hi) + ': ' + STEP_NAMES[chord.y];
  }

  /* ---------- The flat map ---------- */

  var fx = flat.getContext('2d'), FW = 0, FH = 0, fg = null;
  function sizeFlat() {
    var ratio = window.devicePixelRatio || 1;
    FW = flat.clientWidth;
    FH = Math.round(Math.min(420, Math.max(FW < 500 ? 390 : 320, FW * 0.62)));
    flat.style.height = FH + 'px';
    flat.width = Math.round(FW * ratio);
    flat.height = Math.round(FH * ratio);
    fx.setTransform(ratio, 0, 0, ratio, 0, 0);
    var L = 52, R = 14, T = 18, B = 18;
    var cw = (FW - L - R) / WIDTH, rh = (FH - T - B) / 12;
    fg = {
      L: L, R: FW - R, T: T, B: FH - B, cw: cw, rh: rh,
      r: Math.min(17, 0.46 * Math.sqrt(cw * cw / 4 + rh * rh)),
      x: function (m) { return L + (m - LEFT) * cw; },
      y: function (y) { return T + (12 - y) * rh; }
    };
  }

  function tint(hex, amount) {
    var v = parseInt(hex.slice(1), 16), r = v >> 16, g = (v >> 8) & 255, b = v & 255;
    var mix = function (c) { return Math.round(c + (255 - c) * amount); };
    return 'rgb(' + mix(r) + ',' + mix(g) + ',' + mix(b) + ')';
  }

  function arrow(x, y0, y1) {
    var dir = y1 > y0 ? 1 : -1;
    fx.beginPath();
    fx.moveTo(x, y0);
    fx.lineTo(x, y1);
    fx.moveTo(x - 6, y1 - dir * 9);
    fx.lineTo(x, y1);
    fx.lineTo(x + 6, y1 - dir * 9);
    fx.stroke();
  }

  function drawFlat() {
    if (!fg) { return; }
    fx.clearRect(0, 0, FW, FH);
    // the strip, with a band for each step
    for (var y = 0; y <= 12; y++) {
      fx.fillStyle = tint(PAIR_COLORS[pairOf(y)], 0.86);
      var top = Math.max(fg.T, fg.y(y) - fg.rh / 2), bot = Math.min(fg.B, fg.y(y) + fg.rh / 2);
      fx.fillRect(fg.L, top, fg.R - fg.L, bot - top);
      fx.fillStyle = '#4a3d60';
      fx.font = (y === 6 ? '700 ' : '600 ') + '11px system-ui, sans-serif';
      fx.textAlign = 'right';
      fx.textBaseline = 'middle';
      fx.fillText(SHORT[y], fg.L - 6, fg.y(y));
    }
    // the one edge, top and bottom, where both notes are the same
    fx.strokeStyle = '#8a6a10';
    fx.lineWidth = 3;
    fx.beginPath();
    fx.moveTo(fg.L, fg.T); fx.lineTo(fg.R, fg.T);
    fx.moveTo(fg.L, fg.B); fx.lineTo(fg.R, fg.B);
    fx.stroke();
    // the tritone line down the middle
    fx.setLineDash([4, 4]);
    fx.strokeStyle = '#c0582a';
    fx.lineWidth = 1.5;
    fx.beginPath();
    fx.moveTo(fg.L, fg.y(6)); fx.lineTo(fg.R, fg.y(6));
    fx.stroke();
    fx.setLineDash([]);
    // the ends, joined upside down: up the left, down the right
    fx.strokeStyle = '#2a1a40';
    fx.lineWidth = 2;
    arrow(fg.L, fg.B - 10, fg.T + 10);
    arrow(fg.R, fg.T + 10, fg.B - 10);

    SPOTS.forEach(function (s) {
      var px = fg.x(s.m), py = fg.y(s.y), on = same(s, chord), n = notesOf(s);
      var col = PAIR_COLORS[pairOf(s.y)];
      fx.beginPath();
      fx.arc(px, py, on ? fg.r + 3 : fg.r, 0, 2 * Math.PI);
      fx.fillStyle = on ? col : tint(col, 0.5);
      fx.fill();
      fx.lineWidth = on ? 3 : 1;
      fx.strokeStyle = on ? '#2a1a40' : tint(col, 0.15);
      fx.stroke();
      if (settings.names === 'show') {
        var size = Math.max(8, Math.min(11, Math.round(fg.r * 0.62)));
        fx.fillStyle = on ? '#fff' : '#2a1a40';
        fx.font = '700 ' + size + 'px system-ui, sans-serif';
        fx.textAlign = 'center';
        fx.textBaseline = 'middle';
        if (s.y === 0) {
          fx.fillText(noteName(n.lo), px, py + 0.5);
        } else {
          fx.fillText(noteName(n.hi), px, py - size * 0.5);
          fx.fillText(noteName(n.lo), px, py + size * 0.6);
        }
      }
    });
  }

  function nearestFlat(e) {
    var box = flat.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
    var best = null, bestD = Infinity;
    SPOTS.forEach(function (s) {
      var d = Math.hypot(fg.x(s.m) - x, fg.y(s.y) - y);
      if (d < bestD) { bestD = d; best = s; }
    });
    return bestD < fg.r * 1.8 ? best : null;
  }

  var dragging = false;
  flat.addEventListener('pointerdown', function (e) {
    var s = nearestFlat(e);
    dragging = true;
    try { flat.setPointerCapture(e.pointerId); } catch (err) { /* not offered */ }
    if (s) { if (walking) { stopWalk(); } choose(s); }
  });
  flat.addEventListener('pointermove', function (e) {
    if (!dragging) { return; }
    var s = nearestFlat(e);
    if (s && !same(s, chord)) { choose(s); }
  });
  ['pointerup', 'pointercancel'].forEach(function (t) {
    flat.addEventListener(t, function () { dragging = false; });
  });

  /* ---------- The strip, joined and turning ---------- */

  var tx = twist.getContext('2d'), TW = 0, TH = 0;
  var spin = 0.6, tilt = 0.62, BAND = 0.5, NU = 120, NV = 6;
  function sizeTwist() {
    var ratio = window.devicePixelRatio || 1;
    TW = twist.clientWidth;
    TH = Math.round(Math.min(380, Math.max(230, TW * 0.6)));
    twist.style.height = TH + 'px';
    twist.width = Math.round(TW * ratio);
    twist.height = Math.round(TH * ratio);
    tx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  /* A point of the strip, from its middle m and step y, turned and tipped
     for the view: sx and sy on screen, d its distance away. */
  function point(m, y) {
    var u = 2 * Math.PI * (m - LEFT) / WIDTH, v = (y - 6) / 6;
    var rr = 1 + BAND * v * Math.cos(u / 2);
    var X = rr * Math.cos(u), Y = rr * Math.sin(u), Z = BAND * v * Math.sin(u / 2);
    var x1 = X * Math.cos(spin) - Y * Math.sin(spin), y1 = X * Math.sin(spin) + Y * Math.cos(spin);
    var y2 = y1 * Math.cos(tilt) - Z * Math.sin(tilt), z2 = y1 * Math.sin(tilt) + Z * Math.cos(tilt);
    var S = Math.min(TW / 3.4, TH / (2 * (1.5 * Math.sin(tilt) + 0.62)));
    return { sx: TW / 2 + S * x1, sy: TH / 2 - S * z2, d: y2, x: x1, y: y2, z: z2 };
  }

  /* Whether a point on screen is inside a four-sided piece. */
  function inside(pts, x, y) {
    var odd = false;
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      var a = pts[i], b = pts[j];
      if ((a.sy > y) !== (b.sy > y) && x < (b.sx - a.sx) * (y - a.sy) / (b.sy - a.sy) + a.sx) { odd = !odd; }
    }
    return odd;
  }

  var shownSpots = [];
  function drawTwist() {
    if (!TW) { return; }
    tx.clearRect(0, 0, TW, TH);
    var items = [], i, j;
    var grid = [];
    for (i = 0; i <= NU; i++) {
      grid.push([]);
      for (j = 0; j <= NV; j++) { grid[i].push(point(LEFT + WIDTH * i / NU, 12 * j / NV)); }
    }
    for (i = 0; i < NU; i++) {
      for (j = 0; j < NV; j++) {
        var a = grid[i][j], b = grid[i + 1][j], c = grid[i + 1][j + 1], d = grid[i][j + 1];
        // how squarely this piece faces the viewer, for its shade
        var ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, vx = d.x - a.x, vy = d.y - a.y, vz = d.z - a.z;
        var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        var face = Math.abs(ny) / (Math.hypot(nx, ny, nz) || 1);
        var bandY = 12 * (j + 0.5) / NV;
        items.push({ kind: 'piece', d: (a.d + b.d + c.d + d.d) / 4, pts: [a, b, c, d], face: face, y: bandY,
                     edge: j === 0 ? [a, b] : j === NV - 1 ? [d, c] : null });
      }
    }
    items.sort(function (p, q) { return q.d - p.d; });
    // the spots go on top, each marked hidden if a nearer piece of the
    // strip covers it
    shownSpots = [];
    SPOTS.forEach(function (s) {
      var p = point(s.m, s.y);
      var hidden = items.some(function (it) { return it.d < p.d - 0.06 && inside(it.pts, p.sx, p.sy); });
      var item = { kind: 'spot', d: p.d, p: p, s: s, hidden: hidden };
      shownSpots.push(item);
    });
    shownSpots.sort(function (p, q) { return q.d - p.d; });
    items = items.concat(shownSpots);
    var near = -1, far = 1;
    items.forEach(function (it) {
      var depth = Math.max(0, Math.min(1, (it.d - near) / (far - near) / 2 + 0.5));
      if (it.kind === 'piece') {
        var light = 0.62 + 0.3 * it.face - 0.12 * depth;
        var col = 'hsl(258, 45%, ' + Math.round(light * 100) + '%)';
        tx.fillStyle = col;
        tx.strokeStyle = col;
        tx.lineWidth = 1;
        tx.beginPath();
        tx.moveTo(it.pts[0].sx, it.pts[0].sy);
        for (var k = 1; k < 4; k++) { tx.lineTo(it.pts[k].sx, it.pts[k].sy); }
        tx.closePath();
        tx.fill();
        tx.stroke();
        if (it.edge) {
          tx.strokeStyle = '#8a6a10';
          tx.lineWidth = 3;
          tx.beginPath();
          tx.moveTo(it.edge[0].sx, it.edge[0].sy);
          tx.lineTo(it.edge[1].sx, it.edge[1].sy);
          tx.stroke();
        }
      } else {
        var on = same(it.s, chord), col2 = PAIR_COLORS[pairOf(it.s.y)];
        var rad = (on ? 9 : 4.5) * (1.15 - 0.35 * depth);
        tx.globalAlpha = it.hidden ? 0.22 : 1;
        tx.beginPath();
        tx.arc(it.p.sx, it.p.sy, rad, 0, 2 * Math.PI);
        tx.fillStyle = col2;
        tx.fill();
        if (on) { tx.lineWidth = 3; tx.strokeStyle = '#2a1a40'; tx.stroke(); }
        tx.globalAlpha = 1;
      }
    });
    // the chord playing, named beside its spot
    shownSpots.forEach(function (it) {
      if (!same(it.s, chord)) { return; }
      var n = notesOf(it.s);
      var label = it.s.y === 0 ? noteName(n.lo) : noteName(n.lo) + ' ' + noteName(n.hi);
      tx.font = '700 13px system-ui, sans-serif';
      tx.textAlign = 'left';
      tx.textBaseline = 'middle';
      var w = tx.measureText(label).width + 10;
      var lx = Math.min(TW - w - 2, it.p.sx + 13), ly = it.p.sy - 14;
      tx.fillStyle = 'rgba(255,255,255,0.9)';
      tx.fillRect(lx, ly - 10, w, 20);
      tx.fillStyle = '#2a1a40';
      tx.fillText(label, lx + 5, ly);
    });
  }

  var turning = null;
  twist.addEventListener('pointerdown', function (e) {
    turning = { x: e.clientX, y: e.clientY, spin: spin, moved: false };
    try { twist.setPointerCapture(e.pointerId); } catch (err) { /* not offered */ }
  });
  twist.addEventListener('pointermove', function (e) {
    if (!turning) { return; }
    var dx = e.clientX - turning.x;
    if (Math.abs(dx) > 4 || Math.abs(e.clientY - turning.y) > 4) { turning.moved = true; }
    spin = turning.spin - dx * 0.012;
  });
  twist.addEventListener('pointerup', function (e) {
    if (turning && !turning.moved) {
      // a tap: the nearest spot in front, if one is close
      var box = twist.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
      var best = null, bestScore = Infinity;
      shownSpots.forEach(function (it) {
        var dist = Math.hypot(it.p.sx - x, it.p.sy - y);
        if (dist < 22 && dist + (it.hidden ? 40 : 0) < bestScore) { bestScore = dist + (it.hidden ? 40 : 0); best = it.s; }
      });
      if (best) { if (walking) { stopWalk(); } choose(best); }
    }
    turning = null;
  });
  twist.addEventListener('pointercancel', function () { turning = null; });

  var last = 0;
  function frame(now) {
    if (settings.spin === 'on' && !turning) { spin -= Math.min(50, now - last || 16) * 0.00025; }
    last = now;
    drawTwist();
    requestAnimationFrame(frame);
  }

  /* ---------- Controls ---------- */

  root.querySelector('.mb-moves').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b || !b.dataset.which) { return; }
    if (walking) { stopWalk(); }
    choose(move(b.dataset.which, +b.dataset.by));
  });
  root.querySelector('.mb-hear').addEventListener('click', play);
  walkButton.addEventListener('click', function () { if (walking) { stopWalk(); } else { startWalk(); } });

  function showSettings() {
    if (!options) { return; }
    ['walk', 'names', 'spin'].forEach(function (key) {
      options.querySelectorAll('[data-' + key + ']').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset[key] === settings[key]));
      });
    });
  }
  if (options) {
    options.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) { return; }
      var key = ['walk', 'names', 'spin'].filter(function (k) { return b.dataset[k]; })[0];
      if (!key) { return; }
      settings[key] = b.dataset[key];
      save();
      showSettings();
      drawFlat();
    });
  }

  document.addEventListener('visibilitychange', function () { if (document.hidden && walking) { stopWalk(); } });
  window.addEventListener('resize', function () { sizeFlat(); sizeTwist(); drawFlat(); });

  sizeFlat();
  sizeTwist();
  showChord();
  showWalk();
  showSettings();
  drawFlat();
  requestAnimationFrame(frame);
})();
