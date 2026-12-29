/* Beat to Note: clicks that speed up from one a second to ten thousand,
   turning from a beat you can count into a buzz and then a note.

   The clicks are written straight into short stretches of sound, 50
   milliseconds each, played back to back, so every click lands on its
   own time, between samples if need be, however fast they come. The
   speed changes smoothly within a stretch: going up or down, it doubles
   or halves at a steady pace, so the sweep from 1 to 10,000 a second
   takes the time set. Each click is one cycle of a sine wave, and gets
   quieter as they come faster, so the sound stays about as loud once the
   clicks run together. Once the clicks come faster than a click lasts,
   each click is made shorter, one cycle as long as the gap between
   clicks, so they never overlap: the sound is then a pure tone at the
   speed of the clicks. */
(function () {
  'use strict';

  var STORE = 'beat-to-note-3';   // 3: up to 10,000, Soft click first
  var MIN = 1, MAX = 10000;
  var CHUNK = 0.05, AHEAD = 0.15, EVERY = 25;
  var SWEEP_S = { 20: 20, 40: 40, 60: 60 };
  var NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

  /* The nearest note to a frequency, with its octave. */
  function noteOf(hz) {
    var m = Math.round(69 + 12 * Math.log(hz / 440) / Math.LN2);
    var name = NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
    return m === 60 ? 'middle C' : name;
  }

  /* What the ear makes of so many clicks a second. */
  function verdict(rate) {
    if (rate < 12) { return 'Separate clicks: you can count them.'; }
    if (rate < 30) { return 'Too fast to count: the clicks are blurring into a buzz.'; }
    if (rate > 4300) { return 'A very high note, above the top of a piano, close to ' + noteOf(rate) + '.'; }
    return 'A note, close to ' + noteOf(rate) + '.';
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { noteOf: noteOf, verdict: verdict };
  }
  if (typeof document === 'undefined') { return; }

  var root = document.getElementById('bn-tool');
  if (!root) { return; }
  var options = document.getElementById('bn-options');
  var canvas = root.querySelector('canvas');
  var playButton = root.querySelector('.bn-play');
  var slider = root.querySelector('.bn-rate');
  var rateText = root.querySelector('.bn-number');
  var unitText = root.querySelector('.bn-unit');
  var verdictText = root.querySelector('.bn-verdict');

  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { saved = {}; }
  var settings = {
    sweep: SWEEP_S[saved.sweep] ? String(saved.sweep) : '20',
    sound: saved.sound === 'click' ? 'click' : 'soft'
  };
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch (e) { /* private mode */ }
  }

  var mode = 'up';        // up, down or hold
  var rate = MIN;         // clicks a second, at the end of what is booked
  var shownRate = MIN;

  /* ---------- Sound ---------- */

  var audio = null;
  function getAudio() {
    var ctx = window.PhoneAudio && window.PhoneAudio.context();
    if (!ctx) { return null; }
    if (!audio || audio.ctx !== ctx) {
      var master = ctx.createGain();
      master.gain.value = 0.8;
      master.connect(ctx.destination);
      audio = { ctx: ctx, out: master, shapes: {} };
    }
    return audio;
  }

  /* One click is a single cycle of a sine wave, short and bright for
     Click, longer and duller for Soft: this is the cycle's frequency. */
  function clickHz() { return settings.sound === 'soft' ? 900 : 2500; }

  var running = false, timer = null, nextTime = 0, phase = 0, carry = null;
  var clicks = [];        // times of the clicks booked, for the picture
  var rates = [];         // {t, rate} at the start of each stretch

  function makeStretch(a, start) {
    var sr = a.ctx.sampleRate, n = Math.round(sr * CHUNK), base = clickHz();
    var data = new Float32Array(n + Math.ceil(sr / base) + 2);
    if (carry) { data.set(carry.subarray(0, Math.min(carry.length, data.length))); }
    var step = Math.pow(MAX / MIN, 1 / (SWEEP_S[settings.sweep] * sr));
    for (var i = 0; i < n; i++) {
      if (mode === 'up') { rate = Math.min(MAX, rate * step); }
      if (mode === 'down') { rate = Math.max(MIN, rate / step); }
      phase += rate / sr;
      if (phase >= 1) {
        phase -= 1;
        // the click began this far before sample i, in samples
        var early = phase * sr / rate;
        // never longer than the gap to the next click, nor too short to make
        var hz = Math.min(Math.max(base, rate), 0.45 * sr);
        // as loud on average however fast, and however short the click
        var loud = 0.55 * Math.min(1, Math.sqrt(25 / rate)) * Math.sqrt(hz / base);
        var len = sr / hz;
        for (var k = 0; k + early < len && i + k < data.length; k++) {
          data[i + k] += loud * Math.sin(2 * Math.PI * (k + early) / len);
        }
        clicks.push(start + (i - early) / sr);
      }
    }
    var buf = a.ctx.createBuffer(1, n, sr);
    buf.getChannelData(0).set(data.subarray(0, n));
    carry = data.slice(n);
    return buf;
  }

  function book() {
    if (!audio || !running) { return; }
    var now = audio.ctx.currentTime;
    while (nextTime < now + AHEAD) {
      rates.push({ t: nextTime, rate: rate });
      var src = audio.ctx.createBufferSource();
      src.buffer = makeStretch(audio, nextTime);
      src.connect(audio.out);
      src.start(nextTime);
      nextTime += src.buffer.length / audio.ctx.sampleRate;
    }
    while (clicks.length && clicks[0] < now - 1.2) { clicks.shift(); }
    while (rates.length > 2 && rates[1].t < now) { rates.shift(); }
  }

  function start() {
    var a = getAudio();
    if (!a) { return; }
    var go = function () {
      if (running) { return; }
      // a sweep that has nowhere left to go starts again from the other end
      if (mode === 'up' && rate >= MAX * 0.99) { rate = MIN; }
      if (mode === 'down' && rate <= MIN * 1.01) { rate = MAX; }
      running = true;
      phase = 0.999;
      carry = null;
      clicks = [];
      rates = [];
      nextTime = a.ctx.currentTime + 0.06;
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
    rate = shownRate;
    showPlay();
  }

  /* ---------- The picture ---------- */

  var cx = canvas.getContext('2d');
  var W = 0, H = 0;
  function size() {
    var ratio = window.devicePixelRatio || 1;
    W = canvas.clientWidth;
    H = 86;
    canvas.style.height = H + 'px';
    canvas.width = Math.round(W * ratio);
    canvas.height = Math.round(H * ratio);
    cx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  /* One strip of clicks: the last span seconds, the newest at the right. */
  function strip(y, h, span, now, label) {
    var left = 10, right = W - 10;
    cx.fillStyle = Shade('#ffffff', '#282b33');
    cx.fillRect(left, y, right - left, h);
    cx.strokeStyle = Shade('#b9dcd6', '#2f4f4a');
    cx.lineWidth = 1;
    cx.strokeRect(left + 0.5, y + 0.5, right - left - 1, h - 1);
    cx.strokeStyle = Shade('#11695e', '#5fd0bf');
    cx.lineWidth = 1.5;
    cx.beginPath();
    if (now !== null) {
      for (var i = clicks.length - 1; i >= 0; i--) {
        var t = clicks[i];
        if (t > now) { continue; }
        if (t < now - span) { break; }
        var x = right - (right - left) * (now - t) / span;
        cx.moveTo(x, y + 4);
        cx.lineTo(x, y + h - 4);
      }
    }
    cx.stroke();
    cx.fillStyle = Shade('#3d5f5a', '#b0d0ca');
    cx.font = '600 12px system-ui, sans-serif';
    cx.textAlign = 'left';
    cx.textBaseline = 'bottom';
    cx.fillText(label, left, y - 4);
  }

  var lastNow = null;
  function draw() {
    if (!W) { return; }
    cx.clearRect(0, 0, W, H);
    strip(22, 56, 1, lastNow, 'The last second: each line is a click');
  }

  function showRate(r) {
    rateText.textContent = r < 10 ? r.toFixed(1) : String(Math.round(r)).replace(/\B(?=(\d{3})+$)/g, ',');
    unitText.textContent = r >= 30 ? 'clicks a second, or hertz' : 'clicks a second';
    verdictText.textContent = verdict(r);
    slider.value = String(Math.log(r) / Math.LN10);
  }

  function frame() {
    if (running && audio) {
      var now = audio.ctx.currentTime;
      lastNow = now;
      for (var i = rates.length - 1; i >= 0; i--) { if (rates[i].t <= now) { shownRate = rates[i].rate; break; } }
      showRate(shownRate);
      draw();
    }
    requestAnimationFrame(frame);
  }

  /* ---------- Controls ---------- */

  function showPlay() {
    playButton.textContent = running ? '■ Stop' : '▶ Play';
    playButton.setAttribute('aria-pressed', String(running));
  }
  function showMode() {
    root.querySelectorAll('[data-mode]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
    });
  }
  function showSettings() {
    if (!options) { return; }
    ['sweep', 'sound'].forEach(function (key) {
      options.querySelectorAll('[data-' + key + ']').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset[key] === settings[key]));
      });
    });
  }

  playButton.addEventListener('click', function () { if (running) { stop(); } else { start(); } });
  root.addEventListener('click', function (e) {
    var b = e.target.closest('[data-mode]');
    if (!b) { return; }
    mode = b.dataset.mode;
    showMode();
    if (!running) { start(); }
  });
  slider.addEventListener('input', function () {
    rate = Math.pow(10, +slider.value);
    shownRate = rate;
    mode = 'hold';
    showMode();
    if (!running) { showRate(rate); }
  });
  if (options) {
    options.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) { return; }
      var key = ['sweep', 'sound'].filter(function (k) { return b.dataset[k]; })[0];
      if (!key) { return; }
      settings[key] = b.dataset[key];
      save();
      showSettings();
    });
  }

  document.addEventListener('keydown', function (e) {
    if (/^(INPUT|TEXTAREA|BUTTON)$/.test(e.target.tagName)) { return; }
    if (e.code === 'Space' && !e.repeat) { e.preventDefault(); if (running) { stop(); } else { start(); } }
  });

  // the phone pauses sound when the page is hidden, so the clicks stop too
  document.addEventListener('visibilitychange', function () { if (document.hidden) { stop(); } });
  window.addEventListener('resize', function () { size(); draw(); });

  size();
  showPlay();
  showMode();
  showSettings();
  showRate(rate);
  draw();
  requestAnimationFrame(frame);
})();
