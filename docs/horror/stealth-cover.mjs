import fs from 'node:fs';
import assert from 'node:assert/strict';

// Offline photographic session. Only the dedicated shell visits this scene.
// No game code, save or live camera inherits the cast mask or exposure.
const shots = {
  bridge: [22.75, 4.4, 70.8, 21.9, 8.6, 43, 60],
  flank: [8, 7.9, 72, 20, 10.3, 40, 57],
  mist: [23.7, 10.2, 88, 22, 10.8, 40, 55],
};
export default async function cover({run, out}) {
  assert.ok(process.env.HEADLESS_SHELL);
  const images=await run(async views=>{
    const T=await import('three');
    n.startGame(5,7);
    tick(42);
    const {renderer,scene}=g.stage, l=g.level, c=g.camera;
    p.hand.visible=l.actor.root.visible=false;
    for(const f of l.wax.figures) l.root.getObjectByName(f.id).visible=false;
    l.root.traverse(o=>{
      const mat=o.material;
      // Cold break in the cloud cover behind the bell turret.
      if(mat?.fragmentShader?.includes('farRidge')){
        mat.fragmentShader=mat.fragmentShader.replace('gl_FragColor = vec4(color,1.);',
          'color *= 2.15; color += vec3(.19,.37,.49)*exp(-21.*pow(abs(v.y-.34),2.))*(.56+light); gl_FragColor = vec4(color,1.);');
        mat.needsUpdate=true;
      }
    });
    p.spill.intensity=p.flashlight.beam.intensity=0;
    // Longer shutter for the fine rain over the bridge and moat.
    const drops=[];
    let seed=5007;
    const sample=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
    for(let i=0;i<12200;i++){
      const x=sample()*46,y=sample()*35,z=44+sample()*39,d=.08+sample()*.36;
      drops.push(x,y,z,x+.105*d,y+d,z);
    }
    const shower=new T.BufferGeometry();
    shower.setAttribute('position',new T.Float32BufferAttribute(drops,3));
    scene.add(new T.LineSegments(shower,new T.LineBasicMaterial({
      color:0x9fc9ff,transparent:true,opacity:.095,depthWrite:false,blending:T.AdditiveBlending,
    })));
    const w=1440, h=1920;
    renderer.setSize(w,h,false);
    const frame=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples:4});
    const post=new T.Scene(), lens=new T.OrthographicCamera(-1,1,1,-1,0,1);
    post.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      uniforms:{film:{value:frame.texture}},
      vertexShader:'varying vec2 t; void main(){t=uv; gl_Position=vec4(position,1.);}',
      fragmentShader:`
        varying vec2 t;
        uniform sampler2D film;
        void main(){
          vec3 light=texture2D(film,t).rgb;
          vec2 off=t-.5;
          light*=vec3(1.13,1.52,1.91)*(1.-1.05*dot(off,off));
          vec3 tint=pow(max(vec3(0.),light/(light+.38)),vec3(.61));
          gl_FragColor=vec4(tint,1.);
        }`
    })));
    // A small wet planar reflection of the actual towers. Looking upward
    // from under the paving would include the bridge, so clip it at y=0.
    const reflection=new T.WebGLRenderTarget(w/2,h/2,{type:T.HalfFloatType});
    const mirror=new T.PerspectiveCamera(), projection=new T.Matrix4();
    const wet=new T.Mesh(new T.PlaneGeometry(3.5,26.3).rotateX(-Math.PI/2),new T.ShaderMaterial({
      uniforms:{sky:{value:reflection.texture}, reflected:{value:projection}},
      transparent:true,depthWrite:false,
      vertexShader:`varying vec4 uvw; varying vec2 stone; uniform mat4 reflected;
        void main(){
          vec4 p=modelMatrix*vec4(position,1.);
          uvw=reflected*p;
          stone=p.xz;
          gl_Position=projectionMatrix*viewMatrix*p;
        }`,
      fragmentShader:`varying vec4 uvw; varying vec2 stone; uniform sampler2D sky;
        float random(vec2 p){return fract(sin(dot(p,vec2(78.23,32.17)))*43758.545);}
        void main(){
          vec2 uv=.5+.5*uvw.xy/uvw.w;
          float wave=random(floor(stone*vec2(10.,83.)))-.5;
          float grain=random(floor(stone*210.))-.5;
          uv+=vec2(grain*.007,wave*.035+grain*.023);
          vec3 c=texture2D(sky,uv).rgb;
          gl_FragColor=vec4(c,.39+.22*wave+.17*grain);
        }`
    }));
    wet.position.set(22,.006,57.6);
    scene.add(wet);
    g.lights.hemi.color.setHex(0x9dbbea);
    g.lights.hemi.intensity=.57;
    const rim=new T.DirectionalLight(0xadceff,1.41);
    rim.position.set(-6,6,1.42);scene.add(rim);
    for(const side of [-1,1]){
      const torch=new T.PointLight(0xff8826,55,7);
      torch.position.set(22+side*1.95,2.15,45.1);scene.add(torch);
    }
    const images={};
    for(const [name,[x,y,z,a,b,d,fov]] of Object.entries(views)){
      c.fov=fov;c.aspect=w/h;c.far=155;c.updateProjectionMatrix();
      c.position.set(x,y,z);c.lookAt(a,b,d);c.updateMatrixWorld();
      l.view.update();l.updateLocks(l.now);
      scene.fog.color.setHex(0x435a74);
      scene.fog.near=16;scene.fog.far=name==='mist'?111:124;
      mirror.copy(c);
      mirror.position.y=-y;
      mirror.lookAt(a,-b,d);mirror.updateMatrixWorld();
      projection.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
      wet.visible=false;
      renderer.clippingPlanes=[new T.Plane(new T.Vector3(0,1,0),-.015)];
      renderer.setRenderTarget(reflection);
      renderer.render(scene,mirror);
      wet.visible=true;
      renderer.clippingPlanes=[];
      renderer.setRenderTarget(frame);
      renderer.render(scene,c);
      renderer.setRenderTarget(null);
      renderer.render(post,lens);
      const save=(canvas,quality)=>canvas.toDataURL('image/jpeg',quality).split(',')[1];
      images[name]=save(renderer.domElement,.93);
      const thumb=document.createElement('canvas');
      thumb.width=288;thumb.height=384;
      const ctx=thumb.getContext('2d');
      ctx.imageSmoothingQuality='high';
      ctx.filter='brightness(.72) saturate(.8) contrast(1.08) saturate(.85)';
      ctx.drawImage(renderer.domElement,0,0,288,384);
      images[name+'-dim']=save(thumb,.93);
    }
    return images;
  },shots);
  for(const [name,data] of Object.entries(images))fs.writeFileSync(out+'/cover-'+name+'.jpg',Buffer.from(data,'base64'));
}
