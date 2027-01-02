import { PLAYER_RADIUS } from '../player/player.js';
import { pt, D, along, floorAt, clamp, mix } from './map.js';
// The animation and the contact test use the same local palm targets.
export function strikePoint(age, s) {
  const u = clamp((age - 48) / 5);
  return { x: s * 0.204, y: 1.25, z: 0.51 + 0.493 * u };
}

export const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const face = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const step = (q, r, d) => pt(q.x + d * Math.sin(r), q.z + d * Math.cos(r), q.f);
const here = (p) => pt(p.x, p.z, p.f);
const height = (p) => floorAt(p);
const strideLength = .99;
// Receipts expire in simulation ticks. A projection is never a sighting.
const lifetime = { sight: 240, glass: 240, step: 65, hinge: 1200 };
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
    this.alertAt = -Infinity;
    this.heard = -Infinity;
    this.evidence = null;
    this.intercept = null;
    this.detour = [];
    this.swings = 0;
    this.patrolIndex = 0;
    // 수색의 visit과 분리한다. 보이지 않는 플레이어의 집이나 층은 사용하지 않는다.
    this.round = [
      pt(14, 30), pt(14, 14), pt(30, 14), pt(30, 14, 1),
      pt(14, 14, 1), pt(14, 30, 1), pt(30, 30), this.map.home,
    ];
  }
  go(s) {
    this.state = s;
    this.age = 0;
    this.event(s, this.pos);
  }
  record(source, point, heading = null) {
    this.memory = point;
    this.evidence = { source, point, time: this.now, expires: this.now + lifetime[source], heading };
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
    // Only a footfall gives away the end of a blind route. A ceiling or
    // locked door can turn a 2 m separation into a 30 m detour.
    const range = noise > 0.6 ? 15 : 6;
    if (noise > 0.24 && d < range) {
      const route = m.nav.path(a, p);
      let last = a, distance = 0;
      for (const node of route) {
        distance += Math.hypot(D(last, node), height(last) - height(node));
        last = node;
      }
      if (route.length && distance <= range) return { heard: here(p) };
    }
    return {};
  }
  alert(door) {
    this.alertAt = this.now;
    this.goal = here(door);
    this.record('hinge', this.goal);
    this.intercept = null;
    this.replan = 0;
    this.sample = null;
    this.heard = this.now;
    this.active = true;
    if (!this.pivot && !['덮침', '헛손질', '포획'].includes(this.state)) this.go('추적');
  }
  remember({ seen: b, glass, heard }) {
    const a = this.pos;
    if (!b) {
      if (heard && this.now - this.last > 20) {
        this.goal = heard;
        this.record('step', heard);
        this.intercept = null;
        this.heard = this.now;
        this.replan = 0;
      }
      this.look *= 0.94;
      return;
    }
    this.look = clamp(turn(this.yaw, face(a, b)), -1.26, 1.26);
    this.last = this.now;
    this.glass = glass;
    const prev = this.sample;
    const continuous = prev && this.now - prev.t <= 32 && prev.f === b.f;
    const heading = continuous && D(prev,b)>.001 ? face(prev,b) : null;
    this.record(glass ? 'glass' : 'sight', b, heading);
    if (!continuous) {
      this.intercept = null;
      this.sample = { ...b, t: this.now };
      this.goal = b;
      return;
    }
    if (this.now - prev.t < 8) return;
    const vx = b.x - prev.x, vz = b.z - prev.z;
    this.intercept = null;
    this.sample = { ...b, t: this.now, vx, vz };
    this.goal = b;
    if (b.f !== a.f || b.f >= 2 || vx * (prev.vx || 0) + vz * (prev.vz || 0) < 0.015) return;

    // Two sightings through the arcade. Race along the opposite windows
    // to the shared landing; a reversal behind a pier can fool him.
    const across = (a.x - 22) * (b.x - 22) < 0 && Math.abs(a.x - b.x) >= 12;
    if (glass && across && Math.abs(vz) > Math.abs(vx) && b.z > 16 && b.z < 28) {
      const junction = pt(vz < 0 ? 24 : 20, vz < 0 ? 14 : 30, b.f);
      if (this.map.clear(junction, junction, 0.34)) {
        this.goal = junction;
        this.intercept = { point: junction, time: this.now, expires: this.now+310, heading };
      }
      return;
    }
    // Cut a corner only if the extrapolated path itself is walkable.
    const ahead = step(b, Math.atan2(vx, vz), Math.min(2.6, this.dist * 0.26));
    if (this.dist > 3 && this.map.clear(b, ahead, 0.32)) this.goal = ahead;
  }
  // Pin all three kinds of locomotion to the same footfall sequence.
  advanceStride(distance) {
    const n = Math.floor(this.stride / strideLength);
    this.stride += distance;
    if (Math.floor(this.stride / strideLength) !== n) this.event('발', this.pos);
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
    const travelled = D(q, this.pos);
    this.pos.x = q.x;
    this.pos.z = q.z;
    this.yaw += turn(this.yaw, angle + (sign * Math.PI) / 2) * (reach ? 0.25 : 1);
    this.speed = reach ? 2 : 3.8;
    this.advanceStride(travelled);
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
    this.advanceStride(moved);
    if (moved < 0.002) this.block++;
    else this.block = 0;
    if (D(a, q) < 0.10) this.path.shift();
    if (this.block >= 10) {
      this.path = [];
      this.replan = 0;
      this.block = 0;
    }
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
        this.advanceStride(D(a, old));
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
        this.contactAge = age;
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
  // A missed interception buys the runner a short silence. Check the actual
  // sighting first, then the approach most aligned with the observed motion.
  beginSearch() {
    this.go('수색');
    this.search = this.memory || this.goal;
    this.path = [];
    this.visit = 0;
    this.prevSearch = null;
    this.replan = this.intercept ? 31 : 18;
    this.goal = this.search;
    this.intercept = null;
  }
  investigate() {
    const last = this.search;
    if (this.visit++ === 0 && (last.f !== this.pos.f || D(this.pos,last) > 1.1)) return last;
    const heading = this.now < this.evidence?.expires ? this.evidence.heading : null;
    const direction = heading ?? face(this.pos,last);
    let best = last, score = -Infinity;
    for (const q of this.map.nav.links(last)) {
      const d = D(q,last);
      if (q.f !== last.f || d < 1.8 || d > 7 || (this.prevSearch && D(this.prevSearch,q)<1.25)) continue;
      const alignment = Math.cos(face(last,q)-direction);
      // Look around a corner, then check the other side if time permits.
      const value = alignment * (this.visit > 2 ? -1 : 1) - .18*Math.abs(d-3.5);
      if (value > score) { score = value; best = q; }
    }
    return here(best);
  }
  // On a remote floor check both nearby stairheads before rejoining the
  // regular beat. Select them from the remembered floor only.
  leaveSearch() {
    this.go('순찰');
    this.replan = 0;
    const from = this.search;
    this.detour = [];
    if (from.f < 0) {
      this.detour = this.map.nav.ends.flatMap(row=>[row[0],row.at(-1)])
        .filter(p=>p.f===from.f)
        .sort((a,b)=>D(a,from)-D(b,from))
        .slice(0,2).map(here);
    }
    this.search = this.memory = this.evidence = this.sample = null;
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
      if (!this.goal && this.age < 96) return;
      if (!this.goal) this.goal = this.round[this.patrolIndex++];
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
      const trailing = this.dist < this.prevDist &&
        stride?.f === a.f && this.now - stride.t <= 8 &&
        stride.vx * Math.sin(angle) + stride.vz * Math.cos(angle) > 0.2;
      const escape = [-1, 1].some((s) =>
        this.map.clear(seen, step(seen, angle + (s * Math.PI) / 2, 0.76), 0.29),
      );
      if (
        (trailing ? this.dist < 0.84 :
          this.dist < 1.36 || this.dist > this.prevDist) &&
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
      heard = this.now - this.heard < lifetime.step;
    const closing = this.path.length && (this.now - this.alertAt < lifetime.hinge ||
      this.now < this.intercept?.expires || this.now < this.evidence?.expires);
    if (this.state !== '추적' && (seen || heard)) {
      this.go('추적');
      this.replan = 0;
    }
    if (this.state === '추적' && lost > 90 && !heard && !closing && !this.pursuit()) {
      this.beginSearch();
    }
    if (this.state === '수색' && this.age >= 312) {
      this.leaveSearch();
    }
    if (this.state === '수색' && this.visit === 0 && this.replan > 0) {
      this.speed = Math.max(0,this.speed-.35);
      this.look = clamp(turn(this.yaw,face(a,this.search)), -1.08, 1.08);
      return;
    }
    if (this.state === '수색' && this.age === 152 && !this.path.length) this.replan = 0;
    if (this.state === '순찰' && !this.path.length) this.replan = 0;
    if (this.replan <= 0) {
      if (this.state === '수색') {
        this.goal = this.investigate();
        this.prevSearch = this.goal;
        this.replan = 180;
      } else if (this.state === '순찰') {
        this.goal = this.detour.shift() || this.round[this.patrolIndex++ % this.round.length];
        this.replan = 1200; // 도착이 우선이며 20초는 비정상 경로의 상한이다.
      } else this.replan = seen ? 10 : 72;
      this.path = this.map.nav.path(a, this.goal);
      if (this.path.length > 1 && D(a, this.path[0]) < 0.09) this.path.shift();
    }
    if (this.state === '추적' && this.grip()) return;
    this.move();
    if (!this.path.length) this.yaw += Math.cos(this.now * 0.061) * 0.034;
  }
}
