import { ramparts } from './highWard.js';
import { crypt } from './crypt.js';
import { estates } from './estates.js';
import { elevation } from './levels.js';
import { stone as stonework } from './stone.js';
import { timber } from './timber.js';
import { ruins } from './ruins.js';
import { court as rainCourt } from './court.js';
import { fortress } from './fortress.js';
import { undercroft } from './undercroft.js';
import * as T from 'three';
import { studio } from './studio.js';
import { stairs, clamp, Y } from './map.js';
import { interiors } from './interiors.js';
import { furnish } from './furnish.js';

const oak = 0x68442c, dark = 0x432c20, ivory = 0xe4d7b9, brass = 0xbe8c4f,
  stone = 0xb5a48c, trim = 0xb09771, iron = 0x302827, sides = [-1, 1], halfPi = Math.PI / 2;

export function build(session,shadowMap) {
  const { root, map:m, game:g } = session;
  const shop = studio(root,m.holes,shadowMap);
  const { place:b, shade, halo } = shop;
  const lights = m.lamps = [];
  const glow = (x,y,z,p=13,c=0xffb464,r=4.1) => lights.push({x,y,z,p,c,r});
  for (const {x,y,z,w,h,d,f} of m.slabs) {
    b(x,y,z,w,h,d,f===1 ? 0x936448 : f===-1 ? 0x948f82 : 0xaba292,f===1 ? 'wood':'flagstone');
  }

  // Local +u follows the wall and +v faces into the room on the south/west side.
  function wallFrame({x,z,w,d,f}) {
    const vertical = d>w, len=Math.max(w,d), base=elevation(f), a=vertical ? -halfPi : 0;
    const put = (u,h,v,W,H,D,c,k,roll=0) =>
      b(x+(vertical ? -v:u),base+h,z+(vertical ? u:v),W,H,D,c,k,a,0,roll);
    return {len,put};
  }


  for(const wall of m.walls) {
    const {x,z,f,k,w,d} = wall, {len,put}=wallFrame(wall);
    if(k==='crypt') continue;
    if (z===42 && f>=0 && d<w) continue; // Cut through the south elevation in fortress().
    if(k==='gallery'){
      put(0,.07,0,len,.14,.15,dark,'wood');
      put(0,.805,0,len,.09,.15,oak,'wood');
      put(0,.855,0,len,.01,.154,brass);
      const n=Math.ceil(len/.39);
      for(let i=0;i<n;i++){
        const u=len*((i+.5)/n-.5);
        put(u,.45,0,.05,.62,.05,dark,'wood');
        for(const y of [.21,.69])put(u,y,0,.073,.086,.073,brass,'column');
      }
      continue;
    }
    if (k==='rail') {
      if(f===-1) continue;
      put(0,0.16,0,len,0.32,0.21,dark,'wood');
      put(0,0.94,0,len,0.11,0.22,oak,'wood');
      put(0,1,0,len,0.03,0.21,brass);
      const n=Math.ceil(len/0.24);
      for(let i=0;i<n;i++) put(len*((i+0.5)/n-0.5),0.57,0,0.067,0.68,0.067,dark);
      continue;
    }
    if(k==='glass') {
      put(0,0.525,0,len,1.05,0.22,stone,'stone');
      put(0,3.52,0,len,0.64,0.22,stone,'stone');
      if(f<0 || x===42) put(0,2.125,0,len,2.15,0.021,0xffffff,'glass');
      for(const y of [1.05,3.18]) put(0,y,0,len,0.11,0.36,trim,'stone');
      for(const s of sides) {
        put(s*(len/2+0.07),2.12,0,0.14,2.16,0.29,trim,'stone');
        put(s*len*0.25,2.12,0,0.044,2.16,0.084,iron);
      }
      put(0,2.6,0,len,0.046,0.1,iron);
      for(const s of sides) {
        put(0,.98,s*.113,len+.12,.045,.062,0x777061,'stone');
        put(0,3.31,s*.127,len+.21,.08,.072,0x8a806a,'stone');
        if(x!==42) put(0,2.93,s*.02,len,.016,.034,iron);
      }
      shade(x,elevation(f)+.013,z,d>w ? 1.32 : len*1.52,d>w ? len*1.52 : 1.32);
      if(x===42 && z>30) {
        glow(41.45,elevation(f)+2.1,36,17,0x4f99ff,4);
      } else if(!f && x===16) {
        // The curtains stay over the solid piers. No decorative cloth
        // overlaps the lines of sight through the courtyard openings.
        for(const s of sides) {
          const u=s*(len/2+0.17);
          put(u,3.18,0.21,0.52,0.062,0.062,brass);
          for(let j=-2;j<=2;j++)
            put(u+j*0.054,2,0.166+(j%2)*0.025,0.061,2.32,0.054,
              j%2 ? 0x481421 : 0x812632,'rug');
          put(u,1.46,0.21,0.31,0.074,0.048,brass);
        }
      }
      continue;
    }
    if (k==='panel') continue;
    const upstairs=f===1 && x!==2 && x!==42 && z!==2 && z!==42 && len>1.1 && !(x<=9 && z<=8);
    put(0,1.92,0,len,3.84,0.22,upstairs ? (x>26 && z<15 ? 0x789382 : 0xb69a7a) :
      f===-1 ? 0x926953 : stone,upstairs ? 'paper':'stone');
    if(upstairs) {
      put(0,0.52,0,len-.008,1.04,0.24,dark,'wood');
      put(0,1.04,0,len-.012,0.09,0.308,oak,'wood');
    }
    if(len>.4 && !(x>=3 && x<=9 && (z===5 || z===6.5))) {
      put(0,0.11,0,len-.016,0.22,0.26,f===1 ? dark:0x655d51);
      put(0,3.69,0,len-.012,0.26,0.32,f===1 ? oak:0x897866,'wood');
    }
    if (len>=1 && (f!==0 || x!==42)) {
      const vertical=d>w;
      shade(x,elevation(f)+0.013,z,vertical ? 1.15:len*1.45,vertical ? len*1.45:1.15);
    }
  }

  for (const opening of Object.values(m.doors)) {
    if (opening.name==='secret') continue;
    const {len,put}=wallFrame(opening);
    const top=opening.height;
    if(opening.name!=='gate') put(0,(3.84+top)/2,0,len,3.84-top,0.22,stone,'stone');
    put(0,top+0.056,0,len+0.08,0.095,0.29,trim);
    for(const s of sides) put(s*(len/2+0.058),top/2,0,0.12,top,0.32,trim,'stone');
  }

  for(const {x,y,z,h,d} of m.steps) {
    if (x===18) {
      b(x,y+h/2+0.007,z,2.17,0.016,d,0x8c1e2e,'rug');
      b(x,y+h/2-0.081,z+d/2,2.17,0.17,0.025,0x8c1e2e,'rug');
      for(const s of sides) {
        b(x+s, y+h/2+0.02,z,0.046,0.01,d,brass);
        b(x+s,y+h/2-0.081,z+d/2+0.016,0.046,0.17,0.012,brass);
      }
    }
  }
  // Cut the drum flush with its backing wall. The other half would protrude
  // through the south side, directly into the walkable stair landing.
  const sp=m.spire;
  const drum=new T.Mesh(
    new T.CylinderGeometry(sp.r,sp.r,sp.h,24,1,false,halfPi,Math.PI),
    new T.MeshLambertMaterial({color:stone,map:shop.tex('stone')})
  );
  const uv=drum.geometry.attributes.uv;
  for(let i=0;i<uv.count;i++) uv.setY(i,uv.getY(i)*sp.h/3);
  drum.position.set(sp.x,sp.y,sp.z);
  root.add(drum);
  for(const z of [18.65,25,31.1]) b(5.14,2.22,z,1.32,2.51,0.048,0xbca797,'banner',halfPi);
  for(const x of [20,24]) b(x,2.01,41.84,0.36,3.49,0.17,brass,'wood');

  // The antlers lean past the plaque, breaking up the silhouette beside the gate.
  b(25.24,2.33,41.86,1.12,1.28,0.13,dark,'ball');
  b(25.24,2.32,41.55,0.45,0.69,0.74,oak,'ball',0,0.34,-0.24);
  b(25.15,2.13,41.23,0.31,0.29,0.48,trim,'ball',0,-0.43);
  b(25.15,2.05,41.01,0.21,0.14,0.13,iron,'ball');
  for (const s of sides) {
    b(25.24+s*0.24,2.58,41.56,0.17,0.32,0.13,oak,'ball',0,0,-s*0.77);
    b(25.22+s*0.159,2.34,41.33,0.055,0.065,0.046,0x100e0a,'ball');
    const a=0.6-s*0.15;
    b(25.25+s*0.62,2.92+s*0.15,41.61,0.075,1.19,0.076,ivory,'column',0,0,-s*a);
    for(let i=0;i<4;i++) b(25.25+s*(0.55+0.165*i),2.68+i*0.22+s*0.15,41.61,
      0.04,0.5,0.04,ivory,'column',0,0,-s*(1.21-i*0.14));
  }
  furnish(shop,m,glow);
  grounds(shop,glow,m.courtPiers);
  const ctx = {...shop, root, map:m, glow, wallFrame, session};
  fortress(ctx);
  timber(ctx);
  stonework(ctx);
  const seepage = ruins(ctx);
  interiors(ctx);
  estates(ctx);
  ramparts(ctx);
  const flow=crypt(ctx);
  undercroft(ctx);
  const water = rainCourt(ctx);

  function lamp(x,z,f,big=false) {
    const y=elevation(f)+2.9;
    b(x,y+(big ? .43 : .56),z,0.05,big ? 1.24 : 1.01,0.05,iron);
    if(z===27.55){
      b(x,5.865,z,.048,3.95,.048,iron,'column');
      for(let i=0;i<15;i++) b(x,4+i*.245,z,.112,.16,.112,brass,'ring',i%2*halfPi);
    }
    if(big) {
      b(x,y-0.14,z,1.56,1.56,1.8,0x815834,'ring',0,halfPi);
      for(let i=0;i<8;i++) {
        const a=i*Math.PI/4, u=x+Math.cos(a)*0.74, v=z+Math.sin(a)*0.74;
        b(u,y,v,0.069,0.33,0.069,ivory,'column');
        b(u,y+0.22,v,0.054,0.147,0.054,0xffdb91,'lit');
        if(i%2===0) b(x+Math.cos(a)*0.37,y+0.13,z+Math.sin(a)*0.37,0.95,0.029,0.029,iron,'plain',-a,0,-0.63);
      }
    } else {
      b(x,y+0.18,z,0.28,0.12,0.28,brass,'column');
      b(x,y,z,0.195,0.32,0.195,f===1 ? 0xffda97:0xffbc64,'shade');
      b(x,y-0.16,z,0.27,0.05,0.27,iron,'column');
    }
    halo(x,y,z,big ? 1.73 : 1.3,big ? 0xe2954b : 0xffac58);
    glow(x,y-0.16,z,big ? 23 : 11, f===1 ? 0xffce8b : 0xffb366,big ? 5.4 : 4.15);
  }
  for(const [x,z] of [[10,19],[10,27.55],[22,38],[19.7,7]]) lamp(x,z,0,true);
  for(const [x,z] of [[14,14],[31,16],[30,27],[35,6],[39,11],[25,14],[5,11],[14,36],
    [8,40],[5,34],[37,28],[29,39],[38,32],[38,39],[3.5,24],[29,34]]) lamp(x,z,0);
  for(const [x,z] of [[7,11],[15,11],[20,4],[25,14],[34,6],[37,12],[30,19],[31,29],[39,37],
    [38,25],[24,38],[16,40],[10,34],[6,28],[14,20],[11,14],[26,31]]) lamp(x,z,1);
  lamp(m.iron.x,20,m.iron.f);
  for (const s of stairs)
    glow(s.x,elevation(s.from)+4.21,s.spiral ? 6:(s.lo+s.hi)/2,10,s.x===29 ? 0xffbc72:0xa8c9ff,4.5);
  for(const y of [2.48,6.48]) for(const u of [18.35,25.65]) {
    for (const v of [14.6,29.4]) {
      glow(v,y,u,10,0x83bbff);
      glow(u,y,v,10,0x83bbff);
    }
  }
  const cull=shop.finish(g.stage.renderer);
  const pool=lights.slice();
  const forward=new T.Vector3();
  let prepared=false;
  function update() {
    if (!prepared) {
      // The first reverse look through the secret opening can reveal an
      // entire wing. Compile its variants and upload shared maps at mount,
      // before the player is running. Preserve the caller's render target.
      const {renderer,scene,vhs}=g.stage;
      const previous=renderer.getRenderTarget();
      try {
        renderer.setRenderTarget(vhs.rt);
        shop.prepare();
        const materials=renderer.compile(root,g.camera,scene);
        for(const mat of materials) if(mat.map?.image) renderer.initTexture(mat.map);
        // compile() leaves vertex buffers lazy. The first glance back from
        // the panel used to upload the whole gallery during a grab. Submit
        // that view once at mount, off screen, without moving the player.
        const door=m.doors.secret, a=door.approach;
        const preview=new T.PerspectiveCamera(96,g.camera.aspect,.05,g.camera.far);
        preview.position.set(a.x,elevation(a.f)+1.62,a.z);
        preview.lookAt(a.x+(a.x-door.x)*.68,preview.position.y,a.z+1);
        cull(preview,false);
        renderer.render(scene,preview);
      } finally {
        renderer.setRenderTarget(previous);
      }
      prepared=true;
    }
    const cam=g.camera.position;
    const air=g.stage.scene.fog;
    if(air)air.far=32+52*clamp(Math.max((cam.y-6)/10,(cam.z-41)/8));
    cull(g.camera,session.escape?.motion.gate>0);
    water(session.now / 60);
    seepage(session.now / 60);
    flow(session.now / 60);
    // Reserve a pair of lights for the opposite walk. Otherwise the resident
    // disappears when the whole light pool is occupied by the near windows.
    const court=cam.y<7.85 && cam.x>10 && cam.x<34 && cam.z>11 && cam.z<33 && cam.y>0;
    const exterior=cam.z>47;
    g.camera.getWorldDirection(forward);
    const f=cam.y>4 ? Y : 0;
    // At a corner light the walk actually in view, including its far window.
    const acrossX=Math.abs(22-cam.x)*Math.abs(forward.x)>Math.abs(22-cam.z)*Math.abs(forward.z);
    const sign=Math.sign(22-(acrossX ? cam.x:cam.z));
    const far=22+sign*7.4;
    const deck=exterior || (court && sign*(acrossX ? forward.x:forward.z)>0.05);
    for(const a of pool) {
      a.required=false;
      a.dist=(a.x-cam.x)**2+(a.z-cam.z)**2+4*(a.y-cam.y)**2;
      const behind=(cam.x-a.x)*forward.x+(cam.z-a.z)*forward.z;
      // Avoid spending a slot on a nearby lantern behind a solid partition.
      // Keep a small allowance for spill from off-screen candles at corners.
      a.rank = a.dist + Math.max(0,behind)*4;
      if(a.dist<145 && !m.ray(cam,a,true)) a.rank+=52;
    }
    // A temple visible beyond the last arch can be lit from behind
    // that arch. Do not discard its actual source as an offscreen lamp.
    for(const figure of session.wax.roster){
      const a=figure.observedBy;
      if(a){
        a.required=true;
        a.rank=-1/(1+a.dist);
      }
    }
    pool.sort((a,b)=>a.rank-b.rank);
    g.lights.lights.forEach((l,i)=>{
      if(exterior && i>=3 && i<=5){
        // Catch the freestone details on both turrets and the distant
        // bell openings, which the nearby bridge lamps cannot illuminate.
        const centre=i===3;
        l.position.set(centre?22:i===4?5:39,centre?22:12,centre?21:46);
        l.color.setHex(centre?0xffca82:i===4?0xffdda2:0xadccff);
        l.distance=centre?14:9;
        l.intensity=centre?130:42;
        return;
      }
      if (exterior && i===2) {
        l.position.set(22,4.6,46.1);
        l.color.setHex(0xffbc76);
        l.distance=9;
        l.intensity=26;
        return;
      }
      if (deck && i<2) {
        const s=sides[i];
        if (exterior) {
          l.position.set(22+s*8,6,48.5);
          l.color.setHex(0xabc8ff);
          l.distance=17;
          l.intensity=104;
        } else {
          const u=22+s*2.85;
          l.position.set(acrossX ? far:u,f+2.48,acrossX ? u:far);
          l.color.setHex(0xffbf7a);
          l.distance=9;
          l.intensity=42;
        }
        return;
      }
      const a=pool[i-(exterior ? 6:deck ? 2:0)];
      l.position.set(a.x,a.y,a.z);
      l.color.setHex(a.c);
      l.intensity=a.required?a.p:a.p*clamp((145-a.dist)/68);
      l.distance=a.r*1.75;
    });
  }
  return { update, tex:shop.tex, dispose() {
    shop.dispose();
    root.traverse(o=>{ if(o.isInstancedMesh) o.dispose(); });
  } };
}

function grounds({place:b, halo, exterior},glow,piers) {
  for(const {x,z,w,d} of piers) b(x,4,z,w,8,d,0x796e59,'stone');
  b(22,-0.15,22,12,0.24,12,0x4d5a61,'flagstone');
  for(const s of sides) {
    const e=22+s*5.8;
    for(const u of [20,24]) {
      b(e-s*0.215,5.37,u,0.47,2.8,0.048,0xffffff,'banner',halfPi);
      b(u,5.37,e-s*0.215,0.47,2.8,0.048,0xffffff,'banner');
    }
    for(const y of [3.85,7.88]) {
      b(e,y,22,0.52,0.22,12,trim,'stone');
      b(22,y,e,12,0.22,0.52,trim,'stone');
    }
  }
  for(const x of [16,28]) for(const z of [16,28]) {
    b(x,8,z,1.04,0.22,1.04,trim,'stone');
  }
  exterior(()=>{
  b(22,-0.1,56.5,3.6,0.2,29,0x9b968b,'flagstone');
  b(22,-2.45,56.5,92,0.2,29,0x283c39,'rug');
  b(22,-0.1,78.5,33,0.2,15,0x756b58,'flagstone');
  for(const s of sides) {
    const x=22+s*1.92;
    b(x,0.3,56.5,0.32,0.8,29,0x8d928c,'stone');
    b(x,0.69,56.5,0.39,0.13,29,trim,'stone');
    for(const z of [44.9,50,57,64,70]) {
      b(x,0.61,z,0.46,1.22,0.46,stone,'stone');
      b(x,1.38,z,0.31,0.35,0.31,0xffcc6d,'shade');
      b(x,1.61,z,0.44,0.12,0.44,iron,'column');
      halo(x,1.37,z,1.04,0xffbd79);
      glow(x,1.5,z,6,0xffa753,3);
    }
  }
  });
}
