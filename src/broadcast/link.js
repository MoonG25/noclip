// 모든 예약은 정수 시뮬레이션 틱이다. 렌더·오디오 시계를 읽지 않는다.
export const timing = Object.freeze({
  hz: 60,
  delay: 7,
  window: 5,
  warning: 0.65,
  expose: 0.25,
  cue: 1.6,
  expiry: 18,
  fps: 12,
});
export const ticks = (seconds) => Math.round(seconds * timing.hz);
export const delay = ticks(timing.delay);
export const expiry = delay + ticks(timing.window);
export const interval = timing.hz / timing.fps;

export class Link {
  constructor() {
    this.now = this.camera = this.exposure = this.count = 0;
    this.test = this.send = null;
    this.open = this.unlocked = false;
    this.ring = Array(delay + 2);
  }

  get age() {
    return this.send == null ? -1 : this.now - this.send;
  }
  get receiving() {
    return this.age >= delay && this.age < expiry && !this.unlocked;
  }
  get bars() {
    const start = this.send ?? this.test;
    return start == null ? 0 : Math.min(timing.delay, Math.floor((this.now - start) / timing.hz));
  }
  get status() {
    if (this.unlocked) return '잠금 해제';
    if (this.send == null) return this.missed ? '신호 끊김' : '입력 대기';
    return this.receiving
      ? '신호 받기 · ' + Math.ceil((expiry - this.age) / timing.hz) + '초'
      : '송출까지 ' + Math.ceil((delay - this.age) / timing.hz) + '초';
  }
  press(id) {
    if (id === 'test' && (this.test == null || this.now - this.test >= delay)) this.test = this.now;
    else if (!this.open) return false;
    else if (id === 'switch') {
      this.camera ^= 1;
      this.exposure = 0;
    } else if (id === 'A' && !this.unlocked && this.send == null) {
      this.send = this.now;
      this.missed = false;
    } else if (id === 'B' && this.receiving) {
      this.unlocked = true;
      this.send = null;
    } else return false;
    return true;
  }
  advance() {
    this.now++;
    if (this.test != null && this.now - this.test === delay) {
      this.open = true;
      return 'relay';
    }
    if (this.age === delay) return 'receive';
    if (this.age >= expiry) {
      this.send = null;
      this.missed = true;
      return 'miss';
    }
  }
  record(frame, visible) {
    this.exposure = visible ? this.exposure + 1 : 0;
    frame.seen = this.exposure >= ticks(timing.expose);
    frame.tick = this.now;
    frame.camera = this.camera;
    this.ring[this.now % this.ring.length] = frame;
    this.input = frame;
    this.output = this.now < delay ? null : this.ring[(this.now - delay) % this.ring.length];
    if (this.output?.seen) {
      this.count++;
      this.last = this.output;
      return this.last;
    }
  }
}
