// 충돌: 상자(AABB)를 칸별로 나눠 담아, 내 칸의 것만 검사한다.
import { clamp } from '../core/math.js';

const REACH = 0.6; // 이만큼 떨어진 칸에도 등록한다 (가장 큰 충돌 반지름보다 크게)

export class ColliderGrid {
  constructor(grid) {
    this.grid = grid;
    this.buckets = Array.from({ length: grid.size }, () => []);
  }

  // 중심과 크기로 상자를 더한다. soft: 책상 같은 가구. 플레이어만 막고 엔티티는 통과한다
  addBox(cx, cz, w, d, soft = false) {
    this.add(cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2, soft);
  }

  add(minX, minZ, maxX, maxZ, soft = false) {
    const { wrap, width, depth } = this.grid;
    const xs = [0];
    const zs = [0];
    if (wrap) {
      // 맵 끝에 걸친 것은 반대편에도 둔다
      if (minX < 1) xs.push(width);
      if (maxX > width - 1) xs.push(-width);
      if (minZ < 1) zs.push(depth);
      if (maxZ > depth - 1) zs.push(-depth);
    }
    for (const ox of xs) {
      for (const oz of zs) this._register({ minX: minX + ox, minZ: minZ + oz, maxX: maxX + ox, maxZ: maxZ + oz, soft });
    }
  }

  _register(box) {
    const { S, W, H } = this.grid;
    const x0 = Math.max(0, Math.floor((box.minX - REACH) / S));
    const x1 = Math.min(W - 1, Math.floor((box.maxX + REACH) / S));
    const y0 = Math.max(0, Math.floor((box.minZ - REACH) / S));
    const y1 = Math.min(H - 1, Math.floor((box.maxZ + REACH) / S));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.buckets[y * W + x].push(box);
  }

  hits(x, z, r) {
    const bucket = this.buckets[this.grid.cellAt(x, z)];
    for (let i = 0; i < bucket.length; i++) {
      const c = bucket[i];
      const dx = x - clamp(x, c.minX, c.maxX);
      const dz = z - clamp(z, c.minZ, c.maxZ);
      if (dx * dx + dz * dz < r * r) return true;
    }
    return false;
  }

  // 원(반지름 r)을 상자들 밖으로 밀어낸다. 벽을 따라 미끄러지게 된다
  resolve(pos, r, skipSoft = false) {
    const { grid } = this;
    for (let iter = 0; iter < 2; iter++) {
      const bucket = this.buckets[grid.cellAt(pos.x, pos.z)];
      for (let i = 0; i < bucket.length; i++) {
        if (!(skipSoft && bucket[i].soft)) pushOut(pos, r, bucket[i]);
      }
    }
    if (grid.wrap) grid.wrapPosition(pos);
    else {
      pos.x = clamp(pos.x, r, grid.width - r);
      pos.z = clamp(pos.z, r, grid.depth - r);
    }
  }
}

function pushOut(pos, r, c) {
  const dx = pos.x - clamp(pos.x, c.minX, c.maxX);
  const dz = pos.z - clamp(pos.z, c.minZ, c.maxZ);
  const d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return;
  if (d2 > 1e-8) {
    const d = Math.sqrt(d2);
    pos.x += (dx / d) * (r - d);
    pos.z += (dz / d) * (r - d);
    return;
  }
  // 상자 안에 들어와 있다: 가장 가까운 면으로 빼낸다
  const left = pos.x - c.minX;
  const right = c.maxX - pos.x;
  const top = pos.z - c.minZ;
  const bottom = c.maxZ - pos.z;
  const m = Math.min(left, right, top, bottom);
  if (m === left) pos.x = c.minX - r;
  else if (m === right) pos.x = c.maxX + r;
  else if (m === top) pos.z = c.minZ - r;
  else pos.z = c.maxZ + r;
}
