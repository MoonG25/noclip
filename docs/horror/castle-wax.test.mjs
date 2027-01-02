import test from 'node:test';
import assert from 'node:assert/strict';
import {Group, PerspectiveCamera, Texture, Vector3} from 'three';
import {Blueprint, D, floorAt, pt} from '../../src/house/map.js';
import {WaxHunt, waxPoint} from '../../src/house/wax.js';
import {wardrobe} from '../../src/house/waxWardrobe.js';
import {Escape} from '../../src/house/escape.js';
import {HouseState} from '../../src/house/session.js';
import {Resident} from '../../src/house/hunt.js';
import {residentFoot} from '../../src/house/sound.js';
import {acousticPath} from '../../src/audio/spatial.js';

function exhibit(seed,pos,root) {
  const m=new Blueprint(seed),camera=new PerspectiveCamera(72,16/9,.03,100),events=[];
  const w=new WaxHunt(m,root,(ev,a)=>events.push([w.now,ev,w.figures.find(f=>f.pos===a).id]),new Texture());
  const player={pos,crouch:0,flashOn:false,flashlight:{intensity:1}};
  const tick=(noise=0)=>w.update(player,camera,noise);
  const lookAt=f=>{
    camera.position.set(player.pos.x,floorAt(player.pos)+1.62,player.pos.z);
    camera.lookAt(waxPoint(f,f.rigPose.head));
    player.flashOn=true;
  };
  return {w,m,camera,events,tick,player,lookAt};
}
const ids=['W01','W03','W07','W09','W10','W13'];
test('05 · only the local servant turns for the hinge, and noise alone cannot pursue',()=>{
  for(const [seed,id] of [[7,'W03'],[42,'W10'],[41,'W09']]){
    const {m,w,tick,player,events}=exhibit(seed,pt(38,7,-2));
    const home=w.figures.map(f=>[f.id,{...f.pos},f.yaw]);
    for(let i=0;i<60;i++)tick(1);
    assert.deepEqual(events,[]);
    w.awaken();
    assert.deepEqual(w.figures.filter(f=>f.active).map(f=>f.id),ids);
    for(let i=0;i<90;i++){
      assert.ok(!tick(1));
      assert.ok(w.figures.every(f=>!f.path.length&&!f.hunting&&!f.stride&&!f.reach));
    }
    assert.deepEqual(events,[[1,'관절',id]]);
    player.pos=m.doors.secret.approach;
    let caught;
    for(let i=0;i<120&&!caught;i++)caught=tick();
    assert.equal(caught?.id,id);
    assert.equal(caught.reach,21);
    const retry=exhibit(seed,player.pos);
    assert.deepEqual(retry.w.figures.map(f=>[f.id,f.pos,f.yaw]),home);
    assert.ok(!retry.w.awake);
  }
});

test('05 · hearing behind a shut panel does not reveal either hiding place',()=>{
  function scenario(x,z){
    const {w,m,player,tick}=exhibit(7,pt(30,19));
    w.awaken();
    for(let i=0;i<62;i++)tick();
    const f=w.lead;
    assert.equal(f.reach,20);
    m.unlock('secret');
    m.rotateDoor('secret',.015);
    player.pos=pt(x,z);
    const frames=[];
    for(let i=0;i<40;i++){
      assert.equal(tick(i?0:.42),undefined);
      assert.ok(!f.hunting&&!f.path.length&&!f.reach&&!w.lead);
      frames.push([{...f.pos},f.yaw,f.stride,f.rigPose.headRot.toArray()]);
    }
    return frames;
  }
  assert.deepEqual(scenario(35,20),scenario(37,21));
});

test('05 · W01 holds both chair rails, releases without a snap, and leaves the empty seat',()=>{
  const root=new Group();
  const {w,m,lookAt,tick,player}=exhibit(7,pt(13.9,25),root);
  const f=w.figures[0],chair=root.children[0];
  root.updateMatrixWorld();
  const fixed=chair.matrixWorld.clone();
  w.awaken();
  for(let t=1;t<=150;t++){
    const prev=f.rigPose;
    assert.equal(tick(),undefined);
    assert.ok(m.clear(f.pos,f.pos,.25));
    if(t<=24){
      assert.equal(f.stride,0);
      for(const [i,arm] of f.rigPose.arms.entries())assert.ok(arm.wrist.distanceTo(prev.arms[i].wrist)<.12);
    }
    if(t===9){
      lookAt(f);
      const held=f.rigPose;
      for(let j=0;j<75;j++){
        tick();
        assert.equal(f.motion.rise,9);
        assert.equal(f.rigPose,held);
        for(const arm of held.arms){
          const wrist=waxPoint(f,arm.wrist);
          assert.ok(Math.abs(wrist.y-.028-.671)<1e-6);
          assert.ok(Math.abs(Math.abs(wrist.z-25)-.232)<.001);
          assert.ok(Math.abs(wrist.x-7.574)<.206);
        }
      }
      player.flashOn=false;
    }
  }
  assert.ok(f.stride>9&&f.pos.x>12);
  player.pos=pt(38,8,-2);
  const last={...f.pos};
  for(let i=0;i<90;i++)tick();
  root.updateMatrixWorld();
  assert.deepEqual(f.pos,last);
  assert.deepEqual(chair.matrixWorld,fixed);
  assert.equal(f.motion.unfold,0);
  assert.equal(f.motion.rise,24);
});

test('05 · W09 slides a hand around the linen and W13 drags a heel before straightening',()=>{
  const {w,tick}=exhibit(41,pt(11,20,1));
  const f=w.figures[8];
  w.awaken();
  let out=false;
  for(let i=0;i<38;i++){
    tick();
    const {arms,prop}=f.rigPose;
    const right=arms[1].wrist.clone().sub(prop);
    const left=arms[0].wrist.clone().sub(prop);
    assert.ok(Math.abs(left.x+.157)<1e-6&&Math.abs(left.y+.024)<1e-6);
    if(right.x>.263)out=true;
    if(right.y>0)assert.ok(out&&right.z>.092);
  }
  assert.ok(out);
  const cellar=exhibit(19,pt(23,8.8,-1)),keeper=cellar.w.figures[12];
  cellar.w.awaken();
  for(let i=0;i<17;i++){
    cellar.tick();
    const {chest,hip,legs}=keeper.rigPose;
    assert.ok(legs[0].ankle.y<.091);
    if(i===8)assert.ok(chest.z-hip.z>.19&&legs[0].ankle.z<0);
    if(i===16)assert.ok(chest.z-hip.z<.095);
  }
  assert.ok(cellar.events.some(([t,ev,id])=>t===1&&ev==='끌림'&&id==='W13'));
});

test('05 · W10 turns first, touches the shoulder seam and only then steps out',()=>{
  const {w,tick}=exhibit(42,pt(32.97,20,1));
  const f=w.figures[9],initial=f.yaw;
  w.awaken();
  for(let t=0;t<8;t++)tick();
  assert.ok(Math.abs(f.yaw-initial)>1&&f.flank);
  assert.equal(f.stride,0);
  const {head,headRot,arms}=f.rigPose;
  const chin=new Vector3(0,-.068-wardrobe.W10.chin,.058).applyEuler(headRot).add(head);
  const seam=arms[0].shoulder.clone().add(new Vector3(0,.065,.028));
  assert.ok(chin.distanceTo(seam)<.001);
  tick();
  assert.ok(f.stride>0);
});

test('05 · peripheral candlelight counts only inside the actual viewport',()=>{
  const {m,w,camera,lookAt,player,tick}=exhibit(7,pt(30,19));
  const f=w.figures[2];
  w.awaken();
  lookAt(f);
  player.flashOn=false;
  m.lamps=[{x:f.pos.x,y:1.9,z:f.pos.z,r:.85}];
  const half=Math.atan(camera.aspect*Math.tan(camera.fov*Math.PI/360));
  camera.rotateY(half-.01);
  tick();
  assert.ok(f.observed&&f.observedBy===m.lamps[0]&&!f.stride);
  camera.rotateY(.13);
  tick();
  assert.ok(!f.observed&&!f.observedBy&&f.stride>0);
});

test('05 · the incumbent owns the shared threshold and contact cannot transfer',()=>{
  const {w,player,tick}=exhibit(7,pt(30,33.4));
  const maid=w.figures[2],usher=w.figures[6];
  maid.pos=pt(29.45,32.8);
  usher.pos=pt(30.55,32.8);
  maid.yaw=usher.yaw=0;
  w.awaken();
  tick();
  assert.equal(w.lead?.id,'W07');
  player.pos.z=32.99;
  for(let j=0;j<15;j++){
    tick();
    assert.equal(w.lead?.id,'W07');
    assert.ok(!maid.stride&&!maid.reach&&!maid.path.length);
  }
  player.pos.z=29.8;
  maid.yaw=Math.PI;
  tick();
  assert.equal(w.lead?.id,'W03');
  assert.equal(usher.reach,0);
  for(let j=0;j<15;j++){
    player.pos.z=j%2?29.8:33.4;
    assert.ok(!tick(1));
    assert.equal(maid.reach+usher.reach,0);
    assert.ok(w.figures.filter(f=>f.hunting).length<=1);
  }
});

test('05 · W07 can catch a hesitation only before the bridge safety line',()=>{
  const {m,w,player,tick}=exhibit(7,pt(22,40));
  const escape=new Escape(m);
  escape.iron=true;
  w.awaken();
  m.unlock('gate');
  let killer;
  for(let i=0;i<200&&!killer;i++){
    player.pos.z=Math.min(48.58,40+i/12);
    assert.ok(!escape.safe(player.pos));
    killer=tick();
  }
  assert.equal(killer?.id,'W07');
  assert.ok(killer.pos.z>47&&D(killer.pos,player.pos)<.85);
  player.pos.z=49;
  assert.ok(escape.safe(player.pos));
});

test('05 · a continuous body sweep never pushes or crosses a static exhibit',()=>{
  const {w,m}=exhibit(7,pt(14,30));
  for(const f of w.figures.filter(f=>!f.eligible)){
    const a={...f.pos},p=pt(a.x-.8,a.z,a.f);
    for(let i=0;i<28;i++){
      p.x+=.083;
      m.resolve(p,.32);
      w.separate(p,.32);
      assert.ok(D(a,p)>=.539,f.id);
      assert.deepEqual(f.pos,a);
    }
    assert.ok(p.x<a.x,f.id);
  }
});

test('05 · same nearby foot, closed panel suppresses camera stress and attenuates sound',()=>{
  for(const open of [false,true]){
    const map=new Blueprint(7),events=[];
    const enemy=new Resident(map,id=>events.push(id));
    const player=pt(34.7,20),noop=()=>{};
    enemy.pos=pt(33.3,20);
    enemy.yaw=Math.PI/2;
    const level={enemy,map,actor:{update:noop},view:{update:noop},updateLocks:noop,
      escape:{prompt:noop,target:noop},step:()=>enemy.update(player,0,0),fraction:0};
    const game={level,settings:{},player,fx:{show:noop,fade:1},tape:{},hud:{update:noop,prompt:noop}};
    const state=game.state=new HouseState(game);
    if(open)map.unlock('secret');
    const path=acousticPath(level,{...player,y:1.62},residentFoot(enemy,enemy.pos));
    assert.equal(path.kind,open?'open':'wall');
    assert.equal(path.gain,open?1:.24);
    for(let i=0;i<12;i++){
      state.update(1/60);
      assert.equal(enemy.los,open);
      assert.equal(game.fx.stress>0,open);
    }
    assert.equal(events.includes('발견'),open);
    assert.equal(events.includes('추적'),open);
  }
});
