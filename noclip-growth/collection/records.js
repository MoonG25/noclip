// 성장판 수집 대장. 영구 보상은 정산 트랜잭션 내부에서 한 번만 기록한다.
import {byId} from '../../src/horror/director/events.js';
import {skins} from '../crew/roster.js';

export const actors=['hound','doll',null,'molt'];
export const fieldGuide={
  hound:['하운드','귀를 세운 채 마지막 발소리가 난 쪽을 더듬었다.','시각이 없다. 웅크려 멈추고 몸을 돌릴 때까지 기다린다.','벽은 소리를 줄인다. 발생기를 던진 자리와 반대쪽 통로를 택한다.','수색 중이거나 귀를 세우면 소리를 듣는 반경이 30% 넓어진다.'],
  doll:['도자기 인형','오르골이 멎고 목이 한 칸씩 돌아갔다.','불빛이 닿는 동안 시선을 고정한다.','깜빡이는 천장등 대신 손전등을 비추며 뒷걸음질한다.','모퉁이를 돌아 시야를 끊고 8초가 지나면 추격을 멈추고 주변을 수색한다.'],
  molt:['허물 · 스마일러','빛이 새면 벽 뒤에서도 방향을 바꾼다.','켜진 정상등의 경계를 넘지 못한다.','손전등을 끄고 소리를 줄인다. 비상등이 꺼지기 전에 다음 정상등으로 이동한다.','어둠 속에서 몸을 낮추면 시야에 들키는 거리가 30% 짧아진다.'],
};
export const scenes={
  hound:['두 팔로 누르기','한쪽 어깨부터 덮치기','위에서 덮치기'],
  doll:['렌즈를 덮는 두 손','기울어진 태엽','정수리 위의 손'],
  molt:['감겨 오는 팔','휘어진 허리','포개진 손'],
};
export const missing=[
  ['03:11','녹음 기사','00 원본 회수','라벨의 이름은 지운 흔적이 없다. 처음부터 네 번째 마이크에는 번호만 적혀 있었다.'],
  ['03:12','촬영 조수','01 쪽지 한 장','출석부 뒷면에 연필로 내 이름을 적었다. 종이를 뒤집으니 한 줄 위에 같은 이름이 있었다.'],
  ['03:13','카메라 기사','02에서 수면 반사 관찰','방수 케이스 안에 물이 찼다. 밖에서 흘러든 물이라면 렌즈 앞쪽이 먼저 젖었어야 했다.'],
  ['03:14','미등록 채널','03 차단기 하나 가동','셋이 탄 승강기는 하중 초과였다. 의자를 내려놓자 문이 닫혔다.'],
];
export const reels={
  hydro:{code:'A / 수중 음원',cover:2,text:'수중 음원　03:13\n벽을 사이에 두고 같은 소리가 두 번 울렸다.\n늦게 들린 쪽에서 누군가 물 밖으로 나왔다.'},
  contact:{code:'B / 밀착 인화',cover:0,text:'밀착 인화　03:12\n확대한 얼굴에 형광등이 세 줄 비쳤다.\n그 방에 켜진 등은 두 줄이었다.'},
  deep:{code:'C / 314호',cover:3,text:'심층 구역　314호\n03:15　/　승강기의 층수 대신 네 사람의 이름이 켜진다.'},
  master:{code:'D / 무삭제',cover:1,text:'보관 번호 96-1015　원본 대조 완료\n네 번째 마이크의 전원을 끄자 빈 의자에 앉아 있던 내가 일어섰다.\n03:16　/　촬영팀 네 명 전원, 교문 통과.'}
};
export const badge={
  firstInvestigation:['첫 조사 완료','발견 기록으로 점수 획득','현장 조사원'],
  cleanRoom:['뒤돌아보지 않은 밤','무질주로 위험 구역 탈출','조용한 발'],
  portrait:['피사체의 눈','엔티티를 촬영','밀착 인화','contact'],
  waterline:['수면 아래','풀룸의 수면·타일·음원을 모두 조사','수중 음원','hydro'],
  rescue:['한숨 차이','간발의 추격 생존','마지막 숨'],
  chair:['네 번째 마이크','원본 네 채널 회수','제4채널'],
  tusk:['상아 표본','갈퀴 변종 목격','야간 목격자'],
  uncut:['마지막 한 컷','수집 대장 100%','복원 책임자','master']
};
export const statuses={sound:'음향 이상',environment:'공간 변화',film:'이중 노출',echo:'손상된 VHS 잔상'};
const prints={'필름 속 잔상':'film','손상된 VHS 잔상':'echo'};
export const phenomenon=id=>Object.hasOwn(byId,id)?byId[id].label:id;
const classify=id=>prints[id]??(['audio','near','delayed'].includes(byId[id]?.kind)?'sound':'environment');
const add=(list,x)=>{if(!list.includes(x))list.push(x);};
const ensure=p=>(p.collection??=defaults().collection);
const nameSafe=t=>typeof t==='string'&&t.length>0&&t.length<=48&&!/[<>&"']/.test(t);
export const defaults=()=>({title:'촬영기사',collection:{
  titles:['촬영기사'],tapes:[],places:[],actors:[],variants:[],elite:[],witness:[],people:[],deaths:[],rewards:[],complete:false,
}});
export function unlockTitle(p,title) {
  if(!nameSafe(title))throw Error('칭호 형식 오류');
  add(ensure(p).titles,title);
}
export function unlockTape(p,id) {
  if(!Object.hasOwn(reels,id))throw Error('알 수 없는 테이프');
  add(ensure(p).tapes,id);
}
export function validate(p) {
  const t=ensure(p);
  p.title??='촬영기사';
  const check=b=>{if(!b)throw Error('기록 대장 손상');};
  const unique=v=>Array.isArray(v)&&new Set(v).size===v.length;
  check(typeof t.complete==='boolean');
  check(unique(t.titles)&&t.titles.every(nameSafe)&&t.titles.includes(p.title));
  check(unique(t.tapes)&&t.tapes.every(k=>Object.hasOwn(reels,k)));
  check(unique(t.places)&&t.places.every(k=>/^[0-3]:(room|secret)$/.test(k)));
  check(unique(t.people)&&t.people.every(i=>Number.isInteger(i)&&!!missing[i]));
  for(const list of [t.actors,t.variants,t.elite])check(unique(list)&&list.every(id=>Object.hasOwn(fieldGuide,id)));
  check(unique(t.deaths)&&t.deaths.every(k=>/^(hound|doll|molt):[012]$/.test(k)));
  check(Array.isArray(t.witness)&&unique(t.witness.map(e=>e.id))&&
    t.witness.every(e=>(Object.hasOwn(byId,e.id)||Object.hasOwn(prints,e.id))&&[0,1,2,3].includes(e.level)));
  check(Array.isArray(t.rewards)&&unique(t.rewards.map(e=>e.key))&&
    t.rewards.every(e=>Object.hasOwn(badge,e.key)&&typeof e.attempt==='string'&&p.achievements.includes(e.key)));
}
export function totals(history) {
  const table={distance:0,seconds:0,evades:0,wins:0,losses:{},rooms:0};
  for(const r of history){
    table.distance+=r.distance??0;
    table.seconds+=r.seconds;
    for(const e of r.events) {
      if(['hide','escapeChase','evade'].includes(e.type))table.evades++;
      if(e.type==='room')table.rooms++;
    }
    if(r.outcome==='escape')table.wins++;
    else if(actors[r.level]) {
      const k=actors[r.level];
      table.losses[k]=(table.losses[k]||0)+1;
    }
  }
  return table;
}
export function catalogReport(p) {
  const t=ensure(p), groups=[];
  function group(label,items) {
    const n=items.filter(Boolean).length,total=items.length;
    if(total)groups.push({label,n,total,percent:Math.floor(100*n/total)});
  }
  group('엔티티',Object.keys(fieldGuide).map(k=>t.actors.includes(k)));
  group('갈퀴 변종',Object.keys(fieldGuide).map(k=>t.variants.includes(k)));
  group('이상 유형',Object.keys(statuses).map(k=>t.witness.some(e=>classify(e.id)===k)));
  group('공간',actors.flatMap((_,i)=>['room','secret'].map(k=>t.places.includes(i+':'+k))));
  group('VHS',[...[0,1,2,3].map(i=>p.archive.includes(i)),...['hydro','contact','deep'].map(id=>t.tapes.includes(id))]);
  group('실종자',missing.map((_,i)=>t.people.includes(i)));
  group('업적',Object.keys(badge).filter(k=>k!=='uncut').map(k=>p.achievements.includes(k)));
  group('외형',skins(p).map(item=>item.owned));
  const n=groups.reduce((sum,g)=>sum+g.n,0),total=groups.reduce((sum,g)=>sum+g.total,0);
  return {groups,n,total,percent:Math.floor(n*100/total)};
}
function reward(p,r,key) {
  const t=ensure(p);
  if(t.rewards.some(e=>e.key===key))return;
  const [,,name,tape]=badge[key];
  add(p.achievements,key);unlockTitle(p,name);
  if(tape)unlockTape(p,tape);
  t.rewards.push({key,attempt:r.id});
  (r.awards??=[]).push(key);
}
export function settleCollection(p,a,r) {
  const t=ensure(p),level=r.level,actor=actors[level];
  const seen=type=>r.events.some(e=>e.type===type);
  const photo=actor&&r.events.some(e=>e.type==='photo'&&e.data?.subject===actor);
  const witnessed=actor&&(photo||seen('encounter')||r.outcome==='death'||a.variantSignal===actor);
  if(witnessed){
    add(t.actors,actor);
    if(a.elite)add(t.elite,actor);
    if(a.variantSignal===actor)add(t.variants,actor);
  }
  if(actor&&r.outcome==='death'&&[0,1,2].includes(r.variant))add(t.deaths,actor+':'+r.variant);
  for(const k of ['room','secret'])if(seen(k))add(t.places,level+':'+k);
  const signals=[...(a.witness??[]),...r.events.filter(e=>e.type==='anomaly').map(e=>e.key)];
  for(const id of signals)if((Object.hasOwn(byId,id)||Object.hasOwn(prints,id))&&!t.witness.some(e=>e.id===id))
    t.witness.push({id,level,seed:r.seed});
  if(p.archive.includes(0))add(t.people,0);
  if(level===1&&seen('note'))add(t.people,1);
  if(level===2&&r.events.some(e=>e.type==='observe'&&e.key==='수면 반사'))add(t.people,2);
  if(level===3&&seen('objective'))add(t.people,3);
  if(r.score||p.achievements.includes('firstInvestigation'))reward(p,r,'firstInvestigation');
  if(actor&&r.outcome==='escape'&&!a.sprinted)reward(p,r,'cleanRoom');
  if(photo)reward(p,r,'portrait');
  if(level===2&&['수면 반사','타일 조사','음원 추적'].every(key=>r.events.some(e=>e.type==='observe'&&e.key===key)))reward(p,r,'waterline');
  if(r.events.some(e=>e.type==='escapeChase'&&e.data?.near))reward(p,r,'rescue');
  if(p.archive.length===4)reward(p,r,'chair');
  if(t.variants.length)reward(p,r,'tusk');
  if(catalogReport(p).percent===100) {
    t.complete=true;
    reward(p,r,'uncut');
  }
}
export function recordAnomaly(a,id) {
  if(Object.hasOwn(byId,id))add(a.witness??=[],id);
}
export function anomalyTypes(t) {
  return Object.entries(statuses).map(([k,label])=>({label,found:t.witness.some(e=>classify(e.id)===k)}));
}
