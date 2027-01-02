import { floorAt, D } from './map.js';
import { bearing } from '../game/guidance.js';
import { $ } from '../core/dom.js';
import { acousticPath, houseSurface } from '../audio/spatial.js';
import { landing } from './residentGait.js';
import { attacks, strikeBody, strikePoint } from './combat.js';
import { trays } from './waxWardrobe.js';
import { weather } from './weather.js';

const cues = {
  발:['양말이 바닥을 누른다','sock',.8], 발견:['발끝이 돌아간다','sock',.61],
  제동:['발이 밀린다','sock',.78,.71],
  관절:['관절이 맞물린다','china',.74,.72], 마찰:['인형의 옷자락이 스친다','lining',.54,1.36],
  끌림:['뒤꿈치가 끌린다','shoe',.61,.63], 밀랍:['턱이 벌어진다','china',.74,.49],
  secret:['경첩이 길게 운다','wood',.7,.56], side:['빗장이 밀린다','wood',.66,1.24],
  gate:['정문이 열린다','wood',.94,.69],
  난간:['난간을 짚는다','wood',.72],
  덮침:['숨을 들이켠다','breath',.74], 헛손질:['소매가 스친다','cloth',.54],
  포획:['숨이 막힌다','breath',.59,.78], off:['','cloth',.35], end:['','wind',.46],
  impact:['','wood',.38,.68],
};
const warnings={
  lunge:cues.덮침,
  sweep:['한쪽 소매가 팽팽해진다','lining',.87,1.28],
  high:['턱을 들고 숨을 삼킨다','breath',.79,1.46],
};

export function residentFoot(e,q){
  const {side,x,y,z,f}=landing(e,q);
  return {kind:'resident',part:side>0?'sock':'sole',side,surface:houseSurface(q),x,y:y+.018,z,f,run:e.speed>3};
}

const priority={덮침:6,관절:4,난간:3,gate:3,마찰:2,끌림:2,secret:2,side:2};
const waxEvents=new Set(['관절','끌림','마찰','밀랍']);
const inlet={x:21.65,y:-7.96,z:13.55,f:-2};
const cup={x:9.56,y:1.10,z:25.17,f:0};
const court={x:22,y:1.6,z:22,f:0};
const spout={x:23.5,y:.67,z:44.67,f:0};
const dripPeriod=2*Math.PI/11; // crypt.js water rings, in seconds

// The open gate leads through a covered passage. Dry stone ends at the
// outside edge of the vault, not when the leaves first start to move.
export function exposure(gate,p){
  if(!gate.open || p.f!==gate.f || p.z<gate.z)return 0;
  return p.z<44.62 ? 1 : 2;
}

export function fromPose(f,v,out={}){
  const a=f.pos,c=Math.cos(f.yaw),s=Math.sin(f.yaw);
  out.x=a.x+c*v.x+s*v.z;
  out.y=floorAt(a)+v.y;
  out.z=a.z-s*v.x+c*v.z;
  out.f=a.f;
  return out;
}

function waxPoint(f,id) {
  const t=f.rigPose;
  if(!t)return;
  if(id==='관절'){
    const joint=f.id==='W01'||f.id==='W03'?t.arms[1].wrist:
      f.id==='W07'?t.legs[1].ankle:f.id==='W09'?t.arms[1].elbow:
      f.id==='W10'?t.head:f.id==='W13'?t.legs[0].ankle:t.chest;
    return fromPose(f,joint);
  }
  if(id==='끌림'){
    const [l,r]=t.legs;
    const a=l.ankle.z<r.ankle.z?l.ankle:r.ankle;
    return fromPose(f,{x:a.x,y:a.y-.067,z:a.z-.065});
  }
  if(id==='밀랍')return fromPose(f,t.head);
  if(id==='마찰'&&f.reach)return fromPose(f,t.arms[1].wrist);
  return fromPose(f,id==='마찰'?t.hip:t.chest);
}

const body={},joint={},movingSource={};
function warningPoint(e,out){
  strikeBody(e.age,e.attackKind,e.attackSide,body);
  const sweep=e.attackKind==='sweep';
  const height=sweep?.606:.795, forward=sweep?.006:.19;
  const c=Math.cos(body.pitch),s=Math.sin(body.pitch);
  const z=height*s+forward*c, x=sweep?.263*e.attackSide:0;
  joint.x=x*Math.cos(body.twist)+z*Math.sin(body.twist);
  joint.y=body.y+height*c-forward*s;
  joint.z=body.z+z*Math.cos(body.twist)-x*Math.sin(body.twist);
  return fromPose(e,joint,out);
}

function footfall(l,event){
  // The shared 'sole' contact is a porcelain foot. A bare human heel has a
  // softer skin slap and a very short sticky release on the wet flags.
  if(event.part==='sock')return l.game.audio.contact(event);
  const b=l.game.audio.mixer.bank, stone=event.surface==='tile';
  const impact={point:event,side:event.side,rate:event.run?1.24:1.11,priority:true,
    duration:.23,cutoff:stone?6900:3800,gain:event.run?.79:.66};
  b.play('sock',impact);
  b.play(stone?'player':'wood',{point:event,side:event.side,rate:stone?1.38:.81,
    gain:stone?.32:.23,delay:stone?.077:.028,duration:stone?.104:.23,cutoff:stone?5200:2800});
}

export class HouseSound {
  constructor(l){
    this.l=l;
    this.m=l.game.audio.mixer;
    this.drag=new Map();
    const bank=this.m.bank;
    bank.enter(l,'resident','house',.15);
    this.clips=this.m.ctx&&weather(this.m.ctx);
    this.room=bank.play('air',{bus:'bed',loop:true,gain:.017,rate:.85});
    this.window=bank.play('rain',{point:court,buffer:this.clips?.rain,loop:true,gain:.26});
    this.wind=this.outside=this.hushUntil=this.nextRing=0;
    const d=l.map.doors.secret;
    this.draft=bank.play('wind',{point:{x:d.approach.x,y:floorAt(d)+.32,z:d.z,f:d.f},loop:true,gain:.19,rate:1.38});
  }
  play(id,q){
    const {l,m}=this;
    if(this.closed) return;
    if(id==='취소'){
      this.warning?.stop();
      this.warning=null;
      if(this.cue?.rank===6){
        this.cue=this.hand;
        this.hand=null;
      }
      return;
    }
    if(id==='step'){
      l.game.audio.sfx.footstep(houseSurface(q),l.game.player.sprinting ? 1 : .6);
      this.resonate(q);
      return;
    }
    if(!cues[id]) return;
    const enemy=l.enemy;
    const attack=id==='덮침' && enemy?.attackKind;
    let [label,key,gain,rate=1]=attack?warnings[attack]:cues[id];
    const from={x:q.x,z:q.z,f:q.f??0};
    const f=waxEvents.has(id)&&l.wax.figures.find(fig=>fig.pos===q);
    if(waxEvents.has(id) && (!f || f.eligible===false))return;
    const height=id==='난간'?1.13:id==='발견'||id==='impact'?.04:id==='덮침'||id==='포획'?1.69:1.32;
    let point=f&&waxPoint(f,id)||{...from,y:floorAt(from)+height};
    if(attack)point=warningPoint(enemy);
    if(id==='헛손질' && enemy?.attackKind)point=fromPose(enemy,
      strikePoint(attacks[enemy.attackKind].last,enemy.attackSide||1,enemy.attackKind,enemy.attackSide));
    if(id==='발견'||id==='제동')point=residentFoot(enemy,from);
    let rank=priority[id]??1;
    if(id==='발'){
      point=residentFoot(l.enemy,from);
      if(point.part==='sole')label=point.surface==='tile'?'맨발이 판석에서 떨어진다':'맨발이 바닥을 딛는다';
      footfall(l,point);
      this.resonate(point);
      if(exposure(l.map.doors.gate,point)===2){
        m.bank.play('cloth',{point:{...point,y:point.y+.78},rate:.84,gain:.18,duration:.14,send:.08});
      }
    } else {
      const travel=f&&(id==='끌림'||id==='마찰');
      if(travel&&f.observed)return;
      if(id==='끌림'&&D(point,l.game.player.pos)<4)rank=3.5;
      if(travel&&f.reach){rank=5;label='밀랍 손이 스친다';gain=.75;}
      const wet=travel&&exposure(l.map.doors.gate,f.pos)===2;
      if(wet)rate*=.87;
      const duration=attack?attacks[attack].first/60:
        travel?.254:id==='관절'?.18:id==='난간'?.42:id==='secret'?1.31:.84;
      const voice=m.bank.play(key,{point,gain,rate,priority:rank>=4||id==='포획'||id==='밀랍',duration,
        // The first five breath slots are inhales. Keep the two exhale
        // slots out of the warning, even on a long route with many attacks.
        side:attack==='sweep'?enemy.attackSide:id==='덮침'?-1:undefined,
        // wood[1] has both the latch onset and a sustained creak. 2 and
        // 3 are single knocks, easily mistaken for the first joint.
        take:id==='secret'?1:undefined,tailGain:id==='secret'?.16:undefined,
        send:id==='관절'?.35:id==='덮침'?.32:id==='secret'?.28:wet?.1:1});
      if(attack)this.warning=voice;
      if(id==='제동')m.bank.play('cloth',{point,gain:.42,rate:.73,duration:.22,send:.1});
      if(travel){
        this.stopDrag(f);
        const voices=[voice];
        if(id==='끌림'&&trays[f.id]&&f.rigPose){
          voices.push(m.bank.play('china',{point:fromPose(f,f.rigPose.prop),rate:1.61,gain:.19,
            duration:.13,cutoff:5100,send:.51}));
          label='쟁반이 떨리고 뒤꿈치가 끌린다';
        }
        this.drag.set(f,voices);
      }
      if(id==='secret'){
        this.draft?.fade(0,.038);
        this.hushUntil=l.now+36;
        this.window?.fade(.079,.032);
        this.room?.fade(.006,.032);
      }
      if(id==='secret'||id==='gate') m.bank.play('china',{point,gain:.26,rate:.46,duration:.3,
        tailGain:id==='secret'?.18:undefined});
      if(id==='난간') m.bank.play('cloth',{point,gain:.41,duration:.32});
      if(id==='off'||id==='end'){
        this.room?.fade(0);this.window?.fade(0);this.battlements?.fade(0);this.draft?.fade(0);
      }
    }
    if(label && l.game.settings.captions && D(l.game.player.pos,point)<18 &&
       (!this.cue || l.now>=this.cue.until || this.cue.owner?.observed || rank>this.cue.rank ||
        rank===5&&this.cue.rank===6)){
      const path=acousticPath(l,l.game.camera.position,point);
      if(path.kind==='wall'||path.kind==='floor')return;
      if(path.distance>18||path.gain*gain/Math.max(1,path.distance/2)<.024)return;
      const prefix=path.kind==='glass'?'유리 너머 · ':point.f>=2?'계단 · ':'';
      const cue={from:point,label:prefix+label,until:l.now+(attack?attacks[attack].first:rank>=5?47:id==='발'?24:34),rank,
        owner:rank!==4&&f};
      // A real hand within reach remains actionable during an inhale.
      if(rank===5&&this.cue?.rank===6&&this.cue.until>l.now)this.hand=cue;
      else {
        if(rank===6&&this.cue?.rank===5)this.hand=this.cue;
        this.cue=cue;
      }
    }
  }
  press(hand){
    this.m.bank.play('cloth',{point:hand,gain:.46,rate:.87,duration:.32,send:.09});
  }
  resonate(q){
    if(q.f!==0 || this.l.now<this.nextRing || D(q,cup)>3.4)return;
    this.nextRing=this.l.now+53;
    this.m.bank.play('cup',{point:cup,buffer:this.clips?.cup,gain:.102,send:.64});
  }
  stopDrag(f){
    const voices=this.drag.get(f);
    if(!voices)return;
    for(const voice of voices)voice?.stop();
    this.drag.delete(f);
  }
  weather(){
    const {l,m}=this,p=l.game.player;
    const {f,x,z}=p.pos;
    if(this.hushUntil&&l.now>=this.hushUntil){
      this.hushUntil=0;
      this.window?.fade(.26,.19);
      this.room?.fade(.017,.19);
    }
    if(floorAt(p.pos)<-4&&D(p.pos,inlet)<13){
      const phase=l.now/60%dripPeriod;
      if(phase<1/60)m.bank.play('drip',{point:inlet,buffer:this.clips?.drip,gain:.39,send:1.25});
    }
    const gate=l.map.doors.gate, outside=exposure(gate,p.pos);
    const nearGate=gate.open&&f===gate.f&&z>gate.z-5;
    if(nearGate!==this.gateRain){
      this.gateRain=nearGate;
      this.window?.move?.(nearGate?spout:court);
    }
    if(outside!==this.outside){
      this.outside=outside;
      m.reverb.gain.setTargetAtTime([.15,.075,.012][outside],m.now,.073);
      this.window?.fade(outside===2?.39:.26,.16);
      this.room?.fade(outside?.003:.017,.12);
    }
    const exposed=f===-5 && (z>8 || x>8 && x<36) || f===-3 && z>28 && x>16 && x<28;
    const wind=outside===2?.137:outside?.061:exposed?.092:f===-6?.048:0;
    if(wind!==this.wind){
      this.wind=wind;
      if(!this.battlements)this.battlements=m.bank.play('wind',{bus:'bed',loop:true,gain:wind,rate:.79});
      else this.battlements.fade(wind,.19);
    }
  }
  caption(c){
    const {l}=this,p=l.game.player;
    const high=floorAt(c.from)-floorAt(p.pos);
    return (high>1.5?'위층 · ':high< -1.5?'아래층 · ':'')+bearing(l.grid,p,c.from)+' · '+c.label;
  }
  update(){
    if(this.warning){
      const e=this.l.enemy;
      if(e.state==='덮침' && e.age<attacks[e.attackKind].first)this.warning.move?.(warningPoint(e,movingSource));
      else this.warning=null;
    }
    for(const f of this.drag.keys())if(f.observed)this.stopDrag(f);
    this.weather();
    const {l}=this;
    if(this.hand&&(this.hand.owner.observed||l.now>=this.hand.until))this.hand=null;
    if(this.cue&&(this.cue.owner?.observed||l.now>=this.cue.until)){
      this.cue=this.hand;
      this.hand=null;
    }
    let text='';
    if(l.game.settings.captions&&this.cue){
      text=this.caption(this.cue);
      if(this.hand)text+='\n'+this.caption(this.hand);
    }
    if(text!==this.lastCaption){
      $('cue').textContent=text;
      this.lastCaption=text;
    }
  }
  dispose(){
    this.closed=true;
    this.drag.clear();
    this.m.bank.clear();
    if(this.m.reverb){
      this.m.reverb.gain.cancelScheduledValues(0);
      this.m.reverb.gain.value=.15;
    }
  }
}
