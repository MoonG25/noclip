// 레벨 설정의 entity.kind 에 맞는 엔티티를 고른다. 처음 만날 때 한 번 만들고 계속 다시 쓴다
import * as THREE from 'three';
import { Entity } from './entity.js';
import { Hound } from './hound.js';
import { Doll } from './doll.js';
import { Molt } from './smiler.js';

// 엔티티가 없는 레벨 (풀룸: 원작 설정대로 안전지대). 끝까지 깨어나지 않는다
class Nothing extends Entity {
  constructor() {
    super(null, { root: new THREE.Group(), head: new THREE.Group() });
  }

  update() { return this.events; }
  hear() {
    return false;
  }
}

const KINDS = { hound: Hound, doll: Doll, molt: Molt, none: Nothing };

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

  // 지금 레벨의 엔티티만 장면에 둔다
  enter(level) {
    if (this.current) this.scene.remove(this.current.mesh);
    this.current = this.get(level.theme.entity.kind);
    this.current.reset(level, level.theme);
    this.scene.add(this.current.mesh);
    return this.current;
  }
}
