// 소리 전체의 입구. 게임은 이 클래스만 안다.
// 첫 클릭이 있어야 소리를 낼 수 있으므로, 만들어지는 순간의 레벨과 엔티티를 enter 로 알려 준다.
import { Ambience } from './ambience.js';
import { Beds } from './beds.js';
import { VOICES } from './entityVoices.js';
import { Mic } from './mic.js';
import { Mixer } from './mixer.js';
import { Sfx } from './sfx.js';
import { Soundscape } from './soundscape.js';

export class AudioEngine {
  constructor({ onBell }) {
    this.mixer = new Mixer();
    this.sfx = new Sfx(this.mixer);
    this.beds = new Beds(this.mixer);
    this.scape = new Soundscape(this.mixer);
    this.ambience = new Ambience(this.mixer, onBell);
    this.mic = new Mic(this.mixer.ctx);
    this.voices = new Map();
    this.voice = null; // 지금 레벨의 엔티티 목소리
  }

  resume() {
    if (this.mixer.ctx.state !== 'running') this.mixer.ctx.resume();
  }
  suspend() {
    this.mixer.ctx.suspend();
  }
  setVolume(volume) {
    this.mixer.setVolume(volume);
  }

  enter(level) {
    const { theme } = level;
    this.mixer.setRoom(theme.audio.space, theme.audio.reverb);
    this.beds.enter(theme);
    this.scape.enter(level);
    this.ambience.enter(theme);
    this.voice?.setMood(false, false);
    this.voice = this._voice(theme.entity.kind);
  }

  _voice(kind) {
    if (!this.voices.has(kind)) this.voices.set(kind, new VOICES[kind](this.mixer));
    return this.voices.get(kind);
  }

  // 레벨의 소리를 모두 가라앉힌다 (시작 화면)
  hush() {
    this.scape.leave();
    this.voice?.setMood(false, false);
    this.beds.setHum(0);
    this.beds.setStatic(0);
    this.beds.setBreath(0);
  }

  // 어떤 화면에서든 매 프레임: 귀와 엔티티의 위치를 맞추고, 조용해진 소리를 쉬게 한다
  follow(camera, entity) {
    this.mixer.listen(camera);
    if (entity.active || this.voice.active) this.voice.follow(entity);
    this.mixer.tidy();
  }

  jumpscare() {
    this.sfx.jumpscare();
    this.beds.setStatic(1, 0.01);
  }

  // 녹화가 진행되는 동안 매 프레임
  update(dt, eye, lights, player, entity) {
    this.scape.update(dt, eye, lights, player);
    this.beds.setHum(lights.localLight);
    this.beds.setBreath(player.exhausted ? 1 : player.sprinting ? 0.4 : 0);
    this.beds.heartbeat(dt, entity.proximity());
    this.voice.setMood(entity.active, entity.chasing);
    this.voice.update(dt);
    this.ambience.update(dt);
  }
}
