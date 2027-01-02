import { openCenter } from '../horror/creatures/navigation.js';
import { WALL } from '../world/grid.js';
import { nextPassage } from './pursuit.js';

// 첫 등장 전 한 번만 배치한다. 튜토리얼 시작 칸에서는 원래 배치를 유지한다.
// 꺾인 통로 너머, 다음 목표로 이어지는 길에서 합류할 수 있는 지점을 찾는다.
export function openingCorner(e, player) {
  const { level } = e, { grid: g, layout, items, theme } = level;
  const at = g.cellAt(player.pos.x, player.pos.z);
  if (e.learning && at === layout.spawn) return;
  const goals = items.filter(o => !o.taken && o.type === theme.goal.item)
    .map(o => g.cellAt(o.x, o.z));
  const exit = layout.exitFace >> 2;
  const dist = g.distances(at);
  const toward = goals.sort((a,b) => dist[a] - dist[b])[0] ?? exit;
  const ahead = g.distances(toward);
  const pass = e.passable(level);
  // 허물은 켜진 등 너머의 합류 지점에서도 기다릴 수 있다.
  // 실제 이동은 해당 지점에 연결된 어두운 칸으로만 제한한다.
  let best, cost = Infinity;
  for (let i = 0; i < g.size; i++) {
    if (dist[i] < 3 || dist[i] > 8 || i === exit || goals.includes(i) || (pass && !pass(i))) continue;
    const x = g.centerX(i), z = g.centerZ(i);
    if (Math.hypot(x-player.pos.x, z-player.pos.z) < 12 || level.hitsCollider(x,z,.43) ||
        level.lineOfSight(x,z,player.pos.x,player.pos.z)) continue;
    let links = 0;
    for (let d = 0; d < 4; d++) {
      if (g.edge(i,d) !== WALL && (!pass || pass(g.neighbor(i,d)))) links++;
    }
    if (links < (pass ? 1 : 2)) continue;
    const score = Math.abs(dist[i] - 4) + (ahead[i] + dist[i] - dist[toward]) * 2 - links * .4;
    if (score < cost) {
      best = { x, z };
      cost = score;
    }
  }
  return best;
}

// 멀리서 이어지는 보행은 순찰 구간만 바꾼다. 추격·조사에는 실제 감각 판정을 쓴다.
export class Encounter {
  age = Infinity;
  cooldown = 0;

  tick(e, dt) {
    this.age += dt;
    this.cooldown -= dt;
    if (e.state !== 'wander' || e.fleeing) {
      this.age = Infinity;
      this.route = null;
    }
  }

  step(e, x, z, radius) {
    if (radius < 3 || e.state !== 'wander' || e.fleeing || e.observed || e.listenT > 0 || e.patrol?.rest) return;
    const prev = this.last;
    this.last = { x, z };
    const recent = this.age < 1;
    this.age = 0;
    if (!recent || this.cooldown > 0) return;
    const { level } = e, { grid: g } = level;
    const from = g.cellAt(e.pos.x, e.pos.z), at = g.cellAt(x,z);
    const forward = nextPassage(level, prev, this.last);
    const pass = e.passable(level);
    const walk = g.distances(from, pass);
    const near = g.distances(at);
    let best = -1, cost = Infinity;
    this.cooldown = pass ? 1.6 : 2.5;
    for (let i = 0; i < g.size; i++) {
      if (near[i] < 1 || near[i] > 2 || walk[i] < 1 || i === (level.layout.exitFace >> 2)) continue;
      const point = openCenter(level, level.xy(i));
      if (!point) continue;
      const ahead = forward && i === g.index(...forward);
      const score = walk[i] + near[i] * 2 - (ahead ? 4 : 0) -
        (level.lineOfSight(x,z,point.x,point.z) ? 3 : 0);
      if (score < cost) {
        cost = score;
        best = i;
      }
    }
    if (best < 0) return;
    const path = g.findPath(from, best, pass, []).reverse().map(i => level.xy(i));
    if (!path.length) return;
    // 오래된 발자국 하나만으로 맵 끝까지 질주하지 않는다.
    path.length = Math.min(path.length, 5);
    if (e.path[0]?.[0] !== path[0][0] || e.path[0]?.[1] !== path[0][1]) e.bypass = null;
    e.path = this.route = path;
    if (e.patrol) {
      e.patrol.route = path;
      e.patrol.reason = '합류 ' + g.index(...path.at(-1));
      e.patrol.options = [best];
      e.patrol.rejected = '';
    }
  }
}
