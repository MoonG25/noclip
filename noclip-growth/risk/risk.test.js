// 제4채널 · 외부 저장소 없이 위험 조건과 AI의 교대 판정을 검사한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Group, Vector3, Fog, Color} from 'three';
import {Grid} from '../../src/world/grid.js';
import {ColliderGrid} from '../../src/world/colliders.js';
import {effects} from '../economy/index.js';
import {risk,levels,conditions,preview} from './index.js';
import {guide} from './field.js';
import {trial} from './rules.js';

function scene(level=0,difficulty='SURVIVOR',flags=[],original=false){
  const p={...risk.defaults(),upgrades:{noise:5,stamina:5},stock:{cell:1}};
  Object.assign(p.risk,{difficulty,flags,original});
  const a={seed:7,level,seconds:17,events:[],have:0,risk:100};
  const grid=new Grid({W:10,H:5,cell:4,doorW:1.6});
  for(let k=0;k<grid.size;k++)for(const d of [0,2])grid.setEdge(k,d,0);
  const colliders=new ColliderGrid(grid);
  const exit={kind:level===2?'light':'door',x:38,z:18,unlocked:level===2,group:new Group()};
  const l={grid,root:new Group(),movables:new Group(),colliders,S:4,W:10,wrap:level===2,
    cellAt:(x,z)=>[Math.floor(x/4),Math.floor(z/4)],xy:i=>[grid.col(i),grid.row(i)],
    center:(x,y)=>({x:x*4+2,z:y*4+2}),findPath:(x,y,xx,yy)=>grid.findPath(y*10+x,yy*10+xx,null,[]).reverse().map(k=>l.xy(k)),
    layout:{spawn:0},fixtures:{state:new Uint8Array(50).fill(1)},exit,
    items:[{type:'key',x:10,z:2}],hitsCollider:()=>false,lineOfSight:()=>true,groundAt:()=>0,
    spawnDist:grid.distances(0),wrapDelta:(x,z)=>({x,z})};
  l.movables.add(exit.group);
  const g={player:{pos:new Vector3(2,0,2),yaw:-Math.PI/2,pitch:0,flashlight:{battery:100},get battery(){return this.flashlight.battery},sanity:1,crouch:0},
    level:l,goal:{item:'key'},audio:{cue(){}},hud:{message(){}},lights:{},
    stage:{scene:{fog:new Fog(0xffffff,1,20),background:new Color()}},
    entity:{head:new Group(),active:level!==2,dist:8,los:true,pos:new Vector3(10,0,2),cfg:{kind:'hound'},hear(){this.heard=true}}};
  const s={p,a,g,speed:1,save(){this.saves=(this.saves||0)+1}};
  risk.setup(s,a);
  risk.validate({...p,active:a});
  risk.begin(s,false);
  return s;
}

test('251–252 all difficulties, ceiling, incompatible flags, malformed profile',()=>{
  const multipliers=[];
  for(const level of Object.keys(levels)){
    const s=scene(0,level);
    multipliers.push(s.a.risk);
    const m=effects(s.p);
    risk.effects(s,m);
    assert.equal(s.speed,levels[level][1]);
    assert.equal(m.battery,levels[level][2]);
    assert.equal(m.drain,levels[level][3]);
    risk.dispose(s);
  }
  assert.deepEqual(multipliers,[80,100,150,200,300,400]);
  const s=scene(1,'NOCLIP',Object.keys(conditions));
  assert.equal(s.a.risk,500);
  s.p.risk.flags=['bogus'];assert.throws(()=>risk.validate(s.p));
  s.p.risk.flags=['dual','dual'];assert.throws(()=>risk.validate(s.p));
  risk.dispose(s);
});
test('pool never gains an attacker across six difficulties and all 64 flag sets',()=>{
  const flags=Object.keys(conditions);
  for(const name of Object.keys(levels))for(let bits=0;bits<64;bits++){
    const s=scene(2,name,flags.filter((f,i)=>bits&(1<<i)));
    risk.tick(s,.04);risk.status(s,[]);
    const m=effects(s.p);risk.effects(s,m);
    assert.equal(s.g.level.exit.kind,'light');assert.equal(s.speed,1);
    assert.ok(!s.echo&&!s.a.rare&&!s.a.elite&&!s.g.entity.active&&!s.a.variantSignal);
    assert.ok(!s.a.flags.some(f=>['elite','dual','sealed'].includes(f)));
    risk.dispose(s);
  }
});
test('253–254 hardcore loss and sprinting in a marked zone',()=>{
  const s=scene(0,'DREAD',['hardcore','corrupt']);
  assert.equal(s.g.player.battery,50);
  assert.ok(s.g.stage.scene.fog.far<20);
  s.g.player.pos.copy([...s.stains.patches.values()][0].position);
  risk.tick(s,.04);assert.equal(s.g.player.sanity,1);
  s.g.player.sprinting=true;risk.tick(s,.04);
  assert.ok(s.g.player.sanity<1);
  s.a.gear={pack:['cell']};
  risk.settled(s,s.p,s.a,{outcome:'escape'});assert.equal(s.p.stock.cell,1);
  risk.settled(s,s.p,s.a,{outcome:'death'});assert.equal(s.p.stock.cell,0);
  assert.equal(s.p.upgrades.noise,5);
  risk.dispose(s);assert.equal(s.g.level.root.children.length,0);
});
test('255,276 elite reacts to crouch, failed response causes boost, crest requires sighting',()=>{
  const s=scene(0,'DREAD',['elite']);
  const e=s.g.entity;
  assert.ok(e.head.children.length);
  e.los=false;risk.tick(s,.01);assert.equal(s.a.variantSignal,undefined);assert.equal(s.a.warning,19);
  e.los=true;s.g.player.crouch=.9;risk.tick(s,.01);
  assert.equal(s.a.warning,0);assert.equal(s.a.variantSignal,'hound');
  s.g.player.crouch=0;s.a.seconds=38;risk.tick(s,.01);s.a.seconds=41;risk.tick(s,.01);
  assert.ok(e.heard);risk.effects(s,effects(s.p));assert.ok(s.speed>1.1);
  assert.equal(s.saves,1);risk.dispose(s);assert.equal(e.head.children.length,0);
});
test('256 secondary entity yields to main chase, takes sanity only, never hits a hidden player',()=>{
  const s=scene(0,'DREAD',['dual']),e=s.g.entity,p=s.g.player;
  risk.tick(s,.05);assert.ok(!s.echo.mesh.visible);
  e.dist=19;e.chasing=true;risk.tick(s,.05);assert.ok(!s.echo.mesh.visible);
  e.chasing=false;risk.tick(s,.05);assert.ok(s.echo.mesh.visible);
  s.echo.mesh.position.copy(p.pos);
  p.crouch=.9;risk.tick(s,.05);assert.equal(p.sanity,1);
  p.crouch=0;risk.tick(s,.05);assert.equal(p.sanity,1);
  s.a.seconds+=2;risk.tick(s,.05);assert.ok(p.sanity<1);
  risk.dispose(s);assert.equal(s.g.level.root.children.length,0);
});
test('257–259 stage goals, dark navigation, pending exit and safe reveal',()=>{
  const s=scene(1,'NIGHTMARE',['sealed','dark']),l=s.g.level;
  assert.equal(l.exit.kind,'pending');assert.ok(!l.exit.group.parent);
  assert.ok(l.fixtures.state.every(n=>!n));assert.match(guide(s),/길잡이/);
  l.exit.unlocked=true;risk.tick(s,.1);
  assert.equal(l.exit.kind,'door');assert.equal(l.exit.group.parent,l.movables);
  const a=s.a;a.roomCount=4;a.noteCount=2;
  for(const depth of [3,4,5]){
    a.expedition={depth,mode:'endless'};assert.equal(trial(a),depth-2);
  }
  const prev=preview(s.p,2,{outcome:'escape',expedition:{mode:'endless',depth:30}});
  assert.equal(prev.risk,310);
  a.trial=1;a.events.push({type:'photo'});risk.beforeSettle(s,s.p,a,'escape');assert.equal(a.fixedCR,80);
  risk.dispose(s);
});
test('265 original mode resets gameplay only and preserves the chosen build',()=>{
  const s=scene(3,'HELL',Object.keys(conditions),true);
  const m=effects(s.p);risk.base(s,m);risk.effects(s,m);
  assert.deepEqual(m,effects({upgrades:{}}));assert.equal(s.a.risk,100);
  assert.equal(s.g.player.battery,100);assert.equal(s.g.level.exit.kind,'door');
  assert.ok(!s.a.rare&&!s.echo);
  s.p.risk.original=false;
  assert.equal(preview(s.p,3).difficulty,'HELL');assert.equal(effects(s.p).noise,.85);
  risk.dispose(s);
});
