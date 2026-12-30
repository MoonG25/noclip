// 재질 창고. 같은 설정을 요청하면 이미 만든 재질을 돌려준다.
// 재질은 레벨이 바뀌어도 버리지 않는다. dispose 하면 셰이더 프로그램까지 지워져서, 다음 레벨에서 다시 컴파일하느라 멈춘다.
import * as THREE from 'three';

const TYPES = {
  basic: THREE.MeshBasicMaterial,
  lambert: THREE.MeshLambertMaterial,
  phong: THREE.MeshPhongMaterial,
  sprite: THREE.SpriteMaterial,
};
const TEXTURE_SLOTS = ['map', 'alphaMap', 'normalMap'];

// 바닥·벽에 바짝 붙는 무늬. 깊이 값이 같은 면과 겹쳐 깜빡이지 않게 살짝 당긴다
export const decal = (pull = 1) => ({
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -pull,
  polygonOffsetUnits: -pull,
});

// 빛처럼 더해지는 재질
export const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

export class MaterialLibrary {
  constructor(textures) {
    this.textures = textures;
    // 조형 모듈에서도 같은 텍스처를 요청 시점에 한 번만 만든다.
    this.maps = new Proxy({}, { get: (_, key) => textures.get(key) });
    this.cache = new Map();
  }

  // 같이 쓰는 재질. 텍스처는 이름으로 지정한다
  get(type, params) {
    const key = type + JSON.stringify(params);
    let material = this.cache.get(key);
    if (!material) this.cache.set(key, (material = this.create(type, params)));
    return material;
  }

  // 투명도나 색을 따로 바꿀 물체를 위한 전용 재질
  create(type, params) {
    const resolved = { ...params };
    for (const slot of TEXTURE_SLOTS) {
      if (typeof resolved[slot] === 'string') resolved[slot] = this.textures.get(resolved[slot]);
    }
    return new TYPES[type](resolved);
  }

  // 안개에 묻히지 않는 둥근 빛 번짐
  glow(color, size, opacity) {
    const sprite = new THREE.Sprite(this.create('sprite', { ...additive, map: 'glow', color, opacity, fog: false }));
    sprite.scale.setScalar(size);
    return sprite;
  }

  // 바닥의 둥근 그림자. 물체가 떠 있지 않고 놓여 있는 것처럼 보이게 한다
  shadow(opacity) {
    return this.get('basic', { ...decal(2), color: 0x000000, alphaMap: 'glow', opacity });
  }
}
