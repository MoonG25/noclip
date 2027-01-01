import { Grid } from '../world/grid.js';
import { ColliderGrid } from '../world/colliders.js';
import { RNG } from '../core/rng.js';

export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const clamp = (v) => Math.max(0, Math.min(1, v));
export const config = {
  detect: 12,
  aim: 42,
  stop: 6,
  fall: 75,
  reach: 11,
  speed: 7,
  hit: 0.74,
  hole: 0.32,
  slop: 0.08,
  wind: 96,
};
const pt = (x, z) => ({ x, z });
const inside = (p, b, r = 0) => Math.abs(p.x - b.x) < b.w / 2 + r && Math.abs(p.z - b.z) < b.d / 2 + r;
function slide(a, b, v) {
  const d = dist(a, b);
  if (d <= v) {
    a.x = b.x;
    a.z = b.z;
    return true;
  }
  a.x += ((b.x - a.x) * v) / d;
  a.z += ((b.z - a.z) * v) / d;
  return false;
}
export class Works {
  constructor(seed, emit = () => {}) {
    const rng = new RNG(seed);
    this.emit = emit;
    this.grid = new Grid({ W: 84, H: 102, cell: 1, doorW: 2 });
    this.blocks = [];
    this.roofs = [];
    this.sockets = [];
    this.pins = [];
    this.controls = [];
    const wall = (x, z, w, d, h = 3.5, style = 'wall', gate = '') =>
      this.blocks.push({ x, z, w, d, h, style, gate });
    const roof = (x, z, w, d, h = 3.2, kind = 'glass') => this.roofs.push({ x, z, w, d, h, kind });
    this.side = rng.pick([-1, 1]);
    this.west = this.side < 0 ? 'D' : 'E';
    this.routeX = (id) => 42 + (id === 'D' ? this.side : -this.side) * 20;
    this.done = {};
    this.now = 0;
    this.peel = 0;
    this.select = '';
    this.press = 0;
    this.stroke = 0;
    this.bus = { x: 38.6, z: 90, dir: 1, speed: 0 };
    this.hand = { x: 42, z: 90, y: 5.2, state: 'patrol', age: 0, zone: pt(42, 90), id: 0 };
    this.exposed = { player: 0, bus: 0 };
    this.brake = 0;
    this.build = () => {
      this.colliders = new ColliderGrid(this.grid);
      for (const b of this.blocks) if (!this.open(b)) this.colliders.addBox(b.x, b.z, b.w, b.d);
      for (const p of this.pins) this.colliders.addBox(p.x, p.z, 0.17, 0.17);
    };
    wall(42, 100, 20, 0.8);
    wall(42, 2, 20, 0.8);
    for (const x of [32, 52]) {
      wall(x, 80, 1, 40, 5, 'school');
      wall(x, 16, 1, 28, 4, 'school');
    }
    for (const z of [60, 30]) for (const x of [23.5, 60.5]) wall(x, z, 17, 0.65, 2, 'fence');
    for (const x of [15, 69]) wall(x, 45, 0.65, 30, 3, 'fence');
    wall(42, 45, 32, 20, 7, 'school');
    for (const id of ['D', 'E']) {
      const x = this.routeX(id);
      wall(x, 54.4, 14.4, 0.35, 2.2, 'gate', id);
      wall(x, 45, 14.4, 18, 1.35, 'rail', id);
      for (const s of [-1, 1]) wall(x + s * 4.7, 45, 0.22, 18, 1, 'fence');
      const gap = rng.range(0, 1.2);
      roof(x, 56.8, 10, 4, 3.5);
      roof(x, 33, 10, 5, 3.5);
      if (id === 'D') {
        roof(x, 50 - gap, 9, 7, 3.4, 'fold');
        roof(x, 40, 9, 6 + gap, 3.4, 'fold');
      } else {
        roof(x + 2 * this.side, 46 - gap, 4, 3, 3.1, 'tin');
        roof(x - 2 * this.side, 40, 4, 3, 3.1, 'tin');
      }
      this.controls.push({
        x: x + this.side * 2,
        z: 56.6,
        id,
        kind: 'decoy',
        name: '회차장 · 버스 우회 발진',
      });
    }
    for (const [id, z, dx] of [
      ['A', 86, 0],
      ['B', 70, 0],
      ['F', 27, 3],
      ['G', 10, 0],
    ]) {
      const x = 42 + dx;
      wall((32 + x - 2) / 2, z, x - 34, 0.52, 3.4, 'board');
      wall((52 + x + 2) / 2, z, 50 - x, 0.52, 3.4, 'board');
      wall(x, z, 4, 0.46, 2.75, 'gate', id);
    }
    roof(42, 95.95, 19.2, 7.3, 3.9);
    roof(42, 83.95, 19.2, 7.3, 3.6, 'tin');
    roof(42, 66.45, 19.2, 6.3, 3.55);
    roof(42, 31.8, 10, 8, 3.65, 'peel');
    roof(35, 32.35, 4, 7.3, 3.2);
    roof(49, 32.35, 4, 7.3, 3.2);
    roof(42, 22.4, 19.2, 8.2, 3.6, 'tin');
    roof(42, 6, 19.2, 8, 3.4, 'tin');
    const socket = (id, x, z, dir) => {
      const o = { x, z, id, dir };
      this.sockets.push(o);
      for (const s of [-1, 1]) roof(x + s * 2.93, z, 2.98, 1.8, 2.65);
      if (id === 'A') return;
      const name = {
        B: '운동장 · 회전판 풀기',
        D: '처마 · 외곽 차양',
        E: '교각 · 육교 펼치기',
        L: '긴 톱니 · 보행 홈',
        R: '짧은 톱니 · 선로 홈',
      }[id];
      const lever = (kind, dx, name) => {
        const x0 = x + dir * dx,
          z0 = z + 3.32;
        this.controls.push({ x: x0, z: z0, id, kind, name });
        wall(x0, z0, 0.7, 0.6, 1.05, 'control');
      };
      lever('set', 1.03, name);
      lever('wind', -1.03, '태엽 감기 · 발진');
      if (z === 16) lever('pull', 2.65, '서랍 당기기');
    };
    socket('A', 42, 90, 1);
    socket('B', 42 + this.side * 2, 78, this.side);
    socket(this.west, 38, 61, 1);
    socket(this.west === 'D' ? 'E' : 'D', 46, 61, -1);
    socket('L', 38, 16, 1);
    socket('R', 46, 16, -1);
    this.controls.push({ x: 42, z: 31.5, id: 'F', kind: 'hook', name: '숙직실 · 지붕 걸쇠' });
    wall(42, 31.5, 0.8, 0.6, 1, 'control');
    // Each wheel turns the adjacent shaft in the opposite direction.
    this.dials = [rng.int(1, 5), rng.int(2, 4), rng.int(1, 4)];
    this.marks = [rng.int(0, 5), rng.int(0, 5), rng.int(0, 5)];
    this.dials = this.dials.map((d, i) => (d + this.marks[i]) % 6);
    this.shims = rng.shuffle(
      rng
        .pick([
          [8, 12, 15, 19, 23],
          [10, 13, 16, 21, 24],
          [6, 11, 16, 18, 21],
          [7, 14, 15, 19, 24],
        ])
        .slice(),
    );
    this.weights = new Set();
    for (const [i, x] of [40.68, 42, 43.32].entries()) {
      this.controls.push({ x, z: 64.32, i, kind: 'dial', name: '철사 ' + (i + 1) + ' · 눈금 한 칸' });
      wall(x, 64.32, 0.74, 0.65, 1, 'control');
    }
    for (const [i, x] of [35, 38.6, 41, 46.5, 49].entries()) {
      this.controls.push({ x, z: 23.35, i, kind: 'shim', name: '분동 ' + this.shims[i] + ' g' });
      wall(x, 23.35, 0.7, 0.61, 1, 'control');
    }
    this.build();
  }
  get mass() {
    return [...this.weights].reduce((m, i) => m + this.shims[i], 0);
  }
  get taut() {
    return this.dials.every((v, i) => v === this.marks[i]);
  }
  open(b) {
    return b.gate && !!this.done[b.gate];
  }
  shelter(p) {
    return this.roofs.find((b) => {
      if (b.kind === 'fold' && this.choice !== 'D') return false;
      if (b.kind === 'peel') {
        const pose = this.lid;
        return Math.abs(p.x - pose.x) < 5 * Math.cos(pose.turn) && Math.abs(p.z - 31.8) < 4;
      }
      return inside(p, b);
    });
  }
  get choice() {
    return this.done.D ? 'D' : this.done.E ? 'E' : this.select;
  }
  // The two registration arcs occupy different planes. They form a circle at the survey mark.
  get sight() {
    const side = this.done.D ? this.side : -this.side;
    return { x: 42 + side * 6.25, z: 34.2, id: 'F', kind: 'sight', name: '검수선 · 지붕 고리 세우기' };
  }
  get lid() {
    const sign = this.sight.x < 42 ? -1 : 1,
      u = this.peel;
    const carry = this.done.F ? clamp((this.now - this.opened) / 139) : 0;
    const x = 42 - sign * (3 * u + 12 * carry),
      turn = sign * 0.42 * Math.sin(u * Math.PI);
    const y = 3.65 + 4 * u - 3 * carry,
      grip = sign * 3.2;
    const anchor = pt(x + grip * Math.cos(turn) - 0.9 * Math.sin(turn), 31.5);
    anchor.y = y + grip * Math.sin(turn) + 0.9 * Math.cos(turn);
    return { x, y, turn, grip, anchor };
  }
  get farMark() {
    return { x: 42 - (this.sight.x - 42) * 0.5, z: 30.15 };
  }
  aligned(p) {
    if (!this.release || this.hook || p.z < 32.8 || p.z > 35.6) return false;
    const k = 1.35 / (p.z - 31.5);
    return Math.abs(42 + (42 - p.x) * k - this.farMark.x) < 0.34;
  }
  get goal() {
    const d = this.done;
    return !d.A ? 'A' : !d.B ? 'B' : !d.D && !d.E ? 'C' : !d.F ? 'F' : !d.G ? 'G' : 'H';
  }
  get socket() {
    return this.sockets.find((o) => o.id === this.select);
  }
  station(id) {
    return this.sockets.find((o) => o.id === id);
  }
  available(k) {
    if (k.kind === 'dial') return this.goal === 'C' && !this.taut;
    if (k.kind === 'shim') return this.goal === 'G' && this.mass !== 50;
    if (k.kind === 'hook' && this.release) return false;
    if (k.kind === 'sight') return this.release && !this.hook;
    if (k.kind === 'decoy') return this.goal === 'F' && this.done[k.id];
    return (this.goal === 'G' ? 'LR' : this.goal === 'C' ? 'DE' : this.goal).includes(k.id);
  }
  use(k) {
    if (!k || !this.available(k)) return;
    const h = this.hand,
      b = this.bus;
    if (k.kind === 'dial') {
      const i = k.i;
      this.dials[i] = (this.dials[i] + 1) % 6;
      if (i < 2) this.dials[i + 1] = (this.dials[i + 1] + 5) % 6;
      this.emit(this.taut ? 'align' : 'lever', k);
      return this.taut
        ? '장력 일치  /  처마 또는 육교를 선택하라'
        : '다음 축은 반대로 돈다 · 왼쪽부터 맞춰라';
    }
    if (k.kind === 'shim') {
      if (this.weights.has(k.i)) this.weights.delete(k.i);
      else this.weights.add(k.i);
      this.emit(this.mass === 50 ? 'align' : 'lever', k);
      return this.mass === 50 ? '평형 50 g · 멈춤쇠를 골라라' : '장력   ' + this.mass + ' / 50 g';
    }
    if (this.goal === 'C' && !this.taut) return '중앙의 세 바늘을 황동 홈에 맞춰라';
    if (this.goal === 'G' && this.mass !== 50) return '뒤쪽 분동으로 균형을 맞춰라  /  50 g';
    if (k.kind === 'hook') {
      this.release = true;
      this.emit('lever', k);
      return '옆 차양의 검수선에서 반원을 맞춰라  [V]';
    }
    if (k.kind === 'sight') {
      this.hook = true;
      this.emit('lever', k);
      return;
    }
    if (k.kind === 'decoy') {
      if (b.speed) {
        this.park();
        return '버스 회수';
      }
      Object.assign(b, {
        x: this.routeX(k.id),
        z: 56,
        dir: 0,
        speed: 2.8,
        route: k.id,
        depth: 0,
        returning: false,
      });
      h.zone = pt(b.x, 49);
      this.emit('wind', k);
      return;
    }
    if (k.kind === 'set') {
      if (this.pending && this.pending.id !== k.id) this.park();
      this.select = k.id;
      this.press = this.now;
      this.stroke = 0;
      this.armed = this.goal !== 'G';
      h.zone = this.socket;
      this.emit('lever', k);
      return;
    }
    if (this.select !== k.id) return '먼저 옆 손잡이로 홈을 선택하라';
    if (k.kind === 'pull') {
      this.armed = true;
      this.press = this.now;
      this.stroke = 0;
      this.emit('gear', k);
      return;
    }
    if (!this.armed) return '서랍 손잡이를 먼저 당겨라';
    if (this.pending || b.speed > 0) {
      this.park();
      return '버스 회수 · 다시 감아라';
    }
    this.launch(this.socket);
  }
  park() {
    this.pending = null;
    this.bus.speed = 0;
    this.bus.returning = true;
  }
  launch(o) {
    const b = this.bus;
    Object.assign(b, { x: o.x - o.dir * 3.4, z: o.z, dir: o.dir, speed: 0, route: null, returning: false });
    this.pending = o;
    this.hand.zone = o;
    this.emit('wind', b);
  }
  mechanisms(p) {
    const h = this.hand,
      b = this.bus;
    if (
      this.goal === 'A' &&
      this.started &&
      !b.speed &&
      !this.pending &&
      h.state === 'patrol' &&
      !this.done.A
    ) {
      this.launch(this.station('A'));
    }
    if (!this.started && p.z < 97) {
      this.started = this.armed = true;
      this.departure = this.now;
      this.select = 'A';
      this.launch(this.socket);
    }
    const o = this.socket;
    if (o && this.armed) {
      const a = this.now - this.press,
        len = { B: 342, L: 312, R: 372 }[o.id] ?? Infinity;
      const before = this.stroke;
      this.stroke = o.id === 'A' ? 1 : Math.min(clamp(a / 72), clamp((len + 55 - a) / 55));
      if (this.stroke === 1 && before < 1) this.emit('align', o);
      if (a > len + 55) {
        this.armed = false;
        this.emit('rewind', o);
      }
    }
    if (this.pending && h.state === 'patrol' && dist(h, this.pending) < 3.5) {
      b.speed = 1.6;
      b.base = this.pending;
      this.pending = null;
    }
    if (b.speed) {
      if (b.route) {
        b.z -= b.speed / 60;
        if (b.z < 33) this.park();
      } else {
        b.x += (b.dir * b.speed) / 60;
        if ((b.x - b.base.x) * b.dir > 3.45) this.park();
      }
      if (this.now % 11 === 0) this.emit('tick', b);
    } else if (b.returning) {
      b.depth = Math.min(1, (b.depth || 0) + 0.04);
    }
    if (!b.returning) b.depth = 0;
  }
  // Keep a single owner of the hand and invalidate exposure clocks between attacks.
  state(state) {
    const h = this.hand;
    h.state = state;
    h.age = 0;
    this.exposed.bus = this.exposed.player = h.still = 0;
    this.brake = 0;
  }
  strike(p) {
    const h = this.hand,
      b = this.bus,
      t = h.lock;
    const roof = this.shelter(t);
    if (roof && h.y <= roof.h) {
      h.y = roof.h;
      return 'block';
    }
    if (h.y <= 1.78 - 0.6 * (p.crouch || 0) && dist(t, p) <= config.hit && !this.shelter(p)) return 'catch';
    if (
      h.y <= 0.94 &&
      Math.abs(t.x - b.x) < (b.route ? 0.45 : 0.79) &&
      Math.abs(t.z - b.z) < (b.route ? 0.79 : 0.45) &&
      !(b.depth > 0)
    ) {
      this.park();
      return 'bus';
    }
    if (h.y > 0) return;
    const o = this.socket;
    if (o && this.armed && dist(t, o) <= config.hole) {
      const gap = (1 - this.stroke) * 1.25;
      if (gap > config.slop || dist(t, pt(o.x + gap * o.dir, o.z)) > config.hole) return 'late';
      this.done[o.id] = true;
      if (o.z === 16) this.done.G = true;
      this.pins.push({ ...t });
      this.build();
      this.armed = false;
      this.select = '';
      this.stroke = 0;
      if (this.pending) this.park();
      h.next =
        this.goal === 'B'
          ? this.station('B')
          : this.goal === 'C'
            ? pt(42, 61)
            : this.goal === 'F'
              ? pt(this.routeX(o.id), 49)
              : pt(42, 12);
      return 'fix';
    }
    return 'miss';
  }
  step(p, speed) {
    if (this.finish) return;
    this.now++;
    this.mechanisms(p);
    const h = this.hand,
      b = this.bus,
      c = config;
    h.age++;
    if (h.state === 'fall') {
      h.y = 5.2 * (1 - clamp(h.age / c.fall) ** 3);
      const result = this.strike(p);
      if (result) {
        h.result = result;
        h.low = h.y;
        this.emit(result, h.lock);
        this.state('recover');
        if (result === 'catch') this.finish = 'dead';
      }
    } else if (h.state === 'recover') {
      h.y = h.low + (5.2 - h.low) * clamp((h.age - 13) / 48);
      if (h.age >= c.wind) {
        if (h.next) {
          h.zone = this.pending || this.socket || h.next;
          h.next = null;
        }
        this.state('patrol');
      }
    } else if (h.state === 'peel') {
      this.peel = clamp((h.age - 98) / 100);
      const anchor = this.lid.anchor;
      h.x = anchor.x;
      h.z = anchor.z;
      h.y = 5.2 + (anchor.y - 1.85 - 5.2) * clamp(h.age / 40) * (1 - clamp((h.age - 341) / 65));
      if (h.age === 52) this.emit('tear', h);
      if (h.age === 198) {
        this.opened = this.now;
        this.done.F = true;
        this.build();
        this.emit('open', h);
      }
      if (h.age >= 408) {
        h.zone = pt(42, 16);
        this.state('patrol');
      }
    } else if (this.hook && !this.done.F) {
      h.y = 5.2;
      if (slide(h, this.lid.anchor, c.speed / 60)) this.state('peel');
      else if (h.state !== 'approach') this.state('approach');
    } else {
      h.y = 5.2;
      const exposed = (q) =>
        !this.shelter(q) && dist(h, q) <= c.reach && !this.colliders.hits(q.x, q.z, 0.12);
      if (h.state === 'aim') {
        const q = h.target === 'bus' ? b : p,
          v = h.target === 'bus' ? b.speed : speed;
        h.still = v <= 0.15 ? h.still + 1 : 0;
        if (!exposed(q) || h.still >= c.stop) {
          h.glass = this.shelter(q)?.kind === 'glass';
          this.state('search');
          this.emit('cancel', h);
        } else {
          slide(h, q, c.speed / 60);
          if (h.age >= c.aim && dist(h, q) <= 0.12 && !h.still && v >= 0.3) {
            h.lock = { x: h.x, z: h.z, tick: this.now, id: ++h.id };
            this.state('fall');
            this.emit('lock', h.lock);
          }
        }
      } else {
        if (h.state === 'search' && h.glass && h.age === 15) this.emit('scratch', h);
        if (h.state === 'search' && h.age > 48) this.state('patrol');
        if (h.state === 'patrol') {
          if (this.goal === 'F' && this.done[this.choice] && !this.hook) {
            const x = this.routeX(this.choice);
            if (h.zone.z === 49 && dist(h, h.zone) < 1) h.zone = pt(x, 34);
            if (h.zone.z === 34 && dist(h, h.zone) < 1) h.zone = pt(42, 32);
            if (h.zone.z === 32 && dist(h, h.zone) < 1) h.zone = pt(x, 49);
          }
          const a = this.now / 84;
          slide(h, pt(h.zone.x + Math.sin(a) * 1.2, h.zone.z + Math.cos(a) * 0.65), c.speed / 60);
        }
        for (const [id, q, v] of [
          ['bus', b, b.speed],
          ['player', p, speed],
        ]) {
          // 좌우로 꺾는 한두 틱은 노출을 더하지도, 전부 지우지도 않는다.
          // 조준 때와 같은 시간 동안 멈추거나 차양 아래로 들어가면 즉시 잊는다.
          if (id === 'player') this.brake = v < 0.3 ? this.brake + 1 : 0;
          if (!exposed(q)) this.exposed[id] = 0;
          else if (v >= 0.3) this.exposed[id]++;
          else if (id === 'bus' || this.brake >= c.stop) this.exposed[id] = 0;
          if (this.exposed[id] >= c.detect) {
            h.target = id;
            this.state('aim');
            this.emit('aim', h);
            break;
          }
        }
      }
    }
    if (!this.finish && this.done.G && p.z < 7.6) this.finish = 'escape';
  }
}
