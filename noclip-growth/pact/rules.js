// Channel 04 · only explicit choices incur a cost. Never mutate evidence text.
export const defaults=()=>({corruption:0,humanity:60,darkRecord:false,oath:'none',clearance:0});
export const phases=[
 [0,'잔류 신호','금지 능력을 쓰지 않으면 오염되지 않습니다.'],
 [25,'색소 침착','소매와 손에 어두운 자국이 남고 숨소리가 달라집니다.'],
 [50,'관절 이상','손가락과 그림자에 변화가 생기고 이면 구획이 보입니다.'],
 [75,'기억 혼선','기록실과 선반의 일부 문자가 흐려집니다. 기록 원본은 보존됩니다.'],
 [100,'동화 임계','신체 변화가 멎습니다. 정화와 귀환은 계속 가능합니다.']
];
const clamp=n=>Math.min(100,Math.max(0,n));
export const phase=n=>Math.floor(clamp(n)/25);
const bounded=n=>Number.isInteger(n)&&n>=0&&n<=100;
export function validate(p){
 if(p.corruption===undefined)Object.assign(p,defaults());
 if(!bounded(p.corruption)||!bounded(p.humanity)||!Number.isSafeInteger(p.clearance)||p.clearance<0||
    !['none','keep','erase'].includes(p.oath)||typeof p.darkRecord!=='boolean'||
    (p.active?.corruption!=null&&!bounded(p.active.corruption)))throw Error('노출 기록 확인 필요');
}
export function taint(p,n){
 p.corruption=clamp(p.corruption+n);
 if(!p.corruption)p.aspect=null;
}
export function cleanse(p){
 if(p.active||!p.clearance||!p.corruption)throw Error('정화 필름이 필요합니다.');
 p.clearance--;taint(p,-25);
 p.humanity=clamp(p.humanity+3);
}
export function prepare(p,a){
 a.corruption=a.original?0:p.corruption;
 a.humanity=p.humanity;
 a.oath=a.original?'none':p.oath;
 a.previousTaint=a.corruption;
}
export function checkpoint(p,a){
 if(!a.original&&a.corruption!=null)p.corruption=a.corruption;
 if(a.darkRecord)p.darkRecord=true;
}
export function restore(p,a,win){
 if(a.original||a.corruption==null)return;
 checkpoint(p,a);
 const before=p.humanity,old=p.corruption;
 const count=t=>a.events.filter(e=>e.type===t).length;
 let strips=0;
 if(win){
   if(count('note')>=2||count('room')>=3||count('secret'))strips++;
   if(a.contractResult?.passed)strips++;
   if(a.survivor===210&&a.jobs?.id==='personal'&&a.contractResult?.passed)taint(p,-15);
   if(a.oath==='keep'&&count('note'))p.humanity=clamp(p.humanity+10);
   if(a.oath==='erase'&&count('note')){
     p.humanity=clamp(p.humanity-12);a.fixedCR=(a.fixedCR||0)+100;
   }
   if(a.darkRecord&&!p.returnedVoice){p.returnedVoice=true;p.humanity=clamp(p.humanity+5)}
 }
 p.clearance+=strips;
 a.pactResult={strips,gain:p.humanity-before,spent:old-a.previousTaint,healed:old-p.corruption,corruption:p.corruption,humanity:p.humanity};
}
export function obscure(text){
 return text.replace(/[가-힣]{3,}/g,word=>word[0]+'▒'.repeat(word.length-2)+word.at(-1));
}
