# NOCLIP 05　축척 1:50

1996년 10월 15일. 교육청 이전 모형의 하늘에 형광등이 비친다. 담장 끝에서 출발하는 통학 버스를 지켜보자.

## 격리본 실행

Node.js 24와 Chrome에서 확인했다. 압축본에 Three.js 0.160.0 실행 파일과 라이선스를 동봉했다. Windows에서는 PLAY-LEVEL-5.cmd를 실행하고 표시된 주소를 직접 열면 된다. 서버는 이 컴퓨터에서만 접속 가능하다. 자동으로 브라우저를 열지 않는다.

직접 실행할 때는 이 파일이 있는 폴더에서 아래 명령을 사용한다.

~~~sh
node docs/horror/serve.mjs 18955 --local-three
~~~

- [05 단독 시연](http://127.0.0.1:18955/?test&level=5&seed=1996)을 열고 **새 녹화**를 선택한다. 테스트 모드에서는 포인터를 잠그지 않는다. 이 주소에서는 새 기록이 로컬 시연용 브라우저 저장소에 남는다.
- [일반 테이프 선반](http://127.0.0.1:18955/)에서는 심야 방송국을 한 번 탈출하면 05가 열린다. 일반 모드에서는 기존 게임의 조작 방식이 유지된다.
- 로컬 주소의 데이터는 배포 서비스의 기록과 분리된다. 새 프로필로 실행하면 이전 로컬 기록도 보이지 않는다.
- 서버를 끄려면 실행한 터미널에서 Ctrl+C를 누른다.

## 조작

WASD 이동, Shift 달리기, C 웅크리기, F 손전등, E 조작, V 경로 안내, Esc 일시정지. 피격 후 R로 같은 시드를 다시 시작한다. 05의 기록은 본편의 이어하기 위치에 영향을 주지 않는다.

## 개발 검증

패치의 기준 커밋은 8e623e9다. 검증에는 three@0.160.0과 playwright-core, Chrome이 필요하다. Node.js에서 다음 명령을 실행한다.

~~~sh
node --test docs/horror/*.test.mjs
node docs/horror/seeds.mjs 100
~~~

PowerShell에서는 다음과 같이 실행하면 된다. scale-browser는 매번 새 헤드리스 프로필을 사용하며 포인터 잠금을 차단하고 시스템 출력을 음소거한다. RUN에는 scale-routes, scale-pilot, scale-legacy, scale-saves, scale-perf 중 하나를 지정한다. PROOF는 증거 파일을 저장할 별도 경로다.

~~~powershell
$env:PROOF = '../scale5-proof'
$env:RUN = 'scale-routes'
node docs/horror/scale-browser.mjs
~~~

**스포일러 주의**　동봉된 검증 보고서와 영상에는 해법이나 주요 장면이 포함된다. 먼저 게임을 즐기려면 탈출 이후에 열어 보자.
