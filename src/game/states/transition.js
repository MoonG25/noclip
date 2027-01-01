// 레벨을 빠져나간다. 문을 열고 나가면 까맣게, 빛 속으로 걸어 들어가면 하얗게 사라진다.
import { LEVELS } from '../../data/levels/index.js';
import { State } from './state.js';

const HISS = 0.19; // 넘어가는 동안 커지는 테이프 잡음
const DRIFT = 0.6; // 빛 속으로 끌려 들어가는 속도 (m/s)

const door = {
  length: 1.8,
  start: ({ audio }) => audio.beds.setStatic(0.16, 0.4),
  update({ fx }, t) {
    fx.fade = Math.max(0, 1 - t / 1.4);
  },
};

const light = {
  length: 3.2,
  start: ({ audio }) => audio.scape.enterLight(),
  update({ fx, player }, t, dt) {
    fx.white = Math.min(1, t / 2.4);
    player.pos.x -= Math.sin(player.yaw) * dt * DRIFT;
    player.pos.z -= Math.cos(player.yaw) * dt * DRIFT;
  },
};

const WAYS = { door, light };

export class Transition extends State {
  recording = true;

  enter() {
    const { game } = this;
    game.progress.recordClear(game.levelIndex, game.levelT, LEVELS.length);
    game.player.keys.clear();
    this.t = 0;
    this.way = WAYS[game.level.exit.kind];
    game.recording.cancel();
    game.recording.el.textContent = '';
    game.hud.message('', .01);
    game.audio.setTension(0);
    game.audio.beds.setBreath(0);
    this.way.start(game);
  }

  leave() {
    this.game.fx.white = 0;
  }

  update(dt) {
    const { game } = this;
    this.t += dt;
    game.tape.elapsed += dt;
    game.sim.step(dt, () => {});
    this.way.update(game, this.t, dt);
    if (this.t > this.way.length) this._next();
    else game.sim.present(dt, HISS);
  }

  _next() {
    const { game } = this;
    if (game.levelIndex + 1 === LEVELS.length) return game.go('ending');
    game.audio.beds.setStatic(0, 0.3);
    game.begin(game.levelIndex + 1);
  }
}
