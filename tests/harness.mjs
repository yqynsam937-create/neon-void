import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { Renderer } from '../src/renderer.js';
import { COLLISION_Z, W } from '../src/constants.js';

globalThis.localStorage ??= {
  data: new Map(),
  getItem(key) { return this.data.get(key) ?? null; },
  setItem(key, value) { this.data.set(key, String(value)); },
};
globalThis.navigator ??= {};

let drawCalls = 0;
const ctx = new Proxy({}, {
  get(_target, key) {
    if (key === 'globalAlpha') return 1;
    return (..._args) => { drawCalls++; };
  },
  set() { return true; },
});
const canvas = { width: 0, height: 0, getContext: () => ctx };
const renderer = new Renderer(canvas);
const sounds = { unlock() {}, start() {}, jump() {}, slide() {}, collect() {}, hit() {} };
const game = new Game(renderer, sounds);

game.start();
assert.equal(game.state, 'playing', 'start enters the run');
game.laneFromX(0); assert.equal(game.lane, 0, 'left edge selects left lane');
game.laneFromX(W / 2); assert.equal(game.lane, 1, 'center selects center lane');
game.laneFromX(W - 1); assert.equal(game.lane, 2, 'right edge selects right lane');
game.jump(); assert.ok(game.jumpTimer > 0, 'jump activates');
game.jumpTimer = 0; game.slide(); assert.ok(game.slideTimer > 0, 'slide activates');

// Spark pickup increments the run stats and combo.
game.objects = [{ type: 'spark', lane: 1, z: COLLISION_Z - 0.01, checked: false, seed: 2 }];
game.lane = 1; game.jumpTimer = 0; game.slideTimer = 0;
const oldShards = game.shards;
game.update(0.04);
assert.equal(game.shards, oldShards + 1, 'spark is collected at the hit line');
assert.equal(game.combo, 1, 'collection starts a combo');

// A correctly timed leap clears a roof gap.
game.objects = [{ type: 'rift', lane: game.lane, z: COLLISION_Z - 0.01, checked: false, seed: 1 }];
game.jump();
const livesBeforeJump = game.lives;
game.update(0.04);
assert.equal(game.lives, livesBeforeJump, 'active leap clears gap');

// A correctly timed slide clears a signal beam.
game.jumpTimer = 0;
game.objects = [{ type: 'beam', lane: game.lane, z: COLLISION_Z - 0.01, checked: false, seed: 1 }];
game.slide();
const livesBeforeSlide = game.lives;
game.update(0.04);
assert.equal(game.lives, livesBeforeSlide, 'active slide clears beam');

// A crate costs one heart and a 3rd hit ends the run.
game.hurtTimer = 0;
game.objects = [{ type: 'crate', lane: game.lane, z: COLLISION_Z - 0.01, checked: false, seed: 1 }];
const livesBeforeCrate = game.lives;
game.update(0.04);
assert.equal(game.lives, livesBeforeCrate - 1, 'crate collision removes one heart');

game.hurtTimer = 0; game.lives = 1;
game.objects = [{ type: 'crate', lane: game.lane, z: COLLISION_Z - 0.01, checked: false, seed: 1 }];
game.update(0.04);
assert.equal(game.state, 'gameover', 'final heart ends the run');
assert.ok(game.best >= 0, 'best score is available');

// Deterministic long soak, exercise lanes, jumping, sliding, collisions, particles and rendering.
game.start();
for (let frame = 0; frame < 15000; frame++) {
  if (frame % 71 === 0) game.setLane((frame / 71) % 3);
  if (frame % 103 === 0) game.jump();
  if (frame % 149 === 0) game.slide();
  if (game.state === 'gameover') game.start();
  game.update(1 / 60);
  game.render(frame / 60);
}
assert.ok(game.score >= 0 && game.shards >= 0, 'soak state stays valid');
assert.equal(canvas.width, 180, 'renderer uses its small logical pixel canvas');
assert.equal(canvas.height, 390, 'renderer uses portrait logical resolution');
assert.ok(drawCalls > 1_000_000, 'renderer exercised over many frames');
console.log(`DUSTLINE TESTS PASS — controls, pickup, leap, slide, damage, game-over, 15,000-frame soak; ${drawCalls.toLocaleString()} draw calls`);
