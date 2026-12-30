// NOCLIP Growth · 개발 서버 경쟁 규칙. 로컬 지갑의 금액이나 점수를 받지 않는다.
import { Texture } from 'three';
import { MaterialLibrary } from '../../src/render/materials.js';
import { LEVELS } from '../../src/data/levels/index.js';
import { Level } from '../../src/world/level.js';

export function verify(t,{trace,outcome},elapsed) {
  if (!Array.isArray(trace) || trace.length<2 || trace.length>36000 ||
      !['death','escape'].includes(outcome) || (t.level===2 && outcome==='death')) return;
  const textures=new Map();
  const lv=new Level(LEVELS[t.level],t.seed,new MaterialLibrary({
    get(k) { if (!textures.has(k)) textures.set(k,new Texture()); return textures.get(k); }
  }));
  try {
    const g=lv.grid, exit=lv.exit, goals=lv.items.filter(it=>it.type===lv.theme.goal?.item);
    const cells=new Set([lv.layout.spawn]);
    let px=g.centerX(lv.layout.spawn), pz=g.centerZ(lv.layout.spawn), last=0, count=0;
    for (const row of trace) {
      if (!Array.isArray(row) || row.length!==4 || !row.every(Number.isFinite)) return;
      const [time,x,z,have]=row;
      if (x<0 || z<0 || x>=g.width || z>=g.depth || time<last || time-last>1 || time>elapsed/1000+1 ||
          g.distance(px,pz,x,z)>(t.original?5.2:10)*(time-last)+.09 ||
          !g.lineOfSight(px,pz,x,z) || lv.hitsCollider(x,z,.21)) return;
      if (have!==count) {
        if (have!==count+1) return;
        const index=goals.findIndex(it=>g.distance(it.x,it.z,x,z)<=3.8 && g.lineOfSight(x,z,it.x,it.z));
        if (index<0) return;
        goals.splice(index,1);
        count++;
      }
      last=time; px=x; pz=z;
      cells.add(g.cellAt(x,z));
    }
    if (last<1 || cells.size<=1 || (outcome==='escape' &&
      (goals.length || g.distance(px,pz,exit.x,exit.z)>(g.wrap?.88:1.73)))) return;
    return {seconds:+last.toFixed(2),score:(cells.size-1)*10+count*200+(outcome==='escape'?1000:0),outcome};
  } finally { lv.dispose(); for (const tex of textures.values()) tex.dispose(); }
}
