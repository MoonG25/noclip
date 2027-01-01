import { Vector3 } from 'three';

export class EntityVoice {
  constructor(bank, kind) {
    this.bank = bank;
    this.kind = kind;
    this.head = new Vector3();
    this.next = .28;
    this.pending = [];
  }
  follow(entity) {
    entity.head.getWorldPosition(this.head);
    this.air?.move(this.head);
    for (const fn of this.pending.splice(0)) fn();
  }
  setMood(active, chasing) {
    if (!active || (chasing && this.kind === 'doll' && !this.chasing)) {
      this.air?.stop();
      this.air = null;
    }
    if (!active) this.pending.length = 0;
    this.active = active;
    this.chasing = chasing;
  }
  inhale(gain, rate, duration, priority=false) {
    this.air?.stop();
    this.air = this.bank.play('breath',{point:this.head,gain,rate,duration,priority,send:.36});
  }
  update(dt) {
    if (!this.active || (this.kind === 'doll' && this.chasing)) return;
    this.next -= dt;
    if (this.next > 0) return;
    const rate = {hound:.74, doll:1.21, molt:.86, backflow:.82}[this.kind];
    this.inhale(this.chasing ? .37 : .235, rate*(this.chasing ? 1.15 : 1), this.chasing ? .56 : .91);
    this.next = (this.chasing ? .68 : 1.85) * (1 + .52*this.bank.random());
  }
  // Resolve the head after this frame's pose, including first activation.
  accent(gain,rate,len) {
    this.next = 1.35;
    this.pending.push(()=>this.inhale(gain,rate,len,true));
  }
  chase() {
    if (this.kind === 'doll') this.air?.stop();
    this.chasing = true;
    this.accent(.68,this.kind === 'doll' ? 1.34 : .8,this.kind === 'doll' ? .24 : .64);
  }
  listen() {
    this.accent(.62,.94,.4);
    this.pending.push(()=>this.bank.play('cloth',{point:this.head,gain:.21,duration:.22}));
  }
  flee() { this.pending.push(()=>this.bank.play('cloth',{point:this.head,gain:.42})); }
  lurk() { this.accent(.36,.72,.72); }
}
