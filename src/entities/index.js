// 레벨 설정의 entity.kind 에 맞는 엔티티를 고른다. 처음 만날 때 한 번 만들고 계속 다시 쓴다
import { Backflow } from './backflow.js';
import { Hound } from './hound.js';
import { buildHound } from './bodies/hound.js';
import { Doll } from './doll.js';
import { Molt } from './smiler.js';

import { CueMan } from '../broadcast/manager.js';

const KINDS = { cue: CueMan, hound: Hound, doll: Doll, molt: Molt, backflow: Backflow };

export class EntityRoster {
  constructor(scene, materials) {
    this.scene = scene;
    this.materials = materials;
    this.made = new Map();
    this.current = null;
  }

  get(kind) {
    if (!this.made.has(kind)) this.made.set(kind, new KINDS[kind](this.materials));
    return this.made.get(kind);
  }

  // 완성된 모델만 씬과 캐시에 등록한다.
  *prepareHound(level) {
    if (!this.made.has('hound')) {
      const body = yield* buildHound(this.materials.maps);
      this.made.set('hound', new Hound(this.materials, body));
    }
    this.enter(level);
  }

  // 지금 레벨의 엔티티만 장면에 둔다
  enter(level) {
    if (this.current) this.scene.remove(this.current.mesh);
    this.current = this.get(level.theme.entity.kind);
    this.current.reset(level, level.theme);
    this.scene.add(this.current.mesh);
    return this.current;
  }
}
