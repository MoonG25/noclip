import { elevation, openings } from './levels.js';

const side = [-1,1];
const slate=0x6e7380, lime=0xbdb097, ash=0x827a69, bronze=0xc59856, iron=0x342f2a;

// Straight lengths between embrasures are structural, including their merlons.
// Each crenel is wide enough to see the opposite wing while crouching behind stone.
function curtain(m,f,x,z,X,Z){
  const vertical=x===X, len=vertical?Z-z:X-x;
  const box=(u,w,d)=>({x:vertical?x:x+u,z:vertical?z+u:z,w:vertical?d:w,d:vertical?w:d,f});
  const sill=box(len/2,len,.44);
  m.block(f,sill);
  m.solid(sill,0,.92,'parapet');
  m.parapets.push({...sill,vertical,merlon:false});
  const count=Math.round(len/2);
  for(let i=0;i<count;i++){
    const block=box((i+.5)*len/count,.9,.46);
    m.solid(block,.92,1.78,'parapet');
    m.parapets.push({...block,vertical,merlon:true});
  }
}

export function highWard(m){
  m.parapets=[];
  for(const f of [1,-3]){
    for(const [l,r,t,b] of openings[f]){
      const aperture={f,x:(l+r)/2,z:(t+b)/2,w:r-l,d:b-t};
      m.block(f,aperture);
      m.holes.push([l,r,t,b,elevation(f)-.08]);
      m.wall(f,l,t,l,b,'gallery');
      if(r<41) m.wall(f,r,t,r,b,'gallery');
      if(t!==35.45) m.wall(f,l,t,r,t,'gallery');
      m.wall(f,l,b,b===35.45?40.55:r,b,'gallery');
    }
  }
  for(const f of [-3,-4,-5,-6]){
    const wall=(...a)=>m.wall(f,...a);
    const cut=(...a)=>m.partition(f,...a);
    const lights=(upright,axis,start,end,windows)=>{
      const put=(a,b,k)=>upright?wall(axis,a,axis,b,k):wall(a,axis,b,axis,k);
      let last=start;
      for(const [a,b] of windows){
        if(last<a) put(last,a);
        put(a,b,'glass');
        last=b;
      }
      if(last<end)put(last,end);
    };
    const battlement=(...args)=>curtain(m,f,...args);
    if(f===-3 || f===-4){
      lights(false,2,2,42,[[4,6],[17,19],[26,28],[35,37]]);
      for(const x of [2,42])lights(true,x,2,16,[[4,6],[9,11]]);
    }
    if(f===-3){
      lights(true,2,16,42,[[21,22.8],[28,30],[35,37]]);
      lights(true,42,16,42,[[18,20],[26,28],[33,39]]);
      lights(false,42,2,16,[[4.8,7.2],[9.8,12.2]]);
      lights(false,42,28,42,[[33.8,36.2],[37.8,40.2]]);
      // The low roof between the two wings is a leaded open terrace.
      battlement(16,42,28,42);
      battlement(16,28,28,28);
      for(const x of [16,28]){
        lights(true,x,16,28,[[16.4,19.6],[20.4,23.6],[24.4,27.6]]);
        cut(true,x,28,42,[[29,31.5],[37.5,40]]);
      }
      lights(false,16,16,28,[[16.4,19.6],[20.4,23.6],[24.4,27.6]]);
    }
    if(f===-4) lights(false,16,2,42,[[5,7],[10,12],[16.5,19],[21,23],[25,27.5],[31,33],[37,39]]);
    if(f===-5){
      for(const x of [2,36]){
        lights(false,2,x,x+6,[[x+2.55,x+3.45]]);
        cut(false,8,x,x+6,[[x+2,x+4]]);
        lights(true,x,2,8,[[4.35,5.65]]);
        lights(true,x+6,2,8,[[4.35,5.65]]);
      }
      for(const x of [2,42]) battlement(x,8,x,16);
      battlement(8,2,36,2);
      battlement(2,16,42,16);
      // The belfry needs a load path, but leave the south arcade open.
      for(const x of [16,28])cut(true,x,2,14,[[4.4,6.8],[9,11.5]]);
      for(const x of [16,20,24,28]){
        const post={x,z:15.47,w:.56,d:.56,f};
        m.block(f,post);
        m.solid(post,0,3.84,'wall');
      }
      const rope={x:22,z:8,w:.75,d:.75,f};
      m.block(f,rope);
      m.holes.push([21.72,22.28,7.72,8.28,19.92]);
    }
    if(f===-6){
      lights(false,2,16,28,[[20.3,23.7]]);
      for(const x of [16,28])lights(true,x,2,16,[[5,7.5],[10,12.5]]);
      for(const [l,r] of [[16,17],[19,20],[24,25],[27,28]])wall(l,16,r,16);
      for(const [l,r] of [[17,19],[20,24],[25,27]]){
        const rail={x:(l+r)/2,z:16,w:r-l,d:.3,f};
        m.block(f,rail);m.solid(rail,0,l===20?.12:.36,'parapet');
        if(l!==20)m.solid(rail,1,1.06,'rail');
      }
      const bell={x:22,z:8,w:3.36,d:2.82,f};
      m.block(f,bell);m.solid(bell,.45,3.84,'bell');
      m.solid({x:22,z:8,f:-5,w:.076,d:.076},.45,4.45,'rope');
    }
  }
}

export function ramparts({map,place:b,glow,halo,shade}){
  for(const {x,z,w,d,f,merlon,vertical} of map.parapets){
    const y=elevation(f)+(merlon?.92:0);
    const h=merlon?.86:.92;
    b(x,y+h/2,z,w,h,d,merlon?lime:ash,'stone');
    if(!merlon) {
      // Cut a throat on the soffit of the projecting weathering. The cap
      // and the two lips leave a real air gap beside the rough curtain.
      b(x,y+h-.044,z,w+.126,.094,d+.126,0x99998c,'stone');
      for(const t of side) {
        const u=vertical?w:d;
        b(x+(vertical?t*(u/2+.052):0),y+h-.107,z+(vertical?0:t*(u/2+.052)),
          vertical?.022:w+.126,.033,vertical?d+.126:.022,0x716e62,'stone');
      }
    } else b(x,y+h-.06,z,w+.065,.126,d+.065,0xc1b497,'stone');
    if(merlon){
      for(const t of side)b(x+(vertical?t*.23:0),y+.15,z+(vertical?0:t*.23),
        vertical?.09:.89,.275,vertical?.89:.09,0x90856f,'stone');
    }else{
      b(x,y+.12,z,w+.14,.24,d+.14,slate,'stone');
    }
  }
  for(const x of [16,20,24,28]){
    b(x,17.92,15.47,.56,3.84,.56,ash,'stone');
    for(const [y,w] of [[16.15,.74],[19.22,.68],[19.46,.89],[19.69,1.13]])
      b(x,y,15.47,w,.24,.74,lime,'stone');
  }
  for(const [x,w] of [[18,2],[22,4],[26,2]]){
    if(x===22){
      b(x,20.06,16,w,.12,.28,ash,'stone');
      for(const u of [-1.65,-1,-.35,.35,1,1.65]){
        b(x+u,21.75,16,.035,3.5,.035,iron,'column');
        for(const h of [20.25,22.42])b(x+u,h,16,.057,.087,.057,bronze,'column');
      }
    } else {
    b(x,20.18,16,w,.36,.46,ash,'stone');
    b(x,20.39,16,w,.11,.64,lime,'stone');
    b(x,21.03,16,w,.06,.06,iron);
    for(let u=-w/2+.25;u<w/2;u+=.5)b(x+u,20.71,16,.028,.6,.028,iron,'column');
    }
    for(const t of side){
      b(x+t*w*.5,21.75,16,.21,3.5,.68,ash,'stone');
      for(let j=0;j<7;j++)b(x+t*w*.5,20.25+j*.5,16,.31,.477,.7,lime,'stone');
    }
    b(x,23.55,16,w,.58,.68,ash,'stone');
  }
  for(const [x,z,y] of [[5,6.8,16],[39,6.8,16],[15.6,13,16],[28.5,13,16],[22,3,16],
    [20.4,14.8,20],[23.6,14.8,20],[22,3,20],[17,9,20],[27,9,20],[18,30,8],[26,30,8],[22,41,8]]){
    const h=y+1.54;
    b(x,y+.64,z,.085,1.28,.085,iron,'column');
    b(x,y+.1,z,.34,.2,.34,iron,'column');
    b(x,h,z,.18,.42,.18,0xf5be70,'shade');
    for(const t of side){
      b(x,h+t*.24,z,.33,.085,.33,bronze,'column');
      for(const a of side)b(x+t*.1,h,z+a*.1,.023,.44,.023,iron);
    }
    b(x,h+.35,z,.087,.14,.087,bronze,'ball');
    shade(x,y+.01,z,.8,.8);
    halo(x,h,z,1.45);
    glow(x,h,z,13,0xffbf73,4.8);
  }
}
