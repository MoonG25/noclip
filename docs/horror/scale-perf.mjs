import fs from 'node:fs';
import assert from 'node:assert/strict';
export default async function ({ press, run, out }) {
  await press('Enter');
  const data = await run(async () => {
    const result = {};
    const gl = n.renderer.getContext();
    result.renderer = gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
    const measure = (lv, quality) => {
      Object.assign(g.settings, { quality });
      n.applySettings();
      n.startGame(lv, 1996);
      const frames = [];
      for (let i = 0; i < 168; i++) {
        const start = performance.now();
        g._frame(1 / 60);
        gl.readPixels(640, 360, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
        if (i >= 18) frames.push(performance.now() - start);
      }
      const stats = n.stats();
      delete stats.fps;
      frames.sort((a, b) => a - b);
      return {
        ...stats,
        median: frames[75],
        p95: frames[142],
        fps: (1000 * frames.length) / frames.reduce((a, b) => a + b),
      };
    };
    result.broadcast = measure(4, 1);
    result.house = measure(5, 1);
    result.low = measure(5, 0);
    result.high=measure(5,2);
    result.cycles = [];
    for (let i = 0; i < 10; i++) {
      n.startGame(5, 1996);
      tick(740);
      if (g.mode!=='dead') throw Error('death loop '+g.mode);
      const old=g.level.sound;
      g.states.dead._retry();
      if(!old.closed)throw Error('old sound');
      tick(2);
      n.render();
      const { geometries, textures } = n.stats();
      result.cycles.push([geometries, textures, n.renderer.info.programs.length]);
      n.toTitle();
      tick(1);
      n.render();
    }
    n.startGame(5, 1996);
    const m = g.audio.mixer;
    const meter = m.ctx.createAnalyser();
    n.level.sound.bus.connect(meter);
    await m.ctx.resume();
    const data = new Float32Array(2048);
    let peak = 0;
    key('KeyW', true);
    for (let i = 0; i < 99; i++) {
      if (i === 28) key('KeyW', false);
      tick(3);
      await new Promise((r) => setTimeout(r, 19));
      meter.getFloatTimeDomainData(data);
      peak = Math.max(peak, ...data.map(Math.abs));
    }
    result.peak = peak;
    return result;
  });
  console.log(data);
  fs.writeFileSync(out + '/performance.json', JSON.stringify(data, null, 2));
  assert.ok(data.peak > 0.01);
  assert.deepEqual(data.cycles[9], data.cycles[1]);
}
