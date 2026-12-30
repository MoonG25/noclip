// LEVEL 0 · 하운드: 핏기 없는 피부, 뒤집힌 눈과 귀까지 찢어진 입.
// 얼굴은 구(sphere)의 등장방형 UV 에 맞춰 그린다. 얼굴 중심은 u=0.25 (x=256)
import { RNG } from '../../core/rng.js';

const CX = 256;
const EYE_Y = 236;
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
  // 입 안과 치열은 움직이는 모델에만 있다. 피부에는 입꼬리의 착색만 남긴다.
  s.radial([[0,'#1e0e0f'],[.56,'#381820'],[1,'#30101100']], CX, 371, 18, 123, 59);
  for (const side of [-1, 1]) {
    for(let i=0;i<5;i++) {
      const a=CX+side*rng.range(42,70);
      s.stroke('rgba(55,28,31,.32)',rng.range(.8,4), c=>{
        c.moveTo(a,255); c.bezierCurveTo(a-3,264,a+4,294,a+side*rng.range(2,10),rng.range(292,330));
      });
    }
  }
  for (const side of [-1,1]) {
    for(let k=0;k<14;k++) {
      const x=CX+side*rng.range(45,90), y=rng.range(290,351);
      s.radial([[0,'#38101c94'],[1,'#340f1c00']],x,y,0,rng.range(3,13),rng.range(8,26));
    }
    s.veins(38, [CX+(side===1?12:-112),140,100,210], 'rgba(44,23,24,.38)', 12, rng);
  }
  s.stains(95, '75,34,37', 26, 0.22);
  s.grain(26);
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

export const hound = {
  // 핏기 없는 살색, 멍, 비치는 핏줄과 갈비뼈
  houndSkin: {
    size: [256, 256],
    fill: '#bbaea0',
    seed: 0x43b4016f,
    draw(s) {
      s.stains(8, '150,85,90', 50, 0.18);
      s.stains(5, '110,70,60', 30, 0.2);
      s.stains(42, '61,46,50', 17, 0.22);
      s.stains(26, '120,106,137', 34, 0.17);
      s.veins(67,[0,0,256,256],'rgba(77,52,66,0.26)',14);
      s.veins(26, [0, 0, 256, 256], (r) => `rgba(${r.next() > 0.5 ? '90,60,110' : '110,40,50'},0.45)`, 30);
      s.grain(30);
    },
  },
  houndFace: { size: [1024, 512], fill: '#c9baa9', seed: 0x7941daf2, clamp: true, draw: houndFace(false) },
  houndScream: { size: [1024, 512], fill: '#c9baa9', seed: 0xd693e5ec, clamp: true, draw: houndFace(true) },
};
