// 모든 소리는 WebAudio로 합성한다. 오디오 파일 없음.
import * as THREE from 'three';
import { Soundscape } from './soundscape.js';
import { playCue, connectOutput, updateListening } from './horror/sensory/cues.js';

function noiseBuffer(ctx, sec, brown = false) {
  const len = Math.floor(ctx.sampleRate * sec);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.5;
    } else d[i] = w;
  }
  return buf;
}

function distortion(ctx, amount) {
  const ws = ctx.createWaveShaper();
  const n = 1024;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / n) * 2 - 1;
    curve[i] = ((1 + amount) * x) / (1 + amount * Math.abs(x));
  }
  ws.curve = curve;
  return ws;
}

// 오르골 선율 (자작, 단조 왈츠). 숫자는 A5 기준 반음, null은 쉼표
const MELODY = [12, 7, 3, 12, 7, 3, 10, 7, 2, 10, 7, 2, 8, 5, 0, 7, 3, -1, 0, null, null, null, null, null];

export class AudioEngine {
  constructor(camera) {
    this.listener = new THREE.AudioListener();
    camera.add(this.listener);
    const ctx = (this.ctx = this.listener.context);
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -12;
    this.master = ctx.createGain();
    this.master.gain.value = 0.9;
    // 공간 울림. 레벨마다 양이 다르다 (풀룸이 가장 크게 울린다)
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 0;
    this.sfx = ctx.createGain();
    connectOutput(this);
    this.sfx.connect(this.comp);
    this.sfx.connect(this.reverbSend);
    this.white = noiseBuffer(ctx, 2);
    this.brown = noiseBuffer(ctx, 4, true);
    this.heartT = 0;
    this.distantT = 18;
    this.bellT = 60;
    this.mic = null;
    this.micRequest = 0;
    this.tension = this.duck = this.depth = 0;
    this.anchor = new THREE.Vector3();
    this._initBeds();
    this.scape = new Soundscape(this);
  }

  resume() {
    if (this.ctx.state !== 'running') this.ctx.resume();
  }

  setLevel(level) {
    this.scape.setLevel(level);
    this.skid = false;
    this.sampleT = this.depth = 0;
    this.setTension(0, 0);
    this.setBreath(0);
    this.quietUntil = 0;
    this.alertUntil = 0;
    this.distantT = 24 + Math.random() * 22;
    this.bellT = 46 + Math.random() * 25;
  }

  update(dt, ctx) {
    this.depth = THREE.MathUtils.clamp(-ctx.player.groundY, 0, 1);
    updateListening(this, dt, ctx);
    this.scape.update(dt, ctx);
  }

  configure({ sfx = 1, volume = 0.8, compress = 0, reduceFlash = 0 }) {
    this.setVolume(volume);
    this.compressed = !!compress;
    this.reduceFlash = !!reduceFlash;
    const t = this.ctx.currentTime;
    for (const fx of [this.dry, this.sfx, this.shotSend]) fx.gain.setTargetAtTime(sfx, t, 0.02);
    this.comp.threshold.setTargetAtTime(compress ? -23 : -12, t, 0.04);
    this.comp.ratio.setTargetAtTime(compress ? 16 : 9, t, 0.04);
  }

  cue(name, x, z, amount = 1) {
    this.quietUntil = this.ctx.currentTime + 4;
    playCue(this, name, x, z, amount);
  }

  get canPlayAmbient() {
    return this.ctx.currentTime >= this.quietUntil && this.duck < 0.1 &&
      this.tension < 0.61 && !this.entityChasing;
  }

  setTension(value, duck = 0) {
    this.tension = THREE.MathUtils.clamp(value, 0, 1);
    this.duck = THREE.MathUtils.clamp(duck, 0, 1);
    // 발소리, 엔티티, 풀룸의 출구 음악은 이 버스를 지나지 않는다.
    const target = (1 - 0.35 * this.tension) * (1 - 0.95 * this.duck);
    this.bed.gain.setTargetAtTime(target, this.ctx.currentTime, this.duck ? 0.08 : 0.52);
  }

  stopScape() {
    this.scape.stop();
  }

  enterLight() {
    this.scape.enterLight();
  }

  setVolume(v) {
    const t = this.ctx.currentTime;
    if (v <= 0) this.master.gain.setValueAtTime(0, t);
    else this.master.gain.setTargetAtTime(Math.min(0.9, 0.9 * v), t, 0.05);
  }

  _loop(buf) {
    const s = this.ctx.createBufferSource();
    s.buffer = buf;
    s.loop = true;
    s.start();
    return s;
  }

  _osc(type, freq) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    o.start();
    return o;
  }

  _initBeds() {
    const ctx = this.ctx;
    // 형광등 웅웅거림 (120Hz 계열)
    this.hum = ctx.createGain();
    this.hum.gain.value = 0;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    const saw = this._osc('sawtooth', 120);
    const sg = ctx.createGain();
    sg.gain.value = 0.25;
    saw.connect(sg).connect(lp);
    const sine = this._osc('sine', 60);
    const sn = ctx.createGain();
    sn.gain.value = 0.5;
    sine.connect(sn).connect(lp);
    const buzz = this._loop(this.white);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 3800;
    bp.Q.value = 6;
    const bg = ctx.createGain();
    bg.gain.value = 0.35;
    buzz.connect(bp).connect(bg).connect(lp);
    lp.connect(this.hum).connect(this.bed);

    // 낮은 드론
    this.drone = ctx.createGain();
    this.drone.gain.value = 0;
    const br = this._loop(this.brown);
    const dl = ctx.createBiquadFilter();
    dl.type = 'lowpass';
    dl.frequency.value = 160;
    br.connect(dl).connect(this.drone);
    for (const f of [36.7, 37.3]) {
      const o = this._osc('sine', f);
      const g = ctx.createGain();
      g.gain.value = 0.18;
      o.connect(g).connect(this.drone);
    }
    this.drone.connect(this.bed);

    // 테이프 잡음 (글리치 때 커진다)
    this.static = ctx.createGain();
    this.static.gain.value = 0;
    const st = this._loop(this.white);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1200;
    st.connect(hp).connect(this.static).connect(this.dry);
    // 상시 깔리는 아주 약한 테이프 히스
    const hiss = ctx.createGain();
    hiss.gain.value = 0.012;
    hp.connect(hiss).connect(this.bed);
    const capstan = ctx.createGain();
    capstan.gain.value = 0.003;
    this._osc('triangle', 92.7).connect(capstan).connect(this.bed);

    // 숨 가쁨
    this.breath = ctx.createGain();
    this.breath.gain.value = 0;
    const bn = this._loop(this.white);
    const bf = ctx.createBiquadFilter();
    bf.type = 'bandpass';
    bf.frequency.value = 900;
    bf.Q.value = 1.2;
    const lfo = this._osc('sine', 1.6);
    const lg = ctx.createGain();
    lg.gain.value = 0.5;
    const bmod = ctx.createGain();
    bmod.gain.value = 0.5;
    lfo.connect(lg).connect(bmod.gain);
    bn.connect(bf).connect(bmod).connect(this.breath).connect(this.dry);
  }

  setTheme(theme) {
    this.theme = theme;
    this.humBase = 0.02 * theme.audio.hum;
    const t = this.ctx.currentTime;
    this.drone.gain.setTargetAtTime(0.09 * theme.audio.drone, t, 1.5);
    this.reverbSend.gain.setTargetAtTime(theme.audio.reverb ?? 0.12, t, 0.5);
  }

  // 지수적으로 사라지는 잡음 = 간단한 방 울림
  _impulse(sec) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * sec);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    return buf;
  }

  // 엔티티 3D 사운드. 버스 하나를 현재 레벨의 엔티티에 붙이고, 종류별 소리를 흘려보낸다
  attachEntity(obj) {
    if (!this.entityAudio) {
      const ctx = this.ctx;
      const pa = new THREE.PositionalAudio(this.listener);
      pa.setRefDistance(2.5);
      pa.setRolloffFactor(1.3);
      pa.setDistanceModel('inverse');
      this.entityBus = ctx.createGain();
      this.occlusion = ctx.createBiquadFilter();
      this.occlusion.type = 'lowpass';
      this.occlusion.frequency.value = 12000;
      this.entityBus.connect(this.occlusion);
      pa.setNodeSource(this.occlusion);
      // THREE.PositionalAudio defaults to a direct path around the volume
      // control and limiter. Give the creature the same master as the player.
      pa.gain.disconnect();
      pa.gain.connect(this.dry);
      this.entityAudio = pa;

      // 인형: 오르골
      this.musicBox = ctx.createGain();
      this.musicBox.gain.value = 0;
      this.musicBox.connect(this.entityBus);
      this.mb = { on: false, next: 0, i: 0, wind: 1 };
      this.giggleT = 30;

      // 하운드: 젖은 쇳소리 섞인 숨
      const mod = ctx.createGain();
      mod.gain.value = 0.5;
      this.houndLfo = this._osc('sine', 0.6);
      const lg = ctx.createGain();
      lg.gain.value = 0.5;
      this.houndLfo.connect(lg).connect(mod.gain);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 700;
      bp.Q.value = 1.2;
      this._loop(this.white).connect(bp).connect(mod);
      const glp = ctx.createBiquadFilter();
      glp.type = 'lowpass';
      glp.frequency.value = 220;
      this._loop(this.brown).connect(glp).connect(mod);
      this.houndBreath = ctx.createGain();
      this.houndBreath.gain.value = 0;
      mod.connect(this.houndBreath).connect(this.entityBus);

      // 허물: 꽉 다문 이 사이로 새는 느린 숨 + 귀가 울리는 듯한 가는 고음
      const sm = ctx.createGain();
      sm.gain.value = 0.5;
      this.moltLfo = this._osc('sine', 0.32);
      const sl = ctx.createGain();
      sl.gain.value = 0.5;
      this.moltLfo.connect(sl).connect(sm.gain);
      const teeth = ctx.createBiquadFilter();
      teeth.type = 'bandpass';
      teeth.frequency.value = 2300;
      teeth.Q.value = 2.5;
      this._loop(this.white).connect(teeth).connect(sm);
      const ring = this._osc('sine', 3150);
      const vib = this._osc('sine', 5.5);
      const vg = ctx.createGain();
      vg.gain.value = 14;
      vib.connect(vg).connect(ring.frequency);
      const rg = ctx.createGain();
      rg.gain.value = 0.05;
      ring.connect(rg);
      this.moltVoice = ctx.createGain();
      this.moltVoice.gain.value = 0;
      sm.connect(this.moltVoice);
      rg.connect(this.moltVoice);
      this.moltVoice.connect(this.entityBus);
    }
    obj.add(this.entityAudio);
  }

  setEntityKind(kind) {
    this.kind = kind;
    if (!this.entityAudio) return;
    const t = this.ctx.currentTime;
    this.mbWanted = false;
    this.entityActive = this.entityChasing = false;
    this.entityBus.gain.setValueAtTime(0, t);
    this.occlusion.frequency.setValueAtTime(12000, t);
    this.mb.wind = 1;
    this.mb.on = false;
    this.musicBox.gain.cancelScheduledValues(t);
    this.musicBox.gain.setValueAtTime(0, t);
    this.houndBreath.gain.setValueAtTime(0, t);
    this.moltVoice.gain.setValueAtTime(0, t);
  }

  // 인형: 배회·수색 중에는 오르골이 흐르고, 추격이 시작되면 뚝 끊긴다
  // 하운드: 늘 숨소리가 나고, 사냥할 때는 거칠고 빨라진다
  setEntityMood(active, chasing) {
    this.entityActive = active;
    this.entityChasing = chasing;
    this.mbWanted = this.kind === 'doll' && active && !chasing;
    if (!this.houndBreath) return;
    const t = this.ctx.currentTime;
    const hound = this.kind === 'hound' && active;
    this.entityBus.gain.setTargetAtTime(active ? 1 : 0, t, active ? 0.018 : 0.083);
    this.houndBreath.gain.setTargetAtTime(hound ? (chasing ? 0.9 : 0.45) : 0, t, 0.3);
    this.houndLfo.frequency.setTargetAtTime(chasing ? 2.4 : 0.6, t, 0.4);
    const molt = this.kind === 'molt' && active;
    this.moltVoice.gain.setTargetAtTime(molt ? (chasing ? 0.75 : 0.35) : 0, t, 0.4);
    this.moltLfo.frequency.setTargetAtTime(chasing ? 1.4 : 0.32, t, 0.5);
  }

  // 추격 시작 신호: 인형은 킥킥거리고, 하운드는 비명을 지른다
  entityAlert() {
    if (this.kind === 'hound') this._houndScreech();
    else if (this.kind === 'molt') this._moltLaugh(1);
    else this.giggle(1);
  }

  // 허물이 불빛 가장자리에서 노려볼 때: 숨죽인 웃음
  entityLurk() {
    if (this.entityBus) this._moltLaugh(0.45);
  }

  // 등이 들어와 달아날 때: 이 사이로 길게 내뿜는 쉿 소리
  entityFlee() {
    if (!this.entityBus) return;
    const t = this.ctx.currentTime;
    this._noiseHit(this.entityBus, t, { freq: 3200, type: 'highpass', gain: 0.7, decay: 0.9 });
    this._noiseHit(this.entityBus, t, { freq: 1400, type: 'bandpass', q: 2, gain: 0.35, decay: 0.6 });
    this._tone(this.entityBus, t, { type: 'sawtooth', f0: 2400, f1: 700, gain: 0.05, attack: 0.02, decay: 0.8 });
  }

  // 목으로 웃지 않고 숨으로 웃는다: 헉, 헉, 헉 하는 날숨 + 이 부딪치는 소리
  _moltLaugh(loud) {
    const ctx = this.ctx;
    const t0 = ctx.currentTime + 0.02;
    const out = ctx.createGain();
    out.gain.value = loud;
    out.connect(this.entityBus);
    const n = 5 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      const t = t0 + i * (0.12 + Math.random() * 0.03);
      const k = 1 - i / (n + 2);
      this._noiseHit(out, t, { freq: 1100 + Math.random() * 300, type: 'bandpass', q: 3, gain: 0.5 * k, decay: 0.08 });
      this._noiseHit(out, t, { freq: 2700, type: 'bandpass', q: 5, gain: 0.25 * k, decay: 0.05 });
      // 아주 낮게 섞이는 목소리
      this._tone(out, t, { type: 'sawtooth', f0: 150 - i * 4, f1: 120, gain: 0.03 * k, attack: 0.01, decay: 0.08 });
    }
    const tc = t0 + n * 0.13 + 0.1;
    for (let i = 0; i < 12; i++) {
      this._noiseHit(out, tc + i * (0.025 + Math.random() * 0.02), { freq: 4200 + Math.random() * 800, type: 'bandpass', q: 9, gain: 0.3, decay: 0.008 });
    }
  }

  // 하운드가 귀를 기울일 때 내는 딸깍거리는 소리
  entityListen() {
    if (!this.entityBus) return;
    if (this.kind !== 'hound') return;
    const t0 = this.ctx.currentTime;
    const n = 4 + Math.floor(Math.random() * 5);
    let t = t0;
    for (let i = 0; i < n; i++) {
      this._noiseHit(this.entityBus, t, { freq: 2600 + Math.random() * 1200, type: 'bandpass', q: 8, gain: 0.7, decay: 0.012 });
      t += 0.05 + Math.random() * 0.07;
    }
  }

  _houndScreech() {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const g = ctx.createGain();
    this._env(g, t, 0.5, 0.03, 1.0);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1700;
    bp.Q.value = 1.5;
    const d = distortion(ctx, 30);
    d.connect(bp).connect(g).connect(this.entityBus);
    for (const m of [1, 1.47, 0.52]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(700 * m, t);
      o.frequency.exponentialRampToValueAtTime(1400 * m, t + 0.25);
      o.frequency.exponentialRampToValueAtTime(520 * m, t + 1.0);
      o.connect(d);
      o.start(t);
      o.stop(t + 1.1);
    }
    this._noiseHit(this.entityBus, t, { freq: 2500, type: 'bandpass', q: 0.8, gain: 0.4, decay: 0.8 });
  }

  _musicBox() {
    if (!this.musicBox) return;
    const t = this.ctx.currentTime;
    const mb = this.mb;
    if (!this.mbWanted) {
      if (mb.on) {
        mb.on = false;
        this.musicBox.gain.cancelScheduledValues(t);
        this.musicBox.gain.setValueAtTime(0, t);
      }
      return;
    }
    if (!mb.on) {
      mb.on = true;
      mb.next = t + 0.05;
      mb.i = 0;
      this.musicBox.gain.cancelScheduledValues(t);
      this.musicBox.gain.setValueAtTime(1, t);
    }
    if (mb.next < t) mb.next = t;
    while (mb.next < t + 0.25) {
      const n = MELODY[mb.i % MELODY.length];
      // 한 바퀴 돌 때마다 태엽이 풀려 느려지고 낮아진다. 다 풀리면 다시 감긴다
      if (mb.i > 0 && mb.i % MELODY.length === 0) mb.wind = mb.wind > 0.72 ? mb.wind - 0.07 : 1;
      if (n !== null) {
        const f = 880 * Math.pow(2, n / 12) * (0.94 + mb.wind * 0.06) * (1 + (Math.random() - 0.5) * 0.012);
        this._mbNote(mb.next, f);
      }
      mb.next += (0.3 / mb.wind) * (1 + (Math.random() - 0.5) * 0.08);
      mb.i++;
    }
  }

  _mbNote(t, f) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    this._env(g, t, 0.22, 0.003, 1.6);
    g.connect(this.musicBox);
    for (const [mul, amp] of [
      [1, 1],
      [2, 0.1],
      [4.02, 0.25],
    ]) {
      const o = ctx.createOscillator();
      o.frequency.value = f * mul;
      const og = ctx.createGain();
      og.gain.value = amp;
      o.connect(og).connect(g);
      o.start(t);
      o.stop(t + 1.7);
    }
    this._noiseHit(this.musicBox, t, { freq: 6000, type: 'highpass', gain: 0.03, decay: 0.01 });
  }

  // 태엽 장난감 같은 킥킥거림
  giggle(loud = 1) {
    if (!this.entityBus) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + 0.02;
    const out = ctx.createGain();
    out.gain.value = 0.55 * loud;
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.value = 900;
    f1.Q.value = 4;
    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.value = 2300;
    f2.Q.value = 6;
    f1.connect(out);
    f2.connect(out);
    out.connect(this.entityBus);
    const n = 5 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const t = t0 + i * 0.13;
      const p = 560 - i * 22 + Math.random() * 30;
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(p * 1.15, t);
      o.frequency.exponentialRampToValueAtTime(p * 0.8, t + 0.08);
      const g = ctx.createGain();
      this._env(g, t, 0.6, 0.01, 0.08);
      o.connect(g);
      g.connect(f1);
      g.connect(f2);
      o.start(t);
      o.stop(t + 0.12);
      this._noiseHit(f2, t, { freq: 3000, type: 'bandpass', gain: 0.25, decay: 0.06 });
    }
  }

  _env(node, t, peak, attack, decay) {
    node.gain.setValueAtTime(0, t);
    node.gain.linearRampToValueAtTime(peak, t + attack);
    node.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  _noiseHit(dest, t, { freq = 800, type = 'lowpass', q = 1, gain = 0.3, decay = 0.1, rate = 1 }) {
    const ctx = this.ctx;
    const s = ctx.createBufferSource();
    s.buffer = this.white;
    s.playbackRate.value = rate;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    this._env(g, t, gain, 0.005, decay);
    s.connect(f).connect(g).connect(dest);
    s.start(t, Math.random() * 1.5);
    s.stop(t + decay + 0.1);
  }

  _tone(dest, t, { type = 'sine', f0 = 440, f1 = null, gain = 0.2, attack = 0.005, decay = 0.2 }) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + attack + decay);
    const g = this.ctx.createGain();
    this._env(g, t, gain, attack, decay);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + attack + decay + 0.05);
  }

  footstep(surface, loud, out = this.sfx) {
    const t = this.ctx.currentTime;
    const v = 0.08 + loud * 0.22;
    if (out === this.sfx) this._noiseHit(out, t + 0.11, { freq: 3200, type: 'bandpass', q: 0.6, gain: v * 0.12, decay: 0.14 });
    if (surface === 'vinyl') {
      // 장판: 발바닥이 쩍 달라붙었다 떨어지는 소리
      this._noiseHit(out, t, { freq: 900 + Math.random() * 200, type: 'bandpass', q: 1.1, gain: v * 0.9, decay: 0.05 });
      this._noiseHit(out, t + 0.04, { freq: 2400 + Math.random() * 400, type: 'bandpass', q: 3, gain: v * 0.3, decay: 0.025 });
      this._tone(out, t, { f0: 110 + Math.random() * 20, f1: 60, gain: v * 0.35, decay: 0.06 });
    } else if (surface === 'water') {
      // 첨벙: 물을 가르는 쉭 소리 + 물방울 튀는 소리
      this._noiseHit(out, t, { freq: 990 - this.depth * 370 + Math.random() * 220, type: 'bandpass', q: 0.7, gain: v * 1.3, decay: 0.14 + this.depth * 0.14 + loud * 0.15 });
      this._noiseHit(out, t + 0.05, { freq: 2600, type: 'bandpass', q: 1.2, gain: v * 0.5, decay: 0.12 });
      this._tone(out, t + 0.03, { f0: 380 + Math.random() * 200, f1: 900, gain: v * 0.25, decay: 0.06 });
    } else if (surface === 'metal') {
      // 철판: 둔탁하게 쿵 하고, 판이 잠깐 떨며 운다. 뛰면 설비실 전체가 울린다
      const f = 210 + Math.random() * 40;
      this._tone(out, t, { f0: 95 + Math.random() * 15, f1: 50, gain: v * 0.7, decay: 0.1 });
      this._noiseHit(out, t, { freq: 1500 + Math.random() * 300, type: 'bandpass', q: 1.4, gain: v * 0.8, decay: 0.05 });
      for (const [m, a] of [
        [1, 0.16],
        [2.37, 0.09],
        [4.11, 0.05],
      ]) {
        this._tone(out, t, { type: 'triangle', f0: f * m, gain: v * a * (0.6 + loud), decay: 0.12 + loud * 0.25 });
      }
    } else if (surface === 'tile') {
      // 젖은 타일: 딱딱하고 짧다. 울림은 리버브가 만든다
      this._noiseHit(out, t, { freq: 2600 + Math.random() * 500, type: 'bandpass', q: 2, gain: v * 0.9, decay: 0.04 });
      this._tone(out, t, { f0: 160 + Math.random() * 30, f1: 80, gain: v * 0.4, decay: 0.05 });
    } else {
      this._noiseHit(out, t, { freq: 1800 + Math.random() * 400, type: 'bandpass', q: 1.5, gain: v * 0.9, decay: 0.06 });
      this._tone(out, t, { f0: 120 + Math.random() * 30, f1: 60, gain: v * 0.5, decay: 0.08 });
    }
  }

  entityStep(chasing) {
    if (!this.entityBus) return;
    const t = this.ctx.currentTime;
    if (this.kind === 'molt') {
      // 발소리는 없다. 다가올수록 이가 딱딱 부딪치는 소리만
      const n = chasing ? 3 : 2;
      for (let i = 0; i < n; i++) {
        this._noiseHit(this.entityBus, t + i * 0.035, { freq: 4300 + Math.random() * 900, type: 'bandpass', q: 9, gain: chasing ? 0.4 : 0.22, decay: 0.008 });
      }
      return;
    }
    if (this.kind === 'hound') {
      // 맨살이 바닥을 짚는 둔탁한 소리와 손톱 긁는 소리
      const v = chasing ? 0.9 : 0.4;
      this._noiseHit(this.entityBus, t, { freq: 260, gain: v, decay: chasing ? 0.09 : 0.12 });
      this._noiseHit(this.entityBus, t + 0.03, { freq: 1500, type: 'bandpass', q: 2, gain: v * 0.25, decay: 0.03 });
      return;
    }
    // 도자기 발이 바닥에 부딪히는 딱딱한 소리, 가끔 관절이 삐걱거린다
    const v = chasing ? 0.8 : 0.45;
    this._noiseHit(this.entityBus, t, { freq: 2600 + Math.random() * 600, type: 'bandpass', q: 3, gain: v, decay: 0.035 });
    this._tone(this.entityBus, t, { type: 'triangle', f0: 1100 + Math.random() * 200, f1: 700, gain: v * 0.35, decay: 0.05 });
    if (Math.random() < 0.25) {
      this._tone(this.entityBus, t + 0.05, { type: 'sawtooth', f0: 180, f1: 140, gain: 0.08, attack: 0.03, decay: 0.25 });
    }
  }

  heartbeat(dt, prox) {
    if (prox < 0.12) return;
    this.heartT -= dt;
    if (this.heartT > 0) return;
    this.heartT = 1.05 - prox * 0.65;
    const t = this.ctx.currentTime;
    const g = 0.25 + prox * 0.55;
    this._tone(this.dry, t, { f0: 62, f1: 40, gain: g, decay: 0.12 });
    this._tone(this.dry, t + 0.17, { f0: 55, f1: 36, gain: g * 0.7, decay: 0.14 });
  }

  stinger() {
    const t = this.ctx.currentTime;
    if (t < this.alertUntil) return;
    this.alertUntil = t + 1.8;
    this.quietUntil = t + 6;
    const ctx = this.ctx;
    const g = ctx.createGain();
    this._env(g, t, this.compressed ? 0.064 : 0.15, 0.046, 1.25);
    const d = distortion(ctx, 20);
    d.connect(g).connect(this.dry);
    for (const f of [311, 329, 466, 622]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.7, t + 1.8);
      o.connect(d);
      o.start(t);
      o.stop(t + 2);
    }
    this._noiseHit(this.dry, t, { freq: 3000, type: 'highpass', gain: this.compressed ? 0.053 : 0.13, decay: 0.8 });
  }

  jumpscare() {
    const t = this.ctx.currentTime;
    const ctx = this.ctx;
    const g = ctx.createGain();
    this._env(g, t, this.compressed ? 0.08 : 0.205, 0.03, 1.2);
    const d = distortion(ctx, 50);
    d.connect(g).connect(this.dry);
    for (const f of [880, 932, 1245, 220]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.25, t + 1.4);
      o.connect(d);
      o.start(t);
      o.stop(t + 1.5);
    }
    this._noiseHit(this.dry, t, { freq: 2000, type: 'bandpass', gain: this.compressed ? 0.09 : 0.21, decay: 1.1 });
    this.setStatic(0.7, 0.036);
  }

  setStatic(v, tc = 0.05) {
    this.static.gain.setTargetAtTime(v * (this.compressed ? 0.09 : 0.21), this.ctx.currentTime, tc);
  }

  setBreath(v) {
    this.breath.gain.setTargetAtTime(v * 0.09 + this.tension ** 2 * 0.075, this.ctx.currentTime, 0.4);
  }

  setHum(level) {
    this.hum.gain.setTargetAtTime((this.humBase || 0) * level, this.ctx.currentTime, 0.03);
  }

  pickup() {
    const t = this.ctx.currentTime;
    this._tone(this.dry, t, { type: 'square', f0: 1320, gain: 0.06, decay: 0.06 });
    this._tone(this.dry, t + 0.09, { type: 'square', f0: 1760, gain: 0.06, decay: 0.08 });
  }

  click() {
    const t = this.ctx.currentTime;
    this._noiseHit(this.dry, t, { freq: 4000, type: 'highpass', gain: 0.15, decay: 0.02 });
    this._tone(this.dry, t, { f0: 2400, gain: 0.05, decay: 0.02 });
  }

  unlock() {
    const t = this.ctx.currentTime;
    this._tone(this.dry, t, { type: 'sawtooth', f0: 55, f1: 110, gain: 0.25, attack: 0.3, decay: 1.2 });
    this._tone(this.dry, t + 0.3, { f0: 880, gain: 0.08, decay: 0.4 });
    this._tone(this.dry, t + 0.5, { f0: 1175, gain: 0.08, decay: 0.6 });
  }

  // 주 차단기: 철컥 → 계전기가 차례로 붙고 → 변압기가 웅 하고 깨어난다
  breaker() {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const out = this.sfx;
    this._noiseHit(out, t, { freq: 420, gain: 0.8, decay: 0.12 });
    this._tone(out, t, { f0: 110, f1: 45, gain: 0.5, decay: 0.18 });
    this._noiseHit(out, t + 0.01, { freq: 3200, type: 'bandpass', q: 3, gain: 0.45, decay: 0.03 });
    for (const m of [1, 2.71]) this._tone(out, t, { type: 'triangle', f0: 640 * m, gain: 0.06 / m, decay: 0.5 });
    for (let i = 0; i < 4; i++) {
      const tt = t + 0.25 + i * (0.12 + Math.random() * 0.1);
      this._noiseHit(out, tt, { freq: 2600, type: 'bandpass', q: 4, gain: 0.25, decay: 0.015 });
      this._tone(out, tt, { type: 'square', f0: 900, gain: 0.02, decay: 0.02 });
    }
    // 전원이 올라오는 소리
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(30, t + 0.3);
    o.frequency.exponentialRampToValueAtTime(100, t + 1.8);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(200, t + 0.3);
    lp.frequency.linearRampToValueAtTime(900, t + 1.8);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t + 0.3);
    g.gain.linearRampToValueAtTime(0.16, t + 1.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
    o.connect(lp).connect(g).connect(out);
    o.start(t + 0.3);
    o.stop(t + 3.3);
  }

  // ---------- 메뉴 ----------
  uiMove() {
    const t = this.ctx.currentTime;
    this._noiseHit(this.dry, t, { freq: 3200, type: 'bandpass', q: 4, gain: 0.08, decay: 0.015 });
  }

  uiSelect() {
    const t = this.ctx.currentTime;
    this._noiseHit(this.dry, t, { freq: 1800, type: 'bandpass', q: 2, gain: 0.18, decay: 0.03 });
    this._tone(this.dry, t, { type: 'square', f0: 220, f1: 110, gain: 0.05, decay: 0.06 });
  }

  uiBack() {
    const t = this.ctx.currentTime;
    this._noiseHit(this.dry, t, { freq: 900, type: 'bandpass', q: 2, gain: 0.12, decay: 0.03 });
  }

  // VCR에 테이프를 밀어 넣는 소리: 덜컥 → 헤드가 감기며 모터가 돈다 → 재생
  tapeInsert() {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    this._tone(this.dry, t, { f0: 140, f1: 60, gain: 0.35, decay: 0.12 });
    this._noiseHit(this.dry, t, { freq: 1200, type: 'bandpass', q: 1.5, gain: 0.3, decay: 0.08 });
    this._noiseHit(this.dry, t + 0.22, { freq: 2400, type: 'bandpass', q: 3, gain: 0.2, decay: 0.04 });
    // 모터 웅웅거림
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(40, t + 0.3);
    o.frequency.linearRampToValueAtTime(90, t + 0.9);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 320;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t + 0.3);
    g.gain.linearRampToValueAtTime(0.12, t + 0.45);
    g.gain.linearRampToValueAtTime(0.0001, t + 1.1);
    o.connect(lp).connect(g).connect(this.dry);
    o.start(t + 0.3);
    o.stop(t + 1.15);
    this._noiseHit(this.dry, t + 0.95, { freq: 2600, type: 'bandpass', q: 3, gain: 0.18, decay: 0.03 });
  }

  denied() {
    const t = this.ctx.currentTime;
    this._tone(this.dry, t, { type: 'square', f0: 180, gain: 0.07, decay: 0.15 });
    this._tone(this.dry, t + 0.18, { type: 'square', f0: 140, gain: 0.07, decay: 0.2 });
  }

  // 멀리서 들리는 정체불명의 소리. 고개를 돌려도 원래 위치에서 난다.
  _distant() {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const cam = this.listener.parent.position;
    const angle = Math.random() * Math.PI * 2;
    const r = 9 + Math.random() * 8;
    const x = cam.x + Math.sin(angle) * r;
    const z = cam.z + Math.cos(angle) * r;
    const out = this.scape._spot(x, 1.1, z, { occluded: !this.scape.level.lineOfSight(cam.x, cam.z, x, z), send: 1.2, life: 4 });
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 700;
    const g = ctx.createGain();
    g.gain.value = 0.5 + Math.random() * 0.4;
    lp.connect(g).connect(out);
    const kind = Math.floor(Math.random() * 4);
    if (kind === 0) {
      // 노크 세 번
      for (let i = 0; i < 3; i++) this._tone(lp, t + i * 0.32, { f0: 140, f1: 70, gain: 0.5, decay: 0.12 });
    } else if (kind === 1) {
      // 쾅 닫히는 문
      this._tone(lp, t, { f0: 70, f1: 30, gain: 0.8, decay: 0.6 });
      this._noiseHit(lp, t, { freq: 500, gain: 0.6, decay: 0.4 });
    } else if (kind === 2) {
      // 누군가 뛰어가는 소리
      const n = 6 + Math.floor(Math.random() * 6);
      for (let i = 0; i < n; i++) this._noiseHit(lp, t + i * 0.27, { freq: 420, gain: 0.35, decay: 0.08 });
    } else {
      // 금속이 끌리는 소리
      this._tone(lp, t, { type: 'sawtooth', f0: 300, f1: 180, gain: 0.25, attack: 0.4, decay: 1.6 });
      lp.frequency.value = 1400;
    }
  }

  // 교실 레벨: 일그러진 학교 종소리
  _bell() {
    const t = this.ctx.currentTime;
    const notes = [659, 523, 587, 392, 392, 587, 659, 523];
    notes.forEach((f, i) => {
      this._tone(this.dry, t + i * 0.55, { type: 'triangle', f0: f * 0.97, f1: f * 0.9, gain: 0.07, attack: 0.01, decay: 0.9 });
      this._tone(this.dry, t + i * 0.55, { f0: f * 2.01, gain: 0.02, decay: 0.5 });
    });
  }

  ambient(dt) {
    this._musicBox();
    if (!this.canPlayAmbient || this.scape.pool) return null;
    if (this.kind === 'doll' && this.entityActive && !this.entityChasing) {
      this.giggleT -= dt;
      if (this.giggleT <= 0) {
        this.giggleT = 25 + Math.random() * 30;
        this.giggle(0.5);
      }
    }
    this.distantT -= dt;
    if (this.distantT <= 0) {
      this.distantT = 18 + Math.random() * 30;
      this._distant();
    }
    if (this.theme && this.theme.audio.bell) {
      this.bellT -= dt;
      if (this.bellT <= 0) {
        this.bellT = 70 + Math.random() * 60;
        this._bell();
        return 'bell';
      }
    }
    return null;
  }

  async enableMic() {
    if (this.mic) return;
    const token = ++this.micRequest;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    try {
      if (token !== this.micRequest) return;
      const src = this.ctx.createMediaStreamSource(stream);
      const an = this.ctx.createAnalyser();
      an.fftSize = 1024;
      src.connect(an);
      this.mic = { an, src, stream, buf: new Float32Array(an.fftSize) };
    } finally {
      if (this.mic?.stream !== stream) for (const track of stream.getTracks()) track.stop();
    }
  }

  disableMic() {
    this.micRequest++;
    if (!this.mic) return;
    this.mic.src.disconnect();
    for (const track of this.mic.stream.getTracks()) track.stop();
    this.mic = null;
  }

  micLevel() {
    if (!this.mic) return 0;
    this.mic.an.getFloatTimeDomainData(this.mic.buf);
    let s = 0;
    for (const v of this.mic.buf) s += v * v;
    return Math.sqrt(s / this.mic.buf.length);
  }
}
