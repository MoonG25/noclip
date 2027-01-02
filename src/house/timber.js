import { elevation, openings } from './levels.js';
import { belfry } from './belfry.js';
import * as T from 'three';
import { Y, stairs } from './map.js';
import { limbs, crowns } from './treePlan.js';
import { RNG } from '../core/rng.js';

const walnut=0x4f3022, dark=0x361f16, oak=0x805035, bead=0x94613d;
const brass=0xb59150, iron=0x362c25, sides=[-1,1];

// Fixed and swinging work both run off a 1 m rod with a break at the
// 2.45 m rail. The leaf has no enclosing architrave to give it away.
export function panelling(put, length, start, end) {
  const count=Math.round(length), pitch=length/count;
  for(let i=0;i<count;i++) {
    const u=(i+.5)*pitch-length/2;
    for(const [low,high] of [[0,1.07],[1.07,2.45],[2.45,3.84]]) {
      if(low<start || high>end) continue;
      const h=high-low,y=(high+low)/2;
      put(u,y,0,pitch,h,.19,dark,'wood');
      for(const j of [-1,0,1]) {
        const w=(pitch-.15)/3;
        put(u+j*w,y,0,w-.004,h-.14,.205,j===0?0x67402b:0x633b29,'wood');
      }
      for(const s of sides) {
        put(u+s*(pitch/2-.021),y,0,.041,h,.264,oak,'wood');
        put(u+s*(pitch/2-.059),y,0,.032,h-.12,.238,bead,'wood');
        put(u,y+s*(h/2-.032),0,pitch-.084,.063,.268,oak,'wood');
        put(u,y+s*(h/2-.079),0,pitch-.15,.03,.24,bead,'wood');
        for(const t of sides)
          put(u+s*(pitch/2-.024),low+.073,t*.135,.015,.015,.009,dark,'plain');
      }
    }
  }
  if(start===0) {
    put(0,.125,0,length,.146,.29,walnut,'wood');
    put(0,.2,0,length,.029,.313,oak,'wood');
    put(0,1.07,0,length,.033,.298,bead,'wood');
  }
  if(end>2.45) {
    put(0,3.69,0,length,.19,.302,oak,'wood');
    put(0,3.8,0,length,.076,.34,walnut,'wood');
  }
}

function greatHall({place:b}) {
  // Form trimmers beside each well, cutting the joists to the same schedule
  // as the floor slab. Never run a full-length beam across an open gallery.
  const wells=openings[1].filter(([x])=>x<16);
  function joist(runningX,fixed,begin,end,y,w,h,c) {
    let a=begin;
    const draw=stop=>{
      if(stop<=a) return;
      const mid=(stop+a)/2;
      b(runningX?mid:fixed,y,runningX?fixed:mid,
        runningX?stop-a:w,h,runningX?w:stop-a,c,'wood');
    };
    for(const [l,r,t,d] of wells) {
      const [from,to,left,right]=runningX?[t,d,l,r]:[l,r,t,d];
      if(fixed+w/2<=from || fixed-w/2>=to)continue;
      draw(left);
      a=right;
    }
    draw(end);
  }
  for(const [l,r,t,d] of wells) {
    for(const u of [l,r])for(const z of [t,d]){
      b(u,4.49,z,.181,1.081,.181,walnut,'wood');
      b(u,5.004,z,.222,.085,.222,oak,'wood');
      b(u,5.059,z,.189,.031,.189,brass);
      b(u,3.798,z,.219,.403,.202,iron);
      for(const s of sides)b(u+s*.112,3.805,z,.052,.029,.052,brass,'column',0,0,Math.PI/2);
    }
    for(const z of [t,d]){
      const offset=z===t?-.11:.11;
      b((l+r)/2,3.725,z+offset,r-l+.23,.219,.177,oak,'wood');
    }
  }
  for(const [z,y] of [[19,3.84],[27.55,7.84]]) {
    b(10,y-.048,z,.64,.096,.64,walnut,'column');
    b(10,y-.111,z,.46,.087,.46,brass,'column');
    b(10,y-.199,z,.236,.204,.236,iron,'column');
  }
  // The large joists carry the gallery. Stop the arch braces at the
  // underside of each beam, with pins passing through the tenons.
  // Tie into the north masonry, then bear between openings. The quarter
  // metre offset keeps western corbels on the return beside the arch.
  joist(true,16.2,5.045,15.955,3.66,.31,.36,walnut);
  b(10.5,3.66,31.79,10.91,.36,.31,walnut,'wood');
  for(const z of [19.75,23.75,27.75]) {
    joist(true,z,5.045,15.955,3.66,.31,.36,walnut);
    joist(true,z,5.045,15.955,3.49,.24,.062,oak);
    for(const s of sides) {
      const x=10.5+s*5.19;
      for(const [v,y,w,h,d] of [[.1,2.58,.23,.15,.31],[.055,2.72,.34,.16,.38],[0,2.83,.45,.07,.46]])
        b(x+s*v,y,z,w,h,d,0xaf997c,'stone');
      b(x,3.19,z,.21,.68,.22,walnut,'wood');
      b(x-s*.43,3.15,z,1.08,.15,.19,oak,'wood',0,0,-s*.69);
      b(x-s*1.01,3.4,z,.57,.116,.191,oak,'wood',0,0,-s*.28);
      for(const q of sides) for(const [u,h] of [[.07,2.88],[1.21,3.5],[.02,3.61]]) {
        b(x-s*u,h,z+q*.136,.051,.051,.053,dark,'column',0,Math.PI/2);
      }
      b(x-s*.31,3.66,z,.083,.362,.315,iron);
    }
    for(const x of [7,9.9,13.85]) {
      if(wells.some(([l,r,t,d])=>x>l && x<r && z>t && z<d))continue;
      b(x,3.58,z,.135,.267,.321,iron);
      for(const t of sides) b(x,3.6,z+t*.161,.045,.045,.038,brass,'column',0,Math.PI/2);
    }
  }
  for(let i=0;i<12;i++)
    joist(false,5.59+i*.89,16.16,31.84,3.77,.108,.14,i===4?0x90603a:0x5e3825);

  // Moulded ribs above the minstrels, visible from the floor through both
  // wells. The west chamber at 16..24 retains its own lower panelling.
  for(const z of [16.24,19.77,23.75,27.55,31.65]){
    const left=z<24?10:2;
    b((left+16)/2,7.693,z,16-left,.29,.229,walnut,'wood');
    b((left+16)/2,7.539,z,16-left,.053,.167,oak,'wood');
    for(const s of sides) {
      const x=s===1 ? 15.79 : left+.21;
      b(x,7.14,z,.182,.91,.21,walnut,'wood');
      b(x,6.604,z,.352,.18,.334,0x9c8a6a,'stone');
      b(x-s*.339,7.136,z,.957,.131,.145,oak,'wood',0,0,-s*.827);
      b(x-s*.878,7.465,z,.607,.126,.149,oak,'wood',0,0,-s*.199);
    }
  }
}

// A shallow series of trusses under the defensive walkway. No member
// crosses the headroom of the two stairs rising through this ceiling.
function attic({place:b}) {
  const top=elevation(-5)-.16;
  // Corbels must bear on stone at BOTH z=2 and z=16. Offset the bays
  // beside the two stairs to miss their landings and the window reveals.
  for(const x of [3.23,7.58,9.46,13.51,16.13,19.47,23.49,28.52,30.49,34.54,39.58]){
    b(x,top-.945,9,.167,.18,13.82,walnut,'wood');
    b(x,top-.512,9,.152,1.022,.186,oak,'wood');
    b(x,top-1.04,9,.247,.105,.291,iron);
    for(const s of sides) {
      const z=9+6.771*s;
      b(x,top-1.115,z,.333,.172,.352,0xb8a078,'stone');
      b(x,top-1.252,z,.279,.128,.224,0x9e8e78,'stone');
      b(x,top-.51,9+s*3.416,.151,.168,6.941,oak,'wood',0,s*.123);
      b(x,top-.68,9+s*1.136,.136,.138,2.421,oak,'wood',0,s*.255);
      b(x,top-.926,z-s*.312,.205,.247,.082,iron);
      for(const q of sides) {
        b(x+q*.11,top-.919,z-s*.315,.043,.023,.043,brass,'column',0,0,Math.PI/2);
        b(x+q*.081,top-.656,9+s*.105,.054,.036,.054,iron,'column',0,0,Math.PI/2);
      }
    }
  }
  // Continuous plates over the windows. Only the intermediate purlins
  // are interrupted by the stair wells, let into their four trimmers.
  for(const z of [2.29,5.72,9,12.28,15.71]) {
    const spans=z<4 || z>13 ? [[2,42]] : [[2,11],[13,32],[34,42]];
    for(const [a,c] of spans) {
      const depth=Math.abs(z-9)*.123;
      b((a+c)/2,top-.097-depth,z,c-a,.17,.165,walnut,'wood');
    }
  }
  for(const x of [11,13,32,34]) b(x,top-.249,8.124,.176,.498,8.536,walnut,'wood');
}

function flight({place:b}, {x,lo,hi,width,from}) {
  const grand=x===18, dz=hi-lo, start=elevation(from);
  const slope=-Math.atan(Y/dz);
  for(const s of sides) {
    const X=x+s*(width/2-.052);
    for(const t of [0,1]) {
      const y=start+Y*t, z=lo+dz*t, size=grand?.21:.147;
      b(X,y+.55,z,size,1.1,size,walnut,'wood');
      for(const h of [.14,.81,1.08]) {
        b(X,y+h,z,size*1.18,.103,size*1.18,oak,'wood');
        b(X,y+h+.045,z,size*1.21,.017,size*1.21,brass);
      }
      if(grand) {
        b(X,y+.48,z,size+.014,.42,size-.066,oak,'wood');
        b(X,y+1.16,z,.177,.17,.177,dark,'column');
        b(X,y+1.31,z,.244,.233,.244,brass,'ball');
        b(X,y+1.437,z,.041,.049,.041,brass,'column');
      }
    }
    const run=(h,w,H,color)=>b(X,start+2+h,(hi+lo)/2,w,H,Math.hypot(Y,dz),color,'wood',0,slope);
    run(.914,.134,.127,walnut);
    run(.988,.153,.042,oak);
    run(.105,.102,.167,walnut);
    for(let i=1;i<24;i++) {
      const t=i/24, y=start+Y*t,z=lo+t*dz;
      b(X,y+.514,z,.054,.75,.054,oak,'wood');
      if(!grand) continue;
      b(X,y+.327,z,.091,.27,.091,walnut,'column');
      b(X,y+.467,z,.119,.142,.119,oak,'ball');
      for(const h of [.238,.53,.788]) b(X,y+h,z,.096,.036,.096,h===.53?brass:walnut,'column');
    }
  }
  if(grand) for(let i=1;i<24;i++) {
    const y=start+Y*i/24+.028,z=lo+dz*i/24+.053;
    b(x,y,z,.038,2.28,.038,brass,'column',0,0,Math.PI/2);
    for(const s of sides) {
      b(x+s*1.11,y,z,.066,.073,.074,brass,'ball');
      b(x+s*1.11,y-.017,z,.072,.03,.105,iron);
    }
  }
}

// Cut a fluted bole and irregular tapering branches into one mesh. Secondary
// shoots stay above the opposing lower windows, leaving the court readable.
function oakTree({root,shade}) {
  const rng=new RNG(1642), xyz=[], indices=[], colors=[];
  const axis=new T.Vector3(), side=new T.Vector3(), up=new T.Vector3(), c=new T.Color();
  function limb(x,y,z,r,u,v,w,R, detail=6) {
    axis.set(u-x,v-y,w-z).normalize();
    side.set(1,0,0).cross(axis).normalize();
    up.crossVectors(axis,side);
    const base=xyz.length/3;
    for(const [a,b,d,radius] of [[x,y,z,r],[u,v,w,R]]) {
      for(let i=0;i<detail;i++) {
        const t=i*2*Math.PI/detail, fluting=i%2 ? .94 : 1;
        const A=Math.cos(t)*fluting*radius, B=Math.sin(t)*fluting*radius;
        xyz.push(a+A*side.x+B*up.x,b+A*side.y+B*up.y,d+A*side.z+B*up.z);
        c.setHex(i%4===0 ? 0x484638:0x3a302b).multiplyScalar(rng.range(.66,1.31));
        colors.push(c.r,c.g,c.b);
      }
    }
    for(let i=0;i<detail;i++) {
      const a=base+i,b=base+(i+1)%detail;
      indices.push(a,b,a+detail,b,b+detail,a+detail);
      if(i>=2) indices.push(base+detail,base+detail+i-1,base+detail+i);
    }
  }
  for(const segment of limbs) limb(...segment,segment[3]>.15?16:9);
  function spray([x,y,z,r],heading,n,leaf=false) {
    const length=rng.range(.35,.84)*n/3;
    const end=[Math.min(27.46,x+Math.cos(heading)*length),y+length*rng.range(.4,1.62),
      Math.max(16.68,z+Math.sin(heading)*length),r*.55];
    limb(x,y,z,r,...end,4);
    if(n>1) for(const s of sides) spray(end,heading+s*rng.range(.18,1.42),n-1,leaf);
    if(leaf && n<3) {
      for(let i=0;i<5;i++) {
        const a=rng.range(-1.23,1.23)+heading, f=rng.range(.46,1.03);
        const X=x+(end[0]-x)*f,Y=y+(end[1]-y)*f,Z=z+(end[2]-z)*f;
        const base=xyz.length/3;
        const w=rng.range(.04,.086), u=Math.cos(a)*w, v=Math.sin(a)*w;
        xyz.push(X,Y,Z,X+u-v,Y+.056,Z+u+v,X+3*u,Y-.059,Z+3*v,X+u+v,Y+.027,Z+v-u);
        c.setHex(rng.pick([0xac6e2c,0x997739,0xcd9434,0xe6ac48,0xd57123,0xaf6651]));
        for(let k=0;k<4;k++)colors.push(c.r,c.g,c.b);
        indices.push(base,base+1,base+2,base,base+2,base+3);
      }
    }
  }
  for(const p of crowns) {
    const angle=Math.atan2(p[2]-19,p[0]-23.5);
    for(const s of sides) spray(p,angle+s*.56,4);
  }
  // A surviving leader and an old cut limb rise beyond the lower windows.
  // The October crown is open, with a few curled leaves at the twig tips.
  const leader=[[23.46,5.72,19.08,.126],[23.22,6.8,19.63,.109],
    [23.34,7.71,20.23,.099],[23.15,8.96,20.61,.077],[22.55,9.87,20.7,.059],
    [22.48,10.44,21.24,.051],[22.06,11.46,22.41,.041]];
  for(let j=1;j<leader.length;j++) {
    const branch=leader[j];
    limb(...leader[j-1],...branch,8);
    for(const s of sides) {
      const heading=j*2.4+s*.68;
      const [x,y,z,r]=branch;
      const tip=[x+Math.cos(heading)*1.24,y+rng.range(.39,1.37),z+Math.sin(heading)*1.19,r*.49];
      limb(...branch,...tip);
      spray(tip,heading,3,j>1);
    }
  }
  shade(23.5,.012,19,3.61,2.93);
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6, x=Math.cos(a), z=Math.sin(a), run=rng.range(.73,1.46);
    limb(23.47,.34,19,.195,23.5+x*run,-.04,19+z*run,.069);
  }
  for(let i=0;i<145;i++) {
    const a=rng.range(0,2*Math.PI), d=rng.range(.58,1.15);
    const x=23.5+Math.cos(a)*d,z=19+Math.sin(a)*d;
    const start=xyz.length/3;
    xyz.push(x-.043,.014,z,x+.048,.014,z+.04,x+rng.range(-.13,.13),rng.range(.055,.245),z+rng.range(-.15,.15));
    colors.push(.025,.039,.014,.029,.041,.014,.124,.16,.074);
    indices.push(start,start+1,start+2);
  }
  const geo=new T.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  root.add(new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})));
}

export function timber(ctx) {
  for(const wall of ctx.map.walls) if(wall.k==='panel') {
    const {len,put}=ctx.wallFrame(wall);
    panelling(put,len,0,3.84);
    const along=wall.d>wall.w;
    ctx.shade(wall.x,elevation(wall.f)+.014,wall.z,along?1:len*1.31,along?len*1.31:1);
  }
  const secret=ctx.map.doors.secret;
  const {len,put}=ctx.wallFrame(secret);
  panelling(put,len,secret.height,3.84);
  greatHall(ctx);
  attic(ctx);
  belfry(ctx);
  for(const s of stairs) if(!s.spiral) flight(ctx,s);
  oakTree(ctx);
}
