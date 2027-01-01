// 레벨 목록 (테이프 순서). 새 레벨은 설정 파일을 하나 만들어 여기에 추가한다.
// furnish·decor 의 이름은 world/build 에, audio.zone 의 이름은 audio/soundscape.js 에 등록되어 있다.
import { lobby } from './lobby.js';
import { classrooms } from './classrooms.js';
import { poolrooms } from './poolrooms.js';
import { station } from './station.js';

import { broadcast } from './broadcast.js';

// LEVELS는 본편 진행과 원본 복구에만 쓴다.
export const LEVELS = [lobby, classrooms, poolrooms, station];
export const house = {
  code: 'LEVEL 5', name: '옆집', subtitle: '한밤중의 교외 주택', after: 4,
  english: 'NEXT DOOR', hint: '두 거실이 계단을 함께 쓴다.',
  tape: { label: '05 옆집', cover: 'assets/tape-5.jpg',
    desc: '같은 불이 켜졌다. 열린 현관으로 도망쳐라.', threat: '옆집 사람 · THE RESIDENT' },
  entity: { kind: 'resident' }, wallH: 5.84, exposure: 1.08,
  fog: { color: 0x192235, near: 2.2, far: 26 },
};
export const TAPES = [...LEVELS, broadcast, house];
export const available = (progress, theme) => theme.after == null || Number(progress.clears?.[theme.after]) > 0;
