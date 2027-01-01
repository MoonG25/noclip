// 역류. 수면에서는 눈과 젖은 정수리만 보이고 몸이 올라올수록 목이 뒤집힌다.
import * as T from 'three';
import { RNG } from '../../core/rng.js';
import { segment, rigidParts } from '../../horror/creatures/sculpt.js';
import { blobShadow } from './shadow.js';

const V = T.Vector3;
const { sin, cos, exp, PI } = Math;
const { lerp, smoothstep } = T.MathUtils;
const down = new V(0,-1,0);

function node(parent) {
  const n = new T.Group();
  parent.add(n);
  return n;
}
function mesh(parent, geo, mat) {
  const m = new T.Mesh(geo, mat);
  parent.add(m);
  return m;
}
function oval(parent, mat, x,y,z, w,h,d) {
  return mesh(parent, new T.SphereGeometry(1,14,10).scale(w,h,d).translate(x,y,z), mat);
}
function strand(parent, mat, path, radius, steps = 9) {
  const curve = new T.CatmullRomCurve3(path.map(p => new V(...p)));
  return mesh(parent, new T.TubeGeometry(curve,steps,radius,5,false),mat);
}

// 피부 자체를 눌러 눈두덩, 콧방울, 입 안쪽을 만든다. 눈물 자국은 살의 굴곡을 따라간다.
function mask(head, rng, wet, black, gum) {
  const geo = new T.SphereGeometry(1,128,96);
  const pos = geo.attributes.position;
  const colors = new T.BufferAttribute(new Float32Array(pos.count * 3),3);
  const c = new T.Color();
  const livid = new T.Color(0x504047), drowned = new T.Color(0x14121c);
  const clay = new T.Color(0xc6c2ad), bruise = new T.Color(0x536666);
  for (let i=0;i<pos.count;i++) {
    let y = pos.getY(i)*.296;
    const x = pos.getX(i)*(.158+.043*smoothstep(y,-.17,.1)) + .015*cos(16*y);
    const a = Math.abs(x), nz = pos.getZ(i), front = smoothstep(nz,.05,.65);
    const gauss = (dx,dy,w,h) => exp(-((dx/w)**2+(dy/h)**2));
    const eye = gauss(a-.084,y-.063+.063*x,.058,.043);
    const nose = .037*gauss(x,y-.026,.023,.073) + .043*gauss(x,y+.012,.034,.022);
    const hole = Math.hypot((x+.009+.017*sin(15*y))/(.074+.007*sin(70*y)),(y+.148)/.113);
    const lip = exp(-(((hole-1)/.14)**2));
    const fold = .007*sin(73*y+22*a)*gauss(a-.111,y+.10,.043,.09);
    const cheek = .025*gauss(a-.109,y+.019,.048,.037);
    const brow = .016*gauss(a-.066,y-.115,.08,.028);
    const chin = .052*gauss(x,y+.215,.124,.126);
    const mouth = 1 - smoothstep(hole,.66,.996);
    let z = nz*.177 + front*(nose + brow + cheek + fold + chin - .049*eye + .018*lip - .135*mouth);
    const vein = sin(159*x + 5*sin(27*y) + 2*sin(39*x+47*y));
    z += .0008*sin(422*x+253*y) + .0011*vein;
    pos.setXYZ(i,x,y,z);
    const trail = gauss(a-.081+.005*sin(42*y),y+.017,.012,.095);
    c.copy(clay).lerp(bruise,.22 + .065*sin(62*x+24*y) + .1*cos(123*y+31*x) + .15*vein**12);
    c.lerp(livid,front*Math.min(1,eye*1.8+.72*lip+trail*.8));
    c.lerp(drowned,front*Math.min(1,eye*1.35+mouth));
    const scalp = smoothstep(y + .15*Math.abs(x) + .015*sin(34*x) + .33*(1-nz),.263,.287);
    c.lerp(drowned,scalp);
    c.multiplyScalar((1 - .995*front*mouth)*(.87+.21*rng.next()));
    colors.setXYZ(i,c.r,c.g,c.b);
  }
  geo.setAttribute('color',colors);
  geo.computeVertexNormals();
  mesh(head,geo,new T.MeshPhongMaterial({vertexColors:true, specular:0x474d4e, shininess:42}));
  // 깊은 곳은 반사광만으로 회색이 되지 않게 한다.
  const throat = new T.MeshBasicMaterial({color:0x080508});
  oval(head,throat,.002,-.145,.103,.066,.095,.021);
  const milk = new T.MeshPhongMaterial({color:0x716f62, specular:0xcccccc, shininess:90});
  const pin = new T.MeshBasicMaterial({color:0xe1f9ed});
  const enamel = new T.MeshLambertMaterial({color:0xa29177});
  for (const s of [-1,1]) {
    const x = .084*s, y = .063-.005*s;
    oval(head,black,x,y,.131,.053,.032,.021);
    oval(head,milk,x,y,.146,.019,.014-s*.003,.015);
    oval(head,black,x-.005*s,y+.001,.158,.012,.012,.006);
    oval(head,pin,x-.004*s,y+.005,.165,.003,.003,.002);
    oval(head,black,.017*s,-.024,.222,.009,.005,.006);
    oval(head,wet,s*.178,.025,0,.026,.061,.021);
    // 입 안쪽으로 휜 불규칙한 치열
    for (let j=0;j<12;j++) {
      const u = (j-5.5)/6;
      const dx = .061*u;
      const dy = .085*Math.sqrt(1-u*u)*s;
      const z = s > 0 ? .178 : .148;
      const tooth = new T.ConeGeometry(.0047,.019+.029*rng.next(),6);
      tooth.rotateZ((s>0 ? PI : 0) - u*s*.87).translate(dx+.002,dy-.144,z-.026*u*u);
      mesh(head,tooth,enamel);
    }
    for (let i=0;i<4;i++) {
      const u = i*.009;
      strand(head,gum,[[s*(.061+u),.025,.168],[s*(.074+u),-.029,.165],[s*(.079+u),-.074,.151]],.0012);
    }
  }
  // 입 안쪽에 한 번 더 접히는 주름. 광택이 도는 잇몸 뒤로는 빛이 닿지 않는다.
  for (let i=0;i<2;i++) {
    const pts = [];
    for (let j=0;j<=32;j++) {
      const a = j*PI/16;
      pts.push([.002+(.07-.018*i)*cos(a),-.144+(.097-.02*i)*sin(a),.16+.02*sin(a)-.05*i]);
    }
    strand(head,gum,pts,.004,42);
  }
  // 젖어서 붙은 머리카락. 서로 다른 길이의 다발 사이로 한쪽 눈을 남긴다.
  for(let i=0;i<95;i++) {
    const a = rng.range(-PI,PI);
    const f = sin(a), b = cos(a);
    const t = .42*rng.next() + .37 + .87*(1-b);
    const path = [];
    for(let j=0;j<=6;j++) {
      const u = t*j/6, k = sin(u);
      path.push([.012*cos(4*cos(u)) + .20*f*k,.301*cos(u),.188*b*k]);
    }
    strand(head,black,path,rng.range(.003,.010));
  }
  for (let i=0;i<23;i++) {
    const x = rng.range(-.149,.115);
    strand(head,black,[[x*.6,.266,.094],[x-.025,.168,.157],
      [x-.074,.092,.179],[x-.119,-rng.range(.04,.198),.163]],.0015);
  }
  rigidParts(head);
}

// 머리가 굴러도 젖은 다발은 바닥 쪽으로 늘어진다. 뿌리만 머리 표면에 붙인다.
function locks(root,rng,black) {
  const locks = [];
  for (const s of [-1,1]) for (let i=0;i<6;i++) {
    const lock = node(root);
    const a = i*.41+.6;
    const anchor = new V(s*.193*sin(a),.285*cos(a),-.055);
    for(let j=0;j<11;j++) {
      const len = rng.range(.32,.77);
      const x = s*rng.range(.017,.087);
      const z = rng.range(-.132,.105);
      strand(lock,black,[[0,0,0],[x,-.085,z*.4],[x*.78,-len*.45,z],
        [x+.033,-len*.8,z-.025],[x*.76,-len,z-.088]],rng.range(.002,.007));
    }
    rigidParts(lock);
    locks.push({lock,anchor,s});
  }
  return locks;
}

// 손바닥에서 전완까지 물때와 푸른 혈관을 잇는다.
function stain(mat) {
  mat.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 skinPoint;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nskinPoint = position;');
    shader.fragmentShader = 'varying vec3 skinPoint;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>', `
      #include <color_fragment>
      vec3 p = skinPoint * vec3(132.,51.,101.);
      float vein = abs(sin(p.x + 2.*sin(p.y*.43) + sin(p.z*.77) + .31*cos(p.x*2.14)));
      float wear = sin(p.z*.66+sin(p.y)*1.2) * cos(p.x*.77+sin(p.z));
      float spot = .68 + .2 * wear + .1 * cos(p.y*2.2+sin(p.x)) + .07 * sin(dot(p,p));
      diffuseColor.rgb *= mix(vec3(.36,.46,.47),vec3(1.),smoothstep(.014,.17,vein))*spot;
      `);
  };
}

function hand(wrist, s, wet, nail) {
  oval(wrist,wet,0,.02,0,.082,.034,.125);
  for (let i=0;i<5;i++) {
    const a = (i-2)*s;
    const len = [.14,.24,.295,.26,.197][i];
    const x = a*.032, end = a*.092;
    strand(wrist,wet,[[x,.013,.033],[a*.049,.032,.119],[end,.051,.09+len*.55],
      [end+s*.013,.01,.084+len]],i ? .012 : .017);
    strand(wrist,nail,[[end+s*.013,.014,.08+len],[end+s*.01,.004,.103+len],[end,.001,.116+len]],.006,4);
  }
  rigidParts(wrist);
}

export function buildBackflow(materials) {
  const rng = new RNG(108);
  const root = new T.Group(), head = node(root), trunk = node(root);
  const wet = new T.MeshPhongMaterial({color:0x899483, specular:0x617976, shininess:32});
  const tendon = new T.MeshPhongMaterial({color:0x465253, specular:0x636164});
  const black = new T.MeshPhongMaterial({color:0x080a0c, specular:0x252a29, shininess:54});
  const gum = new T.MeshPhongMaterial({color:0x381d26, specular:0x5d4b48});
  stain(wet);
  mask(head,rng,wet,black,gum);
  const hair = locks(root,rng,black);
  const neck = mesh(root, segment([.112,.064,.082,.069,.076,.118],1,.043),wet);
  oval(trunk, wet,0,0,-.24,.243,.17,.37);
  oval(trunk,tendon,0,-.04,-.64,.117,.119,.38);
  for(let i=0;i<13;i++) oval(trunk,wet,0,.143-i*.007,-.064*i,.042,.044,.05);
  const arms = [];
  for (const s of [-1,1]) {
    for(let i=0;i<7;i++) {
      const z = -.076*i, y = .166 - .004*i;
      strand(trunk,tendon,[[0,y,z],[s*.163,y*.76,z-.048],[s*(.246-.007*i),0,z-.072],[s*.138,-.126,z-.1]],.014);
    }
    // 양쪽 다리는 허리 뒤로 끌리고, 손바닥 두 곳이 몸무게를 받는다.
    strand(trunk, wet,[[s*.055,-.04,-.81],[s*.192,-.078,-1.11],[s*.16,-.081,-1.45],[s*.13,-.126,-1.68]],.05);
    oval(trunk,wet,s*.146,-.094,-1.71,.059,.048,.163);
    const upper = mesh(root,segment([.052,.038,.046,.065,.087,.079],1,.033),wet);
    const lower = mesh(root,segment([.029,.034,.047,.064,.05,.05],1,-.021),wet);
    const joint = oval(root,wet,0,0,0,.049,.056,.051);
    for (let j=0;j<4;j++) {
      const w = .017*(j-1.5);
      strand(lower,tendon,[[w,-.02,-.036],[w,-.27,-.096],[.67*w,-.72,-.079],[w*.67,-.99,-.026]],.0042);
      strand(upper,tendon,[[w*.8,-.03,-.072],[w,-.46,-.028],[w,-.92,-.035]],.007);
    }
    const wrist = node(root);
    hand(wrist,s,wet,black);
    const shade = blobShadow(materials.maps,.64,.88);
    root.add(shade);
    arms.push({s,upper,lower,joint,wrist,base:new V(),shade});
  }
  rigidParts(trunk);
  const shadow = blobShadow(materials.maps,2.5,3.5,-.36);
  root.add(shadow);
  const drops = new T.InstancedMesh(new T.SphereGeometry(1,5,4),
    new T.MeshPhongMaterial({color:0xb0e4e2, transparent:true, opacity:.63, depthWrite:false}),48);
  drops.visible = false;
  drops.frustumCulled = false;
  root.add(drops);
  return {root,head,trunk,neck,arms,shadow,hair,drops};
}

const drop = new T.Matrix4();
function runoff(e) {
  const { drops, brace } = e;
  drops.visible = brace > .14 && brace < 1.45;
  if (!drops.visible) return;
  let n = 0;
  for (let i=0;i<drops.instanceMatrix.count;i++) {
    const age = brace - .14 - (i%19)*.053;
    if (age <= 0 || age > .45) continue;
    const y = .01 + age*(1.3 + .85*sin(i*75)) - 4.9*age*age;
    if (y < 0) continue;
    const x = (i%2 ? 1 : -1)*(.34 + .22*age + .098*sin(58*i));
    drop.makeScale(.006, .018+.021*age, .006);
    drop.setPosition(x, y, age*(.47+cos(i*67)));
    drops.setMatrixAt(n++,drop);
  }
  drops.count = n;
  drops.instanceMatrix.needsUpdate = true;
}

const axis = new V(), pole = new V(), delta = new V();
function link(obj, from, to) {
  delta.subVectors(to,from);
  obj.position.copy(from);
  obj.scale.y = delta.length();
  obj.quaternion.setFromUnitVectors(down,delta.normalize());
}

export function swimPose(e, camera, t, rise, strike = 0, variant = 0) {
  const { trunk, head, shadow, neck, walk, height } = e;
  runoff(e);
  const flex = sin(walk);
  const lift = smoothstep(rise,.04,.88);
  const x = .035*flex*rise;
  const y = height + .28 + .039*Math.abs(flex);
  shadow.material.opacity = .9;
  shadow.visible = e.ashore > .68;
  trunk.position.set(x,y - .44*(1-lift),-.24);
  trunk.rotation.set(.065-.16*lift, .09*flex, .043*flex);
  head.position.set(x+.02*sin(t*2.5), height-.013+.024*sin(t*3.7)+lift*(.886+.067*cos(2*walk)) + strike*.55, .053+strike*.07);
  link(neck,trunk.position,head.position);
  if (e.chasing || strike) head.lookAt(camera.position);
  else head.rotation.set(-.11,.24*sin(t*2.4),0);
  head.rotateZ(.081+.09*sin(t*2.1) + (PI-.53)*smoothstep(rise,.3,1) + strike*[.12,-1.04,.55][variant]);
  for (const {lock,anchor,s} of e.hair) {
    lock.position.copy(anchor).applyQuaternion(head.quaternion).add(head.position);
    lock.rotation.set(.13+.11*sin(t*3+s) + .27*(1-lift),0,.095*sin(3*t+anchor.y*9)+s*.064);
    lock.scale.y = T.MathUtils.clamp((lock.position.y-height+.08)/.76,.62,1);
  }
  for(const {s,upper,lower,joint,wrist,base,shade} of e.arms) {
    const stride = walk + (s>0 ? PI : 0);
    const plant = Math.max(0,sin(stride));
    base.copy(trunk.position);
    base.x += .188*s;
    wrist.position.set(s*(.404+.12*plant-.16*strike),
      height+.015 + plant*.196 - (1-lift)*.257 + strike*(variant===1 && s>0 ? .65 : 1.02),
      .035 - .42*cos(stride) + strike*.21);
    const reach = smoothstep(e.brace, s>0 ? .19 : 0, s>0 ? .45 : .26);
    const planted = reach*(1-smoothstep(e.brace,1.12,1.56));
    wrist.position.x = lerp(wrist.position.x,s*.43,planted);
    wrist.position.y = lerp(wrist.position.y,.084,planted) + .346*sin(PI*reach);
    wrist.position.z = lerp(wrist.position.z,.35+s*.053-.52*e.ashore,planted);
    shade.visible = shadow.visible || planted>.98;
    shade.position.set(wrist.position.x,.006,wrist.position.z+.113);
    shade.material.opacity = .91 - .76*plant*(1-planted);
    wrist.rotation.set(-.29*plant*(1-planted)-1.25*strike-.38*sin(PI*reach),
      s*(.17+.24*plant)*(1-planted),.095*s*(1-planted));
    // 두 관절 역기구학. 팔꿈치가 바깥으로 들려도 손목과 어깨는 끊기지 않는다.
    axis.subVectors(wrist.position,base);
    const d = axis.length();
    axis.normalize();
    pole.set(s,.21+.58*lift,-.48).addScaledVector(axis,-pole.dot(axis)).normalize();
    joint.position.lerpVectors(base,wrist.position,.5).addScaledVector(pole,Math.sqrt(Math.max(0,.54**2-d*d*.25)));
    link(upper,base,joint.position);
    link(lower,joint.position,wrist.position);
  }
}
