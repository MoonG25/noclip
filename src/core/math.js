// 여러 모듈이 함께 쓰는 수학 도우미
export const TAU = Math.PI * 2;

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const clamp01 = (v) => clamp(v, 0, 1);
export const lerp = (a, b, t) => a + (b - a) * t;

// 목표값으로 부드럽게 다가간다. rate 가 클수록 빠르다
export const approach = (current, target, dt, rate) => current + (target - current) * Math.min(1, dt * rate);

// 각도를 -π ~ π 로
export function wrapAngle(a) {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
}

export const angleLerp = (a, b, t) => a + wrapAngle(b - a) * t;

// 시드가 필요 없는 연출용 난수
export const rand = (min, max) => min + Math.random() * (max - min);
export const jitter = (amount) => (Math.random() - 0.5) * amount;
export const randInt = (min, count) => min + Math.floor(Math.random() * count);
export const pickRandom = (list) => list[Math.floor(Math.random() * list.length)];
