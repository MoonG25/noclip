import { elevation } from './levels.js';

// Recess the glass on the dry side of the wall. Keep the walking face in
// place. The chapel and south front have a separate continuous stone skin.
function outward({x,z,w,d,f}) {
  if (w>d) {
    if (z===2) return -1;
    if (z===16) return 1;
  } else {
    if (x===2) return 1;
    if (x===42 && z<30) return -1;
    if (f===-6 || (f===-3 && z>16 && z<28)) return x===16 ? -1 : 1;
  }
  return 0;
}

// The four sides of each opening are also its sight/torch occluders. All
// extra thickness is on the inaccessible side of a continuous wall.
export function planReveals(m) {
  m.reveals=[];
  function add(box,low,high,tint,type) {
    m.solid(box,low,high,type);
    m.reveals.push({...box,y:elevation(box.f)+(low+high)/2,h:high-low,tint,type});
  }
  for(const wall of m.walls){
    const {x,z,f,w,d,k}=wall;
    if(k!=='glass'||f>-3) continue;
    const sign=outward(wall);
    if(!sign)continue;
    const len=Math.max(w,d), deep=f<=-5, depth=deep?.47:.26;
    const base=(u,width,extra=0)=>{
      const v=sign*(.11+(depth+extra)/2);
      return d>w ? {x:x-v,z:z+u,f,w:depth+extra,d:width}
                 : {x:x+u,z:z+v,f,w:width,d:depth+extra};
    };
    const tone=deep?0xa0937a:0xbba784;
    add(base(0,len+.4),.0,1.05,0x908571,'sill');
    add(base(0,len+.4),3.2,3.84,0x9e9079,'glassTop');
    for(const t of [-1,1]) add(base(t*(len/2+.10),.20),1.05,3.2,tone,'jamb');
    add(base(0,len+.52,.065),.91,1.048,tone,'sill');
    add(base(0,len+.62,.082),3.31,3.44,0xc7b793,'glassTop');
  }

  // The arcaded bell-room bears on the two central piers and the wing
  // returns. The upper bay is slightly narrower than the old bay below.
  for(const x of [20,24]) {
    add({x,z:16.36,w:.68,d:.50,f:-3},0,4,0x95836e,'wall');
    add({x,z:16.32,w:.56,d:.42,f:-4},0,4,0x9b8b74,'wall');
    for (const [f,w,z] of [[-3,.76,16.39],[-4,.72,16.36]]) {
      add({x,z,w,d:(z-16.11)*2,f},3.59,3.85,0xb8a484,'wall');
    }
  }
}

export function reveals({map,place,wallFrame}) {
  for(const {x,y,z,w,h,d,tint} of map.reveals)
    place(x,y,z,w,h,d,tint,'stone');
  for(const wall of map.walls){
    if(wall.k!=='glass'||wall.f>-3)continue;
    const sign=outward(wall);
    if(!sign)continue;
    const {put,len}=wallFrame(wall), tall=wall.f<=-5;
    const depth=tall?.58:.37;
    // A worn stop under the drip and a plain internal chamfer. None of the
    // applied mouldings intrudes into the light itself.
    for(const t of [-1,1]){
      const u=t*(len/2+.109);
      put(u,3.18,sign*(depth+.025),.18,.265,.092,0xbaa381);
      put(u,2.125,-sign*.151,.156,2.11,.046,tall?0x97866e:0xb8a884,'stone');
      for(const y of [1.16,3.064])
        put(u,y,-sign*.153,.202,.111,.086,0xbdae95,'flagstone');
    }
  }
}
