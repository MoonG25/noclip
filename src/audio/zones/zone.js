// 레벨 고유의 소리 구역. 물방울과 먼 사건이 가끔 들리는 것은 같고, 이어지는 소리와 사건의 내용은 종류마다 다르다.
import { TAU, pickRandom, rand } from '../../core/math.js';

export class Zone {
  // drips·events: { first: 처음 들리기까지(초), gap: [최소, 최대] 간격 }, drips.reach: 물방울이 떨어지는 반경(m)
  constructor(mixer, { drips, events }) {
    this.mixer = mixer;
    this.synth = mixer.synth;
    this.drips = drips;
    this.events = events;
    this.scanT = 0;
    this.dripT = 0;
    this.eventT = 0;
  }

  enter(level) {
    this.level = level;
    this.scanT = 0;
    this.dripT = this.drips.first;
    this.eventT = this.events.first;
  }

  update(dt, eye, quiet) {
    this.dripT -= dt;
    if (this.dripT <= 0) {
      this.dripT = rand(...this.drips.gap);
      this._drip(eye);
    }
    this.eventT -= dt;
    if (this.eventT <= 0) {
      this.eventT = rand(...this.events.gap);
      if (!quiet) this._event(eye);
    }
  }

  // 간격마다 한 번만 true. 가까운 소리 자리를 다시 고르는 일은 매 프레임 할 필요가 없다
  _scan(dt, interval) {
    this.scanT -= dt;
    if (this.scanT > 0) return false;
    this.scanT = interval;
    return true;
  }

  // 가까운 순서로 count 개: { spot, x, z, d }. 순환 맵에서는 카메라에서 가까운 쪽의 좌표를 준다
  _nearest(spots, eye, count) {
    const { grid } = this.level;
    return spots
      .map((spot) => {
        const dx = grid.deltaX(spot.x - eye.x);
        const dz = grid.deltaZ(spot.z - eye.z);
        return { spot, x: eye.x + dx, z: eye.z + dz, d: Math.hypot(dx, dz) };
      })
      .sort((a, b) => a.d - b.d)
      .slice(0, count);
  }

  // 주변 min~max 미터 안의 자리 중 하나 (없으면 undefined)
  pickNear(spots, eye, min, max) {
    return pickRandom(spots.filter((p) => {
      const d = Math.hypot(p.x - eye.x, p.z - eye.z);
      return d >= min && d <= max;
    }));
  }

  // 주변 min~max 미터의 아무 곳
  around(eye, min, max) {
    const angle = Math.random() * TAU;
    const r = rand(min, max);
    return { x: eye.x + Math.cos(angle) * r, z: eye.z + Math.sin(angle) * r };
  }

  hidden(eye, { x, z }) {
    return !this.level.grid.lineOfSight(eye.x, eye.z, x, z);
  }

  // 천장에서 떨어지는 물방울
  _drip(eye) {
    const { x, z } = this.around(eye, 2, this.drips.reach);
    const { synth, now } = this.mixer;
    const out = this.mixer.spot(x, this.level.groundAt(x, z) + 0.02, z, { send: 0.9 });
    const pitch = rand(900, 2300);
    // 물 위로 떨어지면 '똑' 하고 위로 휘는 소리
    if (this.level.isWaterAt(x, z)) synth.tone(out, now, { f0: pitch, f1: pitch * 2.4, gain: 0.12, attack: 0.002, decay: 0.06 });
    else synth.hit(out, now, { freq: 3500, type: 'bandpass', q: 3, gain: 0.08, decay: 0.02 });
  }
}

// 쇠붙이가 울리는 배음
export const METAL = [
  [1, 1],
  [2.76, 1 / 2.76],
  [5.4, 1 / 5.4],
];
