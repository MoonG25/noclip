// RUN=level-links node docs/horror/scale-browser.mjs
import assert from 'node:assert/strict';

export default async function ({ page, press, run }) {
  const menu = async (query) => {
    await page.goto('http://127.0.0.1:8871/' + query);
    await page.waitForFunction(() => window.__booted, null, { polling: 100 });
    return run(() => document.querySelector('#screen-title .mi.focus')?.dataset.action);
  };
  const saved = () => run(() => ({ ...localStorage }));
  const check = async () => {
    assert.deepEqual(await run(() => guard), { lock: 0, mouse: 0 });
    assert.equal(await run(() => '__noclip' in window), false);
  };
  for (const id of ['5', '4', '3', '2', '1', '0', '05']) {
    if (id === '3') {
      await run(() => {
        localStorage.setItem('noclip.progress', JSON.stringify({ unlocked: 2, clears: { 1: 3 } }));
        localStorage.setItem('noclip.recovery', '[0,1]');
      });
    }
    const profile = await saved();
    assert.equal(await menu('?level=' + id + '&seed=1996'), 'new');
    const code = 'LEVEL ' + Number(id);
    assert.equal(await run(() => document.querySelector('#btn-start em').textContent), code);
    await press('Enter');
    assert.equal(await run(() => document.getElementById('tc-code').textContent), code);
    assert.deepEqual(await saved(), profile);
    await check();
    console.log(id, await run(() => document.getElementById('tc-name').textContent));
  }
  for (const query of ['', '?level=', '?level=6', '?level=-1', '?level=1.5', '?level=0x4']) {
    assert.equal(await menu(query), 'continue');
    assert.equal(await run(() => document.querySelector('#btn-start .ko').textContent), '새 녹화');
    await check();
  }
}
