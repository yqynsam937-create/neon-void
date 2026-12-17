// Progression: music tier + visual theme shift every 3 waves.
import { THEMES } from '../config.js';

export class Progression {
  constructor(E) { this.E = E; }
  onWave(wave) {
    const E = this.E;
    const tier = Math.min(4, 1 + Math.floor((wave - 1) / 3));
    E.audio.setTier(tier);
    E.theme = THEMES[(tier - 1) % THEMES.length];
  }
}
