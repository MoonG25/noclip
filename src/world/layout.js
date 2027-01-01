import { connectPools } from './poolRoute.js';
import { shapeRoutes } from '../horror/environment/layout.js';
// 절차적 맵 생성: 미로 → 방 → 추가 개구부 → 연결성 보정 → 기둥 → 물 → 출구·엔티티 자리 → 조명.
// three.js 를 쓰지 않는 순수한 데이터 단계다. 난수를 쓰는 순서가 곧 맵이므로, 순서를 바꾸면 같은 시드가 다른 맵이 된다.
import { Grid, OPEN, WALL, DOOR, faceOf, faceCell } from './grid.js';
import { Fixtures, BROKEN, STEADY, FLICKER } from './fixtures.js';

const MIN_PUDDLE = 3; // 이보다 작은 웅덩이는 말려 버린다

export function generateLayout(theme, rng, seed) {
  const grid = new Grid(theme);
  const layout = {
    grid,
    rooms: [],
    roomOf: new Int16Array(grid.size).fill(-1),
    pillars: [],
    water: new Uint8Array(grid.size), // 1 = 물에 잠긴 칸
  };
  carveMaze(layout, theme, rng);
  const locked = carveRooms(layout, theme, rng);
  openLoops(layout, theme, rng, locked);
  layout.spawn = pickSpawn(layout, theme, rng);
  connectAll(layout, rng);
  placePillars(layout, theme, rng);
  shapeRoutes(layout, theme, seed);
  if (theme.water) floodPools(layout, theme.water, rng);
  layout.spawnDist = grid.distances(layout.spawn);
  layout.maxDist = layout.spawnDist.reduce((a, b) => Math.max(a, b), 0);
  layout.exitFace = pickExit(layout, theme, rng);
  layout.entityCell = pickEntityCell(layout, theme, rng);
  if (theme.water) connectPools(layout);
  layout.fixtures = placeFixtures(layout, theme, rng);
  return layout;
}

// 방 안의 칸 번호들
export function roomCells(grid, room) {
  const out = [];
  for (let y = room.y0; y < room.y0 + room.h; y++) {
    for (let x = room.x0; x < room.x0 + room.w; x++) out.push(grid.index(x, y));
  }
  return out;
}

// 방 둘레의 벽면들 (맵 바깥 경계는 뺀다)
export function roomPerimeter({ grid, roomOf }, room) {
  const out = [];
  for (const cell of roomCells(grid, room)) {
    for (let d = 0; d < 4; d++) {
      const n = grid.neighbor(cell, d);
      if (n >= 0 && roomOf[n] !== room.id) out.push(faceOf(cell, d));
    }
  }
  return out;
}

// 완전 미로 (randomized DFS)
function carveMaze({ grid }, { maze }, rng) {
  const visited = new Uint8Array(grid.size);
  const x = rng.int(0, grid.W - 1);
  const stack = [grid.index(x, rng.int(0, grid.H - 1))];
  visited[stack[0]] = 1;
  const options = [];
  while (stack.length) {
    const cell = stack[stack.length - 1];
    options.length = 0;
    for (let d = 0; d < 4; d++) {
      const n = grid.neighbor(cell, d);
      if (n >= 0 && !visited[n]) options.push(d);
    }
    if (!options.length) {
      stack.pop();
      continue;
    }
    const d = rng.pick(options);
    grid.setEdge(cell, d, rng.chance(maze.doorChance) ? DOOR : OPEN);
    const n = grid.neighbor(cell, d);
    visited[n] = 1;
    stack.push(n);
  }
}

// 방: 내부 벽을 모두 터서 넓은 공간을 만든다. enclosed(교실)는 둘레를 막고 문 1~2개만 남긴다.
// 다음 단계에서 뚫으면 안 되는 벽 표시를 돌려준다
function carveRooms(layout, { rooms: cfg }, rng) {
  const { grid, rooms, roomOf } = layout;
  const locked = new Uint8Array(grid.edges.length);
  const margin = cfg.enclosed ? 1 : 0;
  for (let tries = 0; tries < 300 && rooms.length < cfg.count; tries++) {
    const w = rng.int(cfg.min, cfg.max);
    const h = rng.int(cfg.min, cfg.max);
    const x0 = rng.int(0, grid.W - w);
    const y0 = rng.int(0, grid.H - h);
    if (overlapsRoom(layout, x0 - margin, y0 - margin, w + margin * 2, h + margin * 2)) continue;
    const room = { id: rooms.length, x0, y0, w, h };
    rooms.push(room);
    for (const cell of roomCells(grid, room)) {
      roomOf[cell] = room.id;
      if (grid.col(cell) < x0 + w - 1) grid.setEdge(cell, 0, OPEN);
      if (grid.row(cell) < y0 + h - 1) grid.setEdge(cell, 2, OPEN);
    }
    if (!cfg.enclosed) continue;
    const perimeter = roomPerimeter(layout, room);
    for (const face of perimeter) {
      grid.edges[grid.slot[face]] = WALL;
      locked[grid.slot[face]] = 1;
    }
    rng.shuffle(perimeter);
    const doors = Math.min(perimeter.length, rng.int(1, 2));
    for (let i = 0; i < doors; i++) grid.edges[grid.slot[perimeter[i]]] = DOOR;
  }
  return locked;
}

function overlapsRoom({ grid, roomOf }, x0, y0, w, h) {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) if (grid.inBounds(x, y) && roomOf[grid.index(x, y)] >= 0) return true;
  }
  return false;
}

// 추가 개구부로 순환 경로를 만든다 (백룸 특유의 뻥 뚫린 느낌)
function openLoops({ grid }, { maze }, rng, locked) {
  for (const d of [0, 2]) {
    for (let cell = 0; cell < grid.size; cell++) {
      if (grid.neighbor(cell, d) < 0) continue; // 맵 밖으로 가는 벽
      const slot = grid.slot[faceOf(cell, d)];
      if (grid.edges[slot] === WALL && !locked[slot] && rng.chance(maze.openChance)) {
        grid.edges[slot] = rng.chance(maze.doorChance) ? DOOR : OPEN;
      }
    }
  }
}

function pickSpawn({ grid, roomOf }, { rooms }, rng) {
  const starts = [];
  for (let cell = 0; cell < grid.size; cell++) if (!rooms.enclosed || roomOf[cell] < 0) starts.push(cell);
  return rng.pick(starts);
}

// 시작 지점에서 모든 칸에 닿을 때까지, 끊긴 곳의 벽에 문을 하나씩 낸다
function connectAll({ grid, spawn }, rng) {
  for (;;) {
    const dist = grid.distances(spawn);
    const cuts = [];
    for (let cell = 0; cell < grid.size; cell++) {
      if (dist[cell] < 0) continue;
      for (let d = 0; d < 4; d++) {
        const n = grid.neighbor(cell, d);
        if (n >= 0 && dist[n] < 0) cuts.push(faceOf(cell, d));
      }
    }
    if (!cuts.length) return;
    grid.edges[grid.slot[rng.pick(cuts)]] = DOOR;
  }
}

// 기둥: 네 방향이 모두 뚫린 모서리에만.
// 모서리 (i,j) 에서 만나는 네 벽 = 왼쪽 위 칸의 오른쪽·아래쪽 벽, 오른쪽 아래 칸의 왼쪽·위쪽 벽
function placePillars({ grid, pillars }, { pillarChance }, rng) {
  const from = grid.wrap ? 0 : 1;
  for (let j = from; j < grid.H; j++) {
    for (let i = from; i < grid.W; i++) {
      const a = grid.wrapIndex(i - 1, j - 1);
      const b = grid.index(i, j);
      const open = grid.edge(a, 0) === OPEN && grid.edge(a, 2) === OPEN && grid.edge(b, 1) === OPEN && grid.edge(b, 3) === OPEN;
      if (open && rng.chance(pillarChance)) pillars.push([i * grid.S, j * grid.S]);
    }
  }
}

// 방은 대부분 수영장, 복도는 군데군데 잠긴다. 시작 칸과 그 주변은 마른 바닥
function floodPools({ grid, rooms, roomOf, water, spawn, hall }, cfg, rng) {
  const noise = Float32Array.from({ length: grid.size }, () => rng.next());
  const poolRoom = rooms.map(() => (rng.chance(cfg.room) ? 1 : 0));
  if (hall) poolRoom[hall.id] = 1;
  for (let cell = 0; cell < grid.size; cell++) {
    if (roomOf[cell] >= 0) {
      water[cell] = poolRoom[roomOf[cell]];
      continue;
    }
    let sum = noise[cell];
    let n = 1;
    for (let d = 0; d < 4; d++) {
      const to = grid.neighbor(cell, d);
      if (to < 0) continue;
      sum += noise[to];
      n++;
    }
    water[cell] = sum / n > cfg.threshold ? 1 : 0;
  }
  const sx = grid.col(spawn);
  const sy = grid.row(spawn);
  for (let y = sy - 1; y <= sy + 1; y++) {
    for (let x = sx - 1; x <= sx + 1; x++) {
      const cell = grid.wrapIndex(x, y);
      if (cell >= 0) water[cell] = 0;
    }
  }
  dryPuddles(grid, water);
}

// 이어진 물 구역을 하나씩 모아, 너무 작으면 지운다
function dryPuddles(grid, water) {
  const seen = new Uint8Array(grid.size);
  for (let start = 0; start < grid.size; start++) {
    if (!water[start] || seen[start]) continue;
    const region = [start];
    seen[start] = 1;
    for (const cell of region) {
      for (let d = 0; d < 4; d++) {
        if (grid.edge(cell, d) === WALL) continue;
        const n = grid.neighbor(cell, d);
        if (!water[n] || seen[n]) continue;
        seen[n] = 1;
        region.push(n);
      }
    }
    if (region.length < MIN_PUDDLE) for (const cell of region) water[cell] = 0;
  }
}

function wallFaces(grid, cell) {
  const out = [];
  for (let d = 0; d < 4; d++) if (grid.edge(cell, d) === WALL) out.push(faceOf(cell, d));
  return out;
}

// 출구: 시작 지점에서 먼 칸의 마른 벽
function pickExit({ grid, roomOf, water, spawnDist, maxDist }, { rooms }, rng) {
  const options = [];
  for (let cell = 0; cell < grid.size; cell++) {
    if (spawnDist[cell] < maxDist * 0.75 || (rooms.enclosed && roomOf[cell] >= 0) || water[cell]) continue;
    options.push(...wallFaces(grid, cell));
  }
  if (options.length) return rng.pick(options);
  const ranked = Array.from(spawnDist.keys()).sort((a, b) => spawnDist[b] - spawnDist[a]);
  const cell = ranked.find(i => !water[i] && wallFaces(grid, i).length)
    ?? ranked.find(i => wallFaces(grid, i).length);
  water[cell] = 0;
  return rng.pick(wallFaces(grid, cell));
}

// 엔티티 시작점: 충분히 먼 칸 (물이 있는 레벨은 물속)
function pickEntityCell({ grid, water, spawnDist, maxDist }, theme, rng) {
  const cells = [];
  for (let cell = 0; cell < grid.size; cell++) if (!theme.water || water[cell]) cells.push(cell);
  const far = cells.filter((cell) => spawnDist[cell] >= maxDist * 0.55);
  return rng.pick(far.length ? far : cells);
}

// 조명: 칸마다 하나. 시작 칸과 비상구 칸은 늘 정상 등이다
function placeFixtures({ grid, spawn, exitFace }, { lights }, rng) {
  const fixtures = new Fixtures(grid);
  const exitCell = faceCell(exitFace);
  for (let cell = 0; cell < grid.size; cell++) {
    const state = rng.chance(lights.broken) ? BROKEN : rng.chance(lights.flicker) ? FLICKER : STEADY;
    fixtures.state[cell] = cell === spawn || cell === exitCell ? STEADY : state;
    fixtures.phase[cell] = rng.next() * 100;
  }
  return fixtures;
}
