import * as T from 'three';
import { studio } from './studio.js';
import { stairs, clamp, D } from './map.js';
const oak = 0x70452e,
  dark = 0x3f271d,
  ivory = 0xe4d7b9,
  brass = 0xbe8c4f,
  jade = 0x78978b;
export function build(l) {
  const { root, map: m, game: g } = l;
  const { place: b, shade, halo, finish } = studio(root),
    lights = [];
  const glow = (x, y, z, p = 10, c = 0xffbe75) => lights.push({ x, y, z, p, c });
  for (const [x, w, z, d] of [
    [14.7, 25.4, 15, 26],
    [8, 12, 36, 16],
    [21.4, 12, 36, 16],
  ])
    b(x, -0.079, z, w, 0.15, d, 0x8e644a, 'wood');
  for (const [x, z, w, d] of [
    [11.14, 36, 5.7, 15.97],
    [18.4, 36, 6, 15.97],
    [10, 5.55, 11.85, 6.8],
    [21.67, 5.6, 10.8, 6.74],
    [6.5, 12.5, 8.8, 6.87],
    [5.2, 36, 6.07, 15.88],
    [24.4, 36, 5.86, 15.85],
  ]) {
    const tile = z === 12.5 || x < 6 || x > 23;
    b(x, -0.005, z, w, 0.014, d, tile ? 0xb2ad98 : x > 17 ? 0x887969 : 0x986749, tile ? 'tile' : 'rug');
    if (!tile)
      for (const s of [-1, 1])
        for (const t of [0.21, 0.29]) b(x + s * (w / 2 - t), 0.004, z, 0.035, 0.004, d - 0.26, 0xbc9a69);
  }
  b(15, 5.93, 18, 16, 0.18, 18, 0xbdafa0);
  for (const { x, y, z, w, h, d } of m.slabs) {
    b(x, y, z, w, h, d, 0xd1c3a7);
    if (z < 28) b(x, 3.001, z, w, 0.005, d, 0x805449, 'rug');
  }
  function rail(x, y, z, len, a, rise = 0) {
    const n = Math.ceil(len / 0.19);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n - 0.5;
      for (const [h, hgt, d] of [
        [0.5, 0.99, 0.046],
        [0.25, 0.12, 0.076],
        [0.75, 0.064, 0.081],
      ])
        b(x + Math.cos(a) * len * u, y + h + rise * u, z - Math.sin(a) * len * u, d, hgt, d, ivory);
    }
    for (const h of [0.08, 0.99, 1.044])
      b(
        x,
        y + h,
        z,
        Math.hypot(len, rise),
        0.06,
        0.14,
        h > 1 ? oak : ivory,
        'plain',
        a,
        0,
        Math.atan2(rise, len),
      );
  }
  for (const { x, z, f, w, d, k } of m.walls) {
    const base = f * 3,
      vert = d > w,
      a = vert ? -Math.PI / 2 : 0,
      len = vert ? d : w;
    const put = (u, y, v, W, H, D, c, kind) =>
      b(x + (vert ? -v : u), base + y, z + (vert ? u : v), W, H, D, c, kind, a);
    if (k === 'rail') {
      rail(x, base, z, len, a);
      continue;
    }
    const paper = f ? 0xaf987c : x > 15 ? 0xc2b290 : 0xe4c194;
    put(0, 0.484, 0, len, 0.968, 0.16, dark, 'wood');
    for (let i = 0.15; i < len; i += 0.31) put(i - len / 2, 0.48, 0, 0.032, 0.9, 0.181, oak);
    for (const [y, h, t, c] of [
      [0.07, 0.14, 0.22, oak],
      [0.84, 0.055, 0.2, oak],
      [0.93, 0.09, 0.236, brass],
      [0.977, 0.04, 0.24, oak],
      [2.74, 0.16, 0.208, ivory],
      [2.63, 0.032, 0.25, oak],
    ])
      put(0, y, 0, len, h, t, c);
    if (k === 'glass') {
      put(0, 2.58, 0, len, 0.52, 0.16, paper, 'paper');
      put(0, 1.65, 0, len, 1.32, 0.02, 0xffffff, 'glass');
      for (const y of [1, 2.32]) put(0, y, 0, len, 0.065, 0.295, ivory);
      const n = len > 6 ? 2 : Math.ceil(len / 2.35);
      for (let i = 0; i <= n; i++) put(len * (i / n - 0.5), 1.65, 0, 0.062, 1.32, 0.13, ivory);
      for (let i = 0; i < 4; i++) put(0, 2.26 - i * 0.047, 0.085, len, 0.024, 0.072, 0xaeaa99);
      if (x === 15.4)
        for (let i = 0; i < 5; i++) put(len / 2 - 0.06 - i * 0.095, 1.65, 0, 0.09, 1.33, 0.136, ivory);
      if (x === 14)
        for (const s of [-1, 1])
          for (let i = 0; i < 6; i++)
            put(
              s * (len / 2 - 0.024 - i * 0.06),
              1.54,
              0.164,
              0.068,
              1.8,
              0.08 + (i % 2) * 0.09,
              i % 2 ? 0x68442d : 0x865738,
              'knit',
            );
    } else {
      put(0, 1.9, 0, len, 1.88, 0.16, paper, 'paper');
      if (len > 2.5)
        for (const side of [-1, 1])
          for (let i = 0; i < (f ? 3 : 1); i++)
            put((i - (f ? 1 : 0)) * 0.82, 1.73, side * 0.102, 0.67, 0.79, 0.055, 0xdfc9a5, 'photo');
    }
    for (const s of [-1, 1]) put(s * (len * 0.5 - 0.044), 1.41, 0, 0.088, 2.81, 0.235, oak);
  }
  // A greasy print on the inside of the sill, immediately below the reflected room.
  b(13.849, 0.994, 40.04, 0.009, 0.111, 0.136, 0x886847, 'ball');
  for (let i = 0; i < 5; i++) {
    const z = 39.928 + i * 0.044;
    b(13.851, 1.04, z, 0.012, 0.087 - 0.006 * Math.abs(2 - i), 0.024, 0x77593e, 'ball', 0, (i - 2) * 0.133);
  }
  const joints = new Map(),
    capMesh = new T.SphereGeometry(0.088, 12, 10),
    capPaint = new T.MeshPhongMaterial({ color: brass, shininess: 38 });
  for (const { x, z, f } of m.posts) {
    b(x, f * 3 + 0.55, z, 0.17, 1.1, 0.17, ivory);
    b(x, f * 3 + 1.09, z, 0.22, 0.12, 0.22, oak);
    const cap = new T.Mesh(capMesh, capPaint);
    cap.position.set(x, f * 3 + 1.205, z);
    root.add(cap);
    joints.set(cap, z);
  }
  for (const { x, lo, hi } of stairs) {
    const s = Math.sign(hi - lo);
    for (let i = 0; i < 18; i++) {
      const z = lo + (s * (i + 0.5)) / 3,
        h = (i + 1) / 6;
      b(x, h * 0.5, z, 2.08, h, 0.335, oak, 'wood');
      b(x, h - 0.01, z, 1.69, 0.032, 0.338, 0x873d34, 'rug');
      for (const j of [-1, 1]) b(x + j * 0.74, h + 0.009, z, 0.047, 0.008, 0.34, brass);
      b(x, h - 0.023, z - s * 0.15, 2.04, 0.04, 0.029, brass);
    }
    for (const j of [-1, 1]) rail(x + j * 1.04, 1.52, (hi + lo) / 2, 6, -Math.PI * 0.5, s * 3);
    for (let i = 0; i < 12; i++) shade(x + 0.83, 0.014, lo - s * (i * 0.177 + 0.12), 1.7, 0.095, -0.7);
  }
  function couch(x, y, z, a, w, d, c) {
    const p = (u, h, v, W, H, D, t, k = 'knit', r = 0) =>
      b(
        x + u * Math.cos(a) + v * Math.sin(a),
        y + h,
        z + v * Math.cos(a) - u * Math.sin(a),
        W,
        H,
        D,
        t,
        k,
        a,
        r,
      );
    p(0, 0.28, 0, w, 0.34, d, c);
    p(0, 0.15, 0, w - 0.16, 0.22, d - 0.14, dark, 'wood');
    p(0, 0.59, -d * 0.36, w, 0.76, 0.29, c);
    for (const side of [-1, 1]) {
      p(side * (w / 2 - 0.15), 0.52, 0.04, 0.31, 0.5, d, c);
      p(side * (w / 2 - 0.15), 0.775, 0.04, 0.39, 0.16, d, c, 'ball');
    }
    const n = Math.max(2, Math.round(w / 0.91));
    for (let i = 0; i < n; i++) {
      const u = (w - 0.6) * ((i + 0.5) / n - 0.5);
      p(u, 0.505, 0.145, (w - 0.61) / n - 0.014, 0.19, d - 0.28, c);
      p(u, 0.77, -d * 0.208, (w - 0.61) / n - 0.014, 0.55, 0.29, c, 'knit', -0.17);
      p(u, 0.79, -d * 0.065, 0.047, 0.045, 0.04, dark, 'ball');
    }
    p(w / 2 - 0.59, 0.817, 0.043, 0.49, 0.46, 0.21, 0xad8755, 'rug', -0.41);
  }
  for (const { k, x, z, w, d, f, height: H } of m.items) {
    const y = 3 * f + 0.006;
    const box = (u, h, v, W, B, D, t = oak, o = 'wood', a = 0) => b(x + u, y + h, z + v, W, B, D, t, o, a);
    shade(x, y + 0.006, z, w * 2, d * 2);
    if (k === 'lamp') {
      for (const [h, r, t] of [
        [0.06, 0.46, 0.11],
        [0.7, 0.041, 1.32],
        [1.1, 0.16, 0.25],
        [1.28, 0.21, 0.095],
      ])
        box(0, h, 0, r, t, r, brass, 'column');
      box(0, 1.52, 0, 0.65, 0.46, 0.65, 0xffb35a, 'shade');
      for (const h of [1.3, 1.74])
        box(0, h, 0, h > 1.5 ? 0.422 : 0.67, 0.03, h > 1.5 ? 0.422 : 0.67, dark, 'column');
      box(0.17, 1.16, 0.14, 0.011, 0.39, 0.011, brass, 'column');
      glow(x, y + 1.4, z, 8, 0xffa553);
      halo(x, y + 1.48, z, 2.55);
    } else if (k === 'couch' || k === 'white') {
      couch(
        x,
        y,
        z,
        w > d ? (z < 5 ? 0 : Math.PI) : x > 15 ? -Math.PI / 2 : Math.PI / 2,
        Math.max(w, d),
        Math.min(w, d),
        k === 'white' ? ivory : 0x8c4b2d,
      );
      if (k === 'white') box(0.88, 0.56, 0, 1.19, 0.17, 1.18, oak, 'knit');
    } else if (k === 'desk' || k === 'table') {
      box(0, H - 0.067, 0, w, 0.11, d);
      box(0, H - 0.132, 0, w - 0.11, 0.052, d - 0.1, brass);
      for (const s of [-1, 1])
        for (const t of [-1, 1]) {
          box(s * (w / 2 - 0.13), H / 2, t * (d / 2 - 0.13), 0.105, H, 0.105, dark, 'column');
          box(s * (w / 2 - 0.33), H + 0.009, t * (d / 2 - 0.36), 0.31, 0.025, 0.31, ivory, 'column');
        }
      box(0, H + 0.11, 0.07, 0.16, 0.22, 0.16, jade, 'column');
      box(0.18, H + 0.056, 0, 0.11, 0.11, 0.11, ivory, 'column');
    } else if (k === 'console') {
      const s = z > 20 ? -1 : 1;
      box(0, 0.35, 0, w, 0.69, d);
      box(0, 0.69, 0, w + 0.06, 0.06, d + 0.03, dark);
      for (let i = -1; i <= 1; i++) {
        box(i * w * 0.32, 0.36, d * 0.5 * s, w * 0.31, 0.49, 0.05, dark);
        box(i * w * 0.32, 0.44, (d * 0.5 + 0.04) * s, 0.18, 0.042, 0.041, brass, 'plain');
      }
      box(0, 1.01, 0, 0.94, 0.62, 0.51, 0x292221);
      box(-0.06, 1.01, 0.256 * s, 0.7, 0.48, 0.065, 0x263235, 'plain');
      box(-0.06, 1.01, 0.292 * s, 0.034, 0.008, 0.012, 0xe8fcfb, 'lit');
      for (let i = 0; i < 2; i++) box(0.37, 1.1 - i * 0.18, 0.26 * s, 0.092, 0.092, 0.065, ivory, 'ball');
      box(0.95, 0.78, 0, 0.39, 0.13, 0.265, ivory, 'plain');
      box(0.95, 0.896, 0, 0.42, 0.09, 0.092, ivory, 'plain');
      for (let j = 0; j < 18; j++)
        box(0.82 + j * 0.015, 0.773 + 0.03 * (j % 2), 0.183, 0.026, 0.036, 0.032, dark, 'ball');
    } else if (k === 'bed') {
      box(0, 0.35, 0, w, 0.59, d);
      box(0, 0.7, 0, w, 0.36, d, ivory, 'knit');
      box(0, 0.85, -0.29, w + 0.03, 0.2, d - 0.55, jade, 'knit');
      for (const s of [-1, 1]) box(0.75 * s, 0.95, 0.79, 1.18, 0.29, 0.56, ivory, 'ball');
    } else {
      box(0, 0.46, 0, w, 0.92, d, jade);
      box(0, 0.935, 0, w + 0.045, 0.068, d + 0.045, ivory, 'tile');
      const n = Math.ceil(d / 0.74);
      for (let i = 0; i < n; i++)
        for (const s of [-1, 1]) {
          const v = d * ((i + 0.5) / n - 0.5);
          box(s * w * 0.49, 0.49, v, 0.053, 0.77, d / n - 0.02, jade, 'plain');
          box(s * w * 0.516, 0.73, v, 0.067, 0.035, 0.19, brass, 'plain');
          if (k === 'laundry') box(s * w * 0.5, 0.43, v, 0.079, 0.5, 0.5, 0x262626, 'ball');
        }
      if (k === 'kitchen' || k === 'laundry') {
        box(0, 1, -d / 2 + 0.65, w, 2, 1.29, ivory, 'plain');
        box(0, 1.43, -d / 2 + 0.65, w + 0.014, 0.029, 1.31, 0xb9ffff, 'lit');
        glow(x + (x < 10 ? 1 : -1), 1.33, z - d / 2 + 0.69, 3, 0xaedfff);
      }
      box(0.08, 1.09, 0, 0.19, 0.26, 0.18, brass, 'column');
    }
  }

  for (const [x, z, f] of [
    [11, 32, 0],
    [18, 32, 0],
    [6, 24, 0],
    [14.7, 27, 0],
    [18.4, 7.6, 0],
    [8, 12, 0],
    [22, 17, 0],
    [14, 18, 1],
    [9, 24, 1],
    [19, 13, 1],
    [25, 40, 0],
    [5, 39, 0],
    [11, 5, 0],
  ]) {
    const y = 2.79 + 3 * f;
    b(x, y, z, 0.54, 0.09, 0.54, brass, 'column');
    b(x, y - 0.064, z, 0.42, 0.13, 0.42, 0xffdeb0, 'ball');
    b(x, y - 0.12, z, 0.24, 0.05, 0.24, 0xffdf9b, 'lit');
    glow(x, y - 0.31, z, 6.4);
  }
  glow(14.7, 2.12, 38, 4, 0x87b5ff);
  glow(14.7, 2.3, 31, 7, 0x85c5ff);
  glow(17.8, 2.38, 36.8, 5, 0xffdaaf);
  glow(15, 3.6, 23, 11, 0x97c4ff);
  glow(18, 3.6, 12, 9, 0xbddaff);
  glow(10, 3.75, 16, 6, 0x94caff);
  b(14.7, -0.08, 36, 1.4, 0.15, 16, 0x334333, 'rug');
  // Separate practical lights from the cold shaft above the yard.
  for (const x of [14.08, 15.32]) {
    for (const z of [31, 38.6, 40.8]) {
      for (let j = 0; j < 6; j++) b(x, 2.426 + j * 0.065, z, 0.12, 0.054, 2.13, 0x4c5d6a, 'wood');
    }
  }
  for (let i = 0; i < 15; i++) shade(12.64, 0.013, 37.12 + i * 0.31, 3.29, 0.105, -0.29);
  for (const [x, z] of [
    [11.54, 40.33],
    [18.24, 39.87],
    [20, 5.53],
    [13.3, 11.37],
  ]) {
    const y = 0.012;
    b(x, y, z, 3.32, 0.007, 2.75, 0x803b2e, 'rug');
    for (const s of [-1, 1])
      for (const u of [0.06, 0.15, 0.32]) {
        b(x + s * (1.66 - u), y + 0.005, z, 0.035, 0.006, 2.75 - u * 2, 0xc3965d);
        b(x, y + 0.005, z + s * (1.375 - u), 3.32 - u * 2, 0.006, 0.037, 0xc3965d);
      }
    for (let j = 0; j < 7; j++)
      b(
        x,
        y + 0.008 + j * 0.001,
        z,
        1.32 - j * 0.145,
        0.003,
        1.32 - j * 0.145,
        j % 2 ? 0x633127 : 0xb1834f,
        'rug',
        0.7854,
      );
  }
  for (const [x, z, y] of [
    [8.48, 35.99, 0],
    [21.24, 35.99, 0],
    [16.15, 20.4, 3],
  ]) {
    const s = x > 20 ? -1 : 1;
    b(x, 1.87 + y, z, 0.093, 0.48, 0.48, dark, 'column', 0, 0, Math.PI / 2);
    b(x + s * 0.055, 1.87 + y, z, 0.023, 0.417, 0.417, ivory, 'column', 0, 0, Math.PI / 2);
    for (let i = 0; i < 12; i++)
      b(
        x + s * 0.07,
        1.87 + y + 0.177 * Math.sin(i * 0.524),
        z + 0.177 * Math.cos(i * 0.524),
        0.01,
        0.025,
        0.022,
        dark,
      );
    b(x + s * 0.079, 1.92 + y, z - 0.039, 0.011, 0.153, 0.017, dark, 'plain', 0, -0.59);
    b(x + s * 0.08, 1.87 + y, z + 0.049, 0.011, 0.016, 0.123, dark);
  }
  for (const [x, z, f] of [
    [7.78, 22.7, 1],
    [21.77, 12.47, 1],
    [22.93, 22.71, 0],
    [5.9, 34.55, 0],
  ]) {
    for (let j = 0; j < 4; j++)
      b(
        x,
        3 * f + 1.026 + j * 0.063,
        z + 0.61,
        0.44,
        0.056,
        0.33,
        [oak, jade, ivory, dark][j],
        'plain',
        j * 0.117,
      );
  }
  // Window light catches on the neighbouring clapboards and parked car.
  for (let i = 0; i < 31; i++) b(42.01, 0.123 + i * 0.119, 11.9, 0.15, 0.11, 8.42, 0x47617a, 'wood');
  for (const s of [-1, 1]) {
    b(43.16, 3.35, 5.6 + s * 3.2, 4.25, 0.21, 7.9, 0x292f38, 'wood', 0, -s * 0.19);
    b(42.04, 2.67, 5.6 + s * 2.76, 0.32, 0.43, 0.23, 0xffc05f, 'shade');
    halo(41.82, 2.62, 5.6 + s * 2.76, 1.88);
    glow(41.57, 2.53, 5.6 + s * 2.76, 6);
  }
  // The porch has no gate or trigger. Its long amber light is visible from the landing.
  b(27.42, 2.61, 5.6, 0.23, 0.5, 2.8, oak);
  b(27.42, 2.31, 5.6, 0.32, 0.12, 2.85, ivory);
  for (const s of [-1, 1]) {
    b(27.43, 1.17, 5.6 + s * 1.37, 0.31, 2.35, 0.14, ivory);
    b(30.98, 0.22, 5.6 + s * 1.54, 7, 0.46, 0.26, 0x63654c, 'rug');
    b(30.9, -0.04, 5.6 + s * 6, 7, 0.06, 9, 0x35442e, 'rug');
  }
  b(30.8, -0.06, 5.6, 7, 0.1, 2.92, 0xa59b91, 'tile');
  b(35, -0.041, 5.6, 2, 0.08, 26, 0x767475, 'tile');
  b(39, -0.11, 6, 6.2, 0.14, 30, 0x242d38, 'rug');
  b(35, 2.62, 8.21, 0.135, 5.32, 0.135, dark, 'column');
  b(35, 5.28, 7.3, 0.15, 0.16, 2, dark);
  b(35, 5.14, 6.36, 0.65, 0.24, 0.65, 0xffb255, 'shade');
  halo(35, 5, 6.36, 5);
  glow(34.9, 4.88, 6.4, 53);
  glow(37, 2.26, 5.6, 13, 0x699eff);
  glow(28.3, 2.12, 5.7, 19, 0xffbe68);
  b(26, 0.019, 5.65, 8, 2.58, 1, 0xffa94a, 'light', 0, -Math.PI / 2);
  for (let i = 0; i < 26; i++)
    b(
      38 + Math.sin(i) * 1.5,
      -0.027,
      6.4 + Math.sin(i * 5) * 0.86,
      0.7 + (i % 5) * 0.3,
      0.074,
      1,
      0xffbe73,
      'light',
      0,
      -Math.PI / 2,
    );
  b(37.4, 0.68, 10, 1.9, 0.8, 4.6, 0x354856);
  b(37.4, 1.24, 10, 1.79, 0.63, 2.43, 0x192834);
  for (let s of [-1, 1]) {
    b(36.51, 0.42, 10 + s * 1.42, 0.42, 0.87, 0.87, 0x151519, 'ball');
    b(37.4 + 0.64 * s, 0.78, 7.7, 0.42, 0.14, 0.07, ivory);
  }
  const screen = new T.Mesh(
    new T.BoxGeometry(1.7, 2.2, 0.044),
    new T.MeshLambertMaterial({ color: 0x5f5245, transparent: true, opacity: 0.55 }),
  );
  screen.position.set(28.26, 1.12, 6.81);
  root.add(screen);
  // Across the street: a second, empty parlour. Only the camcorder is recording.
  b(46, 1.52, 5.6, 0.21, 3.18, 17, 0x9d7755, 'paper');
  b(44, -0.07, 5.6, 4, 0.14, 17, 0x7e5a41, 'rug');
  for (const s of [-1, 1]) {
    b(42.15, 1.6, 5.6 + 5.32 * s, 0.3, 3.2, 6.44, 0x554438, 'wood');
    b(42.15, 1.52, 5.6 + s * 2.11, 0.41, 3.04, 0.14, ivory);
  }
  b(42.15, 0.35, 5.6, 0.4, 0.7, 4.2, oak, 'wood');
  b(42.15, 2.86, 5.6, 0.4, 0.53, 4.2, oak);
  b(42.15, 1.66, 6.47, 0.2, 2.1, 0.06, ivory);
  b(42.13, 1.64, 5.6, 0.02, 2, 4.2, ivory, 'glass');
  couch(43.43, 0, 5.28, -Math.PI / 2, 2.43, 1.23, 0x93502d);
  b(44.1, 1.45, 7, 0.63, 0.49, 0.64, 0xffae57, 'shade');
  b(44.1, 0.64, 7, 0.058, 1.28, 0.058, brass);
  glow(43.51, 1.48, 6.96, 9);
  halo(44.1, 1.48, 7, 2.2);
  b(43.28, 1, 4.24, 0.49, 0.26, 0.28, 0x211f20);
  b(43, 1.03, 4.24, 0.17, 0.19, 0.19, 0x302f31, 'column', 0, 0, Math.PI / 2);
  b(43.29, 1.18, 4.24, 0.28, 0.08, 0.07, 0x161519);
  const bulb = new T.Mesh(new T.SphereGeometry(0.028), new T.MeshBasicMaterial({ color: 0xff2818 }));
  bulb.position.set(42.985, 1.095, 4.375);
  root.add(bulb);
  const red = halo(42.96, 1.095, 4.375, 0.56, 0xff1502);
  red.material.opacity = 1;
  finish();
  let last = -1;
  function update(t = 0) {
    bulb.visible = red.visible = t > 1.81;
    screen.rotation.y = 0.07 + 0.11 * Math.sin(l.now * 0.046);
    const cam = g.camera.position;
    if (last === l.now && !t) return;
    last = l.now;
    for (const [o, z] of joints) {
      const a = l.enemy.pivot?.post;
      o.position.z =
        z +
        (a && l.enemy.state === '난간' && a.x === o.position.x && a.z === z
          ? 0.014 * Math.sin(l.enemy.age * 1.8) * Math.exp(-l.enemy.age * 0.17)
          : 0);
    }
    for (const a of lights) a.dist = D(a, cam) ** 2 + (a.y - cam.y) ** 2 * 3;
    lights.sort((a, b) => a.dist - b.dist);
    g.lights.lights.forEach((o, i) => {
      const a = lights[i];
      o.position.set(a.x, a.y, a.z);
      o.color.setHex(a.c);
      o.intensity = a.p * clamp((115 - a.dist) / 48);
      o.distance = 10;
    });
  }
  // Mirror only the near living room pane. Local clipping excludes the real neighbouring house.
  const rt = new T.WebGLRenderTarget(384, 230),
    mirror = g.camera.clone(false);
  const plane = new T.Plane(new T.Vector3(-1, 0, 0), 13.9);
  const glass = new T.Mesh(
    new T.PlaneGeometry(6.86, 1.26),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { room: { value: rt.texture }, projector: { value: new T.Matrix4() } },
      vertexShader:
        'uniform mat4 projector;varying vec4 p;varying vec3 dir;void main(){vec4 w=modelMatrix*vec4(position,1.);dir=cameraPosition-w.xyz;p=projector*w;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader:
        'uniform sampler2D room;varying vec4 p;varying vec3 dir;void main(){vec3 c=texture2D(room,p.xy/p.w*.5+.5).rgb;gl_FragColor=vec4(c,.09+.31*pow(1.-abs(normalize(dir).x),2.));}',
    }),
  );
  glass.rotation.y = Math.PI / 2;
  glass.position.set(13.974, 1.65, 38.9);
  root.add(glass);
  glass.visible = false;
  const dir = new T.Vector3();
  l.feeds = {
    draw() {
      const c = g.camera,
        r = g.stage.renderer,
        p = c.position;
      glass.visible = false;
      if (
        !g.settings.quality ||
        p.z < 33 ||
        p.x < 8 ||
        p.x > 13.96 ||
        g.mode !== 'house' ||
        c.getWorldDirection(dir).x < -0.4
      )
        return;
      mirror.position.copy(p);
      mirror.position.x = 27.948 - p.x;
      dir.x *= -1;
      mirror.lookAt(dir.add(mirror.position));
      mirror.projectionMatrix.copy(c.projectionMatrix);
      mirror.updateMatrixWorld();
      glass.material.uniforms.projector.value.multiplyMatrices(
        mirror.projectionMatrix,
        mirror.matrixWorldInverse,
      );
      const old = r.getRenderTarget(),
        clip = r.clippingPlanes,
        hand = g.player.hand;
      const vis = hand.visible;
      hand.visible = false;
      const actor = l.actor.root,
        visible = actor.visible;
      if (actor.position.x > 14) actor.visible = false;
      try {
        r.clippingPlanes = [plane];
        r.setRenderTarget(rt);
        r.render(g.stage.scene, mirror);
      } finally {
        r.setRenderTarget(old);
        r.clippingPlanes = clip;
        hand.visible = vis;
        actor.visible = visible;
      }
      glass.visible = true;
    },
  };
  return {
    update,
    dispose() {
      rt.dispose();
      root.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
      });
    },
  };
}
