// 설정: 감도·음량·밝기. 타이틀과 일시정지 화면의 슬라이더가 같은 값을 공유한다.
import { $$ } from '../core/dom.js';
import { readJSON, readNumber, writeJSON } from '../core/storage.js';

const KEY = 'noclip.settings';
const OLD_SENS_KEY = 'noclip.sens'; // 예전 버전이 감도만 따로 저장하던 자리

export class Settings {
  constructor(onChange) {
    Object.assign(this, readJSON(KEY, { sens: readNumber(OLD_SENS_KEY, 1), volume: 0.8, bright: 1 }));
    const sliders = $$('[data-setting]');
    const sync = () => {
      for (const el of sliders) el.value = this[el.dataset.setting];
    };
    for (const el of sliders) {
      el.addEventListener('input', () => {
        this[el.dataset.setting] = Number(el.value);
        sync();
        writeJSON(KEY, this);
        onChange();
      });
    }
    sync();
  }
}
