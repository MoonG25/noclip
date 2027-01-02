import { elevation } from './levels.js';
import { Y } from './map.js';

const oak = 0x70432b, dark = 0x35221b, ivory = 0xe4d7b9, brass = 0xbd8f51;
const sides = [-1,1];

// All furnishings, including empty key stands, occupy their physical footprint in the plan.
export function furnish({ place:b, shade, halo }, map, glow) {
  for (const { k, x, z, w, d, f, height:H } of map.items) {
    const y = elevation(f);
    const put = (u,h,v,W,B,D,c=oak,kind='wood',a=0,tilt=0,roll=0) =>
      b(x+u,y+h,z+v,W,B,D,c,kind,a,tilt,roll);
    const legs = (height, size) => {
      for (const s of sides) for (const t of sides) {
        const u=s*(w/2-size), v=t*(d/2-size);
        put(u,height/2,v,size,height,size,dark,'column');
        put(u,height*0.75,v,size*1.35,height*0.09,size*1.35,brass,'column');
        put(u,0.055,v,size*1.42,0.11,size*1.42);
      }
    };
    shade(x,y+0.009,z,w+1.4,d+1.4);
    if (k === 'flue') {
      put(0,H/2,0,w,H,d,0x9b8975,'stone');
      for(const h of [.21,3.54]) put(0,h,0,w+.06,.16,d+.06,0xbca788,'stone');
    } else if (k === 'stand' || k === 'table' || k === 'desk' || k === 'kitchen') {
      if (k==='kitchen' && x>40) continue;
      legs(H-0.06, k==='stand' ? 0.072 : 0.124);
      put(0,H-0.06,0,w,0.12,d);
      put(0,H-0.17,0,w-0.1,0.13,d-0.1,dark);
      put(0,H-0.11,0,w+0.008,0.025,d+0.008,brass,'plain');
      if (k === 'stand') {
        put(0,H+0.003,0,w*0.81,0.008,d*0.84,0x782533,'rug');
        for (const s of sides) put(w*s*0.36,H+0.008,0,0.014,0.008,d*0.81,brass,'plain');
      } else if (k==='table') {
        const vertical=d>w, length=Math.max(w,d), n=Math.floor(length/0.82);
        put(0,H+0.008,0,vertical ? w*0.3 : w,0.016,vertical ? d : d*0.3,0x94242a,'rug');
        for(let i=0; i<n; i++) {
          const along=placeSetting(z,length,n,i);
          if (i%3===1) {
            const u=vertical ? 0 : along, v=vertical ? along : 0;
            put(u,H+0.21,v,0.044,0.42,0.044,brass,'column');
            put(u,H+0.45,v,0.31,0.045,0.044,brass);
            for(const t of [-1,0,1]){
              put(u+t*0.14,H+0.55,v,0.045,0.21,0.045,ivory,'column');
              put(u+t*0.14,H+0.69,v,0.032,0.09,0.032,0xffcf8c,'lit');
            }
            halo(x+u,y+H+0.7,z+v,0.49);
          }
        }
      } else if (k==='kitchen') {
        for (let j=0;j<4;j++) {
          const u = w>d ? w*(j-1.5)/4 : 0, v = w>d ? 0 : d*(j-1.5)/4;
          const c=j%2 ? 0xb66936 : 0x403936;
          put(u,H+0.16,v,0.42,0.32,0.42,c,'column');
          put(u,H+0.34,v,0.46,0.045,0.46,c,'column');
          put(u,H+0.38,v,0.088,0.066,0.088,0x221e1a,'ball');
          put(u,H+0.25,v,0.62,0.042,0.06,brass);
        }
      } else {
        for (let i=0;i<4;i++) {
          put(0,H+0.031+i*0.068,0,0.4,0.064,0.27,[0x59251f,ivory,0x343825,dark][i],'plain',i*0.12);
        }
      }
    } else if (k === 'chair' || k === 'pew') {
      const back = k==='chair', seat=back ? H : 0.45;
      legs(seat,0.065);
      put(0,seat-0.055,0,w,0.11,d);
      put(back ? -w/2+0.03 : 0,0.68,back ? 0 : d/2-0.04,back ? 0.06:w,0.66,back ? d:0.09,dark);
      put(back ? -w/2+0.03 : 0,1,back ? 0 : d/2-0.04,back ? 0.09:w,0.05,back ? d:0.12,brass);
      for (const s of sides) put(back ? -0.22:s*w*0.48,0.57,back ? s*d*0.43 : 0,0.078,1.14,back ? 0.078:d);
    } else if (k === 'bed') {
      put(0,0.31,0,w,0.53,d,dark);
      put(0,0.68,0,w,0.32,d,0xe4d3b0,'knit');
      put(0,0.782,0.23,w+0.014,0.074,d-0.46,0x81232a,'rug');
      put(0,2.65,0,w,0.19,d,0x652023,'rug');
      for (const s of sides) {
        put(s*w*.23,s<0?.879:.92,-d/2+.35,w*.41,s<0?.157:.23,.5,s<0?0xbca57e:ivory,'ball',s<0?.093:0);
        for (const t of sides) {
          const u=s*(w/2-0.09), v=t*(d/2-0.09);
          put(u,1.41,v,0.114,2.82,0.114,dark,'column');
          put(u,2.85,v,0.19,0.22,0.19,brass,'ball');
          put(u,1.62,v-t*0.21,0.12,1.98,0.47,0x72202b,'rug');
          put(u,1.41,v-t*0.21,0.135,0.077,0.48,brass);
        }
      }
    }
  }
}

// Bring the sixth interval to the chair, absorbing the difference over
// the adjoining places so that none of the silverware overlaps.
export function placeSetting(z,length,n,i){
  const center=length*((i+.5)/n-.5);
  return z===24 ? center-.23*Math.max(0,1-Math.abs(i-6)/3) : center;
}
