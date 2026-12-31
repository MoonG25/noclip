import { fragments } from './recording.js';

// 네 채널을 합친 다섯 번째 테이프. 플레이하던 로비의 실제 의자와 카메라를 사용한다.
export function postscript({ level, stage, camera, audio, lights, entity, vhs, settings }, replay) {
  const view = level.landmarks.find((m) => m.name === '빈 의자') || level.landmarks[0];
  const { figure, shadow } = stage;
  const { x, z, tx, tz } = view;
  const yaw = Math.atan2(x - tx, z - tz);
  const screen = document.getElementById('screen-end');
  screen.classList.add('recovered');
  const story = document.getElementById('end-text');
  const sub = screen.querySelector('.sub');
  const title = screen.querySelector('h2');
  let last = -1,
    t = 0;
  return (dt) => {
    t += dt;
    const cut = replay ? Math.min(4, Math.floor(t / 5)) : 4;
    const phase = replay ? t : 20 + t;
    if (cut !== last) {
      last = cut;
      if (replay) {
        title.textContent = cut === 4 ? '■ STOP' : '▶ PLAY';
        sub.textContent = 'CH 0' + Math.min(4, cut + 1) + '  /  무인 녹화';
        story.textContent = fragments[cut] || '수거 기록   1996. 10. 15.   03:15\n\n카메라 안에 테이프가 없었다.';
      }
      audio.cue(cut === 4 ? 'rewind' : 'tick', tx, tz, 0.8);
      vhs.setImpact(0.45);
    }
    if (phase >= 23 && !figure.visible) {
      figure.visible = shadow.visible = true;
      figure.position.set(tx + 1.1, 0, tz - 0.6);
      shadow.position.set(figure.position.x, 0.016, figure.position.z);
      figure.rotation.y = yaw;
      audio.cue('step', tx + 1.1, tz - 0.6, 0.64);
    }
    camera.position.set(x, 1.32, z);
    camera.rotation.set(-0.17, yaw + 0.32 + (settings.comfort ? 0 : 0.035 * Math.sin(t * 0.3)), 0);
    lights.update(dt, t, camera.position, entity);
    vhs.uniforms.fade.value = Math.min(0.92, 0.1 + t * 0.8);
    vhs.uniforms.stress.value = 0.1;
    vhs.uniforms.glitch.value = Math.max(0, 0.28 - (phase % 5) * 1.4);
  };
}
