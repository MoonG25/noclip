// 스마일러의 얼굴: 검은 바탕 위에 빛나는 눈 둘과 귀까지 찢어진 웃음. 가산 혼합이라 검은색은 보이지 않는다
import { RNG } from '../../core/rng.js';

const LEFT = 48;
const RIGHT = 512 - 48;

function smile(open) {
  const lips = open ? { up: 4, down: 120 } : { up: 30, down: 52 };
  const teeth = open ? 22 : 26;
  // 웃음의 위아래 곡선. u: 입 왼쪽 끝 0 ~ 오른쪽 끝 1
  const curve = (u, reach) => 214 + Math.sin(u * Math.PI) * reach - (1 - Math.sin(u * Math.PI)) * 46;
  const top = (u) => curve(u, -lips.up);
  const bottom = (u) => curve(u, lips.down);

  return (s) => {
    const rng = new RNG(303);
    const { ctx } = s;
    ctx.shadowColor = 'rgba(255,250,225,0.9)';
    // 눈: 동공 없는 하얀 눈. 양쪽 크기가 조금 다르다
    ctx.shadowBlur = 30;
    const [rx, ry] = open ? [34, 31] : [24, 19];
    s.ellipse('#fbf6e2', 256 - 94, 112, rx, ry, 0.18);
    s.ellipse('#fbf6e2', 256 + 94, 118, rx + 3, ry + 2, -0.18);

    // 위아래 두 곡선 사이를 이빨로 채운다
    ctx.shadowBlur = 18;
    for (let i = 0; i < teeth; i++) {
      const x0 = LEFT + ((RIGHT - LEFT) * i) / teeth;
      const x1 = LEFT + ((RIGHT - LEFT) * (i + 1)) / teeth;
      const middle = (i / teeth + (i + 1) / teeth) / 2;
      const tone = 228 + Math.floor(rng.next() * 27);
      const draw = open ? longTooth : shutTooth;
      draw(s, rng, `rgb(${tone},${tone - 6},${tone - 26})`, x0, x1, top(middle), bottom(middle));
    }

    // 입꼬리가 귀 쪽으로 가늘게 찢어진다
    ctx.shadowBlur = 10;
    for (const [x, side] of [[LEFT, -1], [RIGHT, 1]]) {
      s.stroke('rgba(240,235,215,0.8)', 3, (c) => {
        c.moveTo(x, top(0));
        c.quadraticCurveTo(x + side * 22, top(0) - 30, x + side * 30, top(0) - 70);
      });
    }
  };
}

// 벌린 입: 위아래 이빨이 길게 늘어진다
function longTooth(s, rng, color, x0, x1, top, bottom) {
  const len = (bottom - top) * (0.32 + rng.next() * 0.12);
  const tip = () => (x0 + x1) / 2 + (rng.next() - 0.5) * 4;
  s.polygon(color, [[x0, top], [x1, top], [tip(), top + len]]);
  s.polygon(color, [[x0, bottom], [x1, bottom], [tip(), bottom - len * 0.9]]);
}

// 다문 입: 크기도 높이도 제각각, 군데군데 빠져 있다
function shutTooth(s, rng, color, x0, x1, top, bottom) {
  if (rng.next() < 0.08) return;
  const bite = (top + bottom) / 2 + (rng.next() - 0.5) * 6;
  const gap = 1 + rng.next() * 3;
  const lean = (rng.next() - 0.5) * 5;
  const tooth = (y0, y1) => s.polygon(color, [[x0 + gap, y0], [x1 - gap, y0], [x1 - gap + lean, y1], [x0 + gap + lean, y1]]);
  tooth(top + (rng.next() - 0.5) * 6, bite - 2 - rng.next() * 5);
  tooth(bite + 1 + rng.next() * 4, bottom + (rng.next() - 0.5) * 6);
}

export const smiler = {
  smile: { size: [512, 384], fill: '#000', clamp: true, draw: smile(false) },
  smileOpen: { size: [512, 384], fill: '#000', clamp: true, draw: smile(true) },
};
