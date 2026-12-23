// js/audio.js — Web Audio API guitar note synthesizer & metronome click
window.FretFlowAudio = (function () {
  let ctx = null;

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      ctx = new AudioCtx();
    }
    if (ctx.state === "suspended") {
      ctx.resume();
    }
    return ctx;
  }

  function playNote(frequency, duration = 1.4) {
    const audioCtx = ensureContext();
    const now = audioCtx.currentTime;

    // Combine a triangle and sawtooth wave for a warm plucked-string tone
    const osc1 = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    const filter = audioCtx.createBiquadFilter();
    const gain = audioCtx.createGain();

    osc1.type = "triangle";
    osc2.type = "sawtooth";
    osc1.frequency.setValueAtTime(frequency, now);
    osc2.frequency.setValueAtTime(frequency, now);

    // Slight low-pass sweep to mimic string dampening
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(Math.min(frequency * 6, 4000), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(frequency * 1.5, 400), now + duration * 0.7);

    // Plucked volume envelope
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    const osc2Gain = audioCtx.createGain();
    osc2Gain.gain.setValueAtTime(0.25, now);

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration);
    osc2.stop(now + duration);
  }

  function playClick(isAccent = false) {
    const audioCtx = ensureContext();
    const now = audioCtx.currentTime;

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(isAccent ? 1200 : 850, now);

    gain.gain.setValueAtTime(isAccent ? 0.35 : 0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(now);
    osc.stop(now + 0.06);
  }

  return {
    playNote,
    playClick
  };
})();
