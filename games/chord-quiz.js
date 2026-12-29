/* Chord Quiz: the piano plays a chord progression in C, two, three or four
   chords long, always starting on C, and the child enters it: one chord at
   a time with the chord buttons, or by picking it from a list. Chords are
   named both ways, as C, F, G and Am and as the numbers 1, 4, 5 and 6m of
   the Nashville Number System. The rules are in the pure functions at the
   top, which load in Node; the rest plays through MusicToys. */
(function () {
  'use strict';

  var ROUNDS = 10;
  var SHOW_ANSWER_AFTER = 3;

  /* The chords, by number: their name in C, and their notes as half steps
     above C. Each carries the bell colour of its root note. */
  var CHORDS = {
    '1':  { name: 'C',  notes: [0, 4, 7],    color: '#e0352b' },
    '2m': { name: 'Dm', notes: [2, 5, 9],    color: '#f08c25' },
    '3m': { name: 'Em', notes: [4, 7, 11],   color: '#f2d91c' },
    '4':  { name: 'F',  notes: [5, 9, 12],   color: '#8cc63f' },
    '5':  { name: 'G',  notes: [7, 11, 14],  color: '#1fa39a' },
    '6m': { name: 'Am', notes: [9, 12, 16],  color: '#6c4fb5' },
    'b7': { name: 'B♭', notes: [10, 14, 17], color: '#a24bb0' }
  };
  var ORDER = ['1', '2m', '3m', '4', '5', '6m', 'b7'];
  function numberOf(c) { return c === 'b7' ? '♭7' : c; }

  /* Songs built on a progression, where a well-known one is. */
  var SONGS = {
    '1 4': 'Twinkle Twinkle',
    '1 5': 'Tom Dooley',
    '1 4 1': 'Amazing Grace',
    '1 5 1': 'Skip to My Lou',
    '1 4 5': 'La Bamba',
    '1 5 4 1': 'Bad Moon Rising',
    '1 4 5 4': 'Twist and Shout',
    '1 4 1 5': 'Twinkle Twinkle',
    '1 5 6m 4': 'Let It Be',
    '1 6m 4 5': 'Heart and Soul, and Stand By Me',
    '1 6m 2m 5': 'Blue Moon',
    '1 2m 5 1': 'the usual ending of a jazz tune',
    '1 5 6m 3m': 'Pachelbel\'s Canon',
    '1 b7 4 1': 'Hey Jude, its long ending'
  };

  /* Each level: the chords on its buttons, how many chords a progression
     has, and the progressions it plays, the most common listed first and
     played most often. */
  var LEVELS = [
    { name: 'Two chords: C, F and G', chords: ['1', '4', '5'], length: 2,
      progs: ['1 4', '1 5'] },
    { name: 'Three chords: C, F and G', chords: ['1', '4', '5'], length: 3,
      progs: ['1 4 5', '1 4 1', '1 5 1', '1 5 4'] },
    { name: 'Four chords: C, F and G', chords: ['1', '4', '5'], length: 4,
      progs: ['1 4 5 1', '1 4 5 4', '1 4 1 5', '1 5 4 1'] },
    { name: 'Add Am', chords: ['1', '4', '5', '6m'], length: 4,
      progs: ['1 5 6m 4', '1 6m 4 5', '1 4 5 1', '1 4 5 4', '1 4 6m 5'] },
    { name: 'Add Dm', chords: ['1', '2m', '4', '5', '6m'], length: 4,
      progs: ['1 6m 4 5', '1 5 6m 4', '1 6m 2m 5', '1 2m 5 1', '1 4 2m 5'] },
    { name: 'Add Em and B♭', chords: ORDER, length: 4,
      progs: ['1 5 6m 4', '1 6m 2m 5', '1 5 6m 3m', '1 b7 4 1', '1 3m 4 5', '1 4 b7 1'] }
  ];

  /* One round's progression. Earlier ones in a level's list come up more
     often: the first twice as often as the last. The same one does not
     come twice running. */
  function pickProg(level, rng, last) {
    var progs = LEVELS[level - 1].progs, weights = progs.map(function (_, i) { return 2 - i / Math.max(1, progs.length - 1); });
    var total = weights.reduce(function (a, b) { return a + b; }, 0), p;
    do {
      var x = rng() * total, i = 0;
      while (x > weights[i]) { x -= weights[i]; i++; }
      p = progs[Math.min(i, progs.length - 1)];
    } while (progs.length > 1 && p === last);
    return p;
  }

  /* Wrong choices for the list: other progressions of the level, the
     closest first, so the list is not too easy. */
  function choicesFor(level, answer, rng) {
    var others = LEVELS[level - 1].progs.filter(function (p) { return p !== answer; });
    var same = function (a, b) { var x = a.split(' '), y = b.split(' '), n = 0; x.forEach(function (c, i) { if (c === y[i]) { n++; } }); return n; };
    others.sort(function (a, b) { return same(b, answer) - same(a, answer) || rng() - 0.5; });
    var list = others.slice(0, 3).concat([answer]);
    for (var i = list.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), t = list[i]; list[i] = list[j]; list[j] = t; }
    return list;
  }

  /* The notes to play: each chord as a bass note between F2 and E3 and the
     chord itself near middle C, in whichever inversion moves least from the
     chord before, as a pianist would play it. */
  function voicings(prog) {
    var prev = [60, 64, 67];
    return prog.split(' ').map(function (c) {
      var pcs = CHORDS[c].notes.map(function (n) { return n % 12; }), best = null, bestD = 1e9;
      for (var lo = 54; lo <= 70; lo++) {
        if (pcs.indexOf(lo % 12) < 0) { continue; }
        // the chord's three notes, upward from lo
        var notes = [lo], k = lo;
        while (notes.length < 3) { k++; if (pcs.indexOf(k % 12) >= 0 && notes.every(function (n) { return n % 12 !== k % 12; })) { notes.push(k); } }
        var d = notes.reduce(function (s, n, i) { return s + Math.abs(n - prev[i]); }, 0);
        if (d < bestD) { bestD = d; best = notes; }
      }
      prev = best;
      var root = CHORDS[c].notes[0] % 12;
      return { chord: c, bass: (root <= 4 ? 48 : 36) + root, notes: best };
    });
  }

  function starsFor(wrong) { return wrong === 0 ? 1 : 0; }

  var api = { CHORDS: CHORDS, LEVELS: LEVELS, SONGS: SONGS, pickProg: pickProg, choicesFor: choicesFor,
              voicings: voicings, starsFor: starsFor };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  /* ---------- The page ---------- */

  var root = document.getElementById('cq-game');
  var opts = document.getElementById('cq-options');
  if (!root || !opts || !window.MusicToys) { return; }

  var STORE = 'chord-quiz-1';
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { saved = {}; }
  var settings = {
    level: saved.level >= 1 && saved.level <= LEVELS.length ? saved.level : 1,
    answer: saved.answer === 'list' ? 'list' : 'build',
    songs: saved.songs === 'off' ? 'off' : 'on'
  };
  function save() { try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch (e) { /* private mode */ } }

  var el = {
    stars: root.querySelector('.cq-stars'),
    count: root.querySelector('.cq-count'),
    tries: root.querySelector('.cq-tries'),
    slots: root.querySelector('.cq-slots'),
    listen: root.querySelector('.cq-listen'),
    undo: root.querySelector('.cq-undo'),
    choices: root.querySelector('.cq-choices'),
    status: root.querySelector('.cq-status'),
    again: root.querySelector('.cq-new'),
    uke: document.querySelector('.cq-uke')
  };
  var PRAISE = ['Yes!', 'Nice!', 'You got it!', 'Great!', 'Right!', 'Super!'];
  var state;

  /* ----- Sound ----- */

  var voices = [], timers = [], advance = null;
  var GAP = 1150, HOLD = 1050;   // milliseconds from one chord to the next, and how long each rings

  function hush() {
    timers.forEach(clearTimeout);
    timers = [];
    voices.forEach(function (v) { window.MusicToys.stop(v); });
    voices = [];
  }
  function chordAt(v, ms, hold) {
    timers.push(setTimeout(function () {
      [v.bass].concat(v.notes).forEach(function (m) {
        var voice = window.MusicToys.play('piano', m);
        if (!voice) { return; }
        voices.push(voice);
        timers.push(setTimeout(function () { window.MusicToys.stop(voice); }, hold));
      });
    }, ms));
  }
  function playProg(prog) {
    hush();
    voicings(prog).forEach(function (v, i) { chordAt(v, i * GAP, HOLD); });
  }
  /* One chord on its own, as its button is pressed, voiced after the chord
     before it in what has been entered. */
  function playOne(entered) {
    hush();
    var v = voicings(entered.join(' '));
    chordAt(v[v.length - 1], 0, 800);
  }

  function chime() {
    var ctx = window.PhoneAudio && window.PhoneAudio.context();
    if (!ctx) { return; }
    var out = ctx.createGain();
    out.gain.value = 0.16;
    out.connect(ctx.destination);
    [[1568, 0], [2093, 0.13]].forEach(function (n) {
      var t = ctx.currentTime + 0.02 + n[1];
      [[1, 1, 0.9], [2, 0.3, 0.5], [3, 0.12, 0.3], [4.2, 0.08, 0.2]].forEach(function (p) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = n[0] * p[0];
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(p[1], t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + p[2]);
        o.connect(g);
        g.connect(out);
        o.start(t);
        o.stop(t + p[2] + 0.05);
      });
    });
  }
  function moveOn(ms) {
    clearTimeout(advance);
    advance = setTimeout(function () { advance = null; next(); }, ms);
  }

  /* ----- Drawing ----- */

  function ink(hex) {
    var v = [1, 3, 5].map(function (i) {
      var c = parseInt(hex.substr(i, 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    var l = 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    return 1.05 / (l + 0.05) >= (l + 0.05) / 0.0625 ? '#fff' : '#2a1a0e';
  }
  function chordHtml(c) {
    var ch = CHORDS[c];
    return '<b>' + ch.name + '</b><span>' + numberOf(c) + '</span>';
  }
  /* The song for a progression, as words to follow it in a sentence. */
  function songWords(p) {
    var song = SONGS[p];
    if (!song || settings.songs !== 'on') { return ''; }
    return song.charAt(0) === song.charAt(0).toUpperCase() ? ', as in ' + song : ', ' + song;
  }

  function progText(p) {
    return p.split(' ').map(function (c) { return CHORDS[c].name; }).join(' – ') + ' (' +
      p.split(' ').map(numberOf).join(' – ') + ')';
  }

  function drawChoices() {
    if (settings.answer === 'build') {
      el.choices.className = 'cq-choices is-build';
      el.choices.innerHTML = LEVELS[settings.level - 1].chords.map(function (c) {
        var ch = CHORDS[c];
        return '<button type="button" class="cq-chord" data-chord="' + c + '" style="--cq:' + ch.color + ';--cq-on:' + ink(ch.color) + '">' + chordHtml(c) + '</button>';
      }).join('');
    } else {
      el.choices.className = 'cq-choices is-list';
      el.choices.innerHTML = state.options.map(function (p) {
        var song = SONGS[p];
        return '<button type="button" class="cq-option" data-prog="' + p + '">' + p.split(' ').map(function (c) {
          var ch = CHORDS[c];
          return '<span class="cq-mini" style="--cq:' + ch.color + ';--cq-on:' + ink(ch.color) + '">' + chordHtml(c) + '</span>';
        }).join('') + (settings.songs === 'on' && song ? '<span class="cq-song">' + song + '</span>' : '') + '</button>';
      }).join('');
    }
  }

  function draw() {
    var stars = '';
    for (var i = 0; i < ROUNDS; i++) { stars += '<span class="cq-slot-star' + (state.marks[i] === 1 ? ' is-full' : '') + '">★</span>'; }
    el.stars.innerHTML = stars;
    var got = state.marks.reduce(function (a, b) { return a + b; }, 0);
    el.stars.setAttribute('aria-label', got + ' of ' + ROUNDS + ' stars');
    el.count.textContent = state.done ? '' : 'Progression ' + (state.at + 1) + ' of ' + ROUNDS;
    var tries = '';
    for (var t = 0; t < SHOW_ANSWER_AFTER && !state.done; t++) { tries += '<span class="cq-try' + (t < state.wrong ? ' is-used' : '') + '"></span>'; }
    el.tries.innerHTML = tries;
    // the slots: what has been entered, or the answer once it is over
    var answer = state.prog.split(' '), shown = state.over ? answer : state.entered;
    el.slots.innerHTML = state.done ? '' : answer.map(function (_, i) {
      var c = shown[i];
      if (!c) { return '<span class="cq-box is-empty">?</span>'; }
      var ch = CHORDS[c];
      return '<span class="cq-box" style="--cq:' + ch.color + ';--cq-on:' + ink(ch.color) + '">' + chordHtml(c) + '</span>';
    }).join('<span class="cq-dash" aria-hidden="true">→</span>');
    el.listen.hidden = state.done;
    el.listen.textContent = state.heard ? '🔁 Again' : '▶ Listen';
    el.undo.hidden = settings.answer !== 'build' || state.done || state.over;
    el.undo.disabled = state.entered.length <= 1;
    root.querySelectorAll('.cq-chord, .cq-option').forEach(function (b) {
      b.disabled = state.done || state.over;
      if (b.dataset.prog) {
        b.classList.toggle('is-wrong', state.missed.indexOf(b.dataset.prog) >= 0);
        b.classList.toggle('is-right', state.over && b.dataset.prog === state.prog);
      }
    });
  }

  function say(text) { el.status.textContent = text; }

  /* ----- Songs on Uke Skywalker ----- */

  var UKE = window.ChordSongs || {};
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function songLinks(p, most) {
    return '<ul class="cq-uke-list">' + (UKE[p] || []).slice(0, most).map(function (s) {
      return '<li><a href="' + esc(s.u) + '" target="_blank" rel="noopener">' + esc(s.t) + '</a>' +
        (s.a ? ' <span class="cq-uke-by">' + esc(s.a) + '</span>' : '') + '</li>';
    }).join('') + '</ul>';
  }
  /* Under the game, once a progression is answered: songs to play with it.
     It stays while the next progression is played, until that one is
     answered too. */
  function showSongs(p) {
    if (!el.uke) { return; }
    if (!UKE[p] || !UKE[p].length) { el.uke.hidden = true; return; }
    el.uke.innerHTML = '<p class="cq-uke-head">Songs on Uke Skywalker with <b>' + esc(progText(p)) + '</b></p>' + songLinks(p, 6);
    el.uke.hidden = false;
  }
  /* At the foot of the page: every progression of every level, with its
     songs. That part of the page comes after this script, so it is drawn
     once the whole page is there. */
  function drawAllSongs() {
    var all = document.getElementById('cq-uke-all');
    if (!all) { return; }
    var seen = {};
    all.innerHTML = LEVELS.map(function (l, i) {
      var rows = l.progs.filter(function (p) { var fresh = !seen[p] && UKE[p] && UKE[p].length; seen[p] = true; return fresh; });
      if (!rows.length) { return ''; }
      return '<h3>Level ' + (i + 1) + ': ' + esc(l.name) + '</h3>' + rows.map(function (p) {
        return '<div class="cq-uke-prog"><p class="cq-uke-head"><b>' + esc(progText(p)) + '</b></p>' + songLinks(p, 8) + '</div>';
      }).join('');
    }).join('');
  }

  /* ----- Playing ----- */

  function newGame() {
    clearTimeout(advance);
    advance = null;
    hush();
    state = { at: 0, marks: [], done: false, last: null };
    if (window.Scores) { window.Scores.started(); }
    newRound(false);
  }

  function newRound(sound) {
    state.prog = pickProg(settings.level, Math.random, state.last);
    state.last = state.prog;
    state.options = choicesFor(settings.level, state.prog, Math.random);
    state.entered = ['1'];
    state.wrong = 0;
    state.missed = [];
    state.over = false;
    state.heard = false;
    drawChoices();
    var n = state.prog.split(' ').length;
    if (sound) {
      state.heard = true;
      playProg(state.prog);
      say(prompt());
    } else {
      say('Press Listen to hear ' + n + ' chords, then enter them.');
    }
    draw();
  }

  function prompt() {
    return settings.answer === 'build' ? 'The first chord is C. What comes next?' : 'Which progression was that?';
  }

  function listen() {
    if (state.done) { return; }
    state.heard = true;
    playProg(state.prog);
    if (!state.over && !state.wrong) { say(prompt()); }
    draw();
  }

  function enter(c) {
    if (state.done || state.over) { return; }
    if (!state.heard) { listen(); return; }
    var n = state.prog.split(' ').length;
    if (state.entered.length >= n) { return; }
    state.entered.push(c);
    if (state.entered.length < n) {
      playOne(state.entered);
      say('Chord ' + (state.entered.length + 1) + ' of ' + n + '?');
      draw();
      return;
    }
    judge(state.entered.join(' '));
  }

  function undo() {
    if (state.entered.length > 1 && !state.over) { state.entered.pop(); say(prompt()); draw(); }
  }

  /* An answer, whole: from the last chord entered, or from the list. */
  function judge(p) {
    if (p === state.prog) {
      var star = starsFor(state.wrong);
      state.marks.push(star);
      state.over = true;
      say((star ? PRAISE[Math.floor(Math.random() * PRAISE.length)] : 'You got it! No star for that one.') + ' ' +
        progText(state.prog) + songWords(state.prog) + '.');
      hush();
      chime();
      draw();
      showSongs(state.prog);
      moveOn(2200);
      return;
    }
    state.wrong += 1;
    if (state.missed.indexOf(p) < 0) { state.missed.push(p); }
    if (state.wrong >= SHOW_ANSWER_AFTER) {
      state.marks.push(0);
      state.over = true;
      say('It was ' + progText(state.prog) + songWords(state.prog) + '. Listen once more.');
      playProg(state.prog);
      draw();
      showSongs(state.prog);
      moveOn(state.prog.split(' ').length * GAP + 1800);
      return;
    }
    if (settings.answer === 'build') {
      // say which chords were right, and start again from the first
      var want = state.prog.split(' '), got = p.split(' ');
      var right = [];
      got.forEach(function (c, i) { if (i > 0 && c === want[i]) { right.push(i + 1); } });
      state.entered = ['1'];
      say((right.length ? 'Not quite: chord' + (right.length > 1 ? 's ' + right.slice(0, -1).join(', ') + ' and ' + right[right.length - 1] + ' were' : ' ' + right[0] + ' was') + ' right.' :
        'Not quite.') + ' Listen again and try once more.');
    } else {
      say('Not that one. Listen again and try once more.');
    }
    draw();
  }

  /* The game's score for My Scores (games/scores.js): its stars, out of
     the progressions in a game. */
  function keepScore(got) {
    if (!window.Scores) { return; }
    window.Scores.record({
      game: 'Chord Quiz', level: 'Level ' + settings.level + ', ' + LEVELS[settings.level - 1].name,
      score: got, outOf: ROUNDS, stars: got + ' gold',
      settings: window.Scores.describe(opts)
    });
  }

  function next() {
    if (!state.over) { return; }
    state.at += 1;
    if (state.at >= ROUNDS) {
      hush();
      state.done = true;
      var got = state.marks.reduce(function (a, b) { return a + b; }, 0);
      say('You got ' + got + ' star' + (got === 1 ? '' : 's') + ' of ' + ROUNDS + '. Press New game to play again.');
      keepScore(got);
      draw();
      return;
    }
    newRound(true);
  }

  if (window.Scores) { window.Scores.bar(root); }
  root.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b || b.disabled) { return; }
    if (b === el.listen) { listen(); }
    else if (b === el.undo) { undo(); }
    else if (b === el.again) { newGame(); }
    else if (b.dataset.chord) { enter(b.dataset.chord); }
    else if (b.dataset.prog) {
      if (!state.heard) { listen(); return; }
      judge(b.dataset.prog);
    }
  });

  /* On a computer: Space or L listens, the number keys enter chords by
     their numbers (7 for B♭), and Backspace takes the last one back. */
  var KEYS = { Digit1: '1', Digit2: '2m', Digit3: '3m', Digit4: '4', Digit5: '5', Digit6: '6m', Digit7: 'b7' };
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) { return; }
    if (e.target.closest && e.target.closest('input, textarea, select')) { return; }
    if (e.code === 'Space' || e.code === 'KeyL') { e.preventDefault(); listen(); }
    else if (e.code === 'Backspace') { e.preventDefault(); undo(); }
    else if (KEYS[e.code] && settings.answer === 'build' && LEVELS[settings.level - 1].chords.indexOf(KEYS[e.code]) >= 0) { enter(KEYS[e.code]); }
  });

  function drawSettings() {
    var levels = opts.querySelector('.cq-level-buttons');
    if (!levels.children.length) {
      levels.innerHTML = LEVELS.map(function (l, i) {
        return '<button type="button" data-level="' + (i + 1) + '"><b>' + (i + 1) + '</b> ' + l.name + '</button>';
      }).join('');
    }
    ['level', 'answer', 'songs'].forEach(function (key) {
      opts.querySelectorAll('[data-' + key + ']').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset[key] === String(settings[key])));
      });
    });
  }

  opts.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) { return; }
    var key = ['level', 'answer', 'songs'].filter(function (k) { return b.dataset[k]; })[0];
    if (!key) { return; }
    settings[key] = key === 'level' ? Number(b.dataset.level) : b.dataset[key];
    save();
    drawSettings();
    if (key === 'songs') { drawChoices(); draw(); return; }
    newGame();
  });

  drawSettings();
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', drawAllSongs); } else { drawAllSongs(); }
  newGame();
})();
