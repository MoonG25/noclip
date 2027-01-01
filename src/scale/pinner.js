import * as T from 'three';
import { clamp } from './works.js';
import { canvasMap } from '../broadcast/model.js';
import { RNG } from '../core/rng.js';

const V = T.Vector3,
  pi = Math.PI;
const smooth = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));
function skinMap() {
  const rng = new RNG(910);
  return canvasMap(512, 512, (c) => {
    c.fillStyle = '#cab19a';
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 3250; i++) {
      const x = rng.next() * 512,
        y = rng.next() * 512,
        r = rng.range(0.5, i < 80 ? 72 : 4);
      const f = c.createRadialGradient(x, y, 0, x, y, r);
      f.addColorStop(0, rng.pick(['#722f2040', '#36565635', '#4218171e', '#ebb78169']));
      f.addColorStop(1, '#ffe7ca00');
      c.fillStyle = f;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 160; i++) {
      const x = rng.next() * 512,
        y = rng.next() * 512;
      c.strokeStyle = '#48221430';
      c.lineWidth = rng.range(0.45, 1.4);
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + 24, y - 8, x + 62, y + 7);
      c.stroke();
    }
  });
}
// Smooth elliptical rings, with a continuous tangent frame along the digit.
function flesh(parent, mat, n = 32, m = 24) {
  const geo = new T.BufferGeometry(),
    idx = [],
    uv = [],
    cols = [];
  const pos = new T.BufferAttribute(new Float32Array((n + 1) * (m + 1) * 3), 3);
  pos.setUsage(T.DynamicDrawUsage);
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= m; j++) {
      const a = i * (m + 1) + j,
        b = a + m + 1,
        v = i / n;
      if (i < n && j < m) idx.push(a, b, a + 1, b, b + 1, a + 1);
      uv.push(j / m, v);
      const crease = Math.exp(-Math.pow(Math.sin(v * pi * 3.5) * 6, 2));
      cols.push(1, 0.91 - 0.26 * crease - 0.16 * v, 0.96 - 0.25 * crease - 0.19 * v);
    }
  geo.setIndex(idx);
  geo.setAttribute('position', pos);
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
  const o = new T.Mesh(geo, mat);
  o.frustumCulled = false;
  parent.add(o);
  const norm = new V(),
    cross = new V(),
    t = new V(),
    p = new V();
  return (points) => {
    const curve = new T.CatmullRomCurve3(
      points.map((a) => new V(...a)),
      false,
      'catmullrom',
      0.44,
    );
    norm.set(1, 0, 0);
    for (let i = 0; i <= n; i++) {
      const v = i / n,
        at = v * (points.length - 1),
        j = Math.min(points.length - 2, Math.floor(at)),
        f = at - j;
      curve.getPoint(v, p);
      curve.getTangent(v, t);
      cross.crossVectors(t, norm).normalize();
      norm.crossVectors(cross, t).normalize();
      const radius = (k) =>
        T.MathUtils.lerp(points[j][k] ?? points[j][3], points[j + 1][k] ?? points[j + 1][3], f);
      for (let k = 0; k <= m; k++) {
        const x = Math.cos((2 * pi * k) / m) * radius(3),
          z = Math.sin((2 * pi * k) / m) * radius(4);
        pos.setXYZ(
          i * (m + 1) + k,
          p.x + x * norm.x + z * cross.x,
          p.y + x * norm.y + z * cross.y,
          p.z + x * norm.z + z * cross.z,
        );
      }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  };
}
export function pinner(art) {
  const { root, group, ball, rod, box, wire, mat, mesh } = art,
    rig = group(root);
  const skin = new T.MeshStandardMaterial({
    map: skinMap(),
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.76,
  });
  const fleshTone = mat(0xb39879),
    nail = mat(0xc9bda2, 0.37),
    glue = mat(0xe6d8b1, 0.24),
    red = mat(0x731f15);
  const palm = flesh(rig, skin, 28, 32);
  palm([
    [0.55, 10, -2, 1.35, 1],
    [0.32, 8, -1.3, 1.21, 0.98],
    [0.1, 7, -0.9, 1.65, 0.99],
    [-0.3, 6, -0.68, 2.1, 1.02],
    [-0.47, 5.25, -0.56, 2.05, 0.78],
    [-0.55, 4.95, -0.57, 1.5, 0.44],
    [-0.5, 4.8, -0.6, 0.06],
  ]);
  const cuff = group(rig);
  cuff.position.set(0.37, 8, -1.37);
  cuff.rotation.x = -0.43;
  rod(cuff, 0, 6, 0, 2.23, 11.7, mat(0x232a2a), 1.65);
  rod(cuff, 0, 0.24, 0, 1.63, 0.7, mat(0x393833));
  for (let i = 0; i < 44; i++) {
    const a = (2 * pi * i) / 44;
    box(cuff, 1.63 * Math.cos(a), 0.22, 1.63 * Math.sin(a), 0.05, 0.64, 0.04, mat(0x575446));
    if (i % 5 === 0)
      wire(
        cuff,
        [
          [1.59 * Math.cos(a), 0, 1.59 * Math.sin(a)],
          [1.53 * Math.cos(a), -0.13, 1.53 * Math.sin(a)],
          [1.6 * Math.cos(a), -0.25, 1.48 * Math.sin(a)],
        ],
        0.013,
        glue,
      );
  }
  ball(rig, 1.09, 6, -0.27, 0.97, 1.32, 0.85, fleshTone);
  for (let i = 0; i < 4; i++) {
    const x = 0.8 - i * 0.92;
    wire(
      rig,
      [
        [0.32, 8, -0.34],
        [x * 0.66, 6.75, 0.09],
        [x, 5.45, 0.16],
      ],
      0.074,
      mat(0xa47e6a),
    );
    ball(rig, x, 5.36, -0.34, 0.56, 0.62, 0.57, mat(0xae806d));
  }
  const fingers = [];
  const ink = canvasMap(256, 300, (c) => {
    c.strokeStyle = '#613b32';
    c.lineWidth = 3;
    for (let k = 0; k < 17; k++) {
      c.beginPath();
      c.ellipse(126, 160, 35 + k * 5, 54 + 5 * k, 0.17, 0, pi * 2);
      c.stroke();
    }
    c.strokeStyle = '#261a13';
    c.lineWidth = 6;
    c.strokeRect(65, 80, 124, 148);
    c.strokeRect(82, 123, 54, 74);
    c.strokeRect(141, 144, 31, 40);
    c.strokeRect(100, 85, 49, 21);
  });
  for (let i = 0; i < 5; i++) {
    const tip = group(rig),
      r = [0.54, 0.45, 0.49, 0.45, 0.38][i];
    ball(tip, 0, 0.035, 0.77 * r, 0.75 * r, 0.97 * r, 0.18, red);
    ball(tip, 0, 0, 0.86 * r, 0.68 * r, 0.88 * r, 0.16, nail);
    ball(tip, 0.14, -0.24, 0.96 * r, 0.14, 0.19, 0.105, glue);
    for (let j = 0; j < 4; j++)
      ball(tip, -0.19 + j * 0.12, -0.24 - 0.03 * (j % 2), 0.99 * r, 0.043, 0.06, 0.058, mat(0x594335));
    if (i === 1) {
      const print = mesh(
        tip,
        new T.SphereGeometry(1, 32, 20),
        0,
        0,
        -0.09,
        new T.MeshStandardMaterial({ map: ink, transparent: true, depthWrite: false }),
      );
      print.scale.set(0.45, 0.57, 0.41);
      print.rotation.y = pi / 2;
    }
    ball(tip, 0, 0, 0, r * 0.956, r * 0.99, r * 0.93, mat(0xab7864));
    art.batch(tip);
    fingers.push({ tip, update: flesh(rig, skin, 21, 16), r });
  }
  art.batch(cuff);
  const pin = art.pin(rig);
  art.batch(pin);
  return (h, time, capture = 0, reveal = 1) => {
    const a = h.age,
      s = h.state,
      roof = s === 'peel',
      back = s === 'recover',
      aim = s === 'aim',
      release = back ? smooth((a - 6) / 18) * (1 - smooth((a - 61) / 25)) : 0,
      twist = aim ? smooth(a / 42) : s === 'fall' ? 1 : 0;
    const drop = roof ? smooth((a - 341) / 53) : 0;
    const grab = roof ? smooth((a - 32) / 25) * (1 - drop) : 0;
    const gape = roof ? 1 - grab : Math.max(release, (1 - twist) * 0.23, Math.sin(capture * pi) * 0.7);
    const probe = s === 'search' && h.glass ? Math.sin(pi * clamp(a / 48)) : 0;
    rig.visible = reveal > 0;
    rig.position.set(h.x, h.y + 1.85 - probe * 1.21 + 13 * (1 - reveal), h.z);
    rig.rotation.y =
      (capture ? 0 : 0.24 + 0.31 * Math.sin(time * 0.56)) +
      (back && h.result !== 'fix' ? 0.28 * Math.sin(a * 0.2) : 0);
    cuff.rotation.z = 0.12 * Math.sin(time * 1.1);
    pin.rotation.z = probe * 0.77;
    pin.position.x = -probe * 0.87;
    pin.position.y = -1.85 + probe * 0.65;
    pin.visible = !capture && !roof && s !== 'approach' && !(back && a < 66 && h.result === 'fix');
    if (back && a >= 66 && h.result === 'fix') {
      const receive = smooth((a - 65) / 24);
      pin.rotation.z = (1 - receive) * 1.21;
      pin.position.x = (1 - receive) * 2.68;
      pin.position.y += (1 - receive) * 4.05;
    }
    for (let i = 0; i < 5; i++) {
      const { tip, update, r } = fingers[i];
      let points;
      if (i < 2) {
        const sign = i === 0 ? 1 : -1,
          dx = sign * (r + 0.17 + gape * 0.73);
        const y = 0.04 + gape * 0.22 - (i === 1 ? probe * 0.43 : 0);
        points =
          i === 0
            ? [
                [1.04, 6.2, -0.5, 0.8],
                [1.83, 4.75, 0.05, 0.76],
                [2.18, 3.14, 0.34, 0.64],
                [1.6 + gape * 0.44, 1.21, 0.08, 0.56],
                [dx, y, 0, r],
              ]
            : [
                [0.54, 5.65, -0.56, 0.55],
                [0.33, 4.66, -0.1, 0.51],
                [-0.43 - gape * 0.4, 3.16, 0.43, 0.45],
                [-0.85 - gape * 0.69, 1.58, 0.42, 0.43],
                [dx, y, 0, r],
              ];
        tip.rotation.y = sign * 1.04;
        tip.rotation.z = -sign * 0.43;
      } else {
        const j = i - 2,
          x = -0.33 - j * 0.97,
          f = clamp(0.4 + twist * 0.6 + 0.18 * Math.sin(time * 1.9 + i) - release * 0.5);
        points = [
          [x, 5.53, -0.67, r * 1.25],
          [x - 0.16, 4.49, -0.78, r],
          [x - 0.65 - 0.22 * j, 3.32, -1.38, r * 1.04],
          [x - 0.73, 2.1 + 0.9 * f + j * 0.29, -1.84 - f * 0.72, r * 0.88],
          [x - 0.55, 1.3 + 1.88 * f + j * 0.4, -2.33 - f * 0.93, r * 0.85],
        ];
        tip.rotation.x = 1.35 + f * 1.72;
      }
      const [x, y, z] = points.at(-1);
      tip.position.set(x, y, z);
      update([...points, [x, y - 0.22, z, r * 0.79], [x, y - r, z, 0.01]]);
    }
  };
}
