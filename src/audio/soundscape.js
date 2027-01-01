// 공간 사운드: 소리가 '어디서' 나는지를 만든다. 가까운 형광등이 제자리에서 웅웅거리고,
// 레벨 고유의 구역 소리와 탈출로의 음악이 흐른다.
import { jitter, rand } from '../core/math.js';
import { fluorescent } from './beds.js';
import { Beacon } from './beacon.js';
import { PoolZone } from './zones/pool.js';
import { StationZone } from './zones/station.js';

const LAMPS = 5; // 소리를 내는 등의 수
const ZONES = { pool: PoolZone, station: StationZone, beacon: Beacon };

export class Soundscape {
  constructor(mixer) {
    this.mixer = mixer;
    this.lamps = Array.from({ length: LAMPS }, () => {
      const detune = (amount) => 1 + jitter(amount);
      const hum = fluorescent(mixer.synth, { cutoff: 1300, saw: 0.22, sine: 0.45, buzz: 0.3, pitch: rand(3200, 4800), q: 7, detune });
      return { channel: mixer.emitter(hum, { ref: 1.6, rolloff: 1.3, send: 0.08 }), brightness: 0 };
    });
    this.made = new Map(); // 처음 들어갈 때 만들고 계속 다시 쓴다
    this.zones = []; // 지금 레벨에서 소리를 내는 것들
  }

  enter(level) {
    this.leave();
    this.level = level;
    this.loudness = 0.11 * level.theme.audio.hum;
    const names = [level.theme.audio.zone, level.exit.kind === 'light' && 'beacon'].filter(Boolean);
    this.zones = names.map((name) => this._zone(name));
    for (const zone of this.zones) zone.enter(level);
  }

  _zone(name) {
    if (!this.made.has(name)) this.made.set(name, new ZONES[name](this.mixer));
    return this.made.get(name);
  }

  leave() {
    for (const { channel } of this.lamps) channel.fade(0, 0.2);
    for (const zone of this.zones) zone.leave();
    this.zones = [];
  }

  enterLight() {
    for (const zone of this.zones) zone.enterLight();
  }

  update(dt, eye, lights, player, quiet) {
    this._hum(lights);
    for (const zone of this.zones) zone.update(dt, eye, player, quiet);
  }

  // 가까운 등이 각자 자리에서 운다. 깜빡이면 소리도 끊긴다
  _hum({ nearest, nearCount }) {
    const { brightness } = this.level.fixtures;
    const y = this.level.theme.wallH - 0.15;
    for (let i = 0; i < LAMPS; i++) {
      const lamp = this.lamps[i];
      if (i >= nearCount) {
        lamp.channel.fade(0);
        continue;
      }
      const { cell, x, z } = nearest[i];
      lamp.channel.place(x, y, z);
      if (brightness[cell] > 0.5 && lamp.brightness <= 0.5) this._tink(x, y, z);
      lamp.brightness = brightness[cell];
      lamp.channel.fade(this.loudness * lamp.brightness, 0.015);
    }
  }

  // 꺼졌다 켜질 때 '틱' 하고 안정기가 운다
  _tink(x, y, z) {
    const { synth, now } = this.mixer;
    const out = this.mixer.spot(x, y, z, { send: 0.3 });
    synth.tone(out, now, { type: 'square', f0: 2400, f1: 1800, gain: 0.02, decay: 0.03 });
    synth.hit(out, now, { freq: 5000, type: 'highpass', gain: 0.05, decay: 0.02 });
  }
}
