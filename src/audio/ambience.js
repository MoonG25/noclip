// 어디서 나는지 알 수 없는 소리들: 멀리서 들리는 기척과, 교실 레벨의 일그러진 종소리
import { pickRandom, rand, randInt } from '../core/math.js';

// 먼 기척. 같은 먹먹한 필터(muffle)를 거쳐 나온다
const DISTANT = [
  // 노크 세 번
  (s, out, t) => {
    for (let i = 0; i < 3; i++) s.tone(out, t + i * 0.32, { f0: 140, f1: 70, gain: 0.5, decay: 0.12 });
  },
  // 쾅 닫히는 문
  (s, out, t) => {
    s.tone(out, t, { f0: 70, f1: 30, gain: 0.8, decay: 0.6 });
    s.hit(out, t, { freq: 500, gain: 0.6, decay: 0.4 });
  },
  // 누군가 뛰어가는 소리
  (s, out, t) => {
    for (let i = 0, n = randInt(6, 6); i < n; i++) s.hit(out, t + i * 0.27, { freq: 420, gain: 0.35, decay: 0.08 });
  },
  // 금속이 끌리는 소리
  (s, out, t) => {
    out.frequency.value = 1400;
    s.tone(out, t, { type: 'sawtooth', f0: 300, f1: 180, gain: 0.25, attack: 0.4, decay: 1.6 });
  },
];

const BELL = [659, 523, 587, 392, 392, 587, 659, 523];

export class Ambience {
  // onBell: 종이 울리기 시작할 때 부른다
  constructor(mixer, onBell) {
    this.mixer = mixer;
    this.onBell = onBell;
    this.distantT = 18;
    this.bellT = 60;
    this.hasBell = false;
  }

  enter({ audio }) {
    this.hasBell = !!audio.bell;
  }

  update(dt, quiet) {
    this.distantT -= dt;
    if (this.distantT <= 0) {
      this.distantT = rand(18, 48);
      if (!quiet) {
        this._distant();
        quiet = true;
      }
    }
    if (!this.hasBell) return;
    this.bellT -= dt;
    if (this.bellT > 0) return;
    this.bellT = rand(70, 130);
    if (quiet) return;
    this._bell();
    this.onBell();
  }

  // 좌우 위치는 무작위
  _distant() {
    const { synth, ctx, master, now } = this.mixer;
    const muffle = synth.filter('lowpass', 700);
    muffle.connect(synth.gain(rand(0.5, 0.9))).connect(new StereoPannerNode(ctx, { pan: rand(-1, 1) })).connect(master);
    pickRandom(DISTANT)(synth, muffle, now);
  }

  _bell() {
    const { synth, master, now } = this.mixer;
    BELL.forEach((f, i) => {
      const t = now + i * 0.55;
      synth.tone(master, t, { type: 'triangle', f0: f * 0.97, f1: f * 0.9, gain: 0.07, attack: 0.01, decay: 0.9 });
      synth.tone(master, t, { f0: f * 2.01, gain: 0.02, decay: 0.5 });
    });
  }
}
