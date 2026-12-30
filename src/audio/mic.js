// 마이크: 플레이어가 실제로 낸 소리의 크기를 잰다
export class Mic {
  constructor(ctx) {
    this.ctx = ctx;
    this.analyser = null;
  }

  get on() {
    return !!this.analyser;
  }

  async enable() {
    if (this.on) return;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const analyser = new AnalyserNode(this.ctx, { fftSize: 1024 });
    this.ctx.createMediaStreamSource(stream).connect(analyser);
    this.samples = new Float32Array(analyser.fftSize);
    this.analyser = analyser;
  }

  // 0~1. 조용한 방의 잡음은 0으로 본다
  level() {
    if (!this.on) return 0;
    this.analyser.getFloatTimeDomainData(this.samples);
    let sum = 0;
    for (const v of this.samples) sum += v * v;
    const loudness = Math.sqrt(sum / this.samples.length);
    return Math.min(1, Math.max(0, (loudness - 0.015) / 0.12));
  }
}
