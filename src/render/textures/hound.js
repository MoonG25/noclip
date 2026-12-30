// LEVEL 0 · 하운드: 핏기 없는 피부, 뒤집힌 눈과 귀까지 찢어진 입.
// 얼굴은 구(sphere)의 등장방형 UV 에 맞춰 그린다. 얼굴 중심은 u=0.25 (x=256)
import { RNG } from '../../core/rng.js';

const CX = 256;
const EYE_Y = 236;
const MOUTH_Y = 352;
const MOUTH_W = 178; // 입의 절반 폭

const houndFace = (scream) => (s) => {
  const rng = new RNG(201);
  s.radial([[0, 'rgba(0,0,0,0)'], [1, 'rgba(50,35,35,0.55)']], CX, 270, 60, 280);
  s.stains(10, '120,80,90', 46, 0.12);
  s.veins(26, [60, 120, 400, 300], 'rgba(70,70,120,0.35)', 26, rng);
  for (const side of [-1, 1]) s.radial([[0, 'rgba(40,25,25,0.4)'], [1, 'rgba(40,25,25,0)']], CX + side * 95, 320, 4, 60, 62); // 움푹 꺼진 볼
  // 정수리·뒤통수는 머리카락이 덮는다
  for (const area of [[0, 0, 1024, 96], [470, 0, 1024 - 470, 512], [0, 0, 42, 512]]) s.rect('#0d0a09', ...area);

  for (const side of [-1, 1]) drawEye(s, rng, CX + side * 60, side, scream);
  // 코
  s.ellipse('rgba(90,60,55,0.35)', CX, 292, 14, 24);
  for (const side of [-1, 1]) s.ellipse('rgba(25,10,10,0.9)', CX + side * 10, 306, 4, 7, side * 0.4);
  drawMouth(s, rng, scream);
  s.grain(12);
};

function drawEye(s, rng, x, side, scream) {
  const y = EYE_Y;
  const [rx, ry] = scream ? [34, 26] : [30, 19];
  // 시커멓게 꺼진 눈두덩 (흰자가 멀리서도 튀어 보이게)
  s.radial([[0, 'rgba(20,6,12,0.97)'], [0.55, 'rgba(45,15,30,0.7)'], [1, 'rgba(60,25,45,0)']], x, y, 22, 70, 72);
  // 흰자만 남은 눈 (눈동자는 위로 넘어가 가장자리만 보인다)
  s.clip(
    (c) => c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2),
    () => {
      s.rect('#e9e3d2', x - 40, y - 30, 80, 60);
      s.veins(7, [x - 30, y - 18, 60, 36], 'rgba(170,30,30,0.55)', 26, rng);
      s.disc('#2c2a26', x + side * 4, y - (scream ? 30 : 26), 13);
    },
  );
  s.stroke('#2a1414', 4, (c) => c.ellipse(x, y, rx, ry, 0, Math.PI, Math.PI * 2));
  s.stroke('rgba(160,50,50,0.8)', 2.5, (c) => c.ellipse(x, y + 1, 30, 20, 0, 0.1, Math.PI - 0.1));
}

// 귀까지 찢어진 입
function drawMouth(s, rng, scream) {
  const corner = MOUTH_Y - 46;
  const top = MOUTH_Y - (scream ? 58 : 14);
  const bottom = MOUTH_Y + (scream ? 120 : 30);
  // 양 끝을 dx 만큼 안쪽으로, 위아래를 안으로 좁힌 입 모양
  const shape = (dx, dy, up, down) => (c) => {
    const w = MOUTH_W;
    c.moveTo(CX - w + dx, corner + dy);
    c.bezierCurveTo(CX - w * 0.6, top + up, CX + w * 0.6, top + up, CX + w - dx, corner + dy);
    c.bezierCurveTo(CX + w * 0.6, bottom - down, CX - w * 0.6, bottom - down, CX - w + dx, corner + dy);
  };
  const lips = shape(0, 0, 0, 0);
  s.fill('#7a2626', lips);
  s.clip(lips, () => {
    s.fill('#140405', shape(18, 6, 14, 16));
    const gum = corner + 2;
    const reach = scream ? 22 : 12;
    drawTeeth(s, rng, gum, top + 16, 1, reach);
    drawTeeth(s, rng, gum, bottom - 18, -1, reach);
  });
  // 찢어진 입꼬리와 핏자국
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const end = [CX + side * (MOUTH_W + 16 + k * 6), MOUTH_Y - 62 - k * 10 + (rng.next() - 0.5) * 8];
      s.line('rgba(110,20,20,0.85)', 3, [[CX + side * MOUTH_W, corner], end]);
    }
    s.rect('rgba(100,15,15,0.7)', CX + side * (MOUTH_W - 30) - 3, MOUTH_Y - 20, 5, 40 + rng.next() * 40);
  }
}

// 이빨: 잇몸 곡선을 따라 촘촘하게, 크기가 제각각
function drawTeeth(s, rng, edge, middle, dir, reach) {
  for (let i = 0; i < 30; i++) {
    const t = (i + 0.5) / 30;
    const x = CX - MOUTH_W + 20 + t * (MOUTH_W * 2 - 40);
    const y = edge + (middle - edge) * (1 - Math.pow(2 * t - 1, 2));
    const len = 10 + rng.next() * reach;
    const color = rng.next() > 0.2 ? '#d8cca4' : '#8f7d52';
    s.polygon(color, [[x - 4, y], [x + 4, y], [x + (rng.next() - 0.5) * 3, y + dir * len]]);
  }
}

export const hound = {
  // 핏기 없는 살색, 멍, 비치는 핏줄과 갈비뼈
  houndSkin: {
    size: [256, 256],
    fill: '#c99a8a',
    seed: 0x43b4016f,
    draw(s) {
      s.stains(8, '150,85,90', 50, 0.18);
      s.stains(5, '110,70,60', 30, 0.2);
      for (let y = 20; y < 254; y += 26) {
        const edge = 'rgba(60,40,40,0)';
        s.linear([[0, edge], [0.5, 'rgba(60,40,40,0.25)'], [1, edge]], [0, y - 6, 0, y + 6], 0, y - 6, 256, 12);
      }
      s.veins(26, [0, 0, 256, 256], (r) => `rgba(${r.next() > 0.5 ? '90,60,110' : '110,40,50'},0.45)`, 30);
      s.grain(22);
    },
  },
  houndFace: { size: [1024, 512], fill: '#c9baa9', seed: 0x7941daf2, clamp: true, draw: houndFace(false) },
  houndScream: { size: [1024, 512], fill: '#c9baa9', seed: 0xd693e5ec, clamp: true, draw: houndFace(true) },
};
