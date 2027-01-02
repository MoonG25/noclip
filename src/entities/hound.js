// LEVEL 0 · 하운드
// 핏기 없는 인간형이 손바닥과 발바닥으로 엎드려 걷는다. 굽은 등, 길게 늘어진 목,
// 젖은 머리카락 아래 한쪽은 감겨 있고 반대쪽에는 흰 막이 끼었다.
// 앞을 못 보고 소리로만 사냥한다. 가까이서 소리를 들으면 전력 질주보다 빠르게 그 자리로 달려든다.
import { MathUtils } from 'three';
import { Entity, WANDER, INVESTIGATE, CHASE, SEARCH } from './entity.js';
import { buildHound, HIPS } from './bodies/hound.js';
import { finish } from '../core/steps.js';
import { contactCheck, clear } from '../horror/creatures/navigation.js';
import { listenPose, release } from '../horror/creatures/houndAnatomy.js';

import { wrapAngle as wrap } from '../core/math.js';

import { HoundTrail, runningStep } from './houndTrail.js';
import { HoundHearing, intercept, relayPassage } from './houndHearing.js';
import { nextPassage } from './pursuit.js';

export class Hound extends Entity {
  constructor(materials, body = finish(buildHound(materials.maps))) {
    super(materials.maps, body);
  }

  setScream(on) {
    this.faceMat.map = on ? this.tex.houndScream : this.tex.houndFace;
  }

  reset(level, theme = level.theme) {
    super.reset(level, theme);
    this.listenT = 0;
    this.listenYaw = 0;
    this.ear = this.doubleTake = this.listenAge = this.hairLag = 0;
    this.scentT = 0;
    this.fold = 0;
    this.huntTarget = this.lead = null;
    this.trail = new HoundTrail();
    this.hearing = new HoundHearing();
    this.cutoff = this.relaySource = null;
    this.coil = this.rake = this.launch = 0;
    this.blindT = this.warnT = this.roarT = this.blockedT = this.settleT = 0;
    this.softBeat = null;
    this.foot = this.heading = null;
    this.trailUsed = false;
    this.hips.rotation.set(0, 0, 0);
    this.rise = 0;
    this.fringe.visible = true;
    this.loose.rotation.z = 0;
    this.loose.scale.y = .76;
    this.hips.position.copy(HIPS);
    this.faceMat.color.setScalar(1);
    this.openJaw(0);
    this.setScream(false);
  }

  // 멈춰서 소리 난 쪽으로 고개를 돌리고 귀를 기울인다
  _listen(x, z, dur, ev) {
    this.listenT = dur;
    this.listenAge = 0;
    this.listenYaw = Math.max(-1, Math.min(1, wrap(Math.atan2(x - this.pos.x, z - this.pos.z) - this.yaw)));
    ev.push('listen');
  }

  _goSearch(cell, time, pause) {
    const phase = this.hearing.count;
    const follow = phase >= 2 && (this.foot || this.heading || this.hearing.probe > 0);
    super._goSearch(cell, time + (follow ? 2 * phase : 0), pause);
    this.trail.begin(this.level, cell, this.heading, this.lead);
    if (follow) this.trail.sweep(this.level, this.pos, this.heading, phase - 1);
    this.hearing.forget();
    this.cutoff = null;
    this.launch = 0;
  }

  _firstSearch(pick) {
    const route = this.trail?.choose(this.level, this.pos, pick);
    if (route) {
      this.heading = null;
      this.trailUsed = true;
      return route;
    }
    if (!this.heading || this.trailUsed) return;
    const [x,y] = this.searchCenter, [nx,ny] = this.heading;
    this.heading = null;
    // 이미 가까운 한 칸이나 옆길, 진행 방향을 수색한다면 원래 선택을 유지한다.
    if (Math.abs(pick[0]-x)+Math.abs(pick[1]-y) === 1) return;
    if ((pick[0] !== x || pick[1] !== y) && (pick[0]-x)*(nx-x)+(pick[1]-y)*(ny-y) >= 0) return;
    this.trailUsed = true;
    return [nx,ny];
  }

  // 작은 소리는 방 하나만 확인한다. 도중에 확실한 소리가 나면 즉시 양보한다.
  _probe(point, seconds, ev) {
    this._goInvestigate(point.x, point.z, this.level);
    this.bypass = null;
    this.foot = this.heading = this.lead = this.cutoff = this.trail.watch = null;
    this.hearing.probe = seconds;
    this.hearing.echo = null;
    this._listen(point.x, point.z, 1.25, ev);
  }

  _scratch(ev) {
    if (this.hearing.scrape > 0 || this.dist > 16) return;
    this.hearing.scrape = 8;
    this.rake = .84;
    ev.push('claw');
  }

  hear(x, z, radius, level = this.level, source) {
    if (!this.active) return false;
    const d = Math.hypot(x - this.pos.x, z - this.pos.z);
    const los = level.lineOfSight(this.pos.x, this.pos.z, x, z);
    const keen = this.state === SEARCH || this.listenT > 0 ? 1.3 : 1;
    const eff = radius * this.cfg.hearing * (los ? 1 : 0.6) * keen;
    const quiet = source === 'step' && radius < 3;
    // 방금 지나친 소리에 고개를 꺾는 동안 다음 한 발을 흘려듣는다.
    // 달리기, 되감기, 퓨즈 같은 뚜렷한 소리는 이 틈에도 알아챈다.
    if (source === 'step' && radius < 10 && this.settleT > 0) return false;
    if (quiet && this.blindT > 0) {
      // 긁는 동안 한 발은 허용한다. 가까운 발소리가 두 번 더 같은 박자로
      // 들릴 때만 확신한다. 한 박자 쉬면 이 청취가 끝날 때까지 안전하다.
      const beat = this.softBeat;
      if (d > eff || !beat) return false;
      const interval = this.trail.time - beat.time;
      if (interval < .38 || interval > .82 || Math.hypot(x-beat.x,z-beat.z) > 1.15 ||
          !level.lineOfSight(beat.x,beat.z,x,z)) {
        this.softBeat = null;
        return false;
      }
      if (!beat.repeat) {
        this.softBeat = { x, z, time: this.trail.time, repeat: true };
        return false;
      }
    }
    if (d > eff) {
      if (source === 'step') this.encounter.step(this, x, z, radius);
      if (source !== 'step' || this.chasing || this.trail.time < 8 || this.hearing.count < 2) return false;
      if (this.state !== WANDER && !this.hearing.probe && this.state !== SEARCH) return false;
      const room = this.hearing.faint(level, this.pos, x, z, radius, d, los);
      if (!room) return false;
      this._probe(room, 6, this.pending);
      this._scratch(this.pending);
      return true;
    }
    // 손톱을 세워 한 번 더 듣는 동안 낮은 자세로 지나갈 수 있다.
    if (quiet && !this.chasing && this.hearing.count >= 2 && this.warnT <= 0 && d > .9) {
      this.hearing.echo = null;
      this.warnT = 11;
      this.blindT = 2.65;
      this.softBeat = { x, z, time: this.trail.time, repeat: false };
      this._listen(x, z, this.blindT, this.pending);
      this._scratch(this.pending);
      return true;
    }
    // 회로음만 좇다가 처음 들은 먼 보행음은 위치를 확인하는 데만 쓴다.
    const tentative = this.hearing.probe > 0 && !quiet && source === 'step' && radius < 10;
    this.softBeat = null;
    this.blindT = this.settleT = 0;
    this.hearing.forget();
    const foot = source === 'step' ? {x, z, age: 0} : null;
    this.heading = foot && this.foot && this.foot.age <= .85
      ? nextPassage(level, this.foot, foot) : null;
    this.lead = this.heading ? runningStep(level, this.foot, foot) : null;
    this.cutoff = this.hearing.count >= 2 && this.lead
      ? intercept(level, this.pos, foot, this.heading, this.lead) : null;
    this.foot = foot;
    this.trail.watch = null;
    // 가까운 소리거나 이미 뭔가 들은 상태면 곧장 달려든다
    if (d < eff * 0.55 || (this.state !== WANDER && !tentative)) {
      if (this.state !== CHASE) {
        this.rake = 0;
        const repeat = this.roarT > 0;
        this.pending.push(repeat ? 'reacquire' : 'chase');
        if (!repeat && this.hearing.count >= 2 && d < 14) {
          this.roarT = 6;
          this.launch = .95;
          this.pending.push('brace');
        }
        this.reaction = Math.max(this.reaction, 0.48);
      }
      this.state = CHASE;
      this.huntTarget = { x, z };
      this.repath = 0;
      this.path = [];
      this.pauseT = 0;
      this.listenT = 0;
    } else {
      this._goInvestigate(x, z, level);
      this._listen(x, z, 1.6, this.pending);
    }
    return true;
  }

  _think(dt, { level, player, time, have = 0 }, ev) {
    this.settleT -= dt;
    this.warnT -= dt;
    this.blindT -= dt;
    if (this.blindT <= 0) this.softBeat = null;
    this.roarT -= dt;
    const ear = this.hearing;
    // 잠든 동안 끝난 회로는 재생하지 않는다.
    if (ev.includes('awake')) ear.count = have;
    const source = ear.update(dt, level, have);
    this.rake = Math.max(0, this.rake - dt);
    if (this.launch > .47 && this.launch - dt <= .47 && this.chasing) ev.push('spring');
    this.launch = Math.max(0, this.launch - dt);
    if (source) {
      this.relaySource = source;
      ev.push('relay');
      if (this.state === WANDER && this.trail.time > 8 && this.listenT <= 0) {
        const point = relayPassage(level, this.pos, source);
        if (point) this._probe(point, 15, ev);
      }
    }
    if (ear.probe > 0 && (ear.probe -= dt) <= 0) {
      ear.probe = 0;
      this.state = WANDER;
      this.path = [];
      this.investigate = null;
    }
    const trail = this.trail;
    trail.time += dt;
    trail.protect = Math.max(0, trail.protect - dt);
    if (this.foot) {
      this.foot.age += dt;
      if (this.foot.age > 2.8 && (this.chasing || ear.count >= 2)) {
        this.foot = this.heading = this.lead = this.cutoff = null;
      }
    }
    this.listenT -= dt;
    const [ex, ey] = level.cellAt(this.pos.x, this.pos.z);
    const narrow = level.hitsCollider(this.pos.x, this.pos.z, 0.85);
    this.fold += (Number(narrow) - this.fold) * Math.min(1, dt * 6);
    // 바로 옆의 숨소리에는 고개를 돌리기만 한다. 추적하려면 발소리가 필요하다.
    this.scentT -= dt;
    if (!this.chasing && this.los && this.dist < 2.3 && this.listenT <= 0 && this.scentT <= 0) {
      this._listen(player.pos.x, player.pos.z, 1.85, ev);
      this.scentT = 9;
    }
    let target = null;
    let speed = this.cfg.wander;

    if (this.state === CHASE) {
      speed = this.cfg.chase;
      const h = this.huntTarget;
      const d = Math.hypot(h.x - this.pos.x, h.z - this.pos.z);
      // 보행 한 박자 동안에는 마지막 발자국까지 마저 짚는다. 매 보폭마다
      // 추격을 해제해 반응 유예가 무한히 갱신되는 것을 막는다.
      const fresh = ear.count >= 2 && this.foot && this.foot.age <= .51 &&
        (this.launch > .4 || this.foot.stride);
      if (d < .7 && fresh) {
        this.path = [];
        target = h;
      } else if (d < .7) {
        // 소리 난 자리에 도착. 멈춰서 귀를 기울인 뒤 주변을 더듬는다
        if (ear.count >= 2) this.settleT = .67;
        this._goSearch(level.cellAt(h.x, h.z), 9, 1.4);
        this._listen(h.x + Math.sin(this.yaw), h.z + Math.cos(this.yaw), 2.4, ev);
        ev.push('lost');
      } else {
        const cut = this.lead && this.foot.age < .38 && d > 3.5 && d < 10 &&
          clear(level, this.pos, this.lead);
        const direct = d < 6 && level.lineOfSight(this.pos.x, this.pos.z, h.x, h.z);
        const ahead = this.cutoff && this.foot.age < .54 && d > 3.5 &&
          Math.hypot(this.cutoff.x - this.pos.x, this.cutoff.z - this.pos.z) > .85;
        if (ahead) {
          target = this._chaseTarget(dt, level, ex, ey, this.cutoff, clear(level, this.pos, this.cutoff));
        } else {
          if (this.cutoff) this.repath = 0;
          this.cutoff = null;
          target = this._chaseTarget(dt, level, ex, ey, cut ? this.lead : h, cut || direct);
        }
      }
    } else {
      // 배회하다 가끔 멈춰 귀를 기울인다
      if (this.state === WANDER && this.pauseT <= 0 && this.path !== this.encounter.route &&
          !this.patrol.crossing(this.path) && this.patrol.listening.next() < dt * 0.12) {
        this.pauseT = 2 + this.patrol.listening.next() * 2;
        this._listen(this.pos.x + Math.sin(this.yaw + 1), this.pos.z + Math.cos(this.yaw + 1), this.pauseT, ev);
      }
      if (this.state === SEARCH) {
        trail.remember(level.grid.index(ex, ey));
        const at = trail.watch;
        if (at && this.listenT <= 0 && this.searchT > 1.4 &&
            Math.hypot(at.x - this.pos.x, at.z - this.pos.z) < .5) {
          trail.watch = null;
          const origin = level.center(...this.searchCenter);
          this._listen(origin.x, origin.z, 1.1, ev);
          this._scratch(ev);
          trail.protect = 1.65;
          this.pauseT = 1.1;
        }
      }
      const searching = this.state === SEARCH;
      ({ target, speed } = this._routine(dt, level, player, ex, ey));
      if (!searching && this.state === SEARCH && ear.count >= 2) {
        this._listen(this.pos.x + Math.sin(this.yaw), this.pos.z + Math.cos(this.yaw), 1.5, ev);
        this._scratch(ev);
      }
      if (ear.probe > 0 && !this.los && this.dist < 11 && this.listenT <= 0 && ear.scrape <= 0) {
        this._listen(this.investigate.x, this.investigate.z, 1.3, ev);
        this._scratch(ev);
      }
    }

    if (this.state === WANDER) {
      this.foot = this.heading = this.lead = null;
      this.trailUsed = false;
    }
    if (this.state !== SEARCH) trail.watch = null;
    const moving = this._move(dt, level, target, speed, null, this.listenT <= 0);
    // 도달할 수 없는 음원에 코를 박고 멈추지 않는다. 억지로 밀거나
    // 순간이동하지 않고 마지막으로 밟은 방부터 다시 훑는다.
    const trying = this.chasing || this.state === INVESTIGATE;
    if (!moving && trying && this.listenT <= 0 && this.reaction <= 0 && this.pauseT <= 0) {
      this.blockedT += dt;
      if (this.blockedT > 1.25) {
        if (this.chasing) ev.push('lost');
        this.bypass = null;
        this.blockedT = 0;
        this._goSearch([ex, ey], 6, 1);
        this._listen(this.pos.x + Math.sin(this.yaw), this.pos.z + Math.cos(this.yaw), 1, ev);
      }
    } else this.blockedT = 0;
    if (moving) this._footstep(dt, this.state === CHASE ? 1.3 : 0.8, ev);
    // 벽 너머로는 잡지 못한다
    const takingCover = trail.watch && Math.hypot(this.pos.x - trail.watch.x, this.pos.z - trail.watch.z) < 1.2;
    const ready = !takingCover && this.listenT <= 0 && trail.protect <= 0;
    contactCheck(this, level, player, ev, ready, this.chasing ? 0.9 : 0.66);
    this._animate(dt, time, moving);
  }

  stare(dt, time) {
    this.state = WANDER;
    this.listenT = 9;
    this.listenAge = Math.max(.46, this.listenAge);
    this.rise = this.ear = 1;
    this._animate(dt, time, false);
  }

  jumpscarePose() {
    release(this);
    this.syncMesh();
    this.setScream(true);
    this.fringe.visible = false;
    this.faceMat.color.setScalar(0.23);
    this.openJaw(0.9);
    this.loose.rotation.z=0;
    this.loose.scale.y=1;
    this.hair.scale.set(1,.96,1);
    this.hair.rotation.set(0.6, 0, 0); // 덮치는 기세에 머리카락이 뒤로 젖혀진다
    // 앞발을 들고 일어서며 두 팔을 뻗는다
    this.hips.rotation.set(-0.8, 0, 0);
    this.hips.position.set(0, HIPS.y, HIPS.z);
    for (const a of this.arms) {
      a.sh.rotation.x = -1.3;
      a.el.rotation.x = 0.2;
      a.sh.scale.set(1, 1.03, 1);
    }
  }

  _animate(dt, time, moving) {
    const hunt = this.state === CHASE;
    this.setScream(hunt);
    this.walk += this.travel * (hunt ? 3.48 : 4.4);
    this.ribs.scale.x = 1 + 0.055 * Math.sin(time * (hunt ? 8.6 : 3.4));
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.yaw;
    const k = moving ? Math.min(1, this.speed / 1.2) : 0;
    const w = this.walk;
    // 실제 체중 이동과 양발·손의 접지는 listenPose에서 함께 푼다.
    const bob = -Math.abs(Math.sin(w)) * 0.035 * k;
    const listening = this.listenT > 0 && !hunt;
    this.listenAge = listening ? this.listenAge + dt : 0;
    const { damp, smootherstep } = MathUtils;
    const age = this.listenAge;
    this.ear = damp(this.ear, listening ? 1 : 0, listening ? 28 : 8, dt);
    this.doubleTake = damp(this.doubleTake, listening ? smootherstep(age,.68,.81) : 0, 24, dt);
    this.rise = damp(this.rise, listening ? smootherstep(age,.12,.46) : 0, hunt ? 10 : 6, dt);
    const u = this.rise;
    this.coil = damp(this.coil, hunt && this.launch > 0 ? smootherstep(this.launch, 0, .48) : 0, 16, dt);
    this.hips.position.y = HIPS.y + bob * (1 - u) + .042*u;
    const scan = hunt ? Math.sin(w)*.066 : Math.sin(time*1.1)*.31;
    this.head.rotation.y = MathUtils.lerp(scan, this.listenYaw*.86, this.ear);
    this.hairLag = damp(this.hairLag, this.head.rotation.y, 6, dt);
    this.hair.rotation.set(.12*k+.048*Math.cos(w)*k, (this.hairLag-this.head.rotation.y)*.56,
      .04*Math.sin(time*1.7)+.053*Math.sin(w-.73)*k);
    this.hair.scale.y = (1 - 0.17 * this.fold - (hunt ? 0.12 : 0)) * (1 - u) + u * 1.1;
    // 일어서거나 사냥할 때 앞머리가 양쪽으로 갈라지며 얼굴이 드러난다
    const reveal = Math.max(u, hunt ? .81 : .11);
    this.fringeL.rotation.set(0, -.32 * reveal, 0);
    this.fringeR.rotation.set(0, .66 * reveal, 0);
    listenPose(this, time, u, k, hunt);
  }
}
