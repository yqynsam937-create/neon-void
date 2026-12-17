// Engine: game loop (clamped dt), state machine, composition root, rendering.
import { CONFIG } from '../config.js';
import { Pool } from './pool.js';
import { Camera } from './camera.js';
import { Particles } from './particles.js';
import { AudioEngine } from './audio.js';
import { Input } from './input.js';
import { Player } from '../entities/player.js';
import { Bullet } from '../entities/bullet.js';
import { Enemy } from '../entities/enemy.js';
import { Boss } from '../entities/boss.js';
import { Pickup } from '../entities/pickup.js';
import { Combo } from '../systems/combo.js';
import { WaveDirector } from '../systems/waves.js';
import { Spawner } from '../systems/spawner.js';
import { Upgrades } from '../systems/upgrades.js';
import { Collisions } from '../systems/collisions.js';
import { Progression } from '../systems/progression.js';
import { EventManager } from '../entities/event.js';
import { loadBest, saveBest, loadSettings, saveSettings } from './storage.js';

export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.W = 0; this.H = 0; this.dpr = 1;
    this.state = 'menu';
    this.time = 0;
    this.score = 0; this.best = loadBest(); this.kills = 0;
    this.settings = loadSettings();
    this.theme = { player: CONFIG.colors.player, bullet: CONFIG.colors.bullet, bg: CONFIG.colors.bg, accent: CONFIG.colors.player };
    this.camera = new Camera();
    this.particles = new Particles(this);
    this.audio = new AudioEngine();
    this.audio.setEnabled(!this.settings.mute);
    this.input = new Input(canvas, { onAny: () => this.audio.init() });
    this.resize();
    this.player = new Player(this);
    this.enemies = []; this.bullets = []; this.ebullets = []; this.pickups = [];
    this.bulletPool = new Pool(() => new Bullet(), b => b.reset());
    this.ebulletPool = new Pool(() => new Bullet(), b => b.reset());
    this.enemyPool = new Pool(() => new Enemy(), e => e.reset());
    this.pickupPool = new Pool(() => new Pickup(), p => p.reset());
    this.boss = new Boss();
    this.combo = new Combo();
    this.spawner = new Spawner(this);
    this.waves = new WaveDirector(this);
    this.upgrades = new Upgrades(this);
    this.collisions = new Collisions(this);
    this.progression = new Progression(this);
    this.events = new EventManager(this);
    this.stars = [];
    this.hooks = null;
    this._last = 0;
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'playing') this.pause(); });
    this._makeStars();
  }
  resize() {
    this.dpr = Math.min(CONFIG.perf.maxDpr, window.devicePixelRatio || 1);
    this.W = window.innerWidth; this.H = window.innerHeight;
    this.canvas.width = Math.round(this.W * this.dpr);
    this.canvas.height = Math.round(this.H * this.dpr);
    this.canvas.style.width = this.W + 'px';
    this.canvas.style.height = this.H + 'px';
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this._makeStars();
  }
  _makeStars() {
    this.stars = [];
    const n = Math.round((this.W * this.H) / 9000);
    for (let i = 0; i < n; i++) this.stars.push({ x: Math.random() * this.W, y: Math.random() * this.H, s: Math.random() * 1.8 + 0.4, v: 12 + Math.random() * 40 });
  }
  start() { requestAnimationFrame(ts => this._loop(ts)); }
  _loop(ts) {
    requestAnimationFrame(t => this._loop(t));
    if (!this._last) this._last = ts;
    let dt = (ts - this._last) / 1000;
    this._last = ts;
    dt = Math.min(dt, 1 / 30); // clamp
    this.camera.update(dt);
    const scale = this.camera.timeScale;
    if (this.state === 'playing') this.update(dt * scale);
    else if (this.state === 'menu' || this.state === 'gameover') this._bgUpdate(dt);
    this.render();
    this.hooks?.onHud?.();
  }
  _bgUpdate(dt) {
    for (const s of this.stars) { s.y += s.v * dt; if (s.y > this.H) { s.y = -2; s.x = Math.random() * this.W; } }
  }
  update(dt) {
    this.time += dt;
    this._bgUpdate(dt);
    this.particles.update(dt);
    this.player.update(dt);
    if (this.input.consumeBomb()) this.bomb();
    if (this.input.consumePause()) this.pause();
    this.waves.update(dt);
    this.events.update(dt);
    for (const e of this.enemies) e.update(dt, this);
    if (this.boss.active) this.boss.update(dt, this);
    for (const b of this.bullets) b.update(dt, this);
    for (const b of this.ebullets) b.update(dt, this);
    for (const p of this.pickups) p.update(dt, this);
    this.combo.update(dt);
    this.collisions.update();
    this._cleanup();
  }
  _cleanup() {
    const sweep = (arr, pool) => {
      for (let i = arr.length - 1; i >= 0; i--) {
        if (!arr[i].active) { pool.release(arr[i]); arr.splice(i, 1); }
      }
    };
    sweep(this.bullets, this.bulletPool);
    sweep(this.ebullets, this.ebulletPool);
    sweep(this.enemies, this.enemyPool);
    sweep(this.pickups, this.pickupPool);
  }
  render() {
    const ctx = this.ctx;
    ctx.fillStyle = this.theme.bg;
    ctx.fillRect(0, 0, this.W, this.H);
    this._drawGrid(ctx);
    ctx.save();
    this.camera.apply(ctx);
    this._drawStars(ctx);
    this.events.draw(ctx);
    for (const p of this.pickups) p.draw(ctx);
    for (const e of this.enemies) e.draw(ctx);
    if (this.boss.active) this.boss.draw(ctx);
    for (const b of this.ebullets) b.draw(ctx, CONFIG.colors.ebullet);
    for (const b of this.bullets) b.draw(ctx, this.theme.bullet);
    if (this.state !== 'menu') this.player.draw(ctx);
    this.particles.draw(ctx);
    ctx.restore();
    if (this.boss.active && this.state === 'playing') this._drawBossBar(ctx);
    if (this.input._stick && this.state === 'playing') this._drawStick(ctx);
  }
  _drawGrid(ctx) {
    ctx.strokeStyle = CONFIG.colors.grid; ctx.lineWidth = 1;
    const g = 56;
    ctx.beginPath();
    for (let x = 0; x <= this.W; x += g) { ctx.moveTo(x, 0); ctx.lineTo(x, this.H); }
    for (let y = 0; y <= this.H; y += g) { ctx.moveTo(0, y); ctx.lineTo(this.W, y); }
    ctx.stroke();
  }
  _drawStars(ctx) {
    ctx.fillStyle = 'rgba(200,220,255,0.7)';
    for (const s of this.stars) ctx.fillRect(s.x, s.y, s.s, s.s);
  }
  _drawBossBar(ctx) {
    const bo = this.boss;
    const w = Math.min(320, this.W * 0.7), x = (this.W - w) / 2, y = 64;
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(x, y, w, 8);
    ctx.fillStyle = CONFIG.colors.boss; ctx.fillRect(x, y, w * Math.max(0, bo.hp / bo.maxHp), 8);
    ctx.fillStyle = '#fff'; ctx.font = '700 11px ui-monospace, monospace'; ctx.textAlign = 'center';
    ctx.fillText('BOSS', this.W / 2, y - 6);
  }
  _drawStick(ctx) {
    const s = this.input._stick;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(s.sx, s.sy, 46, 0, 6.283); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.arc(s.x, s.y, 18, 0, 6.283); ctx.fill();
  }
  // --- state actions ---
  setState(s) { this.state = s; this.hooks?.onState?.(s); }
  startGame() {
    this.audio.init();
    this.score = 0; this.kills = 0; this.time = 0;
    this.player.reset();
    this.bulletPool.releaseAll(); this.ebulletPool.releaseAll(); this.enemyPool.releaseAll(); this.pickupPool.releaseAll();
    this.enemies.length = 0; this.bullets.length = 0; this.ebullets.length = 0; this.pickups.length = 0;
    this.boss.reset(); this.combo.reset(); this.events.reset(); this.particles.clear();
    this.waves.reset();
    this.progression.onWave(1);
    this.setState('playing');
    this.waves.start();
  }
  pause() { if (this.state === 'playing') { this.setState('paused'); this.audio.ui(); } }
  resume() { if (this.state === 'paused') { this.setState('playing'); this.audio.ui(); } }
  toMenu() { this.setState('menu'); }
  gameOver() {
    this.setState('gameover');
    this.audio.explosion(true);
    this.camera.shake(18);
    this.particles.burst(this.player.x, this.player.y, this.theme.player, 40, 320, 4, 0.8);
    this.particles.shockwave(this.player.x, this.player.y, this.theme.player, 140);
    if (this.score > this.best) { this.best = this.score; saveBest(this.best); }
    this.settings.bestCombo = Math.max(this.settings.bestCombo, this.combo.best);
    this.settings.bestWave = Math.max(this.settings.bestWave, this.waves.wave);
    saveSettings(this.settings);
  }
  openUpgrades() {
    if (this.state !== 'playing') return;
    this.setState('upgrade');
    const list = this.upgrades.roll3();
    this.hooks?.onUpgrade?.(list);
  }
  applyUpgrade(u) {
    this.upgrades.apply(u);
    this.setState('playing');
    if (this.waves.waveComplete) this.waves.nextWave();
    this.waves.waveComplete = false;
  }
  bomb() {
    const p = this.player;
    if (this.state !== 'playing' || !p.alive || p.bombs <= 0) return;
    p.bombs--;
    this.audio.bomb();
    this.camera.shake(14); this.camera.hitStop(0.06);
    this.particles.shockwave(p.x, p.y, '#ffe066', CONFIG.player.bombRadius);
    this.particles.burst(p.x, p.y, '#ffe066', 30, 380, 4, 0.6);
    for (const b of this.ebullets) { if (Math.hypot(b.x - p.x, b.y - p.y) < CONFIG.player.bombRadius) b.active = false; }
    for (const e of [...this.enemies]) {
      if (Math.hypot(e.x - p.x, e.y - p.y) < CONFIG.player.bombRadius) {
        e.damage(CONFIG.player.bombDamage);
        if (e.hp <= 0) this.killEnemy(e);
      }
    }
    if (this.boss.active && Math.hypot(this.boss.x - p.x, this.boss.y - p.y) < CONFIG.player.bombRadius + this.boss.r) {
      this.boss.damage(CONFIG.player.bombDamage);
      if (this.boss.hp <= 0) this.killBoss();
    }
  }
  // --- spawning ---
  spawnEnemy(type, x, y) {
    if (this.enemies.length >= CONFIG.perf.maxEnemies) return;
    const e = this.enemyPool.obtain();
    e.spawn(type, x, y, this.waves.hpMul(), this.waves.spMul());
    this.enemies.push(e);
  }
  spawnBoss(variant) { this.boss.spawn(variant, this.waves.wave, this); }
  spawnPickup(kind, x, y) {
    const p = this.pickupPool.obtain();
    p.spawn(kind, x, y);
    this.pickups.push(p);
  }
  fireBullet(x, y, angle, speed, dmg, opts) {
    if (this.bullets.length >= CONFIG.perf.maxBullets) return;
    const b = this.bulletPool.obtain();
    b.spawn(x, y, angle, speed, dmg, opts);
    this.bullets.push(b);
  }
  efire(x, y, angle, speed, dmg) {
    if (this.ebullets.length >= CONFIG.perf.maxEbullets) return;
    const b = this.ebulletPool.obtain();
    b.spawn(x, y, angle, speed, dmg, { friendly: false, life: 4, r: 5 });
    this.ebullets.push(b);
  }
  // --- combat results ---
  addScore(base, x, y) {
    const pts = base * this.combo.mult;
    this.score += pts;
    if (x !== undefined) this.particles.text(x, y - 10, '+' + pts, '#ffe066', 14);
  }
  killEnemy(e) {
    if (!e.active) return;
    e.active = false;
    this.kills++;
    this.combo.addKill();
    this.addScore(e.score, e.x, e.y);
    this.particles.burst(e.x, e.y, e.color, 16, 240, 3, 0.5);
    this.particles.shockwave(e.x, e.y, e.color, 50);
    this.camera.shake(3); this.camera.hitStop(0.03);
    this.audio.explosion(false);
    if (e.type === 'splitter') {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + Math.random();
        this.spawnEnemy('mini', e.x + Math.cos(a) * 16, e.y + Math.sin(a) * 16);
      }
    }
    const roll = Math.random();
    if (roll < 0.10) this.spawnPickup('coin', e.x, e.y);
    else if (roll < 0.13) this.spawnPickup('heart', e.x, e.y);
    else if (roll < 0.15) this.spawnPickup('bomb', e.x, e.y);
    else if (roll < 0.17) this.spawnPickup('upgrade', e.x, e.y);
  }
  killBoss() {
    const bo = this.boss;
    bo.active = false;
    this.kills++;
    this.addScore(CONFIG.boss.score, bo.x, bo.y);
    this.particles.burst(bo.x, bo.y, CONFIG.colors.boss, 50, 380, 5, 0.9);
    this.particles.shockwave(bo.x, bo.y, CONFIG.colors.boss, 180);
    this.camera.shake(16); this.camera.hitStop(0.12);
    this.audio.explosion(true);
    for (const b of this.ebullets) b.active = false;
    for (let i = 0; i < 6; i++) this.spawnPickup('coin', bo.x + (Math.random() - 0.5) * 120, bo.y + (Math.random() - 0.5) * 120);
    this.spawnPickup('heart', bo.x, bo.y);
  }
}
