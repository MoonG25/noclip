import { createHand } from '../horror/sensory/hand.js';
// 플레이어: 걷기·달리기·웅크리기, 스태미나, 흔들리는 시점
import * as THREE from 'three';
import { TAU, approach, clamp } from '../core/math.js';
import { Flashlight } from './flashlight.js';

const WALK = 2.6;
const SPRINT = 5.0;
const CROUCH = 1.3;
const WADE = 0.62; // 물속에서는 이만큼 느려진다
export const PLAYER_RADIUS = 0.32;
const EYE = 1.62;
const PITCH_LIMIT = 1.45;
const TURN_OUT = 0.22;
const TURN_HOME = 0.17;

const KEYS = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  crouch: ['KeyC', 'ControlLeft'],
};

export class Player {
  constructor(camera) {
    this.camera = camera;
    camera.rotation.order = 'YXZ';
    this.flashlight = new Flashlight(camera);
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector2();
    this.keys = new Set(); // 지금 눌린 키
    this.crouch = 0;
    this.bob = 0;
    this.stepDist = 0;
    this.frozen = false;
    this.lit = 1;
    this.grip = createHand(camera);
    this.hand = this.grip.hand;
    this.configure({});
    this.reset(0, 0, 0);
  }

  get flashOn() { return this.flashlight.on; }
  set flashOn(value) { this.flashlight.on = value; }
  get battery() { return this.flashlight.battery; }
  get spill() { return this.flashlight.spill; }

  configure({ shake = 1, bob = 1, comfort, reduceFlash }) {
    this.shake = comfort ? 0 : shake;
    this.motion = comfort ? 0 : bob;
    this.reduceFlash = !!reduceFlash;
  }

  reach() {
    this.grip.reach();
  }

  reset(x, z, yaw) {
    this.focused = this.inWater = false;
    this.sprinting = false;
    this.lookBack = null;
    this.crouch = this.bob = this.stepDist = 0;
    this.camera.zoom = 1;
    this.camera.updateProjectionMatrix();
    this.camera.userData.tape = (this.camera.userData.tape || 0) + 1;
    this.grip.reset();
    this.flashlight.beam.intensity = this.spill.intensity = 0;
    this.pos.set(x, 0, z);
    this.vel.set(0, 0);
    this.yaw = yaw;
    this.pitch = 0;
    this.groundY = 0;
    this.stamina = 1;
    this.exhausted = false;
    this.sanity = 1;
    this.keys.clear();
    this.flashlight.on = false;
  }

  look(dx, dy, sensitivity) {
    if (this.frozen || this.focused) return;
    const q = this.lookBack;
    if (q && this.keys.has('KeyQ')) {
      q.pan = clamp(q.pan - dx * sensitivity, -Math.PI / 2, Math.PI / 2);
      q.tilt = clamp(q.tilt - dy * sensitivity, -PITCH_LIMIT - q.pitch, PITCH_LIMIT - q.pitch);
      return;
    }
    // 키를 놓은 순간부터 복귀가 끝나기 전에도 코너를 돌 수 있다.
    const body = q ?? this;
    body.yaw -= dx * sensitivity;
    body.pitch = clamp(body.pitch - dy * sensitivity, -PITCH_LIMIT, PITCH_LIMIT);
  }

  // 이동 기준만 보관하고 시야, 조명, 소리와 탐색은 실제로 바라보는 방향을 쓴다.
  _updateLookBack(dt) {
    if (this.focused || this.frozen) {
      this.lookBack = null;
      return;
    }
    const held = this.keys.has('KeyQ');
    if (!held && !this.lookBack) return;
    const q = this.lookBack ??= { yaw: this.yaw, pitch: this.pitch, pan: 0, tilt: 0, t: 0 };
    // 짧게 탭하거나 복귀 도중 다시 눌러도 현재 각도에서 바로 방향을 바꾼다.
    q.t = clamp(q.t + (held ? dt / TURN_OUT : -dt / TURN_HOME), 0, 1);
    const f = q.t * q.t * (3 - 2 * q.t);
    this.yaw = q.yaw + (Math.PI + q.pan) * f;
    const dip = this.motion * 0.1 * f * (1 - f);
    this.pitch = clamp(q.pitch + q.tilt * f - dip, -PITCH_LIMIT, PITCH_LIMIT);
    if (!q.t) this.lookBack = null;
  }

  held(action) {
    const [a, b] = KEYS[action];
    return !this.frozen && !this.focused && (this.keys.has(a) || this.keys.has(b));
  }

  // 이번 프레임에 난 발소리의 크기를 돌려준다 (내딛지 않았으면 0). 엔티티에게 들리는 소음이기도 하다
  update(dt, time, level) {
    this._updateLookBack(dt);
    const forward = this.held('forward') - this.held('back');
    const strafe = this.held('right') - this.held('left');
    const crouching = this.held('crouch');
    const moving = forward !== 0 || strafe !== 0;
    if (!this.focused) this.crouch = approach(this.crouch, crouching ? 1 : 0, dt, 10);
    this.sprinting = this.held('sprint') && forward !== 0 && !this.exhausted && !crouching;

    const moved = this._walk(dt, level, forward, strafe, crouching, moving);
    this._tire(dt);
    const stride = this.sprinting ? 1.7 : crouching ? 0.75 : 1.15;
    this._aimCamera(dt, time, level, moved, stride);
    const hit = this.flashlight.update(dt, time, level, this.reduceFlash);
    this.inWater = level.isWaterAt(this.pos.x, this.pos.z);
    this.grip.update(this, dt, time, hit, moved / Math.max(dt, 1e-4), this.shake, this.motion);
    this.camera.userData.light = Math.min(1, this.lit + (this.flashOn ? .35 : 0));

    this.stepDist += moved;
    if (this.stepDist <= stride) return 0;
    this.stepDist = 0;
    return this.sprinting ? 1 : crouching ? 0.12 : 0.42;
  }

  // 실제로 움직인 거리를 돌려준다 (벽에 막히면 짧다)
  _walk(dt, level, forward, strafe, crouching, moving) {
    const wade = level.isWaterAt(this.pos.x, this.pos.z) ? WADE : 1;
    const speed = (crouching ? CROUCH : this.sprinting ? SPRINT : WALK) * wade;
    const heading = this.lookBack?.yaw ?? this.yaw;
    const sin = Math.sin(heading);
    const cos = Math.cos(heading);
    const k = moving ? speed / Math.hypot(forward, strafe) : 0;
    const grip = moving ? 10 : 8;
    this.vel.x = approach(this.vel.x, (-sin * forward + cos * strafe) * k, dt, grip);
    this.vel.y = approach(this.vel.y, (-cos * forward - sin * strafe) * k, dt, grip);

    const { x, z } = this.pos;
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.y * dt;
    level.colliders.resolve(this.pos, PLAYER_RADIUS);
    return level.grid.distance(x, z, this.pos.x, this.pos.z);
  }

  // 스태미나: 다 쓰면 한동안 못 뛴다
  _tire(dt) {
    if (this.sprinting) {
      this.stamina = Math.max(0, this.stamina - dt / 5.5);
      if (this.stamina === 0) this.exhausted = true;
      return;
    }
    this.stamina = Math.min(1, this.stamina + dt / (this.exhausted ? 7 : 4));
    if (this.stamina > 0.4) this.exhausted = false;
  }

  _aimCamera(dt, time, level, moved, stride) {
    const pace = moved / Math.max(dt, 1e-4);
    this.bob += (moved * TAU) / (stride * 2);
    const sway = this.motion * Math.min(1, pace / WALK) * (this.sprinting ? 0.07 : 0.035);
    // 물에 들어가거나 나올 때 시점이 계단처럼 부드럽게 내려가고 올라간다
    this.groundY = approach(this.groundY, level.groundAt(this.pos.x, this.pos.z), dt, 6);
    const pant = this.exhausted ? this.motion * Math.sin(time * 9) * 0.012 : 0; // 숨찬 흔들림
    const y = this.groundY + EYE - this.crouch * 0.6 + Math.abs(Math.sin(this.bob)) * sway + pant;
    this.camera.position.set(this.pos.x, y, this.pos.z);
    const roll = Math.sin(this.bob * 0.5) * sway * 0.25 + Math.sin(time * 0.6) * 0.004;
    this.camera.rotation.set(this.pitch + this.shake * Math.sin(time * 0.9) * 0.003, this.yaw, this.shake * roll);
  }
}
