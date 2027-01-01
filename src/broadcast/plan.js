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
    this.grid = new Grid({ W: 72, H: 61, cell: 1, doorW: 2 });
    this.boxes = [];
    const box = (x, z, w, d, h = 4, kind = 'wall') => this.boxes.push({ x, z, w, d, h, kind });
    const wall = (left, right, z, h = 4, kind) => box((left + right) / 2, z, right - left, 0.28, h, kind);
    // 학교 숙직실 → 조정실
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
    // 가림막 밖의 골목과 촬영 통로가 합류한다.
    box(X(7.5), 26, 7, 0.28, 5, 'curtain');
    box(X(18.6), 26, 6.8, 0.3, 6);
    const lane = rng.range(6.35, 6.72);
    // 방음벽으로 두 경로의 시야를 분리한다.
    for (const z of [10, 21]) box(X((11 + lane) / 2), z, 11 - lane, 0.28, 5, 'curtain');
    box(X(lane), 15.5, 0.38, 11, 5, 'curtain');
    box(X(11), 15.5, 0.36, 11, 5, 'curtain');
    box(X(15.3), 15.5, 0.32, 21, 6);
    box(X(3), side < 0 ? 14.5 : 12.5, 0.32, side < 0 ? 19 : 23, 6);
    box(X(2.5), 23, 1.06, 0.36, 6);
    if (side < 0) box(X(15.3), 3, 0.32, 4, 6);
    box(X(9.45), 24.2, 1.8, 1, 1.1, 'A');
    box(X(8.66), 6.5, 1.8, 1, 1.1, 'B');
    box(X(6), 5, 6, 0.32, 5);
    box(X(13.2), 5, 4.4, 0.32, 5);
    box(X(10), 5, 2, 0.32, 3, 'exit');
    wall(X(side > 0 ? 3 : 15.3), 66, 1, 6);
    wall(X(side > 0 ? 15.3 : 3), 24, 5, 6);
    // 중계 복도 → 뉴스 세트 → 녹음 부스 → 공개홀. 뒤로 돌아갈 수 있는 연결로를 유지한다.
    box(24, 25.5, 0.32, 41, 6);
    wall(24, 55, 12, 6);
    wall(34, 66, 29, 6);
    wall(24, 66, 46, 6);
    box(66, 18.5, 0.32, 35, 6);
    box(66, 43, 0.32, 6, 6);
    // 공개홀 뒤 반납 통로. 보관대 사이로 갈아타거나 바깥쪽으로 크게 돌 수 있다.
    wall(66, 71, 36, 6);
    box(71, 48, 0.3, 24, 6);
    box(29, 53, 0.32, 14, 6);
    wall(29, 71, 60, 6);
    wall(36, 71, 53, 6);
    for (const x of [43, 55]) box(x, 49.5, 6, 0.7, 4.2, 'reel');
    box(42, 54.6, 3, 3.2, 4, 'booth');
    box(53, 58.4, 3, 3.2, 4, 'booth');
    box(66, 54, 0.32, 2, 6);
    box(66, 59.5, 0.32, 1, 6);
    const seam = rng.range(5.9, 7);
    for (const x of [33, 47]) box(x, seam, 8, 0.54, 4.6, 'reel');
    box(59, 10.5, 1.5, 6, 4.4, 'reel');
    box(48, 20.5, 11, 3.6, 2.5, 'news');
    box(37, 17, 0.38, 6.2, 5, 'curtain');
    box(37, 25.9, 0.38, 3.7, 5, 'curtain');
    box(29.3, 26, 2.3, 6, 4.4, 'booth');
    box(30, 17, 2.2, 1.5, 1.66, 'crate');
    for (const x of [39, 50]) {
      box(x, 34, 3.1, 3.6, 3.6, 'booth');
      box(x, 41.4, 3.1, 3.6, 3.6, 'booth');
    }
    box(59, 38, 3.5, 3.2, 3.8, 'reel');
    this.seam = seam;
    this.finish = point(68, 57);
    this.curtain = { x: X(13.56), z: 31.4, w: 4.38, d: 0.22, h: 4.9, kind: 'slider' };
    this.spawn = point(12, 58.9);
    this.home = point(X(rng.pick([9.25, 14.75])), 36.6);
    // 중계 지점은 공개된 세트 구조다. 추적자는 과거 영상에서 어느 방향으로 달렸는지 추정한다.
    this.spine = [
      [12, 59],
      [12, 42],
      [12, 27],
      [X(13), 22],
      [X(13), 8],
      [X(10.45), 8],
      [X(10.45), 3],
      [25, 3],
      [55, 3],
      [62, 3],
      [62, 16],
      [39, 16],
      [39, 21.8],
      [32, 21.8],
      [32, 38],
      [56, 38],
      [56, 41.7],
      [63, 41.7],
      [63, 38],
      [68.5, 38],
      [68.5, 51.3],
      [32.5, 51.3],
      [32.5, 57.9],
      [46, 57.9],
      [49, 55.1],
      [57, 55.1],
      [62, 57],
      [69, 57],
    ].map(([x, z]) => point(x, z));
    this.cameras = [
      camera(12, 3.25, 41.65, X(rng.range(11.8, 12.65)), 0.55, 31, 49, 40),
      camera(X(2.5), 3.25, 40.9, X(rng.range(3.15, 3.58)), 0.65, 30, 41, 39),
      camera(14.42, 2.82, 50.43, 11.13, 0.99, 55.3, 78, 15),
      camera(12, 3.3, 42.4, 12, 1, 48, 75, 15),
      camera(X(13), 3.72, 6, X(13), 1, 18, 49, 24),
      camera(X(5), 3.72, 6, X(5), 1, 18, 49, 24),
      camera(26, 3.5, 3, 12, 1, 3, 47, 23),
      camera(53, 4, 3.5, 38, 1, 3.5, 45, 32),
      camera(26, 4, 9, 39, 1, 9, 49, 31),
      camera(63, 4, 23, 62, 1, 10, 56, 26),
      camera(35, 4, 16, 49, 1, 16, 51, 30),
      camera(53, 4, 26, 40, 1, 25, 51, 32),
      camera(26, 4, 35, 29, 1, 21, 53, 28),
      camera(64, 4.4, 38, 45, 1, 38, 48, 38),
      camera(35, 4.4, 31, 50, 1, 31, 43, 31),
      camera(35, 4.4, 44, 50, 1, 44, 43, 31),
      camera(65, 3.6, 31, 62, 1, 38, 68, 18),
      camera(34, 4, 37.9, 48, 1, 38, 50, 25),
      camera(31, 4, 42, 32, 1, 26, 44, 20),
      camera(19, 4, 37, 10, 1, 36, 68, 20),
      camera(68.5, 4, 52, 68.5, 1, 40, 48, 19),
      camera(35, 4, 51.4, 51, 1, 51.4, 46, 34),
      camera(63, 4, 47.6, 48, 1, 47.6, 46, 32),
      camera(31, 4, 59, 34, 1, 49, 58, 17),
      camera(49, 4, 59, 37, 1, 58, 52, 20),
      camera(65, 4, 55, 50, 1, 55, 47, 25),
    ];
    // 독립 후일담의 바닥 카메라. 송출 판정에 쓰지 않는다.
    this.insert = camera(X(10.7), 0.36, 34.46, X(9.95), 0.32, 32.45, 33, 7);
    this.walls = this.boxes.filter((b) => !['relay', 'shutter', 'exit'].includes(b.kind));
    this.colliders = new ColliderGrid(this.grid);
    for (const b of this.walls) this.colliders.addBox(b.x, b.z, b.w, b.d);
    // 접힌 막도 고정물과 같은 두께로 처리한다.
    const c = this.curtain;
    const fold = { ...c, x: c.x + this.side * c.w * 0.475, w: c.w * 0.05 };
    this.walls.push(fold);
    this.colliders.addBox(fold.x, fold.z, fold.w, fold.d);
  }
  escaped(p) {
    return p.x >= this.finish.x - 0.75 && Math.abs(p.z - this.finish.z) < 2;
  }
  channel(p, last) {
    if (this.visible(last, p)) return last;
    return this.cameras.findIndex((_, i) => i !== last && this.visible(i, p));
  }
  visible(id, p) {
    const c = this.cameras[id],
      eye = 1.24 - 0.51 * (p.crouch || 0);
    const v = new Vector3(p.x, eye, p.z).project(c);
    return (
      Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) <= 1 &&
      !this.walls.some((o) => o.kind !== 'glass' && intersects(c.position, p, o, 0, eye))
    );
  }
  clear(a, b, r = 0) {
    return !this.walls.some((o) => intersects(a, b, o, r));
  }

  // 고정된 모서리 그래프는 한 세션에서 재사용한다.
  path(a, b, r = 0.29) {
    if (this.clear(a, b, r)) return [b];
    if (!this.graph || this.graph.r !== r) {
      const nodes = [];
      for (const o of this.walls)
        for (const i of [-1, 1])
          for (const j of [-1, 1]) {
            const x = o.x + i * (o.w / 2 + r + 0.04),
              z = o.z + j * (o.d / 2 + r + 0.04);
            if (!this.colliders.hits(x, z, r) && x > 0 && x < 72 && z > 0 && z < 61) nodes.push({ x, z });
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
  return new Plan(seed);
}
