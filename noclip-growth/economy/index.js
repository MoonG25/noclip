// NOCLIP Growth · profile mutations are synchronous; caller commits them atomically.
import { policy as c } from './config.js';
export { policy } from './config.js';
export { balance, report, shop } from './views.js';
const { points, growth, prices, trade } = c;
const check = (ok, msg = '정산 자료 손상') => { if (!ok) throw Error(msg); };
const uint = n => Number.isSafeInteger(n) && n >= 0;
const unique = list => Array.isArray(list) && new Set(list).size === list.length;
const extra = new Set(['memory','hearing','slots']);
export const rank = p => 1 + Math.floor(p.xp / c.xpPerLevel);
export function defaults() {
  return {
    cr:0, tf:0, rd:0, xp:0, streak:0, upgrades:{}, purchases:[], discoveries:[], achievements:[],
    stock:{cell:0}, research:0, cosmetics:[], paid:[], support:false, tfOpen:false, rdOpen:false,
    times:{}, tradeAt:-1, lastLoss:'', repeatLoss:0, earned:{cr:0,rd:0,tf:0,xp:0},
  };
}
export function validate(p) {
  for (const n of [p.cr,p.tf,p.rd,p.xp,p.streak,p.research,p.repeatLoss,p.earned.cr,p.earned.tf,p.earned.rd,p.earned.xp]) check(uint(n));
  for (const list of [p.paid,p.cosmetics,p.discoveries,p.achievements]) check(unique(list) && list.every(x=>typeof x==='string'));
  check(unique(p.purchases.map(t=>t.id)) && p.purchases.every(t=>uint(t.cost) && typeof t.item==='string'));
  check(p.research <= trade.research[4] && !Array.isArray(p.upgrades));
  for (const [key,n] of Object.entries(p.upgrades)) check(Object.hasOwn(growth,key) && uint(n) && n <= limit(key));
  for (const n of Object.values(p.stock)) check(uint(n) && n <= c.stockLimit);
  check(uint(p.stock.cell) && Object.values(p.times).every(n=>Number.isFinite(n) && n>=0));
  if (p.active) validateEvents(p.active);
  return true;
}
export function effects(p) {
  const e = {};
  for (const [key,[,,deltas]] of Object.entries(growth)) {
    for (const [stat,step] of Object.entries(deltas)) {
      const delta = step * (p.upgrades[key] || 0);
      e[stat] = extra.has(stat) ? delta : (100 + delta)/100;
    }
  }
  return e;
}
export function init(p,a) {
  a.risk ??= 100;
  a.startRisk = a.risk;
  a.startArchive = [...(p.archive || [])];
  a.events = [];
  return a;
}
export function photoValue(d) {
  if (!d.visible || !(d.coverage >= .02 && d.coverage <= 1 && d.distance >= 0 && d.distance <= 30)) return 0;
  const proximity = 1 - d.distance/60;
  const area = Math.min(1, Math.sqrt(d.coverage * 5));
  const rarity = Math.max(1,Math.min(2, Number(d.rarity)||1));
  return Math.round(points.photo[1]*proximity*area*rarity);
}
export function event(a,type,key,data={}) {
  if (!Object.hasOwn(points,type) || !points[type][2]) return false;
  if (type==='tape' && a.startArchive?.includes(a.level)) return false;
  const [,base,max,group=type,priority=0] = points[type];
  const token = group + ':' + String(key).slice(0,100);
  const old = a.events.find(e=>e.token===token);
  if (old && (points[old.type][4]||0)>=priority) return false;
  if (a.events.filter(e=>e.type===type).length>=max) return false;
  let score = type==='photo' ? photoValue(data) : base;
  if (!score) return false;
  if (type==='escapeChase' && data.near) score+=c.near;
  const e = {type,key:String(key).slice(0,100),token,points:score,at:Math.floor(a.seconds||0),data};
  if (old) a.events.splice(a.events.indexOf(old),1);
  a.events.push(e);
  return true;
}
function validateEvents(a) {
  // Replay the bounded event ledger, never accept totals supplied by an import.
  const replay={level:a.level,startArchive:a.startArchive,events:[]};
  for (const e of a.events) {
    check(event(replay,e.type,e.key,e.data));
    const canonical=replay.events.at(-1);
    check(canonical.token===e.token && canonical.points===e.points && uint(e.at));
  }
  check(replay.events.length===a.events.length);
}
export function payout(score,risk,rate,fixed=0) {
  check([score,risk,rate,fixed].every(uint) && risk<=c.maxRisk && Number.isSafeInteger(score*risk*rate));
  return {cr:Math.floor(score*risk*rate/100000)+fixed, xp:Math.floor(score*rate/1000)};
}
export function target(a) {
  // Only guaranteed opportunities. No need to trigger a chase or equip a perk.
  return points.exit[1] + (a.level===2 ? 3*points.observe[1] : 3*points.objective[1])
    + Math.min(8,a.roomCount??6)*points.room[1] + Math.min(4,a.noteCount??0)*points.note[1];
}
export function settle(p,a,outcome) {
  check(typeof a.id==='string' && !p.paid.includes(a.id),'이미 정산한 녹화');
  const {id,level,seconds,seed}=a, risk=a.startRisk??a.risk;
  const win=outcome==='escape';
  check((win || outcome==='death' && level!==2) && seconds>=0 && Number.isFinite(seconds));
  validateEvents(a);
  const events=[], count=t=>events.filter(e=>e.type===t).length;
  for (const e of a.events) {
    const key = level+':'+e.type+':'+(['room','secret','objective','note'].includes(e.type)? seed+':':'')+
      (e.token.startsWith('hunt:') ? '' : e.key);
    const first = !p.discoveries.includes(key);
    if (first) p.discoveries.push(key);
    events.push({...e,first});
  }
  const perfect = win && !a.sprinted && count('photo')>0 && count('note')>=(a.noteCount??0);
  const rate = win ? perfect?c.perfect:c.escape : a.have>=c.minGoal?c.objectiveDeath:c.death;
  const meaningful = win || count('room')>=2 || events.some(e=>!['room','encounter'].includes(e.type));
  // Ignore waiting and deliberately repeating only the same route to die.
  const route = [level,seed,...events.map(e=>e.token.startsWith('hunt:') ? e.type : e.token).sort()].join('|');
  p.repeatLoss = !win && route===p.lastLoss ? p.repeatLoss+1 : 0;
  p.lastLoss = win ? '' : route;
  const bonus = type=>events.push({type,points:points[type][1],at:Math.floor(seconds)});
  if (win) {
    bonus('exit');
    if (p.streak) bonus('streak');
    if (p.times[level] && seconds < p.times[level]*c.recordImprovement) bonus('record');
    p.times[level]=Math.min(p.times[level]??Infinity,seconds);
  }
  p.streak = win ? Math.min(c.streakLimit,p.streak+1) : 0;
  const scale = !meaningful ? 0 : p.repeatLoss ? p.repeatLoss===1 ? .25 : 0 : 1;
  const score=Math.floor(events.reduce((n,e)=>n+e.points,0)*scale);
  const grant=!p.support && score>0 ? c.grant : 0;
  if (grant) p.support=true;
  const fixed = score ? (a.fixedCR||0) : 0;
  const {cr,xp} = payout(score,risk,rate,fixed+grant);
  const before={cr:p.cr,tf:p.tf,rd:p.rd,xp:p.xp}, old=rank(p);
  p.xp+=xp;
  const tf=scale===1 ? count('anomaly')+count('secret')+Number(win && risk>=150) : 0;
  const rd=(scale===1 ? count('photo')+count('observe')+count('escapeChase')+Number(win) : 0)+rank(p)-old;
  p.cr+=cr; p.tf+=tf; p.rd+=rd;
  p.tfOpen ||= p.tf>0; p.rdOpen ||= p.rd>0;
  for (const k of Object.keys(before)) p.earned[k]+=p[k]-before[k];
  if (score && !p.achievements.includes('firstInvestigation')) p.achievements.push('firstInvestigation');
  p.paid.push(id);
  const goal = target(a);
  let grade=c.thresholds.findLastIndex(t=>score>=t*goal);
  if (!win) grade=Math.min(grade,3);
  const style = count('photo')>=2 ? '촬영 · 유효 프레임 '+count('photo') :
    count('hide') || win&&!a.sprinted ? '은신 · '+(count('hide')?'은신 성공':'무질주') :
    win&&seconds<180 ? '속도 · 3분 미만' : '탐색 · 발견 '+a.events.length+'건';
  validate(p);
  return {id,level,seed,seconds,outcome,score,risk,rate,perfect,goal,grade:c.grades[grade],style,cr,xp,tf,rd,
    events,before,after:{cr:p.cr,tf:p.tf,rd:p.rd,xp:p.xp},fixed,grant,scale};
}
const limit = key => growth[key][3]??prices.length;
export function offer(p,key) {
  if (Object.hasOwn(growth,key)) {
    const n=p.upgrades[key]||0;
    return {name:growth[key][0],currency:'cr',cost:prices[n],n,max:limit(key)};
  }
  check(Object.hasOwn(trade,key),'없는 품목');
  if (key.endsWith('Deal')) check(key===market(p),'거래 종료');
  const [name,,currency,cost,max]=trade[key];
  const n=key==='research'?p.research:key==='cell'?p.stock.cell:key==='amber'?+p.cosmetics.includes(key):+(p.tradeAt===p.paid.length);
  return {name,currency,cost,n,max};
}
export function market(p) {
  if (!p.tfOpen && !p.tf || !p.paid.length) return null;
  return p.paid.length%2 ? 'rdDeal' : 'tfDeal';
}
export function buy(p,id,expectedLevel) {
  const {name,currency,cost,n,max} = offer(p,id);
  check(n===expectedLevel && n<max,'구매 상태가 변경되었습니다');
  check(p[currency]>=cost,'잔액 부족');
  p[currency]-=cost;
  if (Object.hasOwn(growth,id)) p.upgrades[id]=n+1;
  else if (id==='cell') p.stock.cell++;
  else if (id==='research') p.research++;
  else if (id==='amber') p.cosmetics.push(id);
  else {
    p.tradeAt=p.paid.length;
    if (id==='rdDeal') {p.rd+=3;p.rdOpen=true;} else p.tf++;
  }
  p.purchases.push({id:p.purchases.length+1,item:id,currency,cost,at:p.paid.length});
  validate(p);
  return name;
}
export function use(p,id) {
  check(Object.hasOwn(p.stock,id) && p.stock[id]>0,'재고 없음');
  return --p.stock[id];
}
