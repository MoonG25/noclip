// 게임 전체를 엮는 곳: 무대·플레이어·엔티티·소리·화면을 만들고, 상태(states)를 바꿔 가며 매 프레임을 돌린다.
import { showScreen } from '../core/dom.js';
import { randomSeed } from '../core/rng.js';
import { LEVELS } from '../data/levels/index.js';
import { EntityRoster } from '../entities/index.js';
import { Player } from '../player/player.js';
import { LightRig } from '../world/lightRig.js';
import { MaterialLibrary } from '../render/materials.js';
import { Stage } from '../render/stage.js';
import { TextureLibrary } from '../render/textures/index.js';
import { AudioEngine } from '../audio/index.js';
import { Hud } from '../ui/hud.js';
import { Menu } from '../ui/menu.js';
import { WALL, facingAngle } from '../world/grid.js';
import { Level } from '../world/level.js';
import { Goal } from './goal.js';
import { Input } from './input.js';
import { Progress } from './progress.js';
import { Settings } from './settings.js';
import { Simulation } from './simulation.js';
import { createStates } from './states/index.js';
import { TapeFx } from './tapeFx.js';

const MAX_STEP = 0.05; // 탭을 벗어났다 돌아와도 한 번에 이만큼만 흐른다 (초)
const LOOK_SPEED = 0.0022;

export class Game {
  // test: 자동 테스트용. 포인터 락과 확인창 없이 동작한다
  // seed: 새 녹화의 맵을 고정한다, tape: '새 녹화'가 시작하는 레벨
  constructor(canvas, { test = false, seed = null, tape = 0 } = {}) {
    this.seed = seed;
    this.time = 0;
    this.levelIndex = 0;
    this.levelT = 0; // 이 레벨에서 보낸 시간
    this.tape = null; // 녹화 한 번의 기록
    this.audio = null; // 첫 입력이 있어야 만들 수 있다

    this.stage = new Stage(canvas);
    this.camera = this.stage.camera;
    this.fx = new TapeFx(this.stage.vhs);
    this.materials = new MaterialLibrary(new TextureLibrary(this.stage.renderer));
    this.lights = new LightRig(this.stage.scene);
    this.player = new Player(this.camera);
    this.roster = new EntityRoster(this.stage.scene, this.materials);
    this.sim = new Simulation(this);
    this.progress = new Progress();
    this.settings = new Settings(() => this._applySettings());
    this.hud = new Hud();
    this.menu = new Menu({
      levels: LEVELS,
      progress: this.progress,
      defaultTape: Math.min(LEVELS.length - 1, tape),
      quick: test,
      onStart: (index) => this.record(index),
      onInput: () => this.wakeAudio(),
      // 소리는 첫 클릭·키 입력 뒤에만 낼 수 있다
      sound: (name) => this.audio?.sfx[name](),
      glitch: (pulse, hold) => this.fx.kick(pulse, hold),
    });
    this.states = createStates(this);
    this.state = this.states.title;
    this.input = new Input(canvas, this, test);
  }

  get entity() {
    return this.roster.current;
  }

  // ---------- 상태 ----------
  go(name, ...args) {
    this.state.leave();
    this.state = this.states[name];
    this.player.frozen = !this.state.playable;
    this.hud.show(this.state.recording);
    showScreen(this.state.screen);
    this.state.enter(...args);
  }

  // ---------- 녹화 ----------
  // 새 테이프를 넣는다
  record(index) {
    this.wakeAudio();
    this.tape = { elapsed: 0, deaths: 0, notes: new Set() };
    this.player.flashlight.battery = 100;
    this.begin(index, this.seed ?? randomSeed());
    this.input.lock();
  }

  // 레벨을 처음부터 시작한다
  begin(index, seed = randomSeed()) {
    this.load(index, seed);
    this.levelT = 0;
    this.fx.fade = 0;
    this.fx.glitch = 0.8;
    this.sim.start();
    this.hud.titleCard(this.level.theme);
    this.go('playing');
  }

  load(index, seed) {
    const { stage, player } = this;
    if (this.level) {
      stage.scene.remove(this.level.root);
      this.level.dispose();
    }
    const theme = LEVELS[index];
    const level = new Level(theme, seed, this.materials);
    this.level = level;
    this.levelIndex = index;
    this.goal = new Goal(level);
    stage.scene.add(level.root);
    stage.setAir(theme.fog);
    this.lights.setLevel(level);
    this.fx.exposure = theme.exposure * this.settings.bright;

    const { grid, layout } = level;
    const way = [0, 1, 2, 3].find((d) => grid.edge(layout.spawn, d) !== WALL);
    player.reset(grid.centerX(layout.spawn), grid.centerZ(layout.spawn), facingAngle(way));
    this.roster.enter(level);
    this.audio?.enter(level);
    this.hud.levelCode(theme.code);
    this.hud.objective(this.goal.objective);
    stage.precompile();
  }

  // ---------- 소리와 설정 ----------
  wakeAudio() {
    if (!this.audio) {
      this.audio = new AudioEngine({ onBell: () => this.hud.message('…종이 울린다', 3) });
      this.audio.setVolume(this.settings.volume);
      this.audio.enter(this.level);
    }
    this.audio.resume();
  }

  async enableMic() {
    this.wakeAudio();
    await this.audio.mic.enable();
    this.hud.showMic();
  }

  _applySettings() {
    this.audio?.setVolume(this.settings.volume);
    this.fx.exposure = this.level.theme.exposure * this.settings.bright;
  }

  look(dx, dy) {
    this.player.look(dx, dy, LOOK_SPEED * this.settings.sens);
  }

  // ---------- 매 프레임 ----------
  start() {
    this.load(0, 1996);
    this.state.enter();
    let last = performance.now();
    const frame = (now) => {
      requestAnimationFrame(frame);
      this._frame(Math.min(MAX_STEP, (now - last) / 1000));
      last = now;
    };
    requestAnimationFrame(frame);
  }

  _frame(dt) {
    this.time += dt;
    this.fx.update(dt, this.time);
    this.state.update(dt);
    if (this.state.live) this.level.updateView(this.camera.position, this.level.theme.fog.far + 8);
    this.stage.render(this.state.live);
    this.audio?.follow(this.camera, this.entity);
  }
}
