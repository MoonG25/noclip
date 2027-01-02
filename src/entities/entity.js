import { Patrol } from './patrol.js';
import { Encounter, openingCorner } from './encounter.js';
// 엔티티 공통: 경로 이동, 끼임 처리, 소리 듣기, 조사·수색·배회 루틴.
// 조형은 bodies, 행동은 각 엔티티의 _think에서 처리한다.
import * as THREE from 'three';
import { nextWaypoint, openCenter, visible } from '../horror/creatures/navigation.js';

export const WANDER = 'wander';
export const INVESTIGATE = 'investigate';
export const CHASE = 'chase';
export const SEARCH = 'search';

import { angleLerp } from '../core/math.js';
const _head = new THREE.Vector3();

export class Entity {
  constructor(tex, rig) {
    this.tex = tex;
    this.pos = new THREE.Vector3();
    this.lastSeen = new THREE.Vector3();
    this.state = WANDER;
    this.path = [];
    this.active = false;
    this.pending = [];
    this.events = [];
    this.mesh = rig.root;
    Object.assign(this, rig);
    this.mesh.visible = false;
  }

  get chasing() {
    return this.state === CHASE;
  }

  // 지날 수 있는 칸 조건. 기본은 어디든 (특정 칸만 다니는 엔티티가 덮어쓴다)
  passable() {
    return null;
  }

  // 3D 사운드를 붙일 지점
  get audioAnchor() {
    return this.head;
  }

  reset(level, theme = level.theme) {
    this.level = level;
    const c = openCenter(level, level.entityCell) || openCenter(level, level.spawnCell);
    this.bypass = null;
    this.nearCooldown = 0;
    this.closeCall = false;
    this.reaction = 0;
    this.travel = 0;
    this.pos.set(c.x, 0, c.z);
    this.mesh.position.copy(this.pos);
    this.cfg = theme.entity;
    this.patrol = ['hound', 'doll'].includes(this.cfg.kind) ? new Patrol(level) : null;
    this.encounter = this.cfg.approach ? new Encounter() : null;
    this.active = false;
    this.grace = theme.entity.grace;
    this.learning = false;
    this.state = WANDER;
    this.path = [];
    this.pending = [];
    this.repath = 0;
    this.lostT = 0;
    this.searchT = 0;
    this.searchCenter = [0, 0];
    this.investigate = null;
    this.speed = 0;
    this.farT = 0;
    this.stepT = 0;
    this.pauseT = 0;
    this.yaw = 0;
    this.walk = 0;
    this.poseT = 0;
    this.stuckT = 0;
    this.stuckRef = { x: c.x, z: c.z };
    this.dist = 99;
    this.los = false;
    this.mesh.visible = false;
  }

  hide() {
    this.active = false;
    this.mesh.visible = false;
  }

  proximity() {
    if (!this.active) return 0;
    return Math.max(0, 1 - this.dist / 20) * (this.los ? 1 : 0.55);
  }

  syncMesh() {
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.yaw;
  }

  update(dt, world) {
    const { events, pending } = this;
    events.length = 0;
    this._prepare?.(world);
    if (this._sleeping(dt, events, world.player)) return events;
    this._sense(world.player, this.level);
    this.patrol?.tick(dt, this);
    this.encounter?.tick(this, dt);
    this._think(dt, world, events);
    for (const event of pending) events.push(event);
    pending.length = 0;
    return events;
  }

  // 아직 잠들어 있으면 true. 깨어나는 프레임에 'awake' 이벤트
  _sleeping(dt, ev, player) {
    this.nearCooldown -= dt;
    this.reaction -= dt;
    if (this.active) return false;
    this.grace -= dt;
    const { learning } = this;
    if (learning ? this.grace >= -1e-8 : this.grace > 0) return true;
    if (this.encounter && !this.encounter.placed) {
      this.encounter.placed = true;
      const corner = openingCorner(this, player);
      if (corner) {
        this.pos.set(corner.x, 0, corner.z);
        this.stuckRef = corner;
      }
    }
    if (this.pos.distanceTo(player.pos) < (learning ? 11 : 7)) return true;
    this.reaction = 1.55;
    this.active = true;
    this.mesh.visible = true;
    this.syncMesh();
    ev.push('awake');
    return false;
  }

  _sense(player, level) {
    const dx = player.pos.x - this.pos.x;
    const dz = player.pos.z - this.pos.z;
    this.dist = Math.hypot(dx, dz);
    this.los = this.dist < 40 && visible(level, this.pos, player.pos, this.dist);
    return { dx, dz };
  }

  _goInvestigate(x, z, level) {
    const [ex, ey] = level.cellAt(this.pos.x, this.pos.z);
    const [tx, ty] = level.cellAt(x, z);
    this.state = INVESTIGATE;
    this.path = level.findPath(ex, ey, tx, ty, this.passable(level));
    this.searchCenter = [tx, ty];
    this.investigate = { x, z };
    this.pauseT = 0;
  }

  _goSearch(cell, time, pause = 1) {
    this.state = SEARCH;
    this.searchT = time;
    this.searchCenter = cell;
    this.path = [];
    this.pauseT = pause;
  }

  // 들으면 소리 난 곳으로 간다. 들었는지 여부를 돌려준다
  hear(x, z, radius, level = this.level, source) {
    if (!this.active || this.state === CHASE) return false;
    const d = Math.hypot(x - this.pos.x, z - this.pos.z);
    const los = level.lineOfSight(this.pos.x, this.pos.z, x, z);
    if (d > radius * this.cfg.hearing * (los ? 1 : 0.6)) {
      if (source === 'step') this.encounter?.step(this, x, z, radius);
      return false;
    }
    this._goInvestigate(x, z, level);
    return true;
  }

  // 추격 대상이 아닐 때의 조사 → 수색 → 배회 루틴
  _routine(dt, level, player, ex, ey) {
    let target = null;
    let speed = this.cfg.wander;
    if (this.state === INVESTIGATE) {
      speed = this.cfg.investigate ?? this.cfg.wander * 1.7;
      if (!this.path.length) {
        const i = this.investigate;
        if (i && Math.hypot(i.x - this.pos.x, i.z - this.pos.z) > 0.6) target = i;
        else this._goSearch(this.searchCenter, 8, 1.5);
      }
    } else if (this.state === SEARCH) {
      speed = this.cfg.wander * 1.2;
      this.searchT -= dt;
      if (!this.path.length && this.pauseT <= 0) {
        const pick = this.patrol
          ? level.xy(level.grid.randomCellAround(level.grid.index(...this.searchCenter), 0, 2, null, this.patrol.random))
          : level.randomCellAround(...this.searchCenter, 0, 2, this.passable(level));
        const c = this._firstSearch?.(pick) ?? pick;
        this.path = level.findPath(ex, ey, ...c, this.passable(level));
        this.pauseT = (this.patrol?.random ?? Math.random)() * 1.5;
      }
      if (this.searchT <= 0) this.state = WANDER;
    } else if (this.patrol) {
      if (!this.path.length && this.pauseT <= 0 && !this.observed && !(this.listenT > 0)) {
        this.path = this.patrol.next(level, level.grid.index(ex, ey));
        if (!this.path.length) this.pauseT = 1.5;
      }
    } else {
      if (!this.path.length && this.pauseT <= 0) {
        const c = level.randomCellAround(ex, ey, 3, 10, this.passable(level));
        this.path = level.findPath(ex, ey, ...c, this.passable(level));
        if (Math.random() < 0.35) this.pauseT = 1.5 + Math.random() * 3.5;
      }
      if (this.dist > 34) {
        this.farT += dt;
        if (this.farT > 17) {
          this.farT = 0;
          const items = level.items.filter(it => !it.taken && it.type === level.theme.goal.item);
          const dest = items[Math.floor(Math.random() * items.length)] || level.exit;
          const near = level.randomCellAround(...level.cellAt(dest.x, dest.z), 1, 3, this.passable(level));
          this.path = level.findPath(ex, ey, ...near, this.passable(level));
        }
      } else this.farT = 0;
    }
    if (this.state === WANDER && this.path === this.encounter?.route && this.path.length)
      speed = this.cfg.approach;
    return { target, speed };
  }

  // 추격: 가까우면 직진, 아니면 0.5초마다 경로 재계산
  _chaseTarget(dt, level, ex, ey, tgt, direct) {
    if (direct) {
      this.path = [];
      return { x: tgt.x, z: tgt.z };
    }
    this.repath -= dt;
    if (this.repath <= 0 || !this.path.length) {
      const [tx, ty] = level.cellAt(tgt.x, tgt.z);
      this.path = level.findPath(ex, ey, tx, ty, this.passable(level));
      this.repath = 0.5;
      if (!this.path.length) return { x: tgt.x, z: tgt.z };
    }
    return null;
  }

  // 경로 또는 직선 목표로 이동. 움직였으면 true
  _move(dt, level, target, speed, face, canMove = true) {
    if (!target && this.path.length) {
      const c = openCenter(level, this.path[0]);
      if (!c || Math.hypot(c.x - this.pos.x, c.z - this.pos.z) < 0.35) this.path.shift();
      else target = c;
    }
    this.pauseT -= dt;
    this.travel = 0;
    const beforeX = this.pos.x, beforeZ = this.pos.z;
    let moving = false;
    const trying = canMove && target && (this.pauseT <= 0 || this.state === CHASE) && (this.reaction <= 0 || this.fleeing);
    if (trying) {
      target = nextWaypoint(this, level, target, dt);
      this.speed += (speed - this.speed) * Math.min(1, dt * 2.5);
      const tx = target.x - this.pos.x;
      const tz = target.z - this.pos.z;
      const tl = Math.hypot(tx, tz);
      if (tl > 0.01) {
        const step = Math.min(tl, this.speed * dt, 0.22);
        this.pos.x += (tx / tl) * step;
        this.pos.z += (tz / tl) * step;
        this.yaw = angleLerp(this.yaw, Math.atan2(tx, tz), Math.min(1, dt * 6));
      }
      level.collide(this.pos, 0.245);
      if (level.hitsCollider(this.pos.x, this.pos.z, 0.244)) {
        this.pos.x = beforeX;
        this.pos.z = beforeZ;
      }
      this.travel = Math.hypot(this.pos.x - beforeX, this.pos.z - beforeZ);
      moving = this.travel > 0.0001;
    } else {
      this.speed *= Math.max(0, 1 - dt * 5);
      if (canMove && face) this.yaw = angleLerp(this.yaw, Math.atan2(face.x - this.pos.x, face.z - this.pos.z), Math.min(1, dt * 3));
    }

    // 끼임 감지: 막힌 경로만 버리고 위치는 그대로 유지한다
    // 귀를 기울이거나 관찰로 멈춘 시간은 배회 정체에 넣지 않는다.
    if (this.patrol && this.state === WANDER && !trying) {
      this.stuckT = 0;
      this.stuckRef.x = this.pos.x;
      this.stuckRef.z = this.pos.z;
    } else this.stuckT += dt;
    if (this.stuckT > 1.2) {
      if (trying && Math.hypot(this.pos.x - this.stuckRef.x, this.pos.z - this.stuckRef.z) < 0.25) {
        if (this.patrol && this.state === WANDER) this.patrol.blocked();
        this.bypass = null;
        this.path = [];
      }
      this.stuckT = 0;
      this.stuckRef = { x: this.pos.x, z: this.pos.z };
    }
    return moving;
  }

  _footstep(dt, stride, ev) {
    this.stepT += this.travel;
    if (this.stepT > stride) {
      this.stepT = 0;
      ev.push('step');
    }
  }

  // ---------- 점프스케어 ----------
  // 카메라로 덮쳐 온다: 얼굴이 화면을 채울 때까지 다가오며 눈을 맞춘다 (몸 중심이 아니라 머리 기준).
  // 머리의 월드 좌표를 돌려준다
  lunge(dt, camera) {
    const eye = camera.position;
    this.yaw = Math.atan2(eye.x - this.pos.x, eye.z - this.pos.z);
    this.syncMesh();
    this.mesh.rotation.y = this.yaw;
    this.jumpscarePose(camera);
    this.mesh.updateMatrixWorld(true);
    this.head.getWorldPosition(_head);
    const gap = Math.hypot(eye.x-this.pos.x,eye.z-this.pos.z);
    if (Math.hypot(_head.x - eye.x, _head.z - eye.z) > 0.55 && gap > 0.3) {
      this.pos.x += ((eye.x - this.pos.x) / gap) * dt * 3;
      this.pos.z += ((eye.z - this.pos.z) / gap) * dt * 3;
      this.level.collide(this.pos, .24);
      this.syncMesh();
    }
    this.head.lookAt(eye);
    return _head;
  }
}
