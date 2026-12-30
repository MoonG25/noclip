import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { restingDigits } from './sculpt.js';

export const PEEL_SECONDS = 2.35;
export const RIP_AT = [.435, .582];
const {smoothstep: ramp, smootherstep: ease, lerp} = T.MathUtils;
const {sin, cos, PI} = Math;
const V = T.Vector3, Q = T.Quaternion;
const down = new V(0,-1,0);
const hang = new Q().setFromAxisAngle(new V(1,0,0), PI);
const forearm = .56;

// 손목에서 시작해 손등과 마디를 거쳐 살갗을 파고드는 끝까지. 단위는 미터.
// 검지와 엄지가 닫혔을 때 두 끝의 중점이 정확히 피부의 고정점이다.
function fingers(s, closed) {
  const gap = closed ? .006 : .056;
  const bend = closed ? 0 : .048;
  const digits = [
    [[0,0,0],[-.051,.09,.007],[-.084,.157,.032],[-.104,.199+bend,.016],
      [-.103,.199+bend,-.032],[-.094,.18+gap,-.058]],
    [[0,0,0],[-.047,.044,-.022],[-.098,.086,-.034],[-.119,.133-bend,-.051],
      [-.094,.18-gap,-.058]],
  ];
  for (let i=0; i<3; i++) {
    const x = -.023+.026*i;
    const h = .259-i*.036;
    digits.push([[0,0,0],[x,.09,.01],[x-.015,h-.046,.028],
      [x-.028,h+bend,.006],[x-.036,h-.006+bend,-.035],
      [x-.042,h-.037+bend,-.068]]);
  }
  return digits.map(path=>path.map(([x,y,z])=>[x*s,y,z]));
}

// 같은 정점 순서를 사용해 손가락을 펼치고 쥘 때도 마디와 손톱이 이어진다.
function shape(paths, side, resting) {
  const parts = paths.map((path, i)=>{
    const curve = new T.CatmullRomCurve3(path.map(p=>new V(...p)));
    const geo = new T.TubeGeometry(curve,24,1,9,false);
    const pos = geo.attributes.position;
    const color = [];
    for (let j=0; j<=24; j++) {
      const u = j/24, p = curve.getPointAt(u);
      const axis = curve.getTangentAt(u);
      const radial = new V(1,0,0).addScaledVector(axis,-axis.x).normalize();
      const normal = new V().crossVectors(radial,axis);
      const taper = .99-.43*u + .16*cos(PI*6*u);
      const r = (i === 1 ? .018 : .0145) * taper * (1-.91*ramp(u,.89,1));
      for (let k=0; k<=9; k++) {
        const theta = k*2*PI/9;
        const at = p.clone().addScaledVector(radial, r*cos(theta)).addScaledVector(normal,r*sin(theta));
        pos.setXYZ(j*10+k,at.x,at.y,at.z);
        const nail = ramp(u,.83,.93);
        color.push(.65+nail*2.6,.64+nail*2.0,.67+nail*1.55);
      }
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(color,3));
    return geo;
  });
  // 좁은 손목에서 네 갈래 힘줄이 솟는 납작한 손등으로 이어진다.
  const palm = new T.SphereGeometry(1,36,16);
  const p = palm.attributes.position;
  const colors = [];
  for (let j=0; j<p.count; j++) {
    const x=p.getX(j), y=p.getY(j), z=p.getZ(j);
    const ridge = cos(13*x-1.8*y);
    const breadth = resting ? .029 : .043+.015*y;
    const arch = .016 + .003*ridge;
    p.setXYZ(j,x*breadth - (resting ? 0 : side*(.009+.006*y)),
      .062*y+.046,z*arch+.002*y);
    const value = .29 + .17*ridge;
    colors.push(value,value,value);
  }
  palm.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  parts.push(palm);
  const geo = mergeGeometries(parts);
  parts.forEach(g=>g.dispose());
  geo.computeVertexNormals();
  return geo;
}

// 광대와 떼어 낸 조각 사이의 마지막 몇 가닥. 아래쪽부터 끊겨 손 쪽으로 감긴다.
function seam(neck) {
  const geometry = new T.BufferGeometry();
  const colors = [], indices = [];
  for (let i=0; i<4; ++i) {
    for (let j=0; j<=10; ++j) {
      const k = colors.length/3;
      colors.push(.067,.016,.011, .24,.103,.06);
      if (j) indices.push(k-2,k-1,k, k,k-1,k+1);
    }
  }
  geometry.setIndex(indices);
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const pos = new T.BufferAttribute(new Float32Array(colors.length),3);
  geometry.setAttribute('position',pos.setUsage(T.DynamicDrawUsage));
  const fringe = new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  fringe.frustumCulled = false;
  fringe.visible = false;
  neck.add(fringe);
  return fringe;
}

function stretchSeam({fringe,target,side}, age) {
  fringe.visible = age>.048 && age<.202;
  if (!fringe.visible) return;
  const p = fringe.geometry.attributes.position;
  for (let i=0; i<4; i++) {
    const snap = .103+i*.022;
    const retract = ease(age,snap,snap+.033);
    const width = (.0027+.0016*cos(i*4)) * (1-retract) * ramp(age,.048,.083);
    const lift = ramp(age,.05,.119);
    for (let j=0; j<=10; j++) {
      const k = 2*(i*11+j);
      const u = j/10, v = u+(1-u)*retract;
      const slack = sin(u*PI)*(.019-.016*lift+.029*retract + .007*sin(4*i+u*3));
      const x = lerp(side*(.062+.004*i),target.x,v);
      const y = lerp(-.087+.014*i,target.y-.069+.021*i,v)-slack;
      const z = lerp(.165-.006*i,target.z-.008,v);
      const r = width*(1-.69*sin(u*PI));
      p.setXYZ(k,x,y-r,z);
      p.setXYZ(k+1,x,y+r,z+.001);
    }
  }
  p.needsUpdate = true;
}

export function buildGrip(elbow, side, neck) {
  const rest = restingDigits(side).map(path=>path.map(([x,y,z])=>[x,-y-forearm,-z]));
  const base = shape(rest,side,true);
  const poses = [shape(fingers(side,false),side,false),shape(fingers(side,true),side,false)];
  for (const key of ['position','normal']) base.morphAttributes[key] = poses.map(g=>g.attributes[key]);
  const mat = new T.MeshPhongMaterial({vertexColors:true, color:0x080808, specular:0x030302, shininess:19});
  const hand = new T.Mesh(base,mat);
  hand.name = side < 0 ? 'smiler-right-hand' : 'smiler-left-hand';
  hand.position.y = -forearm;
  elbow.add(hand);
  const offset = new V(-.094*side,.18,-.058);
  const grip = {side, hand, offset, fringe:seam(neck), pin:new V(), tug:new T.Vector4(0,0,0,0), target:new V()};
  resetGrip(grip);
  return grip;
}

export function resetGrip({hand,tug,fringe}) {
  fringe.visible = false;
  hand.quaternion.copy(hang);
  hand.morphTargetInfluences.fill(0);
  hand.material.emissive.setScalar(0);
  tug.set(0,0,0,0);
}

// 어깨와 손목 사이에서 팔꿈치가 그리는 원의 바깥쪽 해를 고른다.
// 상완과 전완의 길이는 고정하고, 머리가 움직여도 손끝이 뺨에서 미끄러지지 않게 한다.
function fitArm(arm, elbow, hand, head, target, offset, side, weight) {
  const reach = target.clone().sub(offset).applyQuaternion(head.quaternion).add(head.position).sub(arm.position);
  const d = reach.length(), upper = -elbow.position.y;
  const along = (d*d + upper*upper - forearm*forearm)/(2*d);
  reach.normalize();
  const pole = new V(side*1.23,-1,.06);
  pole.addScaledVector(reach,-pole.dot(reach)).normalize();
  const joint = pole.multiplyScalar(Math.sqrt(Math.max(0,upper*upper-along*along))).addScaledVector(reach,along);
  const aim = reach.multiplyScalar(d).sub(joint).normalize();
  const shoulder = new Q().setFromUnitVectors(down, joint.normalize());
  const fore = new Q().copy(head.quaternion).multiply(hang);
  fore.premultiply(new Q().setFromUnitVectors(down.clone().applyQuaternion(fore),aim));
  const free = new Q().multiplyQuaternions(arm.quaternion,elbow.quaternion);
  const wrist = free.clone().multiply(hang).slerp(head.quaternion,weight);
  arm.quaternion.slerp(shoulder,weight);
  free.slerp(fore,weight);
  elbow.quaternion.copy(arm.quaternion).invert().multiply(free);
  hand.quaternion.copy(free).invert().multiply(wrist);
}

// 같은 당김 벡터를 손목의 역기구학과 얼굴의 정점 셰이더 양쪽에 보낸다.
export function pullFace(actor) {
  const t = actor.peel;
  for (const [i,grip] of actor.grips.entries()) {
    const {side,hand,pin,tug,target,offset} = grip;
    if (t<=0 || t>=1) {
      if (tug.w || hand.morphTargetInfluences[0]) resetGrip(grip);
      continue;
    }
    const lift = ease(t,.015+i*.063,.215+i*.067);
    const close = ease(t,.204+i*.072,.287+i*.071);
    const pressure = ramp(t,.27+i*.07,.423+i*.06);
    const snap = ease(t,RIP_AT[i],RIP_AT[i]+.113);
    const drop = ramp(t,.53+i*.13,.807+i*.05);
    const release = .746+i*.077;
    const fall = ramp(t,release,release+.149);
    const clench = close * (1-ramp(t,release-.018,release+.047));
    const weight = lift*(1-ease(t,release+.014,1));
    const tremor = .0031*sin(161*t+side) * pressure*(1-snap);
    const strain = .034*pressure + tremor;
    const yank = .092*snap + .037*drop;
    const dx = side*(strain+yank);
    const dy = .015*pressure - (.061+.021*i)*snap - .113*drop;
    const dz = -.006*close + .039*pressure + .042*snap - .069*drop;
    target.copy(pin).add(new V(dx,dy,dz + .085*(1-close)));
    target.x += side*.065*(1-close);
    tug.set(dx+side*.044*fall,dy-.57*fall*fall,dz-.075*fall,
      .075*close+.21*pressure+.61*snap+.14*drop);
    stretchSeam(grip,t-RIP_AT[i]);
    fitArm(actor.arms[i],actor.elbows[i],hand,actor.head,target,offset,side,weight);
    hand.morphTargetInfluences[0] = weight*(1-clench);
    hand.morphTargetInfluences[1] = weight*clench;
    hand.material.emissive.setRGB(.005,.004,.003).multiplyScalar(weight);
  }
}
