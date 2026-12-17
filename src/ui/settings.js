// Settings toggles: mute, vibration, reduce flashing, left-hand bomb button. Persisted.
import { saveSettings } from '../core/storage.js';

export class SettingsUI {
  constructor(E) {
    this.E = E;
    this._bind();
    this._sync();
  }
  _bind() {
    const E = this.E;
    const map = [
      ['set-mute', 'mute', v => E.audio.setEnabled(!v)],
      ['set-vibration', 'vibration', () => {}],
      ['set-flash', 'reduceFlash', () => {}],
      ['set-lefthand', 'leftHand', v => document.body.classList.toggle('left-hand', v)],
    ];
    for (const [id, key, fn] of map) {
      const el = document.getElementById(id);
      if (!el) continue;
      el.addEventListener('change', () => {
        E.settings[key] = el.checked;
        saveSettings(E.settings);
        fn(el.checked);
      });
    }
  }
  _sync() {
    const E = this.E;
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.checked = v; };
    set('set-mute', E.settings.mute);
    set('set-vibration', E.settings.vibration);
    set('set-flash', E.settings.reduceFlash);
    set('set-lefthand', E.settings.leftHand);
    document.body.classList.toggle('left-hand', E.settings.leftHand);
  }
}
