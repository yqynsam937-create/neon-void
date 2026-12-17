// Engine: game loop (clamped dt), state machine, composition root, rendering.
// Performance: baked background (1 draw call), DPR cap + adaptive quality drop, batched stars.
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
    this.flashT = 0; this.flashColor = '#ffffff';
    this.bgCanvas = null; this._bgTheme = '';
    this.vignetteRed = null;
    this._dprDropped = false; this._slowFrames = 0; // adaptive quality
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
    this.stars = [[], [], []]; // parallax layers
    this.hooks = null;
    this._last = 0;
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'playing') this.pause(); });
    this._makeStars();
  }
  resize() {
    this.dpr = this._dprDropped ? 1 : Math.min(CONFIG.fx.dprCap, window.devicePixelRatio || 1);
    this.W = window.innerWidth; this.H = window.innerHeight;
    this.canvas.width = Math.round(this.W * this.dpr);
    this.canvas.height = Math.round(this.H * this.dpr);
    this.canvas.style.width = this.W + 'px';
    this.canvas.style.height = this.H + 'px';
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.player) {
      this.player.x = Math.max(this.player.r, Math.min(this.W - this.player.r, this.player.x));
      this.player.y = Math.max(this.player.r, Math.min(this.H - this.player.r, this.player.y));
    }
    this._makeStars();
    this._makeBackground();
    this._makeVignetteRed();
  }
  _makeStars() {
    this.stars = [[], [], []];
    const n = Math.round((this.W * this.H) / 9000);
    for (let i = 0; i < n; i++) {
      const l = (Math.random() * 3) | 0;
      this.stars[l].push({ x: Math.random() * this.W, y: Math.random() * this.H, s: 0.5 + l * 0.6 + Math.random() * 0.8, v: 12 + l * 22 + Math.random() * 20 });
    }
  }
  // One baked canvas: bg color + nebula blobs + grid + black vignette. Drawn once per frame.
  _makeBackground() {
    const c = document.createElement('canvas');
    c.width = Math.max(2, this.W >> 1); c.height = Math.max(2, this.H >> 1);
    const g = c.getContext('2d');
    g.fillStyle = this.theme.bg; g.fillRect(0, 0, c.width, c.height);
    const hues = ['rgba(60,40,160,0.20)', 'rgba(20,120,180,0.16)', 'rgba(160,40,120,0.12)', 'rgba(40,180,140,0.10)'];
    for (let i = 0; i < 5; i++) {
      const x = Math.random() * c.width, y = Math.random() * c.height, r = 120 + Math.random() * 220;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, hues[i % hues.length]); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
    }
    // grid
    g.strokeStyle = CONFIG.colors.grid; g.lineWidth = 1;
    const gs = 56;
    g.beginPath();
    for (let x = 0; x <= c.width; x += gs) { g.moveTo(x, 0); g.lineTo(x, c.height); }
    for (let y = 0; y <= c.height; y += gs) { g.moveTo(0, y); g.lineTo(c.width, y); }
    g.stroke();
    // vignette
    const r = Math.hypot(c.width, c.height) / 2;
    const vg = g.createRadialGradient(c.width / 2, c.height / 2, r * 0.55, c.width / 2, c.height / 2, r);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.5)');
    g.fillStyle = vg; g.fillRect(0, 0, c.width, c.height);
    this.bgCanvas = c;
    this._bgTheme = this.theme.bg;
  }
  _makeVignetteRed() {
    const c = document.createElement('canvas');
    c.width = Math.max(2, this.W >> 1); c.height = Math.max(2, this.H >> 1);
    const g = c.getContext('2d');
    const r = Math.hypot(c.width, c.height) / 2;
    const gr = g.createRadialGradient(c.width / 2, c.height / 2, r * 0.55, c.width / 2, c.height / 2, r);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(1, 'rgba(255,40,40,0.55)');
    g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
    this.vignetteRed = c;
  }
  start() { requestAnimationFrame(ts => this._loop(ts)); }
  _loop(ts) {
    requestAnimationFrame(t => this._loop(t));
    if (!this._last) this._last = ts;
    const rawDt = (ts - this._last) / 1000;
    this._last = ts;
    const dt = Math.min(rawDt, 1 / 30); // clamp
    // adaptive quality: sustained slow frames -> drop render resolution once
    if (!this._dprDropped && rawDt > 0.026) {
      if (++this._slowFrames > 90) { this._dprDropped = true; this.resize(); }
    } else {
      this._slowFrames = Math.max(0, this._slowFrames - 2);
    }
    this.camera.update(dt);
    if (this.flashT > 0) this.flashT -= dt;
    const scale = this.camera.timeScale;
    if (this.state === 'playing') this.update(dt * scale);
    else if (this.state === 'menu' || this.state === 'gameover') {
      this._bgUpdate(dt);
      if (this.state === 'menu' && this.player.alive) {
        // idle ship floating behind the menu
        this.player.x = this.W / 2;
        this.player.y = this.H * 0.40 + Math.sin(performance.now() / 600) * 8;
        this.player.vx = 0; this.player.vy = 0;
      }
    }
    else if (this.state === 'paused' && this.input.consumePause()) this.resume();
    this.render();
    this.hooks?.onHud?.();
  }
  _bgUpdate(dt) {
    for (const layer of this.stars) {
      for (const s of layer) { s.y += s.v * dt; if (s.y > this.H) { s.y = -2; s.x = Math.random() * this.W; } }
    }
    // ambient embers around the menu ship
    if (this.state === 'menu' && Math.random() < 0.25) {
      this.particles.embers(this.player.x + (Math.random() - 0.5) * 60, this.player.y + 30, this.theme.player, 1);
    }
    this.particles.update(dt);
  }
  update(dt) {
    this.time += dt;
    this._bgUpdate(dt);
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
    if (this._bgTheme !== this.theme.bg) this._makeBackground();
    if (this.bgCanvas) ctx.drawImage(this.bgCanvas, 0, 0, this.W, this.H);
    else { ctx.fillStyle = this.theme.bg; ctx.fillRect(0, 0, this.W, this.H); }
    ctx.save();
    this.camera.apply(ctx, this.W, this.H);
    this._drawStars(ctx);
    this.events.draw(ctx);
    for (const p of this.pickups) p.draw(ctx);
    for (const e of this.enemies) e.draw(ctx);
    if (this.boss.active) this.boss.draw(ctx);
    if (this.player.alive && this.state !== 'gameover') this.player.draw(ctx);
    // additive glow layer: bullets + particles
    ctx.globalCompositeOperation = 'lighter';
    for (const b of this.ebullets) b.draw(ctx, CONFIG.colors.ebullet);
    for (const b of this.bullets) b.draw(ctx, this.theme.bullet);
    this.particles.draw(ctx);
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
    // low-HP red vignette + damage flash (screen space)
    const p = this.player;
    if (this.state === 'playing' && p.alive && p.hp < 30 && this.vignetteRed) {
      ctx.globalAlpha = 0.3 + 0.25 * Math.sin(performance.now() / 160);
      ctx.drawImage(this.vignetteRed, 0, 0, this.W, this.H);
      ctx.globalAlpha = 1;
    }
    if (this.flashT > 0) {
      ctx.globalAlpha = Math.min(0.4, (this.flashT / 0.25) * 0.4);
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, this.W, this.H);
      ctx.globalAlpha = 1;
    }
    if (this.boss.active && this.state === 'playing') this._drawBossBar(ctx);
    if (this.input._touch && this.state === 'playing') this._drawTouchMarker(ctx);
  }
  _drawStars(ctx) {
    ctx.fillStyle = '#cfe4ff';
    for (let l = 0; l < 3; l++) {
      ctx.globalAlpha = 0.35 + l * 0.25;
      for (const s of this.stars[l]) ctx.fillRect(s.x, s.y, s.s, s.s);
    }
    ctx.globalAlpha = 1;
  }
  _drawBossBar(ctx) {
    const bo = this.boss;
    const w = Math.min(320, this.W * 0.7), x = (this.W - w) / 2, y = 64;
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(x, y, w, 8);
    ctx.fillStyle = CONFIG.colors.boss; ctx.fillRect(x, y, w * Math.max(0, bo.hp / bo.maxHp), 8);
    ctx.fillStyle = '#fff'; ctx.font = '700 11px ui-monospace, monospace'; ctx.textAlign = 'center';
    ctx.fillText('BOSS', this.W / 2, y - 6);
  }
  _drawTouchMarker(ctx) {
    const t = this.input._touch;
    const pulse = 1 + Math.sin(performance.now() / 200) * 0.15;
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(t.x, t.y, 22 * pulse, 0, 6.283); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.arc(t.x, t.y, 4, 0, 6.283); ctx.fill();
  }
  // --- state actions ---
  setState(s) {
    this.state = s;
    this.input.dashQueued = false; this.input.bombQueued = false; this.input.pauseQueued = false;
    this.hooks?.onState?.(s);
  }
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
  toMenu() { this.player.reset(); this.setState('menu'); }
  gameOver() {
    this.setState('gameover');
    this.audio.explosion(true);
    this.camera.shake(18); this.camera.punch(0.94);
    this.flashT = 0.4; this.flashColor = '#ffffff';
    this.particles.burst(this.player.x, this.player.y, this.theme.player, 40, 320, 4, 0.8);
    this.particles.shockwave(this.player.x, this.player.y, this.theme.player, 140);
    this.particles.flash(this.player.x, this.player.y, this.theme.player, 120, 0.35);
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
    if (navigator.vibrate) navigator.vibrate([30, 40, 30]);
    this.camera.shake(14); this.camera.hitStop(0.06); this.camera.punch(1.1);
    this.flashT = 0.25; this.flashColor = '#ffe066';
    this.particles.shockwave(p.x, p.y, '#ffe066', CONFIG.player.bombRadius);
    this.particles.flash(p.x, p.y, '#ffe066', CONFIG.player.bombRadius * 0.7, 0.3);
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
    const col = (CONFIG.enemy[type] || CONFIG.enemy.drone).color;
    this.particles.shockwave(x, y, col, 42); // warp-in portal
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
    const before = this.combo.mult;
    this.combo.addKill();
    if (this.combo.mult > before) {
      this.particles.text(this.player.x, this.player.y - 30, 'x' + this.combo.mult + '!', '#ff4dd8', 20);
      this.audio.milestone();
    }
    this.addScore(e.score, e.x, e.y);
    this.particles.burst(e.x, e.y, e.color, 16, 240, 3, 0.5);
    this.particles.shockwave(e.x, e.y, e.color, 50);
    this.particles.flash(e.x, e.y, e.color, 46, 0.2);
    this.camera.shake(3);
    // hit-stop only on chunky kills — constant hit-stop feels like stutter
    if (e.maxHp >= 40) this.camera.hitStop(0.035);
    else if (Math.random() < 0.25) this.camera.hitStop(0.015);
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
    else if (roll < 0.19) this.spawnPickup('risk', e.x, e.y);
  }
  killBoss() {
    const bo = this.boss;
    bo.active = false;
    this.kills++;
    this.addScore(CONFIG.boss.score, bo.x, bo.y);
    this.particles.burst(bo.x, bo.y, CONFIG.colors.boss, 50, 380, 5, 0.9);
    this.particles.shockwave(bo.x, bo.y, CONFIG.colors.boss, 180);
    this.particles.flash(bo.x, bo.y, CONFIG.colors.boss, 150, 0.4);
    this.camera.shake(16); this.camera.hitStop(0.12); this.camera.punch(1.12);
    this.audio.explosion(true);
    for (const b of this.ebullets) b.active = false;
    for (let i = 0; i < 6; i++) this.spawnPickup('coin', bo.x + (Math.random() - 0.5) * 120, bo.y + (Math.random() - 0.5) * 120);
    this.spawnPickup('heart', bo.x, bo.y);
  }
}
