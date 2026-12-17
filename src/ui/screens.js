// Screen manager: menu, pause, game over, upgrade cards, settings overlay open/close.
export class Screens {
  constructor(E) {
    this.E = E;
    this.menu = document.getElementById('screen-menu');
    this.pause = document.getElementById('screen-pause');
    this.over = document.getElementById('screen-gameover');
    this.upgrade = document.getElementById('screen-upgrade');
    this.cards = document.getElementById('upgrade-cards');
    this._bind();
  }
  _bind() {
    const E = this.E;
    document.getElementById('btn-start').addEventListener('click', () => { E.audio.init(); E.audio.ui(); E.startGame(); });
    document.getElementById('btn-resume').addEventListener('click', () => E.resume());
    document.getElementById('btn-restart-pause').addEventListener('click', () => E.startGame());
    document.getElementById('btn-menu-pause').addEventListener('click', () => E.toMenu());
    document.getElementById('btn-restart-over').addEventListener('click', () => E.startGame());
    document.getElementById('btn-menu-over').addEventListener('click', () => E.toMenu());
    document.getElementById('btn-pause').addEventListener('click', () => E.pause());
    document.getElementById('btn-bomb').addEventListener('pointerdown', e => { e.preventDefault(); E.bomb(); });
    document.getElementById('btn-dash').addEventListener('pointerdown', e => { e.preventDefault(); E.input.dashQueued = true; });
    for (const id of ['btn-settings-menu', 'btn-settings-pause']) {
      document.getElementById(id)?.addEventListener('click', () => document.getElementById('screen-settings').classList.add('show'));
    }
    document.getElementById('btn-settings-close').addEventListener('click', () => document.getElementById('screen-settings').classList.remove('show'));
    // blur buttons after click so Space/Enter don't re-trigger them
    document.querySelectorAll('button').forEach(b => b.addEventListener('click', () => b.blur()));
  }
  show(state) {
    const map = { menu: this.menu, paused: this.pause, gameover: this.over, upgrade: this.upgrade };
    for (const [k, el] of Object.entries(map)) el.classList.toggle('show', k === state);
    if (state === 'menu') this._fillMenu();
    if (state === 'gameover') this._fillOver();
  }
  _fillMenu() {
    const E = this.E;
    document.getElementById('menu-best').textContent = 'BEST ' + E.best;
    document.getElementById('menu-stats').textContent = `Best wave ${E.settings.bestWave || 0} · Best combo x${E.settings.bestCombo || 0}`;
  }
  _fillOver() {
    const E = this.E;
    document.getElementById('over-score').textContent = E.score;
    document.getElementById('over-best').textContent = E.best;
    document.getElementById('over-wave').textContent = E.waves.wave;
    document.getElementById('over-kills').textContent = E.kills;
    document.getElementById('over-newbest').style.display = E.score >= E.best && E.score > 0 ? 'block' : 'none';
  }
  showUpgrades(list) {
    this.cards.innerHTML = '';
    list.forEach((u, i) => {
      const card = document.createElement('button');
      card.className = 'card';
      card.style.animationDelay = (i * 0.08) + 's';
      card.innerHTML = `<div class="card-icon">${u.icon}</div><div class="card-name">${u.name}</div><div class="card-desc">${u.desc}</div>`;
      card.addEventListener('click', () => { this.E.applyUpgrade(u); });
      this.cards.appendChild(card);
    });
  }
}
