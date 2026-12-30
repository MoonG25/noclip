// 시작 화면 점프스케어: 가만히 보고 있으면, 불이 깜빡일 때마다 방 저편의 그것이 조금씩 가까워지다가 화면으로 덮쳐 온다.
import { approach } from '../../core/math.js';

const IDLE_FIRST = 40; // 이만큼 아무 입력이 없으면 시작한다 (초)
const IDLE_AGAIN = 150;
const CLOSEST = 1.3;
const POUNCE = 4.25;
const TEAR = 4.75; // 테이프가 찢어지기 시작하는 시각
const BLACK = 5.4;

// [시각(초), 하는 일]
const SCRIPT = [
  [0, ({ game }) => game.lights.flash(0.35)],
  [0.35, (scare) => scare.appear(10)],
  [1.6, ({ game }) => game.audio?.voice.listen()],
  [2.7, ({ game }) => game.lights.flash(0.3)],
  [2.95, (scare) => scare.place(4.5)],
  [4.1, ({ game }) => game.lights.flash(0.18)],
  [POUNCE, (scare) => scare.pounce()],
  [BLACK, (scare) => scare.blackout()],
  [6.1, (scare) => scare.finish()],
];

export class TitleScare {
  constructor(game) {
    this.game = game;
    this.t = -1; // 음수면 아직 시작하지 않았다
    this.idle = 0;
    this.patience = IDLE_FIRST;
    // 무엇이든 건드리면 처음부터 다시 기다린다
    for (const type of ['pointermove', 'pointerdown', 'keydown', 'wheel']) {
      addEventListener(type, () => (this.idle = 0), { passive: true });
    }
  }

  get running() {
    return this.t >= 0;
  }

  update(dt) {
    if (!this.running) return this._wait(dt);
    const { game } = this;
    this.t += dt;
    while (this.running && this.step < SCRIPT.length && this.t >= SCRIPT[this.step][0]) SCRIPT[this.step++][1](this);
    if (!this.running) return;
    if (this.t >= BLACK) game.fx.fade = 0;
    else if (this.t >= POUNCE) this._lunge(dt);
    else if (this.visible) game.entity.stare(dt, game.time); // 뒷다리로 일어선 채 이쪽을 보고 서 있다
    game.camera.rotation.set(this.pitch, this.yaw, 0);
  }

  _wait(dt) {
    if (this.game.menu.current !== 'title' || document.hidden) this.idle = 0;
    this.idle += dt;
    if (this.idle <= this.patience) return;
    this.t = 0;
    this.step = 0;
    this.visible = false;
    this.yaw = this.game.camera.rotation.y;
    this.pitch = 0;
  }

  appear(distance) {
    this.visible = true;
    this.place(distance);
    this.game.audio?.voice.setMood(true, false);
  }

  // 카메라 정면 distance 미터에 세운다 (벽에 가리거나 벽 속이면 더 가까이)
  place(distance) {
    const { entity, level, camera } = this.game;
    const { x, z } = camera.position;
    const dx = -Math.sin(this.yaw);
    const dz = -Math.cos(this.yaw);
    const clear = (d) => level.grid.lineOfSight(x, z, x + dx * d, z + dz * d) && !level.colliders.hits(x + dx * d, z + dz * d, 0.45);
    let d = distance;
    while (d > CLOSEST && !clear(d)) d -= 0.5;
    d = Math.max(d, CLOSEST);
    entity.pos.set(x + dx * d, 0, z + dz * d);
    entity.yaw = Math.atan2(-dx, -dz);
    entity.syncMesh();
    entity.mesh.visible = true;
  }

  // 메뉴가 사라지고 얼굴이 화면을 채운다
  pounce() {
    this.place(CLOSEST);
    document.body.classList.add('scare');
    this.game.audio?.jumpscare();
  }

  // 고개가 얼굴 쪽으로 끌려간다
  _lunge(dt) {
    const { entity, camera, fx } = this.game;
    const head = entity.lunge(dt, camera);
    const eye = camera.position;
    fx.glitch = this.t < TEAR ? 0.3 : 1;
    this.pitch = approach(this.pitch, Math.atan2(head.y - eye.y, Math.hypot(head.x - eye.x, head.z - eye.z)), dt, 10);
  }

  blackout() {
    this.game.entity.hide();
    this.game.audio?.beds.setStatic(0.15, 0.1);
  }

  finish() {
    this.stop();
    this.game.fx.glitch = 0.8;
  }

  // 아무 일 없었다는 듯 되돌린다
  stop() {
    if (!this.running) return;
    this.t = -1;
    this.idle = 0;
    this.patience = IDLE_AGAIN;
    document.body.classList.remove('scare');
    const { entity, level, audio } = this.game;
    entity.reset(level);
    audio?.beds.setStatic(0, 0.4);
    audio?.voice.setMood(false, false);
  }
}
