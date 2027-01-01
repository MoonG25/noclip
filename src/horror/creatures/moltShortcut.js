import { DX, DY, WALL } from '../../world/grid.js';
import { clear } from './navigation.js';

// 탈피한 뒤 직접 본 모퉁이만 기억한다. 같은 쪽에서 다시 들어오는
// 경우에는 이전에 꺾었던 방향을, 처음 보는 길에서는 현재 보폭을 따른다.
export class MoltShortcut {
  constructor() {
    this.turns = new Map();
    this.time = this.cooldown = 0;
    this.sample = this.route = this.corner = null;
  }

  follow(e, level, pos, dt) {
    this.time += dt;
    const { grid } = level;
    const prev = this.sample;
    if (!e.los) {
      this.sample = null;
      return this.cancel(e);
    }

    const cell = grid.cellAt(pos.x, pos.z);
    const sample = this.sample = { cell, x: pos.x, z: pos.z, from: -1, dir: -1, steady: 0 };
    if (!prev) return;
    const dx = pos.x - prev.x, dz = pos.z - prev.z;
    const distance = Math.hypot(dx, dz);
    if (distance > 5.3 * dt) return this.cancel(e);
    if (prev.cell === cell) sample.from = prev.from;
    else {
      const dir = direction(grid.centerX(cell) - grid.centerX(prev.cell), grid.centerZ(cell) - grid.centerZ(prev.cell));
      if (grid.neighbor(prev.cell, dir) !== cell || grid.edge(prev.cell, dir) === WALL) return this.cancel(e);
      sample.from = prev.cell;
      if (prev.from >= 0) {
        const key = prev.from * grid.size + prev.cell;
        if (grid.col(prev.from) !== grid.col(cell) && grid.row(prev.from) !== grid.row(cell))
          this.turns.set(key, { dir, until: this.time + 14 });
        else this.turns.delete(key);
      }
    }
    if (distance < 1.2 * dt) return this.cancel(e);
    const dir = sample.dir = direction(dx, dz);
    sample.steady = dir === prev.dir ? prev.steady + dt : dt;
    if (this.route) {
      const r = this.route;
      // 예상한 칸에 들어가는 순간 옛 길로 꺾지 않는다. 반대로 돌거나
      // 다른 통로로 빠진 경우에만 방금 고른 옆길을 즉시 버린다.
      const onCourse = cell === r.cell ? dir === r.incoming || dir === r.dir : cell === r.next && dir === r.dir;
      if (this.time >= r.until || e.dist < 3.5 || !onCourse || level.fixtures.isLit(cell) ||
          Math.hypot(r.x - e.pos.x, r.z - e.pos.z) < .3) return this.cancel(e);
      return r;
    }
    if (this.time < this.cooldown || sample.steady < .2 - 1e-6 || e.dist < 5.5 || e.dist > 12 ||
        level.fixtures.isLit(cell)) return;
    const memory = this.turns.get(sample.from * grid.size + cell);
    const repeated = memory && memory.until > this.time;
    const nextDir = repeated ? memory.dir : dir;
    // 직진 예측은 옆으로 달려가며 실제로 다음 통로에 접근할 때만 한다.
    const remaining = grid.S / 2 - (pos.x - grid.centerX(cell)) * DX[dir] - (pos.z - grid.centerZ(cell)) * DY[dir];
    if (!repeated && (remaining > distance / dt * .55 ||
        Math.abs((pos.x - e.pos.x) * DY[dir] - (pos.z - e.pos.z) * DX[dir]) < e.dist * .6)) return;
    this.cooldown = this.time + .2;
    const point = sidePassage(level, e.pos, cell, nextDir);
    if (!point) return;
    this.cooldown = this.time + 3;
    e.path.length = 0;
    e.bypass = null;
    this.route = { ...point, cell, next: grid.neighbor(cell, nextDir), incoming: dir, dir: nextDir, until: this.time + 1.45 };
    return this.route;
  }

  cancel(e) {
    if (!this.route) return;
    this.route = e.bypass = null;
    e.repath = 0;
  }
}

function direction(dx, dz) {
  return Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 0 : 1) : (dz > 0 ? 2 : 3);
}

// 플레이어가 있는 칸을 거치지 않고, 다음 칸까지 같은 거리 이내로
// 닿는 옆길만 허용한다. 실제 목표는 그 길에 있는 첫 번째 모퉁이다.
function sidePassage(level, pos, cell, dir) {
  const { grid, layout } = level;
  if (grid.edge(cell, dir) === WALL) return;
  const from = grid.cellAt(pos.x, pos.z), to = grid.neighbor(cell, dir);
  if (from === to || grid.edge(to, dir) === WALL || level.fixtures.isLit(from)) return;
  const normal = grid.findPath(from, cell, null, []);
  if (normal.length < 2 || normal.length > 4) return;
  const path = grid.findPath(from, to, i => i !== cell, []);
  if (path.length < 2 || path.length > normal.length + 1) return;
  if (path.some(i => i === (layout.exitFace >> 2) || level.fixtures.isLit(i) ||
      level.items.some(o => o.type === 'breaker' && o.cell === i))) return;
  for (const i of [path.at(-2), path.at(-1)]) {
    if (i === to || normal.includes(i)) continue;
    const point = level.center(...level.xy(i));
    if (clear(level, pos, point, .28)) return point;
  }
}

// 같은 거리의 길이 두 개라면 불이 켜진 모퉁이 대신 어두운 쪽을 택한다.
// 격자상으로 붙어 있어도 문틀이나 장비가 막고 있으면 원래 경로를 보존한다.
export function preferDarkBend(e, level, x, y) {
  const [bend, next] = e.path;
  if (!next || !level.isLit(...bend)) return;
  const dx = next[0] - x, dy = next[1] - y;
  if (Math.abs(dx) !== 1 || Math.abs(dy) !== 1) return;
  const alt = bend[0] === x ? [next[0], y] : [x, next[1]];
  if (level.isLit(...alt)) return;
  const point = level.center(...alt);
  if (clear(level, e.pos, point, .3) && clear(level, point, level.center(...next), .3)) {
    e.path[0] = alt;
    e.bypass = null;
  }
}

// 좁은 복도에서는 원래 추격 경로를 따른다. 모퉁이 양쪽이 실제로
// 트여 있을 때만 중앙보다 조금 안쪽을 돈다. 벽 너머의 좌표는 쓰지 않는다.
export function roundCorner(e, level) {
  const [bend, after] = e.path;
  const old = e.shortcut.corner;
  e.shortcut.corner = null;
  if (!after || e.dist < 3.5 || level.isLit(...bend) || level.isLit(...after)) return;
  if (old?.bend === bend) {
    if (Math.hypot(old.x - e.pos.x, old.z - e.pos.z) < .32) {
      e.path.shift();
      return;
    }
    e.shortcut.corner = old;
    return old;
  }
  const middle = level.center(...bend), next = level.center(...after);
  const dx = after[0] - bend[0], dz = after[1] - bend[1];
  const x = e.pos.x - middle.x, z = e.pos.z - middle.z;
  if (Math.abs(dx * x + dz * z) > 1.3 || Math.abs(dx * z - dz * x) < .5) return;
  const point = { x: middle.x + .8 * dx, z: middle.z + .8 * dz, bend };
  if (clear(level, e.pos, point, .3) && clear(level, point, next, .3)) {
    e.shortcut.corner = point;
    return point;
  }
}
