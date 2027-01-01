import * as T from 'three';
import { Director } from './director/index.js';
import { guide } from '../game/guidance.js';
import { contactPose } from './creatures/contact.js';

export const fragments = [
  '녹음 일지   03:11\n\n핀 마이크 세 개를 나눠 줬다.\n4번은 314호 빈 의자에 뒀다.',
  '출석 확인   03:12\n\n4번에서 내 이름을 불렀다.\n대답도 내 목소리였다.',
  '수중 녹음   03:13\n\n네 채널에 다 물소리가 난다.\n4번은 의자에 두고 왔는데.',
  '전력 점검   03:14\n\n세 명 다 승강기에 탔다.\n우리가 떠나는 장면은 누가 찍었지.',
];
const cuts = [
  '녹음 끝에 의자 끄는 소리가 났다.',
  '녹음 끝에 출석을 부르는 소리가 남았다.',
  '물이 빠지자 의자 하나가 드러났다.',
  '마지막 장면에서 빈 의자가 카메라를 향해 돌아섰다.',
  '네 채널을 겹쳤다.\n빈 의자에 앉은 내가 승강기 문을 닫았다.',
];

export function placeTape(lv, tex) {
  // 첫 교차로를 지난 뒤 갈림길이나 막다른 곳의 바닥에 남은 원본.
  const options = [];
  for (let i = 0; i < lv.spawnDist.length; i++) {
    const n = lv.spawnDist[i];
    if (n < 3 || n > 16) continue;
    const x = i % lv.W,
      y = Math.floor(i / lv.W);
    const c = lv.center(x, y);
    if (lv.hitsCollider(c.x, c.z, 0.52) || lv.items.some((it) => Math.hypot(it.x - c.x, it.z - c.z) < 2.1)) continue;
    const count = [0, 1, 2, 3].filter((d) => lv.getEdge(x, y, d) !== 1).length;
    options.push({ ...c, weight: (count === 1 ? 0 : count === 2 ? 2 : 1) + (n < 4 || n > 10 ? 4 : 0) });
  }
  if (!options.length) return;
  const { x, z } = options.sort((a, b) => a.weight - b.weight)[Math.abs(lv.seed | 0) % Math.min(4, options.length)];
  const mesh = new T.Group();
  const shell = new T.MeshLambertMaterial({ color: 0x171512 });
  const label = new T.MeshLambertMaterial({ color: 0xe1daba, emissive: 0x34261c });
  mesh.add(new T.Mesh(new T.BoxGeometry(0.33, 0.188, 0.042), shell));
  const stripe = new T.Mesh(new T.BoxGeometry(0.26, 0.04, 0.004), label);
  stripe.position.set(0, 0.046, 0.022);
  mesh.add(stripe);
  for (const side of [-1, 1]) {
    const hub = new T.Mesh(new T.RingGeometry(0.012, 0.03, 24), label);
    hub.position.set(0.092 * side, -0.018, 0.022);
    mesh.add(hub);
  }
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map: tex.glow,
      color: 0xff6237,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  glow.scale.setScalar(0.82);
  mesh.add(glow);
  const y = lv.groundAt(x, z) + 0.31;
  mesh.userData = { home: { x, z }, glow };
  mesh.rotation.x = -0.46;
  mesh.position.set(x, y, z);
  lv.dyn.add(mesh);
  lv.homes.push({object: mesh, x, z});
  lv.items.push({ x, y, z, object: mesh, type: 'tape', taken: false, update(dt, time) { mesh.position.y = y + .05*Math.sin(time*2); } });
}

export function loadArchive() {
  try {
    const data = JSON.parse(localStorage.getItem('noclip.recovery'));
    return fragments.flatMap((_, i) => (data?.includes?.(i) ? [i] : []));
  } catch {
    return [];
  }
}

export class Recording extends Director {
  constructor(ctx) {
    super(ctx);
    this.scanAt = 0;
    this.hinted = false;
    this.resonance = 0;
    this.audio?.setTension(0, 0);
    placeTape(this.lv, this.tex);
  }
  readTape() {
    const i = this.game.levelIndex;
    this.audio.cue('rewind', this.player.pos.x, this.player.pos.z);
    if (!this.archive.includes(i)) {
      this.archive.push(i);
      try {
        localStorage.setItem('noclip.recovery', JSON.stringify(this.archive));
      } catch {}
    }
    return 'CH 0' + (i + 1) + '  /  원본 회수 ' + this.archive.length + '/4\n' + fragments[i];
  }
  ending(progress) {
    const count = this.archive.length;
    const replay = progress.clears[3] > 1 ? '\n재생할 때마다 승강기가 한 층 더 내려간다.' : '';
    return '복구한 채널 ' + count + '/4\n\n' + cuts[count] + replay;
  }
  guidance() {
    const { lv, player: p, game: g } = this;
    const leaving = lv.exit.unlocked;
    const goals = leaving ? [lv.exit] : lv.items.filter(it => !it.taken && it.type === lv.theme.goal.item);
    const name = lv.wrap ? '음악 쪽 출구' : leaving ? '비상구' : lv.theme.goal.name;
    // 이미 손에 닿는 목표를 두고 다른 칸으로 유도하지 않는다.
    const hint = guide(lv, p, goals.includes(g.target) ? [g.target] : goals, name, (goal, dir) => {
      if (lv.wrap) return '빛 속으로  ·  ' + dir;
      if (goal.y < .6 && Math.hypot(p.pos.x - goal.x, p.pos.z - goal.z) < .6) return name + '  ·  발밑을 보세요';
      return name + '  ·  ' + dir + (goal.y < .6 ? ' 아래' : '');
    });
    if (!hint || lv.wrap) return hint;
    const action = leaving ? '열기' : hint.goal.type === 'breaker' ? '올리기' : '줍기';
    const read = () => g.target === hint.goal ? name + '  ·  [E] ' + action : hint.read();
    return { goal: hint.goal, read, get at() { return g.target === hint.goal ? hint.goal : hint.at; } };
  }
  exitHint(prefix, seconds) {
    const hint = this.guidance();
    this.hud.message(hint ? () => prefix + ' · ' + hint.read() : prefix + ' · 비상구로', seconds);
  }
  // 현재 칸에서 가장 가까운 목표까지 꺾이는 첫 통로에서 대답이 들린다.
  scan() {
    const { lv, player: p, game: g } = this;
    if (this.time < this.scanAt) return;
    const hint = this.guidance();
    this.hud.message(hint?.read ?? '통로를 찾지 못했다', lv.wrap ? 2 : 2.4);
    this.scanAt = this.time + (lv.wrap ? 5 : 6);
    if (lv.wrap) return;
    this.audio.cue('rewind', p.pos.x, p.pos.z, 0.57);
    if (hint) this.audio.cue(lv.exit.unlocked ? 'slam' : ['tick', 'metal', '', 'hiss'][g.levelIndex], hint.at.x, hint.at.z);
    g.sim.noise = Math.max(g.sim.noise, 0.61);
    this.entity.hear(p.pos.x, p.pos.z, 11, lv);
    this.pickup();
  }
  update(dt) {
    super.update(dt);
    const { game: g, player: p, lv } = this;
    if (!this.hinted && !this.quiet && this.time > 32 && !this.entity.chasing && !this.current && !g.target && this.hud.messageT <= 0) {
      this.hinted = true;
      this.hud.message(lv.wrap ? '[V] 녹음된 음악의 방향 확인' : '[V] 목표 방향 확인 · 되감는 소리 주의', 4.5);
    }
    if (lv.wrap && this.settings.captions && this.time >= this.captionUntil) this.caption('물속 음악', lv.exit, 0, 1);
    if (g.levelIndex === 1 && p.flashOn && this.time > this.resonance) {
      for (const it of lv.items) {
        if (it.taken || it.type !== 'key') continue;
        const dx = it.x - p.pos.x,
          dz = it.z - p.pos.z,
          d = Math.hypot(dx, dz);
        if (
          d > 11 ||
          -Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz < 0.94 * d ||
          !lv.lineOfSight(p.pos.x, p.pos.z, it.x, it.z)
        )
          continue;
        this.resonance = this.time + 6;
        this.audio.cue('metal', it.x, it.z, 0.62);
        this.entity.hear(it.x, it.z, 9, lv);
        this.caption('열쇠가 울린다', it);
        if (it.glow) it.glow.material.opacity = 1;
        break;
      }
    }
    if (g.levelIndex === 3 && g.have === 2 && !this.reserve) {
      this.reserve = true;
      // 두 번째 회로부터 출구 쪽의 고장 난 등이 하나씩 복구된다.
      g.sim.restorePower(lv.layout.exitFace >> 2, 1, 1);
    }
  }
  caught(variant) {
    this.cancel();
    this.el.textContent = '';
    this.hud.message('', .01);
    const q = this.player.pos,
      e = this.entity;
    this.variant = variant ?? (this.game.deaths + Math.floor(Math.random() * 3)) % 3;
    this.forceAtContact = Math.min(1, 0.46 + 0.09 * e.speed + 0.17 * Math.max(0, 1 - e.dist));
    this.side =
      Math.sign(Math.cos(this.player.yaw) * (e.pos.x - q.x) - Math.sin(this.player.yaw) * (e.pos.z - q.z)) || 1;
    this.audio.cue({ hound: 'scrape', doll: 'metal', molt: 'hiss', backflow: 'gasp' }[e.cfg.kind], e.pos.x, e.pos.z, 0.72);
    this.frameHit = false;
  }
  drop(t) {
    const { settings: s, camera: cam, entity: e, variant: v } = this;
    contactPose(e, cam, t, v);
    const amount = s.comfort ? 0 : s.shake * s.impact;
    const fall = Math.min(1, Math.max(0, (t - [0.53, 0.64, 0.47][v]) / 0.52));
    const y = fall ** 2 * (s.comfort ? 0 : s.impact);
    const bounce = Math.max(0, t - [1.05, 1.16, 0.99][v]);
    cam.position.y +=
      ((e.cfg.kind === 'backflow' && e.swim ? -.47 : .14) - cam.position.y) * y + Math.abs(Math.sin(22 * bounce)) * 0.17 * Math.exp(-10 * bounce) * amount;
    cam.rotation.y = this.player.yaw;
    cam.rotation.x = this.player.pitch * (1 - y) + y * [0.22, -0.04, 0.51][v];
    cam.rotation.z +=
      this.side * amount * (Math.sin(t * 24) * 0.12 * this.forceAtContact + [1.48, -1.12, 1.05][v] * fall);
    if (fall >= 1 && !this.frameHit) {
      this.frameHit = true;
      this.vhs.setImpact(1);
      this.audio.cue('slam', cam.position.x, cam.position.z, 0.58);
    }
  }
}
