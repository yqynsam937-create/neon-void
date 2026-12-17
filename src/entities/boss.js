// Three bosses, three phases each. Patterns: radial burst, spiral streams, laser sweep + summons.
import { CONFIG } from '../config.js';

export class Boss {
  constructor() { this.reset(); }
  reset() {
    this.active = false; this.variant = 0;
    this.x = 0; this.y = 0; this.hp = 1; this.maxHp = 1;
    this.r = CONFIG.boss.radius;
    this.t = 0; this.phase = 1; this.fireT = 0; this.summonT = 0;
    this.angle = 0; this.flashT = 0; this.enterT = 0;
    this.spiralA = 0; this.laserA = 0;
  }
  spawn(variant, wave, E) {
    this.variant = variant; this.active = true;
    this.x = E.W / 2; this.y = -60; this.enterT = 1.6;
    this.maxHp = this.hp = CONFIG.boss.baseHp + wave * CONFIG.boss.hpPerWave;
    this.t = 0; this.phase = 1; this.fireT = 1.2; this.summonT = 4; this.flashT = 0;
    this.spiralA = 0; this.laserA = 0;
    E.audio.warn();
  }
  damage(amount) { this.hp -= amount; this.flashT = 0.06; return amount; }
  update(dt, E) {
    if (!this.active) return;
    this.t += dt; this.flashT = Math.max(0, this.flashT - dt);
    const p = E.player;
    if (this.enterT > 0) { this.enterT -= dt; this.y += (E.H * 0.22 - this.y) * Math.min(1, dt * 2.2); return; }
    const frac = this.hp / this.maxHp;
    this.phase = frac > 0.66 ? 1 : frac > 0.33 ? 2 : 3;
    // hover + sway
    this.x += Math.sin(this.t * (0.5 + this.phase * 0.25)) * 60 * dt;
    this.y = E.H * 0.22 + Math.sin(this.t * 0.9) * 26;
    this.x = Math.max(this.r + 10, Math.min(E.W - this.r - 10, this.x));
    const aim = Math.atan2(p.y - this.y, p.x - this.x);
    this.angle = aim;
    const rate = [1.6, 1.15, 0.8][this.phase - 1];
    this.fireT -= dt;
    if (this.fireT <= 0) {
      this.fireT = rate;
      if (this.variant === 0) this._radial(E, aim);
      else if (this.variant === 1) this._spiral(E);
      else this._eclipse(E, aim);
    }
    if (this.variant === 1 || this.variant === 2) {
      this.summonT -= dt;
      if (this.summonT <= 0) {
        this.summonT = this.phase === 3 ? 5 : 7;
        E.spawner.spawnMinions(this.x, this.y, this.variant === 1 ? 'drone' : 'shooter', 3);
      }
    }
    if (this.variant === 2) this.laserA += dt * (0.5 + this.phase * 0.3);
  }
  _radial(E, aim) {
    const n = 10 + this.phase * 4;
    const off = this.t;
    for (let i = 0; i < n; i++) E.efire(this.x, this.y, off + (i / n) * Math.PI * 2, 190, 12);
    for (let i = -1; i <= 1; i++) E.efire(this.x, this.y, aim + i * 0.16, 300, 12);
    E.audio.eshoot();
  }
  _spiral(E) {
    const arms = 2 + (this.phase >= 2 ? 1 : 0);
    for (let i = 0; i < arms; i++) E.efire(this.x, this.y, this.spiralA + (i / arms) * Math.PI * 2, 210, 12);
    this.spiralA += 0.42;
    E.audio.eshoot();
  }
  _eclipse(E, aim) {
    for (let i = -1; i <= 1; i++) E.efire(this.x, this.y, aim + i * 0.2, 320, 12);
    E.efire(this.x, this.y, this.laserA, 240, 12);
    E.efire(this.x, this.y, this.laserA + Math.PI, 240, 12);
    E.audio.eshoot();
  }
  draw(ctx) {
    if (!this.active) return;
    const c = this.flashT > 0 ? '#ffffff' : CONFIG.colors.boss;
    ctx.save(); ctx.translate(this.x, this.y);
    ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.lineJoin = 'round';
    const r = this.r;
    ctx.rotate(this.t * 0.6);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rr = i % 2 ? r * 0.7 : r;
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.stroke();
    ctx.rotate(-this.t * 1.2);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.45, 0, 6.283); ctx.stroke();
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, 0, 5, 0, 6.283); ctx.fill();
    ctx.restore();
    // laser sweep visual for variant 2
    if (this.variant === 2 && this.enterT <= 0) {
      ctx.save(); ctx.strokeStyle = 'rgba(178,107,255,0.35)'; ctx.lineWidth = 3;
      for (const off of [0, Math.PI]) {
        ctx.beginPath(); ctx.moveTo(this.x, this.y);
        ctx.lineTo(this.x + Math.cos(this.laserA + off) * 700, this.y + Math.sin(this.laserA + off) * 700);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}
