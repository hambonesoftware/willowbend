import { walkable } from './layout.js';

const step = .8;
const neighbors = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];

function clearSegment(ax, az, bx, bz, radius = .44) {
  const count = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / .1));
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    if (!walkable(ax + (bx - ax) * t, az + (bz - az) * t, radius)) return false;
  }
  return true;
}

// Find footpaths around the cottages and courtyard furniture when a villager changes stations.
function route(start, target) {
  const [tx, tz] = target;
  const key = (x, z) => x + ',' + z;
  const clear = (x, z) => walkable(tx + x * step, tz + z * step, .44);
  let sx = Math.round((start[0] - tx) / step), sz = Math.round((start[1] - tz) / step);
  // Rounding beside an angled wall can put the first grid cell inside the wall.
  // Start from a clear cell that can actually be reached from the actor's feet.
  const reachable = (x, z) => {
    return clearSegment(...start, tx + x * step, tz + z * step, .42);
  };
  if (!clear(sx, sz) || !reachable(sx, sz)) {
    const candidates = [];
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
      const x = sx + dx, z = sz + dz;
      if (clear(x, z) && reachable(x, z)) candidates.push({ x, z, distance: Math.hypot(tx + x * step - start[0], tz + z * step - start[1]) });
    }
    candidates.sort((a, b) => a.distance - b.distance);
    if (!candidates.length) return [];
    ({ x: sx, z: sz } = candidates[0]);
  }
  const first = { x: sx, z: sz, cost: 0, estimate: Math.hypot(sx, sz), previous: null };
  const frontier = [first], seen = new Map([[key(sx, sz), first]]);
  for (let attempts = 0; frontier.length && attempts < 2600; attempts++) {
    let best = 0;
    for (let i = 1; i < frontier.length; i++) if (frontier[i].estimate < frontier[best].estimate) best = i;
    const current = frontier.splice(best, 1)[0];
    if (current.x === 0 && current.z === 0) {
      const points = [];
      for (let node = current; node; node = node.previous) points.unshift([tx + node.x * step, tz + node.z * step]);
      return points;
    }
    for (const [dx, dz] of neighbors) {
      const x = current.x + dx, z = current.z + dz;
      if (Math.abs(x) > 65 || Math.abs(z) > 65 || !clear(x, z)) continue;
      if (dx && dz && (!clear(current.x + dx, current.z) || !clear(current.x, current.z + dz))) continue;
      // Clear endpoints can still straddle a curved cart or an angled wall.
      if (!clearSegment(tx + current.x * step, tz + current.z * step, tx + x * step, tz + z * step)) continue;
      const cost = current.cost + Math.hypot(dx, dz);
      const id = key(x, z), known = seen.get(id);
      if (known && known.cost <= cost) continue;
      const node = { x, z, cost, estimate: cost + Math.hypot(x, z), previous: current };
      seen.set(id, node);
      frontier.push(node);
    }
  }
  return [];
}

export function bakerPath(villager, destination) {
  // Nighttime house destinations are handled by the existing village schedule.
  if (!walkable(...destination, .44)) return destination;
  let journey = villager.bakeryJourney;
  if (journey) {
    journey.stalled = journey.lastStep === journey.next ? (journey.stalled ?? 0) + 1 : 0;
    journey.lastStep = journey.next;
    if (journey.stalled > 90 && Math.hypot(villager.x - destination[0], villager.z - destination[1]) > .3) journey = null;
  }
  if (!journey || Math.hypot(journey.target[0] - destination[0], journey.target[1] - destination[1]) > .1) {
    villager.bakeryJourney = { target: [...destination], points: route([villager.x, villager.z], destination), next: 0 };
  }
  const current = villager.bakeryJourney;
  while (current.next < current.points.length - 1 &&
    Math.hypot(villager.x - current.points[current.next][0], villager.z - current.points[current.next][1]) < .16) current.next++;
  return current.points[current.next] ?? destination;
}
