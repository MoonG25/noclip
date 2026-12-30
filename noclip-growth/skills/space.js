// 제4채널 · 이동 후보 계산. 잠긴 출구와 필수품 칸은 관통용으로 지정하지 않는다.
import {Mesh, MeshBasicMaterial, RingGeometry} from 'three';
const dx=[1,-1,0,0],dz=[0,0,1,-1];
export const dist=(l,p,q)=>l.grid.distance(p.x,p.z,q.x,q.z);
const cell=(l,p)=>l.grid.cellAt(p.x,p.z);
const center=(l,k)=>({x:l.grid.centerX(k),z:l.grid.centerZ(k)});
function forbidden(l,k){
  return k<0||l.spawnDist[k]<0||l.lockedCells?.has(k)||cell(l,l.exit)===k||
    l.items.some(o=>o.type===l.theme.goal.item && cell(l,o)===k);
}
function pass(l,k){
  return l.spawnDist[k]>=0&&!l.lockedCells?.has(k)&&(l.exit.unlocked||cell(l,l.exit)!==k);
}
function valid(l,p){
  const {x,z}=p;
  return Number.isFinite(x)&&Number.isFinite(z)&&x>=0&&z>=0&&x<l.grid.width&&z<l.grid.depth&&
    pass(l,cell(l,p))&&!l.hitsCollider(x,z,.35);
}
function reachable(l,p,q){
  const src=cell(l,p),dest=cell(l,q);
  return src===dest||l.grid.findPath(src,dest,k=>pass(l,k),[]).length>0;
}
export function thinWalls(l) {
  const {grid:g}=l,faces=[];
  if(l.wrap)return faces;
  for(let k=0;k<g.size;k++)for(let d=0;d<4;d++) {
    const to=g.neighbor(k,d);
    if(g.edge(k,d)!==1||forbidden(l,k)||forbidden(l,to)||l.reserved?.has([g.col(k),g.row(k),d].join(',')))continue;
    // Allow only interior partitions for which a normal walking detour exists.
    if(Math.abs(l.spawnDist[k]-l.spawnDist[to])>3)continue;
    const x=g.centerX(k)+dx[d]*g.S/2,z=g.centerZ(k)+dz[d]*g.S/2;
    const dest={x:x+dx[d]*.85,z:z+dz[d]*.85};
    if(valid(l,dest)&&valid(l,{x:x-dx[d]*.85,z:z-dz[d]*.85}))faces.push({k,d,x,z,dest});
  }
  return faces;
}
export function partition(s) {
  const {level:l,player:p}=s.g;
  if(l.wrap)return;
  return s.partitions?.find(o=>o.k===cell(l,p.pos)&&dist(l,p.pos,o)<=1.3&&
    -Math.sin(p.yaw)*dx[o.d]-Math.cos(p.yaw)*dz[o.d]>.78&&l.grid.edge(o.k,o.d)===1&&
    !forbidden(l,cell(l,o.dest))&&valid(l,o.dest)&&reachable(l,p.pos,o.dest));
}
export function safePosition(s,q) {
  const {level:l,entity:e}=s.g;
  return valid(l,q)&&(!e.active||dist(l,e.pos,q)>5);
}
export function relocate(s,id){
  const {a,g}=s,{player:p,level:l}=g;
  const dest=id===190?partition(s)?.dest:a.skills.safe.find(q=>q.level===a.level&&q.seed===a.seed&&
    a.seconds-q.at>=2&&a.seconds-q.at<=12&&dist(l,q,p.pos)>2&&safePosition(s,q)&&reachable(l,p.pos,q));
  if(!dest)return false;
  p.pos.x=dest.x;p.pos.z=dest.z;
  p.vel.set(0,0);
  g.recording.previous.copy(p.pos);
  return true;
}
export function deathSpot(s) {
  const {a,p,g:{level:l}}=s;
  const r=p.history.findLast(r=>r.level===a.level&&r.outcome==='death'&&r.pos);
  if(!r||p.skills.memories.includes(r.id))return;
  const old=l.grid.cellAt(r.pos[0],r.pos[2]);
  // Grid's BFS workspace is shared. Capture reachability before the nearest-cell flood.
  const fromSpawn=l.grid.distances(l.layout.spawn,i=>pass(l,i));
  const k=l.grid.nearestCell(old,i=>fromSpawn[i]>=2&&valid(l,center(l,i)));
  if(k>=0)return {...center(l,k),id:r.id};
}
export function lure(g){
  const {level:l,entity:e,player:p}=g;
  if(!e.active)return false;
  for (let r=7;r>=2;r-=.5) {
    const q={x:p.pos.x-r*Math.sin(p.yaw),z:p.pos.z-r*Math.cos(p.yaw)};
    if(!valid(l,q)||!l.lineOfSight(p.pos.x,p.pos.z,q.x,q.z)||!reachable(l,p.pos,q))continue;
    if(!e.hear(q.x,q.z,24,l))return false;
    g.audio.cue('step',q.x,q.z);
    return true;
  }
  return false;
}
export function markers(s){
  const {a,g}=s,l=g.level,t=a.skills;
  const objects=[];
  function mark(q,y,r,color) {
    if(!q)return;
    const m=new Mesh(new RingGeometry(r*.75,r,8),new MeshBasicMaterial({color,depthTest:false,transparent:true,opacity:.77}));
    m.position.set(q.x,y,q.z);
    m.quaternion.copy(g.camera.quaternion);
    m.renderOrder=9;
    l.root.add(m);objects.push(m);
  }
  function clear(){
    for(const o of objects){o.removeFromParent();o.geometry.dispose();o.material.dispose()}
    objects.length=0;
  }
  function show(){
    clear();
    if(t.until[188]>a.seconds)t.path.forEach((pos,i)=>mark(pos,.35,.06+i*.01,0xf6bf72));
    if(t.until[200]>a.seconds){
      if(s.secret>=0)mark(center(l,s.secret),1.3,.48,0xff764c);
      mark(l.items.find(o=>o.type==='tape'&&!o.taken),.6,.25,0xffeac3);
    }
    if(t.until[187]>a.seconds)mark(t.anchor,1,.2,0x96ffdc);
    if(t.memory&&!t.uses[198])mark(t.memory,.8,.25,0xe99cab);
  }
  return {show,clear,face:()=>{for(const o of objects)o.quaternion.copy(g.camera.quaternion)}};
}
