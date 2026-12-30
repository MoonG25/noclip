// LEVEL 1 · 사람만 한 도자기 인형
// 빛 속에서 지켜보는 동안에는 움직이지 못한다.
// 눈을 떼거나, 불이 꺼지거나 깜빡이거나, 테이프가 튀는 순간 다가온다.
import * as THREE from 'three';
import { jitter } from '../core/math.js';
import { buildDoll } from './bodies/doll.js';
import { Entity } from './entity.js';

const BLIND_GLITCH = 0.55; // 테이프가 이보다 심하게 튀면 보고 있는 것으로 치지 않는다
const LAMP_REACH = 3.2; // 켜진 형광등이 이 안에 있으면 비춰지고 있는 것
const BEAM_COS = Math.cos(0.42);

const _v = new THREE.Vector3();
const _forward = new THREE.Vector3();

export class Doll extends Entity {
  constructor(materials) {
    super(buildDoll(materials), { stride: { walk: 1.2, chase: 0.9 } });
    this.faces = { calm: materials.textures.get('dollFace'), scream: materials.textures.get('dollScream') };
  }

  get awakeMessage() {
    return '…어딘가에서 오르골 소리가 들리기 시작했다';
  }

  reset(level) {
    super.reset(level);
    this.observed = false;
    this.seenT = 0; // 계속 쳐다본 시간
    this.poseT = 0;
    this.tilt = 0.5;
    this.tiltT = 2;
    this._scream(false);
  }

  _scream(on) {
    this.body.face.map = on ? this.faces.scream : this.faces.calm;
    for (const glint of this.body.glints) glint.visible = !on;
  }

  // 플레이어가 지금 이 인형을 "보고" 있는가: 화면 안 + 벽에 안 가림 + 빛이 닿음
  // (어둠 속에서는 눈앞에서도 움직인다)
  _isObserved({ player, camera, glitch }) {
    if (glitch > BLIND_GLITCH || !this.los) return false;
    camera.updateMatrixWorld();
    if (!this._onScreen(camera, 0.9) && !this._onScreen(camera, 1.7)) return false;
    return this._inBeam(player.flashlight, camera) || (this.dist <= 16 && this._underLamp());
  }

  _onScreen(camera, height) {
    _v.set(this.pos.x, height, this.pos.z).project(camera);
    return _v.z < 1 && Math.abs(_v.x) < 0.95 && Math.abs(_v.y) < 0.95;
  }

  _inBeam(flashlight, camera) {
    if (flashlight.intensity <= 5) return false;
    camera.getWorldDirection(_forward);
    return this._beamHits(camera, 1.0) || this._beamHits(camera, 1.6);
  }

  _beamHits(camera, height) {
    _v.set(this.pos.x, height, this.pos.z).sub(camera.position);
    const d = _v.length();
    return d < 22 && _forward.dot(_v) / d > BEAM_COS;
  }

  _underLamp() {
    const { grid, fixtures } = this.level;
    const cx = grid.col(this.cell);
    const cy = grid.row(this.cell);
    for (let y = cy - 1; y <= cy + 1; y++) {
      for (let x = cx - 1; x <= cx + 1; x++) {
        if (!grid.inBounds(x, y)) continue;
        const i = grid.index(x, y);
        if (fixtures.brightness[i] > 0.3 && this._distanceTo(fixtures.x[i], fixtures.z[i]) < LAMP_REACH) return true;
      }
    }
    return false;
  }

  _think(dt, world) {
    const { player } = world;
    const observed = this._isObserved(world);
    if (observed && !this.observed) this.syncMesh(); // 보는 순간의 모습이 진짜 위치다
    this.observed = observed;

    // 인형은 어둠 속에서도 본다
    const sees = this.los && this.dist < this.cfg.sight;
    this._spot(sees, player);
    if (!this.chasing) this._routine(dt, player);
    else if (!this._givesUp(dt, sees, 8)) this._pursue(dt, sees ? player.pos : this.lastSeen, sees && this.dist < 7);
  }

  _travel(dt, { player }) {
    return this._move(dt, player.pos, this.observed);
  }

  pounce() {
    const { body, arms } = this.body;
    this._scream(true);
    body.rotation.x = 0.22;
    for (const { shoulder, elbow } of arms) {
      shoulder.rotation.x = -1.35;
      elbow.rotation.x = -0.25;
    }
  }

  _animate(dt, { camera }, moving) {
    const { head } = this.body;
    this._scream(this.chasing);
    if (this.observed) {
      // 오래 쳐다보고 있으면 고개만 아주 조금씩 꺾인다
      this.seenT += dt;
      if (this.seenT > 3) head.rotateZ(this._twitch(dt * 0.5, 0.5));
      return;
    }
    this.seenT = 0;
    this.walk += this.speed * dt * 2.6;
    // 고개 각도는 몇 초마다 갑자기 꺾인다
    this.tiltT -= dt;
    if (this.tiltT <= 0) {
      this.tiltT = 1.5 + Math.random() * 4;
      this.tilt = (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.6);
    }
    // 스톱모션: 자세와 위치를 초당 8~14번만 갱신한다
    this.poseT -= dt;
    if (this.poseT > 0) return;
    this.poseT = this.chasing ? 0.07 : 0.12;
    this.syncMesh();
    this._pose(moving);
    // 몸이 어느 쪽을 보든 머리는 항상 플레이어를 본다
    head.lookAt(camera.getWorldPosition(_v));
    head.rotateZ(this.tilt + this._twitch(this.chasing ? 0.3 : 0.05, 1.2));
  }

  // 태엽 인형처럼 뻣뻣한 걸음과 좌우 흔들림
  _pose(moving) {
    const { body, legs, arms } = this.body;
    const { chasing } = this;
    const swing = moving ? Math.min(1, this.speed / 1.5) : 0;
    const step = Math.sin(this.walk);
    body.rotation.z = Math.sin(this.walk * 0.5) * 0.12 * swing;
    body.rotation.x = chasing ? 0.22 : 0.03;
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1;
      legs[i].hip.rotation.x = -side * step * 0.45 * swing;
      legs[i].knee.rotation.x = Math.max(0, side * step) * 0.5 * swing;
      const { shoulder, elbow } = arms[i];
      // 쫓을 때는 두 팔을 앞으로 뻗고 덜덜 떨며 다가온다
      shoulder.rotation.x = chasing ? -1.35 + jitter(0.3) : -side * step * 0.18 * swing;
      shoulder.rotation.z = side * (chasing ? 0.12 : 0.06);
      elbow.rotation.x = chasing ? -0.25 + jitter(0.4) : -0.15;
    }
    if (!chasing && !moving && Math.random() < 0.04) arms[Math.random() < 0.5 ? 0 : 1].elbow.rotation.x = -1.4;
    body.position.x = chasing ? jitter(0.06) : 0;
  }
}
