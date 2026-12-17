export const W = 180;
export const H = 390;
export const HORIZON = 132;
export const COLLISION_Z = 0.91;
export const LANE_COUNT = 3;
export const PALETTE = {
  sky: '#17182f',
  skyMid: '#26213f',
  far: '#35304f',
  city: '#292641',
  cityDark: '#201f38',
  road: '#373147',
  roadDark: '#2c293f',
  roadLight: '#4a3a4c',
  edge: '#bd7656',
  sand: '#e2a16b',
  pale: '#ffe0a3',
  gold: '#f6ba63',
  ember: '#f07b64',
  teal: '#74d2bd',
  tealDark: '#3d8f91',
  ink: '#171629',
  white: '#fff2d0',
};

export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
export const lerp = (a, b, t) => a + (b - a) * t;

export function makeRng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
