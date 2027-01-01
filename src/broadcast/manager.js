import { Vector3 } from 'three';
import { timing, ticks, delay } from './link.js';
import { distance } from './plan.js';
import { makeActor } from './model.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const at = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });

// 공개된 세트의 주 동선 위에서 과거 움직임을 투영한다. 가지의 선택을 틀릴 수 있다.
export function forecast(plan, p, velocity, sprintSeen = false) {
  const row = plan.spine;
  const pace = Math.hypot(velocity.x, velocity.z);
  if (pace < 0.9) return p;
  let best = Infinity,
    segment = 0,
    origin;
  for (let i = 1; i < row.length; i++) {
    const a = row[i - 1],
      b = row[i],
      dx = b.x - a.x,
      dz = b.z - a.z;
    const q = at(a, b, clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz), 0, 1));
    // 코너의 같은 점이라도 방금 지나온 방향에 가까운 구간을 택한다.
    const alignment = Math.abs(dx * velocity.x + dz * velocity.z) / (pace * distance(a, b));
    const d = distance(p, q) + (1 - alignment) * 2;
    if (d < best) {
      best = d;
      origin = q;
      segment = i;
    }
  }
  const a = row[segment - 1],
    b = row[segment];
  const speed = ((b.x - a.x) * velocity.x + (b.z - a.z) * velocity.z) / distance(a, b);
  if (Math.abs(speed) < 0.9) return p;
  const sign = Math.sign(speed);
  let i = sign > 0 ? segment : segment - 1;
  // 전력 질주와 숨 고르기가 교차한다. 속도 변화 하나로 예측점이 15m씩 튀지 않게 한다.
  const travel = sprintSeen && pace > 2 ? 3.9 + (pace - 3.9) * 0.5 : pace;
  let remaining = Math.min(32, travel * timing.delay + 0.8);
  while (row[i]) {
    const d = distance(row[i], origin);
    if (remaining < d) {
      origin = at(origin, row[i], remaining / d);
      break;
    }
    remaining -= d;
    origin = row[i];
    i += sign;
  }
  // 같은 열의 반대편 통로에서 달린 흔적이라면 그쪽으로 먼저 간다.
  const q = { ...origin };
  if (p.z > 7 && p.z < 22 && q.z >= 8 && q.z <= 22 && plan.X(p.x) < 7 && q.x < 22) q.x = plan.X(4.8);
  if (p.z > 7 && p.z < 12 && p.x > 25 && q.z < 6 && q.x < 55) q.z = 9.3;
  if (p.z > 20 && p.z < 29 && p.x > 39 && q.x >= 39 && q.z === 16) q.z = 25;
  if (p.z > 29 && p.z < 34 && p.x > 34 && q.z === 38 && q.x < 56) q.z = 31;
  if (p.z > 46 && p.z < 49.5 && p.x < 66 && q.z === 51.3) q.z = 47.7;
  return plan.colliders.hits(q.x, q.z, 0.38) ? origin : q;
}

export class Tracker {
  constructor() {
    this.pos = new Vector3();
  }
  start(plan) {
    this.plan = plan;
    this.pos.set(plan.home.x, 0, plan.home.z);
    this.state = '대기';
    this.yaw = Math.atan2(12 - this.pos.x, 42 - this.pos.z);
    this.route = [];
    this.samples = [];
    this.checked = null;
    this.lastAt = this.lastSprint = -Infinity;
    this.pending = this.target = this.next = this.strike = null;
    this.timer =
      this.contact =
      this.phase =
      this.raised =
      this.clench =
      this.speed =
      this.cool =
      this.searches =
        0;
    this.active = this.los = false;
    this.dist = Infinity;
  }
  pose() {
    const { x, z } = this.pos;
    return {
      x,
      z,
      yaw: this.yaw,
      phase: this.phase,
      raised: this.raised,
      clench: this.clench,
      state: this.state,
      pace: this.speed,
      attack: this.strike ? clamp((this.contact - this.strike.wait + 6) / 9, 0, 1) : 0,
    };
  }
  go(state, t = 0) {
    this.state = state;
    this.timer = ticks(t);
  }
  walk(goal) {
    const route = this.plan.path(this.pos, goal, 0.255);
    this.next = goal;
    this.route = route;
  }
  observe(now, frame, sound) {
    if (!frame?.seen || frame.tick !== now - delay) return;
    const p = { x: frame.p.x, z: frame.p.z, t: now };
    if (now - this.lastAt > ticks(0.38)) this.samples = [];
    this.lastAt = now;
    const list = this.samples;
    list.push(p);
    while (now - list[0].t > ticks(0.64)) list.shift();
    const elapsed = (now - list[0].t) / timing.hz;
    if (this.active && elapsed < 0.16) return;
    // 한 프레임의 방향 전환으로 이미 지나온 카메라까지 되돌아가지 않는다.
    let sample = p;
    if (elapsed >= 0.16) {
      const velocity = { x: (p.x - list[0].x) / elapsed, z: (p.z - list[0].z) / elapsed };
      if (Math.hypot(velocity.x, velocity.z) > 4) this.lastSprint = now;
      sample = forecast(this.plan, p, velocity, now - this.lastSprint < ticks(4));
    }
    if (!this.target || distance(this.target, sample) < 8 || !this.active) {
      this.target = sample;
      this.pending = null;
    } else if (!this.pending || distance(this.pending, sample) > 7) {
      this.pending = { ...sample, t: now };
    } else if (now - this.pending.t >= ticks(0.33)) {
      this.target = sample;
      this.pending = null;
    }
    this.searches = 0;
    this.checked = null;
    if (!this.active) {
      this.active = true;
      this.route = [];
      this.pending = null;
      this.go('수신호', timing.cue);
      sound('click', this.pos);
    }
  }
  move(q, v, sound) {
    const d = distance(this.pos, q),
      step = Math.min(d, v / timing.hz);
    if (d > 0) {
      this.yaw = Math.atan2(q.x - this.pos.x, q.z - this.pos.z);
      this.pos.x += ((q.x - this.pos.x) * step) / d;
      this.pos.z += ((q.z - this.pos.z) * step) / d;
      const prev = this.phase;
      this.phase += step * (v > 4 ? 2.74 : 3.64);
      if (Math.floor(prev / Math.PI) !== Math.floor(this.phase / Math.PI)) sound('shoe', this.pos);
    }
    return d <= step;
  }
  update(now, frame, sound) {
    this.observe(now, frame, sound);
    if (!this.active || this.strike) return;
    if (this.cool > 0) this.cool--;
    this.timer--;
    if (this.state === '수신호') {
      const f = 1 - this.timer / ticks(timing.cue);
      this.raised = Math.min(1, f * 2.7);
      this.clench = clamp((f - 0.4) * 2, 0, 1);
      this.yaw = Math.atan2(this.target.x - this.pos.x, this.target.z - this.pos.z);
      if (this.timer === 18) sound('glove', this.pos);
      if (this.timer > 0) return;
      this.go('추격');
      this.walk(this.target);
    }
    this.raised = Math.max(0, this.raised - 0.05);
    this.clench = Math.max(0, this.clench - 0.055);
    if (this.state === '헛손질' && this.timer > 0) return;
    const age = now - this.lastAt;
    if (age < ticks(1.8)) {
      if (this.state !== '추격' || (now % 9 === 0 && distance(this.target, this.next) > 0.55)) {
        this.go('추격');
        this.walk(this.target);
      }
    } else if (this.state === '헛손질') this.go('확인', 0.25);
    if (age > ticks(9) && this.state !== '복귀') {
      this.go('복귀');
      this.walk(this.plan.home);
    }
    if (this.route.length) {
      const max =
        this.state === '추격'
          ? distance(this.pos, this.target) > 7
            ? 6.3
            : 5.1
          : this.state === '수색'
            ? 2.8
            : 2.35;
      this.speed = clamp(max, this.speed - 0.38, this.speed + 0.26);
      if (this.move(this.route[0], this.speed, sound)) this.route.shift();
    } else {
      this.speed = 0;
      if (this.state === '복귀') {
        this.active = false;
        this.go('대기');
        return;
      }
      if (this.state !== '확인') {
        this.go('확인', 0.42);
        return;
      }
      this.yaw += Math.sin(0.1 * this.timer) * 0.043;
      if (this.timer <= 0 && age > ticks(0.5)) {
        const n = this.searches++;
        const options =
          n % 2
            ? [
                [-4, 0],
                [0, -3],
                [4, 0],
              ]
            : [
                [4, 0],
                [0, 3],
                [-4, 0],
              ];
        const paths = options
          .map(([x, z]) => ({ x: this.pos.x + x * this.plan.side, z: this.pos.z + z }))
          .filter((b) => this.plan.clear(this.pos, b, 0.27));
        // 송출 단서가 끊긴 뒤, 방금 확인한 구간으로 곧바로 되돌아가지 않는다.
        const q = paths.find(b => !this.checked || distance(b, this.checked) > 1);
        this.checked = { x: this.pos.x, z: this.pos.z };
        if (q) {
          this.go('수색');
          this.walk(q);
        } else {
          this.go('복귀');
          this.walk(this.plan.home);
        }
      }
    }
  }
  // 근접 시에만 실제 상대를 감지한다. 처음 겨눈 방향은 절대 다시 조준하지 않는다.
  touch(p, safe, sound) {
    const a = this.pos;
    this.dist = distance(a, p);
    this.los = this.dist < 2.5 && this.plan.clear(a, p);
    if (safe || !this.active || this.state === '수신호' || this.cool) return false;
    if (!this.strike) {
      if (!this.los) return false;
      const angle = Math.atan2(p.x - a.x, p.z - a.z);
      // 모퉁이에서 이미 손이 닿을 만큼 가까운 경우에만 준비 동작을 늘린다.
      // 거리와 방향을 함께 확정하므로 돌아서도 재조준하거나 시한을 바꾸지 않는다.
      const near = clamp((2.3 - this.dist) / 1.2, 0, 1);
      const wait = ticks(timing.approachWarning + near * (timing.warning - timing.approachWarning));
      this.strike = { x: Math.sin(angle), z: Math.cos(angle), wait };
      this.yaw = angle;
      this.contact = 0;
      this.speed = 0;
      this.route = [];
      this.go('장갑');
      sound('warning', a);
    }
    const u = this.strike;
    const age = this.contact++ - u.wait;
    this.raised = Math.min(1, this.contact / 12);
    this.clench = clamp(age / 10, 0, 1);
    if (age < 0) return false;
    const q = { x: a.x + u.x * 0.165, z: a.z + u.z * 0.165 };
    const blocked = !this.plan.clear(a, q, 0.255);
    if (!blocked) {
      a.x = q.x;
      a.z = q.z;
      this.phase += 0.36;
      this.speed = 6;
    }
    this.dist = distance(a, p);
    if (this.dist <= 1.03 && (p.x - a.x) * u.x + (p.z - a.z) * u.z >= -0.24 && this.plan.clear(a, p))
      return true;
    if (blocked || age >= 20) {
      this.strike = null;
      this.speed = this.contact = 0;
      this.cool = ticks(1.73);
      this.go('헛손질', 0.77);
      sound('miss', a);
    }
    return false;
  }
}

export class CueMan extends Tracker {
  constructor() {
    super();
    this.cfg = { kind: 'cue' };
    this.rig = makeActor(true);
    this.mesh = this.rig.root;
  }
  reset(level) {
    this.start(level.plan);
    this.syncMesh();
  }
  syncMesh() {
    this.rig.apply(this.pose());
  }
}
