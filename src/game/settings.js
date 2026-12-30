import { defaults, setupOptions, displayOptions } from '../horror/options.js';
// 설정: 감도·음량·밝기. 타이틀과 일시정지 화면의 슬라이더가 같은 값을 공유한다.
import { $$ } from '../core/dom.js';
import { readJSON, readNumber, writeJSON } from '../core/storage.js';

import { classic, localKey } from '../core/edition.js';

const KEY = localKey(classic ? 'noclip.settings' : 'noclip.growth.settings');
const OLD_SENS_KEY = 'noclip.sens'; // 예전 버전이 감도만 따로 저장하던 자리

export class Settings {
  constructor(onChange) {
    const original = readJSON('noclip.settings', { sens: readNumber(OLD_SENS_KEY, 1), volume: 0.8, bright: 1 });
    Object.assign(this, defaults, readJSON(KEY, original));
    setupOptions(this);
    const sliders = $$('[data-setting]');
    const sync = () => displayOptions(this);
    for (const el of sliders) {
      el.addEventListener('input', () => {
        this[el.dataset.setting] = Number(el.type === 'checkbox' ? el.checked : el.value);
        sync();
        writeJSON(KEY, this);
        onChange();
      });
    }
    sync();
  }
}
