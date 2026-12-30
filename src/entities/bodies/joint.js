// 관절: 엔티티의 움직이는 축 하나. 여기에 붙인 조각들은 seal() 할 때 재질별로 합쳐진다.
// 손가락 하나하나가 따로 그려지지 않고, 관절마다 메시 한두 개만 남는다.
import * as THREE from 'three';
import { Batch } from '../../render/batch.js';
import { floorQuad } from '../../render/geometry.js';

const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const NONE = [0, 0, 0];
const FULL = [1, 1, 1];

export class Joint extends THREE.Group {
  constructor(x = 0, y = 0, z = 0) {
    super();
    this.position.set(x, y, z);
    this.batch = new Batch();
  }

  joint(x, y, z) {
    const child = new Joint(x, y, z);
    this.add(child);
    return child;
  }

  put(material, geometry, at = NONE, { rotation = NONE, scale = FULL } = {}) {
    _m.compose(_p.set(...at), _q.setFromEuler(_e.set(...rotation)), _s.set(...scale));
    this.batch.put(material, geometry.applyMatrix4(_m));
  }

  seal() {
    for (const child of this.children) if (child instanceof Joint) child.seal();
    this.batch.addTo(this);
    return this;
  }
}

// 발밑의 둥근 그림자. 엔티티가 바닥에 떠 있지 않고 서 있는 것처럼 보이게 한다
export function groundShadow(materials, w, d, z = 0) {
  return new THREE.Mesh(floorQuad(w, d, 0, 0.008, z), materials.shadow(0.6));
}
