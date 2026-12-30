import * as THREE from 'three';
import { RNG } from '../../core/rng.js';
import { rigidParts } from './sculpt.js';

// 기존 채색 위에 유약과 유리 구슬을 마감한다. 두 표정은 같은 소성 자국을 공유한다.
const glazed = new WeakSet();
function firePorcelain(tex) {
  const face = tex.dollFace?.image;
  const hold = tex.dollScream?.image;
  if (!face?.getContext || !hold?.getContext || glazed.has(face)) return;
  glazed.add(face);
  const ctx = face.getContext('2d');
  const r = new RNG(11960314);
  function stroke(points, color, w) {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.lineWidth = w;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  // 헤어라인과 눈 아래의 금은 가장자리가 한쪽만 빛을 받는다.
  function vein(x, y, a, n, width) {
    const points = [[x, y]];
    for (let i = 0; i < n; i++) {
      a += r.range(-.79, .79);
      const len = r.range(5, 12);
      x += Math.cos(a) * len;
      y += Math.sin(a) * len;
      points.push([x, y]);
      if (width > 1 && i === Math.floor(n / 2)) vein(x, y, a + 1.15, 4, .62);
    }
    stroke(points.map(([u, v]) => [u + 1.2, v + .8]), '#fff8d6bf', .85);
    stroke(points, '#482816a0', width);
  }
  ctx.save();
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = r.chance(.5) ? '#4b230f20' : '#fff9e345';
    ctx.fillRect(r.range(110, 410), r.range(155, 413), r.range(.5, 1.8), r.range(.4, 1.5));
  }
  for (const args of [
    [191, 316, 2.64, 6, 1.55], [184, 377, .89, 8, 1.3], [327, 282, 1.83, 8, 1.65],
    [205, 180, .4, 6, 1.2], [356, 198, 1.4, 4, 1.5], [280, 156, 2.1, 7, .95],
    [336, 302, .78, 6, .75], [178, 350, 2.49, 9, 1.2], [217, 416, -1.11, 6, 1.35],
  ]) vein(...args);
  stroke([[232, 350], [244, 351], [256, 351], [268, 350], [280, 349]], '#3a151a', 2.5);
  stroke([[250, 355], [260, 355]], '#ffe6c797', 1.7);
  ctx.restore();

  const caught = hold.getContext('2d');
  caught.drawImage(face, 0, 0);
  for (const side of [-1, 1]) {
    glassEye(ctx, side, false);
    glassEye(caught, side, true);
  }
  tex.dollFace.needsUpdate = tex.dollScream.needsUpdate = true;
}

function glassEye(c, side, close) {
  c.save();
  c.translate(256 + side * 64, 258);
  const circle = (x, y, radius, color) => {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, radius, 0, 2 * Math.PI);
    c.fill();
  };
  c.beginPath();
  c.ellipse(0, 0, 31.5, 26.8, 0, 0, 2 * Math.PI);
  c.clip();
  const pearl = c.createRadialGradient(0, 7, 11, 0, -2, 32);
  pearl.addColorStop(0, '#efe7d7');
  pearl.addColorStop(.62, '#d5cec2');
  pearl.addColorStop(1, '#443538');
  c.fillStyle = pearl;
  c.fillRect(-33, -30, 66, 60);
  // 멀리 볼 때 한쪽 눈만 바깥으로 4도쯤 벌어진다. 잡히면 동시에 렌즈 안쪽을 본다.
  c.translate(close ? -side * 3 : side > 0 ? 7 : -2, close ? 0 : side > 0 ? -2 : 2);
  const iris = c.createRadialGradient(0, 0, 7, 0, 0, 20.8);
  iris.addColorStop(0, '#131b1b');
  iris.addColorStop(.56, side > 0 ? '#4c6265' : '#60716d');
  iris.addColorStop(.89, '#192023');
  iris.addColorStop(1, '#0c0a0a');
  circle(0, 0, 21, iris);
  for (let i = 0; i < 48; i++) {
    c.rotate(Math.PI / 24);
    c.fillStyle = i % 3 === 2 ? '#14121792' : '#f3d39160';
    c.fillRect(.3, 10 + i % 4, .76, 5.6);
  }
  circle(0, 0, close ? 16.5 : 12.4, '#080707');
  if (!close) {
    const g = c.createLinearGradient(0, -19, 0, 5);
    g.addColorStop(0, '#effaff7f');
    g.addColorStop(1, '#9dcdcc00');
    circle(0, 0, 19, g);
    c.fillStyle = '#fffaed';
    c.fillRect(-10, -10, 7, 4);
    circle(8, 8, 1.9, '#accbdc');
  }
  c.restore();
}

// 손전등을 코앞에서 비춰도 유약 아래의 안료가 남도록 입사광에만 완만한 상한을 둔다.
function softLight(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
    vec3 pigment = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
    vec3 radiance = pigment / max(diffuseColor.rgb, vec3(.0004));
    float peak = max(max(radiance.r, radiance.g), radiance.b);
    vec3 shine = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
    outgoingLight = totalEmissiveRadiance + pigment / (1.0 + .83 * peak)
                    + shine / (1.0 + 9.0 * max(max(shine.r, shine.g), shine.b));
    #include <opaque_fragment>
  `);
}

function braid(parent, material, side, strand) {
  const knots = [];
  for (let i = 0; i <= 28; i++) {
    const t = i / 28;
    const phase = t * Math.PI * 6 + strand * Math.PI * 2 / 3;
    const radius = .022 * (1 - t * .55);
    knots.push(new THREE.Vector3(
      side * (.226 + .063 * t + radius * Math.sin(phase)),
      -.027 - .511 * t,
      -.027 + radius * Math.cos(phase * 2),
    ));
  }
  parent.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(knots), 44, .015, 5), material));
}

// 리본은 한쪽 끝이 매듭 속으로 다시 들어가도록 접는다.
function bowLoop(side) {
  const geo = new THREE.PlaneGeometry(1, 1, 14, 4);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + .5, v = p.getY(i);
    const spread = Math.sin(u * Math.PI);
    const x = side * (.008 + .081 * spread);
    const y = 1.358 + .012 * spread + v * (.022 + .054 * spread);
    const z = .206 + .014 * Math.sin(2 * u * Math.PI) - .016 * spread + .004 * Math.cos(v * 11);
    p.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

export function finishDoll(d, tex, porcelain, dress, hair, ribbon, cotton) {
  firePorcelain(tex);
  for (const material of [porcelain, dress, hair, ribbon, cotton, d.faceMat]) {
    material.onBeforeCompile = softLight;
  }
  d.faceMat.specular.setHex(0x39332f);
  d.faceMat.shininess = 53;
  d.faceMat.emissive.setHex(0x15120f);
  dress.color.setHex(0xe7dfd6);
  cotton.color.setHex(0xd9d0c1);
  porcelain.color.setHex(0xdccab2);
  const put = (parent, geo, mat, x, y, z) => {
    const piece = new THREE.Mesh(geo, mat);
    piece.position.set(x, y, z);
    parent.add(piece);
    return piece;
  };
  const ring = (radius, thickness) => new THREE.TorusGeometry(radius, thickness, 6, 32).rotateX(Math.PI / 2);
  const brass = new THREE.MeshPhongMaterial({color:0x917544, specular:0x968563, shininess:25});
  brass.onBeforeCompile = softLight;
  put(d.body, ring(.044, .0037), brass, 0, 1.445, 0);
  put(d.body, ring(.046, .0022), ribbon, 0, 1.434, 0);
  put(d.body, ring(.151, .009), ribbon, 0, 1.028, 0);
  put(d.body, ring(.154, .004), cotton, 0, 1.012, 0);
  ribbon.side = THREE.DoubleSide;
  put(d.body, new THREE.SphereGeometry(.022, 12, 8), ribbon, 0, 1.359, .212);
  put(d.body, new THREE.SphereGeometry(.011, 8, 6), brass, 0, 1.36, .228);
  for (let i = 0; i < 4; i++) {
    const y = 1.293 - i * .063;
    const z = .14 + i * .003;
    put(d.body, new THREE.SphereGeometry(.013, 10, 6), brass, 0, y, z);
    put(d.body, new THREE.SphereGeometry(.009, 10, 6), porcelain, 0, y, z + .007);
  }
  for (let i = 0; i < 18; i++) {
    const a = i * Math.PI / 9;
    const frill = put(d.body, new THREE.SphereGeometry(.036, 10, 6), cotton, .161 * Math.sin(a), 1.368, .161 * Math.cos(a));
    frill.scale.y = .33;
  }
  for (const s of [-1, 1]) {
    const i = s < 0 ? 0 : 1;
    d.body.add(new THREE.Mesh(bowLoop(s), ribbon));
    const glint = d.glints[i];
    glint.position.set(s < 0 ? -.095 : .089, s < 0 ? .003 : .01, .235);
    glint.scale.setScalar(.016);
    glint.material.opacity = .42;
    for (let strand = 0; strand < 3; strand++) braid(d.head, hair, s, strand);
    for (let j = 0; j < 4; j++) {
      const path = new THREE.CatmullRomCurve3([
        new THREE.Vector3(.06 * s, .216, .11),
        new THREE.Vector3((.112 + j * .009) * s, .141, .166),
        new THREE.Vector3((.146 + j * .006) * s, .046, .176 - .006 * j),
        new THREE.Vector3((.157 + j * .012) * s, -.046 - .024 * j, .166 - .012 * j),
      ]);
      d.head.add(new THREE.Mesh(new THREE.TubeGeometry(path, 10, .0036, 4), hair));
    }
    for (const flip of [-1, 1]) {
      put(d.head, new THREE.TorusGeometry(.024, .007, 5, 12), ribbon, s * .29 + flip * .021, -.51, .004)
        .scale.set(1.2, .64, 1);
    }
    put(d.arms[i], ring(.045, .008), cotton, 0, -.082, 0);
    put(d.arms[i], ring(.04, .004), ribbon, 0, -.094, 0);
    put(d.forearms[i], ring(.032, .003), brass, 0, -.259, 0);
    const thumb = put(d.forearms[i], new THREE.SphereGeometry(.011, 8, 6), porcelain, -.034 * s, -.345, .016);
    thumb.scale.y = 2.2;
    thumb.rotation.z = -.51 * s;
    rigidParts(d.arms[i]);
    rigidParts(d.forearms[i]);
  }
  rigidParts(d.head);
  rigidParts(d.body);
}

// 시야 밖에서 다음 칸까지 감긴 태엽. 이 함수는 관찰 상태로 들어오는 단 한 프레임에 호출한다.
export function catchRatchet(d, camera) {
  const first = d.detent === -1;
  d.detent = first ? 0 : (d.detent + 1 + Math.floor(Math.random() * 2)) % 4;
  d.syncMesh();
  const state = d.detent;
  const sign = state % 2 === 0 ? 1 : -1;
  const turn = [0, .27, -.54, .42][state];
  d.mesh.rotation.y = Math.atan2(camera.position.x - d.pos.x, camera.position.z - d.pos.z) + turn;
  d.body.rotation.set([.01, .08, -.025, .145][state], 0, sign * (first ? .008 : .054));
  d.body.position.x = 0;
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1;
    // 첫 정지에서는 정중하게 손을 내린다. 다시 볼 때는 손을 흔들거나 한 팔로 가리킨다.
    if (state === 1 && i === 1) {
      d.arms[i].rotation.set(-1.09, 0, .88 * s);
      d.forearms[i].rotation.set(-1.86, 0, .34 * s);
    } else if (state === 2 && i === 0) {
      d.arms[i].rotation.set(-1.44, -.22, -.34);
      d.forearms[i].rotation.set(-.095, 0, -.23);
    } else if (state === 3) {
      d.arms[i].rotation.set(-.83 + s * .12, -.17 * s, .27 * s);
      d.forearms[i].rotation.set(-1.15 + s * .22, .18 * s, -.13 * s);
    } else {
      d.arms[i].rotation.set(-.21, 0, .18 * s);
      d.forearms[i].rotation.set(-.46, 0, -.17 * s);
    }
    d.legs[i].rotation.x = state === 3 ? s * .19 : 0;
    d.shins[i].rotation.x = state === 3 && i === 0 ? .18 : 0;
  }
  d.plantFeet();
  d.tilt = [.42, -.73, .09, -.34][state];
  d.head.lookAt(camera.position);
  d.head.rotateZ(d.tilt);
}
