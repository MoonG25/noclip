import * as T from 'three';

// 촬영기사의 잔상. 적과 별개의 소품으로 판정·길찾기에 관여하지 않는다.
function operator() {
  const body = new T.Group();
  const black = new T.MeshBasicMaterial({ color: 0x100f0d });
  const coat = new T.Mesh(
    new T.LatheGeometry(
      [
        [0, 0],
        [0.24, 0.02],
        [0.19, 0.51],
        [0.235, 0.8],
        [0.2, 0.93],
        [0.075, 0.98],
        [0.065, 1.1],
        [0, 1.1],
      ].map((p) => new T.Vector2(...p)),
      12,
    ),
    black,
  );
  coat.scale.z = 0.62;
  coat.position.y = 0.62;
  const head = new T.Mesh(new T.SphereGeometry(0.118, 12, 9), black);
  head.position.set(0.05, 1.76, 0.05);
  head.scale.y = 1.31;
  head.rotation.z = -0.44;
  const cam = new T.Mesh(new T.BoxGeometry(0.18, 0.17, 0.45), black);
  cam.position.set(-0.14, 1.72, 0.11);
  const lamp = new T.Mesh(new T.SphereGeometry(0.013), new T.MeshBasicMaterial({ color: 0xff331a }));
  lamp.position.set(-0.2, 1.77, 0.34);
  body.add(head, coat, cam, lamp);
  for (const sign of [-1, 1]) {
    const leg = new T.Mesh(new T.CylinderGeometry(0.099, 0.06, 0.78, 7), black);
    leg.position.set(0.114 * sign, 0.39, 0.04 * sign);
    leg.rotation.z = 0.09 * sign;
    const arm = new T.Mesh(
      new T.TubeGeometry(
        new T.CatmullRomCurve3([
          new T.Vector3(sign * 0.16, 1.46, 0),
          new T.Vector3(sign * 0.26, 1.24, 0.19),
          new T.Vector3(-0.15 + sign * 0.09, 1.68, 0.21),
        ]),
        12,
        0.057,
        6,
      ),
      black,
    );
    body.add(arm, leg);
  }
  return body;
}

export function makeStage(lv, tex) {
  const root = new T.Group();
  lv.root.add(root);
  const figure = operator();
  const tile = new T.Mesh(
    new T.BoxGeometry(0.77, 0.033, 0.58),
    new T.MeshLambertMaterial({ map: tex.ceiling, color: 0xbfb8a6 }),
  );
  const page = new T.Mesh(
    new T.PlaneGeometry(0.21, 0.29, 2, 4),
    new T.MeshLambertMaterial({ side: T.DoubleSide, map: tex.paper, color: 0xe4ddc2 }),
  );
  const attr = page.geometry.attributes.position;
  for (let i = 0; i < attr.count; i++) attr.setZ(i, 0.017 * Math.sin(i * 1.9));
  const steam = new T.Group();
  for (let i = 0; i < 10; i++)
    steam.add(
      new T.Sprite(new T.SpriteMaterial({ map: tex.glow, color: 0xdedbd6, transparent: true, depthWrite: false })),
    );
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.35, 0.9).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      map: tex.glow,
      color: 0x050301,
      opacity: 0.53,
      transparent: true,
      depthWrite: false,
    }),
  );
  root.add(figure, tile, page, steam, shadow);
  function reset() {
    for (const o of root.children) o.visible = false;
  }
  reset();
  return { figure, tile, page, steam, shadow, reset };
}
