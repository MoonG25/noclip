import fs from 'node:fs';
import assert from 'node:assert/strict';
import {routes} from './stealth-path.mjs';

export const cases=Object.entries(routes).map(([name,{seed}])=>({name,seed,route:name,end:7900,expected:'safe'}));
const windowWalk=[[1,'aim',15.5,22],[1,'KeyW',true],[1,'ShiftLeft',true],[98,'KeyW',false],
  [98,'ShiftLeft',false],[99,'aim',28.7,22],[105,'KeyC',true]];
cases.push({name:'idle',end:420,shots:[33,152],expected:'alive'},
  {name:'low',end:345,events:windowWalk,shots:[164,240]},
  {name:'stand',end:345,events:[...windowWalk,[154,'KeyC',false]],shots:[164,240]},
  {name:'pass',end:365,events:[...windowWalk,[146,'KeyA',true],[350,'KeyA',false]]},
  {name:'range',end:345,events:[...windowWalk,[145,'KeyC',false],[145,'KeyS',true],
    [145,'ShiftLeft',true],[202,'KeyS',false]]},
  {name:'door',route:'east',stop:'secret',end:1450,expected:'W03',events:[[1,'aim',34,18]]},
  {name:'turn',route:'east',stop:'secret',end:1450,expected:'alive',events:[[1,'aim',34,18],[43,'KeyQ',true]],shots:[1323]},
  {name:'caught',route:'bedrooms',seed:42,stop:'secret',end:1780,expected:'resident',events:[[1,'aim',32.4,18.4]],shots:[1500,1610]});
export async function install(run){
  await run(async()=>{
    const {routes,pilot}=await import('/docs/horror/stealth-path.mjs');
    const style=document.createElement('style');
    style.textContent='#titlecard{display:none!important}';
    document.head.append(style);
    window.beginWalk=({name,route,seed=7,end,stop,events=[],rows})=>{
      n.startGame(5,seed);
      const l=g.level,e=l.enemy,w=l.wax;
      const result=window.log={name,seed,actions:[],inputs:[],wax:[],frames:[],events:[],floors:[]};
      const send=(code,down)=>{result.inputs.push([l.now,code,+down]);key(code,down)};
      const turn=(dx,dy)=>{
        const k=.0022*g.settings.sens,x=Math.round(dx/k),y=Math.round(dy/k);
        if(x||y)result.inputs.push([l.now,x,y]);
        look(dx,dy);
      };
      if(rows)routes[name]={rows,targets:routes[route]?.targets};
      const driver=route&&pilot(rows?name:route,p,send,turn);
      let stopped=!driver,elapsed=0,last,trace=0;
      window.stepWalk=()=>{
        if(!stopped){
          const act=driver.step();
          if(act)result.actions.push([l.now,act]);
          if(stop===act&&stop)stopped=true;
        }else{
          elapsed++;
          for(const [t,k,a,b] of events)if(t===elapsed){
            if(k==='aim')turn(p.yaw-Math.atan2(p.pos.x-a,p.pos.z-b),p.pitch+.056);
            else send(k,a);
          }
        }
        tick();
        const {x,z,f}=p.pos;
        if(f!==result.floors.at(-1)?.[1])result.floors.push([l.now,f]);
        while(trace<(l.trace?.length||0)){
          const [time,id,...position]=l.trace[trace++];
          if(id!=='발')result.events.push([time,id,...position,e.attackKind,e.contactSide]);
        }
        const lead=w.lead;
        const signature=[lead?.id,lead?.area,lead?.reach||0,...w.figures.filter(f=>f.observed).map(f=>f.id)];
        if(last!==String(signature)){result.wax.push([l.now,...signature]);last=String(signature)}
        if(l.now%30===1||l.finish||l.now===end)
          result.frames.push([l.now,+x.toFixed(3),+z.toFixed(3),f,driver?.index,e.state,e.los,+e.pos.x.toFixed(3),+e.pos.z.toFixed(3),e.pos.f,g.fx.stress]);
        if(l.finish||l.now>=end){
          result.last=l.now;
          result.result=l.finish==='safe'?'safe':l.killer?.id||(l.finish?'resident':'alive');
          return result.result;
        }
      };
    };
  });
}
export default async function({run,shot,out}){
  await install(run);
  const runs=[];
  const scripts=process.env.STEPS?JSON.parse(process.env.STEPS):cases;
  for(const script of scripts){
    await run(c=>beginWalk(c),script);
    for(const tick of script.shots||[]){
      if(await run(t=>{while(!log.result&&g.level.now<t)stepWalk();return g.level.now===t},tick))await shot(script.name+'-'+tick);
    }
    const r=await run(()=>{while(!log.result)stepWalk();return log});
    console.log(r.name,r.last,r.result,r.frames.at(-1).slice(1,5),r.events.map(([t,k])=>t+k).join(' '));
    if(!process.env.STEPS||script.shots)await shot(r.name);
    if(!['alive','safe'].includes(r.result)){
      await run(()=>tick(34));await shot(r.name+'-capture');
      await run(()=>tick(100));await run(()=>tap('KeyR'));
      assert.deepEqual(await run(()=>[g.mode,g.level.seed,g.level.wax.awake,g.level.now]),['house',r.seed,false,0]);
      r.retry=true;
    }
    fs.writeFileSync(out+'/'+r.name+'.json',JSON.stringify(r));
    runs.push(r);
  }
  if(!process.env.STEPS&&!process.env.SOURCE_ROOT){
    for(const c of cases)if(c.expected)assert.equal(runs.find(r=>r.name===c.name).result,c.expected,c.name);
    assert.ok(runs.some(r=>r.result==='safe'&&!r.events.some(a=>a[1]==='발견')));
    const get=name=>runs.find(r=>r.name===name);
    assert.ok(get('turn').wax.some(([t,id,,reach])=>t===1322&&id==='W03'&&reach===20));
    assert.equal(get('low').events.length,0);
    assert.equal(get('pass').events.length,0);
    assert.ok(get('pass').frames.at(-1)[2]<18);
    assert.ok(get('range').events.some(a=>a[1]==='거리 초과'));
    assert.ok(get('stand').events.some(a=>a[1]==='시야 상실'));
    assert.match(get('bedrooms').events.map(a=>a[1]).join(' '),/발견.*시야 상실.*수색.*발견.*확정.*헛손질/);
  }
}
