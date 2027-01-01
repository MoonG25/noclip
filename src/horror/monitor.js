import * as T from 'three';
import { visible } from './creatures/navigation.js';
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

  // ?test 전용. 플레이어 화면 판정과 개체의 추격 상태는 따로 표시한다.
  const screen = new T.Vector3();
  let clue, previous, seenAt, lastFrame, trace = [];
  function inspect(e) {
    const t = g.levelT;
    const note = text => {
      trace.unshift(t.toFixed(1) + ' ' + text);
      trace.length = Math.min(trace.length, 5);
    };
    if (e.state !== previous) {
      previous = e.state;
      note(previous);
    }
    if (e.cfg.kind === 'doll' && e.los && e.dist < e.cfg.sight) clue = { at: t, type: '목격' };
    if (e.events.includes('relay')) clue = { at: t, type: '계전기' };
    if (e.events.includes('step') && e.dist < 12 && lastFrame !== t) note('발');
    lastFrame = t;
    const body = e.mesh.position;
    screen.set(body.x, e.cfg.kind === 'doll' ? 1 : .65, body.z).project(n.camera);
    const gap = Math.hypot(body.x-p.pos.x, body.z-p.pos.z);
    if (e.active && gap < (e.cfg.kind === 'doll' ? 19 : 22) && screen.z > 0 && screen.z < 1 &&
        Math.abs(screen.x) < .88 && Math.abs(screen.y) < .86 && visible(g.level,p.pos,body,gap)) {
      if (seenAt == null) seenAt = t;
      if (t - seenAt >= .25) {
        note('화면 진입');
        seenAt = Infinity;
      }
    } else seenAt = null;
  }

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
    heard(source) {
      clue = { at: g.levelT, type: source };
    },
    reset() {
      clue = previous = lastFrame = seenAt = null;
      trace = [];
      boxes?.dispose();
      boxes = null;
    },
    before() {
      info.reset();
      if (document.body.classList.contains('photo')) p.hand.visible = false;
    },
    after() {
      const actor = g.entity; // 테스트 API의 entity 접근은 타이틀 준비를 즉시 완료한다.
      if (actor?.patrol && !el.hidden && g.mode === 'playing') inspect(actor);
      frames++;
      const now = performance.now();
      if (now - last < 600) return;
      fps = Math.round((frames * 10000) / (now - last)) / 10;
      frames = 0;
      last = now;
      if (!el.hidden && actor) {
        const e = actor,
          d = n.recording;
        el.textContent = [
          g.level.seed + '  /  ' + JSON.stringify(n.stats()),
          e.cfg.kind + '  ' + (e.active ? e.state : 'off') + '  ' + e.dist.toFixed(1) + 'm  LOS ' + e.los,
          'sight ' + (e.cfg.lightSight || e.cfg.sight || 0) + 'm   hearing ×' + (e.cfg.hearing || 0),
          ...(e.patrol ? [
            '단서 ' + (clue ? clue.type + ' ' + (g.levelT-clue.at).toFixed(1) + '초 전' : '없음'),
            e.patrol.reason + ' / 후보 ' + (e.patrol.options?.join(' ') || '-') + ' / 회복 ' + e.patrol.rest.toFixed(1),
            e.patrol.rejected || '',
            '경로 ' + e.path.map(c => g.level.grid.index(...c)).join(' → '),
            trace.join(' · '),
          ] : []),
          d.band + '  ' + Math.round(d.tension) + '  ' + (d.current?.spec.id || '-'),
        ].join('\n');
      }
    },
  };
}
