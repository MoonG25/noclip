import http from 'node:http';
import { readFile } from 'node:fs/promises';
const types = {
  wav: 'audio/wav',
  js: 'text/javascript',
  css: 'text/css',
  html: 'text/html',
  jpg: 'image/jpeg',
  svg: 'image/svg+xml',
  woff2: 'font/woff2',
  woff: 'font/woff',
};
const port = Number(process.argv[2] || 8765);
http
  .createServer(async (req, res) => {
    let path = req.url.split('?')[0].slice(1) || 'index.html';
    if (
      path.includes('..') ||
      !/^(index\.html|style\.css|favicon\.svg|og\.jpg|(src|assets)\/[\w/.-]+\.(js|css|jpg|svg|wav)|node_modules\/three\/[\w/.-]+\.js|node_modules\/@fontsource\/[\w/.-]+\.(css|woff2?))$/.test(path)
    ) {
      res.writeHead(404).end();
      return;
    }
    try {
      const data = await readFile(path);
      res.setHeader('Content-Type', types[path.split('.').pop()] + '; charset=utf-8');
      res.end(data);
    } catch {
      res.writeHead(404).end();
    }
  })
  .listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port));
