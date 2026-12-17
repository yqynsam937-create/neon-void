// WebAudio: procedural SFX + layered synthwave music sequencer. No audio files.
export class AudioEngine {
  constructor() {
    this.ctx = null; this.master = null; this.musicGain = null; this.sfxGain = null;
    this.enabled = true; this.tier = 1; this._lastShoot = 0;
    this._step = 0; this._nextTime = 0; this._timer = null;
    this.bpm = 112;
  }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.enabled ? 0.9 : 0;
    this.master.connect(this.ctx.destination);
    this.sfxGain = this.ctx.createGain(); this.sfxGain.gain.value = 0.5; this.sfxGain.connect(this.master);
    this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = 0.32; this.musicGain.connect(this.master);
    this._startMusic();
  }
  setEnabled(on) { this.enabled = on; if (this.master) this.master.gain.value = on ? 0.9 : 0; }
  setTier(t) { this.tier = Math.min(4, Math.max(1, t)); }
  _now() { return this.ctx ? this.ctx.currentTime : 0; }
  _osc(type, freq, t0, dur, vol, dest, slideTo) {
    if (!this.ctx || !this.enabled) return;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest || this.sfxGain);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  _noise(t0, dur, vol, freq, q) {
    if (!this.ctx || !this.enabled) return;
    const len = Math.max(1, (dur * this.ctx.sampleRate) | 0);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq; f.Q.value = q || 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(this.sfxGain);
    src.start(t0);
  }
  shoot() { const t = this._now(); if (t - this._lastShoot < 0.05) return; this._lastShoot = t; this._osc('square', 880, t, 0.07, 0.08, this.sfxGain, 320); }
  eshoot() { this._osc('sawtooth', 300, this._now(), 0.12, 0.05, this.sfxGain, 140); }
  explosion(big) { const t = this._now(); this._noise(t, big ? 0.5 : 0.25, big ? 0.5 : 0.28, big ? 900 : 1400); this._osc('sine', big ? 120 : 160, t, big ? 0.5 : 0.3, 0.4, this.sfxGain, 40); }
  hit() { const t = this._now(); this._osc('sawtooth', 140, t, 0.18, 0.3, this.sfxGain, 60); this._noise(t, 0.15, 0.2, 2000); }
  pickup() { const t = this._now(); this._osc('sine', 660, t, 0.09, 0.15); this._osc('sine', 990, t + 0.07, 0.12, 0.15); }
  dash() { this._noise(this._now(), 0.18, 0.18, 2600); }
  bomb() { const t = this._now(); this._noise(t, 0.7, 0.6, 700); this._osc('sine', 90, t, 0.7, 0.6, this.sfxGain, 30); }
  ui() { this._osc('sine', 520, this._now(), 0.06, 0.12); }
  warn() { const t = this._now(); this._osc('square', 440, t, 0.12, 0.15); this._osc('square', 440, t + 0.16, 0.12, 0.15); }
  upgrade() { const t = this._now(); [523, 659, 784].forEach((f, i) => this._osc('triangle', f, t + i * 0.08, 0.18, 0.18)); }
  milestone() { const t = this._now(); this._osc('sine', 880, t, 0.08, 0.14); this._osc('sine', 1320, t + 0.06, 0.12, 0.14); }

  // --- music sequencer (8th notes, 32-step loop, layers by tier) ---
  _startMusic() {
    this._nextTime = this.ctx.currentTime + 0.1;
    this._timer = setInterval(() => this._schedule(), 30);
  }
  _schedule() {
    if (!this.ctx) return;
    const spb = 60 / this.bpm / 2;
    while (this._nextTime < this.ctx.currentTime + 0.12) {
      this._playStep(this._step, this._nextTime);
      this._nextTime += spb;
      this._step = (this._step + 1) % 32;
    }
  }
  _playStep(step, t) {
    if (!this.enabled) return;
    const tier = this.tier;
    const bassNotes = [55, 55, 0, 55, 65.4, 0, 55, 49, 55, 55, 0, 55, 73.4, 0, 65.4, 49];
    const arpNotes = [220, 261.6, 329.6, 440, 329.6, 261.6, 220, 196];
    const s16 = step % 16;
    const b = bassNotes[s16];
    if (b) this._osc('triangle', b, t, 0.22, 0.5, this.musicGain);
    if (tier >= 2 && step % 2 === 0) {
      const n = arpNotes[((step / 2) | 0) % 8];
      this._osc('square', n * 2, t, 0.1, 0.06, this.musicGain);
    }
    if (tier >= 3 && step % 32 === 0) {
      [110, 164.8, 220].forEach(f => this._osc('sine', f, t, 1.8, 0.05, this.musicGain));
    }
    if (tier >= 4 && step % 2 === 1) this._noiseHat(t);
  }
  _noiseHat(t) {
    if (!this.ctx) return;
    const len = (0.03 * this.ctx.sampleRate) | 0;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 6000;
    const g = this.ctx.createGain(); g.gain.value = 0.12;
    src.connect(f); f.connect(g); g.connect(this.musicGain); src.start(t);
  }
}
