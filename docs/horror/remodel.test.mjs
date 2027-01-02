import { test } from 'node:test';
import assert from 'node:assert/strict';
import {Blueprint,brassSites,chambers,pt,along,floorAt,stairPoint} from '../../src/house/map.js';
import {floors,stairs,elevation,floorName,openings,inPlan} from '../../src/house/levels.js';
import {Escape} from '../../src/house/escape.js';

test('05 · eight storeys share a surface convention with fifteen stair flights',()=>{
  assert.deepEqual(floors.map(elevation),[-8,-4,0,4,8,12,16,20]);
  assert.deepEqual(floors.map(floorName),['지하 2층','지하','1층','2층','3층','4층','5층','6층']);
  assert.equal(stairs.length,15);
  const map=new Blueprint(7);
  for(const [i,s] of stairs.entries()){
    const row=map.nav.ends[i];
    assert.equal(floorAt(stairPoint(i,0)),elevation(s.from));
    assert.equal(floorAt(stairPoint(i,1)),elevation(s.to));
    for(const landing of [row[0],row.at(-1)]){
      assert.ok(inPlan(landing),s.name);
      assert.ok(map.nav.path(map.spawn,landing).length,s.name);
      assert.ok(map.nav.path(landing,map.spawn).length,s.name);
      assert.ok(map.ray(along(landing,.15),along(landing,2.02),true),s.name);
    }
    const midpoint=stairPoint(i,.5);
    for(const radius of [.285,.32])for(const dir of [-1,1]){
      const q={...midpoint};
      for(let j=1;j<=60;j++){
        const {x,z}=stairPoint(i,.5+dir*j/120);
        Object.assign(q,{x,z});
        if(j===60 && s.spiral) q.z+=.01;
        map.resolve(q,radius);
        assert.ok(Math.abs(q.y-elevation(s.from)-2-dir*j/30)<.02,s.name);
      }
      assert.equal(q.f,dir===1?s.to:s.from,s.name);
    }
  }
});

test('05 · all original and new candidate sites have a reachable hint and working height',()=>{
  const map=new Blueprint(19);
  assert.equal(chambers.length,3);
  assert.deepEqual(brassSites.slice(0,7).map(k=>[k.x,k.z,k.f]),
    [[39,32,0],[33,5,0],[5,12,0],[23,4,-1],[6,29,1],[39,36,1],[19,5,1]]);
  assert.deepEqual(brassSites.slice(7).map(k=>k.f),[-2,-3,-4,-5,-6]);
  for(const key of brassSites){
    assert.equal(key.y,elevation(key.f)+1);
    assert.ok(map.nav.path(map.spawn,key.hint).length,key.area);
    assert.ok(map.nav.path(key.hint,key.approach).length,key.area);
    assert.ok(map.ray(along(key.approach,1.62),key),key.area);
    assert.ok(!map.grids[key.f].hits(key.approach.x,key.approach.z,.32),key.area);
    const [text,target]=new Escape({brass:key}).hint();
    assert.ok(text.startsWith(floorName(key.f)));
    assert.notDeepEqual([target.x,target.z],[key.x,key.z]);
  }
});

test('05 · galleries overlook real voids, adjacent floors and the exit remain sealed',()=>{
  const map=new Blueprint(7), exit=new Escape(map);
  for(const f of floors){
    const base=elevation(f);
    const slab=map.slabs.find(q=>q.f===f);
    assert.ok(!map.ray({...slab,y:base+.02},{...slab,y:base-.2},true),floorName(f));
    if(f)assert.equal(exit.safe(pt(22,50,f)),false);
  }
  for(const entry of Object.keys(openings)){
    const f=Number(entry),y=elevation(f);
    for(const [l,r,t,b] of openings[f]){
      const p=pt((l+r)/2,(t+b)/2,f);
      assert.ok(map.grids[f].hits(p.x,p.z,.32));
      assert.ok(map.ray({...p,y:y+1.62},{...p,y:y-2.5},true));
    }
  }
  assert.ok(map.ray({x:38,y:1.65,z:33},{x:38,y:10,z:33},true));
  assert.ok(map.ray({x:11,y:1.75,z:28},{x:11,y:7.5,z:28},true));
  for(const f of [-3,-5,-6]){
    const q=pt(22,f===-3?41:15,f);
    for(let i=0;i<150;i++){q.z+=.09;map.resolve(q,.32);}
    assert.ok(q.z<(f===-3?42:16));
  }
});
