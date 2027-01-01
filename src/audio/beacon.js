// The opening is a fixed point. spatial() tracks its nearest wrapped image.
export class Beacon {
  constructor(bank,level) {
    this.bank=bank;
    const {exit}=level;
    const point={x:exit.soundX,z:exit.soundZ,y:level.groundAt(exit.x,exit.z)+1.4};
    this.draft=bank.play('wind',{point,gain:.68,loop:true,ref:4.8,rolloff:.63,send:.48});
    this.fall=bank.play('fall',{point,gain:.25,loop:true,ref:3.2,rolloff:.88,send:.63});
  }
  enterLight(){
    this.draft?.fade(0,.72);
    this.fall?.fade(0,.88);
    this.bank.play('wind',{gain:.48,rate:.83,duration:2.65});
  }
}
