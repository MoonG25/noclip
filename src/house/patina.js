import * as T from 'three';
import { elevation } from './levels.js';
import { RNG } from '../core/rng.js';

// Only the narrow iron supports have depth. Keep lead flanges and solder
// in the plane of the glass so their projected width falls below a pixel
// across the yard, and the pursuit is still legible through two panes.
function lights({ map, wallFrame, batch }) {
  const windows = [], pane = new T.Object3D();
  for (const wall of map.walls) {
    const { x, z, w, d, f, k } = wall;
    if (k !== 'glass' || (f !== 0 && f !== 1) || x === 42) continue;
    const vertical = d > w, dry = Math.sign(vertical ? 22 - x : z - 22);
    const { len, put } = wallFrame(wall);
    const last = f === 0 && x === 16 && z === 18;
    pane.position.set(x, elevation(f)+2.115, z);
    pane.rotation.y = vertical ? -Math.PI/2 : 0;
    pane.scale.set(len, 2.02, 1);
    pane.updateMatrix();
    windows.push([pane.matrix.clone(), last ? 0xffffff : 0x000000]);

    // Reveal, stool and underside of the nosing. The outer drip projects
    // beyond the masonry. All pieces stay within the original sill height.
    put(0,1.078,dry*.103,len,.055,.171,0x915a36,'wood');
    put(0,1.041,dry*.187,len,.024,.028,0x50301e,'wood');
    put(0,1.074,-dry*.106,len,.063,.178,0xa9ada2,'stone');
    put(0,1.035,-dry*.18,len,.017,.018,0x434b48);
    for (const s of [-1,1]) {
      put(s*(len/2-.016),2.115,dry*.046,.035,2.02,.067,0x774828,'wood');
      put(s*(len/2-.015),2.115,-dry*.05,.031,2.02,.077,0x99a098,'stone');
    }
  }
  const glass = new T.ShaderMaterial({
    transparent:true, depthWrite:false, side:T.DoubleSide,
    vertexShader:`
      varying vec3 eye;
      varying vec3 local;
      void main() {
        vec4 p=instanceMatrix*vec4(position,1.);
        vec3 dir=cameraPosition-p.xyz;
        eye=vec3(dot(normalize(instanceMatrix[0].xyz),dir),dir.y,dot(instanceMatrix[2].xyz,dir));
        local=vec3(uv*vec2(3.24,2.02),instanceColor.r);
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 eye;
      varying vec3 local;
      void main() {
        vec2 p=local.xy;
        vec2 cell=vec2(.405,.506);
        vec2 a=p+vec2(.0018*sin(16.*p.y),.0029*sin(11.*p.x));
        vec2 seam=abs(mod(a+cell*.5,cell)-cell*.5);
        // The upper lights are diamond quarries above the saddle bar.
        vec2 top=a-vec2(0.,1.495);
        vec2 diamond=abs(fract(vec2(top.x/.405+top.y/.315,top.x/.405-top.y/.315)+.5)-.5)*.249;
        float edge=p.y>1.495 ? min(diamond.x,diamond.y) : min(seam.x,seam.y);
        float px=max(fwidth(p.x),fwidth(p.y));
        float solder=1.-smoothstep(.006,.015,length(seam));
        float wide=.005+.007*solder;
        float lead=(1.-smoothstep(wide-.5*px,wide+.5*px,edge))*min(1.,.014/px);
        vec3 dir=normalize(eye);
        float folded=sin(p.x*48.+2.*sin(p.y*9.))+.42*cos(p.y*37.+p.x*9.);
        float bow=.24*folded+.8*fract(a.x/cell.x);
        float glint=1.-smoothstep(.01,.18,abs(dir.x+.33*dir.y+bow*.14));
        float fog=1.-smoothstep(.0,.105,edge);
        // One short, curved sleeve pass. Broken drag lines remain at its edges.
        vec2 offset=p-vec2(1.204,.35);
        float arc=abs(offset.y+1.24*offset.x*offset.x-.25*offset.x+.005*folded);
        float clear=local.z*(1.-smoothstep(.085,.136,arc))*(1.-smoothstep(.23,.34,abs(offset.x)));
        float smear=local.z*(1.-smoothstep(.0,.018,abs(arc-.118)))*(1.-smoothstep(.23,.32,abs(offset.x)));
        float nearSide=1.-smoothstep(2.5,9.,length(eye));
        float opacity=.026+nearSide*((.049+.064*fog+.017*folded)*(1.-clear)+.12*smear+.09*glint);
        vec3 wash=vec3(.21,.276,.314)+glint*.116;
        vec3 flange=vec3(.039,.042,.041)+.034*solder+.062*smoothstep(.002,.006,edge);
        gl_FragColor=vec4(mix(wash,flange,lead),mix(opacity,.90,lead));
      }`,
  });
  glass.forceSinglePass=true;
  batch(new T.InstancedMesh(new T.PlaneGeometry(),glass,windows.length),'leaded',windows);
}

// Surface-conforming, feathered bands. Colour and coverage are stored at
// their vertices. Separate floor bounds keep each set out of distant draws.
function deposits({root,zone}, name) {
  const pos=[], colors=[], indices=[], tint=new T.Color();
  function ribbon(count, row) {
    for(let i=0;i<=count;i++) {
      const sample=row(i/count,i), n=sample.length;
      for(let j=0;j<n;j++) {
        const [x,y,z,c,alpha]=sample[j], k=pos.length/3;
        pos.push(x,y,z);
        tint.setHex(c);
        colors.push(tint.r,tint.g,tint.b,alpha);
        if(i && j)indices.push(k-n-1,k-n,k,k,k-1,k-n-1);
      }
    }
  }
  function finish() {
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new T.Uint8BufferAttribute(colors.map(v=>Math.round(v*255)),4,true));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mat=new T.MeshLambertMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide});
    mat.forceSinglePass=true;
    const layer=new T.Mesh(geo,mat);
    root.add(layer);
    zone(layer,name);
    return layer;
  }
  return {ribbon,finish};
}

function dust(ctx) {
  const rng=new RNG(947);
  const sill=deposits(ctx,'court');
  // Local +u runs from the north jamb towards the curtains. Fine material
  // survives in the corners and under the two iron stiles.
  for (const z of [18,22,26]) {
    sill.ribbon(86,t=>{
      const u=(t-.5)*3.16, depth=rng.range(.055,.112);
      const wiped=z===18 ? Math.min(1,Math.max(0,(Math.abs(u+.416)-.225)*14)) : 1;
      const load=rng.range(.28,.51)*wiped;
      return [[15.979,1.108,z+u,0x9b8164,.26],[15.95,1.108,z+u,0xd8c099,load+.105],
        [15.93-depth*.51,1.108,z+u,0xd7c9ab,.65*load],[15.929-depth,1.108,z+u,0xe7d3b0,0]];
    });
  }
  sill.finish();
  const attic=deposits(ctx,'loft');
  // Dry wedges of sawdust settle in the lee of the truss corbels.
  // Avoid the two stair cuts and the much newer wash at the failed roof.
  for(const x of [3.23,7.58,9.46,13.51,16.13,19.47,23.49,28.52,30.49,34.54,39.58]) {
    for(const s of [-1,1]) {
      attic.ribbon(14,t=>{
        const w=Math.sin(Math.PI*t), u=x+(t-.5)*.93;
        const v=9+s*6.861, len=w*w*rng.range(.41,1.19);
        return [[u,12.009,v,0x8d7152,w*.44],[u,12.009,v-s*(.12+.24*len),0xe8d0ab,w*rng.range(.37,.72)],
          [u,12.009,v-s*(.15+len),0xbfa887,0]];
      });
    }
  }
  return attic.finish();
}

function tide(ctx) {
  const rng=new RNG(1547), y=elevation(-2);
  const chalk=deposits(ctx,'crypt');
  // A high-water mark follows the wall and its projecting plinth. Beneath
  // the white fringe the dark, saturated masonry remains visible.
  chalk.ribbon(256,t=>{
    const x=10.24+t*31.52;
    const h=y+.274+.018*Math.sin(x*1.7)+.009*Math.sin(x*9)+rng.range(-.016,.016);
    const salt=rng.range(.02,.65), z=13.781;
    return [[x,y+.006,z,0x182322,.91],[x,h-.048,z,0x182525,.63],
      [x,h-.008,z,0x3a4a3f,.52],[x,h,z,0xc8c6aa,salt],[x,h+rng.range(.01,.037),z,0xe9debd,0]];
  });
  // Water leaves the mortar joint behind the iron spout. Thin calcite
  // fans cross the step in the plinth and fade at the water's edge.
  // A dry trail on the opposite pier spreads across the flag beneath it.
  for(const [x,z,h,plinth,dir,size] of [[21.65,13.806,2.71,.36,-1,.31],[23.85,10.197,1.73,.49,1,.13]]) {
    const toe=z+dir*(dir<0?.026:.012), len=dir<0?.32:.48;
    const steps=dir<0 ? 34 : 40;
    const marks=[[-1.1,0],[-.78,.62],[-.51,.065],[-.17,.41],[.07,.03],[.44,.16],[.76,.69],[1.05,0]];
    chalk.ribbon(steps,(t,i)=>{
      const r=(i-25)/10;
      const height=i<25 ? h+(plinth-h)*i/24 : i<36 ? plinth*(1-r)+.007 : .007;
      const v=i<25 ? z : i<36 ? toe : toe+dir*len*(i-35)/5;
      const u=x+.016*Math.sin(t*13)+.011*Math.cos(t*60);
      const w=size*(.34+.4*t+.21*Math.sin(t*9)+rng.range(-.08,.08)+Math.max(0,r-1));
      const a=Math.min(1,i*.36,(steps-i)*.32)*(dir<0?.65:.9);
      return marks.map(([offset,alpha])=>[u+w*(offset+rng.range(-.052,.052)),y+height,v,
        0xd3caaa,a*alpha*rng.range(.02,1.4)]);
    });
  }
  // Cold wax pushed into the dark border with a palette knife. The
  // crest sits on the inlay, with both skirts feathered onto dry stone.
  chalk.ribbon(30,t=>{
    const z=6.29+t*.49, x=34.547+.004*Math.sin(23*t);
    const ridge=Math.sin(Math.PI*t);
    const l=.023+ridge*(.027+.018*Math.cos(10*t)+rng.range(-.009,.009));
    const r=.024+ridge*(.022+.015*Math.sin(14*t)+rng.range(-.009,.009));
    const h=y+.78, a=Math.min(1,9*ridge);
    return [[x-l,y+.772,z,0x957052,0],[x-l*.8,y+.774,z,0xb89874,a*.84],
      [x-.013,h+.005*ridge,z,0xd9bb88,a],[x+.012,h+.003*ridge,z,0xc5ab82,a],
      [x+r*.74,y+.776,z,0xb9956c,a*.86],[x+r,y+.772,z,0x97734c,0]];
  });
  const layer=chalk.finish();
  // A little wax squeezed out around one reused lead dowel, over the same
  // pale repair on the adjacent west loculus.
  for(const [dx,dy,w,h] of [[0,0,.081,.054],[.009,-.038,.033,.069],[-.021,-.022,.019,.042]]) {
    ctx.place(34.97+.28+dx,y+.828+dy,3.029,w,h,.013,0xd6bd99,'ball');
  }
  return layer;
}

export function patina(ctx) {
  lights(ctx);
  const loft=dust(ctx), drain=tide(ctx);
  // The long deposits' joint bounds overlap multiple stair cuts. Keep
  // both adjoining landings, plus views down the two basement stairs.
  // Only reject impossible views after the studio's normal frustum test.
  return eye=>{
    if(eye.y<7.7)loft.visible=false;
    if(eye.y>.2 && eye.z>15.5)drain.visible=false;
  };
}
