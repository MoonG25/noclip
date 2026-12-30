import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 정면은 +Z. 위아래 턱을 같은 치열 곡선에서 잘라 내되 아래턱만 귀 아래 축을 따라 열린다.
const {sin, cos, exp, abs, pow, PI} = Math;
const clamp = x => Math.max(0, Math.min(1, x));
const bell = (x, w) => exp(-((x / w) ** 2));
const seam = a => -0.097 + 0.067 * sin(a) ** 2 + 0.009 * sin(a) + 0.002 * sin(a * 7);
const arch = a => Math.sqrt(clamp((cos(a) - 0.37) / 0.63));

function patch(cols, rows, fn) {
  const xyz = [], colors = [], index = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const [x, y, z, r, g, b] = fn(i / cols, j / rows);
      xyz.push(x, y, z);
      colors.push(r,g,b);
      const k = j * (cols+1) + i;
      if (i && j) index.push(k-cols-2,k-cols-1,k, k-cols-2,k,k-1);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors,3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

function join(parent, parts, material) {
  const mesh = new T.Mesh(mergeGeometries(parts), material);
  parts.forEach(g=>g.dispose());
  parent.add(mesh);
  return mesh;
}

// 얼굴의 가로 단면. 각진 뺨, 처진 관자놀이, 콧대와 눈 밑 홈을 한 표면으로 잇는다.
function skull(lower) {
  return patch(104, lower ? 24 : 62, (u,v)=>{
    const a = (u-0.5)*2*PI, s = sin(a), c = cos(a);
    const q = lower ? 1-v : v;
    const lip = seam(a) + (lower ? -0.020 : 0.027) * arch(a);
    const y = lip + ((lower ? -0.186 : 0.202)-lip)*q;
    const r = lower ? Math.sqrt(Math.max(0, 1-q**3)) * (1-0.12*q)
                    : Math.sqrt(Math.max(0,1-pow(clamp((y-0.04)/0.162),2.25)));
    const x = (0.148 + 0.009*bell(y+0.018,0.036)-0.017*bell(y-0.061,0.041))*r*s;
    const x0 = x-0.004*sin(22*y), d = abs(x0);
    const h = y - (x0 > 0 ? 0.020 : 0.029) - 0.09*(d-0.06);
    const front = clamp(3*c);
    const orbit = bell(d-0.060,0.041)*bell(h,0.034);
    const brow = bell(d-0.056,0.05)*bell(h-0.034,0.017);
    const nose = bell(x0,0.018)*bell(y-0.014,0.058);
    const wing = bell(d-0.014,0.010)*bell(y+0.026,0.013);
    const nostril = bell(d-0.012,0.006)*bell(y+0.030,0.006);
    const fold = bell(d-0.047+(y+0.041)*0.79,0.008)*bell(y+0.046,0.029);
    const cheek = bell(d-0.091,0.039)*bell(y+0.018,0.023);
    const corner = bell(abs(a)-1.135,0.113)*bell(q,0.085);
    const lipEdge = bell(q-0.026,0.034)*arch(a);
    const shape = 0.018*brow - 0.040*orbit + 0.038*nose + 0.018*wing - 0.016*nostril
      + 0.017*cheek - 0.014*fold + 0.010*lipEdge - 0.009*corner;
    const grain = sin(231*x0+sin(388*y))*cos(170*y+sin(164*x0));
    const groove = sin(344*y+11*s)*bell(d-0.073,0.052)*bell(h+0.035,0.019);
    const streak = bell(h+0.044,0.031)*bell(d-0.055,0.028)*
      (0.5+0.5*sin(594*x+5*sin(y*32)+0.7*sin(x*192)));
    const crease = sin(460*y + 7*sin(40*x) + 31*x)*bell(h-0.058,0.029)*bell(x,0.088);
    const z = (0.156 - 0.007*q)*c*r + 0.012 - (lower ? -0.039 : 0.023)*q +
      front*(shape + 0.0018*grain+0.0024*groove+0.0016*crease-0.004*streak);
    const tint = (0.007 + 0.003*grain + 0.001*groove + 0.001*crease) *
      (1-clamp(1.54*orbit))*(1-0.95*nostril)*(1-0.87*fold)*(1-0.91*corner)*
      (0.86+0.7*brow+0.55*cheek)*(1-0.88*streak);
    return [x + 0.005*sin(q*4),y,z,tint*(0.97+lipEdge*1.24),tint*(1-0.56*lipEdge),tint*(1-0.42*lipEdge)];
  });
}

// 치아를 잇몸의 곡률에 맞춰 개별 가공한다. 치경부와 사이 면은 빛을 덜 받는다.
function enamel(lower) {
  const parts = [];
  const n = lower ? 16 : 15;
  for (let i=0; i<n; i++) {
    const k = i-(n-1)/2;
    const a0 = (k + 0.09*sin(13*i) + (lower ? 0.14 : 0))*2.14/n;
    const bend = 0.005*sin(7.33*i);
    const length = (lower ? 0.025 : 0.031) * (0.98+0.11*sin(1.93*i)) * arch(a0);
    const root = seam(a0) + (lower ? -0.026 : 0.031)*arch(a0);
    const half = (1.055 - 0.045*abs(a0)) * 1.055/n;
    parts.push(patch(10,6,(u,v)=>{
      const t = lower ? v : 1-v;
      const edge = Math.min(1, t*5, (1-t)*6);
      const phi = 2*PI*(u-0.5);
      const a = a0+half*(sin(phi)*(0.8+0.2*edge)+t*bend*34);
      const y = root + (lower ? 1 : -1) * t * (length + 0.0017*sin(4*phi+i*6) - 0.002*sin(phi)**4);
      const z = 0.148*cos(a)+0.009+0.009*cos(phi)+(lower ? -0.006 : 0)+bend*t;
      const shade = (0.15+0.85*clamp(1.3*cos(phi))) * (0.46+0.54*sin(PI*t*0.83)) *
        (0.96 - 0.56*abs(a)) * (lower ? 0.59 : 1)*(0.81+0.15*sin(i*1.72));
      return [0.142*sin(a),y,z,shade,shade*(0.84+0.10*t),shade*(0.55+0.23*t)];
    }));
  }
  return parts;
}

// 흰자위의 위쪽을 눈꺼풀로 가리고, 동공보다 작은 반사광을 따로 고정한다.
function eyes() {
  return [-1,1].map(s=>patch(40,24,(u,v)=>{
    const x = (2*u-1), radius = s<0 ? 0.025 : 0.023;
    const f = clamp(1-x**2)**0.74;
    const y = f * ((v-0.5)*0.027 - 0.0025);
    const iris = Math.hypot(x*radius+0.001*s,y-0.001);
    const rim = clamp(1.6-abs(x)*1.45)*Math.min(1,0.12+v*4,0.17+(1-v)*2.4);
    const glint = bell(x*radius+0.003,0.0028)*bell(y-0.004,0.0028);
    const b = (0.003+clamp((iris-0.011)/0.004)*0.17)*rim+glint*2.5;
    return [s*0.060+radius*x, (s<0 ? 0.029 : 0.020)+y+0.003*x*s,
      0.148-0.014*x*x-0.013*s*x-0.25*abs(y), b*0.93,b*0.96,b];
  }));
}

export function buildMask(neck) {
  // 회전축을 귀 뒤에 둬서 아래를 내려다볼 때에도 목이 입 안을 가리지 않는다.
  const head = new T.Group();
  head.position.z = 0.104;
  head.scale.set(0.93, 1.06, 1);
  neck.add(head);
  const skin = new T.MeshPhongMaterial({
    vertexColors:true, specular:0x0d0d0e, shininess:35, side:T.DoubleSide
  });
  const bone = new T.MeshBasicMaterial({vertexColors:true, fog:false,side:T.DoubleSide});
  const glass = bone.clone();
  const jaw = new T.Group();
  const hinge = new T.Vector3(0,-0.039,0.011);
  head.add(jaw);
  jaw.position.copy(hinge);
  const mount = new T.Group();
  mount.position.copy(hinge).multiplyScalar(-1);
  jaw.add(mount);
  join(head, [skull(false)], skin);
  join(mount, [skull(true)], skin);
  join(head,enamel(false),bone);
  join(mount,enamel(true),bone);
  join(head,eyes(),glass);
  // 입 안쪽은 두 치열 뒤를 잇는다. 턱이 열려도 배경이 비치지 않는다.
  const throat = patch(72,1,(u,v)=>{
    const a = (u-0.5)*2*PI;
    const y = seam(a) + (v-0.5)*0.096;
    return [0.137*sin(a),y,0.129*cos(a)+0.009,0,0,0];
  });
  const throatSurface = new T.Mesh(throat,new T.MeshBasicMaterial({color:0x060303,side:T.DoubleSide}));
  head.add(throatSurface);
  const base = throat.attributes.position;
  const start = base.array.slice();
  const point = new T.Vector3();
  let previous = -1;
  function pose(gape, light = 1) {
    const theta = 0.017+0.87*gape;
    if (Math.abs(theta-previous)>0.0005) {
      previous = theta;
      jaw.rotation.set(theta, -0.055*gape, 0.009+0.046*gape);
      jaw.position.z = hinge.z + 0.063*gape;
      jaw.position.y = hinge.y - 0.027*gape;
      jaw.updateMatrix();
      for (let i=0;i<=72;i++) {
        point.fromArray(start,i*3).sub(hinge).applyMatrix4(jaw.matrix);
        base.setXYZ(i,point.x,point.y,point.z);
      }
      base.needsUpdate = true;
    }
    bone.color.setScalar(light);
    glass.color.setScalar(light*1.13);
  }
  pose(0);
  return pose;
}
