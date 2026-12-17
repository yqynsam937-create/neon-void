// Pre-rendered glow sprites: one offscreen canvas per color, reused forever.
// Far cheaper than shadowBlur and looks better with additive blending.
const cache = new Map();
const bulletCache = new Map();

export function glowSprite(color) {
  if (cache.has(color)) return cache.get(color);
  const r = 32;
  const c = document.createElement('canvas');
  c.width = c.height = r * 2;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.22, color);
  grad.addColorStop(0.55, color + '55');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, r * 2, r * 2);
  cache.set(color, c);
  return c;
}

export function drawGlow(ctx, sprite, x, y, size, alpha = 1) {
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  ctx.drawImage(sprite, x - size / 2, y - size / 2, size, size);
  ctx.globalAlpha = 1;
}

// Baked capsule bullet (glow trail + hot head) — one drawImage per bullet.
export function bulletSprite(color) {
  if (bulletCache.has(color)) return bulletCache.get(color);
  const w = 48, h = 16;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.65, color);
  grad.addColorStop(1, '#ffffff');
  g.fillStyle = grad;
  g.beginPath(); g.ellipse(w / 2, h / 2, w / 2, h * 0.28, 0, 0, 6.283); g.fill();
  bulletCache.set(color, c);
  return c;
}
