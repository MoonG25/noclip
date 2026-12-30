// NOCLIP 성장판 · 의뢰는 출발 시 확정하고 정산과 같은 거래에서만 지급한다.
const dayMs = 86400000;
export function periods(now = Date.now()) {
  const day = Math.floor(now/dayMs);
  const week = day - (day+3)%7;
  return {day, week, nextDay:(day+1)*dayMs, nextWeek:(week+7)*dayMs};
}
const count = (a,type) => a.events.filter(e=>e.type===type).length;
const shot = (a,subject,predicate=()=>true) => a.events.some(e=>e.type==='photo'&&
  e.data?.visible&&e.data.subject===subject&&predicate(e.data,e.key));
const any = () => true;
const personal = {
  201:['마지막 컷','서로 다른 프레임 2건을 남긴다.',a=>count(a,'photo')>=2,c=>c.canPhoto],
  202:['육상부의 기록','질주를 사용하고 7분 안에 돌아온다.',a=>a.sprinted&&a.seconds<=420,c=>c.canSprint],
  203:['감전 일지','03에서 차단기 3개를 올리고 전지 50% 이상을 남긴다.',
    a=>a.have===3&&a.snap.battery>=50,c=>c.level===3&&c.hasCharge],
  204:['야간 순찰','다른 방 세 곳과 쪽지 한 장을 조사한다.',
    a=>count(a,'room')>=3&&count(a,'note')>0,c=>c.roomCount>=3&&c.noteCount>0],
  205:['녹음실의 잔향','02에서 음악의 근원 12m 안에서 V로 음원을 추적한다.',
    a=>a.events.some(e=>e.type==='observe'&&e.key==='음원 추적'),c=>c.level===2],
  206:['수색 종료','00에서 하운드 추격을 한 번 따돌린다.',
    a=>count(a,'escapeChase')>0,c=>c.level===0&&c.enemy],
  207:['잃어버린 출석부','01에서 쪽지 2장과 열쇠 3개를 회수한다.',
    a=>count(a,'note')>=2&&a.have===3,c=>c.level===1&&c.noteCount>=2],
  208:['남겨진 팀원','검은 원본 테이프를 집고 쪽지를 읽는다. 기존 채널도 인정한다.',
    a=>a.jobs.tape&&count(a,'note')>0,c=>c.hasTape&&c.noteCount>0],
  209:['내 이름이 없다','폐쇄 구획을 찾아 비밀 공간의 위치를 남긴다.',
    a=>count(a,'secret')>0,c=>c.hasSecret],
  210:['되찾은 목소리','손전등 없이 쪽지 두 장을 읽고 돌아온다.',
    a=>!a.flashes&&count(a,'note')>=2,c=>!c.forcedLight&&c.noteCount>=2],
};
export const personalGoal = id => personal[id]?.[1] || '';
const targets = ['하운드','도자기 인형',null,'허물'];
const kind = ['hound','doll',null,'molt'];
function catalogue(level,id) {
  const [name,text,pass,allowed] = personal[id];
  return {
    quiet:['소리 없는 발','한 번도 달리지 않는다.',300,a=>!a.sprinted,any],
    dark:['등화관제','손전등을 한 번도 켜지 않는다.',500,a=>!a.flashes,c=>!c.forcedLight],
    hound:['현상금　/　이빨','5m 이내에서 하운드를 촬영한다.',400,
      a=>shot(a,'hound',d=>d.distance<=5),c=>level===0&&c.canPhoto&&c.enemy],
    complete:['완전 조사','목표 3개와 쪽지 전부를 회수한다.',600,
      a=>a.have===3&&a.noteCount>0&&count(a,'note')===a.noteCount,c=>level!==2&&c.noteCount>0&&c.noteCount<=8],
    survey:['탐사　/　벽보','쪽지를 먼저 촬영한 뒤 한 장 이상 읽는다.',230,
      a=>a.jobs.noteAfterPhoto,c=>c.noteCount>0&&c.canPhoto],
    eco:['장비 실증','저전력형을 켜고 전지 80% 이상을 남긴다.',210,
      a=>a.gear?.torch==='eco'&&a.flashes&&a.snap.battery>=80,c=>c.torch==='eco'&&c.hasCharge],
    research:['행동 연구','추격 중인 '+targets[level]+'의 움직임을 촬영한다.',440,
      a=>shot(a,kind[level],(_,key)=>key.endsWith(':chase')),c=>c.enemy&&c.canPhoto],
    sound:['수중 조사','수면을 촬영하고 출구 12m 안에서 V로 음원을 확인한다.',270,
      a=>shot(a,'반사광')&&a.events.some(e=>e.type==='observe'&&e.key==='음원 추적'),
      c=>level===2&&c.canPhoto&&c.hasWater],
    personal:['개인　/　'+name,text,350,pass,c=>allowed(c)&&!c.done],
    relay:['연속　/　교대조','연속 두 테이프에서 각각 쪽지 한 장을 읽는다. 다음 테이프로만 이어진다.',700,
      a=>count(a,'note')>0,c=>level<3&&c.noteCount>0&&c.chain],
    secret:['기밀　/　네 번째 마이크','카메라로 프레임을 남기고 쪽지 두 장을 읽는다. 승강기 좌표를 복구한다.',380,
      a=>count(a,'photo')>0&&count(a,'note')>=2,c=>c.channels>0&&!c.secret&&c.noteCount>=2&&c.canPhoto],
    final:['최종　/　빈 의자의 주인','03에서 차단기를 올리기 전 한 대를 촬영하고 차단기 3개를 복구한다. 승강기의 마지막 신호를 연다.',950,
      a=>a.have===3&&a.jobs.breakerPhoto,c=>level===3&&c.canPhoto&&c.secret&&c.channels===4&&!c.final],
  };
}
export function available(p,level,options={}) {
  const id=options.survivor??p.survivor??201;
  const c={level,noteCount:5,roomCount:6,hasSecret:true,hasTape:true,hasWater:true,hasCharge:true,chain:true,
    canPhoto:true,canSprint:true,forcedLight:false,torch:p.gear?.torch,...options,
    enemy:level!==2&&options.enemy!==false,channels:p.archive.length,secret:p.jobs?.secret,
    final:p.finalContract,done:p.jobs?.personal.includes(id)};
  const out=[];
  for(const [key,[name,text,cr,,allowed]] of Object.entries(catalogue(level,id))) {
    if(allowed(c))out.push({id:key,name,text,cr});
  }
  return out;
}
export const defaults=()=>({jobs:{selected:null,revision:0,days:[],weeks:{},personal:[],secret:false},finalContract:false});
const natural = n=>Number.isSafeInteger(n)&&n>=0;
const distinct = a=>Array.isArray(a)&&a.length===new Set(a).size;
const validId = id=>id===null||Object.hasOwn(catalogue(0,201),id);
export function validate(p) {
  if(p.jobs===undefined)Object.assign(p,defaults());
  const j=p.jobs, task=p.active?.jobs;
  if(!j||!validId(j.selected)||!distinct(j.days)||!j.days.every(natural)||!natural(j.revision)||
    !distinct(j.personal)||!j.personal.every(id=>natural(id)&&Object.hasOwn(personal,id))||
    typeof j.secret!=='boolean'||typeof p.finalContract!=='boolean'||!j.weeks||Array.isArray(j.weeks)||
    typeof j.weeks!=='object'||Object.entries(j.weeks).some(([k,v])=>!natural(+k)||!natural(v)||v>9)||
    (task&&(!validId(task.id)||!natural(task.day)||!natural(task.week)||!Object.hasOwn(personal,task.survivor))))
    throw Error('의뢰 이력이 손상되었습니다.');
}
export function start(p,a,chain,now=Date.now()) {
  const {day,week}=periods(now);
  const survivor=a.survivor??p.survivor??201;
  const relay=!!(chain?.jobs?.relay&&chain.runId===a.runId&&chain.level+1===a.level&&chain.outcome==='escape');
  const selected=p.jobs.selected;
  const id=relay?'relay':available(p,a.level,{survivor,torch:a.gear?.torch}).some(job=>job.id===selected)?selected:null;
  a.jobs={id,day,week,survivor,relay};
}
export const dailyText=day=>day%2?'유효 프레임 1건 촬영 후 탈출':'쪽지 1장 이상 읽고 탈출';
export function credit(p,a,outcome) {
  const task=a.jobs;
  if(!task||p.paid.includes(a.id))return;
  const {day,week,id,survivor,relay}=task;
  const jobs=p.jobs, win=outcome==='escape';
  const result=a.contractResult={rows:[],paid:0,passed:false,relay:false};
  const add=(label,cr=0)=>{
    result.rows.push(label+(cr?'　+'+cr+' CR':''));
    result.paid+=cr;
  };
  if(id){
    const [name,,cr,pass]=catalogue(a.level,survivor)[id];
    if(!win||!pass(a))add(name+'　미달성');
    else if(id==='relay'&&!relay){
      result.relay=true;
      add('교대조 1/2　·　다음 테이프로 이어서 쪽지를 읽고 생환하세요.');
    }else {
      result.passed=true;
      add(name+'　완료',cr);
      if(id==='personal')jobs.personal.push(survivor);
      if(id==='secret')jobs.secret=true;
      if(id==='final')p.finalContract=true;
      if(['personal','secret','final'].includes(id))jobs.selected=null;
    }
  }
  if(win){
    if(!jobs.days.includes(day)&&count(a,day%2?'photo':'note')>0){
      jobs.days.push(day);
      add('일일 기록',70);
    }
    const before=jobs.weeks[week]??0;
    const after=Math.min(9,before+Math.min(3,count(a,'note')));
    jobs.weeks[week]=after;
    if(after>before)add('주간 기록 '+after+'/9',after===9?240:0);
  }
  a.fixedCR=(a.fixedCR||0)+result.paid;
}
