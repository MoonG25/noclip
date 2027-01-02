import { elevation } from './levels.js';

// Same local +X, hinge and easing as the leaf instances in locks.js.
export const leafAngle = (t, side) => side * (1 - (1 - t) ** 2) * Math.PI / 2;
// The west chamber exits east along a narrow shelf by the balcony rail.
// Keep the opened service leaf on the opposite jamb in that room.
export const leafSides = door => door.name === 'gate' ? [1,-1]
  : door.name === 'side' && door.x < 22 ? [-1] : [1];
const halfDepth = .11;

export function rotateLeaves(door, t, leaves) {
  const gate = door.name === 'gate';
  const length = Math.max(door.w, door.d) / (gate ? 2 : 1);
  const angle = Math.atan2(door.approach.x - door.x, door.approach.z - door.z);
  if (!door.leaves) {
    door.leaves = [];
    for (const side of leafSides(door)) {
      const shift = -side * length * (gate ? 1 : .5);
      const leaf = {
        side, half: length / 2, type: 'wall', f: door.f, h: door.height,
        y: elevation(door.f) + door.height / 2,
        hx: door.x + Math.cos(angle) * shift, hz: door.z - Math.sin(angle) * shift,
      };
      leaves.push(leaf);
      door.leaves.push(leaf);
    }
  }
  for (const leaf of door.leaves) {
    const yaw = angle + leafAngle(t, leaf.side);
    const u = leaf.u = leaf.side * Math.cos(yaw), v = leaf.v = -leaf.side * Math.sin(yaw);
    leaf.x = leaf.hx + u * leaf.half;
    leaf.z = leaf.hz + v * leaf.half;
    leaf.w = length * Math.abs(u) + 2 * halfDepth * Math.abs(v);
    leaf.d = length * Math.abs(v) + 2 * halfDepth * Math.abs(u);
  }
}

// Segment in leaf coordinates. Walk queries are flat, sight and palms also
// clip against the top and foot. No rebuild of the static grid per frame.
export function hitsLeaf(leaf, a, b, padding = 0, flat = false) {
  const { x, z, u, v } = leaf;
  // Local padding projects onto both world axes on a diagonal leaf.
  const margin = padding * Math.SQRT2;
  if (Math.min(a.x,b.x) > x + leaf.w/2 + margin || Math.max(a.x,b.x) < x - leaf.w/2 - margin ||
      Math.min(a.z,b.z) > z + leaf.d/2 + margin || Math.max(a.z,b.z) < z - leaf.d/2 - margin) return false;
  const dx = b.x - a.x, dz = b.z - a.z;
  let lo = 0, hi = 1;
  for (let i = 0; i < (flat ? 2 : 3); i++) {
    const half = i === 0 ? leaf.half + padding : i === 1 ? halfDepth + padding : leaf.h / 2;
    const pos = i === 0 ? (a.x-x)*u + (a.z-z)*v : i === 1 ? (a.z-z)*u - (a.x-x)*v : a.y-leaf.y;
    const delta = i === 0 ? dx*u + dz*v : i === 1 ? dz*u - dx*v : b.y-a.y;
    if (Math.abs(delta) < 1e-8) {
      if (Math.abs(pos) > half) return false;
    } else {
      const t = -pos / delta, r = Math.abs(half / delta);
      lo = Math.max(lo, t-r);
      hi = Math.min(hi, t+r);
      if (lo > hi) return false;
    }
  }
  return true;
}

export function resolveLeaf(leaf, p, radius) {
  const { x, z, u, v, half } = leaf;
  const a = (p.x-x)*u + (p.z-z)*v, b = (p.z-z)*u - (p.x-x)*v;
  let dx = a - Math.max(-half, Math.min(a, half));
  let dz = b - Math.max(-halfDepth, Math.min(b, halfDepth));
  const d2 = dx*dx + dz*dz;
  if (d2 >= radius*radius) return;
  if (d2 < 1e-10) dz = (b < 0 ? -1 : 1) * (halfDepth + radius) - b;
  else {
    const excess = radius / Math.sqrt(d2) - 1;
    dx *= excess;
    dz *= excess;
  }
  p.x += dx*u - dz*v;
  p.z += dx*v + dz*u;
}
