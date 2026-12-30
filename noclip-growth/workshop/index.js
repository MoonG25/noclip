// NOCLIP 성장판 · 작업대와 증거 보관소. 공용 메뉴는 Session의 공개 훅으로 연결한다.
import { fragments } from '../../src/horror/recording.js';
import { LEVELS } from '../../src/data/levels/index.js';
import { effects, offer, photoValue } from '../economy/index.js';
import { display } from './display.js';

const esc=x=>String(x??'').replace(/[<>&"']/g,'');
const tabs={bench:'장비 작업대',archive:'조사 기록실',shelf:'테이프 선반',trophies:'트로피 진열장'};
const controls=(key,text,selected=false)=>'<button data-work="'+key+'" aria-pressed="'+selected+'">'+text+'</button>';
const canvas=label=>'<canvas data-instrument aria-label="'+label+'" style="position:static;display:block;touch-action:none;width:100%;height:clamp(180px,31vh,320px);border:1px solid #647269;margin:.7em 0"></canvas>';
const n=(x,d=1)=>Number(x).toFixed(d);
const cases=['하운드','도자기 인형','수면 반사','허물'];
const research=['귀를 세우면 움직이지 마라. 발소리가 난 자리로 뛰어든다.','조명을 켜고 바라볼 때는 멈춘다. 시선을 떼지 말고 물러나라.','물이 얕아지는 곳에서 음악의 방향을 다시 확인한다.','손전등을 끈다. 정상 조명을 찾아 그 너머에서 숨을 고른다.'];
function specs(s,stock=false) {
  const p=s.p, u=stock?{}:p.upgrades;
  const spec={...effects({upgrades:u}),lens:1,cellRank:u.battery||0,mirrorRank:u.range||0,micRank:u.hearing||0,
    torch:'표준 반사경',camera:'표준 렌즈',photo:{distance:5,coverage:.1,visible:true,rarity:1}};
  if(!stock)s.hook('bench',spec);
  return spec;
}
function part(p,id) {
  const o=offer(p,id);
  return '<button data-buy="'+id+'" data-rank="'+o.n+'" '+(o.n===o.max||p[o.currency]<o.cost?'disabled':'')+'>'+
    esc(o.name)+' '+o.n+'/'+o.max+'　'+(o.n===o.max?'최대':o.cost+' '+o.currency.toUpperCase())+'</button>';
}
function bench(s,w) {
  const current=specs(s), base=specs(s,true), camera=w.mode==='camera';
  const rows=camera?[
    ['지향성 소리 구분',m=>m.micRank?10+m.micRank*5+' m':'미장착'],
    ['저장 가능한 방문 지점',m=>m.memory+'개'],
    ['시험 촬영 · 5 m, 화면 10%',m=>photoValue(m.photo)+'점']
  ]:[
    ['조사 거리',m=>n(24*m.range)+' m'],
    ['중심광 화각',m=>n(.72*m.cone*180/Math.PI)+'°'],
    ['완충 점등 시간',m=>n(100*m.battery/.6,0)+'초']
  ];
  return '<h2>장비 작업대　/　'+esc(camera?current.camera:current.torch)+'</h2>'+
    controls('torch','손전등',!camera)+controls('camera','캠코더',camera)+
    controls('stock',w.stock?'장착 상태 보기':'출고 상태 보기',w.stock)+
    controls('left','◀ 회전')+controls('right','회전 ▶')+canvas('마우스로 회전할 수 있는 '+(camera?'캠코더':'손전등'))+
    '<p>표시 중　'+(w.stock?'출고 상태':'장착 상태')+'　·　영구 장치와 장비 기준'+(camera?'':'　·　넓은 빛은 설비실에서 시선을 끈다.')+'</p>'+
    '<div class="grid">'+rows.map(([label,read])=>'<div>'+label+'<br>'+read(base)+' → <strong>'+read(current)+'</strong></div>').join('')+
    '</div>'+(camera?['hearing','memory']:['battery','range']).map(k=>part(s.p,k)).join('');
}
function archive(s) {
  const p=s.p, events=p.history.flatMap(r=>r.events.map(e=>({...e,level:r.level})));
  let html='<h2>조사 기록실　 /　현장 자료</h2><p>정산된 첫 발견 '+p.discoveries.length+'건　·　행동 분석 '+p.research+'/3</p>';
  for(const [i,level] of LEVELS.entries()) {
    const ev=events.filter(e=>e.level===i);
    const seen=i===2?ev.some(e=>e.type==='observe'):ev.some(e=>e.type==='encounter'||e.data?.subject===level.entity.kind)||p.history.some(r=>r.level===i&&r.outcome==='death');
    const count=k=>ev.filter(e=>e.type===k).length;
    if(!ev.length&&!p.archive.includes(i)&&!seen) continue;
    const photo=ev.filter(e=>e.type==='photo').sort((a,b)=>b.points-a.points)[0];
    html+='<details open><summary>0'+i+'　'+level.name+'　/　공간 '+count('room')+'　쪽지 '+count('note')+'　촬영 '+count('photo')+'</summary>'+
      (seen?'<h3>'+cases[i]+'</h3><p>'+(p.research>=[1,2,0,3][i]?research[i]:'행동 분석을 진행하면 다음 단서가 복구된다.')+'</p>':'')+
      (photo?'<p>대표 프레임　'+esc(photo.data.subject)+'　·　'+n(photo.data.distance)+' m　·　화면 '+n(photo.data.coverage*100)+'%</p>':'')+
      (p.caseNotes||[]).filter(e=>e.level===i).map(e=>'<blockquote>'+esc(e.text)+'</blockquote>').join('')+
      '</details>';
  }
  if(!events.length&&!p.archive.length)html+='<p>벽의 쪽지를 읽거나 X로 피사체를 촬영한 뒤 정산하면 기록이 남는다.</p>';
  if(p.rdOpen)html+=part(p,'research');
  return html;
}
function shelf(s,w) {
  const records=fragments.map((text,i)=>s.p.archive.includes(i)?{code:'CH 0'+(i+1),text,cover:i}:null);
  s.hook('reels',records);
  for(const entry of records)if(entry)s.hook('lore',entry);
  w.records=records;
  const reel=records[w.reel];
  const player=reel?'<div style="display:grid;grid-template-columns:31% 1fr;gap:18px;align-items:center;padding:12px;background:#080e0d;margin:12px 0;border:1px solid #5d6e63">'+
    '<img src="assets/tape-'+Number(reel.cover)+'.jpg" alt="" style="display:block;width:100%;max-height:158px;object-fit:cover;filter:saturate(.44)">'+
    '<div><strong data-time>▶ PLAY　'+esc(reel.code)+'</strong><p style="white-space:pre-wrap" data-transcript aria-live="polite"></p>'+controls('skip','전체 기록')+controls('stop','■ 정지')+'</div></div>':'';
  return '<h2>테이프 선반　/　복구 '+records.filter(Boolean).length+'편</h2>'+
    (reel?player:canvas('회수한 녹화 테이프'))+
    records.map((r,i)=>r?controls('tape-'+i,'▶ '+esc(r.code),w.reel===i):'<button disabled>CH 0'+(i+1)+' 미회수</button>').join('')+
    '<p>현장에서 붉은 불빛이 새는 테이프를 찾아 E로 복원한다.</p>';
}
function trophies(s,w) {
  const p=s.p, names={firstInvestigation:'첫 조사 완료',amber:'황동 명판'};
  s.hook('trophyLabels',names);
  const records=[...p.achievements,...p.cosmetics];
  if(p.archive.length===4&&!p.achievements.includes('chair'))records.push('네 번째 마이크');
  if(p.history.some(r=>r.grade==='SSS'))records.push('무결점 녹화');
  w.records=records.slice(-6);
  return '<h2>트로피 진열장　/　증거품 '+records.length+'점</h2>'+canvas('최근 획득한 기념패')+
    (records.length?'<p>최근 여섯 점까지 진열된다.</p><ol>'+records.map(k=>'<li>'+esc(names[k]||k)+'</li>').join('')+'</ol>':
    '<p>첫 조사로 기념패를 받는다. 각 구역의 원본 네 장을 모아 마지막 증거품을 회수하라.</p>');
}
const views={bench,archive,shelf,trophies};
function local(s) {
  if(s.workshop?.profile!==s.v.id){
    clear(s);
    s.workshop={profile:s.v.id,mode:'torch',stock:false,reel:-1};
  }
  return s.workshop;
}
function clear(s) {
  const w=s.workshop;
  if(!w)return;
  w.display?.dispose();w.display=null;
  clearInterval(w.timer);w.timer=w.skip=null;
}
function play(s,w,root) {
  const reel=w.records[w.reel], target=root.querySelector('[data-transcript]'), clock=root.querySelector('[data-time]');
  const lines=reel.text.split('\n').filter(Boolean);
  let elapsed=0;
  function tick() {
    const complete=elapsed>=lines.length*2;
    target.textContent=lines.slice(0,1+Math.floor(elapsed/2)).join('\n');
    clock.textContent=(complete?'■ STOP':'▶ PLAY')+'　'+reel.code+'　00:00:'+String(elapsed).padStart(2,'0');
    if(complete)clearInterval(w.timer);
    elapsed++;
  }
  tick();w.timer=setInterval(tick,1000);
  w.skip=()=>{elapsed=lines.length*2;tick();};
}
export const workshop={
  defaults:()=>({caseNotes:[]}),
  validate(p) {
    if(p.caseNotes!==undefined&&(!Array.isArray(p.caseNotes)||p.caseNotes.some(e=>typeof e?.text!=='string'||!LEVELS[e.level])))throw Error('조사 자료 손상');
  },
  take(s,item) {
    if(item.type==='note'&&!s.a.caseNotes?.some(e=>e.text===item.text)) (s.a.caseNotes??=[]).push({level:s.a.level,text:item.text});
  },
  settled(s,p,a) {
    p.caseNotes??=[];
    for(const note of a.caseNotes||[])if(!p.caseNotes.some(e=>e.text===note.text))p.caseNotes.push(note);
  },
  tabs(s,out) { Object.assign(out,tabs); },
  view(s,page) { if(Object.hasOwn(views,page))return views[page](s,local(s)); },
  bind(s,page,root) {
    clear(s);
    if(!Object.hasOwn(views,page)) {if(s.workshop)s.workshop.reel=-1; return;}
    const w=local(s), target=root.querySelector('[data-instrument]');
    if(target)w.display=display(target,specs(s,w.stock),page==='bench'?w.mode:page,w.records);
    if(root.querySelector('[data-transcript]'))play(s,w,root);
    else w.reel=-1;
  },
  click(s,button) {
    const key=button.dataset.work;
    if(!key)return;
    const w=local(s);
    if(key==='left'||key==='right') {w.display?.turn(key==='left'?-1:1);return true;}
    if(key==='skip') {w.skip();return true;}
    s.g.wakeAudio();
    if(key.startsWith('tape-')){
      w.reel=Number(key.slice(5));s.g.audio.sfx.tapeInsert();
    }else{
      if(key==='stock')w.stock=!w.stock;
      if(key==='stop')w.reel=-1;
      if(key==='camera'||key==='torch')w.mode=key;
      s.g.audio.sfx.click();
    }
    s.ui.open(s.ui.page);
    return true;
  },
  purchased(s) { if(s.ui.page==='bench'&&s.workshop?.stock){s.workshop.stock=false;s.ui.open('bench','교체 완료');} },
  closed(s) {clear(s);if(s.workshop)s.workshop.reel=-1;}
};
