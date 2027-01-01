import { PLAYER_RADIUS } from '../player/player.js';
import { pt, D, along, floorAt, zone, clamp, mix } from './map.js';
// The animation and the contact test use the same local palm targets.
export function strikePoint(age, s) {
  const u = clamp((age - 48) / 5);
  return { x: s * 0.204, y: 1.25, z: 0.51 + 0.493 * u };
}
const tau = Math.PI * 2;
export const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const face = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const step = (q, r, d) => pt(q.x + d * Math.sin(r), q.z + d * Math.cos(r), q.f);
const here = (p) => pt(p.x, p.z, p.f);
const height = (p) => floorAt(p);
const listenPoints = {
  '내 거실': [12, 29],
  '옆집 거실': [17.3, 29],
  부엌: [5.2, 30],
  세탁실: [21.7, 18],
  주방: [14, 11],
  응접실: [14, 6],
  현관: [24, 8],
  베란다: [7, 18],
  '계단 홀': [14.7, 27],
  '위층 복도': [15, 18, 1],
  서재: [10, 19, 1],
  침실: [20, 18, 1],
};
export class Resident {
  constructor(map, event = () => {}) {
    this.map = map;
    this.pos = here(map.home);
    this.yaw = -1.08;
    this.event = event;
    this.cfg = { kind: 'resident' };
    this.state = '창가';
    this.age = this.now = this.speed = this.stride = 0;
    this.active = false;
    this.dist = Infinity;
    this.last = -999;
    this.palmAt = -999;
    this.cool = 0;
    this.replan = 0;
    this.path = [];
    this.look = 0;
    this.block = 0;
    this.table = 0;
    this.swings = 0;
    this.patrolIndex = 0;
    // 수색의 visit과 분리한다. 보이지 않는 플레이어의 집이나 층은 사용하지 않는다.
    this.round = [
      pt(11.8, 36), pt(14.7, 27), pt(18.5, 16.3, 1),
      pt(14.7, 19, 1), this.map.home, pt(17.3, 29),
    ];
  }
  go(s) {
    this.state = s;
    this.age = 0;
    this.event(s, this.pos);
  }
  perceive(p, crouch, noise) {
    this.prevDist = this.los ? this.dist : Infinity;
    const a = this.pos,
      m = this.map,
      d = (this.dist = Math.hypot(D(p, a), height(p) - height(a)));
    const offset = turn(this.yaw, face(a, p));
    const sight =
      d < 19 &&
      (d < 2.5 || Math.abs(offset) < 1.71 || this.state === '창가') &&
      [1.59, 1.31, 0.99].some((y) => m.ray(along(a, 1.84), along(p, y - 0.87 * crouch), true));
    this.los = sight;
    if (sight) {
      const clear = m.ray(along(a, 1.38), along(p, 1.3 - crouch * 0.48));
      return { seen: here(p), glass: !clear };
    }
    if (noise > 0.24 && d < (noise > 0.6 ? 11 : 5)) {
      const target = p.f >= 2 ? [p.f === 2 ? 14.7 : 18.5, p.f === 2 ? 26.65 : 8.45] : listenPoints[zone(p)];
      if (target) {
        const q = pt(...target);
        if (q.f === a.f || d < 6) return { heard: q };
      }
    }
    return {};
  }
  remember({ seen: b, glass, heard }) {
    const a = this.pos;
    if (!b) {
      if (heard && this.now - this.last > 40 && !(this.now - this.infer < 100 && this.now - this.last < 90)) {
        this.goal = heard;
        this.heard = this.now;
        this.replan = 0;
      }
      this.look *= 0.94;
      return;
    }
    this.look = clamp(turn(this.yaw, face(a, b)), -1.26, 1.26);
    this.last = this.now;
    this.memory = b;
    this.glass = glass;
    if (glass) this.windowAt = this.now;
    const prev = this.sample;
    if (!prev || this.now - prev.t > 32) {
      this.sample = { ...b, t: this.now };
      this.goal = b;
      return;
    }
    if (this.now - prev.t < 8) return;
    const vx = b.x - prev.x,
      vz = b.z - prev.z;
    // 계단에서 속도를 바꾸거나 달리다 숨을 고르는 상대에게는 보폭을 예측하지 않는다.
    const pace = Math.hypot(vx, vz) * 60 / (this.now - prev.t);
    if (pace > 3.5) this.sprintAt = this.now;
    const consistent = vx * (prev.vx || 0) + vz * (prev.vz || 0) > 0.015;
    this.sample = { ...b, t: this.now, vx, vz };
    this.goal = b;
    if (!consistent) return;
    // Two separate window sightings with a northbound heading suggest the shared landing.
    if (!a.f && !b.f && b.x < 14 && a.x > 15.4 && b.z > 27.8 && b.z < 42 && vz < -0.12) {
      const stair = pt(14.7, 24, 2),
        kitchen = pt(5, 27);
      const routeCost = (dest) => {
        const route = this.map.nav.path(a, dest);
        if (!route.length) return Infinity;
        let from = a,
          cost = 0,
          yaw = this.yaw;
        for (const n of route) {
          const dir = face(from, n);
          cost += D(n, from) + 0.38 * Math.abs(turn(yaw, dir));
          yaw = dir;
          from = n;
        }
        return cost;
      };
      if (b.x > 9.4 && routeCost(stair) < routeCost(kitchen)) {
        this.goal = stair;
        this.infer = this.now;
        this.commitTarget = stair;
      } else this.goal = kitchen;
    } else if (
      !a.f &&
      !b.f &&
      b.x < 15.5 &&
      b.x > 10 &&
      b.z < 29.5 &&
      b.z > 26 &&
      vz < -0.1 &&
      this.now - this.infer < 100
    ) {
      this.goal = this.commitTarget;
    } else if (!a.f && !b.f && a.x > 19.9 && b.x < 19.9 && b.z < 26 && b.z > 16 && vz < -0.18 && glass) {
      this.goal = pt(21.5, 16.8);
    } else if (a.f === b.f && !b.f && b.z > 30 && b.z < 36 && b.x < 14 && b.x > 8) {
      const angle = face(pt(10, 33.5), b);
      const delta = this.arc == null ? 0 : turn(this.arc, angle);
      this.arc = angle;
      if (Math.abs(delta) < 0.8) this.table += delta;
      if (Math.abs(this.table) > tau * 1.15) {
        const q = step(pt(10, 33.5), angle + Math.sign(this.table) * 1.9, 2.03);
        if (this.map.clear(q, q, 0.33)) {
          this.goal = q;
          this.tableAt = this.now;
        }
      }
    } else this.table = 0;
  }
  // A constrained arc about an actual post. The hand cannot change sides during a turn.
  grip() {
    const p = this.pos;
    if (p.f >= 2 || this.now - this.palmAt < 180 || this.speed < 2.1 || this.path.length < 2) return false;
    const b = this.path[0],
      out = this.path[1];
    for (const post of this.map.posts) {
      if (post.f !== p.f || D(b, post) > 0.88 || D(p, post) > 1.56 || D(p, post) < 0.75) continue;
      const start = face(post, p),
        end = face(post, out);
      const arc = turn(start, end);
      if (Math.abs(arc) < 0.92) continue;
      const sign = Math.sign(arc),
        delta = sign * Math.min(2.08, Math.abs(arc));
      const safe = (t) => step(post, start + delta * t, 0.74);
      if (!this.map.clear(p, safe(0), 0.285) || (!this.map.clear(safe(1), out, 0.28) && out.f === p.f))
        continue;
      let blocked = false;
      for (let i = 0; i <= 20; i++) {
        const q = safe(i / 20);
        if (!this.map.clear(q, q, 0.29)) blocked = true;
      }
      if (blocked) continue;
      this.pivot = { post, start, delta, sign, origin: here(p), goal: this.goal };
      this.go('손뻗기');
      this.palmAt = this.now;
      return true;
    }
    return false;
  }
  swing() {
    const { post, start, delta, sign, origin, goal } = this.pivot;
    const reach = this.state === '손뻗기',
      u = clamp(this.age / (reach ? 18 : 27));
    const angle = start + (reach ? 0 : delta * u);
    const q = step(post, angle, reach ? mix(D(origin, post), 0.74, u) : 0.74);
    this.stride += D(q, this.pos);
    this.pos.x = q.x;
    this.pos.z = q.z;
    this.yaw += turn(this.yaw, angle + (sign * Math.PI) / 2) * (reach ? 0.25 : 1);
    this.speed = reach ? 2 : 3.8;
    if (u >= 1) {
      if (reach) {
        this.go('난간');
        this.swings++;
      } else {
        this.pivot = null;
        this.go('추적');
        this.speed = 4.6;
        this.path = this.map.nav.path(this.pos, goal);
        this.replan = goal.f >= 2 ? 52 : 20;
        this.cool = 8;
      }
    }
  }
  pursuit() {
    return this.now - this.palmAt < 68 && this.path.length > 0;
  }
  move() {
    const a = this.pos,
      q = this.path[0];
    if (!q) {
      this.speed *= 0.85;
      return;
    }
    const d = D(q, a),
      yaw = face(a, q),
      delta = turn(this.yaw, yaw);
    this.yaw += clamp(delta, -0.145, 0.145);
    const max =
      this.state === '수색'
        ? 1.45
        : this.state === '순찰'
          ? 1.76
          : Math.abs(delta) > 0.53
            ? 2.2
            : a.f > 1
              ? 4
              : this.now % 220 < 104
                ? 5.52
                : 4.88;
    this.speed = clamp(max, this.speed - 0.35, this.speed + 0.28);
    const r = Math.min(d, this.speed / 60),
      old = here(a);
    const m = step(a, yaw, r);
    a.x = m.x;
    a.z = m.z;
    this.map.resolve(a, 0.285);
    const moved = D(old, a);
    this.stride += moved;
    if (moved < 0.002) this.block++;
    else this.block = 0;
    if (d <= r + 0.001) this.path.shift();
    if (this.block >= 10) {
      this.path = [];
      this.replan = 0;
      this.block = 0;
    }
    if (Math.floor(this.stride / 0.99) !== Math.floor((this.stride - moved) / 0.99)) this.event('발', a);
  }
  attack(p) {
    const a = this.pos,
      age = this.age;
    if (age < 48) return;
    if (age < 63) {
      const old = here(a),
        q = step(a, this.yaw, 0.213);
      if (age >= 52 && this.map.clear(a, q, 0.286)) {
        a.x = q.x;
        a.z = q.z;
        this.stride += D(a, old);
      }
      if (a.f !== p.f || !this.map.clear(a, p, 0.023)) return false;
      for (const side of [-1, 1]) {
        const v = strikePoint(age, side);
        const world = (x, z) => step(step(a, this.yaw, z), this.yaw + Math.PI / 2, x);
        const hand = world(v.x, v.z),
          shoulder = world(side * 0.24, 0.16);
        const contact = along(hand, v.y);
        if (D(hand, p) > PLAYER_RADIUS + 0.069) continue;
        if (!this.map.ray(along(shoulder, 1.52), contact) || !this.map.ray(contact, along(p, 1.1))) continue;
        this.go('포획');
        return true;
      }
    } else {
      this.go('헛손질');
      this.cool = 68;
    }
    return false;
  }
  // Separate the two moving capsules at the landing without a forced camera turn.
  separate(p) {
    const a = this.pos,
      d = D(a, p);
    if (d >= 0.583 || d < 0.0001 || a.f !== p.f || a.f >= 2 || !this.map.clear(a, p, 0.018)) return;
    const q = step(a, face(a, p), 0.583);
    p.x = q.x;
    p.z = q.z;
    this.map.resolve(p, PLAYER_RADIUS);
  }
  update(p, crouch, noise) {
    this.now++;
    this.age++;
    this.replan--;
    this.cool--;
    const observation = this.perceive(p, crouch, noise);
    this.remember(observation);
    const a = this.pos;
    if (!this.active) {
      if (!this.goal) return;
      this.active = true;
      this.go('발견');
    }
    if (this.state === '발견') {
      if (this.age < 42) return;
      this.go('추적');
    }
    if (this.pivot) {
      this.swing();
      return;
    }
    if (this.state === '포획') return true;
    if (this.state === '덮침') return this.attack(p);
    if (this.state === '헛손질') {
      if (this.age < 54) return;
      this.go('추적');
      this.replan = 0;
    }
    const seen = observation.seen;
    if (
      seen &&
      !this.glass &&
      a.f === seen.f &&
      a.f < 2 &&
      this.dist < 2.29 &&
      this.cool <= 0 &&
      this.map.clear(a, seen, 0.035)
    ) {
      const angle = face(a, seen);
      // 연속으로 본 뒷모습이 멀어지는 중이라면 손이 닿을 거리까지 더 따라간다.
      // 덮침을 시작한 뒤에는 기존처럼 방향을 고정한다.
      const stride = this.sample;
      const trailing = this.now - (this.sprintAt ?? -Infinity) > 300 &&
        stride?.f === a.f && this.now - stride.t <= 8 &&
        stride.vx * Math.sin(angle) + stride.vz * Math.cos(angle) > 0.2;
      const escape = [-1, 1].some((s) =>
        this.map.clear(seen, step(seen, angle + (s * Math.PI) / 2, 0.76), 0.29),
      );
      if (
        (trailing ? this.dist < 0.84 :
          this.dist < 1.36 || this.dist > this.prevDist || (a.z < 29 && a.z > 26)) &&
        escape &&
        Math.abs(turn(this.yaw, angle)) < 1.35
      ) {
        this.yaw = angle;
        this.speed = 0;
        this.go('덮침');
        return;
      }
    }
    const lost = this.now - this.last,
      heard = this.now - this.heard < 65;
    if (this.state !== '추적' && (seen || heard)) {
      this.go('추적');
      this.replan = 0;
    }
    if (this.state === '추적' && lost > 90 && !heard && !this.pursuit()) {
      this.go('수색');
      this.replan = 0;
      this.search = this.memory || this.goal;
      this.visit = 0;
      this.prevSearch = null;
    }
    if (this.state === '수색' && this.age >= 312) {
      this.go('순찰');
      this.replan = 0;
    }
    if (this.state === '수색' && this.age === 152) this.replan = 0;
    if (this.state === '순찰' && !this.path.length) this.replan = 0;
    if (this.replan <= 0) {
      if (this.state === '수색') {
        const near = this.map.nav
          .links(this.search)
          .filter((n) => D(n, this.search) > 1.8 && D(n, this.search) < 7);
        const candidates = near.filter((n) => !this.prevSearch || D(this.prevSearch, n) > 1.25);
        this.goal = candidates[(this.map.posts.length + this.visit++ * 5) % candidates.length] || this.search;
        this.prevSearch = this.goal;
        this.replan = 180;
      } else if (this.state === '순찰') {
        this.goal = this.round[this.patrolIndex++ % this.round.length];
        this.replan = 1200; // 도착이 우선이며 20초는 비정상 경로의 상한이다.
      } else this.replan = 8;
      this.path = this.map.nav.path(a, this.goal);
      if (this.path.length > 1 && D(a, this.path[0]) < 0.09) this.path.shift();
    }
    if (this.state === '추적' && this.grip()) return;
    this.move();
    if (!this.path.length) this.yaw += Math.cos(this.now * 0.061) * 0.034;
  }
}
