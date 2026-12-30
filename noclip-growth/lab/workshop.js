// NOCLIP 성장판 준비실 전용 · 정적 소품은 같은 형태와 재질마다 한 번만 그린다.
import * as T from 'three';

export function workshop() {
  const scene = new T.Scene();
  scene.background = new T.Color(0x101b19);
  scene.fog = new T.FogExp2(0x182525, .042);
  const cube = new T.BoxGeometry(), rod = new T.CylinderGeometry(1, 1, 1, 24);
  const plane = new T.PlaneGeometry(), batches = new Map(), solids = new Map(), surfaces = new Set();
  let seed = 314;
  const random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
  function texture(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    surfaces.add(t);
    return t;
  }
  const materials = new Set();
  function material(o, glow = false) {
    const m = glow ? new T.MeshBasicMaterial(o) : new T.MeshLambertMaterial(o);
    materials.add(m);
    return m;
  }
  function solid(color) {
    if (color.isMaterial) return color;
    if (!solids.has(color)) solids.set(color, material({color}));
    return solids.get(color);
  }
  function mesh(parent, geo, m, x, y, z, w, h, d, rx=0, ry=0, rz=0) {
    const o = new T.Object3D();
    o.position.set(x,y,z); o.rotation.set(rx,ry,rz); o.scale.set(w,h,d);
    parent.add(o);
    const mat = solid(m);
    if (!batches.has(mat)) batches.set(mat, new Map());
    const groups = batches.get(mat);
    if (!groups.has(geo)) groups.set(geo, []);
    groups.get(geo).push(o);
    return o;
  }
  function group(parent,x,y,z,yaw=0) {
    const g = new T.Group();
    g.position.set(x,y,z); g.rotation.y=yaw; parent.add(g);
    return g;
  }
  function box(parent,m,x,y,z,w,h,d,...r) {
    return mesh(parent,cube,m,x,y,z,w,h,d,...r);
  }
  function pipe(parent,m,x,y,z,r,h,...angles) {
    return mesh(parent,rod,m,x,y,z,r,h,r,...angles);
  }
  function slab(parent,m,x,y,z,w,h,...r) {
    return mesh(parent,plane,m,x,y,z,w,h,1,...r);
  }
  function print(p, x,y,z,w,h,text,fg='#edd8a6',bg='#172d26',angle=0) {
    const map = texture(640,Math.max(40,Math.round(640*h/w)),(c,W,H)=>{
      c.fillStyle=bg; c.fillRect(0,0,W,H);
      c.textBaseline='middle'; c.textAlign='center'; c.fillStyle=fg;
      c.font='bold '+Math.min(H*.64,W*.91/text.length)+'px "Malgun Gothic",monospace';
      c.fillText(text,W/2,H*.51,W*.94);
    });
    return slab(p,material({map},true),x,y,z,w,h,0,0,angle);
  }
  const spot = texture(128,128,c=>{
    const g = c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'white');g.addColorStop(.28,'#ffffff6a');g.addColorStop(1,'#ffffff00');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  const shade = material({map:spot, transparent:true, opacity:.92, depthWrite:false, color:0},true);
  const shadow = (parent,x,y,z,w,d) => slab(parent,shade,x,y,z,w,d,-Math.PI/2);
  function lamp(parent,x,y,z,color,power,radius,size) {
    const light = new T.PointLight(color,power,radius,1.65);
    light.position.set(x,y,z);parent.add(light);
    const m = new T.SpriteMaterial({color,map:spot,opacity:.32,blending:T.AdditiveBlending,depthWrite:false});
    materials.add(m);
    const glow = new T.Sprite(m);
    glow.scale.set(size,size,1); light.add(glow);
    return light;
  }
  const instanced = [];
  function bake() {
    scene.updateMatrixWorld(true);
    for (const [mat, geometries] of batches) for (const [geo,objects] of geometries) {
      const m = new T.InstancedMesh(geo,mat,objects.length);
      objects.forEach((o,i)=>{m.setMatrixAt(i,o.matrixWorld);o.removeFromParent()});
      scene.add(m);
      instanced.push(m);
    }
    batches.clear();
  }
  function dispose() {
    for (const a of [cube,rod,plane,...materials,...surfaces,...instanced]) a.dispose();
    scene.clear();
  }
  return {scene,random,texture,material,group,box,pipe,slab,print,lamp,shadow,bake,dispose};
}

// 회벽의 습기 자국, 타일 줄눈, 형광등 아래의 바랜 페인트를 한 번 구워 쓴다.
export function roomSurfaces({texture,material,random}) {
  const make = (cols,rows,wall=false) => material({map:texture(1024,wall?384:1024,(c,w,h)=>{
    for (let i=0;i<cols;i++) for(let j=0;j<rows;j++) {
      const x=i*w/cols,y=j*h/rows;
      c.fillStyle=wall ? (j<rows*.5?'#ada986':'#477167') : (i+j)%2?'#666961':'#858777';
      c.fillRect(x,y,w/cols+1,h/rows+1);
      c.fillStyle='rgba(12,13,9,'+random()*.18+')';
      c.fillRect(x,y,w/cols+1,h/rows+1);
      c.strokeStyle='#161c1955';c.strokeRect(x,y,w/cols,h/rows);
    }
    for(let i=0;i<750;i++) {
      c.fillStyle=random()>.2?'#1619160d':'#eddeba0d';
      c.fillRect(random()*w,random()*h,random()*6+1,random()*85);
    }
    const data=c.getImageData(0,0,w,h);
    for(let i=0;i<data.data.length;i+=4){
      const t=(random()-.5)*30;
      for(let n=0;n<3;n++)data.data[i+n]+=t;
    }
    c.putImageData(data,0,0);
    for(let pass=0;pass<2;pass++){
      const g=c.createLinearGradient(0,0,pass?0:w,pass?h:0);
      g.addColorStop(0,'#050905dc');g.addColorStop(.12,'#0d100a20');g.addColorStop(.85,'#0d100a12');g.addColorStop(1,'#050905cc');
      c.fillStyle=g;c.fillRect(0,0,w,h);
    }
  })});
  return {wall:make(20,12,true), tile:make(20,20)};
}
