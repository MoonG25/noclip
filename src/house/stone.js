import { elevation } from './levels.js';
import * as T from 'three';
import { RNG } from '../core/rng.js';
import { Y, stairs } from './map.js';
import { reveals } from './reveals.js';
import { terrace } from './terrace.js';

const sides=[-1,1], pi=Math.PI;
const ashlar=0xb8a386, pale=0xd1bfa4, umber=0x665241;

// Freestone is dressed as a single piece. Do not project the rubble-wall
// joint pattern over individual arch blocks, thresholds and stair treads.
function dresser() {
  const r=new RNG(318), size=256;
  const data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const v=218+6*Math.sin(y*pi/16+Math.sin(x*pi/32))
      +4*Math.cos((x+y)*pi/4)+r.range(-21,22)-(r.chance(.037)?47:0);
    data.set([v,v-2,v-5,255],4*(x+y*size));
  }
  const map=new T.DataTexture(data,size,size);
  map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.colorSpace=T.SRGBColorSpace;
  map.needsUpdate=true;
  const mat=new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide});
  // The cold stones against the string retain a grazing sky reflection.
  // Only the wet strip has more blue than red in its vertex tint.
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float film = smoothstep(.001,.044,vColor.b-vColor.r);
      float grazing = 1. - abs(dot(normal,normalize(vViewPosition)));
      outgoingLight += vec3(.033,.062,.085) * film * grazing * grazing;
      #include <opaque_fragment>
    `);
  };
  return mat;
}

function surface() {
  const points=[], colors=[], uv=[], index=[], color=new T.Color();
  function face(a,b,c,d,tint,tones=[1,1,1,1],u=0,v=0,w=.4,h=.25) {
    const i=points.length/3;
    points.push(...a,...b,...c,...d);
    index.push(i,i+1,i+2,i,i+2,i+3);
    uv.push(u,v,u+w,v,u+w,v+h,u,v+h);
    for(const tone of tones) {
      color.setHex(tint).multiplyScalar(tone);
      colors.push(color.r,color.g,color.b);
    }
  }
  function finish() {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }
  return {face,finish};
}

function doorways({batch,map,wallFrame},material) {
  const {face,finish}=surface(), rng=new RNG(661);
  const bays=map.arches.filter(p=>p.f!==-1 && p.f!==-2);
  const spring=2.39, n=13;
  const at=(a,t,z)=>[(1+t)*Math.cos(a),spring+(.73+t)*Math.sin(a),z];
  for(let i=0;i<n;i++) {
    const u=i*pi/n, v=(i+1)*pi/n, a=u+.007, b=v-.007;
    const keystone=i===(n-1)/2;
    const width=keystone ? .312 : rng.range(.198,.22);
    const depth=keystone ? .236 : rng.range(.18,.20);
    const tint=keystone ? 0xe1cba2 : rng.pick([0xc1a787,0xd6c09e,0xcdb89b,0xbda88a]);
    const bevel=rng.range(.018,.046);
    face(at(u,.013,-.16),at(v,.013,-.16),at(v,.013,.16),at(u,.013,.16),umber);
    face(at(a,0,-.16),at(b,0,-.16),at(b,0,.16),at(a,0,.16),tint,[.83,.83,.83,.83]);
    for(const s of sides) {
      const p=at(u,0,s*.11), q=at(v,0,s*.11);
      face(p,q,[q[0],3.12,q[2]],[p[0],3.12,p[2]],0x907d66);
      face(at(u,0,.16*s),at(v,0,.16*s),at(v,width,.16*s),at(u,width,.16*s),umber);
      face(at(a,0,.16*s),at(b,0,.16*s),at(b,bevel,depth*s),at(a,bevel,depth*s),tint);
      face(at(a,bevel,depth*s),at(b,bevel,depth*s),at(b,width,depth*s),at(a,width,depth*s),tint);
      face(at(a,width,depth*s),at(b,width,depth*s),at(b,width,.11*s),at(a,width,.11*s),ashlar);
      for(const t of [a,b])
        face(at(t,0,.16*s),at(t,bevel,depth*s),at(t,width,depth*s),at(t,width,.11*s),0x9f866e);
    }
  }
  const g=finish(), dummy=new T.Object3D();
  const arch=new T.InstancedMesh(g,material,bays.length);
  const instances=[];
  for(const [i,opening] of bays.entries()) {
    const {len,put}=wallFrame(opening), r=len/2;
    dummy.rotation.y=opening.d>opening.w ? -pi/2 : 0;
    dummy.scale.x=r;
    dummy.position.set(opening.x,elevation(opening.f),opening.z);
    dummy.updateMatrix();
    const {f}=opening, tower=f<=-5;
    const roof=f===-4, library=f===-3 && opening.x<22;
    // Match the existing stone courses and the wall plate on each side.
    put(0,3.48,0,len,.72,.22,0xb5a48c,'stone');
    if(f<=-3) put(0,3.69,0,len,.26,.32,0x897866,'wood');
    const tint=tower?0xc6c7ce:roof?0xd8c9bf:library?0xfff2cc:f?0xfff6e9:0xe3dad1;
    instances.push([dummy.matrix.clone(),tint]);
    const old=opening.z<14 && opening.x<13;
    const width=old||tower ? .26 : .19;
    const rows=tower||roof ? 5 : 6, rise=2.28/rows;
    const blocks=tower ? [0x867c6d,0x928775,0x9a9280] : library ?
      [0xd6bb8e,0xc4ab81,0xe2c99e] : [0xae9980,0x9f8d78,0xb5a286,0xc3ac8c];
    for(const s of sides) {
      const u=s*(r+width*.5);
      put(u,spring/2,0,width-.006,spring,.312,umber);
      for(let j=0;j<rows;j++) {
        const w=width+((j+i)%2 ? .018 : .055);
        put(s*(r+w*.5+.008),(j+.5)*rise,0,w,rise-.011,rng.range(.334,.358),
          rng.pick(blocks));
      }
      put(u+s*.047,2.307,0,width+.094,.102,.403,ashlar);
      put(u+s*.063,2.375,0,width+.126,.044,.439,pale);
      put(u+s*.041,.136,0,width+.082,.272,.362,0x816f5a);
      if(library) {
        put(u,.31,0,width+.032,.068,.407,pale);
        put(u,1.29,0,.067,1.892,.383,0xc2a278);
      }
    }
    put(0,.008,0,len,.016,.38,f===1 ? 0x78533b : 0x978a75,f===1?'wood':'flagstone');
  }
  g.computeBoundingBox();
  batch(arch,'arch',instances,g.boundingBox);
}

function staircase({root,map,zone,place},material,flight,i) {
  const {face,finish}=surface();
  const {x,lo,hi,from,width,spiral}=flight;
  const rng=new RNG(105+i), count=map.steps.length/stairs.length;
  const exposed=from<=-4, sluice=from===-2 && x===19;
  const rise=Y/count, damp=from===-1||sluice||exposed;
  const colours=sluice ? [0x7f8380,0x858682,0x888a87] :
    from===-2 ? [0xc2ae92,0xcbb596,0xc3b498] :
    exposed ? [0xa6988a,0x958d82,0x9e9387] :
    from===1 ? [0xd9bc94,0xd1b58c,0xc7b496] :
    [0xbfac8c,0xb6a58f,0xbaac99,0xb6a892];
  const tread=(j,t,h)=>{
    if(!spiral) return [x+width*(t-.5),h,lo+j*(hi-lo)/count];
    const r=.994+t*1.94, a=j*pi/count;
    return [x-r*Math.cos(a),h,lo-r*Math.sin(a)];
  };
  // The central track has a shallow hollow and a rounded leading edge.
  // At the string the original arris survives under a cool film of water.
  for(let j=0;j<count;j++) {
    const wet=damp || spiral;
    const e=wet?rng.range(.07,.153):.09, f=wet?rng.range(.077,.164):.09;
    const edges=[0,e,e+.049,.265,.46,.57,.74,.95-f,1-f,1];
    const top=elevation(from)+(j+1)*rise;
    const tint=rng.pick(colours);
    const offset=rng.range(-.067,.067);
    const dip=t=>Math.max(0,Math.cos((t-.504-offset)*3.64))**2;
    const wear=t=>.49+.69*dip(t);
    const profile=edges.map(t=>{
      const h=top-dip(t)*rng.range(.007,.019);
      const loss=(rng.chance(exposed?.128:.076) ? .145 : .014)+dip(t)*.099;
      return [
        tread(j,t,top-rise-.026),
        tread(j,t,h-.019-loss*.21),
        tread(j+loss,t,h-.004),
        tread(j+.29,t,h),
        tread(j+1,t,top),
      ];
    });
    for(let k=0;k<edges.length-1;k++) {
      const a=edges[k], b=edges[k+1], A=profile[k], B=profile[k+1];
      const l=wear(a), r=wear(b), v=j*.23, u=a*width, span=(b-a)*width;
      face(A[0],B[0],B[1],A[1],tint,[l*.37,r*.37,r*.78,l*.78],u,v,span,.15);
      face(A[1],B[1],B[2],A[2],sluice?0x999990:pale,[l,r,r*1.25,l*1.25],u,v,span,.03);
      face(A[2],B[2],B[3],A[3],tint,[l*1.23,r*1.23,r,l],u,v,span,.077);
      face(A[3],B[3],B[4],A[4],tint,[l,r,r*.69,l*.69],u,v+.077,span,.218);
    }
    if (j===count-1) {
      // Close the joint at the landing down to the backing wall below.
      face(tread(count,0,top-.21),tread(count,1,top-.21),
        tread(count,1,top),tread(count,0,top),umber);
    }
    if(!spiral) {
      // World-space courses continue underneath the flight. Recess the core
      // below the nosing to keep its front face clear of the dressed riser.
      const core=Math.max(0,j*rise-.026);
      if(core>0) place(x,elevation(from)+core/2,lo+(j+.5)*(hi-lo)/count,
        width,core,Math.abs(hi-lo)/count,damp?0x998571:0xada08a,'stone');
      for(const t of [0,1]) {
        face(tread(j,t,elevation(from)+core),tread(j+1,t,elevation(from)+core),tread(j+1,t,top),tread(j,t,top),
          0x978470,[.68,.68,1,1],j*.33,0,.33,top-elevation(from)-core);
      }
    }
  }
  const geo=finish();
  if(damp || spiral) {
    // Use distance from the string and the newel, so the wet fringe fades
    // across the faces instead of ending on a single hard blue polygon.
    const {position:p,color:c}=geo.attributes;
    for(let v=0;v<p.count;v++) {
      const dx=p.getX(v)-x, dz=p.getZ(v)-lo;
      const edge=spiral ? Math.abs(Math.hypot(dx,dz)-2) : Math.abs(dx);
      const margin=width/2-edge;
      const seep=sluice ? .72-.06*dz : .4;
      const dampness=1-T.MathUtils.smoothstep(margin,.045,seep+.092*Math.sin(8*dz+dx*3));
      const grey=c.getY(v)*.71;
      c.setXYZ(v,T.MathUtils.lerp(c.getX(v),grey*.93,dampness),
        T.MathUtils.lerp(c.getY(v),grey,dampness),
        T.MathUtils.lerp(c.getZ(v),grey*1.05,dampness));
    }
  }
  const steps=new T.Mesh(geo,material);
  root.add(steps);
  zone(steps,'stairs');
}

function tower({root,map,tex}) {
  const {face,finish}=surface();
  const {x,z}=map.spire;
  const r=2.89, n=24;
  const point=(a,h)=>[x-r*Math.cos(a),h,z-r*Math.sin(a)];
  const rng=new RNG(143);
  let strip=1.25;
  for(let j=0;j<n;j++) {
    const a=j*pi/n, b=(j+1)*pi/n;
    const old=strip;
    strip=b*Y/pi+1.14+rng.range(-.058,.059);
    const rows=[0,-.26,-.09,.092,.26,7.84];
    const tones=[.75,1,.57,.64,1,.74];
    const h=(mid,k)=>k===0 || k===5 ? rows[k] : mid+rows[k];
    for(let k=0;k<5;k++) {
      const l=tones[k], t=tones[k+1];
      face(point(a,h(old,k)),point(b,h(strip,k)),point(b,h(strip,k+1)),point(a,h(old,k+1)),
        0xb1a38c,[l,l,t,t],a*r*.23,h(old,k)*.25,(b-a)*r*.23,(h(old,k+1)-h(old,k))*.25);
    }
  }
  const geometry=finish(), {uv,position}=geometry.attributes;
  for(let i=0;i<uv.count;i++) uv.setY(i,position.getY(i)*.25);
  const lining=new T.Mesh(geometry,new T.MeshLambertMaterial({
    map:tex('stone'),side:T.DoubleSide,vertexColors:true,
  }));
  root.add(lining);
}

export function stone(ctx) {
  const material=dresser();
  doorways(ctx,material);
  reveals(ctx);
  terrace(ctx,surface(),material);
  stairs.forEach((s,i)=>staircase(ctx,material,s,i));
  tower(ctx);
}
