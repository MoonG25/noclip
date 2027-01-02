import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Blueprint } from '../../src/house/map.js';
import { elevation } from '../../src/house/levels.js';

test('05 · upper lights stay open to sight, with solid jambs, sills and heads',()=>{
  const map=new Blueprint(7);
  const lights=map.walls.filter(w=>w.k==='glass' && w.f<=-3);
  assert.ok(lights.length>=53);
  for(const {x,z,w,d,f} of lights){
    const edge=Math.max(w,d)/2+.07;
    const point=(u,v,h)=>({
      x:x+(d>w?v:u),z:z+(d>w?u:v),y:elevation(f)+h,
    });
    for(const [u,h,open] of [[0,1.62,true],[0,.96,false],[0,3.32,false],
      [edge,1.62,false],[-edge,1.62,false]]){
      const start=point(u,-.6,h), end=point(u,.6,h);
      assert.equal(map.ray(start,end,true),open,JSON.stringify({f,x,z,u,h}));
      assert.equal(map.ray(end,start,true),open,JSON.stringify({f,x,z,u,h}));
      assert.ok(!map.ray(start,end));
    }
    assert.ok(map.grids[f].hits(x,z,.32));
  }

  // A grazing ray parallel with the window, beyond the old wall face,
  // must meet the outer cheek of every deepened reveal.
  const cheeks=map.reveals.filter(b=>b.type==='jamb');
  assert.ok(cheeks.length>=92);
  for(const {x,y,z,w,d} of cheeks) {
    const xAxis=w<d;
    const a={x:x-(xAxis?.16:0),y,z:z-(xAxis?0:.16)};
    const b={x:x+(xAxis?.16:0),y,z:z+(xAxis?0:.16)};
    assert.ok(!map.ray(a,b,true));
  }
});
