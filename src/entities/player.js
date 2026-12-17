// Player ship: finger-tracking movement, dash with i-frames + afterimages, bomb, auto-fire, orbitals, shield.
// NOTE: damage stat is `dmg` — `damage()` is the method. Never name a stat `damage`.
import { CONFIG } from '../config.js';
import { glowSprite, drawGlow } from '../core/sprites.js';

export class Player {
  constructor(E) {
    this.E = E;
    this.reset();
  }
  reset() {
    const P = CONFIG.player;
    this.x = this.px = this.E.W / 2; this.y = this.py = this.E.H * 0.72;
    this.vx = 0; this.vy = 0; this.r = P.radius;
    this.hp = P.maxHp; this.maxHp = P.maxHp;
    this.fireRate = P.fireRate; this.dmg = P.damage;
    this.projectiles = 1; this.pierce = 0; this.homing = 0.6; this.ricochet = 0; this.explosive = 0;
    this.orbitals = 0; this.orbitalT = 0;
    this.magnet = P.magnetRadius; this.slowAura = 0;
    this.bombs = P.bombs; this.maxBombs = 3;
    this.dashCd = 0; this.dashT = 0; this.iframes = 0; this.dashDx = 0; this.dashDy = -1;
    this.hitCd = 0;
    this.fireT = 0; this.shieldT = 0; this.shieldCd = 0; this.alive = true;
    this.flashT = 0; this.trailT = 0;
    this.ghosts = []; // dash afterimages {x, y, life}
  }
  get invulnerable() { return this.iframes > 0 || this.dashT > 0 || this.hitCd > 0; }
  update(dt) {
    const E = this.E, P = CONFIG.player, inp = E.input;
    if (!this.alive) return;
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.iframes = Math.max(0, this.iframes - dt);
    this.hitCd = Math.max(0, this.hitCd - dt);
    this.flashT = Math.max(0, this.flashT - dt);
    // decay dash ghosts
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      this.ghosts[i].life -= dt;
      if (this.ghosts[i].life <= 0) this.ghosts.splice(i, 1);
    }
    const mv = inp.getMove(this); // keyboard wins, else ship follows the finger
    // dash trigger
    if (inp.consumeDash() && this.dashCd <= 0 && this.dashT <= 0) {
      this.dashT = P.dashTime; this.dashCd = P.dashCooldown;
      let dx = mv.x, dy = mv.y;
      if (Math.hypot(dx, dy) < 0.1) { dx = 0; dy = -1; }
      const l = Math.hypot(dx, dy);
      this.dashDx = dx / l; this.dashDy = dy / l;
      E.audio.dash();
      if (navigator.vibrate) navigator.vibrate(8);
      E.particles.burst(this.x, this.y, E.theme.player, 8, 120, 3, 0.3);
    }
    this.px = this.x; this.py = this.y; // previous pos for swept collision
    if (this.dashT > 0) {
      this.dashT -= dt;
      this.vx = this.dashDx * P.dashSpeed; this.vy = this.dashDy * P.dashSpeed;
      this.ghosts.push({ x: this.x, y: this.y, life: 0.28 });
      if (this.ghosts.length > 14) this.ghosts.shift();
      E.particles.trail(this.x, this.y, E.theme.player, 5);
    } else {
      this.vx = mv.x * P.speed; this.vy = mv.y * P.speed;
    }
    this.x += this.vx * dt; this.y += this.vy * dt;
    this.x = Math.max(this.r, Math.min(E.W - this.r, this.x));
    this.y = Math.max(this.r, Math.min(E.H - this.r, this.y));
    // engine trail
    this.trailT -= dt;
    if (this.trailT <= 0) { this.trailT = 0.03; E.particles.trail(this.x, this.y + this.r * 0.8, '#ff9d4d', 3); }
    // auto-fire at nearest enemy
    this.fireT -= dt;
    if (this.fireT <= 0) {
      const target = this._nearestEnemy();
      if (target) {
        this.fireT = 1 / this.fireRate;
        this._fireAt(target);
        E.audio.shoot();
      } else {
        this.fireT = 0.08;
      }
    }
    // orbital drones
    if (this.orbitals > 0) {
      this.orbitalT -= dt;
      if (this.orbitalT <= 0) {
        this.orbitalT = 0.5;
        for (let i = 0; i < this.orbitals; i++) {
          const a = E.time * 2.4 + (i / this.orbitals) * Math.PI * 2;
          const ox = this.x + Math.cos(a) * 34, oy = this.y + Math.sin(a) * 34;
          const t = this._nearestEnemyFrom(ox, oy);
          if (t) E.fireBullet(ox, oy, Math.atan2(t.y - oy, t.x - ox), P.bulletSpeed, this.dmg * 0.7, {});
        }
      }
    }
    // shield bubble recharge
    if (this.shieldCd > 0) { this.shieldCd -= dt; if (this.shieldCd <= 0) this.shieldT = 1.2; }
    if (this.shieldT > 0) this.shieldT -= dt;
  }
  _nearestEnemy() { return this._nearestEnemyFrom(this.x, this.y); }
  _nearestEnemyFrom(x, y) {
    const E = this.E; let best = null, bd = CONFIG.player.aimRange ** 2;
    for (const e of E.enemies) { const d = (e.x - x) ** 2 + (e.y - y) ** 2; if (d < bd) { bd = d; best = e; } }
    if (E.boss && E.boss.active) { const d = (E.boss.x - x) ** 2 + (E.boss.y - y) ** 2; if (d < bd) { bd = d; best = E.boss; } }
    return best;
  }
  _fireAt(target) {
    const E = this.E, P = CONFIG.player;
    // lead the target: aim where it will be when the bullet arrives
    const dist = Math.hypot(target.x - this.x, target.y - this.y);
    const tt = dist / P.bulletSpeed;
    const tx = target.x + (target.vx || 0) * tt, ty = target.y + (target.vy || 0) * tt;
    const base = Math.atan2(ty - this.y, tx - this.x);
    const n = this.projectiles;
    const spreadStep = 0.14;
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * spreadStep;
      E.fireBullet(this.x, this.y - this.r * 0.5, a, P.bulletSpeed, this.dmg, {
        pierce: this.pierce, homing: this.homing, ricochet: this.ricochet, explosive: this.explosive,
      });
    }
    // muzzle flash
    E.particles.flash(this.x + Math.cos(base) * this.r, this.y - this.r * 0.5 + Math.sin(base) * this.r, E.theme.bullet, 22, 0.08);
  }
  damage(amount) {
    const E = this.E;
    if (!this.alive || this.invulnerable) return false;
    if (this.shieldT > 0) {
      this.shieldT = 0; this.shieldCd = 8;
      E.particles.shockwave(this.x, this.y, '#4df3ff', 60);
      E.audio.hit();
      return false;
    }
    this.hp -= amount;
    this.hitCd = CONFIG.player.hitCd; // brief mercy window — no instant melt
    this.flashT = 0.18;
    E.combo.reset();
    E.camera.shake(10); E.camera.hitStop(0.05);
    E.audio.hit();
    if (E.settings.vibration && navigator.vibrate) navigator.vibrate(60);
    if (!E.settings.reduceFlash) { E.particles.shockwave(this.x, this.y, '#ffffff', 70); E.flashT = 0.16; E.flashColor = '#ff3b30'; }
    E.particles.burst(this.x, this.y, '#ff5d5d', 14, 200, 3, 0.4);
    if (this.hp <= 0) { this.hp = 0; this.alive = false; E.gameOver(); }
    return true;
  }
  heal(n) { this.hp = Math.min(this.maxHp, this.hp + n); }
  _hullPath(ctx) {
    const r = this.r;
    ctx.beginPath();
    ctx.moveTo(0, -r - 3); ctx.lineTo(r * 0.85, r * 0.75); ctx.lineTo(0, r * 0.35); ctx.lineTo(-r * 0.85, r * 0.75);
    ctx.closePath();
  }
  draw(ctx) {
    if (!this.alive) return;
    const E = this.E;
    const c = E.theme.player;
    // dash afterimages
    for (const g of this.ghosts) {
      ctx.save(); ctx.translate(g.x, g.y);
      ctx.globalAlpha = (g.life / 0.28) * 0.5;
      ctx.strokeStyle = c; ctx.lineWidth = 2;
      this._hullPath(ctx); ctx.stroke();
      ctx.restore();
    }
    const blink = this.iframes > 0 && ((E.time * 20) | 0) % 2 === 0;
    ctx.save(); ctx.translate(this.x, this.y);
    // banking tilt toward horizontal velocity
    const tilt = Math.max(-0.35, Math.min(0.35, this.vx / 900));
    ctx.rotate(tilt);
    if (blink) ctx.globalAlpha = 0.45;
    // engine glow + flame
    drawGlow(ctx, glowSprite('#ff9d4d'), 0, this.r * 0.9, 34, 0.8);
    const fl = 9 + Math.sin(E.time * 42) * 3 + Math.random() * 4;
    ctx.fillStyle = '#ff9d4d';
    ctx.beginPath(); ctx.moveTo(-4, this.r * 0.7); ctx.lineTo(0, this.r * 0.7 + fl); ctx.lineTo(4, this.r * 0.7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe9c8';
    ctx.beginPath(); ctx.moveTo(-2, this.r * 0.7); ctx.lineTo(0, this.r * 0.7 + fl * 0.55); ctx.lineTo(2, this.r * 0.7); ctx.closePath(); ctx.fill();
    // hull
    ctx.strokeStyle = c; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
    this._hullPath(ctx); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(0, -2, 2.6, 0, 6.283); ctx.fill();
    // shield bubble: rotating hex ring
    if (this.shieldT > 0) {
      ctx.strokeStyle = 'rgba(77,243,255,0.85)'; ctx.lineWidth = 2;
      ctx.setLineDash([10, 7]); ctx.lineDashOffset = -E.time * 40;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + E.time * 1.5;
        const px = Math.cos(a) * (this.r + 10), py = Math.sin(a) * (this.r + 10);
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.closePath(); ctx.stroke();
      ctx.setLineDash([]);
    }
    // dash cooldown arc
    if (this.dashCd > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, this.r + 5, -Math.PI / 2, -Math.PI / 2 + (1 - this.dashCd / CONFIG.player.dashCooldown) * Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }
}
