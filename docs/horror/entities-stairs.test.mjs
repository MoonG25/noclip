import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera} from 'three';
import {Blueprint,pt,stairs,floorAt,D,stairPoint} from '../../src/house/map.js';
import {Resident} from '../../src/house/hunt.js';
import {WaxHunt} from '../../src/house/wax.js';

// Exercise the real patrol controller in both directions, with the player
// hidden. A remote footfall can no longer order a trip between storeys.
const map=new Blueprint(7);
for(const [i,s] of stairs.entries())test('05 · 옆집 사람의 왕복과 인형의 계단 경계 · '+s.name,()=>{
  const camera=new PerspectiveCamera(72,16/9,.03,120);
  const row=map.nav.ends[i], from=row[0], to=row.at(-1);
  const actor=new Resident(map);
  actor.pos=pt(from.x,from.z,from.f);
  const hidden=s.from===-2||s.from===-1?pt(22,12,-6):pt(38,10,-2);
  const hunt=new WaxHunt(map,null);
  hunt.awaken();
  const floors=hunt.figures.map(f=>f.pos.f);
  for(const target of [to,from]){
    const direction=s.spiral?1:(target===to?1:-1)*Math.sign(s.hi-s.lo);
    const goal=pt(target.x,target.z+direction*.46,target.f);
    assert.ok(map.clear(goal,goal,.285));
    actor.round=[goal];
    actor.path.length=actor.replan=actor.pause=0;
    let onStairs=false,arrived=false;
    for(let tick=0;tick<600;tick++){
      const a={...actor.pos};
      actor.update(hidden,1,0);
      const p=actor.pos;
      assert.ok(Math.hypot(D(a,p),floorAt(p)-floorAt(a))<.25);
      if(p.f===i+2)onStairs=true;
      if(p.f===goal.f&&D(p,target)<.61){arrived=true;break;}
    }
    assert.ok(arrived&&onStairs,JSON.stringify({at:actor.pos,goal,onStairs}));
    const player={pos:target,crouch:0,flashOn:false};
    for(let t=0;t<30;t++)hunt.update(player,camera,t%12?0:1);
    for(let j=1;j<60;j++){
      player.pos=stairPoint(i,target===from?j/60:1-j/60);
      const previous={...player.pos};
      hunt.separate(player.pos,.32);
      assert.deepEqual(player.pos,previous);
      assert.equal(hunt.update(player,camera,j%12?0:1),undefined);
      assert.ok(!hunt.lead);
      assert.ok(hunt.figures.every((f,k)=>f.pos.f===floors[k]&&!f.reach&&!f.path.length));
    }
  }
});
