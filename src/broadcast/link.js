// 촬영, 음향과 큐맨의 단서는 한 시계와 같은 프레임을 사용한다.
export const timing = Object.freeze({ hz: 60, delay: 7, warning: 0.65, approachWarning: 0.45, expose: 0.25, cue: 0.68, fps: 12 });
export const ticks = (seconds) => Math.round(seconds * timing.hz);
export const delay = ticks(timing.delay);
export const interval = timing.hz / timing.fps;

export class Link {
  constructor() {
    this.now = this.exposure = this.count = 0;
    this.camera = 2;
    this.ring = Array(delay + 1);
  }
  advance() {
    this.now++;
  }
  record(frame, visible) {
    this.exposure = visible ? this.exposure + 1 : 0;
    frame.seen = this.exposure >= ticks(timing.expose);
    frame.tick = this.now;
    frame.camera = this.camera;
    this.ring[this.now % this.ring.length] = this.input = frame;
    this.output = this.now < delay ? null : this.ring[(this.now - delay) % this.ring.length];
    if (this.output?.seen) {
      this.count++;
      return (this.last = this.output);
    }
  }
}
