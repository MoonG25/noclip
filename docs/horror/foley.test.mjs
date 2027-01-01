import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { Bank } from '../../src/audio/bank.js';
import { contact } from '../../src/audio/contacts.js';
import { Tracker } from '../../src/broadcast/manager.js';
import { Resident } from '../../src/house/hunt.js';
import { residentFoot } from '../../src/house/sound.js';

test('가공본 SHA-256과 24 kHz 모노 PCM16 슬롯, 좌우 중복 회피',()=>{
  const read=file=>readFileSync(new URL('../../assets/foley/'+file,import.meta.url));
  const bank=new Bank({});
  for(const [key,info] of Object.entries({...JSON.parse(read('steps.json')).banks,...JSON.parse(read('ambient.json')).files})){
    const data=read(key+'.wav');
    assert.equal(createHash('sha256').update(data).digest('hex'),info.sha256);
    assert.deepEqual([data.readUInt16LE(22),data.readUInt32LE(24),data.readUInt16LE(34)],[1,24000,16]);
    if(!info.takes)continue;
    assert.equal(data.length,44+14400*8*2);
    const recent=[];
    for(let i=0;i<120;i++){
      const side=i%2?1:-1;
      const n=bank.choose(key,8,side);
      assert.equal(info.takes[n].side,side);
      assert.ok(!recent.includes(n));
      recent.unshift(n);recent.length=2;
    }
  }
});
test('배경과 AI 난수를 쓰지 않는 6종 접촉, 시간에 앞서 주 접지를 예약하지 않음',()=>{
  const bank=new Bank({}), hits=[];
  bank.play=(key,options)=>hits.push({key,options});
  const orig=Math.random;
  try {
    Math.random=()=>{throw Error('shared random')};
    for(const part of ['palm','sole','swim','tile','toe','heavy','shoe','sock']){
      hits.length=0;
      const event={x:1,y:.04,z:3,part,side:-1};
      contact(bank,event);
      assert.equal(hits[0].options.delay,0);
      assert.equal(hits[0].options.point,event);
    }
  } finally {Math.random=orig}
});
for(const hz of [30,60,120])test(hz+' Hz · 큐맨과 옆집 원래 60 Hz 이동 이벤트에 한 번만 연결',()=>{
  const tracker=new Tracker();tracker.start({home:{x:0,z:0}});
  const shoe=[],sock=[];
  const e=new Resident({home:{x:0,z:0,f:0},resolve(){}},(id,p)=>{if(id==='발')sock.push(residentFoot(e,p))});
  e.yaw=0;e.state='순찰';e.speed=1.76;e.path=[{x:0,z:40,f:0}];
  let accum=0;
  for(let frame=0;frame<2*hz;frame++){
    accum+=60/hz;
    while(accum>=1){
      tracker.move({x:0,z:40},2.2,id=>shoe.push(id));
      e.move();
      accum--;
    }
  }
  assert.equal(shoe.length,Math.floor(2*2.2*3.64/Math.PI));
  assert.ok(shoe.every(id=>id==='shoe'));
  assert.equal(sock.length,Math.floor(2*1.76/.99));
  assert.deepEqual(sock.map(x=>x.side),[-1,1,-1]);
  assert.ok(sock.every(x=>x.y===.018));
  e.path=[];for(let k=0;k<90;k++){e.move();tracker.move(tracker.pos,4,id=>shoe.push(id))}
  assert.equal(sock.length,3);assert.equal(shoe.length,5);
});
