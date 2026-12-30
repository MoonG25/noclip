// A fresh browser, unmodified network responses and an isolated test save.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { collect } from './browser.mjs';

const local = process.argv[2] === '--local';
const site = new URL(local ? 'http://127.0.0.1:8914/' : 'https://noclip1996.vercel.app/');
const dir = new URL(local ? '../.stage/preview/' : '../.stage/live/', import.meta.url);
mkdirSync(dir, { recursive: true });
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync(chrome) ? chrome : undefined),
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--disable-logging'],
});
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
page.setDefaultTimeout(35000);
const errors = [], files = new Map();
const issue = text => { errors.push(text); console.error(text); };
page.on('dialog', dialog => dialog.accept());
page.on('pageerror', err => issue(err.message));
page.on('console', msg => { if (msg.type() === 'error') issue(msg.text()); });
page.on('requestfailed', req => issue(req.url() + ' ' + req.failure()?.errorText));
page.on('request', req => {
  if (!['GET', 'HEAD'].includes(req.method()) || new URL(req.url()).pathname.startsWith('/api/')) {
    issue('Unexpected network request ' + req.url());
  }
});
const normalize = value => value.replaceAll('\r\n', '\n');
page.on('response', response => {
  const url = new URL(response.url());
  if (response.status() >= 400) issue(response.status() + ' ' + url);
  if (url.origin !== site.origin) return;
  const path = url.pathname.slice(1) || 'index.html';
  if (files.has(path) || !/^(index\.html|style\.css|(src|noclip-growth)\/[\w/-]+\.(js|css))$/.test(path)) return;
  const expected = readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
  files.set(path, response.text().then(text => {
    if (normalize(text) !== normalize(expected)) issue('Different version of ' + path);
  }).catch(error => issue(path + ' ' + error.message)));
});
const shot = async name => page.screenshot({ path: fileURLToPath(new URL(name + '.jpg', dir)), quality: 90 });
const press = key => page.keyboard.press(key);
const wait = fn => page.waitForFunction(fn);
const hud = () => page.waitForSelector('#hud:visible');
const boot = async () => {
  await wait(() => window.__booted);
  assert.equal(await page.evaluate(() => !!window.__noclip), false);
};
try {
  const response = await page.goto(site.href);
  assert.equal(response.status(), 200);
  assert.equal(page.url(), site.href);
  console.log(site.href, response.status(), response.headers()['x-vercel-id'] || 'local');
  await boot();
  await Promise.all(files.values());
  for (const path of ['index.html', 'style.css', 'src/main.js', 'src/core/edition.js', 'noclip-growth/session.js']) {
    assert.ok(files.has(path), 'Missing ' + path);
  }
  assert.deepEqual(errors, []);
  console.log(files.size, 'loaded HTML, JS and CSS files match this checkout');
  await shot('title');
  await page.click('[data-action=lab]');
  assert.equal(await page.locator('[data-tabid=online]').count(), 0);
  for (const tab of ['skills', 'contracts', 'crew', 'home']) {
    await page.click('[data-tabid=' + tab + ']');
    assert.ok((await page.locator('#growth article').innerText()).length > 4);
  }
  await page.click('[data-do=start]');
  await press('Enter');
  await hud();
  await page.keyboard.down('w');
  await page.waitForTimeout(1400);
  await page.keyboard.up('w');
  await page.waitForTimeout(1600);
  await shot('game');
  await press('Escape');
  await page.waitForSelector('#screen-pause:visible');
  await page.click('#btn-resume');
  await wait(() => document.pointerLockElement?.id === 'game');
  await press('f');
  await press('v');
  await press('Escape');
  await page.waitForSelector('#screen-pause:visible');
  await page.reload();
  await boot();
  await page.click('[data-do=resume]');
  await hud();
  await press('Escape');
  await page.click('#btn-quit');
  await page.waitForSelector('#screen-title:visible');
  console.log('Channel 04 · menu, play, pause, pointer lock, reload and recovery passed');

  await Promise.all([page.waitForURL(url => url.searchParams.has('classic')), page.click('#edition-switch')]);
  await boot();
  assert.equal(await page.locator('[data-action=lab]').count(), 0);
  await page.click('#btn-start');
  await page.click('[data-yn=yes]');
  await hud();
  await page.waitForTimeout(2500);
  await shot('classic');
  console.log('Classic · edition switch and new tape passed');

  await page.goto(site.href + '?test&seed=1996');
  await wait(() => window.__booted && window.__noclip?.game.growth.v.test);
  await page.click('[data-action=lab]');
  await page.click('[data-do=start]');
  await wait(() => __noclip.game.mode === 'playing');
  await page.evaluate(collect, 'tape');
  await page.evaluate(collect, 'fuse');
  await page.evaluate(() => { __noclip.entity.active = true; __noclip.caught(1); });
  await page.waitForSelector('[data-buy=noise]');
  await shot('report');
  await page.click('[data-buy=noise]');
  await wait(() => __noclip.game.growth.p.upgrades.noise === 1);
  await press('r');
  await wait(() => __noclip.game.mode === 'playing');
  assert.equal(await page.evaluate(() => __noclip.game.player.mods.noise), .97);
  for (const item of ['fuse', 'fuse', 'fuse', 'exit']) await page.evaluate(collect, item);
  await wait(() => __noclip.game.growth.r?.outcome === 'escape');
  await page.reload();
  await wait(() => window.__booted);
  assert.deepEqual(await page.evaluate(() => {
    const p = __noclip.game.growth.p;
    return [p.history.length, p.progress.unlocked, p.upgrades.noise];
  }), [2, 1, 1]);
  await Promise.all(files.values());
  assert.deepEqual(errors, []);
  console.log('Test save · loss, purchase, retry, escape and saved progress passed');
  console.log(files.size, 'files matched, zero errors ·', fileURLToPath(dir));
} catch (error) {
  await shot('failure').catch(() => {});
  throw error;
} finally {
  await browser.close();
}
