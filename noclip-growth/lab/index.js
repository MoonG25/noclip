// NOCLIP 성장판 준비실 전용 · 본편과 카메라, 입력, 렌더러를 공유하지 않는다.
import * as T from 'three';
import {room} from './room.js';

function enter(s) {
  if (s.labOpen || s.a || s.p.active) return;
  const {settings} = s.g;
  const {scene,blocks,stations,dispose} = room(s.p);
  const camera = new T.PerspectiveCamera(58, 1, .055, 25);
  const renderer = new T.WebGLRenderer({antialias:settings.quality > 0});
  const canvas = renderer.domElement;
  const wrapper = document.createElement('section');
  wrapper.id='growth-lab';
  wrapper.innerHTML=`<style>
    #growth-lab{position:fixed;inset:0;z-index:1010;color:#f9ecd2;font:600 clamp(13px,1.2vw,20px)/1.6 var(--ko);text-shadow:1px 1px 4px #000;user-select:none;background:#070c09}
    #growth-lab canvas{display:block;width:100%;height:100%;cursor:grab;filter:brightness(${Math.max(.88,settings.bright)})}
    #growth-lab canvas:active{cursor:grabbing}
    #growth-lab::after{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse,#0000 40%,#06131180 100%),repeating-linear-gradient(transparent 0 3px,#070b0b22 3px 4px);opacity:${settings.vhs}}
    #growth-lab header,#growth-lab footer,#growth-lab output,#growth-lab i{position:absolute;z-index:1;pointer-events:none}
    #growth-lab header{top:5%;left:4%;border-left:3px solid #ffd294;padding-left:15px;letter-spacing:.08em}
    #growth-lab small{font:600 .83em monospace;letter-spacing:.12em;color:#ffd294}
    #growth-lab footer,#growth-lab output{bottom:5%;left:50%;transform:translateX(-50%);background:#09100dc9;padding:.39em .91em;white-space:nowrap}
    #growth-lab output{bottom:18%;color:#ffe2a7;border:1px solid #cab37e}
    #growth-lab output:empty{display:none}
    #growth-lab i{left:50%;top:50%;width:4px;height:4px;border:1px solid #fff;box-shadow:0 0 2px #000}
  </style>
  <header><small>B1　/　STANDBY　　03:14</small><br>녹화 준비실</header><i></i>
  <output aria-live="polite"></output>
  <footer>WASD 이동　·　드래그 / 방향키 시점　·　E 사용　·　Esc 빠른 메뉴</footer>`;
  wrapper.prepend(canvas);
  const output = wrapper.querySelector('output');
  s.ui.close();
  s.labOpen=s.blocked=true;
  document.body.append(wrapper);
  s.g.audio?.sfx.uiSelect();
  const abort=new AbortController(), keys=new Set();
  const on=(event,fn)=>window.addEventListener(event,fn,{capture:true,signal:abort.signal});
  let pitch=-.065, yaw=.33, target, frame, dirty=true;
  const pos = camera.position;
  if (s.labPose && s.labPose.id===s.v.id) {
    ({pitch,yaw}=s.labPose);
    pos.copy(s.labPose.pos);
  } else pos.set(.58,1.56,.55);
  function resize(){
    camera.aspect=innerWidth/innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(settings.quality===0?.68:1.3,window.devicePixelRatio));
    renderer.setSize(innerWidth,innerHeight,false);
    dirty=true;
  }
  resize();
  on('resize',resize);
  on('blur',()=>keys.clear());
  function leave(page) {
    s.labPose={id:s.v.id,pitch,yaw,pos:pos.clone()};
    abort.abort();
    cancelAnimationFrame(frame);
    wrapper.remove();
    dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    s.labOpen=false;
    s.g.audio?.sfx.uiSelect();
    s.ui.open(page);
  }
  on('keydown',e=>{
    e.stopImmediatePropagation();
    if(e.code==='Tab'||e.code.startsWith('Arrow'))e.preventDefault();
    if(e.repeat)return;
    if(e.code==='Escape'||e.code==='Tab')return leave('home');
    if(target&&['KeyE','Enter','Space'].includes(e.code)){
      e.preventDefault();return leave(target.page);
    }
    keys.add(e.code);
  });
  on('keyup',e=>{keys.delete(e.code);e.stopImmediatePropagation()});
  const tilt=d=>{pitch=Math.max(-1.12,Math.min(.77,pitch+d))};
  on('mousemove',e=>{
    e.stopImmediatePropagation();
    if (!(e.buttons&1))return;
    yaw-=e.movementX*.004*settings.sens;
    tilt(-e.movementY*.004*settings.sens);
    dirty=true;
  });
  const valid=(x,z)=>Math.abs(x)<4.57 && Math.abs(z)<4.07 &&
    blocks.every(([l,r,t,b])=>x<l-.2||x>r+.2||z<t-.2||z>b+.2);
  const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
  let last=performance.now();
  function tick(now) {
    const dt=Math.min(.06,(now-last)/1000);last=now;
    frame=requestAnimationFrame(tick);
    if (!dirty&&!keys.size) return;
    dirty=false;
    yaw+=axis('ArrowLeft','ArrowRight')*dt*1.72;
    tilt(axis('ArrowUp','ArrowDown')*dt*1.33);
    camera.rotation.set(pitch,yaw,0,'YXZ');
    const dx=axis('KeyD','KeyA'),dz=axis('KeyS','KeyW');
    const step=2.38*dt/Math.max(1,Math.hypot(dx,dz));
    const sin=Math.sin(yaw),cos=Math.cos(yaw);
    const x=pos.x+step*(dx*cos+dz*sin),z=pos.z+step*(dz*cos-dx*sin);
    if(valid(x,pos.z))pos.x=x;
    if(valid(pos.x,z))pos.z=z;
    let best=.73, near=null;
    for(const o of stations){
      const u=o.x-pos.x,v=o.z-pos.z,d=Math.hypot(u,v);
      if(d>2.35)continue;
      const aim=(-u*sin-v*cos)/d-.036*d;
      if(aim>best){near=o;best=aim}
    }
    if(near!==target) {
      target=near;
      output.textContent=target?'[ E ]　'+target.label:'';
    }
    renderer.render(scene,camera);
  }
  tick(last);
}

export const lab = {
  extra(s,page,more) {
    if(!s.a&&!s.p.active&&['home','shop','bench','skills','archive','trophies','contracts','shelf','history'].includes(page))
      more.unshift('<button data-lab>L　3D 준비실 걷기</button>');
  },
  click(s,el) {
    if(el.hasAttribute('data-lab')) {enter(s);return true}
  },
  menuKey(s,e) {
    if(e.code==='KeyL'&&s.ui.root.querySelector('[data-lab]'))enter(s);
  },
  purchased(s) {
    const light=s.ui.root.querySelector('output');
    if(light){
      light.prepend('●　');
      light.style.color='#b8efbc';
      if(!s.g.settings.comfort&&!s.g.settings.reduceFlash)
        light.animate([{letterSpacing:'.18em'},{letterSpacing:'normal'}],{duration:310});
    }
    s.g.audio?.sfx.click();
  }
};
