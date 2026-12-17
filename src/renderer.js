import { W, H, HORIZON, PALETTE as P, clamp, makeRng } from './constants.js';

const roadHalf = z => 15 + 73 * z;
const roadY = z => HORIZON + Math.pow(clamp(z, 0, 1), 1.52) * (H - HORIZON);
const laneX = (lane, z) => W / 2 + (lane - 1) * (roadHalf(z) * 2 / 3);

function polygon(ctx, points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
  ctx.fill();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    canvas.width = W;
    canvas.height = H;
    this.ctx.imageSmoothingEnabled = false;
    this.rng = makeRng(90210);
    this.stars = Array.from({ length: 54 }, () => ({
      x: Math.floor(this.rng() * W),
      y: Math.floor(this.rng() * 96),
      s: this.rng() > 0.86 ? 2 : 1,
      phase: this.rng() * 8,
    }));
    this.layers = [
      this.makeBuildings(22, 10, 22, 14, 42, ['#393450', '#36314d', '#403752']),
      this.makeBuildings(17, 14, 31, 22, 57, ['#2e2c47', '#302b45', '#35304b']),
      this.makeBuildings(13, 18, 39, 27, 72, ['#24243d', '#29253f', '#2b2843']),
    ];
  }

  makeBuildings(count, minW, maxW, minH, maxH, colors) {
    const arr = [];
    let x = -8;
    for (let i = 0; i < count; i++) {
      const w = minW + Math.floor(this.rng() * (maxW - minW + 1));
      const h = minH + Math.floor(this.rng() * (maxH - minH + 1));
      const windows = [];
      for (let wx = 3; wx < w - 2; wx += 5) {
        for (let wy = 5; wy < h - 2; wy += 7) {
          if (this.rng() > 0.54) windows.push([wx, wy, this.rng() > 0.76]);
        }
      }
      arr.push({ x, w, h, color: colors[Math.floor(this.rng() * colors.length)], windows });
      x += w + 2 + Math.floor(this.rng() * 5);
    }
    return { buildings: arr, width: x + 8, colors };
  }

  render(game, time) {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (game.shake > 0) {
      ctx.save();
      const amount = Math.min(2.8, game.shake * 22);
      ctx.translate(Math.round((Math.sin(time * 65) * amount) * 2) / 2, Math.round((Math.cos(time * 53) * amount) * 2) / 2);
    }

    this.drawSky(time);
    this.drawCity(game.distance, time);
    this.drawRoad(game.distance);

    // Newly spawned objects are farther away, so render them before older, closer objects.
    for (let i = game.objects.length - 1; i >= 0; i--) this.drawObject(game.objects[i], time);
    this.drawPlayer(game, time);
    this.drawParticles(game.particles);
    this.drawDust(game.distance, time);

    if (game.shake > 0) ctx.restore();
  }

  drawSky(time) {
    const c = this.ctx;
    c.fillStyle = P.sky;
    c.fillRect(0, 0, W, HORIZON + 9);
    c.fillStyle = P.skyMid;
    c.fillRect(0, 83, W, 36);
    c.fillStyle = '#4c3751';
    c.fillRect(0, 115, W, 16);

    for (const star of this.stars) {
      const blink = Math.sin(time * 1.7 + star.phase);
      c.globalAlpha = 0.42 + (blink + 1) * 0.22;
      c.fillStyle = blink > 0.68 ? P.pale : '#b7b4dc';
      c.fillRect(star.x, star.y, star.s, star.s);
    }
    c.globalAlpha = 1;

    // A tiny pixel crescent.
    c.fillStyle = '#f6c77f';
    c.fillRect(143, 25, 13, 13);
    c.fillRect(140, 28, 3, 7);
    c.fillStyle = P.sky;
    c.fillRect(149, 22, 10, 10);
    c.fillRect(151, 32, 7, 7);
    c.fillStyle = '#f6c77f';
    c.fillRect(160, 31, 2, 2);
    c.fillRect(139, 44, 2, 2);

    // Pixel cloud bands: each block is intentionally crisp, not blurred.
    const cloudX = Math.floor((time * 2.8) % 218) - 32;
    c.fillStyle = '#312d4b';
    c.fillRect(cloudX, 53, 24, 3);
    c.fillRect(cloudX + 7, 50, 13, 3);
    c.fillRect(cloudX + 25, 61, 17, 2);
    c.fillRect((cloudX + 91) % 218 - 12, 73, 19, 2);
  }

  drawCity(distance, time) {
    const c = this.ctx;
    const bases = [126, 131, 137];
    const speeds = [0.018, 0.043, 0.075];
    this.layers.forEach((layer, li) => {
      const offset = (distance * speeds[li]) % layer.width;
      for (const b of layer.buildings) {
        const x = Math.floor(b.x - offset);
        this.drawBuilding(c, b, x, bases[li], li, time);
        if (x + b.w < 0) this.drawBuilding(c, b, x + layer.width, bases[li], li, time);
        if (x > W) this.drawBuilding(c, b, x - layer.width, bases[li], li, time);
      }
    });

    // Distant rooftops and warm windows.
    c.fillStyle = '#4a354d';
    c.fillRect(0, 126, W, 3);
    c.fillStyle = '#d07d5d';
    c.fillRect(16, 125, 3, 2);
    c.fillRect(61, 128, 2, 2);
    c.fillRect(108, 125, 3, 2);
    c.fillRect(151, 127, 2, 2);
  }

  drawBuilding(c, b, x, base, layerIndex, time) {
    if (x + b.w < -2 || x > W + 2) return;
    const y = base - b.h;
    c.fillStyle = b.color;
    c.fillRect(x, y, b.w, b.h + 8);
    c.fillStyle = layerIndex === 2 ? '#302842' : '#44334d';
    c.fillRect(x + 1, y - 2, Math.max(1, b.w - 2), 2);
    if (b.w > 24) {
      c.fillStyle = '#40334d';
      c.fillRect(x + Math.floor(b.w * 0.5), y - 5, 3, 5);
    }
    if (layerIndex > 0) {
      for (let i = 0; i < b.windows.length; i++) {
        const [wx, wy, warm] = b.windows[i];
        const flicker = ((Math.floor(time * 2 + wx * 0.7 + wy) % 13) === 0);
        c.fillStyle = warm && !flicker ? '#d99b69' : (flicker ? '#8dc8ae' : '#59516a');
        c.fillRect(x + wx, y + wy, 2, 3);
      }
    }
  }

  drawRoad(distance) {
    const c = this.ctx;
    const topY = HORIZON;
    // Earth beyond the road shoulders.
    c.fillStyle = '#33283f';
    c.fillRect(0, topY, W, H - topY);
    c.fillStyle = '#54404b';
    c.fillRect(0, topY, W, 3);

    // Copper shoulders.
    polygon(c, [W / 2 - 17, topY, W / 2 + 17, topY, W + 4, H, -4, H], P.edge);
    // Main roadway.
    polygon(c, [W / 2 - 14, topY, W / 2 + 14, topY, W / 2 + 87, H, W / 2 - 87, H], P.road);
    polygon(c, [W / 2 - 12, topY, W / 2 - 8, topY, W / 2 - 51, H, W / 2 - 59, H], '#3b3045');

    const scroll = (distance * 0.027) % 1;
    for (let i = 0; i < 9; i++) {
      const z = ((i / 9 + scroll) % 1);
      const y = Math.round(roadY(z));
      const half = roadHalf(z);
      const dashH = Math.max(1, Math.round(1 + z * 4));
      const dashW = Math.max(1, Math.round(1 + z * 1.2));
      c.fillStyle = z > 0.5 ? '#8d6a62' : '#73606a';
      for (const boundary of [-1, 1]) {
        const x = Math.round(W / 2 + boundary * half / 3);
        c.fillRect(x - Math.floor(dashW / 2), y, dashW, dashH);
      }
      // Small stone seams that scroll toward the rider.
      if (i % 2 === 0) {
        c.fillStyle = '#41364a';
        c.fillRect(W / 2 - half + 7, y + dashH + 2, Math.max(1, Math.round(3 + z * 9)), 1);
        c.fillRect(W / 2 + half - Math.max(1, Math.round(11 + z * 4)), y + dashH + 2, Math.max(1, Math.round(3 + z * 8)), 1);
      }
    }

    // Road edge stones, with sparse lanterns.
    for (let i = 0; i < 7; i++) {
      const z = ((i / 7 + scroll * 0.88) % 1);
      const y = Math.round(roadY(z));
      const half = roadHalf(z) + 3;
      const w = Math.max(1, Math.round(1 + z * 3));
      c.fillStyle = i % 2 ? '#b56754' : '#e5a06b';
      c.fillRect(Math.round(W / 2 - half), y, w, Math.max(1, Math.round(1 + z * 4)));
      c.fillRect(Math.round(W / 2 + half - w), y, w, Math.max(1, Math.round(1 + z * 4)));
    }

    // Small roadside signal lamps, sliding past in alternating rhythm.
    for (let i = 0; i < 3; i++) {
      const z = ((i / 3 + scroll * 0.62) % 1);
      const y = Math.round(roadY(z));
      const half = roadHalf(z) + 8 + z * 7;
      const h = Math.round(3 + z * 9);
      const x1 = Math.round(W / 2 - half);
      const x2 = Math.round(W / 2 + half);
      c.fillStyle = '#553b50';
      c.fillRect(x1, y - h, Math.max(1, Math.round(1 + z)), h);
      c.fillRect(x2, y - h, Math.max(1, Math.round(1 + z)), h);
      if (i % 2 === 0) {
        c.fillStyle = '#f6ba63';
        c.fillRect(x1 - 1, y - h - 2, Math.max(2, Math.round(2 + z * 2)), Math.max(2, Math.round(2 + z * 2)));
        c.fillRect(x2 - 1, y - h - 2, Math.max(2, Math.round(2 + z * 2)), Math.max(2, Math.round(2 + z * 2)));
      }
    }
  }

  drawObject(obj, time) {
    if (obj.z < 0 || obj.z > 1.18) return;
    const c = this.ctx;
    const z = clamp(obj.z, 0, 1.12);
    const x = laneX(obj.lane, z);
    const y = roadY(Math.min(z, 1));
    const s = 0.28 + z * 0.92;

    if (obj.type === 'spark') {
      const pulse = Math.sin(time * 8 + obj.seed) > 0.25 ? 1 : 0;
      const r = Math.max(1, Math.round(2.2 * s));
      c.fillStyle = '#f8c568';
      c.fillRect(Math.round(x - r), Math.round(y - r - 6 * s), r * 2 + 1, r * 2 + 1);
      c.fillStyle = pulse ? '#fff0a8' : '#e98f60';
      c.fillRect(Math.round(x - r / 2), Math.round(y - r - 6 * s), Math.max(1, r), Math.max(1, r));
      c.fillStyle = '#ef9e67';
      c.fillRect(Math.round(x - 1 * s), Math.round(y - 9 * s), Math.max(1, Math.round(2 * s)), Math.max(1, Math.round(2 * s)));
      return;
    }

    if (obj.type === 'crate') {
      const w = Math.max(3, Math.round(14 * s));
      const h = Math.max(3, Math.round(12 * s));
      const ix = Math.round(x - w / 2);
      const iy = Math.round(y - h);
      c.fillStyle = '#1d1c31'; c.fillRect(ix - 1, iy - 1, w + 2, h + 2);
      c.fillStyle = '#a95e50'; c.fillRect(ix, iy, w, h);
      c.fillStyle = '#d58a59'; c.fillRect(ix + 1, iy + 1, Math.max(1, w - 2), Math.max(1, Math.round(h * 0.24)));
      c.fillStyle = '#70424d';
      c.fillRect(ix + Math.floor(w * 0.42), iy, Math.max(1, Math.round(w * 0.16)), h);
      c.fillRect(ix, iy + Math.floor(h * 0.58), w, Math.max(1, Math.round(h * 0.16)));
      return;
    }

    if (obj.type === 'rift') {
      const half = Math.max(2, Math.round((roadHalf(z) * 2 / 3 - 3) * 0.42));
      const hh = Math.max(2, Math.round(3 + 4 * s));
      c.fillStyle = '#181827'; c.fillRect(Math.round(x - half), Math.round(y - hh / 2), half * 2, hh);
      c.fillStyle = '#d68b60'; c.fillRect(Math.round(x - half), Math.round(y - hh / 2 - 1), half * 2, Math.max(1, Math.round(s)));
      c.fillStyle = '#f4bc70';
      c.fillRect(Math.round(x - half + 2), Math.round(y - 1), Math.max(1, Math.round(s)), Math.max(1, Math.round(s)));
      c.fillRect(Math.round(x + half - 3), Math.round(y - 1), Math.max(1, Math.round(s)), Math.max(1, Math.round(s)));
      return;
    }

    if (obj.type === 'beam') {
      const span = Math.max(4, Math.round((roadHalf(z) * 2 / 3 - 5) * 0.72));
      const hh = Math.max(2, Math.round(3 * s));
      const postW = Math.max(1, Math.round(2 * s));
      const topY = Math.round(y - 18 * s);
      c.fillStyle = '#211e34';
      c.fillRect(Math.round(x - span), topY, postW, Math.max(1, Math.round(18 * s)));
      c.fillRect(Math.round(x + span - postW), topY, postW, Math.max(1, Math.round(18 * s)));
      c.fillStyle = '#963f54'; c.fillRect(Math.round(x - span), topY, span * 2, hh);
      c.fillStyle = '#f1a55e';
      for (let i = -span + 1; i < span; i += Math.max(3, Math.round(5 * s))) c.fillRect(Math.round(x + i), topY + 1, Math.max(1, Math.round(2 * s)), Math.max(1, hh - 1));
      c.fillStyle = '#f4c46d';
      c.fillRect(Math.round(x - span - 1), topY - 2, Math.max(2, postW + 2), Math.max(2, 2 * s));
      c.fillRect(Math.round(x + span - postW - 1), topY - 2, Math.max(2, postW + 2), Math.max(2, 2 * s));
    }
  }

  drawPlayer(game, time) {
    const c = this.ctx;
    const lane = game.visualLane;
    const x = laneX(lane, 1);
    const jumpLift = game.jumpTimer > 0 ? Math.sin((1 - game.jumpTimer / game.jumpDuration) * Math.PI) * 23 : 0;
    const slide = game.slideTimer > 0;
    const bob = Math.round(Math.sin(time * 15) * 1.2);
    const y = H - 42 + bob - jumpLift;
    const flicker = Math.sin(time * 30) > 0.15;

    c.fillStyle = '#211a30';
    c.fillRect(Math.round(x - 13), H - 35, 26, 3);
    c.fillStyle = '#b76558';
    c.fillRect(Math.round(x - 10), H - 35, 20, 1);

    if (game.hurtTimer > 0 && Math.floor(time * 16) % 2 === 0) return;

    // Hover board and ember-thruster.
    c.fillStyle = '#17182d'; c.fillRect(Math.round(x - 10), Math.round(y - 2), 20, 5);
    c.fillStyle = '#d67a59'; c.fillRect(Math.round(x - 8), Math.round(y - 1), 16, 3);
    c.fillStyle = '#f5bc69'; c.fillRect(Math.round(x - 5), Math.round(y - 1), 8, 1);
    c.fillStyle = flicker ? '#f2a36b' : '#74d2bd';
    c.fillRect(Math.round(x - 13), Math.round(y), 2, 2);
    c.fillRect(Math.round(x + 11), Math.round(y), 2, 2);
    c.fillStyle = '#f6c46e'; c.fillRect(Math.round(x - 14 - (flicker ? 2 : 0)), Math.round(y + 1), 2, 1);

    if (slide) {
      c.fillStyle = '#22203a'; c.fillRect(Math.round(x - 7), Math.round(y - 8), 14, 5);
      c.fillStyle = '#4d4355'; c.fillRect(Math.round(x - 5), Math.round(y - 7), 10, 2);
      c.fillStyle = '#d7835d'; c.fillRect(Math.round(x - 8), Math.round(y - 4), 16, 2);
      c.fillStyle = '#f5c56b'; c.fillRect(Math.round(x - 1), Math.round(y - 11), 4, 3);
      return;
    }

    // Courier: scarf, satchel, coat, hands, helmet — all drawn as hard-edged pixels.
    c.fillStyle = '#342844'; c.fillRect(Math.round(x - 8), Math.round(y - 17), 16, 11);
    c.fillStyle = '#9b4e56'; c.fillRect(Math.round(x - 8), Math.round(y - 16), 4, 5);
    c.fillRect(Math.round(x + 4), Math.round(y - 16), 4, 5);
    c.fillStyle = '#e48c5d'; c.fillRect(Math.round(x - 6), Math.round(y - 18), 12, 11);
    c.fillStyle = '#f3b969'; c.fillRect(Math.round(x - 5), Math.round(y - 18), 10, 3);
    c.fillStyle = '#d96c5c'; c.fillRect(Math.round(x - 7), Math.round(y - 15), 14, 4);
    c.fillStyle = '#58425b'; c.fillRect(Math.round(x - 7), Math.round(y - 11), 14, 3);
    c.fillStyle = '#f7d18a'; c.fillRect(Math.round(x - 3), Math.round(y - 16), 6, 2);
    // Lantern pack on the back.
    c.fillStyle = '#2a243d'; c.fillRect(Math.round(x - 9), Math.round(y - 18), 5, 7);
    c.fillStyle = '#ed9a5e'; c.fillRect(Math.round(x - 8), Math.round(y - 17), 3, 4);
    c.fillStyle = '#ffe79b'; c.fillRect(Math.round(x - 7), Math.round(y - 16), 1, 2);
    // Helmet and little side flaps.
    c.fillStyle = '#25243e'; c.fillRect(Math.round(x - 6), Math.round(y - 25), 12, 8);
    c.fillStyle = '#f0ba6e'; c.fillRect(Math.round(x - 5), Math.round(y - 25), 10, 5);
    c.fillStyle = '#e07d61'; c.fillRect(Math.round(x - 5), Math.round(y - 20), 10, 3);
    c.fillStyle = '#3d3048'; c.fillRect(Math.round(x - 8), Math.round(y - 21), 3, 2);
    c.fillRect(Math.round(x + 5), Math.round(y - 21), 3, 2);
    c.fillStyle = '#ffe3a1'; c.fillRect(Math.round(x - 2), Math.round(y - 22), 4, 1);
    // Trailing scarf pixels animate in the wind.
    c.fillStyle = '#e96f61';
    c.fillRect(Math.round(x - 7 - (flicker ? 2 : 0)), Math.round(y - 14), 4, 2);
    if (flicker) c.fillRect(Math.round(x - 10), Math.round(y - 13), 3, 1);
  }

  drawParticles(particles) {
    const c = this.ctx;
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      c.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      c.fillStyle = p.color;
      c.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    c.globalAlpha = 1;
  }

  drawDust(distance, time) {
    const c = this.ctx;
    for (let i = 0; i < 9; i++) {
      const x = (i * 37 + Math.floor(time * (3 + (i % 3)))) % W;
      const y = 146 + ((i * 61 + Math.floor(distance * (0.8 + i % 2))) % (H - 143));
      c.globalAlpha = 0.28 + (i % 3) * 0.12;
      c.fillStyle = i % 4 === 0 ? '#f4ca7a' : '#9a7b75';
      c.fillRect(x, y, i % 3 === 0 ? 2 : 1, 1);
    }
    c.globalAlpha = 1;
  }
}

export { laneX, roadY, roadHalf };
