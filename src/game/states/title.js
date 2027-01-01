// 시작 화면: 메뉴 뒤로 로비에서 가장 넓은 방을 천천히 둘러본다.
import { State } from './state.js';
import { TitleScare } from './titleScare.js';
import { advance, finish } from '../../core/steps.js';
import { randomSeed } from '../../core/rng.js';
import { LEVELS } from '../../data/levels/index.js';
import { Level } from '../../world/level.js';

const LOBBY_SEED = 1996;
const EYE = 1.55;
const DIM = 0.62; // 메뉴 글자가 잘 보이게 뒤 화면을 어둡게 한다
const NO_THREAT = { active: false };

export class Title extends State {
  screen = 'screen-title';

  constructor(game) {
    super(game);
    this.scare = new TitleScare(game);
  }

  enter() {
    const { game } = this;
    game.input.unlock();
    game.audio?.hush();
    this.frames = 0;
    game.load(0, LOBBY_SEED, { title: true });
    game.menu.show('title');
    // 바로가기는 삽입 연출이 없으므로 메뉴가 열린 순간부터 준비한다.
    if (game.menu.direct) this.prepareTape(game.linkedTape);
  }

  // 삽입 연출 중에 다음 맵만 만든다. 플레이어와 AI는 실제 시작 전까지 건드리지 않는다.
  prepareTape(index) {
    if (this.pending?.index === index) return;
    this.pending?.level?.dispose();
    this.pending = null;
    if (!LEVELS[index]) return;
    const seed = this.game.seed ?? randomSeed();
    this.pending = { index, seed, steps: Level.prepare(LEVELS[index], seed, this.game.materials) };
  }

  startTape(index) {
    const pending = this.pending;
    if (pending?.index !== index) return this.game.record(index);
    this.pending = null;
    // 키보드 즉시 시작, 비활성 탭 등에서는 지금까지 진행한 곳에서 마친다.
    this.game.record(index, pending.seed, pending.level ?? finish(pending.steps));
  }

  leave() {
    this.pending?.level?.dispose();
    this.pending = null;
    this.scare.stop();
    this.game.menu.hide();
  }

  update(dt) {
    const { game, scare } = this;
    const { camera, level, time, fx, menu } = game;
    const view = level.landmarks[0];
    const { x, z } = view ?? level.hall;
    const yaw = view ? Math.atan2(x-view.tx, z-view.tz) : .6;
    camera.position.set(x, EYE, z);
    camera.rotation.set(-.05, yaw + (game.settings.comfort ? 0 : Math.sin(time*.09)*.12), 0);
    fx.fade = DIM;
    fx.stress = 0;
    if (game.settings.comfort || game.settings.reduceFlash || !game.settings.impact) {
      if (scare.t >= 0) scare.stop();
    } else scare.update(dt); // 진행 중이면 고개와 밝기를 가져간다
    game.lights.update(dt, time, camera.position, game.entity ?? NO_THREAT);
    fx.show();
    menu.update();

    // 첫 화면을 먼저 그린 뒤 프레임마다 짧은 단위로만 준비한다.
    if (++this.frames <= 2) return;
    if (game.titlePrep) {
      if (advance(game.titlePrep, 4)) game.titlePrep = null;
    } else if (this.pending && !this.pending.level) {
      const step = this.pending.steps.next();
      if (step.done) this.pending.level = step.value;
    }
  }
}
