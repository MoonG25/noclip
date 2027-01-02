import { drawStone, stoneShader } from './masonry.js';
import { drawGrain, timberShader } from './timberGrain.js';
import * as T from 'three';
import { visibility } from './visibility.js';
import { instanceTable } from './instanceTable.js';
import { RNG } from '../core/rng.js';

export function texture(kind) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d'),
    r = new RNG(42),
    rnd = (a, b) => r.range(a, b);
  function rect(color, x, y, w, h) {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  }
  function oval(color, x, y, a, b, k = 0) {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, a, b, k, 0, 2 * Math.PI);
    g.fill();
  }
  rect('#f4f0ea', 0, 0, 512, 512);
  if (kind === 'stone' || kind === 'flagstone') {
    drawStone(kind,g,rnd);
  } else if (kind === 'banner') {
    rect('#68121f',0,0,512,512);
    for (let j = 0; j < 512; j += 64) {
      rect('#e9b14f33',j,0,10,512);
      for (let i = 0; i < 512; i += 40) oval('#ffd57552',j+32,i,5,10,-0.6);
    }
    for (const t of [10,26]) {
      g.strokeStyle = '#c79341';
      g.lineWidth = t === 10 ? 9 : 3;
      g.strokeRect(t,t,512-2*t,512-2*t);
    }
    for (const s of [-1,1]) {
      oval('#d5a95a',256+s*76,254,35,93,-s*0.72);
      oval('#68121f',256+s*98,268,21,76,-s*0.80);
      oval('#d5a95a',256+s*45,309,12,45,-s*0.9);
    }
    oval('#e7ba74',256,216,32,96);
    oval('#e7ba74',256,307,20,55);
    rect('#dfac50',178,276,156,13);
    for (let x=0; x<512; x++) rect('rgba(20,4,1,' + (0.24 + 0.22*Math.sin(x*0.072)) + ')',x,0,1,512);
  } else if (kind === 'paper') {
    for (let x = 0; x <= 512; x += 64) {
      rect('#a9906655', x - 1, 0, 2, 512);
      rect('#bfaf912b', x - 18, 0, 36, 512);
      for (let y = x % 128; y <= 512; y += 128) {
        for (const s of [-1, 1]) {
          for (let i = 0; i < 16; i++)
            oval('#71634580', x + s * 13 * Math.sin(i / 5), y - 18 + i * 3, 1.7, 2);
          for (let i = 0; i < 3; i++) oval('#766d4c9a', x + s * (10 + 4 * i), y + 12 * i - 9, 4, 9, s * 0.82);
        }
        for (let i = 0; i < 6; i++)
          oval('#9c6657aa', x + 6 * Math.cos(i * 1.05), y - 15 + 6 * Math.sin(i * 1.05), 5, 5);
        oval('#5b4234', x, y - 16, 3, 3);
      }
    }
  } else if (kind === 'wood') {
    drawGrain(g,rnd);
  } else if (kind === 'rug' || kind === 'knit') {
    for (let x = 0; x < 512; x += 4) rect('#6a403222', x, 0, kind === 'rug' ? 1 : 2, 512);
    for (let y = 0; y < 512; y += 6) rect('#6649321f', 0, y, 512, 1);
    if (kind === 'rug') for (let i = 0; i < 512; i += 128) rect('#8e675624', i, 0, 64, 512);
  } else if (kind.startsWith('portrait')) {
    const n = Number(kind.at(-1)), offset = [25,-11,-28][n];
    const x = 256+offset;
    rect('#34281d', 0, 0, 512, 512);
    oval(['#694e32','#472720','#414033'][n],256,240,223,224);
    oval(['#4d1720','#151a20','#28212b'][n],256,467,197,183);
    oval('#271917',x,196,117,134);
    for (let j=0; j<34; j++) {
      const a = j*Math.PI/17;
      oval(j%2 ? '#bba282' : '#eedcbb',x+118*Math.cos(a),313+25*Math.sin(a),19,26,-0.8);
      if (n !== 1) oval(n === 2 ? '#9f8368' : '#1e1513',x+112*Math.cos(a),189+109*Math.sin(a),24,28);
      oval('#a07a43',250+142*Math.cos(a),334+88*Math.sin(a),5,6);
    }
    const face = g.createLinearGradient(x-65,180,x+69,180);
    face.addColorStop(0,'#a07151');
    face.addColorStop(0.3,'#d5a67c');
    face.addColorStop(0.64,'#9e6449');
    face.addColorStop(1,'#3f251c');
    oval(face,x,206,80,87);
    oval('#341b19',x-4,249,21,4);
    oval('#52261e',x-4,219,11,6);
    oval('#c8996c',x-9,209,5,12);
    for (const s of [-1,1]) {
      oval('#5b3024',x+s*34,193,23,10,s*0.12);
      oval('#120d0c',x+s*34,193,17,6);
      oval('#fff0bf',x+s*34-4,192,2,2);
      oval('#33211d',x+s*34,179,26,4,s*0.16);
      if (n===1) oval('#25160e',x+s*22,240,28,7,s*0.28);
    }
    if (n===1) oval('#211712',x,99,122,34,-0.1);
    for (let i=0; i<3000; i++) oval('#18090414',rnd(0,512),rnd(0,512),rnd(1,12),1,rnd(-1,1));
  } else if (kind === 'shadow' || kind === 'light') {
    g.clearRect(0, 0, 512, 512);
    const grad = g.createRadialGradient(256, 256, 3, 256, 256, 255),
      v = kind === 'light' ? '255,235,202' : '0,0,0';
    for (const [a, t] of kind === 'light'
      ? [[0,1],[0.09,0.67],[0.19,0.34],[0.38,0.101],[0.65,0.014],[1,0]]
      : [[0,1],[0.23,0.94],[0.64,0.23],[1,0]])
      grad.addColorStop(a, 'rgba(' + v + ',' + t + ')');
    rect(grad, 0, 0, 512, 512);
  }
  const data = g.getImageData(0, 0, 512, 512),
    pixels = data.data;
  for (let i = 0; i < pixels.length; i += 4) {
    const n = rnd(-1, 1) * (kind === 'rug' ? 49 : kind === 'stone' ? 35 : 17);
    for (let j = 0; j < 3; j++) pixels[i + j] += n;
  }
  g.putImageData(data, 0, 0);
  const map = new T.CanvasTexture(c);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
// Opaque details share colour instances. Vertex UVs follow the actual world length of each face.
export function studio(root,holes,shadowMap) {
  const view=visibility(root,holes);
  let outdoors=false;
  function exterior(build) {
    outdoors=true;
    try { build(); } finally { outdoors=false; }
  }
  const batches = new Map(),
    dummy = new T.Object3D(),
    maps = new Map();
  if(shadowMap) maps.set('shadow',shadowMap);
  function tex(k) {
    if (!maps.has(k)) maps.set(k, texture(k));
    return maps.get(k);
  }
  function place(x, y, z, w, h, d, color, k = 'plain', angle = 0, tilt = 0, roll = 0) {
    if (!batches.has(k)) batches.set(k, { k, items: [] });
    dummy.position.set(x, y, z);
    dummy.rotation.set(tilt, angle, roll, 'YXZ');
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    batches.get(k).items.push([dummy.matrix.clone(), color, outdoors]);
  }
  const shade = (x, y, z, w, d, theta = 0) =>
    place(x, y, z, w, d, 1, 0x000000, 'shadow', theta, -Math.PI / 2);
  function halo(x, y, z, w, color = 0xffac58) {
    place(x,y,z,w*1.64,w*1.64,1,color,'halo');
  }
  let table;
  function finish(renderer) {
    const total=[...batches.values()].reduce((n,b)=>n+b.items.length,0);
    table=renderer && instanceTable(renderer,total);
    for (const { k, items } of batches.values()) {
      const round = k === 'ball' || k === 'column' || k === 'shade' || k === 'ring',
        plane = k === 'halo' || k === 'shadow' || k === 'light';
      const geo = plane
        ? new T.PlaneGeometry()
        : k === 'ball'
          ? new T.SphereGeometry(0.5, 8, 6)
          : k === 'ring' ? new T.TorusGeometry(0.475,0.025,4,24)
          : round
            ? new T.CylinderGeometry(k === 'shade' ? 0.31 : 0.5, 0.5, 1, 10)
            : new T.BoxGeometry();
      let mat;
      if(k==='chalice'){
        // Normalised profile, from the foot back down the inside of the cup.
        const silver=new T.LatheGeometry([[0,0],[.32,0],[.36,.024],[.149,.072],
          [.07,.105],[.061,.325],[.136,.366],[.083,.409],[.239,.46],[.374,.55],
          [.46,.69],[.477,.94],[.5,.979],[.491,1],[.45,.993],[.42,.74],
          [.34,.597],[.19,.524],[0,.505]].map(([x,y])=>new T.Vector2(x,y-.5)),16);
        geo.copy(silver);
        const tint=[];
        for(let i=0;i<geo.attributes.position.count;i++){
          const j=i%19,a=Math.floor(i/19)*Math.PI/8;
          const v=j>14?.17:j>10?1.45:(j===5||j===9?.28:.53)+.24*Math.cos(a*5+j*.4);
          tint.push(v,v,v*.993);
        }
        geo.setAttribute('color',new T.Float32BufferAttribute(tint,3));
        mat=new T.MeshPhongMaterial({vertexColors:true,shininess:59,specular:0x625d59});
        // Narrow window bands in the polished bowl. They follow the eye
        // and modulate received light, leaving the silver dark in shadow.
        mat.onBeforeCompile=shader=>{
          shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
            vec3 reflected=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
            float band=abs(sin(5.0*atan(reflected.z,reflected.x)+.31));
            outgoingLight*=vec3(.54,.59,.65)+vec3(1.04,.95,.81)*(1.0-smoothstep(.0,.38,band));
            #include <opaque_fragment>`);
        };
      } else if(k==='fold'){
        const block=new T.BoxGeometry(1,1,1,6,6,8);
        const p=block.attributes.position,v=new T.Vector3(),core=new T.Vector3();
        for(let i=0;i<p.count;i++){
          v.fromBufferAttribute(p,i);
          core.set(T.MathUtils.clamp(v.x,-.463,.463),T.MathUtils.clamp(v.y,-.2,.2),T.MathUtils.clamp(v.z,-.445,.445));
          v.sub(core).multiply(new T.Vector3(27,3.33,18)).normalize().multiply(new T.Vector3(.037,.3,.055)).add(core);
          v.y+=.024*Math.cos(9*v.x+4*v.z);
          p.setXYZ(i,v.x,v.y,v.z);
        }
        block.computeVertexNormals();
        geo.copy(block);
        mat=new T.MeshLambertMaterial({map:tex('knit')});
      } else if(k==='halo') {
        mat=new T.MeshBasicMaterial({map:tex('light'),transparent:true,depthWrite:false,
          opacity:.32,blending:T.AdditiveBlending});
        mat.onBeforeCompile=shader=>{
          shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
            vec4 mvPosition = modelViewMatrix * instanceMatrix[3];
            mvPosition.xy += position.xy * instanceMatrix[0].x;
            gl_Position = projectionMatrix * mvPosition;`);
        };
      } else if (plane)
        mat = new T.MeshBasicMaterial({
          map: tex(k),
          transparent: true,
          depthWrite: false,
          opacity: k === 'shadow' ? 0.78 : 0.62,
          blending: k === 'light' ? T.AdditiveBlending : T.NormalBlending,
        });
      else if (k === 'lit' || k === 'shade') mat = new T.MeshBasicMaterial();
      else if (k === 'glass')
        mat = new T.MeshBasicMaterial({
          color: 0x596880,
          transparent: true,
          opacity: 0.045,
          depthWrite: false,
        });
      else {
        const mapped = !round && k !== 'plain';
        mat = new T.MeshLambertMaterial({ map: mapped ? tex(k) : null });
        if (k==='stone'||k==='flagstone') stoneShader(mat,k);
        else if (k==='wood') timberShader(mat);
        else if (mapped && !k.startsWith('portrait') && k !== 'banner') {
          const scale = '0.56';
          mat.customProgramCacheKey = () => k;
          mat.onBeforeCompile = (shader) => {
            shader.vertexShader = shader.vertexShader.replace(
              '#include <uv_vertex>',
              `#include <uv_vertex>
 vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
 vMapUv=uv*(abs(normal.x)>.5?size.zy:abs(normal.y)>.5?size.xz:size.xy)*${scale};
 if(abs(normal.y)>.5) vMapUv=(instanceMatrix*vec4(position,1.)).xz*${scale};`,
            );
          };
        }
      }
      // Keep the original instance bounds used to depth-sort glass, halos
      // and floor shadows. Their blend order is visible in the final image.
      const packed = mat.transparent ? undefined : table;
      const mesh = packed ? packed.create(geo,mat,items.length) : new T.InstancedMesh(geo, mat, items.length);
      view.batch(mesh,k,items,undefined,packed);
    }
    batches.clear();
    return view.update;
  }
  return { place, shade, halo, finish, tex, zone:view.zone, batch:view.batch, exterior,
    prepare:()=>table?.upload(), dispose:()=>table?.dispose() };
}
