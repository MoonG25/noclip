// LEVEL 1 · 사람만 한 도자기 인형
// 빛 속에서 지켜보는 동안에는 움직이지 못한다.
// 눈을 떼거나, 불이 꺼지거나 깜빡이거나, 테이프가 튀는 순간 다가온다.
import * as THREE from 'three';
import { Entity, CHASE } from './entity.js';
import { buildDoll } from './bodies/doll.js';
import { contactCheck } from '../horror/creatures/navigation.js';
import { gaze } from '../horror/creatures/porcelain.js';
import { catchRatchet, windDoll } from '../horror/creatures/dollFinish.js';

const _v = new THREE.Vector3();
const _f = new THREE.Vector3();
const _d = new THREE.Vector3();

export class Doll extends Entity {
  get awakeMessage() {
    return '오르골이 돌기 시작했다.';
  }

  constructor(materials) {
    const tex = materials.maps;
    super(tex, buildDoll(tex));
  }

  setScream(on) {
    this.eyeMat.map = this.faceMat.map = on ? this.tex.dollScream : this.tex.dollFace;
    for (const gl of this.glints) gl.visible = !on;
  }

  reset(level, theme = level.theme) {
    super.reset(level, theme);
    this.tilt = 0.5;
    this.tiltT = 2;
    this.detent = -1;
    this.observed = false;
    this.aisleUsed = false;
    this.aisle = null;
    this.seenT = 0;
    this.latch.rotation.z = 0;
    this.body.rotation.set(0, 0, 0);
    this.body.position.set(0, 0, 0);
    this.head.rotation.set(0.04, 0, this.tilt);
    for (const limb of [...this.arms, ...this.forearms, ...this.wrists, ...this.plaits, ...this.legs, ...this.shins]) limb.rotation.set(0, 0, 0);
    this.setScream(false);
    gaze(this,0);
  }

  // 플레이어가 지금 이 인형을 "보고" 있는가: 화면 안 + 벽에 안 가림 + 빛이 닿음
  _observed(player, level, camera, glitch) {
    if (!this.los) return false;
    camera.updateMatrixWorld();
    let inView = false;
    for (const h of [0.9, 1.7]) {
      _v.set(this.pos.x, h, this.pos.z).project(camera);
      if (_v.z < 1 && Math.abs(_v.x) < 0.95 && Math.abs(_v.y) < 0.95) {
        inView = true;
        break;
      }
    }
    if (!inView) return false;
    // 아무리 가까워도 빛이 닿아야 보인다 (어둠 속에서는 눈앞에서도 움직인다)
    if (player.flashOn && player.flashlight.intensity > 5) {
      camera.getWorldDirection(_f);
      for (const h of [1.0, 1.6]) {
        _d.set(this.pos.x - camera.position.x, h - camera.position.y, this.pos.z - camera.position.z);
        const dl = _d.length();
        if (dl < 22 && _f.dot(_d) / dl > Math.cos(0.42)) return true;
      }
    }
    if (this.dist > 16) return false;
    // 인형 근처(3.2m)에 켜진 형광등이 있으면 비춰지고 있는 것
    const [cx, cy] = level.cellAt(this.pos.x, this.pos.z);
    for (let y = cy - 1; y <= cy + 1; y++) {
      for (let x = cx - 1; x <= cx + 1; x++) {
        if (!level.inBounds(x, y)) continue;
        const f = level.lamps[y * level.W + x];
        if (f.b > 0.3 && Math.hypot(f.x - this.pos.x, f.z - this.pos.z) < 3.2) return true;
      }
    }
    return false;
  }

  _think(dt, { level, player, time, camera, glitch }, ev) {
    const observed = this._observed(player, level, camera, glitch);
    if (observed && !this.observed) catchRatchet(this, camera);
    this.observed = observed;

    // 인형은 어둠 속에서도 본다
    const sees = this.los && this.dist < this.cfg.sight;
    if (sees) {
      this.lastSeen.copy(player.pos);
      this.lostT = 0;
      if (this.state !== CHASE) {
        this.state = CHASE;
        this.reaction = Math.max(this.reaction, 0.44);
        this.path = [];
        this.repath = 0;
        ev.push('chase');
      }
    }

    const [ex, ey] = level.cellAt(this.pos.x, this.pos.z);
    let target = null;
    let speed = this.cfg.wander;
    if (this.state === CHASE) {
      speed = this.cfg.chase;
      if (!sees) {
        this.lostT += dt;
        if (this.lostT > 8) {
          this._goSearch(level.cellAt(this.lastSeen.x, this.lastSeen.z), 10);
          ev.push('lost');
        }
      }
      if (this.state === CHASE) {
        target = this._chaseTarget(dt, level, ex, ey, sees ? player.pos : this.lastSeen, sees && this.dist < 7);
      }
    } else ({ target, speed } = this._routine(dt, level, player, ex, ey));

    if (this.state !== CHASE || sees || observed) this.aisle = null;
    if (this.state !== CHASE) this.aisleUsed = false;
    const moving = this._move(dt, level, target, speed, player.pos, !observed);
    if (moving) this._footstep(dt, this.state === CHASE ? 0.9 : 1.2, ev);
    // 벽 너머로는 잡지 못한다
    contactCheck(this, level, player, ev, !observed, 0.83);
    this._animate(dt, time, camera, moving, observed);
  }

  jumpscarePose() {
    this.setScream(true);
    gaze(this,0);
    this.syncMesh();
    this.body.rotation.x = 0.22;
    for (let i = 0; i < 2; i++) {
      this.arms[i].rotation.x = -1.35;
      this.forearms[i].rotation.x = -0.25;
    }
  }

  // 회전한 타원체의 수직 투영으로 신발 밑창의 최저점을 구한다.
  plantFeet() {
    this.body.position.y = 0;
    let low = Infinity;
    for (const shoe of this.shoes) {
      shoe.updateWorldMatrix(true, false);
      const m = shoe.matrixWorld.elements;
      low = Math.min(low, m[13] - Math.hypot(m[1], m[5], m[9]));
    }
    this.body.position.y = this.mesh.position.y - low;
  }

  _animate(dt, time, camera, moving, observed) {
    const chase = this.state === CHASE;
    // 유리눈이 나란히 렌즈를 향하는 것은 실제 포획 때뿐이다.
    this.setScream(false);
    if (observed) {
      this.seenT += dt;
      return;
    }
    this.seenT = 0;
    this.walk += this.travel * 3.9;
    // 고개 각도는 몇 초마다 갑자기 꺾인다
    this.tiltT -= dt;
    if (this.tiltT <= 0) {
      this.tiltT = 1.5 + Math.random() * 4;
      this.tilt = (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.6);
    }
    // 스톱모션: 자세와 위치를 초당 8~14번만 갱신한다
    this.poseT -= dt;
    if (this.poseT > 0) return;
    this.poseT += chase ? .075 : .127;

    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.yaw;
    const k = moving ? Math.min(1, this.speed / 1.5) : 0;
    const w = this.walk;
    // 태엽 인형처럼 뻣뻣한 걸음과 좌우 흔들림
    const strike = Math.cos(w);
    for (let i=0; i<2; i++) {
      const s=i?1:-1;
      const lift=Math.max(0,s*strike);
      this.legs[i].rotation.x=(-s*Math.sin(w)*.426-.27*lift)*k;
      this.shins[i].rotation.x=.61*lift*k;
    }
    this.body.rotation.z = (.052*strike+.036*Math.sin(w*2))*k;
    this.body.rotation.x = chase ? .12+.035*Math.sin(w*2) : .03;
    this.plantFeet();
    if (chase) {
      // 손은 반 박자 뒤에 채이고, 반대쪽 손목은 힘없이 접힌다.
      for (let i=0; i<2; i++) {
        const s=i?1:-1;
        const pull=s*Math.sin(w-.62);
        this.arms[i].rotation.set(-1.07-.49*pull, -.14*s, (.27-.18*pull)*s);
        this.forearms[i].rotation.set(-.64+.47*pull,.15*s,-.17*s);
        this.wrists[i].rotation.set(.17-.72*s*Math.sin(w-1.43),.2*s,.36*s);
      }
      this.body.position.x=.034*Math.sin(w-.5)*k;
    } else {
      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1;
        this.arms[i].rotation.set(-s*Math.sin(w)*.18*k, 0, s*.06);
        this.forearms[i].rotation.set(-.15, 0, 0);
        this.wrists[i].rotation.set(.12*Math.cos(w), 0, s*.12);
      }
      if (!moving && Math.random() < 0.04) this.forearms[Math.random() < 0.5 ? 0 : 1].rotation.x = -1.4;
      this.body.position.x = 0;
    }
    // 몸이 어느 쪽을 보든 머리는 항상 플레이어를 본다
    this.head.lookAt(camera.getWorldPosition(_v));
    const slip = chase && Math.sin(w*.5) > .84 ? -.51*Math.sign(this.tilt) : 0;
    const roll = this.tilt + slip;
    this.head.rotateZ(roll);
    windDoll(this,roll,k*Math.sin(w-.74),slip?2:0);
  }
}
