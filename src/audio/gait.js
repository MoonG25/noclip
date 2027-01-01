import { Vector3 } from 'three';
import { WATER_Y } from '../world/water.js';

// Read the displayed pose after Entity.update. Never enqueue future contacts or
// feed sound back into Entity.hear. Each emitted position is a value snapshot.
const PI = Math.PI;
function soleHeight(m) {
  return m[13] - Math.hypot(m[1], m[5], m[9]);
}

export class Gait {
  constructor(emit) {
    this.emit = emit;
    this.point = new Vector3();
  }

  update(e, dt, escaped = false) {
    if (!e?.active || escaped || e.events?.includes('caught')) {
      this.actor = null;
      return;
    }
    const kind = e.cfg.kind;
    if (this.actor !== e || this.level !== e.level || this.walk > e.walk) {
      this.actor = e;
      this.level = e.level;
      this.walk = this.time = this.sequence = this.braced = 0;
      this.support = -1;
      this.poseT = 0;
    }
    this.time += dt;
    const prev = this.walk;
    this.walk = e.walk;

    if (kind === 'backflow') {
      // _climb already signals both hands. Consume only its actual signals,
      // once per hand, ignoring the separate distance-based trail events.
      if (e.climbT > 0) {
        if (e.events.includes('climb')) this.braced = 0;
        for (const event of e.events) {
          if (event !== 'palm') continue;
          const side = e.climbT <= .67 ? 1 : -1;
          if (this.braced === side) continue;
          this.braced = side;
          this.waterHand(e, side, true);
        }
        return;
      }
      this.braced = 0;
      // Until both hands release the bank, the moving torso alone is silent.
      if (e.brace > 0 && e.brace < 1.56) return;
    }

    const poseChanged = kind === 'doll' && (this.poseT <= 0 || e.poseT > this.poseT);
    this.poseT = e.poseT;
    if (e.observed || e.listenT > 0 || e.focus || !(e.travel > .0001) || !(e.walk > prev)) return;
    if (kind === 'doll') {
      if (poseChanged) this.doll(e);
      return;
    }

    // Hound palm lift and opposite ankle lift both end as cos(w) changes
    // sign. Molt uses the same phase. Swimming wrists instead use sin(w).
    const offset = kind === 'backflow' ? 0 : PI / 2;
    const beat = Math.floor((e.walk - offset) / PI);
    if (beat === Math.floor((prev - offset) / PI)) return;
    const side = beat % 2 ? -1 : 1;
    const index = side === 1 ? 1 : 0;
    if (kind === 'hound') {
      const { hands, feet } = e.groundMarks;
      if (hands[index].visible) this.hit(e, 'palm', side, hands[index].getWorldPosition(this.point));
      this.hit(e, 'hind', -side, feet[1-index].getWorldPosition(this.point));
    } else if (kind === 'molt') {
      const tip = e.knees[index].localToWorld(this.point.set(0, -.5, 0));
      this.hit(e, e.peel === 1 ? 'heavy' : 'toe', side, tip);
    } else if (kind === 'backflow') {
      this.waterHand(e, side, false);
    }
  }

  doll(e) {
    // As in Doll.plantFeet, the low point of each rotated ellipsoid decides
    // support. Torso pitch makes the actual change earlier during a chase.
    const [left, right] = e.shoes;
    left.updateWorldMatrix(true, false);
    right.updateWorldMatrix(true, false);
    const a = left.matrixWorld.elements, b = right.matrixWorld.elements;
    const side = soleHeight(a) <= soleHeight(b) ? -1 : 1;
    if (side === this.support) return;
    this.support = side;
    const shoe = side === 1 ? right : left;
    const m = shoe.matrixWorld.elements;
    const low = this.point.set(-m[1], -m[5], -m[9]).normalize().applyMatrix4(shoe.matrixWorld);
    this.hit(e, 'sole', side, low);
  }

  waterHand(e, side, landing) {
    // Backflow.mesh is already the nearest wrapped image of the actor.
    const point = e.arms[side === 1 ? 1 : 0].shade.getWorldPosition(this.point);
    this.hit(e, !landing && e.swim ? 'swim' : 'tile', side, point, landing);
  }

  hit(e, part, side, { x, z }, landing = false) {
    const wet = e.cfg.kind === 'backflow';
    this.emit({
      kind: e.cfg.kind, sequence: ++this.sequence, time: this.time, part, side,
      x, y: part === 'swim' ? WATER_Y : 0, z, wet, landing,
      surface: part === 'swim' ? 'water' : e.level.theme.surface,
      run: !landing && e.speed > 3, speed: e.speed,
    });
  }
}
