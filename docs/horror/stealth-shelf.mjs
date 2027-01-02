import fs from 'node:fs';
import assert from 'node:assert/strict';
export default async function({run,press,page,shot,out}){
  const log=[];
  const photos=async(label,w)=>{
    const info=await run(async()=>{
      tick(10);
      const card=document.querySelector('.tape[data-index="5"]'),img=card.querySelector('img');
      await img?.decode();
      return {focus:g.menu.focus.tapes,mode:g.menu.current,src:img?.src,
        size:img&&[img.naturalWidth,img.naturalHeight],locked:card.querySelector('.nosig')?.textContent};
    });
    assert.equal(info.mode,'tapes');
    if(label==='locked')assert.equal(info.locked,'NO SIGNAL');
    else assert.ok(info.size[0]>0);
    await page.waitForTimeout(370);
    await shot(w+'-'+label);
    const clip=await page.locator('.tape[data-index="5"] .cover').boundingBox();
    await page.screenshot({clip,path:out+'/'+w+'-'+label+'-card.png'});
    if(w===800 && label==='open' && !process.env.SOURCE_ROOT){
      const swap=src=>run(async url=>{
        const img=document.querySelector('.tape[data-index="5"] img');
        img.src=url;
        await img.decode();
      },src);
      for(const view of ['bridge','flank','mist']){
        await swap('/screenshots/castle/stealth/covers/cover-'+view+'.jpg');
        await page.screenshot({clip,path:out+'/small-'+view+'.png'});
      }
      await swap(info.src);
    }
    log.push({label,w,clip,...info});
  };
  for(const [w,h] of [[1280,720],[1920,1080],[800,450]]){
    await page.setViewportSize({width:w,height:h});
    for(const open of [false,true]){
      await run(open=>{g.progress.clears[3]=1;g.progress.clears[4]=open?1:0;g.progress.unlocked=3;},open);
      await run(()=>{for(let i=0;i<4&&!document.querySelector('[data-action="tapes"].focus');i++)tap('ArrowDown')});
      await press('Enter');
      if(open)await photos('open',w);
      await press('ArrowRight');await press('ArrowRight');
      assert.equal(await run(()=>g.menu.focus.tapes),5);
      await photos(open?'selected':'locked',w);
      if(!open){
        await press('Enter');assert.equal(await run(()=>g.mode),'title');
        await press('Escape');
      }
    }
    await run(()=>{g.menu.quick=false});
    await press('Enter');assert.ok(await run(()=>g.menu.asking));
    await press('Enter');
    await page.waitForFunction(()=>g.mode==='house',null,{polling:100});
    if(!process.env.SOURCE_ROOT){
      await page.waitForTimeout(550);
      const hint=await page.locator('#tc-hint').boundingBox();
      assert.ok(hint && hint.y+hint.height < .42*h, 'opening title covers the windows');
      await shot(w+'-opening');
    }
    await run(async()=>{
      const {pilot}=await import('/docs/horror/house-path.mjs');
      const driver=pilot('east',p,key,look);
      for(let i=0;i<3200&&g.mode==='house';i++){driver.step();tick()}
      if(g.level.finish!=='safe') throw Error('shelf walk '+g.mode+' '+driver.index+' '+p.pos.toArray());
      tap('Enter');
      tap('Enter');
    });
    await photos('return',w);
    await press('Escape');
  }
  fs.writeFileSync(out+'/shelf.json',JSON.stringify(log));
}
