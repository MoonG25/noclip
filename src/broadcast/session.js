import * as T from 'three';
import { State } from '../game/states/state.js';
import { $ } from '../core/dom.js';
import { createPlan, distance } from './plan.js';
import { Link, timing, ticks } from './link.js';
import { build } from './world.js';
import { dispose } from './shop.js';
import { StudioAudio } from './audio.js';
import { LEVELS } from '../data/levels/index.js';
import { Feeds } from './feeds.js';

const dt = 1 / timing.hz;
function direction(player, q) {
  const th = Math.atan2(player.pos.x - q.x, player.pos.z - q.z) - player.yaw;
  return ['↑ 앞', '↖ 왼쪽 앞', '← 왼쪽', '↙ 왼쪽 뒤', '↓ 뒤', '↘ 오른쪽 뒤', '→ 오른쪽', '↗ 오른쪽 앞'][
    ((Math.round((4 * th) / Math.PI) % 8) + 8) % 8
  ];
}
export class Broadcast {
  constructor(game, theme, seed) {
    this.game = game;
    this.theme = theme;
    this.seed = seed;
    this.plan = createPlan(seed);
    this.grid = this.plan.grid;
    this.root = new T.Group();
    this.link = new Link();
    this.feeds = new Feeds(this);

    this.view = build(this);
    this.trace = game.test ? [] : null;
    this.band = '송출';
    this.fraction = this.noise = this.captionUntil = this.tension = 0;
    this.speakers = this.feeds.screens.children
      .filter((m) => m.userData.feed !== 'input')
      .map((m) => m.position);
  }
  get colliders() {
    return this.plan.colliders;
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
      { stage, player, lights, hud, fx, audio } = g;
    stage.scene.add(this.root);
    stage.setAir(this.theme.fog);
    lights.hemi.color.set(0x98b2ca);
    lights.hemi.groundColor.set(0x705445);
    lights.hemi.intensity = 0.45;
    player.reset(this.plan.spawn.x, this.plan.spawn.z, 0);
    player.lit = 0.73;
    player.update(0, 0, this);
    g.roster.enter(this);
    audio.hush();
    audio.beds.drone.fade(0, 0.04);
    audio.setTension(0);
    fx.stress = fx.hold = 0;
    hud.levelCode('LEVEL 4');
    hud.objective('비상구까지 도망쳐라');
    $('cue').textContent = '';
    this.audio = new StudioAudio(g);
    hud.message('큐맨은 7초 전의 너를 본다', 4);
    this.capture(0);
    this.view.apply(this.link.input, g.camera.position, false);
    this.hide = () => {
      if (document.hidden && ['air', 'cut', 'signOff'].includes(g.mode)) g.state.pause();
    };
    document.addEventListener('visibilitychange', this.hide);
  }
  listen() {
    const g = this.game,
      m = g.audio.mixer;
    m.listen(g.camera);
    m.tidy();
  }
  dispose() {
    document.removeEventListener('visibilitychange', this.hide);

    this.audio.dispose();
    this.feeds.dispose();
    dispose(this.root);
    this.game.entity.plan = null;
    $('cue').textContent = '';
    $('broadcast-end')?.remove();
  }
  caption(text, p) {
    // 장갑의 현재 방향은 회피 안내에서 계속 갱신한다. 같은 화면에 과거 방향을 남기지 않는다.
    $('cue').textContent = p ? text + '  ·  ' + direction(this.game.player, p) : text;
    this.captionUntil = this.link.now + ticks(1.3);
  }
  capture(step) {
    const { player: p, entity: e } = this.game,
      { link: l } = this;
    const pose = {
      x: p.pos.x,
      z: p.pos.z,
      yaw: p.yaw,
      pitch: p.pitch,
      crouch: p.crouch,
      phase: p.bob,
      walk: Math.min(1, p.vel.length() / 2.6),
      flash: p.flashOn,
    };
    const cam = this.plan.channel(pose, l.camera);
    this.visible = cam >= 0;
    if (this.visible) l.camera = cam;
    return l.record(
      { p: pose, e: e.pose(), closed: !!this.closed, sound: step && this.visible ? 'step' : null },
      this.visible,
    );
  }
  scan() {
    const { game: g, plan } = this;
    const q = plan.path(g.player.pos, plan.finish, 0.255).find((p) => distance(g.player.pos, p) > 0.8);
    if (q) g.hud.message('비상구  ·  ' + direction(g.player, q), 1.7);
  }
  hints() {
    const { link: l, game: g } = this,
      e = g.entity;
    let alert = '';
    if (e.contact) {
      alert = '흰 장갑  ·  ' + direction(g.player, e.pos) + '   옆으로 꺾어라';
    } else if (e.state === '헛손질') alert = '장갑이 빗나갔다';
    else if (e.active && !e.cool && e.speed > 0 && e.dist < 5 && this.plan.clear(e.pos, g.player.pos))
      alert = '구두 소리  ·  ' + direction(g.player, e.pos);
    else if (l.output?.seen) alert = '●  송출  −7초    CAM ' + String(l.output.camera + 1).padStart(2, '0');
    else if (this.visible) alert = '●  촬영 중';
    if (this.lastPrompt !== alert) {
      g.hud.prompt(alert);
      this.lastPrompt = alert;
    }
    if (l.now === this.captionUntil + 1) $('cue').textContent = '';
  }
  step() {
    const { game: g, link: l, audio: a, plan } = this,
      { player: p, entity: e } = g;
    l.advance();
    g.levelT = l.now * dt;
    g.tape.elapsed += dt;
    g.input.mouse.update(dt);
    const step = p.update(dt, g.levelT, this);
    this.noise = Math.max(step, this.noise - dt);
    if (step) a.sound('step', p.pos);
    const clue = this.capture(step);
    if (l.output?.sound) {
      const speaker = this.speakers.reduce((u, v) => (distance(u, p.pos) < distance(v, p.pos) ? u : v));
      if (distance(speaker, p.pos) < 8) a.sound(l.output.sound, speaker, true);
    }
    if (clue && !this.seen) {
      this.seen = true;
      a.sound('relay', e.pos);
      a.sound('seat', { x: plan.X(9.5), z: 32.35 });
      g.hud.message('송출 시작   /   −7초', 1.8);
    }
    const before = e.state;
    e.update(l.now, clue, (id, where) => {
      a.sound(id, where);
      if (plan.visible(l.camera, { ...where, crouch: 0 })) l.input.sound ??= id;
    });
    const escaped = p.pos.x >= 67.25 && p.pos.z > 36 && p.pos.z < 40;
    const caught = e.touch(p.pos, escaped, a.sound);
    if (this.trace && (before !== e.state || caught || escaped || l.now % 30 === 0))
      this.trace.push([
        l.now,
        escaped ? '퇴실' : caught ? '포획' : e.state,
        p.pos.x,
        p.pos.z,
        e.pos.x,
        e.pos.z,
        l.output?.tick,
        clue?.camera,
        e.contact,
      ]);
    l.input.e = e.pose();
    if (escaped) return g.go('signOff');
    if (caught) return g.go('cut');
    // 심박만 현재의 차폐를 반영한다. 큐맨의 길 찾기는 송출 장면만 사용한다.
    let close = e.active ? Math.max(0, 1 - e.dist / 12) : 0;
    if (close && !plan.clear(e.pos, p.pos)) close *= .32;
    if (e.cool) close *= .22;
    this.tension += (close - this.tension) * 0.062;
    a.pulse(this.tension, l.now);
    this.hints();
  }
  present(delta) {
    const g = this.game;
    g.entity.syncMesh();
    this.view.apply(this.link.input, g.camera.position, false);
    g.fx.fade = Math.min(1, g.fx.fade + delta * 1.4);
    g.fx.stress = g.entity.contact ? 0.33 : this.tension * 0.19;
    g.fx.show();
    g.hud.update(delta, g.player, g.tape.elapsed, this.noise);
  }
}

class TapeState extends State {
  controllable = true;
  pause() {
    this.game.go('paused', this.game.mode, true);
  }
}
export class AirState extends TapeState {
  playable = true;
  recording = true;
  update(delta) {
    const g = this.game,
      lv = g.level;
    lv.fraction += delta * timing.hz;
    while (lv.fraction >= 1 - 1e-8 && g.state === this) {
      lv.fraction--;
      lv.step();
    }
    if (g.state === this) lv.present(delta);
  }
  key(code) {
    const { player: p, level: lv } = this.game;
    if (code === 'KeyV') lv.scan();
    if (code === 'KeyF') {
      p.flashlight.toggle();
      lv.audio.sound('press', p.pos);
    }
  }
  leave() {
    this.game.level.lastPrompt = null;
    this.game.hud.prompt('');
  }
}
export class CutState extends TapeState {
  recording = true;
  enter(resume) {
    if (resume) return;
    const g = this.game;
    this.t = 0;
    g.hud.prompt('');
    g.progress.markSeen(4);
    g.tape.deaths++;
    g.player.keys.clear();
    g.player.hand.visible = false;
    g.level.audio.mute();
    g.level.audio.sound('cut', g.player.pos);
    g.hud.message('헤드셋  /  “끝.”', 1.6);
    $('cue').textContent = '';
  }
  update(delta) {
    const g = this.game,
      lv = g.level;
    this.t += delta;
    if (this.t >= 0.31 && !lv.audio.requested) lv.audio.endLine();
    const q = Math.min(1, this.t / 0.67);
    lv.feeds.sheet.visible = this.t < 0.86;
    lv.feeds.sheet.position.set((1 - q) * 0.53, 0.38 * (1 - q), -0.55 + 0.456 * q);
    lv.feeds.sheet.rotation.z = 0.22 * (1 - q);
    const e = g.entity;
    e.rig.apply({ ...e.pose(), attack: q });
    g.hud.update(delta, g.player, g.tape.elapsed, 0);
    if (this.t > 2.55) g.go('dead');
  }
  key(code) {
    if (code === 'KeyR') this.game.states.dead._retry();
  }
}
export class SignOff extends TapeState {
  recording = true;
  enter(resume) {
    if (resume) return;
    const g = this.game;
    this.t = 0;
    this.live = true;
    this.drag = false;
    this.escapeTick = g.level.link.now;
    g.level.closed = true;
    g.hud.prompt('');
    g.progress.recordClear(g.levelIndex, g.levelT, LEVELS.length);
    g.player.keys.clear();
    g.player.hand.visible = false;
    g.level.audio.mute();
    g.hud.message('송출 잔량  /  ' + timing.delay + '초', 2);
    $('cue').textContent = '';
  }
  update(delta) {
    if (!this.live) return;
    const g = this.game,
      lv = g.level;
    this.t += delta;
    const stop = timing.delay;
    lv.fraction += delta * timing.hz;
    while (lv.fraction >= 1 - 1e-8) {
      lv.fraction--;
      lv.link.advance();
      lv.capture(0);
    }
    if (lv.link.now - this.escapeTick >= timing.delay * timing.hz) {
      // 정규 송출이 끊긴 뒤의 독립 컷
      if (!this.drag) {
        this.drag = true;
        lv.audio.sound('scrape', g.player.pos, true);
        g.hud.message('수신 4   /   출연 3', 2.9);
      }
      lv.view.mic.position.x = lv.plan.side * Math.min(1.07, (this.t - stop) * 0.72);
    }
    g.hud.update(delta, g.player, g.tape.elapsed, 0);
    if (this.t >= stop + 3.35) {
      this.live = false;
      g.hud.show(false);
      g.input.unlock();
      const end = document.createElement('section');
      end.className = 'screen';
      end.id = 'broadcast-end';
      end.innerHTML =
        '<div class="panel"><h2>■ 송출 종료</h2><p class="sub">04 심야 방송국  /  7초 지연</p><p class="story">퇴실 ' +
        Math.round(g.levelT) +
        '초　·　최고 ' +
        g.progress.best[4] +
        '초</p><button class="btn">◀◀ 다시 녹화　[R]</button><button class="btn ghost">테이프 선택　[Enter]</button></div>';
      document.body.append(end);
      end.querySelector('.btn').onclick = () => this.key('KeyR');
      end.querySelector('.ghost').onclick = () => this.key('Enter');
    }
  }
  pause() {
    if (this.live) super.pause();
  }
  key(code) {
    if (this.live) return;
    if (code === 'KeyR') this.game.record(4);
    if (code === 'Enter' || code === 'Escape') {
      this.game.go('title');
      this.game.menu.show('tapes');
    }
  }
}
