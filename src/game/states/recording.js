// 녹화 중: 플레이와 쪽지 읽기. 쪽지를 읽을 때는 게임 시간이 멈춘다.
import { findTarget, interact, promptFor } from '../interaction.js';
import { State } from './state.js';

const FADE_IN = 0.8;
const INTRO_AT = 3.6; // 제목 카드가 사라진 뒤 첫마디를 띄운다 (초)
const LIGHT_REACH = 0.85; // 빛이 새어 나오는 탈출로는 이만큼 다가가면 들어간 것이다

class Recording extends State {
  recording = true;
  controllable = true;

  update(dt) {
    const { game } = this;
    const before = game.levelT;
    game.tape.elapsed += dt;
    game.levelT += dt;
    game.fx.fade = Math.min(1, game.fx.fade + dt * FADE_IN);
    game.sim.step(dt);
    const { intro } = game.level.theme;
    if (intro && before < INTRO_AT && game.levelT >= INTRO_AT &&
        !game.entity.chasing && !game.player.focused && game.hud.messageT <= 0)
      game.hud.message(intro, 4);
    this._act(dt);
    game.sim.present(dt);
  }

  _act() {}

  caught() {
    this.game.go('caught');
  }
}

export class Playing extends Recording {
  playable = true;
  target = null; // 손이 닿는 아이템이나 비상구

  leave() {
    this.target = null;
    this.game.hud.prompt('');
  }

  _act(dt) {
    const { game } = this;
    if (game.state !== this) return; // 방금 잡혔다
    game.recording.update(dt);
    this.target = game.player.focused ? null : findTarget(game.level, game.camera);
    game.hud.prompt(promptFor(this.target, game));
    const { exit, grid } = game.level;
    const { x, z } = game.player.pos;
    if (exit.kind === 'light' && grid.distance(exit.x, exit.z, x, z) < LIGHT_REACH) game.go('transition');
  }

  key(code) {
    const { game } = this;
    if (game.player.focused) return;
    if (code === 'KeyV') game.recording.scan();
    else if (code === 'KeyE' && this.target) interact(this.target, game);
    else if (code === 'KeyF') {
      game.player.flashlight.toggle();
      game.audio.sfx.click();
    }
  }

  pause() {
    this.game.go('paused', 'playing');
  }
}

export class Reading extends Recording {
  live = false;
  update() {}
  enter(text) {
    this.text = text;
    this.game.hud.openNote(text);
  }

  leave() {
    this.game.hud.closeNote();
  }

  key(code) {
    if (code === 'KeyE') this.game.go('playing');
  }

  pause() {
    this.game.go('paused', 'reading', this.text);
  }
}
