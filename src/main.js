import { Game } from './game.js';
import { Renderer } from './renderer.js';
import { W } from './constants.js';
import { Sound } from './sound.js';

const canvas = document.querySelector('#game-canvas');
const stage = document.querySelector('#game-stage');
const startScreen = document.querySelector('#start-screen');
const pauseScreen = document.querySelector('#pause-screen');
const overScreen = document.querySelector('#over-screen');
const startButton = document.querySelector('#start-button');
const resumeButton = document.querySelector('#resume-button');
const restartButton = document.querySelector('#restart-button');
const pauseButton = document.querySelector('#pause-button');
const soundButton = document.querySelector('#sound-button');
const hud = document.querySelector('#hud');
const scoreValue = document.querySelector('#score-value');
const distanceValue = document.querySelector('#distance-value');
const shardsValue = document.querySelector('#shards-value');
const comboValue = document.querySelector('#combo-value');
const hearts = [...document.querySelectorAll('.heart')];
const resultScore = document.querySelector('#result-score');
const resultBest = document.querySelector('#result-best');
const sideBest = document.querySelector('#side-best');
const sound = new Sound();
const renderer = new Renderer(canvas);

function setOverlay(state) {
  startScreen.hidden = state !== 'menu';
  pauseScreen.hidden = state !== 'paused';
  overScreen.hidden = state !== 'gameover';
  hud.hidden = state !== 'playing';
  pauseButton.hidden = state !== 'playing';
  stage.dataset.state = state;
}

const game = new Game(renderer, sound, {
  onState: state => {
    setOverlay(state);
    if (state === 'gameover') {
      resultScore.textContent = String(game.score).padStart(5, '0');
      resultBest.textContent = String(game.best).padStart(5, '0');
      sideBest.textContent = String(game.best).padStart(5, '0');
    }
  },
  onHud: data => {
    scoreValue.textContent = String(data.score).padStart(5, '0');
    distanceValue.textContent = `${data.distance}m`;
    shardsValue.textContent = String(data.shards).padStart(2, '0');
    comboValue.textContent = data.combo > 1 ? `×${Math.min(5, Math.floor(1 + data.combo / 3))}` : '';
    hearts.forEach((heart, i) => heart.classList.toggle('lost', i >= data.lives));
    sideBest.textContent = String(data.best).padStart(5, '0');
  },
});

function updateSoundButton() {
  soundButton.textContent = sound.muted ? '♪ OFF' : '♪ ON';
  soundButton.setAttribute('aria-pressed', String(!sound.muted));
}
updateSoundButton();
document.querySelector('#menu-best').textContent = String(game.best).padStart(5, '0');
setOverlay('menu');

startButton.addEventListener('click', () => game.start());
restartButton.addEventListener('click', () => game.start());
resumeButton.addEventListener('click', () => game.resume());
pauseButton.addEventListener('click', () => game.pause());
soundButton.addEventListener('click', () => { sound.setMuted(!sound.muted); updateSoundButton(); if (!sound.muted) sound.unlock(); });

let pointer = null;
function point(e) {
  const rect = canvas.getBoundingClientRect();
  return { x: (e.clientX - rect.left) * W / rect.width, y: (e.clientY - rect.top) * 390 / rect.height };
}
canvas.addEventListener('pointerdown', e => {
  if (game.state !== 'playing') return;
  e.preventDefault();
  canvas.setPointerCapture?.(e.pointerId);
  const p = point(e);
  pointer = { id: e.pointerId, x: p.x, y: p.y, lastX: p.x, movedX: false, movedY: false };
});
canvas.addEventListener('pointermove', e => {
  if (!pointer || pointer.id !== e.pointerId || game.state !== 'playing') return;
  const p = point(e);
  const dx = p.x - pointer.x;
  const dy = p.y - pointer.y;
  if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 7) {
    pointer.movedX = true;
    // The runner tracks the finger's lane directly: no virtual stick or dead-zone guessing.
    game.laneFromX(p.x);
  }
  if (Math.abs(dy) > 9) pointer.movedY = true;
  pointer.lastX = p.x;
});
function finishPointer(e) {
  if (!pointer || pointer.id !== e.pointerId) return;
  const p = point(e);
  const dx = p.x - pointer.x;
  const dy = p.y - pointer.y;
  if (Math.abs(dy) > Math.abs(dx) && dy < -18) game.jump();
  else if (Math.abs(dy) > Math.abs(dx) && dy > 22) game.slide();
  else if (Math.abs(dx) > 18) game.laneFromX(p.x);
  else if (!pointer.movedX && !pointer.movedY) game.jump();
  pointer = null;
}
canvas.addEventListener('pointerup', finishPointer);
canvas.addEventListener('pointercancel', () => { pointer = null; });

window.addEventListener('keydown', e => {
  const key = e.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(key)) e.preventDefault();
  if (key === 'escape' || key === 'p') {
    if (game.state === 'playing') game.pause(); else if (game.state === 'paused') game.resume();
  } else if (key === 'arrowleft' || key === 'a') game.moveLane(-1);
  else if (key === 'arrowright' || key === 'd') game.moveLane(1);
  else if (key === 'arrowup' || key === 'w' || key === ' ') game.jump();
  else if (key === 'arrowdown' || key === 's') game.slide();
  else if (key === 'enter' && game.state !== 'playing') game.start();
});

let last = performance.now();
let elapsed = 0;
function frame(now) {
  const dt = Math.min(0.04, (now - last) / 1000);
  last = now;
  elapsed += dt;
  if (document.visibilityState !== 'hidden') {
    game.update(dt);
    game.render(elapsed);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
