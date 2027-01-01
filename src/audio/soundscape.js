import { Beacon } from './beacon.js';
import { Zone } from './zones/zone.js';

export class Soundscape {
  constructor(bank) { this.bank=bank; }
  enter(level) {
    this.level=level;
    const room=level.theme.audio.space;
    const gain={lobby:.019,classrooms:.015,pool:.013,station:.022}[room];
    this.bank.play('air',{bus:'bed',loop:true,gain,rate:room==='station' ? .79 : .98});
    if(room==='pool') {
      this.beacon=new Beacon(this.bank,level);
      this.zone=new Zone(this.bank.m,{drips:{first:6,gap:[7,18]},events:{first:15,gap:[16,38]}});
      this.zone.enter(level);
    }
  }
  leave(){ this.level=this.beacon=this.zone=null; }
  enterLight(){ this.beacon?.enterLight(); }
  update(dt,eye,quiet){ this.zone?.update(dt,eye,quiet); }
}
