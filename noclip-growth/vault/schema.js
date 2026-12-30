// NOCLIP 성장판 전용 · 기존 저장 키는 최초 프로필을 만들 때만 읽는다.
export const VERSION = 2;
export const MAX_BYTES = 12 * 1024 * 1024;
const record = x => x && typeof x === 'object' && !Array.isArray(x);
const uint = (x, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(x) && x >= 0 && x <= max;
function check(ok, message = '백업 데이터가 손상되었습니다.') {
  if (!ok) throw new Error(message);
}
function inspect(value, depth = 0) {
  check(depth < 48);
  if (typeof value === 'number') check(Number.isFinite(value));
  if (typeof value === 'string') check(!/<[\w!/?]|[\u0000]/.test(value));
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      check(!['__proto__', 'constructor', 'prototype'].includes(key) && !/[<>"']/.test(key));
      inspect(child, depth + 1);
    }
  }
}
function validateProgress({ unlocked, best, clears, seen }, archive) {
  check(uint(unlocked, 3) && Array.isArray(archive) && archive.every(i => uint(i, 3)) &&
    new Set(archive).size === archive.length, '테이프 채널 또는 해금 기록 오류');
  for (const map of [best, clears, seen]) {
    check(record(map) && Object.entries(map).every(([k, v]) =>
      /^[0-3]$/.test(k) && (map === seen ? typeof v === 'boolean' : Number.isFinite(v) && v >= 0)));
  }
}
export function validateProfile(p, validate) {
  check(record(p) && record(p.progress) && Array.isArray(p.history));
  validateProgress(p.progress, p.archive);
  check(['cr', 'rd', 'tf', 'xp'].every(k => uint(p[k])), '잔액 또는 경험치 오류');
  const ids = new Set();
  for (const entry of p.history) {
    check(record(entry));
    const id = entry.id ?? entry.attemptId;
    if (id != null) {
      check(!ids.has(id), '중복된 회차 기록');
      ids.add(id);
    }
  }
  const a = p.active;
  if (a !== null) {
    check(record(a) && [a.id, a.runId].every(id => typeof id === 'string' && id.length) &&
      !ids.has(a.id) && uint(a.level, 3) && Number.isFinite(a.seed) && Number.isFinite(a.seconds) &&
      a.seconds >= 0 && Array.isArray(a.events) && uint(a.have, 3) && uint(a.risk, 10000), '중단 회차 오류');
    const tokens = new Set();
    for (const event of a.events) {
      check(record(event) && typeof event.token === 'string' && !tokens.has(event.token) &&
        uint(event.points) && uint(event.at), '중복되거나 손상된 조사 사건');
      tokens.add(event.token);
    }
  }
  validate(p);
  return p;
}
export function legacy(defaults) {
  const p = defaults();
  try {
    const progress = JSON.parse(localStorage.getItem('noclip.progress')) ?? p.progress;
    const archive = JSON.parse(localStorage.getItem('noclip.recovery')) ?? [];
    validateProgress(progress, archive);
    const { unlocked, best, clears, seen } = progress;
    p.progress = { unlocked, best, clears, seen };
    p.archive = archive;
  } catch {
    p.migrationNotice = '구형 테이프를 읽지 못했습니다. 원래 기록은 보존됩니다.';
  }
  return p;
}

// 전송 중 손상 감지용. 공개 순위 자격은 서버에서 별도로 검증한다.
function checksum(profile) {
  const text = JSON.stringify(profile);
  let n = 2166136261;
  for (let i = 0; i < text.length; i++) n = Math.imul(n ^ text.charCodeAt(i), 16777619);
  return (n >>> 0).toString(16).padStart(8, '0');
}
export function pack(p) {
  inspect(p);
  return { version: VERSION, profile: structuredClone(p), check: checksum(p) };
}
export function unpack(data, defaults, validate) {
  check(record(data) && Number.isSafeInteger(data.version) && record(data.profile));
  check(data.version <= VERSION, '더 최신 버전의 기록입니다. 이 버전에서는 열 수 없습니다.');
  check(data.version === 1 || data.check === checksum(data.profile), '백업 검증값이 다릅니다.');
  inspect(data.profile);
  let p = structuredClone(data.profile);
  if (data.version === 1) {
    check(uint(p.cr) && uint(p.xp) && record(p.progress));
    p = { ...defaults(), ...p, archive: p.archive ?? p.channels ?? [] };
    delete p.channels;
  }
  return validateProfile(p, validate);
}
