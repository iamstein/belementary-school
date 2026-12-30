/* Bells: singing bells to play, from C4 to C7 at the start, on three
   shelves of eight white bells each, C to the C above. The
   grandmas and grandpas sing the low octave, the grown-ups the middle one,
   and the babies the high one. Sound, the computer keyboard and the
   recorder come from music-toys.js. */
(function () {
  'use strict';

  var NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  var COLORS = ['#e0352b', '#e8622a', '#f08c25', '#f5b51f', '#f2d91c', '#8cc63f',
                '#3fae5a', '#1fa39a', '#2b7fc4', '#6c4fb5', '#a24bb0', '#e0679f'];
  /* Each bell's column on a grid of sixteen, two per white key, so a sharp
     sits between its neighbours as a black key does. */
  var START_COLUMN = [1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 15];

  var SHELVES = [
    { octave: 5, group: 'baby', name: 'Babies' },
    { octave: 4, group: 'adult', name: 'Grown-ups' },
    { octave: 3, group: 'grand', name: 'Grandmas and grandpas' }
  ];

  var INK = '#3b2314';
  var GREY = '#ececf1', GREY_LINE = '#9d9da8';

  function eyes(r) {
    return '<circle cx="40" cy="58" r="' + r + '" fill="' + INK + '"/>' +
      '<circle cx="60" cy="58" r="' + r + '" fill="' + INK + '"/>';
  }
  var SMILE = '<path d="M41 70 Q50 79 59 70" stroke="' + INK + '" stroke-width="3" fill="none" stroke-linecap="round"/>';
  var CHEEKS = '<circle cx="31" cy="68" r="5" fill="#ff7f97" opacity="0.45"/>' +
    '<circle cx="69" cy="68" r="5" fill="#ff7f97" opacity="0.45"/>';
  var GLASSES = '<circle cx="40" cy="58" r="8" fill="rgba(255,255,255,0.3)" stroke="' + INK + '" stroke-width="2.2"/>' +
    '<circle cx="60" cy="58" r="8" fill="rgba(255,255,255,0.3)" stroke="' + INK + '" stroke-width="2.2"/>' +
    '<path d="M48 57 Q50 55 52 57" stroke="' + INK + '" stroke-width="2.2" fill="none"/>';

  /* The face and hair for a bell, by shelf; `n` counts along the shelf so
     neighbours differ. */
  function face(group, n) {
    if (group === 'grand') {
      if (n % 2 === 0) {
        // A grandma: a cap of grey curls, and glasses on every other one.
        var curls = [[30, 47], [34, 36], [42, 29], [58, 29], [66, 36], [70, 47]].map(function (c) {
          return '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="8.5" fill="' + GREY + '" stroke="' + GREY_LINE + '" stroke-width="1.5"/>';
        }).join('');
        return curls + CHEEKS + eyes(3.5) + (n % 4 === 0 ? GLASSES : '') + SMILE;
      }
      // A grandpa: grey tufts over the ears, bushy eyebrows and a moustache.
      return '<ellipse cx="26" cy="49" rx="6.5" ry="10" fill="' + GREY + '" stroke="' + GREY_LINE + '" stroke-width="1.5"/>' +
        '<ellipse cx="74" cy="49" rx="6.5" ry="10" fill="' + GREY + '" stroke="' + GREY_LINE + '" stroke-width="1.5"/>' +
        '<path d="M42 35 Q48 32 54 34" stroke="rgba(255,255,255,0.5)" stroke-width="3" fill="none" stroke-linecap="round"/>' +
        eyes(3.5) + (n % 4 === 3 ? GLASSES : '') +
        '<path d="M33 49 L46 50" stroke="' + GREY + '" stroke-width="4.5" stroke-linecap="round"/>' +
        '<path d="M54 50 L67 49" stroke="' + GREY + '" stroke-width="4.5" stroke-linecap="round"/>' +
        '<path d="M50 76 Q45 80 41 76" stroke="' + INK + '" stroke-width="2.5" fill="none" stroke-linecap="round"/>' +
        '<path d="M36 71 Q43 63 50 68 Q57 63 64 71 Q57 75 50 72 Q43 75 36 71 Z" fill="' + GREY + '" stroke="' + GREY_LINE + '" stroke-width="1.5"/>';
    }
    if (group === 'baby') {
      // A baby: one curl, big shiny eyes, pink cheeks, and now and then a dummy.
      var big = '<circle cx="40" cy="59" r="5" fill="' + INK + '"/><circle cx="60" cy="59" r="5" fill="' + INK + '"/>' +
        '<circle cx="38.3" cy="57.2" r="1.8" fill="#fff"/><circle cx="58.3" cy="57.2" r="1.8" fill="#fff"/>';
      var curl = '<path d="M50 31 C43 31 43 40 50 40 C55 40 55 34 51 34" stroke="' + INK + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
      var mouth = n % 3 === 1
        ? '<circle cx="50" cy="74" r="6.5" fill="#fff" stroke="#5bb5e0" stroke-width="2.5"/>' +
          '<circle cx="50" cy="74" r="2.2" fill="#5bb5e0"/>'
        : '<path d="M45 71 Q50 76.5 55 71" stroke="' + INK + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
      return curl + CHEEKS + big + mouth;
    }
    return eyes(3.5) + SMILE;
  }

  /* The name sits on a round tag above the bell, given room by starting
     the picture 9 units higher than the bell's top. */
  function bellSvg(color, label, group, n) {
    return '<svg class="bell-face" viewBox="0 -9 100 119" aria-hidden="true">' +
      '<path d="M50 24 C30 24 27 46 24 64 C22 76 12 80 12 92 C12 102 30 106 50 106 ' +
      'C70 106 88 102 88 92 C88 80 78 76 76 64 C73 46 70 24 50 24 Z" fill="' + color + '"/>' +
      '<path d="M22 94 Q26 100 34 101" stroke="rgba(255,255,255,0.55)" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      face(group, n) +
      '<circle cx="50" cy="10" r="17" fill="#fff" stroke="' + color + '" stroke-width="3"/>' +
      '<text class="bl-name" x="50" y="10" dy="0.36em" text-anchor="middle" font-size="' + (label.length > 1 ? 18 : 24) +
      '" font-weight="800" fill="' + INK + '">' + label + '</text>' +
      '</svg>';
  }

  /* The bell pictures, for Read and Play, which loads this script for
     them alone. */
  window.BellArt = { svg: bellSvg, colors: COLORS, names: NAMES };

  var root = document.getElementById('bl-game');
  var opts = document.getElementById('bl-options');
  if (!root) { return; }
  var keys = root.querySelector('.bl-shelves');
  var sharps = true;   // whether the sharp bells are out
  var side = false;    // the two lower shelves side by side, on a screen with room
  /* Octaves moved up or down from C3 to C6. The shelves start one up, at
     C4 to C7, nearer the sound of real bells; the lowest reaches C2 and the
     highest C8, the top of a piano. */
  var shift = 1, LOWEST_SHIFT = -1, HIGHEST_SHIFT = 2;

  /* The sound, bells to start with, or any instrument Pitch Quiz has. It
     and the other settings are kept on this device. */
  var SOUNDS = ['bells', 'piano', 'guitar', 'trumpet', 'flute'];
  var sound = 'bells';
  var STORE = 'bells-1';
  try {
    var saved = JSON.parse(localStorage.getItem(STORE)) || {};
    if (SOUNDS.indexOf(saved.sound) >= 0) { sound = saved.sound; }
    if (typeof saved.shift === 'number' && saved.shift >= LOWEST_SHIFT && saved.shift <= HIGHEST_SHIFT) { shift = saved.shift; }
    if (typeof saved.sharps === 'boolean') { sharps = saved.sharps; }
    if (typeof saved.side === 'boolean') { side = saved.side; }
    var hideNames = saved.names === 'hide';
  } catch (e) { /* private mode */ }
  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify({ sound: sound, shift: shift, sharps: sharps, side: side,
        names: root.classList.contains('hide-names') ? 'hide' : 'show' }));
    } catch (e) { /* private mode */ }
  }

  function draw() {
    keys.innerHTML = SHELVES.map(function (s) {
      var html = '<div class="bl-shelf is-' + s.group + '"><div class="bl-label">' + s.name + '</div>' +
        '<div class="bl-row">';
      var octave = s.octave + shift;
      for (var pc = 0; pc <= 12; pc++) {
        var midi = 12 * (octave + 1) + pc;
        var name = NAMES[pc % 12];
        var sharp = name.length > 1;
        if (sharp && !sharps) { continue; }
        html += '<button type="button" class="bl-bell' + (sharp ? ' is-sharp' : '') + '" data-midi="' + midi +
          (pc === 12 ? '" data-end="' : '') +
          '" style="grid-column: ' + START_COLUMN[pc] + ' / span 2; grid-row: ' + (sharp ? 1 : 2) +
          '" aria-label="' + name.replace('♯', ' sharp') + ' ' + (pc === 12 ? octave + 1 : octave) + '">' +
          bellSvg(COLORS[pc % 12], name, s.group, pc) + '</button>';
      }
      return html + '</div></div>';
    }).join('');
    if (opts) {
      opts.querySelector('.bl-range').textContent = 'C' + (3 + shift) + ' to C' + (6 + shift);
      opts.querySelector('[data-move="-1"]').disabled = shift <= LOWEST_SHIFT;
      opts.querySelector('[data-move="1"]').disabled = shift >= HIGHEST_SHIFT;
    }
  }

  /* Only the bell played swings, even where the top C of one shelf and
     the bottom C of the next share a note. */
  function show(midi, down, bell) {
    if (!down || !bell) { return; }
    bell.classList.remove('is-ringing');
    void bell.offsetWidth; // start the swing again
    bell.classList.add('is-ringing');
  }

  draw();

  /* The settings buttons show what is chosen, saved or not. */
  function drawOptions() {
    if (!opts) { return; }
    var pressed = { sound: sound, sharps: sharps ? 'show' : 'hide', side: side ? 'on' : 'off',
                    names: root.classList.contains('hide-names') ? 'hide' : 'show' };
    Object.keys(pressed).forEach(function (k) {
      opts.querySelectorAll('[data-' + k + ']').forEach(function (x) {
        x.setAttribute('aria-pressed', String(x.dataset[k] === pressed[k]));
      });
    });
  }
  root.classList.toggle('hide-names', !!hideNames);
  root.classList.toggle('is-side', side);
  drawOptions();

  /* Hiding the sharps takes their bells off the shelves altogether, so
     neither a tap nor a key can ring one; the other bells keep their
     places. */
  if (opts) {
    opts.addEventListener('click', function (e) {
      var b = e.target.closest('[data-names], [data-sharps], [data-move], [data-sound], [data-side]');
      if (!b) { return; }
      if (b.dataset.move) {
        shift = Math.max(LOWEST_SHIFT, Math.min(HIGHEST_SHIFT, shift + Number(b.dataset.move)));
        draw();
        save();
        return;
      }
      if (b.dataset.sound) {
        sound = b.dataset.sound;
        window.MusicToys.load(sound);
        drawOptions();
        save();
        return;
      }
      if (b.dataset.side) {
        side = b.dataset.side === 'on';
        root.classList.toggle('is-side', side);
      } else if (b.dataset.names) {
        root.classList.toggle('hide-names', b.dataset.names === 'hide');
      } else {
        sharps = b.dataset.sharps === 'show';
        draw();
      }
      drawOptions();
      save();
    });
  }

  window.MusicToys.start({
    app: 'bells',
    sound: function () { return sound; },
    title: 'bells',
    keys: keys,
    recorder: root.querySelector('.bl-recorder'),
    show: show,
    hold: false,
    lowest: function () { return 48 + 12 * shift; },
    received: function (name) {
      var p = root.querySelector('.bl-received');
      if (p) { p.textContent = 'Someone sent you a song: ' + name + '. Press Play to hear it.'; p.hidden = false; }
    }
  });
})();
