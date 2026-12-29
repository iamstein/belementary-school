/* Shepard Tone: a sound that seems to climb, or fall, forever.

   Eight sine tones sound at once, each an octave above the last, from C1
   to C8. They all move together, a half step at a time or in a smooth
   glide. Their loudness follows a hill: the middle ones are loud and the
   ones at the top and bottom fade to nothing. When the top tone has
   climbed out of hearing it drops to the bottom, where it is also too
   quiet to hear, so the ear never catches the jump.

   The same pitch class is in every layer, so a note's name goes round a
   clock of twelve while its height stays the same on average.

   Each step, or each 30 milliseconds of a glide, is put on the sound
   engine's own clock a little ahead of time, as the metronome does. */
(function () {
  'use strict';

  var STORE = 'shepard-tone-1';
  var LAYERS = 8, BASE = 32.703;            // C1; layer i is BASE * 2^(i + pos/12)
  var LEVEL = 0.075;                        // gain for a layer at full loudness
  var AHEAD = 0.12, EVERY = 25, CHUNK = 0.03;
  var STEP_S = [1.0, 0.8, 0.62, 0.5, 0.4, 0.32, 0.25, 0.2, 0.15];   // seconds per half step
  var OCTAVE_S = [40, 30, 22, 16, 12, 9, 7, 5.5, 4];               // seconds per octave of glide
  var NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  var COLORS = ['#e0352b', '#e8622a', '#f08c25', '#f5b51f', '#f2d91c', '#8cc63f',
                '#3fae5a', '#1fa39a', '#2b7fc4', '#6c4fb5', '#a24bb0', '#e0679f'];

  function mod(a, n) { return ((a % n) + n) % n; }

  /* How loud a layer is at height x (0 at C1, 8 at C9), for each way of
     hearing it: the trick's smooth hill, four equal layers with no fading,
     or one layer alone, climbing one octave and jumping back. The hill's
     eight layers always add up to 4, as do the four equal ones. */
  function weight(x, trick) {
    if (trick === 'one') { return x >= 3 && x < 4 ? 2.5 : 0; }
    if (trick === 'flat') { return x >= 2 && x < 6 ? 1 : 0; }
    return 0.5 - 0.5 * Math.cos(2 * Math.PI * x / LAYERS);
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { weight: weight, LAYERS: LAYERS };
  }
  if (typeof document === 'undefined') { return; }

  var root = document.getElementById('sh-tool');
  if (!root) { return; }
  var options = document.getElementById('sh-options');
  var canvas = root.querySelector('canvas');
  var playButton = root.querySelector('.sh-play');
  var slider = root.querySelector('.sh-speed');

  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { saved = {}; }
  var settings = {
    dir: saved.dir === 'down' ? 'down' : 'up',
    move: saved.move === 'glide' ? 'glide' : 'steps',
    trick: { on: 1, flat: 1, one: 1 }[saved.trick] ? saved.trick : 'on',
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
      master.gain.value = 1;
      master.connect(comp);
      comp.connect(ctx.destination);
      audio = { ctx: ctx, out: master };
    }
    return audio;
  }

  var running = false, timer = null, voices = null;
  var pos = 0;            // half steps from C, not wrapped, at bookTime
  var bookTime = 0;
  var trail = [];         // {t, pos} booked, for the picture
  var shown = 0;          // the position the picture shows

  function sign() { return settings.dir === 'up' ? 1 : -1; }

  function heightOf(i, p) { return mod(i + p / 12, LAYERS); }

  function playStep(t, len) {
    voices.forEach(function (v, i) {
      var x = heightOf(i, pos), g = LEVEL * weight(x, settings.trick);
      v.osc.frequency.setValueAtTime(BASE * Math.pow(2, x), t);
      v.gain.gain.setValueAtTime(0, t);
      v.gain.gain.linearRampToValueAtTime(g, t + 0.015);
      v.gain.gain.setValueAtTime(g, t + len * 0.82);
      v.gain.gain.linearRampToValueAtTime(0, t + len * 0.97);
      v.x = x;
    });
  }

  function glideTo(t) {
    voices.forEach(function (v, i) {
      var x = heightOf(i, pos), g = LEVEL * weight(x, settings.trick), f = BASE * Math.pow(2, x);
      if (Math.abs(x - v.x) > LAYERS / 2) {
        // this layer has wrapped round, top to bottom or bottom to top
        v.osc.frequency.setValueAtTime(f, t);
        v.gain.gain.setValueAtTime(g, t);
      } else {
        v.osc.frequency.exponentialRampToValueAtTime(f, t);
        v.gain.gain.linearRampToValueAtTime(g, t);
      }
      v.x = x;
    });
  }

  function book() {
    if (!audio || !running) { return; }
    var now = audio.ctx.currentTime;
    while (bookTime < now + AHEAD) {
      if (settings.move === 'steps') {
        var len = STEP_S[settings.speed - 1];
        playStep(bookTime, len);
        trail.push({ t: bookTime, pos: pos });
        pos += sign();
        bookTime += len;
      } else {
        var next = bookTime + CHUNK;
        pos += sign() * 12 * CHUNK / OCTAVE_S[settings.speed - 1];
        glideTo(next);
        trail.push({ t: next, pos: pos });
        bookTime = next;
      }
    }
    while (trail.length > 2 && trail[1].t < now - 0.5) { trail.shift(); }
  }

  function start() {
    var a = getAudio();
    if (!a) { return; }
    var go = function () {
      if (running) { return; }
      var t0 = a.ctx.currentTime + 0.05;
      pos = settings.move === 'steps' ? Math.round(shown) : shown;
      voices = [];
      for (var i = 0; i < LAYERS; i++) {
        var osc = a.ctx.createOscillator(), g = a.ctx.createGain();
        var x = heightOf(i, pos);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(BASE * Math.pow(2, x), t0);
        g.gain.setValueAtTime(0, t0);
        osc.connect(g);
        g.connect(a.out);
        osc.start(t0);
        voices.push({ osc: osc, gain: g, x: x });
      }
      trail = [{ t: t0, pos: pos }];
      bookTime = t0;
      running = true;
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
    if (audio && voices) {
      var now = audio.ctx.currentTime;
      voices.forEach(function (v) {
        try {
          v.gain.gain.cancelScheduledValues(now);
          v.gain.gain.setValueAtTime(v.gain.gain.value, now);
          v.gain.gain.linearRampToValueAtTime(0, now + 0.08);
          v.osc.stop(now + 0.1);
        } catch (e) { /* already stopped */ }
      });
    }
    voices = null;
    if (settings.move === 'steps') { shown = Math.round(shown); }
    showPlay();
    draw();
  }

  /* A change of how it moves starts again from where it is, so a glide's
     ramps and a step's envelopes never overlap. */
  function restart() {
    if (!running) { return; }
    stop();
    start();
  }

  /* ---------- The picture ---------- */

  var cx = canvas.getContext('2d');
  var W = 0, H = 0;
  function size() {
    var ratio = window.devicePixelRatio || 1;
    W = canvas.clientWidth;
    H = Math.round(Math.min(320, Math.max(260, W * 0.55)));
    canvas.style.height = H + 'px';
    canvas.width = Math.round(W * ratio);
    canvas.height = Math.round(H * ratio);
    cx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  /* Where the sound is now, from the steps and glides already booked. */
  function positionNow() {
    if (!running || !audio || !trail.length) { return shown; }
    var now = audio.ctx.currentTime;
    if (now <= trail[0].t) { return trail[0].pos; }
    for (var i = trail.length - 1; i >= 0; i--) {
      if (trail[i].t <= now) {
        if (settings.move === 'steps' || i === trail.length - 1) { return trail[i].pos; }
        var a = trail[i], b = trail[i + 1];
        return a.pos + (b.pos - a.pos) * (now - a.t) / (b.t - a.t);
      }
    }
    return trail[0].pos;
  }

  function drawClock(x0, w, p) {
    var r = Math.min(w * 0.4, H * 0.36), cxm = x0 + w / 2, cym = H / 2 - 4;
    cx.lineWidth = 2;
    cx.strokeStyle = Shade('#d6d0e6', '#4a4456');
    cx.beginPath();
    cx.arc(cxm, cym, r, 0, 2 * Math.PI);
    cx.stroke();
    var near = mod(Math.round(p), 12);
    for (var k = 0; k < 12; k++) {
      var ang = -Math.PI / 2 + k * Math.PI / 6;
      var px = cxm + r * Math.cos(ang), py = cym + r * Math.sin(ang);
      var big = k === near;
      cx.beginPath();
      cx.arc(px, py, big ? 15 : 11, 0, 2 * Math.PI);
      cx.fillStyle = COLORS[k];
      cx.globalAlpha = big ? 1 : 0.55;
      cx.fill();
      cx.globalAlpha = 1;
      if (big) { cx.lineWidth = 3; cx.strokeStyle = Shade('#2a1a40', '#ffffff'); cx.stroke(); }
      cx.fillStyle = k === 4 || k === 3 || k === 5 ? '#2a1a40' : '#fff';
      cx.font = (big ? '700 13px' : '600 11px') + ' system-ui, sans-serif';
      cx.textAlign = 'center';
      cx.textBaseline = 'middle';
      cx.fillText(NAMES[k], px, py + 0.5);
    }
    // the hand points to the sound's note, between notes in a glide
    var a = -Math.PI / 2 + mod(p, 12) * Math.PI / 6;
    cx.strokeStyle = Shade('#2a1a40', '#e6d9fe');
    cx.lineWidth = 3;
    cx.lineCap = 'round';
    cx.beginPath();
    cx.moveTo(cxm, cym);
    cx.lineTo(cxm + (r - 20) * Math.cos(a), cym + (r - 20) * Math.sin(a));
    cx.stroke();
    // the count of steps taken, in the middle over the hand's end
    var steps = Math.round(p);
    cx.beginPath();
    cx.arc(cxm, cym, Math.min(27, r * 0.36), 0, 2 * Math.PI);
    cx.fillStyle = Shade('#fff', '#282b33');
    cx.fill();
    cx.lineWidth = 2;
    cx.strokeStyle = Shade('#d6d0e6', '#4a4456');
    cx.stroke();
    cx.fillStyle = Shade('#2a1a40', '#e6d9fe');
    cx.font = '800 ' + (r < 75 ? 17 : 20) + 'px system-ui, sans-serif';
    cx.fillText(String(Math.abs(steps)), cxm, cym - 5);
    cx.font = '600 ' + (r < 75 ? 9 : 10) + 'px system-ui, sans-serif';
    cx.fillStyle = Shade('#6b5a82', '#cabbe1');
    cx.fillText(steps < 0 ? 'down' : 'up', cxm, cym + 11);
    cx.font = '600 12px system-ui, sans-serif';
    cx.fillText('Which note', cxm, H - 10);
  }

  function drawLayers(x0, w, p) {
    var top = 14, bottom = H - 26, span = bottom - top;
    var axis = x0 + 30, barMax = w - 82;
    var yOf = function (x) { return bottom - span * x / LAYERS; };
    // the loudness hill, lying on its side
    cx.beginPath();
    cx.moveTo(axis, yOf(0));
    for (var s = 0; s <= 64; s++) {
      var xs = LAYERS * s / 64;
      cx.lineTo(axis + barMax * weight(xs, settings.trick) / (settings.trick === 'one' ? 2.5 : 1), yOf(xs));
    }
    cx.lineTo(axis, yOf(LAYERS));
    cx.closePath();
    cx.fillStyle = Shade('#efe9f8', '#3a3450');
    cx.fill();
    cx.strokeStyle = Shade('#2a1a40', '#e6d9fe');
    cx.lineWidth = 1.5;
    cx.beginPath();
    cx.moveTo(axis, top - 4);
    cx.lineTo(axis, bottom + 4);
    cx.stroke();
    cx.fillStyle = Shade('#6b5a82', '#cabbe1');
    cx.font = '600 11px system-ui, sans-serif';
    cx.textAlign = 'left';
    cx.textBaseline = 'middle';
    // the axis: frequency, low at the bottom and high at the top
    cx.textAlign = 'center';
    cx.fillText('high', x0 + 14, top);
    cx.fillText('low', x0 + 14, bottom);
    cx.save();
    cx.translate(x0 + 14, (top + bottom) / 2);
    cx.rotate(-Math.PI / 2);
    cx.font = '700 12px system-ui, sans-serif';
    cx.fillText('Frequency', 0, 0);
    cx.restore();
    var pc = mod(Math.round(p), 12);
    for (var i = 0; i < LAYERS; i++) {
      var x = heightOf(i, p), y = yOf(x);
      var loud = weight(x, settings.trick) / (settings.trick === 'one' ? 2.5 : 1);
      var len = Math.max(3, barMax * loud);
      cx.fillStyle = loud > 0.01 ? COLORS[pc] : Shade('#cfc6dc', '#4b4456');
      cx.globalAlpha = 0.35 + 0.65 * loud;
      cx.fillRect(axis, y - 4, len, 8);
      cx.globalAlpha = 1;
      cx.fillStyle = loud > 0.15 ? Shade('#2a1a40', '#e6d9fe') : Shade('#a99cbb', '#7d758e');
      cx.font = '600 11px system-ui, sans-serif';
      cx.textAlign = 'left';
      cx.fillText(NAMES[pc] + (Math.floor(x + 0.5 / 12) + 1), axis + len + 5, y);
    }
    cx.textAlign = 'center';
    cx.fillStyle = Shade('#6b5a82', '#cabbe1');
    cx.font = '600 12px system-ui, sans-serif';
    cx.fillText('Loudness →', axis + barMax / 2, H - 10);
  }

  function draw() {
    if (!W) { return; }
    cx.clearRect(0, 0, W, H);
    var half = W / 2;
    drawClock(0, half, shown);
    drawLayers(half, half, shown);
  }

  function frame() {
    if (running) { shown = positionNow(); draw(); }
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
      ['dir', 'move', 'trick'].forEach(function (key) {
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
    var key = ['dir', 'move', 'trick'].filter(function (k) { return b.dataset[k]; })[0];
    if (!key) { return; }
    var changed = settings[key] !== b.dataset[key];
    settings[key] = b.dataset[key];
    save();
    showSettings();
    if (key === 'move' && changed) { restart(); }
    if (!running) { draw(); }
    if (key === 'dir' && !running) { start(); }
  }
  root.addEventListener('click', choose);
  if (options) { options.addEventListener('click', choose); }

  document.addEventListener('keydown', function (e) {
    if (/^(INPUT|TEXTAREA|BUTTON)$/.test(e.target.tagName)) { return; }
    if (e.code === 'Space' && !e.repeat) { e.preventDefault(); if (running) { stop(); } else { start(); } }
  });

  // the phone pauses sound when the page is hidden, so the tone stops too
  document.addEventListener('visibilitychange', function () { if (document.hidden) { stop(); } });
  window.addEventListener('resize', function () { size(); draw(); });

  size();
  showPlay();
  showSettings();
  draw();
  requestAnimationFrame(frame);
})();
