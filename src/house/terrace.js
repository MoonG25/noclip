import * as T from 'three';
import { RNG } from '../core/rng.js';
import { elevation } from './levels.js';

const sides=[-1,1], top=elevation(-3), pi=Math.PI;

// Flat opus sectile. Each ray is two stones with the bedding running in
// opposite directions. A dark setting bed shows through the open joints.
function pavement(face) {
  const rng=new RNG(2707), angle=pi/4;
  const p=(a,r,h=.012)=>[22+r*Math.sin(a),top+h,35-r*Math.cos(a)];
  const band=(a,b,r,R,c,h)=>{
    const light=rng.range(.83,1.19);
    face(p(a,r,h),p(b,r,h),p(b,R,h),p(a,R,h),c,
      [light*.86,light*.95,light,light*.98],a,r,(b-a)*R,R-r);
  };
  for(let i=0;i<64;i++){
    const a=i*pi/32,b=a+pi/32;
    band(a,b,0,2.78,0x473f36,.005);
    band(a+.004,b-.004,1.98,2.06,0xd7bc89);
    band(a+.004,b-.004,2.09,2.39,i%2?0xa07653:0xccba99);
    band(a+.004,b-.004,2.414,2.477,0xb49862);
    if(i%2===0)
      band(a+.005,b+pi/32-.005,2.505,2.767,i%8?0x7d7061:0xba9d76);
  }
  for(let i=0;i<8;i++) {
    const a=angle*i;
    for(const s of sides){
      const long=i%2===0;
      face(p(a+s*.026,.31),p(a+s*.006,long?1.925:1.506),
        p(a+s*.388,.762),p(a+s*.342,.347),
        s===1?(long?0xdccfaf:0xb49564):(long?0xa58861:0x826143),
        [.63,1.13,.96,.78],i*.17,0,1.74,.6);
    }
    const mid=a+angle/2;
    face(p(mid-.157,1.31),p(mid,1.91),p(mid+.157,1.31),p(mid,.86),
      0x897766,[.94,.77,.91,.74]);
    band(a+.024,a+angle-.024,.028,.278,0xe7d198);
  }
}

// Heraldic masks cut into two merlons. Carve mirrored facets for the brow,
// muzzle, mane and jaw rather than projecting a flat badge onto the stone.
function mask(face,x) {
  const point=(u,v,d)=>[x+u,top+1.323+v,28+d];
  const arc=(a,r,d)=>point(Math.cos(a)*r,Math.sin(a)*r-.016,d);
  const cream=0xe4c89c, ochre=0xb18e62, recess=0x5e4d3c;
  for(let i=0;i<20;i++) {
    const a=pi*i/10, b=a+pi/10;
    face(arc(a,.319,.284),arc(b,.319,.284),arc(b,.339,.227),arc(a,.339,.227),ochre);
    face(arc(a,.319,.284),arc(b,.319,.284),arc(b,.293,.29),arc(a,.293,.29),cream);
    face(arc(a,.294,.282),arc(b,.294,.282),arc(b,0,.289),arc(a,0,.289),recess);
    const mid=(a+b)/2;
    face(arc(a,.15,.323),arc(a,.256,.295),arc(mid,.29,.31),arc(mid,.181,.375),ochre);
    face(arc(b,.15,.323),arc(b,.256,.295),arc(mid,.29,.31),arc(mid,.181,.375),cream);
  }
  for(const s of sides){
    const at=([u,v,d])=>point(s*u,v,d);
    const cut=(c,a,b,d,e=d)=>face(at(a),at(b),at(d),at(e),c,[.92,1,1.06,.89]);
    const ear=[.166,.162,.371], cheek=[.158,-.052,.379], jaw=[.086,-.155,.384];
    const nose=[0,-.05,.453], eye=[.082,.034,.405], bridge=[.04,.056,.416];
    const lip=[0,-.123,.432], brow=[.145,.08,.388], temple=[.119,.149,.363];
    cut(ochre,[0,.185,.334],temple,brow,bridge);
    cut(cream,[0,.185,.334],bridge,[0,.09,.424]);
    cut(cream,[0,.09,.424],bridge,eye,nose);
    cut(cream,[.212,.089,.327],ear,temple,brow);
    cut(ochre,[.211,.088,.327],brow,cheek,[.17,-.119,.319]);
    cut(cream,bridge,brow,[.117,.049,.421],[.042,.028,.416]);
    cut(recess,[.042,.028,.416],[.117,.049,.421],[.084,.011,.418]);
    cut(ochre,eye,brow,cheek,[.07,-.057,.425]);
    cut(cream,nose,eye,[.07,-.057,.425],lip);
    cut(recess,[0,-.031,.46],[.051,-.038,.453],[0,-.077,.454]);
    cut(cream,[.07,-.057,.425],cheek,jaw,lip);
    cut(ochre,[0,-.153,.422],jaw,[.064,-.196,.363],[0,-.212,.359]);
    cut(recess,lip,jaw,[0,-.153,.422]);
  }
}

export function terrace({root,place,zone},{face,finish},material){
  pavement(face);
  for(const s of sides){
    mask(face,22+s*3);
    const x=22+s*5.54;
    // The two lead shoes discharge into narrow iron gratings. Shallow
    // channels stay flush with the paving through all four thresholds.
    place(x,top+.003,34.45,.44,.008,.86,0x302d29);
    for(let i=-4;i<=4;i++)place(x,top+.014,34.45+i*.091,.414,.017,.029,0x827461);
    for(const z of [31.33,37.87]){
      place(x,top+.003,z,.143,.007,5.41,0x5d5246);
      for(const t of sides)
        place(x+t*.079,top+.005,z,.041,.011,5.41,0xb9a584,'flagstone');
    }
  }
  const inlay=new T.Mesh(finish(),material);
  root.add(inlay);
  zone(inlay,'terrace');
}
