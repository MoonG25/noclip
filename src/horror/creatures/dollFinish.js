import * as THREE from 'three';
import { gaze, kilnMarks, setGlassEyes } from './porcelain.js';
import { RNG } from '../../core/rng.js';
import { rigidParts, softLight } from './sculpt.js';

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
  kilnMarks(ctx);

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
  c.translate(close ? -side * 2 : side > 0 ? 5 : -2, close ? 0 : side > 0 ? -2 : 2);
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
  circle(0, 0, close ? 18 : 13.3, '#080707');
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

function braid(parent, material, side, strand) {
  const knots = [];
  for (let i = 0; i <= 28; i++) {
    const t = i / 28;
    const phase = t * Math.PI * 6 + strand * Math.PI * 2 / 3;
    const radius = .022 * (1 - t * .55);
    knots.push(new THREE.Vector3(
      side * (.063 * t + radius * Math.sin(phase)),
      -.511 * t,
      radius * Math.cos(phase * 2),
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

// 목이 뒤로 돌아갔을 때만 드러나는 태엽 열쇠와 손으로 기운 등판.
function clockwork(d, put, brass, ribbon) {
  const socket = new THREE.MeshPhongMaterial({color:0x23130e, specular:0x362312});
  socket.onBeforeCompile=softLight;
  const latch=d.latch=new THREE.Group();
  d.body.add(latch);
  latch.position.set(0,1.206,-.143);
  put(d.body,new THREE.CylinderGeometry(.063,.063,.028,24).rotateX(Math.PI/2),socket,0,1.206,-.14);
  put(d.body,new THREE.TorusGeometry(.054,.006,6,24),brass,0,1.206,-.156);
  put(latch,new THREE.CylinderGeometry(.013,.016,.113,10).rotateX(Math.PI/2),brass,0,0,-.062);
  for(const s of [-1,1]){
    put(latch,new THREE.TorusGeometry(.038,.011,7,18),brass,s*.038,0,-.125);
    for(let j=0;j<6;j++) {
      const y=1.058+j*.05;
      put(d.body,new THREE.TorusGeometry(.009,.003,4,10),brass,s*.076,y,-.127+j*.003);
      if(j===5)continue;
      const path = new THREE.CatmullRomCurve3([
        new THREE.Vector3(.076*s,y,-.133+j*.003),new THREE.Vector3(0,y+.025,-.167+j*.002),
        new THREE.Vector3(-.076*s,y+.05,-.13+j*.003)]);
      put(d.body,new THREE.TubeGeometry(path,6,.004,4),ribbon,0,0,0);
    }
  }
  rigidParts(latch);
}

export function finishDoll(d, tex, porcelain, dress, hair, ribbon, cotton) {
  firePorcelain(tex);
  for (const material of [porcelain, dress, hair, ribbon, cotton, d.faceMat]) {
    material.onBeforeCompile = softLight;
  }
  d.faceMat.specular.setHex(0x39332f);
  d.faceMat.shininess = 67;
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
  clockwork(d,put,brass,ribbon);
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
    const lace = put(d.body,new THREE.TorusGeometry(.018,.0037,4,12),cotton,.188*Math.sin(a),1.349,.188*Math.cos(a));
    lace.rotation.y=a;
    lace.scale.y=.86;
    const bead = put(d.body,new THREE.SphereGeometry(.006,6,4),brass,.192*Math.sin(a),1.356,.192*Math.cos(a));
    bead.scale.y=1.15;
  }
  d.plaits=[];
  hair.color.setHex(0xc4aba1);
  for (const s of [-1, 1]) {
    const i = s < 0 ? 0 : 1;
    d.body.add(new THREE.Mesh(bowLoop(s), ribbon));
    const glint = d.glints[i];
    glint.position.set(s < 0 ? -.095 : .089, s < 0 ? .003 : .01, .235);
    glint.scale.setScalar(.016);
    glint.material.opacity = .42;
    const plait = new THREE.Group();
    plait.position.set(s*.221,-.027,-.027);
    d.head.add(plait);
    d.plaits.push(plait);
    for (let strand = 0; strand < 3; strand++) braid(plait, hair, s, strand);
    put(plait,ring(.026,.009),ribbon,s*.061,-.475,0);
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
      put(plait, new THREE.TorusGeometry(.024, .007, 5, 12), ribbon, s * .062 + flip * .021, -.481, .026)
        .scale.set(1.2, .64, 1);
    }
    put(d.arms[i], ring(.045, .008), cotton, 0, -.082, 0);
    put(d.arms[i], ring(.04, .004), ribbon, 0, -.094, 0);
    put(d.forearms[i], ring(.032, .003), brass, 0, -.259, 0);
    const thumb = put(d.wrists[i], new THREE.SphereGeometry(.011, 8, 6), porcelain, -.034 * s, -.064, .016);
    thumb.scale.y = 2.2;
    thumb.rotation.z = -.51 * s;
    rigidParts(plait);
    rigidParts(d.wrists[i]);
    rigidParts(d.arms[i]);
    rigidParts(d.forearms[i]);
  }
  setGlassEyes(d, hair);
  rigidParts(d.head);
  rigidParts(d.body);
}

// 머리 좌표계에서 눈 바로 앞에 손목 목표를 둔다.
// 위팔과 아래팔 길이는 그대로 두고 팔꿈치가 바깥쪽으로 꺾이도록 푼다.
function coverEye(d) {
  const upper = d.arms[0], lower = d.forearms[0], hand = d.wrists[0];
  const target = new THREE.Vector3(-.084,-.075,.273)
    .applyQuaternion(d.head.quaternion).add(d.head.position).sub(upper.position);
  const distance = Math.min(.589,target.length());
  const axis = target.normalize();
  const pole = new THREE.Vector3(-.78,-.62,.4);
  pole.addScaledVector(axis,-pole.dot(axis)).normalize();
  const along = (.31**2-.28**2+distance**2)/(2*distance);
  const elbow = axis.clone().multiplyScalar(along)
    .addScaledVector(pole,Math.sqrt(.31**2-along**2));
  const toHand = axis.multiplyScalar(distance).sub(elbow).normalize();
  const down = new THREE.Vector3(0,-1,0);
  upper.quaternion.setFromUnitVectors(down,elbow.normalize());
  const forearm = new THREE.Quaternion().setFromUnitVectors(down,toHand);
  lower.quaternion.copy(upper.quaternion).invert().multiply(forearm);
  hand.quaternion.copy(forearm).invert().multiply(d.head.quaternion);
  hand.rotateX(Math.PI-.035);
  hand.rotateZ(.045);
}

// 태엽이 다음 칸으로 넘어가는 순간에만 머리채와 안구를 움직인다.
export function windDoll(d, roll, sway, pose) {
  gaze(d,pose);
  d.latch.rotation.z = Math.floor(d.walk * 2) * Math.PI / 9 + .26 * pose;
  for (let i=0; i<2; i++) {
    const s=i?1:-1;
    d.plaits[i].rotation.set(-.23+s*sway*.19,.14*s,-roll*.79+s*.118+sway*.15);
  }
}

// 시야 밖에서 다음 칸까지 감긴 태엽. 이 함수는 관찰 상태로 들어오는 단 한 프레임에 호출한다.
export function catchRatchet(d, camera) {
  const first = d.detent === -1;
  d.detent = first ? 0 : d.detent % 3 + 1;
  d.syncMesh();
  const state = d.detent;
  const sign = state % 2 === 0 ? 1 : -1;
  const turn = [0, .12, 2.58, -.38][state];
  d.mesh.rotation.y = Math.atan2(camera.position.x - d.pos.x, camera.position.z - d.pos.z) + turn;
  d.body.rotation.set([.01, .025, -.07, .174][state], 0, sign * (first ? .008 : .054));
  d.body.position.x = 0;
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1;
    // 양손을 모은 뒤 한쪽 눈을 가리고, 등을 돌린 채 마주 보고, 한 손씩 내민다.
    d.wrists[i].rotation.set(-.22, s*.48, .16*s);
    if (state === 2) {
      d.arms[i].rotation.set(.18, .24*s, .27*s);
      d.forearms[i].rotation.set(.81, 0, -.49*s);
      d.wrists[i].rotation.set(-.8,-.44*s,-.71*s);
    } else if (state === 3) {
      d.arms[i].rotation.set(i ? -1.69 : -.28, -.14*s, .38*s);
      d.forearms[i].rotation.set(i ? -.32 : -2.36, .18*s, -.26*s);
      d.wrists[i].rotation.set(i ? -.47 : .94, s*.21, s*.32);
    } else {
      d.arms[i].rotation.set(-.25, 0, .14*s);
      d.forearms[i].rotation.set(-.62, 0, -.43*s);
      d.wrists[i].rotation.z=-.29*s;
    }
    d.legs[i].rotation.x = state === 3 ? s * .19 : 0;
    d.shins[i].rotation.x = state === 3 && i === 0 ? .18 : 0;
  }
  d.plantFeet();
  d.tilt = [.37, -.46, 1.13, -.19][state];
  d.head.lookAt(camera.position);
  d.head.rotateZ(d.tilt);
  windDoll(d,d.tilt,0,state);
  if (state === 1) coverEye(d);
}
