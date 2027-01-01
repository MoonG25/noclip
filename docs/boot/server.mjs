// Playwright의 route()는 브라우저 캐시를 끈다. 캐시 검증과 장애 주입은 HTTP 서버에서 한다.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { once } from 'node:events';

const { headers } = JSON.parse(readFileSync('vercel.json'));
const manifest = JSON.parse(readFileSync('dist/version.json'));
const mime = {
  html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json',
  jpg: 'image/jpeg', svg: 'image/svg+xml', wav: 'audio/wav', woff2: 'font/woff2', woff: 'font/woff',
};

export async function serve(scenario) {
  const requests = [];
  const { js, css, version } = manifest;
  let pages = 0, tries = 0;
  const server = createServer(async (req, res) => {
    const path = req.url.split('?')[0];
    const key = path === '/' ? '/index.html' : path;
    requests.push(req.url);
    const rule = headers.find((h) => new RegExp('^' + h.source + '$').test(path));
    for (const { key, value } of rule?.headers ?? []) res.setHeader(key, value);
    res.setHeader('Content-Type', mime[key.split('.').pop()] || 'application/octet-stream');
    if (!/^\/[\w./-]+$/.test(key) || key.includes('..')) return res.writeHead(404).end();
    let data;
    try { data = readFileSync('dist' + key); }
    catch { return res.writeHead(404).end(); }
    if (key === '/index.html') {
      pages++;
      if (scenario === 'legacy') {
        data = data.toString().replace(/<script>[^]*?<\/script>/, '<script type="module" src="src/main.js"></script>');
      }
      if ((scenario === 'upgrade' && pages === 1) || ['conflict', 'noStorage'].includes(scenario)) {
        data = data.toString().replace(version, 'old-release').replace(js, '/static/game-old.js');
      }
    }
    if (path === js) {
      tries++;
      if (scenario === 'offline') await delay(350);
      if ((scenario === 'transient' && tries === 1) || (scenario === 'manual' && pages === 1) || scenario === 'offline' ||
          scenario === 'down' || scenario === 'missing') return res.writeHead(503).end();
      if (scenario === 'init') return res.end('export function start(){ throw Error("init") }');
      if (scenario === 'slow') await delay(1200);
      // 첫 모듈이 두 번째 요청 도중 도착해도 시간 초과 파일은 JS여야 한다.
      if (scenario === 'stall') await delay(tries === 1 ? 1250 : 1800);
      if (scenario === 'late' && tries === 1) await delay(1800);
    }
    if (scenario === 'css' && path === css) return res.writeHead(404).end();
    if (scenario === 'down' && path === '/version.json') return res.writeHead(503).end();
    res.end(data);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    ...manifest, requests, url: 'http://127.0.0.1:' + server.address().port + '/',
    count: (path) => requests.filter((r) => r.split('?')[0] === path).length,
    pages: () => pages,
    close() { server.close(); server.closeAllConnections(); },
  };
}
