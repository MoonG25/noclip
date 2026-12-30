// 출구 두 종류. 로컬 +z 방향(벽 밖)을 바라보고, 원점은 벽면 바닥 중앙이다
import * as THREE from 'three';
import { Batch } from '../../render/batch.js';
import { box, floorQuad } from '../../render/geometry.js';
import { additive } from '../../render/materials.js';
import { StatusLamp } from './lamp.js';

// 잠긴 비상구: 목표 아이템을 모아야 열린다
function doorExit(materials) {
  const batch = new Batch();
  const frame = materials.get('lambert', { color: 0x3a3d38 });
  for (const s of [-1, 1]) batch.put(frame, box(0.09, 2.3, 0.1, s * 0.66, 1.15, 0.03));
  batch.put(frame, box(1.42, 0.09, 0.1, 0, 2.26, 0.03));
  batch.put(materials.get('lambert', { map: 'door' }), new THREE.PlaneGeometry(1.22, 2.2).translate(0, 1.1, 0.02));
  batch.put(materials.get('basic', { map: 'exitSign' }), new THREE.PlaneGeometry(0.62, 0.23).translate(0, 2.55, 0.04));
  batch.put(materials.get('lambert', { color: 0x8e9187 }), box(0.38, 0.52, 0.12, 1.05, 1.3, 0.06)); // 배전함
  const group = batch.addTo(new THREE.Group());

  const signGlow = materials.glow(0x2dff7a, 1.4, 0.35);
  signGlow.position.set(0, 2.55, 0.15);
  const lamp = new StatusLamp(materials, {
    radius: 0.035,
    segments: 12,
    on: 0x2aff6a,
    glow: { color: 0xff3020, size: 0.5, opacity: 0.8, z: 0.035 },
  });
  lamp.group.position.set(1.05, 1.47, 0.125);
  group.add(signGlow, lamp.group);
  return { group, unlock: () => lamp.set(true) };
}

// 풀룸 탈출로: 흰 타일 벽에 뚫린 아치형 입구, 그 너머는 하얀 빛뿐이다. 걸어 들어가면 끝
function lightExit(materials) {
  const W = 1.5;
  const H = 2.5;
  const batch = new Batch();
  // 안개에 묻히지 않아서 멀리서도 희미하게 보인다. 색을 1보다 크게 줘서 노출이 날아간 듯 하얗게 탄다
  const light = materials.get('basic', { map: 'doorLight', fog: false });
  light.color.setRGB(2.6, 2.5, 2.3);
  batch.put(
    light,
    new THREE.PlaneGeometry(W, H).translate(0, H / 2, 0.012),
    new THREE.CircleGeometry(W / 2, 24, 0, Math.PI).translate(0, H, 0.012),
  );
  // 둥근 아치 테두리
  const trim = materials.get('lambert', { color: 0xf2f4f0 });
  for (const s of [-1, 1]) batch.put(trim, box(0.12, H, 0.1, s * (W / 2 + 0.06), H / 2, 0.05));
  batch.put(trim, new THREE.TorusGeometry(W / 2 + 0.06, 0.06, 6, 24, Math.PI).translate(0, H, 0.05));
  // 입구에서 바닥으로 쏟아지는 빛
  batch.put(materials.get('basic', { ...additive, map: 'glow', color: 0xfff6e0, opacity: 0.9 }), floorQuad(W * 1.6, 3.2, 0, 0.012, 1.2));
  const group = batch.addTo(new THREE.Group());

  const halo = materials.glow(0xfff4dc, 5.5, 0.85);
  halo.position.set(0, 1.5, 0.4);
  const lamp = new THREE.PointLight(0xfff1d8, 7, 10, 1.6);
  lamp.position.set(0, 1.4, 0.7);
  group.add(halo, lamp);
  return { group, unlock() {} };
}

export const EXITS = { door: doorExit, light: lightExit };
