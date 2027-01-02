# 05 밀랍의 성 · 발소리가 멀어질 때까지

[이전 녹화](../../screenshots/castle/stealth/before/idle.webm)와 [변경 후 같은 자리](../../screenshots/castle/stealth/after/idle.webm)에서 시드 7의 첫 5초를 비교할 수 있다. 이전에는 1틱에 발견, 43틱에 추격, 294틱에 포획됐다. 이제 제자리에 선 420틱 동안 발견이 없다. 맞은편 창에서 남자가 잠깐 멈추고 고개를 돌린다.

[첫 배포 화면](../../screenshots/castle/stealth/after/patrol-center.jpg)에서 시작 자막이 창문 너머 어깨를 가렸다. [같은 155틱](../../screenshots/castle/stealth/after/patrol-clear.jpg)에서 레벨 5 제목을 위쪽으로 옮겨 첫 고갯짓이 보이게 했다. 메뉴에서 실제로 시작할 때 800×450, 1280×720, 1920×1080 모두 안내 글자의 아래 끝이 화면 높이의 42%보다 위에 있는지 검사한다.

## 같은 창가에서 다른 선택

[몸을 낮춘 채 기다리기](../../screenshots/castle/stealth/after/low.webm)와 [일어서기](../../screenshots/castle/stealth/after/stand.webm)는 153틱까지 같은 입력이다. (15.52, 21.93)에서 일어서면 154틱에 발견과 추격이 함께 찍히고 187틱에 창기둥으로 시야가 끊겨 제동과 수색으로 바뀐다. [웅크리고 옆걸음](../../screenshots/castle/stealth/after/pass.json)으로 z=17.57까지 통과하면 발견되지 않는다. [뒷걸음 질주](../../screenshots/castle/stealth/after/range.json)는 155틱 발견, 183틱 거리 초과로 끝난다.

- 플레이어는 (14, 30)에서 동쪽 창을 향해 시작한다. 옆집 사람은 (30, 26)에서 북쪽으로 출발해 동쪽 창, 주방 계단, 초상화 회랑, 나선탑과 연회장을 돈다. 고개와 어깨의 지연을 분리하고 얼굴 정면을 기준으로 좌우 55°씩 검사한다. 첫 창에 도착한 뒤의 멈춤은 순찰 동작이다. 시작 시각이나 열쇠를 기준으로 플레이어를 찾지 않는다.
- 중정 자체가 12m이고 두 창가의 발 위치가 13.23m 떨어져 있어 최초 획득 거리를 13.8m로 잡았다. 추적 중에는 16m까지 유지한다. 연회장 x=14, z=15~31의 16m는 정속 보행 6.15초, 질주 3.20초 거리다. 주방 계단에서 평면 13.42m, 높이를 포함한 13.99m는 획득 밖이다. 13.70m에서는 보인다.
- 한 물리 틱은 문짝 회전, 이동·몸 충돌, 발 디딤, 돌다리 안전선, 옆집 사람, 인형, 소리 순이다. 눈높이 1.84m에서 머리·가슴·몸통을 향한 광선 중 하나라도 통과해야 한다. 유리는 시각만 허용한다. 목격이 끝나면 그 틱에 경로, 예약 탐색, 예측, 난간 회전과 이전 피격 표본을 버린다. 감속은 진행 방향으로 최대 16틱이다. 벽 뒤에서는 화면 흔들림이 0이고 발소리는 벽과 층을 통과한 만큼 감쇠한다.
- 마지막 목격이 가까우면 그쪽을 확인하고 늦어도 216틱(3.6초)에 순찰로 돌아간다. 우회 거리가 6m를 넘으면 이쪽에서 살핀다. 거리 초과는 적 자신의 위치가 수색 중심이다. 문과 발소리는 발생 지점·시간·세기를 복사한다. 질주 10m, 보행 4.2m, 일반 경첩 11m, 샛문 7.7m 이내에서 차폐 시 56%로 줄이고 실제 보행 거리도 검사한다. 다음 발소리 표본은 30틱 뒤부터 받는다. 소리만으로 공격할 수 없다.
- 세 문은 표시와 충돌에 같은 경첩과 각도를 쓴다. 회전 중에도 손바닥, 시선과 몸을 검사한다. 서재 샛문은 열린 판이 난간까지 닿아 통로가 끊겼다. 서쪽 문설주에 경첩을 달고 반경 0.32m로 통과시켰다.

## 인형 명단

| 층 | 반응할 수 있는 자리와 접근 동작 | 항상 정지 |
|---|---|---|
| 지상 1층 | W01 노집사가 팔걸이를 짚고 식탁 끝을 돈다. W03 객실 하녀는 문을 권하던 손을 올린다. W07 시종은 정문 홀에서 넓은 쪽으로 비켜선다. | W02, W04, W05, W06, W08 |
| 지상 2층 | W09 서재 담당은 린넨 옆으로 손을 뺀다. W10 시녀장은 어깨 쪽으로 턱이 늦게 돌아간 뒤 열린 옆길로 파고든다. | W11, W12 |
| 지하 1층 | W13 저장고지기는 왼발을 끌며 낮게 손을 뻗는다. | 없음 |
| 지하 2층·장서각·다락·성벽·종탑 | 없음 | 없음 |

열세 명의 배치는 고정이다. 비밀문이 열리면 여섯에게만 반응 자격이 생긴다. 문소리 9m, 질주 7m, 보행 4m 이내에서 차폐 시 31%까지 줄여 42틱만 고개를 돌린다. 시각 13m와 구역 안 보행 경로 15m를 모두 통과한 한 명만 다가온다. 겹친 문턱에서는 먼저 따라오던 쪽이 우선이다. 시야나 구역을 잃으면 추적을 끊고 12틱 동안 다음 접촉 누적을 막는다. 계단의 지면 ID를 층으로 쓰지 않는다.

빛이 닿은 머리·가슴의 실제 화면 투영을 확인하고, 관찰하면 관절과 소품까지 그대로 멈춘다. 0.85m 안에서 11틱째 발을 고정하고 21틱째 손과 몸 사이 차폐를 다시 검사한다. [시선을 둔 채 기다리기](../../screenshots/castle/stealth/after/door.webm)와 [Q로 돌아보기](../../screenshots/castle/stealth/after/turn.webm)에서 1322틱까지 W03 접촉은 20이다. 1323틱에 전자는 포획, 후자는 관찰과 동시에 0이 되어 1450틱에도 살아 있다. Q 자체에는 정지 효과가 없다.

## 세 가지 공격을 읽는 법

[공통 수치와 궤적](../../src/house/combat.js)에서 시간은 예고 시작을 0으로 한 60Hz 틱이다. 선택 직후부터 추가 조향은 0이다. 확정 전 시야를 잃으면 취소하고, 관성이 붙은 뒤에는 고정한 궤적만 마친다. 다른 공격은 헛손질 뒤 재사용 시간이 지나야 하고, 직전 공격은 개시 후 240틱 동안 다시 쓰지 않는다.

| 전조 | 시작 거리와 정면 편차 | 확정 / 접촉 | 높이와 이동 | 회복 / 재사용 / 취소 후 대기 | 회피 |
|---|---|---|---|---|---|
| [들이쉬며 양팔 접기](../../screenshots/castle/stealth/after/lunge-cue.jpg) | 0.58~2.29m, 0.32rad | 32 / 48~62 | 1.21m, 52~62틱에 0.213m씩 최대 2.343m | 54 / 68 / 42 | 옆걸음, 기둥 |
| [소매를 당기며 발끝 돌리기](../../screenshots/castle/stealth/after/sweep-cue.jpg) | 0.58~1.21m, 0.73rad | 28 / 39~53 | 1.09m, 이동 없이 관찰한 선회 쪽 한 팔만 부채꼴 | 46 / 62 / 38 | 빈 쪽, 후퇴 |
| [숨을 삼키며 턱과 손목 들기](../../screenshots/castle/stealth/after/high-cue.jpg) | 0.58~1.19m, 0.31rad | 30 / 40~49 | 1.57m, 이동 없이 양손을 수평으로 모음 | 51 / 64 / 42 | 웅크림, 후퇴 |

이전 틱부터의 손과 플레이어의 상대 선분을 자세에 따라 높이가 달라지는 반경 0.32m의 몸과 대조한다. 손 여유 반경은 0.069m다. 어깨에서 손까지, 손 궤적과 몸까지 모두 통과해야 한다. 포획 카메라의 기울기는 성공한 손을 따른다.

[시드 7 구간 재생](../../screenshots/castle/stealth/after/duels.json)은 두 사람의 초기 위치만 동일하게 지정했다. 가만히 있으면 두 손, W로 접근하면 높은 손, W+A로 접근하면 한 팔이 선택됐다. 순서대로 69·64·67틱에 잡혔다. 52·60·56틱에 D·C·D로 피하면 각각 헛손질하지만 한 틱 늦으면 모두 잡혔다.

별도 [고정 거리 시험](castle-combat.test.mjs)은 체력이 없을 때도 검증한다. 전조가 명확해지는 나이 9틱 이후 첫 표시 시점부터 입력까지 계산했다. 20Hz는 11틱, 30·60Hz는 9틱이 기준이다. 다음 표시에서 피하면 실제로 잡히는지도 검사했다.

| 공격 | 마지막 성공 입력 20 / 30 / 60Hz | 남은 시간 20 / 30 / 60Hz |
|---|---|---|
| 두 손 | 33 / 34 / 35 | 367 / 417 / 433ms |
| 한 팔 | 42 / 44 / 44 | 517 / 583 / 583ms |
| 높은 손 | 39 / 40 / 41 | 467 / 517 / 533ms |

표시 간격과 입력을 제한한 시뮬레이션 값이다. 모니터와 입력 장치의 지연은 포함하지 않았다.

## 실제 플레이와 교차 검수

게임의 입력 처리, 실제 조명·충돌·공격·스태미나와 메뉴를 사용했다. 좌표는 이동할 길과 시선의 기준점이다. 적 위치와 사건은 결과 기록에만 썼다. 걷는 동안 순간이동, 무적, 강제 상태 변경은 없다. 영상은 60Hz 물리, 30fps 캔버스와 게임 믹서의 스테레오 출력이다. 장면 비교용 녹화는 중앙 제목만 숨겼다. 메뉴 검사는 삽입 확인과 실제 완주 뒤 복귀를 포함한다.

| 시드 | 입력과 사건 로그 | 안전선 틱 | 옆집 사람 발견 횟수 |
|---|---|---:|---:|
| 7 | [동쪽](../../screenshots/castle/stealth/after/east.json) · [전체 영상](../../screenshots/castle/stealth/after/east.webm) | 1978 | 0 |
| 19 | [저장고](../../screenshots/castle/stealth/after/cellar.json) | 2145 | 0 |
| 42 | [침실](../../screenshots/castle/stealth/after/bedrooms.json) · [전체 영상](../../screenshots/castle/stealth/after/bedrooms.webm) | 2321 | 4 |
| 41 | [서재](../../screenshots/castle/stealth/after/west.json) | 2788 | 3 |
| 24 | [납골당](../../screenshots/castle/stealth/after/crypt.json) | 2945 | 0 |
| 9 | [수로에서 종탑](../../screenshots/castle/stealth/after/ascent.json) | 6697 | 8 |
| 7 | [악사석](../../screenshots/castle/stealth/after/musicians.json) | 2306 | 0 |
| 7 | [하인 통로](../../screenshots/castle/stealth/after/servants.json) | 2912 | 1 |

침실에서 1227틱 발견, 1273틱 상실·제동·수색, 1350틱 재발견, 1505틱 높은 손 확정, 1525틱 헛손질, 1968틱 한 팔 확정, 1994틱 헛손질을 지나 탈출했다. [같은 문에서 머뭇거리면](../../screenshots/castle/stealth/after/caught.webm) 1621틱에 두 손 확정 후 1641틱에 잡힌다. 두 종류의 사망 후 R로 같은 시드, 0틱, 인형 비활성 상태를 확인했다.

- 은신 담당이 공격 확정 전후로 회전문을 닫아 취소와 헛손질을 재생했다. 같은 마지막 목격 뒤 서로 다른 은신처에서 300틱 동안 상태·경로·공격이 일치했다. W03도 닫힌 문 뒤의 두 분기에서 목표가 갱신되지 않았다.
- 전투 담당이 접근 시 피격되는 여섯 명을 각각 마지막 순간에 관찰해 구제했다. 정지 일곱 명의 관절·소품 행렬 변화와 위협음은 0이다. W10이 재추격 때 이전 측면 판정을 유지해 반려했다. 이탈 때 측면 상태를 지우고 재검했다. 회복 중 밀어내기도 0.69m 안에서 몸을 향하게만 바꿨다.
- 인형 담당이 시작, 창가 두 분기, W03 두 분기, 침실 완주를 독립 재생했다. 입력·사건·프레임·인형 로그가 같았다. 시드 7에서 1.4m 앞 벽판을 닫으면 화면 긴장이 0이고 발소리 이득이 0.24다. 열면 첫 틱에 발견하며 이득이 1이다. W01의 기립 완료 때 손이 튀던 문제는 팔걸이에서 손을 뗀 뒤 팔을 펴도록 고쳤다.
- 기존 즉시 추격·전원 각성·다른 층까지 밀려오는 인형을 성공 조건으로 삼던 시험은 이제 시각 획득과 첫 틱 해제, 고정 ID, 실제 관절 정지, 계단 양방향 순찰과 인형의 경계 이탈 금지를 확인한다. [128개 시드 접근성](castle-map.test.mjs), [15개 계단](entities-stairs.test.mjs), [전시 인형 전수](entities-cluster.test.mjs), [전투](castle-combat.test.mjs)와 [구역 중첩](castle-wax.test.mjs)을 함께 실행한다.

## 테이프 표지

[정면](../../screenshots/castle/stealth/covers/cover-bridge-dim.jpg), [사선](../../screenshots/castle/stealth/covers/cover-flank-dim.jpg), [원경](../../screenshots/castle/stealth/covers/cover-mist-dim.jpg) 중 정면을 골랐다. 사선은 다리가 우하단에 몰리고 원경은 안개에 탑이 묻혔다. 촬영용 장면에서만 인물과 손을 숨기고 실제 성을 1440×1920으로 렌더링했다. 새벽광을 탑 뒤로 올리고 반사를 돌다리에 투영했다. 800×450에서는 REC가 탑에 겹치고 기단이 잘려 해금된 카드만 정사각형으로 조정했다. 잠금 카드와 다른 테이프는 그대로다.

| 크기 | 목록 이전 / 이후 | 선택 카드 | 비선택 | 잠금 | 복귀 |
|---|---|---|---|---|---|
| 1280 | [이전](../../screenshots/castle/stealth/before/1280-selected.jpg) · [이후](../../screenshots/castle/stealth/after/1280-selected.jpg) | [선택](../../screenshots/castle/stealth/after/1280-selected-card.png) | [열림](../../screenshots/castle/stealth/after/1280-open-card.png) | [NO SIGNAL](../../screenshots/castle/stealth/after/1280-locked.jpg) | [완주 뒤](../../screenshots/castle/stealth/after/1280-return.jpg) |
| 1920 | [이전](../../screenshots/castle/stealth/before/1920-selected.jpg) · [이후](../../screenshots/castle/stealth/after/1920-selected.jpg) | [선택](../../screenshots/castle/stealth/after/1920-selected-card.png) | [열림](../../screenshots/castle/stealth/after/1920-open-card.png) | [NO SIGNAL](../../screenshots/castle/stealth/after/1920-locked.jpg) | [완주 뒤](../../screenshots/castle/stealth/after/1920-return.jpg) |
| 800 | [이전](../../screenshots/castle/stealth/before/800-selected.jpg) · [이후](../../screenshots/castle/stealth/after/800-selected.jpg) | [선택](../../screenshots/castle/stealth/after/800-selected-card.png) | [열림](../../screenshots/castle/stealth/after/800-open-card.png) | [NO SIGNAL](../../screenshots/castle/stealth/after/800-locked.jpg) | [완주 뒤](../../screenshots/castle/stealth/after/800-return.jpg) |

가장 작은 비선택 카드에 후보를 한 장씩 넣어 같은 REC와 필터 아래에서 비교했다.

| 돌다리 | 사선 | 안개 |
|---|---|---|
| ![돌다리](../../screenshots/castle/stealth/after/small-bridge.png) | ![사선](../../screenshots/castle/stealth/after/small-flank.png) | ![안개](../../screenshots/castle/stealth/after/small-mist.png) |

## 성능과 남은 비용

RTX 3060 Ti, ANGLE D3D11, Chrome Headless Shell, 1280×720, 시야각 72°, 밝기·화질 1, VHS 0.62. [기존](../../screenshots/castle/stealth/before/perf.json)과 [최종](../../screenshots/castle/stealth/after/perf.json) 각각 새 페이지 3회, 구간당 100프레임(접근전 84), 총 2052프레임씩이다. 구간별로 세 번을 합친 뒤 순위 올림으로 백분위를 구했다. 첫 장면 생성과 준비 렌더 6회를 제외하고 매 프레임 1틱과 렌더, 픽셀 1개를 읽어 GPU 완료를 기다리는 시간까지 쟀다. 대기 시간은 제외했다. 부하 측정은 첫 위치를 정하고, 창가는 32틱마다 맞은편으로 적을 재배치하며 자세를 번갈아 바꾸는 시험이다. 완주 영상과 구분한다.

각 칸은 **기존 → 최종**이다. 시간 단위는 ms, 초과는 1000/60ms 기준 횟수다. AI는 두 갱신 함수의 합, 광선·경로·드로우는 각각 map.ray, nav.path와 렌더 통계의 프레임당 평균이다.

| 구간 | 중앙 | P95 | 최대 | 초과 | AI | 광선 | 경로 | 드로우 |
|---|---|---|---|---|---|---|---|---|
| 테이프 | 4.8→5.0 | 12.1→14.2 | 32.4→38.4 | 7→9 | 0 | 0 | 0 | 33 |
| 첫 순찰 | 3.9→4.5 | 7.8→8.7 | 19.1→15.8 | 1→0 | .084→.041 | 24.27→22 | .02→0 | 94 |
| 발견·해제 | 5.1→5.7 | 7.1→9.0 | 12.9→14.9 | 0 | .077→.160 | 18.30→18.17 | .03→.10 | 95.62→95.63 |
| 비밀문 | 5.2→4.8 | 8.4→8.1 | 36.5→13.9 | 3→0 | .227→.184 | 24.92→21.43 | .15→.08 | 76.58→76.98 |
| 계단 | 5.5→4.9 | 9.0→7.6 | 14.0→10.5 | 0 | .035→.034 | 26.25→23.55 | 0 | 90.94→104.46 |
| 접근전 | 4.7→3.9 | 6.2→6.0 | 9.1→9.1 | 0 | .025→.041 | 22.66→22.05 | 0 | 91.10→80.91 |
| 포획 | 5.0→5.0 | 8.0→7.7 | 13.2→12.4 | 0 | 0 | 10.41 | 0 | 80.74→82.94 |

- 첫 반전의 병목은 열쇠 처리보다 회랑의 첫 GPU 업로드였다. [최적화 전 계측](../../screenshots/castle/stealth/cold/probe.json)에서 bufferData 348회, 2,439,430바이트였다. 장면 준비 때 별도 카메라로 회랑을 화면 밖에 한 번 그려 [동일 시점](../../screenshots/castle/stealth/warm/probe.json)의 신규 버퍼 업로드가 0이 됐다. 이 진단은 WebGL 호출을 감쌌으므로 위 표와 따로 쟀다.
- 준비 비용이 늘었다. 성 생성부터 첫 렌더 완료까지 1354/1019/1064 → 1618/1092/1082ms, 첫 순찰의 GPU 지오메트리 93→119, 텍스처 48→52다. 정지 일곱 명은 감각과 동작 갱신을 건너뛴다. 실제로 수색 경로를 새로 고르는 장면은 AI 비용이 늘었다. 테이프 선택에서는 세 번 모두 셰이더 프로그램 7개가 추가된 다음 프레임에 최대 지연이 남았다. 이 장비에서 각 구간 P95가 목표 안에 들었지만 상시 60fps를 보장하지 않는다.
- [메모리 원자료](../../screenshots/castle/stealth/after/memory.json)는 W03에게 잡혀 R로 재도전 10회, 동쪽 완주와 테이프 복귀 10회다. 매번 GC 두 번 뒤 WeakRef와 CDP로 확인했다. 재도전 1→10회에 살아 있는 성 1, 지오메트리/텍스처/프로그램 120/37/62, 오디오 노드 26, 별도 버퍼 18,525,713바이트로 유지됐다. 복귀는 성 0, 29/19/30, 노드 14, 버퍼 6,178,994→6,179,010바이트였다. JS 힙은 각각 17.55→19.38MB, 13.76→14.53MB로 증가했다. 이전 성이 남지 않는 것을 확인했으며 장시간 힙 안정성은 추가 측정이 필요하다.

## 재현

저장소 루트, 의존성 설치 후 Windows PowerShell 기준이다. Shell 설치 경로는 설치된 리비전에 맞춘다. 기존 창과 프로필은 쓰지 않는다. 격리 페이지 안에서만 키 입력을 전달하고 감도 × 0.0022로 반올림한 이동량을 player.look에 전달한다. 포인터 잠금 요청은 차단하고 이벤트와 함께 계수한다. 한 번이라도 발생하면 검사가 실패한다. 결과 디렉터리의 guard-stealth-*.json에서 모두 0을 확인했다.

```powershell
npm test
npm run build
$env:HEADLESS_SHELL="$env:LOCALAPPDATA\ms-playwright\chromium_headless_shell-1248\chrome-headless-shell-win64\chrome-headless-shell.exe"
$env:PROOF='.boot-test/recheck'
foreach ($task in @('play','duel','film','perf','memory','shelf','cover','live')) {
    $env:RUN="stealth-$task"
    node docs/horror/stealth-browser.mjs
    if ($LASTEXITCODE) { throw $task }
}
```

- play는 물리 틱별 입력과 사건, duel은 초기 배치를 맞춘 공격 9회, film은 영상·음향, shelf는 3가지 크기의 메뉴와 완주, cover는 표지 원본을 만든다. perf에만 `$env:PROBE='1'`을 추가하면 첫 회전의 전송량을 기록한다.
- 기준 자료를 다시 찍으려면 `git archive --format=zip -o .boot-test/base.zip be791ff src`와 `Expand-Archive -LiteralPath .boot-test/base.zip -DestinationPath .boot-test/pre`로 이전 소스를 분리한다. 새 PowerShell에서 같은 Shell을 지정하고 `$env:SOURCE_ROOT='.boot-test/pre'`, `$env:PROOF='.boot-test/baseline'`으로 play, film, perf, shelf를 실행한다. 경로 지시와 입력 변환기는 전후 동일하다. 실패해도 경로를 강제로 이어가지 않는다.
- live는 기본적으로 dist를 검사한다. 운영 확인 때만 `$env:LIVE='1'`을 설정하고 `$env:RUN='stealth-live'`로 실행한다. 버전과 로드된 번들 경로, JS·CSS·실제 카드 이미지의 SHA-256, 이미지 디코딩 크기를 빌드와 대조하고 메뉴 진입부터 비발각 순찰과 창가의 추격·수색을 재생한다.
