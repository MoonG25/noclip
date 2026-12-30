// NOCLIP 성장판 · 준비실의 장비·진열품. 회전과 시점 변경 때만 다시 그린다.
import * as T from 'three';

const ink=0x111719, graphite=0x343b3e, steel=0x7e8888, gold=0xca9551, red=0xb04521;
function tools(model) {
  function add(geo,color,x,y,z) {
    const mat=color?.isMaterial?color:new T.MeshStandardMaterial({color,roughness:.47,metalness:.31});
    const obj=new T.Mesh(geo,mat);
    obj.position.set(x,y,z); model.add(obj);
    return obj;
  }
  const box=(w,h,d,color,x,y,z)=>add(new T.BoxGeometry(w,h,d),color,x,y,z);
  const tube=(w,r,color,x,y=0,z=0,r2=r)=>add(new T.CylinderGeometry(r,r2,w,48).rotateZ(-Math.PI/2),color,x,y,z);
  function label(text,x,y,z,w,h,light=false) {
    const canvas=document.createElement('canvas');
    canvas.width=640;canvas.height=Math.round(640*h/w);
    const ctx=canvas.getContext('2d');
    ctx.fillStyle=light?'#c9bb99':'#151c1f';ctx.fillRect(0,0,640,canvas.height);
    ctx.fillStyle=light?'#242218':'#e6dec5';
    ctx.font='bold '+Math.round(canvas.height*.68)+'px Consolas, monospace';
    ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillText(text,320,canvas.height*.51,590);
    const map=new T.CanvasTexture(canvas); map.colorSpace=T.SRGBColorSpace;
    return add(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}),x,y,z);
  }
  return {box,tube,label};
}

function torch(model,m) {
  const {box,tube,label}=tools(model);
  const k=m.cone, color=m.torchTint||graphite;
  tube(3.1,.37,color,-.55);
  tube(.22,.42,ink,-2.14);
  for(let i=0;i<14;i++)tube(.044,.386,i===13?steel:ink,-1.96+i*.093);
  tube(.18,.40,gold,.36);
  tube(.62,.68*k,color,.87,0,0,.37);
  for(let i=0;i<4;i++)tube(.08,.71*k,ink,1.18+i*.11);
  tube(.15,.68*k,gold,1.63);
  tube(.08,.67*k,ink,1.736);
  tube(.02,.60*k,steel,1.782);
  tube(.02,.51*k,new T.MeshStandardMaterial({color:0x91a0a3,metalness:.8,roughness:.22}),1.804);
  tube(.02,.19*k,new T.MeshBasicMaterial({color:0xffe7a7}),1.826);
  box(.49,.08,.26,ink,-.17,.39,0);
  box(.24,.07,.18,red,-.11,.46,0);
  label('CR-24',-.23,0,.378,.78,.2);
  for(let i=0;i<m.cellRank;i++)tube(.03,.412,gold,-2.18-i*.055);
  for(let i=0;i<m.mirrorRank;i++)tube(.025,.68*k,steel,1.31+i*.078);
  const light=new T.SpotLight(0xffd8a0,3*m.range,4*m.range,.36*m.cone,.7);
  light.position.set(1.88,0,0); light.target.position.set(4,-1,0);
  model.add(light,light.target);
}
function camera(model,m) {
  const {box,tube,label}=tools(model);
  const shell=m.cameraTint||graphite;
  box(2.48,1.31,1.08,shell,-.38,0,0);
  box(2.54,.14,1.15,ink,-.38,-.59,0);
  box(1.71,.95,.14,ink,-.55,.06,.57);
  box(1.57,.83,.06,shell,-.55,.06,.67);
  label('VIDEO  8',-.55,.19,.709,1.34,.29);
  label('NCL   /   96.10',-.55,-.13,.709,1.31,.17,true);
  for(let i=0;i<9;i++)box(.18,.026,.04,ink,.53,-.35+i*.089,.55);
  for(const x of [-1.2,.32])box(.15,.31,.19,ink,x,.78,-.21);
  box(1.71,.156,.27,ink,-.42,.99,-.21);
  box(.17,.16,.155,red,.71,.45,.50);
  const battery=.37+.034*m.cellRank;
  box(battery,1.19,.91,ink,-1.61-battery*.5,-.025,0);
  for(let i=0;i<5;i++)box(battery-.1,.044,.04,i<m.cellRank?gold:steel,-1.61-battery*.5,.32-i*.124,.465);
  // 사운드 분리 회로의 구리 띠, 상단 지향성 마이크, 접안 렌즈
  tube(.82,.125,steel,.65,.72,.31);
  for(let i=0;i<8;i++)tube(.04,.144,i<m.micRank?gold:ink,.57+i*.07,.72,.31);
  tube(.57,.18,graphite,-1.38,.74,.23);
  tube(.22,.225,ink,-1.77,.74,.23,.29);
  const k=m.lens;
  tube(.88,.51*k,ink,1.19);
  tube(.08,.545*k,gold,1.22);
  for(let i=0;i<5;i++)tube(.052,.56*k,graphite,1.32+i*.08);
  tube(.34,.67*k,shell,1.87,0,0,.53*k);
  tube(.04,.67*k,ink,2.06);
  tube(.032,.56*k,steel,2.087);
  tube(.025,.521*k,ink,2.12);
  tube(.015,.40*k,0x1a5459,2.15);
  tube(.017,.29*k,0x092434,2.17);
  tube(.017,.085*k,0x7eb8be,2.19,.18,.18);
}
function cabinet(model,records,selected,trophy) {
  const {box,tube,label}=tools(model);
  const n=Math.max(records.length,4), pitch=5.45/n;
  box(6.1,2.04,.12,0x202722,0,0,-.43);
  for(const y of [-1,1])box(6.1,.1,1.2,0x685343,0,y,0);
  for(const x of [-3,3])box(.13,2.1,1.2,0x685343,x,0,0);
  for(let i=0;i<n;i++) {
    const x=(i-(n-1)*.5)*pitch;
    if(i)box(.065,1.91,.88,graphite,x-pitch*.5,0,0);
    if(!records[i]){label('—',x,0,-.35,.6,.27); continue;}
    if(trophy) {
      box(pitch*.82,.24,.64,ink,x,-.82,0);
      label(('0'+(i+1)).slice(-2),x,-.82,.328,.44,.18,true);
      const a=tube(.11,Math.min(pitch*.37,.51),i%2?steel:gold,x,-.07,.22);
      a.rotation.y=-Math.PI/2;
      label('★',x,-.07,.284,.38,.38);
      box(.12,.25,.12,gold,x,-.59,.22);
    } else {
      const z=selected===i?.45:0;
      box(pitch*.78,1.72,.44,ink,x,-.08,z);
      label(records[i].code,x,.52,z+.229,pitch*.68,.29,true);
      box(pitch*.68,.55,.10,graphite,x,-.02,z+.214);
      for(const sign of [-1,1]) {
        const rx=x+pitch*.17*sign;
        tube(.042,Math.min(.17,pitch*.14),0xaba594,rx,-.023,z+.27).rotation.y=-Math.PI/2;
        tube(.044,.048,ink,rx,-.023,z+.29).rotation.y=-Math.PI/2;
      }
      label('T-120',x,-.55,z+.23,pitch*.58,.16);
    }
  }
}
export function display(canvas,spec,mode,items=[],selected=-1) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
  renderer.setPixelRatio(1.5);
  const scene=new T.Scene(), cam=new T.OrthographicCamera(-3,3,1.5,-1.5,.01,70);
  scene.background=new T.Color(0x111c1d);
  const model=new T.Group();
  const bench=mode==='torch'||mode==='camera';
  if(bench) (mode==='camera'?camera:torch)(model,spec);
  else cabinet(model,items,selected,mode==='trophies');
  scene.add(model,new T.HemisphereLight(0xdff4ff,0xa57c62,2.3));
  for(const [color,power,x,y,z] of [[0xffe6b6,3.6,4,6,5],[0x94ebd4,5,-4,2,-3]]) {
    const key=new T.DirectionalLight(color,power); key.position.set(x,y,z);scene.add(key);
  }
  const grid=new T.GridHelper(28,56,0x57867a,0x264239);grid.position.y=bench?-1.05:-1.065;
  scene.add(grid);
  const ground=new T.Mesh(new T.PlaneGeometry(30,30),new T.MeshStandardMaterial({color:0x07100e,roughness:.88}));
  ground.rotation.x=-Math.PI/2;ground.position.y=grid.position.y-.003;scene.add(ground);
  const pad=document.createElement('canvas');pad.width=pad.height=128;
  const pen=pad.getContext('2d'), env=pen.createRadialGradient(64,64,0,64,64,64);
  env.addColorStop(0,'#000e');env.addColorStop(.67,'#0009');env.addColorStop(1,'#0000');
  pen.fillStyle=env;pen.fillRect(0,0,128,128);
  const shade=new T.Mesh(new T.PlaneGeometry(bench?5.5:8,2.15),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(pad),transparent:true,depthWrite:false
  }));
  shade.rotation.x=-Math.PI/2;shade.position.y=grid.position.y+.012;model.add(shade);
  cam.position.set(0,bench?3.75:1.7,11);cam.lookAt(0,0,0);
  let yaw=bench?-.54:-.1, first;
  function draw() {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const ratio=w/h, scale=Math.max(bench?Math.max(1.48,1.01+Math.abs(Math.sin(yaw))*.65):1.38,(bench?3.4:3.6)/ratio);
    Object.assign(cam,{left:-scale*ratio,right:scale*ratio,top:scale,bottom:-scale});
    cam.updateProjectionMatrix();
    model.rotation.y=yaw;
    renderer.setSize(w,h,false);
    renderer.render(scene,cam);
  }
  const resize=new ResizeObserver(draw);
  resize.observe(canvas);
  if (bench) {
    canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);first=e.clientX;};
    canvas.onpointermove=e=>{
      if(!canvas.hasPointerCapture(e.pointerId))return;
      yaw+=(e.clientX-first)*.012;first=e.clientX;draw();
    };
  }
  draw();
  return {
    turn(dir) { yaw+=dir*.5; draw(); },
    dispose(){
      resize.disconnect();canvas.onpointerdown=canvas.onpointermove=null;
      scene.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose();});
      renderer.dispose();renderer.forceContextLoss();
    },
  };
}
