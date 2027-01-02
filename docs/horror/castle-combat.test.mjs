import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, PerspectiveCamera, Texture, Vector3 } from 'three';
import { Blueprint, pt, D, floorAt } from '../../src/house/map.js';
import { Resident, turn } from '../../src/house/hunt.js';
import { attacks, strikePoint } from '../../src/house/combat.js';
import { actor } from '../../src/house/actor.js';
import { Player } from '../../src/player/player.js';
import { HouseState } from '../../src/house/session.js';
import { WaxHunt, waxPoint } from '../../src/house/wax.js';
import { HouseSound } from '../../src/house/sound.js';

const hall=new Blueprint(7);
const branch={
  lunge:{z:29, key:'KeyD', last:35, hit:52},
  sweep:{z:28.7, key:'KeyA', last:44, hit:50},
  high:{z:28.7, key:'KeyC', last:41, hit:45},
};
const noop=()=>{};

test('05 · identical seed and starting pose, approach inputs alone select three attacks',()=>{
  for(const [kind,keys,cue,dodge,when,hit] of [
    ['lunge',[],13,'KeyD',52,69],
    ['high',['KeyW'],19,'KeyC',60,64],
    ['sweep',['KeyW','KeyA'],21,'KeyD',56,67],
  ]){
    for(const press of [Infinity,when,when+1]){
      const e=new Resident(hall);
      e.pos=pt(14,27.7);e.yaw=0;
      const p=new Player(new PerspectiveCamera(72,16/9,.03,100));
      p.reset(14,30.3,0);p.pos.f=0;
      const level={grid:hall.grid,theme:{wallH:8},groundAt:()=>0,isWaterAt:()=>false,
        colliders:{resolve(q,r){hall.resolve(q,r);e.separate(q);},hits:(...a)=>hall.grids[0].hits(...a)}};
      for(const key of keys)p.keys.add(key);
      for(let tick=1;tick<=cue+63;tick++){
        if(tick===cue+1)p.keys.clear();
        if(tick===press)p.keys.add(dodge);
        const step=p.update(1/60,tick/60,level);
        if(e.update(p.pos,p.crouch,step))break;
      }
      assert.equal(e.startedAttack,cue);
      assert.equal(e.attackKind,kind);
      assert.equal(e.state,press===when?'헛손질':'포획');
      if(press===Infinity)assert.equal(e.now,hit);
    }
  }
});

// A segment test, not a full playthrough. Use the real integrator,
// collision response, player acceleration, stamina and posture transition.
function replay(kind,when,hz,sign=1,displayInput=false){
  const trace=[];
  const e=new Resident(hall,id=>trace.push([e.now-1,id]));
  e.pos=pt(14,27.7);
  e.yaw=0;
  const p=new Player(new PerspectiveCamera(72,16/9,.03,100));
  const {z,key}=branch[kind];
  p.reset(14,z,0);
  p.pos.f=0;
  p.exhausted=true;
  p.stamina=0;
  // The previous visual sample, 16 mm to one side, is the only extra
  // information in the sweep case. No attack state is injected.
  if(kind==='sweep')e.remember(e.perceive(pt(14-sign*.016,z)));
  const g={player:p,tape:{},settings:{},fx:{show:noop},hud:{update:noop,prompt:noop}};
  const state=g.state=new HouseState(g);
  const level=g.level={
    grid:hall.grid, theme:{wallH:8},groundAt:()=>0,isWaterAt:()=>false,
    colliders:{resolve(q,r){hall.resolve(q,r);e.separate(q);},hits:(...a)=>hall.grids[0].hits(...a)},
    enemy:e,now:0,fraction:0,actor:{update:noop},view:{update:noop},updateLocks:noop,
    escape:{target:noop,prompt:noop},
    step(){
      const frame=this.now++;
      if(!displayInput && frame===when)p.keys.add(sign<0?'KeyD':key);
      const step=p.update(1/60,frame/60,level);
      if(e.update(p.pos,p.crouch,step))g.state=null;
    },
  };
  while(g.state && level.now<=attacks[kind].last+1){
    if(displayInput && level.now===when)p.keys.add(key);
    state.update(1/hz);
  }
  assert.equal(e.attackKind,kind);
  assert.equal(e.attackSide,kind==='sweep'?sign:0);
  assert.ok(trace.some(([t,id])=>t===0 && id==='덮침'));
  assert.ok(trace.some(([t,id])=>t===attacks[kind].lock && id==='확정'));
  assert.equal(e.yaw,0);
  if(e.state!=='포획')assert.equal(e.state,'헛손질');
  return e;
}

test('05 · 20/30/60 Hz, each attack has an actual hit, a last safe input and a late hit',()=>{
  for(const [kind,{last,hit}] of Object.entries(branch)){
    for(const hz of [20,30,60]){
      assert.equal(replay(kind,Infinity,hz).contactAge,hit);
      // Also limit the decision itself to display boundaries. The pose
      // threshold is reached at age nine, then presented on the next draw.
      const period=60/hz;
      const visible=Math.ceil(10/period)*period-1;
      const boundary=Math.floor(last/period)*period;
      assert.ok(boundary-visible>=21);
      assert.equal(replay(kind,boundary,hz,1,true).state,'헛손질');
      assert.equal(replay(kind,boundary+period,hz,1,true).state,'포획');
      const escape=replay(kind,last,hz);
      assert.equal(escape.state,'헛손질');
      const recovery=attacks[kind].recover;
      const before=structuredClone(escape.pos);
      while(escape.age<recovery-1){
        escape.update(pt(14,29));
        assert.equal(escape.state,'헛손질');
        assert.deepEqual(escape.pos,before);
      }
      escape.update(pt(14,29));
      assert.ok(escape.cool>0 && escape.state!=='덮침');
      const late=replay(kind,last+1,hz);
      assert.ok(late.contactAge>=attacks[kind].first && late.contactAge<=attacks[kind].last);
    }
    // Ensure no later key press reopens the dodge window.
    for(let age=last+2;age<=hit;age++)assert.equal(replay(kind,age,60).state,'포획');
  }
  assert.equal(replay('sweep',44,60,-1).state,'헛손질');
  assert.equal(replay('sweep',45,60,-1).contactSide,-1);
});

test('05 · three readable poses, face aligned, palm and animation within 1 mm',()=>{
  const e=new Resident(hall);
  e.pos=pt(14,27.7);
  e.yaw=0;
  const rig=actor(e,()=>new Texture());
  for(const state of ['추적','수색','순찰']){
    e.go(state);
    for(const look of [-1.08,.71,1.02]){
      e.look=look;
      e.speed=state==='추적'?5:1.5;
      rig.update();
      const d=rig.skull.getWorldDirection(new Vector3());
      assert.ok(Math.abs(turn(look,Math.atan2(d.x,d.z)))<1e-6);
    }
  }
  e.look=e.speed=0;
  for(const [kind,spec] of Object.entries(attacks)){
    e.attackKind=kind;
    e.attackSide=kind==='sweep'?1:0;
    e.go('덮침');
    for(let age=0;age<=spec.last;age++){
      e.age=e.now=age;
      rig.update();
      const [left,right]=rig.limbs;
      if(age===9){ // clear even with one 20 Hz display interval skipped
        if(kind==='high')assert.ok(left.hand.position.y>1.53 && right.hand.position.y>1.53);
        if(kind==='sweep')assert.ok(left.shoulder.position.z-right.shoulder.position.z>.18);
        if(kind==='lunge')assert.ok(right.foot.position.z<-.20&&right.hand.position.x<.24);
        assert.ok(branch[kind].last-age>=21);
      }
      for(const {s,hand} of rig.limbs){
        const goal=strikePoint(age,s,kind,e.attackSide);
        assert.ok(hand.position.distanceTo(goal)<.001);
        if(kind==='sweep' && age>=spec.first && s>0)assert.ok(hand.position.x>0);
      }
    }
  }
});

test('05 · partial closing across a committed strike, cancellation and delayed rearm',()=>{
  for(const mode of ['open','cancel','committed']){
    const map=new Blueprint(7);
    map.unlock('gate');
    map.rotateDoor('gate',1);
    const e=new Resident(map);
    e.pos=pt(22,41.5);
    e.yaw=0;
    const p=pt(22,42.5);
    e.update(p);
    assert.equal(e.attackKind,'high');
    for(let age=1;age<=50;age++){
      if(mode==='cancel'&&age===17 || mode==='committed'&&age===34)map.rotateDoor('gate',.035);
      if(e.update(p))break;
      if(mode==='cancel'&&age===17){
        assert.equal(e.state,'수색');
        map.rotateDoor('gate',1);
      }
    }
    if(mode==='open')assert.equal(e.contactAge,45);
    else{
      assert.equal(e.contactAge,undefined);
      assert.ok(e.cool>0);
      assert.equal(e.state,mode==='cancel'?'추적':'헛손질');
    }
  }
});

test('05 · posture, open shoulder and recent attempt change selection at exactly 1 m',()=>{
  function pick(x,crouch,side,last){
    const e=new Resident(hall);
    e.pos=pt(x,21.4);
    e.yaw=0;
    if(last){e.attackKind=last;e.startedAttack=-130;}
    if(side)e.remember(e.perceive(pt(x-side*.016,22.4),crouch));
    e.update(pt(x,22.4),crouch);
    assert.equal(e.state,'덮침');
    return e.attackKind;
  }
  assert.equal(pick(14,0,0),'high');
  assert.equal(pick(14,1,0),'lunge');
  assert.equal(pick(14,0,1),'sweep');
  assert.equal(pick(14,0,1,'sweep'),'high');
  assert.equal(pick(14,0,0,'high'),'lunge');
  // The sill at x=16 blocks a positive-X arm but not the actor's face.
  assert.equal(pick(15.5,0,1),'high');
});

test('05 · a grazing contact between samples is detected even when both endpoints miss',()=>{
  const e=new Resident(hall);
  e.pos=pt(14,27.7);
  e.yaw=0;
  e.go('덮침');
  e.age=53;
  const palm=strikePoint(53,1);
  const p=pt(e.pos.x+palm.x+.383,e.pos.z+palm.z+attacks.lunge.step/2);
  const gap=()=>D(p,pt(e.pos.x+palm.x,e.pos.z+palm.z));
  assert.ok(gap()>.389);
  assert.equal(e.update(p),true);
  assert.ok(gap()>.389);
  assert.equal(e.contactSide,1);
});

test('05 · the lit frame before each wax contact freezes every joint and prop',()=>{
  const scenes={
    W01:pt(8,22),W03:pt(30,19),W07:pt(22,38),
    W09:pt(13.88,21,1),W10:pt(30,15,1),W13:pt(22.9,6,-1),
  };
  for(const [id,q] of Object.entries(scenes)){
    let hit;
    for(const save of [false,true]){
      const camera=new PerspectiveCamera(72,16/9,.03,100);
      const p=new Player(camera);
      p.reset(q.x,q.z,0);p.pos.f=q.f;
      const level={grid:hall.grid,theme:{wallH:8},groundAt:()=>floorAt(q),
        isWaterAt:()=>false,colliders:hall.grids[q.f]};
      const root=new Group(),w=new WaxHunt(hall,root,noop,new Texture());
      const f=w.figures.find(a=>a.id===id);
      function matrix(fig){
        const values=[];
        root.getObjectByName(fig.id).traverse(o=>values.push(...o.matrixWorld.elements));
        return values;
      }
      const permanent=()=>w.figures.filter(a=>!a.eligible).map(matrix);
      root.updateMatrixWorld();
      const frozen=permanent();
      let before;
      w.awaken();
      for(let i=1;i<=150;i++){
        if(save&&i===hit){
          assert.equal(f.reach,20);
          before=matrix(f);
          p.flashOn=true;
          p.yaw=Math.atan2(q.x-f.pos.x,q.z-f.pos.z);
          p.pitch=Math.atan2(waxPoint(f,f.rigPose.head).y-camera.position.y,D(f.pos,q));
        }
        const step=p.update(1/60,i/60,level);
        const killer=w.update(p,camera,step);
        root.updateMatrixWorld();
        if(killer){
          assert.ok(!save && killer===f && f.reach===21);
          assert.ok(D(waxPoint(f,f.rigPose.arms[1].wrist),q)<.32);
          hit=i;
          break;
        }
      }
      assert.ok(hit);
      assert.deepEqual(permanent(),frozen);
      if(save){
        assert.ok(f.observed && f.reach===0);
        assert.deepEqual(matrix(f),before);
        if(id==='W10')assert.equal(f.flank,false);
      }
    }
  }
});

test('05 · silent exhibits, distinct warning sources and immediate sound cancellation',()=>{
  const calls=[];
  const bank={enter:noop,play(key,options){
    const voice={key,options,stop(){this.stopped=true;}};
    calls.push(voice);
    return voice;
  }};
  const enemy=new Resident(hall);
  enemy.pos=pt(14,27.7);enemy.yaw=0;
  const wax=new WaxHunt(hall,null);
  const game={player:{pos:pt(14,29)},settings:{},audio:{mixer:{bank}}};
  const sound=new HouseSound({map:hall,wax,enemy,game});
  calls.length=0;
  for(const f of wax.figures)if(!f.eligible){
    for(const name of ['관절','끌림','마찰','밀랍'])sound.play(name,f.pos);
  }
  assert.equal(calls.length,0);
  for(const kind of Object.keys(attacks)){
    enemy.attackKind=kind;
    enemy.attackSide=kind==='sweep'?-1:0;
    sound.play('덮침',enemy.pos);
    const voice=calls.at(-1);
    assert.equal(voice.options.duration,attacks[kind].first/60);
    if(kind==='sweep')assert.ok(voice.key==='lining'&&voice.options.point.x<enemy.pos.x);
    else assert.ok(voice.key==='breath'&&voice.options.point.y>1.7);
    sound.play('취소',enemy.pos);
    assert.equal(voice.stopped,true);
  }
  assert.notEqual(calls[0].options.rate,calls[2].options.rate);
});
