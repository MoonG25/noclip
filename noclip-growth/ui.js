import {balance,shop,report,buy,rank,policy} from './economy/index.js';
import {profileView,bindProfiles} from './vault/index.js';
import {onlineView,bindOnline} from './online/client.js';
import {parts} from './extensions.js';
import {season} from './session.js';
import {LEVELS} from '../src/data/levels/index.js';
export const safe=x=>String(x??'').replace(/[<>&"']/g,'');
const action=(id,name,primary=false)=>'<button data-do="'+id+'" class="'+(primary?'primary':'')+'">'+name+'</button>';
const tab=(id,name,sel)=>'<button data-tabid="'+id+'" aria-pressed="'+(id===sel)+'">'+name+'</button>';
function history(p) {
  return '<h2>현장 일지　/　'+p.history.length+'편</h2><p>생환 기록　'+Object.entries(p.progress.best).map(([k,v])=>'0'+k+'　'+v+'초').join('　')+'</p>'+
    p.history.slice().reverse().map(r=>'<details><summary>0'+r.level+'　'+safe(r.cause)+'　 •　'+r.score+'점　+'+r.cr+' CR　 /　'+Math.floor(r.seconds)+'초</summary><p>SEED '+r.seed+'　장비 '+safe(r.loadout)+'</p>'+
      r.events.map(e=>'<div>'+e.at+'″　'+(policy.points[e.type]?.[0]||safe(e.type))+'　'+safe(e.key)+'　'+e.points+(e.first?'　◆ 최초':'')+'</div>').join('')+'</details>').join('');
}
function home(s){
  const {p,v,index}=s,a=p.active,last=p.history.at(-1),month=p.seasons[season()];
  let text='<h2>녹화 준비실　/　'+safe(v.name)+'</h2><p>LV '+rank(p)+'　·　'+p.xp+' XP　 /　다음 승급 '+rank(p)*500+' XP　 ·　원본 '+p.archive.length+' / 4</p>';
  if(a)return text+'<h3>중단된 녹화 0'+a.level+'　'+Math.floor(a.seconds)+'초　·　조사 '+a.events.length+'건</h3>'+action('resume','▶ 마지막 위치 복구',true)+action('abandon','포기');
  if(last)text+='<p>지난 테이프 0'+last.level+'　'+safe(last.cause)+'　'+last.score+'점　·　다음 목표 '+LEVELS[index].hint+'</p>';
  return text+'<div class="reels">'+LEVELS.map((l,i)=>'<button data-level="'+i+'" aria-pressed="'+(i===index)+'" '+(p.progress.unlocked<i?'disabled':'')+'><img src="assets/tape-'+i+'.jpg" alt="">0'+i+'　'+(i<=p.progress.unlocked?l.name:'잠김')+'</button>').join('')+
    '</div><h3>'+LEVELS[index].hint+'</h3><p>WASD 이동　 C 은신　 F 조명　 E 조사　 V 스캔　 X 촬영　 Esc 일시정지</p>'+
    '<p>무질주로 쪽지 전부와 유효 촬영 1건을 남기고 탈출하면 완벽 복구 130%</p>'+
    '<p>'+season()+'　월간 수사　'+(month?.clears??0)+'회 탈출　'+(month?.score??0)+'점</p>'+
    (month?.done?'촬영 의뢰 완료':action('season',(p.seasonTask?'✓ 수락함':'월간 의뢰')+'　·　촬영 후 탈출 +200 CR'));
}
export class Console {
  constructor(s) {
    this.s=s;
    this.root=document.createElement('section');this.root.id='growth';this.root.hidden=true;
    this.status=document.createElement('aside');this.status.id='growth-status';
    document.body.append(this.root,this.status);
    this.root.addEventListener('click',e=>{
      const el=e.target.closest('button');if(!el||el.disabled)return;
      this.click(el).catch(err=>this.fail(err));
    });
  }
  get visible(){return !this.root.hidden}
  insert(level){
    const {g}=this.s;
    if(g.settings.comfort||g.settings.reduceFlash)return;
    g.audio.sfx.tapeInsert();
    this.root.innerHTML='<div class="loader"><div class="cassette"><i></i>VHS　 /　 0'+level+'<i></i></div><h2>▶　테이프 삽입　 ·　 장비 확인</h2><button>Enter　건너뛰기</button></div>';
    return new Promise(resolve=>{
      const finish=()=>{clearTimeout(timer);this.skip=null;resolve()};
      const timer=setTimeout(finish,950);
      this.skip=this.root.querySelector('button').onclick=finish;
    });
  }
  close(){
    this.root.hidden=true;this.s.blocked=false;
    this.root.replaceChildren();this.s.hook('closed');
  }
  fail(err){
    const s=this.s;
    if(s.a&&s.g.mode==='playing')s.g.state.pause();
    this.open('error',s.v.error||err.message);
  }
  key(e){
    if(this.skip){e.preventDefault();return this.skip()}
    if(e.target.matches('input,textarea,select'))return;
    const s=this.s;
    if(e.code==='Escape'){e.preventDefault();this.back()}
    if(e.code==='KeyR'&&s.r){e.preventDefault();s.retry()}
    if(['ArrowDown','ArrowUp','ArrowRight','ArrowLeft'].includes(e.code)){
      e.preventDefault();
      const all=[...this.root.querySelectorAll('button:enabled,summary')].filter(o=>o.offsetWidth);
      all[(all.indexOf(document.activeElement)+(e.code==='ArrowDown'||e.code==='ArrowRight'?1:-1)+all.length)%all.length]?.focus();
    }
    s.hook('menuKey',e);
  }
  back(){
    if(this.page==='error')return;
    const {s}=this;
    if(s.a){this.close();return}
    if(this.page!=='home'&&this.page!=='report')return this.open(s.r?'report':'home');
    this.close();s.g.go('title');
  }
  async click(el){
    const {s}=this,{v,g}=s,d=el.dataset;
    if(d.tabid)return this.open(d.tabid);
    if(d.level!=null){s.index=+d.level;return this.open('home')}
    if(d.buy){
      const n=+d.rank;el.disabled=true;
      const msg=await v.tx('buy:'+d.buy+':'+n+':'+s.p.purchases.length,p=>buy(p,d.buy,n));
      g.audio?.sfx.pickup();this.open(this.page,(msg||'부품')+' 장착 완료');
      s.hook('purchased',d.buy);return;
    }
    switch(d.do){
      case 'back':return this.back();
      case 'start':return s.start();
      case 'resume':return s.start(0,0,true);
      case 'abandon':if(confirm('정산 없이 포기합니까?')){await s.abandon();this.open('home')}return;
      case 'retry':return s.retry();
      case 'next':return s.start(s.r.level+1,undefined,false,s.r);
      case 'end':this.close();return g.go('ending');
      case 'title':this.close();return g.go('title');
      case 'season':await v.tx(crypto.randomUUID(),p=>{p.seasonTask=!p.seasonTask});return this.open('home');
      case 'retrySave':await v.retry();return location.reload();
      case 'refresh':return location.reload();
    }
    for(const m of parts)if(await m.click?.(s,el))return;
  }
  open(page='home',msg=''){
    const {s,root}=this,{p,v,g,r}=s;
    const old=this.page===page?root.querySelector('article')?.scrollTop:0;
    const navTop=root.hidden?0:root.querySelector('nav')?.scrollTop;
    this.page=page;this.root.hidden=false;s.blocked=true;
    g.input.unlock();g.player.keys.clear();
    const tabs={...(r?{report:'복구 보고서'}:{}),home:'녹화 준비',shop:'성장 상점',history:'회차 일지'};
    s.hook('tabs',tabs);
    if(!s.a){
      tabs.profiles='저장 관리';
      if(!document.querySelector('meta[name=offline-edition]'))tabs.online='통신실';
    }
    const views={home:()=>home(s),shop:()=>shop(p),report:()=>report(p,r),history:()=>history(p),
      profiles:()=>profileView(v),online:()=>onlineView(v),error:()=>'<h2>기록 확인 필요</h2>'+action('refresh','다시 읽기')+(v.lastRetry?action('retrySave','저장 재시도'):'')};
    const content=views[page]?.()??parts.map(m=>m.view?.(s,page)).find(Boolean)??'';
    const more=[];s.hook('extra',page,more);
    const foot=[];
    if(page!=='error'){
      if(!s.a&&!p.active){
        if(r&&page!=='profiles'&&page!=='online'){
          if(r.outcome==='escape')foot.push(r.level===3?action('end','승강기 기록 ▶',true):action('next','다음 테이프 ▶',true));
          foot.push(action('retry','R　같은 지형 재시도',r.outcome!=='escape'));
        }
        if(!r||page==='home')foot.push(action('start','▶　0'+s.index+' 녹화 시작',!r));
      }
      foot.push(action('back','Esc　돌아가기'));
    }
    s.hook('footer',page,foot);
    root.dataset.page=page;
    root.classList.toggle('calm',!!(g.settings.comfort||g.settings.reduceFlash));
    root.innerHTML='<div class="deck"><header><b>●　CH 04　 /　 RECOVERY</b><span>'+balance(p)+'</span></header>'+
      '<div class="layout"><nav>'+Object.entries(tabs).filter(([id])=>page!=='error'&&(!p.active||['home','profiles'].includes(id))).map(([id,title])=>tab(id,title,page)).join('')+
      '</nav><article>'+(msg||v.error?'<output>'+safe(msg||v.error)+'</output>':'')+content+more.join('')+'</article></div><footer>'+foot.join('')+'</footer></div>';
    root.querySelector('article').scrollTop=old||0;
    root.querySelector('nav').scrollTop=navTop||0;
    root.querySelector('nav [aria-pressed=true]')?.scrollIntoView({block:'nearest'});
    (root.querySelector('footer .primary')??root.querySelector('article button:enabled'))?.focus({preventScroll:true});
    const refresh=()=>{s.syncProfile();s.r=null;this.open(page)};
    if(page==='profiles')bindProfiles(root,v,refresh);
    if(page==='online')bindOnline(root,v,refresh);
    s.hook('bind',page,root);
  }
}
