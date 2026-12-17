// Camera: screen shake, hit-stop, slow-motion, zoom punch. Exposes timeScale for the engine.
export class Camera {
  constructor() {
    this.x = 0; this.y = 0;
    this.shakeMag = 0;
    this.hitStopT = 0;
    this.slowT = 0; this.slowScale = 1;
    this.zoom = 1;
  }
  shake(m) { this.shakeMag = Math.min(24, Math.max(this.shakeMag, m)); }
  hitStop(t) { this.hitStopT = Math.max(this.hitStopT, t); }
  slowMo(scale, t) { this.slowScale = scale; this.slowT = Math.max(this.slowT, t); }
  punch(z) { this.zoom = Math.max(this.zoom, z); }
  update(dt) {
    this.shakeMag = Math.max(0, this.shakeMag - dt * 60);
    if (this.hitStopT > 0) this.hitStopT -= dt;
    if (this.slowT > 0) { this.slowT -= dt; if (this.slowT <= 0) this.slowScale = 1; }
    this.zoom += (1 - this.zoom) * Math.min(1, dt * 5);
    const m = this.shakeMag;
    this.x = (Math.random() * 2 - 1) * m;
    this.y = (Math.random() * 2 - 1) * m;
  }
  get timeScale() { return this.hitStopT > 0 ? 0 : this.slowScale; }
  apply(ctx, W, H) {
    ctx.translate(W / 2 + this.x, H / 2 + this.y);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-W / 2, -H / 2);
  }
}
