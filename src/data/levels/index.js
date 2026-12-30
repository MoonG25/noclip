// 레벨 목록 (테이프 순서). 새 레벨은 설정 파일을 하나 만들어 여기에 추가한다.
// furnish·decor 의 이름은 world/build 에, audio.zone 의 이름은 audio/soundscape.js 에 등록되어 있다.
import { lobby } from './lobby.js';
import { classrooms } from './classrooms.js';
import { poolrooms } from './poolrooms.js';
import { station } from './station.js';
import { classic } from '../../core/edition.js';

// 클래식의 원본 지형과 조우 기록을 보존한다. 제4채널은 단서와 위협 설명만 교체한다.
const quietPool = {
  ...poolrooms,
  hint: '안전 구역 · V 음악 추적 / X 수면 촬영',
  tape: { ...poolrooms.tape, threat: '위협 없음 — 수면 반사와 음악의 근원을 조사한다.' },
  notes: [
    '네 번째 마이크를 물에 담갔다. 수면에 비친 천장을 촬영했다.',
    poolrooms.notes[1],
    '눈을 감으니 출구가 보인다. 젖은 소리가 들린다.',
    poolrooms.notes[3],
    '열린 문을 향해 음악을 따라가라.',
  ],
};
const guardedStation = {
  ...station,
  hint: '차단기 3개로 비상구를 열어라 · 정상등의 경계로 피하라',
  tape: { ...station.tape, threat: '스마일러 (허물) — 손전등을 끄고 정상등 아래로' },
  notes: [
    ...station.notes.slice(0, 2),
    '첫 번째 차단기를 올렸다.\n켜진 등 아래로는 들어오지 못한다.',
    '전등이 깜박이면 위험하다. 꺼지지 않는 불빛을 찾아라.',
    station.notes[4],
  ],
};

export const LEVELS = [lobby, classrooms, classic ? poolrooms : quietPool, classic ? station : guardedStation];
