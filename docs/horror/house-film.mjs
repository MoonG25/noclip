import fs from 'node:fs';
import assert from 'node:assert/strict';
import { paths } from './house-path.mjs';
export default async function ({ run, press, out }) {
  await run(async () => {
    n.startGame(5, 1996);
    n.render();
    const m = g.audio.mixer;
    await m.ctx.resume();
    g.settings.captions = 1;
    g.settings.quality = 2;
    n.applySettings();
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
    window.play = async function (rows, route) {
      let i = 0,
        frame = 0;
      const start = performance.now();
      while (frame < 880) {
        for (let step = 0; step < 2; step++) {
          if (g.mode === 'house') {
            const [x, z] = rows[i];
            if (Math.hypot(p.pos.x - x, p.pos.z - z) < 0.32) i++;
            const [u, v] = rows[i];
            p.keys.add('KeyW');
            p.keys.add('ShiftLeft');
            p.yaw = Math.atan2(p.pos.x - u, p.pos.z - v);
            p.pitch = p.pos.f === 2 ? 0.25 : p.pos.f === 3 ? -0.33 : -0.05;
          }
          tick();
        }
        if (g.mode === 'house') {
          // Virtual cameraman looks along a planned bearing. No sensor data from the hunter.
          const t = g.levelT;
          const glances =
            route === 'feint'
              ? [
                  [0.05, 1.44, -1.2],
                  [5.88, 7, 3.1],
                  [10.1, 11.4, 3.05],
                  [15.2, 16.2, 3.11],
                ]
              : [
                  [0.01, 1.6, -1.25],
                  [2.3, 3.38, -0.55],
                  [3.53, 4.28, 2.79],
                ];
          for (const [a, b, d] of glances)
            if (t >= a && t <= b) {
              const k = Math.min(1, (t - a) / 0.31, (b - t) / 0.28);
              p.camera.rotation.y += d * k * k * (3 - 2 * k);
            }
        }
        n.render();
        if (g.mode === 'dead' || (g.mode === 'houseEnd' && g.state.done)) break;
        await new Promise((resolve) =>
          setTimeout(resolve, Math.max(1, start + (++frame * 1000) / 30 - performance.now())),
        );
      }
      return [g.mode, g.levelT, g.level.seed, guard];
    };
  });
  const death = await run(async (rows) => {
    rec.start();
    return play(rows, 'cut');
  }, paths.cut);
  console.log(death);
  assert.equal(death[0], 'dead');
  await press('r');
  const win = await run((rows) => play(rows, 'feint'), paths.feint);
  console.log(win);
  assert.equal(win[0], 'houseEnd');
  const data = await run(() => save());
  fs.writeFileSync(out + '/LEVEL5-nextdoor.webm', Buffer.from(data, 'base64'));
}
