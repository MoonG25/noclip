import * as T from 'three';
import { buildMask } from './smilerMask.js';

// 정면 원화의 좌표에 맞춘 두상 단면. 위에서부터 높이, 반폭, 안면 깊이, 뒤통수 깊이, 중심선.
// 눈과 치아를 그린 평면을 세우지 않고, 관자놀이에서 뒤통수까지 닫힌 단면을 쌓는다.
const profiles = [
  [-54, 0, 0, 0, 621], [-41, 100, 112, 128, 621], [0, 196, 208, 258, 620],
  [70, 278, 328, 380, 620], [156, 324, 402, 433, 619], [300, 356, 447, 474, 620], [424, 350, 466, 471, 629],
  [496, 343, 469, 448, 633], [559, 343, 437, 410, 635], [678, 338, 457, 358, 635],
  [771, 309, 448, 272, 634], [840, 294, 438, 189, 635], [923, 280, 442, 53, 638],
  [978, 255, 430, -61, 639], [1042, 210, 431, -148, 641],
  [1113, 120, 396, -235, 641], [1146, 0, 317, -317, 642],
];
const { cos, sin, exp, abs, PI } = Math;
const bell = (x, scale) => exp(-((x / scale) ** 2));
const smooth = T.MathUtils.smoothstep;
const mix = T.MathUtils.lerp;
const size = 1254;
const lip = [[492,918],[536,922],[589,925],[648,927],[698,924],[745,909],[787,883],[828,861]];

function sample(curve, x, col) {
  let i = 1;
  while (i < curve.length - 1 && x > curve[i][0]) i++;
  const a = curve[i-1], b = curve[i];
  return mix(a[col], b[col], T.MathUtils.clamp((x-a[0]) / (b[0]-a[0]), 0, 1));
}

// 양안의 중심, 눈꺼풀, 콧날과 콧볼, 인중, 양쪽 입꼬리의 높이가 서로 다르다.
function anatomy(x, y) {
  const d = abs(x-636);
  const u = x - (x < 636 ? 476 : 792), v = y - 559;
  const socket = bell(u,113) * bell(v-7,77);
  const lid = bell(u,69) * bell(v-6,31);
  const brow = bell(u,139) * bell(v+77+0.12*u,39);
  const nose = bell(x-640,55) * bell(y-674,121);
  const tip = bell(x-645,50) * bell(y-753,46);
  const wing = bell(d-57,32) * bell(y-772,34);
  const nostril = bell(d-48,17) * bell(y-792,11);
  const cheek = bell(d-215,81) * bell(y-690,82);
  const hollow = bell(d-244,49) * bell(y-815,100);
  const fold = bell(d-98-0.76*(y-785),17) * bell(y-850,94);
  const seam = y - sample(lip,x,1);
  const mouth = bell(x-651,149);
  const teeth = bell(x-659,99) * bell(seam+10,15);
  const glint = bell(u,19)*bell(v+5,17);
  const line = bell(u,81)*bell(v-49,12);
  const z = 34*brow - 43*socket + 37*lid - 8*line + 81*nose + 78*tip + 53*wing - 28*nostril
    + 54*cheek - 22*hollow - 14*fold - 9*bell(x-643,16)*bell(y-849,39)
    + mouth*(22 + 15*bell(seam+24,21) + 18*bell(seam-24,20) - 10*bell(seam,10))
    + 22*bell(d,119)*bell(y-1056,61);
  return { z, socket, lid, teeth, glint, fold, nostril };
}

function faceGeometry() {
  const xyz = [], uv = [], colors = [], index = [], smile = [], jaw = [], lights = [], sides = [];
  // 앞면에 더 많은 단면을 배정한다. 위아래 입술 사이에는 뒤로 접히는 구강 내벽을 둔다.
  const cols = 142, upper = 104, lower = 26, lining = 4;
  const rows = upper + lower + lining;
  for (let j=0; j<=rows; j++) {
    const top = j <= upper, inner = !top && j < upper + lining;
    const hinge = T.MathUtils.clamp((j-upper)/lining, 0, 1);
    const y0 = top ? mix(-54,926,j/upper) : inner ? 926 : mix(926,1146,(j-upper-lining)/lower);
    // 중앙의 정점을 양쪽에 하나씩 둬 손이 벌어질 때만 이음매가 열린다.
    for (let i=0; i<=cols+1; i++) {
      const left = i<=cols/2;
      const f = 2*(left ? i : i-1)/cols - 1;
      const seam = .044*sin(y0*.039) + .021*sin(y0*.17);
      const a = f * (1.89 + (PI-1.89)*f**4) + seam*bell(f,.09);
      sides.push(left ? -1 : 1);
      const s = sin(a), c = cos(a);
      const front = smooth(c,0.01,0.5);
      const x0 = 638 + s*279;
      const opening = (1-smooth(abs(x0-655),94,163))*front;
      const offset = sample(lip,x0,1)-926;
      const y = y0 + front * offset * bell(y0-926,125);
      const width = sample(profiles,y,1);
      const x = sample(profiles,y,4) + width*s;
      const zFront = sample(profiles,y,2), zBack = sample(profiles,y,3);
      const m = anatomy(x,y);
      const cheek = bell(x0-814,58) + 0.78*bell(x0-500,53);
      const pull = cheek * bell(y0-926,106) * front;
      const mass = 0.5*(zFront-zBack) + 0.5*(zFront+zBack)*c;
      const curve = 56*c*(1-c)*front;
      const depth = mass + curve + front*m.z;
      const oral = inner ? sin(PI*hinge)*opening : 0;
      const xLocal = x-635;
      const eyelid = bell(abs(x-634)-158,74)*bell(y-561,50)*front;
      const yLocal = (559-y)*(1 - 0.12*(1-smooth(y,182,486)) + 0.28*eyelid);
      xyz.push(xLocal, yLocal, depth - 38*oral);
      // 입꼬리 근육이 먼저 끌어올리는 쪽과 늦게 따라오는 쪽의 높이 차.
      smile.push(pull*(x<635 ? -34 : 26), pull*(x<635 ? 46 : 25), -21*pull);
      // 턱관절의 회전축은 귀 앞이다. 아랫입술에서 턱끝까지 회전량을 연속적으로 섞는다.
      const chin = smooth(y0,926,1067);
      const weight = hinge * mix(opening, 1, chin) * smooth(c,-0.15,0.65);
      const angle = 0.064*weight;
      const dy = yLocal+124, dz = depth-48;
      jaw.push(-3*weight, dy*(cos(angle)-1)-dz*sin(angle)-7*weight, dy*sin(angle)+dz*(cos(angle)-1));
      const shadow = (0.016 + 0.984*smooth(c,0.055,0.74)) *
        (1-0.91*smooth(y,1041,1146)) * smooth(y,72,442);
      const pigment = shadow*(1-0.92*m.socket+0.96*m.lid)*(1-0.57*m.fold)*(1-0.88*m.nostril);
      const tint = inner && opening > 0 ? pigment*0.009 : pigment;
      colors.push(tint*0.78,tint*0.87,tint*0.96);
      lights.push(front*m.lid, front*m.glint, inner ? 0 : front*m.teeth);
      uv.push(x/size, 1-Math.max(0,y)/size);
      const k = j*(cols+2)+i;
      if (i && j && i!==cols/2+1) index.push(k-cols-3,k,k-cols-2, k-cols-3,k-1,k);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setIndex(index);
  geometry.setAttribute('position', new T.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors,3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute('reflectors', new T.Float32BufferAttribute(lights,3));
  geometry.setAttribute('flapSide',new T.Float32BufferAttribute(sides,1));
  geometry.computeVertexNormals();
  const normal = geometry.attributes.normal;
  const n = new T.Vector3();
  for (let j=0; j<=rows; ++j) {
    const k = j*(cols+2)+cols/2;
    n.fromBufferAttribute(normal,k).add(new T.Vector3().fromBufferAttribute(normal,k+1)).normalize();
    normal.setXYZ(k,n.x,n.y,n.z);
    normal.setXYZ(k+1,n.x,n.y,n.z);
  }
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = [smile,jaw].map(points=>new T.Float32BufferAttribute(points,3));
  return geometry;
}

// 두 손이 실제로 집은 정점을 고정한다. 근처만 먼저 늘어나다가, 마디에 힘이
// 들어갈 때 찢어지는 경계가 퍼진다. 떨어져 나온 부분은 손가락 아래로 접힌다.
const pullSkin = `
  #include <morphtarget_vertex>
  vLift = vec3(0.);
  if (peel > 0.) {
    vec3 unit = vec3(.000319,.000291,.000308);
    vec3 p = transformed*unit + vec3(0.,0.,.063);
    vec3 pin = flapSide<0. ? pinLeft : pinRight;
    vec4 tug = flapSide<0. ? tugLeft : tugRight;
    vec3 r = p-pin;
    float force = min(1.,tug.w);
    float pleat = sin(146.*r.x+1.3*sin(19.*r.y))+.39*sin(201.*r.y+17.*r.x);
    float fiber = sin(373.*r.x+73.*r.y+pleat);
    float dist = length(r*vec3(1.33,.83,.79));
    float rag = dist*(1.+.079*pleat+.052*fiber);
    float front = .012 + .274*force*force;
    float tension = 1.-smoothstep(front*.42,front+.051,rag);
    float loose = smoothstep(.35,.88,force);
    float weight = mix(tension,1.,loose);
    // 광대는 먼저 끌려가고, 눈꺼풀과 이마는 한 박자 늦게 떨어진다.
    float hinge = smoothstep(-.050,.002,p.y) * (1.-smoothstep(.49,.88,force));
    weight *= 1.-.96*hinge;
    float fold = loose*smoothstep(.002,.067,dist);
    // 이마와 턱은 아래로 늘어지고 볼의 주름은 손끝에 모인다.
    vec3 hanging = vec3(.6*r.x+.005*pleat + flapSide*.16*r.y,
        -.94*length(r*vec3(.6,1.,.53)) + .002*fiber,
        .11*r.z + .012*pleat + .021*sin(28.*r.y + 17.*peel));
    vec3 relative = mix(r,hanging,fold*(1.-.96*hinge));
    float pinch = smoothstep(.0,.075,force)*(1.-smoothstep(.006,.052,dist));
    relative.xy *= 1.-.39*pinch;
    relative.z += .011*pinch*sin(dist*120.);
    p = pin + tug.xyz*weight + relative;
    vLift = vec3(fold, weight*force, rag);
    transformed = (p-vec3(0.,0.,.063))/unit;
  }
`;

function skinMaterial(map, reflection, peel, grips) {
  const skin = new T.MeshPhongMaterial({
    map, vertexColors: true, specular: 0x131517, shininess: 31, side: T.DoubleSide,
  });
  skin.onBeforeCompile = shader => {
    shader.uniforms.reflection = reflection;
    shader.uniforms.peel = peel;
    shader.uniforms.pinLeft = {value:grips[0].pin};
    shader.uniforms.pinRight = {value:grips[1].pin};
    shader.uniforms.tugLeft = {value:grips[0].tug};
    shader.uniforms.tugRight = {value:grips[1].tug};
    shader.vertexShader = `
      attribute vec3 reflectors;
      attribute float flapSide;
      uniform vec3 pinLeft, pinRight;
      uniform vec4 tugLeft, tugRight;
      uniform float peel;
      varying vec3 vLift;
      varying vec3 vReflectors;
    ` + shader.vertexShader.replace('#include <morphtarget_vertex>', pullSkin).replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vReflectors = reflectors;
    `);
    shader.fragmentShader = `
      uniform float reflection;
      uniform float peel;
      varying vec3 vLift;
      varying vec3 vReflectors;
    ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 pigment = diffuseColor.rgb;
      vec3 skinIllumination = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse)
                     / max(pigment, vec3(0.001));
      float peak = max(max(skinIllumination.r, skinIllumination.g), skinIllumination.b);
      vec3 shine = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
      vec3 pale = mix(pigment, vec3(dot(pigment, vec3(.28,.60,.12))), .43);
      vec3 diffuseSkin = pale * skinIllumination / (1.15 + 1.46 * peak);
      float farSignal = smoothstep(1.1,4.9,length(vViewPosition));
      float glint = pow(max(vReflectors.y,0.0), mix(5.0,1.75,farSignal));
      float wetness = 1.1*vReflectors.x + 2.65*vReflectors.z;
      outgoingLight = diffuseSkin + shine * (.35 + vReflectors.x) / (1.0+18.0*peak)
                    + reflection * (pale * wetness + vec3(.45,.49,.51)*glint
                    + farSignal * vec3(.18,.17,.145) * vReflectors.z);
      if (peel > 0.) {
        float fold = vLift.x;
        float pull = vLift.y;
        float strip = sin(vMapUv.x*312.+1.8*sin(46.*vMapUv.y));
        float vein = sin(vMapUv.x*691.+4.*strip);
        if (!gl_FrontFacing && fold < .03) discard;
        if (vLift.z > .38 - .191*fold + .009*strip) discard;
        float ridge = smoothstep(.11,.54,pull)*(1.-smoothstep(.55,.98,pull));
        float lit = .33 + .67*smoothstep(.0,1.7,peak);
        vec3 inside = vec3(.118,.032,.017)*(.81+.32*strip+.16*vein);
        vec3 paleFold = .032*vec3(1.,.72,.55) + pale*.51;
        vec3 scrap = mix(inside,paleFold,gl_FrontFacing ? .63 : .09);
        vec3 exposed = outgoingLight + .078*pale*sin(peel*3.141593);
        outgoingLight = mix(exposed,scrap*lit,smoothstep(.0,.75,fold));
        outgoingLight += ridge*vec3(.138,.052,.032)*lit;
        outgoingLight *= 1.-smoothstep(.886,.99,peel);
      } else if (!gl_FrontFacing) discard;
      #include <opaque_fragment>
    `);
  };
  return skin;
}

// 귀의 뒤편을 관자놀이에 묻고 귓바퀴만 측면으로 돌출시킨다.
function earGeometry(side) {
  const ear = new T.SphereGeometry(1, 20, 16);
  const p = ear.attributes.position, uv = ear.attributes.uv;
  const colors = [];
  for (let i=0; i<p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const dx = 61*x + side*(362 + 22*y);
    const px = 635 + dx, py = 677 - 143*y;
    p.setXYZ(i, dx * .9, 559-py, 25 + z*43 - side*x*22);
    uv.setXY(i, px/size, 1-py/size);
    const b = .15*smooth(z,0,1);
    colors.push(b,b,b);
  }
  ear.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  ear.setAttribute('reflectors', new T.BufferAttribute(new Float32Array(p.count*3),3));
  ear.setAttribute('flapSide',new T.BufferAttribute(new Float32Array(p.count).fill(side),1));
  ear.computeVertexNormals();
  return ear;
}

export function buildHead(neck, grips) {
  const head = new T.Group();
  head.position.z = 0.063;
  head.scale.set(0.000319, 0.000291, 0.000308);
  neck.add(head);
  const reflection = {value:1};
  const peel = {value:0};
  const inner = new T.Group();
  inner.name = 'smiler-inner';
  inner.visible = false;
  neck.add(inner);
  const pose = buildMask(inner);
  let missing = false;
  const map = new T.Texture();
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 2;
  const skin = skinMaterial(map, reflection, peel, grips);
  const face = new T.Mesh(faceGeometry(),skin);
  face.name = 'smiler-face';
  const vertices = face.geometry.attributes.position;
  const local = new T.Vector3();
  for (const grip of grips) {
    const cheek = new T.Vector3(.059*grip.side,grip.side<0 ? -.077 : -.069,.177);
    let closest = Infinity;
    for (let i=0; i<vertices.count; ++i) {
      local.fromBufferAttribute(vertices,i).multiply(head.scale).add(head.position);
      const d = local.distanceToSquared(cheek);
      if (d<closest) {
        closest = d;
        grip.vertex = i;
        grip.pin.copy(local);
      }
    }
  }
  head.add(face);
  for (const s of [-1,1]) head.add(new T.Mesh(earGeometry(s),skin));

  // 게임 시작 시 한 번만 읽고 재시작과 레벨 이동 때 같은 리그와 재질을 사용한다.
  if (typeof document !== 'undefined') {
    const url = new URL('../../../assets/horror/smiler-skin.jpg',import.meta.url);
    new T.ImageLoader().load(url.href, image => {
      map.image = image;
      map.needsUpdate = true;
    }, undefined, () => {
      // 외부에서 일부 파일만 복사한 경우에도 어둠 속 위치 단서는 유지한다.
      neck.remove(head);
      for (const part of head.children) part.geometry.dispose();
      skin.dispose();
      map.dispose();
      missing = true;
      inner.visible = true;
      inner.scale.setScalar(1);
      inner.position.set(0,0,0);
      pose(0,.48);
    });
  }

  return (open, light = 1, tension = 0, stage = 0) => {
    // 안쪽 두개골은 피부가 남아 있는 동안 턱과 눈이 뚫고 나오지 않게 안으로 당긴다.
    const release = smooth(stage,.535,.80);
    inner.visible = missing || stage > .232;
    head.visible = !missing && stage < .99;
    if (inner.visible) {
      const stretch = missing ? 1 : release;
      inner.scale.set(.753+.247*stretch, .774+.226*stretch, .743+.257*stretch);
      inner.position.set(0,-.014*(1-stretch),-.008*(1-stretch));
      pose(open*stretch, missing && !stage ? light*.48 : light);
    }
    if (!head.visible) return;
    peel.value = stage;
    face.morphTargetInfluences[0] = tension;
    face.morphTargetInfluences[1] = open;
    if (stage>0) {
      for (const grip of grips) face.getVertexPosition(grip.vertex,grip.pin).multiply(head.scale).add(head.position);
    }
    reflection.value = light;
  };
}
