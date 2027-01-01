import * as T from 'three';
import { RNG } from '../core/rng.js';

export function texture(kind) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d'),
    r = new RNG(42),
    rnd = (a, b) => r.range(a, b);
  function rect(color, x, y, w, h) {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  }
  function oval(color, x, y, a, b, k = 0) {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, a, b, k, 0, 2 * Math.PI);
    g.fill();
  }
  rect('#f4f0ea', 0, 0, 512, 512);
  if (kind === 'paper') {
    for (let x = 0; x <= 512; x += 64) {
      rect('#a9906655', x - 1, 0, 2, 512);
      rect('#bfaf912b', x - 18, 0, 36, 512);
      for (let y = x % 128; y <= 512; y += 128) {
        for (const s of [-1, 1]) {
          for (let i = 0; i < 16; i++)
            oval('#71634580', x + s * 13 * Math.sin(i / 5), y - 18 + i * 3, 1.7, 2);
          for (let i = 0; i < 3; i++) oval('#766d4c9a', x + s * (10 + 4 * i), y + 12 * i - 9, 4, 9, s * 0.82);
        }
        for (let i = 0; i < 6; i++)
          oval('#9c6657aa', x + 6 * Math.cos(i * 1.05), y - 15 + 6 * Math.sin(i * 1.05), 5, 5);
        oval('#5b4234', x, y - 16, 3, 3);
      }
    }
  } else if (kind === 'wood') {
    for (let i = 0; i < 700; i++) {
      g.strokeStyle = i % 2 ? '#47332424' : '#fdefca55';
      g.lineWidth = rnd(0.25, 3);
      g.beginPath();
      let y = rnd(0, 512);
      for (let j = 0; j <= 32; j++) g.lineTo(j * 16, y + 3 * Math.sin(j * 0.4 + y * 0.02) + rnd(-0.7, 0.7));
      g.stroke();
    }
    for (let j = 0; j < 8; j++) {
      rect('#291d147a', 0, j * 64, 512, 2);
      rect('#47281130', (j * 139) % 512, j * 64, 2, 64);
    }
  } else if (kind === 'rug' || kind === 'knit') {
    for (let x = 0; x < 512; x += 4) rect('#6a403222', x, 0, kind === 'rug' ? 1 : 2, 512);
    for (let y = 0; y < 512; y += 6) rect('#6649321f', 0, y, 512, 1);
    if (kind === 'rug') for (let i = 0; i < 512; i += 128) rect('#8e675624', i, 0, 64, 512);
  } else if (kind === 'photo') {
    rect('#34281d', 0, 0, 512, 512);
    rect('#978058', 8, 8, 496, 496);
    rect('#382821', 16, 16, 480, 480);
    rect('#cdc0a1', 25, 25, 462, 462);
    rect('#776959', 58, 51, 396, 398);
    for (let i = 0; i < 3; i++) {
      const x = 138 + 116 * i,
        y = i === 1 ? 265 : 159;
      oval('#413533', x, y + 207, 84, 158);
      oval('#312c29', x, y, 56, 76);
      oval('#b09876', x, y + 17, 41, 57);
      rect('#5d4b3d', x - 47, y - 10, 95, 21);
    }
    rect('#c4b797', 29, 441, 454, 42);
  } else if (kind === 'shadow' || kind === 'light') {
    g.clearRect(0, 0, 512, 512);
    const grad = g.createRadialGradient(256, 256, 3, 256, 256, 255),
      v = kind === 'light' ? '255,235,202' : '0,0,0';
    for (const [a, t] of [
      [0, 1],
      [0.23, kind === 'light' ? 0.48 : 0.94],
      [0.64, 0.23],
      [1, 0],
    ])
      grad.addColorStop(a, 'rgba(' + v + ',' + t + ')');
    rect(grad, 0, 0, 512, 512);
  } else if (kind === 'tile') {
    for (let j = 0; j < 512; j += 64) {
      rect('#4b433f75', j, 0, 2, 512);
      rect('#4b433f75', 0, j, 512, 2);
    }
  }
  const data = g.getImageData(0, 0, 512, 512),
    pixels = data.data;
  for (let i = 0; i < pixels.length; i += 4) {
    const n = rnd(-1, 1) * (kind === 'rug' ? 49 : kind === 'photo' ? 23 : 15);
    for (let j = 0; j < 3; j++) pixels[i + j] += n;
  }
  g.putImageData(data, 0, 0);
  const map = new T.CanvasTexture(c);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
// Opaque details share colour instances. Vertex UVs follow the actual world length of each face.
export function studio(root) {
  const batches = new Map(),
    dummy = new T.Object3D(),
    maps = new Map();
  function tex(k) {
    if (!maps.has(k)) maps.set(k, texture(k));
    return maps.get(k);
  }
  function place(x, y, z, w, h, d, color, k = 'plain', angle = 0, tilt = 0, roll = 0) {
    const key = k + '-' + (z < 15 ? 0 : z < 28 ? 1 : 2);
    if (!batches.has(key)) batches.set(key, { k, items: [] });
    dummy.position.set(x, y, z);
    dummy.rotation.set(tilt, angle, roll, 'YXZ');
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    batches.get(key).items.push([dummy.matrix.clone(), color]);
  }
  const shade = (x, y, z, w, d, theta = 0) =>
    place(x, y, z, w, d, 1, 0x000000, 'shadow', theta, -Math.PI / 2);
  function halo(x, y, z, w, color = 0xffac58) {
    const sp = new T.Sprite(
      new T.SpriteMaterial({
        map: tex('light'),
        color,
        opacity: 0.32,
        blending: T.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    );
    sp.scale.set(w, w, 1);
    sp.position.set(x, y, z);
    root.add(sp);
    return sp;
  }
  function finish() {
    for (const { k, items } of batches.values()) {
      const round = k === 'ball' || k === 'column' || k === 'shade',
        plane = k === 'shadow' || k === 'light';
      const geo = plane
        ? new T.PlaneGeometry()
        : k === 'ball'
          ? new T.SphereGeometry(0.5, 10, 8)
          : round
            ? new T.CylinderGeometry(k === 'shade' ? 0.31 : 0.5, 0.5, 1, 14)
            : new T.BoxGeometry();
      let mat;
      if (plane)
        mat = new T.MeshBasicMaterial({
          map: tex(k),
          transparent: true,
          depthWrite: false,
          opacity: k === 'shadow' ? 0.78 : 0.62,
          blending: k === 'light' ? T.AdditiveBlending : T.NormalBlending,
        });
      else if (k === 'lit' || k === 'shade') mat = new T.MeshBasicMaterial();
      else if (k === 'glass')
        mat = new T.MeshPhongMaterial({
          color: 0x789ac1,
          transparent: true,
          opacity: 0.085,
          side: T.DoubleSide,
          depthWrite: false,
          shininess: 100,
        });
      else {
        const mapped = !round && k !== 'plain';
        mat = new T.MeshLambertMaterial({ map: mapped ? tex(k) : null });
        if (mapped && k !== 'photo')
          mat.onBeforeCompile = (shader) => {
            shader.vertexShader = shader.vertexShader.replace(
              '#include <uv_vertex>',
              `#include <uv_vertex>
 vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
 vMapUv=uv*(abs(normal.x)>.5?size.zy:abs(normal.y)>.5?size.xz:size.xy)*.56;`,
            );
          };
      }
      const mesh = new T.InstancedMesh(geo, mat, items.length);
      items.forEach(([matrix, c], i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, new T.Color(c));
      });
      mesh.computeBoundingSphere();
      root.add(mesh);
    }
  }
  return { place, shade, halo, finish, tex };
}
