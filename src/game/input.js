import { createMouseLook } from '../horror/mouseLook.js';
// 키보드와 마우스를 지금 상태에 전한다. 메뉴의 키 입력은 ui/menu.js 가 따로 받는다.
export class Input {
  constructor(canvas, game, test) {
    this.canvas = canvas;
    this.test = test;
    const { player } = game;

    this.mouse = createMouseLook(canvas, game, player, game.settings, test, () => game.state.pause());
    addEventListener('keydown', (e) => {
      if (e.code === 'Tab') e.preventDefault();
      if (!game.state.controllable) return;
      player.keys.add(e.code);
      if (e.repeat) return;
      if (e.code === 'Escape') game.state.pause();
      else game.state.key(e.code);
    });
    addEventListener('keyup', (e) => player.keys.delete(e.code));
    addEventListener('blur', () => player.keys.clear());
  }

  lock() {
    if (this.test) return;
    // 브라우저가 거절하면 (방금 ESC 로 풀었을 때 등) 화면을 다시 클릭하면 된다
    Promise.resolve(this.canvas.requestPointerLock()).catch(() => {});
  }

  unlock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }
}
