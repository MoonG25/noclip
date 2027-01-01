// 손전등: 부드러운 가장자리의 중심광 + 넓게 퍼지는 약한 빛
import * as THREE from 'three';
import { approach, clamp } from '../core/math.js';

const POWER = 34;
const DRAIN = 0.6; // 초당 배터리 소모 (%)
const BEAM = 6; // 빛이 닿는 곳을 살피는 거리 (m)
const BEAM_STEP = 0.2;
const _dir = new THREE.Vector3();

export class Flashlight {
  constructor(camera) {
    this.camera = camera;
    this.on = false;
    this.battery = 100;
    this.exposure = 1;
    this.beam = new THREE.SpotLight(0xfff1d6, 0, 24, 0.36, 0.9, 1.5);
    this.beam.position.set(0.12, -0.08, 0);
    this.beam.target.position.set(0, -0.12, -1);
    this.spill = new THREE.SpotLight(0xffe9cc, 0, 12, 0.85, 1, 1.6);
    this.spill.position.copy(this.beam.position);
    this.spill.target = this.beam.target;
    camera.add(this.beam, this.spill, this.beam.target);
  }

  get intensity() {
    return this.beam.intensity;
  }

  toggle() {
    this.on = !this.on && this.battery > 0;
  }

  charge(amount) {
    this.battery = Math.min(100, this.battery + amount);
  }

  update(dt, time, level, reduceFlash) {
    if (this.on) {
      this.battery = Math.max(0, this.battery - dt * DRAIN);
      this.on = this.battery > 0;
    }
    // 앞이 막혀 있으면 덜 밝게: 벽에 바짝 대도 하얗게 타지 않는다 (캠코더 자동 노출처럼)
    const hit = this._beamDistance(level, this.on ? BEAM : 1.1);
    this.exposure = approach(this.exposure, clamp(((hit - BEAM_STEP) / 2.6) ** 1.1, 0.16, 1), dt, 8);
    let power = this.on ? POWER * this.exposure : 0;
    // 배터리가 얼마 안 남으면 깜빡인다
    if (!reduceFlash && this.on && this.battery < 15 && Math.sin(time * 37) * Math.sin(time * 13.3) > 0.6) power *= 0.15;
    this.beam.intensity = power;
    this.spill.intensity = power * 0.16;
    return hit;
  }

  // 빛이 처음 닿는 곳까지의 거리 (벽·바닥·천장)
  _beamDistance(level, limit) {
    const eye = this.camera.position;
    this.camera.getWorldDirection(_dir);
    for (let t = BEAM_STEP; t < limit; t += BEAM_STEP) {
      const x = eye.x + _dir.x * t;
      const y = eye.y + _dir.y * t;
      const z = eye.z + _dir.z * t;
      if (level.beamBlocked ? level.beamBlocked(x, y, z) : y < level.groundAt(x, z) || y > level.theme.wallH || level.colliders.hits(x, z, 0.02)) return t;
    }
    return BEAM;
  }
}
