import { visible } from '../creatures/navigation.js';
import { events, byId } from './events.js';
import { makeStage } from './props.js';

const clamp = (n) => Math.min(1, Math.max(0, n));
const rand = (min, max) => min + Math.random() * (max - min);
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const bands = ['CALM', 'UNEASE', 'DREAD', 'PANIC', 'TERROR'];

export function direction(player, lv, at) {
  const d = lv.wrapDelta(at.x - player.pos.x, at.z - player.pos.z);
  const bearing = angle(Math.atan2(-d.x, -d.z) - player.yaw);
  return ['앞', '왼쪽 앞', '왼쪽', '왼쪽 뒤', '뒤', '오른쪽 뒤', '오른쪽', '오른쪽 앞'][
    (Math.round((bearing * 4) / Math.PI) + 8) % 8
  ];
}

export class Director {
  constructor(context) {
    Object.assign(this, context);
    this.stage = makeStage(this.game.level, this.tex);
    this.history = [];
    this.tension = 0;
    this.recent = {};
    this.last = -30;
    this.chased = -60;
    this.detections = 0;
    this.sprint = 0;
    this.turns = 0;
    this.yaw = this.player.yaw;
    this.toggles = 0;
    this.flash = false;
    this.still = 0;
    this.seatLook = 0;
    this.seatSeen = false;
    this.quietUntil = 0;
    this.dwell = 0;
    this.time = 0;
    this.ready = rand(10, 15);
    this.captionUntil = 0;
    this.captionPriority = 0;
    this.delayedUntil = 0;
    this.travel = 0;
    this.jolt = 0;
    this.hush = 0;
    this.previous = this.player.pos.clone();
    this.el = document.getElementById('cue');
    this.el.textContent = '';
  }
  get band() {
    return bands[Math.max(0, Math.ceil(this.tension / 20) - 1)];
  }
  get lv() {
    return this.game.level;
  }
  caption(text, at, priority = 1, duration = 1.8) {
    if (!this.settings.captions || (this.time < this.captionUntil && priority < this.captionPriority)) return;
    this.el.textContent = (at ? direction(this.player, this.lv, at) + '  ·  ' : '') + text;
    this.stopCaption = false;
    this.captionPriority = priority;
    this.captionUntil = this.time + duration;
  }
  // 사용자의 행동과 남은 자원에서 추정한다. 이 값은 AI의 감각에 전달하지 않는다.
  sample(dt) {
    const { game: g, entity: e, player: p, lv } = this;
    const d = lv.wrapDelta(p.pos.x - this.previous.x, p.pos.z - this.previous.z);
    this.previous.copy(p.pos);
    const moved = Math.hypot(d.x, d.z);
    this.travel += moved;
    const speed = moved / Math.max(dt, 0.001);
    const cell = lv.cellAt(p.pos.x, p.pos.z).join();
    this.dwell = cell === this.cell ? this.dwell + dt : 0;
    this.cell = cell;
    this.still = speed < 0.12 ? this.still + dt : 0;
    const decay = Math.exp(-dt / 9);
    this.sprint = decay * this.sprint + (1 - decay) * +p.sprinting;
    this.turns *= decay;
    if (Math.abs(angle(p.yaw - this.yaw)) > 2.1) {
      this.turns++;
      this.yaw = p.yaw;
    }
    this.toggles = this.toggles * decay + Number(p.flashOn !== this.flash);
    this.flash = p.flashOn;
    if (e.chasing) this.chased = this.time;
    const unease = 6 + Math.min(11, this.time * 0.3) + Math.min(8, this.dwell * 0.5) + Math.min(5, this.still * 0.65);
    const danger = e.proximity() * 32 + (e.chasing ? 41 : 11 * clamp(1 - (this.time - this.chased) / 14));
    const behavior = this.sprint * 10 + clamp(speed / 5) * 5 + Math.min(10, this.turns * 3 + this.toggles * 1.8);
    const progress = (g.have / Math.max(1, lv.goalTotal)) * 13 + Math.min(6, this.detections * 1.5);
    const vulnerable = (1 - p.sanity) * 12 + (1 - p.stamina) * 8 + (1 - p.battery / 100) * 6;
    const after = clamp(1 - (this.time - this.last) / 13) * 14;
    const stress = unease + danger + behavior + progress + vulnerable + after + Math.min(6, g.deaths * 2);
    this.tension += (Math.min(100, stress) - this.tension) * (1 - Math.exp(-dt * (e.chasing ? 4 : 0.78)));
  }
  // 장식음은 실제 단서와 경쟁하지 않는다. 위기가 지나도 밀린 소리를 내지 않는다.
  get quiet() {
    const e = this.entity;
    return this.game.mode !== 'playing' || this.current || this.hush > 0 ||
      this.time < this.quietUntil || this.time - this.chased < 10 ||
      e.chasing || e.shedReady || (e.active && e.dist < 7) ||
      this.player.focused || this.game.sim.restoring.length || this.hud.messageT > 0;
  }
  signal(key) {
    const e = this.entity;
    if (['listen','claw','brace','ratchet','bank','climb','surge','stall','peel'].includes(key)) {
      if (this.current) this.cancel();
      this.quietUntil = Math.max(this.quietUntil, this.time + 4);
      this.ready = Math.max(this.ready, this.quietUntil);
    }
    if (key === 'near') {
      if (e.observed || this.time < this.quietUntil || e.lurking) return;
      if (this.time - (this.recent.pass ?? -99) > 30) this.force('pass');
      return;
    }
    const source = key;
    if (['reacquire','pursuit','surface'].includes(key)) key = 'chase';
    if (key === 'chase' || key === 'awake' || key === 'flee' || key === 'lost') {
      if (key === 'chase') this.detections++;
      this.ready = Math.max(this.ready, this.time + (key === 'lost' ? 14 : 9));
      this.cancel();
      if (key === 'lost') {
        this.quietUntil = this.time + 14;
        // 하운드는 추적을 놓친 바로 그 순간 다시 귀를 세울 수 있다.
        if (!e.listenT) {
          this.hush = 0;
          this.captionUntil = 0;
        }
      }
      if (e.observed) return;
      if (source === 'chase' || (source === 'awake' && e.cfg.kind !== 'hound')) this.impact(.2);
    }
    if (key === 'ratchet') {
      this.hush = .85;
      this.audio.cue('ratchet', e.pos.x, e.pos.z);
      this.caption('또각 · 관절이 멎는다', e.pos, 4, .85);
      this.stopCaption = true;
      return;
    }
    if (key === 'palm' && e.climbT > 0) {
      const second = e.climbT <= .67;
      return this.caption(second ? '철썩 · 두 번째 손이 닿았다' : '타일에 손을 짚는다', e.pos, 4, second ? 1.15 : .3);
    }
    if (source === 'reacquire') return this.caption('거친 콧김', e.pos, 3, 1);
    if (source === 'pursuit') return this.caption('턱이 맞물리고 웃음이 터진다', e.pos, 4, 1.35);
    if (source === 'surface') return this.caption('수면을 찢는 들숨', e.pos, 3, 1);
    if (key === 'stall') return this.caption('발소리가 끊겼다', e.pos, 4, 1.6);
    if (key === 'climb') this.hush = .92;
    if (key === 'listen') this.hush = 2.2;
    if (key === 'claw') this.hush = 1.7;
    if (key === 'brace') this.hush = .94;
    if (key === 'spring') this.hush = 0;
    if (key === 'peel' || key === 'rip' || key === 'snap') {
      this.audio.cue(key, e.pos.x, e.pos.z);
    }
    const label = {
      chase: { hound: '날카로운 울음', doll: '오르골 대신 웃음소리', molt: '웃음소리' }[e.cfg.kind],
      listen: '딸깍 · 숨소리가 멎는다',
      claw: '손톱이 두 번 긁힌다',
      brace: '숨을 들이켜는 소리',
      spring: '낮게 덮쳐 오는 비명',
      wakeTrail: '수면을 가르는 물살',
      palm: '젖은 손바닥이 타일을 짚는 소리',
      climb: '물가에 떨어지는 물방울',
      lurk: '억누른 웃음',
      edgeLaugh: '다른 쪽에서 새는 웃음',
      peel: '천천히 찢어지는 소리',
      flee: '멀어지는 마찰음',
      step: { hound: '손바닥이 바닥을 짚는 소리', doll: '도자기 발소리', molt: '이빨 부딪치는 소리' }[e.cfg.kind],
    }[key];
    if (label && e.dist < 25) this.caption(label, e.pos, ['step','wakeTrail','palm'].includes(key) ? 2 : 3);
  }
  pickup() {
    this.delayedUntil = this.time + 24;
    this.ready = Math.max(this.time + 4, this.ready);
    this.cancel();
  }
  // 가시 연출은 빈 공간과 시야를 동시에 검사한다. 경로가 막혀 있으면 이번 후보를 포기한다.
  locate(spec) {
    const { player: p, lv, entity: e } = this;
    const [lo, hi] = spec.range;
    if (spec.id === 'lastStep' && this.game.levelIndex === 0 && this.lastPrint) {
      const { x, z } = this.lastPrint;
      if (Math.hypot(x - p.pos.x, z - p.pos.z) < 3) return { x, z };
    }
    if (spec.gaze === 'unseen') return lv.seat?.position;
    if (spec.gaze === 'entity') return e.pos.clone();
    if (spec.gaze === 'lamps') {
      const lamps = lv.lamps
        .filter((f) => {
          const d = Math.hypot(f.x - p.pos.x, f.z - p.pos.z);
          return f.state === 1 && d >= lo && d <= hi && lv.lineOfSight(p.pos.x, p.pos.z, f.x, f.z);
        })
        .sort((a, b) => Math.hypot(b.x - p.pos.x, b.z - p.pos.z) - Math.hypot(a.x - p.pos.x, a.z - p.pos.z))
        .slice(-5);
      return lamps.length > 1 ? { ...lamps[0], lamps } : null;
    }
    const half = Math.atan(Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.aspect);
    for (let i = 0; i < 26; i++) {
      let delta = rand(-0.58, 0.58);
      if (spec.gaze === 'back') delta += Math.PI;
      if (spec.gaze === 'wall') delta = rand(-Math.PI, Math.PI);
      if (spec.gaze === 'edge') delta = half * rand(0.78, 0.94) * (Math.random() < 0.5 ? -1 : 1);
      const a = p.yaw + delta,
        d = rand(lo, hi);
      const x = p.pos.x - Math.sin(a) * d,
        z = p.pos.z - Math.cos(a) * d;
      if (!lv.wrap && (x < 0.35 || z < 0.35 || x > lv.S * lv.W - 0.35 || z > lv.S * lv.H - 0.35)) continue;
      if (spec.gaze === 'wall' && lv.lineOfSight(p.pos.x, p.pos.z, x, z)) continue;
      if (['visible', 'edge', 'water'].includes(spec.gaze)) {
        if (Math.abs(p.pitch) > 0.8 || lv.hitsCollider(x, z, 0.44) || !lv.lineOfSight(p.pos.x, p.pos.z, x, z)) continue;
        if (spec.gaze === 'water' && !lv.isWaterAt(x, z)) continue;
      }
      return { x, z, delta };
    }
    return null;
  }
  choose() {
    const eligible = [];
    for (const s of events) {
      if (
        !s.weight ||
        !s.levels.includes(this.game.levelIndex) ||
        this.time < s.age ||
        this.time - (this.recent[s.id] ?? -999) < s.cooldown
      )
        continue;
      if (this.entity.learning && !this.entity.active &&
          ['cross','operator','panel','splice','cut'].includes(s.id)) continue;
      if (this.tension < s.tension[0] || this.tension > s.tension[1]) continue;
      if (s.id === 'seat' && !this.seatReady) continue;
      if (s.id === 'lastStep' && (this.seatReady || this.quiet)) continue;
      if (s.id === 'lastStep' && !(this.still > 0.04 && this.still < 0.4 && this.travel > 2)) continue;
      if (s.id === 'splice' && this.time > this.delayedUntil) continue;
      if (s.id === 'mirror' && this.still > 0.3) continue;
      const recent = this.history.slice(-3);
      let w = s.weight * (recent.includes(s.id) ? 0.12 : 1);
      if (byId[recent.at(-1)]?.kind === s.kind) w *= 0.3;
      if (s.id === 'splice' || (this.turns > 1 && s.id === 'cross')) w *= 3;
      if (s.impact > 0.4) w /= 1 + Math.min(this.game.deaths, 3);
      eligible.push({ s, rank: -Math.log(1 - Math.random()) / w });
    }
    eligible.sort((a, b) => a.rank - b.rank);
    for (const { s } of eligible) if (this.force(s.id)) return;
    this.ready = this.time + rand(0.85, 2.4);
  }
  force(id) {
    const spec = byId[id];
    if (!spec?.levels.includes(this.game.levelIndex) || (id === 'pass' && !this.entity.active)) return false;
    const at = this.locate(spec);
    if (!at) return false;
    this.cancel();
    this.current = { spec, at, t: -spec.delay, travel: this.travel, n: 0 };
    this.history.push(id);
    if (this.history.length > 12) this.history.shift();
    this.last = this.recent[id] = this.time;
    this.ready =
      this.time +
      spec.delay +
      spec.duration +
      rand(9, 18) +
      (spec.impact >= 0.4 ? 12 : 0) +
      Math.min(6, this.game.deaths * 2);
    if (id === 'splice') this.delayedUntil = 0;
    if (spec.delay > 0.32 && id !== 'mirror') this.audio.cue(id === 'splice' ? 'rewind' : 'tick', at.x, at.z, 0.36);
    return true;
  }
  cancel() {
    for (const f of this.current?.at.lamps || []) f.dip = 0;
    this.stage.shadow.material.opacity = 0.53;
    this.current = null;
    this.stage.reset();
  }
  impact(k) {
    this.jolt = Math.max(this.jolt, k);
    this.vhs.setImpact(k);
  }
  act(dt) {
    const { current: c, player: p, lv, stage, entity: e } = this;
    const { spec: s, at } = c;
    if ((e.chasing || (e.active && e.dist < 4) || this.game.sim.restoring.length) && s.id !== 'pass') return this.cancel();
    if (s.id === 'splice' && c.t >= -0.05 && this.travel < c.travel + 2.3) {
      if (this.time - this.last > 10) return this.cancel();
      return;
    }
    if (s.id === 'lastStep' && !this.still) return this.cancel();
    c.t += dt;
    const t = c.t;
    if (t > s.duration) return this.cancel();
    if (t < 0) return;
    const sound = (name = s.sound, gain = 0.85, point = at) => this.audio.cue(name, point.x, point.z, gain);
    if (s.id === 'seat' && !c.began) {
      if (!this.seatReady) return this.cancel();
      lv.seat.rotation.y += Math.PI;
      lv.scuffs.visible = true;
      this.seatSeen = false;
    }
    if (!c.began) {
      c.began = true;
      if (s.id === 'lastStep' && this.game.levelIndex === 0) sound('sole');
      else if (s.id !== 'panel' && s.id !== 'relay') sound();
      this.caption(s.label, at);
      if (s.id !== 'panel') this.impact(s.impact);
    }
    const { x, z } = at;
    const k = t / s.duration;
    const { figure, tile, shadow, page, steam } = stage;
    if (s.id === 'cross' || s.id === 'operator') {
      const edge = s.id === 'cross';
      const yaw = Math.atan2(p.pos.x - x, p.pos.z - z);
      const turn = Math.abs(angle(p.yaw - yaw));
      if ((edge && turn < Math.abs(at.delta) * 0.77) || Math.hypot(x - p.pos.x, z - p.pos.z) < 3.2)
        return this.cancel();
      if (!edge && turn > 1.2 && !c.turned) {
        c.turned = true;
        const nx = x + Math.sin(yaw) * 1.45,
          nz = z + Math.cos(yaw) * 1.45;
        if (!lv.hitsCollider(nx, nz, 0.35) && lv.lineOfSight(x, z, nx, nz)) Object.assign(at, { x: nx, z: nz });
      }
      const offset = edge ? -Math.sign(at.delta) * 1.3 * k : 0;
      const ox = x + Math.cos(yaw) * offset,
        oz = z - Math.sin(yaw) * offset;
      if (lv.hitsCollider(ox, oz, 0.16)) return this.cancel();
      shadow.visible = figure.visible = true;
      figure.position.set(ox, edge ? 0.08 * Math.sin(k * 6) : 0, oz);
      figure.rotation.set(0, yaw, edge ? -0.18 * offset : -0.05);
      shadow.position.set(ox, 0.016, oz);
    } else if (s.id === 'panel' || s.id === 'sheet') {
      const sheet = s.id === 'sheet',
        m = sheet ? page : tile;
      const end = sheet ? 2.5 : 0.8;
      const f = clamp(t / end);
      m.visible = shadow.visible = true;
      m.position.set(
        x + (sheet ? 0.36 * Math.sin(f * 10) : 0),
        0.026 + (lv.wallH - 0.09) * (1 - (sheet ? f : f * f)),
        z,
      );
      m.rotation.set(
        sheet ? 1.57 * f + 0.5 * Math.sin(f * 12.56) : 0.45 * Math.sin(f * Math.PI),
        0.23 + 0.42 * f,
        0.19 * (1 - f),
      );
      if (!sheet && t > end) {
        m.position.y += 0.12 * Math.max(0, 1 - (t - end) * 4) * Math.abs(Math.sin((t - end) * 18));
        if (!c.hit) {
          c.hit = true;
          sound();
          this.impact(s.impact);
        }
      }
      m.position.y -= 0.25 * clamp(t - s.duration + 1);
      shadow.position.set(m.position.x, 0.01, z);
      shadow.material.opacity = 0.5 * f * (1 - clamp(t - s.duration + 1));
    } else if (s.id === 'relay') {
      at.lamps.forEach((l, i) => {
        const local = t - i * 0.23;
        l.dip = clamp(local * 9) * clamp((1.45 - local) * 3) * (this.settings.reduceFlash ? 0.18 : 0.94);
        if (local >= 0 && c.n === i) {
          sound('tick', 0.55, l);
          c.n++;
        }
      });
    } else if (s.id === 'vent') {
      steam.visible = true;
      steam.children.forEach((o, i) => {
        const v = (t * 0.85 + i / 10) % 1;
        o.position.set(x + 0.55 * Math.sin(17 * i) * v, lv.wallH - 0.35 - v * 2.65, z + 0.5 * v);
        o.scale.setScalar(0.22 + v * 1.85);
        o.material.opacity = 0.43 * Math.sin(Math.PI * v) * Math.sin(k * Math.PI);
      });
    } else if (s.id === 'wake' && t >= c.n * 0.45 && c.n < 3) {
      lv.ripple(x, z, 1.3, 0.68);
      if (c.n++) sound('drip', 0.43);
    } else if (['crawl', 'mirror', 'drain'].includes(s.id) && t > (c.n + 1) * 0.42 && c.n < 2) {
      c.n++;
      sound(s.sound, 0.63, { x: x + Math.cos(p.yaw) * c.n * 0.9, z: z - Math.sin(p.yaw) * c.n * 0.9 });
    }
  }
  update(dt) {
    this.time += dt;
    this.sample(dt);
    const seat = this.lv.seat?.position;
    if (seat) {
      const p = this.player,
        dx = seat.x - p.pos.x,
        dz = seat.z - p.pos.z;
      const distance = Math.hypot(dx, dz);
      const facing = (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / distance;
      // 등받이가 실제 화면 안에 있어야 한다. 광선은 의자 자체 충돌체 앞에서 끊는다.
      const lift = Math.atan2(.74 - this.camera.position.y, distance);
      const looking = distance > .55 && distance < 8 && facing > .85 &&
        Math.abs(lift - p.pitch) < .92 * this.camera.fov * Math.PI / 360 &&
        visible(this.lv, p.pos, { x: seat.x - dx * .52 / distance, z: seat.z - dz * .52 / distance }, distance - .52);
      this.seatLook = looking ? this.seatLook + dt : 0;
      if (this.seatLook >= .09) this.seatSeen = true;
      this.seatReady = this.seatSeen && facing < -0.2 && distance > 1.3 && distance < 10;
    }
    if (this.stopCaption && !this.entity.observed) {
      this.captionUntil = 0;
      this.stopCaption = false;
    }
    if (this.el.textContent && (!this.settings.captions || this.time > this.captionUntil)) this.el.textContent = '';
    if (this.current) this.act(dt);
    else if (
      this.time > this.ready &&
      !this.entity.shedReady && !this.player.focused &&
      this.tension < 60 &&
      this.time - this.chased > 10 &&
      (!this.entity.active || this.entity.dist > 6) &&
      !this.game.sim.restoring.length &&
      !this.game.target
    ) {
      // 확률 검사를 시간에 대해 정규화. 멈춘 직후에는 한 걸음의 잔향을 우선한다.
      const stopped = this.still > .05 && this.still <= .05 + dt && this.travel > 2;
      if (this.game.levelIndex === 0 && stopped && !this.seatReady && this.tension <= 48 &&
          this.time - (this.recent.lastStep ?? -99) >= 32 && !this.quiet && Math.random() < .72) {
        this.force('lastStep');
      } else if (
        this.seatReady ||
        stopped ||
        Math.random() < dt * (this.time - this.last > 26 ? 2 : 0.55)
      )
        this.choose();
    }
    this.hush = Math.max(0, this.hush - dt);
    const duck = this.current?.t < 0 ? 0.63 : 0;
    this.audio.setTension(this.tension / 100, Math.max(duck, clamp(this.hush) * 0.78));
    this.jolt *= Math.exp(-dt * 6);
    if (!this.settings.comfort)
      this.camera.rotation.z +=
        Math.sin(this.time * 33) * 0.034 * this.jolt * this.settings.shake * this.settings.impact;
  }
}
