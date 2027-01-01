import { Backflow } from '../../entities/backflow.js';
import { MaterialLibrary } from '../../render/materials.js';
// 실행: node src/horror/creatures/verify.mjs (로컬 three@0.160.0)
// WebGL 없이 실제 Level과 엔티티를 구동한다. 픽셀·음향·카메라 연출은 브라우저에서 별도 검증한다.
import assert from 'node:assert/strict';
import * as T from 'three';
import { Hound } from '../../entities/hound.js';
import { Doll } from '../../entities/doll.js';
import { Molt } from '../../entities/smiler.js';
import { PEEL_SECONDS } from './smilerGrip.js';
import { Level } from '../../world/level.js';
import { LEVELS } from '../../data/levels/index.js';
import { RNG } from '../../core/rng.js';
import { contactPose } from './contact.js';

const rng = new RNG(314);
Math.random = () => rng.next();
const tex = new Proxy({}, { get: (o, k) => (o[k] ??= new T.Texture()) });
const camera = new T.PerspectiveCamera(72, 16 / 9, 0.05, 80);
const player = { pos: new T.Vector3(), crouch: 0, flashOn: true, flashlight: { intensity: 14 } };
const dt = 1 / 30;

function step(e, level, i, have = 0) {
  camera.position.set(player.pos.x, 1.55, player.pos.z);
  return e.update(dt, { level, player, time: i * dt, camera, glitch: 0, have });
}

function checkRig(e) {
  e.mesh.updateMatrixWorld(true);
  e.mesh.traverse((o) => assert(o.matrixWorld.elements.every(Number.isFinite)));
  const floor = new T.Box3().setFromObject(e.mesh, true).min.y;
  assert(floor > -0.01, e.cfg.kind + ' below ground by ' + -floor);
  return floor;
}

function patrol(e, theme) {
  let distance = 0,
    poses = 0,
    frames = 0,
    minY = Infinity;
  for (let seed = 1; seed <= 6; seed++) {
    const lv = new Level(theme, seed, new MaterialLibrary({get: k => tex[k]}));
    e.reset(lv, theme);
    e.grace = 0;
    const c = lv.center(...lv.spawnCell);
    player.pos.set(c.x, 0, c.z);
    for (let i = 0; i < 2700; i++) {
      const before = e.pos.clone();
      const ev = step(e, lv, i);
      const travel = before.distanceTo(e.pos);
      distance += travel;
      frames++;
      assert(travel < 0.225, 'teleport ' + travel);
      assert(!lv.hitsCollider(e.pos.x, e.pos.z, 0.244), 'overlap ' + JSON.stringify(e.pos));
      if (i % 20 === 0) {
        minY = Math.min(minY, checkRig(e));
        poses++;
      }
      if (ev.includes('caught')) break;
    }
    lv.dispose();
  }
  assert(distance > 10);
  console.log(theme.id, { distance, frames, poses, minY });
}

function checkFingers(e) {
  const tip = new T.Vector3(), mid = new T.Vector3();
  for (const {hand, pin, tug, vertex, side} of e.grips) {
    const skin = e.head.getObjectByName('smiler-face');
    assert.equal(skin.geometry.attributes.flapSide.getX(vertex),side);
    const cheek = skin.getVertexPosition(vertex,new T.Vector3()).multiply(skin.parent.scale).add(skin.parent.position);
    assert(pin.distanceTo(cheek)<1e-6);
    assert(hand.morphTargetInfluences[1] > .999);
    // 검지와 엄지의 마지막 단면 둘레(중복점 제외)를 직접 읽는다.
    mid.set(0,0,0);
    for (const ring of [24,49]) {
      for (let j=0; j<9; j++) mid.add(hand.getVertexPosition(ring*10+j,tip));
    }
    hand.localToWorld(mid.multiplyScalar(1/18));
    const target = e.head.localToWorld(cheek.add(tug));
    assert(mid.distanceTo(target)<.001, 'finger slip '+mid.distanceTo(target));
  }
}

function checkPeel(e, lv, theme) {
  const outer = e.head.getObjectByName('smiler-face').parent;
  const inner = e.head.getObjectByName('smiler-inner');
  const total = lv.goalTotal;
  const start = () => {
    e.reset(lv, theme);
    assert(!e.shedReady && !e.peel && outer.visible && !inner.visible);
    e.pos.set(5, 0, 5);
    e.active = true;
    camera.rotation.set(0, 0, 0);
  };
  start();
  lv.goalTotal = 4;
  step(e, lv, 0, 2);
  assert(!e.shedReady && !e.peel, 'changed at exactly half');
  lv.goalTotal = total;
  step(e, lv, 1, 1);
  assert(!e.shedReady && !inner.visible);
  lv.colliders.add(4.61, 5.7, 5.39, 6.05);
  step(e, lv, 2, 2);
  assert(!e.los && e.shedReady && !e.peel);
  lv.colliders.buckets = lv.colliders.buckets.map(() => []);
  camera.rotation.y = Math.PI;
  step(e, lv, 3, 2);
  assert(e.los && !e.peel && player.focused);
  const beforeTurn = camera.rotation.y;
  const sound = [];
  let grips = 0;
  for (let i = 0; i < Math.ceil(PEEL_SECONDS/dt)+26; ++i) {
    const before = e.peel;
    const ev = step(e, lv, 4+i, i < 30 ? 2 : 3);
    sound.push(...ev.filter(k=>['peel','rip','snap'].includes(k)));
    assert(e.peel >= before && !ev.includes('caught'));
    if (i === 6) assert(Math.abs(camera.rotation.y - beforeTurn) > .04 && Math.abs(camera.rotation.y) > 1);
    if (e.peel > .25) {
      camera.updateMatrixWorld();
      const projected = e.head.getWorldPosition(new T.Vector3()).project(camera);
      assert(Math.abs(projected.x) < .01 && Math.abs(projected.y) < .16);
    }
    checkRig(e);
    if (e.peel > .37 && e.peel < .72) {
      assert(outer.visible && inner.visible);
      checkFingers(e);
      grips++;
    }
  }
  assert(grips >= 20);
  assert.deepEqual(sound,['peel','rip','snap']);
  assert(e.peel === 1 && inner.visible && !outer.visible);
  assert(!player.focused && e.chasing && e.reaction > 0 && camera.zoom === 1);
  assert.equal(e.passable(lv), null);
  assert(e.grips.every(g=>!g.fringe.visible && g.hand.morphTargetInfluences.every(v=>v===0)));
  for (let variant = 0; variant < 3; ++variant) {
    start();
    camera.rotation.y = Math.PI;
    step(e, lv, 0, 2);
    assert(e.shedReady && !e.peel);
    contactPose(e, camera, .33, variant);
    assert(outer.visible && inner.visible);
    checkRig(e);
    checkFingers(e);
    contactPose(e, camera, .6, variant);
    assert(!outer.visible && inner.visible && e.peel === 1);
    checkRig(e);
  }
  start();
  console.log('molt half threshold, rear focus, pursuit, ordered audio, sub-mm grip, 3 rear grabs and reset passed',grips);
}

function challenge(e, theme) {
  // 실제 레벨과 같은 격자에 작은 실험실을 마련한다.
  const lv = new Level(theme, 13, new MaterialLibrary({get: k => tex[k]}));
  lv.colliders.buckets = lv.colliders.buckets.map(() => []);
  lv.grid.edges.fill(0, 0, -1);
  lv.lamps.forEach((f) => {
    f.state = 0;
    f.b = 0;
  });
  e.reset(lv, theme);
  e.pos.set(5, 0, 4.6);
  player.pos.set(5, 0, 7.5);
  e.grace = 0;
  assert(!step(e, lv, 0).includes('awake'));
  assert(!e.active);
  e.active = true;
  camera.rotation.set(0, 0, 0);
  lv.colliders.add(4.65, 5.6, 5.35, 5.95);
  e._sense(player, lv);
  assert.equal(e.los, false);
  lv.colliders.buckets = lv.colliders.buckets.map(() => []);
  if (e instanceof Hound) {
    assert(!e.hear(5, 7.5, 0.5, lv));
    assert(e.hear(5, 7.5, 3, lv));
    assert(!e.chasing && e.listenT > 0);
    const before = e.pos.clone();
    for (let k=0; k<37; k++) {
      const signals=step(e,lv,k);
      assert(!signals.includes('caught') && e.pos.equals(before));
      if (k===2) assert(e.ear>.8 && e.rise<.01, 'head must turn before the shoulders');
      if (k===15) assert(e.rise>.65 && e.doubleTake===0);
      if (k===31) assert(e.doubleTake>.9 && e.jaw.rotation.x>.13);
      checkRig(e);
    }
    assert(e.arms[0].digits.rotation.x>.18 && e.arms[1].digits.rotation.x===0);
    e.reset(lv,theme);
    assert(e.ear===0 && e.rise===0 && e.doubleTake===0 && e.listenT===0);
    e.pos.copy(before);
    e.active=true;
    assert(e.hear(5, 7.5, 20, lv));
    assert(e.chasing);
  } else if (e instanceof Doll) {
    const posture = () => {
      e.mesh.updateMatrixWorld(true);
      return [e.body, e.head, ...e.arms, ...e.forearms, ...e.legs, ...e.shins, ...e.plaits, ...e.eyes, ...e.wrists, e.latch].flatMap(joint => joint.matrixWorld.toArray());
    };
    assert(!step(e, lv, 0).includes('caught'));
    for (const eye of [...e.glints,...e.eyes]) assert(e.head.getObjectById(eye.id) === eye);
    const held = posture();
    assert.equal(e.detent, 0);
    for (let i = 1; i < 60; i++) {
      player.pos.x = 5 + 0.16 * Math.sin(i / 15);
      assert(!step(e, lv, i).includes('caught'));
      assert(e.observed);
      assert.deepEqual(posture(), held, 'doll moved while observed');
    }
    assert.equal(e.pos.z, 4.6);
    player.pos.x = 5;
    camera.rotation.y = Math.PI;
    step(e, lv, 60);
    assert(!e.observed);
    camera.rotation.y = 0;
    step(e, lv, 61);
    assert(e.observed && e.detent !== 0);
    assert.notDeepEqual(posture(), held);
    assert(Math.abs(e.eyes[1].rotation.x) > .2, 'exposed eye should change angle');
    const hand=e.head.worldToLocal(e.wrists[0].getWorldPosition(new T.Vector3()));
    assert(hand.distanceTo(new T.Vector3(-.084,-.075,.273)) < .001,'hand misses the damaged eye');
    for(let pose=1; pose<=3; pose++) {
      if(pose>1) {
        camera.rotation.y=Math.PI;
        step(e,lv,pose*50);
        camera.rotation.y=0;
        step(e,lv,pose*50+1);
      }
      assert.equal(e.detent,pose);
      const still=posture();
      if(pose===2){
        const face=e.head.getWorldDirection(new T.Vector3());
        const spine=e.body.getWorldDirection(new T.Vector3());
        assert(face.dot(spine)<-.72, 'back of dress must face player');
      }
      for(let j=0;j<15;j++) {
        step(e,lv,pose*50+j+2);
        assert.deepEqual(posture(),still);
      }
      checkRig(e);
    }
    camera.rotation.y = Math.PI;
    lv.colliders.add(4.4, 5.7, 5.6, 6.1, true);
  } else {
    checkPeel(e, lv, theme);
    e.pos.set(5, 0, 6.75);
    player.pos.z = 7.95;
    assert(step(e, lv, 0).includes('chase'));
    player.pos.z = 8.4;
    const light = lv.lamps[2 * lv.W + 1];
    light.state = 1;
    light.b = 1;
    assert(step(e, lv, 1).includes('near'));
    for (let i = 0; i < 80; i++) {
      assert(!step(e, lv, i).includes('caught'));
      assert(e.pos.z < 8);
    }
    light.b = 0;
  }
  let caught = false;
  for (let i = 0; i < 250; i++) {
    const ev = step(e, lv, i);
    assert(!lv.hitsCollider(e.pos.x, e.pos.z, 0.244));
    if (ev.includes('caught')) {
      caught = true;
      break;
    }
  }
  assert(caught, e.cfg.kind + ' unable to reach ' + JSON.stringify(e.pos));
  const variants = new Set();
  for (let v = 0; v < 3; v++) {
    for (let k = 0; k < 44; k++) {
      e.jumpscarePose(camera);
      contactPose(e, camera, k * dt, v);
      checkRig(e);
      if (e instanceof Doll && k === 20) {
        assert(e.glints.every(g => !g.visible));
        assert.equal(e.faceMat.map, e.tex.dollScream);
      }
      if (e instanceof Hound) assert(e.jaw.rotation.x > 0 && e.jaw.rotation.x < 0.3);
      if (k === 12) variants.add(e.head.matrixWorld.elements.join(','));
    }
  }
  assert.equal(variants.size, 3);
  if (e instanceof Molt) {
    const face = e.head.getObjectByName('smiler-face');
    const [smile, jaw] = face.geometry.morphAttributes.position;
    const vertices = face.geometry.attributes.position;
    let cornerRise = 0, jawDrop = 0;
    for (let i = 0; i < vertices.count; i++) {
      // 입 근육의 변화가 눈꺼풀까지 번지면 표정이 함께 웃게 된다.
      if (vertices.getY(i) > -90) {
        assert(Math.abs(smile.getY(i)) < 0.15);
        assert(Math.abs(jaw.getY(i)) < 0.15);
      }
      cornerRise = Math.max(cornerRise, smile.getY(i));
      jawDrop = Math.max(jawDrop, -jaw.getY(i));
    }
    assert(cornerRise > 10 && jawDrop > 10);
    assert(jawDrop * face.parent.scale.y < 0.015);
    const [x, y] = lv.cellAt(e.pos.x, e.pos.z);
    Object.assign(lv.lamps[y * lv.W + x], { state: 1, b: 1 });
    const ev = step(e, lv, 0);
    assert(ev.includes('flee') && !ev.includes('caught'));
  }
  console.log('rules and three contact variants passed', e.cfg.kind);
  lv.dispose();
}

for (const [index, Creature] of [
  [0, Hound],
  [1, Doll],
  [3, Molt],
]) {
  const e = new Creature(new MaterialLibrary({get: k => tex[k]}));
  patrol(e, LEVELS[index]);
  challenge(e, LEVELS[index]);
}

// 물 밖으로 먼저 나왔을 때의 추격 해제, 되돌아가기, 수조 경계와 포획.
function poolRules() {
  const materials = new MaterialLibrary({get: k => tex[k]});
  const lv = new Level(LEVELS[2],1996,materials);
  const e = new Backflow(materials);
  const { grid, layout } = lv;
  const place = i => player.pos.set(grid.centerX(i),0,grid.centerZ(i));
  player.vel = new T.Vector2();
  player.yaw = 0;
  e.reset(lv);
  place(layout.spawn);
  step(e,lv,0);
  assert(e.active && !e.chasing && !e.proximity());
  const early = layout.water.findIndex((v,i) => v && e.remaining[i] > e.initial*.6);
  assert(early >= 0);
  place(early);
  assert(step(e,lv,1).includes('surface'));
  assert(e.chasing && e.phase === 0);
  for(let i=0; i<40; i++) {
    assert(!step(e,lv,i+2).includes('caught'));
    assert(lv.isWaterAt(e.pos.x,e.pos.z));
  }
  place(layout.spawn);
  for(let i=0; i<42; i++) assert(!step(e,lv,i+42).includes('caught'));
  assert(e.active && !e.chasing && e.swim);
  const late = layout.exitFace >> 2;
  place(late);
  step(e,lv,90);
  assert(e.active && e.phase === 2);
  place(layout.spawn);
  step(e,lv,91);
  assert(e.phase === 2);
  e.reset(lv);
  assert(e.active && !e.chasing && !e.disturbed && !e.progress && !e.landed);
  // 경계 건너편이 바로 앞인 경우에도 벽의 반대편에서 잡지 않는다.
  const edge = Array.from(layout.water.keys()).find(i => grid.col(i)===0 && grid.edge(i,1)===0);
  const opposite = grid.neighbor(edge,1);
  assert(edge >= 0);
  layout.water[edge] = layout.water[opposite] = 1;
  e.wasWet = e.disturbed = e.active = true;
  e.phase=2; e.progress=1; e.wakeT=2;
  place(edge);
  player.pos.x=.32;
  e.pos.set(grid.width-.32,0,player.pos.z);
  e.swim=!!layout.water[opposite];
  grid.setEdge(edge,1,1);
  assert(!step(e,lv,92).includes('caught'));
  grid.setEdge(edge,1,0);
  assert(step(e,lv,93).includes('caught'));
  assert(e.mesh.position.distanceTo(player.pos)<.84);
  lv.dispose();
  console.log('backflow water, dry escape, progression, wrap seam, obstruction and reset passed');
}
poolRules();
