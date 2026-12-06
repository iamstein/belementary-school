/* Tuner: listens through the microphone, finds the pitch of the string
   being played, and shows how far it is from the string it should be.

   The pitch is found with the YIN method (de Cheveigné and Kawahara,
   2002): the sound is compared with itself shifted by each possible
   period, and the shortest shift at which it nearly repeats is the period.
   It finds the fundamental of a plucked string even when the second
   harmonic is louder, which is where simpler methods jump an octave.

   The sound from the microphone is read in the browser and goes nowhere
   else. */
(function () {
  'use strict';

  var NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

  /* Each instrument's strings as MIDI note numbers, in the order the
     buttons show them: lowest string first for guitar, and the usual
     G C E A order for ukulele. */
  var TUNINGS = {
    guitar: [40, 45, 50, 55, 59, 64],
    ukulele: [67, 60, 64, 69],
    lowg: [55, 60, 64, 69],
    baritone: [50, 55, 59, 64]
  };

  /* Returns the frequency of the sound in x, sampled sr times a second, or
     0 when it is too quiet or has no clear pitch. lo and hi bound the
     frequencies looked for. */
  var THRESHOLD = 0.1;

  function detect(x, sr, lo, hi) {
    lo = lo || 60;
    hi = hi || 1100;
    var n = x.length;
    var rms = 0, i;
    for (i = 0; i < n; i++) { rms += x[i] * x[i]; }
    rms = Math.sqrt(rms / n);
    if (rms < 0.008) { return 0; }

    var tauMin = Math.max(2, Math.floor(sr / hi));
    var tauMax = Math.min(Math.ceil(sr / lo), Math.floor(n / 2));
    var w = n - tauMax;
    var d = new Float64Array(tauMax + 2);
    for (var tau = 1; tau <= tauMax + 1 && tau + w <= n; tau++) {
      var s = 0;
      for (var j = 0; j < w; j++) {
        var diff = x[j] - x[j + tau];
        s += diff * diff;
      }
      d[tau] = s;
    }

    /* The difference at each shift, divided by its average over the
       shorter shifts, so a threshold means the same for loud and soft
       sounds. */
    var cm = new Float64Array(tauMax + 1);
    var run = 0;
    cm[0] = 1;
    for (tau = 1; tau <= tauMax; tau++) {
      run += d[tau];
      cm[tau] = run > 0 ? d[tau] * tau / run : 1;
    }

    /* The period is the lowest point of the first dip below the threshold.
       The whole dip is searched, not only down to its first rise, since
       noise puts small ripples on its slope, and stopping at one of them
       reads the note sharp. */
    var best = -1;
    for (tau = tauMin; tau < tauMax; tau++) {
      if (cm[tau] < THRESHOLD) {
        best = tau;
        while (tau + 1 < tauMax && cm[tau + 1] < THRESHOLD) {
          tau++;
          if (cm[tau] < cm[best]) { best = tau; }
        }
        break;
      }
    }
    if (best < 0) { return 0; }

    /* A parabola through the three differences around the dip places the
       period between two samples. */
    var a = d[best - 1], b = d[best], c = d[best + 1];
    var den = a - 2 * b + c;
    var shift = den > 0 ? (a - c) / (2 * den) : 0;
    if (!isFinite(shift) || Math.abs(shift) > 1) { shift = 0; }
    return sr / (best + shift);
  }

  function midiOf(f) { return 69 + 12 * Math.log(f / 440) / Math.LN2; }
  function freqOf(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  /* The string a pitch belongs to: the nearest one. */
  function nearestString(strings, m) {
    var best = strings[0];
    strings.forEach(function (s) { if (Math.abs(m - s) < Math.abs(m - best)) { best = s; } });
    return best;
  }

  var api = { detect: detect, midiOf: midiOf, freqOf: freqOf, nearestString: nearestString, TUNINGS: TUNINGS };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; }
  if (typeof document === 'undefined') { return; }

  /* ---------- The page ---------- */

  var root = document.getElementById('tu-tool');
  var opts = document.getElementById('tu-options');
  if (!root || !opts) { return; }

  var el = function (sel) { return root.querySelector(sel); };
  var gauge = el('.tu-gauge');
  var stringsBox = el('.tu-strings');
  var letterEl = el('.tu-letter');
  var octaveEl = el('.tu-octave');
  var statusEl = el('.tu-status');
  var heardEl = el('.tu-heard');
  var listenBtn = el('.tu-listen');

  var STORE = 'belementary-tuner';
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { saved = {}; }
  var instrument = TUNINGS[saved.instrument] ? saved.instrument : 'guitar';
  var pinned = null;      // a string chosen by tapping it, or null for Auto
  var shown = null;       // the string the needle is measured against

  function save() {
    try { localStorage.setItem(STORE, JSON.stringify({ instrument: instrument })); } catch (e) { /* private mode */ }
  }

  /* ---------- The gauge ---------- */

  /* A dial from 50 cents low to 50 cents high, a tick every 10 cents, and
     a green band for within 5 cents. The needle turns 1.2 degrees a cent. */
  var CX = 150, CY = 160, R = 125, DEG = 1.2;
  function point(cents, r) {
    var a = cents * DEG * Math.PI / 180;
    return (CX + r * Math.sin(a)).toFixed(1) + ' ' + (CY - r * Math.cos(a)).toFixed(1);
  }
  function arc(from, to, r) {
    return 'M' + point(from, r) + ' A' + r + ' ' + r + ' 0 0 1 ' + point(to, r);
  }
  function drawGauge() {
    var ticks = '';
    for (var c = -50; c <= 50; c += 10) {
      ticks += '<path d="M' + point(c, R - 14) + ' L' + point(c, R + (c % 50 ? 0 : 6)) + '" class="tu-tick"/>';
    }
    gauge.innerHTML =
      '<path d="' + arc(-50, 50, R) + '" class="tu-arc"/>' +
      '<path d="' + arc(-5, 5, R) + '" class="tu-band"/>' + ticks +
      '<text x="' + point(-50, R + 22).split(' ')[0] + '" y="' + (CY - R * 0.5 + 20) + '" class="tu-end">♭ Low</text>' +
      '<text x="' + point(50, R + 22).split(' ')[0] + '" y="' + (CY - R * 0.5 + 20) + '" class="tu-end">High ♯</text>' +
      '<g class="tu-needle"><path d="M' + CX + ' ' + CY + ' L' + CX + ' ' + (CY - R + 6) + '"/>' +
      '<circle cx="' + CX + '" cy="' + CY + '" r="9"/></g>';
  }

  function setNeedle(cents) {
    var c = Math.max(-50, Math.min(50, cents));
    gauge.querySelector('.tu-needle').setAttribute('transform', 'rotate(' + (c * DEG).toFixed(2) + ' ' + CX + ' ' + CY + ')');
  }

  /* ---------- The strings ---------- */

  function noteHtml(m) {
    return NAMES[m % 12] + '<sub>' + (Math.floor(m / 12) - 1) + '</sub>';
  }

  function drawStrings() {
    var html = '<button type="button" class="tu-auto" data-string="auto">Auto</button>';
    TUNINGS[instrument].forEach(function (m) {
      html += '<button type="button" data-string="' + m + '">' + noteHtml(m) + '</button>';
    });
    stringsBox.innerHTML = html;
    markStrings();
  }

  function markStrings() {
    stringsBox.querySelectorAll('button').forEach(function (b) {
      var s = b.dataset.string;
      b.setAttribute('aria-pressed', String(s === 'auto' ? pinned === null : Number(s) === pinned));
      b.classList.toggle('is-heard', s !== 'auto' && Number(s) === shown);
    });
  }

  function showTarget(m) {
    shown = m;
    if (m === null) {
      letterEl.textContent = '–';
      octaveEl.textContent = '';
    } else {
      letterEl.textContent = NAMES[m % 12];
      octaveEl.textContent = String(Math.floor(m / 12) - 1);
    }
    markStrings();
  }

  /* ---------- A string to tune by ear ---------- */

  var wave = null, waveCtx = null, voice = null;

  /* A plucked string: a tone rich in harmonics through a filter that
     closes as it fades, four seconds long, exactly at pitch. */
  function pluck(m) {
    var ctx = window.PhoneAudio && window.PhoneAudio.context();
    if (!ctx) { return; }
    if (waveCtx !== ctx) {
      var real = new Float32Array(16), imag = new Float32Array(16);
      for (var k = 1; k < 16; k++) { imag[k] = 1 / Math.pow(k, 1.3); }
      wave = ctx.createPeriodicWave(real, imag);
      waveCtx = ctx;
    }
    if (voice) {
      try { voice.gain.gain.cancelScheduledValues(ctx.currentTime); voice.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.02); } catch (e) { /* gone */ }
      try { voice.osc.stop(ctx.currentTime + 0.1); } catch (e) { /* stopped */ }
    }
    var f = freqOf(m), t = ctx.currentTime + 0.01, len = 4;
    var osc = ctx.createOscillator();
    var filt = ctx.createBiquadFilter();
    var gain = ctx.createGain();
    osc.setPeriodicWave(wave);
    osc.frequency.value = f;
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(Math.min(f * 10, 12000), t);
    filt.frequency.exponentialRampToValueAtTime(f * 2, t + len);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.35, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, t + len);
    osc.connect(filt);
    filt.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + len + 0.05);
    voice = { osc: osc, gain: gain };
  }

  /* ---------- Listening ---------- */

  var listening = null;   // { ctx, stream, source, analyser, buf }
  var recent = [];        // the last few pitches heard, as MIDI numbers
  var lastHeard = 0;      // when a pitch was last heard, in ms
  var lastRead = 0;
  var frame = 0;

  function say(text, kind) {
    statusEl.textContent = text;
    root.classList.toggle('is-in-tune', kind === 'in');
    root.classList.toggle('is-off', kind === 'off');
  }

  function setAudioSession(type) {
    try { if (navigator.audioSession) { navigator.audioSession.type = type; } } catch (e) { /* not offered */ }
  }

  function startListening() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      say('This browser cannot use the microphone here. Tap a string to tune by ear instead.');
      return;
    }
    var ctx = window.PhoneAudio && window.PhoneAudio.context();
    if (!ctx) { say('This browser has no sound engine for the tuner.'); return; }
    setAudioSession('play-and-record');
    listenBtn.disabled = true;
    say('Asking to use the microphone…');
    navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
    }).then(function (stream) {
      listenBtn.disabled = false;
      if (document.hidden) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
      var source = ctx.createMediaStreamSource(stream);
      var analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      source.connect(analyser);
      if (ctx.state !== 'running') { try { ctx.resume(); } catch (e) { /* tapped later */ } }
      listening = { ctx: ctx, stream: stream, source: source, analyser: analyser, buf: new Float32Array(analyser.fftSize) };
      recent = [];
      lastHeard = 0;
      listenBtn.textContent = '■ Stop';
      listenBtn.setAttribute('aria-pressed', 'true');
      say('Listening. Play one string.');
      frame = requestAnimationFrame(tick);
    }, function (err) {
      listenBtn.disabled = false;
      setAudioSession('playback');
      if (err && (err.name === 'NotAllowedError' || err.name === 'SecurityError')) {
        say('The microphone is blocked. Allow it for this site in the browser\'s settings, then press Listen again.');
      } else {
        say('No microphone was found. Tap a string to tune by ear instead.');
      }
    });
  }

  function stopListening(text) {
    if (!listening) { return; }
    cancelAnimationFrame(frame);
    listening.stream.getTracks().forEach(function (t) { t.stop(); });
    try { listening.source.disconnect(); } catch (e) { /* gone */ }
    listening = null;
    setAudioSession('playback');
    listenBtn.textContent = '🎤 Listen';
    listenBtn.setAttribute('aria-pressed', 'false');
    heardEl.textContent = '';
    root.classList.remove('is-hearing');
    setNeedle(0);
    showTarget(pinned);
    say(text || 'Press Listen, then play one string.');
  }

  /* How far off, in cents up to a half step and in half steps past it. */
  function howFar(cents) {
    var a = Math.abs(cents), way = cents < 0 ? ' low' : ' high';
    if (a === 0) { return 'right on'; }
    if (a < 100) { return a + (a === 1 ? ' cent' : ' cents') + way; }
    var steps = Math.round(a / 100);
    return steps + (steps === 1 ? ' half step' : ' half steps') + way;
  }

  function median(list) {
    var s = list.slice().sort(function (a, b) { return a - b; });
    return s[Math.floor(s.length / 2)];
  }

  /* About fifteen readings a second: enough for the needle to follow the
     peg, and light enough for a phone. */
  function tick(now) {
    if (!listening) { return; }
    frame = requestAnimationFrame(tick);
    if (now - lastRead < 66) { return; }
    lastRead = now;

    var L = listening;
    L.analyser.getFloatTimeDomainData(L.buf);
    var f = detect(L.buf, L.ctx.sampleRate, 60, 1100);

    if (!f) {
      if (now - lastHeard > 1200) {
        recent = [];
        root.classList.remove('is-hearing');
        heardEl.textContent = '';
        setNeedle(0);
        showTarget(pinned);
        say('Listening. Play one string.');
      }
      return;
    }

    var m = midiOf(f);
    /* A pitch far from the last few starts a new note. */
    if (recent.length && Math.abs(m - median(recent)) > 0.5) { recent = []; }
    recent.push(m);
    if (recent.length > 5) { recent.shift(); }
    lastHeard = now;
    var heard = median(recent);

    var target = pinned !== null ? pinned : nearestString(TUNINGS[instrument], heard);
    var cents = Math.round((heard - target) * 100);
    var near = Math.round(heard);
    showTarget(target);
    setNeedle(cents);
    root.classList.add('is-hearing');
    heardEl.innerHTML = 'Hearing ' + noteHtml(near) + ', ' + howFar(cents);

    if (Math.abs(cents) <= 5) {
      say('In tune!', 'in');
    } else if (cents < -50) {
      say('Much too low. Tighten the string.', 'off');
    } else if (cents < 0) {
      say('A little low. Tighten the string a little.', 'off');
    } else if (cents > 50) {
      say('Much too high. Loosen the string.', 'off');
    } else {
      say('A little high. Loosen the string a little.', 'off');
    }
  }

  /* ---------- Controls ---------- */

  function markInstrument() {
    opts.querySelectorAll('[data-instrument]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.instrument === instrument));
    });
  }

  listenBtn.addEventListener('click', function () {
    if (listening) { stopListening(); } else { startListening(); }
  });

  stringsBox.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) { return; }
    if (b.dataset.string === 'auto') {
      pinned = null;
      if (!root.classList.contains('is-hearing')) { showTarget(null); }
      markStrings();
      return;
    }
    pinned = Number(b.dataset.string);
    pluck(pinned);
    if (!root.classList.contains('is-hearing')) { showTarget(pinned); }
    markStrings();
  });

  opts.addEventListener('click', function (e) {
    var b = e.target.closest('[data-instrument]');
    if (!b) { return; }
    instrument = b.dataset.instrument;
    pinned = null;
    save();
    markInstrument();
    drawStrings();
    if (!root.classList.contains('is-hearing')) { showTarget(null); }
  });

  /* A phone pauses the sound engine when the page is hidden, so the
     microphone is let go as well, and Listen starts it again. */
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { stopListening('Paused. Press Listen to start again.'); }
  });
  window.addEventListener('pagehide', function () { stopListening(); });

  drawGauge();
  setNeedle(0);
  markInstrument();
  drawStrings();
  showTarget(null);
  say('Press Listen, then play one string.');
})();
