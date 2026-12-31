export class WorkshopSound {
  constructor(mixer) {
    this.m = mixer;
    const { ctx, synth: s } = mixer;
    this.bus = s.gain(0.82);
    this.bus.connect(mixer.direct);
    this.bed = s.gain(0.8);
    this.bed.connect(this.bus);
    this.sources = [];
    for (const [hz, amp] of [
      [49.5, 0.053],
      [101, 0.017],
      [813, 0.004],
    ]) {
      const osc = s.osc('sine', hz);
      osc.connect(s.gain(amp)).connect(this.bed);
      this.sources.push(osc);
    }
    const air = ctx.createBufferSource();
    air.loop = true;
    air.buffer = s.noiseBuffer;
    air
      .connect(s.filter('bandpass', 454, 0.6))
      .connect(s.gain(0.042))
      .connect(this.bed);
    air.start();
    this.sources.push(air);
  }
  play(id, p, sheltered = false) {
    const { ctx, synth: s, now: t } = this.m;
    const pan = new PannerNode(ctx, { panningModel: 'equalpower', refDistance: 3, rolloffFactor: 0.58 });
    pan.setPosition(p.x, ['aim', 'lock', 'tear'].includes(id) ? 4.6 : 0.88, p.z);
    const out = s.filter('lowpass', sheltered && id !== 'lock' ? 2350 : 8600);
    out.connect(pan).connect(this.bus);
    const hit = (freq, gain, decay, dt = 0) => s.hit(out, t + dt, { freq, gain, decay });
    const slide = (f0, f1, gain, decay, dt = 0) => s.tone(out, t + dt, { f0, f1, gain, decay });
    switch (id) {
      case 'step':
        hit(310, 0.29, 0.12);
        hit(1740, 0.09, 0.08, 0.04);
        break;
      case 'scratch':
        slide(1562, 3120, 0.053, 0.34);
        hit(1824, 0.44, 0.51);
        hit(240, 0.36, 0.11, 0.41);
        break;
      case 'aim':
        hit(3180, 0.3, 0.44);
        slide(1130, 1590, 0.066, 0.34);
        hit(584, 0.42, 0.5, 0.13);
        break;
      case 'cancel':
        slide(740, 250, 0.037, 0.17);
        break;
      case 'lock':
        this.bed.gain.setTargetAtTime(0.14, t, 0.05);
        this.bed.gain.setTargetAtTime(0.8, t + 1.27, 0.36);
        hit(2200, 0.68, 0.15);
        slide(1960, 1870, 0.17, 0.23, 0.06);
        slide(138, 41, 0.27, 1.24);
        break;
      case 'fix':
      case 'miss':
      case 'late':
      case 'catch':
      case 'block':
      case 'bus':
        hit(245, 0.88, 0.34);
        hit(2700, 0.37, 0.24);
        slide(101, 33, 0.5, 0.65);
        for (let j = 0; j < 8; j++) hit(630 + j * 220, 0.085, 0.057, 0.145 + j * j * 0.007);
        if (id === 'fix') {
          hit(913, 0.58, 0.16, 0.2);
          hit(1420, 0.6, 0.25, 0.38);
        }
        if (id === 'late') slide(960, 315, 0.16, 0.37, 0.27);
        if (id === 'catch') hit(1285, 0.41, 0.9, 0.57);
        break;
      case 'tear':
        for (let i = 0; i < 29; i++) hit(210 + ((i * 473) % 3100), 0.16 + (i % 3) * 0.055, 0.29, 0.081 * i);
        slide(121, 34, 0.3, 2.5);
        slide(821, 1164, 0.046, 0.8, 0.6);
        break;
      case 'open':
        hit(120, 0.79, 0.92);
        slide(491, 134, 0.1, 0.8);
        break;
      case 'tick':
        hit(3550, 0.091, 0.03);
        break;
      case 'wind':
      case 'gear':
      case 'rewind':
        for (let i = 0; i < 14; i++) hit(1660 - 72 * i, 0.18, 0.047, 0.043 * i + i * i * 0.002);
        slide(146, 60, 0.08, 0.91);
        break;
      default:
        hit(id === 'align' ? 1170 : 730, 0.31, 0.15);
        slide(472, 324, 0.088, 0.12);
    }
  }
  fade() {
    this.bed.gain.setTargetAtTime(0, this.m.now, 0.5);
  }
  dispose() {
    this.sources.forEach((n) => n.stop());
    this.bus.disconnect();
  }
}
