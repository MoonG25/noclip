// Emit a self-contained static desktop-browser edition from the live checkout.
// Each invocation writes to a new directory. No user data, tests or server code.
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,readdirSync,existsSync} from 'node:fs';
import {resolve,dirname,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {bundle} from './single.mjs';
const dir=dirname(fileURLToPath(import.meta.url)),root=resolve(dir,'..');
const temp=resolve(dir,'.stage');
mkdirSync(temp,{recursive:true});
const target=mkdtempSync(resolve(temp,'site-'));
const three=[dir,root].map(f=>resolve(f,'node_modules/three')).find(p=>existsSync(p));
function emit(name,body){
  const dest=resolve(target,name);
  if(relative(target,dest).startsWith('..'))throw Error(name);
  mkdirSync(dirname(dest),{recursive:true});writeFileSync(dest,body);
}
function include(name,source=resolve(root,name)){
  let data=readFileSync(source);
  if(name==='index.html'){
    data=data.toString().replace(/<link [^>]*fonts\.(googleapis|gstatic)\.com[^>]*>/g,'');
    if(three)data=data.replaceAll('https://cdn.jsdelivr.net/npm/three@0.160.0/','./assets/three/');
  }
  emit(name,data);
}
function tree(folder,base,allowed) {
  for(const d of readdirSync(base,{withFileTypes:true})){
    if(!/^[a-z0-9][\w.-]*$/i.test(d.name)||['node_modules','qa','shots','__tests__'].includes(d.name))continue;
    const name=folder+'/'+d.name,abs=resolve(base,d.name);
    if(d.isDirectory())tree(name,abs,allowed);
    else if(d.isFile()&&!/\.test\./.test(name)&&allowed.test(name))include(name,abs);
  }
}
for(const f of ['index.html','style.css','favicon.svg','og.jpg'])include(f);
for(const d of ['src','assets'])tree(d,resolve(root,d),/\.(js|css|jpg|svg)$/);
tree('noclip-growth',dir,/\.(js|css)$/);
if(three){
  for(const f of ['build/three.module.min.js','LICENSE'])include('assets/three/'+f,resolve(three,f));
  tree('assets/three/examples/jsm',resolve(three,'examples/jsm'),/\/BufferGeometryUtils\.js$/);
}
console.log(target);
if(three)bundle(target,resolve(temp,'NOCLIP-Ch04.html'));
