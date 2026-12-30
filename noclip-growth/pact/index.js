import {defaults,validate,prepare,taint,restore,checkpoint,cleanse,phase,phases,obscure} from './rules.js';
import {event} from '../economy/index.js';
const meter=(name,n,tint)=>'<div style="border-top:1px solid #586c60;padding:12px 0"><b>'+name+'　'+n+' / 100</b><div style="margin:8px 0;height:8px;background:#060908"><div style="height:100%;width:'+n+'%;background:'+tint+'"></div></div></div>';
const button=(id,label,disabled=false,chosen=false)=>'<button data-pact="'+id+'" aria-pressed="'+chosen+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
function display(p){
 const n=phase(p.corruption),next=phases[n+1];
 return '<h2>살아남을수록, 당신은 이곳에 가까워진다.</h2><div class="grid">'+meter('오염도',p.corruption,'#ec906e')+meter('인간성',p.humanity,'#a9d7c4')+'</div>'+
 '<h3>'+String(n).padStart(2,'0')+'　/　'+phases[n][1]+'</h3><p>'+phases[n][2]+'</p>'+
 (next?'<p>다음 변화　'+next[0]+' · '+next[1]+'　'+next[2]+'</p>':'')+
 '<p>되감기·노클립·두 번째 기회·금지된 프레임은 발동마다 오염 +10. 두 번째 기회는 치명타 때 자동 발동합니다. 일반 성장과 재시도에는 대가가 없습니다.</p>'+
 (p.risk.original?'<output>원본 테이프에서는 오염과 서약 효과를 해제합니다.</output>':'')+
 '<h3>정화 필름　 /　'+p.clearance+'장</h3><p>쪽지 두 장, 방 세 곳, 비밀 공간 중 하나를 조사하고 생환하면 한 장. 계약 성공 시 한 장 추가. 정화 한 번에 오염 −25, 인간성 +3. 오염이 사라지면 동화 능력도 해제됩니다.</p>'+
 button('purify','필름 한 장 사용　→　오염 '+Math.max(0,p.corruption-25),!p.clearance||!p.corruption)+
 '<h3 style="margin-top:20px">네 번째 마이크　/　다음 녹화의 서약</h3><p>쪽지를 읽고 탈출하면 선택이 반영됩니다. 다른 녹음을 덮더라도 수집 기록은 보존됩니다.</p>'+
 '<div class="grid">'+button('none','기록을 그대로 둔다',false,p.oath==='none')+button('keep','타인의 음성을 지킨다<br>출발 전력 −20 · 인간성 +10',false,p.oath==='keep')+
 button('erase','남은 음성을 덮어 쓴다<br>인간성 −12 · 100 CR',false,p.oath==='erase')+'</div>'+
 (p.darkRecord?'<blockquote>이면의 녹음　/　314호가 빈 뒤에도 사람의 무게가 의자에 남았다.</blockquote>':'');
}
export const pact={
 defaults,validate,
 tabs(s,tabs){tabs.pact='오염 · 정화'},
 view(s,page){if(page==='pact')return display(s.p)},
 setup(s,a){prepare(s.p,a)},
 begin(s,resume){
  const {a,g}=s;
  if(a.corruption==null)prepare(s.p,a);
  if(!resume&&a.oath==='keep')g.player.flashlight.battery=Math.max(1,g.player.battery-20);
 },
 taint(s,p,n){taint(p,n)},
 forbidden(s,id){
   const {a}=s;if(!a||a.original)return;
   taint(a,10);
   a.forbidden??=[];a.forbidden.push(id);
   s.g.hud.message('금지된 신호  /  오염 '+a.corruption+' · '+phases[phase(a.corruption)][1],3);
 },
 secretRecord(s,a){
   if(!a||a.original||a.corruption<50||a.darkRecord)return;
   a.darkRecord=true;
   if(!s.p.darkRecord)event(a,'secret','이면의 녹음');
 },
 lore(s,fragment){
   if(s.p.corruption>=75&&!s.p.risk.original&&!s.readClear)fragment.text=obscure(fragment.text);
 },
 checkpoint(s,p,a){checkpoint(p,a)},
 beforeSettle(s,p,a,outcome){restore(p,a,outcome==='escape')},
 settled(s,p,a,r){if(a.pactResult)r.pact=a.pactResult},
 status(s,lines){if(s.a.corruption)lines.push('오염 '+s.a.corruption)},
 extra(s,page,rows){
   const {p,r}=s;
   if(page==='home'&&!p.active&&(p.corruption||p.oath!=='none'))rows.push('<p>오염 '+p.corruption+'　/　인간성 '+p.humanity+'　·　'+({keep:'보존 서약 · 출발 전력 −20',erase:'덮어쓰기 · 쪽지 생환 시 인간성 −12',none:'서약 없음'})[p.oath]+'</p>');
   if(page==='report'&&r?.pact){
     const q=r.pact;
     if(q.strips||q.spent||q.healed||q.gain)rows.push('<p>정화 필름 +'+q.strips+'장　·　오염 '+q.corruption+'　·　인간성 '+q.humanity+'</p>');
   }
   if(['collection','shelf'].includes(page)&&p.corruption>=75&&!p.risk.original)
     rows.unshift(button('read',s.readClear?'왜곡 재현':'원본 판독 · 왜곡 해제'));
 },
 async click(s,el){
   const cmd=el.dataset.pact;if(!cmd)return;
   if(cmd==='read'){s.readClear=!s.readClear;s.ui.open(s.ui.page);return true}
   el.disabled=true;
   await s.v.tx(crypto.randomUUID(),p=>{
     if(p.active)throw Error('녹화 중 변경할 수 없습니다.');
     if(cmd==='purify')cleanse(p);else p.oath=cmd;
   });
   s.g.audio?.sfx.click();s.ui.open('pact',cmd==='purify'?'필름 세척 완료':'서약을 기록했습니다');
   return true;
 }
};
