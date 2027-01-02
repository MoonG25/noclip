import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {Blueprint,pt,stairPoint,stairs} from '../../src/house/map.js';
import {reachable} from '../../src/house/capture.js';
import {residentFoot,HouseSound} from '../../src/house/sound.js';
import {landing} from '../../src/house/residentGait.js';
import {waxPose} from '../../src/house/waxMotion.js';

test('05 · both foot sounds use the actual tread and side of support',()=>{
  for(let i=0;i<stairs.length;i++)for(const stride of [1,2]){
    const pos=stairPoint(i,.5);
    const e={pos,stride,yaw:.76,speed:4};
    const at=landing(e),snd=residentFoot(e,pos);
    assert.equal(snd.part,stride===1?'sole':'sock');
    assert.deepEqual([snd.x,snd.y,snd.z,snd.side],[at.x,at.y+.018,at.z,at.side]);
  }
});

test('05 · final recoil keeps the near plane outside the far side of the window',()=>{
  const map=new Blueprint(7);
  const a=new Vector3(15,1.53,22),b=new Vector3(17,1.53,22);
  assert.ok(!map.ray(a,b));
  const c=reachable(map,a,b);
  assert.ok(c.x>a.x&&map.ray(a,c.clone().add(new Vector3(.079,0,0))));
});

test('05 · observed tray stops sounding, inhale wins over joints, footsteps and hinges',()=>{
  const calls=[];
  const bank={enter(){},play(key,options){
    const h={key,options,stop(){h.stopped=true},fade(){}};
    calls.push(h);return h;
  }};
  // The tray-bearing W02 is now permanently still. W07 carries a moving tray.
  const fig={id:'W07',eligible:true,pos:pt(14,27),yaw:0,pose:1,stride:1.3,reach:0};
  fig.rigPose=waxPose(fig);
  const l={map:new Blueprint(7),now:1,game:{
    player:{pos:pt(14,30)},audio:{mixer:{bank}},camera:{position:new Vector3(14,1.62,30)},settings:{captions:true}},
    wax:{figures:[fig]},enemy:{yaw:0,speed:2,stride:1}};
  const sound=new HouseSound(l);
  calls.length=0;
  sound.play('끌림',fig.pos);
  assert.deepEqual(calls.map(v=>v.key),['shoe','china']);
  assert.ok(calls[0].options.point.y<.3&&calls[1].options.point.y>1);
  fig.observed=true;
  // The same helper is used on the update immediately following observation.
  sound.stopDrag(fig);
  sound.play('끌림',fig.pos);
  assert.ok(calls.length===2&&calls.every(c=>c.stopped));
  sound.play('덮침',fig.pos);
  sound.play('발',fig.pos);
  sound.play('관절',fig.pos);
  sound.play('secret',l.map.doors.secret);
  assert.match(sound.cue.label,/숨을 들이켠다/);
});
