// 척추 곡선(y-z 평면)을 따라 단면 크기가 변하는 몸통.
// 등뼈 장식을 붙일 수 있게, 곡선 위의 자리(at)와 단면 반지름(radius)도 돌려준다
import * as THREE from 'three';
import { TAU, lerp } from '../../core/math.js';

const SIDE = new THREE.Vector3(1, 0, 0);

export function bodyTube(points, radii, segments = 56, radial = 16, repeat = 3) {
  const curve = new THREE.CatmullRomCurve3(points);

  const radius = (t) => {
    const f = t * (radii.length - 1);
    const i = Math.min(radii.length - 2, Math.floor(f));
    const k = f - i;
    const s = k * k * (3 - 2 * k);
    return [lerp(radii[i][0], radii[i + 1][0], s), lerp(radii[i][1], radii[i + 1][1], s)];
  };
  // point: 곡선 위의 점, up: 등 쪽 방향
  const at = (t) => ({ point: curve.getPoint(t), up: new THREE.Vector3().crossVectors(curve.getTangent(t), SIDE).normalize() });

  const position = [];
  const normal = [];
  const uv = [];
  const index = [];
  const v = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const { point, up } = at(t);
    const [rx, ry] = radius(t);
    for (let j = 0; j <= radial; j++) {
      const c = Math.cos((j / radial) * TAU);
      const s = Math.sin((j / radial) * TAU);
      position.push(...v.copy(point).addScaledVector(SIDE, c * rx).addScaledVector(up, s * ry));
      normal.push(...v.set(0, 0, 0).addScaledVector(SIDE, c * ry).addScaledVector(up, s * rx).normalize());
      uv.push(j / radial, t * repeat);
    }
  }
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      const b = a + radial + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return { geometry, at, radius };
}

// 근육 윤곽이 있는 팔다리 마디. profile: [반지름, y] (y는 -길이 ~ 0)
export const limb = (profile, segments = 10) =>
  new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
  );
