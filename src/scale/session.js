import * as T from 'three';
import { State } from '../game/states/state.js';
import { aimPriority } from '../game/interaction.js';
import { guide } from '../game/guidance.js';
import { LEVELS } from '../data/levels/index.js';
import { $ } from '../core/dom.js';
import { Works, dist, clamp } from './works.js';
import { yard } from './yard.js';
import { dispose } from '../broadcast/shop.js';
import { WorkshopSound } from './sound.js';

const captions = {
  scratch: '아크릴에 손톱이 긁힌다',
  aim: '유리 긁힘',
  lock: '금속이 맞물린다',
  tear: '접착제가 뜯긴다',
  fix: '걸쇠 두 번',
  open: '지붕이 들린다',
  miss: '코르크 파열',
  wind: '태엽 감기',
  gear: '스프링이 풀린다',
};
function arrow(p, q) {
  const th = Math.atan2(p.pos.x - q.x, p.pos.z - q.z) - p.yaw;
  return ['↑ 앞', '↖ 왼앞', '← 왼쪽', '↙ 왼뒤', '↓ 뒤', '↘ 오른뒤', '→ 오른쪽', '↗ 오른앞'][
    ((Math.round((4 * th) / Math.PI) % 8) + 8) % 8
  ];
}
const goalNames = {
  A: '버스 차양',
  B: '운동장 회전판',
  C: '교문 장력추',
  F: '숙직실 걸쇠',
  G: '서랍 멈춤쇠',
  H: '서랍 안쪽',
};
// 거리가 아니라 조작 순서로 먼저 후보를 좁힌다.
export function nextControls(w) {
  if (w.goal === 'A') return [{ x: 42, z: 95, name: goalNames.A }];
  if (w.goal === 'H') return [{ x: 42, z: 7, name: goalNames.H }];
  if (w.goal === 'F' && w.release) return w.hook ? [] : [w.sight];
  const controls = w.controls.filter(k => w.available(k));
  if (w.goal === 'C' && !w.taut) {
    const first = w.dials.findIndex((v, i) => v !== w.marks[i]);
    return controls.filter(k => k.kind === 'dial' && k.i === first);
  }
  if (w.goal === 'G' && w.mass !== 50) {
    // 다섯 분동의 조합 중 현재 상태에서 가장 적게 바꿔 50g이 되는 것만 안내한다.
    let changes = [];
    for (let mask = 1; mask < 1 << w.shims.length; mask++) {
      const mass = w.shims.reduce((sum, v, i) => sum + (mask & (1 << i) ? v : 0), 0);
      if (mass !== 50) continue;
      const diff = controls.filter(k => k.kind === 'shim' && w.weights.has(k.i) !== !!(mask & (1 << k.i)));
      if (!changes.length || diff.length < changes.length) changes = diff;
    }
    return changes;
  }
  if (w.goal === 'F') return controls.filter(k => k.kind === 'hook');
  if (!w.socket) return controls.filter(k => k.kind === 'set');
  const kind = w.armed ? 'wind' : w.goal === 'G' ? 'pull' : 'set';
  return controls.filter(k => k.id === w.select && k.kind === kind);
}

const msgs = {
  fix: '고정됨  /  통로 개방',
  miss: '핀이 원을 벗어났다',
  late: '두 홈이 어긋났다',
  bus: '태엽이 풀렸다 · 재발진 가능',
  block: '차양이 막았다',
  open: '오른쪽 측면이 열렸다',
  rewind: '장력이 풀렸다',
  tear: '지붕이 벗겨진다',
};
export class Scale {
  constructor(game, theme, seed) {
    Object.assign(this, {
      game,
      theme,
      seed,
      root: new T.Group(),
      fraction: 0,
      noise: 0,
      tension: 0,
      band: '축척',
      until: 0,
    });
    this.w = new Works(seed, (id, q) => this.event(id, q));
    this.grid = this.w.grid;
    this.view = yard(this);
  }
  get colliders() {
    return this.w.colliders;
  }
  groundAt() {
    return 0;
  }
  isWaterAt() {
    return false;
  }
  updateView() {}
  mount() {
    const g = this.game,
      { player: p, lights, audio, hud } = g;
    g.hud.card.style.animationDuration = '1.4s';
    g.stage.scene.add(this.root);
    g.stage.setAir(this.theme.fog);
    g.camera.far = 210;
    g.camera.updateProjectionMatrix();
    lights.hemi.color.set(0xb2d1d9);
    lights.hemi.groundColor.set(0x976246);
    lights.hemi.intensity = 0.94;
    lights.lights.forEach((l) => (l.intensity = 0));
    p.reset(42, 98.35, 0);
    p.lit = 0.8;
    p.hand.visible = true;
    p.update(0, 0, this);
    if (g.entity) g.stage.scene.remove(g.entity.mesh);
    g.roster.current = { mesh: this.root, cfg: this.theme.entity, active: true, dist: 8, state: 'patrol' };
    audio.hush();
    audio.beds.drone.fade(0, 0.05);
    audio.setTension(0);
    this.sound = new WorkshopSound(audio.mixer);
    g.fx.stress = g.fx.hold = 0;
    hud.levelCode(this.theme.code);
    hud.objective('통학 버스를 지켜봐라');
    $('cue').textContent = '';
    this.view.update();
    this.hide = () => {
      if (document.hidden && g.level === this) g.state.pause();
    };
    document.addEventListener('visibilitychange', this.hide);
  }
  listen() {
    const m = this.game.audio.mixer;
    m.listen(this.game.camera);
    m.tidy();
  }
  dispose() {
    document.removeEventListener('visibilitychange', this.hide);
    this.game.hud.card.style.animationDuration = '';
    this.sound.dispose();
    this.view.dispose();
    dispose(this.root);
    const c = this.game.camera;
    c.far = 80;
    c.updateProjectionMatrix();
    $('scale-end')?.remove();
    $('cue').textContent = '';
  }
  event(id, q) {
    const { game: g, w } = this;
    this.sound.play(id, q, !!w.shelter(g.player.pos));
    if (
      g.settings.captions &&
      captions[id] &&
      (w.now >= this.until || id === 'lock' || (id === 'aim' && w.hand.target === 'player') || id === 'tear' || id === 'fix')
    ) {
      $('cue').textContent = arrow(g.player, q) + ' · ' + captions[id];
      this.until = w.now + 73;
    }
    if (msgs[id] && (id !== 'miss' || w.armed)) {
      g.hud.message(id === 'fix' && w.goal === 'B' ? '버스가 지나간 자리에 핀이 남았다' : msgs[id], 2.1);
      if (id === 'fix') this.since = w.now;
    }
    if ((id === 'miss' || id === 'late') && w.armed) this.missed = true;
    if (id === 'fix') this.missed = false;
    if (['fix', 'miss', 'catch', 'open'].includes(id) && !g.settings.reduceFlash) g.fx.kick(0.17);
    if (g.test)
      (this.trace ??= []).push([w.now, id, +q.x.toFixed(3), +q.z.toFixed(3), w.hand.target, w.hand.id]);
  }
  nearest() {
    const p = this.game.player,
      w = this.w;
    if (
      w.aligned(p.pos) &&
      Math.abs(p.pitch) < 0.51 &&
      ((p.pos.x - 42) * Math.sin(p.yaw) + (p.pos.z - 31.5) * Math.cos(p.yaw)) /
        Math.hypot(p.pos.x - 42, p.pos.z - 31.5) >
        0.93
    )
      return w.sight;
    let best,
      bestAim = 0,
      score = Infinity;
    for (const k of w.controls) {
      if (!w.available(k)) continue;
      const d = dist(k, p.pos),
        cos = ((p.pos.x - k.x) * Math.sin(p.yaw) + (p.pos.z - k.z) * Math.cos(p.yaw)) / d;
      if (d > 1.95 || cos < 0.28) continue;
      const aim = aimPriority(cos);
      const candidate = d - 0.55 * cos;
      if (aim < bestAim || (aim === bestAim && score <= candidate)) continue;
      let clear = true;
      for (let i = 0.15; i < d - 0.51; i += 0.1)
        if (
          this.colliders.hits(p.pos.x + ((k.x - p.pos.x) * i) / d, p.pos.z + ((k.z - p.pos.z) * i) / d, 0.025)
        )
          clear = false;
      if (clear) {
        best = k;
        bestAim = aim;
        score = candidate;
      }
    }
    return best;
  }
  use() {
    const k = this.nearest();
    if (!k) return this.scan();
    const msg = this.w.use(k);
    this.game.player.reach();
    if (msg) this.game.hud.message(msg, 2);
  }
  scan() {
    const { game: g, w } = this, p = g.player;
    const say = text => g.hud.message(text, 2.7);
    const wait = '차양 안에서 버스가 핀을 유도할 때까지 기다리세요';
    if (w.goal === 'F' && w.hook) return say('지붕이 들릴 때까지 기다리세요');
    if (w.goal !== 'A' && w.socket && w.armed && (w.pending || (w.bus.speed && !w.bus.route)))
      return say('발진 중  ·  차양 아래에서 핀을 기다리세요');

    const goals = nextControls(w);
    const hint = guide(this, p, goals, null, (k, dir) => k.name + '  ·  ' + dir);
    if (!hint) return say('통로가 열리는지 확인하세요');
    const k = hint.goal;
    say(() => {
      if (w.goal === 'A' && w.started && w.shelter(p.pos)) return wait;
      if (k.kind === 'sight' && w.aligned(p.pos)) {
        return this.nearest()?.kind === 'sight' ? '[E] 지붕 고리 세우기' :
          '중앙 걸쇠를 보세요  ·  ' + arrow(p, { x: 42, z: 31.5 });
      }
      const text = this.nearest() === k ? '[E] ' + k.name : hint.read();
      return k.kind === 'shim' ? text + (w.weights.has(k.i) ? ' · 빼기' : ' · 걸기') : text;
    });
  }
  hints() {
    const { game: g, w } = this,
      h = w.hand,
      p = g.player,
      k = this.nearest(),
      safe = w.shelter(p.pos);
    if (safe) this.last = goalNames[w.goal] + ' 차양';
    const ready = w.socket && w.stroke > 0.936,
      late = w.now - (this.since || 0) > 1080;
    const next =
      w.goal === 'C' && !w.taut
        ? '교문 · 세 바늘을 홈에 맞춰라'
        : w.goal === 'G' && w.mass !== 50
          ? '분동 평형   ' + w.mass + ' / 50 g'
          : w.goal === 'F' && !w.hook
            ? (w.done.D ? 'D 외곽 차양' : 'E 접이식 육교') + ' → 숙직실'
            : w.goal === 'G' && w.socket && !w.armed
              ? '서랍을 당겨라'
              : goalNames[w.goal];
    const stage =
      w.release && !w.hook
        ? '검수선 · 반원을 겹쳐라'
        : w.goal === 'A'
          ? '태엽 버스를 따라가라'
          : w.done.F && w.goal === 'G'
            ? '절단면 · ' + next
            : next;
    g.hud.objective(stage + '   [V]');
    let help = ready
      ? '◎ 정렬 · 핀을 유도하라'
      : w.hook && !w.done.F
        ? '숙직실 · 접착제가 늘어난다'
        : late || this.missed
          ? '원으로 걸어가거나 차양 아래서 태엽을 감아라'
          : safe
            ? '▰ 차양 아래'
            : '';
    if (w.goal === 'A') help = '차양 아래 · 버스를 지켜봐라';
    if (w.goal === 'F' && !w.hook) help = safe ? '▰ 차양 아래' : '회수 중에 건너라';
    if (w.goal === 'G' && w.mass === 50 && !w.socket) help = '양쪽 멈춤쇠 중 하나를 선택하라';
    if (w.goal === 'C' && w.taut && !w.socket) help = '처마와 육교 중 한 쪽에 장력을 걸어라';
    if (w.goal === 'B' && !w.armed) help = '운동장 손잡이로 회전판을 풀어라';
    if (w.goal === 'H') help = '열린 서랍 안으로';
    if (w.goal === 'C' && !w.taut) help = '중앙 장력계 · 오른쪽 축은 반대로 돈다';
    if (w.goal === 'G' && w.mass !== 50) help = '분동을 걸거나 빼서 50 g을 맞춰라';
    if (w.release && !w.hook) {
      const dx = w.sight.x - p.pos.x;
      help = w.aligned(p.pos)
        ? '◎ 중앙 걸쇠를 바라보라'
        : '검수선 ' + arrow(p, w.sight) + ' · 두 반원을 겹쳐라';
      if (Math.abs(dx) < 1.35 && p.pos.z > 33.3 && !w.aligned(p.pos))
        help = '발밑 황동 십자에 서라 · 중앙을 바라보라';
    }
    if (w.hook && !w.done.F) help = '지붕을 쥔 동안 핀을 놓는다';
    if (k) help = '[E] ' + k.name + (k.kind === 'shim' ? (w.weights.has(k.i) ? ' 빼기' : ' 걸기') : '');
    if (w.pending) help = safe ? '태엽 감김 · 차양 안에 머물러라' : '태엽 감김 · 차양으로';
    if (h.state === 'aim' && h.target === 'player') help = '◌ 따라온다 · 멈추면 조준이 풀린다';
    if (h.state === 'fall') {
      const r = dist(p.pos, h.lock);
      if (!safe && r < 1.45) {
        let best = -1,
          q;
        for (let i = 0; i < 8; i++) {
          const x = Math.sin((i * Math.PI) / 4),
            z = Math.cos((i * Math.PI) / 4);
          const t = { x: p.pos.x + 1.2 * x, z: p.pos.z + 1.2 * z };
          const score = dist(t, h.lock) + 0.15 * (p.vel.x * x + p.vel.y * z);
          if (
            score > best &&
            [0.3, 0.6, 0.9, 1.2].every((a) => !w.colliders.hits(p.pos.x + a * x, p.pos.z + a * z, 0.33))
          ) {
            best = score;
            q = t;
          }
        }
        help = '⊗ 확정   ' + (q ? arrow(p, q) : '') + '  피하라';
      } else if (!k) help = '⊗ ' + arrow(p, h.lock) + ' · 지점 확정';
    }
    if (w.now > this.until) $('cue').textContent = '';
    g.hud.prompt(help);
  }
  step() {
    const { game: g, w } = this,
      p = g.player,
      x = p.pos.x,
      z = p.pos.z;
    g.input.mouse.update(1 / 60);
    const step = p.update(1 / 60, g.levelT, this);
    if (step) this.sound.play('step', p.pos, !!w.shelter(p.pos));
    this.noise = Math.max(step, this.noise - 1 / 60);
    w.step({ x: p.pos.x, z: p.pos.z, crouch: p.crouch }, Math.hypot(x - p.pos.x, z - p.pos.z) * 60);
    g.levelT = w.now / 60;
    g.tape.elapsed += 1 / 60;
    g.entity.state = w.hand.state;
    g.entity.dist = dist(w.hand, p.pos);
    if (w.finish) {
      this.view.update();
      g.go('scaleEnd');
      return;
    }
    this.hints();
  }
}
class TapeState extends State {
  recording = true;
  controllable = true;
  pause() {
    if (!this.done) this.game.go('paused', this.game.mode, true);
  }
  leave() {
    this.game.hud.prompt('');
  }
}
export class ModelState extends TapeState {
  playable = true;
  update(dt) {
    const g = this.game,
      l = g.level;
    l.fraction += dt * 60;
    while (l.fraction >= 1 - 1e-8 && g.state === this) {
      l.fraction--;
      l.step();
    }
    if (g.state !== this) return;
    l.view.update();
    g.fx.fade = Math.min(1, g.fx.fade + dt * 1.6);
    const h = l.w.hand;
    g.fx.stress = h.state === 'fall' && !l.w.shelter(g.player.pos)
      ? .19 * clamp((2.2 - dist(g.player.pos, h.lock)) / 1.45) : 0;
    g.fx.show();
    g.hud.update(dt, g.player, g.tape.elapsed, l.noise);
  }
  key(k) {
    const g = this.game;
    if (k === 'KeyE') g.level.use();
    if (k === 'KeyV') g.level.scan();
    if (k === 'KeyF') g.player.flashlight.toggle();
  }
}
export class ModelEnd extends TapeState {
  enter(resume) {
    if (resume) return;
    const g = this.game,
      l = g.level;
    this.dead = l.w.finish === 'dead';
    this.t = 0;
    this.done = false;
    g.player.keys.clear();
    g.player.hand.visible = false;
    g.player.flashOn = false;
    g.player.spill.intensity = g.player.flashlight.beam.intensity = 0;
    $('cue').textContent = '';
    g.hud.objective('');
    g.fx.stress = 0;
    this.start = g.camera.position.clone();
    if (this.dead) {
      g.progress.markSeen(5);
      g.tape.deaths++;
      l.reason = (l.last || '운동장') + ' · 확정된 핀 아래에 남았다. 멎은 점에서 벗어나라.';
    } else {
      g.progress.recordClear(5, g.levelT, LEVELS.length);
      l.sound.play('open', g.player.pos);
      l.sound.fade();
    }
    g.stage.scene.fog.far = 260;
    l.view.outside();
  }
  update(dt) {
    if (this.done) return;
    const g = this.game,
      l = g.level,
      c = g.camera;
    this.t += dt;
    const t = this.t,
      still = g.settings.comfort;
    if (this.dead) {
      const a = clamp((t - 0.42) / 1.56),
        u = still ? +(a > 0.52) : a * a * (3 - 2 * a);
      const h = l.w.hand;
      if (t > 0.42) {
        c.position.lerpVectors(this.start, new T.Vector3(42, 66, 106), u);
        c.lookAt(42, 0, 48);
      }
      h.x = c.position.x;
      h.z = c.position.z;
      h.y = c.position.y - 0.95 - 0.73 * clamp(t / 0.36);
      l.view.update(clamp(t / 0.44));
      if (t > 2.05) {
        const o = l.view.label;
        o.visible = true;
        o.quaternion.copy(c.quaternion);
        o.position
          .set(0.59 * (1 - clamp((t - 2.05) * 2)), 0, -0.15)
          .applyQuaternion(c.quaternion)
          .add(c.position);
      }
      if (t > 2.78) return g.go('dead');
    } else if (t >= 1.37 && t < 3.53) {
      c.position.set(42, 72, 110 + (still ? 0 : (t - 1.37) * 5));
      c.lookAt(42, 1, 51);
    } else if (t >= 3.53) {
      c.position.set(43.13, 1.06, 8.65);
      c.lookAt(42.36, 0.51, 7.05);
    }
    g.fx.fade = clamp((this.dead ? 2.78 : 5) - t < 0.33 ? ((this.dead ? 2.78 : 5) - t) * 3 : 1);
    g.fx.show();
    g.hud.update(dt, g.player, g.tape.elapsed, 0);
    if (!this.dead && t >= 5 - 1e-7) {
      this.done = true;
      g.input.unlock();
      g.hud.show(false);
      const el = document.createElement('section');
      el.className = 'screen';
      el.id = 'scale-end';
      el.innerHTML =
        '<div class="panel"><h2>■ 인출 완료</h2><p class="sub">05　축척 1:50　 /　 96–1015</p><p class="story">탈출 ' +
        Math.round(g.levelT) +
        '초　·　최고 ' +
        g.progress.best[5] +
        '초</p><button class="btn">◀◀ 다시 녹화　[R]</button><button class="btn ghost">테이프 선택　[Enter]</button></div>';
      document.body.append(el);
      el.querySelector('.btn').onclick = () => this.key('KeyR');
      el.querySelector('.ghost').onclick = () => this.key('Enter');
    }
  }
  key(k) {
    const g = this.game;
    if (this.dead && k === 'KeyR') return g.states.dead._retry();
    if (!this.done) return;
    if (k === 'KeyR') g.record(5, g.level.seed);
    if (k === 'Enter') {
      g.go('title');
      g.menu.show('tapes');
    }
  }
}
