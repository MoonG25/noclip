// 제4채널 · 임시 프로필과 실제 Grid, Three 그룹으로 능력 실행 검증.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector2,Vector3,Group,PerspectiveCamera} from 'three';
import {Grid} from '../../src/world/grid.js';
import {skills,catalog} from './index.js';
import {edit,forbidden,layout,refund} from './catalog.js';
import {activate} from './runtime.js';

function scene(id){
  const grid=new Grid({W:5,H:4,cell:4,doorW:2});
  for(let i=0;i<grid.size;i++)for (const d of [0,2])grid.setEdge(i,d,0);
  grid.setEdge(6,0,1);
  const level={grid,root:new Group(),items:[],theme:{goal:{item:'fuse'}},layout:{spawn:0},spawnDist:grid.distances(0),
    hitsCollider:()=>false,lineOfSight:(...args)=>grid.lineOfSight(...args),exit:{x:18,z:14},
    xy:k=>[grid.col(k),grid.row(k)],center:(x,y)=>({x:x*4+2,z:y*4+2}),wrapDelta:(x,z)=>({x,z})};
  const player={pos:new Vector3(7,0,6),yaw:-Math.PI/2,vel:new Vector2(),sanity:.2,battery:20,exhausted:id===186,
    flashlight:{charge:n=>player.battery+=n}};
  const entity={dist:6,pos:new Vector3(14,0,6),active:true,chasing:id===193,hear(x,z){this.heard={x,z};return true}};
  const g={player,level,entity,recording:{previous:new Vector3()},goal:{complete:true},camera:new PerspectiveCamera(),
    hud:{message:text=>g.message=text},audio:{sfx:{click(){g.clicks=(g.clicks||0)+1}},setTension:(n,d)=>g.duck=d,cue(){}}};
  const p={...skills.defaults(),history:[{level:0,pos:[7,0,6],outcome:'death',id:'death'}],rd:0};p.skills.equipped=[id];
  const s={p,g,a:{level:0,seconds:21,seed:33},secret:8,apply(){
      this.speed=1;this.m={sprint:1,crouch:1,noise:1};skills.effects(this,this.m)
    },save(change){change?.(p)},hook(name,id){this.trigger=[name,id]}};
  skills.setup(s,s.a);skills.begin(s,false);
  const t=s.a.skills;
  t.safe.push({level:0,seed:33,at:15,x:2,z:6});
  t.path.push({x:14,z:7,at:18},{x:14,z:6,at:20});
  if(id===194)player.yaw=Math.PI/2;
  return s;
}
function failFixture(s,id){
  const p=s.g.player,e=s.g.entity,t=s.a.skills;
  switch(id){
    case 181:p.exhausted=true;break;
    case 182:p.focused=true;break;
    case 183:e.dist=10;break;
    case 184:case 192:case 196:e.active=false;break;
    case 185:p.battery=100;break;
    case 186:p.exhausted=false;break;
    case 187:case 190:s.g.level.hitsCollider=()=>true;break;
    case 188:t.path=[];break;
    case 189:t.safe[0].seed=99;break;
    case 191:p.sanity=.95;break;
    case 193:e.chasing=false;break;
    case 194:e.hear=()=>false;break;
    case 195:p.flashOn=true;break;
    case 197:s.g.goal.complete=false;break;
    case 198:s.p.skills.memories.push('death');break;
    case 199:t.safe=[];break;
    case 200:s.secret=-1;break;
  }
}
function observed(s,id) {
  const {g,a,m}=s,p=g.player,e=g.entity,t=a.skills,l=g.level;
  const lines=[];skills.status(s,lines);
  switch(id) {
    case 181:return m.sprint===1.3&&m.noise===1.25;
    case 182:return m.noise===.25;
    case 183:return lines.includes('근접 신호');
    case 184:return g.duck===.8&&lines.some(line=>line.startsWith('집중'));
    case 185:return p.battery===60;
    case 186:return !p.exhausted&&p.stamina===.32;
    case 187:return t.anchor.x===7&&l.root.children.length===1;
    case 188:return l.root.children.length===2;
    case 189:case 199:return p.pos.x===2&&e.pos.x===14&&p.battery===20;
    case 190:return p.pos.x>8&&p.pos.x<10;
    case 191:return p.sanity===.55;
    case 192:return m.perception===.45&&s.speed===.45&&a.seconds===21;
    case 193:return lines.includes('추적 중');
    case 194:return e.heard.x<7;
    case 195:{const prev=m.exposure;skills.tick(s,1);s.apply();return s.m.exposure>prev}
    case 196:return l.jamHound;
    case 197:return lines.some(line=>line.startsWith('출구'));
    case 198:return s.p.rd===1&&s.p.skills.memories.includes('death');
    case 200:return l.root.children.length===1&&lines.some(line=>line.startsWith('통로'));
  }
}
for (const d of Object.values(catalog))test(d.id+' '+d.name+' · 실패, 발동, 소진, 재시도',()=>{
  const {id}=d;
  const use=s=>id===199?skills.rescue(s):activate(s,id,!d.slot);
  const fail=scene(id);failFixture(fail,id);
  assert.equal(use(fail),false);
  assert.deepEqual(fail.a.skills.uses,{});assert.deepEqual(fail.a.skills.ready,{});assert.ok(!fail.trigger);
  const s=scene(id);
  assert.equal(use(s),true);
  assert.ok(observed(s,id));
  assert.ok(s.g.clicks&&s.g.message);
  if(forbidden.includes(id))assert.deepEqual(s.trigger,['forbidden',id]);
  assert.equal(use(s),false);
  skills.dispose(s);
  assert.equal(s.g.level.root.children.length,0);assert.equal(s.g.level.jamHound,false);
  skills.setup(s,s.a);
  assert.deepEqual(s.a.skills.uses,{});assert.deepEqual(s.a.skills.until,{});
  const original=scene(id);original.a.original=true;assert.equal(use(original),false);
});
test('171–180 tree locks, three passive slots, single active/special, synergy, key, preset, refund',()=>{
  const p={...skills.defaults(),xp:6000,cr:10000,tf:10,achievements:['firstInvestigation'],history:[]};
  const cmd=(command,id,level=0)=>edit(p,command,id,level,p.skills.revision);
  assert.throws(()=>cmd('learn',199));
  for(const id of [186,183,195,197,182,185,188,189,190])cmd('learn',id);
  for(const id of [186,183,195,182,189])cmd('wear',id);
  assert.throws(()=>cmd('wear',197));
  assert.throws(()=>cmd('wear',185));
  assert.throws(()=>cmd('wear',190));
  assert.throws(()=>layout([182,182],p.skills.owned));
  assert.throws(()=>cmd('save',0,2));
  cmd('save',1);cmd('wear',182);cmd('load',1);
  assert.ok(p.skills.equipped.includes(182));
  const s=scene(183);s.a.skills.equipped.push(182);activate(s,183,true);assert.equal(s.m.crouch,1.2);
  cmd('key',0);assert.notEqual(p.skills.keys[0],p.skills.keys[1]);
  const before=refund(p.skills),rev=p.skills.revision;
  assert.equal(p.cr+before.cr,10000);
  cmd('reset',0);
  assert.deepEqual(p.skills.equipped,[]);assert.deepEqual(p.skills.presets,{});
  assert.throws(()=>edit(p,'reset',0,0,rev));assert.equal(p.cr,10000);assert.equal(p.tf,10);
});
test('190 locked cells, map edges, exit and objective cannot be bypassed',()=>{
  for(const kind of ['locked','exit','objective','edge']){
    const s=scene(190),l=s.g.level;
    if(kind==='locked')l.lockedCells=new Set([7]);
    if(kind==='exit')l.exit={x:10,z:6};
    if(kind==='objective')l.items=[{type:'fuse',x:10,z:6}];
    if(kind==='edge')s.g.player.pos.x=.5;
    assert.equal(activate(s,190),false);assert.deepEqual(s.a.skills.uses,{});
  }
});
