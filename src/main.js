// 부팅: 주소의 매개변수를 읽어 게임을 만들고, 페이지에만 있는 것들(마이크 스위치, 터치 기기 안내)을 연결한다.
import { $, setHidden } from './core/dom.js';
import { Game } from './game/game.js';

// 다운로드가 늦게 끝나도 로더가 선택한 시도만 게임을 시작한다.
export function start() {
  const params = new URLSearchParams(location.search);
  const test = params.has('test');
  const level = params.get('level');

  const game = new Game($('game'), {
    test,
    seed: params.has('seed') ? Number(params.get('seed')) : null,
    tape: /^\d+$/.test(level ?? '') ? Number(level) : null,
  });

  $('opt-mic').addEventListener('change', async ({ target }) => {
    if (!target.checked) return;
    try {
      await game.enableMic();
      target.checked = true;
      target.disabled = true;
      target.previousElementSibling.querySelector('small').textContent = '사용 중 · 새로고침하면 마이크가 꺼집니다.';
    } catch {
      target.checked = false;
      alert('마이크를 켜지 못했습니다. 사이트 권한과 입력 장치를 확인하세요. 마이크 없이도 플레이할 수 있습니다.');
    }
  });

  // 터치 전용 기기에서는 플레이할 수 없다고 미리 알려준다
  if (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches) setHidden($('mobile-warn'), false);

  game.start();
  window.__booted = true;
  setHidden($('loading'), true);
}
