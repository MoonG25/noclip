import * as T from 'three';
import { pt, D, floorAt, along, clamp } from './map.js';
import { turn } from './hunt.js';
import { waxModels } from './waxModels.js';
import { waxPose, stepWax, rising } from './waxMotion.js';
import { house } from '../data/levels/index.js';

// Coordinates describe standing feet, even for the seated figure.
const cast = [
  [8.18, 25, 0, 1.57, 'chair'],
  [15, 18, 0, -1.76, 'tray'],
  [31.4, 23, 0, -1.96, 'maid'],
  [28.8, 15, 0, 0.7, 'tray'],
  [28.8, 30, 0, 1.84, 'mourner'],
  [34, 36, 0, -0.8, 'maid'],
  [25, 38, 0, -1.25, 'tray'],
  [20, 12.8, 0, 0.26, 'mourner'],
  [11, 23, 1, 2.4, 'maid'],
  [32, 17.6, 1, -0.85, 'mourner'],
  [23, 30, 1, 3.1, 'tray'],
  [7, 35, 1, 2.18, 'maid'],
  [24, 6, -1, -1.38, 'mourner'],
];
// Edges follow the hall partitions and openings. Membership is also
// checked on each waypoint, including any detour around the furniture.
const districts = {
  W01: [0, '대연회장', (x,z) => x < 16.2 && z >= 16 && z <= 33],
  W03: [0, '동쪽 회랑', (x,z) => x >= 27 && z >= 13.5 && z <= 33],
  W07: [0, '정문 홀', (x,z) => z >= 30 && (z < 42 ? x >= 12 && x <= 32 : Math.abs(x-22) < 1.8 && z <= 49.5)],
  W09: [1, '서재', (x,z) => x < 19 && z >= 13 && z <= 32],
  W10: [1, '침실', (x,z) => x >= 27 && z >= 13.5 && z <= 31],
  W13: [-1, '와인 저장고', (x,z) => x >= 14 && x <= 36 && z < 13.9],
};
const owns = (f,p) => p.f === f.district[0] && f.district[2](p.x,p.z);
const projection = new T.Vector3(), offset = new T.Vector3();
const cone = Math.cos(0.42);
const distance = (a, b) => Math.hypot(D(a, b), floorAt(a) - floorAt(b));

// A servant never pushes a frozen figure. Fall in behind the one in front
// in narrow passages, or slip past its shoulder if the path is wide enough.
function advance(figure, figures, heading, map, speed) {
  const a = figure.pos;
  let dx = Math.sin(heading) * speed, dz = Math.cos(heading) * speed;
  for (const other of figures) {
    if (figure === other || D(a, other.pos) > 1.32) continue;
    const d = distance(a, other.pos);
    if (d > 1.32 || d < 1e-4) continue;
    const x = (other.pos.x - a.x) / d, z = (other.pos.z - a.z) / d;
    const closing = dx * x + dz * z;
    if (closing <= 0) continue;
    const brake = closing * clamp((1.32 - d) / 0.42);
    const side = Math.sign(dx * z - dz * x);
    dx -= x * brake;
    dz -= z * brake;
    if (a.f < 2 && a.f===other.pos.f && d < 1.1 && Math.abs(dx * z - dz * x) > 0.005) {
      const shoulder = pt(a.x + z * side * 0.5, a.z - x * side * 0.5, a.f);
      if (map.clear(a, shoulder, 0.3)) {
        dx += z * side * brake * 0.52;
        dz -= x * side * brake * 0.52;
      }
    }
    // A head-on queue has no lateral component. Only the trailing actor
    // may give way. Verify the entire passing lane, not just its entry.
    if (!other.hunting && figure.wait >= 8 && a.f === other.pos.f && d < 1.04) {
      const goal=figure.path[0];
      if (!goal || a.f!==goal.f || D(a,goal)<d+.55) continue;
      for (const sign of [1,-1]) {
        const lane=pt(other.pos.x+z*sign*1.03, other.pos.z-x*sign*1.03,a.f);
        if (!owns(figure,lane)||!map.clear(a,lane,.32)||!map.clear(lane,goal,.32))continue;
        dx+=z*sign*speed*.64;
        dz-=x*sign*speed*.64;
        break;
      }
    }
  }
  const q = pt(a.x + dx, a.z + dz, a.f);
  map.resolve(q, 0.285);
  if(!owns(figure,q))return 0;
  for (const other of figures) {
    if (other === figure || D(q, other.pos) > 0.82) continue;
    const d = distance(q, other.pos);
    if (d < 0.82 && d < distance(a, other.pos)) return 0;
  }
  const moved = D(a, q);
  if (moved < 0.001) return 0;
  Object.assign(a, q);
  return moved;
}

// The articulated pose is the single source for visibility, even when no
// mesh was built (replays) or the renderer picked the reduced-detail body.
const probe = new T.Vector3(), target = new T.Vector3();
const shoulder = new T.Vector3(), palm = new T.Vector3();

export function waxPoint(f, local, out = new T.Vector3()) {
  const c = Math.cos(f.yaw), s = Math.sin(f.yaw);
  return out.set(f.pos.x + c*local.x + s*local.z, floorAt(f.pos) + local.y,
    f.pos.z - s*local.x + c*local.z);
}

function illuminated(m, camera, forward, lampOrigin, sample, figure) {
  offset.subVectors(sample, camera.position);
  const d = offset.length();
  if (d > 22 || d < camera.near || forward.dot(offset) <= 0) return false;
  projection.copy(sample).project(camera);
  if (Math.abs(projection.x) > 1 || Math.abs(projection.y) > 1 || Math.abs(projection.z) > 1) return false;
  if (!m.ray(camera.position, sample, true)) return false;
  if (lampOrigin && forward.dot(offset) > d * cone && m.ray(lampOrigin, sample, true)) return true;
  if (d <= 16) for (const lamp of m.lamps || []) {
    if (offset.subVectors(sample, lamp).lengthSq() <= lamp.r * lamp.r && m.ray(lamp, sample, true)) {
      // Pass the winning fixture to the renderer without another ray test.
      figure.observedBy=lamp;
      return true;
    }
  }
  return false;
}

function observed(m, figure, camera, forward, lampOrigin) {
  const pose = figure.rigPose;
  waxPoint(figure, pose.head, target);
  if (illuminated(m,camera,forward,lampOrigin,target,figure)) return true;
  waxPoint(figure, pose.chest, probe);
  if (illuminated(m,camera,forward,lampOrigin,probe,figure)) return true;
  // Lower sternum and both temples. Seeing only a sleeve, tray or hand
  // never counts. Each sample needs *both* a clear view and its own light.
  probe.lerp(waxPoint(figure,pose.hip,projection),.47);
  if (illuminated(m,camera,forward,lampOrigin,probe,figure)) return true;
  for (const side of [-1,1]) {
    probe.set(.078 * side,.051,.022).applyEuler(pose.headRot).add(pose.head);
    waxPoint(figure,probe,probe);
    if (illuminated(m,camera,forward,lampOrigin,probe,figure)) return true;
  }
  return false;
}

// Never extend a wrist through a solid. The attack clock can be interrupted
// on its last tick. A blind obstruction requires another full wind-up.
function touches(m,f,p) {
  const body=along(p,1.16);
  for (const [index,arm] of f.rigPose.arms.entries()) {
    if(!index && (f.id==='W03'||f.id==='W07'||f.id==='W09')) continue;
    waxPoint(f,arm.shoulder,shoulder);
    waxPoint(f,arm.wrist,palm);
    if (D(p,palm) <= .49 && m.ray(shoulder,palm) && m.ray(palm,body)) return true;
  }
  return false;
}

function redraw(f) {
  if (f.draw) f.draw();
  else f.rigPose = waxPose(f);
}

const heading = (a,b)=>Math.atan2(b.x-a.x,b.z-a.z);

// A servant must see *now*, even while following a detour around the banquet
// table. The cheap straight-line case never searches the navigation graph.
function canFollow(f,m,p,crouch,now) {
  if(!owns(f,p)||!owns(f,f.pos)||f.dist>13)return false;
  const a=f.pos, dir=f.yaw+f.rigPose.headRot.y;
  if(Math.abs(turn(dir,heading(a,p)))>(f.hunting?2.12:1.78))return false;
  waxPoint(f,f.rigPose.head,probe);
  target.set(p.x,floorAt(p)+1.54-.60*crouch,p.z);
  if(!m.ray(probe,target,true)){
    target.y-=.38;
    if(!m.ray(probe,target,true))return false;
  }
  const goal=f.goal;
  if(f.dist<.85||m.clear(a,p,.28)){
    goal.x=p.x;goal.z=p.z;
    f.path.length=1;
    f.path[0]=goal;
    f.plan=0;
    return true;
  }
  if(f.plan>now&&D(p,goal)<.46)return f.path.length>0;
  goal.x=p.x;goal.z=p.z;
  const path=m.nav.path(a,goal);
  f.plan=now+12;
  let last=a, cost=0;
  for(const node of path){
    cost+=D(last,node);
    if(!owns(f,node)||cost>15)return false;
    last=node;
  }
  f.path=path;
  return path.length>0;
}

// One step into the wider lane. Only the matron cuts back across the
// flank, and only after the shoulder turns and the chin catches up.
function sideStep(f,m){
  const a=f.pos,b=f.path[0];
  if(!b||f.dist<1.85||!m.clear(a,b,.3))return;
  const ang=heading(a,b),s=Math.sin(ang),c=Math.cos(ang);
  let width=.61, chosen;
  for(const side of [-1,1]){
    for(let d=.65;d<1.7;d+=.25){
      const q=pt(a.x+c*d*side+s*.33,a.z-s*d*side+c*.33,a.f);
      if(!owns(f,q)||!m.clear(a,q,.33)||!m.clear(q,b,.33))break;
      if(d>width){width=d;chosen=side;}
    }
  }
  if(!chosen)return;
  return pt(a.x+c*.55*chosen+s*.33,a.z-s*.55*chosen+c*.33,a.f);
}

export class WaxHunt {
  constructor(map, root, event = () => {}, shadowMap) {
    this.map = map;
    this.event = event;
    this.now = 0;
    this.awake = false;
    this.release = 0;
    this.forward = new T.Vector3();
    this.beam = new T.Vector3();
    this.models = root && waxModels(root,house.fog.far,shadowMap);
    this.figures = cast.map(([x, z, f, yaw, role], i) => {
      const id='W'+String(i+1).padStart(2,'0'), district=districts[id];
      const figure = {
        id, eligible:!!district, district, area:district?.[1],
        goal:pt(x,z,f),run:0,listen:0,listenUntil:0,hunting:false,
        pos: pt(x, z, f), yaw, role, active: false, observed: false, path: [],
        pose: 0, stride: 0, reach: 0, wait: 0, dist: Infinity, pace: 4.65 + (i % 3) * 0.1,
      };
      if (this.models) figure.draw = this.models(figure);
      else redraw(figure);
      return figure;
    });
    this.roster=this.figures.filter(f=>f.eligible);
  }
  // A player slides past a fixed shoulder, never moving the display or
  // turning a doorway into a wall. Stair IDs do not count as floors.
  separate(p,r){
    if(p.f>=2)return;
    for(const f of this.figures){
      const a=f.pos;
      if(a.f!==p.f||Math.abs(a.x-p.x)>.7||Math.abs(a.z-p.z)>.7)continue;
      const min=r+.22, d=D(a,p);
      if(d>=min)continue;
      p.x=a.x+(d?(p.x-a.x)/d:1)*min;
      p.z=a.z+(d?(p.z-a.z)/d:0)*min;
      this.map.resolve(p,r);
    }
  }
  awaken() {
    if (this.awake) return;
    this.awake = true;
    for(const f of this.roster)f.active=true;
    this.alert(this.map.doors.secret.approach);
  }
  // No path or attack follows an unconfirmed sound. Only the neck turns.
  alert(point, strength=1, hinge=true){
    if(!this.awake||strength<=.24)return;
    const range=hinge?9:strength>.6?7:4;
    for(const f of this.roster){
      if(!owns(f,point)||this.now<f.listenUntil)continue;
      const d=D(f.pos,point);
      if(d>range)continue;
      waxPoint(f,f.rigPose.head,probe);
      target.set(point.x,floorAt(point)+(hinge?1.25:.1),point.z);
      if(!this.map.ray(probe,target)&&d>range*.31)continue;
      f.listenAngle=clamp(turn(f.yaw,heading(f.pos,point)),-.92,.92);
      f.listenUntil=this.now+42;
      break;
    }
  }
  update(player, camera, noise) {
    if (!this.awake) return;
    this.now++;
    const p=player.pos, m=this.map;
    if(noise>.24)this.alert(p,noise,false);
    camera.getWorldDirection(this.forward);
    const flashlight = player.flashOn && player.flashlight.intensity > 0;
    const light = flashlight && (player.flashlight.beam?.getWorldPosition(this.beam) || camera.position);
    const incumbent=this.lead;
    let next;
    for (const f of this.roster) {
      f.dist = distance(f.pos,p);
      f.observedBy = null;
      f.observed = f.dist < 23 && observed(m,f,camera,this.forward,light);
      if(!f.observed&&(!next||incumbent===f)&&canFollow(f,m,p,player.crouch,this.now))next=f;
    }
    if(incumbent && incumbent!==next && !incumbent.observed)this.release=this.now+12;
    this.lead=next;
    for (const f of this.roster) {
      if(f!==next){
        f.reach=f.path.length=f.run=f.wait=f.plan=0;
        f.hunting=f.flank=false;
        f.lane=null;
        if(f.observed)continue;
        const listen=this.now<f.listenUntil?f.listenAngle:0;
        const delta=clamp(listen-f.listen,-.067,.067);
        f.listen+=delta;
        if(delta&&!f.clicked){this.event('관절',f.pos);f.clicked=true;}
        if((f.motion&&stepWax(f,0))||delta)redraw(f);
        continue;
      }
      f.hunting=true;
      f.listenUntil=f.listen=0;
      f.run++;
      if(!f.clicked){this.event('관절',f.pos);f.clicked=true;}
      if(rising(f)){
        stepWax(f,0);
        redraw(f);
        continue;
      }
      const a=f.pos;
      while(f.path.length>1&&D(a,f.path[0])<.12)f.path.shift();
      const node=f.path[0];
      if(f.run===1&&(f.id==='W07'||f.id==='W10'))f.lane=sideStep(f,m);
      if(f.lane&&(D(a,f.lane)<.1||f.run>23||!m.clear(a,f.lane,.3)))f.lane=null;
      const close=f.dist<.85&&this.now>=this.release&&m.ray(along(a,1.29),along(p,1.16));
      f.reach=close?f.reach+1:0;
      const oldYaw=f.yaw;
      let moved=0;
      // Plant both heels on tick 11. A sidestep can now evade the hand.
      if(f.reach<=10){
        const matron=f.id==='W10', angle=heading(a,p);
        const twist=matron&&f.lane?clamp(turn(angle,heading(a,f.lane)),-.65,.65):0;
        f.yaw+=clamp(turn(f.yaw,angle+twist),-.24,.24);
        if(f.dist>=.65){
          const stride=matron&&f.lane&&f.run<9?0:
            matron&&f.run>=18&&f.run<=25&&f.flank?1.3:
            f.id==='W13'&&f.run<=10?.39:1;
          if(f.lane)f.flank=true;
          moved=advance(f,this.figures,heading(a,f.lane||node),m,stride*f.pace/60);
        }
      }
      f.wait=!close&&moved<.01?f.wait+1:0;
      const stride=f.stride;
      f.stride+=moved;
      const step=Math.floor(f.stride/1.31);
      const foot=moved&&(!stride||step!==Math.floor(stride/1.31));
      if(foot)f.pose=1+step%2;
      if(stepWax(f,moved,f.yaw-oldYaw))redraw(f);
      if(f.reach===1)this.event('마찰',a);
      else if(foot)this.event(step%2||f.id==='W13'?'끌림':'마찰',a);
      if(f.reach>=21){
        if(!touches(m,f,p)){f.reach=0;continue;}
        this.event('밀랍',a);
        return f;
      }
    }
  }
}
