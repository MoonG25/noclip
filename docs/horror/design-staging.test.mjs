import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { Bank } from '../../src/audio/bank.js';
import { HouseSound, exposure } from '../../src/house/sound.js';
import { weather } from '../../src/house/weather.js';
import { Blueprint, pt } from '../../src/house/map.js';
import { capture } from '../../src/house/capture.js';
import { waxPose } from '../../src/house/waxMotion.js';

const mockContext = {
  createBuffer(channels,size,rate) {
    assert.equal(channels,1);
    const raw=new Float32Array(size);
    return {raw,duration:size/rate,getChannelData:()=>raw};
  },
};

function room(t){
  const map=new Blueprint(7);
  const player={pos:pt(14,30),yaw:0};
  const figure={id:'W03',pos:pt(14,28),yaw:0,pose:1,stride:1.3,reach:0};
  figure.rigPose=waxPose(figure);
  const calls=[],wet=[];
  const bank={enter(){},clear(){},play(key,options){
    const voice={key,options,fade(gain){voice.gain=gain;},stop(){voice.stopped=true;}};
    calls.push(voice);
    return voice;
  }};
  const mixer={bank,ctx:mockContext,now:1,reverb:{gain:{
    setTargetAtTime(value){wet.push(value);},cancelScheduledValues(){},
  }}};
  const settings={captions:true,volume:0,comfort:true,shake:0,reduceFlash:true};
  const camera=new PerspectiveCamera(72,16/9,.05,60);
  camera.position.set(14,1.62,30);
  const game={player,camera,settings,audio:{mixer,sfx:{footstep(){}}}};
  const level={map,now:100,grid:map.grid,game,wax:{figures:[figure]}};
  level.sound=new HouseSound(level);
  const old=globalThis.document;
  const label={writes:0,set textContent(text){this.text=text;this.writes++;}};
  globalThis.document={getElementById(id){assert.equal(id,'cue');return label;}};
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document;});
  return {level,figure,calls,wet,label,sound:level.sound,player,camera,gate:map.doors.gate};
}

test('05 · no retiming or gain dip on four clicks, inhale or scrape under the hinge',t=>{
  const {level,calls,figure,sound,label,player}=room(t);
  sound.play('secret',level.map.doors.secret);
  const hinge=calls.slice(-2);
  assert.deepEqual(hinge.map(h=>h.key),['wood','china']);
  assert.ok(hinge.every(h=>h.options.tailGain<=.3&&!h.options.delay));
  assert.ok(sound.room.gain<sound.room.options.gain && sound.window.gain<sound.window.options.gain);
  const clicks=[];
  for(let age=1;age<=37;age++){
    level.now++;
    if([1,13,25,37].includes(age)){
      sound.play('관절',figure.pos);
      clicks.push(calls.at(-1));
    }
    if(age===1)sound.play('마찰',figure.pos);
    if(age===5)sound.play('덮침',pt(14,29));
    sound.update();
    if(age<=4)assert.match(label.text,/관절/);
    else assert.match(label.text,/↑ 앞 · 숨을 들이켠다/);
  }
  assert.equal(label.writes,2);
  assert.equal(sound.room.gain,sound.room.options.gain);
  assert.equal(sound.window.gain,sound.window.options.gain);
  assert.ok(clicks.every(c=>c.key==='china' && c.options.priority && !c.options.delay && !c.options.tailGain));
  assert.equal(calls.find(c=>c.key==='breath').options.side,-1);
  player.yaw=Math.PI;
  figure.reach=1;
  sound.play('마찰',figure.pos);
  sound.update();
  assert.match(label.text,/↓ 뒤 · 숨을 들이켠다\n↓ 뒤 · 밀랍 손/);
  figure.observed=true;
  sound.update();
  assert.ok(calls.at(-1).stopped);
  assert.match(label.text,/숨을 들이켠다$/);
});

test('05 · close heel has its own direction after a distant rub, stopped on observation',t=>{
  const {level,sound,figure,label,calls}=room(t);
  sound.play('마찰',figure.pos);
  level.now+=16;
  sound.play('끌림',figure.pos);
  sound.update();
  assert.match(label.text,/뒤꿈치/);
  figure.observed=true;
  sound.update();
  assert.equal(label.text,'');
  assert.ok(calls.at(-1).stopped);
});

test('05 · sound follows the listener through both thresholds and back, not door interaction',t=>{
  const {player,sound,gate,wet,calls}=room(t);
  assert.equal(exposure(gate,pt(22,45)),0);
  gate.open=true;
  assert.equal(exposure(gate,pt(22,45,1)),0);
  for(const z of [41.99,42,43.1,44.61,44.62,48.99,44.5,41.99]){
    player.pos=pt(22,z);
    sound.update();
  }
  assert.deepEqual(wet,[.075,.012,.075,.15]);
  assert.equal(calls.filter(c=>c.options.bus==='bed'&&c.key==='wind').length,1);
  assert.equal(sound.battlements.gain,0);
  sound.dispose();
  assert.equal(sound.m.reverb.gain.value,.15);
});

test('05 · rain, cup and drain are deterministic, with no footsteps from the dormant crypt',t=>{
  const {level,player,sound,calls}=room(t);
  const repeated=weather(mockContext);
  for(const [name,{raw}] of Object.entries(sound.clips)){
    assert.deepEqual(raw,repeated[name].raw);
    assert.ok(raw.every(n=>Math.abs(n)<1));
    assert.ok(raw.some(n=>Math.abs(n)>.05));
  }
  player.pos=pt(22,12,-2);
  const drops=[];
  for(let tick=1;tick<=600;tick++){
    level.now=tick;
    const n=calls.length;
    sound.update();
    if(calls.length!==n)drops.push(tick);
  }
  assert.equal(drops.length,17);
  assert.ok(drops.every((d,i)=>i===0||[34,35].includes(d-drops[i-1])));
  assert.ok(calls.every(c=>c.options.loop||c.key==='drip'));
  sound.play('step',pt(10,25,1));
  assert.equal(calls.at(-1).key,'drip');
  sound.play('step',pt(10,25,0));
  assert.equal(calls.at(-1).key,'cup');
  sound.play('step',pt(10,25,0));
  assert.equal(calls.filter(c=>c.key==='cup').length,1);
});

test('05 · hinge envelope keeps its onset and cannot surge back at 76% of the sample',()=>{
  const ramps=[];
  const ctx={
    createBufferSource(){return {playbackRate:{},connect(){},start(){},stop(){},disconnect(){}};},
    createGain(){return {connect(){},disconnect(){},gain:{
      setValueAtTime(...pair){ramps.push(pair);},linearRampToValueAtTime(...pair){ramps.push(pair);},
    }};},
  };
  const bank=new Bank({ctx,now:0});
  bank.samples.set('wood',{buffer:{duration:6}});
  bank.play('wood',{gain:.7,tailGain:.25,duration:1.31,rate:.56});
  assert.deepEqual(ramps,[[.7,0],[.7,.024],[.175,.085],[.175,1.31*.76],[0,1.31]]);
  const seed=bank.seed;
  bank.play('cup',{buffer:weather(mockContext).cup,gain:.1});
  assert.equal(bank.seed,seed);
  bank.clear();
  assert.equal(bank.active.size,0);
});

test('05 · real capture remains on the player side of walls and comfort locks both endings',t=>{
  const {level,camera,figure,calls}=room(t);
  const point=(x,y,z)=>({getWorldPosition:v=>v.set(x,y,z)});
  level.actor={skull:point(14,1.68,29.2),update(){},
    limbs:[{hand:point(13.76,1.27,29.9)},{hand:point(14.14,1.27,29.9)}]};
  for(const killer of [null,figure]){
    level.killer=killer;
    for(const comfort of [true,false]){
      level.game.settings.comfort=comfort;
      camera.position.set(14,1.62,30);
      camera.quaternion.identity();
      const start=camera.position.clone(), initial=camera.quaternion.clone();
      const shot=capture(level);
      for(let i=0;i<=93;i++){
        shot(i/60);
        assert.ok(level.map.ray(start,camera.position));
        if(comfort||!i){
          assert.deepEqual(camera.position,start);
          assert.equal(camera.quaternion.angleTo(initial),0);
        }
      }
      if(!comfort)assert.ok(camera.position.distanceTo(start)>.01);
    }
  }
  assert.deepEqual(calls.filter(c=>c.key==='cloth').map(c=>c.options.point),
    [new Vector3(14.14,1.27,29.9),new Vector3(14.14,1.27,29.9)]);
});
