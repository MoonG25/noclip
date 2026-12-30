// 학교 책상과 의자. 로컬 -z 방향(칠판 쪽)을 바라본다
import * as THREE from 'three';
import { box, mergeGeometries, worldUV } from '../../render/geometry.js';

const WOOD = [
  [0.66, 0.04, 0.48, 0, 0.72, 0], // 상판
  [0.42, 0.035, 0.4, 0, 0.44, 0.52], // 의자 앉는 판
  [0.42, 0.3, 0.03, 0, 0.72, 0.73], // 의자 등받이
];
const METAL = [
  ...legs(0.03, 0.7, 0.29, [-0.2, 0.2]),
  [0.6, 0.12, 0.02, 0, 0.6, -0.22], // 앞 가림판
  ...legs(0.025, 0.44, 0.18, [0.35, 0.7]),
];
// 책상과 의자가 차지하는 네 모서리
const CORNERS = [
  [-0.34, -0.26],
  [0.34, -0.26],
  [-0.34, 0.76],
  [0.34, 0.76],
];

function legs(thick, height, spread, depths) {
  return [-spread, spread].flatMap((x) => depths.map((z) => [thick, height, thick, x, height / 2, z]));
}

const template = (boxes) => mergeGeometries(boxes.map((b) => box(...b)));
const parts = { wood: template(WOOD), metal: template(METAL) };
const _m = new THREE.Matrix4();

export function deskGeometry(part, x, z, angle) {
  _m.makeRotationY(angle).setPosition(x, 0, z);
  return worldUV(parts[part].clone().applyMatrix4(_m), 1.5);
}

// 돌려 놓은 책상을 감싸는 상자
export function deskBounds(x, z, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const xs = CORNERS.map(([lx, lz]) => x + lx * c + lz * s);
  const zs = CORNERS.map(([lx, lz]) => z - lx * s + lz * c);
  return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
}
