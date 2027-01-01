// 같은 준비 과정을 메뉴에서는 여러 프레임에, 동기 진입 경로에서는 한 번에 끝낸다.
export function finish(steps) {
  let step;
  do step = steps.next(); while (!step.done);
  return step.value;
}

export function advance(steps, budgetMs) {
  const end = performance.now() + budgetMs;
  do {
    if (steps.next().done) return true;
  } while (performance.now() < end);
  return false;
}
