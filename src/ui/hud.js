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
    this.dashBtn = document.getElementById('btn-dash');
    this.bombBtn = document.getElementById('btn-bomb');
    this.banner = document.getElementById('banner');
    this._cache = {};
  }
  setVisible(v) {
    this.el.classList.toggle('hidden', !v);
    this.bombBtn.classList.toggle('hidden', !v);
    document.getElementById('btn-pause').classList.toggle('hidden', !v);
    this.dashBtn.classList.toggle('hidden', !v);
  }
  _set(key, el, prop, val) {
    if (this._cache[key] !== val) { this._cache[key] = val; el[prop] = val; }
  }
  showBanner(text) {
    this.banner.textContent = text;
    this.banner.classList.remove('show');
    void this.banner.offsetWidth; // restart CSS animation
    this.banner.classList.add('show');
  }
  sync() {
    const E = this.E, p = E.player;
    if (E.state === 'menu') return;
    const hpPct = Math.round((p.hp / p.maxHp) * 100);
    this._set('hp', this.hpFill, 'style', `width:${hpPct}%`);
    this.hpFill.classList.toggle('low', hpPct <= 30);
    this._set('hpt', this.hpText, 'textContent', `${Math.ceil(p.hp)}`);
    this._set('score', this.scoreEl, 'textContent', String(E.score));
    this._set('wave', this.waveEl, 'textContent', 'WAVE ' + E.waves.wave);
    const comboTxt = E.combo.count > 1 ? `x${E.combo.mult}  ${E.combo.count} COMBO` : '';
    if (this._cache.combo !== comboTxt) {
      this._cache.combo = comboTxt;
      this.comboEl.textContent = comboTxt;
      this.comboEl.classList.remove('pop');
      void this.comboEl.offsetWidth;
      this.comboEl.classList.add('pop');
    }
    this.comboEl.style.opacity = E.combo.timer > 0 ? '1' : '0';
    this._set('bombs', this.bombCount, 'textContent', String(p.bombs));
    this.bombBtn.classList.toggle('disabled', p.bombs <= 0);
    const dashPct = Math.round((1 - p.dashCd / CONFIG.player.dashCooldown) * 100);
    this._set('dash', this.dashFill, 'style', `width:${Math.max(0, Math.min(100, dashPct))}%`);
    this.dashBtn.classList.toggle('disabled', p.dashCd > 0);
  }
}
