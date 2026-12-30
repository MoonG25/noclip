// LEVEL 3 · 전기 설비실: 콘크리트, 줄무늬 철판, 분전반과 변압기
const RUST = '90,50,20';

// 거푸집 자국이 남은 콘크리트: 2m 판 이음매, 폼타이 구멍, 위에서 흘러내린 물때
function formwork(s) {
  const { rng } = s;
  s.stroke('rgba(40,38,34,0.45)', 2, (c) => {
    c.moveTo(0, 256);
    c.lineTo(512, 256);
    c.moveTo(256, 0);
    c.lineTo(256, 512);
  });
  for (const y of [128, 384]) {
    for (const x of [128, 384]) s.radial([[0, 'rgba(15,14,12,0.9)'], [1, 'rgba(15,14,12,0)']], x, y, 1, 9, 10);
  }
  for (let i = 0; i < 16; i++) {
    const x = rng.next() * 512;
    const len = 80 + rng.next() * 300;
    const w = 3 + rng.next() * 10;
    const top = rng.next() < 0.35 ? 'rgba(110,60,25,0.35)' : 'rgba(30,28,24,0.3)'; // 녹물 / 물때
    s.linear([[0, top], [1, 'rgba(30,28,24,0)']], [0, 0, 0, len], x, 0, w, len);
  }
}

export const station = {
  concrete: {
    size: [512, 512],
    fill: '#6b6d69',
    seed: 9702807809148732,
    draw(s) {
      s.stains(10, '60,56,48', 110, 0.16);
      s.stains(5, '110,96,70', 70, 0.08);
      formwork(s);
      s.grain(24);
    },
  },

  concreteDark: {
    size: [512, 512],
    fill: '#363736',
    seed: 10183635960812408,
    draw(s) {
      s.stains(10, '20,20,18', 110, 0.16);
      s.stains(5, '110,96,70', 70, 0.08);
      s.grain(18);
    },
  },

  // 줄무늬 철판 바닥: 비스듬한 돌기, 판 이음매와 리벳, 녹
  plate: {
    size: [512, 512],
    fill: '#4d4f4f',
    seed: 10664346892264116,
    draw(s) {
      for (let j = 0; j < 16; j++) {
        for (let i = 0; i < 16; i++) {
          s.at(i * 32 + 16, j * 32 + 16, (i + j) % 2 ? Math.PI / 4 : -Math.PI / 4, () => {
            s.rect('rgba(150,152,150,0.55)', -11, -3, 22, 3);
            s.rect('rgba(15,15,15,0.55)', -11, 0, 22, 3);
          });
        }
      }
      s.rect('rgba(10,10,10,0.7)', 0, 0, 512, 3);
      s.rect('rgba(10,10,10,0.7)', 0, 0, 3, 512);
      for (let k = 8; k < 512; k += 64) {
        s.disc('rgba(170,170,165,0.6)', k, 9, 3);
        s.disc('rgba(170,170,165,0.6)', 9, k, 3);
      }
      s.stains(9, '96,52,22', 70, 0.22);
      s.stains(6, '10,10,10', 90, 0.25);
      s.grain(22);
    },
  },

  // 벽에 붙은 분전반: 회색 철함, 노란 고압 경고판
  elecBox: {
    size: [128, 160],
    fill: '#6d726f',
    seed: 11145057823715824,
    clamp: true,
    draw(s) {
      s.outline('#3a3d3b', 4, 6, 6, 116, 148);
      s.polygon('#e8c21e', [[64, 30], [98, 88], [30, 88]]);
      s.polygon('#111', [[68, 44], [56, 66], [66, 66], [58, 82], [74, 60], [64, 60]]);
      s.text('고압 위험', 64, 116, 'bold 17px sans-serif', '#111', 'center');
      s.rect('#2a2c2b', 100, 70, 10, 26);
      s.stains(4, RUST, 30, 0.3);
      s.grain(20);
    },
  },

  // 변압기 옆면: 냉각 핀, 아래쪽 경고 줄무늬, 명판
  transformer: {
    size: [256, 256],
    fill: '#4f5650',
    seed: 11182722143073792,
    draw(s) {
      for (let x = 0; x < 256; x += 16) {
        s.rect('rgba(0,0,0,0.45)', x, 0, 5, 210);
        s.rect('rgba(200,210,200,0.12)', x + 5, 0, 2, 210);
      }
      for (let x = -40; x < 300; x += 28) s.polygon('#d9b31a', [[x, 256], [x + 14, 256], [x + 44, 212], [x + 30, 212]]);
      s.rect('#1a1a1a', 0, 208, 256, 4);
      s.rect('#c9c4b4', 88, 70, 80, 44);
      // 명판의 글자줄 (면마다 좌우가 뒤집혀 붙으므로 글자 대신 줄로)
      for (const [w, y] of [[54, 80], [40, 92], [60, 104]]) s.rect('rgba(30,30,30,0.7)', 128 - w / 2, y, w, 4);
      s.stains(6, '100,55,20', 50, 0.28);
      s.grain(18);
    },
  },

  // 주 차단기함 문짝
  breakerPanel: {
    size: [128, 160],
    fill: '#8b8f86',
    seed: 11302986417421336,
    clamp: true,
    draw(s) {
      s.outline('#4b4e48', 5, 4, 4, 120, 152);
      s.rect('#d1281c', 14, 14, 100, 20);
      s.text('주 차단기', 64, 29, 'bold 14px sans-serif', '#fff', 'center');
      s.text('ON', 64, 54, 'bold 13px sans-serif', '#222', 'center');
      s.text('OFF', 64, 146, 'bold 13px sans-serif', '#222', 'center');
      s.rect('#2b2d2a', 52, 60, 24, 74);
      s.stains(4, RUST, 30, 0.3);
      s.grain(18);
    },
  },
};
