import fs from 'node:fs';
import assert from 'node:assert/strict';
import { course } from './chase-path.mjs';
export default async function ({ run, press, out }) {
  const side = await run(async () => {
    n.startGame(4, 1996);
    n.render();
    const m = g.audio.mixer;
    await m.ctx.resume();
    await g.level.audio.voiceReady;
    const stream = n.renderer.domElement.captureStream(30);
    const audio = m.ctx.createMediaStreamDestination();
    m.compressor.connect(audio);
    stream.addTrack(audio.stream.getAudioTracks()[0]);
    const rec = (window.rec = new MediaRecorder(stream, {
      mimeType: 'video/webm;codecs=vp8,opus',
      videoBitsPerSecond: 3400000,
    }));
    const chunks = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    window.save = () =>
      new Promise((resolve) => {
        rec.onstop = () => {
          const r = new FileReader();
          r.onload = () => resolve(r.result.split(',')[1]);
          r.readAsDataURL(new Blob(chunks));
        };
        rec.stop();
      });
    window.play = async (rows, win) => {
      let i = 0,
        fast = true;
      const start = performance.now();
      for (let f = 0; f < 2100; f++) {
        for (let t = 0; t < 2; t++) {
          if (g.mode === 'air') {
            const [x, z] = rows[i];
            p.keys.add('KeyW');
            if (p.stamina < 0.08) fast = false;
            if (p.stamina > 0.77) fast = true;
            if (win && fast) p.keys.add('ShiftLeft');
            else p.keys.delete('ShiftLeft');
            aim(x, z);
            tick();
            if (Math.hypot(p.pos.x - x, p.pos.z - z) < 0.45) i++;
          } else tick();
        }
        // 짧게 뒤를 확인하는 동안에도 이동 입력과 시뮬레이션은 유지한다.
        if (g.mode === 'air') {
          const sec = g.levelT,
            yaw = p.yaw;
          const glance = win ? [10.7, 16.9, 28.4, 41.55] : [7.98, 11.5];
          for (const at of glance) {
            const u = sec - at;
            if (u >= 0 && u < 1.77) {
              const k = Math.min(1, u / 0.35, (1.77 - u) / 0.35);
              p.yaw = yaw + Math.PI * k * k * (3 - 2 * k);
              p.camera.rotation.y = p.yaw;
            }
          }
        }
        n.render();
        if (g.mode === 'dead' || (g.mode === 'signOff' && !g.state.live)) break;
        await new Promise((r) =>
          setTimeout(r, Math.max(1, start + ((f + 1) * 1000) / 30 - performance.now())),
        );
      }
      return [g.mode, g.levelT, guard];
    };
    return g.level.plan.side;
  });
  const rows = course({ X: (x) => 12 + side * (x - 12) }, 0);
  const death = await run(async (rows) => {
    rec.start();
    return play(rows, false);
  }, rows);
  console.log(death);
  assert.equal(death[0], 'dead');
  await press('r');
  const win = await run((rows) => play(rows, true), rows);
  console.log(win);
  assert.equal(win[0], 'signOff');
  const data = await run(() => save());
  fs.writeFileSync(out + '/LEVEL4-chase.webm', Buffer.from(data, 'base64'));
}
