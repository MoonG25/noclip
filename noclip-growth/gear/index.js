// NOCLIP 성장판 전용 · G 장비와 소모품 단말기
import {catalog,defaults,edit,fitting,slots,validate,usable,setup,bench,modify,photograph} from './catalog.js';
import {effects,policy,photoValue} from '../economy/index.js';
import * as runtime from './runtime.js';
const groups={pack:'소모품',torch:'손전등',accessory:'착용 장비',mods:'캠코더 개조'};
const label=id=>catalog[id][0];
const button=(cmd,id,title,disabled=false,pressed=false)=>'<button data-gear="'+cmd+'" data-part="'+id+'" aria-pressed="'+pressed+'" '+(disabled?'disabled':'')+'>'+title+'</button>';
const summary=(p,level)=>p.gear.pack.map((id,i)=>(i+1)+' '+label(id)+' '+(!usable(id,level)?'사용 불가':p.stock[id]?'×'+p.stock[id]:'재고 없음')).join('　');
function sample(p,t) {
  const m=effects(p), data={distance:5,visible:true,rarity:1,coverage:.10};
  modify(t,m);photograph(t,data,100);
  return (24*m.range).toFixed(1)+' m · '+Math.round(100*m.battery/.6)+'초 · '+photoValue(data)+'점';
}
function view(s,page) {
  if(page!=='gear')return;
  const {p}=s,t=p.gear,max=slots(p);
  let html='<h2>출발 장비　/　0'+s.index+'</h2><p>구입 후 장착한다. 숫자키로 한 칸당 한 번 사용하며 성공한 순간 재고 하나가 차감된다.</p>'+
    '<strong>휴대 '+t.pack.length+' / '+max+'　'+summary(p,s.index)+'</strong><p>현재 장비　'+sample(p,t)+'　·　완충 상태에서 5 m 촬영 기준</p>'+
    '<button data-tabid="bench">작업대에서 확인</button>';
  for(const [kind,title] of Object.entries(groups)){
    html+='<h3 style="margin-top:1em">'+title+'</h3>';
    if(kind==='mods')html+='<p>광학과 전원에 한 부품씩 결합한다. 호환되지 않으면 같은 자리의 기존 부품을 빼서 보관한다.</p>';
    html+='<div class="grid">';
    for(const [id,[name,cost,k,info]] of Object.entries(catalog)){
      if(k!==kind)continue;
      const disposable=k==='pack', own=t.owned.includes(id), count=p.stock[id]||0;
      const worn=disposable?t.pack.includes(id):k==='mods'?t.mods.includes(id):t[k]===id;
      const can=usable(id,s.index), other=k==='mods'&&t.mods.find(m=>fitting(m)===fitting(id));
      const preview=k==='mods'?{...t,mods:[...t.mods.filter(m=>m!==other),...worn?[]:[id]]}:{...t,[k]:id};
      html+='<div style="background:#06110e99;border-left:2px solid '+(worn?'#efc187':'#64847d')+';padding:12px"><b>'+name+
        (disposable?'　'+count+'/'+policy.stockLimit:'')+'</b><p>'+info+'</p>'+
        (!can?'<p>현재 테이프에서 제외</p>':'')+
        (k==='mods'||k==='torch'?'<p>'+(worn&&k==='mods'?'제거':'장착')+' 시 '+sample(p,preview)+'</p>':'')+
        (own||disposable?button('wear',id,worn?(disposable||k==='mods'?'✓ 해제':'✓ 장착 중'):other?label(other)+' 교체':'장착',
          worn?!disposable&&k!=='mods':disposable&&(!can||!count||t.pack.length>=max),worn):'')+
        (!own?button('buy',id,cost+' CR 구입',p.cr<cost||disposable&&count>=policy.stockLimit):'')+'</div>';
    }
    html+='</div>';
  }
  return html;
}
async function click(s,el) {
  const {gear:cmd,part:id}=el.dataset;
  if(!cmd)return;
  const rev=s.p.gear.rev;
  el.disabled=true;
  await s.v.tx('gear:'+rev+':'+cmd+':'+id,p=>edit(p,cmd,id,rev));
  s.g.audio?.sfx.pickup();
  s.ui.open('gear',label(id)+(cmd==='buy'?' 구입 완료':' 구성 변경'));
  if(cmd==='buy')s.hook('purchased',id);
  return true;
}
export const gear={
  defaults,validate,setup,bench,...runtime,view,click,
  tabs(s,out){out.gear='출발 장비';},
  extra(s,page,rows) {
    if(page!=='home'||s.p.active)return;
    const t=s.p.gear;
    rows.push('<p>'+label(t.torch)+'　·　'+label(t.accessory)+'　'+summary(s.p,s.index)+'</p>');
  },
  settled(s,p,a,r){r.used=a.gear?.used||[];}
};
