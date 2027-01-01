// 한 번 나는 효과음. 이름 하나가 소리 하나다.
import { rand } from '../core/math.js';
import { pluck } from './synth.js';

const PLATE = [
  [1, 0.16],
  [2.37, 0.09],
  [4.11, 0.05],
];
const HANDLE = [
  [1, 1],
  [2.71, 1 / 2.71],
];

// 바닥별 발소리. v: 세기, loud: 걸음의 크기 0~1
const STEPS = {
  // 장판: 발바닥이 쩍 달라붙었다 떨어지는 소리
  vinyl(s, out, t, v) {
    s.hit(out, t, { freq: rand(900, 1100), type: 'bandpass', q: 1.1, gain: v * 0.9, decay: 0.05 });
    s.hit(out, t + 0.04, { freq: rand(2400, 2800), type: 'bandpass', q: 3, gain: v * 0.3, decay: 0.025 });
    s.tone(out, t, { f0: rand(110, 130), f1: 60, gain: v * 0.35, decay: 0.06 });
  },
  // 첨벙: 물을 가르는 쉭 소리 + 물방울 튀는 소리
  water(s, out, t, v, loud) {
    s.hit(out, t, { freq: rand(700, 1000), type: 'bandpass', q: 0.7, gain: v * 1.3, decay: 0.22 + loud * 0.15 });
    s.hit(out, t + 0.05, { freq: 2600, type: 'bandpass', q: 1.2, gain: v * 0.5, decay: 0.12 });
    s.tone(out, t + 0.03, { f0: rand(380, 580), f1: 900, gain: v * 0.25, decay: 0.06 });
  },
  // 철판: 둔탁하게 쿵 하고, 판이 잠깐 떨며 운다. 뛰면 설비실 전체가 울린다
  metal(s, out, t, v, loud) {
    s.tone(out, t, { f0: rand(95, 110), f1: 50, gain: v * 0.7, decay: 0.1 });
    s.hit(out, t, { freq: rand(1500, 1800), type: 'bandpass', q: 1.4, gain: v * 0.8, decay: 0.05 });
    s.ring(out, t, PLATE, { type: 'triangle', f0: rand(210, 250), gain: v * (0.6 + loud), decay: 0.12 + loud * 0.25 });
  },
  // 젖은 타일: 딱딱하고 짧다. 울림은 리버브가 만든다
  tile(s, out, t, v) {
    s.hit(out, t, { freq: rand(2600, 3100), type: 'bandpass', q: 2, gain: v * 0.9, decay: 0.04 });
    s.tone(out, t, { f0: rand(160, 190), f1: 80, gain: v * 0.4, decay: 0.05 });
  },
  lino(s, out, t, v) {
    s.hit(out, t, { freq: rand(1800, 2200), type: 'bandpass', q: 1.5, gain: v * 0.9, decay: 0.06 });
    s.tone(out, t, { f0: rand(120, 150), f1: 60, gain: v * 0.5, decay: 0.08 });
  },
};

export class Sfx {
  constructor(mixer) {
    this.mixer = mixer;
    this.synth = mixer.synth;
    this.dry = mixer.sfx;
    this.wet = mixer.sfx; // 공간이 함께 울린다
  }

  // 마른 소리 여러 개를 한 박자에 늘어놓는다: [종류, 시각, 모양]
  _play(...parts) {
    const { now } = this.mixer;
    for (const [kind, at, shape] of parts) this.synth[kind](this.dry, now + at, shape);
  }

  footstep(surface, loud, out = this.wet) {
    STEPS[surface](this.synth, out, this.mixer.now, 0.08 + loud * 0.22, loud);
  }

  // ---------- 놀람 ----------
  stinger() {
    this._play(
      ['scream', 0, { pitches: [311, 329, 466, 622], glide: [[0, 1], [1.8, 0.7, 'exp']], gain: pluck(0.35, 0.02, 1.8), drive: 20 }],
      ['hit', 0, { freq: 3000, type: 'highpass', gain: 0.25, decay: 0.8 }],
    );
  }

  jumpscare() {
    this._play(
      ['scream', 0, { pitches: [880, 932, 1245, 220], glide: [[0, 1], [1.4, 0.25, 'exp']], gain: pluck(0.9, 0.01, 1.4), drive: 50 }],
      ['hit', 0, { freq: 2000, type: 'bandpass', gain: 0.8, decay: 1.2 }],
    );
  }

  // ---------- 상호작용 ----------
  pickup() {
    this._play(
      ['tone', 0, { type: 'square', f0: 1320, gain: 0.06, decay: 0.06 }],
      ['tone', 0.09, { type: 'square', f0: 1760, gain: 0.06, decay: 0.08 }],
    );
  }

  click() {
    this._play(
      ['hit', 0, { freq: 4000, type: 'highpass', gain: 0.15, decay: 0.02 }],
      ['tone', 0, { f0: 2400, gain: 0.05, decay: 0.02 }],
    );
  }

  denied() {
    this._play(
      ['tone', 0, { type: 'square', f0: 180, gain: 0.07, decay: 0.15 }],
      ['tone', 0.18, { type: 'square', f0: 140, gain: 0.07, decay: 0.2 }],
    );
  }

  unlock() {
    this._play(
      ['tone', 0, { type: 'sawtooth', f0: 55, f1: 110, gain: 0.25, attack: 0.3, decay: 1.2 }],
      ['tone', 0.3, { f0: 880, gain: 0.08, decay: 0.4 }],
      ['tone', 0.5, { f0: 1175, gain: 0.08, decay: 0.6 }],
    );
  }

  // 주 차단기: 철컥 → 계전기가 차례로 붙고 → 변압기가 웅 하고 깨어난다
  breaker(short = false) {
    const { synth: s, wet: out } = this;
    const t = this.mixer.now;
    s.hit(out, t, { freq: 420, gain: 0.8, decay: 0.12 });
    s.tone(out, t, { f0: 110, f1: 45, gain: 0.5, decay: 0.18 });
    s.hit(out, t + 0.01, { freq: 3200, type: 'bandpass', q: 3, gain: 0.45, decay: 0.03 });
    s.ring(out, t, HANDLE, { type: 'triangle', f0: 640, gain: 0.06, decay: 0.5 });
    if (short) return;
    for (let i = 0; i < 4; i++) {
      const relay = t + 0.25 + i * rand(0.12, 0.22);
      s.hit(out, relay, { freq: 2600, type: 'bandpass', q: 4, gain: 0.25, decay: 0.015 });
      s.tone(out, relay, { type: 'square', f0: 900, gain: 0.02, decay: 0.02 });
    }
    // 전원이 올라오는 소리
    s.voice(out, t + 0.3, {
      type: 'sawtooth',
      freq: [[0, 30], [1.5, 100, 'exp']],
      filter: { type: 'lowpass', freq: [[0, 200], [1.5, 900]] },
      gain: [[0, 0], [1.2, 0.16], [2.9, 0.0001, 'exp']],
    });
  }

  // ---------- 메뉴 ----------
  uiMove() {
    this._play(['hit', 0, { freq: 3200, type: 'bandpass', q: 4, gain: 0.08, decay: 0.015 }]);
  }

  uiSelect() {
    this._play(
      ['hit', 0, { freq: 1800, type: 'bandpass', q: 2, gain: 0.18, decay: 0.03 }],
      ['tone', 0, { type: 'square', f0: 220, f1: 110, gain: 0.05, decay: 0.06 }],
    );
  }

  uiBack() {
    this._play(['hit', 0, { freq: 900, type: 'bandpass', q: 2, gain: 0.12, decay: 0.03 }]);
  }

  // VCR에 테이프를 밀어 넣는 소리: 덜컥 → 헤드가 감기며 모터가 돈다 → 재생
  tapeInsert() {
    this._play(
      ['tone', 0, { f0: 140, f1: 60, gain: 0.35, decay: 0.12 }],
      ['hit', 0, { freq: 1200, type: 'bandpass', q: 1.5, gain: 0.3, decay: 0.08 }],
      ['hit', 0.22, { freq: 2400, type: 'bandpass', q: 3, gain: 0.2, decay: 0.04 }],
      [
        'voice',
        0.3,
        {
          type: 'sawtooth',
          freq: [[0, 40], [0.6, 90]],
          filter: { type: 'lowpass', freq: 320 },
          gain: [[0, 0], [0.15, 0.12], [0.8, 0.0001]],
        },
      ],
      ['hit', 0.95, { freq: 2600, type: 'bandpass', q: 3, gain: 0.18, decay: 0.03 }],
    );
  }
}
