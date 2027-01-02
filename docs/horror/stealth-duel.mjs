import fs from 'node:fs';
import assert from 'node:assert/strict';

// Isolated encounter fixture, never used to drive a walk. Only the initial
// transforms are staged. Neither detection nor the selected attack is set.
export default async function duel({run,shot,out,press}){
  await press('Shift');
  const results=[];
  for(const [kind,move,cue,escape,when] of [
    ['lunge',[],13,'KeyD',52],
    ['sweep',['KeyW','KeyA'],21,'KeyD',56],
    ['high',['KeyW'],19,'KeyC',60],
  ])for(const [mode,at] of [['hit',0],['evade',when],['late',when+1]]){
    await run(({move,cue,escape,at})=>{
      n.startGame(5,7);
      document.getElementById('titlecard').style.display='none';
      Object.assign(g.level.enemy.pos,{x:14,z:27.7});
      g.level.enemy.yaw=0;
      p.reset(14,30.3,0);p.pos.f=0;
      tap('KeyF');
      for(const code of move)key(code,true);
      window.until=t=>{
        while(g.mode==='house'&&g.level.now<t){
          const step=g.level.now+1;
          if(step===cue+1)for(const code of move)key(code,false);
          if(step===at)key(escape,true);
          tick();
        }
      };
    },{move,cue,escape,at});
    if(mode==='evade'){
      await run(t=>until(t),cue+12);
      await shot(kind+'-cue');
      await run(t=>until(t),when+7);
      await shot(kind+'-move');
    }
    const r=await run(()=>{
      until(103);
      const l=g.level,e=l.enemy;
      return {kind:e.attackKind,side:e.attackSide,hit:e.contactSide,finish:l.finish||null,
        trace:l.trace.filter(t=>t[1]!=='발'),tick:l.now,state:e.state};
    });
    console.log(kind,mode,r.state,r.tick);
    assert.equal(r.kind,kind);
    assert.equal(r.state,mode==='evade'?'헛손질':'포획');
    assert.equal(r.finish,mode==='evade'?null:'dead');
    results.push({mode,move,cue,escape,at,...r});
  }
  fs.writeFileSync(out+'/duels.json',JSON.stringify(results));
}
