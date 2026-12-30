// 게임의 상태들. 이름은 game.go(이름, ...인자) 에서 쓴다.
//   title → playing ⇄ reading, playing·reading → paused → (돌아감)
//   playing·reading → caught → dead → playing
//   playing → transition → playing (다음 레벨) 또는 ending
import { Title } from './title.js';
import { Playing, Reading } from './recording.js';
import { Caught } from './caught.js';
import { Transition } from './transition.js';
import { Dead, Ending, Paused } from './stopped.js';

export const createStates = (game) => ({
  title: new Title(game),
  playing: new Playing(game),
  reading: new Reading(game),
  caught: new Caught(game),
  transition: new Transition(game),
  paused: new Paused(game),
  dead: new Dead(game),
  ending: new Ending(game),
});
