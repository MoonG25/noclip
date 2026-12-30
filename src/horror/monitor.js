import * as T from 'three';
import { events } from './director/events.js';

export function createMonitor(n) {
  const { game: g, renderer: r, player: p } = n;
  const info = r.info;
  info.autoReset = false;
  let boxes,
    last = performance.now(),
    frames = 0,
    fps = 0;
  const el = document.createElement('pre');
  el.id = 'debug';
  el.hidden = true;
  document.body.append(el);

  function spawn(distance = 5) {
    const e = n.entity,
      lv = g.level;
    const x = p.pos.x - Math.sin(p.yaw) * distance,
      z = p.pos.z - Math.cos(p.yaw) * distance;
    if (lv.hitsCollider(x, z, 0.29) || !lv.lineOfSight(x, z, p.pos.x, p.pos.z)) return false;
    e.reset(lv, lv.theme);
    e.pos.set(x, 0, z);
    if (lv.wrap) {
      e.swim = lv.isWaterAt(x,z);
      e.disturbed = true;
      e.ashore = e.swim ? 0 : 1;
      e.wakeT = 2;
    }
    e.yaw = p.yaw;
    e.mesh.rotation.y = e.yaw;
    e.syncMesh();
    e.active = e.mesh.visible = true;
    e.reaction = 0;
    return true;
  }
  function collisions() {
    if (!boxes || boxes.parent !== g.level.root) {
      const cs = Array.from(new Set(g.level.colliders.buckets.flat()));
      boxes = new T.InstancedMesh(
        new T.BoxGeometry(),
        new T.MeshBasicMaterial({ color: 0x15ff88, wireframe: true }),
        cs.length,
      );
      const mat = new T.Matrix4();
      cs.forEach((c, i) =>
        boxes.setMatrixAt(
          i,
          mat
            .makeScale(c.maxX - c.minX, 1, c.maxZ - c.minZ)
            .setPosition((c.minX + c.maxX) / 2, 0.5, (c.minZ + c.maxZ) / 2),
        ),
      );
      g.level.root.add(boxes);
    } else boxes.visible = !boxes.visible;
  }
  Object.assign(n, {
    spawn,
    collisions,
    events,
    force: (id) => n.recording.force(id),
    photo: (yes = true) => document.body.classList.toggle('photo', yes),
    stats: () => ({ fps, draws: info.render.calls, triangles: info.render.triangles, ...info.memory }),
    light: (state = 1) => {
      const [x, y] = g.level.cellAt(p.pos.x, p.pos.z);
      g.level.lamps[y * g.level.W + x].state = state;
    },
    view: (i = 0) => {
      const m = g.level.landmarks[i];
      if (!m) return false;
      p.pos.set(m.x, 0, m.z);
      p.vel.set(0, 0);
      p.groundY = g.level.groundAt(m.x, m.z);
      p.pitch = m.pitch || 0;
      p.yaw = Math.atan2(m.x - m.tx, m.z - m.tz);
      return m.name;
    },
  });
  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'F2') el.hidden = !el.hidden;
    if (e.code === 'F3') collisions();
    if (e.code === 'F4') n.photo(!document.body.classList.contains('photo'));
  });
  return {
    reset() {
      boxes?.dispose();
      boxes = null;
    },
    before() {
      info.reset();
      if (document.body.classList.contains('photo')) p.hand.visible = false;
    },
    after() {
      frames++;
      const now = performance.now();
      if (now - last < 600) return;
      fps = Math.round((frames * 10000) / (now - last)) / 10;
      frames = 0;
      last = now;
      if (!el.hidden) {
        const e = n.entity,
          d = n.recording;
        el.textContent = [
          g.level.seed + '  /  ' + JSON.stringify(n.stats()),
          e.cfg.kind + '  ' + (e.active ? e.state : 'off') + '  ' + e.dist.toFixed(1) + 'm  LOS ' + e.los,
          'sight ' + (e.cfg.lightSight || e.cfg.sight || 0) + 'm   hearing ×' + (e.cfg.hearing || 0),
          d.band + '  ' + Math.round(d.tension) + '  ' + (d.current?.spec.id || '-'),
        ].join('\n');
      }
    },
  };
}
