import * as T from 'three';
import { RNG } from '../core/rng.js';

// Doubled hem and turned corner shared by the napery, the linen press
// and the bedding. All dimensions are metres.
function folded(b,x,y,z,w,d){
  const near=z+d/2;
  b(x,y+.023,z,w,.046,d,0xa18a5b,'fold');
  b(x-.006,y+.058,z-.006,w+.008,.024,d,0xd7c8a2,'fold');
  for(const off of [.024,.031]) b(x-.011,y+.071,near-off,w-.023,.002,.003,0xafa086);
  const a=Math.min(d*.41,w*.24);
  for(let j=0;j<12;j++){
    const span=a*(j+.5)/12;
    b(x+w/2-span/2-.013,y+.074,near-a+span-.008,span,.007,a/12+.001,0xf2e9d5);
  }
  b(x+w/2-a*.5-.014,y+.079,near-a*.5-.009,a*1.4,.006,.005,0xc6b087,'plain',Math.PI/4);
}

function bed({place:b,root,zone,tex},{x,z,d,w}){
  // The coverlet is pinned by the runner at the foot. Only the left
  // shoulder and hip depress it, with shortening folds at the hem.
  const cover=new T.PlaneGeometry(w+.016,d-.46,44,40);
  cover.rotateX(-Math.PI/2);
  const pos=cover.attributes.position,uv=cover.attributes.uv,tint=[];
  for(let i=0;i<pos.count;i++){
    const u=pos.getX(i),v=pos.getZ(i),a=u+.64,r=Math.hypot(a*1.46,v+.64);
    const hollow=Math.exp(-r*r*2.65),lip=Math.exp(-((r-.85)**2)*16);
    const loose=Math.min(1,Math.max(0,-v*3+.68));
    const ripple=(.013*Math.cos(17*a-6*v)+.009*Math.cos(29*a+9*v))*lip;
    const y=.914+loose*(ripple-.071*hollow+.016*lip+.004*Math.sin(23*u+3*v));
    pos.setY(i,y);
    uv.setXY(i,u*.83,v*.83);
    const c=1-loose*(hollow*.38+Math.max(0,-ripple)*12);
    tint.push(c,c,c);
  }
  cover.setAttribute('color',new T.Float32BufferAttribute(tint,3));
  cover.computeVertexNormals();
  const quilt=new T.Mesh(cover,new T.MeshLambertMaterial({map:tex('rug'),color:0x892d34,vertexColors:true}));
  quilt.position.set(x,4,z+.23);
  root.add(quilt);zone(quilt,'bed');
  for(const side of [-1,1]){
    b(x+side*w/2,4.862,z+.23,.024,.105,d-.46,0x75242c,'rug');
    b(x,4.862,z+.23+side*(d-.46)/2,w,.106,.016,0x75242c,'rug');
  }
  folded(b,x+.61,4.94,z+d/2-.682,.63,.42);
}

function chair(b,x,z){
  // The damask is fixed to the inside face of the walnut back.
  b(x-.181,.751,z,.021,.439,.369,0x652e2e,'rug');
  b(x-.169,.768,z-.075,.009,.265,.159,0xa07755,'knit',0,-.096);
  b(x-.163,.787,z-.069,.005,.168,.109,0x815242,'knit',0,-.096);
  for(const side of [-1,1]){
    for(let j=0;j<9;j++){
      b(x-.16,.656+.028*j,z-.075+side*.075-.0027*(j-4),.007,.013,.012,0xd5ac7a,'plain',0,.61);
      b(x-.16,.559+.049*j,z+side*.166,.018,.014,.014,0x93613c,'ball');
    }
    const v=z+side*.232;
    b(x+.13,.6718,v,.124,.003,.044,0x955d33,'ball');
    // Dry lip around the palm, four unequal slivers trailing over the rail.
    b(x+.13,.674,v,.096,.04,.084,0xc69756,'ring',0,Math.PI/2);
    for(let j=0;j<4;j++){
      const l=[.032,.048,.043,.029][j];
      b(x+.159+l/2,.673,v+side*(j-1.5)*.009,l,.004,.008,0xd2a362,'ball',side*(1-j)*.077);
    }
    b(x+.185,.661,v+side*.023,.018,.027,.005,0xba824d,'ball');
  }
  b(x-.212,1.022,z-.122,.087,.01,.147,0xc19a69,'ball');
}

function kneeler(b,x,z,w){
  const edge=x+w*.48;
  b(x,.154,z-.27,w-.18,.091,.155,0x69422c,'wood');
  for(const s of [-1,1])for(const j of [-1,1]){
    const u=x+s*w*.226+j*.082;
    b(u,.2,z-.27,.149,.003,.128,0x875531,'ball');
    b(u,.201,z-.27,.096,.004,.095,0xae7849,'ball');
    for(let i=0;i<3;i++)b(u,.203,z-.287+i*.017,.077-.013*i,.001,.002,0x845536);
  }
  if(x!==36||z!==36.5)return;
  b(edge+.042,.908,z-.088,.009,.246,.173,0x46555b,'rug');
  b(edge,1.146,z-.088,.092,.014,.173,0x586365,'knit');
  b(edge+.043,1.084,z-.088,.012,.136,.173,0x586365,'knit');
  for(let i=0;i<9;i++)b(edge+.051,1.084+(i-4)*.01,z-.087,.005,.006,.034,0x934f40,'plain',0,i%2?.42:-.42);
  for(let j=0;j<25;j++){
    if(j>4&&j<10||j===18)continue;
    const a=j*.251;
    b(edge+.031*Math.cos(a),1.141,z+.052+.031*Math.sin(a),.01,.004,.004+j%4*.001,0xc79456,'plain',-a+Math.PI/2);
  }
  b(edge+.041,1.129,z+.063,.007,.037,.011,0xc79456,'ball');
}

function linenPress(b,{x,z,w,d,height}){
  for(const side of [-1,1])b(x+side*(w/2-.055),4+height/2,z,.108,height,d,0x593321,'wood');
  b(x,4+height/2,z+.38,w-.11,height,.081,0x43291f,'wood');
  for(let i=0;i<4;i++){
    const y=4.13+i*.585;
    b(x,y,z,w,.087,d,0x68432c,'wood');
    b(x,y-.018,z-d/2,.002+w,.022,.009,0xad7752);
    if(i===3)continue;
    for(let j=-2;j<=2;j++){
      if((j===1||j===0)&&i===1)continue;
      const u=x+j*.68;
      for(let k=0;k<2+(i+j+3)%3;k++)
        b(u+k*.012,y+.102+k*.118,z,.61,.117,.58,(k+j)%2?0xab9577:0xcebd94,'fold',k*.043);
    }
    if(i===1)folded(b,x+.208,y+.044,z-.137,.686,.492);
  }
}

// Keep everything shallow on the back wall. No prop extends into the
// sight line between player and stand or covers the latch to the south.
function recess(b,{iron:{x,z,f},room:{sign:s}}){
  const put=(u,y,v,w,h,d,c,k='wood',a=0)=>b(x+s*(1-v),4*f+y,z+s*u,w,h,d,c,k,-s*Math.PI/2,0,a);
  const oak=0x533322,edge=0x98683e,metal=0x63503b;
  put(0,1.58,.123,2.42,1.75,.033,oak);
  for(const t of [-1,1]){
    put(t*1.187,1.59,.144,.096,1.86,.089,edge);
    put(0,1.58+t*.877,.142,2.5,.085,.104,edge);
  }
  if(!f){
    // Service bell board. One cord has been knotted back on itself.
    for(let i=-2;i<=2;i++){
      const u=i*.44,y=1.52+(i%2)*.083;
      put(u,1.62,.147,.389,1.44,.017,0x35443e,'rug');
      put(u,(2.53+y)/2,.19,.009,2.53-y,.009,metal,'column');
      put(u,y+.086,.19,.042,.16,.041,metal,'column');
      for(let j=0;j<6;j++)put(u,y-.026*j,.221,.083+.017*j,.033,.083+.017*j,j===5?0xd1a261:0x9a6c39,'column');
      put(u,y-.154,.221,.041,.065,.041,metal,'ball');
      put(u,1.13,.166,.251,.094,.012,0xb8a07b,'plain');
      for(let j=0;j<3;j++)put(u-.028+j*.027,1.13,.174,.008,.053,.006,oak,'plain',j===1?i*.18:0);
    }
    put(.88,2.05,.19,.054,.095,.038,0xae8259,'ball');
  }else if(s===1){
    // Linen repair. Spools, yellowed bolts and a single new cuff.
    for(let j=0;j<3;j++){
      const y=.97+j*.49;
      put(0,y,.229,2.284,.052,.202,edge);
      for(const t of [-1,1]){
        for(let i=0;i<3;i++)put(.693*t+.012*i,y+.083+i*.114,.225,.706,.112,.149,
          i===2&&j===1&&t<0?0xe3d8b4:0x9d896b,'knit');
      }
      for(let k=-1;k<=1;k++){
        put(.173*k,y+.146,.219,.109,.218,.109,k===0?0x733f36:0xb69865,'column');
        for(const a of [.05,.244])put(.173*k,y+a,.219,.14,.031,.14,oak,'column');
      }
    }
  }else{
    // Private correspondence sorted into pigeonholes, broken seals.
    for(let j=0;j<4;j++){
      const y=.817+j*.392;
      put(0,y,.227,2.31,.045,.203,edge);
      for(let i=-2;i<=2;i++){
        put(.456*i+.218,y+.2,.22,.032,.39,.17,oak);
        if((i+j)%4===0)continue;
        for(let k=0;k<(j+i+5)%3+1;k++){
          const u=i*.456+.016*k;
          put(u,y+.141,.179+k*.033,.347,.206,.023,k%2?0xb39667:0xdbc99d,'knit',.09*(k-1));
          put(u,y+.156,.195+k*.033,.047,.049,.015,0x7c2224,'ball');
        }
      }
    }
  }
}

export function service(ctx){
  const {map,place:b}=ctx;
  for(const item of map.items){
    const {k,x,z,w}=item;
    if(k==='bed')bed(ctx,item);
    if(k==='chair')chair(b,x,z);
    if(k==='pew')kneeler(b,x,z,w);
    if(isLinen(item))linenPress(b,item);
  }
  recess(b,map);
}
export const isLinen=item=>item.k==='shelf'&&item.f===1&&item.x===23.8;

// Transfer the footprint from the actual key in its local XY plane. A dark
// compressed nap and a granular dust lip stay behind when the key is taken.
export function impression(root,key,isIron){
  const sheet=document.createElement('canvas');
  sheet.width=sheet.height=192;
  const g=sheet.getContext('2d'),rng=new RNG(9054);
  g.translate(96,96);g.scale(400,-400);
  const path=new Path2D();
  const ring=(x,y,r)=>{path.moveTo(x+r,y);path.arc(x,y,r,0,2*Math.PI);};
  if(isIron)ring(-.1,0,.069);
  else for(let i=0;i<3;i++){
    const a=i*2*Math.PI/3;
    ring(-.1+Math.sin(a)*.034,Math.cos(a)*.034,.034);
  }
  path.moveTo(-.068,0);path.lineTo(.172,0);
  for(const x of [.104,.15]){path.moveTo(x,-.005);path.lineTo(x,-.057);}
  for(const [width,color] of [[.051,'#c78a5e24'],[.039,'#d5a37338'],[.033,'#60232b'],[.026,'#310f17'],[.019,'#47141f']]){
    g.strokeStyle=color;g.lineWidth=width;g.stroke(path);
  }
  for(let i=0;i<1600;i++){
    const u=rng.range(-.219,.205),v=rng.range(-.147,.141);
    g.fillStyle=i%4?'#eac69550':'#502d2744';
    g.fillRect(u,v,.0025,.0025);
  }
  const texture=new T.CanvasTexture(sheet);texture.colorSpace=T.SRGBColorSpace;
  const mark=new T.Mesh(new T.PlaneGeometry(.48,.48),new T.MeshLambertMaterial({
    map:texture,transparent:true,depthWrite:false
  }));
  mark.position.copy(key.position);mark.position.y-=.020;
  mark.rotation.copy(key.rotation);mark.scale.copy(key.scale);
  root.add(mark);
}
