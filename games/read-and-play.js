/* Read and Play: a song on the treble staff, one note lit at a time, and a
   shelf of eight bells from C4 to C5. The child reads the lit note and taps
   its bell; the right bell moves the light on, and a wrong one rings but
   leaves the light where it is. The bells never light up, so the staff is
   the only guide. Bell pictures come from bells.js and the sound from
   music-toys.js. */
(function () {
  'use strict';

  var LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  var SEMITONE = [0, 2, 4, 5, 7, 9, 11];

  /* Each song as notes of letter, octave and length: e an eighth, q a
     quarter, q. a dotted quarter, h a half, w a whole. Every bar holds four
     quarters. All public domain, and all within C4 to A4. */
  var SONGS = [
    { id: 'buns', name: 'Hot Cross Buns',
      notes: 'E4q D4q C4h E4q D4q C4h C4e C4e C4e C4e D4e D4e D4e D4e E4q D4q C4h' },
    { id: 'mary', name: 'Mary Had a Little Lamb',
      notes: 'E4q D4q C4q D4q E4q E4q E4h D4q D4q D4h E4q G4q G4h ' +
             'E4q D4q C4q D4q E4q E4q E4q E4q D4q D4q E4q D4q C4w' },
    { id: 'twinkle', name: 'Twinkle Twinkle Little Star',
      notes: 'C4q C4q G4q G4q A4q A4q G4h F4q F4q E4q E4q D4q D4q C4h ' +
             'G4q G4q F4q F4q E4q E4q D4h G4q G4q F4q F4q E4q E4q D4h ' +
             'C4q C4q G4q G4q A4q A4q G4h F4q F4q E4q E4q D4q D4q C4h' },
    { id: 'joy', name: 'Ode to Joy',
      notes: 'E4q E4q F4q G4q G4q F4q E4q D4q C4q C4q D4q E4q E4q. D4e D4h ' +
             'E4q E4q F4q G4q G4q F4q E4q D4q C4q C4q D4q E4q D4q. C4e C4h' }
  ];
  var BEATS = { e: 0.5, q: 1, 'q.': 1.5, h: 2, w: 4 };

  /* Turns a song's text into notes, each with its letter (0 for C to 6 for
     B), octave, MIDI number, length in quarters, the bar it falls in and
     where in that bar it starts. */
  function parse(text) {
    var at = 0;
    return text.trim().split(/\s+/).map(function (tok) {
      var m = tok.match(/^([A-G])(\d)(q\.|[eqhw])$/);
      if (!m) { throw new Error('bad note ' + tok); }
      var letter = LETTERS.indexOf(m[1]), octave = Number(m[2]), len = BEATS[m[3]];
      var n = { letter: letter, octave: octave, kind: m[3], len: len,
        midi: 12 * (octave + 1) + SEMITONE[letter], bar: Math.floor(at / 4 + 1e-9), beat: at % 4 };
      at += len;
      return n;
    });
  }

  /* ---------- Drawing the staff ---------- */

  /* SVG units are pixels: staff lines 10 apart, the bottom line (E4) at
     y = 70, and the note names under the staff. */
  var GAP = 10, BOTTOM = 70, HEIGHT = 114, CLEF = 44;
  var WIDTH = { e: 26, q: 32, 'q.': 38, h: 40, w: 48 };

  function offsetOf(n) { return 7 * n.octave + n.letter - (7 * 4 + 2); } // steps above E4
  function yOf(offset) { return BOTTOM - offset * GAP / 2; }

  function ovalPath(cx, cy, rx, ry, deg) {
    var t = deg * Math.PI / 180;
    var dx = rx * Math.cos(t), dy = rx * Math.sin(t);
    var a = ' A ' + rx + ' ' + ry + ' ' + deg + ' 1 0 ';
    return 'M ' + (cx + dx) + ' ' + (cy + dy) + a + (cx - dx) + ' ' + (cy - dy) +
      a + (cx + dx) + ' ' + (cy + dy) + ' Z';
  }

  /* Splits the bars into lines that fit `width` pixels, at most four bars
     to a line, then stretches each line's bars to fill it. Returns one
     entry per line: its bars, and for each bar its x and width. */
  function layout(notes, width) {
    var bars = [];
    notes.forEach(function (n, i) {
      if (!bars[n.bar]) { bars[n.bar] = { first: i, last: i, natural: 16 }; }
      bars[n.bar].last = i;
      bars[n.bar].natural += WIDTH[n.kind];
    });
    var lines = [], line = null;
    bars.forEach(function (b, k) {
      var room = width - CLEF - 6;
      if (!line || line.bars.length === 4 || line.used + b.natural > room) {
        line = { bars: [], used: 0 };
        lines.push(line);
      }
      line.bars.push(k);
      line.used += b.natural;
    });
    lines.forEach(function (l) {
      var stretch = (width - CLEF - 6) / l.used;
      var x = CLEF;
      l.places = l.bars.map(function (k) {
        var w = bars[k].natural * stretch;
        var p = { bar: k, x: x, w: w, scale: stretch };
        x += w;
        return p;
      });
      l.first = bars[l.bars[0]].first;
      l.last = bars[l.bars[l.bars.length - 1]].last;
    });
    return lines;
  }

  /* One line of the song as SVG. `current` is the index of the lit note,
     and notes before it are drawn faded as done. */
  function lineSvg(notes, line, width, current, names, isLast) {
    var h = '<svg viewBox="0 0 ' + width + ' ' + HEIGHT + '" width="' + width + '" height="' + HEIGHT +
      '" role="img" aria-label="The song, on the treble staff">';
    for (var i = 0; i < 5; i++) {
      var y = yOf(2 * i);
      h += '<line x1="4" x2="' + (width - 2) + '" y1="' + y + '" y2="' + y + '" stroke="#222" stroke-width="1.2"/>';
    }
    h += '<text class="rp-clef" x="6" y="' + yOf(-1.5) + '" font-size="96">𝄞</text>';
    var xs = {};
    line.places.forEach(function (p) {
      var x = p.x + 12 * p.scale;
      for (var j = line.first; j <= line.last; j++) {
        if (notes[j].bar !== p.bar) { continue; }
        xs[j] = x + 9;
        x += WIDTH[notes[j].kind] * p.scale;
      }
      var bx = p.x + p.w;
      var end = isLast && p === line.places[line.places.length - 1];
      h += '<line x1="' + bx + '" x2="' + bx + '" y1="' + yOf(8) + '" y2="' + yOf(0) + '" stroke="#222" stroke-width="1.2"/>';
      if (end) {
        // The thick line that ends the song.
        h += '<rect x="' + (bx - 7) + '" y="' + yOf(8) + '" width="4" height="' + (4 * GAP) + '" fill="#222"/>';
      }
    });

    for (var k = line.first; k <= line.last; k++) {
      var n = notes[k];
      var cx = xs[k], off = offsetOf(n), cy = yOf(off);
      var color = k === current ? '#1e7fc4' : (k < current ? '#b3b3b3' : '#111');
      if (k === current) {
        h += '<circle class="rp-glow" cx="' + cx + '" cy="' + cy + '" r="15" fill="#bfe4f7"/>';
      }
      for (var l = -2; l >= off; l -= 2) {
        h += '<line x1="' + (cx - 11) + '" x2="' + (cx + 11) + '" y1="' + yOf(l) + '" y2="' + yOf(l) +
          '" stroke="' + (k < current ? '#b3b3b3' : '#222') + '" stroke-width="1.2"/>';
      }
      var hollow = n.kind === 'h' || n.kind === 'w';
      h += hollow
        ? '<path fill="' + color + '" fill-rule="evenodd" d="' + ovalPath(cx, cy, 7, 5, -20) + ' ' +
          ovalPath(cx, cy, n.kind === 'w' ? 4.2 : 4.6, n.kind === 'w' ? 2.6 : 2, n.kind === 'w' ? -55 : -30) + '"/>'
        : '<path fill="' + color + '" d="' + ovalPath(cx, cy, 6.8, 4.8, -20) + '"/>';
      if (n.kind === 'q.') {
        var dy = off % 2 === 0 ? cy - GAP / 2 : cy;
        h += '<circle cx="' + (cx + 11) + '" cy="' + dy + '" r="1.8" fill="' + color + '"/>';
      }
      if (n.kind !== 'w') {
        // Every note here sits below the middle line, so its stem goes up.
        var sx = cx + 6.2, top = cy - 34;
        h += '<line x1="' + sx + '" x2="' + sx + '" y1="' + (cy - 1) + '" y2="' + top + '" stroke="' + color + '" stroke-width="1.4"/>';
        if (n.kind === 'e') {
          var prev = notes[k - 1], next = notes[k + 1];
          var startsPair = n.beat % 1 === 0 && next && next.kind === 'e' && next.bar === n.bar && k + 1 <= line.last;
          var endsPair = n.beat % 1 !== 0 && prev && prev.kind === 'e' && prev.bar === n.bar && k - 1 >= line.first;
          if (startsPair) {
            var nx = xs[k + 1] + 6.2, ny = yOf(offsetOf(next)) - 34;
            var top2 = Math.min(top, ny);
            h += '<polygon points="' + sx + ',' + top2 + ' ' + nx + ',' + top2 + ' ' + nx + ',' + (top2 + 5) + ' ' + sx + ',' + (top2 + 5) +
              '" fill="' + (k + 1 < current ? '#b3b3b3' : (k + 1 === current || k === current ? '#1e7fc4' : '#111')) + '"/>';
          } else if (!endsPair) {
            h += '<path d="M ' + sx + ' ' + top + ' q 2 8 10 12 q -4 -4 -10 -6 z" fill="' + color + '"/>';
          }
        }
      }
      if (names) {
        h += '<text x="' + cx + '" y="' + (BOTTOM + 34) + '" text-anchor="middle" font-size="14" font-weight="700" fill="' +
          (k === current ? '#1e7fc4' : (k < current ? '#b3b3b3' : '#555')) + '">' + LETTERS[n.letter] + '</text>';
      }
    }
    return h + '</svg>';
  }

  /* ---------- The game ---------- */

  var root = document.getElementById('rp-game');
  var opts = document.getElementById('rp-options');
  if (!root || !window.BellArt || !window.MusicToys) { return; }

  var el = {
    title: root.querySelector('.rp-title'),
    stars: root.querySelector('.rp-stars'),
    staff: root.querySelector('.rp-staff'),
    status: root.querySelector('.rp-status'),
    bells: root.querySelector('.rp-bells'),
    done: root.querySelector('.rp-done')
  };

  var settings = { song: 'buns', names: true, bellNames: true };
  var state = null;
  var timers = [];

  function song() {
    return SONGS.filter(function (s) { return s.id === settings.song; })[0] || SONGS[0];
  }

  function stopTimers() {
    timers.forEach(clearTimeout);
    timers = [];
  }

  function newGame() {
    stopTimers();
    state = { notes: parse(song().notes), at: 0, stars: 0, missed: false, done: false, playing: -1 };
    el.title.textContent = song().name;
    el.done.hidden = true;
    say('Find this note on the bells.');
    drawStaff();
    drawStars();
  }

  function say(text) { el.status.textContent = text; }

  function drawStars() {
    el.stars.textContent = '★ ' + state.stars;
  }

  function drawStaff() {
    var width = Math.max(260, Math.floor(el.staff.getBoundingClientRect().width));
    var lines = layout(state.notes, width);
    var lit = state.playing >= 0 ? state.playing : (state.done ? state.notes.length : state.at);
    var shown = lines.filter(function (l) { return lit >= l.first && lit <= l.last; })[0] || lines[lines.length - 1];
    var which = lines.indexOf(shown);
    el.staff.innerHTML = lineSvg(state.notes, shown, width, state.playing >= 0 ? state.playing : (state.done ? -1 : state.at),
      settings.names, which === lines.length - 1) +
      (lines.length > 1 ? '<div class="rp-line">Line ' + (which + 1) + ' of ' + lines.length + '</div>' : '');
  }

  function drawBells() {
    var html = '';
    for (var i = 0; i < 8; i++) {
      var letter = i % 7, octave = 4 + Math.floor(i / 7);
      var midi = 12 * (octave + 1) + SEMITONE[letter];
      var pc = SEMITONE[letter];
      html += '<button type="button" class="rp-bell" data-midi="' + midi + '" aria-label="' +
        LETTERS[letter] + ' ' + octave + '">' +
        window.BellArt.svg(window.BellArt.colors[pc], LETTERS[letter], 'adult', i) + '</button>';
    }
    el.bells.innerHTML = html;
    root.classList.toggle('hide-bell-names', !settings.bellNames);
  }

  function swing(midi) {
    var b = el.bells.querySelector('[data-midi="' + midi + '"]');
    if (!b) { return; }
    b.classList.remove('is-ringing');
    void b.offsetWidth; // start the swing again
    b.classList.add('is-ringing');
  }

  function ring(midi) {
    window.MusicToys.play('bells', midi);
    swing(midi);
  }

  var PRAISE = ['Yes!', 'Nice!', 'Right!', 'Good!', 'Great!'];

  function tap(midi) {
    if (state.playing >= 0) { stopTimers(); state.playing = -1; drawStaff(); }
    ring(midi);
    if (state.done) { return; }
    var want = state.notes[state.at];
    if (midi !== want.midi) {
      state.missed = true;
      say('Not that one. Try again.');
      return;
    }
    if (!state.missed) { state.stars += 1; }
    state.missed = false;
    state.at += 1;
    drawStars();
    if (state.at === state.notes.length) {
      state.done = true;
      say('You played ' + song().name + '! ★ ' + state.stars + ' of ' + state.notes.length);
      el.done.hidden = false;
    } else {
      say(PRAISE[state.at % PRAISE.length]);
    }
    drawStaff();
  }

  /* Plays the whole song through at 100 beats a minute, lighting each note
     on the staff and swinging its bell. */
  function hear() {
    stopTimers();
    var beat = 0.6, t = 0;
    state.notes.forEach(function (n, i) {
      timers.push(setTimeout(function () {
        state.playing = i;
        ring(n.midi);
        drawStaff();
      }, t * 1000));
      t += n.len * beat;
    });
    timers.push(setTimeout(function () { state.playing = -1; drawStaff(); }, t * 1000 + 400));
  }

  el.bells.addEventListener('pointerdown', function (e) {
    var b = e.target.closest('[data-midi]');
    if (!b) { return; }
    e.preventDefault();
    tap(Number(b.dataset.midi));
  });
  /* A keyboard or switch user presses Enter or Space, which arrives as a
     click with no pointer before it. */
  el.bells.addEventListener('click', function (e) {
    if (e.detail !== 0) { return; }
    var b = e.target.closest('[data-midi]');
    if (b) { tap(Number(b.dataset.midi)); }
  });

  root.querySelector('[data-hear]').addEventListener('click', hear);
  root.querySelector('[data-again]').addEventListener('click', newGame);

  function showOptions() {
    opts.querySelectorAll('[data-song]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.song === settings.song));
    });
    opts.querySelectorAll('[data-names]').forEach(function (b) {
      b.setAttribute('aria-pressed', String((b.dataset.names === 'show') === settings.names));
    });
    opts.querySelectorAll('[data-bellnames]').forEach(function (b) {
      b.setAttribute('aria-pressed', String((b.dataset.bellnames === 'show') === settings.bellNames));
    });
  }

  if (opts) {
    opts.querySelector('.rp-songs').innerHTML = SONGS.map(function (s) {
      return '<button type="button" data-song="' + s.id + '">' + s.name + '</button>';
    }).join('');
    opts.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) { return; }
      if (b.dataset.song) {
        settings.song = b.dataset.song;
        newGame();
      } else if (b.dataset.names) {
        settings.names = b.dataset.names === 'show';
        drawStaff();
      } else if (b.dataset.bellnames) {
        settings.bellNames = b.dataset.bellnames === 'show';
        drawBells();
      }
      showOptions();
    });
  }

  var lastWidth = 0;
  window.addEventListener('resize', function () {
    var w = Math.floor(el.staff.getBoundingClientRect().width);
    if (w !== lastWidth) { lastWidth = w; drawStaff(); }
  });

  drawBells();
  showOptions();
  newGame();
})();
