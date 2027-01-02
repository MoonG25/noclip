import * as T from 'three';
import { Y, elevation, stairs } from './levels.js';
import { curvedHead } from './occlusion.js';
import { planLarder, surfaces } from './undercroft.js';

const f=-2, sides=[-1,1], iron=0x423f3c, salt=0xc2b8a1, rock=0x827c71;
const grateX=13.28, grilleRuns=[[2.18,4.08],[5.64,7.24],[8.76,9.53]];
const drainZ=13.1, waterX=21.65, drainBays=[10.76,15.78,19.8,23.85,28,33,38.62,41.53];

export function crypt(ctx) {
  masonry(ctx);
  fittings(ctx);
  lights(ctx);
  return culvert(ctx);
}

// The basement has its own heavy, irregularly spaced foundations. Vertical
// cuts in these walls and the radiating arch stones share one opening list.
export function planCrypt(m) {
  planLarder(m);
  const top=Y-.16;
  const parts=m.cryptParts=[], arches=m.cryptArches=[];
  const solid=(x,z,w,d,lo,hi,k)=>{
    const o={x,z,w,d,f,k,lo,hi};
    m.solid(o,lo,hi,k);
    return o;
  };
  const block=(x,z,w,d,k,h=top)=>{
    const part=solid(x,z,w,d,0,h,k);
    m.block(f,part);
    if(k==='crypt') m.walls.push(part);
    else parts.push(part);
  };
  function partition(vertical,axis,start,end,thickness,gaps) {
    let u=start;
    for(const [a,b] of [...gaps,[end,end]]) {
      const box=(l,r)=>vertical ? [axis,(l+r)/2,thickness,r-l] : [(l+r)/2,axis,r-l,thickness];
      if(a>u) block(...box(u,a),'crypt');
      if(b>a) {
        const entry=solid(...box(a,b),2.06,top,'crypt-arch');
        entry.rise=.48;
        m.solids.at(-1).intersects=curvedHead(entry,elevation(f)+entry.lo,entry.rise);
        arches.push(entry);
      }
      u=b;
    }
  }
  block(26,2,32,.38,'crypt');
  block(26,14,32,.38,'crypt');
  for(const x of [10,42]) block(x,8,.44,12,'crypt');
  partition(true,16,2,9.8,.51,[[3.4,5.4],[7.1,9]]);
  partition(true,24,2,9.8,.75,[[5,7.4]]);
  partition(true,33,2,9.8,.54,[[2.9,5.1],[7,9]]);
  partition(false,9.8,10,42,.49,[[11.35,14.35],[20.8,23.2],[24.6,27.1],[30.7,32.45],
    [35.9,38.1],[39.15,41]]);

  // Dripstone ribs frame a shallow, walkable gutter. Their upper portions
  // spring from the jambs beyond both sides of the running surface.
  for(const x of drainBays) {
    const rib=solid(x,11.93,.34,3.79,2.07,top,'culvert');
    rib.rise=1.02;
    m.solids.at(-1).intersects=curvedHead(rib,elevation(f)+rib.lo,rib.rise);
    arches.push(rib);
    block(x,13.713,.45,.192,'abutment',2.13);
    block(x,10.118,.41,.15,'abutment',2.13);
  }
  // A pair of full-length low vaults covers the eastern charnel chapel.
  for(const x of [35.39,39.65]) {
    const span=solid(x,5.86,4.26,7.45,2.20,top,'vault');
    span.rise=.65;
    m.solids.at(-1).intersects=curvedHead(span,elevation(f)+span.lo,span.rise);
    arches.push(span);
  }
  block(37.52,5.48,.63,.63,'pillar',2.27);
  for(const x of [34.97,37.42,39.87]) block(x,2.61,2.32,.84,'loculi',2.12);
  for(const [x,z] of [[34.24,6.1],[40.91,5.88]]) block(x,z,.91,2.14,'tomb',.79);
  block(10.66,6.11,.88,2.54,'bench',.48);
  // A player cannot pass between the bars. Rays can.
  for(const [a,b] of grilleRuns) {
    m.block(f,{x:grateX,z:(a+b)/2,w:.13,d:b-a});
    for(let z=a+.062;z<b;z+=.151) parts.push(solid(grateX,z,.05,.05,0,2.59,'bar'));
    for(const h of [.18,.92,2.41])
      parts.push(solid(grateX,(a+b)/2,.095,b-a,h-.043,h+.043,'strap'));
  }
  parts.push(solid(grateX,5.86,.24,7.36,2.57,top,'lintel'));
  for(const z of [4.09,5.64,7.24,8.76]) block(grateX,z,.15,.18,'post',2.57);
}

function masonry({map,place:b,tex,shade,zone,root}) {
  const base=elevation(f), {face,geometry}=surfaces();
  for(const {x,z,w,d,k,hi} of map.walls) {
    if(k!=='crypt') continue;
    const damp=z>=9.8;
    b(x,base+hi/2,z,w,hi,d,damp?0x757d79:0x998e79,'stone');
    b(x,base+.18,z,w+.048,.36,d+.049,damp?0x545f58:0x766d60,'stone');
    shade(x,base+.012,z,w+1.13,d+1.13);
  }
  for(const {x,z,w,d,lo,hi,rise,k} of map.cryptArches) {
    const vault=k==='vault', vertical=d>w && !vault;
    const radius=(vertical?d:w)/2, thick=(vertical?w:d)/2;
    const at=(angle,v,t=0)=>{
      const u=(radius+t)*Math.cos(angle);
      return [x+(vertical?v:u),base+lo+(rise+t)*Math.sin(angle),z+(vertical?u:v)];
    };
    const count=vault ? 17:13;
    let path=0;
    for(let j=0;j<count;j++) {
      const a=j*Math.PI/count,c=(j+1)*Math.PI/count;
      const p=at(a,-thick),q=at(c,-thick), delta=Math.hypot(...p.map((n,i)=>n-q[i]));
      face(p,q,at(c,thick),at(a,thick),vault?0xb0a692:rock,path*.34,.024,delta*.34,thick*.68);
      path+=delta;
      const key=j===(count-1)/2, depth=key ? .266 : .19;
      if(vault) {
        // Chamfered ribs have darker sides, with a narrow highlight below.
        for(const v of [-3.55,-.38,3.61]) {
          const point=(t,u,r)=>at(t,v+u,-r);
          const l=a+.005,r=c-.005;
          face(point(l,-.08,.11),point(r,-.08,.11),point(r,.08,.11),point(l,.08,.11),
            salt,.03,.018,.15,.066);
          for(const s of sides) face(point(l,.08*s,.11),point(r,.08*s,.11),
            point(r,.14*s,-.005),point(l,.14*s,-.005),0x807975,.01,.02,.15,.069);
        }
        continue;
      }
      for(const s of sides) {
        const v=thick*s, outer=(thick+(key ? .088 : .055))*s;
        const A=at(a,v),B=at(c,v);
        face(A,B,[B[0],base+hi,B[2]],[A[0],base+hi,A[2]],rock,path*.34,0,delta*.34,(hi-lo)*.34);
        const l=a+.008,r=c-.008, color=key ? 0xdbcba9:j%3?0xafa18a:0x928c80;
        face(at(l,v),at(r,v),at(r,outer,.016),at(l,outer,.016),0x796b59,.02,.01,.18,.02);
        face(at(l,outer,.016),at(r,outer,.016),at(r,outer,depth),at(l,outer,depth),
          color,.02,.01,.18,.08);
        face(at(l,outer,depth),at(r,outer,depth),at(r,v,depth),at(l,v,depth),0x685a4a,.02,.02,.19,.034);
      }
    }
    if(vault) {
      for(const v of [-3.55,-.38,3.61]) for(const s of sides)
        b(x+s*(radius-.056),base+2.152,z+v,.245,.125,.41,salt,'stone');
    } else if(k==='crypt-arch') {
      for(const s of sides) for(const [y,h,width] of [[1.01,2.02,.193],[2.03,.097,.272]]) {
        const u=s*(radius+width/2);
        b(x+(vertical?0:u),base+y,z+(vertical?u:0),vertical?w+.078:width,h,vertical?width:d+.078,
          0xb2a48d,'stone');
      }
      b(x,base+.009,z,w,.017,d,0xa19682,'flagstone');
    }
  }
  // Exposed excavation below the prison masonry. The survey boundary
  // stays behind the rough faces, within the plinth of the structural wall.
  for(const [start,end] of [[2.2,4.92],[7.3,9.56]]) {
    const ledge=(i,j)=>[10.22+.081*(1+Math.cos(i*1.85+2*j))*(1-j*.23),
      base+.42*j+.068*Math.sin(4*i+3*j),start+i*(end-start)/8];
    for(let i=0;i<8;i++) for(let j=0;j<4;j++)
      face(ledge(i,j),ledge(i+1,j),ledge(i+1,j+1),ledge(i,j+1),0x736c66,.04,.01,.13,.08,
        .62+.19*Math.sin(i*9+j*11));
  }
  const shell=new T.Mesh(geometry(),new T.MeshLambertMaterial({
    map:tex('stone'),vertexColors:true,side:T.DoubleSide,
  }));
  root.add(shell);
  zone(shell,'crypt');
}

function fittings({map,place:b,shade}) {
  const y=elevation(f);
  for(const {x,z,w,d,lo,hi,k} of map.cryptParts) {
    const mid=y+(hi+lo)/2;
    if(k==='bar' || k==='strap') {
      b(x,mid,z,w,hi-lo,d,k==='bar'?0x382f29:iron);
      if(k==='bar') for(const h of [.18,.92,2.41])
        b(x+.056,y+h,z,.024,.037,.037,0x97704c,'ball');
    } else if(k==='post') {
      b(x,mid,z,w,hi,d,0x543727,'wood');
      for(const h of [.19,1.11,2.31]) b(x,y+h,z,w+.022,.092,d+.015,iron);
    } else if(k==='bench') {
      b(x,mid,z,w-.12,hi,d-.12,rock,'stone');
      b(x,y+.415,z,d,.13,w,0x624933,'wood',Math.PI/2);
    } else if(k==='loculi') {
      // Recessed loculus closures. Lead dowels and a raised cross distinguish
      // a family tomb from the rows of smaller reused burial niches.
      b(x,mid,z-.05,w,hi,d-.10,0x514a40,'stone');
      for(let i=-1;i<=1;i++) for(let j=0;j<3;j++) {
        const u=x+.748*i,v=y+.37+j*.68;
        const c=[0x978d78,0xb2a287,0x867d69][(i+2*j+3)%3];
        b(u,v,z+.357,.696,.592,.116,c,'flagstone');
        b(u,v+.018,z+.416,.032,.273,.015,0x57493b);
        b(u,v+.08,z+.416,.168,.031,.015,0x57493b);
        for(const s of sides) b(u+s*.28,v-.222,z+.419,.038,.033,.022,iron);
      }
      b(x,y+2.06,z,w,.12,d,rock,'stone');
      b(x,y+.065,z,w,.13,d,rock,'stone');
    } else if(k==='tomb') {
      b(x,mid,z,w-.115,hi-.12,d-.125,0x897962,'stone');
      for(const h of [.09,.68]) b(x,y+h,z,w,.18,d,0x9c9288,'flagstone');
      for(const s of sides) {
        b(x+s*.307,y+.773,z,.027,.009,1.886,0x554e47);
        b(x,y+.773,z+s*.935,.626,.009,.028,0x554e47);
        b(x,y+.571,z+s*.998,w-.071,.058,.068,salt,'stone');
        b(x+s*.422,y+.571,z,.044,.058,d-.137,salt,'stone');
      }
      b(x,y+.779,z,.084,.018,1.72,salt);
      b(x,y+.779,z-.42,.548,.018,.091,salt);
      for(const s of sides) for(const t of sides)
        b(x+s*.397,y+.38,z+t*.854,.059,.421,.126,salt,'stone');
      shade(x,y+.011,z,w+1.12,d+1.12);
    } else {
      b(x,mid,z,w,hi-lo,d,k==='pillar'?salt:rock,'stone');
      if(k==='lintel') continue;
      const damp=k==='abutment';
      b(x,y+.245,z,w+.025,.49,d+.024,damp?0x484e4a:rock,'stone');
      b(x,y+hi-.085,z,w+.147,.17,d+.142,0xb6aa91,'stone');
      if(!damp) for(const s of sides) for(const t of sides)
        b(x+s*.292,y+1.14,z+t*.292,.135,1.89,.135,0xaca186,'column');
    }
  }
  // One slitted light well and grouped tally cuts at shoulder height.
  b(11.96,y+2.41,2.207,.55,1.16,.034,0x292a27);
  b(11.96,y+2.43,2.236,.125,.86,.026,0x8aa9b9,'lit');
  for(const s of sides) {
    b(11.96+s*.293,y+2.41,2.253,.16,1.16,.217,0x9a8f7b,'stone',s*.53);
    b(11.96,y+2.41+s*.55,2.243,.85,.145,.191,rock,'stone');
  }
  for(let j=0;j<3;j++) {
    const u=11.37+j*.375, v=y+1.276+j*.035;
    for(let i=0;i<4;i++)
      b(u+i*.052,v,2.197,.009,.172+Math.sin(i*15+j)*.063,.009,0x382e26,'plain',0,0,.084*i);
    b(u+.08,v,2.202,.277,.012,.01,0x4c4235,'plain',0,0,.35);
  }
  for(const s of sides) {
    const z=6.04+s*1.33;
    b(10.36,y+1.35,z,.343,.111,.102,iron);
    b(10.55,y+1.25,z,.243,.243,.56,0x49382d,'ring',Math.PI/2);
  }
  // Bronze threshold strips cap the dry steps. A drainage channel, loose
  // pale salts and darker coping follow the opposite, waterlogged landing.
  for(const {x,from,width,lo,hi} of stairs) {
    if(from!==f) continue;
    const wet=x<24;
    for(const [base,z] of [[y,lo-.29],[y+Y,hi+.29]]) {
      b(x,base+.008,z,width,.015,.57,wet?0x4e5e60:0x958375,'flagstone');
      for(const s of sides)
        b(x+s*.73,base+.02,z,.085,.02,.57,wet?iron:0xb08c51);
      if(wet) for(let j=-8;j<=8;j++) b(x+j*.086,base+.019,z,.048,.019,.161,iron);
    }
  }
}

function lights({place:b,glow,halo}) {
  const blue=0x8eafba, gold=0xffbb67, y=elevation(f);
  for(const [x,z,h,col] of [
    [11.96,2.67,2.41,blue],[15.07,7.08,2.41,gold],[19,2.6,2.24,blue],
    [22,6.1,2.49,0x8db4ac],[29,2.6,2.24,gold],[31.55,7.49,2.55,gold],
    [35.6,4.07,2.32,0xeaaa71],[39.46,7.47,2.35,gold],
    [14.29,11.88,2.39,0xcd9870],[21.65,12.37,2.44,0x82b5c3],
    [30.3,12,2.42,blue],[37.56,11.78,2.38,0xdca473],
  ]) {
    if(x!==11.96) {
      b(x,y+(h+3.84)/2,z,.024,3.84-h,.024,iron);
      b(x,y+h,z,.163,.23,.163,col,'shade');
      for(const s of sides) {
        b(x,y+h+s*.123,z,.20,.046,.20,iron,'column');
        b(x+s*.073,y+h,z,.016,.246,.021,iron);
      }
    }
    halo(x,y+h,z,1.14,col);
    glow(x,y+h-.13,z,col===gold?10:8,col,3.75);
  }
}

function culvert({root,place:b,zone}) {
  const y=elevation(f);
  const slope=.0017;
  // A fall towards the western sluice. The wettest point below the
  // service drain stays at +2 cm, and both banks remain traversable.
  for(let i=0;i<35;i++) {
    const x=10.68+i*.9;
    b(x,y+.019+(x-waterX)*slope*.5,12.376,.886,.055,.195,i%5?rock:0x9b927e,'stone');
  }
  b(10.246,y+.576,drainZ,.041,1.133,1.34,0x151e20);
  for(let j=-4;j<=4;j++)
    b(10.31,y+.555,drainZ+j*.134,.092,1.11,.046,iron);
  for(const h of [.28,.955]) b(10.38,y+h,drainZ,.045,.089,1.31,iron);

  const time={value:0};
  // Project reflected view rays into the next actual transverse arch.
  // Only its springing and lower stones survive the turbulence and silt.
  const surface=new T.Mesh(new T.PlaneGeometry(31.5,1.32),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{time,arches:{value:drainBays},inlet:{value:new T.Vector2(waterX,13.55)}},
    vertexShader:`
      varying vec3 world;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        world=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      uniform float time;
      uniform float arches[8];
      uniform vec2 inlet;
      varying vec3 world;
      void main(){
        vec2 p=world.xz;
        float r=length(p-inlet);
        float ring=pow(max(0.,sin(47.*r-11.*time)),7.)*exp(-3.*r);
        float wave=.032*sin(28.*p.x+3.*time+cos(p.y*53.))+.028*sin(17.*p.x+55.*p.y+5.*time)+.1*ring;
        wave+=.012*cos(9.*p.x+time+5.*sin(54.*p.y+p.x+time));
        vec3 ray=normalize(world-cameraPosition);
        ray.y=-ray.y+wave;
        float d=99.;
        for(int i=0;i<8;i++){
          float t=(arches[i]-p.x)/(ray.x+.00001);
          if(t>0.)d=min(d,t);
        }
        float h=ray.y*d;
        float z=(ray.z*d+p.y+wave-11.93)/1.895;
        float edge=2.07+1.02*sqrt(max(0.,1.-z*z));
        float cap=(1.-smoothstep(.06,.19,abs(h-edge)))*(1.-smoothstep(2.45,3.2,h));
        float pier=(1.-smoothstep(.04,.085,abs(abs(z)-.968)))*step(.01,h)*step(h,2.1);
        float reflection=(cap+pier)*(.65+.26*cos(h*16.))*(1.-smoothstep(5.,13.,d))
          *(1.-smoothstep(1.,1.04,abs(z)));
        float highlights=smoothstep(.038,.083,abs(wave))*smoothstep(.07,.88,sin(4.5*p.x+6.*p.y));
        float fade=1.-smoothstep(4.,16.,distance(world,cameraPosition));
        float margin=smoothstep(.43,.665,abs(p.y-13.1+wave*.7));
        vec3 col=vec3(.004,.011,.014)+fade*(vec3(.073,.068,.048)*reflection+
          vec3(.14,.23,.25)*ring+vec3(.027,.058,.066)*highlights+
          vec3(.008,.015,.019)*(.55+.4*sin(1.8*p.x+p.y*6.+wave*6.)));
        gl_FragColor=vec4(col*(1.-margin*.44),.78-.31*margin);
      }`,
  }));
  surface.rotation.set(-Math.PI/2,0,slope,'ZXY');
  surface.position.set(26,y+.02+(26-waterX)*slope,drainZ);
  root.add(surface);
  zone(surface,'crypt');
  return t=>{time.value=t;};
}
