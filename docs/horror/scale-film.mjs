import fs from 'node:fs';
import { setup } from './scale-pilot.mjs';
export default async function ({ run, press, out, shot, page }) {
  await press('Enter');
  await run(setup);
  await run(() => {
    n.photo();
    g.settings.quality = 2;
    n.applySettings();
    const canvas = n.renderer.domElement,
      m = g.audio.mixer;
    const stream = canvas.captureStream(30);
    const audio = m.ctx.createMediaStreamDestination();
    m.compressor.connect(audio);
    stream.addTrack(audio.stream.getAudioTracks()[0]);
    const rec = (window.rec = new MediaRecorder(stream, {
      mimeType: 'video/webm;codecs=vp8,opus',
      videoBitsPerSecond: 5600000,
    }));
    const chunks = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    window.saveMovie = () =>
      new Promise((resolve) => {
        rec.onstop = async () => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result.split(',')[1]);
          reader.readAsDataURL(new Blob(chunks));
        };
        rec.stop();
      });
    window.movie = async (seconds, fn) => {
      const start = performance.now();
      let t = 0;
      for (let i = 0; i < seconds * 30; i++) {
        fn(i / 30);
        tick(2);
        n.render();
        t += 1000 / 30;
        await new Promise((r) => setTimeout(r, Math.max(0, start + t - performance.now())));
      }
    };
    key('KeyW', true);
    tick(38);
    key('KeyW', false);
    aim(42, 90, 2.45);
    tick(2);
    n.render();
  });
  await run(async () => {
    rec.start();
    await movie(3.3, (t) => aim(42, 90, 2.12 + Math.min(2.22, t * 0.76)));
  });
  await shot('grip');
  await page.screenshot({
    path: 'assets/tape-5.jpg',
    quality: 96,
    clip: { x: 370, y: 0, width: 540, height: 720 },
  });
  await run(async () => {
    await movie(1.67, (t) => aim(42, 90, 4.34 - Math.min(1, t) * 3));
    rec.pause();
  });
  await run(() => {
    walk(43.33, 91.34);
    walk(43.33, 88);
    walk(42, 84.3);
    station('B', 'direct');
    walk(42, 72);
    walk(42, 66.4);
    tension();
    station('D', 'direct');
    fork('D');
    waitFor(() => w.hand.state === 'peel');
    face(42, 30.5, 4);
    n.render();
  });
  await run(async () => {
    rec.resume();
    await movie(6.3, (t) =>
      aim(42 + w.peel * 1.3, 30.5, 4.55 + Math.sin(Math.min(1, t / 4) * Math.PI * 0.91) * 2.7),
    );
  });
  const data = await run(() => saveMovie());
  fs.writeFileSync(out + '/scale5.webm', Buffer.from(data, 'base64'));
  console.log('Movie bytes', Math.floor(data.length * 0.75));
}
