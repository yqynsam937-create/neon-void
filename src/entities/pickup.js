// Pickups: coins, hearts, bombs, upgrade stars, risk boxes. Magnet attraction to player.
import { CONFIG } from '../config.js';
import { glowSprite, drawGlow } from '../core/sprites.js';

const KIND_COLOR = {
  coin: CONFIG.colors.coin, heart: CONFIG.colors.heart, bomb: '#ffe066',
  upgrade: CONFIG.colors.upgrade, risk: '#ff5d5d',
};

export class Pickup {
  constructor() { this.reset(); }
  reset() {
    this.active = false; this.kind = 'coin';
    this.x = 0; this.y = 0; this.vx = 0; this.vy = 0;
    this.r = 10; this.t = 0; this.life = 12;
  }
  spawn(kind, x, y) {
    this.kind = kind; this.x = x; this.y = y;
    this.vx = (Math.random() - 0.5) * 60; this.vy = (Math.random() - 0.5) * 60;
    this.r = kind === 'coin' ? 8 : 12;
    this.t = Math.random() * 6; this.life = 12; this.active = true;
  }
  update(dt, E) {
    if (!this.active) return;
    this.t += dt; this.life -= dt;
    if (this.life <= 0) { this.active = false; return; }
    const p = E.player;
    const dx = p.x - this.x, dy = p.y - this.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < p.magnet) {
      const pull = CONFIG.coin.magnetSpeed * (1 - d / p.magnet) + 120;
      this.vx += (dx / d) * pull * dt * 3; this.vy += (dy / d) * pull * dt * 3;
    } else {
      this.vx *= 0.98; this.vy *= 0.98;
    }
    this.x += this.vx * dt; this.y += this.vy * dt;
    if (d < p.r + this.r + 4) this.collect(E);
  }
  collect(E) {
    this.active = false;
    const p = E.player;
    if (this.kind === 'coin') {
      E.addScore(CONFIG.coin.score, this.x, this.y);
      E.audio.pickup();
      E.particles.burst(this.x, this.y, CONFIG.colors.coin, 5, 90, 2, 0.3);
    } else if (this.kind === 'heart') {
      p.heal(25);
      E.particles.text(this.x, this.y, '+25', '#ff6b9d', 16);
      E.audio.pickup();
    } else if (this.kind === 'bomb') {
      p.bombs = Math.min(p.maxBombs, p.bombs + 1);
      E.particles.text(this.x, this.y, '+BOMB', '#ffe066', 15);
      E.audio.pickup();
    } else if (this.kind === 'upgrade') {
      E.waves.waveComplete = false;
      E.openUpgrades();
    } else if (this.kind === 'risk') {
      E.waves.waveComplete = false;
      E.openUpgrades();
      E.spawner.spawnMinions(this.x, this.y, 'drone', 4);
    }
  }
  draw(ctx) {
    if (!this.active) return;
    const blink = this.life < 3 && ((this.t * 8) | 0) % 2 === 0;
    const col = KIND_COLOR[this.kind] || '#fff';
    const bobY = Math.sin(this.t * 4) * 3;
    drawGlow(ctx, glowSprite(col), this.x, this.y + bobY, this.r * 4.5, blink ? 0.2 : 0.55);
    ctx.save(); ctx.translate(this.x, this.y + bobY);
    ctx.globalAlpha = blink ? 0.4 : 1;
    if (this.kind === 'coin') {
      ctx.fillStyle = CONFIG.colors.coin;
      ctx.beginPath(); ctx.arc(0, 0, this.r, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(0, 0, this.r * 0.45, 0, 6.283); ctx.fill();
    } else if (this.kind === 'heart') {
      ctx.fillStyle = CONFIG.colors.heart;
      ctx.beginPath(); ctx.arc(-4, -2, 5, 0, 6.283); ctx.arc(4, -2, 5, 0, 6.283); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.lineTo(0, 9); ctx.closePath(); ctx.fill();
    } else if (this.kind === 'bomb') {
      ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.arc(0, 2, 8, 0, 6.283); ctx.fill();
      ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -6); ctx.quadraticCurveTo(6, -12, 10, -8); ctx.stroke();
    } else {
      // upgrade / risk star (spinning)
      ctx.rotate(this.t * 2);
      ctx.strokeStyle = col; ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const rr = i % 2 ? 5 : 11;
        const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.closePath(); ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, 3, 0, 6.283); ctx.fill();
    }
    ctx.restore();
  }
}
