export const defaults = {
  sens: 1,
  volume: 0.8,
  bright: 1,
  sfx: 0.82,
  shake: 0.62,
  bob: 0.7,
  vhs: 0.62,
  impact: 0.8,
  compress: 1,
  reduceFlash: 0,
  comfort: 0,
  captions: 0,
  quality: 1,
};
const controls = [
  ['game', 'comfort', '멀미 완화', 'checkbox'],
  ['game', 'bob', '걸을 때 시점 움직임'],
  ['game', 'shake', '화면 흔들림'],
  ['audio', 'sfx', '효과음'],
  ['audio', 'compress', '급격한 음량 변화 완화', 'checkbox'],
  ['audio', 'captions', '소리 방향 자막', 'checkbox'],
  ['display', 'quality', '화질', 'select'],
  ['display', 'vhs', 'VHS 필터'],
  ['display', 'impact', '점프스케어 화면 효과'],
  ['display', 'reduceFlash', '섬광 감소<small>고장 난 등도 덜 깜박입니다.</small>', 'checkbox'],
];

export function setupOptions(settings) {
  const pause = document.createElement('details');
  pause.innerHTML = '<summary>화질 · 소리 · 접근성</summary>';
  document.querySelector('#screen-pause .settings').after(pause);
  for (const [tab, key, label, type] of controls) {
    const row = document.createElement('label');
    row.className = 'row';
    const control =
      type === 'checkbox'
        ? '<input type="checkbox" class="toggle">'
        : type === 'select'
          ? '<select><option value="0">낮음</option><option value="1">중간</option><option value="2">높음</option></select>'
          : '<input type="range" min="0" max="1" step=".01">';
    row.innerHTML = '<span>' + label + '</span>' + control;
    row.lastElementChild.dataset.setting = key;
    document.querySelector('[data-body="' + tab + '"]').append(row);
    pause.append(row.cloneNode(true));
  }
  for (const el of document.querySelectorAll('[data-setting]')) {
    const k = el.dataset.setting;
    const v = settings[k];
    if (
      !Number.isFinite(v) ||
      v < Number(el.min || 0) ||
      v > Number(el.max || (k === 'quality' ? 2 : 1)) ||
      ((el.type === 'checkbox' || k === 'quality') && !Number.isInteger(v))
    )
      settings[k] = defaults[k];
  }
}

export function displayOptions(settings) {
  for (const el of document.querySelectorAll('[data-setting]')) {
    if (el.type === 'checkbox') el.checked = !!settings[el.dataset.setting];
    else el.value = settings[el.dataset.setting];
  }
  document.body.classList.toggle('steady', !!(settings.comfort || settings.reduceFlash));
  document.body.classList.toggle('quiet', !!settings.reduceFlash);
}
