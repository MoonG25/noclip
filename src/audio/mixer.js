import { roomImpulse } from './rooms.js';

// 보통 크기의 충격은 그대로 통과한다. 드물게 한꺼번에 들어오는 큰 피크는
// 완만한 곡선으로 포화시킨다. 보간 후 피크 여유를 위해 끝값을 0.72로 둔다.
const ceiling = Float32Array.from({ length: 8193 }, (_, i) => {
  const x = i / 4096 - 1;
  const above = Math.abs(x) - .51;
  return above <= 0 ? x : Math.sign(x) * (.51 + .21 * Math.tanh(above / .21));
});

function hold(param, t) {
  if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(t);
  else {
    const current = param.value;
    param.cancelScheduledValues(t);
    param.setValueAtTime(current, t);
  }
}

export class Mixer {
  constructor(ctx = new AudioContext()) {
    this.ctx = ctx;
    this.ear = { x: Infinity, y: 0, z: 0, fx: 0, fy: 0, fz: 0 };
    this.direct = ctx.createGain();  // 정위된 직접음
    this.sfx = ctx.createGain();     // 플레이어·UI
    this.reverb = ctx.createGain();  // 정위 이후의 잔향 전송
    this.bed = ctx.createGain();     // 디렉터가 설정하는 배경 레벨
    this.ducker = ctx.createGain();
    this.master = ctx.createGain();
    this.direct.connect(this.master);
    this.sfx.connect(this.master);
    this.bed.connect(this.ducker).connect(this.master);
    // 두 음량 설정은 잔향 및 처리 지연을 지난 뒤 한 번만 적용한다.
    this.output = ctx.createGain();
    this.output.connect(ctx.destination);
    this._dynamics();
    this.configure({ volume: .8, sfx: 1, compress: false });
  }

  _dynamics() {
    const ctx = this.ctx;
    this.master.disconnect();
    this.limiter?.disconnect();
    const rumble = ctx.createBiquadFilter();
    rumble.type = 'highpass';
    rumble.frequency.value = 32;
    rumble.Q.value = -3;
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.knee.value = 9;
    this.compressor.attack.value = .005;
    this.compressor.release.value = .19;
    const limiter = this.limiter = ctx.createWaveShaper();
    limiter.oversample = '4x';
    limiter.curve = ceiling;
    this.master.connect(rumble).connect(this.compressor).connect(limiter).connect(this.output);
    this.compressor.threshold.value = this.compress ? -23 : -12;
    this.compressor.ratio.value = this.compress ? 16 : 9;
  }

  get now() {
    return this.ctx.currentTime;
  }

  configure({ volume = this.volume, sfx = this.effects, compress = this.compress }) {
    this.effects = sfx;
    this.compress = !!compress;
    const t = this.now;
    // DynamicsCompressor의 자동 메이크업 이득을 고려하여 큰 소리 완화 시 입력을 더 낮춘다.
    for (const [param, value] of [
      [this.master.gain, compress ? .52 : .72],
      [this.compressor.threshold, compress ? -23 : -12],
      [this.compressor.ratio, compress ? 16 : 9],
    ]) {
      if (!t) param.value = value;
      else param.setTargetAtTime(value, t, .025);
    }
    this.setVolume(volume);
  }

  setVolume(volume) {
    this.volume = volume;
    const gain = this.output.gain;
    const target = Math.max(0, Math.min(1, volume * this.effects * (this.compress ? .73 : 1)));
    const t = this.now;
    hold(gain, t);
    if (!target || !t) gain.setValueAtTime(target, t);
    else gain.linearRampToValueAtTime(target, t + .024);
  }

  setRoom(space, amount = .15) {
    this.space = space;
    // 재시도 시 같은 공간으로 돌아와도 이전 컨볼루션의 꼬리를 재생하지 않는다.
    this.reverb.disconnect();
    if (this.room) {
      this.room.disconnect();
      this._dynamics(); // 필터의 이력과 압축기의 선행 읽기까지 비운다.
    }
    const t = this.now;
    this.ducker.gain.cancelScheduledValues(t);
    this.ducker.gain.setValueAtTime(1, t);
    this.reverb.gain.value = amount;
    this.room = this.ctx.createConvolver();
    this.room.buffer = roomImpulse(this.ctx, space);
    this.reverb.connect(this.room).connect(this.master);
  }

  flush() {
    if (this.room) this.setRoom(this.space, this.reverb.gain.value);
  }

  duck() {
    const t = this.now;
    const gain = this.ducker.gain;
    hold(gain, t);
    gain.setTargetAtTime(.79, t, .054);
    gain.setTargetAtTime(1, t + .22, .36);
  }

  listen(camera) {
    const m = camera.matrixWorld.elements;
    const { ear } = this;
    const { listener } = this.ctx;
    // Firefox 에는 listener.positionX 가 없어서 모든 브라우저가 아는 옛 이름을 쓴다
    if (Math.abs(m[12] - ear.x) + Math.abs(m[13] - ear.y) + Math.abs(m[14] - ear.z) > 0.02) {
      listener.setPosition((ear.x = m[12]), (ear.y = m[13]), (ear.z = m[14]));
    }
    // 카메라의 앞은 행렬 z 축의 반대쪽이다
    if (Math.abs(m[8] + ear.fx) + Math.abs(m[9] + ear.fy) + Math.abs(m[10] + ear.fz) > 0.01) {
      listener.setOrientation((ear.fx = -m[8]), (ear.fy = -m[9]), (ear.fz = -m[10]), 0, 1, 0);
    }
  }

  tidy() {
    this.bank?.tidy();
  }
}
