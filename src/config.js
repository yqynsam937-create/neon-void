// NEON VOID — central configuration. Every tunable lives here. Nothing else imports magic numbers.
export const CONFIG = {
  player: {
    radius: 13,
    speed: 330,            // px/s
    maxHp: 100,
    fireRate: 6.5,         // shots per second (base)
    damage: 11,
    bulletSpeed: 640,
    bulletRadius: 5,       // forgiving hitbox
    bulletLife: 1.4,
    dashCooldown: 1.5,     // s
    dashTime: 0.16,        // s
    dashSpeed: 980,
    dashIframes: 0.30,     // s
    hitCd: 0.6,            // post-hit invulnerability window (s)
    bombs: 2,
    bombRadius: 240,
    bombDamage: 70,
    magnetRadius: 95,
    aimRange: 560,
  },
  enemy: {
    drone:    { hp: 22, speed: 125, radius: 13, score: 50,  damage: 10, color: '#37e0ff' },
    shooter:  { hp: 34, speed: 95,  radius: 14, score: 80,  damage: 10, color: '#ff4dd8' },
    splitter: { hp: 26, speed: 105, radius: 15, score: 70,  damage: 10, color: '#52ff8a' },
    mini:     { hp: 8,  speed: 190, radius: 8,  score: 20,  damage: 8,  color: '#52ff8a' },
    kamikaze: { hp: 16, speed: 175, radius: 11, score: 60,  damage: 22, color: '#ffb347' },
    shielder: { hp: 52, speed: 82,  radius: 16, score: 110, damage: 10, color: '#ffd84d' },
    sniper:   { hp: 30, speed: 72,  radius: 13, score: 130, damage: 16, color: '#ff5d5d' },
  },
  boss: {
    baseHp: 520,
    hpPerWave: 90,
    radius: 34,
    score: 1500,
  },
  wave: {
    baseBudget: 7,
    budgetGrowth: 1.32,
    hpScale: 1.10,
    speedScale: 1.015,
    bossEvery: 5,
    upgradeEvery: 3,
    spawnInterval: 0.9,
    minSpawnInterval: 0.28,
    betweenDelay: 2.2,
    eventMin: 20,
    eventMax: 30,
  },
  combo: { window: 3.0, perStep: 4, maxMult: 8 },
  coin: { score: 25, magnetSpeed: 420 },
  fx: { spawnWarp: 0.35, dprCap: 1.5 },   // warp-in duration + render resolution cap
  perf: { maxDpr: 2, maxParticles: 300, maxBullets: 260, maxEnemies: 110, maxEbullets: 240 },
  colors: {
    bg: '#05060f', grid: 'rgba(80,120,255,0.07)',
    player: '#4df3ff', bullet: '#c8fbff',
    ebullet: '#ff4dd8', boss: '#b26bff',
    coin: '#ffe066', heart: '#ff6b9d', upgrade: '#4df3ff', text: '#eaf6ff',
  },
};

// Visual theme shifts every 3 waves (tier = 1 + floor((wave-1)/3)).
export const THEMES = [
  { player: '#4df3ff', bullet: '#c8fbff', bg: '#05060f', accent: '#37e0ff' },
  { player: '#7CFC00', bullet: '#eaffd0', bg: '#070510', accent: '#52ff8a' },
  { player: '#ffb347', bullet: '#ffe9c8', bg: '#0a0512', accent: '#ff9d4d' },
  { player: '#ff4dd8', bullet: '#ffd7f4', bg: '#0d0518', accent: '#ff4dd8' },
];
