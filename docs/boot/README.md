# 배포와 시작 오류 검증

배포 전 저장소 루트에서 다음 순서로 검사합니다. Chrome과 Edge가 설치된 환경에서 실행합니다. Firefox는 Playwright용 브라우저를 사용합니다.

```sh
npm ci
npm test
npm run build
node node_modules/playwright-core/cli.js install firefox
npm run test:boot -- chrome
npm run test:boot -- msedge
npm run test:boot -- firefox
```

[GitHub Actions](../../.github/workflows/game.yml)는 PR과 main 푸시에서 위 검사를 실행합니다. [Vercel 설정](../../vercel.json)은 단위 테스트와 빌드 검사를 통과한 `dist/`를 배포합니다. main에 직접 푸시하면 두 작업이 독립적으로 실행됩니다.

## 파일과 캐시

- HTML, JS, CSS, 글꼴과 미디어를 한 번에 배포합니다. Vite는 Three.js와 게임을 JS 하나로 묶습니다. 빌드가 외부 모듈에 의존하거나 진입 파일이 빠지면 빌드를 중단합니다.
- HTML과 고정 주소의 표지 이미지는 다시 확인합니다. 내용에 따라 주소가 달라지는 `/static/` 파일만 1년간 캐시합니다. 버전 확인용 `/version.json`과 구버전 HTML을 위한 `/src/main.js`는 저장하지 않습니다.
- JS 또는 CSS 요청이 실패하거나 20초를 넘으면 600ms 후 새 주소로 한 번 더 시도합니다. 두 번째 시도도 실패하면 최대 4초간 버전을 확인합니다. 다른 버전이 확인되고 탭 저장소를 사용할 수 있을 때만 자동으로 한 번 새로고침합니다. 성공하면 제한을 해제합니다. 저장된 게임 진행도와 환경 설정은 읽거나 변경하지 않습니다.
- 첫 HTML을 받기 전 연결이 끊기면 브라우저의 네트워크 오류 화면이 표시됩니다. 페이지 자체가 로드된 뒤에만 자체 안내와 재시도가 동작합니다.

## 오류 안내

화면에는 코드, 빌드 버전, 해당 파일이 표시됩니다. 브라우저 콘솔에는 브라우저 정보와 원래 오류가 남습니다.

| 코드 | 의미 |
| --- | --- |
| BOOT-001 | JS 또는 CSS를 불러오지 못함 |
| BOOT-002 | 브라우저가 오프라인임 |
| BOOT-003 | 버전 불일치가 계속되거나 자동 새로고침을 제한함 |
| BOOT-004 | WebGL 컨텍스트 생성 실패 |
| BOOT-005 | 게임 초기화 실패 |
| BOOT-006 | 다운로드 시간 초과 |

## 브라우저 검사

테스트는 임시 프로필과 로컬 HTTP 서버를 사용합니다. `vercel.json`의 캐시 정책을 적용하고 실제 요청 수를 확인합니다. 외부 HTTPS 요청을 차단하고 여섯 레벨의 렌더링과 이미지·음성 로딩을 검사합니다. 기존 진행도와 설정은 테스트용 값으로 주입합니다.

특정 검사만 실행하려면 `npm run test:boot -- chrome upgrade conflict manual`처럼 시나리오 이름을 덧붙입니다. 시간 초과와 늦은 응답 검사는 브라우저 테스트 안에서만 20초 타이머를 450ms로 줄입니다.
