import { chromium, firefox } from 'playwright-core';
import assert from 'node:assert/strict';

export function openBrowser(name) {
  if (name === 'firefox') return firefox.launch({
    headless: !process.env.HEADED,
    firefoxUserPrefs: { 'webgl.force-enabled': true, 'webgl.disabled': false },
  });
  assert.ok(['chrome', 'msedge', 'chromium'].includes(name));
  return chromium.launch({
    channel: name === 'chromium' ? undefined : name,
    args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'],
  });
}

export const profile = {
  'noclip.progress': JSON.stringify({
    unlocked: 3, clears: { 3: 2, 4: 1, 5: 2 }, best: { 5: 152 },
    houseV1: { best: 24, clears: 3, seen: true },
  }),
  'noclip.recovery': '[0,1,2,3]',
  'noclip.sens': '1.7',
  'noclip.settings': '{"sens":1.4,"volume":0.7,"custom":21}',
};

export async function play(page) {
  await page.waitForFunction(() => !window.__noclip.game.titlePrep);
  const title = await page.evaluate(() => {
    const n = window.__noclip;
    const g = n.game;
    const cache = g.materials.textures.cache;
    const hound = g.entity;
    n.scareNow();
    for (let i = 0; i < 12; i++) n.update(0.05);
    const visible = hound.mesh.visible;
    window.dispatchEvent(new Event('pointermove'));
    return {
      houndReady: cache.has('houndScream'),
      dollCreated: cache.has('dollScream'),
      appeared: visible,
      stopped: !hound.mesh.visible,
      attached: g.recording.entity === hound && g.stage.scene.children.includes(hound.mesh),
    };
  });
  assert.deepEqual(title, {
    houndReady: true, dollCreated: false, appeared: true, stopped: true, attached: true,
  });
  await page.locator('#btn-start').click();
  await page.waitForFunction(() => __noclip.game.mode === 'playing');
  const states = [];
  for (let index = 0; index < 6; index++) {
    const state = await page.evaluate(async (index) => {
      const n = window.__noclip;
      n.game._frame = () => {};
      n.startGame(index, 1996);
      await n.audio.mixer.ready;
      const { bank } = n.audio;
      const missing = [...bank.samples].filter(([, entry]) => !entry.buffer?.length);
      if (bank.errors.length || missing.length || !bank.samples.size)
        throw Error('Foley decode failed in level ' + index + ' ' + [...bank.errors, ...missing.map(([key]) => key)]);
      if (index === 4) {
        await n.level.audio.voiceReady;
        if (!n.level.audio.voice) throw Error('Missing decoded voice');
      }
      for (let tick = 0; tick < 4; tick++) {
        n.game.time += 0.05;
        n.update(0.05);
      }
      n.render();
      const gl = n.renderer.getContext();
      if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw Error('WebGL failure ' + index);
      let meshes = 0;
      n.level.root.traverse((o) => { if (o.isMesh) meshes++; });
      return {
        level: n.game.levelIndex, mode: n.game.mode, entity: n.level.theme.entity.kind,
        position: n.player.pos.toArray(), battery: n.player.flashlight.battery, meshes,
        objective: document.querySelector('#objective').textContent, foley: bank.samples.size,
      };
    }, index);
    assert.equal(state.level, index);
    assert.equal(state.mode, ['playing', 'playing', 'playing', 'playing', 'air', 'house'][index]);
    assert.ok(state.meshes > 0);
    states.push(state);
    if (index === 3) {
      await page.waitForFunction(() => __noclip.entity.head.getObjectByName('smiler-face')?.material.map.image?.width > 0);
    }
  }
  return states;
}
