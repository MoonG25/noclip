// 벽·천장·바닥에 드문드문 놓는 작은 소품. 레벨 설정의 decor 목록이 이름과 밀도를 고른다.
// 난수를 쓰는 순서가 배치를 정하므로 목록의 순서를 바꾸면 같은 시드가 다른 모습이 된다.
import * as THREE from 'three';
import { ceilingQuad, floorQuad, tube } from '../../render/geometry.js';
import { decal } from '../../render/materials.js';
import { DOOR, DX, DY, faceCell, faceDir } from '../grid.js';
import { roomPerimeter } from '../layout.js';
import { POOL_FLOOR } from '../water.js';
import { WALL_T, slab } from './site.js';

const FRAME = { color: 0x4f3b26 };
const PIPE = { color: 0x5b5246 };

const DECOR = { outlets, vents, noticeBoards, wallClocks, classDoors, drains, poolFittings, pipes, electricBoxes };

export function buildDecor(site) {
  const faces = site.rng.shuffle(site.freeWalls((cell) => !site.layout.water[cell]));
  for (const options of site.theme.decor) DECOR[options.kind](site, faces, options);
}

const share = (faces, ratio) => Math.floor(faces.length * ratio);
const vec = (x, y, z) => new THREE.Vector3(x, y, z);
// 벽에 붙은 자리(p)에 맞춰 돌려 놓는다
const mount = (geometry, p, y) => geometry.rotateY(p.ry).translate(p.x, y, p.z);

function outlets(site, faces, { density }) {
  for (const face of faces.slice(0, share(faces, density))) {
    const s = site.rng.range(-1.3, 1.3);
    site.put('lambert', { color: 0xe6e2d6 }, mount(new THREE.BoxGeometry(0.075, 0.115, 0.012), site.onWall(face, s, 0.006), 0.3));
    // 판 앞면에 살짝 튀어나온 콘센트 구멍 두 개
    for (const dy of [0.018, -0.018]) {
      site.put('basic', { color: 0x15130f }, mount(new THREE.BoxGeometry(0.03, 0.014, 0.004), site.onWall(face, s, 0.0135), 0.3 + dy));
    }
  }
}

// 천장 환기구 (조명 패널을 피해 한쪽으로 비켜 둔다)
function vents(site, _faces, { chance }) {
  const { grid, rng, theme } = site;
  for (let cell = 0; cell < grid.size; cell++) {
    if (!rng.chance(chance)) continue;
    const d = rng.int(0, 3);
    const x = grid.centerX(cell) + DX[d] * 1.25;
    const z = grid.centerZ(cell) + DY[d] * 1.25;
    site.put('lambert', { map: 'vent' }, ceilingQuad(0.55, 0.55, x, theme.wallH - 0.006, z));
  }
}

// 복도 게시판
function noticeBoards(site, faces, { skip, chance, max }) {
  let count = 0;
  for (const face of faces.slice(share(faces, skip))) {
    if (count >= max) return;
    if (site.layout.roomOf[faceCell(face)] >= 0 || !site.rng.chance(chance)) continue;
    const p = site.onWall(face, site.rng.range(-0.8, 0.8), 0.012);
    site.put('lambert', { map: 'corkboard' }, mount(new THREE.BoxGeometry(1.35, 0.9, 0.024), p, 1.5));
    site.reserved.add(face);
    count++;
  }
}

// 칠판 위 시계
function wallClocks(site) {
  for (const { x, z, nx, nz, ry, top } of site.spots.boards) {
    const y = Math.min(site.theme.wallH - 0.28, top + 0.32);
    const at = (off) => ({ x: x + nx * off, z: z + nz * off, ry });
    const rim = new THREE.CylinderGeometry(0.245, 0.245, 0.05, 28, 1, true).rotateX(Math.PI / 2);
    site.put('lambert', { map: 'clock' }, mount(new THREE.CircleGeometry(0.22, 28), at(0.052), y));
    site.put('lambert', { color: 0x2b2a28, side: THREE.DoubleSide }, mount(rim, at(0.026), y));
  }
}

// 모든 문틀에 나무 테두리. 교실 출입문에는 열어 둔 미닫이문과 '3-2' 표지판
function classDoors(site) {
  const { grid, layout, rng, theme } = site;
  const { doorW, doorH } = theme;
  site.eachEdge((state, alongZ, line, along) => {
    if (state !== DOOR) return;
    const depth = WALL_T + 0.08;
    for (const s of [-1, 1]) site.put('lambert', FRAME, slab(alongZ, line, along + s * (doorW / 2 + 0.04), 0.08, depth, 0, doorH + 0.06));
    site.put('lambert', FRAME, slab(alongZ, line, along, doorW + 0.16, depth, doorH, doorH + 0.09));
  });
  for (const room of layout.rooms) {
    // 교실 둘레를 직접 훑는다 (연결성 보정으로 나중에 뚫린 문도 포함)
    for (const face of roomPerimeter(layout, room)) {
      if (grid.edge(faceCell(face), faceDir(face)) !== DOOR) continue;
      const { alongZ, along, line } = site.onWall(face, 0, -WALL_T / 2);
      const out = faceDir(face) % 2 ? -1 : 1; // 복도 쪽
      const open = rng.chance(0.5) ? 1 : -1; // 문을 밀어 둔 쪽
      const rail = line + out * (WALL_T / 2 + 0.03);
      site.put('lambert', { map: 'classDoor' }, slab(alongZ, rail, along + open * doorW, doorW, 0.035, 0.01, doorH - 0.02));
      site.put('lambert', FRAME, slab(alongZ, rail, along + (open * doorW) / 2, doorW * 2 + 0.12, 0.05, doorH + 0.09, doorH + 0.15));
      // 복도로 튀어나온 학급 표지판
      const sign = line + out * (WALL_T / 2 + 0.29);
      site.put('lambert', { map: 'classPlate' }, slab(alongZ, sign, along - open * 0.2, 0.035, 0.56, doorH + 0.32, doorH + 0.52));
    }
  }
}

// 데크 배수구
function drains(site, _faces, { chance }) {
  const { grid, layout, rng, spots } = site;
  for (let cell = 0; cell < grid.size; cell++) {
    if (layout.water[cell] || !rng.chance(chance)) continue;
    const x = grid.centerX(cell) + rng.range(-1.2, 1.2);
    const z = grid.centerZ(cell) + rng.range(-1.2, 1.2);
    const grate = new THREE.CircleGeometry(0.2, 20).rotateX(-Math.PI / 2).translate(x, 0.004, z);
    site.put('lambert', { map: 'drain', transparent: true, alphaTest: 0.5 }, grate);
    spots.drains.push({ x, z });
  }
}

// 수영장 가장자리의 사다리와 수심 표시
function poolFittings(site) {
  for (const edge of site.spots.poolEdges) {
    const roll = site.rng.next();
    if (roll > 0.26) continue;
    const s = site.rng.range(-1.1, 1.1);
    if (roll < 0.14) ladder(site, edge, s);
    else depthMark(site, edge, s);
  }
}

function ladder(site, { x, z, alongZ, dry }, s) {
  const at = (along, across, y) => (alongZ ? vec(x + across, y, z + along) : vec(x + along, y, z + across));
  const bar = (from, to, radius) => site.put('phong', { color: 0xc9d0d3, specular: 0xffffff, shininess: 90 }, tube(from, to, radius));
  const wet = -dry * 0.16;
  const deck = dry * 0.28;
  for (const a of [s - 0.24, s + 0.24]) {
    bar(at(a, wet, POOL_FLOOR + 0.05), at(a, wet, 0.82), 0.022);
    bar(at(a, wet, 0.82), at(a, deck, 0.82), 0.022);
    bar(at(a, deck, 0.82), at(a, deck, 0.05), 0.022);
  }
  for (const y of [-0.22, -0.5, -0.78]) bar(at(s - 0.24, wet, y), at(s + 0.24, wet, y), 0.016);
}

// 물에서 읽히도록 글자의 위쪽이 마른 쪽을 향한다
function depthMark(site, { x, z, alongZ, dry }, s) {
  const across = dry * 0.62;
  const mark = floorQuad(0.75, 0.28).rotateY(alongZ ? Math.atan2(dry, 0) : Math.atan2(0, dry));
  mark.translate(x + (alongZ ? across : s), 0.005, z + (alongZ ? s : across));
  site.put('lambert', { ...decal(), map: 'depthMark' }, mark);
}

// 천장 밑을 따라 달리는 배관 두 줄, 군데군데 바닥까지 내려오는 세로 배관
function pipes(site, faces) {
  const { rng, theme, grid, spots } = site;
  const reach = grid.S / 2 + 0.1;
  const y = theme.wallH - 0.35;
  const run = (face, off, height, radius, material) => {
    const a = site.onWall(face, -reach, off);
    const b = site.onWall(face, reach, off);
    site.put('lambert', material, tube(vec(a.x, height, a.z), vec(b.x, height, b.z), radius));
  };
  for (const face of faces) {
    if (!rng.chance(0.55)) continue;
    run(face, 0.16, y, 0.11, PIPE);
    if (rng.chance(0.6)) run(face, 0.1, y - 0.34, 0.055, { color: 0x7a2e22 });
    const { x, z } = site.onWall(face, 0, 0.16);
    spots.pipes.push({ x, y, z });
    if (rng.chance(0.12)) valvePipe(site, face, rng.range(-1.4, 1.4), y);
  }
}

function valvePipe(site, face, s, top) {
  const p = site.onWall(face, s, 0.16);
  site.put('lambert', PIPE, tube(vec(p.x, 0, p.z), vec(p.x, top, p.z), 0.08));
  site.put('lambert', { color: 0xa8281c }, mount(new THREE.TorusGeometry(0.13, 0.02, 5, 12), site.onWall(face, s, 0.3), 1.25));
}

// 분전반: 합선 불꽃과 지지직 소리가 여기서 난다
function electricBoxes(site, faces, { density }) {
  for (const face of faces.slice(0, share(faces, density))) {
    const s = site.rng.range(-1.1, 1.1);
    site.put('lambert', { color: 0x5e625e }, mount(new THREE.BoxGeometry(0.42, 0.56, 0.16), site.onWall(face, s, 0.09), 1.4));
    site.put('lambert', { map: 'elecBox' }, mount(new THREE.PlaneGeometry(0.4, 0.52), site.onWall(face, s, 0.171), 1.4));
    const { x, z } = site.onWall(face, s, 0.29);
    site.spots.electricBoxes.push({ x, y: 1.4, z });
  }
}
