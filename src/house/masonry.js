// Tileable sandstone. Variable bed depth, occasional levelling stones,
// individual spalls and seams, laid in the same register around corners.
export function drawStone(kind,g,rnd) {
  const paving = kind === 'flagstone';
  const rows = paving ? [86,115,71,102,68,70] : [51,38,30,62,41,36,43,55,29,47,48,32];
  const int = (a,b) => Math.floor(rnd(a,b));
  g.fillStyle=paving ? '#635f56' : '#746d62';
  g.fillRect(0,0,512,512);
  function block(x,y,w,h) {
    const tone=int(178,231), rust=int(-11,14);
    const rough=paving ? 2.1 : 4.4;
    const chip=()=>rnd(.4,rough)*(rnd(0,1)<.21 ? 2.3 : 1);
    const a=chip(), b=chip(), c=chip(), d=chip();
    const outline=new Path2D();
    outline.moveTo(a+1,1);
    outline.lineTo(w*.45,rnd(.15,rough*.61));
    outline.lineTo(w-b-1,1);
    outline.lineTo(w-1,b+1);
    outline.lineTo(w-rnd(.2,rough*.76),h*.62);
    outline.lineTo(w-1,h-1-c);
    outline.lineTo(w-1-c,h-1);
    outline.lineTo(w*.42,h-rnd(.4,rough*.67));
    outline.lineTo(d+1,h-1);
    outline.lineTo(1,h-d-1);
    outline.lineTo(rnd(.4,rough*.91),h*.43);
    outline.lineTo(1,a+1);
    outline.closePath();
    const slope=rnd(-.115,.12), vein=rnd(.26,.69)*h;
    const pits=[];
    for(let i=0;i<w*h/72;i++) pits.push([rnd(0,w),rnd(0,h),rnd(.5,6),rnd(.5,1.65)]);
    for(const dx of [x,x+512]) {
      if(dx>=512) continue;
      g.save();
      g.translate(dx,y);
      g.clip(outline);
      g.fillStyle=`rgb(${tone+rust*.34},${tone-4},${tone-9-rust})`;
      g.fillRect(0,0,w,h);
      const shade=g.createLinearGradient(0,0,w*slope,h);
      shade.addColorStop(0,'#fffaea75');
      shade.addColorStop(.115,'#fffcf010');
      shade.addColorStop(.72,'#59473306');
      shade.addColorStop(.96,'#221d1640');
      shade.addColorStop(1,'#221d1650');
      g.fillStyle=shade;
      g.fillRect(0,0,w,h);
      for(let i=0;i<pits.length;i++) {
        const [u,v,r,s]=pits[i];
        g.fillStyle=i%3 ? '#43363126' : '#fffefb50';
        g.beginPath();
        g.ellipse(u,v,r,s,slope*1.9,0,Math.PI*2);
        g.fill();
      }
      for(let i=0;i<4;i++) {
        g.beginPath();
        for(let j=0;j<=20;j++)
          g.lineTo(j*w/20,vein+i*2+j*w*slope/20+1.45*Math.sin(j*.84+i*.4));
        g.strokeStyle=i===0 ? '#3e32251a' : '#fcf7e923';
        g.lineWidth=.81+i*.17;
        g.stroke();
      }
      g.lineWidth=3.1;
      g.strokeStyle='#3a302746';
      g.stroke(outline);
      g.restore();
    }
  }
  let y=0;
  for(const [j,h] of rows.entries()){
    const n=int(paving?4:5,paving?6:9), phase=-rnd(5,68);
    let x=phase;
    for(let i=1;i<=n;i++) {
      const right=phase+512*i/n+(i===n ? 0 : rnd(-19,19)), w=right-x;
      if(!paving && h>40 && w>48 && (i+j*2)%5===1) {
        block(x,y,w,h*.59);
        block(x,y+h*.59,w,h*.41);
      } else block(x,y,w,h);
      x=right;
    }
    y+=h;
  }
  // Small differences in sandstone density run across the tooled faces.
  // Wrap the mineral inclusions across each edge of the tile.
  for(let j=0;j<640;j++) {
    const a=rnd(0,512), b=rnd(0,512), r=rnd(4,35);
    for(const x of [a,a<r?a+512:a-512]) for(const y of [b,b<r?b+512:b-512]) {
      if(x+r<0 || x-r>512 || y+r<0 || y-r>512) continue;
      const wash=g.createRadialGradient(x,y,0,x,y,r);
      wash.addColorStop(0,j%3?'#53483c23':'#fffef04d');
      wash.addColorStop(1,'#61554800');
      g.fillStyle=wash;
      g.fillRect(x-r,y-r,r*2,r*2);
    }
  }
}

// The x+z coordinate folds a single bed continuously around perpendicular
// returns. Estimate local slope from the already sampled map, limiting it to
// shallow relief in order to keep distant VHS grain quiet.
export function stoneShader(mat,k) {
  const paving=k==='flagstone';
  mat.customProgramCacheKey=()=>k;
  mat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec3 blockPos=(instanceMatrix*vec4(position,1.)).xyz;
      vec2 sideUv=vec2(blockPos.x+blockPos.z,blockPos.y);
      vMapUv=abs(normal.y)>.5 ? blockPos.xz*${paving ? '.267' : '.23'} :
        sideUv*vec2(.23,.25);
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 dX=dFdx(-vViewPosition), dY=dFdy(-vViewPosition);
      vec3 gradS=cross(dY,normal), gradT=cross(normal,dX);
      float det=dot(dX,gradS);
      vec3 grad=sign(det)*(dFdx(sampledDiffuseColor.g)*gradS+dFdy(sampledDiffuseColor.g)*gradT);
      float depth=${paving ? '.0035' : '.008'};
      normal=normalize(normal-grad*depth/max(abs(det),.000013));
    `);
  };
}
