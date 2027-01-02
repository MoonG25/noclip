import { curvedHead, oakScreen, prism } from './occlusion.js';
import { highWard } from './highWard.js';
import { planReveals } from './reveals.js';
import { planEstates } from './estates.js';
import { planCrypt } from './crypt.js';
import { stairs, elevation, floors, footprints, Y } from './levels.js';
export { stairs, Y };
import { Grid } from '../world/grid.js';
import { ColliderGrid } from '../world/colliders.js';
import { RNG } from '../core/rng.js';
import { Nav } from './castleNav.js';
import { hitsLeaf, resolveLeaf, rotateLeaves } from './doorLeaf.js';

export const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
export const D = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
export const pt = (x, z, f = 0) => ({ x, z, f });
export const mix = (a, b, t) => a + (b - a) * t;
export const stairT = (p, s) => s.spiral
  ? Math.atan2(s.lo - p.z, s.x - p.x) / Math.PI
  : (p.z - s.lo) / (s.hi - s.lo);
export function stairPoint(i, t, radius = 2) {
  const s = stairs[i];
  return s.spiral
    ? pt(s.x - radius * Math.cos(t * Math.PI), s.lo - radius * Math.sin(t * Math.PI), i + 2)
    : pt(s.x, mix(s.lo, s.hi, t), i + 2);
}
export function floorAt(p) {
  if (p.f < 2) return elevation(p.f);
  const s = stairs[p.f - 2];
  return elevation(s.from) + clamp(stairT(p, s)) * Y;
}
export const along = (p, y = 0) => ({ x: p.x, z: p.z, y: floorAt(p) + y });
export function zone({ x, z, f }) {
  if (f >= 2) return stairs[f - 2].name;
  if (f === -6) return '종탑';
  if (f === -5) return x<8 && z<8 ? '서쪽 감시실' : '성벽 순찰로';
  if (f === -4) return x>34 || x<10 ? '하인 숙소' : '세탁 다락';
  if (f === -3) return x<16 ? '대도서관' : z<16 ? '무기고' : x>28 ? '가족 생활관' : '문루 테라스';
  if (f === -2) return z>9.8 ? '폐수로' : x>32 ? '납골당' : x<16 ? '감옥' : '기초 회랑';
  if (f === -1 && x>39 && z>4 && z<12) return '식량 창고';
  if (f === -1) return z < 10 ? '와인 저장고' : '하인 통로';
  if (x < 10 && z < 13) return '북서 나선탑';
  if (f === 1) return x < 12 ? '서재' : x > 32 ? '침실' : '초상화 회랑';
  if (z > 42) return '돌다리';
  if (x > 32 && z > 30) return '예배당';
  if (z > 32) return '정문 홀';
  if (z < 13) return x > 26 ? '주방' : '북쪽 별관';
  if (x < 16) return '대연회장';
  return x > 28 ? '동쪽 회랑' : '중정 회랑';
}

// The marker is a district entrance, never the exact point of interaction.
function key(x, z, f, hx, hz, dx = 0, dz = 1.05) {
  const p = pt(x, z, f);
  return { ...p, y: elevation(f) + 1, approach: pt(x + dx, z + dz, f), area: zone(p), hint: pt(hx, hz, f) };
}
export const brassSites = [
  key(39, 32, 0, 33, 31), key(33, 5, 0, 30, 14), key(5, 12, 0, 9, 14, 0, -1.05),
  key(23, 4, -1, 18, 11.5), key(6, 29, 1, 14, 30), key(39, 36, 1, 31, 30),
  key(19, 5, 1, 22, 13),
  key(39,6,-2,32,9), key(6,21,-3,14,15), key(36,5,-4,32,13),
  key(5,5,-5,10,13), key(24,12.5,-6,22,3),
];
export const chambers = [
  { x: 34, f: 0, sign: 1, area: '동쪽 회랑', hint: pt(30, 27) },
  { x: 34, f: 1, sign: 1, area: '침실', hint: pt(30, 15, 1) },
  { x: 10, f: 1, sign: -1, area: '서재', hint: pt(14, 25, 1) },
];

// Segment versus axis-aligned box. Floor collision uses 2D boxes, sight uses actual heights.
function cuts(a, b, o, r = 0) {
  const x = a.x - o.x, z = a.z - o.z, w = o.w * .5 + r, d = o.d * .5 + r;
  if ((x < -w && b.x < o.x - w) || (x > w && b.x > o.x + w) ||
      (z < -d && b.z < o.z - d) || (z > d && b.z > o.z + d)) return false;
  let lo = 0, hi = 1;
  for (let i = 0; i < (o.h == null ? 2 : 3); i++) {
    const v = i === 0 ? b.x - a.x : i === 1 ? b.z - a.z : b.y - a.y;
    const c = i === 0 ? x : i === 1 ? z : a.y - o.y;
    const h = i === 0 ? w : i === 1 ? d : o.h * .5;
    if (Math.abs(v) < 1e-8) {
      if (Math.abs(c) > h) return false;
      continue;
    }
    const t = -c / v, span = Math.abs(h / v);
    lo = Math.max(lo, t - span);
    hi = Math.min(hi, t + span);
    if (lo > hi) return false;
  }
  return o.intersects ? o.intersects(a,b,lo,hi) : true;
}

// The same XZ footprint can now contain eight storeys. Index occluders by
// height as well, including both sides of a slab and all crossed flights.
const tile = n => clamp(Math.floor(n/5),0,10);
const band = y => clamp(Math.floor(y/Y)+2,0,7);
function spatialIndex(boxes,spatial=false) {
  const cells = Array.from({length:spatial ? 121*8 : 121},()=>[]);
  for(let index=0;index<boxes.length;index++) {
    const {x,z,w,d,y,h,type,intersects}=boxes[index];
    const entry={x,z,w,d,y,h,type,intersects,index};
    const bottom=spatial ? band(y-h/2-.001) : 0, top=spatial ? band(y+h/2+.001) : 0;
    for(let k=bottom;k<=top;k++)
      for(let i=tile(x-w/2);i<=tile(x+w/2);i++)
        for(let j=tile(z-d/2);j<=tile(z+d/2);j++) cells[i+11*j+121*k].push(entry);
  }
  return cells;
}
function unobstructed(cells,a,b,r,vision) {
  const right=tile(Math.max(a.x,b.x)+r), back=tile(Math.max(a.z,b.z)+r);
  const left=tile(Math.min(a.x,b.x)-r);
  const front=tile(Math.min(a.z,b.z)-r);
  const bottom=cells.length===121 ? 0 : band(Math.min(a.y,b.y));
  const top=cells.length===121 ? 0 : band(Math.max(a.y,b.y));
  for(let k=bottom;k<=top;k++)for(let j=front;j<=back;j++) {
    for(let i=left;i<=right;i++) {
      const cell=cells[i+11*j+121*k];
      for(let n=0;n<cell.length;n++) {
        const o=cell[n];
        if(vision && o.type==='glass') continue;
        if(cuts(a,b,o,r)) return false;
      }
    }
  }
  return true;
}

// Static eligibility depends on the sealed room layout, never the run's
// open portals. Cache references to fixed sites only, never a live map.
const siteLists=new Map();
export class Blueprint {
  constructor(seed) {
    const rng = new RNG(seed);
    this.grid = new Grid({ W: 45, H: 54, cell: 1, doorW: 1.6 });
    this.spawn = pt(14, 30);
    this.home = pt(30, 26);
    this.exit = pt(22, 49.5);
    this.bounds = {};
    this.grids = {};
    for (const f of floors) {
      this.bounds[f] = [];
      this.grids[f] = new ColliderGrid(this.grid);
    }
    // Flights constrain movement analytically. They share the same empty
    // query grid instead of allocating a full field of buckets per stair.
    const flightGrid=new ColliderGrid(this.grid);
    stairs.forEach((_,i)=>{this.grids[i+2]=flightGrid;});
    this.solids = [oakScreen];
    this.items = [];
    this.courtPiers = [];
    this.walls = [];
    this.arches = [];
    this.posts = [];
    this.holes = [];
    this.slabs = [];
    this.steps = [];
    this.doors = {};
    this.leaves = [];
    this.room = rng.pick(chambers);
    this.layout();
    this.stairwells();
    this.floors();
    this.sightIndex=spatialIndex(this.solids,true);
    this.soundBits=new Uint32Array(Math.ceil(this.solids.length/32));
    this.soundBoxes=[];
    this.walkIndex={};
    for (const f of floors) this.walkIndex[f]=spatialIndex(this.bounds[f]);
    this.nav = new Nav(this);
    const cost = (a, b) => {
      let length = 0;
      for (const p of this.nav.path(a, b)) {
        length += Math.hypot(D(a, p), floorAt(a) - floorAt(p));
        a = p;
      }
      return length;
    };
    const secret = this.doors.secret;
    const candidates = siteLists.get(this.room) || brassSites.filter(k => (k.f !== secret.f || k.area !== secret.area) &&
      cost(this.spawn, k.approach) > 18 && cost(k.approach, secret.approach) > 22);
    siteLists.set(this.room,candidates);
    // Preserve the original house draw. A second draw chooses whether to
    // search the older rooms or climb into the new wings on this recording.
    const original=rng.pick(candidates.filter(k=>k.f>=-1));
    this.brass=structuredClone(rng.chance(.4) ? rng.pick(candidates.filter(k=>k.f<=-2)) : original);
  }
  block(f, b) {
    this.bounds[f].push(b);
    this.grids[f].addBox(b.x, b.z, b.w, b.d);
  }
  solid(b, low, high, type) {
    const { x, z, w, d, f } = b;
    this.solids.push({ x, z, w, d, y: elevation(f) + (low + high) / 2, h: high - low, type });
  }
  wall(f, x1, z1, x2, z2, k = 'wall') {
    const b = { x: (x1+x2)/2, z: (z1+z2)/2, w: Math.abs(x2-x1) || .22, d: Math.abs(z2-z1) || .22, f, k };
    this.walls.push(b);
    this.block(f, b);
    if (k === 'glass') {
      this.solid(b, 0, 1.05, 'sill');
      this.solid(b, 1.05, 3.2, 'glass');
      this.solid(b, 3.2, 3.84, 'glassTop');
      const vertical=b.d>b.w, len=Math.max(b.w,b.d);
      for (const s of [-1,1]) {
        const delta=s*(len/2+.07);
        this.solid({...b,x:b.x+(vertical?0:delta),z:b.z+(vertical?delta:0),
          w:vertical ? .29:.14,d:vertical ? .14:.29},1.05,3.2,'jamb');
      }
    } else if (k==='gallery') {
      this.solid(b,0,.14,'rail');
      this.solid(b,.76,.86,'rail');
      const {x,z,w,d}=b;
      const vertical=d>w, length=Math.max(w,d), n=Math.ceil(length/.39);
      for(let i=0;i<n;i++){
        const u=length*((i+.5)/n-.5);
        this.solid({...b,x:x+(vertical?0:u),z:z+(vertical?u:0),w:.05,d:.05},.14,.76,'rail');
      }
    } else if (k === 'rail') this.solid(b, 0, 1, k);
    else this.solid(b, 0, 3.84, 'wall');
  }
  // The strip gaps are also the render positions of arches, including lintels.
  partition(f, vertical, fixed, start, end, gaps = [], k = 'wall') {
    const draw = (a, b) => vertical ? this.wall(f, fixed, a, fixed, b, k) : this.wall(f, a, fixed, b, fixed, k);
    let cursor = start;
    for (const [a, b] of gaps) {
      if (cursor < a) draw(cursor, a);
      cursor = b;
      const mid = (a + b) / 2;
      const arch = { f, x: vertical ? fixed : mid, z: vertical ? mid : fixed, w: vertical ? .22 : b-a, d: vertical ? b-a : .22 };
      this.arches.push(arch);
      const spring = f === -1 ? 2.06 : 2.39;
      this.solid(arch, spring, 3.84, 'wall');
      const head=this.solids.at(-1);
      head.intersects=curvedHead(arch, elevation(f)+spring, f===-1 ? .29 : .73);
      if(vertical) head.w=.4;
      else head.d=.4;
      for (const u of [a, b]) this.posts.push(vertical ? pt(fixed, u, f) : pt(u, fixed, f));
    }
    if (cursor < end) draw(cursor, end);
  }
  door(name, f, x, z, w, d, approach) {
    const height = name === 'gate' ? 3.35 : 2.45;
    const b = this.doors[name] = { name, f, x, z, w, d, approach, height, open: false };
    this.block(f, b);
    this.solid(b, height, 3.84, 'wall');
    this.solid(b, 0, height, 'wall');
    b.collider = this.solids.at(-1);
    b.collider.intersects = () => !b.leaves;
    return b;
  }
  rotateDoor(name, t) {
    const door = this.doors[name];
    door.collider.rotating = true;
    rotateLeaves(door, t, this.leaves);
    this.nav.destination = null;
  }
  unlock(name) {
    const b = this.doors[name];
    if (b.open) return;
    if (!b.leaves) this.rotateDoor(name, 1);
    b.open = true;
    this.solids.splice(this.solids.indexOf(b.collider), 1);
    const blocks = this.bounds[b.f];
    blocks.splice(blocks.indexOf(b), 1);
    this.sightIndex=spatialIndex(this.solids,true);
    this.walkIndex[b.f]=spatialIndex(blocks);
    const grid = this.grids[b.f] = new ColliderGrid(this.grid);
    for (const box of blocks) if (!box.hole) grid.addBox(box.x, box.z, box.w, box.d);
    this.nav.open(b);
  }
  inside(p) {
    const { f, x, sign } = this.room;
    const u = (p.x - x) * sign;
    return p.f === f && u > 0 && u < 6 && p.z > 16 && p.z < 24;
  }
  layout() {
    const item = (k, x, z, w, d, height, f = 0) => {
      const b = { k, x, z, w, d, height, f };
      this.items.push(b);
      this.block(f, b);
      this.solid(b, 0, height, k);
      if (k==='bed') {
        // Leave the middle open above the mattress. The corner curtains,
        // posts and tester occlude independently of the walking footprint.
        this.solid(b,2.555,2.745,'tester');
        for(const s of [-1,1]) for(const t of [-1,1]){
          this.solid({x:x+s*(w/2-.09),z:z+t*(d/2-.30),w:.12,d:.47,f},.63,2.61,'curtain');
          this.solid({x:x+s*(w/2-.028),z:z+t*(d/2-.295),w:.044,d:.43,f},.65,2.57,'curtain');
        }
      }
    };
    const pier = (x,z,w,d) => {
      const p={x,z,w,d,f:0};
      this.courtPiers.push(p);
      this.solid(p,0,8,'pier');
    };
    for (const e of [16.2,27.8]) for (const u of [20,24]) {
      pier(e,u,.37,.54);
      pier(u,e,.54,.37);
    }
    for(const x of [16.13,27.87]) for(const z of [16.13,27.87]) pier(x,z,.48,.48);
    for (const f of [0, 1]) {
      const h = (...args) => this.partition(f, false, ...args);
      const v = (...args) => this.partition(f, true, ...args);
      h(2, 2, 42);
      v(2, 2, 42);
      if (!f) {
        v(42, 2, 33);
        v(42, 33, 39, [], 'glass');
        v(42, 39, 42);
        h(42, 2, 20.2);
        h(42, 23.8, 42);
        this.door('gate', 0, 22, 42, 3.6, .22, pt(22, 40.85));
        for (const x of [20.2, 23.8]) this.block(0, { x, z: 46.5, w: .2, d: 9 });
      } else {
        v(42, 2, 33); v(42, 33, 39, [], 'glass'); v(42, 39, 42);
        h(42, 2, 42);
      }
      // Opaque piers interrupt the pursuit visible through opposing courtyard windows.
      for (const s of [16, 28]) for (const run of [h, v]) {
        for (const a of [16, 20, 24]) {
          run(s, a, a+.38);
          run(s, a+.38, a+3.62, [], 'glass');
          run(s, a+3.62, a+4);
        }
      }
      // Cross-passages connect the inner ring to narrow perimeter service runs.
      v(10, 2, 13, [[9.4, 11.8]]);
      h(13, 2, 10, [[3, 5.5], [7.8, 9.8]]);
      h(12, 13.4, 28.6, [[15, 17.5], [23, 25.6]]);
      v(26, 2, 12, [[3, 5], [8, 10.4]]);
      h(13.5, 31.6, 42, [[33, 35], [37, 39.6]]);
      v(32, 14, 16.8);
      v(32, 19, 21.2);
      v(32, 24, 30, [[26.4, 28.8]]);
      h(30, 32, 42, [[33, 35.6], [39, 41]]);
      v(32, 30, 42, [[34, 36], [39, 41]]);
      v(27, 32, 42, [[33, 35.6], [38.4, 40.7]]);
      h(32, 2, 16.25, [[3, 5], [12, 15.5]]);
      v(11.8, 32, 42, [[34, 36.4], [39, 41]]);
      if (f === 0) {
        h(16, 2, 12, [[3, 5.2], [9.5, 11.7]]);
        v(5, 17.8, 32, [[20, 22], [28, 30.2]]);
        item('fireplace', 7, 16.55, 3.4, .88, 3.05);
        item('table', 10, 24, 1.9, 8.2, .9);
        item('chair', 7.56, 25, .5, .5, .46);
        for (const z of [34, 36.5, 39]) {
          item('pew', 36, z, 2.2, .7, 1.1);
          item('pew', 40.2, z, 2, .7, 1.1);
        }
        item('kitchen', 34, 9.4, 1.4, 4.3, 1);
        item('kitchen', 41.25, 7, 1, 8, 1.7);
        item('table', 19.7, 7, 2.2, 5.1, .95);
        item('shelf', 6.5, 36.8, 4.2, 1.1, 1.9);
        item('desk', 37, 27.9, 1.4, 1.3, .96);
      } else {
        v(12, 15, 16, [], 'panel');
        // The two working flues continue through the upper rooms to the stacks.
        item('flue',7,16.55,1.56,.9,3.84,1);
        item('flue',41.25,7,1.28,.9,3.84,1);
        item('shelf',5,26.8,2.6,.68,2.8,1);
        item('shelf',6.12,31.45,2.14,.68,2.8,1);
        item('desk', 9, 37, 3, 1.4, 1, 1);
        item('shelf', 3, 37, .85, 6, 2.9, 1);
        item('basin', 38.8, 41.63, 1.05, .5, .96, 1);
        item('bed', 35, 39.5, 3.1, 3.7, 1.15, 1);
        item('bed', 39.3, 27.45, 3.1, 3.5, 1.15, 1);
        item('bed', 35, 7, 3.1, 3.7, 1.15, 1);
        item('desk', 22.5, 6, 1.4, 4, 1, 1);
        item('shelf', 23.8, 36.5, 3.9, .88, 2.1, 1);
      }
    }
    for(const f of [-3,-4,-5])item('flue',41.25,7,1.28,.9,3.84,f);
    item('flue',7,16.55,1.56,.9,3.84,-3);
    highWard(this);
    planReveals(this);
    planEstates(this);
    planCrypt(this);
    for (const { x, z, f } of brassSites) item('stand', x, z, 1, .7, .95, f);
    for (const room of chambers) {
      const { x, sign, f, hint, area } = room;
      const back = x + 6 * sign, mid = x + 3 * sign;
      this.wall(f, x, 16, back, 16, 'panel');
      this.wall(f, back, 16, back, 24);
      if (room !== this.room) {
        this.wall(f, x, 16, x, 24, 'panel');
        this.wall(f, x, 24, back, 24);
        continue;
      }
      this.wall(f, x, 16, x, 19, 'panel');
      this.wall(f, x, 21, x, 24, 'panel');
      this.wall(f, mid - 3, 24, mid - .9, 24);
      this.wall(f, mid + .9, 24, mid + 3, 24);
      Object.assign(this.door('secret', f, x, 20, .22, 2, pt(x - 1.05 * sign, 20, f)), { hint, area });
      this.door('side', f, mid, 24, 1.8, .22, pt(mid, 22.95, f));
      this.iron = key(back - sign, 20, f, x, 20, -1.1 * sign, 0);
      item('stand', this.iron.x, 20, 1, .7, .95, f);
    }
    // The cellar is a cross-connected barrel vault and a dark, parallel service aisle.
    this.wall(-1, 10, 2, 42, 2);
    this.wall(-1, 10, 14, 42, 14);
    for (const x of [10, 42]) this.wall(-1, x, 2, x, 14);
    this.partition(-1, false, 10, 14, 36, [[15, 17], [24, 26], [33, 35]]);
    for (const x of [17, 21, 27, 31]) item('cask', x, 6, 1.5, 4, 1.65, -1);
  }
  stairwells() {
    this.spire = { x: 6, z: 8, r: 1, y: 3.9, h: 8 };
    stairs.forEach((s, i) => {
      const { x, lo, hi, width, from, to, spiral } = s;
      if (from === -1) this.solid({ x, z: lo-.16, f: from, w: width, d: .32 }, 2.58, 3.84, 'wall');
      const half = width / 2;
      const left = spiral ? 3 : x - half, right = spiral ? 9 : x + half;
      const top = spiral ? 5 : Math.min(lo, hi), bottom = Math.max(lo, hi);
      this.holes.push([left, right, top, bottom, elevation(to) - .08]);
      for (const f of [from, to]) {
        for (const edge of [left, right]) this.wall(f, edge, top, edge, bottom, spiral || f===-2 ? 'wall' : 'rail');
        if (spiral) {
          this.wall(f, left, top, right, top);
          this.wall(f, f === from ? 5 : 3, 8, f === from ? 9 : 7, 8);
        } else {
          const end = f === from ? hi : lo;
          this.wall(f, left, end, right, end, f === from ? 'wall' : 'rail');
        }
        // Navigation sees a hole. The movement grid must admit through the open end.
        this.bounds[f].push({ x, z: (top+bottom)/2, w: right-left, d: bottom-top, hole: true });
      }
      if (spiral) {
        const arc = (j,r) => [6-r*Math.cos(j*Math.PI/24),8-r*Math.sin(j*Math.PI/24)];
        const sector = (j,a,b) => prism([arc(j,a),arc(j,b),arc(j+1,b),arc(j+1,a)]);
        this.solids.push({ x, z: 7.5, y: 3.9, w: 2, d: 1, h: 8, type: 'wall',
          intersects:prism(Array.from({length:25},(_,j)=>arc(j,1))) });
        for(let j=0;j<24;j++){
          const p=stairPoint(i,(j+.5)/24,2.945);
          this.solids.push({...p,y:3.92,h:7.84,w:.55,d:.55,type:'wall',intersects:sector(j,2.89,3)});
          this.solids.push({x,z:6.5,y:(j+1)/12,h:(j+1)/6,w:6,d:3,
            type:'step',intersects:sector(j,1,3)});
        }
      }
      const n = 24;
      for (let j = 0; j < n; j++) {
        const t = (j+.5) / n, h = (j+1) * Y / n;
        const p = stairPoint(i, t);
        const step = { ...p, f: from, y: elevation(from) + h/2, h, w: width, d: spiral ? .4 : Math.abs(hi-lo)/n, yaw: spiral ? -Math.PI*t : 0 };
        this.steps.push(step);
        if(!spiral) this.solids.push({ ...step, type: 'step' });
      }
    });
  }
  floors() {
    // Clip each individual wing. An atrium or stair may cut only part of
    // the floor above. Never seal the court or the top of an open terrace.
    const slab=(f,l,r,t,b,y)=>{
      const s={f,x:(l+r)/2,y,z:(t+b)/2,w:r-l,h:.16,d:b-t,type:'slab'};
      this.slabs.push(s);
      this.solids.push(s);
    };
    for(const f of floors){
      const y=elevation(f)-.08;
      if([0,1,-3].includes(f))this.holes.push([16,28,16,28,y]);
      if(f===-4)this.holes.push([16,28,16,42,y]);
      const holes=this.holes.filter(h=>h[4]===y);
      for(const [west,east,north,south] of footprints[f]){
        const cuts=holes.filter(([l,r,t,b])=>r>west && l<east && b>north && t<south);
        const zs=[...new Set([north,south,...cuts.flatMap(h=>h.slice(2,4)).filter(z=>z>north && z<south)])].sort((a,b)=>a-b);
        for(let i=1;i<zs.length;i++){
          const t=zs[i-1],b=zs[i],mid=(t+b)/2;
          let x=west;
          for(const [l,r] of cuts.filter(h=>h[2]<mid && mid<h[3]).sort((a,b)=>a[0]-b[0])){
            if(x<l)slab(f,x,l,t,b,y);
            x=Math.max(x,r);
          }
          if(x<east)slab(f,x,east,t,b,y);
        }
      }
    }
    slab(null,16,28,2,16,23.92);
  }
  resolve(p, r) {
    if (p.f < 2) {
      for (const leaf of this.leaves) if (p.f === leaf.f) resolveLeaf(leaf, p, r);
      this.grids[p.f].resolve(p, r);
      for (let i = 0; i < stairs.length; i++) {
        const s = stairs[i];
        if (s.from !== p.f && s.to !== p.f) continue;
        if (s.spiral) {
          if (p.z >= 8 || p.z <= 5 || Math.abs(p.x - 6) >= 3) continue;
        } else if (Math.abs(p.x-s.x) >= s.width/2 || p.z <= Math.min(s.lo,s.hi) || p.z >= Math.max(s.lo,s.hi)) continue;
        p.f = i+2;
        break;
      }
    }
    if (p.f >= 2) {
      const s = stairs[p.f - 2];
      if (s.spiral) {
        const d = Math.hypot(p.x-6,p.z-8);
        const m = clamp(d,1.11+r,2.89-r)/d;
        p.x = 6+(p.x-6)*m;
        p.z = 8+(p.z-8)*m;
        if (p.z >= 8) p.f = p.x < 6 ? 0 : 1;
      } else {
        p.x = clamp(p.x,s.x-s.width/2+.11+r,s.x+s.width/2-.11-r);
        const t = stairT(p,s);
        if (t <= 0 || t >= 1) p.f = t <= 0 ? s.from : s.to;
      }
      if (p.f < 2) this.grids[p.f].resolve(p,r);
    }
    p.y = floorAt(p);
  }
  clear(a, b, r = .31) {
    if (a.f !== b.f) return false;
    if (a.f >= 2) {
      const s = stairs[a.f-2];
      return s.spiral
        ? Math.abs(stairT(a,s) - stairT(b,s)) < .22 && b.z <= 8 && Math.abs(D(b,this.spire)-2) < .89-r
        : Math.abs(b.x-s.x) <= s.width/2-.11-r && stairT(b,s) >= 0 && stairT(b,s) <= 1;
    }
    return this.clearLeaves(a,b,r) && unobstructed(this.walkIndex[a.f],a,b,r,false);
  }
  clearLeaves(a, b, r) {
    for (const leaf of this.leaves) if (a.f === leaf.f && hitsLeaf(leaf,a,b,r,true)) return false;
    return true;
  }
  ray(a, b, vision = false) {
    for (const leaf of this.leaves) if (hitsLeaf(leaf,a,b)) return false;
    return unobstructed(this.sightIndex,a,b,0,vision);
  }
  // Audio keeps its own material and diffraction rules. Narrow the set of
  // candidate surfaces with the existing sight grid. A bit for each solid
  // removes duplicates without changing the order of overlapping materials.
  // The returned scratch list is consumed synchronously by acousticPath.
  acousticBoxes(a,b) {
    const left=tile(Math.min(a.x,b.x)),right=tile(Math.max(a.x,b.x));
    const front=tile(Math.min(a.z,b.z)),back=tile(Math.max(a.z,b.z));
    const bottom=band(Math.min(a.y,b.y)),top=band(Math.max(a.y,b.y));
    const bits=this.soundBits, boxes=this.soundBoxes;
    for(let k=bottom;k<=top;k++)for(let j=front;j<=back;j++)for(let i=left;i<=right;i++){
      const cell=this.sightIndex[i+11*j+121*k];
      for(const {index} of cell)bits[index>>>5]|=1<<(index&31);
    }
    boxes.length=0;
    for(let i=0;i<bits.length;i++){
      let mask=bits[i];
      if(!mask)continue;
      bits[i]=0;
      while(mask){
        const low=31-Math.clz32(mask&-mask);
        const box = this.solids[32*i+low];
        if (!box.rotating) boxes.push(box);
        mask&=mask-1;
      }
    }
    for (const leaf of this.leaves) if (hitsLeaf(leaf,a,b)) boxes.push(leaf);
    return boxes;
  }
}
