import * as THREE from 'three';
import { blobShadow } from './shadow.js';
import { rigidParts, tendons } from '../../horror/creatures/sculpt.js';
import { dressHound, houndLocks, skull } from '../../horror/creatures/houndAnatomy.js';
export const ARM_UP = -0.25; // 위팔: 살짝 앞으로
export const ARM_FORE = 0.35; // 아래팔: 뒤로 꺾여 바닥을 짚는다
export const LEG_UP = -0.35; // 허벅지: 앞·아래로
export const LEG_KNEE = 0.75; // 정강이: 뒤·아래로
export const HEAD_X = 0.3; // 고개를 떨군 기본 각도
export const HIPS = new THREE.Vector3(0, 0.98, -0.45);

// 척추 곡선(y-z 평면)을 따라 단면 크기가 변하는 몸통. 등뼈 장식을 위해 곡선과 반지름 함수도 돌려준다
function bodyTube(points, radii, segs = 56, radial = 16, vRepeat = 3) {
  const curve = new THREE.CatmullRomCurve3(points);
  const R = (t) => {
    const f = t * (radii.length - 1);
    const i = Math.min(radii.length - 2, Math.floor(f));
    const k = f - i;
    const s = k * k * (3 - 2 * k);
    return [radii[i][0] + (radii[i + 1][0] - radii[i][0]) * s, radii[i][1] + (radii[i + 1][1] - radii[i][1]) * s];
  };
  const S = new THREE.Vector3(1, 0, 0);
  const frame = (t) => {
    const P = curve.getPoint(t);
    const T = curve.getTangent(t);
    const U = new THREE.Vector3().crossVectors(T, S).normalize();
    return { P, U };
  };
  const pos = [];
  const nor = [];
  const uv = [];
  const idx = [];
  const n = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const { P, U } = frame(t);
    const [rx, ry] = R(t);
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      pos.push(P.x + S.x * c * rx + U.x * s * ry, P.y + S.y * c * rx + U.y * s * ry, P.z + S.z * c * rx + U.z * s * ry);
      n.set(S.x * c * ry + U.x * s * rx, S.y * c * ry + U.y * s * rx, S.z * c * ry + U.z * s * rx).normalize();
      nor.push(n.x, n.y, n.z);
      uv.push(j / radial, t * vRepeat);
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      const b = a + radial + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return { geometry: g, frame, R };
}

// 근육 윤곽이 있는 팔다리 마디. profile: [반지름, y] (y는 -길이 ~ 0)
function limb(profile) {
  return new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    10,
  );
}



export function* buildHound(tex) {
  const rig = new HoundBody();
  rig.root = yield* rig._build(tex);
  return rig;
}

class HoundBody {
  *_build(tex) {
    const root = new THREE.Group();
    // 기준점(AI 위치·충돌 중심)이 어깨 근처에 오도록 몸 전체를 뒤로 민다. 머리가 먼저 닿는다
    const g = new THREE.Group();
    g.position.z = -0.45;
    root.add(g);
    const skin = new THREE.MeshPhongMaterial({ map: tex.houndSkin, color: 0xb6aaa0, side: THREE.DoubleSide, specular: 0x432f28, shininess: 27 });
    yield;
    const nail = new THREE.MeshLambertMaterial({ color: 0x1a1212 });
    const hairMat = new THREE.MeshPhongMaterial({ color: 0x100d0e, specular: 0x14100e, shininess: 32 });
    // 인형처럼 얼굴은 약하게 스스로 빛나게 해서 어두운 곳에서도 읽히게 한다
    this.faceMat = new THREE.MeshPhongMaterial({ map: tex.houndFace, vertexColors:true, emissive: 0x0e0b0b, specular:0x191213 });
    yield;
    const add = (parent, geo, mat, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    };
    const pivot = (parent, x, y, z) => {
      const p = new THREE.Group();
      p.position.set(x, y, z);
      parent.add(p);
      return p;
    };

    // 몸통 전체는 엉덩이를 축으로 붙어 있다. 점프스케어 때는 앞발을 들고 일어선다
    const hips = pivot(g, HIPS.x, HIPS.y, HIPS.z);
    this.hips = hips;
    const V = (y, z) => new THREE.Vector3(0, y, z);
    const tube = bodyTube(
      [V(-0.05, -0.13), V(0.01, 0), V(0.05, 0.23), V(-0.01, 0.48), V(-0.12, 0.71), V(-0.19, 0.88), V(-0.23, 1.03), V(-0.27, 1.13)],
      [
        [0.09, 0.08],
        [0.15, 0.13],
        [0.105, 0.095],
        [0.15, 0.15],
        [0.17, 0.13],
        [0.075, 0.08],
        [0.055, 0.06],
        [0.05, 0.055],
      ],
    );
    add(hips, tube.geometry, skin);
    add(hips, new THREE.SphereGeometry(0.1, 12, 10), skin, 0, -0.05, -0.13).scale.set(1, 0.85, 0.85);
    // 피부 밑으로 드러난 등뼈와 견갑골
    for (let i = 0; i < 14; i++) {
      const t = 0.08 + i * 0.04;
      const { P, U } = tube.frame(t);
      const ry = tube.R(t)[1];
      add(hips, new THREE.SphereGeometry(0.02, 6, 4), skin, P.x + U.x * ry * 0.93, P.y + U.y * ry * 0.93, P.z + U.z * ry * 0.93);
    }
    {
      const { P, U } = tube.frame(0.55);
      for (const s of [-1, 1]) {
        const b = add(hips, new THREE.SphereGeometry(1, 10, 6), skin, P.x + s * 0.085, P.y + U.y * 0.1, P.z + U.z * 0.1);
        b.scale.set(0.065, 0.025, 0.09);
        b.rotation.z = s * 0.35;
      }
    }

    rigidParts(hips);
    yield;
    this.ribs = tendons(hips, skin);
    yield;
    // 앞다리: 사람 팔. 팔꿈치가 뒤로 꺾여 손바닥으로 바닥을 짚는다
    this.arms = [];
    for (const s of [-1, 1]) {
      const sh = pivot(hips, s * 0.15, -0.16, 0.73);
      sh.rotation.x = ARM_UP;
      add(sh, new THREE.SphereGeometry(0.058, 10, 8), skin);
      add(sh, limb([[0.034, -0.4], [0.042, -0.32], [0.05, -0.16], [0.056, -0.05], [0.05, 0]]), skin);
      const el = pivot(sh, 0, -0.4, 0);
      el.rotation.x = ARM_FORE;
      add(el, new THREE.SphereGeometry(0.038, 8, 6), skin);
      add(el, limb([[0.024, -0.38], [0.03, -0.3], [0.04, -0.12], [0.037, 0]]), skin);
      const wr = pivot(el, 0, -0.38, 0);
      this._hand(wr, skin, add, s);
      rigidParts(wr);
      rigidParts(sh);
      rigidParts(el);
      this.arms.push({ sh, el, wr });
      yield;
    }

    // 뒷다리: 엉덩이가 높이 들린 채 발바닥으로 선다 (엉덩이 축과 따로 움직인다)
    this.legs = [];
    for (const s of [-1, 1]) {
      const hip = pivot(g, s * 0.11, 0.95, -0.45);
      hip.rotation.x = LEG_UP;
      add(hip, limb([[0.045, -0.47], [0.055, -0.4], [0.07, -0.24], [0.075, -0.1], [0.065, 0]]), skin);
      const kn = pivot(hip, 0, -0.47, 0);
      kn.rotation.x = LEG_KNEE;
      add(kn, new THREE.SphereGeometry(0.05, 8, 6), skin);
      add(kn, limb([[0.028, -0.47], [0.034, -0.4], [0.05, -0.22], [0.055, -0.1], [0.045, 0]]), skin);
      const an = pivot(kn, 0, -0.47, 0);
      this._foot(an, skin, nail, add);
      rigidParts(an);
      rigidParts(kn);
      this.legs.push({ hip, kn, an });
      yield;
    }

    // 고개를 떨군 머리와 얼굴을 덮은 긴 머리카락
    const head = pivot(hips, 0, -0.29, 1.2);
    head.rotation.x = HEAD_X;
    this.head = head;
    // 얼굴이 화면에서 읽히도록 머리를 키운다
    const face = pivot(head, 0, 0, 0);
    face.scale.setScalar(1.7);
    const SC = new THREE.Vector3(0.87, 1.1, 0.95);
    add(face, skull(), this.faceMat).scale.copy(SC);
    const front = Math.PI / 2;
    const win = 1.2;
    add(face, new THREE.SphereGeometry(0.106, 20, 12, front + win / 2, Math.PI * 2 - win, 0, Math.PI * 0.62), hairMat).scale.copy(SC);
    add(face, new THREE.SphereGeometry(0.109, 28, 10, 0, Math.PI * 2, 0, Math.PI * 0.29), hairMat).scale.copy(SC);
    yield;
    this.hair = yield* houndLocks(this, face, hairMat);
    yield;
    yield* dressHound(this,root,face,skin,blobShadow,tex);
    root.add(blobShadow(tex, 2.25, 2.95, -0.68));
    root.scale.setScalar(1.15);
    return root;
  }

  _hand(parent, skin, add, s) {
    add(parent, new THREE.SphereGeometry(0.03, 6, 5), skin);
    add(parent, new THREE.SphereGeometry(0.045, 8, 6), skin, 0, -0.012, 0.035).scale.set(1, 0.32, 1.15);
    const th = add(parent, new THREE.CylinderGeometry(0.009, 0.007, 0.06, 5), skin, -s * 0.045, -0.02, 0.06);
    th.rotation.set(Math.PI / 2, 0, s * 0.6);
  }

  _foot(parent, skin, nail, add) {
    add(parent, new THREE.SphereGeometry(0.035, 6, 5), skin);
    add(parent, new THREE.SphereGeometry(1, 10, 6), skin, 0, -0.04, 0.05).scale.set(0.045, 0.028, 0.11);
    for (let t = 0; t < 5; t++) {
      const x = -0.03 + t * 0.015;
      add(parent, new THREE.SphereGeometry(0.011 - Math.abs(t - 0.5) * 0.0012, 6, 4), skin, x, -0.05, 0.155 - Math.abs(t - 1) * 0.008);
      const c = add(parent, new THREE.ConeGeometry(0.006, 0.018, 4), nail, x, -0.056, 0.17 - Math.abs(t - 1) * 0.008);
      c.rotation.x = Math.PI / 2 + 0.6;
    }
  }

}
