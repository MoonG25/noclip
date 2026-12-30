import { MathUtils } from 'three';
import { windDoll } from './dollFinish.js';
import { pullFace } from './smilerGrip.js';

// Only run once the physical catch has been confirmed. Durations are in seconds.
// Contact is keyed on joints in the attacker's local frame, even for rear attacks.
export function contactPose(e, camera, t, variant) {
  if (e.cfg.kind === 'backflow') return e.seize(camera, t, variant);
  const reach = MathUtils.smootherstep(t, 0, 0.34);
  const grab = MathUtils.smoothstep(t, 0.29, 0.54);
  const pull = MathUtils.smootherstep(t, 0.51, 0.92);
  const follow = MathUtils.smoothstep(t, 0.83, 1.34);
  const first = variant === 0,
    second = variant === 1;
  let roll;
  if (e.cfg.kind === 'hound') {
    // 두 팔로 누르기 / 한쪽 어깨부터 덮치기 / 몸을 일으켜 위에서 물기
    const lunge = first ? grab : second ? reach : pull;
    e.hips.rotation.set(
      first ? -0.54 - 0.32 * reach + 0.55 * pull : second ? -0.78 + 0.27 * grab : -0.65 - 0.54 * reach + 0.9 * pull,
      second ? -0.28 + 0.42 * lunge : 0,
      second ? 0.32 - 0.6 * grab : 0.06 * Math.sin(18 * t),
    );
    e.hair.rotation.x = 0.08 + lunge * 0.52 - follow * 0.5;
    for (let i = 0; i < 2; i++) {
      const { sh, el, wr } = e.arms[i];
      const s = i ? 1 : -1;
      const drive = second && i ? pull : reach;
      sh.rotation.set(-0.25 - drive * 0.85, 0, s * (0.44 - 0.29 * drive));
      el.rotation.set(0.76 - 0.58 * drive - grab * 0.51, 0, 0);
      wr.rotation.set(0.34 + 1.3 * grab, 0, -s * grab * 0.45);
    }
    e.setScream(lunge < 0.72 || follow > 0.38);
    e.openJaw(0.96 - 0.92 * lunge + 0.71 * follow);
    roll = second ? 0.54 * (1 - 2 * grab) : first ? -0.13 : 0.32 * pull;
  } else if (e.cfg.kind === 'doll') {
    // 양손으로 렌즈를 덮기 / 태엽이 풀리며 옆으로 꺾이기 / 한 손으로 위에서 내리치기
    const tick = Math.floor(Math.min(t, 0.9) * 9) / 8;
    const snap = Math.round(grab * 3) / 3;
    e.body.rotation.set(0.04 + 0.1 * snap, 0, second ? 0.11 - 0.23 * snap : 0);
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1;
      e.legs[i].rotation.x = -0.17 - 0.72 * follow;
      e.shins[i].rotation.x = 0.16 + 1.34 * follow;
      const up = first ? 0 : second ? i * 0.65 : (1 - i) * 1.27 * (1 - snap);
      e.arms[i].rotation.set(-0.76 - 1.09 * reach - up, 0, s * (0.55 - 0.78 * snap));
      e.forearms[i].rotation.set(-0.18 - 0.88 * tick, -s * 0.4, 0);
      e.wrists[i].rotation.set(.56-.85*snap,.32*s,.38*s*(1-pull));
    }
    e.plantFeet();
    e.setScream(t > (second ? 0.48 : 0.21));
    roll = first ? 0.28 * snap : second ? -1.35 * tick : 0.61 - snap;
    windDoll(e,roll,reach-pull,0);
  } else {
    // 옆에서 팔을 감기 / 눈만 수평에 남기고 허리 꺾기 / 뒤로 젖혔다가 긴 손을 포개기
    const forward = first ? grab : second ? reach : MathUtils.smootherstep(t, 0.24, 0.46);
    const distance = Math.hypot(camera.position.x - e.pos.x, camera.position.z - e.pos.z);
    const limit = MathUtils.clamp(distance - 0.465, 0, 0.47);
    const lean = first ? 0.17 : second ? 0.22 : 0.13 - 0.24 * reach;
    e.torso.rotation.set(
      MathUtils.lerp(Math.min(lean, limit), limit, forward),
      0,
      first ? -0.14 * (1 - pull) : second ? 0.17 * Math.sin(t * 5) : 0,
    );
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1;
      const sweep = first ? (i ? grab : reach) : second ? pull : grab;
      e.arms[i].rotation.set(-0.22 - 1.25 * sweep, s * 0.12, s * (0.96 - 1.01 * sweep));
      e.elbows[i].rotation.set(-0.45 - 0.71 * sweep, -s * 0.92 * sweep, 0);
    }
    const release = first ? 0.25 : second ? 0.43 : 0.32;
    const tighten = MathUtils.smootherstep(t, release, release + 0.23);
    // 등 뒤에서 붙잡힌 경우에도 카메라가 돌아온 뒤 두 번째 얼굴을 드러낸다.
    if (e.shedReady) {
      e.peel = Math.max(e.peel, MathUtils.smoothstep(t,.1,.58));
      e.boneLight.value = e.peel;
      e.head.position.y = .996 + .04*e.peel;
    }
    const gape = .07 + .63*tighten*(1-.85*follow);
    e.setJaw(gape, .28+.24*e.peel, e.tension + (1-e.tension)*reach, e.peel);
    roll = first ? 0.11 * (1 - pull) : second ? 0 : -0.23 * reach + 0.21 * pull;
  }
  e.head.lookAt(camera.position);
  e.head.rotateZ(roll);
  if (e.cfg.kind === 'molt') pullFace(e);
}
