import * as economy from './economy/index.js';
import {openVault} from './vault/index.js';
import {beginRank,sampleRank,endRank,sync} from './online/client.js';
import {parts} from './extensions.js';
import {prepareField,observe,photograph,clues} from './field.js';
import {Console} from './ui.js';
import {randomSeed} from '../src/core/rng.js';
import {State} from '../src/game/states/state.js';

export const uuid=()=>crypto.randomUUID();
export function defaults(){
  return Object.assign({progress:{unlocked:0,best:{},clears:{},seen:{}},archive:[],history:[],
    active:null,seasons:{},seasonTask:false},economy.defaults(),...parts.map(m=>m.defaults?.()));
}
export function validate(p){
  economy.validate(p);
  for (const m of parts)m.validate?.(p);
  const a=p.active;
  if(a) {
    if(!a.taken?.every(i=>Number.isInteger(i)&&i>=0&&i<200)||a.risk>500||a.startRisk!==a.risk ||
      !Array.isArray(a.memory)||!a.events.every(e=>Object.hasOwn(economy.policy.points,e.type)&&Number.isSafeInteger(e.points)&&e.points>=0))
      throw Error('녹화 정보 오류');
  }
}
export const season=()=>new Date().toISOString().slice(0,7);
export async function install(g,test) {
  try{
    const v=await openVault({defaults,validate,test});
    g.growth=new Session(g,v);
  } catch(err) {
    window.__bootFail('저장 공간을 확인하세요. '+err.message);
    throw err;
  }
}
class Hold extends State { live=false; }
const aiFields=['huntTarget','path','searchCenter','investigate','searchT','lostT','reaction','listenT','fleeing','stuckRef','pauseT','repath','yaw'];
class Session {
  constructor(g,v) {
    this.g=g;this.v=v;this.index=v.p.progress.unlocked;this.ui=new Console(this);
    this.owner=uuid(); this.speed=1; this.blocked=false; this.syncProfile();
    g.states.hold=new Hold(g);
    g.menu.openLab=()=>this.ui.open('home');
    this.hook('mount');
    addEventListener('keydown',e=>this.key(e),true);
    addEventListener('online',()=>sync(v));
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden&&this.a&&g.mode==='playing')g.state.pause();
    });
    if(v.p.active||v.error)setTimeout(()=>this.ui.open('home'),0);
    else if(v.p.receipt)setTimeout(()=>{
      this.r=this.p.history.find(r=>r.id===this.p.receipt);
      if(this.r){g.tape={elapsed:this.r.seconds,notes:new Set(),deaths:0};g.wakeAudio();this.ui.open('report')}
    });
  }
  get p(){return this.v.p}
  theme(index,base){
    if(!this.a||this.a.level!==index)return base;
    const theme=structuredClone(base);
    this.hook('theme',theme);
    return theme;
  }
  hook(name,...args){
    // Tear down in reverse construction order, especially camera and hand overlays.
    if(name==='dispose'){for(let i=parts.length-1;i>=0;i--)parts[i].dispose?.(this,...args);return}
    for(const m of parts)m[name]?.(this,...args)
  }
  syncProfile(){
    const {p,g}=this;
    Object.assign(g.progress,structuredClone(p.progress));
    g.archive.splice(0,g.archive.length,...p.archive);
    this.index=Math.min(this.index,p.progress.unlocked);
  }
  key(e){
    const {g,a}=this;
    if (this.ui.visible) {
      e.stopImmediatePropagation();
      if(e.repeat)return;
      return this.ui.key(e);
    }
    if(e.repeat)return;
    if(e.code==='KeyR'&&g.mode==='caught') {
      e.stopImmediatePropagation();this.skip=true;g.go('dead');return;
    }
    if(!a||g.mode!=='playing'||g.player.focused)return;
    if(e.code==='KeyX')photograph(this);
    if(e.code==='KeyV'&&g.level.wrap&&a.distance>2&&g.level.grid.distance(g.player.pos.x,g.player.pos.z,g.level.exit.x,g.level.exit.z)<12)
      economy.event(a,'observe','음원 추적');
    if(e.code==='KeyF')a.flashes=true;
    this.hook('key',e.code,e);
  }
  transition(name,args){
    const {g,a}=this;
    if(name==='caught'&&g.levelIndex===2)return true;
    if(name==='title'&&a){
      if(!confirm('정산 없이 녹화를 포기합니까?'))return true;
      this.abandon().then(()=>g.go('title')).catch(e=>this.ui.fail(e));return true;
    }
    if(name==='paused'&&a)this.save();
    if(name==='playing')this.ui.status.hidden=false;
    else this.ui.status.hidden=true;
    if(name==='caught'&&a){
      if(parts.some(m=>m.rescue?.(this))){this.ui.status.hidden=false;return true}
      args[0]??=Math.floor(Math.random()*3);
      this.finish('death',args[0]);return false;
    }
    if(name==='transition'&&a){this.finish('escape');g.go('hold');return true}
    if(name==='dead'&&this.result){
      g.go('hold');this.result.then(()=>this.display()).catch(e=>this.ui.fail(e));return true;
    }
    if(name==='title') {
      if(this.r&&this.p.receipt)this.v.tx('read:'+this.r.id,p=>{if(!p.active)p.receipt=null}).catch(e=>this.ui.fail(e));
      this.r=null;this.ui.close();this.syncProfile()
    }
    return false;
  }
  async abandon(){
    const id=this.a?.id??this.p.active?.id;
    await this.v.tx('abandon:'+id,p=>{
      if(p.active?.id!==id)throw Error('이미 종료된 기록');
      p.active=null;p.streak=0;this.hook('abandon',p);
    });
    this.hook('dispose',this.a);this.a=null;this.syncProfile();
  }
  async start(level=this.index,seed=this.g.seed??randomSeed(),resume=false,chain=null){
    if(this.busy||this.a)return;
    if(this.p.active&&!resume)return this.ui.open('home');
    this.busy=true;
    const {g,v}=this;
    try {
      g.wakeAudio();
      const fresh=!resume&&!this.r&&!g.test&&this.ui.visible;
      if(fresh)await this.ui.insert(level);
      const a=resume?structuredClone(this.p.active):{
        level,seed,id:uuid(),runId:chain?.runId??uuid(),risk:100,seconds:0,have:0,events:[],taken:[],memory:[],
        distance:0,season:season(),seasonTask:this.p.seasonTask
      };
      if(!resume){
        this.hook('setup',a,chain);
        economy.init(this.p,a);
      }
      a.owner=this.owner;
      await v.tx('start:'+uuid(),p=>{
        if(resume?p.active?.id!==a.id:!!p.active)throw Error('다른 창에서 녹화 중입니다. 새로 읽어주세요.');
        p.active=structuredClone(a);p.receipt=null;
      });
      this.a=a;this.index=a.level;this.r=this.result=null;this.skip=false;
      this.loading=true;this.ui.close();this.speed=1;this.syncProfile();
      this.base=economy.effects(this.p);
      this.hook('base',this.base);
      g.record(a.level,a.seed);this.loading=false;
      prepareField(this);
      this.hook('begin',resume);
      this.apply();
      if(resume)this.restore();
      else beginRank(v,a);
      this.lastSample=this.lastSave=-10;
      this.save();
    } catch(e){this.loading=false;this.ui.fail(e)}
    finally{this.busy=false}
  }
  apply(){
    const p=this.g.player,m={...this.base};
    this.speed=1;this.hook('effects',m);
    for(const [k,lo,hi] of [['noise',.12,1.8],['sprint',.75,1.5],['stamina',.65,1.8],['battery',.35,2.5],['drain',.4,2],['walk',.75,1.35],['crouch',.7,1.8],['range',.5,1.8],['cone',.6,1.8]])m[k]=Math.max(lo,Math.min(hi,m[k]));
    p.mods=p.flashlight.mods=m;
    p.flashlight.beam.distance=24*m.range;
    p.flashlight.beam.angle=.36*m.cone;
    this.g.fx.exposure=this.g.level.theme.exposure*this.g.settings.bright*(m.exposure??1);
  }
  restore(){
    const {a,g}=this,{player:p,level:l,entity:e}=g;
    g.levelT=g.tape.elapsed=a.seconds;
    for(const i of a.taken){
      const it=l.items[i];if(!it)continue;
      if(it.type==='note'){g.tape.notes.add(it.text);continue}
      if(it.type==='tape'){it.object.visible=false;it.taken=true}
      else it.take();
      if(it.type==='breaker')g.sim.restorePower(it.cell,l.theme.goal.power);
      if(it.type===g.goal.item)g.goal.collect();
    }
    g.hud.objective(g.goal.objective);
    if(a.snap){
      const b=a.snap;
      p.pos.fromArray(b.pos);p.yaw=b.yaw;p.pitch=b.pitch;p.sanity=b.sanity;p.stamina=b.stamina;
      p.exhausted=b.exhausted;p.flashlight.battery=b.battery;p.flashOn=b.flash;
      if(!l.wrap){
        e.pos.fromArray(b.enemy);e.grace=b.grace;e.active=e.mesh.visible=b.active;e.state=b.state;e.lastSeen.fromArray(b.lastSeen);
        for(const key of aiFields)if(b.ai&&Object.hasOwn(b.ai,key))e[key]=structuredClone(b.ai[key]);
        if(e.chasing&&e.cfg.kind==='hound'&&!e.huntTarget)e.huntTarget={x:p.pos.x,z:p.pos.z};
        e.mesh.position.copy(e.pos);
      }
    }
    g.recording.travel=a.distance;g.recording.previous.copy(p.pos);this.hook('restored');
  }
  snapshot(){
    const {a,g}=this,{player:p,entity:e}=g;
    a.have=g.have;
    const ai=Object.fromEntries(aiFields.filter(k=>e[k]!==undefined).map(k=>[k,e[k]]));
    a.snap={ai,pos:p.pos.toArray(),yaw:p.yaw,pitch:p.pitch,sanity:p.sanity,stamina:p.stamina,exhausted:p.exhausted,
      battery:p.battery,flash:p.flashOn,enemy:e.pos.toArray(),active:e.active,state:e.state,grace:e.grace,lastSeen:e.lastSeen.toArray()};
  }
  save(change){
    const {a,g,v}=this;
    if(!a)return;
    this.snapshot();this.lastSave=a.seconds;
    const copy=structuredClone(a),channels=g.archive.slice();
    return v.tx('save:'+uuid(),p=>{
      if(p.active?.id!==copy.id||p.active.owner!==copy.owner)throw Error('다른 창에서 복구 또는 종료한 테이프입니다.');
      change?.(p);this.hook('checkpoint',p,copy);p.active=copy;p.archive=channels;
    }).catch(e=>this.ui.fail(e));
  }
  take(item){
    const {a,g}=this;if(!a)return;
    const i=g.level.items.indexOf(item);
    if(!a.taken.includes(i))a.taken.push(i);
    const type=item.type===g.goal.item?'objective':item.type;
    if(['note','tape','objective'].includes(type))economy.event(a,type,i);
    this.hook('take',item);
    queueMicrotask(()=>{if(a===this.a)this.save()});
  }
  tick(dt){
    const {a,g}=this;if(!a)return;
    a.seconds=g.levelT;a.have=g.have;a.distance=g.recording.travel;
    a.sprinted||=g.player.sprinting;a.flashes||=g.player.flashOn;
    this.hook('tick',dt);
    if(a.seconds-this.lastSample>.19){
      this.lastSample=a.seconds;
      observe(this);sampleRank(a,g);this.apply();
      const lines=clues(this);
      this.hook('status',lines);
      const txt=lines.join('　');
      if(this.ui.status.textContent!==txt)this.ui.status.textContent=txt;
    }
    if(a.seconds-this.lastSave>=4)this.save();
  }
  finish(outcome,variant){
    const {g,v,a}=this;
    this.snapshot();a.seconds=g.levelT;
    a.variant=variant??Math.floor(Math.random()*3);
    sampleRank(a,g);this.a=null;g.input.unlock();g.player.keys.clear();
    const channels=g.archive.slice(),source=structuredClone(a);
    this.result=v.tx('settle:'+a.id,p=>{
      // A failed write can replay this callback. Bonuses always start from the frozen evidence.
      const a=structuredClone(source);
      if(p.active?.id!==a.id||p.active.owner!==a.owner)throw Error('녹화 소유권이 변경되었습니다.');
      const win=outcome==='escape',i=a.level,b=p.progress;
      p.archive=channels;b.seen[i]=true;
      if(win){
        b.clears[i]=(b.clears[i]||0)+1;b.best[i]=Math.min(b.best[i]??Infinity,Math.round(a.seconds));
        b.unlocked=Math.max(b.unlocked,Math.min(3,i+1));
      }
      const month=p.seasons[a.season]??={clears:0,score:0};
      if(win&&a.seasonTask&&!month.done&&a.events.some(e=>e.type==='photo')){
        a.fixedCR=(a.fixedCR||0)+200;month.done=true;
      }
      this.hook('beforeSettle',p,a,outcome);
      const r=economy.settle(p,a,outcome);
      Object.assign(r,{runId:a.runId,cause:win?'생환':g.entity.cfg.kind,variant:a.variant,pos:a.snap.pos,loadout:a.loadout??'기본',distance:a.distance});
      month.clears+=+win;month.score+=r.score;
      this.hook('settled',p,a,r);
      p.history.push(r);p.active=null;p.receipt=a.id;
      return r;
    }).then(r=>{
      this.r=r??this.p.history.find(t=>t.id===a.id);
      this.syncProfile();this.hook('dispose',a);
      endRank(v,a,outcome);sync(v);
    });
    this.result.catch(e=>this.ui.fail(e));
    if(outcome==='escape')this.result.then(()=>this.display(),()=>{});
  }
  display(){
    if(!this.r)return;
    this.g.audio.hush();
    if(this.skip)return this.retry();
    this.ui.open('report');this.g.audio.sfx.uiSelect();
  }
  retry(){if(this.r)return this.start(this.r.level,this.r.seed)}
}
