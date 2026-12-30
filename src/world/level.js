// 레벨 하나: 배치(layout)를 만들고, 그 위에 지오메트리와 소품을 지은 뒤, 게임이 매 프레임 쓰는 것들을 모아 둔다.
import * as THREE from 'three';
import { RNG } from '../core/rng.js';
import { generateLayout } from './layout.js';
import { BuildSite } from './build/site.js';
import { buildCeiling, buildFloor, buildLights, buildWalls } from './build/shell.js';
import { buildContactShadows } from './build/contactShadows.js';
import { buildPool } from './build/pool.js';
import { buildClassrooms } from './build/classroom.js';
import { buildTransformers } from './build/station.js';
import { buildExit, buildItems } from './build/items.js';
import { buildDecor } from './build/decor.js';
import { POOL_FLOOR } from './water.js';
import { Sparks } from './sparks.js';

const FURNISH = { classroom: buildClassrooms, station: buildTransformers };

export class Level {
  constructor(theme, seed, materials) {
    this.theme = theme;
    this.seed = seed;
    const rng = new RNG(seed >>> 0);
    const layout = generateLayout(theme, rng);
    const site = new BuildSite(theme, layout, rng, materials);

    // 여기부터의 순서도 난수를 나눠 쓰므로 맵의 일부다
    buildWalls(site); // 충돌은 등록한 순서로 푼다: 벽이 가구보다 먼저다
    if (theme.water) this.water = buildPool(site);
    else buildFloor(site);
    buildCeiling(site);
    buildLights(site);
    this.exit = buildExit(site);
    FURNISH[theme.furnish]?.(site);
    buildContactShadows(site);
    Object.assign(this, buildItems(site));
    buildDecor(site);
    site.batch.addTo(site.statics);
    if (site.spots.electricBoxes.length) this.sparks = new Sparks(materials);

    this.layout = layout; // 방, 시작 칸, 엔티티가 깨어날 칸, 물에 잠긴 칸
    this.grid = layout.grid;
    this.fixtures = layout.fixtures;
    this.colliders = site.colliders;
    this.spots = site.spots;
    this.statics = site.statics;
    this.movables = site.movables;
    this.homes = site.homes;

    this.hall = hallOf(layout);

    this.root = new THREE.Group();
    this.root.add(this.statics, this.movables);
    if (this.water) this.root.add(this.water.group);
    if (this.sparks) this.root.add(this.sparks.group);
    this.copies = this.grid.wrap ? this._surround() : [];
    freeze(this.statics);
  }

  // 순환 맵: 고정 지오메트리를 주변 8칸에 복제해 이음매가 보이지 않게 한다 (지오메트리·재질은 같이 쓴다)
  _surround() {
    const { width, depth } = this.grid;
    const copies = [];
    for (const z of [-depth, 0, depth]) {
      for (const x of [-width, 0, width]) {
        if (!x && !z) continue;
        const group = this.statics.clone();
        group.position.set(x, 0, z);
        this.root.add(group);
        freeze(group);
        copies.push({ group, x, z });
      }
    }
    return copies;
  }

  // 순환 맵: 움직이는 것들을 카메라에서 가장 가까운 자리로 옮기고, 안개 너머의 복제본은 숨긴다
  updateView(eye, far) {
    const { grid } = this;
    if (!grid.wrap) return;
    for (const { object, x, z } of this.homes) {
      object.position.x = eye.x + grid.deltaX(x - eye.x);
      object.position.z = eye.z + grid.deltaZ(z - eye.z);
    }
    for (const { group, x, z } of this.copies) {
      const dx = Math.max(x - eye.x, 0, eye.x - (x + grid.width));
      const dz = Math.max(z - eye.z, 0, eye.z - (z + grid.depth));
      group.visible = Math.hypot(dx, dz) < far;
    }
  }

  update(dt, time) {
    this.sparks?.update(dt);
    this.water?.update(dt, time);
    for (const item of this.items) item.update(dt, time);
  }

  isWaterAt(x, z) {
    return this.layout.water[this.grid.cellAt(x, z)] === 1;
  }
  groundAt(x, z) {
    return this.isWaterAt(x, z) ? POOL_FLOOR : 0;
  }
  surfaceAt(x, z) {
    return this.isWaterAt(x, z) ? 'water' : this.theme.surface;
  }

  ripple(x, z, size, strength) {
    if (this.water && this.isWaterAt(x, z)) this.water.ripple(x, z, size, strength);
  }

  // GPU 에 올린 지오메트리를 내린다. 다음 레벨과 같이 쓰는 것은 다시 그릴 때 저절로 올라간다.
  // 재질은 버리지 않는다 (render/materials.js 참고)
  dispose() {
    this.root.traverse((object) => object.geometry?.dispose());
  }
}

// 가장 넓은 방의 한가운데. 시작 화면의 카메라와 설비실의 큰 기계가 여기에 있다
function hallOf({ grid, rooms, spawn }) {
  if (!rooms.length) return { x: grid.centerX(spawn), z: grid.centerZ(spawn) };
  const { x0, y0, w, h } = rooms.reduce((best, r) => (r.w * r.h > best.w * best.h ? r : best));
  return { x: (x0 + w / 2) * grid.S, z: (y0 + h / 2) * grid.S };
}

// 다시는 움직이지 않는다: 월드 행렬을 한 번만 계산하고, 매 프레임 훑지 않게 한다
function freeze(group) {
  group.updateMatrixWorld(true);
  group.matrixWorldAutoUpdate = false;
}
