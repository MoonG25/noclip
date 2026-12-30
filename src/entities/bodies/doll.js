import * as THREE from 'three';
import { blobShadow } from './shadow.js';
import { dollDetails, pleats, segment } from '../../horror/creatures/sculpt.js';
import { porcelainMask } from '../../horror/creatures/porcelain.js';
import { finishDoll } from '../../horror/creatures/dollFinish.js';
const HEAD_R = .23;

export function buildDoll(tex) {
  const rig = new DollBody();
  rig.root = rig._build(tex);
  return rig;
}

class DollBody {
  _build(tex) {
    const g = new THREE.Group();
    const porcelain = new THREE.MeshPhongMaterial({ color: 0xe6d8c6, specular: 0x655443, shininess: 47 });
    const dressMat = new THREE.MeshLambertMaterial({ map: tex.dress, side: THREE.DoubleSide });
    const hairMat = new THREE.MeshLambertMaterial({ map: tex.hair });
    const sockMat = new THREE.MeshLambertMaterial({ color: 0xe6e0d4 });
    const shoeMat = new THREE.MeshLambertMaterial({ color: 0x141010 });
    const ribbonMat = new THREE.MeshLambertMaterial({ color: 0x7a1a22 });
    const body = new THREE.Group();
    g.add(body);
    this.body = body;
    const mesh = (geo, mat, x = 0, y = 0, z = 0, parent = body) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    };
    const pivot = (x, y, z, parent = body) => {
      const p = new THREE.Group();
      p.position.set(x, y, z);
      parent.add(p);
      return p;
    };

    // 다리: 구체 관절이 드러난 도자기 다리, 흰 양말, 검은 구두
    this.legs = [];
    this.shins = [];
    this.shoes = [];
    for (const s of [-1, 1]) {
      const hip = pivot(s * 0.09, 0.95, 0);
      mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.45, 8), porcelain, 0, -0.225, 0, hip);
      mesh(new THREE.SphereGeometry(0.05, 8, 6), porcelain, 0, -0.47, 0, hip);
      const knee = pivot(0, -0.47, 0, hip);
      mesh(segment([0.037, 0.039, 0.05, 0.056, 0.04], 0.42), sockMat, 0, 0, 0, knee);
      const shoe = mesh(new THREE.SphereGeometry(1, 12, 8), shoeMat, 0, -0.441, 0.042, knee);
      shoe.scale.set(0.055, 0.039, 0.1);
      this.shoes.push(shoe);
      this.legs.push(hip);
      this.shins.push(knee);
    }

    // 종 모양 드레스 + 레이스 밑단
    const skirt = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.4, 0.42),
        new THREE.Vector2(0.37, 0.55),
        new THREE.Vector2(0.29, 0.76),
        new THREE.Vector2(0.2, 0.93),
        new THREE.Vector2(0.15, 1.03),
      ],
      80,
    );
    mesh(pleats(skirt), dressMat);
    mesh(pleats(new THREE.TorusGeometry(0.399, 0.013, 5, 80).rotateX(Math.PI / 2).translate(0, 0.42, 0)), sockMat);
    mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.36, 12), dressMat, 0, 1.2, 0);
    mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.04, 16), sockMat, 0, 1.39, 0);
    // 목의 리본
    for (const s of [-1, 1]) {
      const bow = mesh(new THREE.ConeGeometry(0.035, 0.07, 6), ribbonMat, s * 0.04, 1.37, 0.14);
      bow.rotation.z = (s * Math.PI) / 2;
    }
    mesh(new THREE.SphereGeometry(0.02, 6, 4), ribbonMat, 0, 1.37, 0.15);

    // 팔: 부푼 소매, 어깨·팔꿈치·손목 구체 관절
    this.arms = [];
    this.forearms = [];
    this.wrists = [];
    for (const s of [-1, 1]) {
      const sleeve = mesh(new THREE.SphereGeometry(0.085, 10, 8), dressMat, s * 0.19, 1.33, 0);
      sleeve.scale.set(1, 0.9, 1);
      const sh = pivot(s * 0.19, 1.31, 0);
      mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.28, 8), porcelain, 0, -0.16, 0, sh);
      mesh(new THREE.SphereGeometry(0.042, 8, 6), porcelain, 0, -0.31, 0, sh);
      const el = pivot(0, -0.31, 0, sh);
      mesh(new THREE.CylinderGeometry(0.036, 0.03, 0.26, 8), porcelain, 0, -0.14, 0, el);
      mesh(new THREE.SphereGeometry(0.03, 6, 5), porcelain, 0, -0.28, 0, el);
      const wrist = pivot(0, -.28, 0, el);
      this.wrists.push(wrist);
      const hand = mesh(new THREE.SphereGeometry(0.045, 8, 6), porcelain, 0, -.044, .01, wrist);
      hand.scale.set(.75, 1.1, .45);
      this.arms.push(sh);
      this.forearms.push(el);
    }

    // 목과 머리
    dollDetails(this, porcelain, ribbonMat);
    mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.12, 8), porcelain, 0, 1.45, 0);
    mesh(new THREE.SphereGeometry(0.045, 8, 6), porcelain, 0, 1.5, 0);
    const head = pivot(0, 1.69, 0);
    this.faceMat = new THREE.MeshPhongMaterial({ map: tex.dollFace, emissive: 0x211d18, specular: 0x464246, shininess: 32 });
    mesh(porcelainMask(HEAD_R), this.faceMat, 0, 0, 0, head);
    // 머리카락: 얼굴 쪽만 비운 반구 + 정수리
    const front = Math.PI / 2;
    const win = 1.45;
    mesh(new THREE.SphereGeometry(HEAD_R + 0.012, 20, 12, front + win / 2, Math.PI * 2 - win, 0, Math.PI * 0.78), hairMat, 0, 0, 0, head);
    mesh(new THREE.SphereGeometry(HEAD_R + 0.014, 20, 6, 0, Math.PI * 2, 0, Math.PI * 0.27), hairMat, 0, 0, 0, head);
    // 어둠 속에서 유리눈만 반짝인다
    this.glints = [];
    for (const s of [-1, 1]) {
      const phi = Math.PI / 2 + s * 0.38;
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: tex.glow,
          color: 0xdde8ff,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          fog: false,
        }),
      );
      sp.position.set(-Math.cos(phi) * HEAD_R * 1.04, 0.002, Math.sin(phi) * HEAD_R * 1.10);
      sp.scale.setScalar(0.045);
      head.add(sp);
      this.glints.push(sp);
    }
    this.head = head;
    finishDoll(this, tex, porcelain, dressMat, hairMat, ribbonMat, sockMat);
    g.add(blobShadow(tex, 1.1, 1.1));
    g.visible = false;
    return g;
  }
}
