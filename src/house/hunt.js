import { PLAYER_RADIUS } from '../player/player.js';
import { pt, D, along, floorAt, clamp, mix } from './map.js';
import { tryAttack, advanceAttack } from './combat.js';
export { strikePoint } from './combat.js';

export const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const face = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const step = (q, r, d) => pt(q.x + d * Math.sin(r), q.z + d * Math.cos(r), q.f);
const here = p => pt(p.x, p.z, p.f);
const distance = (a,b) => Math.hypot(a.x-b.x, a.z-b.z, floorAt(a)-floorAt(b));
const strideLength = .99;
const halfCone = 55 * Math.PI / 180;
// The opposing sills alone are 12 m apart. Leave a narrow strip by each
// window where a standing head is exposed but the low pose is sheltered.
const acquire = 13.8, release = 16;
const searchTime = 216;
const quiet = Object.freeze({});
const occupied = e => e.state === '덮침' || e.state === '헛손질';
// Synchronous ray endpoints, never part of the resident's memory.
const eye = {}, target = {};

export class Resident {
  constructor(map, event = () => {}) {
    this.map = map;
    this.pos = here(map.home);
    this.yaw = Math.PI;
    this.event = event;
    this.cfg = { kind: 'resident' };
    this.state = '순찰';
    this.age = this.now = this.speed = this.stride = 0;
    this.active = true;
    this.dist = Infinity;
    this.los = false;
    this.last = this.palmAt = this.heard = this.spottedAt = -Infinity;
    this.cool = this.replan = this.pause = 0;
    this.path = [];
    this.look = this.block = this.motionX = this.motionZ = 0;
    this.evidence = this.intercept = this.sample = this.search = null;
    this.detour = [];
    this.swings = this.patrolIndex = 0;
    // East windows, kitchen stair, portrait gallery, spiral, banquet hall.
    // No key, chamber, door or spawn coordinates enter this circuit.
    this.round = [
      pt(28.7,22), pt(30,13), pt(30,3.4,1), pt(14,14,1), pt(8,9,1),
      pt(4,9), pt(14,14), pt(14,26), pt(21,29.6), pt(30,29.3),
    ];
  }
  go(s) {
    this.state = s;
    this.age = 0;
    this.event(s, this.pos);
  }
  perceive(p, crouch = 0, noise = 0) {
    const a = this.pos, m = this.map;
    this.prevDist = this.los ? this.dist : Infinity;
    const range = this.los ? release : acquire;
    const d = this.dist = distance(p,a);
    if (d <= range && Math.abs(turn(this.yaw + this.look, face(a,p))) <= halfCone) {
      const ground = floorAt(p);
      eye.x = a.x;
      eye.y = floorAt(a) + 1.84;
      eye.z = a.z;
      target.x = p.x;
      target.y = ground + 1.62 - .62*crouch;
      target.z = p.z;
      for (let i=0; i<3; i++) {
        if (i === 1) target.y = ground + 1.31 - .5*crouch;
        if (i === 2) target.y = ground + .99 - .42*crouch;
        if (m.ray(eye,target,true)) {
          this.los = true;
          return { seen: here(p), glass: !m.ray(eye,target) };
        }
      }
    }
    this.los = false;
    if (noise > .24 && this.now - this.heard >= 30) {
      const heard = this.listen(p, noise, 'step');
      if (heard) return { heard };
    }
    return quiet;
  }
  // Copy the source at emission. Walls shorten the audible range and a
  // distant route around a slab must not summon him to a different storey.
  listen(source, strength, type) {
    const m = this.map, a = this.pos, hinge = type === 'hinge';
    const range = (hinge ? 11 : 10) * strength;
    const d = distance(a,source);
    if (d > range) return;
    const q = here(source);
    const clear = m.ray(along(a,1.72),along(q,hinge ? 1.3 : .16));
    if (!clear && d > range * .56) return;
    const goal = source.approach ? here(source.approach) : q;
    if (!clear || a.f !== q.f) {
      const route = m.nav.path(a,goal);
      if (!route.length) return;
      let cost = 0, last = a;
      for (const node of route) {
        cost += distance(last,node);
        if (cost > range) return;
        last = node;
      }
    }
    return { source:type, point:q, time:this.now, strength, heading:null, goal };
  }
  alert(door, strength = 1) {
    if (this.los || this.state === '포획') return;
    const heard = this.listen(door,strength,'hinge');
    if (heard) this.investigate(heard);
  }
  remember({ seen, glass, heard }) {
    const previous = this.sample;
    if (!seen) {
      if (previous) {
        const far = this.dist > release;
        this.event(far ? '거리 초과' : '시야 상실', this.pos);
        if (this.speed > 2 && !occupied(this)) this.event('제동', this.pos);
        this.sample = this.intercept = this.bodySample = null;
        this.motionX = this.motionZ = 0;
        this.glass = false;
        // Discard the sprint, including a post turn and any scheduled cut.
        this.pivot = null;
        if (far) this.evidence = this.memory = null;
        this.beginSearch(far ? here(this.pos) : this.memory);
      }
      if (heard) this.investigate(heard);
      return;
    }
    if (!previous) {
      this.spottedAt = this.now;
      this.path.length = this.replan = this.pause = this.detour.length = 0;
      this.search = null;
      this.event('발견', this.pos);
      if (!occupied(this)) this.go('추적');
    }
    this.last = this.now;
    this.glass = glass;
    this.motionX = previous ? seen.x - previous.x : 0;
    this.motionZ = previous ? seen.z - previous.z : 0;
    const heading = previous && D(previous,seen) > .001 ? face(previous,seen) : null;
    this.memory = this.goal = this.sample = seen;
    this.evidence = { source:glass?'glass':'sight', point:seen, time:this.now, heading };
    this.intercept = null;
    // A short lead only on the visible, continuous, walkable trajectory.
    // Do not guess which landing someone behind the next pier will choose.
    if (heading == null || occupied(this) || this.dist <= 3 || seen.f >= 2 ||
        this.pos.f !== seen.f || previous.f !== seen.f) return;
    const ahead = step(seen,heading,Math.min(1.8,D(previous,seen)*28));
    if (this.map.clear(seen,ahead,.32)) this.goal = this.intercept = ahead;
  }
  // Pin all three kinds of locomotion to the same footfall sequence.
  advanceStride(distance) {
    const n = Math.floor(this.stride / strideLength);
    this.stride += distance;
    if (Math.floor(this.stride / strideLength) !== n) this.event('발', this.pos);
  }
  // A constrained arc about an actual post. The hand cannot change sides during a turn.
  grip() {
    const p = this.pos;
    if (p.f >= 2 || this.now - this.palmAt < 180 || this.speed < 2.1 || this.path.length < 2) return false;
    const b = this.path[0],
      out = this.path[1];
    for (const post of this.map.posts) {
      if (post.f !== p.f || D(b, post) > 0.88 || D(p, post) > 1.56 || D(p, post) < 0.75) continue;
      const start = face(post, p),
        end = face(post, out);
      const arc = turn(start, end);
      if (Math.abs(arc) < 0.92) continue;
      const sign = Math.sign(arc),
        delta = sign * Math.min(2.08, Math.abs(arc));
      const safe = (t) => step(post, start + delta * t, 0.74);
      if (!this.map.clear(p, safe(0), 0.285) || (!this.map.clear(safe(1), out, 0.28) && out.f === p.f))
        continue;
      let blocked = false;
      for (let i = 0; i <= 20; i++) {
        const q = safe(i / 20);
        if (!this.map.clear(q, q, 0.29)) blocked = true;
      }
      if (blocked) continue;
      this.pivot = { post, start, delta, sign, origin: here(p) };
      this.go('손뻗기');
      this.palmAt = this.now;
      return true;
    }
    return false;
  }
  swing() {
    const { post, start, delta, sign, origin } = this.pivot;
    const reach = this.state === '손뻗기',
      u = clamp(this.age / (reach ? 18 : 27));
    const angle = start + (reach ? 0 : delta * u);
    const q = step(post, angle, reach ? mix(D(origin, post), 0.74, u) : 0.74);
    const travelled = D(q, this.pos);
    if (travelled > .0001) this.motionYaw = face(this.pos,q);
    this.pos.x = q.x;
    this.pos.z = q.z;
    this.yaw += turn(this.yaw, angle + (sign * Math.PI) / 2) * (reach ? 0.25 : 1);
    this.speed = reach ? 2 : 3.8;
    this.advanceStride(travelled);
    if (u >= 1) {
      if (reach) {
        this.go('난간');
        this.swings++;
      } else {
        this.pivot = null;
        this.resume();
        this.speed = 4.6;
        this.cool = Math.max(this.cool,8);
      }
    }
  }
  move() {
    const a = this.pos,
      q = this.path[0];
    if (!q) {
      this.speed *= 0.85;
      return;
    }
    const d = D(q, a),
      yaw = face(a, q),
      delta = turn(this.yaw, yaw);
    this.yaw += clamp(delta, -0.145, 0.145);
    const max =
      this.state === '수색'
        ? 1.42 + .22*Math.sin(this.age*.08)
        : this.state === '순찰'
          ? 1.76
          : Math.abs(delta) > 0.53
            ? 2.2
            : a.f > 1
              ? 4
              : this.now % 220 < 104
                ? 5.52
                : 4.88;
    this.speed = clamp(max, this.speed - 0.35, this.speed + 0.28);
    const r = Math.min(d, this.speed / 60), x = a.x, z = a.z;
    a.x += r * Math.sin(yaw);
    a.z += r * Math.cos(yaw);
    this.map.resolve(a, 0.285);
    const moved = Math.hypot(a.x-x,a.z-z);
    this.motionYaw = moved > .0001 ? Math.atan2(a.x-x,a.z-z) : null;
    this.advanceStride(moved);
    if (moved < 0.002) this.block++;
    else this.block = 0;
    if (D(a, q) < 0.10) this.path.shift();
    if (this.block >= 10) {
      this.path = [];
      this.replan = 0;
      this.block = 0;
    }
  }
  attack(p, crouch = 0) {
    return advanceAttack(this,p,crouch);
  }
  // Separate the two moving capsules at the landing without a forced camera turn.
  separate(p) {
    const a = this.pos,
      d = D(a, p);
    if (d >= 0.583 || d < 0.0001 || a.f !== p.f || a.f >= 2 || !this.map.clear(a, p, 0.018)) return;
    const q = step(a, face(a, p), 0.583);
    p.x = q.x;
    p.z = q.z;
    this.map.resolve(p, PLAYER_RADIUS);
  }
  beginSearch(point) {
    this.path.length = this.detour.length = this.replan = this.pause = this.block = 0;
    this.goal = null;
    this.search = point;
    this.searchAt = this.now;
    this.brakeUntil = this.now + (occupied(this) ? 0 : 16);
    this.visit = 0;
    if (!occupied(this)) this.go('수색');
  }
  investigate(heard) {
    if (!this.search) this.beginSearch(heard.goal);
    else {
      this.path.length = this.visit = 0;
      this.search = heard.goal;
    }
    this.heard = heard.time;
    this.evidence = heard;
    this.memory = heard.point;
    this.goal = heard.goal;
  }
  leaveSearch() {
    this.go('순찰');
    this.path.length = this.replan = 0;
    // Return from a remote wing by looking at its own landings. Never
    // consult the player's floor to choose an exit from this search.
    const a = this.pos;
    if (a.f < 0) {
      this.detour = this.map.nav.ends.flatMap(row=>[row[0],row.at(-1)])
        .filter(p=>p.f===a.f)
        .sort((p,q)=>D(p,a)-D(q,a))
        .slice(0,2).map(here);
    }
    this.goal = this.search = this.memory = this.evidence = null;
  }
  resume() {
    this.path.length = this.replan = 0;
    if (this.los) this.go('추적');
    else if (this.search) this.go('수색');
    else this.leaveSearch();
  }
  searchNearby() {
    const t = this.now - this.searchAt, a = this.pos;
    if (t >= searchTime) {
      this.leaveSearch();
      return this.patrol();
    }
    if (this.now < this.brakeUntil) {
      // The skid can only continue the last movement. In particular, do
      // not align it with a hidden target or with the search destination.
      this.speed = Math.max(0,this.speed-.38);
      if (this.speed && this.motionYaw != null) {
        const q = step(a,this.motionYaw,this.speed/60);
        this.map.resolve(q,.285);
        const moved = D(a,q);
        Object.assign(a,q);
        this.advanceStride(moved);
      }
      this.look *= .94;
      return;
    }
    if (!this.visit) {
      this.visit = 1;
      this.goal = this.search;
      this.path = this.map.nav.path(a,this.goal);
      // One glance through a window is no licence to traverse an entire
      // wing. Inspect the near side of the first obstruction instead.
      let last = a, length = 0;
      for (const node of this.path) {
        length += distance(last,node);
        last = node;
      }
      if (length > 6) {
        this.path.length = 0;
        const near = step(a,face(a,this.search),2);
        if (this.map.clear(a,near,.29)) this.path.push(near);
      }
    } else if (this.visit === 1 && t >= 114 && !this.path.length) {
      this.visit++;
      let best, score = Infinity;
      for (const q of this.map.nav.links(a)) {
        const d = D(a,q);
        if (a.f !== q.f || d < 1.1 || d > 2.8) continue;
        const value = Math.abs(d-1.7) + .42*Math.abs(turn(this.yaw,face(a,q)));
        if (value < score) { score = value; best = q; }
      }
      if (best) this.path.push(this.goal = here(best));
    }
    if (!this.path.length && t < 95) {
      this.yaw += clamp(turn(this.yaw,face(a,this.search)),-.065,.065);
    }
    this.move();
    this.look = .71*Math.sin(.058*t);
  }
  patrol() {
    if (this.pause > 0) {
      this.pause--;
      this.speed = Math.max(0,this.speed-.24);
      this.look += clamp(this.glance - this.look,-.044,.044);
      return;
    }
    if (!this.path.length || this.replan <= 0) {
      this.goal = this.detour.shift() || this.round[this.patrolIndex++ % this.round.length];
      this.path = this.map.nav.path(this.pos,this.goal);
      this.replan = 1200;
    }
    this.move();
    this.look += clamp(.16*Math.sin(this.now*.031) - this.look,-.035,.035);
    if (!this.path.length && D(this.pos,this.goal)<.15) {
      const window = this.goal === this.round[0];
      this.pause = window ? 138 : this.patrolIndex%3 === 0 ? 64 : 0;
      this.glance = window ? 1.02 : -.74;
    }
  }
  update(p, crouch = 0, noise = 0) {
    if (this.state === '포획') return true;
    this.now++;
    this.age++;
    this.replan--;
    this.cool--;
    const observation = this.perceive(p,crouch,noise);
    this.remember(observation);
    if (occupied(this)) return this.attack(p,crouch);
    if (!this.los) return this.search ? this.searchNearby() : this.patrol();
    if (this.pivot) return this.swing();
    const seen = observation.seen;
    if (tryAttack(this,seen,crouch)) return;
    // The player must be able to slip past during cooldown. Face them
    // without walking the collision capsule into them in a narrow exit.
    if (!this.glass && this.dist < .69 && this.pos.f === seen.f && seen.f < 2) {
      this.path.length = this.replan = 0;
      this.speed = Math.max(0,this.speed-.35);
      this.yaw += clamp(turn(this.yaw,face(this.pos,seen)),-.145,.145);
      this.look = clamp(turn(this.yaw,face(this.pos,seen)),-1.08,1.08);
      return;
    }
    if (this.replan <= 0 || !this.path.length) {
      this.path = this.map.nav.path(this.pos,this.goal);
      this.replan = this.dist < 3 ? 3 : 10;
    }
    if (this.grip()) return;
    this.move();
    this.look = clamp(turn(this.yaw,face(this.pos,seen)),-1.08,1.08);
  }
}
