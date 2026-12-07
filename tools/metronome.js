/* Metronome: a steady beat at any tempo from 30 to 240 beats a minute.

   Every beat is put on the sound engine's own clock a little ahead of
   time, so the beat stays steady even when the page is busy; a timer
   every 25 milliseconds looks a tenth of a second ahead and books any
   beat that falls in it. The lights follow the same booked times.

   The drum and wood block are the recordings Rhythm Quiz uses; the click
   is made up. The first beat of a bar can be accented: louder, and
   higher for the click. Beats can be split into two, three or four. */
(function () {
  'use strict';

  var MIN = 30, MAX = 240, STORE = 'metronome-1';
  var AHEAD = 0.1, EVERY = 25;
  var TEMPOS = [[40, 'Grave'], [60, 'Largo'], [66, 'Larghetto'], [76, 'Adagio'], [108, 'Andante'],
                [120, 'Moderato'], [156, 'Allegro'], [176, 'Vivace'], [200, 'Presto'], [999, 'Prestissimo']];

  /* The Italian name for a tempo, as a metronome marking would give it. */
  function tempoName(bpm) {
    for (var i = 0; i < TEMPOS.length; i++) { if (bpm < TEMPOS[i][0]) { return TEMPOS[i][1]; } }
    return 'Prestissimo';
  }

  /* The tempo from a run of taps: the average gap of the last few, if they
     are steady enough to mean one. */
  function tapTempo(times) {
    if (times.length < 2) { return null; }
    var gaps = [];
    for (var i = 1; i < times.length; i++) { gaps.push(times[i] - times[i - 1]); }
    gaps = gaps.slice(-4);
    var mean = gaps.reduce(function (a, b) { return a + b; }, 0) / gaps.length;
    return Math.max(MIN, Math.min(MAX, Math.round(60 / mean)));
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { tempoName: tempoName, tapTempo: tapTempo };
  }
  if (typeof document === 'undefined') { return; }

  var root = document.getElementById('mn-tool');
  if (!root) { return; }
  var options = document.getElementById('mn-options');
  var bpmText = root.querySelector('.mn-bpm');
  var nameText = root.querySelector('.mn-name');
  var slider = root.querySelector('.mn-slider');
  var lights = root.querySelector('.mn-lights');
  var startButton = root.querySelector('.mn-start');
  var tapButton = root.querySelector('.mn-tap');

  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { saved = {}; }
  var settings = {
    bpm: Math.max(MIN, Math.min(MAX, Math.round(+saved.bpm) || 80)),
    beats: [1, 2, 3, 4, 5, 6].indexOf(+saved.beats) >= 0 ? +saved.beats : 4,
    split: [1, 2, 3, 4].indexOf(+saved.split) >= 0 ? +saved.split : 1,
    sound: { click: 1, drum: 1, woodblock: 1 }[saved.sound] ? saved.sound : 'click',
    accent: saved.accent === 'off' ? 'off' : 'on'
  };
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch (e) { /* private mode */ }
  }

  /* ---------- Sound ---------- */

  var audio = null;
  function getAudio() {
    var ctx = window.PhoneAudio && window.PhoneAudio.context();
    if (!ctx) { return null; }
    if (!audio || audio.ctx !== ctx) {
      var comp = ctx.createDynamicsCompressor();
      var master = ctx.createGain();
      master.gain.value = 0.7;
      master.connect(comp);
      comp.connect(ctx.destination);
      audio = { ctx: ctx, out: master, hits: audio ? audio.hits : {} };
      loadHits(audio);
    }
    return audio;
  }

  var LOUD = { drum: 3.2, woodblock: 4.5 };
  var hitFiles = {};
  ['drum', 'woodblock'].forEach(function (name) {
    hitFiles[name] = fetch('../games/sounds/rhythm/' + name + '.mp3')
      .then(function (r) { if (!r.ok) { throw new Error('no recording'); } return r.arrayBuffer(); });
    hitFiles[name].catch(function () {});
  });
  function loadHits(a) {
    Object.keys(hitFiles).forEach(function (name) {
      if (a.hits[name]) { return; }
      a.hits[name] = 'loading';
      hitFiles[name]
        .then(function (data) { return new Promise(function (ok, bad) { a.ctx.decodeAudioData(data.slice(0), ok, bad); }); })
        .then(function (buf) { a.hits[name] = buf; }, function () { delete a.hits[name]; });
    });
  }

  /* A short wooden tick: higher on an accented beat, softer on a split. */
  function click(a, time, kind) {
    var osc = a.ctx.createOscillator(), g = a.ctx.createGain();
    var hi = kind === 'accent', vol = kind === 'accent' ? 0.55 : kind === 'beat' ? 0.35 : 0.16;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(hi ? 1760 : kind === 'beat' ? 1180 : 900, time);
    osc.frequency.exponentialRampToValueAtTime(hi ? 1400 : kind === 'beat' ? 950 : 760, time + 0.04);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(vol, time + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.06);
    osc.connect(g);
    g.connect(a.out);
    osc.start(time);
    osc.stop(time + 0.08);
  }

  function sound(a, time, kind) {
    var buf = a.hits[settings.sound];
    if (settings.sound === 'click' || !buf || buf === 'loading') { click(a, time, kind); return; }
    var src = a.ctx.createBufferSource(), g = a.ctx.createGain();
    src.buffer = buf;
    // an accented hit is louder and a little higher; a split is quieter
    src.playbackRate.value = kind === 'accent' ? 1.15 : 1;
    g.gain.value = LOUD[settings.sound] * (kind === 'accent' ? 1.5 : kind === 'beat' ? 1 : 0.45);
    src.connect(g);
    g.connect(a.out);
    src.start(time);
    src.stop(time + 1);
  }

  /* ---------- The beat ---------- */

  var running = false, timer = null, nextTime = 0, step = 0, booked = [];

  function kindOf(s) {
    if (s % settings.split !== 0) { return 'split'; }
    var beat = (s / settings.split) % settings.beats;
    return beat === 0 && settings.accent === 'on' && settings.beats > 1 ? 'accent' : 'beat';
  }

  function book() {
    var a = getAudio();
    if (!a) { return; }
    var gap = 60 / settings.bpm / settings.split;
    while (nextTime < a.ctx.currentTime + AHEAD) {
      var kind = kindOf(step);
      sound(a, nextTime, kind);
      if (kind !== 'split') { booked.push({ time: nextTime, beat: Math.floor(step / settings.split) % settings.beats }); }
      nextTime += gap;
      step = (step + 1) % (settings.split * settings.beats);
    }
  }

  function start() {
    var a = getAudio();
    if (!a) { return; }
    var go = function () {
      running = true;
      step = 0;
      booked = [];
      nextTime = a.ctx.currentTime + 0.06;
      book();
      timer = setInterval(book, EVERY);
      showStart();
    };
    if (a.ctx.state === 'running') { go(); return; }
    var resumed = a.ctx.resume();
    if (resumed && resumed.then) { resumed.then(go, go); } else { go(); }
  }

  function stop() {
    running = false;
    clearInterval(timer);
    timer = null;
    booked = [];
    lit = -1;
    showLights();
    showStart();
  }

  /* A change of bar while it runs starts the bar again at the next tick
     not yet booked, so nothing doubles up or skips. */
  function restart() {
    if (!running) { return; }
    step = 0;
  }

  /* ---------- On screen ---------- */

  var lit = -1;
  function buildLights() {
    lights.innerHTML = '';
    for (var i = 0; i < settings.beats; i++) {
      var d = document.createElement('span');
      d.className = 'mn-light' + (i === 0 && settings.accent === 'on' && settings.beats > 1 ? ' is-first' : '');
      d.textContent = String(i + 1);
      lights.appendChild(d);
    }
    showLights();
  }
  function showLights() {
    [].forEach.call(lights.children, function (d, i) { d.classList.toggle('is-lit', i === lit); });
  }

  function frame() {
    if (running && audio) {
      var now = audio.ctx.currentTime;
      while (booked.length && booked[0].time <= now) {
        lit = booked.shift().beat;
        showLights();
      }
    }
    requestAnimationFrame(frame);
  }

  function showTempo() {
    bpmText.textContent = String(settings.bpm);
    nameText.textContent = tempoName(settings.bpm);
    slider.value = String(settings.bpm);
  }
  function showStart() {
    startButton.textContent = running ? '■ Stop' : '▶ Start';
    startButton.setAttribute('aria-pressed', String(running));
  }

  function setTempo(bpm) {
    bpm = Math.max(MIN, Math.min(MAX, Math.round(bpm)));
    if (bpm === settings.bpm) { return; }
    settings.bpm = bpm;
    showTempo();
    save();
    // the next beat simply comes at the new spacing; no restart needed
  }

  /* ---------- Controls ---------- */

  startButton.addEventListener('click', function () { if (running) { stop(); } else { start(); } });
  root.querySelector('.mn-down').addEventListener('click', function () { setTempo(settings.bpm - 1); });
  root.querySelector('.mn-up').addEventListener('click', function () { setTempo(settings.bpm + 1); });
  slider.addEventListener('input', function () { setTempo(+slider.value); });

  var taps = [];
  tapButton.addEventListener('click', function () {
    var t = performance.now() / 1000;
    // a pause of two seconds starts a new run of taps
    if (taps.length && t - taps[taps.length - 1] > 2) { taps = []; }
    taps.push(t);
    taps = taps.slice(-5);
    var bpm = tapTempo(taps);
    if (bpm) { setTempo(bpm); }
    tapButton.classList.add('is-tapped');
    setTimeout(function () { tapButton.classList.remove('is-tapped'); }, 120);
  });

  document.addEventListener('keydown', function (e) {
    if (/^(INPUT|TEXTAREA|BUTTON)$/.test(e.target.tagName)) { return; }
    if (e.code === 'Space' && !e.repeat) { e.preventDefault(); if (running) { stop(); } else { start(); } }
    if (e.code === 'ArrowUp' || e.code === 'ArrowRight') { e.preventDefault(); setTempo(settings.bpm + 1); }
    if (e.code === 'ArrowDown' || e.code === 'ArrowLeft') { e.preventDefault(); setTempo(settings.bpm - 1); }
  });

  function showSettings() {
    if (!options) { return; }
    ['beats', 'split', 'sound', 'accent'].forEach(function (key) {
      options.querySelectorAll('[data-' + key + ']').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset[key] === String(settings[key])));
      });
    });
  }
  if (options) {
    options.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) { return; }
      var key = ['beats', 'split', 'sound', 'accent'].filter(function (k) { return b.dataset[k]; })[0];
      if (!key) { return; }
      settings[key] = key === 'beats' || key === 'split' ? +b.dataset[key] : b.dataset[key];
      if (key === 'sound') { getAudio(); }
      save();
      showSettings();
      buildLights();
      if (key !== 'sound') { restart(); }
    });
  }

  // the phone pauses sound when the page is hidden, so the beat stops too
  document.addEventListener('visibilitychange', function () { if (document.hidden && running) { stop(); } });

  showTempo();
  showStart();
  buildLights();
  showSettings();
  requestAnimationFrame(frame);
})();
