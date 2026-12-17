// Particle system: sparks, shockwaves, floating score text. Single array, splice on death.
import { CONFIG } from '../config.js';

export class Particles {
  constructor(E) {
    this.E = E;
    this.list = []; // {x,y,vx,vy,life,maxLife,size,color,drag,kind,text,maxR}
  }
  burst(x, y, color, count, speed, size, life) {
    const cap = CONFIG.perf.maxParticles;
    for (let i = 0; i < count && this.list.length < cap; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random() * 0.7);
      this.list.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: 0, maxLife: life * (0.6 + Math.random() * 0.7),
        size: size * (0.6 + Math.random() * 0.8), color, drag: 2.2, kind: 'dot',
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
  text(x, y, str, color, size) {
    this.list.push({ x, y, vx: 0, vy: -46, life: 0, maxLife: 0.9, size: size || 15, color: color || '#fff', kind: 'text', text: str, drag: 0 });
  }
  update(dt) {
    const l = this.list;
    for (let i = l.length - 1; i >= 0; i--) {
      const p = l[i];
      p.life += dt;
      if (p.life >= p.maxLife) { l.splice(i, 1); continue; }
      const d = Math.max(0, 1 - (p.drag || 0) * dt);
      p.vx *= d; p.vy *= d;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
  }
  draw(ctx) {
    for (const p of this.list) {
      const k = 1 - p.life / p.maxLife;
      ctx.globalAlpha = Math.max(0, k);
      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color; ctx.lineWidth = 3 * k + 1;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size + (p.maxR - p.size) * (p.life / p.maxLife), 0, 6.283); ctx.stroke();
      } else if (p.kind === 'text') {
        ctx.fillStyle = p.color; ctx.font = `700 ${p.size}px ui-monospace, monospace`;
        ctx.textAlign = 'center'; ctx.fillText(p.text, p.x, p.y);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * k), 0, 6.283); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
  clear() { this.list.length = 0; }
}
