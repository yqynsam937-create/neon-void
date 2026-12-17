// Combo multiplier: chained kills raise it, taking damage breaks it.
import { CONFIG } from '../config.js';

export class Combo {
  constructor() { this.reset(); }
  reset() { this.count = 0; this.timer = 0; this.mult = 1; this.best = 0; }
  addKill() {
    this.count++;
    this.timer = CONFIG.combo.window;
    this.mult = Math.min(CONFIG.combo.maxMult, 1 + Math.floor(this.count / CONFIG.combo.perStep));
    this.best = Math.max(this.best, this.count);
  }
  update(dt) {
    if (this.timer > 0) {
      this.timer -= dt;
      if (this.timer <= 0) { this.count = 0; this.mult = 1; }
    }
  }
}
