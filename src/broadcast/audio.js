import { distance } from './plan.js';

const names = {
  curtain: '방음막 고리',
  relay: '문 릴레이',
  shoe: '구두 소리',
  click: '헤드셋',
  glove: '장갑 마찰',
  receive: '수신음',
  press: '스위치',
  miss: '장갑이 허공을 가른다',
  warning: '장갑을 당긴다',
  seat: '빈 의자가 끌린다',
  line: '열린 회선 · 숨소리',
  scrape: '마이크 마찰',
};
export class StudioAudio {
  constructor(game) {
    const { mixer: m } = game.audio;
    this.m = m;
    this.game = game;
    this.nodes = [];
    this.voiceReady = fetch(new URL('../../assets/cue-end.wav', import.meta.url))
      .then((r) => {
        if (!r.ok) throw Error('voice ' + r.status);
        return r.arrayBuffer();
      })
      .then((b) => m.ctx.decodeAudioData(b))
      .then((buffer) => {
        this.voice = buffer;
        this.speakIfReady();
      })
      .catch((err) => console.warn('큐맨 음성', err));
    this.bus = m.synth.gain(1);
    this.bus.connect(m.direct);
    this.bed = m.synth.gain(1);
    this.bed.connect(this.bus);
    for (const [x, z, hz, gain] of [
      [10, 50, 4240, 0.014],
      [9, 43, 154, 0.045],
      [16, 43, 118, 0.038],
      [12, 36, 56, 0.054],
      [10, 7, 235, 0.025],
      [42, 6, 87, 0.054],
      [48, 20, 161, 0.04],
      [29, 28, 84, 0.057],
      [54, 38, 44, 0.065],
    ]) {
      const dest = this.at({ x, z }, this.bed);
      const s = m.synth,
        osc = s.osc('sine', hz);
      const noise = m.ctx.createBufferSource();
      noise.buffer = s.noiseBuffer;
      noise.loop = true;
      noise.start();
      s.mix([osc, gain], [noise, 0.053, s.filter('bandpass', hz > 500 ? 3700 : 542, 1.8)]).connect(dest);
      this.nodes.push(osc, noise);
    }
  }
  endLine() {
    this.requested = true;
    this.speakIfReady();
  }
  speakIfReady() {
    if (!this.requested || this.disposed || !this.voice || this.spoken || this.game.mode !== 'cut') return;
    const { ctx, synth: s } = this.m;
    const source = ctx.createBufferSource();
    source.buffer = this.voice;
    source.playbackRate.value = 0.89;
    const headset = s.gain(1.06);
    source
      .connect(s.filter('highpass', 175, 0.68))
      .connect(s.filter('lowpass', 4050, 0.74))
      .connect(headset);
    headset.connect(this.bus);
    this.spoken = source;
    this.headset = headset;
    source.start();
  }
  at(p, bus = this.bus) {
    const m = this.m;
    const pan = new PannerNode(m.ctx, { panningModel: 'equalpower', refDistance: 2, rolloffFactor: 0.83 });
    pan.setPosition(p.x, 1.36, p.z);
    pan.connect(bus);
    return pan;
  }
  sound = (id, p, replay = false) => {
    const { synth: s, now: t } = this.m;
    const pan = this.at(p);
    const dest = s.filter('lowpass', replay ? 1980 : 8500);
    dest.connect(pan);
    const hit = (freq, gain, decay, dt = 0) => s.hit(dest, t + dt, { freq, gain, decay });
    const tone = (f0, f1, gain, decay, dt = 0) => s.tone(dest, t + dt, { f0, f1, gain, decay });
    if (id === 'curtain') {
      hit(680, 0.24, 0.42);
      for (let i = 0; i < 5; i++) hit(3190, 0.09, 0.043, 0.047 * i);
    }
    if (id === 'relay') {
      hit(950, 0.37, 0.08);
      hit(243, 0.62, 0.28, 0.08);
      tone(91, 35, 0.25, 0.3, 0.04);
    }
    if (id === 'step' || id === 'shoe') {
      hit(id === 'shoe' ? 1530 : 610, 0.17, 0.075);
      hit(290, 0.28, 0.16, 0.06);
    }
    if (id === 'press' || id === 'click') {
      hit(3700, 0.21, 0.038);
      tone(id === 'click' ? 1860 : 760, 540, 0.06, 0.04, 0.04);
    }
    if (id === 'glove' || id === 'warning') {
      if (id === 'warning') {
        hit(134, 0.41, 0.31);
        hit(3870, 0.36, 0.08);
      }
      hit(1930, 0.19, 0.26);
      hit(2790, 0.21, 0.17, 0.18);
      tone(340, 514, 0.055, 0.18);
    }
    if (id === 'receive') {
      tone(968, 968, 0.09, 0.15);
      tone(968, 968, 0.07, 0.19, 0.22);
    }
    if (id === 'miss') {
      hit(790, 0.29, 0.31);
      hit(410, 0.31, 0.16, 0.17);
    }
    if (id === 'seat') {
      tone(137, 69, 0.081, 0.98);
      hit(690, 0.15, 0.55);
      hit(410, 0.2, 0.26, 0.48);
      hit(206, 0.39, 0.1, 0.88);
    }
    if (id === 'line') {
      const breath = s.gain(0);
      breath.connect(dest);
      breath.gain.linearRampToValueAtTime(0.13, t + 0.47);
      breath.gain.exponentialRampToValueAtTime(0.0001, t + 1.49);
      const n = this.m.ctx.createBufferSource();
      n.buffer = s.noiseBuffer;
      n.loop = true;
      n.connect(s.filter('bandpass', 940, 1.8)).connect(breath);
      n.start(t);
      n.stop(t + 1.55);
      hit(1950, 0.09, 0.09, 1.34);
    }
    if (id === 'scrape') {
      hit(2680, 0.19, 0.66);
      tone(263, 139, 0.041, 0.52);
      hit(1200, 0.17, 0.48, 0.26);
    }
    if (id === 'cut') {
      hit(3830, 0.35, 0.24);
      hit(961, 0.24, 0.078, 0.25);
    }
    if (
      (!this.game.entity?.contact || id === 'warning') &&
      names[id] &&
      this.game.settings.captions &&
      distance(p, this.game.player.pos) < 12
    )
      this.game.level.caption((replay ? '송출 · ' : '') + names[id], id === 'warning' && !replay ? null : p);
  };
  pulse(strength, tick) {
    if (strength < 0.14 || tick < (this.nextPulse || 0)) return;
    this.nextPulse = tick + Math.round(49 - strength * 24);
    const { synth: s, now: t } = this.m;
    for (const d of [0, 0.133])
      s.tone(this.bed, t + d, {
        f0: d ? 80 : 100,
        f1: 38,
        gain: strength * (d ? 0.086 : 0.138),
        decay: 0.17,
      });
  }
  mute() {
    this.bed.gain.setTargetAtTime(0, this.m.now, 0.025);
  }
  dispose() {
    this.disposed = true;
    this.spoken?.stop();
    this.headset?.disconnect();
    this.nodes.forEach((n) => n.stop());
    this.bus.disconnect();
  }
}
