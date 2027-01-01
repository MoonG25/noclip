// node docs/horror/spatial-check.mjs [mono-or-stereo.wav]
// 장치 출력을 사용하지 않는 Chrome Web Audio 회귀 검증. 브라우저 테스트용 리소스만 메모리로 제공한다.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { openBrowser } from '../boot/play.mjs';

const sample = process.argv[2] || 'assets/cue-end.wav';
const wav = await readFile(sample);
const browser = await openBrowser('chrome');
try {
  const page = await browser.newPage();
  await page.route('**/*', async route => {
    const {origin,pathname} = new URL(route.request().url());
    if (origin !== 'http://sound.test') return route.abort();
    if (pathname === '/') return route.fulfill({contentType:'text/html',body:
      '<script type="importmap">{"imports":{"three/addons/":"/node_modules/three/examples/jsm/","three":"/node_modules/three/build/three.module.js"}}</script>'});
    if (pathname === '/test.wav') return route.fulfill({contentType:'audio/wav',body:wav});
    if (!/^\/(src|node_modules\/three\/(build|examples\/jsm))\/[\w./-]+\.js$/.test(pathname)) return route.abort();
    await route.fulfill({contentType:'text/javascript',body:await readFile(pathname.slice(1))});
  });
  await page.goto('http://sound.test/');
  const results = await page.evaluate(async () => {
    const { spatial } = await import('/src/audio/spatial.js');
    const { Mixer } = await import('/src/audio/mixer.js');
    const { Player } = await import('/src/player/player.js');
    const { Grid, OPEN, DOOR, WALL } = await import('/src/world/grid.js');
    const { Blueprint } = await import('/src/house/map.js');
    const { Plan } = await import('/src/broadcast/plan.js');
    const { PerspectiveCamera } = await import('three');
    const rate = 48000;
    const decoder = new OfflineAudioContext(1, rate, rate);
    const audio = await decoder.decodeAudioData(await (await fetch('/test.wav')).arrayBuffer());
    let start = 0;
    while (start < audio.length && Math.abs(audio.getChannelData(0)[start]) < .005) start++;
    const mono = decoder.createBuffer(1, Math.min(rate, audio.length - start + 24), rate);
    mono.copyToChannel(audio.getChannelData(0).subarray(Math.max(0, start-24)), 0);
    const db = (n) => +((10*Math.log10(n)).toFixed(2));
    const out = {};
    async function render(id, e, s, q = false, level = {}) {
      const ctx = new OfflineAudioContext(2, rate*1.2, rate);
      const camera = new PerspectiveCamera();
      const player = new Player(camera);
      player.reset(e[0],e[2],0);
      if (q) player.keys.add('KeyQ');
      for (let i=0;i<15;i++) player._updateLookBack(1/60);
      camera.rotation.set(0,player.yaw,0,'YXZ');
      camera.position.set(...e);
      camera.updateMatrixWorld();
      const m = {ctx, ear:{x:Infinity,y:0,z:0,fx:0,fy:0,fz:0}, direct:ctx.destination, reverb:ctx.createGain(), level};
      Mixer.prototype.listen.call(m, camera);
      const voice = spatial(m, {x:s[0], y:s[1], z:s[2]});
      const source = ctx.createBufferSource();
      source.buffer = mono;
      source.connect(voice.input);
      source.start(.05);
      const result = await ctx.startRendering();
      const left = result.getChannelData(0), right = result.getChannelData(1);
      let l=0,r=0,sum=0;
      for(let i=0;i<result.length;i++) {
        l+=left[i]**2;
        r+=right[i]**2;
        sum+=((left[i]+right[i])*.5)**2;
      }
      out[id] = {LR:db(l/r), stereo:db((l+r)/(2*result.length)), mono:db(sum/result.length)};
      voice.dispose();
    }
    const origin = [0,1.42,0];
    for (const distance of [2,5,10,20]) await render('m'+distance,origin,[0,1.42,-distance]);
    await render('back',origin,[0,1.42,5]);
    const house = {map:new Blueprint(317)}, studio = {plan:new Plan(317)};
    for (const q of [false,true]) {
      await render(q?'leftQ':'left',[14,1.42,17],[11,.05,17],q,house);
      await render(q?'rightQ':'right',[14,1.42,17],[17,.05,17],q,house);
    }
    await render('glass',[12,1.42,37],[17,.05,37],false,house);
    await render('floor',[10,1.42,21],[10,3.1,21],false,house);
    await render('stairs',[14.7,1.42,27],[14.7,2.1,22],false,house);
    await render('slit',[12,1.42,44],[12,.05,39],false,studio);
    const grid = new Grid({W:5,H:4,cell:5,doorW:2,wrap:true});
    for (const [id,value] of [['open',OPEN],['door',DOOR],['wall',WALL]]) {
      grid.setEdge(0,1,value);
      await render(id,[2.5,1.42,2.5],[22.5,.05,2.5],false,{grid});
    }
    return out;
  });
  console.log(browser.version(), sample);
  console.table(results);
  for (const [id,r] of Object.entries(results)) {
    assert.ok(Number.isFinite(r.stereo) && Number.isFinite(r.mono),id);
    assert.ok(r.mono > r.stereo - 12, id);
  }
  const {m2,m5,m10,m20,left,right,leftQ,rightQ,open,door,wall} = results;
  assert.ok(left.LR > 2 && right.LR < -2 && leftQ.LR < -2 && rightQ.LR > 2 && open.LR > 2);
  assert.ok(m2.stereo > m5.stereo && m5.stereo > m10.stereo && m10.stereo > m20.stereo);
  assert.ok(open.stereo > door.stereo && door.stereo > wall.stereo);
} finally {
  await browser.close();
}
