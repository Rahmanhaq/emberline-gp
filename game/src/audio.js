// Synthesised sound: a WebAudio engine hum that follows speed, skid noise,
// countdown beeps, a lap chime and a finish fanfare. No audio files, no
// network — everything is an oscillator. Silent until the first gesture.

export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    engine: null,
    engineGain: null,
    noise: null,
    noiseGain: null,
    muted: false,
    enabled: false,
  };

  function ensure() {
    if (audio.ctx) return true;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      audio.ctx = new Ctx();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = 0.5;
      audio.master.connect(audio.ctx.destination);
      // Engine: two detuned saws through a low-pass filter.
      audio.engine = audio.ctx.createOscillator();
      audio.engine.type = 'sawtooth';
      audio.engine.frequency.value = 60;
      const engine2 = audio.ctx.createOscillator();
      engine2.type = 'sawtooth';
      engine2.frequency.value = 91;
      const filter = audio.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      audio.engineGain = audio.ctx.createGain();
      audio.engineGain.gain.value = 0;
      audio.engine.connect(filter);
      engine2.connect(filter);
      filter.connect(audio.engineGain);
      audio.engineGain.connect(audio.master);
      audio.engine.start();
      engine2.start();
      audio.engine2 = engine2;
      // Skid: looped white noise through a band-pass filter.
      const buffer = audio.ctx.createBuffer(1, audio.ctx.sampleRate, audio.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      audio.noise = audio.ctx.createBufferSource();
      audio.noise.buffer = buffer;
      audio.noise.loop = true;
      const band = audio.ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1400;
      audio.noiseGain = audio.ctx.createGain();
      audio.noiseGain.gain.value = 0;
      audio.noise.connect(band);
      band.connect(audio.noiseGain);
      audio.noiseGain.connect(audio.master);
      audio.noise.start();
      audio.enabled = true;
      return true;
    } catch {
      return false;
    }
  }

  function beep(freq, at, dur, type = 'sine', vol = 0.3) {
    if (!audio.ctx) return;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, audio.ctx.currentTime + at);
    gain.gain.linearRampToValueAtTime(vol, audio.ctx.currentTime + at + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.ctx.currentTime + at + dur);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(audio.ctx.currentTime + at);
    osc.stop(audio.ctx.currentTime + at + dur + 0.05);
  }

  return {
    unlock() {
      if (ensure() && audio.ctx.state === 'suspended') audio.ctx.resume();
    },
    toggleMute() {
      audio.muted = !audio.muted;
      if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
      return audio.muted;
    },
    /** Call every frame with the player's speed and state. */
    update(speed, topSpeed, drifting, scraping) {
      if (!audio.ctx || audio.muted) return;
      const ratio = Math.max(0, Math.min(1, speed / topSpeed));
      const freq = 55 + ratio * 165 + (drifting ? 12 : 0);
      audio.engine.frequency.setTargetAtTime(freq, audio.ctx.currentTime, 0.05);
      audio.engine2.frequency.setTargetAtTime(freq * 1.5, audio.ctx.currentTime, 0.05);
      audio.engineGain.gain.setTargetAtTime(0.05 + ratio * 0.075, audio.ctx.currentTime, 0.08);
      const skid = drifting || scraping ? 0.09 : 0;
      audio.noiseGain.gain.setTargetAtTime(skid, audio.ctx.currentTime, 0.06);
    },
    countBeep(final) {
      if (!audio.ctx || audio.muted) return;
      beep(final ? 880 : 440, 0, final ? 0.5 : 0.18, 'square', 0.22);
    },
    lapChime() {
      if (!audio.ctx || audio.muted) return;
      beep(660, 0, 0.16);
      beep(880, 0.12, 0.22);
    },
    boostWhoosh() {
      if (!audio.ctx || audio.muted) return;
      beep(220, 0, 0.3, 'sawtooth', 0.12);
      beep(440, 0.08, 0.3, 'sawtooth', 0.1);
    },
    finishFanfare() {
      if (!audio.ctx || audio.muted) return;
      [523, 659, 784, 1047].forEach((f, i) => beep(f, i * 0.13, 0.34, 'triangle', 0.28));
    },
    get muted() {
      return audio.muted;
    },
  };
}
