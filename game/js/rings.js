// rings.js — the ring course: glowing gates strung along each leg, and the
// pass / clip / miss test that turns flying into score.

export const RING_RADIUS = 26;

export function buildRingCourse(archipelago) {
  const rings = [];
  const islands = archipelago.islands;
  for (let leg = 0; leg < islands.length - 1; leg++) {
    const from = islands[leg];
    const to = islands[leg + 1];
    for (let i = 1; i <= 5; i++) {
      const t = i / 6;
      const z = from.z + (to.z - from.z) * t;
      const sway = Math.sin(t * Math.PI * 2 + leg * 1.7) * 260;
      rings.push({
        leg,
        x: from.x + (to.x - from.x) * t + sway,
        y: 70 + Math.abs(Math.sin(t * Math.PI + leg)) * 150,
        z,
        radius: RING_RADIUS,
        state: 'pending',
        index: rings.length,
      });
    }
  }
  return rings;
}

export function nextRing(rings) {
  return rings.find((ring) => ring.state === 'pending') || null;
}

// The next gate of one leg only: once a leg's rings are done, the pilot
// lands instead of chasing the next leg's rings.
export function nextRingForLeg(rings, leg) {
  return rings.find((ring) => ring.leg === leg && ring.state === 'pending') || null;
}

// Rings still to fly on one leg, for the mission panel and the score.
export function ringsRemainingForLeg(rings, leg) {
  return rings.filter((ring) => ring.leg === leg && ring.state === 'pending').length;
}

// Called every step: returns 'hit', 'clip', 'miss' or null for the ring ahead.
export function checkRingPass(plane, ring, previousZ) {
  if (!ring || ring.state !== 'pending') return null;
  const crossed = previousZ < ring.z && plane.z >= ring.z;
  if (!crossed) return null;
  const dx = plane.x - ring.x;
  const dy = plane.y - ring.y;
  const offset = Math.hypot(dx, dy);
  if (offset <= ring.radius * 0.92) {
    ring.state = 'hit';
    return 'hit';
  }
  if (offset <= ring.radius * 1.45) {
    ring.state = 'clip';
    return 'clip';
  }
  ring.state = 'miss';
  return 'miss';
}
