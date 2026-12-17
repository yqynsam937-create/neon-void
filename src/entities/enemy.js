// Six enemy types with distinct behaviors: Drone, Shooter, Splitter, Kamikaze, Shielder, Sniper.
// NOTE: contact stat is `dmg` — `damage()` is the method. Never name a stat `damage`.
import { CONFIG } from '../config.js';
import { glowSprite, drawGlow } from '../core/sprites.js';

export class Enemy {
  constructor() { this.reset(); }
  reset() {
    this.active = false; this.type = 'drone';
    this.x = 0; this.y = 0; this.vx = 0; this.vy = 0;
    this.hp = 1; this.maxHp = 1; this.r = 12; this.speed = 100;
    this.score = 50; this.dmg = 10; this.color = '#fff';
    this.t = 0; this.fireT = 0; this.state = 0; this.stateT = 0; this.flashT = 0;
    this.angle = 0; this.shieldAngle = 0; this.spawnT = 0; this.phase = 0; this.recoil = 0;
  }
  spawn(type, x, y, hpMul, spMul) {
    const cfg = CONFIG.enemy[type] || CONFIG.enemy.drone;
    this.type = type; this.x = x; this.y = y; this.vx = 0; this.vy = 0;
    this.maxHp = this.hp = Math.round(cfg.hp * hpMul);
    this.r = cfg.radius; this.speed = cfg.speed * spMul;
    this.score = cfg.score; this.dmg = cfg.damage; this.color = cfg.color;
    this.t = Math.random() * 10; this.fireT = 1 + Math.random() * 1.5;
    this.state = 0; this.stateT = 0; this.flashT = 0; this.active = true;
    this.spawnT = CONFIG.fx.spawnWarp; this.phase = Math.random() * 6.28; this.recoil = 0;
  }
  update(dt, E) {
    if (!this.active) return;
    const p = E.player;
    this.t += dt; this.flashT = Math.max(0, this.flashT - dt);
    if (this.spawnT > 0) this.spawnT -= dt;
    this.recoil = Math.max(0, this.recoil - dt * 6);
    const dx = p.x - this.x, dy = p.y - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist, uy = dy / dist;
    const slow = p.slowAura > 0 && dist < 190 ? 0.65 : 1;
    switch (this.type) {
      case 'drone': case 'mini': case 'splitter': {
        // organic wobble perpendicular to seek direction
        const wob = Math.sin(this.t * 3 + this.phase) * 22;
        this.vx = (ux * this.speed + -uy * wob) * slow;
        this.vy = (uy * this.speed + ux * wob) * slow;
        this.angle = Math.atan2(dy, dx);
        break;
      }
      case 'shooter': {
        const want = 250;
        const dir = dist > want + 30 ? 1 : dist < want - 30 ? -1 : 0;
        const strafe = Math.sin(this.t * 1.3) * 0.6;
        this.vx = (ux * dir + -uy * strafe) * this.speed * slow;
        this.vy = (uy * dir + ux * strafe) * this.speed * slow;
        this.angle = Math.atan2(dy, dx);
        this.fireT -= dt;
        if (this.fireT <= 0 && dist < 460 && this.spawnT <= 0) {
          this.fireT = 2.1; this.recoil = 1;
          E.efire(this.x, this.y, Math.atan2(dy, dx), 240, 10);
          E.audio.eshoot();
        }
        break;
      }
      case 'kamikaze': {
        const accel = this.state === 1 ? 2.2 : 1;
        this.vx += ux * this.speed * accel * dt * 2.2;
        this.vy += uy * this.speed * accel * dt * 2.2;
        const sp = Math.hypot(this.vx, this.vy), max = this.speed * (this.state === 1 ? 1.9 : 1.15);
        if (sp > max) { this.vx = this.vx / sp * max; this.vy = this.vy / sp * max; }
        if (dist < 90 && this.state === 0) { this.state = 1; this.stateT = 0.45; }
        if (this.state === 1) {
          this.stateT -= dt;
          if (Math.random() < 0.4) E.particles.trail(this.x, this.y, this.color, 3);
          if (this.stateT <= 0) { this.explode(E); return; }
        }
        this.angle = Math.atan2(this.vy, this.vx);
        break;
      }
      case 'shielder':
        this.vx = ux * this.speed * slow; this.vy = uy * this.speed * slow;
        this.shieldAngle = Math.atan2(dy, dx); // shield faces the player
        this.angle = this.shieldAngle;
        break;
      case 'sniper': {
        const want = 380;
        const dir = dist > want + 40 ? 1 : dist < want - 40 ? -1 : 0;
        this.vx = ux * dir * this.speed * slow; this.vy = uy * dir * this.speed * slow;
        this.angle = Math.atan2(dy, dx);
        if (this.state === 0) {
          this.fireT -= dt;
          if (this.fireT <= 0 && dist < 560 && this.spawnT <= 0) { this.state = 1; this.stateT = 0.8; E.audio.warn(); }
        } else if (this.state === 1) {
          this.stateT -= dt;
          if (this.stateT <= 0) { this.state = 0; this.fireT = 2.6; E.efire(this.x, this.y, Math.atan2(p.y - this.y, p.x - this.x), 520, 16); E.audio.eshoot(); }
        }
        break;
      }
    }
    this.x += this.vx * dt; this.y += this.vy * dt;
    this.x = Math.max(-40, Math.min(E.W + 40, this.x));
    this.y = Math.max(-40, Math.min(E.H + 40, this.y));
  }
  explode(E) {
    const p = E.player;
    E.particles.burst(this.x, this.y, this.color, 22, 260, 4, 0.5);
    E.particles.shockwave(this.x, this.y, this.color, 80);
    E.particles.flash(this.x, this.y, this.color, 70, 0.25);
    E.camera.shake(6); E.audio.explosion(false);
    const d = Math.hypot(p.x - this.x, p.y - this.y);
    if (d < 70) p.damage(this.dmg);
    this.active = false;
  }
  damage(amount, bulletAngle) {
    // Shielder: frontal arc blocks bullets arriving from the shield side.
    if (this.type === 'shielder' && bulletAngle !== undefined) {
      let d = bulletAngle - (this.shieldAngle + Math.PI);
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      if (Math.abs(d) < 1.15) { this.flashT = 0.08; return 0; }
    }
    this.hp -= amount; this.flashT = 0.08;
    return amount;
  }
  draw(ctx) {
    if (!this.active) return;
    const c = this.flashT > 0 ? '#ffffff' : this.color;
    const warp = CONFIG.fx.spawnWarp;
    const k = this.spawnT > 0 ? 1 - this.spawnT / warp : 1;
    // warp-in ring
    if (this.spawnT > 0) {
      ctx.save();
      ctx.globalAlpha = this.spawnT / warp;
      ctx.strokeStyle = this.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(this.x, this.y, this.r * (2.2 - k * 1.2), 0, 6.283); ctx.stroke();
      ctx.restore();
    }
    drawGlow(ctx, glowSprite(this.color), this.x, this.y, this.r * 4.2, 0.28 * k);
    ctx.save(); ctx.translate(this.x, this.y);
    const sc = 0.3 + 0.7 * (1 - Math.pow(1 - k, 3)); // ease-out scale-in
    ctx.scale(sc, sc);
    // shooter recoil offset
    if (this.recoil > 0) ctx.translate(-Math.cos(this.angle) * this.recoil * 3, -Math.sin(this.angle) * this.recoil * 3);
    ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.lineJoin = 'round';
    const r = this.r;
    switch (this.type) {
      case 'drone': case 'mini': {
        ctx.rotate(this.angle);
        ctx.beginPath(); ctx.moveTo(r, 0); ctx.lineTo(-r * 0.7, r * 0.7); ctx.lineTo(-r * 0.7, -r * 0.7); ctx.closePath(); ctx.stroke();
        break;
      }
      case 'shooter': {
        ctx.rotate(this.angle);
        ctx.strokeRect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6);
        ctx.beginPath(); ctx.moveTo(r * 0.8, 0); ctx.lineTo(r * 1.5, 0); ctx.stroke();
        break;
      }
      case 'splitter': {
        ctx.rotate(this.t * 1.5);
        ctx.beginPath();
        for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const px = Math.cos(a) * r, py = Math.sin(a) * r; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
        ctx.closePath(); ctx.stroke();
        break;
      }
      case 'kamikaze': {
        const pulse = this.state === 1 ? 1 + Math.sin(this.t * 40) * 0.25 : 1;
        ctx.beginPath(); ctx.arc(0, 0, r * pulse, 0, 6.283); ctx.stroke();
        ctx.beginPath();
        for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + this.t * 3; ctx.moveTo(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6); ctx.lineTo(Math.cos(a) * r * 1.25, Math.sin(a) * r * 1.25); }
        ctx.stroke();
        break;
      }
      case 'shielder': {
        ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.283); ctx.stroke();
        ctx.rotate(this.shieldAngle);
        ctx.globalAlpha = 0.75 + 0.25 * Math.sin(this.t * 6);
        ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, r + 5, -1.15, 1.15); ctx.stroke();
        ctx.globalAlpha = 1;
        break;
      }
      case 'sniper': {
        ctx.rotate(this.angle);
        ctx.beginPath(); ctx.moveTo(r * 1.4, 0); ctx.lineTo(-r * 0.6, r * 0.8); ctx.lineTo(-r * 0.6, -r * 0.8); ctx.closePath(); ctx.stroke();
        break;
      }
    }
    ctx.restore();
    // sniper telegraph (animated dashes)
    if (this.type === 'sniper' && this.state === 1) {
      ctx.save(); ctx.strokeStyle = 'rgba(255,93,93,0.5)'; ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]); ctx.lineDashOffset = -this.t * 40;
      ctx.beginPath(); ctx.moveTo(this.x, this.y); ctx.lineTo(this.x + Math.cos(this.angle) * 600, this.y + Math.sin(this.angle) * 600); ctx.stroke();
      ctx.restore();
    }
    // hp bar for tanky enemies
    if (this.maxHp >= 40 && this.hp < this.maxHp) {
      const w = r * 2, h = 3;
      ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(this.x - r, this.y - r - 8, w, h);
      ctx.fillStyle = this.color; ctx.fillRect(this.x - r, this.y - r - 8, w * (this.hp / this.maxHp), h);
    }
  }
}
