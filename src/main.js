// 부팅: 주소의 매개변수를 읽어 게임을 만들고, 페이지에만 있는 것들(마이크 스위치, 터치 기기 안내)을 연결한다.
import { $, setHidden } from './core/dom.js';
import { Game } from './game/game.js';

const params = new URLSearchParams(location.search);
const test = params.has('test');

const game = new Game($('game'), {
  test,
  seed: params.has('seed') ? Number(params.get('seed')) : null,
  tape: Number(params.get('level')) || 0,
});
if (test) window.__noclip = game;

$('opt-mic').addEventListener('change', async ({ target }) => {
  if (!target.checked) return;
  try {
    await game.enableMic();
  } catch {
    target.checked = false;
    alert('마이크를 사용할 수 없습니다.');
  }
});

// 터치 전용 기기에서는 플레이할 수 없다고 미리 알려준다
if (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches) setHidden($('mobile-warn'), false);

game.start();
window.__booted = true;
setHidden($('loading'), true);
