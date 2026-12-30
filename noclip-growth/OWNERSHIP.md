# NOCLIP Growth 작업 범위

성장판 개발은 `cd178a3`에서 `noclip-growth/`에 격리해 진행했다. [시작 지문](baseline.txt)과 [격리 단계 종료 당시의 보호 경로](qa/protected-final.txt)는 이전 시점의 기록이다.

원본 통합 직전에는 `main`의 `1842596`에 기존 하운드·인형 개선과 관련 자료 21개가 모두 들어 있었다. 성장판 폴더 외의 작업 트리와 스테이징 영역에 변경이 없는지 확인한 후 [통합 대상](integration.mjs)과 최상위 README에 변경을 적용했다.

게임은 루트 파일을 직접 사용한다. `integration.patch`와 `readme.patch`는 원본에 이미 반영된 변경의 검토용 사본이다. `spec.md`는 첨부 지시서의 로컬 사본, `.private`는 계정 전용 저장소, `.stage`는 로컬 내보내기 전용이다. 이 경로들은 공유하거나 배포하지 않는다.
