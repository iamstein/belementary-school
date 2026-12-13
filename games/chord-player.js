/* Chord Player: one strip for each chord in a key, as in GarageBand's
   chord strips and the Omnichord. The top part of a strip plays its root
   alone, high, for a melody; the next three play the chord high, in the
   middle and low; the bottom part plays its bass note alone. Holding one strip's bass and playing another strip's chord plays
   a chord over a different bass note, as an accordion's bass and chord
   buttons do. The rules are in the pure functions at the top, which load
   in Node; the rest plays through MusicToys. */
(function () {
  'use strict';

  /* The chords, by number: half steps above the key's home note, how far
     up the scale the root is (deg, counting the home note as 0, so the
     root's letter can be counted from the key's: in E♭ the 4 is A♭, not
     G♯), and whether minor (m) or diminished (dim). A major key has the
     same numbers as Chord Quiz, with the ♭7 in place of the seldom-played
     diminished 7. A minor key counts from its own home note: the chords
     of the natural minor scale, with the 5 major, as most songs in a minor
     key play it, since its third leads up to home. */
  var CHORD_SETS = {
    major: [
      { n: '1', at: 0, deg: 0 }, { n: '2m', at: 2, deg: 1, q: 'm' }, { n: '3m', at: 4, deg: 2, q: 'm' },
      { n: '4', at: 5, deg: 3 }, { n: '5', at: 7, deg: 4 }, { n: '6m', at: 9, deg: 5, q: 'm' }, { n: 'b7', at: 10, deg: 6 }
    ],
    minor: [
      { n: '1m', at: 0, deg: 0, q: 'm' }, { n: '2°', at: 2, deg: 1, q: 'dim' }, { n: 'b3', at: 3, deg: 2 },
      { n: '4m', at: 5, deg: 3, q: 'm' }, { n: '5', at: 7, deg: 4 }, { n: 'b6', at: 8, deg: 5 }, { n: 'b7', at: 10, deg: 6 }
    ]
  };
  var CHORDS = CHORD_SETS.major;
  /* All twelve keys, by their home note. A minor key on a black key is
     named as music usually names it: C♯, D♯ and G♯ minor, but E♭, A♭ and
     D♭ major. */
  var KEYS = { C: 0, Db: 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11,
               'C#': 1, 'D#': 3, 'G#': 8 };
  var MINOR_NAME = { Db: 'C#', Eb: 'D#', Ab: 'G#' };
  function spelledKey(key, mode) { return mode === 'minor' && MINOR_NAME[key] ? MINOR_NAME[key] : key; }
  var LETTERS = 'CDEFGAB', NATURAL = [0, 2, 4, 5, 7, 9, 11];
  /* Colours of the bells, by note, as on every page of the site. */
  var COLORS = ['#e0352b', '#ec5f2a', '#f08c25', '#f5b301', '#f2d91c', '#8cc63f',
                '#3fae57', '#1fa39a', '#2f86c9', '#6c4fb5', '#a24bb0', '#d6418a'];
  /* Where each part of a strip plays: the chord's three notes within the
     octave from this note up, or the bass note within the octave below C3.
     The top note is placed by the key instead: see notesFor. */
  var PARTS = { high: 72, mid: 60, low: 48, bass: 36 };

  /* A note's name from its letter, and the sharp or flat that brings that
     letter to the note. */
  function spell(letter, pc) {
    var d = ((pc - NATURAL[letter] + 18) % 12) - 6;
    return LETTERS[letter] + (d === 1 ? '♯' : d === -1 ? '♭' : d === 2 ? '𝄪' : d === -2 ? '𝄫' : '');
  }
  function keyName(key) { return key.replace('b', '♭').replace('#', '♯'); }
  function noteName(c, key) {
    return spell((LETTERS.indexOf(key.charAt(0)) + c.deg) % 7, (KEYS[key] + c.at) % 12);
  }

  /* A chord in a key, the key as it is spelled: its root, name, notes and
     colour. */
  function chordIn(c, key) {
    var root = (KEYS[key] + c.at) % 12;
    return {
      n: c.n, number: c.n.replace('b', '♭'), root: root, at: c.at,
      note: noteName(c, key),
      name: noteName(c, key) + (c.q === 'm' ? 'm' : c.q === 'dim' ? '°' : ''),
      pcs: [root, (root + (c.q ? 3 : 4)) % 12, (root + (c.q === 'dim' ? 6 : 7)) % 12],
      color: COLORS[root]
    };
  }

  /* The MIDI notes for one part of a strip. A chord part puts each of the
     chord's notes in the octave starting at that part's note, which gives
     whichever inversion falls there, so neighbouring chords move little. */
  function notesFor(ch, part) {
    /* The top note is the chord's root alone, counted up from the key's
       home note, which sits between F♯4 and F5, so across the strips the
       top notes climb the key's scale in the range a tune is sung in. */
    if (part === 'top') {
      var home = (ch.root - ch.at + 12) % 12;
      return [(home <= 5 ? 72 : 60) + home + ch.at];
    }
    var lo = PARTS[part];
    if (part === 'bass') { return [lo + ((ch.root - lo % 12) + 12) % 12]; }
    return ch.pcs.map(function (pc) { return lo + ((pc - lo % 12) + 12) % 12; }).sort(function (a, b) { return a - b; });
  }

  var api = { CHORDS: CHORDS, CHORD_SETS: CHORD_SETS, KEYS: KEYS, spelledKey: spelledKey, chordIn: chordIn, notesFor: notesFor, noteName: noteName };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  /* ---------- The page ---------- */

  var root = document.getElementById('cp-player');
  var opts = document.getElementById('cp-options');
  if (!root || !opts || !window.MusicToys) { return; }

  var STORE = 'chord-player-1';
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { saved = {}; }
  var settings = {
    key: KEYS[saved.key] !== undefined && !/^(C#|D#|G#)$/.test(saved.key) ? saved.key : 'C',
    mode: saved.mode === 'minor' ? 'minor' : 'major',
    sound: ['bells', 'guitar'].indexOf(saved.sound) >= 0 ? saved.sound : 'piano',
    bass: saved.bass === 'own' ? 'own' : 'with',
    strum: saved.strum === 'strum' ? 'strum' : 'together',
    ring: saved.ring === 'ring' ? 'ring' : 'held'
  };
  function save() { try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch (e) { /* private mode */ } }

  var strips = root.querySelector('.cp-strips');
  var shown = root.querySelector('.cp-now');
  var chords = [];

  function ink(hex) {
    var v = [1, 3, 5].map(function (i) {
      var c = parseInt(hex.substr(i, 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    var l = 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    return 1.05 / (l + 0.05) >= (l + 0.05) / 0.0625 ? '#fff' : '#2a1a0e';
  }

  /* The computer keys for each part; the top notes are Shift with 1 to 7. */
  var KEYS_ROW = { top: '1234567', high: 'QWERTYU', mid: '1234567', low: 'ASDFGHJ', bass: 'ZXCVBNM' };
  function drawStrips() {
    var key = spelledKey(settings.key, settings.mode);
    chords = CHORD_SETS[settings.mode].map(function (c) { return chordIn(c, key); });
    strips.innerHTML = chords.map(function (ch, i) {
      var style = ' style="--cp:' + ch.color + ';--cp-on:' + ink(ch.color) + '"';
      var part = function (p, label) {
        return '<button type="button" class="cp-part cp-' + p + '" data-i="' + i + '" data-part="' + p + '"' +
          ' aria-label="' + ch.name + ', ' + label + '">' +
          (p === 'mid' ? '<b>' + ch.name + '</b><span>' + ch.number + '</span>' : p === 'bass' ? '<b>' + ch.note + '</b><span>bass</span>' :
            p === 'top' ? '<b>' + ch.note + '</b><span>top</span>' :
            '<i aria-hidden="true">' + (p === 'high' ? '▲' : '▼') + '</i>') +
          '<kbd aria-hidden="true">' + (p === 'top' ? '⇧' : '') + KEYS_ROW[p].charAt(i) + '</kbd></button>';
      };
      return '<div class="cp-strip"' + style + '>' + part('top', 'top note') + part('high', 'high') + part('mid', 'middle') +
        part('low', 'low') + part('bass', 'bass note') + '</div>';
    }).join('');
  }

  /* ----- Sound ----- */

  /* What is held down: each finger, mouse or key, with its part and the
     voices it started. */
  var held = {};
  var ringing = [];   // voices left to ring, with Let ring on

  function stopVoices(list) { list.forEach(function (v) { window.MusicToys.stop(v); }); }

  function bassHeld(except) {
    return Object.keys(held).some(function (k) { return k !== except && held[k].part === 'bass'; });
  }

  function start(id, i, part) {
    var ch = chords[i];
    if (!ch) { return; }
    var notes = notesFor(ch, part);
    var single = part === 'bass' || part === 'top';
    // a chord's own bass note, unless a bass is held to go under it instead
    if (!single && settings.bass === 'with' && !bassHeld(id)) { notes = notesFor(ch, 'bass').concat(notes); }
    if (settings.ring === 'ring' && !single) { stopVoices(ringing); ringing = []; }
    var h = { i: i, part: part, voices: [], timers: [] };
    held[id] = h;
    notes.forEach(function (m, k) {
      var go = function () {
        var v = window.MusicToys.play(settings.sound, settings.sound === 'bells' ? m + 12 : m);
        if (v) { h.voices.push(v); if (settings.ring === 'ring') { ringing.push(v); } }
      };
      if (settings.strum === 'strum' && k) { h.timers.push(setTimeout(go, k * 35)); } else { go(); }
    });
    show();
  }

  function end(id) {
    var h = held[id];
    if (!h) { return; }
    delete held[id];
    if (settings.ring === 'held') { h.timers.forEach(clearTimeout); stopVoices(h.voices); }
    show();
  }

  /* The name of what is playing: a chord over another strip's bass is
     written chord/bass, as C/G. A top note on its own is named by itself. */
  function show() {
    var chord = null, bass = null, top = null;
    Object.keys(held).forEach(function (k) {
      var h = held[k];
      if (h.part === 'bass') { bass = chords[h.i]; } else if (h.part === 'top') { top = chords[h.i]; } else { chord = chords[h.i]; }
    });
    var text = chord ? chord.name + (bass && bass.root !== chord.root ? '/' + bass.note : '') :
      bass ? bass.note + ' bass' : top ? top.note : '';
    // a no-break space keeps the line, so the key beside it stays put
    shown.textContent = text || '\u00a0';
    root.querySelectorAll('.cp-part').forEach(function (b) {
      var on = Object.keys(held).some(function (k) { return held[k].i === +b.dataset.i && held[k].part === b.dataset.part; });
      b.classList.toggle('is-on', on);
    });
  }

  /* ----- Touch, mouse and keys ----- */

  function partAt(x, y) {
    var el = document.elementFromPoint(x, y);
    return el && el.closest ? el.closest('.cp-part') : null;
  }

  strips.addEventListener('pointerdown', function (e) {
    var b = e.target.closest('.cp-part');
    if (!b) { return; }
    e.preventDefault();
    // a touch is held by the part it began on; let it go, so a slide can reach the others
    if (b.hasPointerCapture && b.hasPointerCapture(e.pointerId)) { b.releasePointerCapture(e.pointerId); }
    start('p' + e.pointerId, +b.dataset.i, b.dataset.part);
  });
  /* Sliding a finger onto another part plays that one instead, so a slide
     up a strip runs through the chord from low to high. */
  strips.addEventListener('pointermove', function (e) {
    var id = 'p' + e.pointerId, h = held[id];
    if (!h) { return; }
    var b = partAt(e.clientX, e.clientY);
    if (!b || (+b.dataset.i === h.i && b.dataset.part === h.part)) { return; }
    end(id);
    start(id, +b.dataset.i, b.dataset.part);
  });
  ['pointerup', 'pointercancel'].forEach(function (t) {
    document.addEventListener(t, function (e) { end('p' + e.pointerId); });
  });
  strips.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  /* Keys are found by where they are on the keyboard, e.code, so Shift
     with 1 still reads as the 1 key and plays the top note. */
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) { return; }
    if (e.target.closest && e.target.closest('input, textarea, select')) { return; }
    var m = /^(?:Digit|Key)(.)$/.exec(e.code || '');
    if (!m) { return; }
    Object.keys(KEYS_ROW).forEach(function (part) {
      var digit = part === 'top' || part === 'mid';
      if (digit && (part === 'top') !== e.shiftKey) { return; }
      var i = KEYS_ROW[part].indexOf(m[1]);
      if (i >= 0) { e.preventDefault(); start('k' + e.code, i, part); }
    });
  });
  document.addEventListener('keyup', function (e) { end('k' + e.code); });
  // nothing stays stuck down when the page is left
  window.addEventListener('blur', function () { Object.keys(held).forEach(end); });

  /* ----- Settings ----- */

  var NAMES = ['key', 'mode', 'sound', 'bass', 'strum', 'ring'];
  function drawSettings() {
    NAMES.forEach(function (key) {
      opts.querySelectorAll('[data-' + key + ']').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset[key] === settings[key]));
      });
    });
    // the black keys take their minor names in a minor key
    opts.querySelectorAll('[data-key]').forEach(function (b) {
      b.textContent = keyName(spelledKey(b.dataset.key, settings.mode));
    });
    root.querySelector('.cp-key').textContent = 'Key of ' + keyName(spelledKey(settings.key, settings.mode)) +
      (settings.mode === 'minor' ? ' minor' : '');
  }
  opts.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) { return; }
    var key = NAMES.filter(function (k) { return b.dataset[k]; })[0];
    if (!key) { return; }
    settings[key] = b.dataset[key];
    save();
    Object.keys(held).forEach(end);
    stopVoices(ringing);
    ringing = [];
    if (key === 'key' || key === 'mode') { drawStrips(); }
    drawSettings();
    show();
  });

  drawStrips();
  drawSettings();
  show();
})();
