# 제4채널 검증 대장

각 행의 검증은 해당 모듈의 회귀 시험 묶음이다. 개별 감각 효과는 구현 검토를 포함한다. 루트 게임에서 통합 검증했다. 300~302는 로컬 서버 기준이며 외부 운영 서비스는 연결하지 않았다.

| ID | 기능 | 단계 | 선행 조건 | 구현 | 검증 | 원본 · 검증 | 남은 의존성 |
|---|---|---|---|---|---|---|---|
| 131 | 이동 시간 대신 발견·판단·목표 달성·생존 행동을 이벤트 원장에 기록하고 점수화한다. | 1 | 신규 녹화와 현장 사건 | economy/index.js · field.js · session.js | economy/economy.test.js · qa/stage1.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 132 | 사망해도 유효한 행동의 일부를 정산한다. 아무 행동 없이 사망하면 파밍 수익은 없다. | 1 | 신규 녹화와 현장 사건 | economy/index.js · field.js · session.js | economy/economy.test.js · qa/stage1.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 133 | 탈출은 완료 점수와 지급률에서 확실한 이득을 준다. | 1 | 신규 녹화와 현장 사건 | economy/index.js · field.js · session.js | economy/economy.test.js · qa/stage1.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 134 | 사망·탈출 결과에 점수 근거, 배율, CR·XP, 구매 가능 항목과 즉시 재시도를 표시한다. | 1 | 신규 녹화와 현장 사건 | economy/index.js · field.js · session.js | economy/economy.test.js · qa/stage1.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 135 | 새 방·숨은 공간·이상 현상의 탐험 점수를 구분한다. | 1 | 신규 녹화와 현장 사건 | economy/index.js · field.js · session.js | economy/economy.test.js · qa/stage1.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 136 | 실제 추격 종료, 은신 성공, 엔티티 회피에 점수를 준다. | 1 | 신규 녹화와 현장 사건 | economy/index.js · field.js · session.js | economy/economy.test.js · qa/stage1.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 137 | 출발할 때 확정한 위험 조건에 따라 배율을 적용한다. | 1 | 신규 녹화와 현장 사건 | economy/index.js · field.js · session.js | economy/economy.test.js · qa/stage1.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 138 | 연속 탈출 보너스에 상한을 둔다. 쉬거나 접속하지 않아도 연속 기록은 유지한다. | 1 | 신규 녹화와 현장 사건 | economy/index.js · field.js · session.js | economy/economy.test.js · qa/stage1.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 139 | 은신·탐험·속도·촬영 등 플레이 스타일과 판단 근거를 보여준다. | 1 | 신규 녹화와 현장 사건 | economy/index.js · field.js · session.js | economy/economy.test.js · qa/stage1.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 140 | D/C/B/A/S/S+/SSS 등급을 레벨·시드별 달성 가능한 목표에 맞춰 산정한다. | 1 | 신규 녹화와 현장 사건 | economy/index.js · field.js · session.js | economy/economy.test.js · qa/stage1.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 141 | 개인 최고 기록의 유의미한 갱신을 보상한다. | 1 | 신규 녹화와 현장 사건 | economy/index.js · field.js · session.js | economy/economy.test.js · qa/stage1.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 142 | 근접 위험에서 실제 탈출했을 때 한 추격당 한 번의 간발 생존 보너스를 준다. | 1 | 신규 녹화와 현장 사건 | economy/index.js · field.js · session.js | economy/economy.test.js · qa/stage1.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 143 | 프로필 최초 발견과 회차 최초 발견을 구분한다. | 1 | 신규 녹화와 현장 사건 | economy/index.js · field.js · session.js | economy/economy.test.js · qa/stage1.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 144 | 제자리 대기, 동일 방 왕복, 추격 반복 유도, 재촬영, 고의 사망, 새로고침 파밍을 제한한다. | 1 | 신규 녹화와 현장 사건 | economy/index.js · field.js · session.js | economy/economy.test.js · qa/stage1.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 145 | 촬영 기록의 가치는 거리·가시성·화면 내 비중·행동 희귀도·중복 여부로 평가한다. 실제 웹캠·마이크 입력은 필요 없다. | 1 | 신규 녹화와 현장 사건 | economy/index.js · field.js · session.js | economy/economy.test.js · qa/stage1.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 146 | CR은 일반 성장·장비·소모품의 기본 재화다. | 1 | 정산 지갑 | economy/config.js · economy/views.js · economy/index.js | economy/economy.test.js · qa/stage1.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 147 | TF 테이프 파편은 희귀 사건·비밀·고난도에서 얻고 특수 능력·테이프·외형에 쓴다. | 1 | 정산 지갑 | economy/config.js · economy/views.js · economy/index.js | economy/economy.test.js · qa/stage1.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 148 | RD 연구 데이터는 관찰·촬영·생존으로 얻고 연구와 도감 정보에 쓴다. | 1 | 정산 지갑 | economy/config.js · economy/views.js · economy/index.js | economy/economy.test.js · qa/stage1.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 149 | 지급 전후 잔액과 변화를 짧은 시청각 연출로 보여준다. 건너뛰어도 결과는 동일하다. | 1 | 정산 지갑 | economy/config.js · economy/views.js · economy/index.js | economy/economy.test.js · qa/stage1.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 150 | 가격표·보상·배율·제한을 한 설정에서 조정하고 플레이 유형별 경제를 측정한다. | 1 | 정산 지갑 | economy/config.js · economy/views.js · economy/index.js | economy/economy.test.js · qa/stage1.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 151 | 영구 성장 상점에서 현재 효과, 다음 효과, 비용, 잔액과 상한을 보여준다. | 1 | 정산 지갑 | economy/config.js · economy/views.js · economy/index.js | economy/economy.test.js · qa/stage1.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 152 | 소모품 구매·장착·사용 시점과 차감 규칙을 통일한다. | 1 | 정산 지갑 | economy/config.js · economy/views.js · economy/index.js | economy/economy.test.js · qa/stage1.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 153 | 암시장은 조건·가격·부작용이 공개된 순환 상품을 제공한다. | 1 | 정산 지갑 | economy/config.js · economy/views.js · economy/index.js | economy/economy.test.js · qa/stage1.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 154 | 최고 성장 후에도 외형, 기록 복원, 선택형 도전 등 재화 사용처를 제공한다. | 1 | 정산 지갑 | economy/config.js · economy/views.js · economy/index.js | economy/economy.test.js · qa/stage1.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 155 | 재화·구매 이력·성장·해금·업적을 프로필 단위로 보존한다. | 1 | 정산 지갑 | economy/config.js · economy/views.js · economy/index.js | economy/economy.test.js · qa/stage1.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 156 | 경험치·레벨·다음 해금 조건을 표시하고 레벨 상승 시 특전을 부여한다. | 1 | 강화 구입 후 출발 | economy/config.js · ../src/player/player.js · ../src/game/simulation.js · field.js | economy/economy.test.js · qa/stage1.mjs · qa/evidence.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 157 | 최대 스태미나를 확장한다. | 1 | 강화 구입 후 출발 | economy/config.js · ../src/player/player.js · ../src/game/simulation.js · field.js | economy/economy.test.js · qa/stage1.mjs · qa/evidence.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 158 | 스태미나 회복 대기와 회복 속도를 조절한다. | 1 | 강화 구입 후 출발 | economy/config.js · ../src/player/player.js · ../src/game/simulation.js · field.js | economy/economy.test.js · qa/stage1.mjs · qa/evidence.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 159 | 걷기와 달리기 속도를 소폭 개선한다. | 1 | 강화 구입 후 출발 | economy/config.js · ../src/player/player.js · ../src/game/simulation.js · field.js | economy/economy.test.js · qa/stage1.mjs · qa/evidence.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 160 | 발소리와 실제 AI 청각 감지에 일관되게 적용되는 은신 강화를 만든다. | 1 | 강화 구입 후 출발 | economy/config.js · ../src/player/player.js · ../src/game/simulation.js · field.js | economy/economy.test.js · qa/stage1.mjs · qa/evidence.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 161 | 웅크린 이동 속도를 강화한다. | 1 | 강화 구입 후 출발 | economy/config.js · ../src/player/player.js · ../src/game/simulation.js · field.js | economy/economy.test.js · qa/stage1.mjs · qa/evidence.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 162 | 정신력 손실을 완화한다. | 1 | 강화 구입 후 출발 | economy/config.js · ../src/player/player.js · ../src/game/simulation.js · field.js | economy/economy.test.js · qa/stage1.mjs · qa/evidence.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 163 | 위험에서 벗어난 뒤 정신력 회복을 개선한다. | 1 | 강화 구입 후 출발 | economy/config.js · ../src/player/player.js · ../src/game/simulation.js · field.js | economy/economy.test.js · qa/stage1.mjs · qa/evidence.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 164 | 격한 행동 뒤 호흡 회복을 단축한다. | 1 | 강화 구입 후 출발 | economy/config.js · ../src/player/player.js · ../src/game/simulation.js · field.js | economy/economy.test.js · qa/stage1.mjs · qa/evidence.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 165 | 문·차단기·물건 등 실제 시간이 걸리는 상호작용을 개선한다. 원래 즉시 처리되는 행동에는 가짜 지연을 넣지 않는다. | 1 | 강화 구입 후 출발 | economy/config.js · ../src/player/player.js · ../src/game/simulation.js · field.js | economy/economy.test.js · qa/stage1.mjs · qa/evidence.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 166 | 손전등 배터리 소모를 줄인다. | 1 | 강화 구입 후 출발 | economy/config.js · ../src/player/player.js · ../src/game/simulation.js · field.js | economy/economy.test.js · qa/stage1.mjs · qa/evidence.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 167 | 손전등 조사 거리와 범위를 개선하고 적의 감지 규칙과 일치시킨다. | 1 | 강화 구입 후 출발 | economy/config.js · ../src/player/player.js · ../src/game/simulation.js · field.js | economy/economy.test.js · qa/stage1.mjs · qa/evidence.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 168 | 방문한 랜드마크를 기억하는 공간 기억력을 제공한다. | 1 | 강화 구입 후 출발 | economy/config.js · ../src/player/player.js · ../src/game/simulation.js · field.js | economy/economy.test.js · qa/stage1.mjs · qa/evidence.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 169 | 핵심 소리의 방향과 거리 구분을 돕는 청각 집중을 제공한다. | 1 | 강화 구입 후 출발 | economy/config.js · ../src/player/player.js · ../src/game/simulation.js · field.js | economy/economy.test.js · qa/stage1.mjs · qa/evidence.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 170 | 장비와 소모품의 휴대 슬롯을 확장한다. | 1 | 강화 구입 후 출발 | economy/config.js · ../src/player/player.js · ../src/game/simulation.js · field.js | economy/economy.test.js · qa/stage1.mjs · qa/evidence.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 296 | 새 전용 저장 공간과 스키마 버전을 둔다. 기존 진행과 아카이브는 읽기 전용으로 가져오고 원본을 덮어쓰지 않는다. | 1 | 브라우저 저장소 | vault/index.js · vault/schema.js · vault/profiles.js | vault/vault.test.js | 원본 통합 완료 · 묶음 통과 | 없음 |
| 297 | 자동 저장, 직전 정상본과 중단 복구, 저장 실패·용량 부족 알림 및 재시도를 지원한다. | 1 | 브라우저 저장소 | vault/index.js · vault/schema.js · vault/profiles.js | vault/vault.test.js | 원본 통합 완료 · 묶음 통과 | 없음 |
| 298 | 버전 표시가 있는 백업 내보내기와 검증·미리보기·백업 후 가져오기를 제공한다. | 1 | 브라우저 저장소 | vault/index.js · vault/schema.js · vault/profiles.js | vault/vault.test.js | 원본 통합 완료 · 묶음 통과 | 없음 |
| 299 | 여러 프로필에서 잔액·진행·인벤토리·테이프·활성 회차가 서로 섞이지 않게 한다. | 1 | 브라우저 저장소 | vault/index.js · vault/schema.js · vault/profiles.js | vault/vault.test.js | 원본 통합 완료 · 묶음 통과 | 없음 |
| 300 | 로그인 기반 클라우드 저장과 오프라인 재동기화, 충돌 비교·복구를 구현한다. | 1 | 로컬 API와 별도 동의 | online/client.js · online/server.mjs · online/verify.mjs | online/online.test.mjs | 원본 통합 완료 · 묶음 통과 | 운영 인증·호스팅 |
| 301 | 전 세계 점수·기록·생존 순위는 레벨·규칙·시즌·강화 허용 여부별로 나눈다. | 1 | 로컬 API와 별도 동의 | online/client.js · online/server.mjs · online/verify.mjs | online/online.test.mjs | 원본 통합 완료 · 묶음 통과 | 운영 인증·호스팅 |
| 302 | 친구 추가·수락·삭제, 친구 공개 범위와 친구 순위를 구현한다. | 1 | 로컬 API와 별도 동의 | online/client.js · online/server.mjs · online/verify.mjs | online/online.test.mjs | 원본 통합 완료 · 묶음 통과 | 운영 인증·호스팅 |
| 303 | 다중 탭, 연타, 새로고침, 복구, 네트워크 재시도에도 정산·구매가 정확히 한 번만 반영되게 한다. | 1 | 거래 ID와 버전 | vault/index.js · vault/schema.js | vault/vault.test.js | 원본 통합 완료 · 묶음 통과 | 없음 |
| 304 | 구버전 변환, 미래 버전 보호, 실패 시 롤백을 테스트한다. | 1 | 거래 ID와 버전 | vault/index.js · vault/schema.js | vault/vault.test.js | 원본 통합 완료 · 묶음 통과 | 없음 |
| 305 | 재화 수입·소비, 다음 구매까지 걸리는 판 수, 실패 누적 시 성장 속도를 분석한다. | 1 | 모의 정산 | economy/simulate.mjs | economy/BALANCE.md · economy/growth.json | 원본 통합 완료 · 묶음 통과 | 없음 |
| 306 | 시드·장비·주요 사건·점수·사망 원인을 확인할 수 있는 회차 타임라인을 제공한다. | 1 | 정산 이력과 프로필 | session.js · ui.js · terminal.js | qa/stage1.mjs · online/online.test.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 307 | 복귀 시 지난 목표, 조작과 다음 선택지를 짧게 안내한다. | 1 | 정산 이력과 프로필 | session.js · ui.js · terminal.js | qa/stage1.mjs · online/online.test.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 308 | 칭호와 개인 기록이 담긴 생존자 신분증을 제공한다. | 1 | 정산 이력과 프로필 | session.js · ui.js · terminal.js | qa/stage1.mjs · online/online.test.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 309 | 시즌 탐사 기록과 특수 계약을 제공하고 기존 성장과 수집 기록을 보존한다. | 1 | 정산 이력과 프로필 | session.js · ui.js · terminal.js | qa/stage1.mjs · online/online.test.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 310 | 신규·숙련·탐색·위험 선호·연속 사망 플레이어의 경제를 고정 시드로 시뮬레이션한다. | 1 | 고정 시드 | economy/simulate.mjs | economy/BALANCE.md · economy/growth.json | 원본 통합 완료 · 묶음 통과 | 없음 |
| 171 | 신체·은신·정신·장비·이상 현상 5개 트리의 비용, 선행 관계와 예상 효과를 시각화한다. | 2 | 선행 능력과 재화 | skills/catalog.js · skills/index.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 172 | 패시브 슬롯은 최대 3개로 제한한다. | 2 | 선행 능력과 재화 | skills/catalog.js · skills/index.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 173 | 액티브 슬롯 1개와 특수 슬롯 1개를 분리하고 키 설정과 재사용 표시를 제공한다. | 2 | 선행 능력과 재화 | skills/catalog.js · skills/index.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 174 | 조합 시너지의 발동 조건과 실제 효과를 보여준다. | 2 | 선행 능력과 재화 | skills/catalog.js · skills/index.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 175 | 초기화 전 반환액과 연쇄 해제를 미리 보여주고 중복 환급을 막는다. | 2 | 선행 능력과 재화 | skills/catalog.js · skills/index.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 176 | 레벨·플레이 성향별 빌드 프리셋을 저장하고 적용 시 유효성을 다시 검사한다. | 2 | 선행 능력과 재화 | skills/catalog.js · skills/index.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 177 | 저전력·탈진·낮은 정신력 등 조건부 능력을 제공한다. | 2 | 선행 능력과 재화 | skills/catalog.js · skills/index.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 178 | 강한 효과와 명시적인 불이익을 함께 가진 선택지를 제공한다. | 2 | 선행 능력과 재화 | skills/catalog.js · skills/index.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 179 | 업적과 특별 행동을 통해 희귀 능력을 해금한다. | 2 | 선행 능력과 재화 | skills/catalog.js · skills/index.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 180 | 금지된 능력의 대가를 사용 전에 표시하며 5단계의 오염 시스템에 연결한다. | 2 | 선행 능력과 재화 | skills/catalog.js · skills/index.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 181 | 아드레날린 — 짧은 순간 질주를 강화한다. | 2 | 장착과 발동 조건 | skills/runtime.js · skills/space.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 182 | 숨죽이기 — 일정 시간 이동 소음을 크게 줄인다. | 2 | 장착과 발동 조건 | skills/runtime.js · skills/space.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 183 | 생존 본능 — 근접 위협을 방향이 모호한 감각 신호로 알려준다. | 2 | 장착과 발동 조건 | skills/runtime.js · skills/space.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 184 | 극한 집중 — 주변의 불필요한 소리를 낮추고 위험 단서에 집중한다. | 2 | 장착과 발동 조건 | skills/runtime.js · skills/space.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 185 | 긴급 충전 — 한정된 예비 전력으로 배터리를 회복한다. | 2 | 장착과 발동 조건 | skills/runtime.js · skills/space.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 186 | 마지막 발악 — 탈진 시 한 번 더 짧게 질주한다. | 2 | 장착과 발동 조건 | skills/runtime.js · skills/space.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 187 | 공간 각인 — 캠코더에 위치를 표시하고 되찾는다. | 2 | 장착과 발동 조건 | skills/runtime.js · skills/space.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 188 | 잔상 감지 — 최근 적이 지나간 경로 일부를 잠깐 본다. | 2 | 장착과 발동 조건 | skills/runtime.js · skills/space.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 189 | 테이프 되감기 — 같은 레벨의 최근 안전 위치로만 복귀한다. 재화·목표·아이템·적 상태는 되돌리지 않는다. | 2 | 장착과 발동 조건 | skills/runtime.js · skills/space.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 190 | 노클립 — 사전에 허용된 얇은 벽을 통과한다. 목적지 충돌·맵 경계·잠긴 구역·필수 목표 우회를 검사한다. | 2 | 장착과 발동 조건 | skills/runtime.js · skills/space.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 191 | 응급 정신 안정 — 정신력을 일부 회복한다. | 2 | 장착과 발동 조건 | skills/runtime.js · skills/space.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 192 | 시간 지연 — 짧은 구간 지각과 위협의 움직임을 늦춘다. 실제 기록 시간과 저장은 정상으로 유지한다. | 2 | 장착과 발동 조건 | skills/runtime.js · skills/space.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 193 | 위험 감지 — 근접 신호와 구분되는 추적 개시 신호를 제공한다. | 2 | 장착과 발동 조건 | skills/runtime.js · skills/space.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 194 | 가짜 발소리 — 선택한 유효 지점에서 실제 AI가 듣는 소음을 낸다. | 2 | 장착과 발동 조건 | skills/runtime.js · skills/space.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 195 | 어둠 적응 — 소등 상태를 유지할수록 어두운 곳의 가시성이 점진적으로 높아진다. | 2 | 장착과 발동 조건 | skills/runtime.js · skills/space.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 196 | 신호 교란 — 특정 엔티티의 감각을 아주 잠깐 방해한다. | 2 | 장착과 발동 조건 | skills/runtime.js · skills/space.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 197 | 탈출자의 직감 — 마지막 목표를 달성하면 출구의 대략적인 방향을 알려준다. | 2 | 장착과 발동 조건 | skills/runtime.js · skills/space.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 198 | 죽음의 기억 — 이전 사망 기록을 현재 시드의 접근 가능한 대응 지점에서 회수한다. 반복 수령을 막는다. | 2 | 장착과 발동 조건 | skills/runtime.js · skills/space.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 199 | 두 번째 기회 — 조건을 만족한 치명타 한 번을 사망 확정 전에 회피한다. 이미 지급한 사망 보상과 공존할 수 없다. | 2 | 장착과 발동 조건 | skills/runtime.js · skills/space.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 200 | 금지된 프레임 — 지정된 숨은 통로와 사물을 잠시 드러낸다. | 2 | 장착과 발동 조건 | skills/runtime.js · skills/space.js | skills/skills.test.js · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 281 | 실제로 돌아다니며 상호작용하는 3D 준비 공간과 동일 기능의 키보드·마우스 빠른 메뉴를 제공한다. | 2 | 타이틀에서 준비실 진입 | lab/ · ui.js | qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 282 | 1996년 비밀 연구실을 꾸민다. LEVEL 0 로비와 혼동되지 않도록 ‘녹화 준비실’로 구분한다. | 2 | 타이틀에서 준비실 진입 | lab/ · ui.js | qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 283 | 현재 능력·다음 수치·가격·최종 체감 효과를 비교하는 성장 화면을 만든다. | 2 | 준비실과 상점 | workshop/ · terminal.js · economy/views.js | qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 284 | 작업대에서 캠코더·손전등의 실제 외형과 성능 변화를 확인한다. | 2 | 준비실과 상점 | workshop/ · terminal.js · economy/views.js | qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 285 | CRT 상점에 잔액·품목·효과·구매 결과를 읽기 쉽게 배치한다. | 2 | 준비실과 상점 | workshop/ · terminal.js · economy/views.js | qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 286 | 계약 게시판에서 위험 조건과 보상을 비교하고 의뢰를 수락한다. | 2 | 계약 게시판 | contracts/index.js · ui.js | qa/stage2.mjs · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 287 | 조사 기록실에 발견한 자료와 엔티티 연구를 정리한다. | 2 | 작업대 | workshop/index.js · lab/room.js | qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 288 | 수집한 테이프가 물리적인 선반에 늘어나며 재생된다. | 2 | 작업대 | workshop/index.js · lab/room.js | qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 289 | 달성한 업적과 희귀 물건을 트로피 진열장에 전시한다. | 2 | 작업대 | workshop/index.js · lab/room.js | qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 290 | 진행도에 따라 새 구역과 작업 장치가 생긴다. | 2 | 3D 준비실 | lab/room.js | qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 291 | 오염에 따른 비위협적 변화만 준비실에 허용한다. 구매·설정·저장 중에는 방해하지 않는다. | 2 | 3D 준비실 | lab/room.js | qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 292 | 캐릭터의 배경·기본 능력·단점·개인 목표를 비교하고 선택한다. | 2 | 준비실과 생존자 선택 | crew/index.js · terminal.js | qa/stage2.mjs · crew/verify.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 293 | CRT 복구 보고서에 테이프 번호·시간·점수·배율·지급액·잔액·발견 기록을 표시한다. | 2 | 출발 또는 정산 | ui.js · terminal.js · ../src/ui/menu.js | qa/stage1.mjs · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 294 | 구매와 강화에 짧은 기계음, 부품 교체, 표시등 반응을 적용한다. | 2 | 출발 또는 정산 | ui.js · terminal.js · ../src/ui/menu.js | qa/stage1.mjs · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 295 | 테이프 삽입과 장비 준비를 출발 시퀀스로 연출하고 즉시 건너뛰기를 제공한다. | 2 | 출발 또는 정산 | ui.js · terminal.js · ../src/ui/menu.js | qa/stage1.mjs · qa/stage2.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 211 | 출발 전 장비와 소모품을 선택한다. 기본 소모품 슬롯은 2개로 시작한다. | 3 | 작업대와 휴대 슬롯 | gear/catalog.js · gear/runtime.js · gear/index.js | gear/gear.test.js · gear/check.mjs · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 212 | 장거리·광역·저전력형 손전등의 범위, 지속 시간과 감지 위험을 차별화한다. | 3 | 작업대와 휴대 슬롯 | gear/catalog.js · gear/runtime.js · gear/index.js | gear/gear.test.js · gear/check.mjs · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 213 | 캠코더 렌즈·신호·촬영·배터리를 개조하고 촬영 평가에 반영한다. | 3 | 작업대와 휴대 슬롯 | gear/catalog.js · gear/runtime.js · gear/index.js | gear/gear.test.js · gear/check.mjs · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 214 | 예비 배터리로 충전한다. 가득 찼을 때 잘못 소비하지 않는다. | 3 | 작업대와 휴대 슬롯 | gear/catalog.js · gear/runtime.js · gear/index.js | gear/gear.test.js · gear/check.mjs · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 215 | 소음 발생기로 청각형 엔티티를 유인한다. | 3 | 작업대와 휴대 슬롯 | gear/catalog.js · gear/runtime.js · gear/index.js | gear/gear.test.js · gear/check.mjs · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 216 | 야광봉으로 경로를 표시하고 제한적인 빛을 제공한다. | 3 | 작업대와 휴대 슬롯 | gear/catalog.js · gear/runtime.js · gear/index.js | gear/gear.test.js · gear/check.mjs · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 217 | 분필로 유효한 벽·바닥에 표시한다. | 3 | 작업대와 휴대 슬롯 | gear/catalog.js · gear/runtime.js · gear/index.js | gear/gear.test.js · gear/check.mjs · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 218 | 폴라로이드 촬영에서 숨은 이상 현상을 확인한다. | 3 | 작업대와 휴대 슬롯 | gear/catalog.js · gear/runtime.js · gear/index.js | gear/gear.test.js · gear/check.mjs · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 219 | 라디오 주파수를 맞춰 단서나 신호를 찾는다. | 3 | 작업대와 휴대 슬롯 | gear/catalog.js · gear/runtime.js · gear/index.js | gear/gear.test.js · gear/check.mjs · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 220 | 비상 조명으로 주변 전원을 잠깐 복구한다. 정상등 판정과 지속 시간을 설명한다. | 3 | 작업대와 휴대 슬롯 | gear/catalog.js · gear/runtime.js · gear/index.js | gear/gear.test.js · gear/check.mjs · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 221 | 운동화로 실제 발소리와 감지 범위를 줄인다. | 3 | 작업대와 휴대 슬롯 | gear/catalog.js · gear/runtime.js · gear/index.js | gear/gear.test.js · gear/check.mjs · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 222 | 헤드폰으로 음향의 방향 구분을 돕는다. 볼륨을 키우는 방식은 피한다. | 3 | 작업대와 휴대 슬롯 | gear/catalog.js · gear/runtime.js · gear/index.js | gear/gear.test.js · gear/check.mjs · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 223 | 고장 난 나침반이 특정 이상 공간에 반응한다. | 3 | 작업대와 휴대 슬롯 | gear/catalog.js · gear/runtime.js · gear/index.js | gear/gear.test.js · gear/check.mjs · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 224 | 손상된 VHS에서 설명된 범위의 무작위 효과와 이상 현상이 발생한다. | 3 | 작업대와 휴대 슬롯 | gear/catalog.js · gear/runtime.js · gear/index.js | gear/gear.test.js · gear/check.mjs · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 225 | 부품 조합, 호환성, 비용과 결과 비교를 갖춘 장비 개조를 제공한다. | 3 | 작업대와 휴대 슬롯 | gear/catalog.js · gear/runtime.js · gear/index.js | gear/gear.test.js · gear/check.mjs · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 226 | 안전한 선택 지점에서 유효한 능력 3개 중 하나를 선택한다. 추격 중에는 화면을 가리지 않는다. | 3 | 연속 탐사 또는 하강 | expedition/rules.js · expedition/index.js | expedition/expedition.test.js · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 227 | 회차 전용 강화는 지정한 runId가 끝날 때 제거한다. | 3 | 연속 탐사 또는 하강 | expedition/rules.js · expedition/index.js | expedition/expedition.test.js · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 228 | 일반·희귀·특수·전설 능력의 출현 규칙과 차이를 설계한다. | 3 | 연속 탐사 또는 하강 | expedition/rules.js · expedition/index.js | expedition/expedition.test.js · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 229 | 특정 조합을 새로운 효과로 진화시키고 조건을 기록한다. | 3 | 연속 탐사 또는 하강 | expedition/rules.js · expedition/index.js | expedition/expedition.test.js · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 230 | 강력한 효과와 명시적인 부작용을 가진 저주 아이템을 구현한다. | 3 | 연속 탐사 또는 하강 | expedition/rules.js · expedition/index.js | expedition/expedition.test.js · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 231 | 환경·장비·공간·자원에 변화가 있는 시작 조건을 제공한다. | 3 | 연속 탐사 또는 하강 | expedition/rules.js · expedition/index.js | expedition/expedition.test.js · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 232 | 회차당 제한된 선택지 새로고침을 제공하고 재접속으로 횟수가 늘지 않게 한다. | 3 | 연속 탐사 또는 하강 | expedition/rules.js · expedition/index.js | expedition/expedition.test.js · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 233 | 배터리·정신력 등을 대가로 이상 현상과 거래한다. | 3 | 연속 탐사 또는 하강 | expedition/rules.js · expedition/index.js | expedition/expedition.test.js · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 234 | 안전한 통과와 고위험 보상 중 하나를 고르는 실제 분기 사건을 만든다. | 3 | 연속 탐사 또는 하강 | expedition/rules.js · expedition/index.js | expedition/expedition.test.js · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 235 | 중간 안전실에서 장비를 정비하고 다음 구간의 빌드를 결정한다. | 3 | 연속 탐사 또는 하강 | expedition/rules.js · expedition/index.js | expedition/expedition.test.js · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 236 | 현재 회차에만 적용되는 임시 장비 개조를 제공한다. | 3 | 연속 탐사 또는 하강 | expedition/rules.js · expedition/index.js | expedition/expedition.test.js · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 237 | 무작위 장단점이 한 쌍으로 붙는 시작 특성을 구현한다. | 3 | 연속 탐사 또는 하강 | expedition/rules.js · expedition/index.js | expedition/expedition.test.js · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 238 | 관찰한 엔티티의 일부 특성을 한시적으로 추출한다. | 3 | 연속 탐사 또는 하강 | expedition/rules.js · expedition/index.js | expedition/expedition.test.js · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 239 | 은신·속도·탐험·촬영 빌드가 실제로 다른 최적 행동을 갖게 한다. | 3 | 연속 탐사 또는 하강 | expedition/rules.js · expedition/index.js | expedition/expedition.test.js · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 240 | 끝없는 하강 모드에서 연속 레벨에 따라 능력과 위험을 누적하고 중간 정산·자발적 귀환을 제공한다. | 3 | 연속 탐사 또는 하강 | expedition/rules.js · expedition/index.js | expedition/expedition.test.js · qa/stage3.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 241 | 일일 미션의 갱신 기준과 남은 시간을 표시한다. | 3 | 의뢰 조건에 맞는 녹화 | contracts/rules.js · contracts/index.js | contracts/contracts.test.js · qa/stage3.mjs · qa/evidence.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 242 | 주간 미션은 여러 회차에 걸쳐 누적하고 갱신 전 획득 보상을 보존한다. | 3 | 의뢰 조건에 맞는 녹화 | contracts/rules.js · contracts/index.js | contracts/contracts.test.js · qa/stage3.mjs · qa/evidence.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 243 | 출발 전 조건·실패 기준·보상을 확인하고 선택하는 계약 시스템을 구현한다. | 3 | 의뢰 조건에 맞는 녹화 | contracts/rules.js · contracts/index.js | contracts/contracts.test.js · qa/stage3.mjs · qa/evidence.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 244 | 생존자 개인의 배경과 능력을 활용한 임무를 제공한다. | 3 | 의뢰 조건에 맞는 녹화 | contracts/rules.js · contracts/index.js | contracts/contracts.test.js · qa/stage3.mjs · qa/evidence.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 245 | 특정 엔티티의 행동을 관찰하고 기록하는 연구 의뢰를 만든다. | 3 | 의뢰 조건에 맞는 녹화 | contracts/rules.js · contracts/index.js | contracts/contracts.test.js · qa/stage3.mjs · qa/evidence.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 246 | 특정 방·물건을 찾는 탐사 의뢰를 만든다. | 3 | 의뢰 조건에 맞는 녹화 | contracts/rules.js · contracts/index.js | contracts/contracts.test.js · qa/stage3.mjs · qa/evidence.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 247 | 근접 촬영 등 위험한 행동을 요구하는 현상금 계약을 제공한다. | 3 | 의뢰 조건에 맞는 녹화 | contracts/rules.js · contracts/index.js | contracts/contracts.test.js · qa/stage3.mjs · qa/evidence.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 248 | 숨겨진 조건을 만족하면 비밀 계약이 드러난다. | 3 | 의뢰 조건에 맞는 녹화 | contracts/rules.js · contracts/index.js | contracts/contracts.test.js · qa/stage3.mjs · qa/evidence.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 249 | 여러 레벨에 걸친 임무의 중간 진행과 실패·복구 규칙을 구현한다. | 3 | 의뢰 조건에 맞는 녹화 | contracts/rules.js · contracts/index.js | contracts/contracts.test.js · qa/stage3.mjs · qa/evidence.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 250 | 마지막 의뢰를 세계관의 진실과 히든 엔딩에 연결한다. | 3 | 의뢰 조건에 맞는 녹화 | contracts/rules.js · contracts/index.js | contracts/contracts.test.js · qa/stage3.mjs · qa/evidence.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 201 | 촬영기사 — 기본 생존자. 캠코더 운용과 배터리 효율이 좋다. | 4 | 생존자별 합류 조건 | crew/roster.js · crew/runtime.js · crew/costume.js | crew/verify.mjs · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 202 | 육상선수 — 질주·회복에 강하고 큰 발소리를 감수한다. | 4 | 생존자별 합류 조건 | crew/roster.js · crew/runtime.js · crew/costume.js | crew/verify.mjs · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 203 | 전기기사 — 차단기와 전기 장비를 빠르고 효율적으로 운용한다. | 4 | 생존자별 합류 조건 | crew/roster.js · crew/runtime.js · crew/costume.js | crew/verify.mjs · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 204 | 경비원 — 위험 징후와 통로 탐색에 능하다. | 4 | 생존자별 합류 조건 | crew/roster.js · crew/runtime.js · crew/costume.js | crew/verify.mjs · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 205 | 음향기사 — 엔티티의 거리·방향·소리 변화를 분석한다. | 4 | 생존자별 합류 조건 | crew/roster.js · crew/runtime.js · crew/costume.js | crew/verify.mjs · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 206 | 구조대원 — 위기 탈출과 탈진 회복에 강하다. | 4 | 생존자별 합류 조건 | crew/roster.js · crew/runtime.js · crew/costume.js | crew/verify.mjs · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 207 | 폐교 생존자 — 교실에 숨겨진 공간과 단서를 읽는다. | 4 | 생존자별 합류 조건 | crew/roster.js · crew/runtime.js · crew/costume.js | crew/verify.mjs · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 208 | 실종된 촬영팀원 — 이전 회차의 흔적과 상호작용한다. | 4 | 생존자별 합류 조건 | crew/roster.js · crew/runtime.js · crew/costume.js | crew/verify.mjs · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 209 | 신원 미상 생존자 — 불안정한 정신력을 대가로 이상 현상을 감지한다. | 4 | 생존자별 합류 조건 | crew/roster.js · crew/runtime.js · crew/costume.js | crew/verify.mjs · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 210 | 돌아온 자 — 백룸의 저주와 능력을 함께 지니고 정화 경로를 갖는다. | 4 | 생존자별 합류 조건 | crew/roster.js · crew/runtime.js · crew/costume.js | crew/verify.mjs · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 251 | EXPLORER ×0.8, SURVIVOR ×1.0, DREAD ×1.5, NIGHTMARE ×2.0, HELL ×3.0, NOCLIP ×4.0을 초기 난이도와 배율로 검증한다. | 4 | 준비실 위험 설정 | risk/rules.js · risk/field.js · risk/echo.js | risk/risk.test.js · qa/routes.mjs · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 252 | 직접 위험 조건을 조합하고 실제 적용될 최종 배율·상한·비호환 조건을 출발 전에 표시한다. | 4 | 준비실 위험 설정 | risk/rules.js · risk/field.js · risk/echo.js | risk/risk.test.js · qa/routes.mjs · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 253 | 하드코어 모드는 자원을 제한하고 실패 비용을 설명한다. 기본 프로필의 영구 성장을 삭제하지 않는다. | 4 | 준비실 위험 설정 | risk/rules.js · risk/field.js · risk/echo.js | risk/risk.test.js · qa/routes.mjs · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 254 | 오염된 테이프에서 공간과 일부 행동 규칙을 바꾸고 생존에 필요한 변화는 미리 암시한다. | 4 | 준비실 위험 설정 | risk/rules.js · risk/field.js · risk/echo.js | risk/risk.test.js · qa/routes.mjs · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 255 | 강화 개체에 새로운 습관, 실루엣이나 소리 단서와 대응 행동을 부여한다. | 4 | 준비실 위험 설정 | risk/rules.js · risk/field.js · risk/echo.js | risk/risk.test.js · qa/routes.mjs · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 256 | 다중 엔티티 모드는 모순되는 회피 규칙으로 피할 수 없는 죽음이 생기지 않도록 조율한다. | 4 | 준비실 위험 설정 | risk/rules.js · risk/field.js · risk/echo.js | risk/risk.test.js · qa/routes.mjs · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 257 | 무한 난이도 상승은 수치 폭증을 제한하고 새로운 제약 조합과 단계 목표를 추가한다. | 4 | 준비실 위험 설정 | risk/rules.js · risk/field.js · risk/echo.js | risk/risk.test.js · qa/routes.mjs · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 258 | 완전한 어둠 모드는 청각과 대체 시각 단서로 클리어 가능해야 한다. | 4 | 준비실 위험 설정 | risk/rules.js · risk/field.js · risk/echo.js | risk/risk.test.js · qa/routes.mjs · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 259 | 탈출구 없는 테이프는 목표를 달성한 뒤 접근 가능한 위치에 출구를 생성한다. | 4 | 준비실 위험 설정 | risk/rules.js · risk/field.js · risk/echo.js | risk/risk.test.js · qa/routes.mjs · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 260 | 프레스티지는 사용자가 게임 안에서 직접 선택한다. 손실·유지·보상 항목을 미리 보여주고 백업과 확인을 제공한다. 테스트에는 가상 프로필을 쓴다. | 4 | 숙련 목표별 XP 또는 탈출 | mastery/index.js · mastery/rules.js · mastery/deep.js | mastery/mastery.test.js · qa/stage4.mjs · qa/routes.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 261 | 캐릭터·능력·레벨별 숙련도와 개별 보상을 제공한다. | 4 | 숙련 목표별 XP 또는 탈출 | mastery/index.js · mastery/rules.js · mastery/deep.js | mastery/mastery.test.js · qa/stage4.mjs · qa/routes.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 262 | 레벨별 SSS 도전, 미달성 조건, 개인 최고 기록을 추적한다. | 4 | 숙련 목표별 XP 또는 탈출 | mastery/index.js · mastery/rules.js · mastery/deep.js | mastery/mastery.test.js · qa/stage4.mjs · qa/routes.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 263 | 숙련자를 위한 최종 심층 구역을 실제 탐색 가능한 공간으로 만든다. | 4 | 숙련 목표별 XP 또는 탈출 | mastery/index.js · mastery/rules.js · mastery/deep.js | mastery/mastery.test.js · qa/stage4.mjs · qa/routes.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 264 | 고난도 전용 테이프·외형·칭호·장비를 제공한다. | 4 | 숙련 목표별 XP 또는 탈출 | mastery/index.js · mastery/rules.js · mastery/deep.js | mastery/mastery.test.js · qa/stage4.mjs · qa/routes.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 265 | 원본 테이프 모드에서 모든 성장·장비 보너스와 오염 효과를 일시 해제하고 원래 상태로 복구한다. | 4 | 원본 모드 | risk/rules.js · session.js | risk/risk.test.js · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 266 | 엔티티 도감에서 확인한 행동과 약점을 연구 단계에 따라 공개한다. | 4 | 발견·조우·정산 | collection/records.js · collection/index.js · risk/field.js | collection/collection.test.js · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 267 | 이상 현상 도감에 직접 목격한 사건을 기록한다. | 4 | 발견·조우·정산 | collection/records.js · collection/index.js · risk/field.js | collection/collection.test.js · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 268 | 공간 도감에 방과 희귀 구조를 기록한다. | 4 | 발견·조우·정산 | collection/records.js · collection/index.js · risk/field.js | collection/collection.test.js · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 269 | VHS 컬렉션에 기존 채널과 신규 테이프를 보존하고 재생한다. | 4 | 발견·조우·정산 | collection/records.js · collection/index.js · risk/field.js | collection/collection.test.js · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 270 | 실종자 기록을 수집하고 시간순으로 연결한다. | 4 | 발견·조우·정산 | collection/records.js · collection/index.js · risk/field.js | collection/collection.test.js · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 271 | 조건과 보상이 다른 업적을 구현하고 지급 이력을 남긴다. | 4 | 발견·조우·정산 | collection/records.js · collection/index.js · risk/field.js | collection/collection.test.js · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 272 | 획득한 칭호를 프로필에 장착한다. | 4 | 발견·조우·정산 | collection/records.js · collection/index.js · risk/field.js | collection/collection.test.js · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 273 | 이동 거리, 생존 시간, 사망 원인, 회피와 탈출 통계를 집계한다. | 4 | 발견·조우·정산 | collection/records.js · collection/index.js · risk/field.js | collection/collection.test.js · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 274 | 사망 연출별 기록을 모은다. 강한 연출의 자동 재생과 필수 시청을 피한다. | 4 | 발견·조우·정산 | collection/records.js · collection/index.js · risk/field.js | collection/collection.test.js · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 275 | 구분별 수집률과 전체 진행률을 계산한다. 기간 만료·접근 불가 항목으로 100%를 막지 않는다. | 4 | 발견·조우·정산 | collection/records.js · collection/index.js · risk/field.js | collection/collection.test.js · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 276 | 희귀 엔티티 변종에 식별 단서와 발견 기록을 부여한다. | 4 | 발견·조우·정산 | collection/records.js · collection/index.js · risk/field.js | collection/collection.test.js · qa/stage4.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 277 | 캠코더·손전등·장갑 외형을 모으고 실제 화면에 반영한다. | 4 | 생존자별 의뢰 | crew/roster.js · crew/costume.js | crew/verify.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 278 | 생존자별 의상·손 모델 스킨을 교체한다. | 4 | 생존자별 의뢰 | crew/roster.js · crew/costume.js | crew/verify.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 279 | 시대별 캠코더 표현을 필터로 해금한다. 기본 1996년 톤과 접근성 설정을 유지한다. | 4 | 생존자별 의뢰 | crew/roster.js · crew/costume.js | crew/verify.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 280 | 100% 수집 시 특별 기록과 보상을 공개한다. 전체 수집 보상 자체를 달성 조건에 넣지 않는다. | 4 | 상시 도감 완성 | collection/records.js | collection/collection.test.js · collection/check.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 311 | 오염도 — 금지된 능력과 특별 거래가 오염을 높인다. 노출 단계와 다음 변화를 미리 알려준다. | 5 | 금지 능력 또는 기억 선택 | pact/rules.js · pact/index.js | pact/pact.test.js · qa/stage5.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 312 | 인간성 — 회복과 희생, 타인의 기록을 지키는 선택에 반응한다. 오염도의 단순 역수로 만들지 않는다. | 5 | 금지 능력 또는 기억 선택 | pact/rules.js · pact/index.js | pact/pact.test.js · qa/stage5.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 313 | 신체 변형 — 손, 관절, 그림자, 호흡이 단계적으로 변한다. 조작과 시야는 유지한다. | 5 | 오염 단계 | mutation/body.js · mutation/index.js | mutation/mutation.test.js · mutation/verify.mjs · qa/stage5.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 314 | 저주받은 성장 — 하나의 강한 효과와 대응 가능한 위험을 짝지어 수락 전에 공개한다. | 5 | 동화 동의 또는 금지 능력 | assimilation/index.js · assimilation/runtime.js | assimilation/assimilation.test.js · qa/stage5.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 315 | 엔티티 동화 — 하운드의 청각, 인형의 관절, 스마일러의 시야를 독립적인 능력으로 구현한다. | 5 | 동화 동의 또는 금지 능력 | assimilation/index.js · assimilation/runtime.js | assimilation/assimilation.test.js · qa/stage5.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 316 | 기억 상실 — 세계관 기록의 표시만 일시 왜곡하고 진짜 수집 데이터·목표·정산 내역은 보존한다. | 5 | 오염과 정화 필름 | pact/index.js · pact/rules.js | pact/pact.test.js · qa/stage5.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 317 | 정화 — 탐험과 계약으로 오염도를 되돌리고 관련 외형·시청각 효과를 복구한다. | 5 | 오염과 정화 필름 | pact/index.js · pact/rules.js | pact/pact.test.js · qa/stage5.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 318 | 오염 전용 공간 — 특정 상태에서만 보이는 우회로·방·기록을 만든다. 필수 탈출 동선을 막지 않는다. | 5 | 오염 50 이상 | mutation/annex.js · mutation/index.js | mutation/verify.mjs · qa/stage5.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 319 | 분기 엔딩 — 오염도·인간성·기록 복구·최종 의뢰·선택이 결말에 반영되게 한다. | 5 | 설비실 탈출 후 선택 | finale/index.js · finale/rules.js · finale/elevator.js | finale/finale.test.js · finale/check.mjs · qa/stage5.mjs · qa/evidence.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
| 320 | 최종 진화 — 생존자로 돌아갈지 백룸의 일부가 될지 선택하게 한다. 결말 이후 다른 경로로 재도전할 수 있게 한다. | 5 | 설비실 탈출 후 선택 | finale/index.js · finale/rules.js · finale/elevator.js | finale/finale.test.js · finale/check.mjs · qa/stage5.mjs · qa/evidence.mjs | 원본 통합 완료 · 묶음 통과 | 없음 |
