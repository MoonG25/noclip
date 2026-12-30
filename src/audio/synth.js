// WebAudio 합성 도구. 모든 소리는 여기서 만든다 (오디오 파일 없음).
// 시간에 따라 변하는 값은 [시각, 값, 곡선] 점들의 목록으로 적는다. 곡선은 생략하면 직선, 'exp' 는 지수, 'hold' 는 계단이다.
const SILENT = 0.0001;
const NOISE_SEC = 2;

export class Synth {
  constructor(ctx) {
    this.ctx = ctx;
    this.noiseBuffer = noiseBuffer(ctx, NOISE_SEC);
    // 끊임없이 흐르는 잡음. 여러 소리가 각자 걸러서 같이 쓴다
    this.white = loop(ctx, this.noiseBuffer);
    this.brown = loop(ctx, noiseBuffer(ctx, 4, true));
    this.curves = new Map();
  }

  // ---------- 부품 ----------
  gain(value) {
    const g = this.ctx.createGain();
    g.gain.value = value;
    return g;
  }

  filter(type, frequency, Q = 1) {
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    f.Q.value = Q;
    return f;
  }

  // 멈추지 않는 발진기
  osc(type, frequency) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.value = frequency;
    o.start();
    return o;
  }

  // 이어지는 소리를 겹친다: [소스, 세기, 필터?]
  mix(...layers) {
    const out = this.gain(1);
    for (const [source, level, filter] of layers) {
      (filter ? source.connect(filter) : source).connect(this.gain(level)).connect(out);
    }
    return out;
  }

  // 느린 발진기로 세기를 출렁이게 한다: [발진기, 깊이]
  swell(source, base, ...lfos) {
    const out = this.gain(base);
    for (const [lfo, depth] of lfos) lfo.connect(this.gain(depth)).connect(out.gain);
    return source.connect(out);
  }

  distortion(amount) {
    const shaper = this.ctx.createWaveShaper();
    if (!this.curves.has(amount)) this.curves.set(amount, distortionCurve(amount));
    shaper.curve = this.curves.get(amount);
    return shaper;
  }

  // ---------- 한 번 나고 사라지는 소리 ----------
  // 정해진 모양으로 부풀었다 사라지는 볼륨
  envelope(dest, t, points) {
    const g = this.ctx.createGain();
    automate(g.gain, t, points);
    g.connect(dest);
    return g;
  }

  // 음 하나. 볼륨의 마지막 점에서 끝난다. detune: 음높이를 흔드는 노드
  voice(dest, t, { type = 'sine', freq, gain, filter, detune }) {
    const o = this.ctx.createOscillator();
    o.type = type;
    automate(o.frequency, t, freq);
    detune?.connect(o.detune);
    o.start(t);
    this._shape(o, dest, t, gain, filter);
    return o;
  }

  // 잡음 하나
  noise(dest, t, { gain, filter }) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuffer;
    s.loop = true;
    s.start(t, Math.random() * NOISE_SEC);
    this._shape(s, dest, t, gain, filter);
  }

  _shape(source, dest, t, gain, filter) {
    let head = source;
    if (filter) {
      const node = this.filter(filter.type, 0, filter.q);
      automate(node.frequency, t, filter.freq);
      head = source.connect(node);
    }
    head.connect(this.envelope(dest, t, gain));
    source.stop(t + endOf(gain) + 0.05);
  }

  // 짧게 부딪히는 소리
  hit(dest, t, { freq = 800, type = 'lowpass', q = 1, gain = 0.3, decay = 0.1 }) {
    this.noise(dest, t, { gain: pluck(gain, 0.005, decay), filter: { type, freq, q } });
  }

  // f0 에서 f1 로 미끄러지며 사라지는 음
  tone(dest, t, { type, f0 = 440, f1, gain = 0.2, attack = 0.005, decay = 0.2 }) {
    const freq = f1 ? [[0, f0], [attack + decay, f1, 'exp']] : f0;
    this.voice(dest, t, { type, freq, gain: pluck(gain, attack, decay) });
  }

  // 쇠·종처럼 배음이 섞여 울리는 소리. partials: [음높이 배수, 세기 배수]
  ring(dest, t, partials, { f0, gain, ...shape }) {
    for (const [mul, amp] of partials) this.tone(dest, t, { ...shape, f0: f0 * mul, gain: gain * amp });
  }

  // 여러 톱니파를 한꺼번에 일그러뜨린 비명. glide 는 음높이 배수의 변화다
  scream(dest, t, { pitches, glide, gain, drive, filter }) {
    const shaper = this.distortion(drive);
    (filter ? shaper.connect(filter) : shaper).connect(this.envelope(dest, t, gain));
    for (const pitch of pitches) {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      automate(o.frequency, t, glide.map(([at, k, curve]) => [at, pitch * k, curve]));
      o.connect(shaper);
      o.start(t);
      o.stop(t + endOf(gain) + 0.05);
    }
  }
}

// 빠르게 솟았다가 지수적으로 사라지는 볼륨
export const pluck = (peak, attack, decay) => [[0, 0], [attack, peak], [attack + decay, SILENT, 'exp']];

const endOf = (points) => points[points.length - 1][0];

function automate(param, t, points) {
  if (typeof points === 'number') {
    param.value = points;
    return;
  }
  points.forEach(([at, value, curve], i) => {
    if (i === 0 || curve === 'hold') param.setValueAtTime(value, t + at);
    else if (curve === 'exp') param.exponentialRampToValueAtTime(value, t + at);
    else param.linearRampToValueAtTime(value, t + at);
  });
}

function loop(ctx, buffer) {
  const s = ctx.createBufferSource();
  s.buffer = buffer;
  s.loop = true;
  s.start();
  return s;
}

function noiseBuffer(ctx, sec, brown = false) {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * sec), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = brown ? last * 3.5 : white;
  }
  return buffer;
}

function distortionCurve(amount) {
  return Float32Array.from({ length: 1024 }, (_, i) => {
    const x = (i / 1024) * 2 - 1;
    return ((1 + amount) * x) / (1 + amount * Math.abs(x));
  });
}
