// 제4채널 · 주 개체가 가까우면 양보하는 두 번째 개체. 정신력만 건드린다.
import {Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, SphereGeometry, ConeGeometry} from 'three';
import {nextWaypoint, visible, openCenter} from '../../src/horror/creatures/navigation.js';

function part(parent,geo,mat,x,y,z,w,h,d){
  const mesh=new Mesh(geo,mat);
  mesh.scale.set(w,h,d);mesh.position.set(x,y,z);parent.add(mesh);
  return mesh;
}
export function crest(entity,rare){
  const group=new Group();
  const spike=new ConeGeometry(.05,.29,6);
  const black=new MeshLambertMaterial({color:0x231b15});
  const ivory=new MeshBasicMaterial({color:rare?0xf4e4c5:0xd78444});
  for(const i of rare?[-1,0,1]:[-1,1]){
    const root=new Group();
    root.rotation.z=-i*.56;
    root.position.set(i*.068,.08,-.012);
    part(root,spike,black,0,.115,0,1,1,1);
    part(root,spike,ivory,0,.24,0,.42,.46,.42);
    group.add(root);
  }
  entity.head.add(group);
  return ()=>{group.removeFromParent();spike.dispose();black.dispose();ivory.dispose()};
}
export function makeEcho(s){
  const {g,a}=s,l=g.level;
  if(a.level===2||a.original)return;
  const mesh=new Group(),sphere=new SphereGeometry(1,10,9);
  const ash=new MeshLambertMaterial({color:0x171116});
  const ivory=new MeshBasicMaterial({color:0xe9dbc3});
  const hole=new MeshBasicMaterial({color:0x1b060d});
  const body=part(mesh,sphere,ash,0,.84,0,.24,.69,.13);
  part(mesh,sphere,ivory,0,1.55,.04,.135,.195,.115);
  part(mesh,sphere,hole,0,1.49,.148,.018,.067,.018);
  const arms=[];
  for (const side of [-1,1]){
    const arm=part(mesh,sphere,ash,side*.275,.865,0,.045,.53,.045);
    arm.rotation.z=side*.11;arms.push(arm);
    part(mesh,sphere,hole,side*.05,1.59,.145,.031,.011,.01);
  }
  const start=l.grid.nearestCell(l.layout.spawn,k=>l.spawnDist[k]>=4&&!!openCenter(l,l.xy(k)));
  if(start<0){
    sphere.dispose();ash.dispose();ivory.dispose();hole.dispose();
    return;
  }
  const point=openCenter(l,l.xy(start));
  const state=a.echo??={...point,grace:11,cooldown:0};
  const pos=mesh.position;
  pos.set(state.x,0,state.z);
  const actor={pos};
  mesh.visible=false;l.root.add(mesh);
  let goal=null,routeAt=0,near=false;
  function step(dt){
    const {player:p,entity:e}=g;
    if(a.seconds<state.grace||a.seconds<state.cooldown||e.chasing||e.active&&e.dist<12||p.focused) {
      mesh.visible=false;near=false;return;
    }
    mesh.visible=true;
    const d=pos.distanceTo(p.pos);
    if(d<7&&!near){
      g.audio.cue('tick',pos.x,pos.z,.5);
      state.contactAt=a.seconds+1.5;
    }
    near=d<7;
    const hidden=p.crouch>.5;
    const direct=visible(l,pos,p.pos,d);
    if(d<1.1&&direct&&!hidden&&a.seconds>=state.contactAt){
      p.sanity=Math.min(p.sanity,Math.max(.16,p.sanity-.18));
      state.cooldown=a.seconds+20;
      mesh.visible=false;near=false;
      g.audio.cue('hiss',pos.x,pos.z,.42);g.hud.message('두 번째 그림자가 정신력을 가져갔다.');
      return;
    }
    const t=a.seconds*3;
    body.rotation.z=.09*Math.sin(t*.8);
    arms[0].rotation.x=.35*Math.sin(t);arms[1].rotation.x=-arms[0].rotation.x;
    mesh.rotation.y=Math.atan2(p.pos.x-pos.x,p.pos.z-pos.z);
    if(hidden||d<.8)return;
    if(a.seconds>=routeAt){
      routeAt=a.seconds+.45;
      const [next]=l.findPath(...l.cellAt(pos.x,pos.z),...l.cellAt(p.pos.x,p.pos.z));
      goal=next?openCenter(l,next):null;
    }
    const dest=direct?p.pos:goal;
    if(!dest)return;
    const q=nextWaypoint(actor,l,dest,dt);
    if(!q)return;
    const dx=q.x-pos.x,dz=q.z-pos.z;
    const move=Math.min(1,dt*1.48/Math.max(.01,Math.hypot(dx,dz)));
    pos.x+=move*dx;pos.z+=move*dz;
    l.colliders.resolve(pos,.25);
    state.x=pos.x;state.z=pos.z;
  }
  return {mesh,step,get near(){return near},
    dispose(){
      mesh.removeFromParent();sphere.dispose();ash.dispose();ivory.dispose();hole.dispose();
    }};
}
