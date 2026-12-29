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
  // each note's colour, as on the bells: a spot is half its bottom note's
  // colour and half its top note's
  var COLORS = ['#e0352b', '#e8622a', '#f08c25', '#f5b51f', '#f2d91c', '#8cc63f',
                '#3fae5a', '#1fa39a', '#2b7fc4', '#6c4fb5', '#a24bb0', '#e0679f'];
  function colorOf(n) { return COLORS[mod(Math.round(n), 12)]; }
  /* Dark writing on the light colours, white on the dark ones. */
  function inkOn(hex) {
    var v = parseInt(hex.slice(1), 16);
    var lum = (0.299 * (v >> 16) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255)) / 255;
    return lum > 0.6 ? '#2a1a40' : '#ffffff';
  }
  /* A spot split across the middle: the top note's colour above, the
     bottom note's below; one colour for the same note twice. */
  function splitDot(c, x, y, r, n) {
    c.save();
    c.beginPath();
    c.arc(x, y, r, 0, 2 * Math.PI);
    c.clip();
    c.fillStyle = colorOf(n.hi);
    c.fillRect(x - r, y - r, 2 * r, r);
    c.fillStyle = colorOf(n.lo);
    c.fillRect(x - r, y, 2 * r, r);
    c.restore();
  }
  var LEFT = -0.25, WIDTH = 6;
  /* The eight ways to step, by how far each note moves, and where each
     goes on the map: right and left move both notes, up and down move them
     apart or together, and a slant moves one note. */
  var DIRS = {
    r:  { lo: 1,  hi: 1,  name: 'Both notes up' },
    l:  { lo: -1, hi: -1, name: 'Both notes down' },
    u:  { lo: -1, hi: 1,  name: 'Notes apart' },
    d:  { lo: 1,  hi: -1, name: 'Notes together' },
    ur: { lo: 0,  hi: 1,  name: 'Top note up' },
    dr: { lo: 1,  hi: 0,  name: 'Bottom note up' },
    dl: { lo: 0,  hi: -1, name: 'Top note down' },
    ul: { lo: -1, hi: 0,  name: 'Bottom note down' }
  };

  function mod(a, n) { return ((a % n) + n) % n; }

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
    dir: DIRS[saved.dir] ? saved.dir : 'r',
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

  /* A note held for dur seconds, for the tunes. */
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

  function play() {
    var a = getAudio();
    if (!a) { return; }
    var go = function () {
      var t = a.ctx.currentTime + 0.02, n = voice ? { lo: voice.p[0], hi: voice.p[1] } : notesOf(chord);
      if (n.lo === n.hi) { tone(a, n.lo, t, 0.3); return; }
      tone(a, n.lo, t, 0.2);
      tone(a, n.hi, t, 0.2);
    };
    if (a.ctx.state === 'running') { go(); return; }
    var resumed = a.ctx.resume();
    if (resumed && resumed.then) { resumed.then(go, go); } else { go(); }
  }

  /* The track: every chord Walk would reach from the chord playing, the
     chosen way, until it is back where it started going the same way. It
     is drawn whole, with an arrow at the chord playing. */
  var track = [], leaps = [], routes = [], trackPos = 0;
  /* The two notes as a walk plays them, so a walk sounds the same from
     any chord: a slant holds one note at its pitch while the other goes
     round its octave, and left and right keep the gap between the notes.
     Anything else plays the chord as the map spells it. */
  var voice = null;
  function choose(c, walked) {
    lastTune = null;
    stopTune();
    showTune();
    if (!walked) { voice = null; }
    chord = c;
    track = trackFrom(chord, settings.dir);
    leaps = [];
    routes = [];
    trackPos = 0;
    play();
    showChord();
    showDir();
    drawFlat();
    drawStill();
  }
  function retrack() {
    if (lastTune && !tune) { lastTune = null; showTune(); }
    track = trackFrom(chord, settings.dir);
    leaps = [];
    routes = [];
    trackPos = 0;
    drawFlat();
    drawStill();
  }

  /* ---------- Moving the notes ---------- */

  /* Up and down bounce off the edge: the notes keep moving apart (or
     together), but past the octave that is back down the map. */
  var FLIP = { u: 'd', d: 'u' };
  var RISE = { u: 2, d: -2 };
  var SLANT = { ur: 1, dr: 1, dl: -1, ul: -1 };

  /* One step from chord c going dir: the chord reached, and which way the
     walk goes on from there. A slant holds one note the whole way and
     moves the other, so its arrow turns wherever the moving note passes
     the held one or the step crosses the join. */
  function stepFrom(c, dir) {
    var n = notesOf(c), next;
    if (SLANT[dir]) {
      var up = SLANT[dir];
      var held = dir === 'ur' || dir === 'dl' ? n.lo : n.hi;
      var moving = held === n.lo ? n.hi : n.lo;
      next = place(held, moving + up);
      if (next.y === 0 || next.y === 12) { return { c: next, dir: dir }; }
      var n2 = notesOf(next), top = mod(n2.hi, 12) === mod(moving + up, 12);
      return { c: next, dir: top ? (up > 0 ? 'ur' : 'dl') : (up > 0 ? 'dr' : 'ul') };
    }
    var d = DIRS[dir], there;
    next = place(n.lo + d.lo, n.hi + d.hi);
    there = next;
    // over the join the row comes back upside down
    if (Math.abs(next.m - c.m) > 3) { there = { m: next.m + (next.m < c.m ? WIDTH : -WIDTH), y: 12 - next.y }; }
    var rose = there.y - c.y;
    if (RISE[dir] && rose * RISE[dir] <= 0) { dir = FLIP[dir]; }
    return { c: next, dir: dir };
  }

  /* Every chord a walk from c going dir reaches, until it comes back to c:
     twelve steps, or more where it bounces. */
  function trackFrom(c, dir) {
    var pts = [c], cur = c, d = dir;
    for (var k = 0; k < 48; k++) {
      var r = stepFrom(cur, d);
      cur = r.c;
      d = r.dir;
      pts.push(cur);
      if (same(cur, c) && (d === dir || SLANT[dir])) { break; }
    }
    return pts;
  }

  /* Moves the walk's two notes one step going dir. */
  function stepVoice(dir) {
    var n = notesOf(chord);
    if (!voice || !same(place(voice.p[0], voice.p[1]), chord)) { voice = { p: [n.lo, n.hi], held: null }; }
    var p = voice.p;
    if (SLANT[dir]) {
      var lowHeld = dir === 'ur' || dir === 'dl', heldPc = mod(lowHeld ? n.lo : n.hi, 12);
      if (voice.held !== heldPc) {
        // which note is held, and which side of it the other stays on
        voice.held = heldPc;
        var at0 = mod(p[0], 12) === heldPc, at1 = mod(p[1], 12) === heldPc, lower = p[0] <= p[1] ? 0 : 1;
        voice.h = at0 && at1 ? (lowHeld ? lower : 1 - lower) : (at0 ? 0 : 1);
        voice.above = p[1 - voice.h] === p[voice.h] ? lowHeld : p[1 - voice.h] > p[voice.h];
      }
      var h = p[voice.h], m = p[1 - voice.h] + SLANT[dir];
      p[1 - voice.h] = voice.above ? h + mod(m - h, 12) : h - mod(h - m, 12);
    } else if (dir === 'r' || dir === 'l') {
      voice.held = null;
      var d = dir === 'r' ? 1 : -1;
      p[0] += d;
      p[1] += d;
      var low = Math.min(p[0], p[1]);
      if (low > 7) { p[0] -= 12; p[1] -= 12; }
      if (low < -9) { p[0] += 12; p[1] += 12; }
    } else {
      voice = null;
    }
  }

  var walking = false, walkTimer = null;
  function walkStep() {
    stepVoice(settings.dir);
    var r = stepFrom(chord, settings.dir);
    if (r.dir !== settings.dir) {
      settings.dir = r.dir;
      save();
      showDir();
    }
    choose(r.c, true);
  }
  function startWalk() {
    stopTune();
    walking = true;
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

  /* ---------- Tunes in two voices ---------- */

  /* Each tune is two voices, the lower first, each a list of [note,
     beats] in half steps from middle C, with null for a rest. Its track
     joins the chords it plays, dashed where a note leaps more than a
     whole step. */
  var SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
  function len(v) { return v.reduce(function (t, n) { return t + n[1]; }, 0); }
  function twinkle() {
    var line1 = [[0, 1], [0, 1], [7, 1], [7, 1], [9, 1], [9, 1], [7, 2], [5, 1], [5, 1], [4, 1], [4, 1], [2, 1], [2, 1], [0, 2]];
    var line2 = [[7, 1], [7, 1], [5, 1], [5, 1], [4, 1], [4, 1], [2, 2]];
    var tune = line1.concat(line2, line2, line1);
    return [[[-12, len(tune)]], tune];
  }
  /* Two voices in step: the lower notes, the gap to the upper, beats. */
  function parallel(lows, highs, beats) {
    return [lows.map(function (n, k) { return [n, beats[k]]; }), highs.map(function (n, k) { return [n, beats[k]]; })];
  }
  function ones(n, last) { var b = []; for (var k = 0; k < n; k++) { b.push(k === n - 1 ? last : 1); } return b; }
  function thirds() {
    var idx = [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1, 0];
    return parallel(idx.map(function (i) { return SCALE[i]; }), idx.map(function (i) { return SCALE[i + 2]; }), ones(idx.length, 3));
  }
  function power() {
    var roots = [-8, -5, -3, -1, 2, 4, 2, -1, -3, -5, -8];
    return parallel(roots, roots.map(function (r) { return r + 7; }), ones(roots.length, 3));
  }
  function smoke() {
    // the riff in G minor as power chords, each note with a fifth above,
    // in half beats (null is a rest); the second and fourth phrases
    // start early, on the & of 4:
    //   1 & 2 & 3 & 4 &
    //   G . B . C . . G
    //   . B . D C . . .     B flat, D flat and C
    //   G . B . C . . B
    //   . G . . . . . .
    var roots = [[-5, 1], [-2, 1], [0, 1.5],
                 [-5, 1], [-2, 1], [1, 0.5], [0, 1.5], [null, 0.5],
                 [-5, 1], [-2, 1], [0, 1.5],
                 [-2, 1], [-5, 3.5]];
    return [roots, roots.map(function (n) { return [n[0] === null ? null : n[0] + 7, n[1]]; })];
  }
  var TUNES = {
    drone:  { name: 'Twinkle Twinkle over a C drone', beat: 0.42, voices: twinkle() },
    thirds: { name: 'Thirds up and down a scale', beat: 0.42, voices: thirds() },
    power:  { name: 'Power chords', beat: 0.34, voices: power() },
    smoke:  { name: 'Smoke on the Water: the riff in power chords', beat: 0.54, voices: smoke() }
  };

  /* The chords the two voices make, one for each time either voice
     changes: [lower, upper, beats]. A voice resting takes the other's
     note, so one voice alone is the same note twice. */
  function eventsOf(voices) {
    var times = {};
    voices.forEach(function (v) { var t = 0; v.forEach(function (n) { times[t] = true; t += n[1]; }); });
    var end = Math.max(len(voices[0]), len(voices[1]));
    var marks = Object.keys(times).map(Number).filter(function (t) { return t < end; }).sort(function (x, y) { return x - y; });
    function at(v, t) {
      var s = 0;
      for (var k = 0; k < v.length; k++) { if (t < s + v[k][1]) { return v[k][0]; } s += v[k][1]; }
      return null;
    }
    var out = [];
    marks.forEach(function (t, k) {
      var a = at(voices[0], t), b = at(voices[1], t), next = k + 1 < marks.length ? marks[k + 1] : end;
      if (a === null && b === null) { return; }
      if (a === null) { a = b; }
      if (b === null) { b = a; }
      out.push([a, b, next - t, t]);
    });
    return out;
  }

  var tune = null;   // the tune playing: { id, shift, oscs, timers, done }
  var tuneButtons = root.querySelectorAll('[data-tune]');
  var higherButton = root.querySelector('.mb-higher');
  var lastTune = null, lastShift = 0;

  /* A half step higher, without a tune: both notes of the chord up a
     half step, so the walk's whole track slides one place to the right,
     and a walk goes on from there. */
  function shiftUp() {
    var n = notesOf(chord), c = place(n.lo + 1, n.hi + 1);
    if (voice && same(place(voice.p[0], voice.p[1]), chord)) {
      voice.p = [voice.p[0] + 1, voice.p[1] + 1];
      if (Math.min(voice.p[0], voice.p[1]) > 7) { voice.p = [voice.p[0] - 12, voice.p[1] - 12]; }
      if (voice.held !== null && voice.held !== undefined) { voice.held = mod(voice.held + 1, 12); }
    } else {
      voice = null;
    }
    choose(c, true);
  }

  /* The chords of a tune with no repeats one after another, which notes
     leap, and for each note of the tune where it is on that list. */
  function tuneTrack(notes, shift) {
    var pts = [], jumps = [], ways = [], at = [];
    notes.forEach(function (n, k) {
      var c = place(n[0] + shift, n[1] + shift);
      if (!pts.length || !same(pts[pts.length - 1], c)) {
        if (pts.length) {
          var p = notes[k - 1];
          jumps[pts.length] = Math.abs(n[0] - p[0]) > 2 || Math.abs(n[1] - p[1]) > 2;
          // the way the notes really go: straight across the map, or over
          // the join, which moves the middle six half steps the other way
          var was = pts[pts.length - 1], moved = (n[0] + n[1] - p[0] - p[1]) / 2, across = c.m - was.m;
          if (mod(moved - across, 12) === 0) {
            ways[pts.length] = 'direct';
          } else {
            ways[pts.length] = Math.abs(across + 6 - moved) <= Math.abs(across - 6 - moved) ? 'seam-right' : 'seam-left';
          }
        }
        pts.push(c);
      }
      at.push(pts.length - 1);
    });
    return { pts: pts, jumps: jumps, ways: ways, at: at };
  }

  function playTune(id, shift) {
    stopTune();
    if (walking) { stopWalk(); }
    var a = getAudio(), def = TUNES[id], notes = eventsOf(def.voices), tt = tuneTrack(notes, shift);
    lastTune = id;
    lastShift = shift;
    tune = { id: id, oscs: [], timers: [] };
    track = tt.pts;
    leaps = tt.jumps;
    routes = tt.ways;
    var go = function () {
      if (!tune || tune.id !== id) { return; }
      var t0 = a ? a.ctx.currentTime + 0.08 : 0;
      if (a) {
        def.voices.forEach(function (v, k) {
          var t = 0;
          v.forEach(function (n) {
            if (n[0] !== null) { tune.oscs.push(held(a, n[0] + shift, t0 + t * def.beat, n[1] * def.beat * 0.95, k ? 0.2 : 0.16)); }
            t += n[1];
          });
        });
      }
      notes.forEach(function (n, k) {
        tune.timers.push(setTimeout(function () {
          chord = place(n[0] + shift, n[1] + shift);
          trackPos = tt.at[k];
          showChord();
          drawFlat();
          drawStill();
        }, (n[3] * def.beat + 0.08) * 1000));
      });
      var end = Math.max(len(def.voices[0]), len(def.voices[1])) * def.beat;
      tune.timers.push(setTimeout(function () { stopTune(true); }, (end + 0.3) * 1000));
    };
    showTune();
    chord = tt.pts[0];
    trackPos = 0;
    showChord();
    drawFlat();
    drawStill();
    if (!a) { go(); return; }
    if (a.ctx.state === 'running') { go(); return; }
    var resumed = a.ctx.resume();
    if (resumed && resumed.then) { resumed.then(go, go); } else { go(); }
  }

  /* Stops the tune; the track it drew stays until something else is
     chosen. */
  function stopTune(ended) {
    if (!tune) { return; }
    tune.timers.forEach(clearTimeout);
    if (!ended) {
      var now = audio ? audio.ctx.currentTime : 0;
      tune.oscs.forEach(function (o) { try { o.stop(now + 0.02); } catch (e) { /* already stopped */ } });
    }
    tune = null;
    showTune();
  }

  function showTune() {
    tuneButtons.forEach(function (b) {
      var on = !!tune && b.dataset.tune === tune.id;
      b.setAttribute('aria-pressed', String(on));
    });
    if (higherButton) { higherButton.textContent = lastTune ? '↻ Again, a half step higher' : '↻ A half step higher'; }
    var name = root.querySelector('.mb-tune-name');
    if (name) {
      name.textContent = lastTune
        ? TUNES[lastTune].name + (lastShift ? ', ' + lastShift + ' half step' + (lastShift === 1 ? '' : 's') + ' higher' : '')
        : '';
    }
  }

  root.querySelector('.mb-tunes').addEventListener('click', function (e) {
    var b = e.target.closest('[data-tune]');
    if (b) {
      if (tune && tune.id === b.dataset.tune) { stopTune(); return; }
      playTune(b.dataset.tune, 0);
      return;
    }
    if (!e.target.closest('.mb-higher')) { return; }
    if (lastTune) { playTune(lastTune, (lastShift + 1) % 12); } else { shiftUp(); }
  });

  /* The two notes of c as the slid map shows them: upside down, the
     lower note is on top. */
  function shown(c) {
    var n = notesOf(c);
    return view(c).flip ? { lo: n.hi, hi: n.lo + 12, y: 12 - c.y } : { lo: n.lo, hi: n.hi, y: c.y };
  }
  function showChord() {
    var n = shown(chord);
    chordText.textContent = noteName(n.lo) + ' and ' + noteName(n.hi) + ': ' + STEP_NAMES[n.y];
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

  /* The line from chord a to chord b in pieces on the map: one straight
     piece, or two where the step goes off one edge and comes back on the
     other, upside down. */
  function joins(a, b, route) {
    if (route === 'direct' || (!route && Math.abs(a.m - b.m) <= 3)) { return [[a, b]]; }
    var k = b.m < a.m ? 6 : -6;
    if (route === 'seam-right') { k = 6; }
    if (route === 'seam-left') { k = -6; }
    return [[a, { m: b.m + k, y: 12 - b.y }], [{ m: a.m - k, y: 12 - a.y }, b]];
  }

  /* How far the map has been slid to the left, in half steps of the
     middle. What slides off one side comes back on the other upside down,
     so a spot is drawn where it lands, the other way up if it has gone
     round an odd number of times. */
  var pan = 0;
  function turnsOf(x) { return Math.floor((x - LEFT) / WIDTH); }
  function moved(p, k) { return { m: p.m - pan - k * WIDTH, y: mod(k, 2) ? 12 - p.y : p.y }; }
  function view(p) { var k = turnsOf(p.m - pan); var v = moved(p, k); v.flip = mod(k, 2) === 1; return v; }
  /* A line from a to b, as drawn on the slid map: one piece, or two where
     it crosses a side (the clip trims each). */
  function viewSeg(a, b) {
    var ka = turnsOf(a.m - pan), kb = turnsOf(b.m - pan), out = [[moved(a, ka), moved(b, ka)]];
    if (kb !== ka) { out.push([moved(a, kb), moved(b, kb)]); }
    return out;
  }
  function strokeSeg(a, b) {
    viewSeg(a, b).forEach(function (seg) {
      fx.beginPath();
      fx.moveTo(fg.x(seg[0].m), fg.y(seg[0].y));
      fx.lineTo(fg.x(seg[1].m), fg.y(seg[1].y));
      fx.stroke();
    });
  }

  function drawFlat() {
    if (!fg) { return; }
    fx.clearRect(0, 0, FW, FH);
    // the strip, with a band for each step
    for (var y = 0; y <= 12; y++) {
      fx.fillStyle = y % 2 ? Shade('#f1edf5', '#b4aebf') : Shade('#f8f6fa', '#beb8c9');
      var top = Math.max(fg.T, fg.y(y) - fg.rh / 2), bot = Math.min(fg.B, fg.y(y) + fg.rh / 2);
      fx.fillRect(fg.L, top, fg.R - fg.L, bot - top);
      fx.fillStyle = Shade('#4a3d60', '#d6c9ed');
      fx.font = (y === 6 ? '700 ' : '600 ') + '11px system-ui, sans-serif';
      fx.textAlign = 'right';
      fx.textBaseline = 'middle';
      fx.fillText(SHORT[y], fg.L - 6, fg.y(y));
    }
    // the one edge, top and bottom, where both notes are the same
    fx.strokeStyle = '#555555';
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
    fx.strokeStyle = Shade('#2a1a40', '#e6d9fe');
    fx.lineWidth = 2;
    arrow(fg.L, fg.B - 10, fg.T + 10);
    arrow(fg.R, fg.T + 10, fg.B - 10);

    // the lattice of one-note steps, faint, under the spots
    fx.save();
    fx.beginPath();
    fx.rect(fg.L, 0, fg.R - fg.L, FH);
    fx.clip();
    fx.strokeStyle = 'rgba(42, 26, 64, 0.18)';
    fx.lineWidth = 1.5;
    LINKS.forEach(function (ln) { strokeSeg(ln[0], ln[1]); });
    fx.restore();
    SPOTS.forEach(function (s) { if (!same(s, chord)) { drawSpot(s); } });
    drawFlatLine();
    drawSpot(chord);
  }

  function drawSpot(s) {
    var v = view(s), px = fg.x(v.m), py = fg.y(v.y), on = same(s, chord), r = on ? fg.r + 2 : fg.r;
    var n = shown(s);
    splitDot(fx, px, py, r, n);
    fx.beginPath();
    fx.arc(px, py, r, 0, 2 * Math.PI);
    fx.lineWidth = on ? 3.5 : 1;
    fx.strokeStyle = on ? '#111111' : 'rgba(0, 0, 0, 0.25)';
    fx.stroke();
    if (settings.names !== 'show') { return; }
    var size = Math.max(8, Math.min(11, Math.round(fg.r * 0.62)));
    fx.font = '700 ' + size + 'px system-ui, sans-serif';
    fx.textAlign = 'center';
    fx.textBaseline = 'middle';
    if (v.y === 0) {
      fx.fillStyle = inkOn(colorOf(n.lo));
      fx.fillText(noteName(n.lo), px, py + 0.5);
    } else {
      fx.fillStyle = inkOn(colorOf(n.hi));
      fx.fillText(noteName(n.hi), px, py - size * 0.5);
      fx.fillStyle = inkOn(colorOf(n.lo));
      fx.fillText(noteName(n.lo), px, py + size * 0.6);
    }
  }

  /* The track Walk would follow, over the spots, and an arrow at the
     chord playing pointing the way it goes. */
  function drawFlatLine() {
    fx.save();
    fx.beginPath();
    fx.rect(fg.L, 0, fg.R - fg.L, FH);
    fx.clip();
    fx.strokeStyle = '#1a1a1a';
    fx.lineWidth = 3;
    fx.lineCap = 'round';
    fx.globalAlpha = 0.45;
    for (var i = 1; i < track.length; i++) {
      fx.setLineDash(leaps[i] ? [7, 7] : []);
      var piece = joins(track[i - 1], track[i], routes[i])[0];
      strokeSeg(piece[0], piece[1]);
    }
    fx.setLineDash([]);
    fx.globalAlpha = 1;
    fx.restore();
    var to = nextOnTrack();
    if (to) {
      var piece = joins(chord, to.c, to.route)[0], seg = viewSeg(piece[0], piece[1])[0];
      var dx = fg.x(seg[1].m) - fg.x(seg[0].m), dy = fg.y(seg[1].y) - fg.y(seg[0].y), len = Math.hypot(dx, dy);
      fx.fillStyle = '#111111';
      pointer(fx, fg.x(seg[0].m), fg.y(seg[0].y), dx / len, dy / len, fg.r + 2);
    }
  }

  /* The next chord on the track after the chord playing. */
  function nextOnTrack() {
    for (var i = trackPos + 1; i < track.length; i++) { if (!same(track[i], chord)) { return { c: track[i], route: routes[i] }; } }
    return null;
  }

  /* An arrow just outside a ring of radius rad at x, y, pointing along
     ux, uy. */
  function pointer(c, x, y, ux, uy, rad) {
    var bx = x + ux * (rad + 1), by = y + uy * (rad + 1), tx0 = x + ux * (rad + 13), ty0 = y + uy * (rad + 13);
    c.beginPath();
    c.moveTo(tx0, ty0);
    c.lineTo(bx - uy * 7, by + ux * 7);
    c.lineTo(bx + uy * 7, by - ux * 7);
    c.closePath();
    c.fill();
  }

  /* An arrowhead on the line from x0, y0 to x1, y1, its tip short of the
     end by gap. */
  function arrowHead(c, x0, y0, x1, y1, gap) {
    var len = Math.hypot(x1 - x0, y1 - y0);
    if (len < gap + 4) { return; }
    var ux = (x1 - x0) / len, uy = (y1 - y0) / len, tx0 = x1 - ux * gap, ty0 = y1 - uy * gap;
    c.globalAlpha = 0.9;
    c.beginPath();
    c.moveTo(tx0, ty0);
    c.lineTo(tx0 - ux * 11 - uy * 6, ty0 - uy * 11 + ux * 6);
    c.lineTo(tx0 - ux * 11 + uy * 6, ty0 - uy * 11 - ux * 6);
    c.closePath();
    c.fill();
    c.globalAlpha = 1;
  }

  function nearestFlat(e) {
    var box = flat.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
    var best = null, bestD = Infinity;
    SPOTS.forEach(function (s) {
      var v = view(s), d = Math.hypot(fg.x(v.m) - x, fg.y(v.y) - y);
      if (d < bestD) { bestD = d; best = s; }
    });
    return bestD < fg.r * 1.8 ? best : null;
  }

  /* A tap plays the spot; a drag slides the map left or right. */
  var sliding = null;
  flat.addEventListener('pointerdown', function (e) {
    sliding = { x: e.clientX, pan: pan, moved: false, spot: nearestFlat(e) };
    try { flat.setPointerCapture(e.pointerId); } catch (err) { /* not offered */ }
  });
  flat.addEventListener('pointermove', function (e) {
    if (!sliding) { return; }
    var dx = e.clientX - sliding.x;
    if (Math.abs(dx) > 5) { sliding.moved = true; }
    if (!sliding.moved) { return; }
    pan = sliding.pan - dx / fg.cw;
    drawFlat();
    showChord();
    showDir();
  });
  flat.addEventListener('pointerup', function () {
    if (!sliding) { return; }
    if (sliding.moved) {
      // settle with the spots in columns again, between the sides
      pan = mod(Math.round(pan * 2) / 2, 2 * WIDTH);
      drawFlat();
      showChord();
      showDir();
    } else if (sliding.spot) {
      if (walking) { stopWalk(); }
      choose(sliding.spot);
    }
    sliding = null;
  });
  flat.addEventListener('pointercancel', function () { sliding = null; });

  /* ---------- The strip, joined ---------- */

  /* The map as if printed on the front of a paper strip whose ends are
     joined with a half twist. The front is light grey and the back dark;
     where the ends join, light meets dark, since going once round the
     strip leads from the front onto the back. The spots, the lattice of
     one-note steps and the line of chords played are on the front: seen
     from the back they show a little dimmer and smaller, as through the
     paper, in the same colours, and behind the strip they are not drawn. The chord playing is a ring,
     black on the front and grey seen from the back.

     The strip is drawn once turning, which can be dragged, and three
     times standing still, which are redrawn only when the chord changes.
     It is stretched along its length about eight times compared with the
     map: a strip as short and wide as the map could not be twisted round,
     and the stretch lines the map's offset rows up into what look like
     columns. */
  var BAND = 0.62, NU = 120, NV = 6;

  function turnX(a) { var c = Math.cos(a), s = Math.sin(a); return [[1, 0, 0], [0, c, -s], [0, s, c]]; }
  function turnZ(a) { var c = Math.cos(a), s = Math.sin(a); return [[c, -s, 0], [s, c, 0], [0, 0, 1]]; }
  function times(A, B) {
    var out = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (var i = 0; i < 3; i++) {
      for (var j = 0; j < 3; j++) { out[i][j] = A[i][0] * B[0][j] + A[i][1] * B[1][j] + A[i][2] * B[2][j]; }
    }
    return out;
  }

  /* A place to draw the strip: its canvas, size and view, whose rows are
     the screen's right, the distance away and its up. */
  function scene(canvas, view, tall) {
    return { canvas: canvas, cx: canvas.getContext('2d'), W: 0, H: 0, view: view, tall: tall, spots: [] };
  }
  var main = scene(twist, times(turnX(0.62), turnZ(0.6)), function (w) { return w > 420 ? Math.min(400, w * 0.7) : Math.max(110, w * 0.8); });
  var fixed = [].map.call(root.querySelectorAll('.mb-still'), function (c, i) {
    var views = [times(turnX(0.1), turnZ(0.6)), times(turnX(1.45), turnZ(0.6)), times(turnX(0.85), turnZ(2.5))];
    return scene(c, views[i], function (w) { return Math.max(110, w * 0.8); });
  });

  function sizeScene(sc) {
    var ratio = window.devicePixelRatio || 1;
    sc.W = sc.canvas.clientWidth;
    sc.H = Math.round(sc.tall(sc.W));
    sc.canvas.style.height = sc.H + 'px';
    sc.canvas.width = Math.round(sc.W * ratio);
    sc.canvas.height = Math.round(sc.H * ratio);
    sc.cx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  function sizeTwist() { sizeScene(main); fixed.forEach(sizeScene); }

  /* A point of the strip, from its middle m and step y, turned for the
     scene's view: sx and sy on screen, d its distance away; x, y, z in
     the view. */
  function point(m, y, sc) {
    var u = 2 * Math.PI * (m - LEFT) / WIDTH, v = (y - 6) / 6, V = sc.view;
    var rr = 1 + BAND * v * Math.cos(u / 2);
    var P = [rr * Math.cos(u), rr * Math.sin(u), BAND * v * Math.sin(u / 2)];
    var x1 = V[0][0] * P[0] + V[0][1] * P[1] + V[0][2] * P[2];
    var d = V[1][0] * P[0] + V[1][1] * P[1] + V[1][2] * P[2];
    var z1 = V[2][0] * P[0] + V[2][1] * P[1] + V[2][2] * P[2];
    var S = Math.min(sc.W, sc.H) / (2 * (1 + BAND) + 0.3);
    return { sx: sc.W / 2 + S * x1, sy: sc.H / 2 - S * z1, d: d, x: x1, y: d, z: z1 };
  }

  /* Whether the front of the strip faces the viewer, from the corner a
     and its neighbours along (b) and across (c) the map. */
  function frontShows(a, b, c) {
    var ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
    var ny = uz * vx - ux * vz;
    return { front: ny < 0, face: Math.abs(ny) / (Math.hypot(uy * vz - uz * vy, ny, ux * vy - uy * vx) || 1) };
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

  /* The piece of the strip a mark at m, y lies on, as column and row of
     the pieces, taking a mark past either end back onto the strip. */
  function pieceAt(m, y) {
    if (m >= LEFT + WIDTH) { m -= WIDTH; y = 12 - y; }
    if (m < LEFT) { m += WIDTH; y = 12 - y; }
    return { i: Math.min(NU - 1, Math.floor((m - LEFT) / WIDTH * NU)), j: Math.max(0, Math.min(NV - 1, Math.floor(y / 12 * NV))) };
  }
  /* Whether a piece is the mark's own piece or touches it, across the join
     too, where the rows come back upside down. */
  function nextTo(it, at) {
    var di = Math.abs(it.i - at.i);
    if (di <= 2 && Math.abs(it.j - at.j) <= 1) { return true; }
    return NU - di <= 2 && Math.abs(it.j - (NV - 1 - at.j)) <= 1;
  }

  /* How a mark on the strip at m, y shows: 'hidden' behind another part of
     the strip, 'front' on the side facing the viewer, or 'back', seen
     through the paper. The mark's own piece and those next to it never
     hide it, however steeply they are seen. */
  function seen(m, y, p, pieces, sc) {
    var at = pieceAt(m, y);
    if (pieces.some(function (it) { return it.d < p.d - 0.02 && !nextTo(it, at) && inside(it.pts, p.sx, p.sy); })) {
      return 'hidden';
    }
    return frontShows(point(m, y, sc), point(m + 0.01, y, sc), point(m, y + 0.02, sc)).front ? 'front' : 'back';
  }

  /* The one-note steps from each spot, up and down to the right, as on the
     map's lattice. */
  var LINKS = [];
  SPOTS.forEach(function (s) {
    [1, -1].forEach(function (dy) {
      if (s.y + dy >= 0 && s.y + dy <= 12) { LINKS.push([s, { m: s.m + 0.5, y: s.y + dy }]); }
    });
  });

  function drawStrip(sc) {
    if (!sc.W) { return; }
    var cx = sc.cx, small = sc !== main;
    cx.clearRect(0, 0, sc.W, sc.H);
    var pieces = [], i, j, grid = [];
    for (i = 0; i <= NU; i++) {
      grid.push([]);
      for (j = 0; j <= NV; j++) { grid[i].push(point(LEFT + WIDTH * i / NU, 12 * j / NV, sc)); }
    }
    for (i = 0; i < NU; i++) {
      for (j = 0; j < NV; j++) {
        var a = grid[i][j], b = grid[i + 1][j], c = grid[i + 1][j + 1], d = grid[i][j + 1];
        var f = frontShows(a, b, d);
        pieces.push({ i: i, j: j, d: (a.d + b.d + c.d + d.d) / 4, pts: [a, b, c, d], front: f.front, face: f.face,
                      edge: j === 0 ? [a, b] : j === NV - 1 ? [d, c] : null });
      }
    }
    pieces.sort(function (p, q) { return q.d - p.d; });
    pieces.forEach(function (it) {
      var light = 0.6 + 0.28 * it.face - 0.1 * Math.max(0, Math.min(1, (it.d + 1.5) / 3));
      var col = it.front ? 'hsl(0, 0%, ' + Math.round(Shade(68 + 26 * light, 58 + 22 * light)) + '%)'
                         : 'hsl(0, 0%, ' + Math.round(26 + 26 * light) + '%)';
      cx.fillStyle = col;
      cx.strokeStyle = col;
      cx.lineWidth = 1;
      cx.beginPath();
      cx.moveTo(it.pts[0].sx, it.pts[0].sy);
      for (var k = 1; k < 4; k++) { cx.lineTo(it.pts[k].sx, it.pts[k].sy); }
      cx.closePath();
      cx.fill();
      cx.stroke();
      if (it.edge) {
        cx.strokeStyle = '#555555';
        cx.lineWidth = small ? 2 : 3;
        cx.beginPath();
        cx.moveTo(it.edge[0].sx, it.edge[0].sy);
        cx.lineTo(it.edge[1].sx, it.edge[1].sy);
        cx.stroke();
      }
    });

    // the lattice of one-note steps, faint
    if (!small) {
      cx.lineWidth = 1;
      LINKS.forEach(function (ln) {
        var p0 = point(ln[0].m, ln[0].y, sc), p1 = point(ln[1].m, ln[1].y, sc);
        var mm = (ln[0].m + ln[1].m) / 2, my = (ln[0].y + ln[1].y) / 2, pm = point(mm, my, sc);
        var how = seen(mm, my, pm, pieces, sc);
        if (how === 'hidden') { return; }
        cx.strokeStyle = how === 'front' ? '#000000' : '#ffffff';
        cx.globalAlpha = how === 'front' ? 0.2 : 0.25;
        cx.beginPath();
        cx.moveTo(p0.sx, p0.sy);
        cx.lineTo(p1.sx, p1.sy);
        cx.stroke();
      });
      cx.globalAlpha = 1;
    }

    // the spots, then the line of chords played, then the chord playing
    sc.spots = [];
    SPOTS.forEach(function (s) {
      var p = point(s.m, s.y, sc);
      sc.spots.push({ p: p, s: s, how: seen(s.m, s.y, p, pieces, sc) });
    });
    sc.spots.forEach(function (it) {
      if (it.how === 'hidden' || same(it.s, chord)) { return; }
      cx.globalAlpha = it.how === 'front' ? 1 : 0.8;
      splitDot(cx, it.p.sx, it.p.sy, (it.how === 'front' ? 5 : 4) * (small ? 0.6 : 1), notesOf(it.s));
    });
    cx.globalAlpha = 1;
    drawTrail3d(pieces, sc);
    sc.spots.forEach(function (it) {
      if (!same(it.s, chord)) { return; }
      cx.globalAlpha = it.how === 'hidden' ? 0.35 : 1;
      cx.beginPath();
      cx.arc(it.p.sx, it.p.sy, small ? 5.5 : 8, 0, 2 * Math.PI);
      cx.lineWidth = small ? 2.5 : 3;
      var ink = '#111111';
      cx.strokeStyle = ink;
      cx.stroke();
      // the arrow, pointing a little way along the track
      var to = nextOnTrack();
      if (to) {
        var seg = joins(chord, to.c, to.route)[0], a0 = seg[0], b0 = seg[1];
        var q = point(a0.m + (b0.m - a0.m) * 0.2, a0.y + (b0.y - a0.y) * 0.2, sc);
        var dx = q.sx - it.p.sx, dy = q.sy - it.p.sy, len = Math.hypot(dx, dy);
        if (len > 0.5) {
          cx.fillStyle = ink;
          pointer(cx, it.p.sx, it.p.sy, dx / len, dy / len, small ? 5 : 8);
        }
      }
      cx.globalAlpha = 1;
      if (small) { return; }
      var n = notesOf(it.s);
      var label = it.s.y === 0 ? noteName(n.lo) : noteName(n.lo) + ' ' + noteName(n.hi);
      cx.font = '700 13px system-ui, sans-serif';
      cx.textAlign = 'left';
      cx.textBaseline = 'middle';
      var w = cx.measureText(label).width + 10;
      var lx = Math.min(sc.W - w - 2, it.p.sx + 13), ly = it.p.sy - 14;
      cx.fillStyle = Shade('rgba(255,255,255,0.9)', 'rgba(30,33,41,0.92)');
      cx.fillRect(lx, ly - 10, w, 20);
      cx.fillStyle = Shade('#2a1a40', '#e6d9fe');
      cx.fillText(label, lx + 5, ly);
    });
  }

  /* The track along the strip's surface, in runs that are all on the
     front, all on the back or hidden; it is dark all the way round. */
  function drawTrail3d(pieces, sc) {
    var cx = sc.cx, runs = [], run = null, small = sc !== main;
    for (var i = 1; i < track.length; i++) {
      // in the joined strip a step over the join is one piece, a to b past the end
      [joins(track[i - 1], track[i], routes[i])[0]].forEach(function (seg) {
        var a = seg[0], b = seg[1], prev = point(a.m, a.y, sc), leap = !!leaps[i];
        run = null;
        for (var k = 1; k <= 8; k++) {
          var m = a.m + (b.m - a.m) * k / 8, y = a.y + (b.y - a.y) * k / 8, p = point(m, y, sc);
          var mid = { sx: (prev.sx + p.sx) / 2, sy: (prev.sy + p.sy) / 2, d: (prev.d + p.d) / 2 };
          var how = seen(m, y, mid, pieces, sc);
          if (!run || run.how !== how) { run = { how: how, leap: leap, pts: [prev] }; runs.push(run); }
          run.pts.push(p);
          prev = p;
        }
      });
    }
    cx.lineCap = 'round';
    cx.lineJoin = 'round';
    cx.lineWidth = small ? 2 : 3;
    runs.forEach(function (r) {
      if (r.how === 'hidden') { return; }
      cx.strokeStyle = '#111111';
      cx.globalAlpha = 0.8;
      cx.setLineDash(r.leap ? (small ? [4, 4] : [6, 6]) : []);
      cx.beginPath();
      cx.moveTo(r.pts[0].sx, r.pts[0].sy);
      for (var k = 1; k < r.pts.length; k++) { cx.lineTo(r.pts[k].sx, r.pts[k].sy); }
      cx.stroke();
    });
    cx.setLineDash([]);
    cx.globalAlpha = 1;
  }

  function drawStill() { fixed.forEach(drawStrip); }

  var turning = null;
  twist.addEventListener('pointerdown', function (e) {
    turning = { x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: false };
    try { twist.setPointerCapture(e.pointerId); } catch (err) { /* not offered */ }
  });
  twist.addEventListener('pointermove', function (e) {
    if (!turning) { return; }
    if (Math.abs(e.clientX - turning.x) > 4 || Math.abs(e.clientY - turning.y) > 4) { turning.moved = true; }
    // sideways turns it about the screen's up, up and down tips it toward you
    var dx = e.clientX - turning.lastX, dy = e.clientY - turning.lastY;
    main.view = times(turnX(dy * 0.012), times(turnZ(dx * 0.012), main.view));
    turning.lastX = e.clientX;
    turning.lastY = e.clientY;
  });
  twist.addEventListener('pointerup', function (e) {
    if (turning && !turning.moved) {
      // a tap: the nearest spot that can be seen, if one is close
      var box = twist.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
      var best = null, bestScore = Infinity;
      main.spots.forEach(function (it) {
        if (it.how === 'hidden') { return; }
        var dist = Math.hypot(it.p.sx - x, it.p.sy - y), score = dist + (it.how === 'back' ? 10 : 0);
        if (dist < 22 && score < bestScore) { bestScore = score; best = it.s; }
      });
      if (best) { if (walking) { stopWalk(); } choose(best); }
    }
    turning = null;
  });
  twist.addEventListener('pointercancel', function () { turning = null; });

  var last = 0;
  function frame(now) {
    // turning by itself is about the strip's own middle, however it is tipped
    if (settings.spin === 'on' && !turning) { main.view = times(main.view, turnZ(Math.min(50, now - last || 16) * 0.00025)); }
    last = now;
    drawStrip(main);
    requestAnimationFrame(frame);
  }

  /* ---------- Controls ---------- */

  /* An arrow takes one step that way, or while walking turns the walk
     that way. */
  root.querySelector('.mb-pad').addEventListener('click', function (e) {
    var b = e.target.closest('[data-dir]');
    if (!b) { return; }
    settings.dir = view(chord).flip ? UPSIDE[b.dataset.dir] : b.dataset.dir;
    save();
    showDir();
    if (walking) { retrack(); } else { walkStep(); }
  });
  /* Where the slid map shows a chord upside down, each way of stepping
     looks like its mirror: apart is together, top note is bottom note. */
  var UPSIDE = { r: 'r', l: 'l', u: 'd', d: 'u', ur: 'dr', dr: 'ur', ul: 'dl', dl: 'ul' };
  function showDir() {
    var shownDir = view(chord).flip ? UPSIDE[settings.dir] : settings.dir;
    root.querySelectorAll('[data-dir]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.dir === shownDir));
    });
    root.querySelector('.mb-dir-name').textContent = DIRS[shownDir].name;
  }
  walkButton.addEventListener('click', function () { if (walking) { stopWalk(); } else { startWalk(); } });

  function showSettings() {
    if (!options) { return; }
    ['names', 'spin'].forEach(function (key) {
      options.querySelectorAll('[data-' + key + ']').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset[key] === settings[key]));
      });
    });
  }
  if (options) {
    options.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) { return; }
      var key = ['names', 'spin'].filter(function (k) { return b.dataset[k]; })[0];
      if (!key) { return; }
      settings[key] = b.dataset[key];
      save();
      showSettings();
      drawFlat();
    });
  }

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) { return; }
    if (walking) { stopWalk(); }
    stopTune();
  });
  window.addEventListener('resize', function () { sizeFlat(); sizeTwist(); drawFlat(); drawStill(); });

  sizeFlat();
  sizeTwist();
  showChord();
  showWalk();
  showDir();
  showSettings();
  showTune();
  track = trackFrom(chord, settings.dir);
  drawFlat();
  drawStill();
  requestAnimationFrame(frame);
})();
