import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Color,Group,Mesh,MeshBasicMaterial,Raycaster,Texture,Vector3} from 'three';
import {residentModel} from '../../src/house/residentModel.js';
import {rainExposure} from '../../src/house/rainExposure.js';
import {waxModels} from '../../src/house/waxModels.js';
import {waxPose} from '../../src/house/waxMotion.js';
import {Sculpt} from '../../src/house/waxSculpt.js';
import {portrait} from '../../src/house/waxPortrait.js';
import {wardrobe} from '../../src/house/waxWardrobe.js';

test('05 design · each face movement is local, repeatable and returns to rest',()=>{
  const root=new Group(), {express,eyes}=residentModel(root,new Texture());
  const position=root.getObjectByName('face').geometry.attributes.position;
  const rest=position.array.slice();
  const eyeFrames=eyes.map(eye=>eye.position.clone());
  for(let i=0;i<3;i++){
    const values=[0,0,0];
    values[i]=1;
    express(...values);
    const version=position.version;
    const changed=Array.from(rest.keys()).filter(j=>rest[j]!==position.array[j]);
    assert.ok(changed.length>100);
    const [lo,hi]=[[-.02,.012],[-.062,-.023],[.014,.098]][i];
    for(const j of changed){
      const y=rest[j-j%3+1];
      assert.ok(y>=lo&&y<=hi);
      assert.ok(Math.abs(position.array[j]-rest[j])<.015);
    }
    express(...values);
    assert.equal(position.version,version);
    express(0,0,0);
    assert.deepEqual(position.array,rest);
    assert.equal(position.updateRanges.length,1);
    assert.ok(position.updateRanges[0].count<position.array.length/2);
  }
  assert.deepEqual(eyes.map(eye=>eye.position),eyeFrames);
});

test('05 design · oblique sight lines reach both depths of W03 teeth through one mouth',()=>{
  const p=new Sculpt();
  portrait(wardrobe.W03,p,new Sculpt(),new Sculpt());
  const model=new Mesh(p.finish(),new MeshBasicMaterial());
  const pigment=model.geometry.attributes.color;
  const ray=new Raycaster(),eye=new Vector3(.24,.25,1).normalize(),c=new Color();
  ray.ray.direction.copy(eye).negate();
  const near=[],deep=[];
  for(let x=-20;x<=20;x+=2)for(let y=-6;y<=8;y+=2){
    ray.ray.origin.set(x*.001,y*.001-.071,.122).add(eye);
    const hit=ray.intersectObject(model,false)[0];
    const color=c.fromBufferAttribute(pigment,hit.face.a).getHex();
    if(color===0xac8e60)near.push(hit.point.z);
    if(color===0xb39b69||color===0xd3bd95)deep.push(hit.point.z);
  }
  assert.ok(near.length>12&&deep.length>12);
  assert.ok(Math.max(...near)-Math.max(...deep)>.002);
});

test('05 design · W01 flattened palms actually touch both wooden rails',()=>{
  const root=new Group(),build=waxModels(root,32,new Texture());
  const f={id:'W01',pos:{x:8.18,z:25,f:0},yaw:1.57,motion:{rise:6,extension:0,unfold:0,feet:[]}};
  build(f);
  root.updateMatrixWorld(true);
  const parts=root.getObjectByName(f.id).levels[0].object;
  const {position,skinIndex}=parts.children[1].geometry.attributes;
  const rails=root.children[0].children.filter(m=>m.geometry.type==='BoxGeometry');
  assert.equal(rails.length,2);
  const v=new Vector3();
  for(const [i,bone] of [5,8].entries()){
    const rail=rails[1-i],{width,height,depth}=rail.geometry.parameters;
    let onRail=0;
    for(let j=0;j<position.count;j++){
      if(skinIndex.getX(j)!==bone)continue;
      v.fromBufferAttribute(position,j).applyMatrix4(parts.children[1].skeleton.bones[bone].matrixWorld);
      rail.worldToLocal(v);
      if(Math.abs(v.x)<width/2&&Math.abs(v.z)<depth/2&&Math.abs(v.y-height/2)<.0001)onRail++;
    }
    assert.ok(onRail>=4);
  }
});

test('05 design · W02 and W11 can be told apart by elbow span without their trays',()=>{
  const elbows=id=>{
    const {arms}=waxPose({id,pose:0});
    return arms[1].elbow.x-arms[0].elbow.x;
  };
  assert.ok(elbows('W02')-elbows('W11')>.145);
});

test('05 design · no shared rain response through the gatehouse roof',()=>{
  const root=new Group(),build=waxModels(root,32,new Texture());
  const figure=id=>({id,pos:{x:22,z:44.61,f:0},yaw:0});
  const first=figure('W03'),last=figure('W06'),draw=build(first);
  build(last);
  const coat=id=>root.getObjectByName(id).levels[0].object.children[0].material.color;
  assert.equal(coat('W03').r,1);
  first.pos.z=45;
  draw();
  assert.ok(coat('W03').r<1);
  assert.equal(coat('W06').r,1);
  assert.equal(rainExposure({x:22,z:36},0),0);
  assert.equal(rainExposure({x:22,z:36},8),1);
  assert.equal(rainExposure({x:30,z:12},12),0);
  assert.equal(rainExposure({x:30,z:12},16),1);
});
