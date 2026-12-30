// NOCLIP Growth · 저장과 등재는 프로필별로 각각 동의한 뒤에만 진행한다.
const clients=new Map(), recordings=new Map();
function state(v) {
  const key='noclip.growth.session.'+(v.test?'test.':'live.')+v.id;
  if (!clients.has(key)) {
    let auth={};
    try { auth=JSON.parse(sessionStorage.getItem(key))||{}; } catch {}
    clients.set(key,{key,auth,msg:''});
  }
  return clients.get(key);
}
function remember(s) {
  try { sessionStorage.setItem(s.key,JSON.stringify(s.auth)); } catch {}
}
const esc = s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
async function api(s,path,data={}) {
  const r=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json',
    Authorization:'Bearer '+(s.auth.token||'')},body:JSON.stringify(data),signal:AbortSignal.timeout(8000)});
  const body=await r.json();
  if (!r.ok) {
    if (r.status===401) {s.auth={}; s.remote=s.rows=s.filter=null; remember(s);}
    throw Object.assign(new Error(body.error),{status:r.status});
  }
  return body;
}
async function upload(s,v,base) {
  const revision=v.rev;
  const result=await api(s,'save',{save:v.export(),base,op:crypto.randomUUID()});
  Object.assign(s.auth,{base:result.revision,auto:true,synced:revision});
  remember(s);
  s.remote=null;
  s.msg='동기화 완료 · '+result.revision;
}
export async function sync(v) {
  if(document.querySelector('meta[name=offline-edition]'))return;
  const s=state(v), a=s.auth;
  if (!a.token || !a.auto || a.synced===v.rev || s.busy || s.remote) return;
  s.busy=true;
  try { await upload(s,v,a.base); }
  catch (e) {
    s.msg=e.status===409?'다른 사본 발견 · 비교 후 선택하세요.':'동기화 대기 · 연결 후 재시도';
    if (e.status===409) a.auto=false;
    remember(s);
  } finally {s.busy=false;}
}
export function beginRank(v,a) {
  if(a.deep)return;
  if(document.querySelector('meta[name=offline-edition]'))return;
  const s=state(v);
  if (!s.auth.ranked || !s.auth.token || v.p.imported || v.test || /[?&](test|seed|level)\b/.test(location.search)) return;
  recordings.clear();
  const ticket=api(s,'start',{attempt:a.id,source:'live',seed:a.seed,level:a.level,
    original:!!a.original,risk:a.risk,difficulty:a.difficulty,flags:a.flags,
    mode:a.expedition?.mode,depth:a.expedition?.depth}).catch(()=>null);
  recordings.set(a.id,{ticket,trace:[],s});
}
export function sampleRank(a,g) {
  const r=recordings.get(a.id);
  if (!r || r.trace.length>=36000) return;
  const {x,z}=g.player.pos;
  r.trace.push([+a.seconds.toFixed(3),+x.toFixed(3),+z.toFixed(3),g.have]);
}
export async function endRank(v,a,outcome) {
  const r=recordings.get(a.id);
  if (!r) return;
  recordings.delete(a.id);
  const result=await r.ticket;
  if (!result || r.s!==state(v) || !r.s.auth.ranked) return;
  try {
    const row=await api(r.s,'finish',{attempt:a.id,ticket:result.ticket,trace:r.trace,outcome});
    r.s.msg='경로 검증 통과 · '+row.score+'점';
  } catch (e) {r.s.msg='로컬 기록만 유지 · '+e.message;}
}

const btn=(key,label,name='')=>'<button data-online="'+key+'" data-peer="'+esc(name)+'">'+esc(label)+'</button>';
const summary=save=>save?.profile ? esc(save.profile.cr)+' CR · '+esc(save.profile.xp)+' XP · '+esc(save.profile.history?.length)+'회' : '저장 없음';
export function onlineView(v) {
  const s=state(v), a=s.auth;
  let html='<h2>연구망  /  로컬 개발 서버</h2><p role="status">'+esc(s.msg)+'</p>';
  if (!a.token) return html+'<p>이 서버에서만 사용하는 별도 계정을 만드세요. 로그인 후 기록 전송을 선택합니다.</p>'+
    '<label>아이디 <input name="user" maxlength="20"></label><label>암호 <input name="secret" type="password" maxlength="100" placeholder="8자 이상"></label>'+
    btn('register','가입')+btn('login','로그인');
  html+='<h3>'+esc(a.me)+' · '+esc(a.season)+' UTC</h3>'+btn('logout','로그아웃')+
    '<h3>클라우드 사본</h3><p>기기 '+summary(v.export())+' · '+(a.auto?'정산 시 자동 저장':'자동 저장 꺼짐')+'</p>'+
    btn('cloud','서버와 비교')+(a.auto?btn('off','자동 저장 중지')+btn('sync','동기화 재시도'):'');
  if (s.remote) {
    html+='<p>서버 #'+esc(s.remote.revision)+' · '+summary(s.remote.save)+'</p>'+btn('save','기기 사본 올리기 및 자동 저장 동의');
    if (s.remote.save) html+=btn('load','기기 백업 후 서버 사본 복구');
    if (s.remote.previous) html+='<p>직전 정상본 · '+summary(s.remote.previous)+'</p>'+btn('previous','직전 사본 복구');
  }
  html+='<h3>친구와 기록 공개</h3><input name="peer" placeholder="친구 아이디" maxlength="20">'+btn('request','추가 요청')+btn('me','갱신');
  for(const name of a.requests) html+='<p>'+esc(name)+btn('accept','수락',name)+btn('remove','거절',name)+'</p>';
  for(const name of a.friends) html+='<p>'+esc(name)+btn('remove','친구 삭제',name)+'</p>';
  for(const [key,label] of [['private','나만'],['friends','친구'],['public','전체']]) html+=btn('scope',(a.scope===key?'✓ ':'')+label,key);
  const q=s.filter||{level:0,season:a.season,risk:100};
  html+='<h3>탐사 순위</h3><p>서버가 이동 경로를 검증합니다. 새 칸 10점 · 목표 200점 · 탈출 1,000점. 특수 이동은 등재가 제한됩니다.</p>'+
    (v.test||v.p.imported?'<p>테스트 및 복원 프로필은 순위 열람만 가능</p>':btn('rank',a.ranked?'경로 전송 중지':'다음 탐사부터 경로 전송 및 순위 등재 동의'))+
    '<p><label>레벨 <input name="level" type="number" min="0" max="3" value="'+q.level+'"></label> <label>규칙 배율 % <input name="risk" type="number" min="50" max="1000" value="'+q.risk+'"></label> '+
    '<input name="season" type="month" value="'+esc(q.season)+'"><label><input type="checkbox" name="original" '+(q.original?'checked':'')+'>강화 금지</label> <label><input type="checkbox" name="friends" '+(q.friends?'checked':'')+'>친구만</label></p>'+
    '<label><input type="checkbox" name="current" '+(q.current?'checked':'')+'>현재 선택한 난이도·위험 조건·탐사 방식으로 검색</label> '+
    '<label>연속 층 <input type="number" name="depth" min="1" value="'+(q.depth||1)+'"></label><p>선택 해제 시 SURVIVOR 단판을 조회합니다. 풀룸의 비호환 조건은 자동 제외됩니다.</p>'+
    btn('score','점수')+btn('time','최단 탈출')+btn('survival','최장 생존');
  if(s.rows) html+='<ol>'+s.rows.map(r=>'<li>'+esc(r.name)+' · '+esc(r.value)+(q.sort==='score'?'점':'초')+'</li>').join('')+'</ol>'+(s.rows.length?'':'해당 조건의 기록 없음');
  return html;
}
export function bindOnline(container,v,refresh) {
  const s=state(v), a=s.auth;
  const input=name=>container.querySelector('[name="'+name+'"]');
  for (const el of container.querySelectorAll('[data-online]')) el.onclick=async()=>{
    if (s.busy) return;
    s.busy=true;
    s.msg='';
    const k=el.dataset.online;
    try {
      if (k==='login'||k==='register') {
        s.auth=await api(s,k,{name:input('user').value.trim(),password:input('secret').value});
      } else if(k==='logout') {
        try { await api(s,k); } finally {s.auth={}; s.remote=s.rows=s.filter=null;}
      } else if(k==='cloud') s.remote=await api(s,k);
      else if(k==='save'||k==='sync') {
        if (k==='sync'||!s.remote.save||confirm('서버 사본을 기기 사본으로 교체할까요? 직전 사본은 한 단계 보관합니다.')) await upload(s,v,k==='sync'?a.base:s.remote.revision);
      } else if(k==='load'||k==='previous') {
        const save=s.remote[k==='load'?'save':'previous'];
        v.preview(save);
        if (confirm('현재 기기 기록을 백업하고 선택한 기록으로 교체할까요?')) {
          await v.import(save); a.auto=false; s.remote=null; s.msg='복구 완료 · 자동 저장 중지';
        }
      } else if(k==='off') a.auto=false;
      else if(k==='rank') a.ranked=!a.ranked;
      else if(['score','time','survival'].includes(k)) {
        s.filter={sort:k,level:+input('level').value,risk:+input('risk').value,season:input('season').value,
          original:input('original').checked,friends:input('friends').checked};
        if(input('current').checked)Object.assign(s.filter,{current:true,difficulty:v.p.risk.difficulty,
          flags:v.p.risk.flags,mode:v.p.expeditionMode,depth:+input('depth').value});
        s.rows=(await api(s,'ranks',s.filter)).rows;
      } else {
        Object.assign(a,await api(s,k,{name:el.dataset.peer||input('peer').value.trim(),scope:el.dataset.peer}));
        s.rows=null;
      }
    } catch(e) {
      s.msg=e.message;
      if(e.status===409) s.remote=null;
      if(!s.auth.token) s.remote=s.rows=s.filter=null;
    } finally { remember(s);s.busy=false;refresh(); }
  };
}
