import fs from 'node:fs';
import assert from 'node:assert/strict';

// These isolated workloads are not walkthroughs. Reset the stage between samples.
// Include GPU completion, excluding intentional pacing, scene construction and warm-up.
export default async function({run,press,boot,out}){
  const trials=[],probe=process.env.PROBE==='1';
  for(let trial=0;trial<3;trial++){
    if(trial)await boot();
    await press('Shift');
    const setup=await run(async()=>{
      g.progress.clears[4]=1;
      tap('ArrowDown');tap('Enter');
      await g.audio.mixer.ready;
      const gl=n.renderer.getContext();
      const {quality,bright,vhs}=g.settings;
      return {device:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
        options:[gl.drawingBufferWidth,gl.drawingBufferHeight,g.camera.fov,quality,bright,vhs]};
    });
    assert.deepEqual(setup.options,[1280,720,72,1,1,.62]);
    const scenes={};
    trials.push({setup,scenes});
    for(const name of probe?['secret']:['shelf','start','loss','secret','stairs','combat','capture']){
      scenes[name]=await run(async ([name,probe])=>{
        const menu=name==='shelf',gl=n.renderer.getContext(),pixel=new Uint8Array(4);
        const sync=()=>gl.readPixels(640,360,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
        const start=performance.now();
        if(!menu)n.startGame(5,7);
        const l=g.level,e=l.enemy;
        if(menu){if(g.menu.current!=='tapes')throw Error('menu')}
        else{
          if(name==='secret'){
            Object.assign(p.pos,{x:33,z:20});
            aim(34,20);l.escape.brass=true;
          }else if(name==='stairs'){
            Object.assign(p.pos,{x:18,z:37,f:2});aim(18,30);key('KeyW',true);
          }else if(name==='combat'||name==='capture'){
            Object.assign(e.pos,{x:14,z:27.85});e.yaw=0;
            aim(14,27.85);
          }else if(name==='loss'){
            Object.assign(p.pos,{x:15.5,z:22});aim(29,22);
          }else aim(30,26);
        }
        tick();n.render();sync();
        const first=performance.now()-start;
        if(name==='capture'){
          for(let i=0;i<320&&g.mode==='house';i++)tick();
          if(g.mode!=='houseEnd')throw Error('no capture '+e.state);
        }
        const sleep=ms=>new Promise(r=>setTimeout(r,ms));
        await sleep(250);
        for(let i=0;i<6;i++){n.render();sync()}
        let rays,paths,ai;
        const wrap=(obj,k,before,after)=>{
          const real=obj[k];
          obj[k]=function(...args){
            before?.();
            const t=performance.now(),r=real.apply(this,args);
            after?.(performance.now()-t);
            return r;
          };
        };
        if(!menu){
          wrap(l.map,'ray',()=>rays++);
          wrap(l.map.nav,'path',()=>paths++);
          for(const obj of [e,l.wax])wrap(obj,'update',null,ms=>ai+=ms);
        }
        const frames=[];
        const transfers=[];
        let metrics;
        if(probe){
          for(const k of ['bufferData','bufferSubData','texImage2D','drawElements','drawElementsInstanced','drawArrays','useProgram']){
            const original=gl[k];
            gl[k]=function(...args){
              const t=performance.now();
              const ret=original.apply(this,args);
              const r=metrics[k]??=[0,0,0];
              r[0]++;
              r[1]+=performance.now()-t;
              if(k.startsWith('buffer'))r[2]+=args[2]?.byteLength||args[1]?.byteLength||0;
              return ret;
            };
          }
          for(const [obj,k] of [[l,'step'],[l.view,'update'],[g,'render'],[l.map,'unlock']])
            wrap(obj,k,null,ms=>metrics[k]=ms);
        }
        for(let i=0;i<(name==='combat'?84:100);i++){
          if(probe){
            metrics={};transfers.push(metrics);
            if(i===34)aim(34,20);
            if(i===45)aim(31,23);
          }
          if(name==='loss'){
            // Repeated same sightline with occlusion by the sill.
            if(i%32===0){Object.assign(e.pos,{x:28.7,z:22});e.yaw=-Math.PI/2;e.look=0}
            if(i%16===0)key('KeyC',i%32!==0);
          }
          if(name==='combat'&&i===29)key('KeyD',true);
          if(name==='secret'&&i===0)tap('KeyE');
          if(name==='secret'&&i===21)aim(31,23);
          ai=paths=rays=0;
          const programs=n.renderer.info.programs.length;
          const t=performance.now();
          g._frame(1/60);
          const submit=performance.now();
          sync();
          const total=performance.now()-t;
          const {draws,geometries,textures}=n.stats();
          frames.push([total,ai,rays,paths,draws,geometries,textures,submit-t,n.renderer.info.programs.length-programs,e?.los?1:0,g.mode]);
          await sleep(Math.max(0,1000/60-total));
        }
        if(name==='secret'&&!l.wax.awake)throw Error('door');
        for(const k of ['KeyC','KeyW','KeyD'])key(k,false);
        return {first,frames,events:l.trace?.filter(r=>r[1]!=='발'),transfers:probe?transfers:undefined};
      },[name,probe]);
      console.log(trial,name,scenes[name].first);
      fs.writeFileSync(out+(probe?'/probe.json':'/perf.json'),JSON.stringify({columns:['ms','ai','rays','paths','draws','geometries','textures','submit','newPrograms','los','mode'],trials}));
    }
  }
}
