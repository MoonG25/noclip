// NOCLIP 성장판 · 영구 수집 대장, 실종자 기록, 개인 통계
import { LEVELS } from '../../src/data/levels/index.js';
import { skins } from '../crew/roster.js';
import { defaults, validate, recordAnomaly, settleCollection, fieldGuide, missing, actors, scenes,
  catalogReport, badge, reels, totals, anomalyTypes, phenomenon } from './records.js';

const pages={field:'행동 도감',places:'공간과 이상',people:'실종자',awards:'업적과 칭호',stats:'통계 및 소실'};
const esc=value=>String(value??'').replace(/[<>&"']/g,'');
const jump=(id,label)=>'<button data-tabid="'+id+'">'+label+'</button>';
const tiny=text=>'<small style="display:block;letter-spacing:.09em;color:#abcdbb">'+text+'</small>';
const sheet=html=>'<div style="border:1px solid #52665a;padding:14px;background:#09110f94">'+html+'</div>';
const heading=text=>'<h3 style="margin-top:.85em">'+text+'</h3>';
const mark=bool=>bool?'◆ ':'◇ ';
const nameOf=k=>fieldGuide[k][0];

function guide({p}) {
  const t=p.collection;
  return heading('현장 관찰　/　행동 분석 '+p.research+'단계')+
    '<div class="grid">'+actors.flatMap((actor,i)=>{
      if(!actor)return [];
      const found=t.actors.includes(actor), variant=t.variants.includes(actor);
      const card='<div style="height:85px;margin:-14px -14px 12px;background:linear-gradient(0deg,#0c1513,#0c15131a),url(assets/tape-'+i+'.jpg) center 42% / cover;filter:saturate(.45)"></div>'+
        tiny('TAPE 0'+i+'　/　'+LEVELS[i].name)+'<h3>'+mark(found)+(found?nameOf(actor):'미확인 개체')+'</h3>';
      if(!found)return [sheet(card+'<p>조우 후 정산하거나 유효 프레임을 남기세요.</p>')];
      return [sheet(card+fieldGuide[actor].slice(1,2+p.research).map(line=>'<p>'+line+'</p>').join('')+
        (p.research<3?tiny('행동 분석 '+(p.research+1)+'단계에서 다음 단서 복구'):'')+
        (t.elite.includes(actor)?tiny('강화 개체 확인'):'')+
        (variant?'<strong>갈퀴 '+nameOf(actor)+'</strong><p>머리 위 검은 돌기 세 개의 끝만 희게 빛난다.</p>':
          tiny('갈퀴 변종 미확인')))];
    }).join('')+'</div><p>02 풀룸은 안전 구역이다. 원본의 파형을 조사한다.</p>'+
    jump('archive','쪽지와 연구')+' '+jump('shelf','VHS 재생')+' '+jump('trophies','진열장');
}
function places({p}) {
  const t=p.collection;
  return heading('공간 지문')+'<div class="grid">'+LEVELS.map((lv,i)=>{
    const room=t.places.includes(i+':room'),secret=t.places.includes(i+':secret');
    const count=p.discoveries.filter(k=>k.startsWith(i+':room:')).length;
    return sheet(tiny('TAPE 0'+i)+'<b>'+lv.name+'</b><p>'+mark(room)+'방 '+count+'곳<br>'+mark(secret)+'폐쇄 구획</p>');
  }).join('')+'</div>'+heading('이상 현상')+
    '<p>'+anomalyTypes(t).map(({label,found})=>mark(found)+label).join('　')+'</p>'+
    '<p>감지된 소리와 공간 변화, 폴라로이드의 이중 노출, 손상된 VHS의 잔상을 기록한다.</p>'+
    t.witness.map(e=>'<div>0'+e.level+'　'+esc(phenomenon(e.id))+'　/　SEED '+Number(e.seed)+'</div>').join('');
}
function people(s) {
  return heading('사건 96–1015　/　조각난 진술')+
    missing.map(([clock,name,hint,text],i)=>{
      const found=s.p.collection.people.includes(i);
      const fragment={text};
      if(found)s.hook('lore',fragment);
      return '<div style="padding-left:16px;border-left:2px solid '+(found?'#e6b879':'#384d44')+'">'+
        tiny(clock+'　/　'+(found?name:'판독 불가'))+'<p>'+(found?esc(fragment.text):esc(hint))+'</p></div>';
    }).join('')+jump('shelf','관련 테이프 재생');
}
function achievements({p}) {
  const c=p.collection;
  return heading('신분증 칭호')+
    c.titles.map((title,i)=>'<button data-designation="'+i+'" aria-pressed="'+(title===p.title)+'">'+esc(title)+'</button>').join(' ')+
    heading('업적과 지급 이력')+
    Object.entries(badge).map(([key,[name,goal,title,tape]])=>{
      const receipt=c.rewards.find(e=>e.key===key);
      return '<details><summary>'+mark(receipt)+name+'　·　'+goal+'</summary><p>칭호　'+title+
        (tape?'　/　VHS '+reels[tape].code:'')+'</p>'+
        (receipt?tiny('지급 완료　'+esc(receipt.attempt)):'미달성')+'</details>';
    }).join('')+heading('의상과 필터')+
    skins(p).map(k=>'<div>'+mark(k.owned)+k.name+'　·　'+k.condition+'</div>').join('');
}
function stats({p}) {
  const x=totals(p.history),c=p.collection;
  return heading('누적 탐사')+
    '<p>'+Math.round(x.distance)+' m 이동　 ·　'+Math.floor(x.seconds/60)+'분 '+Math.floor(x.seconds%60)+'초 생존　·　회피 '+x.evades+'회　·　생환 '+x.wins+'회</p>'+
    heading('소실된 마지막 프레임　/　'+c.deaths.length+'종')+
    '<p>정지 기록만 보관한다. 연출 수집은 선택 사항이다.</p><div class="grid">'+
    Object.entries(scenes).map(([key,variants])=>sheet('<h3>'+nameOf(key)+'　'+(x.losses[key]||0)+'회</h3>'+
      variants.map((label,i)=>'<p>'+(c.deaths.includes(key+':'+i)?'◆ '+label:'◇ 미확인')+'</p>').join(''))).join('')+'</div>';
}
const sections={field:guide,places,people,awards:achievements,stats};
export function view(s,page) {
  if(page!=='collection')return;
  const r=catalogReport(s.p),section=s.codexPage||'field';
  return '<h2>수집 대장　/　'+r.percent+'%　<small>'+r.n+' / '+r.total+'</small></h2>'+
    '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px 16px;margin-bottom:18px">'+
    r.groups.map(row=>'<div>'+row.label+'　'+row.n+'/'+row.total+'<div style="background:#31423c;height:4px"><div style="width:'+row.percent+
      '%;height:4px;background:#ffbd73"></div></div></div>').join('')+'</div>'+
    (s.p.collection.complete?'<output>원본 대조 완료　·　복원 책임자 칭호와 무삭제 테이프를 받았습니다.</output>':'')+
    Object.entries(pages).map(([id,name])=>'<button data-codex="'+id+'" aria-pressed="'+(id===section)+'">'+name+'</button>').join(' ')+
    sections[section](s)+'<p style="margin-top:16px">채널 4편과 추가 VHS 3편을 포함한다. 시즌 기록, 사망 연출과 완성 보상은 집계에서 제외한다.</p>';
}
async function click(s,el) {
  if(el.dataset.codex){
    s.codexPage=el.dataset.codex;
    s.ui.open('collection');
    return true;
  }
  if(el.dataset.designation===undefined)return;
  const title=s.p.collection.titles[+el.dataset.designation];
  await s.v.tx(crypto.randomUUID(),p=>{
    if(!p.collection.titles.includes(title))throw Error('획득하지 않은 칭호');
    p.title=title;
  });
  s.ui.open('collection','칭호 변경　/　'+title);
  return true;
}
export const collection={
  defaults,validate,view,click,
  tabs(s,tabs){tabs.collection='수집 대장';},
  tick({a,g}) {
    const c=g.recording?.current;
    if(c?.began&&a.prevEvent!==c.spec.id){recordAnomaly(a,c.spec.id);a.prevEvent=c.spec.id;}
  },
  settled(s,p,a,r){settleCollection(p,a,r);},
  reels({p},list){for(const id of p.collection.tapes)list.push({...reels[id]});},
  trophyLabels(s,names){
    for(const [key,[name]] of Object.entries(badge))names[key]=name;
    names.negative='심층 은염 장갑';
  },
  extra({r},page,rows){
    if(['archive','shelf','trophies','identity'].includes(page))rows.push(jump('collection','수집 대장 열기'));
    if(page==='report'&&r?.awards?.length)rows.push(heading('새 기록　'+r.awards.map(id=>badge[id]?.[0]).filter(Boolean).join(' · '))+jump('collection','지급 이력 확인'));
  },
};
