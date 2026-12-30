// NOCLIP 성장판 전용 · 독립된 생성/복구 화면
import { MAX_BYTES } from './schema.js';
const escape = text => String(text ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export function profileView(v) {
  const options = Object.entries(v.names).map(([id, n]) =>
    `<option value="${id}" ${id === v.id ? 'selected' : ''}>${escape(n)}</option>`).join('');
  return `<section data-vault>
    <h3>저장 매체　/　LOCAL · v${v.version} · #${v.rev}</h3>
    <p>이 브라우저의 프로필에 자동 저장합니다. 다른 기기에서 복원하려면 백업을 내보내세요.</p>
    <select aria-label="저장 프로필">${options}</select>
    <button data-op="select">불러오기</button>
    <input maxlength="20" type="text" aria-label="새 프로필 이름" placeholder="새 촬영자 이름">
    <button data-op="new">새 프로필</button>
    <h3>백업 테이프</h3>
    <button data-op="export">JSON 내보내기</button>
    <button data-op="open">파일 읽기</button>
    <input hidden type="file" accept=".json,application/json">
    <button data-op="prev">직전 정상본</button>
    <button data-op="undo">가져오기 전 상태</button>
    <button data-op="prestige">프레스티지 전 상태</button>
    ${v.lastRetry ? '<button data-op="retry">저장 재시도</button>' : ''}
    <p role="status">${escape(v.error)}</p>
    <button data-op="restore" hidden>현재 상태를 백업하고 교체</button>
  </section>`;
}

export function bindProfiles(container, v, refresh) {
  const el = container.querySelector('[data-vault]');
  if (!el) return;
  const file = el.querySelector('[type=file]');
  const status = el.querySelector('[role=status]');
  const restore = el.querySelector('[data-op=restore]');
  let next, busy = false;
  function preview(data) {
    restore.hidden = true;
    const p = v.preview(data);
    next = data;
    status.textContent = `미리보기　v${data.version} · ${p.cr} CR · ${p.xp} XP · LEVEL ${p.progress.unlocked} · 채널 ${p.archive.length}/4 · ${p.active ? '중단 기록 있음' : '대기'} · 현재 프로필의 기록을 교체합니다. 복원본은 공개 경쟁에서 제외됩니다.`;
    restore.hidden = false;
  }
  file.onchange = async () => {
    const f = file.files[0];
    if (!f) return;
    restore.hidden = true;
    try {
      if (f.size > MAX_BYTES) throw new Error('백업은 12MB까지 읽을 수 있습니다.');
      preview(JSON.parse(await f.text()));
    } catch (err) { status.textContent = '읽기 실패 · ' + err.message; }
    finally { file.value = ''; }
  };
  el.onclick = async e => {
    const op = e.target.closest('button')?.dataset.op;
    if (!op || busy) return;
    busy = true;
    try {
      switch (op) {
        case 'new': await v.create(el.querySelector('[type=text]').value); break;
        case 'select': await v.reload(el.querySelector('select').value); break;
        case 'retry': await v.retry(); break;
        case 'restore': await v.import(next); break;
        case 'open': return file.click();
        case 'prestige': case 'undo': case 'prev': return preview(await v.backup(op));
        case 'export': {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(new Blob([JSON.stringify(v.export())], { type: 'application/json' }));
          a.download = `noclip-${v.name}-v${v.version}-${v.rev}.json`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
          return;
        }
      }
      await refresh();
    } catch (err) { status.textContent = '처리 실패 · ' + err.message; }
    finally { busy = false; }
  };
}
