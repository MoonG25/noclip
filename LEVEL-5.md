# NOCLIP 05　옆집

1996년 10월 15일. 새벽 세 시 십사 분. 불이 켜진 건너편 거실에서 누군가 당신과 나란히 달린다.

**열린 현관으로 도망쳐라.** 현관 밖 보도에 닿으면 녹화가 끝난다. 반드시 거쳐야 하는 방이나 필요한 물건은 없다.

## 플레이

압축본은 폴더에 풀고 Node.js가 설치된 PC에서 `node serve.mjs 14965`로 실행한다. 소스 저장소에서는 `node docs/horror/serve.mjs 14965`를 쓴다. [옆집을 열고](http://127.0.0.1:14965/?level=5) Enter를 누른다. 링크로 들어왔을 때 마우스로 시점을 돌리려면 플레이어가 직접 게임 화면을 클릭해야 한다. Esc로 해제한다. 서버 창에서 Ctrl+C로 종료한다.

| 조작 | 동작 |
|---|---|
| WASD, Shift | 이동, 전후방 질주 |
| Q 누르고 있기 | 몸의 진행 방향을 유지하며 뒤돌아보기 |
| C 또는 왼쪽 Ctrl | 창 아래에 웅크리기 |
| F, V | 손전등, 현재 시점 기준 다음 통로 안내 |
| Esc | 일시 정지 |
| R | 사망 또는 탈출 후 같은 집 다시 녹화 |
| Enter | 탈출 장면 건너뛰기, 결과 화면에서 선반으로 복귀 |

## 기록

테이프 선택에서는 심야 방송국 탈출 후 열린다. `?level=5`와 `?level=05`는 진행 순서를 건너뛰어 들어가는 링크다. 브라우저 저장소는 접속 주소별로 분리된다. 로컬 플레이는 서비스 저장 기록을 가져오지 않는다.

기존 `noclip.progress`의 `best[5]`, `clears[5]`, `seen[5]`는 이전 테이프에 남긴다. 새 결과는 같은 객체의 `houseV1`에서 관리한다. 원본 복구와 본편 진행에는 영향이 없다.

## 검증 방법

Node.js 24, Three.js 0.160.0, playwright-core와 로컬 Chrome을 사용했다. 소스 저장소에서 `node --test docs/horror/*.test.mjs`로 단위 검사를 실행한다. 브라우저 검사는 PowerShell에서 다음과 같이 실행한다.

```powershell
$env:PROOF='../proof'
$env:RUN='house-qa'
node docs/horror/scale-browser.mjs
```

공용 헤드리스 실행기의 RUN 값으로 house-controls, house-film, scale-saves, scale-perf, level-links, scale-legacy도 사용할 수 있다. 각 작업은 독립 프로필, 차단된 포인터 잠금, 음소거된 출력으로 실행한다. 완주 경로는 키 입력과 고정된 가상 시점 계획만 사용한다.
