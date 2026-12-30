// 합선 불꽃: 분전반에서 몇 번 번쩍이다 꺼진다 (설비실)
import * as THREE from 'three';

export class Sparks {
  constructor(materials) {
    this.group = new THREE.Group();
    this.light = new THREE.PointLight(0xa8d4ff, 0, 7, 2);
    this.flash = materials.glow(0xcfe6ff, 0.7, 1);
    this.flash.visible = false;
    this.group.add(this.light, this.flash);
    this.left = 0;
  }

  at(x, y, z) {
    this.group.position.set(x, y, z);
    this.left = 0.25 + Math.random() * 0.35;
  }

  update(dt) {
    this.left = Math.max(0, this.left - dt);
    const on = this.left > 0 && Math.random() < 0.55;
    this.light.intensity = on ? 4 + Math.random() * 6 : 0;
    this.flash.visible = on;
  }
}
