export class Ambience {
  constructor(mixer, onBell) { this.mixer=mixer; this.onBell=onBell; }
  enter({audio}) {
    this.hasBell=!!audio.bell;
    this.bellT=60;
    this.distantT=18;
  }
  update(dt, quiet) {
    this.distantT-=dt;
    if(this.distantT<=0){
      this.distantT=18+30*(this.mixer.bank?.random() ?? .5);
      if(!quiet) this._distant();
    }
    if(!this.hasBell) return;
    this.bellT-=dt;
    if(this.bellT>0) return;
    this.bellT=70+60*(this.mixer.bank?.random() ?? .5);
    if(!quiet){ this._bell(); this.onBell(); }
  }
  _bell(){ this.mixer.bank.play('paper',{gain:.29,rate:.84}); }
  _distant(){ this.mixer.bank.play('wind',{gain:.073,duration:2.3,bus:'bed',rate:.81}); }
}
