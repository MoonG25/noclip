import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {instanceTable} from '../../src/house/instanceTable.js';
import {visibility} from '../../src/house/visibility.js';
import {WaxHunt} from '../../src/house/wax.js';
import {HouseEnd} from '../../src/house/session.js';

test('05 · rigid casts only resubmit bones after a pose or parent transform changes',()=>{
  const root=new T.Group();
  const hunt=new WaxHunt({},root,()=>{},new T.Texture());
  const figure=hunt.figures[2], lod=root.getObjectByName('W03');
  const skel=lod.levels[1].object.skeleton;
  root.updateMatrixWorld(true);
  skel.update();
  skel.computeBoneTexture();
  const version=skel.boneTexture.version;
  skel.update();
  assert.equal(skel.boneTexture.version,version);
  root.position.x++;
  root.updateMatrixWorld(true);
  skel.update();
  assert.equal(skel.boneTexture.version,version+1);
  figure.stride=.5;
  figure.draw();
  root.updateMatrixWorld(true);
  skel.update();
  assert.equal(skel.boneTexture.version,version+2);
  root.traverse(o=>{
    if(!o.isSkinnedMesh)return;
    const {position,skinWeight}=o.geometry.attributes;
    assert.equal(position.count,skinWeight.count);
    assert.ok(skinWeight.array.every((v,i)=>v===+(i%4===0)));
  });
});

test('05 · static piece IDs reproduce the old visible matrices and colors at every camera turn',()=>{
  let texture,disposed=false;
  const renderer={capabilities:{isWebGL2:true,floatVertexTextures:true},initTexture(t){texture=t}};
  assert.equal(instanceTable(renderer,65537),undefined);
  assert.equal(instanceTable({capabilities:{}},10),undefined);
  const table=instanceTable(renderer,240);
  const root=new T.Group(),v=visibility(root,[]);
  const items=Array.from({length:240},(_,i)=>{
    const m=new T.Matrix4().makeRotationY(i*.45).scale(new T.Vector3(1.3,.8,2.1));
    m.setPosition(3+(i%20)*2,1,3+Math.floor(i/20)*3);
    return [m,0x112233+i*310];
  });
  const material=new T.MeshLambertMaterial();
  const ref=new T.InstancedMesh(new T.BoxGeometry(),material,items.length);
  const next=table.create(new T.BoxGeometry(),material.clone(),items.length);
  v.batch(ref,'plain',items);
  v.batch(next,'plain',items,undefined,table);
  table.upload();
  texture.addEventListener('dispose',()=>{disposed=true});
  const camera=new T.PerspectiveCamera(72,16/9,.05,80);
  const attr=next.geometry.attributes.pieceId;
  const uploaded=new Uint16Array(items.length);
  for(let i=0;i<96;i++){
    camera.position.set(18+5*Math.sin(i),1,24);
    camera.rotation.y=i*.32;
    v.update(camera,false);
    // Several updates can occur before the next actual draw.
    if(i%3===1)continue;
    for(const {start,count} of attr.updateRanges)
      uploaded.set(attr.array.subarray(start,start+count),start);
    attr.onUploadCallback();
    assert.equal(ref.count,next.geometry.instanceCount);
    for(let j=0;j<ref.count;j++){
      const offset=uploaded[j]*16;
      const block=texture.image.data.slice(offset,offset+16);
      for(let k=0;k<3;k++){
        assert.equal(block[k*4+3],ref.instanceColor.array[j*3+k]);
        block[k*4+3]=0;
      }
      assert.deepEqual(block,ref.instanceMatrix.array.slice(j*16,j*16+16));
    }
  }
  table.dispose();
  assert.equal(disposed,true);
});

test('05 · the persistent end state must not hold the previous castle after a capture',()=>{
  const level={finish:'dead',actor:{skull:new T.Group()},map:{ray:()=>true}};
  const game=level.game={level,player:{pos:{x:14,z:30,f:0},keys:new Set(),hand:{},spill:{},flashlight:{beam:{}}},
    camera:new T.PerspectiveCamera(),fx:{},hud:{objective(){},message(){}},progress:{recordHouse(){}},tape:{deaths:0}};
  const end=new HouseEnd(game);
  const doc=globalThis.document;
  try{
    globalThis.document={getElementById:()=>({})};
    end.enter(false);
    assert.equal(typeof level.finishShot,'function');
    assert.equal(end.finishShot,undefined);
    const shot=level.finishShot;
    end.enter(true);
    assert.equal(level.finishShot,shot);
  }finally{
    if(doc)globalThis.document=doc;
    else delete globalThis.document;
  }
});
