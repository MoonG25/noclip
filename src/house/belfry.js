import * as T from 'three';
import { RNG } from '../core/rng.js';
import { elevation } from './levels.js';

const bronze=0xb9834a, iron=0x42372e, gold=0xd6ad62, hemp=0xc6a471;
const oak=0x74442c, timber=0x533120, sides=[-1,1];

// Profile from the inner crown down to the sound bow and up to the shoulder.
// The mouth is hollow, with a raised lip and paired cast fillets. The patina
// is baked into the surface, so inspection needs no additional texture pass.
function casting(root,y) {
  const section=[
    [.001,1.31],[.29,1.3],[.38,1.22],[.425,1.05],[.468,.79],[.52,.5],[.633,.264],
    [.71,.13],[.769,.043],[.814,.015],[.873,0],[.931,.009],[.95,.029],[.948,.057],
    [.912,.076],[.89,.106],[.882,.146],[.841,.156],[.836,.184],[.806,.201],
    [.779,.24],[.782,.256],[.769,.266],[.753,.263],[.722,.324],[.699,.386],
    [.648,.556],[.61,.748],[.571,.987],[.575,1.007],[.565,1.024],[.556,1.03],
    [.55,1.129],[.564,1.14],[.561,1.157],[.543,1.162],[.533,1.231],
    [.508,1.293],[.45,1.37],[.394,1.422],[.27,1.462],[.001,1.473],
  ];
  const g=new T.LatheGeometry(section.map(([r,h])=>new T.Vector2(r,h)),64);
  const rng=new RNG(1388), tint=new T.Color(), colours=[];
  for(let i=0;i<g.attributes.position.count;i++){
    const h=i%section.length, angle=Math.floor(i/section.length)*Math.PI/32;
    const mark=angle*14;
    const mould=(h>=10 && h<=14)||[17,21,22,29,30,33,34,38].includes(h);
    const verdigris=Math.cos(mark*.5+.37*h)+.37*Math.cos(3*angle-.13*h)+.34*Math.sin(angle*23+.18*h);
    tint.setHex(h<9 ? 0x483225 : mould ? gold : verdigris>1.02 ? 0x608376 : 0xa67544);
    tint.multiplyScalar((.85+.13*Math.sin(mark-.5))*rng.range(.82,1.1));
    colours.push(tint.r,tint.g,tint.b);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  const mat=new T.MeshPhongMaterial({vertexColors:true,specular:0xd2985c,shininess:29,side:T.DoubleSide});
  const bell=new T.Mesh(g,mat);
  bell.position.set(22,y,8);
  root.add(bell);
}

// A three-strand wool sally. The pile compresses beneath each hand. Only
// loose ends around those grips stand proud of the combed surface.
function sally(root,zone,base) {
  const rng=new RNG(1791), tint=new T.Color(), pos=[], colors=[], faces=[];
  const n=14, linen=new T.Color(0xe4c498);
  const grip=h=>Math.max(0,1-Math.min(Math.abs(h-1.342),Math.abs(h-1.521))/.077);
  function fibre(angle,h,lift,c) {
    const twist=angle-18*h;
    const r=.039-.0045*grip(h)+.0027*Math.sin(3*twist)+lift;
    pos.push(r*Math.sin(angle),h,r*Math.cos(angle));
    const band=h-1.165+.008*Math.sin(twist*3);
    tint.setHex(band<0 || band>.534?0xbca283:[0x81362d,0xdab980,0x413841][Math.floor(band/.06)%3]);
    tint.multiplyScalar(c*(.79+.48*Math.cos(3*twist)));
    if(lift>0)tint.lerp(linen,lift*20);
    colors.push(tint.r,tint.g,tint.b);
  }
  for(let j=0;j<=50;j++) {
    const h=1.13+j*.0121;
    for(let i=0;i<n;i++) {
      fibre(i*Math.PI*2/n,h,j===0 || j===50?-.014:0,rng.range(.53,1.35));
      const a=j*n+i,b=j*n+(i+1)%n;
      if(j)faces.push(a-n,b-n,a,a,b-n,b);
    }
  }
  for(let i=0;i<136;i++) {
    const h=(i%2?1.342:1.521)+rng.range(-.065,.065), a=rng.range(0,2*Math.PI);
    const k=pos.length/3, len=rng.range(.008,.021), bend=rng.range(-.32,.42);
    fibre(a-.059,h,-.002,.9);
    fibre(a+.059,h,-.002,.92);
    fibre(a+bend-.048,h+.006,len*.66,1.45);
    fibre(a+bend+.048,h+.006,len*.66,1.33);
    fibre(a+bend*1.44,h+rng.range(.004,.028),len,1.51);
    faces.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Uint8BufferAttribute(colors.map(v=>Math.round(Math.min(v,1)*255)),3,true));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  const rope=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  rope.position.set(22,base,8);
  root.add(rope);
  zone(rope,'rope');
}

export function belfry({root,place:b,shade,zone}) {
  const base=elevation(-6), ringFloor=elevation(-5);
  // Local frame coordinates measured from the opening, within the plan's
  // 3.36 x 2.82 m timber cradle. The two sills straddle the rope well.
  const put=(x,y,z,...args)=>b(22+x,base+y,8+z,...args);
  const shaft=(x,y,z,r,len,c)=>put(x,y,z,r,len,r,c,'column',0,0,Math.PI/2);
  const hoop=(x,y,z,w,h,c)=>put(x,y,z,w,h,1.54,c,'ring',Math.PI/2);
  const span=(x,y,z,Y,Z,size,c=oak)=>put(x,(y+Y)/2,(z+Z)/2,size,size,Math.hypot(y-Y,z-Z),
    c,'wood',0,-Math.atan2(Y-y,Z-z));
  casting(root,base+.784);
  shade(22,base+.016,8,4.73,4.47);
  for(const s of sides) {
    const x=s*1.46;
    put(0,.131,s*1.19,3.35,.262,.373,timber,'wood');
    put(x,.295,0,.32,.225,2.8,oak,'wood');
    put(x,2.435,0,.349,.275,2.792,oak,'wood');
    put(x,1.351,0,.267,2.024,.237,timber,'wood');
    for(const t of sides) {
      span(x,.334,t*1.203,2.368,t*.15,.207);
      span(x,.348,t*.138,1.44,t*.647,.146,timber);
      span(x,1.506,t*.608,2.401,t*1.214,.146,timber);
      for(const [h,z] of [[.344,1.18],[1.45,.645],[2.433,.237],[2.433,1.157]]) {
        shaft(x+s*.132,h,z*t,.065,.142,iron);
        shaft(x+s*.198,h,z*t,.079,.019,bronze);
      }
      put(x,2.435,t*.48,.36,.308,.099,iron);
      put(x,.318,t*.97,.335,.273,.062,iron);
      put(x,2.702,t*.138,.354,.27,.072,iron);
      put(x,2.864,t*.135,.416,.052,.076,bronze);
    }
    put(x,2.666,0,.347,.204,.328,iron);
    shaft(x,2.689,0,.175,.43,bronze);
    put(s*.48,2.684,0,.114,.382,.387,iron);
    put(s*.48,2.47,0,.162,.067,.415,bronze);
    for(const t of sides) {
      put(s*.48,2.685,t*.21,.067,.411,.055,iron,'column');
      put(s*.48,2.899,t*.21,.091,.04,.087,gold,'column');
    }
  }
  // Headstock and crown staples. Leave space between the canons rather
  // than floating the bell directly under the top member.
  shaft(0,2.689,0,.134,3.24,iron);
  put(0,2.69,0,2.12,.35,.361,timber,'wood');
  for(const x of [-.26,0,.26])put(x,2.38,0,.304,.425,2.5,bronze,'ring');
  put(0,1.438,0,.063,1.32,.063,iron,'column');
  put(0,.78,0,.25,.295,.25,bronze,'ball');
  put(0,.59,0,.079,.241,.079,iron,'column');
  for(let j=0;j<18;j++) {
    const a=j*Math.PI/9;
    const ornament=(h,r,w,H,c,roll=0)=>put(Math.sin(a)*r,h,Math.cos(a)*r,w,H,.04,c,'plain',a,0,roll);
    ornament(1.866,.561,.053,.053,gold,Math.PI/4);
    if(j%3) continue;
    ornament(1.57,.609,.038,.212,bronze);
    ornament(1.599,.613,.175,.033,bronze);
  }

  // A grooved rim on the east end of the axle. Turn the line round two
  // low sheaves to reach the central rope hole below the clapper.
  const wheel=1.141;
  for(const t of sides)hoop(wheel+t*.041,2.689,0,2.086,2.086,oak);
  hoop(wheel,2.689,0,2.021,2.021,hemp);
  for(let j=0;j<10;j++) {
    const a=j*Math.PI/5;
    span(wheel,2.689,0,2.689+.99*Math.sin(a),Math.cos(a),.073,timber);
  }
  shaft(wheel,2.689,0,.331,.152,iron);
  put(wheel,1.595,.981,.052,2.21,.052,hemp,'column');
  shaft(wheel,.499,.846,.269,.118,iron);
  shaft(wheel,.499,.846,.085,.158,gold);
  // The wheel-end pulley sits in a fork tenoned into the front sill.
  for(const s of sides) {
    span(wheel+s*.076,.238,1.079,.495,.846,.059,iron);
    shaft(wheel+s*.11,.499,.846,.074,.028,bronze);
  }
  span(wheel,.366,.864,.366,0,.048,hemp);
  shaft(.587,.366,0,.05,1.15,hemp);
  for(const x of [.124,1.147]) {
    put(x,.242,0,.246,.145,.246,iron,'column',0,Math.PI/2);
    put(x,.242,0,.083,.269,.083,gold,'column',0,Math.PI/2);
  }
  for(const s of sides) {
    put(.68,.245,.104*s,1.322,.163,.069,timber,'wood');
    put(.33,.123,.104*s,.085,.104,.069,oak,'wood');
    put(0,.04,.33*s,.735,.08,.098,oak,'wood');
    put(.33*s,.04,0,.098,.08,.567,oak,'wood');
    put(.33*s,-.209,0,.117,.403,.756,timber,'wood');
    put(0,-.132,.33*s,.537,.294,.119,oak,'wood');
  }
  const drop=base+.24-(ringFloor+.45);
  put(0,.24-drop/2,0,.054,drop,.054,hemp,'column');
  b(22,ringFloor+.148,8,.75,.296,.75,0x726451,'stone');
  b(22,ringFloor+.312,8,.67,.079,.67,oak,'wood');
  sally(root,zone,ringFloor);
  for(let j=0;j<4;j++)b(22,ringFloor+.4+.046*j,8,.489,.485,2.621,hemp,'ring',0,Math.PI/2);
  shade(22,ringFloor+.01,8,1.58,1.49);
}
