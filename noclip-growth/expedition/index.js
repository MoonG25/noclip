// 제4채널 · 중간 안전실. 게임의 일시정지와 프로필 저장을 공유한다.
import {modes,styles,traits,cards,rarity,links,evolutions,createRun,middle,observed,choose,
  modify,camera,beforeSettle,settled,draw} from './rules.js';
import {installStation,nearStation,releaseStation,stationCue} from './station.js';
const defaults=()=>({expeditionMode:'off',expeditionStyle:0});
function validate(p){
  p.expeditionMode??='off';p.expeditionStyle??=0;
  const check=x=>{if(!x)throw Error('하강 기록이 손상되었습니다')};
  check(Object.hasOwn(modes,p.expeditionMode)&&Number.isInteger(p.expeditionStyle)&&styles[p.expeditionStyle]);
  for(const a of [p.active,p.history?.at(-1)]){
    const r=a?.expedition;
    if(!r)continue;
    check(r.runId===a.runId&&r.seed===a.seed&&['normal','endless'].includes(r.mode));
    check(Number.isSafeInteger(r.depth)&&r.depth>0&&[0,1,2].includes(r.rerolls)&&[0,1,2].includes(r.picks));
    check(Number.isInteger(r.draw)&&r.draw>=0&&r.draw<=4);
    check(Array.isArray(r.perks)&&new Set(r.perks).size===r.perks.length&&r.perks.length<=6&&r.perks.every(id=>Object.hasOwn(cards,id)));
    check([0,1,2,3].includes(r.trait)&&[0,1,2,3].includes(r.style)&&['','safe','deep'].includes(r.branch));
    check(['','battery','sanity'].includes(r.trade)&&['','power','focus'].includes(r.mod));
    check(Array.isArray(r.links)&&r.links.every(name=>links.some(row=>row[2]===name)));
    const expected=r.picks===2?[]:draw(r);
    check(JSON.stringify(expected)===JSON.stringify(r.candidates));
  }
}
function setup(s,a,chain){createRun(a,s.p,chain)}
function begin(s,resume){
  const {a,g}=s,r=a.expedition;
  if(!r||a.original)return;
  if(r.trait===0&&g.stage.scene.fog?.far)g.stage.scene.fog.far*=.82;
  if(!r.serviced)installStation(s);
  if(!resume){
    if(r.trait===1)g.player.flashlight.battery=Math.max(5,g.player.battery-20);
    if(r.trait===3)g.player.sanity=Math.max(.1,g.player.sanity-.15);
  }
  g.hud.message('하강 '+r.depth+'　·　'+traits[r.trait]+'　/　H 정비',5);
}
export function safe(s){
  const {a,g}=s,e=g.entity;
  if(!a?.expedition||a.original||g.player.focused)return false;
  if(a.level!==2&&(e.chasing||e.active&&e.dist<11||g.recording.current?.began))return false;
  const {level:l,player:p}=g;
  const [x,y]=l.cellAt(p.pos.x,p.pos.z);
  const room=l.rooms.some(r=>x>=r.x0&&x<r.x0+r.w&&y>=r.y0&&y<r.y0+r.h);
  return room||l.wrap||nearStation(s)||l.grid.cellAt(p.pos.x,p.pos.z)===l.layout.spawn;
}
function key(s,code,e){
  if(code!=='KeyH'||!s.a.expedition||s.a.original)return;
  e.stopImmediatePropagation();
  if(!safe(s))return s.g.hud.message('위협에서 벗어나 넓은 방이나 시작점으로 돌아가세요');
  s.g.state.pause();s.inShelter=true;s.ui.open('shelter');
}
function closed(s){
  if(!s.inShelter)return;
  s.inShelter=false;
  if(s.a&&s.g.mode==='paused')s.g.states.paused.resume();
}
function status(s,lines){
  const {a}=s,r=a.expedition;
  if(!r||a.original)return;
  if(safe(s))lines.push('H '+(middle(a)?'중간 안전실':'정비'));
  if(middle(a)&&s.station)lines.push(stationCue(s));
  if(r.until>a.seconds)lines.push('추출 '+Math.ceil(r.until-a.seconds)+'초');
  if(r.branch==='deep'&&a.events.filter(e=>e.type==='photo').length<=r.startPhoto)lines.push('심층 조사 · 촬영 후 탈출');
}
const button=(cmd,label,key='',selected=false,disabled=false)=>
  '<button data-exp="'+cmd+'" data-option="'+key+'" aria-pressed="'+selected+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
const list=r=>r.perks.map(k=>cards[k][1]).join('　·　')||'선택 전';
const recipes=()=>'<details><summary>진화 조건과 출현 확률</summary><p>일반 52% · 희귀 30% · 특수 14% · 전설 4%　/　해당 등급이 소진되면 다음 등급에서 추첨합니다. 보유 한도 6개 이후에는 가장 오래된 효과가 사라집니다.</p>'+
  links.map(([a,b,name,tip])=>'<p>'+cards[a][1]+' ＋ '+cards[b][1]+' → '+name+'　·　'+tip+'</p>').join('')+'</details>';
function shelter(s){
  const {a,g}=s,r=a.expedition,p=g.player,mid=middle(a);
  const selectable=r.picks<(mid?2:1);
  return '<h2>'+ (mid?'중간 안전실':'회차 정비')+'　 /　하강 '+r.depth+'</h2>'+
    '<p>'+styles[r.style][0]+'　 ·　'+traits[r.trait]+'　/　전력 '+Math.floor(p.battery)+'%　정신력 '+Math.floor(p.sanity*100)+'%</p>'+
    '<p>회차 능력　'+list(r)+'</p>'+evolutions(r).map(([,,name,tip])=>'<strong>진화　'+name+'　'+tip+'</strong>').join('')+
    (selectable?'<h3>한 장을 고르세요</h3><div class="grid">'+r.candidates.map(k=>{
      const [tier,name,effect]=cards[k];
      return button('pick','<strong>'+rarity[tier]+'</strong><br><b>'+name+'</b><br>'+effect,k);
    }).join('')+'</div>'+button('reroll','다시 뽑기　'+r.rerolls+' / 2','',false,!r.rerolls):
    '<p>이번 구간 선택 완료</p>')+
    (mid? r.serviced?'<p>장비 정비 완료</p>':'<h3>정비　·　전력 +'+(nearStation(s)?55:35)+'와 회차 개조 한 가지</h3>'+
      '<p>테이프당 한 번만 정비할 수 있습니다. 청록색 정비기 옆에서 추가 전력 +20을 받습니다.</p>'+
      button('service','절전기 · 점등 시간 +27%','power')+button('service','산광판 · 조사 폭 +22%','focus'):
      '<p>첫 목표 또는 35m 탐사 후 안전한 방으로 오세요. 풀룸은 12m부터 정비합니다.</p>')+
    (r.branch?'<p>선택 경로　'+(r.branch==='safe'?'안전 통과':'심층 조사')+'</p>':
      '<h3>네 번째 마이크　·　경로 선택</h3><div class="grid">'+button('branch','그대로 지나간다<br>정신력 +15%','safe')+
      button('branch','녹음기를 켠다<br>전력 −20, 소음 +30%, 정신 소모 +20%<br>지금부터 한 장 촬영하고 탈출하면 +180 CR','deep',false,p.battery<25||a.events.filter(e=>e.type==='photo').length>=3)+'</div>')+
    (r.trade?'<p>이상 거래 완료</p>':'<h3>이상 거래　·　이번 테이프만 적용</h3>'+
      button('trade','전력 −30　/　질주 지속 +20%','battery',false,p.battery<35)+
      button('trade','정신력 −25%　/　웅크리기 +25%','sanity',false,p.sanity<.4))+
    (observed(a)&&!r.extracted?button('extract','35초 추출　·　'+['하운드 청각 +3','인형 관절 · 웅크리기 +40%','','허물 시야 +42%'][a.level]):'')+recipes();
}
function view(s,page){
  if(page==='shelter')return shelter(s);
  if(page!=='expedition')return;
  const p=s.p;
  return '<h2>회차 탐사　 /　'+modes[p.expeditionMode]+'</h2>'+
    Object.entries(modes).map(([k,label])=>button(k,label,'',p.expeditionMode===k)).join(' ')+
    '<p>새 녹화부터 적용합니다. 연속 탐사와 하강에서는 시작점과 안전한 방에서 H를 눌러 능력을 고르세요. 추격이 끝나고 위협이 11m 이상 떨어져야 합니다.</p>'+
    '<p>탈출할 때마다 정산합니다. 다음 테이프에 회차 능력과 정비 개조가 이어집니다. 사망, 재시도, 귀환 또는 새로 시작할 때 초기화합니다.</p>'+
    '<p>끝없는 하강은 03 다음 00으로 이어집니다. 각 층마다 위험 배율 +0.10, 개체 속도 +3%로 최대 +0.80, +24%까지 오릅니다. 풀룸은 항상 안전합니다.</p>'+
    '<h3>출발 자세</h3><div class="grid">'+styles.map(([name,tip],i)=>button('style',name+'<br>'+tip,i,p.expeditionStyle===i)).join('')+'</div>'+
    '<details><summary>시드에 따라 결정되는 시작 특성</summary>'+traits.map(t=>'<p>'+t+'</p>').join('')+'</details>'+recipes();
}
async function click(s,el){
  const cmd=el.dataset.exp,k=el.dataset.option;
  if(!cmd)return;
  if(cmd==='next'){await s.start(0,undefined,false,s.r);return true}
  if(cmd==='return'){
    const id=s.r.id;
    await s.v.tx('return:'+id,p=>{if(p.receipt===id)p.receipt=null});
    s.r=null;s.ui.open('home','귀환 완료　·　정산은 보존되고 회차 효과가 해제되었습니다');return true;
  }
  if(s.a){
    if(!s.inShelter||s.updatingRoom||!safe(s))return true;
    s.updatingRoom=true;
    try{
      if(!choose(s.a,s.g.player,cmd,k))return true;
      if(cmd==='service'){
        if(nearStation(s))s.g.player.flashlight.charge(20);
        releaseStation(s);
      }
      s.apply();
      await s.save();
      if(s.inShelter&&!s.v.error)s.ui.open('shelter','현장 기록 저장됨');
    }finally{s.updatingRoom=false}
  }else{
    await s.v.tx(crypto.randomUUID(),p=>{
      if(p.active)throw Error('진행 중인 회차가 있습니다');
      if(cmd==='style')p.expeditionStyle=Number(k);
      else p.expeditionMode=cmd;
    });
    s.ui.open('expedition');
  }
  return true;
}
export const expedition={
  defaults,validate,setup,begin,status,key,closed,effects:modify,camera,beforeSettle,settled,view,click,dispose:releaseStation,
  tabs(s,tabs){tabs.expedition='회차 탐사'},
  bind(s,page,root){
    if(page!=='shelter')return;
    root.querySelector('nav').hidden=true;
    root.querySelector('article').style.gridColumn='1 / -1';
  },
  extra(s,page,more){
    if(page==='home'&&s.p.expeditionMode!=='off')more.push('<p>'+modes[s.p.expeditionMode]+'　·　안전한 방에서 H 정비</p>');
    const r=s.r?.expedition;
    if(page==='report'&&r)more.push('<p>하강 '+r.depth+'　·　'+list(r)+(r.branchPaid?'　·　심층 회수 +180 CR':'')+
      (s.r.outcome==='death'?'　·　회차 종료':'')+'</p>');
  },
  footer(s,page,foot){
    const r=s.r?.expedition;
    if(page!=='report'||s.r?.outcome!=='escape'||!r)return;
    if(r.mode==='endless'&&s.r.level===3)foot.unshift(button('next','0으로 하강 ▶'));
    foot.push(button('return','자발적 귀환'));
  }
};
