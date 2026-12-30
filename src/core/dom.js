export const $ = (id) => document.getElementById(id);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

export const setHidden = (el, hidden) => el.classList.toggle('hidden', hidden);

// 값이 바뀔 때만 apply 를 부른다. 매 프레임 불러도 레이아웃·스타일 계산이 일어나지 않는다
export function onChange(apply) {
  let last;
  return (value) => {
    if (value === last) return;
    last = value;
    apply(value);
  };
}

export const bindText = (el) => onChange((text) => (el.textContent = text));

// 앞에서부터 n 개의 원소에만 클래스를 붙인다. invert 면 나머지에 붙인다 (신호 막대, 오디오 미터)
export const bindBars = (els, className, invert = false) =>
  onChange((n) => els.forEach((el, i) => el.classList.toggle(className, i < n !== invert)));

// CSS 애니메이션을 처음부터 다시 재생한다: 껐다가 켠다
export function replay(el, turn) {
  turn(false);
  void el.offsetWidth;
  turn(true);
}

// .screen 중 하나만 보여준다 (null 이면 모두 숨긴다)
export function showScreen(id) {
  for (const s of $$('.screen')) setHidden(s, s.id !== id);
}
