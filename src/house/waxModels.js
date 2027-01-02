import * as T from 'three';
import { floorAt } from './map.js';
import { texture } from './studio.js';
import { Sculpt } from './waxSculpt.js';
import { uniform } from './waxUniform.js';
import { portrait } from './waxPortrait.js';
import { wardrobe, trays, salverCuff } from './waxWardrobe.js';
import { waxPose } from './waxMotion.js';
import { rainExposure } from './rainExposure.js';

// A retry can reuse the sealed casts, but leaving the level must not pin
// their buffers for the rest of the game. Only the live factory owns a pool.
let previous;
function castPool(){
  const live=previous?.deref();
  if(live)return live;
  const cache=new Map(), buffers=new Map();
  // Several uniforms have the same topology and joint assignment. Compare
  // every element before sharing an immutable attribute across the cast.
  function share(key,a) {
    const id=key+'/'+a.array.length;
    const old=buffers.get(id);
    if(old && old.array.constructor===a.array.constructor) {
      const x=old.array,y=a.array;
      let i=0;
      while(i<x.length && x[i]===y[i])i++;
      if(i===x.length)return old;
    }
    buffers.set(id,a);
    return a;
  }
  function build(person){
    if(cache.has(person))return cache.get(person);
    const cloth=new Sculpt(), skin=new Sculpt(), glass=new Sculpt(), low=new Sculpt(true);
    uniform(person,cloth,skin,glass);
    portrait(person,skin.at(2),glass.at(2),cloth.at(2));
    uniform(person,low,low,low);
    portrait(person,low.at(2),low,low);
    const parts=[cloth,skin,glass,low].map(mesh=>{
      const geometry=mesh.finish();
      geometry.setIndex(share('index',geometry.index));
      for(const key of ['skinIndex','skinWeight','color'])
        geometry.setAttribute(key,share(key,geometry.getAttribute(key)));
      return geometry;
    });
    cache.set(person,parts);
    return parts;
  }
  previous=new WeakRef(build);
  return build;
}

// A sculpted vertex belongs to exactly one joint. Keep Three's CPU skin
// attributes for picking, but fetch just that joint in the vertex shader.
function rigidSkin(shader) {
  shader.vertexShader=shader.vertexShader
    .replace('#include <skinbase_vertex>', 'mat4 jointMatrix = getBoneMatrix( skinIndex.x );')
    .replace('#include <skinnormal_vertex>', `
      mat4 skinMatrix = bindMatrixInverse * jointMatrix * bindMatrix;
      objectNormal = (skinMatrix * vec4(objectNormal, 0.0)).xyz;`)
    .replace('#include <skinning_vertex>', `
      vec4 skinVertex = bindMatrix * vec4(transformed, 1.0);
      transformed = (bindMatrixInverse * (jointMatrix * skinVertex)).xyz;`);
}

// A stationary or watched cast can be drawn hundreds of times without
// changing its bone texture. Parent transforms still invalidate the pose.
class CastSkeleton extends T.Skeleton {
  dirty=true;
  parentWorld=new T.Matrix4();
  update(){
    const world=this.bones[0].parent.matrixWorld;
    if(!this.dirty && this.parentWorld.equals(world))return;
    this.parentWorld.copy(world);
    this.dirty=false;
    super.update();
  }
}

const joints=['bodice','neck','head','sleeveL','cuffL','handL','sleeveR','cuffR','handR',
  'thighL','calfL','shoeL','thighR','calfR','shoeR','prop','skirt'];
const up=new T.Vector3(0,1,0),down=new T.Vector3(0,-1,0),direction=new T.Vector3();

function link(b,a,end,restLength) {
  b.position.copy(a);
  direction.subVectors(end,a);
  b.scale.y=direction.length()/Math.abs(restLength);
  b.quaternion.setFromUnitVectors(restLength>0?up:down,direction.normalize());
}
function pivot(b,pos,rotation) {
  b.position.copy(pos);
  b.rotation.copy(rotation);
}
const sleeveEnd=new T.Vector3();
function placeBones(b,pose,id) {
  const {hip,chest,head,headRot,arms,legs,prop,propRot}=pose;
  link(b[0],hip,chest,.4);
  link(b[1],chest,head,.25);
  pivot(b[2],head,headRot);
  for(let i=0;i<2;i++){
    const {shoulder,elbow,wrist,handRot}=arms[i], {thigh,knee,ankle,footRot}=legs[i];
    link(b[3+i*3],shoulder,elbow,-.299);
    // The cuff ends behind the reverse-bent wrist. Following the tray frame
    // keeps both sleeves under its rim even at the steepest tilt.
    const carries=trays[id]&&(id!=='W07'||i===0);
    const end=carries?sleeveEnd.fromArray(salverCuff(id,2*i-1)).applyEuler(handRot).add(wrist):wrist;
    link(b[4+i*3],elbow,end,-.294);
    pivot(b[5+i*3],wrist,handRot);
    link(b[9+i*3],thigh,knee,-.472);
    link(b[10+i*3],knee,ankle,-.461);
    pivot(b[11+i*3],ankle,footRot);
  }
  pivot(b[15],prop,propRot);
  b[16].position.copy(hip);
  b[16].scale.y=hip.y/.931;
  b[16].scale.z=1+Math.min(.23,Math.abs(legs[0].ankle.z-legs[1].ankle.z)*.76);
  b[16].rotation.y=(legs[0].ankle.z-legs[1].ankle.z)*.25;
  for(const bone of b)bone.updateMatrix();
}

// Fixed timber accessories of the exhibition seat, left behind as W01 rises.
function armrests(root,figure) {
  const rail = new T.BoxGeometry(.412,.042,.046);
  const post = new T.CylinderGeometry(.018,.024,.216,8);
  const walnut=new T.MeshPhongMaterial({color:0x54382a,shininess:12});
  const rest=new T.Group();
  rest.position.set(7.56,floorAt(figure.pos),25);
  for(const s of [-1,1]) {
    const a=new T.Mesh(rail,walnut), b=new T.Mesh(post,walnut);
    a.position.set(.014,.65,s*.232);
    b.position.set(.185,.555,s*.232);
    rest.add(a,b);
  }
  root.add(rest);
}

export function waxModels(root,fogFar,shadowMap=texture('shadow')){
  const build=castPool();
  const wax=new T.MeshPhongMaterial({vertexColors:true,shininess:32,specular:0x37271c,color:0xecebea});
  const glass=new T.MeshPhongMaterial({vertexColors:true,shininess:124,specular:0x898175});
  for(const mat of [wax,glass])mat.onBeforeCompile=rigidSkin;
  const shade=new T.MeshBasicMaterial({map:shadowMap,transparent:true,opacity:.78,depthWrite:false});
  const ground=new T.PlaneGeometry(.92,.765).rotateX(-Math.PI/2);
  return figure=>{
    const cloth=new T.MeshLambertMaterial({vertexColors:true});
    cloth.onBeforeCompile=rigidSkin;
    const person=wardrobe[figure.id];
    const [coat,cast,eyes,coarse]=build(person);
    if(figure.id==='W01')armrests(root,figure);
    const group=new T.LOD(),high=new T.Group(),shadow=new T.Mesh(ground,shade);
    const bones=joints.map(name=>{
      const b=new T.Bone();
      b.name=name;
      b.matrixAutoUpdate=false;
      group.add(b);
      return b;
    });
    const skeleton=new CastSkeleton(bones);
    cloth.addEventListener('dispose',()=>skeleton.dispose());
    function bind(geometry,material){
      const mesh=new T.SkinnedMesh(geometry,material);
      mesh.bind(skeleton,new T.Matrix4());
      mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.985,0),1.28);
      return mesh;
    }
    high.add(bind(coat,cloth),bind(cast,wax),bind(eyes,glass),shadow);
    group.name=person.id;
    group.addLevel(high,0).addLevel(bind(coarse,cloth),8.5,.08).addLevel(new T.Group(),fogFar+2);
    root.add(group);
    shadow.position.y=.016;
    const draw=()=>{
      const {pos,yaw}=figure;
      group.position.set(pos.x,floorAt(pos),pos.z);
      const rain=rainExposure(pos,group.position.y);
      cloth.color.setRGB(1-rain*.37,1-rain*.28,1-rain*.17);
      group.rotation.y=yaw;
      shadow.visible=pos.f<2;
      const pose=figure.rigPose=waxPose(figure);
      shadow.position.z=pose.hip.z*.46;
      placeBones(bones,pose,person.id);
      skeleton.dirty=true;
    };
    draw();
    return draw;
  };
}
