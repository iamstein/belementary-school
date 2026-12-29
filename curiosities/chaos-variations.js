/* Chaos Variations: Diana Dabby's chaotic mapping (Chaos 6, 1996), which
   makes variations of a tune from the Lorenz system.

   A path of the Lorenz system starts at (-7, -13, 10), on the butterfly,
   and the tune's notes are pinned in order to its x-values, one every few
   steps. A second path
   starts a little way off, and at each step it plays the note pinned to
   the smallest x of the first path at or above its own x. The rhythm stays
   the tune's. The rules are in the pure functions at the top, which load
   in Node without a browser; the rest draws the page and plays. */
(function () {
  'use strict';

  /* ---------- The Lorenz system, as in the paper ---------- */

  /* Fourth-order Runge-Kutta, steps of 0.01, 1000 of them, with the usual
     sigma 10, r 28 and b 8/3, as in the paper. The paper's paths start at
     (1, 1, 1), but from there a path circles slowly round one wing for its
     first 1,389 steps, so here the tune's path starts on the butterfly, at
     (-7, -13, 10), and a new one at (x0, -13, 10). */
  var STEPS = 1000, H = 0.01, SIGMA = 10, R = 28, B = 8 / 3;
  var START = { x: -7, y: -13, z: 10 };

  function lorenz(x0) {
    var x = x0, y = START.y, z = START.z;
    var xs = new Array(STEPS + 1), ys = new Array(STEPS + 1), zs = new Array(STEPS + 1);
    function f(x, y, z) { return [SIGMA * (y - x), R * x - y - x * z, x * y - B * z]; }
    for (var k = 0; k <= STEPS; k++) {
      xs[k] = x; ys[k] = y; zs[k] = z;
      var a = f(x, y, z);
      var b = f(x + H / 2 * a[0], y + H / 2 * a[1], z + H / 2 * a[2]);
      var c = f(x + H / 2 * b[0], y + H / 2 * b[1], z + H / 2 * b[2]);
      var d = f(x + H * c[0], y + H * c[1], z + H * c[2]);
      x += H / 6 * (a[0] + 2 * b[0] + 2 * c[0] + d[0]);
      y += H / 6 * (a[1] + 2 * b[1] + 2 * c[1] + d[1]);
      z += H / 6 * (a[2] + 2 * b[2] + 2 * c[2] + d[2]);
    }
    return { xs: xs, ys: ys, zs: zs };
  }

  /* n points of a path, one every [1000 / n] steps, their x rounded to two
     places, as in the paper. */
  function sample(path, n) {
    var every = Math.floor(STEPS / n), out = [];
    for (var i = 0; i < n; i++) {
      var k = i * every;
      out.push({ x: Math.round(path.xs[k] * 100) / 100, k: k });
    }
    return out;
  }

  /* For each point of the new path, the index of the smallest x of the
     first path at or above it; of equal ones, the last. -1 when every x of
     the first path is smaller. */
  function mapping(ref, fresh) {
    return fresh.map(function (p) {
      var best = -1;
      for (var i = 0; i < ref.length; i++) {
        if (ref[i].x >= p.x && (best < 0 || ref[i].x <= ref[best].x)) { best = i; }
      }
      return best;
    });
  }

  /* ---------- The tunes ---------- */

  var LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  var LEN = { s: 0.25, e: 0.5, q: 1, h: 2, w: 4 };

  function midiOf(name) {
    var m = /^([A-G])([#b]?)(\d)$/.exec(name);
    return 12 * (Number(m[3]) + 1) + LETTER[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  }

  /* A line of notes written as Read and Play writes them, such as C4q or
     F#4e., as notes with a start and a length in quarter notes. A rest
     only moves the time on. */
  function parse(text) {
    var at = 0, out = [];
    text.trim().split(/\s+/).forEach(function (t) {
      var m = /^(R|[A-G][#b]?\d)([sehqw])(\.?)$/.exec(t);
      if (!m) { return; }
      var beats = LEN[m[2]] * (m[3] ? 1.5 : 1);
      if (m[1] !== 'R') { out.push({ midi: midiOf(m[1]), at: at, beats: beats }); }
      at += beats;
    });
    return out;
  }

  /* The first 11 bars of Bach's Prelude in C, from Book I of The
     Well-Tempered Clavier, the 176 notes of the paper. Each bar is one
     chord of five notes, played upward and then its top three again,
     twice over, in sixteenth notes. */
  var PRELUDE = ['C4 E4 G4 C5 E5', 'C4 D4 A4 D5 F5', 'B3 D4 G4 D5 F5', 'C4 E4 G4 C5 E5',
                 'C4 E4 A4 E5 A5', 'C4 D4 F#4 A4 D5', 'B3 D4 G4 D5 G5', 'B3 C4 E4 G4 C5',
                 'A3 C4 E4 G4 C5', 'D3 A3 D4 F#4 C5', 'G3 B3 D4 G4 B4'];
  function prelude() {
    var out = [], at = 0;
    PRELUDE.forEach(function (bar) {
      var n = bar.split(' ').map(midiOf);
      for (var half = 0; half < 2; half++) {
        [0, 1, 2, 3, 4, 2, 3, 4].forEach(function (i) {
          out.push({ midi: n[i], at: at, beats: 0.25 });
          at += 0.25;
        });
      }
    });
    return out;
  }

  /* A variation: the tune's rhythm, with each note's pitch taken from the
     note the mapping chose. Where it chose none, the tune's own note
     stays, as the paper suggests. */
  function vary(tune, x0) {
    var ref = sample(lorenz(START.x), tune.length);
    var fresh = sample(lorenz(x0), tune.length);
    var g = mapping(ref, fresh);
    var notes = tune.map(function (n, j) {
      return { midi: g[j] < 0 ? n.midi : tune[g[j]].midi, at: n.at, beats: n.beats, from: g[j] };
    });
    var same = notes.filter(function (n, j) { return n.midi === tune[j].midi; }).length;
    return { ref: ref, fresh: fresh, g: g, notes: notes, same: same };
  }

  var api = { START: START, lorenz: lorenz, sample: sample, mapping: mapping, parse: parse, prelude: prelude, vary: vary };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
    return;
  }

  /* ---------- The page ---------- */

  var root = document.getElementById('cv-tool');
  var opts = document.getElementById('cv-options');
  if (!root || !opts || !window.MusicToys) { return; }
  window.MusicToys.soundsAt('../games/sounds/');

  var NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  // each note's colour, as on the bells
  var COLORS = ['#e0352b', '#e8622a', '#f08c25', '#f5b51f', '#f2d91c', '#8cc63f',
                '#3fae5a', '#1fa39a', '#2b7fc4', '#6c4fb5', '#a24bb0', '#e0679f'];
  // the tune is black, the variation magenta, wherever they are drawn
  var TUNE_INK = '#16121f', VARY_INK = '#c2338a';
  function nameOf(midi) { return NAMES[midi % 12] + (Math.floor(midi / 12) - 1); }
  function colorOf(midi) { return COLORS[midi % 12]; }

  var SONGS = window.READ_AND_PLAY_SONGS || [];
  function song(id) {
    var s = SONGS.filter(function (x) { return x.id === id; })[0];
    return s ? parse(s.notes) : [];
  }
  /* beat is the seconds in a quarter note at Medium; hold is how long each
     note rings past its start, at least. */
  var TUNES = {
    bach: { notes: prelude(), beat: 0.56, hold: 0.7 },
    twinkle: { notes: song('twinkle'), beat: 0.5, hold: 0 },
    joy: { notes: song('joy'), beat: 0.5, hold: 0 },
    sleeping: { notes: song('sleeping'), beat: 0.5, hold: 0 }
  };
  var SPEED = { slow: 1.4, medium: 1, fast: 0.7 };
  var NUDGES = [0.001, 0.01, 0.1, 1];

  var settings = { tune: 'bach', nudge: 0.01, dir: -1, x0: null, speed: 'medium', sound: 'piano' };
  var STORE = 'chaos-variations-1';
  (function () {
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { saved = {}; }
    if (TUNES[saved.tune] && TUNES[saved.tune].notes.length) { settings.tune = saved.tune; }
    if (NUDGES.indexOf(saved.nudge) >= 0) { settings.nudge = saved.nudge; }
    if (saved.dir === 1 || saved.dir === -1) { settings.dir = saved.dir; }
    if (typeof saved.x0 === 'number' && Math.abs(saved.x0 - START.x) <= 1 && saved.x0 !== START.x) { settings.x0 = saved.x0; }
    if (SPEED[saved.speed]) { settings.speed = saved.speed; }
    if (saved.sound === 'piano' || saved.sound === 'bells') { settings.sound = saved.sound; }
  })();
  function save() { try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch (e) { /* private mode */ } }

  var el = {
    map: root.querySelector('.cv-map'),
    roll: root.querySelector('.cv-roll'),
    start: root.querySelector('.cv-start'),
    say: root.querySelector('.cv-say'),
    count: root.querySelector('.cv-count'),
    step: root.querySelector('.cv-step'),
    time: root.querySelector('.cv-time'),
    timeNote: root.querySelector('.cv-time-note'),
    front: root.querySelector('.cv-front')
  };

  /* ---------- The model ---------- */

  var model;
  function startX() {
    if (settings.x0 !== null) { return settings.x0; }
    return Math.round((START.x + settings.dir * settings.nudge) * 10000) / 10000;
  }
  function rebuild() {
    stop();
    var tune = TUNES[settings.tune].notes;
    var x0 = startX();
    var v = vary(tune, x0);
    model = { tune: tune, x0: x0, v: v, refPath: lorenz(START.x), freshPath: lorenz(x0) };
    cursor = null;
    grownTo.tune = grownTo.fresh = 0;
    showTime(0);
    // the numbers in the paragraphs above the picture
    var fmt = function (v) { return String(v).replace('-', '−'); };
    setText('.cv-i-start', '(' + [START.x, START.y, START.z].map(fmt).join(', ') + ')');
    setText('.cv-i-new', '(' + [x0, START.y, START.z].map(fmt).join(', ') + ')');
    setText('.cv-i-dt', String(Math.round(H * Math.floor(STEPS / tune.length) * 100) / 100));
    el.start.textContent = 'The new path starts at x = ' + x0.toString().replace('-', '−') +
      ', the tune’s at x = ' + String(START.x).replace('-', '−') + '.';
    el.count.textContent = v.same + ' of ' + tune.length + ' notes are the same as the tune’s.';
    say('');
    draw();
  }

  /* ---------- Sound ---------- */

  var playing = null, frame = 0;
  /* The note shown when nothing is playing, after One note or the time
     slider: { j, row }, row being 'tune', 'variation' or 'both'. */
  var cursor = null;
  /* The track the time slider moves: the one last played, or both. */
  var lastWhich = 'both';
  /* How far each path is filled in, in steps of the path. A path shows
     only what has been played: playing a track fills its path from the
     start, stopping leaves it where it got to, and the other path stays
     as it was. A new tune or nudge starts both empty, with only the faint
     grey line of the tune's whole path. */
  var grownTo = { tune: 0, fresh: 0 };

  function stop() {
    if (playing) {
      playing.voices.forEach(function (v) { window.MusicToys.stop(v, 0, 0.15); });
      playing = null;
    }
    cancelAnimationFrame(frame);
    showButtons();
  }

  /* The notes of one row or both, laid out in time from `t`. Both play
     together, as the rhythm is the same: where the variation keeps the
     tune's note they sound as one, and where it changes they part. */
  function schedule(rows, t) {
    var tune = TUNES[settings.tune], spb = tune.beat * SPEED[settings.speed], events = [];
    model.tune.forEach(function (n, j) {
      rows.forEach(function (row) {
        var midi = row === 'tune' ? n.midi : model.v.notes[j].midi;
        events.push({ t: t + n.at * spb, dur: n.beats * spb, j: j, row: row, midi: midi });
      });
    });
    return events;
  }

  /* Plays one track or both, from note `from` (the start if left out). */
  function play(which, from) {
    var a = window.MusicToys.audio();
    if (!a) { return; }
    stop();
    cursor = null;
    lastWhich = which;
    from = from || 0;
    window.MusicToys.load(settings.sound);
    if (a.ctx.state !== 'running' && a.ctx.resume) { a.ctx.resume(); }
    var rows = which === 'both' ? ['tune', 'variation'] : [which];
    var spb = TUNES[settings.tune].beat * SPEED[settings.speed];
    var k0 = model.v.ref[from].k;
    if (which !== 'variation') { grownTo.tune = k0; }
    if (which !== 'tune') { grownTo.fresh = k0; }
    // t0 is when the tune's first note would be, so note `from` is in 0.4 s
    var t0 = a.ctx.currentTime + 0.4 - model.tune[from].at * spb;
    var events = schedule(rows, t0).filter(function (e) { return e.j >= from; });
    var hold = TUNES[settings.tune].hold * SPEED[settings.speed];
    var level = rows.length > 1 ? 0.6 : 0.8;
    var voices = events.map(function (e) {
      // together, a note both play is played once, not twice as loud
      if (rows.length > 1 && e.row === 'variation' && e.midi === model.tune[e.j].midi) { return null; }
      var v = window.MusicToys.play(settings.sound, e.midi, e.t, level);
      window.MusicToys.stop(v, e.t + Math.max(e.dur * 0.95, hold), 0.35);
      return v;
    });
    playing = { which: which, events: events, voices: voices, ctx: a.ctx, at: -1, t0: t0,
                spb: spb, from: from };
    // a screen reader hears the steps of One note, not every note playing
    el.say.setAttribute('aria-live', 'off');
    showButtons();
    tick();
  }

  function tick() {
    if (!playing) { return; }
    var now = playing.ctx.currentTime, ev = playing.events, i = playing.at;
    while (i + 1 < ev.length && ev[i + 1].t <= now) { i++; }
    var k = growth(i, now);
    if (playing.which !== 'variation') { grownTo.tune = k; }
    if (playing.which !== 'tune') { grownTo.fresh = k; }
    if (!scrubbing) { showTime(k); }
    if (i !== playing.at) {
      playing.at = i;
      var e = ev[i];
      if (e.row === 'tune' && playing.which === 'tune') { say('The tune, note ' + (e.j + 1) + ': ' + nameOf(e.midi) + '.'); }
      else { say(explain(e.j)); }
      draw();
    } else {
      drawMap();
    }
    var last = ev[ev.length - 1];
    if (now > last.t + last.dur + 0.6) {
      if (playing.which !== 'variation') { grownTo.tune = STEPS; }
      if (playing.which !== 'tune') { grownTo.fresh = STEPS; }
      playing = null; showButtons(); showTime(STEPS); draw(); return;
    }
    frame = requestAnimationFrame(tick);
  }

  /* How far along the paths have grown, in steps of the path: from the
     step of the note playing toward the next note's, as the time between
     them passes, so the paths grow smoothly rather than a note at a time. */
  function growth(i, now) {
    if (i < 0) { return model.v.ref[playing.from].k; }
    var j = playing.events[i].j, tune = model.tune, n = tune.length, ref = model.v.ref;
    var start = playing.t0 + tune[j].at * playing.spb;
    var end = j + 1 < n ? playing.t0 + tune[j + 1].at * playing.spb : start + tune[j].beats * playing.spb;
    var from = ref[j].k, to = j + 1 < n ? ref[j + 1].k : Math.min(STEPS, from + Math.floor(STEPS / n));
    var f = end > start ? Math.max(0, Math.min(1, (now - start) / (end - start))) : 1;
    return from + f * (to - from);
  }

  /* One note of the variation at a time, explained. */
  function stepOn() {
    stop();
    var a = window.MusicToys.audio();
    var step = cursor && cursor.row === 'variation' ? (cursor.j + 1) % model.tune.length : 0;
    cursor = { j: step, row: 'variation' };
    lastWhich = 'variation';
    grownTo.fresh = model.v.ref[step].k;
    showTime(grownTo.fresh);
    if (a) {
      window.MusicToys.load(settings.sound);
      var v = window.MusicToys.play(settings.sound, model.v.notes[step].midi, 0, 0.8);
      window.MusicToys.stop(v, a.ctx.currentTime + 0.9, 0.4);
    }
    el.say.setAttribute('aria-live', 'polite');
    say(explain(step));
    showButtons();
    draw();
  }

  function explain(j) {
    var i = model.v.g[j], xp = model.v.fresh[j].x, orig = model.tune[j].midi;
    var head = 'Note ' + (j + 1) + ': the new path is at x = ' + num(xp) + '. ';
    if (i < 0) {
      return head + 'No mark of the tune is that far right, so the variation keeps the tune’s note, ' +
        nameOf(orig) + '.';
    }
    var got = model.tune[i].midi;
    var where = i === j ? 'the mark of this same note, ' : 'the mark of note ' + (i + 1) + ', ';
    return head + 'The first mark there or to its right is at x = ' + num(model.v.ref[i].x) + ', ' +
      where + nameOf(got) + '. ' +
      (got === orig ? 'The tune has ' + nameOf(orig) + ' here too, so the note stays.'
                    : 'The tune has ' + nameOf(orig) + ' here, so this note changes.');
  }

  function say(text) { el.say.textContent = text; }
  function setText(sel, text) { var e = document.querySelector(sel); if (e) { e.textContent = text; } }
  function num(v) { return String(v).replace('-', '−'); }

  function showButtons() {
    root.querySelectorAll('[data-play]').forEach(function (b) {
      var on = !!playing && playing.which === b.dataset.play;
      b.setAttribute('aria-pressed', String(on));
      b.textContent = on ? '■ Stop' : b.dataset.label;
    });
  }

  /* ---------- The time slider ---------- */

  /* Like the slider under a video: it moves along as a track plays, and
     dragging it while playing jumps there when let go. Dragging it while
     stopped grows or shrinks the path of the track last played (both, if
     none has been), shows the note at that moment, and sounds each note
     passed. */
  var scrubbing = false, resumeWhich = null, lastSound = 0;

  function noteAt(k) {
    var j = 0;
    model.v.ref.forEach(function (p, i) { if (p.k <= k) { j = i; } });
    return j;
  }

  function showTime(k) {
    el.time.max = STEPS;
    el.time.value = Math.round(k);
    var j = noteAt(k), n = model.tune.length;
    el.timeNote.textContent = k <= 0 ? 'Note 0 of ' + n : 'Note ' + (j + 1) + ' of ' + n;
  }

  function scrubTo(k) {
    var row = lastWhich, j = noteAt(k);
    if (row !== 'variation') { grownTo.tune = k; }
    if (row !== 'tune') { grownTo.fresh = k; }
    var moved = !cursor || cursor.j !== j || cursor.row !== row;
    cursor = { j: j, row: row };
    showTime(k);
    if (moved) {
      el.say.setAttribute('aria-live', 'polite');
      say(row === 'tune' ? 'The tune, note ' + (j + 1) + ': ' + nameOf(model.tune[j].midi) + '.' : explain(j));
      var a = window.MusicToys.audio(), t = Date.now();
      if (a && t - lastSound > 60) {
        lastSound = t;
        var tuneMidi = model.tune[j].midi, varyMidi = model.v.notes[j].midi;
        var sound = function (midi) {
          var v = window.MusicToys.play(settings.sound, midi, 0, 0.7);
          window.MusicToys.stop(v, a.ctx.currentTime + 0.5, 0.3);
        };
        if (row !== 'variation') { sound(tuneMidi); }
        if (row === 'variation' || (row === 'both' && varyMidi !== tuneMidi)) { sound(varyMidi); }
      }
      draw();
    } else {
      drawMap();
    }
  }

  el.time.addEventListener('pointerdown', function () {
    window.MusicToys.load(settings.sound);
    if (playing) { resumeWhich = playing.which; stop(); }
    scrubbing = true;
  });
  el.time.addEventListener('input', function () {
    if (playing) { resumeWhich = playing.which; stop(); }
    scrubTo(Number(el.time.value));
  });
  el.time.addEventListener('change', function () {
    scrubbing = false;
    if (resumeWhich) {
      var which = resumeWhich;
      resumeWhich = null;
      var j = noteAt(Number(el.time.value));
      if (j < model.tune.length) { play(which, j); }
    }
  });

  /* ---------- Drawing ---------- */

  function fit(canvas, h) {
    TUNE_INK = Shade('#16121f', '#f1eefa');
    VARY_INK = Shade('#c2338a', '#f06cb8');
    var dpr = window.devicePixelRatio || 1, w = canvas.clientWidth;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.height = h + 'px';
    }
    var c = canvas.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    return { c: c, W: w, H: h };
  }

  /* What to point at: the note playing or stepped to, its row, and for the
     variation the note of the tune it came from. */
  function current() {
    if (playing && playing.at >= 0) {
      var e = playing.events[playing.at];
      return { j: e.j, row: playing.which };
    }
    if (cursor) { return cursor; }
    return null;
  }

  function draw() {
    if (!model) { return; }
    drawMap();
    drawRoll();
  }

  /* The butterfly turns: drag to swing it round its upright axis, or up
     and down a little to tilt it. Facing front, across is x and up is z,
     so each point sits straight above its x on the line below. */
  var view = { yaw: 0, pitch: 0, turned: false };
  var X_HALF = 25, Z_MID = 26, Z_HALF = 28;

  function drawMap() {
    var w = el.map.clientWidth;
    var bh = Math.round(Math.min(330, Math.max(220, w * 0.55))), axisH = 64;
    var s = fit(el.map, bh + axisH), c = s.c;
    var pad = 14;
    var X = function (x) { return pad + (x + X_HALF) / (2 * X_HALF) * (s.W - 2 * pad); };
    var V = function (v) { return 6 + (Z_HALF - v) / (2 * Z_HALF) * (bh - 10); };
    var cy = Math.cos(view.yaw), sy = Math.sin(view.yaw), cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);
    function at(p, k) {
      var x = p.xs[k], y = p.ys[k], z = p.zs[k] - Z_MID;
      var across = x * cy + y * sy, depth = -x * sy + y * cy;
      return [X(across), V(z * cp - depth * sp)];
    }

    var axisY = bh + 22;
    var now = current();

    // a path as far as step `upto`, which may fall between two steps
    function path(p, upto, style, width) {
      var whole = Math.floor(upto);
      c.beginPath();
      for (var k = 0; k <= whole; k++) {
        var q = at(p, k);
        if (k === 0) { c.moveTo(q[0], q[1]); } else { c.lineTo(q[0], q[1]); }
      }
      if (upto > whole && whole < STEPS) {
        var a = at(p, whole), b = at(p, whole + 1), f = upto - whole;
        c.lineTo(a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1]));
      }
      c.strokeStyle = style; c.lineWidth = width || 1.6; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke();
    }
    function dots(p, points, midiAt, edge, upto, r) {
      points.forEach(function (pt, i) {
        if (upto !== undefined && i > upto) { return; }
        var q = at(p, pt.k);
        c.beginPath(); c.arc(q[0], q[1], r, 0, 2 * Math.PI);
        c.fillStyle = colorOf(midiAt(i)); c.fill();
        // a thinner ring on the small dots, so the note's colour shows
        c.strokeStyle = edge; c.lineWidth = r > 4 ? 1.2 : 0.6; c.stroke();
      });
    }

    // The tune's path is black and the variation's magenta, the same width,
    // each drawn as far as it has grown, the one playing on top (the
    // magenta when neither is). The tune's notes are dots ringed in black,
    // all of them, as they are the marks the variation draws on; the
    // variation's notes are dots ringed in magenta, as far as its path.
    // the whole of the tune's path, always, thin and very light grey,
    // under the rest, so the shape is there before anything plays
    path(model.refPath, STEPS, Shade('#d9d5e6', '#494553'), 0.8);
    var tuneOnTop = playing && playing.which === 'tune';
    if (tuneOnTop) { path(model.freshPath, grownTo.fresh, VARY_INK); }
    path(model.refPath, grownTo.tune, TUNE_INK);
    if (!tuneOnTop) { path(model.freshPath, grownTo.fresh, VARY_INK); }
    var freshUpto = -1;
    model.v.fresh.forEach(function (p, i) { if (p.k <= grownTo.fresh + 1e-9) { freshUpto = i; } });
    // the variation's dots smaller and on top, so where both paths have a
    // note in the same place it shows as the tune's note round the
    // variation's: one colour if they match, two if they differ
    var big = model.tune.length > 100 ? 3.8 : 5.5, small = model.tune.length > 100 ? 2.2 : 3.2;
    dots(model.refPath, model.v.ref, function (i) { return model.tune[i].midi; }, TUNE_INK, undefined, big);
    dots(model.freshPath, model.v.fresh, function (i) { return model.v.notes[i].midi; }, VARY_INK,
         freshUpto, small);

    if (!view.turned && !now) {
      c.font = '12px system-ui, sans-serif'; c.fillStyle = Shade('#8f88b0', '#a9a3c6'); c.textAlign = 'right';
      c.fillText('Drag to turn it', s.W - pad, 14);
    }

    // the line of x, with every note of the tune marked at its x
    c.strokeStyle = Shade('#8f88b0', '#a9a3c6'); c.lineWidth = 1;
    c.beginPath(); c.moveTo(X(-21), axisY); c.lineTo(X(21), axisY); c.stroke();
    c.font = '11px system-ui, sans-serif'; c.fillStyle = Shade('#8f88b0', '#a9a3c6'); c.textAlign = 'center';
    [-20, -10, 0, 10, 20].forEach(function (v) {
      c.beginPath(); c.moveTo(X(v), axisY + 3); c.lineTo(X(v), axisY + 7); c.stroke();
      c.fillText(String(v).replace('-', '−'), X(v), axisY + 19);
    });
    c.textAlign = 'left';
    c.fillText('x', X(21) + 4, axisY + 4);
    model.v.ref.forEach(function (p, i) {
      c.strokeStyle = colorOf(model.tune[i].midi); c.lineWidth = 2;
      c.beginPath(); c.moveTo(X(p.x), axisY - 12); c.lineTo(X(p.x), axisY); c.stroke();
    });

    if (!now) { return; }
    // a black ring on the dot of the tune's note sounding
    if (now.row !== 'variation') {
      var tq = at(model.refPath, model.v.ref[now.j].k);
      // a little bigger than the variation's, so both show when they meet
      ring(c, tq[0], tq[1], 10, TUNE_INK, false);
    }
    if (now.row === 'tune') { markTick(now.j, TUNE_INK); return; }
    // the variation: a magenta ring on the dot of its note sounding, a
    // dashed line from there down to its x, an arrow right to the first
    // mark, and a dashed magenta ring on the tune's dot it borrowed its
    // note from
    var fp = model.v.fresh[now.j], fd = at(model.freshPath, fp.k), ri = model.v.g[now.j];
    var fq = fd;
    c.setLineDash([3, 4]); c.strokeStyle = VARY_INK; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(fd[0], fd[1]); c.lineTo(X(fp.x), axisY); c.stroke();
    c.setLineDash([]);
    ring(c, fq[0], fq[1], 6, VARY_INK, false);
    c.beginPath();
    c.moveTo(X(fp.x), axisY + 8); c.lineTo(X(fp.x) - 6, axisY + 18); c.lineTo(X(fp.x) + 6, axisY + 18);
    c.closePath(); c.fillStyle = VARY_INK; c.fill();
    if (ri < 0) { return; }
    if (X(model.v.ref[ri].x) - X(fp.x) > 3) {
      var y = axisY - 18, x1 = X(fp.x), x2 = X(model.v.ref[ri].x);
      c.strokeStyle = VARY_INK; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x1, y); c.lineTo(x2 - 2, y); c.stroke();
      c.beginPath(); c.moveTo(x2, y); c.lineTo(x2 - 7, y - 4); c.lineTo(x2 - 7, y + 4); c.closePath();
      c.fillStyle = VARY_INK; c.fill();
    }
    var sq = at(model.refPath, model.v.ref[ri].k);
    ring(c, sq[0], sq[1], 8, VARY_INK, true);
    markTick(ri, VARY_INK);

    function markTick(i, color) {
      var rp = model.v.ref[i], midi = model.tune[i].midi;
      c.strokeStyle = colorOf(midi); c.lineWidth = 4;
      c.beginPath(); c.moveTo(X(rp.x), axisY - 14); c.lineTo(X(rp.x), axisY + 2); c.stroke();
      c.font = 'bold 13px system-ui, sans-serif'; c.textAlign = 'center'; c.fillStyle = color;
      var lx = Math.max(pad + 14, Math.min(s.W - pad - 14, X(rp.x)));
      c.fillText(nameOf(midi), lx, axisY - 24);
    }
  }

  function ring(c, x, y, r, color, dashed) {
    c.beginPath(); c.arc(x, y, r, 0, 2 * Math.PI);
    c.strokeStyle = Shade('#fff', '#23252e'); c.lineWidth = 5; c.stroke();
    if (dashed) { c.setLineDash([3, 3]); }
    c.strokeStyle = color; c.lineWidth = 2.5; c.stroke();
    c.setLineDash([]);
  }

  /* The tune and the variation as two rows of notes, high notes higher,
     long notes longer. A note of the variation that differs from the
     tune's has a magenta edge. */
  function drawRoll() {
    var s = fit(el.roll, 132), c = s.c;
    var left = 74, right = 8, band = 58, gap = 8;
    var tune = model.tune, last = tune[tune.length - 1], total = last.at + last.beats;
    var lo = Infinity, hi = -Infinity;
    tune.forEach(function (n) { lo = Math.min(lo, n.midi); hi = Math.max(hi, n.midi); });
    var T = function (b) { return left + b / total * (s.W - left - right); };
    var now = current();
    [['Tune', tune, 'tune', TUNE_INK], ['Variation', model.v.notes, 'variation', VARY_INK]].forEach(function (row, k) {
      var top = 4 + k * (band + gap), bottom = top + band;
      var lit = now && (now.row === row[2] || now.row === 'both');
      c.fillStyle = Shade('rgba(255,255,255,0.75)', 'rgba(255,255,255,0.06)');
      c.fillRect(left - 4, top, s.W - left - right + 8, band);
      c.fillStyle = row[3];
      c.fillRect(left - 4, top, 3, band);
      c.font = '700 13px system-ui, sans-serif'; c.textAlign = 'left';
      c.fillText(row[0], 4, top + band / 2 + 5);
      row[1].forEach(function (n, j) {
        var x = T(n.at), w = Math.max(2, T(n.at + n.beats) - x - 1.5);
        var y = bottom - 7 - (hi > lo ? (n.midi - lo) / (hi - lo) : 0.5) * (band - 14);
        c.fillStyle = colorOf(n.midi);
        c.fillRect(x, y - 3, w, 6);
        if (row[2] === 'variation' && n.midi !== tune[j].midi) {
          c.strokeStyle = VARY_INK; c.lineWidth = 1.4; c.strokeRect(x - 0.5, y - 3.5, w + 1, 7);
        }
        if (lit && now.j === j) {
          c.strokeStyle = row[3]; c.lineWidth = 2.5; c.strokeRect(x - 2.5, y - 5.5, w + 5, 11);
        }
      });
    });
  }

  /* ---------- Turning the butterfly ---------- */

  var drag = null;
  el.map.addEventListener('pointerdown', function (e) {
    drag = { x: e.clientX, y: e.clientY, yaw: view.yaw, pitch: view.pitch, id: e.pointerId };
    try { el.map.setPointerCapture(e.pointerId); } catch (err) { /* not offered */ }
  });
  el.map.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) { return; }
    view.yaw = drag.yaw + (e.clientX - drag.x) * 0.012;
    view.pitch = Math.max(-0.5, Math.min(0.5, drag.pitch + (e.clientY - drag.y) * 0.008));
    view.turned = true;
    el.front.hidden = false;
    drawMap();
  });
  ['pointerup', 'pointercancel'].forEach(function (type) {
    el.map.addEventListener(type, function () { drag = null; });
  });
  el.front.addEventListener('click', function () {
    view.yaw = 0; view.pitch = 0;
    el.front.hidden = true;
    drawMap();
  });

  /* ---------- Settings and buttons ---------- */

  function drawSettings() {
    root.querySelectorAll('[data-tune]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.tune === settings.tune));
    });
    root.querySelectorAll('[data-nudge]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(settings.x0 === null && Number(b.dataset.nudge) === settings.nudge));
    });
    root.querySelectorAll('[data-dir]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(settings.x0 === null && Number(b.dataset.dir) === settings.dir));
    });
    var any = root.querySelector('.cv-any');
    if (any) { any.setAttribute('aria-pressed', String(settings.x0 !== null)); }
    opts.querySelectorAll('[data-speed]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.speed === settings.speed));
    });
    opts.querySelectorAll('[data-sound]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.sound === settings.sound));
    });
  }

  root.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) { return; }
    if (b.dataset.play) {
      if (playing && playing.which === b.dataset.play) { stop(); draw(); } else { play(b.dataset.play); }
      return;
    }
    if (b === el.step) { stepOn(); return; }
    if (b.dataset.tune) { settings.tune = b.dataset.tune; }
    else if (b.dataset.nudge) { settings.nudge = Number(b.dataset.nudge); settings.x0 = null; }
    else if (b.dataset.dir) { settings.dir = Number(b.dataset.dir); settings.x0 = null; }
    else if (b.classList.contains('cv-any')) {
      // anywhere within 1 of the tune's start, but never on it
      var x;
      do { x = Math.round((START.x - 1 + 2 * Math.random()) * 10000) / 10000; } while (x === START.x);
      settings.x0 = x;
    }
    else { return; }
    save();
    drawSettings();
    rebuild();
  });

  opts.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) { return; }
    if (b.dataset.speed) { settings.speed = b.dataset.speed; }
    else if (b.dataset.sound) { settings.sound = b.dataset.sound; }
    else { return; }
    save();
    drawSettings();
    stop();
    draw();
  });

  // the recordings load with the first tap, before the first Play
  root.addEventListener('pointerdown', function () { window.MusicToys.load(settings.sound); }, { once: true });

  document.addEventListener('visibilitychange', function () { if (document.hidden) { stop(); draw(); } });
  var resizeTimer = 0;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(draw, 100);
  });

  root.querySelectorAll('[data-play]').forEach(function (b) { b.dataset.label = b.textContent; });
  drawSettings();
  rebuild();
})();
