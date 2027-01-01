// 녹화 중인 세계를 한 걸음씩 진행한다: 플레이어 → 등 → 엔티티 → 레벨 → 정신력 → 마이크.
// 플레이·쪽지 읽기·잡힘·레벨 이동이 모두 이 걸음을 같이 쓴다.
import { clamp01 } from '../core/math.js';

const NOISE_FADE = 1.2; // 오디오 레벨 미터가 가라앉는 속도
const DARK_DRAIN = 0.007; // 어둠 속에서 정신력이 깎이는 속도
const DREAD_EVERY = 12; // 정신력이 바닥났을 때 위치를 들키는 간격 (초)
const MIC_EVERY = 0.4;

// 엔티티에게 일어난 일이 게임에 미치는 영향
const REACTIONS = {
  awake({ lights, fx, hud, entity }) {
    if (entity.observed || entity.chasing) return;
    // 먼 곳에서 깨어난 적은 조명 한 번으로 예고한다.
    if (entity.cfg.kind !== 'doll') lights.flash(.32);
    fx.glitch = .22;
    hud.message(entity.awakeMessage, 4);
  },
  relay({ audio, entity, recording }) {
    const at = entity.relaySource;
    audio.cue('relay', at.x, at.z);
    recording.caption(at === entity.level.exit ? '비상구 잠금쇠가 튀는 소리' : '멀리서 울리는 계전기', at, 2);
  },
  claw({ audio, entity, hud, sim }) {
    if (!sim.clawHint && hud.messageT <= 0 && !entity.level.exit.unlocked) {
      sim.clawHint = true;
      hud.message('긁는 소리가 난다. 멈췄다가 [C]로 낮춰 옆길로 빠져라.', 3.2);
    }
    audio.cue('claw', entity.pos.x, entity.pos.z);
  },
  brace({ audio, entity }) {
    audio.cue('snort', entity.pos.x, entity.pos.z);
  },
  reacquire({ audio, entity }) {
    audio.cue('snort', entity.pos.x, entity.pos.z, .75);
  },
  spring({ audio }) {
    audio.voice.chase();
  },
  chase({ audio, fx, entity }) {
    if (entity.observed) return;
    if (entity.cfg.kind === 'hound' && entity.launch > 0) {
      fx.glitch = 0.45;
      return;
    }
    audio.sfx.stinger();
    audio.voice.chase();
    fx.glitch = .38;
  },
  surface({ audio, entity, hud }) {
    audio.cue('gasp', entity.pos.x, entity.pos.z);
    if (entity.surfaced) return;
    entity.surfaced = true;
    hud.message(entity.phase ? '역류가 깨어났다. 물 밖까지 따라온다!' : '물살이 다가온다. 마른 타일로 올라가!', 3);
  },
  bank({ hud }) {
    hud.message('물살이 타일 앞에서 멈추지 않는다.', 2.5);
  },
  surge({ hud }) {
    hud.message('손 짚는 소리가 빨라진다. 빛까지 뛰어!', 3);
  },
  climb({ audio, hud, entity }) {
    // 짧은 물방울만 먼저 남겨 두 손이 타일을 짚는 두 박자를 비운다.
    audio.cue('drip', entity.pos.x, entity.pos.z, .5);
    if (!entity.warned) {
      hud.message('타일 위까지 올라온다. 거리를 벌려!', 2.5);
      entity.warned = true;
    }
  },
  wakeTrail({ audio, entity }) {
    audio.cue('step', entity.pos.x, entity.pos.z, .65);
  },
  palm({ audio, entity }) {
    audio.cue('palm', entity.pos.x, entity.pos.z, .65);
  },
  peel({ hud }) {
    hud.message('두 손이 얼굴에 닿았다. 손이 내려가면 뛰어.', 2.35);
  },
  stall({ hud, recording }) {
    hud.message('멈췄다 · 비상구 ' + recording.exitDirection(), 2.25);
  },
  pursuit({ audio, hud, goal }) {
    audio.voice.chase();
    hud.message(goal.complete ? '비상구까지 뛰어!' : '뛰어! 켜진 등 아래로 가면 허물이 느려진다.', 3);
  },
  listen({ audio }) {
    audio.voice.listen();
  },
  step({ audio }) {
    audio.voice.step();
  },
  flee({ audio, fx }) {
    audio.voice.flee();
    fx.kick(0.4);
  },
  lurk({ audio, sim }) {
    audio.voice.lurk();
    sim.hintLurking();
  },
  edgeLaugh({ audio }) {
    audio.voice.lurk();
  },
  caught({ state }) {
    state.caught();
  },
};

export class Simulation {
  constructor(game) {
    this.game = game;
    // 엔티티가 읽는 세계. 매 프레임 새로 만들지 않고 값만 바꾼다
    this.world = { player: game.player, camera: game.camera, time: 0, glitch: 0 };
    this.restoring = []; // 차단기를 올린 뒤 차례로 켜질 등 { cell, delay }
    this.start();
  }

  start() {
    this.noise = 0; // 지금 내가 내는 소리의 크기 0~1
    this.dreadT = 0;
    this.micT = 0;
    this.lurkHinted = false;
    this.clawHint = false;
    this.restoring.length = 0;
  }

  // act: 이번 걸음에 엔티티가 하는 일 (잡혔을 때는 덮쳐 온다)
  step(dt, act = this.hunt) {
    const { player, level, lights, camera, entity, time } = this.game;
    this.noise = Math.max(0, this.noise - dt * NOISE_FADE);
    this.game.input.mouse.update(dt);
    const loud = player.update(dt, time, level);
    if (loud) this._footstep(loud);
    lights.update(dt, time, camera.position, entity);
    player.lit = lights.localLight;
    act.call(this, dt);
    level.update(dt, time);
    this._restoreLamps(dt);
    this._drainSanity(dt);
    this._listenToMic(dt);
  }

  // 한 걸음의 결과를 소리와 화면에 옮긴다. hiss: 더해지는 테이프 잡음 (null 이면 잡음은 그대로 둔다)
  present(dt, hiss = 0) {
    const { player, lights, entity, audio, fx, hud, camera, tape } = this.game;
    const escaped = this.game.mode === 'transition';
    const proximity = escaped ? 0 : entity.proximity();
    audio.update(dt, camera.position, lights, player, entity, this.game.recording.quiet, escaped);
    if (hiss !== null) audio.beds.setStatic(fx.glitch * 0.5 + proximity * 0.06 + hiss);
    fx.stress = proximity * 0.85 + (1 - player.sanity) * 0.5;
    fx.show();
    hud.update(dt, player, tape.elapsed, this.noise);
  }

  hunt(dt) {
    const { world, game } = this;
    world.time = game.time;
    world.glitch = game.fx.glitch;
    world.have = game.goal.have;
    world.level = game.level;
    world.comfort = game.settings.comfort;
    for (const event of game.entity.update(dt, world)) {
      game.recording.signal(event);
      REACTIONS[event]?.(game);
    }
  }

  // 플레이어가 있는 자리에서 난 소리를 엔티티에게 들려준다
  _makeNoise(radius) {
    const { player, entity } = this.game;
    entity.hear(player.pos.x, player.pos.z, radius);
  }

  _footstep(loud) {
    const { player, level, audio } = this.game;
    const { x, z } = player.pos;
    this.noise = Math.max(this.noise, loud);
    // 마지막 걸음보다 한 발 뒤, 실제로 밟았던 장판 위에서만 잔향이 난다.
    if (this.game.levelIndex === 0) {
      const d = this.game.recording;
      d.lastPrint = d.print;
      d.print = { x, z };
    }
    audio.sfx.footstep(level.surfaceAt(x, z), loud);
    level.ripple(x, z, 0.5 + loud, 0.2 + loud * 0.4);
    this.game.entity.hear(x, z, loud * 17, level, 'step');
  }

  hintLurking() {
    if (this.lurkHinted) return;
    this.lurkHinted = true;
    this.game.hud.message('불빛 끝에서 웃음소리가 난다', 4);
  }

  // ---------- 전원 ----------
  // 차단기를 올렸다: 가까운 등부터 하나씩 들어온다
  restorePower(cell, radius, wait = 0) {
    for (const lamp of this.game.level.fixtures.deadAround(cell, radius)) {
      lamp.delay += wait;
      this.restoring.push(lamp);
    }
  }

  _restoreLamps(dt) {
    const { restoring } = this;
    for (let i = restoring.length - 1; i >= 0; i--) {
      restoring[i].delay -= dt;
      if (restoring[i].delay > 0) continue;
      this.game.level.fixtures.restore(restoring[i].cell);
      restoring.splice(i, 1);
    }
  }

  // ---------- 정신력 ----------
  // 그것이 가까이 있거나 어둠 속에 있으면 깎인다
  _drainSanity(dt) {
    const { player, level, lights, entity, fx, hud } = this.game;
    const proximity = entity.proximity();
    const dark = lights.localLight < 0.25 && !player.flashlight.on;
    const drain = proximity * 0.045 + (dark ? level.theme.darkDrain ?? DARK_DRAIN : 0);
    player.sanity = clamp01(player.sanity + dt * (drain ? -drain : 0.004));
    if (player.sanity < 0.4 && Math.random() < dt * 0.15) fx.kick(0.35);
    if (player.sanity >= 0.15 || player.frozen || player.focused) return;
    this.dreadT -= dt;
    if (this.dreadT > 0) return;
    this.dreadT = DREAD_EVERY;
    this._makeNoise(999);
    fx.glitch = 0.5;
    hud.message('정신력 위태 · 소음 발생');
  }

  // 플레이어가 실제로 낸 소리도 들린다
  _listenToMic(dt) {
    const loud = this.game.audio.mic.level();
    this.noise = Math.max(this.noise, loud);
    this.micT -= dt;
    if (loud <= 0.35 || this.micT > 0 || this.game.player.frozen) return;
    this.micT = MIC_EVERY;
    this._makeNoise(5 + loud * 20);
  }
}
