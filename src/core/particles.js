// Particle system: sparks (streaks), dots (fast fillRect), embers, shockwaves, flashes, floating text.
import { CONFIG } from '../config.js';
import { glowSprite, drawGlow } from './sprites.js';

export class Particles {
  constructor(E) {
    this.E = E;
    this.list = []; // {x,y,vx,vy,life,maxLife,size,color,drag,grav,kind,text,maxR}
    this._font = '';
  }
  burst(x, y, color, count, speed, size, life) {
    const cap = CONFIG.perf.maxParticles;
    if (this.E._dprDropped) count = Math.max(1, Math.round(count * 0.5)); // low-FX mode
    for (let i = 0; i < count && this.list.length < cap; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random() * 0.7);
      const spark = Math.random() < 0.55;
      this.list.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: 0, maxLife: life * (0.6 + Math.random() * 0.7),
        size: size * (0.6 + Math.random() * 0.8), color, drag: 2.2,
        kind: spark ? 'spark' : 'dot',
      });
    }
  }
  embers(x, y, color, count) {
    const cap = CONFIG.perf.maxParticles;
    for (let i = 0; i < count && this.list.length < cap; i++) {
      this.list.push({
        x: x + (Math.random() - 0.5) * 24, y: y + (Math.random() - 0.5) * 24,
        vx: (Math.random() - 0.5) * 40, vy: -30 - Math.random() * 60,
        life: 0, maxLife: 0.6 + Math.random() * 0.6,
        size: 2 + Math.random() * 2.5, color, drag: 0.4, grav: -60, kind: 'ember',
      });
    }
  }
  trail(x, y, color, size) {
    if (this.list.length >= CONFIG.perf.maxParticles) return;
    this.list.push({
      x, y, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30,
      life: 0, maxLife: 0.35, size, color, drag: 1, kind: 'dot',
    });
  }
  shockwave(x, y, color, maxR) {
    this.list.push({ x, y, vx: 0, vy: 0, life: 0, maxLife: 0.4, size: 6, color, kind: 'ring', maxR: maxR || 90 });
  }
  flash(x, y, color, maxR, life) {
    this.list.push({ x, y, vx: 0, vy: 0, life: 0, maxLife: life || 0.22, size: 10, color, kind: 'flash', maxR: maxR || 60 });
  }
  text(x, y, str, color, size) {
    this.list.push({ x, y, vx: 0, vy: -46, life: 0, maxLife: 0.9, size: size || 15, color: color || '#fff', kind: 'text', text: str, drag: 0 });
  }
  update(dt) {
    const l = this.list;
    for (let i = l.length - 1; i >= 0; i--) {
      const p = l[i];
      p.life += dt;
      if (p.life >= p.maxLife) { l.splice(i, 1); continue; }
      if (p.grav) p.vy += p.grav * dt;
      const d = Math.max(0, 1 - (p.drag || 0) * dt);
      p.vx *= d; p.vy *= d;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
  }
  draw(ctx) {
    for (const p of this.list) {
      const k = 1 - p.life / p.maxLife;
      if (p.kind === 'ring') {
        ctx.globalAlpha = Math.max(0, k);
        ctx.strokeStyle = p.color; ctx.lineWidth = 3 * k + 1;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size + (p.maxR - p.size) * (p.life / p.maxLife), 0, 6.283); ctx.stroke();
      } else if (p.kind === 'text') {
        ctx.globalAlpha = Math.max(0, k);
        const f = `700 ${p.size}px ui-monospace, monospace`;
        if (f !== this._font) { ctx.font = f; this._font = f; }
        ctx.fillStyle = p.color;
        ctx.textAlign = 'center'; ctx.fillText(p.text, p.x, p.y);
      } else if (p.kind === 'flash') {
        const size = p.maxR * 2 * (p.life / p.maxLife);
        drawGlow(ctx, glowSprite(p.color), p.x, p.y, Math.max(4, size), k);
      } else if (p.kind === 'spark') {
        ctx.globalAlpha = Math.max(0, k);
        ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(1, p.size * 0.5 * k); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); ctx.stroke();
      } else {
        // dot + ember: fillRect is much cheaper than arc
        ctx.globalAlpha = Math.max(0, k * (p.kind === 'ember' ? (0.6 + 0.4 * Math.sin(p.life * 30)) : 1));
        ctx.fillStyle = p.color;
        const s = Math.max(1, p.size * 2 * k);
        ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
      }
    }
    ctx.globalAlpha = 1;
  }
  clear() { this.list.length = 0; }
}
