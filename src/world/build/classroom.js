// 교실: 방마다 칠판·교탁·책상, 복도에는 사물함
import * as THREE from 'three';
import { worldUV } from '../../render/geometry.js';
import { DX, DY, WALL, facingAngle, faceOf } from '../grid.js';
import { roomCells } from '../layout.js';
import { deskBounds, deskGeometry } from '../props/desk.js';
import { WALL_T, slab } from './site.js';

const BOARD_Y = 1.55;
const WOOD = { map: 'wood' };
const LOCKER = { height: 1.85, depth: 0.45, width: 0.45, chance: 0.3 };

export function buildClassrooms(site) {
  for (const room of site.layout.rooms) furnishRoom(site, room);
  buildLockers(site);
}

function furnishRoom(site, room) {
  const { grid, spots, reserved } = site;
  const { S } = grid;
  const bounds = {
    minX: room.x0 * S + WALL_T / 2,
    maxX: (room.x0 + room.w) * S - WALL_T / 2,
    minZ: room.y0 * S + WALL_T / 2,
    maxZ: (room.y0 + room.h) * S - WALL_T / 2,
  };
  const { d, run } = pickBoardWall(grid, room);
  const nx = -DX[d]; // 칠판이 바라보는 방향
  const nz = -DY[d];
  const middle = ((d < 2 ? room.y0 : room.x0) + run.start + run.length / 2) * S;
  const x = d === 0 ? bounds.maxX : d === 1 ? bounds.minX : middle;
  const z = d === 2 ? bounds.maxZ : d === 3 ? bounds.minZ : middle;
  const width = Math.min(run.length * S - 1.2, 5.5);
  const height = width * 0.375;
  const board = new THREE.PlaneGeometry(width, height).rotateY(facingAngle(d)).translate(x + nx * 0.02, BOARD_Y, z + nz * 0.02);
  site.put('lambert', { map: 'chalkboard' }, board);
  spots.boards.push({ x, z, nx, nz, ry: facingAngle(d), top: BOARD_Y + height / 2 });
  // 칠판 벽에는 쪽지가 붙지 않게
  for (const cell of roomCells(grid, room)) reserved.add(faceOf(cell, d));

  // 교탁
  const alongZ = nx !== 0;
  const line = (alongZ ? x : z) + (nx + nz) * 1.02;
  const along = alongZ ? z : x;
  site.put('lambert', WOOD, worldUV(slab(alongZ, line, along, 1.4, 0.7, 0, 0.78), 1.5));
  site.block(alongZ, line, along, 1.4, 0.7, true);

  placeDesks(site, bounds, d, room, spots.boards.at(-1));
}

// 칠판 쪽 벽: 실제 벽 상태를 보고, 문 없이 가장 길게 이어진 벽을 고른다
// (연결성 보정 단계에서 교실 벽에 새 문이 뚫릴 수 있다)
function pickBoardWall(grid, room) {
  const walls = [0, 1, 2, 3].map((d) => {
    const run = { start: 0, length: 0 };
    let current = 0;
    let doors = 0;
    const count = d < 2 ? room.h : room.w;
    for (let i = 0; i < count; i++) {
      const x = d === 0 ? room.x0 + room.w - 1 : d === 1 ? room.x0 : room.x0 + i;
      const y = d === 2 ? room.y0 + room.h - 1 : d === 3 ? room.y0 : room.y0 + i;
      if (grid.edge(grid.index(x, y), d) !== WALL) {
        current = 0;
        doors++;
      } else if (++current > run.length) {
        run.start = i - current + 1;
        run.length = current;
      }
    }
    return { d, doors, run };
  });
  return walls.sort((a, b) => b.run.length - a.run.length || a.doors - b.doors)[0];
}

// 학생 책상 격자. 칠판 앞은 비워 둔다
function placeDesks(site, { minX, maxX, minZ, maxZ }, d, room, board) {
  const { rng, colliders, grid, spots } = site;
  const step = grid.S / 2;
  for (let ix = 0; ix < room.w * 2; ix++) {
    for (let iz = 0; iz < room.h * 2; iz++) {
      const angle = facingAngle(d) + (room.id % 3 === 2 ? Math.PI : 0) + (rng.next() - .5) * .24;
      const x = room.x0 * grid.S + (ix + .5) * step - Math.sin(angle) * .25;
      const z = room.y0 * grid.S + (iz + .5) * step - Math.cos(angle) * .25;
      if (room.id % 3 === 1 && (x - (minX+maxX)/2)**2 + (z - (minZ+maxZ)/2)**2 < 3.6) continue;
      if (Math.abs((x-board.x)*board.nx + (z-board.z)*board.nz) < 2) continue;
      (spots.desks ||= []).push({x, z, a: angle});
      site.put('lambert', WOOD, deskGeometry('wood', x, z, angle));
      site.put('lambert', { color: 0x5d6166 }, deskGeometry('metal', x, z, angle));
      colliders.add(...deskBounds(x, z, angle), true);
    }
  }
}

function buildLockers(site) {
  const { grid, layout, rng, reserved } = site;
  const { height, depth, width, chance } = LOCKER;
  const len = grid.S - 1.0;
  for (const face of site.freeWalls((cell) => layout.roomOf[cell] < 0)) {
    if (!rng.chance(chance)) continue;
    reserved.add(face);
    const { alongZ, line, along } = site.onWall(face, 0, depth / 2);
    const locker = slab(alongZ, line, along, len, depth, 0, height);
    site.put('lambert', { map: 'locker' }, worldUV(locker, 1 / width, 1 / height, along - len / 2));
    site.block(alongZ, line, along, len, depth);
  }
}
