import { W, H, COLLISION_Z, clamp } from './constants.js';
import { laneX, roadY } from './renderer.js';

const BEST_KEY = 'dustline-best-v1';

export class Game {
  constructor(renderer, sound, hooks = {}) {
    this.renderer = renderer;
    this.sound = sound;
    this.hooks = hooks;
    this.best = this.readBest();
    this.state = 'menu';
    this.reset();
    this.state = 'menu';
    this.lastHud = '';
  }

  readBest() {
    try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; }
  }

  reset() {
    this.distance = 0;
    this.score = 0;
    this.shards = 0;
    this.lives = 3;
    this.combo = 0;
    this.comboTimer = 0;
    this.lane = 1;
    this.visualLane = 1;
    this.jumpTimer = 0;
    this.jumpDuration = 0.64;
    this.slideTimer = 0;
    this.hurtTimer = 0;
    this.shake = 0;
    this.spawnTimer = 0.72;
    this.spawnCount = 0;
    this.randomSeed = 415;
    this.objects = [];
    this.particles = [];
    this.elapsed = 0;
    this.timeSinceHud = 0;
    this.nearMiss = 0;
  }

  random() {
    let x = this.randomSeed | 0;
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    this.randomSeed = x | 0;
    return ((x >>> 0) / 4294967296);
  }

  start() {
    this.reset();
    this.state = 'playing';
    this.sound?.unlock();
    this.sound?.start();
    this.hooks.onState?.(this.state);
    this.hooks.onHud?.(this.getHud());
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.hooks.onState?.(this.state);
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.hooks.onState?.(this.state);
  }

  setLane(lane) {
    if (this.state !== 'playing') return;
    this.lane = clamp(Math.round(lane), 0, 2);
  }

  laneFromX(x) {
    const normalized = clamp(x / W, 0, 0.999);
    this.setLane(Math.floor(normalized * 3));
  }

  moveLane(delta) { this.setLane(this.lane + delta); }

  jump() {
    if (this.state !== 'playing' || this.jumpTimer > 0.08 || this.slideTimer > 0.08) return;
    this.jumpTimer = this.jumpDuration;
    this.sound?.jump();
  }

  slide() {
    if (this.state !== 'playing' || this.jumpTimer > 0.08) return;
    this.slideTimer = 0.52;
    this.sound?.slide();
  }

  spawnObject() {
    this.spawnCount++;
    const roll = this.random();
    let type;
    // A collectible every third-ish beat keeps the route inviting; hazards teach three distinct responses.
    if (this.spawnCount % 4 === 0 || roll < 0.18) type = 'spark';
    else if (roll < 0.48) type = 'crate';
    else if (roll < 0.74) type = 'rift';
    else type = 'beam';

    let lane = Math.floor(this.random() * 3);
    const previous = this.objects[this.objects.length - 1];
    // Do not stack unavoidable hazards in the same lane at the same depth.
    if (previous && previous.type !== 'spark' && type !== 'spark' && lane === previous.lane) lane = (lane + 1 + Math.floor(this.random() * 2)) % 3;
    this.objects.push({ type, lane, z: 0.015, checked: false, seed: this.random() * 20 });
  }

  burst(x, y, color, count = 9) {
    for (let i = 0; i < count; i++) {
      const a = Math.PI * 2 * (i / count) + this.random() * 0.4;
      const speed = 12 + this.random() * 32;
      this.particles.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 10, life: 0.45 + this.random() * 0.25, maxLife: 0.7, size: this.random() > 0.55 ? 2 : 1, color });
    }
    if (this.particles.length > 70) this.particles.splice(0, this.particles.length - 70);
  }

  update(dt) {
    dt = Math.min(0.04, Math.max(0, dt));
    this.elapsed += dt;
    if (this.state === 'playing') {
      const pace = Math.min(1, this.distance / 1600);
      const speed = 0.38 + pace * 0.22;
      this.distance += dt * (24 + pace * 18);
      this.score = Math.floor(this.distance * 1.15) + this.shards * 100 * Math.max(1, Math.floor(1 + this.combo / 3));

      this.spawnTimer -= dt;
      const interval = Math.max(0.62, 1.08 - pace * 0.25);
      if (this.spawnTimer <= 0) {
        this.spawnObject();
        this.spawnTimer += interval + this.random() * 0.16;
      }

      this.visualLane += (this.lane - this.visualLane) * Math.min(1, dt * 13);
      this.jumpTimer = Math.max(0, this.jumpTimer - dt);
      this.slideTimer = Math.max(0, this.slideTimer - dt);
      this.hurtTimer = Math.max(0, this.hurtTimer - dt);
      this.shake = Math.max(0, this.shake - dt);
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer === 0) this.combo = 0;

      for (let i = 0; i < this.objects.length; i++) {
        const obj = this.objects[i];
        obj.z += speed * dt;
        if (obj.checked || obj.z < COLLISION_Z) continue;
        obj.checked = true;
        if (obj.lane !== this.lane) continue;
        const x = laneX(obj.lane, Math.min(obj.z, 1));
        const y = roadY(Math.min(obj.z, 1));
        if (obj.type === 'spark') {
          this.collect(x, y - 8);
        } else if ((obj.type === 'rift' && this.jumpTimer > 0.08) || (obj.type === 'beam' && this.slideTimer > 0.08)) {
          this.nearMiss++;
          this.burst(x, y - 5, '#74d2bd', 4);
        } else {
          this.hit(x, y - 9);
        }
      }

      for (let i = this.objects.length - 1; i >= 0; i--) if (this.objects[i].z > 1.16) this.objects.splice(i, 1);
      this.score = Math.floor(this.distance * 1.15) + this.shards * 100 * Math.max(1, Math.floor(1 + this.combo / 3));
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += 34 * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    this.timeSinceHud += dt;
    if (this.timeSinceHud > 0.12) {
      this.timeSinceHud = 0;
      this.publishHud();
    }
  }

  collect(x, y) {
    this.shards++;
    this.combo = Math.min(15, this.combo + 1);
    this.comboTimer = 2.8;
    this.burst(x, y, '#ffd878', 12);
    this.sound?.collect();
    try { navigator.vibrate?.(12); } catch {}
  }

  hit(x, y) {
    if (this.hurtTimer > 0) return;
    this.lives--;
    this.combo = 0;
    this.comboTimer = 0;
    this.hurtTimer = 1.05;
    this.shake = 0.2;
    this.score = Math.max(0, this.score - 40);
    this.burst(x, y, '#f07b64', 13);
    this.sound?.hit();
    try { navigator.vibrate?.([18, 25, 18]); } catch {}
    if (this.lives <= 0) this.end();
  }

  end() {
    this.state = 'gameover';
    this.best = Math.max(this.best, this.score);
    try { localStorage.setItem(BEST_KEY, String(this.best)); } catch {}
    this.hooks.onState?.(this.state);
    this.publishHud();
  }

  getHud() {
    return {
      score: this.score,
      best: this.best,
      distance: Math.floor(this.distance),
      shards: this.shards,
      lives: this.lives,
      combo: this.combo,
      pace: Math.min(5, Math.floor(this.distance / 360) + 1),
    };
  }

  publishHud() {
    const data = this.getHud();
    const key = JSON.stringify(data);
    if (key !== this.lastHud) {
      this.lastHud = key;
      this.hooks.onHud?.(data);
    }
  }

  render(time) { this.renderer.render(this, time); }
}
