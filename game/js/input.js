// input.js — keyboard and mouse controls. One object, read every fixed step.

export function createInput() {
  const keys = new Set();
  const input = {
    throttleUp: false,
    throttleDown: false,
    turnLeft: false,
    turnRight: false,
    pitchUp: false,
    pitchDown: false,
    airbrake: false,
    mouseBank: 0,
    mousePitch: 0,
    mouseActive: false,
    pressed: new Set(),
  };

  function refresh() {
    input.throttleUp = keys.has('KeyW');
    input.throttleDown = keys.has('KeyS');
    input.turnLeft = keys.has('KeyA') || keys.has('ArrowLeft');
    input.turnRight = keys.has('KeyD') || keys.has('ArrowRight');
    input.pitchUp = keys.has('ArrowUp');
    input.pitchDown = keys.has('ArrowDown');
    input.airbrake = keys.has('Space');
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) input.pressed.add(event.code);
    keys.add(event.code);
    refresh();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    refresh();
  });
  window.addEventListener('blur', () => {
    keys.clear();
    input.mouseBank = 0;
    input.mousePitch = 0;
    refresh();
  });

  // Mouse: hold the left button and drag — the plane banks toward the cursor
  // and pitches with it, so the game is fully playable with keyboard + mouse.
  let dragging = false;
  window.addEventListener('mousedown', (event) => {
    if (event.button === 0) {
      dragging = true;
      input.mouseActive = true;
    }
  });
  window.addEventListener('mouseup', () => {
    dragging = false;
    input.mouseActive = false;
    input.mouseBank = 0;
    input.mousePitch = 0;
  });
  window.addEventListener('mousemove', (event) => {
    if (!dragging) return;
    const nx = (event.clientX / window.innerWidth) * 2 - 1;
    const ny = (event.clientY / window.innerHeight) * 2 - 1;
    input.mouseBank = Math.max(-0.6, Math.min(0.6, nx * 0.6));
    input.mousePitch = Math.max(-0.18, Math.min(0.18, -ny * 0.18));
  });
  return input;
}

export function wasPressed(input, code) {
  return input.pressed.has(code);
}

export function clearPressed(input) {
  input.pressed.clear();
}

// Drop every held key — used when the game loses focus mid-flight.
export function resetInput(input) {
  input.throttleUp = false;
  input.throttleDown = false;
  input.turnLeft = false;
  input.turnRight = false;
  input.pitchUp = false;
  input.pitchDown = false;
  input.airbrake = false;
  input.mouseBank = 0;
  input.mousePitch = 0;
  input.mouseActive = false;
  input.pressed.clear();
}
