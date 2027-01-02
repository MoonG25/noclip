import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group,PerspectiveCamera,Texture,Vector3 } from 'three';
import { Blueprint,pt,D,floorAt } from '../../src/house/map.js';
import { WaxHunt,waxPoint } from '../../src/house/wax.js';
import { waxModels } from '../../src/house/waxModels.js';

function fixture(i) {
  const m=new Blueprint(7), events=[];
  const w=new WaxHunt(m,null,(id)=>events.push(id)),f=w.figures[i];
  const hall=i===6, x=hall?22:30, z=hall?37:21;
  Object.assign(f.pos,pt(x,z));f.yaw=0;
  const camera=new PerspectiveCamera(72,16/9,.03,90);
  const player={flashOn:false,flashlight:{intensity:1},pos:pt(x,z+5),crouch:0};
  camera.position.set(x,1.62,z+5);
  camera.lookAt(x,1.4,z);
  const tick=()=>w.update(player,camera,0);
  return {m,w,f,camera,player,events,tick};
}

const stations={W01:pt(13.9,25),W03:pt(30,19),W07:pt(22,39),W09:pt(11,20,1),
  W10:pt(30,21,1),W13:pt(23,8.8,-1)};
test('05 · six moving casts freeze all 17 joints and seven others never turn, shift or click',()=>{
  const root=new Group(),build=waxModels(root,32,new Texture());
  for(const seed of [7,42,41]) for(let i=0;i<13;i++){
    const m=new Blueprint(seed),events=[];
    const w=new WaxHunt(m,null,(id,p)=>{if(p===f.pos)events.push(id);}),f=w.figures[i];
    const camera=new PerspectiveCamera(72,16/9,.03,90);
    const pos=stations[f.id]||pt(f.pos.x+.25,f.pos.z+.5,f.pos.f);
    const player={flashOn:false,flashlight:{intensity:1},pos,crouch:0};
    const tick=()=>w.update(player,camera,w.now%12?0:1);
    camera.position.set(pos.x,floorAt(pos)+1.62,pos.z);
    camera.lookAt(waxPoint(f,f.rigPose.head));
    f.draw=build(f);
    const group=root.children.at(-1);
    const sample=()=>{
      group.updateMatrixWorld(true);
      const bones=group.children.filter(o=>o.isBone);
      assert.equal(bones.length,17);
      return bones.flatMap(b=>b.matrixWorld.elements);
    };
    const old=sample();
    for(let j=0;j<8;j++)tick();
    assert.deepEqual(sample(),old);
    w.awaken();
    for(let j=0;j<12;j++)tick();
    const current=sample();
    if(!stations[f.id]){
      assert.deepEqual(current,old,f.id);
      player.flashOn=true;
      for(let j=0;j<60;j++){
        if(j===30)camera.rotateY(Math.PI);
        assert.notEqual(tick(),f);
        assert.deepEqual(sample(),old,f.id);
      }
      assert.deepEqual(events,[]);
      assert.ok(!f.active&&!f.eligible&&!f.observed&&!f.motion&&!f.stride&&!f.reach&&!f.path.length);
      continue;
    }
    assert.notDeepEqual(current,old,f.id);
    const before=events.filter(a=>a==='끌림'||a==='마찰').length;
    player.flashOn=true;
    camera.lookAt(waxPoint(f,f.rigPose.head));
    for(let j=0;j<18;j++){
      assert.equal(tick(),undefined);
      assert.ok(f.observed,f.id);
      assert.deepEqual(sample(),current,f.id);
    }
    assert.equal(events.filter(a=>a==='끌림'||a==='마찰').length,before);
    player.flashOn=false;
    tick();
    assert.notDeepEqual(sample(),current);
  }
});

test('05 · exposed temple counts, isolated hand and a lamp hidden by a sill do not',()=>{
  const {m,w,f,camera,player,tick}=fixture(2);
  w.awaken();
  player.flashOn=true;
  const h=waxPoint(f,f.rigPose.head);
  const temple=waxPoint(f,new Vector3(.078,.051,.022).applyEuler(f.rigPose.headRot).add(f.rigPose.head));
  const wrist=waxPoint(f,f.rigPose.arms[0].wrist);
  const saved=m.ray.bind(m);
  m.ray=(a,b,vision)=>vision&&a===camera.position?temple.distanceTo(b)<1e-4:saved(a,b,vision);
  tick();
  assert.ok(f.observed);
  assert.ok(h.distanceTo(temple)>.08);
  m.ray=(a,b,vision)=>vision&&a===camera.position?wrist.distanceTo(b)<1e-4:saved(a,b,vision);
  tick();assert.ok(!f.observed);
  const blocked=new Vector3(30.12,1.54,26);
  player.flashlight.beam={getWorldPosition:out=>out.copy(blocked)};
  m.ray=(a,b,vision)=>a.x===blocked.x?false:saved(a,b,vision);
  tick();assert.ok(!f.observed);
});

test('05 · a wax strike plants both heels before contact and can be sidestepped',()=>{
  for(const dodge of [false,true]){
    const {w,f,player,tick}=fixture(6);
    player.pos.z=37.64;
    w.awaken();
    while(w.now<10)assert.equal(tick(),undefined);
    assert.equal(f.reach,10);
    const stance=[f.pos.x,f.pos.z,f.yaw];
    let missed=false;
    for(let i=1;i<=11;i++){
      if(dodge)player.pos.x+=.067;
      const hit=tick();
      if(!f.reach)missed=true;
      assert.equal(hit,i===11&&!dodge?f:undefined);
      if(f.reach>=11)assert.deepEqual([f.pos.x,f.pos.z,f.yaw],stance);
    }
    assert.equal(missed,dodge);
  }
});

test('05 · an immobilized front figure can be passed in a wide, clear aisle only',()=>{
  for(const wide of [true,false]){
    const {w,m,f,player,camera,tick}=fixture(4);
    const other=w.figures[2];
    Object.assign(other.pos,pt(30,19.4));
    other.yaw=0;
    player.pos.z=27;camera.position.z=27;
    w.awaken();
    f.path=[];
    m.lamps=[{x:30,y:1.5,z:21,r:.54}];
    const clear=m.clear.bind(m);
    if(!wide)m.clear=(a,b,r)=>Math.abs(b.x-30)<.35&&clear(a,b,r);
    for(let j=0;j<112;j++){
      tick();
      assert.ok(!f.observed&&!f.eligible);
      assert.equal(f.pos.z,21);
      assert.ok(D(f.pos,other.pos)>=.82);
    }
    assert.equal(other.pos.z>21,wide,JSON.stringify(other.pos));
  }
});
