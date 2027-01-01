import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 손전등을 코앞에서 비춰도 유약 아래의 안료가 남도록 입사광에만 완만한 상한을 둔다.
export function softLight(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
    #ifndef GLAZE_LIMIT
      #define GLAZE_LIMIT 9.0
    #endif
    vec3 pigment = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
    vec3 radiance = pigment / max(diffuseColor.rgb, vec3(.0004));
    float peak = max(max(radiance.r, radiance.g), radiance.b);
    vec3 shine = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
    outgoingLight = totalEmissiveRadiance + pigment / (1.0 + .83 * peak)
                    + shine / (1.0 + GLAZE_LIMIT * max(max(shine.r, shine.g), shine.b));
    #include <opaque_fragment>
  `);
}

// Organic profiles run from the bottom up, with an off-centre ridge on the back.
export function segment(radii, length, bow = 0) {
  const g = new THREE.LatheGeometry(
    radii.map((radius, i) => new THREE.Vector2(radius, length * (i / (radii.length - 1) - 1))),
    12,
  );
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i),
      x = p.getX(i);
    const v = p.getY(i) / length;
    p.setZ(i, z * (z > 0 ? 0.84 : 1.14) + bow * Math.sin(v * Math.PI));
    p.setX(i, x * (1 + 0.085 * Math.sin(28 * v + x * 21)));
  }
  g.computeVertexNormals();
  return g;
}

function strand(points, radius) {
  const line = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return new THREE.TubeGeometry(line, 7, radius, 5, false);
}

function batch(parent, parts, material) {
  const merged = new THREE.Mesh(mergeGeometries(parts), material);
  for (const part of parts) part.dispose();
  parent.add(merged);
  return merged;
}

export function tendons(hips, skin) {
  const parts = [];
  for (const s of [-1, 1]) {
    for (let j = 0; j < 6; j++) {
      const z = 0.39 + j * 0.055,
        y = 0.035 - j * 0.023;
      const w = (0.131 + j * 0.006) * s;
      parts.push(
        strand(
          [
            [0, y + 0.121, z],
            [w * 0.83, y + 0.078, z - 0.032],
            [w, y, z - 0.042],
            [w * 0.8, y - 0.105, z],
          ],
          0.012,
        ),
      );
    }
    parts.push(
      strand(
        [
          [0, 0.02, 0.73],
          [0.092 * s, -0.12, 0.85],
          [0.036 * s, -0.18, 1.11],
        ],
        0.018,
      ),
    );
  }
  return batch(hips, parts, skin);
}

export function pleats(g) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const angle = Math.atan2(p.getX(i), p.getZ(i));
    const amount = Math.max(0, 1.1 - p.getY(i));
    const wave = Math.sin(16 * angle + p.getY(i) * 0.5);
    const r = 1 + wave * 0.059 * amount;
    p.setXYZ(i, p.getX(i) * r, p.getY(i) + amount * (0.041 * Math.cos(3 * angle) + 0.023 * wave), p.getZ(i) * r);
  }
  g.computeVertexNormals();
  return g;
}

export function dollDetails(doll, porcelain, blue) {
  for (let i = 0; i < 2; i++) {
    const fingers = [];
    for (let j = -2; j <= 1; j++) {
      const x = (j + 0.5) * 0.013;
      fingers.push(
        strand(
          [
            [x, -.071, .009],
            [x * 1.28, -.109, .006],
            [x * 1.66, -.152 + x * x * 36, .016 + j*.006],
          ],
          0.006,
        ),
      );
    }
    batch(doll.wrists[i], fingers, porcelain);
  }
  const ribbon = [];
  for (const s of [-1, 1]) {
    const path = [
      [0, 1.37, 0.147],
      [0.035 * s, 1.28, 0.157],
      [0.075 * s, 1.18, 0.146],
      [0.057 * s, 1.126 + s * 0.026, 0.184],
    ];
    ribbon.push(strand(path, 0.016).scale(1, 1, 0.38).translate(0, 0, 0.093));
  }
  batch(doll.body, ribbon, blue);
}

// 허물이 팔을 내렸을 때 팔꿈치 기준으로 잰 검지, 엄지, 나머지 세 손가락.
export function restingDigits(s) {
  const digits = [];
  if (s < 0) {
    digits.push([[0,-0.52,0],[0.03,-0.63,0],[0.072,-0.76,0.05],
      [0.062,-0.85,0.088],[0.028,-0.884,0.148]]);
    digits.push([[0,-0.53,0],[0.051,-0.57,0.04],[0.076,-0.63,0.078],
      [0.047,-0.68,0.12]]);
    for (let j = 0; j < 3; j++) {
      const x = 0.004 - j * 0.029;
      digits.push([[0,-0.52,0],[x,-0.631,0],[x*1.38,-0.799+j*0.032,0.052],
        [x*1.47,-0.784+j*0.032,0.115],[x,-0.695+j*0.023,0.138]]);
    }
  } else {
    for (const j of [-1,-2,0,1,2]) {
      const len = 0.32 - 0.028*j*j;
      digits.push([[0,-0.51,0],[j*0.021,-0.61,0],[j*0.04,-0.64-len*0.63,0.046],
        [j*0.039+0.02,-0.64-len,0.14]]);
    }
  }
  return digits;
}

// 목의 양쪽 힘줄을 쇄골로 연결하고, 옆구리만 골이 드러나게 한다.
export function breastbone(torso, mat) {
  const parts = [];
  for (const s of [-1, 1]) {
    const side = (pts, radius) => parts.push(strand(pts.map(([x, y, z]) => [x * s, y, z]), radius));
    side([[0.08, 1.02, 0.02], [0.052, 0.87, 0.072], [0.019, 0.68, 0.083]], 0.016);
    side([[0, 0.68, 0.078], [0.13, 0.73 + 0.022*s, 0.044], [0.21, 0.7 + 0.035*s, 0]], 0.024);
    for (let j = 0; j < 5; j++) {
      const y = 0.643 - 0.047 * j, w = 0.231 - 0.022 * j;
      side([[0.016, y, 0.077 - 0.014*j], [0.74*w, y-0.04, 0.043-0.013*j],
        [w, y-0.064, -0.066], [0.8*w, y-0.017, -0.126]], 0.014 - 0.001*j);
    }
  }
  batch(torso, parts, mat);
}

// 추격 첫 프레임에 셰이더 컴파일과 얼굴 업로드가 겹치지 않게 테이프를 넣을 때 준비한다.
const prepared = new WeakSet();
export function* prepareCreature(renderer, scene, camera, target, entity, tex) {
  if (!entity.tex || prepared.has(entity.mesh)) return;
  const previous = renderer.getRenderTarget();
  let materials;
  try {
    renderer.setRenderTarget(target);
    materials = renderer.compile(entity.mesh, camera, scene);
  } finally {
    renderer.setRenderTarget(previous);
  }
  yield;
  for (const m of materials) {
    if (!m.map?.image) continue;
    renderer.initTexture(m.map);
    yield;
  }
  // tex는 읽는 순간 캔버스를 그리는 프록시다. 현재 엔티티의 얼굴만 만든다.
  const kind = entity.cfg.kind;
  const attack = kind === 'hound' ? tex.houndScream : kind === 'doll' ? tex.dollScream : null;
  if (attack) {
    yield;
    renderer.initTexture(attack);
  }
  prepared.add(entity.mesh);
}

// Merge rigid attachments under a joint only, never across the rig's pivots.
export function rigidParts(parent) {
  const groups = new Map();
  for (const m of parent.children) {
    if (!m.isMesh) continue;
    if (!groups.has(m.material)) groups.set(m.material, []);
    groups.get(m.material).push(m);
  }
  for (const [mat, entries] of groups) {
    if (entries.length < 2) continue;
    const pieces = [];
    for (const m of entries) {
      m.updateMatrix();
      pieces.push(m.geometry.applyMatrix4(m.matrix));
      parent.remove(m);
    }
    batch(parent, pieces, mat);
  }
}
