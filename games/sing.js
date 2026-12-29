/* Sing: the game plays a note or a short phrase, and the singer sings it
   back, or sings along with it. The microphone's pitch is drawn over bars
   for the notes as it is sung, and afterwards each note is scored: how
   much of it was in tune, how long the voice took to get there, how far
   off it was on average, and how much it wobbled.

   The pitch is found with the tuner's method (tools/tuner.js, which this
   page loads). The sound from the microphone is read in the browser and
   goes nowhere else. */
(function () {
  'use strict';

  var NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  /* The bell colours, by note, as in Bells. */
  var COLORS = ['#e0352b', '#e8622a', '#f08c25', '#f5b51f', '#f2d91c', '#8cc63f',
                '#3fae5a', '#1fa39a', '#2b7fc4', '#6c4fb5', '#a24bb0', '#e0679f'];

  function nameOf(m) { return NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1); }
  function nameHtml(m) {
    return NAMES[((m % 12) + 12) % 12] + '<sub>' + (Math.floor(m / 12) - 1) + '</sub>';
  }

  /* ---------- Phrases ---------- */

  /* A phrase is built in scale degrees of a major scale, 0 for the key
     note, then placed in a key that fits the singer's range. */
  var MAJOR = [0, 2, 4, 5, 7, 9, 11];
  function semis(d) {
    var o = Math.floor(d / 7);
    return 12 * o + MAJOR[d - 7 * o];
  }

  /* The rungs each kind of phrase climbs: every note of the scale for
     Steps, and the notes of the key chord for Arpeggio (1, 3, 5, 8, 10,
     12, 15 and on). */
  var LADDERS = {
    steps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    arpeggio: [0, 2, 4, 7, 9, 11, 14, 16, 18]
  };

  /* The shapes a phrase of n notes can take on a ladder, as rung numbers:
     up, down, up and back, and down and back. Up and back for 5 notes is
     rungs 0 1 2 1 0. */
  function shapes(n) {
    var up = [], i;
    for (i = 0; i < n; i++) { up.push(i); }
    var out = [up, up.slice().reverse()];
    if (n >= 3) {
      var k = Math.ceil((n - 1) / 2), ub = [];
      for (i = 0; i <= k; i++) { ub.push(i); }
      for (i = k - 1; ub.length < n; i--) { ub.push(i); }
      out.push(ub, ub.map(function (r) { return k - r; }));
    }
    return out;
  }

  function pick(list, rnd) { return list[Math.floor(rnd() * list.length)]; }

  /* A phrase's notes as half steps from its key note. */
  function phraseShape(kind, n, rnd) {
    var d = [], i;
    if (kind === 'steps' || kind === 'arpeggio') {
      var ladder = LADDERS[kind];
      return pick(shapes(n), rnd).map(function (r) { return semis(ladder[r]); });
    }
    if (kind === 'leaps') {
      /* Each note a third to an octave from the one before, all within
         the octave above the key note. */
      d.push(Math.floor(rnd() * 8));
      for (i = 1; i < n; i++) {
        var choices = [];
        for (var x = 0; x <= 7; x++) { if (Math.abs(x - d[i - 1]) >= 2) { choices.push(x); } }
        d.push(pick(choices, rnd));
      }
      return d.map(semis);
    }
    /* Any notes: a little tune that moves mostly by step, now and then
       leaps, stays between the fifth below the key note and the octave
       above it, and ends on the key note. */
    d.push(pick([0, 2, 4], rnd));
    for (i = 1; i < n; i++) {
      var last = d[i - 1], next;
      do {
        var size = rnd() < 0.65 ? 1 : 2 + Math.floor(rnd() * 3);
        next = last + (rnd() < 0.5 ? size : -size);
      } while (next < -3 || next > 7);
      d.push(next);
    }
    if (n >= 3) {
      var prev = d[n - 2];
      d[n - 1] = Math.abs(prev) <= Math.abs(prev - 7) ? 0 : 7;
      if (d[n - 1] === prev) { d[n - 1] = prev === 0 ? 2 : 4; }
    }
    return d.map(semis);
  }

  /* A phrase: o.kind, o.notes (how many), o.low and o.high (the range, as
     MIDI numbers), o.avoid (the last phrase's notes, not to repeat).
     Returns { midis, fits }. One note is any of the twelve, not only the
     notes of a scale. */
  function makePhrase(o, rnd) {
    rnd = rnd || Math.random;
    var tries = 0, best = null;
    while (tries++ < 20) {
      var rel = o.notes === 1 ? [0] : phraseShape(o.kind, o.notes, rnd);
      var lo = Math.min.apply(null, rel), hi = Math.max.apply(null, rel);
      var first = o.low - lo, lastRoot = o.high - hi;
      var root, fits = first <= lastRoot;
      if (fits) {
        root = first + Math.floor(rnd() * (lastRoot - first + 1));
      } else {
        root = Math.round((o.low + o.high) / 2 - (lo + hi) / 2);
      }
      var midis = rel.map(function (r) { return root + r; });
      var cand = { midis: midis, fits: fits, span: hi - lo };
      if (!best || (fits && !best.fits) || (!fits && !best.fits && cand.span < best.span)) { best = cand; }
      if (fits && !(o.avoid && o.avoid.join() === midis.join())) { return cand; }
    }
    return best;
  }

  /* The timing of a phrase: every note held for `hold` beats, and the
     last note for at least two. */
  function timePhrase(midis, beat, hold) {
    var t = 0;
    hold = hold || 1;
    var notes = midis.map(function (m, i) {
      var len = i === midis.length - 1 ? Math.max(2, hold) : hold;
      var n = { m: m, t0: t * beat, t1: (t + len) * beat };
      t += len;
      return n;
    });
    return { notes: notes, dur: t * beat, beats: t };
  }

  /* ---------- Scoring ---------- */

  /* The voice is looked at every 20 milliseconds along each note. */
  var GRID = 0.02, HOLD = 5;

  /* reads is a list of { t, m }, a time in seconds from the start of the
     phrase and a pitch as a MIDI number, sorted by time. The reading
     nearest t, within 40 milliseconds, or null. */
  function readAt(reads, t) {
    var lo = 0, hi = reads.length - 1;
    if (hi < 0) { return null; }
    while (lo < hi) {
      var mid = (lo + hi) >> 1;
      if (reads[mid].t < t) { lo = mid + 1; } else { hi = mid; }
    }
    var best = null, gap = 0.04;
    for (var i = Math.max(0, lo - 1); i <= Math.min(reads.length - 1, lo); i++) {
      var g = Math.abs(reads[i].t - t);
      if (g <= gap) { gap = g; best = reads[i].m; }
    }
    return best;
  }

  /* Each reading replaced by the middle one of it and its two neighbours,
     which removes a single stray reading, as when the detector jumps an
     octave for a moment. A reading with no neighbour within 60
     milliseconds is dropped. */
  function smooth(reads) {
    var out = [];
    for (var i = 0; i < reads.length; i++) {
      var r = reads[i];
      var a = i > 0 && r.t - reads[i - 1].t < 0.06 ? reads[i - 1] : null;
      var b = i < reads.length - 1 && reads[i + 1].t - r.t < 0.06 ? reads[i + 1] : null;
      if (!a && !b) { continue; }
      if (a && b) {
        var v = [a.m, r.m, b.m].sort(function (x, y) { return x - y; });
        out.push({ t: r.t, m: v[1] });
      } else {
        out.push(r);
      }
    }
    return out;
  }

  /* The voice along one note, in cents from it, every 20 milliseconds;
     null where nothing was heard. lag moves the note later. */
  function samplesOf(note, reads, lag) {
    var out = [];
    for (var t = note.t0 + lag + GRID / 2; t < note.t1 + lag; t += GRID) {
      var m = readAt(reads, t);
      out.push(m === null ? null : (m - note.m) * 100);
    }
    return out;
  }

  /* One note's results:
     points   the share of the note, out of 100, sung within tol cents;
     heard    the share of it in which a voice was heard;
     reach    seconds until the voice came within tol cents and stayed
              there for a tenth of a second, or null if it never did;
     mean     the average cents off once there (or over the last two
              thirds of the note if it never got there), above 0 high;
     wobble   how far the voice wandered about that average: the
              standard deviation, in cents;
     over     how far past the note the voice went on its way there, in
              cents, or 0. */
  function scoreNote(note, reads, tol, lag) {
    var s = samplesOf(note, reads, lag), n = s.length, i, j;
    var good = 0, heard = 0;
    for (i = 0; i < n; i++) {
      if (s[i] !== null) {
        heard++;
        if (Math.abs(s[i]) <= tol) { good++; }
      }
    }
    var reach = -1;
    for (i = 0; i + HOLD <= n && reach < 0; i++) {
      for (j = i; j < i + HOLD; j++) {
        if (s[j] === null || Math.abs(s[j]) > tol) { break; }
      }
      if (j === i + HOLD) { reach = i; }
    }
    var from = reach >= 0 ? reach : Math.floor(n / 3);
    var held = s.slice(from).filter(function (c) { return c !== null; });
    var mean = null, wobble = null;
    if (held.length) {
      mean = held.reduce(function (a, c) { return a + c; }, 0) / held.length;
      var v = held.reduce(function (a, c) { return a + (c - mean) * (c - mean); }, 0) / held.length;
      wobble = Math.sqrt(v);
    }
    /* Overshoot: coming from below, the highest the voice went above the
       note before it settled, and the other way about from above. */
    var over = 0;
    if (reach >= 0) {
      var start = null;
      for (i = 0; i < n && start === null; i++) { start = s[i]; }
      var end = Math.min(n, reach + 10);
      for (i = 0; i < end; i++) {
        if (s[i] === null || start === null) { continue; }
        var past = start < 0 ? s[i] : -s[i];
        if (Math.abs(start) > tol && past > over) { over = past; }
      }
    }
    return {
      m: note.m,
      points: n ? Math.round(100 * good / n) : 0,
      heard: n ? heard / n : 0,
      reach: reach >= 0 ? reach * GRID : null,
      mean: mean,
      wobble: wobble,
      over: over > tol ? over : 0,
      good: good,
      n: n
    };
  }

  /* A steady delay, from a tenth and a half of a second early to a third
     of a second late, is forgiven: the phrase is scored at whichever delay
     in that span puts the most of it in tune, and the delay is reported
     as timing. A phrase that stays on one note has no timing to find. */
  var LAG_MIN = -0.15, LAG_MAX = 0.35;
  function bestLag(notes, reads, tol) {
    var pitches = {};
    notes.forEach(function (n) { pitches[n.m] = true; });
    if (Object.keys(pitches).length < 2) { return 0; }
    var best = 0, bestGood = -1;
    for (var k = Math.round(LAG_MIN * 100); k <= Math.round(LAG_MAX * 100); k++) {
      var lag = k / 100, good = 0;
      notes.forEach(function (n) {
        samplesOf(n, reads, lag).forEach(function (c) { if (c !== null && Math.abs(c) <= tol) { good++; } });
      });
      if (good > bestGood || (good === bestGood && Math.abs(lag) < Math.abs(best))) {
        best = lag;
        bestGood = good;
      }
    }
    return best;
  }

  /* The whole phrase: each note's results, the timing, and the phrase's
     points, the average of its notes'. */
  function scorePhrase(notes, rawReads, tol) {
    var reads = smooth(rawReads);
    var lag = bestLag(notes, reads, tol);
    var per = notes.map(function (n) { return scoreNote(n, reads, tol, lag); });
    var points = Math.round(per.reduce(function (a, r) { return a + r.points; }, 0) / per.length);
    var heard = per.reduce(function (a, r) { return a + r.heard; }, 0) / per.length;
    return { notes: per, points: points, lag: lag, heard: heard, reads: reads };
  }

  /* Averages over many notes' results, leaving out what is missing. */
  function averages(list) {
    function avg(key, fn) {
      var v = list.map(function (r) { return r[key]; }).filter(function (x) { return x !== null && x !== undefined; });
      if (fn) { v = v.map(fn); }
      return v.length ? v.reduce(function (a, x) { return a + x; }, 0) / v.length : null;
    }
    return {
      points: avg('points'),
      mean: avg('mean'),
      off: avg('mean', Math.abs),
      wobble: avg('wobble'),
      reach: avg('reach'),
      reached: list.length ? list.filter(function (r) { return r.reach !== null; }).length / list.length : 0
    };
  }

  /* For Find my range: the pitch of a voice held steady for HOLD_FOR
     seconds up to now, within 0.4 of a semitone and with no gap of more
     than 0.15 s, as the middle of the readings; or null. reads are
     { t, m }, oldest first. */
  var HOLD_FOR = 1;
  function steadyPitch(reads, now) {
    var win = reads.filter(function (r) { return r.t >= now - HOLD_FOR; });
    if (win.length < 5 || win[0].t > now - HOLD_FOR + 0.15 || now - win[win.length - 1].t > 0.15) { return null; }
    for (var i = 1; i < win.length; i++) { if (win[i].t - win[i - 1].t > 0.15) { return null; } }
    var ms = win.map(function (r) { return r.m; }).sort(function (a, b) { return a - b; });
    var mid = ms[Math.floor(ms.length / 2)];
    for (i = 0; i < ms.length; i++) { if (Math.abs(ms[i] - mid) > 0.4) { return null; } }
    return mid;
  }

  var api = { makePhrase: makePhrase, phraseShape: phraseShape, shapes: shapes, timePhrase: timePhrase,
    scoreNote: scoreNote, scorePhrase: scorePhrase, smooth: smooth, bestLag: bestLag, averages: averages,
    semis: semis, steadyPitch: steadyPitch };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; }
  if (typeof document === 'undefined') { return; }

  /* ---------- The page ---------- */

  var root = document.getElementById('sg-game');
  var opts = document.getElementById('sg-options');
  if (!root || !opts || !window.MusicToys || !window.TunerPitch || !window.VoiceMic) { return; }
  var Pitch = window.TunerPitch;

  var PHRASES_PER_GAME = 10, PASS = 60;

  /* The star a first try earns, by its points: gold for 90 or more,
     silver for 75 or more, bronze for 60 or more. */
  var STARS = [
    { kind: 'gold', min: 90, name: 'gold' },
    { kind: 'silver', min: 75, name: 'silver' },
    { kind: 'bronze', min: 60, name: 'bronze' }
  ];
  function starFor(points) {
    for (var i = 0; i < STARS.length; i++) { if (points >= STARS[i].min) { return STARS[i]; } }
    return null;
  }

  /* The levels, each a kind of phrase, a number of notes, and how many
     beats each note is held to start with. */
  var LEVELS = [
    { kind: 'steps', notes: 1, hold: 4, name: 'one note' },
    { kind: 'steps', notes: 2, hold: 2, name: 'two notes, a step apart' },
    { kind: 'steps', notes: 3, hold: 2, name: 'three notes in steps' },
    { kind: 'arpeggio', notes: 3, hold: 2, name: 'three notes of a chord' },
    { kind: 'steps', notes: 5, hold: 1, name: 'five notes in steps' },
    { kind: 'arpeggio', notes: 5, hold: 1, name: 'five notes of a chord' },
    { kind: 'leaps', notes: 3, hold: 2, name: 'three notes with leaps' },
    { kind: 'tune', notes: 5, hold: 1, name: 'a little tune of five notes' }
  ];
  var KIND_NAMES = { steps: 'Steps', arpeggio: 'Arpeggio', leaps: 'Leaps', tune: 'Any notes' };

  var settings = { level: 1, kind: 'steps', notes: 1, low: 43, high: 64, mode: 'echo', sound: 'piano',
    tempo: 70, hold: 4, intro: 'phrase', auto: 'on', clicks: 'in', show: 'bars', tol: 50, octave: 'any' };

  /* The settings are kept on this device, and each saved one is used only
     if it is still one of the choices. */
  var STORE = 'sing-1';
  (function () {
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { saved = {}; }
    var has = function (attr, v) { return v !== undefined && !!opts.querySelector('[data-' + attr + '="' + v + '"]'); };
    var option = function (cls, v) { return v !== undefined && !!opts.querySelector('.' + cls + ' option[value="' + v + '"]'); };
    ['kind', 'mode', 'intro', 'auto', 'sound', 'clicks', 'show', 'tol', 'octave'].forEach(function (k) {
      if (has(k, saved[k])) { settings[k] = isNaN(Number(saved[k])) ? saved[k] : Number(saved[k]); }
    });
    if (saved.level === 0 || has('level', saved.level)) { settings.level = Number(saved.level); }
    if (option('sg-notes', saved.notes)) { settings.notes = Number(saved.notes); }
    if (option('sg-tempo', saved.tempo)) { settings.tempo = Number(saved.tempo); }
    if (option('sg-hold', saved.hold)) { settings.hold = Number(saved.hold); }
    /* C4 to C5 was the range to start with until 2026-12-18; a range
       saved as that gives way to the new one, G2 to E4. */
    var oldDefault = saved.low === 60 && saved.high === 72;
    var inRange = function (m) { return typeof m === 'number' && m >= 36 && m <= 84 && m === Math.round(m); };
    if (!oldDefault && inRange(saved.low) && inRange(saved.high) && saved.high >= saved.low) {
      settings.low = Number(saved.low);
      settings.high = Number(saved.high);
    }
  })();
  function save() { try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch (e) { /* private mode */ } }

  var q = function (sel) { return root.querySelector(sel); };
  var el = {
    stars: q('.sg-stars'),
    count: q('.sg-count'),
    level: q('.sg-level'),
    cue: q('.sg-cue'),
    beats: q('.sg-beats'),
    needleBox: q('.sg-needle-box'),
    gauge: q('.sg-gauge'),
    note: q('.sg-note'),
    chart: q('.sg-chart'),
    roll: q('.sg-roll'),
    sing: q('.sg-sing'),
    hear: q('.sg-hear'),
    next: q('.sg-next'),
    back: q('.sg-back'),
    status: q('.sg-status'),
    result: q('.sg-result'),
    again: q('.sg-new')
  };

  var game = null;     // { at, phrases: [...], marks: [...], done }
  var run = null;      // the attempt or playback under way

  function say(html) { el.status.innerHTML = html; }

  /* ---------- Sound ---------- */

  var hum = { ctx: null, wave: null };

  /* A soft, steady tone that holds as long as the note does, for singing
     along. */
  function humNote(a, m, t0, t1) {
    var ctx = a.ctx;
    if (hum.ctx !== ctx) {
      var real = new Float32Array(6), imag = new Float32Array(6);
      imag[1] = 1; imag[2] = 0.35; imag[3] = 0.15; imag[4] = 0.06; imag[5] = 0.03;
      hum.wave = ctx.createPeriodicWave(real, imag);
      hum.ctx = ctx;
    }
    var osc = ctx.createOscillator(), g = ctx.createGain();
    osc.setPeriodicWave(hum.wave);
    osc.frequency.value = Pitch.freqOf(m);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(0.3, t0 + 0.04);
    g.gain.setValueAtTime(0.3, t1 - 0.06);
    g.gain.linearRampToValueAtTime(0, t1);
    osc.connect(g);
    g.connect(a.out);
    osc.start(t0);
    osc.stop(t1 + 0.05);
    return { osc: osc, gain: g };
  }

  /* A click with no note in it: a burst of noise a fiftieth of a second
     long, brighter and louder on the first beat of a bar, so it counts
     the beat without giving a pitch to sing. */
  var noise = { ctx: null, buf: null };
  function click(a, t, accent) {
    var ctx = a.ctx;
    if (noise.ctx !== ctx) {
      var n = Math.round(ctx.sampleRate * 0.03);
      noise.buf = ctx.createBuffer(1, n, ctx.sampleRate);
      var d = noise.buf.getChannelData(0);
      for (var i = 0; i < n; i++) { d[i] = Math.random() * 2 - 1; }
      noise.ctx = ctx;
    }
    var src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noise.buf;
    f.type = 'bandpass';
    f.frequency.value = accent ? 4200 : 2800;
    f.Q.value = 0.9;
    g.gain.setValueAtTime(accent ? 1.1 : 0.7, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.02);
    src.connect(f);
    f.connect(g);
    g.connect(a.out);
    src.start(t);
    src.stop(t + 0.03);
    return { osc: src, gain: g };
  }

  /* Plays the phrase from time `at` on the engine's clock. Returns the
     voices, so Stop can silence them. */
  function playPhrase(a, timed, at, cut) {
    var voices = [];
    timed.notes.forEach(function (n, i) {
      /* cut ends the last note that many seconds early. */
      var t1 = n.t1 - (cut && i === timed.notes.length - 1 ? cut : 0);
      if (settings.sound === 'tone') {
        voices.push({ hum: humNote(a, n.m, at + n.t0, at + t1 - 0.02) });
      } else {
        var v = window.MusicToys.play(settings.sound, n.m, at + n.t0);
        window.MusicToys.stop(v, at + t1 - 0.03, 0.12);
        voices.push({ toy: v });
      }
    });
    return voices;
  }

  function silence(voices) {
    var a = window.MusicToys.audio();
    voices.forEach(function (v) {
      if (v.toy) { window.MusicToys.stop(v.toy); }
      var s = v.hum || v.click;
      if (s && a) {
        try {
          s.gain.gain.cancelScheduledValues(a.ctx.currentTime);
          s.gain.gain.setTargetAtTime(0, a.ctx.currentTime, 0.02);
          s.osc.stop(a.ctx.currentTime + 0.1);
        } catch (e) { /* already stopped */ }
      }
    });
  }

  /* ---------- The microphone ---------- */

  /* From voice-mic.js, shared with Pitch Slider. */
  var Mic = window.VoiceMic;
  var openMic = Mic.open, closeMic = Mic.close, hearNow = Mic.hear, delay = Mic.delay;

  /* ---------- The needle ---------- */

  /* A dial from 100 cents low to 100 cents high, a tick every 25 cents,
     and a green band for in tune. */
  var CX = 150, CY = 160, R = 125, DEG = 0.6;
  function point(cents, r) {
    var a = cents * DEG * Math.PI / 180;
    return (CX + r * Math.sin(a)).toFixed(1) + ' ' + (CY - r * Math.cos(a)).toFixed(1);
  }
  function arc(from, to, r) {
    return 'M' + point(from, r) + ' A' + r + ' ' + r + ' 0 0 1 ' + point(to, r);
  }
  function drawGauge() {
    var ticks = '';
    for (var c = -100; c <= 100; c += 25) {
      ticks += '<path d="M' + point(c, R - 14) + ' L' + point(c, R + (c % 100 ? 0 : 6)) + '" class="sg-tick"/>';
    }
    el.gauge.innerHTML =
      '<path d="' + arc(-100, 100, R) + '" class="sg-arc"/>' +
      '<path d="' + arc(-settings.tol, settings.tol, R) + '" class="sg-band"/>' + ticks +
      '<text x="' + point(-100, R + 24).split(' ')[0] + '" y="' + (CY - R * 0.5 + 24) + '" class="sg-end">♭ Low</text>' +
      '<text x="' + point(100, R + 24).split(' ')[0] + '" y="' + (CY - R * 0.5 + 24) + '" class="sg-end">High ♯</text>' +
      '<g class="sg-needle"><path d="M' + CX + ' ' + CY + ' L' + CX + ' ' + (CY - R + 6) + '"/>' +
      '<circle cx="' + CX + '" cy="' + CY + '" r="9"/></g>';
    setNeedle(null, null);
  }

  /* cents from the note, or null for no voice; target the note, or null. */
  function setNeedle(cents, target) {
    var c = cents === null ? 0 : Math.max(-100, Math.min(100, cents));
    var needle = el.gauge.querySelector('.sg-needle');
    if (needle) {
      needle.setAttribute('transform', 'rotate(' + (c * DEG).toFixed(2) + ' ' + CX + ' ' + CY + ')');
    }
    el.needleBox.classList.toggle('is-hearing', cents !== null);
    el.needleBox.classList.toggle('is-in-tune', cents !== null && Math.abs(cents) <= settings.tol);
    el.note.innerHTML = target === null ? '–' : nameHtml(target);
  }

  /* ---------- The charts ---------- */

  /* Sets a canvas to its size on screen, sharp on any display, and
     returns its drawing context and size. */
  function fit(canvas) {
    var r = canvas.getBoundingClientRect();
    var dpr = window.devicePixelRatio || 1;
    var w = Math.max(200, Math.round(r.width)), h = Math.max(60, Math.round(r.height));
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    var g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    return { g: g, w: w, h: h };
  }

  function roundRect(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  var GOOD = '#2e8b47', NEAR = '#f08c25', FAR = '#d93025';
  function shade(c) {
    var a = Math.abs(c);
    return a <= settings.tol ? GOOD : (a <= 2 * settings.tol ? NEAR : FAR);
  }

  /* The note sung at time t, the one before it in the gaps, or the first
     before the phrase starts and the last after it ends. */
  function noteAt(notes, t) {
    for (var i = notes.length - 1; i >= 0; i--) { if (t >= notes[i].t0) { return i; } }
    return 0;
  }

  /* view: { timed, reads, lag, playhead, playing (index of the note
     sounding, or -1), tol } */
  var PAD = 0.4, GUTTER = 42;
  function xOf(view, w, t) {
    return GUTTER + (t + PAD) / (view.timed.dur + 2 * PAD) * (w - GUTTER - 8);
  }

  function drawRoll(view) {
    var f = fit(el.roll), g = f.g, w = f.w, h = f.h;
    var notes = view.timed.notes, lag = view.lag || 0;
    var lo = Math.min.apply(null, notes.map(function (n) { return n.m; }));
    var hi = Math.max.apply(null, notes.map(function (n) { return n.m; }));
    lo -= 3; hi += 3;
    while (hi - lo < 10) { lo -= 1; hi += 1; }
    var top = 10, bottom = h - 10;
    var row = (bottom - top) / (hi - lo);
    var y = function (m) { return bottom - (m - lo) * row; };

    /* The rows: a shaded row for each black key, a line at each C, and the
       names down the side. */
    g.font = '600 11px system-ui, sans-serif';
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    for (var m = Math.ceil(lo); m <= Math.floor(hi); m++) {
      var pc = ((m % 12) + 12) % 12, black = [1, 3, 6, 8, 10].indexOf(pc) >= 0;
      if (black) {
        g.fillStyle = Shade('rgba(80, 90, 120, 0.07)', 'rgba(170, 185, 220, 0.08)');
        g.fillRect(GUTTER, y(m) - row / 2, w - GUTTER, row);
      }
      g.strokeStyle = pc === 0 ? Shade('rgba(60, 70, 100, 0.35)', 'rgba(190, 200, 230, 0.4)') : Shade('rgba(60, 70, 100, 0.1)', 'rgba(190, 200, 230, 0.13)');
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(GUTTER, Math.round(y(m - 0.5)) + 0.5);
      g.lineTo(w, Math.round(y(m - 0.5)) + 0.5);
      g.stroke();
      if (!black || row >= 15) {
        g.fillStyle = black ? '#8a94a6' : Shade('#4a5568', '#bfcadd');
        g.fillText(nameOf(m), GUTTER - 6, y(m));
      }
    }

    /* The bars: each as tall as the in-tune band, so a voice inside a bar
       is in tune. */
    var band = Math.max(6, 2 * view.tol / 100 * row);
    g.textAlign = 'left';
    g.textBaseline = 'bottom';
    g.font = '800 12px system-ui, sans-serif';
    notes.forEach(function (n, i) {
      var x0 = xOf(view, w, n.t0 + lag) + 1.5, x1 = xOf(view, w, n.t1 + lag) - 1.5;
      /* Light, so the voice's colours stand out over them. */
      var colour = COLORS[((n.m % 12) + 12) % 12];
      g.globalAlpha = view.playing === i ? 0.65 : 0.35;
      g.fillStyle = colour;
      roundRect(g, x0, y(n.m) - band / 2, x1 - x0, band, 4);
      g.fill();
      g.globalAlpha = 1;
      g.strokeStyle = view.playing === i ? Shade('#24304a', '#ffffff') : colour;
      g.lineWidth = view.playing === i ? 2.5 : 1.5;
      g.stroke();
      g.globalAlpha = 1;
      g.fillStyle = Shade('#24304a', '#ccdaf7');
      g.fillText(nameOf(n.m), x0 + 2, y(n.m) - band / 2 - 2);
    });

    /* The voice, coloured by how near it is to the note at that moment. */
    var reads = view.reads || [];
    g.lineWidth = 3.5;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (var i = 1; i < reads.length; i++) {
      var a = reads[i - 1], b = reads[i];
      if (b.t - a.t > 0.08) { continue; }
      var target = notes[noteAt(notes, b.t - lag)].m;
      g.strokeStyle = shade((b.m - target) * 100);
      g.beginPath();
      g.moveTo(xOf(view, w, a.t), Math.max(2, Math.min(h - 2, y(a.m))));
      g.lineTo(xOf(view, w, b.t), Math.max(2, Math.min(h - 2, y(b.m))));
      g.stroke();
    }

    if (view.playhead !== null && view.playhead !== undefined) {
      var px = xOf(view, w, view.playhead);
      g.strokeStyle = Shade('rgba(36, 48, 74, 0.55)', 'rgba(215, 225, 245, 0.7)');
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(px, 0);
      g.lineTo(px, h);
      g.stroke();
    }
  }

  var lastView = null;
  function drawView(view) {
    lastView = view;
    if (!el.chart.hidden) {
      drawRoll(view);
    }
  }

  /* ---------- Words for the results ---------- */

  function centsWords(c) {
    if (c === null) { return '–'; }
    var a = Math.round(Math.abs(c));
    if (a < 3) { return 'right on'; }
    return a + ' cent' + (a === 1 ? '' : 's') + (c > 0 ? ' high' : ' low');
  }
  function secs(s) { return s === null ? 'never' : s.toFixed(2) + ' s'; }
  function timingWords(lag) {
    if (Math.abs(lag) < 0.05) { return 'on time'; }
    return Math.abs(lag).toFixed(2) + ' s ' + (lag > 0 ? 'late' : 'early');
  }

  function resultTable(res) {
    var rows = res.notes.map(function (r) {
      return '<tr><td class="sg-tn"><span class="sg-dot" style="background:' + COLORS[((r.m % 12) + 12) % 12] +
        '"></span>' + nameHtml(r.m) + '</td><td>' + r.points + '</td><td>' + secs(r.reach) +
        '</td><td>' + centsWords(r.mean) + '</td><td>' +
        (r.wobble === null ? '–' : '±' + Math.round(r.wobble)) + '</td><td>' +
        (r.over ? Math.round(r.over) : '–') + '</td></tr>';
    });
    return '<div class="sg-table-wrap"><table class="sg-table"><thead><tr><th>Note</th><th>Points</th>' +
      '<th>Got there in</th><th>Off by</th><th>Wobble (cents)</th><th>Overshoot (cents)</th></tr></thead><tbody>' +
      rows.join('') + '</tbody></table></div>';
  }

  function phraseLine(res, timed) {
    var av = averages(res.notes);
    var parts = [];
    if (timed.notes.some(function (n) { return n.m !== timed.notes[0].m; })) {
      parts.push('Timing: ' + timingWords(res.lag));
    }
    if (av.mean !== null) { parts.push('on average ' + centsWords(av.mean)); }
    if (av.wobble !== null) { parts.push('wobble ±' + Math.round(av.wobble) + ' cents'); }
    /* On Any octave, a voice in another octave is drawn in the notes'. */
    if (res.octaves) {
      var k = Math.abs(res.octaves);
      parts.push('sung ' + (k === 1 ? 'an octave' : k + ' octaves') + (res.octaves > 0 ? ' lower' : ' higher') +
        ' and drawn ' + (res.octaves > 0 ? 'up' : 'down') + ' to the notes');
    }
    if (!parts.length) { return ''; }
    var text = parts.join(', ');
    return '<p class="sg-line">' + text.charAt(0).toUpperCase() + text.slice(1) + '.</p>';
  }

  /* ---------- A game ---------- */

  function levelInfo() {
    if (settings.level) { return 'Level ' + settings.level + ': ' + LEVELS[settings.level - 1].name; }
    return settings.notes === 1 ? 'One note' :
      KIND_NAMES[settings.kind] + ', ' + settings.notes + ' notes';
  }

  function newGame() {
    stopRun();
    game = { at: 0, phrases: [], marks: [], done: false };
    if (window.Scores) { window.Scores.started(); }
    el.result.hidden = true;
    el.result.innerHTML = '';
    newPhrase();
  }

  function newPhrase() {
    var prev = game.phrases.length ? game.phrases[game.phrases.length - 1].midis : null;
    var p = makePhrase({ kind: settings.kind, notes: settings.notes, low: settings.low,
      high: settings.high, avoid: prev });
    var cur = { midis: p.midis, fits: p.fits, tries: [], best: null, star: false, passed: false };
    game.phrases.push(cur);
    el.result.hidden = true;
    var view = { timed: timeIt(cur.midis), reads: [], lag: 0, playhead: null,
      playing: -1, tol: settings.tol };
    drawView(view);
    setNeedle(null, cur.midis[0]);
    el.cue.textContent = '';
    if (!p.fits) {
      say('Some of these notes are outside your range. Widen the range in Settings, or pick fewer notes.');
    } else if (settings.mode === 'along') {
      say('Press <b>Sing</b> and sing along after the count. Use headphones, so the game hears only you.');
    } else {
      say('Press <b>Sing</b> to hear it and sing it back.');
    }
    draw();
  }

  function current() { return game.phrases[game.at]; }

  function timeIt(midis) { return timePhrase(midis, 60 / settings.tempo, settings.hold); }

  /* When the phrase is played to listen to, each note is one beat and
     the last two, however long Hold makes them for singing. */
  function timeListen(midis) { return timePhrase(midis, 60 / settings.tempo, 1); }

  /* Where the playhead goes on the bars, which are timed for singing,
     while the phrase plays at its listening pace: the same note, the
     same share of the way along it. */
  function listenSpot(timed, heard, tl) {
    if (tl < 0 || tl >= heard.dur) { return { playhead: tl < 0 ? null : timed.dur, playing: -1 }; }
    var i = noteAt(heard.notes, tl), h = heard.notes[i], n = timed.notes[i];
    var share = Math.min(1, (tl - h.t0) / (h.t1 - h.t0));
    return { playhead: n.t0 + share * (n.t1 - n.t0), playing: i };
  }

  function draw() {
    var stars = '';
    for (var i = 0; i < PHRASES_PER_GAME; i++) {
      stars += '<span class="sg-slot' + (game.marks[i] ? ' is-' + game.marks[i] : '') + '">★</span>';
    }
    el.stars.innerHTML = stars;
    el.count.textContent = game.done ? 'Game over' : 'Phrase ' + (game.at + 1) + ' of ' + PHRASES_PER_GAME;
    el.level.textContent = levelInfo();
    var busy = !!run, cur = game.done ? null : current();
    el.sing.textContent = busy && run.kind === 'sing' ? '■ Stop' :
      (cur && cur.tries.length ? (cur.passed ? '🎤 Sing again' : '🎤 Try again') : '🎤 Sing');
    el.sing.hidden = game.done;
    el.sing.disabled = busy && run.kind !== 'sing';
    el.hear.hidden = game.done;
    el.hear.textContent = busy && run.kind === 'hear' ? '■ Stop' : '👂 Hear it';
    el.hear.disabled = busy && run.kind !== 'hear';
    el.next.hidden = game.done || !cur || !cur.tries.length;
    el.next.disabled = busy;
    el.back.hidden = game.done || game.at === 0;
    el.back.disabled = busy;
    el.next.textContent = game.at === PHRASES_PER_GAME - 1 ? 'See results ▶' : 'Next ▶';
    el.next.classList.toggle('is-ready', !!(cur && cur.passed));
    el.sing.classList.toggle('is-quiet', !!(cur && cur.passed));
    var showNeedle = settings.show !== 'bars';
    var showBars = settings.show !== 'needle' || !busy || run.kind !== 'sing';
    el.needleBox.hidden = !showNeedle || game.done;
    if (el.chart.hidden === showBars) {
      el.chart.hidden = !showBars;
      if (showBars && lastView) { drawView(lastView); }
    }
  }

  /* ---------- Hearing and singing ---------- */

  /* After a try, the next phrase starts by itself a moment later, unless
     Next is set to Press Next or nothing was heard. */
  var autoTimer = 0, AUTO_WAIT = 2500;
  function cancelAuto() {
    if (autoTimer) { clearTimeout(autoTimer); autoTimer = 0; }
  }

  function lightBeat(i) {
    el.beats.querySelectorAll('.sg-beat').forEach(function (d, j) {
      d.classList.toggle('is-on', j === i);
      d.classList.toggle('is-first', j === i && i === 0);
    });
  }

  function stopRun() {
    cancelAuto();
    lightBeat(-1);
    if (!run) { return; }
    cancelAnimationFrame(run.frame);
    silence(run.voices);
    run = null;
    el.cue.textContent = '';
    setNeedle(null, null);
  }

  function audioNow() {
    var a = window.MusicToys.audio();
    if (a && settings.sound !== 'tone') { window.MusicToys.load(settings.sound); }
    return a;
  }

  function ready(a, midis) {
    return settings.sound === 'tone' ? Promise.resolve() : window.MusicToys.ready(settings.sound, midis);
  }

  /* Hear it: plays the phrase with its bars lit as they sound. */
  function hear() {
    cancelFind();
    cancelAuto();
    if (run) { stopRun(); draw(); return; }
    var a = audioNow();
    if (!a) { say('This browser has no sound engine for the game.'); return; }
    var cur = current(), timed = timeIt(cur.midis), heard = timeListen(cur.midis);
    run = { kind: 'hear', voices: [], frame: 0 };
    var mine = run;
    draw();
    ready(a, cur.midis).then(function () {
      if (run !== mine) { return; }
      var at = a.ctx.currentTime + 0.15;
      mine.voices = playPhrase(a, heard, at);
      var tick = function () {
        if (run !== mine) { return; }
        var t = a.ctx.currentTime - at;
        var spot = listenSpot(timed, heard, t);
        drawView({ timed: timed, reads: [], lag: 0, playhead: spot.playhead, playing: spot.playing, tol: settings.tol });
        setNeedle(null, spot.playing >= 0 ? timed.notes[spot.playing].m : null);
        if (t > heard.dur + 0.1) {
          run = null;
          showLast();
          draw();
          return;
        }
        mine.frame = requestAnimationFrame(tick);
      };
      mine.frame = requestAnimationFrame(tick);
    });
  }

  /* After hearing, the chart goes back to the last try, if there was one. */
  function showLast() {
    var cur = current(), timed = timeIt(cur.midis);
    var last = cur.tries.length ? cur.tries[cur.tries.length - 1] : null;
    drawView({ timed: timed, reads: last ? last.reads : [], lag: last ? last.lag : 0, playhead: null,
      playing: -1, tol: settings.tol });
    setNeedle(null, null);
  }

  /* Sing: on Listen, then sing, the phrase plays, its last note lands
     on the first of four clicks and rings on through them, and the
     singer sings it back on the next beat while the bars go by. On Sing along, the lead-in comes first (the
     whole phrase, the first note held for the four clicks, or the clicks
     alone), counted in the same way, then the phrase plays while the
     singer sings.
     The voice is recorded from half a second before the first note to
     half a second after the last. */
  function sing() {
    cancelFind();
    cancelAuto();
    if (run) { stopRun(); showLast(); draw(); return; }
    var a = audioNow();
    if (!a) { say('This browser has no sound engine for the game.'); return; }
    var cur = current(), beat = 60 / settings.tempo, timed = timeIt(cur.midis), heard = timeListen(cur.midis);
    run = { kind: 'sing', voices: [], frame: 0 };
    var mine = run;
    el.result.hidden = true;
    say('Getting the microphone ready…');
    draw();
    Promise.all([openMic(a.ctx), ready(a, cur.midis)]).then(function () {
      if (run !== mine) { return; }
      var ctx = a.ctx;
      var T = ctx.currentTime + 0.25;
      var echo = settings.mode === 'echo';
      var intro = echo ? 'phrase' : settings.intro;
      /* The count of four starts with the lead-in's last note, which rings
         on through it: the notes before it lead up to the 1, and a single
         note sounds through all four clicks. */
      var lastStart = intro === 'phrase' ? heard.notes[heard.notes.length - 1].t0 : 0;
      var countAt = T + lastStart;
      var S = countAt + 4 * beat;            // the singer's first note
      var listenEnd = intro === 'phrase' ? S : T;
      var end = S + timed.dur;
      /* On Listen, then sing, the phrase's last note stops a moment
         early, so the microphone does not hear it as the singer begins. */
      /* The last note of the lead-in rings on until the singing starts,
         so a short lead-in is still sounding through the count. */
      var rung = heard.notes.slice();
      var last = rung[rung.length - 1];
      rung[rung.length - 1] = { m: last.m, t0: last.t0, t1: Math.max(last.t1, S - T) };
      var rungHeard = { notes: rung, dur: S - T };
      if (intro === 'phrase') {
        mine.voices = mine.voices.concat(playPhrase(a, { notes: rung }, T, echo ? 0.35 : 0));
      }
      if (intro === 'note') {
        mine.voices = mine.voices.concat(playPhrase(a, { notes: [{ m: timed.notes[0].m, t0: 0, t1: 4 * beat }] }, T));
      }
      if (!echo) { mine.voices = mine.voices.concat(playPhrase(a, timed, S)); }
      var k;
      /* On every beat, the clicks before the count are counted back from
         its 1, so the bars line up with it. */
      if (settings.clicks === 'all') {
        for (k = 1; countAt - k * beat > T - 0.01; k++) { mine.voices.push({ click: click(a, countAt - k * beat, k % 4 === 0) }); }
      }
      for (k = 0; k < 4; k++) { mine.voices.push({ click: click(a, countAt + k * beat, k === 0) }); }
      if (settings.clicks === 'all') {
        for (k = 0; k < timed.beats; k++) { mine.voices.push({ click: click(a, S + k * beat, k % 4 === 0) }); }
      }
      var reads = [], shift = 0;
      say(intro === 'phrase' ? 'Listen…' : 'Get ready…');
      var tick = function () {
        if (run !== mine) { return; }
        if (Mic.stuck()) {
          stopRun();
          showLast();
          draw();
          say('The sound stopped when the microphone came on. Press Sing again.');
          return;
        }
        var now = ctx.currentTime;
        var view = { timed: timed, reads: reads, lag: 0, playhead: null, playing: -1, tol: settings.tol };
        /* The circles light with the clicks of the count, and go on
           counting the beats of each bar while the singer sings. */
        var b = Math.floor((now - countAt) / beat + 0.02);
        lightBeat(b >= 0 && now < end ? b % 4 : -1);
        if (intro === 'phrase' && now < listenEnd && now < S) {
          var spot = listenSpot(timed, rungHeard, now - T);
          view.playhead = spot.playhead;
          view.playing = spot.playing;
          setNeedle(null, view.playing >= 0 ? timed.notes[view.playing].m : null);
        } else if (now < S) {
          setNeedle(null, timed.notes[0].m);
        }
        if (now < countAt) {
          el.cue.textContent = 'Listen…';
        } else if (now < S) {
          el.cue.textContent = 'Ready…';
          say('Sing on the beat after 4.');
        } else {
          el.cue.textContent = now < end ? 'Sing!' : '';
          say('Singing…');
        }
        /* The voice, timed from the singer's first note, with the delay
           of the sound taken off. */
        var t = now - delay(ctx) - S;
        if (t >= (echo ? LAG_MIN : -PAD) && t <= timed.dur + PAD) {
          var m = hearNow();
          var i = noteAt(timed.notes, t), target = timed.notes[i].m;
          if (m !== null) {
            /* On Any octave, a voice an octave or two from the note is
               moved to the note's octave, and kept there until it is
               more than a fifth from the note. */
            if (settings.octave === 'any') {
              if (Math.abs(m + shift - target) > 7) { shift = 12 * Math.round((target - m) / 12); }
              m += shift;
            }
            reads.push({ t: t, m: m });
          }
          if (t >= 0) {
            view.playhead = Math.min(t, timed.dur);
            view.playing = t < timed.dur ? i : -1;
            setNeedle(m === null ? null : (m - target) * 100, target);
          }
        }
        if (now >= S - PAD || intro === 'phrase') { drawView(view); }
        if (t > timed.dur + PAD) {
          finish(cur, timed, reads, shift);
          return;
        }
        mine.frame = requestAnimationFrame(tick);
      };
      mine.frame = requestAnimationFrame(tick);
    }, function (err) {
      if (run !== mine) { return; }
      run = null;
      closeMic();
      if (err && (err.name === 'NotAllowedError' || err.name === 'SecurityError')) {
        say('The microphone is blocked. Allow it for this site in the browser\'s settings, then press Sing again.');
      } else {
        say('No microphone was found, so the game cannot hear you sing. Press Hear it to listen.');
      }
      draw();
    });
  }

  var PRAISE = ['Lovely!', 'Beautiful singing!', 'Right on!', 'Great job!', 'Super!'];

  function finish(cur, timed, reads, shift) {
    run = null;
    el.cue.textContent = '';
    var res = scorePhrase(timed.notes, reads, settings.tol);
    res.octaves = shift / 12;
    var first = !cur.tries.length;
    cur.tries.push(res);
    if (!cur.best || res.points > cur.best.points) { cur.best = res; }
    var head, star = starFor(res.points);
    if (res.heard < 0.1) {
      head = 'I did not hear you. Sing a little louder, or move closer to the microphone.';
    } else if (star && first) {
      cur.star = star.kind;
      game.marks[game.at] = star.kind;
      head = '<b>' + res.points + ' points.</b> ' +
        (star.kind === 'gold' ? PRAISE[Math.floor(Math.random() * PRAISE.length)] + ' ' : '') +
        'A ' + star.name + ' star.';
    } else if (star) {
      head = '<b>' + res.points + ' points.</b>' + (cur.passed ? '' : ' No star for that one, since it took another try.');
    } else {
      head = '<b>' + res.points + ' points.</b> No star this time; ' + PASS + ' points earns a bronze star.';
    }
    if (star) { cur.passed = true; }
    /* On Automatic, a gold-star score goes on by itself; anything less
       waits, so the phrase can be sung again. */
    if (settings.auto === 'on' && res.points >= STARS[0].min) {
      head += game.at === PHRASES_PER_GAME - 1 ? ' The results are next.' : ' The next phrase is coming.';
      autoTimer = setTimeout(function () { autoTimer = 0; next(); }, AUTO_WAIT);
    } else if (res.heard >= 0.1) {
      head += star ? ' Press <b>Next</b> to go on.' : ' Press <b>Try again</b>, or <b>Next</b> to go on.';
    }
    say(head);
    drawView({ timed: timed, reads: res.reads, lag: res.lag, playhead: null, playing: -1, tol: settings.tol });
    setNeedle(null, null);
    el.result.innerHTML = phraseLine(res, timed) + resultTable(res);
    el.result.hidden = false;
    draw();
  }

  /* Back, and Next to a phrase already sung, show that phrase as it was
     left: its last try, with its graph and table. */
  function showPhrase(i) {
    game.at = i;
    var cur = current(), last = cur.tries.length ? cur.tries[cur.tries.length - 1] : null;
    el.cue.textContent = '';
    showLast();
    if (last) {
      var timed = timeIt(cur.midis);
      el.result.innerHTML = phraseLine(last, timed) + resultTable(last);
      el.result.hidden = false;
      say('Phrase ' + (i + 1) + ': <b>' + last.points + ' points</b> last time' +
        (cur.star ? ', with a ' + cur.star + ' star' : '') + '. Press <b>' + (cur.passed ? 'Sing again' : 'Try again') + '</b> to practise it.');
    } else {
      el.result.hidden = true;
      say('Press <b>Sing</b> to hear it and sing it back.');
    }
    draw();
  }

  function back() {
    cancelAuto();
    if (run || game.done || game.at === 0) { return; }
    showPhrase(game.at - 1);
  }

  function next() {
    cancelAuto();
    if (run) { return; }
    if (game.at + 1 < game.phrases.length) { showPhrase(game.at + 1); return; }
    game.at += 1;
    if (game.at >= PHRASES_PER_GAME) {
      game.done = true;
      game.at = PHRASES_PER_GAME - 1;
      closeMic();
      summary();
      draw();
      return;
    }
    /* The next phrase starts at once, with no second press. */
    newPhrase();
    sing();
  }

  /* ---------- The end of a game ---------- */

  function summary() {
    var sung = game.phrases.filter(function (p) { return p.best; });
    var notes = [];
    sung.forEach(function (p) { notes = notes.concat(p.best.notes); });
    var stars = game.marks.filter(Boolean).length;
    var count = function (kind) { return game.marks.filter(function (m) { return m === kind; }).length; };
    var kinds = STARS.map(function (k) {
      var c = count(k.kind);
      return '<span class="sg-slot is-' + k.kind + '">★</span> ' + c + ' ' + k.name;
    }).join(', ');
    var av = averages(notes);
    var lags = sung.filter(function (p) {
      return p.midis.some(function (m) { return m !== p.midis[0]; });
    }).map(function (p) { return p.best.lag; });
    var lag = lags.length ? lags.reduce(function (a, x) { return a + x; }, 0) / lags.length : null;

    say('You got ' + stars + ' star' + (stars === 1 ? '' : 's') + '. Press <b>New game</b> to play again.');
    var html = '<h3 class="sg-h">How the game went</h3>';
    if (!notes.length) {
      el.result.innerHTML = html + '<p>Nothing was sung this game.</p>';
      el.result.hidden = false;
      return;
    }
    var phrasePoints = sung.map(function (p) { return p.best.points; });
    var meanPoints = Math.round(phrasePoints.reduce(function (a, x) { return a + x; }, 0) / phrasePoints.length);
    keepScore(meanPoints, sung.length, av, STARS.map(function (k) { return count(k.kind) + ' ' + k.name; }).join(', '));
    html += '<ul class="sg-totals">' +
      '<li>Stars: ' + kinds + ', and ' + (PHRASES_PER_GAME - stars) + ' with none</li>' +
      '<li><b>' + meanPoints + '</b> points a phrase on average</li>' +
      '<li>Notes reached: <b>' + Math.round(100 * av.reached) + '%</b>' +
      (av.reach !== null ? ', in <b>' + av.reach.toFixed(2) + ' s</b> on average' : '') + '</li>' +
      '<li>Once there, <b>' + centsWords(av.mean) + '</b> on average, and <b>' +
      Math.round(av.off) + ' cents</b> off either way</li>' +
      (av.wobble !== null ? '<li>Wobble: <b>±' + Math.round(av.wobble) + ' cents</b></li>' : '') +
      (lag !== null ? '<li>Timing: <b>' + timingWords(lag) + '</b> on average</li>' : '') +
      '</ul>';

    /* Points for each phrase, as bars to tap. */
    html += '<h3 class="sg-h">Points for each phrase</h3><div class="sg-bars" role="group" aria-label="Phrases">';
    game.phrases.forEach(function (p, i) {
      var pts = p.best ? p.best.points : 0;
      html += '<button type="button" class="sg-bar' + (p.star ? ' is-' + p.star : '') + '" data-phrase="' + i +
        '" aria-label="Phrase ' + (i + 1) + ', ' + pts + ' points"><span class="sg-bar-fill" style="height:' +
        Math.max(2, pts) + '%"></span><span class="sg-bar-pts">' + (p.best ? pts : '–') +
        '</span><span class="sg-bar-n">' + (i + 1) + '</span></button>';
    });
    html += '</div><p class="sg-hint">Tap a phrase to see its graph and its notes again.</p><div class="sg-replay"></div>';
    el.result.innerHTML = html;
    el.result.hidden = false;
  }

  /* The game's score for My Scores (games/scores.js): its points a
     phrase on average, out of 100, once a game. */
  function keepScore(points, sung, av, stars) {
    if (!window.Scores || game.kept) { return; }
    game.kept = true;
    window.Scores.record({
      game: 'Sing',
      level: settings.level ? 'Level ' + settings.level
        : KIND_NAMES[settings.kind] + ', ' + settings.notes + ' note' + (settings.notes === 1 ? '' : 's'),
      score: points, outOf: 100, stars: stars,
      details: sung + ' of ' + PHRASES_PER_GAME + ' phrases sung; notes reached ' + Math.round(100 * av.reached) +
        '%; average pitch: ' + centsWords(av.mean) + (av.wobble !== null ? '; wobble ±' + Math.round(av.wobble) + ' cents' : ''),
      settings: window.Scores.describe(opts)
    });
  }

  function replay(i) {
    var p = game.phrases[i];
    if (!p || !p.best) { return; }
    var timed = timeIt(p.midis);
    el.chart.hidden = false;
    drawView({ timed: timed, reads: p.best.reads, lag: p.best.lag, playhead: null, playing: -1, tol: settings.tol });
    root.querySelectorAll('.sg-bar').forEach(function (b) {
      b.setAttribute('aria-pressed', String(Number(b.dataset.phrase) === i));
    });
    var box = root.querySelector('.sg-replay');
    box.innerHTML = '<p class="sg-line"><b>Phrase ' + (i + 1) + ':</b> ' + p.best.points + ' points' +
      (p.tries.length > 1 ? ', its best of ' + p.tries.length + ' tries' : '') + '.</p>' +
      phraseLine(p.best, timed) + resultTable(p.best);
    el.chart.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  /* ---------- Controls ---------- */

  root.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b || b.disabled) { return; }
    if (b === el.sing) { sing(); }
    else if (b === el.hear) { hear(); }
    else if (b === el.next) { next(); }
    else if (b === el.back) { back(); }
    else if (b === el.again) { newGame(); }
    else if (b.dataset.phrase !== undefined) { replay(Number(b.dataset.phrase)); }
  });

  function drawSettings() {
    opts.querySelectorAll('button').forEach(function (b) {
      var d = b.dataset, on = false;
      if (!Object.keys(d).length) { return; }
      if (d.level) { on = Number(d.level) === settings.level; }
      else if (d.kind) { on = d.kind === settings.kind; }
      else if (d.mode) { on = d.mode === settings.mode; }
      else if (d.intro) { on = d.intro === settings.intro; }
      else if (d.auto) { on = d.auto === settings.auto; }
      else if (d.sound) { on = d.sound === settings.sound; }
      else if (d.clicks) { on = d.clicks === settings.clicks; }
      else if (d.show) { on = d.show === settings.show; }
      else if (d.tol) { on = Number(d.tol) === settings.tol; }
      else if (d.octave) { on = d.octave === settings.octave; }
      b.setAttribute('aria-pressed', String(on));
    });
    opts.querySelector('.sg-notes').value = String(settings.notes);
    opts.querySelector('.sg-tempo').value = String(settings.tempo);
    opts.querySelector('.sg-hold').value = String(settings.hold);
    opts.querySelector('.sg-intro-row').hidden = settings.mode !== 'along';
    opts.querySelector('.sg-low').value = String(settings.low);
    opts.querySelector('.sg-high').value = String(settings.high);
  }

  /* The range choices, from C2 to C6. */
  (function () {
    var html = '';
    for (var m = 36; m <= 84; m++) { html += '<option value="' + m + '">' + nameOf(m) + '</option>'; }
    opts.querySelector('.sg-low').innerHTML = html;
    opts.querySelector('.sg-high').innerHTML = html;
  })();

  /* ---------- Find my range ----------
     The singer holds the lowest note that is comfortable, then the
     highest, each for a second, and the range becomes the notes from
     one to the other. */
  var finder = null;   // { ctx, frame, reads, step: 'low' or 'high', low }
  var fd = {
    box: opts.querySelector('.sg-finder'),
    say: opts.querySelector('.sg-find-say'),
    note: opts.querySelector('.sg-find-note'),
    stop: opts.querySelector('.sg-find-stop')
  };
  var clampRange = function (m) { return Math.max(36, Math.min(84, Math.round(m))); };

  function findSay(html) { fd.say.innerHTML = html; }

  function findRange() {
    stopFind();
    cancelAuto();
    if (run) { stopRun(); showLast(); draw(); }
    var a = window.MusicToys.audio();
    fd.box.hidden = false;
    fd.stop.textContent = 'Cancel';
    fd.note.textContent = '–';
    if (!a) { findSay('This browser has no sound engine for the game.'); return; }
    finder = { ctx: a.ctx, frame: 0, reads: [], step: 'low', low: null };
    var mine = finder;
    findSay('Getting the microphone ready…');
    openMic(a.ctx).then(function () {
      if (finder !== mine) { return; }
      findSay('Sing the <b>lowest</b> note that feels comfortable, and hold it.');
      var tick = function () {
        if (finder !== mine) { return; }
        if (Mic.stuck()) {
          stopFind();
          findSay('The sound stopped when the microphone came on. Press Find my range again.');
          return;
        }
        var now = mine.ctx.currentTime, m = hearNow();
        fd.note.innerHTML = m === null ? '–' : nameHtml(Math.round(m));
        if (m !== null) { mine.reads.push({ t: now, m: m }); }
        mine.reads = mine.reads.filter(function (r) { return r.t >= now - 2; });
        var held = steadyPitch(mine.reads, now);
        if (held !== null && mine.step === 'low') {
          mine.low = clampRange(held);
          mine.step = 'high';
          mine.reads = [];
          findSay('Lowest: <b>' + nameHtml(mine.low) + '</b>. Now sing the <b>highest</b> note ' +
            'that feels comfortable, and hold it.');
        } else if (held !== null && clampRange(held) > mine.low) {
          var high = clampRange(held);
          stopFind();
          settings.low = mine.low;
          settings.high = high;
          save();
          drawSettings();
          newGame();
          fd.box.hidden = false;
          fd.note.innerHTML = nameHtml(mine.low) + ' to ' + nameHtml(high);
          fd.stop.textContent = 'Done';
          findSay('Your range is now ' + nameHtml(mine.low) + ' to ' + nameHtml(high) +
            '. Every phrase stays inside it.');
          return;
        }
        mine.frame = requestAnimationFrame(tick);
      };
      mine.frame = requestAnimationFrame(tick);
    }, function (err) {
      if (finder !== mine) { return; }
      finder = null;
      closeMic();
      findSay(err && (err.name === 'NotAllowedError' || err.name === 'SecurityError')
        ? 'The microphone is blocked. Allow it for this site in the browser\'s settings, then try again.'
        : 'No microphone was found.');
    });
  }

  /* Singing or hearing a phrase puts away a search for the range. */
  function cancelFind() {
    if (finder) { stopFind(); fd.box.hidden = true; }
  }

  /* Stops listening for the range; the panel stays until Cancel or Done. */
  function stopFind() {
    if (!finder) { return; }
    cancelAnimationFrame(finder.frame);
    finder = null;
  }

  opts.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) { return; }
    if (b.classList.contains('sg-find')) { findRange(); return; }
    if (b === fd.stop) { stopFind(); fd.box.hidden = true; return; }
    var d = b.dataset, fresh = true;
    if (d.level) {
      settings.level = Number(d.level);
      settings.kind = LEVELS[settings.level - 1].kind;
      settings.notes = LEVELS[settings.level - 1].notes;
      settings.hold = LEVELS[settings.level - 1].hold;
    } else if (d.kind) {
      settings.kind = d.kind;
      settings.level = 0;
    } else if (d.mode) { settings.mode = d.mode; }
    else if (d.octave) { settings.octave = d.octave; }
    else if (d.tol) { settings.tol = Number(d.tol); drawGauge(); }
    /* These change what is heard or seen, not the game. */
    else if (d.sound) { settings.sound = d.sound; fresh = false; }
    else if (d.intro) { settings.intro = d.intro; fresh = false; }
    else if (d.auto) {
      settings.auto = d.auto;
      fresh = false;
      if (d.auto === 'off') { cancelAuto(); }
    }
    else if (d.clicks) { settings.clicks = d.clicks; fresh = false; }
    else if (d.show) { settings.show = d.show; fresh = false; }
    else { return; }
    save();
    drawSettings();
    if (fresh) { newGame(); } else { draw(); }
  });

  opts.addEventListener('change', function (e) {
    var t = e.target;
    if (t.classList.contains('sg-notes')) {
      settings.notes = Number(t.value);
      settings.level = 0;
    } else if (t.classList.contains('sg-tempo')) {
      settings.tempo = Number(t.value);
    } else if (t.classList.contains('sg-hold')) {
      settings.hold = Number(t.value);
    } else if (t.classList.contains('sg-low') || t.classList.contains('sg-high')) {
      /* The range may be one note, with the lowest and highest the same.
         A lowest note above the highest moves the other one to it. */
      var low = Number(opts.querySelector('.sg-low').value), high = Number(opts.querySelector('.sg-high').value);
      if (high < low) {
        if (t.classList.contains('sg-low')) { high = low; } else { low = high; }
      }
      settings.low = low;
      settings.high = high;
    } else { return; }
    save();
    drawSettings();
    newGame();
  });

  /* On a computer, S sings (or stops), H plays the phrase, and Enter
     goes on to the next phrase. */
  document.addEventListener('keydown', function (e) {
    if (e.target.closest && e.target.closest('input, textarea, select')) { return; }
    if (e.metaKey || e.ctrlKey || e.altKey || !game || game.done) { return; }
    if (e.code === 'KeyS') { sing(); }
    else if (e.code === 'KeyH') { if (!run || run.kind === 'hear') { hear(); } }
    else if (e.key === 'Enter' && !el.next.hidden && !el.next.disabled) {
      if (e.target.closest && e.target.closest('button')) { return; }
      next();
      e.preventDefault();
    }
  });

  /* A phone pauses the sound engine when the page is hidden, so the
     microphone is let go as well. */
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (finder) { stopFind(); findSay('Stopped. Press Find my range to start again.'); }
      cancelAuto();
      if (run) { stopRun(); showLast(); draw(); }
      closeMic();
    }
  });
  window.addEventListener('pagehide', function () { stopFind(); stopRun(); closeMic(); });

  var resizeTimer = 0;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { if (lastView && !run) { drawView(lastView); } }, 100);
  });

  drawSettings();
  drawGauge();
  newGame();
  if (window.Scores) { window.Scores.bar(root); }
})();
