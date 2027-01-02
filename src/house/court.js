import * as T from 'three';
import { RNG } from '../core/rng.js';
import { patina } from './patina.js';

// A shared rain clock drives the stone bridge and exposed wall walk.
// Intersect the reflected view ray with the height of the real lanterns.
// This leaves their streaks fixed to the piers during a running turn.
function wetStone({root,zone,map}, time) {
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{time},
    vertexShader:`
      varying vec3 world;
      void main() {
        vec4 p=modelMatrix*vec4(position,1.);
        world=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      uniform float time;
      varying vec3 world;
      void main() {
        vec2 p=world.xz;
        vec2 q=p*2.78;
        float seed=fract(sin(dot(floor(q),vec2(13.97,71.37)))*21542.4);
        vec2 d=fract(q)-.5+.26*vec2(seed-.5,fract(seed*23.)-.5);
        float age=fract(time*(1.12+seed*.83)+seed*4.);
        float radius=length(d);
        float wave=(1.-smoothstep(.006,.047,abs(radius-age*.38)))*(1.-age);
        float depth=sin(p.x*3.46+sin(p.y*7.9))+.72*cos(p.y*4.7)+.36*sin(p.x*11.2+p.y*6.1);
        float pool=smoothstep(-.6,.45,depth);
        vec3 toEye=cameraPosition-world;
        float low=1.-smoothstep(.06,.86,normalize(toEye).y);
        float glint=wave*(.09+.44*pool)*(.55+.45*seed);
        vec3 film=mix(vec3(.014,.023,.03),vec3(.135,.209,.274),low*pool)
          +glint*vec3(.24,.35,.42);
        float cover=.32+.32*pool;
        if(world.y<1.) {
          // Roof ends at 44.62 m. Wind carries spray further under the
          // vault along the parapets. The dry side of the door stays dry.
          float spray=p.y+.31*abs(p.x-22.)+.21*depth;
          cover*=smoothstep(43.78,44.97,spray);
          vec2 ripple=wave*d*1.48+.042*vec2(sin(p.y*82.+time*3.),cos(p.x*44.-time*2.));
          vec2 hit=p-toEye.xz*(1.38/max(.04,toEye.y))+ripple;
          float dz=min(min(abs(hit.y-44.9),abs(hit.y-70.)),abs(hit.y-clamp(50.+7.*floor((hit.y-46.5)/7.),50.,64.)));
          float dx=abs(abs(hit.x-22.)-1.92);
          float span=length(vec2(dx,dz*.42));
          float strip=.71*(1.-smoothstep(.05,.29,span))+.33*(1.-smoothstep(.05,.88,span));
          float breakup=.55+.35*sin(95.*p.y+sin(31.*p.x)+2.*depth+3.*time)+.1*sin(p.y*42.-time);
          film+=vec3(.97,.41,.11)*strip*breakup*(.3+.7*pool)*(1.-.8*wave);
        } else {
          cover*=.78*pool;
        }
        gl_FragColor=vec4(film,cover);
      }`,
  });
  const bridge=new T.Mesh(new T.PlaneGeometry(3.49,27.65),material);
  bridge.rotation.x=-Math.PI/2;
  bridge.position.set(22,.004,57.15);
  root.add(bridge);
  zone(bridge,'outside');
  const vertices=[], indices=[];
  for(const {x,z,w,d,f,merlon,vertical} of map.parapets) {
    if(f!==-5 || merlon)continue;
    const i=vertices.length/3, y=16.927;
    const X=w/2+(vertical?.04:-.28), Z=d/2+(vertical?-.28:.04);
    vertices.push(x-X,y,z-Z,x-X,y,z+Z,x+X,y,z+Z,x+X,y,z-Z);
    indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  const caps=new T.BufferGeometry();
  caps.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  caps.setIndex(indices);
  const pools=new T.Mesh(caps,material);
  root.add(pools);
  zone(pools,'parapet');
}

// Reflect a ray off the paving into the four courtyard elevations. Window
// centres repeat every 4 m at 18, 22, 26. No reflection camera or scene copy.
export function court(ctx) {
  const {root,place:b}=ctx;
  const exposed=patina(ctx), camera=ctx.session.game.camera;
  const time={value:0};
  wetStone(ctx,time);
  const wet=new T.Mesh(new T.PlaneGeometry(11.9,11.9),new T.ShaderMaterial({
    uniforms:{time},transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 ground;
      void main(){
        ground=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(ground,1.);
      }`,
    fragmentShader:`
      varying vec3 ground;
      uniform float time;
      float hash(vec2 p){return fract(sin(dot(p,vec2(23.47,117.1)))*43758.54);}
      void main(){
        vec2 q=ground.xz-22.;
        vec2 uv=q*1.85;
        float phase=hash(floor(uv));
        float t=fract(time*(.88+.63*phase)+phase*5.);
        vec2 d=fract(uv)-.5+.16*vec2(sin(phase*43.),cos(phase*95.));
        float wave=length(d)-.32*t;
        float ring=(1.-smoothstep(.0,.038,abs(wave)))*(1.-t);
        vec3 dir=reflect(normalize(ground-cameraPosition),vec3(0.,1.,0.));
        dir.xz+=d*ring*.56+.012*vec2(sin(q.y*49.+time*2.8),cos(q.x*39.-time*3.1));
        vec2 limit=(6.-q*sign(dir.xz))/max(abs(dir.xz),vec2(.0001));
        float dist=min(limit.x,limit.y);
        vec2 hit=q+dir.xz*dist;
        float h=dir.y*dist;
        float u=abs(mod((limit.x<limit.y?hit.y:hit.x)+2.,4.)-2.);
        float v=mod(h,4.);
        float windowMask=(1.-smoothstep(1.36,1.55,u))*smoothstep(1.,1.23,v)*
          (1.-smoothstep(3.,3.2,v))*smoothstep(.015,.08,abs(u-.81))*smoothstep(.02,.11,abs(v-2.6));
        vec3 sky=vec3(.11,.22,.37);
        // Three different cornice lines surround the paving. The terrace
        // reflects the sky above two floors, the northern tower above six.
        float cornice=limit.x<limit.y?12.:(dir.z>0.?8.9:24.);
        float warm=1.-smoothstep(7.7,17.,h);
        vec3 pane=mix(vec3(.09,.17,.26),vec3(.45,.227,.093),warm);
        vec3 color=mix(vec3(.015,.031,.048)+windowMask*pane,sky,smoothstep(cornice-.2,cornice+1.,h));
        float pool=1.-smoothstep(3.8,5.65,length(q+vec2(.36,-.55))+.52*sin(q.y*2.)+.3*cos(q.x*3.));
        float seam=smoothstep(.02,.31,abs(sin(q.y*5.34)+.54*cos(q.x*4.1)));
        gl_FragColor=vec4(color+ring*vec3(.34,.49,.66),(.18+.57*pool)*(.5+.5*seam));
      }`,
  }));
  wet.rotation.x=-Math.PI/2;
  wet.position.set(22,-.023,22);
  root.add(wet);

  const rng=new RNG(1651), vertices=[], offsets=[], bases=[];
  function shower(count, low, left, right, north, south) {
    for(let i=0;i<count;i++){
      const x=rng.range(left,right),z=rng.range(north,south),y=rng.range(low,28);
      vertices.push(x,y,z,x,y,z);
      offsets.push(0,.075+rng.range(0,.14));
      bases.push(low,low);
    }
  }
  shower(1720,0,16.5,27.45,16.6,27.4);
  shower(890,8,16.55,27.35,28.35,41.9);
  for(const x of [2,28.4]) {
    shower(420,16,x,x+13,8.35,15.9);
    shower(180,16,x===2?8.4:x,x===2?15.3:35.4,2.3,8.35);
  }
  function rainGeometry() {
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setAttribute('lengthY',new T.Float32BufferAttribute(offsets,1));
    geo.setAttribute('baseY',new T.Float32BufferAttribute(bases,1));
    vertices.length=offsets.length=bases.length=0;
    return geo;
  }
  const rain=new T.LineSegments(rainGeometry(),new T.ShaderMaterial({
    uniforms:{time},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float time;
      attribute float lengthY;
      attribute float baseY;
      varying float light;
      void main(){
        vec3 p=position;
        float speed=7.+2.*sin(p.x*35.);
        p.y=baseY+mod(p.y-baseY-speed*time,28.-baseY)+lengthY;
        p.x+=.025*(p.y-baseY);
        float nearRain=1.-smoothstep(4.,17.,distance(cameraPosition,p));
        light=smoothstep(baseY,baseY+.35,p.y)*(1.-smoothstep(26.,28.,p.y))*nearRain;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying float light;
      void main(){ gl_FragColor=vec4(.43,.69,1.,light*.105); }`,
  }));
  root.add(rain);
  // Keep the court's transparent sort bounds intact. No bridge vertices
  // need submitting when the gate and the intervening roof hide the rain.
  shower(1160,0,20.2,23.8,44.62,71);
  const bridgeRain=new T.LineSegments(rainGeometry(),rain.material);
  root.add(bridgeRain);
  ctx.zone(bridgeRain,'outside');

  // Drain set into the low point. The four channels drop out of the
  // downpipes at the external face of the square piers.
  b(22,-.018,22,.82,.025,.82,0x282726);
  for(let i=-4;i<=4;i++) b(22+i*.084,.001,22,.031,.03,.8,0x564e42);
  for(const s of [-1,1]) {
    for(const x of [20,24]) {
      const z=22+s*5.47;
      b(x,3.93,z,.103,7.78,.103,0x4d554d,'column');
      for(const y of [.48,3.74,6.5,7.75]) b(x,y,z,.16,.09,.16,0x896f50,'column');
      b(x,7.86,z,.29,.28,.29,0x656c60,'shade',0,Math.PI);
      b(x,.16,z-s*.105,.119,.38,.119,0x526054,'column',0,s*.86);
      const angle=Math.atan2(x-22,s*5.18);
      for(const u of [-1,0,1]) b((22+x)/2+u*.11*Math.cos(angle),-.025,
        22+s*2.59-u*.11*Math.sin(angle),u ? .041 : .19,.016,5.49,u?0x736e63:0x1c3238,'plain',angle);
    }
  }
  return t=>{
    time.value=t;
    exposed(camera.position);
  };
}
