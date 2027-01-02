import { Vector3 } from 'three';
import { clamp, floorAt } from './map.js';
import { fromPose } from './sound.js';

function ease(t){
  const u=clamp(t);
  return u*u*(3-2*u);
}

// Stay on the player's side of a door or railing. The viewing ray extends
// beyond the lens to leave clearance for the near clipping plane.
export function reachable(map,start,target){
  const delta=target.clone().sub(start), length=delta.length();
  if(length<.001)return target;
  const probe=start.clone();
  let low=0,high=1;
  const free=u=>map.ray(start,probe.copy(start).addScaledVector(delta,u+.08/length));
  if(free(1))return target;
  for(let i=0;i<9;i++){
    const mid=(low+high)/2;
    if(free(mid))low=mid;else high=mid;
  }
  return target.lerpVectors(start,target,low);
}

export function capture(level){
  const {camera,player}=level.game;
  const start=camera.position.clone(), initial=camera.quaternion.clone();
  const killer=level.killer;
  const focus=new Vector3(), destination=new Vector3();
  const floor=floorAt(player.pos), up=new Vector3(0,1,0);
  let hand, grip, brace;
  if(killer){
    // The figure remains locked in its actual contact pose. The slight
    // recoil lets the eye resolve the glass even on point-blank contact.
    const pose=killer.rigPose;
    const front=new Vector3(0,0,1).applyEuler(pose.headRot).applyAxisAngle(up,killer.yaw);
    const right=new Vector3(1,0,0).applyEuler(pose.headRot).applyAxisAngle(up,killer.yaw);
    focus.copy(fromPose(killer,pose.head));
    const eye=start.clone().sub(focus);
    eye.y=0;
    eye.normalize().multiplyScalar(.36).addScaledVector(front,.24);
    destination.copy(focus).add(eye);
    destination.y=Math.max(floor+.48,focus.y-.07);
    destination.sub(start).clampLength(0,.29).add(start);
    reachable(level.map,start,destination);
    const near=eye.dot(right)<0?-1:1;
    focus.addScaledVector(front,.106).addScaledVector(right,near*.023);
    focus.y+=.009;
  }else{
    level.actor.skull.getWorldPosition(focus);
    hand=focus;
    grip=-1;
    if(level.actor.limbs){
      const lead=level.actor.limbs.find(o=>o.s && o.s===level.enemy?.contactSide);
      if(lead){
        grip=lead.s;
        hand=lead.hand.getWorldPosition(new Vector3());
      }else{
        const [a,b]=level.actor.limbs.map(o=>o.hand.getWorldPosition(new Vector3()));
        hand=a.distanceToSquared(start)<b.distanceToSquared(start)?a:b;
        grip=hand===a ? -1 : 1;
      }
      level.sound.press(hand);
    }
    const push=start.clone().sub(focus);
    push.y=0;
    // The camcorder rests between the wrists before it tips. Leave room
    // for both the fingers and the eyelids even when contact was close.
    push.normalize();
    brace=start.clone().addScaledVector(push,.347);
    brace.y-=.135;
    reachable(level.map,start,brace);
    destination.copy(start).addScaledVector(push,.394);
    destination.y=floor+.19;
    reachable(level.map,start,destination);
  }
  const gaze=new Vector3();
  return t=>{
    if(!killer)level.actor.update(Math.max(0,t-.19));
    if(level.game.settings.comfort)return;
    const shake=clamp(level.game.settings.shake??1);
    let turn,roll;
    if(killer){
      const pull=ease((t-.24)/.6);
      const recoil=ease(t/.21)-.54*pull;
      camera.position.lerpVectors(start,destination,recoil);
      gaze.copy(focus);
      // The wrist stays in its last pose. The operator recoils, then
      // settles back toward the nearer eye, without moving the mask.
      gaze.y-=.13*(1-ease((t-.08)/.36));
      turn=ease(t/.27);
      roll=-.054*recoil*shake;
    }else{
      const drop=ease((t-.2)/.56);
      const press=ease(t/.164);
      const settle=drop-.035*shake*Math.sin(Math.PI*ease((t-.76)/.18));
      camera.position.lerpVectors(start,brace,press).lerp(destination,settle);
      // A corner can intrude between individually clear endpoints.
      if(settle>0&&settle<1)reachable(level.map,start,camera.position);
      gaze.copy(focus).lerp(hand,.066*(1-drop));
      gaze.y-=.275+drop*.53;
      turn=ease(t/.168);
      roll=grip*(1.33*settle+.065*press*(1-drop))*shake;
    }
    camera.lookAt(gaze);
    camera.rotateZ(roll);
    camera.quaternion.slerp(initial,1-turn);
    camera.updateMatrixWorld();
  };
}
