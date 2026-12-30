// Continuous controller adapted for asynchronous recordings from docs/horror/walk.mjs.
// No warps or AI overrides. It knows every target and simulates 20 steps per second.
import {boot} from './browser.mjs';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {run,shot,done}=await boot('?test',1440,810);
const rows=[];
try{
 for(const level of [0,1,2,3]){
   let won=false;
   for(const seed of [1996,314,42,1015,1,715,8,57,901,602]){
    const info=await run(async([i,seed])=>{
      const n=window.__noclip,g=n.game,s=g.growth;
      if(s.a){g.go('hold');await s.abandon()}
      if(g.mode==='caught')g.go('hold');
      await s.start(i,seed);
      const {level:l,player:p}=g;
      if(!s.a)throw Error(s.v.error);
      if(i===0)p.keys.add('KeyC');
      if(i===1)p.flashOn=true;
      const step=()=>{
        g.time+=.05;g.update(.05);
      };
      function approach(q,end){
        for(let j=0;j<190&&g.mode==='playing';j++){
          const {x,z}=l.wrapDelta(q.x-p.pos.x,q.z-p.pos.z),d=Math.hypot(x,z);
          if(end?g.target===q:d<.18)return true;
          p.yaw=Math.atan2(-x,-z);p.pitch=end&&q!==l.exit?Math.atan2(q.y-p.groundY-1.62,d):-.04;
          p.keys.add('KeyW');step();p.keys.delete('KeyW');
        }
        return false;
      }
      for(let k=0;k<=l.goalTotal&&g.mode==='playing';k++){
        const options=l.exit.unlocked?[l.exit]:l.items.filter(o=>o.type===g.goal.item&&!o.taken);
        const [{o,path}]=options.map(o=>({o,path:l.findPath(...l.cellAt(p.pos.x,p.pos.z),...l.cellAt(o.x,o.z))})).sort((a,b)=>a.path.length-b.path.length);
        for(const cell of path)if(!approach(l.center(...cell),false))break;
        if(g.mode==='playing'&&approach(o,true))n.interact();
        await Promise.resolve();
      }
      if(s.result)await s.result;
      if(g.mode==='caught')g.go('hold');
      return {level:i,seed,seconds:+g.levelT.toFixed(1),have:g.have,alarms:g.recording.detections,outcome:s.r?.outcome||'stuck'};
    },[level,seed]);
    console.log(info);rows.push(info);
    if(info.outcome==='escape'){won=true;break}
   }
   assert.ok(won,'No escape for '+level);
 }
 writeFileSync(new URL('./playthrough.json',import.meta.url),JSON.stringify(rows,null,2));
} finally{await done()}
