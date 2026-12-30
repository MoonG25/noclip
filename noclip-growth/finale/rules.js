// NOCLIP 성장판 · 승강기가 닫힌 순간의 기록과 마지막 선택. 정산과 별도다.
export const defaults=()=>({conclusions:[]});
export const paths={
  hidden:['숨은 복구','네 번째 귀환자','내가 의자에 놓인 마이크를 집자 네 번째 채널에서 내 숨소리가 지워졌다.','03:16　교문을 나서는 네 사람이 한 프레임 안에 들어왔다.'],
  freedom:['해방','바깥의 공기','마이크를 의자에 두고 맨손으로 문을 밀었다.','처음으로 복도 끝에서 바람이 불었다. 누군가 뒤에서 내 이름을 한 번만 불렀다.'],
  return:['귀환','열리지 않은 층','승강기가 지상에 멎었다. 귀에 감긴 전선을 풀면 숨이 막힌다.','집 앞에 도착한 뒤에도 표시등에는 314가 남았다.'],
  assimilate:['동화','네 번째 마이크','문이 열리는 동안 나는 조금씩 방 안의 소리가 되었다.','다음 촬영팀이 들어온다. 그들이 도망칠 때 내 목소리가 출구를 가리킨다.'],
  echo:['잔류','빈 의자의 주인','세 사람이 먼저 가도록 버튼을 눌렀다. 문이 닫히자 벽이 내 등을 받쳤다.','방에서 나는 아직 낯선 소리다. 의자를 끌 때만 사람이었던 때가 생각난다.']
};
export function threshold(p) {
  return {corruption:p.corruption??0,humanity:p.humanity??60,channels:p.archive?.length??p.channels??0,
    darkRecord:!!p.darkRecord,finalContract:!!p.finalContract};
}
export function resolveEnding(p,choice) {
  const {corruption:c,humanity:h,channels,finalContract}=threshold(p);
  if(choice==='assimilate')return c>=60||h<40?'assimilate':'echo';
  if(choice!=='return')throw Error('선택 기록 오류');
  if(c<=20&&h>=80&&channels===4&&finalContract)return 'hidden';
  return c<=40&&h>=60?'freedom':'return';
}
export const finalTape=r=>!!r&&r.level===3&&r.outcome==='escape'&&!r.original;
export function choose(p,id,choice) {
  const prior=p.conclusions.find(row=>row.id===id);
  if(prior)return prior;
  const r=p.history.find(row=>row.id===id);
  if(p.active||p.receipt!==id||!finalTape(r))throw Error('설비실을 생환한 뒤 선택하세요.');
  const data=threshold(r.threshold??p);
  const cut={...data,id,choice,path:resolveEnding(data,choice)};
  p.conclusions.push(cut);
  return cut;
}
export function validate(p){
  p.conclusions??=[];
  const range=v=>Number.isFinite(v)&&v>=0&&v<=100;
  const safe=row=>range(row.corruption)&&range(row.humanity)&&[0,1,2,3,4].includes(row.channels)&&
    typeof row.finalContract==='boolean'&&typeof row.darkRecord==='boolean';
  if(!Array.isArray(p.conclusions)||new Set(p.conclusions.map(x=>x.id)).size!==p.conclusions.length||
     !p.conclusions.every(x=>typeof x.id==='string'&&safe(x)&&x.path===resolveEnding(x,x.choice))||
     p.history.some(r=>r.threshold&&!safe(r.threshold)))throw Error('결말 기록이 손상되었습니다.');
}
