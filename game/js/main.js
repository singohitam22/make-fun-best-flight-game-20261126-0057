// main.js — boot: size the canvas to its 1280x720 stage, run the fixed-step
// loop and hand every frame to the game. No network, no build step.

import { createGame, updateGame, renderGame } from './game.js';

const STAGE_W = 1280;
const STAGE_H = 720;

function fitCanvas(canvas) {
  const scale = Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
  canvas.style.width = `${Math.floor(STAGE_W * scale)}px`;
  canvas.style.height = `${Math.floor(STAGE_H * scale)}px`;
}

function bootGame() {
  const canvas = document.getElementById('game');
  canvas.width = STAGE_W;
  canvas.height = STAGE_H;
  fitCanvas(canvas);
  window.addEventListener('resize', () => fitCanvas(canvas));
  // Surface any load-time failure where the screenshot harness can see it.
  window.addEventListener('error', (event) => {
    window.__samudraError = String(event.message || event.error || 'unknown error');
  });

  const state = createGame(canvas);
  const STEP = 1 / 60;
  let last = performance.now();
  let accumulator = 0;

  function frame(now) {
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      updateGame(state, STEP);
      accumulator -= STEP;
    }
    renderGame(state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootGame);
} else {
  bootGame();
}
