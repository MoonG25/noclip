// 형광등 수백 개를 다 광원으로 만들 수는 없으니, 카메라 근처 몇 개에만 PointLight 를 붙인다.
import * as THREE from 'three';
import { hash1 } from '../core/rng.js';
import { BROKEN, FLICKER, STEADY } from './fixtures.js';

const POOL = 8;
const REACH = 14; // 이보다 먼 등에는 광원을 붙이지 않는다 (m)

export class LightRig {
  constructor(scene) {
    this.lights = Array.from({ length: POOL }, () => new THREE.PointLight(0xffffff, 0, 10, 2));
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 1);
    scene.add(...this.lights, this.hemi);
    // 카메라에서 가까운 순서의 등. 소리도 같은 목록을 쓴다 (형광등 웅웅거림)
    this.nearest = Array.from({ length: POOL }, () => ({ cell: -1, x: 0, z: 0, d2: 0 }));
    this.nearCount = 0;
    this.localLight = 1; // 카메라 자리의 밝기 0~1
    this.blackout = 0;
  }

  setLevel(level) {
    const { lights, ambient, wallH } = level.theme;
    this.level = level;
    this.intensity = lights.intensity;
    this.ambient = ambient.intensity;
    for (const l of this.lights) {
      l.color.setHex(lights.color);
      l.distance = lights.distance;
      l.position.y = wallH - 0.35;
    }
    this.hemi.color.setHex(ambient.sky);
    this.hemi.groundColor.setHex(ambient.ground);
  }

  // 잠깐 모든 등이 나간다
  flash(seconds) {
    this.blackout = Math.max(this.blackout, seconds);
  }

  update(dt, time, eye, entity) {
    this.blackout = Math.max(0, this.blackout - dt);
    this._flicker(time, entity);
    this._findNearest(eye);
    this._assign();
    this.hemi.intensity = this.ambient * (this.blackout > 0 && !this.reduceFlash ? 0.15 : 1);
  }

  _flicker(time, entity) {
    const { fixtures, grid } = this.level;
    const { state, phase, brightness } = fixtures;
    const slot = Math.floor(time * 14);
    // 엔티티가 지나가면 근처 형광등이 버티지 못한다 (세기는 엔티티마다 다르다)
    const radius = entity.active ? entity.cfg.flicker.radius : 0;
    const chance = entity.active ? entity.cfg.flicker.chance : 0;
    for (let i = 0; i < fixtures.count; i++) {
      let b = state[i] === BROKEN || this.blackout > 0 ? 0 : 1;
      if (b && state[i] === FLICKER) {
        // 대부분 켜져 있다가 가끔 덜덜 떤다
        const w = Math.sin(time * 0.5 + phase[i]) * Math.sin(time * 1.3 + phase[i] * 2);
        if (w > 0.55 && hash1(slot + phase[i]) <= 0.45) b = 0.08;
      }
      if (b && radius) {
        const d = grid.distance(entity.pos.x, entity.pos.z, fixtures.x[i], fixtures.z[i]);
        if (d < radius && hash1(slot * 1.7 + phase[i]) < (1 - d / radius) * chance) b = 0.05;
      }
      // 이미 고정한 인형을 비추는 정상 등은 인형 자신의 교란으로 꺼지지 않는다.
      if (entity.observed && state[i] === STEADY &&
          grid.distance(entity.pos.x, entity.pos.z, fixtures.x[i], fixtures.z[i]) < 3.2) b = Math.max(b, .55);
      if (this.reduceFlash && state[i] !== BROKEN) b = Math.max(b, .78);
      b *= 1 - (fixtures.lamps[i].dip || 0) * (this.reduceFlash ? .22 : 1);
      if (Math.abs(b - brightness[i]) > 0.01) fixtures.set(i, b);
    }
    fixtures.flush();
  }

  // 켜질 수 있는 등을 가까운 순서로 POOL 개까지 고른다
  _findNearest(eye) {
    const { fixtures, grid } = this.level;
    const { nearest } = this;
    let count = 0;
    for (let i = 0; i < fixtures.count; i++) {
      if (fixtures.state[i] === BROKEN) continue;
      const dx = grid.deltaX(fixtures.x[i] - eye.x);
      const dz = grid.deltaZ(fixtures.z[i] - eye.z);
      const d2 = dx * dx + dz * dz;
      if (d2 > REACH * REACH || (count === POOL && d2 >= nearest[POOL - 1].d2)) continue;
      // 자리를 찾을 때까지 먼 것들을 한 칸씩 뒤로 민다. 밀려난 마지막 칸을 새 항목으로 다시 쓴다
      const slot = nearest[count < POOL ? count++ : POOL - 1];
      let k = count - 1;
      for (; k > 0 && nearest[k - 1].d2 > d2; k--) nearest[k] = nearest[k - 1];
      nearest[k] = slot;
      slot.cell = i;
      slot.x = eye.x + dx;
      slot.z = eye.z + dz;
      slot.d2 = d2;
    }
    this.nearCount = count;
  }

  _assign() {
    const { brightness } = this.level.fixtures;
    let local = 0;
    for (let i = 0; i < POOL; i++) {
      const light = this.lights[i];
      if (i >= this.nearCount) {
        light.intensity = 0;
        continue;
      }
      const near = this.nearest[i];
      const b = brightness[near.cell];
      light.position.x = near.x;
      light.position.z = near.z;
      const lamp = this.level.fixtures.lamps[near.cell];
      light.color.copy(lamp.tint);
      light.intensity = this.intensity * b * lamp.watts;
      local += b * Math.max(0, 1 - Math.sqrt(near.d2) / 7);
    }
    this.localLight = Math.min(1, local);
  }
}
