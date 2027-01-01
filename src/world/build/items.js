// 목표물·소모품·쪽지·출구를 배치한다. 서로 떨어진 칸을 고르고, 가구에 겹치지 않는 자리를 찾는다
import { faceCell } from '../grid.js';
import { EXITS } from '../props/exits.js';
import { Breaker, FloorItem, Note } from '../props/items.js';

const NOTE_SPACING = 4;

export function buildExit(site) {
  const { theme, layout, materials } = site;
  const face = layout.exitFace;
  const wall = site.onWall(face);
  const kind = theme.exit || 'door';
  const { group, unlock } = EXITS[kind](materials);
  group.rotation.y = wall.ry;
  site.place(group, wall.x, site.groundOf(faceCell(face)), wall.z);
  const front = site.onWall(face, 0, 0.6);
  const mouth = site.onWall(face, 0, 0.2); // 탈출로가 소리를 내는 자리 (벽면 바로 앞)
  return {
    kind,
    group,
    x: front.x,
    z: front.z,
    soundX: mouth.x,
    soundZ: mouth.z,
    unlocked: !theme.goal,
    unlock() {
      this.unlocked = true;
      unlock();
    },
  };
}

export function buildItems(site) {
  const { theme, layout, grid } = site;
  const { goal, pickups } = theme;
  const picker = new CellPicker(site);
  const items = [];
  const add = (item) => {
    if (!item) return false;
    item.addTo(site);
    items.push(item);
    return true;
  };

  let goalTotal = 0;
  if (goal) {
    const create = goal.wall ? createBreaker : createFloorItem;
    // 놓을 자리가 없는 칸을 대비해 두 칸을 더 뽑는다
    for (const cell of picker.pick(goal.count + 2, Math.floor(layout.maxDist * 0.35), Math.max(3, Math.floor(grid.W / 4)))) {
      if (goalTotal < goal.count && add(create(site, goal.item, cell))) goalTotal++;
    }
    while (goalTotal < goal.count) {
      const [cell] = picker.pick(1, 1, 3);
      if (cell === undefined) break;
      if (add(create(site, goal.item, cell))) goalTotal++;
    }
  }
  for (const type of ['battery', 'water']) {
    let left = pickups[type];
    while (left > 0) {
      const options = picker.pick(left, 2, 3);
      if (!options.length) break;
      for (const cell of options) if (add(createFloorItem(site, type, cell))) left--;
    }
  }
  pinNotes(site, add);
  return { items, goalTotal };
}

const cellGap = (grid, a, b) => Math.abs(grid.col(a) - grid.col(b)) + Math.abs(grid.row(a) - grid.row(b));

// 이미 고른 칸들과 떨어진 칸을 뽑는다. 모자라면 간격 조건을 풀어 채운다
class CellPicker {
  constructor({ grid, layout, rng }) {
    this.grid = grid;
    this.rng = rng;
    this.dist = layout.spawnDist;
    this.used = new Set([layout.spawn, faceCell(layout.exitFace)]);
    this.chosen = [];
  }

  pick(count, minDist, spacing) {
    const cells = [];
    for (let cell = 0; cell < this.dist.length; cell++) {
      if (this.dist[cell] >= minDist && !this.used.has(cell)) cells.push(cell);
    }
    this.rng.shuffle(cells);
    const out = [];
    for (const gap of [spacing, 1]) {
      for (const cell of cells) {
        if (out.length >= count) return out;
        if (this.used.has(cell) || this.chosen.some((o) => cellGap(this.grid, o, cell) < gap)) continue;
        out.push(cell);
        this.chosen.push(cell);
        this.used.add(cell);
      }
    }
    return out;
  }
}

function freeSpot({ grid, rng, colliders }, cell, radius) {
  for (let i = 0; i < 16; i++) {
    const x = grid.centerX(cell) + rng.range(-1.4, 1.4);
    const z = grid.centerZ(cell) + rng.range(-1.4, 1.4);
    if (!colliders.hits(x, z, radius)) return { x, z };
  }
  return null;
}

function createFloorItem(site, type, cell) {
  const spot = freeSpot(site, cell, 0.45);
  if (!spot) return null;
  const ground = site.groundOf(site.grid.cellAt(spot.x, spot.z));
  return new FloorItem(type, site.materials, spot, ground, site.rng.next() * 10);
}

// 벽에 붙은 목표물 (차단기): 그 칸의 빈 벽면에 단다
function createBreaker(site, type, cell) {
  const faces = [];
  site.pushFreeWalls(cell, faces);
  if (!faces.length) return null;
  const face = site.rng.pick(faces);
  site.reserved.add(face);
  return new Breaker(type, site.materials, site.onWall(face), cell, site.rng.next() * 10);
}

// 쪽지: 서로 떨어진 벽에 붙인다
function pinNotes(site, add) {
  const { theme, layout, grid, rng, reserved } = site;
  const faces = rng.shuffle(site.freeWalls((cell) => layout.spawnDist[cell] >= 1));
  // 맨 앞 관찰 기록은 물을 건너지 않고 닿는 가장 가까운 빈 벽에 둔다.
  const dry = grid.distances(layout.spawn, i => !layout.water[i]);
  const near = site.freeWalls(i => dry[i] >= 0)
    .filter(f => {
      const p = site.onWall(f, 0, .8);
      return !site.colliders.hits(p.x, p.z, .34);
    })
    .sort((a, b) => dry[faceCell(a)] - dry[faceCell(b)])[0];

  const pinned = [];
  while (pinned.length < theme.notes.length) {
    const face = faces.find((f) => pinned.every((o) => cellGap(grid, faceCell(o), faceCell(f)) >= NOTE_SPACING));
    if (face === undefined) return;
    pinned.push(face);
  }
  // 기존 난수 순서와 다른 쪽지의 위치를 보존한다. 가까운 벽과 겹치는 자리만 다시 고른다.
  if (near != null) {
    pinned[0] = near;
    for (let i=1; i<pinned.length; i++) {
      if (cellGap(grid,faceCell(pinned[i]),faceCell(near)) >= NOTE_SPACING) continue;
      pinned[i] = faces.find(f => pinned.every((o,j) => j===i ||
        cellGap(grid,faceCell(o),faceCell(f)) >= NOTE_SPACING)) ?? pinned[i];
    }
  }
  for (const [i,face] of pinned.entries()) {
    const text = theme.notes[i];
    reserved.add(face);
    const offset = rng.range(-1, 1);
    const wall = site.onWall(face, face === near ? 0 : offset, 0.012);
    add(new Note(text, site.materials, wall, rng.range(-0.12, 0.12)));
  }
}
