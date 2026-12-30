// LEVEL 3 · 허물 (THE MOLT)
import { startHunt, hunt } from '../horror/creatures/moltHunt.js';
import * as THREE from 'three';
import { EntityBase, CHASE, blobShadow } from './base.js';
import { segment, breastbone, rigidParts } from '../horror/creatures/sculpt.js';
import { buildGrip, resetGrip, pullFace, RIP_AT } from '../horror/creatures/smilerGrip.js';
import { buildHead } from '../horror/creatures/smilerHead.js';
import { contactCheck } from '../horror/creatures/navigation.js';

const _v = new THREE.Vector3();

export class Molt extends EntityBase {
  get awakeMessage() {
    return '허물  ·  불빛 끝에 누군가 서 있다';
  }

  // 길을 찾을 때 켜진 등 아래 칸은 지나지 않는다
  passable(level) {
    if (this.shedReady) return null;
    const W = level.W;
    return (i) => !level.isLit(i % W, (i / W) | 0);
  }

  _build(tex) {
    const g = new THREE.Group();
    // 손전등을 가까이 대도 시선이 얼굴에 머물도록 몸통의 반사광을 억제한다.
    const black = new THREE.MeshPhongMaterial({ color: 0x060607, specular: 0x030304, shininess: 24 });
    this.boneLight = { value: 0 };
    black.onBeforeCompile = shader => {
      shader.uniforms.boneLight = this.boneLight;
      shader.fragmentShader = 'uniform float boneLight;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        float brightest = max(max(outgoingLight.r, outgoingLight.g), outgoingLight.b);
        outgoingLight *= mix(1./(1.+95.*brightest), 1.52/(1.+6.*brightest), boneLight);
        #include <opaque_fragment>
      `);
    };
    const body = new THREE.Group();
    g.add(body);
    this.body = body;
    const mesh = (geo, x, y, z, parent = body) => {
      const m = new THREE.Mesh(geo, black);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    };
    const pivot = (x, y, z, parent = body) => {
      const p = new THREE.Group();
      p.position.set(x, y, z);
      parent.add(p);
      return p;
    };
    // 가늘고 긴 다리
    this.legs = [];
    this.knees = [];
    for (const s of [-1, 1]) {
      const hip = pivot(s * 0.1, 1.0, 0);
      mesh(segment([0.043, 0.04, 0.054, 0.082, 0.066], 0.51, -0.028), 0, 0, 0, hip);
      const knee = pivot(0, -0.51, 0, hip);
      mesh(segment([0.001, 0.026, 0.023, 0.05, 0.046, 0.044], 0.5, 0.052), 0, 0, 0, knee);
      this.knees.push(knee);
      this.legs.push(hip);
    }
    // 앞으로 굽은 몸통
    const torso = pivot(0, 1.0, 0);
    this.torso = torso;
    const chest = mesh(segment([0.15,0.154,0.133,0.127,0.143,0.176,0.207,0.213,0.07], 0.88, 0.078), 0, 0.82, 0, torso);
    chest.scale.z = 0.5;
    // 무릎까지 늘어진 팔
    this.arms = [];
    this.elbows = [];
    this.grips = [];
    const head = pivot(0, 0.996, 0.045, torso);
    for (const s of [-1, 1]) {
      const sh = pivot(s * 0.204, 0.687 + 0.026 * s, -0.016, torso);
      const shoulder = mesh(new THREE.SphereGeometry(0.078, 14, 10), s * 0.174, 0.682 + 0.022 * s, -0.018, torso);
      shoulder.scale.set(1.32, 0.97, 0.92);
      shoulder.rotation.z = -0.32 * s;
      const length = 0.6 + s * 0.044;
      mesh(segment([0.045,0.024,0.031,0.039,0.074,0.055], length, 0.042), 0, 0, 0, sh);
      const elbow = pivot(0, -length, 0, sh);
      mesh(segment([0.037,0.017,0.02,0.034,0.05,0.037], 0.57, 0.04), 0, 0, 0, elbow);
      this.grips.push(buildGrip(elbow,s,head));
      this.elbows.push(elbow);
      this.arms.push(sh);
    }
    mesh(segment([0.081, 0.062, 0.06, 0.074], 0.33, 0.009), 0, 1.03, 0.026, torso);
    breastbone(torso, black);
    rigidParts(torso);
    this.setJaw = buildHead(head,this.grips);
    this.head = head;
    g.add(blobShadow(tex, 1.14, 1.42));
    g.visible = false;
    return g;
  }

  reset(level, theme) {
    super.reset(level, theme);
    this.fleeing = false;
    this.lureT = 0;
    this.lurkT = 0;
    this.lurking = false;
    this.lurkSaid = false;
    this.blockT = 0;
    this.blinkT = 3;
    this.fadeK = 1;
    this.tilt = 0;
    this.lean = 0;
    this.torso.rotation.set(0, 0, 0);
    this.tiltT = 2;
    this.gape = 0;
    this.tension = 0;
    this.reach = 0;
    this.focus = null;
    this.charge = 0;
    this.tripped = false;
    this.shedReady = false;
    this.peel = 0;
    this.grips.forEach(resetGrip);
    this.head.position.y = .996;
    this.boneLight.value = 0;
    this.setJaw(0);
  }

  syncMesh() {
    this.mesh.position.copy(this.pos);
  }

  // 가장 가까운 어두운 칸 (불빛을 피해 달아날 곳, 불빛 밖에서 기다릴 곳)
  _darkNear(level, cx, cy, from = null) {
    const { dist } = level.bfs(cx, cy);
    // 밝은 구역 반대편의 고립된 어둠을 택하지 않는다.
    const walk = from && level.bfs(...from, -1, -1, this.passable(level)).dist;
    let best = -1;
    for (let i = 0; i < dist.length; i++) {
      if (dist[i] < 0 || walk?.[i] < 0 || level.isLit(i % level.W, (i / level.W) | 0)) continue;
      if (best < 0 || dist[i] < dist[best] || (walk && dist[i] === dist[best] && walk[i] < walk[best])) best = i;
    }
    return best < 0 ? null : [best % level.W, (best / level.W) | 0];
  }

  hear(...args) {
    return !this.shedReady && super.hear(...args);
  }

  update(dt, context) {
    const { level, player, time, camera, have = 0 } = context;
    const ev = [];
    if (!this.shedReady && level.goalTotal > 0 && have * 2 > level.goalTotal) startHunt(this);
    if (this._sleeping(dt, ev, player)) return ev;
    this._sense(player, level);
    if (this.shedReady) {
      hunt(this, dt, context, ev);
      return this._flush(ev);
    }
    const cfg = this.cfg;
    const [ex, ey] = level.cellAt(this.pos.x, this.pos.z);
    const [px, py] = level.cellAt(player.pos.x, player.pos.z);
    const playerLit = level.isLit(px, py);

    // 등이 들어왔다: 쉿 소리를 내며 가장 가까운 어둠으로
    if (level.isLit(ex, ey)) {
      if (!this.fleeing) {
        this.fleeing = true;
        ev.push('flee');
        const d = this._darkNear(level, ex, ey);
        this.path = d ? level.findPath(ex, ey, ...d) : [];
      }
    } else if (this.fleeing) {
      this.fleeing = false;
      this._goSearch([ex, ey], 6, 1.5);
    }

    // 감각: 손전등을 켜면 멀리서도 보인다. 불빛 아래 서 있어도 보인다. 어둠 속에서는 코앞이어야
    const flash = player.flashOn && player.flashlight.intensity > 3;
    let range = cfg.sight * (player.crouch > 0.5 ? 0.7 : 1);
    if (playerLit) range = Math.max(range, cfg.lightSight * 0.7);
    if (flash) range = cfg.lightSight;
    const sees = !this.fleeing && this.los && this.dist < range;
    if (sees) {
      this.lastSeen.copy(player.pos);
      this.lostT = 0;
      if (this.state !== CHASE) {
        this.state = CHASE;
        this.reaction = Math.max(this.reaction, 0.44);
        this.path = [];
        this.repath = 0;
        ev.push('chase');
      }
    }

    // 벽 너머의 손전등 불빛에 끌려온다
    this.lureT -= dt;
    if (flash && !sees && this.state !== CHASE && !this.fleeing && this.dist < cfg.lure && this.lureT <= 0) {
      this.lureT = 1.5;
      this._goInvestigate(player.pos.x, player.pos.z, level);
    }

    let target = null;
    let speed = cfg.wander;
    this.lurking = false;
    if (this.fleeing) {
      speed = cfg.chase * 1.25;
      this.pauseT = 0;
      // 등은 가까운 것부터 차례로 켜지므로, 가는 길에 또 밝아지면 다시 더 먼 어둠을 찾는다
      if (!this.path.length) {
        const d = this._darkNear(level, ex, ey);
        if (d) {
          this.path = level.findPath(ex, ey, ...d);
          if (!this.path.length) target = level.center(...d);
        }
      }
    } else if (this.state === CHASE) {
      speed = cfg.chase;
      if (!sees) {
        this.lostT += dt;
        if (this.lostT > 6) {
          this._goSearch(level.cellAt(this.lastSeen.x, this.lastSeen.z), 10);
          ev.push('lost');
        }
      }
      if (this.state === CHASE) {
        const tgt = sees ? player.pos : this.lastSeen;
        const [tx, ty] = level.cellAt(tgt.x, tgt.z);
        if (level.isLit(tx, ty)) {
          // 불빛 속으로는 못 들어간다: 바로 바깥 어둠까지 와서, 가장자리에 붙어 기다린다
          this.repath -= dt;
          if (this.repath <= 0) {
            this.repath = 0.5;
            const d = this._darkNear(level, tx, ty, [ex, ey]);
            this.path = d ? level.findPath(ex, ey, ...d, this.passable(level)) : [];
          }
          if (!this.path.length) {
            // 보이면 가장자리까지 바짝 붙고, 안 보이면 그 자리에서 기다린다
            if (sees) target = tgt;
            this.lurking = sees;
          }
        } else target = this._chaseTarget(dt, level, ex, ey, tgt, sees && this.dist < 6 && this.blockT <= 0);
      }
    } else ({ target, speed } = this._routine(dt, level, player, ex, ey));

    // 불빛 경계: 켜진 칸으로 넘어가려 하면 그 자리에 멈춘다 (달아날 때는 예외)
    this.blockT -= dt;
    const bx = this.pos.x;
    const bz = this.pos.z;
    let moving = this._move(dt, level, target, speed, player.pos);
    if (!this.fleeing) {
      const [nx, ny] = level.cellAt(this.pos.x, this.pos.z);
      if ((nx !== ex || ny !== ey) && level.isLit(nx, ny)) {
        this.pos.x = bx;
        this.pos.z = bz;
        this.travel = 0;
        moving = false;
        this.lurking = sees;
        // 곧장 가는 길이 불빛에 막혔다: 잠시 어둠을 따라 돌아간다
        this.blockT = 1.2;
        if (!this.lurking) this.repath = 0;
      }
    }
    if (moving) this._footstep(dt, this.state === CHASE ? 1.1 : 1.5, ev);

    // 불빛 가장자리에서 오래 노려보고 있으면 알린다
    if (this.lurking && this.dist < 9) {
      this.lurkT += dt;
      if (this.lurkT > 1.2 && !this.lurkSaid) {
        this.lurkSaid = true;
        ev.push('lurk');
      }
    } else {
      this.lurkT = 0;
      if (this.dist > 14) this.lurkSaid = false;
    }

    contactCheck(this, level, player, ev, !playerLit && !this.fleeing, 0.9);
    this._animate(dt, time, camera, moving);
    return this._flush(ev);
  }

  proximity() {
    if (!this.active) return 0;
    // 불빛 너머에서 노려보고 있을 때가 가장 무섭다
    const k = this.lurking ? 1.25 : 1;
    return Math.min(1, Math.max(0, 1 - this.dist / 18) * (this.los ? 1 : 0.5) * k);
  }

  jumpscarePose() {
    // 시점은 이전 프레임의 실제 머리 위치를 따라간다. 몸을 굽히는 시점은 contactPose가 정한다.
    for (let i = 0; i < 2; i++) {
      this.arms[i].rotation.x = -1.2;
      this.arms[i].rotation.z = (i ? -1 : 1) * 0.35;
    }
  }

  faceCamera(camera) {
    this.head.lookAt(camera.position);
  }

  _animate(dt, time, camera, moving) {
    const chase = this.state === CHASE;
    const change = THREE.MathUtils.smoothstep(this.peel, .08, .84);
    const pull = Math.sin(change * Math.PI);
    const hand = THREE.MathUtils.smoothstep(this.peel, .46, .84);
    const kick = (at) => {
      const u = Math.max(0,this.peel - at);
      return Math.sin(46*u)*Math.exp(-u*19);
    };
    const flinch = kick(RIP_AT[0]+.025) - kick(RIP_AT[1]+.025);
    this.head.position.y = .996 + .04 * change;
    this.boneLight.value = change;
    this.walk += this.travel * 3.85;
    const w = this.walk;
    const k = moving ? Math.min(1, this.speed / 1.5) : 0;
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.yaw;
    const height = 0.944 - Math.abs(Math.sin(w)) * 0.058 * k;
    this.body.position.y = height - 1;
    const lunging = chase && !this.lurking && this.reaction <= 0;
    this.reach += ((lunging ? 1 : 0) - this.reach) * (1 - Math.exp(-dt * 10));
    const a = this.reach, b = 1 - a;
    const rest = (human, bare) => b * THREE.MathUtils.lerp(human, bare, hand);
    this.torso.rotation.x = 0.13 + this.reach * 0.13;
    this.torso.rotation.z = THREE.MathUtils.lerp(
      Math.sin(time * 1.25) * 0.008 + (this.lurking ? -0.11 : 0.024),
      Math.sin(time * 1.9) * 0.024 + (this.lurking ? -0.18 : 0.052), change);
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1;
      const lift = 0.12 * Math.max(0, -s * Math.cos(w)) * k;
      const y = height - lift;
      const z = s * Math.sin(w) * 0.38 * k;
      const bend = Math.acos(THREE.MathUtils.clamp((y*y + z*z - 0.51**2 - 0.5**2) / (2 * 0.51 * 0.5), -1, 1));
      this.legs[i].rotation.x = Math.atan2(z, y) + Math.atan2(0.5 * Math.sin(bend), 0.51 + 0.5 * Math.cos(bend));
      this.knees[i].rotation.x = -bend;
      const swing = Math.sin(w + i * Math.PI) * k;
      // 양손을 놓으면 한 손은 턱 옆에 남는다.
      this.arms[i].rotation.set(
        rest(i ? .06 : .24, i ? .02 : .01) - a * (.57 + .1*change) + swing * (.08 + .05*change + a*.25),
        i ? -.19*b : rest(.11,.07),
        rest(i ? .12 : -.17, i ? .2 : -.39) - a*s*(.31 + .09*s + change*(.18+.07*s)),
      );
      this.elbows[i].rotation.set(
        rest(i ? -.26 : -.52, i ? -.33 + .05*Math.sin(time*1.7) : -2.62) - a * (.53 + swing*.31),
        i ? b*.21 : 0,
        rest(i ? -.1 : .12, i ? -.18 : -.054) + a*(.22 + .07*change)*s,
      );
    }
    // 웃음은 늘 나를 본다. 고개는 가끔 천천히 기운다
    this.tiltT -= dt;
    if (this.tiltT <= 0) {
      this.tiltT = 2 + Math.random() * 4;
      this.tilt = (Math.random() - 0.5) * 0.22;
    }
    this.head.lookAt(camera.getWorldPosition(_v));
    const idle = this.tilt * (chase ? .4 : 1);
    const inclination = THREE.MathUtils.lerp(this.lurking && this.lurkT > 1.3 ? -.29 : idle,
      this.lurking ? .37 : idle*2.9, change);
    this.lean += (inclination - this.lean) * (1 - Math.exp(-dt * 1.8));
    this.head.rotateZ(this.lean + pull*(.23-.51*change) - .245*flinch);
    this.head.rotateX((.046 + .032*this.reach)*(1-change) - .081*pull - .09*Math.abs(flinch));
    // 배회할 때는 가끔 웃음이 꺼졌다가 다시 떠오른다 (어디 있는지 놓치게)
    this.blinkT -= dt;
    let want = 1;
    if (!chase && !this.lurking) {
      if (this.blinkT < 0.6) want = 0;
      if (this.blinkT <= 0) this.blinkT = 4 + Math.random() * 7;
    }
    this.fadeK += (want - this.fadeK) * Math.min(1, dt * 6);
    // 눈가가 굳은 채 입꼬리만 뒤늦게 올라가고, 턱은 거의 움직이지 않는다.
    const near = 1 - THREE.MathUtils.smoothstep(this.dist, 1.9, 5.8);
    const target = this.fleeing ? 0 : 0.18 + 0.64 * near + (this.lurking ? 0.13 : 0);
    this.tension += (target - this.tension) * (1 - Math.exp(-dt * 1.4));
    const gape = THREE.MathUtils.lerp(this.reach*.19, this.fleeing ? .48 : .008 + this.reach*.038, change);
    this.gape += (gape - this.gape) * (1 - Math.exp(-dt*(3+2*change)));
    const reflection = THREE.MathUtils.lerp(.41 + 1.65*THREE.MathUtils.smoothstep(this.dist,1.1,4.5),
      .68 + .54*THREE.MathUtils.smoothstep(this.dist,2,6), change);
    this.setJaw(this.gape + .19*Math.abs(flinch), this.fadeK * reflection, this.tension + (1-this.tension)*pull, this.peel);
    pullFace(this);
  }
}
