import { PLAYER_RADIUS } from '../player/player.js';

const bearings = ['↑ 앞', '↖ 왼쪽 앞', '← 왼쪽', '↙ 왼쪽 뒤', '↓ 뒤', '↘ 오른쪽 뒤', '→ 오른쪽', '↗ 오른쪽 앞'];
const distance = (grid, a, b) => grid.distance(a.x, a.z, b.x, b.z);

export function bearing(grid, player, point) {
  const dx = grid.deltaX(player.pos.x - point.x);
  const dz = grid.deltaZ(player.pos.z - point.z);
  if (Math.hypot(dx, dz) < .05) return '현재 위치';
  const angle = Math.atan2(dx, dz) - player.yaw;
  return bearings[(Math.round(angle * 4 / Math.PI) % 8 + 8) % 8];
}

// 풀룸의 경계선을 넘는 경우에도 충돌은 실제 맵 안쪽 좌표로 검사한다.
function blocked({ grid, colliders }, x, z, radius) {
  if (grid.wrap) {
    x -= grid.width * Math.floor(x / grid.width);
    z -= grid.depth * Math.floor(z / grid.depth);
  } else if (x < radius || z < radius || x > grid.width - radius || z > grid.depth - radius) {
    return true;
  }
  return colliders.hits(x, z, radius);
}

export function clearStep(level, a, b, radius = PLAYER_RADIUS, stop = 0) {
  const { grid } = level;
  const dx = grid.deltaX(b.x - a.x), dz = grid.deltaZ(b.z - a.z);
  const d = Math.hypot(dx, dz);
  if (d <= stop) return true;
  const n = Math.ceil((d - stop) / .1);
  for (let i = 1; i <= n; i++) {
    const t = (1 - stop / d) * i / n;
    if (blocked(level, a.x + dx * t, a.z + dz * t, radius)) return false;
  }
  return true;
}

// 벽의 차단기나 조작대 자체로 들어갈 필요는 없다. 손을 뻗을 수 있는 쪽까지만 걷는다.
function reached(level, pos, goal) {
  if (goal.type || (goal.kind && goal.kind !== 'sight')) {
    return distance(level.grid, pos, goal) < 1.2 &&
      clearStep(level, pos, goal, .025, goal.kind && goal.kind !== 'door' ? .51 : 0);
  }
  return distance(level.grid, pos, goal) < .55 && clearStep(level, pos, goal);
}

// 50cm 간격으로 실제 통로를 탐색한다. 방 중심을 잇는 선은 가구나 문틀을 통과할 수 있다.
export function routeTo(level, from, goals) {
  if (!goals.length) return null;
  const { grid } = level;
  const near = goals.find(g => reached(level, from, g));
  if (near) return { goal: near, points: [{ x: from.x, z: from.z }] };
  const w = grid.width * 2, h = grid.depth * 2;
  const queue = new Int32Array(w * h), prev = new Int32Array(w * h);
  const point = i => ({ x: (i % w) / 2, z: Math.floor(i / w) / 2 });
  const ends = new Map();
  for (const g of goals) {
    const cx = Math.round(g.x * 2), cz = Math.round(g.z * 2);
    for (let x = cx - 2; x <= cx + 2; x++) {
      for (let z = cz - 2; z <= cz + 2; z++) {
        if (!grid.wrap && (x < 0 || x >= w || z < 0 || z >= h)) continue;
        const i = ((z + h) % h) * w + (x + w) % w;
        if (reached(level, point(i), g)) ends.set(i, g);
      }
    }
  }
  let tail = 0;
  function visit(x, z, parent, pos) {
    if (grid.wrap) {
      x = (x + w) % w;
      z = (z + h) % h;
    } else if (x < 0 || x >= w || z < 0 || z >= h) return;
    const i = z * w + x;
    if (prev[i]) return;
    if (blocked(level, x / 2, z / 2, PLAYER_RADIUS)) {
      prev[i] = -1;
      return;
    }
    if (parent < 0) {
      if (!clearStep(level, pos, point(i))) return;
    } else {
      const dx = grid.deltaX(x / 2 - pos.x), dz = grid.deltaZ(z / 2 - pos.z);
      if (blocked(level, pos.x + dx / 2, pos.z + dz / 2, PLAYER_RADIUS)) return;
    }
    prev[i] = parent + 1;
    queue[tail++] = i;
  }
  const sx = Math.round(from.x * 2), sz = Math.round(from.z * 2);
  for (let x = sx - 1; x <= sx + 1; x++)
    for (let z = sz - 1; z <= sz + 1; z++) visit(x, z, -2, from);
  for (let head = 0; head < tail; head++) {
    const i = queue[head], a = point(i);
    const goal = ends.get(i);
    if (goal) {
      const points = [];
      for (let j = i; j >= 0; j = prev[j] - 1) points.push(point(j));
      return { goal, points: points.reverse() };
    }
    const x = a.x * 2, z = a.z * 2;
    visit(x + 1, z, i, a);
    visit(x - 1, z, i, a);
    visit(x, z + 1, i, a);
    visit(x, z - 1, i, a);
  }
  return null;
}

function corners(level, from, route) {
  // 불필요한 지그재그를 없애고 코너를 잘라 갈 수 없는 지점만 남긴다.
  const points = [];
  for (let i = 0; i < route.points.length;) {
    const origin = points.at(-1) ?? from;
    let j = i;
    while (j + 1 < route.points.length && clearStep(level, origin, route.points[j + 1])) j++;
    points.push(route.points[j]);
    i = j + 1;
  }
  const remaining = [];
  for (let j = points.length - 1; j >= 0; j--)
    remaining[j] = distance(level.grid, points[j], points[j + 1] || route.goal) + (remaining[j + 1] || 0);
  return { points, remaining };
}

// 화면에는 다음 모퉁이까지의 방향과 전체 이동 거리를 구분해 표시한다.
export function guide(level, player, goals, label, arrival) {
  const { grid } = level;
  const route = routeTo(level, player.pos, goals);
  if (!route) return null;
  const { goal } = route;
  const name = label || goal.name;
  let path = corners(level, player.pos, route);
  let at, failedAt;
  function read() {
    const pos = player.pos;
    const close = reached(level, pos, goal);
    let tail = 0;
    if (close || clearStep(level, pos, goal)) {
      at = goal;
    } else {
      let i = path.points.length - 1;
      while (i >= 0 && !clearStep(level, pos, path.points[i])) i--;
      // 달리다가 다른 통로로 꺾은 경우에만 같은 목표로 다시 탐색한다.
      if (i < 0 && (!failedAt || distance(grid, pos, failedAt) > .5)) {
        const next = routeTo(level, pos, [goal]);
        if (next) {
          path = corners(level, pos, next);
          i = 0;
          failedAt = null;
        } else failedAt = { x: pos.x, z: pos.z };
      }
      if (i < 0) return name + ' · 경로를 다시 확인하세요';
      tail = path.remaining[i];
      at = path.points[i];
    }
    const dir = bearing(grid, player, at);
    if (close && arrival) return arrival(goal, dir);
    const meters = distance(grid, pos, at) + tail;
    return name + '  ·  ' + (at === goal ? '' : '통로 ') + dir + '  ·  약 ' + Math.max(1, Math.round(meters)) + 'm';
  }
  read();
  return { goal, read, get at() { return at; } };
}
