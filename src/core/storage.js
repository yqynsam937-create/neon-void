// localStorage persistence: best score + settings.
const KEY = 'neonvoid_v1';

export function loadBest() {
  try { return +localStorage.getItem(KEY + '_best') || 0; } catch { return 0; }
}
export function saveBest(v) {
  try { localStorage.setItem(KEY + '_best', String(v)); } catch { /* private mode */ }
}
export function loadSettings() {
  const def = { mute: false, vibration: true, reduceFlash: false, leftHand: false, bestCombo: 0, bestWave: 0 };
  try { return { ...def, ...(JSON.parse(localStorage.getItem(KEY + '_settings') || '{}')) }; }
  catch { return def; }
}
export function saveSettings(s) {
  try { localStorage.setItem(KEY + '_settings', JSON.stringify(s)); } catch { /* private mode */ }
}
