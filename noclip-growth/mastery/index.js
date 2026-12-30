import {defaults,validate,improve,prestige,deepOpen,deepTheme} from './rules.js';
import {unlockTape,unlockTitle} from '../collection/records.js';
import {catalog} from '../skills/catalog.js';
import {rig} from './deep.js';
const tag=key=>{const [kind,id]=key.split('-');return kind==='crew'?'생존자 '+id:kind==='tape'?'테이프 0'+id:catalog[id]?.name??'능력'};
function panel(p){
 const m=p.mastery;
 return '<h2>심층 기록　/　숙련 '+Object.values(m.marks).filter(k=>k>=6).length+'건</h2>'+
 '<p>유효 조사 +1, 탈출 +2　·　6점마다 첫 1회 생존자와 사용 능력은 2 RD, 테이프는 1 TF</p>'+
 '<details><summary>세부 숙련도</summary>'+Object.entries(m.marks).map(([k,n])=>tag(k)+'　'+n+' / 6　'+(n>=6?'✓':'')+'<br>').join('')+'</details>'+
 '<h3>SSS 복원 도전　 /　목표 점수로 생환</h3><div class="grid">'+[0,1,2,3].map(i=>{
   const b=m.best[i];
   return '<div>0'+i+'　'+(m.sss.includes(i)?'◆ SSS':b?'최고 '+b.score+'점 · '+Math.max(0,b.goal-b.score)+'점 더'+(b.win?'':' / 생환 필요'):'미조사')+'</div>';
 }).join('')+'</div><h3>B 314　/　수직 기록실</h3><p>03 생환과 3,000 XP 필요　·　넓은 설비실 심층부에 기록된 별도 테이프. 차단기 세 곳과 정상등을 찾아라.</p>'+
 '<button data-master="deep" '+(!deepOpen(p)||p.risk.original?'disabled':'')+' aria-pressed="'+m.deep+'">심층 테이프 '+(m.deep?'해제':'선택')+'</button>'+
 '<p>DREAD 이상 생환 시 음화 외형, 심층 기록관 칭호, 승강기 VHS, 특수 장비 해금</p>'+
 (p.cosmetics.includes('negative')?'<button data-master="optic" aria-pressed="'+m.optic+'">적외선 렌즈　·　소등 시 촬영 면적 +25%, 점등 시간 −10%</button>':'')+
 '<h3>프레스티지　'+m.prestige+'</h3><p>'+p.xp+' / '+m.threshold+' XP · 영구 수치 강화 전부를 초기화하고 3·4번 슬롯을 해제합니다. 재화, XP, 장비, 소모품, 능력과 수집 기록을 보존하고 칭호와 5 TF를 받습니다. 저장 관리에서 직전 전환 백업을 불러올 수 있습니다.</p>'+
 '<button data-master="prestige" '+(p.xp<m.threshold?'disabled':'')+'>백업 후 프레스티지</button>';
}
export const mastery={
 defaults,validate,
 tabs(s,tabs){tabs.mastery='심층 · 숙련'},
 view(s,id){if(id==='mastery')return panel(s.p)},
 async click(s,el){
  const cmd=el.dataset.master;if(!cmd)return;
  const k=s.p.mastery.prestige;
  if(cmd==='prestige'&&!confirm('영구 수치 강화를 전부 초기화하고 3·4번 휴대 칸을 해제합니다. 현재 기록을 백업하고 진행할까요?'))return true;
  await s.v.tx(cmd==='prestige'?'prestige:'+k:crypto.randomUUID(),p=>{
    if(p.active)throw Error('녹화 진행 중');
    if(cmd==='prestige'){prestige(p,k);unlockTitle(p,'귀환 '+(k+1)+'기')}
    if(cmd==='optic'&&p.cosmetics.includes('negative'))p.mastery.optic=!p.mastery.optic;
    if(cmd==='deep'&&deepOpen(p))p.mastery.deep=!p.mastery.deep;
  });
  if(cmd==='deep'&&s.p.mastery.deep)s.index=3;
  s.ui.open('mastery',cmd==='prestige'?'전환 완료 · 전환 전 백업 저장됨':'장착 상태 저장됨');
  return true;
 },
 setup({p},a){
   a.deep=!!(a.level===3&&!a.original&&p.mastery.deep&&deepOpen(p));
   a.optic=!a.original&&p.mastery.optic&&p.cosmetics.includes('negative');
 },
 theme(s,t){if(s.a.deep)deepTheme(t)},
 begin(s){if(s.a.deep)rig(s)},
 dispose(s){s.deepRig?.();s.deepRig=null},
 effects(s,m){if(s.a.optic)m.battery*=.9},
 camera(s,d){if(s.a.optic&&!s.g.player.flashOn)d.coverage=Math.min(1,d.coverage*1.25)},
 settled(s,p,a,r){
   improve(p,a,r);r.deep=a.deep;
   if(r.outcome==='escape'&&['DREAD','NIGHTMARE','HELL','NOCLIP'].includes(a.difficulty)){
     if(!p.cosmetics.includes('negative'))p.cosmetics.push('negative');
     unlockTape(p,'deep');unlockTitle(p,'심층 기록관');
   }
 },
 extra(s,page,rows){
   if(page==='home'&&s.index===3&&s.p.mastery.deep&&!s.p.risk.original)rows.unshift('<p>◆ B 314　수직 기록실 선택됨</p>');
   if(page==='report'&&s.r?.mastered?.length)rows.push('<h3>숙련 완료　'+s.r.mastered.map(tag).join(' · ')+'</h3>');
 }
};
