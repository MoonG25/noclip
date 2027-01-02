import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { waxPose, rising, stepWax } from '../../src/house/waxMotion.js';
import { wardrobe, trays } from '../../src/house/waxWardrobe.js';

const figure=id=>({id,pos:{x:14,z:17,f:0},yaw:0,stride:0,reach:0,pose:0});
test('05 · both hands meet the armrests before W01 leaves its seat',()=>{
  const f=figure('W01');
  const start=waxPose(f);
  let frames=0;
  while(rising(f)){
    stepWax(f,0);
    const p=waxPose(f);
    frames++;
    if(frames<=8)assert.equal(p.hip.y,start.hip.y);
    if(frames>=6&&frames<=11){
      for(const a of p.arms){
        assert.equal(Math.abs(a.wrist.x),.232);
        assert.equal(a.wrist.y,.699);
        assert.ok(a.wrist.z>-.68&&a.wrist.z<-.389);
      }
    }
    if(frames===10)assert.ok(p.hip.y>start.hip.y);
    assert.ok(frames<=24);
  }
  assert.equal(frames,24);
  assert.ok(waxPose(f).hip.y>.95);
});

test('05 · 13 rigs preserve their posture on visual arrest, including the last contact tick',()=>{
  for(const id of Object.keys(wardrobe)){
    const f=figure(id);
    for(let t=0;t<55;t++){
      const move=rising(f)||t>=35?0:.075;
      f.stride+=move;
      f.pos.z+=move;
      f.reach=Math.max(0,t-34);
      stepWax(f,move);
      const body=waxPose(f);
      for(const [i,a] of body.arms.entries()){
        assert.ok(a.shoulder.distanceTo(a.elbow)+a.elbow.distanceTo(a.wrist)<.60,id+' '+t);
        if(trays[id]&&(id!=='W07'||i===0)){
          const palm=new Vector3((2*i-1)*trays[id].grip,id==='W11'?-.001:-.041,-.048);
          palm.applyEuler(body.propRot).add(body.prop);
          assert.ok(palm.distanceTo(a.wrist)<1e-6);
          assert.deepEqual(a.handRot,body.propRot);
        }
      }
      f.observed=true;
      f.reach=0;
      assert.equal(stepWax(f,.1,.2),false);
      assert.deepEqual(waxPose(f),body);
      f.observed=false;
    }
  }
});
