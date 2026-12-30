import http from 'node:http';
import {readFileSync, existsSync} from 'node:fs';
import {resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const dir=dirname(fileURLToPath(import.meta.url)), root=resolve(dir,'..');
const local=existsSync(resolve(root,'node_modules/three/build/three.module.min.js')) ? root : dir;
const three=resolve(local,'node_modules/three');
const api=process.argv.includes('--offline') ? null : (await import('./online/server.mjs')).createAPI(resolve(dir,'.private'));
const types={html:'text/html',js:'text/javascript',css:'text/css',jpg:'image/jpeg',svg:'image/svg+xml'};
const server=http.createServer(async(req,res)=>{
  try{
    const path=req.url.split('?')[0].slice(1)||'index.html';
    if (path.startsWith('api/')) {
      if (!api) return res.writeHead(503).end();
      if (req.headers.origin && req.headers.origin!=='http://'+req.headers.host) return res.writeHead(403).end();
      return await api(req,res);
    }
    if (path.includes('..')||path.includes('/.')||!/^((assets|src|noclip-growth)\/[\w/.-]+\.(js|css|jpg|svg)|index\.html|style\.css|favicon\.svg|og\.jpg)$/.test(path)) return res.writeHead(404).end();
    const base=path.startsWith('assets/three/')?resolve(three,path.slice(13)):resolve(root,path);
    let body=readFileSync(base);
    if(path==='index.html'){
      body=body.toString();
      if(existsSync(three))body=body.replaceAll('https://cdn.jsdelivr.net/npm/three@0.160.0/','/assets/three/');
      if(api)body=body.replace('<meta name="offline-edition" content="1">','');
      else body=body.replace(/<link [^>]*fonts\.(googleapis|gstatic)\.com[^>]*>/g,'');
    }
    res.setHeader('Content-Type',types[path.split('.').pop()]+'; charset=utf-8');
    res.setHeader('Cache-Control','no-store');
    res.end(body);
  }catch(e){if(!res.headersSent)res.writeHead(e.code==='ENOENT'?404:500); res.end()}
});
server.listen(Number(process.env.PORT||process.argv.find(v=>/^\d+$/.test(v))||8914),'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port));
