import * as THREE from 'three';
import { blobShadow } from './shadow.js';
import { segment, breastbone, rigidParts } from '../../horror/creatures/sculpt.js';
import { buildGrip } from '../../horror/creatures/smilerGrip.js';
import { buildHead } from '../../horror/creatures/smilerHead.js';

export function buildMolt(tex) {
  const rig = new MoltBody();
  rig.root = rig._build(tex);
  return rig;
}

class MoltBody {
  _build(tex) {
    const g = new THREE.Group();
    // 손전등을 가까이 대도 시선이 얼굴에 머물도록 몸통의 반사광을 억제한다.
    const black = new THREE.MeshPhongMaterial({ color: 0x060607, specular: 0x030304, shininess: 24 });
    this.boneLight = { value: 0 };
    black.onBeforeCompile = shader => {
      shader.uniforms.boneLight = this.boneLight;
      shader.fragmentShader = 'uniform float boneLight;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        float brightest = max(max(outgoingLight.r, outgoingLight.g), outgoingLight.b);
        outgoingLight *= mix(1./(1.+95.*brightest), 1.52/(1.+6.*brightest), boneLight);
        #include <opaque_fragment>
      `);
    };
    const body = new THREE.Group();
    g.add(body);
    this.body = body;
    const mesh = (geo, x, y, z, parent = body) => {
      const m = new THREE.Mesh(geo, black);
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
    // 가늘고 긴 다리
    this.legs = [];
    this.knees = [];
    for (const s of [-1, 1]) {
      const hip = pivot(s * 0.1, 1.0, 0);
      mesh(segment([0.043, 0.04, 0.054, 0.082, 0.066], 0.51, -0.028), 0, 0, 0, hip);
      const knee = pivot(0, -0.51, 0, hip);
      mesh(segment([0.001, 0.026, 0.023, 0.05, 0.046, 0.044], 0.5, 0.052), 0, 0, 0, knee);
      this.knees.push(knee);
      this.legs.push(hip);
    }
    // 앞으로 굽은 몸통
    const torso = pivot(0, 1.0, 0);
    this.torso = torso;
    const chest = mesh(segment([0.15,0.154,0.133,0.127,0.143,0.176,0.207,0.213,0.07], 0.88, 0.078), 0, 0.82, 0, torso);
    chest.scale.z = 0.5;
    // 무릎까지 늘어진 팔
    this.arms = [];
    this.elbows = [];
    this.grips = [];
    const head = pivot(0, 0.996, 0.045, torso);
    for (const s of [-1, 1]) {
      const sh = pivot(s * 0.204, 0.687 + 0.026 * s, -0.016, torso);
      const shoulder = mesh(new THREE.SphereGeometry(0.078, 14, 10), s * 0.174, 0.682 + 0.022 * s, -0.018, torso);
      shoulder.scale.set(1.32, 0.97, 0.92);
      shoulder.rotation.z = -0.32 * s;
      const length = 0.6 + s * 0.044;
      mesh(segment([0.045,0.024,0.031,0.039,0.074,0.055], length, 0.042), 0, 0, 0, sh);
      const elbow = pivot(0, -length, 0, sh);
      mesh(segment([0.037,0.017,0.02,0.034,0.05,0.037], 0.57, 0.04), 0, 0, 0, elbow);
      this.grips.push(buildGrip(elbow,s,head));
      this.elbows.push(elbow);
      this.arms.push(sh);
    }
    mesh(segment([0.081, 0.062, 0.06, 0.074], 0.33, 0.009), 0, 1.03, 0.026, torso);
    breastbone(torso, black);
    rigidParts(torso);
    this.setJaw = buildHead(head,this.grips);
    this.head = head;
    g.add(blobShadow(tex, 1.14, 1.42));
    g.visible = false;
    return g;
  }
}
