import { floorName } from './levels.js';
import { Vector3 } from 'three';
import { D, floorAt } from './map.js';

// The key turns once. Opening is a live part of the chase, even before the gap is passable.
const durations = { secret: 33, side: 22, gate: 42 };
const hinges = Object.keys(durations);
const forward = new Vector3(), delta = new Vector3();
const labels = {
  brass: '황동 열쇠 줍기', iron: '정문 열쇠 줍기', secret: '벽판 열기', side: '빗장 밀기', gate: '정문 열기',
};
const targets = Object.keys(labels);

export class Escape {
  constructor(map) {
    this.map = map;
    this.brass = this.iron = false;
    this.motion = { secret: 0, side: 0, gate: 0 };
  }

  get objective() {
    if (this.motion.gate) return '정문 밖 돌다리를 건너라.';
    if (this.iron) return '정문을 열고 탈출하라.';
    if (this.motion.secret) return '비밀실에서 정문 열쇠를 챙겨라.';
    return this.brass ? '같은 문양의 벽판을 찾아라.' : '황동 열쇠를 찾아라.  [V] 수색 구역';
  }

  hint() {
    const m = this.map;
    if (this.motion.gate) return ['돌다리', m.exit];
    if (this.iron) return ['정문', m.doors.gate.approach];
    if (this.motion.secret) return ['비밀실 안쪽', null];
    const area = this.brass ? m.doors.secret : m.brass;
    const floor = floorName(area.f);
    return [floor + ' ' + area.area + ' 수색', area.hint];
  }

  target(player, camera) {
    const m = this.map, eye = camera.position;
    camera.getWorldDirection(forward);
    const inside = m.inside(player.pos);
    let best, score = -Infinity;
    for (const name of targets) {
      const door = m.doors[name];
      if (door ? this.motion[name] : this[name]) continue;
      if (name === 'iron' && (!m.doors.secret.open || !inside)) continue;
      if (name === 'side' && (!inside || !m.doors.secret.open)) continue;
      const p = door || m[name];
      if (player.pos.f !== p.f || D(p, player.pos) > (door ? 2.05 : 1.95)) continue;
      delta.set(p.x, door ? floorAt(p) + 1.33 : p.y + .055, p.z).sub(eye);
      const distance = delta.length(), dot = delta.normalize().dot(forward);
      if (dot < (distance < 1.2 ? .45 : .73) || dot <= score) continue;
      // Test the near face, not the centre of a solid door or the tabletop.
      const end = eye.clone().addScaledVector(delta, distance - (door ? .36 : .04));
      if (!m.ray(eye, end)) continue;
      best = name;
      score = dot;
    }
    return best;
  }

  prompt(name) {
    if (!name) return '';
    const locked = name === 'secret' && !this.brass || name === 'gate' && !this.iron;
    return '[E] ' + (locked ? '잠금 확인' : labels[name]);
  }

  use(name, level) {
    const { game: g, sound, enemy, wax } = level, m = this.map;
    if (!name || this.motion[name] || this[name] === true) return;
    if (name === 'secret' && !this.brass || name === 'gate' && !this.iron) {
      g.audio.sfx.denied();
      g.hud.message(name === 'secret' ? '세 잎 문양이 새겨진 작은 열쇠 구멍이다.' : '커다란 철제 열쇠가 필요하다.', 2);
      return;
    }
    if (name === 'side' || name === 'iron') {
      if (!m.doors.secret.open || !m.inside(g.player.pos)) return;
    }
    g.player.reach();
    if (name === 'brass' || name === 'iron') {
      this[name] = true;
      g.audio.cue('metal', m[name].x, m[name].z, .6);
      g.hud.message(name === 'brass' ? '황동 열쇠  ·  손잡이에 세 잎이 새겨져 있다.' : '정문 열쇠  ·  뒤를 확인하라.', 2.1);
    } else {
      this.motion[name] = 1 / durations[name];
      sound.play(name, m.doors[name]);
      enemy.alert(m.doors[name], name === 'side' ? .7 : 1);
      if (name === 'secret') {
        wax.awaken();
        g.hud.message('인형은 빛을 비추고 지켜보면 멈춘다.', 2.8);
      } else {
        wax.alert(m.doors[name].approach);
        if (name === 'gate') g.hud.message('돌다리 끝까지 달려라.', 1.6);
      }
    }
    g.hud.objective(this.objective);
    g.hud.prompt('');
  }

  tick() {
    for (const name of hinges) {
      const t = this.motion[name];
      if (!t || t === 1) continue;
      this.motion[name] = Math.min(1, t + 1 / durations[name]);
      this.map.rotateDoor(name, this.motion[name]);
      if (this.motion[name] >= .7 && !this.map.doors[name].open) this.map.unlock(name);
    }
  }

  safe(p) {
    const { exit, doors } = this.map;
    return this.iron && doors.gate.open && p.f === exit.f &&
      p.z >= exit.z - .5 && Math.abs(p.x - exit.x) <= doors.gate.w / 2 + .15;
  }
}
