// 설비실: 제자리에서 우는 변압기, 멀리서 일정하게 뛰는 기계 심장, 환기구의 저음,
// 배관의 증기, 분전반의 합선, 쇠 망치질 같은 수격, 떨어지는 공구
import { clamp, pickRandom, rand, randInt } from '../../core/math.js';
import { METAL, Zone } from './zone.js';

const TRANSFORMERS = 3;
const BEAT = 0.85; // 기계 심장이 한 번 움직이는 간격 (초)
const PIPE = [
  [1, 1],
  [2.42, 0.5],
  [4.1, 0.25],
];
const GEAR = [
  [1, 1],
  [2.3, 1 / 2.3],
  [3.9, 1 / 3.9],
];

export class StationZone extends Zone {
  constructor(mixer) {
    super(mixer, { drips: { first: 3, gap: [2, 7], reach: 10 }, events: { first: 4, gap: [4, 13] } });
    const s = this.synth;
    this.transformers = Array.from({ length: TRANSFORMERS }, () => ({
      channel: mixer.emitter(transformer(s), { ref: 1.4, rolloff: 1.2, send: 0.35 }),
      at: null,
    }));
    // 환기 덕트의 저음: 아주 느리게 부풀었다 가라앉는다 (정위 없이 사방에서)
    this.duct = mixer.channel(s.swell(s.brown.connect(s.filter('lowpass', 130)), 0.7, [s.osc('sine', 0.07), 0.3]));
  }

  enter(level) {
    super.enter(level);
    this.duct.fade(0.22, 1.2);
    for (const voice of this.transformers) voice.at = null;
    this.heart = { ...level.hall, beat: 0, next: this.mixer.now + 2, pauseT: 0 };
  }

  leave() {
    this.duct.fade(0, 0.3);
    for (const { channel } of this.transformers) channel.fade(0, 0.2);
  }

  update(dt, eye, player, quiet) {
    super.update(dt, eye, quiet);
    if (this._scan(dt, 0.4)) this._moveTransformers(eye);
    this._beat(dt, eye);
  }

  _event(eye) {
    pickRandom(EVENTS)(this, eye, this.mixer.now);
  }

  // 가까운 세 대가 제자리에서 운다. 벽 너머면 먹먹하게 (저음 위주라 덜 줄인다)
  _moveTransformers(eye) {
    const nearest = this._nearest(this.level.spots.transformers, eye, TRANSFORMERS);
    this.transformers.forEach((voice, i) => {
      const near = nearest[i];
      if (!near) return voice.channel.fade(0, 0.3);
      // 다른 변압기로 옮겨 갈 때는 소리를 죽였다가 옮긴다 (소리가 날아다니지 않게)
      if (voice.at !== near.spot) {
        voice.at = near.spot;
        voice.channel.fade(0, 0.05);
        voice.channel.place(near.x, 1.2, near.z);
      }
      voice.channel.fade(near.d < 26 ? (this.hidden(eye, near) ? 0.09 : 0.2) : 0, 0.5, 0.1);
    });
  }

  // 위치가 있는 일회성 소리의 입구
  spotAt(eye, { x, y = 1, z }, send) {
    return this.mixer.spot(x, y, z, { occluded: this.hidden(eye, { x, z }), send });
  }

  // ---------- 기계 심장 ----------
  // 쿵 — 쿵 … 치이익. 가끔 한동안 멈췄다가 덜컹거리며 다시 돈다
  _beat(dt, eye) {
    const { heart } = this;
    const { now } = this.mixer;
    // 큰 기계라 멀리서도 들려야 하지만, 바로 옆에서 귀가 터지면 안 된다
    const boost = clamp(Math.hypot(heart.x - eye.x, heart.z - eye.z) * 0.32, 1, 9);
    if (heart.pauseT > 0) {
      heart.pauseT -= dt;
      if (heart.pauseT > 0) return;
      this._restart(eye, boost);
      heart.next = now + 1.6;
      heart.beat = 0;
      return;
    }
    if (heart.next >= now + 0.1) return;
    const t = Math.max(heart.next, now);
    const step = heart.beat++ % 4;
    heart.next = t + BEAT;
    if (step === 0) this._thump(eye, t, 1, boost);
    else if (step === 1) this._thump(eye, t, 0.6, boost);
    else if (step === 3) {
      this.steam(eye, { x: heart.x, y: 2.4, z: heart.z }, t, 0.9, Math.min(0.6, 0.07 * boost));
      if (Math.random() < 0.06) heart.pauseT = rand(8, 22);
    }
  }

  _machine(eye, y, send, boost) {
    const amp = this.synth.gain(boost);
    amp.connect(this.spotAt(eye, { x: this.heart.x, y, z: this.heart.z }, send));
    return amp;
  }

  _thump(eye, t, k, boost) {
    const s = this.synth;
    const out = this._machine(eye, 0.8, 1.1, boost);
    s.tone(out, t, { f0: 62, f1: 32, gain: 0.5 * k, decay: 0.35 });
    s.hit(out, t, { freq: 260, gain: 0.35 * k, decay: 0.18 });
    // 쇠가 맞물리는 소리
    s.ring(out, t + 0.06, GEAR, { type: 'triangle', f0: 170, gain: 0.05 * k, decay: 0.4 });
  }

  // 덜컹, 덜컹, 덜커덩 — 그리고 모터가 올라온다
  _restart(eye, boost) {
    const s = this.synth;
    const { now } = this.mixer;
    const out = this._machine(eye, 1, 1.2, boost);
    for (let i = 0; i < 3; i++) s.hit(out, now + i * 0.45 - i * i * 0.08, { freq: 300, gain: 0.3, decay: 0.15 });
    s.voice(out, now, {
      type: 'sawtooth',
      freq: [[0, 18], [1.4, 48, 'exp']],
      filter: { type: 'lowpass', freq: 300 },
      gain: [[0, 0], [0.8, 0.12], [1.6, 0]],
    });
  }

  steam(eye, at, t, length, gain) {
    this.synth.noise(this.spotAt(eye, at, 0.8), t, {
      filter: { type: 'highpass', freq: [[0, 1800], [length, 3600]] },
      gain: [[0, 0], [0.08, gain], [length * 0.6, gain * 0.8, 'hold'], [length, 0]],
    });
  }
}

// 변압기: 100Hz 자기 왜곡음과 배음, 철심이 떠는 지글거림
function transformer(s) {
  const detune = rand(0.998, 1.002);
  const core = s.mix(
    [s.osc('sine', 50 * detune), 0.45],
    [s.osc('sawtooth', 100 * detune), 0.22],
    [s.osc('sine', 200 * detune), 0.12],
    [s.osc('sine', 300 * detune), 0.07],
  );
  return s.mix([core, 1, s.filter('lowpass', 650)], [s.white, 0.05, s.filter('bandpass', rand(2200, 2800), 3)]);
}

const EVENTS = [
  // 배관에서 새는 증기
  (zone, eye, t) => {
    const p = zone.pickNear(zone.level.spots.pipes, eye, 2, 14);
    if (p) zone.steam(eye, p, t, rand(1.2, 3.4), 0.16);
  },
  // 분전반 합선: 지지직 튀는 불꽃과 짧게 우는 60Hz
  (zone, eye, t) => {
    const p = zone.pickNear(zone.level.spots.electricBoxes, eye, 2, 16);
    if (!p) return;
    const s = zone.synth;
    const out = zone.spotAt(eye, p, 0.5);
    let at = t;
    for (let i = randInt(6, 10); i > 0; i--) {
      s.hit(out, at, { freq: rand(3000, 6000), type: 'highpass', gain: rand(0.25, 0.55), decay: rand(0.006, 0.026) });
      at += rand(0.01, 0.08);
    }
    s.tone(out, t, { type: 'sawtooth', f0: 120, f1: 110, gain: 0.08, attack: 0.01, decay: at - t });
    if (!zone.hidden(eye, p)) zone.level.sparks.at(p.x, p.y, p.z);
  },
  // 수격: 배관 속에서 쇠망치로 치는 듯한 소리가 몇 번 지나간다
  (zone, eye, t) => {
    const p = zone.pickNear(zone.level.spots.pipes, eye, 6, 26);
    if (!p) return;
    const out = zone.spotAt(eye, p, 1.2);
    for (let i = 0, n = randInt(2, 4); i < n; i++) {
      const at = t + i * rand(0.25, 0.65);
      zone.synth.ring(out, at, PIPE, { type: 'triangle', f0: 190, gain: 0.2, decay: 0.7 });
      zone.synth.hit(out, at, { freq: 900, gain: 0.2, decay: 0.05 });
    }
  },
  // 어딘가에 공구가 떨어져 튄다
  (zone, eye, t) => {
    const out = zone.spotAt(eye, { ...zone.around(eye, 10, 28), y: 0.1 }, 1.3);
    for (let i = 0, gap = 0.28; i < 6; i++, t += gap, gap *= 0.7) {
      zone.synth.ring(out, t, METAL, { f0: 980, gain: 0.09 * (1 - i * 0.14), decay: 0.35 });
    }
  },
  // 멀리서 쇠문이 길게 끌리다 닫힌다
  (zone, eye, t) => {
    const out = zone.spotAt(eye, zone.around(eye, 14, 34), 1.4);
    zone.synth.voice(out, t, {
      type: 'sawtooth',
      freq: [[0, 240], [1.8, 170]],
      filter: { type: 'bandpass', freq: 900, q: 7 },
      gain: [[0, 0], [0.3, 0.18], [1.9, 0]],
    });
    zone.synth.hit(out, t + 2, { freq: 300, gain: 0.5, decay: 0.3 });
  },
];
