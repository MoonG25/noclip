// 접촉 그림자: 벽 아래·벽 위·벽 앞 바닥에 은은한 그늘 띠를 깐다. 벽이 바닥에 세워 둔 판처럼 보이지 않게 한다.
// 세 띠를 메시 하나에 담고, 진하기는 정점의 투명도로 나눈다.
import * as THREE from 'three';
import { decal } from '../../render/materials.js';
import { DX, DY, OPEN, WALL } from '../grid.js';

const GAP = 0.004; // 벽면에서 띄우는 거리
const FLOOR_GAP = 0.003;
// 띠마다의 폭(높이)과 진하기
const BASE = { size: 0.7, alpha: 0.62 };
const TOP = { size: 0.4, alpha: 0.4 };
const FLOOR = { size: 0.5, alpha: 0.52 };

class ShadowStrips {
  constructor() {
    this.position = [];
    this.uv = [];
    this.color = [];
    this.index = [];
  }

  // 접합선 위의 두 점에서 (dx, dy, dz) 만큼 뻗는 띠. 접합선 쪽이 진하고 먼 쪽으로 옅어진다
  strip(x0, z0, x1, z1, y, dx, dy, dz, alpha) {
    const at = this.position.length / 3;
    this.position.push(x0, y, z0, x1, y, z1, x0 + dx, y + dy, z0 + dz, x1 + dx, y + dy, z1 + dz);
    this.uv.push(0, 0, 1, 0, 0, 1, 1, 1);
    for (let k = 0; k < 4; k++) this.color.push(0, 0, 0, alpha);
    this.index.push(at, at + 2, at + 1, at + 1, at + 2, at + 3);
  }

  // 칸 안쪽(nx, nz)을 보는 벽면 한 조각의 세 띠. from~to: 벽을 따라간 구간
  face(x, z, nx, nz, from, to, ground, wallH) {
    const ax = nx ? 0 : 1; // 벽을 따라가는 방향
    const az = nx ? 1 : 0;
    const px = x + nx * GAP;
    const pz = z + nz * GAP;
    const ends = [px + ax * from, pz + az * from, px + ax * to, pz + az * to];
    this.strip(...ends, ground, 0, BASE.size, 0, BASE.alpha);
    this.strip(...ends, wallH, 0, -TOP.size, 0, TOP.alpha);
    this.strip(...ends, ground + FLOOR_GAP, nx * FLOOR.size, 0, nz * FLOOR.size, FLOOR.alpha);
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 4));
    return g.setIndex(this.index);
  }
}

export function buildContactShadows(site) {
  const { grid, theme, half, layout } = site;
  const { wallH, doorW } = theme;
  const reach = grid.S / 2;
  const strips = new ShadowStrips();
  for (let cell = 0; cell < grid.size; cell++) {
    const ground = site.groundOf(cell);
    for (let d = 0; d < 4; d++) {
      const edge = grid.edge(cell, d);
      if (edge === OPEN) continue;
      const x = grid.centerX(cell) + DX[d] * half;
      const z = grid.centerZ(cell) + DY[d] * half;
      const spans = edge === WALL ? [[-reach, reach]] : [[-reach, -doorW / 2], [doorW / 2, reach]];
      for (const [from, to] of spans) strips.face(x, z, -DX[d], -DY[d], from, to, ground, wallH);
    }
  }
  for (const [x, z] of layout.pillars) {
    const ground = site.groundOf(grid.cellAt(x + 0.5, z + 0.5));
    for (let d = 0; d < 4; d++) strips.face(x + DX[d] * 0.3, z + DY[d] * 0.3, DX[d], DY[d], -0.3, 0.3, ground, wallH);
  }
  const material = site.materials.get('basic', {
    ...decal(),
    alphaMap: 'ao',
    vertexColors: true,
    side: THREE.DoubleSide,
    forceSinglePass: true, // 없으면 three.js 가 양면 투명 재질을 매 프레임 두 번 그린다
  });
  site.statics.add(new THREE.Mesh(strips.geometry(), material));
}
