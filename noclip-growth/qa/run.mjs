// Only local, ephemeral Playwright contexts. Use the actual root HTML and modules.
const tasks=process.argv.slice(2);
const port=Number(process.env.NOCLIP_TEST_PORT);
process.env.PORT=String(port||9010+Math.floor(Math.random()*800));
process.env.GAME='http://127.0.0.1:'+process.env.PORT+'/';
if(!port)await import('../server.mjs');
for(const task of tasks){
 if(task==='extras'){
   for(const area of ['workshop','gear','collection','finale'])await import('../'+area+'/check.mjs');
   continue;
 }
 if(!/^(stage[1-5]|bench|smoke|tour|gallery|static|evidence|editions)$/.test(task))throw Error(task);
 await import('./'+task+'.mjs');
}
process.exit(0);
