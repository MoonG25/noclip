// LEVEL 3 · 스마일러
// 어둠 속에서만 움직이는 웃는 얼굴. 정상 등이 켜진 칸으로는 들어오지 못하고, 불빛 가장자리에서 기다린다.
// 손전등을 보고 온다: 켜고 있으면 멀리서도 보고, 벽 너머에서도 불빛 쪽으로 다가온다.
// 차단기를 올려 등이 들어오면 그 자리에서 쉿 소리를 내며 어둠으로 달아난다.
import * as THREE from 'three';
import { approach, clamp01, jitter, rand } from '../core/math.js';
import { buildSmiler } from './bodies/smiler.js';
import { Entity } from './entity.js';

const HALO = 0.12;
const _v = new THREE.Vector3();

export class Smiler extends Entity {
  constructor(materials) {
    super(buildSmiler(materials), { stride: { walk: 1.5, chase: 1.1 }, reach: 0.9 });
    this.faces = { shut: materials.textures.get('smile'), open: materials.textures.get('smileOpen') };
    // 길을 찾을 때 켜진 등 아래 칸은 지나지 않는다
    this.isDark = (cell) => !this.level.fixtures.isLit(cell);
    this.pass = this.isDark;
  }

  get awakeMessage() {
    return '…어둠 속에서 무언가 웃고 있다';
  }

  reset(level) {
    super.reset(level);
    this.fleeing = false; // 등이 들어와 어둠으로 달아나는 중
    this.lurking = false; // 불빛 가장자리에서 노려보는 중
    this.lurkT = 0;
    this.lurkSaid = false;
    this.lureT = 0;
    this.blockT = 0;
    this.blinkT = 3;
    this.fade = 1;
    this.tilt = 0;
    this.tiltT = 2;
    this._grin(this.faces.shut, 1, HALO);
    this._onTop(false);
  }

  _grin(map, scale, halo) {
    const { face, grin } = this.body;
    grin.map = map;
    face.scale.setScalar(scale);
    this.body.halo.material.opacity = halo;
  }

  // 얼굴을 몸에 가리지 않고 맨 위에 그린다
  _onTop(on) {
    this.body.grin.depthTest = !on;
    this.body.shade.depthTest = !on;
  }

  // 가장 가까운 어둠으로 가는 길 (불빛을 피해 달아날 곳, 불빛 밖에서 기다릴 곳)
  _routeToDark(near, pass) {
    const { grid } = this.level;
    const dark = grid.nearestCell(near, this.isDark);
    if (dark < 0) this.path.length = 0;
    else grid.findPath(this.cell, dark, pass, this.path);
  }

  _think(dt, { player }) {
    this._avoidLight();
    const flash = player.flashlight.intensity > 3;
    const sees = !this.fleeing && this.los && this.dist < this._sightRange(player, flash);
    this._spot(sees, player);
    this._followBeam(dt, player, flash, sees);
    this.lurking = false;
    if (this.fleeing) this._flee();
    else if (!this.chasing) this._routine(dt, player);
    else if (!this._givesUp(dt, sees, 6)) this._stalk(dt, sees, sees ? player.pos : this.lastSeen);
  }

  // 손전등을 켜면 멀리서도 보인다. 불빛 아래 서 있어도 보인다. 어둠 속에서는 코앞이어야 한다
  _sightRange(player, flash) {
    if (flash) return this.cfg.lightSight;
    const { grid, fixtures } = this.level;
    const near = this.cfg.sight * (player.crouch > 0.5 ? 0.7 : 1);
    return fixtures.isLit(grid.cellAt(player.pos.x, player.pos.z)) ? Math.max(near, this.cfg.lightSight * 0.7) : near;
  }

  // 머리 위의 등이 들어오면 쉿 소리를 내며 달아난다
  _avoidLight() {
    if (!this.isDark(this.cell)) {
      if (this.fleeing) return;
      this.fleeing = true;
      this.events.push('flee');
      this._routeToDark(this.cell, null);
    } else if (this.fleeing) {
      this.fleeing = false;
      this._goSearch(this.cell, 6, 1.5);
    }
  }

  // 등은 가까운 것부터 차례로 켜지므로, 가는 길에 또 밝아지면 다시 더 먼 어둠을 찾는다
  _flee() {
    this.pace = this.cfg.chase * 1.25;
    this.pauseT = 0;
    if (!this.path.length) this._routeToDark(this.cell, null);
  }

  // 벽 너머의 손전등 불빛에 끌려온다
  _followBeam(dt, player, flash, sees) {
    this.lureT -= dt;
    if (!flash || sees || this.chasing || this.fleeing || this.dist >= this.cfg.lure || this.lureT > 0) return;
    this.lureT = 1.5;
    this._goInvestigate(player.pos.x, player.pos.z);
  }

  // 불빛 속으로는 못 들어간다: 바로 바깥 어둠까지 와서, 보이면 가장자리에 바짝 붙어 기다린다
  _stalk(dt, sees, goal) {
    const cell = this.level.grid.cellAt(goal.x, goal.z);
    if (this.isDark(cell)) return this._pursue(dt, goal, sees && this.dist < 6 && this.blockT <= 0);
    this.repathT -= dt;
    if (this.repathT <= 0) {
      this.repathT = 0.5;
      this._routeToDark(cell, this.isDark);
    }
    if (this.path.length || !sees) return;
    this.target = goal;
    this.lurking = true;
  }

  // 켜진 칸으로 넘어가려 하면 그 자리에 멈춘다 (달아날 때는 예외)
  _travel(dt, { player }) {
    const { x, z } = this.pos;
    this.blockT -= dt;
    const moving = this._move(dt, player.pos);
    const cell = this.level.grid.cellAt(this.pos.x, this.pos.z);
    if (!this.fleeing && cell !== this.cell && !this.isDark(cell)) {
      this.pos.x = x;
      this.pos.z = z;
      // 곧장 가는 길이 불빛에 막혔다: 잠시 어둠을 따라 돌아간다
      this.blockT = 1.2;
      this.repathT = 0;
    }
    return moving;
  }

  _touches(dt) {
    this._warn(dt);
    return !this.fleeing && super._touches();
  }

  // 불빛 가장자리에서 오래 노려보고 있으면 알린다
  _warn(dt) {
    if (!this.lurking || this.dist >= 9) {
      this.lurkT = 0;
      if (this.dist > 14) this.lurkSaid = false;
      return;
    }
    this.lurkT += dt;
    if (this.lurkT <= 1.2 || this.lurkSaid) return;
    this.lurkSaid = true;
    this.events.push('lurk');
  }

  // 불빛 너머에서 노려보고 있을 때가 가장 무섭다
  proximity() {
    if (!this.active) return 0;
    return clamp01(clamp01(1 - this.dist / 18) * (this.los ? 1 : 0.5) * (this.lurking ? 1.25 : 1));
  }

  // 코앞까지 덮친 순간에는 굽은 몸통·목이 웃음을 가리지 않게 얼굴을 맨 위에 그린다
  pounce() {
    const { torso, arms, grin, shade } = this.body;
    this._grin(this.faces.open, 1.35, 0.3);
    this._onTop(true);
    grin.opacity = 1;
    shade.opacity = 1;
    torso.rotation.x = 0.35;
    arms[0].rotation.set(-1.2, 0, 0.35);
    arms[1].rotation.set(-1.2, 0, -0.35);
  }

  _animate(dt, { time, camera }, moving) {
    const { head } = this.body;
    this._grin(this.fleeing ? this.faces.open : this.faces.shut, 1, HALO);
    this._pose(dt, time, moving);
    // 웃음은 늘 나를 본다. 고개는 가끔 천천히 기운다
    this.tiltT -= dt;
    if (this.tiltT <= 0) {
      this.tiltT = rand(2, 6);
      this.tilt = jitter(0.9);
    }
    head.lookAt(camera.getWorldPosition(_v));
    head.rotateZ(this.tilt * (this.chasing ? 0.4 : 1));
    this._blink(dt);
  }

  // 발이 바닥에 거의 닿지 않는 듯 미끄러지며 위아래로 출렁인다
  _pose(dt, time, moving) {
    const { legs, torso, arms } = this.body;
    const { chasing } = this;
    this.walk += this.speed * dt * 2.2;
    const swing = moving ? Math.min(1, this.speed / 1.5) : 0;
    this.syncMesh();
    this.mesh.position.y = Math.sin(time * 1.4) * 0.03;
    torso.rotation.x = chasing ? 0.42 : 0.18;
    for (let i = 0; i < 2; i++) {
      const side = i ? -1 : 1;
      const step = Math.sin(this.walk) * side;
      legs[i].rotation.x = step * 0.25 * swing;
      arms[i].rotation.x = chasing ? -0.6 + Math.sin(this.walk * 2 + i) * 0.25 : Math.sin(time * 0.8 + i * 1.7) * 0.08 + step * 0.15 * swing;
      arms[i].rotation.z = side * (chasing ? 0.25 : 0.05);
    }
  }

  // 배회할 때는 가끔 웃음이 꺼졌다가 다시 떠오른다 (어디 있는지 놓치게)
  _blink(dt) {
    this.blinkT -= dt;
    let shown = 1;
    if (!this.chasing && !this.lurking) {
      if (this.blinkT < 0.6) shown = 0;
      if (this.blinkT <= 0) this.blinkT = rand(4, 11);
    }
    this.fade = approach(this.fade, shown, dt, 6);
    this.body.grin.opacity = this.fade * rand(0.92, 1);
    this.body.shade.opacity = this.fade;
  }
}
