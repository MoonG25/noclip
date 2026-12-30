// 성장판 침식 구역 · 기존 지도와 충돌체는 그대로 두고 빈 칸의 녹음 흔적을 복원한다.
import * as T from 'three';
import {DX,DY,WALL} from '../../src/world/grid.js';
import {workshop} from '../lab/workshop.js';

export function locate(l){
  const g=l.grid;
  const used=new Set([g.cellAt(l.exit.x,l.exit.z),l.layout.spawn,l.layout.entityCell,
    ...l.items.map(o=>g.cellAt(o.x,o.z))]);
  const choices=[];
  for(let k=0;k<g.size;k++){
    const d=l.spawnDist[k];
    if(d<2||used.has(k)||l.lockedCells?.has(k))continue;
    const x=g.centerX(k),z=g.centerZ(k);
    if(l.hitsCollider(x,z,.55))continue;
    const ways=[0,1,2,3].filter(dir=>g.edge(k,dir)!==WALL);
    for(const dir of ways){
      const near=g.neighbor(k,dir);
      if(l.spawnDist[near]>=d||l.lockedCells?.has(near))continue;
      const dx=DX[dir],dz=DY[dir];
      if([-.92,.45,1,1.48].some(n=>l.hitsCollider(x+n*dx,z+n*dz,.37)))continue;
      const priority=(ways.length-1)*13+Math.abs(d-5)+(l.isWaterAt(x,z)?50:0);
      choices.push({cell:k,x,z,yaw:Math.atan2(dx,dz),priority,
        door:{x:x+dx*1.48,z:z+dz*1.48},record:{x:x-dx*.92,z:z-dz*.92}});
    }
  }
  return choices.sort((a,b)=>a.priority-b.priority)[0];
}
export function buildAnnex(l) {
  const q=locate(l);
  if(!q)return null;
  const w=workshop(),{scene,box,pipe,print,material,shadow}=w;
  const group=new T.Group();
  const dark=material({color:0x170f10},true),metal=material({color:0x553b30},true);
  const neon=material({color:0xff7c61},true),stripe=material({color:0xbcb39e},true);
  const drape=material({color:0x490e13,transparent:true,opacity:.68,depthWrite:false},true);
  const half=Math.PI/2;
  // 두 겹 문틀과 넝쿨 같은 자기테이프, 네 줄의 마이크와 비어 있는 의자.
  for(const z of [-1.38,1.25]){
    box(scene,dark,0,2.36,z,2.81,.15,.18);
    box(scene,neon,0,2.30,z+.102,2.6,.022,.012);
    for(const side of [-1,1]){
      box(scene,metal,1.30*side,1.17,z,.125,2.34,.162);
      box(scene,neon,1.25*side,1.17,z+.086,.018,2.24,.018);
    }
  }
  for(const side of [-1,1]){
    for(let i=0;i<13;i++) {
      const z=-1.24+i*.20,h=1.82+.21*Math.sin(i*8.3);
      box(scene,drape,1.31*side,2.36-h/2,z,.029,h,.227,0,.29*Math.sin(i*1.92));
    }
    box(scene,neon,1.26*side,.025,0,.018,.015,2.48);
    box(scene,metal,1.29*side,2.331,0,.13,.15,2.61);
  }
  for(let i=0;i<9;i++)box(scene,dark,0,2.39,-1.2+i*.29,2.54,.04,.172);
  box(scene,drape,0,1.22,-1.44,2.61,2.38,.023);
  print(scene,0,1.76,-1.36,1.30,.273,'314　｜　채널 04','#ffdbb4','#45191a');
  print(scene,0,1.46,-1.36,1.08,.155,'NO. 96-1015　/　03:14','#ffd296','#281115');
  for(const x of [-.93,-.58,.58,.93]){
    const y=Math.abs(x)>.7?.82:1.26;
    pipe(scene,dark,x,(2.4+y)*.5,-.72,.009,2.4-y);
    pipe(scene,metal,x,y,-.72,.061,.27);
    pipe(scene,stripe,x,y-.073,-.72,.071,.137);
    for(let i=0;i<4;i++)pipe(scene,dark,x,y-.127+i*.037,-.72,.074,.008);
    pipe(scene,neon,x,y+.056,-.72,.068,.02);
  }
  shadow(scene,0,.022,-.69,2.24,1.68);
  for(const x of [-.265,.265])for(const z of [-1.06,-.58]){
    const h=z<-.8?1.09:.56;
    pipe(scene,metal,x,h*.5,z,.028,h);
  }
  box(scene,metal,0,.55,-.81,.62,.088,.583);
  box(scene,metal,0,.99,-1.059,.624,.188,.069);
  box(scene,stripe,0,.893,-.945,.425,.231,.039,-.13);
  box(scene,dark,0,.825,-.91,.397,.071,.009,-.13);
  for(const x of [-.118,.118])pipe(scene,dark,x,.909,-.911,.043,.031,half);
  box(scene,neon,0,.585,-.8,.56,.009,.458);
  w.bake();
  group.add(...scene.children.slice());
  group.position.set(q.x,l.groundAt(q.x,q.z),q.z);
  group.rotation.y=q.yaw;
  l.root.add(group);
  const home={object:group,x:q.x,z:q.z};
  if(l.wrap)l.homes.push(home);
  const dispose=()=>{
    const idx=l.homes.indexOf(home);
    if(idx!==-1)l.homes.splice(idx,1);
    group.removeFromParent();w.dispose();
  };
  return {...q,group,dispose};
}
