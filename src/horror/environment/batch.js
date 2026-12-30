import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RNG } from '../../core/rng.js';

// 벽 쪽이 -Z인 로컬 좌표. 재질당 한 번만 그리도록 정점 색과 함께 병합한다.
export class Dressing {
  constructor(lv, maps) {
    this.lv = lv;
    this.r = new RNG(lv.seed ^ 0x96c0);
    this.parts = new Map();
    const decal = { transparent: true, depthWrite: false };
    this.material = {
      solid: () => new THREE.MeshLambertMaterial(),
      lit: () => new THREE.MeshBasicMaterial(),
      wood: () => new THREE.MeshLambertMaterial({ map: lv.tex.wood }),
      tile: () => new THREE.MeshPhongMaterial({ map: lv.tex.poolTile, shininess: 38 }),
      shade: () => new THREE.MeshBasicMaterial({ ...decal, map: lv.tex.glow, opacity: 0.9 }),
      bloom: () => new THREE.MeshBasicMaterial({ ...decal, map: lv.tex.glow, blending: THREE.AdditiveBlending }),
      wet: () =>
        new THREE.MeshPhongMaterial({ ...decal, map: maps.wet, opacity: 0.61, specular: 0xe2dac1, shininess: 48 }),
      stain: () => new THREE.MeshLambertMaterial({ ...decal, map: maps.stain }),
      exam: () => new THREE.MeshLambertMaterial({ map: maps.exam }),
      plate: () => new THREE.MeshLambertMaterial({ map: maps.plate }),
    };
    this.frame();
  }

  frame(x = 0, z = 0, a = 0) {
    this.origin = new THREE.Matrix4().makeRotationY(a).setPosition(x, 0, z);
  }

  wall(x, y, d) {
    const { S } = this.lv;
    const { x: cx, z: cz } = this.lv.center(x, y);
    const nx = [-1, 1, 0, 0][d],
      nz = [0, 0, -1, 1][d];
    this.frame(cx - nx * (S * 0.5 - 0.1), cz - nz * (S * 0.5 - 0.1), Math.atan2(nx, nz));
  }

  add(mat, color, geometry, x, y, z) {
    geometry.translate(x, y, z).applyMatrix4(this.origin);
    const c = new THREE.Color(color);
    const rgb = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < rgb.length; i += 3) c.toArray(rgb, i);
    geometry.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(geometry);
  }

  box(mat, color, x, y, z, width, height, depth) {
    this.add(mat, color, new THREE.BoxGeometry(width, height, depth), x, y, z);
  }

  flat(mat, color, x, y, z, w, h, rx = 0, ry = 0) {
    this.add(mat, color, new THREE.PlaneGeometry(w, h).rotateX(rx).rotateY(ry), x, y, z);
  }

  shade(x, z, w, h, y = 0.008) {
    this.flat('shade', 0x0a0907, x, y, z, w, h, -Math.PI / 2);
  }

  shot(name, x, z, tx, tz, pitch = -0.07) {
    const p = new THREE.Vector3(x, 0, z).applyMatrix4(this.origin);
    const aim = new THREE.Vector3(tx, 0, tz).applyMatrix4(this.origin);
    const { lv } = this;
    if (!lv.hitsCollider(p.x, p.z, 0.34)) {
      lv.landmarks.push({ name, x: p.x, z: p.z, tx: aim.x, tz: aim.z, pitch });
    }
  }

  flush() {
    for (const [key, list] of this.parts) {
      const mat = this.material[key]();
      mat.vertexColors = true;
      const combined = mergeGeometries(list);
      for (const geo of list) geo.dispose();
      this.lv.group.add(new THREE.Mesh(combined, mat));
    }
  }
}
