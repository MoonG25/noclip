import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Blueprint, pt, D } from '../../src/house/map.js';
import { Resident } from '../../src/house/hunt.js';
const m=new Blueprint(7);

test('05 · the predicted landing is not remembered as a sighting',()=>{
  const a=new Resident(m),b=new Resident(m);
  for(const e of [a,b]){
    for(let i=0;i<30;i++)e.update(pt(14,22-i*.04),0,0);
    assert.equal(e.evidence.source,'glass');
    assert.equal(e.evidence.time,30);
    assert.equal(e.evidence.heading,Math.PI);
    assert.equal(e.evidence.expires,270);
    assert.deepEqual(e.memory,pt(14,20.84));
    assert.deepEqual(e.intercept.point,pt(24,14));
  }
  const routeA=pt(22,10,-2),routeB=pt(21,13,-6);
  for(let i=0;i<360&&a.state!=='수색';i++){
    a.update(routeA,1,0);
    b.update(routeB,1,0);
    assert.deepEqual(a.pos,b.pos);
    assert.deepEqual(a.goal,b.goal);
  }
  assert.equal(a.state,'수색');
  const wait=structuredClone(a.pos);
  assert.ok(D(wait,pt(24,14))<.1);
  assert.deepEqual(a.search,pt(14,20.84));
  for(let i=0;i<30;i++)a.update(routeA,1,0);
  assert.deepEqual(a.pos,wait);
  for(let i=0;i<320;i++)a.update(routeA,1,0);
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
  for(let i=0;i<63;i++)e.update(pt(15.4,28),0,0);
  assert.equal(e.state,'헛손질');
  assert.deepEqual(beats,[1,2]);
  assert.equal(e.contactAge,undefined);
});
