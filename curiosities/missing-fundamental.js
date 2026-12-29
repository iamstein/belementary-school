/* Missing Fundamental: take away a note's lowest harmonic and you still
   hear the note.

   A note is played as its first ten harmonics, each a sine tone, and any
   of them can be turned off while it plays. The picture shows how loud
   each harmonic is, and the wave they make together: that wave repeats as
   often as the first harmonic would, whether the first harmonic is there
   or not, and the ear hears the note it repeats at.

   "Take away one by one" turns off harmonics 1 to 5 in turn, two seconds
   apart, so the sound gets thinner while its note stays put. */
(function () {
  'use strict';

  var STORE = 'missing-fundamental-3';   // 2: middle C became the first note; 3: vibrato starts off
  var COUNT = 10;
  var NOTES = { c2: 36, c3: 48, c4: 60, c5: 72, c6: 84 };
  var WOBBLE_CENTS = 14;                  // how far the vibrato swings, the same for every harmonic
  var NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  var COLORS = ['#e0352b', '#e8622a', '#f08c25', '#f5b51f', '#f2d91c', '#8cc63f',
                '#3fae5a', '#1fa39a', '#2b7fc4', '#6c4fb5', '#a24bb0', '#e0679f'];
  var PRESETS = {
    all: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    no1: [2, 3, 4, 5, 6, 7, 8, 9, 10],
    no123: [4, 5, 6, 7, 8, 9, 10],
    only1: [1],
    none: []
  };

  function freqOf(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }

  /* How loud harmonic h is: falling as 1/h, like a plucked or bowed
     string, or all the same. */
  function amplitude(h, shape) { return shape === 'equal' ? 0.35 : 1 / h; }

  /* The nearest piano note to harmonic h of a note, with its octave. */
  function nearName(midi, h) {
    var m = Math.round(midi + 12 * Math.log(h) / Math.LN2);
    return { name: NAMES[m % 12] + (Math.floor(m / 12) - 1), pc: m % 12 };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { nearName: nearName, amplitude: amplitude };
  }
  if (typeof document === 'undefined') { return; }

  var root = document.getElementById('mf-tool');
  if (!root) { return; }
  var options = document.getElementById('mf-options');
  var canvas = root.querySelector('canvas');
  var playButton = root.querySelector('.mf-play');
  var peelButton = root.querySelector('.mf-peel');
  var status = root.querySelector('.mf-status');

  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { saved = {}; }
  var settings = {
    note: NOTES[saved.note] ? saved.note : 'c4',
    wobble: saved.wobble === 'on' ? 'on' : 'off',
    shape: saved.shape === 'equal' ? 'equal' : 'falling'
  };
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch (e) { /* private mode */ }
  }

  var on = [];
  for (var h = 1; h <= COUNT; h++) { on[h] = true; }

  /* ---------- Sound ---------- */

  var audio = null, voices = null, wobble = null, running = false;
  function getAudio() {
    var ctx = window.PhoneAudio && window.PhoneAudio.context();
    if (!ctx) { return null; }
    if (!audio || audio.ctx !== ctx) {
      var comp = ctx.createDynamicsCompressor();
      var master = ctx.createGain();
      master.gain.value = 0;
      master.connect(comp);
      comp.connect(ctx.destination);
      audio = { ctx: ctx, out: master };
      voices = null;
    }
    return audio;
  }

  function level(hh) { return on[hh] ? 0.07 * amplitude(hh, settings.shape) : 0; }

  /* Every harmonic's oscillator runs while the sound plays; turning one
     off only fades its loudness, so nothing clicks. */
  function tune() {
    if (!voices) { return; }
    var t = audio.ctx.currentTime, f = freqOf(NOTES[settings.note]);
    voices.forEach(function (v, i) {
      var hh = i + 1;
      v.osc.frequency.setTargetAtTime(f * hh, t, 0.01);
      v.gain.gain.setTargetAtTime(level(hh), t, 0.03);
    });
    if (wobble) { wobble.depth.gain.setTargetAtTime(settings.wobble === 'on' ? WOBBLE_CENTS : 0, t, 0.05); }
  }

  function start() {
    var a = getAudio();
    if (!a) { return; }
    var go = function () {
      if (running) { return; }
      var t = a.ctx.currentTime, f = freqOf(NOTES[settings.note]);
      // one slow wobble moves every harmonic's pitch together, by the same
      // share, so the ear hears them as one note
      var lfo = a.ctx.createOscillator(), depth = a.ctx.createGain();
      lfo.frequency.value = 5.2;
      depth.gain.value = settings.wobble === 'on' ? WOBBLE_CENTS : 0;
      lfo.connect(depth);
      lfo.start(t);
      wobble = { lfo: lfo, depth: depth };
      voices = [];
      for (var hh = 1; hh <= COUNT; hh++) {
        var osc = a.ctx.createOscillator(), g = a.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = f * hh;
        g.gain.value = level(hh);
        depth.connect(osc.detune);
        osc.connect(g);
        g.connect(a.out);
        osc.start(t);
        voices.push({ osc: osc, gain: g });
      }
      a.out.gain.cancelScheduledValues(t);
      a.out.gain.setValueAtTime(0, t);
      a.out.gain.linearRampToValueAtTime(1, t + 0.08);
      running = true;
      showPlay();
    };
    if (a.ctx.state === 'running') { go(); return; }
    var resumed = a.ctx.resume();
    if (resumed && resumed.then) { resumed.then(go, go); } else { go(); }
  }

  function stop() {
    stopPeel();
    if (!running) { return; }
    running = false;
    var t = audio.ctx.currentTime, old = voices;
    audio.out.gain.cancelScheduledValues(t);
    audio.out.gain.setValueAtTime(audio.out.gain.value, t);
    audio.out.gain.linearRampToValueAtTime(0, t + 0.08);
    old.forEach(function (v) { try { v.osc.stop(t + 0.1); } catch (e) { /* stopped */ } });
    try { wobble.lfo.stop(t + 0.1); } catch (e) { /* stopped */ }
    wobble = null;
    voices = null;
    showPlay();
  }

  /* ---------- Take away one by one ---------- */

  var peelTimer = null, peelStep = 0;
  function stopPeel() {
    clearInterval(peelTimer);
    peelTimer = null;
    peelButton.setAttribute('aria-pressed', 'false');
    peelButton.textContent = 'Take away one by one';
  }
  function peel() {
    stopPeel();
    for (var hh = 1; hh <= COUNT; hh++) { on[hh] = true; }
    changed();
    if (!running) { start(); }
    peelStep = 0;
    peelButton.setAttribute('aria-pressed', 'true');
    peelButton.textContent = 'Taking away…';
    peelTimer = setInterval(function () {
      peelStep++;
      on[peelStep] = false;
      changed();
      if (peelStep >= 5) { stopPeel(); }
    }, 2000);
  }

  /* ---------- The picture ---------- */

  var cx = canvas.getContext('2d');
  var W = 0, H = 0;
  function size() {
    var ratio = window.devicePixelRatio || 1;
    W = canvas.clientWidth;
    H = Math.round(Math.min(380, Math.max(320, W * 0.58)));
    canvas.style.height = H + 'px';
    canvas.width = Math.round(W * ratio);
    canvas.height = Math.round(H * ratio);
    cx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  var bars = [];   // where each harmonic's bar is, for taps
  function draw() {
    if (!W) { return; }
    cx.clearRect(0, 0, W, H);
    var midi = NOTES[settings.note];
    // the harmonics, as bars
    var left = 8, right = W - 8, top = 22, base = Math.round(H * 0.5);
    var slot = (right - left) / COUNT, bw = Math.min(34, slot * 0.66);
    var tallest = amplitude(1, settings.shape);
    bars = [];
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    for (var hh = 1; hh <= COUNT; hh++) {
      var mid = left + slot * (hh - 0.5), near = nearName(midi, hh);
      var tall = (base - top - 4) * amplitude(hh, settings.shape) / tallest;
      bars.push({ h: hh, x0: mid - slot / 2, x1: mid + slot / 2 });
      cx.fillStyle = COLORS[near.pc];
      cx.strokeStyle = COLORS[near.pc];
      cx.lineWidth = 2;
      if (on[hh]) {
        cx.fillRect(mid - bw / 2, base - tall, bw, tall);
      } else {
        cx.setLineDash([4, 3]);
        cx.strokeRect(mid - bw / 2 + 1, base - tall + 1, bw - 2, tall - 2);
        cx.setLineDash([]);
      }
      cx.fillStyle = on[hh] ? Shade('#2a1a40', '#e6d9fe') : Shade('#a99cbb', '#6f6780');
      cx.font = '800 14px system-ui, sans-serif';
      cx.fillText(String(hh), mid, base + 12);
      cx.font = '600 ' + (slot < 34 ? 9 : 11) + 'px system-ui, sans-serif';
      cx.fillText(near.name, mid, base + 27);
    }
    cx.fillStyle = Shade('#6b5a82', '#cabbe1');
    cx.font = '600 12px system-ui, sans-serif';
    cx.fillText('Harmonics: tap one to turn it on or off', W / 2, 10);

    // the wave they make, three repeats of the first harmonic long
    var wTop = base + 62, wBot = H - 8, wMid = (wTop + wBot) / 2, amp = (wBot - wTop) / 2 - 2;
    var pts = [], most = 0, x, s, k;
    for (x = 0; x <= right - left; x += 1) {
      var ph = 3 * 2 * Math.PI * x / (right - left);
      s = 0;
      for (k = 1; k <= COUNT; k++) { if (on[k]) { s += amplitude(k, settings.shape) * Math.sin(k * ph); } }
      pts.push(s);
      most = Math.max(most, Math.abs(s));
    }
    // a line at each repeat
    cx.strokeStyle = Shade('#d6cbe6', '#4c4359');
    cx.lineWidth = 1;
    for (k = 0; k <= 3; k++) {
      var rx = left + (right - left) * k / 3;
      cx.beginPath();
      cx.moveTo(rx, wTop);
      cx.lineTo(rx, wBot);
      cx.stroke();
    }
    cx.strokeStyle = Shade('#2a1a40', '#e6d9fe');
    cx.lineWidth = 2;
    cx.beginPath();
    pts.forEach(function (v, i) {
      var py = wMid - (most ? v / most : 0) * amp;
      if (i === 0) { cx.moveTo(left + i, py); } else { cx.lineTo(left + i, py); }
    });
    cx.stroke();
    cx.fillStyle = Shade('#6b5a82', '#cabbe1');
    cx.font = '600 12px system-ui, sans-serif';
    cx.fillText('The wave they make: it repeats at each grey line', W / 2, wTop - 12);
  }

  canvas.addEventListener('pointerdown', function (e) {
    var box = canvas.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
    if (y > H * 0.5 + 34) { return; }
    bars.forEach(function (b) {
      if (x >= b.x0 && x < b.x1) {
        stopPeel();
        on[b.h] = !on[b.h];
        changed();
        if (!running) { start(); }
      }
    });
  });

  /* ---------- Controls ---------- */

  function describe() {
    var list = [];
    for (var hh = 1; hh <= COUNT; hh++) { if (on[hh]) { list.push(hh); } }
    var note = nearName(NOTES[settings.note], 1).name;
    if (!list.length) { return 'Every harmonic is off: silence.'; }
    if (list.length === COUNT) { return 'All ten harmonics of ' + note + '.'; }
    if (list.length === 1) { return 'Only harmonic ' + list[0] + '.'; }
    return 'Harmonics ' + list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1] +
      (on[1] ? '.' : ', with no ' + note + ' in them.');
  }

  function changed() {
    tune();
    draw();
    status.textContent = describe();
    root.querySelectorAll('[data-preset]').forEach(function (b) {
      var want = PRESETS[b.dataset.preset], match = true;
      for (var hh = 1; hh <= COUNT; hh++) { if (on[hh] !== (want.indexOf(hh) >= 0)) { match = false; } }
      b.setAttribute('aria-pressed', String(match));
    });
  }

  function showPlay() {
    playButton.textContent = running ? '■ Stop' : '▶ Play';
    playButton.setAttribute('aria-pressed', String(running));
  }
  function showSettings() {
    if (!options) { return; }
    ['note', 'shape', 'wobble'].forEach(function (key) {
      options.querySelectorAll('[data-' + key + ']').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset[key] === settings[key]));
      });
    });
  }

  playButton.addEventListener('click', function () { if (running) { stop(); } else { start(); } });
  peelButton.addEventListener('click', function () { if (peelTimer) { stopPeel(); } else { peel(); } });
  root.addEventListener('click', function (e) {
    var b = e.target.closest('[data-preset]');
    if (!b) { return; }
    stopPeel();
    var want = PRESETS[b.dataset.preset];
    for (var hh = 1; hh <= COUNT; hh++) { on[hh] = want.indexOf(hh) >= 0; }
    changed();
    if (!running) { start(); }
  });
  if (options) {
    options.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) { return; }
      var key = ['note', 'shape', 'wobble'].filter(function (k) { return b.dataset[k]; })[0];
      if (!key) { return; }
      settings[key] = b.dataset[key];
      save();
      showSettings();
      changed();
    });
  }

  document.addEventListener('keydown', function (e) {
    if (/^(INPUT|TEXTAREA|BUTTON)$/.test(e.target.tagName)) { return; }
    if (e.code === 'Space' && !e.repeat) { e.preventDefault(); if (running) { stop(); } else { start(); } }
  });

  // the phone pauses sound when the page is hidden, so the note stops too
  document.addEventListener('visibilitychange', function () { if (document.hidden) { stop(); } });
  window.addEventListener('resize', function () { size(); draw(); });

  size();
  showPlay();
  showSettings();
  changed();
})();
