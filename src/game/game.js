import { Recording, loadArchive } from '../horror/recording.js';
import { prepareCreature } from '../horror/creatures/sculpt.js';
import { createMonitor } from '../horror/monitor.js';
// 게임 전체를 엮는 곳: 무대·플레이어·엔티티·소리·화면을 만들고, 상태(states)를 바꿔 가며 매 프레임을 돌린다.
import { showScreen } from '../core/dom.js';
import { randomSeed } from '../core/rng.js';
import { finish } from '../core/steps.js';
import { Broadcast, AirState, CutState, SignOff } from '../broadcast/session.js';
import { House, HouseState, HouseEnd } from '../house/session.js';
import { LEVELS, TAPES, house, available } from '../data/levels/index.js';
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
  constructor(canvas, { test = false, seed = null, tape = null } = {}) {
    this.seed = seed;
    this.test = test;
    this.linkedTape = Number.isInteger(tape) && TAPES[tape] ? tape : null;
    this.archive = loadArchive();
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
      levels: TAPES,
      lastStory: LEVELS.length - 1,
      archive: this.archive,
      onInsert: (index) => {
        this.input.lock();
        this.states.title.prepareTape(index);
      },
      onArchive: () => this.go('ending', true),
      progress: this.progress,
      linkedTape: this.linkedTape,
      quick: test,
      onStart: (index) => this.states.title.startTape(index),
      onInput: () => this.wakeAudio(),
      // 소리는 첫 클릭·키 입력 뒤에만 낼 수 있다
      sound: (name) => this.audio?.sfx[name](),
      glitch: (pulse, hold) => this.fx.kick(pulse, hold),
    });
    this.states = createStates(this);
    this.states.house = new HouseState(this);
    this.states.houseEnd = new HouseEnd(this);
    this.states.air = new AirState(this);
    this.states.cut = new CutState(this);
    this.states.signOff = new SignOff(this);
    this.state = this.states.title;
    this.mode = 'title';
    this.input = new Input(canvas, this, test);
  }

  get have() { return this.goal.have; }
  set have(n) { this.goal.have = n; }
  get target() { return this.state.target; }
  get deaths() { return this.tape?.deaths || 0; }
  get notes() { return this.tape?.notes; }

  get entity() {
    return this.roster.current;
  }

  // ---------- 상태 ----------
  go(name, ...args) {
    this.state.leave();
    this.state = this.states[name];
    this.mode = name;
    this.input.mouse.reset();
    this.player.frozen = !this.state.playable;
    this.hud.show(this.state.recording);
    showScreen(this.state.screen);
    this.state.enter(...args);
  }

  // ---------- 녹화 ----------
  // 새 테이프를 넣는다
  record(index, seed = this.seed ?? randomSeed(), preparedLevel) {
    if (!TAPES[index]) return;
    const linked = index === this.linkedTape;
    if (!this.test && !linked && !available(this.progress, TAPES[index])) return;
    this.wakeAudio();
    this.tape = { elapsed: 0, deaths: 0, notes: new Set() };
    this.player.flashlight.battery = 100;
    this.begin(index, seed, preparedLevel);
    if (index === 0 && !this.progress.seen[0]) {
      this.entity.learning = true;
      this.entity.grace = this.entity.cfg.firstGrace;
    }
    // 바로가기에서는 플레이어가 캔버스를 직접 클릭할 때만 포인터를 잠근다.
    if (!linked) this.input.lock();
  }

  // 레벨을 처음부터 시작한다
  begin(index, seed = randomSeed(), preparedLevel) {
    this.load(index, seed, { preparedLevel });
    this.levelT = 0;
    this.fx.fade = 0;
    this.fx.glitch = 0.8;
    if (this.level instanceof House) {
      this.hud.titleCard(this.level.theme);
      this.go('house');
      return;
    }
    if (this.level instanceof Broadcast) {
      this.hud.titleCard(this.level.theme);
      this.go('air');
      return;
    }
    this.sim.start();
    this.hud.titleCard(this.level.theme);
    this.go('playing');
  }

  load(index, seed, { title = false, preparedLevel } = {}) {
    const { stage, player } = this;
    if (this.titlePrep) {
      if (index === 0) this.finishTitle();
      else this.titlePrep = null;
    }
    this.postscript = null;
    document.getElementById('screen-end').classList.remove('recovered');
    this.monitor?.reset();
    this.hud.message('', .01);
    this.hud.prompt('');
    this.lights.blackout = this.fx.white = 0;
    if (this.level) {
      stage.scene.remove(this.level.root);
      this.level.dispose();
    }
    const theme = TAPES[index];
    if (theme === house || theme.entity.kind === 'cue') {
      const Session = theme === house ? House : Broadcast;
      this.levelIndex = index;
      this.goal = { have: 0 };
      this.level = this.recording = new Session(this, theme, seed);
      this.level.mount();
      this._applySettings();
      return;
    }
    const level = preparedLevel ?? new Level(theme, seed, this.materials);
    this.level = level;
    this.levelIndex = index;
    this.goal = new Goal(level);
    stage.scene.add(level.root);
    stage.setAir(theme.fog);
    this.lights.setLevel(level);
    this.fx.exposure = theme.exposure * this.settings.bright;

    const { grid, layout } = level;
    const way = layout.lookDir ?? [0, 1, 2, 3].find((d) => grid.edge(layout.spawn, d) !== WALL);
    player.reset(grid.centerX(layout.spawn), grid.centerZ(layout.spawn), facingAngle(way));
    const defer = title && !this.entity;
    if (!defer) this.roster.enter(level);
    this.audio?.enter(level);
    this.hud.levelCode(theme.code);
    this.hud.objective(this.goal.objective);
    const { renderer, scene, vhs } = stage;
    const { camera, entity, audio, settings, hud, archive } = this;
    const tex = this.materials.maps;
    this.recording = new Recording({ game: this, player, camera, entity, audio, tex, settings, vhs, hud, archive });
    this._applySettings();
    stage.precompile();
    if (defer) this.titlePrep = this._prepareTitle(level);
    else finish(prepareCreature(renderer, scene, camera, vhs.rt, entity, tex));
  }

  *_prepareTitle(level) {
    yield* this.roster.prepareHound(level);
    this.recording.entity = this.entity;
    yield;
    const { renderer, scene, vhs } = this.stage;
    yield* prepareCreature(renderer, scene, this.camera, vhs.rt, this.entity, this.materials.maps);
  }

  finishTitle() {
    if (this.titlePrep) finish(this.titlePrep);
    this.titlePrep = null;
  }

  // ---------- 소리와 설정 ----------
  wakeAudio() {
    if (!this.audio) {
      this.audio = new AudioEngine({ onContact: key => this.recording?.signal?.(key), onBell: () => this.hud.message('…출석부가 넘어간다', 3) });
      this.audio.configure(this.settings);
      this.recording.audio = this.audio;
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
    this.audio?.configure(this.settings);
    this.player.configure(this.settings);
    this.stage.vhs.configure(this.settings);
    this.lights.reduceFlash = this.level.reduceFlash = this.settings.reduceFlash;
    this.stage.stale = true;
    this.fx.exposure = this.level.theme.exposure * this.settings.bright;
  }

  look(dx, dy) {
    this.player.look(dx, dy, LOOK_SPEED * this.settings.sens);
  }

  // ---------- 매 프레임 ----------
  start() {
    if (this.test) this.monitor = createMonitor(window.__noclip = this._testAPI());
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
    if (this.state.live) this.time += dt;
    this.update(dt);
    this.render();
  }

  update(dt) {
    this.fx.update(dt, this.time);
    this.state.update(dt);
  }

  render() {
    this.monitor?.before();
    if (this.state.live) this.level.updateView(this.camera.position, this.level.theme.fog.far + 8);
    this.level.feeds?.draw(this);
    this.stage.render(this.state.live);
    if (this.level.listen) this.level.listen();
    else this.audio?.follow(this.camera, this.entity);
    this.monitor?.after();
  }

  _testAPI() {
    const game = this;
    return {
      game, LEVELS, player: game.player, settings: game.settings, lights: game.lights, progress: game.progress,
      camera: game.camera, renderer: game.stage.renderer, vhs: game.stage.vhs, menu: game.menu,
      get level() { return game.level; },
      get audio() { return game.audio; },
      get entity() { if (!game.entity) game.finishTitle(); return game.entity; },
      get recording() { return game.recording; },
      startGame: (i,seed) => game.record(i,seed), loadLevel: (i,seed) => game.load(i,seed),
      applySettings: () => game._applySettings(), update: dt => game.update(dt), render: () => game.render(),
      caught: v => { if (game.state.playable && game.entity.active) game.go('caught', v); },
      pause: () => game.state.pause(), resume: () => game.states.paused.resume(),
      retry: () => game.states.dead._retry(), toTitle: () => game.go('title'),
      interact: () => game.state.key('KeyE'), scareNow: () => { game.states.title.scare.idle = 1e9; },
    };
  }
}
