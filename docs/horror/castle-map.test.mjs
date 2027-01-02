import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Blueprint, pt, along, D, floorAt, brassSites, chambers } from '../../src/house/map.js';

function walk(map, from, path) {
  assert.ok(path.length > 0, 'missing route');
  const p = pt(from.x,from.z,from.f);
  let distance = 0;
  for (const n of path) {
    const d = D(p,n);
    distance += Math.hypot(d,floorAt(p)-floorAt(n));
    const count = Math.ceil(d * 12);
    for (let k=count; k>0; k--) {
      p.x += (n.x-p.x)/k;
      p.z += (n.z-p.z)/k;
      map.resolve(p,.32);
    }
    assert.ok(D(p,n) < .03 && Math.abs(floorAt(p)-floorAt(n)) < .04,
      'obstruction ' + JSON.stringify({ p, target:pt(n.x,n.z,n.f) }));
  }
  return distance;
}
function trip(map, from, to) {
  return walk(map, from, map.nav.path(from,to));
}

test('05 · 128 seeded keys, chambers and two physical routes to the bridge', () => {
  const keys = new Set(), rooms = new Set();
  for (let seed=0; seed<128; seed++) {
    const m = new Blueprint(seed);
    const { brass, iron, doors, spawn, exit, nav } = m;
    const { secret, side, gate } = doors;
    keys.add(brass.area);
    rooms.add(secret.area);
    assert.ok(brass.f !== secret.f || brass.area !== secret.area);
    assert.ok(trip(m, spawn, brass.approach)>18);
    assert.ok(trip(m, brass.approach, secret.approach)>22);
    assert.ok(!m.inside(brass.approach));
    assert.ok(m.inside(iron.approach));
    assert.ok(m.inside(side.approach));
    for (const item of [brass,iron]) {
      assert.ok(D(item.approach,item)<1.95);
      assert.ok(m.ray(along(item.approach,1.62),item));
    }
    assert.ok(nav.path(spawn,brass.hint).length && nav.path(spawn,secret.hint).length);
    for (const b of Object.values(doors)) {
      assert.ok(!b.open && m.grids[b.f].hits(b.x,b.z,.32));
      assert.ok(!m.ray(along(b.approach,1.4),along(b,1.4),true));
    }
    const sideOutside = pt(side.x,25.1,side.f);
    assert.ok(!m.inside(sideOutside));
    assert.equal(nav.path(sideOutside,side.approach).length,0);
    assert.equal(nav.path(spawn,iron.approach).length,0);
    assert.equal(nav.path(spawn,exit).length,0);
    m.unlock('secret');
    assert.equal(nav.path(secret.approach,exit).length,0);
    assert.ok(m.ray(along(secret.approach,1.4),along(iron.approach,1.4)));
    trip(m,secret.approach,iron.approach);
    trip(m,iron.approach,secret.approach);
    trip(m,iron.approach,side.approach);
    assert.ok(!m.clear(side.approach,sideOutside));
    m.unlock('side');
    assert.ok(m.clear(side.approach,sideOutside));
    trip(m,side.approach,sideOutside);
    // Exercise different wings, including different stairwells when the
    // chamber is upstairs. Check each segment with a moving player capsule.
    for (const wing of ['west','east']) {
      const west = wing === 'west';
      let p = west ? secret.approach : sideOutside;
      const waypoints = west ? [pt(14,14),pt(14,26)] : [pt(30,27),pt(29,34)];
      if (secret.f) waypoints.unshift(m.nav.ends[west ? 2 : 1].at(-1));
      for (const q of [...waypoints, gate.approach]) {
        trip(m,p,q);
        p = q;
      }
    }
    assert.equal(nav.path(gate.approach,exit).length,0);
    m.unlock('gate');
    trip(m,gate.approach,exit);
    const reset = new Blueprint(seed);
    assert.deepEqual(reset.brass,brass);
    assert.deepEqual(reset.iron,iron);
    assert.deepEqual(reset.doors.secret.approach,secret.approach);
    assert.equal(reset.nav.path(spawn,iron.approach).length,0);
    assert.equal(reset.nav.path(spawn,exit).length,0);
  }
  assert.equal(keys.size,brassSites.length);
  assert.equal(rooms.size,chambers.length);
});

test('05 · clear view over the rain court and occlusion through storeys', () => {
  const m = new Blueprint(1);
  assert.ok(m.ray(along(m.spawn,1.5),along(m.home,1.5),true));
  assert.ok(!m.ray(along(m.spawn,1.5),along(m.home,1.5)));
  assert.ok(!m.ray(along(pt(14,22),.8),along(pt(30,22),.8),true));
  for (const f of [-1,0]) assert.ok(!m.ray(along(pt(24,8,f),1.5),along(pt(24,8,f+1),1.5),true));
});

test('05 · straight flights and spiral traverse in both directions before and after opening doors', () => {
  const m = new Blueprint(0);
  for (const door of [null, 'secret', 'side', 'gate']) {
    if (door) m.unlock(door);
    for (const row of m.nav.ends) {
      const a = row[0], b = row.at(-1);
      trip(m,a,b);
      trip(m,b,a);
    }
  }
});

test('05 · replanning just beyond a landing does not reverse a climb', () => {
  const m = new Blueprint(0);
  for (const row of m.nav.ends) {
    for (const [end, next] of [[row[0],row[1]],[row.at(-1),row.at(-2)]]) {
      const p = pt(end.x, end.z + Math.sign(next.z-end.z)*.59, end.f);
      // (14,14) lies inside the culvert wall and outside the narrower belfry.
      const target = end.f === -1 ? pt(23,5,-1) : end.f === -2 ? pt(22,11.5,-2) :
        end.f === -6 ? pt(22,14,-6) : pt(14,14,end.f);
      const path = m.nav.path(p,target);
      assert.ok(path.length && path[0].f === p.f);
    }
  }
});
