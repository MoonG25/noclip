// 설비실: 방마다 벽에 붙은 변압기. 기계 소리가 여기서 난다
import * as THREE from 'three';
import { worldUV } from '../../render/geometry.js';
import { faceCell } from '../grid.js';
import { roomCells } from '../layout.js';
import { slab } from './site.js';

const SIZE = { len: 1.7, height: 2.0, depth: 0.9 };

export function buildTransformers(site) {
  const { layout, grid, rng, reserved, spots } = site;
  const kept = [layout.spawn, faceCell(layout.exitFace)];
  const taken = new Set();
  for (const room of layout.rooms) {
    const faces = [];
    for (const cell of roomCells(grid, room)) if (!kept.includes(cell)) site.pushFreeWalls(cell, faces);
    if (!faces.length) continue;
    rng.shuffle(faces);
    for (const face of faces.slice(0, room.w * room.h >= 6 ? 2 : 1)) {
      if (taken.has(faceCell(face))) continue;
      taken.add(faceCell(face));
      reserved.add(face);
      const spot = site.onWall(face, 0, SIZE.depth / 2 + 0.04);
      buildTransformer(site, spot);
      spots.transformers.push({ x: spot.x, z: spot.z });
    }
  }
}

function buildTransformer(site, { x, z, alongZ, line, along }) {
  site.put('lambert', { map: 'transformer' }, worldUV(slab(alongZ, line, along, SIZE.len, SIZE.depth, 0, SIZE.height), 0.6, 0.5));
  site.block(alongZ, line, along, SIZE.len, SIZE.depth);
  // 위의 단자 세 개
  for (const o of [-0.5, 0, 0.5]) {
    const terminal = new THREE.CylinderGeometry(0.07, 0.09, 0.32, 8);
    terminal.translate(x + (alongZ ? 0 : o), SIZE.height + 0.16, z + (alongZ ? o : 0));
    site.put('lambert', { color: 0x7c6a52 }, terminal);
  }
}
