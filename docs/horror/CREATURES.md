# NOCLIP · 네 번의 목격

**전신과 얼굴이 공개되는 개발 기록입니다.** 영상에는 추격과 갑작스러운 효과음이 포함됩니다. [게임으로 돌아가기](../../README.md)

같은 시드 1996에서 높은 화질로 촬영한 실제 게임 화면입니다. 전신 비교는 개발 도구로 같은 지점에서 2.2m 앞에 배치하고 손전등을 켠 상태로 촬영했습니다. 오른쪽은 정면이 보이도록 몸을 플레이어 쪽으로 돌렸습니다. 자세와 테이프 노이즈는 프레임마다 다릅니다. 역류의 근접 사진과 두 추격 영상은 1280×720으로 촬영했습니다. 촬영용으로 출발 위치와 시선을 설정했으며 실제 게임에서 동작과 효과음을 기록했습니다.

## 02 · 역류 (BACKFLOW)

[수조에서 타일로 기어오르는 장면 · MP4](../../screenshots/horror/creatures/backflow-climb.mp4)

| 물살을 거슬러 다가오는 얼굴 | 수조 턱을 넘은 뒤 |
| --- | --- |
| ![수면 위의 역류](../../screenshots/horror/creatures/backflow-water.jpg) | ![목을 뒤집고 기어오는 역류](../../screenshots/horror/creatures/backflow-shore.jpg) |

물에 들어가면 같은 수조에서 얼굴이 떠오릅니다. 초반에는 마른 타일로 올라가면 가라앉습니다. 출발점에서 빛까지 최단 경로를 기준으로 **50%**에 도달하면 물 밖까지 추격하고 **78%**부터 더 빨라집니다. 한 번도 물을 밟지 않았다면 깨어나지 않습니다.

손이 타일을 짚는 소리는 두 번 납니다. 손목을 먼저 고정하고 팔꿈치를 바깥으로 접어 몸을 들어 올립니다. 수면이 등 아래로 낮아지는 동안 목이 돌아갑니다. 얼굴을 따라 움직이는 젖은 머리카락은 아래로 늘어집니다.

## 03 · 허물 (THE MOLT)

[시점 전환부터 변신, 추격까지 · MP4](../../screenshots/horror/creatures/molt-chase.mp4)


[양손으로 얼굴을 뜯는 장면 · 효과음 포함 · MP4](../../screenshots/horror/creatures/smiler-grip.mp4) · [직전 연출과 비교](../../screenshots/horror/creatures/smiler-peel.mp4)

| 뺨을 잡는 순간 | 한쪽만 드러난 얼굴 | 손을 놓기 직전 |
| --- | --- | --- |
| ![양쪽 입꼬리 옆을 손끝으로 집은 허물](../../screenshots/horror/creatures/smiler-hold.jpg) | ![한 손이 먼저 얼굴을 당겨 한쪽 치열이 드러나는 순간](../../screenshots/horror/creatures/smiler-tear.jpg) | ![두 손에 살갗을 쥔 채 플레이어를 보는 두 번째 얼굴](../../screenshots/horror/creatures/smiler-release.jpg) |

**전반**에는 팔을 늘어뜨린 채 플레이어를 지켜봅니다. 가까이 다가갈수록 한쪽 입꼬리가 더 올라가고 눈가는 그대로입니다. 시선과 미소를 분리한 연출은 [〈스마일 2〉 파커 핀 감독 인터뷰](https://bloody-disgusting.com/interviews/3835480/parker-finn-smile-2-interview/)를 참고했습니다. [가상 인물의 원화](SMILER.md)를 입힌 얼굴에는 턱과 입꼬리를 움직이는 관절과 근육의 변화를 구현했습니다.

**두 번째 차단기**를 올리면 허물이 통로를 따라 다가옵니다. 사이가 트이고 2.8m 이내에 들어오면 양쪽이 멈추고 카메라가 얼굴 쪽으로 돌아갑니다. 손이 입꼬리를 집어 양쪽을 차례로 잡아당기는 2.35초 동안 얼굴을 따라갑니다. 멀미 완화 설정에서는 천천히 돌고 확대를 생략합니다.

**추격**은 시야가 풀리면서 시작됩니다. 1.35초 동안 먼저 움직일 수 있습니다. 허물은 직선에서 가속하고, 코너를 돌거나 켜진 등 아래를 지날 때 느려집니다. 마지막 차단기는 한 번만 2.3초간 추격을 멈춥니다.

위 장면은 시드 1996에서 개발 도구로 거리를 고정해 촬영했습니다. 사진은 1.12m, 영상은 1.03m입니다. 진행도를 차단기 하나에서 두 개로 바꿔 실제 변신을 재생했습니다.

[손가락과 손목](../../src/horror/creatures/smilerGrip.js)은 [얼굴](../../src/horror/creatures/smilerHead.js)의 좌우 뺨에서 정점을 하나씩 골라 붙잡습니다. 손끝이 당겨지는 거리에 맞춰 주위가 늘어나고 이마와 눈가는 나중에 떨어집니다. 두 번의 파열음은 각 손이 움직일 때 따로 재생됩니다.

| 전반 | 후반 |
| --- | --- |
| ![전반의 전신](../../screenshots/horror/creatures/smiler-human-full.jpg) | ![후반의 전신](../../screenshots/horror/creatures/smiler-stage2-full.jpg) |
| ![손전등을 껐을 때의 미세한 눈과 입의 반사](../../screenshots/horror/creatures/smiler-dark.jpg) | ![손전등을 껐을 때 어둠에 남는 치열](../../screenshots/horror/creatures/smiler-stage2-dark.jpg) |

[전반 근접](../../screenshots/horror/creatures/smiler-human.jpg) · [전반 5m](../../screenshots/horror/creatures/smiler-hall.jpg) · [초기 모델](../../screenshots/horror/creatures/smiler-before.jpg) · [직전 모델 전신](../../screenshots/horror/creatures/smiler.jpg) · [직전 모델 치열](../../screenshots/horror/creatures/smiler-face.jpg)

## 00 · 하운드

| 이전 | 현재 |
| --- | --- |
| ![두 팔이 똑같이 늘어져 있던 하운드](../../screenshots/horror/creatures/hound-before.jpg) | ![긴 팔 하나로 무게를 받치고 소리의 방향을 찾는 하운드](../../screenshots/horror/creatures/hound.jpg) |

소리가 난 쪽을 향해 몸을 비틀고 바닥에 한 손을 짚습니다. 한쪽 눈은 젖은 머리카락 뒤에 묻히고, 다른 쪽 눈에는 희뿌연 막이 보입니다. 움직이는 턱과 아래쪽 치열은 덮치는 순간 맞물립니다. 청취 자세에서 돌진으로 넘어갈 때의 속도 차이는 [〈디센트〉 제작진 인터뷰](https://www.theguardian.com/culture/2026/sep/14/eye-how-we-made-cave-horror-classic-the-descent-child-crawler)를 참고했습니다.

[근접 화면 · 한쪽 눈과 벌어진 턱](../../screenshots/horror/creatures/hound-face.jpg)

## 01 · 도자기 인형

| 이전 | 현재 |
| --- | --- |
| ![손전등에 얼굴과 옷이 하얗게 날아가던 인형](../../screenshots/horror/creatures/doll-before.jpg) | ![광택을 낮춰 유리눈과 리본이 보이는 인형](../../screenshots/horror/creatures/doll.jpg) |

처음에는 두 손을 내리고 서 있습니다. 빛을 비추고 보는 동안에는 관절이 멈춥니다. 시선을 돌렸다가 다시 보면 네 가지 자세 중 하나로 고개와 손 위치가 바뀝니다. 잡힌 순간에도 작은 입술은 그대로고 유리눈에서 빛만 사라집니다. 움직이는 순간을 숨겨 관객이 변화를 발견하게 하는 방식은 [〈애나벨: 인형의 주인〉 데이비드 F. 샌드버그 감독 인터뷰](https://www.mandatory.com/culture/1311415-spoiler-interview-david-f-sandberg-annabelle-creation-nun?noamp=mobile)를 참고했습니다.

| 유약의 금과 눈동자 | 다시 돌아본 교실 |
| --- | --- |
| ![금이 간 도자기와 빛을 반사하는 유리눈](../../screenshots/horror/creatures/doll-face.jpg) | ![손을 든 채 반대 방향으로 고개를 기울인 인형](../../screenshots/horror/creatures/doll-turn.jpg) |

## 검증

- 구조 통합 이후 풀룸에서 입수 전 대기, 입수와 이탈, 단계 유지, 경계 너머의 벽과 포획, 상륙, 재시작을 검사했습니다. Chrome에서 네 엔티티의 포획 동작 12종을 검사했습니다. 아래 성능 수치는 이전 버전에서 측정한 기록입니다.
- 시드 1996과 1~12의 풀룸에서 최단 경로로 걸으며 물에 들어가거나 추격이 시작되면 달리도록 했습니다. 11회 탈출했고 2회 잡혔습니다. 지도 전체를 아는 자동 조향기의 결과입니다.

모델은 프로젝트의 Three.js 코드로 생성합니다. 영화 영상이나 캐릭터 모델은 사용하지 않았습니다. [조형 코드](../../src/horror/creatures) · [게임 전반 검증 기록](REPORT.md)

- [동작 검사](../../src/horror/creatures/verify.mjs)에서 로비·교실·설비실을 여섯 시드씩 실행했습니다. 이동 48,600프레임과 접지 표본 2,430개를 검사했습니다. 별도 공간에서 포획 9종을 396프레임 검사했습니다. 인형을 비추며 옆으로 움직여도 각 관절의 위치와 각도가 유지되고, 시선을 돌린 뒤 다시 만났을 때 자세가 바뀌는지 확인했습니다. 허물의 미소가 깊어질 때 눈가가 따라 움직이지 않는지도 검사했습니다. 진행률이 정확히 절반일 때, 벽이 가리거나 시야 밖에 있을 때, 변신 후 포획될 때의 동작도 확인했습니다. 양손을 꽉 쥔 구간 25프레임과 뒤에서 잡히는 동작 세 가지에서 검지와 엄지 끝의 중점과 피부를 집은 지점의 오차가 1mm 미만이었습니다.
- [Chrome 회귀 검사](check.mjs)에서 마우스 잠금 성공과 거절, 일시 정지와 재개, 네 레벨의 목표와 출구, 테이프 재생, 각 엔티티의 포획 세 가지, 하운드 추격과 재시작을 확인했습니다. 허물의 얼굴 텍스처가 로드된 상태로 세 가지 포획 장면이 렌더링되는지도 검사했습니다. 두 번째 차단기와 변신 준비 상태의 연결, 변신 도중의 일시 정지와 재개, 이후 추격과 재시작까지 확인했습니다. 레벨 진행과 포획 변형에는 개발 도구를 사용했습니다.

### 근거리 렌더링

Windows, RTX 3060 Ti, 헤드리스 Chrome, 1280×720, 높은 화질에서 손전등을 켜고 같은 구도에 엔티티 한 마리를 2.2m 앞에 세웠습니다. 90프레임을 기다린 뒤 430프레임씩 측정했습니다. 변신 중 측정은 양손을 들어 올리는 구간부터 놓을 때까지의 동작을 포함합니다. 장면 전체의 단일 실행값이며 레벨별 배경과 조명도 결과에 포함됩니다.

| 장면 | 평균 FPS | 프레임 시간 95백분위 | 마지막 프레임 그리기 호출 |
| --- | ---: | ---: | ---: |
| 설비실 · 변신 전 | 240.0 | 5.4ms | 60 |
| 설비실 · 변신 중 | 239.5 | 5.0ms | 66 |
| 설비실 · 변신 후 | 239.9 | 5.0ms | 63 |
| 로비 · 하운드 | 239.9 | 5.0ms | 68 |
| 교실 · 인형 | 240.1 | 4.9ms | 89 |
