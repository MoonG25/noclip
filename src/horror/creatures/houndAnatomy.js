import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { softLight } from './sculpt.js';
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
    p.setXYZ(i, x*(.98+Math.min(0,y)*3.3), y + .13*x*x*Math.sign(x), z-.022*hollow+.006*brow+.019*bridge+.01*ridge - .029*T.MathUtils.smoothstep(-y,.034,.058)*Math.max(z,0)*10);
    const c = 1 - .99*T.MathUtils.smoothstep(hollow,.03,.36);
    tint.push(c, c*.92, c*.82);
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(tint,3));
  geo.computeVertexNormals();
  return geo;
}

// 입을 벌릴 때 양쪽 볼 안쪽은 위턱에, 아래쪽 끝은 아랫니에 붙어 늘어난다.
function mouth(e, face, skin, cavity, rng) {
  const jaw = e.jaw = new T.Group();
  face.add(jaw);
  const gum = new T.MeshPhongMaterial({color:0x462126, specular:0x975754, shininess:44});
  const bone = new T.MeshPhongMaterial({color:0xb2a283, specular:0x544637, shininess:28});
  const chin = skin.clone();
  chin.color.multiplyScalar(.68);
  chin.onBeforeCompile = softLight;
  gum.onBeforeCompile = bone.onBeforeCompile = softLight;
  const tendons = [], cheeks = [], upper = [], lower = [], under = [];
  const shade = new T.MeshPhongMaterial({color:0x693e3b, specular:0x714845, shininess:48});
  const wet = new T.MeshPhongMaterial({color:0x968c76, specular:0xc6c1af, shininess:51});
  wet.onBeforeCompile = shade.onBeforeCompile = softLight;
  const threads = [];
  for (const s of [-1,1]) {
    under.push(cord([[s*.057,-.032,.037],[s*.048,-.063,.056],[s*.025,-.077,.08],[0,-.08,.083]],.012,.23));
    cheeks.push(cord([[s*.056,-.03,.049],[s*.048,-.039,.068],[s*.04,-.049,.078],[s*.03,-.066,.08]],.007,.12));
    for(let i=0;i<6;i++){
      const x = .029 + .0025*i;
      const z = .088 - .0016*i;
      tendons.push(cord([[s*x,-.04,z],[s*(x+.001),-.054,z-.003],[s*(x-.005),-.07,z-.004]],rng.range(.0007,.0026),.3,5));
    }
    for(const x of [.018,.027]){
      const px=x*s, z=.099-.28*x;
      threads.push(cord([[px,-.044,z],[px-.001,-.055,z+.002],[px*.92,-.07,z-.001]],.00054,.6,4));
    }
  }
  for (let i=-6;i<=6;i++) {
    const t=i/6, x=t*.0375, z=.095-.018*t*t, y=.002*t*t+.0014*Math.sin(i*2.8);
    // 앞니는 닳아 평평하고 송곳니 두 개만 더 길다. 아래쪽엔 한 개가 빠져 있다.
    const canine=Math.abs(i)===4;
    const h=rng.range(.010,.016)+(canine?.008:0);
    const tooth=(low)=>{
      const profile=[[.0005,0],[.0032,.0015],[.0034,h*.42],[canine?.0011:.0025,h*.9],[.0003,h]];
      const g=new T.LatheGeometry(profile.map(([r,v])=>new T.Vector2(r,v)),7);
      return g.scale(.91,low?.86:1,1.18).rotateX(rng.range(-.18,.18)).rotateZ((low?0:Math.PI)-.23*t+rng.range(-.15,.15))
        .translate(low?x*.9+.001:x, (low?-.071:-.043)+y,z+(low?-.004:.001)+rng.range(-.001,.001));
    };
    upper.push(tooth(false));
    if (i!==-2) lower.push(tooth(true));
  }
  join(face,upper,bone);
  join(jaw,lower,bone);
  join(jaw,under,chin);
  const edge=(y,scale)=>cord(Array.from({length:11},(_,i)=>{
    const u=i/5-1;
    return [.043*u*scale, y+.002*u*u,.093*scale-.022*u*u];
  }),.0048,.12,16);
  join(face,[edge(-.042,1)],gum);
  join(jaw,[edge(-.071,.97)],gum);

  // 벌어진 형태는 생성할 때만 계산하고 재생 중에는 보간값만 갱신한다.
  const stretch = (parts, material) => {
    const piece = join(face,parts,material);
    const pos = piece.geometry.attributes.position;
    const delta = new T.Vector3(), origin = new T.Vector3();
    const end = pos.clone();
    const turn = new T.Euler(.27,.035,-.091);
    for (let i=0;i<pos.count;i++) {
      origin.fromBufferAttribute(pos,i);
      const w = T.MathUtils.smoothstep(-origin.y,.042,.07);
      delta.copy(origin).applyEuler(turn);
      delta.x+=.005; delta.y-=.026; delta.z+=.015;
      origin.lerp(delta,w);
      end.setXYZ(i,origin.x,origin.y,origin.z);
    }
    piece.geometry.morphAttributes.position=[end];
    piece.updateMorphTargets();
    return piece;
  };
  const membranes=[stretch(cheeks,chin),stretch(tendons,shade),stretch(threads,wet)];
  const throat = e.throat = join(face,[mass(0,0,0,.041,.022,.025)],cavity);
  e.openJaw = amount => {
    const a=T.MathUtils.clamp(amount,0,1);
    jaw.rotation.set(.006+.264*a,.035*a,-.091*a);
    jaw.position.set(.005*a,-.026*a,.015*a);
    throat.scale.y=1+1.04*a;
    throat.position.set(.003*a,-.058-.022*a,.065-.002*a);
    for(const part of membranes)part.morphTargetInfluences[0]=a;
  };
  e.openJaw(0);
}

function mask(e, face, skin) {
  const rng = new RNG(227);
  const cavity = new T.MeshPhongMaterial({color:0x090508,specular:0x010000,shininess:16});
  const membrane = new T.MeshPhongMaterial({color:0xb6b6a0,specular:0x989d87,emissive:0x2f302c,shininess:70});
  membrane.onBeforeCompile=softLight;
  cavity.onBeforeCompile=softLight;
  const lid=skin.clone();
  lid.color.multiplyScalar(.32);
  lid.onBeforeCompile=softLight;
  const sockets=[], creases=[];
  for (const s of [-1,1]) {
    sockets.push(mass(s*.032,.011,.073,.021,.014,.009));
    sockets.push(mass(s*.0062,-.027,.105,.0034,.002,.0027));
    creases.push(cord([[s*.012,.024,.084],[s*.027,.03,.081],[s*.047,.026,.075],[s*.06,.013,.059]],.0026,.58));
    creases.push(cord([[s*.018,.009,.083],[s*.033,s>0?.004:.013,.082],[s*.051,.011,.066]],.003,.45));
    creases.push(cord([[s*.014,-.005,.09],[s*.034,-.01,.077],[s*.052,-.006,.073]],.0016,.53));
    creases.push(cord([[s*.06,-.012,.067],[s*.046,-.023,.079],[s*.039,-.042,.079]],.005,.66));
    creases.push(mass(s*.007,-.024,.102,.006,.004,.005));
  }
  // 감긴 쪽의 주름과 반대쪽 흰 막을 따로 조형한다.
  join(face,[mass(.033,.013,.079,.0095,.0063,.0063)],membrane);
  const iris = new T.MeshPhongMaterial({color:0x626465,specular:0x858780,shininess:40});
  iris.onBeforeCompile=softLight;
  join(face,[mass(.034,.015,.085,.004,.0039,.001)],iris);
  sockets.push(mass(.034,.015,.0858,.0016,.0019,.0006));
  join(face,creases,lid);
  join(face,sockets,cavity);
  mouth(e,face,skin,cavity,rng);
}

// 머리카락을 정수리에서 관자놀이를 거쳐 턱 아래까지 가늘어지는 다발로 묶는다.
export function* houndLocks(e, head, hair) {
  const rng = new RNG(410);
  const curtain = new T.Group();
  head.add(curtain);
  e.fringe = new T.Group();
  curtain.add(e.fringe);
  const behind = [], fringe = [[],[]];
  for(let i=0;i<112;i++) {
    const s=i%2?1:-1;
    const fore=i<32;
    const angle=fore?rng.range(.06,.81):rng.range(.8,Math.PI);
    const x=s*Math.sin(angle), z=Math.cos(angle);
    const drift=rng.range(-.017,.017);
    const end=fore?rng.range(.096,.236):rng.range(.264,.41);
    const bend=rng.range(-.013,.021);
    const width=rng.range(.0028,fore?.0062:.0105);
    const path=[
      [x*.014-.012,.111,z*.025],
      [x*.068-.008,.081,z*.082],
      [x*.094,.036,z*.108],
      [x*.099+drift,-.031,z*.118],
      [x*.104+bend,-end*.61,z*.111+drift],
      [x*.115+drift,-end,z*.102+bend-.03],
    ];
    (fore?fringe[i%2]:behind).push(cord(path,width,.97,11));
    if (i % 12 === 11) yield;
  }
  // 젖은 잔머리 일부가 갈라지는 앞머리 밑에 남아서 얼굴을 비스듬히 가린다.
  const loose = [];
  for (let i=0;i<54;i++){
    const s=i<40?-1:1;
    const x=rng.range(.006,.08)*s;
    const fall=rng.range(.132,.328);
    const r=rng.range(-.009,.009);
    const z=.118-.039*(x/.08)**2;
    loose.push(cord([[-.004,.113,.018],[x*.44,.092,.074],[x*.82+r,.057,z-.011],
      [x+r,.016,z],[x-r,-.043,z+.001],[x+.013,-fall*.68,z+.023],[x+r,-fall,z-.009]],
      rng.range(.00055,.0034),.96,9));
    if (i % 12 === 11) yield;
  }
  e.loose=join(head,loose,hair);
  join(curtain,behind,hair);
  e.fringeL=join(e.fringe,fringe[0],hair);
  e.fringeR=join(e.fringe,fringe[1],hair);
  return curtain;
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

export function* dressHound(e, root, face, skin, shadow, tex) {
  mask(e,face,skin);
  yield;
  skin.onBeforeCompile = e.faceMat.onBeforeCompile = softLight;
  const muscles = skin.clone();
  muscles.vertexColors=true;
  muscles.onBeforeCompile=softLight;
  e.hips.children.find(o=>o.isMesh).scale.set(1.31,1.17,1);
  const shoulders = [];
  const horn = new T.MeshPhongMaterial({color:0x2a1b19,specular:0x342927});
  const sinews = [];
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
    // 견갑골 밑에서 이어지는 힘줄을 팔과 손목의 관절별로 나눠 붙인다.
    for (const offset of [-1,0,1]) {
      const x=offset*.019;
      sinews.push(cord([[s*.095,.084,.456+x],[s*.174,.046,.55+x],[s*.208,-.056,.695+x],[s*.23,-.156,.732+x]],.011,.56));
    }
    join(sh,[cord([[s*.063,-.036,.025],[s*.097,-.134,.012],[s*.067,-.26,.023],[s*.039,-.385,0]],.015,.44)],skin);
    join(el,[cord([[s*.041,0,.01],[s*.044,-.108,.018],[s*.024,-.26,.024],[s*.017,-.371,0]],.009,.48)],skin);
    an.scale.set(1.58,1,1.56);
    wr.scale.set(1.72,1,1.64);
    const fingers=[], nails=[];
    for(let j=0;j<4;j++) {
      const x=.019*(j-1.5);
      const z=.2-.013*Math.abs(j-1)-s*x*.22;
      fingers.push(cord([[x*.4,.003,.012],[x,-.008,.064],[x*1.39,.003,.105],
        [x*1.82,-.012,z-.049],[x*2.15,-.043,z-.019],[x*2.36,-.053,z]],.01,.42));
      fingers.push(mass(x*1.4,.001,.105,.0105,.012,.012));
      nails.push(cord([[x*2.08,-.035,z-.022],[x*2.35,-.045,z],[x*2.5,-.061,z+.019]],.007,.88,5));
    }
    const digits=e.arms[i].digits=new T.Group();
    wr.add(digits);
    join(digits,fingers,skin);
    join(digits,nails,horn);
    const foot=shadow(tex,.79,1.17), palm=shadow(tex,.81,.96);
    foot.material.opacity=.94;
    root.add(foot,palm);
    feet.push(foot); hands.push(palm);
    yield;
  }
  join(e.hips,shoulders,skin);
  join(e.ribs,sinews,skin);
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
    arm.digits.rotation.x=.34;
  }
  for(const shadow of e.groundMarks.hands)shadow.visible=false;
}

// 긴 쪽 팔은 일어날 때에도 바닥을 누른다. 짧은 팔은 뒤집혀 바닥을 더듬는다.
export function listenPose(e,t,u,k,hunt) {
  const wave = Math.sin(t*2.35);
  const step = e.walk, crawl=1-u;
  const stride = Math.asin(.978*Math.sin(step))/1.36;
  const turn = e.ear;
  // 먼저 소리 쪽으로 귀를 대고, 한 박자 늦게 목을 한 번 더 꺾는다.
  const doubleTake = e.doubleTake;
  const twist = u*(.27+e.listenYaw*.19) + Math.sin(step)*.074*k;
  // 돌진 전 엉덩이와 어깨부터 가라앉힌 뒤 손발의 접지를 다시 푼다.
  const coil = e.coil * crawl;
  const rake = e.rake;
  const drag = rake > .53 ? Math.sin(Math.PI*Math.min(1,(.84-rake)/.18))
    : Math.sin(Math.PI*Math.min(1,(.53-rake)/.42));
  const pitch = mix((hunt?.059:0)+e.fold*.068, -1.05+.045*wave,u) + .085*coil;
  const drop=.153*u+.016*k+.175*coil;
  e.hips.position.y-=drop;
  e.hips.rotation.set(pitch,twist, -.17*u+.061*Math.sin(step)*k,'ZXY');
  e.hips.position.x=.044*u;
  const downward = hunt ? -.33 - .085*Math.cos(2*step)*k : .19 + .11*wave;
  const tilt = turn*(.49 + .33*doubleTake) + .07*Math.sin(1.3*t)*(1-u);
  e.head.rotation.set(-pitch + mix(downward,.106+.039*wave,turn), e.head.rotation.y - .27*u,
    tilt + .054*Math.sin(step)*k, 'XYZ');
  e.hair.rotation.z-=tilt*.69;
  e.hair.scale.y*=1-.32*crawl;
  e.loose.scale.y=.76+.24*u;
  e.loose.rotation.z=-tilt*.31;
  e.hair.scale.x=.97;
  e.fringe.rotation.y= -.04-.22*u;
  const gasp = .35 * turn * (1 - doubleTake) + .49*doubleTake;
  e.openJaw(hunt ? .82+.14*Math.sin(step*2)-.61*coil : .052 + gasp + .045*(1+wave));
  for(let i=0;i<2;i++){
    const s=i?1:-1;
    const {hip,kn,an}=e.legs[i];
    // 발을 앞뒤로 벌리고 한쪽 무릎을 바깥으로 더 꺾는다.
    const lift = Math.max(0, -s*Math.cos(step))*.15*k*crawl;
    const y=e.hips.position.y-.095-lift;
    const z=stride*(hunt?.36:.302)*k*s*crawl+(i?-.18:.285)*u;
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
    const swing=-s*stride*(hunt?.38:.31)*k + (i?-.16:-.24)*u - .092
      - (i ? .23*drag : 0) - .12*coil;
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
    if (!i) wr.rotateX(u*(1.32+.21*doubleTake));
    arm.digits.rotation.x=fly*1.8 + (i?0:u*(.32 + .21*Math.sin(t*4.1)+.54*doubleTake));
    const palm=e.groundMarks.hands[i];
    palm.visible=armRise<.23;
    palm.position.x=p.x+Math.tan(bank)*palmY;
    palm.position.z=p.z-swing-.33;
    palm.material.opacity=Math.max(0,.87-3*(armRise+fly));
  }
}
