// NOCLIP 성장판 · 원본 승강기 엔딩과 나란히 열리는 독립 후일담
import {defaults,validate,paths,choose,finalTape,resolveEnding,threshold} from './rules.js';
import {elevator} from './elevator.js';
const btn=(id,text)=>'<button data-final="'+id+'">'+text+'</button>';
const last=s=>s.p.conclusions.find(row=>row.id===(s.replayCut??s.r?.id));
const canChoose=s=>finalTape(s.r)&&s.p.receipt===s.r.id&&!s.a;
const stats=d=>'오염 '+d.corruption+'　·　인간성 '+d.humanity+'　·　원본 '+d.channels+'/4　·　최종 의뢰 '+(d.finalContract?'완료':'미완료');
function choices(d){
  return '<p>'+stats(d)+'</p><div class="grid">'+
    '<button data-evolve="return"><strong>생존자로 돌아간다　/　'+paths[resolveEnding(d,'return')][0]+'</strong><br>녹화를 끝내고 승강기 밖으로 나간다.</button>'+
    '<button data-evolve="assimilate"><strong>백룸의 일부가 된다　/　'+paths[resolveEnding(d,'assimilate')][0]+'</strong><br>네 번째 마이크를 연결하고 남는다.</button></div>'+
    '<p>이 테이프의 선택은 한 번만 저장된다. 다시 녹화하면 다른 길을 고를 수 있다.</p>'+
    '<details><summary>결말 조건 확인</summary><p>귀환을 택해 인간성 60 이상과 오염 40 이하를 지키면 해방된다. 인간성 80 이상, 오염 20 이하에서 네 원본과 최종 의뢰를 복구하면 숨은 기록이 열린다.</p>'+
    '<p>남기로 선택하면 오염 60 이상 또는 인간성 40 미만일 때 완전히 동화된다. 그 외에는 사람의 흔적으로 남는다.</p></details>';
}
function view(s,page) {
  if(page!=='finale')return;
  const cut=last(s);
  if(!cut&&!canChoose(s))return '<h2>승강기 기록이 없습니다.</h2>'+btn('lab','준비실');
  const story=cut&&paths[cut.path], title=story?story[0]+'　/　'+story[1]:'마지막 선택　/　314호';
  return '<h2>'+title+'</h2><div style="margin-bottom:15px;position:relative;overflow:hidden;background:#090c0c">'+
    '<canvas aria-label="승강기 건너편 314호의 빈 의자와 네 번째 마이크" data-lift style="display:block;position:static;width:100%;height:clamp(210px,39vh,420px)"></canvas>'+
    '<div style="pointer-events:none;position:absolute;inset:0;box-shadow:inset 0 0 77px #030608;background:repeating-linear-gradient(transparent 0 3px,#05050525 3px 4px);font:bold 17px/1.4 Consolas,monospace;text-shadow:1px 1px 2px #000">'+
    '<span style="position:absolute;left:4%;top:7%">▶ PLAY　/　CH 04</span><span style="position:absolute;right:4%;bottom:7%">1996.10.15　03:15</span></div></div>'+
    (cut?'<p>'+stats(cut)+'</p><p>'+story[2]+'</p><p data-postscript aria-live="polite">'+
      story[3]+(cut.darkRecord?'<br>침식 구획의 테이프도 마지막까지 돌아갔다. 표지 안쪽에 내 지문이 남아 있다.':'')+
      '</p>'+btn('skip','연출 건너뛰기')+' '+btn('lab','녹화 준비실로 돌아가기'):choices(s.r.threshold??threshold(s.p)));
}
function cleanup(s) {
  s.elevator?.stop();s.elevator=null;
}
function bind(s,page,root) {
  cleanup(s);
  if(page!=='finale'){s.replayCut=null;return;}
  const canvas=root.querySelector('[data-lift]');
  if(!canvas)return;
  const cut=last(s),end=root.querySelector('[data-postscript]'), skip=root.querySelector('[data-final="skip"]');
  root.querySelector('nav').hidden=true;
  Object.assign(root.querySelector('article').style,{gridColumn:'1 / -1',paddingTop:'14px'});
  if(end)end.hidden=true;
  const finish=()=>{
    if(!end)return;
    end.hidden=false;
    skip.dataset.final='replay';skip.textContent='다시 보기';
  };
  s.elevator=elevator(canvas,cut,s.g.settings,stage=>{
    if(stage===1)s.g.audio?.sfx.unlock();
    if(stage===2)finish();
  });
  root.querySelector('article button:enabled')?.focus({preventScroll:true});
}
async function click(s,el) {
  const {evolve,final,previousCut}=el.dataset;
  if(previousCut!=null) {
    const row=s.p.conclusions[Number(previousCut)];
    if(row){s.replayCut=row.id;s.ui.open('finale');}
    return true;
  }
  if(evolve&&s.ui.page==='finale'&&canChoose(s)){
    const id=s.r.id;
    for(const target of s.ui.root.querySelectorAll('[data-evolve]'))target.disabled=true;
    await s.v.tx('evolution:'+id,p=>choose(p,id,evolve));
    if(s.r?.id===id&&s.ui.page==='finale'){
      s.g.audio?.sfx.tapeInsert();
      s.ui.open('finale');
    }
    return true;
  }
  if(!final)return;
  if(final==='skip')s.elevator?.skip();
  if(final==='replay')s.ui.open('finale');
  if(final==='lab') {
    const id=s.r?.id;
    if(id)await s.v.tx('leaveFinal:'+id,p=>{if(p.receipt===id)p.receipt=null;});
    s.replayCut=null;s.r=null;
    s.ui.open('home','테이프 보관 완료　·　새 녹화로 다른 결말을 선택할 수 있습니다.');
  }
  return true;
}
export const finale={
  defaults,validate,bind,view,click,
  closed(s){cleanup(s);s.replayCut=null;},
  settled(s,p,a,r){if(finalTape(r))r.threshold=threshold(p);},
  footer(s,page,foot){
    if(page==='report'&&canChoose(s))
      foot.unshift('<button data-tabid="finale" class="primary">'+(last(s)?'후일담 재생':'마지막 선택')+' ▶</button>');
  },
  extra(s,page,rows){
    if(page!=='history'||!s.p.conclusions.length)return;
    const seen=new Map();
    s.p.conclusions.forEach((r,i)=>seen.set(r.path,i));
    rows.unshift('<h3>승강기 이후　/　'+seen.size+'편</h3>'+[...seen].map(([key,i])=>
      '<button data-previous-cut="'+i+'">▶ '+paths[key][0]+'</button>').join(' '));
  }
};
