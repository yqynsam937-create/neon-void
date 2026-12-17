// Unified input: relative virtual stick (touch/mouse), keyboard.
// Pointer capture keeps tracking even if the finger slides off the canvas edge.
// Second finger tap = dash. Bomb via DOM button or 'B'. Pause via button or Esc/P.
export class Input {
  constructor(canvas, hooks) {
    this.canvas = canvas;
    this.hooks = hooks || {};
    this.moveVec = { x: 0, y: 0, mag: 0 };
    this.dashQueued = false; this.bombQueued = false; this.pauseQueued = false;
    this.keys = new Set();
    this._pointers = new Map();
    this._stick = null; // {id, sx, sy, x, y}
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
      this.keys.clear(); this._pointers.clear(); this._stick = null;
      this.moveVec.x = this.moveVec.y = this.moveVec.mag = 0;
    });
  }
  _down(e) {
    e.preventDefault();
    try { this.canvas.setPointerCapture(e.pointerId); } catch { /* mouse */ }
    this.hooks.onAny?.();
    this._pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this._pointers.size === 1) {
      this._stick = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY };
    } else if (this._pointers.size === 2) {
      this.dashQueued = true; // second finger = dash
    }
  }
  _move(e) {
    const p = this._pointers.get(e.pointerId);
    if (!p) return;
    e.preventDefault();
    p.x = e.clientX; p.y = e.clientY;
    if (this._stick && this._stick.id === e.pointerId) {
      this._stick.x = e.clientX; this._stick.y = e.clientY;
      this._updateStick();
    }
  }
  _up(e) {
    this._pointers.delete(e.pointerId);
    try { this.canvas.releasePointerCapture(e.pointerId); } catch { /* already released */ }
    if (this._stick && this._stick.id === e.pointerId) {
      this._stick = null;
      this.moveVec.x = this.moveVec.y = this.moveVec.mag = 0;
    }
  }
  _updateStick() {
    const s = this._stick; if (!s) return;
    const dx = s.x - s.sx, dy = s.y - s.sy;
    const len = Math.hypot(dx, dy);
    const dead = 8, max = 60;
    if (len < dead) { this.moveVec.x = this.moveVec.y = this.moveVec.mag = 0; return; }
    const cl = Math.min(len, max);
    this.moveVec.x = (dx / len) * (cl / max);
    this.moveVec.y = (dy / len) * (cl / max);
    this.moveVec.mag = Math.min(1, cl / max);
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
    if (!this._stick) { this.moveVec.x = this.moveVec.y = this.moveVec.mag = 0; }
    return false;
  }
  consumeDash() { const v = this.dashQueued; this.dashQueued = false; return v; }
  consumeBomb() { const v = this.bombQueued; this.bombQueued = false; return v; }
  consumePause() { const v = this.pauseQueued; this.pauseQueued = false; return v; }
}
