export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('dustline-muted') === '1';
  }
  unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) this.ctx = new Ctx();
    }
    if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {});
  }
  setMuted(value) {
    this.muted = Boolean(value);
    localStorage.setItem('dustline-muted', this.muted ? '1' : '0');
  }
  tone(freq, duration, type = 'square', volume = 0.03, slide = 0) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }
  jump() { this.tone(245, 0.09, 'square', 0.018, 180); }
  slide() { this.tone(320, 0.11, 'triangle', 0.018, -150); }
  collect() { this.tone(620, 0.1, 'square', 0.024, 260); setTimeout(() => this.tone(900, 0.1, 'square', 0.017, 130), 55); }
  hit() { this.tone(150, 0.23, 'sawtooth', 0.035, -90); }
  start() { this.tone(330, 0.11, 'square', 0.02, 200); setTimeout(() => this.tone(490, 0.14, 'square', 0.02, 240), 100); }
}
