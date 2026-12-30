import {Vector3} from 'three';
import {direction} from '../src/horror/director/index.js';
import {event} from './economy/index.js';

export function observe(s) {
  const {g,a}=s, {level:l,player:p,entity:e,recording:d}=g;
  const {x,z}=p.pos, [i,j]=l.cellAt(x,z), cell=l.grid.index(i,j);
  if (cell!==s.lastCell) {
    s.lastCell=cell;
    const room=l.rooms.findIndex(r=>i>=r.x0&&i<r.x0+r.w&&j>=r.y0&&j<r.y0+r.h);
    if (room>=0 && a.distance>2) event(a,'room',room);
    if (s.secret===cell) {
      if(event(a,'secret','blind:'+cell)) g.hud.message('벽 뒤의 폐쇄 구획  /  314');
    }
    if (p.mods.memory && (room>=0||cell===s.secret)) {
      a.memory=a.memory.filter(m=>m.cell!==cell);
      a.memory.unshift({cell,x,z});
      a.memory.length=Math.min(a.memory.length,p.mods.memory);
    }
  }
  if(d.current?.began && a.distance>4 && d.current.spec.impact>=.3)
    event(a,'anomaly',d.current.spec.id);
  if (l.wrap) {
    if (p.inWater && p.pitch<-.5 && a.distance>2) event(a,'observe','수면 반사');
    if (a.distance>12 && !p.inWater && l.spawnDist[cell]>=3) event(a,'observe','타일 조사');
    return;
  }
  if (!e.active) return;
  if(e.los && e.dist<16) event(a,'encounter',e.cfg.kind);
  if(e.chasing) {
    if (!a.chase) a.chase={at:a.seconds,near:false};
    if(e.dist<2.6)a.chase.near=true;
  } else if (a.chase) {
    if(a.seconds-a.chase.at>1 && e.dist>3)
      event(a,'escapeChase',a.chase.at,{near:a.chase.near});
    a.chase=null;
  }
  if (!e.chasing && e.dist<4 && !a.close) a.close={at:a.seconds,hidden:p.crouch>.65};
  if (e.chasing) a.close=null;
  if (a.close && e.dist>7) {
    event(a,a.close.hidden?'hide':'evade',a.close.at);
    a.close=null;
  }
}
export function prepareField(s) {
  const {g,a}=s,l=g.level;
  s.lastCell=-1;
  const cells=[];
  for(let k=0;k<l.spawnDist.length;k++){
    if(l.spawnDist[k]<4)continue;
    const [x,y]=l.xy(k);
    if([0,1,2,3].filter(d=>l.getEdge(x,y,d)!==1).length===1)cells.push(k);
  }
  s.secret=cells[Math.abs(a.seed|0)%cells.length]??l.spawnDist.indexOf(l.maxDist);
  a.roomCount=l.rooms.length;
  a.noteCount=l.items.filter(o=>o.type==='note').length;
  l.guardLight=true;
  if (l.wrap) {g.entity.hide();g.stage.scene.remove(g.entity.mesh)}
}
export function clues(s) {
  const {g,a}=s,{player:p,entity:e,level:l}=g;
  const text=[];
  if(p.mods.memory && a.memory.length) {
    const m=a.memory.find(o=>l.grid.distance(p.pos.x,p.pos.z,o.x,o.z)>3);
    if(m)text.push('기억 '+direction(p,l,m));
  }
  if(p.mods.hearing && e.active && e.dist<10+p.mods.hearing*5) {
    const step=Math.max(1,4-p.mods.hearing);
    text.push('소리 '+direction(p,l,e.pos)+' 약 '+Math.ceil(e.dist/step)*step+'m');
  }
  if(p.mods.noise<1)text.push('발소리 '+Math.round(p.mods.noise*100)+'%');
  return text;
}
export function photograph(s) {
  const {g,a}=s,{level:l,player:p,entity:e,camera:c,recording:d}=g;
  c.updateMatrixWorld();
  const at=d.current?.began && d.current.at;
  const subjects=[];
  if(!l.wrap && e.active && e.mesh.visible)subjects.push([e.cfg.kind,e.pos,1,1.9,e.chasing?1.6:1]);
  if(at)subjects.push([d.current.spec.id,at,1,1.5,1.8]);
  if(l.wrap) {
    subjects.push(['음악의 근원',l.exit,1.2,3,1.5]);
    const x=p.pos.x-Math.sin(p.yaw)*2,z=p.pos.z-Math.cos(p.yaw)*2;
    if(l.isWaterAt(x,z)&&p.pitch<-.15)subjects.push(['반사광',{x,z},0,1.8,1]);
  }
  for (const item of l.items) if(!item.taken) subjects.push([item.type,item,item.object.position.y,.65,1]);
  if(l.seat)subjects.push(['빈 의자',l.seat.position,.6,1.2,1.4]);
  for (const [subject,obj,y,height,rarity] of subjects) {
    const dx=l.grid.deltaX(obj.x-c.position.x),dz=l.grid.deltaZ(obj.z-c.position.z);
    const distance=Math.hypot(dx,dz,y-c.position.y);
    if(distance>28||!l.lineOfSight(c.position.x,c.position.z,obj.x,obj.z))continue;
    const hit=new Vector3(c.position.x+dx,y,c.position.z+dz).project(c);
    if(Math.abs(hit.z)>1||Math.abs(hit.x)>.91||Math.abs(hit.y)>.94)continue;
    const size=height/(2*Math.tan(c.fov*Math.PI/360)*distance);
    const coverage=Math.min(1,size*size/c.aspect)*(1-Math.abs(hit.x)*.5);
    const data={distance,coverage,visible:true,rarity,subject};
    s.hook('camera',data);
    if(event(a,'photo',subject+(obj===e.pos&&e.chasing?':chase':''),data)) {
      g.audio.sfx.click();g.hud.message('▣  프레임 고정  /  '+subject);
      s.hook('photographed',data);
      s.save();return true;
    }
  }
  g.hud.message('초점 불량 또는 같은 프레임');return false;
}
