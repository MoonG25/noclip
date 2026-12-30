import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaults,validate,improve,prestige} from './rules.js';
import * as economy from '../economy/index.js';
test('260–262 prestige keeps collections, caps wallet effects, grants each mastery once',()=>{
 const p={...economy.defaults(),...defaults(),gear:{pack:['cell','lamp','lure'],rev:3},upgrades:{slots:1},archive:[0]};
 assert.throws(()=>prestige(p,0));
 const a={level:1,survivor:202,skills:{uses:{181:1}}};
 for(let i=0;i<8;i++)improve(p,a,{score:5000,goal:2400,outcome:'escape',grade:'SSS',tf:0,rd:0,after:{tf:0,rd:0}});
 assert.deepEqual([p.tf,p.rd,p.mastery.sss],[1,4,[1]]);
 p.xp=11000;prestige(p,0);validate(p);assert.throws(()=>prestige(p,0));
 assert.deepEqual([p.gear.pack,p.tf,p.archive,p.upgrades],[['cell','lamp'],6,[0],{}]);
});
