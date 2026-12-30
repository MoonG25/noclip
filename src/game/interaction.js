// 상호작용: 바라보는 것을 고르고, 손을 뻗어 줍거나 조작한다.
import * as THREE from 'three';

const REACH = 2.4; // 수평 거리. 물속 바닥에 가라앉은 것도 물가에서 손을 뻗어 주울 수 있게 높이는 따로 본다
const REACH_3D = 3.2;
const CLOSE = 1.1; // 이보다 가까우면 바라보지 않아도 닿는다
const DOOR_REACH = 1.7;
const VIEW_COS = 0.82;

const LABELS = {
  tape: '녹음 원본 회수',
  fuse: '퓨즈 줍기',
  key: '열쇠 줍기',
  battery: '건전지 줍기',
  water: '아몬드 워터 마시기',
  breaker: '차단기 올리기',
  note: '쪽지 읽기',
};

const _forward = new THREE.Vector3();

// 닿는 것 중 가장 가깝고 똑바로 보고 있는 아이템, 또는 비상구. 없으면 null
export function findTarget({ grid, items, exit }, camera) {
  const eye = camera.position;
  camera.getWorldDirection(_forward);
  let best = null;
  let bestScore = Infinity;
  for (const item of items) {
    if (item.taken) continue;
    const dx = grid.deltaX(item.x - eye.x);
    const dy = item.object.position.y - eye.y;
    const dz = grid.deltaZ(item.z - eye.z);
    const flat = Math.hypot(dx, dz);
    const d = Math.hypot(flat, dy);
    if (flat > REACH || d > REACH_3D || !grid.lineOfSight(eye.x,eye.z,item.x,item.z)) continue;
    const facing = (dx * _forward.x + dy * _forward.y + dz * _forward.z) / d;
    if (facing < VIEW_COS && flat > CLOSE) continue;
    const score = d * (2 - facing);
    if (score < bestScore) {
      bestScore = score;
      best = item;
    }
  }
  if (exit.kind === 'door') {
    const d = grid.distance(exit.x, exit.z, eye.x, eye.z);
    if (d < DOOR_REACH && d < bestScore) best = exit;
  }
  return best;
}

export function promptFor(target, { level, goal }) {
  if (!target) return '';
  if (target !== level.exit) return `[E] ${LABELS[target.type]}`;
  return target.unlocked ? '[E] 비상구 열기' : `잠겨 있다 — ${goal.tally}`;
}

// 소모품의 효과
const CONSUME = {
  battery({ player, hud }) {
    player.flashlight.charge(45);
    hud.message('건전지를 갈아 끼웠다');
  },
  water({ player, hud }) {
    player.sanity = Math.min(1, player.sanity + 0.45);
    player.stamina = 1;
    player.exhausted = false;
    hud.message('아몬드 워터. 머리가 조금 맑아진다');
  },
};

export function interact(target, game) {
  const { audio, tape, level } = game;
  if (game.player.focused || target.taken) return;
  game.player.reach();
  if (target !== level.exit) game.growth?.take(target);
  if (target.type === 'tape') {
    target.taken = true;
    target.object.visible = false;
    game.go('reading', game.recording.readTape());
  } else if (target === level.exit) {
    if (target.unlocked) game.go('transition');
    else audio.sfx.denied();
  } else if (target.type === 'note') {
    tape.notes.add(target.text);
    audio.sfx.click();
    game.go('reading', target.text);
  } else take(target, game);
}

function take(item, game) {
  const { audio, fx, entity, sim, goal, level } = game;
  item.take();
  game.recording.pickup();
  if (item.type === 'fuse' || item.type === 'key') {
    audio.cue(item.type === 'key' ? 'metal' : 'tick', item.x, item.z, .6);
    if (item.type === 'fuse') {
      entity.hear(item.x, item.z, 5);
      sim.noise = Math.max(sim.noise, .3);
    }
  }
  fx.kick(0.15);
  audio.sfx[item.sound]();
  // 벽에 붙은 차단기: 손잡이를 올리면 주변 등이 차례로 살아난다. 소리가 커서 그것도 듣는다
  if (item.type === 'breaker') {
    sim.restorePower(item.cell, level.theme.goal.power);
    entity.hear(item.x, item.z, item.loudness);
  }
  if (item.type === goal.item) collect(game);
  else CONSUME[item.type](game);
}

function collect({ goal, audio, hud, growth }) {
  goal.collect();
  if (goal.complete) {
    audio.sfx.unlock();
    hud.message('어딘가에서 전원이 들어오는 소리가 났다.\n비상구로 가라.', 5);
  } else if (goal.item === 'breaker' && goal.have === 2) {
    hud.message(growth ? '차단기 2/3  ·  정상등 아래로 물러나라' : '차단기 2/3  ·  허물이 불빛 안으로 들어온다', 3);
  } else hud.message(goal.collected);
  hud.objective(goal.objective);
}
