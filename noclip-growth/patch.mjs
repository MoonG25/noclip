// Generate review artifacts for changes to the host project. Never apply a diff.
import {execFileSync,spawnSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {baseline,files} from './integration.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'});
const tracked=new Set(git('ls-files').trimEnd().split('\n'));
for(const [name,paths] of [['integration',files],['readme',['README.md']]]){
  const flags=['diff','--no-ext-diff','--no-color','--no-renames'];
  let diff=git(...flags,baseline,'--',...paths.filter(p=>tracked.has(p)));
  for(const p of paths.filter(p=>!tracked.has(p))){
    if(p!=='src/core/edition.js')throw Error('Unexpected path '+p);
    const result=spawnSync('git',[...flags,'--no-index','--','/dev/null',p],{cwd:root,encoding:'utf8'});
    if(result.status!==1)throw Error(result.stderr);
    diff+=result.stdout;
  }
  if(!diff.trim())throw Error('No diff for '+name);
  execFileSync('git',['apply','--reverse','--check','--whitespace=error','-'],{cwd:root,input:diff});
  writeFileSync(new URL(name+'.patch',import.meta.url),diff);
  console.log(name,'reverse check passed',diff.match(/^diff --git /gm).length,'files');
}
