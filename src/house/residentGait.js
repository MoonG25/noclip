import { clamp, floorAt, stairT, mix } from './map.js';
import { stairs, elevation, Y } from './levels.js';
import { attacks } from './combat.js';

const step = .99;
const ease = t => (t=clamp(t), t*t*(3-2*t));

// Centre the pressure point on a real tread. On the spiral the two feet
// have different radii, so snapping along Z alone would miss the wedge.
export function landing(e, q=e.pos, side=Math.floor(e.stride/step)%2 ? -1 : 1) {
  const f=q.f, flight=stairs[f-2];
  const c=Math.cos(e.yaw), s=Math.sin(e.yaw);
  const offset=.118*side, advance=flight ? .205 : .405-.028*side;
  let x=q.x+c*offset+s*advance, z=q.z-s*offset+c*advance;
  if(!flight)return {side,x,z,y:floorAt(q),f};
  const {lo,hi,spiral}=flight;
  const tread=stairT({x,z:spiral?Math.min(lo,z):z},flight)*24;
  const j=clamp(Math.floor(tread),0,23);
  if(spiral){
    const a=(j+.5)*Math.PI/24,r=Math.hypot(x-flight.x,z-lo);
    x=flight.x-Math.cos(a)*r-.045*s;
    z=lo-Math.sin(a)*r-.045*c;
  }else z=mix(lo,hi,(j+.5)/24)-.045*c;
  return {side,x,z,y:elevation(flight.from)+Y*(j+1)/24-.008,f};
}

// Integrate no game state here. Each foot keeps the last plant in world
// space until toe-off. The renderer can sample it repeatedly in one tick.
export function stance(e, o, base, run, load, end) {
  const p=e.pos, c=Math.cos(e.yaw), s=Math.sin(e.yaw), side=o.s;
  const stride=e.stride/step, cycle=Math.floor((stride-(side===-1?1:0))/2);
  const u=stride-(2*cycle+(side===-1?1:0));
  const flight=stairs[p.f-2];
  const foot=o.foot;
  if (o.cycle!==cycle || !o.plant) {
    // A new plant is also an audible footfall. Even during the first
    // accelerating steps after a miss, keep it anchored until toe-off.
    o.pinned = o.plant!==undefined || (run>0 && u<.25);
    o.cycle=cycle;
    o.plant=landing(e,p,side);
    o.yaw=e.yaw;
  }
  const dx=o.plant.x-p.x,dz=o.plant.z-p.z;
  const anchorX=c*dx-s*dz,anchorZ=s*dx+c*dz;
  const strideSpeed=e.speed>0?run:0;
  const release=flight ? .47 : mix(.93,.72,strideSpeed);
  const swing=clamp((u-release)/(2-release));
  const lift=Math.sin(Math.PI*swing);
  const point=landing(e,p,side), tx=point.x-p.x,tz=point.z-p.z;
  // Lift first. The foot travels behind the hip before it starts to overtake.
  const toeOff=ease(swing*2.55);
  const sweep=ease((swing-.16)/.84);
  const stanceX=side*.118;
  const left=mix(anchorX,stanceX,toeOff);
  const back=mix(anchorZ,flight ? -.165 : -.388,toeOff);
  const px=mix(left,c*tx-s*tz,sweep);
  const pz=mix(back,s*tx+c*tz,sweep);
  const drop=mix(o.plant.y-base,flight ? .07 : 0,toeOff);
  const next=mix(drop,point.y-base,sweep);
  const pitch=flight ? .11*(1-ease(u/.16))+.35*lift : .47*lift*(1-swing);
  const raise=(flight ? .248 : .12+.135*strideSpeed)*lift;
  if(run===0||u>=release)o.pinned=false;
  const weight=o.pinned ? 1 : clamp(run*3.3);
  foot.position.set(
    mix(side*.132,clamp(px*side,.045,.313)*side,weight),
    (next+raise+.193*Math.sin(pitch))*weight,
    mix(-.083*side+.13*side*load+.23*end*(side===1),clamp(pz,-.55,.55),weight),
  );
  const heading=o.yaw-e.yaw;
  foot.rotation.set(weight*pitch,
    clamp(Math.atan2(Math.sin(heading),Math.cos(heading)),-.6,.6)*(1-toeOff)*weight+
      side*.092*(1-weight),0,'YXZ');
  if(load>0){
    const kind=e.attackKind??'lunge', spec=attacks[kind];
    const age=e.contactAge??e.age;
    // Set a wide base, plant the rear foot on the inhale and break
    // contact only once forward motion starts. A hook pivots on one toe.
    if(kind==='lunge'){
      const brace=load*(1-ease((age-spec.drive+3)/3));
      foot.position.z=mix(foot.position.z,side>0?-.31:.176,brace);
    }else if(kind==='sweep'){
      const twist=load*(1-1.4*ease((age-spec.lock)/(spec.last-spec.lock)));
      foot.rotation.y+=e.attackSide*twist*(side===e.attackSide?.68:.29);
      foot.position.x+=side*.081*load;
    }else{
      foot.position.x+=side*.052*load;
      foot.rotation.x+=.105*load;
      foot.position.y+=.02*load;
    }
  }
}
