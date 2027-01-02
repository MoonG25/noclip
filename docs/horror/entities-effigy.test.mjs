import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Texture, Vector3, Matrix4 } from 'three';
import { rising, stepWax } from '../../src/house/waxMotion.js';
import { Blueprint } from '../../src/house/map.js';
import { WaxHunt } from '../../src/house/wax.js';
import { waxModels } from '../../src/house/waxModels.js';
import { wardrobe, trays } from '../../src/house/waxWardrobe.js';

test('05 · thirteen wax casts use the same attachment frame at both detail levels',()=>{
  const figures=new WaxHunt(new Blueprint(7),null).figures;
  const root=new Group(),build=waxModels(root,32,new Texture());
  assert.deepEqual(figures.map(f=>f.id),Object.keys(wardrobe));
  for(const f of figures){
    const pose=build(f),lod=root.children.at(-1);
    const [high,low]=lod.levels.map(t=>t.object);
    assert.equal(lod.name,f.id);
    const fine=high.children.filter(mesh=>mesh.isSkinnedMesh);
    assert.ok(fine.length);
    let triangles=0;
    for(const part of [...fine,low]){
      assert.equal(part.skeleton,low.skeleton);
      for(const att of Object.values(part.geometry.attributes))assert.ok(att.array.every(Number.isFinite));
      if(part!==low)triangles+=part.geometry.index.count/3;
    }
    assert.ok(low.geometry.index.count/3<triangles*.1);
    const bones=low.skeleton.bones;
    const prop=bones.findIndex(bone=>bone.name==='prop');
    if(trays[f.id]||f.id==='W09'){
      assert.ok(low.geometry.attributes.skinIndex.array.includes(prop));
      assert.ok(fine.some(mesh=>mesh.geometry.attributes.skinIndex.array.includes(prop)));
    }
    for(const [i,stride] of [0,.32,.84,1.47,2.86].entries()){
      f.stride=stride;
      f.pose=i?1+i%2:0;
      pose();
      root.updateMatrixWorld(true);
      low.skeleton.update();
      assert.ok(low.skeleton.boneMatrices.every(Number.isFinite));
      assert.ok(bones[prop].position.equals(f.rigPose.prop));
      assert.ok(bones.find(b=>b.name==='head').position.equals(f.rigPose.head));
    }
  }
});

test('05 · no cuff emerges through the top of a tilting salver',()=>{
  const figures=new WaxHunt(new Blueprint(7),null).figures;
  const root=new Group(),build=waxModels(root,32,new Texture());
  const local=new Matrix4(),vertex=new Vector3();
  for(const f of figures){
    const tray=trays[f.id];
    if(!tray)continue;
    const draw=build(f),lod=root.children.at(-1);
    const cloth=lod.levels[0].object.children[0];
    const bones=cloth.skeleton.bones;
    for(const mesh of [cloth,lod.levels[1].object]){
      const {position,skinIndex}=mesh.geometry.attributes;
      const cuffs=[...Array(position.count).keys()].filter(i=>[4,7].includes(skinIndex.getX(i)));
      assert.ok(cuffs.length);
      f.motion=undefined;
      f.stride=f.reach=f.pose=f.yaw=0;
      for(let j=0;j<=55;j++){
        const moved=!j||rising(f)||j>34?0:.075;
        f.stride+=moved;
        f.pos.z+=moved;
        f.reach=Math.max(0,j-34);
        if(moved)f.pose=1+Math.floor(f.stride/1.31)%2;
        if(j)stepWax(f,moved);
        draw();
        local.copy(bones[15].matrix).invert();
        for(const i of cuffs){
          vertex.fromBufferAttribute(position,i).applyMatrix4(bones[skinIndex.getX(i)].matrix).applyMatrix4(local);
          if(Math.hypot(vertex.x/tray.x,vertex.z/tray.z)<.92)
            assert.ok(vertex.y<0,f.id+' cuff pierced tray on frame '+j);
        }
      }
    }
  }
});
