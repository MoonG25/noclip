// 내장 브라우저는 포인터 잠금을 거부하거나 movementX/Y를 항상 0으로 보낼 수 있다.
export function createMouseLook(canvas, game, player, settings, test, pause) {
  const doc = canvas.ownerDocument;
  const win = doc.defaultView;
  let locked = false;
  let x, y, turn = 0, tilt = 0;

  function reset() {
    x = y = undefined;
    turn = tilt = 0;
  }

  function lock() {
    if (test || doc.pointerLockElement === canvas || !canvas.requestPointerLock) return;
    try {
      // 잠금이 실패해도 좌표 기반 회전은 즉시 사용할 수 있다.
      canvas.requestPointerLock()?.catch(reset);
    } catch {
      reset();
    }
  }

  doc.addEventListener('pointerlockchange', () => {
    const wasLocked = locked;
    locked = doc.pointerLockElement === canvas;
    reset();
    if (wasLocked && !locked) pause();
  });
  canvas.addEventListener('click', () => {
    if (game.state.playable) lock();
  });
  win.addEventListener('blur', reset);
  win.addEventListener('resize', reset);
  doc.addEventListener('mouseleave', reset);

  // 커서를 가둘 수 없는 창에서도 끝까지 밀면 한 바퀴 이상 돌 수 있다.
  function edge(pos, size) {
    const width = Math.min(48, size * 0.06);
    if (pos < 0 || pos > size || width <= 0) return 0;
    return Math.max(0, 1 - (size - pos) / width) - Math.max(0, 1 - pos / width);
  }

  doc.addEventListener('mousemove', (e) => {
    const dx = x === undefined ? 0 : e.clientX - x;
    const dy = y === undefined ? 0 : e.clientY - y;
    x = e.clientX;
    y = e.clientY;
    if (!game.state.playable || player.focused) return reset();
    const relative = doc.pointerLockElement === canvas || test;
    const sensitivity = 0.0022 * settings.sens * (player.mods?.perception ?? 1);
    if (relative && (e.movementX || e.movementY)) {
      turn = tilt = 0;
      player.look(e.movementX, e.movementY, sensitivity);
      return;
    }
    player.look(dx, dy, sensitivity);
    if (!relative) {
      turn = edge(x, win.innerWidth);
      tilt = edge(y, win.innerHeight);
    }
  });

  function update(dt) {
    if (player.focused) return reset();
    if (game.state.playable && (turn || tilt)) {
      player.look(turn * 2.65, tilt * 1.65, dt * settings.sens);
    }
  }
  return { lock, reset, update };
}
