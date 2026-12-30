import * as THREE from 'three';
import { LEVELS } from './themes.js';
import { Level, WALL } from './level.js';
import { Player } from './player.js';
import { Hound } from './entities/hound.js';
import { Doll } from './entities/doll.js';
import { Nothing } from './entities/none.js';
import { Molt } from './entities/smiler.js';
import { LightRig } from './lights.js';
import { AudioEngine } from './audio.js';
import { VHS } from './vhs.js';
import { HUD } from './hud.js';
import { makeTextures } from './textures.js';
import { randomSeed } from './rng.js';
import { createMenu } from './menu.js';
import { loadProgress, recordClear, markSeen } from './progress.js';
import { Recording, loadArchive } from './horror/recording.js';
import { defaults, setupOptions, displayOptions } from './horror/options.js';
import { createMonitor } from './horror/monitor.js';
import { postscript } from './horror/postscript.js';
import { prepareCreature } from './horror/creatures/sculpt.js';
import { createMouseLook } from './horror/mouseLook.js';

const params = new URLSearchParams(location.search);
const TEST = params.has('test'); // 자동 테스트용: 포인터 락 없이 동작
const $ = (id) => document.getElementById(id);

const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.05, 80);
scene.add(camera);

const tex = makeTextures(renderer);
const vhs = new VHS(renderer);
const lights = new LightRig(scene);
const player = new Player(camera);
// 레벨마다 다른 엔티티. 테마의 entity.kind 로 고른다
const entities = { hound: new Hound(tex), doll: new Doll(tex), molt: new Molt(tex), none: new Nothing() };
for (const e of Object.values(entities)) scene.add(e.mesh);
let entity = entities.hound;
const hud = new HUD();
let audio = null;
let recording, monitor;
const archive = loadArchive();

const game = {
  state: 'title',
  time: 0,
  levelIndex: 0,
  level: null,
  have: 0,
  elapsed: 0,
  deaths: 0,
  notes: new Set(),
  glitch: 0,
  fade: 1,
  caughtT: 0,
  transT: 0,
  sanityT: 0,
  micT: 0,
  noise: 0,
  levelT: 0,
  menuGlitch: 0,
  target: null,
  powerQ: [], // 차단기를 올린 뒤 차례로 켜질 등
  idleT: 0, // 시작 화면에서 아무 입력 없이 지난 시간
  scare: null, // 시작 화면 점프스케어 진행 상태
  scared: false,
};

// 설정: 감도·음량·밝기. 타이틀과 일시정지 화면의 슬라이더가 같은 값을 공유한다
const SETTINGS_KEY = 'noclip.settings';
const settings = { ...defaults };
try {
  const old = Number(localStorage.getItem('noclip.sens'));
  if (old) settings.sens = old;
  Object.assign(settings, JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'));
} catch {}

setupOptions(settings);
function applySettings() {
  audio?.configure(settings);
  player.configure(settings);
  vhs.configure(settings);
  lights.reduceFlash = settings.reduceFlash;
  if (game.level) vhs.uniforms.exposure.value = game.level.theme.exposure * settings.bright;
  displayOptions(settings);
}

const ITEM_LABEL = {
  tape: '원본 테이프 회수',
  fuse: '퓨즈 줍기',
  key: '열쇠 줍기',
  token: '탈의실 토큰 줍기',
  battery: '건전지 줍기',
  water: '아몬드 워터 마시기',
  breaker: '차단기 올리기',
  note: '쪽지 읽기',
};
const DXY = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

// ---------- 레벨 ----------
function loadLevel(index, seed) {
  game.postscript = null;
  $('screen-end').classList.remove('recovered');
  monitor?.reset();
  clearTimeout(game.intro);
  game.titleView = null;
  game.target = null;
  game.sanityT = game.noise = lights.blackout = 0;
  hud.message('', 0.01);
  hud.prompt('');
  hud.el.tc.classList.add('hidden');
  vhs.uniforms.white.value = 0;
  if (game.level) {
    scene.remove(game.level.root);
    game.level.dispose();
  }
  const theme = LEVELS[index];
  const level = new Level(theme, seed, tex);
  Object.assign(game, { level, levelIndex: index, seed, have: 0, powerQ: [], lurkHint: false });
  scene.add(level.root);
  scene.fog = new THREE.Fog(theme.fog.color, theme.fog.near, theme.fog.far);
  camera.far = theme.fog.far + 4;
  camera.updateProjectionMatrix();
  scene.background = new THREE.Color(theme.fog.color);
  lights.setLevel(level);
  vhs.uniforms.exposure.value = theme.exposure * settings.bright;

  const [sx, sy] = level.spawnCell;
  const c = level.center(sx, sy);
  let yaw = 0;
  for (let d = 0; d < 4; d++) {
    if (level.getEdge(sx, sy, d) !== WALL) {
      yaw = Math.atan2(-DXY[d][0], -DXY[d][1]);
      break;
    }
  }
  player.reset(c.x, c.z, yaw);
  player.flashOn = false;
  for (const e of Object.values(entities)) e.hide();
  entity = entities[theme.entity.kind];
  entity.reset(level, theme);
  prepareCreature(renderer, scene, camera, vhs.rt, entity, tex);
  recording = new Recording({ game, player, camera, entity, audio, tex, settings, vhs, hud, archive });
  if (audio) {
    audio.setTheme(theme);
    audio.setEntityKind(theme.entity.kind);
    audio.attachEntity(entity.audioAnchor);
    audio.setLevel(level);
  }
  updateObjective();
  if (TEST) window.__noclip.level = level;
}

function updateObjective() {
  const lv = game.level;
  const g = lv.theme.goal;
  if (!g) game.objective = '탈출로를 찾아라';
  else game.objective = lv.exit.unlocked ? '비상구로 가라' : `${g.name} ${game.have}/${lv.goalTotal}`;
}

// ---------- 상태 ----------
function showScreen(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('hidden', s.id !== id);
}

function setState(s) {
  mouseLook.reset();
  game.state = s;
  const inGame = s === 'playing' || s === 'reading' || s === 'caught' || s === 'transition';
  hud.show(inGame);
  if (inGame) showScreen(null);
  if (s !== 'reading') hud.closeNote();
  player.frozen = s !== 'playing';
}

function unlockPointer() {
  if (document.pointerLockElement) document.exitPointerLock();
}

function ensureAudio() {
  if (!audio) {
    audio = new AudioEngine(camera);
    audio.setEntityKind(entity.cfg.kind);
    audio.attachEntity(entity.audioAnchor);
    audio.configure(settings);
    if (game.level) {
      audio.setTheme(game.level.theme);
      audio.setLevel(game.level);
    }
  }
  audio.resume();
}

const progress = loadProgress();

function startGame(index = defaultTape(), fixedSeed) {
  if (game.scare) endTitleScare(false);
  ensureAudio();
  menu.hide();
  game.elapsed = 0;
  game.deaths = 0;
  game.notes.clear();
  player.battery = 100;
  const seed = params.has('seed') ? Number(params.get('seed')) : randomSeed();
  loadLevel(Math.max(0, Math.min(LEVELS.length - 1, index | 0)), fixedSeed ?? (Number.isFinite(seed) ? seed : randomSeed()));
  beginLevel();
}

function defaultTape() {
  return Math.max(0, Math.min(LEVELS.length - 1, Number(params.get('level')) | 0));
}

function beginLevel() {
  const t = game.level.theme;
  game.levelT = 0;
  setState('playing');
  game.fade = 0;
  game.glitch = 0.8;
  hud.titleCard(t.code, `${t.subtitle} · ${t.name}`, t.hint);
  game.intro = setTimeout(() => {
    if (game.state !== 'playing' || game.level.theme !== t || game.have || hud.msgT > 0) return;
    if (game.levelIndex === 0) hud.message('벽 너머로 빠졌다. 여기서 나가야 한다.', 4);
    if (game.levelIndex === 1) hud.message('손전등이 닿으면 열쇠가 울린다.\n그 소리를 듣고 오는 게 있다.', 4);
  }, 3600);
}

function pause() {
  if (game.state !== 'playing' && game.state !== 'reading') return;
  game.resumeState = game.state;
  game.state = 'paused';
  player.frozen = true;
  player.keys = {};
  showScreen('screen-pause');
  hud.closeNote();
  if (audio) audio.ctx.suspend();
}

function resume() {
  if (game.state !== 'paused') return;
  if (audio) audio.resume();
  showScreen(null);
  setState(game.resumeState || 'playing');
  if (game.state === 'reading') hud.openNote(game.readingText);
  mouseLook.lock();
}

function toTitle() {
  unlockPointer();
  if (audio) {
    audio.resume();
    audio.setHum(0);
    audio.setStatic(0);
    audio.setEntityMood(false, false);
    audio.setBreath(0);
    audio.stopScape();
  }
  loadLevel(0, 1996);
  setState('title');
  menu.show('title');
}

// ---------- 상호작용 ----------
const _fwd = new THREE.Vector3();
function findTarget() {
  const lv = game.level;
  const cp = camera.position;
  player.forward(_fwd);
  let best = null;
  let bestScore = Infinity;
  for (const it of lv.items) {
    if (it.taken) continue;
    const w = lv.wrapDelta(it.x - cp.x, it.z - cp.z);
    const dx = w.x;
    const dy = it.mesh.position.y - cp.y;
    const dz = w.z;
    const d = Math.hypot(dx, dy, dz);
    // 거리는 수평으로 잰다. 물속 바닥에 가라앉은 것도 물가에서 손을 뻗어 주울 수 있게
    const hd = Math.hypot(dx, dz);
    if (hd > 2.4 || d > 3.2 || !lv.lineOfSight(cp.x, cp.z, it.x, it.z)) continue;
    const dot = (dx * _fwd.x + dy * _fwd.y + dz * _fwd.z) / d;
    if (dot < 0.82 && hd > 1.1) continue;
    const score = d * (2 - dot);
    if (score < bestScore) {
      bestScore = score;
      best = { kind: 'item', it };
    }
  }
  const ex = lv.exit;
  const we = lv.wrapDelta(ex.x - cp.x, ex.z - cp.z);
  const de = Math.hypot(we.x, we.z);
  if (ex.kind === 'door' && de < 1.7 && de < bestScore && lv.lineOfSight(cp.x, cp.z, ex.x, ex.z)) best = { kind: 'exit' };
  return best;
}

function promptFor(t) {
  if (!t) return '';
  if (t.kind === 'exit') {
    const lv = game.level;
    if (lv.exit.unlocked) return '[E] 비상구 열기';
    return `잠겨 있다 — ${lv.theme.goal.name} ${game.have}/${lv.goalTotal}`;
  }
  return `[E] ${ITEM_LABEL[t.it.type]}`;
}

function interact() {
  if (player.focused) return;
  if (game.state === 'reading') {
    setState('playing');
    return;
  }
  if (game.state !== 'playing') return;
  const t = findTarget();
  if (!t) return;
  player.reach();
  const lv = game.level;
  if (t.kind === 'exit') {
    if (lv.exit.unlocked) exitLevel();
    else audio.denied();
    return;
  }
  const it = t.it;
  recording.pickup();
  if (it.type === 'note' || it.type === 'tape') {
    if (it.type === 'tape') {
      it.taken = true;
      it.mesh.visible = false;
      game.readingText = recording.readTape();
    } else {
      game.notes.add(it.text);
      game.readingText = it.text;
    }
    hud.openNote(game.readingText);
    hud.prompt('');
    setState('reading');
    audio.click();
    return;
  }
  it.taken = true;
  game.glitch = Math.max(game.glitch, 0.15);
  if (it.fixed) {
    // 벽에 붙은 차단기: 손잡이를 올리면 주변 등이 차례로 살아난다. 소리가 커서 그것도 듣는다
    it.mesh.userData.setOn(true);
    audio.breaker();
    for (const p of lv.powerUp(...it.cell, lv.theme.goal.power ?? 1)) game.powerQ.push({ i: p.i, at: game.time + p.delay });
    entity.hear(it.x, it.z, 24, lv);
  } else {
    it.mesh.visible = false;
    if (it.shadow) it.shadow.visible = false;
    audio.pickup();
  }
  if (it.type === lv.theme.goal?.item) {
    const g = lv.theme.goal;
    game.have++;
    if (!it.fixed) {
      audio.cue(it.type === 'key' ? 'metal' : 'tick', it.x, it.z, 0.6);
      if (it.type === 'fuse') {
        entity.hear(it.x, it.z, 5, lv);
        game.noise = Math.max(game.noise, 0.3);
      }
    }
    if (game.have >= lv.goalTotal && !lv.exit.unlocked) {
      lv.exit.unlocked = true;
      lv.exit.obj.setUnlocked(true);
      audio.unlock();
      if (!it.fixed) hud.message(it.type === 'key' ? '세 번째 자물쇠가 풀렸다.\n비상구로 가라.' : '어딘가에서 전원이 들어오는 소리가 났다.\n비상구로 가라.', 5);
    } else if (it.fixed && game.have === 2) {
      hud.message('차단기 2/3  ·  허물이 불빛 안으로 들어온다', 3);
    } else hud.message(`${g.done || `${g.name} 획득`} (${game.have}/${lv.goalTotal})`);
    updateObjective();
  } else if (it.type === 'battery') {
    player.battery = Math.min(100, player.battery + 45);
    hud.message('건전지를 갈아 끼웠다');
  } else if (it.type === 'water') {
    player.sanity = Math.min(1, player.sanity + 0.45);
    player.stamina = 1;
    player.exhausted = false;
    hud.message('아몬드 워터. 머리가 조금 맑아진다');
  }
}

function exitLevel() {
  recording.cancel();
  audio.setTension(0, 0);
  recordClear(progress, game.levelIndex, game.levelT, LEVELS.length);
  setState('transition');
  game.transT = 0;
  // 빛 속으로 걸어 들어가면 하얗게, 문을 열고 나가면 까맣게 사라진다
  game.transWhite = game.level.exit.kind === 'light';
  if (game.transWhite) audio.enterLight();
  else audio.setStatic(0.5, 0.4);
  player.keys = {};
}

function caught(variant) {
  if (game.level.wrap || game.state !== 'playing') return;
  recording.caught(variant);
  markSeen(progress, game.levelIndex);
  setState('caught');
  game.caughtT = 0;
  game.deaths++;
  audio.jumpscare();
  player.keys = {};
}

// ---------- 루프 ----------
function update(dt) {
  const s = game.state;
  const lv = game.level;
  game.glitch = Math.max(0, game.glitch - dt * 1.4);
  vhs.uniforms.time.value = game.time;

  if (s === 'title') {
    // 타이틀 뒤로 레벨 0에서 가장 넓은 방을 천천히 둘러본다
    if (!game.titleView || game.titleView.level !== lv) {
      let best = null;
      for (const r of lv.rooms) if (!best || r.w * r.h > best.w * best.h) best = r;
      const c = best ? { x: (best.x0 + best.w / 2) * lv.S, z: (best.y0 + best.h / 2) * lv.S } : lv.center(...lv.spawnCell);
      const view = lv.landmarks?.[0];
      game.titleView = view ? { level: lv, x: view.x, z: view.z, yaw: Math.atan2(view.x-view.tx, view.z-view.tz) } : { level: lv, ...c, yaw: 0.6 };
    }
    const sc = game.scare;
    camera.position.set(game.titleView.x, 1.55, game.titleView.z);
    if (sc) camera.rotation.set(sc.pitch, sc.yaw, 0);
    else camera.rotation.set(-0.05, game.titleView.yaw + (settings.comfort ? 0 : Math.sin(game.time * 0.09) * 0.12), 0);
    updateTitleScare(dt);
    lights.update(dt, game.time, camera.position, entity);
    vhs.uniforms.fade.value = game.scare ? game.scare.fade : 0.91;
    vhs.uniforms.stress.value = 0;
    vhs.uniforms.glitch.value = Math.max(game.glitch, game.menuGlitch);
    return;
  }
  if (s === 'ending') return game.postscript?.(dt);
  if (s === 'paused' || s === 'dead') return;

  if (s === 'reading') return;
  if (s === 'playing' || s === 'transition') game.elapsed += dt;
  if (s === 'playing') game.levelT += dt;
  game.fade = Math.min(1, game.fade + dt * 0.8);

  mouseLook.update(dt);
  const { steps } = player.update(dt, lv, game.time);
  // 오디오 레벨 미터: 발소리·마이크 소리가 튀었다가 서서히 가라앉는다
  game.noise = Math.max(0, game.noise - dt * 1.2);
  for (const loud of steps) {
    game.noise = Math.max(game.noise, loud);
    audio.footstep(lv.surfaceAt(player.pos.x, player.pos.z), loud);
    lv.ripple(player.pos.x, player.pos.z, 0.5 + loud, 0.2 + loud * 0.4);
    entity.hear(player.pos.x, player.pos.z, loud * 17, lv);
  }

  player.lit = lights.update(dt, game.time, camera.position, entity);
  audio.update(dt, { cam: camera.position, lights, player });

  if (s === 'caught') updateCaught(dt);
  else if (s === 'playing') {
    const ev = entity.update(dt, { level: lv, have: game.have, player, time: game.time, camera, comfort: settings.comfort, glitch: game.glitch });
    for (const e of ev) {
      recording.signal(e);
      if (e === 'awake') {
        lights.flash(1.4);
        audio.stinger();
        game.glitch = 0.7;
        hud.message(entity.awakeMessage, 4);
      } else if (e === 'stall') {
        hud.message('허물이 멈췄다. 지금 비상구로 뛰어!', 3);
      } else if (e === 'pursuit') {
        audio.entityAlert();
        hud.message(lv.exit.unlocked ? '비상구까지 뛰어!' : '뛰어! 켜진 등 아래로 가면 허물이 느려진다.', 3);
      } else if (e === 'chase') {
        audio.stinger();
        audio.entityAlert();
        game.glitch = 0.9;
      } else if (e === 'listen') audio.entityListen();
      else if (e === 'step') audio.entityStep(entity.chasing);
      else if (e === 'flee') {
        audio.entityFlee();
        game.glitch = Math.max(game.glitch, 0.4);
      } else if (e === 'lurk') {
        audio.entityLurk();
        if (!game.lurkHint) {
          game.lurkHint = true;
          hud.message('그것이 불빛 가장자리에서 기다린다', 4);
        }
      }
      else if (e === 'caught' && s !== 'transition') caught();
    }
  }
  if (game.state === 'dead') return;
  lv.update(game.time);
  // 차단기를 올린 뒤 가까운 등부터 하나씩 들어온다
  if (game.powerQ.length) {
    game.powerQ = game.powerQ.filter((p) => {
      if (p.at > game.time) return true;
      lv.restoreFixture(p.i);
      return false;
    });
  }

  // 정신력: 그것이 가까이 있거나 어둠 속에 있으면 깎인다
  const prox = entity.proximity();
  const dark = player.lit < 0.25 && !player.flashOn;
  player.sanity -= dt * (prox * 0.045 + (dark ? (lv.theme.darkDrain ?? 0.007) : 0));
  if (prox === 0 && !dark) player.sanity += dt * 0.004;
  player.sanity = Math.max(0, Math.min(1, player.sanity));
  if (!lv.wrap && player.sanity < 0.15 && s === 'playing') {
    game.sanityT -= dt;
    if (game.sanityT <= 0) {
      game.sanityT = 12;
      audio.cue('breath', player.pos.x, player.pos.z);
      entity.hear(player.pos.x, player.pos.z, 7, lv);
      game.glitch = 0.5;
      hud.message('숨소리가 새어 나왔다');
    }
  }
  if (player.sanity < 0.4 && Math.random() < dt * 0.15) game.glitch = Math.max(game.glitch, 0.35);

  // 마이크
  let mic = null;
  if (audio.mic) {
    mic = Math.max(0, Math.min(1, (audio.micLevel() - 0.015) / 0.12));
    game.noise = Math.max(game.noise, mic);
    game.micT -= dt;
    if (mic > 0.35 && game.micT <= 0 && s === 'playing') {
      game.micT = 0.4;
      entity.hear(player.pos.x, player.pos.z, 5 + mic * 20, lv);
    }
  }

  if (game.state === 'playing') {
    game.target = player.focused ? null : findTarget();
    hud.prompt(promptFor(game.target));
    recording.update(dt);
    // 빛이 새어 나오는 탈출로는 걸어 들어가기만 하면 된다
    const ex = lv.exit;
    if (ex.kind === 'light') {
      const w = lv.wrapDelta(ex.x - player.pos.x, ex.z - player.pos.z);
      if (Math.hypot(w.x, w.z) < 0.85) exitLevel();
    }
  } else hud.prompt('');

  if (s === 'transition') {
    game.transT += dt;
    if (game.transWhite) {
      // 빛 속으로: 앞으로 천천히 끌려 들어가며 화면이 하얗게 탄다
      vhs.uniforms.white.value = Math.min(1, game.transT / 2.4) * (settings.reduceFlash ? 0.12 : 1);
      if (settings.reduceFlash) game.fade = Math.max(0, 1 - game.transT / 2.4);
      player.pos.x -= Math.sin(player.yaw) * dt * 0.6;
      player.pos.z -= Math.cos(player.yaw) * dt * 0.6;
    } else game.fade = Math.max(0, 1 - game.transT / 1.4);
    if (game.transT > (game.transWhite ? 3.2 : 1.8)) {
      vhs.uniforms.white.value = 0;
      const next = game.levelIndex + 1;
      if (next < LEVELS.length) {
        loadLevel(next, randomSeed());
        audio.setStatic(0, 0.3);
        beginLevel();
      } else endGame();
      return;
    }
  }

  // 오디오 · 화면 효과
  const stress = prox * 0.85 + (1 - player.sanity) * 0.5;
  audio.setHum(lights.localLight);
  if (s !== 'caught') audio.setStatic(game.glitch * 0.5 + prox * 0.06 + (s === 'transition' ? 0.4 : 0));
  audio.heartbeat(dt, prox);
  audio.setBreath(player.exhausted ? 1 : player.sprinting ? 0.4 : 0);
  audio.setEntityMood(entity.active, entity.chasing);
  if (audio.ambient(dt) === 'bell') hud.message('…종이 울린다', 3);

  vhs.uniforms.glitch.value = Math.min(1, game.glitch);
  vhs.uniforms.stress.value = Math.min(1, stress);
  vhs.uniforms.fade.value = game.fade;

  hud.update(dt, {
    elapsed: game.elapsed,
    battery: player.battery,
    flashOn: player.flashOn,
    sanity: player.sanity,
    stamina: player.stamina,
    exhausted: player.exhausted,
    levelCode: lv.theme.code,
    objective: game.objective,
    noise: game.noise,
    micOn: !!audio.mic,
  });
}

// ---------- 시작 화면 점프스케어 ----------
// 시작 화면을 가만히 보고 있으면, 불이 깜빡일 때마다 방 저편의 그것이 조금씩 가까워지다가 화면으로 덮쳐 온다
const IDLE_FIRST = 40;
const IDLE_AGAIN = 150;

function updateTitleScare(dt) {
  if (game.scare && (menu.current !== 'title' || settings.reduceFlash || settings.comfort || !settings.impact)) endTitleScare(false);
  if (!settings.impact || settings.reduceFlash || settings.comfort) return;
  if (!game.scare) {
    if (!menu.open || menu.current !== 'title' || document.hidden || entity !== entities.hound) {
      game.idleT = 0;
      return;
    }
    game.idleT += dt;
    if (game.idleT > (game.scared ? IDLE_AGAIN : IDLE_FIRST)) startTitleScare();
    return;
  }
  const sc = game.scare;
  const e = entity;
  sc.t += dt;
  const t = sc.t;
  const at = (step, time) => sc.step === step && t >= time;
  if (at(0, 0)) {
    lights.flash(0.35);
    sc.step = 1;
  } else if (at(1, 0.35)) {
    placeTitleEntity(10);
    if (audio) audio.setEntityMood(true, false);
    sc.step = 2;
  } else if (at(2, 1.6)) {
    if (audio) audio.entityListen();
    sc.step = 3;
  } else if (at(3, 2.7)) {
    lights.flash(0.3);
    sc.step = 4;
  } else if (at(4, 2.95)) {
    placeTitleEntity(4.5);
    sc.step = 5;
  } else if (at(5, 4.1)) {
    lights.flash(0.18);
    sc.step = 6;
  } else if (at(6, 4.25)) {
    // 덮친다: 메뉴가 사라지고 얼굴이 화면을 채운다
    placeTitleEntity(1.3);
    document.body.classList.add('scare');
    e.jumpscarePose(camera);
    if (audio) audio.jumpscare();
    sc.step = 7;
  } else if (at(7, 5.4)) {
    sc.fade = 0;
    e.hide();
    if (audio) audio.setStatic(0.15, 0.1);
    sc.step = 8;
  } else if (at(8, 6.1)) {
    endTitleScare(true);
    return;
  }

  if (sc.step >= 2 && sc.step <= 6) {
    // 뒷다리로 일어선 채 이쪽을 보고 서 있다
    e.state = 'wander';
    e.listenT = 9;
    e.rise = 1;
    e._animate(dt, game.time, false);
    e.mesh.rotation.y = e.yaw;
  }
  if (sc.step === 7) {
    game.glitch = t < 4.75 ? 0.3 : 1;
    const toward = Math.hypot(camera.position.x - e.pos.x, camera.position.z - e.pos.z);
    e.mesh.updateMatrixWorld(true);
    e.head.getWorldPosition(_head);
    const dx = _head.x - camera.position.x;
    const dz = _head.z - camera.position.z;
    if (Math.hypot(dx, dz) > 0.55 && toward > 0.3) {
      e.pos.x += ((camera.position.x - e.pos.x) / toward) * dt * 3;
      e.pos.z += ((camera.position.z - e.pos.z) / toward) * dt * 3;
    }
    e.syncMesh();
    if (e.faceCamera) e.faceCamera(camera);
    else e.head.lookAt(camera.position);
    // 고개가 얼굴 쪽으로 끌려간다
    const pitch = Math.atan2(_head.y - camera.position.y, Math.hypot(dx, dz));
    sc.pitch += (pitch - sc.pitch) * Math.min(1, dt * 10);
  }
}

function startTitleScare() {
  game.scare = { t: 0, step: 0, yaw: camera.rotation.y, pitch: 0, fade: 0.91, hair: entity.hair ? entity.hair.rotation.clone() : null };
}

// 카메라 정면 d 미터 (벽에 가리거나 벽 속이면 더 가까이)
function placeTitleEntity(d) {
  const sc = game.scare;
  const lv = game.level;
  const e = entity;
  const cp = camera.position;
  const fx = -Math.sin(sc.yaw);
  const fz = -Math.cos(sc.yaw);
  let x = cp.x + fx * 1.3;
  let z = cp.z + fz * 1.3;
  for (let k = d; k >= 1.3; k -= 0.5) {
    const px = cp.x + fx * k;
    const pz = cp.z + fz * k;
    if (lv.lineOfSight(cp.x, cp.z, px, pz) && !lv.hitsCollider(px, pz, 0.45)) {
      x = px;
      z = pz;
      break;
    }
  }
  e.pos.set(x, 0, z);
  e.yaw = Math.atan2(cp.x - x, cp.z - z);
  e.syncMesh();
  e.mesh.rotation.y = e.yaw;
  e.mesh.visible = true;
}

function endTitleScare(glitch) {
  const sc = game.scare;
  game.scare = null;
  game.idleT = 0;
  game.scared = true;
  document.body.classList.remove('scare');
  entity.hide();
  entity.reset(game.level, game.level.theme);
  if (sc && sc.hair && entity.hair) entity.hair.rotation.copy(sc.hair);
  if (audio) {
    audio.setStatic(0, 0.4);
    audio.setEntityMood(false, false);
  }
  if (glitch) game.glitch = 0.8;
}

for (const type of ['pointermove', 'pointerdown', 'keydown', 'wheel']) {
  addEventListener(type, () => (game.idleT = 0), { passive: true });
}

const _head = new THREE.Vector3();
function updateCaught(dt) {
  game.caughtT += dt;
  // 처음엔 얼굴이 또렷하게 보이고, 마지막에 테이프가 완전히 찢어진다
  game.glitch = game.caughtT < 0.9 ? 0.2 : game.caughtT < 1.24 ? 1 : 0.35;
  // 그것이 덮쳐 오는 자세를 잡고, 고개가 강제로 그것을 향한다
  entity.yaw = Math.atan2(player.pos.x - entity.pos.x, player.pos.z - entity.pos.z);
  entity.mesh.rotation.y = entity.yaw;
  entity.jumpscarePose(camera);
  entity.mesh.updateMatrixWorld(true);
  entity.head.getWorldPosition(_head);
  const dx = _head.x - camera.position.x;
  const dy = _head.y - camera.position.y;
  const dz = _head.z - camera.position.z;
  const yaw = Math.atan2(-dx, -dz);
  const pitch = Math.atan2(dy, Math.hypot(dx, dz));
  let dyaw = yaw - player.yaw;
  while (dyaw > Math.PI) dyaw -= Math.PI * 2;
  while (dyaw < -Math.PI) dyaw += Math.PI * 2;
  const k = Math.min(1, dt * (settings.comfort ? 5 : 9 + 5 * recording.forceAtContact));
  player.yaw += dyaw * k;
  player.pitch += (pitch - player.pitch) * k;
  // 얼굴이 화면을 채울 때까지 다가온다 (몸 중심이 아니라 머리 기준)
  const toward = Math.hypot(player.pos.x - entity.pos.x, player.pos.z - entity.pos.z);
  if (Math.hypot(dx, dz) > 0.55 && toward > 0.3) {
    entity.pos.x += ((player.pos.x - entity.pos.x) / toward) * dt * 3;
    entity.pos.z += ((player.pos.z - entity.pos.z) / toward) * dt * 3;
    game.level.collide(entity.pos, 0.24);
  }
  entity.syncMesh();
  if (entity.faceCamera) entity.faceCamera(camera);
  else entity.head.lookAt(camera.position);
  recording.drop(game.caughtT);
  if (game.caughtT > 1.45) {
    setState('dead');
    unlockPointer();
    audio.setStatic(0.15, 0.2);
    audio.setEntityMood(false, false);
    const hint = { hound: '발소리가 멎은 자리를 뒤진다. C로 조용히 비켜라.', doll: '빛을 비추고 시선을 고정한 채 물러나라.', molt: entity.shedReady ? '허물은 빛 속에서도 쫓아온다. 코너를 돌고 등 아래로 달려라.' : '허물이 손전등을 본다. 불을 끄고 켜진 등 아래로 가라.' };
    audio.setBreath(0);
    audio.setTension(0, 0);
    vhs.uniforms.glitch.value = 0.32;
    $('dead-text').textContent = `${game.level.theme.code} · 중단 ${game.deaths}회\n${hint[entity.cfg.kind]}`;
    showScreen('screen-dead');
  }
}

function retry() {
  ensureAudio();
  audio.setStatic(0, 0.1);
  loadLevel(game.levelIndex, game.seed);
  entity.grace += Math.min(12, game.deaths * 3);
  player.battery = Math.max(player.battery, 60);
  beginLevel();
  mouseLook.lock();
}

function playArchive(replay = true) {
  menu.hide();
  ensureAudio();
  loadLevel(0, 1996);
  game.postscript = postscript({ level: game.level, stage: recording.stage, camera, audio, lights, entity, vhs, settings }, replay);
  setState('ending');
  showScreen('screen-end');
  game.postscript(0);
}

function endGame() {
  setState('ending');
  unlockPointer();
  audio.setStatic(0.08, 0.5);
  audio.setEntityMood(false, false);
  audio.setHum(0);
  const sec = Math.floor(game.elapsed);
  const total = LEVELS.reduce((n, l) => n + l.notes.length, 0);
  $('screen-end').querySelector('h2').textContent = '■ STOP';
  $('screen-end').querySelector('.sub').textContent = '96–1015  /  테이프 회수 완료';
  $('end-text').textContent =
    `녹화 시간 ${Math.floor(sec / 60)}분 ${sec % 60}초\n` +
    `발견한 쪽지 ${game.notes.size}/${total}장\n` +
    `테이프가 끊긴 횟수 ${game.deaths}회\n\n` +
    recording.ending(progress);
  if (archive.length === 4) playArchive(false);
  showScreen('screen-end');
}

function render() {
  monitor?.before();
  if (game.level) game.level.updateView(camera.position, (scene.fog ? scene.fog.far : 60) + 8);
  vhs.render(scene, camera);
  monitor?.after();
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (game.state !== 'paused' && game.state !== 'dead' && game.state !== 'reading') game.time += dt;
  update(dt);
  render();
}

function resize() {
  const w = innerWidth;
  const h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  vhs.setSize(w, h);
}

// ---------- 입력 ----------
addEventListener('resize', resize);
const mouseLook = createMouseLook(canvas, game, player, settings, TEST, pause);
addEventListener('keydown', (e) => {
  if (e.code === 'Tab' && game.state === 'playing') e.preventDefault();
  if (e.code === 'KeyR' && game.state === 'dead' && !e.repeat) retry();
  if (game.state === 'playing' || game.state === 'reading') {
    player.keys[e.code] = true;
    if (e.repeat) return;
    if (e.code === 'KeyE') interact();
    if (e.code === 'KeyV' && !player.focused && game.state === 'playing') recording.scan();
    if (e.code === 'KeyF' && game.state === 'playing') {
      player.toggleFlash();
      audio.click();
    }
    if (e.code === 'Escape' && !document.pointerLockElement) pause();
  }
});
addEventListener('keyup', (e) => {
  player.keys[e.code] = false;
});
addEventListener('blur', () => {
  player.keys = {};
});

$('btn-resume').addEventListener('click', resume);
$('btn-quit').addEventListener('click', toTitle);
$('btn-retry').addEventListener('click', retry);
$('btn-dead-quit').addEventListener('click', toTitle);
$('btn-again').addEventListener('click', toTitle);
$('screen-pause').addEventListener('click', (e) => {
  if (e.target.id === 'screen-pause') resume();
});
for (const el of document.querySelectorAll('[data-setting]')) {
  el.addEventListener('input', () => {
    settings[el.dataset.setting] = Number(el.type === 'checkbox' ? el.checked : el.value);
    applySettings();
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {}
  });
}
// 터치 전용 기기에서는 플레이할 수 없다고 미리 알려준다
if (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches) {
  $('mobile-warn').classList.remove('hidden');
}
$('opt-mic').addEventListener('change', async (e) => {
  if (!e.target.checked) return audio?.disableMic();
  ensureAudio();
  try {
    if (!audio.mic) await audio.enableMic();
  } catch {
    e.target.checked = false;
    alert('마이크를 사용할 수 없습니다.');
  }
});

// ---------- 부팅 ----------
// 메뉴 소리는 오디오가 준비된 뒤에만 (첫 클릭·키 입력 때 만든다)
const UI_SOUNDS = { move: 'uiMove', select: 'uiSelect', back: 'uiBack', denied: 'denied', insert: 'tapeInsert' };
const menu = createMenu({
  archive,
  onArchive: playArchive,
  levels: LEVELS,
  progress: () => progress,
  defaultTape: defaultTape(),
  test: TEST,
  onInsert: mouseLook.lock,
  onStart: (i) => startGame(i),
  onFirstInput: () => ensureAudio(),
  sound: (name) => {
    if (audio) audio[UI_SOUNDS[name]]();
  },
  setGlitch: (pulse, hold) => {
    game.glitch = Math.max(game.glitch, pulse);
    if (hold !== undefined) game.menuGlitch = hold;
  },
});

if (TEST) {
  window.__noclip = {
    get recording() { return recording; },
    settings, applySettings, vhs, renderer, update, render, caught, pause, resume, retry, toTitle,
    game,
    player,
    entities,
    get entity() {
      return entity;
    },
    get audio() {
      return audio;
    },
    lights,
    startGame,
    menu,
    progress,
    interact,
    loadLevel,
    LEVELS,
    camera,
    scareNow: () => {
      game.idleT = 1e9;
    },
  };
  monitor = createMonitor(window.__noclip);
}

resize();
loadLevel(0, 1996);
applySettings();
menu.show('title');
requestAnimationFrame(frame);
window.__booted = true;
$('loading').classList.add('hidden');
