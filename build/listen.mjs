// Local production build only. No user directory, network dependencies or microphone.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
const types={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',json:'application/json',
  wav:'audio/wav',jpg:'image/jpeg',svg:'image/svg+xml',woff2:'font/woff2',woff:'font/woff',txt:'text/plain'};
const server=createServer(async(req,res)=>{
  const path=req.url.split('?')[0];
  const key=path==='/'?'/index.html':path;
  if (!/^\/[\w./-]+$/.test(key)||key.includes('..')) return res.writeHead(404).end();
  try {
    const body=await readFile(new URL('../dist'+key,import.meta.url));
    res.writeHead(200,{'Content-Type':types[key.split('.').pop()]||'application/octet-stream','Cache-Control':'no-cache'});
    res.end(body);
  } catch {res.writeHead(404).end();}
});
server.listen(Number(process.env.NOCLIP_AUDIO_PORT||0),'127.0.0.1',()=>{
  const url='http://127.0.0.1:'+server.address().port+'/';
  console.log('NOCLIP  /  Natural Foley\n'+url+'\nCtrl+C to close.');
  if(process.argv.includes('--open') && process.platform==='win32')
    spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true,stdio:'ignore'});
});
