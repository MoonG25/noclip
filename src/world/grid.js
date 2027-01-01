// 셀 격자와 셀 사이 벽(edge). 이동 가능 여부, 길 찾기, 시야를 맡는다.
// 칸은 정수 번호(y * W + x) 하나로, 벽면은 칸 * 4 + 방향으로 나타낸다. 이웃과 벽 위치를 미리 표로 만들어 두어
// 매 프레임 불리는 함수들이 배열이나 객체를 새로 만들지 않는다.
export const OPEN = 0;
export const WALL = 1;
export const DOOR = 2;

// 방향 0~3: +x, -x, +z, -z
export const DX = [1, -1, 0, 0];
export const DY = [0, 0, 1, -1];

export const faceOf = (cell, d) => cell * 4 + d;
export const faceCell = (face) => face >> 2;
export const faceDir = (face) => face & 3;
// 벽면에서 칸 안쪽을 바라보는 각도
export const facingAngle = (d) => Math.atan2(-DX[d], -DY[d]);

const SIGHT_STEP = 0.25; // 시야 검사 간격 (m)
const mod = (a, n) => ((a % n) + n) % n;

export class Grid {
  // wrap: 맵의 양 끝이 이어진다 (풀룸)
  constructor({ W, H, cell, doorW, wrap = false }) {
    this.W = W;
    this.H = H;
    this.S = cell;
    this.wrap = wrap;
    this.size = W * H;
    this.width = W * cell;
    this.depth = H * cell;
    this.doorHalf = doorW / 2 - 0.1; // 시야가 통과하는 문틈의 절반

    // 벽 상태: [세로 벽 (x,y)-(x+1,y)] [가로 벽 (x,y)-(x,y+1)] [맵 밖: 항상 WALL]
    const n = this.size;
    this.edges = new Uint8Array(n * 2 + 1).fill(WALL);
    this.next = new Int32Array(n * 4).fill(-1);
    this.slot = new Int32Array(n * 4).fill(n * 2);
    for (let i = 0; i < n; i++) {
      for (let d = 0; d < 4; d++) {
        const to = this.wrapIndex(this.col(i) + DX[d], this.row(i) + DY[d]);
        if (to < 0) continue;
        this.next[faceOf(i, d)] = to;
        // 벽은 왼쪽(위) 칸의 것 하나만 저장한다
        this.slot[faceOf(i, d)] = (d < 2 ? 0 : n) + (d % 2 ? to : i);
      }
    }

    // 너비 우선 탐색용 작업 공간
    this._dist = new Int16Array(n);
    this._prev = new Int32Array(n);
    this._queue = new Int32Array(n);
    this._count = 0;
  }

  // ---------- 칸과 좌표 ----------
  inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.W && y < this.H;
  }
  index(x, y) {
    return y * this.W + x;
  }
  // 범위를 벗어난 칸 좌표도 받는다: 순환 맵은 반대편으로, 아니면 -1
  wrapIndex(x, y) {
    if (this.wrap) return mod(y, this.H) * this.W + mod(x, this.W);
    return this.inBounds(x, y) ? this.index(x, y) : -1;
  }
  col(cell) {
    return cell % this.W;
  }
  row(cell) {
    return (cell / this.W) | 0;
  }
  centerX(cell) {
    return (this.col(cell) + 0.5) * this.S;
  }
  centerZ(cell) {
    return (this.row(cell) + 0.5) * this.S;
  }
  cellAt(wx, wz) {
    const x = Math.floor(wx / this.S);
    const y = Math.floor(wz / this.S);
    if (this.wrap) return mod(y, this.H) * this.W + mod(x, this.W);
    const cx = x < 0 ? 0 : x >= this.W ? this.W - 1 : x;
    const cy = y < 0 ? 0 : y >= this.H ? this.H - 1 : y;
    return cy * this.W + cx;
  }

  // 두 점 사이의 가장 짧은 차이. 순환하지 않는 맵에서는 그대로
  deltaX(dx) {
    return this.wrap ? dx - this.width * Math.round(dx / this.width) : dx;
  }
  deltaZ(dz) {
    return this.wrap ? dz - this.depth * Math.round(dz / this.depth) : dz;
  }
  distance(x1, z1, x2, z2) {
    return Math.hypot(this.deltaX(x2 - x1), this.deltaZ(z2 - z1));
  }
  // 순환 맵에서 위치를 맵 안으로 되돌린다
  wrapPosition(pos) {
    pos.x = mod(pos.x, this.width);
    pos.z = mod(pos.z, this.depth);
  }

  // ---------- 벽 ----------
  neighbor(cell, d) {
    return this.next[cell * 4 + d];
  }
  edge(cell, d) {
    return this.edges[this.slot[cell * 4 + d]];
  }
  setEdge(cell, d, value) {
    if (this.next[cell * 4 + d] >= 0) this.edges[this.slot[cell * 4 + d]] = value;
  }

  // ---------- 길 찾기 ----------
  // from 에서 닿는 칸을 가까운 순서로 훑는다. pass(칸)이 주어지면 그 조건을 만족하는 칸만 지난다
  _flood(from, to, pass) {
    const { edges, slot, next, _dist: dist, _prev: prev, _queue: queue } = this;
    dist.fill(-1);
    dist[from] = 0;
    queue[0] = from;
    let tail = 1;
    for (let head = 0; head < tail; head++) {
      const c = queue[head];
      if (c === to) break;
      for (let k = c * 4, end = k + 4; k < end; k++) {
        if (edges[slot[k]] === WALL) continue;
        const n = next[k];
        if (dist[n] >= 0 || (pass && !pass(n))) continue;
        dist[n] = dist[c] + 1;
        prev[n] = c;
        queue[tail++] = n;
      }
    }
    this._count = tail;
    return dist;
  }

  // 모든 칸까지의 거리 (닿지 않으면 -1). 돌려준 배열은 계속 갖고 있어도 된다
  distances(from, pass = null) {
    return this._flood(from, -1, pass).slice();
  }

  // 길을 out 에 거꾸로 담는다: 마지막 원소가 다음에 갈 칸이라 pop() 으로 하나씩 꺼내면 된다
  findPath(from, to, pass, out) {
    out.length = 0;
    if (from === to || (pass && !pass(to))) return out;
    if (this._flood(from, to, pass)[to] < 0) return out;
    for (let c = to; c !== from; c = this._prev[c]) out.push(c);
    return out;
  }

  // from 에서 minD~maxD 칸 떨어진 무작위 칸. 없으면 제자리
  randomCellAround(from, minD, maxD, pass, random = Math.random) {
    const dist = this._flood(from, -1, pass);
    let count = 0;
    for (let i = 0; i < dist.length; i++) if (dist[i] >= minD && dist[i] <= maxD) count++;
    if (!count) return from;
    let k = Math.floor(random() * count);
    for (let i = 0; ; i++) if (dist[i] >= minD && dist[i] <= maxD && k-- === 0) return i;
  }

  // 조건에 맞는 가장 가까운 칸 (없으면 -1). 거리가 같으면 번호가 작은 칸
  nearestCell(from, match) {
    const dist = this._flood(from, -1, null);
    let best = -1;
    for (let k = 0; k < this._count; k++) {
      const c = this._queue[k];
      if (best >= 0 && dist[c] > dist[best]) break;
      if ((best < 0 || c < best) && match(c)) best = c;
    }
    return best;
  }

  // ---------- 시야 ----------
  // 선분을 0.25m 간격으로 따라가며 넘는 벽을 검사하되, 격자선을 넘는 표본으로 바로 건너뛴다.
  // 문틀은 실제 틈 안으로 지나는지까지 본다.
  lineOfSight(x1, z1, x2, z2) {
    const S = this.S;
    const dx = this.deltaX(x2 - x1);
    const dz = this.deltaZ(z2 - z1);
    const steps = Math.ceil(Math.hypot(dx, dz) / SIGHT_STEP);
    const dirX = dx > 0 ? 0 : 1;
    const dirZ = dz > 0 ? 2 : 3;
    let cx = Math.floor(x1 / S);
    let cz = Math.floor(z1 / S);
    let cell = this.cellAt(x1, z1);
    let hitX = crossing(x1, dx, cx, S, steps);
    let hitZ = crossing(z1, dz, cz, S, steps);
    for (;;) {
      const at = Math.min(hitX, hitZ);
      if (at > steps) return true;
      const alongX = hitX === at;
      const alongZ = hitZ === at;
      if (alongX && alongZ) {
        // 모서리를 비스듬히 넘는다: 양쪽 길이 모두 트여 있어야 보인다
        if (this.edge(cell, dirX) === WALL || this.edge(cell, dirZ) === WALL) return false;
        const viaX = this.neighbor(cell, dirX);
        if (this.edge(viaX, dirZ) === WALL || this.edge(this.neighbor(cell, dirZ), dirX) === WALL) return false;
        cell = this.neighbor(viaX, dirZ);
      } else {
        const d = alongX ? dirX : dirZ;
        const e = this.edge(cell, d);
        if (e === WALL) return false;
        if (e === DOOR) {
          // 벽선을 지나는 지점이 문 가운데에서 얼마나 벗어났는가
          const off = alongX
            ? z1 + (dz * ((cx + (dx > 0 ? 1 : 0)) * S - x1)) / dx - (cz + 0.5) * S
            : x1 + (dx * ((cz + (dz > 0 ? 1 : 0)) * S - z1)) / dz - (cx + 0.5) * S;
          if (Math.abs(off) > this.doorHalf) return false;
        }
        cell = this.neighbor(cell, d);
      }
      if (alongX) hitX = crossing(x1, dx, (cx += DX[dirX]), S, steps);
      if (alongZ) hitZ = crossing(z1, dz, (cz += DY[dirZ]), S, steps);
    }
  }
}

// 칸 c 에서 진행 방향의 격자선을 처음 넘는 표본 번호
function crossing(origin, delta, c, S, steps) {
  if (delta === 0) return Infinity;
  if (delta > 0) return Math.ceil((((c + 1) * S - origin) / delta) * steps);
  return Math.floor(((c * S - origin) / delta) * steps) + 1;
}
