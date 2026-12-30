// 제4채널 · 길을 막지 않는 회차 전용 정비 지점
import {BoxGeometry,Group,Mesh,MeshBasicMaterial,MeshLambertMaterial} from 'three';
import {direction} from '../../src/horror/director/index.js';

export function installStation(s){
  const {a,g:{level:l}}=s,grid=l.grid;
  const path=grid.findPath(l.layout.spawn,grid.cellAt(l.exit.x,l.exit.z),null,[]);
  const spots=[];
  for(const cell of path){
    const x=grid.centerX(cell),z=grid.centerZ(cell);
    if(l.spawnDist[cell]<4||l.spawnDist[cell]>18||l.hitsCollider(x,z,.5))continue;
    if(l.items.some(it=>grid.distance(it.x,it.z,x,z)<1.7))continue;
    spots.push({x,z});
  }
  if(!spots.length)return;
  const pos=spots[Math.abs(a.seed|0)%spots.length];
  const mesh=new Group(),geometry=new BoxGeometry(1,1,1);
  const dark=new MeshLambertMaterial({color:0x203434});
  const glow=new MeshBasicMaterial({color:0x74ffdc});
  function box(x,y,z,w,h,d,mat){
    const panel=new Mesh(geometry,mat);
    panel.position.set(x,y,z);panel.scale.set(w,h,d);mesh.add(panel);
  }
  // Suspended service relay and illuminated cross. No added collision volume.
  box(0,0,0,.57,.49,.3,dark);
  box(0,.08,0,.58,.05,.31,glow);
  box(0,-.08,0,.18,.05,.31,glow);
  box(0,-.08,0,.05,.18,.31,glow);
  box(0,.6,0,.03,1,.03,dark);
  mesh.position.set(pos.x,l.wallH-1,pos.z);
  l.root.add(mesh);
  s.station={mesh,pos,geometry,dark,glow};
}
export function nearStation(s){
  if(!s.station)return false;
  const {player:p,level:l}=s.g,{x,z}=s.station.pos;
  return l.grid.distance(p.pos.x,p.pos.z,x,z)<2.5&&l.lineOfSight(p.pos.x,p.pos.z,x,z);
}
export function stationCue(s){
  const {player:p,level:l}=s.g,q=s.station.pos;
  s.station.mesh.position.x=p.pos.x+l.grid.deltaX(q.x-p.pos.x);
  s.station.mesh.position.z=p.pos.z+l.grid.deltaZ(q.z-p.pos.z);
  return nearStation(s)?'추가 전력 +20':'정비기 '+direction(p,l,q)+' '+Math.round(l.grid.distance(p.pos.x,p.pos.z,q.x,q.z))+'m';
}
export function releaseStation(s){
  if(!s.station)return;
  const {mesh,dark,glow,geometry}=s.station;
  mesh.removeFromParent();geometry.dispose();dark.dispose();glow.dispose();
  s.station=null;
}
