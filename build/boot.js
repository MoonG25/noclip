// 빌드할 때 HTML에 직접 넣는다. 게임 모듈이나 스타일이 없어도 동작한다.
async function launch({ version, js, css }) {
  const overlay = document.getElementById('loading');
  const reloadKey = 'noclip.boot.reload';
  const timeoutMs = 20000;
  const messages = {
    'BOOT-001': '게임 파일을 불러오지 못했습니다. 연결 상태를 확인한 뒤 다시 시도해 주세요.',
    'BOOT-002': '인터넷 연결이 끊겼습니다. 다시 연결한 뒤 시도해 주세요.',
    'BOOT-003': '게임이 업데이트되었습니다. 최신 버전을 다시 불러와 주세요.',
    'BOOT-004': 'WebGL을 시작할 수 없습니다. 브라우저의 그래픽 가속 설정을 확인해 주세요.',
    'BOOT-005': '게임을 시작하는 중 오류가 발생했습니다. 계속되면 아래 코드를 알려 주세요.',
    'BOOT-006': '게임 파일을 불러오는 데 시간이 오래 걸립니다. 잠시 후 다시 시도해 주세요.',
  };

  function fail(code, file, error) {
    console.error('[NOCLIP]', { code, file, version, browser: navigator.userAgent }, error);
    overlay.setAttribute('role', 'alert');
    overlay.replaceChildren();
    function append(tag, text) {
      const el = document.createElement(tag);
      el.textContent = text;
      overlay.append(el);
      return el;
    }
    append('div', '테이프를 재생할 수 없습니다');
    append('small', messages[code]);
    append('code', [code, version, file].join(' · '));
    append('button', '다시 시도').onclick = () => location.reload();
  }

  async function checkVersion() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      const response = await fetch('/version.json', { cache: 'no-store', signal: controller.signal });
      if (response.ok) {
        const latest = (await response.json()).version;
        return typeof latest === 'string' && latest && latest !== version;
      }
    } catch {
      // 버전 확인 서버도 응답하지 않으면 현재 화면에서 수동 재시도를 제공한다.
    } finally {
      clearTimeout(timer);
    }
    return false;
  }

  function canReload() {
    try {
      if (sessionStorage.getItem(reloadKey)) return false;
      sessionStorage.setItem(reloadKey, '1');
      return true;
    } catch {
      return false; // 반복 방지를 보장할 수 없는 환경
    }
  }

  let module, styled = false;
  async function download(suffix) {
    let timer, link;
    // import()는 취소할 수 없다. 끝난 시도의 응답은 다음 시도의 상태를 바꾸지 않는다.
    let active = true;
    const pending = [];
    if (!module) {
      pending.push(import(js + suffix).then(
        (result) => { if (active) module = result; },
        (error) => { throw { file: js, error }; },
      ));
    }
    if (!styled) {
      link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = css + suffix;
      pending.push(new Promise((resolve, reject) => {
        link.onload = () => { styled = true; resolve(); };
        link.onerror = (error) => reject({ file: css, error });
        document.head.append(link);
      }));
    }
    try {
      await Promise.race([
        Promise.all(pending),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject({ file: module ? css : js, timeout: true }), timeoutMs);
        }),
      ]);
    } finally {
      active = false;
      clearTimeout(timer);
      if (link && !styled) {
        link.onload = link.onerror = null;
        link.remove();
      }
    }
  }

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await download(attempt ? '?retry=' + Date.now() : '');
      break;
    } catch (failure) {
      if (!navigator.onLine) return fail('BOOT-002', failure.file, failure.error);
      if (!attempt) {
        overlay.textContent = '테이프를 다시 불러오고 있습니다…';
        await new Promise((resolve) => setTimeout(resolve, 600));
        continue;
      }
      if (await checkVersion()) {
        if (canReload()) return location.reload();
        return fail('BOOT-003', failure.file, failure.error);
      }
      const code = !navigator.onLine ? 'BOOT-002' : failure.timeout ? 'BOOT-006' : 'BOOT-001';
      return fail(code, failure.file, failure.error);
    }
  }

  // WebGL과 게임 초기화는 다운로드 재시도 밖에서 정확히 한 번만 실행한다.
  try {
    module.start();
  } catch (error) {
    const webgl = /creating WebGL context/i.test(error.message);
    return fail(webgl ? 'BOOT-004' : 'BOOT-005', js, error);
  }
  try { sessionStorage.removeItem(reloadKey); } catch { /* 저장소를 사용하지 않는 환경 */ }
}
