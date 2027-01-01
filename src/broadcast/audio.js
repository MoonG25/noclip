import { distance } from './plan.js';
import { studioSurface } from '../audio/spatial.js';

const sounds = {
  curtain:['천이 미끄러진다','cloth',.4], relay:['문틈의 바람','wind',.41],
  shoe:['구두 소리','shoe',.54], click:['큐시트가 넘어간다','paper',.38],
  glove:['장갑 마찰','cloth',.47], receive:['짧은 들숨','breath',.42],
  press:['종이를 누른다','paper',.32], miss:['장갑이 허공을 가른다','cloth',.43],
  warning:['장갑을 당긴다','cloth',.84], seat:['빈 의자가 삐걱인다','wood',.54],
  line:['열린 회선 · 숨소리','breath',.48], scrape:['소매가 쓸린다','cloth',.41],
  cut:['숨이 멎는다','breath',.69], step:['기록된 걸음','player',.42],
};

export class StudioAudio {
  constructor(game) {
    this.game=game;
    this.m=game.audio.mixer;
    const bank=this.m.bank;
    bank.enter(game.level,'cue','studio',.1);
    this.room=bank.play('air',{loop:true,gain:.016,bus:'bed',rate:.92});
    this.voiceReady=fetch('/assets/cue-end.wav')
      .then(r=>{ if(!r.ok) throw Error('voice '+r.status); return r.arrayBuffer(); })
      .then(b=>this.m.ctx.decodeAudioData(b))
      .then(buffer=>{this.voice=buffer;this.speakIfReady();})
      .catch(err=>console.warn('큐맨 음성',err));
  }
  endLine(){this.requested=true;this.speakIfReady();}
  speakIfReady(){
    if(!this.requested || this.disposed || !this.voice || this.spoken || this.game.mode!=='cut') return;
    const {ctx,direct}=this.m;
    const source=this.spoken=ctx.createBufferSource();
    source.buffer=this.voice;
    this.headset=ctx.createGain();
    this.headset.gain.value=.82;
    source.connect(this.headset).connect(direct);
    source.onended=()=>{source.disconnect();this.headset.disconnect();};
    source.start();
  }
  sound = (id,p,replay=false) => {
    const {game:g}=this;
    const e=g.entity, bank=this.m.bank;
    const cue=sounds[id];
    if(!cue || this.disposed) return;
    const [label,key,gain]=cue;
    if (replay) {
      // Replayed material belongs to the emitting screen, including captured shoe events.
      const point={x:p.x,y:p.y??1.36,z:p.z};
      bank.play(key,{point,gain:gain*.66,rate:.92,cutoff:3250,duration:.33,send:.17});
      bank.play('paper',{point,gain:.11,rate:1.24,duration:.22,send:.16});
    } else if(id==='shoe'){
      const side=Math.floor(e.phase/Math.PI)%2 ? -1 : 1;
      const c=Math.cos(e.yaw), s=Math.sin(e.yaw);
      g.audio.contact({kind:'cue',part:'shoe',side,run:e.speed>4,surface:studioSurface(p),
        x:p.x+c*.111*side+s*.052,y:.024,z:p.z-s*.111*side+c*.052});
    } else if(id==='step'){
      g.audio.sfx.footstep(studioSurface(p),g.player.sprinting ? 1 : .58);
      return;
    } else {
      const point={x:p.x,y:id==='seat' ? .55 : 1.32,z:p.z};
      bank.play(key,{point,gain,duration:id==='press' ? .19 : .67,priority:id==='warning'});
      if(id==='warning') bank.play('breath',{point,gain:.46,duration:.35});
    }
    if((!e?.contact || id==='warning') && g.settings.captions && distance(p,g.player.pos)<12)
      g.level.caption((replay?'송출 · ':'')+label,id==='warning'&&!replay ? null : p);
  };
  pulse(strength,tick){
    if(strength<.14 || tick<(this.nextPulse||0)) return;
    this.nextPulse=tick+Math.round(112-strength*48);
    this.m.bank.play('breath',{gain:strength*.115,bus:'bed',duration:.48});
  }
  mute(){this.room?.fade(0);}
  dispose(){
    this.disposed=true;
    this.spoken?.stop();
    this.headset?.disconnect();
    this.m.bank.clear();
  }
}
