import { clear } from '../horror/creatures/navigation.js';

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// 책상과 문틀의 실제 모서리만 잇는다. 두세 칸보다 멀거나 복잡하면
// 원래 격자 길찾기에 맡긴다. 같은 상자가 여러 칸에 걸쳐 등록될 수 있다.
function corners(level, from, goal) {
  const { grid, colliders } = level;
  const x0 = Math.min(from.x, goal.x) - 1.8, x1 = Math.max(from.x, goal.x) + 1.8;
  const z0 = Math.min(from.z, goal.z) - 1.8, z1 = Math.max(from.z, goal.z) + 1.8;
  const [left, top] = level.cellAt(x0, z0), [right, bottom] = level.cellAt(x1, z1);
  const boxes = new Set();
  for (let x = left; x <= right; x++) {
    for (let z = top; z <= bottom; z++) {
      for (const box of colliders.buckets[grid.index(x, z)]) boxes.add(box);
    }
  }
  const points = [];
  for (const box of boxes) {
    for (const x of [box.minX - .27, box.maxX + .27]) {
      for (const z of [box.minZ - .27, box.maxZ + .27]) {
        if (x < .3 || x > grid.width - .3 || z < .3 || z > grid.depth - .3) continue;
        if (x < x0 || x > x1 || z < z0 || z > z1 || level.hitsCollider(x, z, .26)) continue;
        const h = Math.hypot(x - goal.x, z - goal.z);
        points.push({ x, z, h, cost: Infinity });
      }
    }
  }
  return points;
}

// A*의 남은 거리 하한은 직선거리다. 도달할 수 없는 지점으로는 가지 않는다.
function route(level, from, goal) {
  const points = corners(level, from, goal);
  if (points.length > 64) return null;
  let at = { x: from.x, z: from.z, cost: 0 };
  for (let i = 0; i < 24; i++) {
    let best = Infinity, next;
    for (const p of points) {
      if (p.closed) continue;
      const cost = at.cost + distance(at, p);
      if (cost < p.cost && clear(level, at, p, .25)) {
        p.cost = cost;
        p.parent = at;
      }
      if (p.cost + p.h < best) {
        best = p.cost + p.h;
        next = p;
      }
    }
    if (!next) break;
    if (clear(level, next, goal, .25)) {
      const path = [];
      for (let p = next; p.parent; p = p.parent) path.push({ x: p.x, z: p.z });
      return path;
    }
    next.closed = true;
    at = next;
  }
  return null;
}

export function dollWaypoint(memory, level, from, goal, dt) {
  if (clear(level, from, goal)) {
    memory.route = null;
    return goal;
  }
  let cache = memory.route;
  if (!cache || (cache.left -= dt) <= 0 || distance(cache, goal) > .85) {
    const path = route(level, from, goal);
    cache = memory.route = { x: goal.x, z: goal.z, left: path ? 1.4 : .5, path };
  }
  if (!cache.path) return goal;
  const path = cache.path;
  while (path.length && distance(from, path.at(-1)) < .05) path.pop();
  while (path.length > 1 && clear(level, from, path.at(-2))) path.pop();
  return path.at(-1) ?? goal;
}
