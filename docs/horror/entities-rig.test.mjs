import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Object3D,Vector3,PerspectiveCamera } from 'three';
import { Player } from '../../src/player/player.js';
import { Blueprint, D, floorAt, pt, stairPoint, stairT, stairs } from '../../src/house/map.js';
import { elevation } from '../../src/house/levels.js';
import { landing,stance } from '../../src/house/residentGait.js';
import { Resident, strikePoint } from '../../src/house/hunt.js';

test('05 · each heel stays fixed on the ground during stance despite displaced hips',()=>{
  const up=new Vector3(0,1,0);
  for(const s of [-1,1])for(const yaw of [-1,.34,2]){
    const o={foot:new Object3D(),s};
    const e={pos:pt(14,17),stride:s===1?1.98:.99,yaw,speed:5.52};
    const plant=landing(e);
    for(let i=0;i<8;i++){
      stance(e,o,0,1,0,0);
      const v=o.foot.position.clone().applyAxisAngle(up,yaw).add(new Vector3(e.pos.x,0,e.pos.z));
      assert.ok(D(plant,v)<1e-7 && Math.abs(v.y)<1e-7);
      e.pos.x+=Math.sin(yaw)*.09;e.pos.z+=Math.cos(yaw)*.09;
      e.stride+=.09;
    }
  }
});

test('05 · neither foot blends back towards idle on touchdown after a miss',()=>{
  const up=new Vector3(0,1,0);
  for(const side of [-1,1])for(const speed of [.28,.84,1.4,1.45]){
    const o={foot:new Object3D(),s:side};
    const e={pos:pt(14,17),stride:side===1?1.979:.989,yaw:.45,speed:0};
    stance(e,o,0,0,0,0);
    e.stride+=speed/60;
    e.speed=speed;
    const sound=landing(e);
    for(let j=0;j<3;j++){
      stance(e,o,0,e.speed/4.8,0,0);
      const sole=o.foot.position.clone().applyAxisAngle(up,e.yaw).add(new Vector3(e.pos.x,0,e.pos.z));
      assert.ok(D(sole,sound)<1e-7);
      e.pos.x+=Math.sin(e.yaw)*speed/60;e.pos.z+=Math.cos(e.yaw)*speed/60;
      e.stride+=speed/60;
    }
  }
});

test('05 · both legs place their forefoot on actual treads on all fifteen flights',()=>{
  for(const [i,s] of stairs.entries())for(const direction of [-1,1])for(const side of [-1,1]){
    for(let j=0;j<24;j++){
      const a=stairPoint(i,(j+.5)/24),b=stairPoint(i,(j+.5+.1*direction)/24);
      const e={pos:a,yaw:Math.atan2(b.x-a.x,b.z-a.z),stride:side===1?1.98:.99,speed:4};
      const mark=landing(e);
      const t=stairT({x:mark.x+.045*Math.sin(e.yaw),z:mark.z+.045*Math.cos(e.yaw)},s)*24;
      assert.ok(Math.abs(t-Math.floor(t)-.5)<1e-6);
      assert.ok(Math.abs(mark.y-elevation(s.from)-Math.ceil(t)/6+.008)<1e-6);
      const o={foot:new Object3D(),s:side};
      stance(e,o,floorAt(a),4/4.8,0,0);
      assert.ok(Math.abs(o.foot.position.y+floorAt(a)-.193*Math.sin(o.foot.rotation.x)-mark.y)<1e-6);
    }
  }
});

test('05 · exhausted sidestep on either side evades until tick 35 in the west hall',()=>{
  const map=new Blueprint(7);
  for(const dir of ['KeyA','KeyD'])for(const when of [19,35,36,64]){
    const e=new Resident(map);
    e.pos=pt(14,27.7);e.yaw=0;e.active=true;e.go('덮침');
    const p=new Player(new PerspectiveCamera(72,16/9,.03,100));
    p.reset(14,29,0);p.pos.f=0;p.exhausted=true;p.stamina=0;
    const level={grid:map.grid,theme:{wallH:8},groundAt:()=>floorAt(p.pos),
      isWaterAt:()=>false,colliders:map.grids[0]};
    for(let frame=1;frame<=63;frame++){
      if(frame===when)p.keys.add(dir);
      p.update(1/60,frame/60,level);
      if(e.update(p.pos,0,0)){
        assert.ok(when>=36);
        assert.ok(frame>=48&&frame<63);
        const hand=strikePoint(frame,dir==='KeyA'?-1:1);
        assert.ok(Math.hypot(p.pos.z-e.pos.z-hand.z,p.pos.x-e.pos.x-hand.x)<.39);
        break;
      }
      assert.equal(e.yaw,0);
    }
    assert.equal(e.state,when<=35?'헛손질':'포획');
  }
});
