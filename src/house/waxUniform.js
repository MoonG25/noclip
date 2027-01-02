import {trays,salverCuff} from './waxWardrobe.js';

const dark=0x18151a, ivory=0xd9cba8, bronze=0x926031, knot=0x725248;
const tau=Math.PI*2;

function jacket(person,c,m) {
  const {id,shoulder:b,coat,lining}=person;
  const far=c.far, apron=['W03','W06','W09','W12'].includes(id);
  const waist=b*(id==='W02'?.81:id==='W11'?.59:.677);
  const shell=[[-.114,.047,.067],[-.061,Math.max(id==='W11'?.149:.196,waist*1.23),.153],[.064,waist,.108],
    [.197,.77*b,.129,.009],[.313,b*.94,.142,.024],[.394,b*1.17,.129],
    [.431,b*1.05,.108],[.465,b*.78,.096],[.490,.081,.082]];
  c.lathe(coat,far?shell.filter((_,i)=>i%2===1||i===2):shell,far?9:36,far?0:12,.029);
  const collar=id==='W05'||id==='W09'?.539:.495;
  const white=apron||id==='W13'?lining:id==='W05'?dark:ivory;
  c.lathe(white,[[.396,.092,.099],[.441,.147,.133],[.458,.129,.123],[collar,.092,.105,.009],[collar+.004,.065,.061,.012],[collar-.003,0,0,.01]],far?7:28,far?0:13);
  if(far&&apron){
    c.lathe(lining,[[.014,.141,.051,.096],[.265,.111,.038,.144],[.389,.127,.037,.117]],8);
  }
  if(!far){
    c.lathe(lining,[[.047,waist+.009,.113],[.060,waist+.009,.116],[.065,waist,.107]],24);
    c.lathe(white,[[collar-.022,.107,.12,.012],[collar,.103,.116,.01],
      [collar+.009,.082,.087,.012],[collar+.002,.058,.063,.012]],36,9,.02);
    if(!apron) {
      // Lapels broaden at the notch and taper back into a stitched seam.
      for(const s of [-1,1]){
        const front=s=>[[b*.57*s,.426,.088,.019],[b*.58*s,.399,.111,.047],
          [b*.454*s,.328,.145,.053],[b*.406*s,.313,.15,.038],
          [.062*s,.295,.153,.047],[.024*s,.166,.137,.016],[.013*s,.116,.129,.001]];
        const points=front(s).reverse();
        c.rings(10,points.length,(j,a)=>{
          const [x,y,z,r]=points[j];
          const u=Math.sin(a)*r;
          c.vertex(id==='W05'||id==='W13'?dark:lining,x+u,y,z+Math.cos(a)*.009-u*.515*s);
        });
        c.cord(dark,.0026,points.map(([x,y,z,r])=>[x+r*s,y,z-r*.515]),4);
      }
      c.lathe(white,[[.157,.011,.007,.14],[.237,.041,.015,.149],
        [.351,.061,.021,.144],[.430,.087,.029,.086]],12);
      for(const s of [-1,1]) c.egg(id==='W01'?dark:lining,.026*s,.391,.169,.038,.018,.011,s*.37);
      m.egg(bronze,0,.398,.18,.011,.011,.008);
      for(let j=0;j<4;j++){
        const y=.086+j*.061;
        for(const s of [-1,1]) m.egg(0xae8248,s*.044,y,.096+y*.19,.011,.011,.005,0,6,3);
      }
    } else {
      c.lathe(lining,[[.014,.141,.051,.096],[.077,.124,.051,.104],
        [.265,.103,.038,.144],[.353,.124,.035,.141],[.389,.127,.037,.117]],32,12,.018);
      for(const s of [-1,1]) {
        c.cord(lining,.018,[[s*.111,.419,-.081],[s*.133,.450,.002],
          [s*.118,.421,.092],[s*.103,.35,.145],[s*.101,.306,.143]]);
        c.cord(ivory,.003,[[s*.084,.087,.127],[s*.092,.302,.156],[s*.117,.381,.134]]);
      }
      c.lathe(ivory,[[.019,waist+.022,.156,.013],[.061,waist+.017,.151,.012]],29);
    }
    if(id==='W03'){
      for(const s of [-1,1])c.egg(lining,-.183,.069+s*.034,.012,.066,.023,.031,-s*.41);
      c.cord(lining,.021,[[-.187,.067,.038],[-.215,-.032,.055],[-.202,-.192,.027]]);
    }
    if(id==='W11'){
      for(const s of [-1,1])for(let j=0;j<3;j++){
        const y=.211+j*.035;
        c.cord(0x908679,.0028,[[s*.015,y,.166],[s*.06,y-.007,.155],
          [s*.094,y+.004,.123],[s*.088,y+.009,.127],[s*.052,y+.004,.16]],4);
      }
    }
    if(id==='W10') {
      for(let j=0;j<=12;j++){
        const t=(j-6)/6;
        m.egg(0xb8aea4,t*.114,.296+t*t*.125,.163-t*t*.046,.008,.009,.008,0,6,4);
      }
    }
  }
  if(id==='W05'||id==='W13'){
    c.lathe(id==='W05'?dark:lining,[[.391,b*1.123,.144],[.461,b*.85,.125],[.536,.093,.104]],
      far?7:32,far?0:14);
  }
  if(id==='W08'){
    c.cord(dark,.095,[[-.164,.133,-.157],[-.193,.441,-.078],[-.169,.48,.082],
      [-.201,.274,.159],[-.161,.038,.191,.127]],far?6:12);
    if(!far)for(let i=-3;i<=3;i++) {
      const x=-.16+.029*i;
      c.cord(0x54424e,.004,[[x,.106,.287-i*i*.006],[x,.03,.304-i*i*.006],
        [x,-.024,.27-i*i*.004,.001]],4);
    }
  }
  // A weighted skirt hangs from the hip, independently of torso pitch.
  if(apron||id==='W10') {
    c.at(16);
    const spread=id==='W06'?.31:id==='W10'?.294:.264;
    const rows=[[-.751,spread,.212],[-.707,spread-.005,.209],[-.404,.238,.203],
      [-.19,.208,.17],[0,waist*1.17,.126],[.051,waist,.11]];
    c.lathe(coat,far?rows.filter((_,i)=>i%2===0):rows,far?8:54,far?0:18);
    if(!far)c.lathe(dark,[[-.746,spread+.003,.216],[-.724,spread+.001,.215]],54,18);
    if(apron) {
      const rows=far?3:9,count=far?6:28;
      c.rings(count,rows,(j,a)=>{
        const t=j/(rows-1),r=(1-t)*.038+.145;
        const fold=Math.cos(7*a)*.012;
        c.vertex(lining,(r+fold)*Math.sin(a),-.638+.71*t+.009*Math.sin(a),
          (.022+.006*Math.sin(a))*Math.cos(a)+.231-.085*t+fold-.038*Math.sin(a)**2+.020*Math.sin(t*Math.PI),.954+fold*12);
      });
    }
  } else if(!far && id!=='W01'&&id!=='W07'){
    for(const s of [-1,1]){
      c.egg(coat,s*.096,-.162,-.116,.107,.295,.050,.13*s);
      c.cord(dark,.007,[[s*.061,.009,-.128],[s*.056,-.204,-.159],[s*.064,-.424,-.124]]);
    }
  }
}

function hand(person,s,skin) {
  const {id,wax}=person;
  const long=id==='W12'||id==='W11';
  const serving=trays[id]&&(id!=='W07'||s<0);
  if(serving){
    const [x,y,z]=salverCuff(id,s);
    skin.cord(wax,.027,[[x,y,z,.029],[x*.6,y*.5,z*.6,.031],[0,-.006,.012,.026]],skin.far?5:10);
  }
  const palm=id==='W01', inviting=id==='W07'&&s>0, pinching=id==='W03'&&s<0;
  const handWax=id==='W03'?0x897052:wax;
  // The butler's heel of hand is flattened at the same y as the timber.
  // A loose web of wax still spans the back of each pair of knuckles.
  const width=id==='W11'?.033:inviting?.051:.043;
  const last=skin.far?5:9;
  skin.rings(skin.far?6:12,last+1,(j,a)=>{
    const t=Math.max(0,Math.min(1,(j-1)/(last-2)));
    const k=j===0||j===last?0:.67+.36*Math.sin(t*3.1);
    const x=-Math.sin(a)*width*k;
    const y=.028*k*Math.cos(a)-.002*t-.007*t*t;
    const end=j===0?-.012:j===last?.008:0;
    skin.vertex(handWax,x,palm?Math.max(-.028,y-.008):y,-.014+t*(skin.far?.179:.114)+end,.93-.16*t);
  });
  if(!serving)skin.egg(handWax,0,0,.002,.032,.029,.035,0,skin.far?5:10,skin.far?3:6);
  if(skin.far){
    if(inviting||long||pinching)
      skin.cord(handWax,.015,[[-s*.025,0,.016],[-s*.062,-.012,.058],[-s*.056,-.021,.094,.006]],4);
    return;
  }
  if(serving||pinching||palm){
    const [x,y,z]=serving?salverCuff(id,s):[0,-.011,-.023];
    const crease=[[-.026+x*.23,y*.33+.010,z*.32], [x*.23,y*.33+.028,z*.29],[.026+x*.23,y*.33+.009,z*.28]];
    skin.cord(0x8d5837,.0055,crease);
    skin.cord(0xd1ad7d,.003,crease.map(([x,y,z])=>[x,y+.002,z+.004]));
  }
  for(let j=0;j<4;j++){
    const x=(j-1.5)*(inviting?.024:id==='W11'?.015:.019);
    const z=(long?.166:id==='W08'?.157:.145)+.012*Math.cos(j-1.1);
    const bent=id==='W12'&&s>0&&j>1;
    if(serving){
      const loop=id==='W11';
      const last=id==='W07'?.147:.17, y=loop?.036:.021;
      skin.cord(wax,.009,[[x*.73,0,.061,.011],[x,.006,.094],[x*1.057,y,.132,.008],
        [x*1.085,y+.001,last,.007],[x*1.14,y-.012,last+.009,.004]],6);
      skin.egg(0xc9955d,x*1.08,y-.006,last,.005,.002,.009,0,6,4);
      continue;
    }
    const gripping=pinching||(id==='W08'&&s<0&&j>1)||bent;
    const fold=gripping?.066:inviting||palm?.012:id==='W03'?.018+.011*j:.041;
    const k=z+(gripping?-.041:inviting?.032:.019);
    const spread=inviting?1.44:pinching?.82:id==='W03'?1.38:1.12;
    const tip=gripping?k-.026:k+.010;
    skin.cord(handWax,.009,[[x*.73,0,.065,.011],[x,-.003,.093],[x*spread,-fold*.43,gripping?k+.014:z-.022,.008],
      [x*spread,-fold,k,.007],[x*spread,-fold-.008,tip,.004],[x*spread,-fold-.010,tip+.001,.0001]],6);
    skin.egg(0xb08854,x*spread,-fold+.005,k+.002,.005,.005,.008,0,5,3);
    if(inviting||long||palm||pinching){
      skin.cord(0xb18457,.0023,[[x*.51,.02,.011,.001],[x*.83,.025-.006*Math.abs(j-1.5),.049],
        [x,.008,.086,.001]],4);
    }
    skin.egg(id==='W03'?0x906c4a:0xd5a973,x,0,.09,.009,.009,.011,0,6,3);
  }
  if(id==='W02'){
    skin.cord(wax,.014,[[s*.017,0,.017,.021],[s*.057,.008,.036],[s*.076,.028,.045],
      [s*.076,.050,.051],[s*.069,.066,.054],[s*.052,.067,.055,.009]],7);
    skin.egg(0xaa7b53,s*.064,.077,.053,.009,.003,.009,0,6,3);
  }else{
    const d=inviting?.083:pinching?.037:.059;
    skin.cord(handWax,.012,[[-s*.019,0,.015,.021],[-s*.046,-.011,.046],
      [-s*d,-.016,.071],[-s*(d-.005),-.032,.094,.006]],6);
  }
  if(pinching){
    skin.cord(person.lining,.017,[[.018,-.074,.156],[-.011,-.050,.091],[.013,-.047,.074,.004]]);
  }
  if(palm||inviting){
    skin.cord(0x91623e,.0017,[[-.031,-.021,.045],[0,-.029,.062],[.024,-.022,.056]],4);
  }
  skin.cord(knot,.0024,[[-.031,.016,.025],[0,.026,.042],[.031,.016,.025]],4);
  for(let j=0;j<3;j++)skin.cord(0xa16b37,.0007,[[-.023,.018,.064+j*.003],
    [-.012,.024,.064+j*.003],[.001,.021,.067+j*.003]],4);
}

function limbs(person,c,skin){
  const {id,lining,coat,wax}=person;
  const far=c.far;
  for(let i=0;i<2;i++){
    const s=2*i-1, arm=3+i*3, leg=9+i*3, rolled=id==='W12'&&i;
    c.at(arm);
    const breadth=id==='W11'?.80:id==='W02'?1.08:id==='W03'?.91:1;
    const sleeve=[[-.309,.067],[-.245,.073],[-.126,.079],[-.047,.084],[.012,.082],[.042,.067],[.062,.039],[.07,0]];
    c.rings(far?6:18,far?5:8,(j,a)=>{
      const row=far?[0,2,4,5,7][j]:j;
      const [y,r]=sleeve[row];
      const u=Math.sin(a)*s,fold=Math.cos(6*a+.33*row);
      const k=breadth*r*(1+.037*fold);
      const cap=Math.max(0,(y+.08)/.15);
      c.vertex(coat,k*Math.sin(a)-s*.027*cap,y-.44*r*u*cap,k*Math.cos(a),.96+.12*fold-.12*cap);
    });
    if(id==='W03')c.lathe(coat,[[-.313,0],[-.309,.067*breadth]],far?6:18);
    c.at(arm+1);
    if(id==='W03'){
      c.egg(coat,0,-.002,0,.071,.072,.071,0,far?6:12,far?4:8);
      if(!far)c.lathe(0x305353,[[-.058,.071],[-.047,.075],[-.042,.072]],16,7);
    }
    if(rolled) {
      c.lathe(lining,[[-.135,.061],[-.12,.082],[-.068,.079],[.008,.071]],far?6:16,far?0:7);
      skin.at(arm+1).lathe(wax,[[-.298,.031],[-.245,.036],[-.151,.056],[-.093,.061]],far?5:14);
    } else {
      c.lathe(coat,[[-.248,.034],[-.154,.063],[-.069,.071],[.008,.073],[.048,.046],[.061,0]]
        .filter((_,j)=>!far||j===0||j===3||j===5),far?5:16,far?0:7);
      const cuff=id==='W03'?0x879185:id==='W11'?0xa19f92:ivory;
      const taper=id==='W11'?.80:1;
      c.lathe(cuff,[[-.302,.026],[-.283,.051*taper],[-.227,.061*taper],[-.218,.057],[-.212,.036]],far?5:16);
      if(id==='W03')c.lathe(cuff,[[-.302,0],[-.302,.026]],far?5:16);
      if(!far){
        c.lathe(lining,[[-.238,.062],[-.224,.063],[-.22,.047]],15);
        if(id==='W03'||id==='W04'||id==='W11')
          c.lathe(id==='W04'?0x5e4232:coat,[[-.285,.052*taper],[-.278,.054*taper]],16);
        if(id==='W06'&&s<0){
          const mend=[[.025,-.179,.051],[.018,-.128,.068],[.009,-.088,.071],[-.012,-.041,.071]];
          c.cord(0x934f40,.004,mend,5);
          for(let j=0;j<8;j++){
            const t=j/8,x=.023-.036*t,y=-.171+.132*t,z=.056+.016*Math.sin(t*2);
            c.cord(0x934f40,.0019,[[x-.009,y-.006,z],[x,y,z+.002],[x+.010,y+.005,z]],4);
          }
          for(let j=0;j<4;j++){
            const x=-.046+j*.004,y=-.123+.017*j,z=.047+j*.004;
            c.cord(0xc79456,.005,[[x,y-.024,z-.012,.008],[x,y,z],[x-.003,y+.037,z,.002]],6);
            c.egg(0xc79456,x,y-.024,z-.01,.007,.011,.008,0,6,4);
          }
        }
      }
    }
    hand(person,s,skin.at(arm+2));
    if(['W03','W06','W09','W10','W12'].includes(id)){
      // Only the stocking below the hem is exposed, even on high steps.
      c.at(leg+1).lathe(dark,[[-.466,.051],[-.251,.053],[-.202,0]],far?5:10);
    } else {
      c.at(leg);
      c.lathe(coat,[[-.476,.083],[-.371,.092],[-.092,.108],[.021,.098],[.069,0]]
        .filter((_,j)=>!far||j%2===0),far?5:13);
      c.at(leg+1);
      c.lathe(id==='W07'?dark:coat,[[-.466,.061],[-.425,.062],[-.247,.067],[-.158,.081],[-.005,.088],[.052,0]]
        .filter((_,j)=>!far||j===0||j===4||j===5),far?5:12);
      c.egg(coat,0,0,0,.083,.084,.083,0,far?5:10,far?3:6);
    }
    c.at(leg+2);
    c.lathe(dark,[[-.084,.067,.129,.045],[-.052,.073,.147,.048],[-.017,.069,.129,.045],
      [.014,.063,.077,.008],[.046,.055,.054],[.047,0,0]].filter((_,j)=>!far||j===0||j===2||j===5),far?6:15);
    if(!far){
      c.egg(0x4a3833,0,-.031,.084,.061,.019,.036);
      c.lathe(knot,[[-.083,.069,.141,.048],[-.073,.071,.144,.048]],16);
      c.egg(bronze,0,-.017,.096,.024,.006,.012,0,6,4);
    }
  }
}

function salver(person,metal,cloth) {
  const {id}=person, tray=trays[id],far=metal.far;
  if(id==='W09') {
    cloth.at(15);
    const corners=[[-.206,.092],[.206,.092],[.224,.076],[.224,-.076],[.206,-.092],[-.206,-.092],[-.224,-.076],[-.224,.076]];
    for(let j=0;j<4;j++){
      const y=.029*j;
      const weave=j===3?0xd7c8a2:j===0?0xa18a5b:0xafa086;
      cloth.rings(8,far?3:5,(i,a)=>{
        const [x,z]=corners[Math.round(a*8/tau)];
        const k=far?[0,2,4][i]:i;
        const r=[.98,1,1,.98,0][k];
        cloth.vertex(weave,x*r+.003*j,y+[0,.005,.022,.028,.028][k],z*r,[.69,.94,1,.95,1][k]);
      });
    }
    if(!far){
      for(let j=0;j<2;j++){
        const z=.082-j*.007;
        cloth.cord(0xafa086,.0017,[[-.193,.116,z],[.14,.116,z],[.222,.116,z-.082]],4);
      }
      cloth.patch(4,2,(j,t)=>{
        const v=(t+1)*.5;
        cloth.vertex(0xd7c8a2,.138+.087*v,.118+.004*Math.sin(v*3),.089-.087*v+.087*j*v,.86+.14*v);
      },true);
    }
    cloth.cord(0xafa086,.026,[[-.22,.093,.016],[-.227,.034,.035],[-.251,-.117,.027],[-.273,-.256,.038,.012]],far?5:9);
  }
  if(!tray)return;
  const {metal:c,x,z}=tray;
  metal.at(15);
  metal.lathe(c,[[-.017,0,0],[-.016,x*.91,z*.90],[.009,x,z],[.017,x,z],
    [.017,x-.009,z-.009],[0,x-.022,z-.021],[0,0,0]].filter((_,j)=>!far||j%2===0),far?10:34);
  if(id==='W11')for(const s of [-1,1])metal.cord(c,.011,[[s*x*.87,.009,-.072],
    [s*x*1.18,.018,-.064],[s*x*1.30,.047,-.031],[s*x*1.30,.047,.032],
    [s*x*1.17,.018,.051],[s*x*.87,.009,.068]],far?4:7);
  if(far)return;
  metal.lathe(0x594534,[[.004,x-.027,z-.028],[.004,0,0]],28);
  for(let j=0;j<24;j++){
    const a=tau*j/24;
    metal.egg(c,Math.sin(a)*(x-.004),.017,Math.cos(a)*(z-.004),.004,.003,.004,0,5,3);
  }
}
export function uniform(person,cloth,skin,metal){
  jacket(person,cloth,metal);
  limbs(person,cloth,skin);
  salver(person,metal,cloth);
  skin.at(1).lathe(person.wax,[[0,.077,.069],[.105,.066,.06],[.251,.061,.06]],skin.far?6:16);
}
