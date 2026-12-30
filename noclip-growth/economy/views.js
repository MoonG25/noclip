// NOCLIP Growth · report and CRT store. Text from backups is never trusted.
import { policy as c } from './config.js';
import { market, offer, rank } from './index.js';
const safe = x=>String(x).replace(/[&<>"']/g,'');
const fmt = n => Number(n).toLocaleString('ko-KR');
const currencies = p=>['cr',...(p.tfOpen||p.tf?['tf']:[]),...(p.rdOpen||p.rd?['rd']:[])];
export const balance = p=>currencies(p).map(k=>fmt(p[k])+' '+k.toUpperCase()).join('　');
function effect(key,n) {
  const stats=c.growth[key][2];
  if (['memory','hearing','slots'].includes(key)) return '+'+n;
  return Object.values(stats).map(delta=>(100+n*delta)+'%').join(' / ');
}
function row(p,key) {
  const {name,currency,cost,n,max}=offer(p,key);
  const canBuy=n<max && p[currency]>=cost;
  const description=c.growth[key]?.[1]??c.trade[key][1];
  return '<button data-buy="'+key+'" data-rank="'+n+'" '+(canBuy?'':'disabled')+'>'+
    '<b>'+name+'　'+n+'/'+max+'</b><br>'+description+
    (c.growth[key]?'<br>'+effect(key,n)+(n<max?' → '+effect(key,n+1):''):'')+
    '<br><strong>'+(n===max?'완료':fmt(cost)+' '+currency.toUpperCase())+'</strong></button>';
}
export function shop(p) {
  const deal=market(p);
  const tips=[
    '하운드가 소리를 덮친 뒤 귀를 세우면 웅크리고 멈춘다.',
    '인형에게서 눈을 떼지 말고 불빛을 유지한다.',
    '설비실에서는 정상등 아래로 피한다. 손전등을 끄고 숨는다.',
  ];
  return '<h2 '+(p.cosmetics.includes('amber')?'style="color:#ffbf74"':'')+'>장비 보급소　'+balance(p)+'</h2>'+
    '<p>LV '+rank(p)+'　'+fmt(p.xp)+' / '+fmt(rank(p)*c.xpPerLevel)+' XP　·　승급마다 연구 자료 한 장</p>'+
    '<div class="grid">'+[...Object.keys(c.growth),'cell',...(p.rdOpen||p.rd?['research']:[]),...(p.tfOpen||p.tf?['amber']:[])].map(k=>row(p,k)).join('')+'</div>'+
    (deal?'<h3>암시장　·　파편 발견 후 정산마다 품목 교체, 한 번만 거래</h3>'+row(p,deal):'')+
    tips.slice(0,p.research).map(t=>'<p>복원 기록　'+t+'</p>').join('')+
    '<details><summary>최근 구매</summary>'+p.purchases.slice(-8).reverse().map(t=>
      '<p>'+safe(c.growth[t.item]?.[0]??c.trade[t.item]?.[0]??t.item)+'　−'+fmt(t.cost)+' '+safe(t.currency)+'</p>').join('')+'</details>';
}
export function report(p,r) {
  const groups=new Map();
  for (const e of r.events) {
    const label=c.points[e.type]?.[0]??'기타';
    groups.set(label,(groups.get(label)||0)+Number(e.points));
  }
  const choice=Object.keys(c.growth).find(k=>{
    const o=offer(p,k); return o.n<o.max && p.cr>=o.cost;
  });
  const seconds=Math.floor(r.seconds);
  return '<h2>TAPE 0'+Number(r.level)+'　/　'+(r.outcome==='escape'?'탈출':'신호 소실')+'　·　'+Math.floor(seconds/60)+'분 '+seconds%60+'초</h2>'+
    '<h3>'+safe(r.grade)+'　'+fmt(r.score)+' 점　·　'+safe(r.style)+'</h3>'+
    '<p>'+[...groups].map(([k,n])=>k+' '+fmt(n)).join('　')+'</p>'+
    (r.scale<1?'<p>단순 반복 또는 조사 부족 · 유효 점수 '+r.scale*100+'%</p>':'')+
    '<p>위험 ×'+(r.risk/100).toFixed(2)+'　지급 '+Number(r.rate)+'%'+(r.perfect?' 완벽':'')+
    (r.grant?'　첫 조사 지원 +'+fmt(r.grant)+' CR':'')+(r.fixed?'　의뢰 +'+fmt(r.fixed)+' CR':'')+'</p>'+
    '<h3>'+[...currencies(p),'xp'].map(k=>fmt(r.before[k])+' → '+fmt(r.after[k])+' '+k.toUpperCase()+' (+'+fmt(r[k])+')').join('　')+'</h3>'+
    '<p>최초 발견 '+r.events.filter(e=>e.first).length+'건　·　연속 탈출 '+Number(p.streak)+'　·　SSS 목표 '+fmt(r.goal)+'점 이상 탈출</p>'+
    (choice?'<p>바로 강화하기</p>'+row(p,choice):'');
}
