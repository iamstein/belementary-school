/* Transcribe: listens to a song, through the microphone or from a song
   file, and shows its key, its chords and its melody as they are heard.

   All of it happens in the browser, and nothing is recorded or sent.

   - The key: how much of each of the twelve notes has sounded over the
     last twenty seconds or so (a chroma), compared with the pattern each
     major and minor key makes (the Krumhansl-Kessler profiles).
   - The chord: the notes sounding over the last third of a second, from
     G2 to C6, compared with the shape of each chord, a chord of the key
     a little preferred.
   - The melody: on One voice, the pitch the tuner finds (tools/tuner.js),
     which is right when one voice or instrument plays; on Whole song,
     the strongest run of harmonics between E3 and E6, which follows the
     loudest tune, usually the singer, through the band.

   The pure parts are exported for testing. */
(function () {
  'use strict';

  var NAMES_SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  var NAMES_FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
  var STEPS = ['1', '♭2', '2', '♭3', '3', '4', '♯4', '5', '♭6', '6', '♭7', '7'];
  var SOLFA = ['do', 'ra', 're', 'me', 'mi', 'fa', 'fi', 'sol', 'le', 'la', 'te', 'ti'];
  /* The bells' colours, C to B, as in the games. */
  var COLORS = ['#e0352b', '#e8622a', '#f08c25', '#f5b51f', '#f2d91c', '#8cc63f',
                '#3fae5a', '#1fa39a', '#2b7fc4', '#6c4fb5', '#a24bb0', '#e0679f'];

  /* Dark writing on the light bells (yellow, light green, orange), white
     on the rest. */
  function inkOn(hex) {
    var v = [1, 3, 5].map(function (i) {
      var c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] > 0.3 ? '#1b2a40' : '#ffffff';
  }

  function pc(m) { return ((Math.round(m) % 12) + 12) % 12; }
  function midiOf(f) { return 69 + 12 * Math.log(f / 440) / Math.LN2; }
  function freqOf(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  /* ---------- Keys ---------- */

  var MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
  var MINOR = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
  var MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11], MINOR_SCALE = [0, 2, 3, 5, 7, 8, 10];

  function correlate(a, b) {
    var ma = 0, mb = 0, i;
    for (i = 0; i < 12; i++) { ma += a[i]; mb += b[i]; }
    ma /= 12; mb /= 12;
    var n = 0, da = 0, db = 0;
    for (i = 0; i < 12; i++) {
      n += (a[i] - ma) * (b[i] - mb);
      da += (a[i] - ma) * (a[i] - ma);
      db += (b[i] - mb) * (b[i] - mb);
    }
    return da && db ? n / Math.sqrt(da * db) : 0;
  }

  /* The key whose profile best matches the chroma: { tonic, minor, score,
     margin }, the margin being how far ahead of the next best it is. */
  function findKey(chroma) {
    var all = [];
    for (var t = 0; t < 12; t++) {
      var rotM = [], rotm = [];
      for (var i = 0; i < 12; i++) { rotM.push(MAJOR[(i - t + 12) % 12]); rotm.push(MINOR[(i - t + 12) % 12]); }
      all.push({ tonic: t, minor: false, score: correlate(chroma, rotM) });
      all.push({ tonic: t, minor: true, score: correlate(chroma, rotm) });
    }
    all.sort(function (a, b) { return b.score - a.score; });
    var best = all[0];
    best.margin = best.score - all[1].score;
    return best;
  }

  /* Keys written with flats: F, B♭, E♭, A♭ and D♭ major, and D, G, C, F,
     B♭ and E♭ minor. */
  function usesFlats(key) {
    if (!key) { return false; }
    return key.minor ? [2, 7, 0, 5, 10, 3].indexOf(key.tonic) >= 0 : [5, 10, 3, 8, 1].indexOf(key.tonic) >= 0;
  }
  function noteName(p, key) { return (usesFlats(key) ? NAMES_FLAT : NAMES_SHARP)[pc(p)]; }
  function keyName(key) {
    return key ? noteName(key.tonic, key) + (key.minor ? ' minor' : ' major') : '';
  }
  function scaleOf(key) {
    return (key.minor ? MINOR_SCALE : MAJOR_SCALE).map(function (s) { return (s + key.tonic) % 12; });
  }

  /* ---------- Chords ---------- */

  var KINDS = [
    { kind: '', tones: [0, 4, 7], seventh: false },
    { kind: 'm', tones: [0, 3, 7], seventh: false },
    { kind: '7', tones: [0, 4, 7, 10], seventh: true },
    { kind: 'm7', tones: [0, 3, 7, 10], seventh: true },
    { kind: 'maj7', tones: [0, 4, 7, 11], seventh: true },
    { kind: 'dim', tones: [0, 3, 6], seventh: true }
  ];

  /* The chord that best matches the chroma: { root, kind, score }, or
     null when nothing matches well. With sevenths false, only major and
     minor chords are tried. A chord made of the key's notes scores a
     little more, and its home chord a little more again. */
  function findChord(chroma, key, sevenths) {
    var len = 0, i;
    for (i = 0; i < 12; i++) { len += chroma[i] * chroma[i]; }
    if (!len) { return null; }
    len = Math.sqrt(len);
    var scale = key ? scaleOf(key) : null, best = null;
    for (var r = 0; r < 12; r++) {
      KINDS.forEach(function (k) {
        if (k.seventh && !sevenths) { return; }
        var s = 0;
        k.tones.forEach(function (t) { s += chroma[(r + t) % 12]; });
        s /= len * Math.sqrt(k.tones.length);
        if (k.tones.length === 4) { s *= 0.97; }
        if (scale && k.tones.every(function (t) { return scale.indexOf((r + t) % 12) >= 0; })) {
          s *= r === key.tonic ? 1.08 : 1.05;
        }
        if (!best || s > best.score) { best = { root: r, kind: k.kind, score: s }; }
      });
    }
    return best && best.score > 0.62 ? best : null;
  }
  function chordName(c, key) { return c ? noteName(c.root, key) + c.kind : ''; }

  /* ---------- From a spectrum ---------- */

  /* An AnalyserNode's spectrum, in decibels, as amplitudes. */
  function amplitudes(db) {
    var a = new Float32Array(db.length);
    for (var i = 0; i < db.length; i++) { a[i] = db[i] > -140 ? Math.pow(10, db[i] / 20) : 0; }
    return a;
  }
  /* Each bin's average over the half bins either side of it. */
  function localMean(a, half) {
    var sum = new Float64Array(a.length + 1), out = new Float32Array(a.length);
    for (var i = 0; i < a.length; i++) { sum[i + 1] = sum[i] + a[i]; }
    for (i = 0; i < a.length; i++) {
      var lo = Math.max(0, i - half), hi = Math.min(a.length, i + half + 1);
      out[i] = (sum[hi] - sum[lo]) / (hi - lo);
    }
    return out;
  }

  /* The chroma of a spectrum from loHz to hiHz: each peak that stands well
     above its neighbours adds to its note, at its pitch found between the
     bins. Returns { chroma, level, top }: level the peaks' sum, and top
     the loudest bin in decibels. */
  function chromaOf(db, sampleRate, loHz, hiHz) {
    var a = amplitudes(db), bin = sampleRate / 2 / db.length;
    var mean = localMean(a, 24), chroma = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], level = 0, top = -200;
    var lo = Math.max(2, Math.floor(loHz / bin)), hi = Math.min(a.length - 2, Math.ceil(hiHz / bin));
    for (var i = lo; i <= hi; i++) {
      if (db[i] > top) { top = db[i]; }
      if (a[i] <= a[i - 1] || a[i] < a[i + 1] || a[i] < 2.5 * mean[i]) { continue; }
      var l = db[i - 1], c = db[i], r = db[i + 1];
      var d = (l - 2 * c + r) ? 0.5 * (l - r) / (l - 2 * c + r) : 0;
      var m = midiOf((i + Math.max(-0.5, Math.min(0.5, d))) * bin);
      if (Math.abs(m - Math.round(m)) > 0.35) { continue; }
      var w = Math.log(a[i] / mean[i]) * Math.sqrt(a[i]);
      chroma[pc(m)] += w;
      level += w;
    }
    return { chroma: chroma, level: level, top: top };
  }

  /* The melody's pitch in a whole song: for each pitch from loMidi to
     hiMidi, in tenths of a half step, the sum of its first five
     harmonics, each counting 0.7 of the one before; the strongest wins.
     Tried on test songs with the tune above the chords and among them,
     this got every note in the right octave, where eight harmonics with
     softened amplitudes often took a chord or bass note an octave below
     the tune. Returns { m, strength }, strength how far it stands
     above the average pitch, or null in silence. */
  function predominant(db, sampleRate, loMidi, hiMidi) {
    var a = amplitudes(db), bin = sampleRate / 2 / db.length, n = a.length;
    var best = null, total = 0, count = 0;
    for (var m = loMidi; m <= hiMidi + 1e-9; m += 0.1) {
      var f = freqOf(m), s = 0, w = 1;
      for (var h = 1; h <= 5; h++) {
        var k = Math.round(h * f / bin);
        if (k >= n - 1) { break; }
        s += w * Math.max(a[k - 1], a[k], a[k + 1]);
        w *= 0.7;
      }
      total += s;
      count++;
      if (!best || s > best.s) { best = { m: m, s: s }; }
    }
    if (!best || !total) { return null; }
    return { m: best.m, strength: best.s / (total / count) };
  }

  /* ---------- Notes from pitch readings ---------- */

  /* Adds a reading { t, m }, m null for no pitch, to the notes being
     found: state is { notes, cur, away }, notes a list of { m, t0, t1 }
     with m a whole MIDI number. A note is kept once it has lasted a tenth
     of a second, and one stray reading does not end it. */
  function addReading(state, r) {
    var cur = state.cur;
    if (r.m === null) {
      if (cur && r.t - cur.t1 > 0.15) { close(state); }
      return;
    }
    if (cur && Math.abs(r.m - cur.sum / cur.n) <= 0.6 && r.t - cur.t1 <= 0.15) {
      cur.t1 = r.t;
      cur.sum += r.m;
      cur.n++;
      state.away = 0;
      return;
    }
    if (cur && r.t - cur.t1 <= 0.15 && state.away < 1) { state.away++; return; }
    close(state);
    state.cur = { t0: r.t, t1: r.t, sum: r.m, n: 1 };
    state.away = 0;
  }
  function close(state) {
    var cur = state.cur;
    state.cur = null;
    if (cur && cur.t1 - cur.t0 >= 0.1) {
      state.notes.push({ m: Math.round(cur.sum / cur.n), t0: cur.t0, t1: cur.t1 });
    }
  }

  /* Follows the chords: given each new chord found (or null) at time t,
     ten times a second, keeps the list of chords { root, kind, t0, t1,
     open }. A new chord, or silence, takes over only after winning three
     times running, a third of a second. */
  function sameChord(a, b) {
    return a === null && b === null || !!(a && b && a.root === b.root && a.kind === b.kind);
  }
  function followChord(h, chord, t) {
    var last = h.chords[h.chords.length - 1];
    var current = last && last.open ? last : null;
    if (current && sameChord(current, chord)) { current.t1 = t; h.pendingN = 0; return; }
    if (!current && chord === null) { h.pendingN = 0; return; }
    if (h.pendingN && sameChord(h.pending, chord)) { h.pendingN++; }
    else { h.pending = chord; h.pendingN = 1; }
    if (current) { current.t1 = t; }
    if (h.pendingN >= 3) {
      var at = t - 0.2;
      if (current) { current.open = false; current.t1 = at; }
      if (chord) { h.chords.push({ root: chord.root, kind: chord.kind, t0: at, t1: t, open: true }); }
      h.pendingN = 0;
    }
  }

  var api = { findKey: findKey, findChord: findChord, chordName: chordName, keyName: keyName,
    noteName: noteName, chromaOf: chromaOf, predominant: predominant, addReading: addReading,
    close: close, followChord: followChord, midiOf: midiOf, freqOf: freqOf };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; }
  if (typeof document === 'undefined') { return; }
  window.Transcribe = api;

  /* ---------- The page ---------- */

  var root = document.getElementById('tr-tool');
  var opts = document.getElementById('tr-options');
  if (!root || !opts || !window.PhoneAudio || !window.TunerPitch || !window.VoiceMic) { return; }

  var q = function (s) { return root.querySelector(s); };
  var el = {
    key: q('.tr-key'), chord: q('.tr-chord'), roll: q('.tr-roll'), listen: q('.tr-listen'),
    file: q('.tr-file'), fileBtn: q('.tr-file-btn'), clear: q('.tr-clear'), status: q('.tr-status'),
    back: q('.tr-back'), chords: q('.tr-chords')
  };

  var settings = { melody: 'song', names: 'letters', sevenths: 'off' };
  var STORE = 'transcribe-1';
  (function () {
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { saved = {}; }
    if (saved.melody === 'voice' || saved.melody === 'song') { settings.melody = saved.melody; }
    if (['letters', 'steps', 'solfa'].indexOf(saved.names) >= 0) { settings.names = saved.names; }
    if (saved.sevenths === 'on' || saved.sevenths === 'off') { settings.sevenths = saved.sevenths; }
  })();
  function save() { try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch (e) { /* private mode */ } }

  function say(t) { el.status.textContent = t; }

  /* What has been heard, timed in seconds from the start. */
  var heard = null;
  function fresh() {
    heard = {
      t0: performance.now() / 1000, end: 0,
      reads: [],                 // the melody's pitch readings { t, m }
      melody: { notes: [], cur: null, away: 0 },
      chords: [], pending: null, pendingN: 0,
      keyChroma: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], keyTime: 0,
      chordChroma: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      key: null, last3: []
    };
  }
  fresh();

  /* The sound being listened to: { ctx, node, file (the buffer source of
     a song file, or null for the microphone), an, frame, lastChroma }. */
  var run = null;

  function analysers(ctx) {
    var mk = function (size) {
      var x = ctx.createAnalyser();
      x.fftSize = size;
      x.smoothingTimeConstant = 0;
      return x;
    };
    return { time: mk(2048), mel: mk(8192), chord: mk(16384) };
  }

  function start(ctx, node, file) {
    stop(true);
    var an = analysers(ctx);
    node.connect(an.time);
    node.connect(an.mel);
    node.connect(an.chord);
    /* After a stop, the new sound carries on from where the picture ends. */
    heard.t0 = performance.now() / 1000 - heard.end;
    run = {
      ctx: ctx, node: node, file: file, an: an, frame: 0, lastChroma: 0,
      timeBuf: new Float32Array(2048), melBuf: new Float32Array(4096), chordBuf: new Float32Array(8192)
    };
    view = null;
    drawButtons();
    drawBack();
    run.frame = requestAnimationFrame(tick);
  }

  function stop(quiet) {
    if (!run) { return; }
    cancelAnimationFrame(run.frame);
    try { run.node.disconnect(run.an.time); run.node.disconnect(run.an.mel); run.node.disconnect(run.an.chord); } catch (e) { /* gone */ }
    if (run.file) {
      try { run.file.onended = null; run.file.stop(); } catch (e) { /* stopped */ }
    }
    close(heard.melody);
    var last = heard.chords[heard.chords.length - 1];
    if (last) { last.open = false; }
    run = null;
    if (!quiet) { window.VoiceMic.close(); }
    drawButtons();
    drawBack();
    paint();
  }

  /* Each frame, the melody's pitch; ten times a second, the chroma for
     the chord and the key. */
  function tick() {
    if (!run) { return; }
    var r = run, now = performance.now() / 1000, t = now - heard.t0;
    heard.end = t;
    var m = null;
    if (settings.melody === 'voice') {
      r.an.time.getFloatTimeDomainData(r.timeBuf);
      var p = window.TunerPitch.analyse(r.timeBuf, r.ctx.sampleRate, 70, 1400);
      if (p && p.clarity >= 0.8) { m = midiOf(p.freq); }
    } else {
      r.an.mel.getFloatFrequencyData(r.melBuf);
      var s = predominant(r.melBuf, r.ctx.sampleRate, 52, 88);
      if (s && s.strength > 2.2 && loudEnough(r.melBuf)) { m = s.m; }
    }
    /* The middle of the last three readings, so a stray one is dropped. */
    heard.last3.push(m);
    if (heard.last3.length > 3) { heard.last3.shift(); }
    var vals = heard.last3.filter(function (x) { return x !== null; }).sort(function (a, b) { return a - b; });
    var mm = m !== null && vals.length >= 2 ? vals[Math.floor(vals.length / 2)] : null;
    heard.reads.push({ t: t, m: mm });
    addReading(heard.melody, { t: t, m: mm });

    if (now - r.lastChroma >= 0.1) {
      r.lastChroma = now;
      r.an.chord.getFloatFrequencyData(r.chordBuf);
      listenChord(chromaOf(r.chordBuf, r.ctx.sampleRate, 98, 1050), t);
    }
    paint();
    r.frame = requestAnimationFrame(tick);
  }

  function loudEnough(db) {
    var top = -200;
    for (var i = 8; i < db.length / 4; i++) { if (db[i] > top) { top = db[i]; } }
    return top > -75;
  }

  function listenChord(c, t) {
    var h = heard, i;
    var quiet = c.top < -72 || c.level < 0.02;
    for (i = 0; i < 12; i++) {
      h.chordChroma[i] = 0.65 * h.chordChroma[i] + 0.35 * c.chroma[i];
      if (!quiet) { h.keyChroma[i] = 0.996 * h.keyChroma[i] + c.chroma[i]; }
    }
    if (!quiet) { h.keyTime += 0.1; }
    /* The key shows after four seconds of sound, and changes only when
       another key is clearly ahead. */
    if (h.keyTime >= 4) {
      var k = findKey(h.keyChroma);
      if (!h.key || (k.tonic !== h.key.tonic || k.minor !== h.key.minor) && k.margin > 0.04) { h.key = k; }
    }
    followChord(h, quiet ? null : findChord(h.chordChroma, h.key, settings.sevenths === 'on'), t);
  }

  /* ---------- The picture ---------- */

  var WINDOW = 12;   // seconds across the picture
  var view = null;   // when stopped, the time at the picture's right edge

  /* A note's name on the picture; rows is true for the labels down the
     side, which give the octave as well with letters, as in E4. */
  function label(m, rows) {
    var key = heard.key;
    if (settings.names === 'letters' || !key) { return noteName(m, key) + (rows ? Math.floor(Math.round(m) / 12) - 1 : ''); }
    var d = (pc(m) - key.tonic + 12) % 12;
    return settings.names === 'steps' ? STEPS[d] : SOLFA[d];
  }

  function paint() {
    var cv = el.roll, dpr = window.devicePixelRatio || 1;
    var w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) { return; }
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    var g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    var right = view === null ? Math.max(heard.end, WINDOW) : view, left = right - WINDOW;
    var LABEL = 40, STRIP = 34, top = 6, bottom = h - STRIP - 6;
    var x = function (t) { return LABEL + (t - left) / WINDOW * (w - LABEL - 4); };

    /* The rows: the notes around those on screen, at least an octave and
       a bit. */
    var bars = heard.melody.notes.filter(function (n) { return n.t1 >= left && n.t0 <= right; });
    var cur = heard.melody.cur;
    if (cur && cur.t1 - cur.t0 >= 0.1) { bars.push({ m: Math.round(cur.sum / cur.n), t0: cur.t0, t1: cur.t1 }); }
    var lo = 57, hi = 72;
    if (bars.length) {
      lo = Math.min.apply(null, bars.map(function (n) { return n.m; })) - 2;
      hi = Math.max.apply(null, bars.map(function (n) { return n.m; })) + 2;
    }
    while (hi - lo < 14) { lo--; hi++; }
    var rowH = (bottom - top) / (hi - lo + 1);
    var y = function (m) { return bottom - (m - lo + 0.5) * rowH; };
    var key = heard.key, scale = key ? scaleOf(key) : null;
    g.font = '12px system-ui, sans-serif';
    g.textBaseline = 'middle';
    for (var m = lo; m <= hi; m++) {
      var inKey = !scale || scale.indexOf(pc(m)) >= 0;
      g.fillStyle = !inKey ? '#ffffff' : key && pc(m) === key.tonic ? '#eaf0fb' : '#f6f8fb';
      g.fillRect(LABEL, y(m) - rowH / 2, w - LABEL, rowH);
      if (inKey && rowH >= 9) {
        g.fillStyle = '#4b5563';
        g.fillText(label(m, true), 4, y(m));
      }
    }
    g.strokeStyle = '#e5e7eb';
    g.lineWidth = 1;
    for (var s = Math.max(0, Math.ceil(left)); s <= right; s++) {
      g.beginPath(); g.moveTo(x(s) + 0.5, top); g.lineTo(x(s) + 0.5, bottom); g.stroke();
    }

    /* The pitch heard, as a faint trace, and the notes found, as bars in
       the bells' colours. */
    g.fillStyle = 'rgba(55, 65, 81, 0.35)';
    heard.reads.forEach(function (r) {
      if (r.m === null || r.t < left || r.t > right || r.m < lo - 0.5 || r.m > hi + 0.5) { return; }
      g.fillRect(x(r.t) - 1, y(r.m) - 1, 2, 2);
    });
    bars.forEach(function (n) {
      var x0 = Math.max(LABEL, x(n.t0)), x1 = x(n.t1), bh = Math.max(6, rowH * 0.8);
      g.fillStyle = COLORS[pc(n.m)];
      roundRect(g, x0, y(n.m) - bh / 2, Math.max(4, x1 - x0), bh, 3);
      g.fill();
      var name = label(n.m);
      if (x1 - x0 > g.measureText(name).width + 8 && bh >= 12) {
        g.fillStyle = inkOn(COLORS[pc(n.m)]);
        g.fillText(name, x0 + 4, y(n.m));
      }
    });

    /* The chords, along the bottom. */
    g.font = '600 14px system-ui, sans-serif';
    heard.chords.forEach(function (c) {
      if (c.t1 < left || c.t0 > right) { return; }
      var x0 = Math.max(LABEL, x(c.t0)), x1 = Math.min(w - 2, x(c.t1));
      if (x1 - x0 < 3) { return; }
      g.fillStyle = '#eef2f7';
      roundRect(g, x0 + 1, h - STRIP, x1 - x0 - 2, STRIP - 4, 5);
      g.fill();
      g.fillStyle = COLORS[c.root];
      g.fillRect(x0 + 1, h - STRIP, 4, STRIP - 4);
      var name = chordName(c, key);
      if (x1 - x0 > g.measureText(name).width + 14) {
        g.fillStyle = '#1b2a40';
        g.fillText(name, x0 + 9, h - STRIP / 2 - 2);
      }
    });

    drawNow();
  }

  function roundRect(g, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  /* The key and the chord in large letters, and the chords so far in a
     line, each change once. */
  function drawNow() {
    var key = heard.key;
    var k = key ? keyName(key) : (run ? 'Listening…' : '–');
    if (el.key.textContent !== k) { el.key.textContent = k; }
    var last = heard.chords[heard.chords.length - 1];
    var chord = last && last.open && run ? last : null;
    var c = chord ? chordName(chord, key) : '–';
    if (el.chord.textContent !== c) { el.chord.textContent = c; }
    el.chord.style.borderColor = chord ? COLORS[chord.root] : '';
    var names = [], prev = '';
    heard.chords.forEach(function (ch) {
      if (ch.t1 - ch.t0 < 0.5) { return; }
      var n = chordName(ch, key);
      if (n !== prev) { names.push(n); prev = n; }
    });
    var text = names.length ? 'Chords so far: ' + names.slice(-24).join('  ·  ') : '';
    if (el.chords.textContent !== text) { el.chords.textContent = text; }
  }

  function drawButtons() {
    var mic = run && !run.file, song = run && run.file;
    el.listen.textContent = mic ? '■ Stop' : '🎤 Listen';
    el.listen.setAttribute('aria-pressed', String(!!mic));
    el.fileBtn.textContent = song ? '■ Stop the song' : '🎵 Play a song file';
  }

  /* When stopped, a slider goes back through what was heard. */
  function drawBack() {
    var can = !run && heard.end > WINDOW;
    el.back.hidden = !can;
    if (can) {
      el.back.min = String(WINDOW);
      el.back.max = String(heard.end);
      el.back.step = '0.1';
      el.back.value = String(view === null ? heard.end : view);
    }
  }

  /* ---------- Controls ---------- */

  el.listen.addEventListener('click', function () {
    if (run && !run.file) { stop(); say('Stopped. Slide along under the picture to look back.'); return; }
    var ctx = window.PhoneAudio.context();
    if (!ctx) { say('This browser has no sound engine.'); return; }
    stop(true);
    say('Getting the microphone ready…');
    window.VoiceMic.open(ctx).then(function () {
      var node = window.VoiceMic.source();
      if (!node) { say('No microphone was found.'); return; }
      start(ctx, node, null);
      say(settings.melody === 'voice' ? 'Listening for one voice or instrument.'
        : 'Listening. Hold the phone near the music.');
    }, function (err) {
      say(err && (err.name === 'NotAllowedError' || err.name === 'SecurityError')
        ? 'The microphone is blocked. Allow it for this site in the browser\'s settings, then press Listen again.'
        : 'No microphone was found.');
    });
  });

  el.fileBtn.addEventListener('click', function () {
    if (run && run.file) { stop(true); say('The song is stopped.'); return; }
    window.PhoneAudio.context();   // made inside the tap, for an iPhone
    el.file.click();
  });

  el.file.addEventListener('change', function () {
    var f = el.file.files[0];
    el.file.value = '';
    if (f) { playFile(f.name, f.arrayBuffer()); }
  });

  /* Plays a song file aloud and listens to it straight from the file as
     it plays, with no microphone. */
  function playFile(name, bytes) {
    var ctx = window.PhoneAudio.context();
    if (!ctx) { say('This browser has no sound engine.'); return Promise.resolve(); }
    say('Opening ' + name + '…');
    return Promise.resolve(bytes).then(function (data) {
      return new Promise(function (ok, bad) { ctx.decodeAudioData(data, ok, bad); });
    }).then(function (buf) {
      window.VoiceMic.close();
      clear();
      var src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      start(ctx, src, src);
      src.onended = function () {
        if (run && run.file === src) { stop(true); say('The song has ended. Slide along under the picture to look back.'); }
      };
      src.start();
      say('Playing ' + name + '.');
    }, function () {
      say('That file could not be opened as a song. Try an MP3, M4A or WAV file.');
    });
  }
  api.playFile = playFile;
  api.heard = function () { return heard; };   // for testing

  function clear() {
    if (run) { stop(true); }
    fresh();
    view = null;
    drawBack();
    paint();
  }

  el.clear.addEventListener('click', function () {
    clear();
    window.VoiceMic.close();
    say('Cleared.');
  });

  el.back.addEventListener('input', function () {
    view = Number(el.back.value);
    if (view >= heard.end - 0.05) { view = null; }
    paint();
  });

  function drawSettings() {
    opts.querySelectorAll('button').forEach(function (b) {
      var d = b.dataset, on = false;
      if (d.melody) { on = d.melody === settings.melody; }
      else if (d.names) { on = d.names === settings.names; }
      else if (d.sevenths) { on = d.sevenths === settings.sevenths; }
      b.setAttribute('aria-pressed', String(on));
    });
  }
  opts.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) { return; }
    var d = b.dataset;
    if (d.melody) { settings.melody = d.melody; }
    else if (d.names) { settings.names = d.names; }
    else if (d.sevenths) { settings.sevenths = d.sevenths; }
    else { return; }
    save();
    drawSettings();
    paint();
  });

  /* A phone pauses the sound engine when the page is hidden. */
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && run) { stop(); say('Stopped while the page was hidden.'); }
  });
  window.addEventListener('pagehide', function () { stop(); });
  var resizeTimer = 0;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(paint, 100);
  });

  drawSettings();
  drawButtons();
  drawBack();
  paint();
  say('Press Listen and hold the phone near the music, or play a song file.');
})();
