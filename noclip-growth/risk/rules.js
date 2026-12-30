// 제4채널 · 위험도는 출발 전 한 번만 확정한다. 배율은 정수 백분율.
import {effects as original} from '../economy/index.js';
export const levels={
  // payout, primary movement/time, battery duration, sanity drain
  EXPLORER:[80,.78,1.3,.72], SURVIVOR:[100,1,1,1], DREAD:[150,1.06,.91,1.12],
  NIGHTMARE:[200,1.11,.82,1.25], HELL:[300,1.17,.73,1.42], NOCLIP:[400,1.22,.65,1.55],
};
export const conditions={
  hardcore:['하드코어',25,'전력 50%로 출발. 사망 시 남은 휴대품 중 첫 한 개 분실.'],
  corrupt:['오염된 테이프',25,'안개가 좁아진다. 흰 표식 구역은 질주하면 정신력이 소모된다. 영구 오염은 없다.'],
  elite:['강화 개체',20,'턱 소리가 경고다. 2초 안에 웅크리지 않으면 잠깐 가속한다.'],
  dual:['두 번째 그림자',25,'흰 가면은 따로 추적한다. 가까우면 웅크려 숨는다. 본체가 오면 물러난다.'],
  dark:['완전한 어둠',30,'천장등 소등. V 소리 탐색과 다음 모퉁이 자막을 따라간다. 차단기로 정상등을 되살릴 수 있다.'],
  sealed:['없어진 문',15,'필수 목표 세 개를 모두 해결하면 비상구가 생긴다.'],
};
const locked=['elite','dual','sealed'];
export const defaults=()=>({risk:{difficulty:'SURVIVOR',flags:[],original:false,revision:0}});
function valid(t){
  return t&&Object.hasOwn(levels,t.difficulty)&&typeof t.original==='boolean'&&Array.isArray(t.flags)&&
    t.flags.every(f=>Object.hasOwn(conditions,f))&&new Set(t.flags).size===t.flags.length;
}
export function validate(p){
  p.risk??=defaults().risk;
  const a=p.active;
  if(!valid(p.risk)||!Number.isSafeInteger(p.risk.revision)||p.risk.revision<0||
      (a?.difficulty&&(!valid(a)||a.level===2&&a.flags.some(f=>locked.includes(f))||a.original&&a.flags.length)))
    throw Error('위험 조건 손상');
}
export function preview(p,index,chain){
  const t=p.risk;
  const difficulty=t.original?'SURVIVOR':t.difficulty;
  const allowed=f=>!t.original&&!(index===2&&locked.includes(f));
  const flags=t.flags.filter(allowed),blocked=t.flags.filter(f=>!allowed(f));
  const count=chain?.outcome==='escape'&&chain.expedition?.mode==='endless'&&!t.original?chain.expedition.depth:0;
  const extra=Math.min(count,8)*10;
  const base=Math.min(500,levels[difficulty][0]+flags.reduce((n,f)=>n+conditions[f][1],0));
  return {difficulty,flags,blocked,original:t.original,risk:Math.min(500,base+extra),base};
}
export function setup(s,a,chain) {
  const {difficulty,flags,original,base}=preview(s.p,a.level,chain);
  // Expedition adds its depth supplement after this hook, then freezes the final amount.
  Object.assign(a,{difficulty,flags,original,risk:base,elite:flags.includes('elite'),
    rare:a.level!==2&&!original&&Math.abs(a.seed|0)%7===0,nextWarning:16});
}
export const enabled=(a,key)=>!a.original&&a.flags?.includes(key);
export function base(s,m){
  if(s.a.original)Object.assign(m,original({upgrades:{}}));
}
export function effects(s,m){
  const a=s.a;
  if(a.original||!a.difficulty)return;
  const [,speed,battery,drain]=levels[a.difficulty];
  m.battery*=battery;m.drain*=drain;
  if(a.level!==2){
    s.speed*=speed;
    if(a.boostUntil>a.seconds)s.speed*=1.19;
  }
  if(a.trial===1)m.battery*=.9;
  if(a.trial===2)m.noise*=1.12;
  if(a.trial===3)m.drain*=1.1;
}
export const phases=['','추가 전력 소모 · 유효 사진 한 장','이동 소음 증가 · 방 두 곳','정신 소모 증가 · 쪽지 한 장'];
export function trial(a){
  if(a.original||a.expedition?.mode!=='endless'||a.expedition.depth<3)return 0;
  const phase=(a.expedition.depth-3)%3+1;
  return phase===2&&a.roomCount<2||phase===3&&!a.noteCount?1:phase;
}
export function beforeSettle(s,p,a,outcome){
  if(a.original||outcome!=='escape'||!a.trial||a.trialPaid)return;
  const targets=['','photo','room','note'];
  if(a.events.filter(e=>e.type===targets[a.trial]).length>=(a.trial===2?2:1)){
    a.fixedCR=(a.fixedCR||0)+80;a.trialPaid=true;
  }
}
export function settled(s,p,a,r){
  Object.assign(r,{difficulty:a.difficulty??'SURVIVOR',flags:a.flags??[],original:!!a.original,
    elite:!!a.elite,variantSignal:a.variantSignal??null,trialPaid:!!a.trialPaid});
  if(r.outcome==='death'&&enabled(a,'hardcore')){
    const lost=a.gear?.pack.find(k=>k&&p.stock[k]>0);
    if(lost){p.stock[lost]--;r.lost=lost}
  }
}
