// NOCLIP 성장판 · 로스터 판정, 테이프 전용 감각과 과거의 흔적
import {direction} from '../../src/horror/director/index.js';
import {costume} from './costume.js';
import {roster} from './roster.js';

export function setup({p},a) {
  a.survivor=p.survivor;
  if(a.original)return;
  a.wardrobe=structuredClone(p.wardrobe);
  a.loadout=roster[a.survivor].name+'　/　'+(a.loadout||'기본');
}
function previous(s) {
  const {p,a,g:{level:l}}=s;
  const last=p.history.findLast(r=>r.level===a.level&&Array.isArray(r.pos));
  if(!last)return null;
  const [x,,z]=last.pos, old=l.grid.cellAt(x,z);
  const k=l.grid.nearestCell(old,i=>l.spawnDist[i]>=2&&!l.lockedCells?.has(i)&&
    !l.hitsCollider(l.grid.centerX(i),l.grid.centerZ(i),.4));
  return k>=0?{x:l.grid.centerX(k),z:l.grid.centerZ(k)}:null;
}
export function begin(s,resume) {
  const {g,a}=s;
  if(a.original)return;
  if(!a.survivor)setup(s,a);
  s.undress=costume(g,a);
  s.soundRange=null;
  if(!resume&&a.survivor===208)a.echoCrew=previous(s);
}
export function dispose(s){
  s.undress?.();s.undress=null;s.soundRange=null;
}
export function key(s,code) {
  const {a,g}=s;
  if(a.original||code!=='KeyJ'||a.survivor!==208||!a.echoCrew)return;
  const {player:p,level:l}=g,point=a.echoCrew;
  if(l.grid.distance(p.pos.x,p.pos.z,point.x,point.z)>2||!l.lineOfSight(p.pos.x,p.pos.z,point.x,point.z))
    return g.hud.message('흔적을 볼 수 있는 2m 안으로 접근하세요.',2);
  if(p.sanity>=1)return g.hud.message('정신이 맑다. 흔적을 남겨 둔다.',2);
  p.sanity=Math.min(1,p.sanity+.3);
  a.echoCrew=null;g.hud.message('사라진 촬영팀의 숨소리를 기억했다.',2);
  g.audio.sfx.click();s.save();
}
export function status(s,lines) {
  const {a,g,secret}=s;
  if(a.original)return;
  const {level:l,player:p,entity:e,recording:r}=g;
  const range=q=>l.grid.distance(p.pos.x,p.pos.z,q.x,q.z);
  const bearing=q=>direction(p,l,q)+' '+Math.round(range(q))+'m';
  if(a.survivor===204&&!l.wrap&&e.active&&e.chasing&&e.dist<=13)lines.push('추적　'+direction(p,l,e.pos));
  if(a.survivor===205&&(l.wrap||e.active)){
    const q=l.wrap?l.exit:e.pos,d=range(q);
    const delta=d-(s.soundRange??d);
    lines.push((l.wrap?'음원 ':'발소리 ')+bearing(q)+(delta<-.15?' 접근':delta>.15?' 이탈':' 유지'));
    s.soundRange=d;
  }
  if(a.survivor===207&&a.level===1){
    const next=l.items.find(it=>it.type==='note'&&!g.notes.has(it.text)&&range(it)<12);
    if(next)lines.push('쪽지 '+bearing(next));
  }
  if((a.survivor===207&&a.level===1||a.survivor===209)&&secret>=0)
    lines.push('폐쇄 구획 '+bearing(l.center(...l.xy(secret))));
  if(a.survivor===208&&a.echoCrew)lines.push('J　촬영 흔적 '+bearing(a.echoCrew));
  if(a.survivor===209){
    if(r.current?.at)lines.push('이상 신호 '+bearing(r.current.at));
    else if(r.ready-r.time<=4)lines.push('수신 대역 불안정');
  }
}
export function settled(s,p,a,r){
  r.survivor=a.survivor;
  if(a.jobs?.id==='personal'&&a.contractResult?.passed)r.endingClue=roster[a.survivor].clue;
}
