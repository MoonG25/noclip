import { Vector3, Euler } from 'three';
import { wardrobe, trays } from './waxWardrobe.js';
import { clamp, floorAt, mix } from './map.js';
import { stairs } from './levels.js';
import { landing } from './residentGait.js';

const v=(...a)=>new Vector3(...a);
const e=(...a)=>new Euler(...a);
const smooth=t=>(t=clamp(t),t*t*(3-2*t));
const ease=(a,b,t)=>smooth((t-a)/(b-a));
const cycle=1.31;

// The chair stays in the hall. Rotate or move W01's root only after both
// hands have released it. No clocks below run on render or while observed.
export const rising=f=>f.id==='W01' && (f.motion?.rise??(f.pose?24:0))<24;

// Advance once after simulation resolved the movement for this tick.
// Visual extension survives an interrupted strike. Attack time does not.
export function stepWax(f,moved,turnDelta=0){
  if(f.observed||f.eligible===false)return false;
  const m=f.motion??={rise:f.id==='W01'?0:24,unfold:0,offset:0,extension:0,drive:0,feet:[]};
  const lifting=rising(f);
  const {extension,offset,unfold,drive}=m;
  if(lifting)m.rise++;
  if(f.id==='W10'&&!m.unfold)m.jawSide=f.flank?(turnDelta>0?-1:1):0;
  const contact=clamp(f.reach/21);
  m.extension+=clamp(contact-m.extension,-.087,.07);
  if(f.hunting===false)m.unfold=Math.max(0,m.unfold-1);
  // Do not charge the arm reach while the wrists are pinned to the chair.
  // At tick 24 they must still be at the sides where the release left them.
  else if(!lifting&&(moved||contact||m.unfold>0||f.hunting))m.unfold=Math.min(17,m.unfold+1);
  const lag=f.id==='W10'?.94:.69;
  m.offset=clamp(m.offset*lag-turnDelta,-.84,.84);
  if(Math.abs(m.offset)<.002)m.offset=0;
  m.drive=clamp(m.drive+(moved?.31:-.13));
  if(!lifting&&!moved&&!turnDelta&&extension===m.extension&&offset===m.offset&&
      unfold===m.unfold&&drive===m.drive)return false;
  if(moved){
    // Anchor the sole in world space. Both tread projection and turn
    // convention are shared with the resident's stair solver.
    for(let i=0;i<2;i++){
      const stamp=Math.floor(f.stride/cycle+i*.5);
      if(m.feet[i]?.stamp!==stamp){
        const side=2*i-1;
        const point=landing(f,f.pos,side);
        if(!stairs[f.pos.f-2]){
          point.x=f.pos.x+.102*side*Math.cos(f.yaw)+.245*Math.sin(f.yaw);
          point.z=f.pos.z-.102*side*Math.sin(f.yaw)+.245*Math.cos(f.yaw);
        }
        m.feet[i]={stamp,point,yaw:f.yaw};
      }
    }
  }
  return true;
}

// Find the bending plane from a pole. Never move an attachment point to
// solve a sleeve: both cuffs have to follow the very same salver.
function hinge(a,b,pole,span){
  const axis=b.clone().sub(a);
  const d=axis.length();
  axis.normalize();
  pole.addScaledVector(axis,-pole.dot(axis)).normalize();
  return a.clone().lerp(b,.5).addScaledVector(pole,.5*Math.sqrt(Math.max(.0004,span*span-d*d)));
}

function leg(f,i,hip,h,seat,drive){
  const s=2*i-1;
  const thigh=hip.clone().add(v(s*.093,0,0));
  const ankle=v(s*.097,.085,mix(-s*.031,-.091,seat));
  const footRot=e(0,.101*s,0,'YXZ');
  const lock=f.motion?.feet[i];
  if(lock&&drive){
    const flight=stairs[f.pos.f-2];
    const t=f.stride/cycle+i*.5-lock.stamp;
    const u=clamp((t-(flight?.25:.34))/(flight?.75:.66));
    const push=Math.sin(Math.PI*u);
    const loose=smooth(u*3.8),sweep=ease(.14,1,u);
    const dragging=f.id==='W13'&&i===0&&!flight;
    const carry=dragging?.003:flight?.218:.105;
    const pitch=(dragging?.024:.29)*push*(1-u);
    const forward=landing(f,f.pos,s);
    const c=Math.cos(f.yaw), sn=Math.sin(f.yaw);
    const x=lock.point.x-f.pos.x,z=lock.point.z-f.pos.z;
    const base=floorAt(f.pos),start=clamp(lock.point.y-base,-.13,.20);
    const step=flight?forward.y-base:0;
    const y=mix(mix(start,flight?.03:0,loose),step,sweep)+carry*push+.184*Math.sin(pitch);
    ankle.x=mix(ankle.x,mix(s*clamp(s*(x*c-z*sn),.046,.208),s*.102,loose),drive);
    ankle.z=mix(ankle.z,mix(mix(clamp(x*sn+z*c,-.31,.31),-.233,loose),
      flight?((forward.x-f.pos.x)*sn+(forward.z-f.pos.z)*c):.245,sweep),drive);
    if(dragging&&lock.stamp===0)ankle.z=mix(.031-.167*ease(0,.42,f.stride),ankle.z,ease(.42,.81,f.stride));
    ankle.y+=y*drive;
    const angle=lock.yaw-f.yaw;
    footRot.y=mix(footRot.y,clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-.42,.42)*(1-loose),drive);
    footRot.x=pitch*drive;
  }
  const skirt=f.role==='maid'||f.id==='W10';
  const knee=hinge(thigh,ankle,v(.065*s,0,1),h*.53-.076);
  if(skirt){
    // Keep the shins under the hanging folds when the heel slides back.
    knee.z=Math.min(knee.z,.084);
    ankle.z=clamp(ankle.z,-.16,.156);
  }
  return {thigh,knee,ankle,footRot};
}

function arm(f,s,hip,chest,prop,propRot,u,step,reach,t){
  const {id}=f,person=wardrobe[id];
  const root=chest.clone().add(v(s*person.shoulder,.021,0));
  const wrist=chest.clone().add(v(s*.239,-.483,.101));
  const handRot=e(1.27,-.24*s,.11*s);
  const bend=v(.4*s,-1,-.58);
  const tray=trays[id];
  if(tray && (id!=='W07'||s===-1)) {
    wrist.set(s*tray.grip,id==='W11'?-.001:-.041,-.048).applyEuler(propRot).add(prop);
    handRot.copy(propRot);
    if(id==='W04'&&s===1)bend.x=1.12;
  } else if(id==='W01'&&t<24){
    const press=ease(0,6,t),release=ease(11,21,t);
    wrist.set(s*mix(.091,.232,press),mix(.703+.024*s,.699,press)+.054*Math.sin(press*Math.PI),
      mix(-.296,-.532,press));
    wrist.lerp(chest.clone().add(v(s*.239,-.483,.101)),release);
    handRot.set(mix(.23,0,press)+1.27*release,-s*1.07*(1-press)-.24*s*release,s*.17*(1-press));
  } else if(id==='W03'&&s===-1) {
    wrist.set(-.171,hip.y-.102,.134);
    handRot.set(1.36,.49,.89);
  } else if(id==='W06') {
    bend.x=s*(.31+u*1.38);
    wrist.set(.037*s,chest.y-.043+u*.034,.249+reach*.232+u*.055);
    handRot.set(-1.29+reach*.94,-s*.074,1.42*s);
  } else if(id==='W08'&&s===-1){
    wrist.set(-.186,chest.y-.417+.27*u,.172+.29*u+.071*reach);
    handRot.set(.95-u*.98,-s*.19,.13);
  } else if(id==='W09'){
    wrist.copy(prop).add(v(s*.157,-.024,.006));
    handRot.set(.03,-s*.97,.15);
    if(s>0){
      // Slide out from under the folded linen before reaching over it.
      const free=ease(0,.6,u);
      wrist.x+=.134*Math.sin(u*Math.PI);
      wrist.lerp(v(.149,chest.y-.089,chest.z+.555),free*ease(.42,1,u));
      handRot.y*=(1-free);
      handRot.x=-.24*free;
    }
  } else if(id==='W12'&&s===1){
    wrist.set(.122,hip.y+.16+u*.406-.123*reach,.224+.28*reach);
    handRot.set(-.16-u*1.2+1.14*reach,-.6,.12);
  } else {
    const high=id==='W05'?s*.131:s*step*.079;
    const out=id==='W07'?.203:id==='W03'?.099:0;
    const target=v(s*mix(person.shoulder+out,.115,reach),chest.y+mix(-.115+high,-.074,reach),
      chest.z+mix(id==='W07'?.318:.444,.552,reach));
    if(id==='W05'){
      wrist.set(s*.062,hip.y+.05,-.190);
      handRot.set(1.04,-s*1.15,.9*s);
    } else if(id==='W10'){
      wrist.set(s*.102,chest.y-.241,.213);
      handRot.set(.61,-s*.98,.77*s);
    }
    wrist.lerp(target,u);
    if(id==='W05')wrist.x+=s*.24*Math.sin(Math.PI*u);
    handRot.x=mix(handRot.x,-.39-.25*step*s+.38*reach,u);
    handRot.y=mix(handRot.y,-s*.12,u);
    handRot.z=mix(handRot.z,s*.26,u);
    // Lift the inviting hand to the near shoulder as it closes.
    if(id==='W03'&&s>0){
      handRot.x-=u*(1-reach)*1.05;
      handRot.y-=u*(1-reach)*.22;
      wrist.y+=.095*reach;
    }
    if(id==='W13')wrist.lerp(v(s*.136,chest.y-.282,chest.z+.479),u);
  }
  // Keep the elbow outside the torso through a fold. Geometry follows
  // the same start/end pivots for both detail levels.
  if(id==='W02'&&s===1)bend.set(.24,-1,.50);
  if(id==='W02'&&s===-1)bend.x-=.67*(1-u);
  if(id==='W11')bend.set(-s*.28,-.83,-1.36);
  if(id==='W04'&&s===-1)bend.set(-.61,-1,.47);
  const elbow=hinge(root,wrist,bend,.588);
  return {shoulder:root,elbow,wrist,handRot};
}

// A pure sample of the current 60 Hz state. The exact same pose supplies
// the glass eyes, sternum and shoulder targets used by visibility tests.
export function waxPose(f) {
  const {id,motion:m}=f;
  const {h,tilt}=wardrobe[id];
  const t=m?.rise??(rising(f)?0:24);
  const release=m?.unfold??(f.pose?17:0);
  const reach=ease(.04,1,m?.extension??0);
  const drive=m?.drive??0;
  const wave=(f.stride||0)/cycle*Math.PI*2;
  const step=m?Math.cos(wave)*drive:f.pose===1?1:f.pose===2?-1:0;
  const armOpen=ease(3,16,release);
  const seat=1-ease(8,22,t);
  const nod=ease(id==='W13'?9:5,17,release);
  const bow=ease(2,10,t)*(1-ease(11,22,t));
  const stoop=id==='W13'?.15:id==='W04'?.084:.018;
  const load=(.033+.031*Math.abs(Math.sin(wave)))*drive;
  const hip=v(step*.021,mix(h*.53,.56,seat)-load-.049*reach,-.54*(1-ease(7,21,t)));
  const lean=stoop*(1-nod*.74)+.105*reach+.052*drive+.157*bow;
  const chest=hip.clone().add(v(.009*step,Math.sqrt((h*.22)**2-lean**2),lean));
  const head=chest.clone().add(v(tilt*.058*nod,h*.25-.179-stoop*.31,.113+.068*seat+.083*bow+.047*reach));
  const neckLock=ease(.26,.77,.5+.5*Math.sin(wave-.68))*2-1;
  const roll=tilt+(id==='W09'?.45:.231)*nod+(id==='W09'?.046:.185)*drive*neckLock;
  const headRot=e(.27+.45*stoop-.2*nod+.21*bow+.29*reach,
    tilt*.7+(m?.offset??0)+.17*step+(f.listen??0),roll);
  if(m?.jawSide){
    // Keep the late chin against the raised shoulder seam until the first
    // sideways step. The pivot is the bottom ring of this particular cast.
    const u=ease(2,8,release)*(1-ease(9,16,release));
    const side=m.jawSide,person=wardrobe[id];
    headRot.z=mix(roll,.28*side,u);
    const chin=v(0,-.068-person.chin,.058).applyEuler(headRot);
    head.lerp(v(side*person.shoulder,.086,.028).add(chest).sub(chin),u);
  }
  const prop=chest.clone().add(v(0,-.095,.355)),propRot=e();
  if(id==='W02'){prop.x=-armOpen*.215;prop.z-=armOpen*.046;propRot.z=1.35*armOpen;}
  if(id==='W04'){prop.x=armOpen*.174;prop.y+=.121*armOpen;prop.z-=armOpen*.067;propRot.z=-1.28*armOpen;}
  if(id==='W07'){prop.x=-.196;prop.z-=.065;}
  if(id==='W09'){prop.y-=.083;prop.z-=.116;prop.x-=.107*armOpen;}
  if(id==='W11'){prop.y+=.12*armOpen;propRot.x=1.43*armOpen;}
  if(trays[id]||id==='W09'){
    prop.x=mix(prop.x,id==='W07'?-.17:0,reach);
    prop.z=mix(prop.z,chest.z+(id==='W09'?.34:.525),reach);
    propRot.z*=1-.67*reach;
    propRot.x*=1-.74*reach;
  }
  const arms=[],legs=[];
  for(let i=0;i<2;i++){
    const s=i*2-1;
    const open=trays[id]||id==='W09'?armOpen:ease(s===1?2:5,s===1?13:17,release);
    arms.push(arm(f,s,hip,chest,prop,propRot,open,step,reach,t));
    legs.push(leg(f,i,hip,h,seat,drive));
  }
  return {hip,chest,head,headRot,arms,legs,prop,propRot};
}
