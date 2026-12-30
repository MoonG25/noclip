// NOCLIP 성장판 · 휴대 도구의 유효 시간과 위치는 시도 기록에 남긴다.
import * as T from 'three';
import {direction} from '../../src/horror/director/index.js';
import {use,event} from '../economy/index.js';
import {catalog,setup,usable,modify,photograph} from './catalog.js';

function project(g,d) {
  const {level:l,player:p}=g;
  const pos={x:p.pos.x,z:p.pos.z};
  let ok=false;
  for(let i=.25;i<=d;i+=.25) {
    const x=p.pos.x-Math.sin(p.yaw)*i, z=p.pos.z-Math.cos(p.yaw)*i;
    if(!l.lineOfSight(p.pos.x,p.pos.z,x,z)||l.hitsCollider(x,z,.18))break;
    pos.x=x;pos.z=z;
    ok=true;
  }
  if(l.wrap)l.grid.wrapPosition(pos);
  return ok?pos:null;
}
function mark(s,m){
  const l=s.g.level, group=new T.Group(), {kind}=m;
  const mat=new T.MeshBasicMaterial({color:{stick:0x74ffb2,chalk:0xe4dbbd,lure:0xe0722b,echo:0x8ae6cf,trace:0xffba7f}[kind]});
  const piece=(x,y,z,w,h,d,angle=0)=>{
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);
    mesh.position.set(x,y,z);mesh.rotation.y=angle;group.add(mesh);
  };
  if(kind==='chalk'){
    piece(0,.02,0,.046,.014,.58);
    for(const sign of [-1,1])piece(sign*.09,.02,-.216,.046,.014,.28,sign*.71);
  }else if(kind==='echo'||kind==='trace'){
    mat.transparent=true;mat.opacity=.68;
    if(kind==='trace')mat.depthTest=false;
    const ring=new T.Mesh(new T.TorusGeometry(.23,.015,6,32),mat);
    ring.position.y=1.05;ring.renderOrder=5;group.add(ring);
    piece(0,1.05,0,.35,.016,.013);piece(0,1.05,0,.016,.35,.013);
  }else if(kind==='stick'){
    piece(0,.06,0,.07,.07,.47);
    const lamp=new T.PointLight(mat.color,3.4,3);
    lamp.position.y=.36;group.add(lamp);
  }else piece(0,.065,0,.16,.11,.23);
  group.rotation.y=m.yaw;
  group.position.set(m.x,l.groundAt(m.x,m.z)+(l.isWaterAt(m.x,m.z)?.42:0),m.z);
  l.root.add(group);
  s.tools.push({group,m});
}
function emergency(s) {
  const {g,a}=s,t=a.gear,l=g.level;
  if(!t.lamp||a.seconds>=t.lamp.until){l.fixtures.emergency=null;return;}
  const cells=new Set(),[cx,cy]=l.cellAt(t.lamp.x,t.lamp.z);
  for(let x=cx-1;x<=cx+1;x++)for(let y=cy-1;y<=cy+1;y++)
    if(l.grid.inBounds(x,y))cells.add(l.grid.index(x,y));
  l.fixtures.emergency=cells;
}
const rollNames=['보행','전력','안정'];
export function begin(s,resume) {
  const {a,g}=s;
  if(!a.gear)setup(s,a);
  s.tools=[];
  if(a.original)return;
  const t=a.gear;
  if(t.roll!=null&&!resume) {
    const q=project(g,3)||g.player.pos;
    t.marks.push({kind:'echo',x:q.x,z:q.z,yaw:g.player.yaw,until:18});
    g.hud.message('손상된 필름　'+rollNames[t.roll%3]+' +18%　'+rollNames[(t.roll+1+(t.roll>=3?1:0))%3]+' −10%',4);
  }
  for(const m of t.marks)mark(s,m);
  emergency(s);
}
export function dispose(s) {
  s.g.level.fixtures.emergency=null;
  for(const {group} of s.tools||[]){
    group.removeFromParent();
    group.traverse(o=>{o.geometry?.dispose();o.material?.dispose();o.dispose?.()});
  }
  s.tools=[];
}
export function effects({a},m) {if(a?.gear&&!a.original)modify(a.gear,m);}
export function camera({a,g},d) {if(a.gear&&!a.original)photograph(a.gear,d,g.player.battery);}
function pulse(s,m) {
  const {g,a}=s;
  g.audio.cue('metal',m.x,m.z,.65);
  g.entity.hear(m.x,m.z,22);
  m.next=a.seconds+1.7;
}
function hidden(s) {
  const {g}=s;
  return g.level.center(...g.level.xy(s.secret));
}
export function key(s,code) {
  const {g,a}=s,t=a.gear;
  if(a.original||!t)return;
  const {player:p,level:l}=g;
  if(t.radio&&['BracketLeft','BracketRight'].includes(code)){
    t.radio.hz=88+(t.radio.hz-88+(code==='BracketRight'?1:9))%10;
    if(t.radio.hz===t.radio.target)g.audio.sfx.pickup();else g.audio.sfx.click();
    s.save();return;
  }
  const index=code==='KeyB'?t.pack.indexOf('cell'):/^Digit[1-4]$/.test(code)?Number(code.slice(-1))-1:-1;
  const id=t.pack[index];
  if(!id||!usable(id,a.level))return;
  const say=text=>g.hud.message(text,2.5);
  const place=(kind,pos,seconds)=>{
    const m={kind,x:pos.x,z:pos.z,yaw:p.yaw,until:a.seconds+seconds};
    t.marks.push(m);mark(s,m);return m;
  };
  switch(id) {
    case 'cell':
      if(p.battery>=100)return say('이미 완충됨');
      p.flashlight.charge(45);
      break;
    case 'lure':
    case 'stick':
    case 'chalk':{
      const q=project(g,id==='lure'?7:1.25);
      if(!q||l.grid.distance(p.pos.x,p.pos.z,q.x,q.z)<(id==='lure'?2:.45)||id==='chalk'&&l.isWaterAt(q.x,q.z))return say('앞쪽 빈 바닥을 향해 사용');
      const m=place(id,q,id==='stick'?120:id==='lure'?7:86400);
      if(id==='lure')pulse(s,m);
      break;
    }
    case 'lamp':
      t.lamp={x:p.pos.x,z:p.pos.z,until:a.seconds+12};
      emergency(s);
      break;
    case 'radio':
      t.radio={hz:88,target:89+Math.abs(a.seed|0)%9};
      break;
    case 'polaroid':{
      if(s.secret<0)return say('필름에 담을 흔적 없음');
      const q=hidden(s);
      place('trace',q,15);
      event(a,'anomaly','필름 속 잔상');
      break;
    }
    default:return;
  }
  t.pack[index]=null;
  t.used??=[];t.used.push(id);
  g.audio.sfx.click();say(catalog[id][0]+' 사용');
  s.hook('consumed',id);
  s.save(p=>use(p,id));
}
export function tick(s){
  const {a,g}=s,t=a.gear;
  if(a.original||!t)return;
  const {level:l,player:p}=g;
  if(t.lamp&&a.seconds>=t.lamp.until){delete t.lamp;emergency(s);}
  for(const {group,m} of s.tools){
    if(!group.visible)continue;
    if(a.seconds>=m.until){group.visible=false;continue;}
    if(m.kind==='lure'&&a.seconds>=m.next)pulse(s,m);
    if(m.kind==='echo'||m.kind==='trace')group.quaternion.copy(g.camera.quaternion);
    if(l.wrap){
      group.position.x=p.pos.x+l.grid.deltaX(m.x-p.pos.x);
      group.position.z=p.pos.z+l.grid.deltaZ(m.z-p.pos.z);
    }
  }
}
export function status(s,lines){
  const {a,g}=s,t=a.gear;
  if(a.original||!t)return;
  const {level:l,player:p,entity:e}=g;
  for(const [i,k] of t.pack.entries())if(k)lines.push((i+1)+' '+catalog[k][0]);
  const bearing=at=>direction(p,l,at)+' '+Math.round(l.grid.distance(p.pos.x,p.pos.z,at.x,at.z))+'m';
  if(t.lamp)lines.push('비상 전원 '+Math.ceil(t.lamp.until-a.seconds)+'초');
  if(t.radio){
    const d=Math.abs(t.radio.target-t.radio.hz),source=l.items.find(o=>o.type==='tape'&&!o.taken);
    lines.push('[ ] '+t.radio.hz+'MHz '+(d?'감도 '+(10-d)+'/10':(source?'원본 ':'출구 ')+bearing(source||l.exit)));
  }
  if(t.accessory==='phones'&&(l.wrap||e.active)){
    const at=l.wrap?l.exit:e.pos;
    lines.push((l.wrap?'음악 ':'동작음 ')+bearing(at)+(l.lineOfSight(p.pos.x,p.pos.z,at.x,at.z)?'':' · 벽 너머'));
  }
  if(s.secret>=0){
    const q=hidden(s);
    if(t.accessory==='compass'){
      const at=g.recording?.current?.at??q;
      if(l.grid.distance(p.pos.x,p.pos.z,at.x,at.z)<18)lines.push('침 떨림 '+direction(p,l,at));
    }
    if(t.marks.some(m=>m.kind==='trace'&&a.seconds<m.until))lines.push('이중 노출 '+bearing(q));
    if(t.marks.some(m=>m.kind==='echo'&&a.seconds<m.until)&&a.distance>3&&
       a.events.some(e=>['photo','objective','observe','note'].includes(e.type)))event(a,'anomaly','손상된 VHS 잔상');
  }
}
