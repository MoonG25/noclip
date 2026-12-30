// 건축 현장: 레벨을 짓는 단계들이 함께 쓰는 재료와 좌표 도우미.
// 각 단계는 (site) 를 받아 벽·소품을 batch 에 얹고, 충돌 상자와 소리 나는 자리를 남긴다.
import * as THREE from 'three';
import { Batch } from '../../render/batch.js';
import { box } from '../../render/geometry.js';
import { ColliderGrid } from '../colliders.js';
import { DX, DY, WALL, faceOf, faceCell, faceDir, facingAngle } from '../grid.js';
import { POOL_FLOOR } from '../water.js';

export const WALL_T = 0.2; // 벽 두께

// 벽선을 따라 놓인 상자. line: 벽선 좌표, along: 벽을 따라간 위치
export function slab(alongZ, line, along, len, depth, y0, y1) {
  const y = (y0 + y1) / 2;
  return alongZ ? box(depth, y1 - y0, len, line, y, along) : box(len, y1 - y0, depth, along, y, line);
}

export class BuildSite {
  constructor(theme, layout, rng, materials) {
    this.theme = theme;
    this.layout = layout;
    this.grid = layout.grid;
    this.rng = rng;
    this.materials = materials;
    this.colliders = new ColliderGrid(layout.grid);
    this.batch = new Batch();
    this.statics = new THREE.Group(); // 벽·바닥처럼 움직이지 않는 것
    this.movables = new THREE.Group(); // 아이템·쪽지·출구
    this.homes = []; // movables 의 제자리 (순환 맵에서 카메라에 가까운 쪽으로 옮길 때 쓴다)
    this.reserved = new Set([layout.exitFace]); // 이미 무언가 붙은 벽면
    // 소리와 연출이 쓰는 자리
    this.spots = { boards: [], poolEdges: [], drains: [], pipes: [], electricBoxes: [], transformers: [] };
    this.half = this.grid.S / 2 - WALL_T / 2; // 칸 중심에서 벽면까지
  }

  put(type, params, ...geometries) {
    this.batch.put(this.materials.get(type, params), ...geometries);
  }

  place(object, x, y, z) {
    object.position.set(x, y, z);
    this.movables.add(object);
    this.homes.push({ object, x, z });
  }

  groundOf(cell) {
    return this.layout.water[cell] ? POOL_FLOOR : 0;
  }

  // 벽면 위의 한 점. s: 벽을 따라 옮김, off: 벽에서 띄우는 거리.
  // ry 는 칸 안쪽을 보는 각도, alongZ·line·along 은 slab 과 block 에 넘기는 같은 점의 벽 기준 좌표
  onWall(face, s = 0, off = 0) {
    const cell = faceCell(face);
    const d = faceDir(face);
    const alongZ = d < 2;
    const k = this.half - off;
    const x = this.grid.centerX(cell) + DX[d] * k + (alongZ ? 0 : s);
    const z = this.grid.centerZ(cell) + DY[d] * k + (alongZ ? s : 0);
    return { x, z, ry: facingAngle(d), alongZ, line: alongZ ? x : z, along: alongZ ? z : x };
  }

  isFreeWall(face) {
    return this.grid.edge(faceCell(face), faceDir(face)) === WALL && !this.reserved.has(face);
  }

  // 아직 아무것도 붙지 않은 벽면. accept(칸)으로 칸을 고른다
  freeWalls(accept) {
    const out = [];
    for (let cell = 0; cell < this.grid.size; cell++) if (accept(cell)) this.pushFreeWalls(cell, out);
    return out;
  }

  pushFreeWalls(cell, out) {
    for (let d = 0; d < 4; d++) if (this.isFreeWall(faceOf(cell, d))) out.push(faceOf(cell, d));
  }

  // 칸과 칸 사이의 벽선을 한 번씩 훑는다: visit(벽 상태, z 축 방향인가, 벽선 좌표, 벽 가운데)
  eachEdge(visit) {
    const { grid } = this;
    for (const d of [0, 2]) {
      const alongZ = d === 0;
      for (let cell = 0; cell < grid.size; cell++) {
        if (grid.neighbor(cell, d) < 0) continue; // 맵 바깥 경계
        const line = ((alongZ ? grid.col(cell) : grid.row(cell)) + 1) * grid.S;
        visit(grid.edge(cell, d), alongZ, line, alongZ ? grid.centerZ(cell) : grid.centerX(cell));
      }
    }
  }

  // slab 과 같은 자리를 막는다
  block(alongZ, line, along, len, depth, soft = false) {
    if (alongZ) this.colliders.addBox(line, along, depth, len, soft);
    else this.colliders.addBox(along, line, len, depth, soft);
  }
}
