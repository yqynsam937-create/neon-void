// Entry point: composition root. Wires engine + UI, starts the loop, registers PWA.
import { Engine } from './core/engine.js';
import { HUD } from './ui/hud.js';
import { Screens } from './ui/screens.js';
import { SettingsUI } from './ui/settings.js';

const canvas = document.getElementById('game');
const E = new Engine(canvas);
const hud = new HUD(E);
const screens = new Screens(E);
new SettingsUI(E);

E.hooks = {
  onState: s => {
    screens.show(s);
    hud.setVisible(s === 'playing' || s === 'paused' || s === 'upgrade');
  },
  onHud: () => hud.sync(),
  onUpgrade: list => screens.showUpgrades(list),
  onBanner: text => hud.showBanner(text),
};
screens.show('menu');
hud.setVisible(false);
E.start();

// PWA offline support
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
