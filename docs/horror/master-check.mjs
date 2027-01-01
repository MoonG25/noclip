// node docs/horror/master-check.mjs [wav] — 장치 또는 사용자의 녹음 없이 실제 Mixer를 오프라인 렌더.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { openBrowser } from '../boot/play.mjs';

const wav = await readFile(process.argv[2] ?? 'assets/foley/palm.wav');
const browser = await openBrowser('chrome');
try {
  const page = await browser.newPage();
  await page.route('**/*', async route => {
    const { origin, pathname } = new URL(route.request().url());
    if (origin !== 'http://mix.test') return route.abort();
    if (pathname === '/') return route.fulfill({contentType:'text/html',body:'<title>Mixer</title>'});
    if (pathname === '/input.wav') return route.fulfill({contentType:'audio/wav',body:wav});
    if (!/^\/(mixer|rooms)\.js$/.test(pathname)) return route.abort();
    await route.fulfill({contentType:'text/javascript',body:await readFile('src/audio'+pathname)});
  });
  await page.goto('http://mix.test/');
  const results = await page.evaluate(async () => {
    const { Mixer } = await import('/mixer.js');
    const rate = 48000;
    const decoder = new OfflineAudioContext(1, rate, rate);
    const source = await decoder.decodeAudioData(await (await fetch('/input.wav')).arrayBuffer());
    const pcm = source.getChannelData(0);
    let peak = 0;
    for (let i = 0; i < pcm.length; i++) if (Math.abs(pcm[i]) > Math.abs(pcm[peak])) peak = i;
    const start = Math.max(0, peak - Math.round(rate * .07));
    const mono = decoder.createBuffer(1, Math.min(Math.round(.3 * rate), pcm.length - start), rate);
    mono.copyToChannel(pcm.subarray(start), 0);

    // 8배 보간한 Blackman 창 sinc 근사값. 규격 인증 장비의 측정과 구분한다.
    const kernels = Array.from({length:7}, (_, i) => Float64Array.from({length:48}, (_, j) => {
      const x = j-23-(i+1)/8, a = Math.PI * x;
      return Math.sin(a)/a * (.42 + .5*Math.cos(a/24) + .08*Math.cos(2*a/24));
    }));
    const db = a => a ? +(20*Math.log10(a)).toFixed(3) : null;
    async function check(name, count, opts, change) {
      const ctx = new OfflineAudioContext(2, rate, rate);
      const m = new Mixer(ctx);
      m.configure({volume:1, sfx:1, compress:false, ...opts});
      m.setRoom('pool', .75);
      const buses = [m.direct, m.sfx, m.bed, m.reverb];
      for (let i = 0; i<count; i++) {
        const s = ctx.createBufferSource();
        s.buffer = mono;
        s.connect(buses[i%4]);
        s.start(.025);
      }
      m.duck();
      const before = performance.now();
      let actual;
      if (change) {
        actual = ctx.suspend(.36).then(async () => {
          if (change === 'reset') m.setRoom('pool', .75);
          if (change === 'mute') m.configure({sfx:0});
          if (change === 'volume') m.setVolume(0);
          await ctx.resume();
        });
      }
      const output = await ctx.startRendering();
      await actual;
      const time = +(performance.now() - before).toFixed(1);
      let peak=0, interpolated=0, sum=0, tail=0;
      for (let c=0;c<2;c++) {
        const x = output.getChannelData(c);
        for (let i=0;i<x.length;i++) {
          peak=Math.max(peak,Math.abs(x[i]));
          sum+=x[i]*x[i];
          if (i>.45*rate) tail=Math.max(tail,Math.abs(x[i]));
          if (i>=23 && i<x.length-24) for (const kernel of kernels) {
            let y=0;
            for (let j=0;j<48;j++) y+=kernel[j]*x[i-23+j];
            interpolated=Math.max(interpolated, Math.abs(y));
          }
        }
      }
      return {name,count,timeMs:time,peak:db(peak),estTP:db(Math.max(interpolated,peak)),
        rms:db(Math.sqrt(sum/(2*rate))),tail,irBytes:m.room.buffer.length*8};
    }
    const tests = [];
    for (const args of [
      ['unity',1,{}], ['unity-compress',1,{compress:true}],
      ['stress',24,{}], ['stress-compress',24,{compress:true}],
      ['zero-sfx',24,{sfx:0}], ['zero-vol',24,{volume:0}],
      ['tail-sfx',24,{},'mute'], ['tail-vol',24,{},'volume'], ['tail-reset',24,{},'reset'],
      ['limit',40,{}], ['limit-compress',40,{compress:true}],
    ]) tests.push(await check(...args));
    return tests;
  });
  console.log(browser.version(), '48 kHz, stereo, 1s; peak/RMS dBFS; interpolated peak estimate dBTP; tail linear');
  console.table(results);
  for (const scene of results) {
    if (scene.name.startsWith('zero')) assert.equal(scene.peak, null);
    else assert.ok(scene.peak !== null && scene.estTP <= -1, scene.name);
    if (scene.name.startsWith('tail')) assert.ok(scene.tail < 1e-6, scene.name);
  }
  assert.ok(results[2].tail > .00001);
  assert.ok(results[2].rms > results[3].rms);
} finally {
  await browser.close();
}
