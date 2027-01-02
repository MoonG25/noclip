import { spatial } from './spatial.js';

const shared = ['air','wind','cloth','paper','breath','player','wood'];
const local = {
  hound: ['palm','hind'], doll: ['china','lining'], backflow: ['swim','tile','fall'],
  molt: ['toe','heavy','rip'], cue: ['shoe'], resident: ['sock','lining','china','shoe'],
};
const long = new Set(['lining','paper','breath','cloth','rip','wood']);
const loops = new Set(['air','wind','fall']);

// All decisions here are private to the audio graph. No calls to gameplay RNG.
export class Bank {
  constructor(mixer) {
    this.m = mixer;
    this.seed = 0x4961;
    this.active = new Set();
    this.samples = new Map();
    this.recent = new Map();
    this.epoch = this.highWater = this.dropped = 0;
    this.errors = [];
  }

  random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  enter(level, kind, room, send) {
    this.clear();
    const m = this.m;
    m.level = level;
    m.setRoom(room, send);
    const wanted = new Set([...shared, ...local[kind]]);
    for (const key of this.samples.keys()) if (!wanted.has(key)) this.samples.delete(key);
    const tasks = Array.from(wanted, key => {
      if (this.samples.has(key)) return this.samples.get(key).promise;
      const entry = {};
      this.samples.set(key, entry);
      entry.promise = fetch('/assets/foley/' + key + '.wav')
        .then(r => { if (!r.ok) throw Error(key+' '+r.status); return r.arrayBuffer(); })
        .then(data => m.ctx.decodeAudioData(data))
        .then(buffer => entry.buffer = buffer)
        .catch(error => {
          if (this.samples.get(key) === entry) this.samples.delete(key);
          this.errors.push(key);
          console.warn('foley', key, error);
        });
      return entry.promise;
    });
    m.ready = Promise.all(tasks);
  }

  choose(key, count, side) {
    const all = Array.from({length:count}, (_,i)=>i);
    const pool = side && count >= 8 ? all.filter(i => (i >= count/2) === (side>0)) : all;
    const recent = this.recent.get(key) || [];
    const fresh = pool.filter(i => !recent.includes(i));
    const choices = fresh.length ? fresh : pool;
    const index = choices[Math.floor(this.random()*choices.length)];
    this.recent.set(key,[index,recent[0]]);
    return index;
  }

  play(key, options = {}) {
    const m = this.m, ctx = m.ctx;
    const {point, gain = .4, rate = 1, delay = 0, bus = 'sfx', side, duration, cutoff, loop = false} = options;
    // A level can own a short synthesized effect. Use the same spatial
    // routing and disposal as decoded clips, without consuming a slot draw.
    const entry = options.buffer ? { buffer: options.buffer } : this.samples.get(key);
    if (!entry || gain <= 0) return;
    const epoch = this.epoch, suspension = this.suspension, requested = m.now;
    let dead = false, route, src, amp, filter;
    const handle = {
      loop, key,
      move: p => route?.move(p),
      fade: (value, tc=.05) => {
        handle.gain = value;
        if (amp && !dead) amp.gain.setTargetAtTime(value, m.now, tc);
      },
      gain,
      stop: () => {
        if (dead) return;
        dead = true;
        if (src) {
          src.onended = null;
          src.stop();
          src.disconnect();
          amp.disconnect();
          filter?.disconnect();
          route?.dispose();
        }
        this.active.delete(handle);
      },
      update: () => route?.update(),
    };
    const start = buffer => {
      if ((!loop && suspension !== this.suspension) || !buffer || dead || epoch !== this.epoch || (!loop && m.now-requested > (options.ui ? .65 : .08))) return;
      if (this.active.size >= 40) {
        const old = Array.from(this.active).find(h => !h.loop && !h.priority);
        if (old) old.stop();
        else { this.dropped++; return; }
      }
      handle.priority = options.priority;
      this.active.add(handle);
      this.highWater = Math.max(this.highWater, this.active.size);
      const slot = options.buffer || loops.has(key) ? buffer.duration : long.has(key) ? 1.2 : .6;
      const index = options.buffer ? 0 : options.take ?? this.choose(key, Math.round(buffer.duration/slot), side);
      const start = m.now + delay;
      const len = Math.min(duration ?? slot/rate, (slot-(options.offset??0))/rate);
      src = ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.value = rate;
      src.loop = loop;
      amp = ctx.createGain();
      src.connect(amp);
      let last = amp;
      if (cutoff) {
        filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = cutoff;
        filter.Q.value = -.5;
        last = amp.connect(filter);
      }
      if (point) route = spatial(m, point, options);
      last.connect(route?.input ?? m[bus]);
      if (loop) {
        amp.gain.value = 0;
        amp.gain.setTargetAtTime(handle.gain, start, .28);
      } else {
        // A loop excerpt can start far from zero. Preserve the recorded impact of dry clips.
        const attack = loops.has(key) ? .052 : options.offset ? .006 : 0;
        if (attack) {
          amp.gain.setValueAtTime(0, start);
          amp.gain.linearRampToValueAtTime(handle.gain, start + Math.min(attack,len*.35));
        } else amp.gain.setValueAtTime(handle.gain, start);
        // Preserve the transient, then make room underneath other cues.
        const tail = handle.gain * (options.tailGain ?? 1);
        if (options.tailGain != null) {
          amp.gain.setValueAtTime(handle.gain, start + Math.min(.024, len*.16));
          amp.gain.linearRampToValueAtTime(tail, start + Math.min(.085, len*.46));
        }
        amp.gain.setValueAtTime(tail, start + len*.76);
        amp.gain.linearRampToValueAtTime(0, start+len);
      }
      src.onended = handle.stop;
      src.start(start,index*slot + (options.offset ?? 0));
      if (!loop) src.stop(start+len);
      if (options.priority) m.duck();
    };
    if (entry.buffer) start(entry.buffer);
    else entry.promise.then(start);
    return handle;
  }

  tidy() { for (const h of this.active) h.update(); }
  clear(keepLoops=false) {
    this.suspension = (this.suspension || 0)+1;
    if (!keepLoops) this.epoch++;
    for (const h of this.active) if (!keepLoops || !h.loop) h.stop();
  }
}
