// NOCLIP Growth · 로컬 개발 서비스 전용. 정적 배포 경로 밖의 전용 디렉터리를 전달한다.
import { mkdirSync, readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { unpack, VERSION } from '../vault/schema.js';
import { levels, conditions, preview } from '../risk/rules.js';

const derive = promisify(scrypt);
const token = () => randomBytes(32).toString('hex');
const scopes = ['private','friends','public'];
const seasonNow = () => new Date().toISOString().slice(0,7);
const validName = name => typeof name === 'string' && /^[A-Za-z0-9가-힣_-]{2,20}$/.test(name);
const fail = (msg, status=400) => { throw Object.assign(new Error(msg), {status}); };
const check = (ok, msg='잘못된 요청') => { if (!ok) fail(msg); };
const validKey = key => typeof key === 'string' && /^[A-Za-z0-9-]{8,80}$/.test(key);
function validateCloud(save) {
  check(save?.version===VERSION, '저장 버전 오류');
  try { unpack(save,()=>({}),()=>{}); } catch { fail('저장 형식 오류'); }
}
const roster = user => ({
  me:user.name, scope:user.scope, friends:user.friends, requests:user.requests,
  revision:user.revision, season:seasonNow()
});

function ruleKey({difficulty='SURVIVOR',flags=[],mode='off',depth=1,original,level,risk},start=false) {
  check(Object.hasOwn(levels,difficulty) && Array.isArray(flags) && flags.length<=6 &&
    flags.every(k=>typeof k==='string' && Object.hasOwn(conditions,k)) && new Set(flags).size===flags.length &&
    ['off','normal','endless'].includes(mode) && Number.isSafeInteger(depth) && depth>=1);
  const actual=preview({risk:{original,difficulty,flags}},level,
    {outcome:'escape',expedition:{mode,depth:depth-1}});
  if(start)check(!actual.blocked.length && difficulty===actual.difficulty && actual.risk===risk &&
    (!original||mode==='off') && (mode!=='off'||depth===1),'규칙과 배율이 일치하지 않습니다.');
  return [actual.difficulty,...actual.flags.sort(),original?'off':mode,original||mode==='off'?1:depth].join('/');
}
function ranks(db, user, filter) {
  const { level, risk, original, season, sort, friends } = filter;
  check(['score', 'time', 'survival'].includes(sort));
  const rules=ruleKey(filter);
  const best = new Map();
  for (const r of db.records) {
    if (r.season !== season || r.level !== level || r.risk !== risk || r.original !== original) continue;
    if ((r.rules??'SURVIVOR/off/1')!==rules) continue;
    const owner = db.users.find(u => u.name === r.name);
    const friend = user.friends.includes(owner.name);
    if (user !== owner && (owner.scope === 'private' || (!friend && (friends || owner.scope === 'friends')))) continue;
    if (sort === 'time' && r.outcome !== 'escape') continue;
    const value = sort === 'score' ? r.score : r.seconds;
    const order = sort === 'time' ? value : -value;
    const prev = best.get(r.name);
    if (!prev || order < prev.order) best.set(r.name, {name:r.name, value, outcome:r.outcome, order});
  }
  return { rows:[...best.values()].sort((a,b)=>a.order-b.order).slice(0,100) };
}

export function createAPI(dir, clock=Date.now) {
  const file = join(dir,'growth-service.json');
  let db = existsSync(file) ? JSON.parse(readFileSync(file,'utf8')) : {users:[],records:[]};
  const sessions = new Map();
  const tickets = new Map();
  const attempts = new Map();
  function persist(next) {
    mkdirSync(dir, {recursive:true, mode:0o700});
    writeFileSync(file+'.tmp', JSON.stringify(next), {mode:0o600});
    renameSync(file+'.tmp',file);
    db=next;
  }
  function update(user,patch) {
    const next = {...user,...patch};
    persist({...db, users: db.users.map(u => u===user ? next : u)});
    return roster(next);
  }
  const lookup = name => db.users.find(u => u.name === name);
  async function command(path, b, auth) {
    const { name, password } = b;
    const now = clock();
    if (path === 'register' || path === 'login') {
      check(validName(name) && typeof password === 'string' && password.length>=8 && password.length<=100,
        'ID는 한글·영문·숫자 등 2~20자, 비밀번호는 8~100자입니다.');
      const recent = (attempts.get(name)||[]).filter(t => now - t < 60000);
      if (recent.length>=10) fail('잠시 후 다시 시도하세요.',429);
      attempts.set(name,[...recent,now]);
      const salt = lookup(name)?.salt ?? token();
      const key = await derive(password,salt,64);
      let user = lookup(name);
      if (path === 'register') {
        if (user) fail('이미 사용 중인 이름입니다.',409);
        user = {name,salt,hash:key.toString('hex'),scope:'private',friends:[],requests:[],revision:0,save:null};
        persist({...db,users:[...db.users,user]});
      } else if (!user || !timingSafeEqual(key, Buffer.from(user.hash,'hex'))) fail('로그인 실패',401);
      const id = token();
      sessions.set(id,{name,until:now+86400000});
      return {...roster(user),token:id};
    }
    const s = sessions.get(auth);
    if (!s || s.until<=now) fail('다시 로그인하세요.',401);
    const u = lookup(s.name);
    switch (path) {
      case 'logout': sessions.delete(auth); return {};
      case 'me': return roster(u);
      case 'cloud': return {revision:u.revision,save:u.save,previous:u.previous||null};
      case 'save':
        check(validKey(b.op));
        if (b.op === u.lastSave) return roster(u);
        if (b.base !== u.revision) fail('다른 기기에서 저장됨. 두 기록을 비교하세요.',409);
        validateCloud(b.save);
        return update(u,{revision:u.revision+1,lastSave:b.op,save:b.save,previous:u.save});
      case 'scope':
        check(scopes.includes(b.scope));
        return update(u,{scope:b.scope});
      case 'request':
      case 'accept':
      case 'remove': {
        const target = lookup(name);
        check(target && target!==u, '해당 친구를 찾지 못했습니다.');
        const a=structuredClone(u), other=structuredClone(target);
        if (path==='request') {
          check(!a.friends.includes(name) && !a.requests.includes(name), '이미 친구이거나 받은 요청이 있습니다.');
          if (!other.requests.includes(u.name)) other.requests.push(u.name);
        }
        if (path==='accept') {
          check(a.requests.includes(name),'받은 요청이 없습니다.');
          a.requests=a.requests.filter(n=>n!==name);
          a.friends.push(name); other.friends.push(u.name);
        }
        if (path==='remove') {
          for (const list of ['requests','friends']) {
            a[list]=a[list].filter(n=>n!==name);
            other[list]=other[list].filter(n=>n!==u.name);
          }
        }
        persist({...db,users:db.users.map(x=>x===u?a:x===target?other:x)});
        return roster(a);
      }
      case 'ranks': return ranks(db,u,b);
      case 'start': {
        const {attempt,seed,level,original,risk}=b;
        check(validKey(attempt) && Number.isInteger(seed) && seed>=0 && seed<=0xffffffff &&
          [0,1,2,3].includes(level) && typeof original==='boolean' &&
          Number.isInteger(risk) && risk>=50 && risk<=1000 &&
          b.source==='live' && !b.imported && !b.test, '실시간 탐사만 등록할 수 있습니다.');
        for (const [id,t] of tickets) if (t.name===u.name || t.started+7200000<now) tickets.delete(id);
        const id=token();
        tickets.set(id,{name:u.name,attempt,seed,level,original,risk,rules:ruleKey(b,true),season:seasonNow(),started:now});
        return {ticket:id};
      }
      case 'finish': {
        const prior=db.records.find(r=>r.name===u.name && r.attempt===b.attempt);
        if (prior) return {score:prior.score};
        const t=tickets.get(b.ticket);
        check(t && t.name===u.name && t.attempt===b.attempt && now-t.started<=7200000,'유효한 출발 기록이 없습니다.');
        let verify;
        try { ({verify}=await import('./verify.mjs')); }
        catch { fail('검증 서버에 Three.js r160이 필요합니다.',503); }
        const result=verify(t,b,now-t.started);
        check(result && tickets.get(b.ticket)===t,'경로 또는 시간 검증 실패');
        persist({...db,records:[...db.records,{...t,...result}]});
        tickets.delete(b.ticket);
        return result;
      }
      default: fail('지원하지 않는 서비스',404);
    }
  }
  return async function handle(req,res) {
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.setHeader('Cache-Control','no-store');
    try {
      check(req.method==='POST' && req.headers['content-type']?.split(';')[0]==='application/json');
      if (req.headers.origin && new URL(req.headers.origin).host!==req.headers.host) fail('접근 거부',403);
      let size=0;
      const chunks=[];
      for await (const chunk of req) {
        if ((size+=chunk.length)>13*1024*1024) fail('저장 용량 초과',413);
        chunks.push(chunk);
      }
      let b;
      try { b=JSON.parse(Buffer.concat(chunks)); } catch { fail('요청 오류'); }
      check(b && typeof b==='object');
      const result=await command(req.url.slice(5),b,req.headers.authorization?.replace(/^Bearer /,''));
      res.end(JSON.stringify(result));
    } catch (e) {
      res.writeHead(e.status||500).end(JSON.stringify({error:e.status?e.message:'개발 서버 저장 실패'}));
    }
  };
}
