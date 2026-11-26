// audio.js — every sound is synthesized with WebAudio: engine hum, wind rush,
// ring chimes and landing thuds. No audio files, no network.

export function createAudioEngine() {
  const engine = {
    ctx: null,
    master: null,
    engineOsc: null,
    engineGain: null,
    windSource: null,
    windGain: null,
    muted: false,
    started: false,
  };

  function ensureContext() {
    if (engine.ctx) return true;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return false;
      engine.ctx = new Ctor();
      engine.master = engine.ctx.createGain();
      engine.master.gain.value = 0.5;
      engine.master.connect(engine.ctx.destination);

      engine.engineOsc = engine.ctx.createOscillator();
      engine.engineOsc.type = 'sawtooth';
      engine.engineOsc.frequency.value = 52;
      const engineFilter = engine.ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 320;
      engine.engineGain = engine.ctx.createGain();
      engine.engineGain.gain.value = 0;
      engine.engineOsc.connect(engineFilter);
      engineFilter.connect(engine.engineGain);
      engine.engineGain.connect(engine.master);
      engine.engineOsc.start();

      const noiseLength = engine.ctx.sampleRate * 2;
      const noiseBuffer = engine.ctx.createBuffer(1, noiseLength, engine.ctx.sampleRate);
      const noiseData = noiseBuffer.getChannelData(0);
      for (let i = 0; i < noiseLength; i++) noiseData[i] = Math.random() * 2 - 1;
      engine.windSource = engine.ctx.createBufferSource();
      engine.windSource.buffer = noiseBuffer;
      engine.windSource.loop = true;
      const windFilter = engine.ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 700;
      windFilter.Q.value = 0.6;
      engine.windGain = engine.ctx.createGain();
      engine.windGain.gain.value = 0;
      engine.windSource.connect(windFilter);
      windFilter.connect(engine.windGain);
      engine.windGain.connect(engine.master);
      engine.windSource.start();
      return true;
    } catch (err) {
      return false;
    }
  }

  function startAudio() {
    if (!ensureContext()) return;
    if (engine.ctx.state === 'suspended') engine.ctx.resume().catch(() => {});
    engine.started = true;
  }

  function setFlightSound(throttle, speed, airborne) {
    if (!engine.ctx || !engine.started) return;
    const t = engine.ctx.currentTime;
    engine.engineOsc.frequency.setTargetAtTime(46 + throttle * 64, t, 0.1);
    engine.engineGain.gain.setTargetAtTime(airborne ? 0.05 + throttle * 0.09 : throttle * 0.05, t, 0.15);
    engine.windGain.gain.setTargetAtTime(airborne ? Math.min(0.16, speed * 0.0016) : 0, t, 0.2);
  }

  function playTone(frequency, duration, type, volume, delay) {
    if (!engine.ctx || !engine.started || engine.muted) return;
    const t = engine.ctx.currentTime + (delay || 0);
    const osc = engine.ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.value = frequency;
    const gain = engine.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume || 0.18, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain);
    gain.connect(engine.master);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  }

  function playRingChime(combo) {
    playTone(660 + combo * 30, 0.35, 'sine', 0.2, 0);
    playTone(990 + combo * 30, 0.5, 'sine', 0.16, 0.07);
  }

  function playThud() {
    if (!engine.ctx || !engine.started || engine.muted) return;
    const t = engine.ctx.currentTime;
    const osc = engine.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.3);
    const gain = engine.ctx.createGain();
    gain.gain.setValueAtTime(0.5, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    osc.connect(gain);
    gain.connect(engine.master);
    osc.start(t);
    osc.stop(t + 0.4);
  }

  function playFanfare() {
    [523, 659, 784, 1047].forEach((freq, i) => playTone(freq, 0.4, 'triangle', 0.18, i * 0.11));
  }

  // A soft splash for a survivable water landing.
  function playSplash() {
    if (!engine.ctx || !engine.started || engine.muted) return;
    const t = engine.ctx.currentTime;
    const osc = engine.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(70, t + 0.5);
    const gain = engine.ctx.createGain();
    gain.gain.setValueAtTime(0.25, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    osc.connect(gain);
    gain.connect(engine.master);
    osc.start(t);
    osc.stop(t + 0.6);
  }

  function toggleMute() {
    engine.muted = !engine.muted;
    if (engine.master) engine.master.gain.value = engine.muted ? 0 : 0.5;
    return engine.muted;
  }

  return { startAudio, setFlightSound, playRingChime, playThud, playFanfare, playSplash, toggleMute };
}
