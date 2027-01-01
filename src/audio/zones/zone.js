export class Zone {
  constructor(mixer, { drips,events }) { Object.assign(this,{mixer,drips,events}); }
  enter(level) {
    this.level=level;
    this.dripT=this.drips.first;
    this.eventT=this.events.first;
  }
  update(dt,eye,quiet) {
    for(const [key,timer,play] of [['dripT',this.drips,this._drip],['eventT',this.events,this._event]]){
      this[key]-=dt;
      if(this[key]>0) continue;
      const [a,b]=timer.gap;
      this[key]=a+(b-a)*(this.mixer.bank?.random()??.5);
      if(!quiet || key==='dripT') play.call(this,eye);
    }
  }
  _drip(){this.mixer.bank.play('fall',{gain:.038,bus:'bed',duration:1.55});}
  _event(){this.mixer.bank.play('air',{gain:.058,bus:'bed',duration:2.64,rate:.78});}
}
