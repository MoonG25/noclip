import * as T from 'three';
import { RNG } from '../../core/rng.js';
import { softLight } from './sculpt.js';

// 눈 밑에서 턱까지 떨어져 나간 유약 조각. 채색과 깊이에 같은 윤곽을 쓴다.
const chip = [[179,279],[202,282],[198,293],[209,304],[193,347],[189,321],[178,311],[182,302],[173,294]];

function broken(x,y) {
  let inside = false;
  for (let i=0,j=chip.length-1; i<chip.length; j=i++) {
    const [a,b] = chip[i], [c,d] = chip[j];
    if ((b>y)!==(d>y) && x<a+(c-a)*(y-b)/(d-b)) inside=!inside;
  }
  return inside;
}

export function kilnMarks(ctx) {
  const rng = new RNG(1492);
  ctx.save();
  for (const s of [-1,1]) {
    const x=256+s*64;
    const soot=ctx.createRadialGradient(x,262,21,x,260,62);
    soot.addColorStop(0,'#160b0c');
    soot.addColorStop(.39,'#382027a8');
    soot.addColorStop(.73,'#5d2d242d');
    soot.addColorStop(1,'#43212200');
    ctx.fillStyle=soot;
    ctx.fillRect(x-70,195,140,135);
    for (let i=0;i<12;i++) {
      const left=x+rng.range(-18,18);
      const end=rng.range(293,350);
      const wash=ctx.createLinearGradient(0,280,0,end);
      wash.addColorStop(0,'#3d21186e');
      wash.addColorStop(1,'#43261500');
      ctx.strokeStyle=wash;
      ctx.lineWidth=rng.range(.8,5);
      ctx.beginPath();
      ctx.moveTo(left,275);
      ctx.quadraticCurveTo(left+3,291,left+s*6,end);
      ctx.stroke();
    }
  }
  ctx.beginPath();
  for (const [x,y] of chip) ctx.lineTo(x,y);
  ctx.closePath();
  ctx.lineJoin='round';
  ctx.lineWidth=5;
  ctx.strokeStyle='#fbedd1';
  ctx.stroke();
  ctx.lineWidth=2.7;
  ctx.strokeStyle='#79523c';
  ctx.stroke();
  const hollow=ctx.createLinearGradient(189,281,198,340);
  hollow.addColorStop(0,'#0b0707');
  hollow.addColorStop(.7,'#381d18');
  hollow.addColorStop(1,'#987353');
  ctx.fillStyle=hollow;
  ctx.fill();
  ctx.restore();
}

// 볼의 곡면과 눈구멍을 따로 빚어 광원 각도에 따라 눈 가장자리가 그늘에 잠긴다.
export function porcelainMask(radius) {
  const mask=new T.SphereGeometry(radius,120,74);
  const {position:p,uv} = mask.attributes;
  for (let j=0; j<p.count; j++) {
    const x=p.getX(j), y=p.getY(j), z=p.getZ(j);
    if(z<=0) continue;
    const u=Math.abs(x);
    const socket=Math.hypot(u-.086,y+.003);
    const rim=Math.exp(-(((socket-.055)/.012)**2));
    const nose=Math.exp(-(x*x/.00043+(y+.067)**2/.00046));
    const bridge=Math.exp(-(x*x/.00072+(y+.028)**2/.003));
    const lip=Math.exp(-(x*x/.0011+(y+.125)**2/.00026));
    const cheek=Math.exp(-((u-.108)**2/.0027+(y+.079)**2/.0015));
    const cut=broken(uv.getX(j)*1024,(1-uv.getY(j))*512);
    const depth=.008*rim-.051*(1-T.MathUtils.smoothstep(socket,.026,.054))
      +.025*nose+.015*bridge+.012*lip+.016*cheek-(cut?.016:0);
    const jaw=T.MathUtils.smoothstep(-y,.086,.219);
    p.setXYZ(j,x*(1-.14*jaw),y,z+depth*T.MathUtils.smoothstep(z,0,.09));
  }
  mask.computeVertexNormals();
  return mask;
}

// 얼굴에 쓴 홍채 채색을 구면에 옮겨 안구만 독립적으로 회전시킨다.
export function setGlassEyes(d, hair) {
  const rng = new RNG(113);
  const glass = d.eyeMat = new T.MeshPhongMaterial({
    map:d.faceMat.map, specular:0x9a9d98, shininess:85, emissive:0x040405
  });
  glass.defines={GLAZE_LIMIT:'78.0'};
  glass.onBeforeCompile=softLight;
  const mascara = new T.MeshLambertMaterial({color:0x231211});
  const lock = (points,r,mat) => {
    const path=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a)));
    const g=new T.TubeGeometry(path,Math.ceil(points.length*1.5),r,4);
    d.head.add(new T.Mesh(g,mat));
  };
  // 머리 장식을 합칠 때 회전축과 반사광을 잃지 않도록 눈은 별도 그룹에 둔다.
  const pair = new T.Group();
  d.head.add(pair);
  d.eyes=[];
  for(const s of [-1,1]) {
    const ball=new T.SphereGeometry(.05,36,22);
    const {position:p,uv}=ball.attributes;
    for(let j=0;j<p.count;j++) {
      uv.setXY(j,(256+s*64+p.getX(j)*728)/1024,1-(258-p.getY(j)*675)/512);
    }
    const eye=new T.Mesh(ball,glass);
    eye.position.set(s*.086,-.003,.185);
    pair.add(eye);
    d.eyes.push(eye);
    const glint=d.glints[s>0?1:0];
    eye.add(glint);
    glint.position.set(-.009,.008,.05);
    glint.material.opacity=.76;
    // 불규칙하게 심은 속눈썹 한쪽이 중간에서 끊겨 있다.
    const lid=[];
    for (let j=0;j<=16;j++) {
      const a=.1+2.96*j/16;
      const x=s*(.086+.047*Math.cos(a)), y=-.003+.042*Math.sin(a);
      const z=Math.sqrt(.23*.23-x*x-y*y)-.002;
      lid.push([x,y,z]);
      if(j>13 || (s<0 && j===4)) continue;
      const w=s*Math.cos(a)*.019;
      lock([[x,y,z],[x+w*.6,y+.007,z+.011],[x+w,y+rng.range(.009,.024),z+.017]],rng.range(.0011,.0023),mascara);
    }
    lock(lid,.0037,mascara);
    // 가르마 양쪽에 말려 올라간 앞머리와 귀밑에 풀린 실오라기.
    for (let i=0;i<26;i++) {
      const u=i/25, x=s*(.008+.161*u), spread=rng.range(-.008,.006);
      const low=.153-.058*u+spread;
      const z=Math.sqrt(.229**2-x*x-low*low);
      lock([[s*.009,.244,.018],[x*.52,.218,.108],[x*.94,low+.027,z+.007],
        [x,low,z+.009],[x+s*.009,low+.004,z-.009]],rng.range(.004,.011),hair);
    }
    for(let i=0;i<16;i++){
      const dx=rng.range(-.016,.02);
      const z=.143+rng.range(-.046,.024);
      lock([[s*.09,.189,.115],[s*(.165+dx),.064,z+.018],[s*(.174+dx),-.035,z],
        [s*(.17+dx),-.126,z+.013],[s*(.188+dx),rng.range(-.156,-.295),z-.024]],rng.range(.0008,.003),hair);
    }
  }
}

export function gaze(d, pose) {
  const left=d.eyes[0], right=d.eyes[1];
  left.rotation.set(pose===2?-.18:.018,pose===3?.175:.04,0);
  right.rotation.set(pose===1?-.26:-.026,pose===2?-.24:.013,0);
}
