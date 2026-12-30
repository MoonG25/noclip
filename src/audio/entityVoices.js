// 엔티티가 내는 3D 소리. 종류마다 이어지는 숨과, 사건마다 나는 소리가 다르다.
import { rand, randInt } from '../core/math.js';
import { pluck } from './synth.js';

class EntityVoice {
  constructor(mixer) {
    this.mixer = mixer;
    this.synth = mixer.synth;
    this.out = this.synth.gain(1);
    this.filter = this.out.connect(this.synth.filter('lowpass', 12000));
    this.channel = mixer.directEmitter(this.filter, { ref: 2.5, rolloff: 1.3 });
    this.active = false;
    this.chasing = false;
  }

  // 머리에서 소리가 난다
  follow({ head }) {
    const m = head.matrixWorld.elements;
    this.channel.place(m[12], m[13], m[14]);
  }

  setMood(active, chasing) {
    if (active === this.active && chasing === this.chasing) return;
    this.active = active;
    this.chasing = chasing;
    this.channel.fade(active ? 1 : 0, active ? 0.01 : 0.4);
    this._moodChanged(active, chasing);
  }

  _moodChanged() {}
  update() {}

  // 엔티티 사건에 대응하는 소리. 내지 않는 소리는 비워 둔다
  chase() {}
  listen() {}
  step() {}
  flee() {}
  lurk() {}
}

// 늘 숨소리가 나고, 사냥할 때는 거칠고 빨라진다
class Breather extends EntityVoice {
  // breath: (synth, lfo) => 숨소리, level·rate: 평소와 사냥할 때의 [크기, 빠르기]
  constructor(mixer, breath, { calm, hunt, ease }) {
    super(mixer);
    this.calm = calm;
    this.hunt = hunt;
    this.ease = ease;
    this.lfo = this.synth.osc('sine', calm.rate);
    this.breath = this.synth.gain(0);
    breath(this.synth, this.lfo).connect(this.breath).connect(this.out);
  }

  _moodChanged(active, chasing) {
    const { level, rate } = chasing ? this.hunt : this.calm;
    const { now } = this.mixer;
    this.breath.gain.setTargetAtTime(active ? level : 0, now, this.ease.level);
    this.lfo.frequency.setTargetAtTime(rate, now, this.ease.rate);
  }
}

// 하운드: 젖은 쇳소리 섞인 숨
class HoundVoice extends Breather {
  constructor(mixer) {
    const breath = (s, lfo) => {
      const throat = s.mix([s.white, 1, s.filter('bandpass', 700, 1.2)], [s.brown, 1, s.filter('lowpass', 220)]);
      return s.swell(throat, 0.5, [lfo, 0.5]);
    };
    super(mixer, breath, { calm: { level: 0.45, rate: 0.6 }, hunt: { level: 0.9, rate: 2.4 }, ease: { level: 0.3, rate: 0.4 } });
  }

  // 비명
  chase() {
    const { synth, out } = this;
    const { now } = this.mixer;
    synth.scream(out, now, {
      pitches: [700, 1029, 364],
      glide: [[0, 1], [0.25, 2, 'exp'], [1, 0.743, 'exp']],
      gain: pluck(0.5, 0.03, 1),
      drive: 30,
      filter: synth.filter('bandpass', 1700, 1.5),
    });
    synth.hit(out, now, { freq: 2500, type: 'bandpass', q: 0.8, gain: 0.4, decay: 0.8 });
  }

  // 귀를 기울일 때 내는 딸깍거리는 소리
  listen() {
    let t = this.mixer.now;
    for (let i = randInt(4, 5); i > 0; i--) {
      this.synth.hit(this.out, t, { freq: rand(2600, 3800), type: 'bandpass', q: 8, gain: 0.7, decay: 0.012 });
      t += rand(0.05, 0.12);
    }
  }

  // 맨살이 바닥을 짚는 둔탁한 소리와 손톱 긁는 소리
  step() {
    const { now } = this.mixer;
    const gain = this.chasing ? 0.9 : 0.4;
    this.synth.hit(this.out, now, { freq: 260, gain, decay: this.chasing ? 0.09 : 0.12 });
    this.synth.hit(this.out, now + 0.03, { freq: 1500, type: 'bandpass', q: 2, gain: gain * 0.25, decay: 0.03 });
  }
}

// 허물: 꽉 다문 이 사이로 새는 느린 숨 + 귀가 울리는 듯한 가는 고음
class MoltVoice extends Breather {
  constructor(mixer) {
    const breath = (s, lfo) => {
      const teeth = s.swell(s.white.connect(s.filter('bandpass', 2300, 2.5)), 0.5, [lfo, 0.5]);
      const ring = s.osc('sine', 3150);
      s.osc('sine', 5.5).connect(s.gain(14)).connect(ring.frequency);
      return s.mix([teeth, 1], [ring, 0.05]);
    };
    super(mixer, breath, { calm: { level: 0.35, rate: 0.32 }, hunt: { level: 0.75, rate: 1.4 }, ease: { level: 0.4, rate: 0.5 } });
  }

  chase() {
    this._laugh(1);
  }

  // 불빛 가장자리에서 노려볼 때: 숨죽인 웃음
  lurk() {
    this._laugh(0.45);
  }

  // 등이 들어와 달아날 때: 이 사이로 길게 내뿜는 쉿 소리
  flee() {
    const { synth, out } = this;
    const { now } = this.mixer;
    synth.hit(out, now, { freq: 3200, type: 'highpass', gain: 0.7, decay: 0.9 });
    synth.hit(out, now, { freq: 1400, type: 'bandpass', q: 2, gain: 0.35, decay: 0.6 });
    synth.tone(out, now, { type: 'sawtooth', f0: 2400, f1: 700, gain: 0.05, attack: 0.02, decay: 0.8 });
  }

  // 발소리는 없다. 다가올수록 이가 딱딱 부딪치는 소리만
  step() {
    const [count, gain] = this.chasing ? [3, 0.4] : [2, 0.22];
    for (let i = 0; i < count; i++) this._clack(this.mixer.now + i * 0.035, rand(4300, 5200), gain);
  }

  _clack(t, freq, gain, dest = this.out) {
    this.synth.hit(dest, t, { freq, type: 'bandpass', q: 9, gain, decay: 0.008 });
  }

  // 목으로 웃지 않고 숨으로 웃는다: 헉, 헉, 헉 하는 날숨 + 이 부딪치는 소리
  _laugh(loud) {
    const { synth } = this;
    const out = synth.gain(loud);
    out.connect(this.out);
    const t0 = this.mixer.now + 0.02;
    const breaths = randInt(5, 4);
    for (let i = 0; i < breaths; i++) {
      const t = t0 + i * rand(0.12, 0.15);
      const k = 1 - i / (breaths + 2);
      synth.hit(out, t, { freq: rand(1100, 1400), type: 'bandpass', q: 3, gain: 0.5 * k, decay: 0.08 });
      synth.hit(out, t, { freq: 2700, type: 'bandpass', q: 5, gain: 0.25 * k, decay: 0.05 });
      // 아주 낮게 섞이는 목소리
      synth.tone(out, t, { type: 'sawtooth', f0: 150 - i * 4, f1: 120, gain: 0.03 * k, attack: 0.01, decay: 0.08 });
    }
    const end = t0 + breaths * 0.13 + 0.1;
    for (let i = 0; i < 12; i++) this._clack(end + i * rand(0.025, 0.045), rand(4200, 5000), 0.3, out);
  }
}

// 오르골 선율 (자작, 단조 왈츠). 숫자는 A5 기준 반음, null은 쉼표
const MELODY = [12, 7, 3, 12, 7, 3, 10, 7, 2, 10, 7, 2, 8, 5, 0, 7, 3, -1, 0, null, null, null, null, null];
const COMB = [
  [1, 1],
  [2, 0.1],
  [4.02, 0.25],
];

// 인형: 배회·수색 중에는 오르골이 흐르고, 추격이 시작되면 뚝 끊긴다
class DollVoice extends EntityVoice {
  constructor(mixer) {
    super(mixer);
    this.box = this.synth.gain(0);
    this.box.connect(this.out);
    this.note = 0;
    this.nextNote = 0;
    this.spring = 1; // 태엽이 감긴 정도
    this.giggleT = 30;
  }

  _moodChanged(active, chasing) {
    const { now } = this.mixer;
    this.playing = active && !chasing;
    this.box.gain.setValueAtTime(this.playing ? 1 : 0, now);
    if (!this.playing) return;
    this.note = 0;
    this.nextNote = now + 0.05;
  }

  update(dt) {
    if (!this.playing) return;
    this._windMusicBox();
    this.giggleT -= dt;
    if (this.giggleT > 0) return;
    this.giggleT = rand(25, 55);
    this._giggle(0.5);
  }

  // 0.25초 앞까지 미리 예약한다
  _windMusicBox() {
    const until = this.mixer.now + 0.25;
    for (; this.nextNote < until; this.note++) {
      const i = this.note % MELODY.length;
      // 한 바퀴 돌 때마다 태엽이 풀려 느려지고 낮아진다. 다 풀리면 다시 감긴다
      if (this.note && !i) this.spring = this.spring > 0.72 ? this.spring - 0.07 : 1;
      if (MELODY[i] !== null) {
        const f0 = 880 * 2 ** (MELODY[i] / 12) * (0.94 + this.spring * 0.06) * rand(0.994, 1.006);
        this.synth.ring(this.box, this.nextNote, COMB, { f0, gain: 0.22, attack: 0.003, decay: 1.6 });
        this.synth.hit(this.box, this.nextNote, { freq: 6000, type: 'highpass', gain: 0.03, decay: 0.01 });
      }
      this.nextNote += (0.3 / this.spring) * rand(0.96, 1.04);
    }
  }

  chase() {
    this._giggle(1);
  }

  // 도자기 발이 바닥에 부딪히는 딱딱한 소리, 가끔 관절이 삐걱거린다
  step() {
    const { synth, out } = this;
    const { now } = this.mixer;
    const gain = this.chasing ? 0.8 : 0.45;
    synth.hit(out, now, { freq: rand(2600, 3200), type: 'bandpass', q: 3, gain, decay: 0.035 });
    synth.tone(out, now, { type: 'triangle', f0: rand(1100, 1300), f1: 700, gain: gain * 0.35, decay: 0.05 });
    if (Math.random() < 0.25) synth.tone(out, now + 0.05, { type: 'sawtooth', f0: 180, f1: 140, gain: 0.08, attack: 0.03, decay: 0.25 });
  }

  // 태엽 장난감 같은 킥킥거림: 모음 두 개로 거른 짧은 소리들
  _giggle(loud) {
    const { synth } = this;
    const mouth = synth.gain(0.55 * loud);
    mouth.connect(this.out);
    const vowels = [synth.filter('bandpass', 900, 4), synth.filter('bandpass', 2300, 6)];
    const throat = synth.gain(1);
    for (const vowel of vowels) throat.connect(vowel).connect(mouth);
    const t0 = this.mixer.now + 0.02;
    for (let i = 0, n = randInt(5, 3); i < n; i++) {
      const t = t0 + i * 0.13;
      const pitch = 560 - i * 22 + rand(0, 30);
      synth.voice(throat, t, {
        type: 'sawtooth',
        freq: [[0, pitch * 1.15], [0.08, pitch * 0.8, 'exp']],
        gain: pluck(0.6, 0.01, 0.08),
      });
      synth.hit(vowels[1], t, { freq: 3000, type: 'bandpass', gain: 0.25, decay: 0.06 });
    }
  }
}

// 수면 아래에서 목이 잠긴 듯 주기적으로 끊기는 숨소리.
class BackflowVoice extends Breather {
  constructor(mixer) {
    const breath = (s, lfo) => {
      const throat = s.mix([s.brown, 1, s.filter('bandpass', 192, 2.3)], [s.white,.45,s.filter('bandpass', 561, 6)]);
      return s.swell(throat, .42, [lfo,.33], [s.osc('sine',11.2),.11]);
    };
    super(mixer, breath, { calm: {level:.16, rate:.47}, hunt: {level:.61, rate:1.6}, ease: {level:.22, rate:.36} });
  }
}

export const VOICES = { hound: HoundVoice, doll: DollVoice, molt: MoltVoice, backflow: BackflowVoice };
