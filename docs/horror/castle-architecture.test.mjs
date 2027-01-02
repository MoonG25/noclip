import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Blueprint, stairs, stairPoint, pt, along} from '../../src/house/map.js';
import {southWindows} from '../../src/house/fortress.js';

test('05 · opaque court masonry and oak interrupt clear glazing at two eye heights',()=>{
  const m=new Blueprint(7);
  assert.equal(m.courtPiers.length,12);
  for(const y of [1.12,1.65]) {
    const sight=(z,v)=>m.ray(along(pt(14,z),1.62),along(pt(30,v),y),true);
    assert.ok(sight(22,22));
    assert.ok(!sight(19.1,19.1));
    assert.ok(!sight(20,20));
    assert.ok(!sight(18.4,27.6));
    assert.ok(sight(18.3,27.6));
  }
  assert.ok(m.ray(along(m.spawn,1.62),along(m.home,1.65),true));
});

test('05 · the bed curtains conceal the corners but leave the view over the mattress',()=>{
  const m=new Blueprint(7);
  for(const y of [1.12,1.65]) {
    const sight=z=>m.ray(along(pt(32.9,z,1),1.62),along(pt(37.1,z,1),y),true);
    assert.ok(!sight(38.1));
    assert.ok(sight(39.5));
  }
  const basin=m.items.find(i=>i.k==='basin');
  assert.ok(southWindows.some(w=>w.x===basin.x && w.f===basin.f && w.sill>basin.height && !w.fit));
  assert.ok(!m.clear(basin,basin));
  for(const {x,f,w,sill,head} of southWindows){
    assert.ok(head>sill && head<3.84);
    assert.ok(f || x+w/2<=20.2 || x-w/2>=23.8);
  }
});

test('05 · swept headroom and continuous risers across all flights',()=>{
  const m=new Blueprint(7);
  for(const [i,s] of stairs.entries()) {
    for(let j=0;j<24;j++) for(const offset of [-.46,0,.46]){
      const q=stairPoint(i,(j+.5)/24,2+offset);
      if(!s.spiral) q.x+=offset;
      assert.ok(m.ray(along(q,.2),along(q,2.02),true),s.name+' '+j);
      assert.ok(!m.ray(along(q,-.08),along(q,.2),true),s.name+' '+j);
    }
  }
  for(const arch of m.arches){
    const horizontal=arch.w>arch.d;
    const across=(u,h)=>{
      const p=s=>along(pt(arch.x+(horizontal?u:s),arch.z+(horizontal?s:u),arch.f),h);
      return m.ray(p(-.24),p(.24),true);
    };
    const high=arch.f===-1?2.31:3.05;
    assert.ok(across(0,high));
    assert.ok(!across(.44*Math.max(arch.w,arch.d),high));
  }
});
