// 전원 상태를 알리는 작은 표시등: 꺼지면 빨강, 들어오면 초록
import * as THREE from 'three';

const OFF = 0xff2a1a;

export class StatusLamp {
  constructor(materials, { radius, segments, glow, on }) {
    this.on = on;
    this.group = new THREE.Group();
    this.bulb = new THREE.Mesh(new THREE.CircleGeometry(radius, segments), materials.create('basic', { color: OFF }));
    this.glow = materials.glow(glow.color, glow.size, glow.opacity);
    this.glow.position.z = glow.z;
    this.group.add(this.bulb, this.glow);
  }

  set(on) {
    const color = on ? this.on : OFF;
    this.bulb.material.color.setHex(color);
    this.glow.material.color.setHex(color);
  }
}
