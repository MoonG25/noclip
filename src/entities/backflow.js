// LEVEL 2 · 역류. 한 번도 물을 밟지 않았다면 마른 길로 탈출할 수 있다.
import { Vector3, MathUtils } from 'three';
import { Entity, CHASE, WANDER } from './entity.js';
import { buildBackflow, swimPose } from './bodies/backflow.js';
import { angleLerp, approach } from '../core/math.js';
import { WALL } from '../world/grid.js';
import { WaterTrail } from './waterTrail.js';
import { WATER_Y } from '../world/water.js';

const headAt = new Vector3();
const { smoothstep, lerp } = MathUtils;
const RADIUS = .235;

export class Backflow extends Entity {
  constructor(materials) {
    super(materials.maps, buildBackflow(materials));
  }

  reset(level) {
    super.reset(level);
    this.remaining = level.grid.distances(level.layout.exitFace >> 2);
    this.initial = Math.max(1, this.remaining[level.layout.spawn]);
    this.progress = this.phase = this.ashore = this.rise = 0;
    this.wet = i => !!level.layout.water[i];
    this.disturbed = this.warned = this.surfaced = false;
    this.height = WATER_Y;
    this.wakeT = this.dryT = this.climbT = this.stroke = this.brace = 0;
    this.goalCell = -1;
    this.route = [];
    this._clearFork();
    this.trail = new WaterTrail();
    this.dip = 0;
    this.swim = true;
    this.jointTime = 0;
  }

  hear() { return false; }

  _clearFork() {
    this.fork = null;
    this.channelUsed = false;
  }

  // 물속 갈림길에서 A → B → A가 되풀이될 때만 동점인 최단 경로를 고정한다.
  _steadyFork(from, cell, grid, route) {
    const next = route.at(-1);
    if (next == null || this.phase || !this.swim || this.reaction > 0) return;
    let fork = this.fork;
    if (!fork || fork.from !== from) {
      this.fork = {from, next, turns: 0, previous: -1, until: this.wakeT + 1.6};
      return;
    }
    if (next === fork.next) return;
    fork.turns = fork.previous === next && this.wakeT <= fork.until ? fork.turns+1 : 0;
    if (fork.turns >= 5 && !this.channelUsed) {
      const alternative = grid.findPath(fork.next,cell,this.wet,[]);
      if (alternative.length && alternative.length+1 === route.length) {
        this.channelUsed = true;
        route.splice(0,route.length,...alternative,fork.next);
        return;
      }
    }
    fork.previous = fork.next;
    fork.next = next;
    fork.until = this.wakeT + 1.6;
  }

  // 수면을 깨기 전까지는 같은 수조 안에서 몇 칸 떨어진 자리를 찾는다.
  _surface(cell, player, events) {
    const {grid,layout} = this.level;
    const source = this.wet(cell) ? cell : grid.nearestCell(cell, this.wet);
    if (source < 0) return;
    const dist = grid.distances(source, this.wet);
    let best = source, score = Infinity;
    const speed = player.vel.length();
    const headingX = speed > .15 ? player.vel.x/speed : -Math.sin(player.yaw);
    const headingZ = speed > .15 ? player.vel.y/speed : -Math.cos(player.yaw);
    for (let i=0; i<dist.length; i++) {
      if (dist[i]<0 || dist[i]>3 || !layout.water[i]) continue;
      const x = grid.centerX(i), z = grid.centerZ(i);
      const d = grid.distance(x,z,player.pos.x,player.pos.z);
      if (d < 3.4 || this.level.hitsCollider(x,z,.3)) continue;
      // 입수 직후 진행할 길을 가로막지 않는다. 가능하면 옆이나 뒤의 물살에서 나타난다.
      const forward = headingX*grid.deltaX(x-player.pos.x) + headingZ*grid.deltaZ(z-player.pos.z);
      // 꺾이는 수로 바로 앞에 나타나 달릴 길을 막지 않는다.
      if (forward > d*.4 || this.remaining[i] < this.remaining[cell]) continue;
      // 긴 막다른 수로보다 옆 수면을 우선한다. 출구 쪽이나 진행 전방은 위에서 제외한다.
      const cost = Math.abs(d-4.5) + dist[i] + .45*Math.abs(forward);
      if (cost < score) { best = i; score = cost; }
    }
    this.pos.set(grid.centerX(best),0,grid.centerZ(best));
    if (best === cell) {
      // 한 칸 폭의 수조는 입수한 쪽 기슭에 붙여 먼저 지나갈 여유를 준다.
      const side = headingX*grid.deltaZ(player.pos.z-this.pos.z) - headingZ*grid.deltaX(player.pos.x-this.pos.x) > 0 ? -1 : 1;
      this.pos.x -= 1.45*headingX + 1.12*headingZ*side;
      this.pos.z -= 1.45*headingZ - 1.12*headingX*side;
      if (this.level.hitsCollider(this.pos.x,this.pos.z,.31)) {
        this.pos.x = grid.centerX(cell) - headingX;
        this.pos.z = grid.centerZ(cell) - headingZ;
      }
    }
    this.yaw = Math.atan2(grid.deltaX(player.pos.x-this.pos.x),grid.deltaZ(player.pos.z-this.pos.z));
    this.active = this.mesh.visible = true;
    this.state = CHASE;
    this.goalCell = -1;
    this.speed = this.ashore = this.rise = this.wakeT = this.dryT = this.climbT = this.stroke = this.brace = 0;
    this.swim = true;
    this.reaction = best === cell ? 2.25 : 1.55;
    events.push('surface');
  }

  _progress(cell, events) {
    this.progress = Math.max(this.progress, 1-this.remaining[cell]/this.initial);
    const phase = this.progress >= .78 ? 2 : this.progress >= .5 ? 1 : 0;
    if (phase === this.phase) return;
    this.phase = phase;
    if (this.trail.dive) {
      this.reaction = Math.max(this.reaction, .8);
      events.push('wakeTrail');
    }
    this.trail = new WaterTrail();
    this._clearFork();
    this.goalCell = -1;
    if (this.disturbed) events.push(phase === 1 ? 'bank' : 'surge');
  }

  // 같은 수면에서 벽과 기둥을 피해 직선으로 닿을 때만 칸 중앙을 생략한다.
  // 작은 섬도 뛰어넘지 않는다. 기슭에서는 기존 상륙 동작을 끝내야 한다.
  _openWater(goal) {
    const { level, pos } = this, { grid } = level;
    const dx = grid.deltaX(goal.x - pos.x), dz = grid.deltaZ(goal.z - pos.z);
    const distance = Math.hypot(dx, dz);
    if (distance > 3 * grid.S || !grid.lineOfSight(pos.x, pos.z, goal.x, goal.z)) return false;
    const steps = Math.ceil(distance / .16);
    const point = { x: 0, z: 0 };
    for (let i = 1; i <= steps; i++) {
      point.x = pos.x + dx * i / steps;
      point.z = pos.z + dz * i / steps;
      if (grid.wrap) grid.wrapPosition(point);
      if (!level.isWaterAt(point.x, point.z) || level.hitsCollider(point.x, point.z, RADIUS + .02)) return false;
    }
    return true;
  }

  // 경계가 이어지는 수영장에서는 가장 가까운 복제본을 향해 이동해야 한다.
  _pursue(dt, player, cell, events) {
    const { level, pos, route, phase } = this;
    const { grid } = level;
    const from = grid.cellAt(pos.x,pos.z);
    const trail = this.trail;
    const { flank } = trail;
    if (flank) {
      const crossing = from === flank.from || from === flank.side &&
        grid.distance(pos.x, pos.z, flank.x, flank.z) > .12;
      if (trail.time < flank.until && crossing &&
          (cell === flank.cell || cell === grid.neighbor(flank.cell, flank.dir))) {
        return this._advance(dt, flank.x, flank.z, events);
      }
      trail.flank = null;
      this.goalCell = -1;
    }
    if (this.swim && this.wet(cell) && this._openWater(player.pos)) {
      this.goalCell = -1;
      return this._advance(dt, player.pos.x, player.pos.z, events);
    }
    if (cell !== this.goalCell || (this.repath -= dt) <= 0) {
      grid.findPath(from, cell, phase ? null : this.wet, route);
      if (cell !== this.goalCell) this._steadyFork(from,cell,grid,route);
      this.goalCell = cell;
      this.repath = .37;
    }
    while (route.length && route.at(-1) === from &&
      grid.distance(pos.x,pos.z,grid.centerX(from),grid.centerZ(from)) < .14) route.pop();
    if (!route.length && from !== cell) return;
    const next = route.at(-1) ?? cell;
    let x = from === cell ? player.pos.x : grid.centerX(next);
    let z = from === cell ? player.pos.z : grid.centerZ(next);
    // 문턱 양쪽에서 문 중앙으로 유도해 좁은 문틀에 걸리지 않는다.
    if (from !== next && from !== cell) {
      for (let d=0;d<4;d++) {
        if (grid.neighbor(from,d) !== next || grid.edge(from,d) === WALL) continue;
        if (d<2 && Math.abs(pos.z-z)>.18) x = grid.centerX(from);
        if (d>=2 && Math.abs(pos.x-x)>.18) z = grid.centerZ(from);
      }
    }
    this._advance(dt, x, z, events);
  }

  _advance(dt, x, z, events) {
    const { level, pos, phase } = this;
    const { grid } = level;
    const dx = grid.deltaX(x-pos.x), dz = grid.deltaZ(z-pos.z);
    const d = Math.hypot(dx,dz);
    if (d < .001) return;
    if (this.climbT > 0) return;
    this.yaw = angleLerp(this.yaw,Math.atan2(dx,dz),Math.min(1,dt*7));
    if (this.reaction > 0) return;
    const pace = this.swim ? [2.08,2.62,3.48][phase] : phase===2 ? 3.78 : 2.22;
    this.speed = approach(this.speed,pace,dt,3.5);
    const step = Math.min(d,this.speed*dt);
    const nx = pos.x + dx*step/d, nz = pos.z + dz*step/d;
    if (this.swim && !level.isWaterAt(nx,nz)) {
      if (!phase) return;
      if (this.ashore < .02) {
        this.climbT = 1.12;
        this.speed = 0;
        this.ashore = .025;
        events.push('climb');
        return;
      }
    }
    const beforeX = pos.x, beforeZ = pos.z;
    pos.set(nx,0,nz);
    level.colliders.resolve(pos,RADIUS);
    if (!phase && !level.isWaterAt(pos.x,pos.z)) pos.set(beforeX,0,beforeZ);
    this.travel = grid.distance(beforeX,beforeZ,pos.x,pos.z);
    this.walk += this.travel * (this.swim ? 3.65 : 4.9);
    this.stroke += this.travel;
    if (this.stroke > (this.swim ? 1.12 : .73)) {
      this.stroke = 0;
      events.push(this.swim ? 'wakeTrail' : 'palm');
    }
  }

  update(dt, {player,camera,time}) {
    const { level, events, pos } = this;
    const { grid } = level;
    events.length = 0;
    const cell = grid.cellAt(player.pos.x,player.pos.z);
    const inWater = this.wet(cell);
    this._progress(cell,events);
    if (inWater) this.disturbed = true;
    if (inWater && !this.phase && this.dryT && this.active &&
        grid.distances(cell,this.wet)[grid.cellAt(pos.x,pos.z)] < 0) this.hide();
    if (!this.disturbed) return events;
    this.trail.time += dt;
    const track = inWater || this.phase>0;
    if (!this.active && track) this._surface(cell,player,events);
    if (!this.active) return events;
    this.reaction -= dt;
    this.travel = 0;
    this.wakeT += dt;
    if (track) {
      if (this.swim && inWater && this.phase < 2) this.trail.swim(this, cell, player.pos, events);
      else this.trail.flank = this.trail.sample = null;
      if (this.dryT > .24) this.reaction = Math.max(this.reaction, .72);
      this.dryT = 0;
      this.state = CHASE;
      this._pursue(dt,player,cell,events);
    } else {
      if (this.chasing) {
        events.push('lost');
        this.trail.leave(this, events);
        this._clearFork();
      }
      this.state = WANDER;
      this.dryT += dt;
      const pocket = this.trail.dive;
      if (pocket) this._advance(dt, pocket.x, pocket.z, events);
      else this.speed = 0;
      if (this.dryT >= 1.24) {
        this.trail.dive = null;
        this.dip = 0;
        this.hide();
        return events;
      }
    }
    this.swim = level.isWaterAt(pos.x,pos.z);
    if (this.climbT > 0) {
      const prev = this.climbT;
      this.climbT = Math.max(0,prev-dt);
      this.brace = 1.12-this.climbT;
      // 손바닥이 먼저 타일에 닿고, 양팔에 무게가 실리면 목이 넘어간다.
      for (const at of [.86,.67]) if (prev>at && this.climbT<=at) events.push('palm');
      this.ashore = .025 + .975*smoothstep(this.brace,.33,1.12);
    } else if (!this.swim || this.travel || !track) {
      this.ashore = approach(this.ashore,this.swim ? 0 : 1,dt,7);
    }
    const dive = this.trail.dive;
    this.dip = dive ? smoothstep(this.dryT, 0, .42) : Math.max(0, this.dip - dt * 2);
    const submerge = Math.max(this.dip, 1 - smoothstep(this.wakeT, .09, 1.18) + smoothstep(this.dryT, .22, 1.21));
    if (this.brace && !this.climbT) {
      this.brace += dt;
      if (this.brace > 1.62) this.brace = 0;
    }
    this.height = lerp(WATER_Y,0,this.ashore) - .56*submerge;
    this.rise = Math.max(this.ashore, this.phase===2 ? .26 : .03);
    this.dist = grid.distance(pos.x,pos.z,player.pos.x,player.pos.z);
    this.los = this.dist<40 && grid.lineOfSight(pos.x,pos.z,player.pos.x,player.pos.z);
    const nearX = player.pos.x + grid.deltaX(pos.x-player.pos.x);
    const nearZ = player.pos.z + grid.deltaZ(pos.z-player.pos.z);
    this.mesh.position.set(nearX,0,nearZ);
    this.mesh.rotation.y = this.yaw;
    this.jointTime = time;
    swimPose(this,camera,time,this.rise);
    if (this.swim && (events.includes('surface') || events.includes('wakeTrail') || events.includes('climb'))) {
      level.ripple(nearX,nearZ,1.72,.84);
    }
    if (track && !dive && !this.dip && (inWater || !this.swim) && this.reaction<=0 && !this.climbT && this.los && this.dist<.83 &&
        !level.hitsCollider((nearX+player.pos.x)/2,(nearZ+player.pos.z)/2,.07)) events.push('caught');
    return events;
  }

  lunge(dt, camera) {
    const p = this.mesh.position;
    const dx = camera.position.x-p.x, dz = camera.position.z-p.z;
    const d = Math.hypot(dx,dz);
    this.mesh.rotation.y = Math.atan2(dx,dz);
    if (d>.64) p.addScaledVector(headAt.set(dx,0,dz),Math.min(1,dt*8));
    this.head.getWorldPosition(headAt);
    return headAt;
  }

  seize(camera,t,variant) {
    const grab = smoothstep(t,0,.38);
    const pull = smoothstep(t,.49,.95);
    this.brace = 0;
    this.rise = Math.max(this.rise,grab);
    this.height = Math.min(0,camera.position.y-1.06) - pull*.13;
    swimPose(this,camera,this.jointTime+t,this.rise,grab*(1-.65*pull),variant);
  }
}
