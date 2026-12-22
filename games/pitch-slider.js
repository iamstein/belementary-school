/* Pitch Slider: the game names a note, such as A4, and the child moves a
   slider until the piano plays that note, then presses Go. The slider
   carries no letters, and its range moves each round, so only the ear can
   find the note. The rules are in the pure functions at the top, which
   load in Node without a browser; the rest draws the page and plays. */
(function () {
  'use strict';

  var NOTES_PER_GAME = 10;
  var NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  var FLATS = ['', 'D♭', '', 'E♭', '', '', 'G♭', '', 'A♭', '', 'B♭', ''];
  var WHITE = [0, 2, 4, 5, 7, 9, 11];
  var ALL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  var OCTAVES = [3, 4, 5];

  /* How far one step of the slider moves, in semitones, and how near a
     guess has to be to count. Smooth moves a cent at a time, and anything
     within a quarter of a semitone of the note counts. */
  var STEPS = {
    half:    { size: 1,    near: 0.01 },
    quarter: { size: 0.5,  near: 0.01 },
    smooth:  { size: 0.01, near: 0.25 }
  };

  /* The piano recordings reach from A1 to C7, and a note can be played up
     to a semitone and a half from one, so the slider stays inside these. */
  var LOWEST = 32, HIGHEST = 97;

  /* MIDI numbering: middle C, C4, is 60. */
  function midiOf(pc, octave) { return 12 * (octave + 1) + pc; }

  function nameOf(midi) {
    var pc = ((midi % 12) + 12) % 12;
    return NAMES[pc] + (Math.floor(midi / 12) - 1);
  }

  function pick(list, rng) { return list[Math.floor(rng() * list.length)]; }

  /* One round: the note asked for, the pitch at the left end of the slider,
     and where the slider starts, counted in semitones from the left end.
     The note sits at least a semitone in from either end, so with a slider
     one octave wide no other note of the same name is on it. The slider
     starts at least two semitones from the note. */
  function makeRound(o, rng) {
    rng = rng || Math.random;
    var target;
    do {
      target = midiOf(pick(o.notes, rng), pick(o.octaves, rng));
    } while (o.notes.length * o.octaves.length > 1 && target === o.last);
    var lo = Math.max(LOWEST, target - o.span + 1);
    var hi = Math.min(HIGHEST - o.span, target - 1);
    var low = lo + Math.floor(rng() * (hi - lo + 1));
    var size = STEPS[o.steps].size;
    var places = Math.round(o.span / size);
    var start;
    do {
      start = Math.round(rng() * places) * size;
    } while (Math.abs(low + start - target) < 2);
    return { target: target, low: low, start: start };
  }

  /* A guess, as a pitch in semitones, against the note asked for. */
  function judge(guess, target, steps) {
    var off = guess - target;
    var near = STEPS[steps].near;
    if (Math.abs(off) <= near) { return { right: true, off: off }; }
    var octaves = Math.round(off / 12);
    if (octaves !== 0 && Math.abs(off - 12 * octaves) <= near) {
      return { right: false, off: off, octave: octaves };
    }
    return { right: false, off: off, high: off > 0, little: Math.abs(off) <= 1 };
  }

  /* A sung guess against the note asked for. Any octave counts, since a
     voice may not reach the octave asked, so the guess is moved to the
     note's octave first. How near counts depends on Steps: the nearest
     note on half steps, a quarter of a semitone on quarter steps, and
     12 cents on smooth. */
  var SING_NEAR = { half: 0.5, quarter: 0.25, smooth: 0.12 };
  function judgeSung(guess, target, steps) {
    var octaves = Math.round((guess - target) / 12);
    var off = guess - 12 * octaves - target;
    return { right: Math.abs(off) <= SING_NEAR[steps], off: off, octave: octaves,
      high: off > 0, little: Math.abs(off) <= 1 };
  }

  /* The note being held, once the voice has stayed within 40 cents of
     one pitch for a second with no gap longer than 0.15 s: the middle of
     its readings. reads is a list of { t, m }, times in seconds and
     pitches as MIDI numbers, oldest first; now is the time. Null until
     then. */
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

  var api = { makeRound: makeRound, judge: judge, judgeSung: judgeSung, steadyPitch: steadyPitch,
              nameOf: nameOf, midiOf: midiOf, STEPS: STEPS, LOWEST: LOWEST, HIGHEST: HIGHEST };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
    return;
  }

  /* ---- The page ---- */

  var root = document.getElementById('ps-game');
  var opts = document.getElementById('ps-options');
  if (!root || !opts || !window.MusicToys) { return; }

  /* letter is 'white', 'all' or one pitch class, 0 for C to 11 for B;
     number is an octave from 2 to 6, or 'any' for 3 to 5. */
  /* tries is how many wrong guesses on one note before it is shown, from
     1 to 5, or 0 for no limit. */
  var settings = { steps: 'half', letter: 'white', number: '4', span: 12, tries: 3,
                   tonic: 'off',   // the Play C and Play scale buttons: 'off', 'c' or 'scale'
                   answer: 'slide' };  // 'slide', or 'sing' to answer by singing
  /* The settings are kept on this device, and each saved one is used only
     if it is still one of the choices. */
  var STORE = 'pitch-slider-1';
  (function () {
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { saved = {}; }
    var has = function (attr, v) { return !!opts.querySelector('[data-' + attr + '="' + v + '"]'); };
    var option = function (cls, v) { return !!opts.querySelector('.' + cls + ' option[value="' + v + '"]'); };
    if (has('steps', saved.steps)) { settings.steps = saved.steps; }
    if (has('span', saved.span)) { settings.span = saved.span; }
    if (has('tonic', saved.tonic)) { settings.tonic = saved.tonic; }
    if (has('answer', saved.answer)) { settings.answer = saved.answer; }
    if (option('ps-letter', saved.letter)) { settings.letter = saved.letter; }
    if (option('ps-number', saved.number)) { settings.number = saved.number; }
    if (option('ps-tries-pick', saved.tries)) { settings.tries = saved.tries; }
  })();
  function save() { try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch (e) { /* private mode */ } }
  var state;
  var PRAISE = ['Yes!', 'Nice!', 'You found it!', 'Great ears!', 'Right!', 'Super!'];

  /* The star for each note: 1, a rainbow star, for the first try, 2, a
     yellow star, for the second, 3, a blue star, for the third, and 0, no
     star, after that or for a note shown. */
  function starFor(wrong) { return wrong < 3 ? wrong + 1 : 0; }
  function starCount(marks) { return marks.filter(function (m) { return m > 0; }).length; }
  var STAR_CLASS = { 1: ' is-full', 2: ' is-second', 3: ' is-third' };
  var STAR_SAY = {
    2: 'You got it on the second try! A yellow star.',
    3: 'You got it on the third try! A blue star.',
    0: 'You got it! No star for that one.'
  };
  var STAR_KINDS = [
    { m: 1, cls: 'is-full', name: 'rainbow', when: 'on the first try' },
    { m: 2, cls: 'is-second', name: 'yellow', when: 'on the second try' },
    { m: 3, cls: 'is-third', name: 'blue', when: 'on the third try' }
  ];

  /* The end of a game counts each kind of star. */
  function starSummary(marks) {
    var rows = STAR_KINDS.map(function (k) {
      var c = marks.filter(function (m) { return m === k.m; }).length;
      return '<li><span class="ps-slot ' + k.cls + '">★</span> ' + c + ' ' + k.name +
        ' star' + (c === 1 ? '' : 's') + ', ' + k.when + '</li>';
    });
    var none = marks.filter(function (m) { return m === 0; }).length;
    if (none) { rows.push('<li><span class="ps-slot">★</span> ' + none + ' with no star</li>'); }
    return '<ul class="ps-summary">' + rows.join('') + '</ul>';
  }

  var el = {
    stars: root.querySelector('.ps-stars'),
    count: root.querySelector('.ps-count'),
    tries: root.querySelector('.ps-tries'),
    target: root.querySelector('.ps-target'),
    slider: root.querySelector('.ps-slider'),
    marks: root.querySelector('.ps-marks'),
    go: root.querySelector('.ps-go'),
    sing: root.querySelector('.ps-sing'),
    slide: root.querySelector('.ps-slide'),
    show: root.querySelector('.ps-show'),
    next: root.querySelector('.ps-next'),
    tonic: root.querySelector('.ps-tonic'),
    scale: root.querySelector('.ps-scale'),
    status: root.querySelector('.ps-status'),
    review: root.querySelector('.ps-review'),
    again: root.querySelector('.ps-new')
  };

  function pitch() { return state.round.low + Number(el.slider.value); }

  /* ----- Sound ----- */

  /* Moving the slider plays the piano at its pitch. On Smooth a note still
     ringing slides along with the slider; otherwise each new place strikes
     a new note, at most one every 90 milliseconds while the slider moves. */
  var voice = null, voiceAt = 0, heard = null, waiting = null;

  function sound(p, force) {
    var now = performance.now();
    if (!force && p === heard) { return; }
    if (settings.steps === 'smooth' && voice && now - voiceAt < 1500 && window.MusicToys.bend(voice, p)) {
      heard = p;
      return;
    }
    clearTimeout(waiting);
    if (!force && now - voiceAt < 90) {
      waiting = setTimeout(function () { sound(pitch(), true); }, 90 - (now - voiceAt));
      return;
    }
    if (voice) { window.MusicToys.stop(voice); }
    voice = window.MusicToys.play('piano', p);
    voiceAt = now;
    heard = p;
  }

  function hush() {
    scaleTimers.forEach(clearTimeout);
    scaleTimers = [];
    clearTimeout(waiting);
    if (voice) { window.MusicToys.stop(voice); }
    voice = null;
    heard = null;
  }

  /* Play C rings the C at the foot of the asked note's octave, and Play
     scale rings C up to high C from it, for someone who finds a note by
     counting up from C. Moving the slider, Go or a new note cuts a scale
     short. */
  var SCALE = [0, 2, 4, 5, 7, 9, 11, 12];
  var scaleTimers = [];

  function footC() { return 12 * Math.floor(state.round.target / 12); }

  function playC() {
    if (state.done || settings.tonic === 'off') { return; }
    pauseForPiano();
    hush();
    voice = window.MusicToys.play('piano', footC());
  }

  function playScale() {
    if (state.done || settings.tonic !== 'scale') { return; }
    pauseForPiano();
    hush();
    var c = footC();
    SCALE.forEach(function (step, i) {
      scaleTimers.push(setTimeout(function () {
        if (voice) { window.MusicToys.stop(voice); }
        voice = window.MusicToys.play('piano', c + step);
        voiceAt = performance.now();
      }, i * 380));
    });
  }

  /* The microphone would take the piano for the singer, so listening
     stops while Play C or Play scale sounds. */
  function pauseForPiano() {
    if (!listen) { return; }
    stopListening();
    say('Press Sing when you are ready.');
  }

  /* ----- Drawing ----- */

  function noteHtml(midi) {
    var pc = ((midi % 12) + 12) % 12;
    var html = NAMES[pc] + '<sub>' + (Math.floor(midi / 12) - 1) + '</sub>';
    return FLATS[pc] ? html + '<span class="ps-alt"> or ' + FLATS[pc] + '<sub>' +
      (Math.floor(midi / 12) - 1) + '</sub></span>' : html;
  }

  function drawSettings() {
    opts.querySelectorAll('[data-steps]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.steps === settings.steps));
    });
    opts.querySelector('.ps-letter').value = settings.letter;
    opts.querySelector('.ps-number').value = settings.number;
    opts.querySelector('.ps-tries-pick').value = String(settings.tries);
    opts.querySelectorAll('[data-span]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(Number(b.dataset.span) === settings.span));
    });
    opts.querySelectorAll('[data-tonic]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.tonic === settings.tonic));
    });
    opts.querySelectorAll('[data-answer]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.answer === settings.answer));
    });
  }

  function newGame() {
    stopListening();
    hush();
    state = { at: 0, marks: [], done: false, last: null };
    if (window.Scores) { window.Scores.started(); }
    newRound();
  }

  /* The game's score for My Scores (games/scores.js): its stars of any
     kind, out of the notes in a game. */
  var STEP_WORDS = { half: 'half steps', quarter: 'quarter steps', smooth: 'smooth' };
  function keepScore(got) {
    if (!window.Scores) { return; }
    var kinds = STAR_KINDS.map(function (k) {
      return state.marks.filter(function (m) { return m === k.m; }).length + ' ' + k.name;
    }).join(', ');
    window.Scores.record({
      game: 'Pitch Slider',
      level: (singing() ? 'Sing' : 'Slide') + ', ' + STEP_WORDS[settings.steps],
      score: got, outOf: NOTES_PER_GAME, stars: kinds,
      settings: window.Scores.describe(opts)
    });
  }

  /* The first note of a game is C4, middle C, whenever the Note lists
     allow it, so there is a known place to start from; the rest are drawn
     at random. */
  function newRound() {
    var notes = settings.letter === 'white' ? WHITE : settings.letter === 'all' ? ALL : [Number(settings.letter)];
    var octaves = settings.number === 'any' ? OCTAVES : [Number(settings.number)];
    if (state.at === 0 && notes.indexOf(0) >= 0 && octaves.indexOf(4) >= 0) {
      notes = [0];
      octaves = [4];
    }
    var r = makeRound({
      notes: notes,
      octaves: octaves,
      span: settings.span,
      steps: settings.steps,
      last: state.last
    });
    state.round = r;
    state.last = r.target;
    state.wrong = 0;
    state.over = false;     // the note has been found or shown
    state.guesses = [];
    el.slider.min = 0;
    el.slider.max = settings.span;
    /* When singing, the slider shows the voice, so it moves smoothly. */
    el.slider.step = singing() ? 0.01 : STEPS[settings.steps].size;
    el.slider.value = r.start;
    el.target.innerHTML = noteHtml(r.target);
    root.querySelector('.ps-verb').textContent = singing() ? 'Sing' : 'Find';
    say(singing() ? 'Press Sing, then sing ' + nameOf(r.target) + ' and hold it.' :
      'Slide until you hear ' + nameOf(r.target) + ', then press Go.');
    draw();
  }

  function say(text) { el.status.textContent = text; }

  function place(semitones) { return semitones / settings.span; }

  function draw() {
    var n = NOTES_PER_GAME;
    var stars = '';
    for (var i = 0; i < n; i++) {
      stars += '<span class="ps-slot' + (STAR_CLASS[state.marks[i]] || '') + '">★</span>';
    }
    el.stars.innerHTML = stars;
    var got = starCount(state.marks);
    el.stars.setAttribute('aria-label', got + ' of ' + n + ' stars');
    el.count.textContent = state.done ? '' : 'Note ' + (state.at + 1) + ' of ' + n;
    var tries = '';
    for (var t = 0; t < settings.tries && !state.done; t++) {
      tries += '<span class="ps-try' + (t < state.wrong ? ' is-used' : '') + '"></span>';
    }
    el.tries.innerHTML = tries;
    el.go.hidden = state.over || state.done || singing();
    el.sing.hidden = state.over || state.done || !singing();
    el.sing.textContent = listen ? '■ Stop' : '🎤 Sing';
    el.slide.classList.toggle('is-sung', singing());
    el.show.hidden = state.over || state.done;
    el.next.hidden = !state.over || state.done;
    el.tonic.hidden = settings.tonic === 'off' || state.done;
    el.scale.hidden = settings.tonic !== 'scale' || state.done;
    el.slider.disabled = state.done;
    /* Each wrong guess leaves a mark on the track, blue for too low and
       red for too high, and the note found or shown leaves a gold one. */
    var marks = state.guesses.map(function (g) {
      return '<span class="ps-mark ' + (g.high ? 'is-high' : 'is-low') + '" style="--f:' + place(g.at) + '"></span>';
    });
    if (state.over) {
      marks.push('<span class="ps-mark is-note" style="--f:' + place(state.round.target - state.round.low) +
        '"><span class="ps-mark-name">' + nameOf(state.round.target) + '</span></span>');
    }
    el.marks.innerHTML = marks.join('');
    el.review.hidden = !state.done;
    if (state.done) {
      el.review.innerHTML = starSummary(state.marks);
    }
  }

  /* ----- Playing ----- */

  /* A guess: the slider's pitch on Go, or `sung`, the pitch held when
     answering by singing. */
  function go(sung) {
    if (state.done || state.over) { return; }
    hush();
    var bySinging = typeof sung === 'number';
    var p = bySinging ? sung : pitch();
    var r = bySinging ? judgeSung(p, state.round.target, settings.steps) : judge(p, state.round.target, settings.steps);
    if (r.right) {
      state.marks.push(starFor(state.wrong));
      state.over = true;
      var off = Math.round(Math.abs(r.off) * 100) === 0 ? ' Right on it, 0 cents off.' :
          ' You were ' + cents(r.off) + ' ' + (r.off > 0 ? 'high' : 'low') + '.';
      if (bySinging && r.octave) {
        var k = Math.abs(r.octave);
        off += ' You sang it ' + (k === 1 ? 'an octave' : k + ' octaves') + (r.octave < 0 ? ' lower' : ' higher') +
          ', which counts.';
      }
      off += centWord();
      var star = starFor(state.wrong);
      say((star === 1 ? pick(PRAISE, Math.random) : STAR_SAY[star]) +
          ' That’s ' + nameOf(state.round.target) + '.' + off);
      if (bySinging) { el.slider.value = state.round.target - state.round.low; }
      sound(bySinging ? state.round.target : p, true);
      draw();
      return;
    }
    state.wrong += 1;
    state.guesses.push({ at: bySinging ? knobAt(p) : Number(el.slider.value), high: r.off > 0 });
    if (settings.tries && state.wrong >= settings.tries) {
      showNote('Here is ' + nameOf(state.round.target) + ', marked in gold. Listen, then press Next note.');
      return;
    }
    if (bySinging) {
      say((r.little ? 'A little too ' : 'Too ') + (r.high ? 'high' : 'low') + ', by ' + cents(r.off) +
          '. Take a breath, then sing it again.' + centWord());
      draw();
      listenAgain();
      return;
    }
    if (r.octave) {
      say('That’s the right note, but an octave too ' + (r.octave > 0 ? 'high' : 'low') + ', by ' +
          cents(r.off) + '. Try again.' + centWord());
    } else {
      say((r.little ? 'A little too ' : 'Too ') + (r.high ? 'high' : 'low') + ', by ' + cents(r.off) +
          '. Try again.' + centWord());
    }
    draw();
  }

  /* ----- Answering by singing ----- */

  function singing() { return settings.answer === 'sing'; }

  /* Where a pitch sits on the slider, moved by whole octaves to fit on it
     if it can, so the knob follows any voice without naming its octave. */
  function knobAt(m) {
    var pos = m - state.round.low;
    while (pos < 0 && pos + 12 <= settings.span + 0.5) { pos += 12; }
    while (pos > settings.span && pos - 12 >= -0.5) { pos -= 12; }
    return Math.max(0, Math.min(settings.span, pos));
  }

  /* listen, while the microphone is listening: { ctx, frame, reads,
     lastVoice, quiet }. quiet is set after a wrong guess: nothing is
     judged until the voice has stopped for 0.4 s, so a wrong note still
     being held does not use up the tries. */
  var listen = null, micUsed = false;

  function startListening(quiet) {
    if (listen || state.done || state.over) { return; }
    var a = window.MusicToys.audio();
    if (!a) { say('This browser has no sound engine for the game.'); return; }
    hush();
    var mine = { ctx: a.ctx, frame: 0, reads: [], lastVoice: -1, quiet: !!quiet, holding: false };
    listen = mine;
    draw();
    if (!quiet) { say('Getting the microphone ready…'); }
    window.VoiceMic.open(a.ctx).then(function () {
      if (listen !== mine) { return; }
      micUsed = true;
      mine.lastVoice = a.ctx.currentTime;
      if (!quiet) { say('Listening. Sing ' + nameOf(state.round.target) + ' and hold it.'); }
      mine.frame = requestAnimationFrame(hearTick);
    }, function (err) {
      if (listen !== mine) { return; }
      listen = null;
      if (err && (err.name === 'NotAllowedError' || err.name === 'SecurityError')) {
        say('The microphone is blocked. Allow it for this site in the browser\'s settings, then press Sing again.');
      } else {
        say('No microphone was found. Choose Slide under Answer to play with the slider.');
      }
      draw();
    });
  }

  function hearTick() {
    var L = listen;
    if (!L) { return; }
    if (window.VoiceMic.stuck()) {
      stopListening();
      say('The sound stopped when the microphone came on. Press Sing again.');
      draw();
      return;
    }
    var now = L.ctx.currentTime;
    var m = window.VoiceMic.hear();
    if (m !== null) {
      L.lastVoice = now;
      L.reads.push({ t: now, m: m });
      el.slider.value = knobAt(m);
    }
    while (L.reads.length && L.reads[0].t < now - 2) { L.reads.shift(); }
    if (L.quiet) {
      if (now - L.lastVoice > 0.4) {
        L.quiet = false;
        L.reads = [];
        say('Sing ' + nameOf(state.round.target) + ' again and hold it.');
      }
    } else {
      var held = steadyPitch(L.reads, now);
      if (held !== null) {
        stopListening();
        go(held);
        return;
      }
      var voiced = m !== null && L.reads.length > 3;
      if (voiced && !L.holding) { say('Hold it…'); }
      if (!voiced && L.holding) { say('Listening. Sing ' + nameOf(state.round.target) + ' and hold it.'); }
      L.holding = voiced;
    }
    L.frame = requestAnimationFrame(hearTick);
  }

  function stopListening() {
    if (!listen) { return; }
    cancelAnimationFrame(listen.frame);
    listen = null;
    if (el.sing) { draw(); }
  }

  /* After a wrong sung guess the microphone keeps listening, waiting for
     a breath before it judges again. */
  function listenAgain() { startListening(true); }

  /* How far off a guess was, in cents: hundredths of a half step. */
  function cents(off) {
    var n = Math.round(Math.abs(off) * 100);
    return n.toLocaleString('en-US') + (n === 1 ? ' cent' : ' cents');
  }

  /* Says what a cent is, the first time a game reports one. */
  function centWord() {
    if (state.centsSaid) { return ''; }
    state.centsSaid = true;
    return ' (A cent is a hundredth of a half step: 100 cents make a half step.)';
  }

  /* Shows where the note is, moves the slider there and plays it. */
  function showNote(text) {
    stopListening();
    if (!state.over) { state.marks.push(0); }
    state.over = true;
    el.slider.value = state.round.target - state.round.low;
    say(text);
    sound(pitch(), true);
    draw();
  }

  function next() {
    if (!state.over) { return; }
    hush();
    state.at += 1;
    if (state.at >= NOTES_PER_GAME) {
      state.done = true;
      window.VoiceMic.close();
      var got = starCount(state.marks);
      keepScore(got);
      say('You got ' + got + ' star' + (got === 1 ? '' : 's') + '. Press New game to play again.');
      draw();
      return;
    }
    newRound();
    /* Once the microphone has been allowed, the next note listens at once. */
    if (singing() && micUsed) { startListening(); }
  }

  el.slider.addEventListener('input', function () {
    if (scaleTimers.length) { hush(); }
    sound(pitch(), false);
  });
  /* A tap on the slider's knob that does not move it plays it again. */
  el.slider.addEventListener('pointerdown', function () {
    var before = el.slider.value;
    setTimeout(function () { if (el.slider.value === before) { sound(pitch(), true); } }, 30);
  });

  root.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b || b.disabled) { return; }
    if (b === el.go) { go(); }
    else if (b === el.sing) { if (listen) { stopListening(); say('Press Sing to try again.'); } else { startListening(); } }
    else if (b === el.show) { showNote('Here is ' + nameOf(state.round.target) + '. No star for that one.'); }
    else if (b === el.next) { next(); }
    else if (b === el.tonic) { playC(); }
    else if (b === el.scale) { playScale(); }
    else if (b === el.again) { newGame(); }
  });

  opts.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) { return; }
    if (b.dataset.steps) { settings.steps = b.dataset.steps; }
    else if (b.dataset.span) { settings.span = Number(b.dataset.span); }
    else if (b.dataset.answer) { settings.answer = b.dataset.answer; }
    else if (b.dataset.tonic) {
      // The buttons come and go without starting a new game.
      settings.tonic = b.dataset.tonic;
      save();
      drawSettings();
      draw();
      return;
    }
    else { return; }
    save();
    drawSettings();
    newGame();
  });

  opts.addEventListener('change', function (e) {
    if (e.target.classList.contains('ps-letter')) { settings.letter = e.target.value; }
    else if (e.target.classList.contains('ps-number')) { settings.number = e.target.value; }
    else if (e.target.classList.contains('ps-tries-pick')) { settings.tries = Number(e.target.value); }
    else { return; }
    save();
    newGame();
  });

  /* On a computer the arrow keys move the slider one step, or a tenth of a
     semitone on Smooth, Enter presses Go or Next note, and C and S play C
     and the scale when Hear C shows them. */
  document.addEventListener('keydown', function (e) {
    if (e.target.closest && e.target.closest('input:not(.ps-slider), textarea, select')) { return; }
    if (e.metaKey || e.ctrlKey || e.altKey || state.done) { return; }
    if (!singing() && (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      var step = settings.steps === 'smooth' ? 0.1 : STEPS[settings.steps].size;
      var up = e.key === 'ArrowRight' || e.key === 'ArrowUp';
      var v = Math.min(settings.span, Math.max(0, Number(el.slider.value) + (up ? step : -step)));
      el.slider.value = Math.round(v * 100) / 100;
      sound(pitch(), false);
      e.preventDefault();
    } else if (e.code === 'KeyC') {
      playC();
    } else if (e.code === 'KeyS') {
      playScale();
    } else if (e.key === 'Enter') {
      if (e.target.closest && e.target.closest('button')) { return; }
      if (state.over) { next(); }
      else if (singing()) { if (listen) { stopListening(); } else { startListening(); } }
      else { go(); }
      e.preventDefault();
    }
  });

  drawSettings();
  newGame();
  if (window.Scores) { window.Scores.bar(root); }
})();
