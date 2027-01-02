import * as T from 'three';
import { RNG } from '../core/rng.js';
import { Y } from './map.js';
import { placeSetting } from './furnish.js';
import { service, isLinen } from './service.js';

const sides = [-1, 1], right = Math.PI / 2;
const oak = 0x70432b, walnut = 0x402722, bronze = 0x996438, gilt = 0xd8a860;
const ivory = 0xe8debe, iron = 0x252126, ashlar = 0xc1ac8f;

// The great hearth is a shallow inglenook with a stepped chimney breast.
// The opening is backed within the footprint of the hearth, not a passage.
function hearth({ place:b, glow }, { x, z, w, d }, rng) {
  const front = z + d/2;
  b(x,1.47,z-.29,w,2.94,d-.58,0x514437,'stone');
  b(x,.82,z-.12,2.52,1.64,.08,0x211b1a,'stone');
  b(x,.06,z,w,.12,d,0x584b45,'flagstone');
  b(x,1.81,z,w,.35,d,0x8f7862,'stone');
  for (const s of sides) {
    const u = x+s*1.45;
    for (let j=0;j<5;j++) {
      b(u,.165+j*.33,z,.5,.324,d-.04,rng.pick([0x94846e,0xb09c80,0xab9073]),'stone');
      b(u,.165+j*.33,front-.02,.18,.325,.065,ashlar);
    }
    for (const y of [.14,1.53]) {
      b(u,y,z,.58,.2,d,ashlar,'stone');
      b(u,y+.11,z,.6,.04,d+.04,0x756253);
    }
    b(x+s*1.09,1.53,z,.52,.26,d-.04,0x766051,'stone',0,0,s*.64);
    // Blackened fire dogs and tongs, lit at the feet of the billet stack.
    b(x+s*.72,.42,front-.06,.065,.62,.065,iron,'column');
    b(x+s*.72,.74,front-.06,.105,.13,.105,bronze,'ball');
    b(x+s*.72,.25,z+.15,.07,.065,.55,iron);
    b(x+s*.55,.29,z+.15,1.09,.16,.18,0x301d14,'wood',0,0,s*.17);
    b(x+s*1.52,2.55,z,.15,1,.64,0x978060,'stone');
  }
  for (let i=0;i<24;i++) {
    const u = rng.range(-.76,.76);
    b(x+u,rng.range(.13,.26),front-rng.range(.07,.25),.123,.054,.091,
      i%3===0 ? 0xff9540 : 0xa6311a,'lit',rng.range(-.7,.7));
    b(x+u,1.7,front+.003,rng.range(.18,.61),rng.range(.23,.67),1,0,'shadow');
  }
  b(x,.37,front+.04,2.94,1.65,1,0xff5418,'light');
  b(x,.06,front+.59,4.2,3.2,1,0xad431c,'light',0,-right);
  for (const [h,W,H,D] of [[1.99,3.45,.065,.87],[2.08,3.58,.13,.98],[3.04,3.3,.12,.8]]) {
    b(x,h,z,W,H,D,ashlar,'stone');
  }
  b(x,2.57,z,2.93,.89,.68,0x766250,'stone');
  b(x,3.46,z,2.28,.75,.63,0x84725f,'stone');
  b(x,2.57,z+.36,.64,.86,.03,0xffffff,'banner');
  for (const s of sides) {
    b(x+s*.85,2.57,z+.39,.42,.43,.12,bronze,'ball');
    b(x+s*.85,2.57,z+.44,.29,.3,.1,iron,'ball');
    b(x+s*.85,2.57,z+.49,.12,.12,.04,gilt,'ball');
  }
  glow(x,.5,front+.24,4,0xff5528,2.5);
}

function banquet({ place:b, shade }, { x, z, w, d, height:h }) {
  for (const s of sides) {
    b(x+s*w*.148,h+.017,z,.027,.004,d,gilt);
    b(x,h-.214,z+s*(d/2-.016),w*.3,.43,.024,0x731d2a,'rug');
    b(x,h-.394,z+s*d/2,w*.3,.026,.017,gilt);
  }
  const n = Math.floor(d/.82);
  // Candle cups and finials share the two suspension points in world.js.
  for(const v of z===24 ? [19,27.55] : [7]) {
    b(x,2.65,v,.2,.28,.2,bronze,'ball');
    b(x,2.48,v,.084,.119,.084,gilt,'ball');
    b(x,2.86,v,1.55,1.55,1.15,0x634129,'ring',0,right);
    for(let j=0;j<8;j++) {
      const angle=j*Math.PI/4, u=x+.74*Math.cos(angle), w=v+.74*Math.sin(angle);
      b(u,2.805,w,.029,.16,.029,bronze);
      b(u,2.722,w,.165,.027,.165,gilt,'column');
      b(u,2.676,w,.064,.096,.064,bronze,'ball');
    }
  }
  for (let i=0;i<n;i++) {
    const v=z+placeSetting(z,d,n,i);
    for (const s of sides) {
      const u=x+s*(w/2-.33);
      // Silver and ivory sit either side of the ceramic charger.
      const clean=z===24 && s===-1 && i===6;
      b(u,h+.018,v,.34,.033,.34,0x76655a,'column');
      b(u,h+.033,v,.28,.012,.28,clean?ivory:0xaa9c89,'column');
      b(u,h+.013,v+.213,.245,.018,.026,clean?0xb9b5ac:0x655d59);
      b(u+s*.085,h+.013,v+.213,.115,.024,.031,walnut);
      b(u,h+.013,v-.224,.208,.016,.022,0x776750);
      b(u-s*.093,h+.014,v-.224,.079,.02,.053,clean?0xb9b5ac:0x706763,'ball');
      b(u-s*.18,h+.128,v+.17,.151,.256,.151,clean?0xd6dee2:i%2?0x463e39:0x574c44,'chalice');
      if(clean){
        b(u-s*.18,h+.245,v+.17,.153,.153,.199,0xf8edde,'ring',0,right);
        b(u-.087,h+.063,v,.48,.046,.226,0xd9c9a3,'fold');
        b(u-.298,h+.071,v,.074,.043,.228,0xebdbbc,'ball');
        b(u-.337,h-.119,v,.024,.366,.225,0xc2ad86,'knit');
        for(const y of [-.247,-.262]) b(u-.351,h+y,v,.005,.005,.225,0x60322b);
        b(u-.12,h+.089,v-.039,.399,.011,.131,0xede3cc,'fold',.056);
      }
      shade(u,h+.004,v,.76,.64);
    }
    if (i%3!==1) continue;
    b(x,h+.04,v,.23,.05,.23,bronze,'column');
    b(x,h+.098,v,.114,.109,.114,gilt,'ball');
    for (const j of [-1,0,1]) {
      b(x+j*.14,h+.444,v,.103,.025,.103,gilt,'column');
      b(x+j*.14,h+.663,v,.24,.24,1,0xff8c35,'light');
    }
  }
}

// Slumped shelves are two mitred runs meeting under the heaviest folios.
// The divider spacing follows the case length; the back hides no usable route.
function bookcase({ place:b }, { x, z, w, d, f, height:h }, rng) {
  const upright=d>w, L=Math.max(w,d), D=Math.min(w,d), yaw=upright ? -right : 0;
  const put=(u,y,v,W,H,B,c=oak,k='wood',roll=0) =>
    b(x+(upright ? -v:u),f*Y+y,z+(upright ? u:v),W,H,B,c,k,yaw,0,roll);
  const bays=Math.ceil(L/2.65), span=(L-.09)/bays, rows=Math.ceil(h/.54);
  put(0,h/2,0,L,h,.1,walnut);
  put(0,h-.06,0,L,.12,D,walnut);
  put(0,h-.13,0,L,.024,D,gilt,'plain');
  put(0,.08,0,L,.16,D,walnut);
  for (let i=0;i<=bays;i++) put(span*(i-bays/2),h/2,0,.09,h,D,oak);
  const pitch=(h-.29)/rows;
  for (let i=0;i<bays;i++) {
    const center=(i+.5-bays/2)*span;
    for (let j=0;j<rows;j++) {
      const y=.16+j*pitch, sag=j ? rng.range(.012,.069) : 0;
      for (const s of sides) {
        put(center+s*span*.25,y-sag/2,0,span/2,.047,D,oak,'wood',s*Math.atan(2*sag/span));
      }
      const half=span/2-.055;
      for (let u=-half;u<half-.09;) {
        const width=rng.range(.066,.166), H=(pitch-.088)*rng.range(.56,.97);
        if (u+width>half) break;
        const lean=rng.chance(.09) && u+width+.16<half;
        const t=u+width/2+(lean ? .052:0), bottom=y+.024-sag*(1-Math.abs(2*t/span));
        const color=rng.pick([0x593224,0x692324,0x343d31,0x52313a,0x8e6541,0x32272a]);
        const depth=D-rng.range(.05,.21);
        put(center+t,bottom+H/2,0,width-.004,H,depth,color,'plain',lean?-.31:0);
        if (!lean && rng.chance(.31)) put(center+t,bottom+H*.73,0,width-.005,.017,depth+.008,bronze,'plain');
        u+=width+(lean ? .17:0);
      }
    }
  }
}

// Hard lead lines surround very uneven panes. The two lost pieces are painted
// as night sky; the window still separates the chapel from the exterior.
function lancets(rng) {
  const pane=document.createElement('canvas');
  pane.width=1200; pane.height=440;
  const pen=pane.getContext('2d');
  pen.fillStyle='#0b152a';
  pen.fillRect(0,0,1200,440);
  function shape(path,fill,edge='#111824',width=3) {
    const p=new Path2D(path);
    pen.fillStyle=fill;
    pen.fill(p);
    pen.strokeStyle=edge;
    pen.lineWidth=width;
    pen.stroke(p);
  }
  const blue=['#3b7ccc','#4753a0','#3983b0','#4b89df','#1c4589','#81afdb'];
  for (let i=0;i<5;i++) {
    pen.save();
    pen.translate(i*240+120,0);
    const arch='M-106 440 V161 Q-106 71 0 12 Q106 71 106 161 V440Z';
    shape(arch,'#2d487b','#b49458',6);
    pen.clip(new Path2D(arch));
    for (let row=-1;row<12;row++) for(let j=-2;j<=2;j++) {
      const x=63*j+(row%2)*31.5,y=row*40;
      shape('M'+x+' '+y+'l31.5 40 -31.5 40 -31.5 -40Z',rng.pick(blue));
    }
    for(const side of sides) {
      pen.save();
      pen.scale(side,1);
      shape('M91 440V165Q91 78 0 33L0 22Q101 74 101 165V440Z','#d8b475');
      for(let y=200;y<=405;y+=42) {
        shape('M91 '+y+'l-29 -18 9 22 20 10Z','#e1e6bf');
      }
      pen.restore();
    }
    pen.translate(0, i===2 ? 200:157);
    pen.scale(i===2?1.09:.86,i===2?1.09:.86);
    const rays=i===2?12:8;
    for (let j=0;j<rays;j++) {
      pen.rotate(2*Math.PI/rays);
      shape('M0 4 Q-49 54 0 85 Q49 54 0 4Z',j%2?'#8bdfff':'#234291');
      shape('M0 14 Q-21 57 0 73 Q21 57 0 14Z',j%2?'#387fbf':'#ce8245');
    }
    pen.beginPath();
    pen.arc(0,0,21,0,2*Math.PI);
    pen.fillStyle='#ffdfa6'; pen.fill(); pen.stroke();
    pen.restore();
  }
  shape('M834 317l35 -28 -3 40 -15 -4 -5 20 -44 2Z','#040d1a','#9fceff',2);
  shape('M853 324L888 383 854 354Z','#132241','#aed7ff',1.5);
  shape('M298 154l26 -31 26 27 -21 4 -12 51Z','#101829','#94c6f5',2);
  for(let i=0;i<4300;i++) {
    pen.fillStyle=i%2?'#8fd9ff2a':'#0b163329';
    pen.fillRect(rng.range(0,1200),rng.range(0,440),rng.range(1,11),rng.range(1,4));
  }
  const texture=new T.CanvasTexture(pane);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}

// Clerestory and choir use the same masonry bay divisions as the ground
// floor. One sheet of leaded glass is reused at all three heights.
function highChoir({root,place:b,glow},glass) {
  const pane=new T.PlaneGeometry(5.99,2.14);
  const windows=new T.InstancedMesh(pane,new T.MeshBasicMaterial({map:glass,side:T.DoubleSide}),3);
  const frame=new T.Object3D();
  for(let i=0;i<3;i++) {
    frame.rotation.y=-right;
    frame.position.set(41.913,2.125+4*i,36);
    frame.updateMatrix();
    windows.setMatrixAt(i,frame.matrix);
    windows.setColorAt(i,new T.Color([0xffffff,0xf9d3dc,0xbcd8ff][i]));
  }
  root.add(windows);
  for(const level of [4,8]) {
    for(let i=0;i<6;i++) {
      const z=33+i*1.2;
      b(41.837,level+2.064,z,.14,2.13,.101,ashlar,'stone');
      for(const h of [1.22,2.44]) b(41.823,level+h,z,.195,.12,.152,bronze);
      if(i===5) continue;
      for(const s of sides) for(let j=0;j<5;j++) {
        const a=(j+.5)*.26;
        b(41.816,level+2.4+.75*Math.sin(a),z+.6+s*(.795*Math.cos(a)-.217),.195,.193,.084,
          ashlar,'stone',0,-s*a);
      }
    }
    for(const s of sides) {
      b(41.782,level+1.92,36+s*3.14,.336,3.92,.21,0x937962,'column');
      for(const h of [.14,3.68]) b(41.782,level+h,36+s*3.14,.457,.175,.4,ashlar,'column');
    }
    b(41.81,level+.982,36,.291,.106,6.37,ashlar,'stone');
    glow(41.1,level+2.11,34.61,16,0x628eff,4.82);
  }
  for(const s of sides) {
    // Bring the clustered shafts down to the flagstones without stepping
    // into the aisle between the pews and the eastern window.
    const z=36+s*3.14;
    b(41.782,1.977,z,.336,3.98,.21,0x937962,'column');
    for(const h of [.14,3.68]) b(41.782,h,z,.457,.175,.4,ashlar,'column');
    for(const y of [3.93,7.93]) b(41.762,y,z,.427,.323,.421,0x8d7053,'column');
  }
  // A broken-rib vault. All thrust lines meet at gilded bosses, supported
  // at the spring by clustered shafts running down to the gallery rail.
  const mid=37.38, radius=4.24, run=10/3;
  function rib(from,to,r) {
    const [x,y,z]=from, dx=to[0]-x,dy=to[1]-y,dz=to[2]-z;
    b(x+dx/2,y+dy/2,z+dz/2,Math.hypot(dx,dy,dz)+.034,r,r,ashlar,'stone',
      -Math.atan2(dz,dx),0,Math.atan2(dy,Math.hypot(dx,dz)));
  }
  for(let i=0;i<=3;i++) {
    const z=31+i*run;
    for(const s of sides) {
      const x=mid+s*radius, spring=[x,10.265,z];
      for(const t of [-1,0,1]) b(x,9.103,z+t*.086,.148,2.48,.147,0x9e8c73,'column');
      for(const h of [8.15,10.129,10.24]) b(x,h,z,.338,.116,.334,bronze,'column');
      for(const dz of [0,-1,1]) {
        if(!i && dz===-1 || i===3 && dz===1) continue;
        const knee=[x-s*1.046,11.045,z+dz*.425];
        rib(spring,knee,.13);
        rib(knee,[mid,11.654,z+dz*run/2],.096);
      }
    }
    if(i===3) break;
    b(mid,11.616,z+run/2,.399,.218,.399,gilt,'ball');
    b(mid,11.506,z+run/2,.182,.115,.182,bronze,'column');
    for(const s of sides) b(mid+s*2.085,11.787,z+run/2,4.16,.07,run-.02,0x293955,'rug');
  }
  b(mid,11.654,36,.145,.133,10.2,ashlar,'stone');
  // Project only on supported flags. Keep the opening optically clear.
  b(34.61,4.023,33.52,4.45,4.05,1,0x2842a1,'light',0,-right);
  b(32.04,8.025,32.2,1.91,3.11,1,0x3a7dc5,'light',0,-right);
  glow(32.6,9.8,31.64,12,0x4c88f8,4.6);
}

function chapel(ctx,rng) {
  const { root, place:b, map }=ctx;
  const glass=lancets(rng);
  highChoir(ctx,glass);
  // A raking pool crosses the western threshold between the pews. Keep the
  // projection on the flags only, leaving the original lamp and radius intact.
  const light=new T.PlaneGeometry(5.99,10.9,24,12);
  const pos=light.attributes.position;
  const colors=[];
  for(let i=0;i<pos.count;i++) {
    const t=pos.getY(i)/10.9+.5;
    const fade=Math.min(1, (3-Math.abs(pos.getX(i)))*1.9,(1-t)*4);
    colors.push(.47*fade,.71*fade,fade);
    pos.setX(i,pos.getX(i)*(1-.8*t)+1.08*t);
  }
  light.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const spill=new T.Mesh(light,new T.MeshBasicMaterial({
    map:glass, transparent:true, depthWrite:false, opacity:.21, vertexColors:true,
    blending:T.AdditiveBlending,
  }));
  spill.rotation.set(-right,-right,0,'YXZ');
  spill.position.set(36.42,.006,36);
  // Highest UV points west, into the cross-passage.
  spill.rotation.z=Math.PI;
  root.add(spill);
  b(32.25,.009,35,5.9,3.74,1,0x316ac9,'light',0,-right);
  for(let i=0;i<=5;i++) {
    const z=33+1.2*i;
    b(41.882,2.12,z,.17,2.11,.092,ashlar,'stone');
    for (const y of [1.18,2.42]) b(41.87,y,z,.21,.105,.157,ashlar,'stone');
    if(i===5) break;
    for (const s of sides) {
      for (let j=0;j<5;j++) {
        const a=(j+.5)*.26;
        b(41.86,2.4+.75*Math.sin(a),z+.6+s*(.795*Math.cos(a)-.217),.205,.198,.081,
          ashlar,'stone',0,-s*a);
      }
    }
  }
  for (const { x,z,w,k } of map.items) if (k==='pew') {
    b(x,.67,z+.264,w-.12,.17,.025,0x573527,'wood');
    for(const s of sides) {
      const u=x+s*(w/2-.05);
      b(u,1.13,z+.22,.134,.156,.137,oak,'ball');
      b(u,.94,z-.01,.111,.04,.58,0x9b673e,'wood');
      b(x+s*w*.48,1.141,z+.11,.07,.006,.114,0xbd8852,'ball');
    }
  }
  for(const [z,end] of [[32.6,36.95],[35.3,36.95],[38,40.55],[40.7,40.55]]) {
    b((32+end)/2,3.67,z,end-32,.21,.16,0x625852,'stone');
    for(const s of sides) b((32+end)/2+s*((end-32)/2-.76),3.29,z,1.56,.16,.16,ashlar,'stone',0,0,-s*.51);
    b((32+end)/2,3.54,z,.24,.14,.24,bronze,'column');
  }
}

function kitchen({ place:b },{ x,z,d },rng) {
  const put=(u,y,v,w,h,depth,color,k='plain',tilt=0) =>
    b(x-v,y,z+u,w,h,depth,color,k,-right,tilt);
  const copper=0xc16e42;
  put(0,.82,-.35,d,1.64,.32,0x533b32,'wood');
  put(0,.12,0,d,.24,.99,0x76665c,'stone');
  // Victorian roasting range inserted in the older stone stack.
  put(0,1.14,-.11,3.3,2.21,.61,0x302929,'stone');
  put(0,.68,.25,2.93,.89,.49,iron);
  put(0,.68,.49,1.12,.66,.025,0x150f0f);
  for (let j=0;j<5;j++) put(0,.36+j*.091,.51,1.06,.029,.04,0x66514b);
  for (let j=0;j<9;j++) {
    put(rng.range(-.45,.45),rng.range(.39,.68),.506,rng.range(.028,.12),.05,.008,0xbd461d,'lit');
  }
  for(const s of sides) {
    put(s*1.04,.69,.51,.74,.68,.045,0x4e4640);
    put(s*1.04,.67,.54,.65,.54,.029,iron);
    put(s*.95,.89,.57,.32,.034,.045,gilt);
    put(s*1.59,1.17,0,.23,2.31,.98,0x867062,'stone');
    put(s*1.58,2.18,0,.37,.16,1.06,ashlar,'stone');
    put(s*1.17,1.21,.21,.66,.05,.46,iron,'column');
  }
  put(0,1.14,.18,2.98,.106,.73,0x574c47);
  put(0,2.36,0,3.66,.27,1.01,0x786354,'stone');
  put(0,2.52,0,3.81,.065,1.07,ashlar);
  put(0,3.19,-.13,2.3,1.29,.72,0x706359,'stone');
  put(0,1.95,.37,2.98,.043,.04,bronze);
  for(let j=0;j<7;j++) {
    const u=-1.23+j*.41;
    put(u,1.82,.37,.036,.3,.038,0x413739);
    put(u,1.57,.37,.3,.102,.3,j%2?copper:bronze,'column',right);
    put(u,1.57,.42,.24,.025,.24,j%2?0x814128:0xbf8653,'column',right);
  }
  // Dresser, stacked billets and dishes, all within the original service counter.
  for(const s of sides) {
    const mid=2.86*s;
    for(const h of [.26,.94,1.68]) put(mid,h,0,2.26,.076,.96,oak,'wood');
    for(const j of sides) put(mid+j*1.075,.95,0,.1,1.5,.93,walnut,'wood');
    for(let j=0;j<5;j++) {
      const u=mid+(j-2)*.374;
      if(s===-1) {
        for(let n=0,count=rng.int(2,4);n<count;n++) {
          const v=rng.range(.04,.14),r=rng.range(.135,.195);
          put(u,.386+n*.178,v,r,.61,r,rng.pick([oak,walnut]),'column',right);
          put(u,.386+n*.178,v+.305,r*.85,.008,r*.85,0xb69265,'column',right);
        }
      } else {
        put(u,.508,.15,.31,.39,.31,j%2?copper:0x4c4b49,'column');
        put(u,.714,.15,.34,.04,.34,bronze,'column');
      }
      put(u,1.19,.091,.36,.047,.36,ivory,'column',right);
      put(u,1.19,.118,.285,.01,.285,0x586782,'column',right);
      put(u,1.19,.128,.26,.012,.26,ivory,'column',right);
    }
    put(mid,1.08,.22,2.12,.045,.04,oak,'wood');
  }
  // Pots above the prep table are kept clear of both stair approaches.
  for (const side of sides) b(34,3.31,9.4+side*1.62,.027,1.05,.027,iron);
  b(34,2.78,9.4,.06,.072,3.39,iron);
  for(let i=0;i<6;i++) {
    const v=8+i*.54, radius=rng.range(.21,.4);
    b(34,2.63,v,.049,.31,.044,bronze);
    b(34,2.4,v,radius,.146,radius,i%3?copper:iron,'column',0,0,right);
    b(34.08,2.4,v,radius*.86,.016,radius*.86,0x653722,'column',0,0,right);
  }
}

function chambers({ place:b }, { x, z, d, w, f, k }) {
  const put=(u,h,v,W,H,D,color,kind='plain',yaw=0,tilt=0,roll=0) =>
    b(x+u,f*Y+h,z+v,W,H,D,color,kind,yaw,tilt,roll);
  if(k==='basin') {
    for(const s of sides) {
      put(s*.41,.39,0,.07,.78,.38,oak,'wood');
      put(s*.41,.07,0,.12,.13,.41,walnut,'wood');
    }
    put(0,.65,0,1,.18,.44,walnut,'wood');
    put(0,.77,0,1.04,.08,.49,0xada497,'flagstone');
    put(.12,.85,0,.47,.165,.43,ivory,'ball');
    put(.12,.901,0,.425,.049,.39,0x637d8e,'column');
    put(.12,.928,0,.457,.428,.61,ivory,'ring',0,right);
    put(-.31,.88,.05,.18,.14,.18,ivory,'column');
    put(-.31,.918,.05,.182,.014,.182,0x495c79,'column');
    put(.08,.815,-.225,.24,.032,.09,0xdaceaa,'knit');
    put(.08,.55,-.244,.24,.54,.022,0xcac4ad,'knit');
  }
  if(k!=='bed') return;
  // Layers of sun-bleached, gathered fabric hang from the original tester.
  const cloth=z>35?0xa35745:z<12?0x73877e:0x72424d;
  for (const s of sides) {
    put(0,2.63,s*d/2,w,.12,.04,cloth,'rug');
    put(0,2.694,s*d/2,w,.018,.045,gilt);
    put(s*w/2,2.56,0,.04,.26,d,cloth,'rug');
    put(s*w/2,2.43,0,.045,.029,d,gilt);
    for(let j=0;j<25;j++) {
      const u=(j+.5)*w/25-w/2, drop=.145+.182*Math.abs(Math.sin(j*Math.PI/8));
      put(u,2.575-drop/2,s*(d/2-.025),w/25+.003,drop,.053,j%3 ? cloth : 0x603036,'rug');
      put(u,2.573-drop,s*(d/2-.02),w/25+.003,.026,.054,bronze);
    }
    for(const t of sides) {
      for(let j=0;j<6;j++) {
        const v=t*(d/2-.11-.074*j);
        put(s*(w/2-.028),1.61,v,.044,1.92,.06,j%2 ? cloth : 0x602b29,'rug');
        put(s*(w/2-.028),1.42,v,.054,.048,.085,bronze);
      }
    }
  }
  put(0,.922,d/2-.68,w,.032,.79,cloth,'rug');
  for(const t of sides) put(0,.94,d/2-.68+t*.34,w,.012,.035,gilt);
}

function galleries({ map, place:b, wallFrame }) {
  // The eastern route retains the three open links to the servant walk.
  // The hoods project above heads, with their shafts flush to the solid piers.
  for (const z of [16,20,24,28]) {
    for (const s of sides) {
      b(30+s*1.82,3,z,.37,.24,.32,ashlar,'stone');
      b(30+s*1.31,3.32,z,1.27,.148,.247,0x968675,'stone',0,0,-s*.49);
      b(30+s*.432,3.65,z,.926,.177,.247,0xbda68a,'stone',0,0,-s*.104);
    }
    b(30,3.6,z,.29,.29,.32,0x8a7763,'stone');
    if(z===28) b(31.887,3.16,z,.27,.23,.34,ashlar,'stone');
  }
  // Gilded plaster ribs following the long gallery. Leave the window sill
  // and the service openings clear, including the view down to the court.
  for (const x of [28.43,31.6]) {
    b(x,7.786,22,.102,.116,12.06,ashlar);
    b(x,7.72,22,.034,.026,12.06,gilt);
  }
  for(const z of [16,20,24,28]) {
    b(30,7.75,z,3.93,.159,.103,ashlar);
    for (const s of sides) {
      b(30+s*1.16,7.711,z+s*.42,1.225,.09,.071,bronze,'plain',-Math.PI/4);
      b(30+s*1.16,7.711,z-s*.42,1.225,.09,.071,bronze,'plain',Math.PI/4);
      b(30+s*1.56,7.633,z,.19,.175,.19,gilt,'column');
    }
  }
  b(30,4.012,22,1.93,.018,11.92,0x51373a,'rug');
  for (const s of sides) {
    b(30+s*.87,4.024,22,.06,.006,11.92,0xa5865c,'rug');
    b(30+s*.76,4.024,22,.017,.006,11.92,0xc0a77a,'rug');
    for(let i=0;i<23;i++) {
      b(30+s*.815,4.027,16.5+.5*i,.072,.012,.072,0x724738,'plain',.785);
    }
  }
  let number=0;
  for(const wall of map.walls) {
    const { x,z,f,k }=wall;
    if(k!=='wall') continue;
    const {len,put}=wallFrame(wall);
    if(!f && x===32 && z<29) {
      if (z>19 && z<22) {
        put(0,1.96,.113,1.33,2.07,.005,0xdfcfb4,'stone');
        put(0,3.04,.151,1.62,.048,.048,bronze);
        for(const u of [-.58,-.18,.23,.57]) put(u,2.997,.155,.024,.127,.038,iron);
      } else if(len>2) {
        put(0,1.607,.122,.96,1.393,.023,0x43382c,'stone');
        put(0,.896,.17,1.23,.121,.173,ashlar,'stone');
        for(const s of sides) {
          put(s*.49,1.624,.156,.111,1.39,.107,ashlar,'stone');
          put(s*.282,2.399,.163,.651,.121,.13,ashlar,'stone',-s*.43);
        }
        if(z<17) {
          put(0,1.764,.158,.62,1.21,.035,0xffffff,'banner');
        } else {
          put(0,1.764,.157,.51,.51,.07,bronze,'ring');
          for(const s of sides) put(0,1.764,.19,.056,1.29,.042,0x80766c,'plain',s*.38);
        }
      }
    }
    if(f!==1 || len<2.1 || !(x===27 || x===32 || z===12 || z===32 || z===30)) continue;
    for(const s of sides) {
      const i=number++, H=[1.69,1.21,1.48,.96,1.57][i%5], W=H*.736;
      const h=[2.195,2.48,2.33,1.94][i%4], u=len>4?-.67:0;
      const lost=(x===32 && z>19 && z<22 && s===1) || i%8===6;
      if(lost) {
        put(0,h,s*.113,W,H,.004,0xf5dab7,'paper');
        put(0,h+H/2-.08,s*.133,.046,.043,.061,iron);
        put(.012,h-H/2,s*.118,W,.023,.004,0x796349);
        continue;
      }
      put(u,h,s*.142,W,H,.062,walnut,'wood');
      put(u,h,s*.18,W-.079,H-.079,.028,i%2 ? bronze:gilt);
      put(u,h,s*.2,W-.138,H-.138,.018,0xffffff,'portrait'+(i%3));
      put(u,h-H/2-.077,s*.144,.25,.057,.062,bronze);
      for(const t of sides) {
        put(u+t*(W/2-.029),h,s*.198,.036,H,.026,gilt);
        put(u,h+t*(H/2-.029),s*.198,W,.036,.026,gilt);
      }
    }
  }
}

export function interiors(ctx) {
  const rng = new RNG(1738);
  for (const item of ctx.map.items) {
    if (item.k==='fireplace') hearth(ctx,item,rng);
    if (item.k==='table') banquet(ctx,item);
    // Advance the original shelf's random stream even at the linen press,
    // so its replacement does not redraw the chapel's stained glass.
    if (item.k==='shelf') bookcase(isLinen(item)?{place:()=>{}}:ctx,item,rng);
    if (item.k==='kitchen' && item.x>40) kitchen(ctx,item,rng);
    if (item.k==='bed' || item.k==='basin') chambers(ctx,item);
    if (item.k==='chair') {
      // Uneven run of chair-leg scuffs leading to the only occupied seat.
      for (const s of sides) {
        ctx.place(item.x+.17,.007,item.z+s*.182,2.1,.54,1,0x9f8058,'light',s*.05,-right);
        for(let j=0;j<7;j++) ctx.place(item.x+rng.range(-.23,.46),.007,item.z+s*.182+rng.range(-.035,.035),
          rng.range(.08,.28),.005,.012,0x81705a,'plain',rng.range(-.12,.12));
      }
    }
  }
  galleries(ctx);
  chapel(ctx,rng);
  service(ctx);
}
