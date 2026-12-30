// 레벨 목록 (테이프 순서). 새 레벨은 설정 파일을 하나 만들어 여기에 추가한다.
// furnish·decor 의 이름은 world/build 에, audio.zone 의 이름은 audio/soundscape.js 에 등록되어 있다.
import { lobby } from './lobby.js';
import { classrooms } from './classrooms.js';
import { poolrooms } from './poolrooms.js';
import { station } from './station.js';

export const LEVELS = [lobby, classrooms, poolrooms, station];
