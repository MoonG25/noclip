import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Blueprint, pt, D, along, stairPoint } from '../../src/house/map.js';
import { Resident } from '../../src/house/hunt.js';
const m=new Blueprint(7);

test('05 · the predicted landing is not remembered as a sighting',()=>{
  const a=new Resident(m),b=new Resident(m);
  for(const e of [a,b]){
    e.pos=pt(28.7,22);
    e.yaw=-Math.PI/2;
    for(let i=0;i<15;i++)e.update(pt(15.5,22-i*.035),0,0);
    assert.equal(e.evidence.source,'glass');
    assert.equal(e.evidence.time,15);
    assert.equal(e.evidence.heading,Math.PI);
    assert.deepEqual(e.memory,pt(15.5,21.51));
    assert.ok(e.intercept.z < e.memory.z && e.path.length);
    assert.ok(m.clear(e.memory,e.intercept,.32));
  }
  const routeA=pt(15.5,21.5),routeB=pt(15.5,22.5);
  const origin={...a.pos};
  for(let i=0;i<300;i++){
    a.update(routeA,1,0);
    b.update(routeB,1,0);
    assert.ok(!a.los&&!b.los);
    for(const key of ['state','pos','yaw','goal','path','search','attackKind','motionX','motionZ','look'])
      assert.deepEqual(a[key],b[key],key);
    if(!i){
      assert.equal(a.state,'수색');
      assert.deepEqual(a.search,pt(15.5,21.51));
      assert.equal(a.goal,null);
      assert.equal(a.intercept,null);
      assert.equal(a.sample,null);
      assert.equal(a.replan,0);
      assert.equal(a.path.length,0);
    }
    if(i<216)assert.ok(D(a.pos,origin)<5);
  }
  assert.equal(a.state,'순찰');
  assert.equal(a.evidence,null);
});

test('05 · a footstep records a snapshot at hearing range, a hinge supersedes it',()=>{
  const e=new Resident(m);
  e.yaw=Math.PI;
  e.state='추적';
  const q=pt(30,36);
  assert.deepEqual(e.perceive(q,0,.42),{});
  assert.deepEqual(e.perceive(pt(30,26,1),0,1),{});
  e.remember(e.perceive(q,0,1));
  assert.equal(e.evidence.source,'step');
  assert.equal(e.state,'수색');
  assert.equal(e.evidence.strength,1);
  q.z=33;
  assert.equal(e.evidence.point.z,36);
  e.alert(m.doors.secret.approach);
  assert.equal(e.evidence.source,'hinge');
  assert.deepEqual(e.goal,m.doors.secret.approach);
  assert.equal(e.evidence.heading,null);
});

test('05 · a lost trail at each remote landing leads to its own stairheads',()=>{
  for(const floor of [-2,-1,-3,-4,-5,-6]){
    const e=new Resident(m);
    const near=m.nav.ends.flatMap(row=>[row[0],row.at(-1)]).filter(q=>q.f===floor);
    e.pos=pt(near[0].x,near[0].z,floor);
    e.alert(e.pos);
    for(let i=0;i<420&&e.state!=='순찰';i++)e.update(pt(14,30),1,0);
    assert.equal(e.state,'순찰');
    assert.equal(e.detour.length,1);
    for(const target of [e.goal,...e.detour]){
      assert.equal(target.f,floor);
      assert.ok(near.some(p=>D(p,target)<.001));
    }
  }
});

test('05 · moving through a lunge emits each footfall exactly once, a miss never captures',()=>{
  const beats=[];
  const e=new Resident(m,id=>{if(id==='발')beats.push(Math.floor(e.stride/.99));});
  e.pos=pt(14,27.7);
  e.yaw=0;
  e.active=true;
  e.go('덮침');
  for(let i=0;i<63;i++)e.update(i<32 ? pt(14,29.2) : pt(15.4,28),0,0);
  assert.equal(e.state,'헛손질');
  assert.deepEqual(beats,[1,2]);
  assert.equal(e.contactAge,undefined);
});

test('05 · a distant hinge and repeated hidden footsteps never command a sprint',()=>{
  const a=new Resident(m), b=new Resident(m);
  for(const e of [a,b]){
    e.alert(m.doors.gate);
    assert.equal(e.state,'순찰');
    e.pos=pt(30,22);
    e.yaw=Math.PI;
    e.update(pt(31,18),0,0);
    assert.equal(e.state,'추적');
    e.update(pt(33,18),1,.12);
    assert.equal(e.state,'수색');
  }
  const q=pt(33,20);
  a.update(q,0,1);
  b.update(q,0,0);
  assert.deepEqual(a.evidence.point,q);
  assert.equal(b.evidence.source,'sight');
  for(let i=0;i<90;i++){
    a.update(pt(33,19.8),1,i%20?0:1);
    assert.ok(a.speed<=1.76&&a.state==='수색'&&!a.los);
  }
});

test('05 · range hysteresis, first-tick release and immediate reacquisition',()=>{
  const log=[];
  const e=new Resident(m,id=>log.push(id));
  e.pos=pt(14,15);
  e.yaw=0;
  e.update(pt(14,28.79));
  assert.equal(e.state,'추적');
  assert.ok(e.pos.z>15);
  e.update(pt(14,30.98));
  assert.equal(e.state,'추적');
  const last=pt(e.pos.x,e.pos.z);
  e.update(pt(14,31.1));
  assert.deepEqual(e.search,last);
  assert.ok(log.includes('거리 초과'));
  assert.equal(e.state,'수색');
  assert.equal(e.memory,null);
  assert.equal(e.path.length,0);
  e.update(pt(14,30));
  assert.equal(e.state,'수색');
  e.update(pt(14,28.5));
  assert.equal(e.state,'추적');
  assert.equal(log.filter(id=>id==='발견').length,2);
});

test('05 · the 110° cone follows the face, and acquisition uses the actual stair rise',()=>{
  const e=new Resident(m);
  e.pos=pt(14,29);
  e.yaw=0;
  for(const look of [-.9,0,.9]){
    e.look=look;
    for(const degrees of [-56,-54,54,56]){
      const angle=look+degrees*Math.PI/180;
      const p=pt(14+Math.sin(angle),29+Math.cos(angle));
      assert.equal(!!e.perceive(p).seen,Math.abs(degrees)<55);
    }
  }
  const watcher=new Resident(m), p=stairPoint(1,.99);
  watcher.pos=pt(30,17.5);
  assert.ok(m.ray(along(watcher.pos,1.84),along(p,1.62),true));
  assert.ok(D(watcher.pos,p)<13.8&&!watcher.perceive(p).seen&&watcher.dist>13.8);
  watcher.pos.z=17.2;
  assert.ok(watcher.perceive(p).seen);
});

test('05 · cooldown does not push the target into a dead end',()=>{
  const e=new Resident(m), p=pt(14,29);
  e.pos=pt(14,28.38);
  e.yaw=0;
  e.cool=60;
  for(let i=0;i<55;i++){
    e.separate(p);
    e.update(p);
    assert.equal(e.state,'추적');
    assert.deepEqual(p,pt(14,29));
    assert.ok(D(e.pos,p)>.61);
  }
});

test('05 · losing sight at a corner, a slab and a spiral stair discards the entire route',()=>{
  for(const [from,visible,hidden] of [
    [pt(30,22),pt(31.4,18),pt(33,18)],
    [pt(14,20),pt(14,25),pt(14,25,1)],
    [pt(4,8.6),stairPoint(2,.4),stairPoint(2,.9)],
  ]){
    const e=new Resident(m);
    e.pos=from;
    e.yaw=Math.atan2(visible.x-from.x,visible.z-from.z);
    e.update(visible);
    assert.ok(e.los&&e.path.length);
    assert.ok(!m.ray(along(e.pos,1.84),along(hidden,1.62),true));
    e.update(hidden);
    assert.equal(e.state,'수색');
    assert.deepEqual(e.search,visible);
    assert.ok(!e.los&&!e.path.length&&!e.replan&&!e.sample&&!e.intercept);
  }
});

test('05 · the moving wooden leaf occludes rays and bodies in all three chambers',()=>{
  for(const seed of [7,41,42]){
    const map=new Blueprint(seed);
    const {secret}=map.doors;
    map.rotateDoor('secret',.32);
    const leaf=map.leaves[0];
    const side=s=>pt(leaf.x-s*leaf.v,leaf.z+s*leaf.u,secret.f);
    const a=side(.45),b=side(-.45);
    assert.equal(map.ray(along(a,1.62),along(b,1.62),true),false);
    assert.equal(map.ray(along(a,1.34),along(b,1.34)),false);
    assert.equal(map.clearLeaves(a,b,.01),false);
    const q=side(.3);
    map.resolve(q,.285);
    assert.ok(D(q,leaf)>=.3949);
    map.rotateDoor('secret',1);
    map.unlock('secret');
    assert.ok(map.ray(along(a,1.62),along(b,1.62),true));
    assert.ok(map.clearLeaves(a,b,.01));
  }
});

test('05 · the open service door leaves the west balcony escape traversable at full radius',()=>{
  const map=new Blueprint(41);
  map.unlock('secret');
  map.unlock('side');
  assert.equal(map.doors.side.x,7);
  const actor={...map.doors.side.approach};
  for(const target of [pt(7,25.5,1),pt(10.8,25.5,1)]){
    for(let k=64;k>0;k--){
      actor.x+=(target.x-actor.x)/k;
      actor.z+=(target.z-actor.z)/k;
      map.resolve(actor,.32);
    }
    assert.ok(D(actor,target)<.001);
  }
});
