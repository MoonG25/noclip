import {effects,rank} from './economy/index.js';
const labels={stamina:'질주 한도',regen:'회복',delay:'탈진',walk:'걷기',sprint:'달리기',noise:'소리 반경',crouch:'웅크리기',drain:'정신 소모',recover:'안정',breath:'호흡',interaction:'장치 시간',range:'거리',cone:'폭',battery:'전지'};
const stats=p=>{
 const m=effects(p);
 return '<details><summary>실측 기준과 최종 영구 효과</summary><p>질주 '+(5.5*m.stamina).toFixed(2)+'초 / '+(5*m.sprint).toFixed(2)+'m/s　·　달릴 때 소리 '+(17*m.noise).toFixed(1)+'m　·　점등 '+(100*m.battery/.6).toFixed(0)+'초</p><p>'+
 Object.entries(labels).map(([k,v])=>v+' '+Math.round(m[k]*100)+'%').join('　')+
 '</p><p>비상 전원 복구와 스캔 준비에 손재주 적용 · 즉시 줍기는 유지</p></details>';
};
export const terminal={
 tabs(s,tabs){tabs.identity='생존자 신분증'},
 view({p,v},page){
   if(page==='identity')return '<div class="identity"><b>研究員證　/　NO. 96–1015</b><h2>'+v.name+'　·　LV '+rank(p)+'</h2><h3>'+(p.title|| (p.streak?'귀환자':'촬영기사'))+'</h3><p>'+p.paid.length+'편　·　생환 '+Object.values(p.progress.clears).reduce((a,b)=>a+b,0)+'회　·　채널 '+p.archive.length+' / 4</p>'+
   '<p>'+Object.entries(p.progress.best).map(([i,t])=>'TAPE 0'+i+'　'+t+'초').join('　')+'</p><div class="barcode"></div></div>'+stats(p);
 },
 extra(s,page,more){
   if(page==='shop')more.unshift(stats(s.p));
   if(page==='report'&&s.r){
     const r=s.r;
     more.unshift('<div class="stamp"><img src="assets/tape-'+r.level+'.jpg" alt=""><strong>'+r.grade+'</strong><p>96 – 1015　/　0'+r.level+'</p></div>');
     more.push('<div class="spool">SEED '+r.seed+'　　SP　 /　'+Math.round(r.distance)+' m　　■ STOP</div>');
   }
 }
};
