// NOCLIP 성장판 · 314호 승강기. 마지막 프레임 뒤에는 크기가 바뀔 때만 렌더링한다.
import * as T from 'three';
const ease=x=>T.MathUtils.smoothstep(x,0,1);
export function elevator(canvas,cut,settings,onCue) {
  const path=cut?.path, inside=path==='assimilate'||path==='echo', free=path==='freedom'||path==='hidden';
  const low=settings.quality===0, reduce=settings.comfort||settings.reduceFlash||matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer=new T.WebGLRenderer({canvas,antialias:!low});
  renderer.shadowMap.enabled=!low;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(),eye=new T.PerspectiveCamera(53,2,.03,40);
  const tint=inside?0x632415:free?0xb7c5b2:0x303d3e;
  scene.background=new T.Color(tint);
  scene.fog=new T.FogExp2(tint,.092);
  function material(color,roughness=.75,metalness=.15) {
    return new T.MeshStandardMaterial({color,roughness,metalness});
  }
  const steel=material(0x81867f,.39,.53), seam=material(0x181e20), rubber=material(0x151718),
    wall=material(0x80845b), plaster=material(0x938e6a), floor=material(0x655944,.52), wood=material(0x854120),
    wire=material(0x291713), bulb=new T.MeshBasicMaterial({color:inside?0xf99252:0xfff6cf}),
    led=new T.MeshBasicMaterial({color:inside?0xff6732:0xa2fbdb});
  const cube=new T.BoxGeometry(1,1,1);
  function put(parent,geo,mat,x,y,z) {
    const node=new T.Mesh(geo,mat);node.position.set(x,y,z);parent.add(node);
    node.castShadow=node.receiveShadow=!mat.isMeshBasicMaterial;
    return node;
  }
  function box(parent,mat,x,y,z,w,h,d) {
    const node=put(parent,cube,mat,x,y,z);node.scale.set(w,h,d);return node;
  }
  function plate(parent,text,x,y,z,w,h) {
    const c=document.createElement('canvas');c.width=384;c.height=128;
    const pen=c.getContext('2d');
    pen.fillStyle='#110e09';pen.fillRect(0,0,384,128);
    pen.font='bold 110px Consolas,monospace';pen.textAlign='center';pen.textBaseline='middle';
    pen.fillStyle=inside?'#ff773d':'#ffe5ad';pen.fillText(text,192,70,355);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
    put(parent,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}),x,y,z);
  }
  // 승강기 문, 홈과 버튼
  const doors=[];
  box(scene,seam,0,-.04,1,8,.08,2.6);
  for(let i=0;i<12;i++)box(scene,i%2?seam:steel,0,.001,.025*i,3,.009,.02);
  for(const sign of [-1,1]) {
    const panel=new T.Group();scene.add(panel);doors.push(panel);
    box(panel,steel,0,1.32,0,1.24,2.64,.065);
    for(const side of [-1,1])box(panel,seam,.612*side,1.32,.035,.012,2.64,.018);
    box(panel,seam,0,.12,.04,1.21,.04,.014);
    box(scene,seam,sign*2.76,1.4,.16,3.05,3,.14);
    box(scene,steel,sign*1.29,1.32,.27,.11,2.64,.15);
    for(let i=0;i<10;i++)box(scene,steel,sign*(1.43+i*.19),1.4,.26,.185,3,.07);
    box(scene,rubber,sign*1.59,1.24,.32,.35,1.49,.096);
    for(let i=0;i<6;i++)for(let j=0;j<2;j++)box(scene,i===3&&j===1?led:steel,sign*(1.51+j*.15),.7+.143*i,.38,.093,.076,.03);
    plate(scene,sign<0?'B 4':'314',sign*1.59,1.74,.383,.31,.14);
  }
  box(scene,steel,0,2.78,.17,8,.36,.15);
  box(scene,bulb,0,2.52,.25,1.32,.045,.045);
  // 형광등, 벽지와 문틀
  box(scene,floor,0,-.095,-5,6,.16,10);
  box(scene,plaster,0,2.75,-5,6,.12,10);
  for(let i=0;i<9;i++) {
    const z=-.56-i*1.1;
    for(const sign of [-1,1]) {
      box(scene,wall,sign*2.34,1.35,z,.06,2.7,1.095);
      box(scene,seam,sign*2.29,.058,z,.05,.12,1.092);
      if(i%2===0) {
        box(scene,plaster,sign*1.92,1.32,z,.27,2.68,.42);
        box(scene,wall,sign*1.92,.15,z,.28,.29,.43);
      }
    }
    box(scene,seam,0,-.014,z,4.69,.006,.009);
    box(scene,seam,0,2.666,z,4.69,.046,.026);
    if(i%3===0) {
      box(scene,steel,0,2.62,z,1.4,.06,.4);
      for(const dz of [-.11,.11])box(scene,bulb,0,2.58,z+dz,1.33,.045,.045);
    }
  }
  box(scene,plaster,0,1.4,-9.95,6,3,.2);
  box(scene,free?bulb:rubber,0,1.05,-9.8,1.55,2.12,.1);
  plate(scene,'314',0,2.35,-9.7,.65,.23);
  function chair(x,z,rot) {
    const group=new T.Group();scene.add(group);
    group.position.set(x,0,z);group.rotation.y=rot;
    box(group,wood,0,.51,0,.61,.072,.56);
    for(const i of [-1,1]){
      box(group,steel,i*.257,.25,.223,.035,.5,.035);
      box(group,steel,i*.257,.57,-.214,.035,1.14,.035);
      box(group,steel,i*.257,.31,0,.026,.03,.45);
    }
    for(let i=0;i<3;i++)box(group,wood,0,.88+i*.112,-.224,.61,.103,.061);
    return group;
  }
  const seat=chair(0,-2.32,-.2);
  if(path==='hidden')for(const [x,z] of [[-1.18,-2.94],[1.28,-3.32],[.57,-4.25]])chair(x,z,.32*x);
  const boom=new T.Group();scene.add(boom);boom.position.set(.08,2.68,-2.02);
  box(boom,wire,0,-.92,0,.013,1.84,.013);
  put(boom,new T.CylinderGeometry(.047,.048,.18,16),steel,0,-1.905,0);
  put(boom,new T.SphereGeometry(.067,18,10),rubber,0,-2.017,0);
  box(boom,led,0,-1.938,.05,.018,.023,.009);
  if(inside)for(let i=0;i<15;i++){
    const side=i%2?1:-1,z=-2-.24*i;
    const curve=new T.CatmullRomCurve3([
      new T.Vector3(side*2.34,2.35,z),new T.Vector3(side*1.17,1.7+.8*Math.sin(i*3.1),z-.24),
      new T.Vector3(side*.82,.29+.65*Math.cos(i*.47),z),new T.Vector3(side*.32,-.04,-2.32)]);
    put(scene,new T.TubeGeometry(curve,18,.016,5,false),wire,0,0,0);
  }
  const warm=inside?0xff7739:0xffebbd;
  scene.add(new T.HemisphereLight(0xf9f5d1,0x524837,.68));
  const overhead=new T.SpotLight(warm,22,9,.85,.61,1.55);
  overhead.position.set(-.56,2.51,-1.65);overhead.target.position.set(.24,.18,-2.53);
  overhead.castShadow=!low;overhead.shadow.bias=-.0014;
  scene.add(overhead,overhead.target);
  for(const [x,y,z,col,power] of [[.36,1.69,1.7,0xb2dbdd,2],[0,1.95,-6.63,warm,12]]) {
    const lamp=new T.PointLight(col,power,6);lamp.position.set(x,y,z);scene.add(lamp);
  }
  let frame=0,time=0,disposed=false;
  function draw(t) {
    if(disposed)return;
    const f=path?ease((t-.12)/2.42):.53;
    const end=path?ease((t-1.8)/4.2):0;
    for(let i=0;i<2;i++)doors[i].position.x=(i?1:-1)*(.625+f*1.25);
    seat.rotation.y=-.2+(inside?1.81:.32)*end;
    boom.rotation.z=.12*Math.sin(t*2.34)*Math.exp(-t*.23);
    if(free)boom.position.y=2.68+end*2.11;
    eye.position.set(.075*end,1.34-.18*end,2.83-end*(inside?2.86:2.02));
    eye.lookAt(0,.93,-2.23);
    renderer.render(scene,eye);
  }
  function size(){
    const {clientWidth:w,clientHeight:h}=canvas;
    if(disposed||!w||!h)return;
    renderer.setSize(w,h,false);eye.aspect=w/h;eye.updateProjectionMatrix();draw(time);
  }
  const resize=new ResizeObserver(size);resize.observe(canvas);
  function skip(){cancelAnimationFrame(frame);time=6.5;draw(time);onCue(2);}
  if(path&&reduce)time=6.5;
  size();
  if(path&&!reduce){
    let start=performance.now(),cue=0;
    function tick(now){
      time=(now-start)/1000;
      if(time>cue*2.55+.65&&cue<2)onCue(++cue);
      draw(time);
      if(time<6.5)frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
  }else if(path)onCue(2);
  return {skip,stop(){
    disposed=true;cancelAnimationFrame(frame);resize.disconnect();
    const resources=new Set();
    scene.traverse(o=>{resources.add(o.geometry);resources.add(o.material?.map);resources.add(o.material);});
    for(const x of resources)x?.dispose();
    overhead.shadow.dispose();renderer.dispose();renderer.forceContextLoss();
  }};
}
