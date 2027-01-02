// LEVEL 2 · 역류. 수로를 순찰하다가 마지막 기슭에서만 상륙한다.
import { Vector3, MathUtils } from 'three';
import { Entity, CHASE, WANDER } from './entity.js';
import { buildBackflow, swimPose } from './bodies/backflow.js';
import { angleLerp, approach } from '../core/math.js';
import { DX, DY, OPEN, WALL } from '../world/grid.js';
import { waterFlank } from './waterTrail.js';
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
    this.disturbed = this.wasWet = this.landed = false;
    this.active = this.mesh.visible = true;
    this.leg = this.rest = this.gate = 0;
    this.bank = null;
    this.splash = new Vector3();
    this.lastWet = this.origin = this.heading = -1;
    this.height = WATER_Y;
    this.dryT = 2;
    this.wakeT = this.climbT = this.stroke = this.brace = 0;
    this.goalCell = -1;
    this.route = [];
    this._clearFork();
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

  proximity() {
    return this.chasing ? super.proximity() : 0;
  }

  _center(i) {
    const { grid } = this.level;
    return { x: grid.centerX(i), z: grid.centerZ(i) };
  }

  // 경계에 남은 마지막 물자국으로 방향을 고정한다. 마른 쪽에서 걷는 발은 갱신하지 않는다.
  _rim(cell, from, at) {
    const { grid: g } = this.level;
    const dir = [0,1,2,3].find(d => g.neighbor(from,d) === cell && g.edge(from,d) !== WALL);
    if (dir == null) return null;
    const dx = DX[dir], dz = DY[dir], p = this._center(from);
    const gap = g.S / 2 - .13;
    const width = g.edge(from,dir) === OPEN ? 1.12 : .18;
    const offset = MathUtils.clamp(dz*g.deltaX(at.x-p.x) + dx*g.deltaZ(at.z-p.z), -width, width);
    return { x: p.x + dx*gap + dz*offset, z: p.z + dz*gap + dx*offset, dx, dz };
  }

  // 입수를 건너뛴 경우에도 수로 쪽에서 실제로 닿을 수 있는 턱을 고른다.
  _landing(cell) {
    const { grid: g, layout } = this.level;
    const dist = g.distances(cell, i => !this.wet(i));
    const swim = g.distances(g.cellAt(this.pos.x,this.pos.z), this.wet);
    let best = Infinity, rim;
    for (const i of dist.keys()) {
      if (dist[i] < 0 || i === (layout.exitFace >> 2)) continue;
      for (let d=0; d<4; d++) {
        const n = g.neighbor(i,d);
        if (g.edge(i,d) === WALL || !this.wet(n) || swim[n] < 0) continue;
        const cost = 3*dist[i] + swim[n] + (this.remaining[i] < this.remaining[cell] ? 8 : 0);
        if (cost >= best) continue;
        best = cost;
        rim = this._rim(i, n, this._center(n));
      }
    }
    return rim;
  }

  _patrol() {
    const { grid: g, layout } = this.level;
    // 마른 우회로로 가도 앞 수조가 비지 않게 한다. 같은 수역에서 건널목과
    // 바깥 수로 사이를 오가며, 진행도가 넘어간 수조로는 되돌아가지 않는다.
    const { crossings, channels } = layout;
    if (!crossings) return this._center(layout.entityCell);
    const left = Math.round(this.initial * (1 - this.progress));
    while (this.gate + 1 < crossings.length && left < this.remaining[crossings[this.gate]]) {
      this.gate++;
      this.leg = 1;
    }
    const point = this._center((this.leg ? crossings : channels)[this.gate]);
    if (g.distance(this.pos.x,this.pos.z,point.x,point.z) > .12) return point;
    this.leg ^= 1;
    return this._center((this.leg ? crossings : channels)[this.gate]);
  }

  // 짧은 경로에서도 모서리의 마른 사분면을 스치거나 기둥을 뚫지 않는다.
  _clear(goal, waterOnly) {
    const { level, pos } = this, { grid: g } = level;
    const dx = g.deltaX(goal.x-pos.x), dz = g.deltaZ(goal.z-pos.z);
    const distance = Math.hypot(dx,dz);
    if (distance > 3*g.S || !g.lineOfSight(pos.x,pos.z,goal.x,goal.z)) return false;
    const steps = Math.ceil(distance/.09);
    const point = {};
    let prev = g.cellAt(pos.x,pos.z);
    for (let i=1; i<=steps; i++) {
      point.x = pos.x + dx*i/steps;
      point.z = pos.z + dz*i/steps;
      if (g.wrap) g.wrapPosition(point);
      const cell = g.cellAt(point.x,point.z);
      if (waterOnly && cell !== prev) {
        if (!this.wet(cell)) return false;
        if (g.col(prev)!==g.col(cell) && g.row(prev)!==g.row(cell) &&
            (!this.wet(g.index(g.col(prev),g.row(cell))) || !this.wet(g.index(g.col(cell),g.row(prev))))) return false;
      }
      if (level.hitsCollider(point.x,point.z,RADIUS+.005)) return false;
      prev = cell;
    }
    return true;
  }

  _openWater(goal) { return this._clear(goal, true); }

  _waypoint(goal) {
    const { grid: g } = this.level;
    const from = g.cellAt(this.pos.x,this.pos.z), cell = g.cellAt(goal.x,goal.z);
    if (this._clear(goal, !this.landed)) return goal;
    if (from !== this.origin || cell !== this.goalCell) {
      g.findPath(from,cell,this.landed ? null : this.wet,this.route);
      this._steadyFork(from,cell,g,this.route);
      if (this.heading >= 0 && !this.landed && this.chasing && !this.bank) {
        const flank = waterFlank(this,from,cell,this.heading);
        if (flank) this.route[this.route.length-1] = flank.side;
      }
      this.origin = from;
      this.goalCell = cell;
    }
    const next = this.route.at(-1);
    if (next == null) return this._center(from);
    const p = this._center(next);
    return this._clear(p, !this.landed) ? p : this._center(from);
  }

  _advance(dt, goal, pace, hold = 0) {
    const { level, pos } = this, { grid: g } = level;
    const target = this._waypoint(goal);
    const dx = g.deltaX(target.x-pos.x), dz = g.deltaZ(target.z-pos.z);
    const d = Math.hypot(dx,dz);
    this.speed = approach(this.speed,pace,dt, this.landed ? 4 : 8);
    if (d < .001) return;
    this.yaw = angleLerp(this.yaw,Math.atan2(dx,dz),Math.min(1,dt*(this.chasing ? 21 : 7)));
    const step = Math.min(Math.max(0,d-(target===goal ? hold : 0)),this.speed*dt);
    const point = { x: pos.x+dx*step/d, z: pos.z+dz*step/d };
    if (g.wrap) g.wrapPosition(point);
    if (!this._clear(point,!this.landed)) return;
    pos.set(point.x,0,point.z);
    this.travel += step;
    this.walk += step * (this.swim ? 2.3 : 4.9);
    this.stroke += step;
    if (this.swim && this.speed > 5 && step > 0) level.water?.wake(pos,dx/d,dz/d,step);
    if (this.stroke > (this.swim ? .86 : .73)) {
      this.stroke = 0;
      if (this.chasing) this.events.push(this.swim ? 'wakeTrail' : 'palm');
      if (this.swim) level.ripple(pos.x,pos.z,this.chasing ? 1.6 : .92,.78);
    }
  }

  _climb(dt) {
    const prev = this.climbT;
    this.climbT = Math.max(0, prev-dt);
    this.brace = 1.12-this.climbT;
    for (const at of [.86,.67]) if (prev>at && this.climbT<=at) this.events.push('palm');
    this.ashore = smoothstep(this.brace,.45,1.12);
    const { dx,dz,x,z } = this.bank;
    this.pos.set(x+dx*.52*this.ashore,0,z+dz*.52*this.ashore);
    this.level.grid.wrapPosition(this.pos);
    if (!this.climbT) {
      this.landed = true;
      this.goalCell = -1;
      this.reaction = .32;
    }
  }

  _step(dt, player, cell, wet) {
    const { level, pos, events } = this, { grid: g } = level;
    this.reaction = Math.max(0,this.reaction-dt);
    this.wakeT += dt;
    if (this.climbT) return this._climb(dt);
    if (this.landed) {
      this._advance(dt,player.pos,this.swim ? 10.6 : 4.85);
      this.ashore = approach(this.ashore,this.swim ? 0 : 1,dt,7);
      if (this.brace && (this.brace+=dt)>1.62) this.brace=0;
      return;
    }

    if (wet) {
      if (!this.wasWet) {
        events.push('surface');
        this.disturbed = true;
        // 짧은 왕복은 같은 돌진이다. 새 유예는 충분히 물을 떠난 뒤에만 준다.
        if (this.dryT >= 2) this.reaction = this.phase ? 1.05 : 1.34;
        this.bank = null;
        this.rest = 0;
      }
      this.state = CHASE;
      if (cell !== this.lastWet) {
        this.heading = this.wasWet ? [0,1,2,3].findIndex(d => g.neighbor(this.lastWet,d) === cell) : -1;
      }
      this.lastWet = cell;
      this.splash.copy(player.pos);
      this.dryT = 0;
      this._advance(dt,player.pos,this.phase ? 10.6 : 9.75,Math.min(1.5,this.reaction*6));
    } else {
      this.dryT += dt;
      if (this.wasWet) {
        this.bank = this._rim(cell,this.lastWet,this.splash) ?? this.splash;
        this._clearFork();
        if (this.phase < 2) events.push('lost');
      }
      this.state = this.phase === 2 ? CHASE : WANDER;
      if (this.chasing && this.bank?.dx == null) {
        this.bank = this._landing(cell);
        this.rest = 0;
      }
      if (!this.bank) {
        const point = this._patrol();
        const far = g.distance(pos.x,pos.z,point.x,point.z) > g.S * 1.5;
        this._advance(dt,point,far ? 8.4 : 2.65);
      } else {
        const b = this.bank;
        this._advance(dt,b,this.rest ? 0 : 10.6);
        if (g.distance(pos.x,pos.z,b.x,b.z) < .016) {
          this.rest += dt;
          if (b.dx != null) this.yaw = angleLerp(this.yaw,Math.atan2(b.dx,b.dz),Math.min(1,dt*18));
          if (this.chasing && this.rest >= .28) {
            this.climbT = 1.12;
            this.speed = 0;
            events.push('climb');
          } else if (!this.chasing && this.rest >= .48) {
            this.bank = null;
            this.rest = 0;
            this.leg = 0;
          }
        }
      }
    }
    this.wasWet = wet;
  }

  update(dt, {player,camera,time}) {
    const { level, events, pos } = this, { grid: g } = level;
    events.length = 0;
    const p = player.pos, cell = g.cellAt(p.x,p.z), wet = this.wet(cell);
    this.progress = Math.max(this.progress,1-this.remaining[cell]/this.initial);
    if (this.phase < 2 && this.progress >= .8 && !this.wasWet) {
      this.bank = null;
      this.rest = 0;
    }
    this.phase = this.progress >= .8 ? 2 : this.progress >= .5 ? 1 : 0;
    this.travel = 0;
    const steps = Math.max(1,Math.ceil(dt*100));
    for (let i=0; i<steps; i++) {
      this._step(dt/steps,player,cell,wet);
      this.swim = level.isWaterAt(pos.x,pos.z);
      this.dist = g.distance(pos.x,pos.z,p.x,p.z);
      if (this.chasing && (wet || this.landed) && !this.climbT && !this.reaction &&
          this.dist < .83 && this._clear(p,!this.landed)) {
        events.push('caught');
        break;
      }
    }
    this.los = this.dist < 40 && g.lineOfSight(pos.x,pos.z,p.x,p.z);
    this.height = lerp(WATER_Y + (this.rest ? .17 : .11),0,this.ashore);
    this.rise = Math.max(this.ashore,this.chasing ? .36 : .28);
    const nearX = p.x+g.deltaX(pos.x-p.x), nearZ = p.z+g.deltaZ(pos.z-p.z);
    this.mesh.position.set(nearX,0,nearZ);
    this.mesh.rotation.y = this.yaw;
    this.jointTime = time;
    swimPose(this,camera,time,this.rise);
    if (this.swim && (events.includes('surface') || events.includes('climb'))) {
      level.ripple(pos.x,pos.z,1.72,.84);
    }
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
