// LEVEL 2 · 풀룸: 작은 정사각 타일, 수면, 물빛, 배수구
import { TAU, clamp01 } from '../../core/math.js';

// n x n 장의 타일. base: 타일 색, spread: 장마다의 색 차이
function tiles(n, base, spread, dirt) {
  return (s) => {
    const w = 512 / n;
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const v = (s.rng.next() - 0.5) * spread;
        s.rect(`rgb(${base.map((c) => c + v)})`, i * w + 1.5, j * w + 1.5, w - 3, w - 3);
        s.rect('rgba(255,255,255,0.08)', i * w + 3, j * w + 3, w * 0.45, 2); // 유약 반사
      }
    }
    s.stains(dirt, '90,110,100', 60, 0.08);
    s.grain(8);
  };
}

// 잔물결의 높이장: [가로 주기, 세로 주기, 위상, 세기]. 정수 배 주기만 써서 이어 붙여도 이음매가 없다
const WAVES = [
  [3, 1, 0.0, 1.0],
  [-2, 4, 1.3, 0.7],
  [5, -3, 2.1, 0.45],
  [1, 6, 0.4, 0.35],
];

export const pool = {
  poolTile: { size: [512, 512], fill: '#9fa9a6', seed: 0x33e5f0e6, draw: tiles(10, [226, 232, 230], 10, 3) },
  poolDeck: { size: [512, 512], fill: '#8f9690', seed: 0x9e6897e5, draw: tiles(5, [214, 218, 210], 14, 5) },
  poolBasin: { size: [512, 512], fill: '#5f8e9a', seed: 8756626405230159, draw: tiles(10, [120, 186, 204], 14, 4) },

  water: {
    size: [256, 256],
    fill: '#7fb7c2',
    seed: 9237097401697304,
    draw(s) {
      const { rng } = s;
      // 물결 선 (위아래로 이어지도록 sin 주기를 맞춘다)
      for (let k = 0; k < 26; k++) {
        const y0 = rng.next() * 256;
        const amp = 3 + rng.next() * 6;
        const phase = rng.next() * TAU;
        const style = `rgba(235,255,255,${0.12 + rng.next() * 0.22})`;
        const width = 1 + rng.next() * 2;
        for (const oy of [-256, 0, 256]) {
          s.stroke(style, width, (c) => {
            for (let x = 0; x <= 256; x += 4) c.lineTo(x, y0 + oy + Math.sin((x / 256) * TAU * 2 + phase) * amp);
          });
        }
      }
    },
  },

  ripple: {
    size: [128, 128],
    clamp: true,
    draw(s) {
      const white = (a) => `rgba(255,255,255,${a})`;
      s.radial([[0, white(0)], [0.55, white(0.9)], [0.75, white(0.25)], [1, white(0)]], 64, 64, 40, 63);
    },
  },

  // 수영장 바닥에 일렁이는 물빛. 정수 배 주파수만 써서 이어 붙여도 이음매가 없다
  caustics: {
    size: [256, 256],
    linear: true,
    draw(s) {
      s.pixels((x, y, rgb) => {
        const u = (x / 256) * TAU;
        const v = (y / 256) * TAU;
        const a = 1 - Math.abs(Math.sin(u * 3 + Math.sin(v * 2 + Math.sin(u)) * 1.6));
        const b = 1 - Math.abs(Math.sin(v * 3 + Math.sin(u * 2 + Math.sin(v)) * 1.6));
        rgb.fill(clamp01(a ** 9 + b ** 9) * 255);
      });
    },
  },
  causticsWide: { of: 'caustics', scale: 1.37 },

  // 잔물결 노멀맵: 사인파 높이장의 기울기로 법선을 구한다
  waterNormal: {
    size: [256, 256],
    linear: true,
    draw(s) {
      s.pixels((x, y, rgb) => {
        let dx = 0;
        let dy = 0;
        for (const [fx, fy, phase, amp] of WAVES) {
          const slope = Math.cos((fx * x + fy * y) * (TAU / 256) + phase) * amp;
          dx += slope * fx;
          dy += slope * fy;
        }
        const nx = -dx * 0.06;
        const ny = -dy * 0.06;
        const l = Math.hypot(nx, ny, 1);
        rgb[0] = ((nx / l) * 0.5 + 0.5) * 255;
        rgb[1] = ((ny / l) * 0.5 + 0.5) * 255;
        rgb[2] = ((1 / l) * 0.5 + 0.5) * 255;
      });
    },
  },

  // 데크 배수구
  drain: {
    size: [128, 128],
    clamp: true,
    draw(s) {
      s.disc('#9aa3a2', 64, 64, 62);
      for (let i = -4; i <= 4; i++) {
        const w = Math.sqrt(Math.max(0, 50 * 50 - (i * 11) ** 2)) * 2;
        s.rect('#111516', 64 - w / 2, 64 + i * 11 - 3, w, 6);
      }
      s.stroke('#6d7675', 6, (c) => c.arc(64, 64, 58, 0, TAU));
    },
  },

  // 수심 표시 페인트
  depthMark: {
    size: [256, 96],
    clamp: true,
    draw: (s) => s.text('1.0 M', 128, 52, 'bold 64px "Arial Narrow", sans-serif', 'rgba(30,60,120,0.85)', 'center', 'middle'),
  },

  // 탈출로 너머의 빛: 가운데는 하얗게 타고 가장자리로 갈수록 따뜻하게 번진다
  doorLight: {
    size: [256, 512],
    clamp: true,
    draw: (s) => s.radial([[0, '#ffffff'], [0.35, '#fffaf0'], [0.7, '#f3ead2'], [1, '#d8cfb6']], 128, 300, 10, 300),
  },
};
