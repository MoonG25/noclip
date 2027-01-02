import * as T from 'three';
import { RNG } from '../core/rng.js';

// Stagger the slates in horizontal courses with a thin, exposed lower edge.
function slates() {
  const canvas = document.createElement('canvas'), rng = new RNG(173);
  canvas.width = canvas.height = 256;
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#252d36';
  pen.fillRect(0,0,256,256);
  for (let row=0; row<16; row++) for (let col=-1; col<16; col++) {
    const x=col*16+(row%2)*8, y=row*16;
    const c=Math.floor(rng.range(77,106));
    pen.fillStyle = 'rgb('+c+','+(c+9)+','+(c+23)+')';
    pen.fillRect(x,y,15,14);
    pen.fillStyle = '#ffffff35';
    pen.fillRect(x,y,15,1);
    pen.fillStyle = '#090b131f';
    pen.fillRect(x,y+8,15,6);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

// All pitches share one draw and one texture. The texture ordinate measures
// distance up each plane, keeping the courses level across sloping hip edges.
export function roofline({root, place:b}) {
  const xyz=[], uv=[], tint=[];
  const lead=0x655f5d;
  function hip(x,y,z,w,d,rise,ridge,color) {
    const eaves = [[-w,-d],[w,-d],[w,d],[-w,d]].map(([u,v])=>[x+u/2,y,z+v/2]);
    const ridgeEnds = [-1,1].map(s=>[x,y+rise,z+s*ridge/2]);
    for(let i=0;i<4;i++){
      const [a,c] = [eaves[i],eaves[(i+1)%4]];
      const r=ridgeEnds[i<2?0:1], t=ridgeEnds[i===0 || i===3?0:1];
      const slope=Math.hypot(rise,i%2 ? w/2 : (d-ridge)/2);
      const shade=new T.Color(color).multiplyScalar([.9,1.4,.84,1.1][i]);
      for(const point of (ridge && i%2 ? [a,r,c,c,r,t] : [a,r,c])) {
        xyz.push(...point);
        uv.push(point[i%2 ? 2:0]/4, point[1]===y ? 0 : slope/3.3);
        tint.push(shade.r,shade.g,shade.b);
      }
      const dx=r[0]-a[0], dz=r[2]-a[2];
      b((a[0]+r[0])/2,y+rise/2,(a[2]+r[2])/2,.1,.1,Math.hypot(dx,rise,dz),
        lead,'plain',Math.atan2(dx,dz),-Math.atan2(rise,Math.hypot(dx,dz)));
    }
    if (ridge) b(x,y+rise,z,.26,.22,ridge+.2,lead);
  }

  // The two wings have independent pitches. The chapel rises above the stacks
  // of the library. The central section of the gate range is flat lead.
  for (const s of [-1,1]) {
    const x=22+s*13, rise=s<0?2.52:3.64;
    hip(x,12.02,29.06,14.62,26.55,rise,17.3,s<0 ? 0xdedfe4:0xe5dada);
    b(x,12,42.14,14.41,.22,.34,lead);
    for(const a of [-1,1]) {
      b(x+a*7.12,11.96,29.04,.49,.19,26.23,0x94948c,'stone');
      b(x+a*7.27,12.05,29.06,.18,.16,26.48,0x424949);
    }
  }
  hip(3.42,18.43,37.88,2.75,2.75,4.45,0,0xd4ddd8);
  hip(40.57,25.29,3.5,2.53,2.53,2.9,0,0xe0d1d2);
  hip(22,24.03,9,12.74,14.78,5.83,1.54,0xe5d8d6);
  // Front and rear hip seams terminate in small, lead-capped finials.
  for(const [x,y,z] of [[3.42,22.88,37.88],[40.57,28.19,3.5]]) {
    b(x,y+.08,z,.32,.35,.32,0x96845f,'ball');
    b(x,y+.44,z,.06,1.26,.06,lead);
  }
  for(const [x,z,low,top] of [[7,16.55,12,16.06],[41.25,7,20,22.36]]) {
    const w=x===7?1.56:1.28;
    b(x,(low+top)/2,z,w,top-low,.9,0x917264,'stone');
    for (const y of [top-.54,top]) b(x,y,z,w+.23,.19,1.16,0xbeaf99,'stone');
    for (const u of [-.45,0,.45]) {
      b(x+u,top+.46,z,.36,.78,.36,0x99634a,'column');
      b(x+u,top+.88,z,.43,.17,.43,0x584038,'column');
      b(x+u,top+.97,z,.28,.014,.28,0x241c1d,'column');
    }
  }
  const geo = new T.BufferGeometry();
  for(const [key,values,n] of [['position',xyz,3],['uv',uv,2],['color',tint,3]])
    geo.setAttribute(key, new T.Float32BufferAttribute(values,n));
  geo.computeVertexNormals();
  root.add(new T.Mesh(geo,new T.MeshLambertMaterial({map:slates(),vertexColors:true,side:T.DoubleSide})));
}
