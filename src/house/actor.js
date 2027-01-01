import * as T from 'three';
import { strikePoint } from './hunt.js';
import { texture } from './studio.js';
import { clamp, mix, floorAt, D, stairs } from './map.js';
const vec = (...args) => new T.Vector3(...args),
  up = vec(0, 1, 0);
// Two rigid links. Project the pole onto the plane perpendicular to the reach.
function joint(a, b, pole, r, s) {
  const dir = b.clone().sub(a),
    d = clamp(dir.length(), Math.abs(r - s) + 0.001, r + s - 0.0001);
  dir.normalize();
  b.copy(a).addScaledVector(dir, d);
  const along = (r * r - s * s + d * d) / (2 * d);
  return pole
    .addScaledVector(dir, -pole.dot(dir))
    .normalize()
    .multiplyScalar(Math.sqrt(Math.max(0, r * r - along * along)))
    .addScaledVector(dir, along)
    .add(a);
}
export function actor(e) {
  const root = (e.mesh = new T.Group()),
    mats = {},
    sphere = new T.SphereGeometry(0.5, 16, 12),
    cloth = texture('knit');
  const knit = 0x67544b,
    skin = 0xbca58b,
    dull = 0x644840,
    hair = 0x211e1b,
    pants = 0x2d2d39;
  const part = (parent, x, y, z, w, h, d, color, geometry = sphere) => {
    const mat = (mats[color] ??= new T.MeshPhongMaterial({
      color,
      map: [knit, pants].includes(color) ? cloth : null,
      shininess: color === 0x474952 ? 64 : 6,
      specular: 0x191511,
    }));
    const m = new T.Mesh(geometry, mat);
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    parent.add(m);
    return m;
  };
  const node = (parent, x = 0, y = 0, z = 0) => {
    const n = new T.Group();
    parent.add(n);
    n.position.set(x, y, z);
    return n;
  };
  function limb(color, w, end) {
    const bone = part(root, 0, 0, 0, w, 1, w, color, new T.CylinderGeometry((end / w) * 0.5, 0.5, 1, 14));
    return (a, b) => {
      bone.position.lerpVectors(a, b, 0.5);
      bone.scale.y = D3(a, b) + 0.038;
      bone.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
    };
  }
  const D3 = (a, b) => a.distanceTo(b);
  const pelvis = part(root, 0, 1, 0, 0.414, 0.32, 0.31, pants);
  const torso = node(root),
    skull = node(torso, 0, 0.82, 0.106);
  part(torso, 0, 0.31, 0, 0.496, 0.85, 0.369, knit);
  part(torso, 0, 0.571, 0, 0.641, 0.342, 0.335, knit);
  part(torso, 0, 0.419, 0.077, 0.284, 0.653, 0.27, 0xddd2b9);
  part(torso, 0, 0.747, 0.065, 0.186, 0.31, 0.17, skin);
  for (let i = 0; i < 4; i++) part(torso, -0.013, 0.09 + 0.078 * i, 0.197, 0.028, 0.029, 0.015, 0x45342d);
  part(skull, 0, 0.064, 0, 0.247, 0.346, 0.28, skin);
  part(skull, 0, -0.033, 0.06, 0.204, 0.22, 0.181, skin);
  part(skull, 0, 0.146, -0.024, 0.284, 0.251, 0.278, hair);
  part(skull, 0.051, 0.17, 0.042, 0.178, 0.124, 0.138, hair).rotation.z = -0.43;
  for (let i = -4; i <= 4; i++)
    part(skull, 0.019 * i, 0.156 - 0.003 * i, 0.109, 0.008, 0.113 + i * 0.007, 0.014, hair).rotation.z =
      -0.38;
  for (let i = 0; i < 3; i++) part(skull, 0, 0.12 + 0.01 * i, 0.132 - 0.003 * i, 0.098, 0.003, 0.006, dull);
  part(skull, 0.004, 0.025, 0.146, 0.043, 0.104, 0.067, skin).rotation.x = -0.18;
  part(skull, 0.009, -0.052, 0.151, 0.104, 0.027, 0.015, 0x291914).rotation.z = 0.185;
  part(skull, 0.01, -0.059, 0.145, 0.105, 0.015, 0.014, dull);
  const limbs = [];
  for (let side of [-1, 1]) {
    const s = side,
      h = 0.058 + s * 0.008;
    part(torso, s * 0.105, 0.439, 0.172, 0.081, 0.581, 0.115, knit).rotation.z = -s * 0.266;
    part(torso, s * 0.145, 0.225, 0.133, 0.162, 0.146, 0.048, knit);
    part(skull, s * 0.087, -0.007, 0.09, 0.076, 0.104, 0.079, skin).rotation.y = s * 0.46;
    part(skull, s * 0.032, -0.012, 0.156, 0.011, 0.007, 0.014, dull);
    part(skull, s * 0.054, -0.033, 0.138, 0.004, 0.058, 0.009, dull).rotation.z = s * 0.32;
    part(skull, s * 0.061, h + 0.022, 0.116, 0.094, 0.026, 0.038, skin).rotation.z = s * 0.08;
    part(skull, s * 0.131, 0.024, -0.002, 0.046, 0.093, 0.045, skin);
    part(skull, s * 0.118, 0.119, -0.022, 0.052, 0.171, 0.145, hair);

    part(skull, s * 0.058, h, 0.12, 0.1, 0.074, 0.034, 0x443633);
    part(skull, s * 0.057, h, 0.135, 0.052, s === 1 ? 0.012 : 0.022, 0.012, 0x826f5c);
    part(skull, s * 0.055, h, 0.14, 0.02, 0.02, 0.01, 0x150f11);
    part(skull, s * 0.057, h + 0.034, 0.129, 0.095, 0.013, 0.021, hair).rotation.z = s * 0.091;
    for (let i = 0; i < 3; i++)
      part(skull, 0.067, 0.003 - 0.012 * i, 0.125, 0.085, 0.005, 0.008, dull).rotation.set(0, 0.51, 0.28);
    const hand = node(root),
      foot = node(root);
    const sock = s === 1 ? 0x474952 : skin;
    part(foot, 0, 0.058, 0.049, 0.145, 0.118, 0.309, sock);
    part(foot, 0, 0.11, -0.03, 0.13, 0.183, 0.151, sock);
    part(hand, 0, 0, 0, 0.133, 0.174, 0.078, skin);
    const fingers = [];
    for (let i = 0; i < 5; i++) {
      const thumb = i === 4;
      const f = node(hand, s * (thumb ? 0.064 : (i - 1.5) * 0.032), thumb ? 0.019 : -0.059, 0);
      f.rotation.z = thumb ? s * 0.68 : s * (i - 1.5) * 0.055;
      const len = thumb ? 0.056 : 0.073 - 0.007 * Math.abs(i - 1);
      part(f, 0, -len * 0.45, 0, 0.034, len + 0.019, 0.038, skin);
      const tip = node(f, 0, -len, 0);
      part(tip, 0, -0.029, 0, 0.03, 0.079, 0.032, skin);
      part(tip, 0, -0.049, -0.014, 0.021, 0.028, 0.007, 0xd8bba1);
      fingers.push(tip);
    }
    const knee = part(root, 0, 0, 0, 0.158, 0.16, 0.162, pants),
      elbow = part(root, 0, 0, 0, 0.158, 0.178, 0.161, knit);
    const shoulder = part(root, 0, 0, 0, 0.219, 0.23, 0.21, knit);
    limbs.push({
      s,
      hand,
      foot,
      fingers,
      thigh: limb(pants, 0.194, 0.152),
      leg: limb(pants, 0.158, 0.132),
      arm: limb(knit, 0.2, 0.15),
      sleeve: limb(knit, 0.16, 0.122),
      wrist: limb(skin, 0.122, 0.079),
      knee,
      elbow,
      shoulder,
    });
  }
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.57, 1.42),
    new T.MeshBasicMaterial({ map: texture('shadow'), transparent: true, depthWrite: false, opacity: 0.88 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  root.add(shadow);
  function update(end = 0) {
    const p = e.pos,
      base = floorAt(p),
      phase = (e.stride * Math.PI) / 0.99,
      t = e.now / 60,
      age = e.age;
    const breath = e.state === '발견' ? 1 - clamp(age / 39) : 0;
    const run = clamp(e.speed / 4.8),
      search = +(e.state === '수색'),
      miss = e.state === '헛손질' ? 1 - clamp(age / 54) : 0;
    const attack = e.state === '덮침',
      caught = e.state === '포획',
      load = attack ? clamp(age / 39) : 0;
    const reach = caught ? 1 - clamp(end * 1.6) : attack ? clamp((age - 39) / 9) : 0;
    const door = e.map.posts.some((a) => a.f === p.f && D(a, p) < 1.23) ? 1 : 0;
    const pivot = e.pivot,
      grip = pivot ? (e.state === '난간' ? 1 : clamp(age / 18)) : 0;
    const scan = search * (0.5 + 0.5 * Math.sin(age * 0.06));
    const y =
      1.018 -
      0.081 * run -
      0.047 * run * Math.abs(Math.sin(phase)) -
      0.22 * scan -
      0.073 * load -
      0.112 * miss -
      0.038 * grip -
      0.07 * breath;
    root.position.set(p.x, base, p.z);
    root.rotation.y = e.yaw;
    pelvis.position.y = y;
    torso.position.set(0.033 * Math.sin(phase) * run, y, 0.018);
    torso.rotation.set(
      0.058 +
        0.215 * run +
        0.31 * scan +
        0.145 * load +
        0.186 * reach +
        0.55 * miss +
        0.078 * door +
        0.146 * breath,
      clamp((1 - breath) * e.look * 0.41, -0.48, 0.48) * (1 - grip) * (1 - load) +
        0.15 * Math.cos(phase) * run * (1 - grip),
      -0.067 * Math.sin(phase) * run + (pivot?.sign || 0) * grip * 0.148 + 0.084 * search,
      'YXZ',
    );
    skull.rotation.set(
      -torso.rotation.x * 0.68 + 0.15 * door + 0.23 * scan + 0.033 * Math.sin(t * 4),
      clamp(e.look * 0.74, -1.05, 1.05) * (1 - load) + 0.32 * search * Math.sin(age * 0.051),
      -0.214 + 0.058 * Math.cos(t * 2),
    );
    torso.position.y += 0.01 * Math.cos(t * 5);
    torso.updateMatrix();
    shadow.position.set(0, 0.02, 0.17);
    shadow.visible = p.f < 2;
    for (const o of limbs) {
      const { s, foot, hand } = o;
      const swing = phase + (s === 1 ? 0 : Math.PI),
        forward = Math.cos(swing) * run;
      const footZ = 0.385 * forward - 0.08 * s + 0.12 * reach + 0.23 * clamp(end * 1.6) * (s === 1);
      let stepY = 0;
      const worldZ = p.z + Math.cos(e.yaw) * footZ - Math.sin(e.yaw) * s * 0.123;
      for (const a of stairs)
        if (Math.abs(p.x - a.x) < 1.13 && Math.abs(worldZ - (a.lo + a.hi) * 0.5) < 3) {
          stepY = Math.ceil((18 * (worldZ - a.lo)) / (a.hi - a.lo)) / 6 - base;
        }
      const hip = vec(s * 0.122, y, 0),
        ankle = vec(s * 0.123, 0.098 + stepY + Math.max(0, -Math.sin(swing)) * 0.256 * run, footZ);
      const knee = joint(hip, ankle, vec(s * 0.13, 0, 1), 0.526, 0.52);
      foot.position.copy(ankle);
      foot.position.y -= 0.098;
      foot.rotation.x = Math.max(0, -Math.sin(swing)) * 0.58 * run;
      o.knee.position.copy(knee);
      o.thigh(hip, knee);
      o.leg(knee, ankle);
      const shoulder = vec(s * 0.263, 0.606, 0.006).applyMatrix4(torso.matrix);
      const gripping = !!pivot && s === pivot.sign;
      const palm = vec(
        s * (0.317 + 0.045 * run),
        y - 0.264 + 0.22 * run + 0.166 * load,
        0.156 - 0.431 * forward - 0.22 * load,
      );
      if (breath && s === 1) palm.lerp(vec(0.34, 1.01, 0.35), breath);
      if (attack || caught) {
        const v = strikePoint(caught ? 53 : age, s);
        palm.lerp(vec(v.x, v.y, v.z), reach);
      }
      if (gripping) {
        const pos = vec(pivot.post.x - p.x, 1.146, pivot.post.z - p.z).applyAxisAngle(up, -e.yaw);
        pos.x -= s * 0.104;
        palm.lerp(pos, grip);
      }
      if (!gripping && !attack && !caught) {
        const origin = shoulder.clone().applyAxisAngle(up, e.yaw).add(root.position);
        const end = palm.clone().applyAxisAngle(up, e.yaw).add(root.position);
        if (!e.map.ray(origin, end)) palm.lerp(shoulder, 0.66);
      }
      const elbow = joint(shoulder, palm, vec(s * 0.48, -0.87, -1), 0.417, 0.531);
      o.shoulder.position.copy(shoulder);
      o.elbow.position.copy(elbow);
      o.arm(shoulder, elbow);
      o.sleeve(elbow, elbow.clone().lerp(palm, 0.819));
      o.wrist(elbow.clone().lerp(palm, 0.79), palm);
      hand.position.copy(palm);
      hand.rotation.set(
        -reach * 1.24 - (gripping ? grip * 0.87 : 0),
        gripping ? -s * 1.45 : s * 0.38,
        s * 0.13,
      );
      for (const tip of o.fingers) tip.rotation.x = -0.39 - (gripping ? 1.04 * grip : 0) - 0.53 * reach;
    }
  }
  return { update, root, limbs };
}
