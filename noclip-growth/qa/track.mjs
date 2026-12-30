// Rebuild cumulative trace from local brief. Store only IDs and short feature labels.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const dir=fileURLToPath(new URL('../',import.meta.url)), n=Number(process.argv[2]);
const groups=[
 [131,145,1,'economy/index.js · field.js · session.js','economy/economy.test.js · qa/stage1.mjs'],
 [146,155,1,'economy/config.js · economy/views.js · economy/index.js','economy/economy.test.js · qa/stage1.mjs'],
 [156,170,1,'economy/config.js · ../src/player/player.js · ../src/game/simulation.js · field.js','economy/economy.test.js · qa/stage1.mjs · qa/evidence.mjs'],
 [296,299,1,'vault/index.js · vault/schema.js · vault/profiles.js','vault/vault.test.js'],
 [300,302,1,'online/client.js · online/server.mjs · online/verify.mjs','online/online.test.mjs'],
 [303,304,1,'vault/index.js · vault/schema.js','vault/vault.test.js'],
 [305,305,1,'economy/simulate.mjs','economy/BALANCE.md · economy/growth.json'],
 [306,309,1,'session.js · ui.js · terminal.js','qa/stage1.mjs · online/online.test.mjs'],
 [310,310,1,'economy/simulate.mjs','economy/BALANCE.md · economy/growth.json'],
 [171,180,2,'skills/catalog.js · skills/index.js','skills/skills.test.js · qa/stage2.mjs'],
 [181,200,2,'skills/runtime.js · skills/space.js','skills/skills.test.js · qa/stage2.mjs'],
 [281,282,2,'lab/ · ui.js','qa/stage2.mjs'],
 [283,285,2,'workshop/ · terminal.js · economy/views.js','qa/stage2.mjs'],
 [286,286,2,'contracts/index.js · ui.js','qa/stage2.mjs · qa/stage3.mjs'],
 [287,289,2,'workshop/index.js · lab/room.js','qa/stage2.mjs'],
 [290,291,2,'lab/room.js','qa/stage2.mjs'],
 [292,292,2,'crew/index.js · terminal.js','qa/stage2.mjs · crew/verify.mjs'],
 [293,295,2,'ui.js · terminal.js · ../src/ui/menu.js','qa/stage1.mjs · qa/stage2.mjs'],
 [211,225,3,'gear/catalog.js · gear/runtime.js · gear/index.js','gear/gear.test.js · gear/check.mjs · qa/stage3.mjs'],
 [226,240,3,'expedition/rules.js · expedition/index.js','expedition/expedition.test.js · qa/stage3.mjs'],
 [241,250,3,'contracts/rules.js · contracts/index.js','contracts/contracts.test.js · qa/stage3.mjs · qa/evidence.mjs'],
 [201,210,4,'crew/roster.js · crew/runtime.js · crew/costume.js','crew/verify.mjs · qa/stage4.mjs'],
 [251,259,4,'risk/rules.js · risk/field.js · risk/echo.js','risk/risk.test.js · qa/routes.mjs · qa/stage4.mjs'],
 [260,264,4,'mastery/index.js · mastery/rules.js · mastery/deep.js','mastery/mastery.test.js · qa/stage4.mjs · qa/routes.mjs'],
 [265,265,4,'risk/rules.js · session.js','risk/risk.test.js · qa/stage4.mjs'],
 [266,276,4,'collection/records.js · collection/index.js · risk/field.js','collection/collection.test.js · qa/stage4.mjs'],
 [277,279,4,'crew/roster.js · crew/costume.js','crew/verify.mjs'],
 [280,280,4,'collection/records.js','collection/collection.test.js · collection/check.mjs'],
 [311,312,5,'pact/rules.js · pact/index.js','pact/pact.test.js · qa/stage5.mjs'],
 [313,313,5,'mutation/body.js · mutation/index.js','mutation/mutation.test.js · mutation/verify.mjs · qa/stage5.mjs'],
 [314,315,5,'assimilation/index.js · assimilation/runtime.js','assimilation/assimilation.test.js · qa/stage5.mjs'],
 [316,317,5,'pact/index.js · pact/rules.js','pact/pact.test.js · qa/stage5.mjs'],
 [318,318,5,'mutation/annex.js · mutation/index.js','mutation/verify.mjs · qa/stage5.mjs'],
 [319,320,5,'finale/index.js · finale/rules.js · finale/elevator.js','finale/finale.test.js · finale/check.mjs · qa/stage5.mjs · qa/evidence.mjs']
];
const spec=readFileSync(process.argv[3]||dir+'spec.md','utf8');
const needs={
  131:'신규 녹화와 현장 사건',146:'정산 지갑',156:'강화 구입 후 출발',
  296:'브라우저 저장소',300:'로컬 API와 별도 동의',303:'거래 ID와 버전',305:'모의 정산',
  306:'정산 이력과 프로필',310:'고정 시드',171:'선행 능력과 재화',181:'장착과 발동 조건',
  281:'타이틀에서 준비실 진입',283:'준비실과 상점',286:'계약 게시판',287:'작업대',
  290:'3D 준비실',292:'준비실과 생존자 선택',293:'출발 또는 정산',
  211:'작업대와 휴대 슬롯',226:'연속 탐사 또는 하강',241:'의뢰 조건에 맞는 녹화',
  201:'생존자별 합류 조건',251:'준비실 위험 설정',260:'숙련 목표별 XP 또는 탈출',
  265:'원본 모드',266:'발견·조우·정산',277:'생존자별 의뢰',280:'상시 도감 완성',
  311:'금지 능력 또는 기억 선택',313:'오염 단계',314:'동화 동의 또는 금지 능력',
  316:'오염과 정화 필름',318:'오염 50 이상',319:'설비실 탈출 후 선택'
};
let text='# 제4채널 검증 대장\n\n각 행의 검증은 해당 모듈의 회귀 시험 묶음이다. 개별 감각 효과는 구현 검토를 포함한다. 루트 게임에서 통합 검증했다. 300~302는 로컬 서버 기준이며 외부 운영 서비스는 연결하지 않았다.\n\n| ID | 기능 | 단계 | 선행 조건 | 구현 | 검증 | 원본 · 검증 | 남은 의존성 |\n|---|---|---|---|---|---|---|---|\n';
const used=new Set();
for(const [,num,desc] of spec.matchAll(/^- \[ \] (\d+) (.+)$/gm)){
 const id=+num, group=groups.find(([lo,hi])=>id>=lo&&id<=hi);
 if(!group||group[2]>n)continue;
 if(used.has(id))throw Error('duplicate');used.add(id);
 const [, ,step,src,tests]=group;
 text+='| '+id+' | '+desc.replaceAll('|','/')+' | '+step+' | '+needs[group[0]]+' | '+src+' | '+tests+' | 원본 통합 완료 · 묶음 통과 | '+(id>=300&&id<=302?'운영 인증·호스팅':'없음')+' |\n';
}
for(const [, ,step,src,tests] of groups)if(step<=n){
  for(const item of (src+' · '+tests).split(' · '))if(!existsSync(dir+item))throw Error('Missing '+item);
}
if(n===5&&(used.size!==190||Math.min(...used)!==131||Math.max(...used)!==320))throw Error(String(used.size));
writeFileSync(dir+'TRACE.md',text);
console.log(used.size,'features recorded');
