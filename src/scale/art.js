import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasMap } from '../broadcast/model.js';
import { RNG } from '../core/rng.js';

export function artKit(root, seed) {
  const rng = new RNG(seed),
    cache = new Map(),
    staticRoot = new T.Group();
  root.add(staticRoot);
  const group = (p) => {
    const o = new T.Group();
    p.add(o);
    return o;
  };
  const mat = (color, roughness = 0.79, metalness = 0) => {
    const id = [color, roughness, metalness].join();
    if (!cache.has(id)) cache.set(id, new T.MeshStandardMaterial({ color, roughness, metalness }));
    return cache.get(id);
  };
  const basic = (color) => new T.MeshBasicMaterial({ color });
  function mesh(p, geo, x, y, z, m) {
    const o = new T.Mesh(geo, typeof m === 'number' ? mat(m) : m);
    o.position.set(x, y, z);
    p.add(o);
    return o;
  }
  const box = (p, x, y, z, w, h, d, m) => mesh(p, new T.BoxGeometry(w, h, d), x, y, z, m);
  const rod = (p, x, y, z, r, h, m, b = r) => mesh(p, new T.CylinderGeometry(r, b, h, 20), x, y, z, m);
  const ball = (p, x, y, z, w, h, d, m) => {
    const o = mesh(p, new T.SphereGeometry(1, 20, 12), x, y, z, m);
    o.scale.set(w, h, d);
    return o;
  };
  const wire = (p, path, r, m) =>
    mesh(
      p,
      new T.TubeGeometry(new T.CatmullRomCurve3(path.map((q) => new T.Vector3(...q))), 16, r, 6),
      0,
      0,
      0,
      m,
    );
  const ring = (p, x, y, z, r, b, m, a = 0, len = 2 * Math.PI) => {
    const o = mesh(p, new T.RingGeometry(r - b, r, 56, 1, a, len), x, y, z, m);
    o.rotation.x = -Math.PI / 2;
    return o;
  };
  const brass = mat(0xcf9147, 0.38, 0.55),
    steel = mat(0x9ca3a0, 0.26, 0.61),
    red = mat(0xbc180d, 0.32, 0.17),
    gold = basic(0xffcd59);
  function pin(p) {
    const o = group(p);
    rod(o, 0, 0.8, 0, 0.055, 1.6, steel, 0.025);
    rod(o, 0, 1.57, 0, 0.26, 0.12, red);
    rod(o, 0, 1.76, 0, 0.17, 0.35, red, 0.11);
    rod(o, 0, 1.96, 0, 0.23, 0.11, red);
    ball(o, 0, 2.01, 0, 0.23, 0.065, 0.23, red);
    return o;
  }
  function sign(p, x, y, z, w, h, str, fg = '#f4e5b3', bg = '#203236') {
    const map = canvasMap(768, Math.max(90, Math.round((768 * h) / w)), (c, W, H) => {
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);
      for (let i = 0; i < 3000; i++) {
        c.fillStyle = rng.pick(['#170d0520', '#f9ce8916']);
        c.fillRect(rng.next() * W, rng.next() * H, 3, 2);
      }
      c.lineWidth = 4;
      c.strokeStyle = fg;
      c.strokeRect(9, 9, W - 18, H - 18);
      c.fillStyle = fg;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const lines = str.split('|');
      const k = (H - 14) / lines.length;
      for (let i = 0; i < lines.length; i++) {
        c.font = 'bold ' + Math.floor(k * (i ? 0.53 : 0.66)) + 'px "Malgun Gothic",sans-serif';
        c.fillText(lines[i], 384, 9 + (i + 0.53) * k, 696);
      }
      for (const s of [27, W - 27]) {
        c.beginPath();
        c.arc(s, H / 2, 6, 0, 6.29);
        c.fill();
      }
    });
    return mesh(p, new T.PlaneGeometry(w, h), x, y, z, new T.MeshBasicMaterial({ map }));
  }
  const shadeMap = canvasMap(128, 128, (c) => {
    const f = c.createRadialGradient(64, 64, 1, 64, 64, 64);
    f.addColorStop(0, '#100804ef');
    f.addColorStop(0.62, '#10080199');
    f.addColorStop(1, '#12060000');
    c.fillStyle = f;
    c.fillRect(0, 0, 128, 128);
  });
  function shadow(p, x, z, w, d, opacity = 0.76) {
    const o = mesh(
      p,
      new T.PlaneGeometry(w, d),
      x,
      0.025,
      z,
      new T.MeshBasicMaterial({ map: shadeMap, transparent: true, depthWrite: false, opacity }),
    );
    o.rotation.x = -Math.PI / 2;
    return o;
  }
  function grain(bg, count, min, max, repeat) {
    const tex = canvasMap(512, 512, (c) => {
      c.fillStyle = bg;
      c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < count; i++) {
        c.fillStyle = rng.pick(['#210e0445', '#200e0440', '#f8e2b43b', '#fde5a744', '#180b0666']);
        const x = rng.next() * 512,
          y = rng.next() * 512,
          r = rng.range(min, max);
        c.beginPath();
        c.ellipse(x, y, r, r * rng.range(0.35, 1), rng.range(0, 3.14), 0, 6.29);
        c.fill();
      }
    });
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(...repeat);
    tex.anisotropy = 4;
    return new T.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 0.035, roughness: 0.94 });
  }
  // Merge fixed pieces in spatial clusters while keeping mechanisms independent.
  function batch(parent = staticRoot) {
    const buckets = new Map();
    for (const o of [...parent.children]) {
      if (!o.isMesh || o.material.transparent) continue;
      const k = o.material.uuid + '_' + Math.floor(o.position.z / 20);
      if (!buckets.has(k)) buckets.set(k, []);
      buckets.get(k).push(o);
    }
    for (const items of buckets.values()) {
      if (items.length < 2) continue;
      for (const o of items) {
        o.updateMatrix();
        o.geometry.applyMatrix4(o.matrix);
        parent.remove(o);
      }
      mesh(parent, mergeGeometries(items.map((o) => o.geometry)), 0, 0, 0, items[0].material);
      for (const o of items) o.geometry.dispose();
    }
  }
  return {
    root,
    s: staticRoot,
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
  };
}
