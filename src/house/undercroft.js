import * as T from 'three';
import { Y, stairs } from './levels.js';

const sides = [-1, 1], quarter = Math.PI / 2;
const iron = 0x383632, ashlar = 0xc5b8a1, oak = 0x755137;

// Build the intrados and its transverse arches as a continuous skin. The
// soffit UV runs along the developed arc, so the bed joints turn with it.
export function surfaces() {
  const xyz = [], uv = [], color = [], index = [];
  const tint = new T.Color();
  function face(a,b,c,d, hex, u,v,w,h, shade=1) {
    const i = xyz.length / 3;
    xyz.push(...a, ...b, ...c, ...d);
    index.push(i,i+1,i+2, i,i+2,i+3);
    uv.push(u,v,u+w,v,u+w,v+h,u,v+h);
    tint.setHex(hex).multiplyScalar(shade);
    for(let j=0;j<4;j++) color.push(tint.r,tint.g,tint.b);
  }
  function geometry() {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('color',new T.Float32BufferAttribute(color,3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    return geo;
  }
  return {face,geometry};
}

// Five unequal bays keep both spring lines clear of the three cross passages.
function vaults({place:b, tex, root, zone, map, shade}) {
  const {face,geometry} = surfaces();
  const bays = [14.45,18.1,22.45,27.55,31.9,35.55];
  function aisle(z, radius, spring, rise, count, tunnel) {
    const base = spring-Y, depth = tunnel ? .12 : .19;
    const at = (x,a,offset=0) =>
      [x,base+(rise-offset)*Math.sin(a),z-(radius-offset*.55)*Math.cos(a)];
    let length = 0;
    for(let i=0;i<count;i++) {
      const lo = i*Math.PI/count, hi = (i+1)*Math.PI/count;
      const left=at(bays[0],lo), right=at(bays[0],hi);
      const arc = Math.hypot(right[1]-left[1],right[2]-left[2]);
      const light = .58+.42*Math.sin(lo);
      // The transverse ribs sit in the web, with a dark mortar bed beneath
      // individually chamfered voussoirs and a dropped stone at the crown.
      for(let j=0;j<bays.length;j++) {
        const x=bays[j], next=bays[j+1], edge=j===0 || j===bays.length-1;
        if(next) face(at(x,lo),at(next,lo),at(next,hi),at(x,hi),
          tunnel ? 0x94877a:0xa29482,x*.34,length*.34,(next-x)*.34,arc*.34,light);
        const key = i===(count-1)/2;
        const h = depth+(key ? .055:0);
        const hw = tunnel ? .125:.18;
        const wide = hw+(key ? .033:0);
        const a=lo+.004, c=hi-.004, col=key ? 0xe2d1af:ashlar;
        const tone=light*(.83+.13*Math.sin(16*i+3*j));
        face(at(x-hw,lo,h-.04),at(x+hw,lo,h-.04),at(x+hw,hi,h-.04),at(x-hw,hi,h-.04),
          0x483b31,.01,.01,.14,.07);
        face(at(x-wide,a,h),at(x+wide,a,h),at(x+wide,c,h),at(x-wide,c,h),
          col,.03,.014,.15,.073,tone);
        for(const s of sides) {
          const u=x+s*(wide+.038), v=x+s*wide;
          face(at(v,a,h),at(v,c,h),at(u,c,h-.042),at(u,a,h-.042),
            col,.03,.02,.16,.015,tone*1.18);
          face(at(u,a,h-.042),at(u,c,h-.042),at(u,c,-.035),at(u,a,-.035),
            col,.03,.02,.16,.07,tone);
          if(edge && (j===0 ? s<0:s>0)) {
            const p=at(x,lo), q=at(x,hi);
            face(p,q,[x,-.15,q[2]],[x,-.15,p[2]],0x897c69,
              length*.34,.02,arc*.34,(-.15-p[1])*.34,.84);
          }
        }
      }
      length+=arc;
    }
    for(const x of bays) for(const s of sides) {
      const edge=z+radius*s;
      // Shallow engaged piers on the existing solid faces. The wider
      // shoulder and stepped corbels project only above head height.
      b(x,-Y+spring/2,edge-s*.029,.36,spring,.075,0xad9983,'stone');
      b(x,-Y+.18,edge-s*.04,.49,.36,.12,0x8a7864,'stone');
      b(x,base-.205,edge-s*.072,.49,.23,.16,0xb09c85,'stone');
      b(x,base-.061,edge-s*.113,.59,.095,.25,ashlar,'stone');
      b(x,base+.04,edge-s*.088,.51,.12,.204,0x9f8f79,'stone');
      shade(x,-Y+.017,edge-s*.05,1.22,.93);
    }
  }
  aisle(6,3.89,2.34,1.42,23,false);
  aisle(12,1.89,2.35,.48,15,true);

  // A few drips escape at joints in the high sill. Stain the wall itself,
  // leaving broken chalky edges where the runs have dried out.
  for(const {x,from} of stairs) {
    if(from!==-1) continue;
    for(const [offset,width,height] of [[-.58,.14,.29],[-.49,.12,.56],[-.35,.09,.19],
      [.09,.17,.24],[.47,.14,.76],[.61,.18,.38]]) {
      const start=x+offset*(x<25 ? 1:-1);
      const p=(i,s,d=0)=>{
        const t=i/9, wobble=Math.sin(start*21+t*19);
        const w=width*(1.03-t)*(.62+.23*wobble);
        return [start+.018*Math.sin(12*t+offset*3)+s*w,1.37-Y-height*t,2.115+d];
      };
      for(let i=0;i<9;i++) {
        face(p(i,-1),p(i,1),p(i+1,1),p(i+1,-1),0x5c4f3e,0,i*.03,.037,.03,.8+i*.05);
        if((i+Math.floor(height*100))%3!==0)
          face(p(i,.76,.003),p(i,1.06,.003),p(i+1,1,.003),p(i+1,.88,.003),
            0xb4ad94,.08,i*.03,.02,.03);
      }
    }
  }

  for(const {x,z,f,w} of map.arches) {
    if(f!==-1) continue;
    const r=w/2, h=2.35-Y;
    const pt=(v,t,k=0)=>[x+(r+k)*Math.cos(t),h-.29+(.29+k)*Math.sin(t),z+v];
    for(let i=0;i<11;i++) {
      const a=i*Math.PI/11, end=(i+1)*Math.PI/11, c=i===5 ? 0xf2d9ad:ashlar;
      for(const s of sides) {
        const v=s*(i===5 ? .276:.235);
        const p=pt(.11*s,a), q=pt(.11*s,end);
        face(p,q,[q[0],-.16,q[2]],[p[0],-.16,p[2]],0x75654e,i*.08,.03,.08,.5);
        face(pt(v,a+.012),pt(v,end-.012),pt(v,end-.012,.23),pt(v,a+.012,.23),
          c,.024,.014,.16,.082,.89+.08*Math.sin(i*4));
        face(pt(v,a),pt(v,end),q,p,0x98876f,.02,.014,.15,.068);
        face(pt(v,a,.23),pt(v,end,.23),pt(s*.11,end,.23),pt(s*.11,a,.23),0x8c7d67,.02,.02,.15,.05);
      }
      face(pt(-.11,a),pt(-.11,end),pt(.11,end),pt(.11,a),0x776353,.03,.02,.12,.062);
    }
    for(const s of sides) {
      b(x+s*(r+.12),-Y+1.03,z,.24,2.06,.36,ashlar,'stone');
      b(x+s*(r+.125),-Y+2.03,z,.31,.099,.5,ashlar,'stone');
    }
    b(x,-Y+.009,z,w,.018,.5,0xb9aa95,'flagstone');
  }
  const masonry = new T.Mesh(geometry(),new T.MeshLambertMaterial({
    map:tex('stone'),vertexColors:true,side:T.DoubleSide,
  }));
  root.add(masonry);
  zone?.(masonry,'cellar');
}

// Coopered tuns on paired sleepers. Hoops sit on the changing radius of the
// staves. One shared indexed shape covers every rack in the plan.
function casks({place:b,map,tex,root,zone}) {
  const {face,geometry}=surfaces(), poses=[];
  const radius=x=>.647-.25*x*x;
  const ring=(x,t,r=radius(x))=>[x,r*Math.cos(t),r*Math.sin(t)];
  const n=20;
  for(let i=0;i<n;i++) {
    const a=i*2*Math.PI/n, c=(i+1)*2*Math.PI/n;
    const tone=.7+.26*Math.cos(7*i)+.15*Math.cos(a);
    for(const s of sides) {
      for(let j=0;j<3;j++) {
        const u=s*.23*j, v=u+s*.23;
        face(ring(u,a),ring(v,a),ring(v,c),ring(u,c),0xa66e46,
          .5+u,.003+i/n,.23*s,.048,tone);
      }
      const tip=s*.69;
      face(ring(tip,a),ring(tip,c),ring(tip,c,.468),ring(tip,a,.468),0x7c4e32,.01,.05,.16,.03);
      face(ring(tip,a,.468),ring(tip,c,.468),ring(s*.654,c,.468),ring(s*.654,a,.468),
        0x301f17,.01,.05,.16,.02);
      for(const band of [.22,.58]) {
        const u=s*(band-.042), v=s*(band+.042);
        const lip=(x,t)=>ring(x,t,radius(x)+.018);
        face(lip(u,a),lip(v,a),lip(v,c),lip(u,c),0x514f4a,.26,.08,.018,.028);
        for(const x of [u,v]) face(lip(x,a),lip(x,c),ring(x,c),ring(x,a),
          0x8b8272,.26,.04,.018,.02);
      }
    }
  }
  // A recessed plank head at either end, with the joints running vertically.
  for(const s of sides) for(let i=0;i<n/2;i++) {
    const a=i*2*Math.PI/n, c=(i+1)*2*Math.PI/n, x=s*.654;
    const head=t=>[x,.469*Math.sin(t),.469*Math.cos(t)];
    face(head(a),head(-a),head(-c),head(c),0x95603c,.06,i*.0625,.53,.061,.89+.1*Math.sin(i));
  }
  for(const {k,x,z,w,d} of map.items) {
    if(k!=='cask') continue;
    for(const s of sides) {
      b(x+s*.46,-Y+.195,z,d,.25,.21,oak,'wood',quarter);
      for(const v of [-1.82,0,1.82]) b(x,-Y+.07,z+v,w,.14,.19,0x533622,'wood');
    }
    for(let j=-1;j<=1;j++) {
      const u=z+j*d/3, y=-Y+.982;
      poses.push([x,y,u]);
      for(const s of sides) {
        b(x,y-.533,u+s*.39,1.32,.18,.22,0x644128,'wood',0,-s*.49);
        b(x+s*.689,y-.26,u,.085,.116,.116,0x492e1e,'column',0,0,quarter);
        for(const v of [-.31,-.103,.103,.31])
          b(x+s*.655,y,u+v,.004,2*Math.sqrt(.452**2-v*v),.009,0x3b261d);
        if((x+2*j)%5===0) {
          b(x+s*.658,y-.35,u,.005,.16,.043,0x50211b);
          b(x+s*.658,y-.38,u+.04,.005,.11,.016,0x532721);
        }
        if((x+j)%3===0) {
          b(x+s*.68,y+.11,u,.015,.056,.19,0xd0c5ac,'plain',0,.17);
          b(x+s*.68,y+.04,u-.04,.014,.021,.12,0xbaa987,'plain',0,-.04);
        }
      }
    }
  }
  const wood = new T.MeshLambertMaterial({map:tex('wood'),vertexColors:true,side:T.DoubleSide});
  const barrels = new T.InstancedMesh(geometry(),wood,poses.length);
  poses.forEach(([x,y,z],i)=>{
    barrels.setMatrixAt(i,new T.Matrix4().makeTranslation(x,y,z));
    barrels.setColorAt(i,new T.Color([0xffedcf,0xddc8b1,0xc6bdb8,0xd9cec9,0xd9d1b8][i%5]));
  });
  root.add(barrels);
  zone?.(barrels,'cellar');
}

function landings({place:b,map,halo}) {
  for(const {x,z,w,d,k,f} of map.walls) {
    if(f!==-1 || k!=='rail') continue;
    b(x,-Y+.44,z,w,.88,d,0x847662,'stone');
    b(x,-Y+.94,z,w,.12,d,ashlar,'stone');
  }
  for(const {x,from,lo,width} of stairs) {
    if(from!==-1) continue;
    const west=x<25, tint=west ? 0x7ba6d6:0xf2a351;
    // The low lintel terminates on the slab side of the stair mouth.
    b(x,-Y+3.21,lo-.16,width,1.26,.32,0x776856,'stone');
    b(x,-Y+2.65,lo-.16,width+.12,.14,.34,ashlar,'stone');
    for(const s of sides) b(x+s*width/2,-Y+2.56,lo-.16,.22,.35,.37,0xb6a389,'stone');
    // A high-level light well over a splayed stone sill. The pale streaks
    // below it stop at the edge drain instead of crossing the footway.
    const sill=-Y+1.94;
    b(x,sill,2.121,1.34,1.03,.02,0x11171a);
    b(x,sill,2.139,1.12,.81,.02,tint,'lit');
    for(const s of sides) {
      b(x+s*.69,sill,2.2,.23,1.16,.198,0xc2afa0,'stone',s*.47);
      b(x,sill+s*.52,2.2,1.66,.21,.22,ashlar,'stone',-s*.21);
    }
    for(let j=-2;j<=2;j++) b(x+j*.212,sill,2.18,.038,.89,.052,iron);
    b(x,sill-.14,2.19,1.22,.045,.05,iron);
    halo(x,sill,2.29,1.7,tint);
    b(x,sill-.48,2.118,2.24,2.51,1,tint,'light');
    for(let j=-2;j<=2;j++) {
      b(x+j*.32,-Y+.028,2.88,.28,1.89,1,tint,'light',-j*.06,-quarter);
    }
    b(x,-Y+.005,3.17,width+.72,.01,1.58,west ? 0x828b8e:0x966343,west ? 'flagstone':'wood');
    if(!west) for(const s of sides) b(x+s*.96,-Y+.014,3.17,.06,.012,1.59,iron);
  }
}

function services({place:b,halo,glow}) {
  for(const [x,z,len] of [[26,2.45,31.46],[27.71,13.55,27.88]]) {
    b(x,-Y+.013,z,len,.009,.19,0x222525);
    b(x,-Y+.019,z,len,.007,.085,0x434f50);
    for(const s of sides) b(x,-Y+.016,z+s*.132,len,.031,.091,0x807866,'stone');
    for(let u=x-len/2+.22;u<x+len/2;u+=2.31) {
      for(let j=0;j<5;j++) b(u+.064*j,-Y+.026,z,.031,.042,.23,iron);
    }
  }
  // A copper tail links the original iron main to the kitchen above.
  // The patched flue and supply riser mark the blind turn behind the stair.
  b(31.08,-Y+1.865,13.80,.109,21.3,.109,0x744d39,'column',0,0,quarter);
  for(let j=0;j<11;j++) {
    const x=20.45+j*1.97;
    b(x,-Y+1.865,13.8,.185,.063,.185,iron,'column',0,0,quarter);
    b(x,-Y+1.865,13.84,.062,.28,.1,iron);
  }
  const copper=0xa86747;
  b(41.73,-Y+1.865,13.18,.104,1.24,.104,copper,'column',0,quarter);
  b(41.73,-Y+2.85,12.56,.104,1.97,.104,copper,'column');
  for(const z of [12.56,13.8]) b(41.73,-Y+1.865,z,.155,.155,.155,copper,'ball');
  for(const h of [1.97,2.45,3.22]) {
    b(41.73,-Y+h,12.56,.153,.093,.153,iron,'column');
    b(41.82,-Y+h,12.56,.136,.062,.072,iron);
  }
  b(41.875,-Y+1.28,12.03,.032,1.66,1.51,0x504134);
  for(let i=0;i<12;i++) {
    const n=i%2 ? 5:4;
    for(let j=0;j<n;j++) {
      const end=n===5 && (j===0 || j===4);
      const z=12.03+(j-(n-1)/2)*.37+(end ? (j===0 ? .0925:-.0925):0);
      b(41.851,-Y+.534+i*.136,z,.024,.125,end ? .177:.36,
        [0xa46547,0x985638,0x804b33,0x995f43][(i*3+j)%4],'stone');
    }
  }
  for(let i=0;i<8;i++) b(41.38+i*.064,-Y+.027,13.55,.042,.041,.32,iron);
  for(const x of [14,23,34]) for(const service of [false,true]) {
    const u=x+Number(service), z=service ? 12:8, y=-Y+(service ? 2.44:2.90);
    const color=service ? 0xffb974:0xffb366;
    const chain = service ? .49:.95;
    b(u,y+chain/2,z,.033,chain,.033,iron);
    b(u,y,z,.19,.292,.19,0xffcd83,'shade');
    for(const s of sides) {
      b(u,y+s*.144,z,.25,.048,.25,iron,'column');
      b(u+s*.087,y,z,.019,.318,.019,iron);
    }
    halo(u,y,z,1.22);
    glow(u,y-.16,z,11,color,4.15);
  }
}

// The former service bay at the foot of the kitchen stair is still open
// at both ends. Its timber bins have solid backs against the outer wall.
export function planLarder(map) {
  for(const z of [4.26,8.07,11.84])
    map.solid({x:39.1,z,f:-1,w:.19,d:.205},1,2.88,'larder-post');
  for(const z of [5.67,8.07,10.47]) {
    const box={x:41.52,z,f:-1,w:.72,d:2.37,k:'larder',height:1.98};
    map.items.push(box);
    map.block(box.f,box);
    map.solid(box,0,box.height,'larder');
  }
}

function larder({map,place:b,halo,glow}) {
  const oil=0xa97744, flour=0xbaa987;
  for(const {x,z,k,w,d,height} of map.items) {
    if(k!=='larder') continue;
    const put=(u,y,t,W,H,D,col,kind='wood',a=0)=>b(x+u,y-Y,z+t,W,H,D,col,kind,a);
    put(.31,height/2,0,.1,height,d,0x452a19);
    for(const s of sides) {
      put(-.305,height/2,s*1.123,.089,height,.088,oak);
      put(0,height/2,s*1.123,w,height,.065,0x523523);
    }
    for(const h of [.126,.934,1.446,1.93]) {
      put(0,h,0,d,.084,w,oak,'wood',quarter);
      put(-.333,h+.036,0,d,.136,.05,0x885330,'wood',quarter);
      for(const s of sides) put(-.352,h,s*1.124,.03,.033,.033,iron,'ball');
    }
    for(let i=0;i<4;i++) {
      const t=(i-1.5)*.519;
      put(-.041,.476,t,.522,.679,.49,i%2?flour:0x9c815b,'ball');
      put(-.041,.787,t,.136,.108,.155,0x9d8a6d,'column');
      put(-.041,.775,t,.151,.03,.163,0x473a29,'column');
      const h=1.07;
      put(-.015,h,t,.423,.171,.423,i===1?0xd49949:0xc58b36,'column');
      put(-.015,h,t,.431,.068,.431,0x9a5c23,'column');
      if(i===0 || z<6) put(-.004,h+.171,t+.021,.395,.161,.395,0xe3af51,'column');
    }
    // Salt-glazed oil jars, a few missing from the shelf nearest the cook.
    for(let i=-4;i<=4;i++) {
      if((z>9 && i>=1) || (i===2 && z<7)) continue;
      const t=i*.233, c=i%3 ? oil:0x53644e;
      put(-.073,1.657,t,.21,.31,.217,c,'ball');
      put(-.073,1.794,t,.104,.127,.104,c,'column');
      put(-.073,1.839,t,.138,.033,.138,0x452a17,'column');
      put(-.073,1.872,t,.081,.048,.081,0x8d6c41,'column');
    }
  }
  for(const z of [4.26,8.07,11.84]) {
    b(40.54,-Y+2.88,z,2.86,.225,.205,0x553526,'wood');
    b(41.70,-Y+2.62,z,.38,.3,.35,ashlar,'stone');
    b(39.1,-Y+1.88,z,.19,1.77,.205,0x69422a,'wood');
    b(39.19,-Y+2.62,z,.38,.3,.35,ashlar,'stone');
  }
  b(40.37,-Y+2.662,8.07,.025,.273,.025,iron);
  b(40.37,-Y+2.451,8.07,.226,.251,.226,0xffc575,'shade');
  for(const y of [2.32,2.58]) b(40.37,-Y+y,8.07,.243,.041,.243,iron,'column');
  halo(40.37,-Y+2.451,8.07,1.14);
  glow(40.37,-Y+2.32,8.07,9,0xffbd72,3.75);
}

export function undercroft(ctx) {
  vaults(ctx);
  casks(ctx);
  landings(ctx);
  services(ctx);
  larder(ctx);
}
