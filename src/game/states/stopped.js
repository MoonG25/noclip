import { postscript } from '../../horror/postscript.js';
// 녹화가 멈춘 화면들: 일시정지, 테이프 끊김, 엔딩. 뒤에는 마지막 장면이 멈춘 채 남는다.
import { $ } from '../../core/dom.js';
import { LEVELS } from '../../data/levels/index.js';
import { State } from './state.js';

function playerLightHint(player) {
  return player.battery <= 0
    ? '손전등이 꺼졌다. 켜진 등 아래로 인형을 유도하고 시야에 둬라.'
    : '인형을 비춰 멈춘 뒤 시야에 둔 채 뒷걸음쳐라.';
}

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
    this.game.input.unlock();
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
    const { entity } = this.game;
    const hint = {
      resident: level.reason,
      cue: '큐맨은 7초 전 네가 달리던 길을 앞지른다. 흰 장갑을 들면 옆으로 꺾어라.',
      hound: entity.hearing?.count >= 2
        ? '긁는 소리가 나면 발을 멈춰라. 고개를 돌릴 때 [C]로 낮춰 옆길로 빠져라.'
        : '하운드가 발소리를 따라왔다. [C]로 몸을 낮추고 옆길로 빠져라.',
      doll: playerLightHint(this.game.player),
      backflow: entity.phase ? '물 밖에서도 쫓아온다. 음악이 선명해지면 빛으로 달려라.' : '물에 들어가면 역류가 깨어난다. 마른 길을 찾아라.',
      molt: entity.shedReady ? '허물은 빛 속에서도 쫓아온다. 코너를 돌고 등 아래로 달려라.' : '손전등을 꺼라. 깜박이지 않는 등 아래로 피해라.',
    };
    audio.beds.setBreath(0);
    audio.setTension(0, 0);
    $('dead-text').textContent = `${level.theme.code} · 중단 ${tape.deaths}회\n${hint[entity.cfg.kind]}`;
  }

  // 되감기: 같은 시드로 다시 시작한다
  controllable = true;
  key(code) {
    if (code === 'KeyR') this._retry();
  }
  _retry() {
    const { game } = this;
    const { flashlight } = game.player;
    game.wakeAudio();
    game.audio.beds.setStatic(0, 0.1);
    flashlight.battery = Math.max(flashlight.battery, 60);
    if (game.levelIndex === 4 || game.levelIndex === 5) {
      flashlight.battery = 100;
      game.tape.elapsed = 0;
    }
    game.begin(game.levelIndex, game.level.seed);
    if (game.levelIndex < LEVELS.length) game.entity.grace += Math.min(12, game.deaths * 3);
    game.input.lock();
  }
}

export class Ending extends Stopped {
  screen = 'screen-end';

  constructor(game) {
    super(game, { 'btn-again': () => game.go('title') });
  }

  enter(replay = false) {
    this.live = false;
    if (replay) {
      this.game.wakeAudio();
      return this._recovered(true);
    }
    const { input, audio, tape } = this.game;
    input.unlock();
    audio.beds.setStatic(0.08, 0.5);
    audio.beds.setHum(0);
    audio.voice.setMood(false, false);
    $('screen-end').querySelector('h2').textContent = '■ STOP';
    $('screen-end').querySelector('.sub').textContent = '96–1015  /  테이프 회수 완료';
    const sec = Math.floor(tape.elapsed);
    const total = LEVELS.reduce((n, level) => n + level.notes.length, 0);
    $('end-text').textContent =
      `녹화 시간 ${Math.floor(sec / 60)}분 ${sec % 60}초\n` +
      `읽은 쪽지 ${tape.notes.size}/${total}장\n` +
      `테이프가 끊긴 횟수 ${tape.deaths}회\n\n` +
      this.game.recording.ending(this.game.progress);
    if (this.game.archive.length === 4) this._recovered(false);
  }

  _recovered(replay) {
    const g = this.game;
    g.load(0, 1996);
    const { level, camera, lights, audio, entity, settings } = g;
    g.input.unlock();
    this.live = true;
    g.postscript = postscript({ level, camera, audio, lights, entity, settings, stage: g.recording.stage, vhs: g.stage.vhs }, replay);
    g.postscript(0);
  }

  update(dt) {
    this.game.postscript?.(dt);
  }
}
