// 레벨에 놓이는 아이템. 종류마다 모습은 한 번만 만들고, 놓을 때는 복제해서 지오메트리와 재질을 같이 쓴다.
// 모든 아이템은 type, x, y, z, object, taken 과 update(dt, time) 을 갖는다. 집거나 조작하는 것은 take() 와 sound(효과음 이름)도 갖는다.
import * as THREE from 'three';
import { Batch } from '../../render/batch.js';
import { box, floorQuad } from '../../render/geometry.js';
import { approach } from '../../core/math.js';
import { StatusLamp } from './lamp.js';

const cylinder = (top, bottom, height, segments) => new THREE.CylinderGeometry(top, bottom, height, segments);
const METAL = ['lambert', { color: 0x8a8d90 }];

// parts: [재질, 지오메트리...], glow: 멀리서 눈에 띄게 하는 빛 번짐의 색
const MODELS = {
  fuse: {
    glow: 0xff9a3a,
    parts: () => [
      [METAL, ...[-0.12, 0.12].map((x) => cylinder(0.055, 0.055, 0.05, 10).rotateZ(Math.PI / 2).translate(x, 0, 0))],
      [['basic', { color: 0xffa64d }], cylinder(0.045, 0.045, 0.2, 10).rotateZ(Math.PI / 2)],
    ],
  },
  key: {
    glow: 0xffd27a,
    parts: () => [
      [
        ['basic', { color: 0xc9a253 }],
        new THREE.TorusGeometry(0.06, 0.015, 6, 14).translate(-0.1, 0, 0),
        box(0.16, 0.022, 0.022, 0.03, 0, 0),
        box(0.03, 0.05, 0.022, 0.09, -0.03, 0),
      ],
    ],
  },
  battery: {
    glow: 0x7dff9a,
    parts: () => [
      [['basic', { color: 0x3fae5a }], cylinder(0.035, 0.035, 0.13, 10)],
      [METAL, cylinder(0.015, 0.015, 0.02, 8).translate(0, 0.075, 0)],
    ],
  },
  water: {
    glow: 0x9fd0ff,
    parts: () => [
      [['basic', { color: 0xdfe9f0, transparent: true, opacity: 0.75 }], cylinder(0.05, 0.05, 0.2, 12)],
      [['basic', { color: 0xd9c27a }], cylinder(0.052, 0.052, 0.07, 12)],
      [['basic', { color: 0x2d6fd0 }], cylinder(0.025, 0.025, 0.03, 8).translate(0, 0.12, 0)],
    ],
  },
  note: {
    parts: () => [[['lambert', { map: 'paper', emissive: 0x2a2820 }], new THREE.PlaneGeometry(0.22, 0.28)]],
  },
};

const templates = new Map();

function modelOf(type, materials) {
  if (!templates.has(type)) {
    const batch = new Batch();
    for (const [material, ...geometries] of MODELS[type].parts()) batch.put(materials.get(...material), ...geometries);
    templates.set(type, batch.addTo(new THREE.Group()));
  }
  return templates.get(type).clone();
}

let shadowQuad = null;

// 바닥에 떨어진 아이템: 천천히 돌며 떠 있고, 줍으면 사라진다
export class FloorItem {
  constructor(type, materials, { x, z }, ground, phase) {
    Object.assign(this, { type, x, z, y: ground + 0.25, phase, taken: false, sound: 'pickup' });
    this.object = modelOf(type, materials);
    this.glow = materials.glow(MODELS[type].glow, 0.7, 0.55);
    this.object.add(this.glow);
    shadowQuad ??= floorQuad(0.42, 0.42);
    this.shadow = new THREE.Mesh(shadowQuad, materials.shadow(0.55));
    this.shadowY = ground + 0.006;
  }

  addTo(site) {
    site.place(this.object, this.x, this.y, this.z);
    site.place(this.shadow, this.x, this.shadowY, this.z);
  }

  update(dt, time) {
    if (this.taken) return;
    const bob = Math.sin(time * 2 + this.phase) * 0.05;
    this.object.position.y = this.y + bob;
    this.object.rotation.y = time * 0.8 + this.phase;
    this.shadow.scale.setScalar(1 - bob * 2);
    this.glow.material.opacity = 0.4 + Math.sin(time * 3 + this.phase) * 0.15;
  }

  take() {
    this.taken = true;
    this.object.visible = false;
    this.shadow.visible = false;
  }
}

// 벽에 붙은 쪽지. 읽어도 그 자리에 남는다
export class Note {
  constructor(text, materials, { x, z, ry }, tilt) {
    Object.assign(this, { type: 'note', text, x, y: 1.45, z, taken: false });
    this.object = modelOf('note', materials);
    this.object.rotation.set(0, ry, tilt);
    const glow = materials.glow(0xfff2c0, 0.5, 0.25);
    glow.position.z = 0.05;
    this.object.add(glow);
  }

  addTo(site) {
    site.place(this.object, this.x, this.y, this.z);
  }

  update() {}
}

const LEVER_OFF = Math.PI * 0.82; // 아래로 내려가 있다
const LEVER_ON = Math.PI * 0.18;

// 설비실 주 차단기: 벽에 붙은 철함과 손잡이. 손잡이를 올리면 표시등이 초록으로 바뀐다
export class Breaker {
  constructor(type, materials, wall, cell, phase) {
    Object.assign(this, { type, cell, y: 1.35, phase, taken: false, wall, sound: 'breaker', loudness: 24 });
    // 상호작용 지점은 함 바로 앞
    this.x = wall.x + Math.sin(wall.ry) * 0.2;
    this.z = wall.z + Math.cos(wall.ry) * 0.2;

    const lambert = (params) => materials.get('lambert', params);
    const cabinet = new Batch();
    cabinet.put(lambert({ color: 0x6f736b }), box(0.46, 0.6, 0.14, 0, 0, 0.07));
    cabinet.put(lambert({ map: 'breakerPanel' }), new THREE.PlaneGeometry(0.42, 0.56).translate(0, 0, 0.141));
    this.object = cabinet.addTo(new THREE.Group());
    this.object.rotation.y = wall.ry;

    const lever = new Batch();
    lever.put(lambert({ color: 0x1c1c1c }), box(0.05, 0.2, 0.04, 0, 0.1, 0));
    lever.put(lambert({ color: 0xb52a1c }), box(0.14, 0.05, 0.06, 0, 0.2, 0.01));
    this.lever = lever.addTo(new THREE.Group());
    this.lever.position.set(0, -0.02, 0.15);
    this.lever.rotation.x = LEVER_OFF;

    this.lamp = new StatusLamp(materials, {
      radius: 0.022,
      segments: 10,
      on: 0x3aff6a,
      glow: { color: 0xff3a20, size: 0.55, opacity: 0.6, z: 0.057 },
    });
    this.lamp.group.position.set(0.16, 0.24, 0.143);
    this.object.add(this.lever, this.lamp.group);
  }

  addTo(site) {
    site.place(this.object, this.wall.x, this.y, this.wall.z);
  }

  update(dt, time) {
    this.lever.rotation.x = approach(this.lever.rotation.x, this.taken ? LEVER_ON : LEVER_OFF, dt, 14);
    if (!this.taken) this.lamp.glow.material.opacity = 0.45 + Math.sin(time * 3 + this.phase) * 0.2;
  }

  take() {
    this.taken = true;
    this.lamp.set(true);
  }
}
