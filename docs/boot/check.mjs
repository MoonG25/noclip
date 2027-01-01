import assert from 'node:assert/strict';
import { openBrowser, play, profile } from './play.mjs';
import { serve } from './server.mjs';

const name = process.argv[2] || 'chrome';
const browser = await openBrowser(name);
console.log(name, browser.version());
const failures = {
  missing: 'BOOT-001', css: 'BOOT-001', down: 'BOOT-001', manual: 'BOOT-001', offline: 'BOOT-002',
  conflict: 'BOOT-003', noStorage: 'BOOT-003', webgl: 'BOOT-004', init: 'BOOT-005', stall: 'BOOT-006',
};
const cases = ['cdn', 'cache', 'transient', 'upgrade', 'legacy', 'slow', 'late', ...Object.keys(failures)];
const chosen = process.argv.slice(3);

async function test(scenario) {
  const site = await serve(scenario);
  const page = await browser.newPage({
    viewport: { width: 960, height: 540 },
    storageState: {
      cookies: [],
      origins: [{
        origin: new URL(site.url).origin,
        localStorage: Object.entries(profile).map(([name, value]) => ({ name, value })),
      }],
    },
  });
  const errors = [], external = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (req) => {
    if (/^https?:/.test(req.url()) && !req.url().startsWith(site.url)) external.push(req.url());
  });
  page.on('console', (m) => {
    if (m.type() === 'error' && !failures[scenario] && m.text().includes('[NOCLIP]')) console.error(m.text());
  });
  try {
    if (scenario === 'cdn') await page.route(/^https:\/\//, (route) => route.abort('blockedbyclient'));
    await page.addInitScript((scenario) => {
      if (scenario === 'noStorage') Object.defineProperty(window, 'sessionStorage', {
        get() { throw Error('storage disabled'); },
      });
      if (scenario === 'webgl') {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (id, ...args) {
          return /webgl/.test(id) ? null : original.call(this, id, ...args);
        };
      }
      if (['stall', 'late'].includes(scenario)) {
        const timer = window.setTimeout;
        window.setTimeout = (fn, ms, ...args) => timer(fn, ms === 20000 ? 450 : ms, ...args);
      }
      let booted;
      window.starts = 0;
      Object.defineProperty(window, '__booted', {
        get() { return booted; },
        set(v) { if (v) window.starts++; booted = v; },
      });
    }, scenario);
    const query = scenario === 'cdn' ? '?test&seed=1996' : '?level=5&seed=1996#tape';
    const ready = async (url) => {
      if (scenario === 'offline') page.once('domcontentloaded', () => page.context().setOffline(true));
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.__booted || document.querySelector('#loading[role=alert]'));
      const diagnostic = await page.locator('#loading').textContent();
      const expected = failures[scenario];
      if (expected) {
        assert.ok(diagnostic.includes(expected), diagnostic);
        // 문서 로드 직후 연결을 끊으면 병렬로 요청한 JS와 CSS 중 어느 쪽이 먼저 실패해도 정상이다.
        const files = scenario === 'offline' ? [site.js, site.css] :
          scenario === 'css' ? [site.css] : expected === 'BOOT-003' ? ['/static/game-old.js'] : [site.js];
        const detail = await page.locator('#loading code').textContent();
        assert.ok(files.includes(detail.split(' · ').at(-1)), detail);
        assert.ok(await page.getByRole('button', { name: '다시 시도', exact: true }).isVisible());
      } else {
        assert.ok(await page.evaluate(() => window.__booted), diagnostic);
        assert.ok(await page.locator('#btn-start').isVisible());
      }
      if (['late', 'stall'].includes(scenario)) await page.waitForTimeout(1800);
      assert.equal(await page.evaluate(() => window.starts), expected ? 0 : 1);
      assert.deepEqual(await page.evaluate(() => ({ ...localStorage })), profile);
      assert.equal(page.url(), url);
    };

    await ready(site.url + query);
    if (scenario === 'legacy') assert.equal(site.count('/src/main.js'), 1);
    if (scenario === 'manual') {
      await page.getByRole('button', { name: '다시 시도', exact: true }).click();
      await page.waitForFunction(() => window.__booted);
      assert.equal(await page.evaluate(() => window.starts), 1);
      assert.deepEqual(await page.evaluate(() => ({ ...localStorage })), profile);
    }
    if (scenario === 'cache') {
      assert.equal(site.count(site.js), 1);
      assert.equal(site.count(site.css), 1);
      await ready(site.url + 'index.html' + query);
      assert.equal(site.count(site.js), 1, 'warm cache JS');
      assert.equal(site.count(site.css), 1, 'warm cache CSS');
    }
    if (scenario === 'cdn') {
      assert.equal(site.count(site.js), 1);
      await page.evaluate(async () => {
        for (const font of ['VT323', 'Oswald', 'Nanum Pen Script']) {
          if (!(await document.fonts.load('18px "' + font + '"', font.includes('Nanum') ? '가' : 'A')).length)
            throw Error('font: ' + font);
        }
      });
      console.log('levels', JSON.stringify(await play(page)));
    }
    if (['missing', 'down', 'transient', 'late', 'stall'].includes(scenario)) {
      assert.equal(site.count(site.js), 2);
      assert.ok(site.requests.some((r) => r.startsWith(site.js + '?retry=')));
    }
    if (scenario === 'css') assert.equal(site.count(site.css), 2);
    if (['webgl', 'init', 'slow'].includes(scenario)) assert.equal(site.count(site.js), 1);
    assert.equal(site.pages(), ['conflict', 'upgrade', 'cache', 'manual'].includes(scenario) ? 2 : 1);
    assert.equal(site.count('/version.json'), scenario === 'conflict' ? 2 :
      ['upgrade', 'noStorage', 'missing', 'css', 'down', 'stall', 'manual'].includes(scenario) ? 1 : 0);
    assert.deepEqual(external, []);
    assert.deepEqual(errors, []);
    console.log('PASS', scenario, failures[scenario] || 'started', 'HTML', site.pages(), 'JS', site.count(site.js));
  } catch (error) {
    console.error('FAIL', scenario, site.requests.filter((url) => !url.includes('woff')).slice(-16), errors);
    throw error;
  } finally {
    await page.close();
    site.close();
  }
}

try {
  for (const scenario of chosen.length ? chosen : cases) {
    assert.ok(cases.includes(scenario), scenario);
    await test(scenario);
  }
} finally {
  await browser.close();
}
