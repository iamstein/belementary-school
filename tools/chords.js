/* Why Chords Sound Good: two notes held together, the lower one fixed and
   the upper one moved by step buttons or a slider, from the same note up
   to an octave above. A chart lines up both notes' harmonics, joins the
   pairs that match in gold and the pairs that clash in red, and a curve
   shows how rough every step of the octave sounds.

   Roughness follows Plomp and Levelt (1965), in the form Sethares (1993)
   gives: two pure tones close in pitch beat, and the beating sounds
   roughest when they are about a quarter of a "critical band" apart, a
   few semitones low down and less higher up. Two notes with harmonics are
   as rough as all their harmonics' pairs added up. The sound uses the same
   harmonics as the model, so what you hear is what the chart counts. */
(function () {
  'use strict';

  var HARMONICS = 8;
  var COLORS = ['#e0352b', '#e8622a', '#f08c25', '#f5b51f', '#f2d91c', '#8cc63f',
                '#3fae5a', '#1fa39a', '#2b7fc4', '#6c4fb5', '#a24bb0', '#e0679f'];
  var NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  var STEPS = ['Unison', 'Half step', 'Whole step', 'Minor third', 'Major third', 'Fourth', 'Tritone',
               'Fifth', 'Minor sixth', 'Major sixth', 'Minor seventh', 'Major seventh', 'Octave'];
  /* The pure steps: the whole-number ratios the piano's steps are close to. */
  var PURE = [[1, 1], [16, 15], [9, 8], [6, 5], [5, 4], [4, 3], [45, 32], [3, 2], [8, 5], [5, 3], [16, 9], [15, 8], [2, 1]];

  /* A note's partials: its harmonics, each a little quieter than the one
     below, or only the first, for a pure sine tone. */
  function partials(f, kind) {
    var out = [];
    for (var n = 1; n <= (kind === 'sine' ? 1 : HARMONICS); n++) { out.push({ f: n * f, a: Math.pow(0.88, n - 1), n: n }); }
    return out;
  }

  /* How rough two pure tones sound together (Sethares 1993). */
  function pairRough(f1, a1, f2, a2) {
    var lo = Math.min(f1, f2), d = Math.abs(f2 - f1);
    var s = 0.24 / (0.0207 * lo + 18.96);
    return Math.min(a1, a2) * (Math.exp(-3.51 * s * d) - Math.exp(-5.75 * s * d));
  }

  /* How rough two notes sound together: every pair across the two notes.
     A note's own harmonics are not counted, since they are there whatever
     the other note does. */
  function roughness(fLow, fHigh, kind) {
    var a = partials(fLow, kind), b = partials(fHigh, kind), r = 0;
    a.forEach(function (p) { b.forEach(function (q) { r += pairRough(p.f, p.a, q.f, q.a); }); });
    return r;
  }

  /* The ratio for a step on the piano, in half steps, or pure. */
  function ratioOf(semis, tuning) {
    if (tuning === 'pure' && Math.abs(semis - Math.round(semis)) < 1e-9) {
      var p = PURE[Math.round(semis)];
      return p[0] / p[1];
    }
    return Math.pow(2, semis / 12);
  }

  /* The pairs of harmonics worth showing: matched, when they are within
     about a sixth of a half step of each other, so they are aiming at the
     same place and beat, if at all, as fast as they are apart; or
     clashing, when they are rough. */
  function pairs(fLow, fHigh, kind, top) {
    var a = partials(fLow, kind), b = partials(fHigh, kind), out = [];
    a.forEach(function (p) {
      b.forEach(function (q) {
        if (p.f > top || q.f > top) { return; }
        var d = Math.abs(p.f - q.f), r = pairRough(p.f, p.a, q.f, q.a);
        if (d / Math.min(p.f, q.f) < 0.009) { out.push({ low: p, high: q, beat: d, kind: 'match' }); }
        else if (r > 0.06) { out.push({ low: p, high: q, beat: d, kind: 'clash', rough: r }); }
      });
    });
    return out;
  }

  function noteOf(f) {
    var m = 69 + 12 * Math.log(f / 440) / Math.LN2, near = Math.round(m);
    return { name: NAMES[((near % 12) + 12) % 12], octave: Math.floor(near / 12) - 1, color: COLORS[((near % 12) + 12) % 12], cents: Math.round((m - near) * 100) };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { partials: partials, roughness: roughness, ratioOf: ratioOf, pairs: pairs, pairRough: pairRough };
  }
  if (typeof document === 'undefined') { return; }

  var root = document.getElementById('ch-tool');
  if (!root) { return; }
  var options = document.getElementById('ch-options');
  var stepsBox = root.querySelector('.ch-steps');
  var slider = root.querySelector('.ch-slider');
  var label = root.querySelector('.ch-label');
  var playButton = root.querySelector('.ch-play');
  var chart = root.querySelector('.ch-chart');
  var meter = root.querySelector('.ch-meter span');
  var status = root.querySelector('.ch-status');
  // the curve's box is further down the page, so it is looked up once the page has loaded
  var curveBox = null;

  var STORE = 'chords-1';
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { saved = {}; }
  var settings = {
    tuning: saved.tuning === 'pure' ? 'pure' : 'piano',
    kind: saved.kind === 'sine' ? 'sine' : 'full',
    low: saved.low === 48 ? 48 : 60
  };
  function save() { try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch (e) { /* private mode */ } }

  var semis = 7;   // the upper note, in half steps above the lower
  function fLow() { return 440 * Math.pow(2, (settings.low - 69) / 12); }
  function fHigh() { return fLow() * ratioOf(semis, settings.tuning); }

  /* ---------- Sound ---------- */

  var audio = null, voices = null, playing = false;
  function getAudio() {
    var ctx = window.PhoneAudio && window.PhoneAudio.context();
    if (!ctx) { return null; }
    if (!audio || audio.ctx !== ctx) {
      var comp = ctx.createDynamicsCompressor(), master = ctx.createGain();
      master.gain.value = 0.9;
      master.connect(comp);
      comp.connect(ctx.destination);
      audio = { ctx: ctx, out: master };
      voices = null;
    }
    return audio;
  }
  function wave(a) {
    var n = settings.kind === 'sine' ? 1 : HARMONICS, real = new Float32Array(n + 1), imag = new Float32Array(n + 1);
    for (var k = 1; k <= n; k++) { imag[k] = Math.pow(0.88, k - 1); }
    return a.ctx.createPeriodicWave(real, imag);
  }
  function start() {
    var a = getAudio();
    if (!a) { return; }
    var go = function () {
      stopSound();
      var t = a.ctx.currentTime, w = wave(a);
      voices = [fLow(), fHigh()].map(function (f) {
        var o = a.ctx.createOscillator(), g = a.ctx.createGain();
        o.setPeriodicWave(w);
        o.frequency.value = f;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.12, t + 0.05);
        o.connect(g);
        g.connect(a.out);
        o.start(t);
        return { osc: o, gain: g };
      });
      playing = true;
      showPlay();
    };
    if (a.ctx.state === 'running') { go(); return; }
    var resumed = a.ctx.resume();
    if (resumed && resumed.then) { resumed.then(go, go); } else { go(); }
  }
  function stopSound() {
    if (voices && audio) {
      var t = audio.ctx.currentTime;
      voices.forEach(function (v) {
        v.gain.gain.cancelScheduledValues(t);
        v.gain.gain.setTargetAtTime(0, t, 0.05);
        try { v.osc.stop(t + 0.4); } catch (e) { /* already stopped */ }
      });
    }
    voices = null;
    playing = false;
    showPlay();
  }
  function follow() {
    if (!voices || !audio) { return; }
    var t = audio.ctx.currentTime;
    voices[0].osc.frequency.setTargetAtTime(fLow(), t, 0.02);
    voices[1].osc.frequency.setTargetAtTime(fHigh(), t, 0.02);
  }
  function showPlay() {
    playButton.textContent = playing ? '■ Stop' : '▶ Play';
    playButton.setAttribute('aria-pressed', String(playing));
  }

  /* ---------- Drawing ---------- */

  function ink(hex) {
    var v = [1, 3, 5].map(function (i) {
      var c = parseInt(hex.substr(i, 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    var l = 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    return 1.05 / (l + 0.05) >= (l + 0.05) / 0.0625 ? '#fff' : '#2a1a0e';
  }
  function chip(f) {
    var h = noteOf(f);
    return '<span class="hv-chip" style="background:' + h.color + ';color:' + ink(h.color) + '">' + h.name + '<sub>' + h.octave + '</sub></span>';
  }

  function buildSteps() {
    stepsBox.innerHTML = STEPS.map(function (name, s) {
      var c = COLORS[s % 12];
      return '<button type="button" data-semis="' + s + '" style="--ch:' + c + '">' + name + '</button>';
    }).join('');
  }

  /* Both notes' harmonics on one line of frequencies: the lower note's
     along the top, the upper note's along the bottom, with each dot in
     the colour of its note. Gold joins the pairs that match, red zigzags
     the pairs that clash. */
  function drawChart() {
    var f = fLow(), g = fHigh(), top = f * (HARMONICS + 0.4);
    var left = 70, right = 585, y1 = 46, y2 = 156, Wd = right - left;
    var xOf = function (hz) { return left + Wd * hz / top; };
    var out = '';
    for (var n = 1; n <= HARMONICS; n++) {
      out += '<line x1="' + xOf(n * f) + '" y1="22" x2="' + xOf(n * f) + '" y2="182" stroke="#e7d8c2" stroke-width="1"/>';
      out += '<text x="' + xOf(n * f) + '" y="200" text-anchor="middle" font-size="13" fill="#6b4a2b">' + n + '</text>';
    }
    out += '<text x="' + ((left + right) / 2) + '" y="218" text-anchor="middle" font-size="13" fill="#6b4a2b">times the lower note\'s frequency</text>';
    var found = pairs(f, g, settings.kind, top);
    found.forEach(function (p) {
      var xa = xOf(p.low.f), xb = xOf(p.high.f);
      if (p.kind === 'match') {
        out += '<line x1="' + xa + '" y1="' + y1 + '" x2="' + xb + '" y2="' + y2 + '" stroke="#f5b301" stroke-width="6" stroke-linecap="round" opacity="0.85"/>';
      } else {
        var path = 'M' + xa + ' ' + y1, steps = 10;
        for (var i = 1; i <= steps; i++) {
          var u = i / steps, x = xa + (xb - xa) * u + (i < steps ? (i % 2 ? 6 : -6) : 0), y = y1 + (y2 - y1) * u;
          path += ' L' + x.toFixed(1) + ' ' + y.toFixed(1);
        }
        out += '<path d="' + path + '" fill="none" stroke="#d1342b" stroke-width="' + (1.5 + 10 * Math.min(0.3, p.rough)).toFixed(1) + '" stroke-linejoin="round" opacity="0.8"/>';
      }
    });
    [[f, y1], [g, y2]].forEach(function (row) {
      partials(row[0], settings.kind).forEach(function (p) {
        if (p.f > top) { return; }
        var h = noteOf(p.f);
        out += '<circle cx="' + xOf(p.f).toFixed(1) + '" cy="' + row[1] + '" r="' + (5 + 6 * p.a).toFixed(1) + '" fill="' + h.color + '" stroke="#3b2314" stroke-width="1"><title>' +
          h.name + h.octave + ', ' + Math.round(p.f) + ' vibrations a second</title></circle>';
      });
    });
    var lowNote = noteOf(f), highNote = noteOf(g);
    out += '<text x="8" y="' + (y1 + 5) + '" font-size="15" font-weight="800" fill="#3b2314">' + lowNote.name + lowNote.octave + '</text>';
    out += '<text x="8" y="' + (y2 + 5) + '" font-size="15" font-weight="800" fill="#3b2314">' + highNote.name + highNote.octave + '</text>';
    chart.innerHTML = '<svg viewBox="0 0 600 226" role="img" aria-label="The two notes\' harmonics, matched pairs joined in gold and clashing pairs in red">' + out + '</svg>';
    return found;
  }

  /* The roughness of every step from the same note to an octave, as a
     curve, with the dips named. */
  var curve = [], curveMax = 1;
  function buildCurve() {
    curve = [];
    for (var s = 0; s <= 12.5001; s += 0.02) { curve.push([s, roughness(fLow(), fLow() * Math.pow(2, s / 12), settings.kind)]); }
    curveMax = Math.max.apply(null, curve.map(function (c) { return c[1]; }));
  }
  function drawCurve() {
    if (!curveBox) { return; }
    var left = 30, right = 585, base = 170, roof = 20;
    var xOf = function (s) { return left + (right - left) * s / 12.5; };
    var yOf = function (r) { return base - (base - roof) * r / curveMax; };
    var out = '<line x1="' + left + '" y1="' + base + '" x2="' + right + '" y2="' + base + '" stroke="#6b4a2b" stroke-width="2"/>';
    for (var s = 0; s <= 12; s++) {
      out += '<line x1="' + xOf(s) + '" y1="' + base + '" x2="' + xOf(s) + '" y2="' + (base + 5) + '" stroke="#6b4a2b"/>';
      out += '<text x="' + xOf(s) + '" y="' + (base + 19) + '" text-anchor="middle" font-size="12" fill="#6b4a2b">' + s + '</text>';
    }
    out += '<text x="' + ((left + right) / 2) + '" y="' + (base + 38) + '" text-anchor="middle" font-size="13" fill="#6b4a2b">half steps above the lower note</text>';
    var d = curve.map(function (c, i) { return (i ? 'L' : 'M') + xOf(c[0]).toFixed(1) + ' ' + yOf(c[1]).toFixed(1); }).join(' ');
    out += '<path d="' + d + ' L' + xOf(12.5) + ' ' + base + ' L' + xOf(0) + ' ' + base + ' Z" fill="#d1342b" opacity="0.12"/>';
    out += '<path d="' + d + '" fill="none" stroke="#d1342b" stroke-width="2.5"/>';
    // each label sits above its dip, the two thirds at different heights so they do not overlap
    [[3, 'minor third', 34], [4, 'major third', 12], [5, 'fourth', 12], [7, 'fifth', 12], [9, 'sixth', 12], [12, 'octave', 12]].forEach(function (m) {
      // over the dip itself, which is at the pure ratio, a little off the piano's step
      var at = 12 * Math.log(ratioOf(m[0], 'pure')) / Math.LN2;
      var r = roughness(fLow(), fLow() * Math.pow(2, at / 12), settings.kind);
      var y = Math.max(roof + 10, yOf(r) - m[2]);
      out += '<text x="' + xOf(at).toFixed(1) + '" y="' + y.toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700" fill="' + COLORS[m[0] % 12] + '" stroke="#fdf3e3" stroke-width="3" paint-order="stroke">' + m[1] + '</text>';
    });
    var now = roughness(fLow(), fHigh(), settings.kind);
    out += '<line x1="' + xOf(semis) + '" y1="' + roof + '" x2="' + xOf(semis) + '" y2="' + base + '" stroke="#3b2314" stroke-width="1.5" stroke-dasharray="4 3"/>';
    out += '<circle cx="' + xOf(semis) + '" cy="' + yOf(now) + '" r="7" fill="#3b2314"/>';
    out += '<text x="' + left + '" y="' + (roof - 4) + '" font-size="12" fill="#6b4a2b">rougher ↑</text>';
    curveBox.innerHTML = '<svg viewBox="0 0 600 216" role="img" aria-label="How rough each step of the octave sounds, with dips at the smooth steps">' + out + '</svg>';
  }

  function stepName(s) {
    var near = Math.round(s);
    if (Math.abs(s - near) < 0.005) { return STEPS[near]; }
    var lo = Math.floor(s);
    return 'between ' + (lo === 0 ? 'the same note' : 'a ' + STEPS[lo].toLowerCase()) + ' and a ' + STEPS[lo + 1].toLowerCase();
  }

  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  function draw() {
    var found = drawChart();
    drawCurve();
    var r = roughness(fLow(), fHigh(), settings.kind);
    meter.style.width = (100 * Math.min(1, r / curveMax)).toFixed(1) + '%';
    var whole = Math.abs(semis - Math.round(semis)) < 0.005;
    label.innerHTML = chip(fLow()) + ' and ' + chip(fHigh()) + ' <span>' + (whole ? STEPS[Math.round(semis)] : stepName(semis)) +
      (whole ? '' : ', ' + semis.toFixed(2) + ' half steps') + '</span>';
    var matched = found.filter(function (p) { return p.kind === 'match'; });
    var clashes = found.filter(function (p) { return p.kind === 'clash'; });
    var text;
    if (semis < 0.005 || (whole && Math.round(semis) === 12)) {
      text = whole && semis < 0.005 ? 'The same note twice: every harmonic matches.' : 'Every harmonic of the upper note matches one of the lower note\'s.';
    } else {
      text = plural(matched.length, 'pair matches', 'pairs match') + ', ' + plural(clashes.length, 'pair clashes', 'pairs clash') + '.';
      var slow = matched.filter(function (p) { return p.beat >= 0.25; }).sort(function (a, b) { return a.low.f - b.low.f; })[0];
      if (slow) {
        text += ' The gold pairs are a little off on a piano, so they beat ' + (slow.beat < 4 ? 'slowly, ' : '') + 'about ' +
          (slow.beat < 1.5 ? 'once' : Math.round(slow.beat) + ' times') + ' a second.';
      }
    }
    status.textContent = text;
    root.querySelectorAll('.ch-steps button').forEach(function (b) {
      b.setAttribute('aria-pressed', String(whole && Number(b.dataset.semis) === Math.round(semis)));
    });
    slider.value = String(semis);
  }

  /* ---------- Controls ---------- */

  function setSemis(s, sound) {
    semis = Math.max(0, Math.min(12, s));
    draw();
    follow();
    if (sound && !playing) { start(); }
  }

  stepsBox.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (b) { setSemis(Number(b.dataset.semis), true); }
  });
  slider.addEventListener('input', function () {
    // within six hundredths of a whole step, it snaps onto it
    var v = Number(slider.value), near = Math.round(v);
    setSemis(Math.abs(v - near) < 0.06 ? near : v, false);
  });
  playButton.addEventListener('click', function () { if (playing) { stopSound(); } else { start(); } });
  function hookCurve() {
    curveBox = document.getElementById('ch-curve');
    if (!curveBox) { return; }
    curveBox.addEventListener('click', function (e) {
      var box = curveBox.querySelector('svg').getBoundingClientRect();
      var x = (e.clientX - box.left) / box.width * 600, s = (x - 30) / (555) * 12.5, near = Math.round(s);
      setSemis(Math.abs(s - near) < 0.15 ? near : Math.round(s * 100) / 100, true);
    });
  }
  document.addEventListener('keydown', function (e) {
    if (/^(INPUT|TEXTAREA|BUTTON|SELECT)$/.test(e.target.tagName)) { return; }
    if (e.code === 'Space' && !e.repeat) { e.preventDefault(); if (playing) { stopSound(); } else { start(); } }
  });

  function showSettings() {
    if (!options) { return; }
    ['tuning', 'kind', 'low'].forEach(function (key) {
      options.querySelectorAll('[data-' + key + ']').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset[key] === String(settings[key])));
      });
    });
  }
  if (options) {
    options.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) { return; }
      var key = ['tuning', 'kind', 'low'].filter(function (k) { return b.dataset[k]; })[0];
      if (!key) { return; }
      settings[key] = key === 'low' ? Number(b.dataset.low) : b.dataset[key];
      save();
      showSettings();
      buildCurve();
      draw();
      if (key === 'kind' && playing) { start(); } else { follow(); }
    });
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) { voices = null; playing = false; showPlay(); } });

  buildSteps();
  buildCurve();
  showSettings();
  showPlay();
  draw();
  var ready = function () { hookCurve(); drawCurve(); };
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', ready); } else { ready(); }
})();
