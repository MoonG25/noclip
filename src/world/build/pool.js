// 풀룸: 마른 데크 바닥, 한 단 꺼진 수영장 바닥과 옆면, 가장자리 턱, 전체를 덮는 수면
import * as THREE from 'three';
import { floorQuad, mergeGeometries, worldUV } from '../../render/geometry.js';
import { additive } from '../../render/materials.js';
import { WALL } from '../grid.js';
import { POOL_FLOOR, WATER_Y, Water } from '../water.js';
import { slab } from './site.js';

const LIP = 0.3; // 턱의 폭
const CAUSTICS = [
  { map: 'caustics', opacity: 0.32 },
  { map: 'causticsWide', opacity: 0.24 },
];

export function buildPool(site) {
  const { grid, theme, layout, materials, statics } = site;
  const { S } = grid;
  const { floor, basin } = theme.textures;
  const lit = []; // 물빛이 일렁이는 바닥
  for (let cell = 0; cell < grid.size; cell++) {
    const x = grid.centerX(cell);
    const z = grid.centerZ(cell);
    const wet = layout.water[cell];
    site.put('lambert', { map: wet ? basin : floor }, worldUV(floorQuad(S, S, x, site.groundOf(cell), z), theme.uv.floor));
    if (wet) lit.push(worldUV(floorQuad(S, S, x, POOL_FLOOR + 0.01, z), 1 / 2.4));
    for (const d of [0, 2]) if (isPoolEdge(layout, cell, d)) buildEdge(site, cell, d);
  }

  if (lit.length) {
    const geometry = mergeGeometries(lit);
    for (const { map, opacity } of CAUSTICS) {
      statics.add(new THREE.Mesh(geometry, materials.get('basic', { ...additive, map, color: 0xbfefff, opacity })));
    }
  }

  // 수면: 맵 전체를 덮지만 마른 바닥 아래로는 가려진다. 잔물결 노멀맵으로 형광등 빛이 반짝인다
  const surface = materials.get('phong', {
    map: 'water',
    normalMap: 'waterNormal',
    normalScale: new THREE.Vector2(0.55, 0.55),
    color: 0x8fd0dc,
    emissive: 0x0d3a44,
    specular: 0xffffff,
    shininess: 90,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const sheet = floorQuad(grid.width, grid.depth, grid.width / 2, WATER_Y, grid.depth / 2);
  const mesh = new THREE.Mesh(worldUV(sheet, 1 / 3), surface);
  mesh.renderOrder = 1;
  statics.add(mesh);
  return new Water(materials, surface, CAUSTICS.map((c) => materials.textures.get(c.map)));
}

// 물과 마른 바닥이 벽 없이 맞닿은 자리
function isPoolEdge({ grid, water }, cell, d) {
  return grid.edge(cell, d) !== WALL && water[cell] !== water[grid.neighbor(cell, d)];
}

function buildEdge(site, cell, d) {
  const { grid, theme, layout, spots } = site;
  const { S } = grid;
  const alongZ = d === 0;
  const x = grid.centerX(cell) + (alongZ ? S / 2 : 0);
  const z = grid.centerZ(cell) + (alongZ ? 0 : S / 2);
  const dry = layout.water[cell] ? 1 : -1; // 마른 쪽
  const side = new THREE.PlaneGeometry(S, -POOL_FLOOR);
  if (alongZ) side.rotateY(Math.PI / 2);
  site.put('lambert', { map: theme.textures.basin, side: THREE.DoubleSide }, worldUV(side.translate(x, POOL_FLOOR / 2, z), theme.uv.floor));
  // 턱은 마른 쪽으로 걸친다
  const lip = slab(alongZ, (alongZ ? x : z) + (dry * LIP) / 2, alongZ ? z : x, S, LIP, 0, 0.06);
  site.put('lambert', { map: theme.textures.floor, color: 0xe9ece6 }, worldUV(lip, 1));
  spots.poolEdges.push({ x, z, alongZ, dry });
}
