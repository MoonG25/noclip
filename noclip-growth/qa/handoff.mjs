// Validate current checkout and generated review artifacts without modifying root files.
import {readFileSync,existsSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {baseline,files} from '../integration.mjs';
import assert from 'node:assert/strict';
const dir=fileURLToPath(new URL('../',import.meta.url)),root=resolve(dir,'..');
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trimEnd();
const read=path=>readFileSync(path,'utf8').replaceAll('\r\n','\n').trimEnd();
const main=read(resolve(root,'README.md'));
assert(main.endsWith(git('show',baseline+':README.md').replaceAll('\r\n','\n')),'Legacy README must be preserved');
for(const [name,base] of [['README.md',dir],['README.md',root],['REPORT.md',dir]]){
 const links=[...read(resolve(base,name)).matchAll(/\]\((?!https?:|#)([^)]+)\)/g)];
 for(const [,href] of links)assert(existsSync(resolve(base,href.split('#')[0])),name+' missing '+href);
 console.log(base===root?'root':'growth',name,links.length,'internal links');
}
const ids=read(dir+'TRACE.md').split('\n').filter(row=>/^\| \d+ \|/.test(row)).map(row=>{
  assert(row.includes('원본 통합 완료'),row);
  return Number(row.split('|')[1]);
}).sort((a,b)=>a-b);
assert.deepEqual(ids,Array.from({length:190},(_,i)=>131+i));
for(const name of files)assert(existsSync(resolve(root,name)),name);
git('diff','--check',baseline,'--',...files,'README.md');
for(const name of ['integration','readme'])git('apply','--reverse','--check','noclip-growth/'+name+'.patch');
console.log('190 IDs, original README, project paths and applied patches checked');
writeFileSync(dir+'README.proposed.md',main+'\n');
