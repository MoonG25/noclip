import { DOOR, DX, DY, WALL } from '../world/grid.js';
import { clear } from '../horror/creatures/navigation.js';

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const point = ({ x, z }) => ({ x, z });

// 문 너머에서 마지막으로 보인 위치와 인형 쪽 문설주를 짝짓는다.
// 문 한가운데, 막다른 길, 열쇠나 출구 앞에서는 기다리지 않는다.
function doorCover(level, from, last) {
  const { grid } = level;
  const cell = grid.cellAt(last.x, last.z);
  for (let d = 0; d < 4; d++) {
    if (grid.edge(cell, d) !== DOOR) continue;
    const x = grid.centerX(cell) + DX[d] * grid.S / 2;
    const z = grid.centerZ(cell) + DY[d] * grid.S / 2;
    const depth = (from.x - x) * DX[d] + (from.z - z) * DY[d];
    if (depth < .5 || depth > 7 || Math.hypot(last.x - x, last.z - z) > 3) continue;
    const side = grid.neighbor(cell, d);
    if ([cell, side].includes(level.layout.exitFace >> 2)) continue;
    if (![0, 1, 2, 3].some(i => i !== d && grid.edge(cell, i) !== WALL)) continue;
    const offset = (from.x - x) * DY[d] - (from.z - z) * DX[d];
    const across = (last.x - x) * DY[d] - (last.z - z) * DX[d];
    const back = (x - last.x) * DX[d] + (z - last.z) * DY[d];
    if (Math.abs((offset * back + across * depth) / (depth + back)) > grid.doorHalf) continue;
    const near = across < 0 ? -1 : 1;
    for (const sign of [near, -near]) {
      const spot = { x: x + DX[d] * 1.25 + DY[d] * sign * 1.4,
                     z: z + DY[d] * 1.25 - DX[d] * sign * 1.4 };
      if (level.hitsCollider(spot.x, spot.z, .34) || !clear(level, from, spot)) continue;
      if (level.lineOfSight(spot.x, spot.z, last.x, last.z)) continue;
      if (level.items.some(item => item.type === 'key' && distance(item, spot) < 2)) continue;
      return { door: grid.slot[cell * 4 + d], spot };
    }
  }
}

function ahead(level, start, x, z, speed) {
  let goal = start;
  for (let s = .35; s <= Math.min(level.S, speed); s += .35) {
    const next = { x: start.x + x * s, z: start.z + z * s };
    if (!clear(level, goal, next, .32)) break;
    goal = next;
  }
  return goal;
}

// 추격 한 번 동안만 남는 기억. 시야가 끊긴 동안에는 플레이어 좌표를 받지 않는다.
export class DollPursuit {
  constructor() {
    this.sample = this.heading = this.clue = this.cover = null;
    this.peek = this.route = null;
    this.age = this.lit = this.held = this.grace = 0;
    this.waited = this.listened = this.passed = false;
  }

  see(dt, pos, observed) {
    this.age += dt;
    if (!this.sample || observed) this.route = null;
    this.passed = false;
    this.clue = this.cover = null;
    this.held = observed ? this.held + dt : 0;
    this.lit = this.held >= .2 ? .35 : Math.max(0, this.lit - dt);
    // 실제로 연속해서 본 이동만 쓴다. 멈추거나 반대로 돌면 예측을 즉시 취소한다.
    const prev = this.sample;
    this.sample = point(pos);
    if (!prev) return;
    const d = distance(pos, prev);
    if (d < dt * 1.1 || d > dt * 5.2) {
      this.heading = null;
      return;
    }
    const x = (pos.x - prev.x) / d, z = (pos.z - prev.z) / d;
    const h = this.heading;
    const duration = h && x * h.x + z * h.z > .9 ? h.duration + dt : dt;
    this.heading = { x, z, speed: d / dt, duration };
  }

  // 책상 반대편을 가로지르는 상대의 진행 쪽 통로를 고른다.
  // 막다른 곳이나 가까운 거리에서는 현재 보이는 위치를 우선한다.
  lead(level, from, last) {
    const h = this.heading;
    if (!h || h.duration < .15) return last;
    const d = distance(from, last);
    if (d < 1.5 * level.S || d > 3.5 * level.S) return last;
    const transverse = Math.abs((last.x - from.x) * h.z - (last.z - from.z) * h.x) / d;
    if (transverse < .45) return last;
    // 옆으로 빠지는 동안만, 한 칸 또는 1초 이내에 지나갈 통로를 겨냥한다.
    return ahead(level, last, h.x, h.z, h.speed * Math.min(1, (d - 1.5) / level.theme.entity.chase));
  }

  // 추격 중의 소리는 마지막 단서를 한 번만 정정한다. 새 시각 정보가 우선한다.
  hear(level, from, last, sound, radius, lostT) {
    if (this.listened || this.cover || lostT < .25 || lostT > 3 || radius < 5) return false;
    const range = radius * (level.lineOfSight(from.x, from.z, sound.x, sound.z) ? 1 : .6);
    const gap = distance(last, sound);
    if (distance(from, sound) > range || gap > Math.min(2 * level.S, 5.2 * lostT + .3)) return false;
    this.clue = sound;
    if (gap > 1 && clear(level, last, sound, .32)) {
      this.clue = ahead(level, sound, (sound.x - last.x) / gap, (sound.z - last.z) / gap, gap / lostT);
    }
    this.listened = true;
    return true;
  }

  lost(dt, level, from, last, lostT) {
    this.age += dt;
    this.grace = Math.max(0, this.grace - dt);
    if (this.sample) {
      this.sample = null;
      this.held = 0;
      // 마지막으로 본 방향을 따라 한 칸 이내에서만 더 확인한다.
      const h = this.heading;
      if (h && h.duration >= .15) this.clue = ahead(level, last, h.x, h.z, h.speed);
      this.heading = null;
    }
    // 문틀에서 시야가 한두 프레임 끊기는 현상은 엿보기로 세지 않는다.
    if (lostT >= .2 && this.lit > 0 && !this.waited) {
      this.lit = 0;
      const candidate = doorCover(level, from, last);
      if (candidate) {
        if (candidate.door === this.peek?.door && this.age - this.peek.at <= 9) {
          this.cover = { spot: candidate.spot, hold: 2.2 };
          this.waited = true;
        }
        this.peek = { door: candidate.door, at: this.age };
      }
    }
    if (this.cover) {
      if (distance(from, this.cover.spot) < .15) this.cover.hold -= dt;
      this.grace = .65;
      if (lostT < 3.8 && this.cover.hold > 0) return this.cover.spot;
      this.cover = null;
    }
    if (!this.clue) return last;
    // 문을 지났으면 뒤를 돌아보지 않는다. 뒤늦게 들은 발소리에도 같은 규칙을 쓴다.
    if (distance(from, last) <= 1.2) this.passed = true;
    if (!this.passed && !level.lineOfSight(from.x, from.z, this.clue.x, this.clue.z)) return last;
    return this.clue;
  }
}
