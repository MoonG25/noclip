import { DX, DY, OPEN } from '../world/grid.js';

// 대각선으로 열린 수조에서는 두 최단 경로 중 물살과 나란한 쪽을 돈다.
// 인접한 네 칸 모두 물이어야 하며 문틀이나 육지의 모서리는 가로지르지 않는다.
export function waterFlank(e, from, cell, dir) {
  const { grid } = e.level;
  if (e.phase === 2 || !e.swim || !e.wet(from) || grid.edge(from, dir) !== OPEN) return;
  const path = grid.findPath(from, cell, e.wet, []);
  if (path.length < 2 || path.length > 5) return;
  if (e.phase && grid.findPath(from, cell, null, []).length < path.length) return;
  const first = path.at(-1), corner = path.at(-2), side = grid.neighbor(from, dir);
  if (first === side || !e.wet(side) || grid.neighbor(first, dir) !== corner || grid.edge(first, dir) !== OPEN) return;
  const across = [0, 1, 2, 3].find(d => grid.neighbor(from, d) === first);
  if (grid.edge(from, across) !== OPEN || grid.edge(side, across) !== OPEN) return;
  // 초반에 줄인 거리가 마지막 가속 구간까지 누적되므로 한 칸의 1/4 미만만 줄인다.
  const offset = Math.min(.85, grid.S * .22);
  const x = grid.centerX(side) + DX[across] * offset;
  const z = grid.centerZ(side) + DY[across] * offset;
  if (e.level.hitsCollider(x, z, .32)) return;
  return { x, z, side, dir };
}
