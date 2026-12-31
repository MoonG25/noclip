import { WALL } from '../world/grid.js';
import { clear, openCenter } from '../horror/creatures/navigation.js';

// 들은 두 구간의 보폭과 간격이 모두 질주에 가까울 때만 한 걸음 앞을 노린다.
export function runningStep(level, prev, step) {
  if (!prev || !step || prev.age < .22 || prev.age > .52) return;
  const dx = step.x - prev.x, dz = step.z - prev.z;
  const d = Math.hypot(dx, dz);
  if (d < 1.35 || d > 2.2 || d / prev.age < 3.7 || d / prev.age > 5.4) return;
  if (!clear(level, prev, step, .28)) return;
  step.stride = { x: dx / d, z: dz / d };
  const h = prev.stride;
  if (!h || dx * h.x + dz * h.z < .9 * d) return;
  const lead = { x: step.x + 1.3 * h.x, z: step.z + 1.3 * h.z };
  if (clear(level, step, lead, .32)) return lead;
}

// 수색할 곳은 실제 소리와 이미 밟은 통로만으로 정한다.
export class HoundTrail {
  constructor() {
    this.previous = null;
    this.time = 0;
    this.recent = [];
    this.sites = [];
    this.watch = null;
    this.protect = 0;
  }

  begin(level, center, heading, ran) {
    const { grid } = level;
    const cell = grid.index(...center);
    const again = this.previous?.cell === cell && this.time - this.previous.time < 16;
    if (!again) this.recent.length = 0;
    this.previous = { cell, time: this.time };
    this.repeat = again;
    this.sites = [];
    this.watch = null;
    this.forward = ran && heading ? grid.index(...heading) : -1;
    this.first = true;
    this.remember(cell);
  }

  // 끊긴 발자국 → 진행 방향의 모퉁이 → 다른 쪽 샛길. 막다른 곳에서는
  // 한 번만 돌아보고 물러난다. 퓨즈나 출구를 수색 지점으로 고르지 않는다.
  sweep(level, pos, heading, depth) {
    const { grid, layout } = level;
    const origin = this.previous.cell;
    const forward = heading ? grid.index(...heading) : this.forward;
    const goals = new Set([layout.spawn, layout.exitFace >> 2]);
    for (const it of level.items) if (it.type === 'fuse') goals.add(grid.cellAt(it.x,it.z));
    const candidates = [];
    for (let d=0;d<4;d++) {
      if (grid.edge(origin,d) === WALL) continue;
      const cell = grid.neighbor(origin,d);
      if (goals.has(cell)) continue;
      const point = openCenter(level,level.xy(cell));
      if (!point) continue;
      const fresh = !this.recent.includes(cell);
      const around = !clear(level,pos,point);
      const score = 4 * (cell === forward) + 2 * fresh + Number(around);
      candidates.push({cell,point,score});
    }
    candidates.sort((a,b)=>b.score-a.score);
    this.sites = candidates.slice(0,depth);
  }

  remember(cell) {
    if (this.recent.at(-1) === cell) return;
    this.recent.push(cell);
    if (this.recent.length > 4) this.recent.shift();
  }

  choose(level, pos, pick) {
    const { grid } = level;
    const from = grid.cellAt(pos.x, pos.z);
    if (this.sites.length) {
      const {cell,point} = this.sites.shift();
      this.watch = point;
      this.first = false;
      this.forward = -1;
      return level.xy(cell);
    }
    const first = this.first;
    this.first = false;
    // 첫 소리에는 원래 수색을 유지한다. 질주가 이어졌거나 같은 자리에서
    // 또 소리가 났다면, 되돌아가는 대신 아직 살피지 않은 옆길을 확인한다.
    if (this.watch && this.time - this.previous.time < 5) {
      return level.cellAt(this.watch.x, this.watch.z);
    }
    if (!this.repeat && this.forward < 0) return;
    if (!first && !this.recent.includes(grid.index(...pick))) return;
    const options = [];
    for (let d = 0; d < 4; d++) {
      if (grid.edge(from, d) === WALL) continue;
      const cell = grid.neighbor(from, d);
      if (cell === (level.layout.exitFace >> 2) || cell === level.layout.spawn) continue;
      const xy = level.xy(cell);
      const goal = openCenter(level, xy);
      if (!goal || !clear(level, pos, goal)) continue;
      if (level.items.some(t => t.type === 'fuse' && Math.hypot(t.x - goal.x, t.z - goal.z) < 2)) continue;
      options.push({ cell, xy, goal });
    }
    if (options.length < 2) return;
    const fresh = options.filter(o => !this.recent.includes(o.cell));
    const next = fresh.find(o => o.cell === this.forward) ??
      fresh.find(o => o.cell === grid.index(...pick)) ?? fresh[0];
    if (!next) return;
    if (first && this.repeat) this.watch = next.goal;
    return next.xy;
  }
}
