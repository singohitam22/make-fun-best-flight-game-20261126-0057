// plane.js — the courier seaplane's flight model: throttle, pitch, bank, stall,
// fuel burn and hull damage. Pure numbers in, pure numbers out; no drawing here.

export function createPlaneState(homeRunway) {
  return {
    x: homeRunway.x,
    y: homeRunway.height + 2.2,
    z: homeRunway.z - homeRunway.length / 2 + 30,
    heading: 0,
    speed: 0,
    throttle: 0,
    pitch: 0,
    bank: 0,
    verticalSpeed: 0,
    fuel: 100,
    hull: 100,
    onGround: true,
    engineOn: true,
    propellerAngle: 0,
  };
}

const MAX_SPEED = 92;      // m/s at full throttle
const STALL_SPEED = 27;    // m/s, below this the wing stops flying
const ROTATE_SPEED = 36;   // m/s, fast enough to lift off the runway

export function updateFlight(plane, input, dt) {
  // Throttle: W / S keys, clamped 0..1. No fuel, no thrust.
  if (input.throttleUp) plane.throttle = Math.min(1, plane.throttle + dt * 0.7);
  if (input.throttleDown) plane.throttle = Math.max(0, plane.throttle - dt * 0.7);
  if (!plane.engineOn) plane.throttle = 0;

  // Bank: A / D or arrow keys. Banking turns the aircraft.
  const bankTarget = (input.turnRight ? 1 : 0) - (input.turnLeft ? 1 : 0);
  const bankGoal = bankTarget * 0.62 + input.mouseBank;
  plane.bank += (bankGoal - plane.bank) * Math.min(1, dt * 4.5);
  const turnRate = -plane.bank * (0.25 + plane.speed * 0.002);
  plane.heading += turnRate * dt;

  // Pitch: arrow up climbs, arrow down descends (arcade-friendly).
  const pitchTarget = (input.pitchUp ? 1 : 0) - (input.pitchDown ? 1 : 0);
  const pitchGoal = pitchTarget * 0.21 + input.mousePitch;
  plane.pitch += (pitchGoal - plane.pitch) * Math.min(1, dt * 4.0);

  // Speed chases the throttle setting; drag grows with the square of speed.
  const targetSpeed = plane.engineOn ? 24 + plane.throttle * (MAX_SPEED - 24) : 0;
  const drag = 0.35 + plane.speed * 0.004;
  plane.speed += (targetSpeed - plane.speed) * Math.min(1, dt * drag);
  if (input.airbrake) plane.speed = Math.max(0, plane.speed - dt * 26);

  // Lift: climbing trades speed for altitude; below stall speed we sink.
  const climbRate = Math.sin(plane.pitch) * plane.speed;
  let sink = 0;
  if (plane.speed < STALL_SPEED && !plane.onGround) sink = (STALL_SPEED - plane.speed) * 0.55;
  plane.verticalSpeed = climbRate - sink;
  plane.y += plane.verticalSpeed * dt;
  if (plane.y < 0) plane.y = 0;

  // Liftoff: once fast enough on the runway, the wheels leave the ground.
  if (plane.onGround && plane.speed > ROTATE_SPEED && plane.pitch > 0.02) {
    plane.onGround = false;
  }
  if (plane.onGround) plane.y = plane.groundHeight + 2.2;

  // Move along the heading.
  plane.x += Math.sin(plane.heading) * plane.speed * dt;
  plane.z += Math.cos(plane.heading) * plane.speed * dt;
  plane.propellerAngle += dt * (4 + plane.throttle * 42);

  // Fuel: thirsty at full throttle, sips at cruise.
  if (plane.engineOn && plane.throttle > 0.02) {
    plane.fuel = Math.max(0, plane.fuel - dt * (0.10 + plane.throttle * 0.16));
    if (plane.fuel <= 0) plane.engineOn = false;
  }
  return plane;
}

export function applyDamage(plane, amount, reason) {
  plane.hull = Math.max(0, plane.hull - amount);
  return { damage: amount, reason, hullLeft: plane.hull };
}

// True while the wing has no lift: slow, airborne, and sinking.
export function isStalled(plane) {
  return !plane.onGround && plane.speed < STALL_SPEED;
}

// A successful landing tops the tanks up and patches the hull.
export function refuelAndPatch(plane) {
  plane.fuel = 100;
  plane.hull = Math.min(100, plane.hull + 15);
  plane.engineOn = true;
  return plane;
}
