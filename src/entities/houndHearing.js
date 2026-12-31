import { openCenter, clear } from '../horror/creatures/navigation.js';

// 희미한 발자국은 한 묶음으로만 들린다. 위치는 첫 발이 난 방까지만 기억한다.
// 소리를 내지 않은 동안에는 단서를 갱신하거나 현재 위치로 보정하지 않는다.
export class HoundHearing {
  constructor() {
    this.count = 0;
    this.echo = null;
    this.cooldown = 0;
    this.relay = null;
    this.probe = 0;
    this.scrape = 0;
  }

  update(dt, level, have) {
    this.cooldown -= dt;
    this.scrape -= dt;
    if (this.echo && (this.echo.age += dt) > 0.84) this.echo = null;
    if (have > this.count) {
      this.count = have;
      // 두 번째 퓨즈부터 남은 회로, 마지막에는 풀리는 비상구 잠금장치가 울린다.
      const source = level.exit?.unlocked
        ? level.exit
        : level.items.find((o) => o.type === 'fuse' && !o.taken);
      if (have >= 2 && source) this.relay = { source, delay: 1.25 };
    }
    if (this.relay && (this.relay.delay -= dt) <= 0) {
      const { source } = this.relay;
      this.relay = null;
      return source;
    }
  }

  forget() {
    this.echo = null;
    this.probe = 0;
  }

  faint(level, pos, x, z, radius, distance, los) {
    if (this.count < 2 || this.cooldown > 0 || radius > 12) return;
    const quiet = radius < 3;
    const door = level.exit?.unlocked && Math.hypot(x - level.exit.x, z - level.exit.z) < 12;
    const limit = Math.min(
      21,
      radius * 1.3 + (quiet ? 1.6 : 3) + this.count * (quiet ? 0.95 : 1.75) + (door ? 3 : 0),
    );
    if (distance > limit * (los ? 1 : 0.74)) return;
    const { grid } = level;
    const cell = grid.cellAt(x, z);
    if (!los) {
      const path = grid.findPath(grid.cellAt(pos.x, pos.z), cell, null, []);
      if (!path.length || path.length * level.S > limit + level.S) return;
    }
    const echo = this.echo;
    if (
      !echo ||
      echo.age < 0.23 ||
      Math.hypot(x - echo.x, z - echo.z) > 1.65 ||
      !level.lineOfSight(echo.x, echo.z, x, z)
    ) {
      this.echo = { cell, x, z, age: 0, beats: 1 };
      return;
    }
    Object.assign(echo, { x, z, age: 0 });
    if (++echo.beats < (quiet ? 4 : 3) - Number(door)) return;
    this.echo = null;
    this.cooldown = 6;
    return openCenter(level, level.xy(echo.cell));
  }
}

// 전기음 한 번에 최대 여덟 칸만 훑는다. 마지막 세 칸은 비워 둔다.
export function relayPassage(level, pos, source) {
  const { grid } = level;
  const route = grid.findPath(grid.cellAt(pos.x, pos.z), grid.cellAt(source.x, source.z), null, []);
  if (route.length < 5 || route.length > 19) return;
  const cell = route[Math.max(3, route.length - 8)];
  if (cell === level.layout.spawn || cell === level.layout.exitFace >> 2) return;
  return openCenter(level, level.xy(cell));
}

// 세 번 연속 달린 뒤 모퉁이에 다가갈 때, 원음보다 가까운 옆 통로가 있으면
// 그쪽으로 잘라 들어간다. 직진할 수 있으면 최대 반 보만 더 내다본다.
export function intercept(level, pos, foot, heading, lead) {
  if (!heading || !lead) return;
  const { grid } = level;
  const from = grid.cellAt(pos.x, pos.z),
    to = grid.index(...heading);
  if (to === level.layout.exitFace >> 2 || to === level.layout.spawn || to === from) return;
  const dist = grid.distances(from);
  const remaining = dist[grid.cellAt(foot.x, foot.z)];
  if (remaining >= 2 && remaining <= 5 && dist[to] > 0 && dist[to] < remaining) {
    const point = openCenter(level, heading);
    if (point && Math.hypot(point.x - foot.x, point.z - foot.z) <= 5) return point;
  }
  const point = { x: lead.x + 0.74 * foot.stride.x, z: lead.z + 0.74 * foot.stride.z };
  if (clear(level, lead, point, 0.32) && clear(level, pos, point)) return point;
}
