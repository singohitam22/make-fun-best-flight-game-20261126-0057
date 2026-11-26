// hud.js — the lit instruments: altitude / speed / heading, fuel and hull,
// compass tape, attitude ball, mission panel and the title / end screens.

const PANEL = 'rgba(6, 24, 36, 0.62)';
const PANEL_EDGE = 'rgba(125, 255, 212, 0.5)';
const INK_GREEN = '#a9f5d6';
const INK_AMBER = '#ffd27a';

function drawPanel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function drawGaugeBar(ctx, x, y, w, h, fraction, color, label, valueText) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, fraction)) * w, h);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#eafff6';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 4, y - 5);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w - 4, y - 5);
}

export function drawHud(ctx, state) {
  const plane = state.plane;
  const W = 1280;
  ctx.save();
  // Top-left: the three primary flight instruments.
  drawPanel(ctx, 16, 14, 320, 86);
  ctx.textAlign = 'left';
  ctx.fillStyle = INK_GREEN;
  ctx.font = 'bold 13px monospace';
  ctx.fillText('ALT', 30, 36);
  ctx.fillText('SPD km/h', 130, 36);
  ctx.fillText('HDG', 240, 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px monospace';
  ctx.fillText(`${Math.round(plane.y)}m`, 30, 72);
  ctx.fillText(`${Math.round(plane.speed * 3.6)}`, 130, 72);
  const hdg = ((Math.round(plane.heading * 180 / Math.PI) % 360) + 360) % 360;
  ctx.fillText(`${String(hdg).padStart(3, '0')}°`, 240, 72);

  // Compass tape across the top centre.
  drawPanel(ctx, 340, 14, 600, 40);
  ctx.save();
  ctx.beginPath();
  ctx.rect(340, 14, 600, 40);
  ctx.clip();
  ctx.fillStyle = '#eafff6';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  const centre = 640;
  for (let deg = -180; deg <= 180; deg += 15) {
    const rel = ((deg - hdg + 540) % 360) - 180;
    const x = centre + rel * 3.1;
    if (x < 340 || x > 940) continue;
    const label = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[((deg % 360) + 360) % 360];
    ctx.fillText(label || `${((deg % 360) + 360) % 360}°`, x, deg % 45 === 0 ? 42 : 30);
    ctx.fillRect(x - 1, 20, 2, deg % 45 === 0 ? 10 : 6);
  }
  ctx.restore();
  ctx.fillStyle = INK_AMBER;
  ctx.beginPath();
  ctx.moveTo(640, 14);
  ctx.lineTo(634, 26);
  ctx.lineTo(646, 26);
  ctx.closePath();
  ctx.fill();

  // Top-right: fuel, hull, score, rings — each on its own row.
  drawPanel(ctx, 964, 14, 300, 118);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`SCORE ${state.score}`, 1250, 36);
  drawGaugeBar(ctx, 978, 58, 272, 12, plane.fuel / 100, plane.fuel < 25 ? '#ff5d4d' : '#37d67a', 'FUEL', `${Math.round(plane.fuel)}%`);
  drawGaugeBar(ctx, 978, 92, 272, 12, plane.hull / 100, plane.hull < 30 ? '#ff5d4d' : '#ffb02e', 'HULL', `${Math.round(plane.hull)}%`);
  ctx.fillStyle = INK_GREEN;
  ctx.font = 'bold 13px monospace';
  ctx.fillText(`RINGS ${state.ringsHit}/${state.ringsTotal}   COMBO x${state.combo}`, 1250, 122);

  drawAttitudeIndicator(ctx, plane);
  drawThrottleGauge(ctx, plane);
  drawMissionPanel(ctx, state);
  drawCenterMessage(ctx, state);
  ctx.restore();
}

function drawAttitudeIndicator(ctx, plane) {
  const cx = 76;
  const cy = 620;
  const r = 52;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.bank);
  ctx.fillStyle = '#3f8fd2';
  ctx.fillRect(-r, -r - plane.pitch * 150, r * 2, r);
  ctx.fillStyle = '#8a6b46';
  ctx.fillRect(-r, -plane.pitch * 150, r * 2, r * 2);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r, -plane.pitch * 150);
  ctx.lineTo(r, -plane.pitch * 150);
  ctx.stroke();
  ctx.rotate(plane.bank);
  ctx.strokeStyle = '#ffd27a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-26, 0);
  ctx.lineTo(-8, 0);
  ctx.moveTo(8, 0);
  ctx.lineTo(26, 0);
  ctx.moveTo(0, -6);
  ctx.lineTo(0, 6);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = INK_GREEN;
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', cx, cy + r + 16);
}

function drawThrottleGauge(ctx, plane) {
  const x = 1212;
  const y = 560;
  const h = 110;
  drawPanel(ctx, x - 14, y - 26, 82, h + 44);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(x, y, 16, h);
  const fill = plane.throttle * h;
  const grad = ctx.createLinearGradient(0, y + h, 0, y);
  grad.addColorStop(0, '#37d67a');
  grad.addColorStop(1, '#ff5d4d');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y + h - fill, 16, fill);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.strokeRect(x, y, 16, h);
  ctx.fillStyle = '#eafff6';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('THR', x + 8, y - 8);
  ctx.fillText(`${Math.round(plane.throttle * 100)}%`, x + 8, y + h + 16);
}

function drawMissionPanel(ctx, state) {
  const leg = state.legs[state.legIndex];
  if (!leg) return;
  const shortNames = ['Merak → Kencana', 'Kencana → Api', 'Api → Senja'];
  drawPanel(ctx, 16, 112, 360, 66);
  ctx.textAlign = 'left';
  ctx.fillStyle = INK_AMBER;
  ctx.font = 'bold 13px monospace';
  ctx.fillText(`LEG ${state.legIndex + 1}/3 — ${shortNames[state.legIndex]}`, 30, 134);
  ctx.fillStyle = '#eafff6';
  ctx.font = '13px monospace';
  ctx.fillText(leg.brief, 30, 156);
  const next = state.nextRing;
  if (next) {
    const dist = Math.max(0, Math.round(next.z - state.plane.z));
    ctx.fillStyle = INK_GREEN;
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`RING ${dist}m  ·  DEST ${Math.max(0, Math.round(leg.destination.z - state.plane.z))}m`, 30, 172);
  } else {
    ctx.fillStyle = INK_GREEN;
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`LAND ON ${leg.destination.name.toUpperCase()} RUNWAY`, 30, 172);
  }
}

export function drawTitleScreen(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 16, 26, 0.42)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 17px monospace';
  ctx.fillText('M A K E . F U N   ·   F L I G H T   G A M E', 640, 128);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 74px sans-serif';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 18;
  ctx.fillText('SAMUDRA EXPRESS', 640, 210);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#a9f5d6';
  ctx.font = '22px sans-serif';
  ctx.fillText('Fly the island courier seaplane — thread the rings, mind the fuel,', 640, 252);
  ctx.fillText('and put her down gently on every runway.', 640, 282);
  drawPanel(ctx, 390, 320, 500, 196);
  ctx.fillStyle = '#eafff6';
  ctx.font = '16px monospace';
  ctx.textAlign = 'left';
  const lines = [
    'W / S ......... throttle up / down',
    'A / D or ← → .. bank and turn',
    '↑ / ↓ ......... climb / descend',
    'SPACE ......... airbrake (flare to land)',
    'Mouse drag .... steer with the mouse',
    'P ............. pause      M ...... mute',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 420, 352 + i * 26));
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(state.time % 1 < 0.6 ? '— PRESS ENTER TO FLY —' : ' ', 640, 556);
  ctx.fillStyle = '#eafff6';
  ctx.font = '15px sans-serif';
  ctx.fillText('3 legs · 15 rings · Pulau Merak → Kencana → Api → Senja', 640, 592);
  ctx.restore();
}

export function drawEndScreen(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 16, 26, 0.6)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  if (state.mode === 'crashed') {
    ctx.fillStyle = '#ff8a7a';
    ctx.font = 'bold 56px sans-serif';
    ctx.fillText('CRASHED', 640, 300);
    ctx.fillStyle = '#ffffff';
    ctx.font = '22px sans-serif';
    ctx.fillText(state.crashReason, 640, 344);
  } else {
    ctx.fillStyle = '#ffd27a';
    ctx.font = 'bold 56px sans-serif';
    ctx.fillText('ROUTE COMPLETE!', 640, 300);
    ctx.fillStyle = '#ffffff';
    ctx.font = '22px sans-serif';
    ctx.fillText('Every parcel delivered across the archipelago.', 640, 344);
  }
  ctx.fillStyle = '#a9f5d6';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(`SCORE ${state.score}   ·   RINGS ${state.ringsHit}/${state.ringsTotal}`, 640, 400);
  ctx.fillStyle = '#ffffff';
  ctx.font = '18px sans-serif';
  ctx.fillText('Press ENTER to fly again', 640, 452);
  ctx.restore();
}

function drawCenterMessage(ctx, state) {
  if (!state.message || state.messageUntil < state.time) return;
  const alpha = Math.min(1, (state.messageUntil - state.time) / 0.5);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = state.messageColor || '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ctx.shadowBlur = 12;
  ctx.fillText(state.message, 640, 210);
  ctx.restore();
  if (state.subMessage) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#eafff6';
    ctx.font = '18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.subMessage, 640, 242);
    ctx.restore();
  }
}
