// 제4채널 · 능력 해금 및 장착. 모든 변경은 프로필 트랜잭션 안에서 실행한다.
export const trees=['신체','은신','정신','장비','이상 현상'];
export const slots=['패시브','액티브','특수'];
export const keys=['KeyQ','KeyT','KeyZ','KeyG','KeyY','KeyU'];
export const presets=['은신','속도','탐색','촬영'];
export const forbidden=[189,190,199,200];
const hazard='오염 +10';
export const catalog={};
function set(id,tree,slot,name,description,duration,cooldown,limit,parent,levels=[0,1,2,3]) {
  const curse=forbidden.includes(id);
  const xp=curse?5000:slot===2?1800:parent?600:slot===1?500:250;
  catalog[id]={id,tree,slot,name,description,duration,cooldown,limit,parent,levels,xp,
    currency:slot===2?'tf':'cr', cost:slot===2?(curse&&id!==189?4:2):slot===1?150:80,
    warning:curse?hazard+' · '+({189:'잔상 노출',190:'공간 침식',199:'추적 단서',200:'기억 혼선'})[id]:''};
}
const danger=[0,1,3];
set(186,0,0,'마지막 발악','탈진 시 체력 32%를 즉시 되찾음',0,0,1);
set(181,0,1,'아드레날린','질주 +30% · 발소리 +25%',5,32,4,186);
set(199,0,2,'두 번째 기회','치명타 때 안전한 과거 위치가 있으면 자동 귀환',0,0,1,181,danger);
set(183,1,0,'생존 본능','위협이 8m 이내일 때 모호한 경고',3,9,0,null,danger);
set(182,1,1,'숨죽이기','이동 소음 −75%',7,35,4);
set(193,1,0,'위험 감지','추적 시작 순간을 경고',3,5,0,183,danger);
set(194,1,1,'가짜 발소리','바라보는 바닥 2~7m에 하운드 유인음',0,22,4,182,[0]);
set(195,2,0,'어둠 적응','소등 후 9초간 노출 +55%까지 상승',9,0,0);
set(191,2,1,'응급 정신 안정','정신력 60% 미만일 때 35% 회복',0,25,2);
set(184,2,1,'극한 집중','배경 소음을 낮추고 위험 방향을 표시',10,30,4,195,danger);
set(192,2,2,'시간 지연','위협의 이동과 시야 회전 감도 −55%',4,50,2,184,danger);
set(197,3,0,'탈출자의 직감','목표 완료 직후 출구 방향',25,0,1,null,danger);
set(185,3,1,'긴급 충전','전력이 40% 미만일 때 40% 충전',0,30,2);
set(187,3,1,'공간 각인','현재 위치를 갱신하고 돌아갈 방향을 표시',90,8,6);
set(196,3,2,'신호 교란','깨어난 하운드가 새 소리를 듣지 못함',4,42,3,185,[0]);
set(188,4,1,'잔상 감지','활동 중인 개체의 최근 4초 발자국을 투시',7,30,4,null,danger);
set(198,4,2,'죽음의 기억','같은 테이프의 직전 사망 흔적에서 2.5m 내 회수 · 정신력 +40%, RD +1',0,0,1,188,danger);
set(189,4,2,'테이프 되감기','최근 12초 내 안전했던 위치로 복귀 · 2초 이상 경과 필요',0,38,2,188);
set(190,4,2,'노클립','표시된 얇은 벽 중심 1.3m 내에서 정면으로 통과',0,40,3,189,danger);
set(200,4,2,'금지된 프레임','비밀 구획과 회수하지 않은 원본을 투시',12,60,2,189);

export function defaults(){
  return {skills:{owned:[],equipped:[],keys:keys.slice(0,2),presets:{},revision:0,memories:[]}};
}
export function unmet(p,d){
  if(d.parent&&!p.skills.owned.includes(d.parent))return catalog[d.parent].name+' 선행';
  if(p.xp<d.xp)return d.xp+' XP 필요';
  if(d.slot===2&&!p.achievements.includes('firstInvestigation'))return '첫 조사 업적 필요';
  if(d.id===199&&!p.history.some(r=>r.events.some(e=>e.type==='escapeChase')))return '추격 생존 필요';
  if(d.id===200&&!p.history.some(r=>r.events.some(e=>e.type==='secret')))return '비밀 공간 발견 필요';
  if(p[d.currency]<d.cost)return '잔액 부족';
  return '';
}
function assert(ok,msg='장착 기록 손상'){if(!ok)throw Error(msg)}
function unique(ids){return Array.isArray(ids)&&new Set(ids).size===ids.length}
export function layout(list,owned,level){
  assert(unique(list)&&list.every(id=>owned.includes(id)),'보유 능력을 확인하세요');
  for(let i=0;i<3;i++)assert(list.filter(id=>catalog[id].slot===i).length<=(i===0?3:1),'슬롯이 가득 찼습니다');
  if(level!==undefined)assert(list.every(id=>catalog[id].levels.includes(level)),'이 테이프에서는 사용할 수 없습니다');
  return list;
}
export function validate(p){
  if(!p.skills) p.skills=defaults().skills;
  const t=p.skills;
  assert(unique(t.owned)&&t.owned.every(id=>Number.isInteger(id)&&catalog[id]&&(!catalog[id].parent||t.owned.includes(catalog[id].parent))));
  assert(unique(t.keys)&&t.keys.length===2&&t.keys.every(k=>keys.includes(k)));
  assert(unique(t.memories)&&Number.isSafeInteger(t.revision)&&t.revision>=0);
  layout(t.equipped,t.owned);
  for(const [k,list] of Object.entries(t.presets)){
    assert(/^[0-3]-[0-3]$/.test(k));layout(list,t.owned,Number(k[0]));
  }
  if(p.active?.skills) {
    const live=p.active.skills;
    layout(live.equipped,t.owned,p.active.level);
    assert(unique(live.keys)&&live.keys.length===2&&live.keys.every(k=>keys.includes(k)));
    for(const timers of [live.ready,live.until,live.uses]){
      for(const [key,value] of Object.entries(timers)){
        assert(live.equipped.includes(+key)&&Number.isFinite(value)&&value>=0);
        if(timers===live.uses)assert(Number.isInteger(value)&&(!catalog[key].limit||value<=catalog[key].limit));
      }
    }
    assert(live.safe.length<=32&&live.path.length<=12&&live.dark>=0&&live.dark<=9);
    for(const pos of [...live.safe,...live.path])assert([pos.x,pos.z,pos.at].every(Number.isFinite));
  }
}
export function refund(t) {
  const amount={cr:0,tf:0};
  for (const id of t.owned)amount[catalog[id].currency]+=catalog[id].cost;
  return amount;
}
export function edit(p,cmd,n,level,revision){
  const t=p.skills;
  assert(!p.active&&revision===t.revision,'다른 창에서 변경된 기록입니다');
  const d=catalog[n], k=level+'-'+n;
  if(cmd==='learn') {
    assert(d&&!t.owned.includes(n),'이미 습득했습니다');
    const reason=unmet(p,d);
    assert(!reason,reason);
    p[d.currency]-=d.cost;t.owned.push(n);
  } else if(cmd==='wear'){
    const next=t.equipped.filter(i=>i!==n);
    if(next.length===t.equipped.length) {
      assert(d.levels.includes(level),'테이프와 호환되지 않습니다');
      next.push(n);
    }
    t.equipped=layout(next,t.owned);
  } else if(cmd==='reset'){
    const {cr,tf}=refund(t);p.cr+=cr;p.tf+=tf;
    t.owned=[];t.equipped=[];t.presets={};
  } else if(cmd==='key'){
    const idx=keys.indexOf(t.keys[n]);
    t.keys[n]=keys.slice(idx+1).concat(keys).find(k=>!t.keys.includes(k));
  } else if(cmd==='save'){
    t.presets[k]=layout(t.equipped.slice(),t.owned,level);
  } else if(cmd==='load'){
    assert(t.presets[k],'저장된 구성이 없습니다');
    t.equipped=layout(t.presets[k].slice(),t.owned,level);
  } else throw Error('알 수 없는 동작');
  t.revision++;
  validate(p);
}
export function synergy(ids){
  return ids.includes(182)&&ids.includes(183);
}
