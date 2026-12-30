// 늘 깔려 있는 소리: 형광등 웅웅거림, 낮은 드론, 테이프 잡음, 그리고 내 몸의 소리(숨, 심장)
export class Beds {
  constructor(mixer) {
    this.mixer = mixer;
    const s = mixer.synth;
    this.hum = mixer.channel(fluorescent(s, { cutoff: 900, saw: 0.25, sine: 0.5, buzz: 0.35, pitch: 3800, q: 6 }));
    this.drone = mixer.channel(
      s.mix([s.brown, 1, s.filter('lowpass', 160)], [s.osc('sine', 36.7), 0.18], [s.osc('sine', 37.3), 0.18]),
    );
    // 테이프 잡음은 글리치 때 커지고, 아주 약한 히스는 늘 깔려 있다
    const tape = s.white.connect(s.filter('highpass', 1200));
    this.static = mixer.channel(tape);
    tape.connect(s.gain(0.012)).connect(mixer.master);
    // 숨 가쁨
    const air = s.white.connect(s.filter('bandpass', 900, 1.2));
    this.breath = mixer.channel(s.swell(air, 0.5, [s.osc('sine', 1.6), 0.5]));
    this.humBase = 0;
    this.heartT = 0;
  }

  enter({ audio }) {
    this.humBase = 0.02 * audio.hum;
    this.drone.fade(0.09 * audio.drone, 1.5);
  }

  // level: 카메라 자리의 밝기
  setHum(level) {
    this.hum.fade(this.humBase * level, 0.03);
  }
  setStatic(level, tc) {
    this.static.fade(level * 0.35, tc);
  }
  setBreath(level, duration = 1) {
    this.breath.fade(level * 0.08, level ? 0.4 : 0.4 * duration);
  }

  // 그것이 가까울수록 빠르고 세게 뛴다
  heartbeat(dt, proximity) {
    if (proximity < 0.12) return;
    this.heartT -= dt;
    if (this.heartT > 0) return;
    this.heartT = 1.05 - proximity * 0.65;
    const { synth, master, now } = this.mixer;
    const gain = 0.25 + proximity * 0.55;
    synth.tone(master, now, { f0: 62, f1: 40, gain, decay: 0.12 });
    synth.tone(master, now + 0.17, { f0: 55, f1: 36, gain: gain * 0.7, decay: 0.14 });
  }
}

// 형광등 안정기: 120Hz 톱니 + 60Hz 사인 + 고음 지글거림.
// detune 을 주면 등마다 음이 아주 조금씩 달라 맥놀이가 생긴다
export function fluorescent(s, { cutoff, saw, sine, buzz, pitch, q, detune = () => 1 }) {
  return s
    .mix(
      [s.osc('sawtooth', 120 * detune(0.006)), saw],
      [s.osc('sine', 60 * detune(0.004)), sine],
      [s.white, buzz, s.filter('bandpass', pitch, q)],
    )
    .connect(s.filter('lowpass', cutoff));
}
