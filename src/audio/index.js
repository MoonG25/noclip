import { Mixer } from './mixer.js';
import { Bank } from './bank.js';
import { Gait } from './gait.js';
import { contact } from './contacts.js';
import { Mic } from './mic.js';
import { Sfx } from './sfx.js';
import { Ambience } from './ambience.js';
import { Beds } from './beds.js';
import { Soundscape } from './soundscape.js';
import { EntityVoice } from './entityVoices.js';
import { playCue } from '../horror/sensory/cues.js';

export class AudioEngine {
  constructor({ onBell, onContact }) {
    const m = this.mixer = new Mixer();
    this.bank = m.bank = new Bank(m);
    this.sfx = new Sfx(this.bank);
    this.beds = new Beds(this.bank);
    this.scape = new Soundscape(this.bank);
    this.ambience = new Ambience(m, onBell);
    this.mic = new Mic(m.ctx);
    this.onContact = onContact;
  }

  configure(settings) { this.mixer.configure(settings); }
  setVolume(v) { this.mixer.setVolume(v); }
  resume() { if (this.mixer.ctx.state !== 'running') this.mixer.ctx.resume(); }
  suspend() {
    this.bank.clear(true);
    this.mixer.flush();
    this.mixer.ctx.suspend();
  }
  setTension(value, duck = 0) {
    const m = this.mixer;
    m.bed.gain.setTargetAtTime((1-.35*value)*(1-.86*duck), m.now, duck ? .12 : .52);
  }

  enter(level) {
    const { audio, entity } = level.theme;
    this.hush();
    this.bank.enter(level, entity.kind, audio.space, audio.reverb*.58);
    this.voice = new EntityVoice(this.bank, entity.kind);
    this.gait = new Gait(e => {
      this.contact(e);
      if (e.part !== 'hind') this.onContact?.(e.part === 'swim' ? 'wakeTrail' : e.part === 'tile' ? 'palm' : 'step');
    });
    this.scape.enter(level);
    this.ambience.enter(level.theme);
    this.beds.enter();
  }
  guide(point, height = 1.3) {
    this.bank.play('cloth',{gain:.26,duration:.29});
    if (point) this.bank.play('wind',{point:{...point,y:height},gain:.7,delay:.22,duration:1.46,ref:4,priority:true});
  }
  contact(event) { contact(this.bank, event); }
  cue(name, x, z, amount=1) { playCue(this, name, x, z, amount); }
  hush() {
    this.voice?.setMood(false,false);
    this.bank.clear();
    this.scape.leave();
    this.caught = this.skid = this.threat = false;
    this.setTension(0);
  }
  follow(camera, entity) {
    this.mixer.listen(camera);
    if (entity && (entity.active || this.voice.active)) this.voice.follow(entity);
    this.mixer.tidy();
  }
  jumpscare() {
    this.caught = true;
    this.voice.setMood(false,false);
    this.sfx.jumpscare();
  }
  update(dt, eye, lights, player, entity, quiet=false, escaped=false) {
    const stopped = escaped || this.caught;
    this.threat = entity.active && (entity.chasing || entity.dist < 7);
    this.gait.update(entity, dt, stopped);
    this.scape.update(dt, eye, quiet);
    const speed = player.vel.length();
    if (speed > 2.2) this.skid = true;
    if (speed < .54 && this.skid) {
      this.skid = false;
      if (!player.frozen && !stopped) this.bank.play(player.inWater ? 'swim' : 'cloth', {duration:.18,gain:.16});
    }
    this.beds.setBreath(stopped ? 0 : player.exhausted ? 1 : player.sprinting ? .4 : 0);
    this.beds.update(dt);
    if (entity.active) this.voice.follow(entity);
    this.voice.setMood(entity.active && !stopped && (entity.cfg.kind !== 'backflow'||entity.chasing), entity.chasing);
    this.voice.update(dt);
    this.ambience.update(dt, quiet || stopped);
  }
}
