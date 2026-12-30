// NOCLIP 성장판 전용 · G. 가격은 CR 단위. 영구 부품은 한 번 구매 후 자유롭게 교체한다.
import {effects,policy} from '../economy/index.js';
export const catalog={
  stock:['기본형',0,'torch','표준 24 m · 41° · 약 167초'],
  long:['집광형',180,'torch','거리 +35% · 폭 −20% · 시간 −20% · 멀리서 보임'],
  wide:['광역형',160,'torch','거리 −18% · 폭 +40% · 시간 −12% · 벽 너머 빛 주의'],
  eco:['저전력형',210,'torch','거리 −20% · 폭 −15% · 시간 +30% · 빛 노출 감소'],
  none:['부착물 없음',0,'accessory','추가 효과 없음'],
  shoe:['운동화',220,'accessory','발소리와 감지 반경 −12%'],
  phones:['헤드폰',190,'accessory','적의 방향·거리와 차폐 여부를 표시한다. 풀룸에서는 음악을 추적한다.'],
  compass:['고장 난 나침반',150,'accessory','18 m 안의 폐쇄 구획과 가까운 이상 신호에 반응한다.'],
  vhs:['손상된 VHS',360,'accessory','무작위로 보행·배터리·정신 안정 중 하나 +18%와 다른 하나 −10% · 잔상 출현'],
  lens:['망원 렌즈',260,'mods','피사체 점유율 ×1.35 · 필름 모듈과 같은 자리'],
  film:['고감도 필름',220,'mods','모든 촬영 가치 ×1.15 · 렌즈와 같은 자리'],
  signal:['신호 증폭기',210,'mods','점유율 보정 ×1.12 · 목표 스캔과 회로 복구 대기 −12% · 보조 팩과 같은 자리'],
  pack:['보조 전원 팩',200,'mods','점등 시간 +15% · 잔량 50% 이상에서 촬영 가치 ×1.1 · 증폭기와 같은 자리'],
  cell:['예비 전지',policy.trade.cell[3],'pack','45% 충전 · 가득 차면 보존 · B도 사용 가능'],
  lure:['소음 발생기',55,'pack','최대 7 m 앞으로 투척 · 7초 동안 22 m 소리 · 로비와 설비실'],
  stick:['야광봉',40,'pack','120초간 약 3 m 조명과 경로 표시 · 정상등 아님'],
  chalk:['분필',25,'pack','바닥에 이동 방향을 그린다. 물속에서는 쓸 수 없다.'],
  polaroid:['폴라로이드',75,'pack','숨은 이상 신호와 방향을 15초 노출하고 필름에 기록한다.'],
  radio:['라디오',60,'pack','[ 와 ] 로 88~97 MHz를 맞춘다. 원본 또는 출구 방향을 찾는다.'],
  lamp:['비상 조명',95,'pack','인접 3×3칸 정상등 12초 · 허물 차단 · 풀룸 제외'],
};
export const specs={stock:[1,1,1],long:[1.35,.8,.8],wide:[.82,1.4,.88],eco:[.8,.85,1.3]};
export const defaults=()=>({gear:{rev:0,torch:'stock',accessory:'none',mods:[],owned:['stock','none'],pack:['cell']}});
export const slots=p=>2+effects(p).slots;
export const fitting=id=>['lens','film'].includes(id)?'lens':'power';
const valid=(v,why='장비 정보 오류')=>{if(!v)throw Error(why);};
const type=(id,t)=>Object.hasOwn(catalog,id)&&catalog[id][2]===t;
const unique=a=>Array.isArray(a)&&new Set(a).size===a.length;
export function validate(p) {
  const t=p.gear??=defaults().gear;
  valid(Number.isSafeInteger(t.rev)&&t.rev>=0&&unique(t.owned)&&t.owned.includes('stock')&&t.owned.includes('none'));
  valid(t.owned.every(k=>Object.hasOwn(catalog,k)&&!type(k,'pack')));
  valid(type(t.torch,'torch')&&type(t.accessory,'accessory')&&unique(t.mods)&&t.mods.every(i=>type(i,'mods')));
  valid(unique(t.mods.map(fitting))&&[t.torch,t.accessory,...t.mods].every(id=>t.owned.includes(id)));
  valid(unique(t.pack)&&t.pack.every(id=>type(id,'pack'))&&t.pack.length<=slots(p));
  if(p.active?.gear){
    const g=p.active.gear;
    valid(type(g.torch,'torch')&&type(g.accessory,'accessory')&&unique(g.mods)&&g.mods.every(i=>type(i,'mods')));
    valid(unique(g.mods.map(fitting))&&[g.torch,g.accessory,...g.mods].every(id=>t.owned.includes(id)));
    valid(Array.isArray(g.pack)&&g.pack.length<=slots(p)&&unique(g.pack.filter(Boolean)));
    valid(g.pack.every(id=>id===null||type(id,'pack')&&t.pack.includes(id)&&p.stock[id]>0));
    valid(!g.used||unique(g.used)&&g.used.every(id=>t.pack.includes(id)&&!g.pack.includes(id)));
    const point=m=>Number.isFinite(m.x)&&Number.isFinite(m.z)&&Number.isFinite(m.until);
    valid(Array.isArray(g.marks)&&g.marks.length<=6&&g.marks.every(m=>point(m)&&Number.isFinite(m.yaw)&&
      ['echo','trace','chalk','lure','stick'].includes(m.kind)));
    valid(!g.lamp||point(g.lamp));
    const station=hz=>Number.isInteger(hz)&&hz>=88&&hz<=97;
    valid(!g.radio||station(g.radio.hz)&&station(g.radio.target));
    valid(g.roll===undefined||Number.isInteger(g.roll)&&g.roll>=0&&g.roll<6);
  }
}
export const usable=(id,level)=>id==='lure'?[0,3].includes(level):id!=='lamp'||level!==2;
export function edit(p,cmd,id,rev){
  const t=p.gear;
  valid(!p.active&&t.rev===rev&&Object.hasOwn(catalog,id),'장비를 다시 확인하세요.');
  const [,cost,kind]=catalog[id];
  if(cmd==='buy') {
    valid(p.cr>=cost,'잔액 부족');
    if(kind==='pack'){
      const have=p.stock[id]||0;
      valid(have<policy.stockLimit,'재고 상한');
      p.stock[id]=have+1;
    } else {
      valid(!t.owned.includes(id),'구매한 장비입니다.');
      t.owned.push(id);
    }
    p.cr-=cost;
    p.purchases.push({id:p.purchases.length+1,item:id,currency:'cr',cost,at:p.paid.length});
  } else {
    valid(cmd==='wear');
    if(kind==='pack') {
      if(t.pack.includes(id))t.pack=t.pack.filter(k=>k!==id);
      else {
        valid(t.pack.length<slots(p)&&p.stock[id]>0,'빈 슬롯 또는 재고가 필요합니다.');
        t.pack.push(id);
      }
    } else {
      valid(t.owned.includes(id));
      if(kind==='mods'){
        const remove=t.mods.includes(id);
        t.mods=t.mods.filter(k=>fitting(k)!==fitting(id));
        if(!remove)t.mods.push(id);
      } else t[kind]=id;
    }
  }
  t.rev++;
  validate(p);
}

export function modify(t,m) {
  const [range,cone,battery]=specs[t.torch];
  m.range*=range;m.cone*=cone;m.battery*=battery;
  if(t.mods.includes('pack'))m.battery*=1.15;
  if(t.mods.includes('signal'))m.interaction*=.88;
  if(t.accessory==='shoe')m.noise*=.88;
  if(t.roll!=null) {
    const stats=['walk','battery','drain'];
    const good=stats[t.roll%3],bad=stats[(t.roll+1+(t.roll>=3?1:0))%3];
    m[good]*=good==='drain'?.82:1.18;
    m[bad]*=bad==='drain'?1.10:.90;
  }
}
export function photograph(t,d,battery) {
  if(t.mods.includes('lens'))d.coverage*=1.35;
  if(t.mods.includes('signal'))d.coverage*=1.12;
  if(t.mods.includes('film'))d.rarity*=1.15;
  if(t.mods.includes('pack')&&battery>=50)d.rarity*=1.1;
  d.coverage=Math.min(1,d.coverage);
}
export const names=t=>[t.torch,t.accessory,...t.mods,...t.pack].filter(id=>id&&id!=='none').map(id=>catalog[id][0]).join(' · ');
export function setup(s,a) {
  const t=a.original?defaults().gear:s.p.gear;
  a.gear={torch:t.torch,accessory:t.accessory,mods:[...t.mods],
    pack:a.original?[]:t.pack.map(id=>s.p.stock[id]&&usable(id,a.level)?id:null),marks:[]};
  if(t.accessory==='vhs')a.gear.roll=((a.seed>>>0)^0x314)>>>0;
  if(a.gear.roll!=null)a.gear.roll%=6;
  a.loadout=names(a.gear);
}
export function bench(s,m) {
  const t=s.p.gear;
  modify(t,m);photograph(t,m.photo,100);
  m.torch=catalog[t.torch][0];
  m.camera=t.mods.map(k=>catalog[k][0]).join(' + ')||'표준 렌즈';
  m.lens=t.mods.includes('lens')?1.2:1;
  if(t.mods.includes('pack'))m.cellRank+=2;
  if(t.mods.includes('signal'))m.cameraTint=0x214d4a;
  if(t.mods.includes('film'))m.cameraTint=0x674336;
  m.torchTint={long:0x413838,wide:0x404634,eco:0x215345}[t.torch];
}
