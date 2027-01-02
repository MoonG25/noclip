import test from 'node:test';
import assert from 'node:assert/strict';
import { Blueprint, along, stairPoint, stairs } from '../../src/house/map.js';
import { acousticPath } from '../../src/audio/spatial.js';
import { RNG } from '../../src/core/rng.js';

test('05 · indexed acoustic rays match full solid scans before and after each unlock',()=>{
  const rng = new RNG(5014);
  const point = () => ({x:rng.range(2,42),z:rng.range(2,42),y:rng.range(-7.9,22)});
  for(const seed of [7,41,42]){
    const map=new Blueprint(seed);
    const indexed={map}, full={map:{solids:map.solids,holes:map.holes}};
    const check=(a,b)=>assert.deepEqual(acousticPath(indexed,a,b),acousticPath(full,a,b));
    for(const step of [null,'secret','side','gate']){
      if(step)map.unlock(step);
      for(const door of Object.values(map.doors)){
        const a=along(door.approach,1.62);
        const b={x:2*door.x-a.x,y:a.y,z:2*door.z-a.z};
        check(a,b);
        check(b,a);
      }
      for(let i=0;i<stairs.length;i++){
        const a=along(stairPoint(i,.1),1.62), b=along(stairPoint(i,.93),.04);
        check(a,b);
        check(b,a);
      }
      check({x:14,y:1.62,z:21},{x:30,y:1.23,z:22});
      check({x:14,y:1.62,z:22},{x:14,y:5.8,z:22});
      for(let i=0;i<60;i++){
        const a=point(),b=point();
        check(a,b);
        check(b,a);
      }
    }
  }
});
