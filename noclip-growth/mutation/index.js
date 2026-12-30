// NOCLIP 성장판 · 오염에 따른 손·호흡과 314호 반대편의 녹음실
import {direction} from '../../src/horror/director/index.js';
import {buildAnnex} from './annex.js';
import {deform} from './body.js';

export const phase=a=>a?.original?0:Math.min(3,Math.floor((a?.corruption??0)/25));
function dispose(s){
  s.annex?.dispose();s.mutantHand?.dispose();
  s.annex=s.mutantHand=null;s.mutationStage=-1;
}
function update(s){
  const step=phase(s.a);
  if(s.mutationStage!==step) {
    dispose(s);
    s.mutationStage=step;
    if(step)s.mutantHand=deform(s.g,step);
    if(step>=2)s.annex=buildAnnex(s.g.level);
  }
  s.mutantHand?.update(s.a.seconds);
}
export function within(s) {
  const {annex:q,g:{player:{pos},level:l}}=s;
  return !!q&&phase(s.a)>=2&&l.grid.cellAt(pos.x,pos.z)===q.cell&&
    l.grid.distance(pos.x,pos.z,q.record.x,q.record.z)<1.75&&
    l.lineOfSight(pos.x,pos.z,q.record.x,q.record.z);
}
function key(s,code){
  if(code!=='KeyK'||!within(s))return;
  const {a,g}=s;
  g.hud.message('314-B　/　세 사람을 보낸 네 번째 목소리. “빈 의자에 마이크를 두고 나를 기억해 줘.”',6);
  g.audio.sfx.click();
  if(!a.darkRecord){
    s.hook('secretRecord',a);a.darkRecord=true;s.save();
  }
}
function status(s,lines) {
  const {annex:q,g:{player:p,level:l}}=s;
  if(!q)return;
  if(within(s))return lines.push('K　314-B 녹음 '+(s.a.darkRecord?'다시 읽기':'회수'));
  if(s.a.darkRecord)return;
  const k=l.grid.cellAt(p.pos.x,p.pos.z);
  if(k!==q.from) {
    q.from=k;
    const next=l.grid.findPath(k,q.cell,null,[]).pop();
    q.turn=next==null?q.record:{x:l.grid.centerX(next),z:l.grid.centerZ(next)};
  }
  lines.push('314-B　'+direction(p,l,q.turn)+'　'+Math.round(l.grid.distance(p.pos.x,p.pos.z,q.x,q.z))+'m');
}
export const mutation={
  begin:update,tick:update,dispose,key,status,
  effects({a},m){
    const step=phase(a);
    if(step){m.voice=(m.voice??1)*(1+.074*step);m.breath=(m.breath??1)*(1+.13*step)}
  },
};
