// NOCLIP 성장판 전용 · 클라이언트 간 잠금은 IndexedDB readwrite 트랜잭션이 맡는다.
import { VERSION, legacy, validateProfile, pack, unpack } from './schema.js';
export { profileView, bindProfiles } from './profiles.js';

function read(request) {
  return new Promise((ok, fail) => {
    request.onsuccess = () => ok(request.result);
    request.onerror = () => fail(request.error);
  });
}
async function atomic(db, task) {
  const t = db.transaction(['records','ops'], 'readwrite');
  const committed = new Promise((ok, fail) => {
    t.oncomplete = ok;
    t.onabort = () => fail(t.error ?? new Error('저장 취소'));
  });
  const store = t.objectStore('records');
  try {
    const result = await task(k => read(store.get(k)), (k, v) => store.put(v, k), t.objectStore('ops'));
    await committed;
    return result;
  } catch (error) {
    try { t.abort(); } catch {}
    await committed.catch(() => {});
    throw error;
  }
}
const uuid = () => crypto.randomUUID();
const fresh = (name, p) => ({ name, rev: 0, generation: uuid(), ...pack(p) });
const summary = ({ id, name, rev, generation, profile }) => ({ id, name, rev, generation, p: profile });

export async function openVault({ defaults, validate = () => {}, test = false }) {
  const request = indexedDB.open(test ? 'noclip.growth.test' : 'noclip.growth', 1);
  request.onupgradeneeded = () => {
    request.result.createObjectStore('records');
    request.result.createObjectStore('ops');
  };
  const db = await read(request);
  db.onversionchange = () => db.close();
  const check = p => validateProfile(p, validate);
  const take = data => unpack(data, defaults, validate);
  const v = {
    version: VERSION, test, error: '', lastRetry: null,
    export: () => pack(v.p),
    preview: take,
    close: () => db.close(),
    async reload(id = v.id) {
      const result = await atomic(db, async (get, put) => {
        let meta = await get('meta');
        if (!meta) {
          const cur = uuid();
          const seed = fresh('촬영자 01', check(legacy(defaults)));
          meta = { selected: cur, names: { [cur]: seed.name } };
          put('meta', meta);
          put(cur, seed);
        }
        id ??= meta.selected;
        if (!Object.hasOwn(meta.names, id)) throw new Error('등록되지 않은 프로필');
        const row = await get(id);
        if (!row) throw new Error('프로필 없음');
        let p, warning = '';
        try { p = take(row); }
        catch (err) {
          if (row.version > VERSION) throw err;
          p = take(await get('prev:' + id));
          warning = '주 저장본 손상 · 직전 정상본에서 복구했습니다.';
          put('broken:' + id, row);
          row.rev++;
          row.generation = uuid();
        }
        if (warning || row.version !== VERSION) put(id, Object.assign(row, pack(p)));
        if (meta.selected !== id) put('meta', { ...meta, selected: id });
        return { ...summary({ ...row, id }), names: meta.names, error: warning || p.migrationNotice || '', lastRetry: null };
      });
      Object.assign(v, result);
      return v.p;
    },
    async create(name) {
      const id = uuid();
      name = name.trim();
      if (!/^[\p{L}\p{N} ._-]{1,20}$/u.test(name)) throw new Error('이름은 한글·영문·숫자 등 1~20자');
      await atomic(db, async (get, put) => {
        const meta = await get('meta');
        if (Object.values(meta.names).includes(name)) throw new Error('같은 이름이 있습니다.');
        meta.names[id] = name;
        put(id, fresh(name, check(defaults())));
        put('meta', meta);
      });
      return v.reload(id);
    },
    // 가져오기 전 백업은 연속 자동 저장이 시작되어도 따로 보존된다.
    async import(data) {
      const { id, rev } = v;
      await atomic(db, async (get, put) => {
        const row = await get(id);
        if (row.rev !== rev) throw new Error('다른 탭에서 저장했습니다. 새로 읽고 비교하세요.');
        const p = take(data);
        p.imported = true;
        put('undo:' + id, row);
        put('prev:' + id, row);
        put(id, { ...fresh(row.name, p), rev: rev + 1 });
      });
      return v.reload(id);
    },
    async backup(which = 'prev') {
      const data = await atomic(db, get => get(which + ':' + v.id));
      if (!data) throw new Error('이전 백업 없음');
      return pack(take(data));
    },
    async tx(op, mutate) {
      if (typeof op !== 'string' || !op) throw new Error('저장 작업 ID 필요');
      const { id, generation } = v;
      try {
        const { row, value } = await atomic(db, async (get, put, ops) => {
          const row = await get(id);
          if (generation !== row.generation) throw new Error('복원된 프로필입니다. 새로 읽어 주세요.');
          const key = [id, generation, op];
          if (await read(ops.get(key))) return { row };
          const p = take(row);
          const value = mutate(p);
          if (value?.then) throw new Error('저장 함수는 동기식이어야 합니다.');
          check(p);
          const updated = { ...row, rev: row.rev + 1, ...pack(p) };
          if (op.startsWith('prestige:')) put('prestige:' + id, row);
          put('prev:' + id, row);
          put(id, updated);
          ops.add(true, key);
          return { row: updated, value };
        });
        if (id === v.id && row.rev >= v.rev) {
          Object.assign(v, summary({ ...row, id }), { error: '', lastRetry: null });
        }
        return value;
      } catch (err) {
        if (id === v.id) {
          v.error = err.name === 'QuotaExceededError' ? '브라우저 저장 공간 부족 · 여유 공간을 확보하세요.' : err.message;
          v.lastRetry = () => {
            if (id !== v.id || v.generation !== generation) throw new Error('프로필이 변경되었습니다.');
            return v.tx(op, mutate);
          };
        }
        throw err;
      }
    },
    retry: () => v.lastRetry?.(),
  };
  await v.reload();
  return v;
}
