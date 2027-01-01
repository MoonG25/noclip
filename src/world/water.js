// 풀룸의 물: 흐르는 수면, 바닥에서 일렁이는 물빛, 발밑에 퍼지는 물결
import * as THREE from 'three';
import { floorQuad } from '../render/geometry.js';

// 물에 잠긴 칸의 바닥 높이와 수면 높이 (마른 바닥 = 0)
export const POOL_FLOOR = -1.0;
export const WATER_Y = -0.35;

const RIPPLES = 32;

export class Water {
  // surface: 수면 재질, caustics: 서로 다른 방향으로 흐르는 두 겹의 물빛 텍스처
  constructor(materials, surface, caustics) {
    this.surface = surface;
    this.caustics = caustics;
    this.group = new THREE.Group();
    const quad = floorQuad(1, 1);
    this.sinceWake = 0;
    this.foam = Array.from({ length: 40 }, () => {
      const mesh = new THREE.Mesh(quad, materials.create('basic', {
        map: 'ripple', color: 0xe6ffff, transparent: true, depthWrite: false,
      }));
      mesh.visible = false;
      mesh.renderOrder = 2;
      this.group.add(mesh);
      return { mesh, age: 1 };
    });
    this.cursor = 0;
    this.ripples = Array.from({ length: RIPPLES }, () => {
      const mesh = new THREE.Mesh(quad, materials.create('basic', { map: 'ripple', transparent: true, opacity: 0, depthWrite: false }));
      mesh.renderOrder = 2;
      mesh.visible = false;
      this.group.add(mesh);
      return { mesh, life: 1, max: 1, size: 1, strength: 0 };
    });
    this.effects = this.ripples.concat(this.foam);
  }

  // 물 위에 퍼지는 물결 하나. 가장 많이 퍼진 것을 다시 쓴다
  ripple(x, z, size = 1, strength = 0.5) {
    const r = this.ripples.reduce((best, r) => (r.life / r.max > best.life / best.max ? r : best));
    r.mesh.position.set(x, WATER_Y + 0.01, z);
    r.mesh.visible = true;
    r.life = 0;
    r.max = 1 + size * 0.5;
    r.size = size;
    r.strength = strength;
  }

  // 몸이 실제 지나간 지점에서 두 갈래로 거품을 벌린다. 마른 바닥 아래는 가려진다.
  wake(pos, dx, dz, step) {
    this.sinceWake += step;
    if (this.sinceWake < .31) return;
    this.sinceWake -= .31;
    for (const side of [-1,1]) {
      const f = this.foam[this.cursor++ % this.foam.length];
      f.age = 0;
      f.vx = side*dz;
      f.vz = -side*dx;
      f.mesh.visible = true;
      f.mesh.rotation.y = Math.atan2(dx,dz)-side*.34;
      f.mesh.position.set(pos.x+.24*f.vx,WATER_Y+.018,pos.z+.24*f.vz);
    }
  }

  update(dt, time) {
    for (const f of this.foam) {
      if (!f.mesh.visible) continue;
      f.age += dt;
      f.mesh.visible = f.age < .62;
      f.mesh.position.x += dt*f.vx*1.65;
      f.mesh.position.z += dt*f.vz*1.65;
      f.mesh.scale.set(.28+f.age,1,1.4+f.age);
      f.mesh.material.opacity = .9*Math.max(0,1-f.age/.62);
    }
    this.surface.map.offset.set(time * 0.018, time * 0.011);
    this.surface.normalMap.offset.set(time * 0.03, -time * 0.021);
    this.caustics[0].offset.set(time * 0.035, time * 0.022);
    this.caustics[1].offset.set(-time * 0.027, time * 0.031);
    for (const r of this.ripples) {
      if (!r.mesh.visible) continue;
      r.life += dt;
      const k = r.life / r.max;
      r.mesh.visible = k < 1;
      const s = 0.3 + r.size * 2.2 * k;
      r.mesh.scale.set(s, 1, s);
      r.mesh.material.opacity = r.strength * (1 - k);
    }
  }
}
