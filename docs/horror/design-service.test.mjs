import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Group,Texture} from 'three';
import {placeSetting} from '../../src/house/furnish.js';
import {service,isLinen} from '../../src/house/service.js';
import {Blueprint,pt} from '../../src/house/map.js';
import {WaxHunt} from '../../src/house/wax.js';
import {residentModel} from '../../src/house/residentModel.js';

test('05 design · one place faces the seated steward, with room for the neighbouring plates',()=>{
 const seats=Array.from({length:10},(_,i)=>24+placeSetting(24,8.2,10,i));
 assert.equal(seats[6],25);
 assert.ok(seats.every((v,i)=>!i||v-seats[i-1]>.7));
 assert.ok(Math.max(...seats)<28&&Math.min(...seats)>20);
});

test('05 design · fixed pressure marks on both arms and a different service wall in each recess',()=>{
 const counts=new Set();
 for(const seed of [7,42,41]){
   const map=new Blueprint(seed),root=new Group(),pieces=[];
   const initial=structuredClone(map.items);
   service({map,root,place:(...p)=>pieces.push(p),zone(){},tex:()=>new Texture()});
   assert.deepEqual(map.items,initial);
   assert.equal(map.items.filter(isLinen).length,1);
   assert.equal(root.children.length,3);
   for(const quilt of root.children){
     const p=quilt.geometry.attributes.position;
     let low=1;
     for(let i=0;i<p.count;i++)low=Math.min(low,p.getY(i));
     assert.ok(low>.84&&low<.87);
   }
   assert.ok(pieces.every(r=>r.slice(0,6).every(Number.isFinite)&&r.slice(3,6).every(v=>v>0)));
   for(const side of [-1,1])assert.ok(pieces.some(([x,y,z,,,,,kind])=>kind==='ring'&&
     Math.abs(x-7.691)<.002&&Math.abs(z-25-side*.232)<1e-6&&y>.671&&y<.68));
   const fixture=pieces.filter(([x,y,z])=>Math.abs(x-map.iron.x-map.room.sign)<.4&&Math.abs(z-20)<1.31);
   assert.ok(fixture.length>30);
   counts.add(fixture.length);
 }
 assert.equal(counts.size,3);
});

test('05 design · the held sample reports its actual unoccluded lamp and clears it when the beam wins',()=>{
 const map=new Blueprint(7),w=new WaxHunt(map,null),f=w.figures[2];
 w.figures=[f];Object.assign(f.pos,pt(14,21));f.yaw=0;
 const camera=new PerspectiveCamera(72,16/9,.03,90);
 camera.position.set(14,1.62,26);camera.lookAt(14,1.4,21);camera.updateMatrixWorld();
 const player={flashOn:false,flashlight:{intensity:1},pos:pt(14,26),crouch:0};
 const lamp={x:14,y:1.5,z:21,r:.75};
 map.lamps=[{...lamp,x:17},lamp]; w.awaken();
 w.update(player,camera,0);
 assert.equal(f.observedBy,lamp);assert.ok(f.observed);
 player.flashOn=true;w.update(player,camera,0);
 assert.equal(f.observedBy,null);assert.ok(f.observed);
 player.flashOn=false;map.lamps=[];w.update(player,camera,0);
 assert.equal(f.observedBy,null);assert.ok(!f.observed);
});

test('05 design · inhaling uploads only moving vertices, also after a skipped frame',()=>{
 const root=new Group(),actor=residentModel(root,new Texture());
 const p=root.getObjectByName('face').geometry.attributes.position;
 actor.express(1,0,0);
 assert.equal(p.updateRanges.length,1);
 assert.ok(p.updateRanges[0].count*4<5000);
 const rest=p.array.slice();
 actor.express(.2,.4,1);
 const [{start,count}]=p.updateRanges;
 for(let j=0;j<rest.length;j++)if(rest[j]!==p.array[j])assert.ok(j>=start&&j<start+count);
});
