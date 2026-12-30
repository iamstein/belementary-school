/* Note Quiz: a whole note sits on a treble or bass staff, and the child names
   it before the clock runs out. The rules are in the pure functions at the
   top, which load in Node without a browser; the rest draws the staff and
   handles input. */
(function () {
  'use strict';

  var SHOW_ANSWER_AFTER = 3; // wrong tries on one note before its button glows
  var LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  var SOLFEGE = ['do', 're', 'mi', 'fa', 'so', 'la', 'ti'];
  /* The same colours as the bells in Pitch Quiz. */
  var COLORS = ['#e0352b', '#f08c25', '#f2d91c', '#8cc63f', '#1fa39a', '#6c4fb5', '#e0679f'];

  /* A note is a step count from C0: seven steps to the octave, so C4, middle
     C, is 28. Each clef names the note on its bottom line, the lowest and
     highest notes it can draw (three ledger lines past the staff either
     way), and the range each preset sets. */
  function step(letter, octave) { return 7 * octave + LETTERS.indexOf(letter); }

  var CLEFS = {
    treble: { bottom: step('E', 4),
              limits: [step('F', 3), step('E', 6)],
              staff: [step('E', 4), step('F', 5)],
              one: [step('C', 4), step('A', 5)],
              ledger: [step('A', 3), step('C', 6)] },
    bass:   { bottom: step('G', 2),
              limits: [step('A', 1), step('G', 4)],
              staff: [step('G', 2), step('A', 3)],
              one: [step('E', 2), step('C', 4)],
              ledger: [step('C', 2), step('E', 4)] }
  };
  /* The presets: notes on the staff only, out to one ledger line either
     way, or out to two. */
  var PRESETS = ['staff', 'one', 'ledger'];

  /* The ranges a preset sets, one [lowest, highest] per clef. */
  function presetRanges(preset) {
    return { treble: CLEFS.treble[preset].slice(), bass: CLEFS.bass[preset].slice() };
  }

  /* The preset whose ranges match the clefs in play, or '' for none. */
  function presetOf(ranges, clefs) {
    for (var i = 0; i < PRESETS.length; i++) {
      var p = PRESETS[i];
      if (clefs.every(function (c) {
        return ranges[c][0] === CLEFS[c][p][0] && ranges[c][1] === CLEFS[c][p][1];
      })) { return p; }
    }
    return '';
  }

  /* Moves one end of a clef's range by one note, keeping the lowest note no
     higher than the highest and both within the clef's limits. end is 0 for
     the lowest and 1 for the highest; by is +1 or -1. */
  function moveRange(ranges, clef, end, by) {
    var r = ranges[clef].slice();
    var lim = CLEFS[clef].limits;
    r[end] += by;
    if (r[end] < lim[0] || r[end] > lim[1] || r[0] > r[1]) { return ranges; }
    var out = { treble: ranges.treble.slice(), bass: ranges.bass.slice() };
    out[clef] = r;
    return out;
  }

  function nameOf(s) { return LETTERS[s % 7] + Math.floor(s / 7); }
  function letterOf(s) { return s % 7; }

  /* The next note: a clef drawn from settings.clefs and a step in that
     clef's range, never the same clef and step as the note before, unless
     the range holds only that one note. */
  function nextNote(settings, prev, rng) {
    rng = rng || Math.random;
    for (var t = 0; t < 50; t++) {
      var clef = settings.clefs[Math.floor(rng() * settings.clefs.length)];
      var r = settings.ranges[clef];
      var s = r[0] + Math.floor(rng() * (r[1] - r[0] + 1));
      if (!prev || prev.clef !== clef || prev.step !== s) {
        return { clef: clef, step: s };
      }
    }
    return { clef: clef, step: s };
  }

  /* ---- How each note is going ----

     Every first answer is kept as a try: { at, said, right, ms, session,
     pick }, where ms is how long it took, or null when the page was hidden
     while the note showed. A player's tries are lists by note, such as
     treble33, oldest first. */
  var TRICKY = {
    recent: 20,       // the newest tries of a note that count
    kept: 50,         // the newest tries of a note that are kept
    enoughTimes: 3,   // right answers needed before a note's speed counts
    unknownSpeed: 0.5, // the speed score until then
    slowest: 2,       // this many times the player's usual time scores 1
    error: 0.6,       // the weights of misses and of slowness, adding to 1
    speed: 0.4,
    even: 0.4,        // the share of the choice left as an even mix
    minTries: 3,      // fewer tries than this and a note is not judged
    weakRight: 0.7,   // below this share right, or
    weakSpeed: 0.75,  //   above this speed score, a note needs practice
    solidRight: 0.9,  // from this share right, and
    solidSpeed: 0.35  //   up to this speed score, a note is solid
  };

  function keyOf(note) { return note.clef + note.step; }
  function clamp(x) { return Math.max(0, Math.min(1, x)); }
  function median(list) {
    if (!list.length) { return null; }
    var s = list.slice().sort(function (a, b) { return a - b; }), m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }

  /* A note's newest tries added up: how many, how many right, and the
     middle time of the right ones, or null with too few to say. */
  function sumUp(tries) {
    var last = (tries || []).slice(-TRICKY.recent);
    var right = last.filter(function (t) { return t.right; });
    var times = right.map(function (t) { return t.ms; }).filter(function (ms) { return ms !== null; });
    return { tries: last.length, right: right.length,
             ms: times.length >= TRICKY.enoughTimes ? median(times) : null };
  }

  /* The player's usual time: the middle one of their notes' own times, so
     a slow note that comes up often does not pull it up. */
  function usualTime(tries) {
    return median(Object.keys(tries).map(function (k) { return sumUp(tries[k]).ms; })
      .filter(function (ms) { return ms !== null; }));
  }

  /* 0 for a note named in the usual time or faster, 1 for slowest times
     as long or more. */
  function speedScore(ms, usual) {
    if (ms === null || !usual) { return TRICKY.unknownSpeed; }
    return clamp((ms / usual - 1) / (TRICKY.slowest - 1));
  }

  /* How tricky a note is, from 0 to 1. The added 2 and 4 keep a note with
     few tries near the middle. */
  function difficulty(sum, usual) {
    var error = 1 - (sum.right + 2) / (sum.tries + 4);
    return TRICKY.error * error + TRICKY.speed * speedScore(sum.ms, usual);
  }

  function statusOf(sum, usual) {
    if (sum.tries < TRICKY.minTries) { return 'new'; }
    var share = sum.right / sum.tries, slow = speedScore(sum.ms, usual);
    if (share < TRICKY.weakRight || (sum.ms !== null && slow > TRICKY.weakSpeed)) { return 'weak'; }
    return share >= TRICKY.solidRight && (sum.ms === null || slow <= TRICKY.solidSpeed) ? 'solid' : 'fair';
  }

  /* Every note the settings allow, each with its chance of coming up: an
     even mix for part of it, and the rest shared out by how tricky each
     note is. The chances add up to 1. */
  function chances(settings, tries) {
    var usual = usualTime(tries), out = [], total = 0;
    settings.clefs.forEach(function (clef) {
      var r = settings.ranges[clef];
      for (var s = r[0]; s <= r[1]; s++) {
        var d = difficulty(sumUp(tries[clef + s]), usual);
        total += d;
        out.push({ note: { clef: clef, step: s }, even: 1 / settings.clefs.length / (r[1] - r[0] + 1), hard: d });
      }
    });
    out.forEach(function (c) { c.chance = TRICKY.even * c.even + (1 - TRICKY.even) * c.hard / total; });
    return out;
  }

  /* The next note when practicing tricky notes: drawn by those chances
     from every note but the one before. */
  function nextTricky(settings, prev, tries, rng) {
    var list = chances(settings, tries);
    var others = list.filter(function (c) { return !prev || keyOf(c.note) !== keyOf(prev); });
    if (others.length) { list = others; }
    var x = (rng || Math.random)() * list.reduce(function (a, c) { return a + c.chance; }, 0);
    for (var i = 0; i < list.length - 1; i++) {
      x -= list[i].chance;
      if (x < 0) { break; }
    }
    return list[i].note;
  }

  /* Where a note sits: its offset in half staff-spaces above the bottom line,
     and the ledger lines it needs, as offsets of the same kind. Lines sit at
     even offsets; 0 to 8 are the staff. */
  function placement(note) {
    var off = note.step - CLEFS[note.clef].bottom;
    var ledgers = [];
    var i;
    for (i = -2; i >= off; i -= 2) { ledgers.push(i); }
    for (i = 10; i <= off; i += 2) { ledgers.push(i); }
    return { offset: off, ledgers: ledgers };
  }

  /* Missed notes, one entry per clef and step, most missed first. Each
     entry lists the first letter pressed every time that note was missed. */
  function groupMissed(missed) {
    var groups = {};
    var order = [];
    missed.forEach(function (m) {
      var k = m.note.clef + m.note.step;
      if (!groups[k]) { groups[k] = { note: m.note, said: [] }; order.push(k); }
      groups[k].said.push(m.said);
    });
    return order.map(function (k) { return groups[k]; })
      .sort(function (a, b) { return b.said.length - a.said.length; });
  }

  /* One star for a right answer on the first try, and none after a wrong
     one. */
  function starsFor(wrongTries) {
    return wrongTries === 0 ? 1 : 0;
  }

  function formatStars(n) {
    var whole = Math.floor(n);
    var half = n - whole >= 0.5;
    if (!half) { return String(whole); }
    return (whole ? whole : '') + '½';
  }

  var api = { LETTERS: LETTERS, CLEFS: CLEFS, step: step, nameOf: nameOf, letterOf: letterOf,
              presetRanges: presetRanges, presetOf: presetOf, moveRange: moveRange,
              nextNote: nextNote, placement: placement, groupMissed: groupMissed, starsFor: starsFor,
              formatStars: formatStars, TRICKY: TRICKY, sumUp: sumUp, usualTime: usualTime,
              difficulty: difficulty, statusOf: statusOf, chances: chances, nextTricky: nextTricky };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
    return;
  }

  /* ---- The page ---- */

  var root = document.getElementById('nq-game');
  var opts = document.getElementById('nq-options');
  if (!root || !opts) { return; }

  /* pick: 'even' for every note as often, or 'tricky' for the player's
     tricky notes more often. seconds: the length of a game, or 0 for no clock, when the game runs
     until Stop is pressed. */
  var settings = { clefs: ['treble'], ranges: presetRanges('one'), seconds: 60, pick: 'even' };
  /* The settings are kept on this device, and each saved one is used only
     if it still makes sense: a known clef, a range inside the clef's
     limits, and a game length that is one of the choices. */
  var STORE = 'note-quiz-1';
  (function () {
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { saved = {}; }
    if (Array.isArray(saved.clefs) && saved.clefs.length &&
        saved.clefs.every(function (c) { return CLEFS[c]; })) { settings.clefs = saved.clefs; }
    if (saved.ranges && ['treble', 'bass'].every(function (c) {
      var r = saved.ranges[c], lim = CLEFS[c].limits;
      return Array.isArray(r) && r.length === 2 && r[0] >= lim[0] && r[1] <= lim[1] && r[0] <= r[1];
    })) { settings.ranges = { treble: saved.ranges.treble.slice(), bass: saved.ranges.bass.slice() }; }
    if (opts.querySelector('[data-seconds="' + saved.seconds + '"]')) { settings.seconds = saved.seconds; }
    if (saved.pick === 'tricky') { settings.pick = 'tricky'; }
  })();
  function save() { try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch (e) { /* private mode */ } }
  /* Each player's tries, on this device only: by player's name, then by
     note, each try as a short list to save room. */
  var TRIES = 'note-quiz-tries-1';
  function player() { return window.Scores ? window.Scores.players().current : ''; }
  function readAll() {
    try {
      var all = JSON.parse(localStorage.getItem(TRIES));
      return all && typeof all === 'object' && !Array.isArray(all) ? all : {};
    } catch (e) { return {}; }
  }
  function writeAll(all) { try { localStorage.setItem(TRIES, JSON.stringify(all)); } catch (e) { /* private mode */ } }
  /* A name goes in with a mark in front, so none is a word of the
     language's own. */
  function slot() { return '@' + player(); }
  function readTries() {
    var mine = readAll()[slot()] || {}, out = {};
    Object.keys(mine).forEach(function (k) {
      if (!Array.isArray(mine[k])) { return; }
      out[k] = mine[k].map(function (t) {
        return { at: t[0], said: t[1], right: t[2] === 1, ms: t[3], session: t[4], pick: t[5] };
      });
    });
    return out;
  }
  function keepTry(note, said, ms) {
    var all = readAll(), mine = all[slot()] = all[slot()] || {}, k = keyOf(note);
    var list = Array.isArray(mine[k]) ? mine[k] : [];
    list.push([Date.now(), said, said === letterOf(note.step) ? 1 : 0, ms, state.session, settings.pick]);
    mine[k] = list.slice(-TRICKY.kept);
    writeAll(all);
  }

  /* The next note by the Practice setting, and the moment it shows. */
  var shownAt = null;
  function showNext(prev) {
    state.note = settings.pick === 'tricky' ? nextTricky(settings, prev, readTries()) : nextNote(settings, prev);
    shownAt = document.hidden ? null : performance.now();
  }
  /* A note's time does not count once the page has been out of sight. */
  document.addEventListener('visibilitychange', function () { if (document.hidden) { shownAt = null; } });

  var state;
  var timer = null;
  var PRAISE = ['Yes!', 'Nice!', 'You got it!', 'Great!', 'Right!', 'Super!'];

  var el = {
    clock: root.querySelector('.nq-clock'),
    score: root.querySelector('.nq-score'),
    best: root.querySelector('.nq-best'),
    stars: root.querySelector('.nq-stars'),
    staff: root.querySelector('.nq-staff'),
    status: root.querySelector('.nq-status'),
    keys: root.querySelector('.nq-keys'),
    review: root.querySelector('.nq-review'),
    start: root.querySelector('.nq-start'),
    stop: root.querySelector('.nq-stop'),
    ranges: opts.querySelector('.nq-ranges'),
    mine: document.getElementById('nq-mine')
  };

  /* The staff, in SVG units: lines 12 apart, the bottom line at y = 92,
     with room for three ledger lines above and below. */
  var GAP = 12, BOTTOM = 92, NOTE_X = 150, HEIGHT = 140;

  function yOf(offset) { return BOTTOM - offset * GAP / 2; }

  /* An oval as an SVG path: centre (cx, cy), half-width rx, half-height ry,
     turned by deg degrees. */
  function ovalPath(cx, cy, rx, ry, deg) {
    var t = deg * Math.PI / 180;
    var dx = rx * Math.cos(t), dy = rx * Math.sin(t);
    var a = ' A ' + rx + ' ' + ry + ' ' + deg + ' 1 0 ';
    return 'M ' + (cx + dx) + ' ' + (cy + dy) + a + (cx - dx) + ' ' + (cy - dy) +
      a + (cx + dx) + ' ' + (cy + dy) + ' Z';
  }

  function staffSvg(note) {
    var html = '<svg viewBox="0 0 240 ' + HEIGHT + '" aria-hidden="true">';
    for (var i = 0; i < 5; i++) {
      var y = yOf(2 * i);
      html += '<line x1="8" x2="232" y1="' + y + '" y2="' + y + '" stroke="#222" stroke-width="1.4"/>';
    }
    var clef = note ? note.clef : settings.clefs[0];
    /* The treble clef curls round the G line, the second from the bottom;
       the bass clef's dots sit either side of the F line, the second from
       the top. */
    html += clef === 'treble'
      ? '<text class="nq-clef" x="12" y="' + yOf(-1.5) + '" font-size="115">𝄞</text>'
      : '<text class="nq-clef" x="12" y="' + yOf(1.5) + '" font-size="62">𝄢</text>';
    if (note) {
      var p = placement(note);
      p.ledgers.forEach(function (l) {
        var y = yOf(l);
        html += '<line x1="' + (NOTE_X - 15) + '" x2="' + (NOTE_X + 15) + '" y1="' + y +
          '" y2="' + y + '" stroke="#222" stroke-width="1.4"/>';
      });
      var cy = yOf(p.offset);
      /* A whole note: a filled oval with a tilted oval cut out of it, drawn
         as one shape whose inner outline leaves a real hole (the evenodd
         fill rule), so a staff or ledger line through the note shows in the
         middle, as it does in printed music. */
      html += '<path fill="#111" fill-rule="evenodd" d="' + ovalPath(NOTE_X, cy, 9.8, 6.6, 0) +
        ' ' + ovalPath(NOTE_X, cy, 5.6, 3.7, -55) + '"/>';
    }
    return html + '</svg>';
  }

  function drawKeys() {
    var html = '';
    LETTERS.forEach(function (l, i) {
      html += '<button type="button" data-letter="' + i + '" style="--nq-key:' + COLORS[i] +
        '" aria-label="' + l + ', ' + SOLFEGE[i] + ', ' + (i + 1) + '">' + l +
        '<span class="nq-num" aria-hidden="true">' + (i + 1) + '</span></button>';
    });
    el.keys.innerHTML = html;
  }

  /* The best score is kept for each mix of clefs, ranges, time and
     practice. A game
     with no clock has no best, since its length is up to the player. */
  function bestKey() {
    return 'note-quiz-best:' + settings.clefs.slice().sort().map(function (c) {
      return c + '=' + settings.ranges[c].join('-');
    }).join('+') + ':' + settings.seconds + (settings.pick === 'tricky' ? ':tricky' : '');
  }

  function readBest() {
    if (!settings.seconds) { return 0; }
    try { return Number(localStorage.getItem(bestKey())) || 0; } catch (e) { return 0; }
  }

  function writeBest(n) {
    if (!settings.seconds) { return; }
    try { localStorage.setItem(bestKey(), String(n)); } catch (e) { /* private mode */ }
  }

  function clockText(s) {
    return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60);
  }

  /* Ready to start: the staff is empty and the clock shows the full time,
     or 0:00 for a game with no clock. */
  function reset() {
    stopClock();
    state = { running: false, done: false, left: settings.seconds, used: 0, note: null,
              wrong: 0, tried: [], marks: [], missed: [] };
    if (window.Scores) { window.Scores.started(); }
    el.start.textContent = 'Start';
    el.start.hidden = false;
    el.stop.hidden = true;
    say(settings.seconds ? 'Press Start, then name each note as fast as you can.'
                         : 'Press Start, then name each note. Press Stop to finish.');
    draw();
    drawMine();
  }

  /* A timed game counts down to 0:00 and ends there. A game with no clock
     counts up, and ends when Stop is pressed. */
  function start() {
    reset();
    state.running = true;
    state.session = Date.now().toString(36);
    showNext(null);
    drawMine();
    el.start.hidden = true;
    el.stop.hidden = !!settings.seconds;
    say('What note is this?');
    var began = Date.now();
    timer = setInterval(function () {
      state.used = Math.floor((Date.now() - began) / 1000);
      state.left = Math.max(0, settings.seconds - Math.floor((Date.now() - began) / 1000));
      if (settings.seconds && Date.now() - began >= settings.seconds * 1000) { finish(); }
      else { drawClock(); }
    }, 200);
    draw();
  }

  function stopClock() {
    if (timer) { clearInterval(timer); timer = null; }
  }

  function finish() {
    stopClock();
    state.running = false;
    state.done = true;
    state.note = null;
    var t = total();
    var best = readBest();
    var beat = t > best;
    if (beat) { writeBest(t); }
    el.stop.hidden = true;
    say((settings.seconds ? 'Time! ' : 'Done! ') + formatStars(t) + ' star' + (t === 1 ? '' : 's') + ' from ' +
        state.marks.length + ' note' + (state.marks.length === 1 ? '' : 's') + '.' +
        (beat && best > 0 ? ' A new best!' : ''));
    keepScore(t);
    el.start.textContent = 'Play again';
    el.start.hidden = false;
    draw();
    drawMine();
  }

  /* The game's score for My Scores (games/scores.js): its stars, out of
     the notes named. A game with no clock also keeps its time, for the
     right answers a minute on My Scores. A game stopped before any note
     was named is not kept. */
  function keepScore(t) {
    if (!window.Scores || !state.marks.length) { return; }
    var words = function (group) {
      var b = opts.querySelector('[data-' + group + '][aria-pressed="true"]');
      return b ? b.getAttribute('aria-label') || b.textContent.trim() : '';
    };
    window.Scores.record({
      game: 'Note Quiz',
      level: [words('clef') === 'Both' ? 'Both clefs' : words('clef'), words('range') || 'Own range',
        settings.pick === 'tricky' ? 'My tricky notes' : '', words('seconds')].filter(Boolean).join(', '),
      score: t, outOf: state.marks.length, stars: formatStars(t) + ' gold',
      settings: window.Scores.describe(opts),
      details: [settings.seconds ? '' : 'Time: ' + clockText(Math.max(1, state.used)),
        state.missed.length ? 'To practice: ' + groupMissed(state.missed).map(function (g) {
          return nameOf(g.note.step) + ' ' + g.note.clef;
        }).join(', ') : ''].filter(Boolean).join('; ')
    });
  }

  function total() {
    return state.marks.reduce(function (a, b) { return a + b; }, 0);
  }

  function drawClock() {
    el.clock.textContent = clockText(settings.seconds ? state.left : state.used);
    el.clock.classList.toggle('is-low', !!settings.seconds && state.running && state.left <= 10);
  }

  /* One row per clef in play: the lowest and highest note, each with a
     button to move it down a note and one to move it up. */
  function drawRanges() {
    var html = '';
    settings.clefs.forEach(function (c) {
      var r = settings.ranges[c];
      var lim = CLEFS[c].limits;
      var stepper = function (end) {
        return '<span class="nq-step">' +
          '<button type="button" data-move="' + c + ':' + end + ':-1" aria-label="' +
          (end ? 'Highest' : 'Lowest') + ' ' + c + ' note down"' +
          (r[end] - 1 < (end ? r[0] : lim[0]) ? ' disabled' : '') + '>−</button>' +
          '<span class="nq-end">' + nameOf(r[end]) + '</span>' +
          '<button type="button" data-move="' + c + ':' + end + ':1" aria-label="' +
          (end ? 'Highest' : 'Lowest') + ' ' + c + ' note up"' +
          (r[end] + 1 > (end ? lim[1] : r[1]) ? ' disabled' : '') + '>+</button></span>';
      };
      html += '<div class="nq-row" role="group" aria-label="' + c + ' range">' +
        '<span class="nq-label">' + (c === 'treble' ? 'Treble' : 'Bass') + '</span>' +
        stepper(0) + ' <span class="nq-to">to</span> ' + stepper(1) + '</div>';
    });
    el.ranges.innerHTML = html;
    pick('range', presetOf(settings.ranges, settings.clefs));
  }

  function draw() {
    drawClock();
    var t = total();
    el.score.textContent = '★ ' + formatStars(t);
    var best = readBest();
    el.best.textContent = best ? 'Best ' + formatStars(best) : '';
    var html = '';
    state.marks.forEach(function (m) {
      html += '<span class="nq-slot' + (m === 1 ? ' is-full' : '') + '">★</span>';
    });
    el.stars.innerHTML = html;
    el.staff.innerHTML = staffSvg(state.note);
    el.staff.setAttribute('aria-label', state.note
      ? 'A whole note on the ' + state.note.clef + ' staff' : 'An empty staff');
    root.querySelectorAll('[data-letter]').forEach(function (b) {
      var i = Number(b.dataset.letter);
      b.disabled = !state.running;
      b.classList.toggle('is-tried', state.tried.indexOf(i) >= 0);
      b.classList.toggle('is-glowing', !!state.note && state.wrong >= SHOW_ANSWER_AFTER &&
        i === letterOf(state.note.step));
    });
    drawReview();
  }

  /* After the clock runs out: every note not named on the first try, once
     each, with the letter pressed if it was missed once and the count if
     more. */
  function drawReview() {
    el.review.hidden = !state.done;
    if (!state.done) { return; }
    if (!state.marks.length) { el.review.innerHTML = ''; return; }
    if (!state.missed.length) {
      el.review.innerHTML = '<p>Every note right on the first try!</p>';
      return;
    }
    var html = '<p>To practice:</p><ul>';
    groupMissed(state.missed).forEach(function (g) {
      html += '<li><span class="nq-fact">' + nameOf(g.note.step) + '</span> on the ' +
        g.note.clef + ' staff <span class="nq-said">' +
        (g.said.length === 1 ? 'you said ' + LETTERS[g.said[0]]
                             : 'missed ' + g.said.length + ' times') + '</span></li>';
    });
    el.review.innerHTML = html + '</ul>';
  }

  /* ---- My Notes ----

     The staffs in play with every note of their range on them, coloured by
     how it is going. They are put away during a game, since each note has
     its name under it. */
  var STATUS = { weak: 'Needs practice', fair: 'Getting there', solid: 'Solid', 'new': 'Not enough tries yet' };
  var chosen = '';   // the note whose numbers show, such as treble33

  function secondsText(ms) { return (ms / 1000).toFixed(1) + ' seconds'; }

  function mineSvg(clef, tries, usual) {
    var r = settings.ranges[clef], STEP = 28, LEFT = 56;
    var width = LEFT + STEP * (r[1] - r[0] + 1) + 8;
    var html = '<div class="nq-mine-scroll"><svg viewBox="0 0 ' + width + ' 164" style="min-width:' +
      Math.round(width * 0.8) + 'px;max-width:' + Math.round(width * 1.25) + 'px" role="group" aria-label="Your notes on the ' + clef + ' staff">';
    for (var i = 0; i < 5; i++) {
      html += '<line x1="8" x2="' + (width - 8) + '" y1="' + yOf(2 * i) + '" y2="' + yOf(2 * i) + '" stroke="#222" stroke-width="1.2"/>';
    }
    html += clef === 'treble'
      ? '<text class="nq-clef" x="10" y="' + yOf(-1.5) + '" font-size="115">𝄞</text>'
      : '<text class="nq-clef" x="10" y="' + yOf(1.5) + '" font-size="62">𝄢</text>';
    for (var s = r[0]; s <= r[1]; s++) {
      var note = { clef: clef, step: s }, k = keyOf(note), p = placement(note);
      var status = statusOf(sumUp(tries[k]), usual);
      var x = LEFT + STEP * (s - r[0] + 0.5);
      html += '<g class="nq-mine-note is-' + status + (k === chosen ? ' is-chosen' : '') + '" data-note="' + k +
        '" role="button" tabindex="0" aria-pressed="' + (k === chosen) + '" aria-label="' + nameOf(s) + ', ' + STATUS[status] + '">' +
        '<rect x="' + (x - STEP / 2) + '" y="2" width="' + STEP + '" height="160" rx="6"/>';
      p.ledgers.forEach(function (l) {
        html += '<line x1="' + (x - 13) + '" x2="' + (x + 13) + '" y1="' + yOf(l) + '" y2="' + yOf(l) + '" stroke="#222" stroke-width="1.2"/>';
      });
      html += '<ellipse cx="' + x + '" cy="' + yOf(p.offset) + '" rx="8.6" ry="6"/>' +
        '<text x="' + x + '" y="156" text-anchor="middle">' + nameOf(s) + '</text></g>';
    }
    return html + '</svg></div>';
  }

  function drawMine() {
    if (!el.mine) { return; }
    if (state.running) {
      el.mine.innerHTML = '<p>Your notes come back when the game ends.</p>';
      return;
    }
    var tries = readTries(), usual = usualTime(tries), html = '';
    settings.clefs.forEach(function (c) { html += mineSvg(c, tries, usual); });
    html += '<ul class="nq-mine-key">' + ['weak', 'fair', 'solid', 'new'].map(function (s) {
      return '<li><span class="nq-dot is-' + s + '"></span>' + STATUS[s] + '</li>';
    }).join('') + '</ul>';
    var clef = chosen.replace(/\d+/, ''), at = Number(chosen.replace(/\D+/, ''));
    var inPlay = chosen && settings.clefs.indexOf(clef) >= 0 &&
      at >= settings.ranges[clef][0] && at <= settings.ranges[clef][1];
    var text = 'Tap a note to see how it is going.';
    if (inPlay) {
      var sum = sumUp(tries[chosen]);
      text = '<b>' + nameOf(at) + ', ' + clef + ':</b> ' + (sum.tries
        ? STATUS[statusOf(sum, usual)].toLowerCase() + '. Right on ' + sum.right + ' of the last ' +
          (sum.tries === 1 ? 'try' : sum.tries + ' tries') + (sum.ms === null ? '' : ', usually in ' + secondsText(sum.ms)) + '.'
        : 'no tries yet.');
    }
    html += '<p class="nq-mine-say" role="status">' + text + '</p>';
    if (Object.keys(tries).length) {
      html += '<button type="button" class="nq-mine-clear">Clear ' +
        (player() ? player().replace(/&/g, '&amp;').replace(/</g, '&lt;') + '’s notes' : 'these notes') + '</button>';
    }
    el.mine.innerHTML = html;
  }

  function choose(g) {
    chosen = chosen === g.dataset.note ? '' : g.dataset.note;
    var left = [].map.call(el.mine.querySelectorAll('.nq-mine-scroll'), function (d) { return d.scrollLeft; });
    drawMine();
    el.mine.querySelectorAll('.nq-mine-scroll').forEach(function (d, i) { d.scrollLeft = left[i]; });
  }
  if (el.mine) {
    el.mine.addEventListener('click', function (e) {
      var g = e.target.closest('[data-note]');
      if (g) { choose(g); return; }
      if (!e.target.closest('.nq-mine-clear')) { return; }
      if (!confirm('Clear how each note is going' + (player() ? ' for ' + player() : '') +
          ', on both staffs? The scores in My Scores stay.')) { return; }
      var all = readAll();
      delete all[slot()];
      writeAll(all);
      chosen = '';
      drawMine();
    });
    el.mine.addEventListener('keydown', function (e) {
      var g = e.target.closest('[data-note]');
      if (!g || (e.key !== 'Enter' && e.key !== ' ')) { return; }
      e.preventDefault();
      e.stopPropagation();
      var k = g.dataset.note;
      choose(g);
      el.mine.querySelector('[data-note="' + k + '"]').focus({ preventScroll: true });
    });
    /* Another player chosen under the game has notes of their own. */
    document.addEventListener('change', function (e) {
      if (e.target.classList && e.target.classList.contains('scores-who')) { drawMine(); }
    });
  }

  function say(text) { el.status.textContent = text; }

  function guess(i) {
    if (!state.running) { return; }
    var note = state.note;
    if (state.wrong === 0) {
      keepTry(note, i, shownAt === null ? null : Math.round(performance.now() - shownAt));
    }
    if (i === letterOf(note.step)) {
      var mark = starsFor(state.wrong);
      state.marks.push(mark);
      say(mark === 1 ? PRAISE[Math.floor(Math.random() * PRAISE.length)]
                     : 'You got it! No star for that one.');
      showNext(note);
      state.wrong = 0;
      state.tried = [];
      draw();
      el.staff.classList.remove('is-new');
      void el.staff.offsetWidth; // restart the animation
      el.staff.classList.add('is-new');
    } else {
      if (state.wrong === 0) { state.missed.push({ note: note, said: i }); }
      if (state.tried.indexOf(i) < 0) { state.tried.push(i); }
      state.wrong += 1;
      say(state.wrong >= SHOW_ANSWER_AFTER
        ? 'It’s ' + LETTERS[letterOf(note.step)] + '. Press the glowing letter.'
        : 'Not quite. Try again.');
      draw();
      el.staff.classList.remove('is-shaking');
      void el.staff.offsetWidth;
      el.staff.classList.add('is-shaking');
    }
  }

  /* Single-choice buttons: each group holds one pressed button. */
  function pick(group, value) {
    opts.querySelectorAll('[data-' + group + ']').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset[group] === value));
    });
  }

  function onClick(e) {
    var b = e.target.closest('button');
    if (!b || b.disabled) { return; }
    if (b.dataset.letter !== undefined) { guess(Number(b.dataset.letter)); }
    else if (b === el.start) { start(); }
    else if (b === el.stop) { finish(); }
    else if (b.dataset.clef) {
      settings.clefs = b.dataset.clef === 'both' ? ['treble', 'bass'] : [b.dataset.clef];
      pick('clef', b.dataset.clef);
      save();
      drawRanges();
      reset();
    } else if (b.dataset.range) {
      settings.ranges = presetRanges(b.dataset.range);
      save();
      drawRanges();
      reset();
    } else if (b.dataset.move) {
      var m = b.dataset.move.split(':');
      settings.ranges = moveRange(settings.ranges, m[0], Number(m[1]), Number(m[2]));
      save();
      drawRanges();
      reset();
    } else if (b.dataset.pick) {
      settings.pick = b.dataset.pick;
      pick('pick', settings.pick);
      save();
      reset();
    } else if (b.dataset.seconds !== undefined) {
      settings.seconds = Number(b.dataset.seconds);
      pick('seconds', b.dataset.seconds);
      save();
      reset();
    }
  }

  if (window.Scores) { window.Scores.bar(root); }
  root.addEventListener('click', onClick);
  opts.addEventListener('click', onClick);

  /* On a computer the letter keys answer, and so do the number keys, each
     note by its place in the scale of C: 1 for C (do) up to 7 for B (ti).
     Enter or the space bar starts. */
  document.addEventListener('keydown', function (e) {
    if (e.target.closest && e.target.closest('input, textarea, select')) { return; }
    if (e.metaKey || e.ctrlKey || e.altKey) { return; }
    var i = LETTERS.indexOf(e.key.toUpperCase());
    if (i >= 0 && e.key.length === 1) { guess(i); return; }
    if (/^[1-7]$/.test(e.key)) { guess(Number(e.key) - 1); return; }
    if ((e.key === 'Enter' || e.key === ' ') && !state.running) {
      if (e.target.closest && e.target.closest('button')) { return; }
      start();
      e.preventDefault();
    }
  });

  pick('clef', settings.clefs.length > 1 ? 'both' : settings.clefs[0]);
  pick('pick', settings.pick);
  pick('seconds', String(settings.seconds));
  drawKeys();
  drawRanges();
  reset();
})();
