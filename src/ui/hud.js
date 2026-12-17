// HUD: DOM updates only when values change (no per-frame DOM churn).
import { CONFIG } from '../config.js';

export class HUD {
  constructor(E) {
    this.E = E;
    this.el = document.getElementById('hud');
    this.hpFill = document.getElementById('hp-fill');
    this.hpText = document.getElementById('hp-text');
    this.scoreEl = document.getElementById('score');
    this.waveEl = document.getElementById('wave');
    this.comboEl = document.getElementById('combo');
    this.bombCount = document.getElementById('bomb-count');
    this.dashFill = document.getElementById('dash-fill');
    this._cache = {};
  }
  setVisible(v) {
    this.el.classList.toggle('hidden', !v);
    document.getElementById('btn-bomb').classList.toggle('hidden', !v);
    document.getElementById('btn-pause').classList.toggle('hidden', !v);
  }
  _set(key, el, prop, val) {
    if (this._cache[key] !== val) { this._cache[key] = val; el[prop] = val; }
  }
  sync() {
    const E = this.E, p = E.player;
    if (E.state === 'menu') return;
    const hpPct = Math.round((p.hp / p.maxHp) * 100);
    this._set('hp', this.hpFill, 'style', `width:${hpPct}%`);
    this._set('hpt', this.hpText, 'textContent', `${Math.ceil(p.hp)}`);
    this._set('score', this.scoreEl, 'textContent', String(E.score));
    this._set('wave', this.waveEl, 'textContent', 'WAVE ' + E.waves.wave);
    const comboTxt = E.combo.count > 1 ? `x${E.combo.mult}  ${E.combo.count} COMBO` : '';
    this._set('combo', this.comboEl, 'textContent', comboTxt);
    this.comboEl.style.opacity = E.combo.timer > 0 ? '1' : '0';
    this._set('bombs', this.bombCount, 'textContent', String(p.bombs));
    const dashPct = Math.round((1 - p.dashCd / CONFIG.player.dashCooldown) * 100);
    this._set('dash', this.dashFill, 'style', `width:${Math.max(0, Math.min(100, dashPct))}%`);
  }
}
