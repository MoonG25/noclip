// 칸마다 하나씩 달린 천장등. 상태와 지금 밝기를 칸 번호로 찾는 배열에 담고, 패널 색과 바닥 빛 고임에 반영한다.
export const BROKEN = 0;
export const STEADY = 1;
export const FLICKER = 2;

export class Fixtures {
  constructor(grid) {
    const n = grid.size;
    this.grid = grid;
    this.count = n;
    this.x = Float64Array.from({ length: n }, (_, i) => grid.centerX(i));
    this.z = Float64Array.from({ length: n }, (_, i) => grid.centerZ(i));
    this.phase = new Float64Array(n);
    this.state = new Uint8Array(n);
    this.brightness = new Float64Array(n).fill(1);
    this.lamps = Array.from({length: n}, (_, i) => {
      const bank = this;
      return {
        i, x: bank.x[i], z: bank.z[i], cx: grid.col(i), cy: grid.row(i),
        get phase() { return bank.phase[i]; },
        get b() { return bank.brightness[i]; },
        set b(v) { bank.set(i, v); },
        get state() { return bank.state[i]; },
        set state(v) { bank.state[i] = v; },
      };
    });
    this._lo = Infinity;
    this._hi = -1;
  }

  // panels: 등 패널의 정점 색(rgb), glow: 바닥 빛 고임의 정점 색(rgba). 둘 다 등 하나당 정점 네 개
  bind(panels, glow, color) {
    this.panels = panels;
    this.glow = glow;
    this.color = color;
  }

  set(i, brightness) {
    this.brightness[i] = brightness;
    const { r, g, b } = this.lamps[i].panel || this.color;
    const v = 0.06 + brightness * 0.94;
    const panel = this.panels.array;
    const glow = this.glow.array;
    for (let k = i * 4, end = k + 4; k < end; k++) {
      panel[k * 3] = r * v;
      panel[k * 3 + 1] = g * v;
      panel[k * 3 + 2] = b * v;
      glow[k * 4 + 3] = brightness;
    }
    if (i < this._lo) this._lo = i;
    if (i > this._hi) this._hi = i;
  }

  // 이번 프레임에 바뀐 구간만 GPU 로 올린다
  flush() {
    if (this._hi < 0) return;
    markDirty(this.panels, this._lo * 4, this._hi * 4 + 4);
    markDirty(this.glow, this._lo * 4, this._hi * 4 + 4);
    this._lo = Infinity;
    this._hi = -1;
  }

  // 켜진 등 아래 칸인가 (깜빡이는 등은 믿을 수 없다: 정상 등이 지금 켜져 있을 때만)
  isLit(cell) {
    return this.emergency?.has(cell) || (this.state[cell] === STEADY && this.brightness[cell] > 0.3);
  }

  restore(cell) {
    this.state[cell] = STEADY;
  }

  // 차단기를 올렸을 때 다시 들어올 주변 등. 가까운 것부터 켜지도록 지연 시간을 같이 준다
  deadAround(cell, radius) {
    const { grid } = this;
    const cx = grid.col(cell);
    const cy = grid.row(cell);
    const out = [];
    for (let y = cy - radius; y <= cy + radius; y++) {
      for (let x = cx - radius; x <= cx + radius; x++) {
        if (!grid.inBounds(x, y) || this.state[grid.index(x, y)] === STEADY) continue;
        out.push({ cell: grid.index(x, y), delay: 0.35 + Math.hypot(x - cx, y - cy) * 0.45 + Math.random() * 0.2 });
      }
    }
    return out;
  }
}

// 정점 from~to 를 다시 올리도록 표시한다. 아직 안 올라간 구간이 있으면 합친다
function markDirty(attr, from, to) {
  const start = from * attr.itemSize;
  const end = to * attr.itemSize;
  const pending = attr.updateRanges[0];
  if (pending) {
    const last = Math.max(end, pending.start + pending.count);
    pending.start = Math.min(start, pending.start);
    pending.count = last - pending.start;
  } else attr.addUpdateRange(start, end - start);
  attr.needsUpdate = true;
}
