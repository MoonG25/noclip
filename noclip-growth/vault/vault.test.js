// NOCLIP 성장판 전용 · 영속 브라우저 프로필을 사용하지 않는다.
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('M296–299 / M303–304 · 구형 저장, 이중 탭, 중단, 롤백과 백업', async t => {
  const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  const browser = await chromium.launch({ executablePath: process.env.CHROME || (existsSync(chrome) ? chrome : undefined) });
  t.after(() => browser.close());
  const ctx = await browser.newContext();
  await ctx.route('**/*', r => {
    const { pathname } = new URL(r.request().url());
    return /^\/(index|schema|profiles)\.js$/.test(pathname)
      ? r.fulfill({ path: fileURLToPath(new URL('.' + pathname, import.meta.url)) })
      : r.fulfill({ body: '<main></main>', contentType: 'text/html' });
  });
  const [one, two] = await Promise.all([ctx.newPage(), ctx.newPage()]);
  const boot = async page => {
    await page.goto('http://127.0.0.1:8123/');
    await page.evaluate(async () => {
      const { openVault, profileView, bindProfiles } = await import('./index.js');
      const defaults = () => ({
        cr: 0, tf: 0, rd: 0, xp: 0, progress: { unlocked: 0, best: {}, clears: {}, seen: {} },
        active: null, archive: [], history: [],
      });
      if (!localStorage.length) {
        localStorage.setItem('noclip.progress', JSON.stringify({ ...defaults().progress, unlocked: 2, seen: { 0: true } }));
        localStorage.setItem('noclip.recovery', '[0,1]');
      }
      const v = window.v = await openVault({ defaults, test: true });
      const main = document.querySelector('main');
      function draw() {
        main.innerHTML = profileView(v);
        bindProfiles(main, v, draw);
      }
      draw();
    });
  };
  await boot(one);
  assert.deepEqual(await one.evaluate(() => [v.p.archive, v.p.progress.unlocked]), [[0,1],2]);
  const id = await one.evaluate(async () => {
    await v.tx('start', p => {
      p.active = { id:'A',runId:'R',level:0,seed:10,seconds:1,have:1,events:[],risk:100 };
    });
    return v.id;
  });
  await boot(two);
  const settle = page => page.evaluate(() => v.tx('settle:A', p => {
    p.active = null;
    p.history.push({ id:'A' });
    p.cr += 300;
    return true;
  }));
  const buy = page => page.evaluate(() => v.tx('buy:0', p => {
    p.cr -= 100;
    return true;
  }));
  assert.equal((await Promise.all([settle(one), settle(two)])).filter(Boolean).length, 1);
  assert.equal((await Promise.all([buy(one), buy(two)])).filter(Boolean).length, 1);
  await boot(one);
  assert.equal(await settle(one), undefined);
  assert.equal(await one.evaluate(() => v.p.cr), 200);
  await assert.rejects(one.evaluate(() => v.tx('overdraw', p => p.cr = -500)), /잔액/);
  const result = await one.evaluate(async () => {
    let fail = true;
    try {
      await v.tx('full', p => {
        p.cr += 1;
        if (fail) throw new DOMException('용량 부족', 'QuotaExceededError');
      });
    } catch {}
    const error = v.error, old = v.p.cr;
    fail = false;
    await v.retry();
    const backup = v.export();
    let invalid = 0;
    for (const data of [
      { ...backup, version: 3 },
      { ...backup, profile: { ...backup.profile, cr: 1 } },
      { version:1, profile:{ ...backup.profile, archive:[0,0] } },
      { version:1, profile:{ ...backup.profile, history:[{id:'A'},{id:'A'}] } },
    ]) {
      try { await v.import(data); } catch { invalid++; }
    }
    const before = v.p.cr;
    await v.import({ version: 1, profile: { progress:v.p.progress, cr:35, xp:10, channels:[3] } });
    const after = [v.p.cr, v.p.archive, v.p.imported];
    await v.import(await v.backup('undo'));
    return { error, old, before, after, invalid, restored:v.p.cr };
  });
  assert.match(result.error, /공간 부족/);
  assert.deepEqual([result.old,result.before,result.after,result.invalid,result.restored], [200,201,[35,[3],true],4,201]);
  await assert.rejects(buy(two), /복원된 프로필/);
  await one.getByLabel('새 프로필 이름').fill('격리 2');
  await one.getByRole('button', { name:'새 프로필' }).click();
  await one.waitForFunction(old => v.id !== old, id);
  assert.deepEqual(await one.evaluate(() => [v.p.cr, v.p.archive, v.p.progress.unlocked]), [0,[],0]);
  await one.evaluate(async id => {
    await v.tx('buy:0', p => p.cr = 900);
    await v.reload(id);
  },id);
  assert.deepEqual(await one.evaluate(() => [v.p.cr,v.p.archive,localStorage.getItem('noclip.recovery')]),[201,[0,1],'[0,1]']);
  // Only this disposable testing DB is edited directly to emulate damaged media.
  const restored = await one.evaluate(async () => {
    await v.tx('latest', p => p.cr += 5);
    const edit = fn => new Promise((resolve, reject) => {
      const open = indexedDB.open('noclip.growth.test');
      open.onsuccess = () => {
        const db = open.result, t = db.transaction('records','readwrite');
        t.oncomplete = () => { db.close(); resolve(); };
        t.onabort = reject;
        const store = t.objectStore('records');
        const read = store.get(v.id);
        read.onsuccess = () => {
          const row = read.result;
          fn(row);
          store.put(row,v.id);
        };
      };
    });
    await edit(row => row.check = 'bad');
    await v.reload();
    const result = [v.p.cr, v.error];
    await edit(row => row.version = 999);
    return result;
  });
  assert.equal(restored[0],201);
  assert.match(restored[1],/직전 정상본/);
  await assert.rejects(one.evaluate(() => v.reload()), /최신 버전/);
  await assert.rejects(one.evaluate(() => v.tx('no-rollback', p => p.cr = 0)), /최신 버전/);
});
