import { RNG } from '../core/rng.js';
import { delay } from './link.js';

const ways = [
  [
    [0, 6, 12, 13, 7, 1, 2, 8, 9, 3, 4, 5],
    [18, 19, 20, 14, 15, 21, 22, 16, 10, 11, 17, 23],
  ],
  [
    [0, 6, 12, 13, 7, 1, 2, 3, 4, 10, 16, 17, 11, 5],
    [18, 19, 20, 14, 8, 9, 15, 21, 22, 23],
  ],
  [
    [0, 6, 12, 13, 7, 1, 2, 3, 4, 10, 11, 5],
    [18, 19, 20, 14, 8, 9, 15, 21, 22, 16, 17, 23],
  ],
  [
    [0, 1, 2, 3, 4, 10, 9, 15, 16, 17, 11, 5],
    [18, 12, 6, 7, 8, 14, 13, 19, 20, 21, 22, 23],
  ],
  [
    [0, 1, 2, 3, 4, 10, 9, 8, 14, 15, 16, 17, 11, 5],
    [18, 12, 6, 7, 13, 19, 20, 21, 22, 23],
  ],
];
const delta = [-6, 1, 6, -1];
export const turn = (m) => ((m << 1) & 15) | (m >> 3);
export class Patch {
  constructor(r) {
    const flip = r.chance(0.5);
    this.tiles = Array(24);
    for (const way of r.pick(ways)) {
      const path = flip ? way.map((i) => 23 - i).reverse() : way;
      path.forEach((i, k) => {
        const a = k ? delta.indexOf(path[k - 1] - i) : 3;
        const b = k + 1 < path.length ? delta.indexOf(path[k + 1] - i) : 1;
        this.tiles[i] = (1 << a) | (1 << b);
      });
    }
    this.solution = [...this.tiles];
    this.tiles.forEach((m, i) => {
      for (let j = r.int(1, m === 5 || m === 10 ? 1 : 3); j > 0; j--) this.tiles[i] = turn(this.tiles[i]);
    });
    this.cursor = 0;
    this.trace();
  }
  trace() {
    this.power = Array(24).fill(0);
    this.done = [0, 18].map((origin, track) => {
      let i = origin,
        from = 3;
      while (i >= 0 && i < 24 && !this.power[i]) {
        const m = this.tiles[i];
        if (!(m & (1 << from))) break;
        this.power[i] = track + 1;
        const dir = Math.log2(m ^ (1 << from));
        if (dir === 1 && i % 6 === 5) return i === origin + 5;
        if (dir === 3 && i % 6 === 0) break;
        i += delta[dir];
        from = dir ^ 2;
      }
      return false;
    });
    return this.done.every(Boolean) && this.power.every(Boolean);
  }
  key(dir) {
    if (dir === -1) this.tiles[this.cursor] = turn(this.tiles[this.cursor]);
    else this.cursor = (this.cursor + delta[dir] + 24) % 24;
    return this.trace();
  }
}

// Each row lasts one full trip through the same ring as the two cameras.
// A bad take is punched in by hand, never replayed as a new seven second wait.
export const width = 5;
export const beat = delay / width;
export const turns = [0, 2, 1, 3];
export class Talkback {
  constructor(r) {
    this.script = Array.from({ length: width }, () => r.int(0, 3));
    this.tape = Array(20).fill(null);
    this.returns = Array(20).fill(null);
    this.index = -1;
    this.repair = false;
  }
  start(now) {
    this.startAt = now + 1;
    this.index = 0;
  }
  get live() {
    return this.index >= 0 && !this.repair && !this.done;
  }
  reference(i) {
    return i < width ? this.script[i] : (this.returns[i] ?? this.tape[i - width] ?? this.required(i - width));
  }
  required(i) {
    return (this.reference(i) + turns[Math.floor(i / width)]) % 4;
  }
  valid(i) {
    return this.tape[i] === this.required(i);
  }
  hit(d) {
    if (this.index < 0 || this.done) return;
    this.tape[this.index] = d;
    if (this.repair && this.valid(this.index)) this.seek();
  }
  seek() {
    this.index = this.tape.findIndex((_, i) => !this.valid(i));
    this.done = this.index < 0;
  }
  frame() {
    return this.live ? { i: this.index, d: this.tape[this.index] } : null;
  }
  tick(link) {
    if (!this.live) return;
    const elapsed = link.now - this.startAt;
    const old = link.output?.desk.punch;
    if (old && old.i + width === this.index) this.returns[this.index] = old.d;
    this.fill = ((elapsed % beat) + 1) / beat;
    if ((elapsed + 1) % beat === 0) {
      this.index++;
      if (this.index === this.tape.length) {
        this.repair = true;
        this.seek();
      }
      return true;
    }
  }
}

export const frames = 14;
const spin = (a, n) => a.slice(n).concat(a.slice(0, n));
export class Splice {
  constructor(r) {
    // Four strips, two frames per second. Each has two fixed sync notches.
    this.cursor = 0;
    this.cuts = [0, 0, 0, 0];
    this.master = r.shuffle([0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 0, 2]);
    this.guides = this.cuts.map((_, i) => [this.master.indexOf(i), this.master.lastIndexOf(i)]);
    this.tracks = this.cuts.map((_, i) =>
      spin(
        this.master.map((v) => v === i),
        r.int(3, 11),
      ),
    );
    this.check();
  }
  check() {
    this.mix = this.master.map((_, i) => this.tracks.filter((t) => t[i]).length);
    this.sync = this.guides.map((pair, i) => pair.every((n) => this.tracks[i][n]));
    return this.sync.every(Boolean) && this.mix.every((n) => n === 1);
  }
  key(d) {
    if (d % 2) {
      const i = this.cursor;
      this.tracks[i] = spin(this.tracks[i], d === 1 ? -1 : 1);
      this.cuts[i] = (this.cuts[i] + (d === 1 ? 1 : 13)) % frames;
    } else this.cursor = (this.cursor + (d === 0 ? 3 : 1)) % 4;
    return this.check();
  }
}
export function makeScore(seed, X) {
  const r = new RNG(seed ^ 0x4314);
  const cards = [38.55, 33.45, 27.65, 23.66].map((z, i) => {
    const pairs = Array.from({ length: 5 }, () => r.shuffle([1, 2, 3]).slice(0, 2));
    return {
      places: [
        { x: X(i === 3 ? 3.56 : 3.42), z },
        { x: X(i === 3 ? 12.5 : 12), z },
      ],
      pairs,
      reverse: i >= 2,
      crouch: i === 1 || i === 3,
      input: [],
      code: (i >= 2 ? [...pairs].reverse() : pairs).map(([a, b]) => 6 - a - b),
    };
  });
  // The fourth take contains three voices plus one overdub.
  const last = cards[3];
  const extra = new RNG(seed ^ 314);
  last.extra = last.pairs.map(([a, b], k) => {
    const dup = extra.int(1, 3);
    const values = extra.shuffle([a, b, 6 - a - b, dup]);
    last.code[4 - k] = dup;
    last.pairs[k] = values.slice(0, 2);
    return values.slice(2);
  });
  return { patch: new Patch(r), talk: new Talkback(r), cards, edit: new Splice(r) };
}

// The four recorded attendance strips determine the interference.
// A switch only feeds into the next strip, so every state can be solved top-down.
export class Phase {
  constructor(cards) {
    this.cursor = 0;
    this.noise = Array(20).fill(false);
    cards.forEach(({ input }, row) => {
      const cols = [0, 1, 2, 3, 4].sort((a, b) => input[a] - input[b] || a - b);
      for (const col of cols.slice(0, 2 + (input[0] % 2))) this.flip(row * 5 + col);
    });
  }
  linked(i) {
    const out = [i];
    if (i < 15) {
      if (i % 5 !== 0) out.push(i + 4);
      if (i % 5 !== 4) out.push(i + 6);
    }
    return out;
  }
  flip(i) {
    for (const n of this.linked(i)) this.noise[n] = !this.noise[n];
  }
  key(d) {
    if (d === -1) this.flip(this.cursor);
    else this.cursor = (this.cursor + [15, 1, 5, 19][d]) % 20;
    return !this.noise.some(Boolean);
  }
}
