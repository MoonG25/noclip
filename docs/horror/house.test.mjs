import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { Player } from '../../src/player/player.js';
import { Blueprint, floorAt, D } from '../../src/house/map.js';
import { Escape } from '../../src/house/escape.js';
import { Resident } from '../../src/house/hunt.js';
import { WaxHunt } from '../../src/house/wax.js';
import { pilot, routes } from './house-path.mjs';

function fixture(seed) {
  const m = new Blueprint(seed), escape = new Escape(m);
  const camera = new PerspectiveCamera(72,16/9,.05,80), p = new Player(camera);
  m.lamps = [];
  const wax = new WaxHunt(m,null), enemy = new Resident(m);
  const noop = () => {};
  const game = {player:p, camera, hud:{message:noop,objective:noop,prompt:noop}, audio:{cue:noop,sfx:{denied:noop}}};
  const lv = {
    game, escape, wax, enemy, sound:{play:noop}, grid: m.grid,
    colliders: { resolve(q,r) { m.resolve(q,r); enemy.separate(q); wax.separate(q,r); } },
    beamBlocked:(x,y,z) => !m.ray(camera.position,{x,y,z}),
    isWaterAt:() => false, groundAt:() => floorAt(p.pos),
  };
  p.reset(m.spawn.x,m.spawn.z,-.89);
  p.pos.f=0;
  p.update(0,0,lv);
  return {m, escape, camera, p, wax, enemy, lv};
}

test('05 · 열쇠 순서, 샛문 역진입, 개방 프레임과 탈출 경계', () => {
  for (const seed of [7,1,5]) {
    const {m,escape,p,wax,enemy,lv} = fixture(seed);
    const use = name => escape.use(name,lv);
    for (const name of ['gate','side','secret','iron']) use(name);
    assert.deepEqual(escape.motion,{gate:0,side:0,secret:0});
    assert.ok(!escape.iron && !wax.awake && !escape.safe(m.exit));
    assert.ok(D(escape.hint()[1],m.brass)>2);
    use('brass');
    assert.ok(D(escape.hint()[1],m.doors.secret)>2);
    use('secret');
    assert.ok(wax.awake);
    assert.deepEqual(wax.figures.filter(f=>f.active).map(f=>f.id),['W01','W03','W07','W09','W10','W13']);
    assert.notEqual(enemy.state,'추적','a hinge alone does not identify the player');
    assert.ok(escape.motion.secret>0 && !m.doors.secret.open);
    for(let i=0;i<40;i++) escape.tick();
    assert.ok(m.doors.secret.open);
    use('side');
    use('iron');
    assert.ok(!escape.motion.side && !escape.iron);
    Object.assign(p.pos,m.iron.approach);
    use('side');
    use('iron');
    assert.ok(escape.iron && escape.motion.side);
    assert.ok(!escape.safe(m.exit));
    use('gate');
    assert.ok(!escape.safe(m.exit));
    for(let i=0;i<45;i++) escape.tick();
    assert.ok(!escape.safe(m.doors.gate.approach) && escape.safe(m.exit));
    const retry = fixture(seed);
    assert.deepEqual(retry.m.brass,m.brass);
    assert.deepEqual(retry.m.room,m.room);
    assert.ok(!retry.escape.iron && !retry.escape.brass && !retry.wax.awake);
    assert.ok(Object.values(retry.m.doors).every(d=>!d.open));
  }
});

for (const [name,route] of Object.entries(routes)) test('05 · live walk '+name, () => {
  const {m,escape,camera,p,wax,enemy,lv} = fixture(route.seed);
  const pilotInput = pilot(name,p,(code,down) => {
    if (down) {
      p.keys.add(code);
      if (code === 'KeyF') p.flashlight.toggle();
      if (code === 'KeyE') escape.use(escape.target(p,camera),lv);
    } else p.keys.delete(code);
  });
  let prev = -1, start = 0;
  const where = () => [pilotInput.index, [p.pos.x,p.pos.z,p.pos.f],enemy.pos, wax.figures.filter(a=>a.dist<4).map(a=>[a.role,a.pos,a.observed])];
  for(let i=0;i<6500;i++) {
    const event = pilotInput.step();
    if (prev!==pilotInput.index) {
      prev=pilotInput.index; start=i;
      if (process.env.DEBUG_ROUTE) console.log(i,where(),event);
    }
    if (event?.startsWith('aim-') === false) assert.ok(escape[event] || escape.motion[event],event+' '+JSON.stringify(where()));
    escape.tick();
    const step = p.update(1/60,i/60,lv);
    if (escape.safe(p.pos)) return;
    if (enemy.update(p.pos,p.crouch,step) || wax.update(p,camera,step)) assert.fail('caught '+i+' '+JSON.stringify(where()));
    if (i-start>430) assert.fail('stuck '+JSON.stringify(where()));
  }
  assert.fail('timeout '+JSON.stringify(where()));
});
