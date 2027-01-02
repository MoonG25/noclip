// Longitudinal cut of oak. Use the same coordinates for static joinery
// and moving panel leaves so the rail and stile profiles read continuously.
export function drawGrain(g,rnd) {
  const data=g.createImageData(512,512);
  const grain=Float32Array.from({length:512},()=>rnd(-20,20));
  for(let x=0;x<512;x++) {
    const phase=x*Math.PI/256;
    for(let y=0;y<512;y++) {
      const across=y*Math.PI/256;
      const lens=1.05+Math.cos(phase+2.1)*Math.cos(across*2.0);
      const drift=6*Math.sin(phase+across*5)+12*Math.cos(across*2)*lens+1.3*Math.sin(phase*4+across*12);
      const v=y+drift, pore=grain[Math.floor(v+512)%512];
      const ring=Math.cos(v*Math.PI/8);
      const C=218+14*ring+pore+(ring<-.84?-19:0)+12*Math.cos(across*4)+rnd(-6,6);
      const i=4*(y*512+x);
      data.data[i]=C+7;
      data.data[i+1]=C;
      data.data[i+2]=C-6;
      data.data[i+3]=255;
    }
  }
  g.putImageData(data,0,0);
  for(let i=0;i<1600;i++) {
    g.fillStyle=i%5===0 ? '#62321d48' : '#fffbe337';
    g.fillRect(rnd(-4,512),rnd(0,512),rnd(.4,9),rnd(.5,1.5));
  }
}

// End grain depends on the cut plane, not the world orientation. The
// two-axis floorboards deliberately run straight across slab boundaries.
export function timberShader(mat) {
  mat.customProgramCacheKey=()=> 'house-oak';
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 board;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec3 dim=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vec3 local=position*dim;
      vec3 world=(instanceMatrix*vec4(position,1.)).xyz;
      bool deck=abs(dim.y-.16)<.001 && dim.z>1.2;
      bool vertical=dim.y>max(dim.x,dim.z);
      bool lateral=dim.x>dim.z;
      vec3 cut=vertical?local.yxz:(lateral?local:local.zyx);
      vec3 face=vertical?normal.yxz:(lateral?normal:normal.zyx);
      board=vec3(cut.yz,abs(face.x));
      vMapUv=vec2(cut.x*.47,(abs(face.y)>.5?cut.z:cut.y)*1.3)
          +fract(dot(instanceMatrix[3].xyz,vec3(.173,.235,.381)));
      if(deck && abs(normal.y)>.5){
        board=vec3(world.xz,-1.);
        vMapUv=world.xz*vec2(.36,1.13);
      }`);
    shader.fragmentShader='varying vec3 board;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      if(board.z>.5) {
        float r=length((board.xy+vec2(.012,.02))*vec2(1.,1.28));
        float annual=sin(790.*r+sin(87.*r)+.6*sin(86.*board.y));
        diffuseColor.rgb*=.81+.19*annual;
      } else if(board.z<-.5){
        float joint=abs(fract(board.y*4.)-.5);
        float butt=abs(fract(board.x*.31+.31*floor(board.y*4.+.5))-.5);
        diffuseColor.rgb*=.42+.58*smoothstep(.0,.014,min(joint,butt*12.));
      }`);
  };
}
