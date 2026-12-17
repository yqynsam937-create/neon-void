// Surprise events every 20-30s: swarm, asteroids, mines, black hole, treasure wave.
import { CONFIG } from '../config.js';
import { glowSprite, drawGlow } from '../core/sprites.js';

class Asteroid {
  constructor(x, y, vx, vy, r, hp) {
    this.kind = 'asteroid';
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.r = r; this.hp = hp; this.rot = Math.random() * 6; this.active = true;
    this.craters = [
      { x: -r * 0.3, y: -r * 0.2, r: r * 0.22 },
      { x: r * 0.25, y: r * 0.3, r: r * 0.16 },
      { x: r * 0.1, y: -r * 0.45, r: r * 0.12 },
    ];
  }
  update(dt, E) {
    this.x += this.vx * dt; this.y += this.vy * dt; this.rot += dt * 0.5;
    if (this.x < -60 || this.y < -60 || this.x > E.W + 60 || this.y > E.H + 60) this.active = false;
    const p = E.player;
    if (Math.hypot(p.x - this.x, p.y - this.y) < p.r + this.r) {
      p.damage(14);
      this.active = false;
      E.particles.burst(this.x, this.y, '#b8a88a', 16, 200, 4, 0.5);
    }
  }
  draw(ctx) {
    ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(this.rot);
    ctx.strokeStyle = '#b8a88a'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const rr = this.r * (0.75 + ((i * 37) % 10) / 22);
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.stroke();
    ctx.strokeStyle = 'rgba(184,168,138,0.5)'; ctx.lineWidth = 1;
    for (const cr of this.craters) { ctx.beginPath(); ctx.arc(cr.x, cr.y, cr.r, 0, 6.283); ctx.stroke(); }
    ctx.restore();
  }
}

class Mine {
  constructor(x, y) { this.kind = 'mine'; this.x = x; this.y = y; this.r = 9; this.t = 0; this.active = true; this.blink = 5; }
  update(dt, E) {
    this.t += dt;
    const p = E.player;
    const d = Math.hypot(p.x - this.x, p.y - this.y);
    this.blink = d < 120 ? 16 : 5; // blinks faster as you approach
    if (d < 64) {
      this.active = false;
      E.particles.burst(this.x, this.y, '#ff5d5d', 24, 300, 4, 0.5);
      E.particles.shockwave(this.x, this.y, '#ff5d5d', 90);
      E.particles.flash(this.x, this.y, '#ff5d5d', 80, 0.25);
      E.camera.shake(8); E.audio.explosion(false);
      if (d < 60) p.damage(18);
    }
  }
  draw(ctx) {
    const pulse = 1 + Math.sin(this.t * this.blink) * 0.2;
    drawGlow(ctx, glowSprite('#ff5d5d'), this.x, this.y, this.r * 4, 0.35);
    ctx.save(); ctx.translate(this.x, this.y);
    ctx.strokeStyle = '#ff5d5d'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, this.r * pulse, 0, 6.283); ctx.stroke();
    ctx.fillStyle = '#ff5d5d'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, 6.283); ctx.fill();
    ctx.restore();
  }
}

class BlackHole {
  constructor(x, y) { this.kind = 'hole'; this.x = x; this.y = y; this.r = 34; this.t = 0; this.dur = 6; this.active = true; this.tickT = 0; }
  update(dt, E) {
    this.t += dt;
    if (this.t >= this.dur) { this.active = false; return; }
    const p = E.player;
    const dx = p.x - this.x, dy = p.y - this.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 260) {
      const pull = 240 * (1 - d / 260);
      p.x -= (dx / d) * pull * dt; p.y -= (dy / d) * pull * dt;
      for (const e of E.enemies) {
        const ex = e.x - this.x, ey = e.y - this.y, ed = Math.hypot(ex, ey) || 1;
        if (ed < 260) { e.x -= (ex / ed) * pull * dt; e.y -= (ey / ed) * pull * dt; }
      }
    }
    this.tickT -= dt;
    if (this.tickT <= 0) {
      this.tickT = 0.5;
      E.particles.trail(this.x + (Math.random() - 0.5) * 60, this.y + (Math.random() - 0.5) * 60, '#b26bff', 3);
    }
    if (d < this.r + p.r) p.damage(6);
  }
  draw(ctx) {
    drawGlow(ctx, glowSprite('#b26bff'), this.x, this.y, this.r * 5, 0.5);
    ctx.save(); ctx.translate(this.x, this.y);
    const k = 1 - this.t / this.dur;
    ctx.strokeStyle = `rgba(178,107,255,${0.7 * k})`; ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(0, 0, this.r + i * 10 + Math.sin(this.t * 4 + i) * 3, this.t * 2 + i, this.t * 2 + i + 4.2); ctx.stroke();
    }
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(0, 0, this.r * 0.5, 0, 6.283); ctx.fill();
    ctx.restore();
  }
}

export class EventManager {
  constructor(E) { this.E = E; this.objects = []; this.nextT = CONFIG.wave.eventMin; }
  reset() { this.objects.length = 0; this.nextT = CONFIG.wave.eventMin + Math.random() * 6; }
  update(dt) {
    const E = this.E;
    if (E.state !== 'playing') return;
    this.nextT -= dt;
    if (this.nextT <= 0) {
      this.trigger();
      this.nextT = CONFIG.wave.eventMin + Math.random() * (CONFIG.wave.eventMax - CONFIG.wave.eventMin);
    }
    for (let i = this.objects.length - 1; i >= 0; i--) {
      const o = this.objects[i];
      o.update(dt, E);
      if (!o.active) this.objects.splice(i, 1);
    }
  }
  trigger() {
    const E = this.E;
    const kinds = ['swarm', 'asteroids', 'mines', 'blackhole', 'treasure'];
    const kind = kinds[(Math.random() * kinds.length) | 0];
    E.particles.text(E.W / 2, E.H * 0.3, kind.toUpperCase() + '!', '#ffe066', 22);
    E.audio.warn();
    if (kind === 'swarm') {
      for (let i = 0; i < 10; i++) {
        const side = (Math.random() * 4) | 0;
        const x = side === 0 ? -20 : side === 1 ? E.W + 20 : Math.random() * E.W;
        const y = side === 2 ? -20 : side === 3 ? E.H + 20 : Math.random() * E.H;
        E.spawnEnemy('drone', x, y);
      }
    } else if (kind === 'asteroids') {
      for (let i = 0; i < 7; i++) {
        const fromTop = Math.random() < 0.7;
        const x = fromTop ? Math.random() * E.W : -30;
        const y = fromTop ? -30 : Math.random() * E.H;
        const vx = fromTop ? (Math.random() - 0.5) * 60 : 90 + Math.random() * 60;
        const vy = fromTop ? 110 + Math.random() * 90 : (Math.random() - 0.5) * 60;
        this.objects.push(new Asteroid(x, y, vx, vy, 16 + Math.random() * 14, 30));
      }
    } else if (kind === 'mines') {
      for (let i = 0; i < 9; i++) {
        // never spawn a mine on top of the player
        let x = 0, y = 0, tries = 0;
        do {
          x = 40 + Math.random() * (E.W - 80);
          y = 40 + Math.random() * (E.H - 80);
          tries++;
        } while (Math.hypot(E.player.x - x, E.player.y - y) < 90 && tries < 6);
        this.objects.push(new Mine(x, y));
      }
    } else if (kind === 'blackhole') {
      this.objects.push(new BlackHole(E.W * (0.3 + Math.random() * 0.4), E.H * (0.25 + Math.random() * 0.3)));
    } else if (kind === 'treasure') {
      const cx = E.W / 2, cy = E.H * 0.35;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        E.spawnPickup('coin', cx + Math.cos(a) * 70, cy + Math.sin(a) * 70);
      }
      E.spawnPickup('heart', cx, cy);
    }
  }
  draw(ctx) { for (const o of this.objects) o.draw(ctx); }
  clear() { this.objects.length = 0; }
}
