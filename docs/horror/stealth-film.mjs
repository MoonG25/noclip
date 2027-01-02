import fs from 'node:fs';
import assert from 'node:assert/strict';
import {install,cases} from './stealth-play.mjs';

// Full walks have no preroll. For comparison extracts run exactly the same
// keys at 60 Hz up to the edit, then pace the remaining frames in real time.
export default async function film({run,out,press}){
  await press('Shift');
  await install(run);
  const clips=process.env.SOURCE_ROOT?{idle:0}:{idle:0,door:1200,turn:1200,caught:1390,low:0,stand:0,east:0,bedrooms:0};
  for(const [name,from] of Object.entries(clips)){
    if(process.env.PICK&&!process.env.PICK.split(',').includes(name))continue;
    const data=await run(async({script,from})=>{
      beginWalk(script);
      const mixer=g.audio.mixer,ctx=mixer.ctx;
      await mixer.ready;
      await ctx.resume();
      n.render();
      for(let i=0;i<from;i++)if(stepWalk())throw Error('early finish');
      if(from)await new Promise(r=>setTimeout(r,840));
      const stream=n.renderer.domElement.captureStream(30);
      const bus=ctx.createMediaStreamDestination();
      mixer.output.connect(bus);
      stream.addTrack(bus.stream.getAudioTracks()[0]);
      const rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8,opus',videoBitsPerSecond:1750000,audioBitsPerSecond:96000});
      const chunks=[];
      rec.ondataavailable=e=>chunks.push(e.data);
      const done=new Promise(r=>rec.onstop=r);
      let frames=0,post=0;
      rec.start();
      const start=performance.now();
      for(;;){
        for(let i=0;i<2;i++){
          if(log.result){tick();post++;}
          else stepWalk();
        }
        n.render();
        frames++;
        await new Promise(r=>setTimeout(r,Math.max(0,start+frames*1000/30-performance.now())));
        if(log.result&&post>=(log.result==='alive'?0:log.result==='safe'?176:112))break;
      }
      rec.stop();
      await done;
      mixer.output.disconnect(bus);
      for(const t of stream.getTracks())t.stop();
      const blob=new Blob(chunks,{type:'video/webm'});
      const audio=await ctx.decodeAudioData(await blob.arrayBuffer());
      let peak=0;
      for(const v of audio.getChannelData(0))peak=Math.max(peak,Math.abs(v));
      const base64=await new Promise(r=>{
        const reader=new FileReader();
        reader.onload=()=>r(reader.result.split(',')[1]);
        reader.readAsDataURL(blob);
      });
      return {base64,frames,from,last:log.last,result:log.result,channels:audio.numberOfChannels,seconds:audio.duration,peak};
    },{script:cases.find(c=>c.name===name),from});
    const {base64,...log}=data;
    console.log(name,log);
    assert.ok(log.peak>.004);
    const reference=JSON.parse(fs.readFileSync(out+'/'+name+'.json'));
    assert.equal(log.result,reference.result);
    assert.equal(log.last,reference.last);
    fs.writeFileSync(out+'/'+name+'.webm',Buffer.from(base64,'base64'));
    fs.writeFileSync(out+'/'+name+'-audio.json',JSON.stringify(log));
  }
}
