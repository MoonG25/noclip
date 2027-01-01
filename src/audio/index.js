import { Vector3 } from 'three';
import { playCue, updateListening } from '../horror/sensory/cues.js';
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
    this.effects = 1;
    this.sampleT = 0;
    this.anchor = new Vector3();
    this.eye = new Vector3();
    this.voice = null; // 지금 레벨의 엔티티 목소리
  }

  configure({ volume, compress, sfx }) {
    this.setVolume(volume);
    this.effects = sfx;
    this.compressed = !!compress;
    const { compressor, now } = this.mixer;
    for (const bus of [this.mixer.sfx, this.mixer.direct]) bus.gain.setTargetAtTime(sfx, now, .02);
    compressor.threshold.setTargetAtTime(compress ? -23 : -12, now, .04);
    compressor.ratio.setTargetAtTime(compress ? 16 : 9, now, .04);
  }

  cue(name, x, z, amount = 1) {
    playCue(this, name, x, z, amount);
  }

  setTension(value, duck = 0) {
    this.mixer.bed.gain.setTargetAtTime((1 - .35 * value) * (1 - .95 * duck), this.mixer.now, duck ? .08 : .52);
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
    this.eye.copy(camera.position);
    this.mixer.listen(camera);
    if (entity && (entity.active || this.voice.active)) this.voice.follow(entity);
    this.mixer.tidy();
  }

  jumpscare() {
    this.sfx.jumpscare();
    this.beds.setStatic(1, 0.01);
  }

  // 녹화가 진행되는 동안 매 프레임
  update(dt, eye, lights, player, entity, quiet = false, escaped = false) {
    updateListening(this, dt, eye, player, entity);
    this.scape.update(dt, eye, lights, player, quiet);
    this.beds.setHum(lights.localLight);
    this.beds.setBreath(escaped ? 0 : player.exhausted ? 1 : player.sprinting ? 0.4 : 0);
    const pressure = entity.observed || entity.fleeing || entity.dryT > 0 || entity.reaction > 0 ? .44 : 1;
    // 상륙 중에는 심박의 두 박자가 손 짚는 소리와 섞이지 않게 한 박자 쉰다.
    if (!escaped && !entity.climbT) this.beds.heartbeat(dt, entity.proximity() * pressure);
    this.voice.setMood(entity.active && !escaped && (entity.cfg.kind !== 'backflow' || entity.chasing), entity.chasing && !escaped);
    this.voice.update(dt);
    this.ambience.update(dt, quiet);
  }
}
