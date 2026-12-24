/* The microphone for the games that listen to a voice: Sing, Pitch
   Slider when it is answered by singing, and Transcribe. It finds the pitch with the
   tuner's method (tools/tuner.js, loaded first), and the sound goes
   nowhere else. */
(function () {
  'use strict';
  if (window.VoiceMic) { return; }

  var mic = null;   // { ctx, stream, source, analyser, buf, inLat }
  var clock = { at: -1, wall: 0 };   // the engine's time when last seen to move

  function setAudioSession(type) {
    try { if (navigator.audioSession) { navigator.audioSession.type = type; } } catch (e) { /* not offered */ }
  }

  /* Opens the microphone on the sound engine ctx, or keeps the one open
     already. A promise; it fails if there is no microphone or it is
     blocked, with the browser's error. */
  function open(ctx) {
    if (mic && mic.ctx === ctx && mic.stream.active) { return Promise.resolve(mic); }
    close();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return Promise.reject(new Error('none'));
    }
    setAudioSession('play-and-record');
    return navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
    }).then(function (stream) {
      if (document.hidden) {
        stream.getTracks().forEach(function (t) { t.stop(); });
        throw new Error('hidden');
      }
      var source = ctx.createMediaStreamSource(stream);
      var analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);
      if (ctx.state !== 'running') { try { ctx.resume(); } catch (e) { /* tapped later */ } }
      var inLat = 0.01;
      try {
        var st = stream.getAudioTracks()[0].getSettings();
        if (st && typeof st.latency === 'number') { inLat = st.latency; }
      } catch (e) { /* not offered */ }
      mic = { ctx: ctx, stream: stream, source: source, analyser: analyser,
        buf: new Float32Array(analyser.fftSize), inLat: inLat };
      clock = { at: -1, wall: 0 };
      return mic;
    });
  }

  function close() {
    if (!mic) { return; }
    mic.stream.getTracks().forEach(function (t) { t.stop(); });
    try { mic.source.disconnect(); } catch (e) { /* gone */ }
    mic = null;
    setAudioSession('playback');
  }

  /* The pitch heard now, as a MIDI number, or null. */
  function hear() {
    if (!mic || !window.TunerPitch) { return null; }
    mic.analyser.getFloatTimeDomainData(mic.buf);
    var r = window.TunerPitch.analyse(mic.buf, mic.ctx.sampleRate, 60, 1200);
    return r && r.clarity >= 0.8 ? window.TunerPitch.midiOf(r.freq) : null;
  }

  /* True when the sound engine's clock has not moved for a second and a
     half while the microphone is open. An iPhone can stop the engine as
     the microphone comes on; nothing is then heard or played, and the
     game says so instead of waiting for ever. */
  function stuck() {
    if (!mic) { return false; }
    var t = mic.ctx.currentTime, w = performance.now();
    if (t !== clock.at) { clock.at = t; clock.wall = w; return false; }
    return w - clock.wall > 1500;
  }

  function isOpen() { return !!mic; }

  /* The microphone as a sound node, for a page that looks at the sound
     in its own ways, as Transcribe does; or null. */
  function source() { return mic ? mic.source : null; }

  /* How long after a sound is played the game hears the singer answer
     it, with no delay of the singer's own: the time to reach the ears,
     the time from the microphone, and half the stretch the detector
     looks at. */
  function delay(ctx) {
    if (!mic) { return 0; }
    var out = (ctx.outputLatency || 0) + (ctx.baseLatency || 0);
    return out + mic.inLat + mic.analyser.fftSize / 2 / ctx.sampleRate;
  }

  /* A phone pauses the sound engine when the page is hidden, so the
     microphone is let go as well. */
  document.addEventListener('visibilitychange', function () { if (document.hidden) { close(); } });
  window.addEventListener('pagehide', close);

  window.VoiceMic = { open: open, close: close, hear: hear, delay: delay, stuck: stuck, isOpen: isOpen, source: source };
})();
