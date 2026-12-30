// NOCLIP Growth · A/B/C. All rates are integer hundredths.
export const policy = {
  prices: [100, 250, 500, 1000, 2000],
  xpPerLevel: 500, grant: 100, maxRisk: 500, stockLimit: 9,
  death: 70, objectiveDeath: 85, escape: 100, perfect: 130,
  recordImprovement: .95, streakLimit: 2, minGoal: 3, near: 100,
  grades: ['D','C','B','A','S','S+','SSS'],
  thresholds: [0, .2, .4, .6, .75, .9, 1],
  points: {
    // display name, points, per-attempt cap, duplicate group, priority
    room: ['방', 50, 12, 'area', 1], secret: ['비밀 공간', 500, 2, 'area', 3],
    anomaly: ['이상 현상', 500, 2, 'area', 2], note: ['쪽지', 100, 8],
    encounter: ['조우', 150, 1], objective: ['목표', 200, 3],
    hide: ['은신', 150, 2, 'hunt', 1], evade: ['회피', 200, 2, 'hunt', 2],
    escapeChase: ['추격 생존', 300, 2, 'hunt', 3],
    photo: ['촬영', 250, 3], tape: ['원본', 100, 1], observe: ['관찰', 200, 3],
    exit: ['탈출', 1000], streak: ['연속 생환', 500], record: ['기록 단축', 300],
  },
  // percentage point deltas per rank from the original, or extra slots / hint strength
  growth: {
    noise: ['완충 깔창', '발소리와 탐지 반경', {noise: -3}],
    stamina: ['폐활량', '질주 지속', {stamina: 5}],
    regen: ['인터벌 훈련', '회복 속도 / 탈진 해제 대기', {regen: 4, delay: -3}],
    walk: ['보폭', '걷기 / 질주 속도', {walk: 1, sprint: 1}],
    crouch: ['낮은 자세', '웅크린 속도', {crouch: 4}],
    drain: ['침착', '정신력 손실', {drain: -4}],
    recover: ['안도', '정신력 회복', {recover: 6}],
    breath: ['호흡법', '숨 고르는 시간', {breath: -5}],
    interaction: ['손재주', '장치 작동 시간', {interaction: -5}],
    battery: ['절전 회로', '점등 시간', {battery: 5}],
    range: ['반사경', '거리 / 폭 · 감지 주의', {range: 3, cone: 2}],
    memory: ['공간 기억', '방문 지점 기억', {memory: 1}, 3],
    hearing: ['청각 집중', '소리 위치 분해능', {hearing: 1}, 3],
    slots: ['가방', '추가 휴대 칸', {slots: 1}, 2],
  },
  trade: {
    cell: ['예비 전지', '충전할 때만 한 개 소모', 'cr', 50, 9],
    research: ['행동 분석', '괴물 대응법 한 장 복원', 'rd', 2, 3],
    amber: ['황동 명판', '상점의 CRT 명판을 호박색으로 교체', 'tf', 2, 1],
    tfDeal: ['손상 필름', '암시장 · 200 CR 지불, 손실 필름 제외 1 TF 수령', 'cr', 200, 1],
    rdDeal: ['기밀 교환', '암시장 · 1 TF 소각, 출처 기록 제외 3 RD 수령', 'tf', 1, 1],
  },
};
