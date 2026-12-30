import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RNG } from '../../core/rng.js';

// 곡선별로 굵기를 바꾸고 마지막에 같은 재질을 합친다.
function cord(path, width, taper = 0.72, segments = 8) {
  const curve = new T.CatmullRomCurve3(path.map(p => new T.Vector3(...p)));
  const geo = new T.TubeGeometry(curve, segments, width, 5);
  const p = geo.attributes.position;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const k = 1 - taper * t;
    const c = curve.getPointAt(t);
    for (let j = 0; j < 6; j++) {
      const n = 6 * i + j;
      p.setXYZ(n, T.MathUtils.lerp(c.x,p.getX(n),k), T.MathUtils.lerp(c.y,p.getY(n),k), T.MathUtils.lerp(c.z,p.getZ(n),k));
    }
  }
  return geo;
}

function mass(x,y,z,w,h,d) {
  return new T.SphereGeometry(1,16,12).scale(w,h,d).translate(x,y,z);
}

function join(node, pieces, mat) {
  const mesh = new T.Mesh(mergeGeometries(pieces),mat);
  pieces.forEach(g=>g.dispose());
  node.add(mesh);
  return mesh;
}

// 광대와 콧등은 솟고, 안구가 들어갈 자리는 안쪽으로 함몰된다.
export function skull() {
  const geo = new T.SphereGeometry(0.1, 80, 50);
  const p = geo.attributes.position;
  const tint = [];
  for (let i=0;i<p.count;i++) {
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
    const u=Math.abs(x);
    const hollow = z>0 ? Math.exp(-((u-.036)**2/.00062 + (y-.012)**2/.00038)) : 0;
    const brow = z>0 ? Math.exp(-((u-.035)**2/.0012 + (y-.038)**2/.00012)) : 0;
    const bridge = z>0 ? Math.exp(-(x*x/.00013 + (y+.015)**2/.00086)) : 0;
    const ridge = z>0 ? Math.exp(-((u-.048)**2/.00053 + (y+.019)**2/.00011)) : 0;
    p.setXYZ(i, x*(.98+Math.min(0,y)*3.3), y + .13*x*x*Math.sign(x), z-.022*hollow+.009*brow+.018*bridge+.01*ridge);
    const c = 1 - .99*T.MathUtils.smoothstep(hollow,.03,.36);
    tint.push(c, c*.92, c*.82);
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(tint,3));
  geo.computeVertexNormals();
  return geo;
}

function mask(e, face, skin, hair) {
  const rng = new RNG(227);
  const enamel = new T.MeshPhongMaterial({ color:0xbfa878, specular:0x403831, shininess:22 });
  const cavity = new T.MeshPhongMaterial({color:0x0a0404, specular:0x0d0808, shininess:24});
  const sockets = [];
  const teeth = [];
  const lips = [];
  for (const side of [-1,1]) {
    sockets.push(mass(side*.032,.012,.074,.022,.012,.009));
    sockets.push(mass(side*.006,-.029,.101,.003,.004,.002));
    // 막이 낀 눈 한쪽이 들어간 자리. 반대쪽은 감긴 채 굳었다.
    if (side===1) teeth.push(mass(.032,.014,.082,.008,.004,.004));
    lips.push(cord([[side*.008,.031,.089],[side*.035,.03,.084],[side*.059,.022,.066],[side*.077,-.001,.034]],.008,.8));
    lips.push(cord([[side*.06,-.014,.069],[side*.046,-.031,.078],[side*.033,-.049,.078]],.005,.8));
  }

  // 아래턱이 사선으로 빠져나오며, 입 안쪽 치열과 잇몸이 따로 보인다.
  const jaw = e.jaw = new T.Group();
  face.add(jaw);
  const lower = [];
  const mandible = [];
  e.throat = join(face,[mass(0,0,0,.041,.036,.026)],cavity);
  e.throat.position.set(0,-.066,.059);
  // 아래턱과 목구멍은 같은 벌림량을 쓴다. 포획 시에도 마지막 추격 자세에 의존하지 않는다.
  e.openJaw = (amount) => {
    jaw.rotation.set(.02 + amount * .23, 0, -.07 * amount);
    jaw.position.set(.004 * amount, -.016 * amount, .016 * amount);
    e.throat.scale.y = 1 + .45 * amount;
    e.throat.position.y = -.066 - .015 * amount;
  };
  for (const s of [-1,1]) {
    mandible.push(cord([[s*.067,-.029,.041],[s*.052,-.073,.036],[s*.031,-.092,.057],[.002,-.099,.063]],.013,.21));
  }
  for(let i=0;i<17;i++) {
    const u=(i-8)/8, x=.042*u;
    const y=-.049+.009*u*u;
    const z=.091-.025*u*u;
    const h=rng.range(.011,.021) + (i===2 || i===14 ? .009 : 0);
    teeth.push(new T.ConeGeometry(.0031,h,6).rotateZ(Math.PI-u*.29).translate(x,y-h/2,z+.002));
    if (i !== 4 && i !== 13) {
      lower.push(new T.ConeGeometry(.0028,h*.86,5).rotateZ(u*.31).translate(x*.88,-.092+h*.38+.009*u*u,z-.002));
    }
  }
  join(face,lips,skin);
  join(face,sockets,cavity);
  join(face,teeth,enamel);
  const chin = skin.clone();
  chin.color.multiplyScalar(.56);
  join(jaw,mandible,chin);
  join(jaw,lower,enamel);

  // 서로 달라붙은 머리카락. 일정 길이의 선 대신 정수리를 가로질러 여러 겹으로 떨어뜨린다.
  const front=[], back=[];
  for(let i=0;i<84;i++){
    const side = i%2 ? -1 : 1;
    const f=rng.next(), x=side*(.014+f*.068), length=rng.range(.118, .24);
    const z=.111-.043*f*f;
    const drift=rng.range(-.009,.027);
    const near=side<0;
    const tip=near?x-.009:side*(.09+drift);
    const start=[-.014+rng.range(-.029,.029),.097,rng.range(-.041,.029)];
    const width=rng.range(.0028,.0096);
    const ribbon=cord([
      start,[x*.55-.014,.102,.061],[x*.9-.009,.075,z-.019],
      [near?x:x+.056,.028,z-.013],[near?x+.004:x+.062,-.034,z],
      [tip+side*.012,-.088,z+.008],[tip+drift,-length,z-.017]
    ],width,.97,12);
    (near?front:back).push(ribbon);
  }
  join(e.fringe,front,hair);
  join(e.hair,back,hair);
}

function limb(node, factor, curve, tint) {
  for (const mesh of node.children) {
    if (!mesh.isMesh) continue;
    const g=mesh.geometry, p=g.attributes.position;
    const colors=[];
    for (let i=0;i<p.count;i++) {
      const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
      const bulge = Math.sin(y*7.2);
      const sinew = 1 + .085*Math.sin(Math.atan2(x,z)*5+y*7) + .07*Math.cos(33*y);
      p.setXYZ(i,x*factor*sinew+curve*bulge,y,z*factor*.96*sinew-curve*.6*bulge);
      const c=tint*(.78+.11*Math.sin(10*y+.2)+.04*Math.cos(x*89+23*y));
      colors.push(c,c*.96,c*.91);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.computeVertexNormals();
  }
}

export function dressHound(e, root, face, skin, hair, shadow, tex) {
  mask(e,face,skin,hair);
  const muscles = skin.clone();
  muscles.vertexColors=true;
  e.hips.children.find(o=>o.isMesh).scale.set(1.31,1.17,1);
  const shoulders = [];
  const feet = [], hands=[];
  for(let i=0;i<2;i++) {
    const s=i?1:-1;
    const {hip,kn,an}=e.legs[i], {sh,el,wr}=e.arms[i];
    for (const [node,scale,bow,c] of [[hip,1.47,-s*.041,.9],[kn,1.31,s*.027,.73],[sh,1.53,-s*.032,1],[el,1.39,s*.021,.93]]) {
      limb(node,scale,bow,c);
      node.children.forEach(o=>{if(o.isMesh)o.material=muscles});
    }
    hip.position.x=s*.135;
    sh.position.x=s*.22;
    shoulders.push(cord([[s*.02,-.129,1.005],[s*.112,-.094,.855],[s*.199,-.118,.758],[s*.237,-.16,.706]],.051,-.29));
    shoulders.push(cord([[s*.018,.104,.32],[s*.145,.099,.52],[s*.202,.007,.662],[s*.223,-.121,.746]],i?.053:.082,.23));
    shoulders.push(mass(s*.216,-.134,.727,.082,.099,.102));
    // 흉곽 아래와 옆구리로 돌출한 갈비뼈.
    for(let n=0;n<6;n++) {
      const z=.36+n*.062;
      const y=.015-n*.021;
      const w=.17+n*.011;
      shoulders.push(cord([[s*.105,y+.055,z],[s*w,y-.016,z-.018],[s*(w-.037),y-.137,z+.036],[s*.019,y-.188,z+.052]],.021,.4));
    }
    an.scale.set(1.58,1,1.56);
    wr.scale.set(1.72,1,1.64);
    const fingers=[];
    for(let j=0;j<4;j++) {
      const x=.018*(j-1.5);
      fingers.push(cord([[x*.75,-.018,.062],[x*1.2,-.017,.117],[x*1.62,-.001,.155],[x*1.82,-.028,.195],[x*1.94,-.055,.208-.005*j]],.009,.46));
    }
    join(wr,fingers,skin);
    const foot=shadow(tex,.79,1.17), palm=shadow(tex,.81,.96);
    foot.material.opacity=.94;
    root.add(foot,palm);
    feet.push(foot); hands.push(palm);
  }
  join(e.hips,shoulders,skin);
  e.groundMarks={feet,hands};
}

const rot=new T.Quaternion(), axis=new T.Euler(), p=new T.Vector3();
const mix=T.MathUtils.lerp;

function stretch({sh,el,wr},amount) {
  sh.scale.set(1,1,1);
  for (const joint of [sh,el]) {
    for (const shape of joint.children) if(shape.isMesh) shape.scale.y=amount;
  }
  el.position.y=-.4*amount;
  wr.position.y=-.38*amount;
}

export function release(e) {
  for (const arm of e.arms) {
    stretch(arm,.98);
    arm.sh.rotation.set(0,0,0);
    arm.el.rotation.set(0,0,0);
    arm.wr.rotation.set(0,0,0);
  }
  for(const shadow of e.groundMarks.hands)shadow.visible=false;
}

// 긴 쪽 팔은 일어날 때에도 바닥을 누른다. 짧은 팔은 뒤집혀 바닥을 더듬는다.
export function listenPose(e,t,u,k,hunt) {
  const wave = Math.sin(t*2.35);
  const step = e.walk, crawl=1-u;
  const twist = u*(.29+e.listenYaw*.16) + Math.sin(step)*.041*k;
  const pitch = mix((hunt?.059:0)+e.fold*.068, -1.05+.045*wave,u);
  const drop=.153*u+.016*k;
  e.hips.position.y-=drop;
  e.hips.rotation.set(pitch,twist, -.17*u+.061*Math.sin(step)*k,'ZXY');
  e.hips.position.x=.044*u;
  e.head.rotation.set(-pitch + .12 + .065*wave + .023*u, e.head.rotation.y - .31*u,
    e.head.rotation.z + u*(.36+.09*Math.sin(t*1.4)), 'XYZ');
  e.hair.rotation.z-=u*.16;
  e.hair.scale.y*=1-.19*crawl;
  e.hair.scale.x=.91;
  e.fringe.rotation.y= -.07-.17*u;
  e.openJaw((hunt ? .72 : .1) + .17*u + (1+wave)*.071);
  for(let i=0;i<2;i++){
    const s=i?1:-1;
    const {hip,kn,an}=e.legs[i];
    // 발을 앞뒤로 벌리고 한쪽 무릎을 바깥으로 더 꺾는다.
    const lift = Math.max(0, -s*Math.cos(step))*.15*k*crawl;
    const y=e.hips.position.y-.095-lift;
    const z=Math.sin(step)*.314*k*s*crawl+(i?-.18:.285)*u;
    const roll=s*(.077+(i?.24:.17)*u);
    const bend=Math.acos(Math.min(1,Math.hypot(y/Math.cos(roll),z)/.94));
    hip.rotation.set(Math.atan2(z,y)-bend,0,roll,'ZXY');
    kn.rotation.x=2*bend;
    an.quaternion.copy(hip.quaternion).multiply(kn.quaternion).invert();
    an.rotateY(s*(.21+.34*u));
    p.copy(an.position).applyQuaternion(kn.quaternion).add(kn.position).applyQuaternion(hip.quaternion);
    hip.position.y=.068+lift-p.y;
    const foot=e.groundMarks.feet[i];
    foot.position.x=hip.position.x+p.x;
    foot.position.z=p.z-.83;
    foot.material.opacity=.94-lift*3;

    const arm=e.arms[i], {sh,el,wr}=arm;
    p.copy(sh.position).applyQuaternion(e.hips.quaternion).add(e.hips.position);
    const armRise=(i?0:.65+.035*wave)*u;
    const fly=Math.max(0,s*Math.cos(step))*.16*k*crawl;
    const palmY=p.y-.063-armRise-fly;
    const swing=-s*Math.sin(step)*.325*k + (i?-.16:-.24)*u - .092;
    const bank=s*(.25+(i?.17:.52)*u)*(1-.6*e.fold);
    const reach=Math.hypot(palmY/Math.cos(bank),swing);
    const length=Math.max(.93+(i?.63:.23)*u,reach+.04);
    const elbow=Math.acos(T.MathUtils.clamp((reach*reach/(length*length)-.50033)/.49967,-1,1));
    stretch(arm,length/.78);
    const angle=Math.atan2(swing,palmY/Math.cos(bank)) - Math.atan2(.38*Math.sin(elbow),.4+.38*Math.cos(elbow));
    rot.setFromEuler(axis.set(angle,0,bank,'ZXY'));
    sh.quaternion.copy(e.hips.quaternion).invert().multiply(rot);
    el.rotation.set(elbow,0,0);
    rot.multiply(el.quaternion);
    wr.quaternion.copy(rot).invert();
    wr.rotateY(s*.21);
    if (!i) wr.rotateX(u*1.53);
    const palm=e.groundMarks.hands[i];
    palm.visible=armRise<.23;
    palm.position.x=p.x+Math.tan(bank)*palmY;
    palm.position.z=p.z-swing-.33;
    palm.material.opacity=Math.max(0,.87-3*(armRise+fly));
  }
}
