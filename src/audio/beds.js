// Local breathing is centered. Visual tape damage has no noise generator.
export class Beds {
  constructor(bank) { this.bank=bank; }
  enter() { this.timer=0; this.strength=0; }
  setBreath(strength) { this.strength=strength; }
  update(dt) {
    this.timer -= dt;
    if (this.timer>0 || !this.strength) return;
    this.timer = 1.64 - .68*this.strength + this.bank.random()*.34;
    this.bank.play('breath',{gain:.13*this.strength,rate:1.13,duration:.65,bus:'bed'});
  }
  setHum() {}
  setStatic() {}
}
