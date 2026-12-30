// NOCLIP 성장판 준비실 · 지하 1층 / 신호 분석실
import * as T from 'three';
import {workshop, roomSurfaces} from './workshop.js';

const metal=0x43504c, rim=0x232926, wood=0x845838, brass=0xb67939, bone=0xcbbf9d;
const black=0x141919, red=0x963728, half=Math.PI/2;

export function room(profile) {
  const w = workshop();
  const {scene,group,box,pipe,slab,shadow,lamp,print,material,texture,random}=w;
  const {wall,tile}=roomSurfaces(w);
  const stations=[], blocks=[];
  const mint=material({color:0xaeffd7},true), amber=material({color:0xffbf70},true);
  const progress=profile.achievements.length, changed=profile.purchases.length;
  const contamination=Math.min(1,(profile.corruption||0)/100);
  scene.add(new T.HemisphereLight(0xd0e6eb,0x917657, .53));
  slab(scene,tile,0,0,0,9.6,8.6,-half);
  box(scene,metal,0,3.53,0,9.6,.12,8.6);
  for(const [x,z,yaw,length] of [[0,-4.3,0,9.6],[-4.8,0,half,8.6],[4.8,0,-half,8.6],[0,4.3,Math.PI,9.6]]) {
    const a=group(scene,x,0,z,yaw);
    slab(a,wall,0,1.75,0,length,3.5);
    box(a,rim,0,.09,.02,length,.17,.05);
    box(a,wood,0,1.75,.028,length,.055,.06);
    for(let i=0;i<3;i++)pipe(a,i===2?red:metal,0,3.24-i*.14,.1,.043,length,0,0,half);
    for(const X of [-3,0,3])box(a,rim,X,3.1,.10,.045,.45,.13);
  }
  for(let i=-4;i<=4;i++) box(scene,rim,i,3.43,0,.06,.08,8.6);
  for(const z of [-3,-1,1,3])box(scene,metal,0,3.38,z,9.6,.09,.13);
  for(const x of [-2.5,2.5])for(const z of [-2,2]){
    box(scene,metal,x,3.29,z,1.95,.14,.39);
    for(const offset of [-.1,.1])pipe(scene,mint,x,3.205,z+offset,.026,1.79,0,0,half);
  }
  lamp(scene,-2.55,2.93,-2,0xb8f7e6,7.4,5,3);
  lamp(scene,2.55,2.9,1.45,contamination>.4?0xe5986e:0x9abccc,6.4,5,3);
  lamp(scene,-2.1,2.6,2.15,0xebb05e,4.4,4,1.5);
  function node(page,label,x,z,yaw,width,depth) {
    const g=group(scene,x,0,z,yaw);
    const [dx,dz]=Math.abs(Math.sin(yaw))>.5?[depth,width]:[width,depth];
    blocks.push([x-dx/2,x+dx/2,z-dz/2,z+dz/2]);
    shadow(g,0,.009,0,width*1.65,depth*2.6);
    stations.push({page,label,x:x+Math.sin(yaw)*depth*.45,z:z+Math.cos(yaw)*depth*.45});
    return g;
  }
  function desk(g,width) {
    box(g,wood,0,.87,0,width,.08,1.06);
    box(g,rim,0,.78,0,width-.05,.1,1);
    for(const x of [width/2-.23,-width/2+.23]){
      box(g,metal,x,.40,0,.38,.76,.92);
      for(let i=0;i<3;i++){
        box(g,rim,x,.17+i*.22,.47,.35,.21,.03);
        box(g,metal,x,.17+i*.22,.49,.33,.19,.02);
        box(g,bone,x,.2+i*.22,.501,.12,.02,.035);
      }
    }
    for(let i=0;i<5;i++)box(g,bone,.38-width/2,.916+i*.006,.28,.28,.005,.36,0,random()*.42);
    for(let j=0;j<7;j++)box(g,rim,.28-width/2+j*.022,.948,.26,.006,.003,.18);
  }
  function rack(g,width,n=5){
    box(g,rim,0,1.14,-.26,width,2.25,.08);
    for(const x of [-1,1])box(g,metal,x*(width/2-.035),1.14,0,.07,2.25,.6);
    for(let i=0;i<=n;i++)box(g,metal,0,.15+2.10*i/n,0,width,.045,.61);
  }
  function deck(g,x,y,z){
    box(g,black,x,y,z,.82,.18,.49);
    box(g,metal,x-.1,y+.017,z+.25,.52,.062,.01);
    for(let i=0;i<6;i++)box(g,i===0?red:bone,x-.29+i*.07,y-.05,z+.256,.057,.024,.025);
    for(let i=0;i<4;i++)box(g,i?mint:amber,x+.23+i*.042,y,z+.25,.02,.02,.012);
  }
  function screen(g,x,y,z,size,color,lines) {
    const monitor=group(g,x,y,z);
    monitor.scale.setScalar(size);
    box(monitor,black,0,-.415,0,.75,.09,.55);
    box(monitor,rim,0,0,-.12,.96,.74,.72);
    box(monitor,color,0,0,.21,1.04,.83,.29);
    box(monitor,black,-.069,.01,.348,.82,.691,.044);
    const map=texture(512,416,(c,W,H)=>{
      const grad=c.createRadialGradient(240,200,30,240,200,320);
      grad.addColorStop(0,'#14604d');grad.addColorStop(1,'#011711');
      c.fillStyle=grad;c.fillRect(0,0,W,H);
      c.font='bold 28px Consolas, "Malgun Gothic"'; c.fillStyle='#b4ffdc';c.shadowBlur=8;c.shadowColor='#88ed9c';
      lines.forEach((line,i)=>c.fillText(line,28,62+i*49,460));
      c.shadowBlur=0;c.fillStyle='#0c221640';
      for(let i=0;i<H;i+=5)c.fillRect(0,i,W,2);
    });
    slab(monitor,material({map},true),-.07,.01,.372,.77,.621);
    for(const yy of [.25,.11])pipe(monitor,rim,.417,yy,.36,.047,.05,half);
    for(let i=0;i<10;i++)box(monitor,black,.417,-.03-i*.024,.357,.093,.012,.01);
    box(monitor,mint,.42,-.325,.363,.06,.012,.01);
    shadow(g,x,.913,z,.94,.89);
  }
  // 03:14, 빈 의자 쪽을 향한 상시 수신기.
  const main=node('shop','성장 상점',-.72,-3.65,0,2.74,1.13);
  desk(main,2.74);
  screen(main,-.1,1.42,-.17,1.07,bone,['CH 04  //  UHF - 314','▔▔▔▔▔▔▔▔▔▔','> 성장 상점','  CREDIT     '+profile.cr,'  REPAIRS    '+changed,'','READY _']);
  lamp(main,-.1,1.38,.47,0x6affb9,1,2,1.25);
  deck(main,.87,1.025,0); deck(main,.87,1.215,0);
  box(main,bone,-.09,.943,.367,.87,.054,.235);
  for(let j=0;j<4;j++)for(let i=0;i<15;i++)
    box(main,i===14?red:metal,-.47+i*.054,.979,.283+j*.049,.048,.022,.04);
  print(main,-.2,.787,.525,1.25,.118,'C R T   /   성장 상점',profile.cosmetics.includes('amber')?'#ffb34e':'#e0dbbd');
  for(let i=0;i<9;i++) {
    const x=-1.22+i*.063;
    box(main,i===1?red:rim,x,1.097,-.15,.06,.37,.27);
    box(main,i<changed?amber:bone,x,1.14,-.013,.044,.21,.009);
  }
  const clock=group(main,.87,2.44,-.59);
  pipe(clock,black,0,0,0,.385,.085,half);
  pipe(clock,bone,0,0,.052,.352,.02,half);
  for(let i=0;i<12;i++) {
    const angle=i*Math.PI/6;
    box(clock,rim,Math.sin(angle)*.298,Math.cos(angle)*.298,.068,.019,.063,.005,0,0,-angle);
  }
  for(const [len,ang,c] of [[.26,.105,black],[.18,-.15,black],[.31,-2.33,red]])
    box(clock,c,Math.cos(ang)*len/2,Math.sin(ang)*len/2,.074,len,.017,.006,0,0,ang);
  print(main,-.68,2.44,-.598,1.94,.605,'314   녹 화 실','#202a22','#bdb79b');
  const task=node('contracts','계약 게시판',1.76,-4.11,0,2.04,.32);
  box(task,wood,0,1.7,0,2.15,1.57,.109);
  box(task,0x8c6038,0,1.7,.06,2.06,1.46,.03);
  for(let i=0;i<8;i++){
    const note=group(task,-.75+i%4*.5,i<4?1.97:1.36,.081);
    note.rotation.z=random()*.29-.145;
    box(note,bone,0,0,0,.39,.54,.012);
    if(i%3===0) {
      box(note,black,0,.052,.008,.344,.359,.01);
      for(let k=0;k<5;k++)box(note,metal,-.115+k*.053,.064,.017,.008,.317,.002);
    } else {
      box(note,i===5?red:rim,-.05,.15,.01,.2,.04,.01);
      for(let k=0;k<8;k++)box(note,metal,-.01,.064-k*.033,.01,random()*.16+.14,.01,.01);
    }
    pipe(note,red,0,.225,.016,.019,.015,half);
  }
  print(task,0,2.46,.1,1.21,.195,'현장 의뢰   /   96-1015');
  box(task,metal,0,2.64,.194,1.61,.094,.29);
  box(task,amber,0,2.59,.227,1.5,.014,.18);
  lamp(task,0,2.36,.68,0xffb561,4.9,4,1.35);
  const tapes=node('shelf','원본 테이프',-3.44,-3.89,0,2.14,.71);
  rack(tapes,2.14);
  print(tapes,0,2.268,.315,1.91,.205,'원본 테이프   /   '+profile.archive.length+' CH');
  for(let i=0;i<4;i++){
    const x=-.705+i*.47;
    print(tapes,x,1.41,.313,.295,.107,'0'+(i+1));
    if(!profile.archive.includes(i))continue;
    box(tapes,black,x,1.601,.11,.395,.323,.085);
    box(tapes,bone,x,1.69,.155,.35,.105,.01);
    for (const side of [-1,1])pipe(tapes,bone,x+.1*side,1.555,.155,.048,.017,half);
  }
  for(let i=0;i<43;i++) {
    const x=-.922+i%16*.12, y=.357+Math.floor(i/16)*.42;
    box(tapes,i%7===0?red:black,x,y,-.02,.107,.35,.42);
    box(tapes,i%4===2?brass:bone,x,y+.02,.193,.066,.257,.009);
    box(tapes,black,x,y+.088,.199,.049,.035,.01);
  }
  deck(tapes,.21,1.943,0);
  const bench=node('bench','장비 작업대',-4.16,-1.37,half,2.45,1.13);
  desk(bench,2.45);
  print(bench,0,2,-.595,1.91,.25,'장비 정비   /   OPTICAL');
  box(bench,metal,0,1.115,0,.83,.39,.35);
  box(bench,black,-.08,1.363,0,.45,.094,.08);
  for(let i=0;i<3;i++)pipe(bench,i===1?metal:black,-.174,1.126,.215+i*.061,.155-i*.009,.072,half);
  pipe(bench,0x1a4852,-.174,1.126,.38,.106,.022,half);
  print(bench,.224,1.11,.185,.265,.104,'VHS-C');
  pipe(bench,black,.72,1.11,.065,.084,.4);
  pipe(bench,changed?brass:metal,.72,1.33,.065,.132,.109);
  pipe(bench,bone,.72,1.388,.065,.104,.009);
  for(let i=0;i<Math.min(changed,8);i++)pipe(bench,amber,.53+i*.073,.98,.36,.024,.14);
  for(let i=0;i<8;i++)box(bench,i%2===0?brass:rim,-.95+i*.202,1.594,-.535,.074,.38,.063);

  const skills=node('skills','능력 배선',3.87,-3.87,0,1.49,.72);
  rack(skills,1.49,3);
  print(skills,0,2.29,.31,1.39,.192,'능력   /   SYNAPSE');
  screen(skills,0,1.15,.008,.718,metal,['LINK 01-05','','| | | | |','패시브    3','액티브    1','특수      1']);
  for(let i=0;i<5;i++){
    box(skills,black,-.49+i*.239,1.894,0,.217,.57,.44);
    for(let n=0;n<6;n++)box(skills,n<2+i?amber:metal,-.49+i*.239,1.719+n*.072,.24,.143,.043,.041);
  }
  const archive=node('archive','조사 기록실',4.23,-1.53,-half,2.31,1.1);
  desk(archive,2.31);
  for(const s of [-1,1]){
    box(archive,metal,.45*s,1.53,-.14,.842,1.236,.49);
    for(let i=0;i<6;i++){
      box(archive,rim,.45*s,1.039+i*.193,.111,.756,.172,.08);
      box(archive,bone,.45*s,1.039+i*.193,.167,.24,.069,.032);
    }
  }
  print(archive,0,2.29,-.514,1.77,.23,'수사 자료   /   CASES');
  const trophies=node('trophies','트로피 진열장',-4.275,1.87,half,2.24,.82);
  rack(trophies,2.24,3);
  print(trophies,0,2.245,.31,1.46,.19,'생환 기념   /   '+progress);
  for(let i=0;i<Math.min(15,progress+profile.cosmetics.length);i++){
    const x=i%5*.39-.78,y=1.612-Math.floor(i/5)*.7;
    box(trophies,wood,x,y,0,.27,.083,.27);
    pipe(trophies,brass,x,y+.169,0,.048,.258);
    pipe(trophies,brass,x,y+.37,0,.139,.142);
    box(trophies,bone,x,y,.14,.181,.043,.009);
  }
  const exit=node('home','녹화 출발',-.65,4.16,Math.PI,1.64,.3);
  box(exit,black,0,1.28,0,1.61,2.56,.182);
  box(exit,metal,0,1.23,.08,1.435,2.45,.134);
  print(exit,0,1.77,.153,1.108,.336,'▶   녹화 출발');
  box(exit,brass,.51,1.111,.179,.182,.041,.108);
  box(exit,mint,0,2.69,.13,.916,.163,.15);
  // 첫 조사 이후 봉인 해제. 빠른 메뉴에서는 언제나 접근 가능한 기록 판독기다.
  const open=!!(progress||profile.archive.length||profile.progress.unlocked);
  box(scene,metal,1.44,1.53,2.92,.14,3.06,2.76);
  blocks.push([1.37,1.51,1.54,4.3]);
  if(!open) {
    box(scene,rim,3.16,1.31,1.58,3.26,2.62,.114);
    for(let i=0;i<22;i++)box(scene,metal,3.16,.073+i*.118,1.514,3.26,.112,.066);
    blocks.push([1.41,4.8,1.46,4.3]);
  } else {
    const reader=node('history','회차 판독기',3.134,3.68,Math.PI,2.1,1.09);
    desk(reader,2.1);
    screen(reader,0,1.411,-.151,1,metal,['PLAY  /  03:14','CH 04','회차 판독기','','> '+profile.history.length+' RECORDS']);
  }
  const gate=group(scene,3.115,2.72,1.56,Math.PI);
  print(gate,0,0,.141,2.26,.26,open?'판독실   /   OPEN':'첫 조사 후 판독실 개방');
  if(contamination>0) {
    const mark=group(scene,-2.665,1.82,4.25,Math.PI);
    print(mark,0,0,.01,1.656,.44,'CH 04   /   '+Math.floor(contamination*100)+' %','#f6db9e','#612f28');
    for(let i=0;i<contamination*22;i++)box(mark,red,random()*1.62-.81,-.55,.02,.019,random()*.69,.007);
  }
  w.bake();
  return {scene,stations,blocks,dispose:w.dispose};
}
