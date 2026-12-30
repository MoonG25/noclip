// 테이프 화면이 망가지는 정도. 게임은 여기에 값을 쓰고, show() 가 VHS 셰이더로 옮긴다.
const GLITCH_FADE = 1.4;

export class TapeFx {
  constructor(vhs) {
    this.vhs = vhs;
    this.glitch = 0; // 순간적인 튐. 저절로 가라앉는다
    this.hold = 0; // 메뉴가 붙들고 있는 튐
    this.stress = 0; // 그것이 가깝거나 정신력이 낮을 때의 떨림
    this.fade = 1; // 0이면 까맣다
    this.white = 0; // 1이면 하얗게 탄다
  }

  set exposure(value) {
    this.vhs.set('exposure', value);
  }

  // 적어도 amount 만큼 튀게 한다
  kick(amount, hold = this.hold) {
    this.glitch = Math.max(this.glitch, amount);
    this.hold = hold;
  }

  update(dt, time) {
    this.glitch = Math.max(0, this.glitch - dt * GLITCH_FADE);
    this.vhs.set('time', time);
  }

  show() {
    const { vhs } = this;
    vhs.set('glitch', Math.min(1, Math.max(this.glitch, this.hold)));
    vhs.set('stress', Math.min(1, this.stress));
    vhs.set('fade', this.fade);
    vhs.set('white', this.white);
  }
}
