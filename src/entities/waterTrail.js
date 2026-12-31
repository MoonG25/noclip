import { DX, DY, OPEN, WALL } from '../world/grid.js';

// 물속에서 지나온 두 점만 비교한다. 순환 경계를 넘는 이동도 짧은 쪽으로 읽는다.
export class WaterTrail {
  constructor() {
    this.time = this.cooldown = 0;
    this.lastWet = this.bank = -1;
    this.splash = { x: 0, z: 0 };
    this.returned = false;
    this.sample = this.flank = this.dive = null;
  }

  // 같은 물가를 한 번 왕복한 뒤 다시 물을 나갈 때, 남은 물결 쪽으로
  // 미리 이동한다. 마른 칸의 위치와 방향은 받지 않는다.
  leave(e, events) {
    const repeat = this.lastWet === this.bank && this.time <= this.until;
    if (repeat && this.returned && this.time >= this.cooldown && e.wakeT > 1.2) {
      this.dive = bankPocket(e, this.lastWet, this.splash);
      if (this.dive) {
        this.cooldown = this.time + 12;
        events.push('wakeTrail');
      }
    }
    this.bank = this.lastWet;
    this.until = this.time + 12;
    this.lastWet = -1;
    this.returned = false;
    this.sample = this.flank = null;
  }

  swim(e, cell, pos, events) {
    if (this.lastWet < 0) {
      this.returned = e.dryT > .24 && cell === this.bank && this.time <= this.until;
      if (this.dive) {
        this.dive = null;
        e.goalCell = -1;
        e.speed = 0;
        e.reaction = Math.max(e.reaction, .8);
        events.push('wakeTrail');
      }
    }
    this.lastWet = cell;
    this.splash.x = pos.x;
    this.splash.z = pos.z;
    const { grid } = e.level;
    if (this.flank) {
      const f = this.flank;
      const forward = DX[f.dir] * grid.deltaX(pos.x - f.startX) + DY[f.dir] * grid.deltaZ(pos.z - f.startZ);
      if (forward < -.45) {
        this.flank = null;
        e.goalCell = -1;
      }
    }
    const prev = this.sample;
    if (prev && this.time - prev.time < .4) return;
    this.sample = { x: pos.x, z: pos.z, time: this.time };
    if (!prev || e.reaction > 0 || this.flank || this.time < this.cooldown) return;
    const dx = grid.deltaX(pos.x - prev.x), dz = grid.deltaZ(pos.z - prev.z);
    const speed = Math.hypot(dx, dz) / (this.time - prev.time);
    if (speed < 1.2 || speed > 3.2 || !grid.lineOfSight(prev.x, prev.z, pos.x, pos.z)) return;
    const dir = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 0 : 1) : (dz > 0 ? 2 : 3);
    const from = grid.cellAt(e.pos.x, e.pos.z);
    if (grid.distance(pos.x, pos.z, e.pos.x, e.pos.z) < 4.25) return;
    const flank = waterFlank(e, from, cell, dir);
    if (flank) {
      this.flank = { ...flank, from, cell, startX: pos.x, startZ: pos.z, until: this.time + 2.45 };
      this.cooldown = this.time + 6;
      events.push('wakeTrail');
    }
  }
}

// 대각선으로 열린 수조에서는 두 최단 경로 중 물살과 나란한 쪽을 돈다.
// 인접한 네 칸 모두 물이어야 하며 문틀이나 육지의 모서리는 가로지르지 않는다.
export function waterFlank(e, from, cell, dir) {
  const { grid } = e.level;
  if (e.phase === 2 || !e.swim || !e.wet(from) || grid.edge(from, dir) !== OPEN) return;
  const path = grid.findPath(from, cell, e.wet, []);
  if (path.length < 2 || path.length > 5) return;
  if (e.phase && grid.findPath(from, cell, null, []).length < path.length) return;
  const first = path.at(-1), corner = path.at(-2), side = grid.neighbor(from, dir);
  if (first === side || !e.wet(side) || grid.neighbor(first, dir) !== corner || grid.edge(first, dir) !== OPEN) return;
  const across = [0, 1, 2, 3].find(d => grid.neighbor(from, d) === first);
  if (grid.edge(from, across) !== OPEN || grid.edge(side, across) !== OPEN) return;
  // 초반에 줄인 거리가 마지막 가속 구간까지 누적되므로 한 칸의 1/4 미만만 줄인다.
  const offset = Math.min(.85, grid.S * .22);
  const x = grid.centerX(side) + DX[across] * offset;
  const z = grid.centerZ(side) + DY[across] * offset;
  if (e.level.hitsCollider(x, z, .32)) return;
  return { x, z, side, dir };
}

// 같은 물가에 거듭 들어왔을 때만 옆 수로에서 잠시 잠복한다.
// 마지막 입수 지점을 향해 마른 타일까지 따라가거나 유일한 탈출로를 막지 않는다.
function bankPocket(e, cell, pos) {
  const { grid } = e.level;
  const from = grid.cellAt(e.pos.x, e.pos.z);
  const open = [0, 1, 2, 3].filter(d => grid.edge(cell, d) !== WALL);
  if (open.length < 3 || !open.some(d => !e.wet(grid.neighbor(cell, d)))) return;
  let best;
  for (const d of open) {
    const side = grid.neighbor(cell, d);
    if (!e.wet(side) || grid.edge(cell, d) !== OPEN || side === (e.level.layout.exitFace >> 2)) continue;
    if (side !== from && !openNeighbor(grid, from, side)) continue;
    // 옆 수로 중앙으로 후퇴하지 않고, 입수한 쪽 가장자리에서 대기한다.
    const x = grid.centerX(side) - DX[d] * 1.3;
    const z = grid.centerZ(side) - DY[d] * 1.3;
    const gap = grid.distance(x, z, pos.x, pos.z);
    const distance = grid.distance(x, z, e.pos.x, e.pos.z);
    if (gap < 2.7 || distance > 3.4 || gap > grid.distance(e.pos.x, e.pos.z, pos.x, pos.z)) continue;
    if (e.level.hitsCollider(x, z, .32) || !grid.lineOfSight(e.pos.x, e.pos.z, x, z)) continue;
    if (!best || distance < best.distance) best = { x, z, distance };
  }
  return best;
}

function openNeighbor(grid, from, to) {
  return [0, 1, 2, 3].some(d => grid.edge(from, d) === OPEN && grid.neighbor(from, d) === to);
}
