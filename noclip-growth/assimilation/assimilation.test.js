// 제4채널 · 동화, 추적 반응과 해제를 가상 프로필에서 검증한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Vector2,Group} from 'three';
import {Grid} from '../../src/world/grid.js';
import {taint} from '../pact/rules.js';
import {assimilation as panel,adopt} from './index.js';

function setup(id,level=0,original=false){
  const p={...panel.defaults(),corruption:0},a={seed:1996,seconds:1,level,original,skills:{equipped:[189]}};
  const grid=new Grid({W:5,H:5,cell:4,doorW:1.8,wrap:level===2});
  const l={grid,spawnDist:new Uint8Array(25),wallH:3,groundAt:()=>0,root:new Group(),wrap:level===2,
    hitsCollider:()=>false,lineOfSight:()=>true,wrapDelta:(x,z)=>({x,z})};
  const renderer={domElement:{style:{filter:'sepia(.4)'}}};
  const g={level:l,settings:{comfort:false},stage:{renderer},hud:{message(){}},audio:{cue(...args){g.sounds.push(args)}},sounds:[],
    player:{pos:new Vector3(4,0,5),yaw:-Math.PI/2,vel:new Vector2(),crouch:0,lit:.19},
    entity:{active:level!==2,pos:new Vector3(12,0,5),dist:8,los:false,hear(x,z,r){g.heard=r}}};
  const s={p,a,g,save(){this.saved=true},hook(key,p,n){assert.equal(key,'taint');taint(p,n)}};
  if(id)adopt(s,p,id,0);
  panel.setup(s,a);panel.begin(s);
  return s;
}
test('314 explicit taint, duplicate rejection, voluntary removal, complete purification',()=>{
  const s=setup('hound'),p=s.p;
  assert.equal(p.corruption,15);assert.throws(()=>adopt(s,p,'hound',0));
  panel.setup(s,s.a);assert.equal(p.corruption,15);
  adopt(s,p,null,1);assert.equal(p.corruption,15);
  adopt(s,p,'molt',2);assert.equal(p.corruption,30);
  taint(p,-30);panel.validate(p);assert.equal(p.aspect,null);
  assert.equal(setup('molt',0,true).a.aspect,null);
});
test('315 hound through-wall position, false steps and visible cues',()=>{
  const s=setup('hound');s.a.seconds=12;panel.tick(s);
  const lines=[];panel.status(s,lines);
  assert.deepEqual(s.g.sounds.map(q=>q[0]),['palm','step']);
  assert.match(lines[0],/벽 너머/);assert.match(lines[1],/발소리/);
  assert.equal(s.g.heard,undefined);
});
test('315 doll checks continuous collision and cooldown, crouching changes AI radius',()=>{
  const s=setup('doll'),g=s.g;
  g.level.hitsCollider=x=>x>4.35;panel.key(s,'KeyI');
  assert.equal(g.player.pos.x,4);assert.equal(s.a.residue.jointReady,0);
  g.level.hitsCollider=()=>false;panel.key(s,'KeyI');
  assert.equal(g.player.pos.x,6.4);assert.equal(g.heard,16);
  g.player.crouch=1;panel.key(s,'KeyI');assert.equal(g.heard,16);
  s.a.seconds=20;panel.key(s,'KeyI');assert.equal(g.heard,7);
});
test('315 molt boost, defocus, skin preservation, comfort fallback',()=>{
  const s=setup('molt'),g=s.g,m={memory:2},node=g.stage.renderer.domElement;
  panel.effects(s,m);assert.equal(m.exposure,1.68);panel.tick(s);
  g.player.lit=1;panel.tick(s);assert.match(node.style.filter,/blur/);
  g.settings.comfort=true;panel.tick(s);assert.equal(node.style.filter,'sepia(.4)');
  panel.effects(s,m);assert.equal(m.memory,0);
  panel.dispose(s);
});
test('189,190,199,200 bounded traces, recall, sound, crouch and clean up',()=>{
  const s=setup(null),g=s.g,a=s.a;
  panel.tick(s);panel.forbidden(s,189);a.seconds=4;panel.tick(s);
  assert.equal(g.heard,13);
  panel.forbidden(s,190);assert.equal(g.level.root.children.length,1);
  const m={noise:1,memory:2};panel.effects(s,m);assert.equal(m.noise,1.45);
  panel.forbidden(s,199);a.seconds=8;g.player.crouch=1;panel.tick(s);assert.equal(g.heard,13);
  panel.forbidden(s,199);a.seconds=12;g.player.crouch=0;panel.tick(s);assert.equal(g.heard,28);
  panel.forbidden(s,200);panel.effects(s,m);assert.equal(m.memory,0);
  a.seconds=25;panel.tick(s);assert.equal(g.level.root.children.length,0);
  panel.dispose(s);
});
test('pool never gains an enemy, forbidden residues do not activate hearing',()=>{
  for(const id of ['hound','doll','molt']){
    const s=setup(id,2);
    panel.key(s,'KeyI');panel.forbidden(s,199);panel.forbidden(s,189);
    s.a.seconds=15;panel.tick(s);
    assert.ok(!s.g.entity.active);assert.equal(s.g.heard,undefined);
    panel.dispose(s);
  }
});
