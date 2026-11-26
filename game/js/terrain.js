// terrain.js — procedural archipelago: seeded islands, volcanoes, runways, sea.
// Every island, ring lane and runway in Samudra Express comes from one seed so a
// screenshot preset always lands on the same scenery.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ISLAND_NAMES = ['Pulau Merak', 'Pulau Kencana', 'Pulau Api', 'Pulau Senja'];

export function buildArchipelago(seed) {
  const rand = mulberry32(seed);
  const islands = [];
  let z = 0;
  for (let i = 0; i < ISLAND_NAMES.length; i++) {
    const island = {
      name: ISLAND_NAMES[i],
      x: i === 0 ? 0 : (rand() - 0.5) * 900,
      z,
      radius: 850 + rand() * 550,
      peak: 130 + rand() * 150,
      volcano: i === 2,
      palms: Math.floor(26 + rand() * 30),
      runway: null,
      seed: Math.floor(rand() * 1e9),
    };
    island.runway = {
      x: island.x + (rand() - 0.5) * 120,
      z: island.z + 60,
      length: 420,
      width: 34,
      height: 16,
      heading: 0,
    };
    // The hill peak sits off to one side so the runway lies on flat beach,
    // never in the path of a departing aircraft.
    island.peakX = island.x + island.radius * 0.45;
    island.peakZ = island.z - island.radius * 0.35;
    islands.push(island);
    z += 5600 + rand() * 900;
  }
  return { seed, islands, legLength: z };
}

// Height of solid ground at (x, z). Sea level is 0; open water returns -4.
export function groundHeightAt(archipelago, x, z) {
  let best = -4;
  for (const island of archipelago.islands) {
    // Hill dome centred on the island's peak point, away from the runway:
    // beach-low at the shore, rising steeply only near the peak.
    const pdx = x - island.peakX;
    const pdz = z - island.peakZ;
    const pd = Math.hypot(pdx, pdz);
    let h = -4;
    if (pd < island.radius) {
      const t = pd / island.radius;
      h = Math.max(10, island.peak * Math.pow(Math.max(0, 1 - t), 2.2));
    }
    // Flat coastal corridor along the runway axis: safe takeoff and final.
    const rw = island.runway;
    const along = z - rw.z;
    const across = x - rw.x;
    if (Math.abs(across) < 150 && along > -900 && along < 600) {
      h = rw.height;
    } else if (Math.abs(along) < rw.length / 2 + 40 && Math.abs(across) < rw.width / 2 + 26) {
      h = Math.max(h, rw.height);
      if (Math.abs(along) < rw.length / 2 && Math.abs(across) < rw.width / 2) h = rw.height;
    }
    if (h > best) best = h;
  }
  return best;
}

export function islandAt(archipelago, z) {
  let nearest = null;
  let nearestD = Infinity;
  for (const island of archipelago.islands) {
    const d = Math.abs(island.z - z);
    if (d < nearestD) { nearestD = d; nearest = island; }
  }
  return nearest;
}

// Deterministic sea-sparkle points for the moving water surface.
export function seaSparkles(archipelago, planeZ, count) {
  const rand = mulberry32(archipelago.seed ^ 0x5eed);
  const points = [];
  for (let i = 0; i < count; i++) {
    const x = (rand() - 0.5) * 2600;
    const z = planeZ + 60 + rand() * 2600;
    points.push({ x, z, phase: rand() * Math.PI * 2 });
  }
  return points;
}

// The touchdown point a pilot aims for: the near threshold of a runway.
export function runwayThreshold(runway) {
  return { x: runway.x, y: runway.height + 2.2, z: runway.z - runway.length / 2 };
}

// How far along the whole route the aircraft has flown, 0..1.
export function routeProgress(archipelago, planeZ) {
  const total = archipelago.islands[archipelago.islands.length - 1].z;
  return Math.max(0, Math.min(1, planeZ / total));
}
