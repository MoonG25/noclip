import * as T from 'three';
import { RNG } from '../core/rng.js';
import { elevation } from './levels.js';

const oak=0x744626, ebony=0x392521, brass=0xb48745, gold=0xdab677;
const linen=0xefe1bc, iron=0x312e2c, slate=0x706d67;
const library=-3, attic=-4, sides=[-1,1], halfPi=Math.PI/2;

// Use one schedule for the carpenters, the walk grid and the sight volumes.
// The west long gallery retains the cross aisles at 21 and 28 metres.
const furniture=[
  [1,'pipes',2.71,29.47,1.1,3.65,3.3],
  [1,'sofa',6,41,3.4,1.18,1.23],
  [1,'tea',6,39.25,1.83,.81,.63],
  [library,'globe',6,8,1.72,1.72,2.05],
  [library,'desk',4.5,12,3.6,1.25,.88],
  ...[18.55,25.43,32.52,39.54].map(z=>[library,'books',2.6,z,.84,4.46,3.38]),
  ...[18.6,25,33.5].map(z=>[library,'books',8,z,.9,3.8,2.65]),
  ...[18.6,25,33.5].map(z=>[library,'books',11.6,z,.77,3.8,2.65]),
  [library,'desk',7.6,39,5.62,1.27,.88],
  [library,'desk',21.4,7.8,1.5,5.12,.88],
  [library,'pikes',41.45,13.6,.74,4.28,3.15],
  [library,'pikes',32.68,4.25,.84,3.95,3.15],
  [library,'rack',36.78,8.55,1.32,3.64,1.41],
  [library,'sofa',36,23.23,3.4,1.18,1.23],
  [library,'chest',40.81,26.7,1.64,.88,.86],
  ...[4,7.5,39.4].flatMap(x=>[6.4,10.5].map(z=>[attic,'cot',x,z,1.35,2.36,1.21])),
  [attic,'chest',5.8,6,1.64,.88,.86],
  [attic,'chest',37.6,10.2,1.64,.88,.86],
  [attic,'wash',24.5,6.33,1.76,1.76,1.06],
  [attic,'sheets',20.1,8.3,.33,6,3.22],
  [attic,'sheets',23.9,10.4,.33,3.53,3.22],
];

export function planEstates(m) {
  m.partition(library,true,10,2,12,[[4.5,6.65],[9,11.25]]);
  m.partition(library,false,15.9,2,15.8,[[3.44,5.61],[8.43,10.63],[12,14.86]]);
  m.partition(library,true,26,2,12,[[3.9,6],[9.14,11.3]]);
  m.partition(library,true,32,2,11.8,[[6.65,9.21]]);
  m.partition(library,false,16,28,42,[[29,31.55],[35,38.52]]);
  m.partition(library,true,32.5,16,30,[[17.6,20],[26.52,29]]);
  m.partition(library,false,24,32.5,42);
  m.partition(library,false,30,32.5,42,[[34,36]]);
  m.partition(attic,true,9.78,2,16,[[2.3,4.5],[7,9],[12.34,15.1]]);
  m.partition(attic,true,34.51,2,16,[[2.3,4.5],[7.3,9.7],[12.34,15.1]]);
  for(const [f,k,x,z,w,d,h] of furniture) {
    const box={f,x,z,w,d};
    m.block(f,box);
    if(k==='sheets') {
      // Clothes rail supports extend to the floor. The linen ends above it.
      m.solid(box,.57,2.78,'fabric');
      for(const s of sides) m.solid({...box,z:z+s*(d/2-.055),w:.11,d:.11},0,h,'wood');
    } else if(k==='cot' || k==='pikes') {
      m.solid(box,0,.64,'wood');
      if(k==='cot') m.solid({...box,z:z-d/2+.04,d:.08},.64,h,'bed');
      else {
        for(let i=0;i<8;i++) m.solid({...box,z:z+d*((i+.5)/8-.5),w:.13,d:.084},.64,h,'pole');
        for(let j=-1;j<=1;j++) m.solid({...box,x:x+(x<35?.17:-.17),z:z+j*1.24,w:.16,d:.94},.81,1.75,'shield');
      }
    } else m.solid(box,0,h,'furniture');
  }
}

// Eight independent shelves share one atlas. Give the individual volumes
// thickness at the case ends, but keep hundreds of spine inlays in the map.
function bindings(rng) {
  // Wear has its own sequence. Never shift a title, tilt or case tint.
  const wear = new RNG(423);
  const page=document.createElement('canvas');
  page.width=1024;
  page.height=1024;
  const pen=page.getContext('2d');
  const leathers=['#663b25','#532820','#5a271e','#856034','#472f27','#37422a','#6d3137','#302e29'];
  pen.fillStyle='#1d110d';
  pen.fillRect(0,0,1024,1024);
  for(let i=0;i<8;i++) {
    const y=128*(i+1);
    for(let x=0;x<1000;) {
      const w=rng.int(17,39), h=rng.int(79,121);
      const tilt=rng.chance(.058) && x>60 ? .24 : 0;
      pen.save();
      pen.translate(x+1+tilt*h,y);
      pen.rotate(-tilt);
      pen.fillStyle=rng.pick(leathers);
      pen.fillRect(0,-h,w-2,h);
      const curve=pen.createLinearGradient(0,0,w-2,0);
      for(const [offset,color] of [[0,'#1709059e'],[.27,'#e79d563b'],[.65,'#ffdea118'],[1,'#1709059e']])
        curve.addColorStop(offset,color);
      pen.fillStyle=curve;
      pen.fillRect(0,-h,w-2,h);
      pen.fillStyle='#1d100d96';
      pen.fillRect(2,8-h,w-6,h*.2);
      pen.fillStyle=rng.pick(['#c59252','#ab7036','#8d4e2a','#f1c384']);
      for(const t of [.055,.282,.7,.94]) pen.fillRect(1,-h*t,w-4,1.8);
      if(i>=4 && i<=5 && w>21 && wear.chance(.53)) {
        // Rows 4–5 from the top fall within reach on both heights of case.
        // Pulling at the head exposes the pale core. The middle is darker
        // from pinching the leather on both sides of the raised bands.
        const pulled=wear.chance(.24);
        for(const s of [-1,1]) {
          pen.save();
          pen.translate(s<0?2:w-4,-h*.5+wear.range(-8,8));
          pen.scale(1,3.6);
          const polish=pen.createRadialGradient(0,0,.6,0,0,7.8);
          polish.addColorStop(0,s<0?'#f4be7f78':'#200c09ad');
          polish.addColorStop(1,'#46221600');
          pen.fillStyle=polish;
          pen.fillRect(s<0?0:-8,-8,8,16);
          pen.restore();
        }
        if(pulled) {
          pen.fillStyle='#25140f';
          pen.fillRect(3,-h,w-8,3);
          for(let j=3;j<w-5;j+=1.5) {
            pen.fillStyle=wear.pick(['#bb8f5b','#d3aa75','#925d3b']);
            pen.fillRect(j,wear.range(1,4)-h,1.6,wear.range(1,3));
          }
        }
      }
      if(w>21) {
        for(const t of [.78,.81,.850]) pen.fillRect(5,-h*t,w-12,1);
        pen.translate(w*.47,-h*.5);
        pen.rotate(Math.PI/4);
        pen.strokeStyle=pen.fillStyle;
        pen.strokeRect(-2.6,-2.6,5.2,5.2);
      }
      pen.restore();
      x+=w+tilt*h;
    }
  }
  const texture=new T.CanvasTexture(page);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}

function stacks({place:b,batch},rng) {
  const geometry=new T.PlaneGeometry(), groups=[];
  const tmp=new T.Object3D();
  for(const [f,k,x,z,w,d,h] of furniture) if(k==='books') {
    const y=elevation(f);
    b(x,y+h/2,z,w-.19,h,d-.07,ebony,'wood');
    for(const s of sides) {
      const v=z+s*(d/2-.057);
      b(x,y+h/2,v,w,h,.115,oak,'wood');
      b(x,y+h/2,v,w+.046,h-.29,.035,0xb78443);
      b(x,y+.179,v,w+.12,.258,.192,ebony,'wood');
      b(x,y+h-.208,v,w+.114,.106,.215,brass);
      tmp.rotation.y=s*halfPi;
      tmp.scale.set(d-.114,h-.24,1);
      tmp.position.set(x+s*(w/2-.063),y+h/2,z);
      tmp.updateMatrix();
      groups.push([tmp.matrix.clone(),rng.pick([0xffefdd,0xffe6bd,0xe5dfd6,0xe5e6cb])]);
    }
    for(const [u,t,c] of [[.076,.152,ebony],[h-.12,.19,oak],[h-.027,.046,brass]])
      b(x,y+u,z,w+.11,t,d+.12,c,'wood');
    for(let j=0;j<=8;j++) b(x,y+.12+(h-.24)*j/8,z,w,.041,d,oak,'wood');
  }
  const material=new T.MeshLambertMaterial({map:bindings(rng)});
  batch(new T.InstancedMesh(geometry,material,groups.length),'books',groups);
}

export function estates(ctx) {
  const rng=new RNG(1552);
  stacks(ctx,rng);
  gallery(ctx);
  for(const item of furniture) furnishing(ctx,item,rng);
  fittings(ctx);
}

function furnishing({place:b,shade,glow,halo},[f,k,x,z,w,d,h],rng) {
  const y=elevation(f);
  const put=(u,v,t,W,H,D,color=oak,kind='wood',yaw=0,tilt=0,roll=0)=>
    b(x+u,y+v,z+t,W,H,D,color,kind,yaw,tilt,roll);
  shade(x,y+.011,z,w+1.1,d+1.4);
  if(k==='books'||k==='pipes') return;
  if(k==='sofa' || k==='cot') {
    const cot=k==='cot', color=cot?0x817f69:f===1?0x44645b:0x7a4e44;
    for(const s of sides) for(const t of sides) {
      const a=s*(w/2-.05), c=t*(d/2-.05);
      const height=cot?(t===1?.78:1.21):.42;
      put(a,height/2,c,.078,height,.078,cot?iron:ebony,'column');
      put(a,height,c,.099,.093,.099,brass,'ball');
    }
    put(0,.348,0,w,.134,d,cot?iron:ebony);
    put(0,.499,0,w-.053,.218,d-.14,cot?linen:color,'knit');
    if(cot) {
      put(0,.651,.338,w-.049,.138,d-.76,color,'knit');
      put(0,.668,-.795,.914,.232,.493,linen,'ball');
      put(0,.732,.799,w-.051,.04,.132,0x705341,'rug');
      put(0,1.146,-d/2+.05,w,.042,.042,iron);
      put(0,.77,d/2-.05,w,.037,.037,iron);
      for(let j=-3;j<=3;j++) put(j*.15,.793,-d/2+.05,.029,.69,.029,iron);
    } else {
      put(0,.875,.475,w,.704,.22,color,'knit');
      for(let i=-3;i<=3;i++) {
        put(i*.423,.873,.386,.519,.593,.31,color,'ball');
        put(i*.423,.861,.22,.041,.038,.043,brass,'ball');
      }
      for(const s of sides) {
        put(s*1.537,.716,0,.321,.37,1.11,color,'knit');
        put(s*1.54,.901,-.015,.343,1.11,.349,color,'column',0,halfPi);
        put(s*1.54,.894,-.571,.155,.042,.154,brass,'column',0,halfPi);
      }
      put(0,1.212,.481,w,.064,.244,brass);
    }
  } else if(k==='tea' || k==='desk') {
    for(const s of sides) for(const t of sides) {
      const a=s*(w/2-.113), c=t*(d/2-.113);
      put(a,h/2,c,.121,h,.126,ebony,'column');
      put(a,.095,c,.184,.19,.187,brass,'ball');
    }
    put(0,h-.051,0,w,.101,d,oak);
    put(0,h-.114,0,w-.112,.057,d-.097,brass);
    put(0,h+.004,0,w-.21,.011,d-.21,0x273d31,'rug');
    if(k==='tea') {
      put(.24,h+.158,0,.388,.312,.388,linen,'ball');
      put(.24,h+.309,0,.25,.046,.245,brass,'column');
      put(.45,h+.172,0,.265,.278,.538,brass,'ring');
      put(.028,h+.203,0,.112,.269,.106,linen,'column',0,0,.78);
      put(-.467,h+.027,.062,.322,.036,.321,linen,'column');
      put(-.467,h+.094,.062,.183,.154,.183,linen,'column');
      put(-.467,h+.171,.062,.152,.009,.152,0x483328,'column');
    } else {
      // An atlas opened on the central desk and a pair of rolled plans.
      for(const s of sides) {
        put(s*.179,h+.039,0,.36,.037,.503,0x642524,'plain',0,0,s*.066);
        put(s*.179,h+.073,0,.34,.045,.476,linen,'plain',0,0,s*.066);
        put(s*.173,h+.103,0,.23,.009,.32,0xac8c55,'plain',0,0,s*.066);
      }
      const upright=d>w;
      for(let i=0;i<2;i++) {
        const u=upright?-.18+i*.23:1.071;
        const v=upright?1.237:-.21+i*.23;
        put(u,h+.092,v,.161,.871,.161,linen,'column',0,upright?halfPi:0,upright?0:halfPi);
        put(u,h+.092,v,.175,.072,.175,0x733522,'column',0,upright?halfPi:0,upright?0:halfPi);
      }
      const u=upright?.07:-1.012, v=upright?-1.38:0;
      put(u,h+.06,v,.315,.117,.315,brass,'column');
      put(u,h+.319,v,.042,.534,.042,brass,'column');
      put(u,h+.581,v,.432,.231,.37,0xe9b46b,'shade');
      halo(x+u,y+h+.53,z+v,1.22);
      glow(x+u,y+h+.44,z+v,9,0xffcb8b,4.4);
    }
  } else if(k==='pikes') {
    const direction=x<35?1:-1;
    for(const H of [.13,.53]) put(0,H,0,w,.214,d,ebony);
    for(let i=0;i<8;i++) {
      const v=d*((i+.5)/8-.5), tip=2.46+rng.range(.11,.44);
      put(0,tip/2,v,.065,tip,.065,oak,'column');
      put(0,tip-.052,v,.123,.171,.119,brass,'column');
      put(0,tip+.116,v,.106,.292,.106,slate,'plain',halfPi,0,.46);
      put(0,tip+.116,v,.106,.292,.106,slate,'plain',halfPi,0,-.46);
      if(i%2===0) put(0,tip-.065,v+.151,.148,.362,.281,slate,'ball');
    }
    for(let j=-1;j<=1;j++) {
      const v=j*1.24;
      put(direction*.123,1.28,v,1.08,.094,1.08,brass,'column',0,0,halfPi);
      put(direction*.169,1.28,v,.955,.045,.955,j?0x742a29:0x445469,'column',0,0,halfPi);
      put(direction*.204,1.28,v,.12,.94,.174,gold,'plain');
      put(direction*.204,1.33,v,.12,.161,.941,gold,'plain');
      put(direction*.251,1.33,v,.277,.359,.359,iron,'ball');
    }
  } else if(k==='rack' || k==='chest') {
    put(0,h*.46,0,w-.017,h*.876,d-.035,ebony);
    put(0,h-.069,0,w,.138,d,oak);
    for(const s of sides) {
      put(s*w*.328,h/2,0,.09,h+.01,d+.012,iron,'plain');
      for(const t of sides) put(s*w*.328,h-.141,t*d*.5,.034,.034,.036,brass,'ball');
    }
    put(0,h-.186,-d/2,.147,.196,.043,brass);
    if(k==='rack') for(let j=-2;j<=2;j++) {
      put(0,1.46,j*.661,1.06,.064,.077,0x948975,'plain');
      put(-.308,1.51,j*.661,.071,.082,.41,brass,'plain');
      put(-.484,1.487,j*.661,.279,.096,.097,ebony);
    }
  } else if(k==='globe') {
    put(0,.085,0,1.396,.151,1.396,ebony,'column');
    put(0,.392,0,.32,.678,.32,oak,'column');
    put(0,1.275,0,1.246,1.246,1.246,0x314d53,'ball');
    put(0,1.275,0,1.61,1.61,.64,gold,'ring',.13);
    put(0,1.275,0,1.715,1.715,1.31,brass,'ring',0,halfPi);
    for(let i=0;i<7;i++) put(0,1.275,0,1.291,1.291,.31,brass,'ring',i*Math.PI/7);
    for(const s of sides) {
      put(0,1.275+s*.342,0,1.077,1.077,.53,gold,'ring',0,halfPi);
      put(s*.814,.701,0,.088,1.142,.091,oak,'column');
    }
  } else if(k==='wash') {
    put(0,.51,0,w-.12,.95,d-.12,0x835439,'column');
    for(const v of [.155,.828,.968]) put(0,v,0,w-.038,.077,d-.038,iron,'column');
    put(0,1.008,0,1.59,.032,1.59,0x384b50,'column');
    put(.31,1.055,.393,.713,.111,.492,linen,'knit',.12);
  } else if(k==='sheets') {
    for(const s of sides) put(0,h/2,s*(d/2-.055),.11,h,.11,oak);
    put(0,2.73,0,.031,.036,d,ebony);
    const n=Math.round(d/1.57), pitch=(d-.14)/n;
    for(let j=0;j<n;j++) {
      const center=(j+.5-n/2)*pitch;
      const length=rng.range(1.86,2.14);
      for(const s of sides) put(0,2.738,center+s*pitch*.35,.043,.134,.041,oak);
      for(let i=0;i<10;i++) {
        const v=center+(i-4.5)*pitch*.099, u=Math.sin(i*1.82)*.046;
        put(u,2.737-length/2,v,.041,length,pitch*.103,i%3?0xb5ac97:0xb1aa9a,'knit',i%2?.13:-.13);
        put(u,2.831-length,v,.044,.021,pitch*.101,0x814334,'rug');
      }
    }
  }
}

function gallery({place:b,glow,halo}) {
  // Restored music gallery. The turned pipes are at the back of the dais,
  // leaving the escape from the west room and the brass stand clear.
  const center=29.47;
  b(2.57,5.62,center,.58,3.24,3.64,ebony,'wood');
  b(2.61,4.57,center,.85,1.14,3.62,oak,'wood');
  for(const z of [center-1.72,center,center+1.72]) {
    b(3.025,5.62,z,.195,3.24,.164,oak,'wood');
    b(3.027,7.15,z,.236,.24,.262,brass,'column');
  }
  for(const s of sides) for(let i=0;i<9;i++) {
    const z=center+s*(.17+i*.176), h=1.1+Math.abs(i-3.5)*.184;
    b(2.974,5.14+h/2,z,.146,h,.146,i%3?0xb8b8a9:brass,'column');
    b(3.045,5.34,z,.028,.05,.097,iron);
    b(2.974,5.12+h,z,.167,.043,.167,gold,'column');
  }
  for(const y of [4.135,5.18,7.25]) b(2.68,y,center,1.018,.117,3.69,oak,'wood');
  for(const s of sides) for(const t of sides) {
    const z=center+s*.85+t*.36;
    b(3.044,4.56,z,.034,.598,.643,ebony,'wood');
    b(3.068,4.56,z,.026,.506,.557,oak,'wood');
    b(3.086,4.56,z,.041,.192,.196,brass,'ball');
  }
  b(3.123,4.955,center,.306,.082,1.68,ebony,'wood');
  for(let i=0;i<28;i++) {
    b(3.143,5.014,center-.78+i*.058,.217,.031,.054,linen);
    if(i%7!==2 && i%7!==6) b(3.089,5.033,center-.75+i*.058,.105,.026,.031,ebony);
  }
  // The projecting fascia is visible under the gallery from the hall.
  for(const [x,z,w,d] of [[11.77,20.22,.178,8.45],[13.45,20.22,.178,8.45],
    [10.425,26.46,6.05,.178],[10.425,31.5,6.05,.178],[7.4,28.98,.178,5.04],[13.45,28.98,.178,5.04]]) {
    b(x,3.771,z,w,.376,d,ebony,'wood');
    for(const y of [3.621,3.89]) b(x,y,z,w+.019,.037,d+.019,brass);
  }
  for(const x of [7.81,12.98]) {
    b(x,3.51,26.58,.647,.93,.053,0xc09d7c,'banner');
    b(x,3.8,26.62,.76,.042,.042,brass);
  }
  for(const [x,y,z] of [[4.18,6.41,29.56],[9.51,6.78,29.7],[6.2,6.7,38.13]]) {
    b(x,(7.84+y)/2,z,.043,7.84-y,.043,iron);
    b(x,y,z,.318,.363,.318,0xffbe69,'shade');
    b(x,y-.19,z,.446,.069,.446,brass,'column');
    halo(x,y,z,1.3);
    glow(x,y-.18,z,14,0xffba72,4.9);
  }
  b(6,4.022,39,4.23,.022,3.24,0x465c4b,'rug');
  for(const s of sides) b(6+s*1.95,4.037,39,.041,.006,3.11,brass);
}

function fittings({place:b,halo,glow}) {
  // Gallery plaster follows the bookshelves, breaking into three aisles.
  // The rose bosses and chain centres align with the four primary bays.
  for(const x of [3.5,8,11.6,14.48]) {
    b(x,11.748,28.83,.216,.155,25.63,0xb6a081);
    for(const s of sides) b(x+s*.113,11.724,28.83,.026,.061,25.61,brass);
  }
  for(let i=0;i<5;i++) {
    const z=16.29+i*6.3;
    b(9,11.654,z,13.97,.214,.226,0xb5a481);
    for(const x of [3.5,8,11.6,14.48]) {
      b(x,11.523,z,.47,.116,.47,0x957853,'column');
      b(x,11.416,z,.21,.213,.21,brass,'ball');
    }
    if(i===4) break;
    for(const s of sides) {
      b(9.8,11.749,z+3.15,7.219,.074,.081,0xb5a68b,'plain',s*1.05);
      b(5.76,11.749,z+3.15,7.736,.074,.081,0xb5a68b,'plain',s*.953);
    }
    for(const x of [5.76,9.8]) {
      b(x,11.686,z+3.15,.967,.967,1.08,gold,'ring',0,halfPi);
      b(x,11.653,z+3.15,.342,.151,.342,0xc7b79a,'column');
    }
  }
  for(const [x,z,w,d,c] of [[9.8,26.92,2.21,20.9,0x394c3a],[36.54,21,5.74,5.38,0x703939],
    [6,8,4.31,3.83,0x5e3230],[21.4,7.8,3.75,7.11,0x714032]]) {
    b(x,8.014,z,w,.021,d,c,'rug');
    for(const s of sides) {
      b(x+s*(w/2-.119),8.029,z,.051,.006,d-.184,brass);
      b(x,8.029,z+s*(d/2-.12),w-.183,.007,.05,brass);
    }
  }
  // A disused opening into the family suite has been boarded from the
  // passage. Behind the covers there is solid infill in the walk grid.
  b(35.055,9.969,23.883,4.83,3.31,.014,0xb29075,'paper');
  b(35.055,8.47,23.861,4.83,.841,.066,ebony,'wood');
  b(35.055,8.914,23.815,4.85,.063,.098,brass);
  b(35.055,11.479,23.82,4.85,.07,.097,brass);
  for(const x of [32.71,36.92,37.421]) b(x,10.181,23.837,.056,2.519,.104,oak,'wood');
  for(const s of sides) for(let i=0;i<6;i++)
    b(41.811+Math.sin(i*1.59)*.041,10.016,19+s*(1.134+i*.069),.077,2.924,.086,i%2?0x55272c:0x71312d,'rug');
  b(41.76,11.467,19,.082,.08,3.43,brass);
  for(const side of sides) {
    b(39,9.236,24+side*.129,1.91,2.472,.041,ebony,'wood');
    for(const s of sides) {
      b(39+s*.965,9.231,24+side*.17,.147,2.451,.163,oak,'wood');
      b(39,9.25+s*.291,24+side*.183,2.63,.208,.081,s===1?0x977249:0x654226,'wood',0,0,s*.426);
      for(const t of sides) b(39+t*.978,9.25+s*(.291+t*.44),24+side*.23,.047,.052,.015,iron,'ball');
    }
    b(39,10.508,24+side*.17,2.32,.135,.142,brass);
  }
  for(const [x,z,k] of [[34.85,23.858,'portrait2'],[36.1,23.858,'portrait0'],[33.85,16.14,'banner']]) {
    b(x,10.043,z,1.093,1.453,.089,ebony,'wood');
    b(x,10.043,z,.994,1.334,.099,brass);
    b(x,10.043,z,.937,1.284,.112,0xffffff,k);
  }
  for(const [x,z] of [[34.57,15.852],[39.34,15.852]]) {
    b(x,9.95,z,.741,2.877,.063,0xffffff,'banner');
    b(x,11.4,z,.92,.041,.073,brass);
  }
  // The antique service lights are suspended above the public paths,
  // including the turns across the gallery and into the arsenal.
  const suspension=(x,base,z,drop,shade)=>{
    const y=base+3.84-drop;
    b(x,y+drop/2,z,.039,drop,.039,iron);
    for(const h of [-.225,.229]) b(x,y+h,z,.4,.076,.397,iron,'column');
    b(x,y,z,.257,.398,.257,shade,'shade');
    if(base===8) for(const s of sides) for(const t of sides)
      b(x+s*.122,y,z+t*.122,.026,.431,.026,brass);
    halo(x,y,z,1.46,shade);
    glow(x,y-.19,z,16,shade,5.28);
  };
  for(const [x,z] of [[6.1,4.24],[6,9.87],[13.45,14.52],[5.76,19.44],[9.8,19.44],
    [5.76,25.74],[9.8,32.04],[13.62,37.95],[18.42,8],[24.15,7],[21,13.51],[34.73,9.1],
    [29.6,14.43],[39.14,13.49],[35.37,20.31],[30.23,23.04],[38.55,28.05],
    [31.61,38.47]]) suspension(x,8,z,1.22,x>28?0xffbf85:0xffc474);
  for(const [x,z] of [[6,8],[5.13,13.85],[16.51,13.36],[18.07,5.83],
    [25.73,10.14],[30.21,13.52],[36.89,7.65],[39.72,13.51]])
    suspension(x,12,z,1.07,x>34?0xffb773:0xd49f77);
  // A folded linen pile, still on the servants' trunks.
  for(const [x,z] of [[5.8,6],[37.6,10.2]]) for(let j=0;j<3;j++)
    b(x,12.902+j*.078,z,.786-.063*j,.084,.552,j%2?0xac9980:linen,'knit',j*.037);
  for(const x of [2.232,41.766]) {
    b(x,13.865,7.5,.117,.181,2.7,ebony,'wood');
    for(let j=-2;j<=2;j++) {
      const z=7.5+j*.49;
      b(x,13.88,z,.251,.051,.049,brass);
      if(j===-1 || j===2) {
        b(x+(x<20?.116:-.116),13.42,z,.038,.891,.293,0xb49d85,'knit');
        b(x+(x<20?.116:-.116),13.059,z,.041,.044,.298,0x764331,'rug');
      }
    }
  }
  for(const z of [21.9,29.01,36.04]) {
    glow(2.5,10.28,z,8,0x94bcff,4.5);
    b(3.963,8.014,z,4.15,1.84,1,0x37589d,'light',0,-halfPi);
  }
}
