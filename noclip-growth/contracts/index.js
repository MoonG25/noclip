// NOCLIP 성장판 · 의뢰 게시판, 조사 도구와 수집 원장 연결
import {available, periods, dailyText, defaults, validate, start, credit} from './rules.js';
export {available, personalGoal} from './rules.js';

function remaining(end,now){
  const seconds=Math.ceil((end-now)/1000);
  return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60]
    .map(n=>String(n).padStart(2,'0')).join(':');
}
function cycle(p,now=Date.now()){
  const {day,week,nextDay,nextWeek}=periods(now),j=p.jobs;
  const daily=j.days.includes(day)?'지급 완료':'+70 CR';
  const n=j.weeks[week]??0;
  return '<div>매일 00:00 UTC　/　'+remaining(nextDay,now)+'　·　'+dailyText(day)+'　<strong>'+daily+'</strong></div>'+
    '<div>월요일 00:00 UTC　/　'+remaining(nextWeek,now)+'　·　생환 시 쪽지 최대 3장씩　'+n+'/9　<strong>'+(n>=9?'지급 완료':'+240 CR')+'</strong></div>';
}
function board(s){
  const {p,index}=s,options=available(p,index);
  const selected=p.jobs.selected;
  const cards=options.map(job=>{
    const chosen=selected===job.id;
    return '<button data-job="'+job.id+'" aria-pressed="'+chosen+'">'+
      '<span>'+(chosen?'✓ 수락 중　/　취소':'수락')+'　+'+job.cr+' CR</span><br>'+
      '<span style="font-weight:bold;font-size:1.12em;line-height:2.1">'+job.name+'</span><br>'+job.text+'</button>';
  });
  let hint='';
  if(selected&&!options.some(job=>job.id===selected))
    hint='<output>선택한 의뢰가 이 구성에서는 중지됩니다. <button data-job="">선택 해제</button></output>';
  if(s.r?.jobs?.relay)
    hint+='<output>교대조 1/2　·　다음 테이프를 누르면 교대조가 다른 의뢰에 우선합니다.</output>';
  if(p.jobs.secret&&!p.finalContract)
    hint+='<p>승강기 좌표 03:14　/　원본 '+p.archive.length+'/4　·　네 채널을 모아 03에서 최종 의뢰를 확인하세요.</p>';
  if(p.finalContract)hint+='<output>승강기 신호 수신 완료　·　네 번째 마이크는 빈 의자 아래에 있었다.</output>';
  return '<h2>계약 게시판　/　TAPE 0'+index+'</h2>'+
    '<section data-periods>'+cycle(p)+'</section>'+
    '<p>일일·주간은 출발일 기준으로 자동 정산됩니다. 아래 의뢰 한 건과 함께 수행할 수 있습니다.</p>'+
    '<p>조건을 지키고 탈출하세요. 사망·포기·조건 미달 시 의뢰 보상은 없습니다. 연속 의뢰는 새 녹화나 재도전 시 처음부터, 중단 복구 시 이어서 진행합니다.</p>'+
    hint+'<div class="grid">'+cards.join('')+'</div>';
}
function clearCycle(s){clearInterval(s.jobTimer);s.jobTimer=null}
function bind(s,page,root){
  clearCycle(s);
  if(page!=='contracts')return;
  const holder=root.querySelector('[data-periods]');
  if(holder)s.jobTimer=setInterval(()=>{holder.innerHTML=cycle(s.p)},1000);
}
async function click(s,el){
  if(el.dataset.job===undefined)return false;
  const id=el.dataset.job||null, revision=s.p.jobs.revision;
  el.disabled=true;
  await s.v.tx('contract:'+revision+':'+id,p=>{
    if(p.active||p.jobs.revision!==revision)throw Error('이미 변경된 의뢰입니다.');
    if(id&&!available(p,s.index).some(job=>job.id===id))throw Error('현재 테이프에서 수락할 수 없습니다.');
    p.jobs.selected=id===p.jobs.selected?null:id;
    p.jobs.revision++;
  });
  s.g.audio?.sfx.uiSelect();
  s.ui.open('contracts',s.p.jobs.selected?'조건 저장됨 · 출발할 때 확정합니다.':'수락 취소');
  return true;
}
function begin({a,g,secret,p},resume){
  if(!a.jobs)start(p,a);
  if(resume||!a.jobs.id)return;
  const l=g.level;
  const choices=available(p,a.level,{
    survivor:a.jobs.survivor,roomCount:a.roomCount,noteCount:a.noteCount,
    hasTape:l.items.some(item=>item.type==='tape'),hasSecret:secret>=0,
    hasWater:!!l.isWaterAt,torch:a.gear?.torch,
  });
  const valid=a.jobs.relay?a.noteCount>0:choices.some(job=>job.id===a.jobs.id);
  if(!valid){
    a.jobs.id=null;
    g.hud.message('이 구조에서는 의뢰가 일시 중지됩니다.',4);
  }
}
export const contracts={
  defaults,validate,bind,click,closed:clearCycle,
  tabs(s,tabs){tabs.contracts='계약 게시판'},
  view(s,page){if(page==='contracts')return board(s)},
  extra(s,page,rows){
    if(page==='home'&&!s.p.active&&s.p.jobs.selected){
      const job=available(s.p,s.index).find(j=>j.id===s.p.jobs.selected);
      rows.unshift(job?'<p>계약　'+job.name+'　+'+job.cr+' CR　·　'+job.text+' 탈출 필수</p>':'<p>현재 구성에서는 수락한 의뢰가 중지됩니다.</p>');
    }
    if(page==='report'&&s.r?.jobs?.rows.length){
      const text=s.r.jobs.rows.map(row=>String(row).replace(/[<>&]/g,'')).join('<br>');
      rows.push('<h3>수사비　/　정액 보상에 포함</h3><p>'+text+'</p>');
    }
  },
  setup({p},a,chain){start(p,a,chain)},
  begin,
  take({a},it){
    if(it.type==='tape')a.jobs.tape=true;
    if(it.type==='note'&&a.events.some(e=>e.type==='photo'&&e.data?.subject==='note'))a.jobs.noteAfterPhoto=true;
  },
  photographed({a},data){
    if(data.subject==='breaker'&&a.have<3)a.jobs.breakerPhoto=true;
  },
  beforeSettle(s,p,a,outcome){credit(p,a,outcome)},
  settled(s,p,a,r){r.jobs=a.contractResult},
};
