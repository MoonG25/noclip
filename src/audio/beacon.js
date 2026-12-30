// 풀룸 탈출로에서 흘러나오는 음악: 꿈속 같은 엘리베이터 음악 (자작). Fmaj7 → Em7 → Dm7 → Cmaj7
// 멀수록, 벽에 가릴수록 먹먹하고 가까이 가면 또렷해진다. 플레이어는 이 소리를 따라 출구를 찾는다.
import { pluck } from './synth.js';

const CHORDS = [
  [174.61, 220.0, 261.63, 329.63],
  [164.81, 196.0, 246.94, 293.66],
  [146.83, 174.61, 220.0, 261.63],
  [130.81, 164.81, 196.0, 246.94],
];
const MELODY = [659.25, 587.33, 523.25, 493.88, 523.25, 440.0, 392.0, 493.88];
const BEAT = 60 / 66;
const LOUD = 0.42;
const CHECK = 0.2; // 벽에 가렸는지 살피는 간격 (초)

export class Beacon {
  constructor(mixer) {
    this.mixer = mixer;
    const s = (this.synth = mixer.synth);
    this.band = s.gain(LOUD);
    this.muffle = s.filter('lowpass', 900, 0.4);
    this.channel = mixer.emitter(this.band.connect(this.muffle), { ref: 3, rolloff: 1, send: 0.7 });
    // 테이프가 늘어난 듯 음이 살짝 흔들린다
    this.wow = s.osc('sine', 0.55).connect(s.gain(9));
    this.beat = 0;
    this.nextBeat = 0;
  }

  enter(level) {
    const { now } = this.mixer;
    this.level = level;
    this.leaving = false;
    this.checkT = 0;
    this.nextBeat = now + 1;
    this.band.gain.setValueAtTime(LOUD, now);
    this.muffle.frequency.cancelScheduledValues(now);
    this.muffle.frequency.setValueAtTime(900, now);
    this.channel.fade(1, 0.8);
  }

  leave() {
    this.channel.fade(0, 0.3);
  }

  update(dt, eye) {
    const { grid, exit } = this.level;
    const x = eye.x + grid.deltaX(exit.soundX - eye.x);
    const z = eye.z + grid.deltaZ(exit.soundZ - eye.z);
    this.channel.place(x, 1.4 + this.level.groundAt(exit.x, exit.z), z);
    this.checkT -= dt;
    if (this.checkT <= 0 && !this.leaving) {
      this.checkT = CHECK;
      const near = Math.max(0, 1 - Math.hypot(x - eye.x, z - eye.z) / 30);
      const clarity = grid.lineOfSight(eye.x, eye.z, x, z) ? 700 + 4300 * near * near : 260 + 260 * near;
      this.muffle.frequency.setTargetAtTime(clarity, this.mixer.now, 0.35);
    }
    this._play();
  }

  // 0.3초 앞까지 미리 예약한다. 박마다 화음을 한 음씩 짚고, 첫 박에는 화음 전체를 깔고 선율을 얹는다
  _play() {
    const { now } = this.mixer;
    if (this.nextBeat < now) this.nextBeat = now + 0.05;
    for (; this.nextBeat < now + 0.3; this.nextBeat += BEAT, this.beat++) {
      const bar = Math.floor(this.beat / 4);
      const step = this.beat % 4;
      const chord = CHORDS[bar % CHORDS.length];
      this._note(chord[step] * 2, 0.2, 1.6);
      if (step) continue;
      for (const f of chord) this._note(f, 0.09, BEAT * 4);
      this._note(MELODY[bar % MELODY.length], 0.16, BEAT * 3);
    }
  }

  // 전자 피아노 비슷한 음 하나: 사인 + 금방 사라지는 배음
  _note(freq, gain, length) {
    const t = this.nextBeat;
    const key = this.synth.envelope(this.band, t, pluck(gain, 0.015, length - 0.015));
    for (const [mul, amp, decay] of [
      [1, 1, length],
      [2, 0.35, 0.4],
      [3.01, 0.12, 0.2],
    ]) {
      this.synth.voice(key, t, { freq: freq * mul, gain: [[0, amp], [decay, 0.0001, 'exp']], detune: this.wow });
    }
  }

  // 빛 속으로 걸어 들어갈 때: 음악이 물 밖으로 나온 듯 또렷해지고 하얗게 번진다
  enterLight() {
    const { now, sfx } = this.mixer;
    this.leaving = true;
    this.muffle.frequency.cancelScheduledValues(now);
    this.muffle.frequency.setTargetAtTime(9000, now, 0.4);
    this.band.gain.setTargetAtTime(0.7, now, 0.6);
    this.channel.fade(0, 0.5, 2.2);
    // 위로 번지는 반짝임
    const shimmer = this.synth.envelope(sfx, now, [[0, 0], [1.6, 0.12], [3.2, 0]]);
    for (const f of [523.25, 659.25, 783.99, 1046.5]) {
      this.synth.voice(shimmer, now, { type: 'triangle', freq: [[0, f], [3.2, f * 2, 'exp']], gain: [[0, 1], [3.2, 1]] });
    }
  }
}
