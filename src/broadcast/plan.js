import { Grid } from '../world/grid.js';
import { ColliderGrid } from '../world/colliders.js';
import { RNG } from '../core/rng.js';
import { PerspectiveCamera, Vector3 } from 'three';

export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const point = (x, z) => ({ x, z });
function camera(x, y, z, tx, ty, tz, fov, far) {
  const cam = new PerspectiveCamera(fov, 4 / 3, 0.1, far);
  cam.position.set(x, y, z);
  cam.lookAt(tx, ty, tz);
  cam.updateMatrixWorld();
  return cam;
}

// Slab 교차. 경로에는 반지름을 더하고 렌즈에는 실제 높이를 적용한다.
function intersects(a, b, o, r, eye) {
  let near = 0,
    far = 1;
  for (const k of ['x', 'z']) {
    const start = a[k],
      d = b[k] - start;
    const half = (k === 'x' ? o.w : o.d) / 2 + r;
    if (!d) {
      if (Math.abs(o[k] - start) > half) return false;
      continue;
    }
    const t = (o[k] - start) / d,
      t2 = half / Math.abs(d);
    near = Math.max(near, t - t2);
    far = Math.min(far, t + t2);
    if (near > far) return false;
  }
  return eye == null || a.y + (eye - a.y) * far <= o.h;
}

export class Plan {
  constructor(seed) {
    const rng = new RNG(seed);
    const side = (this.side = rng.pick([-1, 1]));
    const X = (this.X = (x) => 12 + side * (x - 12));
    this.grid = new Grid({ W: 24, H: 61, cell: 1, doorW: 2 });
    this.boxes = [];
    const box = (x, z, w, d, h = 4, kind = 'wall') => this.boxes.push({ x, z, w, d, h, kind });
    const wall = (left, right, z, h = 4, kind) => box((left + right) / 2, z, right - left, 0.28, h, kind);
    // 학교 숙직실 → 릴레이 → 조정실
    wall(7, 17, 60);
    for (const x of [7, 17]) box(x, 54.5, 0.3, 11);
    wall(2, 11, 49);
    wall(13, 22, 49);
    wall(11, 13, 49, 3, 'relay');
    box(9.4, 55.2, 3.2, 1.25, 0.92, 'desk');
    box(10.6, 56.55, 0.61, 0.64, 1.08, 'chair');
    box(15, 49.59, 3.62, 0.9, 0.936, 'shelf');
    box(10, 49.95, 1.75, 1.15, 1.1, 'test');
    for (const x of [2, 22]) box(x, 35.5, 0.32, 27, 10);
    // 중앙 관찰창과 소품 통로 양쪽 출입구
    wall(2, 3, 42, 10);
    wall(5, 11, 42, 3.6, 'glass');
    wall(13, 19, 42, 3.6, 'glass');
    wall(21, 22, 42, 10);
    wall(11, 13, 42, 3.6, 'shutter');
    box(8.6, 43.35, 4.1, 1.25, 1.14, 'switch');
    for (const x of [5.57, 18.32]) box(x, 43.39, 1.18, 0.88, 3.24, 'rack');
    box(16, 43.35, 3, 1.25, 1.16, 'bank');
    const wing = rng.range(5.45, 6.25);
    box(X(wing), 32, 0.28, rng.range(7.2, 9.2), 5.4, 'curtain');
    box(X(18), 31.5, 0.28, 9, 6, 'curtain');
    box(X(20.95), rng.range(28, 33), 1.6, 2.6, 2, 'crate');
    box(X(8.6), 29.5, 4.3, 0.3, 4.2, 'set');
    box(X(9.5), 32.35, 0.62, 0.68, 1.1, 'seat');
    box(X(16.4), 35.2, 1.1, 1.1, 2.05, 'tripod');
    // A와 B는 가림막 그늘에 있다. 가운데가 노출 경로, 바깥이 긴 복귀 경로.
    box(X(7.5), 26, 7, 0.28, 5, 'curtain');
    box(X(18.6), 26, 6.8, 0.3, 6);
    const lane = rng.range(6.35, 6.72);
    // 두 통로 사이를 닫아 A에서 B까지 직선으로 통과할 수 없게 한다.
    for (const z of [10, 21]) box(X((11 + lane) / 2), z, 11 - lane, 0.28, 5, 'curtain');
    box(X(lane), 15.5, 0.38, 11, 5, 'curtain');
    box(X(11), 15.5, 0.36, 11, 5, 'curtain');
    box(X(15.3), 15.5, 0.32, 21, 6);
    box(X(3), 12.5, 0.32, 23, 6);
    box(X(2.5), 23, 1.06, 0.36, 6);
    box(X(15.3), 3, 0.32, 4, 6);
    box(X(9.45), 24.2, 1.8, 1, 1.1, 'A');
    box(X(8.66), 6.5, 1.8, 1, 1.1, 'B');
    box(X(6), 5, 6, 0.32, 5);
    box(X(13.2), 5, 4.4, 0.32, 5);
    box(X(10), 5, 2, 0.32, 3, 'exit');
    box(X(9.15), 1, 12.6, 0.3);
    this.curtain = { x: X(13.56), z: 31.4, w: 4.38, d: 0.22, h: 4.9, kind: 'slider' };
    this.spawn = point(12, 58.9);
    this.home = point(X(rng.pick([9.25, 14.75])), 36.6);
    this.stations = {
      test: point(10, 51.3),
      bank: point(16, 44.85),
      switch: point(9, 44.85),
      A: point(X(9.45), 22.9),
      B: point(X(8.66), 7.85),
      exit: point(X(10), 3.45),
    };
    this.routes = [rng.range(11.96, 12.58), lane - 1.51].map((x) => [
      this.stations.A,
      point(X(x), 22.35),
      point(X(x), 8.6),
      this.stations.B,
    ]);
    this.cameras = [
      camera(12, 3.25, 41.65, X(rng.range(11.8, 12.65)), 0.55, 31, 49, 40),
      camera(X(2.5), 3.25, 40.9, X(rng.range(3.15, 3.58)), 0.65, 30, 41, 39),
      camera(14.42, 2.82, 50.43, 11.13, 0.99, 55.3, 58, 15),
    ];
    // 독립 후일담의 바닥 카메라. 송출 판정에 쓰지 않는다.
    this.insert = camera(X(10.7), 0.36, 34.46, X(9.95), 0.32, 32.45, 33, 7);
    this.rebuild(false, false, false);
  }
  rebuild(open, door, unlocked, covered = false) {
    this.walls = this.boxes.filter(
      (b) => !((b.kind === 'relay' && open) || (b.kind === 'shutter' && door) || (b.kind === 'exit' && unlocked)),
    );
    if (covered) this.walls.push(this.curtain);
    this.colliders = new ColliderGrid(this.grid);
    for (const b of this.walls) this.colliders.addBox(b.x, b.z, b.w, b.d);
    this.graph = this.managerGraph = null;
  }
  visible(id, p, cover) {
    const c = this.cameras[id],
      eye = 1.24 - 0.51 * p.crouch;
    const v = new Vector3(p.x, eye, p.z).project(c);
    if (cover != null) {
      const w = this.curtain.w * (0.05 + 0.95 * cover);
      const x = this.curtain.x + (this.side * (this.curtain.w - w)) / 2;
      if (intersects(c.position, p, { ...this.curtain, x, w }, 0, eye)) return false;
    }
    return (
      Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) <= 1 &&
      !this.walls.some(
        (o) => o.kind !== 'glass' && !(cover != null && o === this.curtain) && intersects(c.position, p, o, 0, eye),
      )
    );
  }
  // 큐맨은 손으로 걷을 수 있는 막까지 접근한다. 실제 통과 전에는 이동을 멈춘다.
  managerPath(a, b) {
    if (this.walls.at(-1) !== this.curtain) return this.path(a, b, 0.265);
    const graph = this.graph;
    this.walls.pop();
    this.graph = this.managerGraph;
    try {
      return this.path(a, b, 0.265);
    } finally {
      this.managerGraph = this.graph;
      this.graph = graph;
      this.walls.push(this.curtain);
    }
  }
  crossesCurtain(a, b, r = 0.265) {
    return intersects(a, b, this.curtain, r);
  }
  clear(a, b, r = 0) {
    return !this.walls.some((o) => intersects(a, b, o, r));
  }

  // 전환될 때만 모서리 가시성 그래프를 재구성한다. V와 큐맨이 같은 경로를 쓴다.
  path(a, b, r = 0.29) {
    if (this.clear(a, b, r)) return [b];
    if (!this.graph || this.graph.r !== r) {
      const nodes = [];
      for (const o of this.walls)
        for (const i of [-1, 1])
          for (const j of [-1, 1]) {
            const x = o.x + i * (o.w / 2 + r + 0.04),
              z = o.z + j * (o.d / 2 + r + 0.04);
            if (!this.colliders.hits(x, z, r) && x > 0 && x < 24 && z > 0 && z < 61) nodes.push({ x, z });
          }
      const edges = nodes.map((p) => nodes.filter((q) => p !== q && this.clear(p, q, r)));
      this.graph = { nodes, edges, r };
    }
    const { nodes, edges } = this.graph;
    const costs = nodes.map((p) => (this.clear(a, p, r) ? distance(a, p) : Infinity));
    const done = new Set(),
      prev = [];
    let best = Infinity,
      tail = -1;
    for (;;) {
      let i = -1;
      for (let j = 0; j < nodes.length; j++)
        if (!done.has(j) && costs[j] < best && (i < 0 || costs[j] < costs[i])) i = j;
      if (i < 0) break;
      done.add(i);
      const p = nodes[i];
      if (costs[i] + distance(p, b) < best && this.clear(p, b, r)) {
        best = costs[i] + distance(p, b);
        tail = i;
      }
      for (const q of edges[i]) {
        const j = nodes.indexOf(q),
          cost = costs[i] + distance(p, q);
        if (cost < costs[j]) {
          costs[j] = cost;
          prev[j] = i;
        }
      }
    }
    if (tail < 0) return [];
    const route = [b];
    for (let j = tail; j != null; j = prev[j]) route.unshift(nodes[j]);
    return route;
  }
}

export function createPlan(seed) {
  const p = new Plan(seed);
  if (p.routes.every((row) => row.slice(1).every((q, i) => p.clear(row[i], q, 0.34)))) return p;
  const fallback = new Plan(1996);
  fallback.fallback = true;
  return fallback;
}
