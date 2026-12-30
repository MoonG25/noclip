// NOCLIP 성장판 · 손 모델의 구운 명암은 유지하고 복제한 정점 색상만 변경한다.
import * as T from 'three';
import {roster} from './roster.js';

export function costume(g,a) {
  const id=a.survivor, w=a.wardrobe, night=w.uniform.includes(id);
  const hand=g.player.hand;
  const cloth=new T.Color(roster[id].color);
  const leather=new T.Color(w.glove==='linen'?0xdfdac4:w.glove==='negative'?0xa8c0ca:
    night?0x292e39:roster[id].color);
  const barrel=new T.Color(w.torch==='brass'?0xbc792b:({wide:0x805044,long:0x425566,eco:0x4b6755})[a.gear?.torch]??0x343635);
  const copies = [];
  for(const [index,object] of hand.children.slice(0,2).entries()) {
    const base=object.geometry, copy=base.clone();
    copies.push({object,base});
    object.geometry=copy;
    const {position,color}=copy.attributes;
    for(let i=0;i<position.count;i++) {
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
      const isSleeve=!index&&x>33&&z>31;
      const isTorch=!index&&(z< -53||z>51&&x<27);
      const light=(color.getX(i)+color.getY(i)+color.getZ(i))/3;
      if(isTorch&&(!w.torch&&a.gear?.torch==='stock'||light>.12))continue;
      const rgb=isSleeve?cloth:isTorch?barrel:leather;
      const scale=Math.min(1.28,light/(isTorch?.038:isSleeve?.046:.145));
      const stitch=night&&isSleeve&&Math.floor(z*.215)%3===0?.09:0;
      color.setXYZ(i,rgb.r*scale+stitch,rgb.g*scale+stitch,rgb.b*scale+stitch);
    }
  }
  const patches=[];
  function sew(geometry,parent,color,x,y,z){
    const o=new T.Mesh(geometry,new T.MeshBasicMaterial({color,fog:false}));
    o.position.set(x,y,z);
    parent.add(o);patches.push(o);
    return o;
  }
  const cuff=sew(new T.TorusGeometry(39,night?5:3,5,20),hand,
    night?0xadb8ac:roster[id].color,59,-18,57);
  cuff.rotation.set(.48,.55,0);
  if(night||w.glove) {
    const strip=sew(new T.TorusGeometry(12.45,1.65,5,20),hand.children[1],
      w.glove==='negative'?0x673045:0xd0b76d,15,30,-6);
    strip.rotation.set(.22,.62,0);
  }
  if(w.torch)sew(new T.TorusGeometry(41,2,6,32),hand,0xc0924b,0,0,-128);
  const frame=document.createElement('div');
  const silver=w.cam==='silver';
  frame.className='crew-frame';
  frame.style.cssText='position:absolute;inset:3%;pointer-events:none;color:#d8ebe2;font:600 clamp(11px,1.2vw,18px) monospace;letter-spacing:.09em;text-align:center';
  frame.textContent=(silver?'SILVER  •  ':'')+(w.filter==='1984'?'U-MATIC':w.filter==='2003'?'MiniDV':'VHS')+'　/　'+id;
  if(silver){
    for(const t of ['top','bottom'])for(const l of ['left','right']) {
      const b=document.createElement('i');
      b.style.cssText='position:absolute;width:3vw;height:4vh;'+t+':0;'+l+':0;border-'+t+':2px solid #dae7ebbb;border-'+l+':2px solid #dae7ebbb';
      frame.append(b);
    }
  }
  document.getElementById('hud').append(frame);
  const canvas=document.getElementById('game'),initial=canvas.style.filter;
  if(w.filter)canvas.style.filter=w.filter==='1984'?'sepia(.4) saturate(.73)':'saturate(1.18) hue-rotate(9deg)';
  return ()=>{
    frame.remove();
    if(w.filter)canvas.style.filter=initial;
    for(const o of patches){
      o.removeFromParent();o.geometry.dispose();o.material.dispose();
    }
    for(const {object,base} of copies){
      object.geometry.dispose();object.geometry=base;
    }
  };
}
