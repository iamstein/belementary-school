/* Improv: a band that loops a few bars of chords, a bass line and a beat,
   and a pad to play a melody, chords or a bass line over it.

   The loop is a row of bars, each with one chord or two, set from a
   starting point (a well-known progression, or a song with its tune),
   by tapping a bar to change its chord, or by recording chords. Record
   takes one pass of the loop of whatever the pad plays, snapped to the
   nearest sixteenth note (or eighth, or beat), and from then on the band
   plays it back in place of its own part. On the pad, the notes that
   belong to the chord being played are ringed, so a player can see which
   notes will fit.

   Times are counted in sixteenth notes, "steps", 16 to a bar, from the
   start of the loop. The rules are in the pure functions at the top, which
   load in Node; the rest plays through MusicToys. */
(function () {
  'use strict';

  var STEPS = 16;   // steps in a bar
  var MAX_BARS = 16;

  /* The chords of a key, by number, as in Chord Player and Chord Quiz:
     half steps above the key's home note, and whether minor. */
  var CHORDS = [
    { n: '1', at: 0 }, { n: '2m', at: 2, minor: true }, { n: '3m', at: 4, minor: true },
    { n: '4', at: 5 }, { n: '5', at: 7 }, { n: '6m', at: 9, minor: true }, { n: 'b7', at: 10 }
  ];
  var NUMBER = { '1': 0, '2m': 1, '3m': 2, '4': 3, '5': 4, '6m': 5, 'b7': 6 };
  var KEYS = { C: 0, Db: 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
  var LETTERS = 'CDEFGAB', NATURAL = [0, 2, 4, 5, 7, 9, 11];
  var COLORS = ['#e0352b', '#ec5f2a', '#f08c25', '#f5b301', '#f2d91c', '#8cc63f',
                '#3fae57', '#1fa39a', '#2f86c9', '#6c4fb5', '#a24bb0', '#d6418a'];
  /* The key's major scale, as half steps above its home note. */
  var SCALE = [0, 2, 4, 5, 7, 9, 11];
  /* The scales the melody pad can play: half steps above the scale's own
     first note, and how many letters up from it each note is named, so in
     C the blues scale's fifth note is G♭, not F♯. */
  var SCALES = {
    majorpent: { name: 'major pentatonic', steps: [0, 2, 4, 7, 9], letters: [0, 1, 2, 4, 5] },
    minorpent: { name: 'minor pentatonic', steps: [0, 3, 5, 7, 10], letters: [0, 2, 3, 4, 6] },
    blues: { name: 'blues scale', steps: [0, 3, 5, 6, 7, 10], letters: [0, 2, 3, 4, 4, 6] },
    major: { name: 'major', steps: [0, 2, 4, 5, 7, 9, 11] },
    natural: { name: 'natural minor', steps: [0, 2, 3, 5, 7, 8, 10] },
    harmonic: { name: 'harmonic minor', steps: [0, 2, 3, 5, 7, 8, 11] },
    melodic: { name: 'melodic minor', steps: [0, 2, 3, 5, 7, 9, 11] },
    dorian: { name: 'Dorian', steps: [0, 2, 3, 5, 7, 9, 10] },
    mixolydian: { name: 'Mixolydian', steps: [0, 2, 4, 5, 7, 9, 10] }
  };
  /* A scale's notes in a key, starting on the key's home note ('1') or on
     its 6, the home note of the minor key with the same notes ('6'): in C,
     A. Gives the first note's pitch class and letter, and each note as
     { up: half steps above the first, letter }. */
  function scaleIn(key, id, on) {
    var sc = SCALES[id];
    var shift = on === '6' ? 5 : 0;
    var letter = (LETTERS.indexOf(key.charAt(0)) + shift) % 7;
    var pc = (KEYS[key] + (on === '6' ? 9 : 0)) % 12;
    return {
      pc: pc, letter: letter, name: spell(letter, pc) + ' ' + sc.name,
      notes: sc.steps.map(function (st, k) { return { up: st, letter: (letter + (sc.letters ? sc.letters[k] : k)) % 7 }; })
    };
  }

  /* Where things sit. The melody pad starts on the key's home note between
     G3 and F♯4, the bass pad between E2 and D♯3, and the band's chords put
     each note within the octave from G3 up. */
  function melodyHome(key) { return homeOf(KEYS[key]); }
  function homeOf(pc) { return 55 + ((pc - 7) % 12 + 12) % 12; }
  function bassHome(key) { return 40 + ((KEYS[key] - 4) + 12) % 12; }
  var CHORD_LO = 55;

  /* ----- Names ----- */

  function spell(letter, pc) {
    var d = ((pc - NATURAL[letter] + 18) % 12) - 6;
    return LETTERS[letter] + (d === 1 ? '♯' : d === -1 ? '♭' : d === 2 ? '𝄪' : d === -2 ? '𝄫' : '');
  }
  function keyName(key) { return key.replace('b', '♭').replace('#', '♯'); }
  /* A note of the key's scale, by how many steps up the scale it is. */
  function degreeName(key, degree) {
    return spell((LETTERS.indexOf(key.charAt(0)) + degree) % 7, (KEYS[key] + SCALE[degree % 7]) % 12);
  }
  function chordIn(i, key) {
    var c = CHORDS[i];
    var root = (KEYS[key] + c.at) % 12;
    var note = spell((LETTERS.indexOf(key.charAt(0)) + i) % 7, root);
    return {
      i: i, n: c.n, number: c.n === 'b7' ? '♭7' : c.n, root: root, note: note,
      name: note + (c.minor ? 'm' : ''), minor: !!c.minor,
      pcs: [root, (root + (c.minor ? 3 : 4)) % 12, (root + 7) % 12], color: COLORS[root]
    };
  }
  /* The chord's three notes, each in the octave from `lo` up. */
  function voicing(ch, lo) {
    return ch.pcs.map(function (pc) { return lo + ((pc - lo % 12) + 12) % 12; }).sort(function (a, b) { return a - b; });
  }
  function bassNote(ch, key) { var h = bassHome(key); return h + ((ch.root - h % 12) + 12) % 12; }

  /* ----- Starting points ----- */

  /* Chords are written by number, bars split by |, and two chords in a
     bar share it half and half. Songs are in C, with their tune written as
     in Read and Play: letter, octave, then s, e, q, h or w for a sixteenth
     to a whole note, a dot adding half again, and R for a rest. */
  var PRESETS = [
    { id: 'four', name: 'Four chords: 1 5 6m 4', chords: '1 | 5 | 6m | 4' },
    { id: 'fifties', name: 'Fifties: 1 6m 4 5', chords: '1 | 6m | 4 | 5' },
    { id: 'three', name: 'Three chords: 1 4 1 5', chords: '1 | 4 | 1 | 5' },
    { id: 'two', name: 'Two chords: 1 5', chords: '1 | 1 | 5 | 5' },
    { id: 'minor', name: 'Minor: 6m 4 1 5', chords: '6m | 4 | 1 | 5' },
    { id: 'minorrock', name: 'Minor: 6m 5 4 5', chords: '6m | 5 | 4 | 5' },
    { id: 'minorblues', name: 'Minor blues: 6m 2m 3m', chords: '6m | 6m | 6m | 6m | 2m | 2m | 6m | 6m | 3m | 2m | 6m | 3m', swing: true },
    { id: 'blues', name: 'Twelve-bar blues', chords: '1 | 1 | 1 | 1 | 4 | 4 | 1 | 1 | 5 | 4 | 1 | 5', swing: true },
    { id: 'canon', name: 'Canon: 1 5 6m 3m 4 1 4 5', chords: '1 5 | 6m 3m | 4 1 | 4 5', uke: '1 5 6m 3m' },
    { id: 'jazz', name: 'Jazz: 2m 5 1', chords: '2m | 5 | 1 | 1' },
    { id: 'twinkle', name: 'Song: Twinkle Twinkle Little Star', song: true,
      chords: '1 | 4 1 | 4 1 | 5 1 | 1 4 | 1 5 | 1 4 | 1 5 | 1 | 4 1 | 4 1 | 5 1',
      tune: 'C4q C4q G4q G4q A4q A4q G4h F4q F4q E4q E4q D4q D4q C4h ' +
            'G4q G4q F4q F4q E4q E4q D4h G4q G4q F4q F4q E4q E4q D4h ' +
            'C4q C4q G4q G4q A4q A4q G4h F4q F4q E4q E4q D4q D4q C4h' },
    { id: 'mary', name: 'Song: Mary Had a Little Lamb', song: true,
      chords: '1 | 1 | 5 | 1 | 1 | 1 | 5 | 1',
      tune: 'E4q D4q C4q D4q E4q E4q E4h D4q D4q D4h E4q G4q G4h ' +
            'E4q D4q C4q D4q E4q E4q E4q E4q D4q D4q E4q D4q C4w' },
    { id: 'joy', name: 'Song: Ode to Joy', song: true,
      chords: '1 | 5 | 1 | 5 | 1 | 5 | 1 | 5 1',
      tune: 'E4q E4q F4q G4q G4q F4q E4q D4q C4q C4q D4q E4q E4q. D4e D4h ' +
            'E4q E4q F4q G4q G4q F4q E4q D4q C4q C4q D4q E4q D4q. C4e C4h' },
    { id: 'buns', name: 'Song: Hot Cross Buns', song: true,
      chords: '1 | 1 | 1 5 | 1',
      tune: 'E4q D4q C4h E4q D4q C4h C4e C4e C4e C4e D4e D4e D4e D4e E4q D4q C4h' }
  ];

  /* Bars, each a list of one or two chord numbers (indices into CHORDS),
     -1 for a half or bar with no chord. */
  function parseChords(text) {
    return text.split('|').map(function (bar) {
      var cs = bar.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(function (n) {
        return NUMBER[n] !== undefined ? NUMBER[n] : -1;
      });
      return cs.length ? cs : [-1];
    });
  }

  var LENGTH = { s: 1, e: 2, q: 4, h: 8, w: 16 };
  /* A tune in C as notes [step, length, midi], moved by `shift` half steps. */
  function parseTune(text, shift) {
    var at = 0, out = [];
    text.split(/\s+/).forEach(function (tok) {
      var m = /^([A-GR])([#b]?)(\d?)([sehqw])(\.?)$/.exec(tok);
      if (!m) { return; }
      var len = LENGTH[m[4]] * (m[5] ? 1.5 : 1);
      if (m[1] !== 'R') {
        var midi = 12 * (+m[3] + 1) + NATURAL[LETTERS.indexOf(m[1])] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
        out.push({ s: at, l: len, m: midi + shift });
      }
      at += len;
    });
    return out;
  }

  /* Where each chord sounds: { s, l, c } for every chord in the loop. */
  function spans(bars) {
    var out = [];
    bars.forEach(function (cs, b) {
      var half = STEPS / cs.length;
      cs.forEach(function (c, k) { out.push({ s: b * STEPS + k * half, l: half, c: c, bar: b, half: cs.length > 1 ? k : -1 }); });
    });
    return out;
  }
  function spanAt(sp, step) {
    for (var i = 0; i < sp.length; i++) { if (step >= sp[i].s && step < sp[i].s + sp[i].l) { return sp[i]; } }
    return null;
  }

  /* ----- What the band plays ----- */

  /* Where a bar's chord is struck, for each way of playing it: once,
     on every beat, a strum (down, down-up, up-down-up, as on a ukulele),
     or picked one note at a time on the eighth notes. */
  var CHORD_HITS = {
    held: [0], beats: [0, 4, 8, 12], strum: [0, 4, 6, 10, 12, 14], picked: [0, 2, 4, 6, 8, 10, 12, 14]
  };
  var UPSTROKE = { 6: true, 10: true, 14: true };

  /* The band's chords for the whole loop, as events { s, l, notes, roll }. */
  function chordPart(bars, key, style) {
    var out = [];
    spans(bars).forEach(function (sp) {
      if (sp.c < 0) { return; }
      var notes = voicing(chordIn(sp.c, key), CHORD_LO);
      var barStart = sp.bar * STEPS;
      var hits = [sp.s].concat(CHORD_HITS[style].map(function (h) { return barStart + h; }).filter(function (h) {
        return h > sp.s && h < sp.s + sp.l;
      }));
      var picked = notes.concat([notes[0] + 12]);
      var order = [0, 1, 2, 3, 2, 1, 2, 3];
      hits.forEach(function (h, k) {
        var next = k + 1 < hits.length ? hits[k + 1] : sp.s + sp.l;
        if (style === 'picked') {
          out.push({ s: h, l: Math.min(4, sp.s + sp.l - h), notes: [picked[order[(h - barStart) / 2 % 8]]] });
        } else {
          var up = style === 'strum' && UPSTROKE[h - barStart];
          out.push({ s: h, l: style === 'beats' ? Math.min(3, next - h) : next - h,
            notes: up ? notes.slice().reverse() : notes, roll: style === 'strum' ? 0.018 : 0 });
        }
      });
    });
    return out;
  }

  /* The band's bass line: the root held, the root and the fifth, or a
     walking line of quarter notes that steps into the next chord. */
  function bassPart(bars, key, style) {
    var sp = spans(bars).filter(function (x) { return x.c >= 0; });
    var out = [];
    sp.forEach(function (x, k) {
      var ch = chordIn(x.c, key);
      var r = bassNote(ch, key);
      var fifth = r + 7 > bassHome(key) + 14 ? r - 5 : r + 7;
      if (style === 'held') {
        out.push({ s: x.s, l: x.l, notes: [r] });
      } else if (style === 'fifth') {
        out.push({ s: x.s, l: Math.min(8, x.l), notes: [r] });
        if (x.l > 8) { out.push({ s: x.s + 8, l: x.l - 8, notes: [fifth] }); }
      } else {
        var nx = sp[(k + 1) % sp.length];
        var nr = bassNote(chordIn(nx.c, key), key);
        var lead = nr === r ? fifth : nr > r ? nr - 1 : nr + 1;
        var line = x.l > 8 ? [r, r + (ch.minor ? 3 : 4), fifth, lead] : [r, lead];
        line.forEach(function (m, j) { out.push({ s: x.s + 4 * j, l: 4, notes: [m] }); });
      }
    });
    return out;
  }

  /* The beat: a wood block on every beat, or a drum on 1 and 3 with the
     wood block on 2 and 4. */
  function beatPart(bars, style) {
    var out = [];
    for (var b = 0; b < bars.length; b++) {
      for (var q = 0; q < 4; q++) {
        var s = b * STEPS + q * 4;
        if (style === 'drum') { out.push({ s: s, drum: q % 2 ? 'woodblock' : 'drum', loud: q === 0 ? 1.15 : 1 }); }
        else { out.push({ s: s, drum: 'woodblock', loud: q === 0 ? 1.3 : 0.85 }); }
      }
    }
    return out;
  }

  /* ----- Time ----- */

  /* Swing plays each beat's second eighth note late, a third of the way
     into the beat's second half, as blues and jazz do. Steps are spaced
     evenly in the music and unevenly in time: `swung` turns a step into
     the time it sounds at, in steps, and `straight` turns it back. */
  var LATE = 8 / 3;
  function swung(x, swing) {
    if (!swing) { return x; }
    var beat = Math.floor(x / 4), p = x - beat * 4;
    return beat * 4 + (p <= 2 ? p * LATE / 2 : LATE + (p - 2) * (4 - LATE) / 2);
  }
  function straight(x, swing) {
    if (!swing) { return x; }
    var beat = Math.floor(x / 4), p = x - beat * 4;
    return beat * 4 + (p <= LATE ? p * 2 / LATE : 2 + (p - LATE) * 2 / (4 - LATE));
  }

  /* A note played from step x0 to x1 while recording, as it goes into the
     loop: its start snapped to the nearest `grid` steps (0 for none) and
     its length to a whole number of them, at least one. */
  function snapNote(x0, x1, grid, total) {
    var s = grid ? Math.round(x0 / grid) * grid : Math.round(x0 * 4) / 4;
    var l = grid ? Math.max(grid, Math.round((x1 - x0) / grid) * grid) : Math.max(0.5, Math.round((x1 - x0) * 4) / 4);
    return { s: ((s % total) + total) % total, l: Math.min(l, total) };
  }

  /* ----- Chords from a recording ----- */

  /* For each half bar, how long each chord sounds in it, a chord lasting
     until the next one is played. Gives the bars back with the chord that
     sounds longest in each half, a bar split in two only when its halves
     differ. A bar where nothing was played keeps its chord. */
  function chordsFromTake(take, bars) {
    var total = bars.length * STEPS;
    var ev = take.slice().sort(function (a, b) { return a.s - b.s; });
    if (!ev.length) { return bars; }
    var halves = [];
    for (var h = 0; h < bars.length * 2; h++) { halves.push({}); }
    ev.forEach(function (e, k) {
      var end = k + 1 < ev.length ? ev[k + 1].s : ev[0].s + total;
      for (var t = e.s; t < end; t += 0.25) {
        var at = ((t % total) + total) % total;
        var hh = halves[Math.floor(at / 8)];
        hh[e.c] = (hh[e.c] || 0) + 0.25;
      }
    });
    function best(o) {
      var c = -1, most = 0;
      Object.keys(o).forEach(function (k) { if (o[k] > most) { most = o[k]; c = +k; } });
      return c;
    }
    var played = {};
    ev.forEach(function (e) { played[Math.floor(e.s / STEPS)] = true; });
    return bars.map(function (old, b) {
      var a = best(halves[2 * b]), z = best(halves[2 * b + 1]);
      if (!played[b] && a === old[0] && (old.length === 1 || z === old[1])) { return old; }
      if (a < 0 && z < 0) { return old; }
      if (a < 0) { a = z; }
      if (z < 0 || z === a) { return [a]; }
      return [a, z];
    });
  }

  /* Chords for a tune or a bass line, a half bar at a time. A chord earns
     points for each note of the tune that belongs to it, for as long as
     the note sounds, and more for a note that starts the half bar; a note
     outside it costs points, a note a half step from one of its notes
     more. The 1, 4 and 5 chords, which most simple songs use, start ahead,
     and the minor chords behind. Changing chord costs a little at a bar
     line and more in the middle of a bar, and the best path through the
     whole loop is kept, so chords change only where the tune asks. A bass
     note counts mostly as the chord's root. */
  var LIKED = [2.5, 0, -0.8, 1.8, 1.8, 0.6, -2.5];
  function fitChords(notes, bars, key, bass) {
    var total = bars.length * STEPS, halves = bars.length * 2;
    var weight = [];
    for (var h = 0; h < halves; h++) { weight.push({}); }
    notes.forEach(function (n) {
      var pc = ((n.m % 12) + 12) % 12;
      for (var t = n.s; t < n.s + n.l; t += 0.5) {
        var at = ((t % total) + total) % total, hh = Math.floor(at / 8);
        weight[hh][pc] = (weight[hh][pc] || 0) + 0.5 + (t === n.s && at % 8 === 0 ? 3 : t === n.s && at % 4 === 0 ? 1 : 0);
      }
    });
    var chords = CHORDS.map(function (c, i) { return chordIn(i, key); });
    function fit(h, i) {
      var ch = chords[i], score = LIKED[i];
      Object.keys(weight[h]).forEach(function (pc) {
        pc = +pc;
        var w = weight[h][pc];
        var near = ch.pcs.some(function (q) { var d = Math.abs(q - pc) % 12; return d === 1 || d === 11; });
        if (bass) { score += pc === ch.root ? 2 * w : ch.pcs.indexOf(pc) >= 0 ? 0.3 * w : -w; }
        else { score += ch.pcs.indexOf(pc) >= 0 ? w : near ? -1.2 * w : -0.5 * w; }
      });
      return score;
    }
    // the best path, half bar by half bar
    var best = chords.map(function (c, i) { return { score: fit(0, i) + (i === 0 ? 2 : 0), path: [i] }; });
    for (h = 1; h < halves; h++) {
      var change = h % 2 ? (bass ? 12 : 6) : 1.5;
      best = chords.map(function (c, i) {
        var top = null;
        best.forEach(function (b, j) {
          var sc = b.score + (j === i ? 0 : -change);
          if (!top || sc > top.score) { top = { score: sc, path: b.path }; }
        });
        return { score: top.score + fit(h, i), path: top.path.concat([i]) };
      });
    }
    var path = best.reduce(function (a, b) { return b.score > a.score ? b : a; }).path;
    return bars.map(function (old, b) {
      var a = path[2 * b], z = path[2 * b + 1];
      if (bass && a !== z) {
        // a bass that goes from the root to another note of the same chord,
        // as root and fifth does, stays on one chord
        var w = weight[2 * b + 1], most = -1, top = -1;
        Object.keys(w).forEach(function (pc) { if (w[pc] > most) { most = w[pc]; top = +pc; } });
        if (chords[a].pcs.indexOf(top) >= 0) { z = a; }
      }
      return a === z ? [a] : [a, z];
    });
  }

  /* The chords as numbers, each change once, the loop turned to start on
     the 1 chord if it has one, to find songs on Uke Skywalker that use
     them: Chord Quiz's progressions are named the same way. */
  function progressionName(bars) {
    var list = [];
    bars.forEach(function (cs) { cs.forEach(function (c) { if (c >= 0 && list[list.length - 1] !== c) { list.push(c); } }); });
    if (list.length > 1 && list[0] === list[list.length - 1]) { list.pop(); }
    var one = list.indexOf(0);
    if (one > 0) { list = list.slice(one).concat(list.slice(0, one)); }
    return list.map(function (c) { return CHORDS[c].n; }).join(' ');
  }

  var api = {
    CHORDS: CHORDS, KEYS: KEYS, PRESETS: PRESETS, parseChords: parseChords, parseTune: parseTune, spans: spans,
    chordIn: chordIn, voicing: voicing, chordPart: chordPart, bassPart: bassPart, beatPart: beatPart,
    swung: swung, straight: straight, snapNote: snapNote, chordsFromTake: chordsFromTake, fitChords: fitChords,
    progressionName: progressionName, melodyHome: melodyHome, bassHome: bassHome, degreeName: degreeName,
    SCALES: SCALES, scaleIn: scaleIn, homeOf: homeOf
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  /* ---------- The page ---------- */

  var app = document.getElementById('im-app');
  var opts = document.getElementById('im-options');
  if (!app || !opts || !window.MusicToys) { return; }
  var $ = function (sel) { return app.querySelector(sel); };

  var STORE = 'improv-1';
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { saved = {}; }
  function pick(v, list, d) { return list.indexOf(v) >= 0 ? v : d; }
  var ss = saved.settings || {};
  var settings = {
    key: KEYS[ss.key] !== undefined ? ss.key : 'C',
    tempo: pick(ss.tempo, ['60', '72', '84', '96', '108', '120', '132'], '84'),
    feel: pick(ss.feel, ['straight', 'swing'], 'straight'),
    chords: pick(ss.chords, ['held', 'beats', 'strum', 'picked'], 'strum'),
    bass: pick(ss.bass, ['held', 'fifth', 'walk'], 'fifth'),
    beat: pick(ss.beat, ['drum', 'click'], 'drum'),
    notes: pick({ five: 'majorpent', seven: 'major' }[ss.notes] || ss.notes, Object.keys(SCALES), 'majorpent'),
    on: pick(ss.on, ['1', '6'], '1'),
    snap: pick(ss.snap, ['1', '2', '4', '0'], '1'),
    record: pick(ss.record, ['replace', 'add'], 'replace'),
    melodySound: pick(ss.melodySound, ['bells', 'piano', 'flute', 'trumpet', 'guitar'], 'bells'),
    chordSound: pick(ss.chordSound, ['piano', 'guitar', 'bells'], 'piano'),
    bassSound: pick(ss.bassSound, ['piano', 'guitar'], 'piano')
  };
  var PARTS = ['melody', 'chords', 'bass'];
  var state = {
    preset: saved.preset || 'four',
    bars: Array.isArray(saved.bars) && saved.bars.length ? saved.bars.slice(0, MAX_BARS) : parseChords(PRESETS[0].chords),
    takes: { melody: [], chords: [], bass: [] },
    muted: { melody: false, chords: false, bass: false, beat: false },
    pad: pick(saved.pad, PARTS, 'melody'),
    tune: !!saved.tune   // the melody is a song's tune, not a recording
  };
  PARTS.forEach(function (p) { if (saved.takes && Array.isArray(saved.takes[p])) { state.takes[p] = saved.takes[p]; } });
  if (saved.muted) { Object.keys(state.muted).forEach(function (k) { state.muted[k] = !!saved.muted[k]; }); }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify({ settings: settings, preset: state.preset, bars: state.bars, takes: state.takes, muted: state.muted, pad: state.pad, tune: state.tune })); }
    catch (e) { /* private mode */ }
  }
  function total() { return state.bars.length * STEPS; }

  function ink(hex) {
    var v = [1, 3, 5].map(function (i) {
      var c = parseInt(hex.substr(i, 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    var l = 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    return 1.05 / (l + 0.05) >= (l + 0.05) / 0.0625 ? '#fff' : '#2a1a0e';
  }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ----- Sound ----- */

  var SOUND = { melody: 'melodySound', chords: 'chordSound', bass: 'bassSound' };
  function inst(part) { return settings[SOUND[part]]; }
  // the bells are a celesta, which rings an octave above the written note
  function lift(i) { return i === 'bells' ? 12 : 0; }
  var BAND_LEVEL = { melody: 0.85, chords: 0.6, bass: 0.9 };

  var drums = {};
  function loadDrums() {
    var a = window.MusicToys.audio();
    if (!a) { return; }
    ['drum', 'woodblock'].forEach(function (name) {
      if (drums[name]) { return; }
      drums[name] = fetch('sounds/rhythm/' + name + '.mp3')
        .then(function (r) { return r.arrayBuffer(); })
        .then(function (data) { return new Promise(function (ok, bad) { a.ctx.decodeAudioData(data, ok, bad); }); });
      drums[name].catch(function () { delete drums[name]; });
    });
  }
  var DRUM_LEVEL = { drum: 2.4, woodblock: 2.2 };
  function hit(name, when, loud) {
    var a = window.MusicToys.audio();
    if (!a || !drums[name]) { return; }
    drums[name].then(function (buf) {
      if (!playing) { return; }
      var src = a.ctx.createBufferSource(), g = a.ctx.createGain();
      src.buffer = buf;
      g.gain.value = DRUM_LEVEL[name] * (loud || 1);
      src.connect(g);
      g.connect(a.out);
      src.start(Math.max(when, a.ctx.currentTime));
      drumVoices.push(src);
      if (drumVoices.length > 48) { drumVoices.shift(); }
    }, function () {});
  }

  /* ----- The plan: what the band plays, by step ----- */

  var plan = [];
  function partEvents(part) {
    var take = state.takes[part];
    var replacing = rec && rec.part === part && settings.record === 'replace';
    if (take.length && !replacing) {
      return take.map(function (e) {
        return part === 'chords' ? { s: e.s, l: e.l, notes: voicing(chordIn(e.c, settings.key), CHORD_LO), roll: settings.chords === 'strum' ? 0.018 : 0 } :
          { s: e.s, l: e.l, notes: [e.m] };
      });
    }
    // the band leaves out the part you play, unless you recorded it
    if (part === state.pad || part === 'melody') { return []; }
    return part === 'chords' ? chordPart(state.bars, settings.key, settings.chords) : bassPart(state.bars, settings.key, settings.bass);
  }
  function makePlan() {
    plan = [];
    var n = total();
    for (var k = 0; k < n; k++) { plan.push([]); }
    PARTS.forEach(function (part) {
      if (state.muted[part]) { return; }
      partEvents(part).forEach(function (e) {
        e.part = part;
        var k = Math.floor(e.s);
        if (k >= 0 && k < n) { plan[k].push(e); }
      });
    });
    if (!state.muted.beat) {
      beatPart(state.bars, settings.beat).forEach(function (e) { plan[e.s].push(e); });
    }
  }

  /* ----- The clock ----- */

  var playing = false, t0 = 0, next = 0, timer = null;
  var voices = [], drumVoices = [];
  var LOOK = 0.12;
  function stepDur() { return 15 / +settings.tempo; }
  function swing() { return settings.feel === 'swing'; }
  function timeOf(x) { return t0 + swung(x, swing()) * stepDur(); }
  function stepAt(t) { return straight((t - t0) / stepDur(), swing()); }
  function ctx() { var a = window.MusicToys.audio(); return a && a.ctx; }

  function schedule(e, base) {
    var at = timeOf(base + e.s);
    if (e.drum) { hit(e.drum, at, e.loud); return; }
    var end = timeOf(base + e.s + e.l);
    var i = inst(e.part);
    e.notes.forEach(function (m, j) {
      var v = window.MusicToys.play(i, m + lift(i), at + (e.roll || 0) * j, BAND_LEVEL[e.part]);
      if (v) {
        window.MusicToys.stop(v, end, e.part === 'chords' && settings.chords === 'held' ? 0.4 : 0.12);
        voices.push({ v: v, end: end });
      }
    });
  }

  function tick() {
    var c = ctx();
    if (!playing || !c) { return; }
    var n = total();
    while (timeOf(next) < c.currentTime + LOOK) {
      if (next < 0) {
        if (next % 4 === 0) { hit('woodblock', timeOf(next), next === -STEPS ? 1.3 : 0.9); }
      } else {
        var k = ((next % n) + n) % n;
        (plan[k] || []).forEach(function (e) { schedule(e, next - k); });
      }
      next++;
    }
    var now = c.currentTime;
    voices = voices.filter(function (x) { return x.end > now - 1; });
    if (rec && stepAt(now) >= rec.end + 0.5) { finishRecording(); }
  }

  function start(countIn) {
    var c = ctx();
    if (!c) { return; }
    loadDrums();
    window.MusicToys.load(inst('chords'));
    window.MusicToys.load(inst('bass'));
    window.MusicToys.load(inst('melody'));
    makePlan();
    playing = true;
    next = countIn ? -STEPS : 0;
    t0 = c.currentTime + 0.15 + (countIn ? swung(STEPS, false) * stepDur() : 0);
    clearInterval(timer);
    timer = setInterval(tick, 25);
    tick();
    drawTransport();
  }

  function stop() {
    playing = false;
    clearInterval(timer);
    voices.forEach(function (x) { window.MusicToys.stop(x.v); });
    voices = [];
    drumVoices.forEach(function (s) { try { s.stop(); } catch (e) { /* not started */ } });
    drumVoices = [];
    if (rec) { rec = null; makePlan(); }
    drawTransport();
    drawPad();
    drawSheet();
  }

  /* A new tempo or feel keeps the loop where it is. */
  function retime(change) {
    var c = ctx();
    if (!playing || !c) { change(); return; }
    var here = stepAt(c.currentTime);
    change();
    t0 = c.currentTime - swung(here, swing()) * stepDur();
  }

  /* ----- Recording ----- */

  var rec = null;     // { part, start, end, notes: [{ x0, x1, m or c }] }
  var undo = null;    // { part, take, bars }
  var live = {};      // what is held on the pad: { id: { voices, note } }

  function grid() { return +settings.snap; }

  function record() {
    var c = ctx();
    if (rec) {
      // stopped partway, it keeps what was played; before it began, nothing changes
      if (c && stepAt(c.currentTime) >= rec.start) { rec.end = Math.min(rec.end, stepAt(c.currentTime)); finishRecording(); }
      else { rec = null; makePlan(); drawTransport(); drawSheet(); }
      return;
    }
    if (!c) { return; }
    rec = { part: state.pad, notes: [] };
    if (!playing) {
      rec.start = 0;
      start(true);
    } else {
      rec.start = Math.ceil((stepAt(c.currentTime) + 0.5) / STEPS) * STEPS;
    }
    rec.end = rec.start + total();
    makePlan();
    drawTransport();
  }

  function finishRecording() {
    var r = rec;
    rec = null;
    var n = total(), g = grid();
    var take = [];
    r.notes.forEach(function (x) {
      var x1 = x.x1 === null ? r.end : Math.min(x.x1, r.end);
      var sn = snapNote(x.x0, Math.max(x1, x.x0 + 0.25), g, n);
      var e = { s: sn.s, l: sn.l };
      if (r.part === 'chords') { e.c = x.c; } else { e.m = x.m; }
      take.push(e);
    });
    undo = { part: r.part, take: state.takes[r.part], bars: state.bars };
    state.takes[r.part] = settings.record === 'add' ? state.takes[r.part].concat(take) : take;
    if (r.part === 'melody') { state.tune = false; }
    if (r.part === 'chords' && state.takes.chords.length) {
      state.bars = chordsFromTake(state.takes.chords, state.bars);
      state.preset = 'own';
    }
    save();
    makePlan();
    // the start of the next pass may already have gone by, without these
    var c = ctx();
    if (c && playing) {
      var from = stepAt(c.currentTime + 0.01);
      [Math.floor(next / n) * n - n, Math.floor(next / n) * n].forEach(function (base) {
        plan.forEach(function (list, k) {
          list.forEach(function (e) {
            if (e.part === r.part && base + k < next && base + k >= from) { schedule(e, base); }
          });
        });
      });
    }
    drawAll();
  }

  /* ----- Playing the pad ----- */

  function padStart(id, note) {
    var i = inst(state.pad);
    var midis = state.pad === 'chords' ? voicing(chordIn(note, settings.key), CHORD_LO) : [note];
    var vs = [];
    midis.forEach(function (m) { var v = window.MusicToys.play(i, m + lift(i)); if (v) { vs.push(v); } });
    var h = { voices: vs, note: note, rec: null };
    var c = ctx();
    if (rec && playing && c) {
      var x = stepAt(c.currentTime);
      var g = grid() || 0.5;
      if (x >= rec.start - g / 2 && x < rec.end - g / 2) {
        h.rec = { x0: x, x1: null };
        if (state.pad === 'chords') { h.rec.c = note; } else { h.rec.m = note; }
        rec.notes.push(h.rec);
        drawSheet();
      }
    }
    live[id] = h;
    lightPad();
  }
  function padEnd(id) {
    var h = live[id];
    if (!h) { return; }
    delete live[id];
    var c = ctx();
    if (h.rec && c) { h.rec.x1 = stepAt(c.currentTime); drawSheet(); }
    h.voices.forEach(function (v) { window.MusicToys.stop(v); });
    lightPad();
  }
  function letGoAll() { Object.keys(live).forEach(padEnd); }

  /* ----- Drawing: the sheet ----- */

  var sheet = $('.im-sheet');
  var PER_LINE = 4, BAR_W = 100;
  var LANE = { chordY: 2, chordH: 20, melY: 26, melH: 34, bassY: 64, bassH: 16 }, LINE_H = 86;
  var editing = null;   // { bar, half }

  function laneNotes(part) {
    if (part === 'chords') { return []; }
    var take = state.takes[part];
    var replacing = rec && rec.part === part && settings.record === 'replace';
    var list = take.length && !replacing ? take.map(function (e) { return { s: e.s, l: e.l, m: e.m, mine: true }; }) :
      part === 'bass' && state.pad !== 'bass' ? bassPart(state.bars, settings.key, settings.bass).map(function (e) { return { s: e.s, l: e.l, m: e.notes[0] }; }) : [];
    if (rec && rec.part === part) {
      var n = total(), c = ctx(), now = c ? stepAt(c.currentTime) : rec.start;
      rec.notes.forEach(function (x) {
        var sn = snapNote(x.x0, Math.max(x.x1 === null ? now : x.x1, x.x0 + 0.25), grid(), n);
        list.push({ s: sn.s, l: sn.l, m: x.m, fresh: true });
      });
    }
    return list;
  }

  function drawSheet() {
    var bars = state.bars, n = bars.length;
    var lines = Math.ceil(n / PER_LINE);
    var w = PER_LINE * BAR_W, h = lines * LINE_H;
    var o = ['<svg viewBox="-1 -1 ' + (w + 2) + ' ' + (h + 2) + '" role="img" aria-label="The loop: ' +
      esc(bars.map(function (cs) { return cs.map(function (c) { return c < 0 ? 'no chord' : chordIn(c, settings.key).name; }).join(' and '); }).join(', ')) + '">'];
    var X = function (step) { return (Math.floor(step / STEPS) % PER_LINE) * BAR_W + (step % STEPS) * BAR_W / STEPS; };
    var Y = function (step) { return Math.floor(step / STEPS / PER_LINE) * LINE_H; };
    for (var b = 0; b < n; b++) {
      var x = (b % PER_LINE) * BAR_W, y = Y(b * STEPS);
      o.push('<rect class="im-bar" x="' + x + '" y="' + y + '" width="' + BAR_W + '" height="' + (LINE_H - 4) + '"/>');
      for (var q = 1; q < 4; q++) { o.push('<line class="im-beat" x1="' + (x + q * 25) + '" x2="' + (x + q * 25) + '" y1="' + (y + LANE.melY) + '" y2="' + (y + LINE_H - 6) + '"/>'); }
    }
    var dimChords = state.muted.chords || (state.pad === 'chords' && !state.takes.chords.length);
    spans(bars).forEach(function (sp) {
      var x = X(sp.s) + 1.5, y = Y(sp.s) + LANE.chordY, wd = sp.l * BAR_W / STEPS - 3;
      var ch = sp.c >= 0 ? chordIn(sp.c, settings.key) : null;
      var on = editing && editing.bar === sp.bar && (sp.half < 0 || editing.half === sp.half);
      o.push('<g class="im-chord' + (on ? ' is-editing' : '') + (dimChords ? ' is-dim' : '') + '" data-bar="' + sp.bar + '" data-half="' + sp.half + '">' +
        '<rect x="' + x + '" y="' + y + '" width="' + wd + '" height="' + LANE.chordH + '" rx="4" fill="' + (ch ? ch.color : '#e9e4dc') + '"/>' +
        '<text x="' + (x + wd / 2) + '" y="' + (y + 15) + '" fill="' + (ch ? ink(ch.color) : '#8a7f70') + '">' + (ch ? esc(ch.name) : '–') + '</text></g>');
    });
    [['melody', LANE.melY, LANE.melH, melodyHome(settings.key)], ['bass', LANE.bassY, LANE.bassH, bassHome(settings.key)]].forEach(function (L) {
      var part = L[0], top = L[1], hgt = L[2], lo = L[3];
      var dim = state.muted[part];
      laneNotes(part).forEach(function (e) {
        var pos = Math.max(0, Math.min(1, (e.m - lo) / 24));
        var segs = [];
        var s = e.s, left = e.l, nTot = total();
        while (left > 0) {   // a note running past the end of a line goes on in the next
          var room = STEPS - (s % STEPS);
          var take = Math.min(left, room);
          segs.push([s % nTot, take]);
          s += take; left -= take;
        }
        segs.forEach(function (sg) {
          var x = X(sg[0]), y = Y(sg[0]) + top + (1 - pos) * (hgt - 3);
          o.push('<rect class="im-note' + (e.mine || e.fresh ? '' : ' is-band') + (e.fresh ? ' is-fresh' : '') + (dim ? ' is-dim' : '') +
            '" x="' + (x + 0.5) + '" y="' + y + '" width="' + Math.max(1.5, sg[1] * BAR_W / STEPS - 1) + '" height="3" rx="1.2" fill="' + COLORS[((e.m % 12) + 12) % 12] + '"/>');
        });
      });
    });
    o.push('<line class="im-head" x1="0" x2="0" y1="0" y2="' + (LINE_H - 4) + '" visibility="hidden"/>');
    o.push('</svg>');
    sheet.innerHTML = o.join('');
    head = sheet.querySelector('.im-head');
    drawSongs();
  }
  var head = null;

  sheet.addEventListener('click', function (e) {
    var g = e.target.closest && e.target.closest('.im-chord');
    if (!g) { return; }
    var bar = +g.getAttribute('data-bar'), half = +g.getAttribute('data-half');
    editing = editing && editing.bar === bar && editing.half === Math.max(0, half) ? null : { bar: bar, half: Math.max(0, half) };
    drawSheet();
    drawEditor();
  });

  /* ----- Drawing: changing a bar ----- */

  var editor = $('.im-edit');
  function drawEditor() {
    if (!editing || editing.bar >= state.bars.length) { editing = null; editor.hidden = true; return; }
    var cs = state.bars[editing.bar];
    var split = cs.length > 1;
    var now = cs[split ? editing.half : 0];
    editor.hidden = false;
    editor.innerHTML =
      '<div class="im-edit-head"><b>Bar ' + (editing.bar + 1) + (split ? (editing.half ? ', second half' : ', first half') : '') + '</b>' +
      '<button type="button" class="im-small" data-edit="done">Done</button></div>' +
      '<div class="im-edit-chords">' + CHORDS.map(function (c, i) {
        var ch = chordIn(i, settings.key);
        return '<button type="button" data-edit="chord" data-c="' + i + '" aria-pressed="' + (now === i) + '" style="--k:' + ch.color + ';--k-on:' + ink(ch.color) + '">' +
          '<b>' + ch.name + '</b><span>' + ch.number + '</span></button>';
      }).join('') + '<button type="button" data-edit="chord" data-c="-1" aria-pressed="' + (now === -1) + '" class="im-none"><b>–</b><span>none</span></button></div>' +
      '<div class="im-edit-more">' +
      '<button type="button" class="im-small" data-edit="split">' + (split ? 'One chord in this bar' : 'Two chords in this bar') + '</button>' +
      '<button type="button" class="im-small" data-edit="add"' + (state.bars.length >= MAX_BARS ? ' disabled' : '') + '>Add a bar after it</button>' +
      '<button type="button" class="im-small" data-edit="remove"' + (state.bars.length <= 1 ? ' disabled' : '') + '>Take this bar out</button></div>';
  }

  /* Moves every recording to fit a bar put in or taken out at `bar`. */
  function shiftTakes(bar, by) {
    var at = bar * STEPS;
    PARTS.forEach(function (p) {
      state.takes[p] = state.takes[p].filter(function (e) { return by > 0 || e.s < at || e.s >= at + STEPS; })
        .map(function (e) { var c = {}; Object.keys(e).forEach(function (k) { c[k] = e[k]; }); if (c.s >= at + (by > 0 ? 0 : STEPS)) { c.s += by * STEPS; } return c; });
    });
  }

  editor.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b || !editing) { return; }
    var what = b.dataset.edit, bar = editing.bar;
    var cs = state.bars[bar].slice();
    undo = null;
    if (what === 'done') { editing = null; drawSheet(); drawEditor(); return; }
    if (what === 'chord') {
      var c = +b.dataset.c;
      var k = cs.length > 1 ? editing.half : 0;
      cs[k] = c;
      // a recording of chords takes the new chord where it played the old one
      var lo = bar * STEPS + (cs.length > 1 ? k * 8 : 0), hi = lo + STEPS / cs.length;
      state.takes.chords = state.takes.chords.filter(function (x) { return c >= 0 || x.s < lo || x.s >= hi; })
        .map(function (x) { return x.s >= lo && x.s < hi ? { s: x.s, l: x.l, c: c } : x; });
      state.bars[bar] = cs;
      if (c >= 0 && cs.length > 1 && editing.half === 0) { editing.half = 1; }
      else if (c >= 0 && bar + 1 < state.bars.length) { editing = { bar: bar + 1, half: 0 }; }
      // a tap plays the chord, so it can be heard before the band reaches it
      if (c >= 0 && !playing) {
        var i = inst('chords');
        voicing(chordIn(c, settings.key), CHORD_LO).forEach(function (m) {
          var v = window.MusicToys.play(i, m + lift(i));
          if (v) { setTimeout(function () { window.MusicToys.stop(v); }, 700); }
        });
      }
    } else if (what === 'split') {
      state.bars[bar] = cs.length > 1 ? [cs[0]] : [cs[0], cs[0]];
      editing.half = 0;
    } else if (what === 'add') {
      state.bars.splice(bar + 1, 0, cs.slice());
      shiftTakes(bar + 1, 1);
      editing = { bar: bar + 1, half: 0 };
    } else if (what === 'remove') {
      state.bars.splice(bar, 1);
      shiftTakes(bar, -1);
      editing = state.bars.length ? { bar: Math.min(bar, state.bars.length - 1), half: 0 } : null;
    }
    state.preset = 'own';
    save();
    makePlan();
    drawAll();
  });

  /* ----- Drawing: the band, the controls and the pad ----- */

  var presetSel = $('.im-preset');
  function drawPresets() {
    presetSel.innerHTML = (state.preset === 'own' ? '<option value="own">Your own chords</option>' : '') +
      PRESETS.map(function (p) { return '<option value="' + p.id + '">' + esc(p.name) + '</option>'; }).join('');
    presetSel.value = state.preset;
    $('.im-keyname').textContent = 'Key of ' + keyName(settings.key) +
      (settings.on === '6' ? ' · ' + scaleIn(settings.key, 'natural', '6').name.replace(' natural', '') : '');
  }
  presetSel.addEventListener('change', function () {
    var p = PRESETS.filter(function (x) { return x.id === presetSel.value; })[0];
    if (!p) { return; }
    var mine = state.takes.chords.length || state.takes.bass.length || (state.takes.melody.length && !state.tune);
    if (mine && !window.confirm('Starting from ' + p.name + ' takes away what you recorded. Go ahead?')) {
      presetSel.value = state.preset;
      return;
    }
    loadPreset(p);
  });
  function loadPreset(p) {
    undo = null;
    editing = null;
    state.preset = p.id;
    state.bars = parseChords(p.chords);
    state.takes = { melody: p.tune ? parseTune(p.tune, melodyHome(settings.key) - 60) : [], chords: [], bass: [] };
    state.tune = !!p.tune;
    if (p.tune) { state.muted.melody = false; }
    retime(function () { settings.feel = p.swing ? 'swing' : 'straight'; });
    // a loop that starts on the 6m chord is in the minor key, and its scales
    // start there; the scale changes to the one with the same notes
    var on = state.bars[0][0] === NUMBER['6m'] ? '6' : '1';
    if (on !== settings.on) {
      var swap = on === '6' ? { majorpent: 'minorpent', major: 'natural', mixolydian: 'dorian' } :
        { minorpent: 'majorpent', natural: 'major', dorian: 'mixolydian' };
      settings.notes = swap[settings.notes] || settings.notes;
      settings.on = on;
    }
    save();
    makePlan();
    drawAll();
  }

  var band = $('.im-band');
  var PART_NAME = { melody: 'Melody', chords: 'Chords', bass: 'Bass', beat: 'Beat' };
  var STYLE_NAME = {
    chords: { held: 'held', beats: 'on the beat', strum: 'strummed', picked: 'picked' },
    bass: { held: 'long notes', fifth: 'root and fifth', walk: 'walking' }
  };
  function bandText(part) {
    if (part === 'beat') { return settings.beat === 'drum' ? 'drum' : 'click'; }
    var take = state.takes[part].length;
    if (take) { return part === 'melody' && state.tune ? 'the tune' : 'your recording'; }
    if (part === state.pad) { return 'you play it'; }
    if (part === 'melody') { return 'nothing yet'; }
    return STYLE_NAME[part][settings[part]];
  }
  function drawBand() {
    band.innerHTML = '<span class="im-label">Band</span>' + ['melody', 'chords', 'bass', 'beat'].map(function (p) {
      var has = p !== 'beat' && state.takes[p].length > 0;
      return '<span class="im-chip">' +
        '<button type="button" class="im-chip-on" data-mute="' + p + '" aria-pressed="' + !state.muted[p] + '">' +
        '<b>' + PART_NAME[p] + '</b><span>' + (state.muted[p] ? 'off' : bandText(p)) + '</span></button>' +
        (has ? '<button type="button" class="im-chip-x" data-clear="' + p + '" aria-label="Clear the ' + PART_NAME[p].toLowerCase() + ' recording">×</button>' : '') +
        '</span>';
    }).join('') +
      (state.takes.melody.length || state.takes.bass.length ?
        '<button type="button" class="im-small im-fit" data-fit="1">Find chords for the ' + (state.takes.bass.length ? 'bass' : 'tune') + '</button>' : '');
  }
  band.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) { return; }
    if (b.dataset.mute) { state.muted[b.dataset.mute] = !state.muted[b.dataset.mute]; }
    if (b.dataset.clear) {
      undo = { part: b.dataset.clear, take: state.takes[b.dataset.clear], bars: state.bars };
      state.takes[b.dataset.clear] = [];
      if (b.dataset.clear === 'melody') { state.tune = false; }
    }
    if (b.dataset.fit) {
      var bass = state.takes.bass.length > 0;
      undo = { part: 'chords', take: state.takes.chords, bars: state.bars };
      state.bars = fitChords(bass ? state.takes.bass : state.takes.melody, state.bars, settings.key, bass);
      state.takes.chords = [];
      state.preset = 'own';
    }
    save();
    makePlan();
    drawAll();
  });

  var transport = $('.im-transport');
  var status = $('.im-status');
  function drawTransport() {
    var play = transport.querySelector('[data-go="play"]');
    play.innerHTML = playing ? '■ Stop' : '▶ Play';
    play.setAttribute('aria-pressed', String(playing));
    var r = transport.querySelector('[data-go="record"]');
    r.innerHTML = rec ? '■ Stop recording' : '● Record ' + (state.pad === 'chords' ? 'chords' : state.pad === 'bass' ? 'bass' : 'melody');
    r.classList.toggle('is-on', !!rec);
    transport.querySelector('[data-go="undo"]').hidden = !undo;
    if (!playing) { status.textContent = 'Bar 1 of ' + state.bars.length; }
  }
  transport.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) { return; }
    var go = b.dataset.go;
    if (go === 'play') { if (playing) { stop(); } else { start(false); } }
    if (go === 'record') { record(); }
    if (go === 'undo' && undo) {
      if (undo.part === 'melody') { state.tune = false; }
      state.takes[undo.part] = undo.take;
      state.bars = undo.bars;
      undo = null;
      state.preset = 'own';
      save();
      makePlan();
      drawAll();
    }
  });

  var you = $('.im-you');
  function drawYou() {
    you.querySelectorAll('[data-pad]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.pad === state.pad)); });
  }
  you.addEventListener('click', function (e) {
    var b = e.target.closest('[data-pad]');
    if (!b || b.dataset.pad === state.pad) { return; }
    letGoAll();
    if (rec) { rec = null; }
    state.pad = b.dataset.pad;
    save();
    makePlan();
    drawAll();
  });

  /* The pad: for a melody or a bass line, two rows of the key's notes,
     the higher row above, each row from the home note to the one an octave
     up; for chords, the key's seven chords. */
  var pad = $('.im-pad');
  var ROW_KEYS = ['QWERTYUIO', 'ASDFGHJKL'];
  function padRows() {
    var sc = state.pad === 'bass' ? scaleIn(settings.key, 'major', '1') : scaleIn(settings.key, settings.notes, settings.on);
    var home = state.pad === 'bass' ? bassHome(settings.key) : homeOf(sc.pc);
    var top = sc.notes.concat([{ up: 12, letter: sc.letter }]);
    return [12, 0].map(function (up) {
      return top.map(function (n) { var m = home + up + n.up; return { m: m, name: spell(n.letter, m % 12) }; });
    });
  }
  function drawPad() {
    pad.className = 'im-pad im-pad-' + state.pad;
    if (state.pad === 'chords') {
      pad.innerHTML = '<div class="im-row">' + CHORDS.map(function (c, i) {
        var ch = chordIn(i, settings.key);
        return '<button type="button" class="im-key im-chordkey" data-note="' + i + '" style="--k:' + ch.color + ';--k-on:' + ink(ch.color) + '"' +
          ' aria-label="' + ch.name + '"><b>' + ch.name + '</b><span>' + ch.number + '</span><kbd aria-hidden="true">' + (i + 1) + '</kbd></button>';
      }).join('') + '</div>';
    } else {
      pad.innerHTML = padRows().map(function (row, r) {
        return '<div class="im-row" style="--n:' + row.length + '">' + row.map(function (k, j) {
          var pc = k.m % 12;
          var name = k.name;
          return '<button type="button" class="im-key" data-note="' + k.m + '" style="--k:' + COLORS[pc] + ';--k-on:' + ink(COLORS[pc]) + '"' +
            ' aria-label="' + name + '"><b>' + name + '</b><kbd aria-hidden="true">' + ROW_KEYS[r].charAt(j) + '</kbd></button>';
        }).join('') + '</div>';
      }).join('');
    }
    var label = you.querySelector('.im-scale');
    label.textContent = state.pad === 'melody' ? scaleIn(settings.key, settings.notes, settings.on).name : '';
    lightPad();
  }

  /* The chord sounding now, and the notes and chord on the pad that fit it. */
  var nowChord = null;
  function lightPad() {
    var held = {};
    Object.keys(live).forEach(function (k) { held[live[k].note] = true; });
    var ch = nowChord !== null && nowChord >= 0 ? chordIn(nowChord, settings.key) : null;
    pad.querySelectorAll('.im-key').forEach(function (b) {
      var n = +b.dataset.note;
      b.classList.toggle('is-on', !!held[n]);
      var fit = !!ch && (state.pad === 'chords' ? n === ch.i : ch.pcs.indexOf(n % 12) >= 0);
      b.classList.toggle('is-fit', fit);
      b.classList.toggle('is-root', !!ch && state.pad !== 'chords' && n % 12 === ch.root);
    });
    $('.im-now').innerHTML = ch ? '<b style="color:' + ch.color + '">' + esc(ch.name) + '</b>' : '';
  }

  /* The playhead, the count-in, and the chord to light, every frame. */
  function frame() {
    requestAnimationFrame(frame);
    var c = ctx();
    var sp = spans(state.bars);
    var chordNow = null;
    if (playing && c) {
      var x = stepAt(c.currentTime - (c.outputLatency || 0));
      var n = total();
      if (x < 0) {
        status.textContent = 'Get ready: ' + Math.min(4, Math.ceil(-x / 4));
        if (head) { head.setAttribute('visibility', 'hidden'); }
      } else {
        var at = x % n;
        var bar = Math.floor(at / STEPS);
        if (head) {
          var px = (bar % PER_LINE) * BAR_W + (at % STEPS) * BAR_W / STEPS, py = Math.floor(bar / PER_LINE) * LINE_H;
          head.setAttribute('x1', px); head.setAttribute('x2', px);
          head.setAttribute('y1', py); head.setAttribute('y2', py + LINE_H - 4);
          head.setAttribute('visibility', 'visible');
        }
        var s = spanAt(sp, at);
        chordNow = s ? s.c : null;
        if (rec && x < rec.start) { status.textContent = 'Recording in ' + Math.ceil((rec.start - x) / 4) + '…'; }
        else if (rec) { status.textContent = 'Recording: bar ' + (Math.floor((x - rec.start) / STEPS) + 1) + ' of ' + state.bars.length; }
        else { status.textContent = 'Bar ' + (bar + 1) + ' of ' + state.bars.length; }
        if (rec && rec.notes.length && Object.keys(live).length) { drawSheetSoon(); }
      }
    } else {
      if (head) { head.setAttribute('visibility', 'hidden'); }
      var first = sp[0];
      chordNow = editing ? state.bars[editing.bar][state.bars[editing.bar].length > 1 ? editing.half : 0] : first ? first.c : null;
    }
    if (chordNow !== nowChord) { nowChord = chordNow; lightPad(); }
  }
  var sheetDue = 0;
  function drawSheetSoon() {
    var t = Date.now();
    if (t - sheetDue > 120) { sheetDue = t; drawSheet(); }
  }

  /* Songs on Uke Skywalker with these chords, as in Chord Quiz. */
  var songs = $('.im-songs');
  function drawSongs() {
    var name = progressionName(state.bars);
    var p = PRESETS.filter(function (x) { return x.id === state.preset; })[0];
    var list = (window.ChordSongs || {})[p && p.uke ? p.uke : name] || [];
    list = list.filter(function (s) { return s.kids; }).slice(0, 4);
    songs.innerHTML = list.length ? 'Songs with these chords, on Uke Skywalker: ' + list.map(function (s) {
      return '<a href="' + esc(s.u) + '" target="_blank" rel="noopener">' + esc(s.t) + '</a>';
    }).join(', ') + '.' : '';
  }

  function drawAll() { drawPresets(); drawSheet(); drawEditor(); drawBand(); drawTransport(); drawYou(); drawPad(); drawSettings(); }

  /* ----- Touch, mouse and keys ----- */

  pad.addEventListener('pointerdown', function (e) {
    var b = e.target.closest('.im-key');
    if (!b) { return; }
    e.preventDefault();
    if (b.hasPointerCapture && b.hasPointerCapture(e.pointerId)) { b.releasePointerCapture(e.pointerId); }
    padEnd('p' + e.pointerId);
    padStart('p' + e.pointerId, +b.dataset.note);
  });
  /* Sliding a finger onto another key plays that one. */
  pad.addEventListener('pointermove', function (e) {
    var id = 'p' + e.pointerId, h = live[id];
    if (!h) { return; }
    var el = document.elementFromPoint(e.clientX, e.clientY);
    var b = el && el.closest ? el.closest('.im-key') : null;
    if (!b || +b.dataset.note === h.note) { return; }
    padEnd(id);
    padStart(id, +b.dataset.note);
  });
  ['pointerup', 'pointercancel'].forEach(function (t) {
    document.addEventListener(t, function (e) { padEnd('p' + e.pointerId); });
  });
  pad.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) { return; }
    var t = e.target;
    if (t.closest && t.closest('input, textarea, select')) { return; }
    if (e.code === 'Space') {
      if (t.closest && t.closest('button')) { return; }
      e.preventDefault();
      if (playing) { stop(); } else { start(false); }
      return;
    }
    var m = /^(?:Digit|Key)(.)$/.exec(e.code || '');
    if (!m) { return; }
    var note = null;
    if (state.pad === 'chords') {
      var i = '1234567'.indexOf(m[1]);
      if (i < 0) { i = 'ASDFGHJ'.indexOf(m[1]); }
      if (i >= 0) { note = i; }
    } else {
      var rows = padRows();
      for (var r = 0; r < 2; r++) {
        var j = ROW_KEYS[r].indexOf(m[1]);
        if (j >= 0 && j < rows[r].length) { note = rows[r][j].m; }
      }
    }
    if (note === null) { return; }
    e.preventDefault();
    padStart('k' + e.code, note);
  });
  document.addEventListener('keyup', function (e) { padEnd('k' + e.code); });
  window.addEventListener('blur', letGoAll);
  document.addEventListener('visibilitychange', function () { if (document.hidden) { letGoAll(); if (playing) { stop(); } } });

  /* ----- Settings ----- */

  var NAMES = Object.keys(settings);
  function drawSettings() {
    // the two places a scale can start, named in the key
    opts.querySelectorAll('[data-on]').forEach(function (b) {
      var at = b.dataset.on;
      b.textContent = spell((LETTERS.indexOf(settings.key.charAt(0)) + (at === '6' ? 5 : 0)) % 7, (KEYS[settings.key] + (at === '6' ? 9 : 0)) % 12) +
        (at === '6' ? ', the 6: minor key' : ', the 1: major key');
    });
    NAMES.forEach(function (k) {
      opts.querySelectorAll('[data-' + k.toLowerCase() + ']').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.getAttribute('data-' + k.toLowerCase()) === settings[k]));
      });
    });
  }
  opts.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) { return; }
    var k = NAMES.filter(function (n) { return b.hasAttribute('data-' + n.toLowerCase()); })[0];
    if (!k) { return; }
    var v = b.getAttribute('data-' + k.toLowerCase());
    if (k === 'key' && v !== settings.key) {
      // recordings move with the key
      var dm = melodyHome(v) - melodyHome(settings.key), db = bassHome(v) - bassHome(settings.key);
      state.takes.melody = state.takes.melody.map(function (x) { return { s: x.s, l: x.l, m: x.m + dm }; });
      state.takes.bass = state.takes.bass.map(function (x) { return { s: x.s, l: x.l, m: x.m + db }; });
    }
    letGoAll();
    if (k === 'tempo' || k === 'feel') { retime(function () { settings[k] = v; }); } else { settings[k] = v; }
    if (k === SOUND.melody || k === SOUND.chords || k === SOUND.bass) { window.MusicToys.load(v); }
    save();
    makePlan();
    drawAll();
  });

  drawAll();
  requestAnimationFrame(frame);
})();
