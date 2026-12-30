// NOCLIP 성장판 · 선수 명부, 의상과 고유 능력의 원본 수치.
export const roster = {
  201:{name:'촬영기사',xp:0,color:0x837457,voice:.91,breath:.95,
    story:'승강기를 찍다 손에서 카메라를 놓쳤다.',clue:'마지막 프레임 아래에는 누군가의 발이 남아 있다.',
    mods:{battery:1.08,regen:.97},help:'촬영 비중 +10% · 점등 +8% / 체력 회복 −3%',
    fit:'망원 렌즈 · 촬영 비중 추가 +6%',part:'lens'},
  202:{name:'육상선수',xp:1200,color:0xc95a36,voice:1.07,breath:.79,
    story:'마지막 계주에서 빈 교실로 배턴을 넘겼다.',clue:'승강기 벨과 결승선의 종은 같은 소리다.',
    mods:{sprint:1.08,regen:1.16,noise:1.17},help:'질주 +8% · 회복 +16% / 발소리 +17%',
    fit:'운동화 · 최대 체력 +7%',part:'shoe',bonus:{stamina:1.07}},
  203:{name:'전기기사',xp:1800,color:0xd7a732,voice:.94,breath:1.19,
    story:'무전기를 내려놓고 314호의 단선을 확인하러 갔다.',clue:'차단기 세 개로 네 번째 회로가 닫힌다.',
    mods:{interaction:.67,battery:1.18,walk:.94},help:'스캔·복전 대기 −33% · 점등 +18% / 걷기 −6%',
    fit:'저전력형 · 점등 추가 +9%',part:'eco',bonus:{battery:1.09}},
  204:{name:'경비원',xp:2400,color:0x4e6b83,voice:1.09,breath:1.06,
    story:'순찰표에 없는 문이 매일 하나씩 늘었다.',clue:'지하 순찰표 마지막 칸에 03:15가 적혀 있다.',
    mods:{memory:2,sprint:.94},help:'경로 기억 2칸 · 13m 내 추격 방향 / 질주 −6%',
    fit:'집광형 · 빛 거리 +8%',part:'long',bonus:{range:1.08}},
  205:{name:'음향기사',xp:3000,color:0x609b91,voice:.79,breath:1.14,
    story:'옷깃 마이크를 한 개 더 꺼낸 사람이었다.',clue:'네 번째 마이크의 테스트 음성은 미래의 내 목소리다.',
    mods:{stamina:.89,recover:1.14},help:'음원 방향·접근 분석 · 정신 회복 +14% / 최대 체력 −11%',
    fit:'헤드폰 · 주변 단서에 집중해 정신 손실 −9%',part:'phones',bonus:{drain:.91}},
  206:{name:'구조대원',xp:3650,color:0xb55626,voice:1.12,breath:.73,
    story:'구조 요청은 출동 전날에 녹음되어 있었다.',clue:'목소리가 묻는다. 이번엔 누가 남는 거지?',
    mods:{delay:.68,range:.91},help:'탈진 회복 기준 −32% · 체력 25% 미만에서 회복 +50% / 조사 거리 −9%',
    fit:'보조 전원 팩 · 최대 체력 +9%',part:'pack',bonus:{stamina:1.09}},
  207:{name:'폐교 생존자',xp:4400,color:0x96774b,voice:.84,breath:1.18,
    story:'복도에 있던 비상 지도를 눈 감고도 그릴 수 있었다.',clue:'유일하게 창문이 없는 교실에 내 책상이 있다.',
    mods:{crouch:1.17,battery:.87},help:'웅크림 +17% · 교실 비밀 방향과 쪽지 안내 / 점등 −13%',
    fit:'나침반 · 기억 2칸 추가',part:'compass',bonus:{memory:2}},
  208:{name:'실종된 촬영팀원',xp:5400,color:0x737583,voice:.73,breath:1.32,
    story:'한 번 폐교에서 나왔지만 원본에는 아직 남아 있다.',clue:'네거티브 필름에 지워진 나의 이름이 돌아온다.',
    mods:{noise:.91,recover:.79},help:'발소리 −9% · 같은 레벨의 이전 흔적 2m 안에서 J로 정신 +30% / 정신 회복 −21%',
    fit:'신호 증폭기 · 스캔 대기 −12%',part:'signal',bonus:{interaction:.88}},
  209:{name:'신원 미상 생존자',xp:6600,color:0x9a78aa,voice:.88,breath:1.41,
    story:'학생증에는 다른 얼굴과 이곳의 주소가 찍혀 있다.',clue:'의자에 비친 그림자만 카메라를 보지 않는다.',
    mods:{walk:1.06,drain:1.31},help:'이상 신호 예보 · 숨은 구획 감지 · 걷기 +6% / 정신 손실 +31%',
    fit:'고감도 필름 · 이상 현상 촬영 가치 +10%',part:'film'},
  210:{name:'돌아온 자',xp:8000,color:0x806277,voice:1.13,breath:1.26,
    story:'승강기 문이 열리자 다른 세 명은 자신을 알아보지 못했다.',clue:'빈 의자에 남겨 둔 옷을 되찾으면 문이 열린다.',
    mods:{drain:.82,regen:.84},help:'소등 시 노출 +27% · 정신 손실 −18% / 체력 회복 −16% · 개인 의뢰로 정화',
    fit:'광역형 · 웅크림 +10%',part:'wide',bonus:{crouch:1.1}},
};
export const ids=Object.keys(roster).map(Number);
export const defaults=()=>({survivor:201,wardrobe:{cam:null,torch:null,glove:null,filter:null,uniform:[],rev:0}});
const lifetime=p=>Math.max(p.xp,p.earned?.xp??0);
export const unlocked=(p,id)=>ids.includes(id)&&lifetime(p)>=roster[id].xp;
export function skins(p){
  const items=[
    ['brass','황동 반사판','torch',800],['linen','백색 면장갑','glove',1400],['silver','은색 뷰파인더','cam',2000],
    ['1984','1984 · U-matic','filter',3200],['2003','2003 · MiniDV','filter',4400],
  ];
  return [
    ...items.map(([id,name,slot,xp])=>({id,name,slot,owned:lifetime(p)>=xp,condition:xp+' XP'})),
    {id:'negative',name:'심층 은염 장갑',slot:'glove',owned:!!p.cosmetics?.includes('negative'),condition:'고난도 전용 보상'},
    ...ids.map(id=>({id:'uniform'+id,name:roster[id].name+' · 야간 근무복',slot:'uniform',
      owned:!!p.jobs?.personal.includes(id),condition:'개인 의뢰 완수'})),
  ];
}
export function validate(p){
  if(p.survivor===undefined)Object.assign(p,defaults());
  const w=p.wardrobe,options=skins(p);
  if(!unlocked(p,p.survivor)||!w||!Number.isSafeInteger(w.rev)||w.rev<0||
    !Array.isArray(w.uniform)||w.uniform.length!==new Set(w.uniform).size||
    w.uniform.some(n=>!ids.includes(n)||!p.jobs?.personal.includes(n))||
    ['torch','glove','filter','cam'].some(key=>w[key]!==null&&!options.some(o=>o.slot===key&&o.id===w[key]&&o.owned))||
    (p.active?.survivor!=null&&!unlocked(p,p.active.survivor)))throw Error('생존자 또는 의상 기록이 잘못되었습니다.');
}
export function select(p,id) {
  if(p.active||!unlocked(p,id))throw Error('출발할 수 없는 생존자입니다.');
  p.survivor=id;p.wardrobe.rev++;
}
export function wear(p,id) {
  const item=skins(p).find(o=>o.id===id);
  if(p.active||!item?.owned)throw Error('해금되지 않은 외형입니다.');
  const w=p.wardrobe;
  if(item.slot==='uniform') {
    const actor=Number(item.id.slice(7));
    if(actor!==p.survivor)throw Error('생존자 불일치');
    w.uniform=w.uniform.includes(actor)?w.uniform.filter(n=>n!==actor):[...w.uniform,actor];
  }else w[item.slot]=w[item.slot]===id?null:id;
  w.rev++;
}
const affinity=a=>{
  const part=roster[a.survivor].part,t=a.gear;
  return t&&(t.accessory===part||t.torch===part||t.mods.includes(part));
};
function apply(m,table){
  for(const [k,v] of Object.entries(table)) {
    if(k==='memory')m.memory=(m.memory??0)+v;
    else m[k]=(m[k]??1)*v;
  }
}
export function effects({a,g},m){
  if(!a||a.original||!a.survivor)return;
  const c=roster[a.survivor];
  apply(m,c.mods);
  apply(m,{voice:c.voice,breath:c.breath});
  if(c.bonus&&affinity(a))apply(m,c.bonus);
  if(a.survivor===206&&g.player.stamina<.25)m.regen*=1.5;
  if(a.survivor===210&&!g.player.flashOn)m.exposure=(m.exposure??1)*1.27;
}
export function camera({a},data) {
  if(a.original)return;
  if(a.survivor===201)data.coverage=Math.min(1,data.coverage*1.10*(affinity(a)?1.06:1));
  if(a.survivor===209&&affinity(a)&&data.rarity>=1.8)data.rarity=Math.min(2,data.rarity*1.1);
}
