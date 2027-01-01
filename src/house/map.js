import { Grid } from '../world/grid.js';
import { ColliderGrid } from '../world/colliders.js';
import { RNG } from '../core/rng.js';
export const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
export const D = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
export const pt = (x, z, f = 0) => ({ x, z, f });
export const mix = (a, b, t) => a + (b - a) * t;
export const Y = 3;
export const stairs = [
  { x: 14.7, lo: 26, hi: 20 },
  { x: 18.5, lo: 9, hi: 15 },
];
export function floorAt(p) {
  if (p.f < 2) return p.f * Y;
  const s = stairs[p.f - 2];
  return Y * clamp((p.z - s.lo) / (s.hi - s.lo));
}
export const along = (p, y = 0) => ({ x: p.x, z: p.z, y: floorAt(p) + y });
const inside = (p, b, r = 0) => Math.abs(p.x - b.x) < b.w / 2 + r && Math.abs(p.z - b.z) < b.d / 2 + r;
export const zone = (p) =>
  p.f >= 2
    ? '계단'
    : p.f === 1
      ? p.x < 13
        ? '서재'
        : p.x > 19
          ? '침실'
          : '위층 복도'
      : p.x >= 28
        ? '보도'
        : p.z > 28
          ? p.x < 8
            ? '부엌'
            : p.x <= 14
              ? '내 거실'
              : p.x < 22
                ? '옆집 거실'
                : '세탁실'
          : p.z > 16
            ? p.x < 10
              ? '베란다'
              : p.x < 18
                ? '계단 홀'
                : '세탁실'
            : p.z > 9
              ? '주방'
              : p.x < 16
                ? '응접실'
                : '현관';
function cuts(a, b, o, r = 0) {
  let lo = 0,
    hi = 1;
  for (let k = 0; k < (o.h == null ? 2 : 3); k++) {
    const u = k === 0 ? 'x' : k === 1 ? 'z' : 'y',
      start = a[u] - o[u],
      v = b[u] - a[u],
      h = (k === 0 ? o.w : k === 1 ? o.d : o.h) * 0.5 + r;
    if (Math.abs(v) < 1e-8) {
      if (Math.abs(start) > h) return false;
      continue;
    }
    const t = -start / v,
      w = Math.abs(h / v);
    lo = Math.max(lo, t - w);
    hi = Math.min(hi, t + w);
    if (lo > hi) return false;
  }
  return true;
}
export class Blueprint {
  constructor(seed) {
    const rng = new RNG(seed);
    this.grid = new Grid({ W: 44, H: 49, cell: 1, doorW: 1.5 });
    this.spawn = pt(10.8, 42.25);
    this.home = pt(17.74, 37.7);
    this.exit = pt(34.5, 5.6);
    this.bounds = [[], [], [], []];
    this.solids = [];
    this.items = [];
    this.walls = [];
    this.posts = [];
    this.grids = this.bounds.map(() => new ColliderGrid(this.grid));
    const add = (x, y, z, w, h, d, type) => this.solids.push({ x, y, z, w, h, d, type });
    const block = (f, x, z, w, d) => {
      this.bounds[f].push({ x, z, w, d });
      this.grids[f].addBox(x, z, w, d);
    };
    const wall = (f, x1, z1, x2, z2, k = 'wall') => {
      const x = (x1 + x2) / 2,
        z = (z1 + z2) / 2,
        w = Math.abs(x2 - x1) || 0.16,
        d = Math.abs(z2 - z1) || 0.16;
      block(f, x, z, w, d);
      this.walls.push({ x, z, w, d, f, k });
      const y = f * Y;
      if (k === 'glass') {
        add(x, y + 0.485, z, w, 0.97, d, 'sill');
        add(x, y + 2.57, z, w, 0.5, d, k + 'Top');
        add(x, y + 1.645, z, w, 1.35, d, 'glass');
        if (x === 15.4 && d > w)
          for (let i = 0; i < 5; i++)
            add(x, y + 1.65, z + d * 0.5 - 0.06 - i * 0.095, 0.135, 1.32, 0.09, 'blind');
      } else if (k === 'rail') {
        add(x, y + 0.51, z, w, 1.02, d, k);
      } else add(x, y + 1.42, z, w, 2.84, d, k);
    };
    const h = (x, b, z, k) => wall(0, x, z, b, z, k),
      v = (x, z, b, k) => wall(0, x, z, x, b, k);
    const item = (k, x, z, w, d, height, f = 0) => {
      this.items.push({ k, x, z, w, d, f, height });
      block(f, x, z, w, d);
      add(x, Y * f + height / 2, z, w, height, d, k);
    };
    const post = (x, z, f = 0) => {
      this.posts.push(pt(x, z, f));
      block(f, x, z, 0.16, 0.16);
      add(x, Y * f + 0.59, z, 0.16, 1.18, 0.16, 'post');
    };
    // Parallel parlours. Glass is solid even where the other living room is visible.
    h(2, 14, 44);
    h(15.4, 27.4, 44);
    v(2, 2, 44);
    v(27.4, 7, 44);
    v(27.4, 2, 4.2);
    h(2, 27.4, 2);
    for (const x of [14, 15.4]) {
      v(x, 28, 29.4);
      v(x, 29.4, 34.8, 'glass');
      v(x, 34.8, 35.45);
      v(x, 35.45, 42.35, 'glass');
      v(x, 42.35, 44);
    }
    h(14, 15.4, 28, 'glass');
    for (const x of [8.32, 21.4])
      for (const [z, b] of [
        [28, 30.2],
        [32.3, 37.3],
        [39.45, 44],
      ])
        v(x, z, b);
    h(2, 4, 28);
    h(6.3, 10.5, 28);
    h(13.6, 15.8, 28, 'glass');
    h(19, 23.3, 28);
    h(25.55, 27.4, 28);
    for (const x of [10.5, 13.6, 19]) post(x, 28);
    v(15.8, 27.28, 28, 'rail');
    post(15.8, 27.28);
    item('couch', 9.24, 39.25, 1.33, 2.24, 0.96);
    item('console', 6.1, 43.35, 2.5, 1, 1.36);
    item('lamp', 12.75, 42.88, 0.67, 0.67, 1.74);
    item('table', 9.98, 33.54 + rng.range(-0.47, 0.47), 2.12, 1.88, 1);
    item('couch', 20.15, 38.75, 1.22, 2.8, 0.94);
    item('lamp', 16.58, 38.5, 0.62, 0.62, 1.74);
    item('table', 19.86, 32.57, 1.58, 2.45, 1);
    item('kitchen', 2.61, 35.3, 1, 8, 1.85);
    item('island', 5.9, 34.55, 1.46, 3.42, 0.96);
    item('laundry', 26.68, 34, 1.18, 5.56, 1.45);
    item('bed', 24.32, 41.65, 3.5, 2.32, 1.19);
    item('console', 11.53, 43.55, 2.96, 0.75, 1.16);
    item('console', 18.1, 43.55, 2.9, 0.75, 1.15);
    // Ground floor. The sunroom and laundry have distinct approach angles.
    v(9, 21, 25, 'glass');
    v(9, 16, 19);
    h(9, 13.6, 20, 'glass');
    h(2, 5.9, 16);
    h(8.1, 11.8, 16, 'glass');
    h(14.6, 20.4, 16);
    h(23, 27.4, 16);
    item('couch', 4.2, 22.3, 1.6, 5.1, 1.07);
    item('island', 12.85, 23.7, 1.08, 2.95, 0.9);
    v(19.9, 20, 25.6, 'glass');
    item('laundry', 26.6, 21, 1.27, 6.88, 1.96);
    item('island', 22.93, 22.71, 1.74, 3.16, 0.94);
    h(2, 4, 9);
    h(6.3, 12.7, 9);
    h(15.1, 17.4, 9);
    h(19.6, 23.4, 9);
    h(25.5, 27.4, 9);
    item('kitchen', 2.65, 12.48, 1.04, 5.79, 1.84);
    item('island', 9.4, 12, 3.7, 1.41, 1.03);
    item('table', 23.56, 12.48, 2.15, 2, 0.97);
    v(16, 2, 4.55);
    v(16, 6.95, 9);
    item('couch', 10.85, 6.89, 3.14, 1.24, 1);
    item('lamp', 12.95, 7.62, 0.7, 0.7, 1.74);
    item('table', 8.65, 3.91, 2.2, 1.21, 0.71);
    const left = rng.chance(0.5);
    item('white', 21.5, left ? 4.1 : 7.32, 3.5, 1.19, 1.05);
    item('console', 18.22, 2.57, 2.7, 0.92, 1.18);
    item('lamp', 25.71, 8, 0.72, 0.72, 1.74);
    for (const x of [12.7, 15.1, 23.4, 25.5]) post(x, 9);
    // Upper floor. A balustrade guards a real opening over the kitchen.
    const H = (x, b, z, k) => wall(1, x, z, b, z, k),
      V = (x, z, b, k) => wall(1, x, z, x, b, k);
    H(7, 23, 9);
    H(7, 23, 27);
    V(7, 9, 27);
    V(23, 9, 27);
    H(9, 12, 14, 'rail');
    V(9, 14, 18, 'rail');
    V(12, 14, 18, 'rail');
    H(9, 12, 18, 'rail');
    block(1, 10.5, 16, 3, 4);
    V(16, 9, 11);
    V(16, 13.2, 16);
    V(16, 18.1, 21);
    V(16, 23.4, 27);
    H(7, 10, 19.7);
    H(12, 13.6, 19.7);
    H(16, 18.7, 19.7);
    H(21, 23, 19.7);
    item('desk', 7.78, 22.7, 1.24, 3.1, 1, 1);
    item('couch', 10.82, 25, 2.98, 1.15, 1, 1);
    item('bed', 20.65, 24.95, 3.32, 2.51, 1.07, 1);
    item('lamp', 21.92, 21.85, 0.6, 0.6, 1.74, 1);
    item('desk', 21.77, 12.47, 1.29, 3.7, 1, 1);
    for (const [x, z] of [
      [16, 18.1],
      [12, 19.7],
      [18.7, 19.7],
    ])
      post(x, z, 1);
    // Stair strips share their exact ends with landing nodes. No floor switching by x/z alone.
    this.holes = [[9, 12, 14, 18]];
    stairs.forEach(({ x, lo, hi }, i) => {
      const z = (lo + hi) / 2;
      this.holes.push([x - 1.1, x + 1.1, z - 3, z + 3]);
      for (const side of [-1, 1]) {
        const X = x + side * 1.1;
        v(X, z - 3, z + 3, 'rail');
        V(X, z - 3, z + 3, 'rail');
        block(i + 2, X, z, 0.16, 6);
        post(X, lo);
        post(X, hi, 1);
      }
      h(x - 1.1, x + 1.1, hi);
      H(x - 1.1, x + 1.1, lo, 'rail');
      for (let j = 0; j < 18; j++)
        add(x, (j + 1) / 12, mix(lo, hi, (j + 0.5) / 18), 2.15, (j + 1) / 6, 0.334, 'step');
    });
    // A stairwell has no slab above it. Everything else blocks vertical rays.
    this.slabs = [];
    const xs = [2, 14, 15.4, 27.4, ...this.holes.flatMap((h) => h.slice(0, 2))].sort((a, b) => a - b);
    const zs = [2, 28, 44, ...new Set(this.holes.flatMap((h) => h.slice(2)))].sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++)
      for (let j = 1; j < zs.length; j++) {
        const x = (xs[i - 1] + xs[i]) / 2,
          z = (zs[j - 1] + zs[j]) / 2;
        if (
          (x > 14 && x < 15.4 && z > 28) ||
          this.holes.some(([l, r, t, b]) => x > l && x < r && z > t && z < b)
        )
          continue;
        const s = { x, y: 2.92, z, w: xs[i] - xs[i - 1], h: 0.16, d: zs[j] - zs[j - 1], type: 'slab' };
        if (s.w <= 0 || s.d <= 0) continue;
        this.slabs.push(s);
        this.solids.push(s);
      }
    for (const f of [0, 1])
      for (const s of stairs) this.bounds[f].push({ x: s.x, z: (s.lo + s.hi) / 2, w: 2.18, d: 6 });
    // The exterior path ends at the pavement. There is no invisible exit behind the house.
    for (const z of [4.18, 7.02]) block(0, 31.1, z, 7.4, 0.14);
    this.nav = new Nav(this);
  }
  ramp(x, z) {
    return stairs.findIndex((s) => Math.abs(x - s.x) < 1.1 && Math.abs(z - (s.lo + s.hi) / 2) < 3);
  }
  resolve(p, r) {
    const last = p.f;
    this.grids[last].resolve(p, r);
    if (last < 2) {
      const i = this.ramp(p.x, p.z);
      if (i >= 0) p.f = i + 2;
    } else {
      const { lo, hi } = stairs[last - 2],
        t = (p.z - lo) / (hi - lo);
      if (t <= 0 || t >= 1) {
        p.f = t <= 0 ? 0 : 1;
        this.grids[p.f].resolve(p, r);
      }
    }
    p.y = floorAt(p);
  }
  clear(a, b, r = 0.31) {
    if (a.f !== b.f) return false;
    if (a.f >= 2) return true;
    return !this.bounds[a.f].some((o) => cuts(a, b, o, r));
  }
  ray(a, b, vision = false) {
    for (const o of this.solids) {
      if (vision && o.type === 'glass') continue;
      if (cuts(a, b, o)) return false;
    }
    return true;
  }
}

class Nav {
  constructor(map) {
    this.map = map;
    this.nodes = [];
    const add = (p) => {
      p.edges = [];
      this.nodes.push(p);
      return p;
    };
    const join = (a, b) => {
      const d = Math.hypot(D(a, b), floorAt(a) - floorAt(b));
      a.edges.push([b, d]);
      b.edges.push([a, d]);
    };
    this.ends = stairs.map(({ x, lo, hi }, i) => {
      const row = [
        add(pt(x, lo + Math.sign(lo - hi) * 0.52)),
        add(pt(x, (lo + hi) * 0.5, i + 2)),
        add(pt(x, hi + Math.sign(hi - lo) * 0.52, 1)),
      ];
      join(row[0], row[1]);
      join(row[1], row[2]);
      return row;
    });
    for (let f = 0; f < 2; f++) {
      for (const b of map.bounds[f])
        for (const sx of [-1, 1])
          for (const sz of [-1, 1]) {
            const q = pt(b.x + sx * (b.w / 2 + 0.39), b.z + sz * (b.d / 2 + 0.39), f);
            if (
              q.x < 2.3 ||
              q.x > 27.1 ||
              q.z < 2.3 ||
              q.z > 43.69 ||
              (f && (q.x < 7.3 || q.x > 22.7 || q.z < 9.3 || q.z > 26.7)) ||
              (q.x > 14 && q.x < 15.4 && q.z > 28) ||
              !map.clear(q, q, 0.345)
            )
              continue;
            add(q);
          }
      const nodes = this.nodes.filter((q) => q.f === f);
      for (let i = 0; i < nodes.length; i++)
        for (let j = 0; j < i; j++) {
          const a = nodes[i],
            b = nodes[j];
          if (map.clear(a, b, 0.327)) join(a, b);
        }
    }
  }
  // Snap only the search endpoints, never the two actors.
  links(p) {
    if (p.f >= 2) return this.ends[p.f - 2];
    let links = this.nodes.filter((b) => b.f === p.f && this.map.clear(p, b, 0.264));
    if (!links.length)
      links = this.nodes.filter((b) => b.f === p.f && D(b, p) < 2.6 && this.map.clear(p, b, 0.04));
    // While crossing a landing the nearest flat node is already behind us.
    // Relink to the stair centre so frequent replans cannot reverse the crossing.
    for (const row of this.ends) {
      const end = row[p.f * 2];
      if (Math.abs(p.x - end.x) < 0.59 && Math.abs(p.z - end.z) < 0.575) links.push(row[1]);
    }
    return links;
  }
  path(a, b) {
    if (this.map.clear(a, b, 0.29)) return [b];
    const ends = new Set(this.links(b)),
      open = new Set(this.links(a)),
      via = new Map(),
      cost = new Map();
    for (const n of open) cost.set(n, D(a, n));
    let goal = null,
      best = Infinity;
    while (open.size) {
      let u,
        low = Infinity;
      for (const n of open) {
        const c = cost.get(n) + D(n, b);
        if (c < low) {
          low = c;
          u = n;
        }
      }
      if (low >= best) break;
      open.delete(u);
      if (ends.has(u)) {
        goal = u;
        best = low;
        break;
      }
      for (const [v, d] of u.edges) {
        const c = cost.get(u) + d;
        if (c < (cost.get(v) ?? Infinity)) {
          cost.set(v, c);
          via.set(v, u);
          open.add(v);
        }
      }
    }
    if (!goal) return [];
    const route = [b];
    for (let q = goal; q; q = via.get(q)) route.unshift(pt(q.x, q.z, q.f));
    return route;
  }
}
