// LEVEL 1 · 인형: 금 간 도자기 얼굴, 빛바랜 드레스, 땋은 머리.
// 얼굴은 구(sphere)의 등장방형 UV 에 맞춰 그린다. 얼굴 중심은 u=0.25 (x=256)
import { RNG } from '../../core/rng.js';
import { TAU } from '../../core/math.js';

const CX = 256;
const HAIR = '#5c2a16';
// 정수리, 뒤통수, 옆머리
const HAIR_AREAS = [
  [0, 0, 1024, 118],
  [440, 0, 1024 - 440, 420],
  [0, 0, 72, 420],
];
const CHIP = [[352, 166], [374, 176], [368, 198], [350, 204], [343, 186]];

const dollFace = (scream) => (s) => {
  const rng = new RNG(77); // 두 표정에서 금이 같은 자리에 오도록 고정
  s.radial([[0, 'rgba(0,0,0,0)'], [1, 'rgba(80,60,50,0.4)']], CX, 280, 60, 300);
  s.stains(8, '110,90,70', 50, 0.07);
  drawHair(s, rng);
  for (const side of [-1, 1]) {
    const x = CX + side * 64;
    s.radial([[0, 'rgba(45,25,35,0.85)'], [1, 'rgba(60,40,50,0)']], x, 258, 24, 64, 62); // 퀭한 눈두덩
    if (scream) drawHollowEye(s, rng, x, 258, side);
    else drawGlassEye(s, x, 258, side);
    s.stroke('rgba(70,35,20,0.85)', 3, (c) => c.arc(x, 270, 54, Math.PI * 1.32, Math.PI * 1.68)); // 높고 가는 눈썹
    s.radial([[0, 'rgba(215,70,80,0.45)'], [1, 'rgba(215,70,80,0)']], CX + side * 95, 322, 4, 40, 42); // 동그란 볼터치
  }
  // 코
  s.ellipse('rgba(120,80,70,0.3)', CX, 312, 10, 6);
  for (const side of [-1, 1]) s.disc('rgba(70,40,35,0.6)', CX + side * 6, 315, 2.5);

  if (scream) drawTornMouth(s, rng);
  else drawLips(s);

  // 금 간 도자기, 떨어져 나간 조각
  crack(s, 2.5, [[214, 150], [205, 180], [218, 205], [200, 228], [196, 240]]);
  crack(s, 1.5, [[205, 180], [180, 190], [165, 186]]);
  crack(s, 2, [[196, 282], [186, 302], [192, 322], [178, 350], [184, 378]]);
  crack(s, 2, [[340, 172], [328, 196], [338, 214], [322, 232]]);
  s.polygon('#2a201b', CHIP);
  s.stroke('#bfb2a0', 1.5, (c) => {
    for (const p of CHIP) c.lineTo(...p);
    c.closePath();
  });
  s.grain(10);
};

function drawHair(s, rng) {
  for (const area of HAIR_AREAS) s.rect(HAIR, ...area);
  for (let i = 0; i < 10; i++) s.ellipse(HAIR, 92 + i * 36, 122, 24, 34 + (i % 3) * 6); // 앞머리
  for (const area of HAIR_AREAS) {
    s.clip(
      (c) => c.rect(...area),
      () => s.strands((area[2] * area[3]) / 900, area, 0.45, 1.5, [14, 20, 8, 44], rng),
    );
  }
}

// 유리눈: 한쪽이 살짝 어긋나 있다
function drawGlassEye(s, x, y, side) {
  s.ellipse('#f4f1ea', x, y, 31, 26);
  const ix = x + (side === 1 ? 8 : -2);
  const iy = y + 2;
  const iris = s.radialGradient([[0, '#8fb0c0'], [0.7, '#3c5361'], [1, '#1b252c']], ix - 4, iy - 4, 2, ix, iy, 20);
  s.disc(iris, ix, iy, 20);
  s.disc('#050505', ix, iy, 9);
  s.disc('rgba(255,255,255,0.9)', ix - 7, iy - 8, 4.5);
  // 눈꺼풀, 그려 넣은 속눈썹
  const ink = '#1a0f0c';
  s.stroke(ink, 7, (c) => c.ellipse(x, y + 2, 33, 29, 0, Math.PI * 1.08, Math.PI * 1.92));
  const lash = (width, turn, cy, rx, ry, len, rise, lift) => {
    const cos = Math.cos(Math.PI * turn);
    const sin = Math.sin(Math.PI * turn);
    const from = [x + cos * rx, cy + sin * ry];
    s.line(ink, width, [from, [from[0] + cos * len, from[1] + sin * rise - lift]]);
  };
  for (let k = 0; k < 8; k++) lash(4, 1.12 + k * 0.1, y + 2, 33, 29, 14, 16, 4);
  for (let k = 0; k < 5; k++) lash(2, 0.25 + k * 0.12, y, 30, 26, 8, 9, 0);
}

// 텅 빈 검은 눈과 바늘구멍 같은 눈동자, 흘러내린 자국
function drawHollowEye(s, rng, x, y, side) {
  s.jagged('#030202', x, y, 35, 32, 24, 0.18, rng);
  s.disc('#ffffff', x + side * 3, y + 1, 3.5);
  s.stroke('rgba(20,10,10,0.75)', 4, (c) => {
    c.moveTo(x - 6 * side, y + 28);
    c.bezierCurveTo(x - 9 * side, y + 60, x - 2 * side, y + 82, x - 7 * side, y + 124);
  });
}

// 작고 빨간 입술. 입꼬리에서 볼 쪽으로 가는 선이 그어져 있다
function drawLips(s) {
  const y = 350;
  s.fill('#a3202c', (c) => {
    c.moveTo(CX - 24, y);
    c.quadraticCurveTo(CX - 12, y - 12, CX, y - 5);
    c.quadraticCurveTo(CX + 12, y - 12, CX + 24, y);
    c.quadraticCurveTo(CX, y + 4, CX - 24, y);
  });
  s.fill('#bf3540', (c) => {
    c.moveTo(CX - 22, y + 1);
    c.quadraticCurveTo(CX, y + 18, CX + 22, y + 1);
    c.quadraticCurveTo(CX, y + 5, CX - 22, y + 1);
  });
  for (const side of [-1, 1]) {
    s.stroke('rgba(110,20,25,0.55)', 2, (c) => {
      c.moveTo(CX + side * 24, y);
      c.quadraticCurveTo(CX + side * 48, y - 6, CX + side * 66, y - 26);
    });
  }
}

// 찢어지듯 벌어진 입
function drawTornMouth(s, rng) {
  const y = 372;
  s.ellipse('#9e222c', CX, y, 54, 74);
  s.jagged('#040202', CX, y, 45, 64, 30, 0.12, rng);
  for (let k = -3; k <= 3; k++) {
    s.rect('#e6dcc6', CX + k * 11 - 4, y - 62 + Math.abs(k) * 4, 8, 13);
    s.rect('#e6dcc6', CX + k * 11 - 4, y + 50 - Math.abs(k) * 4, 8, 11);
  }
  crack(s, 2.5, [[CX - 52, y - 6], [CX - 74, y - 18], [CX - 86, y - 8], [CX - 110, y - 22]]);
  crack(s, 2.5, [[CX + 52, y - 4], [CX + 70, y + 10], [CX + 92, y + 2], [CX + 108, y + 20]]);
}

// 어두운 금과, 그 옆에서 빛을 받는 가장자리
function crack(s, width, points) {
  s.line('rgba(25,15,12,0.9)', width, points);
  s.line('rgba(255,250,240,0.35)', 1, points.map(([x, y]) => [x + 2, y + 1]));
}

export const doll = {
  dollFace: { size: [1024, 512], fill: '#ece2d4', seed: 0x76837198, clamp: true, draw: dollFace(false) },
  dollScream: { size: [1024, 512], fill: '#ece2d4', seed: 0xeab37a60, clamp: true, draw: dollFace(true) },

  dress: {
    size: [256, 256],
    fill: '#d9cfbd',
    seed: 0x5ee38328,
    draw(s) {
      // 주름
      for (let i = 0; i < 16; i++) {
        const x = i * 16 + s.rng.next() * 6;
        const edge = 'rgba(90,75,60,0)';
        s.linear([[0, edge], [0.5, 'rgba(90,75,60,0.2)'], [1, edge]], [x, 0, x + 16, 0], x, 0, 16, 256);
      }
      // 빛바랜 붉은 리본 띠와 레이스 밑단
      s.rect('rgba(140,40,45,0.75)', 0, 194, 256, 10);
      s.rect('#ece6d8', 0, 214, 256, 42);
      for (let x = 0; x < 256; x += 16) {
        s.fill('rgba(80,70,60,0.45)', (c) => {
          c.arc(x + 8, 226, 3, 0, TAU);
          c.arc(x + 16, 240, 3, 0, TAU);
        });
      }
      s.stains(5, '110,85,55', 40, 0.18);
      s.stains(2, '90,35,25', 26, 0.22);
      for(let x=0;x<256;x+=8) {
        s.ellipse('rgba(91,63,43,.43)',x,213,2,3);
        s.ellipse('rgba(235,225,186,.69)',x,207,2,1);
      }
      s.stains(28, '84,63,49', 21, .19);
      s.stains(40, '80,42,25', 6, .17);
      s.grain(20);
    },
  },

  hair: {
    size: [128, 128],
    fill: HAIR,
    seed: 0x5b872a27,
    draw: (s) => s.strands(220, [0, 0, 128, 128], 0.5, 1, [10, 12, 6, 26]),
  },
};
