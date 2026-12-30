// 제4채널 · 하강 규칙. 회차 보너스는 영구 장비와 섞지 않는다.
import {RNG} from '../../src/core/rng.js';
export const modes={off:'단판',normal:'연속 탐사',endless:'끝없는 하강'};
export const styles=[
  ['발끝','웅크리면 소음 −22%'],
  ['페이스','체력 절반 이상일 때 질주 +9%'],
  ['구역 조사','방을 세 곳 찾으면 회복 +35%, 기억 +2'],
  ['근접 촬영','5m 이내 촬영 화면 비중 +40%'],
];
export const traits=[
  '새벽 안개 · 안개 거리 −18%, 점등 시간 +22%',
  '예비 회로 · 시작 전력 −20, 조사 거리 +20%',
  '비대칭 렌즈 · 시작 시야 +10%, 조사 폭 −12%',
  '낯선 기척 · 정신력 −15%, 걷기 +10%',
];
export const rarity=['일반','희귀','특수','전설'];
export const cards={
  felt:[0,'펠트 밑창','걸을 때 소음 −12%'],
  cell:[0,'병렬 전지','점등 시간 +15%'],
  pace:[0,'박자','걷기 +7%'],
  loop:[0,'호흡 순환','탈진 대기 −12%'],
  beam:[1,'집광판','조사 거리 +18%'],
  frame:[1,'고감도 필름','촬영 희귀도 +20%'],
  knee:[1,'관절대','웅크리기 속도 +24%'],
  curse:[2,'저주 · 재봉 가위','질주 +25%, 이동 소음 +35%'],
  relay:[2,'작은 계전기','점등 중 정신 소모 −25%, 배터리 지속 −10%'],
  scan:[2,'역광','소등 중 시야 +25%, 기억 +2'],
  soul:[3,'돌아온 그림자','정신력 회복 +70%, 소모 −20%'],
  spring:[3,'반동 장치','질주 지속 +30%, 탈진 회복 +25%'],
};
export const links=[
  ['felt','knee','무음 보행','웅크리면 정신력 회복 +80%'],
  ['cell','beam','섬광 보정','점등 시 촬영 면적 +50%'],
  ['pace','loop','러너스 하이','체력 절반 미만일 때 질주 +15%'],
];
export function evolutions(run){
  return links.filter(([a,b])=>run.perks.includes(a)&&run.perks.includes(b));
}
export function draw(run){
  const rng=new RNG(run.seed^Math.imul(run.depth,997)^Math.imul(run.draw,7517)^Math.imul(run.rerolls,31415));
  const offers=[];
  const available=Object.keys(cards).filter(id=>!run.perks.includes(id));
  // The shelf holds six effects. Even at capacity at least six distinct choices remain.
  while(offers.length<3){
    const roll=rng.next();
    let tier=roll<.52?0:roll<.82?1:roll<.96?2:3;
    let group;
    for(let i=0;i<4;i++){
      group=available.filter(id=>cards[id][0]===tier&&!offers.includes(id));
      if(group.length)break;
      tier=(tier+1)%4;
    }
    if(!group?.length)throw Error('후보가 부족합니다');
    offers.push(rng.pick(group));
  }
  return offers;
}
export function createRun(a,p,chain){
  const prior=chain?.outcome==='escape'&&chain.runId===a.runId&&chain.expedition;
  const source=prior?.runId===a.runId?prior:null;
  const mode=source?.mode??p.expeditionMode;
  if(!mode||mode==='off'||a.original)return;
  const depth=(source?.depth||0)+1;
  const r=a.expedition={
    runId:a.runId,mode,depth,seed:a.seed,perks:source?.perks.slice()??[],
    mod:source?.mod??'',style:source?.style??p.expeditionStyle,
    trait:new RNG(a.seed^(depth*1996)).int(0,traits.length-1),
    rerolls:source?.rerolls??2,draw:0,picks:0,branch:'',trade:'',serviced:false,extracted:false,
    links:source?.links.slice()??[],
  };
  r.candidates=draw(r);
  if(mode==='endless')a.risk=Math.min(500,a.risk+10*Math.min(depth-1,8));
  return r;
}
export function middle(a){
  return a.level===2?a.distance>=12:a.have>=1||a.distance>=35;
}
export function observed(a){
  return a.level!==2&&a.events.some(e=>e.type==='encounter'||e.type==='photo'&&e.data?.subject===['hound','doll','','molt'][a.level]);
}
export function choose(a,p,cmd,key) {
  const r=a.expedition;
  const mid=middle(a);
  if(!r||a.original)return false;
  if(cmd==='pick'||cmd==='reroll'){
    if(r.picks>=(mid?2:1)||!r.candidates.length)return false;
    if(cmd==='reroll'){
      if(!r.rerolls)return false;
      r.rerolls--;
    }else{
      if(!r.candidates.includes(key))return false;
      r.perks.push(key);r.picks++;
      if(r.perks.length>6)r.perks.shift();
      for(const [,,name] of evolutions(r))if(!r.links.includes(name))r.links.push(name);
    }
    r.draw++;
    r.candidates=r.picks<2?draw(r):[];
  }else if(cmd==='trade'){
    if(r.trade)return false;
    if(key==='battery'&&p.battery>=35)p.flashlight.battery-=30;
    else if(key==='sanity'&&p.sanity>=.4)p.sanity-=.25;
    else return false;
    r.trade=key;
  }else if(cmd==='branch'){
    if(r.branch||!['safe','deep'].includes(key))return false;
    if(key==='safe')p.sanity=Math.min(1,p.sanity+.15);
    else {
      if(p.battery<25||a.events.filter(e=>e.type==='photo').length>=3)return false;
      p.flashlight.battery-=20;
    }
    r.branch=key;r.startPhoto=a.events.filter(e=>e.type==='photo').length;
  }else if(cmd==='service'){
    if(!mid||r.serviced||!['power','focus'].includes(key))return false;
    p.flashlight.charge(35);r.serviced=true;r.mod=key;
  }else if(cmd==='extract'){
    if(r.extracted||!observed(a))return false;
    r.extracted=true;r.until=a.seconds+35;
  }else return false;
  return true;
}
export function modify(s,m) {
  const {a,g}=s,r=a?.expedition;
  if(!r||a.original)return;
  const p=g.player;
  if(r.mode==='endless'&&a.level!==2)s.speed*=1+.03*Math.min(8,r.depth-1);
  if(r.trait===0)m.battery*=1.22;
  if(r.trait===1)m.range*=1.2;
  if(r.trait===2){m.exposure=(m.exposure??1)*1.1;m.cone*=.88}
  if(r.trait===3)m.walk*=1.1;
  if(!r.style&&p.crouch>.7)m.noise*=.78;
  if(r.style===1&&p.stamina>=.5)m.sprint*=1.09;
  if(r.style===2&&a.events.filter(e=>e.type==='room').length>=3){m.regen*=1.35;m.memory+=2}
  if(r.trade==='battery')m.stamina*=1.2;
  if(r.trade==='sanity')m.crouch*=1.25;
  if(r.mod==='power')m.battery*=1.27;
  if(r.mod==='focus')m.cone*=1.22;
  if(r.branch==='deep'){m.noise*=1.3;m.drain*=1.2}
  if(r.until>a.seconds){
    if(a.level===0)m.hearing+=3;
    if(a.level===1)m.crouch*=1.4;
    if(a.level===3)m.exposure=(m.exposure??1)*1.42;
  }
  for(const id of r.perks) {
    switch(id){
      case 'felt':if(!p.sprinting)m.noise*=.88;break;
      case 'cell':m.battery*=1.15;break;
      case 'pace':m.walk*=1.07;break;
      case 'loop':m.delay*=.88;break;
      case 'beam':m.range*=1.18;break;
      case 'knee':m.crouch*=1.24;break;
      case 'curse':m.sprint*=1.25;m.noise*=1.35;break;
      case 'relay':if(p.flashOn){m.drain*=.75;m.battery*=.9}break;
      case 'scan':if(!p.flashOn){m.exposure=(m.exposure??1)*1.25;m.memory+=2}break;
      case 'soul':m.recover*=1.7;m.drain*=.8;break;
      case 'spring':m.stamina*=1.3;m.regen*=1.25;break;
    }
  }
  for(const [id] of evolutions(r)){
    if(id==='felt'&&p.crouch>.7)m.recover*=1.8;
    if(id==='pace'&&p.stamina<.5)m.sprint*=1.15;
  }
}
export function camera(s,d){
  const {a}=s,r=a?.expedition;
  if(!r||a.original)return;
  if(r.style===3&&d.distance<=5)d.coverage*=1.4;
  if(r.perks.includes('frame'))d.rarity=Math.min(2,d.rarity*1.2);
  if(s.g.player.flashOn&&evolutions(r).some(([id])=>id==='cell'))d.coverage*=1.5;
  d.coverage=Math.min(1,d.coverage);
}
export function beforeSettle(s,p,a,outcome) {
  const r=a.expedition;
  if(!r||a.original||outcome!=='escape')return;
  if(!r.branchPaid&&r.branch==='deep'&&a.events.filter(e=>e.type==='photo').length>r.startPhoto){
    a.fixedCR=(a.fixedCR||0)+180;r.branchPaid=true;
  }
}
export function settled(s,p,a,r){
  if(!a.expedition||a.original)return;
  r.expedition=structuredClone(a.expedition);
}
