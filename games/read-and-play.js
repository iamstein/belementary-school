/* Read and Play: a song on the treble staff, one note lit at a time, and a
   shelf of bells covering the song's notes. The child reads the lit note
   and taps its bell; the right bell moves the light on, and a wrong one
   rings but leaves the light where it is. The bells never light up, so the
   staff is the only guide. The songs are in songs.js, the bell pictures
   come from bells.js and the sound from music-toys.js. */
(function () {
  'use strict';

  var LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  var SEMITONE = [0, 2, 4, 5, 7, 9, 11];
  var BEATS = { s: 0.25, e: 0.5, q: 1, h: 2, w: 4 };
  var FEATURED = 4;   // how many songs get a button of their own

  /* The bar length and the beat that eighths are beamed within, in
     quarters, for each time signature. */
  var METERS = {
    '2/4': { bar: 2, group: 1 }, '3/4': { bar: 3, group: 1 },
    '4/4': { bar: 4, group: 1 }, '6/8': { bar: 3, group: 1.5 }
  };

  function step(letter, octave) { return 7 * octave + letter; }

  /* Turns a song into notes, each with its letter (0 for C to 6 for B),
     octave, MIDI number, kind (s, e, q, h or w), whether it is dotted, its
     length in quarters, and the bar and beat it starts on. A pickup makes
     bar 0 a short one. */
  function parse(song) {
    var meter = METERS[song.meter || '4/4'];
    var at = song.pickup ? meter.bar - song.pickup : 0;
    return song.notes.trim().split(/\s+/).map(function (tok) {
      var m = tok.match(/^([A-G])(\d)([sehqw])(\.?)$/);
      if (!m) { throw new Error(song.id + ': bad note ' + tok); }
      var letter = LETTERS.indexOf(m[1]), octave = Number(m[2]);
      var len = BEATS[m[3]] * (m[4] ? 1.5 : 1);
      var n = { letter: letter, octave: octave, kind: m[3], dot: !!m[4], len: len,
        midi: 12 * (octave + 1) + SEMITONE[letter],
        bar: Math.floor(at / meter.bar + 1e-9), beat: at % meter.bar };
      at += len;
      return n;
    });
  }

  /* ---------- Drawing the staff ---------- */

  /* SVG units are pixels: staff lines 10 apart, the bottom line (E4) at
     y = 76. A note's offset counts lines and spaces up from E4. */
  var GAP = 10, BOTTOM = 76, CLEF = 44, METER_W = 22;
  var WIDTH = { s: 22, e: 26, q: 32, h: 40, w: 48 };
  var STEM = 32;
  var INK = '#111', DONE = '#b3b3b3', LIT = '#1e7fc4';

  function offsetOf(n) { return step(n.letter, n.octave) - step(2, 4); }
  function yOf(offset) { return BOTTOM - offset * GAP / 2; }
  function widthOf(n) { return WIDTH[n.kind] + (n.dot ? 6 : 0); }

  function ovalPath(cx, cy, rx, ry, deg) {
    var t = deg * Math.PI / 180;
    var dx = rx * Math.cos(t), dy = rx * Math.sin(t);
    var a = ' A ' + rx + ' ' + ry + ' ' + deg + ' 1 0 ';
    return 'M ' + (cx + dx) + ' ' + (cy + dy) + a + (cx - dx) + ' ' + (cy - dy) +
      a + (cx + dx) + ' ' + (cy + dy) + ' Z';
  }

  /* Splits the bars into lines that fit `width` pixels, at most four bars
     to a line, then stretches each line's bars to fill it. The first line
     also carries the time signature. */
  function layout(notes, width) {
    var bars = [];
    notes.forEach(function (n, i) {
      if (!bars[n.bar]) { bars[n.bar] = { first: i, last: i, natural: 16 }; }
      bars[n.bar].last = i;
      bars[n.bar].natural += widthOf(n);
    });
    var lines = [], line = null;
    function room(index) { return width - CLEF - 6 - (index === 0 ? METER_W : 0); }
    bars.forEach(function (b, k) {
      if (!line || line.bars.length === 4 || line.used + b.natural > room(lines.length - 1)) {
        line = { bars: [], used: 0 };
        lines.push(line);
      }
      line.bars.push(k);
      line.used += b.natural;
    });
    lines.forEach(function (l, li) {
      var start = CLEF + (li === 0 ? METER_W : 0);
      var stretch = (width - start - 6) / l.used;
      var x = start;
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

  /* Beamed groups: eighths and sixteenths next to each other in the same
     bar and the same beat (a dotted quarter in 6/8). Returns, for each
     note index, its group as a list of indices, or nothing. */
  function beamGroups(notes, meter, first, last) {
    var groups = {}, cur = null, key = null;
    for (var i = first; i <= last; i++) {
      var n = notes[i];
      var beamable = n.kind === 'e' || n.kind === 's';
      var k = n.bar + ':' + Math.floor(n.beat / meter.group + 1e-9);
      if (beamable && cur && key === k) {
        cur.push(i);
      } else {
        cur = beamable ? [i] : null;
        key = k;
      }
      if (cur) { cur.forEach(function (j) { groups[j] = cur; }); }
    }
    return groups;
  }

  /* One line of the song as SVG. Notes before `current` are drawn faded as
     done, and the note at `current` is lit. */
  function lineSvg(song, notes, line, width, current, names, isLast) {
    var meter = METERS[song.meter || '4/4'];
    var lowest = Math.min.apply(null, notes.map(offsetOf));
    var namesY = BOTTOM + 30 + Math.max(0, -2 - lowest) * GAP / 2;
    var height = namesY + (names ? 8 : -10);
    var h = '<svg viewBox="0 0 ' + width + ' ' + height + '" width="' + width + '" height="' + height +
      '" role="img" aria-label="The song, on the treble staff">';
    for (var i = 0; i < 5; i++) {
      var y = yOf(2 * i);
      h += '<line x1="4" x2="' + (width - 2) + '" y1="' + y + '" y2="' + y + '" stroke="#222" stroke-width="1.2"/>';
    }
    h += '<text class="rp-clef" x="6" y="' + yOf(-1.5) + '" font-size="96">𝄞</text>';
    if (line === line.all[0]) {
      var parts = (song.meter || '4/4').split('/');
      h += '<text class="rp-meter" x="' + (CLEF + 8) + '" y="' + (yOf(4) - 1) + '" text-anchor="middle">' + parts[0] + '</text>' +
        '<text class="rp-meter" x="' + (CLEF + 8) + '" y="' + (yOf(0) - 1) + '" text-anchor="middle">' + parts[1] + '</text>';
    }

    var xs = {};
    line.places.forEach(function (p) {
      var x = p.x + 12 * p.scale;
      for (var j = line.first; j <= line.last; j++) {
        if (notes[j].bar !== p.bar) { continue; }
        xs[j] = x + 9;
        x += widthOf(notes[j]) * p.scale;
      }
      var bx = p.x + p.w;
      h += '<line x1="' + bx + '" x2="' + bx + '" y1="' + yOf(8) + '" y2="' + yOf(0) + '" stroke="#222" stroke-width="1.2"/>';
      if (isLast && p === line.places[line.places.length - 1]) {
        // The thick line that ends the song.
        h += '<rect x="' + (bx - 7) + '" y="' + yOf(8) + '" width="4" height="' + (4 * GAP) + '" fill="#222"/>';
      }
    });

    function colorOf(k) { return k === current ? LIT : (k < current ? DONE : INK); }

    var groups = beamGroups(notes, meter, line.first, line.last);
    var drawnGroups = [];

    for (var k = line.first; k <= line.last; k++) {
      var n = notes[k];
      var cx = xs[k], off = offsetOf(n), cy = yOf(off), color = colorOf(k);
      if (k === current) {
        h += '<circle cx="' + cx + '" cy="' + cy + '" r="15" fill="#bfe4f7"/>';
      }
      var ledgerColor = k < current ? DONE : '#222';
      for (var l = -2; l >= off; l -= 2) {
        h += '<line x1="' + (cx - 11) + '" x2="' + (cx + 11) + '" y1="' + yOf(l) + '" y2="' + yOf(l) +
          '" stroke="' + ledgerColor + '" stroke-width="1.2"/>';
      }
      for (var u = 10; u <= off; u += 2) {
        h += '<line x1="' + (cx - 11) + '" x2="' + (cx + 11) + '" y1="' + yOf(u) + '" y2="' + yOf(u) +
          '" stroke="' + ledgerColor + '" stroke-width="1.2"/>';
      }
      var hollow = n.kind === 'h' || n.kind === 'w';
      h += hollow
        ? '<path fill="' + color + '" fill-rule="evenodd" d="' + ovalPath(cx, cy, 7, 5, -20) + ' ' +
          ovalPath(cx, cy, n.kind === 'w' ? 4.2 : 4.6, n.kind === 'w' ? 2.6 : 2, n.kind === 'w' ? -55 : -30) + '"/>'
        : '<path fill="' + color + '" d="' + ovalPath(cx, cy, 6.8, 4.8, -20) + '"/>';
      if (n.dot) {
        var dy = off % 2 === 0 ? cy - GAP / 2 : cy;
        h += '<circle cx="' + (cx + 11) + '" cy="' + dy + '" r="1.8" fill="' + color + '"/>';
      }
      if (n.kind === 'w') { continue; }

      var group = groups[k];
      if (group && group.length > 1) {
        if (drawnGroups.indexOf(group) < 0) {
          drawnGroups.push(group);
          h += beamSvg(group);
        }
        continue;
      }
      // A note on its own: the stem goes up below the middle line and down
      // from it upwards, with one flag for an eighth and two for a sixteenth.
      var up = off < 4;
      var sx = up ? cx + 6.2 : cx - 6.2, end = up ? cy - STEM : cy + STEM;
      h += '<line x1="' + sx + '" x2="' + sx + '" y1="' + cy + '" y2="' + end + '" stroke="' + color + '" stroke-width="1.4"/>';
      var flags = n.kind === 'e' ? 1 : (n.kind === 's' ? 2 : 0);
      for (var f = 0; f < flags; f++) {
        var fy = up ? end + 7 * f : end - 7 * f;
        // A flag curls out to the right from the end of the stem and back.
        var d = up ? 1 : -1;
        h += '<path d="M ' + (sx - 0.7) + ' ' + fy + ' C ' + (sx + 1) + ' ' + (fy + 6 * d) + ' ' + (sx + 10) + ' ' + (fy + 8 * d) +
          ' ' + (sx + 8) + ' ' + (fy + 19 * d) + ' C ' + (sx + 8) + ' ' + (fy + 12 * d) + ' ' + (sx + 3) + ' ' + (fy + 10 * d) +
          ' ' + (sx - 0.7) + ' ' + (fy + 9 * d) + ' Z" fill="' + color + '"/>';
      }
    }

    /* A beamed group: every stem the same way, chosen by where the notes sit
       on average, ending on one flat beam; sixteenths get a second beam. */
    function beamSvg(group) {
      var offs = group.map(function (j) { return offsetOf(notes[j]); });
      var avg = offs.reduce(function (a, b) { return a + b; }, 0) / offs.length;
      var up = avg < 4;
      var ys = offs.map(yOf);
      var beamY = up ? Math.min.apply(null, ys) - STEM : Math.max.apply(null, ys) + STEM;
      var thick = 4.5, inner = up ? 7 : -7;
      var out = '';
      var sxs = group.map(function (j) { return up ? xs[j] + 6.2 : xs[j] - 6.2; });
      var groupColor = group.some(function (j) { return j === current; }) ? LIT :
        (group[group.length - 1] < current ? DONE : INK);
      group.forEach(function (j, gi) {
        out += '<line x1="' + sxs[gi] + '" x2="' + sxs[gi] + '" y1="' + yOf(offsetOf(notes[j])) + '" y2="' + beamY +
          '" stroke="' + colorOf(j) + '" stroke-width="1.4"/>';
      });
      var by = up ? beamY : beamY - thick;
      out += '<rect x="' + sxs[0] + '" y="' + by + '" width="' + (sxs[sxs.length - 1] - sxs[0]) + '" height="' + thick +
        '" fill="' + groupColor + '"/>';
      group.forEach(function (j, gi) {
        if (notes[j].kind !== 's') { return; }
        var y2 = by + inner;
        var nextS = gi + 1 < group.length && notes[group[gi + 1]].kind === 's';
        var prevS = gi > 0 && notes[group[gi - 1]].kind === 's';
        if (nextS) {
          out += '<rect x="' + sxs[gi] + '" y="' + y2 + '" width="' + (sxs[gi + 1] - sxs[gi]) + '" height="' + thick +
            '" fill="' + groupColor + '"/>';
        } else if (!prevS) {
          // A sixteenth alone in its group gets a short stub of beam,
          // pointing into the group.
          var x0 = gi === 0 ? sxs[gi] : sxs[gi] - 8;
          out += '<rect x="' + x0 + '" y="' + y2 + '" width="8" height="' + thick + '" fill="' + groupColor + '"/>';
        }
      });
      return out;
    }

    if (names) {
      for (var q = line.first; q <= line.last; q++) {
        h += '<text x="' + xs[q] + '" y="' + namesY + '" text-anchor="middle" font-size="14" font-weight="700" fill="' +
          (q === current ? LIT : (q < current ? DONE : '#555')) + '">' + LETTERS[notes[q].letter] + '</text>';
      }
    }
    return h + '</svg>';
  }

  /* ---------- The game ---------- */

  var SONGS = window.READ_AND_PLAY_SONGS || [];
  var root = document.getElementById('rp-game');
  var opts = document.getElementById('rp-options');
  if (!root || !SONGS.length || !window.BellArt || !window.MusicToys) { return; }

  var el = {
    title: root.querySelector('.rp-title'),
    stars: root.querySelector('.rp-stars'),
    staff: root.querySelector('.rp-staff'),
    status: root.querySelector('.rp-status'),
    bells: root.querySelector('.rp-bells'),
    done: root.querySelector('.rp-done'),
    hear: root.querySelector('[data-hear]')
  };

  var STORE = 'read-and-play';
  var settings = { song: SONGS[0].id, names: true, bellNames: true };
  try {
    var saved = JSON.parse(localStorage.getItem(STORE));
    if (saved) { Object.keys(settings).forEach(function (k) { if (k in saved) { settings[k] = saved[k]; } }); }
  } catch (e) { /* nothing saved */ }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch (e) { /* private mode */ }
  }

  var state = null;
  var timers = [];

  function song() {
    return SONGS.filter(function (s) { return s.id === settings.song; })[0] || SONGS[0];
  }

  function stopPlayback() {
    timers.forEach(clearTimeout);
    timers = [];
    if (state) { state.playing = -1; }
    el.hear.textContent = '🔊 Hear it';
    el.hear.setAttribute('aria-pressed', 'false');
  }

  function newGame() {
    stopPlayback();
    state = { notes: parse(song()), at: 0, stars: 0, missed: false, done: false, playing: -1 };
    el.title.textContent = song().name;
    el.done.hidden = true;
    say('Find this note on the bells.');
    drawBells();
    drawStaff();
    drawStars();
  }

  function say(text) { el.status.textContent = text; }

  function drawStars() { el.stars.textContent = '★ ' + state.stars; }

  function drawStaff() {
    var width = Math.max(260, Math.floor(el.staff.getBoundingClientRect().width));
    var lines = layout(state.notes, width);
    lines.forEach(function (l) { l.all = lines; });
    var current = state.playing >= 0 ? state.playing : (state.done ? -1 : state.at);
    var find = current >= 0 ? current : state.notes.length - 1;
    var shown = lines.filter(function (l) { return find >= l.first && find <= l.last; })[0];
    var which = lines.indexOf(shown);
    el.staff.innerHTML = lineSvg(song(), state.notes, shown, width, current, settings.names, which === lines.length - 1) +
      (lines.length > 1 ? '<div class="rp-line">Line ' + (which + 1) + ' of ' + lines.length + '</div>' : '');
  }

  /* The shelf holds every white note from the song's lowest to its
     highest, and at least eight bells, adding higher ones first. Each
     octave has its own family, as in Bells: grandparents in the third,
     grown-ups in the fourth, babies in the fifth. */
  function drawBells() {
    var steps = state.notes.map(function (n) { return step(n.letter, n.octave); });
    var lo = Math.min.apply(null, steps), hi = Math.max.apply(null, steps);
    while (hi - lo < 7) { if (hi < step(0, 6)) { hi++; } else { lo--; } }
    var html = '', count = hi - lo + 1;
    for (var s = lo; s <= hi; s++) {
      var letter = s % 7, octave = Math.floor(s / 7);
      var midi = 12 * (octave + 1) + SEMITONE[letter];
      var group = octave <= 3 ? 'grand' : (octave >= 5 ? 'baby' : 'adult');
      html += '<button type="button" class="rp-bell" data-midi="' + midi + '" aria-label="' +
        LETTERS[letter] + ' ' + octave + '">' +
        window.BellArt.svg(window.BellArt.colors[SEMITONE[letter]], LETTERS[letter], group, s - lo) + '</button>';
    }
    el.bells.innerHTML = html;
    el.bells.style.gridTemplateColumns = 'repeat(' + count + ', minmax(0, 4.5rem))';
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
    if (state.playing >= 0) { stopPlayback(); drawStaff(); }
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

  /* Plays the whole song through, a quarter note to 0.55 seconds, lighting
     each note on the staff and swinging its bell. Pressing the button again
     stops it. */
  function hear() {
    if (state.playing >= 0 || timers.length) { stopPlayback(); drawStaff(); return; }
    el.hear.textContent = '■ Stop';
    el.hear.setAttribute('aria-pressed', 'true');
    var beat = 0.55, t = 0;
    state.notes.forEach(function (n, i) {
      timers.push(setTimeout(function () {
        state.playing = i;
        ring(n.midi);
        drawStaff();
      }, t * 1000));
      t += n.len * beat;
    });
    timers.push(setTimeout(function () { stopPlayback(); drawStaff(); }, t * 1000 + 300));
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

  el.hear.addEventListener('click', hear);
  root.querySelector('[data-again]').addEventListener('click', newGame);

  /* ---------- Choosing a song ---------- */

  var more = opts && opts.querySelector('.rp-more');
  var search = opts && opts.querySelector('.rp-search');
  var list = opts && opts.querySelector('.rp-list');

  /* Lower case with accents and punctuation gone, so "frere" finds Frère
     Jacques and "row row" finds Row, Row, Row Your Boat. */
  function plain(s) {
    return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }

  function drawList() {
    var q = plain(search.value);
    var shown = SONGS.slice().sort(function (a, b) { return a.name.localeCompare(b.name); })
      .filter(function (s) { return !q || plain(s.name).indexOf(q) >= 0; });
    list.innerHTML = shown.length
      ? shown.map(function (s) {
        return '<li><button type="button" data-song="' + s.id + '" aria-pressed="' + (s.id === settings.song) + '">' +
          s.name + '</button></li>';
      }).join('')
      : '<li class="rp-none">No song by that name yet.</li>';
  }

  function showOptions() {
    var featured = SONGS.slice(0, FEATURED).map(function (s) { return s.id; });
    opts.querySelectorAll('.rp-songs [data-song]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.song === settings.song));
    });
    var moreButton = opts.querySelector('[data-more]');
    var other = featured.indexOf(settings.song) < 0;
    moreButton.textContent = (other ? song().name : 'More songs (' + (SONGS.length - FEATURED) + ')') +
      (more.hidden ? ' ▾' : ' ▴');
    moreButton.setAttribute('aria-pressed', String(other));
    moreButton.setAttribute('aria-expanded', String(!more.hidden));
    opts.querySelectorAll('[data-names]').forEach(function (b) {
      b.setAttribute('aria-pressed', String((b.dataset.names === 'show') === settings.names));
    });
    opts.querySelectorAll('[data-bellnames]').forEach(function (b) {
      b.setAttribute('aria-pressed', String((b.dataset.bellnames === 'show') === settings.bellNames));
    });
  }

  if (opts) {
    opts.querySelector('.rp-songs').innerHTML = SONGS.slice(0, FEATURED).map(function (s) {
      return '<button type="button" data-song="' + s.id + '">' + s.name + '</button>';
    }).join('') + '<button type="button" data-more aria-controls="rp-more"></button>';

    opts.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) { return; }
      if (b.dataset.song) {
        settings.song = b.dataset.song;
        more.hidden = true;
        newGame();
        root.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (b.hasAttribute('data-more')) {
        more.hidden = !more.hidden;
        if (!more.hidden) { search.value = ''; drawList(); search.focus(); }
      } else if (b.dataset.names) {
        settings.names = b.dataset.names === 'show';
        drawStaff();
      } else if (b.dataset.bellnames) {
        settings.bellNames = b.dataset.bellnames === 'show';
        root.classList.toggle('hide-bell-names', !settings.bellNames);
      }
      save();
      showOptions();
    });
    search.addEventListener('input', drawList);
    /* Enter in the search box plays the first song it found. */
    search.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') { return; }
      var first = list.querySelector('[data-song]');
      if (first) { first.click(); }
    });
  }

  var lastWidth = 0;
  window.addEventListener('resize', function () {
    var w = Math.floor(el.staff.getBoundingClientRect().width);
    if (w !== lastWidth) { lastWidth = w; drawStaff(); }
  });

  newGame();
  showOptions();

  /* For checking the songs from a test page: each song's bar lengths. */
  window.ReadAndPlayCheck = function () {
    return SONGS.map(function (s) {
      var meter = METERS[s.meter || '4/4'];
      var notes = parse(s), bars = {};
      notes.forEach(function (n) { bars[n.bar] = (bars[n.bar] || 0) + n.len; });
      var keys = Object.keys(bars).map(Number).sort(function (a, b) { return a - b; });
      var bad = keys.filter(function (k, i) {
        var full = meter.bar;
        if (i === 0 && s.pickup) { return Math.abs(bars[k] - s.pickup) > 1e-9; }
        if (i === keys.length - 1 && s.pickup) { return bars[k] > full + 1e-9; }
        return Math.abs(bars[k] - full) > 1e-9;
      });
      return s.id + ':' + (bad.length ? 'BAD bars ' + bad.join(',') : 'ok') + ':' + notes.length;
    });
  };
})();
