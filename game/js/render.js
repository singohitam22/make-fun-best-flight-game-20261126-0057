// render.js — the chase view: golden-hour sky, turquoise sea, procedural islands
// with a smoking volcano, glowing target rings, the runway, and the seaplane
// itself, all drawn with canvas paths. Nothing here loads a file.

import { groundHeightAt } from './terrain.js';

const VIEW_W = 1280;
const VIEW_H = 720;
const HORIZON_Y = 400;
const FOCAL = 780;

function makeCamera(plane) {
  const back = 16;
  return {
    x: plane.x - Math.sin(plane.heading) * back,
    y: plane.y + 7,
    z: plane.z - Math.cos(plane.heading) * back,
    heading: plane.heading,
    pitch: plane.pitch * 0.55,
    roll: plane.bank * 0.85,
  };
}

// Project a world point into screen space; null when behind the camera.
export function projectPoint(wx, wy, wz, camera) {
  const dx = wx - camera.x;
  const dy = wy - camera.y;
  const dz = wz - camera.z;
  const sh = Math.sin(camera.heading);
  const ch = Math.cos(camera.heading);
  const depth = dx * sh + dz * ch;
  if (depth < 10) return null;
  const lateral = dx * ch - dz * sh;
  const scale = FOCAL / depth;
  let sx = VIEW_W / 2 + lateral * scale;
  let sy = HORIZON_Y - dy * scale + camera.pitch * 420;
  const cr = Math.cos(camera.roll);
  const sr = Math.sin(camera.roll);
  const rx = sx - VIEW_W / 2;
  const ry = sy - HORIZON_Y;
  sx = VIEW_W / 2 + rx * cr - ry * sr;
  sy = HORIZON_Y + rx * sr + ry * cr;
  return { x: sx, y: sy, scale, depth };
}

function drawSky(ctx, camera, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON_Y + 40);
  sky.addColorStop(0, '#2b6cb0');
  sky.addColorStop(0.55, '#7fb6d9');
  sky.addColorStop(0.85, '#ffd9a0');
  sky.addColorStop(1, '#ffb37a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, HORIZON_Y + 40);
  // Low sun, warm and hazy.
  const sunX = VIEW_W * 0.72;
  const sunY = HORIZON_Y - 120 + camera.pitch * 60;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  glow.addColorStop(0, 'rgba(255, 236, 180, 0.95)');
  glow.addColorStop(0.35, 'rgba(255, 200, 120, 0.55)');
  glow.addColorStop(1, 'rgba(255, 200, 120, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fill();
}

function drawClouds(ctx, camera, time) {
  ctx.save();
  for (let i = 0; i < 14; i++) {
    const cx = ((i * 977) % 2600) - 1300;
    const cz = camera.z + 500 + ((i * 613) % 3200);
    const cy = 260 + ((i * 137) % 160);
    const p = projectPoint(cx, cy, cz, camera);
    if (!p) continue;
    const w = 260 * p.scale;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, w, w * 0.32, 0, 0, Math.PI * 2);
    ctx.ellipse(p.x - w * 0.4, p.y + w * 0.05, w * 0.6, w * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSeaSurface(ctx, camera, sparkles, time) {
  const sea = ctx.createLinearGradient(0, HORIZON_Y, 0, VIEW_H);
  sea.addColorStop(0, '#1b8a9c');
  sea.addColorStop(0.5, '#0e6b84');
  sea.addColorStop(1, '#083d5c');
  ctx.fillStyle = sea;
  ctx.fillRect(0, HORIZON_Y, VIEW_W, VIEW_H - HORIZON_Y);
  // Moving sparkle streaks sell the speed over water.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1.5;
  for (const s of sparkles) {
    const p = projectPoint(s.x, 0.5, s.z, camera);
    if (!p || p.y < HORIZON_Y + 4) continue;
    const len = 26 * p.scale;
    const wobble = Math.sin(time * 2 + s.phase) * 4;
    ctx.beginPath();
    ctx.moveTo(p.x - len / 2, p.y + wobble);
    ctx.lineTo(p.x + len / 2, p.y + wobble);
    ctx.stroke();
  }
  // Horizon haze band.
  ctx.fillStyle = 'rgba(255, 214, 160, 0.35)';
  ctx.fillRect(0, HORIZON_Y - 6, VIEW_W, 12);
}

// Volcano cone on the island's peak point, sized in world metres so it never
// balloons when the island is near the frame edge.
function drawVolcanoCone(ctx, camera, island, time) {
  const coneBase = projectPoint(island.peakX, 0, island.peakZ, camera);
  const coneTop = projectPoint(island.peakX, island.peak, island.peakZ, camera);
  if (!coneBase || !coneTop) return;
  if (coneBase.x < -320 || coneBase.x > VIEW_W + 320) return;
  const coneR = 250 * coneBase.scale;
  ctx.fillStyle = '#6b4a3a';
  ctx.beginPath();
  ctx.moveTo(coneBase.x - coneR, coneBase.y);
  ctx.lineTo(coneTop.x, coneTop.y);
  ctx.lineTo(coneBase.x + coneR, coneBase.y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff7a2f';
  ctx.beginPath();
  ctx.ellipse(coneTop.x, coneTop.y, Math.max(3, coneR * 0.16), Math.max(1.5, coneR * 0.05), 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 7; i++) {
    const rise = ((time * 22 + i * 31) % 130);
    const puff = projectPoint(island.peakX + i * 9 - 28, island.peak + rise, island.peakZ, camera);
    if (!puff) continue;
    ctx.fillStyle = `rgba(120, 110, 105, ${0.5 - rise / 300})`;
    ctx.beginPath();
    ctx.arc(puff.x, puff.y, 8 + rise * 0.22 * puff.scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawIsland(ctx, camera, island, time, rand) {
  const base = projectPoint(island.x, 0, island.z, camera);
  if (!base || base.depth > 9000) return;
  const r = island.radius * base.scale;
  if (r < 6) return;
  // Too close to draw as a disc: paint the ground being flown over, so the
  // runway ahead stays readable instead of a giant ellipse swallowing the frame.
  if (r > 750) {
    const ground = ctx.createLinearGradient(0, HORIZON_Y, 0, VIEW_H);
    ground.addColorStop(0, '#e9d29b');
    ground.addColorStop(0.16, '#3f9e5f');
    ground.addColorStop(1, '#1f6b3a');
    ctx.fillStyle = ground;
    ctx.fillRect(0, HORIZON_Y, VIEW_W, VIEW_H - HORIZON_Y);
    if (island.volcano) drawVolcanoCone(ctx, camera, island, time);
    return;
  }
  const top = projectPoint(island.x, island.peak, island.z, camera);
  const peakY = top ? top.y : base.y - r * 0.5;
  // Sand beach ring.
  ctx.fillStyle = '#e9d29b';
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, r, r * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  // Jungle mound.
  const jungle = ctx.createLinearGradient(0, peakY, 0, base.y);
  jungle.addColorStop(0, '#3f9e5f');
  jungle.addColorStop(1, '#1f6b3a');
  ctx.fillStyle = jungle;
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, r * 0.88, r * 0.2, 0, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  if (island.volcano) {
    drawVolcanoCone(ctx, camera, island, time);
  } else {
    // Palm-tree dots scattered on the green.
    ctx.fillStyle = '#14532d';
    const prand = (n) => {
      const v = Math.sin(island.seed + n * 12.9898) * 43758.5453;
      return v - Math.floor(v);
    };
    for (let i = 0; i < island.palms; i++) {
      const px = base.x + (prand(i) - 0.5) * r * 1.5;
      const py = base.y - prand(i + 100) * r * 0.16;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(1.5, Math.min(5, r * 0.012)), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Island name tag, readable at a glance.
  if (base.depth < 5200) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.font = `bold ${Math.max(13, Math.min(22, r * 0.09))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(island.name.toUpperCase(), base.x, peakY - 14);
  }
}

function drawRunwayStrip(ctx, camera, runway) {
  const halfW = runway.width / 2;
  const halfL = runway.length / 2;
  const corners = [
    projectPoint(runway.x - halfW, runway.height, runway.z - halfL, camera),
    projectPoint(runway.x + halfW, runway.height, runway.z - halfL, camera),
    projectPoint(runway.x + halfW, runway.height, runway.z + halfL, camera),
    projectPoint(runway.x - halfW, runway.height, runway.z + halfL, camera),
  ];
  if (corners.some((c) => !c)) return;
  ctx.fillStyle = '#4b5158';
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].x, corners[i].y);
  ctx.closePath();
  ctx.fill();
  // White edge lines so the strip reads at a glance from far away.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  ctx.lineTo(corners[3].x, corners[3].y);
  ctx.moveTo(corners[1].x, corners[1].y);
  ctx.lineTo(corners[2].x, corners[2].y);
  ctx.stroke();
  // Centreline dashes and threshold bars.
  ctx.strokeStyle = '#f5f0dc';
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const t0 = i / 6;
    const t1 = (i + 0.45) / 6;
    const a = projectPoint(runway.x, runway.height + 0.4, runway.z - halfL + t0 * runway.length, camera);
    const b = projectPoint(runway.x, runway.height + 0.4, runway.z - halfL + t1 * runway.length, camera);
    if (!a || !b) continue;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  const far = projectPoint(runway.x, runway.height + 0.4, runway.z + halfL - 12, camera);
  if (far) {
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RUNWAY', far.x, far.y - 10);
  }
}

function drawTargetRing(ctx, camera, ring, isNext, time) {
  const c = projectPoint(ring.x, ring.y, ring.z, camera);
  if (!c || c.depth > 6000) return;
  const radius = ring.radius * c.scale;
  if (radius < 3) return;
  const pulse = 0.75 + Math.sin(time * 4) * 0.25;
  const color = ring.state === 'hit' ? '#7dffd4'
    : ring.state === 'clip' ? '#ff8a7a'
    : ring.state === 'miss' ? '#8a97a3'
    : isNext ? `rgba(125, 255, 212, ${pulse})` : 'rgba(190, 210, 225, 0.55)';
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, radius * 0.16);
  ctx.shadowColor = color;
  ctx.shadowBlur = isNext ? 18 : 6;
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, radius, radius * 0.92, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.lineWidth = Math.max(1, radius * 0.05);
  ctx.setLineDash([radius * 0.18, radius * 0.14]);
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, radius * 0.72, radius * 0.66, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  if (isNext) {
    ctx.fillStyle = color;
    ctx.font = `bold ${Math.max(12, radius * 0.28)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(`RING ${ring.index + 1}`, c.x, c.y - radius - 10);
    const dist = Math.max(0, Math.round(ring.z - camera.z));
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`${dist}m`, c.x, c.y + radius + 20);
  }
}

function drawChasePlane(ctx, plane, time) {
  const cx = VIEW_W / 2;
  const cy = VIEW_H - 128;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.bank * 0.9);
  const bob = Math.sin(time * 2.1) * 2;
  ctx.translate(0, bob);
  // Soft shadow glow under the aircraft.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 108, 150, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wings: wide, slightly swept, teal tips.
  ctx.fillStyle = '#e8eef2';
  ctx.beginPath();
  ctx.moveTo(-14, -8);
  ctx.lineTo(-168, 26);
  ctx.lineTo(-168, 44);
  ctx.lineTo(-10, 26);
  ctx.closePath();
  ctx.moveTo(14, -8);
  ctx.lineTo(168, 26);
  ctx.lineTo(168, 44);
  ctx.lineTo(10, 26);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0e7d8c';
  ctx.fillRect(-168, 26, 26, 18);
  ctx.fillRect(142, 26, 26, 18);
  // Fuselage: foreshortened, nose away from the camera.
  const fuselage = ctx.createLinearGradient(-20, 0, 20, 0);
  fuselage.addColorStop(0, '#c8d2da');
  fuselage.addColorStop(0.5, '#ffffff');
  fuselage.addColorStop(1, '#c8d2da');
  ctx.fillStyle = fuselage;
  ctx.beginPath();
  ctx.moveTo(-24, 96);
  ctx.quadraticCurveTo(-30, 0, -16, -78);
  ctx.quadraticCurveTo(0, -92, 16, -78);
  ctx.quadraticCurveTo(30, 0, 24, 96);
  ctx.quadraticCurveTo(0, 108, -24, 96);
  ctx.closePath();
  ctx.fill();
  // Teal cheatline along the fuselage.
  ctx.fillStyle = '#0e7d8c';
  ctx.beginPath();
  ctx.moveTo(-24, 62);
  ctx.quadraticCurveTo(-27, 10, -17, -58);
  ctx.lineTo(-11, -58);
  ctx.quadraticCurveTo(-19, 10, -16, 62);
  ctx.closePath();
  ctx.moveTo(24, 62);
  ctx.quadraticCurveTo(27, 10, 17, -58);
  ctx.lineTo(11, -58);
  ctx.quadraticCurveTo(19, 10, 16, 62);
  ctx.closePath();
  ctx.fill();
  // Cabin windows.
  ctx.fillStyle = '#12303f';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(-8 + i * 5.5, -42 - i * 2, 2.4, 0, Math.PI * 2);
    ctx.arc(8 - i * 5.5, -42 - i * 2, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Spinning propeller disc at the nose.
  ctx.save();
  ctx.translate(0, -84);
  ctx.rotate(plane.propellerAngle);
  ctx.strokeStyle = 'rgba(40, 50, 60, 0.5)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-26, 0);
  ctx.lineTo(26, 0);
  ctx.moveTo(0, -26);
  ctx.lineTo(0, 26);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#12303f';
  ctx.beginPath();
  ctx.arc(0, -84, 6, 0, Math.PI * 2);
  ctx.fill();
  // Tailplane and orange fin with the Samudra mark.
  ctx.fillStyle = '#e8eef2';
  ctx.beginPath();
  ctx.moveTo(-16, 78);
  ctx.lineTo(-72, 96);
  ctx.lineTo(-72, 106);
  ctx.lineTo(-12, 96);
  ctx.closePath();
  ctx.moveTo(16, 78);
  ctx.lineTo(72, 96);
  ctx.lineTo(72, 106);
  ctx.lineTo(12, 96);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff7a2f';
  ctx.beginPath();
  ctx.moveTo(-14, 92);
  ctx.lineTo(-6, 34);
  ctx.lineTo(10, 34);
  ctx.lineTo(16, 92);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SX', 1, 76);
  // Navigation lights: red port, green starboard.
  const blink = Math.sin(time * 5) > 0;
  ctx.fillStyle = blink ? '#ff3b30' : 'rgba(255, 59, 48, 0.35)';
  ctx.beginPath();
  ctx.arc(-168, 34, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = blink ? '#34e07a' : 'rgba(52, 224, 122, 0.35)';
  ctx.beginPath();
  ctx.arc(168, 34, 5, 0, Math.PI * 2);
  ctx.fill();
  // Damage smoke trails from the engine when the hull is hurt.
  ctx.restore();
}

function drawParticles(ctx, camera, particles, time) {
  for (const p of particles) {
    const proj = projectPoint(p.x, p.y, p.z, camera);
    if (!proj) continue;
    ctx.fillStyle = `rgba(90, 85, 80, ${Math.max(0, p.life / 1.4) * 0.7})`;
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, 10 * proj.scale + 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

// The full frame: sky, clouds, sea, islands, runways, rings, plane, effects.
export function drawWorld(ctx, state) {
  const plane = state.plane;
  const camera = makeCamera(plane);
  const time = state.time;
  drawSky(ctx, camera, time);
  drawClouds(ctx, camera, time);
  drawSeaSurface(ctx, camera, state.sparkles, time);
  const sorted = [...state.archipelago.islands].sort((a, b) => (b.z - plane.z) - (a.z - plane.z));
  for (const island of sorted) {
    drawIsland(ctx, camera, island, time);
    drawRunwayStrip(ctx, camera, island.runway);
  }
  const next = state.nextRing;
  for (const ring of state.rings) {
    if (ring.z < plane.z - 60) continue;
    if (ring.z > plane.z + 6000) continue;
    drawTargetRing(ctx, camera, ring, ring === next, time);
  }
  drawParticles(ctx, camera, state.particles, time);
  drawChasePlane(ctx, plane, time);
}

