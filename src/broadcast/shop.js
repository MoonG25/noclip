import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasMap } from './model.js';
import { RNG } from '../core/rng.js';

function surface(type, rng) {
  const map = canvasMap(512, 512, (c, w, h) => {
    c.fillStyle = { wood: '#996546', foam: '#aca182', tile: '#646460', drape: '#354052', iron: '#484d4b' }[type];
    c.fillRect(0, 0, w, h);
    if (type === 'drape')
      for (let i = 0; i < w; i++) {
        const l = Math.sin(i * 0.124) + 0.25 * Math.cos(i * 0.24);
        c.fillStyle = 'rgba(0,0,0,' + (0.37 + 0.32 * l) + ')';
        c.fillRect(i, 0, 1, h);
      }
    if (type === 'wood')
      for (let i = 0; i < 1100; i++) {
        c.fillStyle = rng.pick(['#280d0321', '#ffc78515']);
        c.fillRect(rng.int(0, w), rng.int(-200, h), rng.range(0.6, 3), rng.int(14, 340));
      }
    if (type === 'foam') {
      c.fillStyle = '#231d15';
      for (let x = 4; x < w; x += 9) for (let y = 4; y < h; y += 9) c.fillRect(x, y, 2.8, 3);
    }
    if (type !== 'drape') {
      for (let x = 0; x < w; x += type === 'tile' ? 128 : 256) {
        c.fillStyle = '#171412b0';
        c.fillRect(x, 0, 2, h);
        c.fillStyle = '#ddd0a534';
        c.fillRect(x + 2, 0, 2, h);
        if (type !== 'wood') {
          c.fillStyle = '#191619a0';
          c.fillRect(0, x, w, 2);
        }
      }
    }
    const im = c.getImageData(0, 0, w, h);
    for (let i = 0; i < im.data.length; i += 4) {
      const f = rng.range(0.78, 1.13);
      for (let j = 0; j < 3; j++) im.data[i + j] *= f;
    }
    c.putImageData(im, 0, 0);
    for (let i = 0; i < 230; i++) {
      const x = rng.int(0, w),
        y = rng.int(0, h),
        r = rng.int(1, 48);
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, '#120d0936');
      g.addColorStop(1, '#14100800');
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return new T.MeshPhongMaterial({
    map,
    shininess: type === 'tile' ? 33 : 8,
    specular: type === 'tile' ? 0x494945 : 0x111111,
  });
}

export function workshop(root, seed) {
  const rng = new RNG(seed),
    mats = {},
    buckets = new Map();
  for (const k of ['wood', 'foam', 'tile', 'drape', 'iron']) mats[k] = surface(k, rng);
  const paint = (k) => (mats[k] ??= new T.MeshLambertMaterial({ color: k }));
  const basic = (color) => new T.MeshBasicMaterial({ color });
  function mesh(parent, geo, x, y, z, k) {
    const m = new T.Mesh(geo, k.isMaterial ? k : paint(k));
    parent.add(m);
    m.position.set(x, y, z);
    return m;
  }
  function box(x, y, z, w, h, d, k, parent = root) {
    const geo = new T.BoxGeometry(w, h, d);
    if (typeof k === 'string' && mats[k]) {
      const uv = geo.attributes.uv;
      for (let i = 0; i < 24; i++)
        uv.setXY(i, (uv.getX(i) * (i < 8 ? d : w)) / 2, (uv.getY(i) * (i >= 8 && i < 16 ? d : h)) / 2);
    }
    return mesh(parent, geo, x, y, z, k);
  }
  function rod(a, b, r, k, parent = root) {
    const p = new T.Vector3(...a),
      q = new T.Vector3(...b),
      d = q.clone().sub(p);
    const m = mesh(parent, new T.CylinderGeometry(r, r, d.length(), 10), ...p.lerp(q, 0.5).toArray(), k);
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
    return m;
  }
  function wire(points, r = 0.018, k = 0x121111, parent = root) {
    const line = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    return mesh(parent, new T.TubeGeometry(line, points.length * 5, r, 6), 0, 0, 0, k);
  }
  function label(x, y, z, w, h, text, bg = '#242b29', fg = '#f7eacd', angle = 0, parent = root) {
    const map = canvasMap(512, Math.max(60, Math.round((512 * h) / w)), () => {});
    const m = mesh(parent, new T.PlaneGeometry(w, h), x, y, z, new T.MeshBasicMaterial({ map }));
    m.rotation.y = angle;
    m.write = (value, color = fg, base = bg) => {
      if (m.last === value + color + base) return;
      m.last = value + color + base;
      const c = map.image.getContext('2d'),
        H = map.image.height;
      c.fillStyle = base;
      c.fillRect(0, 0, 512, H);
      c.strokeStyle = color;
      c.lineWidth = 2;
      c.strokeRect(6, 6, 500, H - 12);
      const rows = value.split('\n'),
        step = (H - 10) / rows.length;
      c.fillStyle = color;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = 'bold ' + Math.min(step * 0.74, 132) + 'px "Malgun Gothic", sans-serif';
      rows.forEach((t, i) => c.fillText(t, 256, 7 + step * (i + 0.5), 476));
      map.needsUpdate = true;
    };
    m.write(text);
    return m;
  }
  const grad = canvasMap(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.43, '#ffffff73');
    g.addColorStop(1, '#ffffff00');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const shade = new T.MeshBasicMaterial({
    map: grad,
    transparent: true,
    depthWrite: false,
    color: 0x050401,
    opacity: 0.9,
  });
  function shadow(x, z, w, d) {
    const m = mesh(root, new T.PlaneGeometry(w, d), x, 0.009, z, shade);
    m.rotation.x = -Math.PI / 2;
  }
  function halo(x, y, z, size, color, opacity = 0.26) {
    const m = new T.Sprite(
      new T.SpriteMaterial({
        map: grad,
        color,
        transparent: true,
        opacity,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    m.position.set(x, y, z);
    m.scale.setScalar(size);
    root.add(m);
    return m;
  }
  function batch() {
    for (const o of [...root.children]) {
      if (!o.isMesh || o.userData.dynamic || o.write) continue;
      o.updateMatrix();
      const key = o.material;
      if (!buckets.has(key)) buckets.set(key, new Map());
      const group = buckets.get(key),
        zone = Math.floor(o.position.z / 12);
      if (!group.has(zone)) group.set(zone, []);
      group.get(zone).push(o.geometry.applyMatrix4(o.matrix));
      root.remove(o);
    }
    for (const [mat, zones] of buckets)
      for (const gs of zones.values()) {
        mesh(root, mergeGeometries(gs), 0, 0, 0, mat);
        gs.forEach((g) => g.dispose());
      }
    buckets.clear();
  }
  return { box, rod, wire, label, shadow, halo, batch, basic, mesh, rng, grad };
}

export function dispose(root) {
  const resources = new Set();
  root.traverse((o) => {
    if (o.geometry && !o.isSprite) resources.add(o.geometry);
    if (o.material) {
      resources.add(o.material);
      if (o.material.map) resources.add(o.material.map);
    }
  });
  resources.forEach((r) => r.dispose());
}
