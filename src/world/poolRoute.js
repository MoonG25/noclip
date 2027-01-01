import { OPEN, WALL, faceOf } from './grid.js';

const dirs = [0, 1, 2, 3];

// 두 변의 길이를 달리한 보행로. 가까운 기존 출구 벽을 택하고 바깥쪽으로
// 수로를 돌려 한 개체가 세 건널목 모두에 닿을 수 있게 한다.
export function connectPools(layout) {
  const { grid: g, spawn, water } = layout;
  const old = layout.exitFace >> 2;
  const distance = (a, b) => g.distance(g.centerX(a), g.centerZ(a), g.centerX(b), g.centerZ(b));
  const candidates = [];
  for (const i of water.keys()) {
    const x = g.deltaX(g.col(i) * g.S - g.col(spawn) * g.S) / g.S;
    const y = g.deltaZ(g.row(i) * g.S - g.row(spawn) * g.S) / g.S;
    const length = Math.abs(x) + Math.abs(y);
    if (length < 16 || Math.min(Math.abs(x), Math.abs(y)) < 6) continue;
    const last = length - Math.floor(length / 5) - 1;
    const mid = Math.floor(length * .42);
    for (const alongX of [true, false]) {
      const horizontal = x > 0 ? 0 : 1, vertical = y > 0 ? 2 : 3;
      const [a, b] = alongX ? [horizontal, vertical] : [vertical, horizontal];
      const turn = Math.abs(alongX ? x : y);
      if (Math.abs(mid - turn) < 2 || last - turn < 2) continue;
      const wall = dirs.find(d => d !== (b ^ 1) && g.edge(i, d) === WALL);
      if (wall == null) continue;
      const score = distance(old, i) + (water[i] ? 3 : 0) + (g.edge(spawn, a) === WALL ? 2 : 0);
      candidates.push({ a, b, turn, length, last, mid, face: faceOf(i, wall), score });
    }
  }
  const { a, b, turn, length, last, mid, face } = candidates.sort((u,v) => u.score-v.score)[0];
  layout.exitFace = face;
  layout.lookDir = a;
  const next = (i, dir) => g.neighbor(i, dir);
  function open(i, dir, wide = false) {
    if (wide || g.edge(i, dir) === WALL) g.setEdge(i, dir, OPEN);
    return next(i, dir);
  }
  const deck = [spawn];
  const dry = new Set();
  for (let k = 0; k < length; k++) deck.push(open(deck[k], k < turn ? a : b, k < 3));
  for (const i of deck) dry.add(i);
  const outside = b ^ 1;
  // 물길은 꺾이는 지점에서 바깥 모서리를 하나 더 돈다.
  let c = next(deck[2], outside);
  for (let k = 2; k <= last + 2; k++) {
    water[c] = 1;
    if (k < last + 2) c = open(c, k <= turn ? a : b);
  }
  for (const k of [2, mid, last]) {
    const dir = k < turn ? a : b;
    const out = k < turn ? outside : a;
    const across = out ^ 1;
    dry.delete(deck[k]);
    water[open(deck[k], out, true)] = water[deck[k]] = 1;
    // 안쪽 타일로도 돌아갈 수 있다. 입수는 진행 조건이 아니다.
    const start = k === 2 ? 0 : k - 1;
    const end = k === 2 ? 4 : k + 1;
    for (let n = start; n <= end; n++) {
      const edge = open(deck[n], across, true);
      dry.add(edge);
      if (n < end) open(edge, dir, true);
    }
  }
  // 첫 수조는 마른 두 칸 앞에서 옆으로 왕복한다.
  for (let k = 0; k < 2; k++) {
    const edge = open(deck[k], outside, true);
    dry.add(edge);
    open(edge, a, true);
  }
  layout.entityCell = deck[2];
  layout.patrol = [next(deck[2], outside), deck[2], next(deck[mid], turn > mid ? outside : a),
    next(deck[last], a), next(deck[mid], turn > mid ? outside : a)];
  layout.deck = deck;
  layout.crossings = [deck[2], deck[mid], deck[last]];
  layout.pillars = layout.pillars.filter(([x,z]) =>
    g.distance(x,z,g.centerX(deck[1]),g.centerZ(deck[1])) > g.S * .75);
  // 마른 길을 침범하지 않으면서 기존 탕마다 가장 짧은 연결 수로를 낸다.
  for (const i of dry) water[i] = 0;
  const wet = i => !!water[i];
  let field = g.distances(deck[2], wet);
  for (const i of water.keys()) {
    if (!water[i] || field[i] >= 0) continue;
    const region = g.distances(i, wet);
    const q = [], parent = new Int16Array(g.size).fill(-1);
    for (const j of region.keys()) if (region[j] >= 0) {
      q.push(j);
      parent[j] = j;
    }
    let end = -1;
    for (const j of q) {
      if (field[j] >= 0) { end = j; break; }
      for (const d of dirs) {
        const n = next(j,d);
        if (g.edge(j,d) === WALL || dry.has(n) || parent[n] >= 0) continue;
        parent[n] = j;
        q.push(n);
      }
    }
    if (end < 0) {
      for (const j of region.keys()) if (region[j] >= 0) water[j] = 0;
      continue;
    }
    for (let j=end; parent[j] !== j; j=parent[j]) water[j] = 1;
    field = g.distances(deck[2], wet);
  }
  layout.spawnDist = g.distances(spawn);
  layout.maxDist = Math.max(...layout.spawnDist);
}
