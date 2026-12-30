import * as T from 'three';
// Transparent red filmstrips are hung above head height, never in collision volumes.
export function rig(s){
 const l=s.g.level,grid=l.grid;
 const geometry=new T.BoxGeometry(1,1,1);
 const rail=new T.MeshLambertMaterial({color:0x202b30});
 const red=new T.MeshBasicMaterial({color:0xf05231});
 const sign=new T.MeshBasicMaterial({map:label(),side:T.DoubleSide});
 const root=new T.Group();
 const bar=(x,y,z,w,h,d,m)=>{
  const part=new T.Mesh(geometry,m);part.position.set(x,y,z);part.scale.set(w,h,d);root.add(part);return part;
 };
 const spawn=l.layout.spawn;
 for(const k of [spawn,...l.rooms.map(r=>grid.index(r.x0+(r.w>>1),r.y0+(r.h>>1)))]){
   const x=grid.centerX(k),z=grid.centerZ(k);
   for(const d of [-1,1]){
     bar(x+d*1.34,3.58,z,.052,1.97,.08,rail);
     bar(x+d*1.34,2.68,z,.10,.10,.1,red);
   }
   bar(x,3.03,z,3,.5,.06,rail);
   bar(x,3.03,z,2.53,.43,.07,sign);
   bar(x,2.76,z,2.85,.018,.05,red);
 }
 l.root.add(root);
 s.deepRig=()=>{root.removeFromParent();geometry.dispose();rail.dispose();red.dispose();sign.map.dispose();sign.dispose()};
}
function label(){
 const c=document.createElement('canvas');c.width=512;c.height=90;
 const ctx=c.getContext('2d');ctx.fillStyle='#200a08';ctx.fillRect(0,0,512,90);
 ctx.font='bold 44px monospace';ctx.fillStyle='#ffbc75';ctx.fillText('B 314  /  03:15',48,61);
 for(let x=6;x<512;x+=15)for(const y of [4,80])ctx.fillRect(x,y,8,5);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
}
