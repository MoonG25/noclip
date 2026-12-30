// 하운드의 몸: 깡마른 살색 인간형. 굽은 등, 길게 늘어진 목, 얼굴을 덮은 긴 검은 머리카락
import * as THREE from 'three';
import { TAU, rand, wrapAngle } from '../../core/math.js';
import { mergeGeometries } from '../../render/geometry.js';
import { Joint, groundShadow } from './joint.js';
import { bodyTube, limb } from './tube.js';

export const ARM_UP = -0.25; // 위팔: 살짝 앞으로
export const ARM_FORE = 0.35; // 아래팔: 뒤로 꺾여 바닥을 짚는다
export const LEG_UP = -0.35; // 허벅지: 앞·아래로
export const LEG_KNEE = 0.75; // 정강이: 뒤·아래로
export const HEAD_X = 0.3; // 고개를 떨군 기본 각도
export const HIPS_Y = 0.98;

const SPINE = [
  [-0.05, -0.13],
  [0.01, 0],
  [0.05, 0.23],
  [-0.01, 0.48],
  [-0.12, 0.71],
  [-0.19, 0.88],
  [-0.23, 1.03],
  [-0.27, 1.13],
];
const GIRTH = [
  [0.09, 0.08],
  [0.15, 0.13],
  [0.105, 0.095],
  [0.15, 0.15],
  [0.17, 0.13],
  [0.075, 0.08],
  [0.055, 0.06],
  [0.05, 0.055],
];
const SKULL = [0.86, 1.06, 0.95];
const FACE_FRONT = Math.PI / 2; // 구 UV 에서 얼굴이 있는 방향

const sphere = (r, w, h) => new THREE.SphereGeometry(r, w, h);
const cylinder = (top, bottom, height, segments) => new THREE.CylinderGeometry(top, bottom, height, segments);

export function buildHound(materials) {
  const skin = materials.get('lambert', { map: 'houndSkin', side: THREE.DoubleSide });
  const nail = materials.get('lambert', { color: 0x1a1212 });
  const hair = materials.get('lambert', { color: 0x0b0908 });
  // 얼굴은 약하게 스스로 빛나게 해서 어두운 곳에서도 읽히게 한다
  const face = materials.create('lambert', { map: 'houndFace', emissive: 0x3a332b });

  const root = new Joint();
  // 기준점(AI 위치·충돌 중심)이 어깨 근처에 오도록 몸 전체를 뒤로 민다. 머리가 먼저 닿는다
  const frame = root.joint(0, 0, -0.45);
  // 몸통 전체는 엉덩이를 축으로 붙어 있다. 점프스케어 때는 앞발을 들고 일어선다
  const hips = frame.joint(0, HIPS_Y, -0.45);
  buildTorso(hips, skin);
  const arms = [-1, 1].map((s) => buildArm(hips, s, skin, nail));
  const legs = [-1, 1].map((s) => buildLeg(frame, s, skin, nail));

  // 고개를 떨군 머리. 얼굴이 화면에서 읽히도록 키운다
  const head = hips.joint(0, -0.29, 1.2);
  head.rotation.x = HEAD_X;
  const skull = head.joint();
  skull.scale.setScalar(1.7);
  const open = 1.2; // 머리카락이 얼굴 쪽으로 열린 각도
  skull.put(face, sphere(0.1, 28, 18), undefined, { scale: SKULL });
  skull.put(hair, new THREE.SphereGeometry(0.106, 20, 12, FACE_FRONT + open / 2, TAU - open, 0, Math.PI * 0.62), undefined, { scale: SKULL });
  skull.put(hair, new THREE.SphereGeometry(0.108, 20, 6, 0, TAU, 0, Math.PI * 0.22), undefined, { scale: SKULL });
  const strands = buildHair(skull, hair);

  root.seal();
  root.add(groundShadow(materials, 1.0, 2.0, -0.2));
  root.scale.setScalar(1.15);
  return { root, hips, arms, legs, head, face, ...strands };
}

function buildTorso(hips, skin) {
  const tube = bodyTube(
    SPINE.map(([y, z]) => new THREE.Vector3(0, y, z)),
    GIRTH,
  );
  hips.put(skin, tube.geometry);
  hips.put(skin, sphere(0.1, 12, 10), [0, -0.05, -0.13], { scale: [1, 0.85, 0.85] });
  // 피부 밑으로 드러난 등뼈와 견갑골
  for (let i = 0; i < 14; i++) {
    const t = 0.08 + i * 0.04;
    const { point, up } = tube.at(t);
    hips.put(skin, sphere(0.02, 6, 4), point.addScaledVector(up, tube.radius(t)[1] * 0.93).toArray());
  }
  const { point, up } = tube.at(0.55);
  point.addScaledVector(up, 0.1);
  for (const s of [-1, 1]) {
    hips.put(skin, sphere(1, 10, 6), [s * 0.085, point.y, point.z], { scale: [0.065, 0.025, 0.09], rotation: [0, 0, s * 0.35] });
  }
}

// 앞다리: 사람 팔. 팔꿈치가 뒤로 꺾여 손바닥으로 바닥을 짚는다
function buildArm(hips, s, skin, nail) {
  const shoulder = hips.joint(s * 0.15, -0.16, 0.73);
  shoulder.rotation.x = ARM_UP;
  shoulder.put(skin, sphere(0.058, 10, 8));
  shoulder.put(skin, limb([[0.034, -0.4], [0.042, -0.32], [0.05, -0.16], [0.056, -0.05], [0.05, 0]]));
  const elbow = shoulder.joint(0, -0.4, 0);
  elbow.rotation.x = ARM_FORE;
  elbow.put(skin, sphere(0.038, 8, 6));
  elbow.put(skin, limb([[0.024, -0.38], [0.03, -0.3], [0.04, -0.12], [0.037, 0]]));
  const wrist = elbow.joint(0, -0.38, 0);
  buildHand(wrist, s, skin, nail);
  return { shoulder, elbow, wrist };
}

function buildHand(wrist, s, skin, nail) {
  const bent = (extra) => ({ rotation: [Math.PI / 2 + extra, 0, 0] });
  wrist.put(skin, sphere(0.03, 6, 5));
  wrist.put(skin, sphere(0.045, 8, 6), [0, -0.012, 0.035], { scale: [1, 0.32, 1.15] });
  for (let f = 0; f < 4; f++) {
    const x = -0.027 + f * 0.018;
    wrist.put(skin, cylinder(0.0085, 0.0075, 0.065, 5), [x, -0.02, 0.1], bent(0));
    wrist.put(skin, cylinder(0.0072, 0.006, 0.045, 5), [x, -0.033, 0.145], bent(0.55));
    wrist.put(nail, new THREE.ConeGeometry(0.0065, 0.026, 4), [x, -0.048, 0.168], bent(0.75));
  }
  wrist.put(skin, cylinder(0.009, 0.007, 0.06, 5), [-s * 0.045, -0.02, 0.06], { rotation: [Math.PI / 2, 0, s * 0.6] });
}

// 뒷다리: 엉덩이가 높이 들린 채 발바닥으로 선다 (엉덩이 축과 따로 움직인다)
function buildLeg(frame, s, skin, nail) {
  const hip = frame.joint(s * 0.11, 0.95, -0.45);
  hip.rotation.x = LEG_UP;
  hip.put(skin, limb([[0.045, -0.47], [0.055, -0.4], [0.07, -0.24], [0.075, -0.1], [0.065, 0]]));
  const knee = hip.joint(0, -0.47, 0);
  knee.rotation.x = LEG_KNEE;
  knee.put(skin, sphere(0.05, 8, 6));
  knee.put(skin, limb([[0.028, -0.47], [0.034, -0.4], [0.05, -0.22], [0.055, -0.1], [0.045, 0]]));
  const ankle = knee.joint(0, -0.47, 0);
  ankle.put(skin, sphere(0.035, 6, 5));
  ankle.put(skin, sphere(1, 10, 6), [0, -0.04, 0.05], { scale: [0.045, 0.028, 0.11] });
  for (let t = 0; t < 5; t++) {
    const x = -0.03 + t * 0.015;
    const back = Math.abs(t - 1) * 0.008;
    ankle.put(skin, sphere(0.011 - Math.abs(t - 0.5) * 0.0012, 6, 4), [x, -0.05, 0.155 - back]);
    ankle.put(nail, new THREE.ConeGeometry(0.006, 0.018, 4), [x, -0.056, 0.17 - back], { rotation: [Math.PI / 2 + 0.6, 0, 0] });
  }
  return { hip, knee, ankle };
}

// 머리 아래로 늘어진 가닥들. 머리가 숙여져 있으니 머리 기준 "아래"는 얼굴 쪽으로 기운다.
// 앞머리는 좌우로 나눠 따로 둔다. 일어서거나 덮칠 때 걷히며 얼굴이 드러난다
function buildHair(skull, material) {
  const down = new THREE.Vector3(0, -1, 0);
  const hang = down.clone().applyAxisAngle(new THREE.Vector3(1, 0, 0), -HEAD_X);
  const turn = new THREE.Quaternion();
  const strands = { back: [], left: [], right: [] };
  for (let i = 0; i < 150; i++) {
    const phi = Math.random() * TAU;
    const fringe = Math.abs(wrapAngle(phi - FACE_FRONT)) < 0.62;
    const theta = (fringe ? rand(0.14, 0.3) : rand(0.08, 0.6)) * Math.PI;
    const root = new THREE.Vector3(-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta))
      .multiplyScalar(0.104)
      .multiply(new THREE.Vector3(...SKULL));
    const direction = hang.clone().addScaledVector(root.clone().normalize(), fringe ? 0.35 : 0.22);
    direction.x += rand(-0.12, 0.12);
    direction.z += rand(-0.12, 0.12);
    // 앞머리는 눈을 가리고 입은 드러날 만큼만, 옆·뒤는 길게
    const length = fringe ? rand(0.12, 0.2) : rand(0.28, 0.55);
    const strand = cylinder(0.0045, 0.0015, length, 3).translate(0, -length / 2, 0);
    strand.applyQuaternion(turn.setFromUnitVectors(down, direction.normalize())).translate(root.x, root.y, root.z);
    strands[fringe ? (root.x < 0 ? 'left' : 'right') : 'back'].push(strand);
  }
  const mesh = (list) => new THREE.Mesh(mergeGeometries(list), material);
  const hair = new THREE.Group();
  const fringe = new THREE.Group();
  const fringeL = mesh(strands.left);
  const fringeR = mesh(strands.right);
  fringe.add(fringeL, fringeR);
  hair.add(mesh(strands.back), fringe);
  skull.add(hair);
  return { hair, fringe, fringeL, fringeR };
}
