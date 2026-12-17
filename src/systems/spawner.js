// Spawn scheduling: edge spawns, minion rings, formation patterns.
export class Spawner {
  constructor(E) { this.E = E; }
  edgePos() {
    const E = this.E;
    const side = (Math.random() * 4) | 0;
    if (side === 0) return { x: Math.random() * E.W, y: -24 };
    if (side === 1) return { x: Math.random() * E.W, y: E.H + 24 };
    if (side === 2) return { x: -24, y: Math.random() * E.H };
    return { x: E.W + 24, y: Math.random() * E.H };
  }
  spawn(type) {
    const { x, y } = this.edgePos();
    this.E.spawnEnemy(type, x, y);
  }
  spawnMinions(x, y, type, n) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.E.spawnEnemy(type, x + Math.cos(a) * 30, y + Math.sin(a) * 30);
    }
  }
  pattern(type, kind) {
    const E = this.E;
    if (kind === 'ring') {
      const cx = E.W / 2, cy = E.H * 0.3;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        E.spawnEnemy(type, cx + Math.cos(a) * 120, cy + Math.sin(a) * 120);
      }
    } else if (kind === 'line') {
      const n = 5;
      for (let i = 0; i < n; i++) E.spawnEnemy(type, (E.W / (n + 1)) * (i + 1), -24);
    } else if (kind === 'corners') {
      const pts = [[-24, -24], [E.W + 24, -24], [-24, E.H + 24], [E.W + 24, E.H + 24]];
      for (const [x, y] of pts) E.spawnEnemy(type, x, y);
    } else {
      this.spawn(type);
    }
  }
}
