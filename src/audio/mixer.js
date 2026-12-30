// 믹서: 소리가 모이는 버스들(전체·잔향·엔티티)과 듣는 귀, 그리고 위치가 있는 소리의 입구.
import { Channel } from './channel.js';
import { roomImpulse } from './rooms.js';
import { Synth } from './synth.js';

const MASTER = 0.9;
const DEFAULT_VOLUME = 0.8;
const SPOT_LIFE = 8; // 한 번 나는 소리는 길어도 이 안에 끝난다 (초)

export class Mixer {
  constructor() {
    const ctx = (this.ctx = new AudioContext());
    this.synth = new Synth(ctx);
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -12;
    compressor.connect(ctx.destination);
    this.master = this.synth.gain(MASTER);
    this.master.connect(compressor);
    // 엔티티의 소리는 다른 소리에 눌리지 않도록 압축기를 거치지 않는다
    this.direct = this.synth.gain(1);
    this.direct.connect(ctx.destination);
    // 공간 울림으로 보내는 버스. 레벨마다 양이 다르다 (풀룸이 가장 크게 울린다)
    this.reverb = this.synth.gain(0);
    this.sfx = this.synth.gain(1);
    this.sfx.connect(this.master);
    this.sfx.connect(this.reverb);
    this.rooms = new Map();
    this.room = null;
    this.channels = [];
    this.chores = []; // 나중에 할 뒷정리 { at, run }
    this.ear = { x: Infinity, y: 0, z: 0, fx: 0, fy: 0, fz: 0 };
  }

  get now() {
    return this.ctx.currentTime;
  }

  setVolume(volume) {
    this.master.gain.setTargetAtTime(MASTER * volume, this.now, 0.05);
    this.direct.gain.setTargetAtTime(volume / DEFAULT_VOLUME, this.now, 0.05);
  }

  setRoom(space, amount) {
    this.reverb.gain.setTargetAtTime(amount, this.now, 0.5);
    if (!this.rooms.has(space)) {
      const convolver = this.ctx.createConvolver();
      convolver.buffer = roomImpulse(this.ctx, space);
      this.rooms.set(space, convolver);
    }
    const next = this.rooms.get(space);
    const last = this.room;
    if (next === last) return;
    this.room = next;
    this.reverb.disconnect();
    this.reverb.connect(next).connect(this.master);
    if (last) this.later(0.2, () => last !== this.room && last.disconnect());
  }

  // ---------- 이어지는 소리 ----------
  channel(source, ...sinks) {
    return this._register(new Channel(this.ctx, source, sinks.length ? sinks : [this.master]));
  }

  // 제자리에서 나는 소리. send: 잔향으로 보내는 양
  emitter(source, { ref, rolloff, send }) {
    const wet = this.synth.gain(send);
    wet.connect(this.reverb);
    return this._register(new Channel(this.ctx, source, [this.master, wet], this._panner(ref, rolloff)));
  }

  // 엔티티의 소리: 울림 없이 곧장 들린다
  directEmitter(source, { ref, rolloff }) {
    return this._register(new Channel(this.ctx, source, [this.direct], this._panner(ref, rolloff)));
  }

  _register(channel) {
    this.channels.push(channel);
    return channel;
  }

  _panner(refDistance, rolloffFactor) {
    return new PannerNode(this.ctx, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance, rolloffFactor });
  }

  // ---------- 한 번 나는 소리 ----------
  // 정위된 일회성 소리의 입구. 가려져 있으면 먹먹하게, send 만큼 잔향을 보낸다
  spot(x, y, z, { occluded = false, send = 0.6 } = {}) {
    const input = this.synth.filter('lowpass', occluded ? 420 : 9000);
    const panner = this._panner(2, 1);
    panner.positionX.value = x;
    panner.positionY.value = y;
    panner.positionZ.value = z;
    const wet = this.synth.gain(send);
    input.connect(panner).connect(this.master);
    panner.connect(wet).connect(this.reverb);
    this.later(SPOT_LIFE, () => {
      panner.disconnect();
      wet.disconnect();
    });
    return input;
  }

  later(seconds, run) {
    this.chores.push({ at: this.now + seconds, run });
  }

  // ---------- 매 프레임 ----------
  // 귀를 카메라에 둔다. 눈에 띄게 움직였을 때만 옮긴다 (위치가 바뀌는 동안에는 모든 정위 계산이 비싸진다)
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
    const { now, channels, chores } = this;
    for (const channel of channels) channel.rest(now);
    for (let i = chores.length - 1; i >= 0; i--) {
      if (chores[i].at > now) continue;
      chores[i].run();
      chores.splice(i, 1);
    }
  }
}
