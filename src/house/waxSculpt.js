import * as T from 'three';

const tau=2*Math.PI;
// Every binding is rigid. All casts can read the same immutable run of
// (1,0,0,0) weights, with the exact vertex count of each section.
let weights=new Uint8Array();
const palette = new Map();
function pigment(c){
  if(!palette.has(c)) palette.set(c,new T.Color(c));
  return palette.get(c);
}

// Each part is a set of indexed rings in the local coordinates of its joint.
// Join everything with the same finish into a single skinned draw. No pose
// geometry, textures or buffers are allocated when the servant changes pose.
export class Sculpt {
  constructor(far=false) {
    this.far=far;
    this.xyz=[]; this.rgb=[]; this.bones=[]; this.indices=[];
    this.at(0);
  }
  at(bone){ this.bone=bone; return this; }
  vertex(c,x,y,z,shade=1) {
    const {r,g,b}=pigment(c);
    this.xyz.push(x,y,z);
    this.rgb.push(r*shade,g*shade,b*shade);
    this.bones.push(this.bone,0,0,0);
  }
  rings(n,rows,point) {
    for(let j=0;j<rows;j++){
      const base=this.xyz.length/3;
      for(let i=0;i<n;i++){
        point(j,i*tau/n);
        if(j){
          const a=base+i,b=base+(i+1)%n;
          this.indices.push(a-n,b-n,a,b-n,b,a);
        }
      }
    }
  }
  // Unwrapped bands. Each row runs left to right over an opening, never
  // back through the head as the closing span of a cylindrical ring would.
  patch(n,rows,point,reverse=false) {
    const width=n+1;
    for(let j=0;j<rows;j++){
      const base=this.xyz.length/3;
      for(let i=0;i<=n;i++){
        point(j,i*2/n-1);
        if(!j||i===n)continue;
        const a=base+i,b=a+1;
        if(reverse)this.indices.push(a-n-1,a,b-width,b-width,a,b);
        else this.indices.push(a-width,b-width,a,b-width,b,a);
      }
    }
  }
  // Profiles run from the lower surface up. Per ring [y, radiusX, radiusZ, z, x].
  lathe(c,points,n=12,folds=0,strength=.055) {
    this.rings(n,points.length,(j,a)=>{
      const [y,w,d=w,z=0,x=0]=points[j];
      const f=folds?Math.cos(folds*a+.18*j):0;
      const radius=1+strength*f;
      this.vertex(c,x+Math.sin(a)*w*radius,y,z+Math.cos(a)*d*radius,1+f*.21);
    });
  }
  egg(c,x,y,z,w,h,d,tilt=0,n=8,k=5){
    const ct=Math.cos(tilt),st=Math.sin(tilt);
    this.rings(n,k+1,(j,a)=>{
      const t=(j/k-.5)*Math.PI, radius=Math.cos(t);
      const u=Math.sin(a)*w*radius,v=h*Math.sin(t);
      this.vertex(c,x+u*ct-v*st,y+v*ct+u*st,z+d*Math.cos(a)*radius);
    });
  }
  // Closed tapered cord with a transported local frame (no flip at bends).
  cord(c,r,points,n=5){
    const dir=new T.Vector3(),prev=new T.Vector3(),cross=new T.Vector3();
    this.rings(n,points.length,(j,a)=>{
      if(a===0){
        const p=points[Math.max(0,j-1)],q=points[Math.min(points.length-1,j+1)];
        dir.set(q[0]-p[0],q[1]-p[1],q[2]-p[2]).normalize();
        if(!j) prev.set(0,Math.abs(dir.y)>.94?0:1,Math.abs(dir.y)>.94?1:0);
        cross.crossVectors(dir,prev).normalize();
        prev.crossVectors(cross,dir).normalize();
      }
      const [x,y,z,width=r]=points[j],u=Math.cos(a)*width,v=Math.sin(a)*width;
      this.vertex(c,x+u*prev.x+v*cross.x,y+u*prev.y+v*cross.y,z+u*prev.z+v*cross.z);
    });
  }
  finish(){
    const geometry=new T.BufferGeometry();
    if(weights.length<this.bones.length){
      weights=new Uint8Array(2**Math.ceil(Math.log2(this.bones.length)));
      for(let i=0;i<weights.length;i+=4)weights[i]=1;
    }
    geometry.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3));
    // The mould stays in metres. Pack only the bounded linear pigments and
    // unit normals. Sixteen bits retain dark wax gradients under the beam.
    const color=new Uint16Array(this.rgb.length);
    for(let i=0;i<color.length;i++)color[i]=Math.round(Math.min(1,this.rgb[i])*65535);
    geometry.setAttribute('color',new T.BufferAttribute(color,3,true));
    geometry.setAttribute('skinIndex',new T.Uint8BufferAttribute(this.bones,4));
    geometry.setAttribute('skinWeight',new T.BufferAttribute(weights.subarray(0,this.bones.length),4));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    const normal=geometry.attributes.normal.array;
    const packed=new Int16Array(normal.length);
    for(let i=0;i<packed.length;i++)packed[i]=Math.round(normal[i]*32767);
    geometry.setAttribute('normal',new T.BufferAttribute(packed,3,true));
    return geometry;
  }
}
