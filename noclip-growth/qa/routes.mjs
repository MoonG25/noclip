import {Texture} from 'three';
import {MaterialLibrary} from '../../src/render/materials.js';
import {Level} from '../../src/world/level.js';
import {LEVELS} from '../../src/data/levels/index.js';
import {placeTape} from '../../src/horror/recording.js';
import {available,defaults as jobs} from '../contracts/rules.js';
import {preview,levels,conditions,defaults as risk} from '../risk/rules.js';
import {deepTheme} from '../mastery/rules.js';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
const size=Number(process.argv[2]||100),profile={archive:[0,1,2,3],...jobs(),...risk()};
const tex=new Texture(),results=[];
function verify(level,seed,l){
 placeTape(l,l.tex);
 const grid=l.grid;
 const reach=grid.distances(l.layout.spawn);
 assert(!reach.includes(-1),'isolated cell');
 const goals=l.items.filter(it=>it.type===l.theme.goal?.item);
 assert.equal(goals.length,level===2?0:3);
 const notes=l.items.filter(it=>it.type==='note');
 const tape=l.items.find(it=>it.type==='tape');
 assert(tape && notes.length>=2);
 // Search continuous paths on a 25 cm lattice. Collision-test both ends and edge midpoint.
 const w=grid.width*4,h=grid.depth*4,seen=new Uint8Array(w*h),queue=new Int32Array(w*h);
 queue[0]=grid.centerZ(l.layout.spawn)*4*w+grid.centerX(l.layout.spawn)*4;
 seen[queue[0]]=1;
 let end=1;
 for(let j=0;j<end;j++){
  const x=queue[j]%w,z=Math.floor(queue[j]/w);
  for(let d=0;d<4;d++){
   const dx=d===0?1:d===1?-1:0,dz=d===2?1:d===3?-1:0;
   const nx=(x+dx+w)%w,nz=(z+dz+h)%h,k=nx+nz*w;
   if(seen[k]||(!grid.wrap&&(nx===0||nz===0)))continue;
   if(l.hitsCollider(nx/4,nz/4,.32)){seen[k]=2;continue}
   if(l.hitsCollider(((x+dx*.5+w)%w)/4,((z+dz*.5+h)%h)/4,.32))continue;
   queue[end++]=k;seen[k]=1;
  }
 }
 for(const o of [l.exit,...goals,...notes,tape]){
  const r=o===l.exit?(l.wrap?.84:1.65):2.35;
  let ok=false;
  for(let z=Math.floor((o.z-r)*4);z<=4*(o.z+r)&&!ok;z++)for(let x=Math.floor((o.x-r)*4);x<=4*(o.x+r);x++){
   if(seen[((z+h)%h)*w+(x+w)%w]===1&&Math.hypot(x/4-o.x,z/4-o.z)<r&&l.lineOfSight(x/4,z/4,o.x,o.z)){ok=true;break}
  }
  assert(ok,'blocked '+o.type+' '+level+' '+seed);
 }
 let count=0;
 const c={roomCount:l.rooms.length,noteCount:notes.length,hasTape:!!tape,hasWater:l.layout.water.includes(1),torch:'eco'};
 for(let id=201;id<=210;id++){
   const offers=available(profile,level,{...c,survivor:id});
   assert(offers.some(o=>o.id==='quiet')&&offers.some(o=>o.id==='survey'));
   if(level===2)assert(!offers.some(o=>['hound','research','complete'].includes(o.id)));
   assert(!offers.some(o=>o.id==='complete')||notes.length<=8);
   count+=offers.length;
 }
 return count;
}
for(let i=0;i<5;i++){
 const level=i===4?3:i,theme=structuredClone(LEVELS[level]);
 if(i===4)deepTheme(theme);
 const output={level:i===4?'B314':level,seeds:0,contracts:0,variants:0};results.push(output);
 for(let seed=1;seed<=size;seed++){
   const l=new Level(theme,seed,new MaterialLibrary({get:()=>tex}));
   try{
    output.contracts+=verify(level,seed,l);
    for(const difficulty of Object.keys(levels))for(let flags=0;flags<64;flags++){
      Object.assign(profile.risk,{difficulty,flags:Object.keys(conditions).filter((_,bit)=>flags&(1<<bit))});
      const rules=preview(profile,level);
      assert(rules.risk<=500&&rules.risk>=80);
      if(level===2)assert(!rules.flags.some(f=>['elite','dual','sealed'].includes(f)));
      output.variants++;
    }
    output.seeds++;
   }finally{l.dispose()}
 }
 console.log(output);
}
if(size===100)writeFileSync(new URL('./routes.json',import.meta.url),JSON.stringify(results,null,2));
