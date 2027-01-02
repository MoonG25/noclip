import * as T from 'three';
import { texture } from './studio.js';

const pi = Math.PI, {sin,cos,abs,sqrt,max,min} = Math;
const smooth = x => max(0,min(1,x));
const bump = (x,r) => Math.exp(-((x/r)**2));
const wool = 0x74503e, hem = 0x4a322c, trousers = 0x383746, sock = 0x5b5556;
const skin = 0xb27c61, pale = 0xc89d80, rose = 0x9c5344, lip = 0x865043, sepia = 0x633e34;
const hair = 0x2c2321, ash = 0x594638;
const V = (x=0, y=0, z=0) => new T.Vector3(x,y,z);

function node(parent, name, x=0, y=0, z=0) {
  const n = new T.Group();
  n.name = name;
  n.position.set(x,y,z);
  parent.add(n);
  return n;
}

// Build each rigid part as a single indexed, vertex-painted surface. Coordinates
// are in metres except for a link's longitudinal axis, scaled to its joint span.
function mould() {
  const position=[], colour=[], uv=[], triangles=[], tints=new Map();
  const vertex = (x,y,z,c,gain=1,u=0,v=0) => {
    if (!tints.has(c)) tints.set(c,new T.Color(c));
    const rgb=tints.get(c);
    position.push(x,y,z);
    colour.push(rgb.r*gain,rgb.g*gain,rgb.b*gain);
    uv.push(u,v);
  };
  function patch(cols,rows,emit,wrap=true,reverse=false) {
    const start=position.length/3, width=wrap?cols:cols+1;
    for(let j=0;j<=rows;j++) for(let i=0;i<width;i++){
      emit(i/cols,j/rows,i,j);
      if(!j || (!wrap && i===cols))continue;
      const a=start+(j-1)*width+i,b=a+(i+1===width?1-width:1);
      if(reverse) triangles.push(a,a+width,b,b,a+width,b+width);
      else triangles.push(a,b,a+width,b,b+width,a+width);
    }
  }
  // Section = height, horizontal radius, depth radius, centre z, x and tint.
  function loft(c,rings,n=16,warp) {
    patch(n,rings.length-1,(u,v,i,j)=>{
      const [y,w,d,z=0,x=0,gain=1,col=c]=rings[j];
      const a=(u-.5)*2*pi;
      const q=[x+sin(a)*w,y,z+cos(a)*d,col,gain,u,y];
      if(warp)warp(q,a,j);
      vertex(...q);
    });
  }
  function oval(c,x,y,z,w,h,d,n=10) {
    const rows=Math.ceil(n*.6);
    patch(n,rows,(u,v)=>{
      const a=u*2*pi,b=(v-.5)*pi;
      vertex(x+w*sin(a)*cos(b),y+h*sin(b),z+d*cos(a)*cos(b),c,.88+.12*sin(b),u,v);
    });
  }
  function cord(c,r,pts,n=6) {
    const path=pts.map(p=>V(...p));
    const side=V(),top=V(),axis=V(),q=V();
    patch(n,path.length-1,(u,v,i,j)=>{
      if(!i){
        axis.subVectors(path[min(j+1,path.length-1)],path[max(0,j-1)]).normalize();
        if(!j)top.set(0,abs(axis.y)<.94?1:0,abs(axis.y)<.94?0:1);
        side.crossVectors(axis,top).normalize();
        top.crossVectors(side,axis);
      }
      const a=2*pi*u, radius=r*(pts[j][3]??1);
      q.copy(path[j]).addScaledVector(side,sin(a)*radius).addScaledVector(top,cos(a)*radius);
      vertex(q.x,q.y,q.z,c,1,u,v);
    });
  }
  function mesh(parent,mat,name) {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(position,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colour,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(triangles);
    g.computeVertexNormals();
    const m=new T.Mesh(g,mat);
    m.name=name;
    parent.add(m);
    return m;
  }
  return {vertex,loft,oval,cord,patch,mesh,position};
}

const jaw = [
  [-.106,.002,.002,.078],[-.102,.038,.024,.076],[-.094,.06,.052,.067],
  [-.083,.078,.080,.049],[-.072,.084,.098,.028],[-.061,.089,.109,.014],
  [-.048,.093,.118,.009],[-.038,.095,.121,.008],[-.024,.098,.125,.005],
  [-.016,.100,.128,.002],[-.006,.104,.129,0],[.008,.108,.132,-.005],
  [.02,.111,.134,-.009],[.033,.113,.135,-.012],[.046,.111,.136,-.015],
  [.055,.110,.137,-.016],[.068,.111,.139,-.015],[.08,.112,.144,-.012],
  [.091,.113,.147,-.011],[.101,.114,.147,-.012],[.115,.116,.145,-.014],
  [.131,.116,.142,-.016],[.147,.114,.137,-.017],[.162,.110,.131,-.018],
  [.186,.099,.116,-.017],[.207,.079,.092,-.017],[.221,.047,.057,-.018],
  [.228,.001,.001,-.018],
];

// Sample the same horizontal sections for the receding hairline and the ends
// of the eyelid folds. The two shapes must meet the skin at every azimuth.
function skullSection(y) {
  let i=1;
  while (i<jaw.length-1 && y>jaw[i][0]) i++;
  const a=jaw[i-1], b=jaw[i], t=smooth((y-a[0])/(b[0]-a[0]));
  return [1,2,3].map(k=>a[k]+t*(b[k]-a[k]));
}
function facialRelief(x,y) {
  const l=abs(x);
  const orbit=bump(l-.048,.032)*bump(y-.056,.024);
  const cheek=bump(l-.067,.025)*bump(y-.022,.025);
  const furrow=bump(l-.025+1.1*(y+.01),.008)*bump(y+.021,.019);
  const brow=bump(l-.046,.038)*bump(y-.083,.013);
  const muzzle=bump(l,.056)*bump(y+.034,.034);
  const depth=.017*cheek-.020*orbit+.012*brow+.009*muzzle-.004*furrow
    +.005*bump(y+.082,.012)*bump(l,.039)-.008*bump(l-.07,.023)*bump(y+.027,.023);
  return {depth,orbit,cheek,furrow,brow};
}

// Keep just the small, changing bands of the face. All offsets are taken
// from rest coordinates, including after a skipped frame or a retry.
function expression(geometry,bands){
  // Store each muscle's vertices together so an inhale does not upload
  // the rigid ears, brows or cheeks. Keep the original triangle order.
  const {position}=geometry.attributes;
  const order=new Uint16Array(position.count);
  let count=0;
  for(const band of bands.sort((a,b)=>a.drive-b.drive)){
    const old=band.start/3;
    band.start=3*count;
    for(let i=0;i<band.rest.length/3;i++)order[old+i]=++count;
  }
  for(let i=0;i<order.length;i++)if(!order[i])order[i]=++count;
  for(const attr of Object.values(geometry.attributes)){
    const data=attr.array,copy=data.slice(),n=attr.itemSize;
    for(let i=0;i<order.length;i++){
      const at=(order[i]-1)*n;
      for(let j=0;j<n;j++)data[at+j]=copy[i*n+j];
    }
  }
  const index=geometry.index.array;
  for(let i=0;i<index.length;i++)index[i]=order[index[i]]-1;
  const values=[0,0,0];
  position.setUsage(T.DynamicDrawUsage);
  return (breath,press,blink)=>{
    if(values[0]===breath&&values[1]===press&&values[2]===blink)return;
    values[0]=breath;
    values[1]=press;
    values[2]=blink;
    let first=position.array.length,last=0;
    for(const band of bands){
      const {start,rest,delta,drive}=band;
      if(values[drive]===band.value)continue;
      band.value=values[drive];
      for(let i=0;i<rest.length;i++)position.array[start+i]=rest[i]+delta[i]*band.value;
      first=min(first,start);
      last=max(last,start+rest.length);
    }
    // A culled face can still have a pending range from the previous tick.
    for(const range of position.updateRanges){
      first=min(first,range.start);
      last=max(last,range.start+range.count);
    }
    position.clearUpdateRanges();
    position.addUpdateRange(first,last-first);
    position.needsUpdate=true;
  };
}

function head(skull,mat,wet) {
  const lod=new T.LOD(), near=node(lod,'portrait'), far=node(lod,'profile');
  skull.add(lod);
  lod.addLevel(near,0);
  lod.addLevel(far,7.5,.1);
  const {oval,cord,loft,patch,vertex,mesh,position}=mould(), eyes=[], bands=[];
  function muscle(start,drive,offset){
    const rest=Float32Array.from(position.slice(start)), delta=new Float32Array(rest.length);
    for(let i=0;i<rest.length;i+=3)
      delta.set(offset(rest[i],rest[i+1],rest[i+2],i/3),i);
    bands.push({start,drive,rest,delta,value:0});
  }
  // The cheeks sit on the same surface as the temples and jaw. Shade the
  // orbit and beard shadow in the mesh so that neither casts a fake glint.
  loft(skin,jaw,80,(q,a)=>{
    const [x,y]=q, l=abs(x), face=smooth(3*cos(a));
    const {depth,orbit,cheek,furrow,brow}=facialRelief(x,y);
    q[2]+=face*depth;
    q[4]=.82+.18*cos(a)+face*(.11*brow-.53*orbit-.18*furrow-.09*bump(y+.061,.009))
      +.026*sin(x*962+y*376);
    if(y<-.047 || (l>.065 && y<-.015))q[3]=0x956651;
    if(y<-.088 || (l>.082&&y<-.047))q[3]=0x8f4e3b;
    if(cheek>.25 && face)q[3]=0xc79078;
    if(orbit>.27 && face)q[3]=0x935e51;
  });
  // Root, bridge, tip, wings and columella.
  loft(skin,[[-.017,.003,.01,.144],[-.012,.011,.02,.147],[-.006,.019,.026,.148],
    [.003,.021,.029,.15,0,1,0xc38a70],[.011,.019,.025,.149,0,1,pale],
    [.02,.016,.025,.143],[.039,.014,.023,.136],[.059,.014,.021,.127],[.086,.022,.018,.119],
    [.096,.015,.016,.116]],20,(q)=>{q[0]+=.003*bump(q[1],.032)});
  for(const s of [-1,1]){
    const wing=position.length;
    oval(rose,s*.019,-.003,.142,.014,.012,.015,12);
    oval(0x46281f,s*.015,-.010,.153,.008,.0048,.005);
    muscle(wing,0,(x,y)=>[s*.0027*smooth((abs(x)-.004)/.018),.0014*smooth((y+.016)/.016),.0011]);
    cord(0xb98467,.0027,[[s*.006,-.012,.142],[s*.009,-.023,.139],[s*.011,-.03,.141]]);
    // Folded auricle, concha, helix.
    oval(rose,s*.114,.019,-.009,.022,.049,.027,14);
    oval(sepia,s*.123,.024,.004,.01,.028,.015,12);
    oval(rose,s*.12,.003,.016,.007,.011,.006,8);
    cord(0x82372d,.0016,[[s*.119,-.011,.011,.2],[s*.126,.012,.018],[s*.13,.044,.01,.35]],5);
    cord(skin,.006,[[s*.113,-.019,.001,.4],[s*.129,-.003,.004],[s*.135,.033,.005],
      [s*.129,.062,0],[s*.119,.069,-.014],[s*.108,.056,-.02,.45]]);
    cord(0xc08d74,.004,[[s*.119,.016,.018,.3],[s*.129,.036,.015],[s*.119,.053,.011,.45]]);
    // Eye pivots stay independent. The lids are fixed to the skull, wrapping
    // the ball above and below the opening instead of rotating with the iris.
    const x=s*.047, y=.056+s*.002, z=.096, r=.025;
    const globe=mould();
    globe.oval(0xa6927a,0,0,0,r,r,r,18);
    globe.oval(0x302927,0,0,.023,.010,.010,.0024,16);
    globe.oval(0x634834,0,0,.024,.0086,.0086,.0018,16);
    globe.oval(0x110e10,0,0,.025,.0054,.0054,.0012,14);
    const eye=globe.mesh(near,wet,'eye');
    eye.position.set(x,y,z);
    eyes.push(eye);
    for(const sign of [-1,1]){
      const lid=position.length;
      patch(24,7,(u,v,i,j)=>{
        const t=2*u-1, h=1-t*t;
        const dx=t*(.024+.011*v);
        const dy=sign*((sign===1?.007-s*.0015:.006)*h+.03*v)+.0015*t*s;
        const dz=sqrt(max(.00001,.027**2-dx*dx-dy*dy));
        const [w,d,offset]=skullSection(y+dy);
        const edge=offset+d*sqrt(max(0,1-((x+dx)/w)**2))+facialRelief(x+dx,y+dy).depth;
        const depth=max(z+dz,edge+.004*sin(v*pi)-.005*v)-.008*t**10;
        vertex(x+dx,y+dy,depth,j===0?(sign===1?0x341c1a:rose):j===1?0xab745f:j===2?0xb8856c:
          j===3?0x9c6754:0xbf9175, .93+.07*h);
      },false,sign<0);
      muscle(lid,2,(px,py,pz,index)=>{
        const t=(index%25)/12-1,k=(1-Math.floor(index/25)/7)**2;
        const dy=(y-.002*(1-t*t)+.0015*t*s-py)*k;
        return [0,dy,.0018*k*(1-t*t)];
      });
    }
    cord(0x805246,.0018,[[s*.025,y-.008,.118,.3],[s*.038,y-.018,.123],
      [s*.061,y-.02,.119],[s*.08,y-.009,.102,.2]]);
    cord(hair,.0052,[[s*.014,.087,.14,.4],[s*.03,.087,.144],
      [s*.052,.092,.135,1.17],[s*.07,.092,.118],[s*.089,.082,.087,.14]],8);
    cord(0x855947,.0013,[[s*.027,-.009,.139,.4],[s*.041,-.025,.127],
      [s*.051,-.041,.113],[s*.057,-.055,.101,.2]]);
  }
  const mouth=position.length;
  // Lip compression is asymmetric, exposing a narrow dark line in the middle.
  patch(24,6,(u,v,i,j)=>{
    const t=2*u-1,h=1-t*t;
    const y=-.04+.003*t-.006*t*t;
    const tint=[skin,rose,lip,0x2d1a18,lip,0xa46a59,skin][j];
    vertex(.043*t,y+h*[-.016,-.011,-.003,-.001,.002,.008+.003*bump(abs(t)-.23,.13),.013][j],
      .117+h*[.015,.026,.027,.023,.029,.027,.016][j],tint);
  },false);
  muscle(mouth,1,(x,y,z,index)=>{
    const t=x/.043;
    const force=(1-t*t)*(.88+.12*t);
    return [.0025*t,(-.041+.003*t-.006*t*t-y)*.62*force,-.0036*force];
  });
  for(let j=0;j<3;j++){
    const y=.109+j*.009;
    cord(0xa77e65,.00075,[[-.066,y,.099-j*.002,.2],[-.036,y+.001,.129-j*.003],
      [-.006,y-.002,.135-j*.002],[.03,y,.13-j*.002],[.062,y+.002,.106-j*.004,.2]]);
  }

  // Hair follows the cranium with the part cut into its swept fringe.
  function scalp(a,v) {
    const f=cos(a), c=sin(a), part=bump(a+.46,.095);
    const cut=.064+.097*max(0,f)**3-.10*max(0,-f)+.012*part;
    const y=cut+(.228-cut)*sin(v*pi*.5);
    const [w,d,z]=skullSection(y);
    const weight=sin(pi*v);
    const clump=.0025*cos(a*9-v*3)-.009*bump(a-.86,.41)*bump(v-.47,.32);
    const wave=.002+(.013+.002*cos(34*a-5*v)-.007*part+clump)*weight;
    const edge=v===0?-.007:wave*cos(v*pi*.5);
    return [(w+edge)*c+.007*weight,y+.022*v+.007*c*weight,z+(d+edge)*f];
  }
  patch(80,12,(u,v,i,j)=>{
    const a=2*pi*(u-.5);
    const shade=1+.22*sin(34*a-5*v)-.54*bump(a+.46,.1);
    vertex(...scalp(a,v),j<2?0x4c3830:hair,shade);
  });
  for(let i=0;i<19;i++){
    const start=-.43+i*.063;
    cord(i%5===0?0x554135:0x362a25,.0038,Array.from({length:9},(_,k)=>{
      const v=k/8, a=start+v*.52;
      const [x,y,z]=scalp(a,v*.65);
      return [x,y-.002*(1-v),z+.0003, .18+.74*sin(pi*v)];
    }));
  }
  for(const s of [-1,1])cord(ash,.01,[[s*.106,.019,.02,.37],
    [s*.115,.071,.025],[s*.113,.108,.013,1.2],[s*.105,.14,.009,.6]]);
  const face=mesh(near,mat,'face');
  const low=mould();
  low.loft(skin,jaw.filter((_,i)=>i%3===0),14);
  low.patch(16,6,(u,v)=>low.vertex(...scalp(2*pi*(u-.5),v),hair));
  for(const s of [-1,1]){
    low.oval(sepia,s*.046,.056,.108,.031,.015,.012,8);
    low.oval(rose,s*.113,.02,-.012,.02,.049,.026,8);
  }
  low.oval(skin,0,.028,.135,.024,.05,.032,8);
  low.oval(lip,0,-.041,.125,.041,.007,.009,8);
  low.mesh(far,mat,'head outline');
  return {eyes,express:expression(face.geometry,bands)};
}

function clothing(torso,cloth,mat) {
  const front=mould(), neck=mould();
  // Shoulder blades taper into a sloping neck line. The shirt follows the V
  // instead of floating in front of a convex sweater.
  const outline=[
    [-.096,.001,.001],[-.09,.223,.162],[-.08,.231,.17],[-.052,.235,.173],[-.036,.235,.174],
    [-.028,.244,.181],[-.004,.247,.184],[.018,.243,.179],[.046,.248,.186],
    [.085,.245,.184],[.13,.24,.181],[.18,.231,.173],[.239,.228,.17],
    [.292,.231,.17],[.355,.236,.17],[.412,.244,.174],[.471,.254,.175],
    [.525,.274,.177],[.561,.303,.169],[.597,.321,.154],[.622,.324,.144],[.65,.315,.136],
    [.675,.283,.13],[.699,.215,.115],[.72,.119,.086],[.728,.068,.057],
    [.724,.01,.014],
  ];
  front.loft(wool,outline,64,(q,a,j)=>{
    const [x,y]=q, f=cos(a);
    if(j<=4){
      q[3]=hem;
      q[4]=1+.11*cos(28*a);
    }
    if(f>.74 && y>.29 && abs(x)<.36*(y-.29))q[3]=0x827566;
    if(f>.5){
      const pull=bump(y-.258+.47*x,.032)-.65*bump(y-.299+.47*x,.039);
      q[2]+=.012*pull;
      q[4]-=.21*pull;
    }
    if(f<0)q[2]-=.018*bump(abs(x)-.141,.084)*bump(y-.5,.13);
    q[1]+=.021*x*sin(3*y)-.042*x;
    q[2]+=.012*f*sin(9*a+2*y)*bump(y-.073,.13)-.021*bump(y,.116)*max(0,-f);
    q[4]*=.9+.085*cos(9*a+2*y)*bump(y-.073,.18);
  });
  neck.loft(0x925b42,[[.607,.077,.071,.038],[.681,.092,.092,.046],[.743,.078,.085,.061,0,.68],
    [.797,.079,.08,.072,0,.52],[.833,.074,.072,.087,0,.52],[.856,.037,.046,.097,0,.51],
    [.87,.001,.001,.106,0,.45]],18);
  neck.mesh(torso,mat,'neck');
  for(const s of [-1,1]){
    const band=[[s*.007,.283,.171],[s*.036,.36,.168],[s*.057,.434,.172],
      [s*.083,.531,.172],[s*.111,.596,.15],[s*.13,.664,.106],[s*.132,.693,.078],
      [s*.122,.703,.018],[s*.087,.706,-.064],[0,.709,-.08]];
    front.cord(hem,.018,band,10);
    front.cord(0x9b795b,.004,band.map(([x,y,z])=>[x,y+.003,z+.017]));
    // Worn flaps, seams and welt of the patch pockets.
    front.patch(10,5,(u,v)=>{
      const x=s*(.071+.139*u),y=.017+.157*v-.015*u;
      const z=.196*sqrt(1-(x/.249)**2)+.012*sin(u*pi);
      front.vertex(x,y,z,v>.9?hem:wool,.86+.13*sin(v*pi),u*.32,v*.25);
    },false,s<0);
    front.cord(hem,.012,[[s*.068,.172,.187],[s*.106,.167,.186],
      [s*.142,.164,.176],[s*.18,.16,.148],[s*.208,.157,.114]]);
    front.cord(0x887669,.018,[[s*.014,.578+.029*s,.165,.24],[s*.063,.644+.011*s,.142],
      [s*.092,.69,.104,1.15],[s*.093,.717,.055,1.1],[s*.082,.728,.005,.8],
      [s*.05,.728,-.038,.4]]);
  }
  front.cord(hem,.02,[[0,-.083,.159],[0,.035,.188],[0,.102,.183],[0,.194,.173],[0,.296,.171]],10);
  for(let i=0;i<5;i++){
    const z=[.191,.206,.201,.192,.19][i],y=-.042+i*.078;
    const slit=.017+(i===2?.012:.004);
    front.cord(0x241813,.004,[[-.009,y-.005,z],[.009,y,z+.001],[slit,y+.005,z-.004]],5);
    front.cord(0x9e6c50,.0025,[[.006,y-.005,z+.002],[slit,y+.002,z-.002],
      [slit+.002,y+.006,z-.003],[.007,y+.007,z+.002]],5);
    front.oval(0x352820,-.004,y,z,.014,.014,.006,12);
    front.oval(0xac916e,-.004,y,z+.006,.004,.002,.0015,6);
  }
  front.mesh(torso,cloth,'cardigan');
}

function hands(root,s,mat) {
  const hand=node(root,'palm'), fingers=[], base=mould();
  base.loft(skin,[[-.064,.041,.026],[-.051,.059,.033],[-.024,.063,.03],[.014,.06,.032],
    [.046,.052,.03],[.076,.038,.027],[.081,.026,.023]],14);
  for(let i=0;i<5;i++){
    const thumb=i===4, x=s*(thumb?.049:(i-1.5)*.028),y=thumb?.011:-.047,z=thumb?.018:0;
    const length=[.041,.054,.057,.052,.042][i],w=thumb?.018:.0135;
    const dir=s*(thumb?1.02:(i-1.5)*.066);
    const dx=x+sin(dir)*length,dy=y-cos(dir)*length;
    base.cord(skin,w,[[x,y+.009,z,1.13],[x,y,z,1.03],[dx,dy,z,.9],[dx,dy-.007,z,.88]],8);
    if(!thumb)base.cord(0xb48b74,.0025,[[x*.57,.041,-.028,.5],[x*.76,-.008,-.033],
      [x,-.046,-.03,.86],[dx,dy,-.01,.1]]);
    const tip=node(hand,'digit '+i,dx,dy,z);
    const end=mould(), len=length*1.08;
    end.loft(skin,[[-len,.0005,.0005,0,0,1,rose],[-len+.005,w*.75,w*.76],
      [-.67*len,w*.81,w*.9],[-.55*len,w*.83,w*.87,0,0,.68],[-.4*len,w*.92,w*.9],
      [0,w,w],[.01,.006,.006]],8);
    end.oval(0xdbc0a2,0,-len+.012,-w*.8,w*.65,.011,.0025,8);
    end.mesh(tip,mat,'nail and fingertip');
    tip.rotation.z=dir*.67;
    fingers.push(tip);
  }
  base.oval(rose,s*.025,.001,.024,.025,.041,.012,11);
  base.oval(0xae7156,-s*.023,-.011,.021,.024,.032,.012,10);
  for(let i=0;i<3;i++){
    base.cord(0x65372e,.0018,[[-s*.047,-.015-.011*i,.022,.3],[-s*.018,-.009-.013*i,.033],
      [s*.011,-.012-.011*i,.034],[s*.045,-.022-.007*i,.022,.3]],5);
  }
  base.mesh(hand,mat,'hand');
  return {hand,fingers};
}

function feet(root,s,mat,cloth) {
  const foot=node(root,s===1?'stocking':'bare'), a=mould();
  const c=s===1?sock:skin;
  a.loft(c,[[0,.055,.119,.045],[.006,.062,.128,.045],[.022,.065,.132,.044],
    [.041,.062,.131,.043],[.064,.058,.11,.03],[.082,.057,.085,.009],
    [.105,.051,.056,-.012],[.134,.042,.044,-.008],[.152,.032,.032,0],[.157,.001,.001]],16,(q,ang)=>{
    const f=cos(ang);
    q[0]*=1+.21*f;
    q[1]+=.013*bump(q[2]-.03,.04)*smooth(-q[0]*s*16);
    if(s===1 && f>0) q[2]+=.039*f;
    if(s===-1 && q[1]<.019) q[3]=rose;
  });
  if(s===-1){
    for(let i=0;i<5;i++){
      const x=s*(-.048+.026*i),z=.177-i*.007,w=i===0?.019:.014;
      a.oval(skin,x,.021,z,w,w,.037);
      a.oval(0xd4b49a,x,.021+w,z+.016,w*.68,.0025,w*.8,8);
    }
  } else {
    a.oval(0x897568,0,.042,-.072,.045,.034,.019,12);
    for(let i=-2;i<=2;i++){
      const y=.042+.009*i;
      a.cord(0x4f4544,.0016,[[-.04,y,-.068,.4],[-.021,y-.001,-.086],[.004,y-.004,-.091],
        [.025,y-.003,-.085],[.039,y,-.07,.4]],4);
    }
    a.cord(0x806d65,.004,[[-.056,.02,.159],[-.04,.047,.194],[0,.058,.194],
      [.041,.047,.186],[.057,.022,.163]]);
    a.loft(0x4d4549,[[.095,.056,.059,-.013],[.102,.058,.061,-.013],[.108,.055,.058,-.013],
      [.119,.058,.058,-.013],[.127,.057,.058,-.013]],14);
  }
  a.mesh(foot,s===1?cloth:mat,'foot');
  return foot;
}

const links={
  thigh:[trousers,[[-.04,.05],[0,.096],[.12,.109],[.38,.106],[.71,.088],[.91,.086],[.99,.078],[1.04,.064]]],
  leg:[trousers,[[-.08,.071],[0,.087],[.1,.081],[.17,.09],[.27,.084],[.36,.088],[.55,.078],
    [.72,.074],[.77,.08],[.82,.073],[.87,.083],[.914,.075],[.948,.075],[.957,.036]]],
  wrist:[skin,[[-.04,.034],[0,.046],[.39,.04],[.82,.037],[1.06,.031]]],
};

// Knit one piece all the way from the sleeve cap to the wrist. Transport
// the cross-section around the elbow rather than lighting two cut ends.
function knitSleeve(root,cloth,s) {
  const rings=[[-.097,.001],[-.09,.033],[-.073,.06],[-.055,.078],[-.035,.086],
    [0,.099],[.054,.103],[.121,.101],[.262,.094],[.313,.091],[.334,.095],
    [.367,.089],[.395,.086],[.417,.085],[.439,.085],[.458,.088],[.482,.083],
    [.52,.087],[.647,.079],[.70,.072],[.733,.081],[.756,.073],[.774,.065],
    [.79,.061],[.817,.06],[.839,.064],[.86,.061],[.865,.041]];
  const shape=mould(), count=18;
  shape.loft(wool,rings.map(([y,r])=>[y,r,r]),count,(q,a)=>{
    const t=q[1],cap=smooth((.145-t)/.242);
    const seam=bump(a-s*1.39,.141);
    const abrasion=bump(t-.637,.104)*bump(a+s*.74,.82);
    const k=1+.03*sin(a*5+t*12)+.022*cos(a*3-t*14)-.057*abrasion+.041*seam;
    q[0]=q[0]*k-.038*s*cap;
    q[2]*=k;
    q[4]=k-.29*seam+.25*abrasion;
    q[5]+=.033*t;
    q[6]+=.013*sin(a*2+t*7);
    if(q[1]>.774){q[3]=hem;q[4]*=.9+.14*cos(8*a);}
  });
  const mesh=shape.mesh(root,cloth,'continuous knit');
  mesh.geometry.boundingSphere=new T.Sphere(V(0,1.34,0),1.6);
  const {position}=mesh.geometry.attributes;
  const normals=mesh.geometry.attributes.normal.array;
  // The extra seam samples fit inside the old upload budget by streaming
  // normalized unit directions instead of three more floats per vertex.
  const normal=new T.BufferAttribute(new Int16Array(normals.length),3,true);
  mesh.geometry.setAttribute('normal',normal);
  position.setUsage(T.DynamicDrawUsage);
  normal.setUsage(T.DynamicDrawUsage);
  const rest=position.array.slice();
  const up=V(0,1,0), u=V(), v=V(), centre=V(), dir=V(), q=V();
  const start=new T.Quaternion(),end=new T.Quaternion(),rot=new T.Quaternion();
  const arm=(shoulder,elbow)=>u.subVectors(elbow,shoulder).normalize();
  const sleeve=(elbow,wrist)=>{
    v.subVectors(wrist,elbow).normalize();
    // Down is the natural axis, so the rest pose never flips about +Y.
    start.setFromUnitVectors(up,dir.copy(u).negate());
    end.setFromUnitVectors(u,v).multiply(start);
    for(let j=0;j<rings.length;j++){
      const t=rings[j][0]-.417, f=smooth(.5+t/.26);
      rot.slerpQuaternions(start,end,f*f*(3-2*f));
      centre.copy(elbow).addScaledVector(t<0?u:v,t);
      for(let i=j*count;i<(j+1)*count;i++){
        const a=i*3;
        q.set(rest[a],0,-rest[a+2]).applyQuaternion(rot).add(centre);
        position.setXYZ(i,q.x,q.y,q.z);
        q.set(normals[a],-normals[a+1],-normals[a+2]).applyQuaternion(rot);
        normal.setXYZ(i,q.x,q.y,q.z);
      }
    }
    position.needsUpdate=normal.needsUpdate=true;
  };
  return {arm,sleeve};
}

export function residentModel(root,knit=texture('knit')) {
  const material=(shininess,specular,map=null)=>new T.MeshPhongMaterial({
    vertexColors:true,shininess,specular,map,
  });
  const mat=material(12,0x170f0a), cloth=material(5,0x0d0a08,knit), wet=material(82,0x443830);
  mat.color.setHex(0xe4ded9);
  function joint(name,c,w,h,d){
    const part=mould();
    part.oval(c,0,0,0,w,h,d,12);
    return part.mesh(root,cloth,name);
  }
  const pelvis=joint('pelvis',trousers,.215,.14,.142);
  const torso=node(root,'torso'),skull=node(torso,'skull',0,.82,.106);
  const {eyes,express}=head(skull,mat,wet);
  clothing(torso,cloth,mat);
  function link(name){
    const part=mould(),[c,profile]=links[name];
    part.loft(c,profile.map(([y,r])=>[y,r,r]),16,(q,a)=>{
      const fold=1+.027*sin(a*5+q[1]*6)+.022*cos(a*3-q[1]*7);
      q[0]*=fold;
      q[2]*=fold;
      q[4]=fold-(q[1]>.9?.04:0);
    });
    const bone=part.mesh(root,c===skin?mat:cloth,name), dir=V(),up=V(0,1,0);
    return (a,b)=>{
      dir.subVectors(b,a);
      bone.position.copy(a);
      bone.scale.y=dir.length();
      bone.quaternion.setFromUnitVectors(up,dir.normalize());
    };
  }
  const limbs=[-1,1].map(s=>({
    s, ...hands(root,s,mat),foot:feet(root,s,mat,cloth),
    thigh:link('thigh'),leg:link('leg'),...knitSleeve(root,cloth,s),wrist:link('wrist'),
    knee:joint('knee',trousers,.08,.081,.081),elbow:node(root,'elbow'),
    // The sleeve cap and upper arm form one surface, pivoting about this
    // landmark. A second spherical shoulder would slice through the knit.
    shoulder:node(root,'shoulder'),
  }));
  return {pelvis,torso,skull,eyes,limbs,express,cloth};
}
