// 스마일러의 몸: 빛을 반사하지 않는 검은 형체와, 그 위에 떠 있는 웃는 얼굴.
// 손전등을 비추면 사람 모양의 구멍처럼 보인다
import * as THREE from 'three';
import { additive } from '../../render/materials.js';
import { Joint } from './joint.js';

const BLACK = 0x020203;
const cylinder = (top, bottom, height, segments) => new THREE.CylinderGeometry(top, bottom, height, segments);

export function buildSmiler(materials) {
  const black = materials.get('basic', { color: BLACK });
  const root = new Joint();
  const body = root.joint();
  // 가늘고 긴 다리
  const legs = [-1, 1].map((s) => {
    const hip = body.joint(s * 0.1, 1.0, 0);
    hip.put(black, cylinder(0.06, 0.035, 1.0, 6), [0, -0.5, 0]);
    return hip;
  });
  // 앞으로 굽은 몸통과 목
  const torso = body.joint(0, 1.0, 0);
  torso.put(black, cylinder(0.2, 0.11, 0.8, 8), [0, 0.4, 0], { scale: [1, 1, 0.6] });
  torso.put(black, cylinder(0.05, 0.07, 0.16, 6), [0, 0.86, 0]);
  // 무릎까지 늘어진 팔. 끝은 손가락처럼 갈라진다
  const arms = [-1, 1].map((s) => {
    const shoulder = torso.joint(s * 0.22, 0.76, 0);
    shoulder.put(black, cylinder(0.04, 0.025, 1.05, 6), [0, -0.52, 0]);
    for (const f of [-1, 0, 1]) shoulder.put(black, cylinder(0.012, 0.004, 0.2, 4), [f * 0.025, -1.12, 0], { rotation: [0, 0, f * 0.18] });
    return shoulder;
  });
  const head = torso.joint(0, 1.02, 0.04);
  head.put(black, new THREE.SphereGeometry(0.2, 12, 10), undefined, { scale: [1, 1.15, 0.9] });
  root.seal();
  return { root, legs, torso, arms, head, ...buildFace(materials, head) };
}

function buildFace(materials, head) {
  // 얼굴 뒤의 어둠: 머리보다 넓은 웃음이 검은 바탕 위에 떠 있게 한다 (작은 머리가 웃음 사이로 비치지 않게)
  const shade = materials.create('basic', { color: BLACK, alphaMap: 'shade', transparent: true, depthWrite: false });
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.8), shade);
  backdrop.position.set(0, -0.04, 0.245);
  backdrop.renderOrder = 9;
  // 안개에 묻히지 않고 가산 혼합으로 빛난다 (검은 부분은 보이지 않는다).
  // 색을 1보다 크게 줘서 어둠 속에서 하얗게 타오르게 한다. 웃음은 머리보다 넓다
  const grin = materials.create('basic', { ...additive, map: 'smile', fog: false });
  grin.color.setRGB(1.7, 1.65, 1.5);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.675), grin);
  face.position.set(0, -0.04, 0.26);
  face.renderOrder = 10;
  const halo = materials.glow(0xfff2d0, 1.3, 0.12);
  halo.position.set(0, -0.02, 0.15);
  head.add(backdrop, face, halo);
  return { face, grin, shade, halo };
}
