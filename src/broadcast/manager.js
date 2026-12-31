import { Vector3 } from 'three';
import { timing, ticks } from './link.js';
import { distance } from './plan.js';
import { makeActor } from './model.js';

export class Tracker {
  constructor() {
    this.pos = new Vector3();
  }
  start(plan) {
    this.plan = plan;
    this.pos.set(plan.home.x, 0, plan.home.z);
    this.state = '대기';
    this.pull = this.timer = this.contact = this.phase = this.raised = this.clench = 0;
    this.yaw = Math.atan2(12 - this.pos.x, 42 - this.pos.z);
    this.route = [];
    this.next = null;
    this.target = null;
    this.lastAt = -Infinity;
    this.active = false;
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
      attack: Math.max(this.pull, Math.min(1, this.contact / ticks(timing.warning))),
    };
  }
  go(state, t = 0) {
    this.state = state;
    this.timer = ticks(t);
  }
  walk(to) {
    this.route = this.plan.managerPath(this.pos, to);
    this.next = to;
  }
  // 플레이어 좌표는 이 함수에 전달하지 않는다. 새 단서가 없을 때는 확인 지점만 순회한다.
  update(now, frame, sound) {
    if (frame) {
      this.target = { x: frame.p.x, z: frame.p.z };
      this.lastAt = now;
      if (['대기', '복귀'].includes(this.state)) {
        this.go('수신호', timing.cue);
        this.active = true;
        sound('click', this.pos);
      } else if (['확인', '수색'].includes(this.state) && distance(this.target, this.pos) > 0.16) {
        this.go('이동');
        this.walk(this.target);
      }
    }
    this.pull = Math.max(0, this.pull - 1 / ticks(0.58));
    this.timer--;
    if (this.state === '대기') return;
    if (this.state === '수신호') {
      const f = 1 - this.timer / ticks(timing.cue);
      this.raised = Math.min(1, f * 2.8);
      this.clench = Math.max(0, Math.min(1, (f - 0.45) * 2.3));
      this.yaw = Math.atan2(this.target.x - this.pos.x, this.target.z - this.pos.z);
      if (this.timer === ticks(timing.cue * 0.55)) sound('glove', this.pos);
      if (this.timer <= 0) {
        this.go('이동');
        this.walk(this.target);
      }
      return;
    }
    this.raised = Math.max(0, this.raised - 0.045);
    if (this.state !== '복귀' && now - this.lastAt > ticks(timing.expiry)) this.returnHome();
    if (this.state === '확인') {
      this.yaw += Math.sin(this.timer * 0.07) * 0.022;
      if (this.timer <= 0 && now - this.lastAt > ticks(0.6)) {
        const options = [
          [1.7, 0.6],
          [-1.7, 0.6],
          [0, -1.6],
        ];
        const spot = options
          .map(([x, z]) => ({ x: this.pos.x + x, z: this.pos.z + z }))
          .find((p) => p.z > 5.5 && p.z < 41 && this.plan.clear(this.pos, p, 0.28));
        if (!spot) return this.returnHome();
        this.go('수색', 2.4);
        this.walk(spot);
      }
      return;
    }
    if (this.state === '수색' && this.timer <= 0) this.returnHome();
    if (this.state === '이동' && distance(this.target, this.next) > 0.08) this.walk(this.target);
    const q = this.route[0];
    if (q) {
      const d = distance(q, this.pos),
        step = Math.min(d, (this.state === '이동' ? 3.42 : this.state === '수색' ? 1.1 : 2.25) / timing.hz);
      if (d > 0) {
        this.yaw = Math.atan2(q.x - this.pos.x, q.z - this.pos.z);
        this.pos.x += ((q.x - this.pos.x) * step) / d;
        this.pos.z += ((q.z - this.pos.z) * step) / d;
        const old = this.phase;
        this.phase += step * 3.6;
        if (Math.floor(old / Math.PI) !== Math.floor(this.phase / Math.PI)) sound('shoe', this.pos);
      }
      if (d <= step) this.route.shift();
    } else if (this.state === '이동') this.go('확인', 1.35);
    else if (this.state === '복귀') {
      this.active = false;
      this.go('대기');
    } else this.yaw += 0.018;
  }
  returnHome() {
    this.go('복귀');
    this.walk(this.plan.home);
    this.target = null;
  }
  touch(p, safe, sound) {
    this.dist = distance(this.pos, p);
    this.los = this.dist < 1.05 && this.plan.clear(this.pos, p);
    if (safe || !this.los || this.state === '수신호') {
      this.contact = 0;
      return false;
    }
    if (!this.contact) sound('warning', this.pos);
    return ++this.contact >= ticks(timing.warning);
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
