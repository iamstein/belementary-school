/* Interval Quiz: two notes ring, one after the other or together, and the
   child names the step between them: a third, a fifth, an octave. The
   rules are in the pure functions at the top, which load in Node without a
   browser; the rest draws the page and plays through MusicToys, the bells
   and piano player in music-toys.js. */
(function () {
  'use strict';

  var ROUNDS = 15;
  var SHOW_ANSWER_AFTER = 3;   // wrong tries before the answer is shown
  var NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  var COLORS = ['#e0352b', '#e8622a', '#f08c25', '#f5b51f', '#f2d91c', '#8cc63f',
                '#3fae5a', '#1fa39a', '#2b7fc4', '#6c4fb5', '#a24bb0', '#e0679f'];

  /* The steps, by how many half steps they span. Each carries the colour
     of the note it reaches from C, as on the bells, so a fifth is G's teal
     and an octave C's red; and a song whose tune starts with that step
     going up, and one going down where a well-known one does. */
  var STEPS = {
    1:  { name: 'Half step',     song: 'Jaws', down: 'Für Elise' },
    2:  { name: 'Whole step',    song: 'Frère Jacques', down: 'Mary Had a Little Lamb' },
    3:  { name: 'Minor third',   song: 'Greensleeves', down: 'This Old Man' },
    4:  { name: 'Major third',   song: 'When the Saints', down: 'Beethoven\'s Fifth' },
    5:  { name: 'Fourth',        song: 'Here Comes the Bride', down: 'Eine kleine Nachtmusik' },
    6:  { name: 'Tritone',       song: 'Maria, from West Side Story' },
    7:  { name: 'Fifth',         song: 'Twinkle Twinkle', down: 'The Flintstones' },
    8:  { name: 'Minor sixth',   song: 'The Entertainer, from its third note' },
    9:  { name: 'Major sixth',   song: 'My Bonnie', down: 'Nobody Knows the Trouble I\'ve Seen' },
    10: { name: 'Minor seventh', song: 'Somewhere, from West Side Story' },
    11: { name: 'Major seventh', song: 'Take On Me, the chorus' },
    12: { name: 'Octave',        song: 'Somewhere Over the Rainbow' }
  };
  Object.keys(STEPS).forEach(function (k) { STEPS[k].color = COLORS[k % 12]; });

  /* Each level adds steps; a level's name says what it brings in. */
  var LEVELS = [
    { steps: [7, 12],                         name: 'Fifth and octave' },
    { steps: [4, 7, 12],                      name: 'Add the third' },
    { steps: [2, 4, 5, 7, 12],                name: 'Add the second and fourth' },
    { steps: [2, 4, 5, 7, 9, 11, 12],         name: 'Every step of the scale' },
    { steps: [2, 3, 4, 5, 7, 9, 11, 12],      name: 'Add the minor third' },
    { steps: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], name: 'All twelve' }
  ];

  function nameOf(midi) {
    return NAMES[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1);
  }

  /* One round: the step, and the two notes. Going up, the first note is
     between G3 and G4; going down, between G4 and G5, so both notes stay
     around middle C. Together, the lower one rings with the higher. The
     same step does not come twice running unless the level has only one. */
  function makeRound(level, direction, rng, last) {
    rng = rng || Math.random;
    var steps = LEVELS[level - 1].steps, semis;
    do { semis = steps[Math.floor(rng() * steps.length)]; } while (steps.length > 1 && semis === last);
    var dir = direction === 'any' ? ['up', 'down', 'together'][Math.floor(rng() * 3)] : direction;
    var first = (dir === 'down' ? 67 : 55) + Math.floor(rng() * 13);
    var second = dir === 'down' ? first - semis : first + semis;
    return { semis: semis, dir: dir, first: first, second: second };
  }

  function starsFor(wrong) { return wrong === 0 ? 1 : 0; }

  var api = { STEPS: STEPS, LEVELS: LEVELS, makeRound: makeRound, nameOf: nameOf, starsFor: starsFor };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  /* ---------- The page ---------- */

  var root = document.getElementById('iq-game');
  var opts = document.getElementById('iq-options');
  if (!root || !opts || !window.MusicToys) { return; }

  var STORE = 'interval-quiz-1';
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { saved = {}; }
  var settings = {
    level: saved.level >= 1 && saved.level <= LEVELS.length ? saved.level : 1,
    direction: { up: 1, down: 1, together: 1, any: 1 }[saved.direction] ? saved.direction : 'up',
    sound: saved.sound === 'bells' ? 'bells' : 'piano',
    songs: saved.songs === 'off' ? 'off' : 'on'
  };
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch (e) { /* private mode */ }
  }

  var el = {
    stars: root.querySelector('.iq-stars'),
    count: root.querySelector('.iq-count'),
    tries: root.querySelector('.iq-tries'),
    ask: root.querySelector('.iq-ask'),
    notes: root.querySelector('.iq-notes'),
    listen: root.querySelector('.iq-listen'),
    back: root.querySelector('.iq-back'),
    forward: root.querySelector('.iq-forward'),
    choices: root.querySelector('.iq-choices'),
    status: root.querySelector('.iq-status'),
    review: root.querySelector('.iq-review'),
    again: root.querySelector('.iq-new')
  };
  var PRAISE = ['Yes!', 'Nice!', 'You got it!', 'Great!', 'Right!', 'Super!'];
  var state;

  /* ----- Sound ----- */

  var voices = [], timers = [], advance = null;

  /* A right answer's chime: two small bells, the second a fourth above the
     first, each with a few quiet overtones and a quick fade, made with the
     sound engine directly rather than from recordings. */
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

  /* Moves on to the next pair by itself, after a pause. */
  function moveOn(ms) {
    clearTimeout(advance);
    advance = setTimeout(function () { advance = null; next(); }, ms);
  }
  function hush() {
    timers.forEach(clearTimeout);
    timers = [];
    voices.forEach(function (v) { window.MusicToys.stop(v); });
    voices = [];
  }
  function note(midi, ms, hold) {
    timers.push(setTimeout(function () {
      var v = window.MusicToys.play(settings.sound, midi + (settings.sound === 'bells' ? 12 : 0));
      if (!v) { return; }
      voices.push(v);
      timers.push(setTimeout(function () { window.MusicToys.stop(v); }, hold));
    }, ms));
  }
  /* The two notes: the first, then the second most of a second later; or
     both at once. */
  function play(r) {
    hush();
    if (r.dir === 'together') {
      note(r.first, 0, 1900);
      note(r.second, 0, 1900);
    } else {
      note(r.first, 0, 1500);
      note(r.second, 750, 1500);
    }
  }

  /* ----- Drawing ----- */

  function noteHtml(midi) {
    var pc = ((midi % 12) + 12) % 12;
    return '<span class="iq-note" style="background:' + COLORS[pc] + ';color:' + ink(COLORS[pc]) + '">' +
      NAMES[pc] + '<sub>' + (Math.floor(midi / 12) - 1) + '</sub></span>';
  }
  function ink(hex) {
    var v = [1, 3, 5].map(function (i) {
      var c = parseInt(hex.substr(i, 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    var l = 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    return 1.05 / (l + 0.05) >= (l + 0.05) / 0.0625 ? '#fff' : '#2a1a0e';
  }

  /* The song for a step the way this round's notes go: going down, the
     song going down, if there is a well-known one; going up or together,
     the song going up. */
  function songFor(semis) {
    var st = STEPS[semis], r = shown();
    return r && r.dir === 'down' ? st.down || '' : st.song;
  }

  /* Back and Next look at pairs already answered: state.view is the one
     shown, counting from 0, or null for the game itself. */
  function viewing() { return state.view != null; }
  function shown() { return viewing() ? state.past[state.view].round : state.round; }

  function drawChoices() {
    el.choices.innerHTML = LEVELS[settings.level - 1].steps.map(function (s, i) {
      var st = STEPS[s], song = songFor(s);
      return '<button type="button" class="iq-choice" data-semis="' + s + '" style="--iq:' + st.color + ';--iq-on:' + ink(st.color) + '">' +
        '<b>' + st.name + '</b><span class="iq-half">' + s + ' half step' + (s === 1 ? '' : 's') + '</span>' +
        (settings.songs === 'on' && song ? '<span class="iq-song">' + song + '</span>' : '') +
        '<span class="iq-key" aria-hidden="true">' + (i + 1 < 10 ? i + 1 : i + 1 === 10 ? 0 : '') + '</span></button>';
    }).join('');
  }

  function draw() {
    var stars = '';
    for (var i = 0; i < ROUNDS; i++) {
      stars += '<span class="iq-slot' + (state.marks[i] === 1 ? ' is-full' : '') + '">★</span>';
    }
    el.stars.innerHTML = stars;
    var got = state.marks.reduce(function (a, b) { return a + b; }, 0);
    el.stars.setAttribute('aria-label', got + ' of ' + ROUNDS + ' stars');
    var looking = viewing(), done = state.done && !looking, over = looking || state.over;
    el.count.textContent = looking ? 'Back at step ' + (state.view + 1) + ' of ' + ROUNDS :
      state.done ? '' : 'Step ' + (state.at + 1) + ' of ' + ROUNDS;
    var tries = '';
    for (var t = 0; t < SHOW_ANSWER_AFTER && !state.done && !looking; t++) {
      tries += '<span class="iq-try' + (t < state.wrong ? ' is-used' : '') + '"></span>';
    }
    el.tries.innerHTML = tries;
    var r = shown(), missed = looking ? state.past[state.view].missed : state.missed;
    el.ask.textContent = done ? '' : r.dir === 'together' ? 'Two notes together' :
      'Two notes, going ' + r.dir;
    el.notes.innerHTML = over && !done ? noteHtml(r.first) +
      '<span class="iq-arrow">' + (r.dir === 'together' ? '+' : r.dir === 'up' ? '↗' : '↘') + '</span>' + noteHtml(r.second) : '';
    el.listen.hidden = done;
    el.listen.textContent = state.heard || looking ? '🔁 Again' : '▶ Listen';
    el.back.hidden = !state.past.length;
    el.back.disabled = state.view === 0;
    el.forward.hidden = !looking;
    root.querySelectorAll('.iq-choice').forEach(function (b) {
      var s = Number(b.dataset.semis);
      b.classList.toggle('is-wrong', missed.indexOf(s) >= 0);
      b.classList.toggle('is-right', over && s === r.semis);
      b.disabled = done || over;
    });
    el.review.hidden = !done;
    if (done) { el.review.innerHTML = review(); }
  }

  /* The end of a game: each step heard, and how often it was named on the
     first try. */
  function review() {
    var rows = {};
    state.log.forEach(function (x) {
      var row = rows[x.semis] || (rows[x.semis] = { rang: 0, first: 0 });
      row.rang += 1;
      if (x.star) { row.first += 1; }
    });
    return '<b>On the first try:</b> ' + Object.keys(rows).sort(function (a, b) { return a - b; }).map(function (s) {
      return STEPS[s].name.toLowerCase() + ' ' + rows[s].first + ' of ' + rows[s].rang;
    }).join(', ') + '.';
  }

  function say(text) { el.status.textContent = text; }

  /* A step's name with a or an in front: a fifth, an octave. */
  function aStep(semis) {
    var n = STEPS[semis].name.toLowerCase();
    return (/^[aeiou]/.test(n) ? 'an ' : 'a ') + n;
  }

  /* ----- Playing ----- */

  function newGame() {
    clearTimeout(advance);
    advance = null;
    hush();
    state = { at: 0, marks: [], log: [], done: false, last: null, past: [], view: null };
    if (window.Scores) { window.Scores.started(); }
    drawChoices();
    newRound(false);
  }

  function newRound(sound) {
    state.round = makeRound(settings.level, settings.direction, Math.random, state.last);
    state.last = state.round.semis;
    state.wrong = 0;
    state.missed = [];
    state.over = false;
    state.heard = false;
    drawChoices();
    if (sound) {
      state.heard = true;
      play(state.round);
      say('What step is that?');
    } else {
      say('Press Listen to hear two notes, then pick the step between them.');
    }
    draw();
  }

  function listen() {
    if (viewing()) { play(shown()); return; }
    if (state.done) { return; }
    state.heard = true;
    play(state.round);
    if (!state.over && !state.wrong) { say('What step is that?'); }
    draw();
  }

  function guess(semis) {
    if (state.done || state.over) { return; }
    if (!state.heard) { listen(); return; }
    var r = state.round, st = STEPS[r.semis];
    if (semis === r.semis) {
      var star = starsFor(state.wrong);
      state.marks.push(star);
      state.log.push({ semis: r.semis, star: star === 1 });
      state.past.push({ round: r, missed: state.missed.slice() });
      state.over = true;
      say((star ? PRAISE[Math.floor(Math.random() * PRAISE.length)] : 'You got it! No star for that one.') +
        ' ' + nameOf(r.first) + (r.dir === 'together' ? ' with ' : ' to ') + nameOf(r.second) + ' is ' +
        aStep(r.semis) + ', ' + r.semis + ' half step' + (r.semis === 1 ? '' : 's') + '.');
      hush();
      chime();
      draw();
      moveOn(1600);
      return;
    }
    state.wrong += 1;
    if (state.missed.indexOf(semis) < 0) { state.missed.push(semis); }
    if (state.wrong >= SHOW_ANSWER_AFTER) {
      state.marks.push(0);
      state.log.push({ semis: r.semis, star: false });
      state.past.push({ round: r, missed: state.missed.slice() });
      state.over = true;
      say('It was ' + aStep(r.semis) + ', ' + r.semis + ' half step' + (r.semis === 1 ? '' : 's') +
        (settings.songs === 'on' && songFor(r.semis) ? ', the start of ' + songFor(r.semis) : '') + '. Listen once more.');
      play(r);
      draw();
      moveOn(3400);
      return;
    }
    var wide = semis < r.semis ? 'wider' : 'narrower';
    say('Not ' + aStep(semis) + '. The step is ' + wide + ' than that. Listen again and try once more.');
    draw();
  }

  /* The game's score for My Scores (games/scores.js): its stars, out of
     the steps in a game. */
  function keepScore(got) {
    if (!window.Scores) { return; }
    window.Scores.record({
      game: 'Interval Quiz', level: 'Level ' + settings.level + ', ' + LEVELS[settings.level - 1].name,
      score: got, outOf: ROUNDS, stars: got + ' gold',
      settings: window.Scores.describe(opts),
      details: review().replace(/<[^>]*>/g, '')
    });
  }

  function next() {
    if (!state.over || viewing()) { return; }
    state.at += 1;
    if (state.at >= ROUNDS) {
      hush();
      state.done = true;
      var got = state.marks.reduce(function (a, b) { return a + b; }, 0);
      state.ending = 'You got ' + got + ' star' + (got === 1 ? '' : 's') + ' of ' + ROUNDS + '. Press New game to play again.';
      say(state.ending);
      keepScore(got);
      draw();
      return;
    }
    newRound(true);
  }

  /* Back: holds the game where it is and plays the pair before, with its
     answer showing; the first press after a right answer shows that pair,
     before the game moves on. It changes no stars. */
  function back() {
    if (!state.past.length) { return; }
    clearTimeout(advance);
    advance = null;
    state.view = viewing() ? Math.max(0, state.view - 1) : state.past.length - 1;
    showPast();
  }
  /* Next: on to the pair after, and from the last one back to the game,
     which carries on where it was. */
  function forward() {
    if (!viewing()) { return; }
    if (state.view < state.past.length - 1) { state.view += 1; showPast(); return; }
    state.view = null;
    drawChoices();
    if (state.done) { hush(); say(state.ending); draw(); }
    else if (state.over) { next(); }
    else {
      if (state.heard) { play(state.round); }
      say(state.heard ? 'What step is that?' : 'Press Listen to hear two notes, then pick the step between them.');
      draw();
    }
  }
  function showPast() {
    var r = shown();
    play(r);
    drawChoices();
    say(nameOf(r.first) + (r.dir === 'together' ? ' with ' : ' to ') + nameOf(r.second) + ' is ' +
      aStep(r.semis) + ', ' + r.semis + ' half step' + (r.semis === 1 ? '' : 's') +
      (settings.songs === 'on' && songFor(r.semis) ? ', the start of ' + songFor(r.semis) : '') + '.');
    draw();
  }

  if (window.Scores) { window.Scores.bar(root); }
  root.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b || b.disabled) { return; }
    if (b === el.listen) { listen(); }
    else if (b === el.back) { back(); }
    else if (b === el.forward) { forward(); }
    else if (b === el.again) { newGame(); }
    else if (b.dataset.semis) { guess(Number(b.dataset.semis)); }
  });

  /* On a computer: Space or L listens, and the number keys pick the steps
     in order (0 for the tenth). */
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) { return; }
    if (e.target.closest && e.target.closest('input, textarea, select')) { return; }
    var steps = LEVELS[settings.level - 1].steps;
    if (e.code === 'Space' || e.code === 'KeyL') { e.preventDefault(); listen(); }
    else if (e.code === 'ArrowLeft') { e.preventDefault(); back(); }
    else if (e.code === 'ArrowRight') { e.preventDefault(); forward(); }
    else if (/^Digit[0-9]$/.test(e.code)) {
      var n = Number(e.code.slice(5)), i = n === 0 ? 9 : n - 1;
      if (i < steps.length) { guess(steps[i]); }
    }
  });

  function drawSettings() {
    var levels = opts.querySelector('.iq-level-buttons');
    if (!levels.children.length) {
      levels.innerHTML = LEVELS.map(function (l, i) {
        return '<button type="button" data-level="' + (i + 1) + '"><b>' + (i + 1) + '</b> ' + l.name + '</button>';
      }).join('');
    }
    ['level', 'direction', 'sound', 'songs'].forEach(function (key) {
      opts.querySelectorAll('[data-' + key + ']').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset[key] === String(settings[key])));
      });
    });
  }

  opts.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) { return; }
    var key = ['level', 'direction', 'sound', 'songs'].filter(function (k) { return b.dataset[k]; })[0];
    if (!key) { return; }
    settings[key] = key === 'level' ? Number(b.dataset.level) : b.dataset[key];
    save();
    drawSettings();
    // The sound and the songs change without starting a new game.
    if (key === 'songs') { drawChoices(); draw(); return; }
    if (key === 'sound') { return; }
    newGame();
  });

  drawSettings();
  newGame();
})();
