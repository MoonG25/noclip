import * as THREE from 'three';
import { Dressing } from './batch.js';
import { gradeSurfaces, surfaces } from './surfaces.js';
import { classrooms, lobby, pool, station } from './architecture.js';

function ageBuilding(b) {
  const { lv, r } = b;
  const { wallH, theme } = lv;
  for (const f of lv.fixtures) {
    if (!theme.water && r.chance(0.086)) {
      b.flat('wet', 0xb9bcb7, f.x, 0.009, f.z, r.range(1.2, 4), r.range(2.2, 4), -Math.PI / 2, r.next() * Math.PI);
    }
    for (let d = 0; d < 4; d++) {
      if (lv.getEdge(f.cx, f.cy, d) !== 1) continue;
      b.wall(f.cx, f.cy, d);
      if (!theme.water) {
        const trim = theme.id === 'lobby' ? 0x665133 : 0x414241;
        b.flat('solid', trim, 0, 0.067, 0.013, 3.93, 0.134);
      } else if (lv.isWaterAt(f.x, f.z)) {
        b.flat('solid', 0x297788, 0, 0.071, 0.012, 3.98, 0.096);
      }
      if (r.chance(theme.water ? 0.065 : 0.16)) {
        const h = r.range(1.5, wallH);
        b.flat('stain', 0xffffff, r.range(-0.44, 0.44), wallH - h / 2, 0.009, r.range(0.85, 2.9), h);
      }
      b.frame();
    }
  }
  if (theme.water) return;
  // 하나의 점 구름을 천천히 이동시킨다. 멀리 있는 먼지는 안개에 가려진다.
  const pos = [];
  for (const f of lv.fixtures) {
    if (!f.state) continue;
    for (let i = 0; i < 15; i++)
      pos.push(f.x + r.range(-1.8, 1.8), r.range(0.23, wallH - 0.25), f.z + r.range(-1.8, 1.8));
  }
  const particles = new THREE.BufferGeometry();
  particles.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const motes = new THREE.Points(
    particles,
    new THREE.PointsMaterial({
      size: 0.016,
      color: 0xece3b9,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  lv.group.add(motes);
  lv.motes = motes;
}

export function dressLevel(lv) {
  lv.landmarks = [];
  const maps = surfaces();
  gradeSurfaces(lv, maps);
  const b = new Dressing(lv, maps);
  ageBuilding(b);
  const decorate = { lobby, classrooms, poolrooms: pool, station };
  decorate[lv.theme.id]?.(b);
  b.flush();
}
