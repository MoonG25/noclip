import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const down = -Math.PI / 2;
const ivory = 0xe1d7bb;
const metal = 0x474843;

// 314호의 문은 손잡이와 번호판이 실내 쪽에만 달려 있다.
export function lobby(b) {
  const { lv, r } = b;
  const hall = lv.hall;
  if (!hall) return;
  const { x0, y0, w, h } = hall;
  const s = lv.S;
  const X = x0 * s,
    Z = y0 * s;
  let chair = null;
  for (const [x, z] of lv.pillars) {
    b.box('wood', 0x736754, x, 0.065, z, 0.64, 0.13, 0.64);
    b.box('solid', 0xaba392, x, 2.94, z, 0.68, 0.12, 0.68);
    b.shade(x, z, 2.1, 2.1);
    if (x <= X || z <= Z || x >= X + w * s || z >= Z + h * s) continue;
    b.flat('plate', ivory, x, 1.63, z + 0.304, 0.46, 0.153);
    if (!chair && !lv.items.some((o) => Math.hypot(o.x - x, o.z - z - 0.98) < 1.1)) chair = { x, z: z + 0.96 };
  }
  // 홀의 일부에만 천장이 낮게 내려온다.
  for (let i = 1; i < w; i++) {
    b.box('solid', 0xbeb896, X + i * s, 2.83, Z + (s * h) / 2, 0.55, 0.34, h * s);
    b.box('solid', 0x958973, X + i * s, 2.66, Z + (s * h) / 2, 0.57, 0.026, h * s);
  }
  b.shot('314호', X + 1.1, Z + h * s - 1.6, X + s * w * 0.64, Z + s * 0.57);
  b.shot('홀', X + w * s - 1.6, Z + h * s - 1.2, X + 2, Z + 2);
  if (chair) {
    const { x, z } = chair;
    lv.colliders.add(x - 0.36, z - 0.36, x + 0.36, z + 0.36);
    b.frame(x, z, -0.15);
    b.shade(0, 0, 1.8, 1.7);
    b.flat('wet', 0xffffdd, 0.42, 0.012, 0.15, 3.9, 3.1, down);
    // 의자만 분리한다. 회전 뒤에도 같은 사각형 안에 있어 길이 달라지지 않는다.
    b.frame();
    const first = b.parts.get('wood').length;
    for (const k of [-1, 1]) {
      for (const j of [-1, 1]) b.box('wood', 0x694332, 0.22 * k, 0.23, 0.21 * j, 0.044, 0.46, 0.045);
      b.box('wood', 0x714137, 0.22 * k, 0.71, -0.19, 0.038, 0.49, 0.036);
    }
    b.box('wood', 0x884f45, 0, 0.47, 0, 0.51, 0.067, 0.49);
    for (let i = 0; i < 4; i++) b.box('wood', 0x7d5447, 0, 0.74 + i * 0.062, -0.21, 0.49, 0.048, 0.032);
    const parts = b.parts.get('wood').splice(first);
    const material = b.material.wood();
    material.vertexColors = true;
    const seat = new THREE.Mesh(mergeGeometries(parts), material);
    parts.forEach((g) => g.dispose());
    seat.position.set(x, 0, z);
    seat.rotation.y = -0.15;
    lv.group.add(seat);
    lv.seat = seat;
    // 두 앞다리가 젖은 장판을 쓸고 간 반원. 판정과 의자 중심은 그대로 둔다.
    const scuffs = new THREE.Group();
    scuffs.position.set(x, .015, z);
    const rubber = new THREE.MeshBasicMaterial({ color: 0x392818, transparent: true, opacity: .48, depthWrite: false });
    for (const start of [.24, 1.91]) {
      const trace = new THREE.Mesh(new THREE.RingGeometry(.286, .316, 24, 1, start, 1.48), rubber);
      trace.rotation.x = down;
      scuffs.add(trace);
    }
    scuffs.visible = false;
    lv.group.add(scuffs);
    lv.scuffs = scuffs;
    b.shot('빈 의자', x - 1.45, z + 2.62, x, z, -0.22);
  }
  let doors = 0;
  const options = [];
  for (const f of lv.lamps) {
    for (let d = 0; d < 4; d++) {
      if (lv.getEdge(f.cx, f.cy, d) !== 1 || lv.reserved.has([f.cx, f.cy, d].join(','))) continue;
      options.push([f.cx, f.cy, d]);
    }
  }
  for (const face of r.shuffle(options)) {
    if (++doors > 18) break;
    b.wall(...face);
    b.box('wood', 0x613d31, 0, 1.07, 0.022, 1.07, 2.14, 0.041);
    b.box('wood', 0xbb9c6c, 0, 1.027, 0.046, 0.92, 2.05, 0.026);
    b.flat('plate', ivory, 0, 1.63, 0.063, 0.43, 0.143);
    b.box('solid', 0x504c42, -0.34, 1, 0.088, 0.052, 0.23, 0.06);
    b.add('solid', 0x90753d, new THREE.SphereGeometry(0.048, 8, 6), -0.34, 0.98, 0.139);
  }
}

function windows(b) {
  const { lv } = b;
  for (const room of lv.rooms) {
    const board = lv.boardSpots[room.id];
    if (!board) continue;
    const wallDir = board.nx ? 3 : 1;
    const count = board.nx ? room.w : room.h;
    for (let i = 0; i < count; i++) {
      const x = room.x0 + (board.nx ? i : 0),
        y = room.y0 + (board.nx ? 0 : i);
      if (lv.getEdge(x, y, wallDir) !== 1 || lv.reserved.has([x, y, wallDir].join(','))) continue;
      b.wall(x, y, wallDir);
      b.box('solid', 0x362f2b, 0, 1.92, 0.035, 3.32, 1.69, 0.067);
      b.flat('lit', room.id % 3 === 0 ? 0x9dbcca : 0x456271, 0, 1.9, 0.072, 3.21, 1.57);
      b.box('wood', 0xb09a80, 0, 1.07, 0.102, 3.49, 0.084, 0.2);
      for (let j = -2; j <= 2; j++) b.box('solid', metal, j * 0.81, 1.927, 0.09, 0.053, 1.57, 0.04);
      for (const cy of [1.79, 2.36]) b.box('solid', metal, 0, cy, 0.094, 3.25, 0.046, 0.042);
      b.flat('stain', 0x584635, 0, 1.93, 0.119, 3.2, 1.58);
      b.box('solid', metal, 0, 2.85, 0.16, 3.72, 0.032, 0.04);
      for (const sign of [-1, 1]) {
        const folds = b.r.int(4, 9);
        for (let k = 0; k < folds; k++) {
          const height = 1.85 + 0.043 * Math.sin(k * 2.1);
          b.add(
            'solid',
            k % 2 ? 0x85877b : 0xb7baa7,
            new THREE.BoxGeometry(0.114, height, 0.02).rotateY(k % 2 ? 0.86 : -0.86),
            sign * (1.69 - k * 0.076),
            2.85 - height / 2,
            0.16,
          );
        }
      }
    }
    const { x, z, nx, nz, top } = board;
    const width = (top - 1.55) / 0.1875;
    b.frame(x, z, Math.atan2(nx, nz));
    b.box('wood', 0x73543e, 0, 3.1 - top, 0.064, width + 0.12, 0.054, 0.14);
    b.box('solid', 0xede1ca, -0.5, 3.15 - top, 0.088, 0.17, 0.026, 0.026);
    b.box('wood', 0x614632, 0, top, 0.041, width + 0.12, 0.05, 0.074);
    for (const sign of [-1, 1]) {
      b.box('wood', 0x764a33, sign * width * 0.31, 2.8, 0.086, width * 0.29, 0.205, 0.16);
      b.box('lit', 0xc4d2cf, sign * width * 0.31, 2.795, 0.179, width * 0.26, 0.094, 0.032);
    }
    for (let i = 0; i < 5; i++) {
      b.flat('exam', ivory, b.r.range(-0.5, 0.5), 0.783 + i * 0.001, 1.02, 0.23, 0.31, down, b.r.range(-0.6, 0.6));
    }
    b.shade(0, 1.02, 2.65, 1.8);
    const depth = (nx ? room.w : room.h) * lv.S;
    const center = ((room.x0 + room.w / 2) * lv.S - x) * nz - ((room.y0 + room.h / 2) * lv.S - z) * nx;
    b.shot('출석부 ' + room.id, center, depth - 2.1, 0, 0.3, -0.09);
    b.shot('교탁 ' + room.id, 0.26, 2.86, 0, 0.35, -0.1);
    b.shot('창가 ' + room.id, center + 2, 0.66, center - 0.7, depth - 0.5, -0.12);
    b.frame();
  }
}

export function classrooms(b) {
  const { lv, r } = b;
  windows(b);
  for (const { x, z, a } of lv.desks || []) {
    b.frame(x, z, a);
    b.shade(0, 0.21, 1.55, 1.91);
    if (r.chance(0.3)) b.flat('exam', ivory, r.range(-0.15, 0.15), 0.743, 0, 0.226, 0.314, down, r.range(-0.42, 0.42));
    if (r.chance(0.11)) b.flat('exam', ivory, 0.32, 0.014, 0.49, 0.226, 0.314, down, r.range(-2, 2));
  }
  b.frame();
}

// 기둥 위의 반원 아치가 끊어지지 않고 반복되는 채광 수조
export function pool(b) {
  const { lv } = b;
  const s = lv.S;
  if (!lv.hall) return;
  const { x0, y0, w, h } = lv.hall;
  const X = x0 * s,
    Z = y0 * s;
  for (let i = 1; i < w; i++) {
    for (let j = 1; j < h; j++) {
      const x = X + i * s,
        z = Z + j * s;
      b.box('tile', 0xf5ffff, x, 1.56, z, 0.76, 0.25, 0.76);
      b.box('tile', 0x2b8597, x, 0.09, z, 0.64, 0.16, 0.64);
      b.box('tile', 0x2b8597, x, -0.16, z, 0.64, 0.056, 0.64);
      for (const axis of [0, 1]) {
        if (axis ? j + 1 >= h : i + 1 >= w) continue;
        const arch = new THREE.TorusGeometry(1.95, 0.232, 8, 28, Math.PI);
        arch.scale(1, 0.805, 1);
        const uv = arch.attributes.uv;
        for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 5, uv.getY(k) * 1.5);
        if (axis) arch.rotateY(Math.PI / 2);
        b.add('tile', 0xd7fafc, arch, x + (axis ? 0 : 2), 1.61, z + (axis ? 2 : 0));
      }
    }
  }
  const lane = X + (Math.floor(w / 2) + 0.5) * s;
  for (let j = 0; j < h; j++) {
    const z = Z + (j + 0.5) * s;
    b.box('solid', 0x789697, lane, 3.351, z, 2.72, 0.075, 3.9);
    b.flat('lit', new THREE.Color(3.8, 4.3, 4.4), lane, 3.303, z, 2.52, 3.79, Math.PI / 2);
    for (let a = -1; a <= 1; a++) b.box('solid', 0x96a8a7, lane, 3.28, z + a * 0.96, 2.69, 0.066, 0.046);
    b.box('solid', 0x96a8a7, lane, 3.28, z, 0.05, 0.066, 3.89);
    lv.lamps[(y0 + j) * lv.W + x0 + Math.floor(w / 2)].watts = 3.05;
    b.flat('bloom', 0x89eaf8, lane, -0.308, z, 4, 4, down);
  }
  b.shot('채광 수조', lane, Z + h * s - 0.89, lane - 0.28, Z + 0.3, 0.1);
  b.shot('아치', X + 1.08, Z + 1.25, X + w * s - 1.96, Z + h * s - 2, 0.05);
  b.shot('물가', X + w * s - 1.18, Z + 1.67, lane, Z + h * s - 2, 0.04);
}

export function station(b) {
  const { lv, r } = b;
  const blades = Array.from({ length: 7 }, (_, i) =>
    new THREE.BoxGeometry(0.995, 0.336, 0.045)
      .rotateX(0.28)
      .translate(0.582, 0.12, 0)
      .rotateZ((i * 2 * Math.PI) / 7),
  );
  const rotors = mergeGeometries(blades);
  blades.forEach((g) => g.dispose());
  const iron = new THREE.MeshPhongMaterial({ color: 0x372b24, specular: 0x867161, shininess: 14 });
  lv.fans = [];
  const rooms = [...lv.rooms].sort((a, c) => c.w * c.h - a.w * a.h);
  for (const room of rooms) {
    for (let i = 1; i < room.w; i++) {
      const x = (room.x0 + i) * lv.S,
        z = room.y0 * lv.S,
        depth = room.h * lv.S;
      b.box('solid', metal, x, 3.49, z + depth / 2, 0.27, 0.22, depth);
      for (let bundle = 0; bundle < 4; bundle++) {
        const path = [];
        const xx = x + bundle * 0.074;
        for (let j = 0; j <= room.h; j++) {
          path.push(new THREE.Vector3(xx, 3.4, z + j * lv.S));
          if (j < room.h)
            path.push(new THREE.Vector3(xx + r.range(-0.3, 0.36), r.range(2.27, 3.24), z + (j + 0.5) * lv.S));
        }
        b.add(
          'solid',
          bundle === 1 ? 0x692817 : 0x1e1c17,
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), room.h * 12, 0.032, 5),
          0,
          0,
          0,
        );
      }
    }
  }
  // 변압기와 겹치지 않는 벽에 저속 환기 팬. 붉은 작업등은 정상등 판정에 영향을 주지 않는다.
  let count = 0;
  for (const room of rooms) {
    const options = [];
    for (let x = room.x0; x < room.x0 + room.w; x++)
      for (let y = room.y0; y < room.y0 + room.h; y++) {
        for (let d = 0; d < 4; d++) {
          if (lv.getEdge(x, y, d) !== 1 || lv.reserved.has([x, y, d].join(','))) continue;
          const c = lv.center(x, y);
          if (lv.boxes?.some((p) => Math.abs(p.x - c.x) < 2 && Math.abs(p.z - c.z) < 2)) continue;
          options.push([x, y, d]);
        }
      }
    if (!options.length) continue;
    const [cx, cy, d] = r.pick(options);
    b.wall(cx, cy, d);
    b.box('solid', 0x201e1b, 0, 1.58, 0.025, 2.65, 2.65, 0.05);
    b.add('lit', 0xaf2710, new THREE.CircleGeometry(1.16, 40), 0, 1.58, 0.055);
    b.add('solid', 0x95846b, new THREE.TorusGeometry(1.16, 0.08, 8, 40), 0, 1.58, 0.158);
    const fan = new THREE.Mesh(rotors, iron);
    fan.position.set(0, 1.58, 0.121).applyMatrix4(b.origin);
    fan.quaternion.setFromRotationMatrix(b.origin);
    lv.group.add(fan);
    lv.fans.push(fan);
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 10; i++) {
        b.add(
          'solid',
          i % 2 ? 0x141612 : 0xc9903e,
          new THREE.BoxGeometry(0.118, 0.194, 0.024).rotateZ(-0.32),
          sign * (0.067 + i * 0.126),
          0.18,
          0.072,
        );
      }
      for (const y of [0.42, 2.76]) b.box('solid', 0x997e50, 1.18 * sign, y, 0.067, 0.068, 0.068, 0.036);
    }
    b.add('solid', 0x262325, new THREE.CylinderGeometry(0.284, 0.285, 0.166, 20).rotateX(Math.PI / 2), 0, 1.58, 0.119);
    for (let i = -7; i <= 7; i++) b.box('solid', 0x564e43, i * 0.149, 1.58, 0.214, 0.019, 2.41, 0.019);
    b.flat('lit', new THREE.Color(6, 0.12, 0.04), 0, 3.04, 0.17, 0.87, 0.075);
    b.flat('bloom', 0xff441e, 0, 2.99, 0.27, 3.41, 2.26);
    b.flat('bloom', 0x9b230c, 0, 0.012, 1.5, 4, 3.6, down);
    b.shot('환기실 ' + count, 1.3, 5.68, -0.81, 0.4, -0.05);
    b.shot('환기 팬 ' + count, -0.58, 3.52, 0.31, 0.45, 0.062);
    if (count === 0) {
      const light = new THREE.PointLight(0xff300d, 6.9, 8.2, 1.66);
      light.position.set(0, 2.61, 1.08).applyMatrix4(b.origin);
      lv.group.add(light);
    }
    b.frame();
    if (++count >= 3) break;
  }
}
