import { RNG } from '../core/rng.js';
import { DOOR, WALL } from '../world/grid.js';
import { openCenter } from '../horror/creatures/navigation.js';

const tuning = { history: 3, houndRange: 6, dollRange: 12, choices: 5, rest: 14 };
const dirs = [0, 1, 2, 3];

// 고정된 지도만 사용한다. 수집 순서, 남은 아이템, 플레이어 좌표는 받지 않는다.
function survey(level) {
  const { grid: g, layout, theme } = level;
  const marks = level.items.filter(o => o.type === theme.goal.item).map(o => g.cellAt(o.x, o.z));
  marks.push(layout.exitFace >> 2);
  const fields = [layout.spawn ?? 0, ...marks].map(i => g.distances(i));
  const safe = i => fields.every(d => d[i] >= 2);
  const links = Array.from({ length: g.size }, (_, i) => dirs.filter(d => g.edge(i, d) !== WALL));
  const sites = [];
  for (let i = 0; i < g.size; i++) {
    const ways = links[i];
    if (ways.length < 2 || !safe(i) || !openCenter(level, level.xy(i))) continue;
    const exits = ways.filter(d => {
      const next = g.neighbor(i, d);
      return links[next].length >= 2 && safe(next) && openCenter(level, level.xy(next));
    });
    if (!exits.length) continue;
    // 여러 입구를 잇는 최단 통로와 한 칸 옆 샛길. 모든 목표를 똑같이 취급한다.
    let traffic = 0;
    for (let a = 0; a < marks.length; a++) {
      for (let b = a; b < marks.length; b++) {
        const extra = fields[a][i] + fields[b + 1][i] - fields[a][marks[b]];
        if (extra <= 2) traffic += extra === 0 ? 1 : .35;
      }
    }
    const door = ways.some(d => g.edge(i, d) === DOOR);
    const straight = ways.some(d => ways.includes(d ^ 1));
    const score = traffic * 2 + ways.length + Number(straight) + (door && theme.entity.kind === 'doll' ? 2 : 0);
    sites.push({ cell: i, exits, score, fields: fields.map(d => d[i]) });
  }
  return sites;
}

export class Patrol {
  constructor(level) {
    this.sites = survey(level);
    this.history = [];
    this.turn = 0;
    this.leave = false;
    this.goals = level.items.filter(o => o.type === level.theme.goal.item);
    const order = this.goals.map((_, i) => i + 1);
    this.order = [0, ...new RNG(level.seed ^ 991).shuffle(order)];
    this.rest = this.failures = 0;
    this.reason = '대기';
    this.rng = new RNG(level.seed ^ 0x476a);
    this.pose = new RNG(level.seed ^ 0x313);
    this.random = () => this.rng.next();
    this.listening = new RNG(level.seed ^ 0xe35);
  }

  tick(dt, e) {
    this.rest = Math.max(0, this.rest - dt);
    if (e.chasing) this.rest = tuning.rest;
    if (e.state !== 'wander') this.route = null;
    if (e.state === 'search') this.leave = true;
  }

  blocked() {
    this.route = null;
    if (++this.failures >= 2) {
      this.failures = 0;
      this.rest = tuning.rest;
    }
  }

  crossing(path) {
    return this.route === path && path.length > 0 && path.length <= 2;
  }

  next(level, from) {
    if (this.route?.length === 0) this.failures = 0;
    const g = level.grid, dist = g.distances(from);
    const recent = this.history.flatMap(h => h.cells);
    const list = [];
    let repeated = 0, noExit = 0;
    const hound = level.theme.entity.kind === 'hound';
    const remaining = hound ? this.order.slice(1).filter(i => !this.goals[i - 1].taken) : [];
    let toward = this.order[this.turn % this.order.length];
    if (hound && this.turn % 2 && remaining.length) {
      const byDistance = i => dist[g.cellAt(this.goals[i - 1].x, this.goals[i - 1].z)];
      remaining.sort((a, b) => byDistance(a) - byDistance(b));
      toward = remaining.find(i => i !== this.lastTurn || byDistance(i) > 9) ?? toward;
    }
    const last = this.history.at(-1);
    const limit = hound ? tuning.houndRange : tuning.dollRange;
    const offset = toward === 0 ? 9 : hound ? 4 : 5;
    for (const site of this.sites) {
      const { cell, score, fields } = site;
      const steps = dist[cell];
      if (steps < 2 || steps > limit) continue;
      if (recent.includes(cell)) {
        repeated++;
        continue;
      }
      // 교차로에 서지 않고 한 칸 더 걷는다.
      const exits = site.exits.filter(d => dist[g.neighbor(cell, d)] > steps && d !== last?.dir);
      if (!exits.length) {
        noExit++;
        continue;
      }
      // 단서가 끝난 뒤 첫 구간은 한적한 쪽으로 빠지고, 다시 공용 통로로 돌아온다.
      const weight = this.leave
        ? steps - score * .6
        : score * (hound ? 1.5 : .65) - .35 * Math.abs(steps - 7) - 2 * Math.abs(fields[toward] - offset);
      list.push({ cell, exits, weight, fields });
    }
    list.sort((a, b) => b.weight - a.weight);
    const best = list.slice(0, tuning.choices);
    this.rejected = '최근 방문 ' + repeated + ' / 진행 방향 없음 ' + noExit;
    this.options = best.map(s => s.cell);
    if (best.length >= 2 && !this.rest) {
      const site = best[Math.floor(this.random() ** 2 * best.length)];
      const path = g.findPath(from, site.cell, null, []);
      if (path.length) {
        const dir = this.rng.pick(site.exits);
        path.unshift(g.neighbor(site.cell, dir));
        if (site.fields[toward] < (toward ? 9 : 14) || toward === this.lastTurn) this.turn++;
        this.lastTurn = toward;
        this.history.push({ cells: path.slice(0, 3), dir });
        if (this.history.length > tuning.history) this.history.shift();
        this.reason = (this.leave ? '이탈 ' : '통과 ') + site.cell;
        this.leave = false;
        this.route = path.reverse().map(i => level.xy(i));
        return this.route;
      }
    }
    this.reason = this.rest ? '회복' : '후보 부족';
    this.route = null;
    const fallback = this.sites.filter(s => dist[s.cell] >= 3 && dist[s.cell] <= 10);
    const pick = this.rng.pick(fallback)?.cell ?? g.randomCellAround(from, 3, 10, null, this.random);
    return g.findPath(from, pick, null, []).reverse().map(i => level.xy(i));
  }
}
