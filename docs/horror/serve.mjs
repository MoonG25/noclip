import http from 'node:http';
import { readFile } from 'node:fs/promises';
const types = { js: 'text/javascript', css: 'text/css', html: 'text/html', jpg: 'image/jpeg', svg: 'image/svg+xml' };
const port = Number(process.argv.slice(2).find(arg => /^\d+$/.test(arg)) || 8765);
const api = process.argv.includes('--offline') ? null :
  (await import('../../noclip-growth/online/server.mjs')).createAPI('noclip-growth/.private');
http
  .createServer(async (req, res) => {
    let path = req.url.split('?')[0].slice(1) || 'index.html';
    if (api && path.startsWith('api/')) {
      if (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host) return res.writeHead(403).end();
      return api(req, res);
    }
    if (
      path.includes('..') || path.includes('/.') ||
      !/^(index\.html|style\.css|favicon\.svg|og\.jpg|(src|assets|noclip-growth)\/[\w/.-]+\.(js|css|jpg|svg))$/.test(path)
    ) {
      res.writeHead(404).end();
      return;
    }
    try {
      if (process.argv.includes('--local-three')) path = path.replace(/^assets\/three\//, 'node_modules/three/');
      let data = await readFile(path);
      if (path === 'index.html') {
        data = data.toString();
        if (api) data = data.replace('<meta name="offline-edition" content="1">', '');
        if (process.argv.includes('--local-three')) {
          data = data.replaceAll('https://cdn.jsdelivr.net/npm/three@0.160.0/', '/assets/three/')
            .replace(/<link [^>]*fonts\.(googleapis|gstatic)\.com[^>]*>/g, '');
        }
      }
      res.setHeader('Content-Type', types[path.split('.').pop()] + '; charset=utf-8');
      res.end(data);
    } catch {
      res.writeHead(404).end();
    }
  })
  .listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port));
