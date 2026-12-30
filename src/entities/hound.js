// LEVEL 0 · 하운드
// 깡마른 살색 인간형이 손바닥과 발바닥으로 엎드려 걷는다. 굽은 등, 길게 늘어진 목,
// 얼굴을 덮은 긴 검은 머리카락 아래로 귀까지 찢어진 웃음. 눈이 있어야 할 자리는 비어 있다.
// 앞을 못 보고 소리로만 사냥한다. 가까이서 소리를 들으면 전력 질주보다 빠르게 그 자리로 달려든다.
import * as THREE from 'three';
import { Entity, WANDER, CHASE, SEARCH } from './entity.js';
import { buildHound } from './bodies/hound.js';
import { contactCheck } from '../horror/creatures/navigation.js';
import { listenPose, release } from '../horror/creatures/houndAnatomy.js';

import { ARM_FORE, ARM_UP, HEAD_X, HIPS, LEG_KNEE, LEG_UP } from './bodies/hound.js';
import { wrapAngle as wrap } from '../core/math.js';
const RISE = 1.25; // 일어설 때 몸통을 세우는 각도

export class Hound extends Entity {
  get awakeMessage() {
    return '…어딘가에서 무언가가 장판을 긁으며 기어 다니기 시작했다';
  }

  constructor(materials) {
    const tex = materials.maps;
    super(tex, buildHound(tex));
  }

  setScream(on) {
    this.faceMat.map = on ? this.tex.houndScream : this.tex.houndFace;
  }

  reset(level, theme = level.theme) {
    super.reset(level, theme);
    this.listenT = 0;
    this.listenYaw = 0;
    this.scentT = 0;
    this.fold = 0;
    this.huntTarget = null;
    this.hips.rotation.set(0, 0, 0);
    this.rise = 0;
    this.fringe.visible = true;
    this.faceMat.color.setScalar(1);
    this.openJaw(0);
    this.setScream(false);
  }

  // 멈춰서 소리 난 쪽으로 고개를 돌리고 귀를 기울인다
  _listen(x, z, dur, ev) {
    this.listenT = dur;
    this.listenYaw = Math.max(-1, Math.min(1, wrap(Math.atan2(x - this.pos.x, z - this.pos.z) - this.yaw)));
    ev.push('listen');
  }

  hear(x, z, radius, level = this.level) {
    if (!this.active) return false;
    const d = Math.hypot(x - this.pos.x, z - this.pos.z);
    const los = level.lineOfSight(this.pos.x, this.pos.z, x, z);
    const keen = this.state === SEARCH || this.listenT > 0 ? 1.3 : 1;
    const eff = radius * this.cfg.hearing * (los ? 1 : 0.6) * keen;
    if (d > eff) return false;
    // 가까운 소리거나 이미 뭔가 들은 상태면 곧장 달려든다
    if (d < eff * 0.55 || this.state !== WANDER) {
      if (this.state !== CHASE) {
        this.pending.push('chase');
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

  _think(dt, { level, player, time, camera }, ev) {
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
      if (d < 0.7) {
        // 소리 난 자리에 도착. 멈춰서 귀를 기울인 뒤 주변을 더듬는다
        this._goSearch(level.cellAt(h.x, h.z), 9, 1.4);
        this._listen(h.x + Math.sin(this.yaw), h.z + Math.cos(this.yaw), 2.4, ev);
        ev.push('lost');
      } else {
        const direct = d < 6 && level.lineOfSight(this.pos.x, this.pos.z, h.x, h.z);
        target = this._chaseTarget(dt, level, ex, ey, h, direct);
      }
    } else {
      // 배회하다 가끔 멈춰 귀를 기울인다
      if (this.state === WANDER && this.pauseT <= 0 && Math.random() < dt * 0.12) {
        this.pauseT = 2 + Math.random() * 2;
        this._listen(this.pos.x + Math.sin(this.yaw + 1), this.pos.z + Math.cos(this.yaw + 1), this.pauseT, ev);
      }
      ({ target, speed } = this._routine(dt, level, player, ex, ey));
    }

    const moving = this._move(dt, level, target, speed, null, this.listenT <= 0);
    if (moving) this._footstep(dt, this.state === CHASE ? 1.3 : 0.8, ev);
    // 벽 너머로는 잡지 못한다
    contactCheck(this, level, player, ev, this.listenT <= 0, this.chasing ? 0.9 : 0.66);
    this._animate(dt, time, moving);
  }

  stare(dt, time) {
    this.state = WANDER;
    this.listenT = 9;
    this.rise = 1;
    this._animate(dt, time, false);
  }

  jumpscarePose() {
    release(this);
    this.syncMesh();
    this.setScream(true);
    this.fringe.visible = false;
    this.faceMat.color.setScalar(0.23);
    this.openJaw(0.9);
    this.hair.rotation.set(0.6, 0, 0); // 덮치는 기세에 머리카락이 뒤로 젖혀진다
    // 앞발을 들고 일어서며 두 팔을 뻗는다
    this.hips.rotation.set(-0.8, 0, 0);
    this.hips.position.y = HIPS.y;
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
    this.rise += ((this.listenT > 0 && !hunt ? 1 : 0) - this.rise) * Math.min(1, dt * 2.6);
    const u = this.rise;
    this.hips.position.y = HIPS.y + bob * (1 - u) + 0.042 * u;

    // 머리: 좌우로 천천히 흔들다가, 귀를 기울일 때는 소리 쪽으로 고개를 꺾는다
    let hx = HEAD_X;
    let hy = Math.sin(time * 1.1) * 0.35;
    let hz = 0;
    if (this.listenT > 0) {
      hx = HEAD_X - 0.25;
      hy = this.listenYaw;
      hz = 0.55 + Math.sin(time * 3) * 0.1;
    }
    if (hunt) {
      hx = HEAD_X - 0.3;
      hy = (Math.random() - 0.5) * 0.15;
    }
    // 일어서면 고개를 거의 똑바로 세우고 정면을 본다 (살짝만 기울인다)
    this.head.rotation.set(hx + (RISE + 0.12 - HEAD_X) * u, hy * (1 - u * 0.8), hz * (1 - u * 0.75));
    this.head.rotation.z += Math.sin(time * 23) * (hunt ? 0.075 : 0.012);
    this.hair.rotation.set(0.11 * k + 0.05 * Math.cos(w) * k, 0, Math.sin(time * 1.7) * 0.04 + Math.sin(w) * 0.05 * k);
    this.hair.scale.y = (1 - 0.17 * this.fold - (hunt ? 0.12 : 0)) * (1 - u) + u * 1.1;
    // 일어서거나 사냥할 때 앞머리가 양쪽으로 갈라지며 얼굴이 드러난다
    const reveal = Math.max(u, hunt ? 0.55 : 0);
    this.fringeL.rotation.set(0, -1.15 * reveal, 0);
    this.fringeR.rotation.set(0, 1.15 * reveal, 0);
    listenPose(this, time, u, k, hunt);
  }
}
