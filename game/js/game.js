// game.js — Samudra Express: state machine, missions, scoring, autopilot and
// the deterministic screenshot presets (?demo=1&shot=takeoff|rings|cruise|landing).

import { buildArchipelago, groundHeightAt, seaSparkles } from './terrain.js';
import { createPlaneState, updateFlight, applyDamage } from './plane.js';
import { buildRingCourse, nextRingForLeg, checkRingPass } from './rings.js';
import { createInput, wasPressed, clearPressed } from './input.js';
import { createAudioEngine } from './audio.js';
import { drawWorld } from './render.js';
import { drawHud, drawTitleScreen, drawEndScreen } from './hud.js';

export const GAME_SEED = 20261126;

export function createGame(canvas) {
  const ctx = canvas.getContext('2d');
  const archipelago = buildArchipelago(GAME_SEED);
  const rings = buildRingCourse(archipelago);
  const legs = archipelago.islands.slice(0, -1).map((island, i) => ({
    name: `${island.name} → ${archipelago.islands[i + 1].name}`,
    brief: i === 0 ? 'Thread the rings, land at Kencana.'
      : i === 1 ? 'Mind the volcano ash over Pulau Api.'
      : 'Sunset delivery to Pulau Senja.',
    destination: archipelago.islands[i + 1],
  }));

  const state = {
    canvas, ctx,
    archipelago, rings, legs,
    legIndex: 0,
    plane: createPlaneState(archipelago.islands[0].runway),
    input: createInput(),
    audio: createAudioEngine(),
    mode: 'title', // title | flying | paused | landed | crashed | complete
    score: 0,
    combo: 0,
    ringsHit: 0,
    ringsTotal: rings.length,
    time: 0,
    simTime: 0,
    message: '',
    subMessage: '',
    messageColor: '#ffffff',
    messageUntil: 0,
    crashReason: '',
    landingBonus: 0,
    demo: false,
    sparkles: seaSparkles(archipelago, 0, 90),
    particles: [],
    shotReady: false,
  };
  state.plane.groundHeight = archipelago.islands[0].runway.height;
  state.nextRing = nextRingForLeg(rings, 0);

  const params = new URLSearchParams(window.location.search);
  state.demo = params.get('demo') === '1';
  if (state.demo) {
    state.mode = 'flying';
    state.plane.throttle = 0.75;
    applyShotPreset(state, params.get('shot') || 'rings');
  }
  window.__samudra = state;
  return state;
}

function applyShotPreset(state, shot) {
  const plane = state.plane;
  const islands = state.archipelago.islands;
  if (shot === 'takeoff') {
    plane.z = islands[0].runway.z - 120;
    plane.y = islands[0].runway.height + 2.2;
    plane.speed = 34;
    plane.throttle = 1;
    plane.onGround = true;
    plane.groundHeight = islands[0].runway.height;
    state.rings.forEach((r) => { if (r.z < 1200) r.state = 'pending'; });
  } else if (shot === 'cruise') {
    plane.z = 8800;
    plane.y = 235;
    plane.speed = 62;
    plane.throttle = 0.72;
    plane.onGround = false;
    // Mid-route on leg 2: leg 1 is done, so the autopilot chases leg 2's
    // rings toward Pulau Api instead of turning back to Kencana.
    state.legIndex = 1;
    state.rings.forEach((r) => { if (r.z < 8800) r.state = 'hit'; });
    state.ringsHit = state.rings.filter((r) => r.state === 'hit').length;
    state.score = state.ringsHit * 100;
  } else if (shot === 'landing') {
    const dest = islands[1];
    plane.z = dest.runway.z - 700;
    plane.x = dest.runway.x + 40;
    plane.y = 90;
    plane.speed = 48;
    plane.throttle = 0.42;
    plane.onGround = false;
    state.rings.forEach((r) => { if (r.leg === 0) r.state = 'hit'; });
    state.ringsHit = state.rings.filter((r) => r.state === 'hit').length;
    state.score = state.ringsHit * 100;
  } else {
    // 'rings': mid-leg, a glowing gate dead ahead over open sea.
    plane.z = 2100;
    plane.y = 132;
    plane.speed = 58;
    plane.throttle = 0.72;
    plane.onGround = false;
    state.rings.forEach((r) => { if (r.z < 2100) r.state = 'hit'; });
    state.ringsHit = state.rings.filter((r) => r.state === 'hit').length;
    state.score = state.ringsHit * 100;
  }
  state.nextRing = nextRingForLeg(state.rings, state.legIndex);
  state.shotReady = true;
}

function showMessage(state, text, sub, color, seconds) {
  state.message = text;
  state.subMessage = sub || '';
  state.messageColor = color || '#ffffff';
  state.messageUntil = state.time + (seconds || 2.2);
}

function updateAutopilot(state) {
  const plane = state.plane;
  const input = state.input;
  const target = state.nextRing;
  const leg = state.legs[state.legIndex];
  input.throttleUp = false;
  input.throttleDown = false;
  input.turnLeft = false;
  input.turnRight = false;
  input.pitchUp = false;
  input.pitchDown = false;
  input.airbrake = false;
  input.mouseBank = 0;
  input.mousePitch = 0;
  if (!leg) return;
  let tx;
  let ty;
  let desiredThrottle = 0.72;
  if (plane.onGround) {
    // Departure: roll straight down the runway, chase nothing yet.
    tx = plane.x;
    ty = plane.y + 40;
    desiredThrottle = 1;
  } else if (target && target.z - plane.z < 5200) {
    tx = target.x;
    ty = target.y;
  } else {
    tx = leg.destination.runway.x;
    ty = plane.z > leg.destination.runway.z - 1800 ? leg.destination.runway.height + 26 : 170;
    desiredThrottle = plane.z > leg.destination.runway.z - 1800 ? 0.42 : 0.6;
  }
  const dx = tx - plane.x;
  const dy = ty - plane.y;
  // Proportional steering: gentle bank toward the target, never a hard swing.
  input.mouseBank = Math.max(-0.5, Math.min(0.5, -dx * 0.004));
  input.mousePitch = Math.max(-0.18, Math.min(0.18, dy * 0.004));
  if (plane.throttle < desiredThrottle) input.throttleUp = true;
  if (plane.throttle > desiredThrottle + 0.05) input.throttleDown = true;
}

function handleLanding(state) {
  const leg = state.legs[state.legIndex];
  const plane = state.plane;
  const runway = leg.destination.runway;
  const aligned = Math.abs(plane.x - runway.x) < 20;
  const gentle = plane.speed < 58 && Math.abs(plane.verticalSpeed) < 9;
  const quality = Math.max(0, 500 - Math.round(Math.abs(plane.x - runway.x) * 8) - Math.round(plane.speed * 4));
  state.landingBonus = quality;
  state.score += 1000 + quality;
  state.plane.fuel = 100;
  state.plane.hull = Math.min(100, state.plane.hull + 15);
  state.plane.speed = 0;
  state.plane.throttle = 0;
  state.plane.onGround = true;
  state.plane.groundHeight = runway.height;
  state.audio.playFanfare();
  if (state.legIndex >= state.legs.length - 1) {
    state.mode = 'complete';
    showMessage(state, 'ROUTE COMPLETE!', `Final score ${state.score}`, '#ffd27a', 6);
  } else {
    state.mode = 'landed';
    showMessage(state, `DELIVERED — ${leg.destination.name.toUpperCase()}`, `Landing bonus +${quality}  ·  press ENTER for leg ${state.legIndex + 2}`, '#7dffd4', 5);
  }
}

function handleCrash(state, reason) {
  state.mode = 'crashed';
  state.crashReason = reason;
  state.audio.playThud();
  state.plane.speed = 0;
  spawnCrashParticles(state);
}

function spawnCrashParticles(state) {
  for (let i = 0; i < 26; i++) {
    state.particles.push({
      x: state.plane.x + (Math.random() - 0.5) * 40,
      y: state.plane.y + (Math.random() - 0.5) * 20,
      z: state.plane.z + (Math.random() - 0.5) * 40,
      life: 1.4,
      kind: 'smoke',
    });
  }
}

function stepGame(state, dt) {
  const plane = state.plane;
  const previousZ = plane.z;
  if (state.mode === 'flying') {
    if (state.demo) updateAutopilot(state);
    plane.groundHeight = groundHeightAt(state.archipelago, plane.x, plane.z);
    updateFlight(plane, state.input, dt);
    state.audio.setFlightSound(plane.throttle, plane.speed, !plane.onGround);

    // Rings: the heart of the score.
    const ringEvent = checkRingPass(plane, state.nextRing, previousZ);
    if (ringEvent === 'hit') {
      state.combo += 1;
      state.ringsHit += 1;
      const points = 100 * state.combo;
      state.score += points;
      showMessage(state, `RING +${points}`, state.combo > 1 ? `Combo x${state.combo}` : '', '#7dffd4', 1.6);
      state.audio.playRingChime(state.combo);
      state.nextRing = nextRingForLeg(state.rings, state.legIndex);
    } else if (ringEvent === 'clip') {
      state.combo = 0;
      applyDamage(plane, 8, 'ring clip');
      showMessage(state, 'RING CLIPPED −8 HULL', 'Thread the centre next time', '#ff8a7a', 1.8);
      state.audio.playThud();
      state.nextRing = nextRingForLeg(state.rings, state.legIndex);
    } else if (ringEvent === 'miss') {
      state.combo = 0;
      showMessage(state, 'RING MISSED', 'Combo reset', '#ffd27a', 1.4);
      state.nextRing = nextRingForLeg(state.rings, state.legIndex);
    }

    // Fuel starvation: the engine quits and the glide begins.
    if (!plane.engineOn && plane.fuel <= 0 && state.mode === 'flying') {
      showMessage(state, 'FUEL EMPTY — GLIDING', 'Find a runway or the sea', '#ff5d4d', 3);
    }
    // One-time low-fuel warning while there is still time to divert.
    if (plane.fuel < 25 && !state.lowFuelWarned) {
      state.lowFuelWarned = true;
      showMessage(state, 'LOW FUEL', 'Throttle back or land soon', '#ff5d4d', 2.5);
    }
    if (plane.fuel > 30) state.lowFuelWarned = false;

    // Ground and sea contact.
    const ground = groundHeightAt(state.archipelago, plane.x, plane.z);
    const leg = state.legs[state.legIndex];
    const runway = leg ? leg.destination.runway : null;
    const overRunway = runway
      && Math.abs(plane.x - runway.x) < runway.width / 2 + 6
      && Math.abs(plane.z - runway.z) < runway.length / 2;
    if (!plane.onGround && plane.y <= ground + 1.5) {
      if (overRunway && plane.speed < 58 && Math.abs(plane.verticalSpeed) < 9 && ground > 0) {
        plane.y = runway.height + 2.2;
        handleLanding(state);
      } else if (ground <= 0 && plane.speed < 38 && Math.abs(plane.verticalSpeed) < 7) {
        handleCrash(state, 'Ditched in the sea — cargo lost, pilot safe.');
      } else {
        handleCrash(state, ground > 0 ? 'Crashed into the island.' : 'Ditched at speed — hull broke up.');
      }
    }
    if (plane.hull <= 0) handleCrash(state, 'Hull gave out mid-air.');
    if (plane.y > 600) {
      plane.y = 600;
      showMessage(state, 'CEILING 600m', 'Too high — the old girl cannot climb further', '#ffd27a', 1.6);
    }
  }

  // Particles age out.
  for (const p of state.particles) p.life -= dt;
  state.particles = state.particles.filter((p) => p.life > 0);
  state.time += dt;
  state.simTime += dt;
}

function startRun(state) {
  state.legIndex = 0;
  state.score = 0;
  state.combo = 0;
  state.ringsHit = 0;
  state.rings.forEach((ring) => { ring.state = 'pending'; });
  const home = state.archipelago.islands[0].runway;
  state.plane = createPlaneState(home);
  state.plane.groundHeight = home.height;
  state.nextRing = nextRingForLeg(state.rings, 0);
  state.particles = [];
  state.lowFuelWarned = false;
  // The title screen's autopilot steers with the mouse channels; clear them
  // so manual flight starts level instead of inheriting its last bank.
  state.input.mouseBank = 0;
  state.input.mousePitch = 0;
  state.mode = 'flying';
}

function restartLeg(state) {
  const legIndex = state.legIndex;
  const home = legIndex === 0
    ? state.archipelago.islands[0].runway
    : state.legs[legIndex - 1].destination.runway;
  state.plane = createPlaneState(home);
  state.plane.groundHeight = home.height;
  state.mode = 'flying';
  state.message = '';
  state.subMessage = '';
}

export function updateGame(state, dt) {
  const input = state.input;
  if (wasPressed(input, 'KeyM')) state.audio.toggleMute();
  if (state.mode === 'title') {
    updateAutopilot(state);
    state.plane.groundHeight = groundHeightAt(state.archipelago, state.plane.x, state.plane.z);
    updateFlight(state.plane, input, dt);
    if (wasPressed(input, 'Enter') || wasPressed(input, 'Space')) {
      state.audio.startAudio();
      startRun(state);
      showMessage(state, 'LEG 1 — MAIL RUN', 'Thread the rings, land at Pulau Kencana', '#7dffd4', 3);
    }
  } else if (state.mode === 'flying') {
    // Manual flight owns the mouse channels; the autopilot's last steer must
    // not linger once the player is in control.
    if (!state.demo && !input.mouseActive) {
      input.mouseBank = 0;
      input.mousePitch = 0;
    }
    if (wasPressed(input, 'KeyP') || wasPressed(input, 'Escape')) state.mode = 'paused';
    stepGame(state, dt);
  } else if (state.mode === 'paused') {
    if (wasPressed(input, 'KeyP') || wasPressed(input, 'Escape') || wasPressed(input, 'Enter')) {
      state.mode = 'flying';
    }
  } else if (state.mode === 'landed') {
    if (wasPressed(input, 'Enter')) {
      state.legIndex += 1;
      restartLeg(state);
      showMessage(state, `LEG ${state.legIndex + 1}`, state.legs[state.legIndex].brief, '#7dffd4', 3);
    }
  } else if (state.mode === 'crashed' || state.mode === 'complete') {
    if (wasPressed(input, 'Enter')) {
      startRun(state);
      showMessage(state, 'LEG 1 — MAIL RUN', 'Thread the rings, land at Pulau Kencana', '#7dffd4', 3);
    }
  }
  clearPressed(input);
  if (state.mode === 'title' || state.demo) {
    state.sparkles = seaSparkles(state.archipelago, state.plane.z, 90);
  }
}

export function renderGame(state) {
  const { ctx } = state;
  drawWorld(ctx, state);
  if (state.mode === 'title') {
    drawTitleScreen(ctx, state);
  } else {
    drawHud(ctx, state);
    if (state.mode === 'paused') {
      ctx.fillStyle = 'rgba(4, 16, 26, 0.55)';
      ctx.fillRect(0, 0, 1280, 720);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 44px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', 640, 350);
      ctx.font = '18px sans-serif';
      ctx.fillText('P — resume   ·   M — mute', 640, 392);
    }
    if (state.mode === 'crashed' || state.mode === 'complete') {
      drawEndScreen(ctx, state);
    }
    if (state.mode === 'landed') {
      ctx.fillStyle = 'rgba(4, 16, 26, 0.45)';
      ctx.fillRect(0, 470, 1280, 110);
      ctx.fillStyle = '#7dffd4';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`DELIVERED  ·  SCORE ${state.score}  ·  LANDING BONUS +${state.landingBonus}`, 640, 515);
      ctx.fillStyle = '#ffffff';
      ctx.font = '18px sans-serif';
      ctx.fillText('Press ENTER for the next leg — fuel topped up, hull patched', 640, 548);
    }
  }
}
