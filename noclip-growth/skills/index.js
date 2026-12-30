// 제4채널 · 능력 단말기. 메뉴에 노출하는 문자열은 고정 목록에서만 선택한다.
import {catalog,trees,slots,defaults,validate,edit,refund,unmet,presets,synergy} from './catalog.js';
import {setup,begin,dispose,effects,key,tick,status,rescue,settled} from './runtime.js';
export {catalog} from './catalog.js';

const names=ids=>ids.map(id=>catalog[id].name).join(' · ')||'미장착';
const button=(cmd,n,label,disabled=false)=>'<button data-skill="'+cmd+'" data-index="'+n+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
function strip(s){
  const {skills:t}=s.p;
  const invalid=t.equipped.filter(i=>!catalog[i].levels.includes(s.index));
  let html='<p>'+names(t.equipped)+'</p>';
  if(invalid.length)html+='<output>'+names(invalid)+'　·　이 테이프에서는 제외됩니다. 출발 전 교체하세요.</output>';
  for(const id of t.equipped)if(catalog[id].warning)html+='<output>'+catalog[id].name+' 사용 시 '+catalog[id].warning+'</output>';
  return html;
}
function view(s,page){
  if(page!=='skills')return;
  const p=s.p,t=p.skills,amount=refund(t);
  let html='<h2>신경 회로　/　0'+s.index+'　·　'+p.xp+' XP</h2>'+
    '<p>패시브 '+t.equipped.filter(id=>!catalog[id].slot).length+'/3　·　액티브와 특수는 한 개씩　·　키를 눌러 변경</p>'+
    t.keys.map((k,i)=>button('key',i,slots[i+1]+'　'+k.slice(3))).join(' ')+strip(s)+
    '<p>생존 본능 ＋ 숨죽이기　·　근접 신호 중 웅크린 속도 +20%　'+(synergy(t.equipped)?'연결됨':'미연결')+'</p>'+
    '<details><summary>테이프별 구성 저장과 초기화</summary>'+
    presets.map((title,i)=>{const ids=t.presets[s.index+'-'+i];return '<p>'+title+'　'+button('save',i,'저장')+' '+button('load',i,'적용',!ids)+'　'+names(ids??[])+'</p>'}).join('')+
    '<p>초기화 시 전부 해제하고 저장 구성도 지웁니다. 반환 '+amount.cr+' CR'+(amount.tf?' · '+amount.tf+' TF':'')+'</p>'+
    button('reset',0,'전부 초기화',!t.owned.length)+'</details>';
  for (const [i,tree] of trees.entries()){
    html+='<h3 style="margin-top:1em">'+tree+'</h3><div class="grid">';
    for(const d of Object.values(catalog).filter(d=>d.tree===i)){
      const worn=t.equipped.includes(d.id),learned=t.owned.includes(d.id),valid=d.levels.includes(s.index);
      const label=worn?'장착 해제':learned?(valid?'장착':'테이프 불일치'):unmet(p,d)||'습득';
      const requirement=d.parent?catalog[d.parent].name+' → ':'';
      const cost=d.currency==='tf'&&!p.tfOpen?'파편 발견 필요':d.cost+' '+d.currency.toUpperCase();
      html+='<div style="border-left:2px solid '+(worn?'#ffbd73':'#466051')+';padding:8px 12px;background:#09100e77">'+
        '<small>'+slots[d.slot]+'　'+d.xp+' XP　'+cost+'</small><br>'+requirement+'<strong>'+d.name+'</strong>'+
        '<p>'+d.description+'</p>'+(d.warning?'<p>'+d.warning+'</p>':'')+
        '<small>'+(d.duration?d.duration+'초　':'즉시　')+(d.cooldown?'대기 '+d.cooldown+'초　':'')+(d.limit?d.limit+'회':'자동')+'</small><br>'+
        button(learned?'wear':'learn',d.id,label,!learned?!!unmet(p,d):!valid&&!worn)+'</div>';
    }
    html+='</div>';
  }
  return html;
}
async function click(s,el){
  const cmd=el.dataset.skill;
  if(!cmd)return false;
  const n=Number(el.dataset.index),t=s.p.skills;
  if(cmd==='reset'){
    const amount=refund(t);
    if(!confirm('해제　'+names(t.owned)+'\n저장 구성도 지워집니다. '+amount.cr+' CR · '+amount.tf+' TF를 반환할까요?'))return true;
  }
  el.disabled=true;
  const rev=t.revision;
  try{
    await s.v.tx('skills:'+rev+':'+cmd+':'+n,p=>edit(p,cmd,n,s.index,rev));
  }catch(e){
    if(s.v.error)throw e;
    s.ui.open('skills',e.message);return true;
  }
  s.g.audio?.sfx.pickup();
  s.ui.open('skills','회로 설정 저장됨');
  if(cmd==='save'||cmd==='load')s.ui.root.querySelector('article details').open=true;
  return true;
}
export const skills={
  defaults,validate,setup,begin,dispose,effects,key,tick,status,rescue,settled,view,click,
  tabs(s,tabs){tabs.skills='능력 회로'},
  extra(s,page,rows){if(page==='home'&&s.p.skills.equipped.length)rows.push(strip(s))}
};
