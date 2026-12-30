// 텍스처 창고. 모든 텍스처는 캔버스로 절차 생성한다 (에셋 파일 없음).
// 처음 쓰일 때 한 장씩 그린다. 지금 레벨에 필요 없는 텍스처는 그리지 않는다.
// seed 는 텍스처마다 정해져 있어서, 어떤 순서로 그려도 늘 같은 그림이 나온다.
import * as THREE from 'three';
import { Sheet } from './sheet.js';
import { lobby } from './lobby.js';
import { classroom } from './classroom.js';
import { pool } from './pool.js';
import { station } from './station.js';
import { shared } from './shared.js';
import { doll } from './doll.js';
import { hound } from './hound.js';
import { smiler } from './smiler.js';

// 항목: { size, fill, seed, draw(sheet), clamp: 반복하지 않음, linear: 색이 아닌 데이터 }
//   또는 { of: 다른 텍스처의 이름, scale } — 같은 그림을 다른 배율로 쓴다
const RECIPES = { ...shared, ...lobby, ...classroom, ...pool, ...station, ...doll, ...hound, ...smiler };

export class TextureLibrary {
  constructor(renderer) {
    this.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    this.cache = new Map();
  }

  get(name) {
    let texture = this.cache.get(name);
    if (!texture) this.cache.set(name, (texture = this._create(RECIPES[name])));
    return texture;
  }

  _create({ of, scale, size, fill, seed, draw, clamp, linear }) {
    if (of) {
      const copy = this.get(of).clone();
      copy.repeat.setScalar(scale);
      copy.needsUpdate = true;
      return copy;
    }
    const sheet = new Sheet(...size, fill, seed);
    draw(sheet);
    const texture = new THREE.CanvasTexture(sheet.canvas);
    if (!clamp) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    if (!linear) texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = this.anisotropy;
    return texture;
  }
}
