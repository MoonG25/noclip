import { STEADY } from '../world/fixtures.js';
import { DX, DY, WALL } from '../world/grid.js';

// 이동을 관측한 두 지점이 같은 통로에 있을 때만 다음 한 칸을 짚는다.
export function nextPassage(level, first, last) {
  const dx = last.x - first.x, dz = last.z - first.z;
  const distance = Math.hypot(dx, dz);
  if (distance < .95 || distance > 2.25 || !level.lineOfSight(first.x, first.z, last.x, last.z)) return;
  const [x,y] = level.cellAt(last.x, last.z);
  const forward = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 0 : 1) : (dz > 0 ? 2 : 3);
  const available = d => level.getEdge(x,y,d) !== WALL;
  let way = forward;
  if (!available(way)) {
    // 막힌 끝에서는 한 곳으로만 꺾이는 경우에 한한다.
    const turns = [0,1,2,3].filter(d => (d >> 1) !== (forward >> 1) && available(d));
    if (turns.length !== 1) return;
    way = turns[0];
  }
  return [x + DX[way], y + DY[way]];
}

// 불빛 한 칸 안에서 중앙으로 물러났다가 같은 쪽으로 다시 다가오는 모습.
// 시야가 끊기면 동작의 중간을 추정하지 않는다.
export function watchEdge(e, level, target, dt) {
  const grid = level.grid, cell = grid.cellAt(target.x, target.z);
  if (level.fixtures.state[cell] !== STEADY) {
    e.edgeMark = null;
    return;
  }
  let mark = e.edgeMark;
  if (!mark || mark.cell !== cell || (mark.age += dt) > 6)
    mark = e.edgeMark = { cell, age: 0, side: -1, center: false, returned: false };
  const x = target.x - grid.centerX(cell), z = target.z - grid.centerZ(cell);
  if (Math.max(Math.abs(x), Math.abs(z)) < .55) {
    mark.center = true;
    if (mark.side >= 0) mark.returned = true;
    return;
  }
  if (!mark.center || Math.max(Math.abs(x), Math.abs(z)) < 1.15) return;
  mark.center = false;
  const side = Math.abs(x) > Math.abs(z) ? (x > 0 ? 0 : 1) : (z > 0 ? 2 : 3);
  if (mark.side !== side || !mark.returned) {
    mark.side = side;
    mark.returned = false;
    return;
  }
  // 현재 대기 지점과 다른, 두 칸 이내의 어두운 길. 세 번째 통로를 남긴다.
  const from = grid.cellAt(e.pos.x, e.pos.z);
  const to = grid.neighbor(cell, side);
  const dark = e.passable(level);
  if (!e.lurking || grid.edge(cell, side) === WALL || from === to || !dark(to)) return;
  const exit = level.layout.exitFace >> 2;
  if (![0,1,2,3].some(d => {
    const n = grid.neighbor(cell,d);
    return grid.edge(cell,d) !== WALL && n !== from && n !== to &&
      !level.hitsCollider(grid.centerX(n),grid.centerZ(n),.27);
  })) return;
  const path = grid.findPath(from,to,dark,[]);
  if (path.length !== 2 || path.includes(exit)) return;
  if (path.some(i => level.hitsCollider(grid.centerX(i),grid.centerZ(i),.27))) return;
  return {cell, path, left: 3.4};
}

export function edgeWaypoint(e, level, target, dt) {
  const route = e.edgeRoute, grid = level.grid;
  if (!route) return;
  if (route.cell === grid.cellAt(target.x,target.z) && level.isLit(...level.xy(route.cell)) &&
      (route.left -= dt) > 0) {
    const i = route.path.at(-1);
    if (!level.isLit(...level.xy(i))) {
      const point = level.center(...level.xy(i));
      if (Math.hypot(e.pos.x-point.x,e.pos.z-point.z) > .32) return point;
      // 새 가장자리의 중앙에서 소리를 낸다. 빛에서 발을 떼는 순간을 막지 않는다.
      if (route.path.length === 1) return point;
      route.path.pop();
      if (route.path.length) return edgeWaypoint(e,level,target,0);
    }
  }
  e.edgeRoute = null;
  e.repath = 0;
}
