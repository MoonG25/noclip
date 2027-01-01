import { floorAt, stairs } from './map.js';
import { bearing } from '../game/guidance.js';
import { $ } from '../core/dom.js';
import { acousticPath, houseSurface } from '../audio/spatial.js';

const cues = {
  발:['양말이 바닥을 누른다','sock',.8], 발견:['옆집 소파가 삐걱인다','wood',.61],
  난간:['난간을 짚는다','wood',.72], 수색:['카펫을 끈다','cloth',.41],
  덮침:['숨을 들이켠다','breath',.74], 헛손질:['소매가 스친다','cloth',.54],
  포획:['숨이 막힌다','breath',.77], off:['','cloth',.35], end:['','wind',.46],
};

export function residentFoot(e,q){
  const side=Math.floor(e.stride/.99)%2 ? -1 : 1;
  const c=Math.cos(e.yaw),s=Math.sin(e.yaw);
  const dx=side*.123, dz=.385*Math.min(1,e.speed/4.8)-.08*side;
  const x=q.x+c*dx+s*dz,z=q.z+c*dz-s*dx;
  let y=floorAt(q);
  for(const a of stairs) {
    if(Math.abs(q.x-a.x)<1.13 && Math.abs(z-(a.lo+a.hi)*.5)<3)
      y=Math.ceil(18*(z-a.lo)/(a.hi-a.lo))/6;
  }
  return {kind:'resident',part:'sock',side,surface:houseSurface(q),x,y:y+.018,z,f:q.f,run:e.speed>3};
}

export class HouseSound {
  constructor(l){
    this.l=l;
    this.m=l.game.audio.mixer;
    const bank=this.m.bank;
    bank.enter(l,'resident','house',.15);
    this.room=bank.play('air',{bus:'bed',loop:true,gain:.017,rate:.85});
    this.window=bank.play('wind',{point:{x:14.9,y:1.6,z:38,f:0},loop:true,gain:.05});
  }
  play(id,q){
    const {l,m}=this;
    if(this.closed) return;
    if(id==='step'){
      l.game.audio.sfx.footstep(houseSurface(q),l.game.player.sprinting ? 1 : .6);
      return;
    }
    if(!cues[id]) return;
    const [label,key,gain]=cues[id];
    const from={x:q.x,z:q.z,f:q.f??0};
    const point={...from,y:floorAt(from)+(id==='난간'?1.13:id==='발' ? .04:1.32)};
    if(id==='발') l.game.audio.contact(residentFoot(l.enemy,from));
    else {
      m.bank.play(key,{point,gain,priority:gain>.6,duration:id==='난간' ? .42 : .84});
      if(id==='난간'||id==='포획') m.bank.play('cloth',{point,gain:.41,duration:.32});
      if(id==='off'||id==='end'){this.room?.fade(0);this.window?.fade(0);}
    }
    if(label && (id!=='발'||!this.cue||l.now>this.cue.until)){
      const glass=Number.isFinite(m.ear.x)&&acousticPath(l,m.ear,point).kind==='glass';
      this.cue={from,label:(glass?'유리 너머 · ':'')+label,until:l.now+(id==='발'?34:58)};
    }
  }
  update(){
    const {l,cue:c}=this,p=l.game.player;
    const high=c?floorAt(c.from)-floorAt(p.pos):0;
    $('cue').textContent=l.game.settings.captions && c && l.now<c.until
      ? (high>1.5?'위층 · ':high< -1.5?'아래층 · ':'')+bearing(l.grid,p,c.from)+' · '+c.label : '';
  }
  dispose(){this.closed=true;this.m.bank.clear();}
}
