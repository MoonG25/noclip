export const broadcast = {
  code: 'LEVEL 4',
  name: '심야 방송국',
  subtitle: '7초 지연',
  after: 3,
  english: 'THE BROADCAST STATION',
  hint: '비어 있는 의자에 마이크가 남아 있다.',
  tape: {
    label: '04 심야 방송국',
    cover: 'assets/tape-4.jpg',
    desc: '방송이 끝난 뒤에도 화면은 꺼지지 않았다. 시험 신호를 보내라.',
    threat: '큐맨 · THE FLOOR MANAGER',
  },
  entity: { kind: 'cue' },
  wallH: 11,
  exposure: 1.28,
  fog: { color: 0x0c151b, near: 5, far: 34 },
};
