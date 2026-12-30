// 잡혔다: 그것이 덮쳐 오고, 고개가 강제로 그것을 향하다가 테이프가 끊긴다.
import { angleLerp, approach } from '../../core/math.js';
import { State } from './state.js';

const CLEAR = 0.9; // 처음엔 얼굴이 또렷하게 보이고, 마지막에 테이프가 완전히 찢어진다 (초)
const LENGTH = 1.45;
const TURN = 14;

export class Caught extends State {
  recording = true;

  enter(variant) {
    this.game.recording.caught(variant);
    const { progress, levelIndex, tape, audio, player } = this.game;
    this.t = 0;
    if (!this.game.growth) progress.markSeen(levelIndex);
    tape.deaths++;
    audio.jumpscare();
    player.keys.clear();
  }

  update(dt) {
    const { sim, fx } = this.game;
    this.t += dt;
    fx.glitch = this.t < CLEAR ? 0.3 : 1;
    sim.step(dt, () => this._faceIt(dt));
    this.game.recording.drop(this.t);
    sim.present(dt, null);
    if (this.t > LENGTH) this.game.go('dead');
  }

  _faceIt(dt) {
    const { entity, camera, player } = this.game;
    const turn = this.game.settings.comfort ? 5 : 9 + (TURN-9) * this.game.recording.forceAtContact;
    const head = entity.lunge(dt, camera);
    const dx = head.x - camera.position.x;
    const dy = head.y - camera.position.y;
    const dz = head.z - camera.position.z;
    player.yaw = angleLerp(player.yaw, Math.atan2(-dx, -dz), Math.min(1, dt * turn));
    player.pitch = approach(player.pitch, Math.atan2(dy, Math.hypot(dx, dz)), dt, turn);
  }
}
