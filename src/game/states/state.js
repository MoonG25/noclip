// 게임 상태의 공통 모양. 상태마다 필요한 것만 덮어쓴다.
export class State {
  screen = null; // 이 상태에서 보여줄 .screen 의 id
  live = true; // 장면이 움직이는가. 아니면 마지막 장면을 그대로 두고 테이프 잡음만 흐른다
  recording = false; // 캠코더 화면(HUD)을 보여주는가
  controllable = false; // 게임 키 입력을 받는가
  playable = false; // 걷고 둘러볼 수 있는가

  constructor(game) {
    this.game = game;
  }

  enter() {}
  leave() {}
  update() {}

  // 입력과 사건. 이 상태에서 의미 없는 것은 무시한다
  key() {}
  pause() {}
  caught() {}
}
