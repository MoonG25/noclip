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
  code: 'LEVEL 5', name: '밀랍의 성', subtitle: '새벽 세 시의 성채', after: 4,
  english: 'HOUSE OF WAX', hint: '황동 열쇠를 찾아라. 불빛 속에서 눈을 떼지 마라.',
  tape: { label: '05 밀랍의 성', cover: 'assets/tape-castle-gate.jpg',
    desc: '비밀실에서 정문 열쇠를 찾아 성을 탈출하라.' },
  entity: { kind: 'resident' }, wallH: 8, exposure: 1.08,
  fog: { color: 0x121926, near: 4, far: 32 },
};
export const TAPES = [...LEVELS, broadcast, house];
export const available = (progress, theme) => theme.after == null || Number(progress.clears?.[theme.after]) > 0;
