// 제4채널 · 동화와 금지 능력의 잔류 신호. 회차 상태는 직렬화 가능한 값만 가진다.
import {BoxGeometry,Group,Mesh,MeshBasicMaterial,SphereGeometry} from 'three';
import {direction} from '../../src/horror/director/index.js';

const point=pos=>({x:pos.x,z:pos.z});
const reduced=g=>g.settings.comfort||g.settings.reduceFlash;
const valid=a=>a&&!a.original&&a.residue;
export function setup(s,a){
  a.aspect=a.original||!s.p.corruption?null:s.p.aspect??null;
  a.residue={jointReady:0,nextStep:3,nextNoise:10};
}
export function begin(s){
  if(!s.a.residue)setup(s,s.a);
  if(!valid(s.a))return;
  createTrace(s);
}
function removeTrace(s){
  if(!s.aspectTrace)return;
  const {mesh,shape,material}=s.aspectTrace;
  mesh.removeFromParent();shape.dispose();material.dispose();
  s.aspectTrace=null;
}
function createTrace(s){
  removeTrace(s);
  const {a,g}=s,r=a.residue,trace=r.trace;
  if(!trace||a.seconds>=trace.until)return;
  const wall=trace.id===190;
  const shape=wall?new BoxGeometry(1,1,1):new SphereGeometry(1,10,7);
  const mesh=new Group(),material=new MeshBasicMaterial({color:wall?0x392119:0xacbdbb,
    transparent:!wall,opacity:wall?1:.22,depthWrite:wall});
  const part=(x,y,z,w,h,d)=>{
    const m=new Mesh(shape,material);
    m.position.set(x,y,z);m.scale.set(w,h,d);mesh.add(m);
  };
  const l=g.level;
  if(wall){
    for(let i=-3;i<=3;i++){
      const h=.25+Math.abs(Math.cos(i*1.7))*.43;
      part(i*.35,l.wallH-h/2,0,.29,h,1.25);
    }
  }else{
    part(0,1.58,0,.14,.19,.15);part(0,1.04,0,.21,.39,.17);
    for(const side of [-1,1]){
      part(side*.1,.45,0,.08,.44,.08);
      part(side*.25,.99,0,.07,.35,.08);
    }
  }
  mesh.position.set(trace.x,l.groundAt(trace.x,trace.z),trace.z);
  l.root.add(mesh);s.aspectTrace={mesh,shape,material};
}
function defocus(s,active){
  const old=s.aspectLens;
  if(!active){
    if(old&&old.node.style.filter===old.applied)old.node.style.filter=old.before;
    s.aspectLens=null;
  }else if(!old){
    const node=s.g.stage.renderer.domElement,before=node.style.filter;
    node.style.filter=(before&&before!=='none'?before+' ':'')+'blur(.85px)';
    s.aspectLens={node,before,applied:node.style.filter};
  }
}
export function dispose(s){
  removeTrace(s);defocus(s,false);
}
function pulse(s,q,radius,name){
  const {a,g}=s;
  g.audio.cue(name,q.x,q.z,.55);
  if(a.level!==2&&g.entity.active)g.entity.hear(q.x,q.z,radius,g.level);
}
export function forbidden(s,id){
  const {a,g}=s;
  if(!valid(a))return;
  const r=a.residue;
  if(id===189||id===190){
    const q=id===189&&r.last?r.last:point(g.player.pos);
    r.trace={id,...q,until:a.seconds+(id===189?8:12)};
    if(id===189)r.playback=a.seconds+2;
    createTrace(s);
  }else if(id===199&&a.level!==2)r.call=a.seconds+3;
  else if(id===200)r.loss=a.seconds+12;
}
export function key(s,code){
  const {a,g}=s;
  if(code!=='KeyI'||!valid(a)||a.aspect!=='doll'||a.seconds<a.residue.jointReady)return;
  const {player:p,level:l}=g,origin=p.pos;
  let target;
  // Test the entire swept player radius including furniture, locked cells and exterior walls.
  for(let i=1;i<=24;i++){
    const x=origin.x-Math.sin(p.yaw)*i*.1,z=origin.z-Math.cos(p.yaw)*i*.1;
    const k=l.grid.cellAt(x,z);
    if(l.lockedCells?.has(k)||l.spawnDist[k]<0||l.hitsCollider(x,z,.325)||
      !l.lineOfSight(origin.x,origin.z,x,z)||(!l.wrap&&(x<0||z<0||x>=l.grid.width||z>=l.grid.depth)))break;
    if(i>=8)target={x,z};
  }
  if(!target)return g.hud.message('도약할 길이 없습니다.');
  p.pos.x=target.x;p.pos.z=target.z;
  if(l.wrap)l.grid.wrapPosition(p.pos);
  p.vel.set(0,0);
  a.residue.jointReady=a.seconds+14;
  pulse(s,p.pos,p.crouch>.6?7:16,'metal');
  g.hud.message('관절이 울린다.');s.save();
}
function listen(s,r){
  const {a,g}=s,e=g.entity,p=g.player;
  if(a.level===2)return;
  if(e.active&&e.dist<=28&&a.seconds>=r.nextStep){
    g.audio.cue('palm',e.pos.x,e.pos.z,.67);
    r.nextStep=a.seconds+(e.chasing?1.1:2.1);
  }
  if(a.seconds>=r.nextNoise){
    const side=(a.seed+Math.floor(a.seconds))%2?1:-1;
    const x=p.pos.x+side*Math.cos(p.yaw)*5,z=p.pos.z-side*Math.sin(p.yaw)*5;
    const k=g.level.grid.cellAt(x,z);
    r.fake={x:g.level.grid.centerX(k),z:g.level.grid.centerZ(k),until:a.seconds+2};
    g.audio.cue('step',r.fake.x,r.fake.z,.62);
    r.nextNoise=a.seconds+12;
  }
}
export function tick(s){
  const {a,g}=s;
  if(!valid(a))return;
  const {player:p}=g,r=a.residue;
  if(a.aspect==='hound')listen(s,r);
  if(a.aspect==='molt'){
    if(p.lit>.7&&r.wasDark){
      r.refocus=a.seconds+1.3;r.wasDark=false;
      g.audio.cue('tick',p.pos.x,p.pos.z,.25);
    }else if(p.lit<.28)r.wasDark=true;
    defocus(s,!reduced(g)&&r.refocus>a.seconds);
  }
  if(r.playback&&a.seconds>=r.playback){
    pulse(s,r.trace,13,'step');delete r.playback;
  }
  if(r.trace&&a.seconds>=r.trace.until){
    removeTrace(s);delete r.trace;
  }
  if(r.call&&a.seconds>=r.call){
    if(p.crouch<=.6)pulse(s,p.pos,28,'gasp');
    else g.hud.message('신호를 끊었다.');
    delete r.call;
  }
  if(a.skills?.equipped.includes(189)){
    r.last??={};r.last.x=p.pos.x;r.last.z=p.pos.z;
  }
}
function underTrace(s){
  const {g,a}=s,t=a.residue.trace;
  return t?.id===190&&g.level.grid.distance(g.player.pos.x,g.player.pos.z,t.x,t.z)<3;
}
export function effects(s,m){
  const {a,g}=s;
  if(!valid(a))return;
  const r=a.residue;
  if(a.aspect==='molt'&&g.player.lit<.35)m.exposure=Math.min(2.1,(m.exposure??1)*1.68);
  if(r.refocus>a.seconds||r.loss>a.seconds)m.memory=0;
  if(underTrace(s))m.noise*=1.45;
}
export function status(s,lines){
  const {a,g}=s;
  if(!valid(a))return;
  const r=a.residue,{level:l,player:p,entity:e}=g;
  if(a.aspect==='hound'&&a.level!==2){
    if(e.active&&e.dist<=28)lines.push('맥동 '+direction(p,l,e.pos)+' '+Math.ceil(e.dist)+'m'+(!e.los?' · 벽 너머':''));
    if(r.fake?.until>a.seconds)lines.push('발소리 '+direction(p,l,r.fake));
  }
  if(a.aspect==='doll')lines.push('I 관절 '+(r.jointReady>a.seconds?Math.ceil(r.jointReady-a.seconds)+'초':'도약'));
  if(r.refocus>a.seconds)lines.push('초점 회복 중');
  if(r.loss>a.seconds)lines.push('기억 혼선 · V 탐색');
  if(r.call)lines.push('C로 추적 차단 '+Math.ceil(r.call-a.seconds)+'초');
  if(r.playback)lines.push('잔상에서 발소리가 난다');
  if(underTrace(s))lines.push('구조 침식 · 발소리 증가');
}
