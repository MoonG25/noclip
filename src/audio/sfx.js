export class Sfx {
  constructor(bank) { this.bank = bank; }
  footstep(surface, loud) {
    const water = surface === 'water';
    this.bank.play(water ? 'swim' : 'player', {
      gain: .12 + .29*loud, duration: .21 + .1*loud,
      rate: water ? 1.32 : surface === 'tile' ? 1.18 : surface === 'metal' ? .88 : 1.03,
      cutoff: surface === 'rug' ? 1450 : surface === 'vinyl' ? 3400 : 6600,
      side: this.left = this.left === 1 ? -1 : 1,
    });
  }
  stinger() { this.bank.play('cloth',{gain:.24,duration:.24,priority:true}); }
  jumpscare() {
    this.bank.play('breath',{gain:.78,rate:.86,duration:.55,priority:true});
    this.bank.play('cloth',{gain:.61,rate:.77,delay:.06,duration:.68});
  }
  tap(key, gain, duration, rate=1) { this.bank.play(key,{gain,duration,rate,ui:true}); }
  pickup() { this.tap('paper', .39, .36); }
  click() { this.tap('cloth', .31, .14, 1.3); }
  denied() { this.tap('paper', .36, .29, .72); }
  unlock() { this.tap('wind', .45, 1.14); }
  breaker(short=false) {
    this.tap('cloth', .5, .26);
    this.bank.play('wind',{gain:.51,delay:.07,duration:short ? .45 : 1.05,priority:true});
  }
  uiMove() { this.tap('paper', .16, .11, 1.26); }
  uiSelect() { this.tap('paper', .3, .24); }
  uiBack() { this.tap('cloth', .22, .19, .92); }
  tapeInsert() {
    this.tap('paper', .45, .53, .89);
    this.bank.play('cloth',{gain:.35,delay:.26,duration:.46,ui:true});
  }
}
