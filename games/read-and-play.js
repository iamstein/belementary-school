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
    '4/4': { bar: 4, group: 1 }, '6/8': { bar: 3, group: 1.5 }, '3/8': { bar: 1.5, group: 1.5 }
  };

  /* Key signatures: how many sharps (positive) or flats (negative), and the
     letters they fall on, in the order they are written. */
  var KEYS = { C: 0, Am: 0, G: 1, Em: 1, D: 2, Bm: 2, A: 3, 'F#m': 3, F: -1, Dm: -1, Bb: -2, Gm: -2, Eb: -3, Cm: -3 };
  var SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6];   // F C G D A E B
  var FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3];    // B E A D G C F
  /* Where each sign of a key signature sits on the treble staff, as an
     offset from E4. */
  var SHARP_PLACE = [8, 5, 9, 6, 3, 7, 4];
  var FLAT_PLACE = [4, 7, 3, 6, 2, 5, 1];

  function keyOf(song) { return KEYS[song.key || 'C'] || 0; }

  /* The keys a song can be moved to, in the order of their buttons: none,
     one, two and three sharps, then one, two and three flats. A song in a
     minor key moves to the minor key with the same signature. Each key's
     first note is given as its letter and its pitch class. */
  var MAJOR = ['C', 'G', 'D', 'A', 'F', 'Bb', 'Eb'];
  var MINOR = ['Am', 'Em', 'Bm', 'F#m', 'Dm', 'Gm', 'Cm'];
  var TONIC = { C: [0, 0], G: [4, 7], D: [1, 2], A: [5, 9], F: [3, 5], Bb: [6, 10], Eb: [2, 3],
    Am: [5, 9], Em: [2, 4], Bm: [6, 11], 'F#m': [3, 6], Dm: [1, 2], Gm: [4, 7], Cm: [0, 0] };
  function keyLabel(k) { return k.replace('#', '♯').replace('b', '♭'); }

  /* The song moved to another key: every note goes up or down by the same
     distance, both in sound and in letters, so a song in C moved to G has
     its Fs written as F sharps. Of the two ways to move, up or down, the
     one that keeps the song nearer the staff (G3 to C6) wins, then the
     shorter one. */
  function transpose(song, target) {
    var from = song.key || 'C';
    if (target === from) { return song; }
    var a = TONIC[from], b = TONIC[target];
    var up = ((b[1] - a[1]) % 12 + 12) % 12, upLetters = ((b[0] - a[0]) % 7 + 7) % 7;
    var tokens = song.notes.trim().split(/\s+/);
    var midis = tokens.filter(function (t) { return t[0] !== 'R'; }).map(function (t) {
      var m = t.match(/^([A-G])([#b]?)(\d)/);
      return 12 * (Number(m[3]) + 1) + SEMITONE[LETTERS.indexOf(m[1])] + (m[2] === '#' ? 1 : (m[2] === 'b' ? -1 : 0));
    });
    var lo = Math.min.apply(null, midis), hi = Math.max.apply(null, midis);
    var ways = [[up, upLetters], [up - 12, upLetters - 7]].map(function (w) {
      return { semis: w[0], letters: w[1], off: Math.max(0, 55 - lo - w[0]) + Math.max(0, hi + w[0] - 84) };
    }).sort(function (x, y) { return x.off - y.off || Math.abs(x.semis) - Math.abs(y.semis); });
    var way = ways[0];
    var notes = tokens.map(function (t) {
      if (t[0] === 'R') { return t; }
      var m = t.match(/^([A-G])([#b]?)(\d)(.*)$/);
      var letter = LETTERS.indexOf(m[1]), octave = Number(m[3]);
      var midi = 12 * (octave + 1) + SEMITONE[letter] + (m[2] === '#' ? 1 : (m[2] === 'b' ? -1 : 0)) + way.semis;
      var at = step(letter, octave) + way.letters;
      var alter;
      for (;;) {
        letter = ((at % 7) + 7) % 7;
        octave = Math.floor(at / 7);
        alter = midi - (12 * (octave + 1) + SEMITONE[letter]);
        // A double sharp or flat is written as the next letter instead.
        if (alter > 1) { at++; } else if (alter < -1) { at--; } else { break; }
      }
      return LETTERS[letter] + (alter === 1 ? '#' : (alter === -1 ? 'b' : '')) + octave + m[4];
    }).join(' ');
    var name = song.name.replace(/, in [A-G][#b]?m?$/, '') + ', in ' + keyLabel(target);
    return { id: song.id, name: name, key: target, meter: song.meter, pickup: song.pickup, notes: notes };
  }

  /* The sharp (1) or flat (-1) the key signature puts on a letter, or 0. */
  function keyAlter(count, letter) {
    if (count > 0) { return SHARP_ORDER.slice(0, count).indexOf(letter) >= 0 ? 1 : 0; }
    if (count < 0) { return FLAT_ORDER.slice(0, -count).indexOf(letter) >= 0 ? -1 : 0; }
    return 0;
  }

  function step(letter, octave) { return 7 * octave + letter; }

  /* Turns a song into notes, each with its letter (0 for C to 6 for B),
     alteration (1 sharp, -1 flat), octave, MIDI number, kind (s, e, q, h or
     w), whether it is dotted, its length in quarters, and the bar and beat
     it starts on. A rest is R and a length, and has rest: true. A pickup
     makes bar 0 a short one.

     Notes are written as they sound, F#4 or Bb4, whatever the key. `acc`
     then says which sign to draw before a note: none where the key
     signature or an earlier note in the same bar already says it, and a
     natural where one of those has to be cancelled. */
  function parse(song) {
    var meter = METERS[song.meter || '4/4'];
    var at = song.pickup ? meter.bar - song.pickup : 0;
    var notes = song.notes.trim().split(/\s+/).map(function (tok) {
      var r = tok.match(/^R([sehqw])(\.?)$/);
      var m = tok.match(/^([A-G])([#b]?)(\d)([sehqw])(\.?)$/);
      if (!r && !m) { throw new Error(song.id + ': bad note ' + tok); }
      var kind = r ? r[1] : m[4], dot = !!(r ? r[2] : m[5]);
      var n = { kind: kind, dot: dot, len: BEATS[kind] * (dot ? 1.5 : 1),
        bar: Math.floor(at / meter.bar + 1e-9), beat: at % meter.bar };
      if (r) {
        n.rest = true;
      } else {
        n.letter = LETTERS.indexOf(m[1]);
        n.alter = m[2] === '#' ? 1 : (m[2] === 'b' ? -1 : 0);
        n.octave = Number(m[3]);
        n.midi = 12 * (n.octave + 1) + SEMITONE[n.letter] + n.alter;
      }
      at += n.len;
      return n;
    });
    var key = keyOf(song), bar = -1, inBar = {};
    notes.forEach(function (n) {
      if (n.bar !== bar) { bar = n.bar; inBar = {}; }
      if (n.rest) { return; }
      var where = step(n.letter, n.octave);
      var now = where in inBar ? inBar[where] : keyAlter(key, n.letter);
      n.acc = n.alter === now ? null : (n.alter === 1 ? '#' : (n.alter === -1 ? 'b' : 'n'));
      inBar[where] = n.alter;
    });
    return notes;
  }

  function nameOf(n) { return LETTERS[n.letter] + (n.alter === 1 ? '♯' : (n.alter === -1 ? '♭' : '')); }

  /* ---------- Drawing the staff ---------- */

  /* SVG units are pixels: staff lines 10 apart, the bottom line (E4) at
     y = 76. A note's offset counts lines and spaces up from E4. */
  var GAP = 10, BOTTOM = 76, CLEF = 44, METER_W = 26;
  var WIDTH = { s: 22, e: 26, q: 32, h: 40, w: 48 };
  var STEM = 32;
  var INK = '#111', DONE = '#b3b3b3', LIT = '#1e7fc4';

  function offsetOf(n) { return step(n.letter, n.octave) - step(2, 4); }
  function yOf(offset) { return BOTTOM - offset * GAP / 2; }
  function widthOf(n) { return WIDTH[n.kind] + (n.dot ? 6 : 0) + (n.acc ? 10 : 0); }
  function keyWidth(song) { return Math.abs(keyOf(song)) * 9 + (keyOf(song) ? 4 : 0); }

  /* A sharp, flat or natural sign centred on (x, y), drawn as lines so it
     looks the same in every browser. */
  function signSvg(sign, x, y, color) {
    var st = ' stroke="' + color + '" stroke-linecap="round" fill="none"';
    if (sign === '#') {
      return '<path d="M ' + (x - 2) + ' ' + (y - 9) + ' V ' + (y + 10) + ' M ' + (x + 2) + ' ' + (y - 10) + ' V ' + (y + 9) + '"' + st + ' stroke-width="1.2"/>' +
        '<path d="M ' + (x - 4.5) + ' ' + (y - 1.5) + ' L ' + (x + 4.5) + ' ' + (y - 4.5) + ' M ' + (x - 4.5) + ' ' + (y + 4.5) +
        ' L ' + (x + 4.5) + ' ' + (y + 1.5) + '"' + st + ' stroke-width="2.6"/>';
    }
    if (sign === 'b') {
      return '<path d="M ' + (x - 3) + ' ' + (y - 14) + ' V ' + (y + 5) + ' C ' + (x + 6) + ' ' + y + ' ' + (x + 5) + ' ' + (y - 6) +
        ' ' + (x - 3) + ' ' + (y - 1) + '"' + st + ' stroke-width="1.6"/>';
    }
    return '<path d="M ' + (x - 3) + ' ' + (y - 10) + ' V ' + (y + 3.5) + ' M ' + (x + 3) + ' ' + (y - 3.5) + ' V ' + (y + 10) + '"' + st + ' stroke-width="1.2"/>' +
      '<path d="M ' + (x - 3) + ' ' + (y - 1) + ' L ' + (x + 3) + ' ' + (y - 3) + ' M ' + (x - 3) + ' ' + (y + 4) + ' L ' + (x + 3) + ' ' + (y + 2) +
      '"' + st + ' stroke-width="2.4"/>';
  }

  /* A rest of each length, drawn as shapes around the middle line. */
  function restSvg(n, x, color) {
    var mid = yOf(4);
    if (n.kind === 'w') { return '<rect x="' + (x - 6) + '" y="' + yOf(6) + '" width="12" height="5" fill="' + color + '"/>'; }
    if (n.kind === 'h') { return '<rect x="' + (x - 6) + '" y="' + (mid - 5) + '" width="12" height="5" fill="' + color + '"/>'; }
    if (n.kind === 'q') {
      return '<path d="M ' + (x - 2) + ' ' + (mid - 13) + ' L ' + (x + 3) + ' ' + (mid - 5) + ' L ' + (x - 2) + ' ' + (mid + 1) +
        ' L ' + (x + 3) + ' ' + (mid + 7) + ' C ' + (x - 4) + ' ' + (mid + 4) + ' ' + (x - 3) + ' ' + (mid + 10) + ' ' + x + ' ' + (mid + 13) +
        '" stroke="' + color + '" stroke-width="2.4" fill="none" stroke-linejoin="round" stroke-linecap="round"/>';
    }
    var hooks = n.kind === 's' ? 2 : 1, out = '';
    for (var i = 0; i < hooks; i++) {
      var hy = yOf(5) + i * GAP;
      out += '<circle cx="' + (x - 3) + '" cy="' + hy + '" r="2.4" fill="' + color + '"/>' +
        '<path d="M ' + (x - 3) + ' ' + (hy + 1.5) + ' Q ' + (x + 1) + ' ' + (hy + 3) + ' ' + (x + 4) + ' ' + (hy - 2) + '" stroke="' + color + '" stroke-width="1.5" fill="none"/>';
    }
    return out + '<path d="M ' + (x + 4) + ' ' + (yOf(5) - 2) + ' L ' + (x - 1) + ' ' + (yOf(1) - (hooks - 1) * GAP) + '" stroke="' + color + '" stroke-width="1.5"/>';
  }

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
  function layout(song, notes, width) {
    var keyW = keyWidth(song);
    var bars = [];
    notes.forEach(function (n, i) {
      if (!bars[n.bar]) { bars[n.bar] = { first: i, last: i, natural: 16 }; }
      bars[n.bar].last = i;
      bars[n.bar].natural += widthOf(n);
    });
    var lines = [], line = null;
    function head(index) { return CLEF + keyW + (index === 0 ? METER_W : 0); }
    function room(index) { return width - head(index) - 6; }
    bars.forEach(function (b, k) {
      if (!line || line.bars.length === 4 || line.used + b.natural > room(lines.length - 1)) {
        line = { bars: [], used: 0 };
        lines.push(line);
      }
      line.bars.push(k);
      line.used += b.natural;
    });
    lines.forEach(function (l, li) {
      var start = head(li);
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
      var beamable = !n.rest && (n.kind === 'e' || n.kind === 's');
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
  /* With bell colours on, a note is a circle in its bell's colour with its
     name inside: filled for a quarter note and shorter, white with a
     coloured ring for a half or whole note. The letter is white or dark,
     whichever stands out more against the colour. */
  var HEAD_R = 7.8;
  function luminance(hex) {
    return [1, 3, 5].map(function (i) {
      var c = parseInt(hex.substr(i, 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    }).reduce(function (sum, c, i) { return sum + c * [0.2126, 0.7152, 0.0722][i]; }, 0);
  }
  function letterOn(hex) {
    var l = luminance(hex);
    return (1.05 / (l + 0.05)) >= ((l + 0.05) / 0.0625) ? '#fff' : '#2a1a0e';
  }
  function colorHeadSvg(n, cx, cy, done) {
    var col = window.BellArt.colors[((n.midi % 12) + 12) % 12];
    var hollow = n.kind === 'h' || n.kind === 'w';
    var name = nameOf(n);
    var out = '<g' + (done ? ' opacity="0.35"' : '') + '>' + (hollow
      ? '<circle cx="' + cx + '" cy="' + cy + '" r="' + (HEAD_R - 0.9) + '" fill="#fff" stroke="' + col + '" stroke-width="2.6"/>'
      : '<circle cx="' + cx + '" cy="' + cy + '" r="' + HEAD_R + '" fill="' + col + '" stroke="rgba(0,0,0,0.25)" stroke-width="0.8"/>');
    out += '<text x="' + cx + '" y="' + cy + '" dy="0.36em" text-anchor="middle" font-size="' + (name.length > 1 ? 8.5 : 11) +
      '" font-weight="800" font-family="system-ui, -apple-system, sans-serif" fill="' + (hollow ? '#2a1a0e' : letterOn(col)) + '">' +
      name + '</text>';
    return out + '</g>';
  }

  function lineSvg(song, notes, line, width, current, names, isLast, colors) {
    var meter = METERS[song.meter || '4/4'];
    var lowest = Math.min.apply(null, notes.filter(function (n) { return !n.rest; }).map(offsetOf));
    var namesY = BOTTOM + 30 + Math.max(0, -2 - lowest) * GAP / 2;
    var height = namesY + (names ? 8 : -10);
    var h = '<svg viewBox="0 0 ' + width + ' ' + height + '" width="' + width + '" height="' + height +
      '" role="img" aria-label="The song, on the treble staff">';
    for (var i = 0; i < 5; i++) {
      var y = yOf(2 * i);
      h += '<line x1="4" x2="' + (width - 2) + '" y1="' + y + '" y2="' + y + '" stroke="#222" stroke-width="1.2"/>';
    }
    h += '<text class="rp-clef" x="6" y="' + yOf(-1.5) + '" font-size="96">𝄞</text>';
    var key = keyOf(song);
    for (var ks = 0; ks < Math.abs(key); ks++) {
      h += signSvg(key > 0 ? '#' : 'b', CLEF + 4 + 9 * ks, yOf(key > 0 ? SHARP_PLACE[ks] : FLAT_PLACE[ks]), '#222');
    }
    if (line === line.all[0]) {
      var parts = (song.meter || '4/4').split('/'), mx = CLEF + keyWidth(song) + 11;
      h += '<text class="rp-meter" x="' + mx + '" y="' + (yOf(4) - 1) + '" text-anchor="middle">' + parts[0] + '</text>' +
        '<text class="rp-meter" x="' + mx + '" y="' + (yOf(0) - 1) + '" text-anchor="middle">' + parts[1] + '</text>';
    }

    var xs = {};
    line.places.forEach(function (p) {
      var x = p.x + 12 * p.scale;
      for (var j = line.first; j <= line.last; j++) {
        if (notes[j].bar !== p.bar) { continue; }
        xs[j] = x + 9 + (notes[j].acc ? 10 * p.scale : 0);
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
    var heads = '';  // coloured note heads, drawn last so they cover their stems

    for (var k = line.first; k <= line.last; k++) {
      var n = notes[k];
      if (n.rest) {
        h += restSvg(n, xs[k], k < current ? DONE : INK);
        if (n.dot) { h += '<circle cx="' + (xs[k] + 9) + '" cy="' + (yOf(5)) + '" r="1.8" fill="' + (k < current ? DONE : INK) + '"/>'; }
        continue;
      }
      var cx = xs[k], off = offsetOf(n), cy = yOf(off), color = colorOf(k);
      if (n.acc) { h += signSvg(n.acc, cx - 15, cy, color); }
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
      if (colors) {
        heads += colorHeadSvg(n, cx, cy, k < current);
      } else {
        h += hollow
          ? '<path fill="' + color + '" fill-rule="evenodd" d="' + ovalPath(cx, cy, 7, 5, -20) + ' ' +
            ovalPath(cx, cy, n.kind === 'w' ? 4.2 : 4.6, n.kind === 'w' ? 2.6 : 2, n.kind === 'w' ? -55 : -30) + '"/>'
          : '<path fill="' + color + '" d="' + ovalPath(cx, cy, 6.8, 4.8, -20) + '"/>';
      }
      if (n.dot) {
        var dy = off % 2 === 0 ? cy - GAP / 2 : cy;
        h += '<circle cx="' + (cx + (colors ? 12 : 11)) + '" cy="' + dy + '" r="1.8" fill="' + color + '"/>';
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

    h += heads;
    if (names) {
      for (var q = line.first; q <= line.last; q++) {
        if (notes[q].rest) { continue; }
        h += '<text x="' + xs[q] + '" y="' + namesY + '" text-anchor="middle" font-size="14" font-weight="700" fill="' +
          (q === current ? LIT : (q < current ? DONE : '#555')) + '">' + nameOf(notes[q]) + '</text>';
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

  /* The -2 started everyone's settings afresh when note names became
     hidden by default, on 2026-12-06. */
  var STORE = 'read-and-play-2';
  var settings = { song: SONGS[0].id, key: -1, up: true, sharps: false, names: false, colors: false };
  try {
    var saved = JSON.parse(localStorage.getItem(STORE));
    if (saved) { Object.keys(settings).forEach(function (k) { if (k in saved) { settings[k] = saved[k]; } }); }
  } catch (e) { /* nothing saved */ }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch (e) { /* private mode */ }
  }

  var state = null;
  var timers = [];

  function written() {
    return SONGS.filter(function (s) { return s.id === settings.song; })[0] || SONGS[0];
  }

  function isMinor(s) { return /m$/.test(s.key || 'C'); }

  /* The song as it is played: as written, or moved to the key chosen in
     the settings, which is -1 for as written or a place in MAJOR. */
  var moved = { from: null, key: null, song: null };
  function song() {
    var s = written();
    if (settings.key < 0 || settings.key >= MAJOR.length) { return s; }
    if (moved.from !== s || moved.key !== settings.key) {
      moved = { from: s, key: settings.key, song: transpose(s, (isMinor(s) ? MINOR : MAJOR)[settings.key]) };
    }
    return moved.song;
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
    var notes = parse(song());
    state = { notes: notes, at: nextNote(notes, 0), stars: 0, missed: false, done: false, playing: -1,
      total: notes.filter(function (n) { return !n.rest; }).length };
    if (window.Scores) { window.Scores.started(); }
    el.title.textContent = song().name;
    el.done.hidden = true;
    say('Find this note on the bells.');
    drawBells();
    drawStaff();
    drawStars();
  }

  function say(text) { el.status.textContent = text; }

  /* The first note at or after index i, skipping rests. */
  function nextNote(notes, i) {
    while (i < notes.length && notes[i].rest) { i++; }
    return i;
  }

  function drawStars() { el.stars.textContent = '★ ' + state.stars; }

  function drawStaff() {
    var width = Math.max(260, Math.floor(el.staff.getBoundingClientRect().width));
    var lines = layout(song(), state.notes, width);
    lines.forEach(function (l) { l.all = lines; });
    var current = state.playing >= 0 ? state.playing : (state.done ? -1 : state.at);
    var find = current >= 0 ? current : state.notes.length - 1;
    var shown = lines.filter(function (l) { return find >= l.first && find <= l.last; })[0];
    var which = lines.indexOf(shown);
    el.staff.innerHTML = lineSvg(song(), state.notes, shown, width, current, settings.names, which === lines.length - 1, settings.colors) +
      (lines.length > 1 ? '<div class="rp-line">Line ' + (which + 1) + ' of ' + lines.length + '</div>' : '');
  }

  /* The shelf holds every white note from the song's lowest to its
     highest, and at least eight bells, adding higher ones first. A song
     with any sharp or flat also gets every sharp bell in that range, in a
     row above, as in Bells; they are named as flats when the song is
     written with flats. Each octave has its own family: grandparents in
     the third, grown-ups in the fourth, babies in the fifth. */
  var FLAT_NAMES = { 1: 'D♭', 3: 'E♭', 6: 'G♭', 8: 'A♭', 10: 'B♭' };

  /* The white bell at or below a note (way -1) or at or above it (way 1),
     as a step counted like step(). */
  function white(midi, way) {
    while (SEMITONE.indexOf(((midi % 12) + 12) % 12) < 0) { midi += way; }
    return step(SEMITONE.indexOf(midi % 12), Math.floor(midi / 12) - 1);
  }

  function drawBells() {
    var played = state.notes.filter(function (n) { return !n.rest; });
    // Measured by sound, so a B flat below the lowest C or a B sharp above
    // the highest B still has its bell.
    var midis = played.map(function (n) { return n.midi; });
    var lo = white(Math.min.apply(null, midis), -1), hi = white(Math.max.apply(null, midis), 1);
    while (hi - lo < 7) { if (hi < step(0, 6)) { hi++; } else { lo--; } }
    var sharps = settings.sharps || played.some(function (n) { return n.alter !== 0; });
    var flats = keyOf(song()) < 0 || played.some(function (n) { return n.alter === -1; });
    var html = '', col = 1;
    function bell(midi, octave, n, black) {
      var pc = ((midi % 12) + 12) % 12;
      var label = black && flats ? FLAT_NAMES[pc] : window.BellArt.names[pc];
      // The family goes by the octave the bell sounds in.
      var heard = octave + lift();
      var group = heard <= 3 ? 'grand' : (heard >= 5 ? 'baby' : 'adult');
      return '<button type="button" class="rp-bell' + (black ? ' is-sharp' : '') + '" data-midi="' + midi +
        '" style="grid-column: ' + (black ? col + 1 : col) + ' / span 2; grid-row: ' + (black ? 1 : 2) +
        '" aria-label="' + label.replace('♯', ' sharp').replace('♭', ' flat') + ' ' + heard + '">' +
        window.BellArt.svg(window.BellArt.colors[pc], label, group, n) + '</button>';
    }
    for (var s = lo; s <= hi; s++) {
      var letter = s % 7, octave = Math.floor(s / 7);
      var midi = 12 * (octave + 1) + SEMITONE[letter];
      html += bell(midi, octave, s - lo, false);
      // A sharp bell between this white bell and the next, where a piano
      // has a black key.
      if (sharps && s < hi && letter !== 2 && letter !== 6) {
        html += bell(midi + 1, octave, s - lo, true);
      }
      col += 2;
    }
    el.bells.innerHTML = html;
    el.bells.style.gridTemplateColumns = 'repeat(' + (col - 1) + ', minmax(0, 2.25rem))';
  }

  function swing(midi) {
    var b = el.bells.querySelector('[data-midi="' + midi + '"]');
    if (!b) { return; }
    b.classList.remove('is-ringing');
    void b.offsetWidth; // start the swing again
    b.classList.add('is-ringing');
  }

  /* Real bells mostly sound an octave above the written note, so by
     default these do too. Taps and the staff still go by the written note. */
  function lift() { return settings.up ? 1 : 0; }

  function ring(midi) {
    window.MusicToys.play('bells', midi + 12 * lift());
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
    state.at = nextNote(state.notes, state.at + 1);
    drawStars();
    if (state.at === state.notes.length) {
      state.done = true;
      say('You played ' + song().name + '! ★ ' + state.stars + ' of ' + state.total);
      el.done.hidden = false;
      keepScore();
    } else {
      say(PRAISE[state.at % PRAISE.length]);
    }
    drawStaff();
  }

  /* The game's score for My Scores (games/scores.js): its stars, out of
     the notes in the song, with the song as its level. */
  function keepScore() {
    if (!window.Scores) { return; }
    var s = written();
    window.Scores.record({
      game: 'Read and Play',
      level: s.name + (settings.key < 0 ? '' : ', in ' + keyLabel((isMinor(s) ? MINOR : MAJOR)[settings.key])),
      score: state.stars, outOf: state.total, stars: state.stars + ' gold',
      settings: window.Scores.describe(opts).replace(/ [▾▴]/g, '')
    });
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
      if (n.rest) { t += n.len * beat; return; }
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

  if (window.Scores) { window.Scores.bar(root); }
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
    moreButton.textContent = (other ? written().name : 'More songs (' + (SONGS.length - FEATURED) + ')') +
      (more.hidden ? ' ▾' : ' ▴');
    moreButton.setAttribute('aria-pressed', String(other));
    moreButton.setAttribute('aria-expanded', String(!more.hidden));
    var names = isMinor(written()) ? MINOR : MAJOR;
    opts.querySelector('.rp-keys').innerHTML =
      '<button type="button" data-key="-1" aria-pressed="' + (settings.key < 0) + '">As written</button>' +
      names.map(function (k, i) {
        return '<button type="button" data-key="' + i + '" aria-pressed="' + (settings.key === i) + '">' + keyLabel(k) + '</button>';
      }).join('');
    opts.querySelectorAll('[data-up]').forEach(function (b) {
      b.setAttribute('aria-pressed', String((b.dataset.up === 'yes') === settings.up));
    });
    opts.querySelectorAll('[data-sharps]').forEach(function (b) {
      b.setAttribute('aria-pressed', String((b.dataset.sharps === 'show') === settings.sharps));
    });
    opts.querySelectorAll('[data-names]').forEach(function (b) {
      b.setAttribute('aria-pressed', String((b.dataset.names === 'show') === settings.names));
    });
    opts.querySelectorAll('[data-colors]').forEach(function (b) {
      b.setAttribute('aria-pressed', String((b.dataset.colors === 'show') === settings.colors));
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
      } else if (b.dataset.key) {
        settings.key = Number(b.dataset.key);
        newGame();
      } else if (b.dataset.up) {
        settings.up = b.dataset.up === 'yes';
        drawBells();
      } else if (b.dataset.sharps) {
        settings.sharps = b.dataset.sharps === 'show';
        drawBells();
      } else if (b.dataset.names) {
        settings.names = b.dataset.names === 'show';
        drawStaff();
      } else if (b.dataset.colors) {
        settings.colors = b.dataset.colors === 'show';
        drawStaff();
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
      (isMinor(s) ? MINOR : MAJOR).forEach(function (k) { parse(transpose(s, k)); });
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
