// 제4채널 · 레벨 변형과 독립 추격자. 원본 Level의 지형과 목표 배치는 유지한다.
import {RingGeometry, Mesh, MeshBasicMaterial} from 'three';
import {direction} from '../../src/horror/director/index.js';
import {enabled,trial,phases} from './rules.js';
import {makeEcho,crest} from './echo.js';

export function begin(s,resume) {
  const {a,g}=s,{level:l,entity:e}=g;
  if(a.original||!a.flags)return;
  a.trial=trial(a);
  if(enabled(a,'hardcore')&&!resume)g.player.flashlight.battery=Math.min(50,g.player.battery);
  if(enabled(a,'sealed')&&a.level!==2&&!l.exit.unlocked){
    // Remove both interaction and scene membership. Reuse the validated exit face.
    l.exit.kind='pending';
    l.exit.group.removeFromParent();
  }
  if(enabled(a,'dark')){
    l.fixtures.state.fill(0);
    g.lights.ambient=.018;
    const fog=g.stage.scene.fog;
    fog.color.setHex(0x010205);g.stage.scene.background.copy(fog.color);
  }
  if(enabled(a,'corrupt')){
    const fog=g.stage.scene.fog;
    fog.far=Math.max(fog.near+2,fog.far*.63);
    s.stains=zones(l,a.seed);
  }
  if(a.level===2)return;
  if(a.elite||a.rare)s.removeCrest=crest(e,a.rare);
  if(enabled(a,'dual'))s.echo=makeEcho(s);
}
function zones(l,seed){
  const geo=new RingGeometry(.82,.865,9);
  geo.rotateX(-Math.PI/2);
  const mat=new MeshBasicMaterial({color:0xf9eed9,transparent:true,opacity:.7});
  const patches=new Map();
  for(let k=Math.abs(seed|0)%7;k<l.grid.size;k+=7){
    if(l.spawnDist[k]<2)continue;
    const x=l.grid.centerX(k),z=l.grid.centerZ(k);
    const marker=new Mesh(geo,mat);
    marker.position.set(x,l.groundAt(x,z)+.04,z);
    marker.visible=false;
    patches.set(k,marker);
    l.root.add(marker);
  }
  return {patches,dispose(){for(const m of patches.values())m.removeFromParent();geo.dispose();mat.dispose()}};
}
export function dispose(s){
  s.stains?.dispose();s.stains=null;
  s.echo?.dispose();s.echo=null;
  s.removeCrest?.();s.removeCrest=null;s.hint=null;
  const l=s.g.level;
  if(l.exit.kind==='pending'){
    l.exit.kind='door';l.movables.add(l.exit.group);
  }
}
function reveal(s){
  const {level:l}=s.g;
  if(l.exit.kind==='pending'&&l.exit.unlocked){
    l.movables.add(l.exit.group);
    l.exit.kind='door';
    s.g.hud.message('빈 벽에 비상구가 생겼다. V로 방향을 확인하세요.');
  }
}
function observeVariant(s){
  const {a,g}=s,e=g.entity,p=g.player;
  if(!a.rare||a.variantSignal||!e.active||!e.los||e.dist>=14)return;
  const dot=-Math.sin(p.yaw)*(e.pos.x-p.pos.x)-Math.cos(p.yaw)*(e.pos.z-p.pos.z);
  if(dot<.76*e.dist||Math.abs(p.pitch)>.92)return;
  a.variantSignal=e.cfg.kind;
  g.hud.message('하얀 갈퀴 세 개　/　희귀 변종 확인');
  g.audio.cue('scrape',e.pos.x,e.pos.z,.45);
  s.save();
}
function hunter(s) {
  const {a,g}=s,e=g.entity,p=g.player;
  if(!a.elite||!e.active)return;
  if(a.warning){
    if(p.crouch>.6){a.warning=0;g.hud.message('웅크려서 돌진을 피했다.');return}
    if(a.seconds>=a.warning){
      a.warning=0;a.boostUntil=a.seconds+3;
      e.hear(p.pos.x,p.pos.z,14);
      g.hud.message('강화 개체가 가속한다.');
    }
  }else if(a.seconds>=a.nextWarning&&e.dist>4&&e.dist<18){
    a.nextWarning=a.seconds+19;a.warning=a.seconds+2;
    g.audio.cue('metal',e.pos.x,e.pos.z,.7);
    g.hud.message('턱이 맞부딪힌다. C로 웅크리세요.',2);
  }
}
export function tick(s,dt){
  const {a,g}=s;
  if(!a||a.original||!a.flags)return;
  const {level:l,player:p}=g;
  reveal(s);
  if(s.stains&&p.sprinting){
    const k=l.grid.cellAt(p.pos.x,p.pos.z);
    if(s.stains.patches.has(k))p.sanity=Math.max(0,p.sanity-dt*.045);
  }
  if(a.level===2)return;
  observeVariant(s);hunter(s);
  s.echo?.step(dt);
}
export function guide(s){
  const {a,g}=s,{player:p,level:l}=g;
  const k=l.grid.cellAt(p.pos.x,p.pos.z);
  const key=k+':'+a.have+':'+l.exit.unlocked;
  if(s.hint?.key!==key){
    const targets=l.exit.unlocked?[l.exit]:l.items.filter(o=>!o.taken&&o.type===g.goal.item);
    const options=targets.map(o=>{
      const path=l.findPath(...l.xy(k),...l.cellAt(o.x,o.z));
      return {point:path.length?l.center(...path[0]):o,length:path.length};
    });
    s.hint={key,...options.sort((a,b)=>a.length-b.length)[0]};
  }
  const {point,length}=s.hint;
  if(point)return '길잡이 '+direction(p,l,point)+' · '+(length?length+'칸':'근처');
}
export function status(s,lines){
  const {a,g}=s;
  if(!a||a.original||!a.flags)return;
  const l=g.level,p=g.player;
  if(s.stains){
    for(const m of s.stains.patches.values()){
      m.visible=l.grid.distance(p.pos.x,p.pos.z,m.position.x,m.position.z)<11;
      if(m.visible&&l.wrap){
        m.position.x=p.pos.x+l.grid.deltaX(m.position.x-p.pos.x);
        m.position.z=p.pos.z+l.grid.deltaZ(m.position.z-p.pos.z);
      }
    }
    if(s.stains.patches.has(l.grid.cellAt(p.pos.x,p.pos.z)))lines.push('침식 구역 · 걷기');
  }
  if(enabled(a,'dark')){
    const clue=guide(s);
    if(clue)lines.push(clue);
  }
  if(a.warning)lines.push('돌진 경고 · C');
  if(s.echo?.near)lines.push('두 번째 그림자 · C');
  if(a.trial&&!a.trialPaid)lines.push(phases[a.trial]+' +80');
}
