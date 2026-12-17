// Spatial-hash broad phase + SWEPT (segment vs circle) tests — no tunneling at low FPS.
import { CONFIG } from '../config.js';

// squared distance from point (px,py) to segment (x1,y1)-(x2,y2)
function segDist2(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const l2 = dx * dx + dy * dy || 1e-6;
  let t = ((px - x1) * dx + (py - y1) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  const cx = x1 + t * dx, cy = y1 + t * dy;
  return (px - cx) ** 2 + (py - cy) ** 2;
}

export class Collisions {
  constructor(E) { this.E = E; this.cell = 72; this.grid = new Map(); }
  _key(cx, cy) { return cx + ',' + cy; }
  _buildGrid() {
    this.grid.clear();
    for (const e of this.E.enemies) {
      if (!e.active || e.spawnT > 0) continue; // warping-in enemies are untouchable
      const k = this._key((e.x / this.cell) | 0, (e.y / this.cell) | 0);
      let arr = this.grid.get(k);
      if (!arr) { arr = []; this.grid.set(k, arr); }
      arr.push(e);
    }
  }
  _eachNear(x, y, fn) {
    const cx = (x / this.cell) | 0, cy = (y / this.cell) | 0;
    for (let gx = cx - 1; gx <= cx + 1; gx++) {
      for (let gy = cy - 1; gy <= cy + 1; gy++) {
        const arr = this.grid.get(this._key(gx, gy));
        if (arr) for (const e of arr) fn(e);
      }
    }
  }
  update() {
    const E = this.E, p = E.player;
    this._buildGrid();
    // player bullets vs enemies (+boss, +asteroids) — swept segment test
    for (const b of E.bullets) {
      if (!b.active) continue;
      let consumed = false;
      this._eachNear(b.x, b.y, e => {
        if (consumed || !e.active) return;
        if (b.hitSet && b.hitSet.has(e)) return;
        const rr = e.r + b.r;
        if (segDist2(e.x, e.y, b.px, b.py, b.x, b.y) < rr * rr) {
          const ang = Math.atan2(b.vy, b.vx);
          const dealt = e.damage(b.dmg, ang);
          if (dealt === 0) {
            E.particles.burst(b.x, b.y, '#ffd84d', 2, 100, 2, 0.2); // shield blocked
          } else {
            E.particles.burst(b.x, b.y, e.color, 3, 120, 2, 0.25);
            if (e.hp <= 0) E.killEnemy(e);
          }
          if (b.explosive > 0) { this._explode(b, e); consumed = true; return; }
          if (b.pierce > 0) { b.pierce--; if (b.hitSet) b.hitSet.add(e); }
          else if (b.ricochet > 0) {
            b.ricochet--;
            if (b.hitSet) b.hitSet.add(e);
            const t = b._nearest(E);
            if (t) {
              const sp = Math.hypot(b.vx, b.vy);
              const a = Math.atan2(t.y - b.y, t.x - b.x);
              b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp;
            } else consumed = true;
          } else consumed = true;
        }
      });
      // boss
      if (!consumed && E.boss.active) {
        const bo = E.boss, rr = bo.r + b.r;
        if (segDist2(bo.x, bo.y, b.px, b.py, b.x, b.y) < rr * rr) {
          bo.damage(b.dmg);
          E.particles.burst(b.x, b.y, CONFIG.colors.boss, 3, 120, 2, 0.25);
          if (bo.hp <= 0) E.killBoss();
          if (b.explosive > 0) { this._explode(b, bo); consumed = true; }
          else if (b.pierce > 0) b.pierce--;
          else consumed = true;
        }
      }
      // asteroids
      if (!consumed) {
        for (const o of E.events.objects) {
          if (o.kind !== 'asteroid' || !o.active) continue;
          const rr = o.r + b.r;
          if (segDist2(o.x, o.y, b.px, b.py, b.x, b.y) < rr * rr) {
            o.hp -= b.dmg;
            E.particles.burst(b.x, b.y, '#b8a88a', 3, 120, 2, 0.25);
            if (o.hp <= 0) {
              o.active = false;
              E.particles.burst(o.x, o.y, '#b8a88a', 18, 220, 4, 0.5);
              if (Math.random() < 0.4) E.spawnPickup('coin', o.x, o.y);
            }
            consumed = true; break;
          }
        }
      }
      if (consumed) b.active = false;
    }
    // enemy bullets vs player — swept (player dashes fast)
    if (p.alive) {
      for (const b of E.ebullets) {
        if (!b.active) continue;
        const rr = p.r + b.r;
        if (segDist2(p.x, p.y, b.px, b.py, b.x, b.y) < rr * rr) {
          b.active = false;
          p.damage(b.dmg);
        }
      }
      // enemies vs player (contact) — swept on the player's movement segment
      for (const e of E.enemies) {
        if (!e.active || e.spawnT > 0) continue;
        const rr = p.r + e.r;
        if (segDist2(e.x, e.y, p.px, p.py, p.x, p.y) < rr * rr) {
          if (e.type === 'kamikaze') e.explode(E);
          else { p.damage(e.dmg); e.hp = 0; E.killEnemy(e); }
        }
      }
      // boss contact
      if (E.boss.active) {
        const bo = E.boss, rr = p.r + bo.r;
        if (segDist2(bo.x, bo.y, p.px, p.py, p.x, p.y) < rr * rr) p.damage(20);
      }
    }
  }
  _explode(b, src) {
    const E = this.E;
    E.particles.burst(b.x, b.y, '#ffb347', 12, 240, 3, 0.4);
    E.particles.shockwave(b.x, b.y, '#ffb347', 60);
    E.audio.explosion(false);
    const R = 70;
    for (const e of E.enemies) {
      if (!e.active || e === src) continue;
      if ((e.x - b.x) ** 2 + (e.y - b.y) ** 2 < R * R) {
        e.damage(b.dmg * 0.6);
        if (e.hp <= 0) E.killEnemy(e);
      }
    }
    if (E.boss.active && E.boss !== src) {
      const bo = E.boss;
      if ((bo.x - b.x) ** 2 + (bo.y - b.y) ** 2 < (R + bo.r) ** 2) bo.damage(b.dmg * 0.6);
    }
  }
}
