// 인형의 몸: 구체 관절이 드러난 도자기 인형. 종 모양 드레스, 흰 양말과 검은 구두, 양 갈래로 땋은 머리
import * as THREE from 'three';
import { TAU } from '../../core/math.js';
import { Joint, groundShadow } from './joint.js';
import { limb } from './tube.js';

const HEAD_R = 0.23;
const FACE_FRONT = Math.PI / 2;

const sphere = (r, w, h) => new THREE.SphereGeometry(r, w, h);
const cylinder = (top, bottom, height, segments) => new THREE.CylinderGeometry(top, bottom, height, segments);

export function buildDoll(materials) {
  const lambert = (params) => materials.get('lambert', params);
  const mats = {
    porcelain: lambert({ color: 0xe6d8c6 }),
    dress: lambert({ map: 'dress', side: THREE.DoubleSide }),
    hair: lambert({ map: 'hair' }),
    sock: lambert({ color: 0xe6e0d4 }),
    shoe: lambert({ color: 0x141010 }),
    ribbon: lambert({ color: 0x7a1a22 }),
    face: materials.create('lambert', { map: 'dollFace', emissive: 0x2a2520 }),
  };
  const root = new Joint();
  const body = root.joint();
  const legs = [-1, 1].map((s) => buildLeg(body, s, mats));
  buildDress(body, mats);
  const arms = [-1, 1].map((s) => buildArm(body, s, mats));
  const head = buildHead(body, mats);
  root.seal();
  // 어둠 속에서 유리눈만 반짝인다
  const glints = [-1, 1].map((s) => {
    const phi = FACE_FRONT + s * 0.38;
    const glint = materials.glow(0xdde8ff, 0.045, 0.55);
    glint.position.set(-Math.cos(phi) * HEAD_R * 1.04, 0.002, Math.sin(phi) * HEAD_R * 1.04);
    head.add(glint);
    return glint;
  });
  root.add(groundShadow(materials, 1.1, 1.1));
  return { root, body, legs, arms, head, face: mats.face, glints };
}

function buildLeg(body, s, { porcelain, sock, shoe }) {
  const hip = body.joint(s * 0.09, 0.95, 0);
  hip.put(porcelain, cylinder(0.055, 0.045, 0.45, 8), [0, -0.225, 0]);
  hip.put(porcelain, sphere(0.05, 8, 6), [0, -0.47, 0]);
  const knee = hip.joint(0, -0.47, 0);
  knee.put(sock, cylinder(0.045, 0.038, 0.42, 8), [0, -0.21, 0]);
  knee.put(shoe, new THREE.BoxGeometry(0.09, 0.07, 0.17), [0, -0.45, 0.03]);
  return { hip, knee };
}

// 종 모양 치마, 레이스 밑단, 윗옷과 깃, 목의 리본
function buildDress(body, { dress, sock, ribbon }) {
  body.put(dress, limb([[0.4, 0.42], [0.37, 0.55], [0.29, 0.76], [0.2, 0.93], [0.15, 1.03]], 14));
  body.put(dress, new THREE.TorusGeometry(0.4, 0.035, 6, 20), [0, 0.43, 0], { rotation: [Math.PI / 2, 0, 0] });
  body.put(dress, cylinder(0.13, 0.15, 0.36, 12), [0, 1.2, 0]);
  body.put(sock, cylinder(0.15, 0.2, 0.04, 16), [0, 1.39, 0]);
  for (const s of [-1, 1]) {
    body.put(ribbon, new THREE.ConeGeometry(0.035, 0.07, 6), [s * 0.04, 1.37, 0.14], { rotation: [0, 0, (s * Math.PI) / 2] });
  }
  body.put(ribbon, sphere(0.02, 6, 4), [0, 1.37, 0.15]);
}

// 팔: 부푼 소매, 어깨·팔꿈치·손목 구체 관절
function buildArm(body, s, { dress, porcelain }) {
  body.put(dress, sphere(0.085, 10, 8), [s * 0.19, 1.33, 0], { scale: [1, 0.9, 1] });
  const shoulder = body.joint(s * 0.19, 1.31, 0);
  shoulder.put(porcelain, cylinder(0.04, 0.036, 0.28, 8), [0, -0.16, 0]);
  shoulder.put(porcelain, sphere(0.042, 8, 6), [0, -0.31, 0]);
  const elbow = shoulder.joint(0, -0.31, 0);
  elbow.put(porcelain, cylinder(0.036, 0.03, 0.26, 8), [0, -0.14, 0]);
  elbow.put(porcelain, sphere(0.03, 6, 5), [0, -0.28, 0]);
  elbow.put(porcelain, sphere(0.045, 8, 6), [0, -0.33, 0.01], { scale: [0.75, 1.3, 0.45] });
  return { shoulder, elbow };
}

function buildHead(body, { porcelain, face, hair, ribbon }) {
  body.put(porcelain, cylinder(0.04, 0.05, 0.12, 8), [0, 1.45, 0]);
  body.put(porcelain, sphere(0.045, 8, 6), [0, 1.5, 0]);
  const head = body.joint(0, 1.69, 0);
  head.put(face, sphere(HEAD_R, 28, 18));
  // 머리카락: 얼굴 쪽만 비운 반구 + 정수리
  const open = 1.45;
  head.put(hair, new THREE.SphereGeometry(HEAD_R + 0.012, 20, 12, FACE_FRONT + open / 2, TAU - open, 0, Math.PI * 0.78));
  head.put(hair, new THREE.SphereGeometry(HEAD_R + 0.014, 20, 6, 0, TAU, 0, Math.PI * 0.27));
  // 양 갈래 땋은 머리
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      head.put(hair, sphere(0.05 - i * 0.004, 8, 6), [s * (HEAD_R + i * 0.008), -0.06 - i * 0.065, -0.03]);
    }
    head.put(ribbon, new THREE.TorusGeometry(0.03, 0.012, 5, 10), [s * (HEAD_R + 0.06), -0.52, -0.03], { rotation: [Math.PI / 2, 0, 0] });
  }
  return head;
}
