// Pooled bullet (player + enemy). Supports pierce, homing, ricochet, explosive. Glow-sprite rendering.
import { CONFIG } from '../config.js';
import { glowSprite, drawGlow } from '../core/sprites.js';

export class Bullet {
  constructor() { this.reset(); }
  reset() {
    this.active = false;
    this.x = 0; this.y = 0; this.vx = 0; this.vy = 0;
    this.r = CONFIG.player.bulletRadius;
    this.dmg = 10; this.pierce = 0; this.homing = 0; this.ricochet = 0; this.explosive = 0;
    this.life = 0; this.hitSet = null; this.friendly = true;
  }
  spawn(x, y, angle, speed, dmg, opts) {
    const o = opts || {};
    this.x = x; this.y = y;
    this.vx = Math.cos(angle) * speed; this.vy = Math.sin(angle) * speed;
    this.dmg = dmg;
    this.pierce = o.pierce || 0; this.homing = o.homing || 0;
    this.ricochet = o.ricochet || 0; this.explosive = o.explosive || 0;
    this.r = o.r || CONFIG.player.bulletRadius;
    this.life = o.life || CONFIG.player.bulletLife;
    this.friendly = o.friendly !== false;
    this.hitSet = (this.pierce > 0 || this.ricochet > 0) ? new Set() : null;
    this.active = true;
  }
  update(dt, E) {
    if (!this.active) return;
    this.life -= dt;
    if (this.life <= 0) { this.active = false; return; }
    if (this.homing > 0 && this.friendly) {
      const t = this._nearest(E);
      if (t) {
        const want = Math.atan2(t.y - this.y, t.x - this.x);
        const cur = Math.atan2(this.vy, this.vx);
        let d = want - cur;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        const turn = this.homing * dt;
        const na = cur + Math.max(-turn, Math.min(turn, d));
        const sp = Math.hypot(this.vx, this.vy);
        this.vx = Math.cos(na) * sp; this.vy = Math.sin(na) * sp;
      }
    }
    this.x += this.vx * dt; this.y += this.vy * dt;
    if (this.x < -30 || this.y < -30 || this.x > E.W + 30 || this.y > E.H + 30) this.active = false;
  }
  _nearest(E) {
    let best = null, bd = 1e9;
    for (const e of E.enemies) { const d = (e.x - this.x) ** 2 + (e.y - this.y) ** 2; if (d < bd) { bd = d; best = e; } }
    if (E.boss && E.boss.active) { const d = (E.boss.x - this.x) ** 2 + (E.boss.y - this.y) ** 2; if (d < bd) best = E.boss; }
    return best;
  }
  draw(ctx, color) {
    if (!this.active) return;
    const spr = glowSprite(color);
    // motion trail ghosts
    drawGlow(ctx, spr, this.x - this.vx * 0.018, this.y - this.vy * 0.018, this.r * 7, 0.35);
    drawGlow(ctx, spr, this.x - this.vx * 0.036, this.y - this.vy * 0.036, this.r * 5, 0.18);
    drawGlow(ctx, spr, this.x, this.y, this.r * 5.5, 0.95);
    // hot core
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(this.x, this.y, this.r * 0.45, 0, 6.283); ctx.fill();
  }
}
