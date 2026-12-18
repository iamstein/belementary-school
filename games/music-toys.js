/* Shared by Bells and Piano: the recorded sounds, the computer keyboard,
   and the recorder, with saved songs and links to send them.

   A page calls MusicToys.start({ ... }) once its keys are drawn. */
(function () {
  'use strict';

  /* ---------- Songs as text ---------- */

  /* A song is a list of notes, each [start, midi, length], times in
     hundredths of a second, length 0 for a note left to ring. As text, each
     note is three base-36 numbers joined by '.': the time since the last
     note, the MIDI note number and the length, and the notes are joined by
     '_'. Every character is safe in a link. */
  function encodeSong(notes) {
    var last = 0;
    return notes.map(function (n) {
      var s = (n[0] - last).toString(36) + '.' + n[1].toString(36) + '.' + n[2].toString(36);
      last = n[0];
      return s;
    }).join('_');
  }

  function decodeSong(text) {
    var at = 0;
    var out = [];
    String(text || '').split('_').forEach(function (part) {
      var p = part.split('.');
      if (p.length !== 3) { return; }
      var d = parseInt(p[0], 36), m = parseInt(p[1], 36), len = parseInt(p[2], 36);
      if (!isFinite(d) || !isFinite(m) || !isFinite(len) || m < 21 || m > 108) { return; }
      at += d;
      out.push([at, m, len]);
    });
    return out;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { encodeSong: encodeSong, decodeSong: decodeSong };
  }
  if (typeof document === 'undefined') { return; }

  /* ---------- Sound ---------- */

  /* The recordings Pitch Quiz uses, one every three semitones from A1 to C7,
     each with its measured tuning in cents, as in pitch-quiz.js. The bells
     go on to C8. A note between two recordings plays the nearest one a
     little faster or slower. */
  var LOWEST = 33, STEP = 3;
  var HIGHEST = { bells: 108, piano: 96, guitar: 96, trumpet: 96, flute: 96 };
  var SHARP_NAMES = ['C', 'Cs', 'D', 'Ds', 'E', 'F', 'Fs', 'G', 'Gs', 'A', 'As', 'B'];
  var TUNING = {
    bells: [10, 8, 5, 7, 8, 5, 2, 0, -1, -14, -11, 4, 2, 1, 1, 0, 0, 10, 11, 3, 3, 7, 6, 6, 6, 6],
    piano: [6, 4, 3, 0, 5, -3, 4, 1, 6, 5, 8, 3, 7, 10, 13, 5, 9, 9, 12, 15, 13, 24],
    guitar: [4, 4, 4, 3, 4, 4, 0, 7, 5, 4, 0, 0, 1, 0, -1, 1, 1, 1, 0, 0, 1, 1],
    trumpet: [-19, -17, -15, -13, -9, -7, -5, -3, -2, -1, -1, -1, -1, 3, 3, 2, 1, 4, 2, 0, 1, 1],
    flute: [2, -2, -3, 0, 3, 5, 7, 7, 8, 9, 8, 3, -3, 6, 6, 0, 2, 5, -1, -1, 0, 1]
  };
  var LEVEL = { bells: 1.6, piano: 0.75, guitar: 1.5, trumpet: 1.3, flute: 0.85 };

  var audio = null;
  /* Where the recordings are, from the page: a page outside games/ says
     where with MusicToys.soundsAt('../games/sounds/'). */
  var soundBase = 'sounds/';

  /* The sound engine comes from phone-audio.js, which also deals with
     the phone pausing it; the parts here are built again whenever the
     engine is a new one, keeping the recordings already decoded. */
  function getAudio() {
    var ctx = window.PhoneAudio && window.PhoneAudio.context();
    if (!ctx) { return null; }
    if (!audio || audio.ctx !== ctx) {
      var comp = ctx.createDynamicsCompressor();
      var master = ctx.createGain();
      master.gain.value = 0.55;
      master.connect(comp);
      comp.connect(ctx.destination);
      audio = { ctx: ctx, out: master, buffers: audio ? audio.buffers : {} };
    }
    return audio;
  }

  function nearest(inst, midi) {
    var g = LOWEST + STEP * Math.round((midi - LOWEST) / STEP);
    return Math.max(LOWEST, Math.min(HIGHEST[inst], g));
  }

  function buffer(a, inst, g) {
    var key = inst + g;
    if (!a.buffers[key]) {
      var url = soundBase + inst + '/' + SHARP_NAMES[g % 12] + (Math.floor(g / 12) - 1) + '.mp3';
      a.buffers[key] = fetch(url)
        .then(function (r) { if (!r.ok) { throw new Error('no recording'); } return r.arrayBuffer(); })
        .then(function (data) {
          return new Promise(function (ok, bad) { a.ctx.decodeAudioData(data, ok, bad); });
        });
      // A recording that failed, as one can when the engine is replaced
      // while it decodes, is tried again next time.
      var tried = a.buffers[key];
      tried.catch(function () { if (a.buffers[key] === tried) { delete a.buffers[key]; } });
    }
    return a.buffers[key];
  }

  function preload(a, inst) {
    for (var g = LOWEST; g <= HIGHEST[inst]; g += STEP) { buffer(a, inst, g); }
  }

  /* Starts a note and returns a voice that stop() can fade out. `when`, a
     time on the engine's clock, starts it later, as Improv's band does;
     `level` makes it louder or softer than 1. */
  function startNote(inst, midi, when, level) {
    var a = getAudio();
    if (!a) { return null; }
    var g = nearest(inst, midi);
    var voice = { stopped: false, gain: null, src: null, inst: inst, g: g, endAt: null, release: 0.3,
      level: LEVEL[inst] * (level || 1) };
    buffer(a, inst, g).then(function (buf) {
      var ctx = a.ctx;
      var now = ctx.currentTime + 0.01;
      var t0 = when ? Math.max(when, now) : now;
      if (voice.endAt !== null && voice.endAt <= t0) { return; }
      var src = ctx.createBufferSource();
      var gain = ctx.createGain();
      src.buffer = buf;
      src.playbackRate.value = rate(inst, g, voice.midi || midi);
      gain.gain.value = voice.level;
      src.connect(gain);
      gain.connect(a.out);
      src.start(t0);
      voice.src = src;
      voice.gain = gain;
      voice.t0 = t0;
      if (voice.endAt !== null) { fade(voice); }
    }, function () {});
    preload(a, inst);
    return voice;
  }

  function rate(inst, g, midi) {
    var cents = TUNING[inst][(g - LOWEST) / STEP] || 0;
    return Math.pow(2, (midi - g - cents / 100) / 12);
  }

  /* Slides a ringing note to another pitch, as Pitch Slider does while its
     slider moves. A note that would have to move more than three semitones
     from its recording is left alone, and bendNote returns false so the
     caller can start a new one. */
  function bendNote(voice, midi) {
    if (!voice || voice.stopped || Math.abs(midi - voice.g) > 3) { return false; }
    voice.midi = midi;
    if (voice.src) {
      var t = voice.src.context.currentTime;
      voice.src.playbackRate.setTargetAtTime(rate(voice.inst, voice.g, midi), t, 0.015);
    }
    return true;
  }

  /* Fades a voice out: now, or at `when` on the engine's clock, over
     `release` seconds (0.3 if left out). A voice already set to stop
     sooner is left alone. */
  function stopNote(voice, when, release) {
    if (!voice) { return; }
    var t = when || 0;
    if (voice.endAt !== null && voice.endAt <= t) { return; }
    voice.stopped = true;
    voice.endAt = t;
    if (release) { voice.release = release; }
    if (voice.gain) { fade(voice); }
  }

  function fade(voice) {
    var ctx = voice.gain.context, g = voice.gain.gain;
    var now = ctx.currentTime;
    var end = Math.max(voice.endAt, now);
    // a note told to stop before its start never sounds
    if (end < voice.t0) { voice.src.stop(); return; }
    var t = Math.max(end, voice.t0 || 0);
    g.cancelScheduledValues(t);
    g.setValueAtTime(t > now ? voice.level : g.value, t);
    g.exponentialRampToValueAtTime(0.0001, t + voice.release);
    voice.src.stop(t + voice.release + 0.05);
  }

  /* ---------- The computer keyboard ---------- */

  /* Two rows of letters play like two octaves of a piano, from the lowest
     C shown: Z to M are the white keys of the first octave, with S, D, G, H
     and J as its black keys; Q to U are the second, with 2, 3, 5, 6 and 7.
     The row keeps going past each end. Shift plays an octave higher. */
  var KEYS = {
    KeyZ: 0, KeyS: 1, KeyX: 2, KeyD: 3, KeyC: 4, KeyV: 5, KeyG: 6, KeyB: 7, KeyH: 8, KeyN: 9,
    KeyJ: 10, KeyM: 11, Comma: 12, KeyL: 13, Period: 14, Semicolon: 15, Slash: 16,
    KeyQ: 12, Digit2: 13, KeyW: 14, Digit3: 15, KeyE: 16, KeyR: 17, Digit5: 18, KeyT: 19,
    Digit6: 20, KeyY: 21, Digit7: 22, KeyU: 23, KeyI: 24, Digit9: 25, KeyO: 26, Digit0: 27, KeyP: 28
  };

  /* ---------- Starting a toy ---------- */

  /* o.app        'bells' or 'piano', for the sound and the saved songs
     o.keys       the element holding the keys, each with data-midi, and
                  data-end on a key that repeats the note of another
                  key at the end of a row (the top C of a Bells shelf)
     o.recorder   the element for the recorder buttons
     o.show       function (midi, down, key) to light a key up or let it
                  go; key is the element played
     o.hold       true if a key's note stops when it is let go
     o.single     function, true while only one note may sound at a time
     o.lowest     function giving the MIDI note of the lowest C shown
     o.title      what the song is called when it is sent
     o.sound      function giving the instrument to play, if not o.app:
                  bells, piano, guitar, trumpet or flute */
  function start(o) {
    o.pedal = o.pedal || function () { return false; };
    o.single = o.single || function () { return false; };
    var held = {};       // pointer or key -> { midi, voice, rec }
    var last = null;     // the note played last, which may still ring
    var rec = { on: false, t0: 0, notes: [] };
    var song = [];       // the last recording, or a song opened from a link
    var songName = '';
    var playing = [];    // timers while a song plays back
    var STORE = 'music-toys-songs-' + o.app;

    function now() { return Math.round(performance.now() / 10); }

    /* The key for a note. Where two keys share it, as the top C of one
       Bells shelf and the bottom C of the next, `end` picks the one that
       ends a row; otherwise it is the one that starts the next. */
    function keyFor(midi, end) {
      var all = o.keys.querySelectorAll('[data-midi="' + midi + '"]');
      for (var i = 0; i < all.length; i++) {
        if (all[i].hasAttribute('data-end') === !!end) { return all[i]; }
      }
      return all[0] || null;
    }

    /* With one note at a time, a new note lets go of every key still down
       and silences the note before it, even one the pedal holds. A
       recording keeps the note as long as it was heard. */
    function cut() {
      Object.keys(held).forEach(release);
      if (!last) { return; }
      stopNote(last.voice);
      if (last.rec && !last.rec[2]) { last.rec[2] = Math.max(1, now() - last.at); }
      last = null;
    }

    function press(id, midi, key) {
      if (o.single()) { cut(); } else if (held[id]) { release(id); }
      var voice = startNote(o.sound ? o.sound() : o.app, midi);
      var r = null;
      if (rec.on) {
        r = [now() - rec.t0, midi, 0];
        rec.notes.push(r);
      }
      held[id] = { midi: midi, voice: voice, rec: r, at: now(), key: key };
      last = held[id];
      o.show(midi, true, key);
    }

    function release(id) {
      var h = held[id];
      if (!h) { return; }
      delete held[id];
      if (o.hold && !o.pedal()) { stopNote(h.voice); }
      if (h.rec && o.hold && !o.pedal()) { h.rec[2] = Math.max(1, now() - h.at); }
      o.show(h.midi, false, h.key);
    }

    /* Taps and clicks. A finger or mouse sliding to another key plays it. */
    function keyAt(x, y) {
      var t = document.elementFromPoint(x, y);
      var k = t && t.closest ? t.closest('[data-midi]') : null;
      return k && o.keys.contains(k) ? k : null;
    }
    o.keys.addEventListener('pointerdown', function (e) {
      var k = e.target.closest('[data-midi]');
      if (!k) { return; }
      e.preventDefault();
      press('p' + e.pointerId, Number(k.dataset.midi), k);
    });
    o.keys.addEventListener('pointermove', function (e) {
      var h = held['p' + e.pointerId];
      if (!h) { return; }
      var k = keyAt(e.clientX, e.clientY);
      if (k && k !== h.key) { press('p' + e.pointerId, Number(k.dataset.midi), k); }
    });
    ['pointerup', 'pointercancel'].forEach(function (type) {
      window.addEventListener(type, function (e) { release('p' + e.pointerId); });
    });
    o.keys.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    document.addEventListener('keydown', function (e) {
      if (e.target && /input|textarea|select/i.test(e.target.tagName)) { return; }
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) { return; }
      if (!(e.code in KEYS)) { return; }
      e.preventDefault();
      var midi = o.lowest() + KEYS[e.code] + (e.shiftKey ? 12 : 0);
      // Comma and I end their rows' octaves, on the C at the top.
      var k = keyFor(midi, e.code === 'Comma' || e.code === 'KeyI');
      if (k) { press('k' + e.code, midi, k); }
    });
    document.addEventListener('keyup', function (e) { release('k' + e.code); });

    /* ----- The recorder ----- */

    function saved() {
      try { return JSON.parse(localStorage.getItem(STORE)) || []; } catch (e) { return []; }
    }
    function store(list) {
      try { localStorage.setItem(STORE, JSON.stringify(list)); } catch (e) { /* full or off */ }
    }

    function linkFor(name, notes) {
      return location.origin + location.pathname + '#song=' + encodeURIComponent(name) + '~' + encodeSong(notes);
    }

    function stopPlayback() {
      playing.forEach(clearTimeout);
      playing = [];
    }

    function playSong(notes) {
      stopPlayback();
      if (!notes.length) { return; }
      getAudio();
      notes.forEach(function (n) {
        playing.push(setTimeout(function () {
          var v = startNote(o.sound ? o.sound() : o.app, n[1]);
          var k = keyFor(n[1], false);
          o.show(n[1], true, k);
          var len = n[2] ? n[2] * 10 : 250;
          playing.push(setTimeout(function () {
            o.show(n[1], false, k);
            if (n[2] && o.hold) { stopNote(v); }
          }, len));
        }, n[0] * 10 + 60));
      });
      var end = notes[notes.length - 1];
      playing.push(setTimeout(function () { playing = []; draw(); }, end[0] * 10 + (end[2] || 25) * 10 + 400));
      draw();
    }

    function nextName() {
      var names = saved().map(function (s) { return s.name; });
      for (var i = 1; ; i++) {
        if (names.indexOf('My song ' + i) < 0) { return 'My song ' + i; }
      }
    }

    function share(name, notes) {
      var url = linkFor(name, notes);
      var text = 'Listen to ' + name + ', played on the ' + o.title + '.';
      if (navigator.share) {
        navigator.share({ title: name, text: text, url: url }).catch(function () {});
        return;
      }
      location.href = 'mailto:?subject=' + encodeURIComponent(name) +
        '&body=' + encodeURIComponent(text + '\n\n' + url);
    }

    function copy(name, notes, button) {
      var url = linkFor(name, notes);
      var done = function () { button.textContent = 'Copied!'; setTimeout(draw, 1500); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done, function () { window.prompt('Copy this link:', url); });
      } else {
        window.prompt('Copy this link:', url);
      }
    }

    function esc(s) {
      return String(s).replace(/[&<>"]/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
      });
    }

    function seconds(notes) {
      if (!notes.length) { return 0; }
      var end = notes[notes.length - 1];
      return Math.max(1, Math.round((end[0] + end[2]) / 100));
    }

    function draw() {
      var html = '<div class="mt-bar">';
      if (rec.on) {
        html += '<button type="button" class="mt-rec is-on" data-act="stop">■ Stop</button>' +
          '<span class="mt-live">● Recording…</span>';
      } else {
        html += '<button type="button" class="mt-rec" data-act="rec">● Record</button>';
        if (song.length) {
          html += playing.length
            ? '<button type="button" data-act="halt">■ Stop</button>'
            : '<button type="button" data-act="play">▶ Play</button>';
          html += '<input class="mt-name" type="text" maxlength="40" aria-label="Song name" value="' +
            esc(songName) + '">' +
            '<button type="button" data-act="save">Save</button>' +
            '<button type="button" data-act="send">Send…</button>' +
            '<button type="button" data-act="copy">Copy link</button>';
        } else {
          html += '<span class="mt-hint">Press Record, play a tune, then press Stop.</span>';
        }
      }
      html += '</div>';
      var list = saved();
      if (list.length) {
        html += '<details class="mt-saved"><summary>My songs (' + list.length + ')</summary><ul>' +
          list.map(function (s, i) {
            return '<li><span class="mt-song">' + esc(s.name) + '</span>' +
              '<span class="mt-len">' + seconds(decodeSong(s.data)) + ' s</span>' +
              '<button type="button" data-act="open" data-i="' + i + '">▶ Play</button>' +
              '<button type="button" data-act="sendsaved" data-i="' + i + '">Send…</button>' +
              '<button type="button" data-act="delete" data-i="' + i + '" aria-label="Delete ' +
              esc(s.name) + '">✕</button></li>';
          }).join('') + '</ul></details>';
      }
      var open = o.recorder.querySelector('.mt-saved');
      var wasOpen = open && open.open;
      o.recorder.innerHTML = html;
      if (wasOpen && o.recorder.querySelector('.mt-saved')) { o.recorder.querySelector('.mt-saved').open = true; }
    }

    function nameNow() {
      var input = o.recorder.querySelector('.mt-name');
      var n = input ? input.value.trim() : songName;
      return n || nextName();
    }

    o.recorder.addEventListener('input', function (e) {
      if (e.target.classList.contains('mt-name')) { songName = e.target.value; }
    });

    o.recorder.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) { return; }
      var act = b.dataset.act;
      var list = saved();
      var item = b.dataset.i !== undefined ? list[Number(b.dataset.i)] : null;
      if (act === 'rec') {
        getAudio();
        stopPlayback();
        rec = { on: true, t0: now(), notes: [] };
      } else if (act === 'stop') {
        rec.on = false;
        if (rec.notes.length) {
          var first = rec.notes[0][0];
          song = rec.notes.map(function (n) { return [n[0] - first, n[1], n[2]]; });
          songName = nextName();
        }
      } else if (act === 'play') {
        playSong(song);
        return;
      } else if (act === 'halt') {
        stopPlayback();
      } else if (act === 'save') {
        songName = nameNow();
        list = list.filter(function (s) { return s.name !== songName; });
        list.unshift({ name: songName, data: encodeSong(song) });
        store(list.slice(0, 40));
        b.textContent = 'Saved!';
        setTimeout(draw, 1200);
        return;
      } else if (act === 'send') {
        songName = nameNow();
        share(songName, song);
      } else if (act === 'copy') {
        songName = nameNow();
        copy(songName, song, b);
        return;
      } else if (act === 'open' && item) {
        song = decodeSong(item.data);
        songName = item.name;
        playSong(song);
        return;
      } else if (act === 'sendsaved' && item) {
        share(item.name, decodeSong(item.data));
      } else if (act === 'delete' && item) {
        if (!window.confirm('Delete ' + item.name + '?')) { return; }
        list.splice(Number(b.dataset.i), 1);
        store(list);
      }
      draw();
    });

    /* A song sent as a link opens ready to play. */
    var m = location.hash.match(/^#song=([^~]*)~(.*)$/);
    if (m) {
      song = decodeSong(m[2]);
      try { songName = decodeURIComponent(m[1]); } catch (e) { songName = 'A song'; }
      if (song.length && o.received) { o.received(songName); }
    }
    draw();
  }

  /* start() sets up a toy with its keys and recorder; play() rings one
     note, for a game that needs the sound alone, and bend() and stop()
     slide or end a note that play() started. A note may fall between two
     semitones, as 69.5 for a quarter step above A4. */
  /* audio() gives the engine and the output every note goes to, for a
     page that plays recordings of its own, and load() fetches every
     recording of one instrument ahead of time, and soundsAt() says where
     the recordings are for a page outside games/, and ready() waits for
     some recordings to be decoded. */
  window.MusicToys = {
    start: start, play: startNote, bend: bendNote, stop: stopNote, audio: getAudio,
    load: function (inst) { var a = getAudio(); if (a) { preload(a, inst); } },
    /* ready() waits until the recordings for these notes are decoded, so
       notes set to start at a moment start on time. */
    ready: function (inst, midis) {
      var a = getAudio();
      if (!a) { return Promise.resolve(); }
      return Promise.all(midis.map(function (m) { return buffer(a, inst, nearest(inst, m)); }))
        .then(function () {}, function () {});
    },
    soundsAt: function (path) { soundBase = path; }
  };
})();
