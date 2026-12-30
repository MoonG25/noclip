// 재질별로 지오메트리를 모았다가 재질마다 메시 하나로 합친다. 소품이 몇백 개여도 그리기 호출은 재질 수만큼이다
import * as THREE from 'three';
import { mergeGeometries } from './geometry.js';

export class Batch {
  constructor() {
    this.parts = new Map();
  }

  put(material, ...geometries) {
    const list = this.parts.get(material);
    if (list) list.push(...geometries);
    else this.parts.set(material, geometries);
  }

  addTo(parent) {
    for (const [material, geometries] of this.parts) parent.add(new THREE.Mesh(mergeGeometries(geometries), material));
    this.parts.clear();
    return parent;
  }
}
