// 방 단위 BFS로 가구까지 피할 수는 없다. 막히는 구간만 20cm 격자에서
// 우회로를 구하고, 원래 경로가 뚫리면 즉시 원래 목표로 돌아간다.
const R = 0.245;
const SCALE = 5;
const key = (x, z) => z * 1024 + x;
const fromKey = (i) => ({ x: (i % 1024) / SCALE, z: (i >> 10) / SCALE });

export function clear(level, a, b, radius = R) {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.14));
  for (let i = 1; i <= n; i++) {
    if (level.hitsCollider(a.x + (dx * i) / n, a.z + (dz * i) / n, radius)) return false;
  }
  return true;
}

// 셀 경계의 문틀 검사에 기둥·사물함·변압기의 실제 높이 차폐를 더한다.
// 낮은 책상(soft)은 시선만 허용하며 이동과 포획은 계속 막는다.
export function visible(level, a, b, distance) {
  if (!level.lineOfSight(a.x, a.z, b.x, b.z)) return false;
  const n = Math.ceil(distance / 0.16);
  for (let i = 1; i < n; i++) {
    const x = a.x + ((b.x - a.x) * i) / n;
    const z = a.z + ((b.z - a.z) * i) / n;
    const cell = Math.floor(z / level.S) * level.W + Math.floor(x / level.S);
    for (const box of level.colliders.buckets[cell] || []) {
      if (!box.soft && x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ) return false;
    }
  }
  return true;
}

export function openCenter(level, cell) {
  const c = level.center(...cell);
  if (!level.hitsCollider(c.x, c.z, R)) return c;
  // 책상 아래의 칸 중심 대신 같은 칸 안의 통로를 쓴다.
  let best,
    nearest = Infinity;
  const half = Math.floor((level.S * SCALE) / 2);
  for (let i = 1 - half; i < half; i++) {
    for (let j = 1 - half; j < half; j++) {
      const d = i * i + j * j;
      if (d >= nearest) continue;
      const x = c.x + i / SCALE,
        z = c.z + j / SCALE;
      if (level.hitsCollider(x, z, R + 0.02)) continue;
      nearest = d;
      best = { x, z };
    }
  }
  return best;
}

function detour(level, origin, end) {
  const sx = Math.round(origin.x * SCALE),
    sz = Math.round(origin.z * SCALE);
  const tx = Math.round(end.x * SCALE),
    tz = Math.round(end.z * SCALE);
  const xmin = Math.max(2, Math.min(sx, tx) - 23);
  const zmin = Math.max(2, Math.min(sz, tz) - 23);
  const xmax = Math.min(level.S * level.W * SCALE - 2, Math.max(sx, tx) + 23);
  const zmax = Math.min(level.S * level.H * SCALE - 2, Math.max(sz, tz) + 23);
  const start = key(sx, sz);
  const prev = new Map([[start, null]]);
  const q = [start];
  let best = start,
    nearest = Infinity;
  for (let i = 0; i < q.length && i < 5000; i++) {
    const here = q[i];
    const x = here % 1024,
      z = here >> 10;
    const d = (tx - x) ** 2 + (tz - z) ** 2;
    if (d < nearest) {
      nearest = d;
      best = here;
      if (d <= 1) break;
    }
    for (const step of [-1, 1, -1024, 1024]) {
      const next = here + step;
      if (prev.has(next)) continue;
      const nx = next % 1024,
        nz = next >> 10;
      if (nx < xmin || nx > xmax || nz < zmin || nz > zmax) continue;
      if (level.hitsCollider(nx / SCALE, nz / SCALE, R + 0.01)) continue;
      prev.set(next, here);
      q.push(next);
    }
  }
  const path = [];
  for (let i = best; i !== start; i = prev.get(i)) path.push(fromKey(i));
  return path;
}

export function nextWaypoint(entity, level, target, dt) {
  const p = entity.pos;
  // 마지막 목격 지점이 두 칸 이내라면 책상 사이의 실제 통로를 한 번만 확인한다.
  // 관찰 중에는 _move가 이 함수를 호출하지 않는다.
  if (entity.cfg.kind === 'doll' && entity.chasing && entity.lostT > 0 &&
      !entity.pursuit?.clue && !entity.pursuit?.cover) {
    const goal = entity.lastSeen;
    if (!entity.aisleUsed && Math.hypot(p.x-goal.x,p.z-goal.z) < 2*level.S && !clear(level,p,goal)) {
      entity.aisleUsed = true;
      const path = detour(level,p,goal);
      if (path.length && Math.hypot(path[0].x-goal.x,path[0].z-goal.z) < .32) {
        entity.aisle = path;
        entity.bypass = null;
      }
    }
    const path = entity.aisle;
    if (path) {
      // 같은 책상의 양쪽을 번갈아 택하지 않고, 통과할 수 있는 모퉁이부터 따라간다.
      if (clear(level,p,goal)) return goal;
      while (path.length && Math.hypot(path.at(-1).x-p.x,path.at(-1).z-p.z) < .08) path.pop();
      for (let i = Math.max(0,path.length-14); i < path.length; i++) {
        if (!clear(level,p,path[i])) continue;
        path.length = i+1;
        return path[i];
      }
      entity.aisle = null;
    }
  }
  if (clear(level, p, target)) {
    entity.bypass = null;
    return target;
  }
  let route = entity.bypass;
  if (!route || (route.ttl -= dt) <= 0 || Math.hypot(route.x - target.x, route.z - target.z) > 0.9) {
    route = entity.bypass = { x: target.x, z: target.z, ttl: 1.8, path: detour(level, p, target) };
  }
  const path = route.path;
  while (path.length && Math.hypot(path.at(-1).x - p.x, path.at(-1).z - p.z) < 0.08) path.pop();
  while (path.length > 1 && clear(level, p, path.at(-2))) path.pop();
  return path.at(-1) || target;
}

// 실제 닿을 수 있는 거리만 판정한다. 모퉁이나 책상을 사이에 둔 채 잡지 않는다.
export function contactCheck(entity, level, player, ev, vulnerable, reach) {
  const d = Math.hypot(entity.pos.x - player.pos.x, entity.pos.z - player.pos.z);
  const open = d < 2.5 && entity.los && clear(level, entity.pos, player.pos, 0.09);
  if (open && vulnerable && d < reach && entity.reaction <= 0) {
    ev.push('caught');
  } else if (entity.closeCall && (d > 2.4 || !vulnerable || !open)) {
    if (entity.nearCooldown <= 0) {
      ev.push('near');
      entity.nearCooldown = 20;
    }
    entity.closeCall = false;
  } else if (open && d < 1.65 && vulnerable) entity.closeCall = true;
}
