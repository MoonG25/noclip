// 지오메트리 도우미: 만들기, 월드 좌표 UV, 합치기
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _q = new THREE.Quaternion();

// 월드 좌표 기준 UV. 길이가 다른 벽끼리도 무늬가 이어진다
export function worldUV(geometry, su, sv = su, ou = 0, ov = 0) {
  const { position, normal, uv } = geometry.attributes;
  const p = position.array;
  const n = normal.array;
  const out = uv.array;
  for (let i = 0, k = 0; k < p.length; i += 2, k += 3) {
    const nx = Math.abs(n[k]);
    const ny = Math.abs(n[k + 1]);
    const nz = Math.abs(n[k + 2]);
    const flat = ny > nx && ny > nz; // 바닥·천장
    const side = !flat && nx > nz; // x 쪽을 보는 면
    const u = side ? p[k + 2] : p[k];
    const v = flat ? p[k + 2] : p[k + 1];
    out[i] = (u - ou) * su;
    out[i + 1] = (v - ov) * sv;
  }
  return geometry;
}

export const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
// 바닥에 눕힌 판 / 천장에서 내려다보는 판
export const floorQuad = (w, d, x = 0, y = 0, z = 0) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z);
export const ceilingQuad = (w, d, x = 0, y = 0, z = 0) => new THREE.PlaneGeometry(w, d).rotateX(Math.PI / 2).translate(x, y, z);

// 두 점을 잇는 원기둥 (배관, 사다리)
export function tube(a, b, radius) {
  _dir.subVectors(b, a);
  const g = new THREE.CylinderGeometry(radius, radius, _dir.length(), 8);
  g.applyQuaternion(_q.setFromUnitVectors(UP, _dir.normalize()));
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

// 모든 정점에 같은 색을 칠한다 (rgb 또는 rgba)
export function paintVertices(geometry, color) {
  const count = geometry.attributes.position.count;
  const data = new Float32Array(count * color.length);
  for (let i = 0; i < data.length; i++) data[i] = color[i % color.length];
  geometry.setAttribute('color', new THREE.BufferAttribute(data, color.length));
  return geometry;
}

// 속성 구성이 같은 지오메트리들을 하나로 합친다
export function mergeGeometries(list) {
  if (list.length === 1) return list[0];
  let vertices = 0;
  let indices = 0;
  for (const g of list) {
    vertices += g.attributes.position.count;
    indices += g.index.count;
  }
  const merged = new THREE.BufferGeometry();
  for (const [name, { itemSize }] of Object.entries(list[0].attributes)) {
    const data = new Float32Array(vertices * itemSize);
    let at = 0;
    for (const g of list) {
      data.set(g.attributes[name].array, at);
      at += g.attributes[name].array.length;
    }
    merged.setAttribute(name, new THREE.BufferAttribute(data, itemSize));
  }
  const index = new (vertices > 65535 ? Uint32Array : Uint16Array)(indices);
  let at = 0;
  let base = 0;
  for (const g of list) {
    const src = g.index.array;
    for (let i = 0; i < src.length; i++) index[at++] = src[i] + base;
    base += g.attributes.position.count;
  }
  return merged.setIndex(new THREE.BufferAttribute(index, 1));
}
