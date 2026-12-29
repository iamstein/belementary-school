/* Risset Rhythm: a beat that seems to speed up, or slow down, forever.

   Four beats play at once, each twice as fast as the one below it. They
   all speed up together, doubling in speed over one round. Their loudness
   follows a hill, as the octaves of the Shepard tone do: the middle beats
   are loud, the slowest fades in and the fastest fades out. When the round
   ends every beat is twice as fast as it started, which is just where the
   beat above it started, so the sound is back where it began and goes on.

   The beats share one grid: the fastest beat's hits, numbered n. A hit
   belongs to beat k (0 the slowest) when n is a multiple of 2^(3-k), and
   is as loud as the beats it belongs to put together. At the end of a
   round the grid is renumbered, the old fastest beat being silent by then.
   Hits are put on the sound engine's clock a little ahead, as the
   metronome does. */
(function () {
  'use strict';

  var STORE = 'risset-rhythm-1';
  var BEATS = 4;
  var SLOWEST = 0.5;                       // hits a second of the slowest beat at the round's start
  var AHEAD = 0.12, EVERY = 25;
  var ROUND_S = [30, 24, 19, 15, 12, 10, 8, 6.5, 5];   // seconds for the beats to double in speed
  var WINDOW = 3;                          // seconds of past hits in the picture

  /* How loud a beat is at height x (0 for the slowest place, 4 past the
     fastest): the trick's hill, two equal beats with no fading, or one
     beat alone, which doubles its speed and then drops back. */
  function weight(x, trick) {
    if (trick === 'one') { return x >= 1 && x < 2 ? 1 : 0; }
    if (trick === 'flat') { return x >= 1 && x < 3 ? 0.6 : 0; }
    return 0.5 - 0.5 * Math.cos(2 * Math.PI * x / BEATS);
  }

  /* The beats a hit of the shared grid belongs to. */
  function beatsOf(n) {
    var out = [];
    for (var k = 0; k < BEATS; k++) { if (n % Math.pow(2, BEATS - 1 - k) === 0) { out.push(k); } }
    return out;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { weight: weight, beatsOf: beatsOf };
  }
  if (typeof document === 'undefined') { return; }

  var root = document.getElementById('rr-tool');
  if (!root) { return; }
  var options = document.getElementById('rr-options');
  var canvas = root.querySelector('canvas');
  var playButton = root.querySelector('.rr-play');
  var slider = root.querySelector('.rr-speed');

  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { saved = {}; }
  var settings = {
    dir: saved.dir === 'slower' ? 'slower' : 'faster',
    trick: { on: 1, flat: 1, one: 1 }[saved.trick] ? saved.trick : 'on',
    sound: { drum: 1, woodblock: 1, click: 1 }[saved.sound] ? saved.sound : 'drum',
    speed: Math.max(1, Math.min(9, Math.round(+saved.speed) || 5))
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

  function click(a, time, vol) {
    var osc = a.ctx.createOscillator(), g = a.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1180, time);
    osc.frequency.exponentialRampToValueAtTime(950, time + 0.04);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), time + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.06);
    osc.connect(g);
    g.connect(a.out);
    osc.start(time);
    osc.stop(time + 0.08);
  }

  function hit(a, time, loud) {
    if (loud < 0.01) { return; }
    var buf = a.hits[settings.sound];
    if (settings.sound === 'click' || !buf || buf === 'loading') { click(a, time, 0.28 * loud); return; }
    var src = a.ctx.createBufferSource(), g = a.ctx.createGain();
    src.buffer = buf;
    g.gain.value = LOUD[settings.sound] * 0.55 * loud;
    src.connect(g);
    g.connect(a.out);
    src.start(time);
    src.stop(time + 1);
  }

  /* ---------- The beats ---------- */

  var running = false, timer = null;
  var n = 0, next = 0, phase = 0;   // the next hit's number, time and place in the round
  var booked = [];                  // {t, n, p} for the picture
  var shownPhase = 0, lastNow = null;

  function loudness(hitN, p) {
    return beatsOf(hitN).reduce(function (sum, k) { return sum + weight(k + p, settings.trick); }, 0);
  }

  function book() {
    if (!audio || !running) { return; }
    var now = audio.ctx.currentTime, round = ROUND_S[settings.speed - 1];
    var sign = settings.dir === 'faster' ? 1 : -1;
    while (next < now + AHEAD) {
      hit(audio, next, loudness(n, phase));
      booked.push({ t: next, n: n, p: phase });
      var gap = 1 / (SLOWEST * Math.pow(2, BEATS - 1 + phase));
      next += gap;
      phase += sign * gap / round;
      n += 1;
      if (sign > 0 && phase >= 1 && n % 2 === 0) { n /= 2; phase -= 1; }
      if (sign < 0 && phase < 0) { n *= 2; phase += 1; }
    }
    while (booked.length && booked[0].t < now - WINDOW - 0.5) { booked.shift(); }
  }

  function start() {
    var a = getAudio();
    if (!a) { return; }
    var go = function () {
      if (running) { return; }
      running = true;
      n = 0;
      phase = shownPhase;
      booked = [];
      next = a.ctx.currentTime + 0.06;
      book();
      timer = setInterval(book, EVERY);
      showPlay();
    };
    if (a.ctx.state === 'running') { go(); return; }
    var resumed = a.ctx.resume();
    if (resumed && resumed.then) { resumed.then(go, go); } else { go(); }
  }

  function stop() {
    if (!running) { return; }
    running = false;
    clearInterval(timer);
    timer = null;
    showPlay();
  }

  /* ---------- The picture ---------- */

  var cx = canvas.getContext('2d');
  var W = 0, H = 0;
  function size() {
    var ratio = window.devicePixelRatio || 1;
    W = canvas.clientWidth;
    H = Math.round(Math.min(300, Math.max(230, W * 0.45)));
    canvas.style.height = H + 'px';
    canvas.width = Math.round(W * ratio);
    canvas.height = Math.round(H * ratio);
    cx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  var COLORS = ['#e0352b', '#f08c25', '#3fae5a', '#2b7fc4', '#6c4fb5'];

  function draw() {
    if (!W) { return; }
    cx.clearRect(0, 0, W, H);
    var top = 16, bottom = H - 26, left = 30, right = W - 16;
    var yOf = function (x) { return bottom - (bottom - top) * x / BEATS; };
    var now = audio && running ? audio.ctx.currentTime : lastNow;
    // the loudness hill along the left
    cx.beginPath();
    cx.moveTo(left, yOf(0));
    for (var s = 0; s <= 48; s++) {
      var xs = BEATS * s / 48;
      cx.lineTo(left - 22 * weight(xs, settings.trick) / (settings.trick === 'flat' ? 0.6 : 1), yOf(xs));
    }
    cx.lineTo(left, yOf(BEATS));
    cx.closePath();
    cx.fillStyle = Shade('#ffe3c2', '#4a3520');
    cx.fill();
    cx.strokeStyle = Shade('#2a1a40', '#e6d9fe');
    cx.lineWidth = 1.5;
    cx.beginPath();
    cx.moveTo(left, top - 4);
    cx.lineTo(left, bottom + 4);
    cx.lineTo(right, bottom + 4);
    cx.stroke();
    cx.fillStyle = Shade('#6b5a82', '#cabbe1');
    cx.font = '600 12px system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText('slow', left - 12, bottom + 15);
    cx.fillText('fast', left - 12, top - 8);
    cx.fillText('← the last three seconds', (left + right) / 2, H - 9);
    if (now === null) { return; }
    // every hit of the last three seconds, once for each beat it belongs to,
    // at that beat's place on the hill
    booked.forEach(function (e) {
      if (e.t > now || e.t < now - WINDOW) { return; }
      var px = right - (right - left) * (now - e.t) / WINDOW;
      beatsOf(e.n).forEach(function (k) {
        var x = k + e.p, loud = weight(x, settings.trick) / (settings.trick === 'flat' ? 0.6 : 1);
        cx.globalAlpha = 0.15 + 0.85 * loud;
        cx.fillStyle = loud > 0.02 ? COLORS[Math.min(4, Math.floor(x))] : Shade('#cfc6dc', '#4b4456');
        cx.beginPath();
        cx.arc(px, yOf(x), 2.5 + 5 * loud, 0, 2 * Math.PI);
        cx.fill();
      });
    });
    cx.globalAlpha = 1;
  }

  function frame() {
    if (running) {
      var now = audio.ctx.currentTime;
      lastNow = now;
      for (var i = booked.length - 1; i >= 0; i--) { if (booked[i].t <= now) { shownPhase = booked[i].p; break; } }
      draw();
    }
    requestAnimationFrame(frame);
  }

  /* ---------- Controls ---------- */

  function showPlay() {
    playButton.textContent = running ? '■ Stop' : '▶ Play';
    playButton.setAttribute('aria-pressed', String(running));
  }
  function showSettings() {
    [root, options].forEach(function (box) {
      if (!box) { return; }
      ['dir', 'trick', 'sound'].forEach(function (key) {
        box.querySelectorAll('[data-' + key + ']').forEach(function (b) {
          b.setAttribute('aria-pressed', String(b.dataset[key] === settings[key]));
        });
      });
    });
    slider.value = String(settings.speed);
  }

  playButton.addEventListener('click', function () { if (running) { stop(); } else { start(); } });
  slider.addEventListener('input', function () { settings.speed = +slider.value; save(); });

  function choose(e) {
    var b = e.target.closest('button');
    if (!b) { return; }
    var key = ['dir', 'trick', 'sound'].filter(function (k) { return b.dataset[k]; })[0];
    if (!key) { return; }
    settings[key] = b.dataset[key];
    save();
    showSettings();
    if (key === 'sound') { getAudio(); }
    if (key === 'dir' && !running) { start(); }
    if (!running) { draw(); }
  }
  root.addEventListener('click', choose);
  if (options) { options.addEventListener('click', choose); }

  document.addEventListener('keydown', function (e) {
    if (/^(INPUT|TEXTAREA|BUTTON)$/.test(e.target.tagName)) { return; }
    if (e.code === 'Space' && !e.repeat) { e.preventDefault(); if (running) { stop(); } else { start(); } }
  });

  // the phone pauses sound when the page is hidden, so the beat stops too
  document.addEventListener('visibilitychange', function () { if (document.hidden) { stop(); } });
  window.addEventListener('resize', function () { size(); draw(); });

  size();
  showPlay();
  showSettings();
  draw();
  requestAnimationFrame(frame);
})();
