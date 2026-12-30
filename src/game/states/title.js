// 시작 화면: 메뉴 뒤로 로비에서 가장 넓은 방을 천천히 둘러본다.
import { State } from './state.js';
import { TitleScare } from './titleScare.js';

const LOBBY_SEED = 1996;
const EYE = 1.55;
const DIM = 0.62; // 메뉴 글자가 잘 보이게 뒤 화면을 어둡게 한다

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
    game.load(0, LOBBY_SEED);
    game.menu.show('title');
  }

  leave() {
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
    game.lights.update(dt, time, camera.position, game.entity);
    fx.show();
    menu.update();
  }
}
