// 엔티티 공통: 감각, 경로 이동, 끼임 처리, 조사·수색·배회 루틴, 덮치기.
// 종류별 클래스는 body(모형)를 만들고 _think / _animate / pounce 를 구현한다.
// 매 프레임 불리므로 배열과 객체를 새로 만들지 않고 돌려쓴다.
import * as THREE from 'three';
import { angleLerp, approach, clamp01, jitter } from '../core/math.js';

export const WANDER = 'wander';
const INVESTIGATE = 'investigate';
const CHASE = 'chase';
export const SEARCH = 'search';

const RADIUS = 0.28;
const SIGHT = 40; // 이보다 멀면 시야를 따지지 않는다 (m)
const MUFFLED = 0.6; // 벽 너머의 소리는 이만큼만 들린다
const FAR = 34; // 이보다 먼 곳에서 오래 헤매면 플레이어 근처로 옮겨온다
const FAR_PATIENCE = 35;

const _head = new THREE.Vector3();
const _waypoint = { x: 0, z: 0 };

export class Entity {
  // body: { root, head, ... }  stride: 발소리 간격 { walk, chase } (m)
  constructor(body, { stride, reach = 0.95 }) {
    this.body = body;
    this.mesh = body.root;
    this.mesh.visible = false;
    this.stride = stride;
    this.reach = reach;
    this.pos = new THREE.Vector3();
    this.lastSeen = new THREE.Vector3();
    this.path = []; // 지나갈 칸. 마지막 원소가 다음 칸이다
    this.events = []; // 이번 프레임에 일어난 일
    this.pending = []; // hear() 처럼 update 밖에서 일어난 일. 다음 update 가 끝날 때 내보낸다
    this.pass = null; // 지날 수 있는 칸의 조건. 기본은 어디든
    this.active = false;
  }

  // 깨어날 때 화면에 띄우는 말
  get awakeMessage() {
    return '';
  }

  get chasing() {
    return this.state === CHASE;
  }

  reset(level) {
    const { grid, theme, layout } = level;
    this.level = level;
    this.cfg = theme.entity;
    this.cell = layout.entityCell;
    this.pos.set(grid.centerX(this.cell), 0, grid.centerZ(this.cell));
    this.yaw = 0;
    this.syncMesh();
    this.hide();
    this.grace = this.cfg.grace; // 깨어나기까지 남은 시간
    this.state = WANDER;
    this.path.length = 0;
    this.pending.length = 0;
    this.target = null; // 곧장 다가갈 지점. 없으면 path 를 따른다
    this.source = null; // 조사하러 가는 소리의 위치
    this.searchCell = this.cell;
    this.pace = 0; // 내고 싶은 속도
    this.speed = 0; // 지금 속도
    this.dist = 99;
    this.los = false;
    this.repathT = 0;
    this.lostT = 0;
    this.searchT = 0;
    this.farT = 0;
    this.pauseT = 0;
    this.stepDist = 0;
    this.stuckT = 0;
    this.stuckX = this.pos.x;
    this.stuckZ = this.pos.z;
    this.walk = 0; // 걸음 동작의 위상
  }

  hide() {
    this.active = false;
    this.mesh.visible = false;
  }

  syncMesh() {
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.yaw;
  }

  // 0~1. 가까울수록, 눈앞에 있을수록 크다. 화면 떨림과 심장 소리의 세기가 된다
  proximity() {
    return this.active ? clamp01(1 - this.dist / 20) * (this.los ? 1 : 0.55) : 0;
  }

  // world: { player, time, camera, glitch }. 일어난 일의 목록을 돌려준다
  update(dt, world) {
    const { events, pending } = this;
    events.length = 0;
    if (!this.active && !this._wake(dt)) return events;
    this.cell = this.level.grid.cellAt(this.pos.x, this.pos.z);
    this._sense(world.player);
    this.target = null;
    this.pace = this.cfg.wander;
    this._think(dt, world);
    const moving = this._travel(dt, world);
    if (moving) this._footstep(dt);
    if (this._touches(dt)) events.push('caught');
    this._animate(dt, world, moving);
    for (const e of pending) events.push(e);
    pending.length = 0;
    return events;
  }

  _wake(dt) {
    this.grace -= dt;
    if (this.grace > 0) return false;
    this.active = true;
    this.mesh.visible = true;
    this.syncMesh();
    this.events.push('awake');
    return true;
  }

  // ---------- 감각 ----------
  _sense({ pos }) {
    this.dist = Math.hypot(pos.x - this.pos.x, pos.z - this.pos.z);
    this.los = this.dist < SIGHT && this._canSee(pos.x, pos.z);
  }

  _canSee(x, z) {
    return this.level.grid.lineOfSight(this.pos.x, this.pos.z, x, z);
  }

  // 들으면 소리 난 곳으로 간다. radius: 귀 밝은 정도가 1일 때 들리는 거리
  hear(x, z, radius) {
    if (!this.active || this.chasing) return;
    if (this._distanceTo(x, z) <= this._earshot(x, z, radius)) this._goInvestigate(x, z);
  }

  _earshot(x, z, radius) {
    return radius * this.cfg.hearing * (this._canSee(x, z) ? 1 : MUFFLED);
  }

  _distanceTo(x, z) {
    return Math.hypot(x - this.pos.x, z - this.pos.z);
  }

  // 벽 너머로는 잡지 못한다
  _touches() {
    return this.dist < this.reach && this.los;
  }

  // ---------- 상태 전환 ----------
  _goInvestigate(x, z) {
    this.state = INVESTIGATE;
    this.source = { x, z };
    this.searchCell = this.level.grid.cellAt(x, z);
    this._routeTo(this.searchCell);
    this.pauseT = 0;
  }

  _goSearch(cell, seconds, pause = 1) {
    this.state = SEARCH;
    this.searchT = seconds;
    this.searchCell = cell;
    this.path.length = 0;
    this.pauseT = pause;
  }

  _goChase(events = this.events) {
    if (!this.chasing) events.push('chase');
    this.state = CHASE;
    this.path.length = 0;
    this.repathT = 0;
  }

  // 눈으로 쫓는 엔티티: 보이면 그 자리를 기억하고 추격을 시작한다
  _spot(sees, { pos }) {
    if (!sees) return;
    this.lastSeen.copy(pos);
    this.lostT = 0;
    if (!this.chasing) this._goChase();
  }

  // 놓친 지 patience 초가 지나면 마지막으로 본 곳을 뒤지기 시작한다. 추격을 포기했으면 true
  _givesUp(dt, sees, patience) {
    this.pace = this.cfg.chase;
    if (sees) return false;
    this.lostT += dt;
    if (this.lostT <= patience) return false;
    this._goSearch(this.level.grid.cellAt(this.lastSeen.x, this.lastSeen.z), 10);
    return true;
  }

  // ---------- 갈 곳 정하기 ----------
  _routeTo(cell) {
    this.level.grid.findPath(this.cell, cell, this.pass, this.path);
  }

  _routeAround(cell, minD, maxD) {
    this._routeTo(this.level.grid.randomCellAround(cell, minD, maxD, this.pass));
  }

  // 추격 대상이 아닐 때의 조사 → 수색 → 배회
  _routine(dt, player) {
    const idle = !this.path.length;
    if (this.state === INVESTIGATE) {
      this.pace = this.cfg.investigate ?? this.cfg.wander * 1.7;
      if (!idle) return;
      if (this._distanceTo(this.source.x, this.source.z) > 0.6) this.target = this.source;
      else this._goSearch(this.searchCell, 8, 1.5);
    } else if (this.state === SEARCH) {
      this.pace = this.cfg.wander * 1.2;
      this.searchT -= dt;
      if (idle && this.pauseT <= 0) {
        this._routeAround(this.searchCell, 0, 2);
        this.pauseT = Math.random() * 1.5;
      }
      if (this.searchT <= 0) this.state = WANDER;
    } else {
      if (idle && this.pauseT <= 0) {
        this._routeAround(this.cell, 3, 10);
        if (Math.random() < 0.35) this.pauseT = 1.5 + Math.random() * 3.5;
      }
      this.farT = this.dist > FAR ? this.farT + dt : 0;
      if (this.farT > FAR_PATIENCE) {
        this.farT = 0;
        this._teleportNear(player);
      }
    }
  }

  // 플레이어 근처의 보이지 않는 칸으로 옮긴다
  _teleportNear({ pos }) {
    const { grid } = this.level;
    const from = grid.cellAt(pos.x, pos.z);
    for (let i = 0; i < 12; i++) {
      const cell = grid.randomCellAround(from, 5, 8, this.pass);
      const x = grid.centerX(cell);
      const z = grid.centerZ(cell);
      if (grid.lineOfSight(x, z, pos.x, pos.z)) continue;
      this.pos.set(x, 0, z);
      this.path.length = 0;
      this.syncMesh();
      return;
    }
  }

  // 추격: 곧장 갈 수 있으면 직진, 아니면 0.5초마다 경로를 다시 찾는다
  _pursue(dt, goal, direct) {
    this.pace = this.cfg.chase;
    if (!direct) {
      this.repathT -= dt;
      if (this.repathT > 0 && this.path.length) return;
      this.repathT = 0.5;
      this._routeTo(this.level.grid.cellAt(goal.x, goal.z));
      if (this.path.length) return;
    }
    this.path.length = 0;
    this.target = goal;
  }

  // ---------- 이동 ----------
  // 움직였으면 true. 종류에 따라 덮어쓴다 (보고 있으면 멈춘다, 불빛 앞에서 멈춘다)
  _travel(dt) {
    return this._move(dt, null);
  }

  // face: 멈춰 있을 때 돌아볼 곳, frozen: 꼼짝하지 못하는가
  _move(dt, face, frozen = false) {
    const goal = this.target || this._nextWaypoint();
    this.pauseT -= dt;
    let moving = false;
    if (goal && !frozen && (this.pauseT <= 0 || this.chasing)) {
      this.speed = approach(this.speed, this.pace, dt, 2.5);
      const dx = goal.x - this.pos.x;
      const dz = goal.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.01) {
        const step = Math.min(d, this.speed * dt);
        this.pos.x += (dx / d) * step;
        this.pos.z += (dz / d) * step;
        this._turn(dt, dx, dz, 6);
        moving = true;
      }
      this.level.colliders.resolve(this.pos, RADIUS, true);
    } else {
      this.speed *= Math.max(0, 1 - dt * 5);
      if (face && !frozen) this._turn(dt, face.x - this.pos.x, face.z - this.pos.z, 3);
    }
    this._unstick(dt, moving);
    return moving;
  }

  _turn(dt, dx, dz, rate) {
    this.yaw = angleLerp(this.yaw, Math.atan2(dx, dz), Math.min(1, dt * rate));
  }

  // 다음 칸의 중심. 거의 다 왔으면 그 칸을 지우고 이번 프레임은 쉰다
  _nextWaypoint() {
    const { path } = this;
    if (!path.length) return null;
    const { grid } = this.level;
    const next = path[path.length - 1];
    _waypoint.x = grid.centerX(next);
    _waypoint.z = grid.centerZ(next);
    if (this._distanceTo(_waypoint.x, _waypoint.z) >= 0.35) return _waypoint;
    path.pop();
    return null;
  }

  // 1.2초 동안 거의 못 움직였으면 칸 중앙 쪽으로 빼낸다
  _unstick(dt, moving) {
    this.stuckT += dt;
    if (this.stuckT <= 1.2) return;
    this.stuckT = 0;
    if (moving && this._distanceTo(this.stuckX, this.stuckZ) < 0.25) {
      const { grid } = this.level;
      const cell = grid.cellAt(this.pos.x, this.pos.z);
      this.pos.x += (grid.centerX(cell) - this.pos.x) * 0.5;
      this.pos.z += (grid.centerZ(cell) - this.pos.z) * 0.5;
      this.path.length = 0;
    }
    this.stuckX = this.pos.x;
    this.stuckZ = this.pos.z;
  }

  _footstep(dt) {
    this.stepDist += this.speed * dt;
    if (this.stepDist <= (this.chasing ? this.stride.chase : this.stride.walk)) return;
    this.stepDist = 0;
    this.events.push('step');
  }

  // 가끔 고개가 갑자기 꺾이는 각도
  _twitch(chance, amount) {
    return Math.random() < chance ? jitter(amount) : 0;
  }

  // ---------- 점프스케어 ----------
  // 카메라로 덮쳐 온다: 얼굴이 화면을 채울 때까지 다가오며 눈을 맞춘다 (몸 중심이 아니라 머리 기준).
  // 머리의 월드 좌표를 돌려준다
  lunge(dt, camera) {
    const eye = camera.position;
    this.yaw = Math.atan2(eye.x - this.pos.x, eye.z - this.pos.z);
    this.syncMesh();
    this.pounce();
    this.mesh.updateMatrixWorld(true);
    this.body.head.getWorldPosition(_head);
    const gap = this._distanceTo(eye.x, eye.z);
    if (Math.hypot(_head.x - eye.x, _head.z - eye.z) > 0.55 && gap > 0.3) {
      this.pos.x += ((eye.x - this.pos.x) / gap) * dt * 3;
      this.pos.z += ((eye.z - this.pos.z) / gap) * dt * 3;
      this.syncMesh();
    }
    this.body.head.lookAt(eye);
    return _head;
  }
}
