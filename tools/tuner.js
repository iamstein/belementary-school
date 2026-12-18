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

  /* The pitch of the sound in x, sampled sr times a second, as
     { freq, clarity }, or null when there is none. lo and hi bound the
     frequencies looked for. clarity runs from 0 to 1: how nearly the sound
     repeats itself at the period found.

     There is no loudness gate beyond near-silence, since the microphone's
     own level differs from one phone to another and a string fades as it
     rings; a quiet sound with a clear period is still read. */
  var STRICT = 0.1, LOOSE = 0.25;

  function analyse(x, sr, lo, hi) {
    lo = lo || 70;
    hi = hi || 1100;
    /* At 44,100 or 48,000 samples a second, each pair of samples is
       averaged into one first. Half the samples is a quarter of the work,
       so a phone can read thirty times a second, and the highest string
       is still sampled 20 times a cycle. */
    if (sr > 30000) {
      var half = new Float32Array(x.length >> 1);
      for (var h = 0; h < half.length; h++) { half[h] = 0.5 * (x[2 * h] + x[2 * h + 1]); }
      x = half;
      sr /= 2;
    }
    var n = x.length;
    var rms = 0, i;
    for (i = 0; i < n; i++) { rms += x[i] * x[i]; }
    rms = Math.sqrt(rms / n);
    if (rms < 0.0005) { return null; }

    var tauMin = Math.max(2, Math.floor(sr / hi));
    var tauMax = Math.min(Math.ceil(sr / lo), Math.floor(n / 2) - 1);
    var w = n - tauMax - 1;
    var d = new Float64Array(tauMax + 2);
    for (var tau = 1; tau <= tauMax + 1; tau++) {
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

    /* The period is the lowest point of the first dip below the strict
       threshold. The whole dip is searched, not only down to its first
       rise, since noise puts small ripples on its slope, and stopping at
       one of them reads the note sharp. With no dip that deep, as when the
       string has faded or the room is noisy, the deepest dip anywhere is
       taken if it passes the loose threshold. */
    var best = -1;
    for (tau = tauMin; tau < tauMax; tau++) {
      if (cm[tau] < STRICT) {
        best = tau;
        while (tau + 1 < tauMax && cm[tau + 1] < STRICT) {
          tau++;
          if (cm[tau] < cm[best]) { best = tau; }
        }
        break;
      }
    }
    if (best < 0) {
      for (tau = tauMin; tau < tauMax; tau++) {
        if (cm[tau] < LOOSE && (best < 0 || cm[tau] < cm[best])) { best = tau; }
      }
    }
    if (best < 0) { return null; }

    /* A parabola through the three differences around the dip places the
       period between two samples. */
    var a = d[best - 1], b = d[best], c = d[best + 1];
    var den = a - 2 * b + c;
    var shift = den > 0 ? (a - c) / (2 * den) : 0;
    if (!isFinite(shift) || Math.abs(shift) > 1) { shift = 0; }
    return { freq: sr / (best + shift), clarity: 1 - cm[best] };
  }

  function detect(x, sr, lo, hi) {
    var r = analyse(x, sr, lo, hi);
    return r ? r.freq : 0;
  }

  function midiOf(f) { return 69 + 12 * Math.log(f / 440) / Math.LN2; }
  function freqOf(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  /* How far a pitch is from a string, in half steps. A pitch within a
     half step of an octave above or below the string is an octave
     mistake, by the detector or by a guitar's strong second harmonic, and
     is moved back by that octave: the tuning advice is the same either
     way. */
  function offset(m, s) {
    var d = m - s;
    for (var k = -2; k <= 2; k++) {
      if (k && Math.abs(d - 12 * k) < 1) { return d - 12 * k; }
    }
    return d;
  }

  /* The string a pitch belongs to: the one it is fewest half steps from,
     octave mistakes forgiven, and of two such the one nearer outright, as
     for the two E strings of a guitar. */
  function nearestString(strings, m) {
    var best = strings[0];
    strings.forEach(function (s) {
      var gap = Math.abs(offset(m, s)) - Math.abs(offset(m, best));
      if (gap < -1e-9 || (Math.abs(gap) < 1e-9 && Math.abs(m - s) < Math.abs(m - best))) { best = s; }
    });
    return best;
  }

  /* Turns a stream of readings into what the needle shows. A reading is
     a MIDI number and its clarity, or null for no pitch. The needle follows
     a smoothed value, so it glides rather than jumps; a reading far from it
     counts only once a second one agrees, so one stray reading cannot throw
     the needle across the dial. A reading with clarity under 0.9, as a
     fading string gives, is a few cents less exact and now and then names
     a harmonic instead: it keeps the note showing and nudges the needle,
     but cannot start a note or move far. In Auto, the string is chosen afresh at each
     new note, and within a note changes only when the pitch is clearly
     nearer another string, so a string halfway between two does not
     flicker between them. */
  function makeTracker() {
    var smooth = null, pending = null, string = null, lastAt = -1e9;
    return {
      reset: function () { smooth = null; pending = null; string = null; },
      /* Returns { midi, string } or null while there is no note. */
      update: function (m, now, strings, pinned, clarity) {
        var weak = clarity !== undefined && clarity < 0.9;
        if (m !== null && weak) {
          var g = smooth === null ? 99 : m - smooth;
          g -= 12 * Math.round(g / 12);
          if (Math.abs(g) < 0.5) {
            lastAt = now;
            smooth += 0.05 * g;
            return { midi: smooth, string: pinned !== null ? pinned : string };
          }
          m = null;
        }
        if (m === null) {
          if (now - lastAt > 1200) { smooth = null; pending = null; string = null; }
          return smooth === null ? null : { midi: smooth, string: pinned !== null ? pinned : string };
        }
        lastAt = now;
        var fresh = false;
        if (smooth !== null) {
          /* Compared in the same octave, so an octave mistake is no jump. */
          var j = m - smooth;
          j -= 12 * Math.round(j / 12);
          if (Math.abs(j) < 1) {
            m = smooth + j;
          } else if (pending !== null && Math.abs(m - pending) < 0.5) {
            smooth = null;
          } else {
            pending = m;
            return { midi: smooth, string: pinned !== null ? pinned : string };
          }
        }
        pending = null;
        if (smooth === null) {
          smooth = m;
          fresh = true;
        } else {
          smooth += 0.35 * (m - smooth);
        }
        if (pinned !== null) {
          string = pinned;
        } else {
          var near = nearestString(strings, smooth);
          if (fresh || string === null || strings.indexOf(string) < 0 ||
              Math.abs(offset(smooth, string)) - Math.abs(offset(smooth, near)) > 0.4) {
            string = near;
          }
        }
        return { midi: smooth, string: string };
      }
    };
  }

  var api = { analyse: analyse, detect: detect, midiOf: midiOf, freqOf: freqOf, offset: offset,
    nearestString: nearestString, makeTracker: makeTracker, TUNINGS: TUNINGS };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; }
  if (typeof document === 'undefined') { return; }
  /* Sing finds the singer's pitch with the same method. */
  window.TunerPitch = api;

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
  var tracker = makeTracker();
  var inTune = false;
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
      tracker.reset();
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

  /* The line under the advice: the note heard and how far it is from
     the string's note, in cents up to a half step and in half steps past
     it. When the note heard is a different one, the string's note is
     named, as "Hearing G♯4, 60 cents above G4". */
  function heardLine(target, cents) {
    var heard = Math.round(target + cents / 100);
    var a = Math.abs(cents);
    var size = a < 100 ? a + (a === 1 ? ' cent' : ' cents')
      : Math.round(a / 100) + (Math.round(a / 100) === 1 ? ' half step' : ' half steps');
    if (heard === target) {
      return 'Hearing ' + noteHtml(target) + ', ' + (a === 0 ? 'right on' : size + (cents < 0 ? ' low' : ' high'));
    }
    return 'Hearing ' + noteHtml(heard) + ', ' + size + (cents < 0 ? ' below ' : ' above ') + noteHtml(target);
  }

  /* About thirty readings a second, so the needle follows the peg as it
     turns. */
  function tick(now) {
    if (!listening) { return; }
    frame = requestAnimationFrame(tick);
    if (now - lastRead < 30) { return; }
    lastRead = now;

    var L = listening;
    L.analyser.getFloatTimeDomainData(L.buf);
    var r = analyse(L.buf, L.ctx.sampleRate, 70, 1100);
    var state = tracker.update(r ? midiOf(r.freq) : null, now, TUNINGS[instrument], pinned, r ? r.clarity : 1);

    if (!state) {
      if (root.classList.contains('is-hearing')) {
        root.classList.remove('is-hearing');
        heardEl.textContent = '';
        inTune = false;
        setNeedle(0);
        showTarget(pinned);
        say('Listening. Play one string.');
      }
      return;
    }

    var target = state.string;
    var off = offset(state.midi, target);
    var cents = Math.round(off * 100);
    showTarget(target);
    setNeedle(cents);
    root.classList.add('is-hearing');
    heardEl.innerHTML = heardLine(target, cents);

    /* In tune within 5 cents, and out again only past 8, so the green
       does not flicker at the edge. */
    inTune = Math.abs(cents) <= (inTune ? 8 : 5);
    if (inTune) {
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
