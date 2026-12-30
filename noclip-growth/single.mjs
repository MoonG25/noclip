// Build an offline, single-file copy from the isolated static site. No external bundler.
import {posix,resolve} from 'node:path';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
export function bundle(base,out) {
 const file=name=>readFileSync(resolve(base,name));
 const utf=name=>file(name).toString();
 const data=(type,b)=>'data:'+type+';base64,'+Buffer.from(b).toString('base64');
 const img=path=>data(path.endsWith('.svg')?'image/svg+xml':'image/jpeg',file(path));
 const link=name=>'game/'+name;
 const imports={three:data('text/javascript',file('assets/three/build/three.module.min.js'))};
 const covers=[0,1,2,3].map(i=>img('assets/tape-'+i+'.jpg'));
 imports['game/covers']=data('text/javascript','export default '+JSON.stringify(covers));
 function include(name){
   const source=utf(name);
   const js=source
     .replace(/(\bfrom\s*|\bimport\s*\(?\s*)(["'])(\.\.?\/[^'"]+\.js)\2/g,
       (_,prefix,quote,rel)=>prefix+quote+link(posix.normalize(posix.join(posix.dirname(name),rel)))+quote)
     .replace(/new URL\(['"](?:\.\.\/)+(assets\/[^'"]+)['"],\s*import\.meta\.url\)/g,
       (_,asset)=>'new URL("'+img(asset)+'")')
     .replace(/assets\/tape-'\+([^'+]+)\+'\.jpg/g,(_,i)=>"'+embeddedCovers["+i+"]+'")
     .replace(/assets\/(?:tape-\d\.jpg|horror\/wordmark\.svg)/g,img);
   const key=name.startsWith('assets/three/examples/jsm/')?name.replace('assets/three/examples/jsm/','three/addons/'):link(name);
   imports[key]=data('text/javascript',(js.includes('embeddedCovers')?"import embeddedCovers from 'game/covers';\n":'')+js);
 }
 function walk(d){
   for(const ent of readdirSync(resolve(base,d),{withFileTypes:true})){
     const name=d+'/'+ent.name;
     if(ent.isDirectory())walk(name);
     else if(name.endsWith('.js'))include(name);
   }
 }
 for(const d of ['src','noclip-growth','assets/three/examples/jsm'])walk(d);
 const page=utf('index.html')
   .replace(/<link rel="modulepreload".*?>/g,'')
   .replace(/<link [^>]*fonts\.(googleapis|gstatic)\.com[^>]*>/g,'')
   .replace(/<link rel="stylesheet" href="([^"]+)"[^>]*>/g,(_,name)=>'<style>'+utf(name)
     .replace("@import url('./terminal.css');",()=>utf('noclip-growth/terminal.css'))+'</style>')
   .replace(/favicon\.svg|assets\/horror\/wordmark\.svg/g,img)
   .replace(/<script type="importmap">[\s\S]*?<\/script>/,()=>'<script type="importmap">'+JSON.stringify({imports})+'</script>')
   .replace(/<script type="module" src="src\/main.js"[^>]*><\/script>/,
     '<script type="module">import "game/src/main.js";</script>')
   .replace('</html>','<!-- Three.js\n'+utf('assets/three/LICENSE')+'\n-->\n</html>');
 if(!page.includes('game/src/main.js')||!page.includes('offline-edition'))throw Error('Offline template missing');
 writeFileSync(out,page);
 console.log(out);
}
