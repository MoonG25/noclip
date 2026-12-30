// 벽·기둥·바닥·천장과 형광등
import * as THREE from 'three';
import { box, ceilingQuad, floorQuad, mergeGeometries, paintVertices, worldUV } from '../../render/geometry.js';
import { decal } from '../../render/materials.js';
import { OPEN, WALL } from '../grid.js';
import { BROKEN } from '../fixtures.js';
import { POOL_FLOOR } from '../water.js';
import { WALL_T, slab } from './site.js';

const PILLAR = 0.6;

export function buildWalls(site) {
  const { theme, grid, layout, colliders } = site;
  const { wallH, doorW, doorH } = theme;
  const base = theme.water ? POOL_FLOOR : 0; // 벽 아래쪽 끝
  const geometries = [];
  const wall = (alongZ, line, along, len, y0 = base) => {
    geometries.push(slab(alongZ, line, along, len, WALL_T, y0, wallH));
    if (y0 === base) site.block(alongZ, line, along, len, WALL_T);
  };

  const full = grid.S + WALL_T;
  const side = (full - doorW) / 2; // 문 양옆에 남는 벽
  site.eachEdge((state, alongZ, line, along) => {
    if (state === OPEN) return;
    if (state === WALL) return wall(alongZ, line, along, full);
    wall(alongZ, line, along - (doorW + side) / 2, side);
    wall(alongZ, line, along + (doorW + side) / 2, side);
    wall(alongZ, line, along, doorW, doorH); // 문 위
  });
  if (!grid.wrap) {
    for (const x of [0, grid.width]) wall(true, x, grid.depth / 2, grid.depth + WALL_T);
    for (const z of [0, grid.depth]) wall(false, z, grid.width / 2, grid.width + WALL_T);
  }
  for (const [x, z] of layout.pillars) {
    geometries.push(box(PILLAR, wallH - base, PILLAR, x, (wallH + base) / 2, z));
    colliders.addBox(x, z, PILLAR, PILLAR);
  }
  site.put('lambert', { map: theme.textures.wall }, ...geometries.map((g) => worldUV(g, theme.uv.wall)));
}

export function buildFloor(site) {
  const { theme, grid } = site;
  const floor = worldUV(floorQuad(grid.width, grid.depth, grid.width / 2, 0, grid.depth / 2), theme.uv.floor);
  const map = theme.textures.floor;
  if (theme.floorShine) site.put('phong', { map, shininess: theme.floorShine, specular: 0x6e6448 }, floor);
  else site.put('lambert', { map }, floor);
}

export function buildCeiling(site) {
  const { theme, grid } = site;
  const ceiling = ceilingQuad(grid.width, grid.depth, grid.width / 2, theme.wallH, grid.depth / 2);
  site.put('lambert', { map: theme.textures.ceil }, worldUV(ceiling, theme.uv.ceil));
}

// 형광등 패널과, 그 아래 바닥에 고인 빛. 정점 색으로 하나하나의 밝기를 바꾼다.
// 진짜 광원은 가까운 몇 개뿐이라, 먼 바닥이 어두워지는 것을 고인 빛이 메운다
export function buildLights(site) {
  const { theme, layout, materials, statics } = site;
  const { fixtures } = layout;
  const light = new THREE.Color(theme.lights.color);
  const panels = [];
  const glows = [];
  for (let i = 0; i < fixtures.count; i++) {
    const x = fixtures.x[i];
    const z = fixtures.z[i];
    panels.push(paintVertices(ceilingQuad(1.2, 0.6, x, theme.wallH - 0.01, z), [1, 1, 1]));
    const alpha = fixtures.state[i] === BROKEN ? 0 : 1;
    glows.push(paintVertices(floorQuad(3.6, 3.6, x, site.groundOf(i) + 0.006, z), [light.r, light.g, light.b, alpha]));
  }
  const panelGeometry = mergeGeometries(panels);
  const glowGeometry = mergeGeometries(glows);
  statics.add(
    new THREE.Mesh(panelGeometry, materials.get('basic', { map: 'panel', vertexColors: true })),
    new THREE.Mesh(glowGeometry, materials.get('basic', { ...decal(), map: 'glow', vertexColors: true, opacity: theme.lights.pool ?? 0.14 })),
  );
  fixtures.bind(panelGeometry.attributes.color, glowGeometry.attributes.color, new THREE.Color(theme.lights.panel));
}

