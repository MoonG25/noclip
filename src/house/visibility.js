import * as T from 'three';

// Partition CPU data, not the draw list. Each kind still uses one instanced
// draw, even when the camera sees both floors across the courtyard.
export function visibility(root,holes) {
  const cuts=new Map();
  for(const [x,X,z,Z,y] of holes){
    if(!cuts.has(y))cuts.set(y,[]);
    cuts.get(y).push({x,X,z,Z});
  }
  // Each plane has its own footprint. A grazing ray outside that footprint
  // may pass over the terrace, through a clerestory, or down the curtain wall.
  const planes=[[-4.08,10,42,2,14],[-.08,2,42,2,42],[3.92,2,42,2,42],
    [7.92,2,42,2,42],[11.92,2,42,2,42],[15.92,2,42,2,16],[19.92,16,28,2,16]]
    .map(([y,x,X,z,Z])=>({y,x,X,z,Z,windows:cuts.get(y)||[]}));
  const groups = [], batches = [];
  const frustum = new T.Frustum(), projection = new T.Matrix4();
  const last=new T.Matrix4();
  let lastGate;
  const zone = (object, name) => groups.push({object, name, bounds:new T.Box3().setFromObject(object)});
  const unit = new T.Box3(new T.Vector3(-.5,-.5,-.5),new T.Vector3(.5,.5,.5));
  const box = new T.Box3(), color = new T.Color();

  function batch(mesh, kind, items, localBounds=unit, table) {
    const cells = new Map();
    for (const [matrix, tint, exterior] of items) {
      const e = matrix.elements;
      box.copy(localBounds).applyMatrix4(matrix);
      const extent = Math.max(...['x','y','z'].map(k=>box.max[k]-box.min[k]));
      const range = exterior ? 100 : extent < .125 && kind!=='lit' ? 10 :
        extent < .42 && kind!=='shade' ? 19 : extent>1.5 || box.min.y>=7.8 ? 76 : 34;
      const layer = Math.floor((e[13]+.08)/4);
      const size=range<=19 ? 4 : 6;
      const key = [layer,range,Math.floor(e[12]/size),Math.floor(e[14]/size)].join('/');
      if (!cells.has(key)) cells.set(key,{layer,range,bounds:new T.Box3(),values:table?[[]]:[[],[]]});
      const c = cells.get(key);
      c.bounds.union(box);
      color.set(tint);
      if(table)c.values[0].push(table.store(e,color));
      else {
        c.values[0].push(...e);
        color.toArray(c.values[1],c.values[1].length);
      }
    }
    if(!table)mesh.setColorAt(0,color);
    const attrs=table?[mesh.geometry.attributes.pieceId]:[mesh.instanceMatrix,mesh.instanceColor];
    for(const cell of cells.values()) {
      cell.offset=-1;
      cell.values=cell.values.map((a,i)=>attrs[i].array.constructor.from(a));
      cell.count=cell.values[0].length/attrs[0].itemSize;
      cell.bounds.expandByScalar(kind === 'halo' ? 2 : .1);
    }
    mesh.frustumCulled=false;
    for(const attr of attrs)
      attr.setUsage(T.DynamicDrawUsage).onUpload(()=>attr.clearUpdateRanges());
    mesh.matrixAutoUpdate=false;
    root.add(mesh);
    batches.push({mesh,attrs,cells:Array.from(cells.values())});
  }

  // Project the bounds to the intervening slab. A box whose projection
  // misses every stairwell and court opening is invisible across storeys.
  function through(eye,{min,max},{y,x,X,z,Z,windows}) {
    if(eye.y<y ? min.y<=y : max.y>=y) return true;
    const a=(y-eye.y)/(min.y-eye.y), b=(y-eye.y)/(max.y-eye.y);
    const left=eye.x+Math.min((min.x-eye.x)*a,(min.x-eye.x)*b);
    const right=eye.x+Math.max((max.x-eye.x)*a,(max.x-eye.x)*b);
    const near=eye.z+Math.min((min.z-eye.z)*a,(min.z-eye.z)*b);
    const far=eye.z+Math.max((max.z-eye.z)*a,(max.z-eye.z)*b);
    if(left<x || right>X || near<z || far>Z)return true;
    for (const p of windows) if(p.x<=right && p.X>=left && p.z<=far && p.Z>=near) return true;
    return false;
  }
  function visibleThroughFloors(eye,bounds){
    for(const plane of planes)if(!through(eye,bounds,plane))return false;
    return true;
  }
  function update(camera,gate) {
    const eye = camera.position;
    camera.updateMatrixWorld();
    projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(lastGate===gate && projection.equals(last))return;
    lastGate=gate;
    last.copy(projection);
    frustum.setFromProjectionMatrix(projection);
    const outside = eye.z > 41.8 || eye.y>7.7 || gate;
    for(const {object,name,bounds} of groups)
      object.visible = name==='outside' ? outside : frustum.intersectsBox(bounds) &&
        visibleThroughFloors(eye,bounds) && (name!=='stairs' || bounds.distanceToPoint(eye)<28);
    for (const {mesh,attrs,cells} of batches) {
      let changed=false;
      for (const cell of cells) {
        const visible=(cell.range!==100 || outside) &&
          frustum.intersectsBox(cell.bounds) && cell.bounds.distanceToPoint(eye)<cell.range &&
          (cell.range===100 || visibleThroughFloors(eye,cell.bounds));
        if (cell.visible!==visible) {
          cell.visible=visible;
          changed=true;
        }
      }
      if (!changed) continue;
      // Keep the original draw order. Cells which stayed in the same slots
      // still have the right data, including the unchanged prefix on turns.
      let count=0,first=Infinity,last=0;
      for(const cell of cells) {
        if(!cell.visible){cell.offset=-1;continue;}
        if(cell.offset!==count){
          cell.offset=count;
          first=Math.min(first,count);
          last=count+cell.count;
          for(let i=0;i<attrs.length;i++)attrs[i].array.set(cell.values[i],count*attrs[i].itemSize);
        }
        count+=cell.count;
      }
      mesh.visible=count>0;
      if(mesh.isInstancedMesh)mesh.count=count;
      else mesh.geometry.instanceCount=count;
      if(last>first){
        for(const attr of attrs){
          // Multiple simulation steps may precede one GPU submission.
          const pending=attr.updateRanges[0];
          const start=Math.min(first*attr.itemSize,pending?.start??Infinity);
          const end=Math.max(last*attr.itemSize,pending?pending.start+pending.count:0);
          attr.clearUpdateRanges();
          attr.addUpdateRange(start,end-start);
          attr.needsUpdate=true;
        }
      }
    }
  }
  return {batch,update,zone};
}
