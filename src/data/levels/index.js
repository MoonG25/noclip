// 레벨 목록 (테이프 순서). 새 레벨은 설정 파일을 하나 만들어 여기에 추가한다.
// furnish·decor 의 이름은 world/build 에, audio.zone 의 이름은 audio/soundscape.js 에 등록되어 있다.
import { lobby } from './lobby.js';
import { classrooms } from './classrooms.js';
import { poolrooms } from './poolrooms.js';
import { station } from './station.js';

import { broadcast } from './broadcast.js';

// LEVELS는 본편 진행과 원본 복구에만 쓴다.
export const LEVELS = [lobby, classrooms, poolrooms, station];
export const scale = {
  code: 'LEVEL 5', name: '축척 1:50', subtitle: '교육청 모형실', after: 4,
  english: 'THE SCALE MODEL', hint: '하늘에 형광등이 비친다.',
  tape: { label: '05 축척 1:50', cover: 'assets/tape-5.jpg',
    desc: '폐교 이전 예정도. 핀이 멎으면 그 자리를 비워라.', threat: '표본사 · THE PINNER' },
  entity: { kind: 'pinner' }, wallH: 26, exposure: 1.1,
  fog: { color: 0x4f666d, near: 7, far: 56 },
};
export const TAPES = [...LEVELS, broadcast, scale];
export const available = (progress, theme) => theme.after == null || Number(progress.clears?.[theme.after]) > 0;
