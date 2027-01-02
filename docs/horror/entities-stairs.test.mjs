import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera} from 'three';
import {Blueprint,pt,stairs,floorAt,D} from '../../src/house/map.js';
import {Resident} from '../../src/house/hunt.js';
import {WaxHunt} from '../../src/house/wax.js';

// Each actor must use the movement controller in both directions. A pair of
// connected navigation nodes alone does not prove the turn at the top works.
const map=new Blueprint(7);
for(const [i,s] of stairs.entries())test('05 · 두 추격자의 왕복과 계단참 회전 · '+s.name,()=>{
  const camera=new PerspectiveCamera(72,16/9,.03,120);
  const row=map.nav.ends[i], from=row[0], to=row.at(-1);
  for(const resident of [true,false]){
    const hunt=resident?null:new WaxHunt(map,null);
    const actor=resident?new Resident(map):hunt.figures[2];
    actor.pos=pt(from.x,from.z,from.f);
    if(hunt){
      hunt.figures=[actor];hunt.awaken();
    }
    for(const target of [to,from]){
      // Stand beyond the top riser so an attacking actor has room to
      // finish the transition before entering its contact distance.
      const direction=s.spiral?1:(target===to?1:-1)*Math.sign(s.hi-s.lo);
      const goal=pt(target.x,target.z+direction*.46,target.f);
      assert.ok(map.clear(goal,goal,.285));
      if(resident)actor.alert(goal);
      else actor.path=map.nav.path(actor.pos,goal);
      const player={pos:goal,crouch:0,flashOn:false};
      let onStairs=false,arrived=false;
      for(let tick=0;tick<320;tick++){
        const a={...actor.pos};
        if(resident)actor.update(goal,0,0);
        else hunt.update(player,camera,0);
        const p=actor.pos;
        assert.ok(Math.hypot(D(a,p),floorAt(p)-floorAt(a))<.25);
        if(p.f===i+2)onStairs=true;
        if(p.f===goal.f&&D(p,target)<.61){arrived=true;break;}
      }
      assert.ok(arrived&&onStairs,JSON.stringify({resident,at:actor.pos,goal,onStairs}));
    }
  }
});
