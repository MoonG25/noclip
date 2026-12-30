// 공간의 울림. 레벨의 audio.space 로 고른다. decay: 잔향 길이(초), tone: 고음의 한계(Hz), early: 첫 반사음이 퍼지는 시간(초)
const ROOMS = {
  lobby: { decay: 1.3, tone: 3200, early: 0.02 },
  classrooms: { decay: 1.8, tone: 4200, early: 0.03 },
  pool: { decay: 4.4, tone: 9000, early: 0.07 },
  // 콘크리트와 쇠: 꽤 길게 울리지만 고음은 금방 먹힌다
  station: { decay: 2.8, tone: 2600, early: 0.05 },
};

const BLOCK = 64; // 이만큼의 표본마다 필터를 다시 계산한다

export function roomImpulse(ctx, space) {
  const { decay, tone, early } = ROOMS[space];
  const { sampleRate } = ctx;
  const length = Math.floor(sampleRate * decay);
  const buffer = ctx.createBuffer(2, length, sampleRate);
  const fall = Math.exp(-6.9 / (decay * sampleRate)); // 표본 하나마다 줄어드는 비율
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let y = 0;
    let level = 1;
    let k = 0;
    for (let i = 0; i < length; i++) {
      // 높은 소리일수록 빨리 사라진다 (공기와 벽이 고음을 먹는다)
      if (i % BLOCK === 0) k = 1 - Math.exp((-2 * Math.PI * tone * (1 - (0.75 * i) / length)) / sampleRate);
      y += k * (Math.random() * 2 - 1 - y);
      data[i] = y * level;
      level *= fall;
    }
    // 초기 반사음: 가까운 벽에서 먼저 튕겨 오는 소리
    for (let r = 0; r < 14; r++) {
      const at = Math.floor((0.003 + Math.random() * early) * sampleRate);
      data[at] += (Math.random() < 0.5 ? -1 : 1) * (0.8 - r * 0.045);
    }
  }
  return buffer;
}
