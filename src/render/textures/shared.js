// 여러 레벨이 함께 쓰는 것: 비상구, 환기구, 쪽지, 빛 번짐과 그림자
import { KO_FONT } from './sheet.js';

const white = (a) => `rgba(255,255,255,${a})`;

export const shared = {
  door: {
    size: [256, 512],
    fill: '#6d756a',
    seed: 0xb0556d34,
    clamp: true,
    draw(s) {
      s.outline('#3e443c', 6, 14, 14, 228, 484);
      // 철망을 넣은 작은 창
      s.rect('#151a18', 80, 70, 96, 120);
      s.stroke('#999', 3, (c) => {
        c.moveTo(80, 70);
        c.lineTo(176, 190);
        c.moveTo(176, 70);
        c.lineTo(80, 190);
      });
      s.rect('#b5b9b0', 24, 270, 208, 22); // 패닉바
      s.rect('#3e443c', 24, 430, 208, 50);
      s.stains(4, '90,60,30', 50, 0.25);
      s.grain(20);
    },
  },

  exitSign: {
    size: [256, 96],
    fill: '#0f8f43',
    clamp: true,
    draw: (s) => s.text('비상구 EXIT', 128, 50, `bold 44px ${KO_FONT}`, '#f2fff4', 'center', 'middle'),
  },

  // 천장 환기구 그릴
  vent: {
    size: [128, 128],
    fill: '#c9c4b4',
    seed: 9237335505252864,
    clamp: true,
    draw(s) {
      for (let i = 0; i < 9; i++) s.rect('#2a2722', 14, 14 + i * 11.5, 100, 6);
      s.outline('#8f8a7c', 6, 3, 3, 122, 122);
      s.stains(2, '60,55,40', 30, 0.3);
      s.grain(14);
    },
  },

  paper: {
    size: [128, 160],
    fill: '#e8e2cc',
    seed: 9701915836598288,
    clamp: true,
    draw(s) {
      const { rng } = s;
      for (let y = 13; y < 156; y += 13) s.line('rgba(80,110,160,0.4)', 1, [[8, y], [120, y]]);
      // 읽을 수 없는 손글씨
      for (let i = 1; i < 10; i++) {
        s.stroke('rgba(30,30,40,0.75)', 1.5, (c) => {
          const y = i * 13 - 3;
          let x = 12;
          c.moveTo(x, y);
          while (x < 100 + rng.next() * 15) c.lineTo((x += 4), y + (rng.next() - 0.5) * 4);
        });
      }
      s.stains(2, '120,90,40', 30, 0.3);
    },
  },

  glow: {
    size: [128, 128],
    clamp: true,
    draw: (s) => s.radial([[0, white(1)], [0.25, white(0.45)], [1, white(0)]], 64, 64, 0, 64),
  },

  // 가장자리만 부드럽게 사라지는 원 (스마일러 얼굴 뒤의 어둠)
  shade: {
    size: [128, 128],
    clamp: true,
    linear: true,
    draw: (s) => s.radial([[0, white(1)], [0.62, white(1)], [1, white(0)]], 64, 64, 0, 64),
  },

  // 접촉 그림자용 세로 그라디언트 (아래가 진하고 위로 갈수록 사라진다). alphaMap 으로 쓴다
  ao: {
    size: [4, 128],
    clamp: true,
    linear: true,
    draw(s) {
      const stops = Array.from({ length: 11 }, (_, i) => {
        const v = Math.round(255 * Math.pow(1 - i / 10, 1.8));
        return [i / 10, `rgb(${v},${v},${v})`];
      });
      s.linear(stops, [0, 128, 0, 0]);
    },
  },
};
