// Channel 04 · completion rewards, always within the settlement transaction.
export const defaults=()=>({mastery:{marks:{},best:{},sss:[],prestige:0,threshold:11000,deep:false,optic:false}});
export function validate(p){
 const m=p.mastery??=defaults().mastery;
 const valid=x=>Number.isSafeInteger(x)&&x>=0;
 if(!valid(m.prestige)||m.threshold!==11000*(1+m.prestige)||!Array.isArray(m.sss)||
   new Set(m.sss).size!==m.sss.length||m.sss.some(x=>![0,1,2,3].includes(x))||
   !Object.entries(m.marks).every(([k,n])=>/^(crew|ability|tape)-\d+$/.test(k)&&valid(n))||
   !Object.values(m.best).every(v=>valid(v.score)&&valid(v.goal)))throw Error('숙련 자료 오류');
}
export function improve(p,a,r){
 const m=p.mastery,win=r.outcome==='escape';
 const entry=m.best[a.level];
 r.mastered=[];
 if(!r.score)return;
 if(!entry||r.score>entry.score)m.best[a.level]={score:r.score,goal:r.goal,win};
 if(r.grade==='SSS'&&!m.sss.includes(a.level))m.sss.push(a.level);
 const keys=['crew-'+a.survivor,'tape-'+a.level];
 for(const [id,n] of Object.entries(a.skills?.uses??{}))if(n>0)keys.push('ability-'+id);
 for(const key of keys){
   const next=m.marks[key]=(m.marks[key]??0)+(win?2:1);
   if(next>=6 && next-(win?2:1)<6){
     r.mastered.push(key);
     const unit=key.startsWith('tape')?'tf':'rd',amount=unit==='tf'?1:2;
     p[unit]+=amount;p[unit+'Open']=true;p.earned[unit]+=amount;
     r[unit]+=amount;r.after[unit]+=amount;
   }
 }
}
export function prestige(p,expected) {
 const m=p.mastery;
 if(m.prestige!==expected||p.active||p.xp<m.threshold)throw Error('프레스티지 조건 불일치');
 // Reset the permanent stat track only. Unslot any consumables over base capacity.
 p.upgrades={};p.gear.pack=p.gear.pack.slice(0,2);p.gear.rev++;
 m.prestige++;m.threshold+=11000;
 p.tf+=5;p.earned.tf+=5;p.tfOpen=true;
}
export const deepOpen=p=>p.xp>=3000&&p.progress.clears[3]>0;
export function deepTheme(t){
 Object.assign(t,{W:21,H:19,code:'B 314',name:'수직 기록실',subtitle:'THE NEGATIVE',
   maze:{doorChance:.21,openChance:.19},rooms:{count:10,min:2,max:5,enclosed:false},
   wallH:4.6,exposure:1.35,ambient:{sky:0x719697,ground:0x092126,intensity:.25},
   fog:{color:0x061921,near:3,far:28},hint:'세 차단기가 기록실의 문을 연다 · 정상등 아래로',
   lights:{...t.lights,color:0x77e8ee,panel:0xceffeb,broken:.64},
   intro:'03:15　 /　승강기에 탄 세 사람을 찾으세요.'});
}
