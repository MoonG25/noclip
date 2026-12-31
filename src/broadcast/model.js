import * as T from 'three';

export function canvasMap(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

export function sheetMap() {
  return canvasMap(256, 384, (c, w, h) => {
    c.fillStyle = '#e1dec7';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#332e27';
    c.font = 'bold 24px sans-serif';
    c.fillText('진 행  /  CUE', 17, 43);
    c.fillRect(16, 54, 222, 4);
    c.font = '16px monospace';
    for (let i = 0; i < 9; i++) {
      c.fillText('0' + (i + 1) + '    ' + ['PRE', 'VTR', 'CAM', 'MIC', 'CUT'][i % 5], 18, 88 + i * 28);
      c.fillRect(15, 94 + i * 28, 220, 1);
    }
    c.translate(160, 173);
    c.rotate(-0.21);
    c.fillStyle = '#99332b';
    c.font = 'bold 90px serif';
    c.fillText('4', -12, 30);
    c.strokeStyle = c.fillStyle;
    c.lineWidth = 6;
    c.beginPath();
    c.ellipse(12, 0, 50, 60, 0, 0, 7);
    c.stroke();
  });
}

export function makeActor(manager) {
  const root = new T.Group();
  const black = 0x18191d,
    cloth = manager ? 0x29282b : 0x5e686f,
    white = 0xe4e0ce;
  const paints = new Map();
  function part(parent, x, y, z, w, h, d, color, shape = 'round') {
    if (!paints.has(color))
      paints.set(
        color,
        new T.MeshStandardMaterial({
          color,
          roughness: 0.78,
          emissive: color === white ? 0x69655b : 0x020202,
        }),
      );
    const geo =
      shape === 'box'
        ? new T.BoxGeometry()
        : shape === 'taper'
          ? new T.CylinderGeometry(0.52, 0.39, 1, 12)
          : new T.SphereGeometry(0.5, 12, 9);
    const m = new T.Mesh(geo, paints.get(color));
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    parent.add(m);
    return m;
  }
  const pivot = (parent, x, y, z) => {
    const g = new T.Group();
    parent.add(g);
    g.position.set(x, y, z);
    return g;
  };
  const torso = pivot(root, 0, 1, 0);
  part(torso, 0, 0.42, 0, 0.5, 0.9, 0.235, cloth, 'taper');
  part(torso, 0, 0.79, 0, 0.62, 0.21, 0.23, cloth);
  part(torso, 0, 0.03, -0.02, 0.41, 0.35, 0.24, black, 'taper');
  part(torso, 0, 0.91, 0, 0.13, 0.31, 0.13, black);
  const head = pivot(torso, 0, 1.065, 0);
  part(head, 0, 0.02, 0, 0.295, 0.416, 0.295, black);
  const legs = [],
    arms = [],
    fingers = [];
  for (const s of [-1, 1]) {
    const leg = pivot(root, 0.111 * s, 0.98, 0);
    legs.push(leg);
    part(leg, 0, -0.235, 0, 0.19, 0.57, 0.18, black, 'taper');
    part(leg, 0, -0.66, 0, 0.148, 0.53, 0.145, cloth, 'taper');
    part(leg, 0, -0.91, 0.052, 0.166, 0.14, 0.31, black);
    const arm = pivot(torso, 0.28 * s, 0.775, 0);
    const elbow = pivot(arm, 0, -0.498, 0);
    arms.push({ arm, elbow });
    part(arm, 0, -0.22, 0, 0.15, 0.55, 0.155, cloth, 'taper');
    part(elbow, 0, -0.225, 0, 0.116, 0.47, 0.134, cloth, 'taper');
    const glove = manager && s === -1 ? white : black;
    part(elbow, 0, -0.45, 0, 0.132, 0.069, 0.121, glove, 'taper');
    part(elbow, 0, -0.54, 0, 0.156, 0.19, 0.082, glove);
    part(elbow, -s * 0.079, -0.56, 0.015, 0.054, 0.135, 0.056, glove).rotation.z = -s * 0.42;
    for (let i = 0; i < 4; i++) {
      const knuckle = pivot(elbow, (i - 1.5) * 0.039, -0.604, 0);
      part(knuckle, 0, -0.062, 0, 0.041, 0.163 - 0.014 * Math.abs(i - 1), 0.046, glove);
      if (s === -1) fingers.push(knuckle);
    }
    if (manager) {
      part(torso, s * 0.09, 0.65, 0.117, 0.092, 0.42, 0.028, black, 'box').rotation.z = -s * 0.38;
      part(head, s * 0.159, 0.02, 0, 0.083, 0.181, 0.162, 0x424541);
    }
  }
  if (manager) {
    part(torso, 0, 0.7, 0.125, 0.07, 0.3, 0.018, white, 'taper');
    part(torso, 0, 0.571, 0.14, 0.032, 0.48, 0.02, 0x3e2222, 'box');
    const band = new T.Mesh(new T.TorusGeometry(0.177, 0.019, 6, 20, Math.PI), paints.get(black));
    band.position.y = 0.073;
    head.add(band);
    part(head, 0.153, -0.054, 0.12, 0.02, 0.024, 0.266, black, 'box').rotation.x = 0.35;
    part(head, 0.143, -0.105, 0.239, 0.058, 0.058, 0.076, black);
    const paper = new T.Mesh(
      new T.PlaneGeometry(0.284, 0.426, 6, 9),
      new T.MeshStandardMaterial({ map: sheetMap(), side: T.DoubleSide, emissive: 0x19170f }),
    );
    const a = paper.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) a.setZ(i, 0.015 * Math.sin(a.getX(i) * 35) - 0.032 * a.getY(i));
    paper.position.set(0, -0.019, 0.169);
    paper.rotation.z = -0.068;
    head.add(paper);
    part(head, 0, 0.188, 0.18, 0.077, 0.04, 0.028, black, 'box');
    part(torso, 0.168, 0.61, 0.115, 0.087, 0.133, 0.026, white, 'box').rotation.z = 0.1;
  } else {
    part(head, 0.09, 0.01, 0.192, 0.183, 0.182, 0.35, black, 'box');
    part(head, 0.09, 0.02, 0.373, 0.106, 0.1, 0.06, 0xacc5c8);
    part(head, -0.095, 0, 0.19, 0.032, 0.031, 0.02, 0xff5324);
    part(torso, 0, 0.43, -0.15, 0.386, 0.53, 0.182, 0x353531, 'box');
  }
  const penumbra = canvasMap(64, 64, (c) => {
    const fade = c.createRadialGradient(32, 32, 2, 32, 32, 32);
    fade.addColorStop(0, '#000');
    fade.addColorStop(0.47, '#0009');
    fade.addColorStop(1, '#0000');
    c.fillStyle = fade;
    c.fillRect(0, 0, 64, 64);
  });
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.2, 1.2),
    new T.MeshBasicMaterial({ map: penumbra, transparent: true, opacity: 0.83, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  root.add(shadow);
  function apply(p) {
    root.position.set(p.x, 0, p.z);
    root.rotation.y = p.yaw + (manager ? 0 : Math.PI);
    const c = p.crouch || 0,
      lift = Math.max(p.raised || 0, p.attack || 0);
    const pace = manager ? Math.min(1, (p.pace || 0) / 5.5) : 0;
    const walk = manager ? Math.min(1, pace * 2.3) : p.walk;
    const stride = Math.sin(p.phase) * walk;
    root.scale.set(1, manager ? 1.065 : 0.806, 1);
    torso.position.y = 1 - 0.52 * c + (0.026 + pace * 0.035) * Math.abs(stride);
    torso.rotation.x = 0.13 * c + pace * 0.31 + (p.attack || 0) * 0.42;
    torso.rotation.y = pace * stride * 0.23;
    head.rotation.y = -torso.rotation.y + (p.state === '확인' ? Math.sin(p.phase) * 0.47 : 0);
    head.rotation.x = manager ? 0.18 - pace * 0.24 - lift * 0.33 : p.pitch;
    head.rotation.z = manager ? (p.state === '확인' ? 0.41 : 0.065) : 0;
    legs.forEach((leg, i) => {
      leg.position.y = 0.98 - 0.38 * c;
      leg.scale.y = 1 - 0.38 * c;
      leg.rotation.x = (i ? 1 : -1) * (0.38 + pace * 0.43) * stride;
      const { arm, elbow } = arms[i];
      arm.rotation.x = manager
        ? i
          ? -(0.24 + pace * 0.46) * stride
          : (0.3 + pace * 0.4) * stride - 1.12 * lift
        : -1.17;
      arm.rotation.z = manager && !i ? -0.15 - 0.3 * lift : 0;
      elbow.rotation.x = manager
        ? i
          ? -0.24 - pace * 0.9
          : -0.12 - pace * 0.75 * (1 - lift) - 1.75 * lift + 1.45 * (p.attack || 0)
        : -1.36;
    });
    fingers.forEach((f, i) => (f.rotation.x = -2 * Math.min(1, Math.max(0, (p.clench || 0) * 5 - i)) * lift));
  }
  return { root, apply };
}
