import * as T from 'three';
import { workshop } from './shop.js';
import { timing } from './link.js';

export function build(level) {
  const { root, plan, feeds, game } = level;
  const { X } = plan;
  const { box, rod, wire, label, shadow, halo, batch, basic, mesh, rng, grad } = workshop(root, level.seed);
  const ink = 0x191b1d,
    steel = 0x606668,
    bone = 0xd2c9af,
    brass = 0xa47a42;
  const amber = basic(0xffdfa2),
    blue = basic(0xace8ff),
    pale = basic(0x9cbac5),
    green = basic(0x81ffbd);
  const lights = [],
    switches = [],
    screens = [],
    doors = {};
  function light(x, y, z, color, power, range = 9) {
    lights.push({ x, y, z, color, power, range });
  }
  function lamp(x, z, cold = false, y = 3.52) {
    box(x, y + 0.08, z, 1.9, 0.18, 0.49, 'iron');
    for (const s of [-1, 1]) box(x, y - 0.03, z + s * 0.11, 1.7, 0.058, 0.078, cold ? blue : amber);
    light(x, y - 0.21, z, cold ? 0xabdbff : 0xffc681, cold ? 10 : 14);
    halo(x, y - 0.1, z, 1.1, cold ? 0x9cdbff : 0xffdc94, 0.19);
  }
  function screen(x, y, z, w, id, angle = 0) {
    const face = (u, v, d) => [
      x + Math.cos(angle) * u + Math.sin(angle) * d,
      y + v,
      z - Math.sin(angle) * u + Math.cos(angle) * d,
    ];
    const shell = box(...face(0, 0, -0.31), w + 0.205, w * 0.75 + 0.22, 0.58, ink);
    shell.rotation.y = angle;
    box(...face(0, 0, -0.046), w + 0.08, w * 0.75 + 0.08, 0.08, steel).rotation.y = angle;
    feeds.add(id, x, y, z, w, angle);
    if ((z < 51 && z > 48) || z < 26) {
      box(...face(0, -w * 0.375 - 0.162, -0.28), w + 0.3, 0.092, 0.68, 'iron');
      for (const side of [-1, 1]) box(...face(side * w * 0.36, -0.49 * w - 0.16, -0.33), 0.076, 0.26 * w, 0.32, ink);
    }
    const tag = label(...face(0, w * 0.375 + 0.16, 0), w, 0.18, '동기화 중', '#10181c', '#b2eaff', angle);
    screens.push({ id, tag });
    for (let i = 0; i < 3; i++)
      box(
        ...face(w / 2 - 0.06 * i, -w * 0.375 - 0.065, -0.006),
        0.035,
        0.028,
        0.035,
        i === 0 ? green : steel,
      ).rotation.y = angle;
    halo(...face(0, 0, 0.04), w * 1.6, 0x83d9ff, 0.15);
  }
  function consoleDesk(o) {
    const { x, z, w, d, kind } = o,
      sign = kind === 'A' ? -1 : 1;
    const face = z + sign * (d / 2 + 0.002),
      rot = sign < 0 ? Math.PI : 0;
    box(x, 0.48, z, w, 0.96, d, 'wood');
    box(x, 0.99, z, w + 0.06, 0.13, d + 0.045, 'iron');
    box(x, 0.56, face, w * 0.93, 0.62, 0.043, ink);
    for (let k = 0; k < 3; k++) box(x, 0.34 + 0.071 * k, face + sign * 0.025, w * 0.78, 0.029, 0.01, steel);
    const n = Math.floor(w / 0.13) - 3;
    for (let i = 0; i < n; i++) {
      const u = x - w / 2 + 0.1 + i * 0.126;
      box(u, 1.061, z, 0.018, 0.014, 0.41, ink);
      box(u, 1.083, z + rng.range(-0.17, 0.18), 0.084, 0.052, 0.048, i % 5 === 0 ? brass : bone);
      for (let j = 0; j < 3; j++)
        box(u, 1.079, z + sign * (0.247 + j * 0.07), 0.052, 0.04, 0.05, j === 2 && i % 3 === 0 ? amber : ink);
    }
    if (kind === 'bank') return;
    const name = { test: '시험 송출', switch: '화면 전환', A: 'A  송 신', B: 'B  수 신' }[kind];
    const panel = label(x, 1.285, face, w > 0.2 ? Math.min(1.58, w) : w, 0.42, name, '#122830', '#c8f1ff', rot);
    box(x, 1.26, face - sign * 0.083, Math.min(1.65, w), 0.48, 0.16, ink);
    box(x, 0.89, face + sign * 0.024, 0.68, 0.233, 0.052, steel);
    for (let i = 0; i < 2; i++) box(x + (i ? 1 : -1) * 0.295, 0.89, face + sign * 0.065, 0.046, 0.046, 0.046, ink);
    const key = box(x, 0.89, face + sign * 0.076, 0.56, 0.154, 0.13, basic(0xffcd6a));
    key.userData.dynamic = true;
    const bars = [];
    for (let i = 0; i < timing.delay; i++)
      bars.push(box(x + sign * (i - 3) * 0.12, 0.695, face + sign * 0.04, 0.084, 0.091, 0.036, basic(0x303733)));
    switches.push({ kind, name, panel, key, bars, face, sign });
    label(x, 1.76, z - 0.16 * sign, 1.55, 0.4, name, '#e3d5ae', '#1d201e', rot);
    for (const s of [-1, 1])
      rod([x + s * 0.67, 1, z - 0.18 * sign], [x + s * 0.67, 1.97, z - 0.18 * sign], 0.022, steel);
    light(x, 1.95, face + sign * 0.48, 0x87dfff, 2, 4);
  }
  const seat = new T.Group();
  root.add(seat);
  function chair(x, z, parent = root) {
    for (const i of [-1, 1])
      for (const j of [-1, 1])
        rod([x + i * 0.254, 0, z + j * 0.25], [x + i * 0.211, 0.51, z + j * 0.204], 0.022, steel, parent);
    box(x, 0.49, z, 0.545, 0.056, 0.504, 'wood', parent);
    for (const i of [-1, 1]) rod([x + i * 0.21, 0.44, z - 0.21], [x + i * 0.21, 1, z - 0.29], 0.022, steel, parent);
    box(x, 0.877, z - 0.282, 0.553, 0.225, 0.05, 'wood', parent).rotation.x = -0.11;
  }
  function cameraRig(x, y, z, angle, tripod = false) {
    const p = (u, v, d) => [
      x + Math.cos(angle) * u + Math.sin(angle) * d,
      y + v,
      z - Math.sin(angle) * u + Math.cos(angle) * d,
    ];
    box(...p(0, 0, 0), 0.49, 0.42, 0.84, 'iron').rotation.y = angle;
    rod(p(0, 0, 0.34), p(0, 0, 0.63), 0.17, ink);
    rod(p(0, 0, 0.631), p(0, 0, 0.65), 0.115, 0x405d68);
    box(...p(0, 0.29, -0.24), 0.3, 0.186, 0.28, ink).rotation.y = angle;
    for (let i = 0; i < 7; i++) box(...p(0.249, 0.025, -0.32 + i * 0.048), 0.012, 0.164, 0.022, ink).rotation.y = angle;
    if (tripod) {
      rod([x, 0.55, z], [x, y - 0.1, z], 0.071, steel);
      for (let i = 0; i < 3; i++)
        rod([x, 0.96, z], p(Math.cos(i * 2.095) * 0.54, -y, Math.sin(i * 2.095) * 0.54), 0.035, steel);
      wire([p(0, 0, -0.44), p(0, -0.75, -0.65), p(0.3, -y, -0.44), p(1, -y, 0.14), p(3, -y, -0.51)]);
    }
  }
  box(12, -0.1, 30, 24, 0.2, 60, 'tile');
  box(12, 4.08, 51, 20, 0.16, 18, 'foam');
  box(12, 10, 32, 20, 0.22, 20, ink);
  box(10, 5.87, 13, 16, 0.18, 24, ink);
  for (let z = 42; z < 60; z += 2) box(12, 3.945, z, z >= 49 ? 10 : 20, 0.08, 0.07, steel);
  for (const o of plan.boxes) {
    const { x, z, w, d, h, kind: k } = o;
    shadow(x, z, w + 1.45, d + 1.45);
    if (['switch', 'test', 'bank', 'A', 'B'].includes(k)) {
      consoleDesk(o);
      continue;
    }
    if (['chair', 'seat'].includes(k)) {
      if (k === 'seat') {
        seat.position.set(x, 0, z);
        chair(0, 0, seat);
      } else chair(x, z);
      shadow(x, z, 1.56, 1.32);
      continue;
    }
    if (k === 'tripod') {
      cameraRig(x, 1.63, z, -1.29 * plan.side, true);
      continue;
    }
    if (k === 'shelf' || k === 'rack') continue;
    if (k === 'desk') {
      box(x, 0.9, z, w, 0.084, d, 'wood');
      for (const i of [-1, 1]) box(x + 1.28 * i, 0.44, z, 0.51, 0.88, 1, 'wood');
      box(x + 0.18, 0.956, z + 0.23, 0.73, 0.024, 0.49, bone).rotation.y = 0.19;
      const register = label(
        x + 0.18,
        0.974,
        z + 0.23,
        0.68,
        0.42,
        '출 석 부\n3 학 년   2 반\n1   2   3   4',
        '#d8c9a1',
        '#281e16',
      );
      register.rotation.x = -Math.PI / 2;
      rod([10.18, 0.94, 55.5], [10.18, 1.11, 55.5], 0.065, bone);
      rod([10.18, 1.11, 55.5], [10.18, 1.114, 55.5], 0.055, 0x37241b);
      box(10.62, 1.084, 55, 0.55, 0.275, 0.21, ink);
      label(10.62, 1.088, 55.11, 0.49, 0.205, '03:14', '#191f1a', '#ccefad');
      label(9.6, 0.7, 55.84, 1.12, 0.39, '시청자 전화\n314호 · 무응답', '#e1cf92', '#38281c').rotation.z = -0.074;
      screen(8.56, 1.49, 55.6, 1.07, 'desk', 0.28);
      light(8.85, 1.75, 56, 0x91daff, 3, 5);
      continue;
    }
    if (k === 'crate') {
      box(x, h / 2, z, w, h, d, 'iron');
      for (let j = 0; j < 3; j++) box(x, 0.25 + j * 0.72, z, w + 0.045, 0.085, d + 0.05, steel);
      label(x, 1.3, z + d / 2 + 0.01, 1.3, 0.37, '소 품   02');
      continue;
    }
    if (k === 'set') {
      box(x, h / 2, z, w, h, d, 'wood');
      box(x, 2.56, z + 0.16, w - 0.08, 3, 0.04, 'foam');
      box(x, 2.27, z + 0.21, 3.93, 1.93, 0.084, 'wood');
      label(x, 2.27, z + 0.256, 3.8, 1.81, '3 학 년     2 반\n \n당번    1   2   3    _', '#233b31', '#afbaa7');
      for (let i = -1; i <= 1; i++) {
        box(x + i * 1.73, 2, z - 0.212, 0.11, 4, 0.11, 'wood');
        rod([x + i * 1.73, 3.46, z - 0.26], [x + i * 1.73, 0.04, z - 1.76], 0.053, brass);
      }
      label(x, 1.5, z - 0.301, 1.6, 0.44, '가설 벽체  A–2', '#917d56', '#2d291e', Math.PI);
      continue;
    }
    if (k === 'curtain') {
      box(x, h / 2, z, w, h, d, 'drape');
      box(x, h - 0.12, z, w + 0.13, 0.088, d + 0.12, steel);
      continue;
    }
    if (k === 'glass') {
      box(x, 0.5, z, w, 1, 0.26, 'wood');
      box(
        x,
        2.16,
        z,
        w,
        2.35,
        0.07,
        new T.MeshPhongMaterial({
          color: 0x88bbc9,
          transparent: true,
          opacity: 0.13,
          depthWrite: false,
          shininess: 80,
        }),
      ).rotation.x = 0.065;
      for (const i of [-1, 0, 1]) box(x + (i * w) / 2, 2.1, z, 0.103, 4, 0.16, ink);
      for (const y of [1, 3.23]) box(x, y, z, w, 0.135, 0.26, ink);
      box(x, 5.84, z, w, 5, 0.34, 'iron');
      continue;
    }
    if (['relay', 'exit', 'shutter'].includes(k)) {
      const door = (doors[k] = new T.Group());
      root.add(door);
      if (k === 'shutter') {
        box(x, 0.45, z, w, 0.9, 0.22, 'iron', door);
        box(x, 2.78, z, w, 0.44, 0.22, 'iron', door);
        box(
          x,
          1.74,
          z,
          w,
          1.64,
          0.12,
          new T.MeshPhongMaterial({ color: 0x7496a2, transparent: true, opacity: 0.08, depthWrite: false }),
          door,
        );
        for (const s of [-1, 1]) box(x + s * 0.89, 1.71, z, 0.115, 1.8, 0.204, ink, door);
      } else {
        box(x, 1.49, z, w, 3, 0.22, 'iron', door);
        box(x, 1.47, z, w - 0.21, 2.625, 0.245, 'wood', door);
      }
      for (const s of [-1, 1]) {
        box(x + s * 1.025, 1.51, z, 0.12, 3.04, 0.48, ink);
        box(x + 0.71, 1.25, z + s * 0.18, 0.056, 0.51, 0.068, brass, door);
        label(
          x,
          k === 'shutter' ? 0.65 : 2.08,
          z + s * 0.135,
          1.3,
          0.41,
          k === 'exit' ? '방 음 전 실' : k === 'relay' ? '주 조 정 실' : '스튜디오 A',
          '#252c28',
          '#e4d2a4',
          s > 0 ? 0 : Math.PI,
          door,
        );
      }
      box(x, 3.56, z, w, 1.1, 0.33, 'iron');
      door.lamp = box(x, 2.86, z, 1.26, 0.092, 0.49, basic(0x404941));
      continue;
    }
    box(x, h / 2, z, w, h, d, z >= 42 ? 'foam' : 'iron');
    box(x, 0.535, z, w + 0.058, 1.07, d + 0.058, 'wood');
    for (const y of [0.11, 1.06, 3.6]) box(x, y, z, w + 0.085, 0.09, d + 0.085, ink);
  }
  box(15, 0.468, 49.59, 3.62, 0.936, 0.9, 'wood');
  for (let i = 0; i < 10; i++) box(13.48 + 0.335 * i, 0.47, 50.046, 0.24, 0.68, 0.04, 'iron');
  for (const x of [15.9])
    for (let i = 0; i < 5; i++) {
      box(x + i * 0.187, 3.59, 43.18, 0.103, 0.45, 0.38, 'iron');
      label(x + i * 0.187, 3.62, 43.38, 0.09, 0.17, '0' + (i + 1), '#c3b98a', '#221e1a');
    }
  box(8.46, 3.34, 43.08, 3.2, 0.068, 0.83, 'wood');
  box(16.15, 3.34, 43.08, 2.91, 0.068, 0.83, 'wood');
  label(16, 2.82, 49.21, 1.69, 0.37, '교내 방송');
  for (let i = 0; i < 12; i++) {
    const x = 7.92 + i * 0.18;
    box(x, 1.45, 49.34, 0.155, 0.39, 0.25, ink);
    label(x, 1.45, 49.47, 0.119, 0.25, 'V' + (i + 1), '#d2c4a2', '#1c1912');
  }
  box(8.99, 1.23, 49.36, 2.46, 0.05, 0.36, 'wood');
  lamp(12, 56);
  lamp(14, 51, true);
  lamp(8, 46, true);
  lamp(17, 46);
  label(12, 3.28, 49.19, 2.38, 0.4, '교내 방송실   /   숙직', '#302820');
  screen(14.11, 1.77, 49.92, 1.77, 'desk');
  screen(15.94, 1.56, 49.91, 1.26, 'input');
  screen(8, 1.8, 49.94, 1.21, 'input');
  screen(7.64, 2.54, 43.48, 1.18, 'program');
  screen(9.25, 2.54, 43.48, 1.18, 'standby');
  screen(15.26, 1.96, 43.54, 1.18, 'desk');
  screen(16.75, 1.96, 43.54, 1.18, 'program');
  screen(X(7), 2.18, 25.77, 1.48, 'program', Math.PI);
  screen(X(7), 2.14, 5.51, 1.72, 'program');
  screen(X(10), 1.76, 1.68, 2.12, 'program');
  for (const x of [5.57, 18.32]) {
    box(x, 1.62, 43.39, 1.18, 3.24, 0.8, ink);
    for (let j = 0; j < 10; j++) {
      box(x, 0.29 + 0.295 * j, 43.816, 1.1, 0.24, 0.071, 'iron');
      for (let i = 0; i < 8; i++)
        box(x - 0.42 + i * 0.116, 0.29 + 0.295 * j, 43.86, 0.063, 0.057, 0.03, rng.pick([green, ink, amber, steel]));
    }
  }
  label(12, 3.52, 42.91, 3.42, 0.44, 'STUDIO   A     /     공개 방송', '#15232a');
  for (const x of [4, 20]) {
    box(x, 5.64, 42, 2, 5.2, 0.37, ink);
    label(x, 2.91, 42.21, 1.9, 0.34, '소품 통로  ↑');
  }
  label(16, 1.29, 44, 2.45, 0.28, '회선 복구    /    −7초');
  for (let i = 0; i < 25; i++) {
    const h = 0.046 + 0.24 * Math.abs(Math.sin(i * 0.6) * Math.cos(i * 0.28));
    box(14.79 + i * 0.095, 0.96, 44, 0.039, h, 0.021, green);
  }
  // 흰 테이프, 붐 마이크, 텅 빈 세트와 상부 트러스
  for (const [x, z] of [
    [12, 38.65],
    [X(9.5), 32.35],
  ]) {
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        box(x + i * 0.61, 0.019, z + j * 0.76, 0.39, 0.01, 0.059, bone);
        box(x + i * 0.76, 0.019, z + j * 0.61, 0.059, 0.01, 0.39, bone);
      }
  }
  const mx = X(9.5);
  rod([X(7), 0, 31.3], [X(7), 3.75, 31.3], 0.034, steel);
  rod([X(6.55), 3.44, 31.25], [mx, 3.61, 32.46], 0.026, ink);
  rod([mx, 3.61, 32.46], [mx, 3.03, 32.46], 0.017, ink);
  rod([mx, 3.03, 32.46], [mx, 2.68, 32.46], 0.074, ink);
  wire([
    [mx, 3, 32.46],
    [mx, 3.45, 32.46],
    [X(8.25), 3.16, 31.86],
    [X(7), 3.5, 31.3],
    [X(7.18), 0.35, 31.33],
    [X(6.4), 0.04, 31.33],
  ]);
  const mic = new T.Group();
  root.add(mic);
  rod([mx, 0.08, 32.38], [mx, 0.08, 32.76], 0.057, ink, mic);
  rod([mx, 0.08, 32.39], [mx, 0.08, 32.52], 0.082, steel, mic);
  wire(
    [
      [mx, 0.075, 32.76],
      [mx + 0.08, 0.025, 32.96],
      [mx - 0.23, 0.022, 33.2],
      [mx + 0.11, 0.022, 33.46],
      [mx - 0.6, 0.02, 33.8],
    ],
    0.011,
    ink,
    mic,
  );
  label(mx, 0.123, 32.79, 0.112, 0.112, '4', '#d7cea5', '#161514', 0, mic);
  for (let z = 27; z < 42; z += 5) {
    for (const y of [6.7, 7.16]) box(12, y, z, 20, 0.09, 0.11, steel);
    for (let i = 0; i < 20; i++) rod([2 + i, 6.7, z], [3 + i, 7.16, z], 0.037, steel);
    for (let i = 0; i < 4; i++) {
      const x = 4 + i * 5;
      rod([x, 6.75, z], [x, 6.05, z], 0.26, ink);
      rod([x, 6.065, z], [x, 6.01, z], 0.208, i % 2 ? amber : blue);
      halo(x, 5.99, z, 1.2, i % 2 ? 0xffd48e : 0xa7deff, 0.105);
    }
    wire(
      [
        [3, 7, z],
        [9, 5.62, z + 0.41],
        [13, 6.75, z],
        [17, 5.41, z],
        [22, 7, z],
      ],
      0.034,
    );
  }
  for (const [x, z, color] of [
    [12, 38, 0xc2e5ff],
    [mx, 32.35, 0xffce89],
  ]) {
    light(x, 4.7, z, color, 36, 8);
    const mat = new T.MeshBasicMaterial({
      map: grad,
      transparent: true,
      color,
      opacity: 0.24,
      blending: T.AdditiveBlending,
      depthWrite: false,
    });
    const pool = mesh(root, new T.PlaneGeometry(5.1, 5.1), x, 0.014, z, mat);
    pool.rotation.x = -Math.PI / 2;
    mesh(
      root,
      new T.CylinderGeometry(0.23, 2.27, 6, 22, 1, true),
      x,
      3,
      z,
      new T.MeshBasicMaterial({
        transparent: true,
        color,
        opacity: 0.014,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
  }
  light(12, 2.75, 43.7, 0x8cdfff, 4);
  light(X(15), 3.45, 31, 0x98bbee, 17);
  for (const z of [37, 29]) for (const x of [4, 20]) lamp(x, z, z === 37, 3.82);
  label(X(18), 4.58, 36.1, 3.42, 1.7, 'A   /   01', '#131920', '#ccbd98');
  for (let i = 0; i < 2; i++) {
    const c = plan.cameras[i];
    cameraRig(c.position.x, 3.24, c.position.z + 0.68, Math.PI);
  }
  const tallies = plan.cameras
    .slice(0, 2)
    .map((c) => box(c.position.x, 3.51, c.position.z + 0.3, 0.26, 0.123, 0.162, basic(0x301f1f)));
  for (const z of [23, 16, 8]) for (const x of [5.4, 13.2]) lamp(X(x), z, x > 10, 3.84);
  lamp(X(10), 3, true, 3.65);
  const workLamp = box(X(10), 3.15, 5.2, 1.58, 0.144, 0.09, basic(0x212821));
  label(X(9.4), 2.64, 26.18, 2.7, 0.53, plan.side === 1 ? 'A   송신대   ↗' : '↖   A   송신대', '#203036');
  label(X(9.4), 2.64, 25.81, 3.5, 0.47, 'A   송신  /  B   수신', '#203036', '#e8dec5', Math.PI);
  for (const [x, str] of [
    [4.93, '방음 통로'],
    [13.16, '촬영 통로'],
  ]) {
    for (const z of [20.85, 10.1]) {
      box(X(x), 3.1, z, 2.61, 0.53, 0.11, ink);
      label(X(x), 3.1, z + 0.064, 2.56, 0.49, 'B  ↑   ' + str);
      label(X(x), 3.1, z - 0.064, 2.56, 0.49, 'A  ↑   복귀', '#25251f', '#f3d9a1', Math.PI);
    }
    for (let z = 9; z < 22; z += 1.35) {
      for (let i of [-1, 1])
        box(X(x) + i * 0.16, 0.018, z, 0.388, 0.012, 0.079, x > 10 ? brass : bone).rotation.y = -i * 0.54;
      box(X(x + 1.02), 0.02, z, 0.034, 0.03, 1.36, ink);
    }
    wire(
      [
        [X(x - 1), 3.98, 21],
        [X(x - 0.6), 3.58, 18],
        [X(x - 1), 4.15, 15],
        [X(x - 0.8), 3.6, 13],
        [X(x - 1), 4, 10],
      ],
      0.042,
    );
  }
  label(X(8.83), 1.63, 21.17, 3.51, 0.61, plan.side === 1 ? '← 방음  /  B  /  촬영 →' : '← 촬영  /  B  /  방음 →');
  label(X(8.83), 1.63, 9.83, 3.51, 0.61, '←   A   복 귀   →', '#242b29', '#e3d5b1', Math.PI);
  // 화면 바깥으로 이어지는 작업선
  for (let i = 0; i < 4; i++)
    wire(
      [
        [7, 0.05, 44],
        [6 + i * 0.3, 0.045, 45.1],
        [8, 0.04, 46 + i * 0.18],
        [10, 0.04, 45.6 + i * 0.13],
        [14, 0.04, 46.25],
        [17, 0.04, 44],
      ],
      0.019,
      i % 2 ? ink : 0x44332a,
    );
  const slide = new T.Group();
  const curtain = plan.curtain;
  root.add(slide);
  box(0, curtain.h / 2, 0, curtain.w, curtain.h, curtain.d, 'drape', slide);
  for (const s of [-1, 1]) box(s * 2.13, 2.43, 0, 0.076, 4.86, 0.244, steel, slide);
  box(curtain.x, 4.94, curtain.z, 4.76, 0.1, 0.28, ink);
  box(X(15.78), 2.45, curtain.z, 0.12, 4.9, 0.14, steel);
  for (const s of [-1, 1])
    label(X(15.74), 1.62, curtain.z + s * 0.22, 0.81, 0.39, '방음막', '#cec4a2', '#22221f', s === 1 ? 0 : Math.PI);
  const lever = box(X(8.1), 0.93, 7.27, 0.1, 0.56, 0.1, brass);
  lever.userData.dynamic = true;
  // 램프의 가는 먼지와 숨겨 둔 케이블, 세트 지지대
  for (const [x, z] of [
    [mx, 32.35],
    [12, 38],
  ]) {
    const xyz = [];
    for (let j = 0; j < 153; j++)
      xyz.push(x + rng.range(-1.52, 1.52), rng.range(0.05, 5.8), z + rng.range(-1.52, 1.52));
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
    root.add(
      new T.Points(
        geo,
        new T.PointsMaterial({ size: 0.012, color: 0xffe3ba, transparent: true, opacity: 0.18, depthWrite: false }),
      ),
    );
  }
  for (const x of [X(7), X(10.2)]) box(x, 0.048, 28.48, 0.18, 0.092, 1.92, 'wood');
  for (let i = 0; i < 3; i++) {
    const x = X(19.15 + i * 0.09);
    wire(
      [
        [x, 0.03, 42],
        [x, 0.03, 37.8],
        [x + 0.32, 0.03, 33.23],
        [x - 0.14, 0.03, 31.1],
        [x, 0.03, 27.6],
      ],
      0.027,
      ink,
    );
  }
  label(X(7.6), 2.65, 26.18, 1.12, 0.48, '소품 02');
  label(8.59, 3.58, 49.16, 2.47, 0.38, '제 1 시험 송출실');
  label(16.23, 3.06, 43.59, 2.61, 0.29, '인계  /  문소리는 두 번 난다', '#cbbf99', '#342a22');
  label(8.52, 3.565, 43.59, 3.11, 0.318, '진행 요원은 송출 화면만 본다', '#cbbf99', '#342a22');
  for (const z of [34.7, 31.9, 29.3]) {
    const x = X(2.2);
    box(x, 1.18, z, 0.12, 2.36, 1.54, 'wood');
    for (let i = 0; i < 8; i++) box(x + plan.side * 0.074, 0.62 + i * 0.182, z, 0.048, 0.138, 1.42, 'iron');
    label(
      x + plan.side * 0.104,
      2.11,
      z,
      1.34,
      0.28,
      'A   ↑    소품 통로',
      '#1c2b32',
      '#cbd5ce',
      (plan.side * Math.PI) / 2,
    );
  }
  const red = new T.Color(0xf33512);
  const rings = level.desk.cards.map((c, i) => {
    const mat = basic(0x464d48);
    for (const [lane, { x, z }] of c.places.entries()) {
      const pad = label(
        x,
        0.032,
        z,
        1.18,
        0.53,
        '0' + (i + 1) + '   ' + (c.crouch ? '착석' : '기립'),
        '#25221b',
        '#fff3cf',
      );
      pad.rotation.x = -Math.PI / 2;
      const ring = mesh(root, new T.RingGeometry(0.87, 0.916, 48, 1, 0, Math.PI * 1.89), x, 0.028, z, mat);
      ring.rotation.x = -Math.PI / 2;
      for (const k of [-1, 1]) box(x + k * 0.69, 0.04, z, 0.033, 0.025, 0.41, mat);
      if (lane === 0) {
        const u = X(2.46);
        box(u, 1.49, z - 0.48, 0.32, 0.62, 0.17, ink);
        box(u, 1.78, z - 0.47, 0.24, 0.045, 0.21, mat);
        label(u, 1.49, z - 0.38, 0.3, 0.37, '0' + (i + 1), '#141818', '#e6dab9');
        rod([u, 0, z - 0.48], [u, 1.36, z - 0.48], 0.032, steel);
        wire([
          [u, 0.12, z - 0.48],
          [u, 0.04, z + 0.31],
          [x - 0.24 * plan.side, 0.02, z + 0.6],
          [x, 0.02, z + 0.88],
        ]);
      }
    }
    return mat;
  });
  const call = label(X(3.44), 2.24, 26.33, 1.72, 0.46, '출연   3 명', '#2a211b', '#dbbe8b');
  rod([X(3.44), 2.45, 26.32], [X(3.44), 6.95, 26.32], 0.026, steel);
  box(X(3.44), 2.24, 26.22, 1.83, 0.58, 0.18, ink);
  // The return monitor shares the program target. A suspended talkback drops
  // into the spare position when the second slate closes.
  screen(X(4.94), 1.65, 33.2, 1.07, 'program', -plan.side * 0.61);
  rod([X(5.1), 2, 32.94], [X(5.1), 6.6, 32.94], 0.041, steel);
  const pendulum = new T.Group();
  root.add(pendulum);
  pendulum.position.set(X(4.32), 4.91, 28.84);
  const boom = new T.Group();
  pendulum.add(boom);
  const cable = rod([0, 0, 0], [0, -1, 0], 0.016, ink, pendulum);
  rod([0, 0.21, 0], [0, -0.09, 0], 0.074, steel, boom);
  rod([0, -0.09, 0], [0, -0.26, 0], 0.092, ink, boom);
  for (let i = 0; i < 6; i++) rod([0, -0.11 - i * 0.026, 0], [0, -0.12 - i * 0.026, 0], 0.095, steel, boom);
  box(0, 0.22, 0, 0.27, 0.24, 0.18, ink, boom);
  label(0, 0.22, 0.092, 0.246, 0.21, '04', '#431915', '#ffe8be', 0, boom);
  const filament = basic(0x381414);
  box(0, 0.053, 0, 0.14, 0.034, 0.15, filament, boom);
  const recordLamp = basic(0x401810);
  box(mx, 2.76, 32.46, 0.164, 0.035, 0.16, recordLamp);
  batch();
  return {
    mic,
    apply(frame, eye, history) {
      const { open, door, unlocked, camera, press, pressed, signal, bars, status, testBars } = frame;
      const { armed, count, shift } = frame.desk;
      rings.forEach((m, i) =>
        m.color.set(!armed ? 0x575852 : i < count ? 0x549380 : i === count ? 0xffcc70 : 0x5a5b52),
      );
      const twist = shift * shift * (3 - 2 * shift);
      seat.rotation.y =
        plan.side *
        (count === 0 ? 0 : count === 1 ? twist * 1.32 : count === 2 ? 1.32 : count === 3 ? 1.32 + twist * 1.82 : 3.14);
      const descent = count < 2 ? 0 : count === 2 ? twist : 1;
      const length = 1.16 + 2.21 * descent;
      boom.position.y = -length;
      cable.scale.y = length;
      cable.position.y = -length / 2;
      pendulum.rotation.z = descent * (game.settings.comfort ? 0.035 : 0.107) * Math.sin(frame.tick * 0.048);
      filament.color.set(count >= 2 ? 0xff2109 : 0x381414);
      recordLamp.color.set(count >= 2 ? 0xff2811 : 0x401810);
      call.write(
        count >= 3 ? '출연   3 명    /    04   수신' : '출연   3 명',
        count >= 3 ? '#ffb7a1' : '#dbbe8b',
        count >= 3 ? '#5a1614' : '#2a211b',
      );
      for (const [key, on] of [
        ['relay', open],
        ['shutter', door],
        ['exit', unlocked && !frame.closed],
      ]) {
        doors[key].position.y = on ? 3.12 : 0;
        doors[key].lamp.material.color.set(on ? 0x9affe0 : 0x795335);
      }
      slide.scale.x = 0.05 + 0.95 * frame.cover;
      slide.position.set(curtain.x + (plan.side * curtain.w * (1 - slide.scale.x)) / 2, 0, curtain.z);
      workLamp.material.color.set(unlocked ? 0xffdfa2 : 0x212821);
      lever.rotation.x = unlocked ? 1.16 : 0.15;
      lever.position.y = unlocked ? 0.58 : 0.94;
      tallies.forEach((m, i) => m.material.color.set(i === camera ? 0xff2511 : 0x201c17));
      for (const s of switches) {
        const { kind, name, panel, key, face, sign } = s;
        const pressedNow = press === kind && pressed;
        key.position.z = face + sign * (pressedNow ? 0.012 : 0.076);
        const on =
          kind === 'test' ? testBars != null : kind === 'switch' ? camera === 0 : kind === 'A' ? signal : unlocked;
        key.material.color.set(on ? 0x7fffc4 : 0xffbb52);
        s.bars.forEach((m, i) => m.material.color.set(i < (kind === 'test' ? testBars : bars) ? 0xa4ffe5 : 0x353936));
        panel.write(
          kind === 'switch'
            ? '● 입력 0' + (camera + 1)
            : kind === 'test'
              ? testBars == null
                ? name
                : testBars === timing.delay
                  ? '출력  /  열림'
                  : '입력  ' + testBars + ' / ' + timing.delay
              : status,
        );
      }
      for (const { tag } of screens) tag.visible = !history;
      if (!history) {
        for (const { tag, id } of screens) {
          const past = level.link.output;
          const active = id === 'program' || id === 'desk';
          const index = past?.camera ?? camera;
          tag.write(
            id === 'input'
              ? '입력  /  현장'
              : !past
                ? '동기화 중'
                : (id === 'desk' ? '교내 송출' : id === 'program' ? '● 송출 0' + (1 + index) : '대기 0' + (2 - index)) +
                  '  −7초',
            active && past ? '#fff6e1' : '#b2eaff',
            active && past ? '#921f14' : '#10181c',
          );
        }
      }
      const list = lights.map((l) => ({ ...l, d: (l.x - eye.x) ** 2 + (l.z - eye.z) ** 2 })).sort((a, b) => a.d - b.d);
      game.lights.lights.forEach((m, i) => {
        const l = list[i];
        m.position.set(l.x, l.y, l.z);
        const fade = count === 0 ? 0 : count === 1 ? twist : 1;
        m.color.set(l.color);
        if (l.z === 29 && l.x === X(4)) m.color.lerp(red, 0.92 * descent);
        if (l.z === 32.35) m.color.lerp(red, fade * 0.83);
        m.distance = l.range;
        m.intensity =
          l.z === 3 && !unlocked ? 0 : l.power * (l.z >= 49 ? 0.82 : 1) * (l.z === 38 ? 1 - 0.69 * fade : 1);
      });
    },
  };
}
