import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Camera-space, in millimetres. The near field uses baked shading so the two
// spotlights six centimetres behind the reflector don't blow the glove out.
function build(parts) {
  const geometries = [];
  const add = (geo, tint, shine = 0) => {
    const color = new THREE.Color(tint);
    const { normal, position } = geo.attributes;
    const colors = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      const x = normal.getX(i),
        y = normal.getY(i),
        z = normal.getZ(i);
      const rim = Math.pow(Math.max(0, -0.57 * x + 0.77 * y + 0.28 * z), 18) * shine;
      const wear = Math.sin(position.getZ(i) * 19 + position.getY(i) * 33);
      const diffuse = 0.2 + Math.max(0, -0.4 * x + 0.8 * y + 0.25 * z) * (0.78 + wear * 0.18);
      colors[i * 3] = color.r * diffuse + rim;
      colors[i * 3 + 1] = color.g * diffuse + rim;
      colors[i * 3 + 2] = color.b * diffuse + rim;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.deleteAttribute('normal');
    geo.deleteAttribute('uv');
    geometries.push(geo);
  };
  const shape = (points, radius, tint, shine) => {
    const c = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    add(new THREE.TubeGeometry(c, points.length * 3, radius, 9), tint, shine);
  };
  parts(add, shape);
  return new THREE.Mesh(mergeGeometries(geometries), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
}

export function createHand(camera) {
  const hand = new THREE.Group();
  camera.add(hand);
  hand.visible = false;
  hand.scale.setScalar(0.00053);
  const glove = 0x736555;
  const torch = build((add, tube) => {
    const turned = (profile, color, shine = 0.1) =>
      add(
        new THREE.LatheGeometry(
          profile.map(([z, r]) => new THREE.Vector2(r, z)),
          32,
        ).rotateX(-Math.PI / 2),
        color,
        shine,
      );
    turned(
      [
        [-99, 0],
        [-99, 20],
        [-96, 22],
        [70, 22],
        [75, 26],
        [104, 39],
        [109, 40],
        [138, 40],
        [140, 39],
        [140, 0],
      ],
      0x343635,
      0.21,
    );
    for (let i = 0; i < 4; i++) {
      const a = 105 + i * 6;
      turned(
        [
          [a, 39],
          [a + 1, 42],
          [a + 4, 42],
          [a + 5, 39],
        ],
        0x212424,
        0.055,
      );
    }
    turned(
      [
        [131, 40],
        [132, 41],
        [134, 41],
        [135, 40],
      ],
      0x8f8d71,
      0.45,
    );
    turned(
      [
        [58, 22],
        [59, 23],
        [67, 23],
        [68, 22],
      ],
      0xd4b979,
    );
    for (let i = 0; i < 25; i++) {
      const a = (i * 2 * Math.PI) / 25;
      add(new THREE.BoxGeometry(2.4, 2.2, 19).translate(0, 22, -46).rotateZ(a), 0x444547);
    }
    add(new THREE.BoxGeometry(17, 5, 23).translate(0, 23, -41), 0x171517);
    add(new THREE.BoxGeometry(11, 4, 15).translate(0, 26, -42), 0xb94020);
    for (let i = 0; i < 4; i++) {
      const z = i * 19 - 27;
      const arc = [
        [28, -8, z - 3],
        [16, -25, z],
        [-11, -28, z],
        [-26, -14, z],
        [-26, 8 - i * 2, z],
        [-20, 17 - i * 2, z],
      ];
      tube(arc, 10 - i * 0.5, glove, 0.015);
      add(new THREE.SphereGeometry(9.4 - i * 0.45, 12, 8).translate(...arc.at(-1)), 0x685844);
      tube(
        arc.map(([x, y, z]) => [x * 1.3, y * 1.3, z + 5]),
        0.8,
        0x352c21,
      );
    }
    add(new THREE.SphereGeometry(1, 18, 12).scale(23, 32, 52).translate(38, -4, 14), glove);
    tube(
      [
        [26, 13, -19],
        [44, 18, -3],
        [52, 12, 28],
        [56, 10, 49],
      ],
      2,
      0x382d21,
    );
    tube(
      [
        [41, -8, 21],
        [57, -16, 54],
        [102, -48, 109],
      ],
      37,
      0x393e36,
    );
    for (let i = 0; i < 5; i++) {
      add(
        new THREE.TorusGeometry(37, 2.6, 6, 22)
          .rotateY(0.55)
          .rotateX(0.48)
          .translate(56 + i * 3, -16 - i * 2, 53 + i * 4),
        0x4d4e41,
      );
    }
  });
  const thumb = build((add, tube) => {
    tube(
      [
        [38, 6, 29],
        [30, 24, 10],
        [15, 30, -6],
        [3, 34, -25],
      ],
      12,
      glove,
      0.019,
    );
    add(new THREE.SphereGeometry(12, 12, 9).translate(3, 34, -25), glove, 0.02);
    tube(
      [
        [40, 28, 13],
        [27, 36, 2],
        [17, 41, -5],
        [6, 45, -23],
      ],
      1,
      0x443928,
    );
  });
  hand.add(torch, thumb);
  let up = 0,
    reachT = 0,
    turn = 0,
    lift = 0,
    pitch = 0,
    yaw = 0,
    close = 1;
  const tint = new THREE.Color();
  return {
    hand,
    reset() {
      hand.visible = false;
      up = reachT = turn = lift = 0;
      close = 1;
    },
    reach() {
      reachT = 0.46;
    },
    update(p, dt, time, distance, walk, shake, movement) {
      if (!hand.visible) {
        yaw = p.yaw;
        pitch = p.pitch;
      }
      hand.visible = !p.frozen;
      if (!hand.visible) return;
      const k = 1 - Math.exp(-dt * 13);
      close += (THREE.MathUtils.smoothstep(distance, 0.23, 1.05) - close) * k;
      up += ((p.flashOn ? 1 : 0) - up) * k;
      turn = THREE.MathUtils.clamp(turn * (1 - k) - (p.yaw - yaw), -0.16, 0.16);
      lift = THREE.MathUtils.clamp(lift * (1 - k) - (p.pitch - pitch), -0.16, 0.16);
      yaw = p.yaw;
      pitch = p.pitch;
      reachT = Math.max(0, reachT - dt);
      const extend = Math.sin((reachT * Math.PI) / 0.46);
      const sway = movement * Math.min(1, walk / 3) * (p.sprinting ? 1.45 : 1);
      const tremor = shake * (1 - p.sanity + (1 - p.stamina) * 0.6);
      const breath = Math.sin(time * (p.exhausted ? 7 : 1.8)) * 0.003 * movement;
      const x = 0.218 - 0.064 * extend + 0.014 * sway * Math.sin(p.bob) - turn * 0.08 * shake;
      const y = -0.231 + 0.05 * up + 0.014 * extend + breath + 0.009 * sway * Math.cos(p.bob * 2);
      const z = -0.303 + 0.052 * (1 - close) - 0.074 * extend * close;
      hand.position.set(x * 0.53, y * 0.53, z * 0.53);
      hand.rotation.set(
        0.27 * up + 0.21 * (1 - close) + lift * shake + tremor * Math.sin(time * 29) * 0.013,
        0.29 + turn * shake + 0.035 * sway * Math.sin(p.bob),
        -0.17 + 0.08 * sway * Math.sin(p.bob) - 0.4 * extend + 0.26 * (1 - close),
      );
      thumb.rotation.x = -Math.sin(up * Math.PI) * 0.25;
      const light = 0.13 + p.lit * 0.76;
      tint.setRGB(light + 0.16 * up, light + 0.12 * up, light + 0.08 * up);
      torch.material.color.copy(tint);
      thumb.material.color.copy(tint);
    },
  };
}
