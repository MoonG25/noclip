import * as T from 'three';
import { State } from '../game/states/state.js';
import { bearing } from '../game/guidance.js';
import { $ } from '../core/dom.js';
import { dispose } from '../broadcast/shop.js';
import { Blueprint, floorAt, D, clamp } from './map.js';
import { Resident } from './hunt.js';
import { build } from './world.js';
import { actor } from './actor.js';
import { HouseSound } from './sound.js';

export class House {
  constructor(game, theme, seed) {
    Object.assign(this, { game, theme, seed, root: new T.Group(), now: 0, fraction: 0, noise: 0 });
    const m = (this.map = new Blueprint(seed));
    this.grid = m.grid;
    this.colliders = {
      resolve: (p, r) => {
        m.resolve(p, r);
        this.enemy.separate(p);
      },
      hits: (x, z, r) => m.grids[game.player.pos.f].hits(x, z, r),
    };
    this.enemy = new Resident(m, (id, q) => {
      if (id === '난간') q = this.enemy.pivot.post;
      this.sound.play(id, q);
      if (game.test) (this.trace ??= []).push([this.now, id, q.x, q.z, q.f]);
    });
    this.actor = actor(this.enemy);
    this.root.add(this.actor.root);
    this.view = build(this);
  }
  groundAt() {
    return floorAt(this.game.player.pos);
  }
  beamBlocked(x, y, z) {
    return y < 0 || y > 5.84 || !this.map.ray(this.game.camera.position, { x, y, z });
  }
  isWaterAt() {
    return false;
  }
  updateView() {}
  mount() {
    const g = this.game,
      { player: p, lights, audio, hud } = g;
    hud.card.style.animationDuration = '1.16s';
    g.stage.scene.add(this.root);
    g.stage.setAir(this.theme.fog);
    lights.hemi.color.set(0xb2bedd);
    lights.hemi.groundColor.set(0x9c6e58);
    lights.hemi.intensity = 0.68;
    p.reset(this.map.spawn.x, this.map.spawn.z, -0.613);
    p.pos.f = 0;
    p.lit = 0.73;
    p.hand.visible = true;
    p.update(0, 0, this);
    if (g.entity) g.stage.scene.remove(g.entity.mesh);
    g.roster.current = this.enemy;
    audio.hush();
    audio.beds.drone.fade(0, 0.05);
    audio.setTension(0);
    this.sound = new HouseSound(this);
    g.fx.stress = g.fx.hold = 0;
    hud.levelCode(this.theme.code);
    hud.objective('열린 현관으로 도망쳐라.');
    $('cue').textContent = '';
    this.actor.update();
    this.view.update();
    this.hide = () => {
      if (document.hidden && g.level === this) g.state.pause();
    };
    document.addEventListener('visibilitychange', this.hide);
  }
  listen() {
    const m = this.game.audio.mixer;
    m.listen(this.game.camera);
    m.tidy();
  }
  dispose() {
    document.removeEventListener('visibilitychange', this.hide);
    this.game.hud.card.style.animationDuration = '';
    this.sound.dispose();
    this.view.dispose();
    dispose(this.root);
    $('house-end')?.remove();
    $('cue').textContent = '';
    delete this.game.player.pos.f;
  }
  scan() {
    const g = this.game,
      p = g.player;
    let next,
      last = -Infinity;
    g.hud.message(() => {
      if (this.now - last >= 8) {
        const path = this.map.nav.path(p.pos, this.map.exit);
        next = path.find((n) => D(n, p.pos) > 0.52) || this.map.exit;
        last = this.now;
      }
      return '열린 현관  ·  ' + bearing(this.grid, p, next);
    }, 2.6);
  }
  step() {
    const g = this.game,
      p = g.player;
    this.now++;
    g.input.mouse.update(1 / 60);
    const step = p.update(1 / 60, g.levelT, this);
    if (step) this.sound.play('step', p.pos);
    this.noise = Math.max(step, this.noise - 1 / 60);
    g.levelT = this.now / 60;
    g.tape.elapsed += 1 / 60;
    // The pavement wins even on an attack frame.
    if (p.pos.x >= 34 && p.pos.z > 4.2 && p.pos.z < 7 && p.pos.f === 0) this.finish = 'safe';
    else if (this.enemy.update(p.pos, p.crouch, step)) this.finish = 'dead';
    if (this.finish) {
      this.actor.update();
      g.go('houseEnd');
      return;
    }
    this.sound.update();
  }
}
class Tape extends State {
  recording = true;
  controllable = true;
  pause() {
    if (!this.done) this.game.go('paused', this.game.mode, true);
  }
  leave() {
    this.game.hud.prompt('');
  }
}
export class HouseState extends Tape {
  playable = true;
  update(dt) {
    const g = this.game,
      l = g.level;
    l.fraction += Math.min(0.1, dt) * 60;
    while (l.fraction >= 1 - 1e-8 && g.state === this) {
      l.fraction--;
      l.step();
    }
    if (g.state !== this) return;
    l.actor.update();
    l.view.update();
    g.fx.fade = Math.min(1, g.fx.fade + dt * 2.7);
    g.fx.stress = g.settings.comfort ? 0 : clamp((4 - l.enemy.dist) / 4) * 0.24;
    g.fx.show();
    g.hud.update(dt, g.player, g.tape.elapsed, l.noise);
  }
  key(k) {
    const g = this.game;
    if (k === 'KeyV') g.level.scan();
    if (k === 'KeyF') g.player.flashlight.toggle();
  }
}
export class HouseEnd extends Tape {
  enter(resume) {
    if (resume) return;
    const g = this.game,
      l = g.level,
      e = l.enemy;
    this.dead = l.finish === 'dead';
    this.t = 0;
    this.done = false;
    g.player.keys.clear();
    g.player.hand.visible = false;
    g.player.flashOn = false;
    g.player.spill.intensity = g.player.flashlight.beam.intensity = 0;
    $('cue').textContent = '';
    g.hud.objective('');
    g.hud.message('', 0.01);
    g.fx.stress = 0;
    this.start = g.camera.position.clone();
    this.quat = g.camera.quaternion.clone();
    if (this.dead) {
      g.progress.recordHouse();
      g.tape.deaths++;
      l.reason =
        e.now - e.tableAt < 260
          ? '같은 식탁을 도는 동안 그는 반대쪽으로 갔다.'
          : e.now - e.palmAt < 310
            ? '난간에 손이 닿았다. 다음엔 그때 반대로 꺾어라.'
            : e.now - e.windowAt < 480
              ? '유리는 시선을 막아 주지 않는다.'
              : '숨을 들이켰을 때 옆으로 비켜라.';
    } else {
      g.progress.recordHouse(g.levelT);
      l.sound.play('end', g.player.pos);
    }
  }
  update(dt) {
    if (this.done) return;
    const g = this.game,
      l = g.level,
      c = g.camera,
      e = l.enemy,
      still = g.settings.comfort;
    const prev = this.t,
      t = (this.t += dt);
    if (this.dead) {
      const u = clamp((t - 0.12) * 1.74);
      if (!still) {
        c.position.copy(this.start);
        c.position.y += (floorAt(e.pos) + 0.134 - this.start.y) * u * u;
        c.lookAt(e.pos.x, floorAt(e.pos) + 1.39 - 1.24 * u, e.pos.z);
        c.rotateZ(-1.4 * u);
        c.quaternion.slerp(this.quat, 1 - clamp(t * 5));
      }
      l.actor.update(t);
      if (prev < 1.57 && t >= 1.57) l.sound.play('off', g.player.pos);
      g.fx.fade = clamp((1.83 - t) * 4.5);
      if (t >= 1.94) return g.go('dead');
    } else {
      const u = still ? 1 : clamp(t / 2.85);
      c.position.set(34.01 + u * 6.66, 1.57 - u * 0.44, 5.6 - u * 0.94);
      c.lookAt(43.24, 1.04, 4.65);
      l.view.update(t);
      g.fx.fade = clamp((3 - t) * 4.3);
      if (t >= 3 - 1e-7) return this.complete();
    }
    g.fx.show();
    g.hud.update(dt, g.player, g.tape.elapsed, 0);
  }
  complete() {
    if (this.done) return;
    this.done = true;
    const g = this.game;
    g.input.unlock();
    g.hud.show(false);
    const el = document.createElement('section');
    el.className = 'screen';
    el.id = 'house-end';
    el.innerHTML =
      '<div class="panel"><h2>■ 녹화 종료</h2><p class="sub">05　옆집　 /　 NEXT DOOR</p><p class="story">탈출 ' +
      Math.round(g.levelT) +
      '초　·　최고 ' +
      g.progress.houseV1.best +
      '초　·　탈출 ' +
      g.progress.houseV1.clears +
      '회</p><button class="btn">◀◀ 다시 녹화　[R]</button><button class="btn ghost">테이프 선택　[Enter]</button></div>';
    document.body.append(el);
    el.querySelector('.btn').onclick = () => this.key('KeyR');
    el.querySelector('.ghost').onclick = () => this.key('Enter');
  }
  key(k) {
    const g = this.game;
    if (this.dead) {
      if (k === 'KeyR') g.states.dead._retry();
      return;
    }
    if (k === 'KeyR') return g.record(5, g.level.seed);
    if (!this.done) {
      if (['Space', 'Enter'].includes(k)) this.complete();
      return;
    }
    if (k === 'Enter') {
      g.go('title');
      g.menu.show('tapes');
    }
  }
}
