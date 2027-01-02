import { limbs } from './treePlan.js';

// Clip a segment to the planes of a convex prism. Used for the stair
// wedges and the half drum, both inscribed in the same 24-sided arc.
export function prism(ring) {
  const planes=ring.map(([x,z],i)=>{
    const [u,v]=ring[(i+1)%ring.length];
    return [z-v,u-x,v*x-u*z];
  });
  return (a,b,lo,hi)=>{
    for(const [nx,nz,c] of planes){
      const h=nx*a.x+nz*a.z+c, delta=nx*(b.x-a.x)+nz*(b.z-a.z);
      if(Math.abs(delta)<1e-9) {
        if(h<0) return false;
      } else if(delta>0) lo=Math.max(lo,-h/delta);
      else hi=Math.min(hi,-h/delta);
      if(lo>hi) return false;
    }
    return true;
  };
}

export function curvedHead(arch,spring,rise) {
  const axis=arch.w>arch.d?'x':'z', r=Math.max(arch.w,arch.d)/2;
  // The clear space below the elliptical intrados is convex. Both
  // intersections must lie in the opening to let the ray through.
  return (a,b,lo,hi)=>{
    const blocked=t=>{
      const u=(a[axis]+t*(b[axis]-a[axis])-arch[axis])/r;
      return a.y+t*(b.y-a.y)>=spring+rise*Math.sqrt(Math.max(0,1-u*u));
    };
    return blocked(lo)||blocked(hi);
  };
}

function limb([x,y,z,r,X,Y,Z,R]) {
  const dx=X-x,dy=Y-y,dz=Z-z, dr=R-r;
  const len2=dx*dx+dy*dy+dz*dz;
  // Squared perpendicular distance minus squared local radius is a
  // quadratic. Minimise it over the segment clipped to both end caps.
  return (a,b)=>{
    const px=a.x-x,py=a.y-y,pz=a.z-z;
    const vx=b.x-a.x,vy=b.y-a.y,vz=b.z-a.z;
    const u=(px*dx+py*dy+pz*dz)/len2, v=(vx*dx+vy*dy+vz*dz)/len2;
    if((u<0&&u+v<0)||(u>1&&u+v>1)) return false;
    let lo=0,hi=1;
    if(Math.abs(v)>1e-9) {
      lo=Math.max(0,(v>0 ? -u:1-u)/v);
      hi=Math.min(1,(v>0 ? 1-u:-u)/v);
    }
    const k=r+dr*u;
    const A=vx*vx+vy*vy+vz*vz-v*v*(len2+dr*dr);
    const B=px*vx+py*vy+pz*vz-u*v*len2-k*dr*v;
    const C=px*px+py*py+pz*pz-u*u*len2-k*k;
    const value=t=>(A*t+2*B)*t+C;
    return value(lo)<=0 || value(hi)<=0 || (A>0 && -B/A>lo && -B/A<hi && C-B*B/A<=0);
  };
}
const branches=limbs.map(limb);
export const oakScreen={
  x:23.5,y:3.1,z:19.5,w:5.2,h:6.5,d:4.4,type:'oak',
  intersects(a,b) {
    for(const hit of branches) if(hit(a,b)) return true;
    return false;
  },
};
