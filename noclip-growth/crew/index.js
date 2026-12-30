// NOCLIP 성장판 · 생존자 단말기
import {roster,ids,unlocked,select,wear,skins,defaults,validate,effects,camera} from './roster.js';
import * as runtime from './runtime.js';
import {personalGoal} from '../contracts/rules.js';
export {roster,select,skins,defaults,unlocked} from './roster.js';

function wardrobe(p){
  const w=p.wardrobe;
  const options=skins(p).filter(o=>o.slot!=='uniform'||o.id==='uniform'+p.survivor);
  return '<h3>장비 외형　/　'+roster[p.survivor].name+'</h3>'+
    '<p>같은 외형을 다시 선택하면 기본 1996년 장비로 돌아갑니다. 필터는 색조에만 영향을 줍니다.</p>'+
    '<div class="grid">'+options.map(o=>{
      const active=o.slot==='uniform'?w.uniform.includes(p.survivor):w[o.slot]===o.id;
      return '<button data-look="'+o.id+'" aria-pressed="'+active+'" '+(o.owned?'':'disabled')+'>'+
        (active?'✓ ':'')+o.name+(o.owned?'':'<br>'+o.condition)+'</button>';
    }).join('')+'</div>';
}
function view({p},page){
  if(page!=='crew')return;
  const panels=ids.map(id=>{
    const c=roster[id],done=p.jobs.personal.includes(id),chosen=p.survivor===id;
    const accent='#'+c.color.toString(16).padStart(6,'0');
    return '<section style="padding:14px;background:#06130fa1;border-top:4px solid '+accent+'">'+
      '<small>NO. '+id+'　/　'+(c.xp?c.xp+' XP':'최초 합류')+'</small>'+
      '<h3>'+c.name+'</h3><p>'+c.story+'</p><p>'+c.help+'</p><p>적성　'+c.fit+'</p>'+
      '<p>개인 의뢰　'+personalGoal(id)+'</p>'+
      (done?'<p>복구 단서　'+c.clue+'</p>':'')+
      '<button data-crew="'+id+'" aria-pressed="'+chosen+'" '+(!unlocked(p,id)||chosen?'disabled':'')+'>'+
      (chosen?'✓ 출발 대기':unlocked(p,id)?'선택':'해금 전')+'</button></section>';
  });
  return '<h2>생존자 명부　/　'+roster[p.survivor].name+'</h2>'+
    '<p>누적 경험치로 합류합니다. 계약 게시판에서 개인 의뢰를 수락하고 생환하면 근무복과 결말 단서를 얻습니다.</p>'+
    '<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(280px,100%),1fr))">'+panels.join('')+'</div>'+
    wardrobe(p);
}
async function click(s,el){
  const {crew,look}=el.dataset;
  if(!crew&&!look)return false;
  el.disabled=true;
  const rev=s.p.wardrobe.rev;
  await s.v.tx('crew:'+rev,p=>{
    if(p.wardrobe.rev!==rev)throw Error('생존자 정보가 갱신되었습니다.');
    if(crew)select(p,Number(crew));
    else wear(p,look);
  });
  s.g.audio?.sfx.uiSelect();
  s.ui.open('crew',crew?roster[s.p.survivor].name+' 합류':'외형 교체 완료');
  return true;
}
export const crew={
  defaults,validate,...runtime,effects,camera,view,click,
  tabs(s,out){out.crew='생존자 명부'},
  extra(s,page,rows) {
    if(page==='home'&&!s.p.active)rows.push('<p>생존자　'+roster[s.p.survivor].name+'　·　'+roster[s.p.survivor].help+'</p>');
    if(page==='report'&&s.r?.endingClue&&roster[s.r.survivor])rows.push('<h3>회수된 목소리</h3><p>'+roster[s.r.survivor].clue+'</p>');
  },
};
