// 녹화가 멈춘 화면들: 일시정지, 테이프 끊김, 엔딩. 뒤에는 마지막 장면이 멈춘 채 남는다.
import { $ } from '../../core/dom.js';
import { LEVELS } from '../../data/levels/index.js';
import { State } from './state.js';

class Stopped extends State {
  live = false;

  // buttons: 버튼 id 와 눌렀을 때 할 일
  constructor(game, buttons) {
    super(game);
    for (const [id, run] of Object.entries(buttons)) $(id).addEventListener('click', run);
  }
}

export class Paused extends Stopped {
  screen = 'screen-pause';
  recording = true;

  constructor(game) {
    super(game, { 'btn-resume': () => this.resume(), 'btn-quit': () => game.go('title') });
    // 버튼이 아닌 빈 곳을 눌러도 이어진다
    $(this.screen).addEventListener('click', (e) => e.target === e.currentTarget && this.resume());
  }

  // back: 이어 갈 상태와 그 인자
  enter(...back) {
    this.back = back;
    this.game.player.keys.clear();
    this.game.audio.suspend();
  }

  leave() {
    this.game.audio.resume();
  }

  resume() {
    this.game.go(...this.back);
    this.game.input.lock();
  }
}

export class Dead extends Stopped {
  screen = 'screen-dead';

  constructor(game) {
    super(game, { 'btn-retry': () => this._retry(), 'btn-dead-quit': () => game.go('title') });
  }

  enter() {
    const { input, audio, level, tape } = this.game;
    input.unlock();
    audio.beds.setStatic(0.15, 0.2);
    audio.voice.setMood(false, false);
    $('dead-text').textContent = `${level.theme.code} · 테이프가 여기서 끊겨 있다.\n끊긴 횟수 ${tape.deaths}회`;
  }

  // 되감기: 같은 레벨을 다른 맵으로 다시 시작한다
  _retry() {
    const { game } = this;
    const { flashlight } = game.player;
    game.wakeAudio();
    game.audio.beds.setStatic(0, 0.1);
    flashlight.battery = Math.max(flashlight.battery, 60);
    game.begin(game.levelIndex);
    game.input.lock();
  }
}

export class Ending extends Stopped {
  screen = 'screen-end';

  constructor(game) {
    super(game, { 'btn-again': () => game.go('title') });
  }

  enter() {
    const { input, audio, tape } = this.game;
    input.unlock();
    audio.beds.setStatic(0.08, 0.5);
    audio.beds.setHum(0);
    audio.voice.setMood(false, false);
    const sec = Math.floor(tape.elapsed);
    const total = LEVELS.reduce((n, level) => n + level.notes.length, 0);
    $('end-text').textContent =
      `녹화 시간 ${Math.floor(sec / 60)}분 ${sec % 60}초\n` +
      `발견한 쪽지 ${tape.notes.size}/${total}장\n` +
      `테이프가 끊긴 횟수 ${tape.deaths}회\n\n` +
      '비상구 너머에는 또 다른 복도가 있었다.\n형광등 소리가 다시 들리기 시작한다.\n\n— 녹화는 여기서 끝난다 —';
  }
}
