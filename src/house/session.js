import * as T from 'three';
import { State } from '../game/states/state.js';
import { bearing } from '../game/guidance.js';
import { $ } from '../core/dom.js';
import { dispose } from '../broadcast/shop.js';
import { Blueprint, floorAt, D, clamp } from './map.js';
import { Resident } from './hunt.js';
import { build } from './world.js';
import { actor } from './actor.js';
import { Escape } from './escape.js';
import { locks } from './locks.js';
import { WaxHunt } from './wax.js';
import { HouseSound } from './sound.js';
import { capture } from './capture.js';

export class House {
  constructor(game, theme, seed) {
    Object.assign(this, { game, theme, seed, root: new T.Group(), now: 0, fraction: 0, noise: 0 });
    const m = (this.map = new Blueprint(seed));
    this.grid = m.grid;
    this.colliders = {
      resolve: (p, r) => {
        m.resolve(p, r);
        this.enemy.separate(p);
        this.wax.separate(p, r);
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
    this.view = build(this,this.actor.shadowMap);
    this.escape = new Escape(m);
    this.updateLocks = locks(this);
    this.wax = new WaxHunt(m, this.root, (id, pos) => this.sound.play(id, pos),this.actor.shadowMap);
  }
  groundAt() {
    return floorAt(this.game.player.pos);
  }
  beamBlocked(x, y, z) {
    return y < -8 || y > 23.84 || !this.map.ray(this.game.camera.position, { x, y, z });
  }
  isWaterAt() {
    return false;
  }
  updateView() {}
  mount() {
    const g = this.game,
      { player: p, lights, audio, hud } = g;
    hud.card.style.animationDuration = '1.16s';
    hud.root.classList.add('house');
    g.stage.scene.add(this.root);
    g.stage.setAir(this.theme.fog);
    lights.hemi.color.set(0xb2bedd);
    lights.hemi.groundColor.set(0x9c6e58);
    lights.hemi.intensity = 0.68;
    // Look across the courtyard, along the first pair of lit windows.
    p.reset(this.map.spawn.x, this.map.spawn.z, -.89);
    p.pos.f = 0;
    p.lit = 0.73;
    p.hand.visible = true;
    p.update(0, 0, this);
    if (g.entity) g.stage.scene.remove(g.entity.mesh);
    g.roster.current = this.enemy;
    audio.hush();
    audio.setTension(0);
    this.sound = new HouseSound(this);
    g.fx.stress = g.fx.hold = 0;
    hud.levelCode(this.theme.code);
    hud.objective(this.escape.objective);
    hud.message('', .01);
    hud.prompt('');
    this.updateLocks(0);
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
    this.finishShot = null;
    document.removeEventListener('visibilitychange', this.hide);
    this.game.hud.card.style.animationDuration = '';
    this.game.hud.root.classList.remove('house','house-ending');
    this.sound.dispose();
    this.view.dispose();
    dispose(this.root);
    $('house-end')?.remove();
    $('cue').textContent = '';
    delete this.game.player.pos.f;
  }
  scan() {
    const g = this.game, p = g.player;
    const [area, point] = this.escape.hint();
    if (!point) return g.hud.message(area, 2);
    let next, last = -Infinity;
    g.hud.message(() => {
      if (p.pos.f === point.f && D(p.pos, point) < 2) return area;
      if (this.now - last >= 12) {
        const path = this.map.nav.path(p.pos, point);
        next = path.find(n => D(n, p.pos) > .55) || point;
        if (last === -Infinity) g.audio.guide(next, floorAt(next) + 1.3);
        last = this.now;
      }
      return area + '  ·  ' + bearing(this.grid, p, next);
    }, 2.6);
  }
  step() {
    const g = this.game,
      p = g.player;
    this.now++;
    this.escape.tick();
    g.input.mouse.update(1 / 60);
    const step = p.update(1 / 60, g.levelT, this);
    if (step) this.sound.play('step', p.pos);
    this.noise = Math.max(step, this.noise - 1 / 60);
    g.levelT = this.now / 60;
    g.tape.elapsed += 1 / 60;
    if (this.escape.safe(p.pos)) this.finish = 'safe';
    else if (this.enemy.update(p.pos, p.crouch, step)) this.finish = 'dead';
    else if ((this.killer = this.wax.update(p, g.camera, step))) this.finish = 'dead';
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
    l.updateLocks(l.now);
    g.hud.prompt(l.escape.prompt(l.escape.target(g.player, g.camera)));
    g.fx.fade = Math.min(1, g.fx.fade + dt * 2.7);
    g.fx.stress = g.settings.comfort || !l.enemy.los ? 0 : clamp((4 - l.enemy.dist) / 4) * 0.24;
    g.fx.show();
    g.hud.update(dt, g.player, g.tape.elapsed, l.noise);
  }
  key(k) {
    const g = this.game;
    if (k === 'KeyE') {
      const l = g.level;
      l.escape.use(l.escape.target(g.player, g.camera), l);
      l.updateLocks(l.now);
    }
    if (k === 'KeyV') g.level.scan();
    if (k === 'KeyF') g.player.flashlight.toggle();
  }
}
export class HouseEnd extends Tape {
  enter(resume) {
    if (resume) return;
    const g = this.game,
      l = g.level;
    this.dead = l.finish === 'dead';
    g.hud.root?.classList.add('house-ending');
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
    if (this.dead) {
      // HouseEnd is a persistent game state. Keep the camera closure on its
      // own recording so pausing is safe and retry cannot retain the castle.
      l.finishShot = capture(l);
      g.progress.recordHouse();
      g.tape.deaths++;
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
      still = g.settings.comfort;
    const prev = this.t,
      t = (this.t += dt);
    if (this.dead) {
      l.finishShot(t);
      l.view.update();
      if (!l.killer && prev < .76 && t >= .76) l.sound.play('impact', g.player.pos);
      if (prev < 1.57 && t >= 1.57) l.sound.play('off', g.player.pos);
      g.fx.fade = clamp((1.83 - t) * 4.5);
      if (t >= 1.94) return g.go('dead');
    } else {
      const u = still ? 1 : clamp(t / 2.85);
      c.position.set(22 + u * 1.4, 1.62 + u * 1.6, 49 + u * 16);
      c.lookAt(22, 3.2 + u * 6, 42);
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
      '<div class="panel"><h2>■ 녹화 종료</h2><p class="sub">05　밀랍의 성　 /　 HOUSE OF WAX</p><p class="story">탈출 ' +
      Math.round(g.levelT) +
      '초　·　최고 ' +
      g.progress.castleV1.best +
      '초　·　탈출 ' +
      g.progress.castleV1.clears +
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
