// Unified input: FINGER-TRACKING touch (ship follows your finger), mouse follow, keyboard.
// The ship chases the touch point (with an upward offset so your finger never hides it).
// Second finger tap = dash. Bomb via DOM button or 'B'. Pause via button or Esc/P.
export class Input {
  constructor(canvas, hooks) {
    this.canvas = canvas;
    this.hooks = hooks || {};
    this.moveVec = { x: 0, y: 0, mag: 0 };
    this.dashQueued = false; this.bombQueued = false; this.pauseQueued = false;
    this.keys = new Set();
    this._pointers = new Map();
    this._touch = null; // {id, x, y, pointerType}
    this._bind();
  }
  _bind() {
    const c = this.canvas;
    c.addEventListener('pointerdown', e => this._down(e), { passive: false });
    c.addEventListener('pointermove', e => this._move(e), { passive: false });
    const up = e => this._up(e);
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('lostpointercapture', up);
    c.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('keydown', e => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      this.keys.add(e.key.toLowerCase());
      if (e.key === ' ' || e.key === 'Shift') this.dashQueued = true;
      if (e.key.toLowerCase() === 'b') this.bombQueued = true;
      if (e.key === 'Escape' || e.key.toLowerCase() === 'p') this.pauseQueued = true;
      this.hooks.onAny?.();
    });
    window.addEventListener('keyup', e => {
      if (e.key === ' ') e.preventDefault(); // stop Space re-activating focused buttons
      this.keys.delete(e.key.toLowerCase());
    });
    window.addEventListener('blur', () => {
      this.keys.clear(); this._pointers.clear(); this._touch = null;
      this.moveVec.x = this.moveVec.y = this.moveVec.mag = 0;
    });
  }
  _down(e) {
    e.preventDefault();
    try { this.canvas.setPointerCapture(e.pointerId); } catch { /* mouse */ }
    this.hooks.onAny?.();
    this._pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this._pointers.size === 1) {
      this._touch = { id: e.pointerId, x: e.clientX, y: e.clientY, pointerType: e.pointerType || 'touch' };
    } else if (this._pointers.size === 2) {
      this.dashQueued = true; // second finger = dash
    }
  }
  _move(e) {
    const p = this._pointers.get(e.pointerId);
    if (!p) return;
    e.preventDefault();
    p.x = e.clientX; p.y = e.clientY;
    if (this._touch && this._touch.id === e.pointerId) {
      this._touch.x = e.clientX; this._touch.y = e.clientY;
    }
  }
  _up(e) {
    this._pointers.delete(e.pointerId);
    try { this.canvas.releasePointerCapture(e.pointerId); } catch { /* already released */ }
    if (this._touch && this._touch.id === e.pointerId) this._touch = null;
  }
  pollKeyboard() {
    let x = 0, y = 0;
    const k = this.keys;
    if (k.has('a') || k.has('arrowleft')) x -= 1;
    if (k.has('d') || k.has('arrowright')) x += 1;
    if (k.has('w') || k.has('arrowup')) y -= 1;
    if (k.has('s') || k.has('arrowdown')) y += 1;
    if (x || y) {
      const l = Math.hypot(x, y);
      this.moveVec.x = x / l; this.moveVec.y = y / l; this.moveVec.mag = 1;
      return true;
    }
    return false;
  }
  // Movement vector for the player: keyboard wins, else the ship follows the finger.
  getMove(p) {
    if (this.pollKeyboard()) return this.moveVec;
    if (this._touch) {
      const off = this._touch.pointerType === 'mouse' ? 0 : 84; // keep ship above the fingertip
      const tx = this._touch.x, ty = this._touch.y - off;
      const dx = tx - p.x, dy = ty - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 10) {
        this.moveVec.x = this.moveVec.y = this.moveVec.mag = 0;
      } else {
        const m = Math.min(1, d / 110); // proportional speed — fast far away, gentle nearby
        this.moveVec.x = (dx / d) * m; this.moveVec.y = (dy / d) * m; this.moveVec.mag = m;
      }
    } else {
      this.moveVec.x = this.moveVec.y = this.moveVec.mag = 0;
    }
    return this.moveVec;
  }
  consumeDash() { const v = this.dashQueued; this.dashQueued = false; return v; }
  consumeBomb() { const v = this.bombQueued; this.bombQueued = false; return v; }
  consumePause() { const v = this.pauseQueued; this.pauseQueued = false; return v; }
}
