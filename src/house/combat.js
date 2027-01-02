import { PLAYER_RADIUS } from '../player/player.js';
import { pt, floorAt, clamp, mix } from './map.js';

// All clocks run at 60 Hz. The yaw limit is the maximum initial correction.
// Even before commitment the cue cannot swivel to follow an evasive move.
export const attacks = {
  lunge: { min: .58, max: 2.29, yaw: .32, lock: 32, first: 48, last: 62,
    drive: 52, step: .213, height: 1.21, recover: 54, cooldown: 68, cancel: 42 },
  sweep: { min: .58, max: 1.21, yaw: .73, lock: 28, first: 39, last: 53,
    drive: 39, step: 0, height: 1.09, recover: 46, cooldown: 62, cancel: 38 },
  high: { min: .58, max: 1.19, yaw: .31, lock: 30, first: 40, last: 49,
    drive: 40, step: 0, height: 1.57, recover: 51, cooldown: 64, cancel: 42 },
};
const palmRadius=.069;
const radius=PLAYER_RADIUS+palmRadius;
const top=crouch=>1.62-.6*crouch+.16+palmRadius; // camera, crown and palm
const repeatDelay=240;
const ease = t => (t=clamp(t), t*t*(3-2*t));
const sides = [-1,1];
const project = (p,yaw,len) => pt(p.x+len*Math.sin(yaw),p.z+len*Math.cos(yaw),p.f);

// Palm centre, in local metres. Sweep uses only the shoulder on the
// observed side, the idle hand stays against the ribcage.
export function strikePoint(age, s, kind='lunge', side=0, out={}) {
  const spec=attacks[kind], {first,last,height}=spec;
  const wind=ease(age/14), release=ease((age-spec.lock)/(first-spec.lock));
  const u=clamp((age-first)/(last-first));
  if(kind==='sweep'){
    const angle=mix(1.14,-.2,u);
    const lead=s===side ? release : 0;
    out.x=s*mix(.317+.209*wind,.263+.716*Math.sin(angle),lead);
    out.y=mix(.754+.497*wind,height,lead);
    out.z=mix(.156+(s===side?-.42:.16)*wind,.147+.716*Math.cos(angle),lead);
  } else if(kind==='high'){
    out.x=s*mix(.317+.268*wind,.585-.49*ease(u),release);
    out.y=mix(.754+1.249*wind,height,release);
    out.z=mix(.156+.218*wind,.807+.045*ease(u),release);
  } else {
    // Bring each wrist 5 mm inward. Sweeping the gap between samples then
    // preserves the original exhausted sidestep boundary (tick 35).
    out.x=s*mix(.317-.117*wind,.199,release);
    out.y=mix(.754+.452*wind,height,release);
    out.z=mix(.156+.119*wind,.51+.493*clamp((age-first)/5),release);
  }
  return out;
}

// Shared with the renderer. At contact the torso is pitched about local X
// and has no roll or twist. That makes the shoulder ray exact, even when
// multiple physics samples go by without drawing a frame.
export function strikeBody(age, kind='lunge', side=0, out={}) {
  const {lock,first}=attacks[kind];
  const wind=ease(age/14), release=ease((age-lock)/(first-lock));
  const high=kind==='high', sweep=kind==='sweep';
  out.y=mix(1.018,high?1.065:.936,wind)-(high?.052:.035)*release;
  out.z=.018-.048*wind+.1*release;
  out.pitch=mix(.058,high?-.162:.196,wind)+(high?.28:.217)*release;
  out.twist=sweep ? side*.63*wind*(1-release) : 0;
  out.reach=release;
  return out;
}

function clearArc(e,side) {
  const a=e.pos, m=e.map;
  // Sample both the shoulder clearance and the outside of the fan.
  let from=project(a,e.yaw+side*Math.PI/2,.263);
  const {first,last,lock}=attacks.sweep;
  for(let j=-1;j<=4;j++){
    const v=strikePoint(j<0?lock:mix(first,last,j/4),side,'sweep',side);
    const q=project(project(a,e.yaw,v.z),e.yaw+Math.PI/2,v.x);
    if(!m.clear(from,q,.09) || !m.clear(a,q,.09))return false;
    from=q;
  }
  return true;
}

export function tryAttack(e, seen, crouch) {
  if(!e.los || !seen || e.glass || e.cool>0 || seen.f!==e.pos.f || seen.f>=2)return false;
  const a=e.pos, d=e.dist;
  if(d>attacks.lunge.max || d<attacks.lunge.min || !e.map.clear(a,seen,.035))return false;
  const angle=Math.atan2(seen.x-a.x,seen.z-a.z), delta=angle-e.yaw;
  const offset=Math.atan2(Math.sin(delta),Math.cos(delta));
  const lateral=(e.motionX||0)*Math.cos(angle)-(e.motionZ||0)*Math.sin(angle);
  const forward=(e.motionX||0)*Math.sin(angle)+(e.motionZ||0)*Math.cos(angle);
  const side=Math.sign(lateral), width=Math.PI/2;
  const allowed=kind=>{
    const spec=attacks[kind];
    return d>=spec.min && d<=spec.max && Math.abs(offset)<=spec.yaw &&
      (kind!==e.attackKind || e.now-e.startedAttack>repeatDelay);
  };
  const escape=sign=>e.map.clear(seen,project(seen,angle+sign*width,.72),PLAYER_RADIUS);
  let kind;
  if(Math.abs(lateral)>.009 && offset*side>-.14 && allowed('sweep') &&
      escape(-side) && clearArc(e,side))kind='sweep';
  else if(crouch<.3 && allowed('high'))kind='high';
  else if(allowed('lunge') && (d<=attacks.high.max || Math.abs(lateral)<.009 && forward>=-.009) &&
      (escape(-1)||escape(1)) && e.map.clear(a,project(a,angle,d),.286))kind='lunge';
  if(!kind)return false;
  e.attackKind=kind;
  e.startedAttack=e.now;
  e.attackSide=kind==='sweep'?side:0;
  e.contactSide=e.contactAge=undefined;
  if(kind!=='sweep')e.yaw=angle;
  e.speed=e.look=0;
  e.path.length=0;
  e.replan=0;
  e.go('덮침');
  return true;
}

// Clip the *relative* palm segment to the moving player's cylinder. The
// upper plane drops with the actual crouch blend, not a key press.
function overlap(ax,az,bx,bz,topA,topB) {
  if(topA<0 && topB<0)return -1;
  const lo=topA<0 ? topA/(topA-topB) : 0;
  const hi=topB<0 ? topA/(topA-topB) : 1;
  const vx=bx-ax,vz=bz-az;
  const t=clamp(-(ax*vx+az*vz)/(vx*vx+vz*vz||1),lo,hi);
  return (ax+t*vx)**2+(az+t*vz)**2 <= radius*radius ? t : -1;
}

const body={}, local={}, shoulder={}, before={}, hand={}, hit={}, target={};
function world(out,a,c,s,x,y,z){
  out.x=a.x+c*x+s*z;
  out.z=a.z-s*x+c*z;
  out.y=floorAt(a)+y;
}
function contact(e,p,crouch,travel) {
  const {age,attackKind:kind,attackSide:side,map,pos:a}=e;
  if(!e.los || e.glass || p.f!==a.f || !map.clear(a,p,.023))return;
  const prev=e.bodySample ?? p, c=Math.cos(e.yaw), s=Math.sin(e.yaw);
  strikeBody(age,kind,side,body);
  const shoulderY=body.y+.606*Math.cos(body.pitch)-.006*Math.sin(body.pitch);
  const shoulderZ=body.z+.606*Math.sin(body.pitch)+.006*Math.cos(body.pitch);
  for(const dir of sides){
    if(side && dir!==side)continue;
    strikePoint(age-1,dir,kind,side,local);
    world(before,a,c,s,local.x,local.y,local.z-travel);
    const y0=local.y;
    strikePoint(age,dir,kind,side,local);
    world(hand,a,c,s,local.x,local.y,local.z);
    const t=overlap(before.x-prev.x,before.z-prev.z,hand.x-p.x,hand.z-p.z,
      top(prev.crouch??crouch)-y0,top(crouch)-local.y);
    if(t<0)continue;
    world(shoulder,a,c,s,dir*.263,shoulderY,shoulderZ);
    hit.x=mix(before.x,hand.x,t);
    hit.y=mix(before.y,hand.y,t);
    hit.z=mix(before.z,hand.z,t);
    target.x=mix(prev.x,p.x,t);
    target.y=hit.y;
    target.z=mix(prev.z,p.z,t);
    if(map.ray(shoulder,hand) && map.ray(shoulder,hit) && map.ray(before,hand) &&
        map.ray(hit,target))return dir;
  }
}

export function advanceAttack(e,p,crouch=0) {
  const spec=attacks[e.attackKind??'lunge'];
  const {age,pos:a}=e;
  if(e.state==='헛손질'){
    if(age>=spec.recover)e.resume();
    return false;
  }
  e.look=0;
  if(age<=spec.lock && (!e.los || e.glass)){
    e.cool=spec.cancel;
    e.event('취소',a);
    e.resume();
    return false;
  }
  if(age===spec.lock)e.event('확정',a);
  if(age>spec.last){
    e.bodySample=null;
    e.speed=0;
    e.cool=spec.cooldown;
    e.go('헛손질');
    return false;
  }
  if(age<spec.first-1)return false;
  let travel=0;
  if(age>=spec.drive && spec.step){
    const q=project(a,e.yaw,spec.step);
    if(e.map.clear(a,q,.286)){
      a.x=q.x;
      a.z=q.z;
      travel=spec.step;
      e.speed=travel*60;
      e.advanceStride(travel);
    }
  }
  const handSide=age>=spec.first && contact(e,p,crouch,travel);
  if(handSide){
    e.contactSide=handSide;
    e.contactAge=age;
    e.bodySample=null;
    e.go('포획');
    return true;
  }
  if(e.los && !e.glass && p.f===a.f){
    const prev=e.bodySample??={};
    prev.x=p.x;
    prev.z=p.z;
    prev.crouch=crouch;
  }else e.bodySample=null;
  return false;
}
