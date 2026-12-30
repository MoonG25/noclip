// 성장판 전용 · 캠코더 공간의 손에 새 관절을 연결하고 바닥에 손가락 그림자를 투영한다.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function deform(g,step){
  const {player:p,level:l}=g,hand=p.hand,thumb=hand.children[1],old=thumb.scale.clone();
  const fingers=new T.Group();
  thumb.add(fingers);
  const blotches=new T.Group();
  hand.add(blotches);
  const joints=[],geometry=new T.SphereGeometry(1,10,8);
  const bone=new T.MeshBasicMaterial({color:0xa78d76,fog:false});
  const tendon=new T.MeshBasicMaterial({color:0x56212b,fog:false});
  const nail=new T.MeshBasicMaterial({color:0xd5c3a8,fog:false});
  thumb.scale.set(1+.03*step,1+.061*step,1+.058*step);
  function ellipsoid(parent,m,x,y,z,w,h,d){
    const o=new T.Mesh(geometry,m);
    o.position.set(x,y,z);o.scale.set(w,h,d);parent.add(o);
    return o;
  }
  for(let i=0;i<3+step;i++){
    ellipsoid(blotches,tendon,49+i*3,19-i*2,47+i*4,5,3,6);
    ellipsoid(fingers,tendon,7+i*4,45-i*1.34,-21+i*4,3,2,5);
  }
  for(let i=0;i<step;i++){
    const joint=new T.Group();
    joint.position.set(9+i*9,42-i*4,-22+i*13);
    joint.rotation.y=-.38+i*.19;
    fingers.add(joint);joints.push(joint);
    ellipsoid(joint,tendon,0,0,0,6,6,7);
    ellipsoid(joint,bone,-7,5,-6,4.7,5,11).rotation.set(.42,.75,.16);
    const knuckle=new T.Group();
    knuckle.position.set(-13,10,-12);
    joint.add(knuckle);
    ellipsoid(knuckle,tendon,0,0,0,5,5,5);
    ellipsoid(knuckle,bone,-6,1,-11,3.4,4,13).rotation.set(.1,.51,0);
    ellipsoid(knuckle,nail,-10,-2,-22,2.45,2.3,9).rotation.set(-.67,.24,0);
    joint.userData.distal=knuckle;
  }
  const pieces=[new T.CircleGeometry(.17,24).scale(1,1.46,1).translate(0,.28,0)];
  for(let i=0;i<2+step;i++){
    const angle=.27*(i-1.4);
    pieces.push(new T.CircleGeometry(.033,16).scale(1,6.7+step,1).translate(0,.61,0).rotateZ(angle));
  }
  const shade=new T.Mesh(mergeGeometries(pieces),new T.MeshBasicMaterial({
    color:0x170c0a,transparent:true,opacity:.21+step*.08,depthWrite:false,
  }));
  for(const shape of pieces)shape.dispose();
  shade.rotation.x=-Math.PI/2;l.root.add(shade);
  return {
    update(time){
      const move=g.settings.comfort||g.settings.reduceFlash?0:Math.sin(time*2.45);
      for(const [i,joint] of joints.entries()){
        joint.rotation.z=.18*i+move*.074;
        joint.userData.distal.rotation.x=-.46+move*.25;
      }
      shade.position.set(p.pos.x,l.groundAt(p.pos.x,p.pos.z)+.016,p.pos.z);
      shade.rotation.z=p.yaw-.24;
      shade.visible=!p.frozen&&!p.inWater;
    },
    dispose(){
      thumb.scale.copy(old);
      fingers.removeFromParent();blotches.removeFromParent();shade.removeFromParent();
      for(const o of [geometry,bone,tendon,nail,shade.geometry,shade.material])o.dispose();
    }
  };
}
