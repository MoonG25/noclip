// LEVEL 0 · 하운드
// 손바닥과 발바닥으로 엎드려 걷는다. 앞을 못 보고 소리로만 사냥한다.
// 가까이서 소리를 들으면 전력 질주보다 빠르게 그 자리로 달려든다.
import { approach, clamp, jitter, lerp, wrapAngle } from '../core/math.js';
import { ARM_FORE, ARM_UP, HEAD_X, HIPS_Y, LEG_KNEE, LEG_UP, buildHound } from './bodies/hound.js';
import { Entity, SEARCH, WANDER } from './entity.js';

const RISE = 1.25; // 일어설 때 몸통을 세우는 각도
const POUNCE_RANGE = 0.55; // 들리는 거리 가운데 이만큼 안쪽이면 곧장 달려든다

export class Hound extends Entity {
  constructor(materials) {
    super(buildHound(materials), { stride: { walk: 0.8, chase: 1.3 } });
    this.faces = { calm: materials.textures.get('houndFace'), scream: materials.textures.get('houndScream') };
    this.quarry = { x: 0, z: 0 }; // 달려드는 소리의 위치
  }

  get awakeMessage() {
    return '…어딘가에서 무언가가 장판을 긁으며 기어 다니기 시작했다';
  }

  reset(level) {
    super.reset(level);
    this.listenT = 0; // 귀를 기울이는 남은 시간
    this.listenYaw = 0;
    this.rise = 0; // 뒷다리로 일어선 정도 0~1
    this.body.fringe.visible = true;
    this._scream(false);
  }

  _scream(on) {
    this.body.face.map = on ? this.faces.scream : this.faces.calm;
  }

  // 멈춰서 (dx, dz) 쪽으로 고개를 돌리고 귀를 기울인다
  _listen(dx, dz, seconds, events = this.events) {
    this.listenT = seconds;
    this.listenYaw = clamp(wrapAngle(Math.atan2(dx, dz) - this.yaw), -1, 1);
    events.push('listen');
  }

  hear(x, z, radius) {
    if (!this.active) return;
    const keen = this.state === SEARCH || this.listenT > 0 ? 1.3 : 1;
    const earshot = this._earshot(x, z, radius) * keen;
    const d = this._distanceTo(x, z);
    if (d > earshot) return;
    // 가까운 소리거나 이미 뭔가 들은 상태면 곧장 달려든다
    if (d < earshot * POUNCE_RANGE || this.state !== WANDER) {
      this._goChase(this.pending);
      this.quarry.x = x;
      this.quarry.z = z;
      this.pauseT = 0;
      this.listenT = 0;
    } else {
      this._goInvestigate(x, z);
      this._listen(x - this.pos.x, z - this.pos.z, 1.6, this.pending);
    }
  }

  _think(dt, { player }) {
    this.listenT -= dt;
    if (this.chasing) return this._hunt(dt);
    // 배회하다 가끔 멈춰 귀를 기울인다
    if (this.state === WANDER && this.pauseT <= 0 && Math.random() < dt * 0.12) {
      this.pauseT = 2 + Math.random() * 2;
      this._listen(Math.sin(this.yaw + 1), Math.cos(this.yaw + 1), this.pauseT);
    }
    this._routine(dt, player);
  }

  _hunt(dt) {
    const { x, z } = this.quarry;
    const d = this._distanceTo(x, z);
    if (d >= 0.7) return this._pursue(dt, this.quarry, d < 6 && this._canSee(x, z));
    // 소리 난 자리에 도착. 멈춰서 귀를 기울인 뒤 주변을 더듬는다
    this.pace = this.cfg.chase;
    this._goSearch(this.level.grid.cellAt(x, z), 9, 1.4);
    this._listen(x + Math.sin(this.yaw) - this.pos.x, z + Math.cos(this.yaw) - this.pos.z, 2.4);
  }

  // 앞발을 들고 일어서며 두 팔을 뻗는다. 덮치는 기세에 머리카락이 뒤로 젖혀진다
  pounce() {
    const { hips, hair, fringe, arms } = this.body;
    this._scream(true);
    fringe.visible = false;
    hair.rotation.set(0.6, 0, 0);
    hips.rotation.set(-0.8, 0, 0);
    hips.position.y = HIPS_Y;
    for (const { shoulder, elbow } of arms) {
      shoulder.rotation.x = -1.3;
      shoulder.scale.y = 1.3;
      elbow.rotation.x = 0.2;
    }
  }

  // 뒷다리로 일어선 채 가만히 이쪽을 본다 (시작 화면)
  stare(dt, time) {
    this.state = WANDER;
    this.listenT = 9;
    this.rise = 1;
    this._animate(dt, { time }, false);
  }

  _animate(dt, { time }, moving) {
    const hunt = this.chasing;
    this._scream(hunt);
    this.syncMesh();
    this.walk += this.speed * dt * (hunt ? 2.4 : 3.2);
    const swing = moving ? Math.min(1, this.speed / 1.2) : 0;
    // 귀를 기울일 때는 뒷다리로 천천히 일어선다
    this.rise = approach(this.rise, this.listenT > 0 && !hunt ? 1 : 0, dt, 2.6);
    const up = this.rise > 0.001 ? this.rise : 0;
    this._poseLimbs(time, swing, up);
    this._poseHead(time, swing, up, hunt);
    const { hips } = this.body;
    hips.position.y = HIPS_Y + Math.abs(Math.sin(this.walk)) * 0.03 * swing * (1 - up);
    hips.rotation.set(lerp(hunt ? 0.06 : 0, -RISE, up), 0, Math.sin(this.walk) * 0.05 * swing);
  }

  _poseLimbs(time, swing, up) {
    const { arms, legs } = this.body;
    for (let i = 0; i < 2; i++) {
      // 대각선 다리끼리 같이 움직인다 (왼앞·오른뒤 / 오른앞·왼뒤)
      const front = this.walk + (i ? Math.PI : 0);
      const rear = this.walk + (i ? 0 : Math.PI);
      const { shoulder, elbow, wrist } = arms[i];
      const reach = ARM_UP + Math.sin(front) * 0.35 * swing;
      const bend = ARM_FORE + Math.max(0, Math.cos(front)) * 0.35 * swing;
      // 일어서면 팔이 무릎 아래까지 늘어난다
      shoulder.rotation.x = lerp(reach, RISE - 0.12 + Math.sin(time * 1.3 + i) * 0.05, up);
      shoulder.rotation.z = (i ? 0.12 : -0.12) * up;
      shoulder.scale.y = lerp(1, 1.5, up);
      elbow.rotation.x = lerp(bend, 0.06, up);
      wrist.rotation.x = lerp(-(reach + bend), -0.2, up);
      const { hip, knee, ankle } = legs[i];
      hip.rotation.x = lerp(LEG_UP + Math.sin(rear) * 0.3 * swing, -0.04, up);
      knee.rotation.x = lerp(LEG_KNEE + Math.max(0, Math.cos(rear)) * 0.45 * swing, 0.06, up);
      ankle.rotation.x = -(hip.rotation.x + knee.rotation.x);
    }
  }

  // 좌우로 천천히 흔들다가, 귀를 기울일 때는 소리 쪽으로 고개를 꺾는다
  _poseHead(time, swing, up, hunt) {
    const { head, hair, fringeL, fringeR } = this.body;
    const listening = this.listenT > 0;
    const tilt = listening ? 0.55 + Math.sin(time * 3) * 0.1 : 0;
    const turn = hunt ? jitter(0.15) : listening ? this.listenYaw : Math.sin(time * 1.1) * 0.35;
    const lift = hunt ? 0.3 : listening ? 0.25 : 0;
    // 일어서면 고개를 거의 똑바로 세우고 정면을 본다 (살짝만 기울인다)
    head.rotation.set(HEAD_X - lift + (RISE + 0.12 - HEAD_X) * up, turn * (1 - up * 0.8), tilt * (1 - up * 0.75));
    head.rotation.z += this._twitch(hunt ? 0.2 : 0.02, 0.8);
    hair.rotation.set(0, 0, Math.sin(time * 1.7) * 0.04 + Math.sin(this.walk) * 0.05 * swing);
    // 일어서거나 사냥할 때 앞머리가 양쪽으로 갈라지며 얼굴이 드러난다
    const reveal = Math.max(up, hunt ? 0.55 : 0);
    fringeL.rotation.y = -1.15 * reveal;
    fringeR.rotation.y = 1.15 * reveal;
  }
}
