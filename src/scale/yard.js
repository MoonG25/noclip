import * as T from 'three';
import { artKit } from './art.js';
import { pinner } from './pinner.js';
import { clamp } from './works.js';
import { canvasMap } from '../broadcast/model.js';

const pi = Math.PI,
  tau = pi * 2,
  dark = 0x252522,
  ivory = 0xdbc997,
  ink = 0x182728;
export function yard(lv) {
  const { root, w, seed } = lv,
    art = artKit(root, seed);
  const {
    s,
    rng,
    mesh,
    box,
    rod,
    wire,
    ball,
    ring,
    group,
    sign,
    shadow,
    grain,
    batch,
    mat,
    basic,
    pin,
    brass,
    steel,
    red,
    gold,
  } = art;
  const glass = new T.MeshStandardMaterial({
    color: 0x95d9da,
    transparent: true,
    opacity: 0.19,
    roughness: 0.18,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const light = basic(0xffefd2),
    foam = grain('#c6b899', 15000, 0.4, 2.2, [2, 1]),
    wood = grain('#835238', 24000, 1, 3, [4, 2]);
  const cork = grain('#996747', 37500, 1, 5, [19, 29]);
  const sun = new T.DirectionalLight(0xffc187, 2.12);
  sun.position.set(22, 31, 99);
  root.add(sun, sun.target);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -23, right: 23, top: 23, bottom: -23, near: 1, far: 79 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00039;
  sun.shadow.normalBias = 0.022;
  sun.shadow.radius = 2;
  const gl = lv.game.stage.renderer;
  const old = gl.shadowMap.enabled;
  const lamp = new T.PointLight(0xffb768, 28, 13, 1.55);
  root.add(lamp);
  const ceiling = group(root);
  const rim = new T.DirectionalLight(0x8cb6d5, 1.25);
  rim.position.set(8, 9, -9);
  root.add(rim);
  box(s, 42, -1, 50, 61, 2, 101, cork);
  box(s, 42, -3.5, 50, 72, 5, 109, wood);
  box(s, 42, -10, 50, 221, 2, 272, 0x364044);
  const tube = group(root);
  for (const x of [8, 76]) {
    box(s, x, 9, 50, 0.22, 31, 109, glass);
    for (const z of [-4, 104]) box(s, x, 9, z, 0.62, 31, 0.6, steel);
    for (const z of [25, 75]) {
      box(s, x, 24, z, 0.58, 0.76, 49, steel);
      box(tube, x, 22, z, 0.3, 0.3, 30, light);
    }
  }
  // The open service slot runs above the length of the bench.
  for (const x of [15, 69]) {
    box(s, x, 24, 50, 14, 0.12, 109, glass);
    box(s, x, 24, 50, 0.5, 0.35, 109, steel);
  }
  for (const z of [-12, 21, 54, 87, 120]) {
    box(ceiling, 42, 38, z, 116, 2, 5, 0x526064);
    for (const d of [-1.3, 1.3]) box(ceiling, 42, 36.9, z + d, 68, 0.4, 0.5, light);
  }
  for (const x of [3, 81]) {
    for (let i = 0; i < 8; i++) {
      const z = 12 * i + 5;
      box(s, x, 7, z, 6, 26, 11, 0x384348);
      for (let j = 0; j < 4; j++) box(s, x + (x < 42 ? 3 : -3), 1 + 5 * j, z, 0.5, 4.6, 10, 0x68706b);
    }
  }
  const gates = [],
    panels = [];
  for (const b of w.blocks) {
    const { x, z, w: W, d, h, style } = b;
    if (style === 'rail') continue;
    if (style === 'control') {
      box(s, x, 0.48, z, 0.64, 0.96, 0.58, ink);
      box(s, x, 0.12, z, 0.84, 0.24, 0.74, brass);
      box(s, x, 0.89, z, 0.69, 0.11, 0.63, brass);
      shadow(s, x, z, 1.62, 1.32);
      continue;
    }
    if (b.gate) {
      const door = group(root);
      door.position.set(x, 0, z);
      gates.push({ b, door });
      for (const k of [-1, 1]) box(s, x + (k * W) / 2, 1.57, z, 0.25, 3.14, 0.53, brass);
      for (let u = -W / 2 + 0.11; u < W / 2; u += 0.32) box(door, u, h * 0.5, 0, 0.09, h, 0.09, ink);
      for (const v of [0.36, h - 0.14]) box(door, 0, v, 0, W, 0.19, 0.19, brass);
      const label = {
        A: '01   운동장',
        B: '02   교 문',
        D: 'D   외곽',
        E: 'E   육교',
        F: '03   절단면',
        G: '인 출',
      }[b.gate];
      sign(door, 0, 1.48, 0.17, 2.18, 0.53, label);
      batch(door);
      continue;
    }
    const along = d > W;
    if (style === 'fence') {
      const n = along ? d : W;
      for (let j = -n / 2; j <= n / 2; j += 0.58)
        box(s, x + (along ? 0 : j), h / 2, z + (along ? j : 0), 0.12, h, 0.13, 0x5b675f);
      for (const y of [0.14, h - 0.1]) box(s, x, y, z, along ? 0.12 : n, 0.13, along ? n : 0.12, ivory);
      continue;
    }
    box(s, x, h / 2, z, W, h, d, foam);
    box(s, x, h + 0.08, z, W + 0.28, 0.19, d + 0.28, 0x405458);
    box(s, x, 0.4, z, W + 0.15, 0.8, d + 0.15, 0x575c52);
    if (style === 'school') {
      for (const side of [-1, 1]) {
        const edge = x + side * (W / 2 + 0.03);
        for (let v = -d / 2 + 1.75; v < d / 2; v += 3.4) {
          for (let y = 1.9; y < h; y += 2.73) {
            box(s, edge, y, z + v, 0.1, 1.69, 2.8, ink);
            for (let k = -1; k <= 1; k++)
              box(
                s,
                edge + side * 0.06,
                y,
                z + v + k * 0.88,
                0.04,
                1.47,
                0.82,
                rng.pick([0x394448, 0x1a262c, 0x34444b, 0x796a52]),
              );
            box(s, edge + side * 0.12, y + 0.23, z + v, 0.1, 0.08, 2.82, 0x737972);
            box(s, edge + side * 0.12, y - 0.91, z + v, 0.33, 0.1, 3.02, ivory);
          }
          box(s, edge, h * 0.5, z + v - 1.59, 0.26, h, 0.19, ivory);
        }
      }
      for (const side of [-1, 1])
        for (let j = -W / 2 + 1.7; j < W / 2; j += 3.3) {
          for (let y = 1.9; y < h; y += 2.73) {
            box(s, x + j, y, z + side * (d / 2 + 0.02), 2.8, 1.67, 0.11, ink);
            for (let k = -1; k <= 1; k++)
              box(
                s,
                x + j + k * 0.87,
                y,
                z + side * (d / 2 + 0.09),
                0.76,
                1.37,
                0.05,
                rng.chance(0.12) ? 0x957b52 : 0x394347,
              );
          }
        }
    }
    shadow(s, x, z, W + 3, d + 3);
  }
  const tree = new T.IcosahedronGeometry(1, 1);
  const foliage = [0x3d4932, 0x707440, 0x4d603c, 0x89814e].map(
    (c) => new T.MeshStandardMaterial({ color: c, flatShading: true }),
  );
  for (const x of [29.7, 54.3, 13.3, 70.7])
    for (let i = 0; i < 13; i++) {
      const z = 5 + 7 * i;
      if (z >= 30 && z <= 60) continue;
      const h = rng.range(2.3, 4.4);
      rod(s, x, h / 2, z, 0.09, h, wood, 0.21);
      for (let k = 0; k < 8; k++) {
        const o = mesh(
          s,
          tree.clone(),
          x + rng.range(-1.1, 1.1),
          h + rng.range(-0.3, 1.5),
          z + rng.range(-1, 1),
          rng.pick(foliage),
        );
        o.scale.set(rng.range(0.6, 1), rng.range(0.8, 1.5), rng.range(0.7, 1.1));
      }
    }
  tree.dispose();
  let eyelet, hinge;
  const roofs = [];
  for (const b of w.roofs) {
    const { x, z, w: W, d, h, kind } = b,
      o = group(root);
    o.position.set(x, h, z);
    roofs.push({ o, b });
    const clear = kind === 'glass';
    box(o, 0, 0, 0, W, 0.1, d, clear ? glass : kind === 'peel' ? foam : 0x345058);
    const n = Math.ceil(W / 2.7) | 1;
    for (let j = 0; j <= n; j++) {
      box(o, -W / 2 + (j * W) / n, -0.07, 0, 0.055, 0.17, d, steel);
      if (!clear) box(o, -W / 2 + (j * W) / n, 0.105, 0, 0.19, 0.12, d, 0x5d6d6d);
    }
    for (const t of [-1, 1]) {
      box(o, 0, -0.06, (d / 2) * t, W, 0.14, 0.11, brass);
      box(o, 0, -0.14, (d / 2) * t, W, 0.022, 0.03, light);
      box(s, x, 0.014, z + (d / 2) * t, W, 0.013, 0.045, brass);
    }
    if (kind !== 'peel' && kind !== 'fold') {
      shadow(s, x, z, W * 1.52, d * 1.56, clear ? 0.44 : 0.86);
      if (W > 6)
        for (const u of [-1, 1])
          for (const v of [-1, 1]) {
            const X = x + u * (W / 2 - 0.05),
              Z = z + v * (d / 2 - 0.16);
            rod(s, X, h / 2, Z, 0.061, h, steel);
            rod(s, X, 0.31, Z, 0.13, 0.62, brass);
          }
    }
    if (kind === 'peel') {
      const loop = (eyelet = mesh(o, new T.TorusGeometry(0.47, 0.082, 10, 24), 0, 0.43, -0.3, brass));
      loop.rotation.y = 0.32;
      hinge = box(o, 0, 0.13, -0.3, 1.4, 0.19, 0.6, brass);
    }
    if (kind !== 'peel') batch(o);
  }
  const sight = group(root);
  const front = mesh(sight, new T.TorusGeometry(0.57, 0.053, 8, 48, pi), 42, 1.62, 31.5, gold);
  const back = mesh(sight, new T.TorusGeometry(0.855, 0.08, 8, 48, pi), 42, 1.62, 30.15, light);
  back.rotation.z = pi;
  const reticle = group(sight);
  ring(reticle, 0, 0.065, 0, 0.63, 0.07, gold);
  for (const a of [0, pi / 2]) box(reticle, 0, 0.055, 0, 1.69, 0.012, 0.067, gold).rotation.y = a;
  const flag = sign(reticle, 0, 0.09, -0.99, 1.72, 0.54, '검 수 선');
  flag.rotation.x = -pi / 2;
  sign(s, 42, 0.47, 31.84, 1.44, 0.29, '반 원 정 렬');
  const glue = [];
  for (let i = 0; i < 26; i++) {
    const x = 37 + rng.next() * 10;
    const o = rod(root, x, 3.6, 27.85, 0.017, 1, ivory, 0.045);
    glue.push({ o, x, end: rng.range(0.15, 0.9) });
  }
  const peelShadow = shadow(root, 42, 31.8, 15, 12, 0.94);
  for (let i = 0; i < 5; i++) {
    ring(s, 42, 0.012, 78, 4 + i * 0.76, 0.039, ivory);
  }
  for (const z of [88, 71, 58, 12]) {
    for (let x = 33; x <= 51; x += 0.55) box(s, x, 0.013, z, 0.26, 0.02, 0.07, ivory);
  }
  for (const [x, z, str] of [
    [37.4, 86.31, '○○교육청  /  이전 예정도|학교 모형     1 : 50'],
    [46.7, 86.31, '1996. 10. 15|검 수  ·  반출 금지'],
    [37.3, 70.3, '황동 고정판|두 표식이 겹치면 고정'],
    [46.6, 70.3, '통학 버스|태엽을 감은 뒤 물러설 것'],
    [42, 55.25, '교문  /  장력 분배|하나를 고르면 다른 쪽은 접힘'],
    [39.5, 27.3, '숙 직 실  /  지붕 탈착|측면 통행  ▶'],
    [37.2, 10.31, '절 단 면  /  인 출|멈춤쇠 선택  →  당김'],
    [46.9, 10.31, '폐기 보류  96-1015|되감기 전 고정할 것'],
  ]) {
    box(s, x, 1.87, z, 4.5, 1.67, 0.11, brass);
    sign(s, x, 1.87, z + 0.07, 4.36, 1.52, str, '#33251a', '#d4ae6c');
  }
  // Scale cues: scattered drafting dividers, ruled cuts and untrimmed brass fasteners.
  for (const x of [33, 51]) {
    box(s, x, 0.024, 78, 0.59, 0.043, 14, brass);
    for (let i = 0; i < 140; i++)
      box(s, x, 0.049, 71 + i / 10, i % 10 === 0 ? 0.48 : i % 5 === 0 ? 0.29 : 0.12, 0.008, 0.014, dark);
    for (let i = 0; i < 14; i++) {
      rod(s, x, 0.093, 71.22 + i, 0.077, 0.08, steel);
      box(s, x, 0.14, 71.22 + i, 0.1, 0.015, 0.021, dark);
    }
  }
  const serial = sign(s, 46.75, 1.67, 86.49, 1.59, 0.68, '96   검 수', '#ffe4b2', '#99271c');
  serial.rotation.z = 0.13;
  sign(s, 42, 2.2, 99.57, 4, 0.81, '뒤로 갈 수 없다').rotation.y = pi;
  // The red wire carries tension to the two branch spans.
  for (const id of ['D', 'E']) {
    const x = w.routeX(id),
      o = w.station(id);
    wire(
      s,
      [
        [o.x, 0, 61],
        [o.x, 2, 58],
        [o.x, 3, 56],
        [x, 3, 56],
        [x, 2.75, 54],
      ],
      0.044,
      red,
    );
    for (const X of [o.x, x]) rod(s, X, 1.42, 56, 0.082, 2.9, steel);
    rod(s, x, 3, 56, 0.33, 0.16, brass).rotation.x = pi / 2;
    sign(s, x, 2.78, 55.97, 3.7, 0.63, id === 'D' ? 'D  /  회차장 · 처마' : 'E  /  접이식 육교');
  }
  for (const id of ['D', 'E']) {
    const x = w.routeX(id);
    for (const offset of [-0.42, 0.42]) box(s, x + offset, 0.089, 45, 0.054, 0.053, 24, steel);
    for (let z = 34; z < 56; z += 0.76) box(s, x, 0.075, z, 1.15, 0.042, 0.12, wood);
    for (const a of [-1, 1]) {
      const X = x + a * 4.58;
      wire(
        s,
        [
          [X, 2.55, 54],
          [X, 1.62, 48],
          [X, 1.36, 44],
          [X, 1.88, 39],
          [X, 2.55, 36],
        ],
        0.045,
        id === 'D' ? steel : red,
      );
      for (let j = 0; j < 6; j++) rod(s, X, 1.24, 36 + j * 3.6, 0.064, 2.47, brass);
      sign(s, x + a * 2.62, 1.15, 36.4, 2.7, 0.65, x < 42 ? '숙직실   ▶' : '◀   숙직실');
    }
  }
  const bridge = group(root);
  bridge.position.set(w.routeX('E'), 0.01, 36);
  for (let j = 0; j < 36; j++) {
    box(bridge, 0, 0, 0.25 + j * 0.5, 9.23, 0.07, 0.475, j % 2 ? wood : 0x946547);
    for (const k of [-1, 1]) box(bridge, k * 4, 0.049, 0.25 + j * 0.5, 0.13, 0.02, 0.18, brass);
  }
  batch(bridge);
  // Indicators remain readable without the HUD or color.
  const gauges = [],
    balance = [];
  sign(s, 42, 2.52, 64.28, 4.5, 0.56, '장력계   /   홈에 바늘을 맞출 것');
  sign(s, 38, 2.32, 23.41, 5.2, 0.69, '서랍 평형추  /  합계 50 g');
  for (const x of [35, 38.6, 41, 46.5, 49]) {
    wire(
      s,
      [
        [x, 0.91, 23.35],
        [x, 2.92, 23.35],
        [42, 3.14, 23.3],
        [42, 3.1, 12],
        [42, 1.55, 10.6],
      ],
      0.024,
      brass,
    );
  }
  const controls = w.controls
    .map((k) => {
      if (k.kind === 'dial') {
        const x = k.x,
          z = k.z;
        box(s, x, 1.55, z, 1.28, 1.38, 0.35, ink);
        rod(s, x, 1.58, z + 0.19, 0.555, 0.14, brass).rotation.x = pi / 2;
        rod(s, x, 1.58, z + 0.28, 0.489, 0.08, 0x242929).rotation.x = pi / 2;
        for (let j = 0; j < 6; j++) {
          const a = (j * pi) / 3,
            good = w.marks[k.i] === j;
          box(
            s,
            x + Math.sin(a) * 0.427,
            1.58 + Math.cos(a) * 0.427,
            z + 0.34,
            good ? 0.166 : 0.049,
            good ? 0.15 : 0.079,
            0.025,
            good ? gold : ivory,
          ).rotation.z = -a;
        }
        const hand = group(root);
        hand.position.set(x, 1.58, z + 0.381);
        box(hand, 0, 0.174, 0, 0.045, 0.387, 0.041, light);
        rod(hand, 0, 0.34, 0, 0.005, 0.128, red, 0.096);
        ball(hand, 0, 0, 0, 0.096, 0.096, 0.086, brass);
        gauges.push(hand);
        return;
      }
      if (k.kind === 'shim') {
        const weight = group(root);
        weight.position.set(k.x, 1.3, k.z);
        rod(weight, 0, 0, 0, 0.36, 0.59, brass, 0.437);
        rod(weight, 0, 0.42, 0, 0.131, 0.28, brass);
        sign(weight, 0, -0.04, 0.454, 0.76, 0.41, w.shims[k.i] + ' g');
        balance.push(weight);
        return;
      }
      if (k.kind === 'decoy') {
        box(s, k.x, 0.54, k.z + 1, 0.71, 1.08, 0.63, ink);
        sign(s, k.x, 1.21, k.z + 1.35, 1.7, 0.45, '회 차   ↻');
      }
      const o = group(root);
      o.position.set(k.x, 1.04, k.z);
      rod(o, 0, 0.29, 0, 0.046, 0.6, steel);
      if (k.kind === 'wind' || k.kind === 'decoy') {
        for (const d of [-1, 1]) mesh(o, new T.TorusGeometry(0.165, 0.041, 8, 24), d * 0.18, 0.63, 0, brass);
      } else {
        rod(o, 0, 0.59, 0, 0.108, 0.67, k.kind === 'pull' ? red : brass).rotation.z = pi / 2;
      }
      const name =
        k.kind === 'wind'
          ? '태 엽'
          : k.kind === 'pull'
            ? '당 김'
            : k.id === 'F'
              ? '걸 쇠'
              : k.name.split(' · ')[0];
      sign(s, k.x, 0.74, k.z + 0.32, 0.77, 0.32, name);
      const led = ball(root, k.x, 1.01, k.z + 0.3, 0.075, 0.075, 0.055, gold);
      return { o, k, led };
    })
    .filter(Boolean);
  const markers = w.sockets.map((o) => {
    const { x, z, dir } = o;
    for (const j of [-1, 1]) {
      box(s, x, 0.023, z + j * 0.37, 8.8, 0.024, 0.032, steel);
      for (let k = 0; k < 14; k++) box(s, x + j * (0.64 + k * 0.27), 0.013, z, 0.09, 0.024, 0.94, wood);
    }
    rod(s, x, 0.02, z, 0.53, 0.035, dark);
    ring(s, x, 0.048, z, 0.51, 0.108, gold, pi, pi);
    const slider = group(root);
    slider.position.set(x, 0.05, z);
    ring(slider, 0, 0.01, 0, 0.51, 0.1, brass, 0, pi);
    box(slider, 0, 0.005, -0.5, 0.14, 0.058, 0.13, gold);
    box(s, x, 0.046, z + 0.52, 0.14, 0.05, 0.13, gold);
    const on = ring(root, x, 0.077, z, 0.335, 0.054, gold);
    for (const u of [-1, 1])
      box(s, x + 0.24 * u, 0.02, z + 2.21, 0.62, 0.015, 0.088, ivory).rotation.y = -0.59 * u;
    return { o, slider, on };
  });
  const disc = group(root);
  disc.position.set(42, 0.034, 72.5);
  rod(disc, 0, 0, 0, 2.3, 0.03, wood);
  ring(disc, 0, 0.025, 0, 2.3, 0.1, brass);
  for (let i = -1; i <= 1; i += 2) box(disc, i * 0.97, 0.03, 0, 0.086, 0.04, 4, ivory);
  for (let i = 0; i < 24; i++)
    rod(disc, 2.11 * Math.sin((i * pi) / 12), 0.04, 2.11 * Math.cos((i * pi) / 12), 0.055, 0.055, steel);
  batch(disc);
  const drawer = group(root);
  box(drawer, 42, -0.21, 5, 9, 0.5, 10, wood);
  for (const x of [38, 46]) {
    box(drawer, x, 0.55, 5, 0.28, 1.16, 10, wood);
    box(drawer, x, 0.092, 12, 0.29, 0.18, 7, steel);
    for (let j = 0; j < 21; j++) box(drawer, x, 0.18, 9.17 + j * 0.31, 0.39, 0.12, 0.12, brass);
  }
  box(drawer, 42, 0.56, 1, 8, 1.1, 0.39, wood);
  batch(drawer);
  const gears = [37, 47].map((x) => {
    const o = group(root);
    o.position.set(x, 0.17, 13.51);
    rod(o, 0, 0, 0, 0.76, 0.2, brass);
    rod(o, 0, 0, 0, 0.31, 0.26, dark);
    for (let j = 0; j < 18; j++) {
      const a = (j * tau) / 18;
      box(o, 0.813 * Math.sin(a), 0, 0.813 * Math.cos(a), 0.17, 0.15, 0.34, brass).rotation.y = a;
    }
    batch(o);
    return o;
  });
  const chair = group(root);
  chair.position.set(42, 0.13, 4.8);
  for (const x of [-0.32, 0.32])
    for (const z of [-0.32, 0.32]) box(chair, x, z < 0 ? 0.78 : 0.4, z, 0.09, z < 0 ? 1.56 : 0.8, 0.09, wood);
  box(chair, 0, 0.81, 0, 0.86, 0.12, 0.81, wood);
  box(chair, 0, 1.39, -0.32, 0.76, 0.29, 0.1, wood);
  for (let i = 0; i < 3; i++) ring(chair, 0.32, 0.23 + i * 0.016, 0.32, 0.08, 0.025, dark);
  wire(
    chair,
    [
      [0.32, 0.24, 0.32],
      [0.58, 0.23, 0.45],
      [1.21, 0.03, 0.08],
      [1.59, 0.02, 0.73],
      [0.76, 0.015, 1.14],
      [-0.11, 0.025, 1.58],
      [-2, 0.03, 0.4],
    ],
    0.014,
    mat(0x180f0d, 0.28),
  );
  const bus = group(root);
  box(bus, 0, 0.47, 0, 1.48, 0.49, 0.74, 0xeaa22a);
  box(bus, -0.09, 0.8, 0, 1.24, 0.28, 0.74, ink);
  box(bus, -0.09, 0.96, 0, 1.31, 0.074, 0.84, ivory);
  for (const z of [-0.387, 0.387]) {
    for (let j = 0; j < 4; j++) box(bus, 0.43 - j * 0.29, 0.79, z, 0.05, 0.3, 0.04, 0xe59822);
    box(bus, 0, 0.46, z, 1.46, 0.064, 0.035, dark);
  }
  for (const z of [-0.24, 0.24]) ball(bus, 0.754, 0.49, z, 0.03, 0.081, 0.081, light);
  const wheels = [];
  for (const x of [-0.49, 0.49])
    for (const z of [-0.4, 0.4]) {
      rod(bus, x, 0.21, z, 0.192, 0.106, dark).rotation.x = pi / 2;
      rod(bus, x, 0.21, z, 0.113, 0.124, steel).rotation.x = pi / 2;
      wheels.push(box(bus, x, 0.21, z + Math.sign(z) * 0.071, 0.14, 0.03, 0.04, ink));
    }
  const wind = group(bus);
  rod(wind, 0, 1.1, 0, 0.03, 0.23, brass);
  for (const k of [-1, 1]) mesh(wind, new T.TorusGeometry(0.112, 0.03, 6, 22), k * 0.12, 1.24, 0, brass);
  const busShadow = shadow(root, 42, 90, 2.43, 1.61);
  const hand = pinner(art),
    broad = shadow(root, 42, 90, 11, 7, 0.81);
  const mark = group(root);
  const tip = shadow(mark, 0, 0, 1.31, 1.31, 0.99);
  tip.position.y = 0.099;
  const danger = ring(mark, 0, 0.102, 0, 0.74, 0.044, basic(0xff4928));
  const wedge = ring(mark, 0, 0.103, 0, 0.63, 0.06, light, 0, pi * 0.58);
  const debris = Array.from({ length: 42 }, () => ({
    o: box(root, 0, 0, 0, 0.052, 0.061, 0.04, rng.pick([ivory, wood, brass])),
    v: rng.range(1, 4),
    a: rng.range(0, tau),
  }));
  const fixed = [],
    marks = [];
  const label = sign(root, 0, 0, 0, 0.5, 0.27, '채 집 위 치|학교 이전 모형   /   05', '#362119', '#d2b985');
  label.visible = false;
  // scraps of construction paper, staple holes, model foliage and the oversized pencil
  for (let i = 0; i < 275; i++) {
    const z = rng.range(4, 98),
      x =
        (z > 30 && z < 60 ? (rng.chance(0.5) ? 17.8 : 66.2) : rng.chance(0.5) ? 33.3 : 50.7) +
        rng.range(-0.64, 0.64);
    box(
      s,
      x,
      0.04,
      z,
      rng.range(0.06, 0.45),
      0.034,
      rng.range(0.06, 0.23),
      rng.pick([0xc8b582, 0x66513d, ivory, 0x473c2d]),
    ).rotation.y = rng.next() * tau;
  }
  for (let i = 0; i < 4; i++) {
    const x = i % 2 ? 50.6 : 33.3,
      z = i < 2 ? 76 : 94;
    rod(s, x, 1.53, z, 0.093, 3.06, wood, 0.16);
    for (let j = 0; j < 7; j++) {
      const o = mesh(
        s,
        new T.IcosahedronGeometry(0.78, 1),
        x + rng.range(-0.46, 0.46),
        3.35 + rng.range(-0.49, 0.62),
        z + rng.range(-0.57, 0.57),
        rng.pick(foliage),
      );
      o.rotation.x = rng.next();
    }
    shadow(s, x, z, 3.7, 3.2);
  }
  mesh(s, new T.CylinderGeometry(0.38, 0.38, 13, 6), 48, 0.47, 76, 0xb08022).rotation.z = pi / 2;
  mesh(s, new T.CylinderGeometry(0.09, 0.38, 1.63, 6), 40.68, 0.47, 76, 0xbe9762).rotation.z = pi / 2;
  rod(s, 39.66, 0.47, 76, 0.017, 0.47, 0x24211f, 0.105).rotation.z = pi / 2;
  // The pencil rests against the back of the school, outside the playable lane.
  for (const o of s.children.slice(-3)) {
    o.position.z = 85.9;
    o.position.y += 3.4;
  }
  const counter = group(root);
  for (const x of [35, 49]) {
    rod(counter, x, 1.5, 56.32, 0.43, 0.79, brass);
    rod(counter, x, 2.4, 56.32, 0.043, 1.45, steel);
  }
  batch();
  root.traverse((o) => {
    if (o.isMesh && !o.material.transparent && !o.material.isMeshBasicMaterial) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  const farPieces = [];
  root.updateMatrixWorld(true);
  for (const o of s.children) {
    if (!o.geometry) continue;
    o.geometry.computeBoundingSphere();
    const { center, radius } = o.geometry.boundingSphere;
    farPieces.push({
      o,
      p: o.localToWorld(center.clone()),
      range: 56 + radius * Math.max(o.scale.x, o.scale.y, o.scale.z),
    });
  }
  return {
    label,
    hand,
    outside() {
      ceiling.visible = false;
      for (const { o } of farPieces) o.visible = true;
    },
    dispose() {
      gl.shadowMap.enabled = old;
      sun.shadow.dispose();
    },
    update(capture = 0) {
      const eye = lv.game.camera.position;
      if (!w.finish)
        for (const { o, p, range } of farPieces) o.visible = eye.distanceToSquared(p) < range * range;
      gl.shadowMap.enabled = lv.game.settings.quality > 0;
      sun.position.set(eye.x - 18, 31, eye.z + 10);
      sun.target.position.set(eye.x, 0, eye.z - 4);
      const stage = w.goal;
      sight.visible = !!w.release && !w.hook;
      back.position.x = w.farMark.x;
      reticle.position.set(w.sight.x, 0, w.sight.z);
      front.material = w.aligned(lv.game.player.pos) ? light : gold;
      const spot =
        stage === 'B'
          ? w.station('B')
          : stage === 'C'
            ? { x: 42, z: 64 }
            : stage === 'G'
              ? { x: 42, z: 21 }
              : stage === 'F'
                ? { x: 42, z: 30 }
                : { x: 42, z: 90 };
      lamp.position.set(spot.x, 2.62, spot.z + 1.68);
      lamp.intensity = stage === 'F' ? 15 + 30 * w.peel : 19;
      const dusk = clamp((w.now - 52) / 36);
      const cold = clamp((w.now - (w.opened ?? Infinity)) / 67);
      sun.intensity = 2.67 - 1.06 * dusk - 0.77 * cold;
      lv.game.lights.hemi.intensity = 1.04 - 0.34 * dusk - 0.17 * cold;
      if (stage === 'F' && w.hook) {
        lamp.position.set(w.lid.anchor.x, 3.4, w.lid.anchor.z + 1);
        lamp.color.set(0xe79350);
      }
      if (stage === 'G' || stage === 'H') {
        lamp.color.set(0xffb970);
        lamp.intensity = 29;
      }
      if (capture > 0) lamp.intensity = 5;
      counter.rotation.z = 0;
      counter.position.y = w.choice === 'D' ? 0.49 : w.choice === 'E' ? -0.53 : 0;
      gauges.forEach((o, i) => {
        o.rotation.z = (-w.dials[i] * pi) / 3;
      });
      balance.forEach((o, i) => {
        o.position.y = w.weights.has(i) ? 2 : 1.3;
      });
      const h = w.hand,
        b = w.bus,
        t = w.now / 60;
      const q = h.state;
      tube.visible = w.now < 58 || lv.game.settings.reduceFlash;
      // 첫 버스의 출발을 기준으로 그림자가 먼저 지나가고 핀이 내려온다.
      const reveal = w.departure == null ? 0 : T.MathUtils.smoothstep(w.now - w.departure, 48, 108);
      hand(h, t, capture, reveal);
      broad.position.set(h.x, 0.095, h.z);
      broad.scale.setScalar(0.73 + 0.055 * h.y);
      mark.visible = q === 'aim' || q === 'fall';
      mark.position.set(h.x, 0, h.z);
      danger.visible = q === 'fall';
      wedge.rotation.z = q === 'aim' ? t * 7 : 0;
      bus.position.set(b.x, -1.66 * (b.depth || 0), b.z);
      bus.rotation.y = b.route ? pi / 2 : b.dir > 0 ? 0 : pi;
      bus.rotation.x = 0.027 * Math.sin(t * 17) * b.speed;
      busShadow.position.set(b.x, 0.08, b.z);
      busShadow.visible = bus.position.y > -0.82;
      for (const o of wheels) o.rotation.z = -(b.route ? -b.z : b.x * b.dir) / 0.19;
      wind.rotation.y = b.speed ? t * 6 : 0;
      for (const { o, k, led } of controls) {
        led.visible = w.available(k);
        o.rotation.x = k.id === w.select || w.done[k.id] ? -0.45 : 0.35;
        if (k.kind === 'wind') o.rotation.y = b.speed && k.id === w.select ? t * 10 : 0;
      }
      for (const { o, slider, on } of markers) {
        const a = w.done[o.id] ? 1 : o === w.socket ? w.stroke : 0;
        slider.position.x = o.x + o.dir * (1 - a) * 1.25;
        on.visible = a >= 0.936 && !w.done[o.id];
      }
      for (const { b, door } of gates) {
        door.position.y = w.open(b) ? -3 : 0;
      }
      disc.rotation.y = ((1 - (w.done.B ? 1 : w.goal === 'B' ? w.stroke : 0)) * pi) / 2;
      const draw = w.done.G ? 1 : w.goal === 'G' ? w.stroke : 0;
      drawer.position.z = 2 * draw;
      chair.position.z = 4.8 + draw * 2;
      gears.forEach((o, j) => (o.rotation.y = (j ? 1 : -1) * draw * 3));
      bridge.rotation.x = w.choice === 'E' || w.done.E ? 0 : -1.49;
      for (const { o, b: r } of roofs) {
        if (r.kind === 'fold') {
          o.scale.x = w.choice === 'D' || w.done.D ? 1 : 0.012;
        }
        if (r.kind === 'peel') {
          const { x, y, turn, grip } = w.lid;
          o.position.set(x, y, 31.8);
          o.rotation.z = turn;
          eyelet.position.x = hinge.position.x = grip;
          eyelet.rotation.x = w.hook ? 0 : 1.5;
          eyelet.position.y = w.hook ? 0.43 : 0.19;
        }
      }
      peelShadow.scale.y = 1 - 0.47 * w.peel;
      peelShadow.position.x = w.lid.x;
      for (const { o, end, x } of glue) {
        const a = w.peel;
        o.visible = q === 'peel' && a < end;
        if (!o.visible) continue;
        const pose = w.lid,
          dy = pose.y - 3.65 + (x - 42) * Math.sin(pose.turn),
          dx = pose.x + (x - 42) * Math.cos(pose.turn) - x;
        o.scale.y = 0.05 + Math.hypot(dy, dx);
        o.position.set(x + dx / 2, 3.65 + dy / 2, 27.82);
        o.rotation.z = -Math.atan2(dx, dy);
      }
      while (fixed.length < w.pins.length) {
        const f = pin(root),
          p = w.pins[fixed.length];
        f.position.set(p.x, 0, p.z);
        fixed.push(f);
      }
      if (q === 'recover' && h.age === 0 && h.result === 'miss' && marks.length < 40)
        marks.push(ring(root, h.x, 0.053, h.z, 0.117, 0.068, dark));
      for (const { o, v, a } of debris) {
        const fall = q === 'peel',
          u = fall ? (h.age - 72) / 60 : h.age / 60;
        o.visible = (fall || q === 'recover') && u >= 0 && u < 1;
        if (o.visible) {
          o.position.set(
            h.x + Math.cos(a) * u * v,
            fall ? 3.67 - u * u * 6 : 0.03 + v * u - 5 * u * u,
            h.z + Math.sin(a) * u * v,
          );
          o.rotation.set(a, u * v, u * v * 3);
        }
      }
    },
  };
}
