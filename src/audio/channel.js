// 계속 이어지는 소리 하나의 볼륨과 위치.
// 값이 달라졌을 때만 예약하고, 다 잦아들면 그래프에서 떼어 낸다. 떨어진 소리는 브라우저가 계산하지 않는다.
const SETTLE = 8; // 시간 상수의 몇 배가 지나면 완전히 잦아든 것으로 보는가

export class Channel {
  // sinks: 깨어 있을 때 이어 둘 곳들, panner: 위치가 있는 소리라면
  constructor(ctx, source, sinks, panner = null) {
    this.ctx = ctx;
    this.fader = ctx.createGain();
    this.fader.gain.value = 0;
    source.connect(this.fader);
    this.panner = panner;
    this.output = panner ? this.fader.connect(panner) : this.fader;
    this.sinks = sinks;
    this.level = 0;
    this.awake = false;
    this.quietAt = 0;
    this.x = this.y = this.z = Infinity;
  }

  // tc: 목표에 다가가는 시간 상수, delay: 이만큼 뒤에 시작한다 (초)
  fade(level, tc = 0.05, delay = 0) {
    // 1% 안쪽의 차이는 들리지 않는다
    if (level === this.level || (level && Math.abs(level - this.level) < level * 0.01)) return;
    this.level = level;
    const at = this.ctx.currentTime + delay;
    this.fader.gain.setTargetAtTime(level, at, tc);
    this.quietAt = at + tc * SETTLE;
    if (this.awake || !level) return;
    this.awake = true;
    for (const sink of this.sinks) this.output.connect(sink);
  }

  // glide: 새 자리로 미끄러져 가는 시간 상수. 0이면 곧바로 옮긴다
  place(x, y, z, glide = 0) {
    if (Math.abs(x - this.x) + Math.abs(y - this.y) + Math.abs(z - this.z) < 0.01) return;
    const { positionX, positionY, positionZ } = this.panner;
    this._slide(positionX, (this.x = x), glide);
    this._slide(positionY, (this.y = y), glide);
    this._slide(positionZ, (this.z = z), glide);
  }

  _slide(param, value, glide) {
    if (glide) param.setTargetAtTime(value, this.ctx.currentTime, glide);
    else param.value = value;
  }

  // 다 잦아들었으면 쉰다
  rest(now) {
    if (!this.awake || this.level || now < this.quietAt) return;
    this.awake = false;
    this.output.disconnect();
  }
}
