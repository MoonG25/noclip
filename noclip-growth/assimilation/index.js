// 제4채널 · 동화는 명시적인 선택에만 적용하고 재시도에는 다시 청구하지 않는다.
import * as runtime from './runtime.js';

export const aspects={
  hound:['하운드의 청각','벽 너머 28m 안의 움직임과 거리를 듣는다. 12초마다 가짜 발소리가 섞인다. 실제 신호에는 맥동이 따라온다. 풀룸에서는 잠든다.'],
  doll:['인형의 관절','I로 전방 최대 2.4m 도약. 14초마다 한 번. 도착할 때 16m까지 관절음이 울린다. 먼저 웅크리면 7m로 줄어든다.'],
  molt:['스마일러의 시야','어두운 곳에서 노출 +68%. 밝은 곳에 들어오면 1.3초간 초점과 지점 기억을 잃는다. 섬광 감소 또는 멀미 완화 시 흐림을 생략한다.'],
};
export const defaults=()=>({aspect:null,aspectRevision:0});
const isAspect=x=>x===null||Object.hasOwn(aspects,x);
export function validate(p){
  p.aspect??=null;p.aspectRevision??=0;
  if(!isAspect(p.aspect)||!Number.isSafeInteger(p.aspectRevision)||p.aspectRevision<0||!isAspect(p.active?.aspect??null))
    throw Error('동화 기록 손상');
  if(!p.corruption)p.aspect=null;
}
export function adopt(s,p,id,revision){
  if(p.active||p.aspectRevision!==revision||!isAspect(id)||p.aspect===id)throw Error('이미 변경된 동화 상태');
  if(id){
    if(p.risk?.original)throw Error('원본 테이프에서는 동화할 수 없습니다.');
    s.hook('taint',p,15);
  }
  p.aspect=id;p.aspectRevision++;
}
async function click(s,el){
  const key=el.dataset.aspect;
  if(!key)return;
  const id=key==='off'?null:key,rev=s.p.aspectRevision;
  if(id&&!confirm(aspects[id][0]+'\n'+aspects[id][1]+'\n기존 동화를 교체하고 오염도 +15를 받아들입니까?'))return true;
  el.disabled=true;
  await s.v.tx('aspect:'+rev+':'+key,p=>adopt(s,p,id,rev));
  s.g.audio?.sfx.click();
  s.ui.open('pact',id?'동화됨 · 오염도 '+s.p.corruption:'동화를 해제했습니다.');
  return true;
}
function extra(s,page,rows){
  const p=s.p;
  if(page==='home'&&p.aspect&&!p.risk.original)rows.push('<p>동화　·　'+aspects[p.aspect][0]+'</p>');
  if(page!=='pact'&&page!=='skills')return;
  if(page==='pact'){
    rows.push('<h3>동화　/　한 번에 한 가지</h3>'+
      '<p>수락과 교체마다 오염도 +15. 재시도와 해제는 무료입니다. 해제해도 오염은 남습니다. 완전히 정화하면 동화도 해제됩니다.</p>'+
      (p.risk.original?'<output>원본 테이프 모드를 끄면 동화를 사용할 수 있습니다.</output>':'')+
      '<div class="grid">'+Object.entries(aspects).map(([key,[name,hint]])=>'<button data-aspect="'+key+'" '+
        (p.risk.original||p.aspect===key?'disabled':'')+'><b>'+name+'</b><br>'+hint+'<br><strong>'+(p.aspect===key?'동화 중':'수락 · 오염 +15')+'</strong></button>').join('')+
      '</div>'+(p.aspect?'<button data-aspect="off">동화 해제</button>':''));
  }
  rows.push('<details><summary>금지 능력의 대가　/　발동할 때마다 오염 +10</summary>'+
    '<p>되감기 · 이전 자리에 8초간 잔상이 남는다. 2초 후 13m 안에 들리는 발소리가 난다.</p>'+
    '<p>노클립 · 천장이 12초간 내려온다. 반경 3m를 벗어나기 전에는 소음 +45%.</p>'+
    '<p>두 번째 기회 · 3초 뒤 웅크려 있지 않으면 28m까지 추적 단서가 퍼진다.</p>'+
    '<p>금지된 프레임 · 12초간 지점 기억이 지워진다. V로 목표를 확인한다. 원본 기록은 남는다.</p>'+
    '<p>같은 잔류 신호는 한 개만 유지하며 테이프가 끝나면 사라진다.</p></details>');
}
export const assimilation={...runtime,defaults,validate,extra,click};
