import { D, along, floorAt, pt } from './map.js';
import { bearing } from '../game/guidance.js';
import { $ } from '../core/dom.js';
const captions = {
  발: '젖은 양말',
  발견: '옆집 소파가 삐걱인다',
  난간: '탁 · 난간',
  수색: '카펫을 끈다',
  덮침: '숨을 들이켠다',
  헛손질: '손톱이 긁힌다',
  포획: '소매 마찰',
};
export class HouseSound {
  constructor(l) {
    this.l = l;
    this.m = l.game.audio.mixer;
    const { ctx, synth: s } = this.m;
    this.bus = s.gain(0.86);
    this.bus.connect(this.m.direct);
    this.bed = s.gain(0.8);
    this.bed.connect(this.bus);
    this.sources = [];
    for (const [x, z, hz, gain] of [
      [4, 33, 58, 0.112],
      [4, 33, 117, 0.034],
      [4, 11, 61, 0.079],
      [28, 5.6, 0, 0.224],
      [13, 38, 0, 0.035],
    ]) {
      const pan = new PannerNode(ctx, { panningModel: 'equalpower', refDistance: 3 });
      pan.setPosition(x, 1, z);
      pan.connect(this.bed);
      const n = hz ? s.osc('sine', hz) : ctx.createBufferSource();
      if (!hz) {
        n.loop = true;
        n.buffer = s.noiseBuffer;
        n.start();
      }
      n.connect(s.filter('lowpass', hz ? 390 : 714, 0.45))
        .connect(s.gain(gain))
        .connect(pan);
      this.sources.push(n);
    }
  }
  play(id, q) {
    const { l } = this,
      { ctx, synth: s, now: t } = this.m;
    const p = l.game.player.pos,
      m = l.map;
    const cue = captions[id],
      from = pt(q.x, q.z, q.f ?? 0);
    const a = along(p, 1.42),
      b = along(from, id === '발' ? 0.32 : 1.21);
    const blocked = cue && !m.ray(a, b),
      glass = blocked && m.ray(a, along(from, 1.41), true);
    let origin = from,
      amount = 1;
    if (blocked && !glass) {
      const path = m.nav.path(p, from);
      origin = path.find((o) => D(p, o) > 0.85) || from;
      let dist = 0,
        last = p;
      for (const v of path) {
        dist += D(v, last);
        last = v;
      }
      amount = path.length ? Math.min(0.73, 4 / (dist + 0.3)) : 0.09;
    }
    const pan = new PannerNode(ctx, { panningModel: 'equalpower', refDistance: 3, rolloffFactor: 0.58 });
    pan.setPosition(origin.x, b.y, origin.z);
    const out = s.filter('lowpass', glass ? 583 : blocked ? 1250 : 9500);
    out.connect(s.gain(amount)).connect(pan).connect(this.bus);
    const hit = (freq, gain, decay, dt = 0) => s.hit(out, t + dt, { freq, gain, decay });
    const slide = (f0, f1, gain, decay, dt = 0) => s.tone(out, t + dt, { f0, f1, gain, decay });
    switch (id) {
      case '발견':
        hit(530, 0.56, 0.43);
        slide(221, 89, 0.12, 0.62);
        hit(1440, 0.32, 0.29, 0.36);
        break;
      case '발': {
        const wet = Math.floor(l.enemy.stride / 0.99) % 2;
        hit(from.f >= 2 ? 289 : 174, 0.74, 0.156);
        slide(113, 48, 0.113, 0.132);
        hit(wet ? 1950 : 860, wet ? 0.44 : 0.21, 0.172, 0.036);
        if (wet) slide(886, 1480, 0.026, 0.091, 0.109);
        break;
      }
      case 'step':
        hit(from.f >= 2 ? 383 : 227, 0.34, 0.116);
        hit(1140, 0.145, 0.124, 0.026);
        break;
      case '난간':
        this.bed.gain.setTargetAtTime(0.13, t, 0.025);
        this.bed.gain.setTargetAtTime(0.8, t + 0.68, 0.18);
        hit(1412, 0.98, 0.08);
        hit(360, 0.81, 0.18, 0.018);
        slide(235, 91, 0.32, 0.52, 0.037);
        slide(520, 286, 0.078, 0.33, 0.08);
        break;
      case '수색':
        hit(686, 0.56, 0.32);
        slide(308, 88, 0.084, 0.33);
        break;
      case '덮침':
        hit(1530, 0.7, 0.24);
        hit(592, 0.52, 0.43, 0.217);
        slide(105, 172, 0.108, 0.55);
        break;
      case '헛손질':
        for (let i = 0; i < 4; i++) hit(1780 - i * 182, 0.36, 0.23, 0.04 * i);
        slide(222, 65, 0.13, 0.36);
        break;
      case '포획':
        hit(190, 0.99, 0.51);
        hit(1910, 0.6, 0.18);
        slide(102, 32, 0.22, 0.47);
        break;
      case 'off':
        hit(3660, 0.46, 0.055);
        slide(2120, 1424, 0.06, 0.048, 0.056);
        this.bed.gain.setTargetAtTime(0, t, 0.1);
        break;
      case 'tick':
        hit(l.now % 120 ? 2250 : 2670, 0.14, 0.068);
        break;
      case 'end':
        hit(1840, 0.18, 0.15);
        slide(486, 372, 0.056, 0.12);
    }
    if (cue && (id !== '발' || !this.cue || l.now > this.cue.until)) {
      this.cue = {
        origin,
        from,
        label: (glass ? '유리 너머 · ' : '') + cue,
        until: l.now + (id === '발' ? 34 : 58),
      };
    }
  }
  update() {
    const l = this.l,
      p = l.game.player,
      c = this.cue;
    if (l.now % 60 === 0) this.play('tick', pt(10, 41));
    const high = c ? floorAt(c.from) - floorAt(p.pos) : 0;
    $('cue').textContent =
      l.game.settings.captions && c && l.now < c.until
        ? (high > 1.5 ? '위층 · ' : high < -1.5 ? '아래층 · ' : '') +
          bearing(l.grid, p, c.origin) +
          ' · ' +
          c.label
        : '';
  }
  dispose() {
    this.closed = true;
    for (const n of this.sources) n.stop();
    this.bus.disconnect();
  }
}
