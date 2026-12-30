// 제4채널 · 모든 쿨다운은 테이프의 플레이 시각 기준. 사망 시 임시 상태를 버린다.
import {catalog, synergy} from './catalog.js';
import {deathSpot,dist,lure,markers,partition,relocate,safePosition,thinWalls} from './space.js';
import {direction} from '../../src/horror/director/index.js';
const on=(a,id)=>a.skills?.until[id]>a.seconds;
const has=(a,id)=>!a.original&&a.skills?.equipped.includes(id);
const position=q=>({x:q.x,z:q.z});
export function setup(s,a) {
  const t=s.p.skills;
  a.skills={equipped:a.original?[]:t.equipped.filter(i=>catalog[i].levels.includes(a.level)),
    keys:t.keys.slice(),ready:{},until:{},uses:{},safe:[],path:[],next:0,dark:0};
}
export function begin(s,resume) {
  const {a}=s;
  if(!a.skills)setup(s,a);
  if(a.original||!a.skills.equipped.length)return;
  if(has(a,190))s.partitions=thinWalls(s.g.level);
  if(has(a,198)&&!resume)a.skills.memory=deathSpot(s)??null;
  s.signs=markers(s);s.signs.show();
}
export function dispose(s) {
  s.signs?.clear();s.signs=null;
  s.partitions=null;
  s.g.level.jamHound=false;
  if(s.focusAudio)s.g.audio.setTension(0);
  s.focusAudio=false;
}
function signal(g,id) {
  const caption=({183:'가까이 있다',193:'추적을 시작했다',196:'청각 차단',199:'신호 복구',198:'사망 기록 회수'})[id]||catalog[id].name;
  g.hud.message('CH 04　 /　'+caption,2);
  g.audio.sfx.click();
}
export function activate(s,id,automatic=false) {
  const {a,g}=s;
  if(!a||!has(a,id))return false;
  const t=a.skills,d=catalog[id],{player:p,entity:e,level:l}=g;
  if(!d.levels.includes(a.level)||t.ready[id]>a.seconds||d.limit&&t.uses[id]>=d.limit)return false;
  if((!d.slot||id===199)!==automatic)return false;
  let change;
  switch(id) {
    case 181:if(p.exhausted)return false;break;
    case 182:if(p.focused)return false;break;
    case 183:if(!e.active||e.dist>8)return false;break;
    case 184:if(!e.active)return false;break;
    case 185:if(p.battery>=40)return false;p.flashlight.charge(40);break;
    case 186:if(!p.exhausted)return false;p.exhausted=false;p.stamina=.32;break;
    case 187:if(l.hitsCollider(p.pos.x,p.pos.z,.3))return false;t.anchor=position(p.pos);break;
    case 188:if(!e.active||t.path.length<2)return false;break;
    case 189:case 190:case 199:if(!relocate(s,id))return false;break;
    case 191:if(p.sanity>=.6)return false;p.sanity+=.35;break;
    case 192:case 196:if(!e.active)return false;break;
    case 193:if(!e.chasing||t.chased)return false;break;
    case 194:if(!lure(g))return false;break;
    case 195:if(p.flashOn||t.dark)return false;t.dark=.01;break;
    case 197:if(!g.goal.complete)return false;break;
    case 198:{
      const memory=t.memory;
      if(!memory||dist(l,p.pos,memory)>2.5||s.p.skills.memories.includes(memory.id))return false;
      p.sanity=Math.min(1,p.sanity+.4);
      change=profile=>{
        if(profile.skills.memories.includes(memory.id))return;
        profile.skills.memories.push(memory.id);profile.rd++;profile.rdOpen=true;
      };
      break;
    }
    case 200:if(!(s.secret>=0)&&!l.items.some(o=>o.type==='tape'&&!o.taken))return false;break;
    default:return false;
  }
  t.uses[id]=(t.uses[id]||0)+1;t.until[id]=a.seconds+d.duration;t.ready[id]=a.seconds+d.cooldown;
  if(d.warning)s.hook('forbidden',id);
  signal(g,id);
  s.signs?.show();s.apply();
  if(d.slot||d.limit)s.save(change);
  return true;
}
export function key(s,code){
  const {a,g}=s;
  if(a.original||!a.skills)return;
  const t=a.skills,index=t.keys.indexOf(code);
  if(index<0)return;
  const id=t.equipped.find(id=>catalog[id].slot===index+1);
  if(!id)return;
  if(id===199)return g.hud.message('치명타 때 자동 발동');
  if(!activate(s,id))g.hud.message('사용 불가　·　'+catalog[id].description);
}
export function tick(s,dt){
  const {a,g}=s,t=a.skills;
  if(a.original||!t?.equipped.length)return;
  const {entity:e,player:p,level:l}=g;
  if(has(a,186)&&p.exhausted)activate(s,186,true);
  if(has(a,193)&&e.chasing&&!t.chased)activate(s,193,true);
  t.chased=!!e.chasing;
  if(has(a,195)){
    if(p.flashOn)t.dark=0;
    else if(t.dark)t.dark=Math.min(9,t.dark+dt);
    else activate(s,195,true);
  }
  s.signs?.face();
  if(a.seconds<t.next)return;
  t.next=a.seconds+.4;
  if(has(a,183))activate(s,183,true);
  if(has(a,197)&&g.goal.complete&&!t.uses[197])activate(s,197,true);
  if(has(a,188)){
    if(e.active)t.path.push({...position(e.pos),at:a.seconds});
    while(t.path[0]?.at<a.seconds-4)t.path.shift();
  }
  if(has(a,189)||has(a,199)){
    if(!e.chasing&&safePosition(s,p.pos))t.safe.push({...position(p.pos),level:a.level,seed:a.seed,at:a.seconds});
    while(t.safe[0]?.at<a.seconds-12)t.safe.shift();
  }
  const shown=[187,188,200].filter(id=>on(a,id)).join('.');
  if(t.shown!==shown){t.shown=shown;s.signs?.show()}
}
export function effects(s,m){
  const {a,g}=s;
  if(!a?.skills||a.original)return;
  if(on(a,181)){m.sprint*=1.3;m.noise*=1.25}
  if(on(a,182))m.noise*=.25;
  if(synergy(a.skills.equipped)&&on(a,183))m.crouch*=1.2;
  if(on(a,184)){
    g.audio.setTension(0,.8);s.focusAudio=true;
  } else if(s.focusAudio){g.audio.setTension(0);s.focusAudio=false}
  if(on(a,192)){s.speed*=.45;m.perception=.45}
  if(has(a,195)&&a.skills.dark)m.exposure=(m.exposure??1)*(1+.55*a.skills.dark/9);
  g.level.jamHound=on(a,196);
}
export function status(s,lines){
  const {a,g}=s,t=a.skills;
  if(a.original||!t?.equipped.length)return;
  const {level:l,player:p,entity:e}=g;
  for (const id of t.equipped) {
    const d=catalog[id];
    if(!d.slot)continue;
    const when=Math.ceil(t.ready[id]-a.seconds);
    const label=id===199?'자동':t.keys[d.slot-1].slice(3);
    const left=d.limit-(t.uses[id]||0);
    lines.push(label+' '+d.name+' '+(on(a,id)?Math.ceil(t.until[id]-a.seconds)+'초 작동':left<=0?'소진':when>0?when+'초':left+'회'));
  }
  if(on(a,183))lines.push('근접 신호');
  if(on(a,193))lines.push('추적 중');
  if(on(a,184))lines.push('집중 '+direction(p,l,e.pos));
  if(on(a,187))lines.push('각인 '+direction(p,l,t.anchor)+' '+Math.round(dist(l,p.pos,t.anchor))+'m');
  if(has(a,190)&&partition(s))lines.push('관통 가능');
  if(on(a,197))lines.push('출구 '+direction(p,l,l.exit));
  if(has(a,198)&&!t.uses[198])lines.push(t.memory?'기억 '+direction(p,l,t.memory):'남은 기억 없음');
  if(on(a,200)&&s.secret>=0)lines.push('통로 '+direction(p,l,l.center(...l.xy(s.secret))));
}
export function rescue(s){return activate(s,199,true)}
export function settled(s,p,a,r){r.skills=a.skills?.equipped.slice()??[]}
