// LEVEL 1 · 교실: 블록 벽, 타일 바닥, 칠판과 사물함, 전부 3-2인 표지판
import { TAU } from '../../core/math.js';
import { KO_FONT } from './sheet.js';

export const classroom = {
  cinder: {
    size: [512, 512],
    fill: '#c9cdb6',
    seed: 0x5063041f,
    draw(s) {
      // 블록 0.4m x 0.2m → 2m 타일에 5 x 10
      const w = 512 / 5;
      const h = 512 / 10;
      for (let j = 0; j < 10; j++) {
        for (let i = -1; i < 6; i++) {
          const v = (s.rng.next() - 0.5) * 14;
          s.rect(`rgb(${201 + v},${205 + v},${182 + v})`, i * w + (j % 2) * (w / 2) + 3, j * h + 3, w - 6, h - 6);
        }
      }
      s.stains(4, '90,90,70', 90, 0.12);
      // 아래쪽 때
      s.linear([[0, 'rgba(60,60,50,0)'], [1, 'rgba(60,60,50,0.15)']], [0, 512 * 0.7, 0, 512]);
      s.grain(16);
    },
  },

  lino: {
    size: [512, 512],
    seed: 0xe45e6181,
    draw(s) {
      const w = 128;
      for (let j = 0; j < 4; j++) {
        for (let i = 0; i < 4; i++) {
          const dark = (i + j) % 2 === 0;
          const v = (s.rng.next() - 0.5) * 12;
          s.rect(dark ? `rgb(${120 + v},${118 + v},${110 + v})` : `rgb(${206 + v},${200 + v},${182 + v})`, i * w, j * w, w, w);
          // VCT 타일 특유의 반점
          s.speckle(220, dark ? 'rgba(200,200,190,0.18)' : 'rgba(90,90,80,0.2)', 2, 2, [i * w, j * w, w, w]);
        }
      }
      for (let k = 0; k <= 512; k += w) {
        s.line('rgba(40,40,35,0.45)', 2, [[k, 0], [k, 512]]);
        s.line('rgba(40,40,35,0.45)', 2, [[0, k], [512, k]]);
      }
      s.stains(5, '50,45,35', 80, 0.18);
      s.grain(18);
    },
  },

  chalkboard: {
    size: [1024, 384],
    fill: '#26382b',
    seed: 0x9158d7ce,
    clamp: true,
    draw(s) {
      const { rng } = s;
      // 지우개 자국
      for (let i = 0; i < 18; i++) {
        const style = `rgba(220,230,220,${0.03 + rng.next() * 0.05})`;
        s.ellipse(style, rng.next() * 1024, rng.next() * 384, 60 + rng.next() * 120, 20 + rng.next() * 30, rng.next());
      }
      const chalk = 'rgba(235,240,230,0.85)';
      s.at(70, 110, -0.03, () => s.text('1996. 10. 15  (화)', 0, 0, `bold 54px ${KO_FONT}`, chalk));
      s.text('3학년 2반', 760, 70, `40px ${KO_FONT}`, chalk);
      s.text('x² + 2x − 15 = 0', 90, 200, `40px ${KO_FONT}`, chalk);
      for (let i = 0; i < 4; i++) {
        const x = 470 + (rng.next() - 0.5) * 20;
        s.text('나가게 해 줘  나가게 해 줘  나가게 해 줘', x, 170 + i * 42, `30px ${KO_FONT}`, 'rgba(235,240,230,0.55)');
      }
      s.text('복도에서는 조용히', 90, 320, `bold 46px ${KO_FONT}`, 'rgba(255,190,190,0.7)');
      s.grain(14);
      s.outline('#6b4a2b', 22, 0, 0, 1024, 384); // 나무 테두리
    },
  },

  locker: {
    size: [128, 512],
    fill: '#4c6272',
    seed: 0x301c32fe,
    draw(s) {
      const { rng } = s;
      s.outline('#2b3944', 4, 4, 4, 120, 504);
      // 통풍구
      for (const top of [30, 420]) for (let i = 0; i < 6; i++) s.rect('#1d262d', 30, top + i * 12, 68, 5);
      // 손잡이, 번호판
      s.rect('#b8bec4', 96, 230, 10, 50);
      s.rect('#d6d0b0', 44, 120, 40, 20);
      s.text(String(100 + Math.floor(rng.next() * 200)), 50, 135, 'bold 14px monospace', '#222');
      // 녹, 긁힘
      s.stains(3, '120,70,30', 40, 0.25);
      for (let i = 0; i < 12; i++) {
        const x = rng.next() * 128;
        const y = rng.next() * 512;
        s.line('rgba(200,210,220,0.25)', 1, [[x, y], [x + (rng.next() - 0.5) * 40, y + (rng.next() - 0.5) * 20]]);
      }
      s.grain(18);
    },
  },

  wood: {
    size: [256, 256],
    fill: '#9b7444',
    seed: 0x6d168e2e,
    draw(s) {
      s.woodGrain(60, '70,45,20', '170,130,80', 0.25);
      s.text('살려줘', 40 + s.rng.next() * 120, 60 + s.rng.next() * 150, '18px sans-serif', 'rgba(30,30,40,0.35)'); // 낙서
      s.grain(16);
    },
  },

  // 복도 게시판: 코르크판에 압정으로 꽂힌 종이들
  corkboard: {
    size: [384, 256],
    fill: '#9c7446',
    seed: 9267420805280776,
    clamp: true,
    draw(s) {
      const { rng } = s;
      s.speckle(2500, (r) => (r.next() > 0.5 ? 'rgba(70,45,20,0.35)' : 'rgba(200,160,110,0.3)'), 2, 2);
      const papers = [
        ['가정통신문', '#ece6d2'],
        ['급식 안내', '#f3e7a8'],
        ['3-2 청소 당번', '#dfe9f0'],
        ['분실물', '#f1d9d9'],
        ['', '#ece6d2'],
      ];
      papers.forEach(([title, color], i) => {
        const x = 22 + (i % 3) * 120 + rng.range(-8, 8);
        const y = 22 + Math.floor(i / 3) * 112 + rng.range(-6, 6);
        s.at(x + 45, y + 45, rng.range(-0.08, 0.08), () => {
          s.rect(color, -45, -45, 90, 96);
          s.text(title, -38, -26, `bold 13px ${KO_FONT}`, 'rgba(30,30,40,0.8)');
          for (let k = 0; k < 6; k++) s.rect('rgba(30,30,40,0.35)', -38, -14 + k * 9, 60 + rng.next() * 16, 2);
          s.disc('#c0392b', 0, -40, 4);
        });
      });
      s.outline('#5b3f22', 12, 0, 0, 384, 256);
      s.grain(12);
    },
  },

  // 교실 시계: 3시 14분에 멈춰 있다
  clock: {
    size: [256, 256],
    clamp: true,
    draw(s) {
      const ink = '#1d1c1a';
      s.disc('#f2efe6', 128, 128, 124);
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * TAU;
        const [w, h] = i % 5 === 0 ? [6, 20] : [2, 10];
        s.at(128 + Math.sin(a) * 108, 128 - Math.cos(a) * 108, a, () => s.rect(ink, -w / 2, -h / 2, w, h));
      }
      for (let h = 1; h <= 12; h++) {
        const a = (h / 12) * TAU;
        s.text(String(h), 128 + Math.sin(a) * 82, 128 - Math.cos(a) * 82, 'bold 26px sans-serif', ink, 'center', 'middle');
      }
      const hand = (style, turn, len, w) => s.at(128, 128, turn * TAU, () => s.rect(style, -w / 2, -len, w, len + 12));
      hand(ink, (3 + 14 / 60) / 12, 56, 8);
      hand(ink, 14 / 60, 88, 5);
      hand('#b3261e', 0, 96, 2);
      s.disc('#b3261e', 128, 128, 7);
      // 유리 반사
      const glare = s.linearGradient([[0, 'rgba(255,255,255,0.35)'], [0.4, 'rgba(255,255,255,0)']], [40, 20, 180, 200]);
      s.disc(glare, 128, 128, 120);
    },
  },

  // 교실 미닫이문: 나무 판에 위쪽 유리창
  classDoor: {
    size: [256, 512],
    fill: '#a07c52',
    seed: 9461290214915164,
    clamp: true,
    draw(s) {
      s.woodGrain(40, '70,48,25', '190,150,100', 0.2, true);
      s.rect('#20262a', 40, 50, 176, 170);
      s.rect('rgba(160,190,210,0.18)', 48, 58, 70, 154);
      s.outline('#5c4228', 12, 40, 50, 176, 170);
      s.line('#5c4228', 12, [[128, 50], [128, 220]]);
      s.rect('#c9ccce', 206, 270, 14, 60);
      s.outline('#5c4228', 8, 4, 4, 248, 504);
      s.stains(3, '60,40,20', 40, 0.2);
      s.grain(14);
    },
  },

  // 학급 표지판. 전부 3-2다
  classPlate: {
    size: [256, 96],
    fill: '#f2f0e8',
    seed: 9701838910834184,
    clamp: true,
    draw(s) {
      s.outline('#1f3d6b', 8, 4, 4, 248, 88);
      s.text('3 - 2', 128, 52, `bold 54px ${KO_FONT}`, '#1f3d6b', 'center', 'middle');
      s.stains(2, '120,100,60', 30, 0.2);
    },
  },
};
