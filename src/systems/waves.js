// Dynamic Wave Director: budget-based waves, performance-adjusted tension, bosses every 5 waves.
import { CONFIG } from '../config.js';

const UNLOCKS = [
  [1, ['drone']],
  [2, ['drone', 'shooter']],
  [3, ['drone', 'shooter', 'splitter']],
  [4, ['drone', 'shooter', 'splitter', 'kamikaze']],
  [6, ['drone', 'shooter', 'splitter', 'kamikaze', 'shielder']],
  [7, ['drone', 'shooter', 'splitter', 'kamikaze', 'shielder', 'sniper']],
];
function typesForWave(w) {
  let list = ['drone'];
  for (const [min, types] of UNLOCKS) if (w >= min) list = types;
  return list;
}
const COSTS = { drone: 1, shooter: 2, splitter: 2, kamikaze: 2, shielder: 3, sniper: 3 };

export class WaveDirector {
  constructor(E) { this.E = E; this.reset(); }
  reset() {
    this.wave = 0; this.queue = []; this.spawnT = 0; this.betweenT = 0;
    this.bossIndex = 0; this.perf = 1; this.waveStartKills = 0;
    this.waveComplete = false;
  }
  start() { this.nextWave(); }
  nextWave() {
    const E = this.E, W = CONFIG.wave;
    // measure the PREVIOUS wave's performance before resetting the counter
    const prevKills = E.kills - this.waveStartKills;
    const hpFrac = E.player.hp / E.player.maxHp;
    this.perf = Math.max(0.75, Math.min(1.35, 0.9 + prevKills * 0.015 - (1 - hpFrac) * 0.15));
    this.wave++;
    this.waveComplete = false;
    this.waveStartKills = E.kills;
    const isBoss = this.wave % W.bossEvery === 0;
    if (isBoss) {
      this.bossIndex++;
      const variant = (this.bossIndex - 1) % 3;
      E.spawnBoss(variant);
      E.particles.text(E.W / 2, E.H * 0.3, '⚠ BOSS ⚠', '#ff5d5d', 26);
      this.queue = [];
    } else {
      const budget = Math.round(W.baseBudget * Math.pow(W.budgetGrowth, this.wave - 1) * this.perf);
      const types = typesForWave(this.wave);
      let b = budget;
      while (b > 0) {
        const t = types[(Math.random() * types.length) | 0];
        const c = COSTS[t] || 1;
        if (c > b && b >= 1) { this.queue.push('drone'); b -= 1; }
        else { this.queue.push(t); b -= c; }
      }
      if (this.wave >= 3 && Math.random() < 0.5) {
        this.queue.push('pattern:' + (Math.random() < 0.5 ? 'ring' : 'line'));
      }
    }
    this.spawnT = 0.6;
    E.progression.onWave(this.wave);
    E.hooks?.onBanner?.(isBoss ? '⚠ BOSS ⚠' : 'WAVE ' + this.wave);
  }
  update(dt) {
    const E = this.E, W = CONFIG.wave;
    if (E.state !== 'playing') return;
    if (this.queue.length) {
      this.spawnT -= dt;
      const interval = Math.max(W.minSpawnInterval, W.spawnInterval - this.wave * 0.04);
      if (this.spawnT <= 0) {
        this.spawnT = interval;
        const item = this.queue.shift();
        if (item.startsWith('pattern:')) {
          const kind = item.slice(8);
          const types = typesForWave(this.wave);
          E.spawner.pattern(types[(Math.random() * types.length) | 0], kind);
        } else {
          E.spawner.spawn(item);
        }
      }
    } else if (!E.boss.active) {
      if (E.enemies.length === 0) {
        this.betweenT += dt;
        if (this.betweenT >= W.betweenDelay) {
          this.betweenT = 0;
          const justBoss = this.wave % W.bossEvery === 0;
          const everyN = this.wave % W.upgradeEvery === 0;
          if (justBoss || everyN) {
            this.waveComplete = true;
            E.openUpgrades();
          } else {
            this.nextWave();
          }
        }
      } else {
        this.betweenT = 0; // don't bank time while enemies remain
      }
    }
  }
  hpMul() { return Math.pow(CONFIG.wave.hpScale, this.wave - 1); }
  spMul() { return Math.pow(CONFIG.wave.speedScale, this.wave - 1); }
}
