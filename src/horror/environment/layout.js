// 미로의 표면 장식과 별도로, 실제로 통과할 수 있는 동선을 먼저 정한다.
import { RNG } from '../../core/rng.js';

export function shapeRoutes(layout, theme, seed) {
  const { grid, rooms } = layout;
  const { W, H, S } = grid;
  const lv = {
    seed,
    spawnCell: [grid.col(layout.spawn), grid.row(layout.spawn)],
    getEdge: (x,y,d) => grid.edge(grid.index(x,y), d),
    setEdge: (x,y,d,state) => grid.setEdge(grid.index(x,y), d, state),
    nb(x,y,d) {
      const n = grid.neighbor(grid.index(x,y), d);
      return n < 0 ? null : [grid.col(n), grid.row(n)];
    },
  };
  const rng = new RNG(lv.seed ^ 314);
  const exits = (x, y) => [0, 1, 2, 3].filter((d) => lv.getEdge(x, y, d) !== 1);
  // 4칸을 넘는 외길의 시작 부분에 되돌아오는 문을 낸다.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (exits(x, y).length !== 1) continue;
      let cell = [x, y],
        from = -1;
      const branch = [];
      while (branch.length < 5) {
        const onward = exits(...cell).filter((d) => d !== from);
        if (onward.length !== 1) break;
        branch.push(cell);
        cell = lv.nb(...cell, onward[0]);
        from = onward[0] ^ 1;
      }
      if (branch.length < 5) continue;
      const candidates = [];
      for (const [cx, cy] of branch) {
        for (let d = 0; d < 4; d++) {
          const n = lv.nb(cx, cy, d);
          if (!n || lv.getEdge(cx, cy, d) !== 1) continue;
          if (branch.some(([a, b]) => a === n[0] && b === n[1])) continue;
          candidates.push([cx, cy, d]);
        }
        if (candidates.length) break;
      }
      if (candidates.length) lv.setEdge(...rng.pick(candidates), 2);
    }
  // 큰 홀의 기둥은 일정한 박자로 반복하되 중앙 한 칸이 어긋난다.
  if (theme.id !== 'lobby' && !theme.water) return;
  const [sx, sy] = lv.spawnCell;
  const ranked = [...rooms].sort((a, b) => b.w * b.h - a.w * a.h);
  const hall =
    ranked.find((r) => !theme.water || sx < r.x0 - 1 || sy < r.y0 - 1 || sx > r.x0 + r.w || sy > r.y0 + r.h) ||
    ranked[0];
  if (!hall) return;
  layout.hall = hall;
  const { x0, y0, w, h } = hall;
  for (let x = 1; x < w; x++)
    for (let y = 1; y < h; y++) {
      const px = (x0 + x) * S,
        pz = (y0 + y) * S;
      if (theme.id === 'lobby' && x === w / 2 && y === h / 2) continue;
      if (!layout.pillars.some(([a, b]) => a === px && b === pz)) layout.pillars.push([px, pz]);
    }
  if (theme.id === 'lobby') {
    // 타이틀 카메라는 방 정중앙을 사용한다.
    layout.pillars = layout.pillars.filter(([x, z]) => x !== (x0 + w / 2) * S || z !== (y0 + h / 2) * S);
  }
}

export function freeEntitySpawn(lv) {
  if (lv.wrap) return;
  const start = lv.center(...lv.spawnCell);
  const safe = (p) => !lv.hitsCollider(p.x, p.z, 0.43) && Math.hypot(p.x - start.x, p.z - start.z) >= 12;
  const c = lv.center(...lv.entityCell);
  if (safe(c)) return;
  for (let i = 0; i < lv.spawnDist.length; i++) {
    if (lv.spawnDist[i] < lv.maxDist * 0.55) continue;
    const cell = [i % lv.W, Math.floor(i / lv.W)];
    const p = lv.center(...cell);
    if (safe(p)) {
      lv.layout.entityCell = i;
      break;
    }
  }
}
