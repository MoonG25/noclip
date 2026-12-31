import http from 'node:http';
import { readFile } from 'node:fs/promises';
const types = {
  wav: 'audio/wav',
  js: 'text/javascript',
  css: 'text/css',
  html: 'text/html',
  jpg: 'image/jpeg',
  svg: 'image/svg+xml',
};
const port = Number(process.argv[2] || 8765);
http
  .createServer(async (req, res) => {
    let path = req.url.split('?')[0].slice(1) || 'index.html';
    if (
      path.includes('..') ||
      !/^(index\.html|style\.css|favicon\.svg|og\.jpg|(src|assets)\/[\w/.-]+\.(js|css|jpg|svg|wav))$/.test(path)
    ) {
      res.writeHead(404).end();
      return;
    }
    try {
      if (process.argv.includes('--local-three')) path = path.replace(/^assets\/three\//, 'node_modules/three/');
      let data = await readFile(path);
      if (path === 'index.html' && process.argv.includes('--local-three')) {
        data = data.toString().replaceAll('https://cdn.jsdelivr.net/npm/three@0.160.0/', '/assets/three/');
      }
      res.setHeader('Content-Type', types[path.split('.').pop()] + '; charset=utf-8');
      res.end(data);
    } catch {
      res.writeHead(404).end();
    }
  })
  .listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port));
