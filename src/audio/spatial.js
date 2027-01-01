// 귀는 Mixer.listen의 카메라다. 월드 좌표는 복사해서 쓰며, 길찾기용 격자·그래프를 갱신하지 않는다.
import { DOOR } from '../world/grid.js';

// house/world.js의 바닥과 덧깔개 순서. 계단은 경사진 지지면과 나무 단을 함께 쓴다.
const rugs = [
  [11.54, 40.33, 3.32, 2.75], [18.24, 39.87, 3.32, 2.75],
  [20, 5.53, 3.32, 2.75], [13.3, 11.37, 3.32, 2.75],
  [11.14, 36, 5.7, 15.97], [18.4, 36, 6, 15.97],
  [10, 5.55, 11.85, 6.8], [21.67, 5.6, 10.8, 6.74],
];
const tiles = [[6.5, 12.5, 8.8, 6.87], [5.2, 36, 6.07, 15.88], [24.4, 36, 5.86, 15.85]];
const inside = (p, [x, z, w, d]) => Math.abs(p.x - x) <= w / 2 && Math.abs(p.z - z) <= d / 2;
export function houseSurface(p) {
  if (p.f >= 2) return 'stairs';
  if (p.f === 1 || rugs.some(r => inside(p, r))) return 'rug';
  return tiles.some(r => inside(p, r)) ? 'tile' : 'wood';
}

export function studioSurface({ x, z }) {
  if ((x < 22 && z > 42) || (x > 34 && x < 54 && z > 29 && z < 46)) return 'booth';
  if ((x < 22 && z > 26) || (x > 37 && z > 12 && z < 29)) return 'studio';
  return 'hall';
}

// 축에 평행한 상자와 귀→음원 선분의 교차. 높이 없는 방송국 벽은 바닥에서 시작한다.
function cuts(a, b, o) {
  let lo = .001, hi = .999;
  for (const key of ['x', 'z', 'y']) {
    const span = key === 'x' ? o.w : key === 'z' ? o.d : o.h;
    const offset = (o[key] ?? span / 2) - a[key];
    const delta = b[key] - a[key];
    if (Math.abs(delta) < 1e-6) {
      if (Math.abs(offset) > span / 2) return false;
    } else {
      const mid = offset / delta, radius = span / (2 * Math.abs(delta));
      lo = Math.max(lo, mid - radius);
      hi = Math.min(hi, mid + radius);
      if (lo > hi) return false;
    }
  }
  return true;
}

function obstruction(boxes, a, b) {
  let kind = 'open';
  for (const box of boxes) {
    const type = box.type ?? box.kind;
    // 난간·계단 모서리·가구를 관통 불가 벽으로 취급하면 층계에서 매 단마다 소리가 끊긴다.
    if (type === 'step' || type === 'post' || type === 'rail' || type === 'blind') continue;
    if (!cuts(a, b, box)) continue;
    if (type === 'slab') return 'floor';
    if (type === 'wall' || type === 'set' || type === 'booth' || type === 'reel') kind = 'wall';
    else if (kind !== 'wall') {
      if (type === 'glass' || type === 'glassTop' || type === 'sill') kind = 'glass';
      else if (type === 'curtain' || type === 'slider') kind = 'curtain';
      else if (kind === 'open') kind = 'furniture';
    }
  }
  return kind;
}

// 실제 문틈 통과는 grid.lineOfSight가 판정한다. 통과한 경로 중 문틀을 지난 경우만 찾는다.
function crossesDoor(g, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  for (const xAxis of [true, false]) {
    const delta = xAxis ? dx : dz;
    if (!delta) continue;
    const start = xAxis ? a.x : a.z;
    const step = Math.sign(delta) * g.S;
    let edge = (Math.floor(start / g.S) + (delta > 0 ? 1 : 0)) * g.S;
    const dir = (xAxis ? 0 : 2) + (delta > 0 ? 0 : 1);
    for (; (edge - start) / delta < 1; edge += step) {
      const t = (edge - start) / delta - .00001;
      if (g.edge(g.cellAt(a.x + t * dx, a.z + t * dz), dir) === DOOR) return true;
    }
  }
  return false;
}

function trace(level, a, b) {
  if (level?.map?.solids) return obstruction(level.map.solids, a, b);
  if (level?.plan?.walls) return obstruction(level.plan.walls, a, b);
  const g = level?.grid;
  if (!g?.lineOfSight) return 'open';
  if (!g.lineOfSight(a.x, a.z, b.x, b.z)) return 'wall';
  return crossesDoor(g, a, b) ? 'door' : 'open';
}

const clear = kind => kind === 'open' || kind === 'door' || kind === 'furniture';
// 막힌 직선의 양옆 또는 가까운 층간 개구부만 검사한다. 길찾기 대신 한 번 굽은 경로의
// 초과 거리를 추정해 반사 버스에만 더한다. 발 자체의 방향은 모퉁이로 옮기지 않는다.
function bend(level, a, b, distance, kind) {
  let energy = 0;
  function probe(p) {
    const extra = length(a, p) + length(p, b) - distance;
    if (extra > 7 || !clear(trace(level, a, p)) || !clear(trace(level, p, b))) return;
    energy = Math.max(energy, 1 / (1 + .34 * extra));
  }
  if (kind === 'floor') {
    for (const [l, r, t, u] of level.map.holes) probe({ x: (l+r)/2, z: (t+u)/2, y: 2.92 });
  } else {
    const scale = Math.min(.54, 2.4 / distance);
    for (const s of [-scale, scale]) {
      probe({ x: (a.x+b.x)/2 + s*(a.z-b.z), y: (a.y+b.y)/2, z: (a.z+b.z)/2 + s*(b.x-a.x) });
    }
  }
  return energy;
}

const length = (a, b) => Math.hypot(a.x-b.x, a.y-b.y, a.z-b.z);
const materials = {
  // 직접음, 차단 주파수, 반사 경로
  open: [1, 16500, .75], door: [.87, 9800, .92], furniture: [.79, 6600, .68],
  glass: [.49, 2150, .54], curtain: [.38, 1450, .24], wall: [.24, 890, .36], floor: [.17, 510, .28],
};
function roomFactor(level, p) {
  if (level?.plan) return { studio: 1.12, booth: .34, hall: .82 }[studioSurface(p)];
  if (level?.map) return { tile: 1.1, rug: .53, stairs: .92, wood: .78 }[houseSurface(p)];
  if (!level?.layout?.roomOf) return 1;
  const id = level.layout.roomOf[level.grid.cellAt(p.x, p.z)];
  const room = level.layout.rooms[id];
  return room ? Math.min(1.16, .76 + .017 * room.w * room.h) : .78;
}

function nearest(grid, ear, p) {
  if (!grid?.wrap) return p;
  return { ...p, x: ear.x + grid.deltaX(p.x - ear.x), z: ear.z + grid.deltaZ(p.z - ear.z) };
}

export function acousticPath(level, ear, point) {
  const p = nearest(level?.grid, ear, point);
  const distance = length(ear, p);
  const kind = trace(level, ear, p);
  const [gain, cutoff, send] = materials[kind];
  const indirect = distance < 20 && (kind === 'wall' || kind === 'floor') ? bend(level, ear, p, distance, kind) : 0;
  const air = 17500 / (1 + .10 * Math.max(0, distance - 2));
  return {
    x: p.x, y: p.y, z: p.z, kind, distance, gain,
    hz: Math.min(air, cutoff), send: (send + indirect * .85) * roomFactor(level, p),
  };
}

// 동일한 HRTF에서 직접음과 반사음을 분기한다. 공통 효과음 음량은 두 버스의 믹서에서 처리한다.
export function spatial(mixer, point, { ref = 2, rolloff = .86, send = 1 } = {}) {
  const { ctx } = mixer;
  const input = ctx.createBiquadFilter();
  input.type = 'lowpass';
  input.Q.value = -.5;
  const pan = ctx.createPanner();
  pan.panningModel = 'HRTF';
  pan.distanceModel = 'inverse';
  pan.refDistance = ref;
  pan.rolloffFactor = rolloff;
  const direct = ctx.createGain(), wet = ctx.createGain();
  input.connect(pan);
  pan.connect(direct).connect(mixer.direct);
  pan.connect(wet).connect(mixer.reverb);

  // 원샷은 이 복사본에 고정한다. 숨·물살처럼 실제로 이동하는 소리만 move를 호출한다.
  const source = {};
  let last, next = 0, ended = false, x, y, z;
  function move(p) {
    source.x = p.x;
    source.y = p.y ?? 1.25;
    source.z = p.z;
    source.f = p.f;
    update();
  }
  function update() {
    if (ended) return;
    const { ear, level } = mixer;
    const now = ctx.currentTime;
    if (!Number.isFinite(ear.x)) {
      direct.gain.value = wet.gain.value = 0;
      return;
    }
    const p = nearest(level?.grid, ear, source);
    const jump = !last || Math.abs(p.x - x) + Math.abs(p.z - z) > 5;
    if (jump || Math.abs(p.x - x) + Math.abs(p.y - y) + Math.abs(p.z - z) > .015) {
      x = p.x;
      y = p.y;
      z = p.z;
      if (jump) {
        // 경계를 넘는 프레임에 맵 전체를 가로지르는 팬 이동을 하지 않는다.
        pan.positionX.setValueAtTime(x, now);
        pan.positionY.setValueAtTime(y, now);
        pan.positionZ.setValueAtTime(z, now);
      } else {
        pan.positionX.setTargetAtTime(x, now, .013);
        pan.positionY.setTargetAtTime(y, now, .013);
        pan.positionZ.setTargetAtTime(z, now, .013);
      }
    }
    if (!jump && (now < next || (length(last.ear, ear) + length(last.source, source) < .07))) return;
    next = now + .05;
    const path = acousticPath(level, ear, source);
    const set = (param, value) => {
      if (!last) param.value = value;
      else param.setTargetAtTime(value, now, .055);
    };
    set(input.frequency, Math.min(ctx.sampleRate * .46, path.hz));
    set(direct.gain, path.gain);
    set(wet.gain, send * path.send);
    last = { ear: { ...ear }, source: { ...source } };
  }
  function dispose() {
    ended = true;
    for (const node of [input, pan, direct, wet]) node.disconnect();
  }
  move(point);
  return { input, move, update, dispose };
}
