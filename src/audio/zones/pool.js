// 풀룸: 물가의 찰랑임, 여과기 펌프, 떨어지는 물방울, 물을 헤치는 소리, 텅 빈 수영장의 먼 소리들
import { pickRandom, rand } from '../../core/math.js';
import { METAL, Zone } from './zone.js';

const LAPS = 3;

export class PoolZone extends Zone {
  constructor(mixer) {
    super(mixer, { drips: { first: 1, gap: [0.35, 2.15], reach: 11 }, events: { first: 8, gap: [9, 25] } });
    const s = this.synth;
    // 찰랑임: 갈색 잡음을 느린 LFO 두 개로 출렁이게 한다
    this.laps = Array.from({ length: LAPS }, () => {
      const water = s.brown.connect(s.filter('bandpass', rand(420, 620), 0.8));
      const lapping = s.swell(water, 0.5, [s.osc('sine', rand(0.27, 0.37)), 0.32], [s.osc('sine', rand(0.61, 0.81)), 0.18]);
      return mixer.emitter(lapping, { ref: 1.5, rolloff: 1.2, send: 0.5 });
    });
    // 여과기 펌프: 낮은 모터음 + 물이 빨려 들어가는 쉭 소리
    const pump = s.mix(
      [s.osc('sawtooth', 49), 0.5, s.filter('lowpass', 220)],
      [s.white, 0.25, s.filter('bandpass', 900, 1.4)],
    );
    this.pump = mixer.emitter(pump, { ref: 1.2, rolloff: 1.4, send: 0.4 });
    // 물을 헤치며 걷는 소리 (내 몸에서 나므로 공간 정위 없이)
    this.wade = mixer.channel(s.white.connect(s.filter('bandpass', 800, 0.7)), mixer.master, mixer.reverb);
  }

  enter(level) {
    super.enter(level);
    for (const lap of this.laps) lap.fade(0.28, 0.6);
  }

  leave() {
    for (const lap of this.laps) lap.fade(0, 0.3);
    this.pump.fade(0, 0.3);
    this.wade.fade(0, 0.2);
  }

  // 빛 속으로 걸어 들어갈 때
  enterLight() {
    for (const lap of this.laps) lap.fade(0, 0.8);
  }

  update(dt, eye, player, quiet) {
    super.update(dt, eye, quiet);
    if (this._scan(dt, 0.5)) this._moveWater(eye);
    const wading = this.level.isWaterAt(player.pos.x, player.pos.z);
    this.wade.fade(wading ? Math.min(0.12, Math.hypot(player.vel.x, player.vel.y) * 0.05) : 0, 0.12);
  }

  _event(eye) {
    const p = this.around(eye, 14, 36);
    const out = this.mixer.spot(p.x, 0.6, p.z, { occluded: this.hidden(eye, p), send: 1.4 });
    pickRandom(EVENTS)(this.synth, out, this.mixer.now);
  }

  // 가장 가까운 물가와 배수구로 소리를 옮긴다
  _moveWater(eye) {
    const { poolEdges, drains } = this.level.spots;
    this._nearest(poolEdges, eye, LAPS).forEach((edge, i) => {
      this.laps[i].place(edge.x, this.level.groundAt(edge.x, edge.z) - 0.3, edge.z, 0.4);
    });
    const [drain] = this._nearest(drains, eye, 1);
    if (!drain) return;
    this.pump.place(drain.x, 0.05, drain.z, 0.3);
    this.pump.fade(drain.d < 20 ? 0.16 : 0, 0.8);
  }
}

const EVENTS = [
  // 누군가 물에 뛰어든 듯한 첨벙 소리
  (s, out, t) => {
    s.hit(out, t, { freq: 900, type: 'bandpass', q: 0.6, gain: 0.7, decay: 0.5 });
    for (let i = 0; i < 6; i++) s.tone(out, t + rand(0.1, 0.6), { f0: rand(500, 1100), f1: 1400, gain: 0.07, decay: 0.05 });
  },
  // 멀리서 울리는 호루라기 (안전요원은 없다)
  (s, out, t) => {
    const whistle = s.voice(out, t, { freq: 2900, gain: [[0, 0], [0.03, 0.09], [0.5, 0.09], [0.62, 0]] });
    const depth = s.gain(60);
    depth.connect(whistle.frequency);
    s.voice(depth, t, { freq: 28, gain: [[0, 1], [0.62, 1]] });
  },
  // 공이 타일 위에서 통통 튀다 멈춘다
  (s, out, t) => {
    for (let i = 0, gap = 0.5; i < 9; i++, t += gap, gap *= 0.78) {
      s.tone(out, t, { f0: 190, f1: 120, gain: 0.25 * (1 - i * 0.09), decay: 0.07 });
      s.hit(out, t, { freq: 1200, type: 'bandpass', gain: 0.08, decay: 0.03 });
    }
  },
  // 쇠 사다리가 '깡' 하고 울린다
  (s, out, t) => s.ring(out, t, METAL, { f0: 520, gain: 0.08, decay: 1.2 }),
  // 배관이 길게 신음한다
  (s, out, t) =>
    s.voice(out, t, {
      type: 'sawtooth',
      freq: [[0, 70], [2.5, 52]],
      filter: { type: 'bandpass', freq: 340, q: 6 },
      gain: [[0, 0], [0.6, 0.25], [2.6, 0]],
    }),
  // 젖은 맨발로 걷는 소리. 아무도 없는데
  (s, out, t) => {
    for (let i = 0; i < 5; i++) s.hit(out, t + i * 0.55, { freq: 1100, type: 'bandpass', q: 1.5, gain: 0.12, decay: 0.05 });
  },
];
