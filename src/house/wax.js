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
const projection = new T.Vector3(), offset = new T.Vector3();
const cone = Math.cos(0.42);
const distance = (a, b) => Math.hypot(D(a, b), floorAt(a) - floorAt(b));

// A servant never pushes a frozen figure. Fall in behind the one in front
// in narrow passages, or slip past its shoulder if the path is wide enough.
function advance(figure, figures, heading, map) {
  const a = figure.pos;
  const speed = (a.f >= 2 ? 3.9 : figure.pace) / 60;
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
    if (other.observed && figure.wait >= 8 && a.f < 2 && a.f === other.pos.f && d < 1.04) {
      const goal=figure.path[0];
      if (!goal || a.f!==goal.f || D(a,goal)<d+.55) continue;
      for (const sign of [1,-1]) {
        const lane=pt(other.pos.x+z*sign*1.03, other.pos.z-x*sign*1.03,a.f);
        if (!map.clear(a,lane,.32)||!map.clear(lane,goal,.32))continue;
        dx+=z*sign*speed*.64;
        dz-=x*sign*speed*.64;
        break;
      }
    }
  }
  const q = pt(a.x + dx, a.z + dz, a.f);
  map.resolve(q, 0.285);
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
  for (const arm of f.rigPose.arms) {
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

// Remember only a sensed position. Reaching it without new evidence
// leaves the servant waiting there until another sighting or footfall.
function sense(figure, map, target, range) {
  if (distance(figure.pos, target) > range) return false;
  const q = pt(target.x, target.z, target.f);
  const path = map.nav.path(figure.pos, q);
  if (!path.length) return false;
  let last = figure.pos, cost = 0;
  for (const node of path) {
    cost += distance(last, node);
    if (cost > range) return false;
    last = node;
  }
  figure.path = path;
  return true;
}

export class WaxHunt {
  constructor(map, root, event = () => {}, shadowMap) {
    this.map = map;
    this.event = event;
    this.now = 0;
    this.awake = false;
    this.forward = new T.Vector3();
    this.beam = new T.Vector3();
    this.models = root && waxModels(root,house.fog.far,shadowMap);
    this.figures = cast.map(([x, z, f, yaw, role], i) => {
      const figure = {
        id: 'W'+String(i+1).padStart(2,'0'),
        pos: pt(x, z, f), yaw, role, active: false, observed: false, path: [],
        pose: 0, stride: 0, reach: 0, wait: 0, next: i % 8, dist: Infinity, pace: 4.65 + (i % 3) * 0.1,
      };
      if (this.models) figure.draw = this.models(figure);
      else redraw(figure);
      return figure;
    });
  }
  awaken() {
    if (this.awake) return;
    this.awake = true;
    const door = this.map.doors.secret.approach;
    const byDistance = [...this.figures].sort((a, b) => distance(a.pos, door) - distance(b.pos, door));
    for (const [i, figure] of byDistance.entries()) {
      figure.active = true;
      figure.click = i < 4 ? 1 + i * 12 : -1;
      sense(figure, this.map, door, 12);
    }
  }
  update(player, camera, noise) {
    if (!this.awake) return;
    this.now++;
    camera.getWorldDirection(this.forward);
    const flashlight = player.flashOn && player.flashlight.intensity > 0;
    const light = flashlight && (player.flashlight.beam?.getWorldPosition(this.beam) || camera.position);
    for (const figure of this.figures) {
      figure.dist = distance(figure.pos,player.pos);
      figure.observedBy = null;
      figure.observed = figure.dist < 23 && observed(this.map,figure,camera,this.forward,light);
    }
    for (const figure of this.figures) {
      if (this.now === figure.click) this.event('관절', figure.pos);
      const a = figure.pos, p = player.pos, m = this.map;
      const d = figure.dist;
      if (figure.observed) {
        figure.reach = 0;
        continue;
      }
      let seen = false;
      if (d < 13 && this.now >= figure.next) {
        figure.next = this.now + 9;
        if (m.ray(waxPoint(figure,figure.rigPose.head,probe), along(p, 1.45 - player.crouch * 0.6), true))
          seen = sense(figure, m, p, 15);
      }
      if (!seen && noise > 0.24) sense(figure, m, p, noise > 0.6 ? 10 : 5);
      while (figure.path.length && D(a, figure.path[0]) < 0.12) figure.path.shift();
      const node = figure.path[0];
      const close = d < 0.85 && this.now > 32 && m.ray(along(a,1.29),along(p,1.16));
      if (rising(figure) && (node || figure.motion?.rise > 0 || close)) {
        stepWax(figure,0);
        redraw(figure);
        continue;
      }
      figure.reach = close ? figure.reach + 1 : 0;
      const oldYaw = figure.yaw;
      let moved = 0;
      const goal = close ? p : node;
      // Once the arm is extended the heels take the load. A servant
      // cannot spin around a sidestep or skate forward during contact.
      if (goal && figure.reach <= 10) {
        const heading = Math.atan2(goal.x - a.x, goal.z - a.z);
        figure.yaw += clamp(turn(figure.yaw, heading), -0.28, 0.28);
        if (node && d >= 0.65) moved = advance(figure, this.figures, heading, m);
      }
      figure.wait = node && !close && moved<.01 ? figure.wait+1 : 0;
      const stride = figure.stride;
      figure.stride += moved;
      const step = Math.floor(figure.stride / 1.31);
      const foot = moved && (!stride || step !== Math.floor(stride / 1.31));
      if (foot) figure.pose = 1 + step % 2;
      const delta = figure.yaw - oldYaw;
      if ((figure.motion || moved || delta || close) && stepWax(figure,moved,delta)) redraw(figure);
      if (figure.reach === 1) this.event('마찰', a);
      else if (foot) this.event(step % 2 ? '끌림' : '마찰', a);
      if (figure.reach >= 21) {
        if (!touches(m,figure,p)) { figure.reach = 0; continue; }
        this.event('밀랍', a);
        return figure;
      }
    }
  }
}
