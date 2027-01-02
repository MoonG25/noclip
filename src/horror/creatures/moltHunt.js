import { MathUtils, Vector3 } from 'three';
import { PEEL_SECONDS, RIP_AT } from './smilerGrip.js';
import { clear, contactCheck } from './navigation.js';
import { MoltShortcut, preferDarkBend, roundCorner } from './moltShortcut.js';

const aim = new Vector3();
const arc = a => Math.atan2(Math.sin(a), Math.cos(a));
const { smoothstep, smootherstep, lerp } = MathUtils;

// 두 번째 차단기부터는 소리 미끼나 밝은 칸에 막히지 않고 실제 통로로 접근한다.
export function startHunt(e) {
  e.shortcut = new MoltShortcut();
  e.edgeLitT = e.edgeGrace = 0;
  e.shedReady = e.active = e.mesh.visible = true;
  e.fleeing = e.lurking = false;
  e.reaction = e.pauseT = e.repath = e.speed = 0;
  e.path.length = 0;
  e.bypass = null;
  e.state = 'approach';
}

function frameFace(e, player, camera, comfort) {
  const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z;
  const yaw = camera.rotation.y, pitch = camera.rotation.x;
  const turn = arc(Math.atan2(-dx, -dz) - yaw);
  const lift = Math.atan2(1.92 - camera.position.y, e.dist) - pitch;
  const duration = (.24 + .66 * Math.max(Math.abs(turn) / Math.PI, Math.abs(lift) / 2.6)) * (comfort ? 1.45 : 1);
  // 뒤에서 나타나도 손이 얼굴에 닿기 전에 팬을 마친다.
  e.focus = { elapsed: 0, duration, delay: comfort ? 0 : Math.max(0, duration - .32), yaw, pitch, turn,
    facing: e.yaw, pivot: arc(Math.atan2(-dx, -dz) - e.yaw) };
  e.blinkT = 5;
  e.path.length = 0;
  e.bypass = null;
  e.travel = e.speed = 0;
  // 멀미 완화에서는 화면 밖 전환도 방향 자막과 손 동작으로 알리고 조작을 유지한다.
  e.focus.free = !!comfort;
  player.focused = !comfort;
  if (!comfort) player.vel?.set(0, 0);
}

function reveal(e, dt, player, time, camera, comfort, ev) {
  const f = e.focus;
  f.elapsed += dt;
  e.yaw = f.facing + f.pivot * smootherstep(f.elapsed, 0, .34);
  const last = e.peel;
  e.peel = MathUtils.clamp((f.elapsed - f.delay) / PEEL_SECONDS, 0, 1);
  if (!last && e.peel) ev.push('peel');
  if (last < RIP_AT[0] && e.peel >= RIP_AT[0]) ev.push('rip');
  if (last < RIP_AT[1] && e.peel >= RIP_AT[1]) ev.push('snap');
  e._animate(dt, time, camera, false);

  // 머리의 실제 움직임을 따라간다. ±π 경계에서도 처음 선택한 회전 방향을 유지한다.
  e.head.getWorldPosition(aim).sub(camera.position);
  const pan = smootherstep(f.elapsed, 0, f.duration);
  const endYaw = f.yaw + f.turn;
  if (!f.free) {
    player.yaw = f.yaw + pan * (f.turn + arc(Math.atan2(-aim.x, -aim.z) - endYaw));
    player.pitch = lerp(f.pitch, Math.atan2(aim.y - .035, Math.hypot(aim.x, aim.z)), pan);
    camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
  }
  const envelope = pan * (1 - smootherstep(e.peel, .75, 1));
  const zoom = comfort || f.free ? 1 : 1 + envelope * MathUtils.clamp((e.dist - 1.1) * .65, 0, 1);
  if (camera.zoom !== zoom) {
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
  }
  if (!f.free && player.spill) player.spill.intensity = Math.max(player.spill.intensity, envelope * 2.5 * e.dist ** 1.6);
  if (e.peel < 1) return;

  player.focused = false;
  e.focus = null;
  e.state = 'chase';
  e.reaction = Math.max(e.reaction, comfort ? 1.85 : 1.05);
  ev.push('pursuit');
}

export function hunt(e, dt, { level, player, time, camera, have, comfort }, ev) {
  if (have >= level.goalTotal && !e.tripped) {
    e.shortcut.cancel(e);
    e.tripped = true;
    e.reaction = 2.3;
    e.speed = e.charge = 0;
    ev.push('stall');
  }
  if (!e.focus && !e.peel && e.los && e.dist <= 2.8) frameFace(e, player, camera, comfort);
  if (e.focus) {
    reveal(e, dt, player, time, camera, comfort, ev);
    return;
  }

  const [x, y] = level.cellAt(e.pos.x, e.pos.z);
  const canTurn = e.peel === 1 && e.reaction <= 0 && !e.tripped;
  const turn = canTurn ? e.shortcut.follow(e, level, player.pos, dt) : null;
  const direct = e.los && (e.dist < 6 || (e.peel === 1 && e.dist < 14 && clear(level, e.pos, player.pos, .28)));
  let target = turn ?? e._chaseTarget(dt, level, x, y, player.pos, direct);
  const lit = level.isLit(x, y);
  if (e.peel === 1 && e.reaction <= 0 && !target) {
    preferDarkBend(e, level, x, y);
    // 꺾이는 통로에서는 가장 멀리 열려 있는 지점까지만 경로를 줄인다.
    // 조명 아래를 횡단하는 동안에는 아래의 감속을 그대로 적용한다.
    for (let i = Math.min(3, e.path.length - 1); i > 0; i--) {
      const point = level.center(...e.path[i]);
      if (!clear(level, e.pos, point, .3)) continue;
      e.path.splice(0, i);
      target = point;
      break;
    }
    if (!target && !lit) target = roundCorner(e, level);
  }
  e.charge = e.los && !lit && e.reaction <= 0 ? Math.min(1, e.charge + dt / 1.35) : 0;
  // 코너를 꺾으면 가속을 잃는다. 밝은 곳에서도 계속 쫓아온다.
  const pace = lerp(3.95, e.tripped ? 5.25 : 4.95, Math.max(e.charge, smoothstep(e.dist, 6, 13)));
  const speed = !e.peel ? lerp(4.4, 6.35, smoothstep(e.dist, 3, 10)) : lit ? 3.15 : pace;
  const moving = e._move(dt, level, target, speed, player.pos);
  if (moving) e._footstep(dt, e.peel ? .92 : 1.18, ev);
  if (e.peel === 1 && e.reaction <= 0) contactCheck(e, level, player, ev, true, .86);
  e._animate(dt, time, camera, moving);
}
