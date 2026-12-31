import * as T from 'three';
import { State } from '../game/states/state.js';
import { $ } from '../core/dom.js';
import { createPlan, distance } from './plan.js';
import { delay, Link, timing, ticks } from './link.js';
import { build } from './world.js';
import { dispose } from './shop.js';
import { StudioAudio } from './audio.js';
import { Console } from './console.js';
import { Feeds } from './feeds.js';

const labels = {
  bank: '회선 복구',
  mark: '출석 표식',
  test: '시험 송출',
  switch: '화면 전환',
  A: 'A 송신대',
  B: 'B 수신대',
  exit: '방음 전실',
  shutter: '스튜디오 A',
};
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
    this.desk = new Console(this);
    this.view = build(this);
    this.cover = 0;
    this.covered = false;
    this.band = '송출';
    this.fraction = this.noise = this.captionUntil = this.tension = 0;
    this.speakers = [
      { x: 14.11, z: 49.92 },
      { x: 15.26, z: 43.54 },
      { x: this.plan.X(4.94), z: 33.2 },
      { x: this.plan.X(7), z: 25.77 },
      { x: this.plan.X(7), z: 5.51 },
    ];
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
    hud.objective('시험 신호를 보내라  [V]');
    $('cue').textContent = '';
    this.audio = new StudioAudio(g);
    this.desk.mount();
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
    this.desk.dispose();
    this.audio.dispose();
    this.feeds.dispose();
    dispose(this.root);
    this.game.entity.plan = null;
    $('cue').textContent = '';
    $('broadcast-end')?.remove();
  }
  caption(text, p) {
    $('cue').textContent = text + '  ·  ' + direction(this.game.player, p);
    this.captionUntil = this.link.now + ticks(1.3);
  }
  rebuild() {
    this.plan.rebuild(this.link.open, this.door, this.link.unlocked, this.covered);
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
    this.visible = l.open && pose.z < 41.7 && pose.z > 5 && this.plan.visible(l.camera, pose, this.cover);
    const frame = {
      desk: this.desk.record(l.now),
      p: pose,
      e: e.pose(),
      cover: this.cover,
      open: l.open,
      door: this.door,
      unlocked: l.unlocked,
      closed: this.closed,
      bars: l.send == null ? 0 : l.bars,
      status: l.status,
      signal: l.send != null,
      press: this.press,
      pressed: l.now - this.at < ticks(0.22),
      testBars: l.test == null ? null : Math.min(timing.delay, Math.floor((l.now - l.test) / timing.hz)),
      sound: this.sound || (step && (this.visible || this.plan.visible(2, pose)) ? 'step' : null),
    };
    this.sound = null;
    return l.record(frame, this.visible);
  }
  goal() {
    const l = this.link;
    if (!l.open) return 'test';
    if (!this.desk.armed) return 'bank';
    if (this.desk.card) return 'mark';
    return l.unlocked ? 'exit' : l.send == null ? 'A' : 'B';
  }
  scan() {
    const id = this.goal(),
      pos = this.game.player.pos;
    const viaDoor = id === 'mark' && this.link.camera === 1 && !this.door && pos.z >= 42;
    const q = viaDoor ? { x: 12, z: 42.94 } : id === 'mark' ? this.desk.spot : this.plan.stations[id],
      path = this.plan.path(pos, q, 0.31);
    const next = path.find((v) => distance(pos, v) > 0.55) || q;
    this.game.hud.message(
      (viaDoor ? '중앙 방음문' : id === 'mark' ? '표식 0' + (this.desk.count + 1) : labels[id]) +
        '   ' +
        direction(this.game.player, next) +
        '  ·  ' +
        Math.ceil(distance(pos, q)) +
        ' m',
      2.5,
    );
    this.audio.sound('receive', next);
  }
  nearest() {
    const p = this.game.player.pos;
    if (this.desk.armed && this.desk.atMark) return 'mark';
    const c = this.plan.curtain;
    if (Math.abs(p.x - c.x) < c.w / 2 && Math.abs(p.z - c.z) < 1.45 && Math.abs(p.z - c.z) > 0.46) return 'curtain';
    if (this.link.open && Math.abs(p.x - 12) < 1.28 && Math.abs(p.z - 42) < 1.55 && Math.abs(p.z - 42) >= 0.48)
      return 'shutter';
    for (const [id, q] of Object.entries(this.plan.stations))
      if (distance(p, q) < 1.53 && this.plan.clear(p, q)) return id;
  }
  use() {
    const id = this.nearest(),
      { game: g, link: l } = this;
    if (!id) return;
    const p = g.player.pos,
      d = this.desk;
    if (id === 'bank') {
      if (!d.armed) d.open(d.patched ? 'talk' : 'patch');
      else this.scan();
      return;
    }
    if (id === 'mark') {
      if (d.match) d.open('slate');
      else g.hud.message(d.pose + ' [E] 출석', 1.3);
      return;
    }
    if (id === 'A' && !d.ready) {
      if (!d.armed || d.card) this.scan();
      else if (!d.spliced) d.open(d.quiet ? 'edit' : 'phase');
      else g.hud.message('4번 회선 송출 중', 1);
      return;
    }
    if (id === 'curtain') {
      const c = this.plan.curtain;
      if (!this.covered && this.plan.crossesCurtain(g.entity.pos, g.entity.pos)) return;
      this.covered = !this.covered;
      this.sound = 'curtain';
      this.audio.sound('curtain', c);
      this.rebuild();
      g.player.reach();
      return;
    }
    if (id === 'shutter') {
      if (Math.abs(p.z - 42) < 0.48) return;
      this.door = !this.door;
      this.rebuild();
      this.sound = 'relay';
    } else {
      if (!l.press(id)) return;
      this.sound = 'press';
    }
    this.press = id;
    this.at = l.now;
    this.audio.sound(this.sound, id === 'shutter' ? { x: 12, z: 42 } : this.plan.stations[id]);
    g.player.reach();
    if (id === 'switch') {
      this.switched = true;
      g.hud.message('입력 0' + (l.camera + 1) + '   ·   이전 송출은 남는다', 2.2);
    }
    if (id === 'A') g.hud.message('B에서 신호를 받아라  ·  도착 후 ' + timing.window + '초', 3);
    if (id === 'B') {
      this.rebuild();
      this.sound = 'relay';
      this.audio.sound('relay', this.plan.stations.exit);
      g.hud.message('잠금 해제  ·  방음문 안으로 들어가라');
    }
  }
  hints() {
    const { link: l, game: g } = this;
    const id = this.nearest(),
      p = g.player.pos;
    const test = l.test != null && l.now - l.test < delay;
    const d = this.desk;
    const prompts = {
      bank: d.armed ? '회선 연결됨　·　[V] 다음 위치' : '[E] ' + (d.patched ? '지연 수신호' : '회선 복구'),
      mark: d.card ? d.pose + ' [E] 출석 0' + (d.count + 1) : '',
      test: test
        ? '입력  ' + '▰'.repeat(l.bars) + '▱'.repeat(timing.delay - l.bars) + '   ' + (timing.delay - l.bars) + '초'
        : '[E] 시험 송출' + (l.open ? ' 다시 보내기' : ''),
      switch: '[E] 화면 전환   ·   입력 0' + (l.camera + 1) + ' → 0' + (2 - l.camera),
      curtain: '[E] 방음막 ' + (this.covered ? '걷기' : '닫기'),
      shutter: '[E] 방음문 ' + (this.door ? '닫기' : '열기'),
      A:
        !d.armed || d.card
          ? '출석 누락　·　[V] 위치'
          : !d.spliced
            ? d.quiet
              ? '[E] 테이프 접합'
              : '[E] 회선 잡음 제거'
            : !d.ready
              ? '수신 ' + d.received + ' / 4　·　송출 중'
              : l.unlocked
                ? '잠금 해제'
                : l.send == null
                  ? '[E] A 송신   ·   B에서 수신'
                  : l.status,
      B: l.unlocked
        ? '방음 전실로 들어가라'
        : l.send == null
          ? 'A 송신대에서 신호를 보내라'
          : (l.receiving ? '[E] ' : '') + l.status,
      exit: '[E] 방음문 닫기',
    };
    const goal = this.goal();
    const obj =
      goal === 'bank'
        ? '주조정실　·　' + (d.patched ? '지연 수신호' : '회선 복구') + '  [V]'
        : goal === 'mark'
          ? '출석 0' + (d.count + 1) + '　·　' + d.pose + ' [E]　[V] 방향'
          : goal === 'B'
            ? 'B   ' + l.status
            : goal === 'switch'
              ? '주조정실  ·  송출 화면 확인'
              : goal === 'A'
                ? 'A 송신대  ·  [V] 방향'
                : goal === 'exit'
                  ? '방음 전실  ·  퇴실'
                  : '시험 송출실  ·  [V] 방향';
    g.hud.objective(obj);
    const alert =
      g.entity.contact > 0
        ? '장갑이 다가온다  ·  물러서라'
        : this.visible
          ? '●  입력 0' + (l.camera + 1) + '   촬영 중'
          : '';
    const watching = id === 'shutter' && ['수신호', '이동', '확인'].includes(g.entity.state);
    g.hud.prompt(g.entity.contact ? alert : d.mode ? '' : watching ? '' : prompts[id] || alert);
    if (!this.warned && this.visible && l.exposure >= ticks(timing.expose)) {
      this.warned = true;
      g.hud.message(p.z > 36 ? '유리 뒤로 물러나 화면을 확인하라' : '화면에 내가 남았다', 3);
    }
    if (!this.briefed && p.z < 48.4) {
      this.briefed = true;
      g.hud.message('오른쪽 회선 복구　·　왼쪽 카메라 전환', 4.5);
    }
    if (l.now > this.captionUntil) $('cue').textContent = '';
  }
  step() {
    const { game: g, link: l, audio: a, plan } = this,
      { player: p, entity: e } = g;
    const event = l.advance();
    g.levelT = l.now * dt;
    g.tape.elapsed += dt;
    g.input.mouse.update(dt);
    const step = p.update(dt, g.levelT, this);
    this.noise = Math.max(step, this.noise - dt);
    if (step) a.sound('step', p.pos);
    if (event) {
      if (event === 'relay') {
        this.rebuild();
        this.sound = 'relay';
        a.sound('relay', { x: 12, z: 49 });
        g.hud.message('출력  ·  주조정실 개방', 2);
      } else {
        a.sound(event, plan.stations.B);
        if (event === 'miss') g.hud.message('신호가 끊겼다. 송신대에서 다시 보내자.', 4);
      }
    }
    if (p.pos.z < 35.9) this.leftBooth = true;
    // 가림막 뒤로 이어지는 과거 단서가 있을 때만, 손이 닿는 곳에서 걷는다.
    const c = plan.curtain;
    if (
      this.covered &&
      e.route[0] &&
      Math.abs(e.pos.z - c.z) < 0.92 &&
      Math.abs(e.pos.x - c.x) < c.w / 2 + 0.26 &&
      plan.crossesCurtain(e.pos, e.route[0])
    ) {
      this.covered = false;
      this.rebuild();
      e.pull = 1;
      this.sound = 'curtain';
      a.sound('curtain', c);
    }
    this.cover = T.MathUtils.clamp(this.cover + (this.covered ? 1 : -1) * dt * 3.8, 0, 1);
    const clue = this.capture(step);
    this.desk.update();
    if (l.output?.sound) {
      const speaker = this.speakers.reduce((u, v) => (distance(u, p.pos) < distance(v, p.pos) ? u : v));
      if (distance(speaker, p.pos) < 8) a.sound(l.output.sound, speaker, true);
    }
    e.update(l.now, clue, (id, where) => {
      a.sound(id, where);
      if (plan.visible(l.camera, { ...where, crouch: 0 }, this.cover)) l.input.sound ??= id;
    });
    const caught = e.touch(p.pos, p.pos.z >= 41.7 || p.pos.z < 5 || !this.leftBooth, a.sound);
    l.input.e = e.pose();
    if (caught) return g.go('cut');
    if (!this.seen && e.state === '수신호') {
      this.seen = true;
      g.hud.message('흰 장갑이 신호를 보낸다', 2);
    }
    if (l.unlocked && p.pos.z < 4.55 && !this.closed) return g.go('signOff');
    this.hints();
  }
  present(delta) {
    const g = this.game;
    g.entity.syncMesh();
    this.view.apply(this.link.input, g.camera.position, false);
    g.fx.fade = Math.min(1, g.fx.fade + delta * 1.4);
    g.fx.stress = g.entity.contact ? 0.33 : 0;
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
    if (lv.desk.mode) return lv.desk.key(code);
    if (code === 'KeyE') lv.use();
    if (code === 'KeyV') lv.scan();
    if (code === 'KeyF') {
      p.flashlight.toggle();
      lv.audio.sound('press', p.pos);
    }
  }
  leave() {
    if (this.game.level.desk) this.game.level.desk.el.hidden = true;
    this.game.hud.prompt('');
  }
}
export class CutState extends TapeState {
  recording = true;
  enter(resume) {
    if (resume) return;
    const g = this.game;
    this.t = 0;
    g.level.desk.close();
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
    g.level.closed = true;
    g.progress.recordClear(g.levelIndex, g.levelT, g.level.theme.after + 1);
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
    if (this.t >= stop) {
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
