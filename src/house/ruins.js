import * as T from 'three';
import { RNG } from '../core/rng.js';
import { Y, elevation } from './levels.js';

const leakX = 21.65, face = 12.11, iron = 0x39322a;

// The eight storeys share one rain path. Salt crystals concentrate
// at drying edges, not in the dark, still saturated centre of the stain.
function seepageMap() {
  const canvas = document.createElement('canvas'), rng = new RNG(581);
  canvas.width = 256;
  canvas.height = 512;
  const g = canvas.getContext('2d');
  const pixels = g.createImageData(256, 512), data = pixels.data;
  for (let j=0;j<512;j++) {
    const t = j/512;
    const width = 24+44*(1-t)**4+30*t**6+7*Math.sin(13*t)+rng.range(-2,2);
    const mid = 128+11*Math.sin(t*15)+3*Math.sin(t*51);
    for (let i=0;i<256;i++) {
      const dx=i-mid;
      const fault = 6*Math.sin(i*.25+j*.052)+5*Math.sin(j*.107+i*.075)+
        7*Math.sin(i*.61+Math.sin(t*17))+3*Math.cos(i*3.41+j*.028);
      const edge = Math.abs(dx)+fault-width+rng.range(-4,4);
      if (edge>22) continue;
      const salt = edge>0 && edge<rng.range(2,11) && t>.09 && rng.chance(.84);
      const k=(j*256+i)*4, tone=rng.range(-15,15);
      data[k]   = (salt ? 228:28)+tone;
      data[k+1] = (salt ? 224:31)+tone;
      data[k+2] = (salt ? 198:25)+tone;
      const streak=Math.sin(i*1.16+Math.cos(j*.026));
      data[k+3] = salt ? rng.range(61,181) :
        (138+35*streak+16*Math.sin(i*.24)+tone)*Math.min(1,(22-edge)/34);
    }
  }
  g.putImageData(pixels,0,0);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

function runnels({root,zone}) {
  const surface=[];
  const mat = new T.MeshLambertMaterial({
    map:seepageMap(),depthWrite:false,transparent:true,side:T.DoubleSide,
  });
  mat.forceSinglePass=true;
  // Vertical quads stop or step over the dado. Horizontal ones follow the
  // joists and the open joints in the flags to the buried service wall.
  for (const f of [1,0,-1,-2,-3,-4,-5,-6]) {
    const vertices=[], uv=[], indices=[];
    function strip(w,y0,z0,y1,z1,start=0,end=1,flip=false,x=leakX) {
      const i=vertices.length/3;
      vertices.push(x-w/2,y0,z0,x+w/2,y0,z0,x+w/2,y1,z1,x-w/2,y1,z1);
      const [l,r]=flip ? [1,0] : [0,1];
      uv.push(l,start,r,start,r,end,l,end);
      indices.push(i,i+1,i+2,i,i+2,i+3);
    }
    if(f===1) {
      strip(2.4,7.834,12.16,7.834,13.25,1,.3);
      strip(1.92,5.08,face+.005,7.56,face+.005,.31,1);
      strip(1.92,4.22,face+.015,4.995,face+.015,0,.31);
      strip(1.68,4.017,13.08,4.017,face,.37,1,true);
    } else if(!f) {
      strip(2.1,.22,face+.005,3.56,face+.005,0,1,true);
      strip(1.08,3.833,face,3.833,12.64,.98,.29);
      strip(1.04,.017,13.92,.017,face,.18,1);
    } else if(f===-1) {
      strip(2.28,-3.78,13.884,-1.65,13.884,0,.95);
      strip(2.28,-3.98,13.864,-3.78,13.864,.27,0);
      strip(1.84,-3.977,13.67,-3.977,13.88,0,.23);
    } else if(f===-2) {
      strip(3.4,-7.78,13.798,-4.46,13.798,.08,1,true);
      strip(2.2,-4.17,13.81,-4.17,12.88,1,.64);
    } else {
      const y=elevation(f), z=f<=-5?13.53:12.36;
      strip(f===-4?3.8:2.62,y+.018,z+.96,y+.018,z-.91,0,1,f===-3);
      strip(2.72,y+3.827,z-.72,y+3.827,z+(f===-4?1.52:.82),.08,1);
      if(f===-3) {
        // A second, older failure behind the blocked suite door.
        strip(3.94,8.756,24.138,11.56,24.138,.15,.98,true,36.84);
        strip(3.37,11.832,24.12,11.832,26.5,1,.19,false,36.84);
        strip(3.53,8.012,24.123,8.012,25.55,1,.26,false,36.84);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,mat);
    root.add(mesh);
    surface.push(mesh);
    if(f===-1) zone(mesh,'cellar');
    if(f===-2) zone(mesh,'crypt');
  }
  return surface;
}

// Torn upper ends curl away from the paste. The lower edge remains fixed.
function paper({root,tex}) {
  const vertices=[], UV=[], indices=[];
  for (const [x,y,w,h,lift] of [[-.36,6.32,.265,.77,.132],[-.12,5.63,.21,.64,.113],
    [.22,6.83,.14,.46,.083],[.37,5.18,.12,.49,.079]]) {
    for(let j=0;j<=9;j++){
      const i=vertices.length/3,t=j/9;
      for(const side of [0,1]){
        const u=x+w*side*(1-.46*t*t)+.012*Math.sin(t*14);
        const v=y+h*Math.sin(t*2.38)*.78+t*t*(.108*side-.064);
        vertices.push(leakX+u,v,face+.008+lift*t*t*(1+side*.17));
        UV.push((u+.8)*.56,(y+h*t)*.56);
      }
      if(j) indices.push(i-2,i-1,i,i,i-1,i+1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(UV,2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const sheet = new T.Mesh(geo,new T.MeshLambertMaterial({color:0xe5c998,map:tex('paper'),side:T.DoubleSide}));
  root.add(sheet);
  return sheet;
}

function repairs({place:b,shade}) {
  const x=leakX;
  // South hip of the belfry. A slipped slate exposes a split in the lead.
  const slope=5.83/6.62, pitch=Math.atan(slope);
  const roof=z=>24.03+(16.39-z)*slope;
  for(let i=-2;i<=2;i++) {
    const z=13.54+(i===0 ? .207 : 0);
    b(x+i*.249,roof(z)+.041,z,.244,.04,.385,
      i===0?0x384043:0x536477,'plain',i===0 ? .092 : 0,pitch);
  }
  b(x,roof(13.43)+.021,13.43,.23,.029,.214,0x15191e,'plain',0,pitch);
  for(const s of [-1,1])
    b(x+s*.372,roof(13.35)+.059,13.35,.706,.032,.132,0x86847e,'plain',0,pitch,s*.06);
  // Temporary shore sits against the existing pier. Only the cleat and
  // diagonal reach out over the passage, well above walking height.
  for(const f of [0,1]) {
    const y=f*Y, u=x+(f ? .75 : -.75);
    b(u,y+1.83,12.174,.132,3.66,.117,0x7c5f44,'wood');
    b(u,y+.048,12.19,.32,.096,.13,0x4b3926,'wood');
    b(u,y+3.61,12.24,.21,.13,.43,0x624630,'wood');
    b(u,y+3.32,12.28,.084,.541,.086,0x835f41,'wood',0,.42);
    b(x,y+3.741,12.255,2.14,.13,.202,0x4c3929,'wood');
    b(x,y+3.705,12.36,.49,.188,.045,0x373025,'wood',0,0,.028);
    for(const h of [.18,2.85,3.54]) {
      b(u,y+h,12.18,.144,.081,.128,iron);
      b(u,y+h,12.249,.034,.034,.02,0x9e8a68,'ball');
    }
    for(let j=0;f && j<6;j++) {
      const v=j*.125-.34;
      b(x+v,y+.12,12.137,.119,.21,.022,0x362a23,'wood');
    }
    shade(x,y+.019,12.36,1.34,.78);
  }
  // The boards closest to the leak have been changed twice.
  for(let i=-2;i<3;i++){
    const w=1.25+(i%2)*.27;
    b(x+i*.174,4.005,12.19+w/2,.17,.017,w,
      [0x76533b,0x413426,0x3d3025,0x7e6142,0x997554][i+2],'wood');
    for(const z of [12.25,12.12+w]) for (const s of [-1,1])
      b(x+i*.174+s*.047,4.014,z,.021,.01,.021,iron,'column');
  }
  // A surface-mounted cable runs to the old switch box on a dry jamb.
  b(18.02,1.48,12.156,.214,.325,.091,iron);
  b(18.02,1.48,12.205,.156,.21,.022,0x69553e);
  b(18.02,1.48,12.226,.063,.082,.039,0xd4c29c,'plain',0,.31);
  b(18.02,2.496,12.161,.029,1.74,.029,iron,'column');
  for(let j=0;j<12;j++){
    const h=k=>3.36-.091*Math.sin(k*Math.PI/4)-.03*Math.sin(k*.25);
    const slope=h(j+1)-h(j);
    b(18.02+(j+.5)*.397,(h(j)+h(j+1))/2,12.161,
      Math.hypot(.397,slope)+.007,.029,.029,iron,'plain',0,0,Math.atan2(slope,.397));
    if(j%4===0) b(18.02+j*.397,h(j),12.15,.07,.103,.081,0xb5a27d);
  }
  b(22.79,3.36,12.15,.14,.15,.08,iron);
  const rng=new RNG(659);
  for(const f of [1,0,-1]) for(let i=0;i<17;i++){
    const z=f<0?rng.range(13.716,13.844):rng.range(12.16,12.39);
    const s=rng.range(.019,.066),u=x+rng.range(-.62,.62);
    b(u,f*Y+.025,z,s,s*.3,s*.75,rng.pick([0x988268,0xbbaa8c,0x7e705d]),'plain',i*2.2,0,.25);
  }
}

function damagedBay({place:b,shade}) {
  const x=leakX;
  // Rain follows the boards to the open edge of the inspection patch.
  // The laundry ceiling carries it back along a split joist towards the
  // party wall on the lower floors. Keep both cross aisles unobstructed.
  for(const f of [-6,-4]){
    const y=elevation(f), z=f===-6?13.53:12.36;
    for(const s of [-1,1]){
      b(x+s*.507,y+3.71,z,.093,.256,f===-4?3.47:1.86,0x493321,'wood');
      b(x+s*.508,y+3.564,z,.117,.049,.299,0x403831);
      b(x+s*.507,y+3.538,z,.045,.023,.056,0x9b8d6b,'column');
    }
    b(x,y+3.754,z,.96,.105,1.04,0x211f1a);
    for(let i=-3;i<=3;i++){
      const u=x+.145*i, dy=i===0?-.13:0;
      b(u,y+3.652+dy,z+(f===-4?-dy:dy),.139,.087,i===0?.73:1.163,
        i===0?0x27251e:i===1?0x483528:0x795638,'wood',0,i===0?.31:0);
    }
    if(f===-4){
      b(x,15.704,13.19,.264,.122,2.11,0x2e281e,'wood',0,-.042);
      for(const z of [13.89,12.9]){
        b(x,15.55,z,1.21,.059,.103,iron);
        for(const s of [-1,1])b(x+s*.506,15.512,z,.068,.029,.064,0x926e42,'column');
      }
      // Pack the joists down to the purlin, leaving the damp end visible.
      for(const s of [-1,1]) {
        b(x+s*.507,15.5,12.28,.118,.161,.152,0x825f40,'wood');
        b(x+s*.507,15.391,12.374,.057,.266,.047,iron);
        b(x+s*.507,15.35,12.404,.039,.039,.019,0x9e7d48,'ball');
      }
    }
  }
  for(const f of [-6,-5,-4,-3]){
    const y=elevation(f),z=f<=-5?13.53:12.36;
    shade(x,y+.007,z,2.28,2.54);
    if(f===-4){
      // A pair of wet sleepers between the laundry slings.
      for(const s of [-1,1]) b(x+s*.118,y+.014,z,.226,.023,1.08,
        s===-1?0x604734:0x412f25,'wood');
      continue;
    }
    if(f===-3){
      b(x,y+.018,z,.44,.036,.44,0x966c3e,'column');
      b(x,y+.039,z,.377,.014,.377,0x242722,'column');
      for(let i=-2;i<=2;i++)b(x+i*.052,y+.048,z,.028,.012,.33-i*i*.016,0xa68051);
      continue;
    }
    // Later maintenance laid a narrow lead catchment over the floor seam.
    b(x,y+.011,z,.36,.021,.66,0x474845);
    b(x,y+.023,z,.276,.013,.54,0x232823);
    for(const s of [-1,1]) b(x+s*.145,y+.027,z,.022,.019,.625,0x856b50);
    for(let i=-2;i<=2;i++)b(x,y+.032,z+.106*i,.299,.017,.024,0x726955);
  }
  // The grate sits in the existing channel at the back of the service
  // passage. The neck below it leaves a green track on the foundation.
  b(x,-3.971,13.55,.46,.017,.246,0x221e19);
  for(let i=-3;i<=3;i++)b(x+i*.059,-3.952,13.55,.023,.028,.303,0x76644d);
  const verdigris=0x556452;
  b(x,-4.22,13.55,.48,.121,.48,0x756345,'column');
  b(x,-4.682,13.55,.204,.876,.204,verdigris,'column');
  for(const h of [-4.36,-4.87,-5.117]){
    b(x,h,13.55,.261,.064,.261,0x826442,'column');
    if(h!==-5.117) b(x,h,13.707,.128,.072,.224,0x414239);
  }
  b(x,-5.151,13.55,.192,.009,.192,0x171d1d,'column');
}

function condemnedRooms({place:b,shade}){
  // Traces of an earlier failure below the east pitch. Thick lime plaster
  // still clings between the exposed timber laths. A dark oak shore was
  // reused, its foot packed up with a paler pair of wedges.
  const x=36.73, rng=new RNG(742);
  const plaster=0xbaa486;
  b(35.27,9.93,24.128,4.95,3.29,.014,0x947e67,'paper');
  b(35.27,8.38,24.147,4.98,.739,.058,0x533522,'wood');
  b(35.27,8.755,24.151,5.02,.058,.077,0x8c704e,'wood');
  b(35.27,11.47,24.15,5.05,.106,.067,0x624c3b,'wood');
  for(let i=0;i<21;i++){
    const y=10.45+i*.061;
    const w=.308+.871*Math.sin(i*.104)+rng.range(-.113,.121);
    const u=x+.128*Math.sin(i*.29)+.052*Math.sin(i*.94);
    b(u,y,24.157,w,.067,.026,0x453425);
    if(i!==12 && i!==13)
      b(u,y,24.177,w+.03,.042,.021,i%4?0x855b3d:0x643b23,'wood');
    for(const s of [-1,1]){
      b(u+s*w*.499,y,24.173,.074,.068,.042,plaster,'plain',0,0,rng.range(-.56,.56));
    }
  }
  for(const s of [-1,1]){
    b(x+s*.43,11.57,24.24,.923,.11,.142,0x563a2b,'wood',0,0,s*.111);
    b(x+s*.43,11.437,24.239,.171,.172,.146,0x886a48,'wood',0,0,s*.515);
    b(x+s*.43,11.689,24.24,.835,.146,.147,0x704c33,'wood',0,0,s*.111);
    b(x+s*.296,11.651,24.319,.066,.301,.034,iron);
    for(const y of [11.564,11.731])b(x+s*.296,y,24.344,.037,.037,.019,0x93734d,'ball');
  }
  b(x,11.788,24.24,1.91,.121,.183,0x402f22,'wood');
  b(x,11.682,24.24,.259,.138,.147,0x815f41,'wood');
  b(x,9.764,24.222,.14,3.31,.118,0x654228,'wood');
  b(x,11.425,24.239,1.316,.104,.142,0x926743,'wood');
  for(const h of [8.25,10.64,11.28]){
    b(x,h,24.225,.157,.082,.143,iron);
    b(x,h,24.304,.039,.039,.019,0xb3864b,'ball');
  }
  for(const s of [-1,1]) b(x,8.062+s*.023,24.21,.36,.062,.161,0x9c724b,'wood',0,0,s*.055);
  shade(x,8.011,24.34,2.55,1.03);
  for(let i=0;i<32;i++){
    const u=x+rng.range(-1,1),z=24.214+rng.range(0,.415), w=rng.range(.029,.126);
    b(u,8.023,z,w,.017,w*.56,i%4?plaster:0x807061,'plain',i*2.4,0,.08);
  }
  // The older lead patch on the eastern range has gone dull. Its seams
  // sit on the actual slope over the blocked passage.
  const slope=3.64/7.31, a=-Math.atan(slope);
  for(const s of [-1,1]){
    const X=36.74+s*.398;
    b(X,12.032+(42.31-X)*slope,24,.88,.018,1.81,0x676e73,'plain',0,0,a);
  }
  b(36.74,12.054+(42.31-36.74)*slope,24,.053,.059,1.84,0x81827d,'plain',0,0,a);
}

export function ruins(ctx) {
  const [upper,lower,cellar,drain,charts,loft,watch,bell] = runnels(ctx);
  const sheet = paper(ctx);
  repairs(ctx);
  damagedBay(ctx);
  condemnedRooms(ctx);
  // One live batch of droplets for the visible storey. The flow from the
  // iron neck at the bottom repeats at the inlet ring frequency in crypt.js.
  const count=7;
  const positions = new T.BufferAttribute(new Float32Array(count*3*2),3);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',positions);
  const drops=new T.LineSegments(geo,new T.LineBasicMaterial({
    color:0xb7d5e4,transparent:true,opacity:.48,depthWrite:false,
  }));
  drops.frustumCulled=false;
  ctx.root.add(drops);
  return seconds=>{
    const eye=ctx.session.game.camera.position;
    const near = Math.abs(eye.x-leakX)<15;
    upper.visible=sheet.visible=near && eye.y>-.2 && eye.y<8 && eye.z>face && eye.z<29;
    lower.visible=near && eye.y<7.84 && eye.z>face && eye.z<29;
    cellar.visible=near && eye.z<14 && eye.y<.4 && eye.y>-4.3;
    drain.visible=near && eye.y<-3.9 && eye.z<14;
    charts.visible=eye.y>7.7 && eye.y<12.1;
    loft.visible=near && eye.y>11.7 && eye.y<16.1;
    watch.visible=near && eye.y>15.7 && eye.y<20.1;
    bell.visible=near && eye.y>19.7;
    drops.visible=(eye.y>=0 || eye.y<-4.16) && Math.abs(eye.x-leakX)<11 && Math.abs(eye.z-12)<10;
    if(!drops.visible) return;
    const floor=Y*Math.min(5,Math.floor(eye.y/Y)), culvert=floor===-8;
    const base=floor+.035, rise=culvert?2.812:floor===8||floor===16?3.78:floor>=8?3.36:3.57;
    const period=2*Math.PI/11;
    for(let j=0;j<count;j++){
      const x=leakX+.019*(j-3), z=culvert?13.55:floor>=16?13.53:12.36;
      const t=culvert ? (seconds+Math.sqrt(rise/4.905)+j*.176)%(period*2) :
        (seconds+j*1.731)%(1.54+j*.237);
      const h=Math.max(0,rise-4.905*t*t);
      const y=base+h;
      positions.setXYZ(j*2,x,y,z);
      positions.setXYZ(j*2+1,x,y+(h>0 ? .02+t*.12 : 0),z);
    }
    positions.needsUpdate=true;
  };
}
