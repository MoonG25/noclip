// Capture live game views, including the standard player HUD, in a temporary profile.
import {boot} from './browser.mjs';
const {run,wait,shot,done}=await boot('?test&seed=1996',1440,810);
try {
 for(let i=0;i<4;i++){
   console.log(await run(async index=>{
     const n=__noclip;
     await n.startGame(index,1996);
     n.player.flashOn=true;
     return [index,n.view(0),n.level.landmarks.map(m=>m.name)];
   },i));
   await wait(()=>__noclip.game.levelT>=4.2);
   await shot('ch0'+(i+1));
   await run(async()=>{const g=__noclip.game;if(g.mode!=='playing')throw Error(g.mode);g.go('hold');await g.growth.abandon()});
 }
}finally{await done()}
