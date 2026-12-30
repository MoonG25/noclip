// 제4채널 · 출발 단말기와 위험 조건을 공유하는 확장 모듈.
import {levels,conditions,defaults,validate,setup,preview,base,effects,beforeSettle,settled} from './rules.js';
import {begin,dispose,tick,status} from './field.js';
export {preview,levels,conditions} from './rules.js';
const multiplier=n=>'×'+(n/100).toFixed(2);
function summary(s,index,chain){
  const {risk,blocked,flags,difficulty,original}=preview(s.p,index,chain);
  return '<p>0'+index+'　·　'+(original?'원본':difficulty)+'　'+multiplier(risk)+'　'+flags.map(key=>conditions[key][0]).join(' / ')+'</p>'+
    (blocked.length?'<output>이 구성에서 제외　'+blocked.map(k=>conditions[k][0]).join(' · ')+'</output>':'');
}
const control=(key,selected,text,disabled=false)=>
  '<button data-risk="'+key+'" aria-pressed="'+selected+'" '+(disabled?'disabled':'')+'>'+text+'</button>';
function view(s,page){
  if(page!=='risk')return;
  const t=s.p.risk;
  return '<h2>재생 조건　/　위험 한도 ×5.00</h2>'+summary(s,s.index)+
    control('original',t.original,t.original?'원본 재생 중　/　성장 복귀':'원본 테이프 모드')+
    '<p>원본은 기본 능력과 장비, 정상 위험도 ×1.00으로 녹화합니다. 저장된 성장은 유지되고 원본 모드를 끄면 복원됩니다.</p>'+
    '<div class="grid">'+Object.entries(levels).map(([k,[value,speed,battery,drain]])=>
      control(k,!t.original&&t.difficulty===k,k+'　'+multiplier(value)+'<br>위협 속도 '+multiplier(speed)+'<br>전력 지속 '+multiplier(battery)+' · 정신 소모 '+multiplier(drain),t.original)).join('')+'</div>'+
    '<h3>추가 조건</h3><p>원하는 조건을 더합니다. 풀룸에는 적과 사망이 없고 사라진 문과 강화 개체, 두 번째 그림자 조건은 적용되지 않습니다.</p>'+
    '<div class="grid">'+Object.entries(conditions).map(([k,[name,value,hint]])=>
      control(k,t.flags.includes(k),name+'　+'+(value/100).toFixed(2)+'<br>'+hint,t.original)).join('')+'</div>'+
    '<p>끝없는 하강은 층마다 배율이 0.10씩 최대 0.80까지 더해집니다. 세 번째부터 촬영·방·쪽지 과제를 돌아가며 받습니다.</p>';
}
async function click(s,el){
  const key=el.dataset.risk;
  if(!key)return;
  const revision=s.p.risk.revision;
  el.disabled=true;
  await s.v.tx('risk:'+revision+':'+key,p=>{
    const t=p.risk;
    if(p.active||t.revision!==revision)throw Error('기록 상태가 변경되었습니다');
    if(key==='original')t.original=!t.original;
    else if(Object.hasOwn(levels,key))t.difficulty=key;
    else if(Object.hasOwn(conditions,key))t.flags=t.flags.includes(key)?t.flags.filter(k=>k!==key):[...t.flags,key];
    else throw Error('알 수 없는 위험 조건');
    t.revision++;
  });
  s.g.audio?.sfx.uiSelect();s.ui.open('risk');
  return true;
}
export const risk={
  defaults,validate,setup,base,effects,beforeSettle,settled,begin,dispose,tick,status,view,click,
  tabs(s,tabs){tabs.risk='위험 조건'},
  extra(s,page,rows){
    if(page==='home'&&!s.p.active)rows.push(summary(s,s.index));
    if(page==='report'&&s.r){
      if(s.r.lost)rows.push('<output>하드코어 · 미사용 휴대품 한 개 분실</output>');
      if(s.r.trialPaid)rows.push('<p>하강 과제 완료 · 80 CR</p>');
    }
    if(s.r?.outcome==='escape'&&['home','report','risk'].includes(page)){
      if(s.r.level<3||s.r.expedition?.mode==='endless')rows.push('<strong>다음 테이프</strong>'+summary(s,(s.r.level+1)%4,s.r));
    }
  }
};
