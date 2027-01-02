const split=0x28171b, oldWax=0x936043, repair=0xcda077, lips=0x693930;
const sq=x=>x*x;

// A thin, pigmented cast. The offsets below describe the original shell;
// chips, the parting cut and later patches follow its deformed surface.
export function portrait(person,skin,glass,cloth){
  const {id,style,face:w,chin,lid,nose,scar,wax,hair,tilt}=person;
  const far=skin.far,side=Math.sign(scar),mark=Math.abs(scar);
  const eye=w*.408,ey=.014,chinY=-.068-chin;
  // Millimetres. The lip line is part of the mould, not a decal. A loose
  // edge of the W03 repair slopes up into the cheek, past the closed lips.
  const [width,open,smirk,skew]=[
    [33,4,-4,1],[37,5,0,-2],[38,10,-1,1],[34,5,-1,-3],[32,6,-6,1],
    [35,4,-3,-1],[39,6,5,1],[30,4,1,-2],[35,4,2,-1],[34,5,-5,2],
    [32,4,1,-1],[36,6,3,2],[42,8,-4,-2]
  ][mark-1].map(value=>value/1000);
  const lipY=t=>-.071+smirk*t*t+skew*t+.0007*Math.sin(7*t+scar);
  const lipZ=t=>.122-.013*t*t;
  const aperture=t=>open*(1-t*t)*(1+(id==='W03'?.35:.11*side)*t);
  const rings=[
    [chinY,.055,.029,.058],[chinY+.009,.35,.058,.045],
    [chinY+.029,.58,.084,.026],[-.090,.71,.105,.014],
    [-.060,.80,.112,.008],[-.032,.925,.119,.003],
    [0,.97,.119],[.028,.992,.118],[.057,1,.124],
    [.100,.91,.116,-.008],[.133,.72,.105,-.019],[.157,.42,.076,-.025],[.165,0,0,-.025]
  ];
  // Smoothly sample physical sections so chin and nose depth remain stable
  // at oblique angles. The eye beds, cheeks and philtrum sit in the mesh.
  const section=y=>{
    const k=rings.findIndex(q=>q[0]>=y);
    const b=rings[k===-1?rings.length-1:k],p=rings[Math.max(0,(k===-1?rings.length-1:k)-1)];
    const t=(y-p[0])/(b[0]-p[0]||1);
    return [w*(p[1]+t*(b[1]-p[1])),p[2]+t*(b[2]-p[2]),(p[3]||0)*(1-t)+(b[3]||0)*t];
  };
  const shell=(a,y)=>{
    const [radius,depth,origin]=section(y);
    const x=Math.sin(a)*radius;
    const cos=Math.cos(a);
    let z=cos*depth+origin;
    if(cos<0) return [x,y,z-.02*Math.sin(7*(y+.16)),.91];
    const dx=Math.abs(x),mouth=Math.exp(-sq(sq(x/width))-sq((y-lipY(x/width))/.016));
    const socket=Math.exp(-sq((dx-eye)/.028)-sq((y-ey)/.023));
    const brow=Math.exp(-sq((dx-eye)/.035)-sq((y-.041)/.016));
    const cheek=Math.exp(-sq((dx-.58*w)/.029)-sq((y+.024)/.021));
    const muzzle=Math.exp(-sq(x/.025)-sq((y+.060)/.036));
    z+=(.012*cheek+.008*brow+.006*muzzle-.023*socket-.031*mouth
      +.019*nose*Math.exp(-sq(x/.014)-sq((y+.012)/.048)))*Math.min(1,cos*2);
    const age=Math.exp(-sq((dx-eye-.006*Math.cos(y*69))/.009)-sq((y+.031)/.043));
    const grain=.031*Math.sin(258*x+y*69)*Math.sin(313*y+mark);
    const shade=Math.max(.10,.91+grain-.74*socket-.79*mouth-.32*age-.24*Math.max(0,-y*5));
    return [x,y,z,shade];
  };
  const surface=(x,y)=>shell(Math.asin(Math.max(-1,Math.min(1,x/section(y)[0]))),y)[2];
  if(far){
    skin.lathe(wax,rings.filter((_,i)=>i%2===0).map(([y,r,d,z])=>[y,r*w,d,z]),8);
    for(const s of [-1,1]) skin.egg(0x674437,s*eye,ey,.102,.024,.010,.01,0,5,3);
    skin.egg(wax,0,-.013,.124,.019,.037,.026*nose,0,5,3);
    skin.egg(lips,0,-.071,.116,width,open,.006,0,5,3);
  } else {
    skin.rings(52,37,(j,a)=>skin.vertex(wax,...shell(a,chinY+(.165-chinY)*j/36)));
    // Narrow cartilage, rounded tip, wings, nostrils.
    const bridge=.015*nose;
    skin.lathe(wax,[[-.041,0,0,.143],[-.032,bridge,.018,.126+.015*nose],
      [-.016,bridge*.92,.021,.124+.012*nose],[.015,.010,.012,.124],[.042,.007,.008,.117]],14);
    for(const s of [-1,1]){
      const caved=s===side;
      skin.egg(caved?0xb58965:wax,s*.014,-.029,.132,.012,caved?.007:.011,caved?.010:.014,s*.31);
      skin.egg(split,s*.012,-.035,.142,.005,caved?.0016:.003,.004,s*.21,7,4);
      // The iris and sclera occupy one continuous convex surface so there
      // is one reflection across the glass. The sockets differ in depth.
      const x=s*eye, y=ey+.001*s, z=.115-(caved?.003:0);
      const iris=.0017*side, radius=.029;
      const convex=(u,v)=>z-.92*(u*u+v*v)/(radius+Math.sqrt(Math.max(.00001,radius*radius-u*u-v*v)))-s*.27*u;
      const irisTint=mark%3?0x473628:0x364144;
      const bands=[ [0,0x090809],[.0057,0x0d0a0c],[.006,irisTint],[.009,irisTint],
        [.0101,0x261c19],[.0112,id==='W13'?0x746850:0x9c917b],[.021,0x81705b],[.026,0x533526] ];
      glass.rings(18,bands.length,(j,a)=>{
        const [r,c]=bands[j],u=iris+r*Math.sin(a),v=.001+r*Math.cos(a);
        glass.vertex(c,x+u,y+v,convex(u,v),j===3?.97+.2*Math.sin(a*13):.93);
      });
      for(const sign of [-1,1]){
        const upper=sign>0;
        const h=(upper?.0071:.0061)*lid*(caved?.84:1);
        const fall=[0,.0014,.0047,.0082,.0118,.018,.026];
        skin.patch(16,fall.length,(j,t)=>{
          const arc=1-t*t, u=t*(.021+.013*j/6);
          const v=.0014*s*t+sign*(h*arc+fall[j]);
          const edge=surface(x+u,y+v);
          const contact=convex(u,v)+[.0007,.002,.0035,.003,.001,.0003,0][j];
          const tone=[upper?0x331b17:0x794333,oldWax,wax,wax,oldWax,wax,wax][j];
          const depth=j===6?edge-.005:Math.max(contact,edge-.001+.002*arc);
          skin.vertex(tone,x+u,y+v,depth,[.72,.81,.85,.84,.66,.83,.78][j]);
        },!upper);
      }
      const eyebrow=Array.from({length:9},(_,j)=>{
        const a=s*(.18+j*.079),y=.035+.004*Math.sin(j*.54)-.001*j+s*tilt*.009;
        const [u,,z]=shell(a,y);
        return [u,y,z+.0004,.0004+.0026*Math.sin((j+1)*.345)];
      });
      skin.cord(hair,.003,eyebrow);
      // Thin wavy rims and cochlea.
      skin.egg(wax,s*w*.998,-.007,-.003,.019,.036,.016,-s*.25,10,7);
      skin.egg(oldWax,s*w*1.05,-.005,.008,.011,.021,.007,-s*.22);
      skin.cord(wax,.003,[[s*(w+.009),.013,.006],[s*(w+.012),.010,.011],
        [s*(w+.006),-.005,.015],[s*(w+.010),-.017,.011]]);
      const seam=[[1.92,.032],[1.75,-.028],[1.34,-.051],[1.12,-.069],
        [.96,-.097],[.75,chinY+.032],[.39,chinY+.013],[0,chinY+.008]]
        .map(([a,y])=>shell(a*s,y).slice(0,3));
      skin.cord(oldWax,.003,seam.map(([x,y,z],i)=>[x,y,z,.0023+.0016*Math.sin(i*3.8+mark)]));
      skin.cord(0x75412d,.0012,seam.map(([x,y,z],i)=>[x*1.012,y-.001,z+.002,
        i===3||i===6?.0002:i<3?.0016:.0009]));
    }
    // Both tooth rows are seated behind the pigmented lips. Decayed
    // sockets break up the front bank. Occlusion changes with viewpoint.
    skin.patch(20,5,(j,t)=>{
      const h=aperture(t);
      skin.vertex(j===2?0x1b1010:0x46211d,width*t,lipY(t)+(j-2)*h*.62,lipZ(t)-.014+.002*(j-2)**2);
    });
    for(const sign of [-1,1]){
      const fall=[-.001,0,.001,.003,.005,.009,.016];
      skin.patch(20,fall.length,(j,t)=>{
        const u=t*(width+.005*j/6),h=1-t*t;
        const v=lipY(t)+sign*(aperture(t)*.82+fall[j]*(.25+.75*h));
        const z=lipZ(t)+[-.008,-.003,.002,.003,.002,-.001,0][j];
        const edge=surface(u,v);
        const tint=[0x45221c,0x48271e,lips,0x884f40,0x92543e,wax,wax][j];
        skin.vertex(tint,u,v,j===6?edge-.006:Math.max(z,edge+.001),.78+.08*h);
      },sign<0);
    }
    for(let i=-4;i<=4;i++){
      const t=.17*i, z=lipZ(t),gap=aperture(t),nick=Math.sin(11*i+mark);
      if(i!==side*2&&i!==-side*4) skin.egg(i===scar%5?oldWax:0xac8e60,t*width,
        lipY(t)+(.71+.14*nick)*gap,z-.0049,.079*width,.73*gap,.0028,t*.21+.13*nick,6,4);
      const t2=t*.84-.03;
      skin.egg(i%3?0xb39b69:0xd3bd95,t2*width,lipY(t2)-(.18+.12*nick)*gap,lipZ(t2)-.0077,
        (.061+.012*nick)*width,(.42+.15*nick)*gap,.0021,-t*.31+.18*nick,6,4);
    }
    if(id==='W03'){
      // A short kink remains under three tool marks where a fresh strip
      // bridges the old mouth corner and a higher, misplaced crease.
      const graft=[[.032,-.071,.107],[.038,-.071,.108],[.043,-.069,.104],
        [.047,-.064,.100],[.054,-.066,.095],[.058,-.055,.092]];
      const track=(dy,dz)=>graft.map(([x,y,z],i)=>[x,y+dy,Math.max(z,surface(x,y+dy))+dz,i===5?.0003:undefined]);
      skin.cord(oldWax,.005,track(0,0),6);
      skin.cord(repair,.0038,track(.003,.003),6);
      skin.cord(split,.0014,track(-.001,.004));
      for(let j=2;j<5;j++){
        const [x,y,z]=track(.001,.005)[j];
        skin.cord(0x805337,.0009,[[x-.004,y-.006,z-.002,.0002],[x,y,z],[x+.003,y+.005,z+.001,.0003]],4);
      }
    }
    // Each mount has a different fracture running away from the gate or eye.
    const scarY=id==='W13'?-.063:.126-(mark%5)*.029;
    const crack=[];
    for(let i=0;i<=7;i++){
      const a=side*(.24+.085*(mark%4)+i*.056+.076*Math.sin((i+mark)*4));
      const p=shell(a,Math.max(chinY+.012,scarY-.011*i));
      crack.push([p[0]*1.01,p[1],p[2]+.0019,i===7?.00025:.0016]);
    }
    if(id==='W13'){
      crack[5][3]=.0039;
      crack[6][3]=.0033;
      skin.cord(0x604b34,.004,crack.map(([x,y,z],i)=>[x-.003,y,z,i<4?.002:.005]),6);
      skin.cord(0x201716,.0022,crack.map(([x,y,z,r])=>[x,y,z+.003,r]),6);
      const fork=crack.slice(4).map(([x,y,z],i)=>[x+.005*i,y-.002,z-.003*i,.0023/(i+1)]);
      skin.cord(0x382725,.001,fork);
    }else skin.cord(0x5f3826,.0014,crack);
    const [x,y,z]=crack[3];
    skin.egg(oldWax,x,y,z,.009,.014,.003,.22*side);
    skin.egg(repair,x-.002*side,y+.002,z+.002,.007,.011,.003,.26*side);
    for(let j=0;j<3;j++) skin.cord(0xab7449,.0006,[[x-.004,y+j*.002,z+.004],
      [x,y+.002+j*.002,z+.005],[x+.003,y+j*.002,z+.004]],4);
  }
  // Coiffures read in profile as well as under the back light of the gallery.
  const pale=id==='W03'?0x988d76:0xb6a783, cap=style==='pleats'||style==='kerchief'||style==='crown';
  const hood=style==='net', crown=style==='crown', bald=style==='bald'||style==='tonsure';
  const back=crown?.141:hood?.086:style==='bun'?-.038:.039;
  const hairline=a=>bald?.094+.072*Math.cos(a):-.006+.101*Math.cos(a)+.004*Math.sin(a*4+scar);
  const cover=(a,t,cap)=>{
    const below=hairline(a)+(cap?.012:0);
    const height=below+(.165-below)*t;
    const [x,y,z]=shell(a,height);
    const flute=Math.sin(a*(cap?16:32)+t*6+scar);
    const puff=cap?1.18+flute*.032:1.074+flute*.008;
    return [x*puff,y+(cap?.034:.021)*t,
      z*puff-.004*t+Math.cos(a)*(cap?.013:.006),.87+flute*.11];
  };
  if(far&&!cap&&!hood&&!bald)cloth.egg(hair,0,.105,-.048,w*1.09,.083,.12,0,7,4);
  if(!far)cloth.rings(52,11,(j,a)=>{
    const frontBald=bald&&Math.cos(a)>.25;
    const [x,y,z,tone]=cover(a,j/10,0);
    cloth.vertex(frontBald?wax:hair,frontBald?x*.94:x,frontBald?y-.017:y,frontBald?z*.89:z,tone);
  });
  if(hood||style==='bun'||crown||style==='pleats'||style==='silver'){
    cloth.egg(hair,0,back,-.151,.082,.084,.085,0,far?6:15,far?4:9);
  }
  if(cap||hood) {
    const c=hood?0x372637:style==='kerchief'?0x8b887d:pale;
    cloth.rings(far?8:48,far?4:9,(j,a)=>{
      const t=j/(far?3:8),[x,y,z,shade]=cover(a,t,true);
      cloth.vertex(c,x+(hood?-.017*t:0),y+(crown?.034*t:0),z,shade);
    });
    if(!far) {
      const brim=Array.from({length:49},(_,j)=>cover(j*Math.PI/24,0,true).slice(0,3));
      cloth.cord(c,.005,brim);
      if(style==='pleats'){
        const hem=Array.from({length:39},(_,j)=>{
          const a=(j-19)*.082;
          const [x,y,z]=cover(a,.111,true);
          return [x*1.006,y,z*1.006,.0017+.0007*Math.sin(a*34)];
        });
        cloth.cord(0x594f42,.002,hem,4);
        cloth.cord(0xb6ae98,.001,hem.map(([x,y,z])=>[x,y+.002,z+.001]),4);
      }
      if(hood)for(let j=-4;j<=4;j++){
        const strand=Array.from({length:10},(_,k)=>{
          const t=k/11,a=j*.27+t*.94;
          const [x,y,z]=cover(a,t,true);
          return [x-.017*t,y+.003,z+.005];
        });
        cloth.cord(0x937b6c,.0016,strand,4);
      }
    }
    if(style==='kerchief'){
      for(const s of [-1,1]){
        cloth.cord(c,.046,[[s*.106,.061,-.079],[s*.139,-.012,-.093],
          [s*.171,-.104,-.121,.062],[s*.224,-.184,-.134,.047],
          [s*.242,-.244,-.148,.009]],far?5:11);
      }
    }
  } else if(!bald) {
    if(style==='curl') for(let i=-2;i<=2;i++)
      cloth.egg(hair,i*.027,.107-.003*i,.078,.026,.026,.021,0,far?5:8,far?3:5);
    if(!far)for(let j=-7;j<=7;j++){
      const strand=Array.from({length:10},(_,k)=>{
        const t=k/10,a=j*.15+side*t*(style==='sweep'?1.8:.96);
        const [x,y,z]=cover(a,t,0);
        return [x,y,z,.004+.004*Math.sin(t*3)];
      });
      cloth.cord((j%2)?hair:0x352820,.005,strand);
    }
  }
  if(style==='whiskers'||style==='tonsure')for(const s of [-1,1]){
    cloth.egg(hair,s*w*.934,style==='whiskers'?.013:.054,.004,.024,
      style==='whiskers'?.083:.05,.047,.04,far?5:9,far?3:6);
  }
}
